/**
 * The SIGNUP navbar has ONLY two finishes:
 * - light: white over a dark/full-bleed section background.
 * - blue: soft trust-blue over any light or neutral main section.
 * Child cards, text blocks and their colors are deliberately not inputs.
 */
export type NavTheme = 'light' | 'blue';
export interface NavColor {r:number;g:number;b:number;alpha:number}

export function parseNavColor(source:string):NavColor|null {
  const text=source.trim();
  if(text.startsWith('#')){
    const hex=text.slice(1);
    if(!/^(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(hex))return null;
    const full=hex.length===3?[...hex].map(char=>char+char).join(''):hex;
    return {r:parseInt(full.slice(0,2),16),g:parseInt(full.slice(2,4),16),b:parseInt(full.slice(4,6),16),alpha:1};
  }
  const match=/^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:\s*[,/]\s*([\d.]+))?\s*\)$/i.exec(text);
  if(!match)return null;
  const values=[Number(match[1]),Number(match[2]),Number(match[3])];
  const alpha=match[4]===undefined?1:Number(match[4]);
  if(values.some(v=>!Number.isFinite(v)||v<0||v>255)||!Number.isFinite(alpha)||alpha<0||alpha>1)return null;
  return {r:values[0],g:values[1],b:values[2],alpha};
}
export function navThemeForRGB(color:Pick<NavColor,'r'|'g'|'b'>):NavTheme {
  const brightness=.2126*color.r+.7152*color.g+.0722*color.b;
  return brightness<137?'light':'blue';
}
export function navThemeForCSSColor(source:string):NavTheme|null {
  const color=parseNavColor(source);
  return color&&color.alpha>=.7?navThemeForRGB(color):null;
}
export function navThemeForGradient(source:string):NavTheme|null {
  if(!/gradient\(/i.test(source))return null;
  const tokens=source.match(/#[0-9a-f]{3,6}\b|rgba?\([^)]*\)/gi)||[];
  const colors=tokens.map(parseNavColor).filter((color):color is NavColor=>Boolean(color&&color.alpha>=.7));
  if(!colors.length)return null;
  const mean=colors.reduce((sum,color)=>({r:sum.r+color.r,g:sum.g+color.g,b:sum.b+color.b}),{r:0,g:0,b:0});
  return navThemeForRGB({r:mean.r/colors.length,g:mean.g/colors.length,b:mean.b/colors.length});
}
export function themeForMainSurface(explicit:string|null|undefined,background:string,gradient:string):NavTheme|null {
  if(explicit==='dark')return 'light';
  if(explicit==='light'||explicit==='blue')return 'blue';
  // Only the MAIN SECTION's background is passed here, never child/text colors.
  return navThemeForGradient(gradient)||navThemeForCSSColor(background);
}
