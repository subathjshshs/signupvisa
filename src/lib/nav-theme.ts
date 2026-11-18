/**
 * Small, DOM-independent helpers used by SIGNUP's section-aware navigation.
 * Theme naming describes the NAVBAR surface, not the section behind it:
 * - light: white navbar over a dark/black background
 * - navy: dark-blue navbar over a light/white background
 * - frosted: translucent pale-blue navbar over a blue section
 */
export type NavTheme = 'light' | 'navy' | 'frosted';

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
  if(values.some(value=>!Number.isFinite(value)||value<0||value>255)||!Number.isFinite(alpha)||alpha<0||alpha>1)return null;
  return {r:values[0],g:values[1],b:values[2],alpha};
}

export function navThemeForRGB(color:Pick<NavColor,'r'|'g'|'b'>):NavTheme {
  const {r,g,b}=color;
  const max=Math.max(r,g,b),min=Math.min(r,g,b);
  const brightness=.2126*r+.7152*g+.0722*b;
  // A visibly blue surface gets frosted glass, including SIGNUP's blue gradients.
  // Very dark navy/near-black backgrounds get a crisp white bar for contrast.
  if(b>r*1.12 && b>g*1.06 && max>=76 && max-min>=34 && r<185)return 'frosted';
  return brightness<128?'light':'navy';
}
export function navThemeForCSSColor(source:string):NavTheme|null {
  const color=parseNavColor(source);
  return color && color.alpha>=.65 ? navThemeForRGB(color) : null;
}
export function navThemeForGradient(source:string):NavTheme|null {
  if(!/gradient\(/i.test(source))return null;
  const tokens=source.match(/#[0-9a-f]{3,6}\b|rgba?\([^)]*\)/gi)||[];
  const colors=tokens.map(parseNavColor).filter((color):color is NavColor=>Boolean(color&&color.alpha>=.5));
  if(!colors.length)return null;
  const mean=colors.reduce((sum,color)=>({
    r:sum.r+color.r,g:sum.g+color.g,b:sum.b+color.b
  }),{r:0,g:0,b:0});
  return navThemeForRGB({r:mean.r/colors.length,g:mean.g/colors.length,b:mean.b/colors.length});
}
