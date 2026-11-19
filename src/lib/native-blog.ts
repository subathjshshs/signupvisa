import { PartnerError, type PartnerEnv } from './partner-admin';
export interface BlogEnv extends PartnerEnv {}
export interface BlogPost {
  id:string;slug:string;title:string;excerpt:string;body_markdown:string;category:string;
  author:string;meta_title:string;meta_description:string;status:'draft'|'published';
  image_key:string|null;image_type:string|null;created_at:string;updated_at:string;published_at:string|null;
  legacy_source_url?:string|null; legacy_source_id?:string|null; legacy_published_at?:string|null;
  legacy_cover_url?:string|null; legacy_html_key?:string|null; legacy_redirect_verified?:number;
}
export const BLOG_CATEGORIES=['Cyprus','Malaysia','Admissions','Student visa','Scholarships','Planning','Student life','Other'] as const;
export function slugifyBlogTitle(value:string){
  return value.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,100);
}
export function blogFields(form:FormData){
  const title=String(form.get('title')||'').trim();
  const slug=slugifyBlogTitle(String(form.get('slug')||'').trim()||title);
  const excerpt=String(form.get('excerpt')||'').trim();
  const body_markdown=String(form.get('body_markdown')||'').trim();
  const category=String(form.get('category')||'');
  const author=String(form.get('author')||'SIGNUP Editorial Team').trim();
  const meta_title=String(form.get('meta_title')||'').trim();
  const meta_description=String(form.get('meta_description')||'').trim();
  const status=form.get('status')==='published'?'published':'draft';
  const id=String(form.get('id')||'').trim();
  if(id&&!/^[a-f0-9-]{36}$/i.test(id))throw new PartnerError(400,'Invalid article ID.');
  if(title.length<8||title.length>160)throw new PartnerError(400,'Article title must be 8–160 characters.');
  if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)||slug.length>100)throw new PartnerError(400,'Enter a valid English-language URL slug.');
  if(!BLOG_CATEGORIES.includes(category as typeof BLOG_CATEGORIES[number]))throw new PartnerError(400,'Choose a valid category.');
  if(author.length<2||author.length>120)throw new PartnerError(400,'Author name must be 2–120 characters.');
  if(excerpt.length>320||meta_title.length>160||meta_description.length>160)throw new PartnerError(400,'Summary or SEO fields exceed the limit.');
  if(body_markdown.length>60000)throw new PartnerError(400,'Article is too long.');
  if(status==='published'&&(excerpt.length<40||body_markdown.length<100))throw new PartnerError(400,'To publish, add a summary of 40+ characters and article content of 100+ characters. You can save shorter drafts.');
  return {id,title,slug,excerpt,body_markdown,category,author,meta_title,meta_description,status};
}
export async function readBlogForm(request:Request){
  const type=request.headers.get('content-type')||'';
  if(!type.startsWith('multipart/form-data')&&!type.startsWith('application/x-www-form-urlencoded'))throw new PartnerError(415,'Use the article form.');
  if(Number(request.headers.get('content-length')||0)>3000000)throw new PartnerError(413,'Submission exceeds 3 MB.');
  const reader=request.body?.getReader();
  if(!reader)throw new PartnerError(400,'Empty submission.');
  const chunks:Uint8Array[]=[];let size=0;
  while(true){const {value,done}=await reader.read();if(done)break;size+=value.byteLength;
    if(size>3000000){await reader.cancel();throw new PartnerError(413,'Submission exceeds 3 MB.');}
    chunks.push(value);}
  const bytes=new Uint8Array(size);let offset=0;
  for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.byteLength;}
  try{return await new Response(bytes,{headers:{'content-type':type}}).formData();}
  catch{throw new PartnerError(400,'Unable to read article form.');}
}
export async function validateBlogImage(file:File){
  if(!file.size||file.size>2000000)throw new PartnerError(400,'Upload a PNG, JPG or WebP under 2 MB.');
  const bytes=new Uint8Array(await file.arrayBuffer());
  const png=[137,80,78,71,13,10,26,10].every((v,i)=>bytes[i]===v);
  const jpg=bytes[0]===255&&bytes[1]===216&&bytes[2]===255;
  const webp=new TextDecoder().decode(bytes.slice(0,4))==='RIFF'&&new TextDecoder().decode(bytes.slice(8,12))==='WEBP';
  const type=png?'image/png':jpg?'image/jpeg':webp?'image/webp':'';
  if(!type||type!==file.type)throw new PartnerError(400,'Only genuine PNG, JPG and WebP images are supported.');
  return {bytes,type};
}
export async function ensureBlogSchema(db:D1Database){
  await db.prepare("CREATE TABLE IF NOT EXISTS blog_posts (id TEXT PRIMARY KEY,slug TEXT NOT NULL UNIQUE,title TEXT NOT NULL,excerpt TEXT NOT NULL DEFAULT '',body_markdown TEXT NOT NULL DEFAULT '',category TEXT NOT NULL,author TEXT NOT NULL,meta_title TEXT NOT NULL DEFAULT '',meta_description TEXT NOT NULL DEFAULT '',status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','published')),image_key TEXT,image_type TEXT,created_at TEXT NOT NULL,updated_at TEXT NOT NULL,published_at TEXT)").run();
  await db.prepare("CREATE INDEX IF NOT EXISTS idx_blog_posts_published ON blog_posts(status,published_at DESC)").run();
  // Existing installs already have blog_posts. Add only missing columns, never reset data.
  const columns = await db.prepare("PRAGMA table_info(blog_posts)").all<{name:string}>();
  const found = new Set((columns.results||[]).map(column=>column.name));
  const additions:Record<string,string> = {
    legacy_source_url:'TEXT',legacy_source_id:'TEXT',legacy_published_at:'TEXT',
    legacy_cover_url:'TEXT',legacy_html_key:'TEXT',
    legacy_redirect_verified:'INTEGER NOT NULL DEFAULT 0'
  };
  for(const [name,type] of Object.entries(additions)) {
    if(!found.has(name)) await db.prepare('ALTER TABLE blog_posts ADD COLUMN '+name+' '+type).run();
  }
  await db.prepare("CREATE UNIQUE INDEX IF NOT EXISTS idx_blog_posts_legacy_source ON blog_posts(legacy_source_url)").run();
}
export async function listBlogPosts(env:BlogEnv,includeDrafts=false,limit=100):Promise<BlogPost[]>{
  if(!env.DB)return [];
  try{const sql=includeDrafts?"SELECT * FROM blog_posts ORDER BY updated_at DESC LIMIT ?":"SELECT * FROM blog_posts WHERE status = 'published' ORDER BY published_at DESC LIMIT ?";
    const r=await env.DB.prepare(sql).bind(Math.min(200,Math.max(1,limit))).all<BlogPost>();return r.results||[];
  }catch{return [];}
}
export interface PublishedBlogPage {
  posts: BlogPost[];
  total: number;
  totalPages: number;
  page: number;
  pageSize: number;
}

export async function listPublishedBlogPage(
  env: BlogEnv,
  filters: {page: number; pageSize?: number; topic?: string; q?: string}
): Promise<PublishedBlogPage> {
  const pageSize=Math.min(50,Math.max(1,Math.trunc(filters.pageSize||10)));
  const page=Number.isSafeInteger(filters.page)&&filters.page>=1?filters.page:1;
  const empty:PublishedBlogPage={posts:[],total:0,totalPages:1,page,pageSize};
  if(!env.DB)return empty;
  const where=["status = 'published'"];
  const args:string[]=[];
  if(filters.topic && BLOG_CATEGORIES.includes(filters.topic as typeof BLOG_CATEGORIES[number])){
    where.push('category = ?');
    args.push(filters.topic);
  }
  const query=(filters.q||'').trim().slice(0,100);
  if(query){
    // Escape SQL LIKE wildcard characters; user input must remain literal.
    const pattern='%'+query.replace(/[%_\\]/g,'\\export async function getBlogPost(env:BlogEnv,slug:string,includeDrafts=false):Promise<BlogPost|null>{')+'%';
    where.push("(title LIKE ? ESCAPE '\\' OR excerpt LIKE ? ESCAPE '\\')");
    args.push(pattern,pattern);
  }
  const predicate=where.join(' AND ');
  try{
    const count=await env.DB.prepare('SELECT COUNT(*) AS total FROM blog_posts WHERE '+predicate)
      .bind(...args).first<{total:number}>();
    const total=Math.max(0,Number(count?.total||0));
    const totalPages=Math.max(1,Math.ceil(total/pageSize));
    if(page>totalPages)return {...empty,total,totalPages};
    const result=await env.DB.prepare(
      'SELECT * FROM blog_posts WHERE '+predicate+
      ' ORDER BY published_at DESC, created_at DESC, id DESC LIMIT ? OFFSET ?'
    ).bind(...args,pageSize,(page-1)*pageSize).all<BlogPost>();
    return {posts:result.results||[],total,totalPages,page,pageSize};
  }catch{
    return empty;
  }
}

export async function getBlogPost(env:BlogEnv,slug:string,includeDrafts=false):Promise<BlogPost|null>{
  if(!env.DB||!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug))return null;
  try{const sql=includeDrafts?"SELECT * FROM blog_posts WHERE slug = ?":"SELECT * FROM blog_posts WHERE slug = ? AND status = 'published'";
    return await env.DB.prepare(sql).bind(slug).first<BlogPost>();
  }catch{return null;}
}
export async function blogPostById(env:BlogEnv,id:string):Promise<BlogPost|null>{
  if(!env.DB||!/^[a-f0-9-]{36}$/i.test(id))return null;
  return await env.DB.prepare("SELECT * FROM blog_posts WHERE id = ?").bind(id).first<BlogPost>();
}
function escapeHTML(value:string){return value.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');}
function inline(source:string){
  const escaped=escapeHTML(source);
  return escaped.replace(/\[([^\]]{1,100})\]\((https:\/\/[^\s)<]{1,500})\)/g,(_m,text,url)=>'<a href="'+url+'" target="_blank" rel="noopener noreferrer nofollow">'+text+'</a>')
    .replace(/\*\*([^*]+)\*\*/g,'<strong>$1</strong>')
    .replace(/\*([^*\n]+)\*/g,'<em>$1</em>');
}
export function renderBlogMarkdown(source:string){
  // A small allowlisted Markdown subset; all author-provided HTML is escaped.
  const lines=source.replace(/\r\n?/g,'\n').slice(0,60000).split('\n');
  const out:string[]=[];let kind:'ul'|'ol'|null=null;let paragraph:string[]=[];
  function closeList(){if(kind){out.push('</'+kind+'>');kind=null;}}
  function closeP(){if(paragraph.length){out.push('<p>'+paragraph.map(inline).join(' ')+'</p>');paragraph=[];}}
  for(const raw of lines){const line=raw.trim();
    if(!line){closeP();closeList();continue;}
    const h=/^(#{1,3})\s+(.+)$/.exec(line);
    if(h){closeP();closeList();const level=h[1].length+1;out.push('<h'+level+'>'+inline(h[2])+'</h'+level+'>');continue;}
    const bullet=/^[-*]\s+(.+)$/.exec(line),number=/^\d+\.\s+(.+)$/.exec(line);
    if(bullet||number){closeP();const needed=bullet?'ul':'ol';if(kind!==needed){closeList();out.push('<'+needed+'>');kind=needed;}out.push('<li>'+inline((bullet||number)![1])+'</li>');continue;}
    closeList();if(/^>\s/.test(line)){closeP();out.push('<blockquote>'+inline(line.replace(/^>\s*/,''))+'</blockquote>');continue;}
    paragraph.push(line);
  }
  closeP();closeList();return out.join('\n');
}
export async function saveBlogPost(env:BlogEnv,form:FormData,draftOnly=false){
  if(!env.DB||!env.PARTNER_LOGOS)throw new PartnerError(503,'D1 database or private R2 storage is unavailable.');
  const value=blogFields(form);
  if(draftOnly && value.status!=='draft')throw new PartnerError(403,'Staff can save drafts. Publishing requires a master admin.');
  const existing=value.id?await blogPostById(env,value.id):null;
  if(value.id&&!existing)throw new PartnerError(404,'Article not found.');
  if(draftOnly && existing?.status==='published')throw new PartnerError(403,'Published articles require a master admin.');
  const id=existing?.id||crypto.randomUUID();
  const file=form.get('cover');let newKey:string|null=null;
  let imageKey=existing?.image_key||null,imageType=existing?.image_type||null;
  if(file instanceof File&&file.size){
    const image=await validateBlogImage(file);newKey='blog/images/'+id+'/'+crypto.randomUUID();
    await env.PARTNER_LOGOS.put(newKey,image.bytes,{httpMetadata:{contentType:image.type}});
    imageKey=newKey;imageType=image.type;
  }
  const previousTime=existing ? Date.parse(existing.updated_at) : 0;
  const now=new Date(Math.max(Date.now(), (previousTime || 0) + 1)).toISOString();
  const publishedAt=value.status==='published'?(existing?.published_at||existing?.legacy_published_at||now):null;
  try{
    if(existing){
      const result=await env.DB.prepare("UPDATE blog_posts SET slug=?,title=?,excerpt=?,body_markdown=?,category=?,author=?,meta_title=?,meta_description=?,status=?,image_key=?,image_type=?,updated_at=?,published_at=? WHERE id=? AND updated_at=? AND status=?")
        .bind(value.slug,value.title,value.excerpt,value.body_markdown,value.category,value.author,value.meta_title,value.meta_description,value.status,imageKey,imageType,now,publishedAt,id,existing.updated_at,existing.status).run();
      if(result.meta?.changes===0)throw new PartnerError(409,'This article changed while you were editing. Reload it and try again.');
    }
    else await env.DB.prepare("INSERT INTO blog_posts(id,slug,title,excerpt,body_markdown,category,author,meta_title,meta_description,status,image_key,image_type,created_at,updated_at,published_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)")
      .bind(id,value.slug,value.title,value.excerpt,value.body_markdown,value.category,value.author,value.meta_title,value.meta_description,value.status,imageKey,imageType,now,now,publishedAt).run();
  }catch(error){
    if(newKey)await env.PARTNER_LOGOS.delete(newKey).catch(()=>{});
    if(String(error).toLowerCase().includes('unique'))throw new PartnerError(409,'This article URL slug already exists.');
    throw error;
  }
  if(newKey&&existing?.image_key)await env.PARTNER_LOGOS.delete(existing.image_key).catch(()=>{});
  return id;
}
/**
 * Permanently delete a draft or published SIGNUP article.
 * D1 is the authoritative public status: remove its row first so a failed R2
 * cleanup can never leave a public article pointing to a missing cover.
 * All deletions are staff-only via the authenticated route calling this helper.
 */
export async function deleteBlogPost(env:BlogEnv,id:string){
  if(!env.DB||!env.PARTNER_LOGOS)throw new PartnerError(503,'D1 database or private R2 storage is unavailable.');
  if(!/^[a-f0-9-]{36}$/i.test(id))throw new PartnerError(400,'Invalid article ID.');
  const post=await blogPostById(env,id);
  if(!post)throw new PartnerError(404,'Article not found or already deleted.');
  const result=await env.DB.prepare('DELETE FROM blog_posts WHERE id = ?').bind(id).run();
  if(result.meta?.changes===0)throw new PartnerError(404,'Article not found or already deleted.');
  // Only remove keys owned by this exact blog article; never touch partner logos
  // or another post's R2 objects.
  const ownedKeys:string[]=[];
  if(post.image_key?.startsWith('blog/images/'+id+'/'))ownedKeys.push(post.image_key);
  if(post.legacy_html_key==='blog/imports/source-html/'+id+'.html')ownedKeys.push(post.legacy_html_key);
  let cleanupFailed=false;
  for(const key of new Set(ownedKeys)){
    try{await env.PARTNER_LOGOS.delete(key);}
    catch{cleanupFailed=true;} // Private orphaned storage is safer than a broken public post.
  }
  return {status:post.status,cleanupFailed};
}

export async function serveBlogCover(env:BlogEnv,id:string,allowDraft=false){
  if(!env.PARTNER_LOGOS)return new Response('Not found',{status:404});
  const post=await blogPostById(env,id);
  if(!post||(!allowDraft&&post.status!=='published')||!post.image_key||!post.image_type)return new Response('Not found',{status:404});
  const object=await env.PARTNER_LOGOS.get(post.image_key);
  if(!object)return new Response('Not found',{status:404});
  return new Response(object.body,{headers:{'Content-Type':post.image_type,'X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; sandbox",'Cache-Control':'no-store','X-Robots-Tag':'noindex'}});
}
