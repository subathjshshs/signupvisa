import { PartnerError, type PartnerEnv } from './partner-admin';
import { ensureBlogSchema } from './native-blog';

// Never fetch arbitrary imported URLs. Only Google/Blogger image hosts are eligible.
export function trustedBloggerImageURL(value:string):string {
  try{
    const url=new URL(value.replace(/&amp;/g,'&'));
    if(url.protocol!=='https:'||url.username||url.password||url.port||url.hash)return '';
    const host=url.hostname.toLowerCase();
    if(!(
      host==='blogger.googleusercontent.com'||
      /^lh[1-9]\.googleusercontent\.com$/.test(host)||
      /^([1-9]\.)?bp\.blogspot\.com$/.test(host)
    ))return '';
    return url.href;
  }catch{return '';}
}
export function highResolutionBloggerImageURL(raw:string):string {
  const safe=trustedBloggerImageURL(raw);
  if(!safe)return '';
  const url=new URL(safe);
  // Resizing Google-hosted Blogger thumbnails does not change the image identity.
  url.pathname=url.pathname.replace(/\/s\d+(?:-[a-z0-9]+)?\//i,'/s1200/');
  url.pathname=url.pathname.replace(/=s\d+(?:-[a-z0-9]+)?$/i,'=s1200');
  return url.toString();
}
export function extractCoverFromLegacyHTML(html:string):string {
  const tags=html.match(/<img\b[^>]*>/gi)||[];
  for(const tag of tags){
    const candidates=[/\bdata-src\s*=\s*(?:"([^"]+)"|'([^']+)')/i,/\bsrc\s*=\s*(?:"([^"]+)"|'([^']+)')/i];
    for(const pattern of candidates){
      const match=pattern.exec(tag);
      const value=match?.[1]||match?.[2]||'';
      if(trustedBloggerImageURL(value))return value.replace(/&amp;/g,'&');
    }
  }
  return '';
}
function detectImage(bytes:Uint8Array):string {
  if([137,80,78,71,13,10,26,10].every((byte,i)=>bytes[i]===byte))return 'image/png';
  if(bytes[0]===255&&bytes[1]===216&&bytes[2]===255)return 'image/jpeg';
  if(new TextDecoder().decode(bytes.slice(0,4))==='RIFF'&&
     new TextDecoder().decode(bytes.slice(8,12))==='WEBP')return 'image/webp';
  return '';
}
const IMAGE_LIMIT=2_000_000;
const TIMEOUT=8_000;
export async function fetchTrustedBloggerCover(
  raw:string,fetcher:typeof fetch=fetch,resize=true
):Promise<{bytes:Uint8Array;type:string}>{
  let current=resize?highResolutionBloggerImageURL(raw):trustedBloggerImageURL(raw);
  if(!current)throw new Error('Unsupported or missing Blogger image URL');
  // Revalidate each redirect hop. Never follow to an untrusted host or an internal IP.
  for(let hops=0;hops<4;hops++){
    let response:Response;
    try{
      response=await fetcher(current,{redirect:'manual',signal:AbortSignal.timeout(TIMEOUT),
        headers:{Accept:'image/avif,image/webp,image/png,image/jpeg,image/*'}});
    }catch{throw new Error('Image download timed out or was blocked');}
    if([301,302,303,307,308].includes(response.status)){
      const location=response.headers.get('location');
      const next=location?trustedBloggerImageURL(new URL(location,current).toString()):'';
      if(!next)throw new Error('Image redirects outside trusted Google/Blogger hosts');
      current=next;continue;
    }
    if(!response.ok)throw new Error('Image server returned '+response.status);
    if(Number(response.headers.get('content-length')||0)>IMAGE_LIMIT)throw new Error('Image is larger than 2 MB');
    const reader=response.body?.getReader();
    if(!reader)throw new Error('Image response is empty');
    let size=0;const pieces:Uint8Array[]=[];
    while(true){
      const {value,done}=await reader.read();if(done)break;
      size+=value.byteLength;
      if(size>IMAGE_LIMIT){await reader.cancel();throw new Error('Image is larger than 2 MB');}
      pieces.push(value);
    }
    if(!size)throw new Error('Image response is empty');
    const bytes=new Uint8Array(size);let offset=0;
    for(const chunk of pieces){bytes.set(chunk,offset);offset+=chunk.byteLength;}
    const type=detectImage(bytes);
    if(!type)throw new Error('Image is not a supported JPG, PNG or WebP file');
    return {bytes,type};
  }
  throw new Error('Too many Google image redirects');
}
type MissingCover={
  id:string;slug:string;legacy_cover_url:string|null;legacy_html_key:string|null;
};
export interface CoverRepairResult{
  attempted:number;recovered:number;failed:number;remaining:number;nextCursor:string;hasMore:boolean;
  failures:Array<{slug:string;reason:string}>;
}
export async function getMissingCoverCount(env:PartnerEnv):Promise<number>{
  if(!env.DB)return 0;
  try{
    const row=await env.DB.prepare(
      "SELECT COUNT(*) AS n FROM blog_posts WHERE legacy_source_url IS NOT NULL AND image_key IS NULL"
    ).first<{n:number}>();
    return row?.n||0;
  }catch{return 0;}
}
export async function repairMissingBloggerCovers(
  env:PartnerEnv,limit=3,after='',fetcher:typeof fetch=fetch
):Promise<CoverRepairResult>{
  if(!env.DB||!env.PARTNER_LOGOS)throw new PartnerError(503,'Blog database or image storage unavailable');
  await ensureBlogSchema(env.DB);
  const count=Math.max(1,Math.min(5,Math.floor(limit)));
  if(after && !/^[0-9a-f-]{36}$/i.test(after))throw new PartnerError(400,'Invalid repair cursor.');
  // Cursor-based repair: failures are skipped within this run, but can be retried on the next run.
  const rows=await env.DB.prepare(
    "SELECT id,slug,legacy_cover_url,legacy_html_key FROM blog_posts WHERE legacy_source_url IS NOT NULL AND image_key IS NULL AND id > ? ORDER BY id LIMIT ?"
  ).bind(after,count).all<MissingCover>();
  const result:CoverRepairResult={attempted:0,recovered:0,failed:0,remaining:0,nextCursor:after,hasMore:false,failures:[]};
  for(const row of rows.results||[]){
    result.attempted++;
    result.nextCursor=row.id;
    try{
      let cover=row.legacy_cover_url||'';
      if(!trustedBloggerImageURL(cover) && row.legacy_html_key?.startsWith('blog/imports/source-html/')){
        const source=await env.PARTNER_LOGOS.get(row.legacy_html_key);
        if(source){
          const html=await source.text();
          cover=extractCoverFromLegacyHTML(html);
        }
      }
      if(!trustedBloggerImageURL(cover))throw new Error('No recoverable Google/Blogger image in saved article');
      let image:{bytes:Uint8Array;type:string};
      try{image=await fetchTrustedBloggerCover(cover,fetcher);}
      catch(error){
        // If a transformed URL fails, try the original thumbnail URL once.
        const normal=trustedBloggerImageURL(cover);
        if(normal===highResolutionBloggerImageURL(cover))throw error;
        image=await fetchTrustedBloggerCover(normal,fetcher,false);
      }
      const key='blog/images/'+row.id+'/recovered-'+crypto.randomUUID();
      await env.PARTNER_LOGOS.put(key,image.bytes,{httpMetadata:{contentType:image.type}});
      try{
        const updated=await env.DB.prepare(
          "UPDATE blog_posts SET image_key=?,image_type=? WHERE id=? AND image_key IS NULL AND legacy_source_url IS NOT NULL"
        ).bind(key,image.type,row.id).run();
        if((updated.meta?.changes||0)!==1){
          await env.PARTNER_LOGOS.delete(key);
          throw new Error('Article changed during repair; no cover overwritten');
        }
      }catch(error){
        await env.PARTNER_LOGOS.delete(key).catch(()=>{});
        throw error;
      }
      result.recovered++;
    }catch(error){
      result.failed++;
      result.failures.push({slug:row.slug,reason:(error instanceof Error?error.message:'Image recovery failed').slice(0,120)});
    }
  }
  result.remaining=await getMissingCoverCount(env);
  const next=await env.DB.prepare(
    "SELECT id FROM blog_posts WHERE legacy_source_url IS NOT NULL AND image_key IS NULL AND id > ? LIMIT 1"
  ).bind(result.nextCursor).first<{id:string}>();
  result.hasMore=Boolean(next);
  return result;
}
