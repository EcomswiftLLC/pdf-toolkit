// Collage drawing: one set of steps for the small preview and for the full-size file.
import { canvasOf } from './lib.js';
import { drawLine, faceOf, line, trace } from './collage-maker-shared.js';
import { fitCmds, gridsFor, mosaic, place, scatter, shapeCells, shapeCmds, leaves } from './collage-maker-layouts.js';

export const FILTERS = [
  { v: 'none', t: 'Original' }, { v: 'mono', t: 'Black and white' }, { v: 'noir', t: 'Strong black and white' }, { v: 'sepia', t: 'Sepia' }, { v: 'warm', t: 'Warm' }, { v: 'cool', t: 'Cool' }, { v: 'fade', t: 'Faded print' }, { v: 'vivid', t: 'Vivid' },
];
const sat = s => { const [a, b, c] = [0.2126 * (1 - s), 0.7152 * (1 - s), 0.0722 * (1 - s)]; return [a + s, b, c, 0, a, b + s, c, 0, a, b, c + s, 0]; };
const con = (m, c, o = 0) => m.map((v, i) => (i % 4 === 3 ? v * c + 128 * (1 - c) + o : v * c));
const MATRIX = {
  mono: sat(0), noir: con(sat(0), 1.38, -4), sepia: con([0.393, 0.769, 0.189, -8, 0.349, 0.686, 0.168, -10, 0.272, 0.534, 0.131, -6], 0.95), warm: con([1.08, 0.03, 0, 6, 0.02, 1.0, 0, 2, 0, 0, 0.86, 0], 1.03),
  cool: con([0.9, 0, 0.02, 0, 0, 1, 0.02, 1, 0.02, 0.03, 1.08, 6], 1.03), fade: con(sat(0.72), 0.78, 14), vivid: con(sat(1.38), 1.1),
};
export function applyFilter(c, name, strength) {
  const m0 = MATRIX[name]; if (!m0 || !strength) return c; const k = strength / 100, id = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0], m = m0.map((v, i) => id[i] + (v - id[i]) * k), g = c.getContext('2d'), step = Math.max(1, Math.floor(4e6 / c.width));
  for (let y = 0; y < c.height; y += step) { // in strips, so a large photo does not need one huge block of memory
    const im = g.getImageData(0, y, c.width, Math.min(step, c.height - y)), d = im.data;
    for (let i = 0; i < d.length; i += 4) { const r = d[i], gr = d[i + 1], b = d[i + 2]; d[i] = m[0] * r + m[1] * gr + m[2] * b + m[3]; d[i + 1] = m[4] * r + m[5] * gr + m[6] * b + m[7]; d[i + 2] = m[8] * r + m[9] * gr + m[10] * b + m[11]; }
    g.putImageData(im, 0, y);
  }
  return c;
}

const rr = (g, x, y, w, h, r) => { r = Math.max(0, Math.min(r, w / 2, h / 2)); g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
export const aspectOf = p => (p.q % 2 ? p.ih / p.iw : p.iw / p.ih);

// How a photo sits in a frame w x h: scale of the source, and how far it can move
export function fitOf(p, w, h) {
  const t = p.tilt * Math.PI / 180, c = Math.abs(Math.cos(t)), s = Math.abs(Math.sin(t)), iw = p.q % 2 ? p.ih : p.iw, ih = p.q % 2 ? p.iw : p.ih, nw = w * c + h * s, nh = w * s + h * c;
  const k = (p.whole ? Math.min(w / (iw * c + ih * s), h / (iw * s + ih * c)) : Math.max(nw / iw, nh / ih)) * p.z; return { k, mx: Math.max(0, (iw * k - nw) / 2), my: Math.max(0, (ih * k - nh) / 2), t };
}
// img covers the whole photo at any resolution
export function drawPhoto(g, img, p, x, y, w, h) {
  const f = fitOf(p, w, h), dw = p.iw * f.k, dh = p.ih * f.k; let src = img;
  if (dw < img.width * 0.5 && img.width > 600) { const k = Math.max(dw * 2 / img.width, 0.1), t = canvasOf(Math.max(1, img.width * k), Math.max(1, img.height * k)), tg = t.getContext('2d'); tg.imageSmoothingQuality = 'high'; tg.drawImage(img, 0, 0, t.width, t.height); src = t; }
  g.save(); g.translate(x + w / 2, y + h / 2); g.rotate(f.t); g.translate(-p.px * f.mx, -p.py * f.my); g.scale(p.fx ? -1 : 1, p.fy ? -1 : 1); g.rotate(p.q * Math.PI / 2 * (p.fx !== p.fy ? -1 : 1)); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(src, -dw / 2, -dh / 2, dw, dh); g.restore();
}

// ---- layout of the whole page in page pixels
const FONTW = 600;
export function textLines(t) { return String(t.t || '').split('\n').slice(0, 6).map(x => line(t.font, x, FONTW)); }
function textBlock(t, W, maxW, u) {
  const ls = textLines(t); if (ls.some(l => !l) || !ls.some(l => l.text.trim())) return null;
  let size = t.size * u * 10, widest = Math.max(...ls.map(l => l.w)) * size; if (widest > maxW) { size *= maxW / widest; widest = maxW; }
  const lh = size * 1.18; return { t, ls, size, w: widest, h: lh * ls.length, lh };
}
export function compute(s, photos, W, H) {
  const u = Math.min(W, H) / 1000, n = photos.length, m = s.margin * u, texts = []; let x = m, y = m, w = W - 2 * m, h = H - 2 * m; const over = [];
  for (const t of s.texts) {
    const b = textBlock(t, W, W - 2 * Math.max(m, 24 * u), u); if (!b) continue;
    if (t.at === 'over') { b.cx = t.x * W; b.cy = t.y * H; over.push(b); continue; }
    const pad = Math.max(14 * u, b.size * 0.35), full = b.h + pad * (m > 20 * u ? 1 : 2); b.cx = t.al === 'l' ? Math.max(m, 24 * u) + b.w / 2 : t.al === 'r' ? W - Math.max(m, 24 * u) - b.w / 2 : W / 2;
    if (h - full < H * 0.25) { b.cy = t.at === 'above' ? H * 0.1 : H * 0.9; over.push(b); continue; }
    if (t.at === 'above') { b.cy = y + (full - pad) / 2 - (m > 20 * u ? 0 : -pad / 2); y += full; } else b.cy = y + h - (full - pad) / 2 - (m > 20 * u ? 0 : pad / 2);
    h -= full; texts.push(b);
  }
  const o = { W, H, u, cells: [], divs: [], path: null, texts: [...texts, ...over], box: { x, y, w, h }, gap: s.gap * u, shapeError: '' }; if (!n) return o;
  if (s.style === 'grid' || s.style === 'mosaic') {
    let tree = s.tree && leaves(s.tree) === n && s.treeKey === treeKey(s, photos, w / h) ? s.tree : null;
    if (!tree) { tree = freshTree(s, photos, w / h); s.tree = tree; s.treeKey = treeKey(s, photos, w / h); }
    const r = place(tree, x, y, w, h, o.gap); o.divs = r.divs; o.cells = r.cells.map((c, i) => ({ ...c, i, rad: s.radius * u }));
  } else if (s.style === 'scatter') {
    o.cells = scatter(photos, w, h, s.seed, s.spread / 100, s.printSize / 100).map((c, i) => {
      const p = photos[i], a = Math.min(2.2, Math.max(0.45, aspectOf(p))), z = c.size * (s.printSize / 100) * (p.sk || 1), fw = z * Math.sqrt(a), fh = z / Math.sqrt(a), b = s.print === 'none' ? 0 : z * 0.045, foot = s.print === 'polaroid' ? z * 0.17 : b;
      return { x: x + c.x * w - fw / 2, y: y + c.y * h - fh / 2, w: fw, h: fh, i, r: c.r, rad: s.print === 'none' ? s.radius * u : 0, frame: b, foot, order: p.o || 0 };
    });
  } else {
    const cmds = shapeCmds(s.shape, s.shape === 'text' ? s.word : ''); if (!cmds) { o.shapeError = faceOf('archivo-black-400-normal.woff') ? 'Type a letter, number or short word in Latin letters.' : 'Loading the shape letters.'; return o; }
    o.path = fitCmds(cmds, x, y, w, h); const cs = shapeCells(o.path, n, o.gap, s.fine); o.cells = cs.map((c, i) => ({ ...c, i: i % n, rad: s.radius * u * 0.5, rep: i >= n }));
  }
  return o;
}
export const treeKey = (s, photos, a) => (s.style === 'grid' ? `g:${s.layout}:${photos.length}` : `m:${s.seed}:${photos.map(p => p.id).sort().join()}:${a.toFixed(1)}`);
export function freshTree(s, photos, a) {
  if (s.style === 'mosaic') return mosaic(photos.map(aspectOf), a, s.seed);
  const l = gridsFor(photos.length, a), f = l.find(g => g.id === s.layout) || l[0]; return f ? f.tree : 1;
}

// ---- background
export function blurred(img, W, H, amount) {
  const k = 220 / Math.max(W, H), w = Math.max(8, Math.round(W * k)), h = Math.max(8, Math.round(H * k)), c = canvasOf(w, h), g = c.getContext('2d', { willReadFrequently: true }), z = Math.max(w / img.width, h / img.height) * 1.08;
  g.imageSmoothingQuality = 'high'; g.drawImage(img, (w - img.width * z) / 2, (h - img.height * z) / 2, img.width * z, img.height * z);
  const im = g.getImageData(0, 0, w, h), r = Math.max(1, Math.round(amount / 100 * 16)); let a = im.data, b = new Uint8ClampedArray(a.length);
  const pass = (src, dst, len, lines, st, ls) => { for (let l = 0; l < lines; l++) for (let ch = 0; ch < 3; ch++) { let sum = 0; const at = i => src[l * ls + Math.min(len - 1, Math.max(0, i)) * st + ch]; for (let i = -r; i <= r; i++) sum += at(i); for (let i = 0; i < len; i++) { dst[l * ls + i * st + ch] = sum / (2 * r + 1); sum += at(i + r + 1) - at(i - r); } } };
  for (let i = 3; i < b.length; i += 4) b[i] = 255; for (let q = 0; q < 3; q++) { pass(a, b, w, h, 4, w * 4); pass(b, a, h, w, w * 4, 4); }
  g.putImageData(im, 0, 0); return c;
}
export function drawBg(g, s, W, H, bgImg) {
  if (s.bg === 'none') return; g.save();
  if (s.bg === 'grad') { const a = s.angle * Math.PI / 180, dx = Math.sin(a), dy = -Math.cos(a), l = (Math.abs(W * dx) + Math.abs(H * dy)) / 2, gr = g.createLinearGradient(W / 2 - dx * l, H / 2 - dy * l, W / 2 + dx * l, H / 2 + dy * l); gr.addColorStop(0, s.c1); gr.addColorStop(1, s.c2); g.fillStyle = gr; } else g.fillStyle = s.c1;
  g.fillRect(0, 0, W, H); if (s.bg === 'blur' && bgImg) { const b = blurred(bgImg, W, H, s.blur); g.imageSmoothingQuality = 'high'; g.drawImage(b, 0, 0, W, H); } g.restore();
}

const shade = (g, s, u, k = 1) => { const v = s.shadow / 100; if (!v) return; g.shadowColor = `rgba(16,22,40,${0.2 + v * 0.35})`; g.shadowBlur = (6 + v * 46) * u * k; g.shadowOffsetY = (2 + v * 18) * u * k; };
// draws one photo cell. img: decoded photo. raw: the filter still has to be applied
export function drawCell(g, s, o, c, p, img, { raw = true } = {}) {
  const u = o.u, bw = s.border * u; g.save();
  if (c.r) { g.translate(c.x + c.w / 2, c.y + c.h / 2); g.rotate(c.r * Math.PI / 180); g.translate(-c.x - c.w / 2, -c.y - c.h / 2); }
  if (c.frame !== undefined) { // a print lying on the page
    const f = c.frame, out = [c.x - f, c.y - f, c.w + 2 * f, c.h + f + c.foot]; g.save(); shade(g, s, u); g.fillStyle = f ? s.paper : '#ffffff'; rr(g, ...out, f ? f * 0.12 : c.rad); g.fill(); g.restore();
  } else if (s.shadow && !o.path) { g.save(); shade(g, s, u); g.fillStyle = s.bg === 'none' ? '#ffffff' : s.border ? s.borderColor : '#ffffff'; rr(g, c.x + 0.5, c.y + 0.5, c.w - 1, c.h - 1, c.rad); g.fill(); g.restore(); }
  const need = raw && s.filter !== 'none' && s.strength && !p.keep;
  g.save(); rr(g, c.x, c.y, c.w, c.h, c.rad); g.clip();
  if (p.whole) { g.fillStyle = s.paper; g.fillRect(c.x, c.y, c.w, c.h); }
  if (need) { const t = canvasOf(Math.max(1, Math.ceil(c.w)), Math.max(1, Math.ceil(c.h))); drawPhoto(t.getContext('2d', { willReadFrequently: true }), img, p, 0, 0, t.width, t.height); applyFilter(t, s.filter, s.strength); g.drawImage(t, c.x, c.y, c.w, c.h); t.width = t.height = 1; }
  else drawPhoto(g, img, p, c.x, c.y, c.w, c.h);
  g.restore();
  if (bw && c.frame === undefined) { g.lineWidth = bw; g.strokeStyle = s.borderColor; rr(g, c.x + bw / 2, c.y + bw / 2, c.w - bw, c.h - bw, Math.max(0, c.rad - bw / 2)); g.stroke(); }
  if (p.cap && !c.rep) caption(g, s, c, p, u); g.restore();
}
function caption(g, s, c, p, u) {
  const l = line(s.capFont, p.cap, FONTW); if (!l) return; const pol = c.frame !== undefined && s.print === 'polaroid', room = c.w * (pol ? 0.96 : 0.88), base = pol ? c.foot * 0.52 : Math.min(c.h * 0.16, Math.max(26 * u, Math.min(c.w, c.h) * 0.085)), size = Math.min(base, room / l.w);
  if (pol) { drawLine(g, l, c.x + (c.w - l.w * size) / 2, c.y + c.h + c.foot * 0.56 + size * 0.3, size, '#2A2F3D'); return; }
  const hh = size * 2.6, gr = g.createLinearGradient(0, c.y + c.h - hh, 0, c.y + c.h); gr.addColorStop(0, 'rgba(12,16,28,0)'); gr.addColorStop(1, 'rgba(12,16,28,.78)');
  g.save(); rr(g, c.x, c.y, c.w, c.h, c.rad); g.clip(); g.fillStyle = gr; g.fillRect(c.x, c.y + c.h - hh, c.w, hh); g.restore(); drawLine(g, l, c.x + (c.w - l.w * size) / 2, c.y + c.h - size * 0.62, size, '#ffffff');
}
export function drawTexts(g, o) {
  for (const b of o.texts) {
    const { t, ls, size, lh } = b, top = b.cy - b.h / 2; g.save();
    if (t.at === 'over' && t.back === 'label') { g.fillStyle = t.backColor; rr(g, b.cx - b.w / 2 - size * 0.45, top - size * 0.22, b.w + size * 0.9, b.h + size * 0.44, size * 0.14); g.fill(); }
    if (t.at === 'over' && t.back === 'shadow') { g.shadowColor = 'rgba(10,14,26,.6)'; g.shadowBlur = size * 0.35; g.shadowOffsetY = size * 0.05; }
    ls.forEach((l, i) => { const lw = l.w * size, x = t.al === 'l' ? b.cx - b.w / 2 : t.al === 'r' ? b.cx + b.w / 2 - lw : b.cx - lw / 2; drawLine(g, l, x, top + lh * i + lh / 2 + size * (l.asc - l.desc) / 2, size, t.color); }); g.restore();
  }
}
// getImg(photo) -> image or a promise of one. done(i) after each cell
export async function render(g, s, photos, o, { getImg, bgImg, raw = true, done, sync }) {
  drawBg(g, s, o.W, o.H, bgImg); const cells = [...o.cells]; if (s.style === 'scatter') cells.sort((a, b) => a.order - b.order || a.i - b.i); else cells.sort((a, b) => a.i - b.i);
  if (o.path) {
    if (s.shadow) { // soft shadow of the whole shape, drawn from a small copy
      const k = Math.min(1, 900 / Math.max(o.W, o.H)), t = canvasOf(o.W * k, o.H * k), tg = t.getContext('2d'); tg.scale(k, k); trace(tg, o.path); tg.clip(); tg.fillStyle = '#8A8F9C'; for (const c of cells) { rr(tg, c.x + o.u, c.y + o.u, c.w - 2 * o.u, c.h - 2 * o.u, c.rad); tg.fill(); }
      g.save(); shade(g, s, o.u); g.drawImage(t, 0, 0, o.W, o.H); g.restore();
    }
    g.save(); trace(g, o.path); g.clip();
  }
  let last = null, img = null, n = 0;
  for (const c of cells) { const p = photos[c.i]; if (last !== p) { if (img && img.close) img.close(); img = sync ? getImg(p) : await getImg(p); last = p; } if (img) drawCell(g, s, o, c, p, img, { raw }); if (done) await done(++n, cells.length); }
  if (img && img.close) img.close(); if (o.path) g.restore(); drawTexts(g, o);
}
// Which photos would print soft or be stretched. page from pageOf(), o computed at the final size
export function lowRes(o, photos, page, scale) { // scale: final pixels per pixel of this drawing
  const bad = new Map();
  for (const c of o.cells) { const k = fitOf(photos[c.i], c.w, c.h).k * scale, v = page.print ? page.dpi / k : 1 / k; if (v < (page.print ? 150 : 0.62) && !(bad.get(c.i) <= v)) bad.set(c.i, v); }
  return bad;
}
