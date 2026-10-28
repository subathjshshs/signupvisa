/// <reference path="../.astro/types.d.ts" />
/// <reference types="astro/client" />

type Runtime = import('@astrojs/cloudflare').Runtime<Env>;

declare namespace App {
  interface Locals extends Runtime {}
}

interface Env {
  TURNSTILE_SECRET_KEY?: string;
  PUBLIC_TURNSTILE_SITE_KEY?: string;
  DB: D1Database;
  PARTNER_LOGOS?: R2Bucket;
  PARTNER_ADMIN_ACCESS_DOMAIN?: string;
  PARTNER_ADMIN_ACCESS_AUD?: string;
  PARTNER_ADMIN_EMAILS?: string;
}


