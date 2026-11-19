import { recordAdminActivity } from '../../../lib/admin-activity';
import type {APIRoute} from 'astro';
import {env} from 'cloudflare:workers';
import {requireAdminAccount,requireSameOrigin,adminFailure,PartnerError,type PartnerEnv} from '../../../lib/partner-admin';
import {readBlogForm} from '../../../lib/native-blog';
import {repairMissingBloggerCovers} from '../../../lib/blog-cover-repair';
export const POST:APIRoute=async ({request})=>{
  try{
    const account = await requireAdminAccount(request,env as PartnerEnv,'master');
    requireSameOrigin(request);
    const form=await readBlogForm(request);
    const cursor=String(form.get('after')||'');
    if(cursor&&!/^[0-9a-f-]{36}$/i.test(cursor))throw new PartnerError(400,'Invalid repair cursor.');
    const result=await repairMissingBloggerCovers(env as PartnerEnv,3,cursor);
    await recordAdminActivity(env as PartnerEnv, account, 'blog.cover_repair_batch', '');
    return Response.json(result,{headers:{
      'Cache-Control':'no-store','X-Robots-Tag':'noindex,nofollow','X-Content-Type-Options':'nosniff'
    }});
  }catch(error){return adminFailure(error);}
};
