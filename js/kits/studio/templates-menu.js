// Design Studio: menu templates and the engine that sets a list of dishes into them.
// Every template is a drawing plus one call to kit.list(): the engine picks the type size and the number of columns that fit, keeps text at a
// readable size, and reports what it did. Built templates carry ids that depend on the dish, not on its place, so the editor (menu.js) can redraw
// a design after the list changes and keep what the person changed by hand.
//
//   MENU_TEMPLATES / MENU_CATS     what the editor needs
//   t.build(brand, page)           brand.menu (menu-content.js) replaces the sample dishes. The result also has `report`:
//                                  { k, cols, namePt, descPt, unit, placed, total, left: [{ id, name, section }] }
import { defineTemplate, MENU_PAGES, mix, alpha, measure } from './pages-print.js';
import { cleanMenu, shownSections, priceText, keyText, m } from './menu-content.js';

export const TEMPLATE_VERSION = 1; // raise it when a template changes its drawing: older designs then ask before they are redrawn
export const MENU_CATS = [
  { id: 'restaurant', label: 'Restaurant' }, { id: 'cafe', label: 'Cafe and bakery' }, { id: 'bar', label: 'Bar and wine' }, { id: 'quick', label: 'Quick food' }, { id: 'world', label: 'World kitchen' }, { id: 'special', label: 'Kids and dessert' }, { id: 'price', label: 'Salon price list' }, { id: 'screen', label: 'Menu screen' },
];

// ------------------------------------------------------------------ type measuring
// Where the baseline sits below the middle of the line box, in thousandths of the size (measured with the studio's own fonts).
const BASE = { poppins: 350, inter: 364, 'dm-sans': 341, manrope: 383, outfit: 370, jost: 348, raleway: 353, 'work-sans': 344, 'space-grotesk': 346, figtree: 350, 'red-hat-display': 357, 'playfair-display': 416, 'cormorant-garamond': 319, 'bodoni-moda': 363, lora: 366, 'libre-baskerville': 350, 'dm-serif-display': 351, fraunces: 362, marcellus: 347, 'tenor-sans': 335, forum: 304, prata: 316, 'gilda-display': 304, 'bebas-neue': 300, anton: 424, oswald: 452, 'abril-fatface': 384, 'archivo-black': 334, 'league-spartan': 240, syne: 325, righteous: 364, 'alfa-slab-one': 352, bungee: 360, 'big-shoulders-display': 386, fredoka: 369, 'baloo-2': 277, 'lilita-one': 352, 'titan-one': 398, chewy: 338, 'londrina-solid': 354, urbanist: 350, lexend: 375 };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const r1 = v => Math.round(v * 10) / 10;
const WIDE = { 'big-shoulders-display': .16, fraunces: .035, 'league-spartan': .06 }; // the width table stops at 700, blacker cuts run wider
const heavy = (font, w) => 1 + Math.max(0, (w || 400) - 700) / 200 * (WIDE[font] || .04);
const W1 = new Map();
const unitW = (text, f) => { const key = f.font + f.weight + (f.upper ? 'U' : '') + (f.ls || 0) + '|' + text; let v = W1.get(key); if (v === undefined) { v = text ? measure(text, 100, { font: f.font, weight: f.weight, ls: f.ls, upper: f.upper }).w / 102.5 * heavy(f.font, f.weight) * (f.weight === 400 || f.weight === 700 ? 1.008 : 1.016) : 0; if (W1.size > 20000) W1.clear(); W1.set(key, v); } return v; };
// Greedy wrap with the same widths the renderer estimate uses. -> { lines: [text], ws: [width] }
function wrap(text, size, f, w) {
  const lines = [], ws = [], sp = (unitW('a a', f) - 2 * unitW('a', f)) * size, max = w * .985; let cur = '', cw = 0;
  for (const word of String(text).split(/\s+/).filter(Boolean)) {
    const x = unitW(word, f) * size;
    if (cur && cw + sp + x > max) { lines.push(cur); ws.push(cw); cur = word; cw = x; } else { cw = cur ? cw + sp + x : x; cur = cur ? cur + ' ' + word : word; }
    while (cw > max * 1.001 && !cur.includes(' ')) { lines.push(''); ws.push(max); cw -= max; }
  }
  if (cur) { lines.push(cur); ws.push(cw); }
  return { lines, ws, broken: lines.includes('') };
}
const baseOf = (f, size) => size * ((f.lh || 1.2) / 2 + (BASE[f.font] === undefined ? 350 : BASE[f.font]) / 1000);
const slug = s => String(s || 'part').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'part';

const ROLES = { name: { font: 'inter', weight: 600, size: 17, lh: 1.2 }, desc: { font: 'inter', weight: 400, size: 12.8, lh: 1.32 }, price: { font: 'inter', weight: 600, size: 17, lh: 1.2 }, sec: { font: 'inter', weight: 700, size: 30, lh: 1.08 }, note: { font: 'inter', weight: 400, size: 12.8, lh: 1.32 }, tag: { font: 'inter', weight: 700, size: 9.8, lh: 1.2, ls: 40 } };
// Smallest sizes: print in design units (100 to the inch), screens as a share of a 1080 px high picture.
const MIN_PRINT = { name: 11.6, desc: 9.9, price: 11.6, sec: 15, note: 9.9, tag: 9.1, foot: 9.9 };
const MIN_SCREEN = { name: 25, desc: 20, price: 25, sec: 32, note: 20, tag: 17, foot: 20 };

class Kit {
  constructor(B, menu, hs) {
    this.B = B; this.menu = menu; this.hs = hs; this.dyn = new Set(); this.report = null;
    this.px = B.screen; this.q = B.screen ? Math.min(B.W, B.H) / 1080 : 1; this.U = B.screen ? this.q * 1.75 : 1;
    this.scale = B.screen ? 1 : clamp(Math.sqrt(B.W * B.H / 935000), .8, 1.9);
  }
  min(role) { return this.px ? MIN_SCREEN[role] * this.q : MIN_PRINT[role]; }
  // free drawing in a 100 x 100 box that is stretched to w x h
  path(d, x, y, w, h, fill, o = {}) { return this.B.rect(x, y, w, h, fill, { name: 'Shape', ...o, kind: 'path', d }); }
  dot(cx, cy, r, fill, o = {}) { return this.B.ellipse(cx - r, cy - r, r * 2, r * 2, fill, o); }

  // Head and body: on wide pages the head is a column on the left, on tall pages a band at the top that gives way when the list is long.
  zones(o = {}) {
    const B = this.B;
    if (B.mode === 'l') { const w = Math.round(B.W * (o.w || .28)); return { head: { x: 0, y: 0, w, h: B.H }, body: { x: w, y: 0, w: B.W - w, h: B.H }, side: true }; }
    const h = Math.round(B.H * (B.narrow ? (o.nh || (o.h || .22) * .8) : (o.h || .22)) * this.hs); return { head: { x: 0, y: 0, w: B.W, h }, body: { x: 0, y: h, w: B.W, h: B.H - h }, side: false };
  }
  title(rect, o = {}) {
    const B = this.B, M = this.menu, hf = { lh: 1.1, ...B.F.head }, tf = { ...B.F.body, lh: 1.3, weight: o.tagWeight || B.F.body.weight || 400, italic: !!o.tagItalic }, align = o.align || 'left', tag = M.tagline.trim(), name = M.name.trim(), base = (o.size || 84) * B.s;
    if (!name && !tag) return { top: rect.y, bottom: rect.y };
    let pick = null; const tMin = this.min('foot'), tLh = tf.lh;
    for (let z = base * (o.grow === undefined ? 1.7 : o.grow); z > base * .16; z *= .965) {
      const n = name ? wrap(name, z, hf, rect.w) : { lines: [], ws: [0] }; if (n.broken || n.lines.length > (o.maxLines || 2)) continue;
      const k = clamp(z / base, .6, 1.35); let ts = Math.max(tMin, (o.tagSize || 18) * B.s * k), tl = tag ? wrap(tag, ts, tf, rect.w) : { lines: [] };
      while (tl.lines.length > 1 && ts > tMin && tl.lines.length > (rect.w > ts * 18 ? 1 : 3)) { ts = Math.max(tMin, ts * .95); tl = wrap(tag, ts, tf, rect.w); }
      const g = name && tag ? Math.max(ts * .3, (o.tagGap === undefined ? 12 : o.tagGap) * B.s * k) : 0, nh = n.lines.length * z * hf.lh, h = nh + g + tl.lines.length * ts * tLh;
      if (h <= rect.h || z * .965 <= base * .16) { pick = { z, ts, g, nh, h }; break; }
    }
    if (!pick) { const z = base * .16; pick = { z, ts: tMin, g: tMin * .3, nh: z * hf.lh * 2, h: z * hf.lh * 2 + tMin * 2 }; }
    const v = o.valign || 'middle', y = rect.y + (v === 'middle' ? Math.max(0, (rect.h - pick.h) / 2) : v === 'bottom' ? Math.max(0, rect.h - pick.h) : 0);
    if (name) B.txt(name, rect.x, y, rect.w, { role: 'head', size: pick.z, fill: o.fill, align, name: 'Menu name' });
    if (tag) B.txt(tag, rect.x, y + (name ? pick.nh + pick.g : 0), rect.w, { size: pick.ts, weight: tf.weight, italic: tf.italic, fill: o.tagFill || o.fill, align, lh: tLh, name: 'Tagline' });
    return { top: y, bottom: y + pick.h };
  }
  // Dietary key, allergy line and address at the bottom of rect. Returns the rectangle that is left above them.
  foot(rect, o = {}) {
    const B = this.B, M = this.menu, size = Math.max(this.min('foot'), 11 * this.U * clamp(this.scale, .85, 1.35)), f = { ...B.F.body, lh: 1.35, weight: B.F.body.weight || 400 };
    const rows = [['Dietary key', keyText(M), 700], ['Allergy note', M.allergy, f.weight], ['Address and hours', M.footer, 600]].filter(r => r[1]);
    if (!rows.length) return rect;
    const w = rect.w, hs = rows.map(r => wrap(r[1], size, { ...f, weight: r[2] }, w).lines.length * size * 1.35), gap = size * .45, total = hs.reduce((a, b) => a + b, 0) + gap * (rows.length - 1);
    let y = rect.y + rect.h - total;
    if (o.rule) B.hline(rect.x, y - size * .9, rect.w, o.rule, o.ruleW || 1, { bleed: false, name: 'Foot rule' });
    rows.forEach((r, i) => { B.txt(r[1], rect.x, y, w, { size, weight: r[2], fill: o.fill, align: o.align || 'left', lh: 1.35, name: r[0] }); y += hs[i] + gap; });
    return { ...rect, h: rect.h - total - size * (o.rule ? 2.3 : 1.6) };
  }

  // ---------------------------------------------------------------- the list
  list(R, S) {
    const B = this.B, U = this.U, menu = this.menu, F = {};
    for (const k of Object.keys(ROLES)) F[k] = { ...ROLES[k], ...(k === 'price' ? { ...(S.name || {}) } : {}), ...(S[k] || {}) };
    if (!S.note) F.note = { ...F.desc, ...(S.note || {}) }; if (!S.tag) F.tag = { ...F.tag, font: F.desc.font, fill: F.desc.fill };
    const secs = shownSections(menu).map(s => ({ ...s, dishes: s.dishes.filter(d => d.name.trim() || d.desc.trim() || d.price.trim()) }));
    const total = secs.reduce((a, s) => a + s.dishes.length, 0), align = S.align || 'left', mode = S.mode || 'right';
    const size = (role, k) => Math.max(this.min(role), F[role].size * k * U);
    let tight = false; const prices = new Map(secs.flatMap(s => s.dishes.map(d => [d.id, priceText(d.price, menu)])));
    const pad = S.panel ? (S.panel.pad === undefined ? 16 : S.panel.pad) : 0;
    const gutPrice = mode === 'gutter' ? Math.max(0, ...[...prices.values()].map(p => unitW(p, F.price))) : 0;
    const tx = (role, id, text, x, y, w, sz, o = {}) => ({ role, id, text, x, y, w, sz, align: o.align || 'left', one: o.one });

    // one dish at width w -> { h, ops }
    const dish = (d, w, k) => {
      const ops = [], ns = size('name', k), ps = size('price', k), ds = size('desc', k), ts = size('tag', k), nf = F.name, pf = F.price, price = prices.get(d.id), pill = S.pill && price ? ps * .5 : 0;
      const pw = price ? unitW(price, pf) * ps * 1.03 + 2 : 0, gap = ns * .8, shift = Math.max(0, baseOf(pf, ps) - baseOf(nf, ns)) + (pill ? ps * .16 : 0), lineH = ns * nf.lh, id = 'd-' + d.id;
      let x0 = 0, avail = w, where = price ? mode : 'none';
      if (where === 'gutter') { x0 = gutPrice * ps * 1.03 + 2 + gap; avail = w - x0; if (avail < w * .43) { x0 = 0; avail = w; where = 'below'; } }
      else if (where === 'right' || where === 'leader') { avail = w - pw - gap - pill * 2; if (avail < w * .43) { avail = w; where = 'below'; } }
      else if (mode === 'gutter' && !price && gutPrice) { x0 = gutPrice * ps * 1.03 + 2 + gap; avail = w - x0; if (avail < w * .43) { x0 = 0; avail = w; } }
      const tags = d.tags.join(' '), tw = tags ? unitW(tags, F.tag) * ts * 1.03 + 2 : 0, tg = ns * .42;
      const nl = d.name.trim() ? wrap(d.name, ns, nf, avail) : { lines: [], ws: [] }, n = nl.lines.length;
      let y = shift, last = n ? nl.ws[n - 1] : 0; const base = y + baseOf(nf, ns) + Math.max(0, n - 1) * lineH;
      const joined = where === 'center' && tight && n === 1 && last + (tags ? tg + tw : 0) + gap * .8 + pw <= avail; if (joined) where = 'joined';
      const inlineTag = tags && n && !nl.broken && last + tg + tw <= avail && !(align === 'center' && n > 1);
      let tagDone = inlineTag; const ctr = align === 'center', off = ctr ? -((inlineTag ? tw + tg : 0) + (joined ? gap * .8 + pw : 0)) / 2 : 0;
      if (n) ops.push(tx('name', id + '-name', n > 1 && !nl.broken ? nl.lines.join('\n') : d.name.trim(), x0, y, avail + off * 2, ns, { align }));
      if (inlineTag) { const tX = ctr ? x0 + avail / 2 + off + last / 2 + tg : x0 + last + tg; ops.push(tx('tag', id + '-tag', tags, tX, base - baseOf(F.tag, ts), tw, ts, { one: true })); last += tg + tw; }
      if (joined) ops.push(tx('price', id + '-price', price, x0 + avail / 2 + off + (nl.ws[0] / 2) + (inlineTag ? tg + tw : 0) + gap * .8, base - baseOf(pf, ps), pw, ps, { one: true }));
      else if (price && where !== 'below' && where !== 'center') {
        if (where === 'right' || where === 'leader') {
          const pb = where === 'leader' ? base : shift + baseOf(nf, ns), py = pb - baseOf(pf, ps);
          if (pill) ops.push({ box: true, id: id + '-pill', x: w - pw - pill * 2, y: py - ps * .13, w: pw + pill * 2, h: ps * (pf.lh + .22), fill: S.pill.fill, radius: S.pill.radius === undefined ? ps : S.pill.radius * k * U });
          ops.push(tx('price', id + '-price', price, w - pw - pill, py, pw, ps, { align: 'right', one: true }));
          if (where === 'leader') { const a = last + ns * .35, b = w - pw - ns * .35; if (b - a > ns) ops.push({ dots: true, id: id + '-dots', x: a, y: base - ns * .06, w: b - a, k: ns / 17 }); }
        } else if (where === 'gutter') ops.push(tx('price', id + '-price', price, 0, shift + baseOf(nf, ns) - baseOf(pf, ps), x0 - gap, ps, { one: true }));
        else if (where === 'after') {
          if (n && last + gap * .8 + pw <= avail && !ctr) ops.push(tx('price', id + '-price', price, last + gap * .8, base - baseOf(pf, ps), pw, ps, { one: true }));
          else where = 'below';
        }
      }
      y += Math.max(n, price && where !== 'below' && where !== 'center' ? 1 : 0) * lineH;
      if (d.desc.trim()) { const full = S.descFull || where === 'leader' || where === 'below' || where === 'center', dw = ctr ? w * .92 : full ? (w - x0) * (where === 'leader' ? .94 : 1) : avail; y += ds * .14; const dl = wrap(d.desc, ds, F.desc, dw), dx = x0 + (ctr ? w * .04 : 0), lw = dl.ws[dl.ws.length - 1] || 0; ops.push(tx('desc', id + '-desc', d.desc.trim(), dx, y, dw, ds, { align })); y += dl.lines.length * ds * F.desc.lh;
        if (tags && !inlineTag && !ctr && lw + tg + tw <= dw) { ops.push(tx('tag', id + '-tag', tags, dx + lw + tg, y - ds * F.desc.lh + baseOf(F.desc, ds) - baseOf(F.tag, ts), tw, ts, { one: true })); tagDone = true; } }
      if (tags && !tagDone) { ops.push(tx('tag', id + '-tag', tags, x0, y, avail, ts, { align, one: true })); y += ts * F.tag.lh * 1.05; }
      if (price && (where === 'below' || where === 'center')) { y += ps * .12; ops.push(tx('price', id + '-price', price, x0, y, w - x0, ps, { align, one: true })); y += ps * pf.lh; }
      return { h: y, ops, bad: nl.broken ? 6 : tight && price && !joined ? 2 : n > 2 ? 2.5 : n > 1 ? 1 : 0 };
    };
    // a section heading at width w
    const head = (s, w, k) => {
      const ops = [], H = S.head || {}, f = F.sec, id = 's-' + s.id; let y = 0;
      if (s.name.trim()) {
        const band = H.style === 'band', pillH = H.style === 'pill'; let ss = size('sec', k); const padX = band || pillH ? ss * .5 : 0, padY = band ? ss * .24 : pillH ? ss * .22 : 0, inner = w - padX * 2;
        const mark = H.mark && !B.noMarks ? ss * (H.markSize || .8) : 0, mg = mark ? ss * .32 : 0, side = mark && align !== 'center';
        let word = Math.max(...s.name.split(/\s+/).map(x => unitW(x, f))) * ss; const room = inner - (side ? mark + mg : 0); if (word > room * .97) ss *= room * .97 / word;
        const one = unitW(s.name.trim(), f) * ss / (room * .97); if (one > .99 && one < 1.13) ss /= one * 1.02; // a hair too wide for one line
        const l = wrap(s.name, ss, f, room), th = l.lines.length * ss * f.lh, wide = Math.max(...l.ws);
        if (mark && !side) { ops.push({ solid: H.mark, id: id + '-mark', x: w / 2 - mark / 2, y, w: mark, h: mark, fill: H.markFill || F.sec.fill }); y += mark + ss * .12; }
        if (band) ops.push({ box: true, id: id + '-band', x: 0, y, w, h: th + padY * 2, fill: H.fill, radius: (H.radius || 0) * k * U });
        if (pillH) { const bw = Math.min(w, wide + padX * 2 + 4); ops.push({ box: true, id: id + '-band', x: align === 'center' ? (w - bw) / 2 : 0, y, w: bw, h: th + padY * 2, fill: H.fill, radius: (H.radius === undefined ? 99 : H.radius) * k * U }); }
        if (H.style === 'over') { ops.push({ line: true, id: id + '-rule', x: 0, y, w, t: (H.t || 2) * U, color: H.color || F.sec.fill }); y += ss * .32; }
        if (side) ops.push({ solid: H.mark, id: id + '-mark', x: 0, y: y + baseOf(f, ss) - ss * .36 - mark / 2, w: mark, h: mark, fill: H.markFill || F.sec.fill });
        ops.push(tx('sec', id + '-name', s.name.trim(), padX + (side ? mark + mg : 0), y + padY, room, ss, { align }));
        if (H.style === 'flank' && l.lines.length === 1) { const g = ss * .45, lw = (w - wide) / 2 - g; if (lw > ss * .4) { const ly = y + baseOf(f, ss) - ss * .3; ops.push({ line: true, id: id + '-ruleA', x: 0, y: ly, w: lw, t: (H.t || 1.5) * U, color: H.color || F.sec.fill }, { line: true, id: id + '-ruleB', x: w - lw, y: ly, w: lw, t: (H.t || 1.5) * U, color: H.color || F.sec.fill }); } }
        y += th + padY * 2;
        if (H.style === 'rule') { y += ss * .16; const lw = H.short ? Math.min(w, ss * 1.6) : w; ops.push({ line: true, id: id + '-rule', x: align === 'center' ? (w - lw) / 2 : 0, y, w: lw, t: (H.t || 2) * U, color: H.color || F.sec.fill }); y += (H.t || 2) * U; }
      }
      if (s.note.trim()) { const ns = size('note', k), nl = wrap(s.note, ns, F.note, w).lines.length; y += ns * .45; ops.push(tx('note', id + '-note', s.note.trim(), 0, y, w, ns, { align })); y += nl * ns * F.note.lh; }
      if (y) y += Math.max(size('sec', k) * (S.after === undefined ? .38 : S.after), 6 * U);
      return { h: y, ops };
    };

    const want = S.cols || {}, pref = B.narrow ? (want.n || 1) : B.mode === 'l' ? (want.l || 3) : (want.p || 2), minCol = (S.minCol || 172) * U, gut = (S.gut || 34) * U * clamp(this.scale, .7, 1.4);
    const ns = [1, 2, 3, 4, 5].filter(n => n >= 1 && n <= 5 && (n === 1 || (R.w - gut * (n - 1)) / n >= minCol));
    const cache = new Map(), at = (k, cw) => { const key = k.toFixed(4) + '/' + Math.round(cw); let v = cache.get(key); if (!v) { const iw = cw - pad * 2 * U; v = secs.map(s => ({ head: head(s, iw, k), dishes: s.dishes.map(d => dish(d, iw, k)) })); v.neat = 1 - Math.min(.6, .5 * v.reduce((t, s) => t + s.dishes.reduce((q, d) => q + d.bad, 0), 0) / Math.max(1, total)); cache.set(key, v); } return v; };
    const dGap = k => Math.max((S.dish || 13) * k * U, 5 * U), sGap = k => Math.max((S.gap || 30) * k * U, 14 * U);
    const segH = (M, g, k, gm) => pad * 2 * U + (g.head ? M[g.s].head.h : 0) + M[g.s].dishes.slice(g.a, g.b).reduce((t, d) => t + d.h, 0) + Math.max(0, g.b - g.a - 1) * dGap(k) * gm;
    const colH = (M, col, k, gm) => col.reduce((t, g, i) => t + (i ? sGap(k) * gm : 0) + segH(M, g, k, gm), 0);
    // fill n columns of height H in order; whole = never split a section
    const pack = (M, n, H, k, whole) => {
      const cols = [[]]; let y = 0; const col = () => cols[cols.length - 1];
      for (let s = 0; s < secs.length; s++) {
        const N = M[s].dishes.length, all = segH(M, { s, a: 0, b: N, head: true }, k, 1), g0 = () => (col().length ? sGap(k) : 0);
        if (whole) { if (y + g0() + all > H + .5) { if (cols.length === n || !col().length || all > H + .5) return { cols, ok: false, s, a: 0 }; cols.push([]); y = 0; } y += g0() + all; col().push({ s, a: 0, b: N, head: true }); continue; }
        let a = 0, first = true;
        do {
          let seg = { s, a, b: a, head: first }, h = pad * 2 * U + (first ? M[s].head.h : 0), start = g0(), b = a;
          while (b < N && y + start + h + (b > a ? dGap(k) : 0) + M[s].dishes[b].h <= H + .5) { h += (b > a ? dGap(k) : 0) + M[s].dishes[b].h; b++; }
          if (N ? b === a : y + start + h > H + .5) { if (cols.length === n || !col().length) { return { cols, ok: false, s, a }; } cols.push([]); y = 0; continue; }
          // no lonely heading with one dish at the foot of a column when more follow
          if (first && N > 2 && b - a === 1 && col().length && cols.length < n) { cols.push([]); y = 0; continue; }
          seg.b = b; col().push(seg); y += start + h; a = b; first = false;
          if (a < N) { if (cols.length === n) return { cols, ok: false, s, a }; cols.push([]); y = 0; }
        } while (a < N);
      }
      return { cols, ok: true };
    };
    const kTop = (S.kmax || 1.7) * this.scale, kLow = .5; let best = null, fail = null;
    const search = () => { for (let k = kTop; k >= kLow && total + secs.length; k *= .955) {
      if (best && k <= best.score) break;
      for (const n of ns) {
        const cw = (R.w - gut * (n - 1)) / n; if (n > 1 && cw < minCol * Math.max(.8, k)) continue; const M = at(k, cw);
        for (const whole of [true, false]) {
          const p = pack(M, n, R.h, k, whole);
          if (!p.ok) { if (!whole) { const placed = p.cols.flat().reduce((t, g) => t + g.b - g.a, 0); if (!fail || placed > fail.placed) fail = { k, n, cw, M, cols: p.cols, placed }; } continue; }
          let lo = 0, hi = R.h, cols = p.cols; for (let i = 0; i < 9; i++) { const mid = (lo + hi) / 2, t = pack(M, n, mid, k, whole); if (t.ok) { hi = mid; cols = t.cols; } else lo = mid; }
          if (cols.length < n && cols.length > 0 && n !== 1) continue;
          const hts = cols.map(c => colH(M, c, k, 1)), mx = Math.max(...hts), even = n === 1 ? 1 : hts.reduce((a, b) => a + b, 0) / (mx * n);
          const score = k * (n === pref ? 1 : B.narrow ? .8 : n > pref && total < 30 ? .78 : .88) * (whole ? 1 : total < 30 ? .62 : .84) * M.neat * (.72 + .28 * even) * (.55 + .45 * Math.min(1, mx / (R.h * .72)));
          if (!best || score > best.score) best = { score, k, n, cw, M, cols, mx };
        }
      }
    } };
    search();
    if (mode === 'center' && (!best || size('desc', best.k) < (this.px ? 24 * this.q : 11.6))) { const was = [best, fail]; tight = true; cache.clear(); best = fail = null; search(); if (!best && was[0]) { best = was[0]; tight = false; } }
    const pick = best || fail, U72 = this.px ? 1 : .72, rep = { k: pick ? pick.k : 1, cols: pick ? pick.n : 1, unit: this.px ? 'px' : 'pt', total, placed: 0, left: [], fits: !!best, namePt: 0, descPt: 0, comfy: true, bottom: R.y, free: 0 };
    this.report = rep; if (!pick) { rep.fits = true; return rep; }
    const { k, n, cw, M, cols } = pick; let gm = 1; const tall = g => Math.max(...cols.map(c => colH(M, c, k, g)));
    if (best) while (gm < (S.spread || 2.4) && tall(gm + .1) <= R.h) gm += .1;
    const high = tall(gm), rest = Math.max(0, R.h - high), top = R.y + (!best ? 0 : S.valign === 'middle' ? rest / 2 : rest > R.h * .1 ? rest * .3 : 0), keepN = B.n;
    rep.namePt = size('name', k) * U72; rep.descPt = size('desc', k) * U72; rep.comfy = size('desc', k) >= (this.px ? 24 * this.q : 11.6); rep.bottom = top + high; rep.free = R.y + R.h - rep.bottom; rep.colW = cw; rep.top = top;
    const mark = (el, id) => { el.id = id; this.dyn.add(id); return el; }, late = [];
    cols.forEach((col, ci) => {
      const cx = R.x + ci * (cw + gut); let y = top;
      col.forEach((g, gi) => {
        if (gi) y += sGap(k) * gm; const h = segH(M, g, k, gm), s = secs[g.s], tail = g.a ? '-' + ci : '';
        if (S.panel) mark(B.rect(cx, y, cw, h, S.panel.fills ? S.panel.fills[g.s % S.panel.fills.length] : S.panel.fill, { radius: (S.panel.radius || 0) * U, stroke: S.panel.stroke || null, bleed: false, name: 'Section panel' }), `s-${s.id}-panel${tail}`);
        const x = cx + pad * U; let yy = y + pad * U;
        if (g.head) { late.push([M[g.s].head.ops, x, yy]); yy += M[g.s].head.h; }
        for (let i = g.a; i < g.b; i++) { if (i > g.a) yy += dGap(k) * gm; late.push([M[g.s].dishes[i].ops, x, yy]); yy += M[g.s].dishes[i].h; rep.placed++; }
        y += h;
      });
      if (S.colRule && ci < cols.length - 1) mark(B.vline(cx + cw + gut / 2, top, high, S.colRule, (S.colRuleW || 1) * U, { bleed: false, name: 'Column rule' }), 'rule-col-' + ci);
    });
    for (const [ops, x, y] of late) for (const o of ops) {
      if (o.box) mark(B.rect(x + o.x, y + o.y, o.w, o.h, o.fill, { radius: Math.min(o.radius, o.h / 2), bleed: false, name: 'Label' }), o.id);
      else if (o.line) mark(B.hline(x + o.x, y + o.y, o.w, o.color, o.t, { bleed: false, name: 'Rule' }), o.id);
      else if (o.solid) mark(B.solid(o.solid, x + o.x, y + o.y, o.w, o.h, o.fill, { name: 'Section mark' }), o.id);
      else if (o.dots) mark(B.rect(x + o.x, y + o.y - 2, o.w, 4, null, { kind: 'line', bleed: false, name: 'Dots', stroke: { color: S.dots || F.desc.fill, w: 1.5 * o.k, dash: [.01, 5 * o.k], cap: 'round', join: 'round' } }), o.id);
      else { const f = F[o.role]; mark(B.txt(o.text, x + o.x, y + o.y, o.w, { size: o.sz, font: f.font, weight: f.weight, ls: f.ls || 0, upper: !!f.upper, lh: f.lh, italic: !!f.italic, fill: f.fill, align: o.align, maxLines: o.one ? 1 : 0, name: o.text.replace(/\s+/g, ' ').slice(0, 40) }), o.id); if (!o.one) this.B.els[this.B.els.length - 1].h = (o.text.includes('\n') ? o.text.split('\n').length : wrap(o.text, o.sz, f, o.w).lines.length) * o.sz * f.lh; }
    }
    B.n = keepN;
    const put = new Set(cols.flat().flatMap(g => secs[g.s].dishes.slice(g.a, g.b).map(d => d.id)));
    rep.left = secs.flatMap(s => s.dishes.filter(d => !put.has(d.id)).map(d => ({ id: d.id, name: d.name || d.price || 'Dish without a name', section: s.name })));
    if (rep.left.length) rep.fits = false;
    return rep;
  }
}

export const MENU_TEMPLATES = [];
// def = defineTemplate's def + { menu: sample menu, draw(kit, B, C) }
function T(def) {
  let menu = null, hs = 1, last = null;
  const base = defineTemplate({ ...def, layout(B, C) { last = new Kit(B, menu, hs); def.draw(last, B, C); } }, 'menu', MENU_PAGES);
  const run = (brand, page) => {
    const out = base.build(null, page), seen = {};
    for (const e of out.els) if (!last.dyn.has(e.id)) { const s = slug(e.name); seen[s] = (seen[s] || 0) + 1; e.id = `m-${s}-${seen[s]}`; }
    return { bg: out.bg, els: out.els, report: last.report };
  };
  const t = { ...base, sample: def.menu, palette: def.colors, build(brand, page) {
    menu = brand && brand.menu ? cleanMenu(brand.menu) : def.menu; let best = null;
    // the head of the page gives way in steps until the list is comfortable to read
    for (const step of [1, .82, .66, .52, .4]) {
      hs = step; const out = run(brand, page), r = out.report || { fits: true, comfy: true, k: 1, left: [] };
      if (!best || (r.fits && !best.report.fits) || (r.fits === best.report.fits && (r.left.length < best.report.left.length || r.k > best.report.k * 1.05))) best = { ...out, report: r };
      if (r.fits && r.comfy) break;
    }
    return best;
  } };
  MENU_TEMPLATES.push(t); return t;
}
const inset = (r, x, y = x, b = y) => ({ x: r.x + x, y: r.y + y, w: r.w - x * 2, h: r.h - y - b });
const cut = (r, h) => ({ ...r, y: r.y + h, h: r.h - h });

// ------------------------------------------------------------------ drawing helpers
// n scallops hanging from a strip: used for awnings. from = first stripe drawn, step = every how many
const awning = (n, from, step, drop = 72) => { let d = ''; const w = 100 / n; for (let i = from; i < n; i += step) d += `M${r1(i * w * 10) / 10} 0H${r1((i + 1) * w * 10) / 10}V${drop}A${w / 2} ${100 - drop} 0 0 1 ${r1(i * w * 10) / 10} ${drop}Z`; return d; };
// a rectangle whose edge is a row of bumps, for a box of w x h
const scallops = (w, h, r) => { const nx = Math.max(3, Math.round(w / (r * 2))), ny = Math.max(3, Math.round(h / (r * 2))), sx = 100 / nx, sy = 100 / ny, ix = r / w * 100, iy = r / h * 100; const X = i => ix + (100 - 2 * ix) * i / nx, Y = i => iy + (100 - 2 * iy) * i / ny; let d = `M${X(0)} ${Y(0)}`;
  for (let i = 1; i <= nx; i++) d += `A${(X(1) - X(0)) / 2} ${iy} 0 0 1 ${X(i)} ${Y(0)}`; for (let i = 1; i <= ny; i++) d += `A${ix} ${(Y(1) - Y(0)) / 2} 0 0 1 ${X(nx)} ${Y(i)}`;
  for (let i = nx - 1; i >= 0; i--) d += `A${(X(1) - X(0)) / 2} ${iy} 0 0 1 ${X(i)} ${Y(ny)}`; for (let i = ny - 1; i >= 0; i--) d += `A${ix} ${(Y(1) - Y(0)) / 2} 0 0 1 ${X(0)} ${Y(i)}`; return d + 'Z'; };
// a band whose top edge is a row of waves
const wavesTop = (n, amp) => { const w = 100 / n; let d = `M0 ${amp}`; for (let i = 0; i < n; i++) d += `Q${(i + .25) * w} ${-amp * .1} ${(i + .5) * w} ${amp}T${(i + 1) * w} ${amp}`; return d + 'V100H0Z'; };
const wavesBottom = (n, amp) => { const w = 100 / n; let d = `M0 0H100V${100 - amp}`; for (let i = n - 1; i >= 0; i--) d += `Q${(i + .75) * w} ${100 + amp * .2} ${(i + .5) * w} ${100 - amp}T${i * w} ${100 - amp}`; return d + 'Z'; };
// a small repeatable random row, so a drawing never changes between two builds
const dice = seed => () => { seed = (seed * 16807) % 2147483647; return (seed & 0xffff) / 0xffff; };
const wedge = (a0, a1, r = 50) => { const p = a => [50 + r * Math.cos(a), 50 + r * Math.sin(a)], A = p(a0), Z = p(a1); return `M50 50L${A[0]} ${A[1]}A${r} ${r} 0 0 1 ${Z[0]} ${Z[1]}Z`; };

// ------------------------------------------------------------------ 1. fine dining: the page is the table, the name sits on the plate
T({
  id: 'north-room', name: 'North Room', cat: 'restaurant', tags: ['fine dining', 'tasting menu', 'elegant', 'centered', 'hotel'], page: 'letter',
  colors: { bg: '#E3E8E8', fg: '#14302E', accent: '#2F6A62', muted: '#3F5653', soft: '#FFFFFF' },
  fonts: { head: { font: 'gilda-display', weight: 400, ls: 10, lh: 1.05 }, body: { font: 'figtree', weight: 400, lh: 1.35 } },
  menu: m('North Room', 'Six courses, served from seven', '9 Harbor Steps, Fairview. Tuesday to Saturday from 6 pm.', [
    ['To begin', '', 'Oyster, cucumber and dill|Served raw on ice, one or three|7 / 19|GF DF', 'Smoked beet tartare|Horseradish cream, rye crisp|16|V', 'Chilled pea velouté|Mint oil, sheep yogurt|14|V GF'],
    ['From the sea', '', 'Butter poached halibut|Leeks, brown shrimp, vermouth|38|GF', 'Charred octopus|White beans, preserved lemon|29|GF DF'],
    ['From the land', '', 'Dry aged duck|Plum, turnip, five pepper jus|41|GF DF', 'Hay baked celeriac|Hazelnut, black garlic, chervil|27|VG N', 'Lamb saddle|Anchovy, artichoke, mint|44|GF'],
    ['To finish', '', 'Dark chocolate tart|Sea salt, crème fraîche|15|V', 'Three farmhouse cheeses|Quince, seeded crackers|18|V']]),
  draw(kit, B, C) {
    B.setBg(C.bg); const z = kit.zones({ h: .33, w: .36, nh: .22 }), h = z.head;
    const r = z.side ? h.w * .43 : Math.max(B.W * (B.narrow ? .2 : .14), Math.min(B.W * .46, h.h * .64)), cx = h.x + h.w / 2, cy = z.side ? B.H / 2 : Math.max(r * .45, h.h * .97 - r), ty = Math.max(B.m * .3, cy - r * .45);
    kit.dot(cx, cy, r, '#FFFFFF', { name: 'Plate', shadow: { x: 0, y: r * .05, blur: r * .12, color: '#14302E3A' } });
    B.ring(cx - r * .76, cy - r * .76, r * 1.52, r * 1.52, '#D5DEDD', Math.max(1.5, r * .012), { name: 'Plate rim' });
    kit.title({ x: cx - r * .6, y: ty, w: r * 1.2, h: cy + r * .5 - ty }, { size: 74, fill: C.fg, align: 'center', tagFill: C.muted, tagSize: 17, tagGap: 12 });
    const R = kit.foot(inset(z.side ? z.body : cut(z.body, Math.max(0, cy + r - h.h)), B.m * 1.1, z.side ? B.m : 6, B.m * .75), { fill: C.muted, align: 'center' });
    kit.list(R, { align: 'center', mode: 'center', cols: { p: 1, l: 2, n: 1 }, minCol: 190, valign: 'middle', gap: 27, dish: 12, spread: 1.7, name: { font: 'figtree', weight: 600, size: 17, fill: C.fg }, desc: { font: 'figtree', size: 13, fill: C.muted }, price: { font: 'gilda-display', weight: 400, size: 16.5, fill: C.accent }, sec: { font: 'gilda-display', weight: 400, size: 27, fill: C.fg }, head: { style: 'flank', color: '#9DB3B0', t: 1 } });
  },
});

// ------------------------------------------------------------------ 2. bistro: a striped awning over the page
T({
  id: 'chez-odile', name: 'Chez Odile', cat: 'restaurant', tags: ['bistro', 'french', 'brasserie', 'awning', 'classic'], page: 'letter',
  colors: { bg: '#FFFFFF', fg: '#15264B', accent: '#BD1F2D', muted: '#46526E', soft: '#EEF1F7' },
  fonts: { head: { font: 'bodoni-moda', weight: 700, ls: -10, lh: .98 }, body: { font: 'jost', weight: 400, lh: 1.3 } },
  menu: m('Chez Odile', 'A neighborhood bistro', '18 Mill Lane. Lunch noon to 3, dinner 6 to 10. Closed Mondays.', [
    ['Starters', '', 'French onion soup|Beef broth, toasted bread, melted cheese|11', 'Leeks vinaigrette|Chopped egg, mustard, chives|10|V GF', 'Country pâté|Pickles, grilled bread|13', 'Snails in garlic butter|Half a dozen|14'],
    ['Mains', 'Every main comes with a green salad.', 'Steak frites|Hanger steak, shallot butter, fries|29|GF', 'Mussels in white wine|Garlic, parsley, a bowl of fries|24', 'Roast chicken|Half bird, thyme jus, potatoes|23|GF', 'Mushroom tart|Puff pastry, thyme, soft cheese|19|V', 'Beef stew|Red wine, bacon, pearl onions|26'],
    ['Sides', '', 'Fries|Sea salt, mayonnaise|6|V', 'Green beans|Butter and almonds|7|V GF N', 'Potato gratin|Cream, nutmeg|8|V GF'],
    ['Desserts', '', 'Crème brûlée|Vanilla custard, burnt sugar|9|V GF', 'Apple tart|Warm, with crème fraîche|10|V', 'Chocolate mousse|Orange zest|9|V GF']]),
  draw(kit, B, C) {
    B.setBg(C.bg); const n = B.narrow ? 7 : B.mode === 'l' ? 19 : 11, ah = Math.round(Math.max(B.H * (B.mode === 'l' ? .13 : .105) * (.45 + .55 * kit.hs), B.W / n * .9));
    B.rect(0, 0, B.W, ah * .3, C.accent, { name: 'Awning top' });
    kit.path(awning(n, 1, 2), 0, 0, B.W, ah, '#FFFFFF', { name: 'Awning white', bleed: false, shadow: { x: 0, y: ah * .05, blur: ah * .12, color: '#15264B40' } });
    kit.path(awning(n, 0, 2), 0, 0, B.W, ah, C.accent, { name: 'Awning red', bleed: false, shadow: { x: 0, y: ah * .05, blur: ah * .12, color: '#15264B40' } });
    const side = B.mode === 'l', th = side ? B.H * .24 : B.H * .15 * kit.hs, box = { x: B.x0, y: ah + B.m * .3, w: B.cw, h: th };
    const t = kit.title(box, { size: 92, fill: C.fg, align: 'center', tagFill: C.accent, tagSize: 21, tagGap: 4, maxLines: 1 });
    const R = kit.foot({ x: B.x0, y: t.bottom + B.m * .42, w: B.cw, h: B.H - B.m * .75 - t.bottom - B.m * .42 }, { fill: C.muted, align: 'center', rule: '#B9C2D6' });
    kit.list(R, { mode: 'leader', cols: { p: 2, l: 4 }, colRule: '#C6CDDD', name: { font: 'jost', weight: 600, size: 18, fill: C.fg }, desc: { font: 'jost', size: 13.6, fill: C.muted }, price: { font: 'jost', weight: 600, size: 18, fill: C.accent }, sec: { font: 'bodoni-moda', weight: 700, size: 34, fill: C.accent }, dots: '#8E9AB5' });
  },
});

// ------------------------------------------------------------------ 3. coffee: a cup seen from above, cropped by the page edge
T({
  id: 'slow-pour', name: 'Slow Pour Coffee', cat: 'cafe', tags: ['coffee', 'cafe', 'espresso', 'modern', 'blue'], page: 'letter',
  colors: { bg: '#BFD9E3', fg: '#2A1510', accent: '#7A2E12', muted: '#4B2F26', soft: '#FFFFFF' },
  fonts: { head: { font: 'syne', weight: 700, ls: -20, lh: .95 }, body: { font: 'dm-sans', weight: 400, lh: 1.3 } },
  menu: m('Slow Pour', 'Coffee, tea and something to eat', '204 Orchard Street. Open every day, 7 am to 5 pm.', [
    ['Espresso', 'Oat, soy or almond milk, add 0.80.', 'Espresso||3.00|VG', 'Macchiato||3.50|V', 'Cortado||4.00|V', 'Flat white||4.50|V', 'Cappuccino||4.50|V', 'Mocha|Dark chocolate, steamed milk|5.25|V'],
    ['By the cup', '', 'Pour over|Ask what is on today|5.00|VG', 'Batch brew||3.25|VG', 'Cold brew|Steeped for 18 hours|4.75|VG', 'Iced latte||5.00|V'],
    ['Not coffee', '', 'Loose leaf tea|Black, green or mint|3.75|VG', 'Spiced chai latte||4.75|V', 'Hot chocolate||4.50|V', 'Fresh lemonade||4.00|VG'],
    ['To eat', '', 'Butter croissant||3.75|V', 'Banana bread|Toasted, salted butter|4.50|V N', 'Avocado on rye|Lemon, chili flakes, seeds|10.50|VG', 'Grilled ham and cheese|Mustard, sourdough|9.75', 'Granola and yogurt|Honey, seasonal fruit|8.50|V N']]),
  draw(kit, B, C) {
    B.setBg(C.bg); const z = kit.zones({ h: .3, w: .32 }), h = z.head;
    const r = z.side ? h.w * .6 : Math.min(h.h * .68, B.W * .42), cx = z.side ? h.w * .3 : B.W - r * .62, cy = z.side ? B.H - r * .5 : r * .4;
    kit.dot(cx, cy, r, '#FFFFFF', { name: 'Saucer', shadow: { x: 0, y: r * .04, blur: r * .1, color: '#2A151040' } });
    kit.path('M0 34C24 6 76 6 92 34C104 58 92 88 64 94C42 98 26 88 20 74C4 72 -6 50 0 34Z', cx - r * 1.02, cy + r * .34, r * .5, r * .36, '#FFFFFF', { name: 'Cup handle', bleed: false, shadow: { x: 0, y: r * .03, blur: r * .06, color: '#2A151040' } });
    kit.dot(cx, cy, r * .7, '#F3F6F7', { name: 'Cup', shadow: { x: 0, y: r * .03, blur: r * .08, color: '#2A151055' } });
    kit.dot(cx, cy, r * .62, '#5B2A17', { name: 'Coffee' }); kit.dot(cx, cy, r * .56, '#8A4A28', { name: 'Crema' });
    [.40, .30, .20].forEach((k, i) => B.solid('heart', cx - r * k, cy - r * (k * .9) - r * .03 * i, r * k * 2, r * k * 1.9, i % 2 ? '#8A4A28' : '#F6E9DC', { name: 'Milk art' }));
    const box = z.side ? { x: B.m, y: B.m, w: h.w - B.m * 1.2, h: B.H - r * 1.35 - B.m * 1.2 } : { x: B.x0, y: B.m, w: B.W - r * 1.72 - B.x0, h: h.h - B.m * 1.1 };
    kit.title(box, { size: 96, fill: C.fg, tagFill: C.muted, tagSize: 20, tagGap: 14, valign: z.side ? 'top' : 'middle' });
    const R = kit.foot(inset(z.body, B.m, z.side ? B.m : B.m * .35, B.m * .75), { fill: C.muted });
    kit.list(R, { cols: { p: 2, l: 2 }, name: { font: 'dm-sans', weight: 700, size: 17.5, fill: C.fg }, desc: { font: 'dm-sans', size: 13.4, fill: C.muted }, sec: { font: 'syne', weight: 700, size: 31, fill: C.accent }, dish: 9, head: { style: 'over', color: C.fg, t: 3 } });
  },
});

// ------------------------------------------------------------------ 4. bakery: a paper doily on butter yellow, with loaves
const loaf = (kit, B, x, y, w, fill, cut, rot) => { const h = w * .46; const e = [kit.path('M4 72C-4 34 18 4 50 4S104 34 96 72C92 100 8 100 4 72Z', x, y, w, h, fill, { name: 'Loaf', bleed: false })]; [.24, .42, .60].forEach(k => e.push(kit.path('M0 100C14 46 46 10 100 0C86 52 58 88 0 100Z', x + w * k, y + h * .16, w * .17, h * .44, cut, { name: 'Loaf score', bleed: false }))); if (rot) B.rotateAbout(e, x + w / 2, y + h / 2, rot); };
T({
  id: 'flour-and-fold', name: 'Flour and Fold Bakery', cat: 'cafe', tags: ['bakery', 'bread', 'pastry', 'yellow', 'friendly'], page: 'letter',
  colors: { bg: '#F6CB4B', fg: '#3A1F0B', accent: '#A33A0C', muted: '#5E4027', soft: '#FFFFFF' },
  fonts: { head: { font: 'fraunces', weight: 900, ls: -15, lh: .95 }, body: { font: 'figtree', weight: 400, lh: 1.3 } },
  menu: m('Flour & Fold', 'Baked here every morning', '3 Tannery Yard. Doors open at 7. We close when the shelves are empty.', [
    ['Bread', '', 'Country sourdough|Slow proved for 24 hours|8.50|VG', 'Seeded rye|Sunflower, flax, pumpkin seed|9.00|VG', 'Olive and rosemary loaf||9.50|VG', 'Baguette||3.75|VG', 'Milk bread|Soft, sliced|7.50|V'],
    ['Pastry', '', 'Butter croissant||3.75|V', 'Almond croissant||4.75|V N', 'Cinnamon knot|Brown sugar, cardamom|4.50|V', 'Cheese and leek twist||5.25|V', 'Seasonal fruit danish|Ask what is in today|5.00|V'],
    ['Cakes', 'By the slice. Whole cakes with two days notice.', 'Carrot cake|Cream cheese frosting|6.00|V N', 'Lemon drizzle||5.00|V', 'Flourless chocolate||6.50|V GF N'],
    ['Sandwiches', '', 'Roast turkey|Cranberry, greens, mayonnaise|11.00', 'Tomato and mozzarella|Basil, olive oil|10.00|V', 'Egg salad|Chives, mustard cress|9.00|V']]),
  draw(kit, B, C) {
    B.setBg(C.bg); const z = kit.zones({ h: .24, w: .3 }), h = z.head, lw = z.side ? h.w * .62 : Math.min(B.W * .3, h.h * .95);
    const box = z.side ? { x: B.m * .9, y: B.m, w: h.w - B.m * 1.3, h: B.H * .5 } : { x: B.x0, y: B.m * .6, w: B.cw - lw * 1.12, h: h.h - B.m * .75 };
    kit.title(box, { size: 98, fill: C.fg, tagFill: C.fg, tagSize: 20, valign: z.side ? 'top' : 'middle' });
    const lx = z.side ? B.m * .8 : B.x1 - lw, ly = z.side ? B.H * .62 : B.m * .55 + (h.h - B.m * .75) * .12;
    loaf(kit, B, lx + lw * .1, ly, lw * .86, '#B4571B', '#F3C98B', -14); loaf(kit, B, lx - lw * .02, ly + lw * .36, lw, '#8F3D10', '#EBB673', 6);
    const g = B.m * .42, P = z.side ? { x: z.body.x, y: g, w: z.body.w - g, h: B.H - g * 2 } : { x: g, y: z.body.y, w: B.W - g * 2, h: B.H - z.body.y - g };
    kit.path(scallops(P.w, P.h, Math.max(9, B.u(13) * (B.screen ? 1.2 : 1))), P.x, P.y, P.w, P.h, '#FFFFFF', { name: 'Paper', bleed: false });
    const R = kit.foot(inset(P, B.m * .75, B.m * .7, B.m * .62), { fill: C.muted, align: 'center' });
    kit.list(R, { cols: { p: 2, l: 3 }, name: { font: 'figtree', weight: 700, size: 17, fill: C.fg }, desc: { font: 'figtree', size: 13, fill: C.muted }, price: { font: 'figtree', weight: 700, size: 17, fill: C.accent }, sec: { font: 'fraunces', weight: 900, size: 34, fill: C.accent }, dish: 11 });
  },
});

// ------------------------------------------------------------------ 5. pizzeria: half a pizza hangs from the top edge
T({
  id: 'forno-vesta', name: 'Forno Vesta', cat: 'restaurant', tags: ['pizza', 'pizzeria', 'italian', 'red', 'family'], page: 'letter',
  colors: { bg: '#A81E16', fg: '#FFFFFF', accent: '#FFD166', muted: '#FFE3DA', soft: '#8E1811' },
  fonts: { head: { font: 'alfa-slab-one', weight: 400, ls: 10, lh: 1 }, body: { font: 'work-sans', weight: 400, lh: 1.3 } },
  menu: m('Forno Vesta', 'Pizza from a wood oven, 90 seconds at a time', '55 Canal Road. Kitchen open noon to 10 pm, every day.', [
    ['Red pizza', 'Tomato, mozzarella and olive oil to start.', 'Margherita|Basil, sea salt|13|V', 'Marinara|Garlic, oregano, no cheese|11|VG', 'Pepperoni|Hot honey|16|S', 'Four seasons|Ham, mushroom, artichoke, olive|17', 'Garden|Zucchini, peppers, red onion|15|V'],
    ['White pizza', '', 'Potato and rosemary|Smoked cheese|15|V', 'Mushroom|Garlic cream, parsley|16|V', 'Sausage and greens|Chili, fennel seed|17|S'],
    ['Small plates', '', 'Garlic bread||6|V', 'Fried calamari|Lemon mayonnaise|12', 'Arugula salad|Shaved parmesan, lemon|9|GF', 'Meatballs|Tomato sauce, bread|11'],
    ['Drinks', '', 'House red or white|Glass or carafe|8 / 28', 'Draft lager||6', 'Lemon soda||4'],
    ['Sweet', '', 'Tiramisu||8|V', 'Chocolate calzone|Hazelnut, powdered sugar|10|V N']]),
  draw(kit, B, C) {
    B.setBg(C.bg); const z = kit.zones({ h: .3, w: .3 }), h = z.head, r = z.side ? B.H * .42 : Math.min(B.W * .4, h.h * .62), cx = z.side ? h.w * .12 : B.W / 2, cy = z.side ? B.H * .3 : -r * .08;
    kit.dot(cx, cy, r, '#C97A32', { name: 'Pizza crust', shadow: { x: 0, y: r * .05, blur: r * .1, color: '#4A080466' } }); kit.dot(cx, cy, r * .94, '#E8A24C', { name: 'Pizza crust light' }); kit.dot(cx, cy, r * .84, '#D5371F', { name: 'Tomato sauce' }); kit.dot(cx, cy, r * .8, '#F8D987', { name: 'Cheese' });
    const top = [[.52, .5], [.18, .62], [-.36, .52], [-.62, .16], [.66, .12], [-.12, .3], [.34, .18], [.3, -.3], [-.3, -.2]], sideT = [[.5, -.3], [.62, .16], [.36, .52], [.16, -.6], [.24, .06], [-.02, .62], [.3, -.02], [.05, -.3], [.02, .24]];
    (z.side ? sideT : top).forEach(([x, y], i) => { const px = cx + r * x, py = cy + r * y; if (i < 6) { kit.dot(px, py, r * .115, '#A81E16', { name: 'Pepperoni' }); kit.dot(px - r * .02, py - r * .02, r * .085, '#C93A28', { name: 'Pepperoni light' }); } else B.solid('leaf', px - r * .09, py - r * .09, r * .18, r * .18, '#2F6B2E', { rot: i * 47, name: 'Basil' }); });
    [20, 80, 140].forEach(a => B.rect(cx - r, cy - r * .008, r * 2, r * .016, '#A81E16', { rot: a, bleed: false, name: 'Slice line' }));
    const ty = cy + r + B.m * .28, box = z.side ? { x: B.m, y: ty + B.m * .2, w: h.w - B.m, h: B.H - ty - B.m * 1.2 } : { x: B.x0, y: ty, w: B.cw, h: h.h - ty };
    kit.title(box, { size: 74, fill: C.fg, align: z.side ? 'left' : 'center', tagFill: C.accent, tagSize: 19, tagGap: 8, valign: z.side ? 'top' : 'middle' });
    const R = kit.foot(inset(z.body, B.m, z.side ? B.m : B.m * .45, B.m * .7), { fill: C.muted, align: z.side ? 'left' : 'center', rule: '#D9685A' });
    kit.list(R, { cols: { p: 2, l: 3 }, name: { font: 'work-sans', weight: 700, size: 17.5, fill: C.fg }, desc: { font: 'work-sans', size: 13.2, fill: C.muted }, price: { font: 'work-sans', weight: 700, size: 17.5, fill: C.accent }, sec: { font: 'alfa-slab-one', weight: 400, size: 27, fill: C.accent }, dish: 11 });
  },
});

// ------------------------------------------------------------------ 6. burger: the page is the burger, the menu is the filling
T({
  id: 'stack-house', name: 'Stack House Burgers', cat: 'quick', tags: ['burger', 'grill', 'diner', 'fun', 'bold'], page: 'letter',
  colors: { bg: '#FFFFFF', fg: '#2B1406', accent: '#B32A0E', muted: '#5B4333', soft: '#F3F3EE' },
  fonts: { head: { font: 'titan-one', weight: 400, ls: 0, lh: .98 }, body: { font: 'poppins', weight: 400, lh: 1.32 } },
  menu: m('Stack House', 'Burgers built to order', '61 Station Parade. Open 11 am to 11 pm.', [
    ['Beef', 'Two smashed patties on a potato bun.', 'The House|Cheddar, pickles, house sauce|12', 'Bacon Stack|Smoked bacon, onion jam|14', 'Green Chili|Roasted chili, pepper jack|13|S', 'Blue|Blue cheese, crisp shallots|14'],
    ['Not beef', '', 'Crispy chicken|Slaw, ranch|12', 'Hot chicken|Cayenne oil, pickles|13|S', 'Fish fillet|Tartar sauce, lettuce|13', 'Mushroom melt|Swiss, garlic mayonnaise|12|V', 'Black bean|Avocado, salsa|12|VG'],
    ['Sides', '', 'Skin on fries||5|VG', 'Loaded fries|Cheese, bacon, scallion|8', 'Onion rings||6|V', 'Slaw||4|V GF'],
    ['Shakes', '', 'Vanilla||6|V GF', 'Chocolate malt||7|V', 'Strawberry||6|V GF', 'Peanut butter||8|V GF N']]),
  draw(kit, B, C) {
    B.setBg(C.bg); const l = B.mode === 'l', hh = B.H * (l ? .22 : .2) * (.5 + .5 * kit.hs), bw = hh * .3;
    // from the bottom up, so each layer sits on the next
    kit.path(wavesBottom(B.narrow ? 6 : l ? 16 : 10, 40), 0, hh * .92, B.W, hh * .24, '#5FA23A', { name: 'Lettuce' });
    kit.path('M0 0H100V34L86 34L79 88L70 34H48L40 74L31 34H16L9 96L2 34H0Z', 0, hh * .9, B.W, hh * .24, '#FFC02E', { name: 'Cheese' });
    kit.path('M0 0H100V74C100 92 98 100 94 100H6C2 100 0 92 0 74Z', 0, 0, B.W, hh, '#E08E32', { name: 'Top bun' });
    const rnd = dice(77), n = l ? 26 : B.narrow ? 12 : 20; for (let i = 0; i < n; i++) { const sx = (i + .3 + rnd() * .5) / n * B.W, edge = i % 2; B.ellipse(sx, edge ? hh * (.07 + rnd() * .07) : hh * (.84 + rnd() * .06), hh * .075, hh * .04, '#FFE9C4', { rot: rnd() * 80 - 40, name: 'Sesame' }); }
    kit.title({ x: B.x0, y: hh * .17, w: B.cw, h: hh * .64 }, { size: 88, fill: C.fg, align: 'center', tagFill: C.fg, tagSize: 19, tagGap: 4, tagWeight: 600, maxLines: 1 });
    const bun = B.H * (l ? .06 : .045) * (.5 + .5 * kit.hs);
    B.rect(0, B.H - bun, B.W, bun, '#E08E32', { name: 'Bottom bun' }); kit.path('M0 0H100V60C98 100 96 100 92 100H8C4 100 2 100 0 60Z', 0, B.H - bun - bw * .72, B.W, bw * .8, '#5A2A14', { name: 'Patty', bleed: false });
    const y0 = hh * 1.16 + B.m * .32, R = kit.foot({ x: B.x0, y: y0, w: B.cw, h: B.H - bun - bw * .72 - B.m * .35 - y0 }, { fill: C.muted, align: 'center' });
    kit.list(R, { cols: { p: 2, l: 4 }, name: { font: 'poppins', weight: 700, size: 17, fill: C.fg }, desc: { font: 'poppins', size: 12.8, fill: C.muted }, price: { font: 'titan-one', weight: 400, size: 18, fill: C.accent }, sec: { font: 'titan-one', weight: 400, size: 30, fill: C.accent }, dish: 11 });
  },
});

// ------------------------------------------------------------------ 7. sushi: an indigo cloth down the side, a red sun
T({
  id: 'umi-counter', name: 'Umi Counter', cat: 'world', tags: ['sushi', 'japanese', 'indigo', 'minimal', 'counter'], page: 'letter',
  colors: { bg: '#FFFFFF', fg: '#1A2558', accent: '#D3262F', muted: '#4A5379', soft: '#E9ECF7' },
  fonts: { head: { font: 'outfit', weight: 300, ls: 20, lh: 1 }, body: { font: 'work-sans', weight: 400, lh: 1.32 } },
  menu: m('Umi Counter', 'Twelve seats. Fish cut to order.', '7 Lantern Court. Seatings at 6 and 8.15 pm.', [
    ['Nigiri', 'Two pieces.', 'Tuna||9|DF', 'Salmon||8|DF', 'Yellowtail|Ginger, scallion|9|DF', 'Scallop|Yuzu salt|10|DF', 'Sweet omelet||6|V DF', 'Grilled eel|Sweet soy|10|DF'],
    ['Rolls', 'Six pieces.', 'Spicy tuna|Sesame, chili oil|12|S DF', 'Salmon and avocado||11|DF', 'Shrimp tempura|Cucumber, tobiko|13', 'Pickled plum and shiso||8|VG', 'Crab and cucumber||14|DF'],
    ['Small plates', '', 'Miso soup|Tofu, seaweed|5|DF', 'Edamame|Sea salt|6|VG GF', 'Chilled spinach|Sesame dressing|7|VG', 'Fried chicken|Lemon, pepper|10|DF', 'Grilled eggplant|Sweet miso|9|VG'],
    ['To drink', '', 'Green tea|Hot or cold|4|VG', 'Junmai sake|Glass or carafe|9 / 32|VG', 'Yuzu soda||5|VG', 'Lager||7']]),
  draw(kit, B, C) {
    B.setBg(C.bg); const pats = { colors: { bg: C.fg, fg: '#52609F', accent: '#52609F' }, name: 'Cloth pattern' };
    let body;
    if (B.narrow) { const h = B.H * .15 * (.4 + .6 * kit.hs); B.rect(0, 0, B.W, h, C.fg, { name: 'Cloth' }); B.pattern('scallop', 0, 0, B.W, h, { ...pats, opacity: .7, k: 1.4 }); const r = h * .42; kit.dot(B.W - r * 1.4, h, r, C.accent, { name: 'Sun' }); body = { x: B.x0, y: h + B.m * .5, w: B.cw, h: B.H - h - B.m * 1.2 }; }
    else {
      const w = B.W * (B.mode === 'l' ? .17 : B.W < 700 ? .13 : .2); B.rect(0, 0, w, B.H, C.fg, { name: 'Cloth' }); B.pattern('scallop', 0, 0, w, B.H, { ...pats, opacity: .7, k: 1.6 });
      const r = Math.min(w * .42, B.H * .085 * (.5 + .5 * kit.hs)); kit.dot(w, B.m * .8 + r, r, C.accent, { name: 'Sun' }); body = { x: w + B.m * .9, y: B.m * .9, w: B.W - w - B.m * 1.9, h: B.H - B.m * 1.6 };
    }
    const th = (B.mode === 'l' ? B.H * .16 : B.H * .13) * (.5 + .5 * kit.hs), ind = B.narrow ? 0 : Math.max(0, B.m * .3 + B.H * .07 * (.5 + .5 * kit.hs) - B.m * .5);
    kit.title({ x: body.x + ind, y: body.y, w: (B.narrow ? body.w * .72 : body.w - ind), h: th }, { size: 80, fill: C.fg, tagFill: C.accent, tagSize: 18, tagGap: 8, valign: 'top', maxLines: B.narrow ? 2 : 1 });
    const R = kit.foot(cut(body, th + B.m * .4), { fill: C.muted });
    kit.list(R, { cols: { p: 2, l: 3 }, name: { font: 'work-sans', weight: 600, size: 16.5, fill: C.fg }, desc: { font: 'work-sans', size: 12.8, fill: C.muted }, sec: { font: 'outfit', weight: 400, size: 31, fill: C.accent }, dish: 9, head: { style: 'rule', color: C.fg, t: 1.2 } });
  },
});

// ------------------------------------------------------------------ 8. Indian: a cusped arch under a marigold garland
T({
  id: 'saffron-court', name: 'Saffron Court', cat: 'world', tags: ['indian', 'curry', 'arch', 'marigold', 'teal'], page: 'letter',
  colors: { bg: '#0B4A4D', fg: '#12383A', accent: '#A8321A', muted: '#3F5657', soft: '#FFFFFF' },
  fonts: { head: { font: 'marcellus', weight: 400, ls: 10, lh: 1 }, body: { font: 'dm-sans', weight: 400, lh: 1.3 } },
  menu: m('Saffron Court', 'Home cooking from five regions', '112 Garden Row. Lunch and dinner, closed Tuesdays.', [
    ['Small plates', '', 'Onion bhaji|Mint and tamarind chutney|7|VG GF', 'Samosa|Potato, peas, cumin|6|VG', 'Paneer tikka|Charred peppers|11|V GF', 'Chili garlic shrimp||13|GF S'],
    ['Curries', 'Served with rice. Choose mild, medium or hot.', 'Butter chicken|Tomato, cream, fenugreek|17|GF N', 'Lamb rogan josh|Kashmiri chili, fennel|19|GF', 'Goan fish curry|Coconut, tamarind|19|GF DF S', 'Chickpea masala|Ginger, dried mango|14|VG GF', 'Palak paneer|Spinach, garlic|15|V GF', 'Black lentils|Slow cooked overnight, butter|13|V GF'],
    ['From the clay oven', '', 'Tandoori chicken|Half, on the bone|16|GF', 'Lamb kebab|Green chili, cilantro|15|GF S', 'Naan|Plain, garlic or cheese|4|V'],
    ['Sweet and cold', '', 'Gulab jamun|Rose syrup|7|V', 'Mango kulfi||6|V GF N', 'Mango lassi||5|V GF', 'Masala chai||4|V GF']]),
  draw(kit, B, C) {
    B.setBg(C.bg); B.pattern('lattice', 0, 0, B.W, B.H, { colors: { bg: C.bg, fg: '#17686B', accent: '#17686B' }, opacity: .55, k: 1.2 });
    const g = B.m * .6, top = B.m * 1.05, P = { x: g, y: top, w: B.W - g * 2, h: B.H - top - g }, ah = Math.min(B.H * .13, P.w * .17) * (.55 + .45 * kit.hs);
    kit.path('M0 100C0 78 5 70 10 68C10 50 18 44 25 45C27 28 37 22 42 24C46 18 49 8 50 0C51 8 54 18 58 24C63 22 73 28 75 45C82 44 90 50 90 68C95 70 100 78 100 100Z', P.x, P.y, P.w, ah + 1, '#FFFFFF', { name: 'Arch', bleed: false });
    B.rect(P.x, P.y + ah, P.w, P.h - ah, '#FFFFFF', { name: 'Arch panel', bleed: false });
    // garland: two swags of flower heads across the top
    const n = B.narrow ? 13 : B.mode === 'l' ? 39 : 25, fr = B.W / n * .58; for (let i = 0; i < n; i++) { const t = i / (n - 1), sw = B.narrow ? 1 : 2, y = fr * .5 + Math.abs(Math.sin(t * Math.PI * sw)) * ah * .52; B.solid('petals-8', B.W * t - fr, y - fr, fr * 2, fr * 2, i % 3 === 1 ? '#FFC72C' : '#F58A1F', { rot: i * 23, name: 'Marigold' }); }
    const th = (B.mode === 'l' ? B.H * .15 : B.H * .1) * (.5 + .5 * kit.hs), ty = P.y + ah * .72;
    kit.title({ x: P.x + P.w * .08, y: ty, w: P.w * .84, h: th }, { size: 74, fill: C.accent, align: 'center', tagFill: C.muted, tagSize: 18, tagGap: 5, maxLines: 1 });
    const R = kit.foot({ x: P.x + B.m * .65, y: ty + th + B.m * .3, w: P.w - B.m * 1.3, h: P.y + P.h - B.m * .5 - ty - th - B.m * .3 }, { fill: C.muted, align: 'center', rule: '#F2B45C' });
    kit.list(R, { cols: { p: 2, l: 4 }, name: { font: 'dm-sans', weight: 700, size: 16.5, fill: C.fg }, desc: { font: 'dm-sans', size: 13, fill: C.muted }, price: { font: 'dm-sans', weight: 700, size: 16.5, fill: C.accent }, sec: { font: 'marcellus', weight: 400, size: 28, fill: C.accent }, dish: 10, gap: 26, head: { mark: 'petals-8', markFill: '#F58A1F', markSize: .62 } });
  },
});

// ------------------------------------------------------------------ 9. Mexican: cut paper flags on a string
T({
  id: 'casa-maravilla', name: 'Casa Maravilla', cat: 'world', tags: ['mexican', 'tacos', 'papel picado', 'colorful', 'fiesta'], page: 'letter',
  colors: { bg: '#FFFFFF', fg: '#2B1650', accent: '#C4125C', muted: '#4F4168', soft: '#FFF1F6' },
  fonts: { head: { font: 'lilita-one', weight: 400, ls: 5, lh: .96 }, body: { font: 'figtree', weight: 400, lh: 1.3 } },
  menu: m('Casa Maravilla', 'Tacos, tostadas and cold drinks', '29 Palma Street. Open noon until late.', [
    ['Tacos', 'Two to a plate, on corn tortillas.', 'Pork al pastor|Pineapple, onion, cilantro|9|GF DF', 'Grilled steak|Charred scallion, salsa verde|11|GF DF', 'Battered fish|Cabbage, lime cream|10', 'Chicken tinga|Chipotle, avocado|9|GF S', 'Roast squash|Pumpkin seed salsa|8|VG GF'],
    ['To share', '', 'Guacamole|Made to order, warm chips|10|VG GF', 'Street corn|Lime, chili, crumbled cheese|7|V GF', 'Nachos|Black beans, pickled jalapeño|12|V S', 'Shrimp ceviche|Tomato, orange, cucumber|14|GF DF'],
    ['Big plates', '', 'Enchiladas|Red or green, chicken or cheese|16|GF', 'Slow cooked beef|Beans, rice, tortillas|19|GF DF', 'Chile relleno|Tomato broth, cream|15|V'],
    ['Drinks', '', 'Hibiscus water||4|VG', 'Horchata||4|VG', 'Classic margarita||11', 'Michelada||8|S'],
    ['Dessert', '', 'Churros|Chocolate sauce|7|V', 'Tres leches cake||8|V']]),
  draw(kit, B, C) {
    B.setBg(C.bg); const cols = ['#E5176E', '#F47A1F', '#0A8F8C', '#6B2FA0', '#F5B81C'], n = B.narrow ? 4 : B.mode === 'l' ? 11 : 7, gp = B.W / n * .06, fw = (B.W - gp * (n - 1)) / n, fh = Math.min(fw * 1.12, B.H * .16) * (.55 + .45 * kit.hs), y = B.m * .28;
    for (let i = 0; i < n; i++) {
      const x = i * (fw + gp), c = cols[i % 5], k = fw / 100, q = fh / 112, P = (a, b, w, h, kind) => B.rect(x + a * k, y + b * q, w * k, h * q, '#FFFFFF', { kind, sides: 4, bleed: false, name: 'Paper cut' });
      kit.path(i % 2 ? 'M0 0H100V84L90 100L80 84L70 100L60 84L50 100L40 84L30 100L20 84L10 100L0 84Z' : 'M0 0H100V84A10 14 0 0 1 80 84A10 14 0 0 1 60 84A10 14 0 0 1 40 84A10 14 0 0 1 20 84A10 14 0 0 1 0 84Z', x, y, fw, fh, c, { name: 'Paper flag', bleed: false });
      if (i % 2) { P(38, 30, 24, 34, 'polygon'); P(14, 36, 14, 20, 'polygon'); P(72, 36, 14, 20, 'polygon'); P(26, 14, 9, 11, 'ellipse'); P(46, 12, 9, 11, 'ellipse'); P(65, 14, 9, 11, 'ellipse'); P(28, 68, 9, 11, 'ellipse'); P(63, 68, 9, 11, 'ellipse'); }
      else { P(36, 28, 28, 32, 'heart'); P(12, 18, 12, 14, 'ellipse'); P(76, 18, 12, 14, 'ellipse'); P(14, 52, 12, 18, 'polygon'); P(74, 52, 12, 18, 'polygon'); P(46, 68, 9, 11, 'ellipse'); P(46, 11, 9, 11, 'ellipse'); }
    }
    B.hline(0, y, B.W, C.fg, B.u(2.5), { name: 'String' });
    const side = B.mode === 'l', th = (side ? B.H * .17 : B.H * .125) * (.5 + .5 * kit.hs), ty = y + fh + B.m * .25;
    kit.title({ x: B.x0, y: ty, w: B.cw, h: th }, { size: 90, fill: C.accent, align: 'center', tagFill: C.fg, tagSize: 20, tagGap: 5, maxLines: 1, tagWeight: 600 });
    const R = kit.foot({ x: B.x0, y: ty + th + B.m * .35, w: B.cw, h: B.H - B.m * .7 - ty - th - B.m * .35 }, { fill: C.muted, align: 'center' });
    kit.list(R, { cols: { p: 2, l: 5 }, name: { font: 'figtree', weight: 700, size: 17, fill: C.fg }, desc: { font: 'figtree', size: 13.2, fill: C.muted }, price: { font: 'lilita-one', weight: 400, size: 18.5, fill: C.accent }, sec: { font: 'lilita-one', weight: 400, size: 30, fill: '#0A6F6D' }, dish: 11 });
  },
});

// ------------------------------------------------------------------ 10. cocktails: the moon in a coupe glass, at dusk
T({
  id: 'blue-hour', name: 'The Blue Hour', cat: 'bar', tags: ['cocktail', 'bar', 'night', 'drinks', 'lounge'], page: 'letter',
  colors: { bg: '#1B2260', fg: '#F6F1FF', accent: '#FFB98A', muted: '#CDC9EC', soft: '#2B3178' },
  fonts: { head: { font: 'forum', weight: 400, ls: 10, lh: .98 }, body: { font: 'jost', weight: 400, lh: 1.3 } },
  menu: m('The Blue Hour', 'Cocktails from five until late', 'Down the stairs at 40 Custom House Lane. Last orders at midnight.', [
    ['House cocktails', '', 'Harbor Light|Gin, elderflower, lemon, soda|14|VG', 'Quiet Storm|Dark rum, ginger, lime|13|VG', 'Velvet Rope|Bourbon, cherry, chocolate bitters|15|VG', 'Night Swim|Mezcal, grapefruit, chili salt|15|VG S', 'Paper Moon|Vodka, pear, sparkling wine|14|VG'],
    ['Classics', '', 'Negroni|Gin, bitter orange, vermouth|13', 'Old Fashioned|Rye, sugar, bitters|14', 'Daiquiri|White rum, lime, sugar|12', 'Dry Martini|Olive or lemon twist|14', 'Espresso Martini|Vodka, cold brew|14'],
    ['No alcohol', '', 'Garden Spritz|Cucumber, basil, tonic|9|VG', 'Smoked Tea Sour|Lapsang, lemon, egg white|9|V', 'Ginger and Lime||7|VG'],
    ['Snacks', '', 'Marinated olives||6|VG GF', 'Spiced almonds||6|VG GF N', 'Ham and manchego croquettes||10', 'Cheese board|Three cheeses, honey|18|V N']]),
  draw(kit, B, C) {
    B.setBg({ type: 'linear', angle: 180, stops: [[0, '#141A4F'], [.55, '#262A70'], [1, '#43306F']] });
    const z = kit.zones({ h: .33, w: .33, nh: .24 }), h = z.head, gw = z.side ? h.w * .66 : Math.min(B.W * .36, h.h * .95 - B.m * .6), gx = z.side ? h.w / 2 - gw / 2 + B.m * .2 : B.x1 - gw, gy = z.side ? B.H * .44 : B.m * .55, gh = gw * 1.02, sw = Math.max(1.4, gw * .011);
    kit.dot(gx + gw * .5, gy + gh * .19, gw * .2, C.accent, { name: 'Moon' });
    kit.path('M0 0H100C98 62 74 98 50 100C26 98 2 62 0 0Z', gx, gy + gh * .16, gw, gh * .32, { type: 'linear', angle: 180, stops: [[0, '#6E7BD0'], [1, '#3E4796']] }, { name: 'Drink', bleed: false });
    B.rect(gx, gy + gh * .06, gw, gh * .42, null, { kind: 'path', d: 'M0 0C0 64 24 98 50 100C76 98 100 64 100 0', stroke: { color: C.fg, w: sw, cap: 'round', join: 'round' }, bleed: false, name: 'Glass bowl' });
    B.rect(gx + gw / 2 - sw / 2, gy + gh * .48, sw, gh * .46, C.fg, { bleed: false, name: 'Glass stem' });
    B.ellipse(gx + gw * .24, gy + gh * .92, gw * .52, gh * .06, null, { stroke: { color: C.fg, w: sw }, name: 'Glass foot' });
    const box = z.side ? { x: B.m, y: B.m, w: h.w - B.m, h: B.H * .36 } : { x: B.x0, y: B.m * .8, w: B.cw - gw - B.m * .4, h: h.h - B.m * 1.1 };
    kit.title(box, { size: 100, fill: C.fg, tagFill: C.accent, tagSize: 20, tagGap: 14, maxLines: 3, valign: z.side ? 'top' : 'middle' });
    const R = kit.foot(inset(z.body, B.m, z.side ? B.m : B.m * .3, B.m * .75), { fill: C.muted, rule: '#6D72B4' });
    kit.list(R, { cols: { p: 2, l: 2 }, name: { font: 'jost', weight: 500, size: 18.5, fill: C.fg }, desc: { font: 'jost', size: 14, fill: C.muted }, price: { font: 'jost', weight: 500, size: 18.5, fill: C.accent }, sec: { font: 'forum', weight: 400, size: 32, fill: C.accent }, dish: 11 });
  },
});

// ------------------------------------------------------------------ 11. wine list: rings left by the glass
T({
  id: 'cellar-and-vine', name: 'Cellar and Vine', cat: 'bar', tags: ['wine list', 'wine bar', 'burgundy', 'glass and bottle', 'white'], page: 'letter',
  colors: { bg: '#FFFFFF', fg: '#3A0A1C', accent: '#8A1538', muted: '#64414D', soft: '#F8EEF1' },
  fonts: { head: { font: 'prata', weight: 400, ls: -5, lh: 1.02 }, body: { font: 'lora', weight: 400, lh: 1.32 } },
  menu: m('Cellar & Vine', 'Prices are for a glass and a bottle', '16 Quarry Hill. Open Wednesday to Sunday from 4 pm.', [
    ['Sparkling', '', 'Brut, traditional method|Green apple, toast, fine bubbles|11 / 52', 'Rosé pétillant|Wild strawberry, dry finish|10 / 46'],
    ['White', '', 'Riesling, dry|Lime, slate, bright acidity|10 / 44', 'Chenin blanc|Quince, honey, wet stone|11 / 48', 'Chardonnay, light oak|Lemon curd, hazelnut|13 / 58', 'Sauvignon blanc|Gooseberry, cut grass|9 / 40'],
    ['Red', '', 'Pinot noir|Cherry, forest floor|13 / 58', 'Gamay, served cool|Raspberry, violet|11 / 48', 'Syrah|Black pepper, plum, smoke|12 / 54', 'Cabernet blend|Cassis, cedar, firm tannin|14 / 64', 'Tempranillo, aged two years|Leather, dried fig|12 / 52'],
    ['With it', '', 'Bread and cultured butter||6|V', 'Three cheeses|Honey, walnuts|19|V N', 'Cured ham|Sliced to order|16|GF DF']]),
  draw(kit, B, C) {
    B.setBg(C.bg); const wide = B.mode === 'l', s = Math.min(B.W, B.H);
    const ring = (cx, cy, r, a, i) => { B.ring(cx - r, cy - r, r * 2, r * 2, alpha(C.accent, a), r * .055, { name: 'Wine ring' }); B.ring(cx - r * .955, cy - r * .955, r * 1.91, r * 1.91, alpha(C.accent, a * .5), r * .018, { name: 'Wine ring edge' }); if (i) kit.dot(cx + r * .8, cy + r * .78, r * .045, alpha(C.accent, a), { name: 'Wine drop' }); };
    const x = wide ? B.W * .33 : B.x0;
    if (wide) { ring(B.W * .1, B.H * .78, s * .26, .8, 1); ring(B.W * .19, B.H * .95, s * .19, .45, 0); }
    const th = B.H * .17 * kit.hs, rs = Math.min(1, (B.m * 1.35 + th) / (B.H * .13 + s * .165)); if (!wide) { ring(B.W * .86, B.H * .045 * rs, s * .2 * rs, .8, 1); ring(B.W * .985, B.H * .13 * rs, s * .15 * rs, .45, 0); }
    const box = wide ? { x: B.x0, y: B.m, w: B.W * .27, h: B.H * .46 } : { x: B.x0, y: B.m * .9, w: B.W * .86 - s * .215 * rs - B.x0, h: th };
    kit.title(box, { size: 88, fill: C.accent, tagFill: C.muted, tagSize: 19, tagGap: 10, tagItalic: true, valign: 'top' });
    const y = wide ? B.m : B.m * .9 + th + B.m * .5, R = kit.foot({ x, y, w: B.x1 - x, h: B.H - B.m * .75 - y }, { fill: C.muted });
    kit.list(R, { mode: 'right', cols: { p: 2, l: 2 },  name: { font: 'lora', weight: 600, size: 18, fill: C.fg }, desc: { font: 'lora', size: 14, italic: true, fill: C.muted }, price: { font: 'lora', weight: 600, size: 18, fill: C.accent }, sec: { font: 'prata', weight: 400, size: 29, fill: C.accent }, dish: 12, head: { style: 'rule', color: C.accent, t: 1.4 } });
  },
});

// ------------------------------------------------------------------ 12. brunch: fried eggs on pink
T({
  id: 'sunday-table', name: 'Sunday Table', cat: 'cafe', tags: ['brunch', 'breakfast', 'eggs', 'pink', 'weekend'], page: 'letter',
  colors: { bg: '#FFB9C8', fg: '#4C0D22', accent: '#9A1233', muted: '#5F2437', soft: '#FFFFFF' },
  fonts: { head: { font: 'abril-fatface', weight: 400, ls: 0, lh: .94 }, body: { font: 'dm-sans', weight: 400, lh: 1.3 } },
  menu: m('Sunday Table', 'Brunch, Saturday and Sunday, 9 to 3', '88 Larch Avenue. No bookings, just come early.', [
    ['Eggs', 'With toast and roasted potatoes.', 'Two eggs your way||9|V', 'Eggs Benedict|Ham, hollandaise, muffin|14', 'Smoked salmon Benedict|Dill, capers|16', 'Shakshuka|Peppers, tomato, feta|13|V GF', 'Green omelet|Herbs, goat cheese|12|V GF'],
    ['Sweet', '', 'Buttermilk pancakes|Maple syrup, butter|11|V', 'French toast|Roasted plums, custard|12|V', 'Granola bowl|Yogurt, honey, berries|9|V N'],
    ['Plates', '', 'Full breakfast|Eggs, bacon, sausage, beans, toast|17', 'Avocado toast|Chili, lime, poached egg|12|V', 'Chicken and waffles|Hot syrup|16|S', 'Grain bowl|Roast squash, greens, tahini|13|VG'],
    ['Drinks', '', 'Coffee, free refills||4|VG', 'Fresh orange juice||5|VG', 'Mimosa||9', 'Bloody Mary|Pickles, celery salt|10|S']]),
  draw(kit, B, C) {
    B.setBg(C.bg); const z = kit.zones({ h: .27, w: .32 }), h = z.head;
    const egg = (cx, cy, r, rot, d) => { kit.path(d, cx - r, cy - r, r * 2, r * 2, '#FFFFFF', { rot, bleed: false, name: 'Egg white', shadow: { x: 0, y: r * .04, blur: r * .08, color: '#9A123340' } }); kit.dot(cx + r * .06, cy - r * .02, r * .36, '#FFB000', { name: 'Yolk' }); B.ellipse(cx - r * .14, cy - r * .22, r * .16, r * .1, '#FFE08A', { rot: -30, name: 'Yolk shine' }); };
    const E1 = 'M52 4C74 0 92 16 95 36C98 54 88 60 92 76C94 94 72 100 56 93C42 88 32 100 17 90C2 80 12 64 6 50C0 34 8 18 24 16C36 14 38 7 52 4Z', E2 = 'M46 5C62 -2 78 12 88 24C102 40 96 62 86 76C74 94 56 90 42 95C24 100 4 88 4 68C4 54 12 48 10 34C8 18 28 14 46 5Z';
    const r = z.side ? h.w * .4 : Math.min(h.h * .56, B.W * .3);
    if (z.side) { egg(h.w * .3, B.H - r * .82, r, 12, E1); egg(h.w * .82, B.H - r * 1.75, r * .52, -20, E2); } else { egg(B.W - r * .72, r * .86, r, 12, E1); egg(B.W - r * 1.95, r * .08, r * .42, -20, E2); }
    const box = z.side ? { x: B.m, y: B.m, w: h.w - B.m, h: B.H - r * 2.5 - B.m } : { x: B.x0, y: Math.max(B.m * .75, r * .45), w: B.W - r * 1.85 - B.x0, h: h.h - Math.max(B.m * .75, r * .45) - B.m * .25 };
    kit.title(box, { size: 104, fill: C.accent, tagFill: C.fg, tagSize: 20, tagGap: 12, valign: z.side ? 'top' : 'bottom' });
    const R = kit.foot(inset(z.body, B.m, z.side ? B.m : B.m * .45, B.m * .75), { fill: C.muted });
    kit.list(R, { cols: { p: 2, l: 2 }, name: { font: 'dm-sans', weight: 700, size: 17, fill: C.fg }, desc: { font: 'dm-sans', size: 13.2, fill: C.muted }, sec: { font: 'abril-fatface', weight: 400, size: 36, fill: C.accent }, dish: 11 });
  },
});

// ------------------------------------------------------------------ 13. kids: crayons on top, games at the bottom
T({
  id: 'little-fork-club', name: 'Little Fork Club', cat: 'special', tags: ['kids', 'children', 'family', 'coloring', 'games'], page: 'letter',
  colors: { bg: '#D6EFFB', fg: '#173A6B', accent: '#C2230F', muted: '#34527E', soft: '#FFFFFF' },
  fonts: { head: { font: 'fredoka', weight: 700, ls: 0, lh: .98 }, body: { font: 'baloo-2', weight: 500, lh: 1.25 } },
  menu: m('Little Fork Club', 'For people under twelve', 'Ask for crayons. Colored-in menus go up on our wall.', [
    ['Pick a main', 'Every main comes with a drink and a scoop of ice cream.', 'Mini burger|Cheese if you like it|8', 'Noodles in butter|Or tomato sauce|7|V', 'Fish sticks|Fries or peas|8', 'Small pizza|Cheese and tomato|8|V', 'Chicken skewers|Rice, cucumber sticks|8|GF'],
    ['On the side', '', 'Carrot sticks and dip||3|VG GF', 'Fries||3|VG', 'Buttered corn||3|V GF', 'Apple slices||2|VG GF'],
    ['Drinks', '', 'Milk||2|V GF', 'Apple juice||3|VG GF', 'Strawberry shake||4|V GF'],
    ['Dessert', '', 'Banana split|Three scoops, sprinkles|5|V GF', 'Warm cookie|With cold milk|4|V', 'Fruit salad||4|VG GF']]),
  draw(kit, B, C) {
    B.setBg(C.bg); const l = B.mode === 'l', cols = ['#E5352B', '#F78F1E', '#FFC928', '#35A853', '#1E88D2', '#7A3FB0'], n = B.narrow ? 8 : l ? 26 : 15, cw = B.W / n, ch = B.H * (l ? .13 : .1) * (.45 + .55 * kit.hs);
    for (let i = 0; i < n; i++) { const c = cols[i % 6], len = ch * (.74 + .26 * Math.abs(Math.sin(i * 1.7))), x = i * cw; B.rect(x + cw * .06, 0, cw * .88, len * .74, c, { name: 'Crayon', bleed: true }); B.rect(x + cw * .06, len * .5, cw * .88, len * .1, mix(c, '#000000', .28), { name: 'Crayon band', bleed: false }); kit.path('M0 0H100L64 82Q50 104 36 82Z', x + cw * .06, len * .74, cw * .88, len * .26, mix(c, '#ffffff', .18), { name: 'Crayon tip', bleed: false }); }
    const th = (l ? B.H * .19 : B.H * .12) * (.55 + .45 * kit.hs), ty = ch + B.m * .3; kit.title({ x: B.x0, y: ty, w: B.cw, h: th }, { size: 90, fill: C.accent, align: 'center', tagFill: C.fg, tagSize: 22, tagGap: 2, maxLines: 1 });
    let bottom = B.H - B.m * .6, right = B.x1; const y0 = ty + th + B.m * .3;
    // games: noughts and crosses, dots and boxes, an empty plate to draw on
    if (kit.hs > .6) {
      const games = B.narrow ? 2 : 3, gh = l ? Math.min(B.H * .19, (bottom - y0) / 3.4) : Math.min(B.H * .15, B.cw / games * .72), lab = Math.max(kit.min('foot'), gh * .115), lw = Math.max(1.6, gh * .018);
      const cell = i => l ? { x: B.x1 - gh * 1.25, y: y0 + i * (gh * 1.12), w: gh * 1.25, h: gh } : { x: B.x0 + i * (B.cw / games) + B.m * .1, y: bottom - gh, w: B.cw / games - B.m * .2, h: gh };
      [['Tic-tac-toe', 0], ['Connect the dots', 1], ['Draw your dinner', 2]].slice(0, games).forEach(([t, i]) => {
        const c = cell(i); B.rect(c.x, c.y, c.w, c.h, '#FFFFFF', { radius: gh * .1, bleed: false, name: 'Game card' }); B.txt(t, c.x, c.y + gh * .05, c.w, { size: lab, weight: 700, fill: C.fg, align: 'center', maxLines: 1, name: 'Game name' });
        const s = gh * .62, gx = c.x + c.w / 2 - s / 2, gy = c.y + gh * .28;
        if (i === 0) [1, 2].forEach(k => { B.rect(gx + s * k / 3 - lw / 2, gy, lw, s, C.fg, { radius: lw / 2, bleed: false, name: 'Game line' }); B.rect(gx, gy + s * k / 3 - lw / 2, s, lw, C.fg, { radius: lw / 2, bleed: false, name: 'Game line' }); });
        if (i === 1) for (let a = 0; a < 5; a++) for (let b = 0; b < 4; b++) kit.dot(gx + s * a / 4, gy + s * .06 + s * b * .27, lw * 1.2, C.fg, { name: 'Game dot' });
        if (i === 2) { B.ring(gx, gy, s, s, C.fg, lw, { name: 'Plate' }); B.ring(gx + s * .14, gy + s * .14, s * .72, s * .72, C.fg, lw * .6, { name: 'Plate rim' }); }
      });
      if (l) right = B.x1 - gh * 1.25 - B.m * .6; else bottom -= gh + B.m * .35;
    }
    const R = kit.foot({ x: B.x0, y: y0, w: right - B.x0, h: bottom - y0 }, { fill: C.muted, align: 'center' });
    kit.list(R, { cols: { p: 2, l: 3 }, minCol: 165, name: { font: 'fredoka', weight: 600, size: 19, fill: C.fg }, desc: { font: 'baloo-2', weight: 500, size: 14.5, lh: 1.2, fill: C.muted }, price: { font: 'fredoka', weight: 600, size: 19, fill: C.accent }, sec: { font: 'fredoka', weight: 700, size: 27, fill: '#FFFFFF' }, dish: 9, head: { style: 'pill', fill: C.fg, radius: 99 } });
  },
});

// ------------------------------------------------------------------ 14. dessert: icing runs down the page
T({
  id: 'sugar-hour', name: 'Sugar Hour', cat: 'special', tags: ['dessert', 'ice cream', 'cakes', 'mint', 'sweet'], page: 'letter',
  colors: { bg: '#D3F2E6', fg: '#4A0B2A', accent: '#A8124A', muted: '#5C2C45', soft: '#FFFFFF' },
  fonts: { head: { font: 'dm-serif-display', weight: 400, italic: true, ls: 0, lh: .98 }, body: { font: 'poppins', weight: 400, lh: 1.32 } },
  menu: m('Sugar Hour', 'Dessert and nothing else, until 11 pm', '5 Almond Passage. Open every evening from 6.', [
    ['Warm', '', 'Molten chocolate cake|Eight minutes to bake|10|V', 'Sticky date pudding|Toffee sauce, cold cream|9|V', 'Apple crumble|Oats, vanilla custard|9|V', 'Bread pudding|Raisins soaked in rum|9|V'],
    ['Cold', '', 'Lemon tart|Torched meringue|9|V', 'Baked cheesecake|Sour cherries|10|V', 'Pavlova|Passion fruit, cream|10|V GF', 'Chocolate mousse|Olive oil, sea salt|8|V GF'],
    ['Ice cream', 'One scoop 4, two scoops 7, three scoops 9.', 'Vanilla bean|||V GF', 'Pistachio|||V GF N', 'Salted caramel|||V GF', 'Raspberry sorbet|||VG GF', 'Dark chocolate sorbet|||VG GF'],
    ['To drink', '', 'Espresso||3|VG', 'Affogato|Espresso over vanilla|7|V GF', 'Dessert wine||9', 'Fresh mint tea||4|VG']]),
  draw(kit, B, C) {
    B.setBg(C.bg); const l = B.mode === 'l', n = B.narrow ? 4 : l ? 12 : 7, hh = B.H * (l ? .27 : .24) * (.45 + .55 * kit.hs), rnd = dice(41), w = 100 / n;
    let d = 'M0 0H100V62'; for (let i = n - 1; i >= 0; i--) { const deep = 78 + rnd() * 21, x1 = (i + 1) * w, x0 = i * w, m1 = x1 - w * .22, m0 = x0 + w * .22; d += `C${x1} 70 ${m1} 66 ${m1} ${deep - 10}C${m1} ${deep + 1} ${m0} ${deep + 1} ${m0} ${deep - 10}C${m0} 66 ${x0} 70 ${x0} 62`; }
    kit.path(d + 'Z', 0, 0, B.W, hh, C.accent, { name: 'Icing', shadow: { x: 0, y: hh * .02, blur: hh * .04, color: '#4A0B2A40' } });
    const sp = ['#FFD84D', '#7FE0C0', '#FFFFFF', '#FF9CC0'], ns = l ? 34 : B.narrow ? 16 : 26; for (let i = 0; i < ns; i++) { const x = (i + rnd()) / ns * B.W, edge = i % 2 ? hh * (.02 + rnd() * .1) : hh * (.56 + rnd() * .08), s = hh * .055; B.rect(x, edge, s, s * .3, sp[i % 4], { radius: s * .15, rot: rnd() * 180, bleed: false, name: 'Sprinkle' }); }
    kit.title({ x: B.x0, y: hh * .15, w: B.cw, h: hh * .4 }, { size: 96, fill: '#FFFFFF', align: 'center', tagFill: '#FFE4EE', tagSize: 19, tagGap: 14, maxLines: 1 });
    const y = hh + B.m * .3, R = kit.foot({ x: B.x0, y, w: B.cw, h: B.H - B.m * .7 - y }, { fill: C.muted, align: 'center' });
    kit.list(R, { cols: { p: 2, l: 4 }, name: { font: 'poppins', weight: 600, size: 16.5, fill: C.fg }, desc: { font: 'poppins', size: 12.8, fill: C.muted }, price: { font: 'poppins', weight: 600, size: 16.5, fill: C.accent }, sec: { font: 'dm-serif-display', weight: 400, italic: true, size: 36, fill: C.accent }, dish: 11 });
  },
});

// ------------------------------------------------------------------ 15. food truck: the truck itself, order numbers on tickets
T({
  id: 'rolling-skillet', name: 'Rolling Skillet', cat: 'quick', tags: ['food truck', 'street food', 'orange', 'checker', 'takeout'], page: 'letter',
  colors: { bg: '#FF8B1A', fg: '#201005', accent: '#8C1F00', muted: '#4A3426', soft: '#FFFFFF' },
  fonts: { head: { font: 'bungee', weight: 400, ls: 0, lh: .98 }, body: { font: 'space-grotesk', weight: 400, lh: 1.3 } },
  menu: m('Rolling Skillet', 'Hot food from a small truck', 'Find us at Pier 4 on Fridays and the Mill Yard on Saturdays.', [
    ['Skillets', 'Rice or crushed potatoes.', 'Lemon chicken|Garlic, oregano, yogurt|11|GF', 'Chili beef|Peppers, scallion, lime|12|GF DF S', 'Garlic shrimp|Paprika butter|13|GF', 'Smoky beans|Greens, pickled onion|9|VG GF'],
    ['In a bun', '', 'Pulled pork|Slaw, mustard sauce|10', 'Crispy fish|Pickles, tartar|11', 'Halloumi|Hot honey, mint|9|V'],
    ['Extras', '', 'Fries||4|VG', 'Grilled corn||4|V GF', 'Pickle pot||2|VG GF', 'Fried egg||2|V GF'],
    ['Cold drinks', '', 'Iced tea||3|VG', 'Lime soda||3|VG', 'Water||2']]),
  draw(kit, B, C) {
    B.setBg(C.bg); const z = kit.zones({ h: .29, w: .32, nh: .27 }), h = z.head, ck = Math.max(B.H, B.W) * (z.side ? .012 : .012), cw = B.W / Math.round(B.W / ck);
    const chk = y => { let d = ''; const n = Math.round(B.W / cw), w = 100 / n; for (let i = 0; i < n; i++) d += `M${i * w} ${i % 2 ? 50 : 0}h${w}v50h${-w}Z`; B.rect(0, y, B.W, cw * 2, '#FFFFFF', { name: 'Checker white' }); kit.path(d, 0, y, B.W, cw * 2, C.fg, { name: 'Checker black' }); };
    chk(0); chk(B.H - cw * 2);
    const tw = z.side ? h.w - B.m * 1.5 : B.narrow ? Math.min(B.cw * .72, (h.h - cw * 2) * .8) : Math.min(B.W * .42, (h.h - cw * 2) * 1.35), t = tw / 100, tx = z.side ? B.m : B.narrow ? B.W / 2 - tw / 2 : B.x1 - tw, tH = t * 62, tyy = z.side ? B.H - B.m * 1.3 - tH : B.narrow ? cw * 2.6 : cw * 2 + (h.h - cw * 2 - tH) * .55;
    const R0 = (x, y, w, hh, f, o = {}) => B.rect(tx + x * t, tyy + y * t, w * t, hh * t, f, { bleed: false, name: 'Truck', ...o, radius: (o.radius || 0) * t });
    R0(0, 6, 74, 44, '#FFFFFF', { radius: 4 }); kit.path('M0 0H52C66 0 74 8 80 28L100 52V100H0Z', tx + 70 * t, tyy + 16 * t, 30 * t, 34 * t, '#1C7C7D', { name: 'Truck cab', bleed: false }); kit.path('M0 0H48C60 0 70 24 78 100H0Z', tx + 75 * t, tyy + 20 * t, 17 * t, 13 * t, '#D8F1F2', { name: 'Truck window', bleed: false });
    R0(0, 40, 74, 10, '#1C7C7D'); R0(10, 16, 46, 18, C.fg); R0(14, 25, 9, 9, '#FFC02E'); R0(28, 22, 12, 12, '#E2492B', { radius: 2 }); R0(8, 34, 50, 2.6, '#8C1F00');
    kit.path(awning(7, 1, 2, 60), tx + 7 * t, tyy + 9 * t, 52 * t, 11 * t, '#FFFFFF', { name: 'Truck awning white', bleed: false }); kit.path(awning(7, 0, 2, 60), tx + 7 * t, tyy + 9 * t, 52 * t, 11 * t, '#E2492B', { name: 'Truck awning red', bleed: false }); R0(24, 0, 9, 7, '#8E8E8E', { name: 'Truck vent' });
    [17, 82].forEach(x => { kit.dot(tx + x * t, tyy + 51 * t, 9 * t, C.fg, { name: 'Wheel' }); kit.dot(tx + x * t, tyy + 51 * t, 4 * t, '#F2F2F2', { name: 'Wheel hub' }); });
    const box = z.side ? { x: B.m, y: cw * 2 + B.m * .7, w: h.w - B.m * 1.2, h: tyy - cw * 2 - B.m } : B.narrow ? { x: B.x0, y: tyy + tH + B.m * .2, w: B.cw, h: h.h - tyy - tH - B.m * .2 } : { x: B.x0, y: cw * 2 + B.m * .35, w: tx - B.x0 - B.m * .35, h: h.h - cw * 2 - B.m * .5 };
    kit.title(box, { size: 74, fill: C.fg, tagFill: C.fg, tagSize: 20, tagWeight: 500, valign: z.side ? 'top' : 'middle', align: B.narrow ? 'center' : 'left' });
    const bot = B.H - cw * 2 - B.m * .4, by = z.side ? cw * 2 + B.m * .7 : z.body.y + B.m * .12, R = kit.foot({ x: z.side ? z.body.x : B.x0 * .8, y: by, w: z.side ? z.body.w - B.m * .8 : B.W - B.x0 * 1.6, h: bot - by }, { fill: C.fg, align: 'center' });
    kit.list(R, { cols: { p: 2, l: 2 }, gap: 16, gut: 18, panel: { fill: '#FFFFFF', radius: 14, pad: 18 }, name: { font: 'space-grotesk', weight: 700, size: 17.5, fill: C.fg }, desc: { font: 'space-grotesk', size: 13.2, fill: C.muted }, price: { font: 'space-grotesk', weight: 700, size: 16, fill: '#FFFFFF' }, pill: { fill: C.fg, radius: 6 }, sec: { font: 'bungee', weight: 400, size: 23, fill: C.accent }, dish: 11, spread: 1.6 });
  },
});

// ------------------------------------------------------------------ 16. spa price list: a green arch and branches
T({
  id: 'willow-room', name: 'Willow Room Spa', cat: 'price', tags: ['spa', 'salon', 'beauty', 'price list', 'treatments', 'green'], page: 'letter',
  colors: { bg: '#E6EDE4', fg: '#1D3A2C', accent: '#2C6246', muted: '#435A4D', soft: '#FFFFFF' },
  fonts: { head: { font: 'tenor-sans', weight: 400, ls: 10, lh: 1.02 }, body: { font: 'raleway', weight: 500, lh: 1.36 } },
  menu: m('Willow Room', 'Facials, massage and hands', '14 Fern Close. By appointment, Tuesday to Saturday.', [
    ['Facials', '', 'First visit facial|Skin review, cleanse, mask, 60 minutes|85', 'Deep cleanse|Steam and extraction, 45 minutes|70', 'Calming facial|For reactive skin, 60 minutes|90', 'Express glow|30 minutes|45'],
    ['Massage', '', 'Back, neck and shoulders|30 minutes|48', 'Full body|60 or 90 minutes|82 / 115', 'Hot stone|75 minutes|105', 'Prenatal|60 minutes, side lying|88'],
    ['Hands and feet', '', 'Classic manicure|File, shape, polish|32', 'Gel manicure|Includes removal|44', 'Pedicure|Soak, scrub, polish|48'],
    ['Brows and lashes', '', 'Brow shape||18', 'Brow shape and tint||28', 'Lash lift|Patch test needed 48 hours before|60']], { allergy: 'Tell us about skin allergies, medication or pregnancy before your treatment. Please give 24 hours notice if you need to cancel.' }),
  draw(kit, B, C) {
    B.setBg(C.bg); const z = kit.zones({ h: .31, w: .32, nh: .23 }), h = z.head, aw = z.side ? h.w * .74 : Math.min(B.W * .56, h.h * 1.35), ax = z.side ? h.w * .53 - aw / 2 : B.W / 2 - aw / 2, ay = z.side ? B.H * .16 : B.m * .55, ah = z.side ? B.H - ay : h.h - ay - B.m * .1;
    const br = (x, y, s, rot, flip) => B.solid('olive-branch', x, y, s, s, '#8FB39B', { rot, flipX: flip, name: 'Branch' }), bs = z.side ? aw * .5 : Math.min(aw * .5, B.W * .22);
    br(ax - bs * .72, ay + ah * (z.side ? .02 : .18), bs, -14, false); br(ax + aw - bs * .28, ay + ah * (z.side ? .02 : .18), bs, 14, true);
    kit.path(`M0 100V${Math.min(60, aw / 2 / ah * 100)}A50 ${Math.min(60, aw / 2 / ah * 100)} 0 0 1 100 ${Math.min(60, aw / 2 / ah * 100)}V100Z`, ax, ay, aw, ah, C.fg, { name: 'Arch' });
    const inn = aw * .045; B.rect(ax + inn, ay + inn, aw - inn * 2, ah - inn * (z.side ? 1 : 2), null, { kind: 'path', d: `M0 100V${Math.min(60, aw / 2 / ah * 100)}A50 ${Math.min(60, aw / 2 / ah * 100)} 0 0 1 100 ${Math.min(60, aw / 2 / ah * 100)}V100${z.side ? '' : 'Z'}`, stroke: { color: '#A9C7B2', w: Math.max(1, B.u(1.4)), cap: 'butt', join: 'miter' }, bleed: false, name: 'Arch line' });
    kit.title({ x: ax + aw * .14, y: ay + ah * (z.side ? .16 : .3), w: aw * .72, h: ah * (z.side ? .5 : .58) }, { size: 66, fill: '#FFFFFF', align: 'center', tagFill: '#CFE3D5', tagSize: 18, tagGap: 12 });
    const R = kit.foot(inset(z.body, B.m * 1.05, z.side ? B.m : B.m * .5, B.m * .75), { fill: C.muted, align: z.side ? 'left' : 'center' });
    kit.list(R, { mode: 'leader', dots: '#8AA595', cols: { p: 2, l: 2 }, gut: 44, name: { font: 'raleway', weight: 700, size: 16.5, fill: C.fg }, desc: { font: 'raleway', weight: 500, size: 13, fill: C.muted }, price: { font: 'raleway', weight: 700, size: 16.5, fill: C.accent }, sec: { font: 'tenor-sans', weight: 400, size: 28, fill: C.accent }, dish: 12 });
  },
});

// ------------------------------------------------------------------ 17. barber price list: the pole runs down the page
T({
  id: 'north-street-barbers', name: 'North Street Barbers', cat: 'price', tags: ['barber', 'price list', 'haircut', 'salon', 'stripes'], page: 'letter',
  colors: { bg: '#EDF1F6', fg: '#14213D', accent: '#B3202B', muted: '#44506B', soft: '#FFFFFF' },
  fonts: { head: { font: 'oswald', weight: 700, ls: 5, lh: 1.02, upper: true }, body: { font: 'work-sans', weight: 400, lh: 1.3 } },
  menu: m('North Street Barbers', 'Walk in, or book a chair', '31 North Street. Monday to Saturday, 9 to 6.', [
    ['Hair', '', 'Haircut|Wash, cut, style|32', 'Skin fade||35', 'Buzz cut|One length all over|20', 'Scissor cut|Longer hair, 45 minutes|42', 'Kids under 12||20'],
    ['Beard', '', 'Beard trim|Shape and line up|18', 'Hot towel shave|Straight razor, 30 minutes|34', 'Head shave|Hot towel, balm|34'],
    ['Together', '', 'Haircut and beard trim||46', 'Haircut and hot towel shave||60', 'Father and son||48'],
    ['Extras', '', 'Wash and style||15', 'Gray blending|20 minutes|25', 'Eyebrow tidy||8']], { allergy: 'Tell us about skin allergies before a shave or color. Cash and cards welcome.' }),
  draw(kit, B, C) {
    B.setBg(C.bg); const l = B.mode === 'l', pw = B.W * (B.narrow ? .1 : l ? .075 : .1), px = B.m * .75, py = B.m * .75, ph = B.H - py * 2, cap = pw * .42;
    // stripes cut to the pole: parallelograms between the two caps
    const y0 = py + cap * 1.6, len = ph - cap * 3.2, st = pw * .95, nS = Math.max(4, Math.round(len / st)), s = 100 / nS;
    B.rect(px, y0, pw, len, '#FFFFFF', { bleed: false, name: 'Pole' });
    let red = '', blue = ''; for (let i = 0; i <= nS; i++) { const a = i * s, seg = (o, t) => { const q = [a + o, a + o + t, a + o + t - s, a + o - s].map(v => clamp(v, 0, 100)); return `M0 ${q[0]}V${q[1]}L100 ${q[2]}V${q[3]}Z`; }; red += seg(0, s * .26); blue += seg(s * .5, s * .26); }
    kit.path(red, px, y0, pw, len, C.accent, { bleed: false, name: 'Pole red' }); kit.path(blue, px, y0, pw, len, C.fg, { bleed: false, name: 'Pole blue' });
    [[py, 0], [py + ph - cap * 1.6, 1]].forEach(([y, i]) => { B.rect(px - pw * .1, y + (i ? 0 : cap * .9), pw * 1.2, cap * .7, C.fg, { radius: cap * .15, bleed: false, name: 'Pole cap' }); kit.path(i ? 'M0 0H100C100 70 78 100 50 100S0 70 0 0Z' : 'M0 100H100C100 30 78 0 50 0S0 30 0 100Z', px, y + (i ? cap * .7 : 0), pw, cap * .9, C.fg, { bleed: false, name: 'Pole end' }); });
    const x = px + pw + B.m * .75, w = B.x1 - x, th = (l ? B.H * .19 : B.H * .16) * (.5 + .5 * kit.hs);
    const t = kit.title({ x, y: py, w, h: th }, { size: 92, fill: C.fg, tagFill: C.accent, tagSize: 21, tagGap: 8, tagWeight: 600, valign: 'top', maxLines: B.narrow ? 3 : l ? 1 : 2 });
    const y = Math.max(t.bottom, py + th * .7) + B.m * .4, R = kit.foot({ x, y, w, h: py + ph - y }, { fill: C.muted });
    kit.list(R, { mode: 'leader', dots: '#8592AC', cols: { p: 2, l: 3, n: 1 }, minCol: 176, name: { font: 'work-sans', weight: 600, size: 18, fill: C.fg }, desc: { font: 'work-sans', size: 13.4, fill: C.muted }, price: { font: 'oswald', weight: 600, size: 20, fill: C.accent }, sec: { font: 'oswald', weight: 700, size: 27, fill: '#FFFFFF' }, dish: 9, head: { style: 'band', fill: C.fg } });
  },
});

// ------------------------------------------------------------------ 18. smokehouse: wood type on butcher paper, flames along the foot
T({
  id: 'low-and-slow', name: 'Low and Slow Smokehouse', cat: 'restaurant', tags: ['bbq', 'smokehouse', 'grill', 'meat', 'letterpress'], page: 'tabloid',
  colors: { bg: '#D8A66C', fg: '#260C05', accent: '#7E140B', muted: '#3F2013', soft: '#E6BD8B' },
  fonts: { head: { font: 'big-shoulders-display', weight: 900, ls: -5, lh: .86, upper: true }, body: { font: 'work-sans', weight: 500, lh: 1.3 } },
  menu: m('Low & Slow', 'Smoked over oak for up to fourteen hours', 'Old Feed Mill, Route 6. Open Thursday to Sunday until we run out.', [
    ['By the half pound', '', 'Brisket|Salt, pepper, oak smoke|18|GF DF', 'Pulled pork|Vinegar sauce|14|GF DF', 'Smoked turkey|Brown butter|14|GF', 'Hot links|Two, with mustard|11|S', 'Pork belly ends|Sticky, sweet|15|GF DF'],
    ['Plates', 'With two sides, pickles and white bread.', 'One meat||19', 'Two meats||25', 'Three meats||31', 'Half rack of ribs||27', 'Smoked mushrooms|Pepper glaze|16|VG'],
    ['Sandwiches', '', 'Chopped brisket|Onion, pickle|14', 'Pulled pork and slaw||12', 'Fried green tomato|Pimento cheese|11|V'],
    ['Sides', '', 'Mac and cheese||6|V', 'Pit beans||5|GF', 'Collard greens||5|GF', 'Potato salad||5|V GF', 'Cornbread||4|V'],
    ['After', '', 'Pecan pie||7|V N', 'Banana pudding||6|V', 'Sweet tea||3|VG']]),
  draw(kit, B, C) {
    B.setBg(C.bg); const l = B.mode === 'l', fh = B.H * (l ? .1 : .075) * (.5 + .5 * kit.hs), n = B.narrow ? 5 : l ? 15 : 9;
    const flames = (k, seed) => { const r = dice(seed), w = 100 / n; let d = 'M0 100V60'; for (let i = 0; i < n; i++) { const x = i * w, p = r() * 45; d += `C${x + w * .1} ${50 + p * .3} ${x + w * .42} ${60} ${x + w * (.36 + r() * .2)} ${p}C${x + w * .82} ${34 + p * .4} ${x + w * .72} ${66} ${x + w} ${58 + r() * 10}`; } return d + 'V100Z'; };
    kit.path(flames(1, 19), 0, B.H - fh * 1.35, B.W, fh * 1.35, C.accent, { name: 'Flames' }); kit.path(flames(1, 52), 0, B.H - fh * .82, B.W, fh * .82, '#D2541B', { name: 'Flames front' });
    const g = B.m * .5; if (l) { const w = B.W * .27; kit.title({ x: B.x0, y: B.m, w: w - B.m * .4, h: B.H - fh * 1.6 - B.m * 1.2 }, { size: 210, fill: C.accent, tagFill: C.fg, tagSize: 26, tagGap: 16, valign: 'top', maxLines: 3, tagWeight: 600 }); const R = kit.foot({ x: B.x0 + w, y: B.m, w: B.cw - w, h: B.H - fh * 1.6 - B.m }, { fill: C.fg }); this.menuList(kit, R, C); return; }
    const th = B.H * .2 * kit.hs, t = kit.title({ x: B.x0, y: B.m * .75, w: B.cw, h: th }, { size: 230, fill: C.accent, align: 'center', tagFill: C.fg, tagSize: 38, tagGap: 14, maxLines: 1, tagWeight: 600, valign: 'top', grow: 2.4 });
    const y = t.bottom + g * .7; B.hline(B.x0, y, B.cw, C.fg, B.u(5), { bleed: false, name: 'Heavy rule' }); B.hline(B.x0, y + B.u(8), B.cw, C.fg, B.u(1.5), { bleed: false, name: 'Thin rule' });
    const R = kit.foot({ x: B.x0, y: y + g + B.u(6), w: B.cw, h: B.H - fh * 1.6 - y - g - B.u(6) }, { fill: C.fg, align: 'center' }); this.menuList(kit, R, C);
  },
  menuList(kit, R, C) { kit.list(R, { cols: { p: 2, l: 3 }, name: { font: 'work-sans', weight: 700, size: 18, fill: C.fg }, desc: { font: 'work-sans', weight: 500, size: 13.6, fill: C.muted }, price: { font: 'big-shoulders-display', weight: 900, size: 23, fill: C.accent }, sec: { font: 'big-shoulders-display', weight: 900, size: 38, upper: true, lh: .98, fill: C.accent }, dish: 10, head: { style: 'rule', color: C.fg, t: 3 } }); },
});

// ------------------------------------------------------------------ 19. salads: peas in a pod
T({
  id: 'green-row', name: 'Green Row Kitchen', cat: 'quick', tags: ['salad', 'vegan', 'healthy', 'bowls', 'green'], page: 'letter',
  colors: { bg: '#C9E77F', fg: '#133018', accent: '#1F5A2A', muted: '#2C4A2F', soft: '#FFFFFF' },
  fonts: { head: { font: 'space-grotesk', weight: 700, ls: -35, lh: .95 }, body: { font: 'space-grotesk', weight: 400, lh: 1.32 } },
  menu: m('Green Row', 'Salads and bowls, all plants', '120 Market Walk. Weekdays, 11 to 4.', [
    ['Bowls', '', 'Peanut noodle|Rice noodles, cabbage, herbs|12|VG GF N', 'Roast roots|Farro, carrot, beet, dill|11|VG', 'Miso eggplant|Brown rice, sesame, greens|12|VG', 'Chili tofu|Quinoa, cucumber, lime|12|VG GF S'],
    ['Salads', '', 'Crunchy greens|Kale, apple, toasted seeds|10|VG GF', 'Chickpea chop|Tomato, olives, lemon|10|VG GF', 'Potato and dill|Mustard, capers|9|VG GF'],
    ['Soup', '', 'Today in the pot|Ask us, always vegan|7|VG', 'Bread on the side||2|VG'],
    ['Pressed', '', 'Green|Cucumber, celery, lime|6|VG', 'Red|Beet, apple, ginger|6|VG', 'Yellow|Pineapple, turmeric|6|VG', 'House lemonade||4|VG']]),
  draw(kit, B, C) {
    B.setBg(C.bg); const z = kit.zones({ h: .33, w: .3, nh: .24 }), h = z.head;
    const pod = z.side ? { x: B.m, y: B.H * .66, w: h.w - B.m * 1.3 } : { x: B.x0, y: 0, w: B.cw }; const ph = Math.min(pod.w * .2, h.h * (z.side ? .16 : .32)); pod.y = z.side ? B.H - B.m - ph * 1.1 : B.m * .85 * (.4 + .6 * kit.hs);
    kit.path('M0 46C6 6 22 0 50 0S94 6 100 46C94 90 78 100 50 100S6 90 0 46Z', pod.x, pod.y, pod.w, ph, C.accent, { name: 'Pod', bleed: false });
    const n = Math.max(4, Math.round(pod.w / ph * 1.02)), step = pod.w * .8 / n; for (let i = 0; i < n; i++) { const r = Math.min(step * .5, ph * .4) * (i === 0 || i === n - 1 ? .74 : 1), cx = pod.x + pod.w * .1 + step * (i + .5), cy = pod.y + ph / 2; kit.dot(cx, cy, r, '#8CCB3F', { name: 'Pea' }); B.ellipse(cx - r * .5, cy - r * .62, r * .5, r * .32, '#D9F2A0', { rot: -28, name: 'Pea shine' }); }
    const box = z.side ? { x: B.m, y: B.m, w: h.w - B.m, h: B.H * .5 } : { x: B.x0, y: pod.y + ph + B.m * .22, w: B.cw, h: h.h - pod.y - ph - B.m * .1 };
    kit.title(box, { size: 116, fill: C.fg, tagFill: C.fg, tagSize: 22, tagGap: 6, valign: z.side ? 'top' : 'middle', maxLines: z.side ? 2 : 1 });
    const R = kit.foot(inset(z.body, B.m, z.side ? B.m : B.m * .55, B.m * .75), { fill: C.muted });
    kit.list(R, { cols: { p: 2, l: 2 }, name: { font: 'space-grotesk', weight: 700, size: 17.5, fill: C.fg }, desc: { font: 'space-grotesk', size: 13.4, fill: C.muted }, sec: { font: 'space-grotesk', weight: 700, size: 30, ls: -20, fill: C.accent }, dish: 11, mode: 'gutter', head: { style: 'over', color: C.fg, t: 2 } });
  },
});

// ------------------------------------------------------------------ 20. seafood: the tide comes in at the foot of a slim menu
T({
  id: 'salt-pier', name: 'Salt Pier Oyster Bar', cat: 'restaurant', tags: ['seafood', 'fish', 'oyster', 'coastal', 'slim'], page: 'menu-slim',
  colors: { bg: '#F2FAFC', fg: '#0C2C4A', accent: '#0B6284', muted: '#3A5670', soft: '#FFFFFF' },
  fonts: { head: { font: 'libre-baskerville', weight: 700, ls: -10, lh: 1.02 }, body: { font: 'work-sans', weight: 400, lh: 1.32 } },
  menu: m('Salt Pier', 'Oysters, fish and cold beer', 'At the end of Pier 2. Noon until the lights go out.', [
    ['On ice', '', 'Oysters|Half dozen or dozen|18 / 34|GF DF', 'Shrimp cocktail|Horseradish tomato sauce|14|GF DF', 'Crab claws|Mustard mayonnaise|17|GF'],
    ['Hot', '', 'Clam chowder|Bacon, potato, cream|9', 'Fish and chips|Beer batter, tartar|18', 'Grilled sardines|Lemon, parsley|13|GF DF', 'Lobster roll|Butter, soft bun|26', 'Mussels|Cider, leeks|17|GF', 'Seaweed fries||6|VG'],
    ['Cold', '', 'Lager||6', 'Dry cider||7|VG', 'White wine|Glass or bottle|9 / 36', 'Ginger beer||4|VG']]),
  draw(kit, B, C) {
    B.setBg(C.bg); const l = B.mode === 'l', wh = B.H * (l ? .16 : .13) * (.4 + .6 * kit.hs), n = B.narrow ? 3 : l ? 9 : 5;
    [['#9FD3E3', 1, n], ['#3E9BBB', .74, n + 1], [C.fg, .46, n]].forEach(([c, k, w]) => kit.path(wavesTop(w, 24), 0, B.H - wh * k, B.W, wh * k, c, { name: 'Wave' }));
    const z = kit.zones({ h: .24, w: .3, nh: .26 }), h = z.head, fw = z.side ? h.w * .62 : B.narrow ? B.W * .5 : Math.min(B.W * .3, h.h * .9), fx = z.side ? B.m : B.W / 2 - fw / 2, fy = z.side ? B.m : B.m * .7, fh = fw * .42;
    // a fish made of four shapes
    kit.path('M0 50C16 8 44 0 62 14C74 24 80 38 84 50C80 62 74 76 62 86C44 100 16 92 0 50Z', fx, fy, fw * .92, fh, C.accent, { name: 'Fish', bleed: false }); kit.path('M0 50L100 0C78 34 78 66 100 100Z', fx + fw * .72, fy + fh * .1, fw * .28, fh * .8, C.accent, { name: 'Fish tail', bleed: false });
    kit.dot(fx + fw * .15, fy + fh * .42, fh * .05, '#FFFFFF', { name: 'Fish eye' }); [0, 1, 2].forEach(i => B.rect(fx + fw * (.3 + i * .12), fy + fh * .24, fw * .06, fh * .52, null, { kind: 'path', d: 'M0 0C100 30 100 70 0 100', stroke: { color: C.bg, w: Math.max(1.5, fh * .035), cap: 'round', join: 'round' }, bleed: false, name: 'Fish scale' }));
    const box = z.side ? { x: B.m, y: fy + fh + B.m * .5, w: h.w - B.m, h: B.H * .4 } : { x: B.x0, y: fy + fh + B.m * .25, w: B.cw, h: Math.max(B.H * .08, h.h - fy - fh - B.m * .25) };
    kit.title(box, { size: B.narrow ? 124 : 82, fill: C.fg, align: z.side ? 'left' : 'center', tagFill: C.accent, tagSize: B.narrow ? 32 : 20, tagGap: 10, valign: z.side ? 'top' : 'middle' });
    const y = z.side ? B.m : box.y + box.h + B.m * .5, x = z.side ? z.body.x : B.x0, w = B.x1 - x, R = kit.foot({ x, y, w, h: B.H - wh - B.m * .3 - y }, { fill: C.muted, align: z.side ? 'left' : 'center' });
    kit.list(R, { cols: { p: 2, l: 3, n: 1 }, name: { font: 'work-sans', weight: 600, size: 17, fill: C.fg }, desc: { font: 'work-sans', size: 13.2, fill: C.muted }, price: { font: 'work-sans', weight: 600, size: 17, fill: C.accent }, sec: { font: 'libre-baskerville', weight: 700, size: 25, fill: C.accent }, dish: 10 });
  },
});

// ------------------------------------------------------------------ 21. counter screen: a lit board behind the till
T({
  id: 'corner-counter', name: 'Corner Counter Screen', cat: 'screen', tags: ['menu board', 'screen', 'tv', 'digital', 'counter', '1920x1080'], page: 'landscape-post',
  colors: { bg: '#0F3D30', fg: '#FFFFFF', accent: '#FFD45C', muted: '#CBE3D8', soft: '#F2654A' },
  fonts: { head: { font: 'league-spartan', weight: 800, ls: -20, lh: .92 }, body: { font: 'figtree', weight: 500, lh: 1.3 } },
  menu: m('Corner Counter', 'Order here, pick up on the right', 'Free wifi. Ask at the counter.', [
    ['Hot sandwiches', '', 'Roast beef|Horseradish, pickles|11.50', 'Grilled cheese|Three cheeses, sourdough|8.50|V', 'Chicken pesto|Mozzarella, tomato|10.50|N', 'Falafel wrap|Tahini, cabbage|9.50|VG'],
    ['Soup and salad', '', 'Tomato soup||6.00|VG GF', 'Chicken noodle||7.00', 'Caesar salad||9.00', 'Greek salad||9.50|V GF'],
    ['Drinks', '', 'Drip coffee||3.00', 'Latte||4.50', 'Iced tea||3.50', 'Orange juice||4.50'],
    ['Sweet', '', 'Chocolate cookie||3.00|V', 'Cheesecake||6.00|V']]),
  draw(kit, B, C) {
    B.setBg(C.bg); const z = kit.zones({ h: .2, w: .27 }), h = z.head; B.rect(h.x, h.y, h.w, h.h, C.soft, { name: 'Name panel' });
    // the bell on the counter
    const s = z.side ? h.w * .62 : h.h * .62, bx = z.side ? h.w * .5 - s / 2 : B.x1 - s, by = z.side ? B.H - B.m - s * .74 : h.h / 2 - s * .37, ink = '#3A0D04';
    kit.path('M0 100C0 38 22 0 50 0S100 38 100 100Z', bx + s * .08, by + s * .16, s * .84, s * .44, C.accent, { name: 'Bell', bleed: false }); kit.path('M0 100C2 46 18 18 34 8C22 40 18 70 18 100Z', bx + s * .17, by + s * .22, s * .3, s * .36, '#FFF0BF', { name: 'Bell shine', bleed: false }); B.rect(bx, by + s * .62, s, s * .1, ink, { radius: s * .05, bleed: false, name: 'Bell base' }); B.rect(bx + s * .43, by, s * .14, s * .14, ink, { radius: s * .05, bleed: false, name: 'Bell button' });
    const box = z.side ? { x: B.m * .8, y: B.m, w: h.w - B.m * 1.3, h: by - B.m * 1.4 } : { x: B.x0, y: B.m * .5, w: B.cw - s * 1.15, h: h.h - B.m };
    kit.title(box, { size: 110, fill: ink, tagFill: ink, tagSize: 27, tagGap: 16, tagWeight: 600, valign: z.side ? 'top' : 'middle', maxLines: 2 });
    const R = kit.foot(inset(z.body, B.m * .9, B.m * (z.side ? .85 : .7), B.m * .7), { fill: C.muted });
    kit.list(R, { cols: { p: 2, l: 2 }, minCol: 190, kmax: 1.5, name: { font: 'figtree', weight: 700, size: 19, fill: C.fg }, desc: { font: 'figtree', weight: 500, size: 13.6, fill: C.muted }, price: { font: 'league-spartan', weight: 700, size: 22, fill: C.accent }, sec: { font: 'league-spartan', weight: 800, size: 30, fill: C.accent }, dish: 10, gap: 26, head: { style: 'rule', color: '#3F7A66', t: 2 } });
  },
});

// ------------------------------------------------------------------ 22. juice screen: citrus slices
const slice = (kit, cx, cy, r, rind, pith, flesh, turn) => { kit.dot(cx, cy, r, rind, { name: 'Rind' }); kit.dot(cx, cy, r * .91, pith, { name: 'Pith' }); let d = ''; const n = 9, a = Math.PI * 2 / n; for (let i = 0; i < n; i++) { const c = a * i + turn, g = .07, ox = Math.cos(c + a / 2) * 5, oy = Math.sin(c + a / 2) * 5; const p = t => `${50 + 48 * Math.cos(t)} ${50 + 48 * Math.sin(t)}`; d += `M${50 + ox} ${50 + oy}L${p(c + g)}A48 48 0 0 1 ${p(c + a - g)}Z`; } kit.path(d, cx - r * .86, cy - r * .86, r * 1.72, r * 1.72, flesh, { bleed: false, name: 'Citrus' }); };
T({
  id: 'squeeze-bar', name: 'Squeeze Juice Screen', cat: 'screen', tags: ['juice', 'smoothie', 'screen', 'tv', 'fruit', '1920x1080'], page: 'landscape-post',
  colors: { bg: '#FFFFFF', fg: '#1E2F14', accent: '#B83A00', muted: '#43533A', soft: '#FFF3DC' },
  fonts: { head: { font: 'righteous', weight: 400, ls: 0, lh: .95 }, body: { font: 'outfit', weight: 400, lh: 1.3 } },
  menu: m('Squeeze', 'Pressed while you wait', 'Regular 12 oz, large 16 oz.', [
    ['Juice', 'Regular and large.', 'Morning|Orange, carrot, ginger|6 / 8|VG', 'Garden|Kale, apple, cucumber|6 / 8|VG', 'Ruby|Beet, grapefruit, mint|6 / 8|VG', 'Sharp|Lemon, cayenne, honey|5 / 7|V S'],
    ['Smoothies', '', 'Mango lassi|Yogurt, cardamom|7 / 9|V GF', 'Berry oat|Oats, banana, oat milk|7 / 9|VG', 'Peanut|Banana, cocoa, dates|7 / 9|VG N', 'Pineapple|Coconut, lime|7 / 9|VG'],
    ['Shots', '', 'Ginger||3|VG', 'Turmeric||3|VG', 'Wheatgrass||4|VG'],
    ['Add', '', 'Protein powder||2', 'Chia seeds||1|VG', 'Fresh mint||1|VG']]),
  draw(kit, B, C) {
    B.setBg(C.bg); const z = kit.zones({ h: .25, w: .3 }), h = z.head, r = z.side ? h.w * .5 : Math.min(h.h * .62, B.W * .4);
    const S = z.side ? [[h.w * .16, B.H * .86, r, 0], [h.w * .74, B.H * .99, r * .62, 1], [h.w * .72, B.H * .6, r * .4, 2]] : [[B.W - r * .42, r * .5, r, 0], [B.W - r * 1.72, r * .02, r * .5, 1]];
    const K = [['#F47B00', '#FFF1D6', '#FF9F1C'], ['#4F9A22', '#F1FADB', '#9BD13C'], ['#E8553A', '#FFE9E0', '#F4796B']]; S.forEach(([x, y, q, i]) => slice(kit, x, y, q, ...K[i], .2 + i));
    const box = z.side ? { x: B.m, y: B.m, w: h.w - B.m * .8, h: B.H * .33 } : { x: B.x0, y: r * .6, w: B.W - r * 1.45 - B.x0, h: h.h - r * .6 - B.m * .1 };
    kit.title(box, { size: 128, fill: C.accent, tagFill: C.fg, tagSize: 27, tagGap: 10, tagWeight: 500, valign: z.side ? 'top' : 'middle', maxLines: 2 });
    const R = kit.foot(inset(z.body, B.m * .95, B.m * (z.side ? .85 : .35), B.m * .75), { fill: C.muted });
    kit.list(R, { cols: { p: 2, l: 2 }, minCol: 190, kmax: 1.5, name: { font: 'outfit', weight: 700, size: 19, fill: C.fg }, desc: { font: 'outfit', size: 14.4, fill: C.muted }, price: { font: 'outfit', weight: 700, size: 19, fill: C.accent }, sec: { font: 'righteous', weight: 400, size: 32, fill: C.accent }, dish: 10, gap: 26 });
  },
});
