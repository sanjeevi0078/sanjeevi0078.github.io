/* Statistics used by the interactive figures. Plain functions, no libraries.
   Everything shown on the site is computed here in the browser. */
(function (root) {
  'use strict';

  // Seeded random numbers (mulberry32), so a figure can be reproduced.
  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function randn(r) {
    let u = 0;
    while (u === 0) u = r();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * r());
  }

  // Complementary error function (Numerical Recipes erfcc, error < 1.2e-7).
  function erfc(x) {
    const z = Math.abs(x), t = 1 / (1 + 0.5 * z);
    const r = t * Math.exp(-z * z - 1.26551223 + t * (1.00002368 + t * (0.37409196 + t * (0.09678418 +
      t * (-0.18628806 + t * (0.27886807 + t * (-1.13520398 + t * (1.48851587 +
      t * (-0.82215223 + t * 0.17087277)))))))));
    return x >= 0 ? r : 2 - r;
  }
  // Upper tail of a chi-square with 1 degree of freedom.
  function chi2p1(c) { return c > 0 ? erfc(Math.sqrt(c / 2)) : 1; }

  function quantile(sorted, q) {
    const i = (sorted.length - 1) * q, lo = Math.floor(i), hi = Math.ceil(i);
    return sorted[lo] + (sorted[hi] - sorted[lo]) * (i - lo);
  }

  // A cohort with no real effect: survival is generated independently of expression.
  function cohort(r, n) {
    const rows = [];
    for (let i = 0; i < n; i++) {
      const expr = Math.exp(randn(r) * 0.6 + 2);            // log-normal expression
      const t = -Math.log(1 - r()) * 30;                     // exponential, mean 30 months
      const c = 12 + r() * 48;                               // censoring between 12 and 60 months
      rows.push({ expr, time: Math.min(t, c), event: t <= c ? 1 : 0 });
    }
    rows.sort((a, b) => a.time - b.time || b.event - a.event);
    return rows;
  }

  // Log-rank test for rows sorted by time; grp[i] is 1 or 0.
  function logrank(rows, grp) {
    let n = rows.length, n1 = 0;
    for (let i = 0; i < n; i++) n1 += grp[i];
    let O1 = 0, E1 = 0, V = 0, i = 0;
    while (i < rows.length) {
      const t = rows[i].time;
      let d = 0, d1 = 0, m = 0, m1 = 0;
      while (i < rows.length && rows[i].time === t) {
        d += rows[i].event; d1 += rows[i].event * grp[i];
        m++; m1 += grp[i]; i++;
      }
      if (d > 0 && n > 1) {
        const p1 = n1 / n;
        E1 += d * p1;
        V += d * p1 * (1 - p1) * (n - d) / (n - 1);
        O1 += d1;
      }
      n -= m; n1 -= m1;
    }
    const chi2 = V > 0 ? (O1 - E1) * (O1 - E1) / V : 0;
    return { chi2, p: chi2p1(chi2) };
  }

  // Kaplan-Meier steps for the rows where keep[i] is true.
  function km(rows, keep) {
    let atRisk = 0;
    for (let i = 0; i < rows.length; i++) if (keep[i]) atRisk++;
    const pts = [{ t: 0, s: 1 }];
    let s = 1, i = 0;
    while (i < rows.length) {
      const t = rows[i].time;
      let d = 0, m = 0;
      while (i < rows.length && rows[i].time === t) {
        if (keep[i]) { d += rows[i].event; m++; }
        i++;
      }
      if (m === 0) continue;
      if (d > 0) { s *= 1 - d / atRisk; pts.push({ t, s }); }
      atRisk -= m;
    }
    return pts;
  }

  const CUTS = Array.from({ length: 17 }, (_, k) => +(0.1 + 0.05 * k).toFixed(2)); // 10th to 90th percentile

  function split(rows, q) {
    const ex = rows.map(r => r.expr).sort((a, b) => a - b);
    const thr = quantile(ex, q);
    const grp = rows.map(r => (r.expr > thr ? 1 : 0));
    const hi = grp.reduce((a, b) => a + b, 0);
    return { q, thr, grp, hi, lo: rows.length - hi };
  }
  function scan(rows, cuts) {
    return (cuts || CUTS).map(q => {
      const s = split(rows, q);
      return Object.assign(s, { p: logrank(rows, s.grp).p });
    });
  }

  // How often does each reporting rule call pure noise "significant"?
  function fpr(seed, reps, n, onStep) {
    const r = rng(seed);
    let median = 0, best = 0, bonf = 0, guarded = 0;
    for (let k = 0; k < reps; k++) {
      const rows = cohort(r, n);
      const res = scan(rows);
      const med = res[8];                                     // the 50th percentile
      if (med.p < 0.05) median++;
      let min = res[0];
      for (const x of res) if (x.p < min.p) min = x;
      if (min.p < 0.05) best++;
      if (Math.min(1, min.p * res.length) < 0.05) bonf++;
      const ok = res.filter(x => Math.min(x.hi, x.lo) >= 10);
      let gmin = 1;
      for (const x of ok) gmin = Math.min(gmin, x.p);
      if (Math.min(1, gmin * res.length) < 0.05) guarded++;
      if (onStep && (k + 1) % 50 === 0) onStep(k + 1);
    }
    return { reps, median: median / reps, best: best / reps, bonf: bonf / reps, guarded: guarded / reps };
  }

  // Selecting features on all the data before cross-validation, versus inside each fold.
  function leakage(seed, opts) {
    const o = Object.assign({ n: 60, p: 2000, k: 20, folds: 5, reps: 10 }, opts || {});
    const r = rng(seed);
    const acc = { leaky: [], proper: [] };
    for (let rep = 0; rep < o.reps; rep++) {
      const X = Array.from({ length: o.n }, () => Float64Array.from({ length: o.p }, () => randn(r)));
      const y = Array.from({ length: o.n }, (_, i) => (i < o.n / 2 ? 1 : 0));
      for (let i = o.n - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [y[i], y[j]] = [y[j], y[i]]; }
      const order = Array.from({ length: o.n }, (_, i) => i);
      for (let i = o.n - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
      const fold = new Array(o.n);
      order.forEach((idx, pos) => { fold[idx] = pos % o.folds; });

      const top = idx => {                                    // k features with largest |t| on these samples
        const t = new Float64Array(o.p);
        for (let f = 0; f < o.p; f++) {
          let s1 = 0, s0 = 0, q1 = 0, q0 = 0, c1 = 0, c0 = 0;
          for (const i of idx) { const v = X[i][f]; if (y[i]) { s1 += v; q1 += v * v; c1++; } else { s0 += v; q0 += v * v; c0++; } }
          const m1 = s1 / c1, m0 = s0 / c0;
          const v1 = (q1 - c1 * m1 * m1) / (c1 - 1), v0 = (q0 - c0 * m0 * m0) / (c0 - 1);
          t[f] = Math.abs(m1 - m0) / Math.sqrt(v1 / c1 + v0 / c0 + 1e-12);
        }
        return Array.from(t.keys()).sort((a, b) => t[b] - t[a]).slice(0, o.k);
      };
      const all = Array.from({ length: o.n }, (_, i) => i);
      const leakyFeats = top(all);
      let hitL = 0, hitP = 0;
      for (let f = 0; f < o.folds; f++) {
        const tr = all.filter(i => fold[i] !== f), te = all.filter(i => fold[i] === f);
        const ownFeats = top(tr);
        for (const [feats, inc] of [[leakyFeats, 'L'], [ownFeats, 'P']]) {
          const c1 = feats.map(() => 0), c0 = feats.map(() => 0);
          let n1 = 0, n0 = 0;
          for (const i of tr) { const tgt = y[i] ? c1 : c0; feats.forEach((g, j) => { tgt[j] += X[i][g]; }); y[i] ? n1++ : n0++; }
          for (let j = 0; j < feats.length; j++) { c1[j] /= n1; c0[j] /= n0; }
          for (const i of te) {
            let d1 = 0, d0 = 0;
            feats.forEach((g, j) => { d1 += (X[i][g] - c1[j]) ** 2; d0 += (X[i][g] - c0[j]) ** 2; });
            if ((d1 < d0 ? 1 : 0) === y[i]) { if (inc === 'L') hitL++; else hitP++; }
          }
        }
      }
      acc.leaky.push(hitL / o.n); acc.proper.push(hitP / o.n);
    }
    const mean = a => a.reduce((s, v) => s + v, 0) / a.length;
    const sd = a => { const m = mean(a); return Math.sqrt(a.reduce((s, v) => s + (v - m) ** 2, 0) / (a.length - 1)); };
    return { opts: o, leaky: mean(acc.leaky), leakySd: sd(acc.leaky), proper: mean(acc.proper), properSd: sd(acc.proper) };
  }

  root.Stats = { rng, randn, erfc, chi2p1, quantile, cohort, logrank, km, CUTS, split, scan, fpr, leakage };
})(typeof window !== 'undefined' ? window : globalThis);
