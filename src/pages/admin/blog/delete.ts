import { recordAdminActivity } from '../../../lib/admin-activity';
import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { requireAdminAccount, requireSameOrigin, adminFailure, PartnerError, type PartnerEnv } from '../../../lib/partner-admin';
import { deleteBlogPost, ensureBlogSchema, readBlogForm } from '../../../lib/native-blog';

export const POST:APIRoute=async ({request})=>{
  try{
    const account = await requireAdminAccount(request,env as PartnerEnv,'master');
    requireSameOrigin(request);
    if(!(env as PartnerEnv).DB || !(env as PartnerEnv).PARTNER_LOGOS)
      throw new PartnerError(503,'Blog storage is not configured.');
    await ensureBlogSchema((env as PartnerEnv).DB!);
    const form=await readBlogForm(request);
    const id=String(form.get('id')||'').trim();
    if(form.get('confirmation')!=='DELETE')
      throw new PartnerError(400,'Type DELETE to confirm permanent article removal.');
    const result=await deleteBlogPost(env as PartnerEnv,id);
    await recordAdminActivity(env as PartnerEnv, account, 'article.deleted', id);
    const search=new URLSearchParams({
      deleted:'1',
      was:result.status,
      ...(result.cleanupFailed?{cleanup:'pending'}:{})
    });
    return new Response(null,{status:303,headers:{
      Location:'/admin/blog/?'+search,
      'Cache-Control':'no-store',
      'X-Robots-Tag':'noindex,nofollow'
    }});
  }catch(error){return adminFailure(error);}
};
