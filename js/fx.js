/* Motion and small delights. Plain JavaScript, no libraries.
   Everything here is decoration: the page reads fine without it,
   and all of it switches off for people who ask for reduced motion. */
{
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = window.matchMedia('(pointer: fine)').matches;
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const NS = 'http://www.w3.org/2000/svg';
  const K = window.Kolam;

  const pointer = { x: -1e4, y: -1e4 };
  window.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { pointer.x = e.clientX; pointer.y = e.clientY; } }, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => { pointer.x = pointer.y = -1e4; });

  /* ============ letters that stretch toward the cursor ============
     Anybody has a width axis from 50 to 150. Each letter reads its distance
     to the pointer and widens and thickens as it gets close. */
  const PRESETS = {
    hero: { w: 78, g: 780, W: 110, G: 880, r: 170 },
    soft: { w: 112, g: 800, W: 146, G: 900, r: 170 },
    mark: { w: 52, g: 860, W: 124, G: 900, r: 300 }
  };
  const flexers = [];
  function split(el) {
    const label = el.textContent.replace(/\s+/g, ' ').trim();
    el.setAttribute('aria-label', label);
    const chars = [];
    const walk = node => {
      Array.from(node.childNodes).forEach(n => {
        if (n.nodeType === 3) {
          const frag = document.createDocumentFragment();
          n.textContent.split(/(\s+)/).forEach(part => {
            if (!part) return;
            if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(' ')); return; }
            const wd = document.createElement('span'); wd.className = 'wd'; wd.setAttribute('aria-hidden', 'true');
            for (const c of part) { const s = document.createElement('span'); s.className = 'ch'; s.textContent = c; wd.appendChild(s); chars.push(s); }
            frag.appendChild(wd);
          });
          n.replaceWith(frag);
        } else if (n.nodeType === 1) walk(n);
      });
    };
    walk(el);
    return chars;
  }
  $$('[data-prox]').forEach(el => {
    const P = PRESETS[el.dataset.prox] || PRESETS.soft;
    const chars = split(el);
    const st = chars.map(c => { c.style.setProperty('--w', P.w); c.style.setProperty('--g', P.g); return { c, w: P.w, g: P.g }; });
    flexers.push({ el, P, st, virt: null, seen: false });
  });
  let flexRaf = 0;
  function flexFrame(now) {
    flexRaf = 0;
    let busy = false;
    const vh = innerHeight;
    for (const f of flexers) {
      const r = f.el.getBoundingClientRect();
      if (r.bottom < -50 || r.top > vh + 50) continue;
      let vx = -1e4, vy = -1e4;
      if (f.virt) {
        const t = (now - f.virt.t0) / f.virt.ms;
        if (t >= 1) f.virt = null;
        else { vx = r.left - 150 + (r.width + 300) * t; vy = r.top + r.height / 2; busy = true; }
      }
      for (const s of f.st) {
        const b = s.c.getBoundingClientRect(), cx = b.left + b.width / 2, cy = b.top + b.height / 2;
        const d = Math.min(Math.hypot(cx - pointer.x, cy - pointer.y), Math.hypot(cx - vx, (cy - vy) * .6));
        const k = Math.pow(clamp(1 - d / f.P.r, 0, 1), 2);
        const tw = f.P.w + (f.P.W - f.P.w) * k, tg = f.P.g + (f.P.G - f.P.g) * k;
        const nw = s.w + (tw - s.w) * .2, ng = s.g + (tg - s.g) * .2;
        if (Math.abs(nw - s.w) > .05 || Math.abs(ng - s.g) > .05) {
          s.w = nw; s.g = ng; busy = true;
          s.c.style.setProperty('--w', nw.toFixed(2)); s.c.style.setProperty('--g', ng.toFixed(1));
        }
      }
    }
    if (busy) flexRaf = requestAnimationFrame(flexFrame);
  }
  const kickFlex = () => { if (!flexRaf) flexRaf = requestAnimationFrame(flexFrame); };
  if (!reduce) {
    if (fine) window.addEventListener('pointermove', kickFlex, { passive: true });
    window.addEventListener('scroll', kickFlex, { passive: true });
    // a slow wave runs once across each big line when it first comes into view
    const waveIO = new IntersectionObserver(es => es.forEach(e => {
      const f = flexers.find(x => x.el === e.target);
      if (e.isIntersecting && f && !f.seen && (fine || f.P === PRESETS.mark)) { f.seen = true; setTimeout(() => { f.virt = { t0: performance.now(), ms: f.P === PRESETS.hero ? 1700 : 1300 }; kickFlex(); }, f.P === PRESETS.hero ? 500 : 150); waveIO.unobserve(e.target); }
    }), { threshold: .5 });
    flexers.forEach(f => waveIO.observe(f.el));
  }


  /* ============ big type that fits its column ============
     Long words like "execution-alpha" can't wrap, so the type shrinks until
     the widest line fits. The footer name grows or shrinks to fill the width. */
  function fitAll() {
    $$('[data-fit]').forEach(el => {
      el.style.fontSize = '';
      const fill = el.dataset.fit === 'fill';
      const cs = getComputedStyle(el), avail = el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      let widest = 0;
      if (fill) {
        const r = document.createRange(); r.selectNodeContents(el); widest = r.getBoundingClientRect().width;
      } else {
        $$('.wd', el).forEach(w => { widest = Math.max(widest, w.getBoundingClientRect().right - el.getBoundingClientRect().left); });
        $$('.ln', el).forEach(l => { const r = document.createRange(); r.selectNodeContents(l); widest = Math.max(widest, r.getBoundingClientRect().width); });
      }
      if (!widest || !avail) return;
      const fs = parseFloat(getComputedStyle(el).fontSize);
      if (fill) el.style.fontSize = (fs * avail / widest * .985).toFixed(2) + 'px';
      else if (widest > avail * .985) el.style.fontSize = (fs * avail / widest * .97).toFixed(2) + 'px';
    });
  }
  fitAll();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitAll);
  let fitT = 0; window.addEventListener('resize', () => { clearTimeout(fitT); fitT = setTimeout(fitAll, 120); });

  /* ============ rice-flour trail ============
     The cursor leaves a fading line of flour, red on the white wall. */
  const cv = $('#flour');
  if (cv && fine && !reduce) {
    const ctx = cv.getContext('2d');
    let dpr = 1, pts = [], dust = [], raf = 0;
    const size = () => { dpr = Math.min(2, devicePixelRatio || 1); cv.width = innerWidth * dpr; cv.height = innerHeight * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); };
    size(); window.addEventListener('resize', size);
    const tone = new WeakMap();
    const colourFor = target => {
      const sec = target && target.closest ? target.closest('.toy, .floor, .wall, .marquee') : null;
      if (!sec) return '246,241,230';
      if (tone.has(sec)) return tone.get(sec);
      const m = getComputedStyle(sec).backgroundColor.match(/\d+(\.\d+)?/g) || [0, 0, 0];
      const lum = (.2126 * m[0] + .7152 * m[1] + .0722 * m[2]) / 255;
      const c = sec.classList.contains('marquee') ? '58,26,16' : lum > .6 ? '138,55,38' : '246,241,230';
      tone.set(sec, c); return c;
    };
    window.addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse') return;
      const now = performance.now(), c = colourFor(e.target);
      pts.push({ x: e.clientX, y: e.clientY, t: now, c });
      if (Math.random() < .7) dust.push({ x: e.clientX + (Math.random() - .5) * 9, y: e.clientY + (Math.random() - .5) * 9, t: now, r: .5 + Math.random() * 1.1, c });
      if (!raf) raf = requestAnimationFrame(draw);
    }, { passive: true });
    window.addEventListener('scroll', () => { pts = []; }, { passive: true });
    function draw(now) {
      raf = 0;
      ctx.clearRect(0, 0, innerWidth, innerHeight);
      pts = pts.filter(p => now - p.t < 650);
      dust = dust.filter(p => now - p.t < 900);
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1], b = pts[i], age = (now - b.t) / 650;
        ctx.strokeStyle = `rgba(${b.c},${(.85 * (1 - age)).toFixed(3)})`;
        ctx.lineWidth = 3.4 * (1 - age) + .4;
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      }
      for (const d of dust) {
        const age = (now - d.t) / 900;
        ctx.fillStyle = `rgba(${d.c},${(.7 * (1 - age)).toFixed(3)})`;
        ctx.beginPath(); ctx.arc(d.x, d.y + age * 6, d.r, 0, 6.283); ctx.fill();
      }
      if (pts.length || dust.length) raf = requestAnimationFrame(draw);
    }
  }

  /* ============ marquee that answers the scroll ============ */
  const track = $('.marquee .track');
  if (track && !reduce && track.animate) {
    const anim = track.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-50%)' }], { duration: 42000, iterations: Infinity });
    let lastY = scrollY, lastT = performance.now(), dir = 1, rate = 1, raf = 0;
    const settle = () => {
      raf = 0;
      const target = dir;
      rate += (target - rate) * .06;
      anim.playbackRate = rate;
      if (Math.abs(target - rate) > .01) raf = requestAnimationFrame(settle);
    };
    window.addEventListener('scroll', () => {
      const now = performance.now(), dy = scrollY - lastY, dt = Math.max(16, now - lastT);
      lastY = scrollY; lastT = now;
      if (dy) dir = dy > 0 ? 1 : -1;
      const boost = clamp(Math.abs(dy) / dt * 3, 0, 7);
      rate = dir * (1 + boost);
      anim.playbackRate = rate;
      if (!raf) raf = requestAnimationFrame(settle);
    }, { passive: true });
  }

  /* ============ the kolam that draws itself as you read ============ */
  {
    const svg = $('#story-kolam'), steps = $$('.story .step');
    if (svg && K && steps.length) {
      const board = new K.Board(K.diamond(2));
      const on = K.design(board, { symmetry: 'rot4', seed: 2027 });
      const loop = board.trace(on)[0];
      const b = K.bounds(board.dots), pad = .75;
      svg.setAttribute('viewBox', `${b.x0 - pad} ${b.y0 - pad} ${b.w + pad * 2} ${b.h + pad * 2}`);
      const d = K.pathD(loop, 1, 0, 0);
      const mk = (tag, a) => { const e = document.createElementNS(NS, tag); for (const k in a) e.setAttribute(k, a[k]); svg.appendChild(e); return e; };
      const ghost = mk('path', { d, fill: 'none', stroke: 'rgba(246,241,230,.1)', 'stroke-width': .07, 'stroke-linecap': 'round' });
      const dust = mk('path', { d, class: 'k-dust', 'stroke-width': .22 });
      const line = mk('path', { d, class: 'k-line', 'stroke-width': .075 });
      const order = K.shuffle(board.dots.map((_, i) => i), K.rng(7));
      const dots = board.dots.map(p => mk('circle', { cx: p[0], cy: p[1], r: .075, class: 'k-dot', opacity: 0 }));
      const tip = mk('circle', { r: .12, fill: '#eba51e', opacity: 0 });
      const len = line.getTotalLength();
      [line, dust].forEach(p => { p.style.strokeDasharray = len; p.style.strokeDashoffset = len; });
      let raf = 0, last = -1;
      const update = () => {
        raf = 0;
        const vh = innerHeight, a = steps[1].getBoundingClientRect(), z = steps[steps.length - 1].getBoundingClientRect();
        const p = reduce ? 1 : clamp((vh * .62 - a.top) / (z.top + z.height * .45 - a.top), 0, 1);
        let active = 0;
        steps.forEach((s, i) => { if (s.getBoundingClientRect().top < vh * .62) active = i; });
        steps.forEach((s, i) => s.classList.toggle('on', reduce || i === active));
        if (Math.abs(p - last) < .0005) return;
        last = p;
        const dotP = clamp(p / .28, 0, 1);
        order.forEach((di, k) => dots[di].setAttribute('opacity', k < dotP * dots.length ? 1 : 0));
        const lineP = clamp((p - .34) / .58, 0, 1);
        [line, dust].forEach(el => { el.style.strokeDashoffset = len * (1 - lineP); });
        ghost.setAttribute('opacity', p > .02 ? 0 : 1);
        if (lineP > 0 && lineP < 1) {
          const pt = line.getPointAtLength(len * lineP);
          tip.setAttribute('cx', pt.x); tip.setAttribute('cy', pt.y); tip.setAttribute('opacity', 1);
        } else if (lineP >= 1) {
          const pt = line.getPointAtLength(0);
          tip.setAttribute('cx', pt.x); tip.setAttribute('cy', pt.y); tip.setAttribute('opacity', 1);
        } else tip.setAttribute('opacity', 0);
        line.style.stroke = lineP >= 1 ? '#eba51e' : '';
      };
      window.addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(update); }, { passive: true });
      window.addEventListener('resize', () => { last = -1; update(); });
      update();
    }
  }

  /* ============ reveal on scroll ============ */
  {
    const els = $$('[data-reveal]');
    if (reduce || !('IntersectionObserver' in window)) els.forEach(e => e.classList.add('in'));
    else {
      const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: .12, rootMargin: '0px 0px -6% 0px' });
      els.forEach(e => io.observe(e));
    }
  }

  /* ============ numbers that count up ============ */
  {
    const els = $$('[data-count]');
    if (!reduce && 'IntersectionObserver' in window) {
      const fmt = n => Math.round(n).toLocaleString('en-US');
      els.forEach(e => { e.dataset.final = e.textContent; });
      const io = new IntersectionObserver(es => es.forEach(en => {
        if (!en.isIntersecting) return;
        io.unobserve(en.target);
        const el = en.target, to = +el.dataset.count, t0 = performance.now(), ms = to > 100 ? 1600 : 1100;
        const step = now => {
          const t = clamp((now - t0) / ms, 0, 1), k = 1 - Math.pow(1 - t, 3);
          el.textContent = t < 1 ? fmt(to * k) : el.dataset.final;
          if (t < 1) requestAnimationFrame(step);
        };
        el.textContent = '0';
        requestAnimationFrame(step);
      }), { threshold: .6 });
      els.forEach(e => io.observe(e));
    }
  }

  /* ============ buttons that lean toward the cursor ============ */
  if (fine && !reduce) {
    $$('.mag').forEach(b => {
      b.addEventListener('pointermove', e => {
        const r = b.getBoundingClientRect();
        const dx = (e.clientX - (r.left + r.width / 2)) / r.width, dy = (e.clientY - (r.top + r.height / 2)) / r.height;
        b.style.transform = `translate(${(dx * 10).toFixed(1)}px, ${(dy * 8).toFixed(1)}px)`;
      });
      b.addEventListener('pointerleave', () => { b.style.transform = ''; });
    });
  }

  /* ============ reading progress on the nav ============ */
  {
    const nav = $('nav.top');
    let raf = 0;
    const set = () => { raf = 0; const h = document.documentElement.scrollHeight - innerHeight; nav.style.setProperty('--p', h > 0 ? (scrollY / h).toFixed(4) : 0); };
    window.addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(set); }, { passive: true });
    set();
  }

  /* ============ the time in Dindigul ============ */
  {
    const el = $('#clock');
    if (el && window.Intl) {
      const f = new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit', hour12: true });
      const tick = () => {
        el.textContent = '';
        const dot = document.createElement('i'); dot.className = 'pulse'; dot.setAttribute('aria-hidden', 'true');
        el.append(dot, document.createTextNode(`It's ${f.format(new Date()).toLowerCase()} in Dindigul, Tamil Nadu.`));
      };
      tick(); setInterval(tick, 30000);
    }
  }
}
