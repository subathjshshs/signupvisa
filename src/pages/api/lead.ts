import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { verifyTurnstile } from '../../lib/turnstile';

const GOOGLE_SHEET_WEBHOOK = 'https://script.google.com/macros/s/AKfycbz8HHH5Czhx23sL5SnXZHZKdNEYriFyJEWUjHyWIgXUp8ZMAgUVsmPxjDZdICM7OeMBWw/exec';

export const POST: APIRoute = async ({ request }) => {
  const db = (env as any).DB;
  if (!db) return new Response(JSON.stringify({ error: 'DB unavailable' }), { status: 500 });

  const body = await request.json().catch(() => null);
  if (!body || !body.full_name || !body.phone) {
    return new Response(JSON.stringify({ error: 'Missing required fields' }), { status: 400 });
  }

  if (String(body.website_confirm ?? '').trim()) {
    return new Response(JSON.stringify({ error: 'Invalid submission.' }), { status: 400 });
  }

  const verification = await verifyTurnstile(
    body['cf-turnstile-response'],
    (env as any).TURNSTILE_SECRET_KEY,
    'lead',
    request,
  );
  if (verification === 'unconfigured') {
    return new Response(JSON.stringify({ error: 'Form verification is temporarily unavailable.' }), { status: 503 });
  }
  if (verification === 'unavailable') {
    return new Response(JSON.stringify({ error: 'Could not verify the security check. Please try again.' }), { status: 503 });
  }
  if (verification !== 'verified') {
    return new Response(JSON.stringify({ error: 'Please complete the security check and try again.' }), { status: 403 });
  }

  const lead = {
    name: String(body.full_name).slice(0, 200),
    phone: String(body.phone).slice(0, 50),
    email: body.email ? String(body.email).slice(0, 200) : '',
    service: body.interested_service ? String(body.interested_service).slice(0, 100) : '',
    destination: body.interested_destination ? String(body.interested_destination).slice(0, 100) : '',
    message: body.message ? String(body.message).slice(0, 2000) : '',
  };

  await db
    .prepare(
      `INSERT INTO leads (full_name, phone, email, interested_service, interested_destination, message)
       VALUES (?, ?, ?, ?, ?, ?)`
    )
    .bind(
      lead.name,
      lead.phone,
      lead.email || null,
      lead.service || null,
      lead.destination || null,
      lead.message || null
    )
    .run();

  // D1 is the source of truth. Downstream notifications/copies must never
  // cause an otherwise successful lead submission to fail.
  try {
    await fetch(GOOGLE_SHEET_WEBHOOK, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(lead),
      // Do not make the student wait indefinitely for a downstream copy.
      signal: AbortSignal.timeout(1500),
    });
  } catch {
    // Keep the lead safely stored in D1 even if the external connector fails.
  }

  return new Response(JSON.stringify({ ok: true }), { status: 200 });
};
