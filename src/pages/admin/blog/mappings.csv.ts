import type {APIRoute} from 'astro';
import {env} from 'cloudflare:workers';
import {requireAdminAccount,adminFailure,type PartnerEnv} from '../../../lib/partner-admin';
import {ensureBlogSchema} from '../../../lib/native-blog';
import {listLegacyMappings} from '../../../lib/blogger-import';
function escapeCSV(value:unknown){return '"'+String(value??'').replace(/"/g,'""')+'"';}
export const GET:APIRoute=async ({request})=>{
  try{
    await requireAdminAccount(request,env as PartnerEnv,'master');
    if(!(env as PartnerEnv).DB)throw Error('Blog database unavailable.');
    await ensureBlogSchema((env as PartnerEnv).DB!);
    const rows=await listLegacyMappings(env as PartnerEnv);
    const header=['Old Blogger URL','New SIGNUP URL','Admin edit URL','Original publication date','Native status','Cover imported','Redirect verified'];
    const data=rows.map(row=>[
      row.legacy_source_url,
      'https://signupvisa.com/blog/'+row.slug+'/',
      'https://signupvisa.com/admin/blog/?edit='+row.id+'#editor',
      row.legacy_published_at,
      row.status,row.image_key?'yes':'no',row.legacy_redirect_verified?'yes':'no'
    ]);
    return new Response([header,...data].map(r=>r.map(escapeCSV).join(',')).join('\r\n')+'\r\n',{
      headers:{'Content-Type':'text/csv; charset=utf-8','Content-Disposition':'attachment; filename="signup-blogger-url-map.csv"',
        'Cache-Control':'no-store','X-Robots-Tag':'noindex,nofollow','X-Content-Type-Options':'nosniff'}
    });
  }catch(error){return adminFailure(error);}
};
