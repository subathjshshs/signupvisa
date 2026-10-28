import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { requireFormVerification } from '../../lib/turnstile';

const clean = (value: unknown, max = 200) => String(value ?? '').trim().slice(0, max);

export const POST: APIRoute = async ({ request }) => {
  const db = (env as any).DB;
  if (!db) return new Response(JSON.stringify({ error: 'DB unavailable' }), { status: 500 });

  const rawBody = await request.text();
  if (rawBody.length > 20000) return new Response(JSON.stringify({ error: 'Submission is too large.' }), { status: 413 });
  let body: Record<string, unknown> | null;
  try {
    body = JSON.parse(rawBody || 'null') as Record<string, unknown> | null;
  } catch {
    return new Response(JSON.stringify({ error: 'Invalid request.' }), { status: 400 });
  }
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return new Response(JSON.stringify({ error: 'Invalid request.' }), { status: 400 });
  }

  if (String(body.website_confirm ?? '').trim()) {
    return new Response(JSON.stringify({ error: 'Invalid submission.' }), { status: 400 });
  }

  const selectedType = clean(body.partner_type, 100);
  const otherType = clean(body.partner_type_other, 93);
  // Cached five-step forms described Other in their required profile field.
  if (selectedType === 'Other' && !otherType && !clean(body.profile_details, 3000)) {
    return new Response(JSON.stringify({ error: 'Please describe your partner type.' }), { status: 400 });
  }
  const partnerType = selectedType === 'Other' && otherType ? `Other: ${otherType}` : selectedType;
  const fullName = clean(body.full_name, 200);
  const email = clean(body.email, 200);
  const phone = clean(body.phone, 50);
  const country = clean(body.country, 120);
  const profileDetails = clean(body.profile_details, 3000);
  const proposal = clean(body.proposal, 5000);

  if (!partnerType || !fullName || !phone || !country || !proposal) {
    return new Response(JSON.stringify({ error: 'Please complete all required partnership fields.' }), { status: 400 });
  }

  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (email && !emailPattern.test(email)) {
    return new Response(JSON.stringify({ error: 'Please enter a valid email address.' }), { status: 400 });
  }

  const verificationError = await requireFormVerification(
    body, (env as Env).TURNSTILE_SECRET_KEY, 'partnership', request,
  );
  if (verificationError) return verificationError;

  const clientIp = request.headers.get('CF-Connecting-IP');
  const rateLimiter = (env as any).FORM_RATE_LIMITER;
  if (clientIp && rateLimiter) {
    try {
      const { success } = await rateLimiter.limit({ key: `partnership:${clientIp}` });
      if (!success) return new Response(JSON.stringify({ error: 'Too many submissions. Please wait a minute and try again.' }), { status: 429 });
    } catch {
      // Keep genuine partnership enquiries available if rate limiting is temporarily unavailable.
    }
  }

  // Keep the endpoint safe to deploy even when the production D1 database
  // has not yet been refreshed from the repository schema.
  await db.prepare(`
    CREATE TABLE IF NOT EXISTS partnership_applications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      partnership_id TEXT UNIQUE,
      partner_type TEXT NOT NULL,
      full_name TEXT NOT NULL,
      organization TEXT,
      position TEXT,
      country TEXT,
      city TEXT,
      website TEXT,
      email TEXT NOT NULL,
      phone TEXT,
      communication_method TEXT,
      profile_details TEXT,
      partnership_goals TEXT,
      what_they_offer TEXT,
      what_they_need TEXT,
      proposal TEXT NOT NULL,
      status TEXT DEFAULT 'New',
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now'))
    )
  `).run();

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
    country,
    clean(body.city, 120),
    clean(body.website, 500),
    email,
    phone,
    clean(body.communication_method, 50) || 'WhatsApp',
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

  // Save to D1 first. Google Sheets / Telegram are downstream copies.
  // If the webhook is unavailable, the partnership application remains safe in D1.
  const partnershipWebhook = 'https://script.google.com/macros/s/AKfycbyAFxYF_jueVSuyFGfKxGdYZ3Qp0ecGFNbvd3XrcI6d4Cn7_0hQbo2JIQ9oRJFbNpnwLA/exec';

  const webhookPayload = {
    partnership_id: partnershipId,
    submitted_at: new Date().toISOString(),
    status: 'New',
    partner_type: partnerType,
    full_name: fullName,
    organization: clean(body.organization, 200),
    position: clean(body.position, 150),
    country: country,
    city: clean(body.city, 120),
    website: clean(body.website, 500),
    email,
    phone,
    communication_method: clean(body.communication_method, 50) || 'WhatsApp',
    profile_details: profileDetails,
    partnership_goals: goals,
    what_they_offer: clean(body.what_they_offer, 3000),
    what_they_need: clean(body.what_they_need, 3000),
    proposal,
  };

  try {
    const webhookResponse = await fetch(partnershipWebhook, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(webhookPayload),
      // Bound downstream waits without changing the payload or D1-first flow.
      signal: AbortSignal.timeout(1500),
    });

    if (!webhookResponse.ok) {
      console.error('Partnership Google Apps Script returned:', webhookResponse.status);
    }
  } catch (error) {
    console.error('Partnership Google Sheets/Telegram webhook error:', error);
  }

  return new Response(JSON.stringify({ ok: true, partnership_id: partnershipId }), { status: 200 });
};

