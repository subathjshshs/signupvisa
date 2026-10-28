import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { servePartnerLogo } from '../../lib/partners';
import type { PartnerEnv } from '../../lib/partner-admin';
export const GET: APIRoute = async ({params}) => {
  try{return await servePartnerLogo(env as PartnerEnv,params.id || '');}
  catch{return new Response('Not found',{status:404,headers:{'Cache-Control':'no-store'}});}
};
