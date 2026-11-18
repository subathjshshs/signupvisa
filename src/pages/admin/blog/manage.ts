import type {APIRoute} from 'astro';
import {env} from 'cloudflare:workers';
import {requirePartnerAdmin,requireSameOrigin,adminFailure,PartnerError,type PartnerEnv} from '../../../lib/partner-admin';
import {ensureBlogSchema,readBlogForm,saveBlogPost} from '../../../lib/native-blog';
export const POST:APIRoute=async ({request})=>{
  try{
    await requirePartnerAdmin(request,env as PartnerEnv);
    requireSameOrigin(request);
    if(!(env as PartnerEnv).DB)throw new PartnerError(503,'The blog database is not configured.');
    await ensureBlogSchema((env as PartnerEnv).DB!);
    const form=await readBlogForm(request);
    const id=await saveBlogPost(env as PartnerEnv,form);
    return new Response(null,{status:303,headers:{Location:'/admin/blog/?saved=1&edit='+encodeURIComponent(id),'Cache-Control':'no-store'}});
  }catch(error){return adminFailure(error);}
};
