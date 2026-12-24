// Certificate designs. Each design draws its artwork once and says where the wording, signatures and seal go.
import { BLEED, arcC, circC, context, curveC, mix, polyC, rectC, rng, roundC } from './invitation-maker-scene.js';
import { branch, confetti, fan, flower, hills, moonC, notchC, orn, posy, sparkleC, starC, stepC } from './invitation-maker-art.js';
import { drawSeal, drawSign, banner, cupC } from './certificate-maker-parts.js';
import { fillIn } from './certificate-maker-data.js';

const { sin, cos, min, max, PI } = Math, TAU = PI * 2;
export const PAPERS = { letter: { t: 'Letter, 8.5 x 11 in', w: 612, h: 792 }, a4: { t: 'A4, 210 x 297 mm', w: 595.276, h: 841.89 } };
export const pageOf = s => { const p = PAPERS[s.paper] || PAPERS.letter; return s.orient === 'portrait' ? { w: p.w, h: p.h } : { w: p.h, h: p.w }; };
export const HOME = 18; // white edge for home printers, 0.25 in

const n = f => (/italic$/.test(f) ? f : f + '-normal') + '.woff', Fo = (id, name, t, nm, b, m, o = {}) => ({ id, name, t: n(t), d: n(t), n: n(nm), b: n(b), m: n(m), tk: 1, nk: 1, bk: 1, ...o });
export const FONTS = [
  Fo('vibes', 'Cinzel and Great Vibes', 'cinzel-600', 'great-vibes-400', 'cormorant-garamond-600', 'cormorant-garamond-700', { tk: 0.86, bk: 1.16, script: true }), Fo('alex', 'Playfair and Alex Brush', 'playfair-display-600', 'alex-brush-400', 'lora-400', 'lora-600', { tk: 0.95, nk: 1.08, script: true }),
  Fo('allura', 'Cormorant and Allura', 'cormorant-garamond-600', 'allura-400', 'jost-400', 'jost-500', { tk: 1.1, nk: 1.12, script: true }), Fo('forum', 'Forum and Parisienne', 'forum-400', 'parisienne-400', 'raleway-500', 'raleway-600', { tk: 1.05, script: true }),
  Fo('basker', 'Baskerville', 'libre-baskerville-400', 'libre-baskerville-400-italic', 'work-sans-400', 'work-sans-600', { tk: 0.86, nk: 0.74 }), Fo('bodoni', 'Bodoni and Figtree', 'bodoni-moda-600', 'bodoni-moda-400-italic', 'figtree-400', 'figtree-600', { nk: 0.84 }),
  Fo('serifs', 'DM Serif and DM Sans', 'dm-serif-display-400', 'dm-serif-display-400', 'dm-sans-400', 'dm-sans-500', { nk: 0.8 }), Fo('hat', 'Red Hat Display and Work Sans', 'red-hat-display-700', 'red-hat-display-700', 'work-sans-400', 'work-sans-600', { tk: 0.92, nk: 0.74, track: -0.015 }),
  Fo('spartan', 'League Spartan', 'league-spartan-800', 'league-spartan-700', 'league-spartan-400', 'league-spartan-600', { tk: 0.98, nk: 0.8, track: -0.02, bk: 1.06 }), Fo('sport', 'Anton and Work Sans', 'anton-400', 'anton-400', 'work-sans-400', 'work-sans-600', { nk: 0.8 }),
  Fo('fredoka', 'Fredoka and Figtree', 'fredoka-600', 'fredoka-600', 'figtree-500', 'figtree-700', { nk: 0.84 }), Fo('lilita', 'Lilita and Fredoka', 'lilita-one-400', 'lilita-one-400', 'fredoka-400', 'fredoka-600', { nk: 0.8 }),
];
export const fontOf = id => FONTS.find(f => f.id === id) || FONTS[0];
export const filesOf = id => { const f = fontOf(id); return [...new Set([f.t, f.n, f.b, f.m])]; };
const T = (id, name, P, I, A, B, K) => ({ id, name, P, I, A, B, K });
export const THEMES = [
  T('navy', 'Navy and gold', '#fffefa', '#1d2742', '#27406f', '#c8a24e', '#1b2a4d'), T('wine', 'Wine and gold', '#fffdf8', '#3a1a24', '#7d2338', '#cba45a', '#4f1626'), T('forest', 'Forest and brass', '#fefdf8', '#1f3329', '#2f6249', '#c4a253', '#1d3e30'),
  T('teal', 'Teal and coral', '#ffffff', '#143a41', '#14707a', '#f09a7f', '#0f4a53'), T('cobalt', 'Cobalt and lemon', '#ffffff', '#152a6e', '#2349c9', '#f3cf4c', '#17318c'), T('ink', 'Black and white', '#ffffff', '#1b1b1d', '#1b1b1d', '#bdbdb8', '#1b1b1d'),
  T('rose', 'Rose and sage', '#fffaf7', '#40303a', '#a8505f', '#9db59a', '#5b2f41'), T('violet', 'Violet and sand', '#fdfbff', '#302550', '#6a4bb0', '#e3c08a', '#3b2a6b'), T('orange', 'Orange and slate', '#ffffff', '#26313f', '#c74a17', '#f4b63f', '#27384b'),
  T('grass', 'Grass and sun', '#fffef6', '#1f3b22', '#2f7a3a', '#f6c437', '#1d5530'), T('play', 'Playroom', '#ffffff', '#2a3157', '#d9482f', '#f8bb3c', '#24788a'), T('night', 'Midnight', '#fbf6e9', '#1c2236', '#a5803a', '#dcbf83', '#141b2d'),
];
export const themeOf = id => THEMES.find(t => t.id === id) || THEMES[0];
const box = (x, y, w, h) => ({ x, y, w, h });

// ---------------------------------------------------------------- interlaced line borders, computed from sine waves
function lace(C, x, y, w, h, amp, color, color2, lw = 0.42) {
  const strip = (x0, y0, len, vert) => { const waves = Math.round(len / (amp * 2.1)), N = waves * 6, go = (f, k, a, q, col) => { const p = []; for (let i = 0; i <= N; i++) { const t = i / N, v = a * (sin(t * waves * k * TAU + f) * (1 - q) + sin(t * waves * k * 2 * TAU - f) * q); p.push(vert ? [x0 + v, y0 + t * len] : [x0 + t * len, y0 + v]); } C.line(curveC(p), col, lw); }; for (let j = 0; j < 7; j++) go(j / 7 * PI, 1, amp, 0.16, color); for (let j = 0; j < 4; j++) go(j / 4 * TAU, 0.5, amp * 0.5, 0.1, color2); };
  const r = amp * 1.75; strip(x + r, y, w - 2 * r); strip(x + r, y + h, w - 2 * r); strip(x, y + r, h - 2 * r, true); strip(x + w, y + r, h - 2 * r, true);
  for (const [cx, cy] of [[x, y], [x + w, y], [x, y + h], [x + w, y + h]]) rosette(C, cx, cy, r, color, color2, lw);
}
function rosette(C, x, y, r, color, color2, lw = 0.42, k = 8) { for (let j = 0; j < 6; j++) { const f = j / 6 * TAU, p = []; for (let i = 0; i < k * 6; i++) { const a = i / (k * 6) * TAU, q = r * (0.7 + 0.28 * sin(k * a + f)); p.push([x + cos(a) * q, y + sin(a) * q]); } C.line(curveC(p, true), color, lw); } for (let j = 0; j < 4; j++) { const f = j / 4 * TAU, p = []; for (let i = 0; i < 30; i++) { const a = i / 30 * TAU, q = r * (0.3 + 0.13 * sin(5 * a + f)); p.push([x + cos(a) * q, y + sin(a) * q]); } C.line(curveC(p, true), color2, lw); } C.line(circC(x, y, r), color, lw * 1.6); }
const pencil = (C, x, y, len, w, dir, col, wood) => { const P = (a, b) => [x + dir * a, y + b], t = w * 1.05, b = len - t; C.fill(polyC([P(-20, -w / 2), P(b, -w / 2), P(b, w / 2), P(-20, w / 2)]), col); C.fill(polyC([P(-20, -w / 2), P(b, -w / 2), P(b, -w / 6), P(-20, -w / 6)]), mix(col, '#ffffff', 0.24)); C.fill(polyC([P(-20, w / 6), P(b, w / 6), P(b, w / 2), P(-20, w / 2)]), mix(col, '#000000', 0.14)); C.fill([['M', ...P(b, -w / 2)], ['L', ...P(b + t * 0.92, -w * 0.06)], ['L', ...P(b + t * 0.92, w * 0.06)], ['L', ...P(b, w / 2)], ['Q', ...P(b + w * 0.2, w / 3), ...P(b, w / 6)], ['Q', ...P(b + w * 0.2, 0), ...P(b, -w / 6)], ['Q', ...P(b + w * 0.2, -w / 3), ...P(b, -w / 2)], ['Z']], wood); C.fill(polyC([P(b + t * 0.62, -w * 0.19), P(b + t, 0), P(b + t * 0.62, w * 0.19)]), col); };
const cloud = (C, x, y, s, c) => { C.fill([...circC(x - s * 0.5, y, s * 0.36), ...circC(x, y - s * 0.2, s * 0.5), ...circC(x + s * 0.52, y, s * 0.38), ...roundC(x - s * 0.86, y - s * 0.02, s * 1.76, s * 0.4, s * 0.2)], c); };

// ---------------------------------------------------------------- designs
// art(C, u, land) -> { m: text box, foot: signature line y, fx, fw: signature span, ... }
const D = (id, name, theme, font, tags, art) => ({ id, name, theme, font, tags, art });
export const DESIGNS = [
  D('lace', 'Interlaced border', 'navy', 'vibes', 'completion training achievement', (C, u) => {
    const { W, H } = C; C.bg(C.P); const o = 42 * u; lace(C, o, o, W - 2 * o, H - 2 * o, 11 * u, C.A, C.B); C.line(rectC(o + 24 * u, o + 24 * u, W - 2 * o - 48 * u, H - 2 * o - 48 * u), C.B, 0.8); const m = o + 44 * u; return { m: box(m, m - 6 * u, W - 2 * m, 0), foot: H - o - 76 * u, title: { up: true }, mid: orn.gem(C, C.B, 150), num: { x: o + 34 * u, y: o + 44 * u, align: 'left' } };
  }),
  D('frame', 'Classic frame', 'wine', 'alex', 'achievement completion appreciation', (C, u) => {
    const { W, H } = C; C.bg(C.P); const a = 26 * u, b = 38 * u, r = 26 * u; C.line(notchC(a, a, W - 2 * a, H - 2 * a, r), C.A, 3.2 * u); C.line(notchC(b, b, W - 2 * b, H - 2 * b, r), C.B, 0.9);
    for (const [x, y, sx, sy] of [[a, a, 1, 1], [W - a, a, -1, 1], [a, H - a, 1, -1], [W - a, H - a, -1, -1]]) { C.fill(sparkleC(x + sx * 9 * u, y + sy * 9 * u, 8 * u, 0.2), C.B); for (const s of [0, 1]) { const p = (q, v) => (s ? [x + sx * v, y + sy * q] : [x + sx * q, y + sy * v]); C.line([['M', ...p(54 * u, 22 * u)], ['C', ...p(74 * u, 20 * u), ...p(86 * u, 38 * u), ...p(70 * u, 41 * u)], ['C', ...p(60 * u, 41 * u), ...p(60 * u, 30 * u), ...p(74 * u, 26 * u)], ['C', ...p(96 * u, 21 * u), ...p(112 * u, 22 * u), ...p(136 * u, 24 * u)]], C.B, 0.9); C.fill(circC(...p(137 * u, 24 * u), 1.9 * u), C.B); } }
    const m = 82 * u; return { m: box(m, 64 * u, W - 2 * m, 0), foot: H - 104 * u, title: {}, mid: orn.swash(C, C.B, 110), num: { y: H - 56 * u } };
  }),
  D('band', 'Side band', 'teal', 'hat', 'training completion employee', (C, u, land) => {
    const { W, H } = C, bw = land ? 196 * u : 134 * u; C.bg(C.P); C.rect(0, 0, bw, H, C.K); for (let i = 0; i < 13; i++) C.line(circC(0, H, (60 + i * 26) * u), mix(C.K, C.A, 0.9), 1.1 * u); C.rect(bw, 0, 6 * u, H, C.B);
    // the rings stay inside the band
    C.fill(rectC(bw + 6 * u, -BLEED, W - bw - 6 * u + BLEED, H + 2 * BLEED), C.P); C.rect(bw, 0, 6 * u, H, C.B); const x = bw + (land ? 50 : 34) * u; return { m: box(x, 58 * u, W - x - (land ? 52 : 34) * u, 0), foot: H - 88 * u, align: 'left', title: { lines: 2, z: 38 }, name: { z: 46 }, seal: { x: bw / 2, y: land ? H * 0.24 : 130 * u, r: land ? 62 * u : 48 * u, acc: C.B, col: C.A }, num: { y: H - 34 * u, x: bw / 2, align: 'center', bg: C.K, max: bw - 24 * u } };
  }),
  D('quiet', 'Quiet', 'ink', 'basker', 'training completion employee', (C, u) => {
    const { W, H } = C; C.bg(C.P); const m = 62 * u; C.rect(m, 0, 54 * u, 20 * u, C.A); C.line([['M', m, H - 46 * u], ['L', W - m, H - 46 * u]], C.ink(), 0.6); return { m: box(m, 60 * u, W - 2 * m, 0), foot: H - 104 * u, align: 'left', title: { z: 40 }, name: { z: 46 }, num: { x: W - m, y: H - 30 * u, align: 'right' }, sealR: 44 };
  }),
  D('medallion', 'Medallion', 'forest', 'forum', 'achievement employee sports', (C, u) => {
    const { W, H } = C; C.bg(C.P); const y = 96 * u, pale = mix(C.B, C.P, 0.74); for (let i = 0; i < 72; i++) { const a = i / 72 * TAU, b = a + TAU / 144, R = W; C.fill(polyC([[W / 2 + cos(a) * 60 * u, y + sin(a) * 60 * u], [W / 2 + cos(a) * R, y + sin(a) * R], [W / 2 + cos(b) * R, y + sin(b) * R], [W / 2 + cos(b) * 60 * u, y + sin(b) * 60 * u]]), pale, 0.27); }
    const f = 24 * u, card = roundC(f, f, W - 2 * f, H - 2 * f, 14 * u); C.line(card, C.A, 2 * u); C.line(roundC(f + 6 * u, f + 6 * u, W - 2 * f - 12 * u, H - 2 * f - 12 * u, 10 * u), C.B, 0.8); C.fill(circC(W / 2, y, 72 * u), C.P); C.line(circC(W / 2, y, 72 * u), C.B, 0.8); const m = 74 * u; return { m: box(m, y + 82 * u, W - 2 * m, 0), foot: H - 90 * u, title: { z: 36 }, name: { z: 50 }, seal: { x: W / 2, y, r: 60 * u }, num: { y: H - 42 * u } };
  }),
  D('ribbon', 'Title ribbon', 'cobalt', 'serifs', 'achievement kids sports', (C, u, land) => {
    const { W, H } = C; C.bg(C.P); C.rect(0, H - 22 * u, W, 22 * u, C.K); C.rect(0, H - 28 * u, W, 6 * u, C.B); C.rect(0, 0, W, 10 * u, C.K); const by = (land ? 118 : 150) * u, bh = 66 * u, bw = W * (land ? 0.68 : 0.76);
    for (let i = 0; i < 9; i++) for (const s of [-1, 1]) { const q = 0.2 + i * 0.075; C.fill(sparkleC(W / 2 + s * W * q * 0.92, by - (30 + 22 * sin(i * 1.9)) * u + i * 2 * u, (i % 3 ? 4 : 7) * u, 0.18), i % 2 ? C.B : mix(C.A, C.P, 0.4)); } banner(C, W / 2, by, bw, bh, C.A, { edge: mix(C.A, '#ffffff', 0.45) });
    const m = 70 * u; return { head: box(W * 0.3, 26 * u, W * 0.4, by - 40 * u), title: { box: box(W / 2 - bw / 2 + 26 * u, by + 6 * u, bw - 52 * u, bh - 12 * u), bg: C.A, z: 34, lines: 1 }, m: box(m, by + bh + 34 * u, W - 2 * m, 0), foot: H - 92 * u, num: { y: H - 40 * u } };
  }),
  D('laurel', 'Laurel', 'forest', 'allura', 'achievement completion', (C, u, land) => {
    const { W, H } = C; C.bg(C.P); const cy = H * (land ? 0.405 : 0.42), L = H * (land ? 0.66 : 0.6), c2 = mix(C.A, C.P, 0.35); for (const s of [-1, 1]) branch(C, W / 2 + s * W * (land ? 0.25 : 0.24), cy + L * 0.52, { len: L * 1.16, a: s > 0 ? -0.5 : PI + 0.5, curve: -s * 1.9, n: 17, kind: 'olive', color: C.A, color2: c2, leaf: (land ? 42 : 38) * u, wide: 0.28, seed: 6, lw: 1.5 * u, berry: C.B });
    for (const y of [22 * u, H - 22 * u]) { C.line([['M', 40 * u, y], ['L', W - 40 * u, y]], C.B, 1.2); C.fill(polyC([[W / 2 - 5 * u, y], [W / 2, y - 5 * u], [W / 2 + 5 * u, y], [W / 2, y + 5 * u]]), C.B); } const m = W * (land ? 0.21 : 0.215); return { m: box(m, (land ? 50 : 96) * u, W - 2 * m, 0), foot: H - 86 * u, fx: 60 * u, fw: W - 120 * u, title: { z: 38 }, name: { z: 54 }, num: { x: 40 * u, y: H - 32 * u, align: 'left' } };
  }),
  D('garden', 'Garden corners', 'rose', 'allura', 'appreciation completion', (C, u) => {
    const { W, H } = C; C.bg(C.P); C.line(rectC(30 * u, 30 * u, W - 60 * u, H - 60 * u), C.B, 1.1); const leaf = mix(C.B, C.K, 0.25), leaf2 = C.B, st = mix(C.A, C.K, 0.35), rose = mix(C.A, C.P, 0.42), pale = mix(C.A, C.P, 0.78);
    for (const [x, y, dir] of [[62 * u, 58 * u, PI * 0.25], [W - 62 * u, 58 * u, PI * 0.75]]) { C.fill(circC(x, y, 60 * u), C.P); for (const s of [-1, 1]) branch(C, x, y, { len: 180 * u, a: dir + s * 0.72, curve: s * 0.12, n: 10, kind: s > 0 ? 'olive' : 'round', color: s > 0 ? leaf : leaf2, leaf: (s > 0 ? 34 : 28) * u, seed: 5, lw: 1.1 * u }); posy(C, x, y, 47 * u, { leaf, leaf2, a: rose, b: pale, c: '#ffffff', stroke: st, heart: C.K, dir }); }
    for (const s of [-1, 1]) branch(C, W / 2 + s * 5 * u, H - 30 * u, { len: 104 * u, a: s > 0 ? 0 : PI, curve: 0, n: 9, kind: 'olive', color: leaf, leaf: 19 * u, seed: 7, lw: 0.9 * u, berry: rose }); const m = 104 * u; return { m: box(m, 84 * u, W - 2 * m, 0), foot: H - 98 * u, fx: 72 * u, fw: W - 144 * u, title: { z: 40 }, mid: orn.dots(C, C.A), num: { x: 48 * u, y: H - 44 * u, align: 'left' } };
  }),
  D('gala', 'Gala night', 'night', 'forum', 'employee achievement', (C, u) => {
    const { W, H } = C; C.bg(C.K); const g = C.B, a = 24 * u; C.line(stepC(a, a, W - 2 * a, H - 2 * a, 9 * u), g, 1.8 * u); C.line(stepC(a + 8 * u, a + 8 * u, W - 2 * a - 16 * u, H - 2 * a - 16 * u, 9 * u), g, 0.7);
    const o = a + 8 * u; for (const [x, y, s0] of [[o, o, 0], [W - o, o, PI / 2], [W - o, H - o, PI], [o, H - o, PI * 1.5]]) { C.fill([['M', x, y], ...arcC(x, y, 74 * u, s0, s0 + PI / 2, false), ['Z']], C.K); fan(C, x, y, 72 * u, s0, s0 + PI / 2, g, { rays: 8, solid: true, rings: [1, 0.9, 0.34], lw: 0.8 }); }
    const R = rng(9); for (let i = 0; i < 26; i++) { const x = W * (0.12 + 0.76 * R()), y = i % 2 ? (52 + R() * 16) * u : H - (44 + R() * 12) * u; if (Math.abs(x - W / 2) < 70 * u) continue; C.fill(circC(x, y, (0.6 + R()) * u), g); } const m = 104 * u; return { m: box(m, 62 * u, W - 2 * m, 0), foot: H - 106 * u, fx: 100 * u, fw: W - 200 * u, title: { up: true, z: 38, color: g }, name: {}, mid: orn.star(C, g), rule: g, sealCol: C.A, num: { y: H - 48 * u } };
  }),
  D('waves', 'Flowing edge', 'violet', 'bodoni', 'training completion employee', (C, u, land) => {
    const { W, H } = C; C.bg(C.P); const w = (land ? 170 : 116) * u, wave = (off, amp, ph, col) => { const p = []; for (let i = 0; i <= 8; i++) { const t = i / 8; p.push([W - w + off + sin(t * PI * 1.7 + ph) * amp, -BLEED + t * (H + 2 * BLEED)]); } C.fill([...curveC(p), ['L', W + BLEED, H + BLEED], ['L', W + BLEED, -BLEED], ['Z']], col); }; wave(-26 * u, 36 * u, 0.5, mix(C.B, C.P, 0.45)); wave(2 * u, 38 * u, 0.9, C.A); wave(34 * u, 36 * u, 1.35, C.K);
    for (let i = 0; i < 6; i++) { const p = []; for (let j = 0; j <= 8; j++) { const t = j / 8; p.push([W - w + (12 + i * 5) * u + sin(t * PI * 1.7 + 1 + i * 0.05) * 37 * u, -BLEED + t * (H + 2 * BLEED)]); } C.line(curveC(p), mix(C.A, C.B, 0.7), 0.6); }
    const m = 52 * u; return { m: box(m, 60 * u, W - w - m - 46 * u, 0), foot: H - 92 * u, fw: W - w - m - 72 * u, align: 'left', title: { z: 40, lines: 2 }, name: { z: 48 }, seal: { x: W - w * 0.36, y: H - (land ? 118 : 200) * u, r: (land ? 58 : 44) * u, col: C.P, acc: C.B }, num: { x: m, y: H - 32 * u, align: 'left' } };
  }),
  D('shapes', 'Paper shapes', 'orange', 'spartan', 'participation training kids', (C, u, land) => {
    const { W, H } = C; C.bg(C.P); const s = (land ? 66 : 60) * u, pal = [[C.A, C.B], [C.K, C.P], [C.B, C.K], [mix(C.B, C.P, 0.55), C.A], [mix(C.K, C.P, 0.82), C.K]], tile = (x, y, k, q, r) => { const [b, f] = pal[q % 5]; C.rect(x, y, s, s, b); const X = x + s, Y = y + s; if (k === 0) C.fill(circC(x + s / 2, y + s / 2, s * 0.33), f); else if (k === 1) { const c = [[x, y, 0], [X, y, PI / 2], [X, Y, PI], [x, Y, PI * 1.5]][r % 4]; C.fill([['M', c[0], c[1]], ...arcC(c[0], c[1], s, c[2], c[2] + PI / 2, false), ['Z']], f); } else if (k === 2) C.fill(polyC(r % 2 ? [[x, y], [X, y], [X, Y]] : [[x, Y], [X, Y], [x, y]]), f); else if (k === 3) for (let j = 0; j < 3; j++) C.fill(rectC(x, y + s * (0.1 + j * 0.32), s, s * 0.16), f); else C.fill([...arcC(x + s / 2, y, s / 2, 0, PI), ['Z'], ...arcC(x + s / 2, y + s / 2, s / 2, 0, PI), ['Z']], f); };
    const put = [[0, 0, 1, 0, 2], [1, 0, 0, 1, 0], [2, 0, 4, 3, 0], [0, 1, 3, 2, 0], [1, 1, 1, 4, 0], [0, 2, 2, 0, 1]]; for (const [i, j, k, q, r] of put) { tile(i * s, j * s, k, q, r); tile(W - (i + 1) * s, H - (j + 1) * s, k, q + 2, r + 2); }
    const m = (land ? 150 : 74) * u, t = (land ? 58 : 206) * u; return { m: box(m, t, W - 2 * m, 0), foot: H - (land ? 96 : 216) * u, fx: (land ? 128 : 60) * u, fw: W - (land ? 336 : 120) * u, title: { z: 38, lines: 2 }, name: { z: 46 }, num: { x: 30 * u, y: H - 30 * u, align: 'left' } };
  }),
  D('loud', 'Big headline', 'orange', 'spartan', 'employee participation sports', (C, u, land) => {
    const { W, H } = C; C.bg(C.P); const h = H * (land ? 0.36 : 0.3); C.rect(0, 0, W, h, C.A); const r = h * 0.62; C.fill([['M', W + BLEED, h], ['L', W - r - BLEED, h], ...arcC(W, h, r + BLEED, PI, PI * 1.5, false).slice(1), ['L', W + BLEED, h - r - BLEED], ['Z']], C.B); C.fill([['M', W - r * 2 - BLEED, h], ...arcC(W - r * 1.55 - BLEED, h, r * 0.45, PI, TAU, false), ['Z']], C.K); const m = 52 * u; return { title: { box: box(m, 26 * u, W - 2 * m - r * (land ? 1.5 : 1.1), h - 52 * u), bg: C.A, z: land ? 58 : 46, lines: 3, align: 'left', lh: 0.98 }, m: box(m, h + 32 * u, W - 2 * m, 0), foot: H - 84 * u, align: 'left', name: { z: 56 }, num: { x: W - m, y: H - 30 * u, align: 'right' } };
  }),
  D('spotlight', 'Spotlight', 'navy', 'bodoni', 'employee achievement', (C, u, land) => {
    const { W, H } = C; C.bg(C.P); const beam = mix(C.B, C.P, 0.72), base = H - 28 * u; for (const s of [-1, 1]) { const x = W / 2 + s * W * 0.47; C.fill([['M', x - s * 6 * u, 26 * u], ['L', x + s * 8 * u, 38 * u], ['L', W / 2 + s * W * 0.14, base], ['L', W / 2 - s * W * 0.33, base], ['Z']], beam, 0.5); C.fill(polyC([[x + s * 12 * u, 14 * u], [x - s * 14 * u, 24 * u], [x - s * 2 * u, 48 * u], [x + s * 24 * u, 38 * u]]), C.K); C.fill(circC(x - s * 7 * u, 36 * u, 8 * u), C.B); }
    C.rect(0, H - 28 * u, W, 28 * u, C.K); C.rect(0, H - 32 * u, W, 4 * u, C.B); const c = cupC(W / 2, (land ? 62 : 86) * u, (land ? 36 : 48) * u); for (const e of c.ears) C.line(e, C.B, (land ? 4 : 5) * u); C.fill(c.bowl, C.B); C.fill(starC(W / 2, (land ? 53 : 74) * u, (land ? 11 : 14) * u), C.P);
    const m = 92 * u; return { m: box(m, (land ? 102 : 140) * u, W - 2 * m, 0), foot: H - 98 * u, fx: 70 * u, fw: W - 140 * u, title: { z: 42 }, name: { z: 50 }, num: { x: W / 2, y: H - 10 * u, align: 'center', bg: C.K } };
  }),
  D('pitch', 'Season', 'grass', 'sport', 'sports participation', (C, u, land) => {
    const { W, H } = C; C.bg(C.P); const e = BLEED, sl = 0.62;
    const tri = (d, col, flip) => { const p = [[-e, -e], [d, -e], [-e, d / sl * 0.9]]; C.fill(polyC(flip ? p.map(([x, y]) => [W - x, H - y]) : p), col); }, k = land ? 0.82 : 0.86; for (const f of [false, true]) { tri(250 * u * k, C.B, f); tri(224 * u * k, C.P, f); tri(206 * u * k, C.A, f); tri(120 * u * k, C.K, f); }
    for (let i = 0; i < 5; i++) for (let j = 0; j < 5 - i; j++) for (const f of [0, 1]) { const x = (16 + i * 13) * u, y = (16 + j * 13) * u; C.fill(circC(f ? W - x : x, f ? H - y : y, 2 * u), C.B); }
    const m = (land ? 128 : 84) * u; return { m: box(m, (land ? 48 : 150) * u, W - 2 * m, 0), foot: H - (land ? 104 : 200) * u, fx: (land ? 150 : 48) * u, fw: W - (land ? 300 : 142) * u, title: { up: true, z: 50 }, name: { z: 50, up: true }, num: { x: 34 * u, y: H - 32 * u, align: 'left' } };
  }),
  D('pencils', 'Pencil box', 'play', 'fredoka', 'kids', (C, u, land) => {
    const { W, H } = C; C.bg(mix(C.B, '#ffffff', 0.84)); const cols = [C.A, C.B, C.K, mix(C.A, C.B, 0.5), mix(C.K, '#ffffff', 0.35), mix(C.A, '#ffffff', 0.35), mix(C.K, C.B, 0.45)], w = 25 * u, N = Math.ceil((H + 10) / (w * 1.22)), gap = H / N, R = rng(4), L = land ? 62 : 34, V = land ? 46 : 26; for (let i = 0; i < N; i++) for (const s of [0, 1]) { const len = (L + V * (0.5 + 0.5 * sin(i * 1.35 + s * 2)) + R() * 10) * u; pencil(C, s ? W : 0, gap * (i + 0.5), len, w, s ? -1 : 1, cols[(i * 3 + s * 2) % 7], '#f4dcb4'); }
    const m = (land ? 128 : 84) * u; return { m: box(m, 48 * u, W - 2 * m, 0), foot: H - 86 * u, title: { z: 52 }, name: { z: 54 }, mid: { h: 14, draw: (x, y, bw, k) => { for (let i = -2; i <= 2; i++) C.fill(starC(x + i * 24 * k, y + 7 * k, (i ? 6 : 8) * k), cols[(i + 5) % 7]); } }, num: { y: H - 26 * u } };
  }),
  D('sunny', 'Sunny day', 'play', 'lilita', 'kids appreciation', (C, u, land) => {
    const { W, H } = C, sky = mix(C.K, '#ffffff', 0.86); C.bg(sky); const sx = 58 * u, sy = 54 * u; for (let i = 0; i < 16; i++) { const a = i / 16 * TAU + 0.1; C.line([['M', sx + cos(a) * 58 * u, sy + sin(a) * 58 * u], ['L', sx + cos(a) * (i % 2 ? 74 : 86) * u, sy + sin(a) * (i % 2 ? 74 : 86) * u]], C.B, 6 * u); } C.fill(circC(sx, sy, 48 * u), C.B); for (const s of [-1, 1]) { C.fill(circC(sx + s * 15 * u, sy - 5 * u, 4 * u), C.I); C.fill(circC(sx + s * 26 * u, sy + 8 * u, 6 * u), mix(C.A, C.B, 0.45)); } C.line(arcC(sx, sy + 3 * u, 17 * u, 0.35, PI - 0.35), C.I, 3 * u);
    cloud(C, W - 84 * u, 66 * u, 58 * u, '#ffffff'); cloud(C, W - 176 * u, 34 * u, 32 * u, '#ffffff'); const g = mix('#5fa55a', C.K, 0.15); hills(C, H - 64 * u, 14 * u, mix(g, '#ffffff', 0.42), 5, H + BLEED); hills(C, H - 34 * u, 10 * u, g, 8, H + BLEED); const R = rng(6), fc = [C.A, C.B, '#ffffff']; for (let i = 0; i < (land ? 17 : 13); i++) { const x = (i + 0.2 + R() * 0.6) * W / (land ? 17 : 13), y = H - (26 + R() * 20) * u; C.line([['M', x, y], ['L', x, y + 26 * u]], mix(g, '#000000', 0.25), 1.6 * u); flower(C, x, y, 9 * u, 'daisy', { fill: fc[i % 3], heart: i % 3 === 1 ? C.A : C.B, n: 8, lw: 0.5 }); }
    const m = (land ? 118 : 60) * u; return { m: box(m, (land ? 40 : 118) * u, W - 2 * m, 0), foot: H - 128 * u, fx: 70 * u, fw: W - 140 * u, title: { z: 54 }, name: { z: 50 }, num: { x: 26 * u, y: H - 84 * u, align: 'left' } };
  }),
  D('space', 'Space trip', 'play', 'fredoka', 'kids', (C, u, land) => {
    const { W, H } = C, night = '#232a55'; C.bg(night); confetti(C, box(-8, -8, W + 16, H + 16), 90, ['#ffffff', C.B], { seed: 5, size: 1.5 * u, dens: () => 1 }); C.fill(circC(0, H, 118 * u), C.A); for (const [x, y, r] of [[34, 40, 15], [72, 26, 9], [22, 86, 8]]) C.fill(circC(x * u, H - y * u, r * u), mix(C.A, '#000000', 0.16)); C.fill(moonC(W - 40 * u, 34 * u, 26 * u), C.B);
    const m = (land ? 62 : 46) * u; C.fill(roundC(m, m, W - 2 * m, H - 2 * m, 30 * u), '#ffffff'); C.line(roundC(m + 8 * u, m + 8 * u, W - 2 * m - 16 * u, H - 2 * m - 16 * u, 24 * u), C.K, 2 * u, 1, [1, 7 * u]);
    const px = W - 52 * u, py = H - 58 * u; C.fill(circC(px, py, 34 * u), C.B); C.line(arcC(px, py, 54 * u, -0.5, PI + 0.5, true, 15 * u), mix(C.B, C.A, 0.6), 6 * u); C.fill(circC(px - 10 * u, py - 8 * u, 6 * u), mix(C.B, C.A, 0.35));
    const rx = 58 * u, ry = 74 * u, k = 1.02 * u, P = (x, y) => { const a = 0.5; return [rx + (x * cos(a) - y * sin(a)) * k, ry + (x * sin(a) + y * cos(a)) * k]; }; C.fill([['M', ...P(-9, 40)], ['Q', ...P(-14, 56), ...P(0, 74)], ['Q', ...P(14, 56), ...P(9, 40)], ['Z']], C.B); for (const s of [-1, 1]) C.fill([['M', ...P(s * 15, 10)], ['Q', ...P(s * 32, 22), ...P(s * 29, 46)], ['L', ...P(s * 12, 36)], ['Z']], C.A); C.fill([['M', ...P(0, -54)], ['C', ...P(24, -30), ...P(22, 16), ...P(12, 42)], ['L', ...P(-12, 42)], ['C', ...P(-22, 16), ...P(-24, -30), ...P(0, -54)], ['Z']], '#eef1fb'); C.fill([['M', ...P(0, -54)], ['Q', ...P(13, -42), ...P(17, -25)], ['L', ...P(-17, -25)], ['Q', ...P(-13, -42), ...P(0, -54)], ['Z']], C.A); C.fill(circC(...P(0, -7), 9.5 * k), C.K); C.fill(circC(...P(0, -7), 6 * k), '#cfeaf2');
    C.bgc = '#ffffff'; const q = m + (land ? 56 : 34) * u; return { m: box(q, m + (land ? 34 : 70) * u, W - 2 * q, 0), foot: H - m - 72 * u, fx: q + 6 * u, fw: W - 2 * q - 12 * u, title: { z: 50 }, name: { z: 50 }, num: { y: H - m - 20 * u } };
  }),
];
export const designOf = id => DESIGNS.find(d => d.id === id) || DESIGNS[0];

// ---------------------------------------------------------------- one certificate
const FIXED = new Set(['issuer', 'signature name', 'signature role', 'date label', 'seal text']); const arts = new Map();
export function buildCert(s, rec, assets, { design = s.design } = {}) {
  const d = designOf(design), { w: W, h: H } = pageOf(s), u = min(W, H) / 612, land = W > H, col = s.custom || themeOf(s.theme || d.theme), F = fontOf(s.font || d.font), pick = ({ P, I, A, B, K }) => ({ P, I, A, B, K });
  const vary = new Set(['title', 'lead', 'body'].filter(k => /\{\s*(?!issuer)/i.test(s[k]))), fixed = new Set([...FIXED, ...['title', 'lead', 'body'].filter(k => !vary.has(k))]);
  const C = context({ W, H, u, colors: pick(col), big: s.bigSize / 100, small: s.textSize / 100, space: s.spacing / 100, minPt: 7, fillTo: 0.8, fixed }), key = JSON.stringify([d.id, W, H, pick(col)]);
  let art = arts.get(key); if (!art) { const L0 = d.art(C, u, land); art = { L: L0, ops: C.ops.slice(), bg: C.bgc }; if (arts.size > 24) arts.clear(); arts.set(key, art); } else { for (const o of art.ops) C.ops.push(o); C.bgc = art.bg; }
  const first = C.ops.length, L = relink(d, C, art.L), page = C.bgc, on = (bg, fn) => { const was = C.bgc; C.bgc = bg; fn(); C.bgc = was; }, al = L.align || 'center', cx = b => (al === 'left' ? b.x : b.x + b.w / 2), sm = (role, t, z, o = {}) => (t ? { role, t, f: F.b, z: z * F.bk, color: C.soft(), ...o } : null);
  const ti = L.title || {}, nm = L.name || {}, sigs = s.signs.filter(g => g.on), date = s.showDate ? rec.date : '', dateCol = date && sigs.length === 1 && s.datePlace !== 'text', slots = sigs.length + (dateCol ? 1 : 0), seal = s.seal.on, mid = [seal && !L.seal && 'seal', s.link && rec.link && 'qr'].filter(Boolean);
  // ---- main wording
  const logo = assets.logo && { h: 46, draw: (x, y, bw, k) => { const h = 46 * k, r = min(h / assets.logo.height, min(bw, 190 * k) / assets.logo.width), w = assets.logo.width * r, hh = assets.logo.height * r; C.pic('logo', al === 'left' && !L.head ? x : x - w / 2, y + (h - hh) / 2, w, hh); } };
  const issuer = s.issuer && { role: 'issuer', t: s.issuer, f: F.m, z: 14.5 * F.bk, track: 0.05, color: C.tint(col.A), gap: 9 }, title = { role: 'title', t: fillIn(s.title, rec), f: F.t, z: (ti.z || 44) * F.tk * (land ? 1.06 : ti.box ? 1 : 1.3), big: true, up: ti.up, track: ti.up ? 0.04 : F.track || 0, lines: ti.lines || 2, color: ti.color || C.ink(), lh: ti.lh || 1.05, gap: 16 };
  const nz = (nm.z || 54) * F.nk * (land ? 1.04 : 1.12), name = { role: 'name', t: rec.name, f: F.n, z: nz, big: true, script: !!F.script, up: nm.up && !F.script, lines: rec.name && rec.name.length > 30 ? 2 : 1, lh: 1.08, w: 0.98, color: nm.color || C.tint(col.A, C.bgc, 3), gap: F.script ? 16 : 12, track: F.script ? 0 : F.track || 0 };
  const rule = s.rule && rec.name ? { h: 2, gap: 8, draw: (x, y, bw) => { const w = min(bw, 380 * u), x0 = al === 'left' ? x : x - w / 2; C.line([['M', x0, y + 1], ['L', x0 + w, y + 1]], L.rule || col.B, 1); } } : null, body = sm('body', fillIn(s.body, rec), 17, { lh: 1.36, gap: 12, w: al === 'left' ? 0.92 : 0.84, lines: 8 });
  const when = date && !dateCol ? sm('date', date, 14, { gap: 9 }) : null, footTop = L.foot - (slots || mid.length ? (mid.includes('seal') ? 70 : 58) : 0) * u;
  if (L.head) C.stack([logo, issuer && { ...issuer, gap: 6 }], L.head); if (ti.box) on(ti.bg, () => C.stack([{ ...title, color: C.ink() }], ti.box, { align: ti.align || 'center' }));
  const rows = [L.head ? null : logo, L.head ? null : issuer, ti.box ? null : title, ti.box || !L.mid ? null : { gap: 12, ...L.mid }, sm('lead', fillIn(s.lead, rec), 15.5, { gap: 23 }), name, rule, body, when], mb = { ...L.m, h: footTop - L.m.y }; C.stack(rows, mb, { align: al });
  const np = C.texts.filter(t => t.role === 'name').map(t => t.pt); C.namePt = np.length ? min(...np) : 0; C.nameFull = nz * s.bigSize / 100 * u;
  // ---- signatures, seal, code
  const fx = L.fx ?? L.m.x, fw = L.fw ?? L.m.w, sw = min(176 * u, fw * (slots > 1 && mid.length ? 0.31 : 0.42)), y = L.foot, ink = C.ink(), so = { y, w: sw, h: 42 * u, body: F.b, strong: F.m, ink, rule: C.soft(), size: 10.8 * max(0.9, u) * F.bk * min(1.15, s.textSize / 100) };
  let xs; if (al === 'left') xs = [fx + sw / 2, fx + sw * 1.5 + 24 * u]; else xs = slots > 1 ? (mid.length ? [fx + sw / 2, fx + fw - sw / 2] : [fx + fw * 0.27, fx + fw * 0.73]) : mid.length ? [fx + sw / 2] : [fx + fw / 2];
  sigs.forEach((g, i) => drawSign(C, g, s.signs.indexOf(g), assets, { ...so, x: xs[i] })); if (dateCol) { const x = xs[sigs.length]; C.put(F.b, date, so.size * 1.25, x, y - 3 * u, { align: 'center', color: ink, role: 'date', max: sw }); C.line([['M', x - sw / 2, y + 3], ['L', x + sw / 2, y + 3]], so.rule, 0.7); C.put(F.b, 'Date', so.size * 0.9, x, y + 3 + so.size * 1.35, { align: 'center', color: ink, role: 'date label' }); }
  const sealOf = (x, yy, r, o = {}) => drawSeal(C, x, yy, r, d.id === 'medallion' ? { ...s.seal, tails: false } : s.seal, { col: o.col || L.sealCol || col.A, acc: o.acc || col.B, font: F.t, bold: F.m });
  if (!seal && d.id === 'medallion') { for (const k of [0, 1, 2]) C.fill(starC(L.seal.x + (k - 1) * 38 * u, L.seal.y + (k === 1 ? -4 : 6) * u, (k === 1 ? 22 : 13) * u), col.B); }
  if (seal && L.seal) on(L.seal.bg || (d.id === 'band' ? col.K : d.id === 'waves' ? col.K : page), () => sealOf(L.seal.x, L.seal.y, L.seal.r, L.seal));
  if (mid.length) {
    const left = al === 'left' ? xs[slots - 1] + sw / 2 + 18 * u : slots ? xs[0] + sw / 2 + 10 * u : fx, right = al === 'left' ? fx + fw : slots > 1 ? xs[1] - sw / 2 - 10 * u : fx + fw, room = max(50 * u, right - (slots ? left : fx)), q = 68 * u, r0 = (L.sealR || 50) * u, full = (mid.includes('seal') ? 2 * r0 : 0) + (mid.includes('qr') ? q : 0) + (mid.length > 1 ? 14 * u : 0), k = min(1, room / full), qs = max(q * k, 58 * u), r = r0 * k; let x = al === 'left' ? right - full * k : slots === 1 || !slots ? (slots ? right - full * k : fx + fw / 2 - full * k / 2) : (left + right) / 2 - full * k / 2;
    if (mid.includes('seal')) { const t = s.seal.tails && s.seal.style !== 'laurel' ? 0.84 : 1; sealOf(x + r, y - (t < 1 ? 22 : 12) * u + (50 * u - r) * 0.3, r * t); x += 2 * r + 14 * u * k; } if (mid.includes('qr')) C.qr(rec.link, x, y + 20 * u - qs, qs);
  }
  if (rec.number) { const q = L.num || {}, a = q.align || 'center', x = q.x ?? W / 2; on(q.bg || page, () => C.put(F.b, `No. ${rec.number}`, 9.5 * F.bk * max(0.92, u), x, q.y ?? H - 30 * u, { align: a, color: C.soft(), role: 'number', max: q.max || 0 })); }
  if (C.ops[first]) C.ops[first].cut = true; // the artwork before this point is the same on every page
  return C;
}
// ornaments inside a stored layout draw into the certificate being built now
function relink(d, C, L) { if (!L.mid) return L; const col = { ...C }, o = { lace: () => orn.gem(C, col.B, 150), frame: () => orn.swash(C, col.B, 110), garden: () => orn.dots(C, col.A), gala: () => orn.star(C, col.B) }[d.id]; if (o) return { ...L, mid: o() }; const cols = [col.A, col.B, col.K, mix(col.A, col.B, 0.5), mix(col.K, '#ffffff', 0.35), mix(col.A, '#ffffff', 0.35), mix(col.K, col.B, 0.45)]; return { ...L, mid: { h: 14, draw: (x, y, bw, k) => { for (let i = -2; i <= 2; i++) C.fill(starC(x + i * 24 * k, y + 7 * k, (i ? 6 : 8) * k), cols[(i + 5) % 7]); } } }; }
