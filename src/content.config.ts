import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { categories } from './lib/catalog';

const notes = defineCollection({
  loader: glob({
    base: './src/content/notes',
    pattern: '**/*.md',
    // 已被收藏的 useState、type_value 等 URL 需要原样保留。
    generateId: ({ entry }) => entry.replace(/(?:\/index)?\.md$/, ''),
  }),
  schema: z.object({
    title: z.string().min(1),
    summary: z.string().min(1),
    category: z.enum(categories),
    topic: z.string().min(1),
    date: z.iso.date(),
  }),
});

export const collections = { notes };
