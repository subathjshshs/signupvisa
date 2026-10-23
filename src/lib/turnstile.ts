type TurnstileVerification = 'verified' | 'invalid' | 'unavailable' | 'unconfigured';

type TurnstileSiteverifyResponse = {
  success?: boolean;
  action?: string;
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
      signal: AbortSignal.timeout(3000),
    });

    if (!response.ok) return 'unavailable';

    const result = (await response.json()) as TurnstileSiteverifyResponse;
    if (result.success !== true || result.action !== expectedAction) return 'invalid';

    return 'verified';
  } catch {
    return 'unavailable';
  }
}
