# Native SIGNUP blog publishing

Staff URL: https://signupvisa.com/admin/blog/
Published archive: https://signupvisa.com/blog/
Published posts: https://signupvisa.com/blog/{slug}/

## Deployment / activation
The dashboard reuses the **existing** Cloudflare Access application and allowlist used by /admin/partners/. The Access application must protect **all paths under /admin/**, including:
- /admin/blog/
- /admin/blog/manage/
- /admin/blog/preview/{id}/
- /admin/blog/image/{id}/

The blog reuses:
- Worker D1 binding DB (same D1 database; separate blog_posts table)
- Private R2 binding PARTNER_LOGOS, with an isolated blog/images/ key prefix

No new R2 bucket, DNS hostname, password or third-party publishing service is required. Do not enable public R2 access.

On the **first authorised GET** to /admin/blog/, the app executes CREATE TABLE/INDEX IF NOT EXISTS for blog_posts. The same additive schema is recorded in migrations/0002_blog_posts.sql for reproducibility. Do not reset or import schema.sql: the existing leads, partnership applications and partner_institutions records must remain intact.

If a restricted production D1 account cannot execute CREATE TABLE, run this **additive** migration through your approved production procedure:
  npx wrangler d1 execute signupvisa --remote --file migrations/0002_blog_posts.sql

The dashboard intentionally fails closed if Access JWT validation, D1, or private R2 binding is missing.

## Publishing
1. Open /admin/blog/ via staff Access sign-in.
2. Enter a title, unique English URL slug, category, author, and summary.
3. Add article body using safe Markdown: ## heading, ### subheading, **bold**, - bullet, 1. numbered list, or [text](https://official-site.example).
4. Optionally upload a JPG, PNG or WebP cover image up to 2 MB.
5. Click Save draft. Use the saved article's Preview link to review it as it would appear publicly.
6. Once factual details, image rights and sources are checked, click Publish article.
7. To unpublish an existing article, edit it and click Unpublish & save draft. Draft articles and their images are inaccessible on public paths.

Publishing does not need a GitHub commit or site rebuild; articles are stored in D1 and loaded on each request. The published posts appear on /blog/, as native article cards above the existing Blogger listing. Published routes are included in /sitemap.xml.

Existing Blogger articles remain at their original URLs and are not automatically copied, redirected or removed. No Blogger-to-native migration is performed in this phase. An article's slug is permanent once shared; changing it without a redirect can break links.

## Security
- Blog mutations require a cryptographically validated Cloudflare Access JWT, explicit staff email allowlist, and same-origin form submission.
- Draft previews and private image routes require the same JWT.
- Public article and public image handlers only serve published rows.
- HTML is escaped from article Markdown. Embedded arbitrary HTML, scripts and raw iframes are unsupported.
- Form size is capped at 3 MB; image size at 2 MB; JPG/PNG/WebP file signatures and content types are checked.
- The blog storage prefix is separate from existing partner institution logos. Users cannot select an arbitrary R2 key.
- No published post is created on activation, and the app does not change D1 lead tables.

## Smoke-test checklist
- Verify a signed-out request to each /admin/blog/ route fails.
- Create a draft; verify public article and cover paths return 404.
- Open authenticated preview; verify escaped script/HTML appears as text.
- Publish; verify article, image, /blog/ listing and sitemap contain the article.
- Unpublish; verify it disappears from public listing and sitemap, and public URL/cover return 404.
- Verify old Blogger links and /admin/partners/ still work.
- Check narrow mobile and desktop views, keyboard navigation and readability.
- Back up D1/R2 before major migrations or bulk imports.

## Limitations / next phase
This first editor uses safe Markdown, not full WYSIWYG. It does not yet support inline image uploads, automatic Blogger migration, scheduled posts, revisions, multi-user roles, native related-article suggestions, or redirects after manual slug changes. Add these separately, based on actual editorial needs.


## Blogger historical archive import (Phase 3)

Import URL: /admin/blog/ (staff-only; use the "Import all available Blogger posts as drafts" button).

1. **Before importing:** Save a Blogger backup/Google Takeout archive independently. The importer does not modify Blogger or the existing blog subdomain.
2. Sign in through the existing Cloudflare Access staff page. On /admin/blog/, click "Import all available Blogger posts as drafts" once; leave the browser tab open until it reports completion. The page requests five Blogger posts at a time, up to 600. If it stops, click again: existing records are deduplicated by the original permalink.
3. Imported posts have **draft** status. They are not added to the public blog, sitemap or public article routes until you review and publish them.
4. Open an imported article in the editor and click Preview. Review the title, source links, date, article formatting, image placements and whether the information is still accurate. Old HTML is backed up privately in R2 and can be downloaded from the editor. A safe Markdown conversion is used for the editor. Since complex Blogger tables, embedded media and custom HTML may not convert identically, compare with the original.
5. The importer tries to copy each featured image only when hosted on a trusted Google/Blogger image host and under 2 MB. Otherwise, it records the old image URL and leaves the cover blank for manual upload. Inline images are converted to clearly labelled links and must be reviewed if image display is needed in the new design.
6. Download the old-to-new URL map from /admin/blog/mappings.csv and retain it for migration tracking. It records the original URL, intended new URL, date, post status, cover status and redirect status.
7. **SEO cutover is separate**: while Blogger URLs still serve original articles, an imported post remains canonical to the old Blogger URL even if it is published on the new site. Migrated copies are excluded from the native sitemap. Do NOT remove Blogger, change its DNS, or set bulk redirects until you have verified the new content and images.
8. When the archive has been reviewed, configure and test old-path → new-path 301 redirects from the Blogger subdomain and only then plan to switch canonicals and sitemap inclusion for those entries. That final cutover is intentionally not automated by this import feature.

### Limitations and requirements

- The public Blogger feed exposes **published posts**, not private drafts, deleted posts or private media. Blogger export/Google Takeout is required to preserve any non-public content.
- If the public feed is disabled, blocked or returns invalid JSON, the importer stops safely with an error. It does not invent records or silently mark the migration as successful.
- Import batches run only while the staff member has the dashboard open and the Cloudflare Access session is valid. There is no background task.
- Cloudflare D1/R2/Worker usage may incur charges outside free allowances. Raw HTML backups and copied covers occupy private R2 storage.
- The importer does not automatically copy videos, scripts, embeds, interactive widgets or images from arbitrary third-party hosts.
- The tool never updates or deletes legacy Blogger content, leads or partner institution records.

### Verification checklist

- Run blog validation tests and Astro build from CI.
- Confirm Access denies unauthenticated import, URL map download and raw HTML backup requests.
- Import five records into a staging environment with separate D1/R2 (never attach a PR preview to production write bindings), verify dates, links, source URL, cover and private HTML backup.
- Repeat the same page import: duplicates must be skipped.
- Check that drafts are absent from the public archive, sitemap, article pages and image endpoints.
- Preview and manually publish one fully reviewed import; verify its canonical link still points to the original Blogger permalink until the redirect handover is verified.
- Check redirects individually after cutover before changing canonical status.

