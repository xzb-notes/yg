import { getCollection } from 'astro:content';

export const categories = [
  { name: '人间', id: 'world' },
  { name: '故人', id: 'memory' },
  { name: '向内', id: 'inner' },
] as const;

export const link = (path = '') => import.meta.env.BASE_URL.replace(/\/?$/, '/') + path;
export const postLink = (id: string) => link('post/' + id + '/');
export const categoryLink = (name: string) =>
  link('category/' + categories.find(category => category.name === name)?.id + '/');

export async function getPosts() {
  const entries = await getCollection('posts');
  return entries.sort((a, b) => a.data.order - b.data.order || a.id.localeCompare(b.id));
}

export const excerpt = (body = '') => body.trim().split(/\n\s*\n/)[0].slice(0, 100);
