// Ink geometry for signatures: pen strokes, underline flourishes, typed names and traced photos all become filled outlines.
// Path commands are arrays: ['M',x,y] ['L',x,y] ['Q',x1,y1,x,y] ['C',x1,y1,x2,y2,x,y] ['Z'], y down.
import { shape, glyphCmds, hasGlyph } from './signature-generator-type.js';

export const mapCmds = (cmds, f) => cmds.map(c => { const o = [c[0]]; for (let i = 1; i < c.length; i += 2) { const p = f(c[i], c[i + 1]); o.push(p[0], p[1]); } return o; });
export const pathD = (cmds, p = 2) => cmds.map(c => c[0] + c.slice(1).map(v => +v.toFixed(p)).join(' ')).join('');

// tight bounds of a list of groups [{cmds, stroke}]
export function bounds(groups) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const { cmds, stroke = 0 } of groups) {
    const s = stroke / 2; let px = 0, py = 0;
    const add = (x, y) => { if (x - s < x0) x0 = x - s; if (x + s > x1) x1 = x + s; if (y - s < y0) y0 = y - s; if (y + s > y1) y1 = y + s; };
    for (const c of cmds) {
      if (c[0] === 'Z') continue;
      const ex = c[c.length - 2], ey = c[c.length - 1];
      if (c[0] === 'Q') for (let i = 1; i < 6; i++) { const t = i / 6, u = 1 - t; add(u * u * px + 2 * u * t * c[1] + t * t * ex, u * u * py + 2 * u * t * c[2] + t * t * ey); }
      if (c[0] === 'C') for (let i = 1; i < 8; i++) { const t = i / 8, u = 1 - t; add(u * u * u * px + 3 * u * u * t * c[1] + 3 * u * t * t * c[3] + t * t * t * ex, u * u * u * py + 3 * u * u * t * c[2] + 3 * u * t * t * c[4] + t * t * t * ey); }
      add(ex, ey); px = ex; py = ey;
    }
  }
  return x1 >= x0 ? { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } : null;
}

// ---------------------------------------------------------------- pen strokes
const circle = (x, y, r) => { const k = r * 0.5523; return [['M', x + r, y], ['C', x + r, y + k, x + k, y + r, x, y + r], ['C', x - k, y + r, x - r, y + k, x - r, y], ['C', x - r, y - k, x - k, y - r, x, y - r], ['C', x + k, y - r, x + r, y - k, x + r, y], ['Z']]; };
// centre line [{x,y,r}] -> groups. The body is one outline with round ends; discs cover sharp turns.
export function penOutline(pts) {
  const p = pts.filter((q, i) => !i || Math.hypot(q.x - pts[i - 1].x, q.y - pts[i - 1].y) > 0.05);
  if (!p.length) return [];
  if (p.length === 1) return [{ cmds: circle(p[0].x, p[0].y, p[0].r * 1.15) }];
  const L = [], R = [], discs = [];
  for (let i = 0; i < p.length; i++) {
    const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], d = Math.hypot(b.x - a.x, b.y - a.y) || 1, nx = -(b.y - a.y) / d, ny = (b.x - a.x) / d, q = p[i];
    L.push([q.x + nx * q.r, q.y + ny * q.r]); R.push([q.x - nx * q.r, q.y - ny * q.r]);
    if (i && i < p.length - 1) {
      const t1 = Math.atan2(q.y - p[i - 1].y, q.x - p[i - 1].x), t2 = Math.atan2(p[i + 1].y - q.y, p[i + 1].x - q.x); let t = Math.abs(t2 - t1); if (t > Math.PI) t = 2 * Math.PI - t;
      if (t > 0.3) discs.push(...circle(q.x, q.y, q.r));
    }
  }
  const cap = (c, from, r) => { const a0 = Math.atan2(from[1] - c.y, from[0] - c.x), o = []; for (let i = 1; i < 6; i++) { const a = a0 - Math.PI * i / 6; o.push([c.x + Math.cos(a) * r, c.y + Math.sin(a) * r]); } return o; };
  const e = p[p.length - 1], poly = [...L, ...cap(e, L[L.length - 1], e.r), ...R.reverse(), ...cap(p[0], R[R.length - 1], p[0].r)];
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], n = poly.length, m0 = mid(poly[n - 1], poly[0]), cmds = [['M', ...m0]];
  for (let i = 0; i < n; i++) cmds.push(['Q', ...poly[i], ...mid(poly[i], poly[(i + 1) % n])]);
  cmds.push(['Z']);
  return discs.length ? [{ cmds }, { cmds: discs }] : [{ cmds }];
}
// Catmull-Rom through the points, about `step` apart. Extra values (r) are interpolated.
export function spline(pts, step = 3) {
  if (pts.length < 3) return pts;
  const out = [pts[0]];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)], n = Math.max(1, Math.round(Math.hypot(p2.x - p1.x, p2.y - p1.y) / step));
    for (let k = 1; k <= n; k++) { const t = k / n, a = t * t, b = a * t, f = q => 0.5 * (2 * p1[q] + (p2[q] - p0[q]) * t + (2 * p0[q] - 5 * p1[q] + 4 * p2[q] - p3[q]) * a + (3 * p1[q] - p0[q] - 3 * p2[q] + p3[q]) * b); out.push({ x: f('x'), y: f('y'), r: p1.r + (p2.r - p1.r) * t }); }
  }
  return out;
}
// raw stroke: { pen: true for a pressure pen, p: [[x, y, ms, pressure 0..1], ...] } in pad units (pad is 1000 wide)
export function strokeGroups(raw, base) {
  const src = raw.p; if (!src.length) return [];
  let sx = src[0][0], sy = src[0][1], w = 0.8; const pts = [];
  src.forEach((q, i) => {
    sx += (q[0] - sx) * 0.55; sy += (q[1] - sy) * 0.55;
    if (i === src.length - 1) { sx = q[0]; sy = q[1]; }
    let target = 0.8;
    if (raw.pen) target = 0.35 + 1.1 * q[3];
    else if (i) { const b = src[i - 1], v = Math.hypot(q[0] - b[0], q[1] - b[1]) / Math.max(1, q[2] - b[2]); target = 1.25 - Math.min(0.85, v * 0.36); }
    w += (target - w) * 0.22;
    const l = pts[pts.length - 1];
    if (l && Math.hypot(sx - l.x, sy - l.y) < 1.6 && i < src.length - 1) return;
    pts.push({ x: sx, y: sy, r: base * w });
  });
  if (pts.length > 4) { const n = Math.min(5, Math.floor(pts.length / 3)); for (let i = 0; i < n; i++) pts[pts.length - 1 - i].r *= 0.35 + 0.65 * i / n; for (let i = 0; i < Math.min(2, n); i++) pts[i].r *= 0.7 + 0.15 * i; }
  return penOutline(spline(pts));
}

// ---------------------------------------------------------------- underlines, sized to the signature box
const lerpPts = list => list.map(([x, y, r]) => ({ x, y, r }));
export const UNDERLINES = [
  { v: 'none', t: 'None' }, { v: 'line', t: 'Fine line' }, { v: 'sweep', t: 'Sweep' }, { v: 'double', t: 'Double sweep' }, { v: 'loop', t: 'Return loop' }, { v: 'zig', t: 'Quick zigzag' },
];
export function underline(kind, box, r0) {
  const { x, w } = box, u = Math.min(w, box.h * 6), y = box.base + box.h * 0.2, r = Math.max(r0, box.h * 0.008), h = box.h, P = (f, g, k) => [x + w * f, y + h * g, r * k];
  const go = list => penOutline(spline(lerpPts(list), Math.max(0.5, u / 260)));
  if (kind === 'line') return go([P(-0.02, 0.04, 0.35), P(0.2, 0.025, 0.9), P(0.6, 0.0, 1), P(0.9, -0.02, 0.7), P(1.05, -0.03, 0.2)]);
  if (kind === 'sweep') return go([P(0.02, 0.1, 0.25), P(0.22, 0.04, 0.9), P(0.55, -0.01, 1.7), P(0.86, 0.0, 1.0), P(1.1, -0.1, 0.2)]);
  if (kind === 'double') return [...go([P(0.02, 0.06, 0.25), P(0.3, 0.0, 1.2), P(0.7, -0.03, 1.3), P(1.08, -0.1, 0.2)]), ...go([P(0.2, 0.17, 0.2), P(0.45, 0.1, 1), P(0.72, 0.07, 1), P(0.96, 0.02, 0.2)])];
  if (kind === 'loop') return go([P(0.98, -0.12, 0.4), P(1.05, -0.06, 0.8), P(0.96, 0.03, 1.1), P(0.6, 0.05, 1.3), P(0.24, 0.07, 1.1), P(0.1, 0.13, 0.9), P(0.13, 0.21, 0.9), P(0.24, 0.17, 1), P(0.55, 0.1, 1.4), P(0.85, 0.08, 0.9), P(1.04, 0.02, 0.2)]);
  if (kind === 'zig') return go([P(0.04, 0.0, 0.4), P(0.4, -0.03, 1.1), P(0.9, -0.05, 1.1), P(0.98, -0.03, 0.9), P(0.86, 0.03, 0.9), P(0.4, 0.1, 1.1), P(0.24, 0.14, 0.9), P(0.34, 0.15, 1), P(0.6, 0.11, 1.1), P(0.8, 0.09, 0.2)]);
  return [];
}

// ---------------------------------------------------------------- typed names
// Accents the script fonts lack are added as small pen marks on the plain letter, the way people write them.
const STROKED = { 'ł': 'l', 'Ł': 'L', 'đ': 'd', 'Đ': 'D' };
const ABOVE = '\u0301\u0300\u0302\u0303\u0308\u030c\u0306\u0304\u0307\u030a\u030b\u0309', BELOW = '\u0328\u0327\u0326\u0323\u0331';
export function letterOf(face, ch) { // -> { base, marks } or null when the font has no shape for it
  if (hasGlyph(face, ch)) return { base: ch, marks: [] };
  if (STROKED[ch]) return { base: STROKED[ch], marks: ['bar'] };
  const d = [...ch.normalize('NFD')], base = d.shift();
  if (!d.length || !d.every(m => (ABOVE + BELOW + '\u031b').includes(m))) return null;
  // keep as much of the accent in the font's own glyph as it has (ế -> ê + acute)
  for (let n = d.length - 1; n > 0; n--) { const c = (base + d.slice(0, n).join('')).normalize('NFC'); if ([...c].length === 1 && hasGlyph(face, c)) return { base: c, marks: d.slice(n) }; }
  if (!hasGlyph(face, base)) return null;
  return { base: base === 'i' && d.some(m => ABOVE.includes(m)) && hasGlyph(face, '\u0131') ? '\u0131' : base, marks: d };
}
export const missingChars = (face, text) => [...new Set([...text.normalize('NFC')].filter(c => !/\s/.test(c) && !letterOf(face, c)))];
function markStrokes(m, b, em, up) {
  const cx = b.x + b.w * 0.56, r = em * 0.014, y = b.y - em * (0.07 + up * 0.13), s = em * 0.075, bot = b.y + b.h, S = (...l) => penOutline(spline(l.map(([x, yy, k = 1]) => ({ x, y: yy, r: r * k })), em / 160));
  switch (m) {
    case 'bar': return S([b.x + b.w * 0.12, b.y + b.h * 0.62, 0.6], [b.x + b.w * 0.5, b.y + b.h * 0.5, 1.2], [b.x + b.w * 0.92, b.y + b.h * 0.36, 0.5]);
    case '\u0301': return S([cx - s * 0.3, y, 0.8], [cx, y - s * 0.6, 1.2], [cx + s * 0.6, y - s * 1.2, 0.5]);
    case '\u0300': return S([cx - s * 0.7, y - s * 1.1, 1.2], [cx - s * 0.2, y - s * 0.6], [cx + s * 0.3, y, 0.5]);
    case '\u0302': return S([cx - s, y, 0.6], [cx, y - s, 1.2], [cx + s, y, 0.6]);
    case '\u030c': return S([cx - s * 0.9, y - s, 0.8], [cx - s * 0.05, y - s * 0.05, 1.2], [cx + s * 1.1, y - s * 1.25, 0.5]);
    case '\u0306': return S([cx - s, y - s * 0.9, 0.6], [cx - s * 0.5, y - s * 0.2], [cx + s * 0.3, y - s * 0.2, 1.1], [cx + s, y - s, 0.5]);
    case '\u0304': return S([cx - s, y - s * 0.3, 0.7], [cx, y - s * 0.4, 1.1], [cx + s * 1.1, y - s * 0.55, 0.5]);
    case '\u0303': return S([cx - s, y, 0.6], [cx - s * 0.4, y - s * 0.6, 1.1], [cx + s * 0.4, y - s * 0.1, 1.1], [cx + s, y - s * 0.7, 0.5]);
    case '\u0308': return [...S([cx - s * 0.6, y - s * 0.3, 1.3]), ...S([cx + s * 0.6, y - s * 0.4, 1.3])];
    case '\u030b': return [...S([cx - s * 0.7, y, 0.8], [cx, y - s * 1.2, 0.8]), ...S([cx + s * 0.3, y, 0.8], [cx + s, y - s * 1.2, 0.8])];
    case '\u0307': return S([cx, y - s * 0.3, 1.5]);
    case '\u030a': return S([cx, y - s * 1.2, 0.8], [cx - s * 0.6, y - s * 0.6], [cx, y], [cx + s * 0.6, y - s * 0.6], [cx + s * 0.05, y - s * 1.2, 0.8]);
    case '\u0309': return S([cx - s * 0.4, y - s * 1.1, 0.8], [cx + s * 0.4, y - s * 0.9], [cx, y - s * 0.35], [cx, y, 0.7]);
    case '\u031b': return S([b.x + b.w * 0.8, b.y + b.h * 0.12, 1], [b.x + b.w * 1.05, b.y, 1], [b.x + b.w * 1.08, b.y - s, 0.6]);
    case '\u0328': return S([b.x + b.w * 0.78, bot - r, 0.6], [b.x + b.w * 0.66, bot + s * 0.7, 1.1], [b.x + b.w * 0.92, bot + s * 1.0, 0.5]);
    case '\u0323': return S([cx, bot + s * 0.9, 1.5]);
    case '\u0331': return S([cx - s, bot + s * 0.8, 0.7], [cx + s, bot + s * 0.7, 0.7]);
    default: return S([cx, bot + s * 0.4, 1.2], [cx + s * 0.1, bot + s * 0.8], [cx - s * 0.4, bot + s * 1.5, 0.5]); // cedilla, comma below
  }
}
// o: { cap: first letter scale, spacing (em/100), liga }
export function typeGroups(face, text, o = {}) {
  const t = text.normalize('NFC').replace(/\s+/g, ' ').trim(), em = face.em, items = [...t].map(ch => ({ ch, l: letterOf(face, ch) })).filter(q => q.l || q.ch === ' ');
  if (!items.length) return [];
  const str = items.map(q => (q.ch === ' ' ? ' ' : q.l.base)).join(''), anyMarks = items.some(q => q.l && q.l.marks.length);
  const sh = shape(face, str, { liga: !anyMarks && !o.spacing }), same = sh.glyphs.length === items.length, groups = [], cap = o.cap || 1, sp = (o.spacing || 0) * em / 100;
  let shift = 0;
  const cmds = [];
  sh.glyphs.forEach(({ g, x }, i) => {
    const first = same && items[i].ch !== ' ' && (i === 0 || items[i - 1].ch === ' ') && /\p{L}/u.test(items[i].ch), k = first ? cap : 1;
    const gx = x + shift, gc = glyphCmds(face, g).map(c => c.map((v, j) => (j ? (j % 2 ? v * k + gx : v * k) : v)));
    cmds.push(...gc);
    if (same && items[i].l && items[i].l.marks.length) { const b = bounds([{ cmds: gc }]); let up = 0; if (b) for (const m of items[i].l.marks) { groups.push(...markStrokes(m, b, em, up)); if (ABOVE.includes(m)) up++; } }
    shift += (k - 1) * (g.advanceWidth || 0) * 0.86 + sp;
  });
  return [{ cmds }, ...groups].map(gr => ({ cmds: mapCmds(gr.cmds, (x, y) => [x * 200 / em, y * 200 / em]) })); // 200 units per em
}

// ---------------------------------------------------------------- put it together
// o: { slant deg, rise deg, extra stroke, under } -> final groups. base: y of the writing line in the groups
export function finish(groups, { slant = 0, rise = 0, extra = 0, under = 'none', pen = 2, base = null } = {}) {
  if (!groups.length || !bounds(groups)) return [];
  const k = Math.tan(slant * Math.PI / 180), a = -rise * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), b0 = base ?? (() => { const b = bounds(groups); return b.y + b.h * 0.8; })();
  let g = groups.map(q => ({ cmds: mapCmds(q.cmds, (x, y) => [x - (y - b0) * k, y]), stroke: extra || 0 }));
  if (under !== 'none') { const b = bounds(g), bb = b.y + b.h; g = g.concat(underline(under, { x: b.x, w: b.w, h: Math.max(b.h, b.w * 0.16), base: Math.max(b0, bb - b.h * 0.16) }, pen).map(q => ({ cmds: q.cmds, stroke: 0 }))); }
  return a ? g.map(q => ({ ...q, cmds: mapCmds(q.cmds, (x, y) => [x * c - y * s, x * s + y * c]) })) : g;
}
// draw groups into a canvas context: scale k, offset (ox, oy)
export function paint(ctx, groups, k, ox, oy, color) {
  ctx.save(); ctx.translate(ox, oy); ctx.scale(k, k); ctx.fillStyle = ctx.strokeStyle = color; ctx.lineJoin = ctx.lineCap = 'round';
  for (const g of groups) { const p = new Path2D(pathD(g.cmds, 3)); ctx.fill(p); if (g.stroke) { ctx.lineWidth = g.stroke; ctx.stroke(p); } }
  ctx.restore();
}
