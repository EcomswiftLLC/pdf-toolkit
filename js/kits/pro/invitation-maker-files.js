// Vector PDF, PNG and JPG files for the invitation and certificate makers. Artwork shared by many pages is stored once.
import { pdfLib, toBlob, canvasOf, userError } from './lib.js';
import { BLEED, paint, rectC } from './invitation-maker-scene.js';

const f = v => Math.round(v * 100) / 100 + 0, f3 = v => +v.toFixed(4);
const rgb = hex => { const n = parseInt(hex.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255].map(v => +(v / 255).toFixed(4)).join(' '); };
function path(cmds) {
  const s = []; let x = 0, y = 0;
  for (const c of cmds) {
    if (c[0] === 'Z') { s.push('h'); continue; }
    if (c[0] === 'M') s.push(`${f(c[1])} ${f(c[2])} m`); else if (c[0] === 'L') s.push(`${f(c[1])} ${f(c[2])} l`);
    else if (c[0] === 'Q') s.push(`${f(x + 2 / 3 * (c[1] - x))} ${f(y + 2 / 3 * (c[2] - y))} ${f(c[3] + 2 / 3 * (c[1] - c[3]))} ${f(c[4] + 2 / 3 * (c[2] - c[4]))} ${f(c[3])} ${f(c[4])} c`);
    else s.push(`${f(c[1])} ${f(c[2])} ${f(c[3])} ${f(c[4])} ${f(c[5])} ${f(c[6])} c`);
    x = c[c.length - 2]; y = c[c.length - 1];
  }
  return s.join('\n') + '\n';
}
const gsName = a => 'A' + Math.round(a * 100), imName = k => 'Im' + [...k].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7).toString(36);
const opStr = o => {
  let s = o.fill ? `${rgb(o.fill)} rg\n${path(o.cmds)}f\n` : o.stroke ? `${rgb(o.stroke)} RG\n${f3(o.lw)} w\n[${(o.dash || []).map(f).join(' ')}] 0 d\n${path(o.cmds)}S\n` : `q\n${path(o.cmds)}W n\n${f(o.w)} 0 0 ${f(-o.h)} ${f(o.x)} ${f(o.y + o.h)} cm\n/${imName(o.key)} Do\nQ\n`;
  if (o.a !== undefined) s = `q\n/${gsName(o.a)} gs\n${s}Q\n`; return s;
};

// maker: keeps compressed artwork and pictures between documents, so a batch of single files stays quick
export async function pdfMaker(assets) {
  const P = await pdfLib(), N = P.PDFName, packed = new Map(), pics = new Map();
  const opaque = c => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; for (let i = 3; i < d.length; i += 4) if (d[i] !== 255) return false; return true; };
  async function picture(key) {
    if (pics.has(key)) return pics.get(key); const c = assets[key]; let v = null;
    if (c && opaque(c)) v = { w: c.width, h: c.height, jpg: new Uint8Array(await (await toBlob(c, 'image/jpeg', 0.93)).arrayBuffer()) };
    else if (c) { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, n = c.width * c.height, col = new Uint8Array(n * 3), al = new Uint8Array(n); for (let i = 0; i < n; i++) { col[i * 3] = d[i * 4]; col[i * 3 + 1] = d[i * 4 + 1]; col[i * 3 + 2] = d[i * 4 + 2]; al[i] = d[i * 4 + 3]; } v = { w: c.width, h: c.height, col, al }; }
    pics.set(key, v); return v;
  }
  async function book({ title, creator, trueSize = true }) {
    const doc = await P.PDFDocument.create(), X = doc.context, forms = new Map(), res = X.obj({}), xo = X.obj({}), gs = X.obj({}), done = new Set(); let nForm = 0;
    doc.setTitle(title); doc.setCreator(creator); doc.setProducer(creator); res.set(N.of('XObject'), xo); res.set(N.of('ExtGState'), gs); const resRef = X.register(res);
    if (trueSize) doc.catalog.getOrCreateViewerPreferences().setPrintScaling(P.PrintScaling.None);
    const squeeze = (data, dict) => { let b = packed.get(data); if (!b) { b = X.flateStream(data).contents; packed.set(data, b); } return P.PDFRawStream.of(X.obj({ ...dict, Filter: 'FlateDecode' }), b); };
    async function need(scene) {
      for (const o of scene.ops) {
        if (o.a !== undefined && !done.has(gsName(o.a))) { done.add(gsName(o.a)); gs.set(N.of(gsName(o.a)), X.obj({ Type: 'ExtGState', ca: f3(o.a), CA: f3(o.a) })); }
        if (o.key && !done.has(o.key)) {
          done.add(o.key); const p = await picture(o.key); if (!p) continue; const base = { Type: 'XObject', Subtype: 'Image', Width: p.w, Height: p.h, BitsPerComponent: 8 };
          const im = p.jpg ? P.PDFRawStream.of(X.obj({ ...base, ColorSpace: 'DeviceRGB', Filter: 'DCTDecode' }), p.jpg) : squeeze(p.col, { ...base, ColorSpace: 'DeviceRGB', SMask: X.register(squeeze(p.al, { ...base, ColorSpace: 'DeviceGray' })) });
          xo.set(N.of(imName(o.key)), X.register(im));
        }
      }
    }
    // operators for one scene in its own space; runs of artwork become shared forms
    function body(scene) {
      let out = '', run = ''; const box = [-BLEED, -BLEED, scene.W + BLEED, scene.H + BLEED].map(f);
      const flush = () => { if (!run) return; if (run.length < 3000) { out += run; run = ''; return; } const k = box.join() + run; let n = forms.get(k); if (!n) { n = 'F' + (++nForm); forms.set(k, n); xo.set(N.of(n), X.register(squeeze(run, { Type: 'XObject', Subtype: 'Form', BBox: box, Resources: resRef }))); } out += `/${n} Do\n`; run = ''; };
      let was = ''; // artwork, wording that repeats (s) and personal wording are kept apart so the first two can be shared
      for (const o of scene.ops) { if (o.key && !assets[o.key]) continue; const c = o.t ? (o.s ? 's' : 'd') : 'a'; if (c !== was || o.cut) { flush(); was = c; } if (c === 'd') out += opStr(o); else run += opStr(o); } flush(); return '1 J 1 j\n' + out;
    }
    // places: [{ scene, x, y (top left in points from the top left of the sheet), clip: [l,t,r,b] bleed kept on each side, s: scale }]
    async function page(pw, ph, places, { boxes, extra = '' } = {}) {
      const pg = doc.addPage([pw, ph]); let c = '';
      for (const p of places) { await need(p.scene); const { W, H } = p.scene, [l, t, r, b] = p.clip || [0, 0, 0, 0], s = p.s || 1; c += `q\n${f3(s)} 0 0 ${f3(-s)} ${f3(p.x)} ${f3(ph - p.y)} cm\n${path(rectC(-l, -t, W + l + r, H + t + b))}W n\n${body(p.scene)}Q\n`; }
      pg.node.set(N.of('Resources'), resRef); pg.node.set(N.of('Contents'), X.register(X.flateStream(c + extra)));
      if (boxes) for (const [n, m] of boxes) pg.node.set(N.of(n), X.obj([m, m, pw - m, ph - m].map(f3)));
    }
    return { doc, page, save: async () => new Blob([await doc.save()], { type: 'application/pdf' }) };
  }
  return { book };
}

// one page at its finished size, with bleed and crop marks when asked for
export async function addPrintPage(book, scene, { bleed = true, marks = false, inset = 0 } = {}) {
  if (inset) { const s = 1 - 2 * inset / Math.min(scene.W, scene.H); return book.page(scene.W, scene.H, [{ scene, s, x: scene.W * (1 - s) / 2, y: scene.H * (1 - s) / 2 }]); }
  const slug = bleed && marks ? 18 : 0, b = bleed ? BLEED : 0, o = b + slug, pw = scene.W + 2 * o, ph = scene.H + 2 * o; let extra = '';
  if (slug) { extra = 'q 0 0 0 RG 0.25 w\n'; const a = 2, e = slug - 2; for (const x of [o, o + scene.W]) extra += `${f3(x)} ${a} m ${f3(x)} ${e} l S\n${f3(x)} ${f3(ph - a)} m ${f3(x)} ${f3(ph - e)} l S\n`; for (const y of [o, o + scene.H]) extra += `${a} ${f3(y)} m ${e} ${f3(y)} l S\n${f3(pw - a)} ${f3(y)} m ${f3(pw - e)} ${f3(y)} l S\n`; extra += 'Q\n'; }
  return book.page(pw, ph, [{ scene, x: o, y: o, clip: [b, b, b, b] }], { boxes: [['MediaBox', 0], ['CropBox', 0], ['BleedBox', slug], ['TrimBox', o]], extra });
}

export const PAPER = { letter: [612, 792], a4: [595.276, 841.89] };
// two on a sheet when they fit at true size, otherwise one
export function sheetPlan(W, H, paper) {
  const [a, b] = PAPER[paper], opts = []; for (const [pw, ph] of [[a, b], [b, a]]) for (const [cols, rows] of [[2, 1], [1, 2], [1, 1]]) if (cols * W <= pw + 0.6 && rows * H <= ph + 0.6) opts.push({ pw, ph, cols, rows, n: cols * rows, x: (pw - cols * W) / 2, y: (ph - rows * H) / 2 });
  const best = opts.sort((p, q) => q.n - p.n || Math.min(q.x, q.y) - Math.min(p.x, p.y))[0]; best.tight = best.x < 9 || best.y < 9; best.flip = best.pw > best.ph ? 'short' : 'long'; return best;
}
// sheets of true-size cards with cutting lines in the margin. cards: list of scenes; a scene may repeat
export async function addSheet(book, plan, cards) {
  const { W, H } = cards[0], places = [], B = Math.max(0, Math.min(BLEED, plan.x - 1, plan.y - 1));
  for (let i = 0; i < plan.n; i++) { const s = cards[i]; if (!s) continue; const q = i % plan.cols, r = Math.floor(i / plan.cols); places.push({ scene: s, x: plan.x + q * W, y: plan.y + r * H, clip: [q ? 0 : B, r ? 0 : B, q < plan.cols - 1 ? 0 : B, r < plan.rows - 1 ? 0 : B] }); }
  let c = 'q 0.3 0.3 0.3 RG 0.3 w\n'; const g = B + 2, mx = Math.min(plan.x - g, 14), my = Math.min(plan.y - g, 14), { pw, ph } = plan;
  if (my > 2) for (let q = 0; q <= plan.cols; q++) { const x = f3(plan.x + q * W); c += `${x} ${f3(plan.y - g)} m ${x} ${f3(plan.y - g - my)} l S\n${x} ${f3(ph - plan.y + g)} m ${x} ${f3(ph - plan.y + g + my)} l S\n`; }
  if (mx > 2) for (let r = 0; r <= plan.rows; r++) { const y = f3(plan.y + r * H); c += `${f3(plan.x - g)} ${y} m ${f3(plan.x - g - mx)} ${y} l S\n${f3(pw - plan.x + g)} ${y} m ${f3(pw - plan.x + g + mx)} ${y} l S\n`; }
  return book.page(pw, ph, places, { extra: c + 'Q\n' });
}

// ---------------------------------------------------------------- pictures
let shared = null; // one canvas for a whole batch, so memory stays flat
export async function pngOf(scene, assets, w, hh, { dpi = 0, type = 'image/png', q = 0.92, inset = 0 } = {}) {
  const c = shared ||= canvasOf(8, 8); if (c.width !== w || c.height !== hh) { c.width = w; c.height = hh; } const g = c.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.fillStyle = '#fff'; g.fillRect(0, 0, w, hh);
  paint(scene, assets, 1, { canvas: c, inset }); const b = await toBlob(c, type, q); return dpi ? withDpi(b, dpi) : b;
}
export const freePictures = () => { if (shared) { shared.width = shared.height = 8; shared = null; } };
async function withDpi(blob, dpi) {
  const b = new Uint8Array(await blob.arrayBuffer());
  if (b[0] === 0xFF && b[6] === 0x4A) { b[13] = 1; b[14] = b[16] = dpi >> 8; b[15] = b[17] = dpi & 255; return new Blob([b], { type: 'image/jpeg' }); } if (b[0] === 0xFF) return blob;
  const c = new Uint8Array(21), v = new DataView(c.buffer), ppm = Math.round(dpi / 0.0254); v.setUint32(0, 9); c.set([0x70, 0x48, 0x59, 0x73], 4); v.setUint32(8, ppm); v.setUint32(12, ppm); c[16] = 1;
  let crc = -1; for (let i = 4; i < 17; i++) { crc ^= c[i]; for (let k = 0; k < 8; k++) crc = crc & 1 ? (crc >>> 1) ^ 0xEDB88320 : crc >>> 1; } v.setUint32(17, (crc ^ -1) >>> 0);
  return new Blob([b.slice(0, 33), c, b.slice(33)], { type: 'image/png' });
}
export const pause = () => new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = () => r(); c.port2.postMessage(0); });
// progress with a stop button. run(step): await step(done, total, text) between pieces of work
export function progressBox(h, announce) {
  const bar = h('progress', { max: 1, value: 0, 'aria-label': 'Export progress' }), text = h('p', { class: 'prO-prog-t' }), stop = h('button', { class: 'btn btn-quiet btn-sm', type: 'button' }, 'Cancel export'), el = h('div', { class: 'prO-prog', hidden: true }, text, bar, stop); let off = false, last = 0;
  stop.addEventListener('click', () => { off = true; stop.disabled = true; text.textContent = 'Stopping…'; });
  return { el, async run(fn) { off = false; last = 0; stop.disabled = false; el.hidden = false; announce('Export started.'); const step = async (i, n, t) => { if (off) throw userError('Export canceled. Your design is unchanged.'); bar.value = n ? i / n : 0; text.textContent = t; const now = performance.now(); if (now - last > 40) { await new Promise(r => setTimeout(r, 0)); last = performance.now(); } }; try { return await fn(step); } finally { el.hidden = true; } } };
}
