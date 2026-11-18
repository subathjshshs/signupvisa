import {test} from 'node:test';
import assert from 'node:assert/strict';
import {blogFields,slugifyBlogTitle,validateBlogImage,renderBlogMarkdown} from '../src/lib/native-blog';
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
