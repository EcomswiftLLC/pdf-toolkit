// Draws a design at any scale. The screen, the small previews, the layout pictures and the exported files all use this one function.
import { canvasOf } from './lib.js';
import { needFaceFor, faceOf, FALLBACK, rng } from './collage-maker-shared.js';
import { shape as shapeText, glyphCmds, covers } from './signature-generator-type.js';
import { artImage, ART } from './youtube-thumbnail-maker-art.js';

const F = (f, t) => ({ v: f + '-normal.woff', t });
export const FONTS = [
  F('anton-400', 'Anton'), F('archivo-black-400', 'Archivo Black'), F('league-spartan-900', 'League Spartan'), F('bebas-neue-400', 'Bebas Neue'), F('big-shoulders-display-900', 'Big Shoulders'), F('oswald-700', 'Oswald'), F('passion-one-700', 'Passion One'), F('montserrat-800', 'Montserrat'), F('poppins-800', 'Poppins'), F('outfit-800', 'Outfit'), F('unbounded-800', 'Unbounded'), F('syne-800', 'Syne'), F('space-grotesk-700', 'Space Grotesk'),
  F('alfa-slab-one-400', 'Alfa Slab One'), F('bangers-400', 'Bangers'), F('luckiest-guy-400', 'Luckiest Guy'), F('lilita-one-400', 'Lilita One'), F('titan-one-400', 'Titan One'), F('bungee-400', 'Bungee'), F('chewy-400', 'Chewy'), F('londrina-solid-900', 'Londrina Solid'), F('fredoka-700', 'Fredoka'), F('baloo-2-800', 'Baloo'), F('righteous-400', 'Righteous'), F('monoton-400', 'Monoton'),
  F('permanent-marker-400', 'Permanent Marker'), F('kaushan-script-400', 'Kaushan Script'), F('yellowtail-400', 'Yellowtail'), F('pacifico-400', 'Pacifico'), F('caveat-700', 'Caveat'),
  F('abril-fatface-400', 'Abril Fatface'), F('dm-serif-display-400', 'DM Serif Display'), F('playfair-display-900', 'Playfair Display'), F('bodoni-moda-800', 'Bodoni Moda'), F('cinzel-800', 'Cinzel'),
];
export const fontFile = id => (FONTS.find(f => f.v === id) || FONTS[0]).v;
const ALT = 'pdfjs/standard_fonts/LiberationSans-Bold.ttf', RTL = /[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufeff\u0900-\u0dff\u0e00-\u0eff]/;
const DEVICE = `"Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",${FALLBACK}`;
const textOf = l => (l.type === 'text' || l.type === 'badge' ? (l.up ? String(l.t).toUpperCase() : String(l.t)) : '');
// loads the faces a design needs. Already loaded faces cost nothing. -> true when something was fetched
export async function needFonts(layers) {
  const by = new Map(); for (const l of layers) if (l.font) by.set(fontFile(l.font), (by.get(fontFile(l.font)) || '') + textOf(l).normalize('NFC').replace(/\s/g, ''));
  const miss = [...by].filter(([f, t]) => { const face = faceOf(f); return !face || (!faceOf(ALT) && !triedAlt && !covers(face, t)); }); if (!miss.length) return false;
  await Promise.all(miss.map(([f, t]) => needFaceFor(f, [t]))); if (miss.some(([f, t]) => !covers(faceOf(f), t))) triedAlt = true; runs.clear(); return true;
}
let triedAlt = false;

// ---------------------------------------------------------------- text
const pen = () => (pen.c ||= canvasOf(8, 8).getContext('2d'));
const runs = new Map();
const path = (cmds, x) => { const p = new Path2D(); for (const c of cmds) c[0] === 'M' ? p.moveTo(c[1] + x, c[2]) : c[0] === 'L' ? p.lineTo(c[1] + x, c[2]) : c[0] === 'Q' ? p.quadraticCurveTo(c[1] + x, c[2], c[3] + x, c[4]) : c[0] === 'C' ? p.bezierCurveTo(c[1] + x, c[2], c[3] + x, c[4], c[5] + x, c[6]) : p.closePath(); return p; };
// one run at size 1: { w, top, bot, items:[{ p, x, w } | { t, x, w }] }. p is an outline in font units / em
function run(file, text, ls) {
  const key = file + '|' + ls + '|' + text; let r = runs.get(key); if (r) return r;
  const face = faceOf(file), alt = faceOf(ALT), items = []; let x = 0, top = 0, bot = 0;
  const device = t => { const g = pen(); g.font = `800 100px ${DEVICE}`; const m = g.measureText(t); items.push({ t, x, w: m.width / 100 }); x += m.width / 100; top = Math.min(top, -0.74); bot = Math.max(bot, 0.05); };
  const glyphs = (f, t) => { const s = shapeText(f, t), e = f.em; s.glyphs.forEach(({ g, x: gx }, i) => { const cm = glyphCmds(f, g).map(c => c.map((v, j) => (j ? v / e : v))); for (const c of cm) for (let j = 2; j < c.length; j += 2) { top = Math.min(top, c[j]); bot = Math.max(bot, c[j]); } items.push({ p: path(cm, 0), x: x + gx / e + i * ls, w: (g.advanceWidth || 0) / e, ink: cm.length > 0 }); }); x += s.w / e + s.glyphs.length * ls; };
  if (!face || RTL.test(text)) device(text);
  else {
    let part = '', kind = ''; const put = () => { if (!part) return; if (kind === 'f') glyphs(face, part); else if (kind === 'a') glyphs(alt, part); else device(part); part = ''; };
    const seg = typeof Intl !== 'undefined' && Intl.Segmenter ? [...new Intl.Segmenter().segment(text)].map(s => s.segment) : [...text];
    for (const c of seg) { const k = covers(face, c) && !/\p{Extended_Pictographic}/u.test(c.replace(/[0-9#*©®™]/g, '')) ? 'f' : alt && covers(alt, c) ? 'a' : 'd'; if (k !== kind) { put(); kind = k; } part += c; } put();
  }
  r = { w: Math.max(0, x - (ls > 0 ? ls : 0)), top, bot, items }; if (runs.size > 1500) runs.clear(); if (face) runs.set(key, r); return r;
}
const capOf = file => { const r = run(file, 'H', 0); return -r.top || 0.7; };
// The laid out text: { size, lines:[{ r, w, x, y }], w, h (ink), bend }. x, y are the baseline start from the box centre.
export function layText(l, W = l.w, H = l.h) {
  const file = fontFile(l.font), ls = (l.ls || 0) / 100, lh = l.lh || 1, raw = (l.up ? String(l.t).toUpperCase() : String(l.t)).normalize('NFC').split('\n'), cap = capOf(file), padK = l.box ? 0.2 : 0, bend = (l.curve || 0) / 100;
  const words = raw.map(p => p.split(/\s+/).filter(Boolean));
  const at = size => {
    const max = (W - padK * 2 * size) / size, lines = []; let wide = 0;
    for (const ws of words) { let cur = ''; for (const w of ws) { const n = cur ? cur + ' ' + w : w; if (!cur || l.one || run(file, n, ls).w <= max) cur = n; else { lines.push(cur); cur = w; } } lines.push(cur); }
    const rs = lines.map(t => run(file, t, ls)); rs.forEach(r => { wide = Math.max(wide, r.w); });
    const first = rs[0], last = rs[rs.length - 1], top = Math.max(cap, -first.top), bot = Math.max(0, last.bot), step = lh * (cap + 0.24), ang = Math.abs(bend) * Math.PI, sag = ang ? (wide / ang) * (1 - Math.cos(ang / 2)) : 0;
    return { rs, wide, top, bot, step, sag, h: top + (rs.length - 1) * step + bot + sag + padK * 1.1, max };
  };
  let size = l.fs || 80, a;
  if (l.auto !== false) { let lo = 4, hi = 3000; for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; a = at(m); if (a.wide <= a.max + 1e-6 && a.h * m <= H) lo = m; else hi = m; } size = lo; }
  a = at(size); const h = a.h * size, y0 = l.auto === false ? -H / 2 : l.va === 'top' ? -H / 2 : l.va === 'bottom' ? H / 2 - h : -h / 2, pad = padK * size, al = l.al || 'left';
  const lines = a.rs.map((r, i) => { const w = r.w * size; return { r, w, x: al === 'center' ? -w / 2 : al === 'right' ? W / 2 - pad - w : -W / 2 + pad, y: y0 + pad * 0.55 + (a.top + i * a.step + (bend < 0 ? a.sag : 0)) * size }; });
  return { size, lines, h, wide: a.wide * size + pad * 2, cap: cap * size, bend, pad, n: lines.length };
}
export const textHeight = l => layText(l).h; 
const isInk = c => c && c !== 'none';
function paintText(g, l, W, H, colors) {
  const T = layText(l, W, H), S = T.size, col = colors || l, ow = col.ow || 0;
  const each = fn => T.lines.forEach((ln, li) => {
    if (T.bend) { // bent lines follow a circle
      const ang = Math.abs(T.bend) * Math.PI, R = Math.max(...T.lines.map(q => q.w), 1) / ang, s = Math.sign(T.bend), mid = ln.x + ln.w / 2, off = ln.y - T.lines[0].y, base = T.lines[0].y;
      for (const it of ln.r.items) { const cx = (it.x + it.w / 2) * S + ln.x - mid, r = R - s * off, a = cx / R * 1; g.save(); g.translate(mid + Math.sin(a) * r, base + s * (R - Math.cos(a) * r)); g.rotate(a * s); g.scale(S, S); g.translate(-it.w / 2, 0); fn(it, li); g.restore(); }
    } else for (const it of ln.r.items) { g.save(); g.translate(ln.x + it.x * S, ln.y); g.scale(S, S); fn(it, li); g.restore(); }
  });
  const put = (it, how) => { if (it.p) how === 'fill' ? g.fill(it.p) : g.stroke(it.p); else { const lw = g.lineWidth; g.scale(0.01, 0.01); g.font = `800 100px ${DEVICE}`; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; if (how === 'fill') g.fillText(it.t, 0, 0); else if (!/\p{Extended_Pictographic}/u.test(it.t)) { g.lineWidth = lw * 100; g.strokeText(it.t, 0, 0); } } };
  if (col.box) { // a marker strip behind every line
    for (const ln of T.lines) { if (!ln.w) continue; const p = T.pad, x = ln.x - p, w = ln.w + 2 * p, y = ln.y - T.cap - p * 0.8, h = T.cap + p * 1.6; g.fillStyle = col.boxc || '#000';
      if (T.bend) { const ang = Math.abs(T.bend) * Math.PI, R = Math.max(...T.lines.map(q => q.w), 1) / ang, s = Math.sign(T.bend), r = R - s * (ln.y - T.lines[0].y) + s * T.cap / 2, a = (ln.w / 2 + p) / R, cy = T.lines[0].y + s * R; g.strokeStyle = g.fillStyle; g.lineCap = 'butt'; g.lineWidth = h; g.beginPath(); g.arc(ln.x + ln.w / 2, cy, r, s > 0 ? -Math.PI / 2 - a : Math.PI / 2 - a, s > 0 ? -Math.PI / 2 + a : Math.PI / 2 + a); g.stroke(); }
      else { g.beginPath(); g.roundRect(x, y, w, h, (col.boxr || 0) / 100 * h / 2); g.fill(); } }
  }
  g.lineJoin = 'round'; g.lineCap = 'round';
  if (ow > 0) { g.strokeStyle = col.oc || '#000'; each(it => { g.lineWidth = ow * 2 / S; put(it, 'stroke'); }); }
  each(it => { if (col.grad) { const c = T.cap / S, f = g.createLinearGradient(0, -c, 0, 0); f.addColorStop(0.1, col.fill); f.addColorStop(0.95, col.fill2 || col.fill); g.fillStyle = f; } else g.fillStyle = col.fill; put(it, 'fill'); });
  return T;
}

// ---------------------------------------------------------------- shapes, marks, badges, icons
const poly = pts => { const p = new Path2D(); pts.forEach((q, i) => (i ? p.lineTo(...q) : p.moveTo(...q))); p.closePath(); return p; };
const spikes = (w, h, n, k, turn = -Math.PI / 2) => poly(Array.from({ length: n * 2 }, (_, i) => { const a = turn + i * Math.PI / n, r = i % 2 ? k : 1; return [Math.cos(a) * r * w / 2, Math.sin(a) * r * h / 2]; }));
export const SHAPES = [['rect', 'Rectangle'], ['round', 'Rounded box'], ['ellipse', 'Circle'], ['slant', 'Slanted bar'], ['tri', 'Triangle'], ['star', 'Star'], ['burst', 'Starburst'], ['bubble', 'Speech bubble'], ['brush', 'Brush stroke'], ['bars', 'Rising bars'], ['days', '30 day grid']].map(([v, t]) => ({ v, t }));
function shapePath(kind, w, h, l) {
  const p = new Path2D(), x = -w / 2, y = -h / 2;
  if (kind === 'ellipse') { p.ellipse(0, 0, w / 2, h / 2, 0, 0, 7); return p; }
  if (kind === 'round') { p.roundRect(x, y, w, h, Math.min(w, h) / 2 * (l.rad ?? 30) / 100); return p; }
  if (kind === 'slant') { const s = Math.min(h * 0.3, w * 0.3); return poly([[x + s, y], [x + w, y], [x + w - s, y + h], [x, y + h]]); }
  if (kind === 'tri') return poly([[0, y], [x + w, y + h], [x, y + h]]);
  if (kind === 'star') return spikes(w, h, 5, 0.42);
  if (kind === 'burst') return spikes(w, h, 18, 0.84);
  if (kind === 'bubble') { const r = Math.min(w, h) * 0.2, b = h * 0.8; p.moveTo(x + r, y); p.lineTo(x + w - r, y); p.quadraticCurveTo(x + w, y, x + w, y + r); p.lineTo(x + w, y + b - r); p.quadraticCurveTo(x + w, y + b, x + w - r, y + b); p.lineTo(x + w * 0.42, y + b); p.lineTo(x + w * 0.2, y + h); p.lineTo(x + w * 0.24, y + b); p.lineTo(x + r, y + b); p.quadraticCurveTo(x, y + b, x, y + b - r); p.lineTo(x, y + r); p.quadraticCurveTo(x, y, x + r, y); p.closePath(); return p; }
  if (kind === 'brush') { const R = rng(11), a = [], b = []; for (let i = 0; i <= 14; i++) { const t = i / 14; a.push([x + w * (0.02 + t * 0.96), y + h * (0.1 + R() * 0.09 - t * 0.05)]); b.unshift([x + w * (t * 0.97), y + h * (0.98 - R() * 0.1 - t * 0.06)]); } return poly([...a, [x + w * 0.995, y + h * 0.24], [x + w * 0.955, y + h * 0.34], [x + w, y + h * 0.5], [x + w * 0.95, y + h * 0.62], [x + w * 0.985, y + h * 0.78], ...b, [x + w * 0.03, y + h * 0.7], [x - w * 0.004, y + h * 0.55], [x + w * 0.035, y + h * 0.4], [x + w * 0.004, y + h * 0.27]]); }
  if (kind === 'bars') { [0.34, 0.5, 0.44, 0.7, 1].forEach((v, i) => p.roundRect(x + w * (i * 0.205), y + h * (1 - v), w * 0.17, h * v, Math.min(w, h) * 0.02)); return p; }
  if (kind === 'days') { const cw = w / 6, ch = h / 5, m = Math.min(cw, ch) * 0.07; for (let i = 0; i < 30; i++) p.roundRect(x + (i % 6) * cw + m, y + Math.floor(i / 6) * ch + m, cw - 2 * m, ch - 2 * m, m * 1.6); return p; }
  p.rect(x, y, w, h); return p;
}
export const MARKS = [['curve', 'Curved arrow'], ['line', 'Straight arrow'], ['loop', 'Looped arrow'], ['block', 'Block arrow'], ['ring', 'Hand-drawn circle'], ['circle', 'Circle'], ['frame', 'Box'], ['under', 'Underline'], ['cross', 'Cross'], ['tick', 'Check mark'], ['bolt', 'Lightning split']].map(([v, t]) => ({ v, t }));
const HEADED = { curve: [[1, 0.86], [0.8, 0.2]], line: [[1, 0.5], [0.5, 0.5]], loop: [[1, 0.8], [0.8, 0.3]] };
function markPath(kind, w, h, lw) {
  const i = lw / 2, X = u => -w / 2 + i + u * (w - lw), Y = v => -h / 2 + i + v * (h - lw), p = new Path2D(); p.closed = false;
  if (kind === 'curve') { p.moveTo(X(0), Y(0.42)); p.bezierCurveTo(X(0.26), Y(-0.16), X(0.86), Y(-0.12), X(1 - 0.06), Y(0.94)); }
  else if (kind === 'line') { p.moveTo(X(0), Y(0.5)); p.lineTo(X(0.99), Y(0.5)); }
  else if (kind === 'loop') { p.moveTo(X(0), Y(0.2)); p.bezierCurveTo(X(0.3), Y(0.95), X(0.72), Y(0.9), X(0.62), Y(0.4)); p.bezierCurveTo(X(0.54), Y(0.02), X(0.28), Y(0.3), X(0.46), Y(0.62)); p.bezierCurveTo(X(0.6), Y(0.86), X(0.84), Y(0.86), X(0.98), Y(0.7)); }
  else if (kind === 'ring') { for (let k = 0; k <= 60; k++) { const t = k / 60, a = -2.2 + t * 7.0, r = 0.965 - t * 0.09; const px = X(0.5 + Math.cos(a) * r / 2), py = Y(0.5 + Math.sin(a) * (r + 0.03 * Math.sin(a * 2)) / 2); k ? p.lineTo(px, py) : p.moveTo(px, py); } }
  else if (kind === 'circle') p.ellipse(0, 0, Math.max(1, w / 2 - i), Math.max(1, h / 2 - i), 0, 0, 7);
  else if (kind === 'frame') p.roundRect(X(0), Y(0), Math.max(1, w - lw), Math.max(1, h - lw), Math.min(w, h) * 0.06);
  else if (kind === 'under') { p.moveTo(X(0), Y(0.42)); p.bezierCurveTo(X(0.3), Y(0.05), X(0.7), Y(0), X(1), Y(0.16)); p.bezierCurveTo(X(0.7), Y(0.34), X(0.4), Y(0.6), X(0.24), Y(1)); p.bezierCurveTo(X(0.42), Y(0.78), X(0.62), Y(0.74), X(0.8), Y(0.78)); }
  else if (kind === 'cross') { p.moveTo(X(0), Y(0)); p.lineTo(X(1), Y(1)); p.moveTo(X(1), Y(0)); p.lineTo(X(0), Y(1)); }
  else if (kind === 'tick') { p.moveTo(X(0), Y(0.56)); p.lineTo(X(0.36), Y(1)); p.lineTo(X(1), Y(0)); }
  if (HEADED[kind]) { const [tip, from] = HEADED[kind], tx = X(tip[0] - (kind === 'line' ? 0 : 0.05)), ty = Y(tip[1] + (kind === 'curve' ? 0.1 : 0)), a = kind === 'curve' ? Math.PI / 2 : kind === 'line' ? 0 : Math.atan2((tip[1] - from[1]) * h * 0.35, (tip[0] - from[0]) * w), s = Math.min(Math.max(lw * 2.3, Math.min(w, h) * 0.26), Math.max(w, h) * 0.5); for (const q of [-1, 1]) { const b = a + Math.PI + q * 0.66; p.moveTo(tx, ty); p.lineTo(tx + Math.cos(b) * s, ty + Math.sin(b) * s); } }
  return p;
}
const filledMark = (kind, w, h) => (kind === 'block' ? poly([[-w / 2, -h * 0.22], [w * 0.08, -h * 0.22], [w * 0.08, -h / 2], [w / 2, 0], [w * 0.08, h / 2], [w * 0.08, h * 0.22], [-w / 2, h * 0.22]]) : kind === 'bolt' ? poly([[w * 0.14, -h / 2], [w * 0.5, -h / 2], [w * 0.06, -h * 0.06], [w * 0.42, -h * 0.06], [-w * 0.14, h / 2], [-w * 0.5, h / 2], [-w * 0.06, h * 0.08], [-w * 0.42, h * 0.08]]) : null);
export const BADGES = [['pill', 'Pill'], ['tag', 'Price tag'], ['burst', 'Starburst'], ['ribbon', 'Ribbon'], ['disc', 'Circle'], ['slant', 'Slanted'], ['box', 'Box']].map(([v, t]) => ({ v, t }));
function badgePath(kind, w, h) {
  const x = -w / 2, y = -h / 2, p = new Path2D();
  if (kind === 'pill') { p.roundRect(x, y, w, h, Math.min(w, h) / 2); return p; } if (kind === 'box') { p.roundRect(x, y, w, h, Math.min(w, h) * 0.12); return p; } if (kind === 'disc') { p.ellipse(0, 0, w / 2, h / 2, 0, 0, 7); return p; }
  if (kind === 'burst') return spikes(w, h, 16, 0.86); if (kind === 'slant') return shapePath('slant', w, h, {});
  if (kind === 'ribbon') return poly([[x, y], [x + w, y], [x + w - h * 0.32, 0], [x + w, y + h], [x, y + h], [x + h * 0.32, 0]]);
  const c = h * 0.34; const q = poly([[x + c, y], [x + w, y], [x + w, y + h], [x + c, y + h], [x, y + h - c], [x, y + c]]); q.moveTo(x + c * 0.85 + h * 0.08, 0); q.arc(x + c * 0.85, 0, h * 0.08, 0, 7, true); return q;
}
const IN = { pill: [0.82, 0.66], tag: [0.66, 0.68], burst: [0.72, 0.56], ribbon: [0.78, 0.7], disc: [0.74, 0.6], slant: [0.74, 0.68], box: [0.84, 0.68] };
export const ICONS = {
  heart: ['Heart', 'M12 21C5 15.500 2 12 2 8.200A5.200 5.200 0 0 1 12 6a5.200 5.200 0 0 1 10 2.200C22 12 19 15.500 12 21Z'], star: ['Star', 'M12 2l3 6.500 7 .9-5.200 4.800L18.200 21 12 17.500 5.800 21l1.400-6.800L2 9.400l7-.9Z'], bolt: ['Lightning', 'M14 1 4 14h7l-2 9 11-14h-7.500Z'],
  fire: ['Flame', 'M12.500 1c1 4 6.500 6.500 6.500 13a7 7 0 0 1-14 0c0-3.500 1.800-5.200 2.800-7.500.8 1 1.400 2 1.700 3.300C11.300 7.500 12.800 4.800 12.500 1Zm-.4 11.500c-.6 1.900-2.600 2.800-2.600 5a2.600 2.600 0 0 0 5.200 0c0-2-1.500-2.900-2.600-5Z'], crown: ['Crown', 'M2 6l5 4.500L12 3l5 7.500L22 6l-2 12H4ZM4 19.500h16V22H4Z'], trophy: ['Trophy', 'M7 2h10v2h4c0 4.500-1.600 7-4.700 7.500A5.500 5.500 0 0 1 13.500 14v3H17v4H7v-4h3.500v-3a5.500 5.500 0 0 1-2.800-2.500C4.600 11 3 8.500 3 4h4Zm0 4H5.200C5.500 7.700 6.100 8.700 7 9.200ZM17 6v3.200c.9-.5 1.500-1.500 1.800-3.200Z'],
  check: ['Check', 'M12 1a11 11 0 1 1 0 22 11 11 0 0 1 0-22Zm5 6.300-6.700 6.900-3-2.900-2 2.100 5 4.800L19.200 9.400Z'], no: ['No', 'M12 1a11 11 0 1 1 0 22 11 11 0 0 1 0-22ZM8.300 6.200 6.200 8.300 9.900 12l-3.700 3.700 2.100 2.100 3.700-3.700 3.700 3.700 2.100-2.100L14.100 12l3.700-3.700-2.100-2.100L12 9.900Z'], clock: ['Clock', 'M12 1a11 11 0 1 1 0 22 11 11 0 0 1 0-22Zm-1.500 5v7l5.600 3.300 1.400-2.400-4-2.300V6Z'], lock: ['Lock', 'M6 10V8a6 6 0 0 1 12 0v2h2v12H4V10Zm3 0h6V8a3 3 0 0 0-6 0Zm1.500 4v4h3v-4Z'],
  bulb: ['Light bulb', 'M12 1a8 8 0 0 1 5 14.200V18H7v-2.800A8 8 0 0 1 12 1ZM8 19.500h8V21l-2 2h-4l-2-2Z'], rocket: ['Rocket', 'M21.500 2.500C15 2.500 10.500 5 8 9L3.500 9.500 1.500 13l4.200.6 4.700 4.700.6 4.200 3.500-2L15 16c4-2.500 6.500-7 6.500-13.500ZM15.500 6.300a2.200 2.200 0 1 1 0 4.400 2.200 2.200 0 0 1 0-4.400ZM4.500 16.500c-2 1-2.500 5-2.500 5s4-.5 5-2.500Z'], music: ['Music', 'M9 3l12-2v15.500a3.700 3.700 0 1 1-3-3.600V7l-6 1v10.500a3.700 3.700 0 1 1-3-3.600Z'], camera: ['Camera', 'M8.500 4h7L17 7h5v13H2V7h5Zm3.500 4.500a4.800 4.800 0 1 0 0 9.600 4.800 4.800 0 0 0 0-9.600Zm0 2.300a2.500 2.500 0 1 1 0 5 2.500 2.500 0 0 1 0-5Z'],
  gift: ['Gift', 'M2 7h4.800C5 4.500 6.500 1.500 9 2c1.500.3 2.500 2 3 3.500C12.500 4 13.500 2.300 15 2c2.500-.5 4 2.500 2.200 5H22v5H2Zm1.500 6.500h7V22h-7Zm10 0h7V22h-7Z'], cart: ['Cart', 'M1 2h4l1 4h17l-3 10H7L4 4.500H1Zm8 16a2.200 2.200 0 1 1 0 4.400A2.200 2.200 0 0 1 9 18Zm9 0a2.200 2.200 0 1 1 0 4.400 2.200 2.200 0 0 1 0-4.400Z'], coin: ['Dollar coin', 'M12 1a11 11 0 1 1 0 22 11 11 0 0 1 0-22Zm-1.200 3.500v1.700C8.600 6.500 7.300 7.800 7.300 9.600c0 4 6.200 2.800 6.200 4.700 0 .7-.7 1.100-1.700 1.100-1.300 0-2.400-.5-3.300-1.200l-1.300 2.200c1 .7 2.200 1.200 3.600 1.400v1.700h2.400v-1.700c2.200-.3 3.600-1.600 3.600-3.600 0-4.100-6.300-3-6.300-4.700 0-.6.6-1 1.500-1 1 0 2 .4 2.800.9l1.200-2.200c-.8-.5-1.700-.9-2.800-1V4.500Z'], pin: ['Map pin', 'M12 1a8 8 0 0 1 8 8c0 5.500-8 14-8 14S4 14.500 4 9a8 8 0 0 1 8-8Zm0 4.700a3.300 3.300 0 1 0 0 6.600 3.300 3.300 0 0 0 0-6.600Z'],
  eye: ['Eye', 'M12 4c5.500 0 9.500 4 11 8-1.500 4-5.500 8-11 8S2.500 16 1 12c1.500-4 5.500-8 11-8Zm0 3a5 5 0 1 0 0 10 5 5 0 0 0 0-10Zm0 2.500a2.500 2.500 0 1 1 0 5 2.500 2.500 0 0 1 0-5Z'], warn: ['Warning', 'M12 1.500 23.500 22H.5ZM10.600 8.500l.5 6.500h1.800l.5-6.500ZM12 16.500a1.500 1.500 0 1 0 0 3 1.500 1.500 0 0 0 0-3Z'], skull: ['Skull', 'M12 1.500c5.500 0 9.500 3.700 9.500 9 0 3-1.300 5.300-3.500 6.700V21h-2.500v-2.500H14V21h-4v-2.500H8.500V21H6v-3.800C3.800 15.800 2.500 13.500 2.500 10.500c0-5.300 4-9 9.500-9ZM8.300 9a2.300 2.300 0 1 0 0 4.600 2.300 2.300 0 0 0 0-4.600Zm7.400 0a2.300 2.300 0 1 0 0 4.600 2.300 2.300 0 0 0 0-4.600ZM12 13l-1.300 2.500h2.600Z'], search: ['Magnifier', 'M10 1.500a8.500 8.500 0 0 1 7 13.300l5.700 5.700-2.700 2.700-5.700-5.700A8.500 8.500 0 1 1 10 1.500ZM10 5a5 5 0 1 0 0 10 5 5 0 0 0 0-10Z'],
};
const iconPaths = {}; const iconPath = k => (iconPaths[k] ||= new Path2D((ICONS[k] || ICONS.star)[1]));
// face stickers drawn here, so they look the same on every device
export const FACES = [['wow', 'Amazed face'], ['laugh', 'Laughing face'], ['love', 'Heart eyes'], ['cool', 'Sunglasses'], ['cry', 'Crying face'], ['angry', 'Angry face'], ['think', 'Unsure face'], ['party', 'Happy face']].map(([v, t]) => ({ v, t }));
function face(g, k, R) {
  g.save(); g.scale(R / 100, R / 100); const O = (c, x, y, a, b = a, r = 0) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, a, b, r, 0, 7); g.fill(); }, L = (c, w, d) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.stroke(new Path2D(d)); }, P = (c, d) => { g.fillStyle = c; g.fill(new Path2D(d)); };
  const top = k === 'angry' ? ['#FF9457', '#E8402B'] : ['#FFE169', '#FFB01F'], f = g.createRadialGradient(-25, -35, 10, 0, 0, 100); f.addColorStop(0, top[0]); f.addColorStop(1, top[1]); O(f, 0, 0, 99); const ink = '#4A2413', heart = 'M0 30C-26 10 -34 -2 -30 -16C-26 -30 -8 -30 0 -14C8 -30 26 -30 30 -16C34 -2 26 10 0 30Z';
  const eye = (x, y, r) => { O('#fff', x, y, r); O(ink, x, y, r * 0.52); O('#fff', x - r * 0.2, y - r * 0.24, r * 0.17); }, mouth = () => { P(ink, 'M-58 10C-30 22 30 22 58 10C54 58 30 74 0 74C-30 74 -54 58 -58 10Z'); P('#fff', 'M-52 16C-28 26 28 26 52 16L48 32C24 40 -24 40 -48 32Z'); O('#F2596B', 0, 64, 26, 10); };
  if (k === 'wow') { eye(-34, -20, 25); eye(34, -20, 25); O(ink, 0, 48, 22, 30); O('#F2596B', 0, 64, 14, 11); L(ink, 8, 'M-54 -62C-44 -72 -28 -72 -18 -64M54 -62C44 -72 28 -72 18 -64'); }
  if (k === 'laugh') { L(ink, 10, 'M-58 -22L-28 -8L-56 4M58 -22L28 -8L56 4'); mouth(); P('#4CC3FF', 'M-66 6C-92 22 -96 50 -78 54C-60 56 -58 30 -66 6ZM66 6C92 22 96 50 78 54C60 56 58 30 66 6Z'); }
  if (k === 'love') { for (const x of [-36, 36]) { g.save(); g.translate(x, -20); g.scale(1.05, 1.05); P('#EF2F4D', heart); g.restore(); } mouth(); }
  if (k === 'cool') { P('#1B1D2A', 'M-86 -34L86 -34L78 6C70 26 24 26 14 0L-14 0C-24 26 -70 26 -78 6Z'); P('rgba(255,255,255,.35)', 'M-70 -26L-46 -26L-62 8L-72 0ZM22 -26L46 -26L30 8L20 0Z'); L(ink, 10, 'M-34 44C-10 62 24 58 44 36'); }
  if (k === 'cry') { L(ink, 9, 'M-56 -14C-46 -4 -30 -4 -20 -14M56 -14C46 -4 30 -4 20 -14M-54 -46L-24 -56M54 -46L24 -56M-28 58C-14 38 14 38 28 58'); P('#4CC3FF', 'M-50 -2L-28 -2L-26 86C-36 92 -52 88 -56 78ZM50 -2L28 -2L26 86C36 92 52 88 56 78Z'); }
  if (k === 'angry') { O('#fff', -34, -8, 18); O('#fff', 34, -8, 18); O(ink, -30, -6, 9); O(ink, 30, -6, 9); L('#5E1408', 12, 'M-62 -44L-14 -20M62 -44L14 -20'); P('#5E1408', 'M-44 58C-30 30 30 30 44 58C30 50 -30 50 -44 58Z'); }
  if (k === 'think') { eye(-32, -14, 20); eye(36, -20, 24); L(ink, 9, 'M-54 -44L-16 -48M16 -64C26 -74 46 -72 56 -60M-24 46C-4 36 18 40 34 50'); }
  if (k === 'party') { L(ink, 11, 'M-58 -10C-50 -32 -28 -32 -20 -10M58 -10C50 -32 28 -32 20 -10'); O('rgba(240,80,60,.35)', -62, 14, 14, 9); O('rgba(240,80,60,.35)', 62, 14, 14, 9); mouth(); }
  g.restore();
}

// ---------------------------------------------------------------- photos
const boxPass = (s, d, W, H, r, A) => { for (let y = 0; y < H; y++) for (let c = 0; c < 4; c++) { let sum = 0; const row = y * W * 4 + c, n = 2 * r + 1; for (let i = -r; i <= r; i++) sum += s[row + Math.min(W - 1, Math.max(0, i)) * 4]; for (let x = 0; x < W; x++) { d[A(x, y, c)] = sum / n; sum += s[row + Math.min(W - 1, x + r + 1) * 4] - s[row + Math.max(0, x - r) * 4]; } } };
// soft blur that works the same in every browser: shrink, three box passes, enlarge
export function blurCanvas(c, r) {
  if (r < 0.6) return c; const q = Math.max(1, r / 5), w = Math.max(2, Math.round(c.width / q)), h = Math.max(2, Math.round(c.height / q)), s = canvasOf(w, h), g = s.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, w, h);
  const im = g.getImageData(0, 0, w, h), px = im.data, n = w * h; let a = new Float32Array(n * 4), b = new Float32Array(n * 4); for (let i = 0; i < n; i++) { const o = i * 4, al = px[o + 3] / 255; a[o] = px[o] * al; a[o + 1] = px[o + 1] * al; a[o + 2] = px[o + 2] * al; a[o + 3] = px[o + 3]; }
  const rr = Math.max(1, Math.round(r / q * 0.6)); for (let k = 0; k < 3; k++) { boxPass(a, b, w, h, rr, (x, y, ch) => (x * h + y) * 4 + ch); boxPass(b, a, h, w, rr, (y, x, ch) => (y * w + x) * 4 + ch); }
  for (let i = 0; i < n; i++) { const o = i * 4, al = a[o + 3] / 255 || 1; px[o] = a[o] / al; px[o + 1] = a[o + 1] / al; px[o + 2] = a[o + 2] / al; px[o + 3] = a[o + 3]; } g.putImageData(im, 0, 0);
  const out = canvasOf(c.width, c.height), og = out.getContext('2d'); og.imageSmoothingQuality = 'high'; og.drawImage(s, 0, 0, c.width, c.height); return out;
}
function adjust(c, bri = 0, con = 0, sat = 0) {
  if (!bri && !con && !sat) return; const g = c.getContext('2d', { willReadFrequently: true }), im = g.getImageData(0, 0, c.width, c.height), d = im.data, k = con >= 0 ? 1 + con / 60 : 1 + con / 130, b = bri * 1.1, s = 1 + sat / 100 * (sat > 0 ? 1.2 : 1);
  const lut = new Float32Array(256); for (let i = 0; i < 256; i++) lut[i] = (i - 128) * k + 128 + b; for (let i = 0; i < d.length; i += 4) { if (!d[i + 3]) continue; const r = lut[d[i]], q = lut[d[i + 1]], u = lut[d[i + 2]], y = 0.299 * r + 0.587 * q + 0.114 * u; d[i] = y + (r - y) * s; d[i + 1] = y + (q - y) * s; d[i + 2] = y + (u - y) * s; } g.putImageData(im, 0, 0);
}
// where the picture lands inside its frame: whole picture standing on the lower edge (contain) or filling the frame (cover)
export function place(l, iw, ih, fw, fh) { const k = (l.fit === 'contain' ? Math.min(fw / iw, fh / ih) : Math.max(fw / iw, fh / ih)) * (l.zoom || 1), w = iw * k, h = ih * k, sx = Math.abs(w - fw) / 2, sy = Math.abs(h - fh) / 2; return { k, w, h, x: (fw - w) / 2 + (l.px || 0) * sx, y: l.fit === 'contain' && h <= fh ? (fh - h) * (1 + Math.min(0, l.py || 0)) : (fh - h) / 2 + (l.py || 0) * sy }; }
export const MASKS = [['none', 'None'], ['round', 'Rounded'], ['circle', 'Circle'], ['slantL', 'Slanted, left'], ['slantR', 'Slanted, right']].map(([v, t]) => ({ v, t }));
const maskPath = (l, w, h) => { const p = new Path2D(); if (l.mask === 'round') p.roundRect(0, 0, w, h, Math.min(w, h) / 2 * (l.rad ?? 20) / 100); else if (l.mask === 'circle') p.ellipse(w / 2, h / 2, w / 2, h / 2, 0, 0, 7); else { const s = Math.min(w * 0.45, h * 0.2); return l.mask === 'slantL' ? poly([[0, 0], [w, 0], [w - s, h], [0, h]]) : poly([[s, 0], [w, 0], [w, h], [0, h]]); } return p; };
const PKEYS = ['src', 'w', 'h', 'fit', 'zoom', 'px', 'py', 'fx', 'fy', 'bri', 'con', 'sat', 'blur', 'mask', 'rad', 'ow', 'oc'];
function photoCanvas(l, k, img, cache) {
  const sig = PKEYS.map(p => l[p]).join('|') + '|' + k.toFixed(4) + '|' + img.width, id = l.id + '@' + k.toFixed(3), hit = cache && cache.get(id); if (hit && hit.sig === sig) { cache.delete(id); cache.set(id, hit); return hit; }
  let q = k; const area = l.w * l.h * k * k, cap = 14e6; if (area > cap) q = k * Math.sqrt(cap / area);
  const w = Math.max(1, l.w * q), h = Math.max(1, l.h * q), o = (l.ow || 0) * q, pad = Math.ceil(o) + 1, make = () => canvasOf(Math.ceil(w) + 2 * pad, Math.ceil(h) + 2 * pad); let c = make(); const g = c.getContext('2d', { willReadFrequently: !!(l.bri || l.con || l.sat) }); g.imageSmoothingQuality = 'high'; g.translate(pad, pad); g.beginPath(); g.rect(0, 0, w, h); g.clip();
  const m = place(l, img.width, img.height, w, h); g.translate(l.fx ? w : 0, l.fy ? h : 0); g.scale(l.fx ? -1 : 1, l.fy ? -1 : 1); g.drawImage(img, m.x, m.y, m.w, m.h);
  adjust(c, l.bri, l.con, l.sat); if (l.blur) c = blurCanvas(c, l.blur * q);
  if (l.mask && l.mask !== 'none') { const n = make(), ng = n.getContext('2d'); ng.translate(pad, pad); ng.fill(maskPath(l, w, h)); ng.globalCompositeOperation = 'source-in'; ng.drawImage(c, -pad, -pad); c = n; }
  if (o > 0.3) { // an even line around whatever is visible
    const sil = canvasOf(c.width, c.height), sg = sil.getContext('2d'); sg.drawImage(c, 0, 0); sg.globalCompositeOperation = 'source-in'; sg.fillStyle = l.oc || '#fff'; sg.fillRect(0, 0, c.width, c.height);
    const n = canvasOf(c.width, c.height), ng = n.getContext('2d'), N = Math.max(16, Math.min(72, Math.round(o * 3.2))); for (const r of o > 14 ? [o * 0.55, o] : [o]) for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2; ng.drawImage(sil, Math.cos(a) * r, Math.sin(a) * r); } ng.drawImage(c, 0, 0); c = n;
  }
  const out = { sig, c, pad, q }; if (cache) { cache.set(id, out); while (cache.size > 40) cache.delete(cache.keys().next().value); } return out;
}
// images: (src, sidePx) -> canvas | null. 'art:name' pictures come from the sample set.
export const pictureFor = (src, side, images) => (src && src.startsWith('art:') ? artImage(src.slice(4), side) : images ? images(src) : null);
export const isCut = src => !!(src && src.startsWith('art:') && ART[src.slice(4)] && ART[src.slice(4)].cut);

// ---------------------------------------------------------------- background
export const PATTERNS = [['none', 'None'], ['rays', 'Rays'], ['burst', 'Comic burst'], ['grid', 'Grid'], ['dots', 'Dots'], ['halftone', 'Halftone'], ['stripes', 'Stripes'], ['waves', 'Waves']].map(([v, t]) => ({ v, t }));
function background(g, b, W, H, k, images, cache) {
  if (!b || b.type === 'none') return; g.fillStyle = b.c1 || '#fff';
  if (b.type === 'grad') { const f = b.round ? g.createRadialGradient(W * (b.cx ?? 0.5), H * (b.cy ?? 0.45), 0, W * (b.cx ?? 0.5), H * (b.cy ?? 0.45), Math.hypot(W, H) * 0.62) : (() => { const a = (b.ang ?? 135) * Math.PI / 180, r = (Math.abs(Math.cos(a)) * W + Math.abs(Math.sin(a)) * H) / 2; return g.createLinearGradient(W / 2 - Math.cos(a) * r, H / 2 - Math.sin(a) * r, W / 2 + Math.cos(a) * r, H / 2 + Math.sin(a) * r); })(); f.addColorStop(0, b.c1); f.addColorStop(1, b.c2 || b.c1); g.fillStyle = f; }
  g.fillRect(0, 0, W, H);
  if (b.type === 'photo') { const img = pictureFor(b.src, Math.max(W, H) * k, images); if (img) { const p = photoCanvas({ id: 'bg', w: W, h: H, src: b.src, fit: 'cover', zoom: b.zoom || 1, px: b.px || 0, py: b.py || 0, fx: b.fx, blur: b.blur || 0, bri: b.bri || 0, sat: b.sat || 0 }, k, img, cache); g.drawImage(p.c, -p.pad / p.q, -p.pad / p.q, p.c.width / p.q, p.c.height / p.q); } if (b.dim) { g.globalAlpha = b.dim / 100; g.fillStyle = b.dimc || '#000'; g.fillRect(0, 0, W, H); g.globalAlpha = 1; } }
  if (b.pat && b.pat !== 'none') {
    const u = Math.min(W, H) / 720 * (b.ps || 100) / 100, cx = W * (b.cx ?? 0.5), cy = H * (b.cy ?? 0.45), R = Math.hypot(W, H); g.save(); g.beginPath(); g.rect(0, 0, W, H); g.clip(); g.globalAlpha = (b.po ?? 20) / 100; g.fillStyle = g.strokeStyle = b.pc || '#fff';
    if (b.pat === 'rays') { const n = Math.max(6, Math.round(16 * 100 / (b.ps || 100))); g.beginPath(); for (let i = 0; i < n; i++) { const a = i * 2 * Math.PI / n + 0.1; g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R); g.lineTo(cx + Math.cos(a + Math.PI / n) * R, cy + Math.sin(a + Math.PI / n) * R); } g.fill(); }
    if (b.pat === 'burst') { const q = rng(9), n = 34; for (const [r, al] of [[0.56, 0.55], [0.42, 1]]) { g.globalAlpha = (b.po ?? 20) / 100 * al; g.beginPath(); for (let i = 0; i < n * 2; i++) { const a = i * Math.PI / n, d = (i % 2 ? r * (0.6 + q() * 0.12) : r * (0.9 + q() * 0.35)) * (b.ps || 100) / 100; g[i ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * d * W, cy + Math.sin(a) * d * W * 0.7); } g.closePath(); g.fill(); } }
    if (b.pat === 'grid') { const s = 60 * u; g.lineWidth = 2.4 * u; g.beginPath(); for (let x = (W / 2) % s; x < W; x += s) { g.moveTo(x, 0); g.lineTo(x, H); } for (let y = (H / 2) % s; y < H; y += s) { g.moveTo(0, y); g.lineTo(W, y); } g.stroke(); }
    if (b.pat === 'dots') { const s = 44 * u; g.beginPath(); for (let y = s / 2; y < H + s; y += s) for (let x = s / 2; x < W + s; x += s) { g.moveTo(x + 6 * u, y); g.arc(x, y, 6 * u, 0, 7); } g.fill(); }
    if (b.pat === 'halftone') { const s = 30 * u; g.beginPath(); let r = 0; for (let y = 0; y < H + s; y += s, r++) for (let x = r % 2 ? s / 2 : 0; x < W + s; x += s) { const t = (x / W + y / H) / 2, d = s * 0.62 * Math.max(0, t * 1.5 - 0.42); if (d > s * 0.05) { g.moveTo(x + d, y); g.arc(x, y, d, 0, 7); } } g.fill(); }
    if (b.pat === 'stripes') { const s = 56 * u; g.beginPath(); for (let x = -H; x < W + H; x += s * 2) { g.moveTo(x, H); g.lineTo(x + H, 0); g.lineTo(x + H + s, 0); g.lineTo(x + s, H); } g.fill(); }
    if (b.pat === 'waves') { g.lineWidth = 9 * u; const s = 58 * u; for (let y = 0; y < H + s; y += s) { g.beginPath(); for (let x = -s; x < W + s * 2; x += s * 2) { if (x === -s) g.moveTo(x, y); g.quadraticCurveTo(x + s / 2, y - s * 0.6, x + s, y); g.quadraticCurveTo(x + s * 1.5, y + s * 0.6, x + s * 2, y); } g.stroke(); } }
    g.restore();
  }
  if (b.vig) { const f = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.hypot(W, H) * 0.56); f.addColorStop(0, 'rgba(0,0,0,0)'); f.addColorStop(1, `rgba(0,0,0,${b.vig / 100})`); g.fillStyle = f; g.fillRect(0, 0, W, H); }
}

// ---------------------------------------------------------------- one layer, drawn from its own centre in design units
function paintLayer(g, l) {
  const { w, h } = l, fill = () => { if (l.grad) { const f = g.createLinearGradient(0, -h / 2, 0, h / 2); f.addColorStop(0, l.fill); f.addColorStop(1, l.fill2 || l.fill); return f; } return l.fill; };
  const edge = (p, rule) => { if (l.ow > 0) { g.lineJoin = 'round'; g.lineWidth = l.ow * 2; g.strokeStyle = l.oc || '#fff'; g.stroke(p); } if (isInk(l.fill)) { g.fillStyle = fill(); g.fill(p, rule || 'nonzero'); } };
  if (l.type === 'text') paintText(g, l, w, h);
  else if (l.type === 'shape') { edge(shapePath(l.kind, w, h, l)); if (l.kind === 'days') { const cw = w / 6, ch = h / 5, n = l.done ?? 12; g.strokeStyle = l.fill2 || '#E2362B'; g.lineCap = 'round'; g.lineWidth = Math.min(cw, ch) * 0.13; for (let i = 0; i < n; i++) { const x = -w / 2 + (i % 6 + 0.5) * cw, y = -h / 2 + (Math.floor(i / 6) + 0.5) * ch, s = Math.min(cw, ch) * 0.24; g.beginPath(); g.moveTo(x - s, y - s); g.lineTo(x + s, y + s); g.moveTo(x + s, y - s); g.lineTo(x - s, y + s); g.stroke(); } } }
  else if (l.type === 'mark') {
    const fp = filledMark(l.kind, w - (l.ow || 0) * 2, h - (l.ow || 0) * 2); if (fp) { edge(fp); return; }
    const lw = l.lw || 20, p = markPath(l.kind, w, h, lw + (l.ow || 0) * 2); g.lineCap = l.kind === 'frame' ? 'butt' : 'round'; g.lineJoin = 'round'; if (l.ow > 0) { g.lineWidth = lw + l.ow * 2; g.strokeStyle = l.oc || '#fff'; g.stroke(p); } g.lineWidth = lw; g.strokeStyle = l.fill; g.stroke(p);
  } else if (l.type === 'badge') { const p = badgePath(l.kind, w - (l.ow || 0) * 2, h - (l.ow || 0) * 2); edge(p, l.kind === 'tag' ? 'evenodd' : 'nonzero'); const [a, b] = IN[l.kind] || IN.pill; g.save(); if (l.kind === 'tag') g.translate(w * 0.11, 0); paintText(g, { t: l.t, font: l.font, up: l.up, al: 'center', auto: true, lh: 0.95 }, w * a, h * b, { fill: l.tc || '#fff', ow: 0 }); g.restore(); }
  else if (l.type === 'icon') { const s = Math.min(w, h) - (l.ow || 0) * 2, q = s / 24; g.save(); g.scale(q, q); g.translate(-12, -12); const p = iconPath(l.kind); if (l.ow > 0) { g.lineJoin = 'round'; g.lineWidth = l.ow * 2 / q; g.strokeStyle = l.oc || '#fff'; g.stroke(p); g.fillStyle = l.oc || '#fff'; g.fill(p); } if (l.grad) { const f = g.createLinearGradient(0, 0, 0, 24); f.addColorStop(0, l.fill); f.addColorStop(1, l.fill2 || l.fill); g.fillStyle = f; } else g.fillStyle = l.fill; g.fill(p, 'evenodd'); g.restore(); }
  else if (l.type === 'face') { const s = Math.min(w, h); if (l.ch) { g.save(); g.scale(s / 120, s / 120); g.font = `100px ${DEVICE}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#000'; g.fillText(l.ch, 0, 8); g.restore(); } else { if (l.ow > 0) { g.fillStyle = l.oc || '#fff'; g.beginPath(); g.arc(0, 0, s / 2, 0, 7); g.fill(); } face(g, l.kind, s / 2 - (l.ow || 0)); } }
}
const scratch = () => (scratch.c ||= canvasOf(2, 2));
const setShadow = (g, l, k) => { const d = (l.sd ?? 10) * k; g.shadowColor = l.sc || '#000000'; if (l.sk === 'hard') { g.shadowBlur = 0; g.shadowOffsetX = g.shadowOffsetY = d * 0.75; } else if (l.sk === 'glow') { g.shadowBlur = (l.sb ?? 30) * k; g.shadowOffsetX = g.shadowOffsetY = 0; } else { g.shadowBlur = (l.sb ?? 30) * k; g.shadowOffsetX = 0; g.shadowOffsetY = d; } };
// doc: { bg, layers }, size: { w, h }, k: output pixels per design unit
export function render(ctx, doc, size, k, { images, cache = null, skip = null, flat = null } = {}) {
  const { w: W, h: H } = size; ctx.save(); ctx.setTransform(k, 0, 0, k, 0, 0); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'; if (flat) { ctx.fillStyle = flat; ctx.fillRect(0, 0, W, H); } background(ctx, doc.bg, W, H, k, images, cache);
  for (const l of doc.layers) {
    if (l.hide || l.id === skip) continue; const has = l.sk && l.sk !== 'none', op = (l.op ?? 100) / 100, rot = (l.rot || 0) * Math.PI / 180;
    if (l.type === 'photo') {
      const img = pictureFor(l.src, Math.max(l.w, l.h) * k * (l.fit === 'contain' ? 1 : 1.3) * (l.zoom || 1), images); if (!img) { ctx.save(); ctx.translate(l.x, l.y); ctx.rotate(rot); ctx.fillStyle = 'rgba(120,130,155,.35)'; ctx.fillRect(-l.w / 2, -l.h / 2, l.w, l.h); ctx.restore(); continue; }
      const p = photoCanvas(l, k, img, cache); ctx.save(); ctx.globalAlpha = op; ctx.translate(l.x, l.y); ctx.rotate(rot); if (has) setShadow(ctx, l, k); ctx.drawImage(p.c, -l.w / 2 - p.pad / p.q, -l.h / 2 - p.pad / p.q, p.c.width / p.q, p.c.height / p.q); ctx.restore(); continue;
    }
    if (!has && op >= 1) { ctx.save(); ctx.translate(l.x, l.y); ctx.rotate(rot); paintLayer(ctx, l); ctx.restore(); continue; }
    const s = scratch(), w = Math.round(W * k), h = Math.round(H * k); if (s.width !== w || s.height !== h) { s.width = w; s.height = h; } const g = s.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, h); g.setTransform(k, 0, 0, k, 0, 0); g.translate(l.x, l.y); g.rotate(rot); paintLayer(g, l);
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = op; if (has) setShadow(ctx, l, k); ctx.drawImage(s, 0, 0); ctx.restore();
  }
  ctx.restore();
}
export function drawn(doc, size, k, opt) { const c = canvasOf(Math.max(1, size.w * k), Math.max(1, size.h * k)); render(c.getContext('2d'), doc, size, k, opt); return c; }
export const freeScratch = () => { if (scratch.c) { scratch.c.width = scratch.c.height = 2; } };
