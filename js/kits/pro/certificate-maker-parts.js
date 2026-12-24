// Seals, signatures and logos for the certificate maker. All drawn as shapes, uploaded pictures excepted.
import { arcC, bounds, circC, contrast, line, luminance, mapCmds, mix, polyC, reverse } from './invitation-maker-scene.js';
import { branch, sparkleC, starC } from './invitation-maker-art.js';
import { strokeGroups } from './signature-generator-ink.js';

const TAU = Math.PI * 2, { sin, cos, min, max } = Math;
export const SEALS = [{ v: 'rosette', t: 'Rosette' }, { v: 'burst', t: 'Sunburst' }, { v: 'coin', t: 'Coin' }, { v: 'laurel', t: 'Laurel ring' }];
export const CENTERS = [{ v: 'star', t: 'Star' }, { v: 'check', t: 'Check mark' }, { v: 'cup', t: 'Cup' }, { v: 'text', t: 'Letters or year' }];
export const SIGN_FONTS = [{ v: 'alex-brush', t: 'Alex Brush' }, { v: 'allura', t: 'Allura' }, { v: 'sacramento', t: 'Sacramento' }, { v: 'parisienne', t: 'Parisienne' }, { v: 'caveat', t: 'Caveat' }];
export const signFile = v => `${v}-400-normal.woff`;

const petals = (x, y, r, n, d) => { const o = []; for (let i = 0; i < n; i++) { const a = i / n * TAU, b = (i + 1) / n * TAU, m = (a + b) / 2; if (!i) o.push(['M', x + cos(a) * r, y + sin(a) * r]); o.push(['Q', x + cos(m) * r * (1 + d), y + sin(m) * r * (1 + d), x + cos(b) * r, y + sin(b) * r]); } o.push(['Z']); return o; };
export function cupC(x, y, s) { const P = (a, b) => [x + a * s, y + b * s]; return { bowl: [['M', ...P(-0.5, -0.72)], ['L', ...P(0.5, -0.72)], ['C', ...P(0.52, -0.1), ...P(0.3, 0.2), ...P(0.09, 0.27)], ['L', ...P(0.09, 0.52)], ['L', ...P(0.3, 0.6)], ['L', ...P(0.3, 0.74)], ['L', ...P(-0.3, 0.74)], ['L', ...P(-0.3, 0.6)], ['L', ...P(-0.09, 0.52)], ['L', ...P(-0.09, 0.27)], ['C', ...P(-0.3, 0.2), ...P(-0.52, -0.1), ...P(-0.5, -0.72)], ['Z']], ears: [[['M', ...P(-0.5, -0.56)], ['C', ...P(-0.95, -0.6), ...P(-0.9, 0.02), ...P(-0.33, 0.02)]], [['M', ...P(0.5, -0.56)], ['C', ...P(0.95, -0.6), ...P(0.9, 0.02), ...P(0.33, 0.02)]]] }; }

// q: { style, top, bottom, center, text, tails }, col: main color, acc: second color, font files
export function drawSeal(C, x, y, r, q, { col = C.A, acc = C.B, font, bold }) {
  const hollow = q.style === 'laurel', ink = hollow ? C.tint(col) : luminance(col) > 0.42 ? '#1c1f2a' : '#ffffff', soft = hollow ? ink : mix(col, ink, 0.55), rim = contrast(acc, col) > 1.4 ? acc : mix(col, ink, 0.35), ring = (k, c, w) => C.line(circC(x, y, r * k), c, w);
  if (q.tails && !hollow) for (const s of [-1, 1]) { const a = Math.PI / 2 - s * 0.36, w = r * 0.36, L = r * 1.72, d = [cos(a), sin(a)], n = [-d[1], d[0]], p = (t, v) => [x + d[0] * t + n[0] * v, y + d[1] * t + n[1] * v]; C.fill(polyC([p(r * 0.5, -w), p(L, -w), p(L - r * 0.24, 0), p(L, w), p(r * 0.5, w)]), s > 0 ? mix(col, '#000000', 0.18) : mix(col, '#000000', 0.06)); C.line([['M', ...p(r * 0.6, w * 0.62)], ['L', ...p(L - r * 0.1, w * 0.62)]], rim, r * 0.03); C.line([['M', ...p(r * 0.6, -w * 0.62)], ['L', ...p(L - r * 0.1, -w * 0.62)]], rim, r * 0.03); }
  if (q.style === 'rosette') { C.fill(petals(x, y, r * 0.93, 24, 0.16), rim); C.fill(petals(x, y, r * 0.89, 24, 0.14), col); }
  else if (q.style === 'burst') { C.fill(starC(x, y, r, 32, 0.9), rim); C.fill(starC(x, y, r * 0.955, 32, 0.9), col); }
  else if (q.style === 'coin') { C.fill(circC(x, y, r), rim); C.fill(circC(x, y, r * 0.955), col); for (let i = 0; i < 72; i++) { const a = i / 72 * TAU; C.fill(circC(x + cos(a) * r * 0.9, y + sin(a) * r * 0.9, r * 0.012), soft); } }
  else { for (const s of [-1, 1]) branch(C, x + s * r * 0.06, y + r * 0.95, { len: r * 2.72, a: s > 0 ? -0.1 : Math.PI + 0.1, curve: -s * 2.7, n: 13, kind: 'olive', color: ink, leaf: r * 0.24, seed: 4, lw: r * 0.022 }); }
  if (!hollow) { ring(0.8, soft, r * 0.014); ring(0.515, soft, r * 0.014); }
  const tr = hollow ? 0.58 : 0.61, z = r * (hollow ? 0.135 : 0.15), up = t => (t || '').toLocaleUpperCase();
  if (up(q.top)) C.arc(bold, up(q.top), z, x, y, r * tr, -Math.PI / 2, { color: ink, track: 0.12, maxAngle: q.bottom ? 2.75 : 4.6, role: 'seal text' });
  if (up(q.bottom)) C.arc(bold, up(q.bottom), z, x, y, r * (tr + 0.1), Math.PI / 2, { color: ink, track: 0.12, inside: true, maxAngle: 2.45, role: 'seal text' });
  if (!hollow && up(q.top) && up(q.bottom)) for (const s of [-1, 1]) C.fill(sparkleC(x + s * r * 0.66, y + r * 0.03, r * 0.06, 0.3), soft);
  const R = r * (hollow ? 0.36 : 0.36);
  if (q.center === 'text' && (q.text || '').trim()) { const t = q.text.trim().slice(0, 6), l = line(font, t, 0), b = bounds([{ cmds: l.cmds() }]); l.bad.forEach(c => C.bad.add(c)); if (b) { const k = min(R * 1.72 / b.w, R * 1.15 / b.h); C.fill(mapCmds(l.cmds(), (p, v) => [x + (p - b.x - b.w / 2) * k, y + (v - b.y - b.h / 2) * k]), ink); } }
  else if (q.center === 'check') C.line([['M', x - R * 0.58, y + R * 0.04], ['L', x - R * 0.14, y + R * 0.48], ['L', x + R * 0.64, y - R * 0.46]], ink, R * 0.24);
  else if (q.center === 'cup') { const c = cupC(x, y, R * 0.92); for (const e of c.ears) C.line(e, ink, R * 0.12); C.fill(c.bowl, ink); }
  else C.fill(starC(x, y - R * 0.02, R * 0.98, 5, 0.46), ink);
}

// signature shape in its own units: { cmds, b } or a picture { key, w, h }, or null
const cache = new WeakMap();
export function signMark(g, i, assets, bad) {
  if (g.mode === 'image') { const c = assets['sign' + i]; return c ? { key: 'sign' + i, b: { x: 0, y: 0, w: c.width, h: c.height } } : null; }
  if (g.mode === 'draw') { if (!g.strokes.length) return null; let v = cache.get(g.strokes); if (!v || v.n !== g.strokes.length) { const groups = g.strokes.flatMap(k => strokeGroups(k, 5.2)); v = { n: g.strokes.length, groups, b: bounds(groups) }; cache.set(g.strokes, v); } return v.b ? v : null; }
  const t = (g.text || g.name || '').trim(); if (!t) return null; const l = line(signFile(g.font), t, 0); l.bad.forEach(c => bad?.add(c)); const cmds = l.cmds(), b = bounds([{ cmds }]); return b ? { groups: [{ cmds }], b } : null;
}
// signature over a line, name and role below. Returns nothing; box: { x (center), y (line), w, h (space above) }
export function drawSign(C, g, i, assets, { x, y, w, h, body, strong, ink = C.ink(), rule = C.ink(), size = 9.5 }) {
  const m = signMark(g, i, assets, C.bad);
  if (m) { const k = min(w * 0.9 / m.b.w, h / m.b.h, g.mode === 'type' ? 34 : 99), W = m.b.w * k, H = m.b.h * k, X = x - W / 2, Y = y - H - (g.mode === 'type' ? 1 : 2); if (m.key) C.pic(m.key, X, Y, W, H); else for (const q of m.groups) C.fill(mapCmds(q.cmds, (p, v) => [X + (p - m.b.x) * k, Y + (v - m.b.y) * k]), ink); }
  C.line([['M', x - w / 2, y + 3], ['L', x + w / 2, y + 3]], rule, 0.7); let yy = y + 3 + size * 1.35;
  if (g.name) { C.put(strong, g.name, size, x, yy, { align: 'center', color: ink, role: 'signature name', max: w * 1.04 }); yy += size * 1.3; }
  if (g.role) C.put(body, g.role, size * 0.9, x, yy, { align: 'center', color: ink, role: 'signature role', max: w * 1.04 });
}
// ribbon banner behind a title
export function banner(C, cx, y, w, h, col, { fold = mix(col, '#000000', 0.32), tail = mix(col, '#000000', 0.14), lift = h * 0.26, edge } = {}) {
  const x0 = cx - w / 2, x1 = cx + w / 2, t = h * 0.95; for (const s of [-1, 1]) { const X = s < 0 ? x0 : x1; C.fill(polyC([[X + s * t, y + lift], [X - s * h * 0.42, y + lift], [X - s * h * 0.42, y + h + lift], [X + s * t, y + h + lift], [X + s * (t - h * 0.36), y + h / 2 + lift]]), tail); C.fill(polyC([[X, y + h], [X - s * h * 0.42, y + h], [X - s * h * 0.42, y + h + lift]]), fold); }
  C.fill(polyC([[x0, y], [x1, y], [x1, y + h], [x0, y + h]]), col); if (edge) for (const v of [0.09, 0.91]) C.line([['M', x0, y + h * v], ['L', x1, y + h * v]], edge, 0.8);
}
void arcC; void reverse; void max;
