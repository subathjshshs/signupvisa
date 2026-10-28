import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { requirePartnerAdmin, adminFailure, type PartnerEnv } from '../../../../lib/partner-admin';
import { servePartnerLogo } from '../../../../lib/partners';
export const GET: APIRoute = async ({request,params}) => {
  try { await requirePartnerAdmin(request,env as PartnerEnv); return await servePartnerLogo(env as PartnerEnv,params.id || '',true); }
  catch(error){return adminFailure(error);}
};
