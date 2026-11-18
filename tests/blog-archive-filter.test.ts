import test from 'node:test';
import assert from 'node:assert/strict';
import {inferLegacyGuideTopic,matchesBlogArchiveGuide,normalizeGuideText} from '../src/lib/blog-archive-filter';

test('native categories and free-text search compose without Blogger availability',()=>{
  assert.equal(matchesBlogArchiveGuide('Cyprus','Study in Cyprus admissions 2027','Cyprus','admissions'),true);
  assert.equal(matchesBlogArchiveGuide('Cyprus','Study in Cyprus admissions 2027','Malaysia',''),false);
  assert.equal(matchesBlogArchiveGuide('Cyprus','Study in Cyprus admissions 2027','All guides','CYPRUS'),true);
  assert.equal(matchesBlogArchiveGuide('Cyprus','Study in Cyprus admissions 2027','All guides','not in title'),false);
  assert.equal(matchesBlogArchiveGuide('Cyprus','Study in Cyprus admissions 2027','Cyprus',''),true);
});
test('search normalises case, whitespace and accents',()=>{
  assert.equal(normalizeGuideText('  MALAYSÍA  '),'malaysia');
  assert.equal(matchesBlogArchiveGuide('Malaysia','Guide to studying in Malásya','All guides','malasya'),true);
  assert.equal(matchesBlogArchiveGuide('Malaysia','Our guide','All guides','   '),true);
});
test('Blogger feed cards are assigned relevant topics when they arrive later',()=>{
  assert.equal(inferLegacyGuideTopic('Study at UCLan Cyprus',''),'Cyprus');
  assert.equal(inferLegacyGuideTopic('Perdana University Guide',''),'Malaysia');
  assert.equal(inferLegacyGuideTopic('Funding for study abroad','Scholarships and grants'),'Scholarships');
  assert.equal(inferLegacyGuideTopic('Student Visa Document Checklist',''),'Student visa');
  assert.equal(inferLegacyGuideTopic('Admission requirements for 2027',''),'Admissions');
  assert.equal(inferLegacyGuideTopic('Campus life and accommodation tips',''),'Student life');
  assert.equal(inferLegacyGuideTopic('How to prepare for a study abroad journey',''),'Planning');
});
