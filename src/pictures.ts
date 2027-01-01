import { existsSync, readFileSync } from 'node:fs';
import { link } from './blog';

const manifest = '.astro/yg-widths.json';
type ImageSizes = {webp:number[]; avif:number[]; width:number; height:number};
const widths: Record<string, ImageSizes> = existsSync(manifest)
  ? JSON.parse(readFileSync(manifest, 'utf8')) : {};

// 封面的 sizes 需计入竖屏下 object-fit:cover 裁掉的两侧，避免放大模糊。
const layouts = {
  gallery: '(max-width: 580px) 90vw, (max-width: 900px) 45vw, (max-width: 1300px) 30vw, 368px',
  post: '(max-width: 780px) 90vw, 710px',
  banner: '(max-width: 850px) 91vw, 760px',
  wide: '(max-width: 1300px) 91vw, 1152px',
  topic: '(min-width: 960px) 400px, (max-width: 790px) 90vw, 720px',
  front: '(max-width: 720px) max(600px, 148vw), max(710px, 100vw)',
  winter: '(max-width: 720px) max(900px, 222vw), max(1065px, 100vw)',
};

export function picture(file: string, layout: keyof typeof layouts | 'stamp' | 'mini') {
  const available = widths[file]?.webp;
  if (!available?.length) return { src: link(file) };
  const url = (width: number) => width === available.at(-1)
    ? link(file) : link('yg-thumbs/' + file.replace(/\.webp$/, '-' + width + '.webp'));
  if (layout === 'stamp' || layout === 'mini') {
    const small = available[0];
    const large = available[1];
    return {src: url(small), ...(layout === 'mini' && large && {srcset: url(small) + ' 2x, ' + url(large) + ' 3x'})};
  }
  return {
    src: link(file),
    srcset: available.map(size => url(size) + ' ' + size + 'w').join(', '),
    sizes: layouts[layout],
  };
}

// 列表封面在桌面通常约 360px 宽；高密度屏也可选用 1080px 缩略图。
export function gallerySource(file: string) {
  const sizes = widths[file]?.avif;
  if (!sizes?.length) return null;
  return {
    type:'image/avif',
    srcset:sizes.map(size => link('yg-thumbs/' + file.replace(/\.webp$/, '-' + size + '.avif')) + ' ' + size + 'w').join(', '),
    sizes: layouts.gallery,
  };
}
