import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formVerification } from '../src/lib/turnstile-client';

function fixture(siteKey = 'public-key') {
  const timers = new Map<number, () => void>();
  let counter = 0;
  const status = {textContent: ''};
  const container = {};
  const values = new Map<string, string>();
  const callbacks = new Map<string, Record<string, any>>();
  let expired = false;
  let resets = 0;
  const api = {
    render(target: unknown, options: Record<string, any>) {
      assert.equal(target, container);
      const id = String(callbacks.size);
      callbacks.set(id, options); values.set(id, ''); return id;
    },
    getResponse(id: string) { return values.get(id) || ''; },
    isExpired() { return expired; },
    reset(id: string) { resets++; values.set(id, ''); },
  };
  const scripts: any[] = [];
  (globalThis as any).window = {
    turnstile: api,
    setTimeout(callback: () => void) { timers.set(++counter, callback); return counter; },
    clearTimeout(id: number) { timers.delete(id); },
  };
  (globalThis as any).document = {
    createElement() { return {remove() {}}; },
    head: {append(script: any) { scripts.push(script); }},
  };
  const root = {
    dataset: {siteKey, action: 'partnership'},
    querySelector(selector: string) { return selector === '[data-verification-widget]' ? container : status; },
  };
  const input = {value: 'A genuine visitor’s completed details'};
  const form = {querySelector() { return root; }, input} as any;
  return {form, status, api, callbacks, values, timers, scripts,
    expire() { expired = true; }, get resets() { return resets; }};
}

test('background verification, expiration, error and retries preserve visitor input', async () => {
  const f = fixture();
  const check = formVerification(f.form);
  check.warmup();
  await Promise.resolve(); await Promise.resolve();
  const options = f.callbacks.get('0')!;
  assert.equal(options.appearance, 'interaction-only');
  assert.equal(options['refresh-expired'], 'auto');
  assert.equal(options['refresh-timeout'], 'auto');
  assert.equal(options.action, 'partnership');
  assert.equal(options['response-field'], false);
  f.values.set('0', 'background-token');
  assert.equal(await check.token(), 'background-token');
  f.expire();
  const pending = check.token();
  await Promise.resolve(); await Promise.resolve();
  assert.equal(f.resets, 1);
  options.callback('fresh-token');
  assert.equal(await pending, 'fresh-token');
  assert.equal(f.timers.size, 0);
  const error = check.token();
  await Promise.resolve(); await Promise.resolve();
  options['error-callback']();
  await assert.rejects(error, /details are still here/);
  check.reset();
  const retry = check.token();
  await Promise.resolve(); await Promise.resolve();
  options.callback('retry-token');
  assert.equal(await retry, 'retry-token');
  assert.equal(f.form.input.value, 'A genuine visitor’s completed details');
});

test('slow or unanswered challenges re-enable retry without an endless pending promise', async () => {
  const f = fixture(); const check = formVerification(f.form);
  const pending = check.token();
  for (let i = 0; i < 8; i++) await Promise.resolve();
  for (const callback of f.timers.values()) callback();
  await assert.rejects(pending, /try verification again/);
  assert.equal(f.timers.size, 0);
  assert.equal(f.form.input.value, 'A genuine visitor’s completed details');
});

test('missing site key gives a contact alternative', async () => {
  const f = fixture(''); const check = formVerification(f.form);
  await assert.rejects(check.token(), /email address below/);
  assert.equal(f.callbacks.size, 0);
});

test('blocked script can be loaded again on submit without refreshing the form', async () => {
  const f = fixture();
  delete (globalThis as any).window.turnstile;
  const check = formVerification(f.form);
  const first = check.token();
  f.scripts[0].onerror();
  await assert.rejects(first, /could not load/);
  assert.equal(f.timers.size, 0);
  const retry = check.token();
  assert.equal(f.scripts.length, 2);
  (globalThis as any).window.turnstile = f.api;
  f.scripts[1].onload();
  for (let i = 0; i < 8; i++) await Promise.resolve();
  f.callbacks.get('0')!.callback('recovered-token');
  assert.equal(await retry, 'recovered-token');
  assert.equal(f.resets, 0); // Submit must not restart an active challenge.
  assert.equal(f.form.input.value, 'A genuine visitor’s completed details');
});
