/* Project dashboard.
   Plain JavaScript, no libraries. Data comes from assets/columns.js (window.NHANES). */
(function () {
  'use strict';

  var D = window.NHANES;
  if (!D) {
    document.body.insertAdjacentHTML('afterbegin',
      '<p style="padding:16px;font-family:sans-serif">The data file assets/columns.js did not load.</p>');
    return;
  }

  var SVG_NS = 'http://www.w3.org/2000/svg';
  var nfInt = new Intl.NumberFormat('en-US');
  var nfSig = new Intl.NumberFormat('en-US', { maximumSignificantDigits: 5 });
  var nfShort = new Intl.NumberFormat('en-US', { notation: 'compact', maximumSignificantDigits: 3 });
  var nfTip = new Intl.NumberFormat('en-US', { maximumSignificantDigits: 3 });

  /* ---------- helpers ---------- */
  function $(sel) { return document.querySelector(sel); }
  function h(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function s(tag, attrs, text) {
    var n = document.createElementNS(SVG_NS, tag);
    for (var k in attrs) n.setAttribute(k, attrs[k]);
    if (text != null) n.textContent = text;
    return n;
  }
  function fmt(x) { return Number.isInteger(x) ? nfInt.format(x) : nfSig.format(x); }
  function clear(node) { while (node.firstChild) node.removeChild(node.firstChild); }

  /* ---------- tooltip ---------- */
  var tip = $('#tip');
  function showTip(evt, title, line) {
    clear(tip);
    tip.appendChild(h('strong', null, title));
    if (line) tip.appendChild(document.createTextNode(line));
    tip.classList.add('on');
    var pad = 14, w = tip.offsetWidth, hgt = tip.offsetHeight;
    var x = evt.clientX + pad, y = evt.clientY - hgt - pad;
    if (x + w > window.innerWidth - 8) x = evt.clientX - w - pad;
    if (y < 8) y = evt.clientY + pad;
    tip.style.left = x + 'px';
    tip.style.top = y + 'px';
  }
  function hideTip() { tip.classList.remove('on'); }
  document.addEventListener('scroll', hideTip, true);

  /* ---------- tabs ---------- */
  var tabs = Array.prototype.slice.call(document.querySelectorAll('.tab'));
  var onShow = {}; // tab id -> functions that run when that tab is shown (bar animations)
  function selectTab(id, focus) {
    if (!tabs.some(function (t) { return t.dataset.tab === id; })) id = 'overview';
    tabs.forEach(function (t) {
      var on = t.dataset.tab === id;
      t.setAttribute('aria-selected', on ? 'true' : 'false');
      t.tabIndex = on ? 0 : -1;
      document.getElementById('panel-' + t.dataset.tab).hidden = !on;
      if (on && focus) t.focus();
    });
    try { history.replaceState(null, '', '#' + id); } catch (e) { /* file:// in some browsers */ }
    if (typeof refreshChart === 'function') refreshChart();
    (onShow[id] || []).forEach(function (fn) { fn(); });
  }
  tabs.forEach(function (t, i) {
    t.addEventListener('click', function () { selectTab(t.dataset.tab); });
    t.addEventListener('keydown', function (e) {
      var j = null;
      if (e.key === 'ArrowRight') j = (i + 1) % tabs.length;
      else if (e.key === 'ArrowLeft') j = (i - 1 + tabs.length) % tabs.length;
      else if (e.key === 'Home') j = 0;
      else if (e.key === 'End') j = tabs.length - 1;
      if (j !== null) { e.preventDefault(); selectTab(tabs[j].dataset.tab, true); }
    });
  });
  /* ---------- funnel: people removed at each step ---------- */
  (function renderFunnel() {
    var box = $('#funnel');
    var max = D.funnel[0].remaining;
    var last = D.funnel[D.funnel.length - 1];
    var bars = [];
    D.funnel.forEach(function (step) {
      var row = h('div', 'funnel-row');
      row.setAttribute('role', 'listitem');
      row.appendChild(h('div', 'funnel-label', step.label));
      var track = h('div', 'bar-track');
      var bar = h('div', 'bar');
      bar.dataset.w = (step.remaining / max * 100).toFixed(2);
      track.appendChild(bar);
      bars.push(bar);
      row.appendChild(track);
      var nums = h('div', 'funnel-nums');
      nums.appendChild(h('span', 'remaining', nfInt.format(step.remaining)));
      if (step.removed != null) nums.appendChild(h('span', 'removed', '−' + nfInt.format(step.removed)));
      row.appendChild(nums);
      box.appendChild(row);
    });
    $('#funnel-pill').textContent = nfInt.format(max) + ' → ' + nfInt.format(last.remaining) + ' people';

    var done = false;
    function grow() {
      if (done) return;
      done = true;
      // wait two frames so the bars start from zero width when the tab has just appeared
      requestAnimationFrame(function () { requestAnimationFrame(function () {
        bars.forEach(function (b, i) {
          b.style.transitionDelay = (i * 70) + 'ms';
          b.style.width = b.dataset.w + '%';
        });
      }); });
    }
    (onShow.engineering = onShow.engineering || []).push(grow);
  })();

  /* ---------- waterfall: 277 dietary columns down to 83 predictors ---------- */
  (function renderWaterfall() {
    var START = 277, END = 83;
    // Counts come from replaying the notebook's pruning rules on the data dictionary
    var steps = [
      { label: 'Use densities (per 1,000 kcal)', sub: 'Daily totals dropped', d: -139 },
      { label: 'Sparse predictors', sub: 'Organ meat (over 95% zeros)', d: -1 },
      { label: 'Duplicates', sub: 'Alcohol; two legume columns', d: -3 },
      { label: 'Part-whole: nutrients', sub: 'Fat, vitamin A, folate and similar', d: -14 },
      { label: 'Part-whole: food-group totals', sub: 'Fruit, vegetables, grains, dairy and similar', d: -8 },
      { label: 'Energy identity', sub: 'Carbohydrates', d: -1 },
      { label: 'Part-whole: flavonoids', sub: '37 compounds down to 10', d: -27 },
      { label: 'Legumes kept as one column', sub: 'Renamed single legume measure', d: 1 },
      { label: 'Implicit part-whole: marine omega-3s', sub: 'Three fatty acids combined into one', d: -2 },
      { label: 'Implicit part-whole: sugar', sub: 'Total sugar replaced by natural sugar (added sugar stays)', d: 0, swap: true }
    ];
    var box = $('#waterfall');
    var bars = [];
    function addRow(label, sub, before, after, kind, deltaText) {
      var row = h('div', 'funnel-row wf-row');
      row.setAttribute('role', 'listitem');
      var lab = h('div', 'funnel-label');
      lab.appendChild(h('span', null, label));
      if (sub) lab.appendChild(h('small', 'wf-sub', sub));
      row.appendChild(lab);
      var track = h('div', 'bar-track');
      var seg = h('div', 'wf-seg ' + kind);
      var lo = Math.min(before, after), hi = Math.max(before, after);
      if (kind === 'total') { seg.style.left = '0'; seg.dataset.w = (after / START * 100).toFixed(2); }
      else { seg.style.left = (lo / START * 100).toFixed(2) + '%'; seg.dataset.w = Math.max((hi - lo) / START * 100, 0.7).toFixed(2); }
      track.appendChild(seg);
      bars.push(seg);
      row.appendChild(track);
      var nums = h('div', 'funnel-nums');
      nums.appendChild(h('span', 'remaining', nfInt.format(after)));
      if (deltaText) nums.appendChild(h('span', 'removed' + (kind === 'add' ? ' add' : kind === 'swap' ? ' swap' : ''), deltaText));
      row.appendChild(nums);
      box.appendChild(row);
    }
    var cur = START;
    addRow('All dietary columns', '139 daily + 138 per 1,000 kcal', 0, START, 'total', null);
    steps.forEach(function (st) {
      var next = cur + st.d;
      var text = st.swap ? 'swap' : (st.d > 0 ? '+' : '−') + nfInt.format(Math.abs(st.d));
      addRow(st.label, st.sub, cur, next, st.swap ? 'swap' : (st.d > 0 ? 'add' : 'cut'), text);
      cur = next;
    });
    if (cur !== END) console.error('Waterfall does not end at ' + END + ': ' + cur);
    addRow('Final predictors', '46 nutrients, 27 food groups, 10 flavonoids', 0, cur, 'total final', null);
    $('#wf-pill').textContent = nfInt.format(START) + ' → ' + nfInt.format(cur) + ' columns';

    var done = false;
    function grow() {
      if (done) return;
      done = true;
      requestAnimationFrame(function () { requestAnimationFrame(function () {
        bars.forEach(function (b, i) {
          b.style.transitionDelay = (i * 60) + 'ms';
          b.style.width = b.dataset.w + '%';
        });
      }); });
    }
    (onShow.engineering = onShow.engineering || []).push(grow);
  })();

  /* ---------- column categories (plain blocks, Data Engineering tab) ---------- */
  (function renderGroups() {
    var box = $('#groups');
    var total = 0;
    D.groups.forEach(function (g) {
      total += g.columns.length;
      var card = h('div', 'group-card');
      card.setAttribute('role', 'listitem');
      card.appendChild(h('div', 'count', nfInt.format(g.columns.length)));
      card.appendChild(h('div', 'name', g.name));
      box.appendChild(card);
    });
    var t = h('div', 'group-card total');
    t.setAttribute('role', 'listitem');
    t.appendChild(h('div', 'count', nfInt.format(total)));
    t.appendChild(h('div', 'name', 'Total columns'));
    box.appendChild(t);
  })();
  $('#people-count').textContent = nfInt.format(D.people);

  /* ---------- explorer (EDA tab): category dropdown, then column dropdown ---------- */
  var selGroup = $('#sel-group');
  var selCol = $('#sel-column');
  var card = $('#column-card');
  card.setAttribute('aria-live', 'polite');

  function option(value, label) {
    var o = document.createElement('option');
    o.value = value;
    o.textContent = label;
    return o;
  }
  function shortDesc(text) {
    text = String(text).replace(/\.$/, '');
    return text.length > 62 ? text.slice(0, 59).replace(/\s+\S*$/, '') + '…' : text;
  }

  D.groups.forEach(function (g) {
    selGroup.appendChild(option(g.name, g.name));
  });

  function fillColumns(groupName, preferred) {
    clear(selCol);
    var g = D.groups.filter(function (x) { return x.name === groupName; })[0];
    g.columns.forEach(function (c) {
      selCol.appendChild(option(c, c + ' — ' + shortDesc(D.columns[c].desc)));
    });
    selCol.value = preferred && g.columns.indexOf(preferred) >= 0 ? preferred : g.columns[0];
  }

  selGroup.addEventListener('change', function () {
    fillColumns(selGroup.value);
    renderColumn(selCol.value);
  });
  selCol.addEventListener('change', function () { renderColumn(selCol.value); });

  /* --- table builders --- */
  function statsTable(rows, cls) {
    var table = h('table', 'stats ' + (cls || ''));
    var body = document.createElement('tbody');
    rows.forEach(function (r) {
      var tr = h('tr', r.cls || '');
      tr.appendChild(h('th', null, r[0])).setAttribute('scope', 'row');
      tr.appendChild(h('td', r.right ? 'right' : '', r[1]));
      body.appendChild(tr);
    });
    table.appendChild(body);
    return table;
  }

  /* --- numeric: histogram --- */
  function niceTicks(max, count) {
    var raw = max / count;
    var pow = Math.pow(10, Math.floor(Math.log10(raw)));
    var f = raw / pow;
    var step = (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * pow;
    var ticks = [];
    for (var v = 0; v < max + step * 0.999; v += step) ticks.push(Math.round(v * 1e6) / 1e6);
    return ticks;
  }

  function histogram(name, col, width) {
    // Drawn at the real pixel width of its container so text stays readable on phones
    var W = Math.max(280, Math.round(width || 620));
    var H = Math.round(Math.min(380, Math.max(250, W * 0.56)));
    var narrow = W < 440;
    var m = { t: 14, r: 12, b: 62, l: narrow ? 50 : 58 };
    var iw = W - m.l - m.r, ih = H - m.t - m.b;
    var counts = col.hist.counts, nb = counts.length;
    var lo = col.hist.lo, hi = col.hist.hi;
    var flat = hi === lo;
    var a = flat ? lo - 0.5 : lo, b = flat ? hi + 0.5 : hi;
    var ticks = niceTicks(Math.max.apply(null, counts), 4);
    var top = ticks[ticks.length - 1];
    var y = function (v) { return m.t + ih - (v / top) * ih; };

    var svg = s('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img',
      'aria-label': 'Histogram of ' + name + ', ' + nb + ' bins from ' + fmt(lo) + ' to ' + fmt(hi) });

    var grid = s('g', { 'class': 'grid' });
    var yAxis = s('g', { 'class': 'axis' });
    ticks.forEach(function (t) {
      grid.appendChild(s('line', { x1: m.l, x2: W - m.r, y1: y(t), y2: y(t) }));
      yAxis.appendChild(s('text', { x: m.l - 10, y: y(t) + 4, 'text-anchor': 'end' }, nfInt.format(t)));
    });
    yAxis.appendChild(s('text', { 'class': 'title', transform: 'translate(12,' + (m.t + ih / 2) + ') rotate(-90)', 'text-anchor': 'middle' }, 'People'));
    svg.appendChild(grid);
    svg.appendChild(yAxis);

    var bw = iw / nb;
    var bars = s('g');
    counts.forEach(function (c, i) {
      var x0 = a + (b - a) * i / nb, x1 = a + (b - a) * (i + 1) / nb;
      var rect = s('rect', { 'class': 'hbar', x: m.l + i * bw + 0.5, width: Math.max(bw - 1, 1),
        y: y(c), height: Math.max(m.t + ih - y(c), c > 0 ? 1 : 0), rx: 2 });
      var range = flat ? fmt(lo) : nfTip.format(x0) + ' – ' + nfTip.format(x1);
      rect.addEventListener('pointermove', function (e) { showTip(e, nfInt.format(c) + (c === 1 ? ' person' : ' people'), range); });
      rect.addEventListener('pointerleave', hideTip);
      bars.appendChild(rect);
    });
    svg.appendChild(bars);

    var xAxis = s('g', { 'class': 'axis' });
    xAxis.appendChild(s('line', { x1: m.l, x2: W - m.r, y1: m.t + ih, y2: m.t + ih }));
    var fractions = flat ? [0.5] : narrow ? [0, 0.5, 1] : [0, 0.25, 0.5, 0.75, 1];
    fractions.forEach(function (f) {
      var x = m.l + f * iw;
      xAxis.appendChild(s('line', { x1: x, x2: x, y1: m.t + ih, y2: m.t + ih + 5 }));
      xAxis.appendChild(s('text', { x: x, y: m.t + ih + 20, 'text-anchor': 'middle' }, nfShort.format(flat ? lo : lo + f * (hi - lo))));
    });
    xAxis.appendChild(s('text', { 'class': 'title', x: m.l + iw / 2, y: H - 12, 'text-anchor': 'middle' }, col.units || name));
    svg.appendChild(xAxis);

    var wrap = h('div', 'chart');
    wrap.appendChild(svg);
    return wrap;
  }

  /* --- categorical: bars --- */
  function categoryBars(cats) {
    var max = Math.max.apply(null, cats.map(function (c) { return c.count; }));
    var box = h('div', 'cat-bars');
    cats.forEach(function (c) {
      var row = h('div', 'cat-row' + (c.missing ? ' is-missing' : ''));
      row.appendChild(h('div', 'cat-label', c.label));
      var track = h('div', 'cat-track');
      var fill = h('div', 'cat-fill');
      fill.style.width = '0%';
      track.appendChild(fill);
      row.appendChild(track);
      row.appendChild(h('div', 'cat-count', nfInt.format(c.count)));
      box.appendChild(row);
      requestAnimationFrame(function () { requestAnimationFrame(function () { fill.style.width = (c.count / max * 100) + '%'; }); });
    });
    return box;
  }

  /* --- one column --- */
  var currentName = null;
  var drawnWidth = 0;

  function renderColumn(name) {
    var col = D.columns[name];
    currentName = name;
    hideTip();
    clear(card);

    var head = h('div', 'col-head');
    head.appendChild(h('h3', 'col-name', name));
    head.appendChild(h('p', 'col-desc', col.desc));
    var tags = h('div', 'col-tags');
    tags.appendChild(h('span', 'tag-pill kind', col.kind === 'num' ? 'Numeric' : 'Categorical'));
    if (col.units && col.kind === 'num') tags.appendChild(h('span', 'tag-pill', col.units));
    head.appendChild(tags);
    card.appendChild(head);

    var layout = h('div', 'col-layout');
    var left = h('div');
    var right = h('div');

    var drawChart = null;
    if (col.kind === 'num') {
      left.appendChild(statsTable([
        ['Mean', fmt(col.mean)],
        ['Minimum', fmt(col.min)],
        ['Maximum', fmt(col.max)],
        ['Unique', nfInt.format(col.unique)]
      ], 'numeric'));
      drawChart = function () {
        clear(right);
        drawnWidth = right.clientWidth;
        right.appendChild(histogram(name, col, drawnWidth));
      };
    } else {
      var rows = col.categories.map(function (c) {
        var r = [c.label, nfInt.format(c.count)];
        r.right = true;
        if (c.missing) r.cls = 'missing';
        return r;
      });
      left.appendChild(statsTable(rows, 'categorical'));
      right.appendChild(categoryBars(col.categories));
    }

    var cap = col.missing
      ? 'Based on ' + nfInt.format(col.n) + ' of ' + nfInt.format(D.people) + ' people (' + nfInt.format(col.missing) + ' missing).'
      : 'Based on all ' + nfInt.format(D.people) + ' people.';
    if (col.kind === 'cat' && col.missing) cap = nfInt.format(D.people) + ' people in total, including those with a missing value.';
    left.appendChild(h('p', 'caption', cap));

    layout.appendChild(left);
    layout.appendChild(right);
    card.appendChild(layout);
    if (drawChart) drawChart(); // after layout is attached, so its width can be measured
  }

  // Redraw the histogram if the available width changed (rotating a phone, resizing, switching tabs)
  function refreshChart() {
    if (!currentName || D.columns[currentName].kind !== 'num') return;
    var right = card.querySelector('.col-layout > div:last-child');
    if (right && right.clientWidth && Math.abs(right.clientWidth - drawnWidth) > 8) renderColumn(currentName);
  }
  var resizeTimer = null;
  window.addEventListener('resize', function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(refreshChart, 150);
  });

  /* start on Demographics > RIAGENDR (Sex) */
  var startGroup = 'Demographics (controls)';
  selGroup.value = D.groups.some(function (g) { return g.name === startGroup; }) ? startGroup : D.groups[0].name;
  fillColumns(selGroup.value, 'RIAGENDR');
  renderColumn(selCol.value);

  /* open the tab named in the address (#engineering, #eda, ...) or the first one */
  selectTab(location.hash.replace('#', '') || 'overview');
})();
