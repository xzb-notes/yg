import { readdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join, relative, sep } from 'node:path';

const destination = 'private-preview';
async function convert(folder = '') {
  for (const item of await readdir(join(destination, folder), { withFileTypes: true })) {
    const name = join(folder, item.name);
    const target = join(destination, name);
    if (item.isDirectory()) {
      await convert(name);
    } else if (name.endsWith('.html')) {
      const html = await readFile(target, 'utf8');
      const local = (url) => {
        const [, part, suffix] = url.match(/^([^?#]*)(.*)$/);
        const file = join(destination, part.slice(1), part.endsWith('/') ? 'index.html' : '');
        return relative(dirname(target), file).split(sep).join('/') + suffix;
      };
      const converted = html
        .replace(/\b(href|src)="(\/(?!\/)[^"]*)"/g, (_, attr, url) => attr + '="' + local(url) + '"')
        .replace(/\bsrcset="([^"]+)"/g, (_, set) => 'srcset="' +
          set.replace(/(^|,\s*)(\/(?!\/)[^,\s]+)/g, (_, gap, url) => gap + local(url)) + '"')
        .replace(/"url":"(\/(?!\/)[^"]*)"/g, (_, url) => '"url":"' + local(url) + '"');
      await writeFile(target, converted);

    }
  }
}
await convert();
