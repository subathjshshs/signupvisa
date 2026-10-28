type TurnstileVerification = 'verified' | 'invalid' | 'unavailable' | 'unconfigured';

type VerificationFailure = 'MISSING_RUNTIME_SECRET' | 'SECRET_REJECTED' | 'SERVICE_HTTP_ERROR' |
  'SERVICE_INVALID_RESPONSE' | 'SERVICE_INTERNAL_ERROR' | 'SERVICE_TIMEOUT' | 'SERVICE_CONNECTION_ERROR' |
  'TOKEN_MISSING_OR_INVALID' | 'TOKEN_REJECTED' | 'ACTION_MISMATCH' | 'HOSTNAME_MISMATCH';

type TurnstileSiteverifyResponse = {
  success?: boolean;
  action?: string;
  hostname?: string;
  'error-codes'?: string[];
};

export async function verifyTurnstile(
  token: unknown,
  secretValue: unknown,
  expectedAction: string,
  request: Request,
  reportFailure: (code: VerificationFailure) => void = () => {},
): Promise<TurnstileVerification> {
  const fail = (status: TurnstileVerification, code: VerificationFailure) => {
    reportFailure(code);
    return status;
  };
  const secret = typeof secretValue === 'string' ? secretValue.trim() : '';
  if (!secret) return fail('unconfigured', 'MISSING_RUNTIME_SECRET');

  if (typeof token !== 'string' || token.length < 1 || token.length > 2048) {
    return fail('invalid', 'TOKEN_MISSING_OR_INVALID');
  }

  const params = new URLSearchParams({ secret, response: token });
  const remoteIp = request.headers.get('CF-Connecting-IP');
  if (remoteIp) params.set('remoteip', remoteIp);

  try {
    const response = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: params.toString(),
      signal: AbortSignal.timeout(5000),
    });

    if (!response.ok) return fail('unavailable', 'SERVICE_HTTP_ERROR');

    let result: TurnstileSiteverifyResponse;
    try {
      result = await response.json() as TurnstileSiteverifyResponse;
      if (!result || typeof result !== 'object' || typeof result.success !== 'boolean') {
        return fail('unavailable', 'SERVICE_INVALID_RESPONSE');
      }
    } catch {
      return fail('unavailable', 'SERVICE_INVALID_RESPONSE');
    }
    if (result['error-codes']?.includes('invalid-input-secret')) return fail('unconfigured', 'SECRET_REJECTED');
    if (result['error-codes']?.includes('internal-error')) return fail('unavailable', 'SERVICE_INTERNAL_ERROR');
    if (result.success !== true) return fail('invalid', 'TOKEN_REJECTED');
    if (result.action !== expectedAction) return fail('invalid', 'ACTION_MISMATCH');
    if (result.hostname !== new URL(request.url).hostname) return fail('invalid', 'HOSTNAME_MISMATCH');

    return 'verified';
  } catch (error) {
    const name = error instanceof Error ? error.name : '';
    return fail('unavailable', name === 'TimeoutError' || name === 'AbortError'
      ? 'SERVICE_TIMEOUT' : 'SERVICE_CONNECTION_ERROR');
  }
}


// This guard must run before any D1 statement or downstream notification.
export async function requireFormVerification(
  body: Record<string, unknown>, secret: unknown, action: string, request: Request,
): Promise<Response | null> {
  let code: VerificationFailure | undefined;
  const result = await verifyTurnstile(body['cf-turnstile-response'], secret, action, request, (reason) => { code = reason; });
  if (result === 'verified') return null;
  // Only fixed diagnostic codes and our form action are logged: no keys, tokens or enquiry details.
  if (result !== 'invalid') console.error('Form verification unavailable', { action, code });
  const email = action === 'partnership' ? 'partners@signupvisa.com' : 'info@signupvisa.com';
  const error = result === 'invalid'
    ? 'Please retry the verification and submit again. Your details have been kept.'
    : `Verification is temporarily unavailable. Please try again or email ${email}.`;
  return new Response(JSON.stringify({ error, code }), {
    status: result === 'invalid' ? 403 : 503,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
}
