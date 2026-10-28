# Form spam protection

## Audit and scope

The earlier Turnstile removal left `src/lib/turnstile.ts` and the old setup document in the repository, but neither public API called verification and neither form rendered the widget. The APIs had honeypots and a shared 5-request/minute/IP limiter. This restoration protects student `/api/lead` and `/api/partnership`; it does not change the partner admin, schemas, stored lead fields, or downstream payloads.

## Cloudflare configuration before deployment

1. Use the existing **SIGNUP Visa Production Forms** widget, in **Managed** mode. Allow the actual production hostnames (`signupvisa.com`, plus `www.signupvisa.com` only if it serves forms). Preview domains need their own allowed hostname or a separate test widget.
2. On the production **signupvisa Worker**, open **Settings → Variables and Secrets** (the runtime section, outside Build). Add `TURNSTILE_SECRET_KEY` as type **Secret**, using this widget's matching secret. A Build-only secret is unavailable to the live request handler. Never put it in source code or a `PUBLIC_*` value.
3. Keep `PUBLIC_TURNSTILE_SITE_KEY` in Build variables, or put that public value in runtime Variables and Secrets as type **Text**. The server-rendered form component accepts runtime first, then the existing build value. This is a public key and is intentionally visible in HTML. Configure both values on the correct production environment. Do not enable production with mismatched keys.
4. Obtain owner approval before deploying. The source changes alone do not confirm the dashboard keys, widget mode, hostname configuration or live verification. Do not expose secret values in screenshots or logs.

## Behaviour

- Managed verification runs in the background with interaction-only appearance. Student verification starts on page load. Partnership verification starts when the final form step becomes visible.
- Expired tokens and timed-out challenges refresh automatically. Submit waits for an available token, allowing up to 60 seconds for interaction; it does not immediately reject someone who clicks while verification is loading.
- Failed script loading can retry on the next submit. Failed verification, API errors and network failures leave typed fields intact and re-enable submission. Contact emails provide an alternative when verification is unavailable. Details remain only in the current page, not after a page reload.
- Siteverify runs before any D1 statement or notification. A token must be successful, single-use, match the form action, and match the request hostname. Missing, invalid, expired or reused tokens receive 403. Missing/wrong secret and verification service failures receive 503. There is no unverified D1 bypass during an outage.
- The lightweight Worker limiter allows 10 **verified** submissions/minute/IP **per form**, with separate keys for student and partnership forms. Invalid bot checks do not consume this allowance. This is approximate per-location rate limiting, not a global quota. If the limiter alone fails, valid Turnstile submissions remain available.
- Honeypots, existing input/body limits and D1-first storage remain. Sheets/Telegram connector errors cannot undo a successful D1 write. API requests are not automatically replayed, to avoid duplicate leads after ambiguous network failures.

## Checks

Run `npm run test:forms`, `npm run test:partners` and `npm run build`. Tests mock Siteverify and D1 and send no live enquiries. They cover both endpoints, rejected direct scripted submissions, action/hostname mismatch, expired/reused tokens, configuration/service failures, rate limits, D1-first success, downstream failures, client expiration/retry, slow challenges, missing site keys and script load recovery.

After approved deployment, first check both pages for configuration errors and try direct POSTs without a token (expect 403 and no D1 entry). Then submit one owner-authorised test enquiry through each actual form with real Turnstile verification; confirm one stored record per form and check existing downstream delivery separately. Test a long-lived form and mobile viewport, and monitor Turnstile analytics and genuine submission feedback. Do not claim the real dashboard configuration or end-to-end delivery is verified from a local build or mocked tests.


## Troubleshooting verification outages

The visitor-facing outage text remains simple. A rejected API response also includes a fixed `code` field so support can distinguish `MISSING_RUNTIME_SECRET`, `SECRET_REJECTED`, `SERVICE_HTTP_ERROR`, `SERVICE_INVALID_RESPONSE`, `SERVICE_INTERNAL_ERROR`, `SERVICE_TIMEOUT`, and `SERVICE_CONNECTION_ERROR`. Inspect the response to `/api/lead` or `/api/partnership` in the browser Network panel after a failed submission. The same code and form action appear in Worker error logs for service/configuration failures. These diagnostics never contain keys, tokens, visitor IPs, form fields, or raw exception messages. Normal invalid-token/action/hostname rejections have a response code but are not logged as service errors, avoiding log flooding by spam.

A configuration/service error does not establish that the public key belongs in a different location. Use the diagnostic code to identify the actual failure before changing matching keys or their placement.

For `SERVICE_HTTP_ERROR`, failed responses now also include `upstream_status` (the actual Siteverify HTTP status) and, when present, `upstream_errors` containing only documented, allowlisted Turnstile error strings. This does not include raw response bodies or headers. Structured secret, malformed-request and token error responses are classified even when Siteverify returns a non-2xx HTTP response. Non-2xx responses can never authorise a D1 write, including an unexpected body claiming success. This distinguishes a transport-level rejection from the API's structured reason without changing public/build variable placement.
