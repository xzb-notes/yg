import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {countRequest,openVisits} from '../tools/visits.mjs';

const origin='https://example.test';
const page='/book/post/snow/';
const catalog={base:new URL(origin+'/book/'),pages:new Map([
  [page,{path:page,title:'雪天',article:true}],
  ['/book/',{path:'/book/',title:'首页',article:false}]
])};
function temporary(t) {
  const dir=mkdtempSync(join(tmpdir(),'yg-visits-'));
  const store=openVisits(dir,catalog);
  t.after(()=>{store.close();rmSync(dir,{recursive:true,force:true})});
  return {store,dir};
}

test('同页同小时合并，按北京时间分日，过期分时记录清理后累计不变',t=>{
  const {store}=temporary(t);
  const midnight=Date.parse('2027-01-01T00:00:00+08:00');
  const old=midnight-31*86400000;
  store.record(page,old);
  store.record(page,midnight-2000);
  store.record(page,midnight);
  store.record(page,midnight+5000);
  store.record('/book/',midnight+6000);
  const r=store.report(midnight+7000);
  assert.equal(r.total,5);assert.equal(r.today,3);assert.equal(r.week,4);
  assert.equal(r.articles[0].views,4);assert.equal(r.articles[0].today,2);
  assert.equal(r.days.length,7);assert.equal(r.days[6].day,'2027-01-01');
  assert.equal(r.recent.length,3);assert.equal(r.recent[0].views,2);
  assert.throws(()=>store.record(page+'?search=private'));
  assert.equal(store.report(midnight+31*86400000).recent.length,0);
  assert.equal(store.report(midnight+31*86400000).total,5);
});

test('公开计数接口仅接受本站已知路径，支持并发和浏览器隐私开关',async t=>{
  const {store,dir}=temporary(t);
  const server=createServer(countRequest(catalog,store));
  server.listen(0,'127.0.0.1');await once(server,'listening');
  t.after(()=>{server.close();server.closeAllConnections()});
  const endpoint='http://127.0.0.1:'+server.address().port+'/api/views';
  const headers={Origin:origin,'Content-Type':'application/json'};
  const request=(body,extra={})=>fetch(endpoint,{method:'POST',headers:{...headers,...extra},body:JSON.stringify(body)});
  const preflight=await fetch(endpoint,{method:'OPTIONS',headers});
  assert.equal(preflight.status,204);assert.equal(preflight.headers.get('access-control-allow-origin'),origin);
  assert.equal((await request({path:page},{Origin:'https://elsewhere.test'})).status,403);
  assert.equal((await request({path:page,extra:'private'})).status,400);
  assert.equal((await request({path:page+'?query=private'})).status,400);
  assert.equal((await request({path:page},{DNT:'1'})).status,204);
  assert.equal((await request({path:page},{'Sec-GPC':'1'})).status,204);
  assert.equal((await request({path:'/unknown/'})).status,400);
  assert.equal((await fetch(endpoint,{headers})).status,405);
  assert.equal((await request({path:'x'.repeat(1300)})).status,413);
  assert.equal(store.report().total,0);
  const pool=await Promise.all(Array.from({length:24},()=>request({path:page}).then(r=>r.json())));
  assert.deepEqual(pool.map(r=>r.data.page_pv).sort((a,b)=>a-b),Array.from({length:24},(_,i)=>i+1));
  const next=await request({path:'/book/'}).then(r=>r.json());
  assert.deepEqual(next,{success:true,data:{page_pv:1,site_pv:25}});
  const another=openVisits(dir,catalog);
  try{assert.equal(another.report().total,25)}finally{another.close()}
});
