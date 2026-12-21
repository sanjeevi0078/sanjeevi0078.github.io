/* Kolam engine.
   A pulli kolam is drawn around a set of dots. Between two neighbouring dots the
   line either crosses itself (an X) or turns back. Which gaps get a crossing
   decides how many separate loops you end up with.

   The rule used here: treat the dots as points and the crossings as links.
   If the links connect every dot and the number of ways to pick a tree from
   them is odd, the drawing is a single closed line. (This is the medial-graph
   theorem: a plane graph has one straight-ahead circuit exactly when its
   spanning-tree count is odd.) Everything below is plain JavaScript. */
(function (root) {
  'use strict';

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
  function shuffle(arr, r) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      const t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
    return arr;
  }

  /* ---------- dot layouts ---------- */
  function square(n) {
    const d = [];
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) d.push([x, y]);
    return d;
  }
  function diamond(r) {
    const d = [];
    for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (Math.abs(x) + Math.abs(y) <= r) d.push([x, y]);
    return d;
  }
  function rect(w, h) {
    const d = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) d.push([x, y]);
    return d;
  }

  /* ---------- board: dots and the gaps between neighbours ---------- */
  function Board(dots) {
    this.dots = dots.map(p => [p[0], p[1]]);
    this.index = new Map();
    this.dots.forEach((p, i) => this.index.set(p[0] + ',' + p[1], i));
    this.gaps = [];             // [i, j] with j to the right of or below i
    this.gapIndex = new Map();
    this.dots.forEach((p, i) => {
      const right = this.index.get((p[0] + 1) + ',' + p[1]);
      const down = this.index.get(p[0] + ',' + (p[1] + 1));
      if (right !== undefined) { this.gapIndex.set(i + '-' + right, this.gaps.length); this.gaps.push([i, right]); }
      if (down !== undefined) { this.gapIndex.set(i + '-' + down, this.gaps.length); this.gaps.push([i, down]); }
    });
  }
  Board.prototype.gapOf = function (i, j) {
    const k = this.gapIndex.get(i + '-' + j);
    return k !== undefined ? k : this.gapIndex.get(j + '-' + i);
  };

  /* Is every dot reachable from every other through crossings? */
  Board.prototype.connected = function (on) {
    const n = this.dots.length, parent = new Int32Array(n);
    for (let i = 0; i < n; i++) parent[i] = i;
    const find = x => { while (parent[x] !== x) { parent[x] = parent[parent[x]]; x = parent[x]; } return x; };
    let comps = n;
    for (let g = 0; g < this.gaps.length; g++) if (on[g]) {
      const a = find(this.gaps[g][0]), b = find(this.gaps[g][1]);
      if (a !== b) { parent[a] = b; comps--; }
    }
    return comps === 1;
  };

  /* Parity of the spanning-tree count: determinant of the reduced Laplacian over GF(2). */
  Board.prototype.oddTrees = function (on) {
    const n = this.dots.length - 1;
    if (n <= 0) return true;
    const W = Math.ceil(n / 32), rows = [];
    for (let i = 0; i < n; i++) rows.push(new Uint32Array(W));
    const flip = (i, j) => { if (i < n && j < n) rows[i][j >>> 5] ^= (1 << (j & 31)); };
    for (let g = 0; g < this.gaps.length; g++) if (on[g]) {
      const a = this.gaps[g][0], b = this.gaps[g][1];
      flip(a, a); flip(b, b); flip(a, b); flip(b, a);
    }
    for (let c = 0; c < n; c++) {
      const w = c >>> 5, bit = 1 << (c & 31);
      let p = -1;
      for (let r = c; r < n; r++) if (rows[r][w] & bit) { p = r; break; }
      if (p < 0) return false;
      if (p !== c) { const t = rows[p]; rows[p] = rows[c]; rows[c] = t; }
      const pr = rows[c];
      for (let r = c + 1; r < n; r++) if (rows[r][w] & bit) {
        const rr = rows[r];
        for (let k = w; k < W; k++) rr[k] ^= pr[k];
      }
    }
    return true;
  };

  /* Walk the line. Coordinates are doubled so dots sit on even points and the
     line passes through the odd midpoints between them. Returns every loop. */
  Board.prototype.trace = function (on) {
    const idx = this.index, dots = this.dots;
    const isDot = (X, Y) => (X % 2 === 0 && Y % 2 === 0) ? idx.get((X / 2) + ',' + (Y / 2)) : undefined;
    const crossAt = (X, Y) => {
      // midpoint between two lattice points; a crossing only if both are dots and the gap is on
      let a, b;
      if (Math.abs(X % 2) === 1) { a = isDot(X - 1, Y); b = isDot(X + 1, Y); }
      else { a = isDot(X, Y - 1); b = isDot(X, Y + 1); }
      if (a === undefined || b === undefined) return false;
      return !!on[this.gapOf(a, b)];
    };
    const seen = new Set(), loops = [];
    const segKey = (X1, Y1, X2, Y2) => (X1 < X2 || (X1 === X2 && Y1 < Y2)) ? X1 + ',' + Y1 + ':' + X2 + ',' + Y2 : X2 + ',' + Y2 + ':' + X1 + ',' + Y1;
    for (let i = 0; i < dots.length; i++) {
      const X0 = dots[i][0] * 2, Y0 = dots[i][1] * 2;
      // the four sides of this dot's little diamond, each walked in a fixed starting direction
      const starts = [[X0 + 1, Y0, -1, 1], [X0, Y0 + 1, -1, -1], [X0 - 1, Y0, 1, -1], [X0, Y0 - 1, 1, 1]];
      for (const s of starts) {
        if (seen.has(segKey(s[0], s[1], s[0] + s[2], s[1] + s[3]))) continue;
        let X = s[0], Y = s[1], dx = s[2], dy = s[3];
        const pts = [], kinds = [];
        let guard = 0;
        do {
          pts.push([X / 2, Y / 2]);
          const NX = X + dx, NY = Y + dy;
          seen.add(segKey(X, Y, NX, NY));
          X = NX; Y = NY;
          const cross = crossAt(X, Y);
          kinds.push(cross ? 1 : 0);
          if (!cross) { if (Math.abs(X % 2) === 1) dx = -dx; else dy = -dy; }
          if (++guard > 100000) throw new Error('kolam: runaway trace');
        } while (!(X === s[0] && Y === s[1] && dx === s[2] && dy === s[3]));
        // kinds[k] describes the point after pts[k]; rotate so kinds line up with pts
        kinds.unshift(kinds.pop());
        loops.push({ pts: pts, cross: kinds });
      }
    }
    return loops;
  };

  /* ---------- symmetry ---------- */
  function symmetryMaps(dots, kind) {
    if (!kind || kind === 'none') return [p => p];
    let cx = 0, cy = 0;
    dots.forEach(p => { cx += p[0]; cy += p[1]; });
    cx /= dots.length; cy /= dots.length;
    const rot = p => [cx - (p[1] - cy), cy + (p[0] - cx)];
    if (kind === 'rot4') return [p => p, rot, p => rot(rot(p)), p => rot(rot(rot(p)))];
    if (kind === 'mirror') return [p => p, p => [2 * cx - p[0], p[1]]];
    return [p => p];
  }

  /* Gap orbits under the symmetry; each orbit is switched on or off together. */
  function orbits(board, kind) {
    const maps = symmetryMaps(board.dots, kind);
    const done = new Int8Array(board.gaps.length), out = [];
    const key = p => Math.round(p[0] * 2) / 2 + ',' + Math.round(p[1] * 2) / 2;
    for (let g = 0; g < board.gaps.length; g++) {
      if (done[g]) continue;
      const orbit = [];
      for (const m of maps) {
        const a = board.index.get(key(m(board.dots[board.gaps[g][0]])));
        const b = board.index.get(key(m(board.dots[board.gaps[g][1]])));
        if (a === undefined || b === undefined) return null; // layout not symmetric
        const h = board.gapOf(a, b);
        if (h !== undefined && !done[h]) { done[h] = 1; orbit.push(h); }
      }
      out.push(orbit);
    }
    return out;
  }

  /* Pick crossings so the result is one closed line.
     density: roughly what share of gaps should cross (0..1). */
  function design(board, opts) {
    opts = opts || {};
    const r = rng(opts.seed == null ? (Math.random() * 4294967296) >>> 0 : opts.seed);
    const density = opts.density == null ? 0.62 : opts.density;
    const kinds = [opts.symmetry || 'none'];
    if (kinds[0] !== 'none') kinds.push('none');
    for (const kind of kinds) {
      const orb = orbits(board, kind);
      if (!orb) continue;
      for (let attempt = 0; attempt < 60; attempt++) {
        const on = new Uint8Array(board.gaps.length).fill(1);
        const order = shuffle(orb.slice(), r);
        const target = Math.round(board.gaps.length * density);
        let count = board.gaps.length;
        // remove orbits while staying connected, down to the target density
        for (const o of order) {
          if (count <= target) break;
          o.forEach(g => on[g] = 0);
          if (board.connected(on)) count -= o.length;
          else o.forEach(g => on[g] = 1);
        }
        if (board.oddTrees(on)) return on;
        // nudge: flip single orbits until the tree count turns odd
        for (let step = 0; step < 400; step++) {
          const o = orb[Math.floor(r() * orb.length)];
          const was = on[o[0]];
          o.forEach(g => on[g] = was ? 0 : 1);
          if (!board.connected(on)) { o.forEach(g => on[g] = was); continue; }
          if (board.oddTrees(on)) return on;
        }
      }
    }
    // always possible: a random spanning tree has exactly one tree
    return spanningTree(board, r);
  }

  function spanningTree(board, r) {
    const n = board.dots.length, parent = new Int32Array(n);
    for (let i = 0; i < n; i++) parent[i] = i;
    const find = x => { while (parent[x] !== x) { parent[x] = parent[parent[x]]; x = parent[x]; } return x; };
    const on = new Uint8Array(board.gaps.length);
    const order = shuffle(board.gaps.map((_, i) => i), r);
    for (const g of order) {
      const a = find(board.gaps[g][0]), b = find(board.gaps[g][1]);
      if (a !== b) { parent[a] = b; on[g] = 1; }
    }
    return on;
  }

  /* SVG path for one loop. Corners (turns) become rounded arcs around dots;
     crossings stay straight. */
  function pathD(loop, s, ox, oy) {
    const P = loop.pts, n = P.length;
    const X = i => ox + P[(i + n) % n][0] * s, Y = i => oy + P[(i + n) % n][1] * s;
    const mx = i => (X(i) + X(i + 1)) / 2, my = i => (Y(i) + Y(i + 1)) / 2;
    let d = 'M' + mx(0).toFixed(2) + ' ' + my(0).toFixed(2);
    for (let i = 1; i <= n; i++) {
      d += 'Q' + X(i).toFixed(2) + ' ' + Y(i).toFixed(2) + ' ' + mx(i).toFixed(2) + ' ' + my(i).toFixed(2);
    }
    return d + 'Z';
  }

  function bounds(dots) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    dots.forEach(p => { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); });
    return { x0, y0, x1, y1, w: x1 - x0, h: y1 - y0 };
  }

  root.Kolam = { rng, shuffle, square, diamond, rect, Board, design, spanningTree, pathD, bounds };
})(typeof window !== 'undefined' ? window : globalThis);
