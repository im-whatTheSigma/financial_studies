// Build-time data access. Everything is read from /data at build time.
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'yaml';

const DATA = join(process.cwd(), 'data');
const yaml = (p: string) => parse(readFileSync(join(DATA, p), 'utf8'));
const json = (p: string) => (existsSync(join(DATA, p)) ? JSON.parse(readFileSync(join(DATA, p), 'utf8')) : null);

export type Company = { name: string; en?: string; market: 'tw' | 'us'; what: string };
export type Segment = { id: string; name: string; en?: string; role: string; moat?: string; bom?: string; companies: string[] };
export type Layer = { name: string; en?: string; segments: Segment[] };
export type Industry = {
  slug: string; order?: number; name: string; en: string; oneliner: string; updated: string;
  layers: Layer[];
  thesis: {
    stance: string; summary: string; drivers: string[]; bear: string[]; invalidation: string[];
    pillars: { title: string; kpi: string }[];
    catalysts: { when: string; what: string }[];
  };
};

export const companies: Record<string, Company> = yaml('companies.yaml');

export const industries: Industry[] = readdirSync(join(DATA, 'industries'))
  .filter((f) => f.endsWith('.yaml'))
  .map((f) => yaml(join('industries', f)))
  .map((ind: Industry) => ({
    ...ind,
    layers: ind.layers.map((l) => ({ ...l, segments: l.segments.map((s) => ({ ...s, companies: s.companies.map(String) })) })),
  }))
  .sort((a, b) => (a.order ?? 99) - (b.order ?? 99));

export const glossary: { term: string; aka?: string[]; en: string; def: string }[] = yaml('glossary.yaml');

export const portfolio = json('portfolio/state.json');
export const summary = json('market/summary.json') ?? { updatedAt: null, stocks: {}, industries: {} };
export const stockData = (id: string) => json(`market/stocks/${id}.json`);

/** Where a company sits: every (industry, layer, segment) that lists it. */
export const positions = (id: string) =>
  industries.flatMap((ind) =>
    ind.layers.flatMap((l) => l.segments.filter((s) => s.companies.includes(id)).map((s) => ({ ind, layer: l, seg: s }))),
  );

export const industriesOf = (id: string) => [...new Set(positions(id).map((p) => p.ind.slug))];

export const allIds =[...new Set(industries.flatMap((i) => i.layers.flatMap((l) => l.segments.flatMap((s) => s.companies))))];

// ── formatting ──
export const pct = (v: number | null | undefined, digits = 1) =>
  v == null ? '—' : `${v > 0 ? '+' : ''}${v.toFixed(digits)}%`;
export const num = (v: number | null | undefined, digits = 1) => (v == null ? '—' : v.toFixed(digits));
/** 台股慣例：紅漲綠跌 */
export const tone = (v: number | null | undefined) => (v == null || v === 0 ? '' : v > 0 ? 'up' : 'down');
export const twd = (v: number) => (v >= 1e8 ? `${(v / 1e8).toFixed(0)} 億` : `${(v / 1e4).toFixed(0)} 萬`);

export const SIGNAL_TEXT: Record<string, Record<string, [string, string]>> = {
  momentum: { up: ['good', '營收加速'], flat: ['warn', '營收持平'], down: ['bad', '營收衰退'] },
  margin: { up: ['good', '毛利率升'], flat: ['warn', '毛利率平'], down: ['bad', '毛利率降'] },
  valuation: { cheap: ['good', '估值偏低'], fair: ['warn', '估值合理'], rich: ['bad', '估值偏高'] },
  trend: { up: ['good', '站上季線'], down: ['bad', '跌破季線'] },
};
