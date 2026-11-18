import { BLOG_CATEGORIES } from './native-blog';

export const BLOG_PAGE_SIZE = 10;

export interface BlogArchiveFilters {
  page: number;
  topic: string;
  q: string;
}

export function parseBlogArchiveFilters(search: URLSearchParams, page = 1): BlogArchiveFilters {
  const topic = (search.get('topic') || '').trim();
  const q = (search.get('q') || '').trim().slice(0, 100);
  return {
    page: Number.isSafeInteger(page) && page >= 1 ? page : 1,
    topic: BLOG_CATEGORIES.includes(topic as typeof BLOG_CATEGORIES[number]) ? topic : '',
    q,
  };
}

export function escapeBlogSearchPattern(query: string): string {
  return '%' + query.replace(/[%_\\]/g, '\\$&') + '%';
}

export function blogArchiveHref(page: number, filters: Pick<BlogArchiveFilters, 'topic' | 'q'>): string {
  const path = Number.isSafeInteger(page) && page > 1
    ? '/blog/page/' + page + '/'
    : '/blog/';
  const search = new URLSearchParams();
  if(filters.topic)search.set('topic', filters.topic);
  if(filters.q)search.set('q', filters.q);
  const suffix = search.toString();
  return suffix ? path + '?' + suffix : path;
}

export function blogPageNumbers(current: number, total: number): Array<number | '…'> {
  if(total < 2)return [];
  if(total <= 7)return Array.from({length:total},(_,index)=>index+1);
  const included = new Set([1,2,total-1,total,current-1,current,current+1]);
  const sorted = [...included].filter(page=>page>=1&&page<=total).sort((a,b)=>a-b);
  const items:Array<number|'…'>=[];
  for(let i=0;i<sorted.length;i++){
    const page=sorted[i];
    if(i>0 && page-sorted[i-1]>1){
      if(page-sorted[i-1]===2)items.push(sorted[i-1]+1);
      else items.push('…');
    }
    items.push(page);
  }
  return items;
}
