// Design Studio: logo templates. Every template is a pure function of `brand` (see SPEC section 7) on a 1000 x 1000 canvas.
//   brand = { name, tagline, initials, palette:{bg,fg,accent,muted,soft}, fonts:{head,body}, iconHint, lockPalette?, lockFonts? }
// Each template has its own considered look (a palette from data/palettes.js and a pairing from data/pairings.js, see `look`).
// A palette chosen by the user (anything other than the editor default) overrides the template palette; fonts the user chose
// (brand.lockFonts or non-default brand.fonts) replace the template fonts. Designs for dark palettes get a colour plate (bg),
// light ones stay transparent. All names (1 to 40 characters, with or without tagline) are fitted by the layout toolkit.
import { T, B, col, row, sp, R, D, RG, I, S, X, put, hair, rectEl, solidEl, iconEl, ellipseEl, resolveLook, widthEm, vm, mix } from './logo-layout.js';
import { newEl } from './model.js';
import { LUX_TEMPLATES } from './templates-logo-luxury-kit.js';
import './templates-logo-luxury.js';
import './templates-logo-luxury-b.js';

export const LOGO_CATS = [
  { id: 'luxury', label: 'Luxury' },
  { id: 'minimalist', label: 'Minimalist' },
  { id: 'wordmark', label: 'Wordmark' },
  { id: 'monogram', label: 'Monogram' },
  { id: 'icon-name', label: 'Icon + name' },
  { id: 'stacked', label: 'Stacked' },
  { id: 'script', label: 'Script' },
  { id: 'bold', label: 'Bold modern' },
  { id: 'vintage', label: 'Vintage' },
  { id: 'playful', label: 'Playful' },
  { id: 'tech', label: 'Tech' },
  { id: 'beauty', label: 'Beauty' },
  { id: 'food', label: 'Food and drink' },
  { id: 'fitness', label: 'Fitness' },
];

const hd = (L, t, o) => T({ f: L.hf, fill: L.P.fg, ...o, t });
const bd = (L, t, o) => T({ f: L.bf, fill: L.P.muted, ...o, t });
const hb = (L, t, o) => B({ f: L.hf, fill: L.P.fg, minW: 400, ...o, t });
// tagline block: null when the brand has none
const tagB = (L, o = {}) => (L.tag ? B({ f: L.bf, fill: L.P.muted, t: L.tag, size: 27, ls: 220, up: true, maxW: 660, maxLines: 2, minSize: 19, ...o }) : null);

export const LOGO_TEMPLATES = [];
function tpl(id, name, cat, tags, look, build) {
  const t = {
    id, name, cat, tags, page: { w: 1000, h: 1000 }, paid: false, look,
    build(brand) { const L = resolveLook(brand, look); const els = build(L) || []; return { bg: L.bg, els }; },
  };
  LOGO_TEMPLATES.push(t);
  return t;
}
const cx = 500;

// =====================================================================================================  MINIMALIST
tpl('min-spaced-caps', 'Spaced Caps', 'minimalist', ['wordmark', 'luxury', 'caps'], { palette: 'ivory-noir', pairing: 'quiet' }, L => {
  const name = hb(L, L.name, { size: 80, w: 400, ls: 300, up: true, maxW: 760, maxLines: 2 });
  return put(col([name, 46, R(64, 3, L.P.accent), L.tag ? 34 : null, tagB(L)])).els;
});

tpl('min-wordmark-dot', 'Lowercase Dot', 'minimalist', ['wordmark', 'modern', 'lowercase'], { palette: 'pearl-graphite', pairing: 'studio' }, L => {
  const blk = hb(L, L.lower, { size: 124, w: 500, ls: -28, maxW: 700, maxLines: 3, minSize: 70 });
  const last = blk.items[blk.items.length - 1];
  const dot = hd(L, '.', { size: blk.size, w: 500, ls: -28, fill: L.P.accent });
  const named = X(blk.w + dot.w, blk.h, (x, y) => [...blk.at(x, y, blk.w, 'center'), ...dot.at(x + (blk.w - last.w) / 2 + last.w - 1, y + (blk.lines - 1) * blk.pitch, dot.w, 'left')]);
  const tag = L.tag ? bd(L, L.tag.toLowerCase(), { size: 30, ls: 20, maxW: 640, mid: 'x' }) : null;
  return put(col([named, tag ? 40 : null, tag])).els;
});

tpl('min-monogram-rule', 'Monogram Rule', 'minimalist', ['monogram', 'serif', 'luxury'], { palette: 'champagne', pairing: 'maison' }, L => {
  const ini = hd(L, L.ini, { size: 220, w: 300, ls: 60, up: true, maxW: 420 });
  const name = hb(L, L.name, { size: 36, w: 400, ls: 380, up: true, maxW: 640, maxLines: 2, f: L.bf, fill: L.P.fg });
  return put(col([ini, 52, R(84, 2, L.P.accent), 40, name, L.tag ? 24 : null, tagB(L, { size: 26, ls: 300 })])).els;
});

tpl('min-icon-above', 'Single Line Icon', 'minimalist', ['icon', 'monoline', 'airy'], { palette: 'harbour', pairing: 'monoline' }, L => {
  const name = hb(L, L.name, { size: 58, w: 300, ls: 280, up: true, maxW: 740, maxLines: 2 });
  return put(col([I(L.icon('lucide:leaf'), 118, L.P.accent, 3.2), 58, name, L.tag ? 28 : null, tagB(L, { size: 26, ls: 300 })])).els;
});

tpl('min-icon-divider', 'Icon and Divider', 'minimalist', ['horizontal', 'icon', 'lockup'], { palette: 'sail', pairing: 'plain' }, L => {
  const name = hb(L, L.name, { size: 66, w: 500, ls: 170, up: true, maxW: 480, maxLines: 3, minSize: 34, align: 'left' });
  const right = col([name, L.tag ? 26 : null, tagB(L, { size: 26, ls: 180, maxW: 480, align: 'left' })], { align: 'left' });
  const h = Math.max(right.h + 40, 130);
  return put(row([I(L.icon('lucide:compass'), 112, L.P.accent, 3), 46, R(2, h, mix(L.P.bg, L.P.fg, .22)), 46, right], { valign: 'middle' })).els;
});

tpl('min-swiss-lockup', 'Swiss Lockup', 'minimalist', ['swiss', 'bold', 'left aligned'], { palette: 'paper-ink', pairing: 'swiss' }, L => {
  const name = hb(L, L.name, { size: 112, w: 700, ls: -25, maxW: 700, maxLines: 2, align: 'left' });
  const tag = L.tag ? B({ f: L.bf, fill: L.P.muted, t: L.tag, size: 36, w: 300, ls: 0, maxW: 700, maxLines: 2, minSize: 20, align: 'left' }) : null;
  return put(col([R(24, 24, L.P.accent, { align: 'left' }), 58, name, tag ? 30 : null, tag], { align: 'left' })).els;
});

tpl('min-underscore', 'Underscore', 'minimalist', ['wordmark', 'left aligned', 'modern'], { palette: 'stone-gold', pairing: 'studio' }, L => {
  const name = hb(L, L.lower, { size: 118, w: 500, ls: -22, maxW: 700, maxLines: 2, align: 'left' });
  return put(col([name, 44, R(100, 6, L.P.accent, { align: 'left' }), L.tag ? 28 : null, tagB(L, { size: 30, ls: 40, up: false, align: 'left', maxW: 640 })], { align: 'left' })).els;
});

tpl('min-corner-frame', 'Corner Frame', 'minimalist', ['frame', 'serif', 'classic'], { palette: 'ivory-noir', pairing: 'atelier' }, L => {
  const name = hb(L, L.name, { size: 72, w: 400, ls: 150, up: true, maxW: 560, maxLines: 2, minSize: 36 });
  const body = col([name, L.tag ? 30 : null, tagB(L, { size: 26, ls: 300, maxW: 560 })]);
  const g = put(body);
  const padX = 96, padY = 84, x0 = g.x - padX, x1 = g.x + g.w + padX, y0 = g.y - padY, y1 = g.y + g.h + padY, a = 40, t = 2, c = L.P.accent;
  const corners = [
    rectEl(x0, y0, a, t, c), rectEl(x0, y0, t, a, c), rectEl(x1 - a, y0, a, t, c), rectEl(x1 - t, y0, t, a, c),
    rectEl(x0, y1 - t, a, t, c), rectEl(x0, y1 - a, t, a, c), rectEl(x1 - a, y1 - t, a, t, c), rectEl(x1 - t, y1 - a, t, a, c),
  ];
  corners.forEach(e => { e.name = 'Frame corner'; });
  return [...corners, ...g.els];
});

tpl('min-dot-above', 'Dot Above', 'minimalist', ['dot', 'caps', 'serif'], { palette: 'pearl-graphite', pairing: 'grand' }, L => {
  const name = hb(L, L.name, { size: 64, w: 500, ls: 220, up: true, maxW: 760, maxLines: 2 });
  return put(col([D(18, L.P.accent), 48, name, L.tag ? 30 : null, tagB(L, { size: 26, ls: 260 })])).els;
});

tpl('min-horizon', 'Horizon Line', 'minimalist', ['rule', 'caps', 'elegant'], { palette: 'champagne', pairing: 'salon' }, L => {
  const name = hb(L, L.name, { size: 78, w: 400, ls: 240, up: true, maxW: 640, maxLines: 2, minSize: 44 });
  let main;
  if (name.lines === 1) {
    const len = Math.max(40, Math.min(170, (900 - name.w - 96) / 2));
    main = row([R(len, 2, L.P.accent), 48, name, 48, R(len, 2, L.P.accent)], { valign: 'middle' });
  } else main = col([R(120, 2, L.P.accent), 44, name, 44, R(120, 2, L.P.accent)]);
  return put(col([main, L.tag ? 52 : null, tagB(L, { size: 26, ls: 320 })])).els;
});

tpl('min-peaks', 'Quiet Peaks', 'minimalist', ['mark', 'outdoor', 'nature'], { palette: 'moss-bark', pairing: 'sage' }, L => {
  const name = hb(L, L.name, { size: 58, w: 400, ls: 200, up: true, maxW: 740, maxLines: 2 });
  return put(col([S('peaks', 128, 100, L.P.accent), 54, name, L.tag ? 28 : null, tagB(L, { size: 26, ls: 260 })])).els;
});

tpl('min-leaf-serif', 'Leaf and Serif', 'minimalist', ['nature', 'lockup', 'friendly'], { palette: 'fern', pairing: 'bloom' }, L => {
  const name = hb(L, L.name, { size: 104, w: 400, ls: -10, maxW: 560, maxLines: 2, minSize: 48, align: 'left' });
  const lock = row([S('leaf', 86, 86, L.P.accent), 30, name], { valign: 'middle' });
  return put(col([lock, L.tag ? 40 : null, tagB(L, { size: 30, ls: 60, up: false, maxW: 640, w: 400 })])).els;
});

tpl('min-big-initial', 'Big Initial', 'minimalist', ['monogram', 'editorial', 'serif'], { palette: 'ivory-noir', pairing: 'journal' }, L => {
  const letter = hd(L, Array.from(L.ini)[0] || 'A', { size: 400, w: 400, up: true, fill: L.P.fg });
  const right = col([hb(L, L.name, { f: L.bf, size: 46, w: 500, ls: 220, up: true, maxW: 400, maxLines: 3, minSize: 24, align: 'left' }), L.tag ? 22 : null, tagB(L, { size: 26, ls: 180, maxW: 400, align: 'left' }), 30, R(70, 3, L.P.accent, { align: 'left' })], { align: 'left' });
  return put(row([letter, 44, right], { valign: 'bottom' })).els;
});

tpl('min-stacked-lower', 'Stacked Lowercase', 'minimalist', ['stacked', 'lowercase', 'left aligned'], { palette: 'mauve-dust', pairing: 'airy' }, L => {
  const blk = hb(L, L.lower, { size: 150, w: 300, ls: -20, maxW: 700, maxLines: 3, minSize: 70, align: 'left' });
  const last = blk.items[blk.items.length - 1];
  const dot = hd(L, '.', { size: blk.size, w: 300, ls: -20, fill: L.P.accent });
  const withDot = X(blk.w + dot.w, blk.h, (x, y) => [...blk.at(x, y, blk.w, 'left'), ...dot.at(x + last.w, y + (blk.lines - 1) * blk.pitch, dot.w, 'left')]);
  withDot.self = 'left';
  return put(col([withDot, L.tag ? 46 : null, tagB(L, { size: 30, ls: 60, up: false, w: 400, maxW: 640, align: 'left' })], { align: 'left' })).els;
});

tpl('min-asterisk', 'Asterisk', 'minimalist', ['wordmark', 'modern', 'mark'], { palette: 'warm-grey', pairing: 'swiss' }, L => {
  const name = hb(L, L.name, { size: 132, w: 600, ls: -32, maxW: 640, maxLines: 2, minSize: 64 });
  const m = Math.max(28, name.size * .36);
  return put(col([row([name, 8, S('asterisk', m, m, L.P.accent)], { valign: 'top' }), L.tag ? 44 : null, tagB(L, { size: 30, ls: 40, up: false, maxW: 640 })])).els;
});

tpl('min-slash-initials', 'Slash Initials', 'minimalist', ['monogram', 'initials', 'modern'], { palette: 'slate', pairing: 'quiet' }, L => {
  const chars = Array.from(L.ini);
  const a = hd(L, chars[0] || 'A', { size: 200, w: 300, up: true });
  const cap = a.h;
  let mono;
  if (chars.length > 1) {
    const b = hd(L, chars.slice(1).join(''), { size: 200, w: 300, up: true });
    const slash = X(cap * .34, cap, (x, y) => [rectEl(x + cap * .17 - 1.5, y - cap * .06, 3, cap * 1.12, L.P.accent, { rot: 17, n: 'Slash' })]);
    mono = row([a, 44, slash, 44, b], { valign: 'middle' });
  } else mono = row([a, 14, D(26, L.P.accent)], { valign: 'bottom' });
  const name = hb(L, L.name, { size: 30, w: 400, ls: 420, up: true, maxW: 640, maxLines: 2, minSize: 16, f: L.bf });
  return put(col([mono, 62, name, L.tag ? 22 : null, tagB(L, { size: 26, ls: 300 })])).els;
});

tpl('min-vesica', 'Vesica Mark', 'minimalist', ['mark', 'wellness', 'geometric'], { palette: 'lagoon', pairing: 'sage' }, L => {
  const name = hb(L, L.name, { size: 56, w: 400, ls: 220, up: true, maxW: 740, maxLines: 2 });
  return put(col([S('vesica-frame', 76, 118, L.P.accent), 54, name, L.tag ? 26 : null, tagB(L, { size: 26, ls: 280 })])).els;
});

tpl('min-italic-serif', 'Italic Serif', 'minimalist', ['italic', 'serif', 'elegant'], { palette: 'rosewater', pairing: 'calm' }, L => {
  const name = hb(L, L.name, { size: 130, w: 400, it: true, ls: -10, maxW: 740, maxLines: 2, minSize: 60 });
  return put(col([name, 52, R(44, 2, L.P.accent), L.tag ? 28 : null, tagB(L, { size: 26, ls: 340, w: 300 })])).els;
});

tpl('min-rule-sandwich', 'Rule Sandwich', 'minimalist', ['rules', 'caps', 'framed'], { palette: 'warm-grey', pairing: 'plain' }, L => {
  const name = hb(L, L.name, { size: 62, w: 500, ls: 260, up: true, maxW: 640, maxLines: 2, minSize: 34 });
  const W = Math.max(380, Math.min(840, name.w + 140));
  return put(col([R(W, 2, L.P.fg), 54, name, 54, R(W, 2, L.P.fg), L.tag ? 36 : null, tagB(L, { size: 26, ls: 320 })])).els;
});

tpl('min-grid-offset', 'Grid Offset', 'minimalist', ['swiss', 'asymmetric', 'modern'], { palette: 'paper-ink', pairing: 'plain' }, L => {
  const name = hb(L, L.name, { size: 88, w: 600, ls: 10, maxW: 720, maxLines: 2, align: 'left' });
  return put(col([name, 34, R(name.w, 2, L.P.fg, { align: 'left' }), L.tag ? 24 : null, tagB(L, { size: 27, ls: 200, maxW: name.w, align: 'right' })], { align: 'left' })).els;
});

tpl('min-arch-monogram', 'Arch Monogram', 'minimalist', ['monogram', 'arch', 'serif'], { palette: 'greige-bronze', pairing: 'maison' }, L => {
  const aw = 158, ah = 210;
  const ini = hd(L, L.ini, { size: 92, w: 300, ls: 80, up: true, maxW: 110 });
  const arch = X(aw, ah, (x, y) => [solidEl('frame-arch', x, y, aw, ah, L.P.accent, { n: 'Arch' }), ...ini.at(x, y + ah * .56 - ini.h / 2, aw, 'center')]);
  const name = hb(L, L.name, { size: 32, w: 400, ls: 380, up: true, maxW: 700, maxLines: 2, minSize: 16, f: L.bf });
  return put(col([arch, 50, name, L.tag ? 22 : null, tagB(L, { size: 26, ls: 300 })])).els;
});

tpl('min-diamond-divider', 'Diamond Divider', 'minimalist', ['divider', 'caps', 'classic'], { palette: 'sand-olive', pairing: 'reserve' }, L => {
  const name = hb(L, L.name, { size: 70, w: 400, ls: 200, up: true, maxW: 760, maxLines: 2 });
  return put(col([name, 38, S('div-diamond', 280, 28, L.P.accent), L.tag ? 30 : null, tagB(L, { size: 26, ls: 280 })])).els;
});

tpl('min-outline-initials', 'Outline Initials', 'minimalist', ['monogram', 'outline', 'modern'], { palette: 'pearl-graphite', pairing: 'plain' }, L => {
  const ini = T({ f: L.hf, t: L.ini, size: 250, w: 600, ls: 30, up: true, maxW: 560, fill: '#00000000', stroke: { color: L.P.fg, w: 3 } });
  const name = hb(L, L.name, { size: 32, w: 500, ls: 360, up: true, maxW: 700, maxLines: 2, minSize: 16, f: L.bf });
  return put(col([ini, 56, name, L.tag ? 22 : null, tagB(L, { size: 26, ls: 280 })])).els;
});

tpl('min-sun-horizon', 'Sun Horizon', 'minimalist', ['mark', 'sun', 'warm'], { palette: 'sand-olive', pairing: 'sage' }, L => {
  const name = hb(L, L.name, { size: 58, w: 400, ls: 220, up: true, maxW: 740, maxLines: 2 });
  return put(col([S('sun-half', 124, 124, L.P.accent), 40, name, L.tag ? 26 : null, tagB(L, { size: 26, ls: 260 })])).els;
});

tpl('min-crescent', 'Crescent', 'minimalist', ['mark', 'night', 'wellness'], { palette: 'pearl-graphite', pairing: 'airy' }, L => {
  const name = hb(L, L.lower, { size: 96, w: 300, ls: 40, maxW: 700, maxLines: 2, minSize: 48 });
  return put(col([S('crescent', 90, 90, L.P.accent), 52, name, L.tag ? 30 : null, tagB(L, { size: 30, ls: 80, up: false })])).els;
});

tpl('min-weight-contrast', 'Weight Contrast', 'minimalist', ['wordmark', 'two weights', 'modern'], { palette: 'navy-mono', pairing: 'plain' }, L => {
  const ws = L.words, ls = 120, gapEm = .3;
  const k = ws.length > 2 && widthEm(L.hf, 400, false, L.name, ls, true) * 86 > 800 ? Math.ceil(ws.length / 2) : 1;
  const first = (ws.slice(0, k).join(' ')) || L.name, rest = ws.slice(k).join(' ');
  const e1 = widthEm(L.hf, 700, false, first, ls, true), e2 = rest ? widthEm(L.hf, 300, false, rest, ls, true) : 0;
  let main;
  if (k > 1) {
    const size = Math.min(76, 740 / Math.max(e1, e2));
    main = col([hd(L, first, { size, w: 700, ls, up: true }), size * .42, hd(L, rest, { size, w: 300, ls, up: true })]);
  } else {
    const tot = e1 + e2 + (rest ? gapEm : 0), size = Math.min(155, Math.max(Math.min(86, 760 / tot), 400 / tot));
    const a = hd(L, first, { size, w: 700, ls, up: true }), b = rest ? hd(L, rest, { size, w: 300, ls, up: true }) : null;
    main = row([a, b ? size * gapEm : null, b], { valign: 'top' });
  }
  return put(col([main, 44, R(56, 3, L.P.accent), L.tag ? 30 : null, tagB(L, { size: 26, ls: 300 })])).els;
});

export const MINIMALIST_COUNT = LOGO_TEMPLATES.length;

// =====================================================================================================  helpers for the rest
// centre `it` inside the box (x, y, W, H)
const centreIn = (it, x, y, W, H, dx = 0, dy = 0) => (it.kind === 'text' || it.kind === 'block'
  ? it.at(x + dx, y + (H - it.h) / 2 + dy, W, 'center')
  : it.at(x + (W - it.w) / 2 + dx, y + (H - it.h) / 2 + dy, it.w, 'left'));
// `top` drawn over `base`, both centred on the same point
const over = (base, top, dx = 0, dy = 0) => X(base.w, base.h, (x, y) => [...base.at(x, y, base.w, 'center'), ...centreIn(top, x, y, base.w, base.h, dx, dy)]);
const leftCol = (list) => col(list, { align: 'left' });

// =====================================================================================================  WORDMARK
tpl('wm-bold-swoosh', 'Bold Swoosh', 'wordmark', ['bold', 'underline', 'modern'], { palette: 'sail', pairing: 'saas' }, L => {
  const name = hb(L, L.name, { size: 126, w: 800, ls: -24, maxW: 760, maxLines: 2, minSize: 56 });
  return put(col([name, 18, S('brush-underline', Math.min(name.w * .8, 620), 24, L.P.accent), L.tag ? 38 : null, tagB(L, { size: 26, ls: 160, w: 500 })])).els;
});

tpl('wm-serif-classic', 'Classic Serif', 'wordmark', ['serif', 'heritage', 'trusted'], { palette: 'navy-mono', pairing: 'heritage' }, L => {
  const name = hb(L, L.name, { size: 116, w: 700, ls: -6, maxW: 780, maxLines: 2, minSize: 52 });
  const tag = L.tag ? B({ f: L.bf, fill: L.P.accent, t: L.tag, size: 34, it: true, ls: 10, maxW: 700, maxLines: 2, minSize: 20 }) : null;
  return put(col([name, tag ? 38 : null, R(120, 2, L.P.accent), tag ? 30 : null, tag])).els;
});

tpl('wm-condensed', 'Tall Condensed', 'wordmark', ['bold', 'condensed', 'headline'], { palette: 'signal', pairing: 'poster' }, L => {
  const name = hb(L, L.name, { size: 210, w: 400, ls: 20, up: true, maxW: 780, maxLines: 2, minSize: 90 });
  return put(col([name, 30, R(name.w, 12, L.P.accent), L.tag ? 36 : null, tagB(L, { size: 28, ls: 360, w: 500, maxW: name.w })])).els;
});

tpl('wm-rounded-lower', 'Soft Lowercase', 'wordmark', ['friendly', 'rounded', 'lowercase'], { palette: 'peach-fuzz', pairing: 'bubble' }, L => {
  const name = hb(L, L.lower, { size: 150, w: 700, ls: -10, maxW: 740, maxLines: 2, minSize: 64 });
  return put(col([name, L.tag ? 36 : null, tagB(L, { size: 32, ls: 20, up: false, w: 400 })])).els;
});

// =====================================================================================================  MONOGRAM
tpl('mono-ring', 'Ring Monogram', 'monogram', ['monogram', 'ring', 'serif'], { palette: 'ivory-noir', pairing: 'atelier' }, L => {
  const ini = hd(L, L.ini, { size: 130, w: 400, ls: 40, up: true, maxW: 200 });
  const ring = over(RG(300, L.P.accent, 3), ini);
  const name = hb(L, L.name, { size: 38, w: 400, ls: 300, up: true, maxW: 700, maxLines: 2, minSize: 20, f: L.bf });
  return put(col([ring, 52, name, L.tag ? 22 : null, tagB(L, { size: 26, ls: 260 })])).els;
});

tpl('mono-tile', 'Tile Monogram', 'monogram', ['monogram', 'tile', 'lockup'], { palette: 'sail', pairing: 'plain' }, L => {
  const ini = hd(L, L.ini, { size: 82, w: 600, ls: 20, up: true, maxW: 118, fill: L.P.bg });
  const tile = over(R(160, 160, L.P.fg, { radius: 24 }), ini);
  const right = col([hb(L, L.name, { size: 62, w: 600, ls: 60, maxW: 480, maxLines: 2, minSize: 30, align: 'left' }), L.tag ? 20 : null, tagB(L, { size: 26, ls: 160, maxW: 480, align: 'left' })], { align: 'left' });
  return put(row([tile, 44, right], { valign: 'middle' })).els;
});

tpl('mono-bars', 'Bar Monogram', 'monogram', ['monogram', 'bold', 'geometric'], { palette: 'navy-mono', pairing: 'gridiron' }, L => {
  const ini = hd(L, L.ini, { size: 250, w: 800, ls: 10, up: true, maxW: 500 });
  const W = Math.max(ini.w + 80, 300);
  const name = hb(L, L.name, { size: 38, w: 600, ls: 300, up: true, maxW: 700, maxLines: 2, minSize: 20, f: L.bf });
  return put(col([R(W, 12, L.P.accent), 46, ini, 46, R(W, 12, L.P.accent), 44, name, L.tag ? 20 : null, tagB(L, { size: 26, ls: 240 })])).els;
});

tpl('mono-script-pair', 'Script Pair', 'monogram', ['monogram', 'script', 'wedding'], { palette: 'rosewater', pairing: 'signature' }, L => {
  const ch = Array.from(L.ini), f = L.own('great-vibes');
  const a = T({ f, t: ch[0] || 'A', size: 330, fill: L.P.fg }), b = ch[1] ? T({ f, t: ch[1], size: 330, fill: L.P.accent, opacity: .92 }) : null;
  const pair = b ? X(a.w + b.w * .55, Math.max(a.h, b.h) + 70, (x, y) => [...a.at(x, y + 20, a.w, 'left'), ...b.at(x + a.w * .62, y + 40, b.w, 'left')]) : a;
  const name = hb(L, L.name, { size: 34, w: 500, ls: 380, up: true, maxW: 700, maxLines: 2, minSize: 18, f: L.bf });
  return put(col([pair, 56, name, L.tag ? 22 : null, tagB(L, { size: 26, ls: 260 })])).els;
});

// =====================================================================================================  ICON + NAME
tpl('lock-h-clean', 'Icon Lockup', 'icon-name', ['horizontal', 'icon', 'tech'], { palette: 'sail', pairing: 'saas' }, L => {
  const right = col([hb(L, L.name, { size: 96, w: 800, ls: -14, maxW: 560, maxLines: 2, minSize: 42, align: 'left' }), L.tag ? 20 : null, tagB(L, { size: 30, ls: 60, up: false, w: 500, maxW: 560, align: 'left' })], { align: 'left' });
  return put(row([I(L.icon('lucide:sparkles'), 150, L.P.accent, 6), 44, right], { valign: 'middle' })).els;
});

tpl('lock-h-serif', 'Heritage Lockup', 'icon-name', ['horizontal', 'dark', 'serif'], { palette: 'forest-gold', pairing: 'heritage' }, L => {
  const right = col([hb(L, L.name, { size: 92, w: 700, maxW: 560, maxLines: 2, minSize: 40, align: 'left' }), L.tag ? 20 : null, tagB(L, { size: 26, ls: 220, maxW: 560, align: 'left' })], { align: 'left' });
  const h = Math.max(right.h + 30, 150);
  return put(row([I(L.icon('lucide:trees'), 150, L.P.accent, 3.6), 44, R(2, h, mix(L.P.bg, L.P.fg, .3)), 44, right], { valign: 'middle' })).els;
});

tpl('lock-h-bubble', 'Bubble Lockup', 'icon-name', ['horizontal', 'friendly', 'rounded'], { palette: 'mint-cream', pairing: 'sunny' }, L => {
  const disc = over(D(170, L.P.accent), I(L.icon('lucide:smile'), 96, L.P.bg, 4.4));
  const right = col([hb(L, L.name, { size: 92, w: 600, maxW: 520, maxLines: 2, minSize: 40, align: 'left' }), L.tag ? 16 : null, tagB(L, { size: 30, ls: 20, up: false, w: 400, maxW: 520, align: 'left' })], { align: 'left' });
  return put(row([disc, 36, right], { valign: 'middle' })).els;
});

// =====================================================================================================  STACKED
tpl('stack-icon-caps', 'Icon over Caps', 'stacked', ['stacked', 'dark', 'luxury'], { palette: 'tide-navy', pairing: 'grand' }, L => {
  const name = hb(L, L.name, { size: 74, w: 500, ls: 160, up: true, maxW: 760, maxLines: 2, minSize: 36 });
  return put(col([I(L.icon('lucide:anchor'), 124, L.P.accent, 3.6), 46, name, L.tag ? 28 : null, tagB(L, { size: 26, ls: 300 })])).els;
});

tpl('stack-icon-heavy', 'Icon over Heavy', 'stacked', ['stacked', 'bold', 'street'], { palette: 'signal', pairing: 'heavyweight' }, L => {
  const name = hb(L, L.name, { size: 112, maxW: 760, maxLines: 2, minSize: 50, ls: -10 });
  return put(col([I(L.icon('lucide:zap'), 120, L.P.accent, 7), 40, name, L.tag ? 24 : null, tagB(L, { size: 30, ls: 80, up: false, w: 500 })])).els;
});

tpl('stack-icon-script', 'Icon over Script', 'stacked', ['stacked', 'script', 'feminine'], { palette: 'petal', pairing: 'boutique' }, L => {
  const name = B({ f: L.own('parisienne'), fill: L.P.fg, t: L.name, size: 150, maxW: 740, maxLines: 2, minSize: 70, mid: 'x', step: 2.7 });
  return put(col([I(L.icon('lucide:flower-2'), 96, L.P.accent, 3), 40, name, L.tag ? 76 : null, tagB(L, { size: 26, ls: 340, w: 400 })])).els;
});

// =====================================================================================================  SCRIPT
tpl('script-signature', 'Signature', 'script', ['script', 'signature', 'luxury'], { palette: 'champagne', pairing: 'signature' }, L => {
  const name = B({ f: L.own('great-vibes'), fill: L.P.fg, t: L.name, size: 200, maxW: 760, maxLines: 2, minSize: 80, step: 1.7 });
  return put(col([name, 56, S('div-scroll', 300, 30, L.P.accent), L.tag ? 30 : null, tagB(L, { size: 26, ls: 400, w: 500 })])).els;
});

tpl('script-allura', 'Fine Script', 'script', ['script', 'wedding', 'elegant'], { palette: 'rosewater', pairing: 'bridal' }, L => {
  const name = B({ f: L.own('allura'), fill: L.P.fg, t: L.name, size: 190, maxW: 760, maxLines: 2, minSize: 80, step: 1.8 });
  return put(col([name, 56, R(Math.min(name.w * .5, 360), 2, L.P.accent), L.tag ? 34 : null, tagB(L, { size: 26, ls: 340, f: L.own('cormorant-garamond'), w: 500, fill: L.P.muted })])).els;
});

tpl('script-retro', 'Retro Script', 'script', ['script', 'retro', 'cafe'], { palette: 'sorbet', pairing: 'cafe' }, L => {
  const name = B({ f: L.own('yellowtail'), fill: L.P.fg, t: L.name, size: 170, maxW: 740, maxLines: 2, minSize: 76, step: 1.9, extra: { rot: -4 } });
  return put(col([name, 40, S('brush-underline', Math.min(name.w * .8, 600), 26, L.P.accent), L.tag ? 40 : null, tagB(L, { size: 26, ls: 300, w: 400 })])).els;
});

// =====================================================================================================  BOLD
tpl('bold-block', 'Colour Block', 'bold', ['bold', 'block', 'street'], { palette: 'signal', pairing: 'heavyweight' }, L => {
  const name = hb(L, L.name, { size: 100, ls: -10, maxW: 620, maxLines: 2, minSize: 46, fill: L.P.bg });
  const plate = over(R(name.w + 130, name.h + 120, L.P.accent), name);
  return put(col([plate, L.tag ? 36 : null, tagB(L, { size: 27, ls: 280, w: 500, maxW: plate.w })])).els;
});

tpl('bold-stacked', 'Heavy Stack', 'bold', ['bold', 'stacked', 'dark'], { palette: 'electric', pairing: 'gridiron' }, L => {
  const blk = hb(L, L.name, { size: 170, w: 800, ls: -30, maxW: 700, maxLines: 3, minSize: 80, align: 'left', step: 1.5 });
  const last = blk.items[blk.items.length - 1];
  const dot = D(Math.max(22, blk.size * .17), L.P.accent);
  const withDot = X(blk.w + blk.size * .08 + dot.w, blk.h, (x, y) => [...blk.at(x, y, blk.w, 'left'), ...dot.at(x + last.w + blk.size * .08, y + blk.h - dot.h, dot.w, 'left')]);
  withDot.self = 'left';
  return put(col([withDot, L.tag ? 44 : null, tagB(L, { size: 30, ls: 20, up: false, w: 500, maxW: 640, align: 'left', fill: L.P.muted })], { align: 'left' })).els;
});

tpl('bold-bar', 'Side Bar', 'bold', ['bold', 'condensed', 'dark'], { palette: 'carbon-ember', pairing: 'impact' }, L => {
  const name = hb(L, L.name, { size: 190, ls: 20, up: true, maxW: 660, maxLines: 2, minSize: 80, align: 'left' });
  const right = leftCol([name, L.tag ? 30 : null, tagB(L, { size: 27, ls: 300, maxW: 660, align: 'left' })]);
  return put(row([R(18, right.h, L.P.accent), 36, right], { valign: 'middle' })).els;
});

// =====================================================================================================  VINTAGE
tpl('vint-dividers', 'Engraved Dividers', 'vintage', ['vintage', 'dark', 'classic'], { palette: 'forest-gold', pairing: 'grand' }, L => {
  const name = hb(L, L.name, { size: 84, w: 600, ls: 180, up: true, maxW: 740, maxLines: 2, minSize: 40 });
  return put(col([S('div-diamond', 340, 34, L.P.accent), 44, name, 44, S('div-diamond', 340, 34, L.P.accent), L.tag ? 34 : null, tagB(L, { size: 26, ls: 340, w: 500 })])).els;
});

tpl('vint-laurel', 'Laurel Wreath', 'vintage', ['vintage', 'dark', 'laurel'], { palette: 'midnight-gold', pairing: 'grand' }, L => {
  const name = hb(L, L.name, { size: 80, w: 600, ls: 160, up: true, maxW: 480, maxLines: 2, minSize: 34 });
  const lh = Math.max(250, name.h + 150), lw = lh * .62;
  const mid = col([name, L.tag ? 26 : null, tagB(L, { size: 26, ls: 300, maxW: 520 })]);
  return put(row([S('laurel', lw, lh, L.P.accent), 34, mid, 34, S('laurel', lw, lh, L.P.accent, { flipX: true })], { valign: 'middle' })).els;
});

// =====================================================================================================  PLAYFUL
tpl('play-blob', 'Blob Splash', 'playful', ['playful', 'blob', 'friendly'], { palette: 'tangerine', pairing: 'sunny' }, L => {
  const name = hb(L, L.name, { size: 118, w: 600, ls: -6, maxW: 500, maxLines: 2, minSize: 50 });
  const blob = over(S('blob-1', Math.max(name.w + 190, 380), name.h + 250, L.P.bg), name);
  return put(col([blob, L.tag ? 20 : null, tagB(L, { size: 30, ls: 20, up: false, w: 500, maxW: 700, fill: L.P.fg })])).els;
});

tpl('play-burst', 'Pop Burst', 'playful', ['playful', 'bold', 'dark'], { palette: 'magenta-pop', pairing: 'arcade' }, L => {
  const name = hb(L, L.name, { size: 138, ls: 10, maxW: 700, maxLines: 2, minSize: 60 });
  const star = S('burst-sharp', Math.max(80, name.size * .7), Math.max(80, name.size * .7), L.P.accent);
  return put(col([row([name, 10, star], { valign: 'top' }), L.tag ? 36 : null, tagB(L, { size: 30, ls: 40, up: false, w: 400, fill: L.P.muted })])).els;
});

tpl('play-wave', 'Wavy Underline', 'playful', ['playful', 'wave', 'soft'], { palette: 'lilac', pairing: 'bubble' }, L => {
  const name = hb(L, L.name, { size: 134, w: 700, maxW: 740, maxLines: 2, minSize: 56 });
  return put(col([name, 30, S('wave', Math.min(name.w * .55, 360), 38, L.P.accent), L.tag ? 34 : null, tagB(L, { size: 30, ls: 20, up: false, w: 400 })])).els;
});

// =====================================================================================================  TECH
tpl('tech-cursor', 'Terminal Cursor', 'tech', ['tech', 'dark', 'developer'], { palette: 'ink-blue', pairing: 'terminal' }, L => {
  const blk = hb(L, L.lower, { size: 112, w: 700, ls: -20, maxW: 680, maxLines: 2, minSize: 60 });
  const last = blk.items[blk.items.length - 1];
  const cur = R(blk.size * .34, Math.max(8, blk.size * .07), L.P.accent);
  const named = X(blk.w + cur.w + 20, blk.h, (x, y) => [...blk.at(x, y, blk.w, 'center'), ...cur.at(x + (blk.w - last.w) / 2 + last.w + blk.size * .1, y + blk.h - cur.h, cur.w, 'left')]);
  const tag = L.tag ? T({ f: L.bf, fill: L.P.muted, t: '// ' + L.tag.toLowerCase(), size: 26, ls: 0, maxW: 700 }) : null;
  return put(col([named, tag ? 44 : null, tag])).els;
});

tpl('tech-hex', 'Hex Mark', 'tech', ['tech', 'dark', 'platform'], { palette: 'graphite-mint', pairing: 'devkit' }, L => {
  const hex = over(S('hexagon-frame', 156, 156, L.P.accent), I(L.icon('lucide:zap'), 62, L.P.accent, 4.6));
  const right = col([hb(L, L.name, { size: 98, w: 700, ls: -14, maxW: 520, maxLines: 2, minSize: 40, align: 'left' }), L.tag ? 16 : null, tagB(L, { size: 30, ls: 0, up: false, maxW: 520, align: 'left', f: 'jetbrains-mono' })], { align: 'left' });
  return put(row([hex, 38, right], { valign: 'middle' })).els;
});

tpl('tech-wide', 'Wide Orbit', 'tech', ['tech', 'dark', 'wide'], { palette: 'deep-sea', pairing: 'orbit' }, L => {
  const name = hb(L, L.name, { size: 66, w: 600, ls: 100, up: true, maxW: 780, maxLines: 2, minSize: 30 });
  return put(col([R(60, 4, L.P.accent), 46, name, L.tag ? 28 : null, tagB(L, { size: 26, ls: 120, f: 'dm-mono', w: 400, maxW: 700 })])).els;
});

// =====================================================================================================  BEAUTY
tpl('beauty-petal', 'Petal Serif', 'beauty', ['beauty', 'petal', 'feminine'], { palette: 'rosewater', pairing: 'atelier' }, L => {
  const name = hb(L, L.name, { size: 112, w: 400, ls: 0, maxW: 760, maxLines: 2, minSize: 52 });
  return put(col([S('petals-6', 124, 124, L.P.accent), 40, name, L.tag ? 30 : null, tagB(L, { size: 26, ls: 360 })])).els;
});

tpl('beauty-flower-line', 'Flower Line', 'beauty', ['beauty', 'spa', 'line'], { palette: 'petal', pairing: 'salon' }, L => {
  const name = hb(L, L.name, { size: 66, w: 400, ls: 260, up: true, maxW: 760, maxLines: 2, minSize: 32 });
  return put(col([I(L.icon('lucide:flower-2'), 110, L.P.accent, 2.8), 44, name, 34, R(56, 2, L.P.accent), L.tag ? 28 : null, tagB(L, { size: 26, ls: 320 })])).els;
});

// =====================================================================================================  FOOD
tpl('food-chef', 'Chef Fat Face', 'food', ['food', 'restaurant', 'bold'], { palette: 'sienna', pairing: 'marquee' }, L => {
  const name = hb(L, L.name, { size: 124, ls: 0, maxW: 740, maxLines: 2, minSize: 56 });
  return put(col([I(L.icon('lucide:chef-hat'), 110, L.P.accent, 4.6), 34, name, L.tag ? 52 : null, tagB(L, { size: 26, ls: 300 })])).els;
});

tpl('food-wheat-script', 'Wheat Script', 'food', ['food', 'bakery', 'script'], { palette: 'sand-olive', pairing: 'vintage' }, L => {
  const name = B({ f: L.own('satisfy'), fill: L.P.fg, t: L.name, size: 168, maxW: 740, maxLines: 2, minSize: 76, mid: 'x', step: 2.7 });
  return put(col([I(L.icon('lucide:wheat'), 96, L.P.accent, 3.2), 30, name, L.tag ? 84 : null, tagB(L, { size: 26, ls: 320, w: 400 })])).els;
});

// =====================================================================================================  FITNESS
tpl('fit-bolt', 'Power Bolt', 'fitness', ['fitness', 'dark', 'sport'], { palette: 'carbon-ember', pairing: 'stadium' }, L => {
  const name = hb(L, L.name, { size: 150, w: 700, ls: 30, up: true, maxW: 560, maxLines: 2, minSize: 70, align: 'left' });
  const right = leftCol([name, L.tag ? 28 : null, tagB(L, { size: 27, ls: 360, maxW: 560, align: 'left' })]);
  return put(row([S('bolt', 96, 132, L.P.accent), 34, right], { valign: 'middle' })).els;
});

tpl('fit-dumbbell', 'Heavy Lift', 'fitness', ['fitness', 'gym', 'bold'], { palette: 'signal', pairing: 'poster' }, L => {
  const name = hb(L, L.name, { size: 200, ls: 30, up: true, maxW: 760, maxLines: 2, minSize: 90 });
  return put(col([I(L.icon('lucide:dumbbell'), 120, L.P.accent, 6), 30, name, L.tag ? 28 : null, tagB(L, { size: 29, ls: 340, w: 500 })])).els;
});

// Luxury designs lead the list (the editor's template panel and the start gallery both show them first). Ids stay stable.
LOGO_TEMPLATES.unshift(...LUX_TEMPLATES);
export const LUXURY_COUNT = LUX_TEMPLATES.length;
export const LOGO_COUNTS = () => ({ total: LOGO_TEMPLATES.length, minimalist: LOGO_TEMPLATES.filter(t => t.cat === 'minimalist').length, luxury: LOGO_TEMPLATES.filter(t => t.cat === 'luxury').length });

// icons that exist in data/icons.js, by industry (checked by studio-test/logo-verify.mjs)
export const INDUSTRY_ICONS = {
  coffee: ['lucide:coffee', 'lucide:croissant', 'lucide:cake-slice', 'lucide:cookie', 'lucide:wheat'],
  fashion: ['lucide:shirt', 'lucide:gem', 'lucide:scissors', 'lucide:handbag', 'lucide:sparkles'],
  beauty: ['lucide:flower-2', 'lucide:sparkles', 'lucide:droplet', 'lucide:heart', 'lucide:rose'],
  fitness: ['lucide:dumbbell', 'lucide:activity', 'lucide:flame', 'lucide:bike', 'lucide:timer'],
  tech: ['lucide:cpu', 'lucide:code-xml', 'lucide:zap', 'lucide:terminal', 'lucide:atom'],
  food: ['lucide:chef-hat', 'lucide:utensils', 'lucide:pizza', 'lucide:salad', 'lucide:wheat'],
  'real estate': ['lucide:house', 'lucide:building-2', 'lucide:key-round', 'lucide:door-open', 'lucide:landmark'],
  legal: ['lucide:scale', 'lucide:gavel', 'lucide:landmark', 'lucide:shield-check', 'lucide:book-open'],
  finance: ['lucide:chart-line', 'lucide:landmark', 'lucide:coins', 'lucide:wallet', 'lucide:trending-up'],
  education: ['lucide:graduation-cap', 'lucide:book-open', 'lucide:school', 'lucide:pencil', 'lucide:lightbulb'],
  health: ['lucide:heart-pulse', 'lucide:stethoscope', 'lucide:cross', 'lucide:pill', 'lucide:hand-heart'],
  travel: ['lucide:plane', 'lucide:compass', 'lucide:map-pin', 'lucide:luggage', 'lucide:globe'],
  pets: ['lucide:paw-print', 'lucide:dog', 'lucide:cat', 'lucide:bone', 'lucide:heart'],
  photography: ['lucide:camera', 'lucide:aperture', 'lucide:image', 'lucide:sun', 'lucide:film'],
  music: ['lucide:music', 'lucide:guitar', 'lucide:headphones', 'lucide:mic-vocal', 'lucide:piano'],
  construction: ['lucide:hammer', 'lucide:wrench', 'lucide:building', 'lucide:ruler', 'lucide:warehouse'],
  ecommerce: ['lucide:shopping-bag', 'lucide:store', 'lucide:package-open', 'lucide:tag', 'lucide:truck'],
  kids: ['lucide:baby', 'lucide:puzzle', 'lucide:smile', 'lucide:star', 'lucide:rainbow'],
  wellness: ['lucide:leaf', 'lucide:flower-2', 'lucide:sprout', 'lucide:moon-star', 'lucide:waves'],
  consulting: ['lucide:briefcase', 'lucide:target', 'lucide:handshake', 'lucide:lightbulb', 'lucide:compass'],
};
// 3 to 6 icon ids for an industry word (matches loosely: 'Coffee shop', 'real-estate', 'Photography studio'); falls back to a general set
export function suggestIcons(industry) {
  const k = String(industry || '').toLowerCase().replace(/[-_]/g, ' ').trim();
  if (INDUSTRY_ICONS[k]) return INDUSTRY_ICONS[k].slice();
  const hit = Object.keys(INDUSTRY_ICONS).find(i => k.includes(i) || (k && i.includes(k)));
  if (hit) return INDUSTRY_ICONS[hit].slice();
  const alias = { cafe: 'coffee', bakery: 'coffee', restaurant: 'food', salon: 'beauty', spa: 'wellness', yoga: 'wellness', gym: 'fitness', software: 'tech', saas: 'tech', app: 'tech', property: 'real estate', law: 'legal', lawyer: 'legal', bank: 'finance', accounting: 'finance', school: 'education', tutor: 'education', clinic: 'health', dental: 'health', doctor: 'health', hotel: 'travel', tour: 'travel', vet: 'pets', dog: 'pets', photo: 'photography', band: 'music', studio: 'photography', builder: 'construction', plumb: 'construction', shop: 'ecommerce', store: 'ecommerce', baby: 'kids', toy: 'kids', coach: 'consulting', agency: 'consulting', clothing: 'fashion', boutique: 'fashion', makeup: 'beauty', hair: 'beauty' };
  const a = Object.keys(alias).find(w => k.includes(w));
  return INDUSTRY_ICONS[a ? alias[a] : 'consulting'].slice();
}
