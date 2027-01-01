// 本机检查真实构建结果，不请求外部网址。
import { readFile, readdir, stat } from 'node:fs/promises';
import { join, normalize, relative, resolve, sep } from 'node:path';
import assert from 'node:assert/strict';
import sharp from 'sharp';

const folder = resolve(process.argv[2] || 'dist');
const read = path => readFile(join(folder,path),'utf8');
const files = await readdir(folder, {recursive:true});
const pages = files.filter(p => /(^|[\\/])index\.html$/.test(p));
const canonical = html => html.match(/<link rel="canonical" href="([^"]+)"/)?.[1];
const home = canonical(await read('index.html'));
const root = new URL(home || 'https://local.invalid/');
const isLocal = !home && folder.endsWith(sep+'private-preview');
const links = new Set();
const entries = new Set();
const cards = new Set();
const indexed = new Set();
let refs = 0;
const absolute = s => root.href + s;
for (const file of pages) {
  const html = await read(file);
  const page = file.split(sep).join('/').replace(/index\.html$/,'');
  const address = absolute(page);
  const check = value => {
    if (!value || value.startsWith('#') || value.startsWith('data:')) return;
    if (isLocal) assert(!value.startsWith('/'),file+' 发现未改写的绝对路径 '+value);
    const url = new URL(value.replaceAll('&amp;','&'), address);
    if (url.origin!==root.origin || !url.pathname.startsWith(root.pathname)) return;
    const name = decodeURIComponent(url.pathname.slice(root.pathname.length));
    links.add(normalize(name+(url.pathname.endsWith('/')?'index.html':'')));
    refs++;
  };
  for (const [,value] of html.matchAll(/\s(?:href|src)="([^"]+)"/g)) check(value);
  for (const [,srcset] of html.matchAll(/\ssrcset="([^"]+)"/g)) {
    for (const part of srcset.split(',')) check(part.trim().split(/\s+/)[0]);
  }
  assert(html.includes('<title>') && html.includes('name="description"'),file);
  if (!home) {
    assert(!canonical(html) && !/src="[^"]*visits\.js"|data-server="|data-repository="/.test(html),file+' 预览配置异常');
    continue;
  }
  assert.equal(canonical(html),address,file);
  assert(!html.includes('data-preview="true"') && !html.includes('id="sample-letters"'),file);
  assert(html.includes('type="application/rss+xml"'),file);
  if (html.includes('content="noindex,follow"')) continue;
  indexed.add(address);
  const meta=html.match(/<script type="application\/ld\+json">([\s\S]+?)<\/script>/)?.[1];
  if (!meta) continue;
  const data=JSON.parse(meta);
  assert.equal(data.url, address,file);
  assert(data.image.startsWith(absolute('og/')),file);
  assert(html.includes('property="og:image" content="'+data.image+'"'),file);
  const card = data.image.slice(root.href.length);
  cards.add(card);
  check(data.image);
  if (data['@type']==='BlogPosting') entries.add(address);
}
for (const name of links) {
  const file = resolve(folder,name);
  assert(!relative(folder,file).startsWith('..'), name);
  const item = await stat(file).catch(()=>null);
  assert(item?.isFile() && item.size>0, '缺少文件 '+name);
}
for (const name of cards) {
  const {width,height,format}=await sharp(join(folder,name)).metadata();
  assert(width===1200 && height===630 && format==='jpeg',name);
}
if (home) {
  const rss=await read('rss.xml');
  const sitemap=await read('sitemap.xml');
  const feedURLs=[...rss.matchAll(/<guid isPermaLink="true">([^<]+)<\/guid>/g)].map(x=>x[1]);
  const mapURLs=[...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(x=>x[1]);
  assert.deepEqual(new Set(feedURLs), entries,'订阅源和文章不一致');
  assert.deepEqual(new Set(mapURLs), indexed,'站点地图和可收录页面不一致');
  assert(feedURLs.length===entries.size && mapURLs.length===indexed.size,'站点地图或订阅源存在重复网址');
  console.log('PASS '+entries.size+' 篇订阅、'+indexed.size+' 个公开页面、'+cards.size+' 张分享图');
}
console.log('PASS '+pages.length+' 个页面，'+refs+' 个站内链接与资源引用');
