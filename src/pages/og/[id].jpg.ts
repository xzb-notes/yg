import { readFile } from 'node:fs/promises';
import { resolve, sep } from 'node:path';
import { create, type Font } from 'fontkitten';
import sharp from 'sharp';
import type { APIRoute } from 'astro';
import { sharedPages } from '../../publication';

export async function getStaticPaths() {
  return (await sharedPages()).map(page => ({params:{id:page.id}, props:page}));
}

// 字形直接来自本站的马善政子集，构建机没有中文系统字体也能生成。
const ink = create(await readFile('public/ink.woff2')) as Font;
const logo = await sharp('public/yg.png').resize(78,78).png().toBuffer();
function glyphs(text: string, x: number, baseline: number, size: number, fill: string, gap = .045) {
  const scale = size / ink.unitsPerEm;
  return ink.glyphsForString(text).map((glyph, index) =>
    '<path d="' + glyph.path.toSVG() + '" fill="' + fill + '" transform="translate(' +
    (x + index * size * (1 + gap)) + ' ' + baseline + ') scale(' + scale + ' ' + -scale + ')"/>'
  ).join('');
}
const linesByTitle: Record<string,string[]> = {
  '秋天、水杉与想念':['秋天、','水杉与想念'],
  '从虚无主义到看穿':['从虚无主义','到看穿'],
  '不可战胜的夏天':['不可战胜','的夏天'],
  '把生活还给自己':['把生活','还给自己'],
  '喜欢还是被喜欢':['喜欢还是','被喜欢'],
  '看开还是逃避':['看开','还是逃避'],
};
function lettering(name:string, topic:string) {
  const chars=Array.from(name);
  const supported=chars.length <= 12 && chars.every(char=>ink.hasGlyphForCodePoint(char.codePointAt(0)!));
  const title=supported ? name : '历程';
  const split=Math.ceil(chars.length/2);
  const lines = Object.hasOwn(linesByTitle,title) ? linesByTitle[title] :
    (supported && chars.length>5 ? [chars.slice(0,split).join(''),chars.slice(split).join('')] : [title]);
  const longest=Math.max(...lines.map(t=>Array.from(t).length));
  const size=Math.min(145, Math.floor(510/longest));
  const baseline=lines.length>1 ? 312 : 375;
  const lineStep=size*1.18;
  const stamp=title==='历程' ? '四季' : '历程';
  const x=91+size*Array.from(lines.at(-1)!).length*1.045+14;
  const y=baseline+lineStep*(lines.length-1)-size*.74;
  const color='#973827';
  const text=lines.map((line,i)=>glyphs(line,86,baseline+i*lineStep,size,'#302c27')).join('');
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630">
    <defs><linearGradient id="mist"><stop stop-color="#faf7ef"/><stop offset=".23" stop-color="#faf7ef" stop-opacity=".94"/>
      <stop offset=".44" stop-color="#faf7ef" stop-opacity=".75"/><stop offset=".72" stop-color="#faf7ef" stop-opacity=".04"/>
      <stop offset="1" stop-color="#faf7ef" stop-opacity="0"/></linearGradient></defs>
    <rect width="1200" height="630" fill="url(#mist)"/>
    <path d="M188 125h52" stroke="${color}" stroke-width="2"/>
    <path d="M240 119l6 6-6 6-6-6Z" fill="${color}"/>
    ${glyphs(topic,266,141,40,color,.12)}
    ${text}
    <g transform="translate(${x} ${y}) rotate(3)">
      <rect width="44" height="79" rx="6" fill="#ac3e2d"/>
      <rect x="3" y="3" width="38" height="73" rx="4" fill="none" stroke="#fff0d9" stroke-width="1.6"/>
      ${glyphs(stamp[0],6,34,32,'#fff6e4')}${glyphs(stamp[1],6,68,32,'#fff6e4')}
    </g>
  </svg>`);
}
export const GET: APIRoute = async ({props}) => {
  const {title, topic, art} = props;
  const file=resolve('public', art);
  const usable=file.startsWith(resolve('public')+sep) && /\.(webp|avif|jpe?g|png)$/i.test(file);
  const image=sharp(usable ? file : 'public/winter.webp');
  const {width=1200,height=630}=await image.metadata();
  const w=Math.max(1200,Math.ceil(630*width/height));
  const h=Math.max(630,Math.ceil(1200*height/width));
  const result=await image.resize(w,h,{fit:'fill'})
    .extract({left:Math.round((w-1200)*.55),top:Math.round((h-630)*.45),width:1200,height:630})
    .composite([{input:lettering(title,topic)}, {input:logo,left:84,top:85}])
    .jpeg({quality:87,mozjpeg:true}).toBuffer();
  return new Response(new Uint8Array(result), {headers:{'Content-Type':'image/jpeg'}});
};
