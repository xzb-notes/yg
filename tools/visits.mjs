// 自管计数只保存网站路径、整点时段和次数。运行时无需第三方统计 SDK。
import * as sqlite from 'node:sqlite';
import { mkdirSync, readFileSync, readdirSync } from 'node:fs';
import { join, sep } from 'node:path';

const Database = sqlite.Database ?? sqlite.DatabaseSync;
const hour = 3600000;
const maxHours = 30 * 24;
const localDay = h => new Date((h+8)*hour).toISOString().slice(0,10);

export function siteCatalog(directory) {
  const pages = new Map();
  const home = readFileSync(join(directory,'index.html'),'utf8');
  const url = home.match(/<link rel="canonical" href="([^"]+)"/)?.[1];
  if (!url) throw new Error('需要先使用真实 BLOG_SITE 和 BLOG_BASE 生成 dist。仅本机体验请运行 npm run local。');
  const base = new URL(url);
  for (const file of readdirSync(directory,{recursive:true}).sort()) {
    if (!/(^|[\\/])index\.html$/.test(file)) continue;
    const html = readFileSync(join(directory,file),'utf8');
    const path = new URL(file.split(sep).join('/').slice(0,-10),base).pathname;
    const meta = html.match(/<script type="application\/ld\+json">([\s\S]+?)<\/script>/)?.[1];
    const data = meta ? JSON.parse(meta) : {};
    const title = data.headline || data.name?.split(' · ')[0] || html.match(/<title>(.*?)<\/title>/)?.[1].split(' · ')[0] || path;
    pages.set(path,{path,title: path===base.pathname ? '文集首页' : title, article:data['@type']==='BlogPosting'});
  }
  return {base,pages};
}

export function openVisits(directory,catalog) {
  mkdirSync(directory,{recursive:true,mode:0o700});
  const db=new Database(join(directory,'views.sqlite'));
  db.exec(`PRAGMA busy_timeout = 3000;
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS totals (
      page TEXT PRIMARY KEY, views INTEGER NOT NULL CHECK(views>0)
    ) WITHOUT ROWID;
    CREATE TABLE IF NOT EXISTS hourly (
      hour INTEGER NOT NULL, page TEXT NOT NULL, views INTEGER NOT NULL CHECK(views>0),
      PRIMARY KEY(hour,page)
    ) WITHOUT ROWID;`);
  const addTotal=db.prepare('INSERT INTO totals VALUES(?,1) ON CONFLICT(page) DO UPDATE SET views=views+1');
  const addHour=db.prepare('INSERT INTO hourly VALUES(?,?,1) ON CONFLICT(hour,page) DO UPDATE SET views=views+1');
  const count=db.prepare('SELECT (SELECT views FROM totals WHERE page=?) AS page_pv, SUM(views) AS site_pv FROM totals');
  const clean=db.prepare('DELETE FROM hourly WHERE hour<=?');
  const byPage=db.prepare('SELECT page,views FROM totals');
  const history=db.prepare('SELECT hour,page,views FROM hourly ORDER BY hour DESC,views DESC,page');
  return {
    record(path, now=Date.now()) {
      if(!catalog.pages.has(path)) throw new Error('页面不在本站目录中');
      const h=Math.floor(now/hour);
      db.exec('BEGIN IMMEDIATE');
      try {
        clean.run(h-maxHours);
        addTotal.run(path);
        addHour.run(h,path);
        const response=count.get(path);
        db.exec('COMMIT');
        return response;
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
    },
    report(now=Date.now()) {
      const h=Math.floor(now/hour);
      clean.run(h-maxHours);
      const today=localDay(h);
      const days=Array.from({length:7},(_,i)=>({day:localDay(h-(6-i)*24),views:0}));
      const rows=new Map([...catalog.pages].map(([key,value])=>[key,{...value,today:0,week:0,views:0}]));
      let total=0;
      for (const {page,views} of byPage.all()) {
        total+=views;
        if(rows.has(page))rows.get(page).views=views;
      }
      const recent=[];
      for (const {hour:h,page,views} of history.all()) {
        const day=localDay(h);
        const date=days.find(d=>d.day===day);
        const row=rows.get(page);
        if (date) {
          date.views+=views;
          if (row)row.week+=views;
        }
        if (row && day===today)row.today+=views;
        const tick=String((h+8)%24).padStart(2,'0');
        recent.push({day,slot:tick+':00',title:row?.title||'已归档页面',views});
      }
      const articles=[...rows.values()].filter(row=>row.article).sort((a,b)=>b.views-a.views || b.today-a.today);
      return {days,total,articles,today:days[6].views,week:days.reduce((n,d)=>n+d.views,0),recent};
    },
    close(){db.close()},
  };
}

export function countRequest(catalog, store) {
  const origin=catalog.base.origin;
  return async (req,res) => {
    const reply=(status,body)=>res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'}).end(body?JSON.stringify(body):'');
    res.setHeader('Cache-Control','no-store');
    res.setHeader('Vary','Origin');
    if (req.url!=='/api/views') return reply(404);
    if (req.headers.origin!==origin && !(req.headers['sec-fetch-site']==='same-origin' && req.headers.host===catalog.base.host)) return reply(403);
    res.setHeader('Access-Control-Allow-Origin',origin);
    res.setHeader('Access-Control-Allow-Methods','POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers','Content-Type');
    if(req.method==='OPTIONS')return reply(204);
    if(req.method!=='POST')return reply(405);
    if(req.headers.dnt==='1'||req.headers['sec-gpc']==='1')return reply(204);
    if(req.headers['content-type']?.split(';')[0]!=='application/json')return reply(415);
    if(Number(req.headers['content-length'])>1024)return reply(413);
    let path;
    try {
      let size=0;
      const pieces=[];
      for await (const chunk of req) {
        size+=chunk.length;
        if(size>1024)return reply(413);
        pieces.push(chunk);
      }
      const input=JSON.parse(Buffer.concat(pieces).toString('utf8'));
      if(!input || Object.keys(input).length!==1 || !catalog.pages.has(input.path))return reply(400);
      path=input.path;
    } catch {return reply(400)}
    try {return reply(200,{success:true,data:store.record(path)})}
    catch {return reply(503,{success:false})}
  };
}
