import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const entry = z.object({
  title: z.string(),
  date: z.coerce.date(),
  summary: z.string().optional(),
  industries: z.array(z.string()).default([]),
});

// 每日筆記：src/content/log/YYYY-MM-DD.md → /log/YYYY-MM-DD/
const log = defineCollection({ loader: glob({ pattern: '**/*.md', base: './src/content/log' }), schema: entry });

// 模擬投組的每日操作想法：src/content/ops/YYYY-MM-DD.md → /portfolio/
// `orders:` = the order date this entry's decisions belong to, when it differs (weekend plan → Monday)
const ops = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/ops' }),
  schema: entry.extend({ orders: z.coerce.date().optional() }),
});

export const collections = { log, ops };
