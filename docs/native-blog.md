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
