import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from 'jose';

export interface PartnerEnv {
  DB?: D1Database;
  PARTNER_LOGOS?: R2Bucket;
  PARTNER_ADMIN_ACCESS_DOMAIN?: string;
  PARTNER_ADMIN_ACCESS_AUD?: string;
  PARTNER_ADMIN_EMAILS?: string;
  PARTNER_ADMIN_MASTER_EMAILS?: string;
}
export class PartnerError extends Error {
  constructor(public status: number, message: string) { super(message); }
}
const keySets = new Map<string, ReturnType<typeof createRemoteJWKSet>>();
export function adminSettings(env: PartnerEnv) {
  const domain = env.PARTNER_ADMIN_ACCESS_DOMAIN?.trim() || '';
  const audience = env.PARTNER_ADMIN_ACCESS_AUD?.trim() || '';
  const emails = [...new Set((env.PARTNER_ADMIN_EMAILS || '').split(',').map(v => v.trim().toLowerCase()).filter(Boolean))];
  const missing = [
    !domain && 'PARTNER_ADMIN_ACCESS_DOMAIN',
    !audience && 'PARTNER_ADMIN_ACCESS_AUD',
    !emails.length && 'PARTNER_ADMIN_EMAILS',
  ].filter(Boolean);
  if (missing.length) {
    throw new PartnerError(503, `Missing Worker runtime settings: ${missing.join(', ')}. Add these under signupvisa > Settings > Variables and Secrets, then deploy.`);
  }
  if (!/^[a-z0-9-]+\.cloudflareaccess\.com$/i.test(domain)) {
    throw new PartnerError(503, 'PARTNER_ADMIN_ACCESS_DOMAIN must be your team hostname ending in .cloudflareaccess.com, without https:// or a trailing slash.');
  }
  const configuredMasters = env.PARTNER_ADMIN_MASTER_EMAILS;
  const masterEmails = configuredMasters === undefined
    ? emails
    : [...new Set(configuredMasters.split(',').map(value => value.trim().toLowerCase()).filter(Boolean))];
  if (!masterEmails.length || masterEmails.some(email => !emails.includes(email))) {
    throw new PartnerError(503, 'Configure at least one master account from the approved admin email list.');
  }
  return { domain, audience, emails, masterEmails, rolesConfigured: configuredMasters !== undefined };
}
export async function validateAdminToken(token: string, env: PartnerEnv, keys: JWTVerifyGetKey) {
  const settings = adminSettings(env);
  const { payload } = await jwtVerify(token, keys, {
    issuer: `https://${settings.domain}`, audience: settings.audience,
    algorithms: ['RS256'], requiredClaims: ['exp', 'sub', 'email'], clockTolerance: 5,
  });
  if (typeof payload.email !== 'string' || !settings.emails.includes(payload.email.toLowerCase())) {
    throw new PartnerError(403, 'This account cannot manage institutions.');
  }
  return payload.email.toLowerCase();
}
export async function requirePartnerAdmin(request: Request, env: PartnerEnv) {
  const { domain } = adminSettings(env);
  const token = request.headers.get('Cf-Access-Jwt-Assertion');
  if (!token || token.length > 16384) throw new PartnerError(403, 'Sign in through the staff access page to continue.');
  if (!keySets.has(domain)) keySets.set(domain, createRemoteJWKSet(new URL(`https://${domain}/cdn-cgi/access/certs`), { timeoutDuration: 5000 }));
  try { return await validateAdminToken(token, env, keySets.get(domain)!); }
  catch { throw new PartnerError(403, 'Your staff session could not be verified. Sign in again.'); }
}
export type AdminRole = 'master' | 'staff';

export async function requireAdminAccount(request: Request, env: PartnerEnv, minimum: AdminRole = 'staff') {
  const email = await requirePartnerAdmin(request, env);
  const role: AdminRole = adminSettings(env).masterEmails.includes(email) ? 'master' : 'staff';
  if (minimum === 'master' && role !== 'master') throw new PartnerError(403, 'This action requires a master admin.');
  return { email, role };
}

export function requireSameOrigin(request: Request) {
  if (request.headers.get('Origin') !== new URL(request.url).origin) throw new PartnerError(403, 'Please submit this form from the management page.');
}
export function adminFailure(error: unknown) {
  return new Response(error instanceof PartnerError ? error.message : 'SIGNUP administration is temporarily unavailable.', {
    status: error instanceof PartnerError ? error.status : 503,
    headers: { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow', 'Content-Type': 'text/plain; charset=utf-8' },
  });
}
