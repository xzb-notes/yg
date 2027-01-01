import {readFileSync} from 'node:fs';

const mark = 'data:image/png;base64,'+readFileSync('public/yg.png').toString('base64');
export const escape = s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const n = value => value.toLocaleString('zh-CN');
const style = `
:root{color-scheme:light;--base:#faf7f0;--panel:#fffdf8;--ink:#312e28;--muted:#696357;--line:#ded5c6;--accent:#9d3927;--wash:#f2e5da;--serif:"Songti SC","STSong","Noto Serif CJK SC",serif}
@media(prefers-color-scheme:dark){:root{color-scheme:dark;--base:#1b1e20;--panel:#212527;--ink:#ece6de;--muted:#bfb8aa;--line:#414346;--accent:#f1957d;--wash:#45312e}}
*{box-sizing:border-box}
body{margin:0;background:var(--base);color:var(--ink);font:15px/1.7 -apple-system,"PingFang SC","Microsoft YaHei",sans-serif}
main{width:min(91%,1060px);margin:0 auto;padding:22px 0 42px}
header,nav,.heading,.brand,.titlebar,.actions{display:flex;align-items:center;justify-content:space-between;gap:14px}
header{padding-bottom:15px;border-bottom:1px solid var(--line)}
.brand{font:600 23px/1.3 var(--serif);letter-spacing:.08em}
.brand img{width:38px;height:38px;border-radius:9px}
h1,h2,h3,p{margin:0}
h1{font:600 clamp(31px,4.5vw,46px)/1.45 var(--serif);letter-spacing:.08em}
h2{font:600 22px/1.5 var(--serif);letter-spacing:.06em}
h3{font:600 18px/1.5 var(--serif)}
a,button{color:var(--accent);text-decoration:underline;text-underline-offset:5px;cursor:pointer;font:inherit}
a:focus-visible,button:focus-visible,summary:focus-visible{outline:2px solid var(--accent);outline-offset:3px}
nav, .actions {flex-wrap:wrap;justify-content:flex-start}
nav a{display:inline-flex;align-items:center;min-height:44px;text-decoration:none}
nav [aria-current]{box-shadow:inset 0 -2px var(--accent)}
header small,.heading span,.column-name,p,footer,small,.quiet,.clock{color:var(--muted)}
p,footer,.quiet{font-size:14px;line-height:1.8}
.titlebar{margin:32px 0 22px;flex-wrap:wrap}
.titlebar h1{margin-bottom:6px}
.button,button{font-size:14px;display:inline-flex;min-height:44px;align-items:center;justify-content:center;gap:10px;border-radius:6px;background:var(--accent);color:var(--base);text-decoration:none;padding:7px 16px;border:none}
button.secondary{background:transparent;color:var(--muted);border:1px solid var(--line)}
.metrics{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));border:1px solid var(--line);border-radius:10px;background:var(--panel);padding:24px 0;margin-bottom:24px}
.metric{padding-left:clamp(14px,4vw,38px);border-left:1px solid var(--line);color:var(--muted)}
.metric:first-child{border:none}
.metric b{display:block;font:400 clamp(26px,5vw,45px)/1.35 Georgia,serif;letter-spacing:.01em;color:var(--ink);font-variant-numeric:lining-nums;overflow-wrap:anywhere}
.metric:first-child b{color:var(--accent)}
.trend{display:flex;gap:6px;min-height:140px;align-items:flex-end;padding:16px 0 0}
.trend div{text-align:center;flex:1;min-width:0}
.trend em{display:block;font:normal 15px/1.6 Georgia,serif;font-variant-numeric:lining-nums}
.trend i{width:clamp(18px,5vw,62px);display:block;margin:3px auto 10px;border-radius:4px 4px 0 0;background:color-mix(in srgb,var(--accent) 72%,var(--panel))}
.trend div:last-child i{background:var(--accent)}
.trend span{font-variant-numeric:tabular-nums;color:var(--muted);font-size:13px}
.grid{display:grid;grid-template-columns:minmax(0,1.2fr) minmax(0,1fr);gap:48px;margin:36px 0}
.heading{align-items:baseline;margin:0 0 13px}
.heading span{font-size:13px;letter-spacing:.02em}
table{border-collapse:collapse;width:100%;table-layout:fixed;font-variant-numeric:tabular-nums}
th,td{padding:11px 3px;border-bottom:1px solid var(--line);text-align:right;overflow-wrap:anywhere}
td{font-size:15px}
th{font-size:13px;color:var(--muted);font-weight:500}
td:first-child,th:first-child{text-align:left;width:50%}
td:first-child{font:500 17px/1.7 var(--serif)}
td a{color:var(--ink);text-decoration:none}
td a:hover{text-decoration:underline;color:var(--accent)}
.records :is(td,th):first-child{width:32%}
.records td:first-child{font:13px/1.5 -apple-system,sans-serif;color:var(--muted)}
.records :is(td,th):nth-child(2){width:53%;text-align:left}
.records td:nth-child(2){font:500 16px/1.5 var(--serif)}
details summary{cursor:pointer;font-size:14px;min-height:44px;padding:12px 0;color:var(--accent)}
footer{border-top:1px solid var(--line);margin-top:36px;padding-top:20px}
.empty{border-block:1px solid var(--line);padding:28px 0}
.empty strong{display:block;margin-bottom:8px;font:600 18px/1.4 var(--serif)}
.letter{border-top:1px solid var(--line);padding:20px 0}
.letter blockquote{margin:12px 0 16px;white-space:pre-wrap;overflow-wrap:anywhere;font:18px/1.8 var(--serif)}
.letter h3{overflow-wrap:anywhere}
.actions form{margin:0}.actions{gap:12px}
@media(max-width:790px){.grid{grid-template-columns:minmax(0,1fr);gap:34px}.brand{font-size:21px;gap:7px}.brand img{width:33px;height:33px}nav{gap:10px;font-size:14px}}
@media(max-width:520px){main{padding-top:13px}.titlebar{margin:23px 0 17px;gap:10px}.titlebar p,footer{font-size:13px}.metric{padding-left:11px;font-size:13px}.metrics{padding:17px 0}.heading{gap:6px}.heading span{font-size:12px}h2{font-size:20px}td:first-child{font-size:16px}.trend span{font-size:12px}.records td:first-child{font-size:12px}.trend{gap:2px}.grid{margin-top:25px}header{flex-wrap:wrap;gap:4px 12px}.clock{white-space:nowrap}.button,button{padding-inline:13px}}
@media print{.actions,nav,.button,.letters-toggle{display:none}.grid{display:block}.heading{margin-top:2em}tr{break-inside:avoid}body{background:white;color:black}}
`;

export function dashboard({title,body,base,local=false,letters=false,tab='stats',footer=''}) {
  const nav=local ? `<nav aria-label="本机管理"><a href="/" ${tab==='stats'?'aria-current="page"':''}>浏览统计</a>
    ${letters?`<a href="/letters/" ${tab==='letters'?'aria-current="page"':''}>留言审核</a>`:''}
    <a href="${escape(base.href)}" target="_blank" rel="noreferrer">打开网站 ↗</a></nav>` : '<small>站长报告 · 本机文件</small>';
  return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow">
    <meta name="referrer" content="same-origin"><title>${escape(title)} · yG 历程</title>
    <link rel="icon" href="${mark}"><style>${style}</style></head>
    <body><main><header><span class="brand"><img src="${mark}" alt="yG">历程</span>${nav}</header>
    ${body}<footer>${footer}</footer></main></body></html>`;
}

export function renderReport({base,report,local=false,letters=false}) {
  const {total,days,today,week,articles,recent}=report;
  const current=new Date().toLocaleString('zh-CN',{timeZone:'Asia/Shanghai',hour12:false});
  const max=Math.max(1,...days.map(d=>d.views));
  const trend=days.map(({day,views},i)=>`<div><em>${n(views)}</em><i style="height:${views?Math.max(3,Math.round(82*views/max)):0}px"></i><span>${i===6?'今天':day.slice(5).replace('-','/')}</span></div>`).join('');
  const items=articles.map(a=>`<tr><td><a href="${escape(new URL(a.path,base).href)}" rel="noreferrer" target="_blank">${escape(a.title)}</a></td><td>${n(a.today)}</td><td>${n(a.week)}</td><td>${n(a.views)}</td></tr>`).join('');
  const history=entries=>`<table class="records" aria-label="最近访问时段"><thead><tr><th>时段</th><th>页面</th><th>次数</th></tr></thead><tbody>${entries.map(e=>`<tr><td>${e.day===days[6].day?'今天':e.day.slice(5).replace('-','/')} <span class="clock">${e.slot}</span></td><td>${escape(e.title)}</td><td>${n(e.views)}</td></tr>`).join('')}</tbody></table>`;
  const records=recent.length ? history(recent.slice(0,12)) + (recent.length>12 ? `<details><summary>查看其余 ${recent.length-12} 条时段记录</summary>${history(recent.slice(12))}</details>` : '')
    : '<div class="empty"><strong>还没有浏览记录</strong><p>打开网站，读一篇文章，再刷新这里看看。</p></div>';
  const body=`<div class="titlebar"><div><h1>来访记录</h1><p>${local?'本机试用 · ':'站点　'+escape(base.href)+'　'}每打开一次页面计一次。</p></div>
    ${local?'<a class="button" href="/">刷新统计　↻</a>':''}</div>
    <div class="metrics"><div class="metric">今日浏览<b>${n(today)}</b></div><div class="metric">近七天<b>${n(week)}</b></div><div class="metric">累计浏览<b>${n(total)}</b></div></div>
    <section><div class="heading"><h2>近七天</h2><span>全站 · 次</span></div><div class="trend">${trend}</div></section>
    <div class="grid"><section><div class="heading"><h2>文章浏览</h2><span>共 ${articles.length} 篇</span></div>
    <table><thead><tr><th>文章</th><th>今日</th><th>七天</th><th>累计</th></tr></thead><tbody>${items}</tbody></table></section>
    <section><div class="heading"><h2>最近来访</h2><span>按小时合并</span></div>${records}</section></div>`;
  const footer=`更新于 ${current}（北京时间）。${local?'本机数据与正式网站分开。':''}每条记录表示该小时内同一页面的浏览总数。统计库保留最近 30 天的分时记录和累计次数，无法区分访客身份。停用统计的访问不会计入。请勿上传此报告或数据目录。`;
  return dashboard({title:'来访记录',body,base,local,letters,footer});
}
