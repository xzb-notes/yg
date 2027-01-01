import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

export const collections = {
  posts: defineCollection({
    loader: glob({ base: './src/posts', pattern: '*.md' }),
    schema: z.object({
      title: z.string(),
      category: z.enum(['人间', '故人', '向内']),
      order: z.number().int(),
      cover: z.string().optional(),
      coverAlt: z.string().optional(),
      date: z.iso.date().optional(),
      // 写作日与发布时刻分别保存，已有日期不当作公开发布时间。
      published: z.iso.datetime({offset:true}).optional(),
    }),
  }),
};
