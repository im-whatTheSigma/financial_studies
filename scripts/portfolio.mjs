// Replay data/portfolio/orders.yaml against closing prices → data/portfolio/state.json.
// Deterministic: the same orders and prices always give the same result, so the
// ledger is the only thing anyone edits. Rules are documented at the top of orders.yaml.
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { companies, portfolioConfig, readJson, STOCKS, DATA } from './lib.mjs';

const FEE = 0.001425, FEE_MIN = 20, TAX = 0.003;
const cfg = portfolioConfig();
if (!cfg) { console.log('no data/portfolio/orders.yaml'); process.exit(0); }
const reg = companies();
const iso = (d) => (d instanceof Date ? d.toISOString().slice(0, 10) : String(d));

const priceCache = new Map();
const closes = (id) => {
  if (!priceCache.has(id)) priceCache.set(id, new Map((readJson(join(STOCKS, `${id}.json`))?.price ?? []).map(([d, c]) => [d, c])));
  return priceCache.get(id);
};
const lastClose = (id, day) => {
  let best = null;
  for (const [d, c] of closes(id)) if (d <= day) best = c;
  return best;
};

const start = iso(cfg.start);
const bench = String(cfg.benchmark);
const days = [...closes(bench).keys()].filter((d) => d >= start).sort();

const orders = (cfg.orders ?? []).map((o, i) => ({ ...o, i, date: iso(o.date), id: o.id != null ? String(o.id) : undefined }));
// within a day: corporate actions, then sells (free cash), then buys
const rank = (o) => (o.type ? 0 : o.side === 'sell' ? 1 : 2);
const queue = [...orders].sort((a, b) => a.date.localeCompare(b.date) || rank(a) - rank(b) || a.i - b.i);

let cash = cfg.capital;
const pos = new Map(); // id → { shares, cost }  (cost = total cost incl. buy fees)
const fills = [], rejected = [], series = [];
let realized = 0, fees = 0, taxes = 0, dividends = 0;
const done = new Set();
let benchUnits = null;

for (const day of days) {
  for (const o of queue) {
    if (done.has(o.i) || o.date > day) continue;
    const name = reg[o.id]?.name ?? o.id;
    if (o.type === 'dividend') {
      const p = pos.get(o.id);
      const amt = Math.round((p?.shares ?? 0) * o.cash_per_share);
      cash += amt; dividends += amt;
      fills.push({ date: o.date, fillDate: day, id: o.id, name, side: 'dividend', shares: p?.shares ?? 0, price: o.cash_per_share, amount: amt, fee: 0, tax: 0, reason: o.reason ?? '現金股利' });
      done.add(o.i); continue;
    }
    if (o.type === 'split') {
      const p = pos.get(o.id);
      if (p) p.shares = Math.round(p.shares * o.ratio);
      fills.push({ date: o.date, fillDate: day, id: o.id, name, side: 'split', shares: p?.shares ?? 0, price: o.ratio, amount: 0, fee: 0, tax: 0, reason: o.reason ?? '股票分割' });
      done.add(o.i); continue;
    }
    if (!reg[o.id] || reg[o.id].market !== 'tw') { rejected.push({ ...o, name, why: '不在名冊或非台股' }); done.add(o.i); continue; }
    const price = closes(o.id).get(day);
    if (price == null) continue; // not traded today (suspended / no data yet) → stays pending
    done.add(o.i);
    if (o.side === 'buy') {
      let shares = o.shares;
      const cost = (n) => { const a = n * price; return a + Math.max(FEE_MIN, Math.round(a * FEE)); };
      while (shares > 0 && cost(shares) > cash) shares--;
      if (shares <= 0) { rejected.push({ ...o, name, why: '現金不足' }); continue; }
      const amount = shares * price, fee = Math.max(FEE_MIN, Math.round(amount * FEE));
      cash -= amount + fee; fees += fee;
      const p = pos.get(o.id) ?? { shares: 0, cost: 0 };
      p.shares += shares; p.cost += amount + fee;
      pos.set(o.id, p);
      fills.push({ date: o.date, fillDate: day, id: o.id, name, side: 'buy', shares, wanted: o.shares, price, amount, fee, tax: 0, reason: o.reason });
    } else if (o.side === 'sell') {
      const p = pos.get(o.id);
      const shares = Math.min(o.shares, p?.shares ?? 0);
      if (shares <= 0) { rejected.push({ ...o, name, why: '沒有持股' }); continue; }
      const amount = shares * price, fee = Math.max(FEE_MIN, Math.round(amount * FEE)), tax = Math.round(amount * TAX);
      const basis = (p.cost / p.shares) * shares;
      const pnl = Math.round(amount - fee - tax - basis);
      cash += amount - fee - tax; fees += fee; taxes += tax; realized += pnl;
      p.cost -= basis; p.shares -= shares;
      if (p.shares === 0) pos.delete(o.id);
      fills.push({ date: o.date, fillDate: day, id: o.id, name, side: 'sell', shares, wanted: o.shares, price, amount, fee, tax, pnl, pnlPct: +((pnl / basis) * 100).toFixed(2), reason: o.reason });
    }
  }
  let value = 0;
  for (const [id, p] of pos) value += p.shares * (lastClose(id, day) ?? 0);
  const bc = closes(bench).get(day);
  if (benchUnits == null && bc) benchUnits = cfg.capital / bc;
  series.push([day, Math.round(cash + value), benchUnits ? Math.round(benchUnits * bc) : null]);
}

const asOf = days.at(-1) ?? null;
let value = 0;
const positions = [...pos.entries()].map(([id, p]) => {
  const close = lastClose(id, asOf ?? start);
  const v = Math.round(p.shares * close);
  value += v;
  const lastBuy = [...fills].reverse().find((f) => f.id === id && f.side === 'buy');
  return { id, name: reg[id]?.name ?? id, shares: p.shares, avgCost: +(p.cost / p.shares).toFixed(2), close, value: v, upl: Math.round(v - p.cost), uplPct: +(((v - p.cost) / p.cost) * 100).toFixed(2), since: fills.find((f) => f.id === id && f.side === 'buy')?.fillDate, reason: lastBuy?.reason };
});
const nav = Math.round(cash + value);
positions.forEach((p) => (p.weight = +((p.value / nav) * 100).toFixed(1)));
positions.sort((a, b) => b.value - a.value);

let peak = -Infinity, mdd = 0;
for (const [, v] of series) { peak = Math.max(peak, v); mdd = Math.min(mdd, (v / peak - 1) * 100); }
const sells = fills.filter((f) => f.side === 'sell');
const benchNav = series.at(-1)?.[2] ?? null;

const state = {
  generatedAt: new Date().toISOString(),
  asOf, start, capital: cfg.capital, benchmark: bench, limits: cfg.limits ?? {},
  nav, cash: Math.round(cash), invested: value,
  ret: +((nav / cfg.capital - 1) * 100).toFixed(2),
  benchRet: benchNav ? +((benchNav / cfg.capital - 1) * 100).toFixed(2) : null,
  realized, unrealized: positions.reduce((s, p) => s + p.upl, 0), fees, taxes, dividends,
  maxDrawdown: +mdd.toFixed(2),
  winRate: sells.length ? Math.round((sells.filter((f) => f.pnl > 0).length / sells.length) * 100) : null,
  positions, series, fills, rejected,
  pending: queue.filter((o) => !done.has(o.i)).map((o) => ({ ...o, name: reg[o.id]?.name ?? o.id })),
};
writeFileSync(join(DATA, 'portfolio', 'state.json'), JSON.stringify(state, null, 1));
console.log(`portfolio: as of ${asOf ?? '—'} · NAV ${nav} · ${positions.length} positions · ${state.pending.length} pending`);
