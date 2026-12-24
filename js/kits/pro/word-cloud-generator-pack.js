// Fits words together by the pixels of their letters. Runs in short steps, so the page stays usable and the work can be stopped.
import { canvasOf } from './lib.js';
import { FALLBACK, cmdBounds, fitCmds, line, rng, trace } from './word-cloud-generator-base.js';

const BOARD = 1100; // longest side of the working grid
// ---- shapes in a 100 x 100 box
const k = 27.614, el = (x, y, a, b) => [['M', x, y - b], ['C', x + a * k / 50, y - b, x + a, y - b * k / 50, x + a, y], ['C', x + a, y + b * k / 50, x + a * k / 50, y + b, x, y + b], ['C', x - a * k / 50, y + b, x - a, y + b * k / 50, x - a, y], ['C', x - a, y - b * k / 50, x - a * k / 50, y - b, x, y - b], ['Z']];
const box = (x, y, w, h, r) => [['M', x + r, y], ['L', x + w - r, y], ['Q', x + w, y, x + w, y + r], ['L', x + w, y + h - r], ['Q', x + w, y + h, x + w - r, y + h], ['L', x + r, y + h], ['Q', x, y + h, x, y + h - r], ['L', x, y + r], ['Q', x, y, x + r, y], ['Z']];
const star = () => { const o = []; for (let i = 0; i < 10; i++) { const r = i % 2 ? 25 : 52, a = -Math.PI / 2 + i * Math.PI / 5; o.push([i ? 'L' : 'M', 50 + r * Math.cos(a), 52 + r * Math.sin(a)]); } o.push(['Z']); return o; };
export const SHAPES = {
  page: null, circle: el(50, 50, 50, 50),
  heart: [['M', 50, 91], ['C', 20, 69, 3, 51, 3, 31], ['C', 3, 16, 14, 6, 27, 6], ['C', 37, 6, 45.5, 11.5, 50, 20], ['C', 54.5, 11.5, 63, 6, 73, 6], ['C', 86, 6, 97, 16, 97, 31], ['C', 97, 51, 80, 69, 50, 91], ['Z']],
  star: star(), cloud: [...el(30, 60, 26, 21), ...el(46, 42, 25, 27), ...el(71, 50, 22, 22), ...el(82, 64, 17, 17), ...box(26, 52, 58, 29, 10)],
  bubble: [...box(0, 6, 100, 66, 16), ['M', 20, 66], ['L', 48, 66], ['L', 18, 94], ['Z']],
  tree: [...el(50, 30, 30, 28), ...el(27, 45, 24, 21), ...el(73, 45, 24, 21), ...el(50, 50, 28, 18), ['M', 43, 60], ['L', 57, 60], ['L', 58, 84], ['Q', 60, 93, 70, 97], ['L', 30, 97], ['Q', 40, 93, 42, 84], ['Z']],
};
export const LETTER_FONT = 'archivo-black-400-normal.woff';
export function shapePath(s) { if (s.shape !== 'letter') return SHAPES[s.shape] || null; const l = line(LETTER_FONT, (s.letter || '').trim() || 'A'); return l && l.cmds && l.cmds.length ? l.cmds : null; }

// board: 1 bit per pixel, set where nothing may be placed. sil: canvas whose opaque pixels are the visitor's own shape
export function makeBoard(s, W, H, sil) {
  const z = BOARD / Math.max(W, H), w = Math.round(W * z), h = Math.round(H * z), st = (w + 31) >> 5, bits = new Uint32Array(st * h).fill(0xFFFFFFFF), m = Math.round(Math.min(w, h) * s.margin / 1000), c = canvasOf(w, h), g = c.getContext('2d', { willReadFrequently: true });
  g.fillStyle = '#000';
  if (s.shape === 'own' && sil) { const q = Math.min((w - 2 * m) / sil.width, (h - 2 * m) / sil.height); g.imageSmoothingQuality = 'high'; g.drawImage(sil, (w - sil.width * q) / 2, (h - sil.height * q) / 2, sil.width * q, sil.height * q); }
  else { const p = s.shape === 'page' || s.shape === 'own' ? null : shapePath(s); if (p) { trace(g, fitCmds(p, m, m, w - 2 * m, h - 2 * m)); g.fill(); } else g.fillRect(m, m, w - 2 * m, h - 2 * m); }
  const d = g.getImageData(0, 0, w, h).data; let area = 0, sx = 0, sy = 0; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 127) { bits[y * st + (x >> 5)] &= ~(1 << (31 - (x & 31))); area++; sx += x; sy += y; }
  return { w, h, st, bits, area, z, cx: area ? sx / area : w / 2, cy: area ? sy / area : h / 2 };
}

const sc = {}; // one scratch canvas for word pictures
function sprite(l, size, ang, pad) {
  const a = ang * Math.PI / 180, b = l.cmds ? (l.b ||= cmdBounds(l.cmds)) : l.ink, cos = Math.cos(a), sin = Math.sin(a), mx = (b[0] + b[2]) / 2 * size, my = (b[1] + b[3]) / 2 * size, bw = (b[2] - b[0]) * size, bh = (b[3] - b[1]) * size, w = Math.ceil(Math.abs(bw * cos) + Math.abs(bh * sin)) + 2 * pad + 4, h = Math.ceil(Math.abs(bw * sin) + Math.abs(bh * cos)) + 2 * pad + 4;
  if (!(w > 0 && h > 0) || w > 2400 || h > 2400) return null;
  if (!sc.c || sc.c.width < w || sc.c.height < h) { sc.c = canvasOf(Math.max(w, sc.c ? sc.c.width : 512), Math.max(h, sc.c ? sc.c.height : 256)); sc.g = sc.c.getContext('2d', { willReadFrequently: true }); }
  const g = sc.g; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, h); g.translate(w / 2, h / 2); g.rotate(a); g.translate(-mx, -my); g.fillStyle = g.strokeStyle = '#000'; g.lineJoin = 'round';
  if (l.cmds) { g.scale(size, size); trace(g, l.cmds); g.fill(); g.lineWidth = 2 * pad / size; g.stroke(); } else { g.font = `${l.weight} ${size}px ${FALLBACK}`; g.textBaseline = 'alphabetic'; g.fillText(l.text, 0, 0); g.lineWidth = 2 * pad; g.strokeText(l.text, 0, 0); }
  const d = g.getImageData(0, 0, w, h).data, st = (w + 31) >> 5, bits = new Uint32Array(st * h); let ink = 0, y0 = h, y1 = 0; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 8) { bits[y * st + (x >> 5)] |= 1 << (31 - (x & 31)); ink++; if (y < y0) y0 = y; y1 = y; }
  // rows checked from the middle outwards: a clash is found sooner
  const rows = []; for (let r = (y0 + y1) >> 1, i = 0; rows.length < y1 - y0 + 1; i++) { r += i % 2 ? i : -i; if (r >= y0 && r <= y1) rows.push(r); if (i > 5000) break; }
  return { w, h, st, bits, rows, ink };
}
function hits(B, sp, x, y) { // x, y: top left, whole pixels
  if (x < 0 || y < 0 || x + sp.w > B.w || y + sp.h > B.h) return true; const o = x >> 5, sh = x & 31, inv = 32 - sh;
  for (const r of sp.rows) { let p = (y + r) * B.st + o, q = r * sp.st, carry = 0; for (let i = 0; i < sp.st; i++) { const v = sp.bits[q + i]; if (B.bits[p + i] & (carry | (v >>> sh))) return true; carry = sh ? v << inv : 0; } if (carry && B.bits[p + sp.st] & carry) return true; } return false;
}
function stamp(B, sp, x, y) { const o = x >> 5, sh = x & 31, inv = 32 - sh; for (const r of sp.rows) { const p = (y + r) * B.st + o, q = r * sp.st; let carry = 0; for (let i = 0; i < sp.st; i++) { const v = sp.bits[q + i]; B.bits[p + i] |= carry | (v >>> sh); carry = sh ? v << inv : 0; } if (carry) B.bits[p + sp.st] |= carry; } }

// words: [{ k, t, n }] largest first. o: { angles(R), contrast, density, repeat, seed, font }.  onStep(done, total, partial) shows progress. token.stop cancels.
export async function pack(board, words, lineOf, o, onStep, token) {
  let clock = performance.now(); const rest = async f => { if (performance.now() - clock > 14) { if (f) f(); await new Promise(r => setTimeout(r)); clock = performance.now(); } return token.stop; };
  const max = words[0].n, e = 0.35 + o.contrast / 100 * 0.75, pad = o.density > 66 ? 1 : o.density > 33 ? 2 : 4, target = 0.3 + o.density / 100 * 0.16, ls = words.map(w => lineOf(w.t)), rel = words.map(w => Math.max(0.09, Math.pow(w.n / max, e)));
  const boxArea = ls.map((l, i) => { const b = l.cmds ? (l.b ||= cmdBounds(l.cmds)) : l.ink; return (b[2] - b[0]) * (b[3] - b[1]) * rel[i] * rel[i]; }).reduce((a, b) => a + b, 0), MIN = 5.5;
  const R0 = rng(o.seed * 48271 + 3), base = []; { // candidate places: from the middle outwards, loosely
    const step = 3; for (let y = 1; y < board.h; y += step) for (let x = 1; x < board.w; x += step) if (!(board.bits[y * board.st + (x >> 5)] >>> (31 - (x & 31)) & 1)) base.push(x, y); }
  const n = base.length / 2, near = new Float32Array(n), any = new Float32Array(n), rx = board.w / Math.max(board.w, board.h), ry = board.h / Math.max(board.w, board.h); for (let i = 0; i < n; i++) { const dx = (base[2 * i] - board.cx) / rx, dy = (base[2 * i + 1] - board.cy) / ry; near[i] = Math.hypot(dx, dy) * (0.85 + R0() * 0.3); any[i] = near[i] * 0.25 + R0() * BOARD * 0.5; }
  const idx = v => { const a = new Uint32Array(n); for (let i = 0; i < n; i++) a[i] = i; return a.sort((p, q) => v[p] - v[q]); }, orderN = idx(near), orderA = idx(any); if (await rest()) return null;

  async function attempt(scale, quick) {
    const B = { ...board, bits: board.bits.slice() }, R = rng(o.seed * 7907 + 17), put = [], miss = []; let ink = 0, on = orderN, oa = orderA, free = n;
    const prune = () => { const ok = i => !(B.bits[base[2 * i + 1] * B.st + (base[2 * i] >> 5)] >>> (31 - (base[2 * i] & 31)) & 1); on = on.filter(ok); oa = oa.filter(ok); free = on.length; };
    const tryPlace = async (l, size, i, fallbackAngles) => {
      const first = o.angle(R), list = fallbackAngles ? [first, ...o.others(first)] : [first];
      for (const a of list) { const sp = sprite(l, size, a, pad); if (!sp || sp.ink > board.area) continue; const ord = i < 6 && !o.spreadAll ? on : i < 3 ? on : oa, hw = sp.w >> 1, hh = sp.h >> 1; for (let q = 0; q < ord.length; q++) { const p = ord[q], x = base[2 * p] - hw, y = base[2 * p + 1] - hh; if (!hits(B, sp, x, y)) { stamp(B, sp, x, y); ink += sp.ink; return { x: x + sp.w / 2, y: y + sp.h / 2, a, size }; } if ((q & 1023) === 1023 && await rest()) return null; } }
      return null;
    };
    for (let i = 0; i < words.length; i++) {
      const size = rel[i] * scale; if (size < MIN) { miss.push(i); continue; }
      const p = await tryPlace(ls[i], size, i, true); if (token.stop) return null; if (p) put.push({ i, ...p }); else { miss.push(i); if (quick && (i < words.length * 0.6 || miss.length > 3)) return { put, miss: [...miss, ...words.map((_, q) => q).slice(i + 1)], ink, early: true, B }; }
      if (i % 12 === 11) prune(); if (await rest(() => onStep(i + 1, words.length))) return null;
    }
    prune(); return { put, miss, ink, B, tryPlace, prune, left: () => free };
  }
  let scale = Math.min(Math.sqrt(board.area * target * 1.9 / Math.max(boxArea, 1e-6)), Math.max(board.w, board.h)), best = null, bestScale = 0;
  // step down until every word fits, then try once or twice to grow again
  for (let t = 0; t < 22; t++) { const r = await attempt(scale, true); if (!r) return null; if (!r.miss.length) { best = r; bestScale = scale; break; } if (!best || (r.miss.length < best.miss.length && !r.early)) { best = r; bestScale = scale; } const next = scale * (r.put.length < words.length * 0.3 ? 0.84 : 0.92); if (Math.min(...rel) * next < MIN) break; scale = next; onStep(0, words.length); }
  if (best.miss.length) { const floor = MIN / Math.min(...rel) * 1.001; if (bestScale !== floor || best.early) { const r = await attempt(Math.min(scale, Math.max(floor, scale * 0.92)), false); if (!r) return null; if (r.miss.length < best.miss.length || best.early) best = r; } }
  else for (let t = 0; t < 8; t++) { const r = await attempt(bestScale * 1.05, true); if (!r) return null; if (r.miss.length) break; best = r; bestScale *= 1.05; }
  const items = best.put.map(p => ({ ...p, l: ls[p.i], rep: false }));
  if (o.repeat && !best.miss.length && best.tryPlace) { // smaller copies in the gaps
    let size = Math.max(MIN, Math.min(best.put[0].size * 0.34, best.put[best.put.length >> 1].size)); const R = rng(o.seed + 99), top = Math.min(words.length, 60); let fails = 0;
    while (items.length < 900) { const i = Math.floor(R() * top), p = await best.tryPlace(ls[i], size, 99, false); if (token.stop) return null; if (p) { items.push({ i, ...p, l: ls[i], rep: true }); fails = 0; if (items.length % 14 === 0) best.prune(); } else if (++fails > 7) { fails = 0; if (size <= MIN) break; size = Math.max(MIN, size * 0.84); best.prune(); } if (await rest(() => onStep(items.length, 0))) return null; }
  }
  const z = board.z; return { items: items.map(p => ({ ...p, x: p.x / z, y: p.y / z, size: p.size / z })), missing: best.miss.map(i => words[i]), fill: best.ink / board.area };
}
