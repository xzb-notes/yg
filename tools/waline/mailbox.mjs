// 仅供本机审核体验。管理读写固定在 .yg-local/trial，不能接管线上 Waline。
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { Worker } from 'node:worker_threads';
import { once } from 'node:events';
import * as sqlite from 'node:sqlite';
import { dashboard, escape } from '../dashboard.mjs';

async function readBody(req,limit) {
  const parts=[];
  let size=0;
  for await (const part of req) {
    size+=part.length;
    if(size>limit)throw new Error('内容太长');
    parts.push(part);
  }
  return Buffer.concat(parts).toString('utf8');
}

export async function openMailbox(directory,catalog) {
  const origin=catalog.base.origin;
  if(!/^http:\/\/127\.0\.0\.1:\d+$/.test(origin))throw new Error('本机试用需要回环地址。');
  const Database=sqlite.Database ?? sqlite.DatabaseSync;
  const db=new Database(join(directory,'waline.sqlite'));
  db.exec(readFileSync(new URL('./schema.sql',import.meta.url),'utf8'));
  const secret=randomUUID(), formKey=randomUUID();
  const worker=new Worker(new URL('./worker.cjs',import.meta.url),{
    env:{PATH:process.env.PATH||'',HOME:directory,TZ:'Asia/Shanghai',TMPDIR:directory},
    workerData:{origin,directory,secret},stdout:true,stderr:true,
  });
  // 避免把第三方组件的 SQL 日志和留言正文写入终端。
  worker.stdout.resume();
  worker.stderr.resume();
  const [{port}]=await once(worker,'message');
  const endpoint='http://127.0.0.1:'+port;
  let ready=true;
  worker.on('error',()=>{ready=false;console.error('本机留言服务已停止，请重新启动。')});
  const allowed = path=>path==='/guestbook/'||catalog.pages.get(path)?.article;
  const parent=db.prepare("SELECT id,rid,status,url FROM wl_Comment WHERE id=?");
  const rows=db.prepare(`SELECT c.id,c.nick,c.comment,c.url,c.status,c.pid,c.rid,p.status AS parentStatus,p.nick AS parentName
      FROM wl_Comment c LEFT JOIN wl_Comment p ON c.pid=p.id
      WHERE c.status IN ('waiting','approved') ORDER BY c.id DESC`);
  const approve=db.prepare("UPDATE wl_Comment SET status='approved' WHERE id=? AND status='waiting'");
  const withdraw=db.prepare(`WITH RECURSIVE family(id) AS (
      SELECT id FROM wl_Comment WHERE id=? UNION SELECT c.id FROM wl_Comment c JOIN family ON c.pid=family.id
    ) UPDATE wl_Comment SET status='waiting' WHERE id IN (SELECT id FROM family) AND status='approved'`);

  async function reader(req,res) {
    const fail=code=>res.writeHead(code,{'Cache-Control':'no-store'}).end();
    if(!ready)return fail(503);
    const url=new URL(req.url,origin);
    if(url.pathname!=='/api/comment'||!['GET','POST'].includes(req.method))return fail(404);
    if(req.headers['sec-fetch-site']==='cross-site')return fail(403);
    const options={method:req.method,headers:{'x-yg-local':secret},signal:AbortSignal.timeout(11500)};
    if(req.method==='GET'){
      const q=url.searchParams;
      if(q.get('type')==='recent') {
        url.search='?lang=zh-CN&type=recent&count=50';
      } else {
        if(q.has('type')||!allowed(q.get('path')))return fail(400);
        for (const key of q.keys())if(!['lang','path','page','pageSize','sortBy','ids'].includes(key))return fail(400);
      }
    } else {
      if (req.headers.origin!==origin && req.headers['sec-fetch-site']!=='same-origin')return fail(403);
      if (req.headers['content-type']?.split(';')[0]!=='application/json')return fail(415);
      let input;
      try { input=JSON.parse(await readBody(req,8192)); } catch {return fail(400)}
      if(!input||!allowed(input.url)||typeof input.nick!=='string'||typeof input.comment!=='string')return fail(400);
      const message={url:input.url,nick:input.nick.trim(),comment:input.comment.trim()};
      if(!message.nick||!message.comment||message.nick.length>32||message.comment.length>1000)return fail(400);
      if(input.pid||input.rid) {
        const pid=Number(input.pid);
        if(!Number.isSafeInteger(pid))return fail(400);
        const target=parent.get(pid);
        if(!target||target.url!==message.url||target.status!=='approved')return fail(400);
        message.pid=pid;message.rid=target.rid||pid;
      }
      url.search='?lang=zh-CN';
      options.headers['Content-Type']='application/json';
      options.body=JSON.stringify(message);
    }
    try {
      const response=await fetch(endpoint+url.pathname+url.search,options);
      const result=await response.json();
      // 留言接口只发送页面显示所需数据，头像在读者端使用昵称首字。
      const fields=new Set(['errno','errmsg','data','totalPages','page','pageSize','count','objectId','nick','comment','url','children','pid','rid','reply_user','type','time','status','insertedAt','sticky','createdAt']);
      const safe=JSON.stringify(result,(key,value)=>!key||/^\d+$/.test(key)||fields.has(key)?value:undefined);
      return res.writeHead(response.status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'}).end(safe);
    } catch {return fail(503)}
  }

  function render(status) {
    const all=rows.all();
    const waiting=all.filter(row=>row.status==='waiting');
    const visible=all.filter(row=>row.status==='approved');
    const card=row=>{
      const blocked=!!row.pid && row.parentStatus!=='approved';
      const waiting=row.status==='waiting';
      const ref=catalog.pages.get(row.url);
      const url=ref?new URL(row.url+'#letters',origin):catalog.base;
      const label=row.parentName?'　回复 '+escape(row.parentName):'';
      return `<article class="letter" data-entry="${row.id}">
        <h3>${escape(row.nick)}<small>${label}</small></h3>
        <p><a target="_blank" rel="noreferrer" href="${escape(url.href)}">${escape(ref?.title||'留言簿')} ↗</a></p>
        <blockquote>${escape(row.comment)}</blockquote>
        ${blocked ? '<p>先通过上一级留言，才能公开这条回复。</p>' :
          `<form method="post" action="/letters/">
            <input type="hidden" name="key" value="${formKey}">
            <input type="hidden" name="id" value="${row.id}">
            <button class="${waiting?'approve':'secondary withdraw'}" name="action" value="${waiting?'show':'hide'}">${waiting?'通过审核':'收回到待审核'}</button>
          </form>`}
      </article>`;
    };
    const message=status==='show'?'已通过。刷新原来的页面即可看到。':status==='hide'?'已收回。这条留言及其回复已移回待审核。':'';
    const body=`<div class="titlebar"><div><h1>留言审核</h1><p>只处理本机的试写。通过后在本机可见，收回会一并隐藏回复。</p></div>
      <a class="button" href="/letters/">刷新来信　↻</a></div>
      ${message?'<p role="status">'+message+'</p>':''}
      <div class="grid"><section class="pending"><div class="heading"><h2>待审核</h2><span>${waiting.length} 条</span></div>
        ${waiting.map(card).join('')||'<p class="empty">还没有待审核的留言。</p>'}</section>
        <section class="published"><div class="heading"><h2>已通过</h2><span>${visible.length} 条</span></div>
        ${visible.map(card).join('')||'<p class="empty">通过后会出现在这里。</p>'}</section></div>`;
    return dashboard({title:'留言审核',body,base:catalog.base,local:true,letters:true,tab:'letters',
      footer:'本机练习使用独立的 Waline 数据库，与线上留言分开。关掉服务后，试写仍保存在本机。请勿提交敏感信息。'});
  }
  async function owner(req,res) {
    if(req.method==='GET'){
      const status=new URL(req.url,origin).searchParams.get('done');
      return res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'}).end(render(status));
    }
    if(req.method!=='POST')return res.writeHead(405).end();
    let form;
    try {form=new URLSearchParams(await readBody(req,768))} catch {return res.writeHead(400).end()}
    if(form.get('key')!==formKey)return res.writeHead(403).end('请刷新后重试。');
    const id=Number(form.get('id')), action=form.get('action');
    if(!Number.isSafeInteger(id))return res.writeHead(400).end();
    const row=parent.get(id);
    if(!row)return res.writeHead(404).end();
    if(action==='show'){
      const current=rows.all().find(item=>item.id===id);
      if(!current || (current.pid && current.parentStatus!=='approved'))return res.writeHead(409).end();
      approve.run(id);
    } else if(action==='hide')withdraw.run(id);
    else return res.writeHead(400).end();
    return res.writeHead(303,{Location:'/letters/?done='+action}).end();
  }
  return {reader, owner, close(){db.close();return worker.terminate()}};
}
