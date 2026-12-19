// Design Studio export engine: PNG, JPG, SVG, PDF (vector), ICO, ZIP and honest size tables.
// Pure: it never checks payment. The editor and the gate decide when these are called.
// Works in a plain page and inside a Shadow DOM (nothing here touches the DOM tree; scripts load into document.head).
import { VENDOR } from '../../vendor-url.js';
import { normalise, clamp } from './model.js';
import { renderSVG, parseDataUrl, gradientGeometry, buildScene, sceneToSVG, mmul, mapply, toCubicSegs, transformSegs, parsePath, segsToD } from './render.js';
import { isGradient, parseColor } from './model.js';

export const MAX_PIXELS = 64e6;
export const MAX_DIM = 16384;

// ---------------------------------------------------------------- script loading (pdf-lib and fflate load on demand)
function loadScript(src) {
  return new Promise((res, rej) => {
    const s = document.createElement('script'); s.src = src; s.async = true;
    s.onload = () => res(); s.onerror = () => rej(new Error('Could not load ' + src));
    document.head.append(s);
  });
}
// Some pages ship an AMD loader (define.amd); the UMD libraries would register there instead of on window.
async function loadGlobal(name, file) {
  if (globalThis[name]) return globalThis[name];
  const d = globalThis.define; try { globalThis.define = undefined; } catch (e) { /* ignore */ }
  try { await loadScript(VENDOR + file); } finally { try { globalThis.define = d; } catch (e) { /* ignore */ } }
  if (!globalThis[name]) throw new Error(name + ' did not load');
  return globalThis[name];
}
export const loadPdfLib = () => loadGlobal('PDFLib', 'pdf-lib.min.js');
export const loadFflate = () => loadGlobal('fflate', 'fflate.js');

// ---------------------------------------------------------------- sizes
const pageInches = p => p.page.unit === 'px' ? null : { w: p.page.w / 100, h: p.page.h / 100 };
// du -> pdf points
export const ptPerDu = project => project.page.unit === 'px' ? 0.75 : 0.72;
const defaultScale = p => p.page.unit === 'px' ? 1 : clamp((p.page.dpi || 300) / 100, 0.5, 6);
// Largest scale <= wanted that keeps pixels under maxPixels and each side under MAX_DIM.
export function capScale(p, scale, maxPixels = MAX_PIXELS) {
  const w = p.page.w, h = p.page.h;
  let s = scale > 0 ? scale : 1;
  const fits = k => Math.round(w * k) * Math.round(h * k) <= maxPixels && Math.round(w * k) <= MAX_DIM && Math.round(h * k) <= MAX_DIM;
  if (fits(s)) return s;
  s = Math.min(s * Math.sqrt(maxPixels / (w * h * s * s)), MAX_DIM / Math.max(w, h));
  for (let i = 0; i < 40 && !fits(s); i++) s *= 0.9995;
  return s;
}
// Honest pixel sizes for the export dialog: [{id,label,pxW,pxH,dpi,scale,capped}]
export function exportSizes(project, { maxPixels = MAX_PIXELS } = {}) {
  const p = normalise(project), out = [];
  const add = (id, label, want, dpi) => {
    const s = capScale(p, want, maxPixels);
    const pxW = Math.max(1, Math.round(p.page.w * s)), pxH = Math.max(1, Math.round(p.page.h * s));
    if (out.some(o => o.pxW === pxW && o.pxH === pxH)) return;
    out.push({ id, label: `${label} (${pxW} x ${pxH} px)`, base: label, pxW, pxH, dpi: dpi || Math.round(s * 100), scale: s, capped: s < want - 1e-6 });
  };
  if (p.page.unit === 'px') {
    add('1x', 'Standard', 1, 96); add('2x', 'Large 2x', 2, 192); add('4x', 'Extra large 4x', 4, 384);
    if (p.tool === 'sticker') add('512', 'Sticker 512', 512 / p.page.w, 96);
  } else {
    add('screen', 'Screen 96 dpi', .96, 96); add('d150', 'Print 150 dpi', 1.5, 150); add('d300', 'Print 300 dpi', 3, 300);
    if (p.page.dpi > 300) add('dmax', `Print ${p.page.dpi} dpi`, p.page.dpi / 100, p.page.dpi);
  }
  const inch = pageInches(p);
  if (inch) for (const o of out) { o.dpi = Math.round(o.pxW / inch.w); if (o.capped) o.label = `${o.base.replace(/ \d+ dpi$/, '')} reduced to ${o.dpi} dpi (${o.pxW} x ${o.pxH} px)`; }
  return out;
}

// ---------------------------------------------------------------- raster output
const canvasFor = (w, h) => typeof document !== 'undefined' ? Object.assign(document.createElement('canvas'), { width: w, height: h }) : new OffscreenCanvas(w, h);
const canvasToBlob = (c, type, q) => c.convertToBlob ? c.convertToBlob({ type, quality: q }) : new Promise((res, rej) => c.toBlob(b => b ? res(b) : rej(new Error('The picture could not be encoded (too large for this browser?).')), type, q));
function loadImage(url) {
  return new Promise((res, rej) => { const i = new Image(); i.decoding = 'async'; i.onload = () => res(i); i.onerror = () => rej(new Error('The design could not be drawn to a picture.')); i.src = url; });
}
// SVG string -> canvas of exactly w x h pixels
async function svgToCanvas(svg, w, h, bg) {
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }));
  try {
    const img = await loadImage(url);
    const c = canvasFor(w, h), ctx = c.getContext('2d');
    if (bg) { ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h); }
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, w, h);
    return c;
  } finally { URL.revokeObjectURL(url); }
}
async function rasterize(project, o, type, quality, matte) {
  const p = normalise(project);
  const scale = capScale(p, o.scale || defaultScale(p), o.maxPixels || MAX_PIXELS);
  const r = await renderSVG(p, { scale, transparent: !!o.transparent && type === 'image/png', bleed: o.bleed, cropMarks: o.cropMarks, only: o.only, crop: o.crop, bgOnly: o.bgOnly });
  const c = await svgToCanvas(r.svg, r.width, r.height, matte);
  const blob = await canvasToBlob(c, type, quality);
  blob.warnings = r.warnings; blob.pxW = r.width; blob.pxH = r.height; blob.scale = scale;
  return blob;
}
export const toPNG = (project, o = {}) => rasterize(project, o, 'image/png');
export const toJPG = (project, o = {}) => rasterize(project, o, 'image/jpeg', clamp(o.quality ?? .92, .1, 1), o.matte || '#ffffff');

// ---------------------------------------------------------------- SVG
export async function toSVG(project, opts = {}) {
  const r = await renderSVG(project, { outlines: true, scale: 1, ...opts });
  const p = normalise(project);
  const title = String(p.name || 'Design').replace(/[<&>]/g, '');
  const svg = `<?xml version="1.0" encoding="UTF-8"?>\n` + r.svg.replace('>', `><title>${title}</title>`);
  // widths in du are fine for vector use; keep the pixel size from scale
  const blob = new Blob([svg], { type: 'image/svg+xml' });
  const warnings = [...r.warnings];
  if (/<text\b/.test(r.svg)) warnings.push('Some text uses a system font, so it may look different on another computer.');
  blob.warnings = warnings;
  return blob;
}

// ---------------------------------------------------------------- ICO (PNG-compressed entries)
const u8 = async b => b instanceof Uint8Array ? b : b instanceof Blob ? new Uint8Array(await b.arrayBuffer()) : typeof b === 'string' ? new TextEncoder().encode(b) : new Uint8Array(b);
export async function toICO(pngs) {
  const list = [];
  for (const b of pngs || []) {
    const d = await u8(b);
    if (d.length < 24 || d[0] !== 0x89 || d[1] !== 0x50) throw new Error('toICO needs PNG pictures.');
    const dv = new DataView(d.buffer, d.byteOffset, d.byteLength);
    list.push({ d, w: dv.getUint32(16), h: dv.getUint32(20) });
  }
  if (!list.length) throw new Error('toICO needs at least one picture.');
  list.sort((a, b) => a.w - b.w);
  const head = 6 + 16 * list.length, total = head + list.reduce((s, i) => s + i.d.length, 0);
  const out = new Uint8Array(total), dv = new DataView(out.buffer);
  dv.setUint16(0, 0, true); dv.setUint16(2, 1, true); dv.setUint16(4, list.length, true);
  let off = head;
  list.forEach((it, i) => {
    const e = 6 + i * 16;
    out[e] = it.w >= 256 ? 0 : it.w; out[e + 1] = it.h >= 256 ? 0 : it.h; out[e + 2] = 0; out[e + 3] = 0;
    dv.setUint16(e + 4, 1, true); dv.setUint16(e + 6, 32, true); dv.setUint32(e + 8, it.d.length, true); dv.setUint32(e + 12, off, true);
    out.set(it.d, off); off += it.d.length;
  });
  return new Blob([out], { type: 'image/x-icon' });
}

// ---------------------------------------------------------------- ZIP
export async function zip(files) {
  const f = await loadFflate();
  const data = {};
  for (const [name, v] of Object.entries(files || {})) {
    const bytes = await u8(v);
    const stored = /\.(png|jpe?g|webp|zip|pdf|ico)$/i.test(name);
    data[name] = [bytes, { level: stored ? 0 : 6 }];
  }
  return new Blob([f.zipSync(data)], { type: 'application/zip' });
}

// ---------------------------------------------------------------- PDF
const hexRgb = c => { const p = parseColor(typeof c === 'string' ? c : '#000000'); return [p.r / 255, p.g / 255, p.b / 255, p.a]; };
// Does this node (or a child) need pixels instead of vector operators?
const opaqueStops = g => g.stops.every(s => parseColor(s[1]).a >= 0.999);
function needsRaster(n) {
  if (n.shadow && (n.shadow.blur > 0 || n.shadow.x || n.shadow.y)) return true;
  if (n.blend && n.blend !== 'normal' && n.kids.length) return true;
  if (n.opacity < 1 && n.kids.length) return true;
  if (n.opacity < 1 && n.type !== 'icon' && n.type !== 'qr') { // overlapping parts would show through each other
    const parts = n.prims.reduce((s, p) => s + (p.t === 'p' ? (p.fill ? 1 : 0) + (p.stroke ? 1 : 0) : 1), 0);
    if (parts > 1) return true;
  }
  for (const p of n.prims) {
    if (p.t === 't') return true;
    if (p.t === 'p' && ((isGradient(p.fill) && !opaqueStops(p.fill)) || (p.stroke && isGradient(p.stroke.color)))) return true;
    if (p.t === 'i' && p.filter) return true;
  }
  return n.kids.some(needsRaster);
}
const detMatScale = m => Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2])) || 1;

async function imageBytesFor(href) {
  const m = parseDataUrl(href);
  if (m && m.b64 && /^image\/(png|jpe?g)$/.test(m.mime)) {
    const s = atob(m.body); const u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
    return { bytes: u, kind: /png/.test(m.mime) ? 'png' : 'jpg' };
  }
  // anything else (webp, gif, svg): draw it to a canvas and keep the pixels as PNG
  const img = await loadImage(href);
  const w = img.naturalWidth || 512, h = img.naturalHeight || 512, k = Math.min(1, 4096 / Math.max(w, h));
  const c = canvasFor(Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k)));
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  const b = await canvasToBlob(c, 'image/png');
  return { bytes: new Uint8Array(await b.arrayBuffer()), kind: 'png' };
}

const RASTER_NOTE = 'An element with a shadow, gradient, blend or system font was placed as a high resolution picture inside the PDF.';
export async function toPDF(project, opts = {}) {
  const P = await loadPdfLib();
  const p = normalise(project);
  const vector = opts.vector !== false;
  let bleed = opts.bleed === undefined ? (p.page.bleed || 0) : opts.bleed === true ? (p.page.bleed || 12.5) : (+opts.bleed || 0);
  const cropMarks = !!opts.cropMarks;
  const scene = await buildScene(p, { bleed, cropMarks });
  const warnings = [...scene.warnings];
  const k = ptPerDu(p), v = scene.view;
  const Wpt = v.w * k, Hpt = v.h * k;
  const doc = await P.PDFDocument.create();
  doc.setTitle(p.name || 'Design'); doc.setProducer('Ecom Swift Design Studio'); doc.setCreator('Ecom Swift LLC');
  const page = doc.addPage([Wpt, Hpt]);
  const base = [k, 0, 0, -k, -v.x * k, (v.y + v.h) * k]; // du (y down) -> pt (y up)
  if (scene.bleed > 0 || cropMarks) {
    const sl = scene.slug;
    page.setTrimBox(sl * k, sl * k, scene.page.w * k, scene.page.h * k);
    page.setBleedBox((sl - scene.bleed) * k, (sl - scene.bleed) * k, (scene.page.w + 2 * scene.bleed) * k, (scene.page.h + 2 * scene.bleed) * k);
  }
  const gsCache = new Map(), imgCache = new Map();
  const BM = { multiply: 'Multiply', screen: 'Screen', overlay: 'Overlay', darken: 'Darken', lighten: 'Lighten', 'color-dodge': 'ColorDodge', 'color-burn': 'ColorBurn', 'hard-light': 'HardLight', 'soft-light': 'SoftLight', difference: 'Difference', exclusion: 'Exclusion' };
  const gsName = (fa, sa, blend) => {
    const bm = BM[blend] || 'Normal', key = fa.toFixed(3) + '|' + sa.toFixed(3) + '|' + bm;
    let n = gsCache.get(key);
    if (!n) { const ref = doc.context.register(doc.context.obj({ Type: 'ExtGState', ca: fa, CA: sa, BM: P.PDFName.of(bm) })); n = page.node.newExtGState('GS', ref); gsCache.set(key, n); }
    return n;
  };
  // axial / radial shading (opaque stops) -> resource name for the `sh` operator
  let shN = 0;
  const shadingFor = (paint, box, m) => {
    const g = gradientGeometry(paint, box);
    let stops = paint.stops.map(([o, c]) => [clamp(o, 0, 1), hexRgb(c)]);
    if (stops[0][0] > 0) stops.unshift([0, stops[0][1]]);
    if (stops[stops.length - 1][0] < 1) stops.push([1, stops[stops.length - 1][1]]);
    const fn = (c0, c1) => doc.context.obj({ FunctionType: 2, Domain: [0, 1], C0: c0.slice(0, 3), C1: c1.slice(0, 3), N: 1 });
    let func;
    if (stops.length === 2) func = fn(stops[0][1], stops[1][1]);
    else {
      const fns = [], bounds = [], enc = [];
      for (let i = 0; i < stops.length - 1; i++) { fns.push(fn(stops[i][1], stops[i + 1][1])); enc.push(0, 1); if (i > 0) bounds.push(Math.min(1, Math.max(stops[i][0], (bounds[bounds.length - 1] || 0) + 1e-6))); }
      func = doc.context.obj({ FunctionType: 3, Domain: [0, 1], Functions: fns, Bounds: bounds, Encode: enc });
    }
    let dict;
    if (g.type === 'linear') { const a = mapply(m, g.x1, g.y1), b = mapply(m, g.x2, g.y2); dict = { ShadingType: 2, ColorSpace: P.PDFName.of('DeviceRGB'), Coords: [a[0], a[1], b[0], b[1]], Function: func, Extend: [true, true] }; }
    else { const c = mapply(m, g.cx, g.cy); dict = { ShadingType: 3, ColorSpace: P.PDFName.of('DeviceRGB'), Coords: [c[0], c[1], 0, c[0], c[1], g.r * detMatScale(m)], Function: func, Extend: [true, true] }; }
    const ref = doc.context.register(doc.context.obj(dict));
    const res = page.node.Resources();
    let sd = res.lookupMaybe(P.PDFName.of('Shading'), P.PDFDict);
    if (!sd) { sd = doc.context.obj({}); res.set(P.PDFName.of('Shading'), sd); }
    const name = P.PDFName.of('Sh' + (++shN)); sd.set(name, ref);
    return name;
  };
  const emit = (...ops) => page.pushOperators(...ops);
  const pathOps = (segs, m) => {
    const ops = []; let sx = 0, sy = 0, open = false;
    for (const s of toCubicSegs(transformSegs(segs, m))) {
      if (s[0] === 'M') { ops.push(P.moveTo(s[1], s[2])); sx = s[1]; sy = s[2]; open = true; }
      else if (s[0] === 'Z') { ops.push(P.closePath()); open = false; }
      else {
        if (!open) { ops.push(P.moveTo(sx, sy)); open = true; }
        if (s[0] === 'L') ops.push(P.lineTo(s[1], s[2])); else ops.push(P.appendBezierCurve(s[1], s[2], s[3], s[4], s[5], s[6]));
      }
    }
    return ops;
  };
  const capMap = { butt: 0, round: 1, square: 2 }, joinMap = { miter: 0, round: 1, bevel: 2 };
  function drawPath(prim, m, opacity, blend) {
    const segs = prim.segs || parsePath(prim.d);
    if (!segs.length) return;
    const grad = isGradient(prim.fill);
    const fill = prim.fill && !grad ? hexRgb(prim.fill) : null, st = prim.stroke ? hexRgb(prim.stroke.color) : null;
    if (!fill && !st && !grad) return;
    const fa = (fill ? fill[3] : 1) * opacity, sa = (st ? st[3] : 1) * opacity;
    const head = [P.pushGraphicsState()];
    if (fa < 1 || sa < 1 || (blend && blend !== 'normal')) head.push(P.setGraphicsState(gsName(fa, sa, blend)));
    if (fill) head.push(P.setFillingRgbColor(fill[0], fill[1], fill[2]));
    if (st) {
      head.push(P.setStrokingRgbColor(st[0], st[1], st[2]), P.setLineWidth(Math.max(0.01, prim.stroke.w * detMatScale(m))), P.setLineCap(capMap[prim.stroke.cap] || 0), P.setLineJoin(joinMap[prim.stroke.join] || 0));
      if (prim.stroke.dash) { const sc = detMatScale(m); head.push(P.setDashPattern(prim.stroke.dash.map(x => x * sc), 0)); }
    }
    emit(...head);
    if (grad) { // clip to the shape, then paint the shading through it
      const sh = shadingFor(prim.fill, prim.box, m);
      emit(P.pushGraphicsState(), ...pathOps(segs, m), prim.rule === 'evenodd' ? P.clipEvenOdd() : P.clip(), P.endPath(), P.PDFOperator.of('sh', [sh]), P.popGraphicsState());
      if (st) emit(...pathOps(segs, m), P.stroke());
    } else if (fill && st) { emit(...pathOps(segs, m), prim.rule === 'evenodd' ? P.fillEvenOdd() : P.fill()); emit(...pathOps(segs, m), P.stroke()); }
    else if (fill) emit(...pathOps(segs, m), prim.rule === 'evenodd' ? P.fillEvenOdd() : P.fill());
    else emit(...pathOps(segs, m), P.stroke());
    emit(P.popGraphicsState());
  }
  async function drawImagePrim(prim, m, opacity, blend) {
    let emb = imgCache.get(prim.href);
    if (!emb) {
      const { bytes, kind } = await imageBytesFor(prim.href);
      emb = kind === 'png' ? await doc.embedPng(bytes) : await doc.embedJpg(bytes);
      imgCache.set(prim.href, emb);
    }
    const head = [P.pushGraphicsState()];
    if (opacity < 1 || (blend && blend !== 'normal')) head.push(P.setGraphicsState(gsName(opacity, opacity, blend)));
    emit(...head, ...pathOps(prim.clip, m), P.clip(), P.endPath());
    const l = mmul(m, [prim.w, 0, 0, -prim.h, prim.x, prim.y + prim.h]); // unit square (y up) -> image rect (du, y down) -> pt
    emit(P.concatTransformationMatrix(l[0], l[1], l[2], l[3], l[4], l[5]));
    page.drawImage(emb, { x: 0, y: 0, width: 1, height: 1 });
    emit(P.popGraphicsState());
  }
  async function drawNode(n, parentM, top) {
    let m = mmul(parentM, n.m); if (n.inner) m = mmul(m, n.inner);
    for (const pr of n.prims) {
      if (pr.t === 'p') drawPath(pr, m, n.opacity, n.blend); else if (pr.t === 'i') await drawImagePrim(pr, m, n.opacity, n.blend);
    }
    for (const kid of n.kids) await drawNode(kid, m, top);
  }
  // raster fallback for one top-level element: render only it, crop to its bounds, embed as PNG
  async function drawRaster(n) {
    const r = n.rbox, sh = n.shadow;
    const pad = 4 + (sh ? sh.blur * 1.6 + Math.abs(sh.x) + Math.abs(sh.y) : 0);
    const crop = { x: r.x - pad, y: r.y - pad, w: r.w + 2 * pad, h: r.h + 2 * pad };
    const want = p.page.unit === 'px' ? 2 : 3;
    const s = Math.min(want, Math.sqrt(20e6 / Math.max(1, crop.w * crop.h)), MAX_DIM / Math.max(crop.w, crop.h));
    const png = await rasterize(p, { scale: s, transparent: true, only: [n.id], crop, maxPixels: 64e6 }, 'image/png');
    const emb = await doc.embedPng(new Uint8Array(await png.arrayBuffer()));
    const q = mapply(base, crop.x, crop.y + crop.h); // bottom-left in pt
    if (n.opacity < 1) { /* opacity is already baked into the raster */ }
    page.drawImage(emb, { x: q[0], y: q[1], width: crop.w * k, height: crop.h * k });
    if (!warnings.includes(RASTER_NOTE)) warnings.push(RASTER_NOTE);
  }
  if (!vector) {
    const png = await rasterize(p, { scale: Math.min(p.page.unit === 'px' ? 2 : 3, capScale(p, 3)), bleed, cropMarks }, 'image/png');
    const emb = await doc.embedPng(new Uint8Array(await png.arrayBuffer()));
    page.drawImage(emb, { x: 0, y: 0, width: Wpt, height: Hpt });
  } else {
    if (scene.bg) for (const pr of scene.bg) { if (pr.t === 'p' && !(isGradient(pr.fill) && !opaqueStops(pr.fill))) drawPath(pr, base, 1); else if (pr.t === 'i') await drawImagePrim(pr, base, 1); else await drawBgRaster(); }
    // clip elements to the bleed box when marks are drawn in a larger slug area
    if (scene.slug > scene.bleed) {
      const b = scene.bleed, w = scene.page.w, h = scene.page.h;
      emit(P.pushGraphicsState(), ...pathOps([['M', -b, -b], ['L', w + b, -b], ['L', w + b, h + b], ['L', -b, h + b], ['Z']], base), P.clip(), P.endPath());
    }
    for (const n of scene.items) { if (needsRaster(n)) await drawRaster(n); else await drawNode(n, base, n); }
    if (scene.slug > scene.bleed) emit(P.popGraphicsState());
  }
  async function drawBgRaster() {
    // gradient page background: place it as one picture covering the page and bleed
    const sc = Math.min(p.page.unit === 'px' ? 1.5 : 2, capScale(p, 2));
    const png = await rasterize(p, { scale: sc, bleed: scene.bleed, bgOnly: true }, 'image/png');
    const emb = await doc.embedPng(new Uint8Array(await png.arrayBuffer()));
    const b = scene.bleed, q = mapply(base, -b, p.page.h + b);
    page.drawImage(emb, { x: q[0], y: q[1], width: (p.page.w + 2 * b) * k, height: (p.page.h + 2 * b) * k });
  }
  if (scene.marks) {
    const segs = scene.marks;
    emit(P.pushGraphicsState(), P.setStrokingRgbColor(0, 0, 0), P.setLineWidth(0.5), ...pathOps(segs, base), P.stroke(), P.popGraphicsState());
  }
  const bytes = await doc.save();
  const blob = new Blob([bytes], { type: 'application/pdf' });
  blob.warnings = warnings;
  return blob;
}

export { renderSVG };
