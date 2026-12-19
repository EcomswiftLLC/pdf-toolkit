// Design Studio: toolkit for the luxury logo templates (templates-logo-luxury.js, templates-logo-luxury-b.js).
// Pure helpers, no DOM. Everything is original artwork drawn from paths, rings and the shapes in data/shapes.js.
//   foil paints   multi-stop metallic gradients derived from the palette accent (gold, platinum, rose gold, bronze), checked against the plate
//   path art      arcs, fans, sunbursts, tick rings, frames, gems and crowns as single vector paths
//   arcText       text set on a circle (uses the renderer's curved text, radius solved from the measured text length)
import { T, B, col, row, sp, R, D, S, X, put, rectEl, solidEl, ellipseEl, resolveLook, widthEm, vm, mix, lum, contrast } from './logo-layout.js';
import { newEl } from './model.js';

export const LUX_TEMPLATES = [];
export const LUX_PALETTES = ['obsidian-champagne', 'ivory-bronze', 'emerald-antique', 'burgundy-rose', 'navy-pale-gold', 'black-platinum', 'cream-espresso', 'bordeaux-ivory', 'ivory-emerald', 'onyx-copper'];
const rad = d => d * Math.PI / 180;
const f2 = v => Math.round(v * 100) / 100;

// ------------------------------------------------------------------------------------------------ registry
// Each luxury design always sits on a colour plate (the palette background): foil only reads as metal against a plate.
export function lux(id, name, tags, look, build) {
  const t = {
    id, name, cat: 'luxury', tags: ['luxury', ...tags], page: { w: 1000, h: 1000 }, paid: false, look,
    build(brand) { const L = resolveLook(brand, look); const H = helpers(L); const els = build(L, H) || []; return { bg: L.P.bg, els }; },
  };
  LUX_TEMPLATES.push(t);
  return t;
}

// ------------------------------------------------------------------------------------------------ path art
// cmds: ['M',x,y] ['L',x,y] ['C',x1,y1,x2,y2,x,y] ['Z'] in canvas coordinates -> one shape element (path in its own 0..100 box)
export function pathEl(cmds, o = {}) {
  const xs = [], ys = [];
  for (const c of cmds) for (let i = 1; i < c.length; i += 2) { xs.push(c[i]); ys.push(c[i + 1]); }
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const w = Math.max(x1 - x0, .01), h = Math.max(y1 - y0, .01);
  const q = (v, o0, sz) => f2((v - o0) / sz * 100);
  const d = cmds.map(c => c[0] + c.slice(1).map((v, i) => (i % 2 === 0 ? q(v, x0, w) : q(v, y0, h))).join(' ')).join('');
  const el = newEl('shape', { kind: 'path', d, x: x0, y: y0, w, h, fill: o.fill || null, stroke: o.stroke || null, opacity: o.opacity ?? 1 });
  el.name = o.n || 'Ornament';
  return el;
}
// arc as cubic segments (angles in degrees, 0 = three o'clock, 90 = down, 270 = up), no initial move
export function arcSegs(cx, cy, r, a0, a1) {
  const out = [], n = Math.max(1, Math.ceil(Math.abs(a1 - a0) / 90)), da = rad(a1 - a0) / n, k = 4 / 3 * Math.tan(da / 4);
  for (let i = 0; i < n; i++) {
    const s = rad(a0) + da * i, e = s + da;
    out.push(['C', cx + r * Math.cos(s) - k * r * Math.sin(s), cy + r * Math.sin(s) + k * r * Math.cos(s), cx + r * Math.cos(e) + k * r * Math.sin(e), cy + r * Math.sin(e) - k * r * Math.cos(e), cx + r * Math.cos(e), cy + r * Math.sin(e)]);
  }
  return out;
}
export const pol = (cx, cy, r, a) => [cx + r * Math.cos(rad(a)), cy + r * Math.sin(rad(a))];
// The model keeps strokes as plain colours, so foil lines are drawn as FILLED outlines of a polyline (a quad per segment plus
// a round joint where the path turns sharply). One element, any gradient. polys: [{ pts:[[x,y],...], closed?:bool }]
export function inkEl(polys, w, paint, o = {}) {
  const hw = w / 2, cmds = [];
  const area = pts => { let a = 0; for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length]; a += p[0] * q[1] - q[0] * p[1]; } return a; };
  const disc = p => cmds.push(['M', p[0] + hw, p[1]], ...arcSegs(p[0], p[1], hw, 0, 360), ['Z']);
  for (const poly of polys) {
    const pts = poly.pts, n = pts.length, segs = poly.closed ? n : n - 1;
    for (let i = 0; i < segs; i++) {
      const p = pts[i], q = pts[(i + 1) % n], dx = q[0] - p[0], dy = q[1] - p[1], len = Math.hypot(dx, dy);
      if (len < 1e-6) continue;
      const nx = -dy / len * hw, ny = dx / len * hw;
      let quad = [[p[0] + nx, p[1] + ny], [q[0] + nx, q[1] + ny], [q[0] - nx, q[1] - ny], [p[0] - nx, p[1] - ny]];
      if (area(quad) < 0) quad = quad.reverse();
      cmds.push(['M', ...quad[0]], ['L', ...quad[1]], ['L', ...quad[2]], ['L', ...quad[3]], ['Z']);
    }
    for (let i = 0; i < n; i++) {
      const a = pts[(i + n - 1) % n], b = pts[i], c = pts[(i + 1) % n], end = !poly.closed && (i === 0 || i === n - 1);
      if (end) { if (o.round) disc(b); continue; }
      const t1 = Math.atan2(b[1] - a[1], b[0] - a[0]), t2 = Math.atan2(c[1] - b[1], c[0] - b[0]);
      let d = Math.abs(t2 - t1); if (d > Math.PI) d = 2 * Math.PI - d;
      if (d > .2) disc(b);
    }
  }
  const el = pathEl(cmds, { fill: paint, n: o.n || 'Line art' });
  return el;
}
// point lists
export function arcPts(cx, cy, r, a0, a1, step = 4) { const n = Math.max(2, Math.ceil(Math.abs(a1 - a0) / step)), out = []; for (let i = 0; i <= n; i++) out.push(pol(cx, cy, r, a0 + (a1 - a0) * i / n)); return out; }
export function rrectPts(x, y, w, h, r) {
  r = Math.min(r || 0, w / 2, h / 2);
  if (r <= .5) return [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
  return [...arcPts(x + w - r, y + r, r, -90, 0), ...arcPts(x + w - r, y + h - r, r, 0, 90), ...arcPts(x + r, y + h - r, r, 90, 180), ...arcPts(x + r, y + r, r, 180, 270)];
}
export const chamferPts = (x, y, w, h, c) => [[x + c, y], [x + w - c, y], [x + w, y + c], [x + w, y + h - c], [x + w - c, y + h], [x + c, y + h], [x, y + h - c], [x, y + c]];
export const archPts = (cx, base, w, topY) => { const r = w / 2, cy = topY + r; return [[cx - r, base], ...arcPts(cx, cy, r, 180, 360), [cx + r, base]]; };
// M/L commands -> open polylines
export function polysOf(cmds) { const out = []; let cur = null; for (const c of cmds) { if (c[0] === 'M') { cur = { pts: [[c[1], c[2]]] }; out.push(cur); } else if (c[0] === 'L' && cur) cur.pts.push([c[1], c[2]]); } return out; }
export const ringEl = (cx, cy, r, sw, paint, n) => inkEl([{ pts: arcPts(cx, cy, r, 0, 360, 3).slice(0, -1), closed: true }], sw, paint, { n: n || 'Ring' });
export const frameEl = (x, y, w, h, sw, paint, o = {}) => inkEl([{ pts: rrectPts(x, y, w, h, o.radius || 0), closed: true }], sw, paint, { n: o.n || 'Frame' });
export const lineEl = (x1, y1, x2, y2, sw, paint, n) => inkEl([{ pts: [[x1, y1], [x2, y2]] }], sw, paint, { n: n || 'Line' });
// open arch: legs go down to `base`, the semicircle top sits at topY
export function archCmds(cx, base, w, topY) { const r = w / 2, cy = topY + r; return [['M', cx - r, base], ['L', cx - r, cy], ...arcSegs(cx, cy, r, 180, 360), ['L', cx + r, base]]; }
// fan of wedges over the upper half circle
export function fanCmds(cx, cy, R0, R1, n, gap) {
  const out = [], step = 180 / n;
  for (let i = 0; i < n; i++) {
    const a0 = 180 + i * step + gap / 2, a1 = 180 + (i + 1) * step - gap / 2, p = pol(cx, cy, R0, a0), q = pol(cx, cy, R1, a0), s = pol(cx, cy, R0, a1);
    out.push(['M', ...p], ['L', ...q], ...arcSegs(cx, cy, R1, a0, a1), ['L', ...s], ['Z']);
  }
  return out;
}
// sunburst of thin rays; every second ray is shorter
export function rayCmds(cx, cy, r1, rLong, rShort, n, halfDeg) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = -90 + i * 360 / n, r2 = i % 2 === 0 ? rLong : rShort;
    out.push(['M', ...pol(cx, cy, r1, a - halfDeg)], ['L', ...pol(cx, cy, r2, a)], ['L', ...pol(cx, cy, r1, a + halfDeg)], ['Z']);
  }
  return out;
}
// watch-dial ticks (every fifth is long and heavier)
export function tickCmds(cx, cy, rIn, rOut, n = 60) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = -90 + i * 360 / n, major = i % 5 === 0, r1 = major ? rIn : rIn + (rOut - rIn) * .45, hw = major ? 2.4 : 1.1, t = rad(a);
    const nx = -Math.sin(t), ny = Math.cos(t), p1 = pol(cx, cy, r1, a), p2 = pol(cx, cy, rOut, a);
    out.push(['M', p1[0] + nx * hw, p1[1] + ny * hw], ['L', p2[0] + nx * hw, p2[1] + ny * hw], ['L', p2[0] - nx * hw, p2[1] - ny * hw], ['L', p1[0] - nx * hw, p1[1] - ny * hw], ['Z']);
  }
  return out;
}
// brilliant-cut gem seen from the side, line art. Box (x,y,w,h).
export function gemCmds(x, y, w, h) {
  const P = (u, v) => [x + u * w, y + v * h];
  const seg = (...pts) => pts.map((p, i) => [i ? 'L' : 'M', ...P(...p)]);
  return [
    ...seg([.0, .34], [.23, 0], [.77, 0], [1, .34], [.5, 1], [.0, .34]),
    ...seg([0, .34], [1, .34]),
    ...seg([.23, 0], [.36, .34], [.5, 0], [.64, .34], [.77, 0]),
    ...seg([.36, .34], [.5, 1], [.64, .34]),
    ...seg([.18, .34], [.5, 1]), ...seg([.82, .34], [.5, 1]),
  ];
}
// fine crown line art. Box (x,y,w,h); orbs are returned separately (centre, radius)
export function crownCmds(x, y, w, h) {
  const P = (u, v) => [x + u * w, y + v * h];
  const seg = (...pts) => pts.map((p, i) => [i ? 'L' : 'M', ...P(...p)]);
  const orbs = [[0, .1], [.25, .02], [.5, 0], [.75, .02], [1, .1]].map(p => P(...p));
  return {
    cmds: [...seg([0, .86], [0, .22], [.2, .5], [.25, .1], [.375, .46], [.5, .06], [.625, .46], [.75, .1], [.8, .5], [1, .22], [1, .86], [0, .86]), ...seg([0, 1], [1, 1], [1, .86]), ...seg([0, .86], [0, 1])],
    orbs,
  };
}

// ------------------------------------------------------------------------------------------------ foil paints
function safe(c, bg, min, towards) { let k = 0; while (contrast(c, bg) < min && k++ < 14) c = mix(c, towards, .12); return c; }
export function foilStops(A, bg, kind = 'full', min = 3.4) {
  const dark = lum(bg) < .35, tgt = dark ? '#ffffff' : '#000000', lt = (c, t) => mix(c, '#ffffff', t), dk = (c, t) => mix(c, '#000000', t);
  let raw;
  if (kind === 'light') raw = dark ? [[0, A], [.3, lt(A, .42)], [.55, A], [.8, lt(A, .32)], [1, dk(A, .08)]] : [[0, dk(A, .1)], [.3, A], [.55, dk(A, .22)], [.8, A], [1, dk(A, .3)]];
  else raw = dark
    ? [[0, dk(A, .36)], [.13, A], [.28, lt(A, .68)], [.42, lt(A, .2)], [.56, dk(A, .28)], [.7, A], [.84, lt(A, .56)], [1, dk(A, .2)]]
    : [[0, dk(A, .34)], [.15, A], [.3, lt(A, .2)], [.45, A], [.62, dk(A, .42)], [.8, A], [.92, lt(A, .16)], [1, dk(A, .3)]];
  return raw.map(([o, c]) => [o, safe(c, bg, min, tgt)]);
}

// ------------------------------------------------------------------------------------------------ helpers bound to one look
export function helpers(L) {
  const A = L.P.accent, bg = L.P.bg, dark = L.dark;
  const stops = foilStops(A, bg), lstops = foilStops(A, bg, 'light'), hstops = foilStops(A, bg, 'light', 4.6);
  const H = {
    A, bg, dark,
    foil: (angle = 100) => ({ type: 'linear', angle, stops }),
    foilLight: (angle = 100) => ({ type: 'linear', angle, stops: lstops }),
    // text under 64 px must pass 4.5:1 on the plate everywhere along the foil (WCAG AA), larger text 3:1
    foilHi: (angle = 100) => ({ type: 'linear', angle, stops: hstops }),
    foilFor: (size, angle = 100) => (size < 64 ? { type: 'linear', angle, stops: hstops } : size < 100 ? { type: 'linear', angle, stops: lstops } : { type: 'linear', angle, stops }),
    // rule that fades out at both ends, or at one end (side 'l' fades the left end, 'r' the right end)
    fade: side => { const mid = stops[2][1], c0 = A.length === 7 ? A : A.slice(0, 7); return { type: 'linear', angle: 90, stops: side === 'l' ? [[0, c0 + '00'], [1, mid]] : side === 'r' ? [[0, mid], [1, c0 + '00']] : [[0, c0 + '00'], [.5, mid], [1, c0 + '00']] }; },
    // vertical rule paint that fades at the top ('t') or bottom ('b')
    fadeV: side => { const mid = stops[2][1], c0 = A.length === 7 ? A : A.slice(0, 7); return { type: 'linear', angle: 180, stops: side === 't' ? [[0, c0 + '00'], [1, mid]] : [[0, mid], [1, c0 + '00']] }; },
    hi: stops[2][1],
    // the accent as plain text colour, darkened (or lightened on dark plates) until it passes 4.5:1 on the plate
    accentInk: safe(A, bg, 4.6, dark ? '#ffffff' : '#000000'),
    // knockout ink for text set on a light foil plate: whichever of plate colour, black, white keeps the best worst-case contrast
    knock: () => [bg, '#000000', '#ffffff'].map(c => [c, Math.min(...lstops.map(s => contrast(c, s[1])))]).sort((x, y) => y[1] - x[1])[0][0],
    // layout items
    rule: (W, th = 2, side) => R(W, th, H.fade(side)),
    solidRule: (W, th = 2) => R(W, th, H.foil(90)),
    dia: sz => S('diamond', sz, sz, H.foil(135), { n: 'Diamond' }),
    // an ornamental rule: faded line, diamond, faded line
    orn: (W, dia = 12, gap = 16) => { const r = row([R((W - dia - 2 * gap) / 2, 2, H.fade('l')), gap, S('diamond', dia, dia, H.foil(135), { n: 'Diamond' }), gap, R((W - dia - 2 * gap) / 2, 2, H.fade('r'))], { valign: 'middle' }); return X(r.w, r.h, (x, y) => r.at(x, y, r.w, 'left')); },
    // a row (or any group) that stays centred when it is narrower than its column
    ctr: it => X(it.w, it.h, (x, y) => it.at(x, y, it.w, 'left')),
    // foil name block (several lines allowed)
    nm: o => { const mk = fill => B({ f: L.hf, fill, minW: 300, ...o, t: o.t == null ? L.name : o.t }); const b = mk(H.foilFor(o.size || 60, o.angle || 100)); return b.size < 64 && (o.size || 60) >= 64 ? mk(H.foilFor(b.size, o.angle || 100)) : b; },
    // solid ink name block
    ink: o => B({ f: L.hf, fill: L.P.fg, minW: 300, ...o, t: o.t == null ? L.name : o.t }),
    // tagline block (null without a tagline)
    tg: (o = {}) => (L.tag ? B({ f: L.bf, fill: L.P.muted, t: L.tag, size: 28, ls: 260, up: true, w: 500, maxW: 660, maxLines: 2, minSize: 18, ...o }) : null),
    // initials as foil
    ini: (size, o = {}) => { const mk = fill => T({ f: L.hf, t: L.ini, size, w: 400, ls: 40, up: true, fill, maxW: size * 3, ...o }); const t = mk(H.foilFor(size, 110)); return t.size < 64 && size >= 64 ? mk(H.foilFor(t.size, 110)) : t; },
    // true when every character can be set in the bundled (Latin) fonts; curved text needs that, other scripts are set flat
    latin: s => isLatin(s),
    // centre a text/shape item at (cx, cy)
    cen: (it, cx, cy) => it.at(cx - it.w / 2, cy - it.h / 2, it.w, 'center'),
    // text on a circle. o: t, size, ls, w, f, up, fill, cx, cy, r (baseline radius), pos 'top' | 'bottom', maxDeg, minSize
    arc: o => arcText(L, o),
  };
  return H;
}

// Text on a circle. The renderer bends a line by `curve` (percent of a half circle) and derives the radius from the text length,
// so the curve is solved from the measured length: theta = length / r. Top text reads clockwise with its feet on radius r;
// bottom text reads left to right with its feet on radius r (caps point to the centre).
export const isLatin = s => /^[\u0000-\u024F\u2000-\u206F\u20AC\u2122]*$/.test(String(s == null ? '' : s));
export function arcText(L, o) {
  const f = o.f || L.hf, wt = o.w || 400, ls = o.ls || 0, up = o.up !== false, t = String(o.t == null ? '' : o.t);
  const em = widthEm(f, wt, false, t, ls, up) || .5;
  let size = o.size || 60, theta = em * size / o.r;
  const maxT = rad(o.maxDeg || 200);
  if (theta > maxT) { size = maxT * o.r / em; theta = maxT; }
  if (o.minSize && size < o.minSize) { size = o.minSize; theta = Math.min(Math.PI * .98, em * size / o.r); }
  theta = Math.max(theta, .02);
  const m = vm(f), b0 = (size - (m.a - m.d) * size) / 2 + m.a * size, cap = m.c * size, sag = o.r * (1 - Math.cos(theta / 2));
  const W = 2 * o.r + 120, top = o.pos !== 'bottom';
  const el = newEl('text', {
    text: t, font: f, weight: wt, italic: false, size, fill: o.fill || L.P.fg, lh: 1, ls, upper: up, fit: 'none', autoH: true, align: 'center',
    curve: (top ? 1 : -1) * theta / Math.PI * 100, x: o.cx - W / 2, y: top ? o.cy - o.r - b0 : o.cy + o.r - b0 - sag, w: W, h: size,
  });
  el.name = o.n || 'Curved text';
  return { el, size, cap, theta };
}

export { T, B, col, row, sp, R, D, S, X, put, rectEl, solidEl, ellipseEl, widthEm, vm, mix, lum, contrast, newEl };
