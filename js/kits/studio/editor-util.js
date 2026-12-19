// Design Studio editor: small shared helpers (maths, color, icons, DOM). No state lives here.
import { h } from '../../core.js';
export { h };

export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const num = (v, d = 0) => (Number.isFinite(+v) && v !== null && v !== '' ? +v : d);
export const round = (v, p = 2) => { const m = 10 ** p; return Math.round(v * m) / m; };
export const debounce = (fn, ms = 120) => { let t; const f = (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; f.cancel = () => clearTimeout(t); f.flush = (...a) => { clearTimeout(t); fn(...a); }; return f; };
export const rafThrottle = fn => { let q = false, last; return (...a) => { last = a; if (q) return; q = true; requestAnimationFrame(() => { q = false; fn(...last); }); }; };
export const sleep = ms => new Promise(r => setTimeout(r, ms));
// Copies plain JSON data; strings (even huge image data URLs) are shared by reference, so this stays cheap.
export function deepClone(o) {
  if (o === null || typeof o !== 'object') return o;
  if (Array.isArray(o)) { const r = new Array(o.length); for (let i = 0; i < o.length; i++) r[i] = deepClone(o[i]); return r; }
  const r = {}; for (const k in o) r[k] = deepClone(o[k]); return r;
}
// A short, stable fingerprint of one element (long image strings are replaced by a small token).
const srcIds = new Map(); let srcN = 0;
export function fingerprint(el) {
  return JSON.stringify(el, (k, v) => ((k === 'src' || k === 'image') && typeof v === 'string' && v.length > 256) ? '#' + (srcIds.get(v) ?? (srcIds.set(v, ++srcN), srcN)) : v);
}
export const same = (a, b) => fingerprint(a) === fingerprint(b);
export const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ---- color ----
export function parseColor(c) {
  if (typeof c !== 'string') return null;
  const s = c.trim(); let m = /^#([0-9a-f]{3,8})$/i.exec(s);
  if (m) {
    let x = m[1]; if (x.length === 3 || x.length === 4) x = [...x].map(ch => ch + ch).join('');
    if (x.length === 6) x += 'ff'; if (x.length !== 8) return null;
    return { r: parseInt(x.slice(0, 2), 16), g: parseInt(x.slice(2, 4), 16), b: parseInt(x.slice(4, 6), 16), a: parseInt(x.slice(6, 8), 16) / 255 };
  }
  m = /^rgba?\(\s*([\d.]+)[ ,]+([\d.]+)[ ,]+([\d.]+)(?:[ ,/]+([\d.]+%?))?\s*\)$/i.exec(s);
  if (m) { let a = m[4] === undefined ? 1 : (m[4].endsWith('%') ? parseFloat(m[4]) / 100 : +m[4]); return { r: +m[1], g: +m[2], b: +m[3], a }; }
  return null;
}
const h2 = v => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0');
export const toHex = ({ r, g, b, a = 1 }) => '#' + h2(r) + h2(g) + h2(b) + (a < 0.995 ? h2(a * 255) : '');
export function rgb2hsv({ r, g, b }) {
  r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  let hh = 0; if (d) { if (mx === r) hh = ((g - b) / d) % 6; else if (mx === g) hh = (b - r) / d + 2; else hh = (r - g) / d + 4; hh *= 60; if (hh < 0) hh += 360; }
  return { h: hh, s: mx ? d / mx : 0, v: mx };
}
export function hsv2rgb({ h: hh, s, v }) {
  const c = v * s, x = c * (1 - Math.abs((hh / 60) % 2 - 1)), m = v - c; let r = 0, g = 0, b = 0;
  if (hh < 60) [r, g, b] = [c, x, 0]; else if (hh < 120) [r, g, b] = [x, c, 0]; else if (hh < 180) [r, g, b] = [0, c, x];
  else if (hh < 240) [r, g, b] = [0, x, c]; else if (hh < 300) [r, g, b] = [x, 0, c]; else [r, g, b] = [c, 0, x];
  return { r: (r + m) * 255, g: (g + m) * 255, b: (b + m) * 255 };
}
export const isGrad = p => !!p && typeof p === 'object' && (p.type === 'linear' || p.type === 'radial');
export function stopsOf(p) { return (p && p.stops ? p.stops : []).map(s => [num(s[0], 0), s[1]]).sort((a, b) => a[0] - b[0]); }
// CSS preview of a Paint. The renderer measures a linear angle clockwise from "up" like CSS (0deg = to top).
export function paintCss(p, fb = 'transparent') {
  if (!p) return fb;
  if (typeof p === 'string') return p;
  if (isGrad(p)) {
    const st = stopsOf(p).map(s => `${s[1]} ${Math.round(s[0] * 100)}%`).join(',') || '#000,#fff';
    return p.type === 'radial' ? `radial-gradient(circle at ${Math.round(num(p.cx, .5) * 100)}% ${Math.round(num(p.cy, .5) * 100)}%,${st})` : `linear-gradient(${num(p.angle, 90)}deg,${st})`;
  }
  return fb;
}
export const paintBase = p => typeof p === 'string' ? p : isGrad(p) ? (stopsOf(p)[0] || [0, '#000000'])[1] : '#000000';
export function lum(c) { const p = parseColor(c) || { r: 0, g: 0, b: 0 }; const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }; return .2126 * f(p.r) + .7152 * f(p.g) + .0722 * f(p.b); }
export const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
export const mixHex = (a, b, t) => { const p = parseColor(a) || { r: 0, g: 0, b: 0, a: 1 }, q = parseColor(b) || p; return toHex({ r: p.r + (q.r - p.r) * t, g: p.g + (q.g - p.g) * t, b: p.b + (q.b - p.b) * t, a: 1 }); };

// A curated color set used when no palette data is available and for the quick swatches.
export const QUICK_COLORS = ['#111111', '#2B2B2B', '#5A6585', '#9AA3B8', '#D9DEEA', '#FFFFFF', '#1B2342', '#4558E8', '#2F80ED', '#0F766E', '#2E7D4F', '#B8924A', '#E0B04A', '#F2994A', '#E5484D', '#B3261E', '#E0457B', '#8E4EC6', '#5B2A86', '#7A4B2A'];
export const GRADIENT_PRESETS = [
  { type: 'linear', angle: 135, stops: [[0, '#1B2342'], [1, '#4558E8']] },
  { type: 'linear', angle: 135, stops: [[0, '#F3E3B8'], [1, '#B8924A']] },
  { type: 'linear', angle: 160, stops: [[0, '#0F766E'], [1, '#34D3A0']] },
  { type: 'linear', angle: 135, stops: [[0, '#E0457B'], [1, '#F2994A']] },
  { type: 'linear', angle: 180, stops: [[0, '#FFFFFF'], [1, '#D9DEEA']] },
  { type: 'linear', angle: 135, stops: [[0, '#2B1055'], [1, '#D53369']] },
  { type: 'linear', angle: 90, stops: [[0, '#111111'], [1, '#3A3A3A']] },
  { type: 'radial', cx: .5, cy: .5, stops: [[0, '#FFFFFF'], [1, '#C7D0EE']] },
  { type: 'linear', angle: 135, stops: [[0, '#FBD3E9'], [1, '#BB377D']] },
  { type: 'linear', angle: 135, stops: [[0, '#A8EDEA'], [1, '#6FA8DC']] },
  { type: 'linear', angle: 180, stops: [[0, '#F7F2E8'], [1, '#E7D9BC']] },
  { type: 'radial', cx: .5, cy: .5, stops: [[0, '#4558E8'], [1, '#141A33']] },
];

// ---- icons: one family, 24px, 1.75 stroke ----
const P = {
  templates: '<rect x="3" y="3" width="18" height="7" rx="1.5"/><rect x="3" y="14" width="8" height="7" rx="1.5"/><rect x="15" y="14" width="6" height="7" rx="1.5"/>',
  text: '<path d="M5 6V4h14v2"/><path d="M12 4v16"/><path d="M9 20h6"/>',
  elements: '<circle cx="7.5" cy="7.5" r="3.5"/><rect x="13" y="13" width="8" height="8" rx="1.5"/><path d="M7.5 13 11.5 21h-8z"/>',
  upload: '<path d="M12 16V4"/><path d="m7 9 5-5 5 5"/><path d="M5 16v3a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-3"/>',
  background: '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M3 14c4-3 6 3 10 0s5-2 8 0"/>',
  layers: '<path d="m12 3 9 5-9 5-9-5z"/><path d="m3 13 9 5 9-5"/>',
  sparkle: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 17v4M17 19h4"/>',
  undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>',
  redo: '<path d="m15 14 5-5-5-5"/><path d="M20 9H10a6 6 0 0 0 0 12h3"/>',
  download: '<path d="M12 4v12"/><path d="m7 11 5 5 5-5"/><path d="M5 20h14"/>',
  eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  eyeoff: '<path d="M3 3l18 18"/><path d="M10.6 5.1A10 10 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4"/><path d="M6.6 6.6C3.7 8.4 2 12 2 12s3.6 7 10 7a9.7 9.7 0 0 0 4.2-.9"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  unlock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 7.5-2"/>',
  trash: '<path d="M4 7h16"/><path d="M10 11v6M14 11v6"/><path d="M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12"/><path d="M9 7V4h6v3"/>',
  copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/>',
  clipboard: '<rect x="6" y="4" width="12" height="17" rx="2"/><path d="M9 4h6v3H9z"/>',
  alignL: '<path d="M4 6h16M4 10h10M4 14h16M4 18h10"/>',
  alignC: '<path d="M4 6h16M7 10h10M4 14h16M7 18h10"/>',
  alignR: '<path d="M4 6h16M10 10h10M4 14h16M10 18h10"/>',
  alignJ: '<path d="M4 6h16M4 10h16M4 14h16M4 18h16"/>',
  aLeft: '<path d="M4 3v18"/><rect x="7" y="6" width="12" height="4" rx="1"/><rect x="7" y="14" width="7" height="4" rx="1"/>',
  aHCenter: '<path d="M12 3v18"/><rect x="5" y="6" width="14" height="4" rx="1"/><rect x="8" y="14" width="8" height="4" rx="1"/>',
  aRight: '<path d="M20 3v18"/><rect x="5" y="6" width="12" height="4" rx="1"/><rect x="10" y="14" width="7" height="4" rx="1"/>',
  aTop: '<path d="M3 4h18"/><rect x="6" y="7" width="4" height="12" rx="1"/><rect x="14" y="7" width="4" height="7" rx="1"/>',
  aVCenter: '<path d="M3 12h18"/><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="8" width="4" height="8" rx="1"/>',
  aBottom: '<path d="M3 20h18"/><rect x="6" y="5" width="4" height="12" rx="1"/><rect x="14" y="10" width="4" height="7" rx="1"/>',
  distH: '<path d="M4 3v18M20 3v18"/><rect x="9.5" y="7" width="5" height="10" rx="1"/>',
  distV: '<path d="M3 4h18M3 20h18"/><rect x="7" y="9.5" width="10" height="5" rx="1"/>',
  bold: '<path d="M7 4h6a4 4 0 0 1 0 8H7z"/><path d="M7 12h7a4 4 0 0 1 0 8H7z"/>',
  italic: '<path d="M10 4h8M6 20h8M14 4 10 20"/>',
  caseIc: '<path d="m3 17 4.5-11L12 17"/><path d="M4.8 13h5.4"/><circle cx="17" cy="14.5" r="2.6"/><path d="M19.6 12v5.5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  fit: '<path d="M4 9V5a1 1 0 0 1 1-1h4M15 4h4a1 1 0 0 1 1 1v4M20 15v4a1 1 0 0 1-1 1h-4M9 20H5a1 1 0 0 1-1-1v-4"/>',
  hand: '<path d="M8 13V5.5a1.5 1.5 0 0 1 3 0V12"/><path d="M11 11V3.5a1.5 1.5 0 0 1 3 0V12"/><path d="M14 11.5V5.5a1.5 1.5 0 0 1 3 0V15a7 7 0 0 1-7 7h-.5a6 6 0 0 1-4.7-2.3L3 15.5a1.5 1.5 0 0 1 2.3-1.9L8 16"/>',
  pointer: '<path d="m5 3 14 7-6 2-2 6z"/>',
  keyboard: '<rect x="2" y="6" width="20" height="12" rx="2"/><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.4-1 1-1 1.7"/><path d="M12 17h.01"/>',
  chevD: '<path d="m6 10 6 6 6-6"/>', chevU: '<path d="m6 14 6-6 6 6"/>', chevL: '<path d="m14 6-6 6 6 6"/>', chevR: '<path d="m10 6 6 6-6 6"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  flipH: '<path d="M12 3v18"/><path d="M8 7 3 12l5 5z"/><path d="m16 7 5 5-5 5z"/>',
  flipV: '<path d="M3 12h18"/><path d="M7 8l5-5 5 5z"/><path d="m7 16 5 5 5-5z"/>',
  rotate: '<path d="M20 11a8 8 0 1 0-2.6 5.9"/><path d="M20 4v7h-7"/>',
  crop: '<path d="M6 2v14a2 2 0 0 0 2 2h14"/><path d="M18 22V8a2 2 0 0 0-2-2H2"/>',
  mask: '<rect x="3" y="3" width="18" height="18" rx="4"/><circle cx="12" cy="12" r="5"/>',
  sliders: '<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>',
  droplet: '<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/>',
  toFront: '<path d="m12 3 8 4.5-8 4.5-8-4.5z"/><path d="m4 12 8 4.5 8-4.5"/><path d="m4 16.5 8 4.5 8-4.5"/>',
  toBack: '<path d="m12 21 8-4.5-8-4.5-8 4.5z"/><path d="m4 12 8-4.5 8 4.5"/><path d="m4 7.5 8-4.5 8 4.5"/>',
  grid: '<path d="M3 3h18v18H3z"/><path d="M3 9h18M3 15h18M9 3v18M15 3v18"/>',
  ruler: '<path d="M3 17 17 3l4 4L7 21z"/><path d="m7 13 2 2M10 10l2 2M13 7l2 2"/>',
  moon: '<path d="M20 14A8 8 0 1 1 10 4a7 7 0 0 0 10 10z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5 19 19M5 19l1.5-1.5M17.5 6.5 19 5"/>',
  curve: '<path d="M4 17c1.5-7 14.5-7 16 0"/><path d="M12 10.2v.01"/>',
  shadow: '<rect x="4" y="4" width="12" height="12" rx="2"/><path d="M8 20h10a2 2 0 0 0 2-2V8"/>',
  outline: '<rect x="4" y="4" width="16" height="16" rx="3" stroke-dasharray="3 2.5"/>',
  pill: '<rect x="2" y="8" width="20" height="8" rx="4"/>',
  qr: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3M21 14v.01M14 21h3M21 17v4h-2"/>',
  image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.5" cy="9.5" r="1.5"/><path d="m3 17 5-5 4 4 3-3 6 6"/>',
  more: '<circle cx="5" cy="12" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="19" cy="12" r="1.2"/>',
  drawer: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M15 4v16"/>',
  pipette: '<path d="m14 7 3-3a2.1 2.1 0 0 1 3 3l-3 3"/><path d="m13 8 3 3"/><path d="m4 20 1-4 9-9 3 3-9 9z"/>',
  resize: '<path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5M12 7.5h.01"/>',
  alert: '<circle cx="12" cy="12" r="9"/><path d="M12 7.5v5.5M12 16.5h.01"/>',
  shield: '<path d="M12 3 5 6v5c0 4.5 3 8 7 10 4-2 7-5.5 7-10V6z"/><path d="m9 12 2 2 4-4"/>',
  grip: '<circle cx="9" cy="7" r="1"/><circle cx="15" cy="7" r="1"/><circle cx="9" cy="12" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="9" cy="17" r="1"/><circle cx="15" cy="17" r="1"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  up: '<path d="M12 19V5"/><path d="m6 11 6-6 6 6"/>', down: '<path d="M12 5v14"/><path d="m18 13-6 6-6-6"/>',
  file: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/>',
  star: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>',
  link: '<path d="M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1 1"/><path d="M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1-1"/>',
  focus: '<circle cx="12" cy="12" r="3"/><path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3"/>',
  box: '<rect x="4" y="4" width="16" height="16" rx="2"/>',
  gift: '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M5 12v8h14v-8M12 8v12M12 8c-2.5 0-4-1-4-2.5S9.5 3 11 4c.8.5 1 2.5 1 4zM12 8c2.5 0 4-1 4-2.5S14.5 3 13 4c-.8.5-1 2.5-1 4z"/>',
};
export function ic(name, cls = '') {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'st-i ' + cls); s.setAttribute('aria-hidden', 'true'); s.setAttribute('focusable', 'false');
  s.innerHTML = P[name] || (typeof name === 'string' && name.startsWith('<') ? name : P.sparkle);
  return s;
}
export const hasIcon = n => n in P;

// ---- small DOM helpers ----
export const isTyping = t => !!t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) && !(t.type === 'range' || t.type === 'checkbox' || t.type === 'radio' || t.type === 'button'));
export function svgEl(markup, cls = '') { const t = document.createElement('template'); t.innerHTML = markup.trim(); const n = t.content.firstChild; if (cls) n.setAttribute('class', cls); return n; }
export function fileToDataURL(file) { return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(r.error); r.readAsDataURL(file); }); }
export function loadImage(src) { return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('image')); i.src = src; }); }
export function timeAgo(ts) {
  const s = Math.max(1, Math.round((Date.now() - ts) / 1000));
  if (s < 60) return 'just now'; const m = Math.round(s / 60); if (m < 60) return m + (m === 1 ? ' minute ago' : ' minutes ago');
  const hr = Math.round(m / 60); if (hr < 24) return hr + (hr === 1 ? ' hour ago' : ' hours ago');
  const d = Math.round(hr / 24); return d + (d === 1 ? ' day ago' : ' days ago');
}
export const UNIT_PER_DU = { in: 1 / 100, mm: 25.4 / 100, px: 1 };
export function sizeLabel(page) {
  const u = page.unit || 'px';
  if (u === 'px') return `${Math.round(page.w)} x ${Math.round(page.h)} px`;
  const f = UNIT_PER_DU[u] || 1, d = u === 'mm' ? 0 : 2;
  const v = n => String(round(n * f, d));
  return `${v(page.w)} x ${v(page.h)} ${u}`;
}
