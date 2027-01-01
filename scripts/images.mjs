// 构建时生成，原始图和文章不会被改写。只清理上一次明确记录的生成文件。
import sharp from 'sharp';
import { mkdir, readdir, readFile, writeFile, stat, rename, unlink } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { createHash } from 'node:crypto';

const target = 'public/yg-thumbs';
const cache = '.astro/yg-images.json';
const previous = await readFile(cache, 'utf8').then(JSON.parse).catch(() => ({}));
const current = {};
const manifest = {};
const queue = [];
const groups = [
  { folder:'', names:['winter.webp','spring.webp','summer.webp','autumn.webp'], widths:[200,360,800,1200,1440,1800] },
  { folder:'post-images', names:await readdir('public/post-images'), widths:[160,240,480,720,800,1080,1200] },
];

async function prepare(file) {
  const source = join('public', file);
  const hash = createHash('sha256').update(await readFile(source)).digest('hex');
  const {width, height} = await sharp(source).metadata();
  if (!width || !height) throw new Error('无法读取图片尺寸 ' + file);
  function generate(size, format, options) {
    const name = file.replace(/\.[^.]+$/, '-' + size + '.' + format);
    const fingerprint = hash + ':' + JSON.stringify(options) + ':' + sharp.versions.sharp;
    current[name] = fingerprint;
    queue.push(async () => {
      const output = join(target,name);
      if (previous[name] === fingerprint && (await stat(output).catch(() => null))?.size) return;
      await mkdir(dirname(output),{recursive:true});
      const temp = output + '.tmp';
      await sharp(source).resize({width:size,withoutEnlargement:true}).toFormat(format, options).toFile(temp);
      await rename(temp, output);
    });
  }
  return {width, height, generate};
}
for (const {folder, names, widths} of groups) {
  for (const name of names.sort()) {
    if (!/^[\w-]+\.webp$/.test(name)) continue;
    const file = folder ? folder + '/' + name : name;
    const {width, height, generate} = await prepare(file);
    const webp = widths.filter(size => size < width);
    for (const size of webp) generate(size,'webp',{quality:size > 1200 ? 86 : 82, effort:5});
    const avif = folder ? [480,720,1080].filter(size => size < width) : [];
    // 列表的 AVIF 只用在小图；进入正文仍使用大尺寸 WebP。
    for (const size of avif) generate(size,'avif',{quality:61,effort:4});
    manifest[file] = {webp:[...webp,width], avif, width, height};
  }
}
const logo = await prepare('yg.png');
for (const size of [48,96]) logo.generate(size,'png',{compressionLevel:9});
await Promise.all([0,1].map(async () => {
  while (queue.length) await queue.shift()();
}));
for (const file of Object.keys(previous)) {
  if (!Object.hasOwn(current,file) && /^(?:post-images\/)?[\w-]+-\d+\.(webp|avif|png)$/.test(file)) {
    await unlink(join(target,file)).catch(error => {if(error.code !== 'ENOENT')throw error});
  }
}
await mkdir('.astro',{recursive:true});
await writeFile(cache, JSON.stringify(current));
await writeFile('.astro/yg-widths.json', JSON.stringify(manifest));
