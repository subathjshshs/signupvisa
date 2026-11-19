import { recordAdminActivity } from '../../../lib/admin-activity';
import type {APIRoute} from 'astro';
import {env} from 'cloudflare:workers';
import {requireAdminAccount,requireSameOrigin,adminFailure,PartnerError,type PartnerEnv} from '../../../lib/partner-admin';
import {readBlogForm} from '../../../lib/native-blog';
import {importBloggerBatch} from '../../../lib/blogger-import';
export const POST:APIRoute=async ({request})=>{
  try{
    const account = await requireAdminAccount(request,env as PartnerEnv,'master');
    requireSameOrigin(request);
    const form=await readBlogForm(request);
    const start=Number(form.get('start_index'));
    if(!Number.isSafeInteger(start)||start<1)throw new PartnerError(400,'Invalid import position.');
    const result=await importBloggerBatch(env as PartnerEnv,start);
    await recordAdminActivity(env as PartnerEnv, account, 'blog.import_batch', '');
    return Response.json(result,{headers:{'Cache-Control':'no-store','X-Robots-Tag':'noindex,nofollow','X-Content-Type-Options':'nosniff'}});
  }catch(error){return adminFailure(error);}
};
