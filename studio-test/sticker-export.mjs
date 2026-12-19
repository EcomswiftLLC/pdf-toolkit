// WhatsApp export, transparent PNG, meme JPG, sticker pack ZIP, template structure. usage: python -m http.server 8784 ; node studio-test/sticker-export.mjs
import { createRequire } from 'node:module';
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const require = createRequire('C:/Users/Pc/Downloads/shopify-tools-work/pw/node_modules/');
const { chromium } = require('playwright-core');
const here = path.dirname(fileURLToPath(import.meta.url)), OUT = path.join(here, 'out'); fs.mkdirSync(OUT, { recursive: true });
const PORT = process.env.PORT || 8784;
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
const errors = []; page.on('console', m => { if (m.type() === 'error' && !/favicon/.test(m.location().url || '')) errors.push(m.text() + ' ' + (m.location().url || '')); }); page.on('pageerror', e => errors.push('pageerror: ' + e.message));
await page.goto(`http://localhost:${PORT}/studio-test/sticker-harness.html`);
await page.waitForFunction(() => window.__ready, null, { timeout: 30000 });
let bad = 0; const ok = (n, c, i = '') => { console.log((c ? 'PASS ' : 'FAIL ') + n + (i ? '  ' + i : '')); if (!c) bad++; };

// ---- structure
const S = await page.evaluate(async () => {
  const { tpl, model } = H; const items = tpl.STICKER_TEMPLATES; const cats = tpl.STICKER_CATS.map(c => c.id);
  const ids = items.map(t => t.id); const out = { n: items.length, dupes: ids.length - new Set(ids).size, badCat: items.filter(t => !cats.includes(t.cat)).map(t => t.id), perCat: {}, packs: tpl.STICKER_PACK_IDEAS.map(p => [p.id, p.captions.length, new Set(p.captions).size]), problems: [], lorem: [] };
  for (const c of cats) out.perCat[c] = items.filter(t => t.cat === c).length;
  for (const t of items) {
    const b = t.build(); const names = new Set();
    if (!t.page || !(t.page.w > 0) || !(t.page.h > 0)) out.problems.push(t.id + ': page');
    for (const e of b.els) {
      for (const k of ['x', 'y', 'w', 'h']) if (!Number.isFinite(e[k])) out.problems.push(`${t.id}/${e.name}: ${k} not finite`);
      if (e.type === 'text' && /lorem|ipsum|your text|placeholder/i.test(e.text)) out.lorem.push(t.id + ': ' + e.text);
      if (e.type === 'text' && e.fit === 'shrink' && e.autoH) out.problems.push(t.id + ': shrink text without fixed box');
    }
    if (t.cat.startsWith('meme')) { const slots = b.els.filter(e => e.type === 'image' && /^Photo slot/.test(e.name)); if (!slots.length) out.problems.push(t.id + ': no Photo slot'); if (slots.some(s => !s.src.startsWith('data:image/svg+xml'))) out.problems.push(t.id + ': slot src'); }
    if (model.normalise({ ...model.newProject('sticker'), els: b.els }).els.length !== b.els.length) out.problems.push(t.id + ': normalise dropped elements');
  }
  return out;
});
ok('>= 30 templates', S.n >= 30, S.n + ' templates ' + JSON.stringify(S.perCat));
ok('unique ids, valid categories', S.dupes === 0 && S.badCat.length === 0, JSON.stringify(S.badCat));
ok('9 categories all used', Object.values(S.perCat).every(v => v >= 2));
ok('6 packs x 8 distinct captions', S.packs.length === 6 && S.packs.every(p => p[1] === 8 && p[2] === 8), JSON.stringify(S.packs.map(p => p[0])));
ok('element geometry finite, every meme has a Photo slot, nothing dropped', S.problems.length === 0, S.problems.slice(0, 5).join(' | '));
ok('no lorem/placeholder copy', S.lorem.length === 0, S.lorem.join(' | '));

// ---- exports for every sticker template
const E = await page.evaluate(async () => {
  const { tpl, model, sx } = H; const res = [];
  const decode = async blob => { const b = await createImageBitmap(blob); const c = document.createElement('canvas'); c.width = b.width; c.height = b.height; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(b, 0, 0); const d = x.getImageData(0, 0, c.width, c.height).data; let x0 = c.width, y0 = c.height, x1 = -1, y1 = -1; for (let y = 0; y < c.height; y++) for (let xx = 0; xx < c.width; xx++) if (d[(y * c.width + xx) * 4 + 3] > 12) { if (xx < x0) x0 = xx; if (xx > x1) x1 = xx; if (y < y0) y0 = y; if (y > y1) y1 = y; } return { w: c.width, h: c.height, corner: d[3], bbox: [x0, y0, x1, y1], alphaPx: d.filter((v, i) => i % 4 === 3 && v < 250).length }; };
  for (const t of tpl.STICKER_TEMPLATES) {
    const b = t.build(); const p = model.newProject('sticker', { w: t.page.w, h: t.page.h, unit: 'px' }); p.bg = b.bg; p.els = b.els; p.name = t.name;
    const t0 = performance.now(); const blob = await sx.toWhatsAppSticker(p); const ms = performance.now() - t0; const dec = await decode(blob);
    res.push({ id: t.id, cat: t.cat, type: blob.type, bytes: blob.size, q: blob.quality, detail: blob.detail, ms: Math.round(ms), dec, fallback: blob.fallback, note: blob.note });
  }
  return res;
});
const st = E.filter(r => !r.cat.startsWith('meme'));
ok(`all ${E.length} templates export to 512x512 WebP`, E.every(r => r.type === 'image/webp' && r.dec.w === 512 && r.dec.h === 512), E.filter(r => r.type !== 'image/webp' || r.dec.w !== 512).map(r => r.id).join(','));
ok('every WhatsApp sticker under 100 KB', E.every(r => r.bytes <= 100 * 1024), 'max ' + Math.max(...E.map(r => r.bytes)) + ' B (' + E.sort((a, b) => b.bytes - a.bytes)[0].id + ')');
ok('stickers keep alpha (corner transparent, translucent edge pixels)', st.every(r => r.dec.corner === 0 && r.dec.alphaPx > 5000), st.filter(r => r.dec.corner !== 0 || r.dec.alphaPx <= 5000).map(r => r.id).join(','));
const tight = st.filter(r => r.dec.bbox[0] < 6 || r.dec.bbox[1] < 6 || r.dec.bbox[2] > 505 || r.dec.bbox[3] > 505);
ok('sticker artwork has >= 6 px margin to the edge (nothing clipped)', tight.length === 0, tight.map(r => r.id + JSON.stringify(r.dec.bbox)).join(' '));
const full = st.filter(r => Math.min(r.dec.bbox[0], r.dec.bbox[1], 511 - r.dec.bbox[2], 511 - r.dec.bbox[3]) > 60);
ok('stickers fill the canvas (largest side >= 380 px)', st.every(r => Math.max(r.dec.bbox[2] - r.dec.bbox[0], r.dec.bbox[3] - r.dec.bbox[1]) >= 380), st.filter(r => Math.max(r.dec.bbox[2] - r.dec.bbox[0], r.dec.bbox[3] - r.dec.bbox[1]) < 380).map(r => r.id).join(','));
console.log('  sizes KB: ' + E.map(r => r.id.split('-').slice(0, 2).join('-') + ':' + (r.bytes / 1024).toFixed(0)).join(' ') + '  | slowest ' + Math.max(...E.map(r => r.ms)) + ' ms');

// ---- PNG fallback (simulate a browser that cannot encode WebP), JPG, transparent PNG, pack
const X = await page.evaluate(async () => {
  const { tpl, model, sx } = H; const t = tpl.STICKER_TEMPLATES.find(x => x.id === 'react-big-mood'); const m = tpl.STICKER_TEMPLATES.find(x => x.id === 'classic-square');
  const mk = (t) => { const b = t.build(); const p = model.newProject('sticker', { w: t.page.w, h: t.page.h, unit: 'px' }); p.bg = b.bg; p.els = b.els; p.name = t.name; return p; };
  const out = {};
  const p = mk(t), pm = mk(m);
  // non-square meme -> WhatsApp sticker is still 512x512
  const wm = await sx.toWhatsAppSticker(pm); const bm = await createImageBitmap(wm); out.memeSticker = { type: wm.type, w: bm.width, h: bm.height, kb: +(wm.size / 1024).toFixed(1) };
  const png = await sx.toTransparentPNG(p, { size: 512 }); const pb = await createImageBitmap(png); const c = document.createElement('canvas'); c.width = pb.width; c.height = pb.height; const x = c.getContext('2d'); x.drawImage(pb, 0, 0);
  out.png = { type: png.type, w: pb.width, h: pb.height, corner: x.getImageData(2, 2, 1, 1).data[3] };
  const jpg = await sx.toMemeJPG(pm, {}); const jb = await createImageBitmap(jpg); out.jpg = { type: jpg.type, w: jb.width, h: jb.height, kb: +(jpg.size / 1024).toFixed(0) };
  const tray = await sx.toTrayIcon(p); out.tray = { type: tray.type, w: tray.pxW, kb: +(tray.size / 1024).toFixed(1) };
  // fallback
  const orig = HTMLCanvasElement.prototype.toBlob; const origC = OffscreenCanvas.prototype.convertToBlob;
  HTMLCanvasElement.prototype.toBlob = function (cb, type, q) { return orig.call(this, cb, type === 'image/webp' ? 'image/png' : type, q); };
  const fb = await sx.toWhatsAppSticker(p); HTMLCanvasElement.prototype.toBlob = orig;
  out.fallback = { type: fb.type, format: fb.format, fallback: fb.fallback, kb: +(fb.size / 1024).toFixed(1), note: fb.note, warnings: fb.warnings.length };
  // pack
  const ids = ['react-no-thanks', 'react-on-it', 'react-big-mood', 'react-coffee-first', 'react-good-vibes', 'badge-made-with-love', 'emoji-sparkle-heart', 'wa-all-done'];
  const projects = ids.map(i => mk(tpl.STICKER_TEMPLATES.find(x => x.id === i)));
  const t0 = performance.now(); const zip = await sx.buildStickerPack(projects, { name: 'Everyday replies', author: 'Test' }); const ms = performance.now() - t0;
  const F = globalThis.fflate; const files = F.unzipSync(new Uint8Array(await zip.arrayBuffer()));
  const names = Object.keys(files); const readme = new TextDecoder().decode(files['README.txt']);
  const trayB = await createImageBitmap(new Blob([files['tray.png']], { type: 'image/png' }));
  const webps = names.filter(n => n.endsWith('.webp')); const sizes = webps.map(n => files[n].length);
  let decodedOk = true; for (const n of webps) { const b = await createImageBitmap(new Blob([files[n]], { type: 'image/webp' })); if (b.width !== 512 || b.height !== 512) decodedOk = false; }
  out.pack = { names, ms: Math.round(ms), zipKB: +(zip.size / 1024).toFixed(0), webps: webps.length, maxKB: +(Math.max(...sizes) / 1024).toFixed(1), tray: [trayB.width, trayB.height, files['tray.png'].length], decodedOk, readmeHas: ['WhatsApp', 'sticker pack app', '3 to 30', 'Add to WhatsApp'].map(k => readme.includes(k)), warnings: zip.warnings, pack: JSON.parse(new TextDecoder().decode(files['pack.json'])).stickers.length };
  const small = await sx.buildStickerPack(projects.slice(0, 2)); out.small = small.warnings;
  return out;
});
console.log(JSON.stringify(X));
ok('meme project -> WhatsApp sticker 512x512 WebP', X.memeSticker.type === 'image/webp' && X.memeSticker.w === 512 && X.memeSticker.h === 512 && X.memeSticker.kb <= 100, JSON.stringify(X.memeSticker));
ok('transparent PNG: size and transparent corner', X.png.type === 'image/png' && X.png.w === 512 && X.png.corner === 0, JSON.stringify(X.png));
ok('meme JPG', X.jpg.type === 'image/jpeg' && X.jpg.w === 1080 && X.jpg.h === 1080, JSON.stringify(X.jpg));
ok('tray icon 96x96 PNG under 50 KB', X.tray.type === 'image/png' && X.tray.w === 96 && X.tray.kb <= 50, JSON.stringify(X.tray));
ok('PNG fallback when WebP cannot be encoded, with a plain-English note', X.fallback.type === 'image/png' && X.fallback.fallback === true && /cannot save WebP/.test(X.fallback.note) && X.fallback.warnings > 0, JSON.stringify(X.fallback));
ok('sticker pack ZIP: 8 WebP + tray + README + pack.json, all decode', X.pack.webps === 8 && X.pack.decodedOk && X.pack.names.includes('tray.png') && X.pack.names.includes('README.txt') && X.pack.names.includes('pack.json') && X.pack.tray[0] === 96 && X.pack.maxKB <= 100 && X.pack.readmeHas.every(Boolean), JSON.stringify(X.pack));
ok('pack with < 3 stickers warns', X.small.some(w => /at least 3/.test(w)), JSON.stringify(X.small));
ok('console clean', errors.length === 0, errors.slice(0, 3).join(' | '));
await browser.close();
process.exit(bad ? 1 : 0);
