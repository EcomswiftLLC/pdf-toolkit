// Parts used by both the collage maker and the word cloud: page sizes, tabs, undo history, text outlines, print resolution tags, PDF page.
import { h, icon, canvasOf, toBlob, pdfLib } from './lib.js';
import { loadFace, covers, shape, glyphCmds } from './signature-generator-type.js';

// ---- page sizes. Screen sizes in px, print sizes in inches or mm at 300 dpi
export const SIZES = [
  { id: 'ig', t: 'Instagram square, 1080 × 1080', w: 1080, h: 1080, u: 'px' },
  { id: 'ig45', t: 'Instagram portrait 4:5, 1080 × 1350', w: 1080, h: 1350, u: 'px' },
  { id: 'story', t: 'Story or Reel 9:16, 1080 × 1920', w: 1080, h: 1920, u: 'px' },
  { id: 'wide', t: 'Landscape 16:9, 1920 × 1080', w: 1920, h: 1080, u: 'px' },
  { id: 'pin', t: 'Pinterest 2:3, 1000 × 1500', w: 1000, h: 1500, u: 'px' },
  { id: '4x6', t: 'Print 4 × 6 in', w: 4, h: 6, u: 'in' },
  { id: '5x7', t: 'Print 5 × 7 in', w: 5, h: 7, u: 'in' },
  { id: '8x10', t: 'Print 8 × 10 in', w: 8, h: 10, u: 'in' },
  { id: 'a4', t: 'Print A4, 210 × 297 mm', w: 210, h: 297, u: 'mm' },
  { id: 'letter', t: 'Print Letter, 8.5 × 11 in', w: 8.5, h: 11, u: 'in' },
  { id: 'custom', t: 'Custom size', u: 'px' },
];
export const UNIT = { px: { min: 200, max: 12000 }, in: { min: 1, max: 60 }, mm: { min: 25, max: 1524 } };
const inches = (v, u) => (u === 'mm' ? v / 25.4 : v);
export const customError = c => { const u = UNIT[c.u], bad = v => !(Number(v) >= u.min && Number(v) <= u.max); return bad(c.w) || bad(c.h) ? `Enter a width and height between ${u.min} and ${u.max} ${c.u}.` : ''; };
// -> { w, h, u, print, wIn, hIn, px:[w,h], dpi, capped }
export function pageOf(s, maxPixels = 36e6) {
  let d = SIZES.find(x => x.id === s.size) || SIZES[0], w = d.w, hh = d.h, u = d.u;
  if (d.id === 'custom') { u = s.custom.u; const lim = UNIT[u], fix = v => Math.min(lim.max, Math.max(lim.min, Number(v) || lim.min)); w = fix(s.custom.w); hh = fix(s.custom.h); }
  else if (u !== 'px' && s.land) [w, hh] = [hh, w];
  if (u === 'px') {
    const want = s.double ? 2 : 1, k = Math.min(want, Math.sqrt(maxPixels / (w * hh)));
    return { w, h: hh, u, print: false, px: [Math.round(w * k), Math.round(hh * k)], dpi: 0, capped: k < want - 1e-6, id: d.id };
  }
  const wIn = inches(w, u), hIn = inches(hh, u), dpi = Math.min(300, Math.floor(Math.sqrt(maxPixels / (wIn * hIn))));
  return { w, h: hh, u, print: true, wIn, hIn, px: [Math.max(1, Math.round(wIn * dpi)), Math.max(1, Math.round(hIn * dpi))], dpi, capped: dpi < 300, id: d.id };
}
export const pageName = p => (p.u === 'px' ? `${p.px[0]}x${p.px[1]}` : `${+p.w.toFixed(2)}x${+p.h.toFixed(2)}${p.u}`);
// phones and tablets hold smaller canvases
export const maxPixels = () => (/iP(hone|ad|od)|Android/.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent)) ? 16e6 : 36e6);

// ---- seeded random numbers
export function rng(seed) { let a = (seed >>> 0) || 1; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// ---- tabs with arrow-key support. items [{ id, t, make() }]
let tn = 0;
export function tabs({ label, items, value, onChange }) {
  const base = 'prLt' + (++tn), body = h('div', { class: 'prL-tabbody', role: 'tabpanel', id: base + 'p', tabindex: '-1' });
  let cur = items.some(i => i.id === value) ? value : items[0].id;
  const btns = items.map(it => h('button', { type: 'button', role: 'tab', id: `${base}-${it.id}`, 'aria-controls': base + 'p', onclick: () => go(it.id) }, it.t));
  const bar = h('div', { class: 'prL-tabs', role: 'tablist', 'aria-label': label, onkeydown: e => {
    const i = items.findIndex(x => x.id === cur), j = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: items.length - 1 }[e.key]; if (j === undefined) return;
    e.preventDefault(); const k = (j + items.length) % items.length; go(items[k].id); btns[k].focus();
  } }, btns);
  const draw = () => { btns.forEach((b, i) => { const on = items[i].id === cur; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; }); body.setAttribute('aria-labelledby', `${base}-${cur}`); body.replaceChildren(...[items.find(i => i.id === cur).make()].flat().filter(Boolean)); };
  function go(id) { if (id === cur && body.firstChild) return; cur = id; draw(); if (onChange) onChange(id); }
  draw(); return { el: h('section', { class: 'card prL-panel' }, bar, body), go, redraw: draw, get: () => cur };
}

// ---- undo history over JSON snapshots
export function history(get, set, onState) {
  let list = [JSON.stringify(get())], at = 0, timer = 0;
  const tell = () => onState({ undo: at > 0 || dirty(), redo: at < list.length - 1 });
  const dirty = () => JSON.stringify(get()) !== list[at];
  const flush = () => { clearTimeout(timer); timer = 0; const j = JSON.stringify(get()); if (j !== list[at]) { list = list.slice(0, at + 1); list.push(j); if (list.length > 80) list.shift(); at = list.length - 1; } tell(); };
  const go = d => { flush(); if (at + d < 0 || at + d >= list.length) return false; at += d; set(JSON.parse(list[at])); tell(); return true; };
  return { touch() { clearTimeout(timer); timer = setTimeout(flush, 350); }, flush, undo: () => go(-1), redo: () => go(1), reset() { clearTimeout(timer); list = [JSON.stringify(get())]; at = 0; tell(); } };
}

// phones: a small copy of the picture stays on top once the tab bar has scrolled away
export const watchMini = (box, bar) => new IntersectionObserver(e => { const x = e[e.length - 1]; box.hidden = x.isIntersecting || x.boundingClientRect.top > 0; }).observe(bar);
export const btn = (t, ic, onclick, cls = 'btn btn-quiet btn-sm', attrs = {}) => h('button', { class: cls, type: 'button', onclick, ...attrs }, ic ? icon(ic, 'sm') : null, h('span', {}, t));
export const iconBtn = (label, ic, onclick, attrs = {}) => h('button', { class: 'iconbtn prL-ib', type: 'button', 'aria-label': label, title: label, onclick, ...attrs }, icon(ic, 'sm'));
export const color = ({ label, value, onInput }) => h('label', { class: 'prL-color' }, h('input', { type: 'color', value, oninput: e => onInput(e.target.value) }), h('span', {}, label));
export const luminance = hex => { const n = parseInt(hex.slice(1), 16), f = v => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(n >> 16) + 0.7152 * f((n >> 8) & 255) + 0.0722 * f(n & 255); };
export const contrast = (a, b) => { const x = luminance(a), y = luminance(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };

// ---- fonts and text outlines
export const FALLBACK = '"Segoe UI","Noto Sans","PingFang SC","Hiragino Sans","Microsoft YaHei","Malgun Gothic","Noto Sans Arabic",system-ui,sans-serif';
const faces = new Map();
export async function needFace(file) { if (!faces.get(file)) faces.set(file, await loadFace(file)); return faces.get(file); }
export const faceOf = file => faces.get(file) || null;
// Liberation Sans (already on the site) has Central European, Turkish, Greek and Cyrillic letters that the display fonts lack.
const ALT = 'pdfjs/standard_fonts/LiberationSans-Bold.ttf';
const LEFT = /^[\p{Script=Latin}\p{Script=Greek}\p{Script=Cyrillic}\p{Script=Common}\p{Script=Inherited}]*$/u; // right-to-left and joined scripts need the browser's own text layout
export async function needFaceFor(file, texts) { const f = await needFace(file); if (texts.some(t => !covers(f, t))) { try { await needFace(ALT); } catch (e) { /* a device font is used instead */ } } return f; }
const mctx = () => (mctx.c ||= canvasOf(8, 8).getContext('2d'));
// One line at size 1 em = 1: { w, path(ctx) | null, box } . Letters the font lacks switch the whole line to a device font.
export function line(file, raw, weight = 600) {
  const text = String(raw).normalize('NFC');
  const first = faces.get(file); if (!first) return null; const alt = faces.get(ALT), f = !covers(first, text) && alt && LEFT.test(text) && covers(alt, text) ? alt : first;
  if (covers(f, text) && text.trim()) {
    const sh = shape(f, text), k = 1 / f.em, cmds = [];
    for (const { g, x } of sh.glyphs) for (const c of glyphCmds(f, g)) { if (c[0] === 'Z') { cmds.push(c); continue; } const o = [c[0]]; for (let i = 1; i < c.length; i += 2) o.push((c[i] + x) * k, c[i + 1] * k); cmds.push(o); }
    return { text, alt: f !== first, w: sh.w * k, cmds, asc: f.ot.ascender * k, desc: -f.ot.descender * k };
  }
  const g = mctx(); g.font = `${weight} 100px ${FALLBACK}`; const m = g.measureText(text);
  return { text, w: m.width / 100, cmds: null, weight, asc: 0.95, desc: 0.28, ink: [-m.actualBoundingBoxLeft / 100, -m.actualBoundingBoxAscent / 100, m.actualBoundingBoxRight / 100, m.actualBoundingBoxDescent / 100] };
}
export function trace(g, cmds) { g.beginPath(); for (const c of cmds) c[0] === 'M' ? g.moveTo(c[1], c[2]) : c[0] === 'L' ? g.lineTo(c[1], c[2]) : c[0] === 'Q' ? g.quadraticCurveTo(c[1], c[2], c[3], c[4]) : c[0] === 'C' ? g.bezierCurveTo(c[1], c[2], c[3], c[4], c[5], c[6]) : g.closePath(); }
// draws a line with its baseline start at x, y
export function drawLine(g, l, x, y, size, fill) {
  g.save(); g.translate(x, y); g.fillStyle = fill;
  if (l.cmds) { g.scale(size, size); trace(g, l.cmds); g.fill(); }
  else { g.font = `${l.weight || 600} ${size}px ${FALLBACK}`; g.textBaseline = 'alphabetic'; g.textAlign = 'left'; g.fillText(l.text, 0, 0); }
  g.restore();
}
export function cmdBounds(cmds) { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const c of cmds) for (let i = 1; i < c.length; i += 2) { x0 = Math.min(x0, c[i]); x1 = Math.max(x1, c[i]); y0 = Math.min(y0, c[i + 1]); y1 = Math.max(y1, c[i + 1]); } return [x0, y0, x1, y1]; }

// ---- write the print resolution into JPG and PNG files so they open at their real size
export async function withDpi(blob, dpi) {
  if (!dpi) return blob; const b = new Uint8Array(await blob.arrayBuffer());
  if (b[0] === 0xFF && b[1] === 0xD8) {
    if (b[2] === 0xFF && b[3] === 0xE0 && b[6] === 0x4A) { b[13] = 1; b[14] = b[16] = dpi >> 8; b[15] = b[17] = dpi & 255; return new Blob([b], { type: 'image/jpeg' }); }
    return new Blob([b.slice(0, 2), new Uint8Array([0xFF, 0xE0, 0, 16, 0x4A, 0x46, 0x49, 0x46, 0, 1, 1, 1, dpi >> 8, dpi & 255, dpi >> 8, dpi & 255, 0, 0]), b.slice(2)], { type: 'image/jpeg' });
  }
  const c = new Uint8Array(21), v = new DataView(c.buffer), ppm = Math.round(dpi / 0.0254); v.setUint32(0, 9); c.set([0x70, 0x48, 0x59, 0x73], 4); v.setUint32(8, ppm); v.setUint32(12, ppm); c[16] = 1;
  let crc = -1; for (let i = 4; i < 17; i++) { crc ^= c[i]; for (let k = 0; k < 8; k++) crc = crc & 1 ? (crc >>> 1) ^ 0xEDB88320 : crc >>> 1; } v.setUint32(17, (crc ^ -1) >>> 0);
  return new Blob([b.slice(0, 33), c, b.slice(33)], { type: 'image/png' }); // straight after the image header
}
export async function imagePdf(jpg, wIn, hIn, title) {
  const { PDFDocument } = await pdfLib(), doc = await PDFDocument.create(), im = await doc.embedJpg(await jpg.arrayBuffer()), w = wIn * 72, hh = hIn * 72;
  doc.setTitle(title); doc.addPage([w, hh]).drawImage(im, { x: 0, y: 0, width: w, height: hh });
  return new Blob([await doc.save()], { type: 'application/pdf' });
}
export { toBlob };

// ---- the page-size controls both tools share
export function sizeControls(s, { select, field, seg, check }, changed, extra = '') {
  const box = h('div', { class: 'prL-stack' });
  const draw = focus => {
    const d = SIZES.find(x => x.id === s.size) || SIZES[0], kids = [];
    const sel = select({ label: 'Page size', value: s.size, choices: SIZES.map(x => ({ v: x.id, t: x.t })), onInput: v => { s.size = v; draw(true); changed(); } }); kids.push(sel.el);
    if (d.id === 'custom') {
      const err = () => { const m = customError(s.custom); w.error(m); }, set = k => v => { s.custom[k] = v; err(); if (!customError(s.custom)) changed(); };
      const w = field({ label: 'Width', type: 'number', value: s.custom.w, min: 0, step: 'any', onInput: set('w') }), hh = field({ label: 'Height', type: 'number', value: s.custom.h, min: 0, step: 'any', onInput: set('h') });
      const un = select({ label: 'Unit', value: s.custom.u, choices: [{ v: 'px', t: 'Pixels' }, { v: 'in', t: 'Inches' }, { v: 'mm', t: 'Millimeters' }], onInput: v => {
        const from = s.custom.u, to = v, toIn = x => (from === 'px' ? x / 300 : inches(x, from)), out = x => (to === 'px' ? Math.round(x * 300) : to === 'mm' ? Math.round(x * 25.4) : +x.toFixed(2));
        s.custom = { w: out(toIn(Number(s.custom.w) || 1)), h: out(toIn(Number(s.custom.h) || 1)), u: to }; draw(); changed();
      } });
      kids.push(h('div', { class: 'prL-3' }, w.el, hh.el, un.el)); err();
    } else if (d.u !== 'px') kids.push(seg({ label: 'Orientation', value: s.land ? 'l' : 'p', choices: [{ v: 'p', t: 'Portrait' }, { v: 'l', t: 'Landscape' }], onInput: v => { s.land = v === 'l'; changed(); } }).el);
    const px = d.id === 'custom' ? s.custom.u === 'px' : d.u === 'px';
    if (px && extra === 'double') kids.push(check({ label: 'Save at double resolution', value: s.double, onInput: v => { s.double = v; changed(); } }).el);
    box.replaceChildren(...kids); if (focus) sel.input.focus();
  };
  draw(); return box;
}

export const FONTS = [
  ['league-spartan-700', 'League Spartan'], ['jost-500', 'Jost'], ['space-grotesk-700', 'Space Grotesk'], ['oswald-600', 'Oswald'], ['bebas-neue-400', 'Bebas Neue'], ['anton-400', 'Anton'], ['archivo-black-400', 'Archivo Black'],
  ['fraunces-600', 'Fraunces'], ['playfair-display-700', 'Playfair Display'], ['dm-serif-display-400', 'DM Serif Display'], ['abril-fatface-400', 'Abril Fatface'], ['lora-600', 'Lora'], ['cormorant-garamond-600', 'Cormorant Garamond'],
  ['fredoka-600', 'Fredoka'], ['baloo-2-700', 'Baloo'], ['caveat-700', 'Caveat'], ['dancing-script-600', 'Dancing Script'], ['pacifico-400', 'Pacifico'],
].map(([f, t]) => ({ v: f + '-normal.woff', t }));
