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
  var SINGLE = '#E57200';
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


  /* ---------- static plots (data from assets/eda_extra.js) ---------- */
  var X = window.NHANES_EXTRA;
  var statics = [];
  function regStatic(tab, el, draw) { statics.push({ tab: tab, el: el, draw: draw, w: 0 }); }
  function paintStatic(o) {
    var w = Math.round(o.el.clientWidth);
    if (!w || Math.abs(w - o.w) <= 8) return;
    o.w = w; clear(o.el);
    var MINW = 620, dw = Math.max(w, MINW);
    o.draw(o.el, dw);
    var sv = o.el.querySelector('svg');
    if (sv && dw > w) { sv.style.width = dw + 'px'; sv.style.maxWidth = 'none'; o.el.classList.add('scroll-x'); } else o.el.classList.remove('scroll-x');
  }
  function paintAll(tab) { statics.forEach(function (o) { if (!tab || o.tab === tab) paintStatic(o); }); }
  function lin(d0, d1, r0, r1) { return function (v) { return r0 + (v - d0) / (d1 - d0) * (r1 - r0); }; }
  function svgRoot(W, H, label) {
    return s('svg', { viewBox: '0 0 ' + W + ' ' + H, width: W, height: H, role: 'img', 'aria-label': label });
  }
  function range(a, b, step) { var o = []; for (var v = a; v <= b + 1e-9; v += step) o.push(Math.round(v * 1e6) / 1e6); return o; }
  function plain(f) {
    var c = D.columns[f + '_P1K'];
    return c && c.desc ? c.desc.replace(/,? per 1,000 kcal\.?$/, '').replace(/\.$/, '') : '';
  }
  var BLUE = '#3b6ea8', ORANGE = '#e69f00';
  var STOPS = ['#053061', '#2166ac', '#4393c3', '#92c5de', '#d1e5f0', '#f7f7f7', '#fddbc7', '#f4a582', '#d6604d', '#b2182b', '#67001f'];
  function hex(c) { return [1, 3, 5].map(function (i) { return parseInt(c.substr(i, 2), 16); }); }
  function rdbu(t) { // t in [-1, 1], blue (negative) to red (positive)
    t = Math.max(-1, Math.min(1, t));
    var p = (t + 1) / 2 * (STOPS.length - 1), i = Math.min(STOPS.length - 2, Math.floor(p)), f = p - i;
    var a = hex(STOPS[i]), b = hex(STOPS[i + 1]);
    return 'rgb(' + a.map(function (v, k) { return Math.round(v + (b[k] - v) * f); }).join(',') + ')';
  }
  function luminous(t) { return Math.abs(t) > 0.6; } // white text on dark cells

  // grid lines + labelled axis helpers
  function newAxes(svg) {
    var gr = s('g', { 'class': 'grid' }), ax = s('g', { 'class': 'axis' });
    svg.appendChild(gr); svg.appendChild(ax);
    return {
      x: function (sx, ticks, y0, y1, lab) {
        ticks.forEach(function (t) {
          gr.appendChild(s('line', { x1: sx(t), x2: sx(t), y1: y0, y2: y1 }));
          ax.appendChild(s('text', { x: sx(t), y: y1 + 18, 'text-anchor': 'middle' }, lab ? lab(t) : String(t)));
        });
      },
      y: function (sy, ticks, x0, x1, lab) {
        ticks.forEach(function (t) {
          gr.appendChild(s('line', { x1: x0, x2: x1, y1: sy(t), y2: sy(t) }));
          ax.appendChild(s('text', { x: x0 - 9, y: sy(t) + 4, 'text-anchor': 'end' }, lab ? lab(t) : String(t)));
        });
      },
      xTitle: function (x, y, text) { ax.appendChild(s('text', { 'class': 'title', x: x, y: y, 'text-anchor': 'middle' }, text)); },
      yTitle: function (x, y, text) { ax.appendChild(s('text', { 'class': 'title', transform: 'translate(' + x + ',' + y + ') rotate(-90)', 'text-anchor': 'middle' }, text)); }
    };
  }
  function tipOn(node, title, lines) {
    node.addEventListener('pointermove', function (e) { showTip(e, title, lines); });
    node.addEventListener('pointerleave', hideTip);
  }

  /* --- group cohesion (Data Engineering) --- */
  function drawCohesion(el, W) {
    var rows = X.cohesion, rh = 28, m = { l: 150, r: 52, t: 30, b: 50 }, H = m.t + rows.length * rh + m.b;
    var svg = svgRoot(W, H, 'Bar chart: average correlation within each group of features'), A = newAxes(svg);
    var sx = lin(0, 1, m.l, W - m.r);
    A.x(sx, range(0, 1, 0.2), m.t, H - m.b, function (t) { return t.toFixed(1); });
    A.xTitle((m.l + W - m.r) / 2, H - 8, 'Mean within-group Spearman ρ');
    svg.appendChild(s('line', { 'class': 'dash-line', x1: sx(0.6), x2: sx(0.6), y1: m.t - 6, y2: H - m.b }));
    svg.appendChild(s('text', { 'class': 'dash-label', x: sx(0.6) + 6, y: m.t - 12 }, '0.6: collapse cut-off'));
    rows.forEach(function (r, i) {
      var y = m.t + i * rh, hl = r.v >= 0.6;
      svg.appendChild(s('text', { 'class': 'row-label', x: m.l - 10, y: y + rh / 2 + 4, 'text-anchor': 'end' }, r.g));
      var bar = s('rect', { 'class': 'bar-hit ' + (hl ? 'bar-hl' : 'bar-base'), x: m.l, y: y + 4, width: sx(r.v) - m.l, height: rh - 8, rx: 3 });
      tipOn(bar, r.g, [r.n + ' features', 'Mean pairwise ρ = ' + r.v.toFixed(2), hl ? 'Collapsed into one column' : 'Parts kept separate']);
      svg.appendChild(bar);
      svg.appendChild(s('text', { 'class': 'val-text', x: sx(r.v) + 7, y: y + rh / 2 + 4 }, r.v.toFixed(2)));
    });
    el.appendChild(svg);
  }
  regStatic('engineering', $('#coh-chart'), drawCohesion);

  /* --- 83 x 83 Spearman heatmap (canvas) --- */
  var GROUP_COL = { 'Nutrient': '#232D4B', 'Food group': '#E57200', 'Flavonoid': '#56B4E9' };
  var GROUP_NAME = { 'Nutrient': 'Nutrients', 'Food group': 'Food groups', 'Flavonoid': 'Flavonoids' };
  function drawHeat(el, W) {
    var HM = X.heat, n = HM.names.length, ml = 112, mt = 112, mr = 90;
    var cell = Math.max(4, Math.min(12, Math.floor((W - ml - mr) / n)));
    var cw = ml + n * cell + mr, ch = mt + n * cell + 34, dpr = window.devicePixelRatio || 1;
    var cv = document.createElement('canvas');
    cv.width = Math.round(cw * dpr); cv.height = Math.round(ch * dpr);
    cv.style.width = cw + 'px'; cv.style.height = ch + 'px';
    cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', 'Heatmap of Spearman correlations between the 83 predictors');
    var g = cv.getContext('2d'); g.scale(dpr, dpr);
    g.fillStyle = '#fff'; g.fillRect(0, 0, cw, ch);
    for (var i = 0; i < n; i++) for (var j = 0; j < n; j++) {
      g.fillStyle = rdbu(HM.rho[i][j] / 100);
      g.fillRect(ml + j * cell, mt + i * cell, cell, cell);
    }
    // group separators, strips and names
    var starts = [], k = 0;
    while (k < n) { var e = k; while (e < n && HM.groups[e] === HM.groups[k]) e++; starts.push([k, e, HM.groups[k]]); k = e; }
    g.strokeStyle = '#fff'; g.lineWidth = 2;
    starts.forEach(function (b, idx) {
      if (idx) {
        g.beginPath(); g.moveTo(ml, mt + b[0] * cell); g.lineTo(ml + n * cell, mt + b[0] * cell); g.stroke();
        g.beginPath(); g.moveTo(ml + b[0] * cell, mt); g.lineTo(ml + b[0] * cell, mt + n * cell); g.stroke();
      }
      g.fillStyle = GROUP_COL[b[2]];
      g.fillRect(ml - 8, mt + b[0] * cell, 5, (b[1] - b[0]) * cell - 1);
      g.fillRect(ml + b[0] * cell, mt - 8, (b[1] - b[0]) * cell - 1, 5);
    });
    g.fillStyle = '#334155'; g.font = (cell >= 10 ? 9.5 : 8) + 'px -apple-system, "Segoe UI", Roboto, Arial, sans-serif';
    g.textBaseline = 'middle'; g.textAlign = 'right';
    HM.names.forEach(function (nm, i) { g.fillText(nm, ml - 14, mt + i * cell + cell / 2); });
    g.textAlign = 'left';
    HM.names.forEach(function (nm, j) {
      g.save(); g.translate(ml + j * cell + cell / 2, mt - 14); g.rotate(-Math.PI / 2); g.fillText(nm, 0, 0); g.restore();
    });
    // group names above the strips would collide with the labels, so they sit under the plot
    g.font = '700 12px -apple-system, "Segoe UI", Roboto, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    starts.forEach(function (b) {
      g.fillStyle = GROUP_COL[b[2]];
      g.fillText(GROUP_NAME[b[2]], ml + (b[0] + b[1]) / 2 * cell, mt + n * cell + 20);
    });
    // colour bar
    var bx = ml + n * cell + 26, bh = Math.min(240, n * cell), by = mt;
    for (var y = 0; y < bh; y++) { g.fillStyle = rdbu(1 - 2 * y / (bh - 1)); g.fillRect(bx, by + y, 12, 1); }
    g.fillStyle = '#334155'; g.font = '11px -apple-system, "Segoe UI", Roboto, Arial, sans-serif'; g.textAlign = 'left'; g.textBaseline = 'middle';
    [[1, '+1'], [0, '0'], [-1, '−1']].forEach(function (t) { g.fillText(t[1], bx + 18, by + (1 - t[0]) / 2 * (bh - 1)); });
    g.save(); g.translate(bx + 48, by + bh / 2); g.rotate(Math.PI / 2); g.textAlign = 'center'; g.fillText('Spearman ρ', 0, 0); g.restore();
    // hover
    var wrap = h('div'); wrap.style.cssText = 'position:relative;display:inline-block;';
    var cur = h('div'); cur.style.cssText = 'position:absolute;pointer-events:none;border:2px solid #111;display:none;box-sizing:border-box;';
    wrap.appendChild(cv); wrap.appendChild(cur); el.appendChild(wrap);
    cv.addEventListener('pointermove', function (e) {
      var r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
      var j = Math.floor((x - ml) / cell), i = Math.floor((y - mt) / cell);
      if (i < 0 || j < 0 || i >= n || j >= n) { cur.style.display = 'none'; hideTip(); return; }
      cur.style.display = 'block';
      cur.style.left = (ml + j * cell) + 'px'; cur.style.top = (mt + i * cell) + 'px'; cur.style.width = cell + 'px'; cur.style.height = cell + 'px';
      var a = HM.names[i], b = HM.names[j], da = plain(a), db = plain(b);
      var lines = [a === b ? 'Same predictor (ρ = 1)' : 'Spearman ρ = ' + (HM.rho[i][j] / 100).toFixed(2)];
      if (da) lines.push(a + ': ' + da); if (db && b !== a) lines.push(b + ': ' + db);
      showTip(e, a + ' × ' + b, lines);
    });
    cv.addEventListener('pointerleave', function () { cur.style.display = 'none'; hideTip(); });
  }
  regStatic('eda', $('#heat-chart'), drawHeat);

  /* --- VIF bars --- */
  function dashAt(svg, sx, vals, y0, y1) {
    vals.forEach(function (v) {
      svg.appendChild(s('line', { 'class': 'dash-line', x1: sx(v), x2: sx(v), y1: y0, y2: y1 }));
      svg.appendChild(s('text', { 'class': 'dash-label', x: sx(v), y: y0 - 6, 'text-anchor': 'middle' }, String(v)));
    });
  }
  function drawVifBars(el, W) {
    var rows = X.vif.all.slice(0, 25), rh = 22, m = { l: 122, r: 44, t: 26, b: 48 }, H = m.t + rows.length * rh + m.b;
    var svg = svgRoot(W, H, 'Bar chart of the 25 highest VIFs'), A = newAxes(svg), sx = lin(0, 15, m.l, W - m.r);
    A.x(sx, range(0, 14, 2), m.t, H - m.b);
    A.xTitle((m.l + W - m.r) / 2, H - 8, 'VIF');
    dashAt(svg, sx, [5, 10], m.t, H - m.b);
    rows.forEach(function (r, i) {
      var y = m.t + i * rh;
      svg.appendChild(s('text', { 'class': 'row-label small', x: m.l - 8, y: y + rh / 2 + 4, 'text-anchor': 'end' }, r.f));
      var bar = s('rect', { 'class': 'bar-hit ' + (r.v > 10 ? 'bar-orange' : 'bar-blue'), x: m.l, y: y + 3, width: sx(r.v) - m.l, height: rh - 6, rx: 2 });
      var d = plain(r.f); tipOn(bar, r.f, ['VIF = ' + r.v.toFixed(1)].concat(d ? [d] : []));
      svg.appendChild(bar);
      svg.appendChild(s('text', { 'class': 'val-text', x: sx(r.v) + 6, y: y + rh / 2 + 4 }, r.v.toFixed(1)));
    });
    el.appendChild(svg);
  }
  regStatic('eda', $('#vif-bars'), drawVifBars);

  /* --- VIF histogram (log x) --- */
  function drawVifHist(el, W) {
    var E = X.vif.edges, C = X.vif.counts, m = { l: 52, r: 18, t: 26, b: 48 }, H = 26 + 25 * 22 + 48;
    var ymax = Math.ceil(Math.max.apply(null, C) / 2) * 2;
    var svg = svgRoot(W, H, 'Histogram of VIF across the 83 predictors'), A = newAxes(svg);
    var lg = Math.log, sx = function (v) { return m.l + lg(v) / lg(E[E.length - 1]) * (W - m.l - m.r); };
    var sy = lin(0, ymax, H - m.b, m.t);
    A.y(sy, range(0, ymax, 2), m.l, W - m.r);
    A.x(sx, [1, 2, 5, 10], m.t, H - m.b);
    A.xTitle((m.l + W - m.r) / 2, H - 8, 'VIF (log scale)');
    A.yTitle(14, (m.t + H - m.b) / 2, 'Predictors');
    C.forEach(function (c, i) {
      if (!c) return;
      var r = s('rect', { 'class': 'hist-bar bar-hit', x: sx(E[i]), y: sy(c), width: Math.max(1, sx(E[i + 1]) - sx(E[i])), height: sy(0) - sy(c) });
      tipOn(r, c + (c === 1 ? ' predictor' : ' predictors'), 'VIF from ' + E[i].toFixed(1) + ' to ' + E[i + 1].toFixed(1));
      svg.appendChild(r);
    });
    dashAt(svg, sx, [5, 10], m.t, H - m.b);
    el.appendChild(svg);
  }
  regStatic('eda', $('#vif-hist'), drawVifHist);

  /* --- PCA: variance per component + cumulative --- */
  function drawScree(el, W) {
    var v = X.pca.var.slice(0, 20), m = { l: 56, r: 14, t: 16, b: 50 }, H = 330;
    var svg = svgRoot(W, H, 'Variance explained by each of the first 20 components'), A = newAxes(svg);
    var sx = lin(0.4, 20.6, m.l, W - m.r), sy = lin(0, 16, H - m.b, m.t);
    A.y(sy, range(0, 16, 4), m.l, W - m.r);
    A.x(sx, [1, 5, 10, 15, 20], m.t, H - m.b);
    A.xTitle((m.l + W - m.r) / 2, H - 8, 'Component');
    A.yTitle(14, (m.t + H - m.b) / 2, 'Variance explained (%)');
    var bw = (sx(1.5) - sx(0.5)) * 0.8;
    v.forEach(function (d, i) {
      var r = s('rect', { 'class': 'bar-hit bar-blue', x: sx(i + 1) - bw / 2, y: sy(d), width: bw, height: sy(0) - sy(d), rx: 2 });
      tipOn(r, 'PC' + (i + 1), d.toFixed(1) + '% of the variance');
      svg.appendChild(r);
    });
    el.appendChild(h('p', 'plot-note', 'First 20 components'));
    el.insertBefore(svg, el.firstChild);
  }
  function drawCum(el, W) {
    var v = X.pca.var, m = { l: 56, r: 14, t: 16, b: 50 }, H = 330, cum = [], c = 0;
    v.forEach(function (d) { c += d; cum.push(c); });
    var svg = svgRoot(W, H, 'Cumulative variance explained by the components'), A = newAxes(svg);
    var sx = lin(0, v.length, m.l, W - m.r), sy = lin(0, 100, H - m.b, m.t);
    A.y(sy, range(0, 100, 20), m.l, W - m.r);
    A.x(sx, [0, 20, 40, 60, 80], m.t, H - m.b);
    A.xTitle((m.l + W - m.r) / 2, H - 8, 'Number of components');
    A.yTitle(14, (m.t + H - m.b) / 2, 'Cumulative variance (%)');
    svg.appendChild(s('path', { 'class': 'series-line', stroke: BLUE, d: cum.map(function (d, i) { return (i ? 'L' : 'M') + sx(i + 1).toFixed(1) + ' ' + sy(d).toFixed(1); }).join('') }));
    var bw = (sx(1) - sx(0));
    cum.forEach(function (d, i) {
      var r = s('rect', { 'class': 'hit', x: sx(i + 1) - bw / 2, y: m.t, width: bw, height: H - m.t - m.b });
      tipOn(r, i + 1 + (i ? ' components' : ' component'), d.toFixed(1) + '% of the variance explained');
      svg.appendChild(r);
    });
    el.appendChild(svg);
    el.appendChild(h('p', 'plot-note', 'All 83 components, running total'));
  }
  regStatic('eda', $('#pca-scree'), drawScree);
  regStatic('eda', $('#pca-cum'), drawCum);

  /* --- PC1 / PC2 loading cards --- */
  (function () {
    var box = $('#pc-cards');
    var info = [
      ['PC1', 'Plant-rich vs. processed', 'High scorers eat more of the plant block: magnesium, potassium, fiber, folate and copper. Low scorers eat more added sugars, solid fats, saturated fat and refined grains. It reads as a diet-quality axis.'],
      ['PC2', 'Animal-sourced vs. plant compounds', 'High scorers eat more animal-sourced nutrients: B12, cholesterol, protein, vitamin D and selenium. Low scorers get more plant compounds such as the flavonoids quercetin and kaempferol, plus fiber.']
    ];
    info.forEach(function (it) {
      var pc = X.pca[it[0]], card = h('div', 'mini');
      card.appendChild(h('h4', null, it[0] + ' (' + X.pca.var[+it[0].slice(2) - 1].toFixed(1) + '%): ' + it[1]));
      card.appendChild(h('p', null, it[2]));
      [['hi', 'Pushes score up', pc.pos], ['lo', 'Pushes score down', pc.neg]].forEach(function (r) {
        var row = h('div', 'load-row');
        row.appendChild(h('strong', null, r[1] + ':'));
        r[2].slice(0, 5).forEach(function (p) {
          var c = h('span', 'lchip ' + r[0], p[0] + ' ' + (p[1] > 0 ? '+' : '−') + Math.abs(p[1]).toFixed(2));
          c.title = plain(p[0]) || p[0];
          row.appendChild(c);
        });
        card.appendChild(row);
      });
      box.appendChild(card);
    });
  })();

  /* --- diet quality by age / education --- */
  var EDU_SHORT = ['< 9th grade', '9–11th grade', 'HS / GED', 'Some college', 'College grad+'];
  (function () {
    var lg = $('#dq-legend');
    lg.appendChild(h('span', 'legend-title', 'Sex:'));
    [['Male', BLUE], ['Female', ORANGE]].forEach(function (p) {
      var it = h('span', 'legend-item'), sw = h('span', 'legend-swatch'); sw.style.background = p[1];
      it.appendChild(sw); it.appendChild(document.createTextNode(p[0])); lg.appendChild(it);
    });
  })();
  function drawDQ(mode) {
    return function (el, W) {
      var m = { l: 58, r: 16, t: 14, b: 58 }, H = 340, svg = svgRoot(W, H, 'Diet quality by ' + (mode === 'age' ? 'age' : 'education') + ' and sex'), A = newAxes(svg);
      var sy = lin(-0.7, 0.7, H - m.b, m.t), sx;
      A.y(sy, range(-0.6, 0.6, 0.2), m.l, W - m.r, function (t) { return (t > 0 ? '+' : t < 0 ? '−' : '') + Math.abs(t).toFixed(1); });
      A.yTitle(14, (m.t + H - m.b) / 2, 'Diet quality (PC1, SD)');
      if (mode === 'age') {
        sx = lin(20, 80, m.l + 6, W - m.r - 6);
        A.x(sx, range(20, 80, 10), m.t, H - m.b);
        A.xTitle((m.l + W - m.r) / 2, H - 8, 'Age (years; 80 = 80+)');
      } else {
        sx = lin(-0.4, 4.4, m.l, W - m.r);
        A.x(sx, [0, 1, 2, 3, 4], m.t, H - m.b, function (t) { return EDU_SHORT[t]; });
        A.xTitle((m.l + W - m.r) / 2, H - 8, 'Education');
      }
      svg.appendChild(s('line', { 'class': 'dash-line', x1: m.l, x2: W - m.r, y1: sy(0), y2: sy(0), stroke: '#888' }));
      [['Male', BLUE], ['Female', ORANGE]].forEach(function (p) {
        var pts = mode === 'age' ? X.dq.age[p[0]].map(function (d) { return [d[0], d[1]]; }) : X.dq.edu[p[0]].map(function (d, i) { return [i, d]; });
        svg.appendChild(s('path', { 'class': 'series-line', stroke: p[1], d: pts.map(function (d, i) { return (i ? 'L' : 'M') + sx(d[0]).toFixed(1) + ' ' + sy(d[1]).toFixed(1); }).join('') }));
        pts.forEach(function (d, i) {
          var c = s('circle', { 'class': 'dot-pt', cx: sx(d[0]), cy: sy(d[1]), r: 5, fill: p[1] });
          c.style.cursor = 'pointer';
          var where = mode === 'age' ? 'Ages ' + (d[0] - 2.5) + '–' + (d[0] + 2.0) : X.dq.edu_levels[i];
          tipOn(c, p[0] + ', ' + where, 'Average diet quality: ' + (d[1] > 0 ? '+' : '−') + Math.abs(d[1]).toFixed(2) + ' SD');
          svg.appendChild(c);
        });
      });
      el.appendChild(svg);
    };
  }
  regStatic('eda', $('#dq-age'), drawDQ('age'));
  regStatic('eda', $('#dq-edu'), drawDQ('edu'));

  /* --- elbow --- */
  function drawElbow(el, W) {
    var E = X.elbow, m = { l: 64, r: 24, t: 20, b: 52 }, H = 360;
    var svg = svgRoot(W, H, 'Elbow plot: within-cluster variation by number of clusters'), A = newAxes(svg);
    var sx = lin(0.7, 8.3, m.l, W - m.r), sy = lin(75, 101, H - m.b, m.t);
    A.y(sy, range(75, 100, 5), m.l, W - m.r);
    A.x(sx, range(1, 8, 1), m.t, H - m.b);
    A.xTitle((m.l + W - m.r) / 2, H - 8, 'Number of clusters (k)');
    A.yTitle(14, (m.t + H - m.b) / 2, 'Within-cluster variation (% of total)');
    svg.appendChild(s('path', { 'class': 'series-line', stroke: BLUE, d: E.map(function (d, i) { return (i ? 'L' : 'M') + sx(d.k).toFixed(1) + ' ' + sy(d.v).toFixed(1); }).join('') }));
    E.forEach(function (d) {
      var pick = d.k === 3;
      var c = s('circle', { 'class': 'dot-pt', cx: sx(d.k), cy: sy(d.v), r: pick ? 9 : 5.5, fill: pick ? '#E57200' : BLUE });
      c.style.cursor = 'pointer';
      tipOn(c, 'k = ' + d.k, [d.v.toFixed(1) + '% of total variation remains within clusters'].concat(pick ? ['Chosen: three readable diet patterns'] : []));
      svg.appendChild(c);
    });
    var k3 = E[2];
    svg.appendChild(s('text', { 'class': 'dash-label', x: sx(3) + 14, y: sy(k3.v) - 12, fill: '#b85a00', style: 'fill:#b85a00' }, 'k = 3 (chosen)'));
    el.appendChild(svg);
  }
  regStatic('eda', $('#elbow-chart'), drawElbow);

  /* --- cluster scatter --- */
  var CL = [['#E69F00', 'SAD-forward'], ['#56B4E9', 'Plant-forward'], ['#CC79A7', 'Animal-forward']];
  (function () {
    var lg = $('#cl-legend');
    CL.forEach(function (c, i) {
      var it = h('span', 'legend-item'), sw = h('span', 'legend-swatch'); sw.style.background = c[0]; sw.style.borderRadius = '50%';
      it.appendChild(sw); it.appendChild(document.createTextNode(c[1] + ' (n = ' + nfInt.format(X.clusters.sizes[i]) + ')')); lg.appendChild(it);
    });
  })();
  function drawScatter(el, W) {
    var C = X.clusters, m = { l: 62, r: 18, t: 14, b: 54 }, H = Math.max(360, Math.min(520, Math.round(W * 0.62)));
    var xs = C.pts.map(function (p) { return p[0]; }).concat(C.cent.map(function (p) { return p[0]; })), ys = C.pts.map(function (p) { return p[1]; });
    var x0 = Math.floor(Math.min.apply(null, xs) / 5) * 5, x1 = Math.ceil(Math.max.apply(null, xs) / 5) * 5;
    var y0 = Math.floor(Math.min.apply(null, ys) / 5) * 5, y1 = Math.ceil(Math.max.apply(null, ys) / 5) * 5;
    var svg = svgRoot(W, H, 'Scatter plot of people on the first two principal components, colored by cluster'), A = newAxes(svg);
    var sx = lin(x0, x1, m.l, W - m.r), sy = lin(y0, y1, H - m.b, m.t);
    A.x(sx, range(x0, x1, 5), m.t, H - m.b, function (t) { return t < 0 ? '−' + (-t) : String(t); });
    A.y(sy, range(y0, y1, 5), m.l, W - m.r, function (t) { return t < 0 ? '−' + (-t) : String(t); });
    A.xTitle((m.l + W - m.r) / 2, H - 8, 'PC1 (' + C.ev[0].toFixed(1) + '% of variance)');
    A.yTitle(14, (m.t + H - m.b) / 2, 'PC2 (' + C.ev[1].toFixed(1) + '% of variance)');
    var gd = s('g', { 'class': 'cl-dot' });
    C.pts.forEach(function (p) { gd.appendChild(s('circle', { cx: sx(p[0]).toFixed(1), cy: sy(p[1]).toFixed(1), r: 2.4, fill: CL[p[2]][0], 'fill-opacity': 0.4 })); });
    svg.appendChild(gd);
    C.cent.forEach(function (p, i) {
      var c = s('circle', { 'class': 'cl-cent', cx: sx(p[0]), cy: sy(p[1]), r: 9, fill: CL[i][0] });
      tipOn(c, CL[i][1], ['Cluster center', nfInt.format(C.sizes[i]) + ' people']);
      svg.appendChild(c);
    });
    el.appendChild(svg);
  }
  regStatic('eda', $('#cl-chart'), drawScatter);

  /* --- centroid heatmap --- */
  function drawCentroids(el, W) {
    var blocks = X.clusters.heat, rh = 25, gap = 10, m = { l: 150, t: 36 }, cw = Math.max(74, Math.min(130, Math.floor((W - m.l - 170) / 3)));
    var rows = blocks.reduce(function (a, b) { return a + b.rows.length; }, 0);
    var H = m.t + rows * rh + (blocks.length - 1) * gap + 78;
    var lim = 0; blocks.forEach(function (b) { b.rows.forEach(function (r) { for (var k = 1; k < 4; k++) lim = Math.max(lim, Math.abs(r[k])); }); });
    var svg = svgRoot(W, H, 'Heatmap of cluster centroids on selected features'), y = m.t;
    var defs = s('defs', {}), lgd = s('linearGradient', { id: 'cent-grad', x1: 0, x2: 1, y1: 0, y2: 0 });
    for (var q = 0; q <= 10; q++) lgd.appendChild(s('stop', { offset: q * 10 + '%', 'stop-color': rdbu(-1 + q / 5) }));
    defs.appendChild(lgd); svg.appendChild(defs);
    CL.forEach(function (c, i) { svg.appendChild(s('text', { 'class': 'col-head-text', x: m.l + cw * i + cw / 2, y: m.t - 12 }, c[1])); });
    blocks.forEach(function (b, bi) {
      var top = y;
      b.rows.forEach(function (r) {
        svg.appendChild(s('text', { 'class': 'row-label small', x: m.l - 10, y: y + rh / 2 + 4, 'text-anchor': 'end' }, r[0]));
        for (var k = 0; k < 3; k++) {
          var v = r[k + 1], t = v / lim;
          var rect = s('rect', { 'class': 'bar-hit', x: m.l + cw * k + 1, y: y + 1, width: cw - 2, height: rh - 2, fill: rdbu(t) });
          var d = plain(r[0]); tipOn(rect, r[0] + ', ' + CL[k][1], [(v > 0 ? '+' : '−') + Math.abs(v).toFixed(2) + ' SD from the overall mean'].concat(d ? [d] : []));
          svg.appendChild(rect);
          svg.appendChild(s('text', { 'class': 'cell-text', x: m.l + cw * k + cw / 2, y: y + rh / 2 + 1, fill: luminous(t) ? '#fff' : '#222' }, (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(2)));
        }
        y += rh;
      });
      svg.appendChild(s('line', { x1: m.l + 3 * cw + 12, x2: m.l + 3 * cw + 12, y1: top + 2, y2: y - 2, stroke: '#cfd8e3', 'stroke-width': 3, 'stroke-linecap': 'round' }));
      svg.appendChild(s('text', { 'class': 'block-label', x: m.l + 3 * cw + 24, y: (top + y) / 2 + 4 }, b.block));
      y += gap;
    });
    var lx = m.l, lw = Math.min(3 * cw, 300), ly = y + 8;
    svg.appendChild(s('rect', { x: lx, y: ly, width: lw, height: 12, fill: 'url(#cent-grad)', rx: 2 }));
    [[-lim, '−' + lim.toFixed(2)], [0, '0'], [lim, '+' + lim.toFixed(2)]].forEach(function (t, i) {
      svg.appendChild(s('text', { 'class': 'val-text', x: lx + lw * i / 2, y: ly + 28, 'text-anchor': i === 0 ? 'start' : i === 2 ? 'end' : 'middle' }, t[1]));
    });
    svg.appendChild(s('text', { 'class': 'val-text', x: lx + lw + 12, y: ly + 10 }, 'Centroid (SD from overall mean)'));
    el.appendChild(svg);
  }
  regStatic('eda', $('#cent-chart'), drawCentroids);

  /* --- diet associations by outcome --- */
  (function () {
    var AS = X.assoc, GREYL = '#8b97a8', ORG = '#E69F00';
    legendInto($('#as-legend'), [[GREYL, 'HbA1c'], [ORG, 'WtHR']]);
    regStatic('eda', $('#as-chart'), function (el, W) {
      var m = { l: 62, r: 20, t: 18, b: 54 }, H = 340, nb = AS.whtr.length;
      var mx = Math.max.apply(null, AS.whtr.concat(AS.hba1c));
      var svg = svgRoot(W, H, 'Distribution of adjusted correlations of diet features with HbA1c and WtHR'), A = newAxes(svg);
      var sx = lin(0, 0.13, m.l, W - m.r), sy = lin(0, 16, H - m.b, m.t);
      A.y(sy, range(0, 16, 4), m.l, W - m.r);
      A.x(sx, range(0, 0.12, 0.02), m.t, H - m.b, function (v) { return v.toFixed(2); });
      A.xTitle((m.l + W - m.r) / 2, H - 8, '|Spearman rho|, adjusted for age, sex and energy');
      A.yTitle(16, (m.t + H - m.b) / 2, 'Number of diet features');
      function step(counts, col) {
        var d = 'M' + sx(AS.bins[0]).toFixed(1) + ' ' + sy(0).toFixed(1);
        counts.forEach(function (c, i) { d += 'L' + sx(AS.bins[i]).toFixed(1) + ' ' + sy(c).toFixed(1) + 'L' + sx(AS.bins[i + 1]).toFixed(1) + ' ' + sy(c).toFixed(1); });
        d += 'L' + sx(AS.bins[nb]).toFixed(1) + ' ' + sy(0).toFixed(1);
        svg.appendChild(s('path', { d: d, fill: 'none', stroke: col, 'stroke-width': 2.2, 'stroke-linejoin': 'round' }));
      }
      step(AS.hba1c, GREYL); step(AS.whtr, ORG);
      for (var i = 0; i < nb; i++) {
        var r = s('rect', { 'class': 'hit', x: sx(AS.bins[i]), y: m.t, width: sx(AS.bins[i + 1]) - sx(AS.bins[i]), height: H - m.t - m.b });
        tipOn(r, AS.bins[i].toFixed(3) + ' to ' + AS.bins[i + 1].toFixed(3), ['WtHR: ' + AS.whtr[i] + ' features', 'HbA1c: ' + AS.hba1c[i] + ' features']);
        svg.appendChild(r);
      }
      el.appendChild(svg);
    });
  })();


  /* ---------- Unconditional Analysis tab (data from assets/uncond_data.js) ---------- */
  var U = window.NHANES_UNCOND;
  function repaint(el) { statics.forEach(function (o) { if (o.el === el) { o.w = 0; paintStatic(o); } }); }
  function sgn(v, n) { return (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(n == null ? 3 : n); }
  var TEAL = '#E57200', AMBER = '#9aa5b5', WORSE = '#7a1f2b';
  function niceName(f) { return U.names[f] || plain(f) || f; }
  function segToggle(box, items, current, onPick) {
    items.forEach(function (it) {
      var b = h('button', 'seg-btn' + (it[0] === current ? ' on' : ''), it[1]); b.type = 'button';
      b.addEventListener('click', function () {
        Array.prototype.forEach.call(box.children, function (c) { c.classList.remove('on'); });
        b.classList.add('on'); onPick(it[0]);
      });
      box.appendChild(b);
    });
  }
  function yTicksFor(lo, hi, step) { return range(Math.ceil(lo / step - 1e-9) * step, hi, step); }

  /* --- gain-vs-number-of-features curve (HbA1c and WtHR) --- */
  function drawCurve(data, refs, vlines, ariaLabel, note) {
    return function (el, W) {
      var m = { l: 78, r: 126, t: 26, b: 52 }, H = 400;
      var lo = Math.min.apply(null, data.map(function (d) { return d.lo; })), hi = Math.max.apply(null, data.map(function (d) { return d.hi; }));
      refs.forEach(function (r) { lo = Math.min(lo, r.v); hi = Math.max(hi, r.v); });
      var y0 = Math.floor(lo / 0.01) * 0.01, y1 = Math.ceil(hi / 0.01) * 0.01;
      var svg = svgRoot(W, H, ariaLabel), A = newAxes(svg);
      var sx = lin(1, 83, m.l, W - m.r), sy = lin(y0, y1, H - m.b, m.t);
      A.y(sy, yTicksFor(y0, y1, 0.01), m.l, W - m.r, function (v) { return Math.abs(v) < 1e-9 ? '0' : sgn(v, 2); });
      A.x(sx, [1, 10, 20, 30, 40, 50, 60, 70, 83], m.t, H - m.b);
      A.xTitle((m.l + W - m.r) / 2, H - 8, 'Number of selected features (k)');
      A.yTitle(16, (m.t + H - m.b) / 2, 'Gain in out-of-fold R²');
      svg.appendChild(s('line', { x1: m.l, x2: W - m.r, y1: sy(0), y2: sy(0), stroke: '#8b97a8', 'stroke-width': 1.4 }));
      var up = data.map(function (d) { return sx(d.k).toFixed(1) + ',' + sy(d.hi).toFixed(1); });
      var dn = data.slice().reverse().map(function (d) { return sx(d.k).toFixed(1) + ',' + sy(d.lo).toFixed(1); });
      svg.appendChild(s('polygon', { 'class': 'band-fill', points: up.concat(dn).join(' ') }));
      refs.forEach(function (r) {
        svg.appendChild(s('line', { 'class': 'dash-line', x1: m.l, x2: W - m.r, y1: sy(r.v), y2: sy(r.v), stroke: '#8b97a8' }));
        svg.appendChild(s('text', { 'class': 'ref-lab', x: W - m.r + 6, y: sy(r.v) + 4 }, r.name + ' ' + sgn(r.v)));
      });
      vlines.forEach(function (v) {
        var pt = data.filter(function (d) { return d.k === v.k; })[0]; if (!pt) return;
        svg.appendChild(s('circle', { cx: sx(v.k), cy: sy(pt.d), r: 7, fill: TEAL, stroke: '#fff', 'stroke-width': 2, 'class': 'dot-pt' }));
        svg.appendChild(s('text', { 'class': 'ann', x: sx(v.k) + (v.dx || 0), y: sy(pt.d) - 14 + (v.dy || 0), 'text-anchor': 'middle' }, v.label));
      });
      svg.appendChild(s('path', { 'class': 'series-line', stroke: BLUE, d: data.map(function (d, i) { return (i ? 'L' : 'M') + sx(d.k).toFixed(1) + ' ' + sy(d.d).toFixed(1); }).join('') }));
      var bw = sx(2) - sx(1);
      data.forEach(function (d) {
        var r = s('rect', { 'class': 'hit', x: sx(d.k) - bw / 2, y: m.t, width: bw, height: H - m.t - m.b });
        tipOn(r, d.k + (d.k === 1 ? ' feature' : ' features'), ['Gain ' + sgn(d.d, 4), '95% CI ' + sgn(d.lo, 4) + ' to ' + sgn(d.hi, 4), d.lo > 0 ? 'Reliably above the reference' : 'Interval includes zero']);
        svg.appendChild(r);
      });
      if (note) note(svg, sx, sy);
      el.appendChild(svg);
    };
  }
  regStatic('modeling', $('#hb-chart'), drawCurve(U.hb.curve, U.hb.refs, [], 'HbA1c: predictive gain by number of selected features', function (svg, sx, sy) {
    var d = U.hb.curve[0];
    svg.appendChild(s('circle', { cx: sx(1), cy: sy(d.d), r: 6, fill: TEAL, stroke: '#fff', 'stroke-width': 1.5 }));
    svg.appendChild(s('text', { 'class': 'ann', x: sx(1) + 12, y: sy(d.d) - 10 }, 'Best: 1 feature, alcoholic drinks (' + sgn(d.d, 4) + ')'));
  }));

  /* --- WtHR size curve with toggle --- */
  function szData() { return U.sz.over_label; }
  function szRefs() { return U.sz.refs_label; }
  function szStats() {
    var d = szData(), best = d.reduce(function (a, b) { return b.d > a.d ? b : a; }, d[0]);
    var sat = d.filter(function (x) { return x.d >= best.d - 0.01; })[0], sig = d.filter(function (x) { return x.lo > 0; })[0];
    var box = $('#sz-stats'); clear(box);
    [[sig ? sig.k : '–', 'features until the gain is statistically reliable'], [sat.k, 'features reach saturation (within 0.01 of the best)'], [best.k + ' (' + sgn(best.d, 3) + ')', 'features at the peak, the size of the FDA label']].forEach(function (a) {
      var st = h('div', 'stat'); st.appendChild(h('strong', null, String(a[0]))); st.appendChild(h('span', null, a[1])); box.appendChild(st);
    });
    return { best: best, sat: sat, sig: sig };
  }
  regStatic('modeling', $('#sz-chart'), function (el, W) {
    var st = szStats();
    drawCurve(szData(), [], [{ k: st.sat.k, label: 'k = ' + st.sat.k, dx: -6 }, { k: st.best.k, label: 'k = ' + st.best.k, dx: 12 }],
      'WtHR: predictive gain by number of selected features', null)(el, W);
  });

  /* --- frontier --- */
  (function () {
    var key = $('#cost-key');
    U.fr.rubric.forEach(function (r) { var c = h('span'); c.appendChild(h('b', null, String(r[0]))); c.appendChild(document.createTextNode(r[1])); key.appendChild(c); });
  })();
  function swapText(g) {
    var w = U.fr.swaps[g.toFixed(3)];
    return w ? 'From the previous step: out ' + w.out.map(niceName).join(', ') + '; in ' + w.in.map(niceName).join(', ') : null;
  }
  regStatic('modeling', $('#fr-chart'), function (el, W) {
    var F = U.fr, m = { l: 112, r: 24, t: 24, b: 70 }, H = 444;
    var svg = svgRoot(W, H, 'Frontier: gain over the FDA label against discursive cost'), A = newAxes(svg);
    var sx = lin(30, 0, m.l, W - m.r), sy = lin(-0.01, 0.045, H - m.b, m.t);
    A.y(sy, range(-0.01, 0.04, 0.01), m.l, W - m.r, function (v) { return Math.abs(v) < 1e-9 ? '0' : sgn(v, 2); });
    A.x(sx, range(0, 30, 5), m.t, H - m.b);
    svg.appendChild(s('text', { 'class': 'ref-lab', x: m.l, y: H - 22, 'text-anchor': 'start' }, '← more complex, more informative'));
    svg.appendChild(s('text', { 'class': 'ref-lab', x: W - m.r, y: H - 22, 'text-anchor': 'end' }, 'simpler, more accessible →'));
    A.xTitle((m.l + W - m.r) / 2, H - 8, 'Discursive cost of the label (left = most complex, right = simplest)');
    A.yTitle(16, (m.t + H - m.b) / 2, 'Gain over the FDA label (ΔR²)');
    svg.appendChild(s('line', { x1: m.l, x2: W - m.r, y1: sy(0), y2: sy(0), stroke: '#8b97a8', 'stroke-width': 1.4 }));
    var front = F.pts.filter(function (p) { return p.front; }).sort(function (a, b) { return a.cost - b.cost; });
    var seen = {};
    F.pts.filter(function (p) { return !p.front && p.g > 0; }).forEach(function (p) {
      var k = p.cost + '|' + p.d; if (seen[k]) return; seen[k] = 1;
      var c = s('circle', { cx: sx(p.cost), cy: sy(p.d), r: 4, fill: '#fff', stroke: '#aab4c2', 'stroke-width': 1.6 });
      tipOn(c, 'γ = ' + p.g.toFixed(2), ['Not on the frontier', 'Cost ' + p.cost.toFixed(1), 'Gain ' + sgn(p.d, 4)]); svg.appendChild(c);
    });
    front.forEach(function (p) { svg.appendChild(s('line', { x1: sx(p.cost), x2: sx(p.cost), y1: sy(p.lo), y2: sy(p.hi), stroke: BLUE, 'stroke-opacity': .35, 'stroke-width': 2 })); });
    svg.appendChild(s('path', { 'class': 'series-line', stroke: BLUE, d: front.map(function (p, i) { return (i ? 'L' : 'M') + sx(p.cost).toFixed(1) + ' ' + sy(p.d).toFixed(1); }).join('') }));
    front.forEach(function (p) {
      if (p.g === F.knee.g) return;
      var c = s('circle', { 'class': 'dot-pt', cx: sx(p.cost), cy: sy(p.d), r: 5.5, fill: BLUE }); c.style.cursor = 'pointer';
      var lines = ['Cost ' + p.cost.toFixed(1), 'Gain ' + sgn(p.d, 4), '95% CI ' + sgn(p.lo, 4) + ' to ' + sgn(p.hi, 4)], sw = swapText(p.g);
      if (sw) lines.push(sw);
      tipOn(c, 'γ = ' + (p.g < 0.01 ? p.g.toFixed(3) : p.g.toFixed(2)), lines); svg.appendChild(c);
    });
    function marker(name, x, y, shape, color, lines, lab, dx, dy, anchor) {
      var n;
      if (shape === 'diamond') n = s('path', { 'class': 'dot-pt', d: 'M' + x + ' ' + (y - 9) + ' L' + (x + 9) + ' ' + y + ' L' + x + ' ' + (y + 9) + ' L' + (x - 9) + ' ' + y + ' Z', fill: color });
      else if (shape === 'square') n = s('rect', { 'class': 'dot-pt', x: x - 7, y: y - 7, width: 14, height: 14, fill: color });
      else n = s('circle', { 'class': 'dot-pt', cx: x, cy: y, r: shape === 'big' ? 10 : 8, fill: color });
      n.style.cursor = 'pointer'; tipOn(n, name, lines); svg.appendChild(n);
      svg.appendChild(s('text', { 'class': 'ann', x: x + dx, y: y + dy, 'text-anchor': anchor || 'start', style: 'fill:' + color }, lab));
    }
    var L = F.label, Hh = F.heur, S = F.sel, K = F.knee;
    [Hh, S].forEach(function (q) { svg.appendChild(s('line', { x1: sx(q.cost), x2: sx(q.cost), y1: sy(q.lo), y2: sy(q.hi), stroke: BLUE, 'stroke-opacity': .45, 'stroke-width': 2.5 })); });
    marker('FDA label', sx(L.cost), sy(0), 'diamond', '#7a8696', ['Cost ' + L.cost, 'The reference (gain 0)'], 'FDA label', 0, 26, 'middle');
    marker('All Accessibility', sx(Hh.cost), sy(Hh.d), 'square', '#56B4E9', ['Cost ' + Hh.cost, 'Gain ' + sgn(Hh.d, 4), '95% CI ' + sgn(Hh.lo, 4) + ' to ' + sgn(Hh.hi, 4)], 'All Accessibility', -12, -12, 'end');
    marker('All Informativity (γ = 0)', sx(S.cost), sy(S.d), 'circle', '#232D4B', ['Cost ' + S.cost, 'Gain ' + sgn(S.d, 4), '95% CI ' + sgn(S.lo, 4) + ' to ' + sgn(S.hi, 4), 'Best prediction, most complex'], 'All Informativity', -12, 22, 'end');
    var kl = ['Cost ' + K.cost, 'Gain ' + sgn(K.d, 4) + ' (nested CV: ' + sgn(K.nested, 4) + ')', '95% CI ' + sgn(K.lo, 4) + ' to ' + sgn(K.hi, 4)], sw = swapText(K.g); if (sw) kl.push(sw);
    marker('Accessibility-Informativity Compromise (γ = ' + K.g.toFixed(2) + ')', sx(K.cost), sy(K.d), 'big', TEAL, kl, 'Accessibility-Informativity Compromise', 18, -24, 'end');
    el.appendChild(svg);
  });

  /* --- tornado of coefficients --- */
  var torSet = 'sel';
  var FLAV = { FL_APIGEN: 1, FL_TOT_ANTHOCYAN: 1, FL_TOT_ISOFLAV: 1 }, NUTR = { POTA: 1, ATOA: 1, SFAT: 1, M201: 1, MOIS: 1 };
  function grpOf(f) { return FLAV[f] ? 'Flavonoid' : NUTR[f] ? 'Nutrient' : 'Food group'; }
  (function () {
    var lg = $('#tor-legend');
    [[GROUP_COL.Nutrient, 'Nutrient'], [GROUP_COL['Food group'], 'Food group'], [GROUP_COL.Flavonoid, 'Flavonoid']].forEach(function (p) {
      var it = h('span', 'legend-item'), sw = h('span', 'legend-swatch'); sw.style.background = p[0]; it.appendChild(sw); it.appendChild(document.createTextNode(p[1])); lg.appendChild(it);
    });
  })();
  regStatic('modeling', $('#tor-chart'), function (el, W) {
    var rows = U.tor[torSet].slice().sort(function (a, b) { return a.coef - b.coef; });
    var rh = 32, m = { l: 190, r: 40, t: 14, b: 66 }, H = m.t + rows.length * rh + m.b;
    var lim = 0.02, svg = svgRoot(W, H, 'Coefficients of the 13 features in the ' + (torSet === 'sel' ? 'All Informativity' : 'Accessibility-Informativity Compromise') + ' label'), A = newAxes(svg);
    var sx = lin(-lim, lim, m.l, W - m.r);
    A.x(sx, range(-0.02, 0.02, 0.01), m.t, H - m.b, function (v) { return Math.abs(v) < 1e-9 ? '0' : sgn(v, 2); });
    A.xTitle((m.l + W - m.r) / 2, H - 8, 'Change in WtHR per 1 SD higher intake (other features and controls held fixed)');
    svg.appendChild(s('text', { 'class': 'ref-lab', x: m.l, y: H - 24, 'text-anchor': 'start' }, '← higher intake, smaller WtHR'));
    svg.appendChild(s('text', { 'class': 'ref-lab', x: W - m.r, y: H - 24, 'text-anchor': 'end' }, 'higher intake, larger WtHR →'));
    rows.forEach(function (r, i) {
      var y = m.t + i * rh, x0 = sx(0), x1 = sx(r.coef), neg = r.coef < 0;
      svg.appendChild(s('text', { 'class': 'row-label', x: m.l - 12, y: y + rh / 2 + 4, 'text-anchor': 'end' }, niceName(r.f)));
      var bar = s('rect', { 'class': 'bar-hit', x: Math.min(x0, x1), y: y + 5, width: Math.max(2, Math.abs(x1 - x0)), height: rh - 10, rx: 3, fill: GROUP_COL[grpOf(r.f)] });
      var lines = [sgn(r.coef, 4) + ' WtHR per 1 SD', 'Selected in ' + r.folds + ' of 5 training folds', 'Discursive cost ' + r.cost];
      var why = U.why[r.f]; if (why) lines.push(why);
      tipOn(bar, niceName(r.f), lines); svg.appendChild(bar);
      svg.appendChild(s('text', { 'class': 'val-text', x: neg ? x1 - 6 : x1 + 6, y: y + rh / 2 + 4, 'text-anchor': neg ? 'end' : 'start' }, sgn(r.coef, 4)));
    });
    svg.appendChild(s('line', { x1: sx(0), x2: sx(0), y1: m.t - 4, y2: H - m.b, stroke: '#566274', 'stroke-width': 1.4 }));
    el.appendChild(svg);
  });
  segToggle($('#tor-toggle'), [['sel', 'All Informativity'], ['knee', 'Accessibility-Informativity Compromise']], 'sel', function (v) { torSet = v; repaint($('#tor-chart')); });

  /* --- scoreboard --- */
  (function () {
    var lg = $('#sc-legend');
    [['#9fb2c9', 'Explained by controls (B0)'], [TEAL, 'Added by diet features']].forEach(function (p) {
      var it = h('span', 'legend-item'), sw = h('span', 'legend-swatch'); sw.style.background = p[0]; it.appendChild(sw); it.appendChild(document.createTextNode(p[1])); lg.appendChild(it);
    });
  })();
  regStatic('modeling', $('#sc-chart'), function (el, W) {
    var M = U.sc, rh = 38, m = { l: 300, r: 70, t: 14, b: 52 }, H = m.t + M.length * rh + m.b, base = M[0].r2;
    var svg = svgRoot(W, H, 'Out-of-fold R-squared by model'), A = newAxes(svg), sx = lin(0, 0.15, m.l, W - m.r);
    A.x(sx, range(0, 0.15, 0.05), m.t, H - m.b, function (v) { return Math.round(v * 100) + '%'; });
    A.xTitle((m.l + W - m.r) / 2, H - 8, 'Out-of-fold R² (share of WtHR variation explained)');
    M.forEach(function (d, i) {
      var y = m.t + i * rh;
      svg.appendChild(s('text', { 'class': 'row-label', x: m.l - 12, y: y + rh / 2 + 1, 'text-anchor': 'end' }, d.name));
      svg.appendChild(s('text', { 'class': 'row-label small', x: m.l - 12, y: y + rh / 2 + 16, 'text-anchor': 'end', style: 'fill:#7a8696' }, d.feat + ' features'));
      var a = s('rect', { 'class': 'bar-hit', x: m.l, y: y + 6, width: sx(base) - m.l, height: rh - 12, fill: '#9fb2c9' });
      tipOn(a, d.name, ['Out-of-fold R² ' + (d.r2 * 100).toFixed(1) + '%', 'From controls: ' + (base * 100).toFixed(1) + '%', 'From diet: ' + ((d.r2 - base) * 100).toFixed(1) + ' points']); svg.appendChild(a);
      if (d.r2 > base) {
        var b = s('rect', { 'class': 'bar-hit', x: sx(base), y: y + 6, width: sx(d.r2) - sx(base), height: rh - 12, fill: TEAL });
        tipOn(b, d.name, ['Out-of-fold R² ' + (d.r2 * 100).toFixed(1) + '%', 'From controls: ' + (base * 100).toFixed(1) + '%', 'From diet: ' + ((d.r2 - base) * 100).toFixed(1) + ' points']); svg.appendChild(b);
      }
      svg.appendChild(s('text', { 'class': 'val-text', x: sx(d.r2) + 8, y: y + rh / 2 + 4 }, (d.r2 * 100).toFixed(1) + '%'));
    });
    el.appendChild(svg);
  });

  function forest(key, refName) {
    return function (el, W) {
      var rows = U.sc.filter(function (d) { return d[key]; }), rh = 40, m = { l: 270, r: 18, t: 12, b: 50 }, H = m.t + rows.length * rh + m.b;
      var svg = svgRoot(W, H, 'Paired gains over ' + refName), A = newAxes(svg), sx = lin(-0.02, 0.055, m.l, W - m.r);
      A.x(sx, [-0.02, 0, 0.02, 0.04], m.t, H - m.b, function (v) { return Math.abs(v) < 1e-9 ? '0' : sgn(v, 2); });
      A.xTitle((m.l + W - m.r) / 2, H - 8, 'Gain in out-of-fold R²');
      svg.appendChild(s('line', { x1: sx(0), x2: sx(0), y1: m.t, y2: H - m.b, stroke: '#566274', 'stroke-width': 1.5 }));
      rows.forEach(function (d, i) {
        var v = d[key], y = m.t + i * rh + rh / 2, col = v[1] > 0 ? TEAL : v[2] < 0 ? WORSE : AMBER;
        svg.appendChild(s('text', { 'class': 'row-label', x: m.l - 10, y: y + 4, 'text-anchor': 'end' }, d.short));
        svg.appendChild(s('line', { x1: sx(v[1]), x2: sx(v[2]), y1: y, y2: y, stroke: col, 'stroke-width': 3, 'stroke-linecap': 'round' }));
        var c = s('circle', { 'class': 'dot-pt', cx: sx(v[0]), cy: y, r: 6.5, fill: col }); c.style.cursor = 'pointer';
        var hit = s('rect', { 'class': 'hit', x: m.l, y: y - rh / 2, width: W - m.l - m.r, height: rh });
        var lines = ['Gain ' + sgn(v[0], 4) + ' over ' + refName, '95% CI ' + sgn(v[1], 4) + ' to ' + sgn(v[2], 4), v[1] > 0 ? 'Reliably better' : v[2] < 0 ? 'Reliably worse' : 'No clear difference'];
        tipOn(hit, d.name, lines); svg.appendChild(c); svg.appendChild(hit);
        svg.appendChild(s('text', { 'class': 'val-text', x: sx(v[2]) + 8, y: y + 4 }, sgn(v[0], 3)));
      });
      el.appendChild(svg);
    };
  }
  regStatic('modeling', $('#fo-b0'), forest('b0', 'the baseline'));
  regStatic('modeling', $('#fo-label'), forest('lab', 'the FDA label'));

  (function () {
    var box = $('#sc-table'), tb = h('table', 'score-table'), th = h('thead'), hr = h('tr');
    ['Model', 'Features', 'Out-of-fold R²', 'ΔR² vs baseline (95% CI)', 'ΔR² vs FDA label (95% CI)'].forEach(function (c) { hr.appendChild(h('th', null, c)); });
    th.appendChild(hr); tb.appendChild(th);
    var body = h('tbody');
    function cell(v) {
      if (!v) return h('td', null, 'reference');
      var cls = v[1] > 0 ? 'sig' : v[2] < 0 ? 'worse' : 'flat';
      return h('td', cls, sgn(v[0], 4) + '  (' + sgn(v[1], 4) + ', ' + sgn(v[2], 4) + ')');
    }
    U.sc.forEach(function (d) {
      var tr = h('tr'); if (d.feat === 13 && /All Informativity|Compromise/.test(d.name)) tr.className = 'hl';
      tr.appendChild(h('td', null, d.name)); tr.appendChild(h('td', null, String(d.feat))); tr.appendChild(h('td', null, d.r2.toFixed(3)));
      tr.appendChild(cell(d.b0)); tr.appendChild(cell(d.lab)); body.appendChild(tr);
    });
    tb.appendChild(body); box.appendChild(tb);
  })();


  /* ---------- Conditional Analysis tab (data from assets/cond_data.js) ---------- */
  var Cd = window.NHANES_COND;
  var LAB_COL = { Label: '#7a8696', Heuristic: '#56B4E9', Selected: '#232D4B', Knee: '#E57200' };
  var LAB_NAME = { Label: 'FDA label', Heuristic: 'All Accessibility', Selected: 'All Informativity', Knee: 'Accessibility-Informativity Compromise' };
  var GREY = '#8b97a8';
  function legendInto(box, items, hollow) {
    items.forEach(function (p) {
      var it = h('span', 'legend-item'), sw = h('span', 'legend-swatch');
      sw.style.background = p[2] ? '#fff' : p[0]; sw.style.borderRadius = '50%';
      if (p[2]) sw.style.border = '2px solid ' + p[0];
      it.appendChild(sw); it.appendChild(document.createTextNode(p[1])); box.appendChild(it);
    });
  }

  /* --- cluster recovery (ARI) --- */
  regStatic('clustering', $('#ari-chart'), function (el, W) {
    var L = Cd.ari.lenses, R = Cd.ari.rand, rh = 44, m = { l: 280, r: 30, t: 40, b: 52 }, H = m.t + L.length * rh + m.b;
    var svg = svgRoot(W, H, 'Adjusted Rand index of each label against the full diet clusters'), A = newAxes(svg), sx = lin(0, 0.5, m.l, W - m.r);
    A.x(sx, range(0, 0.5, 0.1), m.t, H - m.b, function (v) { return v.toFixed(1); });
    A.xTitle((m.l + W - m.r) / 2, H - 8, 'Agreement with the 83-feature clusters (ARI)');
    var band = s('rect', { x: sx(R[0]), y: m.t, width: sx(R[2]) - sx(R[0]), height: H - m.b - m.t, fill: '#3b6ea8', 'fill-opacity': .12 });
    tipOn(band, 'Random 13-feature sets', ['5th percentile ' + R[0].toFixed(2), 'Median ' + R[1].toFixed(2), '95th percentile ' + R[2].toFixed(2)]); svg.appendChild(band);
    svg.appendChild(s('line', { 'class': 'dash-line', x1: sx(R[1]), x2: sx(R[1]), y1: m.t, y2: H - m.b }));
    svg.appendChild(s('text', { 'class': 'dash-label', x: sx(R[1]), y: m.t - 22, 'text-anchor': 'middle' }, 'Random 13-feature sets'));
    svg.appendChild(s('text', { 'class': 'ref-lab', x: sx(R[1]), y: m.t - 8, 'text-anchor': 'middle' }, 'band = 5th to 95th percentile'));
    var keys = ['Label', 'Heuristic', 'Selected', 'Knee'];
    L.forEach(function (d, i) {
      var y = m.t + i * rh + rh / 2, col = LAB_COL[keys[i]];
      svg.appendChild(s('text', { 'class': 'row-label', x: m.l - 12, y: y + 4, 'text-anchor': 'end' }, d[0]));
      svg.appendChild(s('line', { x1: sx(0), x2: sx(d[1]), y1: y, y2: y, stroke: col, 'stroke-width': 3, 'stroke-opacity': .35 }));
      var c = s('circle', { 'class': 'dot-pt', cx: sx(d[1]), cy: y, r: 8, fill: col }); c.style.cursor = 'pointer';
      tipOn(c, d[0], ['ARI ' + d[1].toFixed(3), 'Higher than ' + d[2].toFixed(0) + '% of random 13-feature sets']); svg.appendChild(c);
      svg.appendChild(s('text', { 'class': 'val-text', x: sx(d[1]) + 14, y: y + 4 }, d[1].toFixed(2)));
    });
    el.appendChild(svg);
  });

  /* --- one-way subgroup gains --- */
  var subMode = 'all';
  regStatic('clustering', $('#sub-chart'), function (el, W) {
    var S = Cd.sub, keys = ['Label', 'Heuristic', 'Selected', 'Knee'], rh = 23, gh = 30, m = { l: 190, r: 64, t: 36, b: 52 };
    var layout = [], y = m.t, last = null;
    S.forEach(function (d) { if (d.attr !== last) { layout.push({ head: d.attr, y: y }); y += gh; last = d.attr; } layout.push({ d: d, y: y }); y += rh; });
    var H = y + m.b, svg = svgRoot(W, H, 'Predictive gain over the baseline by subgroup'), A = newAxes(svg), sx = lin(-0.03, 0.08, m.l, W - m.r);
    A.x(sx, range(-0.02, 0.08, 0.02), m.t - 6, H - m.b, function (v) { return Math.abs(v) < 1e-9 ? '0' : sgn(v, 2); });
    A.xTitle((m.l + W - m.r) / 2, H - 8, 'Gain in out-of-fold R² over controls alone');
    svg.appendChild(s('line', { x1: sx(0), x2: sx(0), y1: m.t - 6, y2: H - m.b, stroke: '#566274', 'stroke-width': 1.4 }));
    var lx = m.l;
    (subMode === 'all' ? keys : [subMode]).forEach(function (k) {
      svg.appendChild(s('circle', { cx: lx + 6, cy: 14, r: 6, fill: LAB_COL[k] }));
      var t = s('text', { 'class': 'row-label small', x: lx + 18, y: 18 }, LAB_NAME[k]); svg.appendChild(t); lx += 34 + LAB_NAME[k].length * 7;
    });
    var ids = { Pattern: 'Diet pattern', Sex: 'Sex', Age: 'Age', Race: 'Race', Income: 'Income', Education: 'Education', 'Food security': 'Food security', Smoking: 'Smoking', 'Physical activity': 'Physical activity' };
    layout.forEach(function (r) {
      if (r.head) { svg.appendChild(s('text', { 'class': 'block-label', x: 6, y: r.y + 20 }, ids[r.head] || r.head)); return; }
      var d = r.d, cy = r.y + rh / 2;
      svg.appendChild(s('line', { x1: m.l, x2: W - m.r, y1: cy, y2: cy, stroke: '#eef1f5' }));
      svg.appendChild(s('text', { 'class': 'row-label small', x: m.l - 12, y: cy + 4, 'text-anchor': 'end' }, d.group));
      svg.appendChild(s('text', { 'class': 'ref-lab', x: W - 8, y: cy + 4, 'text-anchor': 'end' }, 'n ' + nfInt.format(d.n)));
      keys.forEach(function (k, i) {
        if (subMode !== 'all' && subMode !== k) return;
        var c = s('circle', { 'class': 'dot-pt', cx: sx(d.v[i]), cy: cy, r: subMode === 'all' ? 5 : 6.5, fill: LAB_COL[k] }); c.style.cursor = 'pointer';
        tipOn(c, d.group + ' (n = ' + nfInt.format(d.n) + ')', [LAB_NAME[k] + ': ' + sgn(d.v[i], 3) + ' over controls alone']); svg.appendChild(c);
      });
    });
    el.appendChild(svg);
  });
  segToggle($('#sub-toggle'), [['all', 'All four'], ['Label', 'FDA label'], ['Heuristic', 'All Accessibility'], ['Selected', 'All Informativity'], ['Knee', 'Accessibility-Informativity Compromise']], 'all', function (v) { subMode = v; repaint($('#sub-chart')); });

  /* --- Wald table --- */
  (function () {
    var Wd = Cd.wald, tb = h('table', 'score-table wald'), th = h('thead'), hr = h('tr');
    hr.appendChild(h('th', null, 'Grouping')); Wd.cols.forEach(function (c) { hr.appendChild(h('th', null, c)); });
    th.appendChild(hr); tb.appendChild(th);
    var body = h('tbody');
    Wd.rows.forEach(function (r) {
      var tr = h('tr'); tr.appendChild(h('td', null, r[0]));
      for (var i = 1; i <= 3; i++) {
        var p = r[i], cls = p < Wd.thr ? 'sig' : p < 0.05 ? 'sugg' : '', td = h('td', cls, p.toFixed(3));
        td.title = p < Wd.thr ? 'Passes the corrected threshold' : p < 0.05 ? 'Suggestive, but above the corrected threshold' : 'No evidence of a difference';
        tr.appendChild(td);
      }
      body.appendChild(tr);
    });
    tb.appendChild(body); $('#wald-table').appendChild(tb);
  })();

  /* --- coefficient (moderator) chart --- */
  var cfMode = 'Label vs B0';
  legendInto($('#cf-legend'), [[TEAL, 'Interval excludes zero (p < 0.05)'], [GREY, 'Interval includes zero']]);
  regStatic('clustering', $('#cf-chart'), function (el, W) {
    var rows = Cd.cf[cfMode], rh = 26, gh = 34, m = { l: 190, r: 26, t: 14, b: 52 }, y = m.t, lay = [], last = null;
    rows.forEach(function (d) { if (d.mod !== last) { lay.push({ head: d.mod, ref: d.ref, y: y }); y += gh; last = d.mod; } lay.push({ d: d, y: y }); y += rh; });
    var H = y + m.b, svg = svgRoot(W, H, 'Group effects on predictive gain for ' + cfMode), A = newAxes(svg), sx = lin(-0.07, 0.07, m.l, W - m.r);
    A.x(sx, range(-0.06, 0.06, 0.02), m.t, H - m.b, function (v) { return Math.abs(v) < 1e-9 ? '0' : sgn(v, 2); });
    A.xTitle((m.l + W - m.r) / 2, H - 8, 'Extra predictive gain vs. the reference group (ΔR²)');
    svg.appendChild(s('line', { x1: sx(0), x2: sx(0), y1: m.t, y2: H - m.b, stroke: '#566274', 'stroke-width': 1.4 }));
    lay.forEach(function (r) {
      if (r.head) { svg.appendChild(s('text', { 'class': 'block-label', x: 6, y: r.y + 22 }, r.head + ' (reference: ' + r.ref + ')')); return; }
      var d = r.d, cy = r.y + rh / 2, col = d.p < 0.05 ? TEAL : GREY;
      svg.appendChild(s('text', { 'class': 'row-label small', x: m.l - 12, y: cy + 4, 'text-anchor': 'end' }, d.g));
      svg.appendChild(s('line', { x1: sx(d.lo), x2: sx(d.hi), y1: cy, y2: cy, stroke: col, 'stroke-width': 3, 'stroke-linecap': 'round', 'stroke-opacity': .7 }));
      var c = s('circle', { 'class': 'dot-pt', cx: sx(d.c), cy: cy, r: 6, fill: col }); c.style.cursor = 'pointer';
      var hit = s('rect', { 'class': 'hit', x: m.l, y: r.y, width: W - m.l - m.r, height: rh });
      tipOn(hit, d.g + ' vs ' + d.ref, [sgn(d.c, 4) + ' in ΔR²', '95% CI ' + sgn(d.lo, 4) + ' to ' + sgn(d.hi, 4), 'p = ' + d.p.toFixed(3)]);
      svg.appendChild(c); svg.appendChild(hit);
    });
    el.appendChild(svg);
  });
  segToggle($('#cf-toggle'), [['Label vs B0', 'FDA label vs baseline'], ['Selected vs Label', 'All Informativity vs FDA label'], ['Knee vs Label', 'Accessibility-Informativity Compromise vs FDA label']], 'Label vs B0', function (v) { cfMode = v; repaint($('#cf-chart')); });

  /* --- pooled vs refit dumbbells --- */
  var exMode = 'Label';
  legendInto($('#ex-legend'), [['#8b97a8', 'Pooled model (all people)', true], [TEAL, 'Model refit on this group only']]);
  function dumbbell(key) {
    return function (el, W) {
      var rows = Cd.ex[key], rh = 40, m = { l: 150, r: 20, t: 12, b: 52 }, H = m.t + rows.length * rh + m.b;
      var svg = svgRoot(W, H, 'Pooled versus group-specific gain'), A = newAxes(svg), sx = lin(-0.06, 0.09, m.l, W - m.r);
      A.x(sx, range(-0.06, 0.09, 0.03), m.t, H - m.b, function (v) { return Math.abs(v) < 1e-9 ? '0' : sgn(v, 2); });
      A.xTitle((m.l + W - m.r) / 2, H - 8, 'Gain over controls alone (ΔR²)');
      svg.appendChild(s('line', { x1: sx(0), x2: sx(0), y1: m.t, y2: H - m.b, stroke: '#566274', 'stroke-width': 1.4 }));
      rows.forEach(function (r, i) {
        var cy = m.t + i * rh + rh / 2, v = r[exMode], pooled = v[0], own = v[1];
        svg.appendChild(s('text', { 'class': 'row-label small', x: m.l - 10, y: cy - 1, 'text-anchor': 'end' }, r.g));
        svg.appendChild(s('text', { 'class': 'ref-lab', x: m.l - 10, y: cy + 13, 'text-anchor': 'end' }, 'n ' + nfInt.format(r.n)));
        svg.appendChild(s('line', { x1: sx(pooled), x2: sx(own), y1: cy, y2: cy, stroke: TEAL, 'stroke-width': 3, 'stroke-opacity': .45 }));
        svg.appendChild(s('circle', { cx: sx(pooled), cy: cy, r: 6, fill: '#fff', stroke: '#8b97a8', 'stroke-width': 2.2 }));
        var c = s('circle', { 'class': 'dot-pt', cx: sx(own), cy: cy, r: 6.5, fill: TEAL }); c.style.cursor = 'pointer';
        var hit = s('rect', { 'class': 'hit', x: m.l, y: cy - rh / 2, width: W - m.l - m.r, height: rh });
        tipOn(hit, r.g + ' (n = ' + nfInt.format(r.n) + ')', [LAB_NAME[exMode] + ' label', 'Pooled model: ' + sgn(pooled, 4), 'Refit on this group: ' + sgn(own, 4), 'Change: ' + sgn(own - pooled, 4)]);
        svg.appendChild(c); svg.appendChild(hit);
      });
      el.appendChild(svg);
    };
  }
  regStatic('clustering', $('#ex-edu'), dumbbell('edu'));
  regStatic('clustering', $('#ex-race'), dumbbell('race'));
  segToggle($('#ex-toggle'), [['Label', 'FDA label'], ['Heuristic', 'All Accessibility'], ['Knee', 'Accessibility-Informativity Compromise'], ['Selected', 'All Informativity']], 'Label', function (v) { exMode = v; repaint($('#ex-edu')); repaint($('#ex-race')); });

  (onShow.clustering = onShow.clustering || []).push(function () { paintAll('clustering'); });

  (onShow.modeling = onShow.modeling || []).push(function () { paintAll('modeling'); });

  (onShow.engineering = onShow.engineering || []).push(function () { paintAll('engineering'); });
  (onShow.eda = onShow.eda || []).push(function () { paintAll('eda'); });
  var rsT; window.addEventListener('resize', function () { clearTimeout(rsT); rsT = setTimeout(function () { paintAll(); }, 120); });

  /* ---------- jump buttons: one row per tab, built from its section headings ---------- */
  var tabsBar = $('.tabs');
  function setOffsets() {
    var root = document.documentElement.style;
    root.setProperty('--tabs-h', tabsBar.offsetHeight + 'px');
    var j = document.querySelector('.panel:not([hidden]) .jump');
    root.setProperty('--jump-h', (j ? j.offsetHeight : 0) + 'px');
  }
  var jumpers = [];
  Array.prototype.forEach.call(document.querySelectorAll('.panel'), function (panel) {
    var heads = Array.prototype.slice.call(panel.querySelectorAll('h2.section-heading'));
    if (heads.length < 2) return;
    var nav = h('nav', 'jump'); nav.setAttribute('aria-label', 'Jump to a section');
    nav.appendChild(h('span', 'jump-label', 'Jump to'));
    var btns = heads.map(function (hd, i) {
      hd.id = hd.id || panel.id + '-sec-' + (i + 1);
      var b = h('button', null, hd.dataset.jump || hd.textContent); b.type = 'button';
      b.addEventListener('click', function () { hd.scrollIntoView({ behavior: 'smooth', block: 'start' }); });
      nav.appendChild(b); return b;
    });
    panel.insertBefore(nav, panel.firstChild);
    jumpers.push({ panel: panel, heads: heads, btns: btns });
  });
  var spyQueued = false;
  function spy() {
    spyQueued = false;
    setOffsets();
    var limit = tabsBar.offsetHeight + (document.querySelector('.panel:not([hidden]) .jump') || { offsetHeight: 0 }).offsetHeight + 40;
    jumpers.forEach(function (J) {
      if (J.panel.hidden) return;
      var at = -1;
      J.heads.forEach(function (hd, i) { if (hd.getBoundingClientRect().top <= limit) at = i; });
      var atBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
      if (atBottom) at = J.heads.length - 1;
      J.btns.forEach(function (b, i) { b.classList.toggle('on', i === at); if (i === at) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
      var on = J.btns[at]; if (on && on.scrollIntoView) { var nav = on.parentNode; nav.scrollLeft = on.offsetLeft - nav.clientWidth / 2 + on.offsetWidth / 2; }
    });
  }
  function queueSpy() { if (!spyQueued) { spyQueued = true; requestAnimationFrame(spy); } }
  window.addEventListener('scroll', queueSpy, { passive: true });
  window.addEventListener('resize', queueSpy);
  Object.keys(onShow).concat(['overview', 'modeling', 'clustering']).forEach(function (id) { (onShow[id] = onShow[id] || []).push(queueSpy); });
  setOffsets();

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
