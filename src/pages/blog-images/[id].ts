import type {APIRoute} from 'astro';
import {env} from 'cloudflare:workers';
import {serveBlogCover} from '../../lib/native-blog';
import type {PartnerEnv} from '../../lib/partner-admin';
export const GET:APIRoute=async ({params})=>{
  try{return await serveBlogCover(env as PartnerEnv,params.id||'');}
  catch{return new Response('Not found',{status:404,headers:{'Cache-Control':'no-store'}});}
};
