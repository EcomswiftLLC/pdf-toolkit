// Design Studio: Meme and Sticker Maker templates (SPEC section 7).
//   STICKER_TEMPLATES  every template: { id, name, cat, tags, page:{w,h,unit}, paid:false, build(brand) -> { bg, els } }
//   STICKER_CATS       [{ id, label }] in gallery order
//   STICKER_PACK_IDEAS six starter packs of eight short captions
// Everything is original vector work: the sticker pieces come from data/stickers.js (STICKER_ART), text badges are shapes + outlined text.
// Meme photo slots are neutral vector placeholders (clearly "replace this photo"), never a fake photo.
// Stickers carry a built-in white die-cut border and a soft shadow, so even vector stickers look like die-cut stickers.
import { newEl } from './model.js';
import { STICKER_ART, MEME_STYLES, MEME_FORMATS } from './data/stickers.js';

// ------------------------------------------------------------------ palette
const INK = '#14172B', BLUE = '#3B4CE0', GRAPE = '#5B3FE0', CORAL = '#E03A3E', CORAL_L = '#FF7A6B', SUN = '#FFC83D', MINT = '#5EDCB8',
  GREEN = '#0F7B62', BLUSH = '#FFB3D1', SKY = '#7DD3FC', NAVY = '#1B2147', WHITE = '#FFFFFF';
const SHADOW = { x: 0, y: 5, blur: 9, color: '#0E13304D' };
const CUT = 12;

// ------------------------------------------------------------------ pages (MEME_FORMATS is the source of truth)
const fmt = id => { const f = MEME_FORMATS.find(x => x.id === id) || MEME_FORMATS[0]; return { w: f.w, h: f.h, unit: 'px' }; };
const PAGE = {
  square: fmt('meme-square'), portrait: fmt('meme-portrait'), story: fmt('meme-story'), wide: fmt('meme-wide'),
  classic: fmt('meme-classic'), sticker: fmt('sticker-whatsapp'),
};

// ------------------------------------------------------------------ small helpers
const enc = svg => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
const r1 = v => Math.round(v * 100) / 100;
const lumOf = hex => { const h = String(hex).replace('#', ''); const c = [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(v => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
const onColor = hex => (lumOf(hex) > 0.38 ? INK : WHITE);
const T = (text, o = {}) => newEl('text', { text, align: 'center', lh: 1.05, ...o });
const SH = (o = {}) => ({ ...SHADOW, ...o });
// Rotate a finished layout about a point (centre positions orbit, every element also turns), so composed badges tilt as one piece.
function spin(els, deg, cx = 256, cy = 256) {
  const a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
  for (const e of els) {
    const ex = e.x + e.w / 2 - cx, ey = e.y + e.h / 2 - cy;
    e.x = r1(cx + ex * c - ey * s - e.w / 2); e.y = r1(cy + ex * s + ey * c - e.h / 2); e.rot = r1((e.rot || 0) + deg);
  }
  return els;
}

// brand with safe defaults
function B(brand) {
  const b = brand || {}, pal = b.palette || {};
  const name = String(b.name || 'Lumen & Oak').trim() || 'Lumen & Oak';
  const initials = String(b.initials || name.split(/\s+/).filter(w => /[a-z0-9]/i.test(w)).map(w => w.replace(/[^a-z0-9]/gi, '')[0]).join('').slice(0, 2) || 'LO').toUpperCase();
  const accent = /^#[0-9a-f]{6}$/i.test(pal.accent || '') ? pal.accent : BLUE;
  const fg = /^#[0-9a-f]{6}$/i.test(pal.fg || '') ? pal.fg : INK;
  const head = (b.fonts && b.fonts.head) || 'lilita-one';
  return { name, tagline: String(b.tagline || 'Slow furniture'), initials, accent, fg, head, slug: name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '').slice(0, 22) || 'yourbrand' };
}

// A path builder in real pixels that emits a 0..100 box path (so corner radii stay round after the box is stretched).
function pathBox(w, h) {
  let d = '';
  const X = v => +(v / w * 100).toFixed(3), Y = v => +(v / h * 100).toFixed(3);
  const api = {
    M: (x, y) => { d += `M${X(x)} ${Y(y)}`; return api; },
    L: (x, y) => { d += `L${X(x)} ${Y(y)}`; return api; },
    A: (r, x, y, sweep = 1) => { d += `A${X(r)} ${Y(r)} 0 0 ${sweep} ${X(x)} ${Y(y)}`; return api; },
    Z: () => { d += 'Z'; return api; },
    get d() { return d; },
  };
  return api;
}
// Brand text that always fits its box: one line when the name is short, otherwise balanced over 2 or 3 lines at a smaller size.
function nameEl(text, box, maxSize, o = {}) {
  const EST = o.est || 0.6, LH = o.lh || 1.05, words = String(text).trim().split(/\s+/);
  const sizeFor = lines => Math.min(maxSize, box.w / (Math.max(...lines.map(l => l.length)) * EST), box.h / (lines.length * LH));
  let best = { lines: [words.join(' ')], size: sizeFor([words.join(' ')]) };
  const maxLines = o.maxLines || 3;
  if (best.size < maxSize * 0.7 && words.length > 1) {
    for (let n = 2; n <= Math.min(maxLines, words.length); n++) {
      // greedy balanced split
      const total = words.join(' ').length, target = total / n, lines = []; let cur = '';
      for (const w of words) { if (cur && (cur + ' ' + w).length > target * 1.15 && lines.length < n - 1) { lines.push(cur); cur = w; } else cur = cur ? cur + ' ' + w : w; }
      lines.push(cur);
      const sz = sizeFor(lines); if (sz > best.size * 1.12) best = { lines, size: sz };
    }
  }
  const one = best.lines.length === 1;
  return T(best.lines.join('\n'), { name: o.name || 'Text', font: o.font, weight: o.weight, size: r1(best.size), lh: LH, fill: o.fill, x: box.x, y: box.y, w: box.w, h: box.h, fit: one ? 'shrink' : 'none', autoH: false, valign: o.valign || 'middle' });
}

// Scalloped circle (cookie-edge seal) in a 0..100 box.
function scallopD(n = 14, R = 40) {
  const pts = Array.from({ length: n }, (_, i) => { const a = i / n * Math.PI * 2 - Math.PI / 2; return [50 + R * Math.cos(a), 50 + R * Math.sin(a)]; });
  const chord = 2 * R * Math.sin(Math.PI / n), r = +(chord * 0.58).toFixed(2);
  let d = `M${pts[0][0].toFixed(2)} ${pts[0][1].toFixed(2)}`;
  for (let i = 1; i <= n; i++) { const p = pts[i % n]; d += `A${r} ${r} 0 0 1 ${p[0].toFixed(2)} ${p[1].toFixed(2)}`; }
  return d + 'Z';
}
const bubbleD = (w, h, r, tail = 56) => {
  const bh = h - tail, p = pathBox(w, h);
  return p.M(r, 0).L(w - r, 0).A(r, w, r).L(w, bh - r).A(r, w - r, bh).L(r + 92, bh).L(r + 22, h).L(r + 46, bh).L(r, bh).A(r, 0, bh - r).L(0, r).A(r, r, 0).Z().d;
};
const ribbonD = (w, h) => { const n = h * 0.24; return pathBox(w, h).M(0, 0).L(w, 0).L(w - n, h / 2).L(w, h).L(0, h).L(n, h / 2).Z().d; };
const tagD = (w, h, r = 22) => { const c = h * 0.32; return pathBox(w, h).M(0, h / 2).L(c, 0).L(w - r, 0).A(r, w, r).L(w, h - r).A(r, w - r, h).L(c, h).Z().d; };

// ------------------------------------------------------------------ sticker art pieces with a built-in die-cut
// parts: [{ id, x, y, size, rot, flip }] placed in a W x H canvas (user units = px). The white silhouette is every piece drawn as one
// thick round white stroke + fill (CSS overrides the art colours), so overlapping pieces share a single outline.
const svgCache = new Map();
function composeArt(parts, W, H, cut) {
  const key = JSON.stringify([parts, W, H, cut]);
  if (svgCache.has(key)) return svgCache.get(key);
  let css = '', whites = '', colours = '';
  parts.forEach((p, i) => {
    const art = STICKER_ART[p.id]; if (!art) return;
    const k = p.size / 100, tf = `translate(${r1(p.x)} ${r1(p.y)}) rotate(${p.rot || 0}) scale(${p.flip ? -k : k} ${k}) translate(-50 -50)`;
    const f = (2 * cut) / k;
    css += `.c${i} path,.c${i} circle,.c${i} ellipse,.c${i} rect{fill:#fff!important;stroke:#fff!important;stroke-width:${r1(f + 3)}px!important;stroke-linejoin:round!important;stroke-linecap:round!important;opacity:1!important}.c${i} [fill="none"]{stroke-width:${r1(f + 7)}px!important}`;
    whites += `<g class="c${i}" transform="${tf}">${art.svg}</g>`;
    colours += `<g transform="${tf}">${art.svg}</g>`;
  });
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">${cut > 0 ? `<style>${css}</style>${whites}` : ''}${colours}</svg>`;
  const url = enc(svg);
  svgCache.set(key, url);
  return url;
}
// One piece: the element is the art plus its border margin, centred on (cx, cy). size = nominal art size in px.
function artEl(id, cx, cy, size, o = {}) {
  const cut = o.cut === undefined ? CUT : o.cut, m = Math.ceil(cut + 4), S = size + 2 * m;
  const src = composeArt([{ id, x: S / 2, y: S / 2, size, flip: o.flip }], S, S, cut);
  return newEl('image', { name: o.name || (STICKER_ART[id] ? STICKER_ART[id].name : 'Sticker art'), src, fit: 'contain', x: r1(cx - S / 2), y: r1(cy - S / 2), w: S, h: S, rot: o.rot || 0, shadow: o.shadow === false || cut === 0 ? null : SH(o.shadow || {}) });
}
// Several pieces under ONE shared white border (a single image element).
function artGroup(name, parts, cut = CUT, W = 512, H = 512) {
  return newEl('image', { name, src: composeArt(parts, W, H, cut), fit: 'contain', x: 0, y: 0, w: W, h: H, shadow: SH({ y: 6, blur: 10 }) });
}
// Text with a white die-cut outline and a soft shadow (the sticker look for lettering).
const cutText = (text, o = {}) => T(text, { font: 'lilita-one', weight: 400, fill: INK, stroke: { color: WHITE, w: o.cut === undefined ? 13 : o.cut }, shadow: SH(), ...o, cut: undefined });
// A coloured shape with a white border: [border, face]. The border is the same shape under a thick round white stroke.
function badge(kind, x, y, w, h, fill, o = {}) {
  const cut = o.cut === undefined ? CUT : o.cut;
  const base = { kind, x, y, w, h, rot: o.rot || 0, radius: o.radius || 0, sides: o.sides, inner: o.inner, d: o.d || '' };
  const border = newEl('shape', { ...base, name: (o.name || 'Badge') + ' border', fill: WHITE, stroke: { color: WHITE, w: cut * 2, join: 'round', cap: 'round' }, shadow: o.shadow === false ? null : SH(o.shadow || {}) });
  const face = newEl('shape', { ...base, name: o.name || 'Badge', fill, stroke: o.stroke || null });
  return [border, face];
}

// ------------------------------------------------------------------ photo placeholders (neutral, clearly not a photo)
const TONES = {
  light: ['#E3E8F6', '#F1E4EE', '#4A5578'], dusk: ['#262D52', '#5A3E72', '#DCE1F7'], warm: ['#FBE2D1', '#F5D0E0', '#7A4B54'], mint: ['#D3F0E6', '#D6E4FA', '#2F6B5E'],
  sky: ['#CFE6FB', '#E3DCF8', '#3D5A86'],
};
const phCache = new Map();
function photoPlaceholder(w, h, tone = 'light') {
  const key = `${w}x${h}${tone}`; if (phCache.has(key)) return phCache.get(key);
  const [a, b, ink] = TONES[tone] || TONES.light, s = Math.min(w, h), u = s * 0.11, cx = w / 2, cy = h / 2 - s * 0.02;
  const sw = r1(u * 0.1);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">
<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs>
<rect width="${w}" height="${h}" fill="url(#g)"/>
<circle cx="${r1(w * 0.84)}" cy="${r1(h * 0.18)}" r="${r1(s * 0.2)}" fill="#fff" opacity=".16"/>
<path d="M0 ${r1(h * 0.82)}Q${r1(w * 0.28)} ${r1(h * 0.64)} ${r1(w * 0.52)} ${r1(h * 0.8)}T${w} ${r1(h * 0.72)}V${h}H0Z" fill="#fff" opacity=".13"/>
<g transform="translate(${r1(cx)} ${r1(cy)})" fill="none" stroke="${ink}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" opacity=".62">
<rect x="${r1(-1.45 * u)}" y="${r1(-1.1 * u)}" width="${r1(2.9 * u)}" height="${r1(2.2 * u)}" rx="${r1(0.3 * u)}"/>
<circle cx="${r1(-0.65 * u)}" cy="${r1(-0.4 * u)}" r="${r1(0.26 * u)}" fill="${ink}" stroke="none"/>
<path d="M${r1(-1.3 * u)} ${r1(0.85 * u)}L${r1(-0.35 * u)} ${r1(-0.05 * u)}L${r1(0.3 * u)} ${r1(0.55 * u)}L${r1(0.7 * u)} ${r1(0.18 * u)}L${r1(1.3 * u)} ${r1(0.85 * u)}"/></g>
<text x="${r1(cx)}" y="${r1(cy + 1.1 * u + s * 0.07)}" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="${r1(Math.max(18, s * 0.034))}" font-weight="600" fill="${ink}" opacity=".7">Replace this photo</text>
</svg>`;
  const url = enc(svg); phCache.set(key, url); return url;
}
const slot = (x, y, w, h, tone, o = {}) => newEl('image', { name: o.name || 'Photo slot', x, y, w, h, src: photoPlaceholder(Math.round(w), Math.round(h), tone), fit: 'cover', mask: o.mask || 'none', radius: o.radius || 0 });

// Meme caption: a MEME_STYLES style scaled to `size`, one line that shrinks to fit the box, anchored top or bottom of its box.
function caption(styleId, text, box, size, o = {}) {
  const st = MEME_STYLES.find(s => s.id === styleId) || MEME_STYLES[0], k = size / st.props.size, p = JSON.parse(JSON.stringify(st.props));
  if (p.stroke) p.stroke.w = r1(p.stroke.w * k);
  if (p.bg) { p.bg.padX = r1(p.bg.padX * k); p.bg.padY = r1(p.bg.padY * k); p.bg.radius = r1(p.bg.radius * k); }
  if (p.shadow) { p.shadow.x = r1(p.shadow.x * k); p.shadow.y = r1(p.shadow.y * k); p.shadow.blur = r1(p.shadow.blur * k); }
  return T(text, { ...p, size, ...box, fit: 'shrink', autoH: false, valign: o.valign || 'top', name: o.name || 'Caption', ...(o.props || {}) });
}

// ------------------------------------------------------------------ templates
const TPL = [];
const add = (id, name, cat, tags, page, build) => TPL.push({ id, name, cat, tags, page, paid: false, build });

// ===== meme classic (white Impact-style caps with a black outline, photo fills the canvas)
const cp = size => ({ ls: 30, stroke: { color: '#000000', w: r1(size * 0.058) } });
function classicBuild(pg, tone, top, bottom, o = {}) {
  return () => {
    const W = pg.w, H = pg.h, s = Math.min(W, H) / 1080, size = r1((o.size || 104) * s), m = r1(40 * s), bh = r1(size * 1.7);
    return { bg: '#000000', els: [
      slot(0, 0, W, H, tone),
      caption('classic-impact', top, { x: m, y: m, w: W - 2 * m, h: bh }, size, { valign: 'top', name: 'Caption top', props: cp(size) }),
      caption('classic-impact', bottom, { x: m, y: H - m - bh, w: W - 2 * m, h: bh }, size, { valign: 'bottom', name: 'Caption bottom', props: cp(size) }),
    ] };
  };
}
add('classic-square', 'Top and bottom, square', 'meme-classic', ['meme', 'impact', 'square', 'caption'], PAGE.square, classicBuild(PAGE.square, 'light', 'ME: I\'LL JUST CHECK ONE EMAIL', 'ALSO ME, THREE HOURS LATER'));
add('classic-portrait', 'Top and bottom, portrait', 'meme-classic', ['meme', 'impact', 'portrait', 'caption'], PAGE.portrait, classicBuild(PAGE.portrait, 'warm', 'WHEN THE WIFI RECONNECTS', 'AND EVERYONE BREATHES AGAIN'));
add('classic-4x3', 'Classic 4:3 caption', 'meme-classic', ['meme', 'impact', '4x3', 'caption'], PAGE.classic, classicBuild(PAGE.classic, 'sky', 'ME AT 11 PM', 'JUST ONE MORE EPISODE', { size: 110 }));
add('classic-story-bars', 'Story with black bars', 'meme-classic', ['meme', 'story', 'bars', 'bebas'], PAGE.story, () => {
  const W = 1080, H = 1920, bar = 330;
  return { bg: '#000000', els: [
    slot(0, bar, W, H - 2 * bar, 'mint'),
    caption('bebas-clean', 'WHEN THE PLAN ACTUALLY WORKS', { x: 60, y: 40, w: W - 120, h: bar - 80 }, 150, { valign: 'middle', name: 'Caption top', props: { stroke: null } }),
    caption('bebas-clean', 'AND NOBODY IS READY FOR IT', { x: 60, y: H - bar + 40, w: W - 120, h: bar - 80 }, 150, { valign: 'middle', name: 'Caption bottom', props: { stroke: null } }),
  ] };
});

// ===== meme modern
add('modern-card', 'Caption card above photo', 'meme-modern', ['meme', 'card', 'clean', 'square'], PAGE.square, () => ({ bg: '#FFFFFF', els: [
  T('When the meeting could have been an email.', { name: 'Caption', font: 'sora', weight: 700, size: 64, lh: 1.2, fill: INK, align: 'left', x: 64, y: 60, w: 952, h: 160 }),
  slot(40, 270, 1000, 770, 'sky', { mask: 'rounded', radius: 36 }),
] }));
add('modern-subtitle', 'Movie subtitle', 'meme-modern', ['meme', 'subtitle', 'cinema'], PAGE.portrait, () => {
  const st = MEME_STYLES.find(s => s.id === 'subtitle'), k = 46 / st.props.size;
  return { bg: '#000000', els: [
    slot(0, 0, 1080, 1350, 'dusk'),
    T('Nobody asked, but here we are.', { ...JSON.parse(JSON.stringify(st.props)), size: 46, bg: { color: '#000000CC', padX: r1(18 * k), padY: r1(10 * k), radius: r1(8 * k) }, name: 'Subtitle', x: 90, y: 1150, w: 900, h: 70 }),
  ] };
});
add('modern-expectation-reality', 'Expectation versus reality', 'meme-modern', ['meme', 'versus', 'two panels', 'square'], PAGE.square, () => {
  const a = MEME_STYLES.find(s => s.id === 'pill-sun').props, b = MEME_STYLES.find(s => s.id === 'pill-hot').props;
  const chip = (txt, p, y) => T(txt, { ...JSON.parse(JSON.stringify(p)), size: 44, bg: { ...p.bg, padX: 28, padY: 10 }, name: 'Label ' + txt, x: 70, y, w: 420, h: 60, align: 'left', fit: 'shrink', autoH: false });
  return { bg: '#101426', els: [
    chip('Expectation', a, 40), slot(40, 124, 1000, 394, 'warm', { name: 'Photo slot', mask: 'rounded', radius: 28 }),
    chip('Reality', b, 560), slot(40, 644, 1000, 394, 'sky', { name: 'Photo slot 2', mask: 'rounded', radius: 28 }),
  ] };
});
add('modern-label-chips', 'Label chips on photo', 'meme-modern', ['meme', 'labels', 'chips', 'portrait'], PAGE.portrait, () => {
  const a = MEME_STYLES.find(s => s.id === 'pill-hot').props, b = MEME_STYLES.find(s => s.id === 'pill-sun').props;
  const chip = (txt, p, y, x, w) => T(txt, { ...JSON.parse(JSON.stringify(p)), size: 50, bg: { ...p.bg, padX: 30, padY: 14 }, name: 'Label', x, y, w, h: 150, align: 'center', autoH: true });
  return { bg: '#000000', els: [slot(0, 0, 1080, 1350, 'dusk'), chip('Me, planning to sleep early', a, 70, 70, 700), chip('Me at 1 AM, reading about volcanoes', b, 1050, 310, 700)] };
});
add('modern-gradient-caption', 'Story with gradient caption', 'meme-modern', ['meme', 'story', 'gradient', 'bold'], PAGE.story, () => ({ bg: '#000000', els: [
  slot(0, 0, 1080, 1920, 'dusk'),
  newEl('shape', { name: 'Caption shade', kind: 'rect', x: 0, y: 1020, w: 1080, h: 900, fill: { type: 'linear', angle: 180, stops: [[0, '#00000000'], [0.35, '#000000B3'], [1, '#000000F2']] } }),
  T('Plot twist: the quick errand took the whole day.', { name: 'Caption', font: 'sora', weight: 800, size: 88, lh: 1.12, fill: WHITE, align: 'left', x: 72, y: 1380, w: 936, h: 380 }),
] }));
add('modern-side-panel', 'Wide with side caption', 'meme-modern', ['meme', 'wide', 'panel', '16:9'], PAGE.wide, () => ({ bg: GRAPE, els: [
  slot(0, 0, 1180, 1080, 'light'),
  newEl('shape', { name: 'Panel', kind: 'rect', x: 1180, y: 0, w: 740, h: 1080, fill: GRAPE }),
  T('Me: I need to focus.\nAlso me: new playlist.', { name: 'Caption', font: 'unbounded', weight: 600, size: 68, lh: 1.22, fill: WHITE, align: 'left', x: 1232, y: 0, w: 640, h: 1080, autoH: false, valign: 'middle' }),
] }));

// ===== reaction stickers: art + lettering, each with its own die-cut border
function reaction(id, name, art, text, o = {}) {
  const lines = text.split('\n').length, fs = o.size || (lines > 1 ? 88 : 98), artSize = o.art || (lines > 1 ? 238 : 292), artY = o.artY || (lines > 1 ? 148 : 205);
  add(id, name, 'reaction', ['reaction', 'sticker', 'whatsapp', ...(o.tags || [])], PAGE.sticker, () => {
    const th = lines * fs * 1.05, ty = o.textY || (lines > 1 ? 288 : 360);
    return { bg: null, els: [
      artEl(art, 256, artY, artSize, { rot: o.artRot === undefined ? 5 : o.artRot, name: 'Reaction art' }),
      cutText(text, { name: 'Reaction text', x: 36, y: ty, w: 440, h: th, size: fs, fill: o.color || INK, rot: o.rot === undefined ? -3 : o.rot, fit: lines > 1 ? 'none' : 'shrink', autoH: lines > 1, valign: 'middle', lh: 1.02 }),
    ] };
  });
}
reaction('react-no-thanks', 'No thanks', 'face-hmm', 'No thanks', { color: INK, tags: ['no', 'polite'] });
reaction('react-on-it', 'On it', 'face-cool', 'On it!', { color: BLUE, tags: ['yes', 'work'] });
reaction('react-big-mood', 'Big mood', 'face-cry', 'Big mood', { color: '#C0265E', tags: ['mood', 'sad'] });
reaction('react-coffee-first', 'Coffee first', 'coffee', 'Coffee first', { color: '#7A3E12', artRot: -4, tags: ['morning', 'coffee'] });
reaction('react-good-vibes', 'Good vibes only', 'rainbow', 'Good vibes\nonly', { color: GREEN, tags: ['happy', 'positive'] });

// ===== text badge stickers (pure vector shapes and lettering)
add('badge-made-with-love', 'Made with love pill', 'badge', ['badge', 'pill', 'handmade', 'love'], PAGE.sticker, () => ({ bg: null, els: [
  ...badge('rect', 44, 190, 424, 136, GRAPE, { radius: 68, name: 'Pill' }),
  T('Made with love', { name: 'Badge text', font: 'poppins', weight: 700, size: 52, fill: WHITE, x: 80, y: 226, w: 352, h: 64, fit: 'shrink', autoH: false, valign: 'middle' }),
  artEl('heart', 430, 176, 120, { rot: 14, name: 'Heart pin' }),
] }));
add('badge-best-day', 'Best day ever ribbon', 'badge', ['badge', 'ribbon', 'celebrate'], PAGE.sticker, () => ({ bg: null, els: [
  ...spin([...badge('path', 36, 170, 440, 172, CORAL, { d: ribbonD(440, 172), name: 'Ribbon' }),
    T('Best day ever', { name: 'Badge text', font: 'lilita-one', size: 70, fill: WHITE, x: 100, y: 214, w: 312, h: 84, fit: 'shrink', autoH: false, valign: 'middle' })], -4),
  artEl('star', 430, 150, 84, { rot: 14, name: 'Star pin' }),
] }));
add('badge-burst-new', 'New burst', 'badge', ['badge', 'burst', 'new', 'sale'], PAGE.sticker, () => ({ bg: null, els: [
  ...badge('star', 50, 50, 412, 412, SUN, { sides: 12, inner: 0.84, radius: 14, name: 'Burst', rot: 8 }),
  ...spin([T('NEW', { name: 'Badge text', font: 'anton', size: 168, fill: INK, x: 106, y: 142, w: 300, h: 178, fit: 'shrink', autoH: false, valign: 'middle', ls: 20 }),
    T('just dropped', { name: 'Badge note', font: 'poppins', weight: 700, size: 38, fill: INK, x: 130, y: 322, w: 252, h: 50, fit: 'shrink', autoH: false, valign: 'middle' })], -6),
] }));
add('badge-hey-you', 'Hey you bubble', 'badge', ['badge', 'bubble', 'chat', 'hello'], PAGE.sticker, () => ({ bg: null, els: [
  ...spin([...badge('path', 44, 96, 424, 320, BLUE, { d: bubbleD(424, 320, 56, 70), name: 'Bubble' }),
    T('Hey you,\nyes you', { name: 'Badge text', font: 'poppins', weight: 700, size: 66, lh: 1.1, fill: WHITE, x: 76, y: 148, w: 360, h: 146 })], -3),
] }));

// ===== emoji-art stickers: several pieces under one shared die-cut border
const emoji = (id, name, tags, parts) => add(id, name, 'emoji-art', ['emoji', 'sticker', ...tags], PAGE.sticker, () => ({ bg: null, els: [artGroup(name, parts)] }));
emoji('emoji-sparkle-heart', 'Sparkle heart', ['love', 'heart'], [
  { id: 'heart', x: 256, y: 268, size: 330, rot: -6 }, { id: 'sparkles', x: 100, y: 112, size: 116, rot: -10 }, { id: 'sparkles', x: 420, y: 98, size: 82 },
  { id: 'star', x: 430, y: 412, size: 74, rot: 12 }, { id: 'sparkles', x: 84, y: 410, size: 64 }]);
emoji('emoji-cat-coffee', 'Cat and coffee', ['cat', 'coffee', 'cozy'], [
  { id: 'cat', x: 214, y: 232, size: 300 }, { id: 'coffee', x: 388, y: 384, size: 170, rot: 6 }, { id: 'heart', x: 396, y: 118, size: 92, rot: 14 }]);
emoji('emoji-party-trio', 'Party trio', ['party', 'birthday'], [
  { id: 'cake', x: 256, y: 318, size: 262 }, { id: 'balloon', x: 128, y: 160, size: 190, rot: -12 }, { id: 'gift', x: 398, y: 172, size: 150, rot: 10 }, { id: 'sparkles', x: 268, y: 92, size: 76 }]);
emoji('emoji-sunny-side', 'Sunny side', ['sun', 'summer', 'weather'], [
  { id: 'sun', x: 226, y: 222, size: 296 }, { id: 'cloud', x: 318, y: 338, size: 250 }]);
emoji('emoji-hundred-fire', 'One hundred', ['100', 'fire', 'win'], [
  { id: 'hundred', x: 232, y: 238, size: 300, rot: -8 }, { id: 'fire', x: 392, y: 366, size: 190 }, { id: 'bolt', x: 92, y: 392, size: 92, rot: -14 }]);
emoji('emoji-green-thumb', 'Green thumb', ['plants', 'garden', 'nature'], [
  { id: 'sun', x: 256, y: 116, size: 168 }, { id: 'plant', x: 106, y: 352, size: 196 }, { id: 'cactus', x: 262, y: 344, size: 224 }, { id: 'flower', x: 408, y: 354, size: 190 }]);

// ===== label and seal stickers
add('seal-handmade', 'Handmade seal', 'label-seal', ['seal', 'handmade', 'ring text', 'packaging'], PAGE.sticker, () => ({ bg: null, els: [
  ...badge('path', 46, 46, 420, 420, GREEN, { d: scallopD(16, 41), name: 'Seal' }),
  newEl('shape', { name: 'Inner ring', kind: 'ellipse', x: 90, y: 90, w: 332, h: 332, fill: null, stroke: { color: '#FFFFFF', w: 3, dash: [3, 9], cap: 'round' } }),
  T('HANDMADE', { name: 'Seal text top', font: 'poppins', weight: 700, size: 40, ls: 200, fill: WHITE, x: 149, y: 106, w: 214, h: 80, curve: 75, fit: 'shrink', autoH: false }),
  T('SMALL BATCH', { name: 'Seal text bottom', font: 'poppins', weight: 700, size: 38, ls: 200, fill: WHITE, x: 137, y: 297, w: 238, h: 80, curve: -62, fit: 'shrink', autoH: false }),
  artEl('heart', 256, 256, 96, { cut: 0, name: 'Seal heart', shadow: false }),
] }));
add('label-handle-with-care', 'Handle with care label', 'label-seal', ['label', 'shipping', 'fragile', 'packaging'], PAGE.sticker, () => ({ bg: null, els: [
  ...badge('rect', 40, 128, 432, 256, CORAL, { radius: 34, name: 'Label' }),
  newEl('shape', { name: 'Label stripe', kind: 'rect', x: 40, y: 128, w: 432, h: 62, fill: INK, radius: 0 }),
  T('FRAGILE', { name: 'Label tag', font: 'poppins', weight: 800, size: 34, ls: 300, fill: WHITE, x: 60, y: 138, w: 392, h: 42, fit: 'shrink', autoH: false, valign: 'middle' }),
  T('Handle\nwith care', { name: 'Label text', font: 'lilita-one', size: 84, lh: 1.02, fill: WHITE, x: 70, y: 208, w: 372, h: 170, valign: 'middle' }),
] }));
add('label-thank-you-round', 'Thank you round label', 'label-seal', ['label', 'thank you', 'round', 'packaging'], PAGE.sticker, () => ({ bg: null, els: [
  ...badge('ellipse', 56, 56, 400, 400, BLUE, { name: 'Label' }),
  newEl('shape', { name: 'Dashed ring', kind: 'ellipse', x: 82, y: 82, w: 348, h: 348, fill: null, stroke: { color: '#FFFFFF', w: 4, dash: [2, 12], cap: 'round' } }),
  T('Thank\nyou!', { name: 'Label text', font: 'lilita-one', size: 104, lh: 1.0, fill: WHITE, x: 96, y: 176, w: 320, h: 208, rot: -5 }),
  artEl('heart', 390, 122, 68, { cut: 7, rot: 14, name: 'Heart' }),
] }));
add('label-sale-tag', 'Weekend sale tag', 'label-seal', ['label', 'tag', 'sale', 'price'], PAGE.sticker, () => ({ bg: null, els: [
  ...spin([...badge('path', 38, 140, 436, 232, SUN, { d: tagD(436, 232), name: 'Tag' }),
    newEl('shape', { name: 'Tag hole', kind: 'ellipse', x: 112, y: 238, w: 36, h: 36, fill: WHITE, stroke: { color: INK, w: 5 } }),
    T('Weekend sale', { name: 'Tag text', font: 'poppins', weight: 700, size: 40, fill: INK, x: 172, y: 164, w: 270, h: 54, align: 'left', fit: 'shrink', autoH: false, valign: 'middle' }),
    T('-30%', { name: 'Tag price', font: 'anton', size: 124, fill: INK, x: 172, y: 220, w: 270, h: 140, align: 'left', fit: 'shrink', autoH: false, valign: 'middle' })], -5),
] }));

// ===== quote stickers
add('quote-serif-card', 'Serif quote card', 'quote', ['quote', 'serif', 'card', 'calm'], PAGE.sticker, () => ({ bg: null, els: [
  ...badge('rect', 40, 100, 432, 312, INK, { radius: 40, name: 'Card' }),
  T('“', { name: 'Quote mark', font: 'dm-serif-display', size: 170, fill: SUN, x: 70, y: 104, w: 120, h: 150, align: 'left', lh: 1 }),
  T('Done is better\nthan perfect.', { name: 'Quote text', font: 'cormorant-garamond', weight: 600, italic: true, size: 70, lh: 1.08, fill: WHITE, x: 64, y: 196, w: 384, h: 160 }),
] }));
add('quote-sticky-note', 'Sticky note quote', 'quote', ['quote', 'note', 'handwritten', 'marker'], PAGE.sticker, () => ({ bg: null, els: [
  ...spin([...badge('rect', 60, 96, 392, 336, '#FFE680', { radius: 14, name: 'Note' }),
    T('Tiny steps,\nbig wins.', { name: 'Quote text', font: 'permanent-marker', size: 70, lh: 1.14, fill: INK, x: 80, y: 168, w: 352, h: 160 })], -4),
  ...badge('rect', 192, 70, 138, 46, SKY, { radius: 8, rot: 5, name: 'Tape', cut: 6, shadow: false }),
] }));
add('quote-stacked-bold', 'Stacked highlight quote', 'quote', ['quote', 'bold', 'highlight', 'type'], PAGE.sticker, () => {
  const rows = [['Stay', SUN, 24, 224, -2], ['curious', MINT, 24, 336, 1.5], ['always.', BLUSH, 24, 300, -1]];
  const els = []; let y = 62;
  for (const [t, c, x, w, rot] of rows) {
    els.push(...badge('rect', x + 30, y, w + 100, 112, c, { radius: 26, rot, name: 'Bar ' + t, cut: 10, shadow: { y: 4, blur: 7 } }));
    els.push(T(t, { name: 'Quote ' + t, font: 'fraunces', weight: 900, size: 84, fill: INK, align: 'left', x: x + 58, y: y + 10, w: w + 60, h: 92, fit: 'shrink', autoH: false, valign: 'middle', rot }));
    y += 134;
  }
  return { bg: null, els };
});
add('quote-night-owl', 'Night owl quote', 'quote', ['quote', 'night', 'moon', 'dark'], PAGE.sticker, () => ({ bg: null, els: [
  ...badge('ellipse', 56, 56, 400, 400, NAVY, { name: 'Disc' }),
  artEl('moon', 256, 176, 130, { cut: 0, shadow: false, name: 'Moon' }),
  artEl('star', 148, 128, 40, { cut: 0, shadow: false, rot: -10, name: 'Star' }), artEl('star', 372, 150, 32, { cut: 0, shadow: false, rot: 14, name: 'Star' }),
  T('Night owl\nclub', { name: 'Quote text', font: 'sora', weight: 700, size: 62, lh: 1.1, fill: WHITE, x: 96, y: 262, w: 320, h: 140 }),
] }));

// ===== WhatsApp pack starters (the 8 captions of each pack live in STICKER_PACK_IDEAS)
add('wa-thanks-bold', 'Thanks sticker', 'whatsapp', ['whatsapp', 'pack', 'thanks', 'bold'], PAGE.sticker, () => ({ bg: null, els: [
  artEl('heart', 112, 136, 108, { rot: -12, name: 'Heart' }), artEl('sparkles', 404, 376, 100, { rot: 10, name: 'Sparkle' }),
  cutText('Thanks!', { name: 'Pack text', size: 150, x: 40, y: 200, w: 432, h: 170, fit: 'shrink', autoH: false, valign: 'middle', rot: -5, fill: { type: 'linear', angle: 90, stops: [[0, '#EB4A36'], [0.55, '#D6336C'], [1, '#5B3FE0']] }, cut: 15 }),
] }));
add('wa-on-my-way', 'On my way sticker', 'whatsapp', ['whatsapp', 'pack', 'bubble', 'reply'], PAGE.sticker, () => ({ bg: null, els: [
  artEl('face-wink', 182, 346, 250, { rot: -6, name: 'Face' }),
  ...spin([...badge('path', 150, 52, 330, 196, BLUE, { d: bubbleD(330, 196, 40, 46), name: 'Bubble' }),
    T('On my way!', { name: 'Pack text', font: 'poppins', weight: 700, size: 52, fill: WHITE, x: 172, y: 84, w: 286, h: 90, fit: 'shrink', autoH: false, valign: 'middle' })], 3, 315, 150),
] }));
add('wa-good-morning', 'Good morning sticker', 'whatsapp', ['whatsapp', 'pack', 'morning', 'sun'], PAGE.sticker, () => ({ bg: null, els: [
  artEl('sun', 256, 134, 200, { rot: -6, name: 'Sun' }),
  cutText('Good\nmorning', { name: 'Pack text', size: 96, x: 36, y: 262, w: 440, h: 200, fill: '#B34A00', rot: -3, fit: 'none', lh: 1.0 }),
] }));
add('wa-all-done', 'All done sticker', 'whatsapp', ['whatsapp', 'pack', 'done', 'check'], PAGE.sticker, () => ({ bg: null, els: [
  artEl('check', 256, 150, 214, { rot: 6, name: 'Check' }),
  cutText('All done', { name: 'Pack text', size: 108, x: 36, y: 308, w: 440, h: 120, fit: 'shrink', autoH: false, fill: GREEN, rot: -3 }),
] }));

// ===== brand stickers (use the brand name, initials, tagline and accent colour)
add('brand-monogram-circle', 'Monogram circle', 'brand', ['brand', 'monogram', 'logo', 'circle'], PAGE.sticker, brand => {
  const b = B(brand);
  return { bg: null, els: [
    ...badge('ellipse', 78, 40, 356, 356, b.accent, { name: 'Monogram disc' }),
    newEl('shape', { name: 'Inner ring', kind: 'ellipse', x: 100, y: 62, w: 312, h: 312, fill: null, stroke: { color: onColor(b.accent), w: 3 } }),
    T(b.initials, { name: 'Initials', font: b.head, size: 170, fill: onColor(b.accent), x: 118, y: 120, w: 276, h: 200, fit: 'shrink', autoH: false, valign: 'middle' }),
    ...badge('rect', 86, 380, 340, 78, WHITE, { radius: 39, name: 'Name pill', cut: 8, shadow: { y: 4, blur: 7 } }),
    nameEl(b.name, { x: 116, y: 390, w: 280, h: 58 }, 36, { name: 'Brand name', font: 'poppins', weight: 700, fill: b.fg, maxLines: 2 }),
  ] };
});
add('brand-thanks-round', 'Thank-you label', 'brand', ['brand', 'thank you', 'packaging', 'round'], PAGE.sticker, brand => {
  const b = B(brand), ink = onColor(b.accent);
  return { bg: null, els: [
    ...badge('ellipse', 56, 56, 400, 400, b.accent, { name: 'Label' }),
    newEl('shape', { name: 'Dashed ring', kind: 'ellipse', x: 82, y: 82, w: 348, h: 348, fill: null, stroke: { color: ink, w: 4, dash: [2, 12], cap: 'round' } }),
    T('Thank you for\nsupporting', { name: 'Label line', font: 'poppins', weight: 600, size: 34, lh: 1.15, fill: ink, x: 100, y: 150, w: 312, h: 80 }),
    nameEl(b.name, { x: 100, y: 236, w: 312, h: 112 }, 82, { name: 'Brand name', font: b.head, fill: ink }),
    artEl('heart', 256, 372, 52, { cut: 0, shadow: false, name: 'Heart' }),
  ] };
});
add('brand-handle-pill', 'Social handle pill', 'brand', ['brand', 'handle', 'social', 'pill'], PAGE.sticker, brand => {
  const b = B(brand);
  return { bg: null, els: [
    ...badge('rect', 40, 190, 432, 132, b.accent, { radius: 66, name: 'Pill' }),
    T('@' + b.slug, { name: 'Handle', font: 'poppins', weight: 700, size: 54, fill: onColor(b.accent), x: 96, y: 220, w: 320, h: 72, fit: 'shrink', autoH: false, valign: 'middle' }),
    artEl('heart', 426, 178, 110, { rot: 12, name: 'Heart pin' }),
  ] };
});
add('brand-tagline-seal', 'Tagline seal', 'brand', ['brand', 'seal', 'tagline', 'badge'], PAGE.sticker, brand => {
  const b = B(brand), ink = onColor(b.accent);
  return { bg: null, els: [
    ...badge('path', 46, 46, 420, 420, b.accent, { d: scallopD(16, 41), name: 'Seal' }),
    newEl('shape', { name: 'Inner ring', kind: 'ellipse', x: 100, y: 100, w: 312, h: 312, fill: null, stroke: { color: ink, w: 3 } }),
    nameEl(b.name, { x: 118, y: 160, w: 276, h: 116 }, 70, { name: 'Brand name', font: b.head, fill: ink }),
    nameEl(b.tagline, { x: 126, y: 282, w: 260, h: 70 }, 32, { name: 'Tagline', font: 'poppins', weight: 600, fill: ink, maxLines: 2, valign: 'top', est: 0.6 }),
  ] };
});

// ------------------------------------------------------------------ exports
export const STICKER_CATS = [
  { id: 'meme-classic', label: 'Meme classic' },
  { id: 'meme-modern', label: 'Meme modern' },
  { id: 'reaction', label: 'Reaction stickers' },
  { id: 'badge', label: 'Text badge stickers' },
  { id: 'emoji-art', label: 'Emoji-art stickers' },
  { id: 'label-seal', label: 'Label and seal stickers' },
  { id: 'quote', label: 'Quote stickers' },
  { id: 'whatsapp', label: 'WhatsApp pack starters' },
  { id: 'brand', label: 'Brand stickers' },
];
export const STICKER_TEMPLATES = TPL;

// Six starter packs of eight short captions (a WhatsApp pack needs 3 to 30 stickers; 8 is a good first set).
export const STICKER_PACK_IDEAS = [
  { id: 'everyday-replies', name: 'Everyday replies', blurb: 'The answers you type most often.', captions: ['On it', 'No thanks', 'Big mood', 'Sounds good', 'Running late', 'Thank you', 'Be right back', 'Not today'] },
  { id: 'good-morning', name: 'Good morning to good night', blurb: 'A day in eight stickers.', captions: ['Good morning', 'Coffee first', 'Rise and shine', 'Almost Friday', 'Happy Monday', 'Nap time', 'Sweet dreams', 'Good night'] },
  { id: 'work-from-home', name: 'Work from home', blurb: 'For the group chat with the team.', captions: ['In a meeting', 'Reply all? Why?', 'Deadline mode', 'Lunch break', 'Ship it', 'Needs more coffee', 'Out of office', 'Weekend ahead'] },
  { id: 'friends-banter', name: 'Friends banter', blurb: 'Quick comebacks for friends.', captions: ['Obviously', 'Say less', 'Okay but why', 'I knew it', 'Plot twist', 'For real', 'Hold my coffee', 'Respect'] },
  { id: 'celebrate', name: 'Celebrate', blurb: 'Birthdays, wins and good news.', captions: ['Congrats', 'Happy birthday', 'You did it', 'Cheers', 'Proud of you', 'Let\'s party', 'Well deserved', 'Best day ever'] },
  { id: 'shop-owner', name: 'Small shop pack', blurb: 'Customer chats for a small business.', captions: ['Order packed', 'Thank you', 'New drop', 'Back in stock', 'Shipping today', 'Gift ready', 'Sale ends soon', 'See you soon'] },
];
