import {test} from 'node:test';
import assert from 'node:assert/strict';
import {deleteBlogPost, type BlogPost} from '../src/lib/native-blog';
import {PartnerError} from '../src/lib/partner-admin';

const articleId='12345678-1234-4234-8234-123456789abc';
function mockBlog(post:Partial<BlogPost>|null, options:{failDB?:boolean;failR2?:boolean;changes?:number}={}){
  const operations:string[]=[];
  const key='blog/images/'+articleId+'/featured';
  const record:BlogPost|null=post?{
    id:articleId,slug:'sample-study-guide',title:'Sample study guide',excerpt:'Summary',
    body_markdown:'Text',category:'Cyprus',author:'SIGNUP',
    meta_title:'',meta_description:'',status:'draft',image_key:key,image_type:'image/webp',
    created_at:'2026-10-01',updated_at:'2026-11-01',published_at:null,
    legacy_html_key:'blog/imports/source-html/'+articleId+'.html',
    ...post
  }:null;
  const env={
    DB:{prepare(sql:string){
      return {bind(...args:unknown[]){
        if(sql.includes('SELECT'))return {first:async()=>{operations.push('select:'+args[0]);return record;}};
        if(sql.startsWith('DELETE FROM blog_posts')){
          return {run:async()=>{
            operations.push('delete:'+args[0]);
            if(options.failDB)throw Error('Database unavailable');
            return {meta:{changes:options.changes??1}};
          }};
        }
        throw Error('Unexpected SQL: '+sql);
      }};
    }},
    PARTNER_LOGOS:{delete:async(key:string)=>{
      operations.push('r2:'+key);
      if(options.failR2)throw Error('R2 not available');
    }}
  };
  return {env,operations,record};
}

test('published article deletion removes D1 first then its own cover and imported HTML',async()=>{
  const {env,operations}=mockBlog({status:'published'});
  const result=await deleteBlogPost(env as never,articleId);
  assert.equal(result.status,'published');
  assert.equal(result.cleanupFailed,false);
  assert.deepEqual(operations,[
    'select:'+articleId,
    'delete:'+articleId,
    'r2:blog/images/'+articleId+'/featured',
    'r2:blog/imports/source-html/'+articleId+'.html'
  ]);
});

test('draft deletion works even without a cover or legacy backup',async()=>{
  const {env,operations}=mockBlog({status:'draft',image_key:null,legacy_html_key:null});
  const result=await deleteBlogPost(env as never,articleId);
  assert.equal(result.status,'draft');
  assert.deepEqual(operations,['select:'+articleId,'delete:'+articleId]);
});

test('invalid or missing posts are not deleted',async()=>{
  const {env,operations}=mockBlog(null);
  await assert.rejects(deleteBlogPost(env as never,'not-an-id'),error=>error instanceof PartnerError&&error.status===400);
  await assert.rejects(deleteBlogPost(env as never,articleId),error=>error instanceof PartnerError&&error.status===404);
  assert.deepEqual(operations,['select:'+articleId]);
});

test('database failure never removes private image files',async()=>{
  const {env,operations}=mockBlog({status:'published'},{failDB:true});
  await assert.rejects(deleteBlogPost(env as never,articleId));
  assert.equal(operations.some(operation=>operation.startsWith('r2:')),false);
});

test('storage failure cannot leave deleted article published; reports cleanup warning',async()=>{
  const {env,operations}=mockBlog({status:'published'},{failR2:true});
  const result=await deleteBlogPost(env as never,articleId);
  assert.equal(result.cleanupFailed,true);
  assert.ok(operations.includes('delete:'+articleId));
});

test('deleting a blog post never deletes out-of-scope R2 objects',async()=>{
  const {env,operations}=mockBlog({
    image_key:'partners/logo/business.webp',
    legacy_html_key:'blog/imports/source-html/some-other-id.html',
    status:'draft'
  });
  const result=await deleteBlogPost(env as never,articleId);
  assert.equal(result.cleanupFailed,false);
  assert.equal(operations.filter(operation=>operation.startsWith('r2:')).length,0);
});
