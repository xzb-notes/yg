// 该进程仅服务本机试用，不继承线上邮件、登录或数据库环境变量。
const { parentPort, workerData } = require('node:worker_threads');
const { createServer } = require('node:http');
const { randomUUID } = require('node:crypto');
const { directory, origin, secret } = workerData;
Object.assign(process.env, {
  SQLITE_PATH:directory, JWT_TOKEN:randomUUID(), SITE_URL:origin+'/', SITE_NAME:'yG · 历程（本机）',
  IPQPS:'0', DISABLE_USERAGENT:'true', DISABLE_REGION:'true',
  DISABLE_AUTHOR_NOTIFY:'true', COMMENT_AUDIT:'true', AKISMET_KEY:'false',
  OAUTH_URL:'data:application/json,{"services":[]}', MARKDOWN_TEX:'false', MARKDOWN_HIGHLIGHT:'false'
});
const app = require('@waline/vercel')({oauthUrl:process.env.OAUTH_URL});
const server = createServer(async (req,res)=>{
  if(req.headers['x-yg-local']!==secret||!['GET','POST'].includes(req.method)||
     req.url.split('?')[0]!=='/api/comment')return res.writeHead(404).end();
  delete req.headers['x-yg-local'];
  try { await app(req,res) }
  catch { if(!res.headersSent)res.writeHead(500);res.end() }
});
server.listen(0,'127.0.0.1',()=>parentPort.postMessage({port:server.address().port}));
