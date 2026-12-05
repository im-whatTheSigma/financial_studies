// Turn data/market/stocks/*.json into data/market/summary.json:
// per-stock metrics + rule-based signals, per-segment aggregates, thesis pillar checks.
// The rules are deliberately simple and printed on the site so anyone can check them.
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { companies, industries, industryIds as universe, readJson, STOCKS, DATA } from './lib.mjs';

const median = (xs) => {
  const v = xs.filter((x) => x != null && Number.isFinite(x)).sort((a, b) => a - b);
  if (!v.length) return null;
  const m = Math.floor(v.length / 2);
  return +(v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2).toFixed(1);
};
const avg = (xs) => {
  const v = xs.filter((x) => x != null);
  return v.length ? +(v.reduce((a, b) => a + b, 0) / v.length).toFixed(1) : null;
};
const chg = (price, n) => {
  if (price.length <= n) return null;
  const a = price.at(-1 - n)[1];
  return +((price.at(-1)[1] / a - 1) * 100).toFixed(1);
};

function metrics(d) {
  const p = d.price || [];
  const close = p.at(-1)?.[1] ?? null;
  const ma60 = p.length >= 60 ? p.slice(-60).reduce((s, r) => s + r[1], 0) / 60 : null;
  const yoys = (d.rev || []).map((r) => r[2]);
  const fin = d.fin || [];
  const m = {
    date: p.at(-1)?.[0] ?? null,
    close,
    chg_1d: chg(p, 1),
    chg_1w: chg(p, 5),
    chg_1m: chg(p, 21),
    chg_3m: chg(p, 63),
    chg_1y: chg(p, Math.min(p.length - 1, 250)),
    above_ma60: ma60 ? close > ma60 : null,
    rev_month: d.rev?.at(-1)?.[0] ?? null,
    rev_yoy_last: yoys.at(-1) ?? null,
    rev_yoy_3m: yoys.length >= 3 ? avg(yoys.slice(-3)) : null,
    rev_yoy_prev3m: yoys.length >= 6 ? avg(yoys.slice(-6, -3)) : null,
    gm_q: fin.at(-1)?.q ?? null,
    gm_last: fin.at(-1)?.gm ?? null,
    gm_prev2: fin.length >= 3 ? avg([fin.at(-2).gm, fin.at(-3).gm]) : null,
    om_last: fin.at(-1)?.om ?? null,
    nm_last: fin.at(-1)?.nm ?? null,
    per: d.per?.cur ?? null,
    per_pct: d.per?.pct ?? null,
  };

  // ── Signal rules (keep in sync with the 規則 section on the home page) ──
  const s = {};
  if (m.rev_yoy_3m != null)
    s.momentum = m.rev_yoy_3m < 0 ? 'down' : m.rev_yoy_prev3m != null && m.rev_yoy_3m > m.rev_yoy_prev3m ? 'up' : 'flat';
  if (m.gm_last != null && m.gm_prev2 != null) {
    const diff = m.gm_last - m.gm_prev2;
    s.margin = diff > 1 ? 'up' : diff < -1 ? 'down' : 'flat';
  }
  if (m.per_pct != null) s.valuation = m.per_pct < 30 ? 'cheap' : m.per_pct > 70 ? 'rich' : 'fair';
  if (m.above_ma60 != null) s.trend = m.above_ma60 ? 'up' : 'down';

  const checks = [
    s.momentum && s.momentum === 'up',
    s.margin && s.margin === 'up',
    s.valuation && s.valuation !== 'rich',
    s.trend && s.trend === 'up',
  ];
  const known = [s.momentum, s.margin, s.valuation, s.trend].filter(Boolean).length;
  m.score = checks.filter(Boolean).length;
  m.scoreOf = known;
  m.signals = s;
  return m;
}

const reg = companies();
const stocks = {};
for (const id of universe()) {
  const d = readJson(join(STOCKS, `${id}.json`));
  if (d) stocks[id] = { id, name: reg[id]?.name, market: reg[id]?.market, ...metrics(d) };
}

const pick = (id, metric) => stocks[id]?.[metric] ?? null;
const ops = { '>': (a, b) => a > b, '<': (a, b) => a < b, '>=': (a, b) => a >= b, '<=': (a, b) => a <= b };

const out = { updatedAt: new Date().toISOString(), stocks, industries: {} };
for (const ind of industries()) {
  const segs = [];
  for (const layer of ind.layers)
    for (const seg of layer.segments) {
      const ids = seg.companies.map(String).filter((id) => stocks[id]);
      // revenue YoY heatmap: median YoY of the segment's TW companies, per month (last 24)
      const months = new Map();
      for (const id of ids) {
        const d = readJson(join(STOCKS, `${id}.json`));
        for (const [ym, , yoy] of d.rev || []) if (yoy != null) (months.get(ym) || months.set(ym, []).get(ym)).push(yoy);
      }
      segs.push({
        id: seg.id,
        name: seg.name,
        layer: layer.name,
        n: ids.length,
        chg_1d: median(ids.map((i) => stocks[i].chg_1d)),
        chg_1w: median(ids.map((i) => stocks[i].chg_1w)),
        chg_1m: median(ids.map((i) => stocks[i].chg_1m)),
        chg_3m: median(ids.map((i) => stocks[i].chg_3m)),
        chg_1y: median(ids.map((i) => stocks[i].chg_1y)),
        gm: median(ids.map((i) => stocks[i].gm_last)),
        rev_yoy_3m: median(ids.map((i) => stocks[i].rev_yoy_3m)),
        revYoy: [...months.entries()].sort(([a], [b]) => a.localeCompare(b)).slice(-24).map(([ym, v]) => [ym, median(v)]),
      });
    }

  const pillars = (ind.thesis?.pillars || []).map((p) => {
    if (!p.auto) return { title: p.title, kpi: p.kpi, status: 'manual' };
    const v = pick(String(p.auto.stock), p.auto.metric);
    return {
      title: p.title,
      kpi: p.kpi,
      value: v,
      status: v == null ? 'nodata' : ops[p.auto.op](v, p.auto.value) ? 'ok' : 'broken',
    };
  });
  out.industries[ind.slug] = { segments: segs, pillars };
}

writeFileSync(join(DATA, 'market', 'summary.json'), JSON.stringify(out, null, 1));
console.log(`summary.json: ${Object.keys(stocks).length} stocks, ${Object.keys(out.industries).length} industries`);
