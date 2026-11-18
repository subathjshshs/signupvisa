import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BLOG_PAGE_SIZE,blogArchiveHref,blogPageNumbers,escapeBlogSearchPattern,parseBlogArchiveFilters} from '../src/lib/blog-pagination';
import {listPublishedBlogPage} from '../src/lib/native-blog';

test('SIGNUP blog shows 10 articles per page and stable numeric links',()=>{
  assert.equal(BLOG_PAGE_SIZE,10);
  assert.equal(blogArchiveHref(1,{topic:'',q:''}),'/blog/');
  assert.equal(blogArchiveHref(2,{topic:'',q:''}),'/blog/page/2/');
  assert.equal(blogArchiveHref(3,{topic:'Cyprus',q:'visa & study'}),'/blog/page/3/?topic=Cyprus&q=visa+%26+study');
  assert.deepEqual(blogPageNumbers(2,3),[1,2,3]);
  assert.deepEqual(blogPageNumbers(5,15),[1,2,'…',4,5,6,'…',14,15]);
  assert.deepEqual(blogPageNumbers(1,1),[]);
});

test('pagination parses only approved category names and query size',()=>{
  const chosen=parseBlogArchiveFilters(new URLSearchParams('topic=Malaysia&q=study'),2);
  assert.deepEqual(chosen,{page:2,topic:'Malaysia',q:'study'});
  const invalid=parseBlogArchiveFilters(new URLSearchParams('topic=Unknown&q='+('x'.repeat(150))),3);
  assert.equal(invalid.topic,'');
  assert.equal(invalid.q.length,100);
  assert.equal(escapeBlogSearchPattern('100% visa_\\'),'%100\\% visa\\_\\\\%');
});

test('published blog query uses D1 pagination without ever selecting drafts',async()=>{
  const calls:{sql:string,args:unknown[]}[]=[];
  const mock={
    DB:{
      prepare(sql:string){
        return {bind(...args:unknown[]){
          calls.push({sql,args});
          if(sql.includes('COUNT(*)'))return {first:async()=>({total:23})};
          return {all:async()=>({results:Array.from({length:3},(_,i)=>({id:String(i),status:'published'}))})};
        }};
      }
    }
  };
  const result=await listPublishedBlogPage(mock as never,{page:3,pageSize:10,topic:'Cyprus',q:'visa'});
  assert.equal(result.total,23);
  assert.equal(result.totalPages,3);
  assert.equal(result.posts.length,3);
  assert.match(calls[0].sql,/status = 'published'/);
  assert.match(calls[0].sql,/category = \?/);
  assert.match(calls[0].sql,/title LIKE \?/);
  assert.match(calls[1].sql,/LIMIT \? OFFSET \?/);
  assert.deepEqual(calls[1].args,['Cyprus','%visa%','%visa%',10,20]);
});
test('requesting beyond published article count returns no posts',async()=>{
  const mock={DB:{prepare(sql:string){return{bind(){return sql.includes('COUNT(*)')?{first:async()=>({total:2})}:{all:async()=>({results:[]})};}};}}};
  const page=await listPublishedBlogPage(mock as never,{page:4,pageSize:10});
  assert.equal(page.totalPages,1);
  assert.equal(page.posts.length,0);
});
