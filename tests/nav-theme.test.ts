import test from 'node:test';
import assert from 'node:assert/strict';
import {parseNavColor,navThemeForCSSColor,navThemeForGradient,navThemeForRGB} from '../src/lib/nav-theme';

test('adaptive navbar uses white over dark, navy over light, frosted over blue',()=>{
  assert.equal(navThemeForCSSColor('rgb(7, 20, 38)'),'light');
  assert.equal(navThemeForCSSColor('rgb(255, 255, 255)'),'navy');
  assert.equal(navThemeForCSSColor('#f8fafd'),'navy');
  assert.equal(navThemeForCSSColor('rgb(24, 82, 174)'),'frosted');
  assert.equal(navThemeForRGB({r:16,g:43,b:86}),'frosted');
});
test('transparent and unparseable surfaces are ignored rather than misclassified',()=>{
  assert.equal(navThemeForCSSColor('rgba(0,0,0,0)'),null);
  assert.equal(navThemeForCSSColor('rgba(255,255,255,.3)'),null);
  assert.equal(navThemeForCSSColor('transparent'),null);
  assert.equal(parseNavColor('rgb(1 2 3 / 0.92)')?.alpha,0.92);
  assert.equal(parseNavColor('#123')?.b,51);
  assert.equal(parseNavColor('not-a-color'),null);
});
test('gradient surfaces are recognized without relying on hard-coded page names',()=>{
  assert.equal(navThemeForGradient('linear-gradient(90deg, rgb(15, 38, 87), rgb(38, 94, 181))'),'frosted');
  assert.equal(navThemeForGradient('linear-gradient(90deg, #ffffff, #f5f9ff)'),'navy');
  assert.equal(navThemeForGradient('linear-gradient(90deg, rgba(5,17,36,.92), rgba(5,17,36,.7))'),'light');
  assert.equal(navThemeForGradient('none'),null);
  assert.equal(navThemeForGradient('linear-gradient(white, transparent)'),null);
});
