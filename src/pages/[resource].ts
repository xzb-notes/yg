import type { APIRoute } from 'astro';
import {getPosts, link, postLink} from '../blog';
import {sharedPages, siteName, siteSummary, summary} from '../publication';

// 域名由 GitHub Pages 提供。离线试读不输出虚构的线上网址。
export function getStaticPaths() {
  if (!process.env.BLOG_SITE) return [];
  const names = ['rss.xml', 'sitemap.xml'];
  if (link() === '/') names.push('robots.txt');
  return names.map(resource => ({params:{resource}}));
}
const escape = (value: string) => value.replace(/[&<>"']/g, c =>
  ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&apos;'} as Record<string,string>)[c]);
const xml = (body: string, type = 'application/xml') => new Response(
  '<?xml version="1.0" encoding="UTF-8"?>\n' + body + '\n', {headers:{'Content-Type':type+'; charset=utf-8'}});
export const GET: APIRoute = async ({site,params}) => {
  if (!site) return new Response(null,{status:404});
  const absolute = (path: string) => new URL(path,site).href;
  if (params.resource==='robots.txt') {
    return new Response('User-agent: *\nAllow: /\nSitemap: '+absolute(link('sitemap.xml'))+'\n',
      {headers:{'Content-Type':'text/plain; charset=utf-8'}});
  }
  if (params.resource==='sitemap.xml') {
    const pages = await sharedPages();
    const urls = pages.map(page=>'<url><loc>'+escape(absolute(page.path))+'</loc></url>');
    return xml('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+urls.join('\n')+'\n</urlset>');
  }
  const posts = await getPosts();
  const time = (data: typeof posts[number]['data']) => Date.parse(data.published || data.date || '') || 0;
  posts.sort((a,b) => time(b.data) - time(a.data));
  const entries = posts.map(({id,data,body}) => {
    const url = escape(absolute(postLink(id)));
    const published = data.published ? '<pubDate>'+new Date(data.published).toUTCString()+'</pubDate>' : '';
    return '<item><title>'+escape(data.title)+'</title><link>'+url+'</link>'+
      '<guid isPermaLink="true">'+url+'</guid><category>'+escape(data.category)+'</category>'+
      '<description>'+escape(summary(body))+'</description>'+published+'</item>';
  });
  return xml('<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel>\n'+
    '<title>'+escape(siteName)+'</title><link>'+escape(absolute(link()))+'</link>'+
    '<description>'+escape(siteSummary)+'</description><language>zh-CN</language>\n'+
    '<atom:link href="'+escape(absolute(link('rss.xml')))+'" rel="self" type="application/rss+xml"/>\n'+
    entries.join('\n')+'\n</channel></rss>', 'application/rss+xml');
};
