// Photo of a paper signature -> clean ink outlines. Runs on the device: flatten the paper shade, find the ink, trace its edge.
import { canvasOf } from './lib.js';

// Paper brightness is estimated per block (brightest tenth), smoothed, and divided out, so shadows and grey paper disappear.
export function inkField(canvas) {
  const w = canvas.width, h = canvas.height, px = canvas.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, w, h).data, n = w * h;
  const v = new Float32Array(n); for (let i = 0; i < n; i++) v[i] = Math.min(px[i * 4], px[i * 4 + 1], px[i * 4 + 2]); // colored ink is dark in at least one channel
  const B = Math.max(12, Math.round(Math.max(w, h) / 48)), bw = Math.ceil(w / B), bh = Math.ceil(h / B); let bg = new Float32Array(bw * bh);
  for (let by = 0; by < bh; by++) for (let bx = 0; bx < bw; bx++) {
    const hist = new Uint32Array(256); let c = 0;
    for (let y = by * B; y < Math.min(h, by * B + B); y += 2) for (let x = bx * B; x < Math.min(w, bx * B + B); x += 2) { hist[v[y * w + x] | 0]++; c++; }
    let k = 255, a = 0; while (k > 0 && (a += hist[k]) < c * 0.1) k--; bg[by * bw + bx] = Math.max(24, k);
  }
  for (const grow of [1, 0, 0]) { // one grow step bridges blocks full of ink, then two smoothing steps
    const o = new Float32Array(bg.length);
    for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) { let s = 0, c = 0, m = 0; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const X = x + i, Y = y + j; if (X < 0 || Y < 0 || X >= bw || Y >= bh) continue; const q = bg[Y * bw + X]; s += q; c++; if (q > m) m = q; } o[y * bw + x] = grow ? m : s / c; }
    bg = o;
  }
  const d = new Float32Array(n);
  for (let y = 0; y < h; y++) {
    const fy = Math.min(bh - 1, Math.max(0, (y + 0.5) / B - 0.5)), y0 = fy | 0, y1 = Math.min(bh - 1, y0 + 1), ty = fy - y0;
    for (let x = 0; x < w; x++) {
      const fx = Math.min(bw - 1, Math.max(0, (x + 0.5) / B - 0.5)), x0 = fx | 0, x1 = Math.min(bw - 1, x0 + 1), tx = fx - x0;
      const b = (bg[y0 * bw + x0] * (1 - tx) + bg[y0 * bw + x1] * tx) * (1 - ty) + (bg[y1 * bw + x0] * (1 - tx) + bg[y1 * bw + x1] * tx) * ty;
      d[y * w + x] = Math.max(0, 1 - v[y * w + x] / b);
    }
  }
  // light blur against camera noise
  const o = new Float32Array(n), t = new Float32Array(n);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; t[i] = (d[x ? i - 1 : i] + 2 * d[i] + d[x < w - 1 ? i + 1 : i]) / 4; }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; o[i] = (t[y ? i - w : i] + 2 * t[i] + t[y < h - 1 ? i + w : i]) / 4; }
  // automatic level (Otsu on the part above paper noise)
  const hist = new Float64Array(100); for (let i = 0; i < n; i++) if (o[i] > 0.06) hist[Math.min(99, o[i] * 100 | 0)]++;
  let tot = 0, sum = 0; hist.forEach((c, i) => { tot += c; sum += c * i; });
  let wb = 0, sb = 0, best = -1, lvl = 30; hist.forEach((c, i) => { wb += c; sb += c * i; const wf = tot - wb; if (!wb || !wf) return; const q = wb * wf * (sb / wb - (sum - sb) / wf) ** 2; if (q > best) { best = q; lvl = i; } });
  return { d: o, w, h, auto: Math.min(0.55, Math.max(0.14, lvl / 100)), px };
}
// average color of the strongest ink
export function inkColor({ d, px }) {
  let m = 0; for (let i = 0; i < d.length; i++) if (d[i] > m) m = d[i];
  let r = 0, g = 0, b = 0, c = 0; for (let i = 0; i < d.length; i++) if (d[i] > m * 0.75) { r += px[i * 4]; g += px[i * 4 + 1]; b += px[i * 4 + 2]; c++; }
  return c ? '#' + [r, g, b].map(x => Math.round(x / c).toString(16).padStart(2, '0')).join('') : '#1b2342';
}

// Outlines of everything above `level`, with sub-pixel edges. Ink is always on the same side, so holes stay open with a plain fill.
export function traceField({ d, w, h }, level, { speck = 30, dropEdge = true } = {}) {
  const W = w + 2, at = (x, y) => (x < 1 || y < 1 || x > w || y > h ? 0 : d[(y - 1) * w + x - 1]);
  // crossing points sit on grid edges: horizontal edge (x,y)-(x+1,y) id = 2*(y*W+x), vertical edge (x,y)-(x,y+1) id = 2*(y*W+x)+1
  const next = new Map(), edge = new Set();
  for (let y = 0; y <= h; y++) {
    let a = at(0, y), c = at(0, y + 1);
    for (let x = 0; x <= w; x++) {
      const b = at(x + 1, y), e = at(x + 1, y + 1), k = (a >= level ? 8 : 0) | (b >= level ? 4 : 0) | (e >= level ? 2 : 0) | (c >= level ? 1 : 0);
      if (k && k !== 15) {
        const i = y * W + x, T = 2 * i, L = 2 * i + 1, Bt = 2 * (i + W), R = 2 * (i + 1) + 1, mid = (a + b + c + e) / 4 >= level, s = (p, q) => next.set(p, q);
        switch (k) { // walk with ink on the right
          case 1: s(Bt, L); break; case 2: s(R, Bt); break; case 3: s(R, L); break; case 4: s(T, R); break; case 6: s(T, Bt); break; case 7: s(T, L); break;
          case 8: s(L, T); break; case 9: s(Bt, T); break; case 11: s(R, T); break; case 12: s(L, R); break; case 13: s(Bt, R); break; case 14: s(L, Bt); break;
          case 5: if (mid) { s(T, L); s(Bt, R); } else { s(T, R); s(Bt, L); } break;
          case 10: if (mid) { s(L, Bt); s(R, T); } else { s(L, T); s(R, Bt); } break;
        }
        if (x === 0 || y === 0 || x === w || y === h) edge.add(T).add(L).add(Bt).add(R);
      }
      a = b; c = e;
    }
  }
  const pos = id => { const i = id >> 1, x = i % W, y = (i / W) | 0, v0 = at(x, y), v1 = id & 1 ? at(x, y + 1) : at(x + 1, y), t = (level - v0) / (v1 - v0 || 1); return id & 1 ? [x - 0.5, y - 0.5 + t] : [x - 0.5 + t, y - 0.5]; };
  const cmds = []; let shapes = 0;
  while (next.size) {
    const start = next.keys().next().value, loop = []; let id = start, touches = false;
    do { const q = next.get(id); next.delete(id); loop.push(pos(id)); if (edge.has(id)) touches = true; id = q; } while (id !== undefined && id !== start);
    if (loop.length < 6 || (touches && dropEdge)) continue;
    let area = 0; for (let i = 0, j = loop.length - 1; i < loop.length; j = i++) area += (loop[j][0] - loop[i][0]) * (loop[j][1] + loop[i][1]);
    if (Math.abs(area) / 2 < speck) continue;
    cmds.push(...smoothLoop(loop)); shapes++;
  }
  return { cmds, shapes };
}
function rdp(pts, eps) {
  const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1; const st = [[0, pts.length - 1]];
  while (st.length) { const [a, b] = st.pop(), [ax, ay] = pts[a], dx = pts[b][0] - ax, dy = pts[b][1] - ay, l = Math.hypot(dx, dy); let m = eps, k = -1; for (let i = a + 1; i < b; i++) { const q = l ? Math.abs((pts[i][0] - ax) * dy - (pts[i][1] - ay) * dx) / l : Math.hypot(pts[i][0] - ax, pts[i][1] - ay); if (q > m) { m = q; k = i; } } if (k > 0) { keep[k] = 1; st.push([a, k], [k, b]); } }
  return pts.filter((_, i) => keep[i]);
}
function smoothLoop(loop) {
  // rotate so the loop starts at its farthest pair, simplify both halves, then draw curves through the points and keep real corners
  let far = 0, m = 0; loop.forEach((p, i) => { const q = Math.hypot(p[0] - loop[0][0], p[1] - loop[0][1]); if (q > m) { m = q; far = i; } });
  const a = rdp(loop.slice(0, far + 1), 0.45), b = rdp([...loop.slice(far), loop[0]], 0.45), p = [...a.slice(0, -1), ...b.slice(0, -1)], n = p.length;
  if (n < 3) return [];
  const corner = p.map((q, i) => { const o = p[(i + n - 1) % n], e = p[(i + 1) % n], v = (q[0] - o[0]) * (e[0] - q[0]) + (q[1] - o[1]) * (e[1] - q[1]), l = Math.hypot(q[0] - o[0], q[1] - o[1]) * Math.hypot(e[0] - q[0], e[1] - q[1]); return v / (l || 1) < 0.25; });
  const out = [['M', ...p[0]]];
  for (let i = 0; i < n; i++) {
    const p0 = p[(i + n - 1) % n], p1 = p[i], p2 = p[(i + 1) % n], p3 = p[(i + 2) % n], len = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
    const h = (q, r, s, c) => { if (c) return [0, 0]; const dx = (r[0] - s[0]), dy = (r[1] - s[1]), l = Math.hypot(dx, dy) || 1, k = len / 3 / l; return [dx * k, dy * k]; };
    const t1 = h(p1, p2, p0, corner[i]), t2 = h(p2, p3, p1, corner[(i + 1) % n]);
    out.push(['C', p1[0] + t1[0], p1[1] + t1[1], p2[0] - t2[0], p2[1] - t2[1], p2[0], p2[1]]);
  }
  out.push(['Z']); return out;
}

// rotate by quarter turns plus a fine angle, then crop (fractions of the turned picture), at most `max` pixels on the long side
export function turned(src, quarter, fine) {
  const a = (quarter * 90 + fine) * Math.PI / 180, q = quarter % 2, w = q ? src.height : src.width, h = q ? src.width : src.height, c = canvasOf(w, h), g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.translate(w / 2, h / 2); g.rotate(a); g.imageSmoothingQuality = 'high'; const k = 1 + Math.abs(Math.sin(fine * Math.PI / 180)) * 0.6; g.scale(k, k); g.drawImage(src, -src.width / 2, -src.height / 2);
  return c;
}
export function cropped(src, r, max = 1700) {
  const w = Math.max(8, r.w * src.width), h = Math.max(8, r.h * src.height), k = Math.min(1, max / Math.max(w, h)), up = Math.max(w, h) * k < 700 ? 700 / (Math.max(w, h) * k) : 1, c = canvasOf(w * k * up, h * k * up), g = c.getContext('2d');
  g.imageSmoothingQuality = 'high'; g.drawImage(src, r.x * src.width, r.y * src.height, w, h, 0, 0, c.width, c.height); return c;
}
