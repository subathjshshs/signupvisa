import { PartnerError, type PartnerEnv } from './partner-admin';
export interface Partner {
  id: string; name: string; country: string; website: string; logo_key: string;
  logo_type: string; published: number; sort_order: number; updated_at: string;
}
export async function listPartners(env: PartnerEnv, publishedOnly = true): Promise<Partner[]> {
  if (!env.DB || !env.PARTNER_LOGOS) return [];
  const result = await env.DB.prepare(`SELECT * FROM partner_institutions ${publishedOnly ? 'WHERE published = 1' : ''} ORDER BY sort_order ASC, name COLLATE NOCASE ASC, id ASC`).all<Partner>();
  return result.results || [];
}
export async function getPartner(env: PartnerEnv, id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id) || !env.DB) return null;
  return env.DB.prepare('SELECT * FROM partner_institutions WHERE id = ?').bind(id).first<Partner>();
}
export function partnerFields(form: FormData) {
  const name = String(form.get('name') || '').trim();
  const country = String(form.get('country') || '').trim();
  const website = String(form.get('website') || '').trim();
  const order = String(form.get('sort_order') || '0').trim();
  if (!name || name.length > 160 || !country || country.length > 100 || website.length > 500) throw new PartnerError(400, 'Enter an institution name, country and valid website.');
  let url: URL;
  try { url = new URL(website); } catch { throw new PartnerError(400, 'Enter the full institution website, starting with https://.'); }
  if (url.protocol !== 'https:' || url.username || url.password) throw new PartnerError(400, 'Use an https:// website address without login details.');
  if (!/^-?\d{1,6}$/.test(order)) throw new PartnerError(400, 'Display order must be a whole number between -999999 and 999999.');
  return { name, country, website: url.toString(), sort_order: Number(order), published: form.get('published') === '1' ? 1 : 0 };
}
export const MAX_FORM_BYTES = 1100000;
export async function boundedForm(request: Request) {
  if (!request.headers.get('Content-Type')?.startsWith('multipart/form-data') && !request.headers.get('Content-Type')?.startsWith('application/x-www-form-urlencoded')) throw new PartnerError(415, 'Use the institution form.');
  if (Number(request.headers.get('Content-Length')) > MAX_FORM_BYTES) throw new PartnerError(413, 'Choose a logo smaller than 1 MB.');
  const reader = request.body?.getReader();
  if (!reader) throw new PartnerError(400, 'The form is empty.');
  const chunks: Uint8Array[] = []; let size = 0;
  while (true) { const {done,value} = await reader.read(); if (done) break; size += value.length; if (size > MAX_FORM_BYTES) { await reader.cancel(); throw new PartnerError(413, 'Choose a logo smaller than 1 MB.'); } chunks.push(value); }
  const bytes = new Uint8Array(size); let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk,offset); offset += chunk.length; }
  try { return await new Response(bytes, {headers:{'Content-Type':request.headers.get('Content-Type')!}}).formData(); }
  catch { throw new PartnerError(400, 'The form could not be read. Please try again.'); }
}
export async function logoBytes(file: File) {
  if (!file.size || file.size > 1000000) throw new PartnerError(400, 'Choose a PNG, JPG or WebP logo smaller than 1 MB.');
  const bytes = new Uint8Array(await file.arrayBuffer());
  const png = [137,80,78,71,13,10,26,10].every((v,i)=>bytes[i]===v);
  const jpeg = bytes[0]===255 && bytes[1]===216 && bytes[2]===255;
  const webp = new TextDecoder().decode(bytes.slice(0,4))==='RIFF' && new TextDecoder().decode(bytes.slice(8,12))==='WEBP';
  const type = png ? 'image/png' : jpeg ? 'image/jpeg' : webp ? 'image/webp' : '';
  if (!type || file.type !== type) throw new PartnerError(400, 'Use an actual PNG, JPG or WebP image. SVG and other files are not supported.');
  return {bytes, type};
}
export async function servePartnerLogo(env: PartnerEnv, id: string, admin = false) {
  const partner = await getPartner(env,id);
  if (!partner || (!admin && !partner.published) || !env.PARTNER_LOGOS) return new Response('Not found',{status:404,headers:{'Cache-Control':'no-store'}});
  const object = await env.PARTNER_LOGOS.get(partner.logo_key);
  if (!object) return new Response('Not found',{status:404});
  return new Response(object.body, {headers:{'Content-Type':partner.logo_type,'X-Content-Type-Options':'nosniff','Cache-Control':'no-store','Content-Security-Policy':"default-src 'none'; sandbox",'X-Robots-Tag':'noindex'}});
}
