import test from 'node:test';
import assert from 'node:assert/strict';
import {parseNavColor,navThemeForCSSColor,navThemeForGradient,navThemeForRGB,themeForMainSurface} from '../src/lib/nav-theme';

test('navbar has only two finishes: white on dark and trust-blue on light backgrounds',()=>{
  assert.equal(navThemeForCSSColor('rgb(7, 20, 38)'),'light');
  assert.equal(navThemeForCSSColor('rgb(255, 255, 255)'),'blue');
  assert.equal(navThemeForCSSColor('#f8fafd'),'blue');
  assert.equal(navThemeForCSSColor('rgb(24, 82, 174)'),'light');
  assert.equal(navThemeForRGB({r:200,g:225,b:250}),'blue');
});
test('transparent and unparseable backgrounds cannot trigger a theme change',()=>{
  assert.equal(navThemeForCSSColor('rgba(0,0,0,0)'),null);
  assert.equal(navThemeForCSSColor('rgba(255,255,255,.3)'),null);
  assert.equal(navThemeForCSSColor('transparent'),null);
  assert.equal(parseNavColor('rgb(1 2 3 / 0.92)')?.alpha,0.92);
  assert.equal(parseNavColor('#123')?.b,51);
  assert.equal(parseNavColor('not-a-color'),null);
});
test('only the major section background determines the theme, not text or cards',()=>{
  // A white full-width section stays trust-blue even if it contains a dark card.
  assert.equal(themeForMainSurface(null,'rgb(255, 255, 255)','none'),'blue');
  assert.equal(themeForMainSurface('dark','rgb(255,255,255)','none'),'light');
  assert.equal(themeForMainSurface('light','rgb(12,25,45)','none'),'blue');
  assert.equal(themeForMainSurface(null,'transparent','linear-gradient(90deg, #071426, #102b52)'),'light');
  assert.equal(themeForMainSurface(null,'transparent','linear-gradient(90deg, #ffffff, #f5f9ff)'),'blue');
  assert.equal(themeForMainSurface(null,'transparent','linear-gradient(90deg, rgba(5,17,36,.92), rgba(5,17,36,.7))'),'light');
  assert.equal(themeForMainSurface(null,'transparent','none'),null);
});
