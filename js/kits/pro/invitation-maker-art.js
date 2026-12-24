// Drawn artwork for invitations and certificates: plants, flowers, balloons, deco fans, night skies and small ornaments.
// Every function draws into a context from invitation-maker-scene.js (C). Angles are radians, 0 points right, y runs down.
import { arcC, circC, curveC, mapCmds, mix, polyC, rectC, reverse, rng, roundC, spin } from './invitation-maker-scene.js';

const TAU = Math.PI * 2, { sin, cos, abs, max, min } = Math;
const at = (x, y, a) => (t, s) => [x + t * cos(a) - s * sin(a), y + t * sin(a) + s * cos(a)];

// ---------------------------------------------------------------- leaves and stems
export function leafC(x, y, len, a, w, bend = 0) { const P = at(x, y, a), b = bend * len; return [['M', x, y], ['C', ...P(len * 0.22, w * 0.72), ...P(len * 0.7, w * 0.72 + b), ...P(len, b)], ['C', ...P(len * 0.62, -w * 0.66 + b * 0.6), ...P(len * 0.2, -w * 0.6), x, y], ['Z']]; }
export function petalC(x, y, len, a, w) { const P = at(x, y, a); return [['M', x, y], ['C', ...P(len * 0.12, w * 0.4), ...P(len * 0.36, w), ...P(len * 0.68, w)], ['C', ...P(len * 0.92, w), ...P(len * 1.02, w * 0.5), ...P(len, 0)], ['C', ...P(len * 1.02, -w * 0.5), ...P(len * 0.92, -w), ...P(len * 0.68, -w)], ['C', ...P(len * 0.36, -w), ...P(len * 0.12, -w * 0.4), x, y], ['Z']]; }
export function ovalC(x, y, len, a, w) { const P = at(x, y, a); return [['M', x, y], ['C', ...P(len * 0.04, w * 0.7), ...P(len * 0.24, w), ...P(len * 0.52, w)], ['C', ...P(len * 0.82, w), ...P(len * 0.98, w * 0.4), ...P(len, 0)], ['C', ...P(len * 0.98, -w * 0.4), ...P(len * 0.82, -w), ...P(len * 0.52, -w)], ['C', ...P(len * 0.24, -w), ...P(len * 0.04, -w * 0.7), x, y], ['Z']]; }
export function spine(x, y, len, a, curve, n = 24) { const out = [{ x, y, a }]; for (let i = 0; i < n; i++) { a += curve / n; x += cos(a) * len / n; y += sin(a) * len / n; out.push({ x, y, a }); } return out; }
const pick = (sp, t) => { const f = t * (sp.length - 1), i = min(sp.length - 2, Math.floor(f)), k = f - i, p = sp[i], q = sp[i + 1]; return { x: p.x + (q.x - p.x) * k, y: p.y + (q.y - p.y) * k, a: p.a + (q.a - p.a) * k }; };
export const stemOf = (C, sp, color, lw) => C.line(curveC(sp.filter((_, i) => i % 3 === 0 || i === sp.length - 1).map(p => [p.x, p.y])), color, lw);
const shape = (C, cmds, o) => { if (o.fill) C.fill(cmds, o.fill, o.alpha); if (o.stroke) C.line(cmds, o.stroke, o.lw || 0.7); };

// kind: olive | round | fern | fir | bud | long. o: { len, a, curve, n, leaf, wide, color, stroke, lw, from, seed, berry }
export function branch(C, x, y, o) {
  const { len, a, curve = 0.4, n = 9, kind = 'olive', color, stroke, from = 0.12, seed = 3, berry } = o, sp = spine(x, y, len, a, curve), R = rng(seed), lw = o.lw || max(0.6, len / 190), L = o.leaf || len * 0.2, st = { fill: color, stroke, lw: o.vein || 0.6 };
  if (!o.top) stemOf(C, sp, o.stem || stroke || color, lw);
  if (kind === 'fir') { const m = Math.round(len / 2.6); for (let i = 0; i < m; i++) { const t = 0.04 + 0.96 * i / m, p = pick(sp, t), l = L * (1 - 0.62 * t) * (0.86 + R() * 0.28); for (const s of [-1, 1]) { const ang = p.a + s * (0.62 + R() * 0.2); C.line([['M', p.x, p.y], ['Q', p.x + cos(ang) * l * 0.5, p.y + sin(ang) * l * 0.5 + l * 0.05, p.x + cos(ang) * l, p.y + sin(ang) * l]], R() < 0.3 && o.color2 ? o.color2 : color, lw * 0.9); } } return sp; }
  for (let i = 0; i < n; i++) {
    const t = from + (1 - from) * i / n, k = 1 - 0.5 * t, sides = kind === 'olive' && i % 2 ? [1, -1] : kind === 'round' || kind === 'fern' || kind === 'olive' ? [-1, 1] : [i % 2 ? 1 : -1];
    for (const s of sides) {
      const p = pick(sp, min(0.99, t + (s > 0 ? 0.35 / n : 0))), j = (R() - 0.5) * 0.24;
      if (kind === 'round') { const l = L * k, ang = p.a + s * (0.95 + j), cx = p.x + cos(ang) * l * 0.62, cy = p.y + sin(ang) * l * 0.62; C.line([['M', p.x, p.y], ['L', cx, cy]], o.stem || stroke || color, lw * 0.7); shape(C, ovalC(p.x + cos(ang) * l * 0.1, p.y + sin(ang) * l * 0.1, l, ang - s * 0.18, l * 0.36), { ...st, fill: o.color2 && (i + (s > 0 ? 1 : 0)) % 3 === 0 ? o.color2 : color }); }
      else if (kind === 'fern') { const l = L * sin(Math.PI * (0.16 + 0.84 * (1 - t))) * 1.05; shape(C, leafC(p.x, p.y, l, p.a + s * (0.95 + j * 0.4), l * 0.2, s * 0.08), st); }
      else if (kind === 'bud') { const l = L * k, ang = p.a + s * (0.5 + j), ex = p.x + cos(ang) * l, ey = p.y + sin(ang) * l; C.line([['M', p.x, p.y], ['Q', p.x + cos(p.a) * l * 0.6, p.y + sin(p.a) * l * 0.6, ex, ey]], o.stem || stroke || color, lw * 0.7); shape(C, petalC(ex, ey, l * 0.5, ang - s * 0.2, l * 0.17), { ...st, fill: o.color2 || color }); }
      else { const l = L * k, w = (o.wide || 0.24) * l, ang = p.a + s * (0.62 + j); shape(C, leafC(p.x, p.y, l, ang, w, -s * 0.09), { ...st, fill: o.color2 && (i + (s > 0 ? 1 : 0)) % 4 === 0 ? o.color2 : color }); if (stroke) { const q = at(p.x, p.y, ang); C.line([['M', p.x, p.y], ['Q', ...q(l * 0.5, 0), ...q(l * 0.86, -s * l * 0.07)]], stroke, 0.45); } if (berry && i % 3 === 1 && s > 0) { const b = at(p.x, p.y, p.a - 1.1), c = b(l * 0.42, 0); C.line([['M', p.x, p.y], ['L', ...c]], o.stem || color, lw * 0.6); C.fill(circC(...c, l * 0.15), berry); } }
    }
  }
  const e = sp[sp.length - 1]; if (kind !== 'bud') shape(C, kind === 'round' ? ovalC(e.x, e.y, L * 0.62, e.a, L * 0.2) : leafC(e.x, e.y, kind === 'fern' ? L * 0.35 : L * 0.55, e.a, (o.wide || 0.24) * L * 0.5), st); else shape(C, petalC(e.x, e.y, L * 0.3, e.a, L * 0.1), { ...st, fill: o.color2 || color });
  return sp;
}

// ---------------------------------------------------------------- flowers. o: { fill, stroke, lw, heart, tint, rot }
export function flower(C, x, y, r, kind, o) {
  const lw = o.lw || max(0.6, r / 34), rot = o.rot || 0, S = { fill: o.fill, stroke: o.stroke, lw };
  if (o.tint) C.fill(circC(x + r * 0.12, y + r * 0.1, r * 0.86), o.tint, o.tintA);
  if (kind === 'daisy') { const n = o.n || 13; for (let i = 0; i < n; i++) shape(C, petalC(x + cos(rot + i / n * TAU) * r * 0.12, y + sin(rot + i / n * TAU) * r * 0.12, r * (i % 2 ? 0.86 : 0.8), rot + i / n * TAU, r * 0.17), S); C.fill(circC(x, y, r * 0.24), o.heart); if (o.stroke) C.line(circC(x, y, r * 0.24), o.stroke, lw); return; }
  if (kind === 'poppy') { // anemone: broad petals, dark heart with stamens
    for (let i = 0; i < 6; i++) { const a = rot + i / 6 * TAU + (i % 2) * 0.08; shape(C, petalC(x, y, r * (i % 2 ? 0.98 : 0.88), a, r * 0.47), S); if (o.stroke) for (const s of [-0.16, 0.16]) C.line([['M', x + cos(a + s) * r * 0.4, y + sin(a + s) * r * 0.4], ['L', x + cos(a + s * 1.1) * r * 0.68, y + sin(a + s * 1.1) * r * 0.68]], o.stroke, lw * 0.6); }
    for (let i = 0; i < 20; i++) { const a = i / 20 * TAU, q = r * (i % 2 ? 0.34 : 0.29); C.line([['M', x, y], ['L', x + cos(a) * q, y + sin(a) * q]], o.heart, lw * 0.55); C.fill(circC(x + cos(a) * q, y + sin(a) * q, r * 0.024), o.heart); } C.fill(circC(x, y, r * 0.15), o.heart); return;
  }
  if (kind === 'tulip') { const P = (t, s) => at(x, y, rot - Math.PI / 2)(t * r, s * r); for (const s of [-1, 1]) shape(C, [['M', ...P(-0.6, 0)], ['C', ...P(-0.62, s * 0.62), ...P(0.1, s * 0.86), ...P(0.86, s * 0.6)], ['C', ...P(0.62, s * 0.2), ...P(0.3, 0), ...P(-0.6, 0)], ['Z']], S); shape(C, [['M', ...P(-0.6, 0)], ['C', ...P(-0.4, 0.62), ...P(0.4, 0.55), ...P(0.94, 0)], ['C', ...P(0.4, -0.55), ...P(-0.4, -0.62), ...P(-0.6, 0)], ['Z']], S); return; }
  // garden rose: rings of rounded petals around a curl
  const ring = (n, d, len, w, off) => { for (let i = 0; i < n; i++) { const a = rot + off + i / n * TAU; shape(C, petalC(x + cos(a) * d, y + sin(a) * d, len, a, w), S); } };
  ring(7, r * 0.2, r * 0.8, r * 0.42, 0); ring(6, r * 0.1, r * 0.64, r * 0.36, 0.4); ring(5, 0, r * 0.5, r * 0.29, 0.1);
  C.fill(circC(x, y, r * 0.3), o.fill); const sp = []; for (let i = 0; i < 30; i++) { const a = rot + i * 0.42, q = r * (0.04 + 0.0092 * i); sp.push([x + cos(a) * q * (1 + 0.1 * sin(i * 1.7)), y + sin(a) * q]); } C.line(curveC(sp), o.stroke || o.heart, lw);
}
export function posy(C, x, y, r, o) { // three flowers with leaves behind them
  const { leaf, leaf2, a, b, stroke, heart, dir = -Math.PI / 2, tintA, tint, tint2 } = o, L = (ang, len, kind, c, seed, curve = 0.3) => branch(C, x + cos(ang) * r * 0.35, y + sin(ang) * r * 0.35, { len: r * len, a: ang, curve, n: kind === 'round' ? 6 : 8, kind, color: c, stroke: o.leafStroke, seed, leaf: r * (kind === 'round' ? 0.52 : 0.6), lw: o.lw });
  L(dir - 1.15, 2.1, 'olive', leaf, 5, -0.4); L(dir + 1.2, 2.2, 'round', leaf2 || leaf, 8, 0.45); L(dir - 0.15, 1.7, 'fern', leaf, 9, 0.2); L(dir + 2.3, 1.45, 'olive', leaf, 11, 0.4); L(dir - 2.2, 1.5, 'round', leaf2 || leaf, 12, -0.4);
  const F = (d, ang, rr, kind, fill, t) => flower(C, x + cos(dir + ang) * r * d, y + sin(dir + ang) * r * d, r * rr, kind, { fill, stroke, heart, lw: o.lw, rot: ang + 0.3, tint: t, tintA });
  F(0.82, -1.2, 0.5, 'poppy', b, tint2); F(0.9, 1.15, 0.42, 'daisy', o.c || b, tint2); F(0, 0, 0.78, 'rose', a, tint);
}

// ---------------------------------------------------------------- party
export function balloon(C, x, y, r, color, { shine, string, sway = 0, to } = {}) {
  if (string) C.line([['M', x, y + r * 1.24], ['C', x + r * 0.35 + sway * 0.2, y + r * 2.2, x - r * 0.4 + sway * 0.6, y + (to - y) * 0.55, x + sway, to]], string, max(0.6, r / 42));
  C.fill([['M', x, y - r * 1.12], ['C', x + r * 0.62, y - r * 1.12, x + r, y - r * 0.62, x + r, y - r * 0.06], ['C', x + r, y + r * 0.56, x + r * 0.42, y + r * 1.06, x, y + r * 1.18], ['C', x - r * 0.42, y + r * 1.06, x - r, y + r * 0.56, x - r, y - r * 0.06], ['C', x - r, y - r * 0.62, x - r * 0.62, y - r * 1.12, x, y - r * 1.12], ['Z']], color);
  C.fill([['M', x, y + r * 1.14], ['L', x + r * 0.13, y + r * 1.32], ['Q', x, y + r * 1.26, x - r * 0.13, y + r * 1.32], ['Z']], color);
  if (shine) C.line(arcC(x, y, r * 0.72, Math.PI * 1.08, Math.PI * 1.42, true, r * 0.8), shine, r * 0.09, 0.7);
}
// mixed paper confetti inside a box; dens(x, y) 0..1 keeps the reading area clear
export function confetti(C, box, n, colors, { seed = 7, size = 5, dens = () => 1 } = {}) {
  const R = rng(seed), put = []; let tries = 0;
  while (put.length < n && tries++ < n * 40) {
    const x = box.x + R() * box.w, y = box.y + R() * box.h; if (R() > dens(x, y)) continue; const s = size * (0.6 + R() * 0.8); if (put.some(p => (p[0] - x) ** 2 + (p[1] - y) ** 2 < ((p[2] + s) * 1.15) ** 2)) continue; put.push([x, y, s]);
    const c = colors[Math.floor(R() * colors.length)], a = R() * TAU, k = Math.floor(R() * 5);
    if (k === 0) C.fill(circC(x, y, s * 0.55), c); else if (k === 1) C.fill(spin(rectC(x - s * 0.8, y - s * 0.26, s * 1.6, s * 0.52), a, x, y), c); else if (k === 2) C.fill(spin(polyC([[x, y - s * 0.75], [x + s * 0.68, y + s * 0.5], [x - s * 0.68, y + s * 0.5]]), a, x, y), c); else if (k === 3) C.line(spin(curveC([[x - s * 1.2, y], [x - s * 0.6, y - s * 0.4], [x, y], [x + s * 0.6, y + s * 0.4], [x + s * 1.2, y]]), a, x, y), c, s * 0.3); else C.line(circC(x, y, s * 0.5), c, s * 0.24);
  }
}
export function bunting(C, x0, y0, x1, y1, sag, n, colors, cord, { size, deco } = {}) {
  const Q = t => [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t + sag * 4 * t * (1 - t)], w = 1 / n;
  for (let i = 0; i < n; i++) { const a = Q((i + 0.08) * w), b = Q((i + 0.92) * w), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], l = size || (b[0] - a[0]) * 1.12, nx = -(b[1] - a[1]) / (b[0] - a[0]) * l * 0.6, c = colors[i % colors.length], tip = [m[0] + nx, m[1] + l]; C.fill([['M', ...a], ['L', ...b], ['Q', (b[0] + tip[0]) / 2 + l * 0.03, (b[1] + tip[1]) / 2, ...tip], ['Q', (a[0] + tip[0]) / 2 - l * 0.03, (a[1] + tip[1]) / 2, ...a], ['Z']], c); if (deco && i % 2) for (const [f, g] of [[-0.16, 0.24], [0.16, 0.24], [0, 0.46]]) C.fill(circC(m[0] + (b[0] - a[0]) * f + nx * g, m[1] + l * g, l * 0.055), deco); }
  C.line([['M', x0, y0], ['Q', (x0 + x1) / 2, (y0 + y1) / 2 + sag * 2, x1, y1]], cord, 1.1);
}
export function lights(C, x0, y0, x1, y1, sag, n, cord, glow, halo) { C.line([['M', x0, y0], ['Q', (x0 + x1) / 2, (y0 + y1) / 2 + sag * 2, x1, y1]], cord, 0.9); for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t + sag * 4 * t * (1 - t); if (halo) C.fill(circC(x, y + 6.5, 7.5), glow, 0.16); C.fill(rectC(x - 1.2, y, 2.4, 3), cord); C.fill([['M', x - 1.3, y + 3], ['C', x - 4, y + 5.5, x - 3, y + 10, x, y + 10.4], ['C', x + 3, y + 10, x + 4, y + 5.5, x + 1.3, y + 3], ['Z']], glow); } }

// ---------------------------------------------------------------- sky
export const sparkleC = (x, y, r, q = 0.13) => { const o = []; for (let i = 0; i < 4; i++) { const a = -Math.PI / 2 + i * Math.PI / 2, b = a + Math.PI / 4, c = a + Math.PI / 2; if (!i) o.push(['M', x + cos(a) * r, y + sin(a) * r]); o.push(['Q', x + cos(b) * r * q, y + sin(b) * r * q, x + cos(c) * r, y + sin(c) * r]); } o.push(['Z']); return o; };
export const starC = (x, y, r, n = 5, k = 0.42, rot = -Math.PI / 2) => polyC(Array.from({ length: n * 2 }, (_, i) => { const a = rot + i * Math.PI / n, q = i % 2 ? r * k : r; return [x + cos(a) * q, y + sin(a) * q]; }));
export const moonC = (x, y, r, t = 0.42) => [...arcC(x, y, r, -Math.PI * 0.62, Math.PI * 0.62), ...arcC(x - r * t, y, Math.hypot(r * cos(Math.PI * 0.62) + r * t, r * sin(Math.PI * 0.62)), Math.atan2(sin(Math.PI * 0.62), cos(Math.PI * 0.62) + t), Math.atan2(-sin(Math.PI * 0.62), cos(Math.PI * 0.62) + t), false).slice(1), ['Z']];
export function hills(C, y, amp, color, seed, bottom) { const R = rng(seed), W = C.W, b = 9, pts = []; for (let i = 0; i <= 6; i++) pts.push([-b - 20 + (W + 2 * b + 40) * i / 6, y + (R() - 0.5) * 2 * amp]); C.fill([...curveC(pts), ['L', W + b + 20, bottom], ['L', -b - 20, bottom], ['Z']], color); }

// ---------------------------------------------------------------- deco
export function fan(C, x, y, r, a0, a1, color, { rays = 13, rings = [1, 0.9, 0.42], lw = 0.8, solid } = {}) {
  for (const k of rings) C.line(arcC(x, y, r * k, a0, a1), color, k === 1 ? lw * 1.7 : lw); const inner = min(...rings) * r, outer = r * (rings[1] || 1);
  for (let i = 0; i <= rays; i++) { const a = a0 + (a1 - a0) * i / rays; if (solid && i < rays) { const b = a + (a1 - a0) / rays * 0.5; C.fill(polyC([[x + cos(a + (b - a) / 2) * inner, y + sin(a + (b - a) / 2) * inner], [x + cos(a) * outer, y + sin(a) * outer], [x + cos(b) * outer, y + sin(b) * outer]]), color); } else C.line([['M', x + cos(a) * inner, y + sin(a) * inner], ['L', x + cos(a) * outer, y + sin(a) * outer]], color, lw); }
}
// nested outlines with stepped corners
export const stepC = (x, y, w, h, s) => polyC([[x + 2 * s, y], [x + w - 2 * s, y], [x + w - 2 * s, y + s], [x + w - s, y + s], [x + w - s, y + 2 * s], [x + w, y + 2 * s], [x + w, y + h - 2 * s], [x + w - s, y + h - 2 * s], [x + w - s, y + h - s], [x + w - 2 * s, y + h - s], [x + w - 2 * s, y + h], [x + 2 * s, y + h], [x + 2 * s, y + h - s], [x + s, y + h - s], [x + s, y + h - 2 * s], [x, y + h - 2 * s], [x, y + 2 * s], [x + s, y + 2 * s], [x + s, y + s], [x + 2 * s, y + s]]);
// rectangle with concave corners
export const notchC = (x, y, w, h, r) => [['M', x + r, y], ['L', x + w - r, y], ...arcC(x + w, y, r, Math.PI, Math.PI / 2, false).slice(1), ['L', x + w, y + h - r], ...arcC(x + w, y + h, r, -Math.PI / 2, -Math.PI, false).slice(1), ['L', x + r, y + h], ...arcC(x, y + h, r, 0, -Math.PI / 2, false).slice(1), ['L', x, y + r], ...arcC(x, y, r, Math.PI / 2, 0, false).slice(1), ['Z']];

// ---------------------------------------------------------------- food, house, hats
export function citrus(C, x, y, r, { rind, pith, flesh, seed = 1, a = 0, half } = {}) {
  const wedge = (cx, cy, i, n) => { const b = a + (i + 0.5) / n * TAU, w = Math.PI / n * 0.84, P = (q, t) => [cx + cos(b + t) * q, cy + sin(b + t) * q], q0 = r * 0.1, q1 = r * 0.76; return [['M', ...P(q0, 0)], ['L', ...P(q1 * 0.95, -w)], ['Q', ...P(q1 * 1.09, -w * 0.9), ...P(q1 * 1.02, -w * 0.45)], ['Q', ...P(q1 * 1.06, 0), ...P(q1 * 1.02, w * 0.45)], ['Q', ...P(q1 * 1.09, w * 0.9), ...P(q1 * 0.95, w)], ['Z']]; };
  C.fill(circC(x, y, r), rind); C.fill(circC(x, y, r * 0.9), pith); for (let i = 0; i < 10; i++) C.fill(wedge(x, y, i, 10), flesh); const R = rng(seed); for (let i = 0; i < 10; i++) { const b = a + (i + 0.5) / 10 * TAU; for (let j = 0; j < 2; j++) { const q = r * (0.36 + R() * 0.24), t = b + (R() - 0.5) * 0.26; C.line([['M', x + cos(t) * q, y + sin(t) * q], ['L', x + cos(t) * (q + r * 0.09), y + sin(t) * (q + r * 0.09)]], pith, r * 0.018); } }
}
export function gradCap(C, x, y, w, color, tassel, line) {
  const h = w * 0.27; C.fill([['M', x - w * 0.27, y + h * 0.42], ['L', x - w * 0.27, y + h * 1.18], ['C', x - w * 0.2, y + h * 1.62, x + w * 0.2, y + h * 1.62, x + w * 0.27, y + h * 1.18], ['L', x + w * 0.27, y + h * 0.42], ['Z']], mix(color, '#ffffff', 0.12)); C.fill(polyC([[x, y - h], [x + w / 2, y], [x, y + h], [x - w / 2, y]]), color); if (line) C.line(polyC([[x, y - h * 0.82], [x + w * 0.41, y], [x, y + h * 0.82], [x - w * 0.41, y]]), line, w * 0.006);
  C.line([['M', x, y], ['C', x + w * 0.16, y + h * 0.1, x + w * 0.3, y + h * 0.16, x + w * 0.37, y + h * 0.42], ['L', x + w * 0.37, y + h * 1.3]], tassel, w * 0.014); C.fill(circC(x, y, w * 0.018), tassel); C.fill(circC(x + w * 0.37, y + h * 1.3, w * 0.02), tassel); C.fill(polyC([[x + w * 0.352, y + h * 1.34], [x + w * 0.388, y + h * 1.34], [x + w * 0.405, y + h * 1.95], [x + w * 0.335, y + h * 1.95]]), tassel);
}
export function scallop(C, x0, x1, y, n, d, color, up) { const w = (x1 - x0) / n, o = [['M', x0, y]]; for (let i = 0; i < n; i++) o.push(...arcC(x0 + w * (i + 0.5), y, w / 2, Math.PI, up ? TAU : 0, false, d).slice(1)); C.fill([...o, ['Z']], color); }

// ---------------------------------------------------------------- small ornaments: draw(x center, y top, width, k)
export const orn = {
  rule: (C, color, w = 60, lw = 0.8) => ({ h: 1, draw: (x, y, bw, k, al) => { const l = min(w * k, bw), x0 = al === 'left' ? x : al === 'right' ? x - l : x - l / 2; C.line([['M', x0, y], ['L', x0 + l, y]], color, lw); } }),
  gem: (C, color, w = 110) => ({ h: 6, draw: (x, y, bw, k) => { const c = y + 3 * k, l = min(w * k, bw) / 2; C.line([['M', x - l, c], ['L', x - 8 * k, c]], color, 0.7); C.line([['M', x + 8 * k, c], ['L', x + l, c]], color, 0.7); C.fill(polyC([[x, c - 3.2 * k], [x + 3.2 * k, c], [x, c + 3.2 * k], [x - 3.2 * k, c]]), color); } }),
  star: (C, color) => ({ h: 11, draw: (x, y, bw, k) => { const c = y + 5.5 * k; C.fill(sparkleC(x, c, 6.5 * k), color); for (const s of [-1, 1]) C.fill(sparkleC(x + s * 15 * k, c, 3.6 * k), color); } }),
  sprig: (C, color, w = 96) => ({ h: 13, draw: (x, y, bw, k) => { const c = y + 7 * k; for (const s of [-1, 1]) branch(C, x + s * 3 * k, c, { len: w / 2 * k, a: s > 0 ? 0 : Math.PI, curve: s * 0.12, n: 6, leaf: 11 * k, color, lw: 0.7, kind: 'olive' }); } }),
  dots: (C, color) => ({ h: 4, draw: (x, y, bw, k) => { for (const i of [-1, 0, 1]) C.fill(circC(x + i * 10 * k, y + 2 * k, (i ? 1.3 : 2) * k), color); } }),
  swash: (C, color, w = 84) => ({ h: 9, draw: (x, y, bw, k) => { const l = w * k / 2, c = y + 4.5 * k; for (const s of [-1, 1]) C.line([['M', x, c], ['C', x + s * l * 0.3, c - 9 * k, x + s * l * 0.6, c + 8 * k, x + s * l, c - 1 * k]], color, 0.9); C.fill(circC(x, c, 1.7 * k), color); } }),
};
export { mapCmds, reverse, roundC, rectC, circC };
