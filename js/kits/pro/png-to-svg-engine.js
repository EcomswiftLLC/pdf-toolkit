// Raster to vector tracer, written for this tool. It runs inside a Blob worker, so the function below is self-contained:
// it must not use anything from outside its own body.
//
// Pipeline: clean up -> pick colours (OKLab) -> label pixels -> remove specks -> split the picture into shared border arcs
// -> place each border point at sub-pixel accuracy from the soft edge pixels -> find corners and straight runs
// -> least-squares cubic curves. Every border between two colours is fitted once and used by both sides, so shapes never drift apart.
export function traceEngine(post) {
  let img = null, src2 = null, run = 0, stage = null, stageKey = '';
  const lin = new Float64Array(256);
  for (let i = 0; i < 256; i++) { const c = i / 255; lin[i] = c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
  const lab = (r, g, b) => {
    const R = lin[r < 0 ? 0 : r > 255 ? 255 : Math.round(r)], G = lin[g < 0 ? 0 : g > 255 ? 255 : Math.round(g)], B = lin[b < 0 ? 0 : b > 255 ? 255 : Math.round(b)];
    const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B), m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B), s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
    return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
  };
  const d2 = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
  const hex = c => '#' + c.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
  const STOP = { stop: true };
  async function step(id, p, text) { if (id !== run) throw STOP; post({ type: 'progress', id, p, text }); await new Promise(r => setTimeout(r, 0)); if (id !== run) throw STOP; }

  // ------------------------------------------------------------ 1. clean up
  // Average each pixel with similar neighbours only. Removes JPEG noise and paper grain without softening edges.
  function calm(src, w, h, thr, rad) {
    const out = new Uint8ClampedArray(src);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4; if (src[i + 3] < 128) continue;
      const r = src[i], g = src[i + 1], b = src[i + 2]; let R = 0, G = 0, B = 0, n = 0;
      for (let v = Math.max(0, y - rad), ve = Math.min(h - 1, y + rad); v <= ve; v++) for (let u = Math.max(0, x - rad), ue = Math.min(w - 1, x + rad), j = (v * w + u) * 4; u <= ue; u++, j += 4) {
        if (src[j + 3] < 128) continue;
        if (Math.abs(src[j] - r) + Math.abs(src[j + 1] - g) + Math.abs(src[j + 2] - b) <= thr) { R += src[j]; G += src[j + 1]; B += src[j + 2]; n++; }
      }
      out[i] = R / n; out[i + 1] = G / n; out[i + 2] = B / n;
    }
    return out;
  }
  // Soft edge pixels lie between the two colours beside them. Give each one the nearer colour, so blends never become extra colours.
  function snap(src, w, h, dist, thr) {
    const out = new Uint8ClampedArray(src), O = [dist, dist * w, dist * w + dist, dist * w - dist];
    for (let y = dist; y < h - dist; y++) for (let x = dist; x < w - dist; x++) {
      const i = (y * w + x) * 4; if (src[i + 3] < 128) continue;
      let best = thr, bj = -1;
      for (let k = 0; k < 4; k++) {
        const a = i - O[k] * 4, b = i + O[k] * 4;
        if (src[a + 3] < 128 || src[b + 3] < 128) continue;
        const ab = Math.abs(src[a] - src[b]) + Math.abs(src[a + 1] - src[b + 1]) + Math.abs(src[a + 2] - src[b + 2]);
        if (ab <= best) continue;
        const ca = Math.abs(src[a] - src[i]) + Math.abs(src[a + 1] - src[i + 1]) + Math.abs(src[a + 2] - src[i + 2]);
        const cb = Math.abs(src[b] - src[i]) + Math.abs(src[b + 1] - src[i + 1]) + Math.abs(src[b + 2] - src[i + 2]);
        if (ca + cb <= ab * 1.12 + 6) { best = ab; bj = ca <= cb ? a : b; }
      }
      if (bj >= 0) { out[i] = src[bj]; out[i + 1] = src[bj + 1]; out[i + 2] = src[bj + 2]; }
    }
    return out;
  }
  // ------------------------------------------------------------ 2. colours
  function palette(S, src, w, h, K, minD, photo, noisy) {
    const N = w * h, bw = new Float32Array(262144), bf = new Float32Array(262144), br = new Float64Array(262144), bg = new Float64Array(262144), bb = new Float64Array(262144);
    let opaque = 0;
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i += 4) {
      if (S[i + 3] < 128) continue; opaque++;
      let edge = 0;
      if (x > 0) edge = Math.max(edge, Math.abs(src[i] - src[i - 4]) + Math.abs(src[i + 1] - src[i - 3]) + Math.abs(src[i + 2] - src[i - 2]) + Math.abs(src[i + 3] - src[i - 1]));
      if (x < w - 1) edge = Math.max(edge, Math.abs(src[i] - src[i + 4]) + Math.abs(src[i + 1] - src[i + 5]) + Math.abs(src[i + 2] - src[i + 6]) + Math.abs(src[i + 3] - src[i + 7]));
      if (y > 0) { const j = i - w * 4; edge = Math.max(edge, Math.abs(src[i] - src[j]) + Math.abs(src[i + 1] - src[j + 1]) + Math.abs(src[i + 2] - src[j + 2]) + Math.abs(src[i + 3] - src[j + 3])); }
      if (y < h - 1) { const j = i + w * 4; edge = Math.max(edge, Math.abs(src[i] - src[j]) + Math.abs(src[i + 1] - src[j + 1]) + Math.abs(src[i + 2] - src[j + 2]) + Math.abs(src[i + 3] - src[j + 3])); }
      const flat = edge < 36, q = flat || photo ? 1 : 0.02, k = (S[i] >> 2) << 12 | (S[i + 1] >> 2) << 6 | S[i + 2] >> 2;
      bw[k] += q; if (flat) bf[k]++; br[k] += S[i] * q; bg[k] += S[i + 1] * q; bb[k] += S[i + 2] * q;
    }
    if (!opaque) return [];
    let pts = [];
    for (let k = 0; k < 262144; k++) if (bw[k] > 0) { const r = br[k] / bw[k], g = bg[k] / bw[k], b = bb[k] / bw[k]; pts.push({ w: bw[k], f: bf[k], c: [r, g, b], l: lab(r, g, b) }); }
    pts.sort((a, b) => b.w - a.w);
    if (pts.length > 9000) pts = pts.slice(0, 9000);
    // start from the heaviest colour, then keep adding the colour that is worst served
    const start = Math.min(pts.length, photo ? Math.max(48, K * 2) : 72), cen = [pts[0].l.slice()], near = pts.map(p => d2(p.l, pts[0].l));
    while (cen.length < start) {
      let bi = -1, bs = 1e-7; for (let i = 0; i < pts.length; i++) { const s = near[i] * Math.pow(pts[i].w, photo ? 0.6 : 0.4); if (s > bs) { bs = s; bi = i; } }
      if (bi < 0) break;
      const c = pts[bi].l.slice(); cen.push(c); for (let i = 0; i < pts.length; i++) { const d = d2(pts[i].l, c); if (d < near[i]) near[i] = d; }
    }
    const assign = (C, rounds) => {
      let cl = [];
      for (let t = 0; t < rounds; t++) {
        cl = C.map(() => ({ w: 0, f: 0, l: [0, 0, 0], c: [0, 0, 0], top: null }));
        for (const p of pts) {
          let bi = 0, bd = 9; for (let i = 0; i < C.length; i++) { const d = d2(p.l, C[i]); if (d < bd) { bd = d; bi = i; } }
          const c = cl[bi]; c.w += p.w; c.f += p.f; for (let q = 0; q < 3; q++) { c.l[q] += p.l[q] * p.w; c.c[q] += p.c[q] * p.w; } if (!c.top || p.w > c.top.w) c.top = p;
        }
        cl = cl.filter(c => c.w > 0); for (const c of cl) for (let q = 0; q < 3; q++) { c.l[q] /= c.w; c.c[q] /= c.w; }
        C = cl.map(c => c.l);
      }
      return cl;
    };
    let cl = assign(cen, 4);
    const total = cl.reduce((a, c) => a + c.w, 0);
    if (!photo && cl.length > 2) { // drop leftovers of soft edges: tiny colours, and colours that are only a blend of two bigger ones
      const minFlat = Math.max(5, opaque * 1.5e-5);
      const keep = cl.filter(c => {
        if (c.f >= minFlat && c.f / opaque > 0.004) return true;
        for (const a of cl) for (const b of cl) {
          if (a === b || a === c || b === c || a.w < c.w * 4 || b.w < c.w * 4) continue;
          let dot = 0, len = 0; for (let q = 0; q < 3; q++) { dot += (c.c[q] - a.c[q]) * (b.c[q] - a.c[q]); len += (b.c[q] - a.c[q]) ** 2; }
          const t = dot / (len || 1); if (t < 0.04 || t > 0.96) continue;
          let e = 0; for (let q = 0; q < 3; q++) e += (a.c[q] + t * (b.c[q] - a.c[q]) - c.c[q]) ** 2;
          if (e < 260) return false;
        }
        return c.f >= minFlat || c.w / total > 0.01;
      });
      if (keep.length) cl = keep;
      const big = cl.filter(c => c.w / total > 0.02), clean = cl.filter(c => !noisy || c.w / total > 0.02 || !big.some(b => b !== c && d2(b.l, c.l) < 0.03)); if (clean.length) cl = clean;
    }
    for (;;) { // merge the two groups that are cheapest to join until the count fits and no near-duplicates are left
      if (cl.length < 2) break;
      let bc = Infinity, A = 0, B = 0, close = Infinity, CA = 0, CB = 0;
      for (let i = 0; i < cl.length; i++) for (let j = i + 1; j < cl.length; j++) {
        const d = d2(cl[i].l, cl[j].l), m = Math.pow(cl[i].w * cl[j].w / (cl[i].w + cl[j].w) / total, photo ? 0.7 : 0.4), c = d * m;
        if (c < bc) { bc = c; A = i; B = j; } if (d < close) { close = d; CA = i; CB = j; }
      }
      if (close < minD * minD) { A = CA; B = CB; } else if (cl.length <= K) break;
      const a = cl[A], b = cl[B], W = a.w + b.w, n = { w: W, f: a.f + b.f, l: [0, 0, 0], c: [0, 0, 0], top: a.top.w > b.top.w ? a.top : b.top };
      for (let q = 0; q < 3; q++) { n.l[q] = (a.l[q] * a.w + b.l[q] * b.w) / W; n.c[q] = (a.c[q] * a.w + b.c[q] * b.w) / W; }
      cl.splice(B, 1); cl[A] = n;
    }
    cl = assign(cl.map(c => (photo ? c.l : c.top.l)), photo ? 4 : 1);
    return cl.map(c => {
      let col = !photo && c.top.w > c.w * 0.22 ? c.top.c : c.c;
      col = col.map(Math.round);
      if (!photo) { if (col.every(v => v >= 251)) col = [255, 255, 255]; if (col.every(v => v <= 4)) col = [0, 0, 0]; }
      return { rgb: col, hex: hex(col), w: c.w / total };
    }).sort((a, b) => b.w - a.w);
  }

  // Edge pixels are blends. Explain each one as a mix of two colours that really occur next to it and give it the stronger one,
  // so a blend is never mistaken for a third colour and faint hairlines still get the colour they fade from.
  function settle(L, S, w, h, pal, up, flatMax) {
    const N = w * h, T = pal.length, sure = new Uint8Array(N), R = 2 * up + 1, cnt = new Int32Array(T), P = pal.map(p => p.rgb), todo = [];
    const far = (i, j) => Math.abs(S[i] - S[j]) + Math.abs(S[i + 1] - S[j + 1]) + Math.abs(S[i + 2] - S[j + 2]) > flatMax || S[j + 3] < 128;
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) { if (L[i] === T) continue; const j = i * 4;
      if ((x && far(j, j - 4)) || (x < w - 1 && far(j, j + 4)) || (y && far(j, j - w * 4)) || (y < h - 1 && far(j, j + w * 4))) todo.push(i); else sure[i] = 1; }
    const out = [], seen = [];
    for (const i of todo) {
      const x = i % w, y = i / w | 0, j = i * 4, c0 = S[j], c1 = S[j + 1], c2 = S[j + 2]; seen.length = 0;
      for (let v = Math.max(0, y - R), ve = Math.min(h - 1, y + R); v <= ve; v++) for (let u = Math.max(0, x - R), ue = Math.min(w - 1, x + R), q = v * w + u; u <= ue; u++, q++) if (sure[q]) { const l = L[q]; if (!cnt[l]++) seen.push(l); }
      let top = -1; for (const l of seen) if (top < 0 || cnt[l] > cnt[top]) top = l;
      let best = 1e9, lab = L[i];
      const pair = (a, b, pen) => { const A = P[a], B = P[b], dx = B[0] - A[0], dy = B[1] - A[1], dz = B[2] - A[2], q = dx * dx + dy * dy + dz * dz; if (!q) return; const t = Math.max(0, Math.min(1, ((c0 - A[0]) * dx + (c1 - A[1]) * dy + (c2 - A[2]) * dz) / q)), e = Math.sqrt((A[0] + t * dx - c0) ** 2 + (A[1] + t * dy - c1) ** 2 + (A[2] + t * dz - c2) ** 2) + pen; if (e < best) { best = e; lab = t < 0.5 ? a : b; } };
      for (let a = 0; a < seen.length; a++) for (let b = a + 1; b < seen.length; b++) pair(seen[a], seen[b], 0);
      if (top >= 0) { for (let b = 0; b < T; b++) if (!cnt[b]) pair(top, b, 14); } else for (let a = 0; a < T; a++) for (let b = a + 1; b < T; b++) pair(a, b, 0);
      for (const l of seen) cnt[l] = 0; out.push(lab);
    }
    for (let k = 0; k < todo.length; k++) L[todo[k]] = out[k];
  }

  // ------------------------------------------------------------ 3. specks
  function find(p, a) { while (p[a] !== a) { p[a] = p[p[a]]; a = p[a]; } return a; }
  function components(L, w, h, eight) {
    const N = w * h, par = new Int32Array(N); for (let i = 0; i < N; i++) par[i] = i;
    const join = (a, b) => { a = find(par, a); b = find(par, b); if (a !== b) { if (a < b) par[b] = a; else par[a] = b; } };
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
      const v = L[i];
      if (x && L[i - 1] === v) join(i, i - 1);
      if (y) { if (L[i - w] === v) join(i, i - w); if (eight) { if (x && L[i - w - 1] === v) join(i, i - w - 1); if (x < w - 1 && L[i - w + 1] === v) join(i, i - w + 1); } }
    }
    const id = new Int32Array(N), area = []; let n = 0;
    for (let i = 0; i < N; i++) { const r = find(par, i); if (r === i) { id[i] = n++; area.push(0); } else id[i] = id[r]; area[id[i]]++; }
    return { id, area, n };
  }
  function despeckle(L, w, h, min, cols) {
    if (min < 2) return;
    for (let pass = 0; pass < 4; pass++) {
      const { id, area } = components(L, w, h, true), votes = new Map(), lim = pass < 1 ? Math.max(2, min / 3) : min;
      const vote = (i, j) => { const c = id[i]; if (area[c] >= lim || id[j] === c) return; let m = votes.get(c); if (!m) votes.set(c, m = new Map()); m.set(L[j], (m.get(L[j]) || 0) + (area[id[j]] >= lim ? 1 : 0.05)); };
      for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) { if (x) { vote(i, i - 1); vote(i - 1, i); } if (y) { vote(i, i - w); vote(i - w, i); } }
      if (!votes.size) break;
      const to = new Map();
      for (let i = 0; i < w * h; i++) {
        const c = id[i]; if (area[c] >= lim) continue; let t = to.get(c);
        if (t === undefined) { t = L[i]; let bs = -1; for (const [l, n] of votes.get(c) || []) { const s = n / (0.05 + Math.sqrt(d2(cols[l], cols[L[i]]))); if (s > bs) { bs = s; t = l; } } to.set(c, t); }
        L[i] = t;
      }
    }
  }
  // Hair-thin strips whose colour is a blend of the two colours beside them are leftovers of a soft edge, not artwork.
  function slivers(L, w, h, thick, cols) {
    const { id, area, n } = components(L, w, h, true), rim = new Int32Array(n), nb = new Map(), see = (i, j) => { const c = id[i]; if (id[j] === c) return; rim[c]++; let m = nb.get(c); if (!m) nb.set(c, m = new Map()); m.set(L[j], (m.get(L[j]) || 0) + 1); };
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) { if (x) { see(i, i - 1); see(i - 1, i); } if (y) { see(i, i - w); see(i - w, i); } }
    const to = new Int16Array(n).fill(-1); let any = false;
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) { const c = id[i]; if (to[c] !== -1 || !rim[c]) continue; to[c] = -2; if (2 * area[c] / rim[c] > thick) continue;
      const t = [...nb.get(c)].sort((a, b) => b[1] - a[1]); if (t.length < 2 || t[1][1] < rim[c] * 0.2) continue; const A = cols[t[0][0]], B = cols[t[1][0]], C = cols[L[i]]; if (A[0] > 2 || B[0] > 2 || C[0] > 2) continue;
      const a = Math.sqrt(d2(A, C)), b = Math.sqrt(d2(B, C)); if (a + b < 1.45 * Math.sqrt(d2(A, B))) { to[c] = a < b ? t[0][0] : t[1][0]; any = true; } }
    if (any) for (let i = 0; i < w * h; i++) if (to[id[i]] >= 0) L[i] = to[id[i]];
  }
  function majority(L, w, h, n) {
    const cnt = new Int32Array(n), out = L.slice();
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
      const i = y * w + x, v = L[i]; let bl = v, bn = 0;
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const l = L[i + a * w + b]; if (++cnt[l] > bn) { bn = cnt[l]; bl = l; } }
      if (bn >= 5 && cnt[v] < 4) out[i] = bl;
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) cnt[L[i + a * w + b]] = 0;
    }
    L.set(out);
  }

  // ------------------------------------------------------------ 4. fitting helpers (points are flat arrays [x0,y0,x1,y1...])
  const hyp = Math.hypot;
  function smoothPts(P, sigma, closed) {
    const n = P.length / 2; if (sigma < 0.15 || n < 4) return P;
    const r = Math.max(1, Math.ceil(sigma * 2.5)), ker = []; for (let k = 0; k <= r; k++) ker.push(Math.exp(-k * k / (2 * sigma * sigma)));
    const out = P.slice();
    for (let i = closed ? 0 : 1; i < (closed ? n : n - 1); i++) {
      const rr = closed ? Math.min(r, Math.floor((n - 1) / 2)) : Math.min(r, i, n - 1 - i); let X = P[2 * i], Y = P[2 * i + 1], W = 1;
      for (let k = 1; k <= rr; k++) { const a = ((i - k) % n + n) % n, b = (i + k) % n; X += ker[k] * (P[2 * a] + P[2 * b]); Y += ker[k] * (P[2 * a + 1] + P[2 * b + 1]); W += 2 * ker[k]; }
      out[2 * i] = X / W; out[2 * i + 1] = Y / W;
    }
    return out;
  }
  const chordDev = (P, a, b) => { // largest distance of points a..b from their chord
    const ax = P[2 * a], ay = P[2 * a + 1], dx = P[2 * b] - ax, dy = P[2 * b + 1] - ay, L = hyp(dx, dy); let m = 0;
    for (let i = a + 1; i < b; i++) { const e = L < 1e-6 ? hyp(P[2 * i] - ax, P[2 * i + 1] - ay) : Math.abs((P[2 * i] - ax) * dy - (P[2 * i + 1] - ay) * dx) / L; if (e > m) m = e; }
    return m;
  };
  const segDist = (P, a, b, x, y) => { const dx = P[2 * b] - P[2 * a], dy = P[2 * b + 1] - P[2 * a + 1], q = dx * dx + dy * dy, t = q ? Math.max(0, Math.min(1, ((x - P[2 * a]) * dx + (y - P[2 * a + 1]) * dy) / q)) : 0; return hyp(P[2 * a] + t * dx - x, P[2 * a + 1] + t * dy - y); };
  function tangent(P, a, b, dir) { // direction at point a, looking toward b
    const span = Math.min(Math.abs(b - a), 4); let x = 0, y = 0;
    for (let k = 1; k <= span; k++) { const i = a + dir * k, q = 1 / k; x += (P[2 * i] - P[2 * a]) * q; y += (P[2 * i + 1] - P[2 * a + 1]) * q; }
    const L = hyp(x, y) || 1; return [x / L, y / L];
  }
  // One cubic through points a..b with fixed end directions, least squares with reparametrisation. Returns null when it misses by more than eps.
  function oneCubic(P, a, b, t1, t2, eps) {
    const n = b - a, x0 = P[2 * a], y0 = P[2 * a + 1], x3 = P[2 * b], y3 = P[2 * b + 1], chord = hyp(x3 - x0, y3 - y0);
    if (n <= 1) return [1, x3, y3];
    const u = new Float64Array(n + 1); for (let i = 1; i <= n; i++) u[i] = u[i - 1] + hyp(P[2 * (a + i)] - P[2 * (a + i) - 2], P[2 * (a + i) + 1] - P[2 * (a + i) - 1]);
    const len = u[n] || 1; for (let i = 1; i <= n; i++) u[i] /= len;
    let worst = 0, B = null;
    if (chord < len * 0.55) return null;
    for (let it = 0; it < 6; it++) {
      let c00 = 0, c01 = 0, c11 = 0, X0 = 0, X1 = 0;
      for (let i = 0; i <= n; i++) {
        const t = u[i], s = 1 - t, b1 = 3 * t * s * s, b2 = 3 * t * t * s, b0 = s * s * s, b3 = t * t * t, a1x = t1[0] * b1, a1y = t1[1] * b1, a2x = t2[0] * b2, a2y = t2[1] * b2;
        const qx = P[2 * (a + i)] - (x0 * (b0 + b1) + x3 * (b2 + b3)), qy = P[2 * (a + i) + 1] - (y0 * (b0 + b1) + y3 * (b2 + b3));
        c00 += a1x * a1x + a1y * a1y; c01 += a1x * a2x + a1y * a2y; c11 += a2x * a2x + a2y * a2y; X0 += a1x * qx + a1y * qy; X1 += a2x * qx + a2y * qy;
      }
      const det = c00 * c11 - c01 * c01; let l = det > 1e-9 ? (X0 * c11 - X1 * c01) / det : -1, r = det > 1e-9 ? (c00 * X1 - c01 * X0) / det : -1;
      if (!(l > chord * 0.02) || !(r > chord * 0.02) || l > len || r > len) { if (it) break; l = r = chord / 3; }
      const x1 = x0 + t1[0] * l, y1 = y0 + t1[1] * l, x2 = x3 + t2[0] * r, y2 = y3 + t2[1] * r;
      let m = 0;
      for (let i = 1; i < n; i++) {
        const t = u[i], s = 1 - t, b0 = s * s * s, b1 = 3 * t * s * s, b2 = 3 * t * t * s, b3 = t * t * t, px = P[2 * (a + i)], py = P[2 * (a + i) + 1];
        const ex = b0 * x0 + b1 * x1 + b2 * x2 + b3 * x3 - px, ey = b0 * y0 + b1 * y1 + b2 * y2 + b3 * y3 - py, e = ex * ex + ey * ey; if (e > m) m = e;
        const dx = 3 * (s * s * (x1 - x0) + 2 * s * t * (x2 - x1) + t * t * (x3 - x2)), dy = 3 * (s * s * (y1 - y0) + 2 * s * t * (y2 - y1) + t * t * (y3 - y2));
        const ddx = 6 * (s * (x2 - 2 * x1 + x0) + t * (x3 - 2 * x2 + x1)), ddy = 6 * (s * (y2 - 2 * y1 + y0) + t * (y3 - 2 * y2 + y1)), q = dx * dx + dy * dy + ex * ddx + ey * ddy;
        if (Math.abs(q) > 1e-9) { const nt = t - (ex * dx + ey * dy) / q; if (nt > 0 && nt < 1) u[i] = nt; }
      }
      m = Math.sqrt(m); if (!B || m < worst) { worst = m; B = [2, x1, y1, x2, y2, x3, y3]; }
      if (worst <= eps * 0.5 || (it > 1 && worst > eps * 5)) break;
    }
    return B && worst <= eps ? B : null;
  }
  // Fewest curves: stretch each one as far as it still fits, then even out a short leftover at the end.
  function fitCurve(P, a, b, t1, t2, eps, out, reach) {
    const mid = at => { const w = Math.max(1, Math.min(reach, at - a, b - at)); let x = 0, y = 0; for (let k = 1; k <= w; k++) { x += P[2 * (at + k)] - P[2 * (at - k)]; y += P[2 * (at + k) + 1] - P[2 * (at - k) + 1]; } const L = hyp(x, y); return L < 1e-6 ? tangent(P, at, b, 1) : [x / L, y / L]; };
    const go = (s, ts, e) => { const t = e === b ? t2 : mid(e), q = e === b ? t : [-t[0], -t[1]], c = oneCubic(P, s, e, ts, q, eps); return c && { e, c, t }; };
    const cuts = [a], segs = []; let s = a, ts = t1;
    while (s < b) {
      let r = b - s < 400 ? go(s, ts, b) : null;
      if (!r) {
        let lo = 1, hi = b - s, st = 6; r = go(s, ts, s + 1);
        while (st < hi) { const q = go(s, ts, s + st); if (!q) { hi = st; break; } r = q; lo = st; st *= 2; }
        while (hi - lo > Math.max(1, lo >> 4)) { const m = (lo + hi) >> 1, q = go(s, ts, s + m); if (q) { r = q; lo = m; } else hi = m; }
      }
      segs.push(r.c); cuts.push(r.e); s = r.e; ts = r.t;
    }
    const n = cuts.length; // cuts[n-3]..cuts[n-2]..cuts[n-1]
    if (n > 2 && cuts[n - 1] - cuts[n - 2] < 0.4 * (cuts[n - 2] - cuts[n - 3])) {
      const from = cuts[n - 3], m = (from + b) >> 1, st = from === a ? t1 : mid(from), t = mid(m), A = oneCubic(P, from, m, st, [-t[0], -t[1]], eps), B = A && oneCubic(P, m, b, t, t2, eps); if (B) segs.splice(-2, 2, A, B);
    }
    out.push(...segs);
  }
  // Long straight stretches inside a border stay exactly straight. A gentle arc also looks straight for a while, so the bow of the middle part is checked.
  function straightRuns(P, minLen, eps) {
    const n = P.length / 2, runs = []; let i = 0;
    while (i < n - 6) {
      let lo = i + 6, hi = -1;
      if (lo >= n || chordDev(P, i, lo) > eps) { i++; continue; }
      let st = 8; while (lo + st < n && chordDev(P, i, lo + st) <= eps) { lo += st; st *= 2; }
      hi = Math.min(n - 1, lo + st); while (hi - lo > 1) { const m = (lo + hi) >> 1; if (chordDev(P, i, m) <= eps) lo = m; else hi = m; } if (hi === n - 1 && chordDev(P, i, hi) <= eps) lo = hi;
      let a = i, b = lo; const trim = Math.floor((b - a) * 0.08) + 2; if (a > 0) a += trim; if (b < n - 1) b -= trim;
      if (b - a > 6 && hyp(P[2 * b] - P[2 * a], P[2 * b + 1] - P[2 * a + 1]) >= minLen) {
        const q = Math.floor((b - a) / 4), avg = (s, e) => { let x = 0, y = 0; for (let k = s; k <= e; k++) { x += P[2 * k]; y += P[2 * k + 1]; } return [x / (e - s + 1), y / (e - s + 1)]; };
        const A = avg(a, a + q), M = avg(a + q + 1, b - q - 1), Z = avg(b - q, b), L = hyp(Z[0] - A[0], Z[1] - A[1]) || 1;
        if (Math.abs((M[0] - A[0]) * (Z[1] - A[1]) - (M[1] - A[1]) * (Z[0] - A[0])) / L < eps * 0.13) { runs.push([a, b]); i = lo; continue; }
      }
      i += Math.max(1, (lo - i) >> 1);
    }
    return runs;
  }
  // One border, start to end. ends: corner or meeting point at both ends unless closed.
  function fitArc(P, closed, o, fixed) {
    const n = P.length / 2;
    if (closed && n >= 8 && o.circles) { // exact circles
      let cx = 0, cy = 0; for (let i = 0; i < n; i++) { cx += P[2 * i]; cy += P[2 * i + 1]; } cx /= n; cy /= n;
      let r = 0; for (let t = 0; t < 12; t++) { let sx = 0, sy = 0; r = 0; for (let i = 0; i < n; i++) r += hyp(P[2 * i] - cx, P[2 * i + 1] - cy); r /= n; for (let i = 0; i < n; i++) { const dx = P[2 * i] - cx, dy = P[2 * i + 1] - cy, d = hyp(dx, dy) || 1; sx += P[2 * i] - dx / d * r; sy += P[2 * i + 1] - dy / d * r; } cx = sx / n; cy = sy / n; }
      let worst = 0, sq = 0; for (let i = 0; i < n; i++) { const e = Math.abs(hyp(P[2 * i] - cx, P[2 * i + 1] - cy) - r); sq += e * e; if (e > worst) worst = e; }
      if (r > 1.2 && worst < Math.min(0.42, 0.1 + r * 0.05) * o.round && Math.sqrt(sq / n) < 0.16 * o.round) {
        let area = 0; for (let i = 0; i < n; i++) { const j = (i + 1) % n; area += P[2 * i] * P[2 * j + 1] - P[2 * j] * P[2 * i + 1]; }
        const s = area > 0 ? 1 : -1, k = 0.5522847498 * r, seg = []; let c = 1, si = 0;
        for (let q = 0; q < 4; q++) { const nc = -s * si, ns = s * c; seg.push([2, cx + c * r + nc * k, cy + si * r + ns * k, cx + nc * r + c * k, cy + ns * r + si * k, cx + nc * r, cy + ns * r]); c = Math.round(nc); si = Math.round(ns); }
        return { start: [cx + r, cy], seg };
      }
    }
    if (n > 30) { // noisy border (JPEG blocks, dirty edges): judge how rough it is and calm it accordingly. Clean artwork is left alone.
      const e = []; for (let i = 1; i < n - 1; i++) e.push(hyp(P[2 * i] - (P[2 * i - 2] + P[2 * i + 2]) / 2, P[2 * i + 1] - (P[2 * i - 1] + P[2 * i + 3]) / 2)); e.sort((a, b) => a - b); const q = Math.max(0, Math.min(1, (e[Math.floor(e.length * 0.6)] - 0.09) * 5));
      if (q > 0) o = { ...o, pre: (o.pre || 0) + q * 0.9, sigma: o.sigma + q * 2.2, eps: o.eps + q * 0.35, line: o.line + q * 0.25 };
    }
    if (o.pre) P = smoothPts(P, o.pre, closed);
    // corners
    const at = i => (closed ? ((i % n) + n) % n : i), ok = i => closed || (i >= 0 && i < n);
    const line = (i, from, to, dir) => { // least-squares line through arm points; direction points away from i
      let mx = 0, my = 0, c = 0; for (let k = from; k <= to; k++) { if (!ok(i + dir * k)) break; const j = at(i + dir * k); mx += P[2 * j]; my += P[2 * j + 1]; c++; } if (c < 2) return null; mx /= c; my /= c;
      let xx = 0, xy = 0, yy = 0; for (let k = from; k < from + c; k++) { const j = at(i + dir * k), dx = P[2 * j] - mx, dy = P[2 * j + 1] - my; xx += dx * dx; xy += dx * dy; yy += dy * dy; }
      const th = 0.5 * Math.atan2(2 * xy, xx - yy); let vx = Math.cos(th), vy = Math.sin(th); const f = at(i + dir * from), l = at(i + dir * (from + c - 1)); if ((P[2 * l] - P[2 * f]) * vx + (P[2 * l + 1] - P[2 * f + 1]) * vy < 0) { vx = -vx; vy = -vy; }
      return [mx, my, vx, vy, c];
    };
    const turn = (a, b) => Math.acos(Math.max(-1, Math.min(1, -(a[2] * b[2] + a[3] * b[3]))));
    const cand = new Float32Array(n), M = 5;
    if (n >= 6) for (let i = closed ? 0 : 2; i < (closed ? n : n - 2); i++) { const a = line(i, 1, M, -1), b = line(i, 1, M, 1); if (a && b) { const t = turn(a, b); if (t > o.corner) cand[i] = t; } }
    let corners = [];
    for (let i = 0; i < n; i++) {
      const c = cand[i]; if (!c) continue; let top = true; for (let k = 1; k <= 3 && top; k++) { if (ok(i - k) && cand[at(i - k)] > c) top = false; if (ok(i + k) && cand[at(i + k)] >= c) top = false; } if (!top) continue;
      const a = line(i, 1, M, -1), b = line(i, 1, M, 1), cr = a[2] * b[3] - a[3] * b[2], half = (Math.PI - c) / 2, maxD = 0.55 + 0.45 / Math.max(0.2, Math.tan(half));
      let x = P[2 * i], y = P[2 * i + 1], dist = 0;
      if (Math.abs(cr) > 0.15) { const t = ((b[0] - a[0]) * b[3] - (b[1] - a[1]) * b[2]) / cr; const X = a[0] + a[2] * t, Y = a[1] + a[3] * t; dist = 9; for (let k = -2; k < 2; k++) if (ok(i + k) && ok(i + k + 1)) dist = Math.min(dist, segDist(P, at(i + k), at(i + k + 1), X, Y)); if (dist <= maxD) { x = X; y = Y; } }
      if (dist > maxD * 1.25) continue;
      const fa = line(i, 5, 9, -1), fb = line(i, 5, 9, 1); // on a round bend the turn keeps growing further out, at a corner it does not
      if (c < 1.25 && fa && fb && fa[4] > 3 && fb[4] > 3) { const far = turn(fa, fb); if (far > c * 1.42) continue; }
      corners.push({ i, x, y });
    }
    let pts, brk; // brk: indexes in pts that are sharp
    if (closed && !corners.length) { pts = smoothPts(P, o.sigma, true).slice(); pts.push(pts[0], pts[1]); brk = null; } else {
      const by = new Map(corners.map(c => [c.i, c])), s = closed ? corners[0].i : 0, count = closed ? n + 1 : n; pts = []; brk = [];
      for (let k = 0; k < count; k++) {
        const i = at(s + k), c = by.get(i), end = !closed && (k === 0 || k === n - 1);
        if (c || end) { brk.push(pts.length / 2); pts.push(c && !end ? c.x : P[2 * i], c && !end ? c.y : P[2 * i + 1]); } else if ((ok(s + k - 1) && by.has(at(s + k - 1))) || (ok(s + k + 1) && by.has(at(s + k + 1)))) continue; // rounded off by the soft edge
        else pts.push(P[2 * i], P[2 * i + 1]);
      }
    }
    const m = pts.length / 2;
    if (brk && o.sigma > 0.15) for (let b = 0; b < brk.length - 1; b++) { const q = smoothPts(pts.slice(2 * brk[b], 2 * brk[b + 1] + 2), o.sigma, false); for (let i = 0; i < q.length; i++) pts[2 * brk[b] + i] = q[i]; } // corners stay put
    // knots: sharp points and the ends of straight stretches
    const knots = [], sharp = new Set(brk || []), lineTo = new Set(); // lineTo: knot index whose next stretch is a line
    const bounds = brk ? brk : [0, m - 1];
    for (let b = 0; b < bounds.length - 1; b++) {
      const s = bounds[b], e = bounds[b + 1]; if (e <= s) continue; knots.push(s);
      if (brk && chordDev(pts, s, e) <= o.line * (e - s < 6 ? 1.35 : 1)) { lineTo.add(s); continue; }
      if (e - s > 12) for (let [a, z] of straightRuns(pts.slice(2 * s, 2 * e + 2), o.minRun, o.line)) {
        if (brk && a < 6 && chordDev(pts, s, s + z) < o.line * 1.6) a = 0; if (brk && e - s - z < 6 && chordDev(pts, s + a, e) < o.line * 1.6) z = e - s; if (a > 0) knots.push(s + a); lineTo.add(s + a); if (s + z < e) knots.push(s + z); }
    }
    knots.push(m - 1);
    // straight stretches that are almost level or upright become exactly so
    const free = i => !(fixed && (i === 0 || i === m - 1));
    for (let k = 0; k < knots.length - 1; k++) if (lineTo.has(knots[k])) {
      const a = knots[k], b = knots[k + 1], dx = Math.abs(pts[2 * a] - pts[2 * b]), dy = Math.abs(pts[2 * a + 1] - pts[2 * b + 1]);
      const q = dy < 0.4 && dx > 5 && dy < dx * 0.03 ? 1 : dx < 0.4 && dy > 5 && dx < dy * 0.03 ? 0 : -1; if (q < 0) continue;
      const v = !free(a) ? pts[2 * a + q] : !free(b) ? pts[2 * b + q] : (pts[2 * a + q] + pts[2 * b + q]) / 2; if (free(a)) pts[2 * a + q] = v; if (free(b)) pts[2 * b + q] = v;
      if (closed) { if (a === 0) pts[2 * (m - 1) + q] = v; if (b === m - 1) pts[q] = v; }
    }
    const seg = [], dirOf = (a, b) => { const x = pts[2 * b] - pts[2 * a], y = pts[2 * b + 1] - pts[2 * a + 1], L = hyp(x, y) || 1; return [x / L, y / L]; };
    let loopT = null; if (closed && !brk) { const a = 0, z = m - 1, w = Math.min(3, (m - 1) >> 1); let x = 0, y = 0; for (let k = 1; k <= w; k++) { x += pts[2 * (a + k)] - pts[2 * (z - k)]; y += pts[2 * (a + k) + 1] - pts[2 * (z - k) + 1]; } const L = hyp(x, y) || 1; loopT = [x / L, y / L]; if (lineTo.has(0)) loopT = dirOf(0, knots[1]); }
    for (let k = 0; k < knots.length - 1; k++) {
      const a = knots[k], b = knots[k + 1]; if (b <= a) continue;
      if (lineTo.has(a)) { seg.push([1, pts[2 * b], pts[2 * b + 1]]); continue; }
      let t1 = k > 0 && lineTo.has(knots[k - 1]) && !sharp.has(a) ? dirOf(knots[k - 1], a) : null, t2 = k + 2 < knots.length && lineTo.has(b) && !sharp.has(b) ? dirOf(knots[k + 2], b) : null;
      if (loopT) { if (a === 0 && !t1) t1 = loopT; if (b === m - 1 && !t2) t2 = [-loopT[0], -loopT[1]]; }
      fitCurve(pts, a, b, t1 || tangent(pts, a, b, 1), t2 || tangent(pts, b, a, -1), o.eps, seg, o.reach);
    }
    return { start: [pts[0], pts[1]], seg };
  }

  // ------------------------------------------------------------ 5. the whole trace
  async function trace(id, o) {
    if (!img) throw new Error('no image');
    const { w, h } = img, src = img.data, N = w * h, T0 = Date.now();
    const line = o.mode === 'line', photo = o.mode === 'photo';
    const key = JSON.stringify([img.id, o.mode, o.colors, o.threshold, o.even, o.invert, o.calm]);
    if (stageKey !== key) {
      stage = null;
      let L = new Int16Array(N), pal = [], gray = null, thr = 0;
      if (line) {
        await step(id, 0.05, 'Reading the drawing');
        gray = new Float32Array(N);
        for (let i = 0, j = 0; i < N; i++, j += 4) { const a = src[j + 3] / 255; gray[i] = (0.299 * src[j] + 0.587 * src[j + 1] + 0.114 * src[j + 2]) * a + 255 * (1 - a); }
        if (o.even) { // divide by the local paper brightness, so shadows on a photographed page do not turn black
          const gw = Math.max(2, Math.ceil(w / 24)), gh = Math.max(2, Math.ceil(h / 24)), cell = new Float32Array(gw * gh);
          for (let gy = 0; gy < gh; gy++) for (let gx = 0; gx < gw; gx++) { const v = []; for (let y = gy * 24; y < Math.min(h, gy * 24 + 24); y += 2) for (let x = gx * 24; x < Math.min(w, gx * 24 + 24); x += 2) v.push(gray[y * w + x]); v.sort((a, b) => a - b); cell[gy * gw + gx] = v.length ? v[Math.floor(v.length * 0.85)] : 255; }
          for (let r = 0; r < 2; r++) { const c2 = cell.slice(); for (let gy = 0; gy < gh; gy++) for (let gx = 0; gx < gw; gx++) { let m = 0; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if (gy + a >= 0 && gy + a < gh && gx + b >= 0 && gx + b < gw) m = Math.max(m, c2[(gy + a) * gw + gx + b]); cell[gy * gw + gx] = m; } }
          for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const fx = Math.max(0, Math.min(gw - 1.001, (x - 12) / 24)), fy = Math.max(0, Math.min(gh - 1.001, (y - 12) / 24)), ix = fx | 0, iy = fy | 0, u = fx - ix, v = fy - iy; const p = (cell[iy * gw + ix] * (1 - u) + cell[iy * gw + ix + 1] * u) * (1 - v) + (cell[iy * gw + gw + ix] * (1 - u) + cell[iy * gw + gw + ix + 1] * u) * v; gray[y * w + x] = Math.min(255, gray[y * w + x] * 245 / Math.max(60, p)); }
        }
        const hist = new Float64Array(256); for (let i = 0; i < N; i++) hist[gray[i] | 0]++;
        let sum = 0; for (let i = 0; i < 256; i++) sum += i * hist[i]; let wb = 0, sb = 0, best = -1, lo = 128, hi = 128; // Otsu's split, middle of the flat top
        for (let t = 0; t < 256; t++) { wb += hist[t]; if (!wb || wb === N) continue; sb += t * hist[t]; const v = wb * (N - wb) * (sb / wb - (sum - sb) / (N - wb)) ** 2; if (v > best * 1.0000001) { best = v; lo = hi = t; } else if (v >= best * 0.9999999) hi = t; }
        const split = (lo + hi) / 2 + 0.5; let ink = 0, paper = 0, nInk = 0; for (let t = 0; t < split; t++) nInk += hist[t]; for (let t = 0, c = 0; t < 256; t++) { c += hist[t]; if (c >= nInk * 0.1) { ink = t; break; } } for (let t = Math.ceil(split), m = 0; t < 256; t++) if (hist[t] > m) { m = hist[t]; paper = t; }
        thr = Math.max(8, Math.min(247, Math.max(split - 45, Math.min(split + 45, (ink + paper) / 2)) + (o.threshold - 50) * 1.6)); // halfway between full ink and paper, near Otsu's split
        for (let i = 0; i < N; i++) L[i] = gray[i] < thr ? 0 : 1;
        pal = [{ rgb: [0, 0, 0], hex: '#000000', w: 0 }, { rgb: [255, 255, 255], hex: '#ffffff', w: 0 }];
        if (o.invert) { for (let i = 0; i < N; i++) L[i] = 1 - L[i]; }
        for (let i = 0; i < N; i++) pal[L[i]].w += 1 / N;
      } else {
        await step(id, 0.04, 'Cleaning the picture');
        let S = photo ? calm(calm(src, w, h, 54, 2), w, h, 40, 2) : calm(src, w, h, o.calm ? 46 : 14, o.calm ? 2 : 1); src2 = o.calm && !photo ? S : src;
        const crisp = q => { if (photo) return snap(q, w, h, 1, 90); q = snap(q, w, h, 1, 60); if (img.up > 1 || o.calm) q = snap(q, w, h, 2, 60); q = snap(q, w, h, 1, 60); return img.up > 1 || o.calm ? snap(q, w, h, 1, 60) : q; };
        await step(id, 0.12, 'Sharpening soft edges');
        const base = S; S = crisp(base);
        await step(id, 0.2, 'Choosing colors');
        pal = palette(S, src, w, h, o.colors, photo ? 0.012 : o.calm ? 0.055 : 0.034, photo, o.calm);
        if (!photo) S = base;
        await step(id, 0.32, 'Sorting pixels by color');
        const labs = pal.map(p => lab(...p.rgb)), lut = new Int16Array(262144).fill(-1), T = pal.length;
        for (let i = 0, j = 0; i < N; i++, j += 4) {
          if (S[j + 3] < 128) { L[i] = T; continue; }
          const k = (S[j] >> 2) << 12 | (S[j + 1] >> 2) << 6 | S[j + 2] >> 2; let v = lut[k];
          if (v < 0) { const c = lab((S[j] & 252) + 2, (S[j + 1] & 252) + 2, (S[j + 2] & 252) + 2); let bd = 9; for (let q = 0; q < T; q++) { const d = d2(c, labs[q]); if (d < bd) { bd = d; v = q; } } lut[k] = v; }
          L[i] = v;
        }
        if (!photo && T > 1) { await step(id, 0.35, 'Sorting pixels by color'); settle(L, S, w, h, pal, img.up, 36); }
        if (photo) { const n = T + 1; majority(L, w, h, n); majority(L, w, h, n); }
      }
      stage = { L, pal, gray, thr }; stageKey = key;
    }
    if (id !== run) throw STOP;
    const { gray, thr } = stage, pal = stage.pal, K = pal.length;
    if (!K) return { empty: true, w, h, layers: [], palette: [], ms: Date.now() - T0 };
    // labels: 0..K-1 colours, K transparent, K+1.. hidden colours (kept apart because their true colour still places the edge)
    const L = stage.L.slice(), CL = pal.map(p => lab(...p.rgb)); CL.push([2.5, 0, 0]);
    const show = pal.map(p => p.rgb), hidden = new Uint8Array(K * 2 + 1); hidden[K] = 1;
    for (let i = 0; i < K; i++) { hidden[K + 1 + i] = 1; CL.push(CL[i]); }
    const map = new Int16Array(K * 2 + 1); for (let i = 0; i < map.length; i++) map[i] = i;
    for (const e of o.edits || []) { // colour edits made by the user: merge or delete
      const f = pal.findIndex(p => p.hex === e.from); if (f < 0) continue;
      if (e.drop) map[f] = K + 1 + f; else if (e.into) { const t = pal.findIndex(p => p.hex === e.into); if (t >= 0 && t !== f) map[f] = t; }
    }
    for (let i = 0; i < K; i++) { let v = map[i], g = 0; while (v < K && map[v] !== v && g++ < K) v = map[v]; map[i] = v; }
    for (let i = 0; i < N; i++) L[i] = map[L[i]];
    await step(id, 0.38, 'Removing specks');
    const minArea = Math.round(o.speck * img.up * img.up * (img.up > 1 ? 0.5 : 1));
    if (!line && (o.mode === 'logo')) { // one-pixel slivers of a third colour that remain along an edge
      const px = (a, b) => L[a] !== L[b];
      for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x; if (L[i] >= K) continue;
        let same = 0; for (const j of [i - 1, i + 1, i - w, i + w, i - w - 1, i - w + 1, i + w - 1, i + w + 1]) if (!px(i, j)) same++; if (same > 2) continue;
        for (const [a, b] of [[i - 1, i + 1], [i - w, i + w]]) if (px(i, a) && px(i, b) && px(a, b) && L[a] < K && L[b] < K) { const A = CL[L[a]], B = CL[L[b]], C = CL[L[i]]; if (Math.sqrt(d2(A, C)) + Math.sqrt(d2(B, C)) < 1.25 * Math.sqrt(d2(A, B))) { L[i] = d2(A, C) < d2(B, C) ? L[a] : L[b]; break; } } }
    }
    if (o.mode === 'logo') slivers(L, w, h, (o.calm ? 2.4 : 1.15) * img.up, CL);
    despeckle(L, w, h, minArea * (o.calm && !line && !photo ? 3 : 1), CL);
    if (o.calm && o.mode === 'logo') { slivers(L, w, h, 2.4 * img.up, CL); majority(L, w, h, CL.length); majority(L, w, h, CL.length); }
    // background
    let bgHex = '';
    if (line) { for (let i = 0; i < N; i++) if (L[i] === 1) L[i] = K + 2; } else {
      const cnt = new Int32Array(K * 2 + 1); for (let x = 0; x < w; x++) { cnt[L[x]]++; cnt[L[(h - 1) * w + x]]++; } for (let y = 0; y < h; y++) { cnt[L[y * w]]++; cnt[L[y * w + w - 1]]++; }
      let b = -1; for (let i = 0; i < K; i++) if (cnt[i] && (b < 0 || cnt[i] > cnt[b])) b = i;
      if (b >= 0 && cnt[b] > (w + h) * 0.5) {
        bgHex = pal[b].hex;
        if (o.bg === 'all') { for (let i = 0; i < N; i++) if (L[i] === b) L[i] = K + 1 + b; } else if (o.bg === 'edges') {
          const st = [], push = i => { if (L[i] === b) { L[i] = K + 1 + b; st.push(i); } }; for (let x = 0; x < w; x++) { push(x); push((h - 1) * w + x); } for (let y = 0; y < h; y++) { push(y * w); push(y * w + w - 1); }
          while (st.length) { const i = st.pop(), x = i % w; if (x) push(i - 1); if (x < w - 1) push(i + 1); if (i >= w) push(i - w); if (i < N - w) push(i + w); }
        }
      }
    }
    const single = o.silhouette && !line; let one = -1;
    if (single) { for (let i = 0; i < N; i++) if (L[i] < K) { if (one < 0) one = L[i]; L[i] = one; } if (one >= 0) CL[one] = [0, 0, 0]; if (o.fill && one >= 0) { // fill enclosed holes: anything clear that cannot reach the picture edge
      const out = new Uint8Array(N), st = [], push = i => { if (!out[i] && L[i] !== one) { out[i] = 1; st.push(i); } }; for (let x = 0; x < w; x++) { push(x); push((h - 1) * w + x); } for (let y = 0; y < h; y++) { push(y * w); push(y * w + w - 1); }
      while (st.length) { const i = st.pop(), x = i % w; if (x) push(i - 1); if (x < w - 1) push(i + 1); if (i >= w) push(i - w); if (i < N - w) push(i + w); } for (let i = 0; i < N; i++) if (!out[i]) L[i] = one; } }
    // several clear labels side by side need no border between them once edges are placed, so fold them per region later through "vis"
    await step(id, 0.46, 'Following the edges');

    const PW = w + 2, cells = new Int16Array(PW * (h + 2)).fill(-1); for (let y = 0; y < h; y++) cells.set(L.subarray(y * w, y * w + w), (y + 1) * PW + 1);
    // regions: side-connected cells of the same visible label. All clear labels count as one.
    const vis = new Int16Array(K * 2 + 2); for (let i = 0; i < K * 2 + 1; i++) vis[i] = hidden[i] ? K : i; const V = new Int16Array(cells.length); for (let i = 0; i < V.length; i++) V[i] = cells[i] < 0 ? -1 : vis[cells[i]];
    const VW = w + 1, joinDiag = (x, y) => { // two regions touch only by their corners: keep the one that is locally rarer in one piece
      const a = V[y * PW + x], b = V[y * PW + x + 1]; let s = 0; for (let v = Math.max(1, y - 1); v <= Math.min(h, y + 2); v++) for (let u = Math.max(1, x - 1); u <= Math.min(w, x + 2); u++) { const q = V[v * PW + u]; if (q === a) s++; else if (q === b) s--; } return s < 0 || (s === 0 && a < b);
    };
    const par = new Int32Array(V.length); for (let i = 0; i < par.length; i++) par[i] = i;
    const join = (a, b) => { a = find(par, a); b = find(par, b); if (a !== b) { if (a < b) par[b] = a; else par[a] = b; } };
    for (let y = 1; y <= h; y++) for (let x = 1; x <= w; x++) { const i = y * PW + x; if (x > 1 && V[i] === V[i - 1]) join(i, i - 1); if (y > 1 && V[i] === V[i - PW]) join(i, i - PW);
      if (x > 1 && y > 1) { const a = V[i - PW - 1], b = V[i - PW]; if (a === V[i] && b === V[i - 1] && a !== b) { if (joinDiag(x - 1, y - 1)) join(i, i - PW - 1); else join(i - 1, i - PW); } } }
    const reg = new Int32Array(V.length).fill(-1), regLab = [], regArea = [], box = []; { const idOf = new Map(); for (let y = 1; y <= h; y++) for (let x = 1; x <= w; x++) { const i = y * PW + x, r = find(par, i); let q = idOf.get(r); if (q === undefined) { q = regLab.length; idOf.set(r, q); regLab.push(V[i]); regArea.push(0); box.push([x, y, x, y]); } reg[i] = q; regArea[q]++; const b = box[q]; if (x < b[0]) b[0] = x; if (x > b[2]) b[2] = x; b[3] = y; } }
    await step(id, 0.55, 'Following the edges');

    // sub-pixel offset of the border between cell p (left or above) and q = p + st
    const pr = pal.map(p => [...p.rgb, 255]); pr.push([0, 0, 0, 0]); for (let i = 0; i < K; i++) pr.push(pr[i]);
    const sx = i => ((i / PW | 0) - 1) * w + i % PW - 1, win = img.up * 2 + 1, sp = gray ? src : src2, col = (i, out) => { const j = sx(i) * 4, a = sp[j + 3] / 255; out[0] = sp[j] * a; out[1] = sp[j + 1] * a; out[2] = sp[j + 2] * a; out[3] = sp[j + 3]; }, cA = [0, 0, 0, 0], cB = [0, 0, 0, 0], cX = [0, 0, 0, 0]; let soft = 0;
    const depth = (i, st) => { let n = 1; const v = V[i]; while (n < win * 2 && V[i + st * n] === v) n++; return n; };
    function shift(p, st) {
      const q = p + st; if (V[p] < 0 || V[q] < 0) return 0;
      if (gray) { const a = gray[sx(p)], b = gray[sx(q)]; if (Math.abs(a - b) < 1) return 0; const t = (thr - a) / (b - a); return Math.max(-0.5, Math.min(0.5, t - 0.5)); }
      const lp = cells[p], lq = cells[q], np = depth(p, -st), nq = depth(q, st), A = pr[lp], B = pr[lq]; let dp = 0; for (let c = 0; c < 4; c++) dp += (A[c] - B[c]) ** 2; if (dp < 30) return 0;
      if (np > win) col(p - st * win, cA); else for (let c = 0; c < 4; c++) cA[c] = A[c]; if (nq > win) col(q + st * win, cB); else for (let c = 0; c < 4; c++) cB[c] = B[c];
      let dl = 0; for (let c = 0; c < 4; c++) dl += (cA[c] - cB[c]) ** 2;
      if (dl < dp * 0.3) { // a gradual blend: find where the colour passes the halfway point
soft++; const at = i => { col(i, cX); let t = 0; for (let c = 0; c < 4; c++) t += (cX[c] - A[c]) * (B[c] - A[c]); return t / dp - 0.5; };
        let i = 0, t0 = at(p), t1 = at(q); if (t0 < 0 && t1 >= 0) return -0.5 + t0 / (t0 - t1);
        if (t0 >= 0) { for (i = 1; i < 14 && V[p - st * i] === V[p]; i++) { const t = at(p - st * i); if (t < 0) return -0.5 - i + t / (t - t0); t0 = t; } } else for (i = 1; i < 14 && V[q + st * i] === V[q]; i++) { const t = at(q + st * i); if (t >= 0) return -0.5 + i + t1 / (t1 - t); t1 = t; }
        return 0;
      }
      const frac = i => { col(i, cX); let t = 0; for (let c = 0; c < 4; c++) t += (cX[c] - cA[c]) * (cB[c] - cA[c]); t /= dl; return Math.abs(t) < 0.02 ? 0 : t < -0.12 ? -0.12 : t > 1.12 ? 1.12 : t; };
      if (img.up > 1 && (np < win * 2 || nq < win * 2)) { const a = frac(p), b = frac(q); if (b - a > 0.02) return Math.max(-0.5, Math.min(0.5, (0.5 - a) / (b - a) - 0.5)); } // small detail: where the blend passes halfway
      const share = (n, k) => (n >= win * 2 ? 1 : k < (n >> 1) ? 1 : n & 1 && k === n >> 1 ? 0.5 : 0); let s = 0;
      for (let k = 0; k < Math.min(win, np); k++) { const e = share(np, k); if (!e) break; const f = frac(p - st * k); s -= f * e; if (!f) break; } for (let k = 0; k < Math.min(win, nq); k++) { const e = share(nq, k); if (!e) break; const f = 1 - frac(q + st * k); s += f * e; if (!f) break; }
      return Math.max(-1, Math.min(1, s));
    }
    // arcs. Directions: 0 east, 1 south, 2 west, 3 north. Vertex (x,y) touches cells NW NE SW SE.
    const eH = new Int32Array(VW * (h + 1)), eV = new Int32Array(VW * (h + 1)), DX = [1, 0, -1, 0], DY = [0, 1, 0, -1];
    const nw = (x, y) => y * PW + x, has = (x, y, d) => { const c = y * PW + x; return d === 0 ? x < w && reg[c + 1] !== reg[c + PW + 1] : d === 1 ? y < h && reg[c + PW] !== reg[c + PW + 1] : d === 2 ? x > 0 && reg[c] !== reg[c + PW] : y > 0 && reg[c] !== reg[c + 1]; };
    const split = (x, y) => { const c = nw(x, y); return x > 0 && y > 0 && x < w && y < h && V[c] === V[c + PW + 1] && V[c + 1] === V[c + PW] && V[c] !== V[c + 1]; };
    const node = (x, y) => { if ((x === 0 || x === w) && (y === 0 || y === h)) return true; let n = 0; for (let d = 0; d < 4; d++) if (has(x, y, d)) n++; return n > 2 && !split(x, y); };
    const getE = (x, y, d) => (d === 0 ? eH[y * VW + x] : d === 1 ? eV[y * VW + x] : d === 2 ? eH[y * VW + x - 1] : eV[(y - 1) * VW + x]);
    const setE = (x, y, d, v) => { if (d === 0) eH[y * VW + x] = v; else if (d === 1) eV[y * VW + x] = v; else if (d === 2) eH[y * VW + x - 1] = v; else eV[(y - 1) * VW + x] = v; };
    const leftOf = (x, y, d) => reg[d === 0 ? nw(x, y) + 1 : d === 1 ? nw(x, y) + PW + 1 : d === 2 ? nw(x, y) + PW : nw(x, y)], rightOf = (x, y, d) => reg[d === 0 ? nw(x, y) + PW + 1 : d === 1 ? nw(x, y) + PW : d === 2 ? nw(x, y) : nw(x, y) + 1];
    const mid = (x, y, d, P) => { if (d === 0 || d === 2) { const X = d === 0 ? x : x - 1, c = y * PW + X + 1; P.push(X + 0.5, y + shift(c, PW)); } else { const Y = d === 1 ? y : y - 1, c = (Y + 1) * PW + x; P.push(x + shift(c, 1), Y + 0.5); } };
    const spot = new Map(), nodeXY = (x, y) => { const k = y * VW + x; let v = spot.get(k); if (v) return v; let X = 0, Y = 0, a = 0, b = 0; const P = []; for (let d = 0; d < 4; d++) if (has(x, y, d)) { P.length = 0; mid(x, y, d, P); if (d & 1) { X += P[0]; a++; } else { Y += P[1]; b++; } } v = [a ? X / a : x, b ? Y / b : y]; if (x === 0 || x === w) v[0] = x; if (y === 0 || y === h) v[1] = y; spot.set(k, v); return v; };
    const arcs = [null];
    const follow = (x0, y0, d0, open) => {
      const n = arcs.length, a = { L: leftOf(x0, y0, d0), R: rightOf(x0, y0, d0), x0, y0, d0, P: [], open, soft: 0 }; soft = 0; const Q = [], D = []; let x = x0, y = y0, d = d0;
      for (;;) {
        setE(x, y, d, d < 2 ? n : -n); mid(x, y, d, Q); D.push(d & 1); x += DX[d]; y += DY[d];
        if (open ? node(x, y) : x === x0 && y === y0 && !(split(x, y) && next(x, y, d) !== d0)) break;
        d = next(x, y, d);
      }
      a.x1 = x; a.y1 = y; a.d1 = d; const m = D.length; a.soft = soft / m > 0.5;
      // On a nearly level or upright edge the single sideways steps say little about where the edge is, so only the long sides are used.
      if (open) a.P.push(...nodeXY(x0, y0));
      for (let i = 0; i < m; i++) { const g = k => (open ? D[i + k] : D[((i + k) % m + m) % m]), o = 1 - D[i]; if (m > 10 && g(-1) === o && g(1) === o && (g(-2) === o || g(2) === o)) continue; a.P.push(Q[2 * i], Q[2 * i + 1]); }
      if (open) a.P.push(...nodeXY(x, y)); arcs.push(a);
    };
    const next = (x, y, d) => { if (split(x, y)) { const j = joinDiag(x, y); return j ? [1, 0, 3, 2][d] : [3, 2, 1, 0][d]; } for (const t of [d, (d + 1) & 3, (d + 3) & 3]) if (has(x, y, t)) return t; return (d + 2) & 3; };
    for (let y = 0; y <= h; y++) for (let x = 0; x <= w; x++) if (node(x, y)) for (let d = 0; d < 4; d++) if (has(x, y, d) && !getE(x, y, d)) follow(x, y, d, true);
    for (let y = 0; y <= h; y++) for (let x = 0; x < w; x++) if (has(x, y, 0) && !eH[y * VW + x]) follow(x, y, 0, false);
    await step(id, 0.68, 'Fitting smooth curves');

    // Where a third colour meets a border from the side, keep the main border running straight through the meeting point.
    const ends = new Map(); for (let i = 1; i < arcs.length; i++) { const a = arcs[i]; if (!a.open) continue; for (const e of [0, 1]) { const k = (e ? a.y1 : a.y0) * VW + (e ? a.x1 : a.x0); if (!ends.has(k)) ends.set(k, []); ends.get(k).push([a, e]); } }
    for (const [k, list] of ends) {
      const x = k % VW, y = k / VW | 0; if (list.length !== 3 || x === 0 || y === 0 || x === w || y === h) continue;
      const arm = list.map(([a, e]) => { const n = a.P.length / 2; if (n < 7) return null; const q = j => (e ? n - 1 - j : j); let X = 0, Y = 0; for (let j = 2; j < 5; j++) { X += a.P[2 * q(j)] / 3; Y += a.P[2 * q(j) + 1] / 3; } const L = hyp(X - x, Y - y) || 1; return [X, Y, (X - x) / L, (Y - y) / L, a.soft]; });
      let best = -0.88, bi = -1, bj = -1; for (let i = 0; i < 3; i++) for (let j = i + 1; j < 3; j++) if (arm[i] && arm[j] && !arm[i][4] && !arm[j][4]) { const c = arm[i][2] * arm[j][2] + arm[i][3] * arm[j][3]; if (c < best) { best = c; bi = i; bj = j; } }
      if (bi < 0) continue; const A = arm[bi], B = arm[bj], a0 = list[0][0], o0 = list[0][1] ? a0.P.length - 2 : 0, px = a0.P[o0], py = a0.P[o0 + 1], dx = B[0] - A[0], dy = B[1] - A[1], t = ((px - A[0]) * dx + (py - A[1]) * dy) / (dx * dx + dy * dy || 1), nx = A[0] + t * dx, ny = A[1] + t * dy;
      if (hyp(nx - px, ny - py) > 1.2) continue; for (const [a, e] of list) { const z = e ? a.P.length - 2 : 0; a.P[z] = nx; a.P[z + 1] = ny; }
    }
    const rim = new Float64Array(regLab.length); for (let i = 1; i < arcs.length; i++) for (const r of [arcs[i].L, arcs[i].R]) if (r >= 0) rim[r] += arcs[i].P.length / 2;
    // curves
    const up = img.up, sm = o.smooth / 100, fo = photo ? { pre: 0.8 + sm, sigma: 0.8 + sm * 2.4, eps: 0.6 + sm * 1.1, line: 0.45 + sm * 0.5, corner: 0.85 + sm * 0.7, minRun: 14, circles: false, reach: 5 }
      : { sigma: Math.max(0, sm - 0.25) * 2.4 * up, eps: (0.12 + sm * 0.45) * Math.pow(up, 0.5), line: (0.17 + sm * 0.25) * Math.pow(up, 0.6), corner: 0.5 + sm * 0.75, minRun: 18 + 8 * up, circles: true, round: o.calm ? 2.6 : 1, reach: 3 + 2 * up };
    const fs = { ...fo, pre: 3, sigma: 7, eps: fo.eps + 0.5, line: fo.line + 0.5, corner: 9, circles: false }; // borders inside a gradual blend
    if (o.calm && !photo && !line) { fo.pre = 0.6 * up; fo.sigma += 0.9 * up; fo.eps += 0.12 * up; fo.line += 0.1 * up; }
    if (line) { fo.eps += 0.1; fo.line += 0.05; }
    for (let i = 1, t = Date.now(); i < arcs.length; i++) {
      const a = arcs[i], edge = a.L < 0 || a.R < 0; if (edge) { const P = a.P, n = P.length; a.fit = { start: [P[0], P[1]], seg: [[1, P[n - 2], P[n - 1]]] }; } else a.fit = fitArc(a.P, !a.open, a.soft ? fs : fo, a.open);
      a.P = null; if (!(i & 255) && Date.now() - t > 120) { await step(id, 0.68 + 0.2 * i / arcs.length, 'Fitting smooth curves'); t = Date.now(); }
    }
    await step(id, 0.9, 'Stacking the layers');

    // paint order: colours that wrap around others go lower
    const used = [...new Set(regLab)].filter(l => l >= 0 && l < K), weight = new Map(used.map(l => [l, [0, 0]])), nb = new Map();
    regLab.forEach((l, r) => { if (l < K) { const b = box[r], s = (b[2] - b[0] + 1) * (b[3] - b[1] + 1), v = weight.get(l); if (s > v[0]) v[0] = s; v[1] += regArea[r]; } });
    used.sort((a, b) => { const A = weight.get(a), B = weight.get(b); return Math.abs(A[0] - B[0]) > 0.02 * N ? B[0] - A[0] : B[1] - A[1]; });
    const rank = new Map(used.map((l, i) => [l, i])), regs = new Map(used.map(l => [l, []])); regLab.forEach((l, r) => { if (l < K) regs.get(l).push(r); });
    const stacked = o.stack !== 'cut'; for (let i = 1; i < arcs.length; i++) { const { L: a, R: b } = arcs[i]; if (a < 0 || b < 0) continue; if (!nb.has(a)) nb.set(a, new Set()); if (!nb.has(b)) nb.set(b, new Set()); nb.get(a).add(b); nb.get(b).add(a); }
    const touching = new Map(); for (let i = 1; i < arcs.length; i++) for (const r of [arcs[i].L, arcs[i].R]) if (r >= 0) { if (!touching.has(r)) touching.set(r, []); touching.get(r).push(i); }
    const SX = o.scale, SY = o.scaleY || o.scale, rx = v => Math.round(v * SX * 100) / 100, ry = v => Math.round(v * SY * 100) / 100, inS = new Uint8Array(regLab.length), layers = [];
    for (const l of used) {
      const rk = rank.get(l), set = regs.get(l).slice(); for (const r of set) inS[r] = 1;
      if (stacked) {
        const own = set.length, add = r => { if (!inS[r] && regLab[r] < K && rank.get(regLab[r]) > rk) { inS[r] = 1; set.push(r); return true; } return false; };
        for (let i = 0; i < own; i++) for (const r of nb.get(set[i]) || []) add(r);
        for (let i = own; i < set.length; i++) for (const r of nb.get(set[i]) || []) if (!inS[r] && regLab[r] < K && rank.get(regLab[r]) > rk) { let all = true; for (const z of nb.get(r)) if (!inS[z]) { all = false; break; } if (all) add(r); }
      }
      const out = [], done = new Map(); let nodes = 0, shapes = 0;
      const inside = c => { const r = reg[c]; return r >= 0 && inS[r] === 1; }, ids = new Set(); for (const r of set) for (const i of touching.get(r) || []) ids.add(i);
      // One arc as segments in the asked direction.
      const segsOf = (i, fwd) => { const f = arcs[i].fit, sg = f.seg; if (fwd) return { from: f.start, sg }; const n = sg.length, e = sg[n - 1], back = []; for (let k = n - 1; k >= 0; k--) { const q = sg[k], p = k ? sg[k - 1] : null, x = p ? p[p.length - 2] : f.start[0], y = p ? p[p.length - 1] : f.start[1]; back.push(q[0] === 1 ? [1, x, y] : [2, q[3], q[4], q[1], q[2], x, y]); } return { from: [e[e.length - 2], e[e.length - 1]], sg: back }; };
      // Where this layer only runs underneath a higher one, its edge is tucked in a little so it never shines past the edge above it.
      const tuck = (g, pull0, pull1) => {
        let [x, y] = g.from; const T = 0.5, side = (ax, ay, bx, by) => { const L = hyp(bx - ax, by - ay); return L < 1e-6 ? null : [(by - ay) / L * T, -(bx - ax) / L * T]; }, sg = []; let first = null;
        g.sg.forEach((q, k) => { const X = q[q.length - 2], Y = q[q.length - 1], c = side(x, y, X, Y) || [0, 0], a = q[0] === 2 ? side(x, y, q[1], q[2]) || c : c, b = q[0] === 2 ? side(q[3], q[4], X, Y) || c : c; if (!k) first = a; const e = k === g.sg.length - 1 && !pull1 ? [0, 0] : b; sg.push(q[0] === 1 ? [1, X + e[0], Y + e[1]] : [2, q[1] + a[0], q[2] + a[1], q[3] + b[0], q[4] + b[1], X + e[0], Y + e[1]]); x = X; y = Y; });
        return { from: pull0 && first ? [g.from[0] + first[0], g.from[1] + first[1]] : g.from, sg };
      };
      const canTuck = i => { const a = arcs[i], r = a.L >= 0 && inS[a.L] ? a.L : a.R; return regLab[r] !== l && regArea[r] > 1.6 * rim[r]; }; // thin parts keep their exact edge
      for (const i of ids) {
        const a = arcs[i], li = a.L >= 0 && inS[a.L], ri = a.R >= 0 && inS[a.R]; if (!!li === !!ri || done.has(i)) continue; done.set(i, 1);
        const loop = [[i, !!li]];
        if (a.open) {
          let cur = i, f = !!li, g = 0; const guard = arcs.length + 5;
          for (;;) {
            const A = arcs[cur], x = f ? A.x1 : A.x0, y = f ? A.y1 : A.y0, d = f ? A.d1 : (A.d0 + 2) & 3, c = nw(x, y), q = [c, c + 1, c + PW + 1, c + PW]; // NW NE SE SW
            // the inside is on the left. al and ar are the cells ahead on the left and right
            const al = q[[1, 2, 3, 0][d]], ar = q[[2, 3, 0, 1][d]], nd = !inside(al) ? (d + 3) & 3 : !inside(ar) ? d : (d + 1) & 3, v = getE(x, y, nd), ni = Math.abs(v); if (!v || done.has(ni) || g++ > guard) break;
            done.set(ni, 1); cur = ni; f = (v > 0) === (nd < 2); loop.push([cur, f]);
          }
        }
        const n = loop.length, tk = loop.map(q => stacked && canTuck(q[0])); shapes++;
        loop.forEach(([k, f], j) => { let g = segsOf(k, f); if (tk[j]) g = tuck(g, tk[(j + n - 1) % n], tk[(j + 1) % n]); if (!j) out.push(0, rx(g.from[0]), ry(g.from[1])); for (const q of g.sg) { out.push(q[0]); for (let z = 1; z < q.length; z += 2) out.push(rx(q[z]), ry(q[z + 1])); nodes++; } });
        out.push(3);
      }
      for (const r of set) inS[r] = 0;
      if (!shapes) continue; const p = pal[l]; layers.push({ hex: line ? '#000000' : p.hex, share: weight.get(l)[1] / N, nodes, shapes, d: Float32Array.from(out) });
    }
    if (id !== run) throw STOP;
    return { w, h, layers, bg: bgHex, single, palette: pal.map((p, i) => ({ hex: p.hex, share: p.w, gone: !line && map[i] !== i })), ms: Date.now() - T0 };
  }

  return async m => {
    if (m.type === 'image') { run++; img = { w: m.w, h: m.h, up: m.up || 1, id: m.imgId, data: new Uint8ClampedArray(m.buf) }; stage = null; stageKey = ''; return; }
    if (m.type === 'cancel') { run++; return; }
    if (m.type !== 'trace') return;
    const id = run = m.id;
    try { const res = await trace(id, m.opts); post({ type: 'done', id, res }, res.layers.map(l => l.d.buffer)); } catch (e) { if (e !== STOP) post({ type: 'error', id, message: String(e && e.message || e), stack: String(e && e.stack || '') }); }
  };
}

// ---- runs the engine in a worker, or on the page if workers are blocked ----
export function makeTracer({ forceMain = false } = {}) {
  let send = null, worker = null, seq = 0, wait = null, last = null, where = 'worker';
  const receive = m => {
    if (!wait || m.id !== wait.id) return;
    if (m.type === 'progress') wait.onProgress(m.p, m.text);
    else { const w = wait; wait = null; if (m.type === 'done') w.res(m.res); else w.rej(new Error(m.message + ' ' + m.stack)); }
  };
  const onMain = () => { where = 'page'; worker = null; const run = traceEngine(receive); send = m => { run(m.type === 'image' ? { ...m, buf: m.buf.slice(0) } : m); }; };
  const start = () => {
    if (forceMain) return onMain();
    try {
      const url = URL.createObjectURL(new Blob([`const run=(${traceEngine.toString()})((m,t)=>self.postMessage(m,t||[]));self.onmessage=e=>run(e.data);`], { type: 'text/javascript' }));
      worker = new Worker(url); setTimeout(() => URL.revokeObjectURL(url), 10000);
      worker.onmessage = e => receive(e.data);
      worker.onerror = e => { e.preventDefault(); worker.terminate(); onMain(); if (last) send(last); if (wait) send({ type: 'trace', id: wait.id, opts: wait.opts }); }; // blocked by the page or crashed: carry on without it
      send = m => worker.postMessage(m);
    } catch (e) { onMain(); }
  };
  start();
  return {
    get where() { return where; },
    image({ data, w, h, up }) { if (wait) { const p = wait; wait = null; p.rej(Object.assign(new Error('stopped'), { stopped: true })); } last = { type: 'image', buf: data.buffer, w, h, up, imgId: ++seq }; send(last); },
    trace(opts, onProgress = () => {}) { return new Promise((res, rej) => { if (wait) wait.rej(Object.assign(new Error('stopped'), { stopped: true })); wait = { id: 1000000 + ++seq, opts, res, rej, onProgress }; send({ type: 'trace', id: wait.id, opts }); }); },
    cancel() { if (wait) { const w = wait; wait = null; send({ type: 'cancel' }); w.rej(Object.assign(new Error('stopped'), { stopped: true })); } },
  };
}

// ---- picture -> pixels at a good tracing size. Small pictures are enlarged so thin parts survive, big ones reduced. ----
export const TRACE_MAX = { logo: 1600, line: 2000, photo: 1200 };
export function prepareImage(src, W, H, mode) {
  const long = Math.max(W, H), up = mode === 'photo' ? (long <= 400 ? 2 : 1) : long <= 420 ? 3 : long <= 900 ? 2 : 1;
  const k = up > 1 ? up : Math.min(1, TRACE_MAX[mode] / long), w = Math.max(1, Math.round(W * k)), h = Math.max(1, Math.round(H * k));
  let cur = src, cw = W, ch = H; const make = (a, b) => { const c = document.createElement('canvas'); c.width = a; c.height = b; const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(cur, 0, 0, cw, ch, 0, 0, a, b); if (cur !== src) cur.width = cur.height = 0; cur = c; cw = a; ch = b; return g; };
  while (cw > w * 2 && ch > h * 2) make(Math.round(cw / 2), Math.round(ch / 2));
  const g = make(w, h), data = g.getImageData(0, 0, w, h).data; cur.width = cur.height = 0;
  return { data, w, h, up, scale: W / w, scaleY: H / h };
}
