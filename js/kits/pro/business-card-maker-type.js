// Card lettering: every line becomes outlines. Accents the font lacks are assembled from the font's own accent marks;
// Greek and Cyrillic fall back to a bundled sans serif. Anything else is reported, never drawn as an empty box.
import { loadFace, shape, glyphCmds, hasGlyph } from './signature-generator-type.js';
import { bounds, mapCmds } from './signature-generator-ink.js';

export { bounds, mapCmds };
export const faces = {}; // file -> face, filled by loadFaces
export const FALLBACK = 'pdfjs/standard_fonts/LiberationSans-Regular.ttf';
export const loadFaces = files => Promise.all([...new Set(files)].filter(f => !faces[f]).map(async f => { faces[f] = await loadFace(f); }));
const BEYOND = /[\u0370-\u052f\u2100-\u22ff]/;
export const needsFallback = text => BEYOND.test(text);

const ABOVE = { '\u0301': '´', '\u0300': '`', '\u0302': 'ˆ', '\u0303': '˜', '\u0308': '¨', '\u030a': '˚', '\u0304': '¯', '\u030c': 'ˇ', '\u0306': '˘', '\u0307': '.', '\u030b': '˝', '\u0309': '’' };
const BELOW = { '\u0328': '˛', '\u0327': '¸', '\u0326': ',', '\u0323': '.', '\u0331': '¯' };
const SLASHED = { 'ł': 'l', 'Ł': 'L', 'đ': 'd', 'Đ': 'D', 'ħ': 'h', 'Ħ': 'H' }, APOS = { 'ď': 'd', 'ť': 't', 'ľ': 'l', 'Ľ': 'L' };
const glyphOf = (face, ch) => glyphCmds(face, face.ot.charToGlyph(ch));
const shift = (cmds, dx, dy) => mapCmds(cmds, (x, y) => [x + dx, y + dy]);
const poly = pts => [...pts.map((p, i) => [i ? 'L' : 'M', p[0], p[1]]), ['Z']];

// how to write one character with this font: { base, marks } or null
export function letterOf(face, ch) {
  if (hasGlyph(face, ch)) return { base: ch, marks: [] };
  if (SLASHED[ch]) return { base: SLASHED[ch], marks: ['bar'] };
  if (APOS[ch]) return { base: APOS[ch], marks: ['apos'] };
  const d = [...ch.normalize('NFD')], base = d.shift();
  if (!d.length || !d.every(m => ABOVE[m] || BELOW[m])) return null;
  for (let n = d.length - 1; n > 0; n--) { const c = (base + d.slice(0, n).join('')).normalize('NFC'); if ([...c].length === 1 && hasGlyph(face, c)) return { base: c, marks: d.slice(n) }; }
  if (!hasGlyph(face, base)) return null;
  return { base: base === 'i' && d.some(m => ABOVE[m]) && hasGlyph(face, 'ı') ? 'ı' : base, marks: d };
}
const fitMark = (cmds, cx, y, edge) => { const b = bounds([{ cmds }]); return b ? shift(cmds, cx - b.x - b.w / 2, edge === 'bottom' ? y - b.y - b.h : y - b.y) : []; };
function markCmds(face, m, b, adv, lift) {
  const em = face.em, cx = b.x + b.w / 2, thin = (() => { const t = bounds([{ cmds: glyphOf(face, '-') }]); return Math.min(em * 0.11, Math.max(em * 0.03, t ? t.h : em * 0.06)); })();
  if (m === 'bar') {
    if (b.w < em * 0.36) return poly([[cx - b.w * 0.5 - em * 0.09, b.y + b.h * 0.56], [cx + b.w * 0.5 + em * 0.09, b.y + b.h * 0.36], [cx + b.w * 0.5 + em * 0.09, b.y + b.h * 0.36 + thin], [cx - b.w * 0.5 - em * 0.09, b.y + b.h * 0.56 + thin]]);
    const low = b.w > em * 0.5 || b.h < em * 0.72, x0 = low ? b.x - em * 0.06 : b.x + b.w * 0.42, x1 = low ? b.x + b.w * 0.5 : b.x + b.w + em * 0.05, y = low ? b.y + b.h * 0.46 : b.y + b.h * 0.13;
    return poly([[x0, y], [x1, y], [x1, y + thin], [x0, y + thin]]);
  }
  if (m === 'apos') { const c = glyphOf(face, '’'), q = bounds([{ cmds: c }]); return q ? shift(c, b.x + b.w + em * 0.02 - q.x, b.y - q.y) : []; }
  const gap = em * 0.055, top = b.y - gap - lift, ch = ABOVE[m] || BELOW[m];
  if (ABOVE[m]) {
    if (hasGlyph(face, ch)) return fitMark(m === '\u0309' ? mapCmds(glyphOf(face, ch), (x, y) => [x * 0.8, y * 0.8]) : glyphOf(face, ch), cx, top, 'bottom');
    if (m === '\u030c') return fitMark(mapCmds(glyphOf(face, 'ˆ'), (x, y) => [x, -y]), cx, top, 'bottom');
    if (m === '\u030b') { const a = glyphOf(face, '´'), q = bounds([{ cmds: a }]); if (!q) return []; const c = shift(a, 0, top - q.y - q.h); return [...shift(c, cx - q.x - q.w * 0.98, 0), ...shift(c, cx - q.x - q.w * 0.02, 0)]; }
    // breve
    const w = em * 0.15, hh = em * 0.12; return [['M', cx - w, top - hh], ['C', cx - w, top + hh * 0.34, cx + w, top + hh * 0.34, cx + w, top - hh], ['L', cx + w - thin, top - hh], ['C', cx + w - thin, top - thin * 0.9, cx - w + thin, top - thin * 0.9, cx - w + thin, top - hh], ['Z']];
  }
  const bot = b.y + b.h;
  if (m === '\u0328') { const c = hasGlyph(face, '˛') ? glyphOf(face, '˛') : mapCmds(glyphOf(face, '¸'), (x, y) => [-x, y]); return fitMark(c, b.x + b.w * 0.76, bot - em * 0.01, 'top'); }
  if (m === '\u0327') return fitMark(glyphOf(face, '¸'), cx, bot - em * 0.01, 'top');
  if (m === '\u0326') return fitMark(mapCmds(glyphOf(face, ','), (x, y) => [x * 0.85, y * 0.85]), cx, bot + em * 0.06, 'top');
  return fitMark(glyphOf(face, ch), cx, bot + em * 0.07, 'top');
}

const cache = new Map();
// one line at 1 em -> { w, bad: [chars], cmds() } ; widths and paths scale with the size
export function line(file, text, track = 0) {
  const face = faces[file], fb = faces[FALLBACK], key = `${file}|${track}|${fb ? 1 : 0}|${text}`; let r = cache.get(key); if (r) return r;
  const runs = [], bad = [];
  for (const ch of String(text).normalize('NFC').replace(/\s+/g, ' ')) {
    if (/[\u200b-\u200f\u2060\ufe0e\ufe0f]/.test(ch)) continue;
    let f = face, l = ch === ' ' ? { base: ' ', marks: [] } : letterOf(face, ch);
    if (!l && fb && hasGlyph(fb, ch)) { f = fb; l = { base: ch, marks: [] }; }
    if (!l) { bad.push(ch); continue; }
    const last = runs[runs.length - 1]; if (last && last.f === f) last.items.push(l); else runs.push({ f, items: [l] });
  }
  let x = 0, n = 0; const parts = [];
  for (const { f, items } of runs) {
    // one glyph per character (no joining), word by word: pairs with a space keep the plain space width, as browsers do
    for (let i = 0; i < items.length;) {
      if (items[i].base === ' ') { x += (f.ot.charToGlyph(' ').advanceWidth || f.em * 0.26) / f.em; n++; i++; continue; }
      let j = i; while (j < items.length && items[j].base !== ' ') j++;
      const sh = shape(f, items.slice(i, j).map(q => q.base).join('')); sh.glyphs.forEach((q, k) => { parts.push([f, q.g, x + q.x / f.em + n * track, items[i + k]]); n++; });
      x += sh.w / f.em; i = j;
    }
  }
  let cmds = null;
  r = { w: Math.max(0, x + Math.max(0, n - 1) * track), bad, cmds() {
    if (cmds) return cmds; cmds = [];
    for (const [f, g, gx, it] of parts) {
      const base = glyphCmds(f, g), all = [...base];
      if (it.marks.length) { const b = bounds([{ cmds: base }]); let lift = 0; if (b) for (const m of it.marks) { const c = markCmds(f, m, b, g.advanceWidth, lift); all.push(...c); if (ABOVE[m]) { const q = bounds([{ cmds: c }]); lift += (q ? q.h : 0) + f.em * 0.03; } } }
      for (const c of all) cmds.push(c.map((v, j) => (j ? (j % 2 ? v / f.em + gx : v / f.em) : v)));
    }
    return cmds;
  } };
  if (cache.size > 4000) cache.clear();
  cache.set(key, r); return r;
}
const caps = new Map();
export function capOf(file) { let c = caps.get(file); if (!c) { const f = faces[file], b = bounds([{ cmds: glyphOf(f, 'H') }]); c = b ? -b.y / f.em : 0.7; caps.set(file, c); } return c; }
