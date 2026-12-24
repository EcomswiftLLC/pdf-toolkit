// Collage layouts. A grid is a tree: 1 is a photo, { d, w, k } splits a box into columns ('c') or rows ('r') with weights w.
import { canvasOf } from './lib.js';
import { rng, line, cmdBounds, trace } from './collage-maker-shared.js';

const N = (d, k, w) => { const keep = k.map((x, i) => [x, w ? w[i] : 1]).filter(x => x[0]); if (keep.length === 1) return keep[0][0]; return { d, k: keep.map(x => x[0]), w: keep.map(x => x[1]) }; };
const run = (d, n) => (n < 1 ? null : n === 1 ? 1 : N(d, Array(n).fill(1)));
const spread = (n, r) => Array.from({ length: r }, (_, i) => Math.floor(n / r) + (i < n % r ? 1 : 0));
// lines of photos: parts [2,3,2] stacked along d
const lines = (d, parts, w) => N(d, parts.map(p => run(d === 'r' ? 'c' : 'r', p)), w);
const block = (n, a, flip) => { const r = Math.max(1, Math.min(n, Math.round(Math.sqrt(n / Math.max(0.2, a))))), p = spread(n, r); return lines('r', flip ? p.reverse() : p); };
const blockC = (n, a) => { const c = Math.max(1, Math.min(n, Math.round(Math.sqrt(n * a)))); return lines('c', spread(n, c)); };
const cycle = (n, pat) => { const out = []; let left = n, i = 0; while (left > 0) { const p = Math.min(left, pat[i++ % pat.length]); out.push(p); left -= p; } return out; };
const wts = (parts, e = 0.75) => parts.map(p => 1 / Math.pow(p, e));
const tri = n => { const out = []; let k = 1, left = n; while (left > 0) { const p = Math.min(k++, left); out.push(p); left -= p; } if (out.length > 1 && out[out.length - 1] < out[out.length - 2]) { const x = out.pop(); let i = out.length - 1; for (let j = 0; j < x; j++) { out[i]++; i = i > 0 ? i - 1 : out.length - 1; } } return out; };
const hero = (d, first, n, big) => { const rest = n - 1, other = d === 'r' ? 'c' : 'r', rows = rest > 5 ? 2 : 1, side = rows === 1 ? run(other, rest) : lines(d, spread(rest, rows)); return first ? N(d, [1, side], [big, 1]) : N(d, [side, 1], [1, big]); };
const duo = (d, first, n) => { if (n < 4) return null; const o = d === 'r' ? 'c' : 'r', two = run(o, 2), rest = n - 2, side = rest > 6 ? lines(d, spread(rest, 2)) : run(o, rest); return first ? N(d, [two, side], [1.5, 1]) : N(d, [side, two], [1, 1.5]); };
const corner = (n, top, left) => { if (n < 4) return null; const rest = n - 1, a = Math.max(1, Math.floor(rest / 2)), b = rest - a, st = run('r', a), row = run('c', b); const main = left ? N('c', [1, st], [2.1, 1]) : N('c', [st, 1], [1, 2.1]); return top ? N('r', [main, row], [2.1, 1]) : N('r', [row, main], [1, 2.1]); };
const spiral = (n, rev) => { const go = (m, i) => { if (m === 1) return 1; const d = i % 2 ? 'r' : 'c', front = (i % 4 < 2) !== rev, sub = i > 5 ? run(d === 'c' ? 'r' : 'c', m - 1) : go(m - 1, i + 1); return front ? N(d, [1, sub], [1.5, 1.3]) : N(d, [sub, 1], [1.3, 1.5]); }; return go(n, 0); };
const brick = (d, n, per) => { const o = d === 'r' ? 'c' : 'r', parts = cycle(n, [per]); return N(d, parts.map((p, i) => (p === 1 ? 1 : N(o, Array(p).fill(1), Array.from({ length: p }, (_, j) => ((i + j) % 2 ? 1 : 1.8)))))); };
const centre = (d, n) => { if (n < 3) return null; const rest = n - 1, a = Math.ceil(rest / 2), o = d === 'c' ? 'r' : 'c'; return N(d, [run(o, a), 1, run(o, rest - a)], [1, 2, 1]); };
const frame = n => { if (n < 7) return null; const rest = n - 1, t = Math.ceil(rest / 4) + (rest > 9 ? 1 : 0), left = rest - 2 * t; if (left < 2) { const m = Math.floor((rest - 2) / 2), x = rest - 2 - m; return N('r', [run('c', x), N('c', [1, 1, 1], [1, 2, 1]), run('c', m)], [1, 1.7, 1]); } const s = Math.ceil(left / 2); return N('r', [run('c', t), N('c', [run('r', s), 1, run('r', left - s)], [1, 2.2, 1]), run('c', t)], [1, 2.2, 1]); };
const pair = (d, a, b) => n => (n === 2 ? N(d, [1, 1], [a, b]) : null);

export const GRIDS = [
  ['even', 'Even rows', (n, a) => block(n, a)], ['evenc', 'Even columns', (n, a) => blockC(n, a)], ['evenf', 'Even rows, larger last', (n, a) => block(n, a, true)],
  ['strips', 'Side by side', n => (n < 9 ? run('c', n) : null)], ['stack', 'Stacked', n => (n < 9 ? run('r', n) : null)],
  ['p1', 'Wide and narrow', pair('c', 1.7, 1)], ['p2', 'Narrow and wide', pair('c', 1, 1.7)], ['p3', 'Tall and short', pair('r', 1.7, 1)], ['p4', 'Short and tall', pair('r', 1, 1.7)],
  ['heroT', 'Large on top', n => (n > 2 ? hero('r', true, n, n > 6 ? 1.2 : 1.9) : null)], ['heroL', 'Large on the left', n => (n > 2 ? hero('c', true, n, n > 6 ? 1.2 : 1.9) : null)],
  ['heroB', 'Large at the bottom', n => (n > 2 ? hero('r', false, n, n > 6 ? 1.2 : 1.9) : null)], ['heroR', 'Large on the right', n => (n > 2 ? hero('c', false, n, n > 6 ? 1.2 : 1.9) : null)],
  ['midC', 'Large center column', n => centre('c', n)], ['midR', 'Large center row', n => centre('r', n)],
  ['corTL', 'Large top left', n => corner(n, true, true)], ['corTR', 'Large top right', n => corner(n, true, false)], ['corBL', 'Large bottom left', n => corner(n, false, true)], ['corBR', 'Large bottom right', n => corner(n, false, false)],
  ['frame', 'Framed center', frame],
  ['duoT', 'Two large on top', n => duo('r', true, n)], ['duoL', 'Two large on the left', n => duo('c', true, n)], ['duoB', 'Two large at the bottom', n => duo('r', false, n)], ['duoR', 'Two large on the right', n => duo('c', false, n)],
  ['r12', 'Rows of one and two', n => { const p = cycle(n, [1, 2]); return n < 13 ? lines('r', p, wts(p, 0.4)) : null; }], ['r21', 'Rows of two and one', n => { const p = cycle(n, [2, 1]); return n < 13 ? lines('r', p, wts(p, 0.4)) : null; }],
  ['r23', 'Rows of two and three', n => { const p = cycle(n, [2, 3]); return lines('r', p, wts(p)); }], ['r32', 'Rows of three and two', n => { const p = cycle(n, [3, 2]); return lines('r', p, wts(p)); }],
  ['r34', 'Rows of three and four', n => { if (n < 7) return null; const p = cycle(n, [3, 4]); return lines('r', p, wts(p)); }], ['r131', 'Rows of one and three', n => { const p = cycle(n, [1, 3]); return n < 17 && n > 3 ? lines('r', p, wts(p, 0.6)) : null; }],
  ['c12', 'Columns of one and two', n => { const p = cycle(n, [1, 2]); return n < 13 ? lines('c', p, wts(p, 0.4)) : null; }], ['c21', 'Columns of two and one', n => { const p = cycle(n, [2, 1]); return n < 13 ? lines('c', p, wts(p, 0.4)) : null; }],
  ['c23', 'Columns of two and three', n => { const p = cycle(n, [2, 3]); return lines('c', p, wts(p)); }], ['c32', 'Columns of three and two', n => { const p = cycle(n, [3, 2]); return lines('c', p, wts(p)); }],
  ['c34', 'Columns of three and four', n => { if (n < 7) return null; const p = cycle(n, [3, 4]); return lines('c', p, wts(p)); }], ['c131', 'Columns of one and three', n => { const p = cycle(n, [1, 3]); return n < 17 && n > 3 ? lines('c', p, wts(p, 0.6)) : null; }],
  ['pyr', 'Pyramid', n => { const p = tri(n); return lines('r', p, wts(p)); }], ['pyrU', 'Pyramid, upside down', n => { const p = tri(n).reverse(); return lines('r', p, wts(p)); }],
  ['fan', 'Fan', n => { const p = tri(n); return lines('c', p, wts(p)); }], ['fanR', 'Fan, reversed', n => { const p = tri(n).reverse(); return lines('c', p, wts(p)); }],
  ['brickR', 'Bricks', n => brick('r', n, n > 12 ? 3 : 2)], ['brickC', 'Upright bricks', n => brick('c', n, n > 12 ? 3 : 2)], ['brick3', 'Wide bricks', n => (n > 5 ? brick('r', n, n > 18 ? 5 : 3) : null)],
  ['spiral', 'Spiral', n => (n > 3 && n < 13 ? spiral(n, false) : null)], ['spiralR', 'Spiral, reversed', n => (n > 3 && n < 13 ? spiral(n, true) : null)],
].map(([id, name, f]) => ({ id, name, f }));

export const leaves = t => (t === 1 ? 1 : t.k.reduce((a, c) => a + leaves(c), 0));
// -> cells in photo order and the borders between them (for dragging)
export function place(tree, x, y, w, h, gap) {
  const cells = [], divs = [];
  const go = (t, x, y, w, h, path) => {
    if (t === 1) { cells.push({ x, y, w: Math.max(1, w), h: Math.max(1, h) }); return; }
    const col = t.d === 'c', total = Math.max(1, (col ? w : h) - gap * (t.k.length - 1)), sum = t.w.reduce((a, b) => a + b, 0); let p = col ? x : y;
    t.k.forEach((k, i) => {
      const z = total * t.w[i] / sum; col ? go(k, p, y, z, h, [...path, i]) : go(k, x, p, w, z, [...path, i]); p += z;
      if (i < t.k.length - 1) divs.push({ path, i, col, x: col ? p : x, y: col ? y : p, w: col ? gap : w, h: col ? h : gap, total, sum });
      p += gap;
    });
  };
  go(tree, x, y, w, h, []); return { cells, divs };
}
const sigOf = (t, a) => place(t, 0, 0, 1000 * a, 1000, 0).cells.map(c => [c.x, c.y, c.w, c.h].map(v => Math.round(v / 30)).join()).join('|');
// Layouts that make sense for this many photos on this page, without look-alikes
export function gridsFor(n, aspect) {
  const seen = new Set(), out = [];
  for (const g of GRIDS) {
    const tree = g.f(n, aspect); if (!tree || leaves(tree) !== n) continue;
    const cs = place(tree, 0, 0, aspect * 1000, 1000, 0).cells, worst = Math.max(...cs.map(c => Math.max(c.w / c.h, c.h / c.w))); if (worst > (n > 12 ? 4.5 : 6.5)) continue;
    const k = sigOf(tree, aspect); if (seen.has(k)) continue; seen.add(k); out.push({ ...g, tree });
  }
  return out;
}

// ---- automatic mosaic: tries many split trees and keeps the one whose natural shape is closest to the page, so little is cropped
export function mosaic(aspects, target, seed) {
  const n = aspects.length, R = rng(seed * 7919 + n); if (n === 1) return 1;
  const make = (i, j, dir) => {
    if (j - i === 1) return [1, aspects[i]];
    const m = j - i, parts = m < 3 ? m : 2 + (R() < (m === 3 ? 0.4 : 0.35) ? 1 : 0) + (m > 7 && R() < 0.3 ? 1 : 0), wild = R() < 0.3, cuts = new Set(), put = v => cuts.add(Math.min(j - 1, Math.max(i + 1, Math.round(v))));
    for (let k = 1; k < parts; k++) put(wild ? i + 1 + R() * (m - 2) : i + m * k / parts + (R() - 0.5) * m * 0.4);
    const at = [i, ...[...cuts].sort((a, b) => a - b), j], kids = at.slice(1).map((e, k) => make(at[k], e, dir === 'c' ? 'r' : 'c')), as = kids.map(k => k[1]);
    return dir === 'c' ? [{ d: 'c', k: kids.map(k => k[0]), w: as }, as.reduce((a, b) => a + b, 0)] : [{ d: 'r', k: kids.map(k => k[0]), w: as.map(a => 1 / a) }, 1 / as.reduce((a, b) => a + 1 / b, 0)];
  };
  let best = null, score = 1e9;
  for (let q = 0; q < 5000; q++) {
    const [t, a] = make(0, n, R() < 0.5 ? 'c' : 'r'), off = Math.abs(Math.log(a / target)); if (off * 6 > score) continue;
    const ar = place(t, 0, 0, target * 1000, 1000, 0).cells.map(c => c.w * c.h * n / target / 1e6), lo = Math.min(...ar), hi = Math.max(...ar), sc = off * 6 + Math.max(0, Math.log(0.5 / lo)) * 2.2 + Math.max(0, hi - 2.4) * 0.6 + R() * 0.12;
    if (sc < score) { score = sc; best = t; }
  }
  return best;
}

// ---- scattered prints: positions as shares of the page
export function scatter(photos, W, H, seed, spreadK, sizeK) {
  const n = photos.length, R = rng(seed * 104729 + 11), a = W / H, cols = Math.max(1, Math.min(n, Math.round(Math.sqrt(n * a)))), rows = Math.ceil(n / cols), area = W * H / n * 0.98;
  return photos.map((p, i) => {
    const r = Math.floor(i / cols), inRow = r === rows - 1 ? n - cols * (rows - 1) : cols, c = i % cols, ja = R() - 0.5, jb = R() - 0.5, jr = R() * 2 - 1;
    const rot = p.sr ?? Math.round(jr * 13 * spreadK), pa = Math.min(2.2, Math.max(0.45, p.q % 2 ? p.ih / p.iw : p.iw / p.ih)), z = Math.sqrt(area) * sizeK * (p.sk || 1), t = Math.abs(rot) * Math.PI / 180, pw = z * Math.sqrt(pa) + z * 0.09, ph = z / Math.sqrt(pa) + z * 0.2, bx = Math.min(0.5, (pw * Math.cos(t) + ph * Math.sin(t)) / 2 / W), by = Math.min(0.5, (pw * Math.sin(t) + ph * Math.cos(t)) / 2 / H), keep = (v, b) => Math.min(1 - b, Math.max(b, v));
    return { x: p.sx ?? keep(0.5 + ((c + 0.5) / inRow - 0.5) + ja * 0.09 * spreadK, bx), y: p.sy ?? keep(0.5 + ((r + 0.5) / rows - 0.5) + jb * 0.09 * spreadK, by), r: rot, size: Math.sqrt(area) };
  });
}

// ---- shape collages
const heart = [['M', 50, 91], ['C', 20, 69, 3, 51, 3, 31], ['C', 3, 16, 14, 6, 27, 6], ['C', 37, 6, 45.5, 11.5, 50, 20], ['C', 54.5, 11.5, 63, 6, 73, 6], ['C', 86, 6, 97, 16, 97, 31], ['C', 97, 51, 80, 69, 50, 91], ['Z']];
const K = 27.614, circle = [['M', 50, 0], ['C', 50 + K, 0, 100, 50 - K, 100, 50], ['C', 100, 50 + K, 50 + K, 100, 50, 100], ['C', 50 - K, 100, 0, 50 + K, 0, 50], ['C', 0, 50 - K, 50 - K, 0, 50, 0], ['Z']];
export const SHAPE_FONT = 'archivo-black-400-normal.woff';
export function shapeCmds(kind, text) {
  if (kind === 'heart') return heart; if (kind === 'circle') return circle;
const rows = String(text || '').trim().split(/\s+/).filter(Boolean).map(t => line(SHAPE_FONT, t)); if (!rows.length || rows.some(l => !l || !l.cmds || !l.cmds.length)) return null;
  if (rows.length === 1) return rows[0].cmds;
  let y = 0; return rows.flatMap(l => { const b = cmdBounds(l.cmds), k = 1 / (b[2] - b[0]), oy = y; y += (b[3] - b[1]) * k + 0.05; return l.cmds.map(c => c.map((v, i) => (i ? (i % 2 ? (v - b[0]) * k : (v - b[1]) * k + oy) : v))); }); // every line gets the same width
}
export const fitCmds = (cmds, x, y, w, h) => { const b = cmdBounds(cmds), k = Math.min(w / (b[2] - b[0]), h / (b[3] - b[1])), ox = x + w / 2 - (b[0] + b[2]) / 2 * k, oy = y + h / 2 - (b[1] + b[3]) / 2 * k; return cmds.map(c => c.map((v, i) => (i ? (i % 2 ? v * k + ox : v * k + oy) : v))); };
// Splits the shape into bands and each stretch of a band into tiles, at least as many as there are photos.
export function shapeCells(cmds, n, gap, fine) {
  const b = cmdBounds(cmds), W = b[2] - b[0], H = b[3] - b[1], k = 520 / Math.max(W, H), c = canvasOf(Math.ceil(W * k), Math.ceil(H * k)), g = c.getContext('2d', { willReadFrequently: true });
  g.scale(k, k); g.translate(-b[0], -b[1]); trace(g, cmds); g.fill();
  const d = g.getImageData(0, 0, c.width, c.height).data, on = (x, y) => d[(y * c.width + x) * 4 + 3] > 90;
  const tryRows = (rows, tile) => {
    const out = [], bh = c.height / rows;
    for (let r = 0; r < rows; r++) {
      const y0 = Math.floor(r * bh), y1 = Math.min(c.height, Math.floor((r + 1) * bh)), hit = new Uint16Array(c.width); for (let y = y0; y < y1; y++) for (let x = 0; x < c.width; x++) if (on(x, y)) hit[x]++;
      let s = -1; const spans = []; for (let x = 0; x <= c.width; x++) { const o = x < c.width && hit[x] > 0; if (o && s < 0) s = x; if (!o && s >= 0) { spans.push([s, x]); s = -1; } }
      for (const [a, e] of spans) {
        let ink = 0; for (let x = a; x < e; x++) ink += hit[x]; if (ink < 30) continue;
        const m = Math.max(1, Math.round((e - a) / (bh * tile))), cum = []; let q = 0; for (let x = a; x < e; x++) cum.push(q += hit[x]);
        let from = a; for (let i = 1; i <= m; i++) { const even = a + (e - a) * i / m, fair = a + cum.findIndex(v => v >= ink * i / m), to = i < m ? Math.min(e, Math.max(from + 1, Math.round((even + fair) / 2))) : e; out.push({ x: from, y: y0, w: to - from, h: y1 - y0 }); from = to; } // half by width, half by visible area
      }
    }
    return out;
  };
  let pick = null; for (let rows = 2; rows <= 26 && !pick; rows++) for (const tile of [1.35, 1.1, 0.9]) { const t = tryRows(rows, tile); if (t.length >= n) { pick = [rows, tile]; break; } }
  pick ||= [26, 0.9]; const cells = tryRows(Math.min(30, pick[0] + fine), pick[1]);
  return cells.map(t => ({ x: b[0] + t.x / k + gap / 2, y: b[1] + t.y / k + gap / 2, w: Math.max(1, t.w / k - gap), h: Math.max(1, t.h / k - gap) }));
}
