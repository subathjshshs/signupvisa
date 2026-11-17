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
  partner_type: 'Institution', country: 'Bangladesh', profile_details: 'Test profile', proposal: 'Test proposal',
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

test('short partnership enquiries preserve the D1 and Sheets/Telegram payload contract', async (t) => {
  const originalFetch = globalThis.fetch;
  const inserts: unknown[][] = [];
  const copies: Record<string, unknown>[] = [];
  let verified = false;
  runtime.TURNSTILE_SECRET_KEY = 'short-form-test-secret';
  runtime.FORM_RATE_LIMITER = { async limit() { return { success: true }; } };
  runtime.DB = { prepare(sql: string) {
    assert.equal(verified, true, 'no D1 work before verification');
    let values: unknown[] = [];
    return {
      bind(...args: unknown[]) { values = args; return this; },
      async run() {
        if (sql.includes('INSERT INTO partnership_applications')) inserts.push(values);
        return { meta: { last_row_id: 42 } };
      },
    };
  }};
  globalThis.fetch = (async (url: any, options: any) => {
    if (String(url).includes('/siteverify')) {
      verified = true;
      return Response.json({ success: true, action: 'partnership', hostname: 'signupvisa.com' });
    }
    assert.ok(String(url).includes('AKfycbyAFxYF_jueVSuyFGfKxGdYZ3Qp0ecGFNbvd3XrcI6d4Cn7_0hQbo2JIQ9oRJFbNpnwLA/exec'));
    assert.ok(inserts.length > copies.length, 'save to D1 before the downstream copy');
    copies.push(JSON.parse(options.body));
    return Response.json({ok: true});
  }) as typeof fetch;
  const minimum = {
    partner_type: 'Teacher / IELTS / PTE Instructor', full_name: 'Example Teacher',
    country: 'Bangladesh', phone: '+880 1700000000', proposal: 'I would like to refer students.',
    'cf-turnstile-response': 'short-form-test-token',
  };
  const run = async (body: unknown) => {
    verified = false;
    return partnership({request: request('partnership', body)} as any);
  };
  const expectedKeys = [
    'partnership_id','submitted_at','status','partner_type','full_name','organization',
    'position','country','city','website','email','phone','communication_method',
    'profile_details','partnership_goals','what_they_offer','what_they_need','proposal',
  ].sort();
  try {
    await t.test('required WhatsApp and optional email; no removed fields required', async () => {
      const response = await run(minimum);
      assert.equal(response.status, 200);
      assert.deepEqual(await response.json(), {ok: true, partnership_id: 'SP-0042'});
      const copy = copies.at(-1)!;
      assert.deepEqual(Object.keys(copy).sort(), expectedKeys);
      assert.equal(copy.email, '');
      assert.equal(copy.phone, minimum.phone);
      assert.equal(copy.partner_type, minimum.partner_type);
      assert.equal(copy.communication_method, 'WhatsApp');
      assert.equal(copy.proposal, minimum.proposal);
      for (const key of ['profile_details','partnership_goals','position','city','what_they_offer','what_they_need']) {
        assert.equal(copy[key], '');
      }
      const row = inserts.at(-1)!;
      assert.equal(row[7], '', 'email NOT NULL remains satisfied without a migration');
      assert.equal(row[8], minimum.phone);
      assert.equal(row[14], minimum.proposal);
      assert.equal(JSON.stringify(copy).includes('short-form-test-token'), false);
    });
    await t.test('Other text is stored in the existing partner_type column/key', async () => {
      assert.equal((await run({...minimum, partner_type: 'Other', partner_type_other: 'Education event organiser'})).status, 200);
      assert.equal(copies.at(-1)!.partner_type, 'Other: Education event organiser');
      assert.equal(inserts.at(-1)![0], 'Other: Education event organiser');
      assert.deepEqual(Object.keys(copies.at(-1)!).sort(), expectedKeys);
    });
    await t.test('legacy fields and existing communication preference remain intact', async () => {
      assert.equal((await run({...minimum, partner_type: 'Other', profile_details: 'Legacy profile', email: 'example@example.com',
        what_they_offer: 'Student network', partnership_goals: 'Student Referrals||Joint Marketing',
        communication_method: 'Email', position: 'Director', city: 'Dhaka'})).status, 200);
      const copy = copies.at(-1)!;
      assert.equal(copy.partner_type, 'Other');
      assert.equal(copy.profile_details, 'Legacy profile');
      assert.equal(copy.what_they_offer, 'Student network');
      assert.equal(copy.partnership_goals, 'Student Referrals||Joint Marketing');
      assert.equal(copy.communication_method, 'Email');
      assert.equal(copy.email, 'example@example.com');
      assert.equal(copy.city, 'Dhaka');
    });
    await t.test('optional proposal can be blank without changing storage and webhook contracts', async () => {
      const response = await run({...minimum, proposal: ''});
      assert.equal(response.status, 200);
      assert.equal(inserts.at(-1)![14], '');
      assert.equal(copies.at(-1)!.proposal, '');
    });
    await t.test('missing essentials, missing Other description and invalid optional email are rejected before storage', async () => {
      const beforeInserts = inserts.length;
      const beforeCopies = copies.length;
      for (const body of [
        {...minimum, phone: ''}, {...minimum, country: ''}, {...minimum, full_name: ''},
        {...minimum, partner_type: ''},
        {...minimum, email: 'invalid email'}, {...minimum, partner_type: 'Other', partner_type_other: '   '},
      ]) assert.equal((await run(body)).status, 400);
      assert.equal(inserts.length, beforeInserts);
      assert.equal(copies.length, beforeCopies);
    });
    await t.test('an unverified short enquiry cannot reach D1 or downstream integrations', async () => {
      const beforeInserts = inserts.length;
      const beforeCopies = copies.length;
      assert.equal((await run({...minimum, 'cf-turnstile-response': ''})).status, 403);
      assert.equal(inserts.length, beforeInserts);
      assert.equal(copies.length, beforeCopies);
    });
  } finally { globalThis.fetch = originalFetch; }
});
