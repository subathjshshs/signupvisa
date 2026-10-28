# Institution logo management

Staff page: `/admin/partners/`. Published logos appear below the country cards on the main `/destinations/` page only. Individual country pages and enquiry endpoints are unchanged. No sample/assumed relationships are seeded.

## One-time activation

The feature stays inactive until storage and sign-in are configured. A missing catalogue hides the public strip without breaking the page; missing authentication settings deny all staff access.

1. Create a **private** Cloudflare R2 bucket named `signupvisa-partner-logos`. Keep public bucket access disabled. Review R2 plan/usage before enabling it.
2. Uncomment the `[[r2_buckets]]` block at the bottom of `wrangler.toml` and deploy with the `PARTNER_LOGOS` binding. Ensure dashboard-managed bindings, if used, match the deployment configuration and are not removed on later deploys.
3. Create only the new table/index in the existing production D1 database:

   ```sh
   npx wrangler d1 execute signupvisa --remote --file migrations/0001_partner_institutions.sql
   ```

   Do not reset D1 or rerun `schema.sql`. This additive migration leaves leads and partnership applications intact.
4. In Zero Trust, create a self-hosted Cloudflare Access application covering `signupvisa.com/admin/*` and `www.signupvisa.com/admin/*` if the www host is served. Use an explicit Allow policy for approved staff emails, with email one-time PIN or your chosen identity provider. Do not use Everyone/Bypass policies. Use a short session such as one hour. The management form action and draft-logo paths must be covered by the **same** Access application as the staff page.
5. Set the following **Worker runtime** variables:

   | Variable | Value |
   | --- | --- |
   | `PARTNER_ADMIN_ACCESS_DOMAIN` | Team hostname only, e.g. `your-team.cloudflareaccess.com` |
   | `PARTNER_ADMIN_ACCESS_AUD` | That Access application's Application Audience (AUD) tag |
   | `PARTNER_ADMIN_EMAILS` | Comma-separated, explicitly approved staff email addresses |

   The server verifies the RS256 token signature, issuer, audience, expiry and allowed email. Identity headers alone do not grant access, including on direct Worker URLs. No passwords/API secrets are exposed in the browser.
6. Deploy and complete the acceptance checks below. Preview environments need separate Access settings and storage bindings. Do not attach a preview branch casually to production write bindings. An unconfigured preview will deny management and hide the public strip.

## Adding and maintaining logos — no code deployment

1. Open `https://signupvisa.com/admin/partners/` and sign in with an approved staff email.
2. Enter institution name, country and its full HTTPS official website.
3. Upload a PNG, JPG or WebP up to 1 MB. SVG is unsupported. Aim for an image around 600 × 300 pixels, with transparent/white background and padding; the display contains the logo without stretching it.
4. Set the display order (smaller numbers first; ties sorted by name).
5. Tick **Publish this logo** and save, or leave unticked to save it hidden.
6. Use **Edit** to change details or replace the logo. **Hide logo** retains the record but removes public access. **Remove** requires confirmation and permanently removes the record and attempts to delete its private image.

Changes appear on subsequent page loads without a code deployment. Already-open pages need refreshing. Logo responses are not cached, so hidden/deleted images stop being served publicly. Failed cleanup can leave private, unreferenced R2 objects; no public route serves these. Back up D1 and R2 under the normal account policy.

Only publish institutions with permission to display their logo and a relationship supporting the heading “Our international partner institutions”. Partnership enquiry submissions do not automatically become public records.

## Public display

- No published records: no placeholder or empty section.
- One to four: static wrapping row.
- Five or more: continuous slow scroll, pause/resume button, pause on hover or keyboard focus.
- Reduced motion or JavaScript disabled: static list.
- Each logo links to the institution website. The duplicated loop is inert and hidden from assistive technology.

## Checks before launch

Run `npm run test:partners` and `npm run build`; Production Build CI runs both.

On a configured preview environment:

- Confirm unauthenticated/unapproved users cannot read staff pages or draft images, or submit mutations. Check the direct Worker URL too.
- Create hidden, edit, replace image, publish, reorder, hide and delete an institution. Verify each result on `/destinations/` and check another record remains unaffected.
- Confirm invalid websites, fake image types, oversize files, and cross-origin POSTs are rejected.
- Review at 320, 390, 768 and 1440px; check keyboard, links, pause/resume, reduced motion, no-JavaScript fallback and an ordinary preview student enquiry.

## References

- [Cloudflare Access JWT validation](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/)
- [R2 Worker API](https://developers.cloudflare.com/r2/api/workers/workers-api-reference/)
