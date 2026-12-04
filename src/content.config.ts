import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

// 每日筆記：src/content/log/YYYY-MM-DD.md → /log/YYYY-MM-DD/
const log = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/log' }),
  schema: z.object({
    title: z.string(),
    date: z.coerce.date(),
    summary: z.string().optional(),
    industries: z.array(z.string()).default([]),
  }),
});

export const collections = { log };
