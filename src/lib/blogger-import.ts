import { PartnerError, type PartnerEnv } from './partner-admin';
import { ensureBlogSchema, blogPostById, slugifyBlogTitle } from './native-blog';

const BLOGGER_ID = '7169008174680734865';
const BLOG_ORIGIN = 'https://blog.signupvisa.com';
export const IMPORT_BATCH_SIZE = 5;
export const MAX_IMPORT_POSTS = 600;
export interface BloggerSourcePost {
  source_id: string; source_url: string; title: string; body_html: string;
  published_at: string; author: string; category: string; cover_url: string;
}
export function validLegacyURL(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && url.origin === BLOG_ORIGIN &&
      /^\/\d{4}\/\d{2}\/[^/]+\.html$/.test(url.pathname) &&
      !url.username && !url.password && !url.search && !url.hash;
  } catch { return false; }
}
function decodeEntities(source: string) {
  const named:Record<string,string> = { amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",nbsp:' ',ndash:'–',mdash:'—',hellip:'…',rsquo:'’',lsquo:'‘',rdquo:'”',ldquo:'“',bull:'•' };
  return source.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (all,entity:string) => {
    const key=entity.toLowerCase();
    if(key.startsWith('#')){
      const num=key.startsWith('#x')?Number.parseInt(key.slice(2),16):Number(key.slice(1));
      return Number.isInteger(num) && num>0 && num<=0x10ffff && !(num>=0xd800 && num<=0xdfff)?String.fromCodePoint(num):'';
    }
    return named[key] ?? all;
  });
}
export function stripLegacyHTML(source:string){
  return decodeEntities(source.replace(/<(?:script|style|iframe|noscript)\b[^>]*>[\s\S]*?<\/(?:script|style|iframe|noscript)\s*>/gi,' ')
    .replace(/<br\s*\/?>/gi,'\n').replace(/<\/(?:p|div|li|h[1-6]|tr)>/gi,'\n')
    .replace(/<[^>]+>/g,' ').replace(/[ \t]+/g,' ').replace(/\n\s+/g,'\n').trim());
}
function cleanLabel(value:string){return stripLegacyHTML(value).replace(/\s+/g,' ').trim();}
function safeSourceLink(value:string){
  try { const url=new URL(decodeEntities(value));return url.protocol==='https:'&&!url.username&&!url.password?url.href:''; }
  catch{return '';}
}
export function convertBloggerHTMLToMarkdown(html:string){
  // Lossless original HTML is archived in private R2. This is a safe, reviewable draft conversion.
  let source=html.replace(/<(?:script|style|iframe|form|svg)\b[^>]*>[\s\S]*?<\/(?:script|style|iframe|form|svg)\s*>/gi,'')
    .replace(/<!--[\s\S]*?-->/g,'');
  source=source.replace(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi,(match,attrs:string,inner:string)=>{
    const found=/\bhref\s*=\s*(?:"([^"]*)"|'([^']*)')/i.exec(attrs);
    const url=safeSourceLink(found?.[1]||found?.[2]||'');
    const label=cleanLabel(inner).replace(/[[\]()]/g,'').slice(0,100);
    return url&&label&&url.length<=500?'['+label+']('+url+')':label;
  });
  source=source.replace(/<img\b([^>]*)\/?>/gi,(_,attrs:string)=>{
    const found=/\b(?:src|data-src)\s*=\s*(?:"([^"]*)"|'([^']*)')/i.exec(attrs);
    const url=safeSourceLink(found?.[1]||found?.[2]||'');
    const alt=/\balt\s*=\s*(?:"([^"]*)"|'([^']*)')/i.exec(attrs);
    const label=cleanLabel(alt?.[1]||alt?.[2]||'View original article image').replace(/[[\]()]/g,'').slice(0,75);
    return url&&url.length<=500?'\n\n[Image: '+label+']('+url+')\n\n':'';
  });
  source=source.replace(/<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1>/gi,(_,level:string,inner:string)=>{
    const markup='#'.repeat(Math.min(3,Math.max(1,Number(level)-1)));
    return '\n\n'+markup+' '+cleanLabel(inner)+'\n\n';
  });
  source=source.replace(/<(?:b|strong)\b[^>]*>([\s\S]*?)<\/(?:b|strong)>/gi,(_,inner:string)=>'**'+cleanLabel(inner)+'**');
  source=source.replace(/<(?:em|i)\b[^>]*>([\s\S]*?)<\/(?:em|i)>/gi,(_,inner:string)=>'*'+cleanLabel(inner)+'*');
  source=source.replace(/<li\b[^>]*>([\s\S]*?)<\/li>/gi,(_,inner:string)=>'\n- '+cleanLabel(inner)+'\n');
  source=source.replace(/<tr\b[^>]*>/gi,'\n').replace(/<\/(?:td|th)>/gi,' | ');
  source=source.replace(/<br\s*\/?>/gi,'\n')
    .replace(/<\/(?:p|div|table|ul|ol|blockquote|tr)>/gi,'\n\n')
    .replace(/<[^>]+>/g,'');
  source=decodeEntities(source).replace(/\u00a0/g,' ').replace(/[ \t]+/g,' ')
    .replace(/\n[ \t]+/g,'\n').replace(/\n{3,}/g,'\n\n').trim();
  return source.slice(0,60000);
}
function categoryFor(title:string, labels:string[]) {
  const source=(title+' '+labels.join(' ')).toLowerCase();
  if(/\bcyprus\b|uclan|auc(y)?|lefke|cim cyprus/.test(source)) return 'Cyprus';
  if(/\bmalaysia\b|perdana|segi|inti\b/.test(source))return 'Malaysia';
  if(/\bscholarship|grant|funding/.test(source))return 'Scholarships';
  if(/\bvisa|embassy|immigration/.test(source))return 'Student visa';
  if(/\badmission|university|college|application|intake/.test(source))return 'Admissions';
  if(/\baccommodation|student life|campus|pre.departure/.test(source))return 'Student life';
  return 'Planning';
}
export function parseBloggerEntries(data:any):BloggerSourcePost[] {
  const entries=Array.isArray(data?.feed?.entry)?data.feed.entry:[];
  return entries.flatMap((entry:any)=>{
    const url=entry?.link?.find?.((l:any)=>l?.rel==='alternate')?.href;
    if(!validLegacyURL(url||''))return [];
    const rawTitle=cleanLabel(String(entry?.title?.$t||''));
    const body_html=String(entry?.content?.$t||entry?.summary?.$t||'');
    if(!rawTitle||!body_html)return [];
    const rawDate=String(entry?.published?.$t||entry?.updated?.$t||'');
    const date=new Date(rawDate);
    if(Number.isNaN(date.getTime()))return [];
    const author=cleanLabel(String(entry?.author?.[0]?.name?.$t||'SIGNUP Editorial Team')).slice(0,120)||'SIGNUP Editorial Team';
    const labels=(entry?.category||[]).map((c:any)=>String(c?.term||''));
    const cover=entry?.media$thumbnail?.url||body_html.match(/<img\b[^>]*(?:src|data-src)=["']([^"']+)["']/i)?.[1]||'';
    return [{
      source_id:String(entry?.id?.$t||url).slice(0,300),
      source_url:url,title:rawTitle.slice(0,160),body_html,
      published_at:date.toISOString(),author,category:categoryFor(rawTitle,labels),
      cover_url:safeSourceLink(String(cover))||''
    }];
  });
}
function safeBloggerCover(value:string){
  try {
    const url=new URL(value);
    const host=url.hostname.toLowerCase();
    if(url.protocol!=='https:'||url.username||url.password||url.port)return '';
    if(host==='blogger.googleusercontent.com'||host==='lh3.googleusercontent.com'||
      /^([1-9]\.)?bp\.blogspot\.com$/.test(host) || /^lh[1-9]\.googleusercontent\.com$/.test(host))return url.href;
    return '';
  } catch{return '';}
}
async function boundedResponse(res:Response,limit:number){
  if(Number(res.headers.get('content-length')||0)>limit)throw new Error('External response too large');
  const reader=res.body?.getReader();if(!reader)throw new Error('Empty external response');
  const chunks:Uint8Array[]=[];let size=0;
  while(true){const {value,done}=await reader.read();if(done)break;size+=value.byteLength;
    if(size>limit){await reader.cancel();throw new Error('External response too large');}
    chunks.push(value);}
  const out=new Uint8Array(size);let offset=0;
  for(const chunk of chunks){out.set(chunk,offset);offset+=chunk.byteLength;}
  return out;
}
export async function fetchBloggerBatch(startIndex:number, fetcher:typeof fetch=fetch){
  if(!Number.isInteger(startIndex)||startIndex<1||startIndex>MAX_IMPORT_POSTS)throw new PartnerError(400,'Invalid Blogger feed position.');
  const query='?alt=json&max-results='+IMPORT_BATCH_SIZE+'&start-index='+startIndex;
  const sources=[
    'https://www.blogger.com/feeds/'+BLOGGER_ID+'/posts/default'+query,
    BLOG_ORIGIN+'/feeds/posts/default'+query
  ];
  let json:any=null;
  for(const url of sources){
    try{
      const response=await fetcher(url,{
        headers:{Accept:'application/json'},redirect:'follow',signal:AbortSignal.timeout(8500)
      });
      if(!response.ok)continue;
      const data=JSON.parse(new TextDecoder().decode(await boundedResponse(response,7000000)));
      if(!data?.feed)continue;
      json=data;
      break;
    }catch{ /* Try the second official SIGNUP Blogger feed address. */ }
  }
  if(!json)throw new PartnerError(502,'The public Blogger feed could not be read. Check that it is enabled and try again.');
  const entries=Array.isArray(json?.feed?.entry)?json.feed.entry:[];
  const total=Number(json?.feed?.openSearch$totalResults?.$t||0);
  return {posts:parseBloggerEntries(json),entryCount:entries.length,total};
}
function shortHash(str:string){
  let hash=2166136261;
  for(let i=0;i<str.length;i++){hash^=str.charCodeAt(i);hash=Math.imul(hash,16777619);}
  return (hash>>>0).toString(36).padStart(6,'0');
}
async function copyCover(env:PartnerEnv,source:string,id:string){
  const original=safeBloggerCover(source);
  if(!original||!env.PARTNER_LOGOS)return null;
  let res:Response;
  try{res=await fetch(original,{redirect:'error',signal:AbortSignal.timeout(2500)});}
  catch{return null;}
  if(!res.ok)return null;
  let bytes:Uint8Array;
  try{bytes=await boundedResponse(res,2000000);}catch{return null;}
  const png=[137,80,78,71,13,10,26,10].every((n,i)=>bytes[i]===n);
  const jpg=bytes[0]===255&&bytes[1]===216&&bytes[2]===255;
  const webp=new TextDecoder().decode(bytes.slice(0,4))==='RIFF'&&new TextDecoder().decode(bytes.slice(8,12))==='WEBP';
  const type=png?'image/png':jpg?'image/jpeg':webp?'image/webp':'';
  if(!type)return null;
  const key='blog/images/'+id+'/imported-cover';
  await env.PARTNER_LOGOS.put(key,bytes,{httpMetadata:{contentType:type}});
  return {key,type};
}
export async function importBloggerBatch(env:PartnerEnv,startIndex:number) {
  if(!env.DB||!env.PARTNER_LOGOS)throw new PartnerError(503,'D1 and private R2 storage must both be configured.');
  await ensureBlogSchema(env.DB);
  const batch=await fetchBloggerBatch(startIndex);
  let imported=0,skipped=0,imagesSkipped=0;
  const failures:string[]=[];
  for(const post of batch.posts){
    const already=await env.DB.prepare('SELECT id FROM blog_posts WHERE legacy_source_url = ?').bind(post.source_url).first<{id:string}>();
    if(already){skipped++;continue;}
    if(post.title.length<8){failures.push(post.source_url+' (title too short)');continue;}
    const id=crypto.randomUUID();
    const name=slugifyBlogTitle(post.title)||'blogger-guide';
    let slug=name.slice(0,90);
    const conflict=await env.DB.prepare('SELECT id FROM blog_posts WHERE slug = ?').bind(slug).first<{id:string}>();
    if(conflict)slug=name.slice(0,80)+'-old-'+shortHash(post.source_url);
    const original=new TextEncoder().encode(post.body_html);
    if(original.byteLength>3000000){failures.push(post.source_url+' (article too large)');continue;}
    const backupKey='blog/imports/source-html/'+id+'.html';
    let cover:{key:string;type:string}|null=null;
    try{
      await env.PARTNER_LOGOS.put(backupKey,original,{httpMetadata:{contentType:'text/plain; charset=utf-8'}});
      try{cover=await copyCover(env,post.cover_url,id);}
      catch{cover=null;}
      if(post.cover_url&&!cover)imagesSkipped++;
      const summary=stripLegacyHTML(post.body_html).replace(/\s+/g,' ').slice(0,300);
      const body=convertBloggerHTMLToMarkdown(post.body_html);
      if(!body.trim())throw new Error('Cannot extract article text');
      const now=new Date().toISOString();
      const saved=await env.DB.prepare(
        'INSERT OR IGNORE INTO blog_posts(id,slug,title,excerpt,body_markdown,category,author,meta_title,meta_description,status,image_key,image_type,created_at,updated_at,published_at,legacy_source_url,legacy_source_id,legacy_published_at,legacy_cover_url,legacy_html_key,legacy_redirect_verified) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)'
      ).bind(id,slug,post.title,summary,body,post.category,post.author,'','',
        'draft',cover?.key||null,cover?.type||null,post.published_at,now,null,
        post.source_url,post.source_id,post.published_at,post.cover_url||null,backupKey,0).run();
      if((saved.meta?.changes||0)>0){imported++;continue;}
      skipped++;
    }catch(error){
      failures.push(post.source_url+' ('+(error instanceof Error?error.message:'import error').slice(0,100)+')');
    }
    await env.PARTNER_LOGOS.delete(backupKey).catch(()=>{});
    if(cover)await env.PARTNER_LOGOS.delete(cover.key).catch(()=>{});
  }
  const total=batch.total>0?batch.total:undefined;
  const nextIndex=startIndex+batch.entryCount;
  const hasMore=batch.entryCount===IMPORT_BATCH_SIZE && nextIndex<=MAX_IMPORT_POSTS && (!total || nextIndex<=total);
  return {imported,skipped,imagesSkipped,failures,processed:batch.entryCount,startIndex,nextIndex,hasMore,total:total??null};
}
export async function listLegacyMappings(env:PartnerEnv){
  if(!env.DB)return [];
  const result=await env.DB.prepare(
    "SELECT id,slug,legacy_source_url,legacy_published_at,legacy_redirect_verified,status,image_key,legacy_cover_url FROM blog_posts WHERE legacy_source_url IS NOT NULL ORDER BY legacy_published_at DESC LIMIT 1000"
  ).all<{id:string;slug:string;legacy_source_url:string;legacy_published_at:string;legacy_redirect_verified:number;status:string;image_key:string|null;legacy_cover_url:string|null}>();
  return result.results||[];
}
