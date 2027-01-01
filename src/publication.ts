import {categories, link, categoryLink, postLink, getPosts} from './blog';

export const siteName = 'yG·历程';
export const siteSummary = 'yG 的个人文集。在人间、故人和向内三个主题里，写下路上见到的四季、遇见的人和想说的话。';
export const staticPages = [
  { id:'home', path:link(), title:'历程', topic:'文集', art:'winter.webp', summary:siteSummary },
  { id:'topics', path:link('category/'), title:'主题', topic:'文集', art:'spring.webp', summary:'从人间、故人、向内三个主题，走进 yG 的四季文集。' },
  { id:'archive', path:link('archive/'), title:'归档', topic:'文集', art:'autumn.webp', summary:'按写作月份浏览 yG 的文章，或筛选人间、故人、向内。尚未标明日期的文章单独收录。' },
  { id:'guestbook', path:link('guestbook/'), title:'留言簿', topic:'四季', art:'post-images/inner1.webp', summary:'写封短信给 yG，聊聊最近的生活，也可以在这里读到各篇文章下的留言。' },
  ...categories.map((item,i) => ({
    id:'topic-'+item.id, path:categoryLink(item.name), title:item.name, topic:'主题',
    art:['autumn.webp','summer.webp','spring.webp'][i],
    summary:[
      '关于校园、天气和喜欢的季节。读一读 yG 写在人间的日常。',
      '关于家里的人、年少的朋友和旧时光。读一读 yG 记下的故人。',
      '把目光转向自己，读一读 yG 写下的感受、疑问和思考。'
    ][i],
  })),
];
export const utilities = new Map([
  [link('search/'), '在 yG 的四季文集中搜索标题、主题和正文。'],
  [link('saved/'), '查看保存在这台设备上的文章和上次阅读的位置。'],
]);
export const articleID = (id: string) => 'article-' + id;
export const shareLink = (id: string) => link('og/' + id + '.jpg');
export async function sharedPages() {
  const articles = await getPosts();
  return [...staticPages, ...articles.map(({id, data, body}) => ({
    id: articleID(id), path:postLink(id), title:data.title, topic:data.category,
    art:data.cover || 'winter.webp', summary:summary(body),
  }))];
}

export function summary(body = '') {
  const plain = body.replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/^[#>\s]+/gm, '')
    .replace(/[*_`]+/g, '').replace(/\s+/g, ' ').trim();
  const text = Array.from(plain);
  if (text.length <= 105) return plain;
  const leading = text.slice(0,105).join('');
  const end = Math.max(...['。','！','？','…'].map(s => leading.lastIndexOf(s)));
  return end > 52 ? leading.slice(0,end + 1) : leading + '…';
}
