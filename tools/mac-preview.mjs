// 由版本目录的 .command 手动打开。所有依赖和试用数据只写入个人资料库。
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync, mkdtempSync, renameSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { homedir } from 'node:os';
import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import * as sqlite from 'node:sqlite';

const [name, expected, version] = process.argv.slice(2);
function fail(message) {
  console.error(message);
  console.error('仍可双击「本地预览/index.html」直接阅读。');
  process.exit(1);
}
if (process.platform !== 'darwin' || !process.versions.node.startsWith('26.')) {
  fail('本机审核体验使用 macOS 与 Node.js 26。');
}
if (!name || !/^[a-f0-9]{64}$/.test(expected) || !/^V[0-9]{2,3}$/.test(version)) {
  fail('请用版本目录中的「启动本机体验.command」打开。');
}
process.umask(0o077);
const archive = resolve(name);
if (!existsSync(archive) || createHash('sha256').update(readFileSync(archive)).digest('hex') !== expected) {
  fail('当前 ZIP 与启动文件对应的原包不同。保留了已有文件，请核对版本。');
}
const base=resolve(process.env.YG_TRIAL_HOME || join(homedir(),'Library','Application Support','yG-历程'),version);
mkdirSync(base,{recursive:true,mode:0o700});
// SQLite 随进程退出自动释放锁，非正常关闭也不会把试用目录永久锁住。
const Database=sqlite.Database ?? sqlite.DatabaseSync;
const lock=new Database(join(base,'session.sqlite'));
try { lock.exec('PRAGMA busy_timeout=0; BEGIN IMMEDIATE'); }
catch (error) {
  if (error.errcode !== 5 && !/locked|busy/i.test(error.message)) throw error;
  console.log('本机体验已在启动或运行。请回到先前的终端窗口查看地址。');
  process.exit(0);
}
console.log('yG · 历程　'+version+'　仅在本机试用');
const app=join(base,'app');
const marker=join(app,'.yg-archive');
if (!existsSync(app)) {
  const stage=mkdtempSync(join(base,'准备中-'));
  const unzip=spawnSync('/usr/bin/unzip',['-qq',archive,'-d',stage]);
  if (unzip.status!==0 || !existsSync(join(stage,'package-lock.json'))) fail('未能解压源码，请检查文件和磁盘空间。');
  writeFileSync(join(stage,'.yg-archive'),expected,{mode:0o600});
  renameSync(stage,app);
} else if (!existsSync(marker) || readFileSync(marker,'utf8')!==expected) {
  fail('该版本已有另一份本机数据，已保留原样。请先备份 '+base+'，再将它移到别处。');
}
const env={...process.env,YG_MAC_PREVIEW:'1',ASTRO_TELEMETRY_DISABLED:'1',NO_UPDATE_NOTIFIER:'1'};
const install=(path,label) => {
  const directory=join(app,path);
  const flag=join(directory,'node_modules','.yg-ready');
  if (existsSync(flag) && readFileSync(flag,'utf8')===expected) return;
  console.log('正在准备'+label+'。优先使用本地缓存，缺少时通过 npm 下载，请稍候。');
  const run=spawnSync('npm',['ci','--ignore-scripts','--no-fund','--no-audit','--prefer-offline','--fetch-retries=1','--fetch-timeout=35000'],{
    cwd:directory,env,encoding:'utf8',timeout:240000,maxBuffer:8*1024*1024
  });
  if (run.status!==0) return false;
  writeFileSync(flag,expected);
  return true;
};
if (install('','网站')===false) fail('网站组件尚未装好，请检查 npm 网络连接后重开。');
const letters=install('tools/waline','留言审核')!==false;
if (!letters) console.log('本次未装好留言审核组件，先开放网站和本机浏览统计。下次启动会重试。');
console.log('试用数据保存在 '+join(app,'.yg-local','trial'));
console.log('正在生成网页。请保留本窗口，结束请按 Control + C。');
const proc=spawn('npm',['run','--silent',letters?'local:letters':'local'],{
  cwd:app,env,stdio:'inherit',detached:true
});
let stopping=false;
function stop() {
  if (stopping) return;
  stopping=true;
  try { process.kill(-proc.pid,'SIGTERM'); } catch {}
}
for(const signal of ['SIGINT','SIGTERM','SIGHUP']) process.on(signal,stop);
const [code]=await once(proc,'exit');
lock.close();
if (!stopping && code!==0) fail('本机体验未能启动，请查看上方的提示。试写和统计已保留。');
console.log('已停止本机体验。');
