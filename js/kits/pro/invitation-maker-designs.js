// Invitation designs. Each one has its own structure and drawn artwork, and adapts to portrait, square, landscape and phone sizes.
import { BLEED, arcC, archC, circC, context, contrast, curveC, luminance, mix, move, polyC, rectC, reverse, rng, roundC, spin } from './invitation-maker-scene.js';
import { balloon, branch, bunting, citrus, confetti, fan, flower, gradCap, hills, leafC, lights, moonC, notchC, orn, posy, scallop, sparkleC, starC, stepC } from './invitation-maker-art.js';
import { canvasOf } from './lib.js';

const mm = v => v / 25.4 * 72, PI = Math.PI, TAU = PI * 2, { min, max, sin, cos } = Math;
export const SIZES = [
  { v: '5x7', t: '5 x 7 in', w: 360, h: 504 }, { v: '7x5', t: '7 x 5 in, landscape', w: 504, h: 360 }, { v: 'a5', t: 'A5, 148 x 210 mm', w: mm(148), h: mm(210) }, { v: 'a6', t: 'A6, 105 x 148 mm', w: mm(105), h: mm(148) },
  { v: 'sq', t: 'Square, 5.25 in', w: 378, h: 378 }, { v: 'story', t: 'Phone story, 1080 x 1920 px', w: 360, h: 640, screen: true },
];
export const sizeOf = v => SIZES.find(x => x.v === v) || SIZES[0];

const n = f => f + (/italic$/.test(f) ? '.woff' : '-normal.woff'), Fo = (id, name, d, b, m, o = {}) => ({ id, name, d: n(d), b: n(b), m: n(m), k: 1, track: 0, ...o });
export const FONTS = [
  Fo('cormorant', 'Cormorant and Jost', 'cormorant-garamond-600', 'jost-400', 'jost-500', { k: 1.08, num: n('forum-400') }), Fo('allura', 'Allura and Cormorant', 'allura-400', 'cormorant-garamond-600', 'cormorant-garamond-700', { script: true, k: 1.3, bk: 1.18, num: n('forum-400') }),
  Fo('greatvibes', 'Great Vibes and Marcellus', 'great-vibes-400', 'marcellus-400', 'marcellus-400', { script: true, k: 1.16 }), Fo('playitalic', 'Playfair Italic and Work Sans', 'playfair-display-400-italic', 'work-sans-400', 'work-sans-500'),
  Fo('bodoni', 'Bodoni and Figtree', 'bodoni-moda-500', 'figtree-400', 'figtree-600'), Fo('cinzel', 'Cinzel and Cormorant', 'cinzel-500', 'cormorant-garamond-600', 'cormorant-garamond-700', { k: 0.82, bk: 1.16 }),
  Fo('forum', 'Forum and Raleway', 'forum-400', 'raleway-500', 'raleway-600', { k: 1.05 }), Fo('gilda', 'Gilda Display and Jost', 'gilda-display-400', 'jost-400', 'jost-500', { k: 0.94 }),
  Fo('fraunces', 'Fraunces and DM Sans', 'fraunces-600', 'dm-sans-400', 'dm-sans-500', { k: 0.94 }), Fo('dmserif', 'DM Serif and DM Sans', 'dm-serif-display-400', 'dm-sans-400', 'dm-sans-500'),
  Fo('spartan', 'League Spartan', 'league-spartan-800', 'league-spartan-400', 'league-spartan-600', { track: -0.02, bk: 1.06 }), Fo('redhat', 'Red Hat Display and Work Sans', 'red-hat-display-700', 'work-sans-400', 'work-sans-600', { k: 0.9, track: -0.015 }),
  Fo('anton', 'Anton and Work Sans', 'anton-400', 'work-sans-400', 'work-sans-600', { k: 0.98 }), Fo('fredoka', 'Fredoka and Figtree', 'fredoka-600', 'figtree-500', 'figtree-700', { k: 0.96 }),
  Fo('lilita', 'Lilita and Fredoka', 'lilita-one-400', 'fredoka-400', 'fredoka-600', { k: 0.98 }), Fo('parisienne', 'Parisienne and Lora', 'parisienne-400', 'lora-400', 'lora-600', { script: true, k: 1.1, bk: 0.95 }),
];
export const filesOf = id => { const f = FONTS.find(x => x.id === id) || FONTS[0]; return [f.d, f.b, f.m, ...(f.num ? [f.num] : [])]; };

const T = (id, name, P, I, A, B, K) => ({ id, name, P, I, A, B, K });
export const THEMES = [
  T('orchard', 'Orchard', '#fbfaf5', '#2c3a30', '#5d7a5c', '#d99a86', '#34483a'), T('blush', 'Blush and fig', '#fdf7f5', '#43232f', '#a8505f', '#e9b9ae', '#5a2a3c'),
  T('gilt', 'Night and gilt', '#f7f1e3', '#1d2433', '#a67c37', '#d9bd84', '#17202f'), T('cobalt', 'Cobalt and lemon', '#ffffff', '#152a6e', '#2349c9', '#f3cf4c', '#17318c'),
  T('tomato', 'Tomato and pink', '#fff4f1', '#4a1418', '#cb3227', '#f6b2bd', '#a32224'), T('picnic', 'Party', '#ffffff', '#243056', '#e4573d', '#f5b93a', '#2a7f8e'),
  T('lagoon', 'Lagoon', '#f4fafa', '#113c44', '#197a80', '#f0a48a', '#0f4b54'), T('lilac', 'Lilac', '#faf8fd', '#36294f', '#7a5bab', '#cdb9e6', '#432f66'),
  T('pine', 'Pine and berry', '#faf7f0', '#1e3329', '#a22c33', '#d2a65a', '#1f4335'), T('citron', 'Citrus', '#fffdf4', '#2f3a1e', '#e08524', '#f2c230', '#4d6a34'),
  T('sky', 'Soft sky', '#fbfcfe', '#2b3f58', '#5a86ad', '#f0c7b4', '#3b5a7a'), T('ink', 'Black and white', '#ffffff', '#1a1a1c', '#1a1a1c', '#c9c9c6', '#1a1a1c'),
  T('clay', 'Clay and teal', '#f9f3ec', '#39302b', '#b4583a', '#7aa39a', '#2f5b57'), T('plum', 'Plum and marigold', '#fdf8f2', '#3a1a3d', '#8a2f6b', '#f0a63c', '#4c1f4f'),
];
export const themeOf = id => THEMES.find(t => t.id === id) || THEMES[0];

// ---------------------------------------------------------------- text parts every design shares
function parts(C, c, font, qr) {
  const bk = font.bk || 1, hue = () => C.tint(C.A), K = { c, font };
  const small = (role, t, z, o) => ({ role, t, f: font.b, z: z * bk, ...o }), strong = (role, t, z, o) => ({ role, t, f: font.m, z: z * bk, ...o });
  K.small = small; K.strong = strong;
  K.guest = o => c.guest && small('guest', c.guest, 11, { color: hue(), ...o });
  K.host = o => c.host && small('host', c.host, 11, o);
  K.hero = (z, o = {}) => {
    const f = { role: c.lead.role, f: o.f || font.d, big: true, script: font.script, track: font.script ? 0 : font.track, color: C.ink(), ...o }, up = o.up && !font.script, m = o.amp && c.lead.role === 'names' && /^(.{2,}?)\s+(&|and|\+)\s+(.{2,})$/i.exec(c.lead.t); z *= font.k; f.up = up;
    if (!m) return [{ ...f, t: c.lead.t, z: z * (c.lead.t.length > 26 ? 0.8 : 1) }];
    return [{ ...f, t: m[1], z, lines: 2, grp: 'n' }, { ...f, t: m[2], z: z * (m[2].length > 1 ? 0.42 : 0.6), color: hue(), gap: font.script ? 4 : 7, up: false }, { ...f, t: m[3], z, lines: 2, grp: 'n', gap: font.script ? 4 : 7 }];
  };
  K.sub = (z = 14, o) => c.sub.t && small(c.sub.role, c.sub.t, z, { gap: 12, ...o });
  K.date = (z = 12, o) => c.date && strong('date', c.date, z, { gap: 16, ...o }); K.time = (z = 11, o) => c.time && small('time', c.time, z, { gap: 5, ...o });
  // weekday | month and day | time, between hairlines
  K.trio = (o = {}) => {
    const p = c.parts; if (!p) return [K.date(12.5, o), K.time(11, o)]; const col = o.color || C.ink(), acc = o.accent || hue(), bg = C.bgc;
    return { h: 50, min: 0.84, gap: o.gap ?? 18, draw: (x, y, bw, k) => C.on(() => {
      const w = min(bw, 250 * k * (C.small_ || 1)), mid = w * 0.27, side = (w - mid) / 2, cy = y + 25 * k, z = Math.max(7.8, 10 * k * bk) , rule = o.rule || acc;
      C.put(font.m, p.mon, z, x, y + 9 * k, { align: 'center', color: acc, role: 'date', max: mid * 0.9 }); C.put(font.num || (font.script ? font.m : font.d), p.day, 31 * k, x, y + 38 * k, { align: 'center', color: col, role: 'date' }); if (p.a) C.put(font.b, p.year, z * 0.92, x, y + 50 * k, { align: 'center', color: col, role: 'date' });
      C.put(font.b, p.wd, z * 1.08, x - mid / 2 - side / 2, cy + z * 0.36, { align: 'center', color: col, role: 'date', max: side * 0.88 }); const tx = x + mid / 2 + side / 2;
      if (p.a && p.b) { C.put(font.b, p.a, z * 1.08, tx, cy - z * 0.28, { align: 'center', color: col, role: 'time', max: side * 0.88 }); C.put(font.b, 'to ' + p.b, z * 1.08, tx, cy + z * 1.12, { align: 'center', color: col, role: 'time', max: side * 0.88 }); } else C.put(font.b, p.a || p.year, z * 1.08, tx, cy + z * 0.36, { align: 'center', color: col, role: p.a ? 'time' : 'date', max: side * 0.88 });
      for (const s of [-1, 1]) C.line([['M', x + s * mid / 2, y + 4 * k], ['L', x + s * mid / 2, y + 46 * k]], rule, 0.7);
    }, bg) };
  };
  K.where = (o = {}) => [c.venue && strong('venue', c.venue, o.z || 12, { gap: 16, ...o }), c.address && small('address', c.address, (o.z || 12) * 0.84, { ...o, gap: 5 })];
  K.more = o => c.details && small('details', c.details, 10, { gap: 13, ...o });
  K.reply = (o = {}) => {
    const lines = [c.rsvp && small('rsvp', c.rsvp, 10, { gap: 14, ...o }), c.contact && strong('contact', c.contact, 10, { color: hue(), ...o, gap: 4 })]; if (!qr) return lines;
    const q = max(56, 60 * C.u) * (qr.length > 90 ? 1.18 : 1), has = c.rsvp || c.contact, bg = C.bgc, col = C.ink(), ac = hue();
    return { h: q, fixed: true, gap: 14, draw: (x, y, bw, k, al) => C.on(() => { const tw = has ? min(bw - q - 12, 150 * max(C.u, 0.85)) : 0, w = q + (has ? 12 + tw : 0), x0 = al === 'left' ? x : al === 'right' ? x - w : x - w / 2; C.qr(qr, x0, y, q); if (has) C.stack([c.rsvp && small('rsvp', c.rsvp, 10, { color: o.color || col }), c.contact && strong('contact', c.contact, 10, { gap: 4, color: o.color || ac })], { x: x0 + q + 12, y, w: tw, h: q }, { align: 'left' }); }, bg) };
  };
  K.rest = (o = {}) => [K.trio(o.when), K.where(o.where), K.more(o.more), K.reply(o.reply)];
  K.plain = (o = {}) => [K.date(o.z || 12.5, o), K.time(11, { ...o, gap: 5 }), K.where(o), K.more(o), K.reply(o)];
  return K;
}
const box = (x, y, w, h) => ({ x, y, w, h });
// crop a picture to fill a frame. zoom 100..300, px and py 0..100
const photoIn = (C, assets, x, y, w, h, clip, key = 'photo') => { const im = assets[key]; if (!im) return; const k = max(w / im.width, h / im.height) * (C.s.zoom / 100), iw = im.width * k, ih = im.height * k; C.photoDpi = min(C.photoDpi || 9999, 72 / k); C.pic(key, x - (iw - w) * C.s.px / 100, y - (ih - h) * C.s.py / 100, iw, ih, clip || rectC(x, y, w, h)); };

// ---------------------------------------------------------------- the designs
const D = (id, name, theme, font, tags, draw, o = {}) => ({ id, name, theme, font, tags, draw: (C, ...a) => { if (['wreath', 'balloons', 'grad', 'rainbow', 'door', 'photoarch', 'phototop', 'crest'].includes(id) && C.W / C.H > 0.9) C.wide = true; return draw(C, ...a); }, ...o });
export const DESIGNS = [
  D('arch', 'Garden arch', 'orchard', 'cormorant', 'wedding save baby', (C, K, { W, H, u }) => {
    C.bg(mix(C.A, C.P, 0.8)); const m = 25 * u, aw = C.wide ? W * 0.64 : W - 2 * m, ax = (W - aw) / 2, top = C.wide ? -aw * 0.12 : m, ah = H - top + 20;
    C.bgc = C.P; C.fill(archC(ax, top, aw, ah), C.P); C.line(archC(ax + 7 * u, top + 7 * u, aw - 14 * u, ah), C.A, 0.8);
    const L = (x, y, a, len, kind, curve, seed, c, c2) => branch(C, x, y, { len: len * u, a, curve, kind, n: kind === 'round' ? 8 : 11, color: c, color2: c2, seed, leaf: (kind === 'round' ? 27 : 25) * u, berry: kind === 'olive' ? C.B : null });
    const g1 = C.A, g2 = mix(C.A, C.P, 0.35), g3 = mix(C.A, C.K, 0.5);
    for (const s of [-1, 1]) { const x = s < 0 ? 4 * u : W - 4 * u, y = H + 6 * u, A = a => (s < 0 ? a : PI - a); L(x, y, A(-1.48), 220, 'round', s * 0.24, 4, g2, g1); L(x + s * -8 * u, y, A(-1.18), 150, 'olive', s * 0.5, 6, g3, g1); L(x, y - 20 * u, A(-0.62), 92, 'fern', s * -0.3, 9, g1);
      flower(C, x + s * -10 * u, y - 34 * u, 28 * u, 'rose', { fill: C.B, stroke: mix(C.B, C.K, 0.55), lw: 0.8 }); flower(C, x + s * -44 * u, y - 20 * u, 17 * u, 'daisy', { fill: C.P, stroke: mix(C.A, C.K, 0.4), heart: C.B, lw: 0.6 }); }
    const iw = aw * (C.wide ? 0.74 : 0.76), t = C.wide ? 26 * u : top + aw * 0.2; C.stack([K.guest(), K.host({ z: 10.5 }), K.hero(41, { amp: true, gap: 14 }), K.sub(12.5), K.rest()], box((W - iw) / 2, t, iw, H - t - (C.wide ? 26 : C.tall ? 120 : 62) * u));
  }),
  D('stems', 'Wild stems', 'clay', 'playitalic', 'birthday wedding house dinner baby', (C, K, { W, H, u }) => {
    C.bg(C.P); const m = 32 * u, ground = H + 4, R = rng(12), cols = [C.A, C.K, C.B, mix(C.K, C.P, 0.35)], x0 = C.wide ? W * 0.56 : 0, span = W - x0, hh = C.wide ? H * 0.8 : H * (C.tall ? 0.36 : 0.33);
    const N = C.wide ? 12 : 15; for (let i = 0; i < N; i++) { const t = (i + 0.5) / N, x = x0 + span * t + (R() - 0.5) * 8 * u, len = hh * (0.62 + 0.38 * Math.abs(sin(t * 7.3 + 1))) * (0.85 + R() * 0.15), a = -PI / 2 + (R() - 0.5) * 0.24, cv = (R() - 0.5) * 0.5, c = cols[i % 4 === 2 ? 3 : i % 2], k = i % 5;
      if (k === 0 || k === 3) { const sp = branch(C, x, ground, { len, a, curve: cv, n: 5, kind: 'olive', color: c, seed: i, leaf: 24 * u, wide: 0.2, from: 0.1 }), e = sp[sp.length - 1]; flower(C, e.x, e.y, (k ? 17 : 21) * u, k ? 'daisy' : 'poppy', { fill: k ? C.P : i % 2 ? C.B : C.A, stroke: k ? c : null, heart: k ? C.B : C.I, rot: i, lw: 0.8 }); }
      else if (k === 1) branch(C, x, ground, { len, a, curve: cv, n: 14, kind: 'bud', color: c, color2: i % 2 ? C.A : C.B, seed: i, leaf: 19 * u, from: 0.4 }); else if (k === 2) branch(C, x, ground, { len: len * 0.9, a, curve: cv, n: 13, kind: 'fern', color: c, seed: i, leaf: 30 * u, from: 0.18 }); else { const sp = branch(C, x, ground, { len, a, curve: cv, n: 6, kind: 'round', color: c, seed: i, leaf: 21 * u, from: 0.25 }); void sp; } }
    const b = C.wide ? box(m, m, W * 0.5, H - 2 * m) : box(m, m + 4 * u, W - 2 * m, H - hh - m - 14 * u);
    C.stack([K.guest(), K.host(), K.hero(42, { gap: 10, color: C.tint(C.A) }), K.sub(14, { gap: 10 }), K.plain()], b, { align: 'left', valign: C.wide ? 'middle' : 'top' });
  }),
  D('wreath', 'Olive wreath', 'orchard', 'allura', 'wedding save baby', (C, K, { W, H, u }) => {
    C.bg(C.P); const r = C.wide ? min(H * 0.375, W * 0.255) : min(W * 0.37, H * 0.27), cx = C.wide ? W * 0.31 : W / 2, cy = C.wide ? H / 2 : r + 32 * u;
    for (const s of [-1, 1]) { branch(C, cx + s * 2 * u, cy + r * 1.02, { len: r * 2.95, a: s > 0 ? 0 : PI, curve: -s * 2.86, n: 25, from: 0.05, kind: 'olive', color: C.A, color2: mix(C.A, C.K, 0.6), seed: 5, leaf: 27 * u, berry: C.B, lw: 0.9 }); branch(C, cx + s * 6 * u, cy + r * 1.03, { len: r * 0.72, a: s > 0 ? 0.2 : PI - 0.2, curve: -s * 0.75, n: 6, kind: 'round', color: mix(C.A, C.P, 0.45), leaf: 22 * u, seed: 6, from: 0.2 }); }
    flower(C, cx - 13 * u, cy + r * 1.02, 13 * u, 'rose', { fill: C.B, stroke: mix(C.B, C.K, 0.5), lw: 0.7 }); flower(C, cx + 12 * u, cy + r * 1.04, 11 * u, 'rose', { fill: mix(C.B, C.P, 0.5), stroke: mix(C.B, C.K, 0.5), lw: 0.7 }); flower(C, cx, cy + r * 0.94, 8 * u, 'daisy', { fill: C.P, stroke: mix(C.A, C.K, 0.5), heart: C.B, lw: 0.5 });
    C.stack([K.host({ z: 10, w: 0.86 }), K.hero(40, { amp: true, gap: 8, lines: 2 })], box(cx - r * 0.72, cy - r * 0.64, r * 1.44, r * 1.22));
    const b = C.wide ? box(W * 0.62, 28 * u, W * 0.33, H - 56 * u) : box(W * 0.13, cy + r + 27 * u, W * 0.74, H - cy - r - 52 * u); C.stack([K.guest(), K.sub(14, { gap: 6 }), K.rest()], b);
  }),
  D('grand', 'Grand hotel', 'gilt', 'forum', 'dinner birthday wedding business', (C, K, { W, H, u }) => {
    C.bg(C.K); const g = C.B, m = 15 * u; for (const [d, s, lw] of [[0, 9, 1.8], [5, 9, 0.7], [13, 9, 0.7]]) C.line(stepC(m + d * u, m + d * u, W - 2 * (m + d * u), H - 2 * (m + d * u), s * u), g, lw);
    const fr = C.wide ? 70 * u : 82 * u, fy = m + 13 * u; fan(C, W / 2, fy, fr, 0, PI, g, { rays: 12, rings: [1, 0.86, 0.3], solid: true }); fan(C, W / 2, fy, fr * 1.12, 0, PI, g, { rays: 0, rings: [1], lw: 0.6 });
    const by = H - fy; fan(C, W / 2, by, 36 * u, PI, TAU, g, { rays: 8, rings: [1, 0.84, 0.3], solid: true }); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) C.line([['M', W / 2 + s * (48 + i * 0) * u, by - (4 + i * 4) * u], ['L', W / 2 + s * (112 - i * 18) * u, by - (4 + i * 4) * u]], g, 0.7);
    const p = 42 * u; C.stack([K.guest(), K.host(), K.hero(42, { up: true, gap: 14, color: g }), orn.gem(C, g), K.sub(14, { gap: 12 }), K.rest({ when: { rule: g } })], box(p, fy + fr * 1.12 + 10 * u, W - 2 * p, H - 2 * fy - fr * 1.12 - 58 * u));
  }),
  D('confetti', 'Paper confetti', 'picnic', 'fraunces', 'birthday kids graduation house', (C, K, { W, H, u }) => {
    C.bg(C.P); const cx = W / 2, cy = H * 0.52, rx = W * (C.wide ? 0.4 : 0.44), ry = H * (C.wide ? 0.42 : 0.4);
    confetti(C, box(-8, -8, W + 16, H + 16), C.tall ? 210 : 180, [C.A, C.B, C.K, mix(C.A, C.P, 0.5), C.I], { seed: 21, size: 5.4 * u, dens: (x, y) => { const d = (Math.abs((x - cx) / rx) ** 4 + Math.abs((y - cy) / ry) ** 4) ** 0.25; return d < 1.03 ? 0 : min(1, (d - 1) * 2.4 + 0.12) * (y < cy ? 1 : 0.62); } });
    const iw = W * (C.wide ? 0.62 : 0.72); C.stack([K.guest(), K.host(), K.hero(45, { gap: 10, color: C.tint(C.A) }), K.sub(14.5), K.rest()], box((W - iw) / 2, H * 0.155, iw, H * 0.73));
  }),
  D('bigtype', 'Full volume', 'tomato', 'spartan', 'birthday business graduation house', (C, K, { W, H, u }) => {
    C.bg(C.A); const m = 22 * u, ink = contrast(C.B, C.A) >= 3 ? C.B : C.ink(), words = K.c.lead.t.split(/\s+/).filter(Boolean), out = C.wide ? box(m, m, W * 0.56 - m, H - 2 * m) : box(m, m, W - 2 * m, H * 0.6 - m), up = !K.font.script, f = K.font.d;
    const M = ls => ls.map(t => C.lineOf(f, up ? t.toLocaleUpperCase() : t)); let best = null; // words set as full-width lines
    for (let k = 1; k <= min(5, words.length || 1); k++) { const ls = [], tot = words.join(' ').length; let cur = '', done = 0; words.forEach((w, i) => { const t = cur ? cur + ' ' + w : w; if (cur && ls.length < k - 1 && done + t.length > tot * (ls.length + 1) / k + 1.5) { ls.push(cur); done += cur.length; cur = w; } else cur = t; if (i === words.length - 1) ls.push(cur); }); const lm = M(ls), zs = lm.map(l => min(out.w / l.w, out.h * 0.5 / l.cap)), hh = zs.reduce((a, z, i) => a + z * lm[i].cap, 0) + (ls.length - 1) * 9 * u, sc = min(1, out.h / hh), fill = zs.reduce((a, z, i) => a + z * lm[i].cap * lm[i].w * z, 0) * sc * sc; if (!best || fill > best.fill) best = { fill, ls, zs: zs.map(z => z * sc * min(1.15, C.bigScale)), lm }; }
    let y = out.y; if (words.length) best.ls.forEach((t, i) => { const z = min(best.zs[i], out.w / best.lm[i].w); y += best.lm[i].cap * z; C.put(f, up ? t.toLocaleUpperCase() : t, z, out.x, y, { color: ink, role: K.c.lead.role }); y += 9 * u; });
    const b = C.wide ? box(W * 0.62, m, W * 0.38 - m, H - 2 * m) : box(m, y + 14 * u, W - 2 * m, H - m - y - 14 * u), acc = { color: C.ink() };
    if (C.wide) return void C.stack([K.guest(acc), K.host(acc), K.sub(15, { f: K.font.m, ...acc }), K.plain(acc)], b, { align: 'left', valign: 'bottom' });
    const s1 = C.stack([K.guest(acc), K.host(acc), K.sub(18, { f: K.font.m, ...acc })], box(b.x, b.y, b.w, b.h * 0.34), { align: 'left', valign: 'top' }), y2 = s1.b + (s1.h ? 14 * u : 0); C.line([['M', m, y2], ['L', W - m, y2]], C.ink(), 1); const half = (b.w - 16 * u) / 2, bb = box(m, y2 + 12 * u, half, H - m - y2 - 12 * u);
    const l = [K.date(14, { gap: 0, ...acc }), K.time(12, acc), K.where({ z: 13.5, ...acc })], r = [K.more({ gap: 0, ...acc }), K.reply(acc)]; if (!K.c.details && !K.c.rsvp && !K.c.contact && !K.qr) C.stack(l, { ...bb, w: b.w }, { align: 'left', valign: 'bottom' }); else { C.stack(l, bb, { align: 'left', valign: 'bottom' }); C.stack(r, { ...bb, x: m + half + 16 * u }, { align: 'left', valign: 'bottom' }); }
  }),
  D('phototop', 'Photo above', 'ink', 'bodoni', 'save wedding birthday graduation baby', (C, K, { W, H, u, assets }) => {
    C.bg(C.P); const ph = C.wide ? [W * 0.46, H] : [W, H * (C.tall ? 0.52 : 0.47)], w = ph[0], h = ph[1], B = BLEED; photoIn(C, assets, -B, -B, w + B + (C.wide ? 0 : B), h + B + (C.wide ? B : 0));
    const m = 30 * u, b = C.wide ? box(w + m * 0.8, m * 0.8, W - w - m * 1.6, H - m * 1.6) : box(m, h + 20 * u, W - 2 * m, H - h - 42 * u); C.stack([K.guest(), K.host(), K.hero(35, { gap: 9 }), K.sub(12.5, { gap: 9 }), orn.rule(C, C.tint(C.A, C.P, 3), 34, 1.2), K.plain({ gap: 11 })], b);
  }, { photo: true }),
  D('photofull', 'Full photo', 'ink', 'greatvibes', 'save wedding birthday graduation', (C, K, { W, H, u, assets }) => {
    const B = BLEED; C.bg('#20242b'); const key = `shade|${W}x${H}|${C.K}|${C.s.zoom}|${C.s.px}|${C.s.py}|${assets.photoId}`, im = assets.photo;
    if (im && !assets[key]) { const k = min(4.17, 2600 / (H + 2 * B)), c = canvasOf((W + 2 * B) * k, (H + 2 * B) * k), g = c.getContext('2d'), z = max(c.width / im.width, c.height / im.height) * C.s.zoom / 100; g.imageSmoothingQuality = 'high'; g.drawImage(im, -(im.width * z - c.width) * C.s.px / 100, -(im.height * z - c.height) * C.s.py / 100, im.width * z, im.height * z); const dark = mix(C.K, '#0c0e12', luminance(C.K) > 0.12 ? 0.8 : 0.45), gr = g.createLinearGradient(0, 0, 0, c.height), rg = [1, 3, 5].map(i => parseInt(dark.slice(i, i + 2), 16)).join(); [[0, 0.3], [0.22, 0.06], [0.36, 0.2], [0.56, 0.74], [1, 0.9]].forEach(([p, a]) => gr.addColorStop(p, `rgba(${rg},${a})`)); g.fillStyle = gr; g.fillRect(0, 0, c.width, c.height); assets[key] = c; }
    if (im) { C.used.photo = true; C.photoDpi = 72 / (max((W + 2 * B) / im.width, (H + 2 * B) / im.height) * C.s.zoom / 100); C.pic(key, -B, -B, W + 2 * B, H + 2 * B); }
    const m = 34 * u, dk = '#23272e', white = '#ffffff'; C.on(() => { C.inkOver = white; const o = { color: white }; if (K.c.host && !C.wide) C.stack([K.guest(o), K.host({ z: 11.5, ...o })], box(m, 26 * u, W - 2 * m, 40 * u), { valign: 'top' }); C.stack([C.wide && K.guest(o), C.wide && K.host(o), K.hero(48, { color: white, gap: 8 }), K.sub(14, o), K.trio({ color: white, accent: white, rule: white }), K.where(o), K.more(o), K.reply(o)], box(m, H * (C.wide ? 0.2 : C.tall ? 0.5 : 0.4), W - 2 * m, H * (C.wide ? 0.8 : C.tall ? 0.5 : 0.6) - m * 0.85), { valign: 'bottom' }); }, dk);
  }, { photo: true }),
  D('photoarch', 'Photo in an arch', 'blush', 'greatvibes', 'save wedding baby', (C, K, { W, H, u, assets }) => {
    C.bg(C.P); const aw = C.wide ? min(H * 0.6, W * 0.4) : W * 0.55, ah = C.wide ? min(H * 0.8, aw * 1.45) : H * (C.tall ? 0.42 : 0.44), x = C.wide ? W * 0.07 : (W - aw) / 2, y = C.wide ? (H - ah) / 2 : 30 * u;
    C.line(archC(x - 7 * u, y - 7 * u, aw + 14 * u, ah + 7 * u), C.A, 0.9); photoIn(C, assets, x, y, aw, ah, archC(x, y, aw, ah));
    for (const [s, l] of [[-1, 104], [1, 76]]) { const bx = s < 0 ? x - 5 * u : x + aw + 6 * u, by = y + ah + 5 * u; branch(C, bx, by, { len: l * 1.5 * u, a: -PI / 2 + s * 0.14, curve: s * 0.42, n: s < 0 ? 10 : 7, kind: s < 0 ? 'olive' : 'round', color: mix(C.A, C.P, s < 0 ? 0 : 0.4), leaf: 22 * u, seed: 4, stem: C.A }); branch(C, bx, by, { len: l * 0.8 * u, a: s < 0 ? -0.12 : PI + 0.12, curve: -s * 0.16, n: 8, kind: 'olive', color: mix(C.A, C.P, 0.45), leaf: 17 * u, seed: 8 }); flower(C, bx + s * -4 * u, by - 5 * u, (s < 0 ? 19 : 14) * u, 'rose', { fill: C.B, stroke: C.A, lw: 0.7 }); }
    const m = 28 * u, b = C.wide ? box(x + aw + 40 * u, m, W - x - aw - 62 * u, H - 2 * m) : box(m, y + ah + 24 * u, W - 2 * m, H - y - ah - 24 * u - m * 0.8); C.stack([K.guest(), K.host({ z: 11 }), K.hero(42, { gap: 8 }), K.sub(12.5, { gap: 8 }), K.plain({ gap: 11 })], b);
  }, { photo: true }),
  D('crest', 'Monogram crest', 'gilt', 'cinzel', 'wedding business save', (C, K, { W, H, u }) => {
    C.bg(C.P); const m = 16 * u, g = C.tint(C.A, C.P, 3); C.line(notchC(m, m, W - 2 * m, H - 2 * m, 20 * u), g, 1.6); C.line(notchC(m + 5 * u, m + 5 * u, W - 2 * m - 10 * u, H - 2 * m - 10 * u, 20 * u), g, 0.6);
    const r = 45 * u, cx = C.wide ? W * 0.24 : W / 2, cy = C.wide ? H / 2 : m + 28 * u + r, R = C.wide ? r * 1.35 : r; for (const s of [-1, 1]) branch(C, cx + s * 4 * u, cy + R, { len: R * 2.75, a: s > 0 ? 0 : PI, curve: -s * 2.65, n: 17, kind: 'olive', color: g, leaf: R * 0.34, seed: 2, lw: 0.8, wide: 0.27 });
    const nm = (C.s.initials || '').trim() || [...K.c[K.c.lead.role === 'names' ? 'lead' : 'sub'].t.split(/\s+(?:&|and|\+)\s+/i)].slice(0, 2).map(t => [...t.trim()].find(x => /\p{L}/u.test(x)) || '').join('') || [...K.c.lead.t].slice(0, 1).join(''), L = [...nm.toLocaleUpperCase()].slice(0, 3); const cf = n('cormorant-garamond-600'), cz = R * (L.length > 2 ? 0.6 : 0.84), cap = { align: 'center', color: C.I, role: 'initials' }; if (L.length === 2) { C.put(cf, L[0], cz, cx - R * 0.33, cy + R * 0.27, { ...cap, max: R * 0.56 }); C.put(cf, L[1], cz, cx + R * 0.33, cy + R * 0.27, { ...cap, max: R * 0.56 }); C.line([['M', cx, cy - R * 0.4], ['L', cx, cy + R * 0.42]], g, 0.7); } else C.put(cf, L.join(''), cz, cx, cy + R * 0.27, { ...cap, track: 0.04, max: R * 1.24 });
    const p = 40 * u, b = C.wide ? box(W * 0.44, p, W * 0.47, H - 2 * p) : box(p, cy + r + 18 * u, W - 2 * p, H - cy - r - 18 * u - p); C.stack([K.guest(), K.host(), K.hero(32, { amp: !C.wide, gap: 12, up: true }), K.sub(12.5), orn.gem(C, g), K.rest({ when: { gap: 12 } })], b);
  }),
  D('awning', 'Corner shop', 'tomato', 'dmserif', 'house birthday baby dinner', (C, K, { W, H, u }) => {
    C.bg(C.P); const n2 = C.wide ? 14 : 10, w = (W + 2 * BLEED) / n2, h = (C.wide ? 62 : 84) * u; for (let i = 0; i < n2; i++) { const x = -BLEED + i * w, c = i % 2 ? mix(C.B, C.P, 0.35) : C.A; C.fill([['M', x, -BLEED], ['L', x + w, -BLEED], ['L', x + w, h], ...arcC(x + w / 2, h, w / 2, 0, PI, false).slice(1), ['Z']], c); } C.rect(0, 0, W, 7 * u, C.K);
    const by = H - 26 * u; for (let i = 0; i < n2; i++) if (i % 2 === 0) C.rect(-BLEED + i * w, H - 12 * u, w, 12 * u + 9, C.A);
    const m = 34 * u; C.stack([K.guest(), K.host(), K.hero(47, { gap: 10, color: C.tint(C.A) }), K.sub(14.5), orn.dots(C, C.tint(C.A, C.P, 3)), K.plain()], box(m, h + w / 2 + 14 * u, W - 2 * m, by - h - w / 2 - 22 * u));
  }),
  D('night', 'Night sky', 'gilt', 'cormorant', 'wedding birthday dinner baby', (C, K, { W, H, u }) => {
    C.bg(C.K); const R = rng(44), g = C.B, mx = C.wide ? W * 0.9 : W * 0.79, my = (C.wide ? 42 : 56) * u; for (let i = 0; i < 90; i++) { const x = R() * W, y = R() * H * 0.86, s = (0.5 + R() * 0.9) * u; if (Math.hypot(x - mx, y - my) < 46 * u || (y > (C.wide ? 34 : 88) * u && x > W * 0.1 && x < W * 0.9)) continue; C.fill(circC(x, y, s), C.P, 0.35 + R() * 0.5); }
    C.fill(circC(mx, my, 44 * u), g, 0.09); C.fill(spin(moonC(mx, my, 27 * u), PI * 0.86, mx, my), g);
    const con = (x, y, k, pts, links) => { const P = pts.map(p => [x + p[0] * k, y + p[1] * k]); for (const [a, b] of links) C.line([['M', ...P[a]], ['L', ...P[b]]], g, 0.5, 0.65); P.forEach((p, i) => C.fill(sparkleC(p[0], p[1], (i % 3 ? 3.2 : 5.4) * u), g)); };
    con(W * 0.09, 26 * u, C.wide ? u * 0.8 : u, [[0, 22], [24, 6], [48, 16], [68, 2], [92, 20], [80, 42], [52, 40]], [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 2]]); if (!C.wide) con(W * 0.05, H * 0.52, u * 0.7, [[0, 0], [10, 34], [-2, 66]], [[0, 1], [1, 2]]);
    const hy = H - (C.wide ? 38 : 58) * u, bot = H + 20; hills(C, hy, 13 * u, mix(C.K, C.A, 0.3), 5, bot); hills(C, hy + 24 * u, 9 * u, mix(C.K, C.A, 0.14), 9, bot); const tr = rng(6); for (let i = 0; i < 20; i++) { const x = W * (tr() < 0.5 ? tr() * 0.34 : 0.66 + tr() * 0.36), h = (13 + tr() * 18) * u, y = H + 4 - tr() * 8 * u; C.fill(polyC([[x, y - h], [x + h * 0.23, y], [x - h * 0.23, y]]), mix(C.K, '#000000', 0.35)); }
    const m = 38 * u; C.stack([K.guest({ color: g }), K.host(), K.hero(44, { amp: !C.wide, gap: 12, color: C.P }), K.sub(14), K.rest({ when: { accent: g, rule: g }, reply: {} })], box(m, (C.wide ? 46 : 104) * u, W - 2 * m, hy - (C.wide ? 54 : 118) * u));
  }),
  D('balloons', 'Balloon bunch', 'picnic', 'fredoka', 'kids birthday baby graduation', (C, K, { W, H, u }) => {
    C.bg(mix(C.K, C.P, 0.86)); const cx = C.wide ? W * 0.2 : W * 0.5, top = C.wide ? 82 * u : 62 * u, tie = C.wide ? H * 0.94 : 232 * u, k = C.wide ? 1.02 : 1;
    const L = [[-2.5, 0.35, 30, C.B, 1], [2.45, 0.3, 31, C.A, 1], [-1.45, -0.55, 34, C.K, 1], [1.4, -0.5, 33, mix(C.A, C.P, 0.45), 1], [-0.62, 0.95, 32, mix(C.K, C.P, 0.4), 1], [0.78, 0.9, 32, C.B, 1], [0, -0.15, 40, C.A, 1]], Q = L.map(([x, y, r, c]) => [cx + x * 34 * u * k * (C.wide ? 0.62 : 1), top + (y + 0.35) * 42 * u * (C.wide ? 1.25 : 1), r * u * k * (C.wide ? 0.95 : 1), c]);
    for (const [x, y, r] of Q) C.line([['M', x, y + r * 1.24], ['C', x + (cx - x) * 0.25, y + (tie - y) * 0.6, cx + (x - cx) * 0.12, tie - 26 * u, cx, tie]], C.I, 0.8, 0.7); Q.forEach(([x, y, r, c]) => balloon(C, x, y, r, c, { shine: '#ffffff' })); C.fill(polyC([[cx, tie - 2 * u], [cx + 9 * u, tie - 8 * u], [cx + 9 * u, tie + 4 * u]]), C.A); C.fill(polyC([[cx, tie - 2 * u], [cx - 9 * u, tie - 8 * u], [cx - 9 * u, tie + 4 * u]]), C.A);
    if (!C.wide) { const cl = (x, y, s) => { C.fill(circC(x, y, 14 * s), '#ffffff'); C.fill(circC(x + 15 * s, y - 6 * s, 18 * s), '#ffffff'); C.fill(circC(x + 34 * s, y, 14 * s), '#ffffff'); C.fill(roundC(x - 14 * s, y, 62 * s, 14 * s, 7 * s), '#ffffff'); }; cl(16 * u, 178 * u, u * 0.8); cl(W - 58 * u, 160 * u, u * 0.72); }
    const m = 28 * u, b = C.wide ? box(W * 0.42, m, W * 0.58 - m, H - 2 * m) : box(m, tie + 12 * u, W - 2 * m, H - tie - 12 * u - m); C.stack([K.guest(), K.host({ z: 13, f: K.font.m, color: C.tint(C.K) }), K.hero(44, { gap: 6, color: C.tint(C.A, C.bgc, 3) }), K.sub(14, { gap: 8 }), K.trio({ gap: 14 }), K.where({ gap: 12 }), K.more({ gap: 9 }), K.reply({ gap: 10 })], b);
  }),
  D('garden', 'Garden party', 'lagoon', 'parisienne', 'birthday graduation dinner house kids', (C, K, { W, H, u }) => {
    C.bg(C.P); const e = 14, cols = [C.A, C.B, C.K, mix(C.A, C.P, 0.45)], a = C.wide ? 0.72 : 1; bunting(C, -e, 12 * u, W * 0.5, 24 * u, 30 * u * a, 5, cols, C.I, { size: 34 * u * a, deco: C.P }); bunting(C, W * 0.5, 24 * u, W + e, 8 * u, 32 * u * a, 5, [cols[1], cols[2], cols[3], cols[0]], C.I, { size: 34 * u * a, deco: C.P }); lights(C, -e, 74 * u * a + 6, W + e, 66 * u * a + 6, 32 * u * a, C.wide ? 15 : 11, C.I, mix(C.B, '#ffd76a', 0.6));
    const gy = H - 26 * u, R = rng(9); for (let i = 0; i < 46; i++) { const x = -8 + (W + 16) * i / 45, h = (16 + R() * 26) * u, s = (R() - 0.5) * 16 * u; C.fill([['M', x - 3 * u, H + 10], ['Q', x - u, H - h * 0.4, x + s, H - h], ['Q', x + 2.5 * u, H - h * 0.4, x + 4 * u, H + 10], ['Z']], [C.A, C.K, mix(C.A, C.P, 0.35)][i % 3]); if (i % 7 === 3) flower(C, x + s, H - h - 3 * u, 8 * u, 'daisy', { fill: i % 2 ? C.B : '#ffffff', stroke: i % 2 ? null : C.A, heart: i % 2 ? C.K : C.B, lw: 0.5, n: 9 }); }
    const m = 34 * u, t = (C.wide ? 78 : 118) * u; C.stack([K.guest(), K.host(), K.hero(45, { gap: 8, color: C.tint(C.A) }), K.sub(13.5), K.rest()], box(m, t, W - 2 * m, gy - t - 22 * u));
  }),
  D('citrus', 'Citrus', 'citron', 'gilda', 'dinner birthday house wedding baby', (C, K, { W, H, u }) => {
    C.bg(C.P); const o = { rind: C.A, pith: mix(C.A, '#ffffff', 0.86), flesh: mix(C.A, '#ffffff', 0.18) }, l = { rind: C.B, pith: mix(C.B, '#ffffff', 0.86), flesh: mix(C.B, '#ffffff', 0.28) }, g = C.K, g2 = mix(C.K, C.P, 0.35), B = (x, y, a, len, c, s) => branch(C, x, y, { len: len * u, a, curve: 0.35 * s, n: 6, kind: 'olive', color: g, color2: g2, leaf: 34 * u, wide: 0.32, seed: 3 });
    B(W * 0.72, 30 * u, PI - 0.05, 118, g, -1); B(W - 20 * u, 74 * u, PI / 2 - 0.12, 92, g, 1); citrus(C, W - 16 * u, 22 * u, 66 * u, { ...o, a: 0.2 }); citrus(C, W * 0.6, 4 * u, 34 * u, { ...l, a: 0.5, seed: 4 });
    B(W * 0.26, H - 20 * u, 0.02, 112, g, -1); B(18 * u, H - 72 * u, -PI / 2 - 0.12, 88, g, 1); citrus(C, 14 * u, H - 18 * u, 62 * u, { ...l, a: 0.1, seed: 7 }); citrus(C, W * 0.36, H - 2 * u, 30 * u, { ...o, a: 0.8, seed: 5 });
    const m = (C.wide ? 78 : 44) * u, t = (C.wide ? 44 : 88) * u; C.stack([K.guest(), K.host(), K.hero(40, { gap: 12, color: C.tint(C.K) }), K.sub(13.5), orn.swash(C, C.tint(C.A, C.P, 2)), K.plain()], box(m, t, W - 2 * m, H - 2 * t));
  }),
  D('ticket', 'Admit you', 'plum', 'anton', 'birthday dinner business kids', (C, K, { W, H, u }) => {
    C.bg(C.K); const m = 20 * u, stub = C.wide ? W * 0.27 : H * 0.24, x = m, y = m, w = W - 2 * m, h = H - 2 * m, r = 11 * u, cut = C.wide ? x + w - stub : y + h - stub, P = C.P;
    const hole = (cx, cy) => C.fill(circC(cx, cy, r), C.K); C.fill(roundC(x, y, w, h, 9 * u), P); C.fill(C.wide ? roundC(cut, y, stub, h, 9 * u) : roundC(x, cut, w, stub, 9 * u), C.B); C.fill(C.wide ? rectC(cut, y, 12 * u, h) : rectC(x, cut, w, 12 * u), C.B);
    if (C.wide) { hole(cut, y); hole(cut, y + h); C.line([['M', cut, y + 18 * u], ['L', cut, y + h - 18 * u]], C.K, 1.6, 1, [1, 6]); } else { hole(x, cut); hole(x + w, cut); C.line([['M', x + 18 * u, cut], ['L', x + w - 18 * u, cut]], C.K, 1.6, 1, [1, 6]); }
    const q = 9 * u, mw = C.wide ? w - stub : w, mh = C.wide ? h : h - stub; C.on(() => { C.line(notchC(x + q, y + q, mw - 2 * q, mh - 2 * q, 10 * u), C.tint(C.A, P, 3), 1.1); C.stack([K.guest(), K.host(), K.hero(48, { gap: 12, color: C.tint(C.A), up: true, lh: 1.12 }), K.sub(14, { gap: 12 }), K.where(), K.more(), !C.wide && K.reply()], box(x + 28 * u, y + 24 * u, mw - 56 * u, mh - 48 * u)); }, P);
    C.on(() => { const p = K.c.parts, b = C.wide ? box(cut + 16 * u, y + 20 * u, stub - 28 * u, h - 40 * u) : box(x + 26 * u, cut + 14 * u, w - 52 * u, stub - 28 * u), o = { color: C.ink() }; if (p) C.stack([K.strong('date', p.wd, 11, o), { role: 'date', t: `${p.mon} ${p.day}`, f: K.font.d, z: 34 * K.font.k, big: true, lines: 1, gap: 8, color: C.ink() }, K.time(11, { gap: 8, ...o }), C.wide && K.reply(o)], b); else C.stack([K.date(15, o), K.time(11, o), C.wide && K.reply(o)], b); }, C.B);
  }),
  D('modern', 'Program', 'cobalt', 'redhat', 'business graduation house', (C, K, { W, H, u }) => {
    C.bg(C.P); const s = C.wide ? H / 5 : W / 6, cells = C.wide ? [[0, 0], [0, 1], [0, 2], [0, 3], [0, 4], [1, 0], [1, 1], [1, 2], [1, 3], [1, 4]] : [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0], [5, 0], [0, 1], [1, 1], [2, 1], [3, 1], [4, 1], [5, 1]], ox = C.wide ? W - 2 * s : 0, sh = [2, 0, 4, 1, 3, 5, 1, 4, 2, 5, 0, 3], pal = [[C.A, C.B], [C.B, C.K], [C.K, C.P], [mix(C.A, C.P, 0.75), C.A], [C.A, C.P], [C.B, C.A]];
    cells.forEach(([cx, cy], i) => { if (cy && !C.wide && W / H > 0.9) return; const x = ox + cx * s, y = cy * s, k = sh[i], [b, f] = pal[(i * 5 + 1) % 6]; C.rect(x, y, s, s, b); if (k === 0) C.fill(circC(x + s / 2, y + s / 2, s * 0.32), f); else if (k === 1) C.fill([['M', x, y + s], ...arcC(x, y + s, s, -PI / 2, 0, false).slice(0), ['Z']], f); else if (k === 2) C.fill(polyC([[x, y + s], [x + s, y + s], [x + s, y]]), f); else if (k === 3) for (let j = 0; j < 4; j++) C.fill(rectC(x + s * (0.06 + j * 0.25), y, s * 0.125, s), f); else if (k === 4) { C.fill([['M', x, y], ...arcC(x + s / 2, y, s / 2, PI, 0, false).slice(1), ['Z']], f); C.fill([['M', x, y + s / 2], ...arcC(x + s / 2, y + s / 2, s / 2, PI, 0, false).slice(1), ['Z']], f); } else C.fill([...circC(x + s / 2, y + s / 2, s * 0.36), ...reverse(circC(x + s / 2, y + s / 2, s * 0.17))], f); });
    const m = 28 * u, t = C.wide ? m : (W / H > 0.9 ? 1 : 2) * s + 22 * u, w = C.wide ? W - 2 * s - 2 * m : W - 2 * m, c = K.c, foot = [K.date(12.5, { gap: 0, color: C.tint(C.A) }), K.time(11)], hasR = c.venue || c.address, half = (w - 16 * u) / 2;
    const r = C.stack([K.guest(), K.host({ f: K.font.m, color: C.tint(C.A) }), K.hero(50, { gap: 12, lh: 1.02 }), K.sub(15, { gap: 12 })], box(m, t, w, (H - t - m) * 0.47), { align: 'left', valign: 'top' }), y = max(r.b + 14 * u, t + (H - t - m) * (C.wide ? 0.4 : C.tall ? 0.6 : 0.46)); C.line([['M', m, y], ['L', m + w, y]], C.I, 1.2); const y1 = y + 14 * u, hh = (H - m - y1) * (c.details || c.rsvp || c.contact || K.qr ? 0.4 : 1);
    const a = C.stack(foot, box(m, y1, hasR ? half : w, hh), { align: 'left', valign: 'top' }), b = C.stack([K.where({ gap: 0 })], box(m + (c.date || c.time ? half + 16 * u : 0), y1, c.date || c.time ? half : w, hh), { align: 'left', valign: 'top' }), y2 = max(a.b, b.b, y1) + 12 * u; if (c.details || c.rsvp || c.contact || K.qr) { C.line([['M', m, y2], ['L', m + w, y2]], C.I, 0.6); C.stack([K.more({ gap: 0 }), K.reply({ gap: 9 })], box(m, y2 + 12 * u, w, H - m - y2 - 12 * u), { align: 'left', valign: 'top' }); }
  }),
  D('door', 'New front door', 'clay', 'dmserif', 'house dinner', (C, K, { W, H, u }) => {
    C.bg(mix(C.B, C.P, 0.72)); const k = (C.wide ? min(H / 285, W * 0.43 / 172) : H * (C.tall ? 0.4 : 0.43) / 200), cx = C.wide ? W * 0.215 : W / 2, by = H - (C.wide ? 14 : 16) * u, X = v => cx + v * k, Y = v => by - v * k, wall = mix(C.B, C.P, 0.4), R = (x, y, w, h, c) => C.fill(rectC(X(x), Y(y + h), w * k, h * k), c), brick = mix(C.B, C.P, 0.18);
    if (C.wide) C.rect(0, 0, cx * 2, H, wall); else C.rect(0, Y(214), W, H - Y(214), wall); const rr = rng(3); for (let i = 0; i < 26; i++) { const x = (rr() - 0.5) * (C.wide ? 2 * cx / k - 22 : 330), y = 14 + rr() * (C.wide ? H / k - 40 : 190); if (Math.abs(x + 7) < 62 && y < 196) continue; R(x - 7, y, 15, 5, brick); }
    if (!C.wide) scallop(C, -BLEED, W + BLEED, Y(214), 18, 7 * u, wall, true); R(-46, 0, 92, 190, C.P); R(-40, 0, 80, 184, C.K); C.fill([['M', X(-33), Y(150)], ...arcC(X(0), Y(150), 33 * k, PI, TAU, false).slice(0), ['Z']], mix('#ffe2a0', C.P, 0.3)); for (const a of [0.25, 0.5, 0.75]) C.line([['M', X(0), Y(150)], ['L', X(0) + cos(PI + a * PI) * 33 * k, Y(150) + sin(PI + a * PI) * 33 * k]], C.K, 1.8 * k); R(-30, 143, 60, 4, mix(C.K, '#ffffff', 0.18));
    const pan = mix(C.K, '#000000', 0.2); for (const [x, y, w, h] of [[-30, 82, 26, 54], [4, 82, 26, 54], [-30, 16, 26, 52], [4, 16, 26, 52]]) { C.fill(rectC(X(x), Y(y + h), w * k, h * k), pan); C.line(rectC(X(x), Y(y + h), w * k, h * k), mix(C.K, '#ffffff', 0.16), 0.8 * k); } C.fill(circC(X(33), Y(76), 2.6 * k), C.B); C.line(circC(X(33), Y(76), 2.6 * k), C.P, 0.6 * k);
    const wr = 19 * k; for (const s of [-1, 1]) branch(C, X(0), Y(108) + wr, { len: wr * 3, a: s > 0 ? 0 : PI, curve: -s * 3, n: 12, kind: 'olive', color: mix(C.B, '#4d7a55', 0.5), color2: C.P, leaf: 11 * k, seed: 4, lw: 1.4 * k, berry: C.A }); C.fill(polyC([[X(0), Y(89)], [X(8), Y(94)], [X(8), Y(83)]]), C.A); C.fill(polyC([[X(0), Y(89)], [X(-8), Y(94)], [X(-8), Y(83)]]), C.A); C.fill(circC(X(0), Y(89), 2.4 * k), C.A);
    R(-58, -5, 116, 6, mix(C.I, C.P, 0.25)); R(-68, -12, 136, 8, mix(C.I, C.P, 0.4)); if (!C.wide || true) for (const s of [-1, 1]) { const px = s * 62; C.fill(polyC([[X(px - 12), Y(24)], [X(px + 12), Y(24)], [X(px + 9), Y(0)], [X(px - 9), Y(0)]]), C.A); R(px - 13.5, 22, 27, 5, mix(C.A, '#000000', 0.15)); for (let i = 0; i < 5; i++) branch(C, X(px), Y(26), { len: (46 - Math.abs(i - 2) * 7) * k, a: -PI / 2 + (i - 2) * 0.36, curve: (i - 2) * 0.14, n: 6, kind: i % 2 ? 'round' : 'olive', color: i % 2 ? mix(C.K, C.P, 0.25) : C.K, leaf: 13 * k, seed: i + 1, lw: 0.9 * k }); }
    const m = 30 * u, b = C.wide ? box(cx * 2 + m * 0.8, m, W - cx * 2 - m * 1.7, H - 2 * m) : box(m, m * 0.8, W - 2 * m, Y(214) - m * 0.8 - 18 * u); C.stack([K.guest(), K.host(), K.hero(42, { gap: 8, color: C.tint(C.A) }), K.sub(14, { gap: 8 }), K.plain({ gap: 10 })], b);
  }),
  D('grad', 'Class year', 'cobalt', 'bodoni', 'graduation', (C, K, { W, H, u }) => {
    C.bg(C.K); const y4 = K.c.year || String(new Date().getFullYear()), big = C.wide ? H * 0.5 : W * 0.54, f = n('bodoni-moda-700'), two = [y4.slice(0, 2), y4.slice(2)], hue = mix(C.K, C.A, contrast(C.A, C.K) < 1.25 ? 0 : 0.55), tone = contrast(hue, C.K) < 1.12 ? mix(C.K, '#ffffff', 0.1) : hue, x = C.wide ? W * 0.22 : W / 2; if (!C.wide) C.put(f, y4, big, x, W * 0.43, { align: 'center', color: tone, art: true, max: W * 0.98 }); else C.put(f, two[0], big, x, H * 0.46, { align: 'center', color: tone, art: true, max: C.wide ? W * 0.4 : W * 0.92 }); if (C.wide) C.put(f, two[1], big, x, H * 0.88, { align: 'center', color: tone, art: true, max: C.wide ? W * 0.4 : W * 0.92 });
    const cy = C.wide ? H * 0.45 : W * 0.255; gradCap(C, x, cy, (C.wide ? 158 : 168) * u, mix(C.K, '#05070f', 0.72), C.B, mix(C.K, '#ffffff', 0.28)); confetti(C, box(0, 0, C.wide ? W * 0.44 : W, C.wide ? H : W * 0.47), 30, [C.B, C.P, mix(C.A, C.P, 0.4)], { seed: 5, size: 4.4 * u, dens: (px, py) => (Math.hypot((px - x) / (96 * u), (py - cy - 14 * u) / (66 * u)) < 1 ? 0 : 0.8) });
    const m = 30 * u, t = W * 0.5 + 6 * u, b = C.wide ? box(W * 0.47, m, W * 0.53 - m, H - 2 * m) : box(m, t, W - 2 * m, H - t - m * 0.9); C.stack([K.guest({ color: C.B }), K.host(), K.hero(41, { gap: 8, color: C.P }), K.sub(15, { gap: 8, color: C.tint(C.B) }), K.rest({ when: { accent: C.tint(C.B), rule: C.tint(C.B, C.K, 3) }, reply: {} })], b);
  }),
  D('gingham', 'Picnic cloth', 'sky', 'fraunces', 'baby kids birthday house', (C, K, { W, H, u }) => {
    C.bg('#ffffff'); const N = C.wide ? 15 : 11, s = (W + 2 * BLEED) / N, rows = Math.ceil((H + 2 * BLEED) / s); for (let i = 0; i < N; i += 2) C.fill(rectC(-BLEED + i * s, -BLEED, s, H + 2 * BLEED), C.A, 0.36); for (let j = 0; j < rows; j += 2) C.fill(rectC(-BLEED, -BLEED + j * s, W + 2 * BLEED, min(s, H + 2 * BLEED - j * s)), C.A, 0.36);
    const m = 30 * u, w = W - 2 * m, h = H - 2 * m, nx = Math.round(w / (17 * u)), ny = Math.round(h / (17 * u)), sx = w / nx, sy = h / ny; C.bgc = C.P; const edge = []; for (let i = 0; i < nx; i++) { edge.push(circC(m + (i + 0.5) * sx, m, sx / 2 * 1.02), circC(m + (i + 0.5) * sx, m + h, sx / 2 * 1.02)); } for (let j = 0; j < ny; j++) edge.push(circC(m, m + (j + 0.5) * sy, sy / 2 * 1.02), circC(m + w, m + (j + 0.5) * sy, sy / 2 * 1.02)); C.fill(edge.flat(), C.P); C.fill(rectC(m, m, w, h), C.P); for (const [px, py, a, d] of [[1, 0, 0, 0], [0, 1, 0, 0]]) void px; C.line(roundC(m + 7 * u, m + 7 * u, w - 14 * u, h - 14 * u, 8 * u), C.A, 0.8, 1, [0.1, 3.4]);
    const bw = 24 * u, bx = W / 2, by = m + (C.wide ? 3 : 25) * u, c = C.B, d = mix(C.B, C.K, 0.35); if (true) { for (const q of [-1, 1]) { C.fill([['M', bx, by], ['C', bx + q * bw * 0.5, by - bw * 0.7, bx + q * bw * 1.35, by - bw * 0.72, bx + q * bw * 1.3, by], ['C', bx + q * bw * 1.35, by + bw * 0.6, bx + q * bw * 0.5, by + bw * 0.45, bx, by], ['Z']], c); C.fill([['M', bx, by], ['L', bx + q * bw * 0.95, by + bw * 1.15], ['L', bx + q * bw * 0.62, by + bw * 1.06], ['L', bx + q * bw * 0.46, by + bw * 1.36], ['Z']], c); C.line([['M', bx + q * 3 * u, by], ['Q', bx + q * bw * 0.6, by - 4 * u, bx + q * bw * 0.95, by + 1 * u]], d, 0.8); } C.fill(roundC(bx - 5.5 * u, by - 6 * u, 11 * u, 12 * u, 4 * u), d); }
    const p = m + 26 * u, t = by + bw * (C.wide ? 1.4 : 1.5); C.stack([K.guest(), K.host(), K.hero(39, { gap: 8, color: C.tint(C.A, C.P, 3) }), K.sub(14.5, { gap: 9 }), K.rest({ when: { gap: 13 } })], box(p, t, W - 2 * p, H - t - p + 6 * u));
  }),
  D('engraved', 'Engraved', 'ink', 'allura', 'wedding business dinner save', (C, K, { W, H, u }) => {
    C.bg(C.P); const m = 20 * u, c = C.tint(C.A, C.P, 3); C.line(rectC(m, m, W - 2 * m, H - 2 * m), c, 2); C.line(rectC(m + 4.5 * u, m + 4.5 * u, W - 2 * m - 9 * u, H - 2 * m - 9 * u), c, 0.5);
    const p = 48 * u; C.stack([K.guest(), K.host({ z: 11 }), K.hero(44, { amp: !C.wide, gap: 18 }), K.sub(12.5, { gap: 18 }), orn.swash(C, c), K.plain({ gap: 14 })], box(p, p * 0.9, W - 2 * p, H - 1.8 * p));
  }),
  D('evergreen', 'Evergreen', 'pine', 'cormorant', 'dinner business birthday', (C, K, { W, H, u }) => {
    C.bg(C.P); const g = C.K, g2 = mix(C.K, C.P, 0.3), F = (x, y, a, len, cv, s, c = g) => branch(C, x, y, { len: len * u, a, curve: cv, kind: 'fir', color: c, color2: g2, leaf: 25 * u, seed: s, lw: 1.35 * u, stem: mix(g, '#5a3d24', 0.55) }), sc = C.wide ? W / 360 / u : 1;
    const top = -6 * u; for (let i = 0; i < 9; i++) { const x = W * (i / 8), d = 0.14 * (i % 2 ? 1 : -1); F(x, top, PI / 2 + (0.5 - i / 8) * 0.9 + d, (54 + (i % 3) * 12 + Math.abs(i - 4) * 9) * min(1.2, sc), 0.3 * (i < 4 ? -1 : 1), i + 2, i % 2 ? g : mix(g, '#000000', 0.18)); } F(W * 0.5, 6 * u, PI - 0.1, 160 * sc, 0.16, 31); F(W * 0.5, 6 * u, 0.1, 160 * sc, -0.16, 32);
    const ball = (x, l, r, c, band) => { const y = l * u; C.line([['M', x, -9], ['L', x, y - r * u]], C.B, 0.8); C.fill(rectC(x - 3 * u, y - (r + 4) * u, 6 * u, 5 * u), C.B); C.fill(circC(x, y, r * u), c); if (band) { C.fill([...arcC(x, y, r * u, -0.24, 0.24), ...arcC(x, y, r * u, PI - 0.24, PI + 0.24, false), ['Z']], C.B); } C.line(arcC(x, y, r * 0.68 * u, PI * 1.08, PI * 1.42), '#ffffff', 1.6 * u, 0.6); };
    const w1 = C.wide; ball(W * 0.13, w1 ? 78 : 96, 13, C.A, 1); ball(W * 0.29, w1 ? 62 : 72, 9, C.B); ball(W * 0.76, w1 ? 66 : 78, 10, C.A); ball(W * 0.89, w1 ? 88 : 108, 14, C.K, 1); for (const [x, y] of [[0.4, 24], [0.43, 31], [0.385, 33], [0.6, 22], [0.63, 30], [0.2, 26], [0.225, 33]]) { C.fill(circC(W * x, y * u, 4.4 * u), C.A); C.fill(circC(W * x - 1.3 * u, y * u - 1.4 * u, 1.1 * u), '#ffffff', 0.7); }
    const m = 36 * u, t = (w1 ? 88 : 112) * u; C.stack([K.guest(), K.host(), K.hero(43, { gap: 9, color: C.tint(C.A) }), K.sub(14.5, { gap: 9 }), K.rest()], box(w1 ? W * 0.2 : m, t, w1 ? W * 0.6 : W - 2 * m, H - t - 28 * u));
  }),
  D('rainbow', 'Soft rainbow', 'sky', 'lilita', 'baby kids birthday', (C, K, { W, H, u }) => {
    C.bg(C.P); const cx = C.wide ? W * 0.23 : W / 2, r = C.wide ? W * 0.185 : W * 0.31, cy = C.wide ? H * 0.6 : r + 34 * u, cols = [C.A, C.B, mix(C.K, C.P, 0.45), mix(C.A, C.P, 0.55), mix(C.B, C.P, 0.55)], bw = r * 0.135; cols.forEach((c, i) => C.fill([...arcC(cx, cy, r - i * bw * 1.12, PI, TAU), ['L', cx + r - i * bw * 1.12 - bw, cy], ...arcC(cx, cy, r - i * bw * 1.12 - bw, TAU, PI, false).slice(1), ['Z']], c));
    const cloud = (x, y, s, c) => { C.fill([...circC(x - 17 * s, y - 3 * s, 12 * s), ...circC(x, y - 9 * s, 17 * s), ...circC(x + 18 * s, y - 3 * s, 13 * s), ...roundC(x - 29 * s, y - 6 * s, 60 * s, 16 * s, 8 * s)], c); }, cc = mix(C.A, C.P, 0.84); for (const s of [-1, 1]) cloud(cx + s * (r - bw * 2.6), cy + 5 * u, r / 95, cc); const st = [[-1.18, -0.72, 6], [-0.92, -1.02, 4], [1.15, -0.8, 5], [1.24, -0.3, 4], [-1.26, -0.24, 4]]; for (const [x, y, z] of st) C.fill(starC(cx + x * r, cy + y * r, z * u * 1.1), x < 0 ? C.B : C.A);
    const m = 30 * u, b = C.wide ? box(W * 0.47, m, W * 0.53 - m, H - 2 * m) : box(m, cy + 34 * u, W - 2 * m, H - cy - 34 * u - m); C.stack([K.guest(), K.host({ z: 13 }), K.hero(44, { gap: 7, color: C.tint(C.K, C.P, 3) }), K.sub(14, { gap: 9 }), K.rest()], b);
  }),
];
export const designOf = id => DESIGNS.find(d => d.id === id) || DESIGNS[0];

// ---------------------------------------------------------------- build one side
export function unitOf(W, H) { return min(W, H * 0.8, H / 1.12) / 360 * (W / H > 1.15 ? 1.06 : 1); }
function ctx(size, s, colors, font) {
  const { w: W, h: H } = size, u = unitOf(W, H), C = context({ W, H, u, colors, big: s.bigSize / 100, small: s.textSize / 100, space: s.spacing / 100, minPt: size.screen ? 8.5 : 7 }); C.s = s; C.bigScale = s.bigSize / 100;
  C.lineOf = (f, t) => ({ w: C.widthOf(f, t), cap: C.capHeight(f) }); return C;
}
export function buildFront(id, size, s, c, assets, qr, measure) {
  const d = designOf(id), t = themeOf(s.theme || d.theme), col = s.custom || t, font = FONTS.find(f => f.id === (s.font || d.font)) || FONTS[0], C = ctx(size, s, { P: col.P, I: col.I, A: col.A, B: col.B, K: col.K }, font); C.widthOf = measure.width; C.capHeight = measure.cap;
  const q = s.qrSide === 'back' && s.back === 'details' ? '' : qr, K = parts(C, c, font, q); K.qr = q; d.draw(C, K, { W: C.W, H: C.H, u: C.u, assets }); return C;
}

// ---------------------------------------------------------------- back side
export const PATTERNS = { arch: 'sprig', stems: 'sprig', wreath: 'sprig', grand: 'shell', confetti: 'confetti', bigtype: 'stripe', phototop: 'line', photofull: 'line', photoarch: 'sprig', crest: 'diamond', awning: 'stripe', night: 'stars', balloons: 'dots', garden: 'flowers', citrus: 'citrus', ticket: 'check', modern: 'geo', door: 'sprig', grad: 'confetti', gingham: 'gingham', engraved: 'diamond', evergreen: 'fir', rainbow: 'arcs' };
export function pattern(C, kind, W, H, u) {
  const x0 = -BLEED, y0 = -BLEED, w = W + 2 * BLEED, h = H + 2 * BLEED, soft = mix(C.A, C.P, 0.45), grid = (sx, sy, fn, off = true) => { const nx = Math.round(w / sx), ny = Math.round(h / sy), ax = w / nx, ay = h / ny; for (let j = -1; j <= ny; j++) for (let i = -1; i <= nx; i++) fn(x0 + (i + 0.5 + (off && j % 2 ? 0.5 : 0)) * ax, y0 + (j + 0.5) * ay, i, j, ax, ay); };
  const dark = ['shell', 'stars', 'stripe', 'fir'].includes(kind); C.bg(kind === 'stripe' ? C.A : dark ? C.K : kind === 'line' ? C.K : C.P);
  if (kind === 'sprig') grid(50 * u, 54 * u, (x, y, i, j) => { const q = j % 2 ? 1 : -1, a = -PI / 2 + q * 0.62, L = 46 * u; branch(C, x - cos(a) * L / 2, y - sin(a) * L / 2, { len: L, a, curve: -q * 0.5, n: 6, kind: 'olive', color: j % 2 ? C.A : soft, leaf: 15 * u, seed: 3, lw: 0.9, berry: j % 2 ? C.B : null }); });
  else if (kind === 'shell') grid(46 * u, 23 * u, (x, y, i, j, ax) => { C.fill(circC(x, y + 23 * u, ax / 2), C.K); for (const k of [1, 0.78, 0.56, 0.34]) C.line(arcC(x, y + 23 * u, ax / 2 * k, PI, TAU), C.B, 0.9); });
  else if (kind === 'confetti') confetti(C, box(x0, y0, w, h), 260, [C.A, C.B, C.K, soft, C.I], { seed: 3, size: 6 * u });
  else if (kind === 'stripe') { const m = Math.round(w / (28 * u)) | 1, a = w / m; for (let i = 1; i < m; i += 2) C.fill(rectC(x0 + i * a, y0, a, h), contrast(C.B, C.A) > 1.25 ? C.B : C.P); }
  else if (kind === 'line') { const m = 20 * u; C.line(rectC(m, m, W - 2 * m, H - 2 * m), contrast(C.B, C.K) > 2 ? C.B : C.P, 0.8); }
  else if (kind === 'diamond') grid(30 * u, 30 * u, (x, y, i, j, ax, ay) => { C.line(polyC([[x, y - ay], [x + ax / 2, y], [x, y + ay], [x - ax / 2, y]]), soft, 0.7); C.fill(polyC([[x, y - 3 * u], [x + 3 * u, y], [x, y + 3 * u], [x - 3 * u, y]]), C.A); });
  else if (kind === 'stars') { const R = rng(8); grid(34 * u, 34 * u, (x, y, i, j) => { const k = R(); if (k < 0.55) C.fill(sparkleC(x + (R() - 0.5) * 12 * u, y + (R() - 0.5) * 12 * u, (4 + R() * 6) * u), C.B); else C.fill(circC(x + (R() - 0.5) * 14 * u, y + (R() - 0.5) * 14 * u, (0.8 + R()) * u), C.P, 0.8); }); }
  else if (kind === 'dots') grid(32 * u, 28 * u, (x, y, i, j) => C.fill(circC(x, y, 6.5 * u), [C.A, C.B, C.K, soft][((i * 3 + j * 2) % 4 + 4) % 4]));
  else if (kind === 'flowers') grid(44 * u, 40 * u, (x, y, i, j) => ((i + j) % 2 ? flower(C, x, y, 14 * u, 'daisy', { fill: (i + j * 2) % 3 ? C.B : C.A, heart: C.K, n: 9 }) : [-0.6, 0.6].forEach(a => C.fill(leafC(x, y + 9 * u, 20 * u, -PI / 2 + a, 5 * u), soft))));
  else if (kind === 'citrus') grid(66 * u, 60 * u, (x, y, i, j) => { const c = (i + j) % 2 ? C.A : C.B; if ((i + 2 * j) % 3 === 0) for (const a of [-0.5, 0.4]) C.fill(leafC(x, y + 8 * u, 34 * u, -PI / 2 + a, 9 * u), a < 0 ? C.K : mix(C.K, C.P, 0.35)); else citrus(C, x, y, 23 * u, { rind: c, pith: mix(c, '#ffffff', 0.86), flesh: mix(c, '#ffffff', 0.22), a: i + j, seed: 5 }); });
  else if (kind === 'check') { const m = Math.round(w / (30 * u)), a = w / m; for (let j = 0; j * a < h; j++) for (let i = 0; i < m; i++) if ((i + j) % 2) C.fill(rectC(x0 + i * a, y0 + j * a, a, min(a, h - j * a)), C.B); }
  else if (kind === 'geo') { const m = 6, a = w / m; for (let j = 0; j * a < h; j++) for (let i = 0; i < m; i++) { const k = (i * 5 + j * 3) % 4, x = x0 + i * a, y = y0 + j * a, [b, f] = [[C.A, C.B], [C.P, C.A], [C.B, C.K], [C.K, C.P]][(i + j * 2) % 4]; C.fill(rectC(x, y, a, a), b); if (k === 0) C.fill(circC(x + a / 2, y + a / 2, a * 0.32), f); else if (k === 1) C.fill([['M', x, y + a], ...arcC(x, y + a, a, -PI / 2, 0, false), ['Z']], f); else if (k === 2) C.fill(polyC([[x, y + a], [x + a, y + a], [x + a, y]]), f); else C.fill([['M', x, y + a / 2], ...arcC(x + a / 2, y + a / 2, a / 2, PI, 0, false), ['Z']], f); } }
  else if (kind === 'gingham') { C.fill(rectC(x0, y0, w, h), '#ffffff'); const m = 15, a = w / m; for (let i = 0; i < m; i += 2) C.fill(rectC(x0 + i * a, y0, a, h), C.A, 0.36); for (let j = 0; j * a < h; j += 2) C.fill(rectC(x0, y0 + j * a, w, min(a, h - j * a)), C.A, 0.36); }
  else if (kind === 'fir') grid(54 * u, 58 * u, (x, y, i, j) => { if ((i + j) % 2) branch(C, x, y + 18 * u, { len: 38 * u, a: -PI / 2 + (j % 2 ? 0.3 : -0.3), curve: 0.2, kind: 'fir', color: mix(C.K, C.P, 0.45), leaf: 13 * u, seed: i + 9, lw: 1 }); else { C.fill(circC(x, y, 5.5 * u), C.A); C.fill(circC(x + 9 * u, y + 5 * u, 4 * u), C.B); } });
  else if (kind === 'arcs') grid(52 * u, 40 * u, (x, y, i, j) => { [C.A, C.B, soft].forEach((c, k) => C.line(arcC(x, y + 9 * u, (18 - k * 5.4) * u, PI, TAU), c, 4 * u)); });
}
export function buildBack(id, size, s, c, assets, qr, measure) {
  const d = designOf(id), t = themeOf(s.theme || d.theme), col = s.custom || t, font = FONTS.find(f => f.id === (s.font || d.font)) || FONTS[0], C = ctx(size, s, { P: col.P, I: col.I, A: col.A, B: col.B, K: col.K }, font), { W, H, u } = C; C.widthOf = measure.width; C.capHeight = measure.cap;
  pattern(C, PATTERNS[d.id], W, H, u); if (s.back !== 'details') return C;
  const m = 30 * u, code = s.qrSide === 'back' ? qr : ''; C.bgc = C.P; C.fill(rectC(m, m, W - 2 * m, H - 2 * m), C.P); C.line(rectC(m + 6 * u, m + 6 * u, W - 2 * m - 12 * u, H - 2 * m - 12 * u), C.tint(C.A, C.P, 3), 0.8); const q = max(72, 84 * u), p = m + 22 * u;
  C.stack([s.backTitle.trim() && { role: 'backTitle', t: s.backTitle, f: font.d, z: 27 * font.k, big: true, script: font.script, lines: 2, color: C.tint(C.A) }, s.backTitle.trim() && s.backText.trim() && orn.rule(C, C.tint(C.A, C.P, 3), 40), s.backText.trim() && { role: 'backText', t: s.backText, f: font.b, z: 11 * (font.bk || 1), lines: 40, gap: 14, lh: 1.55 }, code && { h: q, fixed: true, gap: 16, draw: (x, y) => C.qr(code, x - q / 2, y, q) }], box(p, p, W - 2 * p, H - 2 * p)); return C;
}

// a drawn landscape that stands in until a photo is added
export function samplePhoto(t) {
  const c = canvasOf(1500, 1800), g = c.getContext('2d'), sky = g.createLinearGradient(0, 0, 0, 1250), warm = mix(t.B, '#ffd9b0', 0.55); sky.addColorStop(0, mix(t.K, '#7fa3bd', 0.6)); sky.addColorStop(0.55, mix(warm, '#ffffff', 0.25)); sky.addColorStop(1, warm); g.fillStyle = sky; g.fillRect(0, 0, 1500, 1800); g.fillStyle = 'rgba(255,248,230,.95)'; g.beginPath(); g.arc(960, 760, 120, 0, TAU); g.fill(); g.fillStyle = 'rgba(255,248,230,.18)'; for (const r of [200, 300]) { g.beginPath(); g.arc(960, 760, r, 0, TAU); g.fill(); }
  const R = rng(17); for (let l = 0; l < 6; l++) { const y = 900 + l * 135, col = mix(mix(t.K, '#5b7f86', 0.4), warm, 0.72 - l * 0.13); g.fillStyle = col; g.beginPath(); g.moveTo(0, 1800); let py = y; for (let x = 0; x <= 1500; x += 25) { py = y + sin(x / (210 - l * 14) + l * 1.9) * (70 - l * 7) + sin(x / 71 + l) * (24 - l * 2) + (R() - 0.5) * 6; g.lineTo(x, py); } g.lineTo(1500, 1800); g.fill(); if (l > 3) for (let i = 0; i < 26; i++) { const x = R() * 1500, h = (l - 2) * (26 + R() * 34), yy = y + sin(x / (210 - l * 14) + l * 1.9) * (70 - l * 7) + sin(x / 71 + l) * (24 - l * 2) + 10; g.beginPath(); g.moveTo(x, yy - h); g.lineTo(x + h * 0.24, yy); g.lineTo(x - h * 0.24, yy); g.fill(); } }
  return c;
}
void move; void curveC; void posy;
