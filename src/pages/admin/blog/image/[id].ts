import type {APIRoute} from 'astro';
import {env} from 'cloudflare:workers';
import {requirePartnerAdmin,adminFailure,type PartnerEnv} from '../../../../lib/partner-admin';
import {serveBlogCover} from '../../../../lib/native-blog';
export const GET:APIRoute=async ({request,params})=>{
  try{await requirePartnerAdmin(request,env as PartnerEnv);return await serveBlogCover(env as PartnerEnv,params.id||'',true);}
  catch(error){return adminFailure(error);}
};
