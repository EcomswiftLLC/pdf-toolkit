// Card scenes -> canvas, SVG and PDF. A scene is a list of filled shapes and pictures in points (1/72 inch), y down,
// with 0,0 at the top left corner of the finished card. Artwork may run up to BLEED points past the cut line.
import { canvasOf, pdfLib, toBlob } from './lib.js';

export const BLEED = 9, SAFE = 9; // 0.125 in
const f = v => +v.toFixed(3);
export const pathD = cmds => cmds.map(c => c[0] + c.slice(1).map(v => +v.toFixed(3)).join(' ')).join('');
export const rectCmds = (x, y, w, h) => [['M', x, y], ['L', x + w, y], ['L', x + w, y + h], ['L', x, y + h], ['Z']];
export function roundCmds(x, y, w, h, r) { const k = r * 0.4477, X = x + w, Y = y + h; return [['M', x + r, y], ['L', X - r, y], ['C', X - k, y, X, y + k, X, y + r], ['L', X, Y - r], ['C', X, Y - k, X - k, Y, X - r, Y], ['L', x + r, Y], ['C', x + k, Y, x, Y - k, x, Y - r], ['L', x, y + r], ['C', x, y + k, x + k, y, x + r, y], ['Z']]; }
export const circleCmds = (cx, cy, r) => roundCmds(cx - r, cy - r, 2 * r, 2 * r, r);

// ---- canvas. k: pixels per point; pad: how much of the bleed to show (points)
export function paintScene(scene, assets, k, { pad = 0, canvas } = {}) {
  const c = canvas || canvasOf((scene.W + 2 * pad) * k, (scene.H + 2 * pad) * k), g = c.getContext('2d');
  const kx = c.width / (scene.W + 2 * pad), ky = c.height / (scene.H + 2 * pad); // exact pixel size, no hairline at the edge
  g.setTransform(kx, 0, 0, ky, pad * kx, pad * ky); g.imageSmoothingQuality = 'high';
  for (const o of scene.ops) {
    const p = new Path2D(pathD(o.cmds));
    if (o.fill) { g.fillStyle = o.fill; g.fill(p, 'nonzero'); continue; }
    const im = assets[o.key]; if (!im) continue;
    g.save(); g.clip(p); g.drawImage(im, o.x, o.y, o.w, o.h); g.restore();
  }
  g.setTransform(1, 0, 0, 1, 0, 0); return c;
}

// ---- SVG at the finished size, in inches
export function sceneSvg(scene, assets, title, urls) {
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); let n = 0;
  const body = scene.ops.map(o => {
    if (o.fill) return `<path fill="${o.fill}" d="${pathD(o.cmds)}"/>`;
    if (!urls[o.key]) return ''; const id = 'c' + (++n);
    return `<clipPath id="${id}"><path d="${pathD(o.cmds)}"/></clipPath><g clip-path="url(#${id})"><image href="${urls[o.key]}" xlink:href="${urls[o.key]}" x="${f(o.x)}" y="${f(o.y)}" width="${f(o.w)}" height="${f(o.h)}" preserveAspectRatio="none"/></g>`;
  }).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${+(scene.W / 72).toFixed(4)}in" height="${+(scene.H / 72).toFixed(4)}in" viewBox="0 0 ${f(scene.W)} ${f(scene.H)}"><title>${esc(title)}</title>\n${body}\n</svg>\n`;
}

// ---- PDF
const rgb = hex => { const n = parseInt(hex.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255].map(v => +(v / 255).toFixed(4)).join(' '); };
function pdfPath(cmds) {
  let s = '', x = 0, y = 0;
  for (const c of cmds) {
    if (c[0] === 'Z') { s += 'h\n'; continue; }
    if (c[0] === 'M') s += `${f(c[1])} ${f(c[2])} m\n`; else if (c[0] === 'L') s += `${f(c[1])} ${f(c[2])} l\n`;
    else if (c[0] === 'Q') s += [x + 2 / 3 * (c[1] - x), y + 2 / 3 * (c[2] - y), c[3] + 2 / 3 * (c[1] - c[3]), c[4] + 2 / 3 * (c[2] - c[4]), c[3], c[4]].map(f).join(' ') + ' c\n';
    else s += c.slice(1).map(f).join(' ') + ' c\n';
    x = c[c.length - 2]; y = c[c.length - 1];
  }
  return s;
}
// drawing operators in card space (y down, origin at the card corner)
const sceneOps = scene => scene.ops.map(o => (o.fill ? `${rgb(o.fill)} rg\n${pdfPath(o.cmds)}f\n` : `q\n${pdfPath(o.cmds)}W n\n${f(o.w)} 0 0 ${f(-o.h)} ${f(o.x)} ${f(o.y + o.h)} cm\n/Im_${o.key} Do\nQ\n`)).join('');
async function embed(doc, scenes, assets) {
  const out = {}; for (const key of new Set(scenes.flatMap(s => s.ops.filter(o => o.key).map(o => o.key)))) { const c = assets[key]; if (!c) continue; const jpg = key === 'photo', bytes = await (await toBlob(c, jpg ? 'image/jpeg' : 'image/png', 0.94)).arrayBuffer(); out[key] = jpg ? await doc.embedJpg(bytes) : await doc.embedPng(bytes); }
  return out;
}
const usable = (scene, assets) => ({ ...scene, ops: scene.ops.filter(o => o.fill || assets[o.key]) });
const xobjects = (P, doc, imgs) => { const d = doc.context.obj({}); for (const k in imgs) d.set(P.PDFName.of('Im_' + k), imgs[k].ref); return d; };
const setBox = (P, page, name, x, y, w, h) => page.node.set(P.PDFName.of(name), page.doc.context.obj([f(x), f(y), f(x + w), f(y + h)]));

// Print file: one page per side, 0.125 in bleed, TrimBox and BleedBox set, crop marks in an extra margin when asked for.
export async function printPdf(scenes, assets, { marks, title }) {
  const P = await pdfLib(), doc = await P.PDFDocument.create(); scenes = scenes.map(s => usable(s, assets)); doc.setTitle(title); doc.setCreator('Business Card Maker'); doc.setProducer('Business Card Maker');
  const imgs = await embed(doc, scenes, assets), slug = marks ? 18 : 0, o = BLEED + slug;
  for (const s of scenes) {
    const pw = s.W + 2 * o, ph = s.H + 2 * o, page = doc.addPage([pw, ph]); page.node.setResources?.(doc.context.obj({}));
    for (const [n, m] of [['MediaBox', 0], ['CropBox', 0], ['BleedBox', slug], ['TrimBox', o]]) setBox(P, page, n, m, m, pw - 2 * m, ph - 2 * m);
    page.node.set(P.PDFName.of('Resources'), doc.context.obj({ XObject: xobjects(P, doc, imgs) }));
    let c = `q\n1 0 0 -1 ${f(o)} ${f(o + s.H)} cm\n${pdfPath(rectCmds(-BLEED, -BLEED, s.W + 2 * BLEED, s.H + 2 * BLEED))}W n\n${sceneOps(s)}Q\n`;
    if (marks) { c += 'q 0 0 0 RG 0.25 w\n'; const a = 2, b = slug - 2; // marks stop clear of the bleed
      for (const x of [o, o + s.W]) c += `${f(x)} ${a} m ${f(x)} ${b} l S\n${f(x)} ${f(ph - a)} m ${f(x)} ${f(ph - b)} l S\n`;
      for (const y of [o, o + s.H]) c += `${a} ${f(y)} m ${b} ${f(y)} l S\n${f(pw - a)} ${f(y)} m ${f(pw - b)} ${f(y)} l S\n`; c += 'Q\n'; }
    page.node.set(P.PDFName.of('Contents'), doc.context.register(doc.context.flateStream(c)));
  }
  return new Blob([await doc.save()], { type: 'application/pdf' });
}

// Home sheet: the arrangement for a paper size. Two by five when it fits, otherwise the most cards with a 1/4 in margin.
const PAPER = { letter: [612, 792], a4: [595.276, 841.89] }, EDGE = 17.9;
export function sheetPlan(W, H, paper) {
  const [a, b] = PAPER[paper], opts = [[a, b], [b, a]].map(([pw, ph]) => ({ pw, ph, cols: Math.floor((pw - 2 * EDGE) / W), rows: Math.floor((ph - 2 * EDGE) / H) }));
  const ten = opts.find(o => (o.cols >= 2 && o.rows >= 5 && W > H) || (o.cols >= 5 && o.rows >= 2 && W < H)), best = ten || opts.sort((x, y) => y.cols * y.rows - x.cols * x.rows)[0];
  const [cols, rows] = ten ? (W > H ? [2, 5] : [5, 2]) : [best.cols, best.rows], land = best.pw > best.ph;
  return { pw: best.pw, ph: best.ph, cols, rows, n: cols * rows, x: (best.pw - cols * W) / 2, y: (best.ph - rows * H) / 2, land, flip: land ? 'short' : 'long' };
}
export async function sheetPdf(scenes, assets, paper, { title, marks = true }) {
  const P = await pdfLib(), doc = await P.PDFDocument.create(); scenes = scenes.map(s => usable(s, assets)); doc.setTitle(title); doc.setCreator('Business Card Maker'); doc.setProducer('Business Card Maker');
  const imgs = await embed(doc, scenes, assets), { W, H } = scenes[0], p = sheetPlan(W, H, paper);
  for (const s of scenes) {
    const page = doc.addPage([p.pw, p.ph]), B = Math.min(BLEED, p.x - 2, p.y - 2);
    const form = doc.context.register(doc.context.flateStream(sceneOps(s), { Type: 'XObject', Subtype: 'Form', BBox: [-BLEED, -BLEED, W + BLEED, H + BLEED].map(f), Resources: { XObject: xobjects(P, doc, imgs) } }));
    page.node.set(P.PDFName.of('Resources'), doc.context.obj({ XObject: { Card: form } }));
    let c = '';
    for (let r = 0; r < p.rows; r++) for (let q = 0; q < p.cols; q++) { // outer cards keep their bleed; shared cuts have none
      const l = q ? 0 : B, t = r ? 0 : B, rt = q < p.cols - 1 ? 0 : B, bt = r < p.rows - 1 ? 0 : B;
      c += `q\n1 0 0 -1 ${f(p.x + q * W)} ${f(p.ph - p.y - r * H)} cm\n${pdfPath(rectCmds(-l, -t, W + l + rt, H + t + bt))}W n\n/Card Do\nQ\n`;
    }
    if (marks) { c += 'q 0.35 0.35 0.35 RG 0.3 w\n'; const g = B + 2, mx = Math.min(p.x - g, 14), my = Math.min(p.y - g, 14);
      for (let q = 0; q <= p.cols; q++) { const x = f(p.x + q * W); c += `${x} ${f(p.y - g)} m ${x} ${f(p.y - g - my)} l S\n${x} ${f(p.ph - p.y + g)} m ${x} ${f(p.ph - p.y + g + my)} l S\n`; }
      for (let r = 0; r <= p.rows; r++) { const y = f(p.y + r * H); c += `${f(p.x - g)} ${y} m ${f(p.x - g - mx)} ${y} l S\n${f(p.pw - p.x + g)} ${y} m ${f(p.pw - p.x + g + mx)} ${y} l S\n`; } c += 'Q\n'; }
    page.node.set(P.PDFName.of('Contents'), doc.context.register(doc.context.flateStream(c)));
  }
  const pref = doc.catalog.getOrCreateViewerPreferences(); pref.setPrintScaling(P.PrintScaling.None); pref.setDuplex(p.land ? P.Duplex.DuplexFlipShortEdge : P.Duplex.DuplexFlipLongEdge);
  return new Blob([await doc.save()], { type: 'application/pdf' });
}

// PNG with its print resolution written into the file (pHYs), so it opens at the real card size.
export async function pngAt(canvas, dpi) {
  const src = new Uint8Array(await (await toBlob(canvas)).arrayBuffer()), ppm = Math.round(dpi / 0.0254), ch = new Uint8Array(21), v = new DataView(ch.buffer);
  v.setUint32(0, 9); ch.set([0x70, 0x48, 0x59, 0x73], 4); v.setUint32(8, ppm); v.setUint32(12, ppm); ch[16] = 1;
  let c = ~0; for (let i = 4; i < 17; i++) { c ^= ch[i]; for (let k = 0; k < 8; k++) c = c & 1 ? (c >>> 1) ^ 0xedb88320 : c >>> 1; } v.setUint32(17, ~c >>> 0);
  return new Blob([src.subarray(0, 33), ch, src.subarray(33)], { type: 'image/png' });
}
