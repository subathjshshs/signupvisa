# Short partnership enquiry

The public form is one page with eight information fields: partner type, full name, organisation, country, WhatsApp, email, website and a short introduction. Partner type, name, country, WhatsApp and introduction are required; email is optional but validated when provided. The existing confirmation checkbox remains required.

Partner types are University / College, Education Agency, Referral / Marketing Partner, Language Centre, Teacher / IELTS / PTE Instructor, Corporate / Institutional and Other. Choosing Other reveals a required description. Its value is saved as `Other: <description>` in the existing `partner_type` field; no new D1 column or webhook key is added.

## Compatibility

- Keep `/api/partnership`, `partnership_applications` and the `SP-…` reference format.
- Store the short introduction in `proposal`. Do not require the removed `profile_details` field.
- Keep the full existing Sheets/Telegram webhook key set and endpoint. Omitted legacy fields are empty strings. Optional email is stored and sent as an empty string, satisfying the current D1 `NOT NULL` constraint without a schema migration.
- Default new enquiries to `communication_method: WhatsApp`. Retain a supplied preference and all supplied legacy fields from cached older forms. The older Other option remains accepted when its required profile description is present.
- Keep Turnstile's `partnership` action, the honeypot, the per-form limiter, D1-first persistence and error retries that preserve input. Begin verification on the visible form rather than waiting for an old final step.
- Existing records remain unchanged. No database migration is needed.

`npm run test:forms` covers minimal enquiries without email, required WhatsApp/country/introduction, conditional Other descriptions, legacy form compatibility, exact webhook keys, D1-first order and rejected unverified submissions. `npm run test:partners` checks the separate partner-management feature.

The external Google Apps Script implementation is not in this repository. Contract tests verify what the website sends, not whether that script imposes extra non-empty email or profile requirements. After owner-approved deployment, verify an authorised enquiry with no email and an Other enquiry in D1, Google Sheets and Telegram before claiming the external delivery path is confirmed. If that script requires an email, adjust its validation to match optional email while keeping its existing sheet columns and notifications.
