# SIGNUP Admin rollout

The dashboard is at `/admin/`. Existing blog and partner URLs continue to work. Public content keeps the existing D1 tables, R2 binding, and publication rules.

## Preview and role activation

1. Use staging Access settings, a separate D1 database and a separate private R2 bucket for write tests. Include the dashboard path and all nested admin paths in the same Cloudflare Access application and confirm its audience matches the Worker configuration.
2. Apply `migrations/0003_admin_activity.sql` to the staging database. It adds a table without changing existing records. Apply it to production before launch so the dashboard can record activity from the first deploy.
3. Keep `PARTNER_ADMIN_EMAILS` as the approved Worker email list. Set `PARTNER_ADMIN_MASTER_EMAILS` to a comma-separated subset containing at least one verified owner account. Approved accounts outside that subset become staff. Seeing someone in the dashboard does not grant Cloudflare Access. They must also be allowed by its policy.
4. Until `PARTNER_ADMIN_MASTER_EMAILS` is set, all accounts in the existing approved list retain their legacy access. Verify the master account and a separate staff account in staging before enabling the new role setting in production. Empty or inconsistent master configuration fails closed.
5. Verify master publishing, staff draft-only writes, previews, logo visibility, denied staff access to delete/import/backup routes and role removal. Check the public blog, partner logos, enquiries and the direct Worker address.

Staff share a private draft workspace. They can create and edit drafts and hidden institutions, then ask a master to publish. Changing a published record remains a master action. This release has no pending-revision or separate review queue. Staff accounts are maintained in Cloudflare and reflected in the dashboard. The activity panel shows recent successful management actions after the migration. Logging is best effort and is not a compliance audit trail.

## Password-based sign-in

Keep the existing email PIN until an account owner connects a managed identity provider to the Access application. Users then authenticate through their individual work accounts, and SIGNUP continues to resolve roles from the verified email. Configure MFA, test both roles and account recovery, then switch the normal login method. Keep an owner-controlled recovery path. Do not store account passwords in D1 or use a shared admin password.

[Cloudflare identity providers](https://developers.cloudflare.com/cloudflare-one/integrations/identity-providers/) · [MFA enforcement](https://developers.cloudflare.com/cloudflare-one/access-controls/policies/mfa-requirements/)
