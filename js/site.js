/* Everything that moves on the page. Plain JavaScript, no libraries.
   Kolams come from kolam.js; the luck demo uses the statistics in stats.js. */
{
  'use strict';
  const K = window.Kolam, S = window.Stats;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const NS = 'http://www.w3.org/2000/svg';
  const el = (tag, attrs, parent) => {
    const e = document.createElementNS(NS, tag);
    if (attrs) for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  };
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const ease = t => t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
  const newSeed = () => (Math.random() * 4294967296) >>> 0;
  const smallSeed = () => 1 + Math.floor(Math.random() * 999999);

  /* ================= kolam drawing ================= */

  // Lay a board's dots and line into an <svg>. Returns handles for animating.
  function paint(svg, board, on, o) {
    svg.textContent = '';
    const loops = board.trace(on);
    const gLine = el('g', null, svg), gDot = el('g', null, svg);
    const X = p => o.ox + p[0] * o.s, Y = p => o.oy + p[1] * o.s;
    const lines = loops.map((loop, i) => {
      const d = K.pathD(loop, o.s, o.ox, o.oy);
      const dust = el('path', { d, class: 'k-dust', 'stroke-width': (o.lw * 3).toFixed(2) }, gLine);
      const line = el('path', { d, class: 'k-line', 'stroke-width': o.lw.toFixed(2) }, gLine);
      if (o.colors) { const c = o.colors[i % o.colors.length]; line.style.stroke = c; }
      return { line, dust };
    });
    const dots = board.dots.map(p => el('circle', { cx: X(p).toFixed(2), cy: Y(p).toFixed(2), r: o.dr.toFixed(2), class: 'k-dot' }, gDot));
    return { svg, loops, lines, dots, gLine, gDot, X, Y };
  }

  // Draw the line as if by hand: dots first, then the line, with a fingertip leading it.
  function animate(h, ms, done) {
    let alive = true;
    const cancel = () => { alive = false; };
    if (reduce || !ms) { done && done(); return cancel; }
    const order = K.shuffle(h.dots.slice(), Math.random);
    const dotMs = Math.min(700, 40 + h.dots.length * 9);
    order.forEach((d, i) => d.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220, delay: (i / order.length) * dotMs, fill: 'backwards', easing: 'ease-out' }));
    const parts = h.lines.map(L => {
      const len = L.line.getTotalLength();
      [L.line, L.dust].forEach(p => { p.style.strokeDasharray = len + ' ' + len; p.style.strokeDashoffset = len; });
      return { L, len };
    });
    const tip = el('circle', { r: (parseFloat(h.lines[0].line.getAttribute('stroke-width')) * 1.5).toFixed(2), class: 'k-tipdot', opacity: 0 }, h.svg);
    const t0 = performance.now() + dotMs;
    const step = now => {
      if (!alive) { tip.remove(); return; }
      const t = clamp((now - t0) / ms, 0, 1);
      for (const P of parts) {
        const off = P.len * (1 - t);
        P.L.line.style.strokeDashoffset = off; P.L.dust.style.strokeDashoffset = off;
      }
      if (t > 0 && t < 1) {
        const pt = parts[0].L.line.getPointAtLength(parts[0].len * t);
        tip.setAttribute('cx', pt.x); tip.setAttribute('cy', pt.y); tip.setAttribute('opacity', 1);
      }
      if (t < 1) requestAnimationFrame(step);
      else {
        tip.remove();
        for (const P of parts) [P.L.line, P.L.dust].forEach(p => { p.style.strokeDasharray = ''; p.style.strokeDashoffset = ''; });
        done && done();
      }
    };
    requestAnimationFrame(step);
    return cancel;
  }

  // Fit a set of dots into a box of w×h pixels.
  function fit(dots, w, h, padUnits) {
    const b = K.bounds(dots), pad = padUnits == null ? .9 : padUnits;
    const s = Math.min(w / (b.w + pad * 2), h / (b.h + pad * 2));
    return { s, ox: w / 2 - (b.x0 + b.x1) / 2 * s, oy: h / 2 - (b.y0 + b.y1) / 2 * s };
  }
  const strokeFor = s => ({ lw: clamp(s * .075, 1.6, 4.4), dr: clamp(s * .07, 1.8, 4.2) });

  /* ================= the doorstep (hero) ================= */
  const PROJECTS = [
    [
      { t: 'oncofind', f: 'Medicine and statistics', d: 'A free tool that stops cancer researchers from being fooled by luck.', h: '#oncofind' },
      { t: 'IST-CBM', f: 'AI and medicine', d: 'An AI that explains body movement in terms a doctor would use. A paper I co-wrote.', h: '#istcbm' }
    ],
    [
      { t: 'ReachLM', f: 'Security and AI', d: 'Tells developers which security warnings actually matter in their code. A research paper I wrote.', h: '#reachlm' },
      { t: 'TechoTrace', f: 'Security and AI', d: 'Helps investigators spot suspicious activity on a computer. National finalist at Smart India Hackathon 2024.', h: '#techotrace' }
    ],
    [
      { t: '50 students', f: 'AI and teaching', d: 'I taught AWS certification classes. 50 students passed both exams.', h: '#teaching' },
      { t: 'Certificates', f: 'AI, cloud and security', d: 'AWS Data Engineer, Stanford\'s AI in Healthcare, Duke\'s Explainable AI, IBM Ethical Hacking and more, each with a link to verify.', h: '#about' }
    ]
  ];
  const FIELDS = ['Medicine', 'Security', 'AI'];
  const LAYOUTS = {
    row3: { r: 3, c: [[-7, 0], [0, 0], [7, 0]], lab: [[0, 1], [0, 1], [0, 1]] },
    row2: { r: 2, c: [[-5, 0], [0, 0], [5, 0]], lab: [[0, 1], [0, 1], [0, 1]] },
    ell3: { r: 3, c: [[0, 0], [7, 0], [7, 7]], lab: [[0, 1], [0, -1], [0, 1]] },
    ell2: { r: 2, c: [[0, 0], [5, 0], [5, 5]], lab: [[0, 1], [0, -1], [0, 1]] }
  };
  const PDOTS = { 3: [[0, -2], [0, 2]], 2: [[0, -1], [0, 1]] };

  const hero = { svg: $('#hero-kolam'), box: $('#hero-art'), tip: $('#tip'), seed: smallSeed(), key: '', cancel: null, open: -1, closeT: 0 };

  function chooseLayout(w, h) {
    let best = null;
    for (const key in LAYOUTS) {
      const L = LAYOUTS[key];
      const xs = L.c.map(c => c[0]), ys = L.c.map(c => c[1]);
      const W = Math.max(...xs) - Math.min(...xs) + 2 * L.r + 1.4;
      const top = L.lab.some(l => l[1] < 0) ? 1.1 : 0, bottom = L.lab.some(l => l[1] > 0) ? 1.3 : 0;
      const H = Math.max(...ys) - Math.min(...ys) + 2 * L.r + 1.2 + top + bottom;
      const s = Math.min(w / W, h / H);
      // prefer the bigger kolam when its dots still have room to breathe
      const score = s * (L.r === 3 ? (s >= 30 ? 1.35 : .6) : 1);
      if (!best || score > best.score) best = { key, L, s, score };
    }
    return best;
  }

  function heroDesign(L, seed) {
    const dots = [], cluster = [];
    L.c.forEach((c, ci) => K.diamond(L.r).forEach(p => { dots.push([p[0] + c[0], p[1] + c[1]]); cluster.push(ci); }));
    const board = new K.Board(dots), on = new Uint8Array(board.gaps.length), R = K.rng(seed);
    const sub = new K.Board(K.diamond(L.r));
    L.c.forEach(c => {
      const subOn = K.design(sub, { symmetry: 'rot4', seed: (R() * 4294967296) >>> 0 });
      sub.gaps.forEach((g, k) => {
        if (!subOn[k]) return;
        const a = sub.dots[g[0]], b = sub.dots[g[1]];
        const ia = board.index.get((a[0] + c[0]) + ',' + (a[1] + c[1])), ib = board.index.get((b[0] + c[0]) + ',' + (b[1] + c[1]));
        on[board.gapOf(ia, ib)] = 1;
      });
    });
    // the bridges between fields always cross: that's where the line passes from one to the next
    board.gaps.forEach((g, k) => { if (cluster[g[0]] !== cluster[g[1]]) on[k] = 1; });
    if (board.trace(on).length !== 1) return { board, on: K.design(board, { seed }) };
    return { board, on };
  }

  function drawHero(animateIt) {
    const w = hero.box.clientWidth, h = hero.box.clientHeight;
    if (!w || !h) return;
    const pick = chooseLayout(w, h), L = pick.L;
    hero.key = pick.key + ':' + Math.round(w) + 'x' + Math.round(h);
    if (hero.cancel) hero.cancel();
    hero.animating = false;
    hero.w = w; hero.h = h;
    closeTip(true);
    const { board, on } = heroDesign(L, hero.seed);
    const seedEl = $('#seed'); if (seedEl) seedEl.textContent = hero.seed.toLocaleString('en-IN');
    // fit including room for the field labels
    const ext = board.dots.slice();
    L.c.forEach((c, i) => ext.push([c[0], c[1] + (L.r + 1.15) * L.lab[i][1]]));
    const f = fit(ext, w, h, .7);
    const st = strokeFor(f.s);
    hero.svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    const H = paint(hero.svg, board, on, { s: f.s, ox: f.ox, oy: f.oy, lw: st.lw, dr: st.dr });
    // field labels
    const fs = clamp(f.s * .42, 13, 19);
    const labels = L.c.map((c, i) => {
      const t = el('text', { x: H.X([c[0], 0]), y: H.Y([0, c[1] + (L.r + .95) * L.lab[i][1]]) + (L.lab[i][1] > 0 ? fs * .35 : fs * .2), 'text-anchor': 'middle', class: 'k-label', 'font-size': fs }, hero.svg);
      t.textContent = FIELDS[i];
      return t;
    });
    // project dots
    const pd = [];
    L.c.forEach((c, ci) => PDOTS[L.r].forEach((o, j) => {
      const p = [c[0] + o[0], c[1] + o[1]], idx = pd.length;
      const g = el('g', { class: 'k-pdot', tabindex: 0, role: 'button', 'aria-label': PROJECTS[ci][j].t + ': ' + PROJECTS[ci][j].d }, hero.svg);
      el('circle', { cx: H.X(p), cy: H.Y(p), r: st.dr * 3.2, fill: 'transparent' }, g);
      el('circle', { class: 'ring', cx: H.X(p), cy: H.Y(p), r: st.dr * 2.4 }, g);
      el('circle', { class: 'core', cx: H.X(p), cy: H.Y(p), r: st.dr * 2 }, g);
      g.dataset.i = idx;
      pd.push({ g, x: H.X(p), y: H.Y(p), item: PROJECTS[ci][j] });
    }));
    hero.pd = pd;
    bindDots();
    const finish = () => {
      hero.animating = false;
      pd.forEach((d, i) => setTimeout(() => d.g.classList.add('live'), i * 140));
      if (hero.pending) { hero.pending = false; setTimeout(heroResize, 50); }
    };
    if (animateIt && !reduce) {
      labels.forEach((t, i) => t.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 600, delay: 600 + i * 900, fill: 'backwards' }));
      pd.forEach(d => d.g.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 500, delay: 900, fill: 'backwards' }));
      const len = H.lines.reduce((a, l) => a + l.line.getTotalLength(), 0);
      hero.animating = true;
      hero.cancel = animate(H, clamp(len / f.s * 22, 3200, 6200), finish);
    } else finish();
  }

  function bindDots() {
    hero.pd.forEach((d, i) => {
      d.g.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') openTip(i); });
      d.g.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') closeTip(); });
      d.g.addEventListener('click', () => { if (hero.open === i) go(d.item.h); else openTip(i); });
      d.g.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (hero.open === i) go(d.item.h); else openTip(i); } if (e.key === 'Escape') closeTip(true); });
      d.g.addEventListener('focus', () => openTip(i));
      d.g.addEventListener('blur', () => closeTip());
    });
  }
  function go(hash) { closeTip(true); const t = $(hash); if (t) t.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' }); history.replaceState(null, '', hash); }
  function openTip(i) {
    clearTimeout(hero.closeT);
    const d = hero.pd[i], tip = hero.tip;
    hero.pd.forEach(x => x.g.classList.remove('open'));
    d.g.classList.add('open');
    hero.open = i;
    tip.textContent = '';
    const b = document.createElement('b'); b.textContent = d.item.t;
    const f = document.createElement('span'); f.className = 'field'; f.textContent = d.item.f;
    const p = document.createElement('span'); p.textContent = d.item.d;
    const a = document.createElement('a'); a.href = d.item.h; a.textContent = 'Read about it';
    a.addEventListener('click', e => { e.preventDefault(); go(d.item.h); });
    tip.append(b, f, p, document.createElement('br'), a);
    tip.hidden = false;
    const W = hero.box.clientWidth, Hh = hero.box.clientHeight, tw = tip.offsetWidth, th = tip.offsetHeight, gap = 18;
    let x = d.x + gap, y = d.y - th / 2;
    if (x + tw > W - 8) x = d.x - gap - tw;
    if (x < 8) { x = clamp(d.x - tw / 2, 8, W - tw - 8); y = d.y + gap; if (y + th > Hh) y = d.y - gap - th; }
    tip.style.left = x + 'px'; tip.style.top = clamp(y, -20, Hh - th + 20) + 'px';
  }
  function closeTip(now) {
    clearTimeout(hero.closeT);
    const shut = () => { hero.tip.hidden = true; hero.open = -1; (hero.pd || []).forEach(x => x.g.classList.remove('open')); };
    if (now) shut(); else hero.closeT = setTimeout(shut, 350);
  }
  hero.tip.addEventListener('pointerenter', () => clearTimeout(hero.closeT));
  hero.tip.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') closeTip(); });
  hero.tip.addEventListener('focusin', () => clearTimeout(hero.closeT));
  document.addEventListener('pointerdown', e => { if (hero.open >= 0 && !hero.tip.contains(e.target) && !e.target.closest('.k-pdot')) closeTip(true); });
  $('#redraw').addEventListener('click', () => { hero.seed = smallSeed(); drawHero(true); });

  // Redraw when the box really changes size. Small changes during the intro
  // (a scrollbar appearing) wait until the line has finished drawing.
  let heroT = 0;
  function heroResize() {
    const w = hero.box.clientWidth, h = hero.box.clientHeight;
    if (!hero.key) { hero.w = w; hero.h = h; drawHero(true); return; }
    const big = Math.abs(w - hero.w) > 80 || Math.abs(h - hero.h) > 80;
    if (hero.animating && !big) { hero.pending = true; return; }
    if (Math.abs(w - hero.w) < 2 && Math.abs(h - hero.h) < 2) return;
    hero.w = w; hero.h = h; drawHero(false);
  }
  const heroRO = new ResizeObserver(() => { clearTimeout(heroT); heroT = setTimeout(heroResize, hero.key ? 160 : 0); });
  heroRO.observe(hero.box);

  /* ================= draw-when-seen helper ================= */
  function whenSeen(node, fn) {
    if (!('IntersectionObserver' in window)) { fn(); return; }
    const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { io.disconnect(); fn(); } }, { threshold: .35 });
    io.observe(node);
  }

  // A kolam drawn into a unit-scaled viewBox, so it scales with its box.
  function unitKolam(svg, board, on, opt) {
    const b = K.bounds(board.dots), pad = opt.pad || .8;
    svg.setAttribute('viewBox', `${b.x0 - pad} ${b.y0 - pad} ${b.w + pad * 2} ${b.h + pad * 2}`);
    svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
    return paint(svg, board, on, { s: 1, ox: 0, oy: 0, lw: opt.lw || .075, dr: opt.dr || .07, colors: opt.colors });
  }

  /* ================= 50 students ================= */
  {
    const svg = $('#fifty-kolam'), board = new K.Board(K.rect(10, 5));
    const on = K.design(board, { symmetry: 'mirror', seed: 50, density: .68 });
    const h = unitKolam(svg, board, on, { lw: .085, dr: .085 });
    if (!reduce) h.lines.forEach(L => [L.line, L.dust].forEach(p => p.style.opacity = 0));
    whenSeen(svg, () => { h.lines.forEach(L => [L.line, L.dust].forEach(p => p.style.opacity = '')); animate(h, 4200); });
  }

  /* ================= closing kolam ================= */
  {
    const svg = $('#end-kolam'), board = new K.Board(K.diamond(2));
    const h = unitKolam(svg, board, K.design(board, { symmetry: 'rot4' }), { lw: .09, dr: .085, pad: .7 });
    if (!reduce) h.lines.forEach(L => [L.line, L.dust].forEach(p => p.style.opacity = 0));
    whenSeen(svg, () => { h.lines.forEach(L => [L.line, L.dust].forEach(p => p.style.opacity = '')); animate(h, 2600); });
  }

  /* ================= your turn ================= */
  {
    const svg = $('#play-kolam'), say = $('#play-say'), size = $('#play-size'), sizeOut = $('#play-size-out');
    const COLORS = ['#f6f1e6', '#eba51e', '#a8d48f', '#94cdee', '#f2a59c', '#e8d09a'];
    const st = { shape: 'diamond', board: null, on: null, loops: 1, cancel: null, solvedFrom: 0 };
    function dotsFor() {
      const v = +size.value;
      return st.shape === 'diamond' ? K.diamond(v) : K.square(v + 1);
    }
    function symFor() { return st.shape === 'diamond' || (+size.value + 1) % 2 === 1 ? 'rot4' : 'mirror'; }
    function render(animateIt) {
      if (st.cancel) st.cancel();
      const h = unitKolam(svg, st.board, st.on, { lw: .085, dr: .075, colors: COLORS });
      st.loops = h.loops.length;
      if (h.loops.length === 1) h.lines[0].line.style.stroke = COLORS[0];
      // tap targets on every gap between neighbouring dots
      const g = el('g', null, svg);
      st.board.gaps.forEach((gap, k) => {
        const a = st.board.dots[gap[0]], b = st.board.dots[gap[1]];
        const c = el('circle', { cx: (a[0] + b[0]) / 2, cy: (a[1] + b[1]) / 2, r: .3, class: 'k-gap' }, g);
        c.addEventListener('click', () => toggle(k));
      });
      if (animateIt) st.cancel = animate(h, clamp(st.board.dots.length * 45, 1400, 3600));
      tell();
    }
    function tell(prev) {
      const n = st.loops;
      if (n === 1) say.textContent = st.solvedFrom > 1 ? `Back to one line, from ${st.solvedFrom} pieces. Every dot circled.` : 'One line. Every dot circled, and it ends where it began.';
      else say.textContent = `${n} separate lines. Tap the gaps between dots to join them up.`;
    }
    function toggle(k) {
      const before = st.loops;
      st.on[k] = st.on[k] ? 0 : 1;
      if (before > 1) st.solvedFrom = Math.max(st.solvedFrom, before);
      render(false);
      if (st.loops > 1) st.solvedFrom = Math.max(st.solvedFrom, st.loops);
      if (st.loops === 1 && before === 1) st.solvedFrom = 0;
      tell();
    }
    function fresh(animateIt) {
      st.board = new K.Board(dotsFor());
      st.on = K.design(st.board, { symmetry: symFor() });
      st.solvedFrom = 0;
      render(animateIt);
    }
    $$('[data-shape]').forEach(b => b.addEventListener('click', () => {
      st.shape = b.dataset.shape;
      $$('[data-shape]').forEach(x => x.setAttribute('aria-pressed', x === b ? 'true' : 'false'));
      fresh(true);
    }));
    size.addEventListener('input', () => { sizeOut.textContent = size.value; fresh(false); });
    size.addEventListener('change', () => fresh(true));
    $('#play-draw').addEventListener('click', () => fresh(true));
    $('#play-blank').addEventListener('click', () => { st.on = new Uint8Array(st.board.gaps.length); st.solvedFrom = 0; render(false); });
    $('#play-save').addEventListener('click', () => {
      // build a standalone picture: red floor, white line
      const b = K.bounds(st.board.dots), s = 60, pad = .9;
      const W = Math.round((b.w + pad * 2) * s), H = Math.round((b.h + pad * 2) * s), ox = (pad - b.x0) * s, oy = (pad - b.y0) * s;
      const loops = st.board.trace(st.on);
      let out = `<svg xmlns="${NS}" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><rect width="100%" height="100%" fill="#8a3726"/>`;
      loops.forEach((l, i) => {
        const d = K.pathD(l, s, ox, oy), c = loops.length === 1 ? COLORS[0] : COLORS[i % COLORS.length];
        out += `<path d="${d}" fill="none" stroke="rgba(246,241,230,.22)" stroke-width="${s * .26}" stroke-linecap="round" stroke-linejoin="round"/>`;
        out += `<path d="${d}" fill="none" stroke="${c}" stroke-width="${s * .085}" stroke-linecap="round" stroke-linejoin="round"/>`;
      });
      st.board.dots.forEach(p => { out += `<circle cx="${ox + p[0] * s}" cy="${oy + p[1] * s}" r="${s * .075}" fill="#f6f1e6"/>`; });
      out += '</svg>';
      const img = new Image();
      img.onload = () => {
        const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
        cv.getContext('2d').drawImage(img, 0, 0);
        cv.toBlob(blob => {
          try {
            const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'my-kolam.png';
            document.body.appendChild(a); a.click(); a.remove();
            setTimeout(() => URL.revokeObjectURL(a.href), 4000);
            say.textContent = 'Saved as my-kolam.png.';
          } catch (e) { say.textContent = 'Saving pictures is blocked here. Try it on the live site.'; }
        });
      };
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(out);
    });
    whenSeen(svg, () => fresh(true));
    // draw a still one right away so the board is never empty
    st.board = new K.Board(dotsFor()); st.on = K.design(st.board, { symmetry: symFor() }); render(false);
  }

  /* ================= luck (oncofind) ================= */
  {
    const svg = $('#luck-svg'), say = $('#luck-say');
    const rows = S.cohort(S.rng(472), 45), res = S.scan(rows);
    const x0 = 8, x1 = 592, yb = 222, top = 24, maxS = 2.9;
    const ys = v => yb - clamp(v, 0, maxS) / maxS * (yb - top);
    const surprise = p => -Math.log10(p);
    const bw = (x1 - x0) / res.length;
    el('line', { x1: x0, x2: x1, y1: yb, y2: yb, stroke: 'rgba(246,241,230,.5)', 'stroke-width': 2 }, svg);
    const bars = res.map((r, i) => el('rect', { x: x0 + i * bw + 4, width: bw - 8, y: yb, height: 0, fill: '#f6f1e6' }, svg));
    const thr = el('g', { opacity: 0 }, svg);
    const thrLine = el('line', { x1: x0, x2: x1, y1: ys(surprise(.05)), y2: ys(surprise(.05)), stroke: '#eba51e', 'stroke-width': 3, 'stroke-dasharray': '9 7' }, thr);
    const thrText = el('text', { x: x0 + 2, y: ys(surprise(.05)) - 10, 'font-size': 21, fill: '#eba51e', 'font-weight': 600 }, thr);
    thrText.textContent = 'Counts as a discovery';
    const bestI = res.reduce((bi, r, i) => r.p < res[bi].p ? i : bi, 0), best = res[bestI];
    const bestLab = el('text', { x: x0 + (bestI + 1) * bw - 2, 'text-anchor': 'end', 'font-size': 21, fill: '#f6f1e6', opacity: 0 }, svg);
    bestLab.textContent = best.hi + ' vs ' + best.lo + ' patients';
    const oneIn = p => Math.round(1 / p);
    const tryIt = () => {
      thr.setAttribute('opacity', 1);
      thrLine.setAttribute('y1', ys(surprise(.05))); thrLine.setAttribute('y2', ys(surprise(.05)));
      thrText.setAttribute('y', ys(surprise(.05)) - 10); thrText.textContent = 'Counts as a discovery';
      bestLab.textContent = best.hi + ' vs ' + best.lo + ' patients';
      res.forEach((r, i) => {
        const h = yb - ys(surprise(r.p));
        const apply = () => {
          bars[i].setAttribute('y', yb - h); bars[i].setAttribute('height', h);
          bars[i].setAttribute('fill', r.p < .05 ? '#eba51e' : '#f6f1e6'); bars[i].setAttribute('opacity', 1);
        };
        if (reduce) apply();
        else setTimeout(() => {
          bars[i].style.transformOrigin = `0 ${yb}px`; apply();
          bars[i].animate([{ transform: 'scaleY(0)' }, { transform: 'scaleY(1)' }], { duration: 260, easing: 'ease-out' });
        }, i * 70);
      });
      bestLab.setAttribute('y', ys(surprise(best.p)) - 10); bestLab.setAttribute('opacity', 1);
      say.textContent = `Split ${bestI + 1} looks like a discovery: about a 1 in ${oneIn(best.p)} chance it's a fluke. But it's the best of 17 tries, so something was bound to look good.`;
      $('#luck-fix').disabled = false;
      $('#luck-try').textContent = '1. Try 17 splits again';
    };
    $('#luck-try').addEventListener('click', tryIt);
    whenSeen(svg, tryIt);
    $('#luck-fix').addEventListener('click', () => {
      const need = surprise(.05 / res.length);
      thrLine.setAttribute('y1', ys(need)); thrLine.setAttribute('y2', ys(need));
      thrText.setAttribute('y', ys(need) - 10); thrText.textContent = 'Counts as a discovery, with my fix';
      let any = false;
      res.forEach((r, i) => {
        const lopsided = Math.min(r.hi, r.lo) < 10, passes = !lopsided && r.p * res.length < .05;
        any = any || passes;
        bars[i].setAttribute('opacity', lopsided ? .22 : 1);
        bars[i].setAttribute('fill', passes ? '#eba51e' : '#f6f1e6');
      });
      bestLab.textContent = best.hi + ' vs ' + best.lo + ': too lopsided';
      say.textContent = any ? 'With my fix, one split still clears the higher bar.' :
        'With my fix, a split has to clear a higher bar, because there were 17 tries. Splits with fewer than 10 patients in a group don\'t count (faded). Nothing clears it. Verdict: no effect, which is right, because there isn\'t one.';
      $('#luck-sim').disabled = false;
    });
    $('#luck-sim').addEventListener('click', () => {
      const btn = $('#luck-sim'); btn.disabled = true;
      $('#luck-sim-out').hidden = false;
      const r = S.rng(newSeed()), total = 1000;
      let k = 0, old = 0, neu = 0;
      const draw = () => {
        $('#sim-old').style.width = (old / total * 100) + '%'; $('#sim-new').style.width = (neu / total * 100) + '%';
        $('#sim-old-n').textContent = old; $('#sim-new-n').textContent = neu;
      };
      const chunk = () => {
        const end = Math.min(total, k + 25);
        for (; k < end; k++) {
          const sc = S.scan(S.cohort(r, 45));
          let min = 1; for (const x of sc) min = Math.min(min, x.p);
          if (min < .05) old++;
          let g = 1; for (const x of sc) if (Math.min(x.hi, x.lo) >= 10) g = Math.min(g, x.p);
          if (g * sc.length < .05) neu++;
        }
        draw();
        if (k < total) setTimeout(chunk, reduce ? 0 : 16);
        else {
          $('#sim-note').textContent = `Out of 1,000 imaginary studies of genes that do nothing, the old way announced a discovery ${old} times. With my fix, ${neu}. A fair test should be fooled about 50 times in 1,000.`;
          btn.disabled = false; btn.textContent = 'Run another 1,000';
        }
      };
      chunk();
    });
  }

  /* ================= body measures (IST-CBM) ================= */
  {
    const svg = $('#body-svg'), range = $('#body-t'), playBtn = $('#body-play'), ans = $('#body-ans');
    const mK = $('#m-knee'), mH = $('#m-hip'), mL = $('#m-lean');
    const G = 236, ank = [150, G], Ls = 64, Lt = 60, Lb = 74;
    const rad = d => d * Math.PI / 180;
    el('line', { x1: 4, x2: 266, y1: G, y2: G, stroke: 'rgba(246,241,230,.35)', 'stroke-width': 2 }, svg);
    el('path', { d: `M30 ${G} V176 H110 V${G} M30 176 V100`, fill: 'none', stroke: 'rgba(246,241,230,.35)', 'stroke-width': 5, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, svg);
    const body = el('g', null, svg);
    const limb = () => el('line', { stroke: '#f6f1e6', 'stroke-width': 7, 'stroke-linecap': 'round' }, body);
    const shank = limb(), thigh = limb(), trunk = limb(), arm1 = limb(), arm2 = limb();
    const head = el('circle', { r: 13, fill: 'none', stroke: '#f6f1e6', 'stroke-width': 6 }, body);
    const joints = [0, 1, 2, 3, 4].map(() => el('circle', { r: 4.5, fill: '#eba51e' }, body));
    function pose(t, dir) {
      const lean = t < .35 ? 8 + 37 * ease(t / .35) : t < .85 ? 45 - 40 * ease((t - .35) / .5) : 5;
      const knee = t < .3 ? 90 : t < .9 ? 90 - 88 * ease((t - .3) / .6) : 2;
      const phi = rad(14 * knee / 90), th = rad(knee), la = rad(lean);
      const K1 = [ank[0] + Math.sin(phi) * Ls, ank[1] - Math.cos(phi) * Ls];
      const Hp = [K1[0] - Math.sin(th) * Lt, K1[1] - Math.cos(th) * Lt];
      const Sh = [Hp[0] + Math.sin(la) * Lb, Hp[1] - Math.cos(la) * Lb];
      const Hd = [Sh[0] + Math.sin(la) * 18, Sh[1] - Math.cos(la) * 18];
      const al = rad(14 + lean * .7);
      const El = [Sh[0] + Math.sin(al) * 34, Sh[1] + Math.cos(al) * 34];
      const Hn = [El[0] + Math.sin(al + .3) * 30, El[1] + Math.cos(al + .3) * 30];
      const set = (l, a, b) => { l.setAttribute('x1', a[0]); l.setAttribute('y1', a[1]); l.setAttribute('x2', b[0]); l.setAttribute('y2', b[1]); };
      set(shank, ank, K1); set(thigh, K1, Hp); set(trunk, Hp, Sh); set(arm1, Sh, El); set(arm2, El, Hn);
      head.setAttribute('cx', Hd[0]); head.setAttribute('cy', Hd[1]);
      [ank, K1, Hp, Sh, El].forEach((p, i) => { joints[i].setAttribute('cx', p[0]); joints[i].setAttribute('cy', p[1]); });
      const sitY = ank[1] - Math.cos(rad(14)) * Ls, standY = ank[1] - Ls - Lt;
      const m = [knee / 90, clamp((sitY - Hp[1]) / (sitY - standY), 0, 1), lean / 45];
      mK.style.width = (clamp(m[0], 0, 1) * 100) + '%'; mH.style.width = (m[1] * 100) + '%'; mL.style.width = (clamp(m[2], 0, 1) * 100) + '%';
      let a;
      if (m[1] < .08 && m[2] < .4) a = 'Sitting';
      else if (m[1] > .93 && m[0] < .08) a = 'Standing';
      else a = dir >= 0 ? 'Getting up' : 'Sitting down';
      if (ans.textContent !== a) ans.textContent = a;
    }
    let playing = false, raf = 0, t = 0, dir = 1, last = 0, hold = 0;
    function loop(now) {
      if (!playing) return;
      const dt = Math.min(50, now - (last || now)); last = now;
      if (hold > 0) hold -= dt;
      else {
        t += dir * dt / 2600;
        if (t >= 1) { t = 1; dir = -1; hold = 900; }
        if (t <= 0) { t = 0; dir = 1; hold = 900; }
      }
      range.value = Math.round(t * 1000); pose(t, dir);
      raf = requestAnimationFrame(loop);
    }
    function setPlay(p) { playing = p; playBtn.textContent = p ? 'Pause' : 'Play'; cancelAnimationFrame(raf); if (p) { last = 0; raf = requestAnimationFrame(loop); } }
    playBtn.addEventListener('click', () => setPlay(!playing));
    range.addEventListener('input', () => { setPlay(false); const nt = range.value / 1000; pose(nt, nt >= t ? 1 : -1); t = nt; });
    pose(0, 1);
    if (!reduce) whenSeen(svg, () => setPlay(true));
  }

  /* ================= reachable? (ReachLM) ================= */
  {
    const svg = $('#reach-svg'), say = $('#reach-say'), H = 40;
    const NAMES = { app: 'Your app', up: 'Upload page', se: 'Search page', th: 'Make thumbnail', pl: 'Load a plugin', rs: 'resize()', fu: 'fetch_url()' };
    // two arrangements: left to right when there is room, top to bottom on phones
    const WIDE = { vb: [600, 252], dir: 'x', lib: [458, 6, 140, 238], libText: [468, 232],
      n: { app: [8, 104, 104], up: [146, 36, 122], se: [146, 172, 122], th: [298, 36, 134], pl: [298, 172, 134], rs: [470, 36, 118], fu: [470, 138, 118] } };
    const TALL = { vb: [340, 446], dir: 'y', lib: [4, 300, 332, 142], libText: [14, 434],
      n: { app: [110, 6, 120], up: [10, 104, 150], se: [180, 104, 150], th: [10, 204, 150], pl: [180, 204, 150], rs: [14, 330, 142], fu: [184, 330, 142] } };
    const CASES = [
      { path: [['app', 'up'], ['up', 'th'], ['th', 'fu']], say: 'Reachable. Your code can get to the broken part, so this warning is real for you. Fix this one first.' },
      { path: [['app', 'up'], ['up', 'th'], ['th', 'rs']], say: 'Never reached. The hole in the library is real, but nothing in your code leads to it. A plain scanner would still raise the alarm. This one can wait.' },
      { path: [['app', 'se'], ['se', 'pl'], ['pl', 'fu', 'unsure']], say: 'Can\'t tell. Which plugin runs is only decided while the app is running, so the code alone doesn\'t say. ReachLM marks it "unresolved", asks a person, and remembers their answer.' }
    ];
    let L = null, nodeEls = {}, gEdges = null, token = 0, current = 0, shown = false;
    function layout() {
      L = svg.clientWidth >= 470 || !svg.clientWidth ? WIDE : TALL;
      svg.setAttribute('viewBox', `0 0 ${L.vb[0]} ${L.vb[1]}`);
      svg.textContent = ''; nodeEls = {};
      el('rect', { x: L.lib[0], y: L.lib[1], width: L.lib[2], height: L.lib[3], fill: 'rgba(0,0,0,.14)', stroke: 'rgba(246,241,230,.35)', 'stroke-dasharray': '4 4', rx: 4 }, svg);
      const lt = el('text', { x: L.libText[0], y: L.libText[1], 'font-size': 13, fill: 'rgba(246,241,230,.8)' }, svg); lt.textContent = 'Someone else\'s library';
      gEdges = el('g', null, svg);
      const gNodes = el('g', null, svg);
      for (const k in L.n) {
        const [x, y, w] = L.n[k], bad = k === 'fu';
        const r = el('rect', { x, y, width: w, height: H, rx: 3, fill: 'transparent', stroke: bad ? '#eba51e' : '#f6f1e6', 'stroke-width': 2 }, gNodes);
        const t = el('text', { x: x + 10, y: y + 25, 'font-size': 15, fill: '#f6f1e6' }, gNodes); t.textContent = NAMES[k];
        if (bad) { const b = el('text', { x: x + 2, y: y + H + 18, 'font-size': 13, fill: '#eba51e' }, gNodes); b.textContent = 'known security hole'; }
        nodeEls[k] = { r, t };
      }
    }
    const edge = (a, b) => {
      const [ax, ay, aw] = L.n[a], [bx, by, bw] = L.n[b];
      if (L.dir === 'x') {
        const x1 = ax + aw, y1 = ay + H / 2, x2 = bx, y2 = by + H / 2, m = (x1 + x2) / 2;
        return `M${x1} ${y1} C${m} ${y1} ${m} ${y2} ${x2} ${y2}`;
      }
      const x1 = ax + aw / 2, y1 = ay + H, x2 = bx + bw / 2, y2 = by, m = (y1 + y2) / 2;
      return `M${x1} ${y1} C${x1} ${m} ${x2} ${m} ${x2} ${y2}`;
    };
    function run(ci, instant) {
      const my = ++token, C = CASES[ci];
      current = ci;
      gEdges.textContent = ''; say.textContent = '';
      for (const k in nodeEls) { nodeEls[k].r.setAttribute('fill', 'transparent'); nodeEls[k].t.setAttribute('fill', '#f6f1e6'); }
      const lit = k => { nodeEls[k].r.setAttribute('fill', k === 'fu' ? '#eba51e' : '#f6f1e6'); nodeEls[k].t.setAttribute('fill', '#3a1a10'); };
      lit('app');
      let i = 0;
      const next = () => {
        if (my !== token) return;
        if (i >= C.path.length) { say.textContent = C.say; return; }
        const [a, b, unsure] = C.path[i++];
        const p = el('path', { d: edge(a, b), fill: 'none', stroke: unsure ? '#eba51e' : '#f6f1e6', 'stroke-width': 2.5 }, gEdges);
        if (unsure) {
          p.setAttribute('stroke-dasharray', '5 6');
          const m = p.getPointAtLength(p.getTotalLength() / 2);
          const q = el('text', { x: m.x + 8, y: m.y + 7, 'font-size': 22, 'font-weight': 600, fill: '#eba51e' }, gEdges); q.textContent = '?';
        }
        if (reduce || instant) { if (!unsure) lit(b); next(); return; }
        const len = p.getTotalLength();
        if (!unsure) { p.style.strokeDasharray = len; p.style.strokeDashoffset = len; }
        const t0 = performance.now(), dur = 520;
        const step = now => {
          if (my !== token) return;
          const t = clamp((now - t0) / dur, 0, 1);
          if (!unsure) p.style.strokeDashoffset = len * (1 - t);
          if (t < 1) requestAnimationFrame(step);
          else { if (!unsure) { p.style.strokeDasharray = ''; lit(b); } setTimeout(next, 160); }
        };
        requestAnimationFrame(step);
      };
      next();
    }
    $$('[data-case]').forEach(b => b.addEventListener('click', () => {
      $$('[data-case]').forEach(x => x.setAttribute('aria-pressed', x === b ? 'true' : 'false'));
      run(+b.dataset.case);
    }));
    layout(); run(0, true);
    let lastW = svg.clientWidth;
    const reachRO = new ResizeObserver(() => {
      const w = svg.clientWidth, want = w >= 470 ? WIDE : TALL;
      if (want !== L) { layout(); run(current, true); }
      lastW = w;
    });
    reachRO.observe(svg);
    whenSeen(svg, () => { if (!shown) { shown = true; run(current); } });
  }

  /* ================= photos ================= */
  {
    const dlg = $('#zoom'), img = $('img', dlg), cap = $('p', dlg);
    $$('[data-zoom]').forEach(b => b.addEventListener('click', () => {
      img.src = b.dataset.zoom; img.alt = b.dataset.cap || ''; cap.textContent = b.dataset.cap || '';
      if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
    }));
    $('.close', dlg).addEventListener('click', () => dlg.close());
    dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
  }

  /* ================= copy buttons ================= */
  $$('[data-copy-from]').forEach(b => b.addEventListener('click', async () => {
    const src = document.getElementById(b.dataset.copyFrom), text = src ? src.textContent.trim() : '';
    const label = b.textContent;
    try { await navigator.clipboard.writeText(text); b.textContent = 'Copied'; }
    catch (e) {
      const range = document.createRange(); range.selectNodeContents(src);
      const sel = getSelection(); sel.removeAllRanges(); sel.addRange(range);
      b.textContent = 'Selected, press copy';
    }
    setTimeout(() => { b.textContent = label; }, 1600);
  }));

  /* ================= Bukpod: define a word in your own words ================= */
  {
    const form = $('#word-form'), input = $('#word-in'), wl = $('#word-w'), board = $('#word-board'), say = $('#word-say');
    const notes = new Map(); let cur = null;
    if (form) {
      $$('#toy-word .hard').forEach(b => b.addEventListener('click', () => {
        cur = b.dataset.w; wl.textContent = cur; form.hidden = false;
        input.value = notes.has(cur) ? notes.get(cur).querySelector('span').textContent : '';
        input.focus();
      }));
      form.addEventListener('submit', e => {
        e.preventDefault();
        const text = input.value.trim();
        if (!cur) return;
        if (!text) { say.textContent = 'Write it in your own words first. That is the whole idea.'; input.focus(); return; }
        let n = notes.get(cur);
        if (!n) {
          n = document.createElement('div'); n.className = 'note';
          const w = document.createElement('b'), m = document.createElement('span'), src = document.createElement('small');
          w.textContent = cur; src.textContent = 'from Crime and Punishment';
          n.append(w, m, src); board.append(n); notes.set(cur, n);
        }
        n.querySelector('span').textContent = text;
        $$('#toy-word .hard').forEach(b => { if (b.dataset.w === cur) b.classList.add('known'); });
        say.textContent = notes.size === 1 ? 'Pinned. Your lexicon: 1 word. In Bukpod it stays with this book.' : `Pinned. Your lexicon: ${notes.size} words. In Bukpod they stay with this book.`;
        form.hidden = true; cur = null;
      });
    }
  }

  /* ================= nav: mark the section in view ================= */
  {
    const links = $$('nav.top .links a[href^="#"]');
    const map = new Map(links.map(a => [a.getAttribute('href').slice(1), a]));
    const io = new IntersectionObserver(es => {
      es.forEach(e => { if (e.isIntersecting) { links.forEach(a => a.classList.remove('on')); const a = map.get(e.target.id); if (a) a.classList.add('on'); } });
    }, { rootMargin: '-45% 0px -50% 0px' });
    map.forEach((a, id) => { const s = document.getElementById(id); if (s) io.observe(s); });
  }
}
