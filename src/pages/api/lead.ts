import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { requireFormVerification } from '../../lib/turnstile';

const GOOGLE_SHEET_WEBHOOK = 'https://script.google.com/macros/s/AKfycbz8HHH5Czhx23sL5SnXZHZKdNEYriFyJEWUjHyWIgXUp8ZMAgUVsmPxjDZdICM7OeMBWw/exec';

export const POST: APIRoute = async ({ request }) => {
  const db = (env as any).DB;
  if (!db) return new Response(JSON.stringify({ error: 'DB unavailable' }), { status: 500 });

  const rawBody = await request.text();
  if (rawBody.length > 8192) return new Response(JSON.stringify({ error: 'Submission is too large.' }), { status: 413 });
  let body: Record<string, unknown> | null;
  try {
    body = JSON.parse(rawBody || 'null') as Record<string, unknown> | null;
  } catch {
    return new Response(JSON.stringify({ error: 'Invalid request.' }), { status: 400 });
  }
  if (!body || Array.isArray(body) || typeof body.full_name !== 'string' ||
      typeof body.phone !== 'string' || !body.full_name.trim() || !body.phone.trim()) {
    return new Response(JSON.stringify({ error: 'Missing required fields' }), { status: 400 });
  }

  if (String(body.website_confirm ?? '').trim()) {
    return new Response(JSON.stringify({ error: 'Invalid submission.' }), { status: 400 });
  }

  const verificationError = await requireFormVerification(
    body, (env as Env).TURNSTILE_SECRET_KEY, 'lead', request,
  );
  if (verificationError) return verificationError;

  const clientIp = request.headers.get('CF-Connecting-IP');
  const rateLimiter = (env as any).FORM_RATE_LIMITER;
  if (clientIp && rateLimiter) {
    try {
      const { success } = await rateLimiter.limit({ key: `lead:${clientIp}` });
      if (!success) return new Response(JSON.stringify({ error: 'Too many submissions. Please wait a minute and try again.' }), { status: 429 });
    } catch {
      // Keep enquiries available if the rate-limit service is temporarily unavailable.
    }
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

