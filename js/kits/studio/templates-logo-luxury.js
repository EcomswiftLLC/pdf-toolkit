// Design Studio: luxury logo templates, part A (foil wordmarks, monograms in rings, arches and shields, frames, seals, art deco marks).
// Every design sits on a plate (the palette background) and uses metallic "foil" gradients derived from the palette accent.
// All artwork is original (paths, rings, shapes from data/shapes.js). Names of 1 to 40 characters, with or without tagline, are fitted by the layout toolkit.
import {
  lux, T, B, col, row, sp, R, S, X, put, newEl, pathEl, inkEl, ringEl, contrast, frameEl, lineEl, arcSegs, arcPts, pol, chamferPts, archPts, polysOf, fanCmds, rayCmds, tickCmds, gemCmds, crownCmds, mix,
} from './templates-logo-luxury-kit.js';

// ---------------------------------------------------------------------------------------------------- wordmarks
lux('lux-foil-wordmark', 'Gilt Wordmark', ['wordmark', 'foil', 'caps'], { palette: 'obsidian-champagne', pairing: 'atelier' }, (L, H) => {
  const name = H.nm({ size: 104, w: 500, ls: 160, up: true, maxW: 780, maxLines: 2, minSize: 44 });
  const W = Math.min(780, Math.max(420, name.w + 40));
  return put(col([H.orn(W), 46, name, 46, H.orn(W), L.tag ? 40 : null, H.tg()])).els;
});

lux('lux-didone-stack', 'Didone Stack', ['stacked', 'foil', 'serif'], { palette: 'emerald-antique', pairing: 'velour' }, (L, H) => {
  const name = H.nm({ size: 170, w: 500, ls: -10, maxW: 700, maxLines: 3, minSize: 70, step: 1.5 });
  return put(col([S('star-4', 28, 28, H.foil(135), { n: 'Star' }), 34, name, 38, H.orn(300), L.tag ? 32 : null, H.tg()])).els;
});

lux('lux-two-tone', 'Two Tone Serif', ['wordmark', 'italic', 'foil'], { palette: 'burgundy-rose', pairing: 'maison' }, (L, H) => {
  const ws = L.words, first = ws.length > 1 ? ws[0] : L.name, rest = ws.length > 1 ? ws.slice(1).join(' ') : '';
  const a = H.nm({ t: first, size: 190, w: 500, ls: -8, up: false, maxW: 720, maxLines: 1, minSize: 80, minW: 360 });
  const gap = Math.max(20, a.size * (!H.latin(first) ? .34 : /[\/(),;:jgpqyJ]/.test(first) ? .3 : .17));
  const second = rest || L.tag;
  const b = second ? B({ f: L.hf, fill: L.P.fg, t: second, size: 74, w: 400, it: true, ls: 20, maxW: 640, maxLines: 2, minSize: 30, minW: 0 }) : null;
  const sub = rest && L.tag ? H.tg() : null;
  return put(col([a, b ? gap : null, b, b ? 36 : null, H.rule(Math.max(220, a.w * .5)), sub ? 30 : null, sub])).els;
});

lux('lux-maison-lines', 'Maison Lines', ['wordmark', 'rules', 'caps'], { palette: 'ivory-bronze', pairing: 'regal' }, (L, H) => {
  const name = H.ink({ size: 92, w: 500, ls: 220, up: true, maxW: 600, maxLines: 2, minSize: 36 });
  const sideW = Math.min(150, Math.max(0, (900 - name.w - 90) / 2));
  const main = name.lines === 1 && sideW > 40 ? H.ctr(row([R(sideW, 2, H.fade('l')), 38, name, 38, R(sideW, 2, H.fade('r'))], { valign: 'middle' })) : col([R(240, 2, H.fade()), 40, name, 40, R(240, 2, H.fade())]);
  const it = L.tag ? B({ f: L.hf, fill: H.accentInk, t: L.tag, size: 40, w: 400, it: true, maxW: 640, maxLines: 2, minSize: 22, minW: 0 }) : null;
  return put(col([main, it ? 44 : null, it])).els;
});

lux('lux-ornate-caps', 'Ornate Caps', ['wordmark', 'ornament', 'classic'], { palette: 'ivory-bronze', pairing: 'grand' }, (L, H) => {
  const name = H.ink({ size: 82, w: 500, ls: 240, up: true, maxW: 760, maxLines: 2, minSize: 36 });
  return put(col([S('div-scroll', 330, 33, H.foil(90), { n: 'Divider' }), 42, name, 42, S('div-scroll', 330, 33, H.foil(90), { flipY: true, n: 'Divider' }), L.tag ? 34 : null, H.tg()])).els;
});

lux('lux-script-signature', 'Foil Signature', ['script', 'foil', 'signature'], { palette: 'obsidian-champagne', pairing: 'signature' }, (L, H) => {
  const name = B({ f: L.own('great-vibes'), fill: H.foil(100), t: L.name, size: 230, maxW: 760, maxLines: 2, minSize: 90, step: 1.75, minW: L.name.length < 4 ? 0 : 420 });
  return put(col([name, 50, H.orn(320), L.tag ? 34 : null, H.tg({ ls: 360 })])).els;
});

lux('lux-script-initial', 'Script Initial', ['script', 'monogram', 'caps'], { palette: 'ivory-emerald', pairing: 'bridal' }, (L, H) => {
  const ch = Array.from(L.ini)[0] || 'A';
  const big = T({ f: L.own('allura'), t: ch, size: 330, fill: H.foil(120), mid: 'x' });
  const name = H.ink({ f: L.bf, size: 44, w: 500, ls: 420, up: true, maxW: 740, maxLines: 2, minSize: 20 });
  return put(col([sp(108), big, 96, name, L.tag ? 22 : null, H.tg()]), 500, 500).els;
});

// ---------------------------------------------------------------------------------------------------- monograms
lux('lux-ring-monogram', 'Double Ring Monogram', ['monogram', 'ring', 'foil'], { palette: 'navy-pale-gold', pairing: 'velour' }, (L, H) => {
  const r = 206, W = 2 * r + 40, ini = H.ini(172, { maxW: 240 });
  const knob = (px, cy) => [...S('diamond', 32, 32, L.P.bg).at(px - 16, cy - 16), ...S('diamond', 17, 17, H.foil(135), { n: 'Diamond' }).at(px - 8.5, cy - 8.5)];
  const mark = X(W, W, (x, y) => {
    const cx = x + W / 2, cy = y + W / 2;
    return [ringEl(cx, cy, r, 3.4, H.foil(135), 'Outer ring'), ringEl(cx, cy, r - 16, 1.2, H.foil(45), 'Inner ring'), ...H.cen(ini, cx, cy), ...knob(cx - r, cy), ...knob(cx + r, cy)];
  });
  const name = H.ink({ f: L.bf, size: 38, w: 400, ls: 380, up: true, maxW: 740, maxLines: 2, minSize: 20 });
  return put(col([mark, 36, name, L.tag ? 20 : null, H.tg()])).els;
});

lux('lux-diamond-monogram', 'Diamond Monogram', ['monogram', 'diamond', 'foil'], { palette: 'burgundy-rose', pairing: 'orfevre' }, (L, H) => {
  const s = 262, d = s * Math.SQRT2, W = d + 30, ini = H.ini(128, { maxW: 170 });
  const sq = (cx, cy, size, sw, ang, n) => { const k = size * Math.SQRT2 / 2; return inkEl([{ pts: [[cx, cy - k], [cx + k, cy], [cx, cy + k], [cx - k, cy]], closed: true }], sw, H.foil(ang), { n }); };
  const mark = X(W, W, (x, y) => {
    const cx = x + W / 2, cy = y + W / 2, a = sq(cx, cy, s, 3.4, 135, 'Outer diamond'), b = sq(cx, cy, s - 28, 1.2, 45, 'Inner diamond');
    const dot = (px, py) => S('disc', 12, 12, H.foil(135), { n: 'Dot' }).at(px - 6, py - 6);
    return [a, b, ...H.cen(ini, cx, cy), ...dot(cx, cy - d / 2), ...dot(cx, cy + d / 2), ...dot(cx - d / 2, cy), ...dot(cx + d / 2, cy)];
  });
  const name = H.ink({ size: 46, w: 500, ls: 340, up: true, maxW: 740, maxLines: 2, minSize: 22 });
  return put(col([mark, 40, name, L.tag ? 22 : null, H.tg()])).els;
});

lux('lux-arch-monogram', 'Arch Monogram', ['monogram', 'arch', 'foil'], { palette: 'ivory-bronze', pairing: 'maison' }, (L, H) => {
  const w = 290, hgt = 392, W = w + 20, ini = H.ini(120, { maxW: 180, w: 300 });
  const mark = X(W, hgt + 10, (x, y) => {
    const cx = x + W / 2, base = y + hgt;
    return [
      inkEl([{ pts: archPts(cx, base, w, y + 4) }], 3.4, H.foil(150), { n: 'Outer arch' }),
      inkEl([{ pts: archPts(cx, base, w - 30, y + 19) }], 1.2, H.foil(30), { n: 'Inner arch' }),
      lineEl(cx - w / 2 - 12, base, cx + w / 2 + 12, base, 3.4, H.foil(90), 'Base line'),
      ...S('star-4', 28, 28, H.foil(135), { n: 'Star' }).at(cx - 14, y + 92),
      ...H.cen(ini, cx, y + hgt * .6),
    ];
  });
  const name = H.ink({ size: 40, w: 500, ls: 360, up: true, maxW: 740, maxLines: 2, minSize: 20 });
  return put(col([mark, 40, name, L.tag ? 22 : null, H.tg()])).els;
});

lux('lux-interlock', 'Interlocked Initials', ['monogram', 'outline', 'foil'], { palette: 'black-platinum', pairing: 'atelier' }, (L, H) => {
  const chars = Array.from(L.ini), sz = 300;
  const a = T({ f: L.hf, t: chars[0] || 'A', size: sz, w: 400, up: true, fill: H.foil(120) });
  let mono;
  if (chars.length > 1) {
    const b = T({ f: L.hf, t: chars.slice(1).join(''), size: sz, w: 400, up: true, fill: '#00000000', stroke: { color: H.hi, w: 2.6 } });
    const ov = Math.min(a.w, b.w) * .3, W = a.w + b.w - ov;
    mono = X(W, a.h, (x, y) => [...a.at(x, y, a.w, 'left'), ...b.at(x + a.w - ov, y, b.w, 'left')]);
  } else mono = a;
  const name = H.ink({ f: L.bf, size: 38, w: 400, ls: 420, up: true, maxW: 740, maxLines: 2, minSize: 20 });
  return put(col([mono, 40, H.orn(240), 36, name, L.tag ? 22 : null, H.tg()])).els;
});

lux('lux-disc-lockup', 'Foil Disc Lockup', ['monogram', 'horizontal', 'disc'], { palette: 'burgundy-rose', pairing: 'noble' }, (L, H) => {
  const dsz = 190, ini = T({ f: L.hf, t: L.ini, size: 96, w: 500, ls: 20, up: true, fill: H.knock(), maxW: 130, n: 'Knockout' });
  const disc = X(dsz, dsz, (x, y) => [...S('disc', dsz, dsz, { type: 'linear', angle: 135, stops: H.foilLight(135).stops }, { n: 'Disc' }).at(x, y), ...H.cen(ini, x + dsz / 2, y + dsz / 2)]);
  const right = col([H.nm({ size: 78, w: 500, ls: 90, up: true, maxW: 500, maxLines: 3, minSize: 30, align: 'left', minW: 0 }), L.tag ? 20 : null, H.tg({ maxW: 500, align: 'left', size: 24 })], { align: 'left' });
  const hh = Math.max(right.h + 30, dsz);
  return put(row([disc, 42, R(2, hh, H.fade()), 42, right], { valign: 'middle' })).els;
});

lux('lux-horizontal-square', 'Hallmark Lockup', ['monogram', 'horizontal', 'square'], { palette: 'emerald-antique', pairing: 'palais' }, (L, H) => {
  const sz = 176, ini = H.ini(92, { maxW: 120 });
  const tile = X(sz, sz, (x, y) => [
    inkEl([{ pts: chamferPts(x + 2, y + 2, sz - 4, sz - 4, 24), closed: true }], 3.2, H.foil(135), { n: 'Outer frame' }),
    inkEl([{ pts: chamferPts(x + 14, y + 14, sz - 28, sz - 28, 16), closed: true }], 1.2, H.foil(45), { n: 'Inner frame' }),
    ...H.cen(ini, x + sz / 2, y + sz / 2),
  ]);
  const right = col([H.ink({ size: 72, w: 400, ls: 160, up: true, maxW: 500, maxLines: 3, minSize: 28, align: 'left', minW: 0 }), L.tag ? 20 : null, H.tg({ maxW: 500, align: 'left', size: 24 })], { align: 'left' });
  return put(row([tile, 46, right], { valign: 'middle' })).els;
});

// ---------------------------------------------------------------------------------------------------- crests
lux('lux-shield-crest', 'Laurel Shield Crest', ['crest', 'laurel', 'shield'], { palette: 'black-platinum', pairing: 'regal' }, (L, H) => {
  const ini = H.ini(78, { maxW: 108, w: 500 }), sw = 196, sh = 238;
  const shield = X(sw, sh, (x, y) => [...S('shield-frame', sw, sh, H.foil(150), { n: 'Shield' }).at(x, y), ...H.cen(ini, x + sw / 2, y + sh * .47)]);
  const mark = H.ctr(row([S('laurel', 134, 306, H.foil(150), { n: 'Laurel' }), 4, shield, 4, S('laurel', 134, 306, H.foil(30), { flipX: true, n: 'Laurel' })], { valign: 'middle' }));
  const name = H.ink({ size: 62, w: 600, ls: 200, up: true, maxW: 740, maxLines: 2, minSize: 26 });
  return put(col([mark, 40, name, L.tag ? 24 : null, H.tg()])).els;
});

lux('lux-laurel-wreath', 'Laurel Wreath', ['crest', 'laurel', 'monogram'], { palette: 'emerald-antique', pairing: 'atelier' }, (L, H) => {
  const ini = H.ini(190, { maxW: 250 });
  const mw = Math.max(ini.w + 60, 240), mid = X(mw, 320, (x, y) => [...H.cen(ini, x + mw / 2, y + 160)]);
  const wreath = H.ctr(row([S('laurel', 154, 336, H.foil(150), { n: 'Laurel' }), 10, mid, 10, S('laurel', 154, 336, H.foil(30), { flipX: true, n: 'Laurel' })], { valign: 'middle' }));
  const name = H.ink({ f: L.bf, size: 44, w: 400, ls: 380, up: true, maxW: 740, maxLines: 2, minSize: 22 });
  return put(col([wreath, 30, name, L.tag ? 22 : null, H.tg()])).els;
});

lux('lux-engraved-frame', 'Engraved Frame', ['frame', 'ornament', 'certificate'], { palette: 'cream-espresso', pairing: 'noble' }, (L, H) => {
  const name = H.nm({ size: 84, w: 500, ls: 200, up: true, maxW: 540, maxLines: 2, minSize: 34 });
  const g = put(col([name, 34, H.orn(Math.min(380, name.w + 20)), L.tag ? 32 : null, H.tg({ maxW: 520 })]));
  const w = Math.max(g.w + 240, 640), h = g.h + 210, x0 = 500 - w / 2, y0 = 500 - h / 2, cs = 70, ins = 28;
  const corner = (px, py, fx, fy) => S('corner-curl', cs, cs, H.foil(135), { flipX: fx, flipY: fy, n: 'Corner' }).at(px, py);
  return [
    frameEl(x0, y0, w, h, 3.4, H.foil(135), { n: 'Outer frame' }), frameEl(x0 + 14, y0 + 14, w - 28, h - 28, 1.2, H.foil(45), { n: 'Inner frame' }),
    ...corner(x0 + ins, y0 + ins, false, false), ...corner(x0 + w - ins - cs, y0 + ins, true, false), ...corner(x0 + ins, y0 + h - ins - cs, false, true), ...corner(x0 + w - ins - cs, y0 + h - ins - cs, true, true),
    ...g.els,
  ];
});

lux('lux-deco-frame', 'Deco Frame', ['frame', 'art deco', 'chamfer'], { palette: 'onyx-copper', pairing: 'grand' }, (L, H) => {
  const name = H.nm({ size: 80, w: 500, ls: 200, up: true, maxW: 560, maxLines: 2, minSize: 32 });
  const g = put(col([name, L.tag ? 38 : null, H.tg({ maxW: 540 })]));
  const w = Math.max(g.w + 200, 620), h = Math.max(g.h + 200, 340), x0 = 500 - w / 2, y0 = 500 - h / 2, c = 38;
  const knob = (px, py) => [...S('diamond', 34, 34, L.P.bg).at(px - 17, py - 17), ...S('diamond', 18, 18, H.foil(135), { n: 'Diamond' }).at(px - 9, py - 9)];
  return [
    inkEl([{ pts: chamferPts(x0, y0, w, h, c), closed: true }], 3.4, H.foil(135), { n: 'Outer frame' }),
    inkEl([{ pts: chamferPts(x0 + 16, y0 + 16, w - 32, h - 32, c - 12), closed: true }], 1.2, H.foil(45), { n: 'Inner frame' }),
    ...knob(500, y0), ...knob(500, y0 + h), ...g.els,
  ];
});

lux('lux-cartouche', 'Cartouche', ['frame', 'pill', 'foil'], { palette: 'navy-pale-gold', pairing: 'palais' }, (L, H) => {
  const name = H.ink({ size: 62, w: 400, ls: 260, up: true, maxW: 560, maxLines: 2, minSize: 30, minW: 0 });
  const w = Math.max(name.w + 190, 520), h = Math.max(170, name.h + 120);
  const pill = X(w, h, (x, y) => [frameEl(x, y, w, h, 3.4, H.foil(135), { radius: h / 2, n: 'Outer pill' }), frameEl(x + 11, y + 11, w - 22, h - 22, 1.2, H.foil(45), { radius: (h - 22) / 2, n: 'Inner pill' }), ...name.at(x + (w - name.w) / 2, y + (h - name.h) / 2, name.w, 'center')]);
  return put(col([S('star-4', 26, 26, H.foil(135), { n: 'Star' }), 34, pill, L.tag ? 40 : null, H.tg()])).els;
});

lux('lux-plaque', 'Foil Plaque', ['plaque', 'foil', 'knockout'], { palette: 'obsidian-champagne', pairing: 'velour' }, (L, H) => {
  const name = B({ n: 'Knockout', f: L.hf, fill: H.knock(), t: L.name, size: 82, w: 600, ls: 150, up: true, maxW: 600, maxLines: 2, minSize: 30, minW: 300 });
  const w = Math.max(name.w + 150, 520), h = name.h + 150;
  const plaque = X(w, h, (x, y) => [
    newEl('shape', { kind: 'rect', x, y, w, h, fill: H.foilLight(100), stroke: null, name: 'Plaque' }),
    frameEl(x + 14, y + 14, w - 28, h - 28, 1.6, H.knock() + 'cc', { n: 'Plaque keyline' }),
    ...name.at(x + (w - name.w) / 2, y + (h - name.h) / 2, name.w, 'center'),
  ]);
  return put(col([plaque, L.tag ? 40 : null, H.tg()])).els;
});

// ---------------------------------------------------------------------------------------------------- emblems on a circle
lux('lux-seal-emblem', 'Engraved Seal', ['seal', 'emblem', 'curved text'], { palette: 'obsidian-champagne', pairing: 'regal' }, (L, H) => {
  const cx = 500, cy = 500, mid = 304, nameArc = H.latin(L.name), tagArc = H.latin(L.tag);
  const els = [
    ringEl(cx, cy, 372, 5, H.foil(135), 'Seal ring'), ringEl(cx, cy, 354, 1.4, H.foil(45), 'Seal hairline'),
    ringEl(cx, cy, 258, 1.4, H.foil(45), 'Band edge'), ringEl(cx, cy, 242, 3.4, H.foil(135), 'Inner ring'),
  ];
  if (nameArc) {
    const top0 = H.arc({ t: L.name, f: L.hf, w: 600, size: 76, ls: 200, cx, cy, r: mid, maxDeg: 160, minSize: 20 });
    const top = H.arc({ t: L.name, f: L.hf, w: 600, size: top0.size, ls: 200, cx, cy, r: mid - top0.cap / 2, maxDeg: 160, minSize: 20, fill: H.foilFor(top0.size) });
    els.push(top.el);
  }
  if (L.tag && tagArc) {
    const b0 = H.arc({ t: L.tag, f: L.bf, w: 500, size: 30, ls: 240, cx, cy, r: mid, pos: 'bottom', maxDeg: 150, minSize: 14 });
    const b = H.arc({ t: L.tag, f: L.bf, w: 500, size: b0.size, ls: 240, cx, cy, r: mid + b0.cap / 2, pos: 'bottom', maxDeg: 150, minSize: 14, fill: L.P.muted });
    els.push(b.el);
  } else if (L.tag) {
    const tg = H.tg({ maxW: 440, maxLines: 1, size: 26 });
    els.push(...tg.at(cx - tg.w / 2, cy + 304 - tg.h / 2, tg.w, 'center'));
  } else els.push(...S('diamond', 22, 22, H.foil(135), { n: 'Diamond' }).at(cx - 11, cy + mid - 11));
  const star = a => { const p = pol(cx, cy, mid, a); return S('star-4', 30, 30, H.foil(135), { n: 'Star' }).at(p[0] - 15, p[1] - 15); };
  els.push(...star(0), ...star(180));
  if (nameArc) { const ini = H.ini(190, { maxW: 280 }); els.push(...H.cen(ini, cx, cy - 18), ...H.orn(190).at(cx - 95, cy + 112, 190, 'left')); }
  else { const flat = H.nm({ size: 96, w: 600, ls: 160, up: true, maxW: 400, maxLines: 3, minSize: 24, minW: 0 }); els.push(...H.cen(flat, cx, cy - 8), ...H.orn(190).at(cx - 95, cy + flat.h / 2 + 34, 190, 'left')); }
  return els;
});

lux('lux-dial-emblem', 'Chronometer Dial', ['emblem', 'watch', 'ticks'], { palette: 'navy-pale-gold', pairing: 'orfevre' }, (L, H) => {
  const cx = 500, cy = 500;
  const name = H.nm({ size: 104, w: 500, ls: 200, up: true, maxW: 520, lines: L.multi ? 2 : 1, maxLines: 3, minSize: 26, minW: 0 });
  const body = col([S('diamond', 18, 18, H.foil(135), { n: 'Diamond' }), 26, name, L.tag ? 24 : null, H.tg({ maxW: 400, size: 22 }), L.tag ? 22 : 30, H.orn(160, 10, 12)]);
  const g = put(body, cx, cy);
  return [pathEl(tickCmds(cx, cy, 332, 372), { fill: H.foil(135), n: 'Ticks' }), ringEl(cx, cy, 310, 1.4, H.foil(45), 'Dial ring'), ringEl(cx, cy, 298, 3.2, H.foil(135), 'Dial ring heavy'), ...g.els];
});

lux('lux-wax-seal', 'Wax Seal', ['seal', 'wax', 'monogram'], { palette: 'bordeaux-ivory', pairing: 'maison' }, (L, H) => {
  const A = L.P.accent, sz = 320, wax = { type: 'radial', cx: .38, cy: .32, stops: [[0, mix(A, '#ffffff', .22)], [.55, A], [1, mix(A, '#000000', .42)]] };
  // pressed initials: pale on a dark wax, dark on a light (gold or silver) wax, whichever contrasts more; the opposite tone is the emboss edge
  const pale = mix(A, '#ffffff', .8), deep = mix(A, '#000000', .72), usePale = contrast(pale, A) >= contrast(deep, A);
  const ini = T({ f: L.hf, t: L.ini, size: 128, w: 600, ls: 20, up: true, fill: usePale ? pale : deep, maxW: 180, n: 'Wax initials' });
  const shI = T({ f: L.hf, t: L.ini, size: ini.size, w: 600, ls: 20, up: true, fill: usePale ? mix(A, '#000000', .55) : mix(A, '#ffffff', .6), maxW: 180, n: 'Emboss shadow' });
  const seal = X(sz, sz, (x, y) => {
    const body = S('seal-12', sz, sz, wax, { n: 'Wax' }).at(x, y)[0]; body.shadow = { x: 0, y: 14, blur: 28, color: '#00000066' };
    const cxx = x + sz / 2, cyy = y + sz / 2;
    return [body, ...S('ring-fine', 232, 232, mix(A, '#ffffff', .34), { n: 'Rim light' }).at(cxx - 116 + 2, cyy - 116 + 2), ...S('ring-fine', 232, 232, mix(A, '#000000', .38), { n: 'Rim' }).at(cxx - 116, cyy - 116), ...H.cen(shI, cxx + (usePale ? -2.5 : 2.5), cyy + (usePale ? -2.5 : 2.5)), ...H.cen(ini, cxx, cyy)];
  });
  const name = H.ink({ f: L.bf, size: 46, w: 500, ls: 380, up: true, maxW: 740, maxLines: 2, minSize: 22 });
  return put(col([seal, 52, name, L.tag ? 22 : null, H.tg()])).els;
});

// ---------------------------------------------------------------------------------------------------- art deco and line art marks
lux('lux-deco-fan', 'Deco Fan', ['art deco', 'fan', 'foil'], { palette: 'onyx-copper', pairing: 'salon' }, (L, H) => {
  const k = 1.22, W = 380 * k, Hh = 205 * k;
  const mark = X(W, Hh, (x, y) => {
    const cx = x + W / 2, cy = y + 188 * k;
    return [
      pathEl(fanCmds(cx, cy, 46 * k, 178 * k, 9, 3.4), { fill: H.foil(60), n: 'Fan' }),
      pathEl([['M', cx - 30 * k, cy], ...arcSegs(cx, cy, 30 * k, 180, 360), ['Z']], { fill: H.foil(120), n: 'Fan hub' }),
      inkEl([{ pts: arcPts(cx, cy, 192 * k, 180, 360) }], 1.8, H.foil(90), { n: 'Fan arc' }),
      lineEl(x, cy + 14 * k, x + W, cy + 14 * k, 2.4, H.fade(), 'Base'),
    ];
  });
  const name = H.ink({ size: 74, w: 400, ls: 300, up: true, maxW: 760, maxLines: 2, minSize: 30 });
  return put(col([mark, 42, name, L.tag ? 28 : null, H.tg()])).els;
});

lux('lux-sunburst-monogram', 'Sunburst Monogram', ['art deco', 'sunburst', 'monogram'], { palette: 'black-platinum', pairing: 'regal' }, (L, H) => {
  const W = 440, ini = H.ini(112, { maxW: 150, w: 500 });
  const mark = X(W, W, (x, y) => {
    const cx = x + W / 2, cy = y + W / 2;
    return [pathEl(rayCmds(cx, cy, 150, 218, 184, 48, 1.5), { fill: H.foil(135), n: 'Rays' }), ringEl(cx, cy, 128, 3.2, H.foil(135), 'Ring'), ringEl(cx, cy, 114, 1.2, H.foil(45), 'Inner ring'), ...H.cen(ini, cx, cy)];
  });
  const name = H.ink({ size: 44, w: 500, ls: 360, up: true, maxW: 740, maxLines: 2, minSize: 22 });
  return put(col([mark, 26, name, L.tag ? 22 : null, H.tg()])).els;
});

lux('lux-deco-arches', 'Deco Arches', ['art deco', 'arches', 'line art'], { palette: 'ivory-bronze', pairing: 'grand' }, (L, H) => {
  const W = 400, Hh = 300;
  const mark = X(W, Hh + 16, (x, y) => {
    const cx = x + W / 2, base = y + Hh, cy0 = y + 198;
    const els = [];
    [[160, 4], [126, 3.4], [92, 2.8], [58, 2.2], [24, 1.8]].map(([r, sw]) => [r * 1.2, sw]).forEach(([r, sw], i) => els.push(inkEl([{ pts: [[cx - r, base], [cx - r, cy0], ...arcPts(cx, cy0, r, 180, 360).slice(1, -1), [cx + r, cy0], [cx + r, base]] }], sw, H.foil(150 - i * 10), { n: 'Arch' })));
    els.push(lineEl(cx - 228, base, cx + 228, base, 3.4, H.fade(), 'Base'));
    return els;
  });
  const name = H.ink({ size: 68, w: 500, ls: 280, up: true, maxW: 760, maxLines: 2, minSize: 30 });
  return put(col([mark, 38, name, L.tag ? 26 : null, H.tg()])).els;
});

lux('lux-gem', 'Gem Line Mark', ['gem', 'jewellery', 'line art'], { palette: 'burgundy-rose', pairing: 'bijoux' }, (L, H) => {
  const W = 310, Hh = 246;
  const mark = X(W + 10, Hh + 10, (x, y) => [inkEl(polysOf(gemCmds(x + 5, y + 5, W, Hh)), 2.8, H.foil(150), { n: 'Gem', round: true })]);
  const name = H.nm({ size: 74, w: 400, ls: 300, up: true, maxW: 760, maxLines: 2, minSize: 30 });
  return put(col([mark, 44, name, L.tag ? 28 : null, H.tg()])).els;
});

lux('lux-crown-line', 'Crown Line Mark', ['crown', 'line art', 'regal'], { palette: 'black-platinum', pairing: 'noble' }, (L, H) => {
  const W = 330, Hh = 215;
  const mark = X(W + 40, Hh + 30, (x, y) => {
    const o = crownCmds(x + 20, y + 20, W, Hh);
    return [inkEl(polysOf(o.cmds), 3, H.foil(150), { n: 'Crown', round: true }), ...o.orbs.flatMap((p, i) => S('disc', i % 2 ? 13 : 17, i % 2 ? 13 : 17, H.foil(135), { n: 'Orb' }).at(p[0] - (i % 2 ? 6.5 : 8.5), p[1] - (i % 2 ? 6.5 : 8.5)))];
  });
  const name = H.nm({ size: 76, w: 500, ls: 220, up: true, maxW: 760, maxLines: 2, minSize: 32 });
  return put(col([mark, 40, name, L.tag ? 28 : null, H.tg()])).els;
});

lux('lux-horizon-meridian', 'Meridian', ['horizon', 'sun', 'ring'], { palette: 'navy-pale-gold', pairing: 'velour' }, (L, H) => {
  const W = 400;
  const mark = X(W, W, (x, y) => {
    const cx = x + W / 2, cy = y + W / 2, r = 180, hy = cy + 26;
    return [
      ringEl(cx, cy, r, 3, H.foil(135), 'Ring'),
      pathEl([['M', cx - 100, hy - 5], ...arcSegs(cx, hy - 5, 100, 180, 360), ['Z']], { fill: H.foil(100), n: 'Sun' }),
      lineEl(cx - r - 30, hy, cx + r + 30, hy, 2.6, H.foil(90), 'Horizon'),
      lineEl(cx - 80, hy + 22, cx + 80, hy + 22, 2, H.foil(90), 'Reflection'), lineEl(cx - 54, hy + 40, cx + 54, hy + 40, 2, H.foil(90), 'Reflection'), lineEl(cx - 28, hy + 58, cx + 28, hy + 58, 2, H.foil(90), 'Reflection'),
    ];
  });
  const name = H.ink({ size: 58, w: 500, ls: 340, up: true, maxW: 760, maxLines: 2, minSize: 26 });
  return put(col([mark, 38, name, L.tag ? 24 : null, H.tg()])).els;
});
