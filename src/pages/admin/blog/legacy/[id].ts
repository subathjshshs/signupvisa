import type {APIRoute} from 'astro';
import {env} from 'cloudflare:workers';
import {requireAdminAccount,adminFailure,PartnerError,type PartnerEnv} from '../../../../lib/partner-admin';
import {blogPostById} from '../../../../lib/native-blog';
export const GET:APIRoute=async ({request,params})=>{
  try{
    await requireAdminAccount(request,env as PartnerEnv,'master');
    const db=env as PartnerEnv;
    const post=await blogPostById(db,params.id||'');
    if(!post?.legacy_html_key || !db.PARTNER_LOGOS ||
      !post.legacy_html_key.startsWith('blog/imports/source-html/'))throw new PartnerError(404,'Blogger backup not found.');
    const object=await db.PARTNER_LOGOS.get(post.legacy_html_key);
    if(!object)throw new PartnerError(404,'Blogger backup is not available.');
    return new Response(object.body,{headers:{'Content-Type':'text/plain; charset=utf-8',
      'Content-Disposition':'attachment; filename="blogger-original-'+post.id+'.html.txt"',
      'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex,nofollow'}});
  }catch(error){return adminFailure(error);}
};
