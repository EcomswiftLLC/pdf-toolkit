// Design Studio: sticker and meme export helpers, built on export.js (never modified).
// Pure: no payment check here. The editor/gate decides when these run.
//   toWhatsAppSticker(project, opts)  -> Blob  512x512 WebP with alpha, under 100 KB (PNG fallback when WebP cannot be encoded)
//   toTransparentPNG(project, opts)   -> Blob  PNG with a transparent background
//   toMemeJPG(project, opts)          -> Blob  JPG, white matte, long side capped (default 2048)
//   toTrayIcon(project)               -> Blob  96x96 PNG under 50 KB (pack tray icon)
//   buildStickerPack(projects, opts)  -> Blob  ZIP: numbered 512 WebP stickers, tray.png, pack.json, README.txt
import { toPNG, toJPG, zip } from './export.js';
import { normalise } from './model.js';
import { makeCanvas } from './sticker-fx.js';

export const WHATSAPP_SIZE = 512;
export const WHATSAPP_MAX_BYTES = 100 * 1024;
export const TRAY_SIZE = 96;
export const TRAY_MAX_BYTES = 50 * 1024;

const tick = () => new Promise(r => setTimeout(r, 0));
const blobOf = (c, type, q) => (c.convertToBlob ? c.convertToBlob({ type, quality: q }) : new Promise(res => c.toBlob(b => res(b), type, q)));
const slug = s => String(s || 'sticker').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'sticker';

// Project -> square canvas size x size (the project is fitted inside, centred, transparent around it).
async function squareCanvas(project, size, opts = {}) {
  const p = normalise(project);
  const k = size / Math.max(p.page.w, p.page.h);
  const png = await toPNG(p, { scale: k, transparent: !!opts.transparent, maxPixels: 16e6 });
  const bmp = await createImageBitmap(png);
  const c = makeCanvas(size, size), x = c.getContext('2d', { willReadFrequently: true });
  x.imageSmoothingQuality = 'high';
  const w = Math.min(size, Math.round(bmp.width)), h = Math.min(size, Math.round(bmp.height));
  x.drawImage(bmp, Math.round((size - w) / 2), Math.round((size - h) / 2), w, h);
  if (bmp.close) bmp.close();
  c.warnings = png.warnings || [];
  return c;
}
// Blur the picture a little (draw small, draw back) so lossy encoders spend fewer bytes. Alpha is kept.
function soften(src, k) {
  const s = Math.max(16, Math.round(src.width * k)), t = makeCanvas(s, s), tx = t.getContext('2d');
  tx.imageSmoothingQuality = 'high'; tx.drawImage(src, 0, 0, s, s);
  const out = makeCanvas(src.width, src.height), ox = out.getContext('2d');
  ox.imageSmoothingQuality = 'high'; ox.drawImage(t, 0, 0, src.width, src.height);
  return out;
}
// Reduce colour depth (per channel levels) so a PNG deflates smaller. Alpha is posterised too.
function posterize(src, levels) {
  const out = makeCanvas(src.width, src.height), x = out.getContext('2d', { willReadFrequently: true });
  x.drawImage(src, 0, 0);
  const im = x.getImageData(0, 0, out.width, out.height), d = im.data, q = 255 / (levels - 1);
  for (let i = 0; i < d.length; i++) d[i] = Math.round(Math.round(d[i] / q) * q);
  x.putImageData(im, 0, 0);
  return out;
}

// ---------------------------------------------------------------- WhatsApp sticker
// Returns a Blob (image/webp, or image/png when the browser cannot encode WebP) with extra fields:
//   .format 'webp'|'png'   .bytes   .quality   .pxW .pxH (512)   .note (plain-English message to show)   .warnings   .fallback (true for PNG)
export async function toWhatsAppSticker(project, opts = {}) {
  const maxBytes = opts.maxBytes || WHATSAPP_MAX_BYTES, size = WHATSAPP_SIZE;
  const base = await squareCanvas(project, size, opts);
  await tick();
  // can this browser encode WebP at all?
  const probe = await blobOf(makeCanvas(8, 8), 'image/webp', 0.8);
  const webp = !!probe && probe.type === 'image/webp';
  let best = null;
  if (webp) {
    for (const detail of [1, 0.86, 0.72, 0.58, 0.46]) {
      const src = detail === 1 ? base : soften(base, detail);
      for (const q of [0.92, 0.84, 0.76, 0.68, 0.6, 0.5, 0.4, 0.3]) {
        const b = await blobOf(src, 'image/webp', q);
        if (!b || b.type !== 'image/webp') continue;
        if (!best || b.size < best.blob.size) best = { blob: b, q, detail };
        if (b.size <= maxBytes) { best = { blob: b, q, detail }; break; }
      }
      if (best && best.blob.size <= maxBytes) break;
      await tick();
    }
    const blob = best.blob;
    blob.format = 'webp'; blob.bytes = blob.size; blob.quality = best.q; blob.detail = best.detail; blob.pxW = size; blob.pxH = size; blob.fallback = false;
    blob.warnings = base.warnings || [];
    blob.note = blob.size <= maxBytes
      ? `WebP, ${size} x ${size} px, ${(blob.size / 1024).toFixed(1)} KB (limit 100 KB).`
      : `This sticker is ${(blob.size / 1024).toFixed(1)} KB even at the lowest quality, so WhatsApp may reject it. Simplify the artwork (fewer gradients and shadows) and export again.`;
    if (blob.size > maxBytes) blob.warnings = [...blob.warnings, blob.note];
    return blob;
  }
  // PNG fallback
  let png = null, used = 'full colour';
  for (const [levels, label] of [[0, 'full colour'], [64, 'reduced colours'], [32, 'reduced colours'], [16, 'few colours']]) {
    const c = levels ? posterize(base, levels) : base;
    const b = await blobOf(c, 'image/png');
    if (!png || b.size < png.size) { png = b; used = label; }
    if (b.size <= maxBytes) { png = b; used = label; break; }
    await tick();
  }
  png.format = 'png'; png.bytes = png.size; png.pxW = size; png.pxH = size; png.fallback = true; png.warnings = base.warnings || [];
  png.note = `This browser cannot save WebP, so the sticker was saved as a PNG (${used}, ${(png.size / 1024).toFixed(1)} KB). WhatsApp sticker apps need WebP: open this page in Chrome, Edge or Firefox to export WebP, or convert the PNG with a sticker pack app.`;
  png.warnings = [...png.warnings, png.note];
  return png;
}

// ---------------------------------------------------------------- plain exports
export async function toTransparentPNG(project, opts = {}) {
  const p = normalise(project);
  const scale = opts.scale || (opts.size ? opts.size / Math.max(p.page.w, p.page.h) : 1);
  return toPNG(p, { scale, transparent: true, maxPixels: opts.maxPixels });
}
export async function toMemeJPG(project, opts = {}) {
  const p = normalise(project), maxSide = opts.maxSide || 2048;
  const scale = opts.scale || Math.min(p.page.w < 800 ? 2 : 1, maxSide / Math.max(p.page.w, p.page.h));
  return toJPG(p, { scale, quality: opts.quality === undefined ? 0.92 : opts.quality, matte: opts.matte || '#ffffff', maxPixels: opts.maxPixels });
}
// 96 x 96 PNG under 50 KB
export async function toTrayIcon(project) {
  const c = await squareCanvas(project, TRAY_SIZE, { transparent: false });
  let b = await blobOf(c, 'image/png');
  if (b.size > TRAY_MAX_BYTES) b = await blobOf(posterize(c, 32), 'image/png');
  b.pxW = TRAY_SIZE; b.pxH = TRAY_SIZE; b.bytes = b.size;
  return b;
}

// ---------------------------------------------------------------- sticker pack ZIP
// projects: 3 to 30 sticker projects. opts: { name, author }. Returns a ZIP Blob with `.warnings` and `.count`.
export async function buildStickerPack(projects, opts = {}) {
  const list = (projects || []).filter(Boolean);
  const warnings = [];
  if (!list.length) throw new Error('Add at least one sticker to the pack.');
  if (list.length > 30) { warnings.push('A WhatsApp pack holds at most 30 stickers, so only the first 30 were included.'); list.length = 30; }
  if (list.length < 3) warnings.push('WhatsApp needs at least 3 stickers in a pack. Add more before you publish the pack.');
  const name = String(opts.name || 'My sticker pack').slice(0, 40), author = String(opts.author || 'Ecom Swift LLC').slice(0, 40);
  const files = {}, meta = [];
  let n = 0, fallback = false;
  for (const pr of list) {
    n++;
    const b = await toWhatsAppSticker(pr);
    const ext = b.format === 'webp' ? 'webp' : 'png';
    if (b.fallback) fallback = true;
    const fname = `stickers/${String(n).padStart(2, '0')}-${slug(pr.name)}.${ext}`;
    files[fname] = b;
    meta.push({ file: fname, kb: +(b.size / 1024).toFixed(1), format: ext });
    for (const w of b.warnings || []) if (!warnings.includes(w)) warnings.push(w);
  }
  files['tray.png'] = await toTrayIcon(list[0]);
  files['pack.json'] = JSON.stringify({ name, author, tray: 'tray.png', stickers: meta.map(m => ({ file: m.file, emojis: [] })), note: 'Each sticker needs 1 to 3 emojis when you add it in your sticker pack app.' }, null, 2);
  files['README.txt'] = readme(name, author, meta, fallback);
  const blob = await zip(files);
  blob.warnings = warnings; blob.count = list.length; blob.fallback = fallback;
  return blob;
}

function readme(name, author, meta, fallback) {
  return [
    `${name}`,
    `Made with the Ecom Swift LLC Meme and Sticker Maker (support@ecomswiftllc.com)`,
    '',
    'WHAT IS IN THIS ZIP',
    `- stickers/   ${meta.length} sticker file${meta.length === 1 ? '' : 's'}: 512 x 512 px, transparent background${fallback ? ', PNG (your browser could not save WebP)' : ', WebP, each under 100 KB'}.`,
    '- tray.png    96 x 96 px tray icon (the small picture that represents the pack).',
    '- pack.json   the pack name, author and file list (for reference).',
    '',
    'HOW TO ADD THEM TO WHATSAPP',
    'WhatsApp cannot import a ZIP file by itself. Stickers are added through a sticker pack app, and the steps are:',
    '1. Unzip this file on your phone (or copy the unzipped folder to your phone).',
    '2. Install a WhatsApp sticker pack app from your app store, for example Sticker Maker. App names and availability change, so any app that creates WhatsApp sticker packs from your own image files will work.',
    '3. In that app, create a new pack and give it a name and an author.',
    '4. Add the files from the stickers folder, in order. Choose 1 to 3 emojis for each sticker when the app asks.',
    '5. Set tray.png as the pack icon (the app may ask you to pick a picture; use this one).',
    '6. Press the app\'s "Add to WhatsApp" button and confirm in WhatsApp.',
    '',
    'GOOD TO KNOW',
    '- A pack needs 3 to 30 stickers before WhatsApp accepts it.',
    '- WhatsApp stickers are static pictures of 512 x 512 px under 100 KB. The Android and iPhone apps follow the same rules.',
    '- Keep the artwork inside the edges. The stickers here already have a small margin around the white border.',
    fallback ? '- Your browser could not encode WebP, so these are PNG files. Re-export in Chrome, Edge or Firefox to get WebP files, or let your sticker app convert them.' : '',
    '',
    `Pack author: ${author}`,
    'The artwork is yours to use in your own packs. Do not add logos or characters that you do not own.',
  ].filter(l => l !== undefined).join('\n');
}
