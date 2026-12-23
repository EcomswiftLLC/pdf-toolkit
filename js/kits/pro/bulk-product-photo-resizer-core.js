// Image pipeline, naming, zip and sample photos for the bulk resizer. One photo is held in memory at a time.
import { canvasOf, toBlob, userError, loadScript, VENDOR, parseCSV } from './lib.js';

export const PRESETS = [
  { id: 'shopify', t: 'Shopify', w: 2048, h: 2048 }, { id: 'amazon', t: 'Amazon', w: 2000, h: 2000 }, { id: 'etsy', t: 'Etsy', w: 2700, h: 2025 },
  { id: 'ebay', t: 'eBay', w: 1600, h: 1600 }, { id: 'walmart', t: 'Walmart', w: 2200, h: 2200 }, { id: 'instagram', t: 'Instagram', w: 1080, h: 1350 },
  { id: 'tiktok', t: 'TikTok Shop', w: 1200, h: 1200 }, { id: 'custom', t: 'Custom', w: 1200, h: 1200 },
];
export const EXT = { jpg: 'jpg', png: 'png', webp: 'webp' };
const MIME = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };
export const MAX_FILES = 1000;
export const MAX_FILE_BYTES = 60 * 1024 * 1024;
const MAX_PIXELS = 16.7e6;

// Lets the page paint between photos; unlike setTimeout it is not slowed down in a background tab.
export const yieldUI = () => new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); r(); }; c.port2.postMessage(0); });
const free = c => { c.width = 0; c.height = 0; };

// ---- reading ----
export async function decode(file) {
  let bm;
  try { bm = await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch (e) { throw userError('This file could not be opened as an image. It may be damaged.'); }
  const k = Math.min(1, Math.sqrt(MAX_PIXELS / (bm.width * bm.height)));
  const c = canvasOf(Math.max(1, bm.width * k), Math.max(1, bm.height * k));
  const g = c.getContext('2d', { willReadFrequently: true });
  g.imageSmoothingQuality = 'high'; g.drawImage(bm, 0, 0, c.width, c.height); bm.close();
  return c;
}
// Quick check when a file is added, without decoding every photo. Returns '' when the file looks usable.
export async function inspect(file) {
  if (!file.size) return 'The file is empty.';
  if (file.size > MAX_FILE_BYTES) return 'Larger than 60 MB.';
  const b = new Uint8Array(await file.slice(0, 16).arrayBuffer());
  const s = (i, str) => [...str].every((c, k) => b[i + k] === c.charCodeAt(0));
  if ((b[0] === 0xFF && b[1] === 0xD8 && b[2] === 0xFF) || (b[0] === 0x89 && s(1, 'PNG')) || (s(0, 'RIFF') && s(8, 'WEBP')) || s(0, 'GIF8') || s(0, 'BM')) return '';
  const heic = s(4, 'ftyp') && ['heic', 'heix', 'hevc', 'mif1', 'heif', 'msf1'].some(x => s(8, x));
  if (heic || (s(4, 'ftyp') && s(8, 'avif'))) {
    try { (await createImageBitmap(file)).close(); return ''; } catch (e) { return heic ? 'HEIC photo, and this browser cannot read HEIC. Save it as JPG, then add it again.' : 'This browser cannot read AVIF. Save it as JPG, then add it again.'; }
  }
  return 'Not a JPG, PNG, WebP, GIF or BMP image.';
}

// ---- auto trim of plain white (or transparent) borders ----
export function trimBox(src, tol) {
  const full = { x: 0, y: 0, w: src.width, h: src.height, trimmed: false };
  const k = Math.min(1, 700 / Math.max(src.width, src.height));
  const c = canvasOf(Math.max(1, src.width * k), Math.max(1, src.height * k)), g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(src, 0, 0, c.width, c.height);
  const W = c.width, H = c.height, d = g.getImageData(0, 0, W, H).data, lim = 255 - tol;
  const cols = new Uint32Array(W), rows = new Uint32Array(H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 4;
    if (d[i + 3] > 12 && (d[i] < lim || d[i + 1] < lim || d[i + 2] < lim)) { cols[x]++; rows[y]++; }
  }
  free(c);
  // two or more dark pixels make a line part of the product, so single specks are ignored
  let x0 = 0, x1 = W - 1, y0 = 0, y1 = H - 1;
  while (x0 < W && cols[x0] < 2) x0++;
  if (x0 === W) return { ...full, blank: true };
  while (cols[x1] < 2) x1--;
  while (y0 < H && rows[y0] < 2) y0++;
  while (y1 > y0 && rows[y1] < 2) y1--;
  if (x0 <= 1 && y0 <= 1 && x1 >= W - 2 && y1 >= H - 2) return full;
  const fx = src.width / W, fy = src.height / H;
  const x = Math.max(0, Math.floor((x0 - 1) * fx)), y = Math.max(0, Math.floor((y0 - 1) * fy));
  return { x, y, w: Math.min(src.width - x, Math.ceil((x1 + 2) * fx) - x), h: Math.min(src.height - y, Math.ceil((y1 + 2) * fy) - y), trimmed: true };
}

// ---- layout ----
// Where the product goes on the output canvas. Pure numbers, so it can be checked without an image.
export function layout(box, p, s) {
  let m = s.margin / 100;
  const cap = k => (s.noUpscale ? Math.min(1, k) : k);
  if (s.mode === 'keep') {
    const pad = m * Math.min(box.w, box.h), L = Math.max(p.w, p.h);
    const k = cap(L / Math.max(box.w + 2 * pad, box.h + 2 * pad));
    const W = Math.max(1, Math.round((box.w + 2 * pad) * k)), H = Math.max(1, Math.round((box.h + 2 * pad) * k)), w = box.w * k, h = box.h * k;
    return { W, H, x: (W - w) / 2, y: (H - h) / 2, w, h };
  }
  const W = p.w, H = p.h;
  if (s.mode === 'fill') {
    if (!box.trimmed) m = 0;
    const ew = box.w * (1 + 2 * m), eh = box.h * (1 + 2 * m), k = Math.max(W / ew, H / eh), w = box.w * k, h = box.h * k;
    let y = (H - h) / 2;
    if (eh * k > H + 1) { if (s.anchor === 'top') y = m * box.h * k; else if (s.anchor === 'bottom') y = H - h - m * box.h * k; }
    return { W, H, x: (W - w) / 2, y, w, h };
  }
  const pad = m * Math.min(W, H), k = cap(Math.min((W - 2 * pad) / box.w, (H - 2 * pad) / box.h)), w = box.w * k, h = box.h * k;
  return { W, H, x: (W - w) / 2, y: (H - h) / 2, w, h };
}

// Halve large sources in steps: one big jump down loses fine detail.
function compose(src, box, p, s) {
  const L = layout(box, p, s);
  const out = canvasOf(L.W, L.H), g = out.getContext('2d', { willReadFrequently: true });
  const bg = s.bg === 'transparent' ? (s.type === 'jpg' ? '#ffffff' : null) : s.bg === 'custom' ? s.color : s.bg;
  if (bg) { g.fillStyle = bg; g.fillRect(0, 0, L.W, L.H); }
  g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  let from = src, sx = box.x, sy = box.y, sw = box.w, sh = box.h;
  while (sw / L.w > 2 && sh / L.h > 2) {
    const c = canvasOf(Math.ceil(sw / 2), Math.ceil(sh / 2)), cg = c.getContext('2d');
    cg.imageSmoothingQuality = 'high'; cg.drawImage(from, sx, sy, sw, sh, 0, 0, c.width, c.height);
    if (from !== src) free(from);
    from = c; sx = 0; sy = 0; sw = c.width; sh = c.height;
  }
  g.drawImage(from, sx, sy, sw, sh, L.x, L.y, L.w, L.h);
  if (from !== src) free(from);
  const amt = s.sharpen === 'light' ? 0.45 : s.sharpen === 'strong' ? 0.9 : 0;
  if (amt) sharpen(g, L, amt);
  return out;
}
function sharpen(g, L, amt) {
  const x = Math.max(0, Math.floor(L.x)), y = Math.max(0, Math.floor(L.y));
  const w = Math.min(g.canvas.width, Math.ceil(L.x + L.w)) - x, h = Math.min(g.canvas.height, Math.ceil(L.y + L.h)) - y;
  if (w < 3 || h < 3) return;
  const img = g.getImageData(x, y, w, h), d = img.data, o = new Uint8ClampedArray(d), row = w * 4, a = amt / 4;
  for (let j = 1; j < h - 1; j++) for (let i = row * j + 4, end = row * j + row - 4; i < end; i += 4)
    for (let c = 0; c < 3; c++) d[i + c] = o[i + c] * (1 + amt) - a * (o[i + c - 4] + o[i + c + 4] + o[i + c - row] + o[i + c + row]);
  g.putImageData(img, x, y);
}

// ---- encoding, with an optional largest file size ----
async function encode(canvas, s) {
  const limit = s.maxKb > 0 ? s.maxKb * 1024 : 0, q = s.quality / 100;
  const enc = async (c, quality) => {
    const b = await toBlob(c, MIME[s.type], quality);
    if (b.type !== MIME[s.type]) throw userError('This browser cannot save WebP. Choose JPG or PNG.');
    return b;
  };
  let blob = await enc(canvas, q), used = canvas;
  if (limit && blob.size > limit && s.type !== 'png') {
    let lo = 0.4, hi = q, best = null;
    for (let i = 0; i < 6; i++) { const mid = (lo + hi) / 2, b = await enc(canvas, mid); if (b.size <= limit) { best = b; lo = mid; } else hi = mid; }
    blob = best || await enc(canvas, Math.min(0.4, q));
  }
  if (limit && blob.size > limit && s.shrink) {
    for (let i = 0; i < 8 && blob.size > limit && Math.max(used.width, used.height) > 400; i++) {
      const k = Math.max(0.5, Math.min(0.92, Math.sqrt(limit / blob.size) * 0.96));
      const c = canvasOf(used.width * k, used.height * k), g = c.getContext('2d');
      g.imageSmoothingQuality = 'high'; g.drawImage(used, 0, 0, c.width, c.height);
      if (used !== canvas) free(used);
      used = c; blob = await enc(used, s.type === 'png' ? undefined : Math.min(q, 0.75));
    }
  }
  const res = { blob, w: used.width, h: used.height, over: !!limit && blob.size > limit };
  if (used !== canvas) free(used);
  return res;
}

// One source canvas -> one finished file for one preset.
export async function render(src, box, p, s) {
  const c = compose(src, box, p, s);
  const r = await encode(c, s);
  return { ...r, canvas: c };
}
export const release = free;

// ---- names ----
export function readMap(text) {
  const rows = parseCSV(text || ''), map = new Map();
  if (rows[0] && /^\s*(old|file|image|photo|original|current|name)/i.test(rows[0][0] || '') && /sku|new|name|code/i.test(rows[0][1] || '')) rows.shift();
  for (const r of rows) {
    const old = String(r[0] || '').trim().toLowerCase(), sku = String(r[1] || '').trim();
    if (old && sku) map.set(old, sku);
  }
  return map;
}
export const stem = n => String(n).replace(/\.[^.]+$/, '');
const clean = v => String(v).replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '-').replace(/^[.\s-]+|[.\s]+$/g, '').slice(0, 120);
// items: [{name}] -> [{ sku, matched, names: {presetId: 'file.ext'} }], unique inside each preset's folder
export function planNames(items, presets, s) {
  const map = readMap(s.csv), seen = {}, perSku = new Map();
  presets.forEach(p => { seen[p.id] = new Set(); });
  return items.map((it, i) => {
    const name = stem(it.name), hit = map.get(it.name.toLowerCase()) ?? map.get(name.toLowerCase());
    const sku = hit || name;
    let n = i;
    if (s.count === 'sku') { n = perSku.get(sku.toLowerCase()) || 0; perSku.set(sku.toLowerCase(), n + 1); }
    n += Math.max(0, Math.floor(Number(s.start) || 0));
    const names = {};
    for (const p of presets) {
      let out = String(s.pattern || '{name}').replace(/\{(name|sku|n|marketplace|width|height)(?::(\d))?\}/gi, (_, t, pad) => {
        t = t.toLowerCase();
        if (t === 'n') return String(n).padStart(Number(pad) || 1, '0');
        return t === 'name' ? name : t === 'sku' ? sku : t === 'marketplace' ? p.id : t === 'width' ? p.w : p.h;
      });
      if (s.tidy) out = out.toLowerCase().replace(/[\s_]+/g, '-').replace(/-{2,}/g, '-');
      out = clean(out) || `photo-${i + 1}`;
      let file = `${out}.${EXT[s.type]}`, k = 1;
      while (seen[p.id].has(file.toLowerCase())) file = `${out}-${++k}.${EXT[s.type]}`;
      seen[p.id].add(file.toLowerCase());
      names[p.id] = file;
    }
    return { sku: hit || '', matched: !!hit, names };
  });
}

// ---- zip written file by file (photos are already compressed, so they are stored as they are) ----
export async function zipWriter() {
  if (!window.fflate) await loadScript(VENDOR() + 'fflate.js');
  const parts = []; let failed = null, size = 0;
  const zip = new window.fflate.Zip((err, chunk) => { if (err) failed = err; else if (chunk.length) { size += chunk.length; parts.push(new Blob([chunk])); } });
  return {
    async add(path, blob) {
      const f = new window.fflate.ZipPassThrough(path);
      zip.add(f); f.push(new Uint8Array(await blob.arrayBuffer()), true);
      if (failed) throw failed;
      if (size > 3.5e9) throw userError('The ZIP would be larger than 3.5 GB. Export fewer photos or marketplaces at a time.');
    },
    finish() { zip.end(); if (failed) throw failed; return new Blob(parts, { type: 'application/zip' }); },
  };
}

// ---- sample photos: simple drawn products on white, off centre with wide borders ----
const rr = (g, x, y, w, h, r, fill) => { g.beginPath(); g.roundRect(x, y, w, h, r); g.fillStyle = fill; g.fill(); };
const oval = (g, x, y, rx, ry, fill) => { g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fillStyle = fill; g.fill(); };
const shade = (g, x, w, base) => { const l = g.createLinearGradient(x, 0, x + w, 0); l.addColorStop(0, base[0]); l.addColorStop(0.35, base[1]); l.addColorStop(1, base[2]); return l; };
const label = (g, x, y, w, h, t) => { rr(g, x, y, w, h, 8, '#F4EFE6'); g.fillStyle = '#2A2A2A'; g.textAlign = 'center'; g.font = `600 ${Math.round(h * 0.24)}px Georgia, serif`; g.fillText(t, x + w / 2, y + h * 0.48); g.fillRect(x + w * 0.3, y + h * 0.64, w * 0.4, 4); };
const DRAW = {
  bottle(g, c) { rr(g, 140, 0, 120, 120, 16, '#20242C'); rr(g, 160, 100, 80, 100, 10, c[1]); rr(g, 40, 180, 320, 620, 70, shade(g, 40, 320, c)); label(g, 75, 380, 250, 220, 'SERUM'); },
  mug(g, c) { g.lineWidth = 56; g.strokeStyle = c[2]; g.beginPath(); g.ellipse(470, 300, 105, 140, 0, -1.6, 1.6); g.stroke(); rr(g, 30, 80, 440, 460, 46, shade(g, 30, 440, c)); oval(g, 250, 84, 218, 34, c[2]); oval(g, 250, 90, 196, 22, '#3B2A20'); },
  box(g, c) { rr(g, 0, 70, 480, 560, 10, shade(g, 0, 480, c)); g.fillStyle = c[2]; g.beginPath(); g.moveTo(480, 70); g.lineTo(590, 0); g.lineTo(590, 545); g.lineTo(480, 630); g.fill(); g.fillStyle = c[1]; g.beginPath(); g.moveTo(0, 70); g.lineTo(110, 0); g.lineTo(590, 0); g.lineTo(480, 70); g.fill(); label(g, 85, 240, 310, 210, 'OAT SOAP'); },
  jar(g, c) { rr(g, 45, 0, 410, 110, 20, '#B08D57'); rr(g, 0, 95, 500, 430, 80, shade(g, 0, 500, c)); label(g, 100, 215, 300, 190, 'BALM'); },
  tote(g, c) { g.lineWidth = 36; g.strokeStyle = c[2]; g.beginPath(); g.ellipse(270, 240, 130, 220, 0, 3.14, 6.28); g.stroke(); g.fillStyle = shade(g, 0, 540, c); g.beginPath(); g.moveTo(40, 220); g.lineTo(500, 220); g.lineTo(540, 800); g.lineTo(0, 800); g.fill(); label(g, 160, 420, 220, 170, 'MARKET'); },
  candle(g, c) { oval(g, 200, 20, 22, 52, '#E8A33D'); rr(g, 196, 50, 8, 70, 3, '#333'); rr(g, 0, 100, 400, 470, 40, shade(g, 0, 400, c)); oval(g, 200, 108, 190, 26, '#F1E6D2'); label(g, 60, 250, 280, 200, 'CEDAR'); },
};
const SAMPLES = [
  ['IMG_2041', 'bottle', ['#1F5E4B', '#3F8F74', '#17473A'], 'SERUM-30ML', 2000, 1500, 0.62, 0.46],
  ['IMG_2042', 'bottle', ['#8A4B12', '#C97A2B', '#6A390C'], 'SERUM-30ML', 1500, 2000, 0.5, 0.55],
  ['IMG_2043', 'mug', ['#22305C', '#4560AE', '#1A2548'], 'MUG-NAVY', 2000, 1500, 0.56, 0.62],
  ['IMG_2044', 'mug', ['#9E3B32', '#D0665B', '#7C2C25'], 'MUG-CLAY', 1800, 1800, 0.5, 0.4],
  ['IMG_2045', 'box', ['#7E8F6A', '#A9BA93', '#63724F'], 'SOAP-OAT', 1600, 1600, 0.58, 0.45],
  ['IMG_2046', 'jar', ['#2F3440', '#59606F', '#22262F'], 'BALM-60G', 2000, 1500, 0.5, 0.5],
  ['IMG_2047', 'tote', ['#B79A6B', '#D9C29A', '#96794C'], 'TOTE-NATURAL', 1500, 2000, 0.62, 0.48],
  ['IMG_2048', 'candle', ['#5B3A63', '#8D6097', '#432A4A'], 'CANDLE-CEDAR', 1800, 1500, 0.4, 0.52],
];
export const SAMPLE_CSV = 'old name,sku\n' + SAMPLES.map(x => `${x[0]}.jpg,${x[3]}`).join('\n') + '\n';
export async function sampleFiles() {
  const out = [];
  for (const [name, kind, colors, , W, H, fx, fy] of SAMPLES) {
    const c = canvasOf(W * 1.6, H * 1.6), g = c.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
    g.scale(1.6, 1.6);
    const k = Math.min(W / 760, H / 900);
    g.translate(W * fx - 270 * k, H * fy - 380 * k); g.scale(k, k);
    DRAW[kind](g, colors);
    out.push(new File([await toBlob(c, 'image/jpeg', 0.95)], name + '.jpg', { type: 'image/jpeg', lastModified: 1 }));
    free(c);
  }
  return out;
}
