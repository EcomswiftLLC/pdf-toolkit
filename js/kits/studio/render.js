// Design Studio renderer: project -> display list (scene) -> SVG string.
// Text is laid out here (own engine) and drawn as glyph outlines from opentype.js, so the preview, PNG, SVG and PDF all share one code path.
// Pure and deterministic: the same project always gives the same bytes. Never throws on bad data (the element is skipped, a warning is returned).
import { normalise, normColor, parseColor, isGradient, bbox, usedFonts, num, clamp, centre, rotatePoint } from './model.js';
import { ensureFont, missingChars, SYSTEM_STACK, fontCss, FONT_BY_ID } from './fonts.js';

// ---------------------------------------------------------------- numbers and matrices
const fmt = (n, d = 2) => { const k = 10 ** d; let v = Math.round(n * k) / k; if (Object.is(v, -0) || !Number.isFinite(v)) v = 0; return String(v); };
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const RAD = Math.PI / 180;
export const IDENT = [1, 0, 0, 1, 0, 0];
export const mmul = (m, n) => [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3], m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]];
export const mapply = (m, x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
const mT = (x, y) => [1, 0, 0, 1, x, y], mS = (sx, sy) => [sx, 0, 0, sy, 0, 0], mR = deg => { const c = Math.cos(deg * RAD), s = Math.sin(deg * RAD); return [c, s, -s, c, 0, 0]; };
const isIdent = m => m[0] === 1 && m[1] === 0 && m[2] === 0 && m[3] === 1 && m[4] === 0 && m[5] === 0;

// ---------------------------------------------------------------- path toolkit
// Segments: ['M',x,y] ['L',x,y] ['C',x1,y1,x2,y2,x,y] ['Q',x1,y1,x,y] ['Z']. Arcs are converted to cubic curves when parsing.
function arcToCubics(x0, y0, rx, ry, phi, fa, fs, x, y) {
  if (rx === 0 || ry === 0 || (x0 === x && y0 === y)) return [['L', x, y]];
  rx = Math.abs(rx); ry = Math.abs(ry);
  const ph = phi * RAD, cp = Math.cos(ph), sp = Math.sin(ph);
  const dx = (x0 - x) / 2, dy = (y0 - y) / 2, x1 = cp * dx + sp * dy, y1 = -sp * dx + cp * dy;
  const lam = (x1 * x1) / (rx * rx) + (y1 * y1) / (ry * ry);
  if (lam > 1) { const s = Math.sqrt(lam); rx *= s; ry *= s; }
  const sign = fa === fs ? -1 : 1;
  const num_ = rx * rx * ry * ry - rx * rx * y1 * y1 - ry * ry * x1 * x1, den = rx * rx * y1 * y1 + ry * ry * x1 * x1;
  const co = sign * Math.sqrt(Math.max(0, num_ / (den || 1e-12)));
  const cx_ = co * (rx * y1) / ry, cy_ = co * -(ry * x1) / rx;
  const cx = cp * cx_ - sp * cy_ + (x0 + x) / 2, cy = sp * cx_ + cp * cy_ + (y0 + y) / 2;
  const ang = (ux, uy, vx, vy) => { const a = Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy); return a; };
  let th1 = ang(1, 0, (x1 - cx_) / rx, (y1 - cy_) / ry), dth = ang((x1 - cx_) / rx, (y1 - cy_) / ry, (-x1 - cx_) / rx, (-y1 - cy_) / ry);
  if (!fs && dth > 0) dth -= 2 * Math.PI; else if (fs && dth < 0) dth += 2 * Math.PI;
  const n = Math.max(1, Math.ceil(Math.abs(dth) / (Math.PI / 2) - 1e-9)), step = dth / n, t = 4 / 3 * Math.tan(step / 4);
  const out = [];
  let a = th1;
  for (let i = 0; i < n; i++) {
    const c1 = Math.cos(a), s1 = Math.sin(a), c2 = Math.cos(a + step), s2 = Math.sin(a + step);
    const p = (px, py) => [cp * rx * px - sp * ry * py + cx, sp * rx * px + cp * ry * py + cy];
    const q1 = p(c1 - t * s1, s1 + t * c1), q2 = p(c2 + t * s2, s2 - t * c2), q3 = p(c2, s2);
    out.push(['C', q1[0], q1[1], q2[0], q2[1], i === n - 1 ? x : q3[0], i === n - 1 ? y : q3[1]]);
    a += step;
  }
  return out;
}
const NUM_RE = /[-+]?(?:\d*\.\d+|\d+\.?)(?:[eE][-+]?\d+)?/y;
const ARGC = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, A: 7, Z: 0 };
export function parsePath(d) {
  const segs = []; if (typeof d !== 'string') return segs;
  let i = 0, cx = 0, cy = 0, sx = 0, sy = 0, cmd = '', lastC = null, lastQ = null;
  const n = d.length;
  const skip = () => { while (i < n && /[\s,]/.test(d[i])) i++; };
  const readNum = () => { skip(); NUM_RE.lastIndex = i; const m = NUM_RE.exec(d); if (!m) return NaN; i = NUM_RE.lastIndex; return parseFloat(m[0]); };
  const readFlag = () => { skip(); const c = d[i]; if (c === '0' || c === '1') { i++; return +c; } return NaN; };
  while (true) {
    skip(); if (i >= n) break;
    const ch = d[i];
    if (/[a-zA-Z]/.test(ch)) { cmd = ch; i++; if (!/[MLHVCSQTAZmlhvcsqtaz]/.test(ch)) return segs; } else if (!cmd) return segs;
    const up = cmd.toUpperCase(), rel = cmd !== up, argc = ARGC[up];
    if (up === 'Z') { segs.push(['Z']); cx = sx; cy = sy; lastC = lastQ = null; cmd = ''; continue; }
    const a = [];
    for (let k = 0; k < argc; k++) { const v = up === 'A' && (k === 3 || k === 4) ? readFlag() : readNum(); if (Number.isNaN(v)) return segs; a.push(v); }
    const ox = rel ? cx : 0, oy = rel ? cy : 0;
    if (up === 'M') { cx = a[0] + ox; cy = a[1] + oy; sx = cx; sy = cy; segs.push(['M', cx, cy]); cmd = rel ? 'l' : 'L'; lastC = lastQ = null; }
    else if (up === 'L') { cx = a[0] + ox; cy = a[1] + oy; segs.push(['L', cx, cy]); lastC = lastQ = null; }
    else if (up === 'H') { cx = a[0] + ox; segs.push(['L', cx, cy]); lastC = lastQ = null; }
    else if (up === 'V') { cy = a[0] + oy; segs.push(['L', cx, cy]); lastC = lastQ = null; }
    else if (up === 'C') { segs.push(['C', a[0] + ox, a[1] + oy, a[2] + ox, a[3] + oy, a[4] + ox, a[5] + oy]); lastC = [a[2] + ox, a[3] + oy]; lastQ = null; cx = a[4] + ox; cy = a[5] + oy; }
    else if (up === 'S') { const r = lastC ? [2 * cx - lastC[0], 2 * cy - lastC[1]] : [cx, cy]; segs.push(['C', r[0], r[1], a[0] + ox, a[1] + oy, a[2] + ox, a[3] + oy]); lastC = [a[0] + ox, a[1] + oy]; lastQ = null; cx = a[2] + ox; cy = a[3] + oy; }
    else if (up === 'Q') { segs.push(['Q', a[0] + ox, a[1] + oy, a[2] + ox, a[3] + oy]); lastQ = [a[0] + ox, a[1] + oy]; lastC = null; cx = a[2] + ox; cy = a[3] + oy; }
    else if (up === 'T') { const r = lastQ ? [2 * cx - lastQ[0], 2 * cy - lastQ[1]] : [cx, cy]; segs.push(['Q', r[0], r[1], a[0] + ox, a[1] + oy]); lastQ = r; lastC = null; cx = a[0] + ox; cy = a[1] + oy; }
    else if (up === 'A') { const ex = a[5] + ox, ey = a[6] + oy; for (const s of arcToCubics(cx, cy, a[0], a[1], a[2], a[3], a[4], ex, ey)) segs.push(s); cx = ex; cy = ey; lastC = lastQ = null; }
  }
  return segs;
}
export function transformSegs(segs, m) {
  return segs.map(s => {
    if (s[0] === 'Z') return s;
    const o = [s[0]];
    for (let k = 1; k < s.length; k += 2) { const p = mapply(m, s[k], s[k + 1]); o.push(p[0], p[1]); }
    return o;
  });
}
export function segsToD(segs, dec = 2) {
  let d = '';
  for (const s of segs) {
    if (s[0] === 'Z') { d += 'Z'; continue; }
    d += s[0];
    for (let k = 1; k < s.length; k++) d += (k > 1 ? ' ' : '') + fmt(s[k], dec);
  }
  return d;
}
// Same path with every quadratic curve turned into a cubic (for PDF).
export function toCubicSegs(segs) {
  const out = []; let cx = 0, cy = 0, sx = 0, sy = 0;
  for (const s of segs) {
    if (s[0] === 'M') { cx = s[1]; cy = s[2]; sx = cx; sy = cy; out.push(s); }
    else if (s[0] === 'L') { cx = s[1]; cy = s[2]; out.push(s); }
    else if (s[0] === 'C') { cx = s[5]; cy = s[6]; out.push(s); }
    else if (s[0] === 'Q') { out.push(['C', cx + 2 / 3 * (s[1] - cx), cy + 2 / 3 * (s[2] - cy), s[3] + 2 / 3 * (s[1] - s[3]), s[4] + 2 / 3 * (s[2] - s[4]), s[3], s[4]]); cx = s[3]; cy = s[4]; }
    else { cx = sx; cy = sy; out.push(s); }
  }
  return out;
}

// shape path builders: all take the element box and return segs in page/parent coordinates
const KAPPA = 0.5522847498;
function rectSegs(x, y, w, h, r) {
  r = clamp(r || 0, 0, Math.min(w, h) / 2);
  if (r <= 0.001) return [['M', x, y], ['L', x + w, y], ['L', x + w, y + h], ['L', x, y + h], ['Z']];
  const k = r * (1 - KAPPA);
  return [['M', x + r, y], ['L', x + w - r, y], ['C', x + w - k, y, x + w, y + k, x + w, y + r], ['L', x + w, y + h - r], ['C', x + w, y + h - k, x + w - k, y + h, x + w - r, y + h],
    ['L', x + r, y + h], ['C', x + k, y + h, x, y + h - k, x, y + h - r], ['L', x, y + r], ['C', x, y + k, x + k, y, x + r, y], ['Z']];
}
function ellipseSegs(x, y, w, h, reverse = false) {
  const cx = x + w / 2, cy = y + h / 2, rx = w / 2, ry = h / 2, kx = rx * KAPPA, ky = ry * KAPPA;
  if (reverse) return [['M', cx + rx, cy], ['C', cx + rx, cy - ky, cx + kx, cy - ry, cx, cy - ry], ['C', cx - kx, cy - ry, cx - rx, cy - ky, cx - rx, cy], ['C', cx - rx, cy + ky, cx - kx, cy + ry, cx, cy + ry], ['C', cx + kx, cy + ry, cx + rx, cy + ky, cx + rx, cy], ['Z']];
  return [['M', cx + rx, cy], ['C', cx + rx, cy + ky, cx + kx, cy + ry, cx, cy + ry], ['C', cx - kx, cy + ry, cx - rx, cy + ky, cx - rx, cy], ['C', cx - rx, cy - ky, cx - kx, cy - ry, cx, cy - ry], ['C', cx + kx, cy - ry, cx + rx, cy - ky, cx + rx, cy], ['Z']];
}
// Polygon with optionally rounded corners (radius in du).
function polySegs(pts, r = 0) {
  const n = pts.length; if (n < 3) return [];
  if (r <= 0.001) return [['M', pts[0][0], pts[0][1]], ...pts.slice(1).map(p => ['L', p[0], p[1]]), ['Z']];
  const out = [];
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i + n - 1) % n], p1 = pts[i], p2 = pts[(i + 1) % n];
    const v1 = [p0[0] - p1[0], p0[1] - p1[1]], v2 = [p2[0] - p1[0], p2[1] - p1[1]];
    const l1 = Math.hypot(...v1) || 1, l2 = Math.hypot(...v2) || 1;
    const rr = Math.min(r, l1 / 2, l2 / 2);
    const a = [p1[0] + v1[0] / l1 * rr, p1[1] + v1[1] / l1 * rr], b = [p1[0] + v2[0] / l2 * rr, p1[1] + v2[1] / l2 * rr];
    out.push([i === 0 ? 'M' : 'L', a[0], a[1]], ['Q', p1[0], p1[1], b[0], b[1]]);
  }
  out.push(['Z']); return out;
}
// Closed smooth curve through the points (Catmull-Rom converted to cubic Beziers).
function smoothClosed(pts) {
  const n = pts.length, out = [['M', pts[0][0], pts[0][1]]];
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i + n - 1) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
    out.push(['C', p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6, p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6, p2[0], p2[1]]);
  }
  out.push(['Z']); return out;
}
// Points of a regular polygon / star fitted exactly into the box.
function ngonPoints(x, y, w, h, n, inner) {
  const raw = [], star = inner !== null;
  const cnt = star ? n * 2 : n;
  for (let i = 0; i < cnt; i++) {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / cnt, r = star && i % 2 ? inner : 1;
    raw.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  const xs = raw.map(p => p[0]), ys = raw.map(p => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  return raw.map(p => [x + (p[0] - x0) / ((x1 - x0) || 1) * w, y + (p[1] - y0) / ((y1 - y0) || 1) * h]);
}
const HEART = 'M50 90C20 68 3 50 3 30C3 15 14 5 28 5C38 5 46 11 50 19C54 11 62 5 72 5C86 5 97 15 97 30C97 50 80 68 50 90Z';
const BLOB = 'M50 4C70 3 93 14 96 38C99 60 86 80 64 92C44 101 18 92 8 70C-2 48 6 22 24 11C33 6 41 4 50 4Z';
const SQUIRCLE_PTS = (() => { const p = [], N = 64, e = 2 / 5; for (let i = 0; i < N; i++) { const t = (i / N) * 2 * Math.PI, c = Math.cos(t), s = Math.sin(t); p.push([Math.sign(c) * Math.abs(c) ** e, Math.sign(s) * Math.abs(s) ** e]); } return p; })();
const fitSegs = (segs, vb, x, y, w, h) => {
  const sx = w / (vb[2] || 1), sy = h / (vb[3] || 1);
  return transformSegs(segs, [sx, 0, 0, sy, x - vb[0] * sx, y - vb[1] * sy]);
};

// Outline of a shape kind inside a box. Returns { segs, rule }.
function shapeSegs(el, x, y, w, h) {
  const rule = 'nonzero';
  switch (el.kind) {
    case 'ellipse': return { segs: ellipseSegs(x, y, w, h), rule };
    case 'triangle': return { segs: polySegs([[x + w / 2, y], [x + w, y + h], [x, y + h]], el.radius), rule };
    case 'star': return { segs: polySegs(ngonPoints(x, y, w, h, Math.round(clamp(el.sides, 3, 24)), clamp(el.inner, .05, .95)), el.radius), rule };
    case 'polygon': return { segs: polySegs(ngonPoints(x, y, w, h, Math.round(clamp(el.sides, 3, 24)), null), el.radius), rule };
    case 'ring': { const t = clamp(el.inner, .05, .95); return { segs: [...ellipseSegs(x, y, w, h), ...ellipseSegs(x + w * (1 - t) / 2, y + h * (1 - t) / 2, w * t, h * t, true)], rule: 'evenodd' }; }
    case 'heart': return { segs: fitSegs(parsePath(HEART), [0, 0, 100, 95], x, y, w, h), rule };
    case 'arrow': {
      const t = clamp(el.inner, .1, .9), head = Math.min(w * .5, h * .9), sy0 = y + h * (1 - t) / 2, sy1 = y + h * (1 + t) / 2, hx = x + w - head;
      return { segs: polySegs([[x, sy0], [hx, sy0], [hx, y], [x + w, y + h / 2], [hx, y + h], [hx, sy1], [x, sy1]], el.radius), rule };
    }
    case 'blob': return { segs: fitSegs(parsePath(el.d || BLOB), [0, 0, 100, 100], x, y, w, h), rule };
    case 'path': return { segs: fitSegs(parsePath(el.d || ''), [0, 0, 100, 100], x, y, w, h), rule };
    case 'line': return { segs: [['M', x, y + h / 2], ['L', x + w, y + h / 2]], rule };
    default: return { segs: rectSegs(x, y, w, h, el.radius), rule };
  }
}
// Outline used to mask an image.
function maskSegs(mask, x, y, w, h, radius) {
  switch (mask) {
    case 'circle': return ellipseSegs(x, y, w, h);
    case 'rounded': return rectSegs(x, y, w, h, radius > 0 ? radius : Math.min(w, h) * .12);
    case 'squircle': return smoothClosed(SQUIRCLE_PTS.map(p => [x + w / 2 + p[0] * w / 2, y + h / 2 + p[1] * h / 2]));
    case 'star': return polySegs(ngonPoints(x, y, w, h, 5, .45), 0);
    case 'heart': return fitSegs(parsePath(HEART), [0, 0, 100, 95], x, y, w, h);
    case 'hex': return polySegs(ngonPoints(x, y, w, h, 6, null), 0);
    case 'triangle': return polySegs([[x + w / 2, y], [x + w, y + h], [x, y + h]], 0);
    case 'diamond': return polySegs([[x + w / 2, y], [x + w, y + h / 2], [x + w / 2, y + h], [x, y + h / 2]], 0);
    case 'pentagon': return polySegs(ngonPoints(x, y, w, h, 5, null), 0);
    case 'octagon': return polySegs(ngonPoints(x, y, w, h, 8, null), 0);
    case 'seal': return polySegs(ngonPoints(x, y, w, h, 12, .84), 0);
    case 'arch': return fitSegs(parsePath('M0 100V50A50 50 0 0 1 100 50V100Z'), [0, 0, 100, 100], x, y, w, h);
    case 'blob': return fitSegs(parsePath(BLOB), [0, 0, 100, 100], x, y, w, h);
    case 'leaf': return fitSegs(parsePath('M2 98C2 40 40 2 98 2C98 60 60 98 2 98Z'), [0, 0, 100, 100], x, y, w, h);
    case 'cross': return polySegs([[x + w * .34, y], [x + w * .66, y], [x + w * .66, y + h * .34], [x + w, y + h * .34], [x + w, y + h * .66], [x + w * .66, y + h * .66], [x + w * .66, y + h], [x + w * .34, y + h], [x + w * .34, y + h * .66], [x, y + h * .66], [x, y + h * .34], [x + w * .34, y + h * .34]], 0);
    default: return rectSegs(x, y, w, h, radius);
  }
}

// ---------------------------------------------------------------- lazy data modules (written by other parts of the studio; optional)
let iconsMod, solidsMod, qrMod;
const lazy = (cache, loader) => cache || loader().catch(() => null);
const getIcons = () => (iconsMod = lazy(iconsMod, () => import('./data/icons.js')));
const getSolids = () => (solidsMod = lazy(solidsMod, () => import('./data/shapes-all.js')));
const getQR = () => (qrMod = lazy(qrMod, () => import('../qr-core.js')));

// Convert the inner markup of a 24x24 stroke icon into primitives: [{ segs, fill:'none'|'stroke' }]
function iconPrims(markup) {
  const out = [];
  const attrs = tag => { const o = {}; tag.replace(/([a-zA-Z-]+)="([^"]*)"/g, (_, k, v) => { o[k] = v; return ''; }); return o; };
  const N = (v, d = 0) => { const n = parseFloat(v); return Number.isFinite(n) ? n : d; };
  for (const m of String(markup).matchAll(/<(path|circle|ellipse|rect|line|polyline|polygon)\b([^>]*?)\/?>/g)) {
    const a = attrs(m[2]), kind = m[1], fill = a.fill === 'currentColor' ? 'solid' : 'none';
    let segs = [];
    if (kind === 'path') segs = parsePath(a.d || '');
    else if (kind === 'circle') segs = ellipseSegs(N(a.cx) - N(a.r), N(a.cy) - N(a.r), N(a.r) * 2, N(a.r) * 2);
    else if (kind === 'ellipse') segs = ellipseSegs(N(a.cx) - N(a.rx), N(a.cy) - N(a.ry), N(a.rx) * 2, N(a.ry) * 2);
    else if (kind === 'rect') segs = rectSegs(N(a.x), N(a.y), N(a.width), N(a.height), N(a.rx, N(a.ry)));
    else if (kind === 'line') segs = [['M', N(a.x1), N(a.y1)], ['L', N(a.x2), N(a.y2)]];
    else { const pts = (a.points || '').trim().split(/[\s,]+/).map(Number); const p = []; for (let i = 0; i + 1 < pts.length; i += 2) p.push([pts[i], pts[i + 1]]); if (p.length > 1) segs = [['M', ...p[0]], ...p.slice(1).map(q => ['L', ...q]), ...(kind === 'polygon' ? [['Z']] : [])]; }
    if (segs.length) out.push({ segs, fill });
  }
  return out;
}

// ---------------------------------------------------------------- images
const imgCache = new Map();
function b64ToBytes(b64, max = 4096) {
  try { const s = atob(b64.slice(0, Math.ceil(max * 4 / 3) + 8).replace(/[^A-Za-z0-9+/]/g, '').slice(0, Math.floor(Math.min(b64.length, Math.ceil(max * 4 / 3)) / 4) * 4)); const u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; } catch (e) { return null; }
}
// Natural size from the header bytes of PNG / JPEG / GIF / WebP / SVG data. Returns { w, h } or null.
export function sniffImageSize(bytes, text) {
  const b = bytes; if (!b || b.length < 10) return null;
  const u32 = o => (b[o] << 24 | b[o + 1] << 16 | b[o + 2] << 8 | b[o + 3]) >>> 0;
  if (b[0] === 0x89 && b[1] === 0x50 && b.length >= 24) return { w: u32(16), h: u32(20) };
  if (b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46) return { w: b[6] | b[7] << 8, h: b[8] | b[9] << 8 };
  if (b[0] === 0x52 && b[1] === 0x49 && b[8] === 0x57 && b[9] === 0x45) { // RIFF WEBP
    const t = String.fromCharCode(b[12], b[13], b[14], b[15]);
    if (t === 'VP8 ' && b.length > 30) return { w: (b[26] | b[27] << 8) & 0x3fff, h: (b[28] | b[29] << 8) & 0x3fff };
    if (t === 'VP8L' && b.length > 25) { const v = b[21] | b[22] << 8 | b[23] << 16 | b[24] << 24; return { w: (v & 0x3fff) + 1, h: ((v >> 14) & 0x3fff) + 1 }; }
    if (t === 'VP8X' && b.length > 29) return { w: 1 + (b[24] | b[25] << 8 | b[26] << 16), h: 1 + (b[27] | b[28] << 8 | b[29] << 16) };
  }
  if (b[0] === 0xff && b[1] === 0xd8) { // JPEG: walk the markers
    let i = 2;
    while (i + 9 < b.length) {
      if (b[i] !== 0xff) { i++; continue; }
      const m = b[i + 1];
      if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return { h: b[i + 5] << 8 | b[i + 6], w: b[i + 7] << 8 | b[i + 8] };
      i += 2 + (b[i + 2] << 8 | b[i + 3]);
    }
  }
  return null;
}
function svgSize(text) {
  const m = /<svg\b[^>]*>/i.exec(text); if (!m) return null;
  const tag = m[0], vb = /viewBox\s*=\s*["']\s*([-\d.eE]+)[\s,]+([-\d.eE]+)[\s,]+([\d.eE]+)[\s,]+([\d.eE]+)/i.exec(tag);
  const w = /\swidth\s*=\s*["']([\d.]+)(px)?["']/i.exec(tag), h = /\sheight\s*=\s*["']([\d.]+)(px)?["']/i.exec(tag);
  if (vb && +vb[3] > 0 && +vb[4] > 0) return { w: +vb[3], h: +vb[4] };
  if (w && h) return { w: +w[1], h: +h[1] };
  return null;
}
async function blobToDataUrl(blob) {
  const buf = new Uint8Array(await blob.arrayBuffer()); let s = '';
  for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
  return `data:${blob.type || 'application/octet-stream'};base64,${btoa(s)}`;
}
function decodeSize(href) {
  return new Promise(res => {
    if (typeof Image === 'undefined') return res(null);
    const im = new Image(); im.onload = () => res({ w: im.naturalWidth || 0, h: im.naturalHeight || 0 }); im.onerror = () => res(null); im.src = href;
  });
}
// -> { href (data URI), w, h } or null when the picture cannot be used.
const parseDataUrl = s => {
  const i = s.indexOf(','); if (!/^data:/i.test(s) || i < 0) return null;
  const meta = s.slice(5, i).split(';').map(x => x.trim()), mime = (meta[0] || 'text/plain').toLowerCase();
  return { mime, b64: meta.slice(1).some(x => x.toLowerCase() === 'base64'), body: s.slice(i + 1) };
};
export { parseDataUrl };
// -> { href (data URI), w, h } or null when the picture cannot be used.
export function resolveImage(src) {
  if (typeof src !== 'string' || !src) return Promise.resolve(null);
  let p = imgCache.get(src);
  if (!p) {
    p = (async () => {
      let href = src;
      if (/^data:/i.test(src)) {
        const m = parseDataUrl(src); if (!m) return null;
        if (!/^image\//.test(m.mime)) return null;
        if (m.b64 && !/^[A-Za-z0-9+/=\s]*$/.test(m.body)) return null; // never let a stray quote into an attribute
        if (m.mime.startsWith('image/svg') && !m.b64) { try { href = 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(decodeURIComponent(m.body)))); } catch (e) { return null; } }
      } else if (/^(https?:|blob:|\/|\.)/i.test(src)) {
        try { const r = await fetch(src); if (!r.ok) return null; href = await blobToDataUrl(await r.blob()); } catch (e) { return null; }
      } else return null;
      let size = null;
      const m = parseDataUrl(href);
      if (m) {
        if (/svg/.test(m.mime)) { try { size = svgSize(m.b64 ? atob(m.body) : decodeURIComponent(m.body)); } catch (e) { size = null; } }
        else if (m.b64) size = sniffImageSize(b64ToBytes(m.body));
      }
      if (!size || !size.w || !size.h) size = await decodeSize(href);
      if (!size || !size.w || !size.h) return null;
      return { href, w: size.w, h: size.h };
    })();
    imgCache.set(src, p);
    if (imgCache.size > 64) imgCache.delete(imgCache.keys().next().value);
  }
  return p;
}

// ---------------------------------------------------------------- text layout
const metricsCache = new WeakMap();
function glyphCache(ot) {
  let c = metricsCache.get(ot);
  if (!c) {
    let kern = null;
    try {
      if (ot.position && ot.position.getKerningTables) {
        const gp = ot.tables.gpos, has = t => gp && gp.scripts && gp.scripts.some(s => s.tag === t);
        kern = ot.position.getKerningTables(has('latn') ? 'latn' : ot.position.getDefaultScriptName());
      }
    } catch (e) { kern = null; }
    c = { paths: new Map(), adv: new Map(), kern, map: new Map() };
    metricsCache.set(ot, c);
  }
  return c;
}
function glyphFor(ot, ch) {
  const c = glyphCache(ot); let g = c.map.get(ch);
  if (!g) { g = ot.charToGlyph(ch); c.map.set(ch, g); }
  return g;
}
// Pair kerning like HarfBuzz: every lookup of the kern feature contributes (the first subtable that matches inside a lookup wins).
// opentype.js stops at the first lookup, which misses fonts that spread kerning over several lookups.
const kernPair = (ot, a, b) => {
  const c = glyphCache(ot), pos = ot.position;
  if (!c.kern) { try { return ot.getKerningValue(a, b); } catch (e) { return 0; } }
  let total = 0;
  try {
    for (const lk of c.kern) {
      for (const st of lk.subtables) {
        const ci = pos.getCoverageIndex(st.coverage, a.index);
        if (ci < 0) continue;
        if (st.posFormat === 1) {
          const pr = st.pairSets[ci].find(p => p.secondGlyph === b.index);
          if (pr) { total += (pr.value1 && pr.value1.xAdvance) || 0; break; }
        } else if (st.posFormat === 2) {
          const rec = st.classRecords[pos.getGlyphClass(st.classDef1, a.index)];
          const pr = rec && rec[pos.getGlyphClass(st.classDef2, b.index)];
          total += (pr && pr.value1 && pr.value1.xAdvance) || 0; break;
        }
      }
    }
  } catch (e) { return 0; }
  return total;
};
// Outline of a glyph in font units, y down, baseline at 0.
function glyphSegs(ot, g) {
  const c = glyphCache(ot); let s = c.paths.get(g.index);
  if (!s) {
    s = [];
    try { for (const k of g.getPath(0, 0, ot.unitsPerEm).commands) s.push(k.type === 'Z' ? ['Z'] : k.type === 'M' || k.type === 'L' ? [k.type, k.x, k.y] : k.type === 'Q' ? ['Q', k.x1, k.y1, k.x, k.y] : ['C', k.x1, k.y1, k.x2, k.y2, k.x, k.y]); } catch (e) { s = []; }
    c.paths.set(g.index, s);
  }
  return s;
}
// Shape one run of text (no spaces) into glyph positions: [{ g, x, adv }], width. Kerning on; letter-spacing ls in px.
function shapeRun(ot, str, size, ls) {
  const sc = size / ot.unitsPerEm, out = []; let x = 0, prev = null;
  for (const ch of str) {
    const g = glyphFor(ot, ch);
    if (prev) x += kernPair(ot, prev, g) * sc;
    const adv = (g.advanceWidth || 0) * sc;
    out.push({ g, x, adv, ch });
    x += adv + ls; prev = g;
  }
  return { glyphs: out, w: out.length ? x - ls : 0 };
}
const NBSP = / /g;
const isWide = ch => /[ᄀ-ᅟ⺀-鿿가-힯豈-﫿＀-￯]|[\ud800-\udbff][\udc00-\udfff]/.test(ch);
let measureCtx = null;
function fallbackWidth(str, size, weight, italic) {
  if (typeof document !== 'undefined') {
    try {
      measureCtx ||= document.createElement('canvas').getContext('2d');
      measureCtx.font = `${italic ? 'italic ' : ''}${weight} ${size}px ${SYSTEM_STACK}`;
      return measureCtx.measureText(str).width;
    } catch (e) { /* use the estimate */ }
  }
  let w = 0; for (const ch of str) w += (isWide(ch) ? 1 : ch === ' ' ? .3 : .56) * size; return w;
}

// Core layout. `font` is { ot } or null (system-font fallback). Returns everything the renderer and the editor need.
// Lines are shaped as whole strings (kerning also applies across spaces, like the browser does).
function layoutCore(el, font) {
  const ot = font && font.ot;
  const raw = String(el.text || '');
  let text = el.upper ? raw.toUpperCase() : raw;
  text = text.replace(NBSP, ' ').replace(/\r\n?/g, '\n');
  const size0 = clamp(el.size || 16, 1, 5000), lhM = clamp(el.lh || 1.15, .5, 4);
  const fallback = !ot || missingChars(ot, text.replace(/\n/g, '')).length > 0;
  const curve = clamp(el.curve || 0, -100, 100);
  const theta = Math.abs(curve) / 100 * Math.PI;
  const curved = theta > 0.002;
  const boxW = el.w > 0 ? el.w : Infinity;
  const upm = ot ? ot.unitsPerEm : 1000;
  const asc = ot ? (ot.ascender || ot.tables.hhea.ascender || 0.9 * upm) : 0.93 * upm;
  const desc = ot ? (ot.descender || ot.tables.hhea.descender || -0.25 * upm) : -0.22 * upm;
  let size = size0;
  const lsOf = s => (el.ls || 0) / 1000 * s;
  const memo = new Map();
  const measure = (str, s) => {
    const k = s + '|' + str; let v = memo.get(k);
    if (v === undefined) {
      v = fallback ? fallbackWidth(str, s, el.weight, el.italic) + lsOf(s) * Math.max(0, Array.from(str).length - 1) : shapeRun(ot, str, s, lsOf(s)).w;
      memo.set(k, v);
    }
    return v;
  };
  const paras = (el.fit === 'shrink' ? text.replace(/\n+/g, ' ') : text).split('\n');
  if (el.fit === 'shrink') {
    const wid = measure(paras[0].replace(/\s+$/, ''), size0);
    const k = curved ? 2 * Math.sin(theta / 2) / theta : 1; // chord / arc length
    if (boxW !== Infinity && wid * k > boxW && wid > 0) size = Math.max(1, size0 * boxW / (wid * k));
  }
  const wrapW = el.fit === 'shrink' || curved ? Infinity : boxW;
  const trimEnd = s => s.replace(/\s+$/, '');
  // greedy wrap on whole-line widths
  const lines = []; // { str, last }
  for (const para of paras) {
    const words = para.split(' ');
    let cur = null;
    const flush = last => { lines.push({ str: cur === null ? '' : cur, last }); cur = null; };
    for (const wd of words) {
      if (cur === null) {
        if (wrapW !== Infinity && wd.length > 1 && measure(trimEnd(wd), size) > wrapW + 0.01) { // one word wider than the box: break it by characters
          let piece = '';
          for (const ch of Array.from(wd)) {
            if (piece && measure(piece + ch, size) > wrapW + 0.01) { cur = piece; flush(false); piece = ch; } else piece += ch;
          }
          cur = piece;
        } else cur = wd;
        continue;
      }
      const cand = cur + ' ' + wd;
      if (wrapW !== Infinity && trimEnd(cand) !== trimEnd(cur) && measure(trimEnd(cand), size) > wrapW + 0.01) { flush(false); cur = wd; } else cur = cand;
    }
    flush(true);
  }
  const lineH = lhM * size;
  const content = (asc - desc) / upm * size, lead = (lineH - content) / 2, ascPx = asc / upm * size;
  const out = [];
  let sagMax = 0, widest = 0;
  for (const ln of lines) {
    const str = trimEnd(ln.str);
    let L = measure(str, size);
    const spaces = (str.replace(/^\s+/, '').match(/ /g) || []).length;
    const justify = el.align === 'justify' && !ln.last && spaces > 0 && wrapW !== Infinity && !curved;
    let extra = 0;
    if (justify) { extra = (wrapW - L) / spaces; L = wrapW; }
    const R = curved ? L / theta : 0, chord = curved ? 2 * R * Math.sin(theta / 2) : L, sag = curved ? R * (1 - Math.cos(theta / 2)) : 0;
    sagMax = Math.max(sagMax, sag); widest = Math.max(widest, chord);
    out.push({ str, L, justify, extra, R, chord, sag, last: ln.last });
  }
  const textW = boxW === Infinity ? widest : boxW;
  const res = [];
  for (let i = 0; i < out.length; i++) {
    const o = out[i];
    const base = i * lineH + lead + ascPx + (curve < 0 ? sagMax : 0);
    const free = textW - o.chord;
    let x0 = el.align === 'center' ? free / 2 : el.align === 'right' ? free : 0;
    if (!Number.isFinite(x0)) x0 = 0;
    res.push({ text: o.str, x: x0, y: base, w: o.chord, len: o.L, justify: o.justify, extra: o.extra, R: o.R, sag: o.sag, last: o.last });
  }
  const h = Math.max(lineH * lines.length, 0) + (curved ? sagMax : 0);
  return { lines: res, w: textW, h, size, curved, curve, theta, fallback, ascPx, lineH, lead, ot, asc, desc, upm, widest, sagMax };
}

// Emit one laid-out line (and glyphs) as path segments in element coordinates (box origin at bx,by).
function lineSegs(L, ln, bx, by, font, italicSkew) {
  const ot = L.ot, size = L.size, sc = size / ot.unitsPerEm, segs = [];
  const emit = (g, ox, oy, rot, shiftX) => {
    const gs = glyphSegs(ot, g); if (!gs.length) return;
    const cs = Math.cos(rot), sn = Math.sin(rot);
    for (const s of gs) {
      if (s[0] === 'Z') { segs.push(s); continue; }
      const o = [s[0]];
      for (let k = 1; k < s.length; k += 2) {
        let u = s[k] * sc, v = s[k + 1] * sc;
        if (italicSkew) u += -v * italicSkew;
        u += shiftX;
        o.push(ox + u * cs - v * sn, oy + u * sn + v * cs);
      }
      segs.push(o);
    }
  };
  const run = shapeRun(ot, ln.text, size, L.lsPx || 0);
  let spaces = 0, started = false;
  for (const gl of run.glyphs) {
    if (gl.ch === ' ') { if (started) spaces++; continue; }
    started = true;
    const along = gl.x + (ln.justify ? ln.extra * spaces : 0);
    if (!L.curved) { emit(gl.g, bx + ln.x + along, by + ln.y, 0, 0); continue; }
    // curved: place the glyph centre on the arc, rotate to the tangent
    const R = ln.R, phi = (along + gl.adv / 2 - ln.len / 2) / R;
    const cxp = bx + ln.x + ln.w / 2;
    if (L.curve > 0) { const cy = by + ln.y + R; emit(gl.g, cxp + R * Math.sin(phi), cy - R * Math.cos(phi), phi, -gl.adv / 2); }
    else { const cy = by + ln.y - R; emit(gl.g, cxp + R * Math.sin(phi), cy + R * Math.cos(phi), -phi, -gl.adv / 2); }
  }
  return segs;
}

async function fontForEl(el, warnings) {
  const f = await ensureFont(el.font, el.weight, !!el.italic);
  if (f.fallback && el.font !== 'inter' && warnings) warnings.push(`Font "${el.font}" could not be loaded, a fallback font was used.`);
  return f;
}

// Public: lay a text element out. Does not mutate the element. -> { lines:[{text,x,y,w}], w, h, size, curved, fallback }
export async function layoutText(el) {
  const t = normaliseTextEl(el);
  const font = await ensureFont(t.font, t.weight, !!t.italic);
  const L = layoutCore({ ...t, ls: t.ls }, font);
  L.lsPx = (t.ls || 0) / 1000 * L.size;
  return { lines: L.lines.map(l => ({ text: l.text, x: l.x, y: l.y, w: l.w })), w: L.w, h: L.h, size: L.size, curved: L.curved, fallback: L.fallback };
}
function normaliseTextEl(el) {
  const d = { type: 'text', text: '', font: 'inter', weight: 400, italic: false, size: 64, align: 'left', lh: 1.15, ls: 0, upper: false, curve: 0, fit: 'none', w: 480, h: 0 };
  const t = { ...d, ...(el || {}) };
  t.size = num(t.size, 64, 1, 5000); t.w = num(t.w, 480, 0, 1e5); t.lh = num(t.lh, 1.15, .5, 4); t.ls = num(t.ls, 0, -500, 3000); t.curve = num(t.curve, 0, -100, 100);
  t.weight = num(t.weight, 400, 100, 900); t.text = String(t.text == null ? '' : t.text);
  return t;
}
export async function warmFonts(project) {
  const list = usedFonts(project || {});
  await Promise.all(list.map(f => ensureFont(f.id, f.weight, f.italic)));
  return list.length;
}

// ---------------------------------------------------------------- scene building
function ctxNew(opts, project) { return { opts, project, warnings: [], seen: new Set() }; }
const warnOnce = (ctx, m) => { if (!ctx.seen.has(m) && ctx.warnings.length < 60) { ctx.seen.add(m); ctx.warnings.push(m); } };
const solidAlpha = c => { const p = typeof c === 'string' ? parseColor(c) : { a: 1 }; return p.a; };

function pathPrim(segs, fill, stroke, rule, box, dec) {
  return { t: 'p', d: segsToD(segs, dec), segs, fill: fill || null, rule: rule || 'nonzero', stroke: stroke && stroke.w > 0 ? stroke : null, box };
}
function strokeOf(s) { return s && s.w > 0 ? { color: s.color, w: s.w, dash: s.dash && s.dash.length ? s.dash : null, cap: s.cap || 'butt', join: s.join || 'miter' } : null; }

async function nodeForEl(el, ctx, depth = 0) {
  if (!el || el.hidden) return null;
  try {
    const node = await buildNode(el, ctx, depth);
    return node;
  } catch (e) {
    warnOnce(ctx, `An element (${el.type || 'unknown'}) could not be drawn and was skipped.`);
    return null;
  }
}

async function buildNode(el, ctx, depth) {
  const dec = ctx.opts.forThumb ? 1 : 2;
  let box = { x: el.x, y: el.y, w: el.w, h: el.h };
  const node = { id: el.id, type: el.type, opacity: clamp(el.opacity ?? 1, 0, 1), blend: el.blend || 'normal', shadow: el.shadow || null, prims: [], kids: [], box, flipX: !!el.flipX, flipY: !!el.flipY, rot: el.rot || 0 };
  switch (el.type) {
    case 'text': await buildText(el, node, ctx, dec); box = node.box; break;
    case 'shape': buildShape(el, node, dec); break;
    case 'icon': await buildIcon(el, node, ctx, dec); break;
    case 'image': await buildImage(el, node, ctx, dec); break;
    case 'qr': await buildQR(el, node, ctx, dec); break;
    case 'group': {
      const sx = el.iw > 0 ? el.w / el.iw : 1, sy = el.ih > 0 ? el.h / el.ih : 1;
      node.inner = [sx, 0, 0, sy, el.x, el.y];
      for (const k of el.els || []) { const kn = await nodeForEl(k, ctx, depth + 1); if (kn) node.kids.push(kn); }
      break;
    }
    default: return null;
  }
  node.box = box;
  const c = { x: box.x + box.w / 2, y: box.y + box.h / 2 };
  let m = mT(c.x, c.y);
  if (node.rot) m = mmul(m, mR(node.rot));
  if (node.flipX || node.flipY) m = mmul(m, mS(node.flipX ? -1 : 1, node.flipY ? -1 : 1));
  m = mmul(m, mT(-c.x, -c.y));
  node.m = m;
  // drawn extent (geometry + strokes + children) before this node's own matrix, then its bounds on the page
  let d = { x0: box.x, y0: box.y, x1: box.x + box.w, y1: box.y + box.h };
  for (const p of node.prims) d = unionD(d, primExtent(p));
  for (const k of node.kids) {
    const r = k.rbox, pts = [[r.x, r.y], [r.x + r.w, r.y], [r.x, r.y + r.h], [r.x + r.w, r.y + r.h]].map(q => mapply(node.inner, q[0], q[1]));
    d = unionD(d, { x0: Math.min(...pts.map(q => q[0])), y0: Math.min(...pts.map(q => q[1])), x1: Math.max(...pts.map(q => q[0])), y1: Math.max(...pts.map(q => q[1])) });
  }
  node.dbox = { x: d.x0, y: d.y0, w: d.x1 - d.x0, h: d.y1 - d.y0 };
  const cs = [[d.x0, d.y0], [d.x1, d.y0], [d.x0, d.y1], [d.x1, d.y1]].map(q => mapply(m, q[0], q[1]));
  node.rbox = { x: Math.min(...cs.map(q => q[0])), y: Math.min(...cs.map(q => q[1])), w: 0, h: 0 };
  node.rbox.w = Math.max(...cs.map(q => q[0])) - node.rbox.x; node.rbox.h = Math.max(...cs.map(q => q[1])) - node.rbox.y;
  return node;
}
const unionD = (a, b) => b ? { x0: Math.min(a.x0, b.x0), y0: Math.min(a.y0, b.y0), x1: Math.max(a.x1, b.x1), y1: Math.max(a.y1, b.y1) } : a;
function primExtent(p) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  if (p.t === 'p') {
    for (const s of p.segs) for (let k = 1; k < s.length; k += 2) { x0 = Math.min(x0, s[k]); x1 = Math.max(x1, s[k]); y0 = Math.min(y0, s[k + 1]); y1 = Math.max(y1, s[k + 1]); }
    const w = p.stroke ? p.stroke.w * (p.stroke.join === 'miter' ? 2 : .5) : 0;
    return x0 === Infinity ? null : { x0: x0 - w, y0: y0 - w, x1: x1 + w, y1: y1 + w };
  }
  if (p.t === 'i') { for (const s of p.clip) for (let k = 1; k < s.length; k += 2) { x0 = Math.min(x0, s[k]); x1 = Math.max(x1, s[k]); y0 = Math.min(y0, s[k + 1]); y1 = Math.max(y1, s[k + 1]); } const pad = p.filter && p.filter.blur ? p.filter.blur * 2 : 0; return x0 === Infinity ? null : { x0, y0, x1, y1 }; }
  if (p.t === 't') { const b = p.box; return { x0: b.x, y0: b.y, x1: b.x + b.w, y1: b.y + b.h }; }
  return null;
}

// -- text
async function buildText(el, node, ctx, dec) {
  const t = normaliseTextEl(el);
  t.fill = el.fill === undefined ? '#111111' : el.fill; t.stroke = el.stroke; t.bg = el.bg; t.autoH = el.autoH !== false; t.valign = el.valign; t.align = el.align || 'left';
  const font = ctx.opts.outlines === false ? { ot: null } : await fontForEl(el, null);
  if (font.fallback && el.font && el.font !== 'inter' && !FONT_BY_ID[el.font]) warnOnce(ctx, `Font "${el.font}" is not available, Inter was used.`);
  const L = layoutCore(t, font);
  L.lsPx = t.ls / 1000 * L.size;
  const box = { x: el.x, y: el.y, w: el.w, h: t.autoH ? L.h : el.h };
  if (t.autoH && el.w <= 0) box.w = L.w;
  node.box = box;
  const boxW = box.w;
  // vertical alignment inside a fixed-height box
  let dy = 0;
  if (!t.autoH) { const free = box.h - L.h; dy = el.valign === 'middle' ? free / 2 : el.valign === 'bottom' ? free : 0; }
  const bx = box.x, by = box.y + dy;
  if (!L.lines.length || !String(t.text).trim()) { if (t.bg && String(t.text).trim()) { /* nothing */ } return; }
  // background pill
  if (t.bg && t.bg.color) {
    const minX = Math.min(...L.lines.map(l => l.x)), maxX = Math.max(...L.lines.map(l => l.x + l.w));
    const x = bx + minX - t.bg.padX, y = by - t.bg.padY, w = maxX - minX + 2 * t.bg.padX, h = L.h + 2 * t.bg.padY;
    node.prims.push(pathPrim(rectSegs(x, y, w, h, t.bg.radius), t.bg.color, null, 'nonzero', { x, y, w, h }, dec));
  }
  const skew = font.synthItalic ? 0.2126 : 0;
  if (L.fallback) {
    if (font.ot === undefined || font.ot === null || L.fallback) {
      const miss = font && font.ot ? missingChars(font.ot, t.text.replace(/\n/g, '')) : [];
      warnOnce(ctx, miss.length ? `Text "${t.text.slice(0, 24)}" uses a system font because ${(FONT_BY_ID[t.font] || { name: t.font }).name} has no glyph for ${miss.slice(0, 4).join(' ')}.` : `Text "${t.text.slice(0, 24)}" uses a system font.`);
    }
    const fam = ctx.opts.outlines === false && font.ot ? fontCss(t.font) : SYSTEM_STACK;
    const anchor = t.align === 'center' ? 'middle' : t.align === 'right' ? 'end' : 'start';
    const lines = L.lines.map(l => ({ text: l.text, x: bx + (anchor === 'middle' ? boxW / 2 : anchor === 'end' ? boxW : 0), y: by + l.y }));
    if (L.curved) warnOnce(ctx, 'Curved text needs a font that has every character; the curve was ignored for a system-font line.');
    node.prims.push({ t: 't', lines, family: fam, size: L.size, weight: Math.round(t.weight), italic: !!el.italic, fill: t.fill, stroke: t.stroke && t.stroke.w > 0 ? t.stroke : null, anchor, ls: L.size * t.ls / 1000, box: { ...box }, upper: false });
    node.systemFont = true;
    return;
  }
  let segs = [];
  for (const ln of L.lines) segs = segs.concat(lineSegs(L, ln, bx, by, font, skew));
  if (!segs.length) return;
  const d = segsToD(segs, dec);
  if (t.stroke && t.stroke.w > 0) node.prims.push({ t: 'p', d, segs, fill: null, rule: 'nonzero', stroke: { color: t.stroke.color, w: t.stroke.w * 2, dash: null, cap: 'round', join: 'round' }, box: { ...box }, clipTextStroke: true });
  node.prims.push({ t: 'p', d, segs, fill: t.fill, rule: 'nonzero', stroke: null, box: { ...box } });
}

// -- shapes
function buildShape(el, node, dec) {
  const { x, y, w, h } = el;
  const box = { x, y, w, h };
  const stroke = strokeOf(el.stroke);
  if (el.kind === 'line') {
    if (stroke) node.prims.push(pathPrim(shapeSegs(el, x, y, w, h).segs, null, stroke, 'nonzero', box, dec));
    else if (el.fill) node.prims.push(pathPrim(rectSegs(x, y, w, Math.max(h, 0.5), 0), el.fill, null, 'nonzero', box, dec));
    return;
  }
  const { segs, rule } = shapeSegs(el, x, y, w, h);
  if (!segs.length) return;
  node.prims.push(pathPrim(segs, el.fill, stroke, rule, box, dec));
}

// -- icons (lucide stroke icons and solid filled art)
async function buildIcon(el, node, ctx, dec) {
  const { x, y, w, h } = el, box = { x, y, w, h };
  const id = String(el.icon || '');
  const [kind, name] = id.includes(':') ? [id.slice(0, id.indexOf(':')), id.slice(id.indexOf(':') + 1)] : ['lucide', id];
  if (kind === 'solid') {
    const mod = await getSolids(); const sd = mod && mod.SOLIDS && mod.SOLIDS[name];
    if (!sd) { warnOnce(ctx, `Shape "${name}" was not found.`); return; }
    const segs = fitSegs(parsePath(sd.d), sd.vb || [0, 0, 100, 100], x, y, w, h);
    const fill = el.fill || (el.stroke ? null : '#111111');
    node.prims.push(pathPrim(segs, fill, strokeOf(el.stroke && { ...el.stroke, w: el.stroke.w }), 'evenodd', box, dec));
    return;
  }
  const mod = await getIcons(); const markup = mod && mod.ICONS && mod.ICONS[name];
  if (!markup) { warnOnce(ctx, `Icon "${name}" was not found.`); return; }
  const s = Math.min(w, h) / 24, ox = x + (w - 24 * s) / 2, oy = y + (h - 24 * s) / 2;
  const M = [s, 0, 0, s, ox, oy];
  const st = el.stroke || { color: '#111111', w: 2, cap: 'round', join: 'round' };
  for (const p of iconPrims(markup)) {
    const segs = transformSegs(p.segs, M);
    const closedFill = p.fill === 'solid' ? (st.color) : el.fill;
    node.prims.push(pathPrim(segs, closedFill || null, st.w > 0 && p.fill !== 'solid' ? { color: st.color, w: st.w * s, dash: null, cap: st.cap || 'round', join: st.join || 'round' } : null, 'nonzero', box, dec));
  }
}

// -- images
async function buildImage(el, node, ctx, dec) {
  const { x, y, w, h } = el, box = { x, y, w, h };
  if (w <= 0 || h <= 0) return;
  const img = await resolveImage(el.src);
  if (!img) { if (el.src) warnOnce(ctx, 'A picture could not be read and was left out.'); return; }
  const fx = el.fx || { x: 0, y: 0, zoom: 1 };
  let s = (el.fit === 'contain' ? Math.min(w / img.w, h / img.h) : Math.max(w / img.w, h / img.h)) * clamp(fx.zoom || 1, .1, 20);
  const dw = img.w * s, dh = img.h * s;
  let ix = x + (w - dw) / 2 + (fx.x || 0) * w, iy = y + (h - dh) / 2 + (fx.y || 0) * h;
  if (el.fit !== 'contain') { if (dw >= w) ix = clamp(ix, x + w - dw, x); if (dh >= h) iy = clamp(iy, y + h - dh, y); }
  const clip = maskSegs(el.mask || 'none', x, y, w, h, el.radius || 0);
  const f = el.filter || {};
  const filter = (f.brightness !== 1 || f.contrast !== 1 || f.saturate !== 1 || f.blur > 0 || f.gray > 0 || f.sepia > 0 || f.duo) ? { brightness: f.brightness, contrast: f.contrast, saturate: f.saturate, blur: f.blur, gray: f.gray, sepia: f.sepia, ...(f.duo ? { duo: f.duo } : {}) } : null;
  node.prims.push({ t: 'i', href: img.href, nw: img.w, nh: img.h, x: ix, y: iy, w: dw, h: dh, clip, clipD: segsToD(clip, dec), filter, box });
  if (el.stroke && el.stroke.w > 0) node.prims.push(pathPrim(clip, null, { color: el.stroke.color, w: el.stroke.w, dash: null, cap: 'butt', join: 'round' }, 'nonzero', box, dec));
}

// -- QR
async function buildQR(el, node, ctx, dec) {
  const { x, y, w, h } = el, box = { x, y, w, h };
  if (w <= 0 || h <= 0) return;
  const q = await getQR();
  if (!q) { warnOnce(ctx, 'The QR code module could not be loaded.'); return; }
  if (!String(el.data || '').trim()) { warnOnce(ctx, 'A QR code has no content and was left out.'); return; }
  let enc;
  try { enc = q.encode(String(el.data), el.ecc || 'M'); } catch (e) { enc = { ok: false }; }
  if (!enc.ok) { warnOnce(ctx, 'The QR code content is too long to fit in a code and was left out.'); return; }
  const quiet = clamp(el.quiet ?? 2, 0, 8), total = enc.n + 2 * quiet, cell = Math.min(w, h) / total;
  const side = cell * total, ox = x + (w - side) / 2, oy = y + (h - side) / 2;
  if (el.bg) node.prims.push(pathPrim(rectSegs(ox, oy, side, side, el.radius || 0), el.bg, null, 'nonzero', box, dec));
  const segs = transformSegs(parsePath(q.buildPath({ n: enc.n, mat: enc.mat, style: el.style === 'rounded' || el.style === 'dots' ? el.style : 'square' })), [cell, 0, 0, cell, ox + quiet * cell, oy + quiet * cell]);
  node.prims.push(pathPrim(segs, el.fg || '#111111', null, 'evenodd', box, dec));
}

// ---------------------------------------------------------------- scene
// -> { view:{x,y,w,h} (du), page:{w,h}, bleed, items:[node], bg: prim[]|null, marks, warnings }
export async function buildScene(project, opts = {}) {
  const p = normalise(project);
  const ctx = ctxNew(opts, p);
  const pw = p.page.w, ph = p.page.h;
  let bleed = opts.bleed === true ? (p.page.bleed || 12.5) : (typeof opts.bleed === 'number' && opts.bleed > 0 ? opts.bleed : 0);
  bleed = clamp(bleed, 0, 200);
  const slug = opts.cropMarks ? bleed + 26 : bleed;
  let view = { x: -slug, y: -slug, w: pw + 2 * slug, h: ph + 2 * slug };
  if (opts.crop) view = { x: opts.crop.x, y: opts.crop.y, w: opts.crop.w, h: opts.crop.h };
  const only = opts.only ? new Set(opts.only) : null;
  const els = opts.bgOnly ? [] : only ? p.els.filter(e => only.has(e.id)) : p.els;
  const items = [];
  for (const e of els) { const n = await nodeForEl(e, ctx); if (n) items.push(n); }
  // background
  let bg = null;
  const showBg = !opts.transparent && !opts.hideBg && !only && p.bg !== null && p.bg !== undefined;
  if (showBg) {
    const bx = -bleed, by = -bleed, bw = pw + 2 * bleed, bh = ph + 2 * bleed;
    if (p.bg && typeof p.bg === 'object' && p.bg.image) {
      const img = await resolveImage(p.bg.image);
      bg = [];
      if (img) {
        const s = p.bg.fit === 'contain' ? Math.min(bw / img.w, bh / img.h) : Math.max(bw / img.w, bh / img.h), dw = img.w * s, dh = img.h * s;
        bg.push({ t: 'i', href: img.href, nw: img.w, nh: img.h, x: bx + (bw - dw) / 2, y: by + (bh - dh) / 2, w: dw, h: dh, clip: rectSegs(bx, by, bw, bh, 0), clipD: segsToD(rectSegs(bx, by, bw, bh, 0)), filter: null, box: { x: bx, y: by, w: bw, h: bh } });
        if (p.bg.dim > 0) bg.push(pathPrim(rectSegs(bx, by, bw, bh, 0), `#000000${Math.round(p.bg.dim * 255).toString(16).padStart(2, '0')}`, null, 'nonzero', { x: bx, y: by, w: bw, h: bh }, 2));
      } else { warnOnce(ctx, 'The background picture could not be read.'); bg.push(pathPrim(rectSegs(bx, by, bw, bh, 0), '#ffffff', null, 'nonzero', { x: bx, y: by, w: bw, h: bh }, 2)); }
    } else bg = [pathPrim(rectSegs(bx, by, bw, bh, 0), p.bg, null, 'nonzero', { x: bx, y: by, w: bw, h: bh }, 2)];
  }
  const marks = opts.cropMarks ? cropMarkSegs(pw, ph, bleed) : null;
  return { project: p, view, page: { w: pw, h: ph }, bleed, slug, items, bg, marks, warnings: ctx.warnings, opts };
}
function cropMarkSegs(pw, ph, bleed) {
  const off = bleed + 3, len = 16, segs = [];
  for (const [cx, cy, sx, sy] of [[0, 0, -1, -1], [pw, 0, 1, -1], [pw, ph, 1, 1], [0, ph, -1, 1]]) {
    segs.push(['M', cx + sx * off, cy], ['L', cx + sx * (off + len), cy], ['M', cx, cy + sy * off], ['L', cx, cy + sy * (off + len)]);
  }
  return segs;
}

// ---------------------------------------------------------------- SVG serialisation
function colorAttr(c) { const t = normColor(c) || '#000000'; return t.length === 9 ? [t.slice(0, 7), parseInt(t.slice(7), 16) / 255] : [t, 1]; }
class Defs {
  constructor() { this.n = 0; this.out = []; this.cache = new Map(); }
  id(p) { return p + (++this.n); }
  add(s) { this.out.push(s); }
  once(key, make) { let v = this.cache.get(key); if (!v) { v = make(); this.cache.set(key, v); } return v; }
}
// Geometry of a gradient in the user space of its box: { type:'linear', x1,y1,x2,y2 } | { type:'radial', cx,cy,r }. Angles follow CSS (0 = to top, 90 = to right).
export function gradientGeometry(paint, box) {
  if (paint.type === 'linear') {
    const a = (paint.angle || 0) * RAD, dx = Math.sin(a), dy = -Math.cos(a), len = Math.abs(box.w * dx) + Math.abs(box.h * dy), cx = box.x + box.w / 2, cy = box.y + box.h / 2;
    return { type: 'linear', x1: cx - dx * len / 2, y1: cy - dy * len / 2, x2: cx + dx * len / 2, y2: cy + dy * len / 2 };
  }
  const cx = box.x + (paint.cx ?? .5) * box.w, cy = box.y + (paint.cy ?? .5) * box.h;
  const r = Math.max(...[[box.x, box.y], [box.x + box.w, box.y], [box.x, box.y + box.h], [box.x + box.w, box.y + box.h]].map(c => Math.hypot(c[0] - cx, c[1] - cy)), 1);
  return { type: 'radial', cx, cy, r };
}
function gradientDef(paint, box, defs) {
  const key = JSON.stringify([paint, box.x, box.y, box.w, box.h]);
  return defs.once(key, () => {
    const id = defs.id('g'), g = gradientGeometry(paint, box);
    const stops = paint.stops.map(([o, c]) => { const [col, a] = colorAttr(c); return `<stop offset="${fmt(o, 4)}" stop-color="${col}"${a < 1 ? ` stop-opacity="${fmt(a, 3)}"` : ''}/>`; }).join('');
    if (g.type === 'linear') defs.add(`<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${fmt(g.x1)}" y1="${fmt(g.y1)}" x2="${fmt(g.x2)}" y2="${fmt(g.y2)}">${stops}</linearGradient>`);
    else defs.add(`<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="${fmt(g.cx)}" cy="${fmt(g.cy)}" r="${fmt(g.r)}">${stops}</radialGradient>`);
    return id;
  });
}
// -> attribute string for fill
function fillAttrs(paint, box, defs) {
  if (!paint) return ' fill="none"';
  if (isGradient(paint)) return ` fill="url(#${gradientDef(paint, box, defs)})"`;
  const [c, a] = colorAttr(paint);
  return ` fill="${c}"${a < 1 ? ` fill-opacity="${fmt(a, 3)}"` : ''}`;
}
function strokeAttrs(st, box, defs) {
  if (!st) return '';
  let s;
  if (isGradient(st.color)) s = ` stroke="url(#${gradientDef(st.color, box, defs)})"`;
  else { const [c, a] = colorAttr(st.color); s = ` stroke="${c}"${a < 1 ? ` stroke-opacity="${fmt(a, 3)}"` : ''}`; }
  s += ` stroke-width="${fmt(st.w)}"`;
  if (st.cap && st.cap !== 'butt') s += ` stroke-linecap="${st.cap}"`;
  if (st.join && st.join !== 'miter') s += ` stroke-linejoin="${st.join}"`;
  if (st.dash && st.dash.length) s += ` stroke-dasharray="${st.dash.map(v => fmt(v)).join(' ')}"`;
  return s;
}
function imageFilterDef(f, defs) {
  const key = JSON.stringify(f);
  return defs.once(key, () => {
    const id = defs.id('f'); let x = '', cur = 'SourceGraphic', n = 0;
    const add = (tag, attrs, inner = '') => { const out = `r${++n}`; x += `<${tag} in="${cur}" ${attrs} result="${out}">${inner}</${tag}>`; cur = out; };
    if (f.brightness !== 1) { const b = fmt(f.brightness, 3); add('feComponentTransfer', '', `<feFuncR type="linear" slope="${b}"/><feFuncG type="linear" slope="${b}"/><feFuncB type="linear" slope="${b}"/>`); }
    if (f.contrast !== 1) { const c = fmt(f.contrast, 3), i = fmt(.5 - .5 * f.contrast, 3); add('feComponentTransfer', '', `<feFuncR type="linear" slope="${c}" intercept="${i}"/><feFuncG type="linear" slope="${c}" intercept="${i}"/><feFuncB type="linear" slope="${c}" intercept="${i}"/>`); }
    if (f.saturate !== 1) add('feColorMatrix', `type="saturate" values="${fmt(f.saturate, 3)}"`);
    if (f.gray > 0) add('feColorMatrix', `type="saturate" values="${fmt(1 - f.gray, 3)}"`);
    if (f.sepia > 0) { const a = f.sepia, m = [.393, .769, .189, .349, .686, .168, .272, .534, .131].map((v, i) => fmt((i % 3 === 0 ? 1 - a + a * v : (i % 3 === Math.floor(i / 3) ? 1 - a + a * v : a * v)), 4)); add('feColorMatrix', `type="matrix" values="${m[0]} ${m[1]} ${m[2]} 0 0 ${m[3]} ${m[4]} ${m[5]} 0 0 ${m[6]} ${m[7]} ${m[8]} 0 0 0 0 0 1 0"`); }
    if (f.duo) { // duotone: luminance, then a two-colour ramp (shadows -> a, highlights -> b)
      const A = parseColor(f.duo.a), B = parseColor(f.duo.b), t = (p, q) => `${fmt(p / 255, 4)} ${fmt(q / 255, 4)}`;
      add('feColorMatrix', 'type="matrix" values="0.2126 0.7152 0.0722 0 0 0.2126 0.7152 0.0722 0 0 0.2126 0.7152 0.0722 0 0 0 0 0 1 0"');
      add('feComponentTransfer', '', `<feFuncR type="table" tableValues="${t(A.r, B.r)}"/><feFuncG type="table" tableValues="${t(A.g, B.g)}"/><feFuncB type="table" tableValues="${t(A.b, B.b)}"/>`);
    }
    if (f.blur > 0) add('feGaussianBlur', `stdDeviation="${fmt(f.blur / 2, 2)}" edgeMode="duplicate"`);
    defs.add(`<filter id="${id}" x="-5%" y="-5%" width="110%" height="110%" color-interpolation-filters="sRGB">${x}</filter>`);
    return id;
  });
}
function primSVG(p, defs, dec, opts = {}) {
  if (p.t === 'p') return `<path d="${p.d}"${fillAttrs(p.fill, p.box, defs)}${p.rule === 'evenodd' ? ' fill-rule="evenodd"' : ''}${strokeAttrs(p.stroke, p.box, defs)}/>`;
  if (p.t === 'i') {
    const cid = defs.id('c'); defs.add(`<clipPath id="${cid}"><path d="${p.clipD}"/></clipPath>`);
    const fid = p.filter ? imageFilterDef(p.filter, defs) : null;
    const iid = defs.once('img:' + p.href, () => { const id = defs.id('i'); defs.add(`<image id="${id}" width="${p.nw}" height="${p.nh}" preserveAspectRatio="none" xlink:href="${esc(opts.imageHref ? opts.imageHref(p.href) : p.href)}"/>`); return id; });
    const tf = `matrix(${fmt(p.w / p.nw, 6)} 0 0 ${fmt(p.h / p.nh, 6)} ${fmt(p.x, dec)} ${fmt(p.y, dec)})`;
    return `<g clip-path="url(#${cid})"><use xlink:href="#${iid}" transform="${tf}"${fid ? ` filter="url(#${fid})"` : ''}/></g>`;
  }
  if (p.t === 't') {
    const st = p.stroke ? ` stroke="${colorAttr(p.stroke.color)[0]}" stroke-width="${fmt(p.stroke.w * 2)}" stroke-linejoin="round" paint-order="stroke"` : '';
    const body = p.lines.map(l => `<text x="${fmt(l.x)}" y="${fmt(l.y)}">${esc(l.text)}</text>`).join('');
    return `<g font-family="${esc(p.family)}" font-size="${fmt(p.size)}" font-weight="${p.weight}"${p.italic ? ' font-style="italic"' : ''} text-anchor="${p.anchor}"${p.ls ? ` letter-spacing="${fmt(p.ls)}"` : ''}${fillAttrs(p.fill, p.box, defs)}${st}>${body}</g>`;
  }
  return '';
}
const matrixAttr = m => `matrix(${m.map(v => fmt(v, 5)).join(' ')})`;
function nodeSVG(n, defs, opts, dec) {
  const outerAttrs = [];
  if (n.shadow && !opts.forThumb && (n.shadow.blur > 0 || n.shadow.x || n.shadow.y)) {
    const sh = n.shadow, id = defs.id('s'), sd = sh.blur / 2, pad = sd * 3 + 2, [col, a] = colorAttr(sh.color);
    const r = n.rbox;
    defs.add(`<filter id="${id}" filterUnits="userSpaceOnUse" x="${fmt(r.x - pad + Math.min(0, sh.x))}" y="${fmt(r.y - pad + Math.min(0, sh.y))}" width="${fmt(r.w + 2 * pad + Math.abs(sh.x))}" height="${fmt(r.h + 2 * pad + Math.abs(sh.y))}" color-interpolation-filters="sRGB"><feGaussianBlur in="SourceAlpha" stdDeviation="${fmt(sd, 2)}" result="b"/><feOffset in="b" dx="${fmt(sh.x)}" dy="${fmt(sh.y)}" result="o"/><feFlood flood-color="${col}" flood-opacity="${fmt(a, 3)}" result="c"/><feComposite in="c" in2="o" operator="in" result="s"/><feMerge><feMergeNode in="s"/><feMergeNode in="SourceGraphic"/></feMerge></filter>`);
    outerAttrs.push(`filter="url(#${id})"`);
  }
  if (n.opacity < 1) outerAttrs.push(`opacity="${fmt(n.opacity, 3)}"`);
  if (n.blend && n.blend !== 'normal') outerAttrs.push(`style="mix-blend-mode:${n.blend}"`);
  let tf = n.m; if (n.inner) tf = mmul(n.m, n.inner);
  const inner = n.prims.map(p => primSVG(p, defs, dec, opts)).join('') + n.kids.map(k => nodeSVG(k, defs, opts, dec)).join('');
  if (!inner) return '';
  const g = `<g${isIdent(tf) ? '' : ` transform="${matrixAttr(tf)}"`}>${inner}</g>`;
  return outerAttrs.length ? `<g ${outerAttrs.join(' ')}>${g}</g>` : g;
}
export function sceneToSVG(scene, opts = {}) {
  const defs = new Defs(), dec = opts.forThumb ? 1 : 2, v = scene.view, sc = opts.scale > 0 ? opts.scale : 1;
  const width = Math.max(1, Math.round(v.w * sc)), height = Math.max(1, Math.round(v.h * sc));
  let body = '';
  if (scene.bg) body += scene.bg.map(p => primSVG(p, defs, dec, opts)).join('');
  // elements are clipped to the bleed box (never into the crop-mark area)
  const items = scene.items.map(n => nodeSVG(n, defs, opts, dec)).join('');
  if (scene.slug > scene.bleed) { const cid = defs.id('c'); defs.add(`<clipPath id="${cid}"><rect x="${fmt(-scene.bleed)}" y="${fmt(-scene.bleed)}" width="${fmt(scene.page.w + 2 * scene.bleed)}" height="${fmt(scene.page.h + 2 * scene.bleed)}"/></clipPath>`); body += `<g clip-path="url(#${cid})">${items}</g>`; } else body += items;
  if (opts.grid) { let g = ''; const x0 = Math.ceil(v.x / 50) * 50, y0 = Math.ceil(v.y / 50) * 50; for (let x = x0; x < v.x + v.w; x += 50) g += `M${x} ${fmt(v.y)}V${fmt(v.y + v.h)}`; for (let y = y0; y < v.y + v.h; y += 50) g += `M${fmt(v.x)} ${y}H${fmt(v.x + v.w)}`; body += `<path d="${g}" fill="none" stroke="#2563eb" stroke-opacity=".28" stroke-width="${fmt(.6 / sc, 3)}"/>`; }
  if (scene.marks) body += `<path d="${segsToD(scene.marks)}" fill="none" stroke="#000000" stroke-width="0.7"/>`;
  const defsStr = defs.out.length ? `<defs>${defs.out.join('')}</defs>` : '';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${width}" height="${height}" viewBox="${fmt(v.x)} ${fmt(v.y)} ${fmt(v.w)} ${fmt(v.h)}">${defsStr}${body}</svg>`;
  return { svg, width, height };
}

// ---------------------------------------------------------------- public: renderSVG
// -> { svg, width, height, warnings }. Never throws.
export async function renderSVG(project, opts = {}) {
  const o = { scale: 1, outlines: true, only: null, transparent: false, bleed: false, cropMarks: false, hideBg: false, grid: false, forThumb: false, ...opts };
  try {
    const scene = await buildScene(project, o);
    const { svg, width, height } = sceneToSVG(scene, o);
    return { svg, width, height, warnings: scene.warnings };
  } catch (e) {
    const p = normalise(project);
    const w = Math.max(1, Math.round(p.page.w * (o.scale || 1))), h = Math.max(1, Math.round(p.page.h * (o.scale || 1)));
    return { svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${p.page.w} ${p.page.h}"/>`, width: w, height: h, warnings: ['The design could not be drawn: ' + String(e && e.message || e)] };
  }
}
export { rectSegs, ellipseSegs, polySegs, maskSegs, shapeSegs, fmt as fmtNum };
