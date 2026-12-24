// Card designs. Each one draws a front and a back into a scene (see business-card-maker-draw.js). Units are points.
import { encode, luminance, contrastRatio } from '../qr-core.js';
import { line, capOf, bounds, mapCmds } from './business-card-maker-type.js';
import { BLEED, rectCmds, roundCmds, circleCmds } from './business-card-maker-draw.js';

export const SIZES = [
  { v: 'us', t: 'US 3.5 x 2 in', w: 252, h: 144 }, { v: 'eu', t: 'EU 85 x 55 mm', w: 85 / 25.4 * 72, h: 55 / 25.4 * 72 }, { v: 'sq', t: 'Square 2.5 in', w: 180, h: 180 },
];
const W4 = n => n + '-normal.woff', F = (id, name, d, b, m) => ({ id, name, d: W4(d), b: W4(b), m: W4(m) });
export const FONTS = [
  F('manrope', 'Manrope', 'manrope-700', 'manrope-400', 'manrope-600'),
  F('outfit', 'Outfit', 'outfit-500', 'outfit-300', 'outfit-500'),
  F('playfair', 'Playfair + Work Sans', 'playfair-display-600', 'work-sans-400', 'work-sans-500'),
  F('garamond', 'Cormorant + Jost', 'cormorant-garamond-600', 'jost-400', 'jost-500'),
  F('baskerville', 'Baskerville + Figtree', 'libre-baskerville-400', 'figtree-400', 'figtree-600'),
  F('cinzel', 'Cinzel + Lora', 'cinzel-500', 'lora-400', 'lora-600'),
  F('bodoni', 'Bodoni + Raleway', 'bodoni-moda-600', 'raleway-500', 'raleway-600'),
  F('archivo', 'Archivo Black + Work Sans', 'archivo-black-400', 'work-sans-400', 'work-sans-600'),
  F('grotesk', 'Space Grotesk + DM Mono', 'space-grotesk-600', 'dm-mono-400', 'dm-mono-500'),
  F('fraunces', 'Fraunces + DM Sans', 'fraunces-600', 'dm-sans-400', 'dm-sans-500'),
  F('marcellus', 'Marcellus + Plus Jakarta', 'marcellus-400', 'plus-jakarta-sans-400', 'plus-jakarta-sans-600'),
  F('oswald', 'Oswald + Figtree', 'oswald-500', 'figtree-400', 'figtree-600'),
];
export const SCRIPT = 'allura-400-normal.woff';

const Th = (id, name, paper, ink, accent, deep) => ({ id, name, paper, ink, accent, deep });
export const THEMES = [
  Th('graphite', 'Graphite', '#ffffff', '#1c1f24', '#5d6673', '#1c1f24'), Th('harbor', 'Harbor', '#ffffff', '#14283c', '#1f6f8b', '#14283c'),
  Th('juniper', 'Juniper', '#f6f8f3', '#1e2f27', '#4a7a58', '#1d3b2f'), Th('oxblood', 'Oxblood', '#ffffff', '#2a1618', '#8e2430', '#4d141c'),
  Th('saffron', 'Saffron', '#ffffff', '#23211c', '#e5a51f', '#23211c'), Th('cobalt', 'Cobalt', '#ffffff', '#101b3b', '#2447d8', '#12205a'),
  Th('rosewood', 'Rosewood', '#fbf5f4', '#3b2226', '#b9566b', '#642a38'), Th('stone', 'Stone', '#f1f0ed', '#2b2a28', '#80715c', '#3a3733'),
  Th('plum', 'Plum', '#ffffff', '#291b36', '#6d3fa0', '#33204a'), Th('coral', 'Teal and coral', '#ffffff', '#0e3433', '#e8694a', '#0e4644'),
  Th('brass', 'Midnight and brass', '#ffffff', '#161b2c', '#b48b50', '#161b2c'), Th('sky', 'Lake', '#f3f8fb', '#1d2f3f', '#2f7fb3', '#1b4460'),
];

const hx = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
export const mix = (a, b, t) => { const p = hx(a), q = hx(b); return '#' + p.map((v, i) => Math.round(v + (q[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
export const contrast = contrastRatio;
const PT_MIN = 6;

export function initialsOf(s) {
  const own = (s.initials || '').trim(); if (own) return own.toLocaleUpperCase();
  const w = (s.company || s.name || '').split(/\s+/).filter(x => /[\p{L}\p{N}]/u.test(x) && !/^(and|the|of|de|la)$/i.test(x)).slice(0, 2);
  return w.map(x => [...x].find(c => /[\p{L}\p{N}]/u.test(c))).join('').toLocaleUpperCase();
}
export const roleNames = { name: 'Name', title: 'Job title', company: 'Company', phone: 'Phone', email: 'Email', web: 'Website', address: 'Address', x1: 'Extra line 1', x2: 'Extra line 2', initials: 'Initials' };
const DETAIL = ['phone', 'email', 'web', 'address', 'x1', 'x2'];

function context(s, assets, qrText) {
  const size = SIZES.find(x => x.v === s.size) || SIZES[0], port = s.orient === 'portrait', W = port ? size.h : size.w, H = port ? size.w : size.h;
  const wide = W / H > 1.2, tall = H / W > 1.2, font = FONTS.find(f => f.id === s.font) || FONTS[0], col = s.colors;
  const C = { W, H, wide, tall, M: 15, font, P: col.paper, I: col.ink, A: col.accent, K: col.deep, s, ops: [], texts: [], bad: new Set(), low: new Set(), used: { photo: false, logo: false, qr: false }, logoOn: new Set() };
  let bg = C.P;
  // ---- color
  C.on = b => (contrast(C.I, b) >= contrast(C.P, b) ? C.I : C.P);
  C.mute = b => { const c = C.on(b); let m = mix(c, b, 0.26); if (contrast(m, b) < 5) m = c; return m; };
  C.tint = (c, b, min = 4.5) => (contrast(c, b) >= min ? c : C.on(b)); // the accent when it is readable there, otherwise plain text color
  // ---- shapes: edges that touch the cut line continue into the bleed
  const ext = (x, y, w, h) => { const e = 0.01, x0 = x <= e ? -BLEED : x, y0 = y <= e ? -BLEED : y, x1 = x + w >= W - e ? W + BLEED : x + w, y1 = y + h >= H - e ? H + BLEED : y + h; return [x0, y0, x1 - x0, y1 - y0]; };
  C.path = (cmds, fill) => C.ops.push({ cmds, fill });
  C.rect = (x, y, w, h, fill) => C.path(rectCmds(...ext(x, y, w, h)), fill);
  C.over = (c, fn) => { const was = bg; bg = c; fn(); bg = was; };
  // a colored area: inside fn, text and logo colors are chosen for that color
  C.panel = (x, y, w, h, color, fn) => { if (w && h) C.rect(x, y, w, h, color); C.over(color, fn); };
  C.bg = c => { bg = c; C.rect(0, 0, W, H, c); };
  C.poly = (pts, fill) => C.path([...pts.map((p, i) => [i ? 'L' : 'M', p[0], p[1]]), ['Z']], fill);
  C.circle = (cx, cy, r, fill) => C.path(circleCmds(cx, cy, r), fill);
  C.ring = (cx, cy, r, t, fill) => C.path([...circleCmds(cx, cy, r), ...reverse(circleCmds(cx, cy, r - t))], fill);
  C.frame = (d, t, fill) => { C.path([...rectCmds(d, d, W - 2 * d, H - 2 * d), ...reverse(rectCmds(d + t, d + t, W - 2 * d - 2 * t, H - 2 * d - 2 * t))], fill); };
  // ---- text
  const al = a => (s.align === 'auto' ? a : s.align);
  C.al = al;
  const put = (file, text, track, size2, x, base, color, role, small = true) => {
    const l = line(file, text, track); l.bad.forEach(c => C.bad.add(c));
    if (!l.w) return; C.ops.push({ cmds: mapCmds(l.cmds(), (u, v) => [x + u * size2, base + v * size2]), fill: color, text: role });
    C.texts.push({ role, pt: size2, small }); if (small && size2 < PT_MIN - 0.02) C.low.add(role);
  };
  const upper = (t, up) => (up ? t.toLocaleUpperCase() : t);
  // break at spaces; a long email or web address may break before @ or after a dot or hyphen
  const parts = (role, text) => (role === 'email' ? text.split(/(?=@)|(?<=[-.])/) : role === 'web' ? text.split(/(?<=[-./])/) : null);
  const wrap = (file, text, track, sz, w, max, role) => {
    const link = parts(role, text), words = link || text.split(' '), out = []; let cur = '';
    const wOf = l => line(file, l, track).w * sz; if (wOf(text) <= w) return [text];
    if (!link && max >= 2) { // two lines: even lengths, after a comma when possible, never ending on "&"
      let best = null; for (let i = 1; i < words.length; i++) { const a = words.slice(0, i).join(' '), b = words.slice(i).join(' '), wa = wOf(a), wb = wOf(b); if (wa > w || wb > w) continue; const score = Math.abs(wa - wb) + (a.endsWith(',') ? 0 : w * 0.3) + (/(^|\s)(&|and|of|the|de)$/i.test(a) ? w : 0); if (!best || score < best[0]) best = [score, [a, b]]; }
      if (best) return best[1];
    }
    if (role === 'email') { const two = text.split(/(?=@)/); if (two.length === 2 && two.every(l => line(file, l, track).w * sz <= w)) return two; }
    for (const x of words) { const t = cur ? cur + (link ? '' : ' ') + x : x; if (!cur || line(file, t, track).w * sz <= w) cur = t; else { out.push(cur); cur = x; } }
    out.push(cur); return out.length <= max && out.every(l => line(file, l, track).w * sz <= w) ? out : null;
  };
  const fitItem = (it, z, w) => { // -> { z, lines }
    const one = line(it.file, it.t, it.track).w * z; if (one <= w) return { z, lines: [it.t] };
    if (it.lines > 1 && (it.t.includes(' ') || it.role === 'email' || it.role === 'web') && w / one < 0.86) for (let k = 1; k > 0.2; k -= 0.04) { const l = wrap(it.file, it.t, it.track, z * k, w, it.lines, it.role); if (l && (l.length > 1 || k < w / one)) return { z: z * k, lines: l }; }
    return { z: z * w / one, lines: [it.t] };
  };
  // Lines stacked in a box. The whole block shrinks together until it fits; one long email shrinks its group, not the name.
  C.stack = (items, box, { align = 'left', valign = 'top', fixed } = {}) => {
    items = items.flat().filter(i => i && (i.space || i.t)); if (!items.length) return { x: box.x, y: box.y, w: 0, h: 0, b: box.y };
    const a = fixed ? align : al(align); let rows, h, k = 1;
    for (; k > 0.24; k *= 0.965) {
      const fit = items.map(it => (it.space ? null : fitItem(it, it.z * k, box.w))), group = {};
      items.forEach((it, i) => { if (it.g) group[it.g] = Math.min(group[it.g] ?? 9, fit[i].z / (it.z * k)); });
      rows = []; let y = 0, extra = 0;
      items.forEach((it, i) => {
        if (it.space) { extra += it.space * k; return; }
        const z = it.g ? it.z * k * group[it.g] : fit[i].z, lines = it.g && group[it.g] < 1 ? (wrap(it.file, it.t, it.track, z, box.w, it.lines, it.role) || [it.t]) : fit[i].lines, cap = capOf(it.file) * z;
        lines.forEach((t, j) => { y += rows.length ? (j ? z * it.lead : (it.gap ?? it.z * 0.66) * k + extra + cap) : cap; extra = 0; rows.push({ it, t, z, y }); });
      });
      h = y; if (h <= box.h + 0.01) break;
    }
    const y0 = valign === 'top' ? box.y : valign === 'bottom' ? box.y + box.h - h : box.y + (box.h - h) / 2; let x0 = Infinity, x1 = -Infinity;
    for (const r of rows) { const w = line(r.it.file, r.t, r.it.track).w * r.z, x = a === 'left' ? box.x : a === 'right' ? box.x + box.w - w : box.x + (box.w - w) / 2; put(r.it.file, r.t, r.it.track, r.z, x, y0 + r.y, r.it.color || C.on(bg), r.it.role); x0 = Math.min(x0, x); x1 = Math.max(x1, x + w); }
    return { x: x0, y: y0, w: x1 - x0, h, b: y0 + h };
  };
  const item = (key, z, file, o) => { const t = (s[key] || '').trim().replace(/\s+/g, ' '); return t && { t: upper(t, o.up), z, file, role: key, track: 0, lines: 1, lead: 1.12, ...o }; };
  C.name = (z, o = {}) => item('name', z * 1.05 * s.nameSize / 100, font.d, { lines: 2, lead: 1.08, ...o });
  C.title = (z, o = {}) => item('title', z * s.textSize / 100, font.b, { lines: 2, color: C.mute(o.on || bg), ...o });
  C.company = (z, o = {}) => item('company', z * s.textSize / 100, font.m, { lines: 2, ...o });
  C.details = (z, o = {}) => (o.keys || DETAIL).map(k => item(k, z * 1.07 * s.textSize / 100, font.b, { g: 'details', lines: 2, lead: 1.3, gap: z * 0.78, ...o })).filter(Boolean);
  C.gap = n => ({ space: n });
  // one string as large as its box allows
  C.big = (text, box, { file = font.d, color, align = 'center', valign = 'middle', track = 0, max = 999, role = 'initials' } = {}) => {
    if (!text) return null; const l = line(file, text, track), b = bounds([{ cmds: l.cmds() }]); l.bad.forEach(c => C.bad.add(c)); if (!b) return null;
    const z = Math.min(box.w / b.w, box.h / b.h, max), x = (align === 'left' ? box.x : align === 'right' ? box.x + box.w - b.w * z : box.x + (box.w - b.w * z) / 2) - b.x * z, y = (valign === 'top' ? box.y : valign === 'bottom' ? box.y + box.h - b.h * z : box.y + (box.h - b.h * z) / 2) - b.y * z;
    put(file, text, track, z, x, y, color || C.on(bg), role, role !== 'initials'); return { x: x + b.x * z, y: y + b.y * z, w: b.w * z, h: b.h * z, z };
  };
  // ---- logo, initials, wordmark
  C.hasLogo = () => !!assets.logo;
  C.logo = (box, { align = 'center', valign = 'middle' } = {}) => {
    const im = assets.logo, k = Math.min(box.w / im.width, box.h / im.height), w = im.width * k, hh = im.height * k; C.used.logo = true; C.logoDpi = Math.min(C.logoDpi || 1e9, im.width / (w / 72)); C.logoOn.add(bg);
    const x = align === 'left' ? box.x : align === 'right' ? box.x + box.w - w : box.x + (box.w - w) / 2, y = valign === 'top' ? box.y : valign === 'bottom' ? box.y + box.h - hh : box.y + (box.h - hh) / 2;
    C.ops.push({ key: s.logoTint === 'one' ? assets.tint(C.on(bg)) : 'logo', x, y, w, h: hh, cmds: rectCmds(x, y, w, hh) }); return { x, y, w, h: hh };
  };
  C.mark = (box, o = {}) => (assets.logo ? C.logo(box, o) : C.big(initialsOf(s), box, o));
  // logo when there is one, otherwise the company name (or the person's) as a wordmark
  C.brand = (box, { z = 16, color, align = 'center', valign = 'middle', file = font.d, up, track = 0, sub } = {}) => {
    if (assets.logo) return C.logo(box, { align: align === 'left' || align === 'right' ? align : 'center', valign: valign === 'middle' ? 'middle' : valign });
    const key = (s.company || '').trim() ? 'company' : 'name';
    return C.stack([item(key, z, file, { lines: 3, lead: 1.08, up, track, color }), sub], box, { align, valign, fixed: true });
  };
  // ---- photo, cropped to a shape. False when there is no photo.
  C.photo = (cmds, box) => {
    const im = assets.photo; if (!im) return false; C.used.photo = true;
    const k = Math.max(box.w / im.width, box.h / im.height) * s.zoom / 100, w = im.width * k, hh = im.height * k; C.photoDpi = 72 / k;
    C.ops.push({ key: 'photo', cmds, x: box.x - (w - box.w) * s.px / 100, y: box.y - (hh - box.h) * s.py / 100, w, h: hh }); return true;
  };
  // ---- QR code, dark on light, always with its empty border
  C.qr = (box, { align = 'right', valign = 'bottom' } = {}) => {
    if (!qrText) return null; const q = encode(qrText, 'M'), e = q.ok && q.n > 41 ? encode(qrText, 'L') : q; if (!e.ok) return null; C.used.qr = true;
    const light = luminance(bg) > 0.55, tile = light ? bg : luminance(C.P) > 0.7 ? C.P : '#ffffff', ink = [C.K, C.I].find(c => contrast(c, tile) >= 7) || '#111111', side = Math.min(box.w, box.h), n = e.n;
    const cell = light ? side / n : side / (n + 8), code = cell * n, x = align === 'left' ? box.x : align === 'right' ? box.x + box.w - side : box.x + (box.w - side) / 2, y = valign === 'top' ? box.y : valign === 'bottom' ? box.y + box.h - side : box.y + (box.h - side) / 2, o = (side - code) / 2;
    C.path(light ? rectCmds(x - 4 * cell, y - 4 * cell, side + 8 * cell, side + 8 * cell) : roundCmds(x, y, side, side, 3), tile);
    const cmds = []; for (let r = 0; r < n; r++) for (let c = 0; c < n;) { if (!e.mat[r][c]) { c++; continue; } let z = c; while (z < n && e.mat[r][z]) z++; cmds.push(...rectCmds(x + o + c * cell, y + o + r * cell, (z - c) * cell, cell)); c = z; }
    C.ops.push({ cmds, fill: ink, qr: true }); C.cell = cell; return { x, y, w: side, h: side };
  };
  C.hasQr = !!qrText;
  // draw into a sideways box: the text reads from bottom to top
  C.sideways = (box, fn) => { const n = C.ops.length; fn({ x: 0, y: 0, w: box.h, h: box.w }); for (const o of C.ops.slice(n)) o.cmds = mapCmds(o.cmds, (u, v) => [box.x + v, box.y + box.h - u]); };
  return C;
}
function reverse(cmds) { // same outline drawn the other way, so it cuts a hole
  const pts = []; let p = null; for (const c of cmds) { if (c[0] === 'Z') continue; const e = [c[c.length - 2], c[c.length - 1]]; pts.push({ c, from: p, to: e }); p = e; }
  const out = [['M', ...pts[pts.length - 1].to]];
  for (let i = pts.length - 1; i > 0; i--) { const { c, from } = pts[i]; out.push(c[0] === 'C' ? ['C', c[3], c[4], c[1], c[2], ...from] : ['L', ...from]); }
  return [...out, ['Z']];
}
// a small repeatable random source, so a pattern belongs to its name
const seeded = str => { let h = 2166136261; for (const c of str || 'card') h = Math.imul(h ^ c.codePointAt(0), 16777619); return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h ^= h >>> 13; return (h >>> 0) / 4294967296; }; };

// Common back: brand on one side, QR on the other
function brandAndQr(C, o = {}) {
  const { W, H, M } = C, q = C.tall ? 74 : C.wide ? 82 : 78;
  if (!C.hasQr) return C.brand({ x: M + 8, y: M + 8, w: W - 2 * M - 16, h: H - 2 * M - 16 }, { z: 19, ...o });
  if (C.wide) { C.brand({ x: M, y: M, w: W - 2 * M - q - 16, h: H - 2 * M }, { z: 16, align: 'left', ...o }); return C.qr({ x: W - M - q, y: (H - q) / 2, w: q, h: q }); }
  C.brand({ x: M, y: M, w: W - 2 * M, h: H - 2 * M - q - 14 }, { z: 16, ...o }); return C.qr({ x: (W - q) / 2, y: H - M - q, w: q, h: q });
}

// ---------------------------------------------------------------- the designs. theme and font are the starting choice
const D = (id, name, theme, font, front, back, o = {}) => ({ id, name, theme, font, front, back, ...o });
export const DESIGNS = [
  D('plain', 'Plain', 'graphite', 'manrope', C => {
    const { W, H, M } = C; C.bg(C.P); const lw = C.hasLogo() ? (C.wide ? 62 : 46) : 0;
    if (lw) C.logo({ x: W - M - lw, y: M, w: lw, h: 34 }, { align: 'right', valign: 'top' });
    const a = C.stack([C.name(15), C.title(7.8, { gap: 7 }), !C.wide && !lw && C.company(7.8, { gap: 6 })], { x: M, y: M, w: W - 2 * M - (lw ? lw + 10 : 0), h: H * 0.42 });
    const two = C.wide && !lw && C.s.company; C.stack(C.details(7.4), { x: M, y: a.b + 12, w: two ? W * 0.56 - M : W - 2 * M, h: H - M - a.b - 12 }, { valign: 'bottom' });
    if (two) C.stack([C.company(7.6, { color: C.tint(C.A, C.P) })], { x: W * 0.6, y: H - M - 30, w: W * 0.4 - M, h: 30 }, { align: 'right', valign: 'bottom', fixed: true });
  }, C => { const { W, H, M } = C; C.bg(C.K); const q = C.hasQr ? 70 : 0; C.brand({ x: M, y: q && !C.wide ? M + q + 12 : M, w: W - 2 * M - (q && C.wide ? q + 14 : 0), h: H - 2 * M - (q && !C.wide ? q + 12 : 0) }, { z: 23, align: 'left', valign: 'bottom', color: C.on(C.K) }); if (q) C.qr({ x: W - M - q, y: M, w: q, h: q }, { valign: 'top' }); }),

  D('split', 'Split', 'harbor', 'outfit', C => {
    const { W, H, M } = C; C.bg(C.P); const p = C.wide ? W * 0.34 : H * 0.36;
    if (C.wide) { C.panel(0, 0, p, H, C.K, () => C.mark({ x: 18, y: H * 0.3, w: p - 36, h: H * 0.4 }, { color: C.on(C.K) })); textBlock(C, { x: p + 16, y: M + 4, w: W - p - 16 - M, h: H - 2 * M - 8 }); }
    else { C.panel(0, 0, W, p, C.K, () => C.mark({ x: W * 0.26, y: p * 0.26, w: W * 0.48, h: p * 0.5 }, { color: C.on(C.K) })); textBlock(C, { x: M, y: p + 15, w: W - 2 * M, h: H - p - 15 - M }); }
  }, C => { C.bg(C.K); brandAndQr(C, { color: C.on(C.K) }); }),

  D('monogram', 'Monogram', 'brass', 'garamond', C => {
    const { W, H } = C; C.bg(C.K); const r = Math.min(W, H) * 0.3; C.ring(W / 2, H / 2, r, 0.9, C.tint(C.A, C.K, 2.5)); C.mark({ x: W / 2 - r * 0.6, y: H / 2 - r * 0.42, w: r * 1.2, h: r * 0.84 }, { color: C.tint(C.A, C.K, 3) });
  }, C => {
    const { W, H, M } = C; C.bg(C.P); const q = C.hasQr ? (C.wide ? 70 : 62) : 0, w = W - 2 * M - (q && C.wide ? q + 14 : 0), h = H - 2 * M - (q && !C.wide ? q + 12 : 0);
    C.stack([C.name(17), C.title(7.8, { gap: 7 }), C.company(7.8, { gap: 6 }), C.gap(8), C.details(7.5)], { x: M, y: M, w, h }, { align: q && C.wide ? 'left' : 'center', valign: 'middle' });
    if (q) C.qr({ x: C.wide ? W - M - q : (W - q) / 2, y: C.wide ? (H - q) / 2 : H - M - q, w: q, h: q });
  }),

  D('frame', 'Double frame', 'juniper', 'cinzel', C => {
    const { W, H } = C; C.bg(C.P); const l = C.tint(C.A, C.P, 2.2); C.frame(10.5, 1.1, l); C.frame(14, 0.45, l);
    C.stack([C.company(6.8, { color: C.tint(C.A, C.P) }), C.name(14.5, { gap: 12 }), C.title(7.4, { gap: 7 }), C.gap(6), C.details(7)], { x: 24, y: 24, w: W - 48, h: H - 48 }, { align: 'center', valign: 'middle' });
  }, C => { const { W, H } = C; C.bg(C.K); const l = C.tint(C.A, C.K, 2); C.frame(10.5, 1.1, l); C.frame(14, 0.45, l); const q = C.hasQr ? 74 : 0;
    if (!q) C.mark({ x: W * 0.32, y: H * 0.32, w: W * 0.36, h: H * 0.36 }, { color: C.on(C.K) });
    else if (C.wide) { C.mark({ x: 30, y: H * 0.33, w: W - 60 - q - 24, h: H * 0.34 }, { color: C.on(C.K) }); C.qr({ x: W - 28 - q, y: (H - q) / 2, w: q, h: q }); }
    else { C.mark({ x: W * 0.3, y: 30, w: W * 0.4, h: H - 60 - q - 16 }, { color: C.on(C.K) }); C.qr({ x: (W - q) / 2, y: H - 28 - q, w: q, h: q }); } }),

  D('portrait', 'Side photo', 'stone', 'playfair', C => {
    const { W, H, M } = C; C.bg(C.P); const p = C.wide ? W * 0.39 : H * (C.tall ? 0.46 : 0.42), b = C.wide ? { x: -BLEED, y: -BLEED, w: p + BLEED, h: H + 2 * BLEED } : { x: -BLEED, y: -BLEED, w: W + 2 * BLEED, h: p + BLEED };
    if (!C.photo(rectCmds(b.x, b.y, b.w, b.h), b)) C.panel(0, 0, C.wide ? p : W, C.wide ? H : p, C.A, () => C.big(initialsOf(C.s), C.wide ? { x: 20, y: H * 0.3, w: p - 40, h: H * 0.4 } : { x: W * 0.25, y: p * 0.25, w: W * 0.5, h: p * 0.5 }, { color: C.on(C.A) }));
    textBlock(C, C.wide ? { x: p + 15, y: M, w: W - p - 15 - M, h: H - 2 * M } : { x: M, y: p + 14, w: W - 2 * M, h: H - p - 14 - M }, { n: 14 });
  }, C => { C.bg(C.P); brandAndQr(C, { color: C.I }); }, { photo: true }),

  D('headshot', 'Round photo', 'sky', 'fraunces', C => {
    const { W, H, M } = C; C.bg(C.P); const r = C.wide ? 31 : C.tall ? 38 : 27, cx = C.wide ? W - M - r : W / 2, cy = C.wide ? M + r : M + r;
    if (!C.photo(circleCmds(cx, cy, r), { x: cx - r, y: cy - r, w: 2 * r, h: 2 * r })) { C.circle(cx, cy, r, C.A); C.panel(0, 0, 0, 0, C.A, () => C.big(initialsOf(C.s), { x: cx - r * 0.52, y: cy - r * 0.36, w: r * 1.04, h: r * 0.72 }, { color: C.on(C.A) })); }
    if (C.wide) { const a = C.stack([C.name(16), C.title(7.8, { gap: 7 }), C.company(7.8, { gap: 6 })], { x: M, y: M + 2, w: W - 3 * M - 2 * r, h: 2 * r }); C.stack(C.details(7.3), { x: M, y: a.b + 11, w: W - 2 * M, h: H - M - a.b - 11 }, { valign: 'bottom' }); }
    else C.stack([C.name(15), C.title(7.6, { gap: 7 }), C.company(7.6, { gap: 6 }), C.gap(6), C.details(7.2)], { x: M, y: cy + r + 13, w: W - 2 * M, h: H - M - cy - r - 13 }, { align: 'center' });
  }, C => { C.bg(C.A); brandAndQr(C, { color: C.on(C.A) }); }, { photo: true }),

  D('headline', 'Headline', 'cobalt', 'archivo', C => {
    const { W, H, M } = C; C.bg(C.P); const w = (C.s.name || C.s.company || '').trim().split(/\s+/).filter(Boolean), rows = w.length < 2 ? w : [w.slice(0, Math.ceil(w.length / 2)).join(' '), w.slice(Math.ceil(w.length / 2)).join(' ')];
    const top = H * (C.wide ? 0.47 : 0.4), rh = (top - 7 * (rows.length - 1)) / Math.max(1, rows.length), cap = rows.length ? Math.min(...rows.map(t => (W - 2 * M) / line(C.font.d, t, -0.02).w)) : 0, z = Math.min(cap * (C.wide ? 1 : 1), rh / capOf(C.font.d)) * C.s.nameSize / 100, z2 = Math.min(z, cap, rh / capOf(C.font.d) * 1.05); let y = M;
    rows.forEach((t, i) => { const c = capOf(C.font.d) * z2; C.stack([{ t, z: z2, file: C.font.d, role: 'name', track: -0.02, lines: 1, lead: 1, color: i ? C.tint(C.A, C.P, 3) : C.I }], { x: M, y, w: W - 2 * M, h: c + 0.5 }); y += c + 7; });
    const bx = { x: M, y: y + 7, w: W - 2 * M, h: H - M - y - 7 };
    if (C.wide) { C.stack([C.company(7.4), C.title(7.4, { gap: 5 })], { ...bx, w: W * 0.38 - M }, { valign: 'bottom', fixed: true }); C.stack(C.details(7.3, { gap: 5 }), { x: W * 0.42, y: bx.y, w: W * 0.58 - M, h: bx.h }, { valign: 'bottom', fixed: true }); }
    else C.stack([C.company(7.4), C.title(7.4, { gap: 5 }), C.gap(4), C.details(7.1)], bx, { valign: 'bottom' });
  }, C => { C.bg(C.A); brandAndQr(C, { color: C.on(C.A), z: 20 }); }),

  D('night', 'Night', 'brass', 'marcellus', C => {
    const { W, H, M } = C; C.bg(C.K); const l = C.tint(C.A, C.K, 2.5);
    if (C.wide) { C.stack([C.name(16), C.title(7.6, { gap: 7 }), C.company(7.6, { gap: 6 })], { x: M, y: M, w: W * 0.44 - M, h: H - 2 * M }, { valign: 'middle', align: 'right' }); C.rect(W * 0.49, M + 10, 0.8, H - 2 * M - 20, l); C.stack(C.details(7.2), { x: W * 0.54, y: M, w: W * 0.46 - M, h: H - 2 * M }, { valign: 'middle', fixed: true }); }
    else { const a = C.stack([C.name(16), C.title(7.6, { gap: 7 }), C.company(7.6, { gap: 6 })], { x: M, y: M + 6, w: W - 2 * M, h: H * 0.44 }, { align: 'center' }); C.rect(W / 2 - 14, a.b + 14, 28, 0.8, l); C.stack(C.details(7.2), { x: M, y: a.b + 28, w: W - 2 * M, h: H - M - a.b - 32 }, { align: 'center' }); }
  }, C => { C.bg(C.K); brandAndQr(C, { color: C.tint(C.A, C.K, 3) }); }),

  D('sideline', 'Sideline', 'oxblood', 'bodoni', C => {
    const { W, H, M } = C; C.bg(C.P); const p = C.tall ? 40 : 44;
    C.panel(0, 0, p, H, C.A, () => C.sideways({ x: 11, y: M, w: p - 22, h: H - 2 * M }, b => (C.hasLogo() ? null : C.brand(b, { z: 15, color: C.on(C.A), align: 'left' }))));
    if (C.hasLogo()) C.panel(0, 0, 0, 0, C.A, () => C.logo({ x: 9, y: M, w: p - 18, h: 60 }, { valign: 'top' }));
    textBlock(C, { x: p + 15, y: M, w: W - p - 15 - M, h: H - 2 * M }, { n: C.tall ? 14 : 16, noCompany: !C.hasLogo(), spread: true });
  }, C => { const { W, H, M } = C; C.bg(C.A); const q = C.hasQr ? 82 : 0; if (q) C.qr({ x: (W - q) / 2, y: (H - q) / 2, w: q, h: q }); else C.mark({ x: W * 0.25, y: M + 12, w: W * 0.5, h: H - 2 * M - 24 }, { color: C.on(C.A) }); }, { orient: 'portrait' }),

  D('circles', 'Circles', 'coral', 'outfit', C => {
    const { W, H, M } = C; C.bg(C.P); const R = Math.min(W, H) * 0.62; C.circle(W + R * 0.12, H + R * 0.1, R, C.A); C.circle(W - R * 0.62, H + R * 0.42, R * 0.62, C.K);
    const a = C.stack([C.name(15.5), C.title(7.8, { gap: 7 }), C.company(7.8, { gap: 6 })], { x: M, y: M, w: W - 2 * M, h: H * 0.42 }, { fixed: true });
    C.stack(C.details(7.3), C.wide ? { x: M, y: a.b + 13, w: W * 0.53 - M, h: H - M - a.b - 13 } : { x: M, y: a.b + 15, w: C.tall ? W - 2 * M : W * 0.62 - M, h: (C.tall ? H - R * 0.98 : H - M) - a.b - 15 }, { valign: C.wide ? 'bottom' : 'top', fixed: true });
  }, C => { const { W, H } = C; C.bg(C.K); const R = Math.min(W, H) * 0.6; C.circle(-R * 0.15, -R * 0.12, R * 0.72, C.A); C.ring(W + R * 0.1, H + R * 0.15, R * 0.8, 7, mix(C.K, C.P, 0.16)); const { M } = C; if (C.hasQr) { const q = 76; C.qr({ x: W - M - q, y: C.wide ? (H - q) / 2 : H - M - q, w: q, h: q }); C.brand(C.wide ? { x: M, y: H * 0.5, w: W - 3 * M - q, h: H * 0.5 - M } : { x: M, y: H * 0.34, w: W - 2 * M, h: H * 0.66 - q - 2 * M }, { z: 15, color: C.on(C.K), align: 'left', valign: 'bottom' }); } else C.brand({ x: W * 0.3, y: H * 0.42, w: W * 0.7 - M, h: H * 0.58 - M }, { z: 18, color: C.on(C.K), align: 'right', valign: 'bottom' }); }),

  D('index', 'Index', 'graphite', 'grotesk', C => {
    const { W, H, M } = C; C.bg(C.P); const a = C.stack([C.name(13.5), [C.title(7.2, { gap: 6.5 }), C.company(7.2, { gap: 5.5 })]], { x: M, y: M, w: W - 2 * M, h: H * 0.34 }, { fixed: true }), keys = DETAIL.filter(k => (C.s[k] || '').trim());
    if (!keys.length) return; const top = a.b + 12, rh = Math.min(15.5, (H - M + 4 - top) / keys.length), y0 = H - M + 4 - rh * keys.length, lab = { phone: 'Phone', email: 'Email', web: 'Web', address: 'Address', x1: 'More', x2: 'More' }, lx = C.tall ? 38 : 46, z = Math.min(6.9 * C.s.textSize / 100, rh * 0.62);
    keys.forEach((k, i) => { const y = y0 + i * rh; C.rect(M, y, W - 2 * M, 0.5, mix(C.P, C.I, 0.28)); const o = { file: C.font.b, z, track: 0, lines: 1, lead: 1.1 }; C.stack([{ ...o, t: lab[k], role: k, color: C.mute(C.P), g: 'l' }], { x: M, y, w: lx - 4, h: rh }, { valign: 'middle', fixed: true }); C.stack([{ ...o, t: C.s[k].trim(), role: k, lines: 2, color: C.I }], { x: M + lx, y: y + 1.5, w: W - 2 * M - lx, h: rh - 3 }, { valign: 'middle', fixed: true }); });
  }, C => { const { W, H, M } = C; C.bg(C.P); const q = C.hasQr ? (C.tall ? 90 : 78) : 0, d = 0.5, g = mix(C.P, C.I, 0.28); C.rect(M, M, W - 2 * M, d, g); C.rect(M, H - M - d, W - 2 * M, d, g);
    if (q) { C.qr({ x: M, y: H - M - 10 - q, w: q, h: q }, { align: 'left' }); C.brand(C.wide ? { x: M + q + 16, y: M + 10, w: W - 2 * M - q - 16, h: H - 2 * M - 20 } : { x: M, y: M + 10, w: W - 2 * M, h: H - 2 * M - q - 32 }, { z: 15, align: 'left', valign: 'top', color: C.I }); } else C.brand({ x: M, y: M + 10, w: W - 2 * M, h: H - 2 * M - 20 }, { z: 21, align: 'left', valign: 'top', color: C.I }); }),

  D('slant', 'Slant', 'plum', 'manrope', C => {
    const { W, H, M } = C, B = BLEED; C.bg(C.P);
    if (C.wide) { C.poly([[W * 0.7, -B], [W + B, -B], [W + B, H + B], [W * 0.5, H + B]], C.K); C.poly([[W * 0.665, -B], [W * 0.7, -B], [W * 0.5, H + B], [W * 0.465, H + B]], C.A); C.panel(0, 0, 0, 0, C.K, () => C.mark({ x: W * 0.735, y: H * 0.34, w: W * 0.265 - M, h: H * 0.32 }, { color: C.on(C.K) }));
      const a = C.stack([C.name(14.5), C.title(7.5, { gap: 7 }), C.company(7.5, { gap: 6 })], { x: M, y: M, w: W * 0.6 - M, h: H * 0.42 }, { fixed: true }); C.stack(C.details(7), { x: M, y: a.b + 11, w: W * 0.47 - M, h: H - M - a.b - 11 }, { valign: 'bottom', fixed: true });
    } else { const p = H * 0.36, d = W * 0.2; C.poly([[-B, -B], [W + B, -B], [W + B, p - d / 2], [-B, p + d / 2]], C.K); C.poly([[-B, p + d / 2], [W + B, p - d / 2], [W + B, p - d / 2 + 7], [-B, p + d / 2 + 7]], C.A); C.panel(0, 0, 0, 0, C.K, () => C.mark({ x: W * 0.28, y: p * 0.24, w: W * 0.44, h: p * 0.42 }, { color: C.on(C.K) })); textBlock(C, { x: M, y: p + d / 2 + 20, w: W - 2 * M, h: H - M - p - d / 2 - 20 }, { n: 14 }); }
  }, C => { const { W, H } = C, B = BLEED; C.bg(C.K); C.poly(C.wide ? [[-B, -B], [W * 0.1, -B], [-B, H * 0.42]] : [[-B, -B], [W * 0.3, -B], [-B, H * 0.12]], C.A); C.poly(C.wide ? [[W + B, H + B], [W * 0.9, H + B], [W + B, H * 0.58]] : [[W + B, H + B], [W * 0.7, H + B], [W + B, H * 0.88]], C.A); brandAndQr(C, { color: C.on(C.K), align: 'center' }); }),

  D('pinstripe', 'Pinstripe', 'harbor', 'baskerville', C => {
    const { W, H, M } = C, band = C.wide ? 17 : 24; C.bg(C.P); C.rect(0, 0, W, band, C.K); stripes(C, -BLEED, band);
    const d = C.details(7), h = C.wide ? H * 0.36 : H * 0.4, top = band + 13;
    C.stack([C.name(14), C.title(7.6, { gap: 7 }), C.company(7.6, { gap: 6 })], { x: M, y: top, w: W - 2 * M, h: H - M - h - 10 - top }, { align: 'center', valign: 'middle' });
    C.stack(d, { x: M, y: H - M - h, w: W - 2 * M, h }, { align: 'center', valign: 'bottom' });
  }, C => { const { W, H } = C; C.bg(C.K); stripes(C, -BLEED, H + BLEED);
    const q = C.hasQr ? 72 : 0, bw = C.wide ? W * (q ? 0.86 : 0.62) : W * 0.78, bh = q ? (C.wide ? 92 : 150) : C.wide ? 62 : 76, x = (W - bw) / 2, y = (H - bh) / 2; C.panel(x, y, bw, bh, C.P, () => { if (!q) C.brand({ x: x + 12, y: y + 10, w: bw - 24, h: bh - 20 }, { z: 15, color: C.I }); else if (C.wide) { C.brand({ x: x + 14, y: y + 10, w: bw - q - 40, h: bh - 20 }, { z: 14, color: C.I, align: 'left' }); C.qr({ x: x + bw - q - 10, y: y + 10, w: q, h: q }); } else { C.brand({ x: x + 10, y: y + 12, w: bw - 20, h: bh - q - 34 }, { z: 14, color: C.I }); C.qr({ x: (W - q) / 2, y: y + bh - q - 11, w: q, h: q }); } }); }),

  D('letterhead', 'Letterhead', 'oxblood', 'garamond', C => {
    const { W, H, M } = C; C.bg(C.P); const l = C.tint(C.A, C.P, 2.4);
    const t = C.hasLogo() ? C.logo({ x: W / 2 - 45, y: M, w: 90, h: 26 }, { valign: 'top' }) : C.stack([C.company(8.2, { file: C.font.d, color: C.tint(C.A, C.P) })], { x: M, y: M, w: W - 2 * M, h: 24 }, { align: 'center', fixed: true }), top = (t ? t.y + t.h : M) + 9;
    C.rect(M, top, W - 2 * M, 0.6, l); const all = C.details(7), two = C.wide && all.length > 2, h = C.wide ? (two ? Math.ceil(all.length / 2) * 12.5 : all.length * 12) : all.length * 15, b = H - M - h - 9; C.rect(M, b, W - 2 * M, 0.6, l);
    C.stack([C.name(19), C.title(8, { gap: 7.5 })], { x: M, y: top + 8, w: W - 2 * M, h: b - top - 16 }, { align: 'center', valign: 'middle' });
    if (two) { const n = Math.ceil(all.length / 2), w = (W - 2 * M - 12) / 2; C.stack(all.slice(0, n), { x: M, y: b + 9, w, h }, { fixed: true }); C.stack(all.slice(n), { x: W - M - w, y: b + 9, w, h }, { align: 'right', fixed: true }); } else C.stack(all, { x: M, y: b + 9, w: W - 2 * M, h }, { align: 'center' });
  }, C => { const { W, H, M } = C; C.bg(C.P); const l = C.tint(C.A, C.P, 2.4), q = C.hasQr ? 78 : 0; C.rect(M, M, W - 2 * M, 0.6, l); C.rect(M, H - M - 0.6, W - 2 * M, 0.6, l); if (q) C.qr({ x: (W - q) / 2, y: (H - q) / 2, w: q, h: q }); else C.mark({ x: W * 0.35, y: H * 0.33, w: W * 0.3, h: H * 0.34 }, { color: C.tint(C.A, C.P, 3) }); }),

  D('oversize', 'Oversize initial', 'juniper', 'fraunces', C => {
    const { W, H, M } = C; C.bg(C.P); const t = mix(C.P, C.A, 0.16), i = [...initialsOf(C.s)][0]; if (i) C.big(i, C.wide ? { x: W * 0.42, y: -H * 0.12, w: W * 0.66, h: H * 1.24 } : { x: W * 0.06, y: H * 0.36, w: W * 1.04, h: H * 0.74 }, { color: t, align: 'right', valign: 'bottom' });
    if (C.hasLogo()) C.logo({ x: M, y: M, w: 60, h: 26 }, { align: 'left', valign: 'top' }); const y = C.hasLogo() ? M + 34 : M;
    C.stack([C.name(16.5), C.title(7.8, { gap: 7 }), C.company(7.8, { gap: 6 }), C.gap(9), C.details(7.4)], { x: M, y, w: W - 2 * M, h: H - M - y }, { valign: 'bottom' });
  }, C => { const { W, H, M } = C; C.bg(C.K); const i = [...initialsOf(C.s)][0]; if (i) C.big(i, C.wide ? { x: -W * 0.08, y: -H * 0.12, w: W * 0.66, h: H * 1.24 } : { x: -W * 0.1, y: -H * 0.08, w: W * 1.04, h: H * 0.7 }, { color: mix(C.K, C.P, 0.1), align: 'left', valign: 'top' }); const q = C.hasQr ? 80 : 0; if (q) C.qr({ x: W - M - q, y: H - M - q, w: q, h: q }); else C.brand({ x: M, y: M, w: W - 2 * M, h: H - 2 * M }, { z: 15, color: C.on(C.K), align: 'right', valign: 'bottom' }); }),

  D('mosaic', 'Mosaic', 'coral', 'manrope', C => {
    const { W, H, M } = C; C.bg(C.P); const n = C.wide ? 2 : 3, c = C.wide ? H / 4 : W / (C.tall ? 3 : 5), w = C.wide ? c * n * 0.9 : W;
    if (C.wide) { mosaic(C, W - c * 2, 0, 2, 4, c); textBlock(C, { x: M, y: M, w: W - c * 2 - 2 * M, h: H - 2 * M }, { spread: true }); } else { const rows = C.tall ? 2 : 1.0001, cols = Math.round(W / c); mosaic(C, 0, 0, cols, Math.floor(rows), c); textBlock(C, { x: M, y: c * Math.floor(rows) + 14, w: W - 2 * M, h: H - M - c * Math.floor(rows) - 14 }); } void w;
  }, C => { const { W, H, M } = C, c = C.wide ? H / 4 : W / (C.tall ? 4 : 5); C.bg(C.K); const cols = Math.ceil(W / c - 0.01), rows = Math.ceil(H / c - 0.01); mosaic(C, 0, 0, cols, rows, c, true); const q = C.hasQr ? 72 : 0, w = q ? q + 22 : C.wide ? W * 0.56 : W * 0.7, h = q ? q + 22 : 58, x = (W - w) / 2, y = (H - h) / 2; void M;
    C.panel(x, y, w, h, C.P, () => (q ? C.qr({ x: x + 11, y: y + 11, w: q, h: q }) : C.brand({ x: x + 12, y: y + 10, w: w - 24, h: h - 20 }, { z: 14, color: C.I }))); }),

  D('signature', 'Signature', 'rosewood', 'garamond', C => {
    const { W, H, M } = C; C.bg(C.P); const n = (C.s.name || C.s.company || '').trim(), k = C.s.nameSize / 100; let a = { b: H * 0.3 };
    if (n) a = C.stack([{ t: n, z: (C.wide ? 34 : 31) * k, file: SCRIPT, role: 'name', track: 0, lines: C.wide ? 1 : 2, lead: 0.92, color: C.tint(C.A, C.P, 3) }], { x: M + 3, y: M + (C.wide ? 6 : 10), w: W - 2 * M - 6, h: H * (C.wide ? 0.32 : 0.36) }, { align: 'center' });
    C.stack([C.title(7.8), C.company(7.8, { gap: 6 }), C.gap(5), C.details(7.2)], { x: M, y: a.b + 15, w: W - 2 * M, h: H - M - a.b - 15 }, { align: 'center', valign: C.wide ? 'middle' : 'top' });
  }, C => { const { W, H, M } = C; C.bg(C.A); const q = C.hasQr ? 72 : 0, n = (C.s.company || C.s.name || '').trim(); const o = { file: SCRIPT, z: 27, color: C.on(C.A) }; if (!q) C.brand({ x: M + 6, y: M, w: W - 2 * M - 12, h: H - 2 * M }, { ...o, z: 32 }); else if (C.wide) { C.brand({ x: M, y: M, w: W - 2 * M - q - 14, h: H - 2 * M }, o); C.qr({ x: W - M - q, y: (H - q) / 2, w: q, h: q }); } else { C.brand({ x: M, y: M, w: W - 2 * M, h: H - 2 * M - q - 12 }, o); C.qr({ x: (W - q) / 2, y: H - M - q, w: q, h: q }); } void n; }, { script: true }),

  D('scan', 'Scan first', 'saffron', 'grotesk', C => {
    const { W, H, M } = C; C.bg(C.P); const q = C.wide ? Math.min(H - 2 * M, W * 0.4) : C.tall ? W - 2 * M : 72;
    const y = C.wide ? (H - q) / 2 : M; if (!C.qr({ x: C.wide ? M : M, y, w: q, h: q }, { align: 'left', valign: 'top' })) { C.panel(M, y, q, q, C.A, () => C.mark({ x: M + q * 0.22, y: y + q * 0.28, w: q * 0.56, h: q * 0.44 }, { color: C.on(C.A) })); }
    textBlock(C, C.wide ? { x: M + q + 15, y, w: W - 2 * M - q - 15, h: q } : { x: M, y: y + q + 12, w: W - 2 * M, h: H - M - y - q - 12 }, { n: 13.5, spread: C.wide });
  }, C => { const { W, H, M } = C; C.bg(C.A); C.brand({ x: M, y: M, w: W - 2 * M, h: H - 2 * M }, { z: 25, color: C.on(C.A), align: 'left', valign: 'bottom' }); }),
];
// thin vertical lines across the card and into the bleed
function stripes(C, y0, y1) { const n = Math.round(C.W / 6), g = C.W / n; for (let i = -1; i <= n; i++) C.path(rectCmds((i + 0.5) * g - 0.3, y0, 0.6, y1 - y0), mix(C.K, C.P, 0.26)); }
// name on top, details under it. spread: name at the top edge, details at the bottom edge
function textBlock(C, box, { n = 15, noCompany, spread } = {}) {
  const head = [C.name(n), C.title(7.6, { gap: 7 }), !noCompany && C.company(7.6, { gap: 6, color: C.tint(C.A, C.P) })], det = C.details(7.2);
  if (!spread) return C.stack([...head, C.gap(8), ...det], box, { valign: 'middle' });
  const a = C.stack(head, { ...box, h: box.h * 0.5 }), y = det.length ? a.b + 11 : a.b; return C.stack(det, { ...box, y, h: box.y + box.h - y }, { valign: 'bottom' });
}
// Quarter circles, triangles and dots on a square grid. dark: drawn over the deep color.
// At the edge of the card the outer cells are mirrored into the bleed, so a cut that is slightly off still looks right.
function mosaic(C, x0, y0, cols, rows, c, dark) {
  const rnd = seeded(C.s.company || C.s.name), pal = [C.A, dark ? mix(C.K, C.P, 0.14) : C.K, mix(C.A, C.P, 0.62), dark ? C.K : mix(C.P, C.I, 0.08)], k = c * 0.5523, cells = [];
  for (let i = 0; i < rows * cols; i++) { const a = Math.floor(rnd() * 4); cells.push({ a, b: (a + 1 + Math.floor(rnd() * 3)) % 4, kind: Math.floor(rnd() * 4), turn: Math.floor(rnd() * 4) }); }
  const l = x0 <= 0 ? -1 : 0, t = y0 <= 0 ? -1 : 0, r1 = x0 + cols * c >= C.W - 0.01 ? cols : cols - 1, b1 = y0 + rows * c >= C.H - 0.01 ? rows : rows - 1;
  for (const pass of [0, 1]) for (let r = t; r <= b1; r++) for (let q = l; q <= r1; q++) {
    const cr = Math.min(rows - 1, Math.max(0, r)), cq = Math.min(cols - 1, Math.max(0, q)), { a, b, kind, turn } = cells[cr * cols + cq], x = x0 + q * c + (q < 0 ? 0.12 : q >= cols ? -0.12 : 0), y = y0 + r * c + (r < 0 ? 0.12 : r >= rows ? -0.12 : 0), e = 0.12; // a hair of overlap, so no gap shows
    if (!pass) { C.path(rectCmds(x, y, c + (q < r1 ? e : 0), c + (r < b1 ? e : 0)), pal[a]); continue; } // all backgrounds first, then the shapes
    if (kind === 3) { C.circle(x + c / 2, y + c / 2, c * 0.27, pal[b]); continue; }
    let s = kind === 2 ? [['M', 0, 0], ['L', c, 0], ['L', 0, c], ['Z']] : [['M', 0, 0], ['L', c, 0], ['C', c, k, k, c, 0, c], ['Z']];
    for (let i = 0; i < turn; i++) s = mapCmds(s, (u, v) => [c - v, u]);
    C.path(mapCmds(s, (u, v) => [x + (q !== cq ? c - u : u), y + (r !== cr ? c - v : v)]), pal[b]);
  }
}

export const designOf = id => DESIGNS.find(d => d.id === id) || DESIGNS[0];
export const filesFor = (d, fontId) => { const f = FONTS.find(x => x.id === fontId) || FONTS[0]; return [f.d, f.b, f.m, ...(d.script ? [SCRIPT] : [])]; };
// -> { W, H, ops, texts, bad: Set, low: Set, cell, used }
export function buildCard(id, side, s, assets, qrText) {
  const C = context(s, assets, qrText), run = designOf(id)[side];
  run(C); return C;
}
