// Turns photo pixels into drawings. sketchEngine is one self-contained function: it runs as the source of a worker, or on the page if workers are blocked.
// Every size is in u, one thousandth of the long side, so the small preview and the large export are the same drawing.
export function sketchEngine(post) {
  let I = null, memo = {}, stop = 0;
  const F32 = Float32Array, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), ss = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

  // ---- filters
  function gauss(s, w, h, sigma) {
    if (sigma < 0.3) return s.slice(); if (sigma > 2.6) return box3(s, w, h, sigma);
    const r = Math.ceil(sigma * 2.7), k = new F32(r + 1); let sum = 0; for (let i = 0; i <= r; i++) { k[i] = Math.exp(-i * i / (2 * sigma * sigma)); sum += i ? 2 * k[i] : k[i]; } for (let i = 0; i <= r; i++) k[i] /= sum;
    const t = new F32(s.length), o = new F32(s.length);
    for (let y = 0; y < h; y++) { const b = y * w; for (let x = 0; x < w; x++) { let v = s[b + x] * k[0]; for (let i = 1; i <= r; i++) v += k[i] * (s[b + (x - i < 0 ? 0 : x - i)] + s[b + (x + i >= w ? w - 1 : x + i)]); t[b + x] = v; } }
    for (let y = 0; y < h; y++) { const b = y * w; for (let x = 0; x < w; x++) o[b + x] = t[b + x] * k[0]; for (let i = 1; i <= r; i++) { const p = Math.max(0, y - i) * w, q = Math.min(h - 1, y + i) * w, c = k[i]; for (let x = 0; x < w; x++) o[b + x] += c * (t[p + x] + t[q + x]); } }
    return o;
  }
  function box(s, w, h, r) { // running mean, edges repeated
    const t = new F32(s.length), o = new F32(s.length), n = 1 / (2 * r + 1);
    for (let y = 0; y < h; y++) { const b = y * w; let a = s[b] * r; for (let i = 0; i < r; i++) a += s[b + Math.min(w - 1, i)]; for (let x = 0; x < w; x++) { a += s[b + Math.min(w - 1, x + r)]; t[b + x] = a * n; a -= s[b + Math.max(0, x - r)]; } }
    const a = new Float64Array(w); for (let x = 0; x < w; x++) { a[x] = t[x] * r; for (let i = 0; i < r; i++) a[x] += t[Math.min(h - 1, i) * w + x]; }
    for (let y = 0; y < h; y++) { const p = Math.min(h - 1, y + r) * w, q = Math.max(0, y - r) * w, b = y * w; for (let x = 0; x < w; x++) { a[x] += t[p + x]; o[b + x] = a[x] * n; a[x] -= t[q + x]; } } return o;
  }
  const box3 = (s, w, h, sigma) => { const r = Math.max(1, Math.round((Math.sqrt(4 * sigma * sigma + 1) - 1) / 2)); return box(box(box(s, w, h, r), w, h, r), w, h, r); };
  function guided(p, g, w, h, r, eps) { // smooths p while keeping the edges of g
    const n = p.length, mg = box(g, w, h, r), same = p === g, mp = same ? mg : box(p, w, h, r), a = new F32(n), b = new F32(n); for (let i = 0; i < n; i++) { a[i] = g[i] * g[i]; b[i] = g[i] * p[i]; }
    const gg = box(a, w, h, r), gp = same ? gg : box(b, w, h, r); for (let i = 0; i < n; i++) { const v = gg[i] - mg[i] * mg[i], c = gp[i] - mg[i] * mp[i], k = c / (v + eps); a[i] = k; b[i] = mp[i] - k * mg[i]; }
    const ma = box(a, w, h, r), mb = box(b, w, h, r); for (let i = 0; i < n; i++) ma[i] = ma[i] * g[i] + mb[i]; return ma;
  }
  function flow(s, w, h, sigma) { // direction along the edges, averaged over a neighbourhood
    const n = s.length, e = new F32(n), f = new F32(n), g = new F32(n);
    for (let y = 0; y < h; y++) { const u = Math.max(0, y - 1) * w, d = Math.min(h - 1, y + 1) * w, b = y * w; for (let x = 0; x < w; x++) { const l = x ? x - 1 : 0, r = x < w - 1 ? x + 1 : x, gx = (s[u + r] + 2 * s[b + r] + s[d + r] - s[u + l] - 2 * s[b + l] - s[d + l]) / 8, gy = (s[d + l] + 2 * s[d + x] + s[d + r] - s[u + l] - 2 * s[u + x] - s[u + r]) / 8; e[b + x] = gx * gx; f[b + x] = gx * gy; g[b + x] = gy * gy; } }
    const E = gauss(e, w, h, sigma), F = gauss(f, w, h, sigma), G = gauss(g, w, h, sigma), tx = e, ty = f;
    for (let i = 0; i < n; i++) { const a = 0.5 * Math.atan2(2 * F[i], E[i] - G[i]); tx[i] = -Math.sin(a); ty[i] = Math.cos(a); } return { tx, ty };
  }
  function lines(s, t, w, h, se, tau, sm) { // difference of Gaussians across the flow, then smoothed along it: long clean strokes, little noise
    const n = s.length, r1 = new F32(n), sS = se * 1.6, K = Math.ceil(sS * 2.2), wt = new F32(K + 1); let a = 0, b = 0; const g1 = [], g2 = []; for (let i = 0; i <= K; i++) { g1[i] = Math.exp(-i * i / (2 * se * se)); g2[i] = Math.exp(-i * i / (2 * sS * sS)); a += i ? 2 * g1[i] : g1[i]; b += i ? 2 * g2[i] : g2[i]; } for (let i = 0; i <= K; i++) wt[i] = tau * g2[i] / b - g1[i] / a;
    const at = (f, x, y) => { x = x < 0 ? 0 : x > w - 1.001 ? w - 1.001 : x; y = y < 0 ? 0 : y > h - 1.001 ? h - 1.001 : y; const i = x | 0, j = y | 0, p = x - i, q = y - j, k = j * w + i; return (f[k] * (1 - p) + f[k + 1] * p) * (1 - q) + (f[k + w] * (1 - p) + f[k + w + 1] * p) * q; };
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x, nx = t.ty[i], ny = -t.tx[i]; let v = s[i] * wt[0]; for (let k = 1; k <= K; k++) v += wt[k] * (at(s, x + nx * k, y + ny * k) + at(s, x - nx * k, y - ny * k)); r1[i] = v; }
    const o = new F32(n), M = Math.ceil(sm * 2), gm = []; for (let i = 0; i <= M; i++) gm[i] = Math.exp(-i * i / (2 * sm * sm));
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; let v = r1[i], c = 1; for (let d = -1; d < 2; d += 2) { let px = x, py = y, dx = t.tx[i] * d, dy = t.ty[i] * d; for (let k = 1; k <= M; k++) { px += dx; py += dy; if (px < 0 || py < 0 || px > w - 1 || py > h - 1) break; const j = (py + 0.5 | 0) * w + (px + 0.5 | 0); v += gm[k] * r1[j]; c += gm[k]; const qx = t.tx[j], qy = t.ty[j], g = qx * dx + qy * dy < 0 ? -1 : 1; dx = qx * g; dy = qy * g; } } o[i] = v / c; } return o;
  }
  // removes separate marks smaller than min pixels, or never stronger than peak, or fainter in total than mass, or mostly inside veto; sign -1 fills small holes instead
  function specks(f, w, h, min, sign = 1, peak = 0, veto = null, mass = 0, share = 0.4) { const n = f.length, seen = new Uint8Array(n), st = new Int32Array(n);
    for (let s = 0; s < n; s++) { if (seen[s] || f[s] * sign <= 0) continue; let top = 0, end = 0, mx = 0, no = 0, sum = 0; st[end++] = s; seen[s] = 1; while (top < end) { const i = st[top++], x = i % w, y = (i / w) | 0; if (f[i] * sign > mx) mx = f[i] * sign; sum += f[i] * sign; if (veto && veto[i]) no++; for (let dy = -1; dy < 2; dy++) for (let dx = -1; dx < 2; dx++) { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= w || Y >= h) continue; const j = Y * w + X; if (!seen[j] && f[j] * sign > 0) { seen[j] = 1; st[end++] = j; } } } if (end < min || mx < peak || sum < mass || no > end * share) for (let k = 0; k < end; k++) { const i = st[k], x = i % w; f[i] = -sign * Math.max(1, f[i] * sign); for (const j of [x ? i - 1 : i, x < w - 1 ? i + 1 : i, i - w, i + w]) if (j >= 0 && j < n && f[j] * sign <= 0 && f[j] * sign > -1) f[j] = -sign; } } return f;
  }
  function whole(f, w, h, deep, lim) { // marks the separate shapes that are thicker than lim somewhere
    const n = f.length, o = new Uint8Array(n), seen = new Uint8Array(n), st = new Int32Array(n); for (let s = 0; s < n; s++) { if (seen[s] || f[s] <= 0) continue; let top = 0, end = 0, mx = 0; st[end++] = s; seen[s] = 1; while (top < end) { const i = st[top++], x = i % w; if (deep[i] > mx) mx = deep[i]; for (const j of [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < n && !seen[j] && f[j] > 0) { seen[j] = 1; st[end++] = j; } } if (mx > lim) for (let k = 0; k < end; k++) o[st[k]] = 1; } return o;
  }
  function dist(mask, w, h) { // exact distance to the nearest marked pixel
    const INF = 1e12, n = Math.max(w, h), f = new Float64Array(n), d = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1), o = new F32(w * h);
    const one = m => { let k = 0; v[0] = 0; z[0] = -INF; z[1] = INF; for (let q = 1; q < m; q++) { let s; do { const p = v[k]; s = ((f[q] + q * q) - (f[p] + p * p)) / (2 * q - 2 * p); } while (s <= z[k] && k-- > 0); k++; v[k] = q; z[k] = s; z[k + 1] = INF; } k = 0; for (let q = 0; q < m; q++) { while (z[k + 1] < q) k++; const p = v[k]; d[q] = (q - p) * (q - p) + f[p]; } };
    for (let x = 0; x < w; x++) { for (let y = 0; y < h; y++) f[y] = mask[y * w + x] ? 0 : 1e9; one(h); for (let y = 0; y < h; y++) o[y * w + x] = d[y]; }
    for (let y = 0; y < h; y++) { for (let x = 0; x < w; x++) f[x] = o[y * w + x]; one(w); for (let x = 0; x < w; x++) o[y * w + x] = Math.sqrt(d[x]); } return o;
  }
  function resize(s, w, h, W, H) { const o = new F32(W * H); for (let y = 0; y < H; y++) { const sy = clamp((y + 0.5) * h / H - 0.5, 0, h - 1), j = Math.min(h - 2, sy | 0), q = sy - j; for (let x = 0; x < W; x++) { const sx = clamp((x + 0.5) * w / W - 0.5, 0, w - 1), i = Math.min(w - 2, sx | 0), p = sx - i, k = j * w + i; o[y * W + x] = (s[k] * (1 - p) + s[k + 1] * p) * (1 - q) + (s[k + w] * (1 - p) + s[k + w + 1] * p) * q; } } return o; }

  // ---- closed shapes for coloring pages: flat areas are grown from the colors, weak borders dropped, so every outline closes
  function regions(detail) {
    const { w: w0, h: h0 } = I, k = Math.min(1, 900 / Math.max(w0, h0)), w = Math.round(w0 * k), h = Math.round(h0 * k), u = Math.max(w, h) / 1000, n = w * h, Y = base(), ch = [0.299 * 1.15, 0.9, 0.9].map((m, c) => { const a = new F32(I.n); for (let i = 0; i < I.n; i++) { const R = I.px[i * 4] / 255, G = I.px[i * 4 + 1] / 255, B = I.px[i * 4 + 2] / 255, L = 0.299 * R + 0.587 * G + 0.114 * B; a[i] = c === 0 ? Y[i] : c === 1 ? (B - L) * 0.7 : (R - L) * 0.9; } return a; });
    const r = Math.max(2, Math.round(5 * u * (1.35 - detail * 0.6))), S = ch.map(a => gauss(a, w0, h0, 0.55 / k)).map(a => resize(a, w0, h0, w, h)); const eps = 0.006 * (1.3 - detail); let G0 = S[0]; for (let i = 0; i < 2; i++) G0 = guided(G0, G0, w, h, r, eps); const C = [G0, guided(S[1], G0, w, h, r, eps * 0.5), guided(S[2], G0, w, h, r, eps * 0.5)];
    const D = (i, j) => { const a = C[0][i] - C[0][j], b = C[1][i] - C[1][j], c = C[2][i] - C[2][j]; return Math.sqrt(a * a + b * b + c * c); };
    const G = new F32(n); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) G[y * w + x] = Math.max(D(y * w + Math.max(0, x - 2), y * w + Math.min(w - 1, x + 2)), D(Math.max(0, y - 2) * w + x, Math.min(h - 1, y + 2) * w + x));
    // calm patches are the starting areas; they then grow uphill until they meet on the steepest line
    const own = new Int32Array(n).fill(-1), par = new Int32Array(n), size = new Int32Array(n), st = new Int32Array(n), find = x => { while (par[x] !== x) { par[x] = par[par[x]]; x = par[x]; } return x; }, near4 = (i, f) => { const x = i % w; if (x) f(i - 1); if (x < w - 1) f(i + 1); if (i >= w) f(i - w); if (i + w < n) f(i + w); };
    const seed = (110 - 70 * detail) * u * u, BINS = 1024, bin = v => Math.min(BINS - 1, Math.sqrt(v) * BINS | 0); for (const low of [0.022, 0.045, 0.08]) { const seen = new Uint8Array(n); for (let s0 = 0; s0 < n; s0++) { if (seen[s0] || own[s0] >= 0 || G[s0] >= low) continue; let top = 0, end = 0, old = false; st[end++] = s0; seen[s0] = 1; while (top < end) near4(st[top++], j => { if (own[j] >= 0) old = true; else if (!seen[j] && G[j] < low) { seen[j] = 1; st[end++] = j; } }); if (end >= seed && !old) { par[s0] = s0; size[s0] = end; for (let q = 0; q < end; q++) own[st[q]] = s0; } } }
    { if (own.every(v => v < 0)) { own[0] = 0; par[0] = 0; size[0] = 1; } const head = new Int32Array(BINS).fill(-1), tail = new Int32Array(BINS).fill(-1), next = new Int32Array(n).fill(-1), put = (i, lv) => { const q = Math.max(lv, bin(G[i])); next[i] = -1; if (tail[q] < 0) head[q] = i; else next[tail[q]] = i; tail[q] = i; return q; }, inQ = new Uint8Array(n); let lv = 0; for (let i = 0; i < n; i++) if (own[i] >= 0) near4(i, j => { if (own[j] < 0 && !inQ[j]) { inQ[j] = 1; put(j, 0); } });
      while (lv < BINS) { const i = head[lv]; if (i < 0) { lv++; continue; } head[lv] = next[i]; if (head[lv] < 0) tail[lv] = -1; let to = -1, bd = 1e9; near4(i, j => { if (own[j] >= 0) { const v = D(i, j); if (v < bd) { bd = v; to = own[j]; } } }); own[i] = to; size[to]++; near4(i, j => { if (own[j] < 0 && !inQ[j]) { inQ[j] = 1; put(j, lv); } }); } }
    // fur, grass and brick: their steps go up and down and cancel out, a real outline steps one way. Texture counts for less
    const solid = new F32(n); { const gx = new F32(n), gy = new F32(n), gm = new F32(n), R0 = Math.max(3, Math.round(9 * u)); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; let a = 0, b = 0; for (const q of [0, 1, 2]) { a += S[q][y * w + Math.min(w - 1, x + 1)] - S[q][i]; b += S[q][Math.min(h - 1, y + 1) * w + x] - S[q][i]; } gx[i] = a; gy[i] = b; gm[i] = Math.hypot(a, b); } const X = box(gx, w, h, R0), Y1 = box(gy, w, h, R0), M = box(gm, w, h, R0), k1 = 1.1 - detail; for (let i = 0; i < n; i++) solid[i] = 1 - clamp(k1, 0, 0.85) * (1 - ss(0.06, 0.45, Math.hypot(X[i], Y1[i]) / (M[i] + 0.002))); }
    const far = S.map(a => box3(a, w, h, 8 * u)), fr = Math.round(13 * u), wide = (i, x, y, dx, dy) => { const a = Math.max(0, y - dy * fr) * w + Math.max(0, x - dx * fr), b = Math.min(h - 1, y + dy * fr) * w + Math.min(w - 1, x + dx * fr); return Math.hypot(far[0][a] - far[0][b], far[1][a] - far[1][b], far[2][a] - far[2][b]) * 0.85; };
    // the same color, only darker, is a shadow or a fold and not a new shape
    const shade = (a, b) => { const p = S[0][a] + 0.04, q = S[0][b] + 0.04, l = p > q ? p / q : q / p; if (l > 2) return 0; const x1 = S[1][a] / p, y1 = S[2][a] / p, x2 = S[1][b] / q, y2 = S[2][b] / q, sat = Math.min(Math.hypot(x1, y1), Math.hypot(x2, y2)); return ss(0.07, 0.2, sat) * (1 - ss(1.6, 2, l)) * (1 - ss(0.25, 0.5, Math.hypot(x1 - x2, y1 - y2) / (sat + 1e-3))); };
    // borders between areas: how different the two sides really are, a little way in from the line
    const reach = Math.max(2, Math.round(3.5 * u)), tau = 0.105 - 0.075 * detail, minA = (1500 - 1250 * Math.sqrt(detail)) * u * u;
    for (let pass = 0; pass < 9; pass++) {
      const m = new Map(); const add = (i, j, a, b, dx, dy) => { const p = find(own[i]), q = find(own[j]); if (p === q) return; const key = p < q ? p * n + q : q * n + p, o = m.get(key) || [0, 0, 0]; const c = D(a, b), z = wide(i, i % w, (i / w) | 0, dx, dy), v = Math.max(c * solid[i], z) * (0.3 + 0.7 * ss(0.45, 0.85, Math.hypot(S[0][a] - S[0][b], S[1][a] - S[1][b], S[2][a] - S[2][b]) / (z + 1e-4))) * (1 - 0.6 * shade(a, b)); o[0] += v; o[1]++; if (v > tau) o[2]++; m.set(key, o); };
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; if (x < w - 1) add(i, i + 1, y * w + Math.max(0, x - reach), y * w + Math.min(w - 1, x + 1 + reach), 1, 0); if (y < h - 1) add(i, i + w, Math.max(0, y - reach) * w + x, Math.min(h - 1, y + 1 + reach) * w + x, 0, 1); }
      const per = new Map(); for (const [key, o] of m) for (const q of [Math.floor(key / n), key % n]) per.set(q, (per.get(q) || 0) + o[1]); const slim = q => 2 * size[q] / (per.get(q) || 1) < 5.2 * u;
      const list = [...m].map(([key, o]) => [Math.min(o[0] / o[1], tau * o[2] / o[1] / 0.58), Math.floor(key / n), key % n]).sort((a, b) => a[0] - b[0]); let did = 0; const lim = tau * (0.5 + 0.5 * Math.min(1, pass / 5)), touched = new Set();
      for (const [v, a0, b0] of list) { let a = find(a0), b = find(b0); if (a === b) continue; const small = Math.min(size[a], size[b]) < minA * Math.min(1, (pass + 1) / 4) || (pass > 2 && (slim(a) || slim(b))); if (!(v < lim * (1 + (1.4 - 1.1 * detail) * (1 - ss(0, 5200 * u * u, Math.min(size[a], size[b])))) || (small && !touched.has(a) && !touched.has(b)))) continue; if (size[a] < size[b]) { const t = a; a = b; b = t; } par[b] = a; size[a] += size[b]; touched.add(a); did++; } if (!did && pass > 5) break;
    }
    let lab = new Int32Array(n); for (let i = 0; i < n; i++) lab[i] = find(own[i]);
    // scraps and thin slivers along an edge join the area they touch most, so an edge is one line and not two
    const tidy = () => { const part = new Int32Array(n).fill(-1), st = new Int32Array(n), left = 220 * u * u * (1.6 - detail); for (let s0 = 0; s0 < n; s0++) { if (part[s0] >= 0) continue; const l = lab[s0], c = new Map(); let top = 0, end = 0, rim = 0; st[end++] = s0; part[s0] = s0; while (top < end) { const i = st[top++], x = i % w; for (const j of [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) { if (j < 0 || j >= n) continue; if (lab[j] === l) { if (part[j] < 0) { part[j] = s0; st[end++] = j; } } else { rim++; c.set(lab[j], (c.get(lab[j]) || 0) + 1); } } } if ((end < left || 2 * end / (rim || 1) < 5.5 * u) && c.size) { let to = l, m = 0; for (const [k1, v] of c) if (v > m) { m = v; to = k1; } for (let k1 = 0; k1 < end; k1++) { lab[st[k1]] = to; } } } };
    tidy(); tidy(); tidy();
    const R = Math.max(2, Math.round(3.4 * u)); for (let it = 0; it < 5; it++) { const o = lab.slice(), step = it < 3 ? R : Math.max(1, R - 1), c = new Map(); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x, a = lab[i], xl = Math.max(0, x - step), xr = Math.min(w - 1, x + step), yu = Math.max(0, y - step) * w, yd = Math.min(h - 1, y + step) * w; if (lab[yu + xl] === a && lab[yu + xr] === a && lab[yd + xl] === a && lab[yd + xr] === a && lab[y * w + xl] === a && lab[y * w + xr] === a && lab[yu + x] === a && lab[yd + x] === a) continue; c.clear(); let best = a, bn = 0; for (let Y1 = yu; Y1 <= yd; Y1 += w) for (let X1 = xl; X1 <= xr; X1++) { const ry = Y1 / w - y; if ((X1 - x) * (X1 - x) + ry * ry > step * step + 1) continue; const l = lab[Y1 + X1], v = (c.get(l) || 0) + 1; c.set(l, v); if (v > bn || (v === bn && l === a)) { bn = v; best = l; } } o[i] = best; } lab = o; }
    tidy(); tidy();
    const mask = new Uint8Array(n); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; if ((x < w - 1 && lab[i] !== lab[i + 1]) || (y < h - 1 && lab[i] !== lab[i + w])) mask[i] = 1; }
    // smooth the line itself, then measure the distance to it
    let d = dist(mask, w, h); d = gauss(d, w, h, 1.5 * Math.max(1, u)); return { d: resize(d, w, h, w0, h0), k };
  }

  // ---- shared measurements, kept between renders
  const keep = (key, f) => (memo[key] ||= f());
  const base = () => keep('L', () => { const L = new F32(I.n); for (let i = 0; i < I.n; i++) L[i] = (0.299 * I.px[i * 4] + 0.587 * I.px[i * 4 + 1] + 0.114 * I.px[i * 4 + 2]) / 255; return L; });
  // dull or dark photos are first stretched to the full range from black to white
  function level(px, n) { const hist = new Float64Array(256); for (let i = 0; i < n; i++) hist[(0.299 * px[i * 4] + 0.587 * px[i * 4 + 1] + 0.114 * px[i * 4 + 2]) | 0]++; let a = 0, b = 255, c = 0; for (; a < 255 && (c += hist[a]) < n * 0.004; a++); c = 0; for (; b > a && (c += hist[b]) < n * 0.004; b--); const range = Math.max(48, b - a), lo = clamp(a - (range - b + a) / 2, 0, 255 - range), g = 255 / range; if (g > 1.01) for (let i = 0; i < n * 4; i++) if ((i & 3) < 3) px[i] = (px[i] - lo) * g; return px; }
  const calm = d => keep('S' + d.toFixed(2), () => { let s = base(); const r = Math.max(1, Math.round(3.4 * I.u * (1.4 - d))), e = 0.0009 + 0.016 * (1 - d) ** 2; for (let i = 0; i < 2; i++) s = guided(s, s, I.w, I.h, r, e); return s; });
  const dir = d => keep('T' + d.toFixed(2), () => flow(gauss(calm(d), I.w, I.h, 0.9 * I.u), I.w, I.h, 2.6 * I.u));
  // color contrast at half size, so a white mug on a pale table still gets its outline
  const hues = d => keep('H' + d.toFixed(2), () => { const n = I.n, a = new F32(n), b = new F32(n), w = I.w >> 1, h = I.h >> 1; for (let i = 0; i < n; i++) { const R = I.px[i * 4], G = I.px[i * 4 + 1], B = I.px[i * 4 + 2], L = 0.299 * R + 0.587 * G + 0.114 * B; a[i] = (B - L) * 0.564 / 255; b[i] = (R - L) * 0.713 / 255; } return [a, b].map(c => { const s = resize(gauss(c, I.w, I.h, 1.1), I.w, I.h, w, h), g = guided(s, s, w, h, Math.max(1, Math.round(2.4 * I.u)), 0.0004 + 0.003 * (1 - d) ** 2); return { g, t: flow(g, w, h, 1.4 * I.u), w, h }; }); });
  const line = (d, se, sm) => keep(`E${d.toFixed(2)}|${se.toFixed(2)}|${sm}`, () => { const a = lines(calm(d), dir(d), I.w, I.h, Math.max(0.55, se * I.u), 0.985, sm * I.u); const s = calm(d), a0 = a.slice(); for (const c of hues(d)) { const b = resize(lines(c.g, c.t, c.w, c.h, Math.max(0.55, se * I.u * 0.5), 1, sm * I.u * 0.5), c.w, c.h, I.w, I.h); for (let i = 0; i < a.length; i++) if ((b[i] -= 0.0012) > 0) a[i] = a[i] > 0 ? Math.sqrt(a[i] * a[i] + b[i] * b[i] * 4.4) : Math.max(a[i], b[i] * 2.1 + Math.min(0, a0[i] + 0.015 * s[i])); } return a; });
  // dark features against what is around them: eyes, brows, lips, strands of hair, stripes in fur. Soft photos get a lower bar, flat areas none
  const marks = (d, size) => keep(`M${d.toFixed(2)}|${size}`, () => { const { w, h, u, n } = I, c = gauss(calm(d), w, h, 0.9 * u), m = gauss(c, w, h, size * u), v = new F32(n); for (let i = 0; i < n; i++) v[i] = (m[i] - c[i]) ** 2; const q = gauss(v, w, h, 55 * u); for (let i = 0; i < n; i++) m[i] -= c[i]; return { m: along(m, dir(d), w, h, 4.5 * u), sd: q.map(Math.sqrt) }; });
  function along(f, t, w, h, sm) { const M = Math.ceil(sm * 2), o = new F32(f.length); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; let v = f[i], c = 1; for (let d = -1; d < 2; d += 2) { let px = x, py = y, dx = t.tx[i] * d, dy = t.ty[i] * d; for (let k = 1; k <= M; k++) { px += dx; py += dy; if (px < 0 || py < 0 || px > w - 1 || py > h - 1) break; const j = (py + 0.5 | 0) * w + (px + 0.5 | 0), g = Math.exp(-k * k / (2 * sm * sm)), a = t.tx[j] * dx + t.ty[j] * dy < 0 ? -1 : 1; v += g * f[j]; c += g; dx = t.tx[j] * a; dy = t.ty[j] * a; } } o[i] = v / c; } return o; }
  // how much darker a narrow feature is than both of its sides (closing minus image); a plain step from light to dark gives nothing
  function sweep(s, w, h, r, sg) { const go = (a, n, m, st, sn) => { const o = new F32(a.length), q = new Int32Array(n + 1); for (let l = 0; l < m; l++) { const b = l * sn; let hd = 0, tl = 0, nx = 0; for (let x = 0; x < n; x++) { while (nx <= x + r && nx < n) { const v = a[b + nx * st] * sg; while (tl > hd && a[b + q[tl - 1] * st] * sg <= v) tl--; q[tl++] = nx++; } while (q[hd] < x - r) hd++; o[b + x * st] = a[b + q[hd] * st]; } } return o; }; return go(go(s, w, h, 1, w), h, w, w, 1); }
  const slits = (d, size) => keep(`V${d.toFixed(2)}|${size}`, () => { const { w, h, u } = I, c = gauss(calm(d), w, h, 0.9 * u), r = Math.max(2, Math.round(size * u)), m = sweep(sweep(c, w, h, r, 1), w, h, r, -1); for (let i = 0; i < c.length; i++) m[i] -= c[i]; return m; });
  const near = (d, se, sm) => keep(`N${d.toFixed(2)}|${se.toFixed(2)}|${sm}`, () => { const e = line(d, se, sm), s = calm(d), { w, h, u, n } = I, r = new F32(n), v = new F32(n); for (let i = 0; i < n; i++) { r[i] = e[i] + 0.015 * s[i]; v[i] = Math.max(0, r[i]) ** 2; } return { r, sd: gauss(v, w, h, 55 * u).map(Math.sqrt) }; });
  // tiling textures, evened out so that a tone of 30% covers 30% of the paper
  const N = 1024; let tile = null;
  function tiles() {
    if (tile) return tile; let a = 7; const rnd = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const wrapBlur = (s, sx, sy) => { const go = (src, sg, dx, dy) => { const r = Math.ceil(sg * 2.6); if (!r) return src; const k = []; let q = 0; for (let i = -r; i <= r; i++) { const v = Math.exp(-i * i / (2 * sg * sg)); k.push(v); q += v; } const o = new F32(N * N); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let v = 0; for (let i = -r; i <= r; i++) v += k[i + r] * src[((y + dy * i) & (N - 1)) * N + ((x + dx * i) & (N - 1))]; o[y * N + x] = v / q; } return o; }; return go(go(s, sx, 1, 0), sy, 0, 1); };
    const even = s => { let lo = 1e9, hi = -1e9; for (const v of s) { if (v < lo) lo = v; if (v > hi) hi = v; } const B = 8192, c = new F32(B + 1), g = (B - 1) / (hi - lo); for (const v of s) c[((v - lo) * g | 0) + 1]++; for (let i = 0; i < B; i++) c[i + 1] += c[i]; for (let i = 0; i < s.length; i++) s[i] = c[(s[i] - lo) * g | 0] / s.length; return s; };
    const white = () => { const o = new F32(N * N); for (let i = 0; i < o.length; i++) o[i] = rnd() - 0.5; return o; }, mixT = (p, q, m) => { let vp = 0, vq = 0; for (let i = 0; i < p.length; i++) { vp += p[i] * p[i]; vq += q[i] * q[i]; } vp = 1 / Math.sqrt(vp); vq = m / Math.sqrt(vq); for (let i = 0; i < p.length; i++) p[i] = p[i] * vp + q[i] * vq; return p; };
    tile = { grain: even(mixT(wrapBlur(white(), 0.75, 0.75), wrapBlur(white(), 2.4, 2.4), 0.5)), streak: even(mixT(mixT(wrapBlur(white(), 34, 0.75), wrapBlur(white(), 60, 2.6), 0.55), wrapBlur(white(), 1.2, 0.8), 0.32)), soft: even(wrapBlur(white(), 9, 9)) }; return tile;
  }
  const tex = (t, x, y) => { const fx = Math.floor(x), fy = Math.floor(y), p = x - fx, q = y - fy, i = fx & (N - 1), j = (fy & (N - 1)) * N, i1 = (i + 1) & (N - 1), j1 = ((fy + 1) & (N - 1)) * N; return (t[j + i] * (1 - p) + t[j + i1] * p) * (1 - q) + (t[j1 + i] * (1 - p) + t[j1 + i1] * p) * q; };

  // the drawing as plain shapes (above zero = ink) for the styles made of pure lines or flat areas
  function shapes(style, p) {
    const { w, h, u, n } = I, key = `F${style}|${p.detail}|${p.thick}|${p.dark}|${p.contrast}|${p.specks}|${p.levels}`; if (memo.shape && memo.shape.key === key) return memo.shape.f; let out; const min = p.specks * p.specks * 260 * u * u;
    if (style === 'ink') { // strokes where an edge stands out from its surroundings, solid ink in features and deep shadow
      const e = near(p.detail, 0.55 + p.thick * 1.5, 4.2), t = marks(p.detail, 11), s = calm(p.detail), f = new F32(n), k = 1.75 - 0.9 * p.dark - 0.25 * p.contrast, bl = 0.02 + 0.2 * p.dark, lo = 0.0085 - 0.005 * p.detail;
      for (let i = 0; i < n; i++) f[i] = Math.max((e.r[i] - clamp(k * e.sd[i], lo, 0.0165)) * 40, (t.m[i] - clamp(k * t.sd[i], 0.028, 0.1)) * 18, (bl - s[i]) * 90);
      out = [specks(f, w, h, min + 26 * u * u, 1, 0.1 - 0.05 * p.detail)]; specks(f, w, h, min * 0.5 + 6 * u * u, -1);
    } else if (style === 'crosshatch') {
      const e = line(p.detail, 0.55 + p.thick * 1.5, 4.2), thr = Math.max(0.0035, 0.0125 - 0.0085 * p.dark - 0.002 * p.contrast), f = new F32(n), s = calm(p.detail); for (let i = 0; i < n; i++) f[i] = Math.max((e[i] - thr) * 40, (-1 - s[i]) * 30); out = [specks(f, w, h, min + 8 * u * u, 1, (0.012 - 0.007 * p.detail) * 40)];
    } else if (style === 'coloring') {
      const r = keep('R' + p.detail.toFixed(2), () => regions(p.detail > 0.4 ? 0.4 + (p.detail - 0.4) * 0.55 : p.detail)), half = (0.7 + p.thick * 2.6) * u, e = near(clamp(p.detail + 0.15, 0, 1), 0.8 + p.thick * 0.9, 4.6), kl = 1.7 - 0.7 * p.detail - 0.5 * p.dark, f = new F32(n), g = new F32(n); const rim = half + 4.2 * u, veto = new Uint8Array(n); for (let i = 0; i < n; i++) { g[i] = Math.min((e.r[i] - clamp(kl * e.sd[i], 0.0095 - 0.004 * p.detail, 0.02)) * 160, half + 0.5); veto[i] = r.d[i] / r.k < rim ? 1 : 0; } specks(g, w, h, min * 0.9 + (95 - 65 * p.detail) * u * u, 1, 1.2, veto, (100 - 70 * p.detail) * u * u); for (let i = 0; i < n; i++) if (g[i] > 0) g[i] = Math.max(g[i], 1.1);
      // eyes, brows, lips and other small dark features: thin ones become a stroke, wider ones an outline to color in
      const fine = clamp(p.detail + 0.15, 0, 1), t = marks(fine, 11), t2 = marks(fine, 26), v1 = slits(fine, 14), v2 = slits(fine, 36), b = new F32(n), k = 1.5 - 0.8 * p.detail - 0.4 * p.dark; for (let i = 0; i < n; i++) b[i] = Math.max(Math.min(t.m[i] - clamp(k * t.sd[i], 0.028, 0.11), v1[i] - 0.05), Math.min(t2.m[i] - clamp((k + 0.3) * t2.sd[i], 0.09, 0.24), v2[i] - 0.16)) * 18;
      const b1 = new F32(n); for (let i = 0; i < n; i++) b1[i] = Math.min(t.m[i] - clamp((k + 0.2) * t.sd[i], 0.032, 0.12), v1[i] - 0.06) * 18; specks(b1, w, h, min + (90 - 60 * p.detail) * u * u, 1, 0.5, veto, (150 - 130 * p.detail) * u * u, 0.62);
      for (let i = 0; i < n; i++) { const q = r.d[i] / r.k; if (q < half + 2.6 * u && b[i] > 0) b[i] = -1; veto[i] = q < half + 8 * u ? 1 : 0; } specks(b, w, h, min + (90 - 60 * p.detail) * u * u, 1, 0.5, veto, (150 - 130 * p.detail) * u * u, 0.36); for (let i = 0; i < n; i++) b[i] = Math.max(b[i], b1[i]); const deep = dist(b.map(v => (v > 0 ? 0 : 1)), w, h), wideMarks = whole(b, w, h, deep, Math.max(8 * u, half * 1.7)); for (let i = 0; i < n; i++) if (b[i] > 0) g[i] = Math.max(g[i], wideMarks[i] ? Math.min(b[i] * 3, 2 * half + 0.4 * u - deep[i]) : b[i] * 3);
      const fr = 1.6 * u + half * 0.6; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; f[i] = Math.max(half - r.d[i] / r.k + 0.35 / r.k, g[i], fr - Math.min(x + 0.5, y + 0.5, w - x - 0.5, h - y - 0.5)); } out = [specks(specks(f, w, h, min + 40 * u * u), w, h, (12 + min * 0.3) * u * u, -1)];
    } else { // stencil: flat layers from light to dark
      const s = gauss(calm(p.detail * 0.7), w, h, (3.6 - p.detail * 2.2) * u), hist = new Float64Array(512); for (let i = 0; i < n; i++) hist[clamp(s[i], 0, 1) * 511 | 0]++; let c = 0; const cum = hist.map(v => (c += v) / n), L = p.levels; out = []; for (let k = 0; k < L; k++) { const share = (L === 1 ? 0.45 : [0, 0, 0.62, 0.7, 0.76][L] - k * [0, 0, 0.32, 0.25, 0.2][L]) * (0.55 + 0.9 * p.dark); let q = 0; while (q < 511 && cum[q] < share) q++; const even = (k + 0.5) / L, t = (q / 511) * 0.62 + (1 - even) * (0.55 + 0.9 * p.dark) * 0.38, f = new F32(n); for (let i = 0; i < n; i++) f[i] = (t - s[i]) * 6; specks(f, w, h, min * 2 + 60 * u * u); specks(f, w, h, min * 2 + 60 * u * u, -1); out.push(f); }
    }
    memo.shape = { key, f: out }; return out;
  }

  // rows of a field at the output size (cubic B-spline, so enlarged lines stay round)
  function up(f, W, H) {
    const { w, h } = I, ix = new Int32Array(W), wx = new F32(W * 4), cub = t => { const a = 1 - t; return [a * a * a / 6, (3 * t * t * t - 6 * t * t + 4) / 6, (3 * a * a * a - 6 * a * a + 4) / 6, t * t * t / 6]; };
    for (let x = 0; x < W; x++) { const s = (x + 0.5) * w / W - 0.5, i = Math.floor(s); ix[x] = i; wx.set(cub(s - i), x * 4); } const cache = new Map();
    const row = j => { j = clamp(j, 0, h - 1); let r = cache.get(j); if (r) return r; r = new F32(W); const b = j * w; for (let x = 0; x < W; x++) { const i = ix[x]; r[x] = f[b + clamp(i - 1, 0, w - 1)] * wx[x * 4] + f[b + clamp(i, 0, w - 1)] * wx[x * 4 + 1] + f[b + clamp(i + 1, 0, w - 1)] * wx[x * 4 + 2] + f[b + clamp(i + 2, 0, w - 1)] * wx[x * 4 + 3]; } if (cache.size > 7) cache.delete(cache.keys().next().value); cache.set(j, r); return r; };
    return (y, o) => { const s = (y + 0.5) * h / H - 0.5, j = Math.floor(s), c = cub(s - j), a = row(j - 1), b = row(j), d = row(j + 1), e = row(j + 2); for (let x = 0; x < W; x++) o[x] = a[x] * c[0] + b[x] * c[1] + d[x] * c[2] + e[x] * c[3]; return o; };
  }

  // ---- styles. Each returns a painter for one output row: cover[x] = how much pigment, tint = its color per pixel (colored pencil only)
  function painter(style, p, W, H) {
    const { n, w, h, u } = I, U = Math.max(W, H) / 1000, T = tiles(), con = 0.6 + p.contrast * 1.3, tone = v => { const x = clamp(1 - v, 0, 1); return clamp(((x - 0.5) * con + 0.5) * (0.55 + 0.9 * p.dark), 0, 1); }, B = () => new F32(W), g = p.grain;
    if (style === 'ink' || style === 'coloring' || style === 'stencil' || style === 'crosshatch') {
      const fs = shapes(style, p), ups = fs.map(f => up(f, W, H)), A = fs.map(B), Z = fs.map(B), edge = (k, x) => { const a = A[k][x], d = Math.hypot(A[k][x + 1 < W ? x + 1 : x - 1] - a, Z[k][x] - a); return clamp(0.5 + a / (d > flat ? d : flat), 0, 1); }, flat = (style === 'coloring' ? 0.55 : style === 'stencil' ? 0.01 : 0.12) * w / W; let ts, tr, last = -2;
      if (style === 'crosshatch') { ts = up(calm(p.detail * 0.85), W, H); tr = B(); }
      const ang = [0.8, -0.72, 0.1, 1.45, 0.42].map(a => [Math.cos(a), Math.sin(a)]), gap = (8.6 - 2.6 * p.detail) * (0.8 + p.thick * 0.5) * U, half = (0.35 + p.thick * 1.05) * U;
      return (y, cover) => { ups.forEach((f, k) => { if (last === y - 1) { const t = A[k]; A[k] = Z[k]; Z[k] = t; } else f(y, A[k]); f(Math.min(H - 1, y + 1), Z[k]); }); last = y; if (ts) ts(y, tr);
        for (let x = 0; x < W; x++) { if (style === 'stencil') { let c = 0; for (let k = 0; k < fs.length; k++) c = c * (1 - edge(k, x)) + edge(k, x) * (k + 1) / fs.length; cover[x] = c; continue; } let c = edge(0, x);
          if (ts) { const t = tone(tr[x]), wob = tex(T.soft, x / U * 0.55, y / U * 0.55) - 0.5, br = tex(T.soft, x / U * 1.7 + 300, y / U * 1.7 + 90); for (let k = 0; k < 5; k++) { const lo = 0.2 + k * 0.155, a = (t - lo) * 5; if (a <= 0) continue; const q = (x * ang[k][0] + y * ang[k][1]) / gap + wob * 0.55 + k * 0.37, dd = Math.abs(q - Math.floor(q) - 0.5) * gap, hw = half * Math.min(1, a) * (0.78 + 0.4 * br); c = Math.max(c, clamp(hw - dd + 0.5, 0, 1) * Math.min(1, hw * 2.2)); } }
          cover[x] = c; } };
    }
    const d = p.detail, S = calm(d), fw = clamp((U - 0.9) / 2.2, 0, 1), fine = (X, Y) => (fw ? (tex(T.grain, X * 3.7 + 51, Y * 3.7 + 17) - 0.5) * fw : 0); // extra tooth that only shows in large pictures
    if (style === 'pencil' || style === 'graphite') {
      const wide = keep('B' + d.toFixed(2), () => box3(S, w, h, 11 * u)), sh = new F32(n); for (let i = 0; i < n; i++) sh[i] = clamp(1 - S[i] / (wide[i] + 0.03), 0, 1); const e = line(d, 0.65 + p.thick * 1.4, 3.6), fS = up(S, W, H), fD = up(sh, W, H), fE = up(e, W, H), a = B(), b = B(), c = B(), gain = (18 + 34 * p.dark) * (style === 'pencil' ? 1.25 : 0.8), thr = 0.004;
      if (style === 'pencil') return (y, cover) => { fS(y, a); fD(y, b); fE(y, c); for (let x = 0; x < W; x++) {
        const X = x / U, Y = y / U, t = tone(a[x]), local = b[x] * 1.5, fi = fine(X, Y), s1 = tex(T.streak, (X * 0.71 - Y * 0.7) * 1.25, (X * 0.7 + Y * 0.71) * 1.25) + fi * 0.5, s2 = tex(T.streak, (X * 0.9 - Y * 0.43) * 1.3 + 400, (X * 0.43 + Y * 0.9) * 1.3 + 77) + fi * 0.5, gr = tex(T.grain, X * 1.1, Y * 1.1) * (1 - fw * 0.4) + (fi + 0.5 * fw) * 0.4, wt = 0.16 + g * 0.2;
        const m = clamp(t * 0.88 + local * 0.55 - 0.17, 0, 1), k1 = ss(s1 - wt, s1 + wt, m * 1.08) * (0.3 + 0.36 * m), k2 = ss(s2 - wt, s2 + wt, (t - 0.42) * 1.5) * 0.46, ln = clamp((c[x] - thr) * gain, 0, 1), lk = ln * (1 - (0.18 + 0.4 * g) * (1 - ln * 0.55) * gr) * 0.93, tooth = 1 - 0.34 * g * gr; cover[x] = 1 - (1 - lk) * (1 - k1 * tooth) * (1 - k2 * tooth); } };
      return (y, cover) => { fS(y, a); fD(y, b); fE(y, c); for (let x = 0; x < W; x++) { const X = x / U, Y = y / U, t = tone(a[x]), fi = fine(X, Y), gr = tex(T.grain, X * 1.25, Y * 1.25) * (1 - fw * 0.45) + (fi + 0.5 * fw) * 0.6, st = tex(T.streak, (X * 0.8 - Y * 0.6) * 0.9, (X * 0.6 + Y * 0.8) * 0.9), m = clamp(Math.pow(t, 1.25) * 0.9 + b[x] * 0.5, 0, 1), ln = clamp((c[x] - thr) * gain, 0, 1) * 0.6, body = m * (1 - g * 0.55 * (gr - 0.25) * (1 - m * 0.75)) * (0.92 + 0.16 * (st - 0.5)); cover[x] = clamp(1 - (1 - body * 0.9) * (1 - ln), 0, 1); } };
    }
    if (style === 'charcoal') {
      const sm = keep('C' + d.toFixed(2), () => gauss(S, w, h, 5 * u)), e = line(d * 0.85, 1.5 + p.thick * 2.3, 6), fS = up(S, W, H), fM = up(sm, W, H), fE = up(e, W, H), a = B(), b = B(), c = B(); return (y, cover) => { fS(y, a); fM(y, b); fE(y, c); for (let x = 0; x < W; x++) {
        const X = x / U, Y = y / U, t = tone(a[x]), r = tone(b[x]), n1 = tex(T.grain, X * 0.62, Y * 0.62), n2 = tex(T.streak, (X * 0.86 - Y * 0.5) * 0.62, (X * 0.5 + Y * 0.86) * 0.62), nz = n1 * 0.62 + n2 * 0.38 + fine(X, Y) * 0.62, wt = 0.2 + (1 - g) * 0.4, m = ss(0.12, 0.95, t), k = ss(nz - wt, nz + wt, m * 1.15) * (0.35 + 0.65 * m), smud = r * r * 0.42, ln = clamp((c[x] - 0.007) * (16 + 30 * p.dark), 0, 1), lk = ln * ss(n1 * 0.75 - 0.35, n1 * 0.75 + 0.3, ln) * 0.95; cover[x] = 1 - (1 - k * 0.95) * (1 - lk) * (1 - smud); } };
    }
    // colored pencil: the photo's own colors in strokes, darker strokes on top
    const rgb = keep('Q' + d.toFixed(2), () => [0, 1, 2].map(c => { const a = new F32(n); for (let i = 0; i < n; i++) a[i] = I.px[i * 4 + c] / 255; return guided(a, S, w, h, Math.max(1, Math.round(4 * u)), 0.002); })), e = line(d, 0.65 + p.thick * 1.4, 3.6), fC = rgb.map(f => up(f, W, H)), fS = up(S, W, H), fE = up(e, W, H), q = [B(), B(), B()], a = B(), c = B();
    return (y, cover, tint) => { fC.forEach((f, k) => f(y, q[k])); fS(y, a); fE(y, c); for (let x = 0; x < W; x++) {
      const X = x / U, Y = y / U, t = tone(a[x]), fi = fine(X, Y) * 0.5, s1 = tex(T.streak, (X * 0.74 - Y * 0.67) * 1.15, (X * 0.67 + Y * 0.74) * 1.15) + fi, s2 = tex(T.streak, (X * 0.93 - Y * 0.36) * 1.2 + 210, (X * 0.36 + Y * 0.93) * 1.2 + 33) + fi, gr = tex(T.grain, X * 1.1, Y * 1.1), wt = 0.24, L = 0.299 * q[0][x] + 0.587 * q[1][x] + 0.114 * q[2][x], mx = Math.max(q[0][x], q[1][x], q[2][x]), sat = mx - Math.min(q[0][x], q[1][x], q[2][x]);
      const m = clamp(0.29 + t * 0.75 + sat * 0.9, 0, 1), k1 = ss(s1 - wt, s1 + wt, m * 1.12) * (0.66 + 0.24 * m), k2 = ss(s2 - wt, s2 + wt, (t - 0.3) * 1.45), ln = clamp((c[x] - 0.004) * (16 + 30 * p.dark), 0, 1) * (1 - 0.35 * g * gr), k = clamp(1 - (1 - k1 * (1 - 0.3 * g * gr)) * (1 - ln * 0.85), 0, 1), deep = 1 - 0.38 * k2 * (0.4 + p.contrast) - 0.62 * ln; cover[x] = k;
      for (let j = 0; j < 3; j++) tint[x * 3 + j] = clamp((L + (q[j][x] - L) * (1.25 + p.contrast * 0.5)) * deep * 1.06, 0, 1); } };
  }

  async function render(m) {
    if (stop >= m.id) return; const { style, p, W, H } = m, key = m.id, hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), paper = hex(p.paper), ink = hex(p.ink), U = Math.max(W, H) / 1000, T = tiles(), row = painter(style, p, W, H), out = new Uint8ClampedArray(W * H * 4), clear = m.clear ? new Uint8ClampedArray(W * H * 4) : null, cover = new F32(W), tint = style === 'color' ? new F32(W * 3) : null, tooth = p.tooth * 0.085, big = m.clear, steps = style === 'color' ? 24 : 51; // fewer in-between tones keep the full-size PNG files small, the grain hides the steps
    let t0 = Date.now();
    for (let y = 0; y < H; y++) {
      row(y, cover, tint); let o = y * W * 4;
      for (let x = 0; x < W; x++, o += 4) { const c = big ? Math.round(cover[x] * steps) / steps : cover[x], pn0 = tooth ? 1 - tooth * (tex(T.grain, x / U * 0.8, y / U * 0.8) * 0.7 + tex(T.soft, x / U * 1.4, y / U * 1.4) * 0.3) : 1, pn = big ? Math.round(pn0 * 160) / 160 : pn0; for (let j = 0; j < 3; j++) { const i = tint ? (big ? Math.round(tint[x * 3 + j] * 51) * 5 : tint[x * 3 + j] * 255) : ink[j]; out[o + j] = paper[j] * pn * (1 - c) + i * c + 0.5; if (clear) clear[o + j] = c ? i : 0; } out[o + 3] = 255; if (clear) clear[o + 3] = c * 255 + 0.5; }
      if ((y & 31) === 31 && Date.now() - t0 > 60) { post({ type: 'progress', id: key, v: y / H }); await new Promise(r => setTimeout(r)); if (stop >= key) return; t0 = Date.now(); }
    }
    const res = { type: 'done', id: key, W, H, px: out.buffer }, move = [out.buffer]; if (clear) { res.clear = clear.buffer; move.push(clear.buffer); }
    if (m.shapes) { res.shapes = shapes(style, p).map(f => { const o = new F32(f.length); for (let i = 0; i < o.length; i++) o[i] = clamp(f[i], -1, 1) + 1; return o.buffer; }); res.w = I.w; res.h = I.h; move.push(...res.shapes); } post(res, move);
  }

  return async m => { try {
    if (m.type === 'image') { memo = {}; I = { px: level(new Uint8ClampedArray(m.buf), m.w * m.h), w: m.w, h: m.h, n: m.w * m.h, u: Math.max(m.w, m.h) / 1000 }; } else if (m.type === 'cancel') stop = Math.max(stop, m.id); else if (m.type === 'render') { const ks = Object.keys(memo); if (ks.length > 26) for (const k of ks.slice(1, 14)) delete memo[k]; await render(m); }
  } catch (e) { post({ type: 'error', id: m.id, message: String(e && e.message) }); } };
}

export function makeSketcher({ forceMain = false } = {}) {
  let send = null, worker = null, seq = 0, image = null; const wait = new Map();
  const receive = m => { const w = wait.get(m.id); if (!w) return; if (m.type === 'progress') { w.progress(m.v); return; } wait.delete(m.id); if (m.type === 'done') w.res(m); else w.rej(new Error(m.message)); };
  const onPage = () => { worker = null; const run = sketchEngine(m => receive(m)); let q = Promise.resolve(); send = m => { if (m.type === 'cancel') run(m); else q = q.then(() => new Promise(r => setTimeout(r))).then(() => run(m)); }; };
  if (forceMain) onPage(); else try {
    const url = URL.createObjectURL(new Blob([`const run=(${sketchEngine.toString()})((m,t)=>self.postMessage(m,t||[]));let q=Promise.resolve();self.onmessage=e=>{if(e.data.type==='cancel')run(e.data);else q=q.then(()=>run(e.data));};`], { type: 'text/javascript' })); worker = new Worker(url); setTimeout(() => URL.revokeObjectURL(url), 10000);
    worker.onmessage = e => receive(e.data); worker.onerror = e => { e.preventDefault(); worker.terminate(); onPage(); if (image) send(image()); for (const [, w] of wait) send(w.m); }; send = m => worker.postMessage(m);
  } catch (e) { onPage(); }
  const ask = (m, progress = () => {}) => new Promise((res, rej) => { m.id = ++seq; wait.set(m.id, { res, rej, progress, m }); send(m); });
  return {
    image({ data, width: w, height: h }) { const copy = data.slice(); image = () => ({ type: 'image', buf: copy.slice().buffer, w, h }); send(image()); },
    render: (m, progress) => ask({ type: 'render', ...m }, progress),
    stopAll() { for (const [id, w] of wait) { send({ type: 'cancel', id }); w.rej(Object.assign(new Error('stopped'), { stopped: true })); } wait.clear(); },
  };
}
