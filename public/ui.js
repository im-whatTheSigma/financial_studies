// Small progressive enhancements. Every page works without this file.
(function () {
  // ── Theme toggle (remembered per browser) ──
  const root = document.documentElement;
  document.getElementById('theme')?.addEventListener('click', () => {
    const dark = root.dataset.theme
      ? root.dataset.theme === 'dark'
      : matchMedia('(prefers-color-scheme: dark)').matches;
    root.dataset.theme = dark ? 'light' : 'dark';
    try { localStorage.setItem('theme', root.dataset.theme); } catch {}
    dispatchEvent(new Event('themechange'));
  });

  // ── Sortable tables: <th data-sort="num|text">; cells may carry data-v for the sort value ──
  document.querySelectorAll('table').forEach((table) => {
    const ths = [...table.querySelectorAll('thead th')];
    ths.forEach((th, col) => {
      if (!th.dataset.sort) return;
      th.tabIndex = 0;
      const run = () => {
        // first click on a number column sorts high → low
        const dir = th.getAttribute('aria-sort') ? (th.getAttribute('aria-sort') === 'descending' ? 1 : -1) : th.dataset.sort === 'num' ? -1 : 1;
        ths.forEach((h) => h.removeAttribute('aria-sort'));
        th.setAttribute('aria-sort', dir === 1 ? 'ascending' : 'descending');
        const body = table.tBodies[0];
        const val = (tr) => {
          const td = tr.children[col];
          const v = td?.dataset.v ?? td?.textContent.trim() ?? '';
          if (th.dataset.sort !== 'num') return v;
          const n = parseFloat(v);
          return Number.isFinite(n) ? n : null;
        };
        [...body.rows]
          .sort((a, b) => {
            const x = val(a), y = val(b);
            if (x === null) return 1;
            if (y === null) return -1;
            return (typeof x === 'number' ? x - y : String(x).localeCompare(String(y), 'zh-Hant')) * dir;
          })
          .forEach((tr) => body.appendChild(tr));
      };
      th.addEventListener('click', run);
      th.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); run(); } });
    });
  });

  // ── Filterable tables: a .toolbar[data-filter-for=<table id>] with
  //    input.search, buttons[data-group], label.check input[data-min-score] ──
  document.querySelectorAll('[data-filter-for]').forEach((bar) => {
    const table = document.getElementById(bar.dataset.filterFor);
    const rows = [...table.tBodies[0].rows];
    const q = bar.querySelector('input.search');
    const groups = [...bar.querySelectorAll('button[data-group]')];
    const min = bar.querySelector('input[data-min-score]');
    const count = bar.querySelector('.count');
    const empty = document.getElementById(bar.dataset.filterFor + '-empty');
    let group = '';
    const apply = () => {
      const v = (q?.value || '').trim().toLowerCase();
      let shown = 0;
      rows.forEach((tr) => {
        const hit =
          (!v || (tr.dataset.k || tr.textContent).toLowerCase().includes(v)) &&
          (!group || (tr.dataset.groups || '').split(' ').includes(group)) &&
          (!min?.checked || +tr.dataset.score >= +min.dataset.minScore);
        tr.hidden = !hit;
        shown += hit;
      });
      if (count) count.textContent = `${shown} / ${rows.length}`;
      if (empty) empty.hidden = shown > 0;
    };
    q?.addEventListener('input', apply);
    min?.addEventListener('change', apply);
    groups.forEach((b) =>
      b.addEventListener('click', () => {
        group = b.dataset.group;
        groups.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
        apply();
      }),
    );
    apply();
  });

  // ── 產業鏈：click a segment to open its detail panel; hover a company to light up
  //    every segment it belongs to ──
  const chain = document.querySelector('.chain');
  if (chain) {
    const segs = [...chain.querySelectorAll('.seg')];
    const panels = [...document.querySelectorAll('.detail[data-seg]')];
    const phone = matchMedia('(max-width: 520px)');
    let current = null;
    // phone: open the panel right under the tapped segment; wider: under the whole chain
    const place = (panel, id) => {
      const btn = segs.find((s) => s.dataset.seg === id);
      if (phone.matches) btn.after(panel);
      else if (panel.parentElement !== chain.parentElement) chain.after(panel);
      window.chartsResize?.(panel);
    };
    const open = (id, scroll) => {
      current = id;
      segs.forEach((s) => s.setAttribute('aria-pressed', String(s.dataset.seg === id)));
      panels.forEach((p) => (p.hidden = p.dataset.seg !== id));
      const panel = panels.find((p) => p.dataset.seg === id);
      if (panel) {
        place(panel, id);
        if (scroll) panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
      if (scroll) history.replaceState(null, '', '#' + id);
    };
    // rotating a tablet or resizing the window across 520px moves the open panel back
    let wasPhone = phone.matches;
    addEventListener('resize', () => {
      if (phone.matches === wasPhone) return;
      wasPhone = phone.matches;
      const panel = panels.find((p) => p.dataset.seg === current);
      if (panel) place(panel, current);
    });
    segs.forEach((s) => s.addEventListener('click', () => open(s.dataset.seg, true)));
    const initial = location.hash.slice(1);
    open(segs.some((s) => s.dataset.seg === initial) ? initial : segs[0].dataset.seg, !!initial);
    addEventListener('hashchange', () => {
      const id = location.hash.slice(1);
      if (segs.some((s) => s.dataset.seg === id)) open(id, true);
    });

    document.querySelectorAll('[data-company]').forEach((el) => {
      const id = el.dataset.company;
      const light = () =>
        segs.forEach((s) => {
          const has = s.dataset.companies.split(' ').includes(id);
          s.classList.toggle('lit', has);
          s.classList.toggle('dim', !has);
        });
      const clear = () => segs.forEach((s) => s.classList.remove('lit', 'dim'));
      // keyboard users get the same highlight as the mouse
      el.addEventListener('mouseenter', light);
      el.addEventListener('focus', light);
      el.addEventListener('mouseleave', clear);
      el.addEventListener('blur', clear);
    });
  }
})();
