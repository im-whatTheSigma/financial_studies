// Renders every <div data-option='{...}'> with ECharts.
// Options are JSON built at build time; colors are written as var(--token) and resolved
// here, so light/dark re-renders with the right palette. Functions can't be JSON, so
// formatter strings like "fmt:pct" map to the named functions below.
// Extras read from the element:
//   data-links='["url", ...]'  click a mark → go to links[dataIndex]
//   [data-range-for=<chart id>] buttons with data-days → zoom the x-axis to the last N points
(function () {
  const root = document.documentElement;
  const css = (n) => getComputedStyle(root).getPropertyValue(n).trim();
  const sign = (v, d = 1) => (v == null ? '—' : (v > 0 ? '+' : '') + Number(v).toFixed(d) + '%');

  const F = {
    pct: (v) => sign(v),
    pctAxis: (v) => v + '%',
    plain: (v) => (v == null ? '—' : Number(v).toFixed(1)),
    yi: (v) => (v == null ? '—' : (v / 1e8).toFixed(0) + ' 億'),
    yiAxis: (v) => (v / 1e8).toFixed(0),
    heat: (p) => `${p.data[4]}<br><b>${sign(p.data[3])}</b>${p.data[5] ? '<br><span style="opacity:.6">點擊查看</span>' : ''}`,
    heatLabel: (p) => (p.data[3] == null ? '' : sign(p.data[3], 0)),
    scatter: (p) => `<b>${p.data[2]}</b><br>營收年增（近3月）${sign(p.data[0])}<br>本益比 ${p.data[1]}<br><span style="opacity:.6">點擊查看個股</span>`,
    scatterLabel: (p) => p.data[2],
    margin: (p) => `<b>${p.name}</b><br>${p.seriesName}<br>毛利率 ${Number(p.value).toFixed(1)}%<br><span style="opacity:.6">點擊查看個股</span>`,
  };

  const resolve = (v, key) => {
    if (typeof v === 'string') {
      if (v.startsWith('fmt:') && /formatter$/i.test(key || '')) return F[v.slice(4)];
      return v.replace(/var\((--[\w-]+)\)/g, (_, n) => css(n));
    }
    if (Array.isArray(v)) return v.map((x) => resolve(x, key));
    if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, resolve(x, k)]));
    return v;
  };

  const chrome = (axes) =>
    [].concat(axes || []).map((a) => ({
      ...a,
      axisLine: { lineStyle: { color: css('--axis') }, ...(a.axisLine || {}) },
      axisTick: { show: false, ...(a.axisTick || {}) },
      axisLabel: { color: css('--ink-2'), ...(a.axisLabel || {}) },
      splitLine: { lineStyle: { color: css('--grid') }, ...(a.splitLine || {}) },
      nameTextStyle: { color: css('--ink-2') },
    }));

  const charts = new Map(); // element → instance
  function build(el) {
    const o = resolve(JSON.parse(el.dataset.option));
    o.backgroundColor = 'transparent';
    o.animationDuration = 400;
    o.textStyle = { fontFamily: getComputedStyle(document.body).fontFamily, color: css('--ink-2') };
    o.tooltip = {
      backgroundColor: css('--surface'), borderColor: css('--border'), textStyle: { color: css('--ink'), fontSize: 13 },
      confine: true, ...(o.tooltip || {}),
    };
    if (o.tooltip.trigger === 'axis') o.tooltip.axisPointer = { type: 'line', lineStyle: { color: css('--axis') }, ...(o.tooltip.axisPointer || {}) };
    if (o.legend) o.legend = { textStyle: { color: css('--ink-2') }, icon: 'roundRect', itemWidth: 12, itemHeight: 8, top: 0, ...o.legend };
    if (o.xAxis) o.xAxis = chrome(o.xAxis);
    if (o.yAxis) o.yAxis = chrome(o.yAxis);
    const c = echarts.init(el, null, { renderer: 'svg' });
    c.setOption(o);

    const links = el.dataset.links ? JSON.parse(el.dataset.links) : null;
    if (links) {
      c.on('click', (p) => { const u = links[p.dataIndex]; if (u) location.href = u; });
      c.getZr().on('mousemove', (e) => { c.getZr().setCursorStyle(e.target ? 'pointer' : 'default'); });
    }
    charts.set(el, c);
    return c;
  }

  function renderAll() {
    charts.forEach((c) => c.dispose());
    charts.clear();
    document.querySelectorAll('[data-option]').forEach(build);
    document.querySelectorAll('[data-range-for] [aria-pressed="true"]').forEach((b) => zoom(b));
  }

  // Range buttons (1月 / 3月 / 6月 / 1年 …)
  function zoom(btn) {
    const box = btn.closest('[data-range-for]');
    const el = document.getElementById(box.dataset.rangeFor);
    const c = charts.get(el);
    if (!c) return;
    const n = c.getOption().xAxis[0].data.length;
    const days = +btn.dataset.days;
    c.dispatchAction({ type: 'dataZoom', startValue: Math.max(0, n - days), endValue: n - 1 });
    box.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
  }
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-range-for] button');
    if (b) zoom(b);
  });

  renderAll();
  window.addEventListener('themechange', renderAll);
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', renderAll);
  let t;
  window.addEventListener('resize', () => {
    clearTimeout(t);
    t = setTimeout(() => charts.forEach((c) => c.resize()), 120);
  });
  // Charts inside a <details> or a hidden panel need a resize once they become visible.
  window.chartsResize = (scope) =>
    (scope || document).querySelectorAll('[data-option]').forEach((el) => charts.get(el)?.resize());
})();
