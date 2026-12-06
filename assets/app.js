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
    if (Array.isArray(line)) {
      line.forEach(function (l) { tip.appendChild(h('span', 'tip-line' + (l.warn ? ' warn' : ''), l.text || l)); });
    } else if (line) tip.appendChild(document.createTextNode(line));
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

  function shown(c) { return D.columns[c].label || c; }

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
      selCol.appendChild(option(c, shown(c) + ' — ' + shortDesc(D.columns[c].desc)));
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

  function histogram(name, col, width, logOn) {
    // Drawn at the real pixel width of its container so text stays readable on phones
    var W = Math.max(280, Math.round(width || 620));
    var H = Math.round(Math.min(380, Math.max(250, W * 0.56)));
    var narrow = W < 440;
    var m = { t: 14, r: 12, b: 62, l: narrow ? 50 : 58 };
    var iw = W - m.l - m.r, ih = H - m.t - m.b;
    var src = logOn && col.hist_log ? col.hist_log : col.hist;
    var back = logOn && col.hist_log ? function (v) { return Math.expm1(v); } : function (v) { return v; };
    var counts = src.counts, nb = counts.length;
    var lo = src.lo, hi = src.hi;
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
      var range = flat ? fmt(lo) : nfTip.format(back(x0)) + ' – ' + nfTip.format(back(x1));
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
      xAxis.appendChild(s('text', { x: x, y: m.t + ih + 20, 'text-anchor': 'middle' }, nfShort.format(back(flat ? lo : lo + f * (hi - lo)))));
    });
    xAxis.appendChild(s('text', { 'class': 'title', x: m.l + iw / 2, y: H - 12, 'text-anchor': 'middle' }, (col.units || name) + (logOn && col.hist_log ? ' (log scale)' : '')));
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
  var logOn = false; // log scale for the column explorer histogram (kept when switching columns)

  function renderColumn(name) {
    var col = D.columns[name];
    currentName = name;
    hideTip();
    clear(card);

    var head = h('div', 'col-head');
    head.appendChild(h('h3', 'col-name', shown(name)));
    head.appendChild(h('p', 'col-desc', col.desc));
    var tags = h('div', 'col-tags');
    tags.appendChild(h('span', 'tag-pill kind', col.kind === 'num' ? 'Numeric' : 'Categorical'));
    if (col.units && col.kind === 'num') tags.appendChild(h('span', 'tag-pill', col.units));
    if (col.label) tags.appendChild(h('span', 'tag-pill', 'In the file: ' + name));
    if (col.kind === 'num') {
      var tog = h('div', 'seg-toggle');
      tog.setAttribute('role', 'group');
      tog.setAttribute('aria-label', 'Histogram scale');
      var canLog = !!col.hist_log;
      [['Linear', false], ['Log', true]].forEach(function (o) {
        var b = h('button', 'seg-btn' + ((logOn && canLog) === o[1] ? ' on' : ''), o[0]);
        b.type = 'button';
        b.setAttribute('aria-pressed', (logOn && canLog) === o[1] ? 'true' : 'false');
        if (o[1] && !canLog) { b.disabled = true; b.title = 'The log scale needs non-negative values'; }
        b.addEventListener('click', function () { logOn = o[1]; renderColumn(name); });
        tog.appendChild(b);
      });
      tags.appendChild(tog);
    }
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
        ['Unique', nfInt.format(col.unique)],
        ['Zeros', col.zeros.toFixed(1) + '%']
      ], 'numeric'));
      drawChart = function () {
        clear(right);
        drawnWidth = right.clientWidth;
        right.appendChild(histogram(name, col, drawnWidth, logOn));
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
    if (col.kind === 'num' && logOn && col.hist_log) cap += ' Log scale: bars are bins of log(1 + value); axis labels show the original values.';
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
    resizeTimer = setTimeout(function () { refreshChart(); redrawPlots(); }, 150);
  });

  /* ---------- WtHR plots (EDA tab) ---------- */
  var PL = D.plots;
  var PALETTE = ['#0072B2', '#E69F00', '#009E73', '#D55E00', '#CC79A7', '#56B4E9'];
  var SINGLE = '#0e7c86';
  var LINE_Y = { lo: 0.40, hi: 0.80, step: 0.05 };
  var BOX_Y = { lo: 0.30, hi: 1.05, step: 0.1 };
  var f2 = function (v) { return v.toFixed(2); };
  var f3 = function (v) { return v.toFixed(3); };

  function splitTitle(key) { return key === 'none' ? 'None' : PL.cats[key].title; }

  // Fill a dropdown with None + the allowed split controls, keeping the current choice when still allowed
  function fillSplit(sel, allowed) {
    var keep = sel.value;
    clear(sel);
    sel.appendChild(option('none', 'None'));
    allowed.forEach(function (k) { sel.appendChild(option(k, PL.cats[k].title)); });
    sel.value = keep && (keep === 'none' || allowed.indexOf(keep) >= 0) ? keep : 'none';
  }

  function drawLegend(box, levels, split) {
    clear(box);
    if (split === 'none') { box.hidden = true; return; }
    box.hidden = false;
    box.appendChild(h('span', 'legend-title', PL.cats[split].title + ':'));
    levels.forEach(function (lv, i) {
      var item = h('span', 'legend-item');
      var sw = h('span', 'legend-swatch');
      sw.style.background = PALETTE[PL.cats[split].levels.indexOf(lv) % PALETTE.length];
      item.appendChild(sw);
      item.appendChild(document.createTextNode(lv));
      box.appendChild(item);
    });
  }

  function colourFor(split, level) {
    return split === 'none' ? SINGLE : PALETTE[PL.cats[split].levels.indexOf(level) % PALETTE.length];
  }

  function yAxisFor(svg, m, W, H, dom, ih, yOf) {
    var grid = s('g', { 'class': 'grid' }), axis = s('g', { 'class': 'axis' });
    for (var v = dom.lo; v <= dom.hi + 1e-9; v += dom.step) {
      grid.appendChild(s('line', { x1: m.l, x2: W - m.r, y1: yOf(v), y2: yOf(v) }));
      axis.appendChild(s('text', { x: m.l - 10, y: yOf(v) + 4, 'text-anchor': 'end' }, f2(v)));
    }
    axis.appendChild(s('text', { 'class': 'title', transform: 'translate(13,' + (m.t + ih / 2) + ') rotate(-90)', 'text-anchor': 'middle' }, 'WtHR'));
    svg.appendChild(grid);
    svg.appendChild(axis);
    // dashed reference line at 0.5
    svg.appendChild(s('line', { 'class': 'ref-line', x1: m.l, x2: W - m.r, y1: yOf(PL.ref), y2: yOf(PL.ref) }));
  }

  function notes(noteEl, warnEl, used, smallCount, totalGroups, what) {
    clear(noteEl);
    var key = h('span', 'ref-key');
    key.appendChild(h('span', 'ref-swatch'));
    key.appendChild(document.createTextNode('0.5: a commonly used healthy WtHR cut-off.'));
    noteEl.appendChild(key);
    var rest = PL.people - used;
    noteEl.appendChild(document.createTextNode(' ' + nfInt.format(used) + ' of ' + nfInt.format(PL.people) + ' people are included. ' +
      (used === PL.n_y
        ? 'The other ' + nfInt.format(rest) + ' have no WtHR value.'
        : 'The other ' + nfInt.format(rest) + ' are missing WtHR (' + nfInt.format(PL.people - PL.n_y) + ' people) or a value for a selected control.')));
    if (smallCount) {
      warnEl.hidden = false;
      warnEl.textContent = '⚠ ' + smallCount + ' of ' + totalGroups + ' ' + what + ' contain fewer than ' + PL.small +
        ' people, so they can swing a lot. They are drawn ' + (what === 'points' ? 'hollow' : 'with a dashed outline and a warning mark') + '; hover for the group size.';
    } else {
      warnEl.hidden = true;
    }
  }

  /* --- line plot: average WtHR across the bins of a continuous control --- */
  var lineX = $('#line-x'), lineSplit = $('#line-split'), lineChart = $('#line-chart');
  var lineKeys = Object.keys(PL.line);
  lineKeys.forEach(function (k) { lineX.appendChild(option(k, PL.line[k].title)); });
  function lineAllowed() {
    return Object.keys(PL.cats).filter(function (k) { return !(lineX.value === 'RIDAGEYR' && k === 'AGEG'); });
  }
  var lineWidth = 0;
  function drawLine() {
    hideTip();
    var entry = PL.line[lineX.value];
    var split = lineSplit.value;
    var sp = entry.splits[split];
    $('#line-pill').textContent = nfInt.format(PL.n_y) + ' people with WtHR';
    drawLegend($('#line-legend'), sp.levels.map(function (l) { return l.label; }), split);

    var W = Math.max(320, Math.round(lineChart.clientWidth || 880));
    lineWidth = lineChart.clientWidth;
    var H = Math.round(Math.min(440, Math.max(300, W * 0.46)));
    var m = { t: 18, r: 18, b: 74, l: 58 };
    var iw = W - m.l - m.r, ih = H - m.t - m.b;
    var nb = entry.bins.length;
    var yOf = function (v) { return m.t + ih - (v - LINE_Y.lo) / (LINE_Y.hi - LINE_Y.lo) * ih; };
    var xOf = function (i) { return m.l + (nb === 1 ? iw / 2 : 0.5 * iw / nb + i * (iw - iw / nb) / (nb - 1)); };

    var svg = s('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img',
      'aria-label': 'Average WtHR by ' + entry.title + (split === 'none' ? '' : ', split by ' + splitTitle(split)) });
    yAxisFor(svg, m, W, H, LINE_Y, ih, yOf);

    // x axis: one tick per bin, equal spacing
    var axis = s('g', { 'class': 'axis' });
    axis.appendChild(s('line', { x1: m.l, x2: W - m.r, y1: m.t + ih, y2: m.t + ih }));
    var every = (iw / nb) < 66 ? 2 : 1;
    entry.bins.forEach(function (b, i) {
      axis.appendChild(s('line', { x1: xOf(i), x2: xOf(i), y1: m.t + ih, y2: m.t + ih + 5 }));
      if (i % every === 0) axis.appendChild(s('text', { x: xOf(i), y: m.t + ih + 21, 'text-anchor': 'middle' }, b.label));
    });
    var sub = lineX.value === 'RIDAGEYR' ? '5-year age bands' : 'equal-sized groups of people';
    axis.appendChild(s('text', { 'class': 'title', x: m.l + iw / 2, y: H - 22, 'text-anchor': 'middle' }, entry.title + ' (' + entry.unit + ')'));
    axis.appendChild(s('text', { 'class': 'sub', x: m.l + iw / 2, y: H - 6, 'text-anchor': 'middle' }, sub));
    svg.appendChild(axis);

    var clipId = 'clip-line';
    var defs = s('defs');
    var cp = s('clipPath', { id: clipId });
    cp.appendChild(s('rect', { x: m.l, y: m.t, width: iw, height: ih }));
    defs.appendChild(cp);
    svg.appendChild(defs);

    var small = 0, total = 0;
    var layer = s('g', { 'clip-path': 'url(#' + clipId + ')' });
    sp.levels.forEach(function (lv) {
      var col = colourFor(split, lv.label);
      if (split === 'none') { // shade the middle 50% of people when there is a single line
        var up = lv.points.map(function (p) { return xOf(p.i) + ',' + yOf(p.q3); });
        var dn = lv.points.slice().reverse().map(function (p) { return xOf(p.i) + ',' + yOf(p.q1); });
        layer.appendChild(s('polygon', { 'class': 'band', points: up.concat(dn).join(' '), fill: col }));
      }
      var d = lv.points.map(function (p, k) { return (k ? 'L' : 'M') + xOf(p.i).toFixed(1) + ' ' + yOf(p.mean).toFixed(1); }).join(' ');
      layer.appendChild(s('path', { 'class': 'line-path', d: d, stroke: col }));
    });
    svg.appendChild(layer);

    var pts = s('g');
    sp.levels.forEach(function (lv) {
      var col = colourFor(split, lv.label);
      lv.points.forEach(function (p) {
        total++;
        var isSmall = p.n < PL.small;
        if (isSmall) small++;
        var c = s('circle', { 'class': 'pt' + (isSmall ? ' small' : ''), cx: xOf(p.i), cy: yOf(p.mean), r: 5, stroke: col, fill: isSmall ? '#fff' : col });
        var hit = s('circle', { 'class': 'hit', cx: xOf(p.i), cy: yOf(p.mean), r: 13 });
        var lines = ['Average WtHR ' + f3(p.mean), nfInt.format(p.n) + (p.n === 1 ? ' person' : ' people'), 'Middle 50% of people: ' + f2(p.q1) + ' to ' + f2(p.q3)];
        if (isSmall) lines.push({ text: '⚠ Small group (under ' + PL.small + ' people). Interpret with caution.', warn: true });
        var title = (split === 'none' ? '' : lv.label + ' · ') + entry.title + ' ' + entry.bins[p.i].label;
        hit.addEventListener('pointermove', function (e) { showTip(e, title, lines); });
        hit.addEventListener('pointerleave', hideTip);
        pts.appendChild(c);
        pts.appendChild(hit);
      });
    });
    svg.appendChild(pts);

    clear(lineChart);
    lineChart.appendChild(svg);
    notes($('#line-note'), $('#line-warn'), sp.used, small, total, 'points');
  }
  lineX.addEventListener('change', function () { fillSplit(lineSplit, lineAllowed()); drawLine(); });
  lineSplit.addEventListener('change', drawLine);

  /* --- box plot: WtHR distribution across the groups of a categorical control --- */
  var boxX = $('#box-x'), boxSplit = $('#box-split'), boxChart = $('#box-chart');
  Object.keys(PL.box).forEach(function (k) { boxX.appendChild(option(k, PL.box[k].title)); });
  function boxAllowed() { return Object.keys(PL.cats).filter(function (k) { return k !== boxX.value; }); }
  var boxWidth = 0;

  function wrapLabel(text, maxChars) {
    if (text.length <= maxChars) return [text];
    var words = text.split(' '), a = '', b = '';
    words.forEach(function (w) { if ((a + ' ' + w).trim().length <= maxChars || !a) a = (a + ' ' + w).trim(); else b = (b + ' ' + w).trim(); });
    return b ? [a, b] : [a];
  }

  function drawBox() {
    hideTip();
    var key = boxX.value, split = boxSplit.value;
    var entry = PL.box[key], sp = entry.splits[split];
    $('#box-pill').textContent = nfInt.format(PL.n_y) + ' people with WtHR';
    var levelsSeen = [];
    sp.cats.forEach(function (c) { c.groups.forEach(function (g) { if (levelsSeen.indexOf(g.level) < 0) levelsSeen.push(g.level); }); });
    drawLegend($('#box-legend'), split === 'none' ? [] : PL.cats[split].levels.filter(function (l) { return levelsSeen.indexOf(l) >= 0; }), split);

    var W = Math.max(320, Math.round(boxChart.clientWidth || 880));
    boxWidth = boxChart.clientWidth;
    var H = Math.round(Math.min(480, Math.max(320, W * 0.5)));
    var m = { t: 18, r: 18, b: 64, l: 58 };
    var iw = W - m.l - m.r, ih = H - m.t - m.b;
    var nc = sp.cats.length, bw = iw / nc;
    var yOf = function (v) { return m.t + ih - (v - BOX_Y.lo) / (BOX_Y.hi - BOX_Y.lo) * ih; };

    var svg = s('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img',
      'aria-label': 'WtHR box plots by ' + entry.title + (split === 'none' ? '' : ', split by ' + splitTitle(split)) });
    yAxisFor(svg, m, W, H, BOX_Y, ih, yOf);

    var axis = s('g', { 'class': 'axis' });
    axis.appendChild(s('line', { x1: m.l, x2: W - m.r, y1: m.t + ih, y2: m.t + ih }));
    var maxChars = Math.max(8, Math.floor(bw / 7.2));
    sp.cats.forEach(function (c, i) {
      var cx = m.l + bw * (i + 0.5);
      wrapLabel(c.label, maxChars).forEach(function (ln, k) {
        axis.appendChild(s('text', { x: cx, y: m.t + ih + 20 + k * 15, 'text-anchor': 'middle' }, ln));
      });
    });
    axis.appendChild(s('text', { 'class': 'title', x: m.l + iw / 2, y: H - 6, 'text-anchor': 'middle' }, entry.title));
    svg.appendChild(axis);

    var small = 0, total = 0;
    var g = s('g');
    sp.cats.forEach(function (c, i) {
      var k = c.groups.length;
      var slot = bw * 0.82 / (split === 'none' ? 1 : levelsSeen.length);
      var boxW = Math.min(slot * 0.78, 64);
      c.groups.forEach(function (grp) {
        total++;
        var slotIndex = split === 'none' ? 0 : levelsSeen.indexOf(grp.level);
        var nSlots = split === 'none' ? 1 : levelsSeen.length;
        var cx = m.l + bw * i + bw * 0.09 + slot * (slotIndex + 0.5);
        var col = colourFor(split, grp.level);
        var isSmall = grp.n < PL.small;
        if (isSmall) small++;
        var grpG = s('g', { 'class': 'bx' + (isSmall ? ' small' : '') });
        grp.out.forEach(function (o) {
          grpG.appendChild(s('circle', { 'class': 'outlier', cx: cx, cy: yOf(o), r: 2.6, fill: col }));
        });
        grpG.appendChild(s('line', { 'class': 'whisker', x1: cx, x2: cx, y1: yOf(grp.hi), y2: yOf(grp.q3), stroke: col }));
        grpG.appendChild(s('line', { 'class': 'whisker', x1: cx, x2: cx, y1: yOf(grp.q1), y2: yOf(grp.lo), stroke: col }));
        grpG.appendChild(s('line', { 'class': 'whisker', x1: cx - boxW * 0.28, x2: cx + boxW * 0.28, y1: yOf(grp.hi), y2: yOf(grp.hi), stroke: col }));
        grpG.appendChild(s('line', { 'class': 'whisker', x1: cx - boxW * 0.28, x2: cx + boxW * 0.28, y1: yOf(grp.lo), y2: yOf(grp.lo), stroke: col }));
        grpG.appendChild(s('rect', { 'class': 'boxrect', x: cx - boxW / 2, y: yOf(grp.q3), width: boxW,
          height: Math.max(yOf(grp.q1) - yOf(grp.q3), 1.5), rx: 3, fill: col, stroke: col }));
        grpG.appendChild(s('line', { 'class': 'median', x1: cx - boxW / 2, x2: cx + boxW / 2, y1: yOf(grp.med), y2: yOf(grp.med) }));
        if (isSmall) grpG.appendChild(s('text', { 'class': 'warn-mark', x: cx, y: Math.max(yOf(Math.max(grp.hi, grp.out.length ? Math.max.apply(null, grp.out) : 0)) - 7, m.t + 10), 'text-anchor': 'middle' }, '⚠'));
        var hit = s('rect', { 'class': 'hit', x: cx - Math.max(boxW, 22) / 2 - 4, y: m.t, width: Math.max(boxW, 22) + 8, height: ih });
        var lines = [nfInt.format(grp.n) + (grp.n === 1 ? ' person' : ' people'), 'Median WtHR ' + f3(grp.med),
          'Middle 50%: ' + f3(grp.q1) + ' to ' + f3(grp.q3), 'Typical range: ' + f3(grp.lo) + ' to ' + f3(grp.hi)];
        if (grp.out.length) lines.push(grp.out.length + ' unusual value' + (grp.out.length === 1 ? '' : 's') + ' (dots)');
        if (isSmall) lines.push({ text: '⚠ Small group (under ' + PL.small + ' people). Interpret with caution.', warn: true });
        var title = (split === 'none' ? '' : grp.level + ' · ') + c.label;
        hit.addEventListener('pointermove', function (e) { showTip(e, title, lines); });
        hit.addEventListener('pointerleave', hideTip);
        grpG.appendChild(hit);
        g.appendChild(grpG);
      });
    });
    svg.appendChild(g);

    clear(boxChart);
    boxChart.appendChild(svg);
    notes($('#box-note'), $('#box-warn'), sp.used, small, total, 'boxes');
    if (key === 'RIDRETH3' || split === 'RIDRETH3') $('#box-note').appendChild(document.createTextNode(' NH = non-Hispanic.'));
  }
  boxX.addEventListener('change', function () { fillSplit(boxSplit, boxAllowed()); drawBox(); });
  boxSplit.addEventListener('change', drawBox);

  // Small "how to read a box" key
  (function boxKey() {
    var box = $('#box-key');
    var svg = s('svg', { viewBox: '0 0 96 92', width: 96, height: 92, role: 'img', 'aria-label': 'How to read a box' });
    svg.appendChild(s('line', { 'class': 'whisker', x1: 30, x2: 30, y1: 6, y2: 86, stroke: '#566274' }));
    svg.appendChild(s('line', { 'class': 'whisker', x1: 22, x2: 38, y1: 6, y2: 6, stroke: '#566274' }));
    svg.appendChild(s('line', { 'class': 'whisker', x1: 22, x2: 38, y1: 86, y2: 86, stroke: '#566274' }));
    svg.appendChild(s('rect', { 'class': 'boxrect', x: 12, y: 28, width: 36, height: 38, rx: 3, fill: '#8aa0b8', stroke: '#566274' }));
    svg.appendChild(s('line', { 'class': 'median', x1: 12, x2: 48, y1: 46, y2: 46 }));
    svg.appendChild(s('circle', { 'class': 'outlier', cx: 30, cy: 0.5, r: 2.6, fill: '#566274' }));
    box.appendChild(svg);
    var txt = h('div', 'box-key-text');
    txt.appendChild(h('strong', null, 'How to read a box'));
    [['Line in the box', 'the median: half of the people are above it and half below.'],
     ['Box', 'the middle 50% of people.'],
     ['Whiskers', 'the typical range of the rest.'],
     ['Dots', 'unusual values, far from the rest.']].forEach(function (r) {
      var p = h('p');
      p.appendChild(h('b', null, r[0] + ': '));
      p.appendChild(document.createTextNode(r[1]));
      txt.appendChild(p);
    });
    box.appendChild(txt);
  })();

  function redrawPlots() {
    if (lineChart.clientWidth && Math.abs(lineChart.clientWidth - lineWidth) > 8) drawLine();
    if (boxChart.clientWidth && Math.abs(boxChart.clientWidth - boxWidth) > 8) drawBox();
  }

  /* start on Demographics > RIAGENDR (Sex) */
  var startGroup = 'Demographics (controls)';
  selGroup.value = D.groups.some(function (g) { return g.name === startGroup; }) ? startGroup : D.groups[0].name;
  fillColumns(selGroup.value, 'RIAGENDR');
  renderColumn(selCol.value);

  /* WtHR plots: start on Age (line) and Sex (box), no split */
  lineX.value = 'RIDAGEYR'; fillSplit(lineSplit, lineAllowed()); drawLine();
  boxX.value = 'RIAGENDR'; fillSplit(boxSplit, boxAllowed()); drawBox();
  (onShow.eda = onShow.eda || []).push(function () { redrawPlots(); });

  /* open the tab named in the address (#engineering, #eda, ...) or the first one */
  selectTab(location.hash.replace('#', '') || 'overview');
})();
