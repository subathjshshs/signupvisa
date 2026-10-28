type TurnstileVerification = 'verified' | 'invalid' | 'unavailable' | 'unconfigured';

type VerificationFailure = 'MISSING_RUNTIME_SECRET' | 'SECRET_REJECTED' | 'SERVICE_HTTP_ERROR' |
  'SERVICE_INVALID_RESPONSE' | 'SERVICE_INTERNAL_ERROR' | 'SERVICE_TIMEOUT' | 'SERVICE_CONNECTION_ERROR' |
  'TOKEN_MISSING_OR_INVALID' | 'TOKEN_REJECTED' | 'ACTION_MISMATCH' | 'HOSTNAME_MISMATCH' | 'SERVICE_BAD_REQUEST';

// Only documented fixed strings may enter diagnostics; never forward an arbitrary upstream body.
const safeErrorCodes = new Set([
  'missing-input-secret', 'invalid-input-secret', 'missing-input-response',
  'invalid-input-response', 'bad-request', 'timeout-or-duplicate', 'internal-error',
]);
type VerificationDetails = { upstream_status?: number; upstream_errors?: string[] };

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
  reportFailure: (code: VerificationFailure, details: VerificationDetails) => void = () => {},
): Promise<TurnstileVerification> {
  let details: VerificationDetails = {};
  const fail = (status: TurnstileVerification, code: VerificationFailure) => {
    reportFailure(code, details);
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

    details = { upstream_status: response.status };

    let result: TurnstileSiteverifyResponse;
    try {
      result = await response.json() as TurnstileSiteverifyResponse;
      if (!result || typeof result !== 'object' || typeof result.success !== 'boolean') {
        if (!response.ok) return fail('unavailable', 'SERVICE_HTTP_ERROR');
        return fail('unavailable', 'SERVICE_INVALID_RESPONSE');
      }
    } catch {
      return fail('unavailable', response.ok ? 'SERVICE_INVALID_RESPONSE' : 'SERVICE_HTTP_ERROR');
    }
    const errors = Array.isArray(result['error-codes'])
      ? [...new Set(result['error-codes'].filter(code => typeof code === 'string' && safeErrorCodes.has(code)))]
      : [];
    if (errors.length) details.upstream_errors = errors;
    // Read structured rejections even on 4xx/5xx, while never accepting a non-2xx success.
    if (errors.includes('missing-input-secret') || errors.includes('invalid-input-secret')) return fail('unconfigured', 'SECRET_REJECTED');
    if (errors.includes('internal-error')) return fail('unavailable', 'SERVICE_INTERNAL_ERROR');
    if (errors.includes('bad-request')) return fail('unavailable', 'SERVICE_BAD_REQUEST');
    if (!response.ok) {
      if (response.status === 400 && result.success === false && errors.some(code =>
        ['missing-input-response', 'invalid-input-response', 'timeout-or-duplicate'].includes(code))) {
        return fail('invalid', 'TOKEN_REJECTED');
      }
      return fail('unavailable', 'SERVICE_HTTP_ERROR');
    }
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
  let details: VerificationDetails = {};
  const result = await verifyTurnstile(body['cf-turnstile-response'], secret, action, request, (reason, evidence) => {
    code = reason; details = evidence;
  });
  if (result === 'verified') return null;
  // Only fixed diagnostic codes and our form action are logged: no keys, tokens or enquiry details.
  if (result !== 'invalid') console.error('Form verification unavailable', { action, code, ...details });
  const email = action === 'partnership' ? 'partners@signupvisa.com' : 'info@signupvisa.com';
  const error = result === 'invalid'
    ? 'Please retry the verification and submit again. Your details have been kept.'
    : `Verification is temporarily unavailable. Please try again or email ${email}.`;
  return new Response(JSON.stringify({ error, code, ...details }), {
    status: result === 'invalid' ? 403 : 503,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
}
