// Pull market data for every company in data/industries/*.yaml.
//   台股: FinMind (股價、月營收、季財報、本益比)   美股: Yahoo Finance chart API (股價)
// Output: data/market/stocks/<id>.json. A failed fetch keeps the previous file.
// Optional env: FINMIND_TOKEN (raises the free rate limit), ONLY=2330,NVDA (debug).
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { companies, universe, readJson, STOCKS } from './lib.mjs';

const TOKEN = process.env.FINMIND_TOKEN || '';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const day = (offset) => new Date(Date.now() - offset * 864e5).toISOString().slice(0, 10);

async function get(url, headers = {}, tries = 3) {
  for (let i = 1; i <= tries; i++) {
    try {
      const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (financial_studies)', ...headers } });
      if (res.ok) return await res.json();
      if (res.status === 402 || res.status === 429) {
        console.warn(`  rate limited (${res.status}), waiting 60s`);
        await sleep(60_000);
      } else throw new Error(`HTTP ${res.status}`);
    } catch (e) {
      if (i === tries) throw e;
      await sleep(2000 * i);
    }
  }
  throw new Error('rate limited');
}

async function finmind(dataset, id, start) {
  const url = `https://api.finmindtrade.com/api/v4/data?dataset=${dataset}&data_id=${id}&start_date=${start}`;
  const j = await get(url, TOKEN ? { Authorization: `Bearer ${TOKEN}` } : {});
  await sleep(TOKEN ? 150 : 400);
  if (j.status !== 200) throw new Error(`${dataset}: ${j.msg}`);
  return j.data;
}

async function fetchTW(id) {
  const out = {};
  const price = await finmind('TaiwanStockPrice', id, day(400));
  out.price = price.filter((r) => r.close > 0).map((r) => [r.date, r.close]);

  const rev = await finmind('TaiwanStockMonthRevenue', id, day(365 * 4 + 40));
  const byYm = new Map(rev.map((r) => [`${r.revenue_year}-${String(r.revenue_month).padStart(2, '0')}`, r.revenue]));
  out.rev = [...byYm.keys()]
    .sort()
    .map((ym) => {
      const [y, m] = ym.split('-');
      const prev = byYm.get(`${+y - 1}-${m}`);
      const v = byYm.get(ym);
      return [ym, v, prev ? +((v / prev - 1) * 100).toFixed(1) : null];
    })
    .slice(-36);

  const fin = await finmind('TaiwanStockFinancialStatements', id, day(365 * 3 + 120));
  const q = new Map();
  for (const r of fin) {
    const row = q.get(r.date) || {};
    row[r.type] = r.value;
    q.set(r.date, row);
  }
  const pct = (a, b) => (a != null && b ? +((a / b) * 100).toFixed(1) : null);
  out.fin = [...q.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .filter(([, r]) => r.Revenue)
    .map(([d, r]) => ({
      q: `${d.slice(0, 4)}Q${Math.ceil(+d.slice(5, 7) / 3)}`,
      rev: r.Revenue,
      gm: pct(r.GrossProfit, r.Revenue),
      om: pct(r.OperatingIncome, r.Revenue),
      nm: pct(r.IncomeAfterTaxes, r.Revenue),
      eps: r.EPS ?? null,
    }))
    .slice(-12);

  const per = await finmind('TaiwanStockPER', id, day(365 * 5));
  const pers = per.filter((r) => r.PER > 0);
  if (pers.length) {
    const cur = pers.at(-1).PER;
    const sorted = pers.map((r) => r.PER).sort((a, b) => a - b);
    out.per = {
      cur,
      pct: Math.round((sorted.filter((v) => v <= cur).length / sorted.length) * 100),
      lo: sorted[Math.floor(sorted.length * 0.1)],
      hi: sorted[Math.floor(sorted.length * 0.9)],
      series: pers.filter((_, i) => i % 5 === 0 || i === pers.length - 1).map((r) => [r.date, r.PER]),
    };
  }
  return out;
}

async function fetchUS(id) {
  const j = await get(`https://query1.finance.yahoo.com/v8/finance/chart/${id}?range=13mo&interval=1d`);
  const r = j.chart?.result?.[0];
  if (!r) throw new Error('no chart result');
  const closes = r.indicators.quote[0].close;
  const price = r.timestamp
    .map((t, i) => [new Date(t * 1000).toISOString().slice(0, 10), closes[i]])
    .filter(([, c]) => c != null)
    .map(([d, c]) => [d, +c.toFixed(2)]);
  await sleep(300);
  return { price };
}

const reg = companies();
const only = process.env.ONLY?.split(',');
const ids = universe().filter((id) => !only || only.includes(id));
mkdirSync(STOCKS, { recursive: true });

let ok = 0;
const failed = [];
for (const id of ids) {
  const c = reg[id];
  if (!c) {
    failed.push(`${id} (not in companies.yaml)`);
    continue;
  }
  const file = join(STOCKS, `${id}.json`);
  try {
    const data = c.market === 'tw' ? await fetchTW(id) : await fetchUS(id);
    if (!data.price?.length) throw new Error('no price data');
    writeFileSync(file, JSON.stringify({ id, fetchedAt: new Date().toISOString(), ...data }));
    ok++;
    console.log(`✓ ${id} ${c.name}`);
  } catch (e) {
    failed.push(`${id} ${c.name}: ${e.message}`);
    console.warn(`✗ ${id} ${c.name}: ${e.message}${readJson(file) ? ' (kept previous file)' : ''}`);
  }
}
console.log(`\n${ok}/${ids.length} updated.`);
if (failed.length) console.log('Failed:\n  ' + failed.join('\n  '));
