# Turnstile spam-protection setup

This change protects the public student enquiry and partnership application endpoints with Cloudflare Turnstile verification and a honeypot field. Both endpoints reject submissions before inserting into D1 unless Turnstile verification succeeds.

## Required configuration before enabling the forms

1. In Cloudflare Turnstile, create a widget for the production hostnames actually used by SIGNUP (for example, `signupvisa.com` and `www.signupvisa.com` if both are active).
2. Add the widget's **site key** as the build environment variable `PUBLIC_TURNSTILE_SITE_KEY` in the Cloudflare project's build/deployment settings. This value is public and is embedded in the form pages.
3. Add the widget's **secret key** as a Worker secret named `TURNSTILE_SECRET_KEY`. Do not put the secret in source code, `.env.example`, or a `PUBLIC_*` variable. For Wrangler, use `npx wrangler secret put TURNSTILE_SECRET_KEY` from an authenticated environment targeting the correct production Worker.
4. Deploy only after both values are configured. If the secret is missing, the APIs fail closed with HTTP 503. If the public site key is missing, the pages display a configuration warning and client-side submission is blocked. This is intentional to avoid silently accepting unverified traffic.
5. Test both forms on the deployed site with a genuine Turnstile pass. Confirm one D1 record, one corresponding Google Sheets row, and the expected Telegram notification. Then test a request with no token and a request with a filled honeypot; neither should create a D1 record or reach the downstream webhook.

## What the implementation does

- Verifies the token server-side against Cloudflare Siteverify before D1 insertion.
- Requires the expected Turnstile action (`lead` or `partnership`) to match.
- Fails closed if verification is missing, invalid, or unavailable.
- Rejects submissions that fill the hidden `website_confirm` honeypot.
- Preserves the existing D1-first insert flow and Google Sheets webhook payloads for valid submissions.

## Rate limiting remains a separate dashboard task

No Cloudflare WAF/rate-limiting rule is created by this code change. After confirming the account's available features, configure a rule for POST requests to `/api/lead` and `/api/partnership` with a conservative per-IP threshold, then monitor legitimate submissions and adjust the threshold as needed. Do not rely on the honeypot or Turnstile as a substitute for rate limiting.
