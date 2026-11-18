/**
 * Shared, DOM-independent filtering rules for the /blog archive.
 * Published native posts keep their saved category; legacy Blogger posts use
 * a conservative title/summary inference until they are migrated.
 */
export type BlogArchiveTopic =
  | 'Cyprus' | 'Malaysia' | 'Admissions' | 'Student visa'
  | 'Scholarships' | 'Planning' | 'Student life' | 'Other';
export type BlogArchiveFilter = BlogArchiveTopic | 'All guides';

export function normalizeGuideText(value:string):string {
  return value.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').trim().toLocaleLowerCase();
}

export function inferLegacyGuideTopic(title:string, excerpt:string):BlogArchiveTopic {
  const heading=normalizeGuideText(title);
  const combined=normalizeGuideText(title+' '+excerpt);
  if(/\b(cyprus|uclan|aucy|lefke)\b/.test(heading))return 'Cyprus';
  if(/\b(malaysia|perdana|segi|inti)\b/.test(heading))return 'Malaysia';
  if(/\b(scholarships?|funding|grants?)\b/.test(combined))return 'Scholarships';
  if(/\b(student visas?|visa|immigration|embassy|interviews?)\b/.test(heading))return 'Student visa';
  if(/\b(admissions?|applications?|universit(?:y|ies)|colleges?|intakes?)\b/.test(heading))return 'Admissions';
  if(/\b(campus life|student life|living abroad|accommodations?)\b/.test(heading))return 'Student life';
  return 'Planning';
}

export function matchesBlogArchiveGuide(
  category:string,
  searchText:string,
  active:BlogArchiveFilter|string,
  query:string
):boolean {
  const matchesCategory=active==='All guides'||category===active;
  const needle=normalizeGuideText(query);
  return matchesCategory&&(!needle||normalizeGuideText(searchText).includes(needle));
}
