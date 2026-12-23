// Label layout (text that always fits, logo, codes, borders), painted on a canvas for the preview and as vector shapes in the PDF.
import qrcode from '../../../vendor/qr/qrcode.js';
import { ENCODERS } from '../office-barcode-core.js';
import { canvasOf, pdfLib, toBlob } from './lib.js';
import { loadFace, covers, shape, glyphCmds } from './signature-generator-type.js';
import { pathD } from './signature-generator-ink.js';
import { cellOf, mm } from './address-label-maker-sheets.js';

const F = (id, t, reg, bold, title) => ({ id, t, reg: reg + '-normal.woff', bold: bold + '-normal.woff', title: title && title + '-normal.woff' });
export const FONTS = [
  F('figtree', 'Figtree, clean', 'figtree-400', 'figtree-700'), F('worksans', 'Work Sans, sturdy', 'work-sans-400', 'work-sans-600'), F('dmsans', 'DM Sans, modern', 'dm-sans-400', 'dm-sans-700'), F('montserrat', 'Montserrat, wide', 'montserrat-400', 'montserrat-700'),
  F('lora', 'Lora, bookish serif', 'lora-400', 'lora-700'), F('baskerville', 'Libre Baskerville, classic serif', 'libre-baskerville-400', 'libre-baskerville-700'), F('garamond', 'Cormorant Garamond, fine serif', 'cormorant-garamond-500', 'cormorant-garamond-700'),
  F('allura', 'Allura script name with Lora', 'lora-400', 'lora-700', 'allura-400'), F('vibes', 'Great Vibes script name with Cormorant', 'cormorant-garamond-500', 'cormorant-garamond-700', 'great-vibes-400'),
];
const LIB = { reg: 'pdfjs/standard_fonts/LiberationSans-Regular.ttf', bold: 'pdfjs/standard_fonts/LiberationSans-Bold.ttf' }; // Greek, Cyrillic, extended Latin
const DEVICE = 'system-ui, "Segoe UI", "Noto Sans", Arial, "Noto Sans CJK SC", "Microsoft YaHei", "Noto Sans Arabic", "Noto Sans Devanagari", "Nirmala UI", sans-serif';

// ---------------------------------------------------------------- record -> text lines
const symbol = (v, cur) => (v && /^\d[\d.,\s]*$/.test(v) && cur ? (/^[A-Z]{3}$/.test(cur) ? `${cur} ${v}` : cur + v) : v);
export const fill = (t, rec, n) => String(t || '').replace(/\{(#+)\}/g, (_, h) => String(n).padStart(h.length, '0')).replace(/\{([^{}]+)\}/g, (all, k) => { const key = Object.keys(rec.cells || {}).find(c => c.toLowerCase() === k.trim().toLowerCase()); return key === undefined ? all : rec.cells[key]; });
export function linesOf(d, style, rec, n = 1) {
  const L = [], add = (text, o = {}) => { text = String(text || '').normalize('NFC').trim(); if (text) L.push({ text: d.upper && !o.keep ? text.toLocaleUpperCase() : text, rel: 1, bold: false, ...o }); };
  if (style === 'address' || style === 'return') {
    const title = { bold: d.bold, title: true };
    if (style === 'return' && d.lead) add(d.lead, { rel: 0.82 });
    if (rec.name) { add(rec.name, title); add(rec.company); } else add(rec.company, title);
    add(rec.line1); add(rec.line2);
    const { city = '', state = '', zip = '' } = rec;
    if (d.city === 'zipfirst') add([zip, city].filter(Boolean).join(' ') + (state ? `, ${state}` : ''));
    else if (d.city === 'uk') { add(city); add(state); add(zip); }
    else add([city, [state, zip].filter(Boolean).join(' ')].filter(Boolean).join(', '));
    add(rec.country);
  } else if (style === 'product') { add(rec.title, { rel: 1.35, bold: d.bold, title: true }); add(rec.details); add(rec.extra, { rel: 0.86 }); add(symbol(rec.price, d.currency), { rel: 1.3, bold: true, accent: true }); }
  else if (style === 'price') { add(rec.title, { rel: 1.05, bold: d.bold, title: true }); add(symbol(rec.price, d.currency), { rel: 2.7, bold: true, accent: true }); if (rec.was) add(symbol(rec.was, d.currency), { rel: 1, strike: true }); add(rec.details, { rel: 0.86 }); }
  else { const t = String(d.text || '').split('\n'); t.forEach((l, i) => { const v = fill(l, rec, n).trim(); add(v, i === 0 ? { rel: 1.2, bold: d.bold, title: true } : {}); }); }
  return L;
}
export const codeOf = (d, style, rec, n) => (d.code === 'none' ? '' : (style === 'product' || style === 'price' ? rec.code : fill(d.codeText, rec, n)) || '').trim();

// ---------------------------------------------------------------- fonts for the characters actually used
export async function facesFor(d, texts) {
  const f = FONTS.find(x => x.id === d.font) || FONTS[0], [reg, bold, title] = await Promise.all([loadFace(f.reg), loadFace(f.bold), f.title ? loadFace(f.title) : null]), faces = { reg, bold, title, libReg: null, libBold: null, device: new Set(), missing: new Set(), other: false };
  const all = new Set(texts.join('')), str = [...all].join('');
  if (!covers(reg, str) || !covers(bold, str)) {
    [faces.libReg, faces.libBold] = await Promise.all([loadFace(LIB.reg), loadFace(LIB.bold)]);
    for (const ch of all) { if (covers(reg, ch)) continue; if (covers(faces.libReg, ch) && !RTL.test(ch)) faces.other = true; else if (deviceHas(ch)) faces.device.add(ch); else faces.missing.add(ch); }
  }
  return faces;
}
const RTL = /[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufeff]/;
const has = new Map(); let probe;
function deviceHas(ch) { // compares the drawn shape with the box shown for an unassigned character
  if (!has.has(ch)) {
    probe ||= (() => { const c = canvasOf(48, 48); return { c, g: c.getContext('2d', { willReadFrequently: true }) }; })();
    const pic = t => { const { g } = probe; g.clearRect(0, 0, 48, 48); g.font = `32px ${DEVICE}`; g.textBaseline = 'alphabetic'; g.fillText(t, 6, 36); const p = g.getImageData(0, 0, 48, 48).data; let s = ''; for (let i = 3; i < p.length; i += 4) s += p[i] > 90 ? 1 : 0; return s; };
    probe.box ||= [pic('\u0378'), pic('\u{10fffe}')];
    const mark = /[\p{M}\p{Cf}]/u.test(ch), s = pic(ch); has.set(ch, mark || (!probe.box.includes(s) && s.includes('1')));
  }
  return has.get(ch);
}
const pick = (faces, line) => { for (const f of [line.title && faces.title, line.bold && !(line.title && faces.title) ? faces.bold : faces.reg, line.bold ? faces.libBold : faces.libReg]) if (f && !RTL.test(line.text) && covers(f, line.text)) return f; return null; };
const cache = new Map(), once = (k, make) => { let v = cache.get(k); if (!v) { if (cache.size > 30000) cache.clear(); cache.set(k, v = make()); } return v; };
let mctx = null;
const deviceFont = (px, bold) => `${bold ? 700 : 400} ${px}px ${DEVICE}`;
const run = (face, text, bold) => once(`${face ? face.file : 'd' + bold}|${text}`, () => { if (face) { const s = shape(face, text, { liga: /allura|vibes/.test(face.file) }); return { glyphs: s.glyphs, w: s.w / face.em }; } mctx ||= canvasOf(4, 4).getContext('2d'); mctx.font = deviceFont(100, bold); return { w: mctx.measureText(text).width / 100 }; });

// ---------------------------------------------------------------- layout in points, origin top left of the label
const WIDE = /[\u1100-\u11ff\u2e80-\u9fff\uac00-\ud7af\uf900-\ufaff\uff00-\uffef]/, LH = 1.24;
function wrap(face, line, max) { // max in em -> { parts, broke }
  const out = []; let cur = '', broke = false; const w = t => run(face, t, line.bold).w;
  for (const word of line.text.split(/\s+/)) {
    const t = cur ? cur + ' ' + word : word; if (w(t) <= max) { cur = t; continue; }
    if (cur && !(WIDE.test(word) && w(word) > max)) { out.push(cur); cur = word; } else cur = t;
    while (w(cur) > max && [...cur].length > 1) { const c = [...cur]; let i = c.length - 1; while (i > 1 && w(c.slice(0, i).join('')) > max) i--; if (!WIDE.test(cur)) broke = true; out.push(c.slice(0, i).join('')); cur = c.slice(i).join(''); }
  }
  if (cur) out.push(cur); return { parts: out, broke };
}
const qrOf = v => once('qr|' + v, () => { const q = qrcode(0, 'M'); q.addData(unescape(encodeURIComponent(v))); q.make(); return { n: q.getModuleCount(), q }; });
export function layoutLabel(env, d, style, rec, w, h, n = 1) {
  const { faces, logo } = env, ops = [], notes = [], ink = d.color, pad = Math.min(mm(Number(d.pad)), Math.min(w, h) * 0.3), inset = mm(1.1);
  if (d.border !== 'none') {
    const bw = d.border === 'double' ? 0.6 : d.border === 'bold' ? 2.2 : 0.8, r = d.border === 'round' || d.border === 'bold' ? Math.min(w, h) * 0.09 : 0, i = inset + bw / 2;
    ops.push({ k: 'box', x: i, y: i, w: w - 2 * i, h: h - 2 * i, r, lw: bw, color: d.accent }); if (d.border === 'double') ops.push({ k: 'box', x: i + 2, y: i + 2, w: w - 2 * i - 4, h: h - 2 * i - 4, r: 0, lw: 0.6, color: d.accent });
  }
  const off = d.border === 'none' ? pad : Math.max(pad, inset + (d.border === 'double' ? 5 : d.border === 'bold' ? 5 : 3.5)); let X = off, Y = off, W = w - 2 * off, H = h - 2 * off; const gap = Math.max(3, Math.min(w, h) * 0.06);
  const lines = linesOf(d, style, rec, n), code = codeOf(d, style, rec, n);
  if (logo && d.logoPos !== 'none') {
    const k = d.logoSize / 100, a = logo.w / logo.h; let lw, lh;
    if (d.logoPos === 'top') { lh = Math.min(H * 0.6 * k, W / a); lw = lh * a; ops.push({ k: 'logo', x: X + (d.align === 'center' ? (W - lw) / 2 : d.align === 'right' ? W - lw : 0), y: Y, w: lw, h: lh }); Y += lh + gap * 0.7; H -= lh + gap * 0.7; }
    else { lw = Math.min(W * 0.55 * k, H * a); lh = lw / a; ops.push({ k: 'logo', x: d.logoPos === 'left' ? X : X + W - lw, y: Y + (H - lh) / 2, w: lw, h: lh }); if (d.logoPos === 'left') X += lw + gap; W -= lw + gap; }
  }
  if (code) {
    const k = d.codeSize / 100;
    if (d.code === 'qr') {
      let q = null; try { q = qrOf(code); } catch (e) { notes.push('The QR code text is too long. Shorten it.'); }
      if (q) {
        const side = Math.min(d.codePos === 'bottom' ? H * 0.62 * k * 1.2 : H * Math.min(1, k * 1.25), W * (d.codePos === 'bottom' ? 1 : 0.75)), m = side / (q.n + 4), x0 = d.codePos === 'right' ? X + W - side : d.codePos === 'left' ? X : X + (d.align === 'center' ? (W - side) / 2 : d.align === 'right' ? W - side : 0), y0 = d.codePos === 'bottom' ? Y + H - side : Y + (H - side) / 2, rects = [];
        for (let r = 0; r < q.n; r++) for (let c = 0; c < q.n; c++) if (q.q.isDark(r, c)) { let e = c; while (e + 1 < q.n && q.q.isDark(r, e + 1)) e++; rects.push([x0 + (c + 2) * m, y0 + (r + 2) * m, (e - c + 1) * m, m]); c = e; }
        ops.push({ k: 'rects', rects, color: '#000000' }); if (m < mm(0.33)) notes.push('The QR code is very small and may not scan. Make it bigger, shorten its text or use a larger label.');
        if (d.codePos === 'bottom') H -= side + gap * 0.4; else { W -= side + gap * 0.6; if (d.codePos === 'left') X += side + gap * 0.6; }
      }
    } else {
      let e = null; try { e = ENCODERS[d.code](code); } catch (x) { notes.push(x.user ? x.message : 'This barcode value cannot be encoded.'); }
      if (e) {
        const nMod = e.modules.length, retail = d.code !== 'code128', want = mm(0.33) * (0.55 + k), quiet = retail ? 11 : 10, m = Math.min(want, W / (nMod + 2 * quiet)), bh = Math.max(12, H * 0.46 * k), ts = Math.min(9, Math.max(5, H * 0.11)), bw = nMod * m, x0 = X + (d.align === 'center' ? (W - bw) / 2 : d.align === 'right' ? W - bw - quiet * m : d.border === 'none' && X === off ? Math.max(0, quiet * m - off) : quiet * m), rects = [], y0 = Y + H - bh - ts * 1.2;
        for (let i = 0; i < nMod; i++) if (e.modules[i] === '1') { let j = i; while (e.modules[j + 1] === '1') j++; rects.push([x0 + i * m, y0, (j - i + 1) * m, bh]); i = j; }
        ops.push({ k: 'rects', rects, color: '#000000' });
        const r = run(faces.reg, e.text, false), sz = Math.min(ts, bw / Math.max(r.w, 0.01)); ops.push({ k: 'text', face: faces.reg, glyphs: r.glyphs, x: x0 + (bw - r.w * sz) / 2, y: Y + H - ts * 0.12, size: sz, color: '#000000' });
        if (m < mm(retail ? 0.26 : 0.19)) notes.push('The barcode bars are too thin to scan well. Use a wider label or a shorter code.');
        H -= bh + ts * 1.2 + gap * 0.5;
      }
    }
  }
  // text: shrink a little to keep each line whole, otherwise wrap, then shrink until everything fits
  let used = null;
  if (lines.length && W > 4 && H > 4) {
    const base = Math.min(20, Math.max(5, Math.min((h - 2 * off) / 5.2, (w - 2 * off) / 17))) * d.scale / 100, F2 = lines.map(l => ({ ...l, face: pick(faces, l) })), rel = l => l.rel * (l.title && l.face && l.face === faces.title ? 1.5 : 1);
    const single = Math.max(...F2.map(l => run(l.face, l.text, l.bold).w * rel(l))) || 1, sum = F2.reduce((a, l) => a + rel(l), 0) * LH, flat = Math.min(1, W / (single * base), H / (sum * base));
    let k = flat, parts = F2.map(l => [l.text]);
    if (flat < 0.8) for (let t = 1; t > flat; t -= 0.025) {
      const wr = F2.map(l => wrap(l.face, l, W / (base * t * rel(l)))), tot = wr.reduce((a, q, i) => a + q.parts.length * rel(F2[i]), 0) * LH * base * t;
      if (tot <= H && !wr.some(q => q.broke)) { k = t; parts = wr.map(q => q.parts); break; }
    }
    const size = base * k, flatLines = F2.flatMap((l, i) => parts[i].map(text => ({ ...l, text }))), total = flatLines.reduce((a, l) => a + rel(l) * LH, 0) * size;
    let y = Y + (d.valign === 'top' ? 0 : d.valign === 'bottom' ? H - total : (H - total) / 2);
    for (const l of flatLines) {
      const s = rel(l) * size, r = run(l.face, l.text, l.bold), tw = r.w * s, x = X + (d.align === 'center' ? (W - tw) / 2 : d.align === 'right' ? W - tw : 0), by = y + s * 0.95, color = l.accent ? d.accent : ink;
      ops.push(l.face ? { k: 'text', face: l.face, glyphs: r.glyphs, x, y: by, size: s, color } : { k: 'device', text: l.text, bold: l.bold, x, y: by, w: tw, size: s, color });
      if (l.strike) ops.push({ k: 'rects', rects: [[x - s * 0.08, by - s * 0.32, tw + s * 0.16, Math.max(0.5, s * 0.06)]], color });
      y += s * LH;
    }
    used = { size, min: size * Math.min(...F2.map(rel)), shrunk: k < 0.97 };
  }
  return { ops, notes, used, empty: !lines.length && !code };
}
function devicePic(o) {
  const px = Math.round(Math.min(420, Math.max(60, o.size * 8.4)) / 10) * 10;
  return once(`p|${px}|${o.bold}|${o.color}|${o.text}`, () => { const c = canvasOf(Math.ceil(o.w / o.size * px + px * 0.4), px * 1.7), g = c.getContext('2d'); g.font = deviceFont(px, o.bold); g.fillStyle = o.color; g.textAlign = 'left'; g.direction = RTL.test(o.text) ? 'rtl' : 'ltr'; g.fillText(o.text, px * 0.2, px * 1.2); return { c, px }; });
}

// ---------------------------------------------------------------- canvas painter: k pixels per point
function roundRect(g, x, y, w, h, r) { g.beginPath(); if (r) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h); }
export function paintLabel(g, env, lay, ox, oy, k) {
  for (const o of lay.ops) {
    g.save(); g.translate(ox, oy); g.scale(k, k); g.fillStyle = g.strokeStyle = o.color || '#000';
    if (o.k === 'text') { const s = o.size / o.face.em; g.translate(o.x, o.y); g.scale(s, s); for (const { g: gl, x } of o.glyphs) { const p = once(`2d|${o.face.file}|${gl.index}`, () => new Path2D(pathD(glyphCmds(o.face, gl)))); g.save(); g.translate(x, 0); g.fill(p); g.restore(); } }
    else if (o.k === 'device') { const p = devicePic(o), s = o.size / p.px; g.drawImage(p.c, o.x - o.size * 0.2, o.y - o.size * 1.2, p.c.width * s, p.c.height * s); }
    else if (o.k === 'rects') for (const r of o.rects) g.fillRect(...r);
    else if (o.k === 'logo') { g.imageSmoothingQuality = 'high'; g.drawImage(env.logo.canvas, o.x, o.y, o.w, o.h); }
    else if (o.k === 'box') { g.lineWidth = o.lw; roundRect(g, o.x, o.y, o.w, o.h, o.r); g.stroke(); }
    g.restore();
  }
}

// ---------------------------------------------------------------- PDF
const f = v => { const t = v.toFixed(3); return t.includes('.') ? t.replace(/\.?0+$/, '') || '0' : t; };
const rgb = c => { const n = parseInt(c.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255].map(v => f(v / 255)).join(' '); };
function rrPath(x, y, w, h, r) { if (!r) return `${f(x)} ${f(y)} ${f(w)} ${f(h)} re`; const k = r * 0.4477, X = x + w, Y = y + h, p = (...a) => a.map(f).join(' '); return `${p(x + r, y)} m ${p(X - r, y)} l ${p(X - k, y, X, y + k, X, y + r)} c ${p(X, Y - r)} l ${p(X, Y - k, X - k, Y, X - r, Y)} c ${p(x + r, Y)} l ${p(x + k, Y, x, Y - k, x, Y - r)} c ${p(x, y + r)} l ${p(x, y + k, x + k, y, x + r, y)} c h`; }
// items: [{ key, make() -> layout }] one per label in printing order; start: first position (0-based); nudge in points
export async function labelsPdf(env, L, items, { start = 0, dx = 0, dy = 0, outlines = false, title = 'Labels', onStep } = {}) {
  const P = await pdfLib(), doc = await P.PDFDocument.create(), ctx = doc.context, N = n => P.PDFName.of(n), glyphs = new Map(), labels = new Map(), images = new Map(); let gid = 0;
  doc.setTitle(title); doc.setCreator('Ecom Swift LLC Address Label Maker'); doc.catalog.getOrCreateViewerPreferences().setPrintScaling(P.PrintScaling.None); // ask the print dialog for actual size
  const form = (content, w0, h0, res) => ctx.register(ctx.flateStream(content, { Type: 'XObject', Subtype: 'Form', BBox: [f(w0[0]), f(w0[1]), f(h0[0]), f(h0[1])].map(Number), ...(res ? { Resources: { XObject: res } } : {}) }));
  const glyphRef = (face, g) => { const k = face.file + '|' + g.index; if (!glyphs.has(k)) { // glyph outlines are stored once, y up, in font units
    let s = '', x = 0, y = 0; for (const c of glyphCmds(face, g)) { if (c[0] === 'Z') { s += 'h '; continue; } const a = c.slice(1).map((v, i) => (i % 2 ? -v : v)); if (c[0] === 'M') s += `${a.map(f).join(' ')} m `; else if (c[0] === 'L') s += `${a.map(f).join(' ')} l `; else if (c[0] === 'Q') s += [x + 2 / 3 * (a[0] - x), y + 2 / 3 * (a[1] - y), a[2] + 2 / 3 * (a[0] - a[2]), a[3] + 2 / 3 * (a[1] - a[3]), a[2], a[3]].map(f).join(' ') + ' c '; else s += a.map(f).join(' ') + ' c '; x = a[a.length - 2]; y = a[a.length - 1]; }
    glyphs.set(k, s ? { name: 'G' + gid++, ref: form(s + 'f', [-face.em * 2, -face.em * 2], [face.em * 4, face.em * 3]) } : null); } return glyphs.get(k); };
  const image = async (key, canvas) => { if (!images.has(key)) { const e = await doc.embedPng(await (await toBlob(canvas)).arrayBuffer()); images.set(key, { name: 'I' + images.size, ref: e.ref }); } return images.get(key); };
  async function labelRef(it) {
    if (labels.has(it.key)) return labels.get(it.key);
    const lay = it.make(), res = {}; let s = '';
    for (const o of lay.ops) {
      const Y = v => L.h - v;
      if (o.k === 'text') { s += `q ${rgb(o.color)} rg\n`; const k = o.size / o.face.em; for (const { g, x } of o.glyphs) { const r = glyphRef(o.face, g); if (!r) continue; res[r.name] = r.ref; s += `q ${(k).toFixed(6)} 0 0 ${(k).toFixed(6)} ${f(o.x + x * k)} ${f(Y(o.y))} cm /${r.name} Do Q\n`; } s += 'Q\n'; }
      else if (o.k === 'rects') s += `q ${rgb(o.color)} rg ${o.rects.map(r => `${r[0].toFixed(4)} ${(Y(r[1] + r[3])).toFixed(4)} ${r[2].toFixed(4)} ${r[3].toFixed(4)} re`).join(' ')} f Q\n`;
      else if (o.k === 'box') s += `q ${rgb(o.color)} RG ${f(o.lw)} w ${rrPath(o.x, Y(o.y + o.h), o.w, o.h, o.r)} S Q\n`;
      else if (o.k === 'logo') { const im = await image('logo', env.logo.canvas); res[im.name] = im.ref; s += `q ${f(o.w)} 0 0 ${f(o.h)} ${f(o.x)} ${f(Y(o.y + o.h))} cm /${im.name} Do Q\n`; }
      else if (o.k === 'device') { const p = devicePic(o), q = o.size / p.px, im = await image(`${p.px}|${o.bold}|${o.color}|${o.text}`, p.c), w = p.c.width * q, h = p.c.height * q; res[im.name] = im.ref; s += `q ${f(w)} 0 0 ${f(h)} ${f(o.x - o.size * 0.2)} ${f(Y(o.y - o.size * 1.2 + h))} cm /${im.name} Do Q\n`; }
    }
    const r = { name: 'L' + labels.size, ref: form(s, [0, 0], [L.w, L.h], res) }; labels.set(it.key, r); return r;
  }
  const total = start + items.length, pages = Math.ceil(total / L.per);
  for (let p = 0; p < pages; p++) {
    const page = doc.addPage([L.pw, L.ph]), res = {}; let s = '';
    for (let i = 0; i < L.per; i++) {
      const j = p * L.per + i - start; if (j < 0 || j >= items.length) continue;
      const r = await labelRef(items[j]), c = cellOf(L, i); res[r.name] = r.ref;
      s += `q 1 0 0 1 ${f(c.x + dx)} ${f(L.ph - c.y - L.h - dy)} cm /${r.name} Do Q\n`;
      if (outlines && !L.roll) s += `q 0.7 G 0.35 w ${rrPath(c.x + dx, L.ph - c.y - L.h - dy, L.w, L.h, L.r)} S Q\n`;
    }
    for (const [n, ref] of Object.entries(res)) page.node.setXObject(N(n), ref);
    page.node.addContentStream(ctx.register(ctx.flateStream(s)));
    if (p % 8 === 7) { onStep && onStep(p + 1, pages); await new Promise(r => setTimeout(r, 0)); }
  }
  return new Blob([await doc.save()], { type: 'application/pdf' });
}
// Alignment page for plain paper: outlines, position numbers, center marks and a 50 mm / 2 in ruler
export async function testPdf(L, { dx = 0, dy = 0 } = {}) {
  const P = await pdfLib(), doc = await P.PDFDocument.create(), font = await doc.embedFont(P.StandardFonts.Helvetica), page = doc.addPage([L.pw, L.ph]), ink = P.rgb(0.1, 0.13, 0.26), soft = P.rgb(0.45, 0.5, 0.62); let s = '0.35 w 0.27 0.35 0.91 RG\n';
  doc.catalog.getOrCreateViewerPreferences().setPrintScaling(P.PrintScaling.None);
  for (let i = 0; i < L.per; i++) { const c = cellOf(L, i), x = c.x + dx, y = L.ph - c.y - L.h - dy, cx = x + L.w / 2, cy = y + L.h / 2; s += `${rrPath(x, y, L.w, L.h, L.r)} S ${f(cx - 5)} ${f(cy)} m ${f(cx + 5)} ${f(cy)} l S ${f(cx)} ${f(cy - 5)} m ${f(cx)} ${f(cy + 5)} l S\n`; }
  page.node.addContentStream(doc.context.register(doc.context.flateStream(s)));
  for (let i = 0; i < L.per; i++) { const c = cellOf(L, i), z = Math.min(9, L.h * 0.3); page.drawText(String(i + 1), { x: c.x + dx + 4, y: L.ph - c.y - dy - z - 2, size: z, font, color: soft }); }
  const c = cellOf(L, 0), len = L.unit === 'mm' ? mm(50) : 144;
  if (L.w > len + 16 && L.h > 34) { const x = c.x + dx + 8, y = L.ph - c.y - dy - L.h + 8; page.drawLine({ start: { x, y }, end: { x: x + len, y }, thickness: 0.8, color: ink }); for (const q of [0, len]) page.drawLine({ start: { x: x + q, y: y - 3 }, end: { x: x + q, y: y + 3 }, thickness: 0.8, color: ink }); page.drawText(L.unit === 'mm' ? 'This line must measure 50 mm' : 'This line must measure 2 inches', { x, y: y + 5, size: 7, font, color: ink }); }
  return new Blob([await doc.save()], { type: 'application/pdf' });
}
