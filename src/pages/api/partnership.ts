import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';

const clean = (value: unknown, max = 200) => String(value ?? '').trim().slice(0, max);

export const POST: APIRoute = async ({ request }) => {
  const db = (env as any).DB;
  if (!db) return new Response(JSON.stringify({ error: 'DB unavailable' }), { status: 500 });

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== 'object') {
    return new Response(JSON.stringify({ error: 'Invalid request.' }), { status: 400 });
  }

  const partnerType = clean(body.partner_type, 100);
  const fullName = clean(body.full_name, 200);
  const email = clean(body.email, 200);
  const phone = clean(body.phone, 50);
  const profileDetails = clean(body.profile_details, 3000);
  const proposal = clean(body.proposal, 5000);

  if (!partnerType || !fullName || !email || !phone || !profileDetails || !proposal) {
    return new Response(JSON.stringify({ error: 'Please complete all required partnership fields.' }), { status: 400 });
  }

  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailPattern.test(email)) {
    return new Response(JSON.stringify({ error: 'Please enter a valid email address.' }), { status: 400 });
  }

  const goals = clean(body.partnership_goals, 1500);
  const idResult = await db.prepare(
    `INSERT INTO partnership_applications
      (partner_type, full_name, organization, position, country, city, website, email, phone,
       communication_method, profile_details, partnership_goals, what_they_offer, what_they_need, proposal, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'New')`
  ).bind(
    partnerType,
    fullName,
    clean(body.organization, 200),
    clean(body.position, 150),
    clean(body.country, 120),
    clean(body.city, 120),
    clean(body.website, 500),
    email,
    phone,
    clean(body.communication_method, 50) || 'Email',
    profileDetails,
    goals,
    clean(body.what_they_offer, 3000),
    clean(body.what_they_need, 3000),
    proposal
  ).run();

  const numericId = Number(idResult.meta?.last_row_id);
  if (!numericId) {
    return new Response(JSON.stringify({ error: 'Application was stored, but an ID could not be generated.' }), { status: 500 });
  }

  const partnershipId = `SP-${String(numericId).padStart(4, '0')}`;
  await db.prepare(
    `UPDATE partnership_applications SET partnership_id = ?, updated_at = datetime('now') WHERE id = ?`
  ).bind(partnershipId, numericId).run();

  return new Response(JSON.stringify({ ok: true, partnership_id: partnershipId }), { status: 200 });
};
