import { createServer } from 'node:http';
import { once } from 'node:events';
import { spawnSync } from 'node:child_process';
import { createReadStream, existsSync, mkdirSync, statSync, readFileSync, writeFileSync } from 'node:fs';
import { extname, join, resolve, sep } from 'node:path';
import { countRequest, openVisits, siteCatalog } from './visits.mjs';
import { renderReport } from './dashboard.mjs';

const mode=process.argv[2];
if (!['local','report','public'].includes(mode)) throw new Error('请用 npm run local / stats:report / stats:serve 启动');
const local=mode==='local';
const desktop=local && process.env.YG_MAC_PREVIEW==='1';
const home=resolve('.yg-local');
const data=local ? join(home,'trial') : resolve(process.env.YG_DATA_DIR || join(home,'production'));
const directory=local ? join(home,'preview') : resolve('dist');
for (const root of ['public','dist','private-preview','src','.github']) {
  if (data===resolve(root)||data.startsWith(resolve(root)+sep)) throw new Error('请把数据保存在网站和源码之外。');
}
mkdirSync(data,{recursive:true,mode:0o700});
const host='127.0.0.1';
const servers=[];
const mime={'.html':'text/html; charset=utf-8','.png':'image/png','.webp':'image/webp','.avif':'image/avif',
  '.jpg':'image/jpeg','.woff2':'font/woff2','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8',
  '.xml':'application/xml; charset=utf-8','.txt':'text/plain; charset=utf-8'};
async function bind(request,port){
  const server=createServer(async (req,res)=>{
    res.setHeader('X-Content-Type-Options','nosniff');
    const address=host+':'+server.address().port;
    if (local && req.headers.host!==address) {res.writeHead(403).end();return}
    try { await request(req,res,'http://'+address); }
    catch { if(!res.headersSent)res.writeHead(500);res.end(); }
  });
  server.listen(Number(port),host);
  await once(server,'listening');
  servers.push(server);
  return 'http://'+host+':'+server.address().port;
}
function files(req,res) {
  if (!['GET','HEAD'].includes(req.method))return res.writeHead(405).end();
  let request;
  try {request=decodeURIComponent(new URL(req.url,'http://localhost').pathname)}catch{return res.writeHead(400).end()}
  const file=resolve(directory,'.'+request,request.endsWith('/')?'index.html':'');
  const type=mime[extname(file)];
  if(!file.startsWith(directory+sep)||!type||!existsSync(file)||!statSync(file).isFile())return res.writeHead(404).end();
  res.setHeader('Cache-Control','no-store');
  res.writeHead(200,{'Content-Type':type});
  if(req.method==='HEAD') return res.end();
  createReadStream(file).on('error',()=>res.destroy()).pipe(res);
}
let views;
let origin;
const letters=local && process.argv.includes('--letters');
let mailbox;
if (letters && !existsSync('tools/waline/node_modules/@waline/vercel/package.json')) {
  console.log('首次启用本机留言，正在安装独立的 Waline 组件…');
  const setup=spawnSync(process.execPath,[process.env.npm_execpath,'ci','--prefix','tools/waline','--no-audit','--no-fund','--ignore-scripts'],{stdio:'inherit'});
  if(setup.status!==0) {
    console.error('可选组件未装好。请检查 npm 网络，或运行 npm run local 仅体验阅读和统计。');
    process.exit(1);
  }
}
if (local) {
  const portNote=join(data,'last-port.txt');
  // 记住本机读者端口，重开时浏览器仍能找到收藏和阅读位置。站长端每次独立分配。
  let last=0;
  if (desktop && existsSync(portNote)) {
    const number=Number(readFileSync(portNote,'utf8'));
    if (Number.isSafeInteger(number) && number>=1024 && number<=65535) last=number;
  }
  const serveReader=async (req,res)=>{
    if(!views)return res.writeHead(503).end();
    if(req.url==='/api/views')return views(req,res);
    if(mailbox && req.url.split('?')[0]==='/api/comment')return mailbox.reader(req,res);
    return files(req,res);
  };
  try {
    origin=await bind(serveReader,desktop ? last : process.env.YG_LOCAL_PORT||0);
  } catch (error) {
    if (!desktop || !last || error.code!=='EADDRINUSE') throw error;
    console.log('上次的端口正在使用，已为本次试用另选地址。收藏和进度会暂时分开。');
    origin=await bind(serveReader,0);
  }
  if (desktop && !last) writeFileSync(portNote,new URL(origin).port,{mode:0o600});
  const compile=spawnSync(process.execPath,[process.env.npm_execpath,'run','build','--','--outDir','.yg-local/preview'],{
    env:{...process.env,BLOG_SITE:origin,BLOG_BASE:'/',GITHUB_REPOSITORY:'',YG_LOCAL_MODE:'1',
      YG_VIEWS:'on',YG_STATS_URL:origin,YG_WALINE_SERVER_URL:letters?origin:'',ASTRO_TELEMETRY_DISABLED:'1'},
    encoding:'utf8',maxBuffer:2048*1024
  });
  if(compile.status!==0){console.error(compile.stderr||compile.stdout||compile.error);process.exit(1)}
}
const catalog=siteCatalog(directory);
if (letters) {
  const {openMailbox}=await import('./waline/mailbox.mjs');
  mailbox=await openMailbox(data,catalog);
}
const store=openVisits(data,catalog);
views=countRequest(catalog,store);
const makeReport=()=>renderReport({base:catalog.base,report:store.report(),local,letters});
if (mode==='report'){
  const path=join(data,'来访记录.html');
  writeFileSync(path,makeReport(),{mode:0o600});
  console.log('本机报告已更新　'+path);
  store.close();
} else {
  if (local) {
    const owner=await bind(async (req,res,ownerOrigin)=>{
      res.setHeader('Cache-Control','no-store');
      res.setHeader('Content-Security-Policy',"default-src 'none'; img-src data:; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
      res.setHeader('Referrer-Policy','same-origin');
      if(req.headers.origin && req.headers.origin!==ownerOrigin)return res.writeHead(403).end();
      if(mailbox && req.url.split('?')[0]==='/letters/')return mailbox.owner(req,res);
      if(req.url!=='/'||req.method!=='GET')return res.writeHead(404).end();
      res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'}).end(makeReport());
    },process.env.YG_OWNER_PORT||0);
    console.log('本机网站　'+origin+'/');
    console.log('站长页面　'+owner+'/');
    if (letters) console.log('留言审核已开启。请在站长页面点击「留言审核」。');
    console.log('这里只记录本机测试访问。双击预览和线上数据不会混入。');
    if (desktop && process.platform==='darwin' && process.env.YG_SKIP_OPEN!=='1') {
      const opened=spawnSync('/usr/bin/open',[owner+'/',origin+'/'],{timeout:10000});
      if (opened.status!==0) console.log('未能自动打开浏览器。请把上面两个地址分别复制到浏览器。');
    }
  } else {
    const address=await bind(views,process.env.PORT||8787);
    console.log('统计接口　'+address+'/api/views');
    console.log('对应站点　'+catalog.base.href);
  }
  console.log('按 Control + C 停止。');
  async function stop(){
    for (const server of servers){server.close();server.closeAllConnections()}
    store.close();
    await mailbox?.close();
    process.exit(0);
  }
  process.once('SIGINT',stop);
  process.once('SIGTERM',stop);
}
