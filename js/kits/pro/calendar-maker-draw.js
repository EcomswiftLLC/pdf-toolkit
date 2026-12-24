// Calendar pages as lists of filled shapes, text outlines and pictures, in points (1/72 inch), y down, 0,0 at the cut corner.
// The same list is painted on screen, saved as PNG and written into the PDF, so what is shown is what prints.
import { canvasOf, pdfLib, toBlob, loadScript, VENDOR } from './lib.js';
import { line, capOf } from './business-card-maker-type.js';
import { pathD, rectCmds, roundCmds, circleCmds } from './business-card-maker-draw.js';
import { contrast } from './collage-maker-shared.js';

export const BLEED = 9; // 0.125 in
export const mix = (a, b, t) => { const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), x = p(a), y = p(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
// the nearest shade of a colour that can be read on this background
export function readable(c, bg, min = 4.5) { const to = contrast('#000000', bg) > contrast('#ffffff', bg) ? '#000000' : '#ffffff'; for (let t = 0; t <= 1; t += 0.05) { const q = mix(c, to, t); if (contrast(q, bg) >= min) return q; } return to; }
export const onColor = bg => (contrast('#ffffff', bg) >= 3.6 ? '#ffffff' : '#16181d');

// ---- pen: collects what is on a page
export function pen(W, H) {
  const ops = [], bad = new Set(), frames = [], P = { W, H, ops, bad, frames, over: 0 };
  P.rect = (x, y, w, h, fill) => { if (w > 0 && h > 0) ops.push({ fill, cmds: rectCmds(x, y, w, h) }); };
  P.round = (x, y, w, h, r, fill) => ops.push({ fill, cmds: roundCmds(x, y, w, h, Math.min(r, w / 2, h / 2)) });
  P.dot = (x, y, r, fill) => ops.push({ fill, cmds: circleCmds(x, y, r) });
  P.path = (cmds, fill) => ops.push({ fill, cmds });
  P.hline = (x, y, w, t, fill) => P.rect(x, y - t / 2, w, t, fill);
  P.vline = (x, y, h, t, fill) => P.rect(x - t / 2, y, t, h, fill);
  P.width = (t, size, file, track = 0) => line(file, t, track).w * size;
  // text on a baseline. fit: shrink down to `min`, then cut with an ellipsis
  P.text = (t, x, y, size, file, fill, { al = 'l', track = 0, max = 0, min = 0.72 } = {}) => {
    t = String(t ?? '').trim(); if (!t) return 0; let l = line(file, t, track); l.bad.forEach(c => bad.add(c));
    if (max && l.w * size > max) { const k = Math.max(min, max / (l.w * size)); size *= k; if (l.w * size > max + 0.01) { t = cut(t, size, file, max, track); l = line(file, t, track); } }
    const w = l.w * size; ops.push({ fill, l, x: al === 'c' ? x - w / 2 : al === 'r' ? x - w : x, y, s: size }); return w;
  };
  P.photo = (key, fit, x, y, w, h, shape) => { frames.push({ key, x, y, w, h }); ops.push({ key, fit, x, y, w, h, cmds: shape || rectCmds(x, y, w, h) }); };
  P.logo = (key, x, y, w, h) => ops.push({ key, fit: null, x, y, w, h, cmds: rectCmds(x, y, w, h) });
  return P;
}
function cut(t, size, file, max, track) { const c = [...t]; let a = 0, b = c.length; while (a < b) { const m = (a + b + 1) >> 1; if (line(file, c.slice(0, m).join('').trimEnd() + '…', track).w * size <= max) a = m; else b = m - 1; } return c.slice(0, a).join('').trimEnd() + '…'; }
export function wrap(t, size, file, max, lines) {
  const out = []; let cur = ''; const words = String(t).trim().split(/\s+/), w = s => line(file, s).w * size;
  for (let i = 0; i < words.length; i++) { const n = cur ? cur + ' ' + words[i] : words[i]; if (w(n) <= max || !cur) cur = n; else { if (out.length === lines - 1) { cur = words.slice(i - cur.split(' ').length).join(' '); break; } out.push(cur); cur = words[i]; } }
  out.push(cur); return out.map(l => (w(l) > max ? cut(l, size, file, max, 0) : l));
}
export { capOf };

// Drawn in main memory: a graphics reset on the visitor's device can then never blank a page.
export const CPU = { willReadFrequently: true };
// ---- photo placement: cover the frame, then zoom and shift. iw, ih: picture size after its quarter turns
export function coverRect(f, iw, ih, x, y, w, h) { const k = Math.max(w / iw, h / ih) * (f.z || 1), W = iw * k, H = ih * k, mx = (W - w) / 2, my = (H - h) / 2; return { x: x - mx + (f.px || 0) * mx, y: y - my + (f.py || 0) * my, w: W, h: H, mx, my }; }

const f3 = v => +v.toFixed(3);
const shift = (l, x, y, s) => l.cmds().map(c => { const o = [c[0]]; for (let i = 1; i < c.length; i += 2) o.push(c[i] * s + x, c[i + 1] * s + y); return o; });
// ---- canvas. pics(key, op) -> { im, x, y, w, h } where the picture goes, or null. pad: points of bleed to show
export function paint(P, pics, k, { pad = 0, canvas, bg = '#ffffff' } = {}) {
  const c = canvas || canvasOf(1, 1), W = Math.round((P.W + 2 * pad) * k), H = Math.round((P.H + 2 * pad) * k); if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
  const g = c.getContext('2d', CPU), kx = W / (P.W + 2 * pad), ky = H / (P.H + 2 * pad); g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = bg; g.fillRect(0, 0, W, H); g.imageSmoothingQuality = 'high';
  const base = () => g.setTransform(kx, 0, 0, ky, pad * kx, pad * ky); base();
  for (const o of P.ops) {
    if (o.l) { if (!o.l.p2d) o.l.p2d = new Path2D(pathD(o.l.cmds().map(q => q.map((v, i) => (i ? v * 1000 : v))))); g.setTransform(kx * o.s / 1000, 0, 0, ky * o.s / 1000, (pad + o.x) * kx, (pad + o.y) * ky); g.fillStyle = o.fill; g.fill(o.l.p2d); base(); continue; }
    if (o.fill) { g.fillStyle = o.fill; g.fill(new Path2D(pathD(o.cmds))); continue; }
    const p = pics(o.key, o); if (!p) continue; g.save(); g.clip(new Path2D(pathD(o.cmds))); g.drawImage(p.im, p.x, p.y, p.w, p.h); g.restore();
  }
  g.setTransform(1, 0, 0, 1, 0, 0); return c;
}

// ---- PDF
const rgb = hex => [1, 3, 5].map(i => +(parseInt(hex.slice(i, i + 2), 16) / 255).toFixed(4)).join(' ');
function pdfPath(cmds) {
  let s = '', x = 0, y = 0;
  for (const c of cmds) {
    if (c[0] === 'Z') { s += 'h\n'; continue; }
    if (c[0] === 'M') s += `${f3(c[1])} ${f3(c[2])} m\n`; else if (c[0] === 'L') s += `${f3(c[1])} ${f3(c[2])} l\n`;
    else if (c[0] === 'Q') s += [x + 2 / 3 * (c[1] - x), y + 2 / 3 * (c[2] - y), c[3] + 2 / 3 * (c[1] - c[3]), c[4] + 2 / 3 * (c[2] - c[4]), c[3], c[4]].map(f3).join(' ') + ' c\n';
    else s += c.slice(1).map(f3).join(' ') + ' c\n';
    x = c[c.length - 2]; y = c[c.length - 1];
  }
  return s;
}
// One document, pages added one at a time so photos can be released in between.
export async function pdfBook(title, by = 'Calendar Maker') {
  const L = await pdfLib(), doc = await L.PDFDocument.create(), N = L.PDFName; doc.setTitle(title); doc.setCreator(by); doc.setProducer(by); const kept = new Map(), forms = [];
  const embed = async im => { const png = im.clear, b = await (await toBlob(im.canvas, png ? 'image/png' : 'image/jpeg', 0.93)).arrayBuffer(); return png ? doc.embedPng(b) : doc.embedJpg(b); };
  async function content(P, pics) {
    const xo = doc.context.obj({}); let s = '', n = 0;
    for (const o of P.ops) {
      if (o.l) { s += `${rgb(o.fill)} rg\n${pdfPath(shift(o.l, o.x, o.y, o.s))}f\n`; continue; }
      if (o.fill) { s += `${rgb(o.fill)} rg\n${pdfPath(o.cmds)}f\n`; continue; }
      const p = pics.get(o); if (!p) continue; let ref = p.keep && kept.get(p.keep); if (!ref) { ref = await embed(p); if (p.keep) kept.set(p.keep, ref); }
      const id = 'Im' + ++n; xo.set(N.of(id), ref.ref); s += `q\n${pdfPath(o.cmds)}W n\n${f3(p.w)} 0 0 ${f3(-p.h)} ${f3(p.x)} ${f3(p.y + p.h)} cm\n/${id} Do\nQ\n`;
    }
    return { s, xo };
  }
  const box = (pg, name, x, y, w, h) => pg.node.set(N.of(name), doc.context.obj([x, y, x + w, y + h].map(f3)));
  return {
    // bleed: points around the finished page. half: also keep the page for the two-per-sheet file
    async page(P, pics, bleed) {
      const { s, xo } = await content(P, pics), W = P.W + 2 * bleed, H = P.H + 2 * bleed, pg = doc.addPage([W, H]);
      for (const [n, m] of [['MediaBox', 0], ['CropBox', 0], ['BleedBox', 0], ['TrimBox', bleed]]) box(pg, n, m, m, W - 2 * m, H - 2 * m);
      pg.node.set(N.of('Resources'), doc.context.obj({ XObject: xo }));
      pg.node.set(N.of('Contents'), doc.context.register(doc.context.flateStream(`q\n1 0 0 -1 ${f3(bleed)} ${f3(bleed + P.H)} cm\n${pdfPath(rectCmds(-bleed, -bleed, W, H))}W n\n${s}Q\n`)));
    },
    async half(P, pics) { const { s, xo } = await content(P, pics); forms.push({ W: P.W, H: P.H, ref: doc.context.register(doc.context.flateStream(s, { Type: 'XObject', Subtype: 'Form', BBox: [0, 0, f3(P.W), f3(P.H)], Resources: { XObject: xo } })) }); },
    // two half pages centred on one sheet [w, h] in points, with a light cutting line between them
    sheets([W, H]) {
      for (let i = 0; i < forms.length; i += 2) {
        const [a, b] = [forms[i], forms[i + 1]], tall = a.H > a.W, pg = doc.addPage([W, H]), xo = doc.context.obj({ A: a.ref }); if (b) xo.set(N.of('B'), b.ref);
        const ox = tall ? W / 2 - a.W : (W - a.W) / 2, oy = tall ? (H - a.H) / 2 : H / 2 - a.H, at = (n, x, y) => `q\n1 0 0 -1 ${f3(x)} ${f3(H - y)} cm\n/${n} Do\nQ\n`; pg.node.set(N.of('Resources'), doc.context.obj({ XObject: xo }));
        let c = at('A', ox, oy); if (b) c += tall ? at('B', W / 2, oy) : at('B', ox, H / 2);
        c += `0.6 0.6 0.6 RG 0.3 w [3 3] 0 d\n${tall ? `${f3(W / 2)} 0 m ${f3(W / 2)} ${f3(H)} l` : `0 ${f3(H / 2)} m ${f3(W)} ${f3(H / 2)} l`} S\n`; pg.node.set(N.of('Contents'), doc.context.register(doc.context.flateStream(c)));
      }
    },
    async save() { const v = doc.catalog.getOrCreateViewerPreferences(); v.setPrintScaling(L.PrintScaling.None); return new Blob([await doc.save()], { type: 'application/pdf' }); },
  };
}

// ZIP that stores pictures and PDFs as they are (they are already compressed), so packing takes a moment, not seconds
export async function packZip(files) {
  if (!window.fflate) await loadScript(VENDOR() + 'fflate.js'); const out = {};
  for (const f of files) { out[f.name] = [new Uint8Array(await f.blob.arrayBuffer()), { level: /\.(png|jpg|pdf)$/.test(f.name) ? 0 : 6 }]; await new Promise(r => setTimeout(r)); }
  return new Blob([window.fflate.zipSync(out)], { type: 'application/zip' });
}
