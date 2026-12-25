// Design Studio: social post templates (portrait 4:5, square, link post 1.91:1, X post 16:9 and pin 2:3).
// Built with the layout kit in pages-print.js, so each one lays itself out again for every size in POST_PAGES.
// Sample copy is fictional; testimonial layouts carry instructions instead of invented praise. Every text and photo slot is editable.
import { defineTemplate, mix, alpha, measure, POST_PAGES } from './pages-print.js';

// ---------------------------------------------------------------- small drawing helpers (also used by the story and banner templates)
// A free path in page coordinates (absolute M L Q C Z only) placed as one editable shape.
export function shape(B, d, fill, o = {}) {
  const tk = d.match(/[MLQCZ]|-?\d+(?:\.\d+)?/g) || [], nums = tk.filter(t => !/[A-Z]/.test(t)).map(Number);
  const xs = nums.filter((v, i) => i % 2 === 0), ys = nums.filter((v, i) => i % 2 === 1);
  const x = Math.min(...xs), y = Math.min(...ys), w = Math.max(1, Math.max(...xs) - x), hh = Math.max(1, Math.max(...ys) - y);
  let i = 0; const out = tk.map(t => /[A-Z]/.test(t) ? t : (i++ % 2 === 0 ? ((+t - x) / w * 100).toFixed(2) : ((+t - y) / hh * 100).toFixed(2))).join(' ');
  return B.rect(x, y, w, hh, fill, { ...o, kind: 'path', d: out, bleed: false });
}
const n1 = v => Math.round(v * 10) / 10;
export const poly = (B, pts, fill, o) => shape(B, 'M' + pts.map(p => `${n1(p[0])} ${n1(p[1])}`).join('L') + 'Z', fill, o);
// Straight line between two points, drawn as a thin rotated bar.
export function seg(B, x1, y1, x2, y2, color, w, o = {}) {
  const L = Math.hypot(x2 - x1, y2 - y1); return B.rect((x1 + x2) / 2 - L / 2, (y1 + y2) / 2 - w / 2, L, w, color, { name: 'Line', ...o, bleed: false, rot: Math.atan2(y2 - y1, x2 - x1) * 180 / Math.PI });
}
// One text that grows until it fills the rectangle (one line unless o.lines says more).
export const big = (B, r, t, o = {}) => B.stack(r, [{ size: 200, min: 12, maxLines: o.lines || 1, role: 'head', lh: 1, ...o, t }], { align: o.align || 'left', valign: o.valign || 'middle', gap: 0, grow: o.grow || 5, fill: .99, minK: .1 });
// Repeatable pseudo-random numbers, so a template always builds the same picture.
export const rnd = seed => { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; };
export const dashes = (B, x, y, len, color, w, o = {}) => { const st = o.step || w * 6, n = Math.floor(len / st); for (let i = 0; i < n; i++) o.vertical ? B.rect(x - w / 2, y + i * st + st * .2, w, st * .55, color, { name: 'Dash', bleed: false }) : B.rect(x + i * st + st * .2, y - w / 2, st * .55, w, color, { name: 'Dash', bleed: false }); };
const cut = s => String(s).split('|');
// Break points of a text at a size and width, as the widths of its lines (used to draw a highlighter exactly under the words).
export function lineWidths(text, size, o) {
  const out = []; let cur = '';
  for (const wd of String(text).split(/\s+/)) { const next = cur ? cur + ' ' + wd : wd; if (cur && measure(next, size, { ...o, w: o.w }).lines > 1) { out.push(cur); cur = wd; } else cur = next; }
  if (cur) out.push(cur); return out.map(t => measure(t, size, { ...o, w: 1e9 }).w);
}
// Even out wrapped text: narrow each multi-line box as far as it goes without adding a line, so no line is left with one lonely word.
export function tidy(B) {
  for (const e of B.els) {
    if (e.type !== 'text' || e.fit === 'shrink' || e.rot || e.curve || /^Art:/.test(e.name) || e.name === 'Page text' || e.text.includes('\n')) continue;
    const o = { font: e.font, weight: e.weight, ls: e.ls, upper: e.upper, lh: e.lh }, m = measure(e.text, e.size, { ...o, w: e.w }); if (m.lines < 2) continue;
    let lo = Math.max(e.w * .45, m.maxWord * 1.03), hi = e.w; if (lo >= hi) continue;
    for (let i = 0; i < 12; i++) { const mid = (lo + hi) / 2; if (measure(e.text, e.size, { ...o, w: mid }).lines <= m.lines) hi = mid; else lo = mid; }
    const nw = Math.min(e.w, hi * (e.weight > 700 ? 1.09 : 1.02)); if (e.align === 'center') e.x = n1(e.x + (e.w - nw) / 2); else if (e.align === 'right') e.x = n1(e.x + e.w - nw); e.w = n1(nw);
  }
}

export const POST_CATS = [
  { id: 'sale', label: 'Sale and offers' },
  { id: 'product', label: 'Products' },
  { id: 'quote', label: 'Quotes' },
  { id: 'testimonial', label: 'Testimonials' },
  { id: 'event', label: 'Events' },
  { id: 'tips', label: 'Tips and lists' },
  { id: 'business', label: 'Business news' },
  { id: 'giveaway', label: 'Giveaways' },
  { id: 'food', label: 'Food and drink' },
  { id: 'fitness', label: 'Fitness' },
  { id: 'realestate', label: 'Real estate' },
  { id: 'beauty', label: 'Beauty' },
  { id: 'travel', label: 'Travel' },
  { id: 'coaching', label: 'Coaching' },
  { id: 'holiday', label: 'Holidays' },
  { id: 'media', label: 'Podcast and video' },
];

const D = [];
const T = def => D.push(defineTemplate({ page: 'portrait-post', ...def, layout(B, C, K, F) { if (B.mode === 'l') B.s = B.H / 820; def.layout(B, C, K, F); tidy(B); } }, 'post', POST_PAGES));

// ---------------------------------------------------------------- SALE
T({
  id: 'swing-tag-sale', name: 'Swing Tag Sale', cat: 'sale', tags: ['sale', 'discount', 'fashion', 'tag', 'percent off', 'shop'],
  colors: { bg: '#A81C3A', fg: '#7C0D26', accent: '#A81C3A', muted: '#7C0D26', soft: '#F8CDD5' },
  fonts: { head: { font: 'anton', weight: 400, ls: -5, upper: false, lh: .95 }, body: { font: 'league-spartan', weight: 500, lh: 1.15 } },
  content: { headline: 'off the whole spring rack', subline: 'Coats, dresses and knitwear. Ends Sunday at 6pm.', tag: '40%' },
  layout(B, C, K) {
    B.setBg(C.bg);
    const l = B.mode === 'l', i = B.m * .7, x = i, y = i, w = B.W - i * 2, h = B.H - i * 2, c = Math.min(w, h) * .17, hr = B.u(30);
    if (l) poly(B, [[x + c, y], [x + w, y], [x + w, y + h], [x + c, y + h], [x, y + h - c], [x, y + c]], C.soft, { name: 'Tag' });
    else poly(B, [[x + c, y], [x + w - c, y], [x + w, y + c], [x + w, y + h], [x, y + h], [x, y + c]], C.soft, { name: 'Tag' });
    const hx = l ? x + hr * 2.4 : B.W / 2, hy = l ? B.H / 2 : y + hr * 2.4;
    B.ellipse(hx - hr * 1.6, hy - hr * 1.6, hr * 3.2, hr * 3.2, mix(C.soft, C.accent, .35), { name: 'Eyelet' });
    B.ellipse(hx - hr, hy - hr, hr * 2, hr * 2, C.bg, { name: 'Hole' });
    if (l) seg(B, -10, hy - hr * 1.2, hx, hy, '#FFFFFF', B.u(7), { name: 'String' }); else seg(B, hx + hr * 1.6, -10, hx, hy, '#FFFFFF', B.u(7), { name: 'String' });
    const p = B.u(56);
    if (l) {
      const tx = x + c + hr * 2, tw = x + w - p - tx;
      big(B, { x: tx, y: y + p * .6, w: tw * .56, h: h - p * 1.2 }, K.tag, { fill: C.accent });
      B.stack({ x: tx + tw * .61, y: y + p, w: tw * .39, h: h - p * 2 }, [{ t: K.headline, role: 'body', size: 74, weight: 700, fill: C.fg, maxLines: 4, lh: 1 }, { t: K.subline, size: 37, fill: C.fg, mt: 24, maxLines: 4 }], { valign: 'middle', grow: 1.15 });
    } else {
      const top = hy + hr * 2, bh = h * (B.mode === 's' ? .3 : .3);
      big(B, { x: x + p, y: top, w: w - p * 2, h: y + h - bh - top - p * .4 }, K.tag, { fill: C.accent, align: 'center' });
      B.stack({ x: x + p, y: y + h - bh - p * .3, w: w - p * 2, h: bh - p * .4 }, [{ t: K.headline, role: 'body', size: 82, weight: 700, fill: C.fg, maxLines: 2, lh: 1 }, { t: K.subline, size: 40, fill: C.fg, mt: 20, maxLines: 2 }], { align: 'center', valign: 'middle', grow: 1.1 });
    }
  },
});

T({
  id: 'itemized-receipt', name: 'Itemized Receipt', cat: 'sale', tags: ['sale', 'receipt', 'price list', 'savings', 'shop'],
  colors: { bg: '#0E6B4F', fg: '#10241D', accent: '#C9372C', muted: '#4A5C55', soft: '#FFFFFF' },
  fonts: { head: { font: 'space-mono', weight: 700, lh: 1.05, ls: -30 }, body: { font: 'space-mono', weight: 400, lh: 1.25, ls: -10 } },
  content: { headline: 'The sale, itemized', details: ['Linen shirt|$48|$34', 'Canvas tote|$62|$45', 'Wool socks, 3|$30|$20'], total: 'You keep|$41', subline: 'Fernside Supply, all week in store and online' },
  layout(B, C, K) {
    B.setBg(C.bg);
    const l = B.mode === 'l', pw = l ? B.W * .5 : B.W * .8, px = l ? B.W - pw - B.m : (B.W - pw) / 2, pb = B.H - B.m * 1.1, z = pw / 22;
    let d = `M${n1(px)} -20L${n1(px + pw)} -20L${n1(px + pw)} ${n1(pb)}`; for (let i = 21; i >= 0; i--) d += `L${n1(px + z * (i + .5))} ${n1(pb + z * .75)}L${n1(px + z * i)} ${n1(pb)}`;
    shape(B, d + 'Z', C.soft, { name: 'Receipt paper', shadow: { x: 0, y: B.u(14), blur: B.u(30), color: '#00000040' } });
    const p = pw * .085, ix = px + p, iw = pw - p * 2;
    if (l) B.stack({ x: B.x0, y: B.y0, w: px - B.x0 - B.m, h: B.ch }, [{ t: K.headline, role: 'head', size: 96, fill: '#FFFFFF', maxLines: 4 }, { t: K.subline, size: 36, fill: '#DDF3EA', mt: 28, maxLines: 4 }], { valign: 'middle', grow: 1.1 });
    let y = l ? B.m * .8 : B.m * .9;
    if (!l) { const r = B.stack({ x: ix, y, w: iw, h: B.H * .2 }, [{ t: K.headline, role: 'head', size: 92, fill: C.fg, maxLines: 2 }], { grow: 1.1 }); y = r.bottom + B.u(34); }
    const bar = B.u(l ? 70 : 78), foot = l ? 0 : B.u(74), rowsH = pb - y - bar - foot - B.u(l ? 40 : 60), rh = rowsH / (K.details.length + 1), fs = Math.min(rh * .42, iw * .058);
    K.details.forEach((s, i) => {
      const [a, o, n] = cut(s), ry = y + rh * i; dashes(B, ix, ry, iw, C.muted, B.u(3), { step: B.u(16) });
      B.txt(a, ix, ry + rh * .5 - fs * .62, iw * .52, { size: fs, fill: C.fg, maxLines: 1 });
      B.txt(o, ix + iw * .52, ry + rh * .5 - fs * .62, iw * .2, { size: fs, fill: C.muted, align: 'right', maxLines: 1 });
      B.rect(ix + iw * .72 - fs * 1.95, ry + rh * .5, fs * 2.05, Math.max(2, fs * .06), C.accent, { name: 'Strike', bleed: false });
      B.txt(n, ix + iw * .76, ry + rh * .5 - fs * .62, iw * .24, { size: fs, weight: 700, fill: C.fg, align: 'right', maxLines: 1 });
    });
    const ty = y + rh * K.details.length, [a, b] = cut(K.total), tf = Math.min(rh * .56, iw * .088);
    B.rect(ix, ty, iw, B.u(6), C.fg, { name: 'Total rule', bleed: false });
    B.txt(a, ix, ty + rh * .56 - tf * .6, iw * .62, { size: tf, weight: 700, fill: C.accent, maxLines: 1 }); B.txt(b, ix + iw * .6, ty + rh * .56 - tf * .6, iw * .4, { size: tf, weight: 700, fill: C.accent, align: 'right', maxLines: 1 });
    const r = rnd(41), by = ty + rh + B.u(14); let bx = ix; while (bx < ix + iw - 4) { const w = Math.max(2, iw * (.004 + r() * .012)); B.rect(bx, by, Math.min(w, ix + iw - bx), bar, C.fg, { name: 'Barcode bar', bleed: false }); bx += w + iw * (.005 + r() * .011); }
    if (!l) B.txt(K.subline, ix, by + bar + B.u(18), iw, { size: B.u(31), fill: C.muted, align: 'center', maxLines: 1 });
  },
});

// ---------------------------------------------------------------- PRODUCTS
T({
  id: 'on-the-shelf', name: 'On the Shelf', cat: 'product', tags: ['new arrival', 'product', 'home', 'launch', 'photo'],
  colors: { bg: '#D5E4F0', fg: '#12284B', accent: '#F0562B', muted: '#34496B', soft: '#B7D0E4' },
  fonts: { head: { font: 'fraunces', weight: 600, ls: -25, lh: .98 }, body: { font: 'figtree', weight: 500, lh: 1.25 } },
  content: { headline: 'The Harbor lamp has landed', details: ['Solid oak base', 'Dims to candlelight', 'Two-meter cord'], price: '$64', subline: 'New in' },
  layout(B, C, K) {
    B.setBg(C.bg);
    const l = B.mode === 'l', sq = B.mode === 's', sy = B.H * .9, st = B.u(26);
    const aw = l ? B.W * .34 : B.W * (sq ? .44 : .56), ax = B.x1 - aw, ay = l ? B.m : Math.max(B.H * (sq ? .33 : .3), sy - aw * 1.28), ah = sy - ay;
    B.photo(ax, ay, aw, ah, { mask: 'arch', c1: '#FBE7A8', c2: '#E3A82B', ink: '#4A3000', bleed: false });
    B.rect(0, sy, B.W, st, C.fg, { name: 'Shelf' }); B.rect(0, sy + st, B.W, B.u(12), alpha(C.fg, .18), { name: 'Shelf shadow' });
    const lw = ax - B.x0 - B.m * .7;
    if (l) B.stack({ x: B.x0, y: B.y0, w: lw, h: B.H * .5 }, [{ t: K.headline, role: 'head', size: 118, fill: C.fg, maxLines: 3 }], { grow: 1.1 });
    else B.stack({ x: B.x0, y: B.y0, w: B.cw, h: ay - B.y0 - B.m * .4 }, [{ t: K.headline, role: 'head', size: 128, fill: C.fg, maxLines: B.H / B.W > 1.4 ? 3 : 2 }], { grow: 1.3 });
    const ly = l ? B.H * .6 : ay + ah * .36;
    B.stack({ x: B.x0, y: ly, w: lw, h: sy - ly - B.m * .5 }, K.details.map((t, i) => ({ t, size: 40, fill: C.fg, mt: i ? 16 : 0, maxLines: 2 })), { valign: 'bottom', grow: 1.05 });
    const bd = l ? B.u(190) : B.u(sq ? 200 : 230), bx = ax - bd * .42, by = ay + (l ? B.u(20) : -bd * .12);
    B.ellipse(bx, by, bd, bd, C.accent, { name: 'Price dot' });
    B.stack({ x: bx + bd * .14, y: by + bd * .2, w: bd * .72, h: bd * .6 }, [{ t: K.subline, size: 40, weight: 700, fill: '#1A0A04', maxLines: 1 }, { t: K.price, role: 'head', size: 78, fill: '#1A0A04', mt: 0, maxLines: 1 }], { align: 'center', valign: 'middle', grow: 1.05 });
  },
});

T({
  id: 'whats-inside', name: 'What Is Inside', cat: 'product', tags: ['product feature', 'callouts', 'details', 'anatomy', 'explainer'],
  colors: { bg: '#E3ECE7', fg: '#0F3329', accent: '#D8431F', muted: '#3F5F56', soft: '#BBD3C8' },
  fonts: { head: { font: 'red-hat-display', weight: 700, ls: -25, lh: 1 }, body: { font: 'red-hat-display', weight: 500, lh: 1.25 } },
  content: { headline: 'A day bag that opens flat', details: ['Laptop sleeve|Fits up to 14 inches', 'Dry pocket|Keeps a wet umbrella apart', 'Key loop|Clips inside the seam'], subline: 'The Alder pack, $79' },
  layout(B, C, K) {
    B.setBg(C.bg);
    const l = B.mode === 'l', top = l ? B.y0 : B.y0 + B.ch * .25;
    if (!l) B.stack({ x: B.x0, y: B.y0, w: B.cw, h: B.ch * .23 }, [{ t: K.headline, role: 'head', size: 116, fill: C.fg, maxLines: 2 }], { grow: 1.1 });
    const d = l ? B.H * 1.06 : Math.min(B.H - top - B.m * .3, B.W * .9), cx = l ? B.W * .19 : B.W * .57 - d / 2, cy = l ? B.H * .5 : top + (B.H - top - B.m * .3) * .5;
    B.photo(cx - d / 2, cy - d / 2, d, d, { mask: 'circle', c1: '#8FB6A6', c2: '#2F6B5A', ink: '#FFFFFF', bleed: false });
    const lx = l ? B.W * .53 : B.W * .63, lw = B.x1 - lx, a = l ? { y: B.y0 + B.ch * .42, h: B.ch * .58 } : { y: cy - d * .4, h: d * .8 }, rh = a.h / 3;
    if (l) B.stack({ x: lx, y: B.y0, w: lw, h: B.ch * .36 }, [{ t: K.headline, role: 'head', size: 86, fill: C.fg, maxLines: 2 }], { grow: 1.1 });
    K.details.slice(0, 3).forEach((s, i) => {
      const [t, sub] = cut(s), y = a.y + rh * i, py = y + B.u(22), dx = cx + d * (.2 + (i === 1 ? .1 : 0));
      B.rect(dx, py - B.u(2.5), lx - dx - B.u(18), B.u(5), C.accent, { name: 'Leader line', bleed: false }); B.ellipse(dx - B.u(13), py - B.u(13), B.u(26), B.u(26), C.accent, { name: 'Pointer', stroke: { color: '#FFFFFF', w: B.u(5) } });
      B.stack({ x: lx, y, w: lw, h: rh - B.u(12) }, [{ t, size: 42, weight: 700, fill: C.fg, maxLines: 1 }, { t: sub, size: 37, fill: C.muted, mt: 4, maxLines: 3 }], { grow: 1 });
    });
    if (!l) B.txt(K.subline, lx, B.y1 - B.u(46), lw, { size: B.u(36), weight: 700, fill: C.accent, maxLines: 1 });
  },
});

// ---------------------------------------------------------------- QUOTES
T({
  id: 'one-step-down', name: 'One Step Down', cat: 'quote', tags: ['quote', 'motivation', 'stairs', 'bold', 'yellow'],
  colors: { bg: '#F5B700', fg: '#17140A', accent: '#17140A', muted: '#17140A', soft: '#F5B700' },
  fonts: { head: { font: 'big-shoulders-display', weight: 900, upper: false, ls: -8, lh: .92 }, body: { font: 'big-shoulders-display', weight: 700, lh: 1.1, ls: 10 } },
  content: { headline: 'Do it badly.\nThen do it\nless badly.', subline: 'A note on first drafts' },
  layout(B, C, K) {
    B.setBg(C.bg);
    const lines = String(K.headline).split('\n').slice(0, 4), n = lines.length, l = B.mode === 'l', foot = B.H * (l ? .2 : .17), rh = (B.H - foot - B.m * .4) / n, st = B.W * (l ? .13 : .115);
    const y0 = B.m * .4; let pts = [[0, y0 + rh]];
    for (let i = 1; i < n; i++) pts.push([st * i, y0 + rh * i], [st * i, y0 + rh * (i + 1)]);
    pts.push([B.W, y0 + rh * n], [B.W, B.H], [0, B.H]);
    poly(B, pts, C.fg, { name: 'Stairs' });
    lines.forEach((t, i) => big(B, { x: st * i + B.m * .6, y: y0 + rh * i - rh * .02, w: B.W - st * i - B.m * 1.2, h: rh * .96 }, t, { fill: C.fg, valign: 'bottom', lh: 1.12 }));
    B.txt(K.subline, st * (n - 1) + B.m * .6, B.H - foot * .5 - B.u(26), B.W - st * (n - 1) - B.m * 1.2, { size: B.u(48), fill: C.bg, maxLines: 1 });
  },
});

T({
  id: 'margin-note', name: 'Margin Note', cat: 'quote', tags: ['quote', 'highlighter', 'book', 'reading', 'study'],
  colors: { bg: '#FFFFFF', fg: '#1B2433', accent: '#FF9EC4', muted: '#4B5669', soft: '#DDE3EC' },
  fonts: { head: { font: 'lora', weight: 500, ls: -10, lh: 1.42 }, body: { font: 'lora', weight: 400, lh: 1.3 }, note: { font: 'caveat', weight: 700, lh: 1 } },
  content: { headline: 'Attention is the first thing you give', subline: 'The Quiet Shop, chapter four', note: 'read this twice', before: 'Before the discount, before the speech, there is the way you look up when the door opens.', after: 'Everything after that is easier, and most of it costs nothing at all.' },
  layout(B, C, K) {
    B.setBg(C.bg);
    const l = B.mode === 'l', mg = B.W * (l ? .24 : .17); B.rect(mg, 0, B.u(4), B.H, '#E4572E', { name: 'Margin line' });
    const x = mg + B.m * .6, w = B.W - x - B.m, ps = B.u(l ? 36 : 38), pb = B.txt(K.before, x, B.m * (l ? .7 : 1), w, { size: ps, fill: C.muted, lh: 1.42, name: 'Page text' });
    const pa = measure(K.after, ps, { font: 'lora', lh: 1.42, w }), top = pb.y + pb.h + B.u(24), foot = B.u(l ? 60 : 90), bot = B.H - B.m - foot - pa.h - B.u(20), hs = { x, y: top, w, h: bot - top };
    const at = B.els.length, r = B.stack(hs, [{ t: K.headline, role: 'head', size: 112, fill: C.fg, maxLines: 4 }], { grow: 1.3, valign: 'middle' });
    const e = r.rows[0], lw = lineWidths(K.headline, e.size, { font: e.font, weight: e.weight, ls: e.ls, w: e.w }), n = lw.length, marks = []; e.name = 'Page text';
    for (let i = 0; i < n; i++) marks.push(B.rect(x - B.u(14), e.y + e.size * 1.42 * i + e.size * .3, Math.min(w + B.u(14), lw[i] + B.u(36)), e.size * .92, C.accent, { name: 'Highlighter', bleed: false, radius: B.u(6), rot: i % 2 ? .35 : -.35 }));
    B.els.splice(B.els.length - marks.length, marks.length); B.els.splice(at, 0, ...marks);
    B.txt(K.after, x, bot + B.u(20), w, { size: ps, fill: C.muted, lh: 1.42, name: 'Page text' });
    B.txt(K.subline, x, B.H - B.m - B.u(40), w, { size: B.u(37), fill: C.fg, italic: true, maxLines: 1 });
    const nt = B.txt(K.note, mg * .5 - B.u(300) / 2, (top + bot) / 2, B.u(l ? 330 : 420), { role: 'note', size: B.u(l ? 62 : 76), fill: '#C2310E', align: 'center', rot: -84, maxLines: 1 }); nt.x = n1(mg * .5 - nt.w / 2); nt.y = n1((top + bot) / 2 - nt.h / 2);
  },
});

// ---------------------------------------------------------------- TESTIMONIALS (instructions, never invented praise)
T({
  id: 'said-out-loud', name: 'Said Out Loud', cat: 'testimonial', tags: ['testimonial', 'review layout', 'speech bubble', 'customer', 'quote'],
  colors: { bg: '#F2705B', fg: '#2A1020', accent: '#F2705B', muted: '#5A3A48', soft: '#FFFFFF' },
  fonts: { head: { font: 'baloo-2', weight: 700, ls: -10, lh: 1.05 }, body: { font: 'baloo-2', weight: 600, lh: 1.15 } },
  content: { headline: 'Put your customer\'s own words here, in two short sentences.', subline: 'Customer name', details: ['What they bought or booked'] },
  layout(B, C, K) {
    B.setBg(C.bg);
    const l = B.mode === 'l', x = B.m * .8, y = B.m * .8, w = B.W - x * 2, foot = B.H * (l ? .27 : .2), h = B.H - y - foot - B.m * .5, r = B.u(90), tx = x + w * (l ? .1 : .14), tl = B.u(96);
    shape(B, `M${x + r} ${y}L${x + w - r} ${y}Q${x + w} ${y} ${x + w} ${y + r}L${x + w} ${y + h - r}Q${x + w} ${y + h} ${x + w - r} ${y + h}L${tx + tl * 1.25} ${y + h}L${tx} ${y + h + tl}L${tx + tl * .1} ${y + h}L${x + r} ${y + h}Q${x} ${y + h} ${x} ${y + h - r}L${x} ${y + r}Q${x} ${y} ${x + r} ${y}Z`, C.soft, { name: 'Speech bubble' });
    B.stack({ x: x + B.u(70), y: y + B.u(50), w: w - B.u(140), h: h - B.u(100) }, [{ t: K.headline, role: 'head', size: 124, fill: C.fg, maxLines: l ? 3 : 5 }], { valign: 'middle', grow: 1.3 });
    const ph = foot * .74, px = tx + tl * 1.5, py = B.H - ph - B.m * .55;
    B.photo(px, py, ph, ph, { mask: 'circle', c1: '#FFD9CF', c2: '#B63B2A', ink: '#FFFFFF', bleed: false });
    B.stack({ x: px + ph + B.u(30), y: py, w: B.x1 - px - ph - B.u(30), h: ph }, [{ t: K.subline, role: 'head', size: 58, fill: C.fg, maxLines: 1 }, { t: K.details[0], size: 38, fill: C.fg, mt: 0, maxLines: 1 }], { valign: 'middle', grow: 1.05 });
  },
});

T({
  id: 'thank-you-postcard', name: 'Customer Postcard', cat: 'testimonial', tags: ['testimonial', 'postcard', 'handwritten', 'thank you', 'mail'],
  colors: { bg: '#2E6A9E', fg: '#14304A', accent: '#D6303A', muted: '#45617A', soft: '#FFFFFF' },
  fonts: { head: { font: 'caveat', weight: 700, lh: 1.05 }, body: { font: 'work-sans', weight: 500, lh: 1.25 } },
  content: { headline: 'Copy a message a customer sent you. Keep the spelling, it sounds like them.', subline: 'Their first name', details: ['Their town', 'Used with permission'] },
  layout(B, C, K) {
    B.setBg(C.bg);
    const l = B.mode === 'l', x = B.m * .7, y = B.m * .7, w = B.W - x * 2, h = B.H - y * 2, st = B.u(26), sw = B.u(54);
    B.rect(x, y, w, h, C.soft, { name: 'Postcard', bleed: false, shadow: { x: 0, y: B.u(12), blur: B.u(28), color: '#00000045' } });
    const n = Math.floor(w / sw), s2 = w / n;
    for (let i = 0; i < n; i++) for (const yy of [y, y + h - st]) { const k = s2 * .22; poly(B, [[x + s2 * i + k, yy], [x + s2 * i + k + s2 * .5, yy], [x + s2 * i + s2 * .5, yy + st], [x + s2 * i, yy + st]], i % 2 ? C.bg : C.accent, { name: 'Airmail stripe' }); }
    const p = B.u(54), iw = w - p * 2, sh = l ? h * .4 : h * .27, sW = sh * .8, sx = x + w - p - sW, sy = y + st + p * .8;
    B.photo(sx, sy, sW, sh, { c1: '#F6C98B', c2: '#D6303A', ink: '#FFFFFF', bleed: false, stroke: { color: C.soft, w: 0 } });
    dashes(B, sx - B.u(9), sy - B.u(9), sW + B.u(18), C.muted, B.u(5), { step: B.u(15) }); dashes(B, sx - B.u(9), sy + sh + B.u(9), sW + B.u(18), C.muted, B.u(5), { step: B.u(15) });
    dashes(B, sx - B.u(9), sy - B.u(9), sh + B.u(18), C.muted, B.u(5), { step: B.u(15), vertical: true }); dashes(B, sx + sW + B.u(9), sy - B.u(9), sh + B.u(18), C.muted, B.u(5), { step: B.u(15), vertical: true });
    const pmx = sx - sh * .3; for (let i = 0; i < 3; i++) B.ring(pmx - sh * (.32 - i * .07), sy + sh * (.18 + i * .07), sh * (.64 - i * .14), sh * (.64 - i * .14), alpha(C.fg, .55), B.u(4), { name: 'Postmark' });
    for (let i = 0; i < 4; i++) B.solid('div-wave', pmx + sh * .1, sy + sh * (.3 + i * .11), sW * .95, B.u(12), alpha(C.fg, .55), { name: 'Cancel mark' });
    if (l) {
      const mw = iw * .56; B.vline(x + p + mw + p * .5, y + st + p, h - st * 2 - p * 2, C.muted, B.u(3));
      B.stack({ x: x + p, y: y + st + p * .7, w: mw, h: h - st * 2 - p * 1.4 }, [{ t: K.headline, role: 'head', size: 92, fill: C.fg, maxLines: 6 }], { valign: 'middle', grow: 1.2 });
      const ax = x + p + mw + p, aw = x + w - p - ax, ay = sy + sh + p * .7, ah = (y + h - st - p * .6 - ay) / 3;
      [K.subline, ...K.details].slice(0, 3).forEach((t, i) => { const fs = Math.min(ah * .56, B.u(i ? 38 : 50)); B.txt(t, ax, ay + ah * (i + 1) - fs * 1.45, aw, { size: fs, role: i ? 'body' : 'head', fill: i === 2 ? C.muted : C.fg, maxLines: 1 }); B.hline(ax, ay + ah * (i + 1) - B.u(4), aw, alpha(C.muted, .6), B.u(3), { bleed: false }); });
    } else {
      const ah = B.u(74), ay = y + h - st - p * .8 - ah * 3, my = sy + sh + p * .8;
      B.stack({ x: x + p, y: my, w: iw, h: ay - my - p * .3 }, [{ t: K.headline, role: 'head', size: 104, fill: C.fg, maxLines: 5 }], { valign: 'middle', grow: 1.25 });
      [K.subline, ...K.details].slice(0, 3).forEach((t, i) => { B.txt(t, x + p, ay + ah * (i + 1) - B.u(i ? 58 : 68), iw, { size: B.u(i ? 36 : 54), role: i ? 'body' : 'head', fill: i === 2 ? C.muted : C.fg, maxLines: 1 }); B.hline(x + p, ay + ah * (i + 1) - B.u(4), iw, alpha(C.muted, .6), B.u(3), { bleed: false }); });
    }
  },
});

// ---------------------------------------------------------------- EVENTS
T({
  id: 'admit-one', name: 'Admit One', cat: 'event', tags: ['event', 'ticket', 'open mic', 'show', 'night out'],
  colors: { bg: '#16235A', fg: '#16235A', accent: '#FFB627', muted: '#16235A', soft: '#FFB627' },
  fonts: { head: { font: 'alfa-slab-one', weight: 400, ls: -5, lh: 1 }, body: { font: 'oswald', weight: 500, lh: 1.15 } },
  content: { headline: 'Open mic at the Boathouse', subline: 'Songs, stories and stand-up. Five minutes each, sign up at the bar.', details: ['Thu 16|September', '7:30pm|Doors', '$5|At the door'] },
  layout(B, C, K) {
    B.setBg(C.bg);
    B.pattern('stars', 0, 0, B.W, B.H, { colors: { bg: C.bg, fg: '#2A3A80', accent: '#2A3A80' }, k: 1.6 });
    const l = B.mode === 'l', x = B.m, y = B.m, w = B.cw, h = B.H - B.m * 2, nr = B.u(44);
    B.rect(x, y, w, h, C.accent, { radius: B.u(18), name: 'Ticket', bleed: false });
    const cut2 = l ? x + w * .7 : y + h * .68;
    if (l) { [y, y + h].forEach(yy => B.ellipse(cut2 - nr, yy - nr, nr * 2, nr * 2, C.bg, { name: 'Notch' })); dashes(B, cut2, y + nr * 1.2, h - nr * 2.4, C.bg, B.u(7), { step: B.u(30), vertical: true }); }
    else { [x, x + w].forEach(xx => B.ellipse(xx - nr, cut2 - nr, nr * 2, nr * 2, C.bg, { name: 'Notch' })); dashes(B, x + nr * 1.2, cut2, w - nr * 2.4, C.bg, B.u(7), { step: B.u(30) }); }
    const p = B.u(58), main = l ? { x: x + p, y: y + p, w: cut2 - x - p * 1.8, h: h - p * 2 } : { x: x + p, y: y + p, w: w - p * 2, h: cut2 - y - p * 1.7 };
    B.stack(main, [{ t: K.headline, role: 'head', size: 150, fill: C.fg, maxLines: l ? 3 : 4 }, { t: K.subline, size: 45, fill: C.fg, mt: 28, maxLines: 4 }], { grow: 1.2, valign: 'middle' });
    const stub = l ? { x: cut2 + p * .8, y: y + p * .8, w: x + w - cut2 - p * 1.6, h: h - p * 1.6 } : { x: x + p, y: cut2 + p * .7, w: w - p * 2, h: y + h - cut2 - p * 1.4 };
    const items = K.details.map(cut), n = items.length;
    items.forEach(([a, b], i) => { const r = l ? { x: stub.x, y: stub.y + stub.h / n * i, w: stub.w, h: stub.h / n } : { x: stub.x + stub.w * [0, .37, .79][i], y: stub.y, w: stub.w * [.35, .4, .21][i], h: stub.h }; B.stack(r, [{ t: a, role: 'head', size: l ? 72 : 62, fill: C.fg, maxLines: 1 }, { t: b, size: 38, fill: C.fg, mt: 4, maxLines: 1 }], { valign: 'middle', grow: 1 }); });
  },
});

T({
  id: 'circle-the-date', name: 'Circle the Date', cat: 'event', tags: ['save the date', 'calendar', 'event', 'reminder', 'month'],
  colors: { bg: '#F3F6FF', fg: '#1B2C7A', accent: '#E02F3C', muted: '#4A5796', soft: '#C9D3F5' },
  fonts: { head: { font: 'dm-sans', weight: 700, ls: -45, lh: .95 }, body: { font: 'dm-sans', weight: 500, lh: 1.2 } },
  content: { headline: 'Keep the 19th free', subline: 'Summer yard party, from 4pm at Orchard Lane', month: 'June', day: '19' },
  layout(B, C, K) {
    B.setBg(C.bg);
    const l = B.mode === 'l', sq = B.mode === 's';
    const g = l ? { x: B.W * .46, y: B.y0, w: B.x1 - B.W * .46, h: B.ch } : { x: B.x0, y: B.y0 + B.ch * (sq ? .4 : .38), w: B.cw, h: B.ch * (sq ? .6 : .62) };
    const t = l ? { x: B.x0, y: B.y0, w: g.x - B.x0 - B.m, h: B.ch } : { x: B.x0, y: B.y0, w: B.cw, h: g.y - B.y0 - B.m * .5 };
    B.stack(t, [{ t: K.headline, role: 'head', size: l ? 122 : 150, fill: C.fg, maxLines: l ? 3 : 2 }, { t: K.subline, size: 42, fill: C.muted, mt: 22, maxLines: 3 }], { grow: 1.15, valign: l ? 'middle' : 'top' });
    const head = g.h * .13; B.txt(K.month, g.x, g.y, g.w, { size: head * .62, role: 'head', fill: C.fg, maxLines: 1 }); B.hline(g.x, g.y + head, g.w, C.fg, B.u(6), { bleed: false });
    const cw = g.w / 7, rh = (g.h - head - B.u(8)) / 6, fs = Math.min(rh * .56, cw * .44), y0 = g.y + head + B.u(8);
    ['M', 'T', 'W', 'T', 'F', 'S', 'S'].forEach((d, i) => B.txt(d, g.x + cw * i, y0 + rh * .5 - fs * .5, cw, { size: fs * .82, fill: C.muted, align: 'center', maxLines: 1, name: 'Weekday' }));
    for (let d = 1; d <= 30; d++) {
      const c = (d) % 7, row = Math.floor(d / 7) + 1, on = String(d) === String(K.day);
      const cx = g.x + cw * (c + .5), cy = y0 + rh * (row + .5);
      if (on) for (let i = 0; i < 2; i++) { const e = Math.min(cw * 1.18, rh * 1.7); B.ring(cx - e / 2, cy - rh * .56, e, rh * 1.12, C.accent, B.u(9 - i * 3), { rot: i ? 9 : -7, name: 'Pen circle' }); }
      B.txt(String(d), g.x + cw * c, cy - fs * .6, cw, { size: fs, weight: on ? 700 : 500, fill: on ? C.accent : C.fg, align: 'center', maxLines: 1, name: 'Day ' + d });
    }
  },
});

T({
  id: 'shape-workshop', name: 'Shape Workshop', cat: 'event', tags: ['workshop', 'class', 'art', 'geometric', 'kids', 'printing'],
  colors: { bg: '#FFFFFF', fg: '#17171C', accent: '#E8412F', muted: '#3F3F4A', soft: '#F8C51C' },
  fonts: { head: { font: 'league-spartan', weight: 800, ls: -35, lh: .92 }, body: { font: 'league-spartan', weight: 500, lh: 1.15 } },
  content: { headline: 'Print your own poster', subline: 'A Saturday workshop for ages 8 and up. Paper, ink and aprons included.', details: ['Saturday, October 9, 10am', 'Mill Street Studio, $18'] },
  layout(B, C, K) {
    B.setBg(C.bg);
    const l = B.mode === 'l', cols = l ? 3 : 4, rows = l ? 3 : (B.mode === 's' ? 2 : 3), c = l ? B.H / 3 : B.W / 4, blue = '#1F5FD6', ink = C.fg, tiles = [
      [C.accent, 'quarter', C.soft, 0], [C.soft, 'disc', ink, 0], [blue, 'half', '#FFFFFF', 0], ['#FFFFFF', 'quarter-ring', C.accent, 90], ['#FFFFFF', 'stripes', blue, 0], [ink, 'quarter', '#FFFFFF', 180],
      [C.accent, 'target', '#FFFFFF', 0], [C.soft, 'tri', blue, 0], [blue, 'quarter', C.soft, 270], [C.soft, 'half', C.accent, 180], [ink, 'disc', C.accent, 0], ['#FFFFFF', 'quarter', blue, 90]];
    for (let i = 0; i < cols * rows; i++) {
      const [bg, s, f, rot] = tiles[l ? [0, 1, 2, 4, 5, 6, 7, 8, 10][i] : i], x = (i % cols) * c, y = Math.floor(i / cols) * c;
      B.rect(x, y, c + 1, c + 1, bg, { name: 'Tile' });
      if (s === 'half') poly(B, rot ? [[x, y], [x + c, y], [x, y + c]] : [[x + c, y], [x + c, y + c], [x, y + c]], f, { name: 'Triangle' });
      else if (s === 'tri') poly(B, [[x, y + c], [x + c / 2, y], [x + c, y + c]], f, { name: 'Triangle' });
      else if (s === 'disc') B.ellipse(x + c * .14, y + c * .14, c * .72, c * .72, f, { name: 'Disc' });
      else B.solid(s, x + (s === 'target' ? c * .1 : 0), y + (s === 'target' ? c * .1 : 0), c * (s === 'target' ? .8 : 1), c * (s === 'target' ? .8 : 1), f, { rot, name: 'Tile shape' });
    }
    const t = l ? { x: c * 3 + B.m, y: B.y0, w: B.W - c * 3 - B.m * 2, h: B.ch } : { x: B.x0, y: rows * c + B.m * .7, w: B.cw, h: B.H - rows * c - B.m * 1.4 };
    B.stack(t, [{ t: K.headline, role: 'head', size: l ? 116 : 138, fill: C.fg, maxLines: l ? 3 : 2 }, { t: K.subline, size: 38, fill: C.muted, mt: 16, maxLines: 4 }, { t: K.details[0], size: 42, weight: 700, fill: C.fg, mt: 22, maxLines: 1 }, { t: K.details[1], size: 42, weight: 700, fill: '#C42A1A', mt: 6, maxLines: 1 }], { grow: 1.15, valign: 'middle', minK: .4 });
  },
});

// ---------------------------------------------------------------- TIPS AND LISTS
T({
  id: 'ticked-list', name: 'Ticked List', cat: 'tips', tags: ['checklist', 'tips', 'list', 'how to', 'save this'],
  colors: { bg: '#CFEBD9', fg: '#0B3A2A', accent: '#E3401C', muted: '#2C5A49', soft: '#A9D6BB' },
  fonts: { head: { font: 'manrope', weight: 800, ls: -35, lh: 1 }, body: { font: 'manrope', weight: 600, lh: 1.2 } },
  content: { headline: 'Before you send that invoice', details: ['Name and address match the contract', 'The due date is a real date', 'Tax is on its own line', 'You attached the receipt'] },
  layout(B, C, K) {
    B.setBg(C.bg);
    const l = B.mode === 'l', t = l ? { x: B.x0, y: B.y0, w: B.cw * .4, h: B.ch } : { x: B.x0, y: B.y0, w: B.cw, h: B.ch * .28 };
    B.stack(t, [{ t: K.headline, role: 'head', size: 120, fill: C.fg, maxLines: l ? 5 : 2 }], { grow: 1.1, valign: l ? 'top' : 'top' });
    const g = l ? { x: B.x0 + B.cw * .47, y: B.y0, w: B.cw * .53, h: B.ch } : { x: B.x0, y: B.y0 + B.ch * .32, w: B.cw, h: B.ch * .68 }, n = K.details.length, rh = g.h / n, bx = Math.min(rh * .5, B.u(92));
    K.details.forEach((s, i) => {
      const y = g.y + rh * i, cy = y + rh / 2; B.hline(g.x, y, g.w, C.fg, B.u(4), { bleed: false });
      B.rect(g.x, cy - bx / 2, bx, bx, '#FFFFFF', { stroke: { color: C.fg, w: B.u(6) }, name: 'Box', bleed: false });
      if (i < n - 1) B.icon('check', g.x + bx * .06, cy - bx * .82, bx * 1.35, C.accent, { sw: 3.4, name: 'Tick' });
      B.stack({ x: g.x + bx * 1.7, y: y + rh * .1, w: g.w - bx * 1.7, h: rh * .8 }, [{ t: s, size: 46, fill: C.fg, maxLines: 2 }], { valign: 'middle', grow: 1.1 });
    });
  },
});

T({
  id: 'keep-reading', name: 'Keep Reading', cat: 'tips', tags: ['carousel cover', 'swipe', 'tips', 'arrow', 'guide'],
  colors: { bg: '#2446E8', fg: '#FFFFFF', accent: '#FFD84D', muted: '#DCE3FF', soft: '#3C5CF5' },
  fonts: { head: { font: 'sora', weight: 800, ls: -40, lh: 1.02 }, body: { font: 'sora', weight: 600, lh: 1.25 } },
  content: { headline: 'pricing mistakes small shops make', subline: 'Swipe for the fixes', tag: '3' },
  layout(B, C, K) {
    B.setBg(C.bg);
    const l = B.mode === 'l', aH = B.u(l ? 150 : 190), ay = B.H - B.m - aH;
    const nh = l ? B.H * .8 : B.H * .5, hw = nh * .66; B.rect(0, 0, l ? hw + B.x0 : B.W, l ? B.H : B.y0 + nh * .73, C.soft, { name: 'Panel' });
    B.txt(K.tag, B.x0 - nh * .03, l ? B.y0 - nh * .16 : B.y0 - nh * .17, hw, { role: 'head', size: nh, fill: C.accent, maxLines: 1, lh: 1.05, name: 'Number' });
    const t = l ? { x: B.x0 * 2 + hw, y: B.y0, w: B.x1 - B.x0 * 2 - hw, h: ay - B.y0 - B.m * .8 } : { x: B.x0, y: B.y0 + nh * .8, w: B.cw, h: ay - B.y0 - nh * .8 - B.m * .3 };
    B.stack(t, [{ t: K.headline, role: 'head', size: 116, fill: C.fg, maxLines: 4 }], { valign: l ? 'middle' : 'bottom', grow: 1.2 });
    const hd = aH * .5, sx = B.x0, ex = B.W + B.u(40), sh = aH * .56, cy = ay + aH / 2;
    B.rect(sx, cy - sh / 2, ex - sx, sh, C.accent, { name: 'Arrow shaft', bleed: false });
    const hx = B.W - aH * 1.15; poly(B, [[hx, cy - hd], [hx + aH * .28, cy - hd], [hx + aH * .8, cy], [hx + aH * .28, cy + hd], [hx, cy + hd], [hx + aH * .52, cy]], C.bg, { name: 'Arrow head' });
    B.txt(K.subline, sx + B.u(36), cy - B.u(27), hx - sx - B.u(60), { size: B.u(42), weight: 700, fill: '#101B52', maxLines: 1 });
  },
});

// ---------------------------------------------------------------- BUSINESS NEWS
T({
  id: 'door-hours', name: 'Door Hours', cat: 'business', tags: ['opening hours', 'shop sign', 'schedule', 'store', 'open'],
  colors: { bg: '#14626A', fg: '#123C41', accent: '#D8402B', muted: '#3B5F63', soft: '#FFFDF4' },
  fonts: { head: { font: 'passion-one', weight: 700, lh: .95, ls: 0 }, body: { font: 'jost', weight: 500, lh: 1.2 } },
  content: { headline: 'Come in, we\'re open', details: ['Monday to Friday|8am to 6pm', 'Saturday|9am to 4pm', 'Sunday|Closed'], subline: 'Juniper Hardware, 12 Canal Road' },
  layout(B, C, K) {
    B.setBg(C.bg);
    const wd = B.u(120); for (let x = wd; x < B.W; x += wd) B.rect(x, 0, B.u(5), B.H, '#0E5057', { name: 'Door plank' });
    const l = B.mode === 'l', sx = l ? B.m * 1.1 : B.m * .9, sy = B.H * (l ? .2 : .19), sw = B.W - sx * 2, sh = B.H - sy - B.m * (l ? .8 : .9), nx = B.W / 2, ny = B.m * .55, st = B.u(9);
    seg(B, nx, ny, sx + sw * .16, sy + B.u(34), '#F3D9A4', st, { name: 'Cord' }); seg(B, nx, ny, sx + sw * .84, sy + B.u(34), '#F3D9A4', st, { name: 'Cord' });
    B.ellipse(nx - B.u(20), ny - B.u(20), B.u(40), B.u(40), '#F3D9A4', { name: 'Nail' });
    B.rect(sx, sy, sw, sh, C.soft, { radius: B.u(26), name: 'Sign', bleed: false, shadow: { x: 0, y: B.u(16), blur: B.u(26), color: '#00000055' } });
    B.rect(sx + B.u(20), sy + B.u(20), sw - B.u(40), sh - B.u(40), null, { radius: B.u(14), stroke: { color: C.accent, w: B.u(7) }, name: 'Sign border', bleed: false });
    const p = B.u(76), ix = sx + p, iw = sw - p * 2, iy = sy + p * .9, ih = sh - p * 1.7;
    const t = l ? { x: ix, y: iy, w: iw * .42, h: ih } : { x: ix, y: iy, w: iw, h: ih * .36 }, g = l ? { x: ix + iw * .48, y: iy, w: iw * .52, h: ih } : { x: ix, y: iy + ih * .4, w: iw, h: ih * .6 };
    B.stack(t, [{ t: K.headline, role: 'head', size: 170, fill: C.accent, maxLines: l ? 3 : 2 }], { align: l ? 'left' : 'center', valign: 'middle', grow: 1.25 });
    const fh = g.h * .2, rh = (g.h - fh) / K.details.length, fs = Math.min(rh * .5, g.w * .064);
    K.details.forEach((s, i) => { const [a, b] = cut(s), y = g.y + rh * i; B.txt(a, g.x, y + rh * .5 - fs * .6, g.w * .56, { size: fs, weight: 700, fill: C.fg, maxLines: 1 }); B.txt(b, g.x + g.w * .56, y + rh * .5 - fs * .6, g.w * .44, { size: fs, fill: C.fg, align: 'right', maxLines: 1 }); B.hline(g.x, y + rh, g.w, '#C9D3CF', B.u(3), { bleed: false }); });
    B.txt(K.subline, g.x, g.y + g.h - fh * .55 - B.u(16), g.w, { size: Math.min(B.u(36), fh * .52), fill: C.muted, align: l ? 'left' : 'center', maxLines: 1 });
  },
});

T({
  id: 'name-badge-hiring', name: 'Name Badge', cat: 'business', tags: ['hiring', 'job', 'vacancy', 'team', 'join us'],
  colors: { bg: '#FFC531', fg: '#141E46', accent: '#1746C8', muted: '#141E46', soft: '#FFFFFF' },
  fonts: { head: { font: 'archivo-black', weight: 400, ls: -20, lh: 1 }, body: { font: 'manrope', weight: 700, lh: 1.2 }, pen: { font: 'permanent-marker', weight: 400, lh: 1 } },
  content: { headline: 'Weekend barista wanted', pen: 'Maybe you?', hello: 'Hello', subline: 'my name is', details: ['Two shifts a week, training included.', 'Bring a resume to the counter by May 12.'] },
  layout(B, C, K) {
    B.setBg(C.bg);
    const l = B.mode === 'l', bw = l ? B.W * .46 : B.cw * .96, bh = l ? B.H * .68 : Math.min(B.ch * .52, bw * .72), cx = l ? B.W - B.m * .9 - bw / 2 : B.W / 2, cy = l ? B.H / 2 : B.y0 + bh / 2 + B.u(26), x = cx - bw / 2, y = cy - bh / 2, first = B.els.length, hh = bh * .33;
    B.rect(x, y, bw, bh, C.accent, { radius: B.u(44), name: 'Badge', bleed: false, shadow: { x: 0, y: B.u(16), blur: B.u(26), color: '#00000040' } });
    B.rect(x + B.u(18), y + hh, bw - B.u(36), bh - hh - B.u(64), C.soft, { name: 'Name field', bleed: false });
    B.stack({ x: x + B.u(40), y: y + B.u(10), w: bw - B.u(80), h: hh - B.u(16) }, [{ t: K.hello, role: 'head', size: 94, fill: '#FFFFFF', maxLines: 1 }, { t: K.subline, size: 38, fill: '#FFFFFF', mt: 0, maxLines: 1 }], { align: 'center', valign: 'middle', grow: 1 });
    B.stack({ x: x + B.u(50), y: y + hh, w: bw - B.u(100), h: bh - hh - B.u(64) }, [{ t: K.pen, role: 'pen', size: 160, min: 40, fill: C.fg, maxLines: 1 }], { align: 'center', valign: 'middle', grow: 1.2 });
    B.rotateAbout(B.els.slice(first), cx, cy, -3.5);
    const t = l ? { x: B.x0, y: B.y0, w: x - B.x0 - B.m * .9, h: B.ch } : { x: B.x0, y: y + bh + B.m * .8, w: B.cw, h: B.y1 - y - bh - B.m * .8 };
    B.stack(t, [{ t: K.headline, role: 'head', size: 118, fill: C.fg, maxLines: l ? 3 : 2 }, { t: K.details.join(' '), size: 41, fill: C.fg, mt: 26, maxLines: 5 }], { valign: 'middle', grow: 1.1 });
  },
});

T({
  id: 'sliding-over', name: 'Sliding Over', cat: 'business', tags: ['we moved', 'new address', 'announcement', 'type only', 'minimal'],
  colors: { bg: '#FF8F1F', fg: '#1C1240', accent: '#1C1240', muted: '#1C1240', soft: '#FFB566' },
  fonts: { head: { font: 'anton', weight: 400, ls: -5, lh: 1.1 }, body: { font: 'dm-sans', weight: 700, lh: 1.25 } },
  content: { headline: 'We\'re moving', subline: 'From Monday, March 1 you will find us four doors down, at 31 Station Street.', details: ['Same phone number, more chairs'] },
  layout(B, C, K) {
    B.setBg(C.bg);
    const l = B.mode === 'l', th = l ? B.H * .56 : B.H * .6, n = l ? 3 : 5, rh = th / n, fs = Math.min(rh * .9, B.cw / 5.1);
    for (let i = 0; i < n; i++) { const t = B.txt(K.headline, B.x0 + i * B.W * (l ? .15 : .13), B.y0 + rh * i, i ? B.W * 1.6 : B.cw, { role: 'head', size: fs, fill: i === 0 ? C.fg : mix(C.bg, C.fg, [1, .52, .34, .2, .1][i]), maxLines: 1, name: i ? 'Art: echo ' + i : 'Headline' }); if (i) t.fit = 'none', t.w = n1(B.W * 1.6); }
    B.stack({ x: B.x0, y: B.y0 + th + B.m * .3, w: B.cw * (l ? .8 : 1), h: B.y1 - B.y0 - th - B.m * .3 }, [{ t: K.subline, size: 56, fill: C.fg, maxLines: 4 }, { t: K.details[0], size: 40, fill: C.fg, weight: 500, mt: 18, maxLines: 2 }], { valign: 'bottom', grow: 1.05 });
  },
});

// ---------------------------------------------------------------- GIVEAWAYS
T({
  id: 'wrapped-giveaway', name: 'Wrapped Up', cat: 'giveaway', tags: ['giveaway', 'gift', 'win', 'prize', 'ribbon', 'competition'],
  colors: { bg: '#BC1836', fg: '#FFFFFF', accent: '#FFD36B', muted: '#FFFFFF', soft: '#A5142F' },
  fonts: { head: { font: 'titan-one', weight: 400, ls: -5, lh: 1 }, body: { font: 'poppins', weight: 600, lh: 1.25 } },
  content: { headline: 'Win a pantry basket', details: ['Follow this account', 'Like this post', 'Tag a friend who cooks'], subline: 'Entries close Friday at noon. One winner, picked at random.' },
  layout(B, C, K) {
    B.setBg(C.bg);
    B.pattern('dots-offset', 0, 0, B.W, B.H, { colors: { bg: C.bg, fg: '#C62340', accent: '#C62340' }, k: 2.2 });
    const l = B.mode === 'l', rb = B.u(l ? 96 : 110), vx = B.W * (l ? .76 : .78), hy = B.H * (l ? .18 : .215), sh = '#E9AE33';
    B.rect(0, hy - rb / 2, B.W, rb, C.accent, { name: 'Ribbon' }); B.rect(vx - rb / 2, 0, rb, B.H, C.accent, { name: 'Ribbon' });
    B.rect(0, hy + rb / 2 - B.u(8), B.W, B.u(8), sh, { name: 'Ribbon edge' }); B.rect(vx + rb / 2 - B.u(8), 0, B.u(8), B.H, sh, { name: 'Ribbon edge' });
    const q = B.u(l ? 185 : 205); // bow: two tails, two loops, one knot
    [-1, 1].forEach(s => shape(B, `M${n1(vx)} ${n1(hy)}L${n1(vx + s * q * .95)} ${n1(hy + q * 1.05)}L${n1(vx + s * q * .62)} ${n1(hy + q * 1.02)}L${n1(vx + s * q * .46)} ${n1(hy + q * 1.32)}Z`, sh, { name: 'Bow tail' }));
    [-1, 1].forEach(s => { shape(B, `M${n1(vx)} ${n1(hy)}C${n1(vx + s * q * .3)} ${n1(hy - q * .95)} ${n1(vx + s * q * 1.25)} ${n1(hy - q * .85)} ${n1(vx + s * q * 1.1)} ${n1(hy - q * .05)}C${n1(vx + s * q * 1)} ${n1(hy + q * .5)} ${n1(vx + s * q * .4)} ${n1(hy + q * .3)} ${n1(vx)} ${n1(hy)}Z`, C.accent, { name: 'Bow loop' }); shape(B, `M${n1(vx + s * q * .12)} ${n1(hy - q * .04)}C${n1(vx + s * q * .4)} ${n1(hy - q * .56)} ${n1(vx + s * q * .95)} ${n1(hy - q * .55)} ${n1(vx + s * q * .85)} ${n1(hy - q * .06)}C${n1(vx + s * q * .75)} ${n1(hy + q * .16)} ${n1(vx + s * q * .4)} ${n1(hy + q * .12)} ${n1(vx + s * q * .12)} ${n1(hy - q * .04)}Z`, sh, { name: 'Bow fold' }); });
    B.ellipse(vx - q * .2, hy - q * .2, q * .4, q * .4, C.accent, { name: 'Knot', stroke: { color: sh, w: B.u(6) } });
    const ty = hy + rb / 2 + B.m * .55, tw = vx - rb / 2 - B.x0 - (l ? q * .55 : B.m * .5);
    B.stack({ x: B.x0, y: ty, w: tw, h: B.y1 - ty }, [
      { t: K.headline, role: 'head', size: l ? 108 : 122, fill: C.fg, maxLines: l ? 2 : 3 },
      ...K.details.map((t, i) => ({ t, size: l ? 47 : 41, fill: C.fg, icon: ['bell-plus', 'heart', 'at-sign'][i] || 'check', iconColor: C.accent, sw: 2.2, mt: i ? 12 : 26, maxLines: 1 })),
      { t: K.subline, size: l ? 43 : 37, weight: 500, fill: C.muted, mt: 26, maxLines: 4 }], { valign: l ? 'top' : 'middle', grow: 1.1, minK: .4 });
  },
});

// ---------------------------------------------------------------- FOOD AND DRINK
T({
  id: 'tablecloth-special', name: 'Tablecloth Special', cat: 'food', tags: ['restaurant', 'daily special', 'dinner', 'plate', 'gingham'],
  colors: { bg: '#FFFFFF', fg: '#7A0F17', accent: '#C5212C', muted: '#FFE9E6', soft: '#F7D9D6' },
  fonts: { head: { font: 'yellowtail', weight: 400, lh: 1.05 }, body: { font: 'jost', weight: 600, lh: 1.25 } },
  content: { headline: 'Sunday roast', subline: 'Slow beef, crisp potatoes, pan gravy', details: ['Noon until it runs out'], price: '$18' },
  layout(B, C, K) {
    const l = B.mode === 'l', c = B.u(108), red = C.accent;
    B.setBg('#FFFFFF');
    for (let x = 0; x < B.W; x += c * 2) B.rect(x, 0, Math.min(c, B.W - x), B.H, alpha(red, .42), { name: 'Gingham' });
    for (let y = 0; y < B.H; y += c * 2) B.rect(0, y, B.W, Math.min(c, B.H - y), alpha(red, .42), { name: 'Gingham' });
    const bh = l ? B.H : B.H * .3, bw = l ? B.W * .47 : B.W, d = l ? B.H * .88 : Math.min((B.H - bh) * .96, B.W * .92), cx = l ? bw + (B.W - bw) / 2 : B.W / 2, cy = l ? B.H / 2 : (B.H - bh) / 2;
    B.ellipse(cx - d / 2, cy - d / 2, d, d, '#FFFFFF', { name: 'Plate', shadow: { x: 0, y: B.u(18), blur: B.u(34), color: '#5A0A1055' } });
    B.ring(cx - d * .41, cy - d * .41, d * .82, d * .82, '#C9D2DC', B.u(5), { name: 'Plate rim' }); B.ring(cx - d * .475, cy - d * .475, d * .95, d * .95, '#2F5AA8', B.u(7), { name: 'Plate stripe' });
    B.photo(cx - d * .36, cy - d * .36, d * .72, d * .72, { mask: 'circle', c1: '#F1C27D', c2: '#8C4A1F', ink: '#FFFFFF', bleed: false });
    B.rect(0, l ? 0 : B.H - bh, bw, bh, red, { name: 'Menu panel' });
    const t = l ? { x: B.x0, y: B.y0, w: bw - B.x0 - B.m * .8, h: B.ch } : { x: B.x0, y: B.H - bh + B.m * .35, w: B.cw * .72, h: bh - B.m * .8 };
    B.stack(t, [{ t: K.headline, role: 'head', size: l ? 170 : 150, min: 60, fill: '#FFFFFF', maxLines: l ? 2 : 1 }, { t: K.subline, size: 42, fill: '#FFFFFF', mt: 8, maxLines: 3 }, { t: K.details[0], size: 38, fill: '#FFE1B8', mt: 10, maxLines: 1 }], { valign: 'middle', grow: 1.1 });
    const pd = B.u(l ? 190 : 216), px = l ? bw - pd * .42 : B.x1 - pd, py = l ? B.y1 - pd * .95 : B.H - bh - pd * .32;
    B.solid('seal', px, py, pd, pd, '#FFCB3D', { name: 'Price seal' }); B.stack({ x: px + pd * .16, y: py + pd * .28, w: pd * .68, h: pd * .44 }, [{ t: K.price, role: 'body', weight: 700, size: 82, fill: '#5A0A10', maxLines: 1 }], { align: 'center', valign: 'middle', grow: 1.1 });
  },
});

T({
  id: 'poured-in-layers', name: 'Poured in Layers', cat: 'food', tags: ['coffee', 'drink', 'latte', 'cafe', 'recipe', 'layers'],
  colors: { bg: '#F6E7D0', fg: '#3A1A0C', accent: '#C4711B', muted: '#5C2E16', soft: '#E3BE94' },
  fonts: { head: { font: 'chewy', weight: 400, lh: 1, ls: 0 }, body: { font: 'lexend', weight: 500, lh: 1.2 } },
  content: { headline: 'Iced maple latte', subline: 'At the bar until October, $5.50', details: ['Cold milk foam|2 fingers', 'Whole milk|5 oz', 'Double espresso|2 oz', 'Maple syrup|1 oz'] },
  layout(B, C, K) {
    B.setBg('#8FC7D6');
    const l = B.mode === 'l', cols = [['#FFF8EC', C.fg], ['#EBCBA2', C.fg], ['#5B2A14', '#FFF3E2'], ['#B5600F', '#FFFFFF']], hw = [.2, .32, .26, .22];
    const th = B.H * (l ? .36 : .31), gy = th, gh = B.H - th; let y = gy;
    B.stack({ x: B.x0, y: B.y0 * .9, w: B.cw, h: th - B.y0 * .9 - B.u(50) }, [{ t: K.headline, role: 'head', size: 170, fill: '#2B1208', min: 60, maxLines: 1 }, { t: K.subline, size: B.mode === 'l' ? 48 : 40, fill: '#2B1208', mt: 18, maxLines: 1 }], { valign: 'middle', grow: 1.2 });
    [.74, .87].forEach((fx, i) => { const s = B.u(l ? 110 : 130); B.rect(B.W * fx, gy - s * (.72 - i * .14), s, s, '#D9F1F7', { radius: s * .18, rot: 14 - i * 30, name: 'Ice cube', bleed: false, stroke: { color: '#FFFFFF', w: B.u(5) } }); });
    K.details.slice(0, 4).forEach((s, i) => {
      const [a, b] = cut(s), h = gh * hw[i], [bg, ink] = cols[i], wv = B.u(i === 0 ? 34 : 24), n = i === 0 ? 7 : 4; let d = `M0 ${n1(y)}`;
      for (let k = 0; k < n; k++) { const x0 = B.W / n * k, x1 = B.W / n * (k + 1); d += `Q${n1((x0 + x1) / 2)} ${n1(y + (i === 0 ? -wv * 1.8 : (k % 2 ? wv : -wv)))} ${n1(x1)} ${n1(y)}`; }
      shape(B, d + `L${B.W} ${n1(i === 3 ? B.H : y + h + B.u(40))}L0 ${n1(i === 3 ? B.H : y + h + B.u(40))}Z`, bg, { name: 'Layer' });
      const fs = Math.min(h * .4, B.u(l ? 58 : 62)); B.txt(a, B.x0, y + h * .52 - fs * .55, B.cw * .64, { size: fs, weight: 600, fill: ink, maxLines: 1 }); B.txt(b, B.x0 + B.cw * .64, y + h * .52 - fs * .45, B.cw * .36, { size: fs * .88, fill: ink, align: 'right', maxLines: 1 });
      y += h;
    });
  },
});

// ---------------------------------------------------------------- FITNESS
T({
  id: 'interval-dial', name: 'Interval Dial', cat: 'fitness', tags: ['workout', 'hiit', 'timer', 'gym', 'class', 'training'],
  colors: { bg: '#0C3550', fg: '#FFFFFF', accent: '#FF7A59', muted: '#BFD9E8', soft: '#5BC0BE' },
  fonts: { head: { font: 'oswald', weight: 700, ls: -15, lh: 1 }, body: { font: 'oswald', weight: 400, lh: 1.2, ls: 5 } },
  content: { headline: 'Forty on, twenty off', dial: '40|20', subline: 'Four rounds. Twelve minutes door to door.', details: ['Goblet squat', 'Bent row', 'Plank tap'] },
  layout(B, C, K) {
    B.setBg(C.bg);
    const l = B.mode === 'l', d = l ? B.ch * .98 : Math.min(B.cw * .86, B.ch * .56), cx = l ? B.x0 + d / 2 : B.W / 2, cy = l ? B.H / 2 : B.y0 + d / 2, R = d / 2;
    for (let i = 0; i < 60; i++) { const a = (i * 6 - 90 + 3) * Math.PI / 180, on = i < 40, r1 = R * (on ? .74 : .82), r2 = R; seg(B, cx + Math.cos(a) * r1, cy + Math.sin(a) * r1, cx + Math.cos(a) * r2, cy + Math.sin(a) * r2, on ? C.accent : C.soft, R * (on ? .05 : .03), { name: on ? 'Work tick' : 'Rest tick' }); }
    const [a, b] = cut(K.dial);
    B.stack({ x: cx - R * .52, y: cy - R * .5, w: R * 1.04, h: R * 1 }, [{ t: a, role: 'head', size: 210, fill: C.accent, maxLines: 1, lh: .95 }, { t: 'seconds work', size: 38, fill: C.fg, mt: 0, maxLines: 1 }, { t: b + ' rest', size: 60, weight: 600, fill: C.soft, mt: 8, maxLines: 1 }], { align: 'center', valign: 'middle', grow: 1.4 });
    const t = l ? { x: cx + R + B.m, y: B.y0, w: B.x1 - cx - R - B.m, h: B.ch } : { x: B.x0, y: cy + R + B.m * .55, w: B.cw, h: B.y1 - cy - R - B.m * .55 };
    B.stack(t, [{ t: K.headline, role: 'head', size: l ? 104 : 112, fill: C.fg, maxLines: l ? 3 : 1 }, { t: K.details.join(', '), size: 50, fill: C.accent, mt: 14, maxLines: 2 }, { t: K.subline, size: 40, fill: C.muted, mt: 14, maxLines: 3 }], { valign: 'middle', grow: 1.1, align: l ? 'left' : 'center' });
  },
});

// ---------------------------------------------------------------- REAL ESTATE
T({
  id: 'floor-plan-listing', name: 'Floor Plan Listing', cat: 'realestate', tags: ['real estate', 'home for sale', 'blueprint', 'listing', 'open house'],
  colors: { bg: '#153F73', fg: '#FFFFFF', accent: '#FFD166', muted: '#CFE0F2', soft: '#1D4F8C' },
  fonts: { head: { font: 'space-grotesk', weight: 700, ls: -30, lh: 1.02 }, body: { font: 'space-grotesk', weight: 500, lh: 1.2 } },
  content: { headline: '48 Larch Avenue', subline: 'Open Saturday, 1 to 3pm', details: ['3|bedrooms', '2|bathrooms', '1,520|sq ft'], price: '$415,000' },
  layout(B, C, K) {
    B.setBg(C.bg); B.pattern('grid', 0, 0, B.W, B.H, { colors: { bg: C.bg, fg: '#2A5E9C', accent: '#2A5E9C' }, k: 1.4 });
    const l = B.mode === 'l', w = B.u(16), x = B.x0, y = B.y0, W = B.cw, H = B.ch, wall = (x1, y1, x2, y2) => B.rect(Math.min(x1, x2) - w / 2, Math.min(y1, y2) - w / 2, Math.abs(x2 - x1) + w, Math.abs(y2 - y1) + w, C.fg, { name: 'Wall', bleed: false });
    const vx = x + W * (l ? .5 : .64), hy = y + H * (l ? 1 : .56), room = (r, s) => { const [a, b] = cut(s); B.stack(r, [{ t: a, role: 'head', size: 92, fill: C.fg, maxLines: 1 }, { t: b, size: 36, fill: C.muted, mt: 0, maxLines: 1 }], { align: 'center', valign: 'middle', grow: 1.05 }); };
    B.photo(x, y, vx - x, hy - y, { c1: '#A9CBE8', c2: '#4B86BF', ink: '#FFFFFF', bleed: false });
    const door = (dx, dy, s, sx, sy) => shape(B, `M${n1(dx)} ${n1(dy)}L${n1(dx)} ${n1(dy + s * sy)}Q${n1(dx + s * sx * .95)} ${n1(dy + s * sy * .95)} ${n1(dx + s * sx)} ${n1(dy)}`, null, { stroke: { color: C.muted, w: B.u(4) }, name: 'Door swing' });
    if (l) {
      const my = y + H * .42;
      wall(x, y, x + W, y); wall(x, y, x, y + H); wall(x + W, y, x + W, y + H); wall(x, y + H, vx + (x + W - vx) * .82, y + H); wall(vx + (x + W - vx) * .94, y + H, x + W, y + H); wall(vx, y, vx, y + H * .7); wall(vx, y + H * .9, vx, y + H);
      wall(vx, my, x + W, my); const c3 = (x + W - vx) / 3; wall(vx + c3, y, vx + c3, my); wall(vx + c3 * 2, y, vx + c3 * 2, my);
      K.details.slice(0, 3).forEach((s, i) => room({ x: vx + c3 * i + w, y: y + w, w: c3 - w * 2, h: my - y - w * 2 }, s));
      B.stack({ x: vx + B.u(56), y: my + B.u(34), w: x + W - vx - B.u(100), h: y + H - my - B.u(110) }, [{ t: K.headline, role: 'head', size: 82, fill: C.fg, maxLines: 1 }, { t: K.price, role: 'head', size: 66, fill: C.accent, mt: 8, maxLines: 1 }, { t: K.subline, size: 40, fill: C.muted, mt: 10, maxLines: 1 }], { valign: 'middle', grow: 1.05 });
      door(vx + (x + W - vx) * .82 + w * .5, y + H, (x + W - vx) * .13 - w, 1, -1);
    } else {
      wall(x, y, x + W, y); wall(x, y, x, y + H); wall(x + W, y, x + W, y + H); wall(x, y + H, x + W * .74, y + H); wall(x + W * .92, y + H, x + W, y + H); wall(vx, y, vx, y + H * .4); wall(vx, y + H * .5, vx, hy); wall(x, hy, x + W * .12, hy); wall(x + W * .12, hy, x + W, hy);
      const rh = (hy - y) / 3; wall(vx, y + rh, x + W, y + rh); wall(vx, y + rh * 2, x + W, y + rh * 2);
      K.details.slice(0, 3).forEach((s, i) => room({ x: vx + w, y: y + rh * i + w, w: x + W - vx - w * 2, h: rh - w * 2 }, s));
      B.stack({ x: x + B.u(56), y: hy + B.u(38), w: W - B.u(110), h: y + H - hy - B.u(B.mode === 's' ? 90 : 170) }, [{ t: K.headline, role: 'head', size: 104, fill: C.fg, maxLines: 1 }, { t: K.price, role: 'head', size: 84, fill: C.accent, mt: 10, maxLines: 1 }, { t: K.subline, size: 44, fill: C.muted, mt: 14, maxLines: 1 }], { valign: 'middle', grow: 1.05 });
      door(x + W * .74 + w * .5, y + H, W * .18 - w, 1, -1);
    }
  },
});

// ---------------------------------------------------------------- BEAUTY
T({
  id: 'swatched-shades', name: 'Swatched Shades', cat: 'beauty', tags: ['makeup', 'lipstick', 'swatch', 'new shades', 'salon', 'color'],
  colors: { bg: '#FFE3E1', fg: '#4A1022', accent: '#B8324B', muted: '#6E2C3E', soft: '#F6BDBB' },
  fonts: { head: { font: 'prata', weight: 400, ls: -15, lh: 1.05 }, body: { font: 'jost', weight: 500, lh: 1.25 } },
  content: { headline: 'Three new tints', subline: 'Sheer color, no mirror needed. $14 each.', details: ['Fig skin|#6B1B3C', 'Red brick|#B03A2E', 'Late rose|#C2415F'] },
  layout(B, C, K) {
    B.setBg(C.bg);
    const l = B.mode === 'l', t = l ? { x: B.x0, y: B.y0, w: B.cw * .4, h: B.ch } : { x: B.x0, y: B.y0, w: B.cw, h: B.ch * .27 }, g = l ? { x: B.W * .47, y: B.y0 * .6, w: B.W * .56, h: B.H - B.y0 * 1.2 } : { x: B.x0 * .4, y: B.y0 + B.ch * .32, w: B.W * 1.02, h: B.H - B.y0 - B.ch * .32 - B.m * .5 };
    B.stack(t, [{ t: K.headline, role: 'head', size: 130, fill: C.fg, maxLines: l ? 3 : 1 }, { t: K.subline, size: 42, fill: C.muted, mt: 20, maxLines: 3 }], { valign: l ? 'middle' : 'top', grow: 1.1 });
    const rh = g.h / 3;
    K.details.slice(0, 3).forEach((s, i) => {
      const [a, col] = cut(s), y = g.y + rh * i, off = [0, .07, .02][i] * g.w;
      B.solid('brush-1', g.x + off, y + rh * .02, g.w - off, rh * .96, /^#/.test(col || '') ? col : C.accent, { name: 'Swatch', flipY: i === 2, flipX: i === 1 });
      B.txt(a, g.x + off + g.w * (i === 1 ? .2 : .15), y + rh * .5 - B.u(38), g.w * .6, { size: B.u(64), role: 'head', fill: '#FFFFFF', maxLines: 1 });
    });
  },
});

// ---------------------------------------------------------------- TRAVEL
T({
  id: 'window-seat', name: 'Window Seat', cat: 'travel', tags: ['travel', 'flight', 'airplane', 'fare', 'trip', 'holiday deal'],
  colors: { bg: '#DDE3EA', fg: '#17324D', accent: '#C6361E', muted: '#3F5871', soft: '#FFFFFF' },
  fonts: { head: { font: 'outfit', weight: 700, ls: -30, lh: 1 }, body: { font: 'outfit', weight: 500, lh: 1.2 } },
  content: { headline: 'Winter fares to the coast', subline: 'One way from $89, carry-on included. Book by November 30.' },
  layout(B, C, K) {
    B.setBg({ type: 'linear', angle: 180, stops: [[0, '#EEF2F6'], [1, '#CBD4DE']] });
    const l = B.mode === 'l', wh = l ? B.H * .8 : B.H * .56, ww = wh * .66, cy = l ? B.H / 2 : B.m * .9 + wh / 2, cx = l ? B.W * .64 : B.W / 2, gap = ww * 1.24;
    const win = (x, main) => {
      B.rect(x - ww / 2, cy - wh / 2, ww, wh, '#F9FBFC', { radius: ww * .46, name: 'Window frame', bleed: false, shadow: { x: 0, y: B.u(10), blur: B.u(24), color: '#17324D38' } });
      const iw = ww * .74, ih = wh * .8, ix = x - iw / 2, iy = cy - ih / 2;
      if (main) B.photo(ix, iy, iw, ih, { mask: 'rounded', radius: iw * .46, c1: '#BFE3F7', c2: '#3E8FC4', ink: '#FFFFFF', bleed: false });
      else { B.rect(ix, iy, iw, ih, { type: 'linear', angle: 180, stops: [[0, '#5FB0DC'], [1, '#D8F0FA']] }, { radius: iw * .46, name: 'Sky', bleed: false }); B.rect(ix, iy, iw, ih * .46, '#E9EEF2', { radius: iw * .46, name: 'Shade', bleed: false }); B.rect(ix, iy + ih * .3, iw, ih * .16, '#E9EEF2', { name: 'Shade', bleed: false }); B.rect(x - iw * .14, iy + ih * .41, iw * .28, ih * .018, '#A9B6C3', { radius: 4, name: 'Shade pull', bleed: false }); }
      B.rect(ix, iy, iw, ih, null, { radius: iw * .46, stroke: { color: '#B4C0CC', w: B.u(7) }, name: 'Window rim', bleed: false });
    };
    if (!l) win(cx - gap, false); win(cx, true); win(cx + gap, false);
    const t = l ? { x: B.x0, y: B.y0, w: cx - ww / 2 - B.x0 - B.m * .8, h: B.ch } : { x: B.x0, y: cy + wh / 2 + B.m * .7, w: B.cw, h: B.y1 - cy - wh / 2 - B.m * .7 };
    B.stack(t, [{ t: K.headline, role: 'head', size: 122, fill: C.fg, maxLines: l ? 4 : 2 }, { t: K.subline, size: 43, fill: C.muted, mt: 20, maxLines: 4 }], { valign: 'middle', grow: 1.1 });
  },
});

// ---------------------------------------------------------------- COACHING
T({
  id: 'eight-week-steps', name: 'Eight Week Steps', cat: 'coaching', tags: ['coaching', 'program', 'steps', 'process', 'course', 'plan'],
  colors: { bg: '#F1F6FE', fg: '#0A2463', accent: '#FF6542', muted: '#33508F', soft: '#BCD6F8' },
  fonts: { head: { font: 'plus-jakarta-sans', weight: 800, ls: -35, lh: 1.02 }, body: { font: 'plus-jakarta-sans', weight: 700, lh: 1.2 } },
  content: { headline: 'Eight weeks to a calmer inbox', subline: 'One-to-one coaching for team leads', details: ['Book a short call', 'Pick one habit', 'Check in weekly', 'Review and keep it'] },
  layout(B, C, K) {
    B.setBg(C.bg);
    const l = B.mode === 'l', n = K.details.length, cw = B.W / n, cols = [['#BCD6F8', C.fg], ['#7FB1F0', C.fg], ['#2A66D9', '#FFFFFF'], ['#0A2463', '#FFFFFF']], h0 = B.H * (l ? .26 : .25), dh = B.H * (l ? .12 : .1);
    K.details.forEach((t, i) => {
      const h = h0 + dh * i, x = cw * i, y = B.H - h, [bg, ink] = cols[i % 4]; B.rect(x, y, cw + 1, h, bg, { name: 'Step' });
      B.stack({ x: x + B.u(26), y: y + B.u(26), w: cw - B.u(40), h: h0 - B.u(40) }, [{ t, size: l ? 42 : 38, fill: ink, maxLines: 4 }], { grow: 1.05 });
    });
    const fx = cw * (n - .5), fy = B.H - h0 - dh * (n - 1), fh = B.u(l ? 150 : 190); B.rect(fx - B.u(5), fy - fh, B.u(10), fh, C.fg, { name: 'Flag pole', bleed: false }); poly(B, [[fx + B.u(5), fy - fh], [fx + B.u(110), fy - fh * .74], [fx + B.u(5), fy - fh * .48]], C.accent, { name: 'Flag' });
    B.stack({ x: B.x0, y: B.y0, w: l ? cw * (n - 1) - B.x0 : cw * (n - 1) - B.x0 + B.u(B.mode === 's' ? -50 : 40), h: B.H - h0 - dh * 2 - B.y0 - B.m * .6 }, [{ t: K.headline, role: 'head', size: 118, fill: C.fg, maxLines: l ? 2 : 4 }, { t: K.subline, size: 42, fill: C.muted, mt: 20, maxLines: 2 }], { grow: 1.1 });
  },
});

// ---------------------------------------------------------------- HOLIDAYS
T({
  id: 'paper-pines', name: 'Paper Pines', cat: 'holiday', tags: ['christmas', 'happy holidays', 'winter', 'snow', 'closing dates'],
  colors: { bg: '#B9DBEA', fg: '#0C3B34', accent: '#C4252F', muted: '#1E5148', soft: '#FFFFFF' },
  fonts: { head: { font: 'abril-fatface', weight: 400, ls: -5, lh: 1.1 }, body: { font: 'figtree', weight: 600, lh: 1.25 } },
  content: { headline: 'Happy holidays from the whole crew', subline: 'We close at 3pm on December 24 and open again on January 2.' },
  layout(B, C, K) {
    B.setBg({ type: 'linear', angle: 180, stops: [[0, '#A9D2E5'], [1, '#DDF0F6']] });
    const l = B.mode === 'l', r = rnd(77), gy = B.H * (l ? .82 : .78);
    for (let i = 0; i < 46; i++) { const s = B.u(8 + r() * 14), fx = r(), fy = r(); if (l ? fx < .5 && fy > .1 && fy < .95 : fy > .08 && fy < .36 && fx > .06 && fx < .94) continue; B.ellipse(fx * B.W, fy * gy, s, s, '#FFFFFF', { name: 'Snowflake' }); }
    const tree = (cx, base, h, c, tip) => { const w = h * .62; B.rect(cx - h * .035, base - h * .1, h * .07, h * .14, '#5A3A28', { name: 'Trunk', bleed: false }); [[.46, 1], [.25, .76], [0, .5]].forEach(([t, k], i) => { const y0 = base - h + h * t, y1 = y0 + h * .46; poly(B, [[cx, y0], [cx + w * k / 2, y1], [cx - w * k / 2, y1]], mix(c, '#FFFFFF', i * .06), { name: 'Tree' }); poly(B, [[cx, y0], [cx + w * k * .17, y0 + h * .156], [cx + w * k * .06, y0 + h * .13], [cx, y0 + h * .17], [cx - w * k * .07, y0 + h * .125], [cx - w * k * .17, y0 + h * .156]], '#FFFFFF', { name: 'Snow cap' }); }); if (tip) B.solid('star-5', cx - h * .07, base - h * 1.09, h * .14, h * .14, '#FFC93C', { name: 'Star' }); };
    const tx = l ? [[.6, .5, '#2B7A6B'], [.74, .74, '#14564A'], [.88, .6, '#1F6A5C'], [.98, .42, '#2B7A6B']] : [[.08, .27, '#2B7A6B'], [.26, .36, '#1F6A5C'], [.52, .46, '#14564A'], [.77, .34, '#1F6A5C'], [.95, .28, '#2B7A6B']];
    tx.forEach(([fx, fh, c], i) => tree(B.W * fx, gy + B.H * .035, B.H * fh * (l ? 1 : (B.mode === 's' ? .92 : 1)), c, i === (l ? 1 : 2)));
    shape(B, `M0 ${n1(gy + B.H * .02)}Q${n1(B.W * .3)} ${n1(gy - B.H * .03)} ${n1(B.W * .6)} ${n1(gy + B.H * .015)}Q${n1(B.W * .85)} ${n1(gy + B.H * .04)} ${B.W} ${n1(gy)}L${B.W} ${B.H}L0 ${B.H}Z`, '#FFFFFF', { name: 'Snow' });
    if (l) { B.stack({ x: B.x0, y: B.y0, w: B.W * .5 - B.x0, h: gy - B.y0 - B.m * .5 }, [{ t: K.headline, role: 'head', size: 126, fill: C.fg, maxLines: 4 }], { valign: 'middle', grow: 1.1 }); B.stack({ x: B.x0, y: gy + B.H * .035, w: B.cw, h: B.H - gy - B.H * .06 }, [{ t: K.subline, size: 40, fill: C.accent, maxLines: 1 }], { valign: 'middle', grow: 1 }); }
    else { const topT = gy - B.H * .5; B.stack({ x: B.x0, y: B.y0 * .9, w: B.cw, h: Math.max(B.H * .22, topT - B.y0 * .4) }, [{ t: K.headline, role: 'head', size: 124, fill: C.fg, maxLines: 2 }], { align: 'center', valign: 'middle', grow: 1.1 }); B.stack({ x: B.x0, y: gy + B.H * .055, w: B.cw, h: B.H - gy - B.H * .055 - B.m * .7 }, [{ t: K.subline, size: 44, fill: C.accent, maxLines: 3 }], { align: 'center', valign: 'middle', grow: 1.05 }); }
  },
});

// ---------------------------------------------------------------- PODCAST AND VIDEO
T({
  id: 'episode-waveform', name: 'Episode Waveform', cat: 'media', tags: ['podcast', 'new episode', 'audio', 'waveform', 'interview'],
  colors: { bg: '#17483A', fg: '#FFFFFF', accent: '#FFB0CB', muted: '#CDE6DB', soft: '#22614F' },
  fonts: { head: { font: 'dm-serif-display', weight: 400, ls: -10, lh: 1.02 }, body: { font: 'dm-sans', weight: 500, lh: 1.25 } },
  content: { headline: 'What a handmade price should cover', subline: 'With furniture maker Rosa Lindgren', details: ['Episode 12, 34 minutes', 'The Workbench Hour'] },
  layout(B, C, K) {
    B.setBg(C.bg);
    const l = B.mode === 'l', wy = B.H * (l ? .66 : .62), wh = B.H * (l ? .27 : .26), n = l ? 54 : 38, st = B.W / n, r = rnd(5), play = Math.floor(n * .36);
    for (let i = 0; i < n; i++) { const e = .18 + .82 * Math.abs(Math.sin(i * .37) * Math.cos(i * .11 + .6)) * (.55 + r() * .45), h = Math.max(st * .6, wh * e); B.rect(st * i + st * .2, wy - h / 2, st * .6, h, i <= play ? C.accent : mix(C.bg, '#BFE8D6', .45), { radius: st * .3, name: 'Wave bar', bleed: false }); }
    const px = st * (play + .5); B.rect(px - B.u(4), wy - wh * .62, B.u(8), wh * 1.24, C.fg, { name: 'Playhead', bleed: false }); B.ellipse(px - B.u(20), wy - wh * .62 - B.u(20), B.u(40), B.u(40), C.fg, { name: 'Playhead dot' });
    B.stack({ x: B.x0, y: B.y0, w: B.cw * (l ? .86 : 1), h: wy - wh * .62 - B.y0 - B.m * .6 }, [{ t: K.headline, role: 'head', size: 134, fill: C.fg, maxLines: l ? 2 : 4 }, { t: K.subline, size: 48, fill: C.accent, mt: 22, maxLines: 2 }], { grow: 1.15 });
    const fy = wy + wh * .62 + B.m * .35, fh = B.y1 - fy, fs = Math.min(B.u(42), fh * .6);
    B.txt(K.details[1], B.x0, B.y1 - fs * 1.25, B.cw * .5, { size: fs, weight: 700, fill: C.fg, maxLines: 1 }); B.txt(K.details[0], B.x0 + B.cw * .5, B.y1 - fs * 1.25, B.cw * .5, { size: fs, fill: C.muted, align: 'right', maxLines: 1 });
  },
});

T({
  id: 'press-play', name: 'Press Play', cat: 'media', tags: ['video', 'new video', 'tutorial', 'channel', 'how to'],
  colors: { bg: '#B5EDE1', fg: '#16294A', accent: '#F0386B', muted: '#2F4668', soft: '#FFFFFF' },
  fonts: { head: { font: 'urbanist', weight: 800, ls: -30, lh: 1 }, body: { font: 'urbanist', weight: 600, lh: 1.2 } },
  content: { headline: 'Fix a wobbly chair in four minutes', subline: 'New on the channel. You need glue, a clamp and patience.', time: '1:26|4:12' },
  layout(B, C, K) {
    B.setBg(C.bg);
    const l = B.mode === 'l', vw = l ? B.W * .56 : B.W - B.m * 1.2, vh = l ? Math.min(vw * .72, B.H - B.m * 2) : Math.min(vw * .76, B.H * .58), vx = l ? B.W - vw - B.m * .8 : B.m * .6, vy = l ? (B.H - vh) / 2 : B.m * .6, bar = B.u(92);
    B.rect(vx, vy, vw, vh, C.fg, { name: 'Player', bleed: false, radius: B.u(18) });
    B.photo(vx + B.u(12), vy + B.u(12), vw - B.u(24), vh - bar - B.u(12), { mask: 'rounded', radius: B.u(10), c1: '#FFC9A3', c2: '#E07A4B', ink: '#FFFFFF', bleed: false });
    const [a, b] = cut(K.time), by = vy + vh - bar / 2, tx = vx + B.u(130), tw = vw - B.u(270);
    B.txt(a, vx + B.u(26), by - B.u(20), B.u(94), { size: B.u(37), fill: '#FFFFFF', maxLines: 1 }); B.txt(b, vx + vw - B.u(120), by - B.u(20), B.u(94), { size: B.u(37), fill: '#FFFFFF', align: 'right', maxLines: 1 });
    B.rect(tx, by - B.u(5), tw, B.u(10), '#5B6F92', { radius: B.u(5), name: 'Track', bleed: false }); B.rect(tx, by - B.u(5), tw * .34, B.u(10), C.accent, { radius: B.u(5), name: 'Played', bleed: false }); B.ellipse(tx + tw * .34 - B.u(15), by - B.u(15), B.u(30), B.u(30), '#FFFFFF', { name: 'Scrubber' });
    const pd = B.u(l ? 150 : 180), pcx = vx + vw * .84, pcy = vy + vh - bar - pd * .62; B.ellipse(pcx - pd / 2, pcy - pd / 2, pd, pd, C.accent, { name: 'Play button' }); poly(B, [[pcx - pd * .14, pcy - pd * .22], [pcx + pd * .24, pcy], [pcx - pd * .14, pcy + pd * .22]], '#FFFFFF', { name: 'Play' });
    const t = l ? { x: B.x0, y: B.y0, w: vx - B.x0 - B.m * .7, h: B.ch } : { x: B.x0, y: vy + vh + B.m * .6, w: B.cw, h: B.y1 - vy - vh - B.m * .6 };
    B.stack(t, [{ t: K.headline, role: 'head', size: 124, fill: C.fg, maxLines: l ? 5 : 3 }, { t: K.subline, size: 43, fill: C.muted, mt: 18, maxLines: 5 }], { valign: 'middle', grow: 1.1 });
  },
});

T({
  id: 'then-and-now', name: 'Then and Now', cat: 'business', tags: ['before and after', 'comparison', 'renovation', 'results', 'transformation'],
  colors: { bg: '#FFFFFF', fg: '#1A2238', accent: '#007D69', muted: '#4C5670', soft: '#DDEAE7' },
  fonts: { head: { font: 'space-grotesk', weight: 700, ls: -35, lh: 1 }, body: { font: 'space-grotesk', weight: 500, lh: 1.25 } },
  content: { headline: 'Same kitchen, eleven days apart', subline: 'New fronts, new counter, original cabinets.', details: ['Before', 'After'] },
  layout(B, C, K) {
    B.setBg(C.bg);
    const l = B.mode === 'l', pw = l ? B.W * .64 : B.W, ph = l ? B.H : B.H * .7, mid = pw * .5, tg = B.u(74), fs = B.u(42);
    B.photo(0, 0, mid, ph, { c1: '#C9C6C0', c2: '#77736C', ink: '#FFFFFF' }); B.photo(mid, 0, pw - mid, ph, { c1: '#BFE8DC', c2: '#2F9C86', ink: '#FFFFFF' });
    B.rect(mid - B.u(5), 0, B.u(10), ph, '#FFFFFF', { name: 'Divider' });
    const kd = B.u(112), ky = ph * .56; B.ellipse(mid - kd / 2, ky - kd / 2, kd, kd, '#FFFFFF', { name: 'Handle' }); B.icon('chevrons-left-right', mid - kd * .32, ky - kd * .32, kd * .64, C.fg, { sw: 2.2, name: 'Handle arrows' });
    [[0, K.details[0], C.fg], [mid + B.u(5), K.details[1], C.accent]].forEach(([x, t, c], i) => { const w = B.u(i ? 190 : 220); B.rect(x, 0, w, tg, c, { name: 'Label', bleed: false }); B.txt(t, x + B.u(20), tg / 2 - fs * .62, w - B.u(40), { size: fs, weight: 700, fill: '#FFFFFF', align: 'center', maxLines: 1 }); });
    const t = l ? { x: pw + B.m * .9, y: B.y0, w: B.W - pw - B.m * 1.8, h: B.ch } : { x: B.x0, y: ph + B.m * .5, w: B.cw, h: B.H - ph - B.m };
    B.stack(t, [{ t: K.headline, role: 'head', size: l ? 92 : 104, fill: C.fg, maxLines: l ? 5 : 2 }, { t: K.subline, size: 42, fill: C.muted, mt: 18, maxLines: 4 }], { valign: 'middle', grow: 1.1 });
  },
});

export const POST_TEMPLATES = D;
