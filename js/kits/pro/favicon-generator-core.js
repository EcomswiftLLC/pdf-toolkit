// Favicon drawing and files. Every size is drawn from the source on its own, never scaled up from a small one.
import { canvasOf, toBlob, userError } from './lib.js';
import { contrastRatio } from '../qr-core.js';
import { line, bounds, mapCmds } from './business-card-maker-type.js';

const F = (id, name, weights, d) => ({ id, name, weights, d: d || weights[weights.length - 1] });
export const FONTS = [
  F('manrope', 'Manrope', [400, 600, 800]), F('outfit', 'Outfit', [300, 500, 700]), F('space-grotesk', 'Space Grotesk', [400, 500, 700]), F('sora', 'Sora', [400, 600, 800]), F('unbounded', 'Unbounded', [400, 600, 800]), F('syne', 'Syne', [500, 700, 800]),
  F('archivo-black', 'Archivo Black', [400]), F('oswald', 'Oswald', [400, 500, 700]), F('baloo-2', 'Baloo 2', [500, 700, 800]), F('playfair-display', 'Playfair Display', [500, 700, 900]), F('fraunces', 'Fraunces', [400, 600, 900]), F('bodoni-moda', 'Bodoni Moda', [500, 700, 900]),
  F('libre-baskerville', 'Libre Baskerville', [400, 700]), F('dm-serif-display', 'DM Serif Display', [400]), F('abril-fatface', 'Abril Fatface', [400]), F('jetbrains-mono', 'JetBrains Mono', [400, 600, 800]), F('pacifico', 'Pacifico', [400]), F('caveat', 'Caveat', [500, 700]),
];
export const WEIGHTS = { 300: 'Light', 400: 'Regular', 500: 'Medium', 600: 'Semibold', 700: 'Bold', 800: 'Extra bold', 900: 'Black' };
export const fontFile = s => { const f = FONTS.find(x => x.id === s.font) || FONTS[0]; return `${f.id}-${f.weights.includes(+s.weight) ? s.weight : f.d}-normal.woff`; };

// Solid symbols on a 24 unit grid, filled with the even-odd rule
export const ICONS = [
  ['bolt', 'Lightning', 'M13.6 1.5 4 13.6h6.3L9 22.500 19.800 9.600h-6.500z'],
  ['star', 'Star', 'm12 1.800 3.050 6.500 7.100.93-5.230 4.900 1.350 7.070L12 17.720 5.730 21.200l1.350-7.070L1.850 9.230l7.100-.93z'],
  ['heart', 'Heart', 'M12 21.300C6.200 17 2 13.200 2 8.500 2 5.300 4.500 3 7.400 3 9.300 3 11 4 12 5.600 13 4 14.700 3 16.600 3 19.500 3 22 5.300 22 8.500c0 4.700-4.200 8.500-10 12.800z'],
  ['home', 'House', 'M12 2.200 1.800 11h2.900v10.300h5.200v-6.200h4.200v6.200h5.200V11h2.900z'],
  ['leaf', 'Leaf', 'M20.800 3.200C11 2.700 4 6.300 4 13.200c0 1.700.5 3.200 1.300 4.400L2.600 20.400l1.500 1.400 2.700-2.700c1.200.8 2.700 1.200 4.300 1.200 7.400 0 10.200-7.300 9.700-17.100zM8.100 16l8.200-8.200-1.200-1.200-8.300 8.200c-.3-5 3.600-8.300 11.800-8.300-.3 8-3.300 11.600-7.700 11.600-1 0-2-.8-2.800-2.100z'],
  ['drop', 'Drop', 'M12 1.800s7.600 8.300 7.600 13a7.600 7.600 0 0 1-15.200 0c0-4.700 7.600-13 7.600-13z'],
  ['sun', 'Sun', 'M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10zM10.700 1h2.600v3.700h-2.600zM10.700 19.300h2.600V23h-2.600zM1 10.700h3.700v2.600H1zM19.300 10.700H23v2.600h-3.700zM3.300 5.140 5.140 3.300l2.620 2.620-1.840 1.840zM16.240 18.080l1.840-1.840 2.620 2.620-1.840 1.840zM3.300 18.860l2.620-2.620 1.840 1.840L5.140 20.700zM16.240 5.920l2.620-2.620 1.840 1.840-2.620 2.620z'],
  ['moon', 'Moon', 'M20.900 14.700A9.600 9.600 0 0 1 9.300 3.100 9.600 9.600 0 1 0 20.900 14.700z'],
  ['bag', 'Shopping bag', 'M7.300 7.500V6.700a4.700 4.700 0 0 1 9.400 0v.8h3.500l1.100 14.300H2.700L3.800 7.500zM9.500 7.500h5v-.8a2.500 2.500 0 0 0-5 0z'],
  ['cup', 'Cup', 'M3 5h14.500v2h1.300a4 4 0 0 1 0 8h-1.600A6.200 6.200 0 0 1 11.300 19H9.200A6.200 6.200 0 0 1 3 12.800zM17.500 9.300v3.400h1.100a1.700 1.700 0 0 0 0-3.400zM3 20.300h14.500v1.900H3z'],
  ['camera', 'Camera', 'M8.600 3.500h6.800l1.700 2.700h3.100A1.800 1.800 0 0 1 22 8v10.700a1.800 1.800 0 0 1-1.800 1.800H3.800A1.800 1.800 0 0 1 2 18.700V8a1.800 1.800 0 0 1 1.800-1.800h3.100zM12 8.300a4.800 4.800 0 1 0 0 9.600 4.800 4.800 0 0 0 0-9.600zM12 10.500a2.600 2.600 0 1 1 0 5.200 2.600 2.600 0 0 1 0-5.200z'],
  ['music', 'Music note', 'M8 3.900 20.500 1.800v14.600a3.700 3.300 0 1 1-2.500-3.100V7.500L10.500 8.800v10.300A3.700 3.300 0 1 1 8 16z'],
  ['book', 'Open book', 'M11.100 5.300C9 3.900 5.700 3.300 2 3.500v15.200c3.700-.2 7 .4 9.100 1.900zM12.900 5.300C15 3.900 18.300 3.300 22 3.500v15.200c-3.700-.2-7 .4-9.100 1.900z'],
  ['chat', 'Speech bubble', 'M4.500 3h15A2.500 2.500 0 0 1 22 5.500v9a2.500 2.500 0 0 1-2.500 2.500h-6.800L7 22v-5H4.500A2.500 2.500 0 0 1 2 14.500v-9A2.500 2.500 0 0 1 4.500 3z'],
  ['pin', 'Map pin', 'M12 1.500a7.800 7.800 0 0 1 7.800 7.800c0 5.300-7.800 13.200-7.800 13.200S4.200 14.600 4.200 9.300A7.800 7.800 0 0 1 12 1.500zM12 6.200a3.100 3.100 0 1 0 0 6.200 3.100 3.100 0 0 0 0-6.200z'],
  ['play', 'Play', 'M5.500 2.700v18.600L20.800 12z'],
  ['flame', 'Flame', 'M13 1.500c.7 4.200 6.700 6.900 6.700 13a7.700 7.700 0 0 1-15.400 0c0-3.300 1.800-5.500 3.400-7.200.2 1.900.8 3 1.900 3.700C9.200 7.300 10.300 3.700 13 1.500zM12.200 12.300c-.3 1.900-2.700 2.900-2.700 5.100a2.700 2.700 0 0 0 5.400 0c0-2-1.700-3-2.700-5.100z'],
  ['crown', 'Crown', 'M2 6.300 7.200 10 12 3.200 16.800 10 22 6.300l-2 11.200H4zM4 19.200h16v2.300H4z'],
  ['gem', 'Gem', 'M6.300 3h11.400L22.500 9 12 21.800 1.500 9zM5.800 8.100h12.400l-1.800-2.600H7.600z'],
  ['key', 'Key', 'M7.500 5.800a6.200 6.200 0 1 1-.01 12.400A6.200 6.200 0 0 1 7.500 5.800zM7.500 9.700a2.300 2.300 0 1 0 0 4.600 2.300 2.300 0 0 0 0-4.600zM13 10.400h9.700v6.100h-2.900v-2.900h-1.700v2.900h-2.900v-2.900H13z'],
  ['shield', 'Shield', 'M12 1.700 20.700 4.800v6.500c0 5.400-3.700 9-8.700 11-5-2-8.700-5.600-8.700-11V4.800zM10.700 16.100l6.500-6.500-1.700-1.700-4.800 4.800-2.200-2.200-1.700 1.700z'],
  ['paw', 'Paw', 'M12 11.300c3 0 6.400 4 6.400 7 0 1.900-1.300 3-3 3-1.300 0-2-.7-3.400-.7s-2.100.7-3.400.7c-1.700 0-3-1.100-3-3 0-3 3.400-7 6.400-7zM8.700 2.300c1.400 0 2.400 1.700 2.400 3.700s-1 3.600-2.400 3.600S6.300 8 6.300 6s1-3.700 2.400-3.700zM15.300 2.300c1.400 0 2.400 1.700 2.400 3.700s-1 3.600-2.400 3.600S12.900 8 12.900 6s1-3.700 2.400-3.700zM3.700 8.500c1.300 0 2.300 1.500 2.300 3.200s-1 3.200-2.300 3.200-2.300-1.500-2.300-3.200 1-3.200 2.300-3.200zM20.300 8.500c1.300 0 2.300 1.500 2.300 3.200s-1 3.200-2.300 3.200-2.300-1.500-2.300-3.200 1-3.200 2.300-3.200z'],
  ['cube', 'Box', 'M12 1.700 21.300 6.600 12 11.500 2.700 6.600zM2 8.300l9.100 4.800v9.200L2 17.500zM22 8.300l-9.100 4.800v9.200L22 17.500z'],
  ['code', 'Code', 'M8.400 5.200 10.300 7.100 5.400 12l4.900 4.900-1.900 1.900L1.600 12zM15.600 5.200 22.400 12l-6.800 6.800-1.900-1.900 4.900-4.900-4.900-4.900z'],
];
export const EMOJI = ['🚀', '⭐', '🔥', '🌿', '🌸', '☕', '🍋', '🍞', '🎨', '🎧', '📷', '📚', '💡', '💎', '🐾', '🏡', '🚲', '🌍', '✂️', '❤️'];

// ---- symbols: { d, x, y, w, h, rule } for shapes, or { img, x, y, w, h } for pictures
const pathD = cmds => cmds.map(c => c[0] + c.slice(1).map(v => +v.toFixed(3)).join(' ')).join('');
export function letterSymbol(file, text) { const l = line(file, text, text.length > 1 ? -0.02 : 0), cmds = mapCmds(l.cmds(), (x, y) => [x * 100, y * 100]), b = bounds([{ cmds }]); return { bad: l.bad, sym: b ? { d: pathD(cmds), ...b, rule: 'nonzero' } : null }; }
let probe = null;
export function iconSymbol(id) { // tight box, so every symbol sits in the middle
  const i = ICONS.find(x => x[0] === id) || ICONS[0]; if (!i.box) { probe ||= canvasOf(240, 240); const g = probe.getContext('2d', { willReadFrequently: true }); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, 240, 240); g.setTransform(10, 0, 0, 10, 0, 0); g.fill(new Path2D(i[2]), 'evenodd'); const b = inkBox(probe); i.box = { x: b.x / 10, y: b.y / 10, w: b.w / 10, h: b.h / 10 }; }
  return { d: i[2], ...i.box, rule: 'evenodd' };
}
export function inkBox(c) {
  const w = c.width, h = c.height, d = c.getContext('2d').getImageData(0, 0, w, h).data; let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 10) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  return x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}
export const firstEmoji = t => { t = String(t || '').trim(); if (!t) return ''; try { return [...new Intl.Segmenter('en', { granularity: 'grapheme' }).segment(t)][0].segment; } catch (e) { return [...t][0]; } };
export function emojiSymbol(ch) {
  if (!ch) return null; const c = canvasOf(720, 720), g = c.getContext('2d'); g.font = '480px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(/\p{Emoji_Presentation}/u.test(ch) || ch.includes('\ufe0f') ? ch : ch + '\ufe0f', 360, 380);
  const b = inkBox(c); return b ? { img: c, ...b } : null;
}

// ---- geometry of one icon in a 100 unit square. mode: icon, apple (opaque square), mask (Android safe zone)
export function layout(s, mode = 'icon') {
  const full = mode !== 'icon', none = s.shape === 'none', gap = full ? 0 : s.gap / 100 * 100, side = 100 - 2 * gap, r = full ? 0 : s.shape === 'circle' ? side / 2 : s.shape === 'rounded' ? side * s.radius / 100 : 0;
  const pic = s.src === 'image', base = none ? 0.94 : pic ? 0.86 : s.shape === 'circle' && !full ? 0.6 : 0.64, k = full && none ? 0.72 : base;
  let box = side * k * s.scale / 100; if (mode === 'mask') box = Math.min(box, 80 * (pic ? 0.7 : 0.72));
  return { gap, side, r, box, cover: pic && s.fit === 'cover' && !none };
}
// symbol placed in the box: scale and offset from its own units
export function place(sym, L, s, mode) {
  let k = Math.min(L.box / sym.w, L.box / sym.h); if (L.cover) k = Math.max(L.side / sym.w, L.side / sym.h) * Math.max(1, s.scale / 100);
  return { k, x: 50 - (sym.x + sym.w / 2) * k, y: 50 - (sym.y + sym.h / 2) * k + (mode === 'mask' ? 0 : s.dy) * L.side / 100 };
}
const roundPath = (x, y, w, r) => r <= 0 ? `M${x} ${x === y ? y : y}h${w}v${w}h${-w}z` : `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${w - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${-(w - 2 * r)}a${r} ${r} 0 0 1 ${-r} ${-r}v${-(w - 2 * r)}a${r} ${r} 0 0 1 ${r} ${-r}z`;
const angle = a => { const t = (a - 90) * Math.PI / 180, x = Math.cos(t), y = Math.sin(t), l = (Math.abs(x) + Math.abs(y)) * 50; return [50 - x * l, 50 - y * l, 50 + x * l, 50 + y * l]; };
export const colorsOf = (s, dark) => (dark && s.dark ? { c1: s.dc1, c2: s.fill === 'gradient' ? s.dc2 : s.dc1, fg: s.dfg } : { c1: s.c1, c2: s.fill === 'gradient' ? s.c2 : s.c1, fg: s.fg });

export function render(size, s, sym, { mode = 'icon', dark = false } = {}) {
  const c = canvasOf(size, size), g = c.getContext('2d'), k = size / 100, L = layout(s, mode), col = colorsOf(s, dark); g.imageSmoothingQuality = 'high';
  if (mode !== 'icon' && s.shape === 'none') { g.fillStyle = s.back; g.fillRect(0, 0, size, size); }
  g.setTransform(k, 0, 0, k, 0, 0); const shape = new Path2D(roundPath(L.gap, L.gap, L.side, L.r));
  if (s.shape !== 'none') { const [a, b, x, y] = angle(s.angle), gr = g.createLinearGradient(a, b, x, y); gr.addColorStop(0, col.c1); gr.addColorStop(1, col.c2); g.fillStyle = gr; if (mode === 'icon') g.fill(shape); else g.fillRect(0, 0, 100, 100); }
  if (sym) {
    if (s.shape !== 'none') g.clip(shape); const p = place(sym, L, s, mode);
    if (sym.img) drawScaled(g, sym, (p.x + sym.x * p.k) * k, (p.y + sym.y * p.k) * k, sym.w * p.k * k, sym.h * p.k * k);
    else { g.transform(p.k, 0, 0, p.k, p.x, p.y); g.fillStyle = col.fg; g.fill(new Path2D(sym.d), sym.rule); }
  }
  return c;
}
// Large pictures come down in halves, which keeps small icons clean
function drawScaled(g, sym, x, y, w, h) {
  let src = sym.img, sx = sym.x, sy = sym.y, sw = sym.w, sh = sym.h;
  while (sw > w * 2 && sw > 8 && sh > 8) { const c = canvasOf(Math.max(1, sw / 2), Math.max(1, sh / 2)), q = c.getContext('2d'); q.imageSmoothingQuality = 'high'; q.drawImage(src, sx, sy, sw, sh, 0, 0, c.width, c.height); src = c; sx = sy = 0; sw = c.width; sh = c.height; }
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingQuality = 'high'; g.drawImage(src, sx, sy, sw, sh, x, y, w, h); g.restore();
}

// ---- SVG. svg: { inner, vb } for an uploaded SVG
export function faviconSvg(s, sym) {
  const L = layout(s), a = colorsOf(s), b = colorsOf(s, true), f = v => +v.toFixed(3), grad = s.fill === 'gradient' && s.shape !== 'none', p = place(sym, L, s, 'icon'), css = [];
  if (s.dark) { if (s.shape !== 'none') css.push(...(grad ? [`.a{stop-color:${b.c1}}`, `.b{stop-color:${b.c2}}`] : [`.s{fill:${b.c1}}`])); if (!sym.svg) css.push(`.m{fill:${b.fg}}`); }
  const [x1, y1, x2, y2] = angle(s.angle), shape = roundPath(f(L.gap), f(L.gap), f(L.side), f(L.r)), defs = [];
  if (grad) defs.push(`<linearGradient id="g" gradientUnits="userSpaceOnUse" x1="${f(x1)}" y1="${f(y1)}" x2="${f(x2)}" y2="${f(y2)}"><stop class="a" offset="0" stop-color="${a.c1}"/><stop class="b" offset="1" stop-color="${a.c2}"/></linearGradient>`);
  if (sym.svg && s.shape !== 'none') defs.push(`<clipPath id="k"><path d="${shape}"/></clipPath>`);
  const art = sym.svg ? `<g${s.shape !== 'none' ? ' clip-path="url(#k)"' : ''}><svg x="${f(p.x + sym.x * p.k)}" y="${f(p.y + sym.y * p.k)}" width="${f(sym.w * p.k)}" height="${f(sym.h * p.k)}" viewBox="${sym.svg.vb.map((v, i) => f([sym.svg.vb[0] + sym.x / sym.svg.k, sym.svg.vb[1] + sym.y / sym.svg.k, sym.w / sym.svg.k, sym.h / sym.svg.k][i])).join(' ')}"${sym.svg.attrs}>${sym.svg.inner}</svg></g>` : `<path class="m" fill="${a.fg}" fill-rule="${sym.rule}" transform="translate(${f(p.x)} ${f(p.y)}) scale(${+p.k.toFixed(5)})" d="${sym.d}"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 100 100">${css.length ? `<style>@media (prefers-color-scheme:dark){${css.join('')}}</style>` : ''}${defs.length ? `<defs>${defs.join('')}</defs>` : ''}${s.shape !== 'none' ? `<path class="s" fill="${grad ? 'url(#g)' : a.c1}" d="${shape}"/>` : ''}${art}</svg>\n`;
}
// Uploaded SVG: only drawing elements stay. Returns the picture for the canvas and the markup for favicon.svg.
export async function readSvg(text) {
  if (text.length > 1.5e6) throw userError('That SVG is larger than 1.5 MB. Simplify it, or upload a PNG.');
  const doc = new DOMParser().parseFromString(text, 'image/svg+xml'), el = doc.documentElement; if (!el || el.nodeName.replace(/^.*:/, '') !== 'svg' || doc.querySelector('parsererror')) throw userError('That SVG could not be opened. Export it again, or upload a PNG.');
  el.querySelectorAll('script,foreignObject,iframe,audio,video,a,animate,set,animateTransform,animateMotion').forEach(n => (n.nodeName === 'a' ? n.replaceWith(...n.childNodes) : n.remove()));
  for (const n of [el, ...el.querySelectorAll('*')]) for (const a of [...n.attributes]) if (/^on/i.test(a.name) || (/href$/i.test(a.name) && !/^(#|data:image\/(png|jpe?g|webp))/i.test(a.value.trim())) || /url\(\s*['"]?\s*(?!['"]?#)/i.test(a.value) || /javascript:/i.test(a.value)) n.removeAttribute(a.name);
  el.querySelectorAll('style').forEach(n => { n.textContent = n.textContent.replace(/@import[^;]+;?/gi, '').replace(/url\(\s*['"]?(?!#)[^)]*\)/gi, 'none'); });
  let vb = (el.getAttribute('viewBox') || '').trim().split(/[\s,]+/).map(Number); if (vb.length !== 4 || vb.some(v => !Number.isFinite(v)) || vb[2] <= 0) vb = [0, 0, parseFloat(el.getAttribute('width')) || 300, parseFloat(el.getAttribute('height')) || 300];
  const k = 1024 / Math.max(vb[2], vb[3]), keep = ['fill', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin', 'fill-rule', 'style', 'class', 'color'], esc = v => v.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;'), attrs = keep.filter(a => el.hasAttribute(a)).map(a => ` ${a}="${esc(el.getAttribute(a))}"`).join('') + [...el.attributes].filter(a => a.name.startsWith('xmlns:') && a.name !== 'xmlns:xlink').map(a => ` ${a.name}="${esc(a.value)}"`).join('');
  const ser = new XMLSerializer(), inner = [...el.childNodes].map(n => ser.serializeToString(n)).join('').replace(/ xmlns="http:\/\/www\.w3\.org\/2000\/svg"/g, '').trim();
  el.setAttribute('viewBox', vb.join(' ')); el.setAttribute('width', vb[2] * k); el.setAttribute('height', vb[3] * k); el.removeAttribute('preserveAspectRatio');
  const url = URL.createObjectURL(new Blob([ser.serializeToString(doc)], { type: 'image/svg+xml' })), im = new Image(); await new Promise((res, rej) => { im.onload = res; im.onerror = () => rej(userError('That SVG could not be drawn. Export it again, or upload a PNG.')); im.src = url; });
  const c = canvasOf(vb[2] * k, vb[3] * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(url); const b = inkBox(c); if (!b) throw userError('That SVG is empty. Check the file, or upload a PNG.');
  return { img: c, ...b, svg: { inner, vb, k, attrs } };
}

// ---- checks
export function detailLoss(s, sym) { // share of the drawing that disappears between a large and a 16 px version
  const n = 96, a = render(n, s, sym), small = render(16, s, sym), b = canvasOf(n, n), g = b.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(small, 0, 0, n, n);
  const flat = c => { const o = canvasOf(n, n), q = o.getContext('2d'); q.fillStyle = '#8a8a8a'; q.fillRect(0, 0, n, n); q.drawImage(c, 0, 0); return q.getImageData(0, 0, n, n).data; }, p = flat(a), q = flat(b), lum = (d, i) => 0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2];
  let m = 0, cnt = 0; for (let i = 0; i < p.length; i += 4) { m += lum(p, i); cnt++; } m /= cnt; let dev = 0, diff = 0; for (let i = 0; i < p.length; i += 4) { dev += (lum(p, i) - m) ** 2; diff += (lum(p, i) - lum(q, i)) ** 2; }
  return dev ? diff / dev : 0;
}
const pixels = sym => { const c = canvasOf(24, 24), g = c.getContext('2d'); g.drawImage(sym.img, sym.x, sym.y, sym.w, sym.h, 0, 0, 24, 24); return g.getImageData(0, 0, 24, 24).data; };
const hex = v => '#' + v.map(x => Math.round(x).toString(16).padStart(2, '0')).join('');
export const avgColor = sym => { const d = pixels(sym); let r = 0, a = 0, b = 0, n = 0.01; for (let i = 0; i < d.length; i += 4) { const w = d[i + 3] / 255; r += d[i] * w; a += d[i + 1] * w; b += d[i + 2] * w; n += w; } return hex([r / n, a / n, b / n]); };
// share of a picture that is hard to tell from a background color
export const hiddenShare = (sym, bg) => { const d = pixels(sym); let n = 0, low = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 100) { n++; if (contrastRatio(hex([d[i], d[i + 1], d[i + 2]]), bg) < 1.4) low++; } return n ? low / n : 0; };

// ---- files
// Classic ICO: one 32-bit bitmap with a transparency mask for each size, readable by every browser and by Windows.
export function icoBlob(canvases) {
  const parts = canvases.map(c => {
    const n = c.width, d = c.getContext('2d').getImageData(0, 0, n, n).data, row = Math.ceil(n / 32) * 4, buf = new Uint8Array(40 + n * n * 4 + row * n), v = new DataView(buf.buffer);
    v.setUint32(0, 40, true); v.setInt32(4, n, true); v.setInt32(8, n * 2, true); v.setUint16(12, 1, true); v.setUint16(14, 32, true); v.setUint32(20, n * n * 4 + row * n, true);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = (y * n + x) * 4, o = 40 + ((n - 1 - y) * n + x) * 4; buf[o] = d[i + 2]; buf[o + 1] = d[i + 1]; buf[o + 2] = d[i]; buf[o + 3] = d[i + 3]; if (d[i + 3] < 128) buf[40 + n * n * 4 + (n - 1 - y) * row + (x >> 3)] |= 128 >> (x & 7); }
    return { n, buf };
  });
  const head = new Uint8Array(6 + 16 * parts.length), v = new DataView(head.buffer); v.setUint16(2, 1, true); v.setUint16(4, parts.length, true); let off = head.length;
  parts.forEach((p, i) => { const o = 6 + i * 16; head[o] = head[o + 1] = p.n; v.setUint16(o + 4, 1, true); v.setUint16(o + 6, 32, true); v.setUint32(o + 8, p.buf.length, true); v.setUint32(o + 12, off, true); off += p.buf.length; });
  return new Blob([head, ...parts.map(p => p.buf)], { type: 'image/x-icon' });
}
const attr = v => String(v).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
export function snippet(s, hasSvg) {
  return [`<link rel="icon" href="/favicon.ico" sizes="${hasSvg ? '32x32' : '16x16 32x32 48x48'}">`, hasSvg ? '<link rel="icon" href="/favicon.svg" type="image/svg+xml">' : null, '<link rel="icon" href="/favicon-96x96.png" type="image/png" sizes="96x96">', '<link rel="apple-touch-icon" href="/apple-touch-icon.png">', '<link rel="manifest" href="/site.webmanifest">', `<meta name="theme-color" content="${s.theme}">`, s.site.trim() ? `<meta name="apple-mobile-web-app-title" content="${attr(shortName(s))}">` : null].filter(Boolean).join('\n');
}
export const shortName = s => { const t = (s.short || '').trim() || s.site.trim(); return t.length > 12 && !(s.short || '').trim() ? (t.slice(0, 13).replace(/\s+\S*$/, '').trim() || t.slice(0, 12)) : t; };
export async function faviconFiles(s, sym) {
  const png = async (name, c) => ({ name, blob: await toBlob(c) }), hasSvg = !!(sym.d || sym.svg), out = [{ name: 'favicon.ico', blob: icoBlob([16, 32, 48].map(n => render(n, s, sym))) }];
  for (const n of [16, 32, 48, 96]) out.push(await png(`favicon-${n}x${n}.png`, render(n, s, sym)));
  if (hasSvg) out.push({ name: 'favicon.svg', blob: new Blob([faviconSvg(s, sym)], { type: 'image/svg+xml' }) });
  out.push(await png('apple-touch-icon.png', render(180, s, sym, { mode: 'apple' })), await png('icon-192.png', render(192, s, sym)), await png('icon-512.png', render(512, s, sym)), await png('icon-maskable-512.png', render(512, s, sym, { mode: 'mask' })));
  const name = s.site.trim() || 'My website', I = (src, sizes, purpose) => ({ src, sizes, type: 'image/png', purpose });
  out.push({ name: 'site.webmanifest', blob: new Blob([JSON.stringify({ name, short_name: shortName(s) || name, start_url: '/', display: 'browser', theme_color: s.theme, background_color: s.back, icons: [I('/icon-192.png', '192x192', 'any'), I('/icon-512.png', '512x512', 'any'), I('/icon-maskable-512.png', '512x512', 'maskable')] }, null, 2) + '\n'], { type: 'application/manifest+json' }) });
  out.push({ name: 'READ-ME-FIRST.txt', blob: new Blob([readme(s, hasSvg)], { type: 'text/plain;charset=utf-8' }) }); return out;
}
function readme(s, hasSvg) {
  return ['FAVICON FILES', '', 'PLAIN HTML', '1. Upload every file except this one to the top folder of your website, next to index.html.', '2. Paste these lines between <head> and </head> on every page:', '', ...snippet(s, hasSvg).split('\n').map(l => '   ' + l), '', 'WORDPRESS', '1. Go to Settings > General and find Site Icon. On older versions: Appearance > Customize > Site Identity.', '2. Upload icon-512.png and save. WordPress makes the other sizes. No code is needed.', '', 'SHOPIFY', '1. Go to Online Store > Themes > Customize, then open Theme settings and look for Favicon (often under Logo).', '2. Upload icon-512.png and save. Shopify adds the code.', '', 'WIX', '1. In the site dashboard, open Settings and find Favicon in the website settings. Wix may ask for a plan and a connected domain.', '2. Upload icon-192.png and save, then publish the site.', '', 'IF THE OLD ICON STILL SHOWS', 'Browsers keep favicons for a long time. Open the site in a private window, or add ?v=2 after the file names in the code.', 'Search engines update the icon after they visit the home page again, which can take days or weeks.', '',
    'THE FILES', 'favicon.ico               16, 32 and 48 px in one file', 'favicon-16x16.png to favicon-96x96.png', ...(hasSvg ? ['favicon.svg               sharp at any size' + (s.dark ? ', changes color in dark mode' : '')] : []), 'apple-touch-icon.png      iPhone and iPad home screen, 180 px, no transparency', 'icon-192.png, icon-512.png  Android and WordPress', 'icon-maskable-512.png     Android icons that are cut to a circle or another shape', 'site.webmanifest          tells Android the name, color and icons', ''].join('\r\n');
}
