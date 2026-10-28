type Turnstile = {
  render(container: HTMLElement, options: Record<string, unknown>): string;
  getResponse(id: string): string;
  isExpired(id: string): boolean;
  reset(id: string): void;
};
const browser = () => window as unknown as { turnstile?: Turnstile };
let loading: Promise<Turnstile> | undefined;

function loadTurnstile(): Promise<Turnstile> {
  if (browser().turnstile) return Promise.resolve(browser().turnstile!);
  if (loading) return loading;
  loading = new Promise<Turnstile>((resolve, reject) => {
    const script = document.createElement('script');
    const timeout = window.setTimeout(fail, 15000);
    function fail() {
      window.clearTimeout(timeout);
      script.remove();
      loading = undefined; // A later submit can retry loading without losing the form.
      reject(new Error('Verification could not load. Please check your connection and try again.'));
    }
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    script.async = true;
    script.onerror = fail;
    script.onload = () => {
      if (!browser().turnstile) return fail();
      window.clearTimeout(timeout);
      resolve(browser().turnstile!);
    };
    document.head.append(script);
  });
  return loading;
}

export function formVerification(form: HTMLFormElement) {
  const root = form.querySelector<HTMLElement>('[data-form-verification]')!;
  const container = root.querySelector<HTMLElement>('[data-verification-widget]')!;
  const status = root.querySelector<HTMLElement>('[data-verification-status]')!;
  let api: Turnstile | undefined;
  let id: string | undefined;
  let starting: Promise<void> | undefined;
  let needsReset = false;
  let waiter: { resolve(token: string): void; reject(error: Error): void } | undefined;
  const message = 'Please try verification again. Your details are still here.';

  function failed() {
    needsReset = true;
    status.textContent = message;
    waiter?.reject(new Error(message));
  }
  function start(): Promise<void> {
    if (id !== undefined) return Promise.resolve();
    if (starting) return starting;
    starting = (async () => {
      if (!root.dataset.siteKey) throw new Error('Online verification is temporarily unavailable. Please use the email address below.');
      api = await loadTurnstile();
      id = api.render(container, {
        sitekey: root.dataset.siteKey,
        action: root.dataset.action,
        theme: 'light',
        size: 'flexible',
        appearance: 'interaction-only',
        'response-field': false,
        retry: 'auto',
        'refresh-expired': 'auto',
        'refresh-timeout': 'auto',
        callback: (token: string) => { needsReset = false; status.textContent = ''; waiter?.resolve(token); },
        'error-callback': () => { failed(); return true; },
        'timeout-callback': failed,
        'expired-callback': () => { status.textContent = ''; },
      });
    })().finally(() => { starting = undefined; });
    return starting;
  }
  function warmup() {
    // Called only when the widget's form step is visible.
    void start().catch((error: Error) => { status.textContent = error.message; });
  }
  async function token(): Promise<string> {
    await start();
    const existing = api!.getResponse(id!);
    if (existing && !api!.isExpired(id!)) return existing;
    status.textContent = 'Checking verification… Please complete the check if it appears.';
    return new Promise<string>((resolve, reject) => {
      const timeout = window.setTimeout(() => {
        waiter?.reject(new Error(message));
        status.textContent = message;
        needsReset = true;
      }, 60000);
      const finish = () => { window.clearTimeout(timeout); waiter = undefined; };
      waiter = {
        resolve: (value) => { finish(); resolve(value); },
        reject: (error) => { finish(); reject(error); },
      };
      // Do not interrupt an interaction already in progress when Submit is clicked.
      if (needsReset || api!.isExpired(id!)) {
        needsReset = false;
        api!.reset(id!);
      }
    });
  }
  function reset() {
    if (api && id !== undefined) { needsReset = false; api.reset(id); }
  }
  return { warmup, token, reset };
}
