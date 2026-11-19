import type { AdminRole, PartnerEnv } from './partner-admin';

export interface AdminActivity {
  occurred_at: string;
  actor_email: string;
  actor_role: AdminRole;
  action: string;
  record_id: string;
}

export async function recordAdminActivity(
  env: PartnerEnv,
  account: { email: string; role: AdminRole },
  action: string,
  recordId: string,
) {
  try {
    await env.DB?.prepare(
      'INSERT INTO admin_activity (occurred_at, actor_email, actor_role, action, record_id) VALUES (?, ?, ?, ?, ?)',
    ).bind(new Date().toISOString(), account.email, account.role, action, recordId).run();
  } catch {
    // A committed content change must not be reported as failed because activity storage is unavailable.
    console.error('Admin activity could not be recorded:', action);
  }
}

export async function recentAdminActivity(env: PartnerEnv): Promise<AdminActivity[] | null> {
  if (!env.DB) return null;
  try {
    const result = await env.DB.prepare(
      'SELECT occurred_at, actor_email, actor_role, action, record_id FROM admin_activity ORDER BY id DESC LIMIT 25',
    ).all<AdminActivity>();
    return result.results ?? [];
  } catch {
    return null;
  }
}
