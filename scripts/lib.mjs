// Shared loaders for the scripts (the site has its own copy in src/lib/data.ts).
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';

export const ROOT = fileURLToPath(new URL('..', import.meta.url));
export const DATA = join(ROOT, 'data');
export const STOCKS = join(DATA, 'market', 'stocks');

export const readYaml = (p) => parse(readFileSync(p, 'utf8'));
export const readJson = (p, fallback = null) => (existsSync(p) ? JSON.parse(readFileSync(p, 'utf8')) : fallback);

export const companies = () => readYaml(join(DATA, 'companies.yaml'));

export const industries = () =>
  readdirSync(join(DATA, 'industries'))
    .filter((f) => f.endsWith('.yaml'))
    .map((f) => readYaml(join(DATA, 'industries', f)))
    .sort((a, b) => (a.order ?? 99) - (b.order ?? 99));

/** Every company id referenced by any industry, in first-seen order. */
export const universe = () => {
  const ids = new Set();
  for (const ind of industries()) for (const l of ind.layers) for (const s of l.segments) for (const c of s.companies) ids.add(String(c));
  return [...ids];
};
