import test from 'node:test';
import assert from 'node:assert/strict';
import {partnershipRoles} from '../src/data/partnership-roles';

const legacyValues = [
  'University / College',
  'Education Agency',
  'Referral / Marketing Partner',
  'Language Centre',
  'Teacher / IELTS / PTE Instructor',
  'Corporate / Institutional',
  'Other',
];

test('partnership cards use the exact seven submitted category values', () => {
  const actual=partnershipRoles.map(role=>role.value);
  assert.deepEqual(actual,legacyValues);
  assert.equal(new Set(actual).size,actual.length);
});
test('each role explains collaboration, partner value and applicable conditions',()=>{
  for(const role of partnershipRoles) {
    assert.ok(role.title && role.summary && role.role && role.benefit && role.example && role.note,role.value);
    assert.ok(role.role.length>45,role.value);
  }
});
test('university student category is clearly mapped to existing referral value',()=>{
  const referral=partnershipRoles.find(role=>role.value==='Referral / Marketing Partner');
  assert.ok(referral);
  assert.match(referral.summary,/University students/i);
  assert.match(referral.role,/classmates/i);
});
