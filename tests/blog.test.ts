import {test} from 'node:test';
import assert from 'node:assert/strict';
import {blogFields,saveBlogPost,slugifyBlogTitle,validateBlogImage,renderBlogMarkdown} from '../src/lib/native-blog';
function form(){
  const f=new FormData();
  f.set('title','Study in Cyprus from Bangladesh');
  f.set('category','Cyprus');
  f.set('excerpt','A practical summary for Bangladeshi students comparing university admissions and visa preparation requirements.');
  f.set('body_markdown','# Introduction\n'+('A useful planning sentence with official-source checks. '.repeat(5)));
  return f;
}
test('native blog creates consistent slug and keeps unpublished submissions private by default',()=>{
  const f=form();assert.equal(blogFields(f).slug,'study-in-cyprus-from-bangladesh');
  assert.equal(blogFields(f).status,'draft');assert.equal(slugifyBlogTitle('Study in Malaysia 2027!'),'study-in-malaysia-2027');
});
test('publishing requires meaningful text but allows incomplete drafts',()=>{
  const f=form();f.set('excerpt','Short');f.set('body_markdown','Short');
  assert.equal(blogFields(f).status,'draft');
  f.set('status','published');assert.throws(()=>blogFields(f));
  f.set('excerpt','An authentic guide for applicants preparing admission and visa documents.');
  f.set('body_markdown','Details about admission steps. '.repeat(8));
  assert.equal(blogFields(f).status,'published');
});
test('rejects bad slugs, categories, excessive metadata and invalid article ids',()=>{
  const f=form();f.set('slug','!!!');assert.throws(()=>blogFields(f));
  f.set('slug','valid-url');f.set('category','javascript');assert.throws(()=>blogFields(f));
  f.set('category','Cyprus');f.set('id','bad-id');assert.throws(()=>blogFields(f));
  f.delete('id');f.set('meta_description','a'.repeat(161));assert.throws(()=>blogFields(f));
});
test('Markdown renderer escapes arbitrary HTML, scripts and event handlers',()=>{
  const html=renderBlogMarkdown('## Requirements\n\n<script>alert(1)</script>\n\n- <img src=x onerror=alert(1)>\n\n**Important** [Source](https://example.edu)');
  assert.ok(html.includes('&lt;script&gt;'));assert.ok(!html.includes('<script>'));
  assert.ok(!html.includes('<img'));assert.ok(html.includes('<h3>Requirements</h3>'));
  assert.ok(html.includes('<strong>Important</strong>'));assert.ok(html.includes('rel="noopener noreferrer nofollow"'));
});
test('cover validation checks file signature and byte limit, not just file extension',async()=>{
  const png=new Uint8Array([137,80,78,71,13,10,26,10,0,0]);
  assert.equal((await validateBlogImage(new File([png],'cover.png',{type:'image/png'}))).type,'image/png');
  await assert.rejects(validateBlogImage(new File(['<svg onload=alert(1)>'],'cover.svg',{type:'image/svg+xml'})));
  await assert.rejects(validateBlogImage(new File([png],'cover.jpg',{type:'image/jpeg'})));
  await assert.rejects(validateBlogImage(new File([new Uint8Array(2000001)],'cover.png',{type:'image/png'})));
});

import {validLegacyURL,parseBloggerEntries,stripLegacyHTML,convertBloggerHTMLToMarkdown,fetchBloggerBatch,IMPORT_BATCH_SIZE} from '../src/lib/blogger-import';
test('Blogger import accepts only canonical posts from the company subdomain',()=>{
  assert.equal(validLegacyURL('https://blog.signupvisa.com/2026/11/cyprus-study-guide.html'),true);
  for(const url of [
    'https://evil.example/2026/11/cyprus-study-guide.html',
    'http://blog.signupvisa.com/2026/11/cyprus-study-guide.html',
    'https://blog.signupvisa.com.evil.example/2026/11/cyprus-study-guide.html',
    'https://blog.signupvisa.com/admin/logout',
    'javascript:alert(1)'
  ])assert.equal(validLegacyURL(url),false);
});
const bloggerItem={
  id:{$t:'tag:blogger.com,1999:blog-7169.post-123'},
  link:[{rel:'alternate',href:'https://blog.signupvisa.com/2026/11/cyprus-study-guide.html'}],
  title:{$t:'Study in Cyprus Admission Guide'},
  published:{$t:'2026-11-01T09:00:00+06:00'},
  author:[{name:{$t:'SIGNUP Editorial Team'}}],
  category:[{term:'Cyprus'}],
  content:{$t:'<h2>Requirements</h2><p>See <a href="https://example.edu/admissions">official admissions</a>.</p><ul><li>Passport</li><li>Transcript</li></ul><img src="https://blogger.googleusercontent.com/img/sample" alt="Campus"><script>alert(1)</script>'},
  'media$thumbnail':{url:'https://blogger.googleusercontent.com/img/sample'}
};
test('Blogger parser preserves original URL, date, category and source HTML',()=>{
  const posts=parseBloggerEntries({feed:{entry:[bloggerItem,{...bloggerItem,link:[{rel:'alternate',href:'https://bad.example/2026/11/copy.html'}]}]}});
  assert.equal(posts.length,1);
  assert.equal(posts[0].source_url,'https://blog.signupvisa.com/2026/11/cyprus-study-guide.html');
  assert.equal(posts[0].published_at,'2026-11-01T03:00:00.000Z');
  assert.equal(posts[0].category,'Cyprus');
  assert.ok(posts[0].body_html.includes('<h2>Requirements</h2>'));
});
test('Blogger draft conversion retains useful headings, sources and image references but removes executable HTML',()=>{
  const source=bloggerItem.content.$t;
  const markdown=convertBloggerHTMLToMarkdown(source);
  assert.ok(markdown.includes('# Requirements'));
  assert.ok(markdown.includes('[official admissions](https://example.edu/admissions)'));
  assert.ok(markdown.includes('- Passport'));
  assert.ok(markdown.includes('[Image: Campus](https://blogger.googleusercontent.com/img/sample)'));
  assert.ok(!markdown.includes('<script>'));
  assert.ok(!markdown.includes('alert(1)'));
  assert.ok(stripLegacyHTML('<p>Fees &amp; costs</p>').includes('Fees & costs'));
});
test('Blogger pagination uses fixed trusted feed endpoint and a small safe batch',async()=>{
  let requested='';
  const fetcher=async (input:RequestInfo|URL)=>{
    requested=String(input);
    return new Response(JSON.stringify({feed:{entry:[bloggerItem],'openSearch$totalResults':{$t:'37'}}}),{headers:{'content-type':'application/json'}});
  };
  const page=await fetchBloggerBatch(1,fetcher as typeof fetch);
  assert.equal(page.posts.length,1);
  assert.equal(page.total,37);
  assert.ok(requested.startsWith('https://www.blogger.com/feeds/7169008174680734865/posts/default?'));
  assert.ok(requested.includes('max-results='+IMPORT_BATCH_SIZE));
  await assert.rejects(fetchBloggerBatch(0,fetcher as typeof fetch));
  await assert.rejects(fetchBloggerBatch(601,fetcher as typeof fetch));
});


import {trustedBloggerImageURL,highResolutionBloggerImageURL,extractCoverFromLegacyHTML,fetchTrustedBloggerCover} from '../src/lib/blog-cover-repair';

test('image recovery only fetches trusted Blogger image hosts',()=>{
  assert.ok(trustedBloggerImageURL('https://blogger.googleusercontent.com/img/b/example/s72-c/photo.jpg'));
  assert.ok(trustedBloggerImageURL('https://1.bp.blogspot.com/-example/image.jpg'));
  assert.ok(trustedBloggerImageURL('https://lh3.googleusercontent.com/test'));
  for(const bad of [
    'http://blogger.googleusercontent.com/unsafe',
    'https://blogger.googleusercontent.com.evil.test/test',
    'https://localhost/image.jpg',
    'https://127.0.0.1/test',
    'https://evil.test/cropped.jpg',
    'https://user:password@blogger.googleusercontent.com/path'
  ])assert.equal(trustedBloggerImageURL(bad),'');
  assert.ok(highResolutionBloggerImageURL('https://blogger.googleusercontent.com/img/b/example/s72-c/photo.jpg').includes('/s1200/'));
});
test('cover extraction prefers original Blogger-hosted image from HTML',()=>{
  const html='<img src="https://evil.test/skip.jpg"><img data-src="https://blogger.googleusercontent.com/img/b/photo/s72-c/image.jpg" alt="Campus">';
  assert.ok(extractCoverFromLegacyHTML(html).includes('blogger.googleusercontent.com'));
  assert.equal(extractCoverFromLegacyHTML('<img src="https://evil.test/photo.jpg">'),'');
});
test('cover fetch handles vetted Google redirects and checks real file bytes',async()=>{
  const image=new Uint8Array([255,216,255,10,20,30]);
  let requests=0;
  const fetcher=async (input:RequestInfo|URL)=>{
    requests++;
    if(requests===1)return Response.redirect('https://lh3.googleusercontent.com/photo.jpg',302);
    return new Response(image,{status:200,headers:{'Content-Type':'image/jpeg'}});
  };
  const output=await fetchTrustedBloggerCover('https://blogger.googleusercontent.com/img/photo/s72-c/name.jpg',fetcher as typeof fetch);
  assert.equal(output.type,'image/jpeg');
  assert.equal(requests,2);
  await assert.rejects(fetchTrustedBloggerCover('https://blogger.googleusercontent.com/img/photo',async()=>Response.redirect('https://evil.test/private',302)));
  await assert.rejects(fetchTrustedBloggerCover('https://blogger.googleusercontent.com/img/photo',async()=>new Response('<svg/>',{status:200})));
});

test('staff saves cannot publish, replace, or unpublish an already published article',async()=>{
 const draft=form();
 const id='12345678-1234-1234-1234-123456789abc';
 let writes=0;
 const env={
   DB:{prepare(){return {
     bind(){return this;},
     async first(){return {id,status:'published'};},
     async run(){writes++;return {meta:{changes:1}};}
   };}},
   PARTNER_LOGOS:{}
 } as unknown as Parameters<typeof saveBlogPost>[0];
 draft.set('status','published');
 await assert.rejects(saveBlogPost(env,draft,true),{status:403});
 draft.set('status','draft');
 draft.set('id',id);
 await assert.rejects(saveBlogPost(env,draft,true),{status:403});
 assert.equal(writes,0);
 draft.delete('id');
 await saveBlogPost(env,draft,true);
 assert.equal(writes,1);
});
