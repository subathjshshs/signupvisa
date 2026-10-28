import { registerHooks } from 'node:module';

// Only loaded by test:forms; production always uses Cloudflare's real binding.
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === 'cloudflare:workers') {
      return { url: 'data:text/javascript,export const env = globalThis.__formTestEnv;', shortCircuit: true };
    }
    return nextResolve(specifier, context);
  },
});
