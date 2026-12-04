// Renders every <div data-option='{...}'> with ECharts.
// Options are JSON built at build time; colors are written as var(--token) and resolved
// here, so light/dark mode re-renders with the right palette. Functions can't be JSON,
// so formatter strings like "fmt:pct" map to the named functions below.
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
    heat: (p) => `${p.data[4]}<br><b>${sign(p.data[3])}</b>`,
    heatLabel: (p) => (p.data[3] == null ? '' : sign(p.data[3], 0)),
    scatter: (p) => `<b>${p.data[2]}</b><br>營收年增（近3月）${sign(p.data[0])}<br>本益比 ${p.data[1]}`,
    scatterLabel: (p) => p.data[2],
    margin: (p) => `<b>${p.name}</b><br>${p.seriesName}：${Number(p.value).toFixed(1)}%`,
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

  const charts = [];
  function render() {
    charts.splice(0).forEach((c) => c.dispose());
    document.querySelectorAll('[data-option]').forEach((el) => {
      const o = resolve(JSON.parse(el.dataset.option));
      o.backgroundColor = 'transparent';
      o.textStyle = { fontFamily: getComputedStyle(document.body).fontFamily, color: css('--ink-2') };
      o.tooltip = {
        backgroundColor: css('--surface'),
        borderColor: css('--border'),
        textStyle: { color: css('--ink') },
        confine: true,
        ...(o.tooltip || {}),
      };
      if (o.legend) o.legend = { textStyle: { color: css('--ink-2') }, icon: 'roundRect', itemWidth: 12, itemHeight: 8, top: 0, ...o.legend };
      if (o.xAxis) o.xAxis = chrome(o.xAxis);
      if (o.yAxis) o.yAxis = chrome(o.yAxis);
      const c = echarts.init(el, null, { renderer: 'svg' });
      c.setOption(o);
      charts.push(c);
    });
  }

  render();
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', render);
  let t;
  window.addEventListener('resize', () => {
    clearTimeout(t);
    t = setTimeout(() => charts.forEach((c) => c.resize()), 120);
  });
})();
