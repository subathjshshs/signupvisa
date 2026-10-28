import assert from 'node:assert/strict';
import { test } from 'node:test';
import { verifyTurnstile, requireFormVerification } from '../src/lib/turnstile';

const runtime: Record<string, any> = {};
(globalThis as any).__formTestEnv = runtime;
const { POST: lead } = await import('../src/pages/api/lead');
const { POST: partnership } = await import('../src/pages/api/partnership');
const request = (action: string, body: unknown) => new Request(`https://signupvisa.com/api/${action}`, {
  method: 'POST', headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '192.0.2.1' },
  body: JSON.stringify(body),
});
const fields = {
  full_name: 'Test Student', phone: '01700000000', email: 'test@example.com',
  partner_type: 'Institution', profile_details: 'Test profile', proposal: 'Test proposal',
  'cf-turnstile-response': 'valid-token',
};

for (const [action, handler] of [['lead', lead], ['partnership', partnership]] as const) {
  test(`${action}: verification gates every D1 statement and webhook; valid submissions keep D1-first flow`, async (t) => {
    const originalFetch = globalThis.fetch;
    const events: string[] = [];
    let validation: any = {};
    let networkFailure = false;
    let rejectLimit = false;
    runtime.TURNSTILE_SECRET_KEY = 'private-test-secret';
    runtime.FORM_RATE_LIMITER = { async limit({key}: {key: string}) {
      assert.equal(key, `${action}:192.0.2.1`);
      events.push('limit'); return {success: !rejectLimit};
    }};
    runtime.DB = { prepare() {
      events.push('D1');
      return { bind() { return this; }, async run() { return { meta: { last_row_id: 1 } }; } };
    }};
    globalThis.fetch = (async (url: any, options: any) => {
      if (String(url).includes('/siteverify')) {
        events.push('verify');
        assert.equal(new URLSearchParams(options.body).get('secret'), 'private-test-secret');
        assert.equal(new URLSearchParams(options.body).get('remoteip'), '192.0.2.1');
        if (networkFailure) throw new Error('network down');
        return Response.json(validation);
      }
      events.push('webhook');
      // Verification credentials must never reach Sheets/Telegram.
      assert.equal(options.body.includes('valid-token'), false);
      assert.equal(options.body.includes('private-test-secret'), false);
      throw new Error('downstream unavailable');
    }) as typeof fetch;
    const run = (body: unknown = fields) => handler({request: request(action, body)} as any);
    const blocked = async (body: unknown, code: number) => {
      events.length = 0;
      const response = await run(body);
      assert.equal(response.status, code);
      assert.equal(events.includes('D1'), false);
      assert.equal(events.includes('webhook'), false);
    };
    try {
      await t.test('PowerShell-style request without token', () => blocked({...fields, 'cf-turnstile-response': ''}, 403));
      await t.test('oversized token', () => blocked({...fields, 'cf-turnstile-response': 'x'.repeat(2049)}, 403));
      await t.test('honeypot', () => blocked({...fields, website_confirm: 'spam'}, 400));
      await t.test('invalid JSON shape', () => blocked([], 400));
      await t.test('missing runtime secret', async () => {
        runtime.TURNSTILE_SECRET_KEY = undefined;
        await blocked(fields, 503); runtime.TURNSTILE_SECRET_KEY = 'private-test-secret';
      });
      await t.test('invalid token', async () => { validation = {success: false}; await blocked(fields, 403); });
      await t.test('expired or reused token', async () => {
        validation = {success: false, 'error-codes': ['timeout-or-duplicate']}; await blocked(fields, 403);
      });
      await t.test('wrong form action', async () => {
        validation = {success: true, hostname: 'signupvisa.com', action: 'other'}; await blocked(fields, 403);
      });
      await t.test('wrong hostname', async () => {
        validation = {success: true, hostname: 'other.example', action}; await blocked(fields, 403);
      });
      await t.test('wrong secret', async () => {
        validation = {success: false, 'error-codes': ['invalid-input-secret']}; await blocked(fields, 503);
      });
      await t.test('Cloudflare internal error', async () => {
        validation = {success: false, 'error-codes': ['internal-error']}; await blocked(fields, 503);
      });
      await t.test('network outage', async () => {
        networkFailure = true; await blocked(fields, 503); networkFailure = false;
      });
      validation = {success: true, hostname: 'signupvisa.com', action};
      await t.test('rate limited verified request', async () => {
        rejectLimit = true; await blocked(fields, 429); rejectLimit = false;
      });
      await t.test('valid lead survives downstream outage', async () => {
        events.length = 0;
        const response = await run();
        assert.equal(response.status, 200);
        assert.equal((await response.json()).ok, true);
        assert.equal(events[0], 'verify');
        assert.equal(events.at(-1), 'webhook');
        assert.ok(events.indexOf('D1') > events.indexOf('verify'));
      });
      await t.test('valid lead survives rate limiter outage', async () => {
        runtime.FORM_RATE_LIMITER = { async limit() { throw new Error('limiter unavailable'); } };
        assert.equal((await run()).status, 200);
      });
    } finally { globalThis.fetch = originalFetch; }
  });
}

test('Siteverify HTTP errors and malformed responses remain unavailable', async () => {
  const originalFetch = globalThis.fetch;
  try {
    globalThis.fetch = (async () => new Response('', { status: 503 })) as typeof fetch;
    assert.equal(await verifyTurnstile('token', 'secret', 'lead', request('lead', {})), 'unavailable');
    globalThis.fetch = (async () => new Response('not json')) as typeof fetch;
    assert.equal(await verifyTurnstile('token', 'secret', 'lead', request('lead', {})), 'unavailable');
  } finally { globalThis.fetch = originalFetch; }
});


test('diagnostics separate runtime, secret, service and token failures without exposing credentials', async (t) => {
  const originalFetch = globalThis.fetch;
  const logs: unknown[][] = [];
  t.mock.method(console, 'error', (...args: unknown[]) => logs.push(args));
  const secret = 'private-diagnostic-secret';
  const token = 'private-diagnostic-token';
  const body = {'cf-turnstile-response': token};
  const req = request('lead', {});
  const check = async (code: string, value: unknown = secret, status = 503) => {
    const response = await requireFormVerification(body, value, 'lead', req);
    assert.equal(response?.status, status);
    assert.equal((await response!.json()).code, code);
  };
  try {
    globalThis.fetch = (async () => { throw new Error('must not fetch'); }) as typeof fetch;
    await check('MISSING_RUNTIME_SECRET', '');
    globalThis.fetch = (async () => Response.json({success: false, 'error-codes': ['invalid-input-secret']})) as typeof fetch;
    await check('SECRET_REJECTED');
    globalThis.fetch = (async () => new Response('', {status: 503})) as typeof fetch;
    await check('SERVICE_HTTP_ERROR');
    globalThis.fetch = (async () => new Response('not-json')) as typeof fetch;
    await check('SERVICE_INVALID_RESPONSE');
    globalThis.fetch = (async () => Response.json(null)) as typeof fetch;
    await check('SERVICE_INVALID_RESPONSE');
    globalThis.fetch = (async () => Response.json({success: false, 'error-codes': ['internal-error']})) as typeof fetch;
    await check('SERVICE_INTERNAL_ERROR');
    globalThis.fetch = (async () => { throw new DOMException(secret + token, 'TimeoutError'); }) as typeof fetch;
    await check('SERVICE_TIMEOUT');
    globalThis.fetch = (async () => { throw new Error(secret + token); }) as typeof fetch;
    await check('SERVICE_CONNECTION_ERROR');
    const before = logs.length;
    globalThis.fetch = (async () => Response.json({success: false})) as typeof fetch;
    await check('TOKEN_REJECTED', secret, 403);
    globalThis.fetch = (async () => Response.json({success: true, action: 'other', hostname: 'signupvisa.com'})) as typeof fetch;
    await check('ACTION_MISMATCH', secret, 403);
    globalThis.fetch = (async () => Response.json({success: true, action: 'lead', hostname: 'other.example'})) as typeof fetch;
    await check('HOSTNAME_MISMATCH', secret, 403);
    assert.equal(logs.length, before, 'ordinary rejected bots must not flood error logs');
    const serialized = JSON.stringify(logs);
    assert.equal(serialized.includes(secret), false);
    assert.equal(serialized.includes(token), false);
    assert.equal(logs.length, 8);
  } finally { globalThis.fetch = originalFetch; }
});

test('non-success Siteverify responses preserve safe evidence and never bypass D1 protection', async (t) => {
  const originalFetch = globalThis.fetch;
  const logs: unknown[][] = [];
  t.mock.method(console, 'error', (...args: unknown[]) => logs.push(args));
  const secret = 'private-http-secret';
  const token = 'private-http-token';
  const cases = [
    {status:400, body:{success:false,'error-codes':['invalid-input-secret']}, code:'SECRET_REJECTED', apiStatus:503, errors:['invalid-input-secret']},
    {status:400, body:{success:false,'error-codes':['missing-input-secret']}, code:'SECRET_REJECTED', apiStatus:503, errors:['missing-input-secret']},
    {status:400, body:{success:false,'error-codes':['bad-request']}, code:'SERVICE_BAD_REQUEST', apiStatus:503, errors:['bad-request']},
    {status:400, body:{success:false,'error-codes':['invalid-input-response']}, code:'TOKEN_REJECTED', apiStatus:403, errors:['invalid-input-response']},
    {status:503, body:{success:false,'error-codes':['internal-error']}, code:'SERVICE_INTERNAL_ERROR', apiStatus:503, errors:['internal-error']},
    {status:403, body:`<html>${secret}${token}</html>`, code:'SERVICE_HTTP_ERROR', apiStatus:503},
    {status:429, body:{success:false}, code:'SERVICE_HTTP_ERROR', apiStatus:503},
    {status:500, body:{success:true,action:'lead',hostname:'signupvisa.com'}, code:'SERVICE_HTTP_ERROR', apiStatus:503},
    {status:400, body:{success:false,'error-codes':[secret,token,'bad-request','bad-request']}, code:'SERVICE_BAD_REQUEST', apiStatus:503, errors:['bad-request']},
  ];
  try {
    for (const scenario of cases) {
      await t.test(`${scenario.status}: ${scenario.code}`, async () => {
        globalThis.fetch = (async () => typeof scenario.body === 'string'
          ? new Response(scenario.body, {status:scenario.status,headers:{'Content-Type':'text/html'}})
          : Response.json(scenario.body,{status:scenario.status})) as typeof fetch;
        const response = await requireFormVerification({'cf-turnstile-response':token},secret,'lead',request('lead',{}));
        assert.equal(response?.status,scenario.apiStatus);
        const payload = await response!.json();
        assert.equal(payload.code,scenario.code);
        assert.equal(payload.upstream_status,scenario.status);
        assert.deepEqual(payload.upstream_errors,scenario.errors);
        assert.equal(JSON.stringify(payload).includes(secret),false);
        assert.equal(JSON.stringify(payload).includes(token),false);
      });
    }
    assert.equal(JSON.stringify(logs).includes(secret),false);
    assert.equal(JSON.stringify(logs).includes(token),false);
  } finally { globalThis.fetch = originalFetch; }
});
