type TurnstileVerification = 'verified' | 'invalid' | 'unavailable' | 'unconfigured';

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
): Promise<TurnstileVerification> {
  const secret = typeof secretValue === 'string' ? secretValue.trim() : '';
  if (!secret) return 'unconfigured';

  if (typeof token !== 'string' || token.length < 1 || token.length > 2048) {
    return 'invalid';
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

    if (!response.ok) return 'unavailable';

    const result = (await response.json()) as TurnstileSiteverifyResponse;
    if (result['error-codes']?.includes('invalid-input-secret')) return 'unconfigured';
    if (result['error-codes']?.includes('internal-error')) return 'unavailable';
    if (result.success !== true || result.action !== expectedAction ||
        result.hostname !== new URL(request.url).hostname) return 'invalid';

    return 'verified';
  } catch {
    return 'unavailable';
  }
}


// This guard must run before any D1 statement or downstream notification.
export async function requireFormVerification(
  body: Record<string, unknown>, secret: unknown, action: string, request: Request,
): Promise<Response | null> {
  const result = await verifyTurnstile(body['cf-turnstile-response'], secret, action, request);
  if (result === 'verified') return null;
  const email = action === 'partnership' ? 'partners@signupvisa.com' : 'info@signupvisa.com';
  const error = result === 'invalid'
    ? 'Please retry the verification and submit again. Your details have been kept.'
    : `Verification is temporarily unavailable. Please try again or email ${email}.`;
  return new Response(JSON.stringify({ error }), {
    status: result === 'invalid' ? 403 : 503,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
}
