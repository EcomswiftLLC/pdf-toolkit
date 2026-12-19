// Logo layout toolkit for the Design Studio logo templates (pure, no DOM, no network).
// Templates are synchronous, so text is measured from a precomputed table (logo-metrics.js) instead of the font files:
// widths are within about 1 % of the real layout, vertical metrics are exact. Everything is built from small "items"
// { w, h, at(x, y, W, align) -> Element[] } that are stacked (col), laid out in a line (row) and finally centred (put).
// An item's visual box is what you SEE: for text it runs from the cap height down to the baseline, for an icon it is the drawn glyph.
import { newEl, parseColor, rgbaHex } from './model.js';
import { FM } from './logo-metrics.js';
import { PALETTES } from './data/palettes.js';
import { PAIRINGS } from './data/pairings.js';

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const isStr = v => typeof v === 'string' && v.length > 0;

// ---------------------------------------------------------------- colour helpers
export function lum(c) {
  const p = parseColor(c), f = v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); };
  return .2126 * f(p.r) + .7152 * f(p.g) + .0722 * f(p.b);
}
export function mix(a, b, t) {
  const A = parseColor(a), B = parseColor(b);
  return rgbaHex(A.r + (B.r - A.r) * t, A.g + (B.g - A.g) * t, A.b + (B.b - A.b) * t);
}
export const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };

// ---------------------------------------------------------------- names
const STOP = new Set(['the', 'of', 'and', 'a', 'an', '&', '+', 'de', 'la', 'le', 'el', 'y', 'et', 'und', 'at', 'for']);
export function cleanText(s, max = 60) { return String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, max).trim(); }
// 'Lumen & Oak' -> 'LO', 'The Wandering Cartographer Society' -> 'WC', 'Oak' -> 'O'
export function initialsOf(name) {
  const toks = cleanText(name, 80).split(/[\s\-_./&+]+/).filter(Boolean);
  let use = toks.filter(t => !STOP.has(t.toLowerCase()));
  if (!use.length) use = toks;
  const letters = use.map(t => (Array.from(t).find(ch => /[\p{L}\p{N}]/u.test(ch)) || '')).filter(Boolean);
  return letters.slice(0, 2).join('').toUpperCase();
}

// ---------------------------------------------------------------- font metrics
const DEC = new Map();
function decode(id) {
  if (DEC.has(id)) return DEC.get(id);
  const r = FM[id];
  let d = null;
  if (r) {
    const conv = s => { const a = new Float32Array(95); for (let i = 0; i < 95; i++) a[i] = parseInt(s.substr(i * 2, 2), 36) / 500; return a; };
    d = { r, t: r.t.map(conv), it: r.i ? conv(r.i.t) : null };
  }
  DEC.set(id, d); return d;
}
export const hasMetrics = id => !!FM[id];
// vertical metrics in em
export function vm(id) {
  const r = FM[id]; if (!r) return { a: .95, d: -.25, c: .7, x: .5 };
  return { a: r.a / 1000, d: r.d / 1000, c: r.c / 1000, x: r.x / 1000 };
}
const plain = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, '-').replace(/…/g, '...');
const isWide = ch => /[ᄀ-ᅟ⺀-鿿가-힯豈-﫿＀-￯]/.test(ch);
// width of a run in em (letter-spacing ls in 1/1000 em added between letters, like the renderer does)
export function widthEm(id, weight, italic, str, ls = 0, upper = false) {
  let s = String(str == null ? '' : str); if (upper) s = s.toUpperCase();
  s = plain(s);
  const chars = Array.from(s); if (!chars.length) return 0;
  const d = decode(id);
  const lsEm = (chars.length - 1) * ls / 1000;
  if (!d) return chars.reduce((a, ch) => a + (isWide(ch) ? 1 : ch === ' ' ? .3 : .56), 0) + lsEm;
  const sumOf = tab => chars.reduce((a, ch) => { const c = ch.charCodeAt(0); return a + (c >= 32 && c <= 126 ? tab[c - 32] : isWide(ch) ? 1 : .56); }, 0);
  const caps = !/[a-z]/.test(s);
  let em, k;
  if (italic && d.it) { em = sumOf(d.it); k = caps ? d.r.i.kc : d.r.i.km; }
  else {
    const ws = d.r.w;
    if (ws.length === 1) { em = sumOf(d.t[0]); k = (caps ? d.r.kc : d.r.km)[0]; }
    else {
      const t = clamp((weight - ws[0]) / (ws[1] - ws[0]), 0, 1), a = sumOf(d.t[0]), b = sumOf(d.t[1]);
      em = a + (b - a) * t; const kk = caps ? d.r.kc : d.r.km; k = kk[0] + (kk[1] - kk[0]) * t;
    }
  }
  return em * k + lsEm;
}

// ---------------------------------------------------------------- element builders (the plain parts)
const named = (el, n) => { if (n) el.name = n; return el; };
export const rectEl = (x, y, w, h, fill, o = {}) => named(newEl('shape', { kind: 'rect', x, y, w, h, fill, stroke: null, radius: o.radius || 0, opacity: o.opacity ?? 1, rot: o.rot || 0 }), o.n || 'Line');
export const ellipseEl = (x, y, w, h, fill, stroke, n) => named(newEl('shape', { kind: 'ellipse', x, y, w, h, fill: fill || null, stroke: stroke || null }), n || 'Shape');
export const iconEl = (id, x, y, w, h, color, sw, n) => named(newEl('icon', { icon: id, x, y, w, h, fill: null, stroke: { color, w: sw, cap: 'round', join: 'round' } }), n || 'Icon');
export const solidEl = (id, x, y, w, h, color, o = {}) => named(newEl('icon', { icon: 'solid:' + id, x, y, w, h, fill: color, stroke: null, flipX: !!o.flipX, flipY: !!o.flipY, rot: o.rot || 0, opacity: o.opacity ?? 1 }), o.n || 'Mark');

// ---------------------------------------------------------------- items
// text item. o: t, f (font id), w (weight), it, size, ls, up, fill, mid ('cap' | 'x'), maxW, align (own alignment inside a column), n (layer name), vertical, extra (props merged into the element)
export function T(o) {
  const f = o.f || 'inter', wt = o.w || 400, it = !!o.it, ls = o.ls || 0, up = !!o.up, t = String(o.t == null ? '' : o.t);
  let size = o.size || 60;
  const em = widthEm(f, wt, it, t, ls, up);
  if (o.maxW && em * size > o.maxW) size = o.maxW / em;
  if (o.minSize && size < o.minSize) size = o.minSize;
  const m = vm(f), w = em * size, cap = (o.mid === 'x' ? m.x : m.c) * size, b0 = (size - (m.a - m.d) * size) / 2 + m.a * size; // box top -> baseline
  const common = {
    text: t, font: f, weight: wt, italic: it, size, fill: o.fill || '#111111', lh: 1, ls, upper: up, fit: 'shrink', autoH: true, curve: o.curve || 0, stroke: o.stroke || null, opacity: o.opacity ?? 1, ...(o.extra || {}),
  };
  const item = { kind: 'text', w: o.vertical ? cap : w, h: o.vertical ? w : cap, size, cap, base: cap, self: o.align, textW: w, text: t };
  item.at = (x, y, W, align) => {
    const al = o.align || align || 'left';
    if (o.vertical) {
      const bw = w * 1.06 + 8, cx = x + cap / 2, cy = y + w / 2, d = b0 - cap / 2 - size / 2;
      // rotated -90 (reads bottom to top): a local offset (0, d) becomes (d, 0), so shift the box left by d to keep the caps centred on cx
      return [named(newEl('text', { ...common, x: cx - d - bw / 2, y: cy - size / 2, w: bw, h: size, align: 'center', rot: -90 }), o.n)];
    }
    const base = y + cap, top = base - b0;
    let bx, bw, a = 'left';
    if (al === 'center') { const pad = w * .04 + 4; bx = x - pad; bw = W + 2 * pad; a = 'center'; if (bw < w * 1.06 + 8) { bw = w * 1.06 + 8; bx = x + W / 2 - bw / 2; } }
    else if (al === 'right') { bw = w * 1.06 + 8; bx = x + W - bw; a = 'right'; }
    else { bw = w * 1.06 + 8; bx = x; }
    return [named(newEl('text', { ...common, x: bx, y: top, w: bw, h: size, align: a }), o.n)];
  };
  return item;
}

const MERGE_LEFT = new Set(['&', '+', 'and', 'und', 'et', 'y']);
function tokens(str) {
  const words = cleanText(str, 200).split(' ').filter(Boolean), out = [];
  for (let i = 0; i < words.length; i++) {
    if (MERGE_LEFT.has(words[i].toLowerCase()) && i < words.length - 1) { out.push(words[i] + ' ' + words[i + 1]); i++; } else out.push(words[i]);
  }
  return out;
}
// split tokens into k balanced lines (by measured width); returns array of strings
function balance(toks, k, wid) {
  if (k <= 1 || toks.length <= 1) return [toks.join(' ')];
  k = Math.min(k, toks.length);
  let best = null;
  const rec = (start, left, acc) => {
    if (left === 1) { const lines = [...acc, toks.slice(start).join(' ')]; const mx = Math.max(...lines.map(wid)); if (!best || mx < best.mx - 1e-6) best = { mx, lines }; return; }
    for (let i = start + 1; i <= toks.length - left + 1; i++) rec(i, left - 1, [...acc, toks.slice(start, i).join(' ')]);
  };
  rec(0, k, []);
  return best.lines;
}
// multi-line name block. o as T plus maxW (required), maxLines (default 2), minSize, step (line pitch in cap heights), lines (force a count)
export function B(o) {
  const f = o.f || 'inter', wt = o.w || 400, it = !!o.it, ls = o.ls || 0, up = !!o.up, size0 = o.size || 60, maxW = o.maxW || 760;
  const toks = tokens(o.t), em = s => widthEm(f, wt, it, s, ls, up);
  const maxLines = Math.max(1, Math.min(o.lines || o.maxLines || 2, 4)), minSize = o.minSize || size0 * .62;
  let pick = null;
  for (let k = o.lines || 1; k <= maxLines; k++) {
    const lines = balance(toks, k, em), widest = Math.max(...lines.map(em)) || 1, size = Math.min(size0, maxW / widest);
    if (!pick || size > pick.size + 1e-6) pick = { lines, size };
    if (size >= minSize || o.lines) break;
  }
  // short names: grow (up to 1.8x) until the widest line reaches minW, never past maxW
  if (o.minW) {
    const widest = Math.max(...pick.lines.map(em)) || 1;
    if (widest * pick.size < o.minW) pick.size = Math.min(size0 * 3, o.minW / widest, maxW / widest);
  }
  const items = pick.lines.map(s => T({ ...o, t: s, size: pick.size, maxW: undefined, minSize: undefined, minW: undefined }));
  const cap = items[0].cap, pitch = (o.step || (up ? 1.72 : 1.58)) * cap, n = items.length;
  const item = { kind: 'block', w: Math.max(...items.map(i => i.w)), h: (n - 1) * pitch + cap, size: pick.size, lines: n, cap, pitch, items, self: o.align, text: pick.lines.join(' ') };
  item.at = (x, y, W, align) => items.flatMap((it2, i) => it2.at(x, y + i * pitch, W, o.align || align));
  return item;
}
// spacer
export const sp = (h = 0, w = 0) => ({ kind: 'space', w, h, at: () => [] });
const place = (it, x, y, W, align) => {
  const al = it.self || align || 'center';
  if (it.kind === 'text' || it.kind === 'block' || it.kind === 'group') return it.at(x, y, W, al);
  const dx = al === 'center' ? (W - it.w) / 2 : al === 'right' ? W - it.w : 0;
  return it.at(x + dx, y, it.w, 'left');
};
function clean(list) {
  const flat = (list || []).filter(v => v === 0 || !!v);
  const out = [];
  for (let i = 0; i < flat.length; i++) {
    const v = flat[i];
    if (typeof v === 'number') { if (out.length && typeof out[out.length - 1] !== 'number' && flat.slice(i + 1).some(u => typeof u !== 'number')) out.push(v); }
    else out.push(v);
  }
  return out;
}
// vertical stack; numbers in the list are gaps (dropped automatically when the neighbour is missing)
export function col(list, o = {}) {
  const parts = clean(list), items = parts.filter(p => typeof p !== 'number');
  let h = 0; for (const p of parts) h += typeof p === 'number' ? p : p.h;
  const w = items.length ? Math.max(...items.map(i => i.w)) : 0;
  const item = { kind: 'group', w, h };
  item.at = (x, y, W, align) => {
    const al = o.align || align || 'center'; let yy = y; const out = [];
    for (const p of parts) { if (typeof p === 'number') { yy += p; continue; } out.push(...place(p, x, yy, W, al)); yy += p.h; }
    return out;
  };
  return item;
}
// horizontal row; numbers are gaps. valign: 'middle' | 'top' | 'bottom'
export function row(list, o = {}) {
  const parts = clean(list), items = parts.filter(p => typeof p !== 'number');
  let w = 0; for (const p of parts) w += typeof p === 'number' ? p : p.w;
  const h = items.length ? Math.max(...items.map(i => i.h)) : 0;
  const item = { kind: 'group', w, h };
  item.at = (x, y, W, align) => {
    const out = []; let xx = x;
    for (const p of parts) {
      if (typeof p === 'number') { xx += p; continue; }
      const dy = (o.valign || 'middle') === 'top' ? 0 : o.valign === 'bottom' ? h - p.h : (h - p.h) / 2;
      out.push(...(p.kind === 'text' || p.kind === 'block' ? p.at(xx, y + dy, p.w, 'left') : p.at(xx, y + dy, p.w, 'left')));
      xx += p.w;
    }
    return out;
  };
  return item;
}
// Items from shapes. All of them are given their VISUAL size.
export function R(w, h, fill, o = {}) { const it = { kind: 'rect', w, h, self: o.align }; it.at = (x, y) => [rectEl(x, y, w, h, fill, o)]; return it; }
export function D(d, fill, o = {}) { const it = { kind: 'disc', w: d, h: d, self: o.align }; it.at = (x, y) => [ellipseEl(x, y, d, d, fill, null, o.n || 'Dot')]; return it; }
export function RG(d, color, sw, o = {}) { const it = { kind: 'ring', w: d, h: d, self: o.align }; it.at = (x, y) => [ellipseEl(x + sw / 2, y + sw / 2, d - sw, d - sw, null, { color, w: sw }, o.n || 'Ring')]; return it; }
// stroke icon: vis = size of the drawn glyph, sw = stroke in pixels
export function I(id, vis, color, sw = 3, o = {}) {
  const S = vis / .84, it = { kind: 'icon', w: vis, h: vis, self: o.align };
  it.at = (x, y) => [iconEl(id, x + vis / 2 - S / 2, y + vis / 2 - S / 2, S, S, color, sw * 24 / S, o.n || 'Mark')];
  return it;
}
// filled solid shape from data/shapes.js (w x h = visual size)
export function S(id, w, h, color, o = {}) { const it = { kind: 'solid', w, h, self: o.align }; it.at = (x, y) => [solidEl(id, x, y, w, h, color, o)]; return it; }
// anything else: raw elements positioned relative to a w x h box
export function X(w, h, make, o = {}) { const it = { kind: 'custom', w, h, self: o.align }; it.at = (x, y) => make(x, y); return it; }
// centre an item on (cx, cy) and return { els, x, y, w, h }
export function put(it, cx = 500, cy = 500) {
  const x = cx - it.w / 2, y = cy - it.h / 2;
  return { els: place(it, x, y, it.w, 'center'), x, y, w: it.w, h: it.h };
}
export const hair = (x1, x2, y, color, th = 2) => rectEl(x1, y - th / 2, x2 - x1, th, color);

// ---------------------------------------------------------------- look: palette + fonts for one template and one brand
const DEFAULT_PAL = { fg: '#1b2342', accent: '#4558e8' };
const isDefaultPalette = p => !p || (String(p.fg || '').toLowerCase() === DEFAULT_PAL.fg && String(p.accent || '').toLowerCase() === DEFAULT_PAL.accent);
const isDefaultFonts = f => !f || ((f.head || 'cormorant-garamond') === 'cormorant-garamond' && (f.body || 'jost') === 'jost');
export const PAIR_BY_ID = Object.fromEntries(PAIRINGS.map(p => [p.id, p]));
export function fullPalette(p, base) {
  const b = { ...(base || {}) }, q = { ...b, ...(p || {}) };
  const bg = q.bg || '#ffffff', fg = q.fg || '#111111';
  return { bg, fg, accent: q.accent || fg, muted: q.muted || mix(fg, bg, .42), soft: q.soft || mix(bg, fg, .07) };
}
// d = { palette: id, pairing: id }
export function resolveLook(brand, d) {
  brand = brand || {};
  const name = cleanText(brand.name, 60) || 'Your Brand';
  const tag = cleanText(brand.tagline, 70);
  const ini = cleanText(brand.initials, 3).toUpperCase() || initialsOf(name);
  const own = (PALETTES[d.palette] || PALETTES['ivory-noir']).colors;
  const userPal = brand.lockPalette !== undefined ? !!brand.lockPalette : !isDefaultPalette(brand.palette);
  const P = fullPalette(userPal ? brand.palette : own, own);
  const pair = PAIR_BY_ID[d.pairing] || PAIR_BY_ID.quiet;
  const locked = brand.lockFonts !== undefined ? !!brand.lockFonts : !isDefaultFonts(brand.fonts);
  const hf = locked ? ((brand.fonts || {}).head || pair.head) : pair.head, bf = locked ? ((brand.fonts || {}).body || pair.body) : pair.body;
  const plate = lum(P.fg) > .45;
  return {
    name, tag, ini, P, pair, hf, bf, locked, plate, bg: plate ? P.bg : null,
    lower: name.toLowerCase(), upper: name.toUpperCase(), words: name.split(' ').filter(Boolean), multi: name.split(' ').filter(Boolean).length > 1,
    own: id => (locked ? hf : id),                 // a font the design depends on (script, display): replaced only when the user chose fonts
    icon: fallback => (isStr(brand.iconHint) && /^(lucide|solid):[a-z0-9-]+$/i.test(brand.iconHint) ? brand.iconHint : fallback),
    dark: lum(P.bg) < .3,
  };
}
