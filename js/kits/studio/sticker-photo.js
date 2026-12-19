// Design Studio: Meme and Sticker Maker, photo engine.
// Reads uploads safely (type, size, corrupt files, SVG, HEIC) and runs the cut-out / shape / die-cut pipeline on an image element.
// The settings live on the element (`el.sk`, plain JSON) so undo and redo stay consistent; the original picture lives in memory
// (`ORIG`, keyed by `sk.oid`) so every change is recomputed from the untouched photo instead of stacking on a processed copy.
import * as fx from './sticker-fx.js';
import { renderSVG } from './render.js';

export const SHAPES = [['none', 'Original'], ['circle', 'Circle'], ['rounded', 'Rounded'], ['squircle', 'Squircle'], ['star', 'Star'], ['heart', 'Heart'], ['hex', 'Hexagon']];
export const WORK = 1500;               // longest side kept of the original while editing
const K_MAX = 3;                         // never keep more than 3 picture pixels per design unit (speed)
const MAX_FILE = 25 * 1024 * 1024;
const MAX_MEGAPIXELS = 120;
const SHADOW = 'rgba(15,20,40,.30)';

export const defaultSk = () => ({ oid: '', cut: { on: false, tol: 26, feather: 1.5, mode: 'corners', pt: null }, shape: 'none', zoom: 1, px: 0, py: 0, out: { on: false, width: 14, color: '#FFFFFF', gap: 0, smooth: true, shadow: true, inner: false }, lastW: 0 });
export function getSk(el) {
  const d = defaultSk(), s = (el && el.sk) || {};
  return { ...d, ...s, cut: { ...d.cut, ...(s.cut || {}) }, out: { ...d.out, ...(s.out || {}) } };
}

const ORIG = new Map();
// A photo becomes the "original" that every later change is recomputed from. el = the element that shows it (for the scale).
export function baselineSk(orig, el) {
  const oid = 'o' + Math.random().toString(36).slice(2, 10); ORIG.set(oid, orig);
  const sk = { ...defaultSk(), oid };
  const s = el.fit === 'cover' ? Math.max(el.w / orig.width, el.h / orig.height) : Math.min(el.w / orig.width, el.h / orig.height);
  sk.lastW = Math.round(el.w / (s || 1)); // picture width (px) that matches el.w on the page
  return sk;
}
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const sleep = ms => new Promise(r => setTimeout(r, ms));

// ------------------------------------------------------------------ reading files with plain-English problems
export class PhotoError extends Error { constructor(msg) { super(msg); this.name = 'PhotoError'; this.userMessage = msg; } }
const humanSize = b => (b >= 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB');

export function checkFile(file) {
  if (!file) throw new PhotoError('Choose a picture first.');
  const name = String(file.name || ''), type = String(file.type || '').toLowerCase(), ext = (name.match(/\.([a-z0-9]+)$/i) || [])[1] || '';
  if (/heic|heif/.test(type) || /^(heic|heif)$/i.test(ext)) throw new PhotoError('HEIC photos from an iPhone cannot be opened in every browser. Save the photo as a JPG first (in Photos, choose Share, then Save as JPG), then add it again.');
  const isSvg = type === 'image/svg+xml' || /^svgz?$/i.test(ext);
  const okRaster = /^image\/(png|jpe?g|webp|gif|bmp|avif)$/.test(type) || /^(png|jpe?g|webp|gif|bmp|avif)$/i.test(ext);
  if (!isSvg && !okRaster) {
    const what = /pdf/.test(type) || /^pdf$/i.test(ext) ? 'a PDF' : /^video\//.test(type) ? 'a video' : /^(text|application)\//.test(type) ? 'not a picture' : 'not a picture type we can open';
    throw new PhotoError(`That file is ${what}. Choose a PNG, JPG, WebP or GIF picture (or an SVG drawing).`);
  }
  if (file.size > MAX_FILE) throw new PhotoError(`That picture is ${humanSize(file.size)}, which is more than the 25 MB limit. Shrink it or save it as a smaller JPG, then add it again.`);
  if (!file.size) throw new PhotoError('That file is empty. Choose a different picture.');
  return { svg: isSvg };
}

async function svgToCanvas(blob) {
  const url = URL.createObjectURL(blob);
  try {
    const img = new Image(); img.decoding = 'async';
    await new Promise((res, rej) => { img.onload = res; img.onerror = () => rej(new PhotoError('That SVG drawing could not be read. Open it in a drawing app and export it as a PNG, then add it again.')); img.src = url; });
    let w = img.naturalWidth || 0, h = img.naturalHeight || 0;
    if (!w || !h) { w = 1024; h = 1024; }
    const k = 1024 / Math.max(w, h), c = fx.makeCanvas(Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k)));
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return c;
  } finally { URL.revokeObjectURL(url); }
}

// File -> { canvas (<= WORK px), w, h (real size), name, svg }. Heavy decode happens off the main thread (createImageBitmap).
export async function readPhotoFile(file) {
  const { svg } = checkFile(file);
  const name = String(file.name || 'Photo').replace(/\.[^.]+$/, '').slice(0, 40) || 'Photo';
  await sleep(0);
  if (svg) { const c = await svgToCanvas(file); return { canvas: c, w: c.width, h: c.height, name, svg: true }; }
  let bmp;
  try { bmp = await createImageBitmap(file); }
  catch (e) {
    try { bmp = await fx.loadImage(file); } catch (e2) { throw new PhotoError('We could not open that file. It may be damaged, or it may not really be a picture. Try another one, or save it again as a PNG or JPG.'); }
  }
  const w = bmp.width, h = bmp.height;
  if (!w || !h) throw new PhotoError('That picture is empty. Choose a different one.');
  if ((w * h) / 1e6 > MAX_MEGAPIXELS) { bmp.close && bmp.close(); throw new PhotoError(`That picture is ${w} by ${h} pixels, which is too large to edit in a browser tab. Resize it to under 100 megapixels and try again.`); }
  const canvas = await fx.downscale(bmp, WORK);
  bmp.close && bmp.close();
  return { canvas, w, h, name, svg: false };
}

// Any image src (data URL, blob URL) -> canvas, via <img> so SVG works too.
export async function srcToCanvas(src, maxSide = WORK) {
  const img = new Image(); img.decoding = 'async';
  await new Promise((res, rej) => { img.onload = res; img.onerror = () => rej(new PhotoError('That picture could not be read.')); img.src = src; });
  let w = img.naturalWidth || 0, h = img.naturalHeight || 0;
  if (!w || !h) { w = 1024; h = 1024; }
  const k = Math.min(1, maxSide / Math.max(w, h)) || 1;
  const up = /^data:image\/svg|\.svg(\?|$)/i.test(src) ? Math.min(4, 1024 / Math.max(w, h)) : 1;
  const s = up > 1 ? up : k, c = fx.makeCanvas(Math.max(1, Math.round(w * s)), Math.max(1, Math.round(h * s)));
  const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(img, 0, 0, c.width, c.height);
  return c;
}

export const canvasToDataUrl = async (canvas, opts) => (await fx.encodeCanvas(canvas, { maxBytes: 2.6 * 1024 * 1024, ...opts }));

// ------------------------------------------------------------------ the pipeline
// canvas -> { canvas, k } where k = picture pixels per design unit of the page.
async function pipeline(orig, sk, k, page, o = {}) {
  let c = orig;
  if (sk.cut.on) {
    const pt = sk.cut.mode === 'pick' && sk.cut.pt ? { x: sk.cut.pt[0], y: sk.cut.pt[1], fraction: true } : undefined;
    c = await fx.removeBackground(c, { tolerance: sk.cut.tol, feather: sk.cut.feather, mode: pt ? 'pick' : 'corners', point: pt, maxSide: WORK });
    if (c.removed !== undefined && c.removed < c.width * c.height * 0.003) throw new PhotoError('We could not find a background to remove. Try Pick a colour and click the background, or raise the tolerance.');
    const t = fx.trimTransparent(c, { padding: 2 });
    if (!t.trim || !t.trim.w) throw new PhotoError('Nothing was left after removing the background. Lower the tolerance, or use Pick a colour and click only the background.');
    c = t;
  }
  if (sk.shape !== 'none') {
    const side = Math.max(32, Math.min(WORK, Math.min(c.width, c.height)));
    c = fx.cropToShape(c, sk.shape, { size: side, zoom: sk.zoom, x: sk.px, y: sk.py });
  }
  // size on the page
  if (o.fit) { // first run for a new photo: fit inside the page, leaving room for the outline
    const pad = sk.out.on ? sk.out.width + sk.out.gap + 8 : 0, m = Math.min(page.w, page.h) * 0.05;
    const availW = Math.max(40, page.w - 2 * (m + pad)), availH = Math.max(40, page.h - 2 * (m + pad));
    k = Math.max(c.width / availW, c.height / availH);
  }
  if (k > K_MAX) { // far more pixels than the screen needs: shrink first, it makes every later step faster
    const f = K_MAX / k, nw = Math.max(16, Math.round(c.width * f)), nh = Math.max(16, Math.round(c.height * f));
    const tmp = fx.makeCanvas(nw, nh), x = tmp.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(c, 0, 0, nw, nh);
    c = tmp; k = K_MAX;
  }
  if (sk.out.on) {
    const w = Math.max(1, Math.round(sk.out.width * k)), gap = Math.round(sk.out.gap * k);
    c = await fx.dieCutOutline(c, {
      width: w, gap, color: sk.out.color, smooth: sk.out.smooth ? Math.max(2, Math.round(w * 0.35)) : false,
      shadow: sk.out.shadow ? { blur: 4 * k, y: 3 * k, color: SHADOW } : false,
      inner: sk.out.inner ? { width: Math.max(1, 1.2 * k), color: '#C9D0E4', inset: Math.max(3, w * 0.3) } : null,
    });
  }
  return { canvas: c, k };
}

// ------------------------------------------------------------------ engine bound to a studio api
export function createPhotoEngine(api) {
  let token = 0, busy = false;
  const L = new Set();
  const emit = (state, msg) => { for (const f of [...L]) { try { f(state, msg); } catch (e) { console.error(e); } } };
  const elOf = id => api.project().els.find(e => e.id === id && e.type === 'image');
  const page = () => api.project().page;

  async function ensureOrig(el) {
    const sk = getSk(el);
    if (sk.oid && ORIG.has(sk.oid)) return { orig: ORIG.get(sk.oid), sk, fresh: false };
    const orig = await srcToCanvas(el.src);
    return { orig, sk: baselineSk(orig, el), fresh: true };
  }
  async function hasOriginal(el) { const sk = getSk(el); return !!(sk.oid && ORIG.has(sk.oid)); }

  // mutate(sk) edits the settings; o.fit fits the result inside the page; o.keepBox keeps the picture box
  async function apply(id, mutate, o = {}) {
    const el0 = elOf(id); if (!el0) return null;
    const my = ++token; busy = true; emit('busy', o.label || 'Working on your picture...');
    try {
      const { orig, sk } = await ensureOrig(el0);
      if (my !== token) return null;
      if (mutate) mutate(sk);
      const el = elOf(id); if (!el) { emit('idle'); return null; }
      const k0 = sk.lastW ? sk.lastW / el.w : orig.width / el.w;
      const { canvas, k } = await pipeline(orig, sk, k0, page(), { fit: !!o.fit });
      if (my !== token) return null;
      const enc = await canvasToDataUrl(canvas, { format: 'png' });
      if (my !== token) return null;
      const kk = k * (enc.w / canvas.width);
      sk.lastW = enc.w;
      const out = { dataUrl: enc.dataUrl, w: enc.w / kk, h: enc.h / kk };
      api.update(p => {
        const e = p.els.find(x => x.id === id); if (!e) return false;
        const cx = o.fit ? p.page.w / 2 : e.x + e.w / 2, cy = o.fit ? p.page.h / 2 : e.y + e.h / 2;
        e.src = out.dataUrl; e.fit = 'contain'; e.mask = 'none'; e.w = out.w; e.h = out.h; e.x = cx - out.w / 2; e.y = cy - out.h / 2; e.sk = sk;
        e.fx = { x: 0, y: 0, zoom: 1 };
      }, { ids: [id], coalesce: o.coalesce ? 'sk' + id : undefined });
      emit('idle'); return sk;
    } catch (e) {
      if (my === token) { emit('error', e && e.userMessage ? e.userMessage : 'That picture could not be processed. Try a smaller or simpler picture.'); if (!(e instanceof PhotoError)) console.error(e); }
      return null;
    } finally { if (my === token) busy = false; }
  }

  // back to the untouched photo
  async function reset(id) {
    const el = elOf(id); if (!el) return;
    const sk = getSk(el);
    if (!sk.oid || !ORIG.has(sk.oid)) { emit('error', 'The original photo is no longer in memory. Use Undo, or add the photo again.'); return; }
    return apply(id, s => { Object.assign(s, { cut: { ...defaultSk().cut }, shape: 'none', zoom: 1, px: 0, py: 0, out: { ...defaultSk().out } }); }, { label: 'Restoring your photo...' });
  }
  const cancel = () => { token++; busy = false; emit('idle'); };
  return { apply, reset, cancel, hasOriginal, getSk, on: f => { L.add(f); return () => L.delete(f); }, get busy() { return busy; }, preview: async id => { const el = elOf(id); if (!el) return null; try { return (await ensureOrig(el)).orig; } catch (e) { return null; } } };
}

// ------------------------------------------------------------------ vector sticker edge: a die-cut backing under the whole design
export const EDGE_NAME = 'Die-cut edge (automatic)';
export async function renderEdge(project, opts) {
  const p = JSON.parse(JSON.stringify(project));
  p.els = p.els.filter(e => !(e.sk && e.sk.edge));
  if (!p.els.some(e => !e.hidden)) return null;
  const scale = Math.max(1, Math.min(2, 1024 / Math.max(p.page.w, p.page.h)));
  const out = await renderSVG(p, { scale, transparent: true });
  const url = URL.createObjectURL(new Blob([out.svg], { type: 'image/svg+xml' }));
  try {
    const img = new Image(); img.decoding = 'async';
    await new Promise((res, rej) => { img.onload = res; img.onerror = () => rej(new Error('draw')); img.src = url; });
    const art = fx.makeCanvas(Math.round(p.page.w * scale), Math.round(p.page.h * scale));
    art.getContext('2d').drawImage(img, 0, 0, art.width, art.height);
    const w = Math.max(1, Math.round(opts.width * scale)), gap = Math.round((opts.gap || 0) * scale);
    const cut = await fx.dieCutOutline(art, { width: w, gap, color: opts.color, smooth: w > 3 ? Math.max(2, Math.round(w * 0.35)) : false, shadow: opts.shadow ? { blur: 4 * scale, y: 3 * scale, color: SHADOW } : false, holeMax: 0.04 });
    // keep only the border: the live vector art stays editable on top
    const c = cut.getContext('2d'); c.globalCompositeOperation = 'destination-out'; c.drawImage(art, cut.cut.pad, cut.cut.pad);
    const enc = await canvasToDataUrl(cut, { format: 'png' });
    const pad = cut.cut.pad / scale;
    return { dataUrl: enc.dataUrl, x: -pad, y: -pad, w: cut.width / scale, h: cut.height / scale, pad };
  } finally { URL.revokeObjectURL(url); }
}
