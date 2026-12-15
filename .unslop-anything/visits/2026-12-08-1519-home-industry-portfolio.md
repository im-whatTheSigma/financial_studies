Dr. Unslopovich's diagnosis
Verdict: A careful research desk whose links were a shade too pale to read and whose emoji did the talking on pillar status.
Stack: Astro 7 static site (GitHub Pages), plain CSS tokens, ECharts from CDN; web, desktop and phone.
Reviewed: 今日 (/), 產業頁 (/industry/ai-server/, /industry/pqc-quantum/), 模擬投組 (/portfolio/). Top tasks: read today's note and heatmap, scan the signal table, read an industry's chain and thesis. Running app (astro dev) at 375 and 1280 wide, plus DOM probe at 1280.
Treatment: light. Palette, type, layout and bilingual headings kept.
Score before: 18/24 Outpatient  Task path 3 · Truth 4 · Native fit 3 · States 3 · Access 2 · Specificity 3
Score after:  20/24 Outpatient  Task path 3 · Truth 4 · Native fit 3 · States 3 · Access 4 · Specificity 3
Performance: Not profiled. Static lead: ECharts (~1 MB) loads from jsDelivr on every page, including pages without a chart.

Fixed
- src/styles/global.css:12  link/accent text #257de0 was 4.1:1 on white (50+ links on the home page) -> #1f6fc6, 5.1:1. Chart series colour --s1 unchanged.
- src/styles/global.css:108  tile footers cut off with an ellipsis and no way to read the stance ("…高度投機" was hidden) -> footers wrap to a second line.
- src/pages/industry/[slug].astro:79  pillar status shown as ✅ ❌ 👁 emoji -> word plus the existing .sig status dot (成立 / 未通過 / 人工追蹤 / 無資料).
- src/pages/index.astro:74  ⚠️ before the broken-pillar line -> bold label in the "bad" red.
- src/pages/index.astro:56  "閱讀 … 筆記 →" arrow glued to the link -> "閱讀 … 的完整筆記".
- src/pages/index.astro  訊號規則 and 近期筆記 were text lists inside bordered cards -> plain lists (two fewer containers).
- public/ui.js  company → segment highlight worked only on mouse hover -> also on keyboard focus; hint text now says so.
- public/ui.js  after resizing across 520px the open segment panel stayed squeezed inside one column -> it moves back under the chain.

Waived
- status-dot on .sig: every dot sits next to a word (營收加速, 未通過 …), so it is a status with a text backup. Ignore comment in global.css.

Ask first
- Every h2 carries an English subtitle (Segment Heatmap, Signals …). It reads as a second title in gray; keep it if the bilingual voice is deliberate, drop it to quiet the page.
- Most sections still sit in a white bordered card. The chain, heatmap and tables earn theirs; prose sections (投資論點, 反方論點) could go card-less too.

Worth keeping
- 台股 red-up / green-down diverging scale with a gray midpoint, tabular figures, a real spacing scale, table views under every chart, honest empty states (第一批委託會在…成交).

Not checked
- Performance (not profiled). Dark mode was only spot-checked via data-theme (link colour); no full dark screenshot pass, because prefers-color-scheme emulation did not apply to this tab. 200% zoom, 768 and 1920 widths, and a screen-reader pass were not run. The fresh-context reviewer was not run (no sub-agent started).
