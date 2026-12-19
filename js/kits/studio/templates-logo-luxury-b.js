// Design Studio: luxury logo templates, part B (botanical and winged marks, rosette and star, diamonds, rules and corners, arc and summit emblems, frames).
// Same rules as part A: plate colour background, foil gradients from the palette accent, original artwork only.
import {
  lux, T, B, col, row, R, S, X, put, newEl, pathEl, inkEl, ringEl, frameEl, lineEl, arcPts, pol, chamferPts, polysOf, mix,
} from './templates-logo-luxury-kit.js';

lux('lux-olive-cradle', 'Olive Cradle', ['botanical', 'olive', 'foil'], { palette: 'emerald-antique', pairing: 'palais' }, (L, H) => {
  const bw = 190, bh = 264;
  const mark = H.ctr(row([S('olive-branch', bw, bh, H.foil(150), { flipX: true, n: 'Olive branch' }), -22, S('olive-branch', bw, bh, H.foil(30), { n: 'Olive branch' })], { valign: 'bottom' }));
  const name = H.nm({ size: 78, w: 400, ls: 260, up: true, maxW: 760, maxLines: 2, minSize: 30 });
  return put(col([mark, 36, name, L.tag ? 26 : null, H.tg()])).els;
});

lux('lux-wings', 'Winged Monogram', ['wings', 'monogram', 'foil'], { palette: 'black-platinum', pairing: 'atelier' }, (L, H) => {
  const ini = H.ini(132, { maxW: 170 });
  const wing = flip => S('wing', 290, 196, H.foil(flip ? 30 : 150), { flipX: flip, n: 'Wing' });
  const mark = H.ctr(row([wing(true), 14, X(Math.max(ini.w, 80), 196, (x, y) => H.cen(ini, x + Math.max(ini.w, 80) / 2, y + 98)), 14, wing(false)], { valign: 'middle' }));
  const name = H.ink({ size: 56, w: 500, ls: 360, up: true, maxW: 760, maxLines: 2, minSize: 24 });
  return put(col([mark, 40, name, L.tag ? 24 : null, H.tg()])).els;
});

lux('lux-rosette', 'Petal Rosette', ['botanical', 'rosette', 'beauty'], { palette: 'burgundy-rose', pairing: 'salon' }, (L, H) => {
  const W = 300;
  const mark = X(W, W, (x, y) => [...S('ring-fine', W, W, H.foil(135), { n: 'Ring' }).at(x, y), ...S('petals-8', 188, 188, H.foil(60), { n: 'Rosette' }).at(x + 56, y + 56)]);
  const name = H.nm({ size: 74, w: 400, ls: 300, up: true, maxW: 760, maxLines: 2, minSize: 30 });
  return put(col([mark, 40, name, L.tag ? 26 : null, H.tg()])).els;
});

lux('lux-north-star', 'North Star', ['star', 'minimal', 'platinum'], { palette: 'black-platinum', pairing: 'salon' }, (L, H) => {
  const W = 440;
  const mark = X(W, 200, (x, y) => [lineEl(x, y + 100, x + W, y + 100, 1.6, { type: 'linear', angle: 90, stops: [[0, H.A + '00'], [.38, H.hi], [.62, H.hi], [1, H.A + '00']] }, 'Axis'), ...S('star-4', 190, 190, H.foil(135), { n: 'Star' }).at(x + W / 2 - 95, y + 5), ...S('star-4', 34, 34, H.foil(45), { n: 'Star' }).at(x + W / 2 - 170, y + 83), ...S('star-4', 34, 34, H.foil(45), { n: 'Star' }).at(x + W / 2 + 136, y + 83)]);
  const name = H.nm({ size: 76, w: 400, ls: 340, up: true, maxW: 760, maxLines: 2, minSize: 30 });
  return put(col([mark, 34, name, L.tag ? 26 : null, H.tg()])).els;
});

lux('lux-three-diamonds', 'Three Diamonds', ['diamond', 'foil', 'jewellery'], { palette: 'navy-pale-gold', pairing: 'noble' }, (L, H) => {
  const d = (s, a) => S('diamond', s, s, H.foil(a), { n: 'Diamond' });
  const mark = H.ctr(row([d(34, 150), 22, d(74, 135), 22, d(34, 30)], { valign: 'middle' }));
  const name = H.nm({ size: 118, w: 500, ls: 120, up: true, maxW: 780, maxLines: 2, minSize: 44 });
  return put(col([mark, 44, name, 40, H.rule(300), L.tag ? 30 : null, H.tg()])).els;
});

lux('lux-pendulum', 'Pendulum', ['vertical', 'rules', 'minimal'], { palette: 'ivory-emerald', pairing: 'regal' }, (L, H) => {
  const name = H.ink({ size: 92, w: 500, ls: 260, up: true, maxW: 720, maxLines: 2, minSize: 34 });
  return put(col([R(2, 130, H.fadeV('t')), 18, H.dia(16), 40, name, L.tag ? 28 : null, H.tg(), 40, H.dia(16), 18, R(2, 130, H.fadeV('b'))])).els;
});

lux('lux-asym-corners', 'Corner Ornament', ['corners', 'editorial', 'left aligned'], { palette: 'cream-espresso', pairing: 'maison' }, (L, H) => {
  const name = H.ink({ size: 110, w: 500, ls: 120, up: true, maxW: 600, maxLines: 3, minSize: 40, align: 'left', minW: 0 });
  const body = col([name, 34, R(120, 3, H.foil(90), { align: 'left' }), L.tag ? 28 : null, H.tg({ align: 'left', maxW: 560 })], { align: 'left' });
  const c = 112, pad = 96, Wf = Math.max(body.w + 2 * pad, 560), Hf = body.h + 2 * pad, fx = 500 - Wf / 2, fy = 500 - Hf / 2;
  return [...S('corner-double', c, c, H.foil(135), { n: 'Corner' }).at(fx, fy), ...S('corner-double', c, c, H.foil(135), { flipX: true, flipY: true, n: 'Corner' }).at(fx + Wf - c, fy + Hf - c), ...body.at(fx + pad, fy + pad, body.w, 'left')];
});

lux('lux-monogram-rules', 'Monogram Rules', ['monogram', 'rules', 'foil'], { palette: 'obsidian-champagne', pairing: 'velour' }, (L, H) => {
  const ini = H.ini(210, { maxW: 340 });
  const side = Math.max(60, Math.min(240, (880 - ini.w - 80) / 2));
  const top = H.ctr(row([R(side, 2, H.fade('l')), 40, ini, 40, R(side, 2, H.fade('r'))], { valign: 'middle' }));
  const name = H.ink({ f: L.bf, size: 42, w: 400, ls: 420, up: true, maxW: 740, maxLines: 2, minSize: 20 });
  return put(col([top, 44, name, L.tag ? 22 : null, H.tg()])).els;
});

lux('lux-arc-name', 'Arch Lettering', ['curved text', 'arch', 'monogram'], { palette: 'ivory-bronze', pairing: 'grand' }, (L, H) => {
  const cx = 500, cy = 560, r = 250, els = [];
  const t0 = H.latin(L.name) ? H.arc({ t: L.name, f: L.hf, w: 600, size: 84, ls: 220, cx, cy, r, maxDeg: 165, minSize: 22 }) : null;
  if (t0 && t0.size >= 36) els.push(H.arc({ t: L.name, f: L.hf, w: 600, size: t0.size, ls: 220, cx, cy, r, maxDeg: 165, minSize: 22, fill: H.foilFor(t0.size) }).el);
  else { const flat = H.nm({ size: 84, w: 600, ls: 200, up: true, maxW: 640, maxLines: 2, minSize: 24, minW: 0 }); els.push(...flat.at(cx - flat.w / 2, cy - 140 - flat.h, flat.w, 'center')); }
  const ini = H.ini(170, { maxW: 250 });
  els.push(...H.cen(ini, cx, cy - 10), ...H.orn(220).at(cx - 110, cy + 90, 220, 'left'));
  if (L.tag) { const tg = H.tg({ maxW: 600, maxLines: 2 }); els.push(...tg.at(cx - tg.w / 2, cy + 150, tg.w, 'center')); }
  return els;
});

lux('lux-summit', 'Summit Ring', ['mountain', 'ring', 'line art'], { palette: 'emerald-antique', pairing: 'noble' }, (L, H) => {
  const W = 400;
  const mark = X(W, W, (x, y) => {
    const k = 1.15, cx = x + W / 2, cy = y + W / 2, P = (u, v) => [cx + u * k, cy + v * k];
    return [
      ringEl(cx, cy, 188, 3.4, H.foil(135), 'Ring'), ringEl(cx, cy, 172, 1.2, H.foil(45), 'Inner ring'),
      inkEl([{ pts: [P(-112, 62), P(-52, -22), P(-22, 20), P(42, -66), P(112, 62)] }], 3, H.foil(150), { n: 'Peaks', round: true }),
      inkEl([{ pts: [P(-112, 62), P(112, 62)] }], 3, H.foil(90), { n: 'Ground', round: true }),
      inkEl([{ pts: [P(-52, -22), P(-34, 6), P(-52, 0)] }], 1.6, H.foil(40), { n: 'Ridge', round: true }),
      ...S('disc', 24, 24, H.foil(135), { n: 'Sun' }).at(cx - 100 * k - 12, cy - 78 * k - 12),
    ];
  });
  const name = H.ink({ size: 58, w: 500, ls: 340, up: true, maxW: 760, maxLines: 2, minSize: 26 });
  return put(col([mark, 34, name, L.tag ? 24 : null, H.tg()])).els;
});

lux('lux-hex-monogram', 'Hex Hallmark', ['monogram', 'hexagon', 'foil'], { palette: 'onyx-copper', pairing: 'bijoux' }, (L, H) => {
  const W = 380, ini = H.ini(128, { maxW: 170 });
  const hex = (cx, cy, r) => Array.from({ length: 6 }, (_, k) => pol(cx, cy, r, -90 + k * 60));
  const mark = X(W, W, (x, y) => {
    const cx = x + W / 2, cy = y + W / 2;
    return [inkEl([{ pts: hex(cx, cy, 184), closed: true }], 3.4, H.foil(135), { n: 'Hexagon' }), inkEl([{ pts: hex(cx, cy, 166), closed: true }], 1.2, H.foil(45), { n: 'Inner hexagon' }), ...H.cen(ini, cx, cy), ...hex(cx, cy, 184).flatMap(p => S('disc', 13, 13, H.foil(135), { n: 'Dot' }).at(p[0] - 6.5, p[1] - 6.5))];
  });
  const name = H.ink({ size: 54, w: 400, ls: 340, up: true, maxW: 760, maxLines: 2, minSize: 24 });
  return put(col([mark, 38, name, L.tag ? 24 : null, H.tg()])).els;
});

lux('lux-plate-frame', 'Packaging Frame', ['frame', 'packaging', 'foil'], { palette: 'burgundy-rose', pairing: 'orfevre' }, (L, H) => {
  const x0 = 70, y0 = 70, w = 860, h = 860;
  const knob = (px, py) => [...S('diamond', 36, 36, L.P.bg).at(px - 18, py - 18), ...S('diamond', 20, 20, H.foil(135), { n: 'Diamond' }).at(px - 10, py - 10)];
  const name = H.nm({ size: 128, w: 500, ls: 200, up: true, maxW: 680, maxLines: 3, minSize: 36, minW: 0 });
  const body = put(col([S('star-4', 30, 30, H.foil(135), { n: 'Star' }), 36, name, 38, H.orn(300), L.tag ? 30 : null, H.tg({ maxW: 580 })]));
  return [frameEl(x0, y0, w, h, 3.4, H.foil(135), { n: 'Outer frame' }), frameEl(x0 + 18, y0 + 18, w - 36, h - 36, 1.2, H.foil(45), { n: 'Inner frame' }), ...knob(x0, y0), ...knob(x0 + w, y0), ...knob(x0, y0 + h), ...knob(x0 + w, y0 + h), ...body.els];
});
