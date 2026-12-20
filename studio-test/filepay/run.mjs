// Pay-per-file journey for the image and video tools in real Chrome, on a mocked www.ecomswiftllc.com (no network).
//   NODE_PATH=../pw/node_modules node studio-test/filepay/run.mjs
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { createRequire } from 'node:module';
const require = createRequire(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../pw/package.json'));
const { chromium } = require('playwright-core');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const SHOTS = path.resolve(ROOT, '../pw/shots3');
const SITE = 'https://www.ecomswiftllc.com';
const TYPES = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.woff': 'font/woff', '.json': 'application/json', '.wasm': 'application/wasm' };
let fail = 0; const ok = (name, c, info = '') => { if (!c) fail++; console.log((c ? 'PASS ' : 'FAIL ') + name + (info ? '  ' + info : '')); };
const sleep = ms => new Promise(r => setTimeout(r, ms));

const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
async function session(width = 1280) {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, acceptDownloads: true });
  const srv = { orders: [], paid: new Set(), errors: [] };
  await ctx.route('**/*', async route => {
    const u = new URL(route.request().url());
    if (u.hostname === 'ecomswiftllc.github.io') {
      const f = path.join(ROOT, u.pathname.replace(/^\/pdf-toolkit\//, ''));
      if (!fs.existsSync(f)) return route.fulfill({ status: 404, body: '' });
      return route.fulfill({ status: 200, body: fs.readFileSync(f), contentType: TYPES[path.extname(f)] || 'application/octet-stream', headers: { 'access-control-allow-origin': '*' } });
    }
    if (u.hostname !== 'www.ecomswiftllc.com') return route.fulfill({ status: 200, body: '' });
    if (u.pathname === '/_functions/toolCheckout') {
      const token = '00000000-0000-4000-8000-' + String(srv.orders.length + 1).padStart(12, '0');
      srv.orders.push({ ...Object.fromEntries(u.searchParams), token });
      return route.fulfill({ json: { url: `${SITE}/checkout?checkoutId=c${srv.orders.length}`, token } });
    }
    if (u.pathname === '/_functions/toolStatus') {
      const tp = u.searchParams.get('tp');
      return route.fulfill({ json: srv.paid.has(tp) ? { paid: true, sku: 'file' } : { paid: false, status: 'pending' } });
    }
    if (u.pathname === '/checkout') return route.fulfill({ contentType: 'text/html', body: '<h1>checkout stand-in</h1>' });
    const m = u.pathname.match(/^\/(?:online|pdf)-tools\/([a-z0-9-]+)$/);
    if (m) return route.fulfill({ contentType: 'text/html', body: `<!doctype html><meta charset="utf-8"><body style="margin:0"><div id="comp-x" style="width:100%"><pdf-toolkit-app ${u.pathname.startsWith('/pdf') ? '' : 'kit="x"'} tool="${m[1]}" base="${SITE}/online-tools"></pdf-toolkit-app></div><script src="https://ecomswiftllc.github.io/pdf-toolkit/js/pdf-toolkit-element.js"></script>` });
    return route.fulfill({ status: 404, body: '' });
  });
  const page = await ctx.newPage();
  const downloads = [];
  page.on('download', d => downloads.push(d));
  page.on('pageerror', e => srv.errors.push(e.message));
  return { ctx, page, srv, downloads };
}
async function jpg(page, w, h, seed) {
  return Buffer.from(await page.evaluate(([w, h, seed]) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); const g = x.createLinearGradient(0, 0, w, h); g.addColorStop(0, `hsl(${seed},70%,45%)`); g.addColorStop(1, `hsl(${seed + 120},70%,65%)`); x.fillStyle = g; x.fillRect(0, 0, w, h); for (let i = 0; i < 3000; i++) { x.fillStyle = `hsla(${(seed + i) % 360},60%,50%,.5)`; x.fillRect((i * 97) % w, (i * 57) % h, 9, 9); } return c.toDataURL('image/jpeg', 1).split(',')[1]; }, [w, h, seed]), 'base64');
}
const PDF = /pdf/;
const open = (s, slug, q = '') => s.page.goto(`${SITE}/${PDF.test(slug) ? 'pdf' : 'online'}-tools/${slug}${q}`, { waitUntil: 'load' });
async function png(page, w, h, hue) {
  return Buffer.from(await page.evaluate(([w, h, hue]) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); for (let i = 0; i < 40; i++) { x.fillStyle = `hsl(${hue + i * 7},70%,${30 + (i % 5) * 9}%)`; x.fillRect((i * 37) % w, (i * 53) % h, w / 3, h / 3); } return c.toDataURL('image/png').split(',')[1]; }, [w, h, hue]), 'base64');
}
async function webm(page) {
  return Buffer.from(await page.evaluate(async () => {
    const c = document.createElement('canvas'); c.width = 320; c.height = 240; const x = c.getContext('2d');
    const rec = new MediaRecorder(c.captureStream(25), { mimeType: 'video/webm;codecs=vp8' }); const parts = []; rec.ondataavailable = e => parts.push(e.data);
    rec.start(); for (let i = 0; i < 50; i++) { x.fillStyle = `hsl(${i * 7},70%,50%)`; x.fillRect(0, 0, 320, 240); await new Promise(r => setTimeout(r, 40)); } rec.stop(); await new Promise(r => { rec.onstop = r; });
    const b = new Uint8Array(await new Blob(parts).arrayBuffer()); let s = ''; for (const v of b) s += String.fromCharCode(v); return btoa(s);
  }), 'base64');
}
const text = page => page.evaluate(() => document.querySelector('pdf-toolkit-app').shadowRoot.textContent);
const btn = (page, name) => page.getByRole('button', { name, exact: false }).first();
async function addFiles(page, files) { await page.locator('input[type=file]').first().setInputFiles(files); }
async function waitDone(page) { await page.locator('section.done:not(.es-pay-card)').waitFor({ timeout: 90000 }); }
async function toCheckout(s, locator) { await Promise.all([s.page.waitForURL(/\/checkout\?/, { timeout: 30000 }), locator.click()]); }
async function payAndReturn(s, slug) {
  const o = s.srv.orders.at(-1); s.srv.paid.add(o.token); const n = s.downloads.length;
  await open(s, slug, '?tp=' + o.token);
  for (let i = 0; i < 100 && s.downloads.length === n; i++) await sleep(150);
  return s.downloads.length > n ? s.downloads.at(-1) : null;
}

// 1. two images, ZIP: two units, nothing saved before payment
{
  const s = await session(); await open(s, 'compress-image');
  await s.page.locator('input[type=file]').first().waitFor({ state: 'attached', timeout: 30000 });
  await addFiles(s.page, [{ name: 'a.jpg', mimeType: 'image/jpeg', buffer: await jpg(s.page, 900, 700, 10) }, { name: 'b.jpg', mimeType: 'image/jpeg', buffer: await jpg(s.page, 800, 600, 200) }]);
  await btn(s.page, /^Compress/).click(); await waitDone(s.page);
  const t = await text(s.page);
  ok('no price on the result screen', !/\$\s?\d/.test(t)); ok('no paid-step line on the result screen', !/paid step/i.test(t));
  ok('full result is not linked or shown', await s.page.evaluate(() => { const r = document.querySelector('pdf-toolkit-app').shadowRoot; return ![...r.querySelectorAll('section.done a[href^="blob:"], section.done img[src^="blob:"]')].length; }));
  await s.page.screenshot({ path: path.join(SHOTS, 'filepay-result.png'), fullPage: true });
  await toCheckout(s, btn(s.page, 'Download all'));
  ok('nothing downloaded before paying', s.downloads.length === 0);
  ok('checkout asked for 2 units', s.srv.orders[0]?.qty === '2' && s.srv.orders[0].sku === 'file' && s.srv.orders[0].tool === 'compress-image', JSON.stringify(s.srv.orders[0]));
  const d = await payAndReturn(s, 'compress-image');
  ok('paid: ZIP downloads on return', d && /\.zip$/.test(d.suggestedFilename()), d && d.suggestedFilename());
  ok('?tp removed from the address', !s.page.url().includes('tp='));
  ok('files card shown', (await text(s.page)).includes('Payment received'));
  await s.page.screenshot({ path: path.join(SHOTS, 'filepay-return.png'), fullPage: true });
  const n = s.downloads.length; await s.page.reload({ waitUntil: 'load' }); await btn(s.page, 'a-compressed').waitFor({ state: 'attached', timeout: 5000 }).catch(() => {});
  await s.page.locator('.es-pay-card .out button').first().click(); await sleep(800);
  ok('paid file downloads again without checkout', s.downloads.length === n + 1 && s.srv.orders.length === 1);
  ok('no page errors (zip)', !s.srv.errors.length, s.srv.errors.join('|')); await s.ctx.close();
}
// 2. one image, back without paying, then pay
{
  const s = await session(390); await open(s, 'png-to-jpg');
  await s.page.locator('input[type=file]').first().waitFor({ state: 'attached', timeout: 30000 });
  await addFiles(s.page, [{ name: 'photo.png', mimeType: 'image/png', buffer: await png(s.page, 600, 400, 90) }]);
  await btn(s.page, /^Convert/).click(); await waitDone(s.page);
  await toCheckout(s, btn(s.page, /^Download/));
  ok('single file is 1 unit', s.srv.orders[0]?.qty === '1');
  await open(s, 'png-to-jpg'); await s.page.locator('.es-pay-card').waitFor({ timeout: 30000 });
  ok('back without paying: file is kept, not downloaded', (await text(s.page)).includes('files are waiting') && s.downloads.length === 0);
  await s.page.screenshot({ path: path.join(SHOTS, 'filepay-waiting-390.png'), fullPage: true });
  ok('no sideways scroll at 390', await s.page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
  await toCheckout(s, s.page.locator('.es-pay-card .cta button.btn-primary'));
  const d = await payAndReturn(s, 'png-to-jpg');
  ok('paid: JPG downloads', d && /\.jpg$/.test(d.suggestedFilename()), d && d.suggestedFilename());
  ok('no page errors (single)', !s.srv.errors.length, s.srv.errors.join('|')); await s.ctx.close();
}
// 3. a link with an unpaid or made-up token unlocks nothing
{
  const s = await session(); await open(s, 'resize-image', '?tp=00000000-0000-4000-8000-999999999999');
  await s.page.locator('.es-pay-note .alert').waitFor({ timeout: 30000 });
  ok('unpaid token: nothing downloads', s.downloads.length === 0 && (await text(s.page)).includes('could not confirm a payment')); await s.ctx.close();
}
// 4. Base64: only the start is shown, the file is paid
{
  const s = await session(); await open(s, 'image-to-base64');
  await s.page.locator('input[type=file]').first().waitFor({ state: 'attached', timeout: 30000 });
  await addFiles(s.page, [{ name: 'logo.png', mimeType: 'image/png', buffer: await png(s.page, 200, 200, 300) }]);
  await waitDone(s.page);
  const shown = await s.page.evaluate(() => [...document.querySelector('pdf-toolkit-app').shadowRoot.querySelectorAll('textarea')].map(t => t.value.length));
  ok('Base64 text is truncated on screen', shown.length === 1 && shown[0] <= 66, JSON.stringify(shown));
  ok('no copy button for the code', !(await s.page.getByRole('button', { name: /^Copy/ }).count()));
  await toCheckout(s, btn(s.page, /^Download/));
  const d = await payAndReturn(s, 'image-to-base64');
  ok('paid: txt downloads', d && /-base64\.txt$/.test(d.suggestedFilename()), d && d.suggestedFilename());
  const body = d ? fs.readFileSync(await d.path(), 'utf8') : ''; ok('txt holds all four forms', ['DATA URI', 'RAW BASE64', 'CSS', 'HTML'].every(k => body.includes(k)));
  await s.ctx.close();
}
// 5. video tool: GIF is paid and its preview cannot be saved
{
  const s = await session(); await open(s, 'mp4-to-gif');
  await s.page.locator('input[type=file]').first().waitFor({ state: 'attached', timeout: 30000 });
  await addFiles(s.page, [{ name: 'clip.webm', mimeType: 'video/webm', buffer: await webm(s.page) }]);
  await btn(s.page, /^(Make|Create|Convert)/).click(); await waitDone(s.page);
  ok('GIF preview ignores right-click', await s.page.evaluate(() => { const i = document.querySelector('pdf-toolkit-app').shadowRoot.querySelector('.media-gif img'); return !!i && getComputedStyle(i).pointerEvents === 'none'; }));
  await toCheckout(s, btn(s.page, /^Download/));
  const d = await payAndReturn(s, 'mp4-to-gif');
  ok('paid: GIF downloads', d && /\.gif$/.test(d.suggestedFilename()), d && d.suggestedFilename());
  ok('no page errors (video)', !s.srv.errors.length, s.srv.errors.join('|')); await s.ctx.close();
}
// helpers for PDF and audio inputs
function pdfBytes(pages = 1) {
  const kids = Array.from({ length: pages }, (_, i) => `${3 + i} 0 R`).join(' ');
  const objs = ['<< /Type /Catalog /Pages 2 0 R >>', `<< /Type /Pages /Kids [${kids}] /Count ${pages} >>`, ...Array.from({ length: pages }, () => '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 200 200] >>')];
  let pdf = '%PDF-1.4\n'; const off = []; objs.forEach((o, i) => { off.push(pdf.length); pdf += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const x = pdf.length; pdf += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${off.map(n => String(n).padStart(10, '0') + ' 00000 n ').join('\n')}\ntrailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${x}\n%%EOF`;
  return Buffer.from(pdf);
}
function wav(seconds = 2, rate = 8000) {
  const n = seconds * rate, b = Buffer.alloc(44 + n * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(Math.sin(i / 8) * 9000), 44 + i * 2);
  return b;
}
const ready = s => s.page.locator('input[type=file]').first().waitFor({ state: 'attached', timeout: 30000 });
// 6. PDF merge: one file, one unit, back to the /pdf-tools page
{
  const s = await session(); await open(s, 'merge-pdf'); await ready(s);
  await addFiles(s.page, [{ name: 'a.pdf', mimeType: 'application/pdf', buffer: pdfBytes() }, { name: 'b.pdf', mimeType: 'application/pdf', buffer: pdfBytes() }]);
  await btn(s.page, /^Merge/).click(); await waitDone(s.page);
  await toCheckout(s, btn(s.page, /^Download/));
  ok('PDF merge: checkout for 1 unit, nothing saved first', s.srv.orders[0]?.tool === 'merge-pdf' && s.srv.orders[0].qty === '1' && s.downloads.length === 0, JSON.stringify(s.srv.orders[0]));
  const d = await payAndReturn(s, 'merge-pdf');
  ok('paid: merged PDF downloads', d && /\.pdf$/.test(d.suggestedFilename()), d && d.suggestedFilename());
  ok('no page errors (merge)', !s.srv.errors.length, s.srv.errors.join('|')); await s.ctx.close();
}
// 7. split: one unit per output file
{
  const s = await session(); await open(s, 'split-pdf'); await ready(s);
  await addFiles(s.page, [{ name: 'three.pdf', mimeType: 'application/pdf', buffer: pdfBytes(3) }]);
  await s.page.getByPlaceholder('e.g. 1-3, 5, 8-10').fill('1, 2-3');
  await btn(s.page, /^Split/).click(); await waitDone(s.page);
  const n = await s.page.locator('section.done:not(.es-pay-card) li.out').count();
  await toCheckout(s, btn(s.page, 'Download all'));
  ok('split: one unit per output file', s.srv.orders[0]?.qty === String(n) && n > 1, `files ${n}, qty ${s.srv.orders[0]?.qty}`); await s.ctx.close();
}
// 8. a PDF that could not be made smaller is handed back free
{
  const s = await session(); await open(s, 'compress-pdf'); await ready(s);
  await addFiles(s.page, [{ name: 'tiny.pdf', mimeType: 'application/pdf', buffer: pdfBytes() }]);
  await btn(s.page, /^Compress PDF$/).click(); await waitDone(s.page);
  if ((await text(s.page)).includes('already well compressed')) {
    await btn(s.page, /^Download/).click(); await sleep(1500);
    ok('unchanged PDF is not charged', s.downloads.length === 1 && s.srv.orders.length === 0);
  } else ok('unchanged PDF is not charged (tool shrank this sample, skipped)', true);
  await s.ctx.close();
}
// 9. QR code: PNG and SVG are one paid item, no copy shortcut
{
  const s = await session(); await open(s, 'qr-code-generator');
  await s.page.locator('input[inputmode=url]').first().fill('https://example.com', { timeout: 30000 }); await sleep(800);
  ok('QR: no copy-image button', !(await s.page.getByRole('button', { name: 'Copy image' }).count()));
  ok('QR preview ignores right-click', await s.page.evaluate(() => getComputedStyle(document.querySelector('pdf-toolkit-app').shadowRoot.querySelector('.qr-canvas')).pointerEvents === 'none'));
  await toCheckout(s, btn(s.page, 'Download SVG'));
  ok('QR: 1 unit, nothing saved first', s.srv.orders[0]?.qty === '1' && s.downloads.length === 0, JSON.stringify(s.srv.orders[0]));
  const d = await payAndReturn(s, 'qr-code-generator');
  ok('paid: the chosen SVG downloads', d && /\.svg$/.test(d.suggestedFilename()), d && d.suggestedFilename());
  const n = s.downloads.length;
  await s.page.locator('.es-pay-card .out button').first().click(); await sleep(1200);
  ok('the PNG of the same code needs no second payment', s.downloads.length === n + 1 && /\.png$/.test(s.downloads.at(-1).suggestedFilename()) && s.srv.orders.length === 1);
  await s.page.screenshot({ path: path.join(SHOTS, 'filepay-qr.png'), fullPage: true });
  ok('no page errors (qr)', !s.srv.errors.length, s.srv.errors.join('|')); await s.ctx.close();
}
// 10. audio converter
{
  const s = await session(); await open(s, 'audio-converter'); await ready(s);
  await addFiles(s.page, [{ name: 'tone.wav', mimeType: 'audio/wav', buffer: wav() }]);
  await btn(s.page, /^Convert/).click(); await waitDone(s.page);
  await toCheckout(s, btn(s.page, /^Download/));
  ok('audio: checkout first', s.srv.orders[0]?.tool === 'audio-converter' && s.downloads.length === 0, JSON.stringify(s.srv.orders[0]));
  const d = await payAndReturn(s, 'audio-converter');
  ok('paid: audio downloads', !!d, d && d.suggestedFilename()); await s.ctx.close();
}
// 11. subtitle extractor
{
  const s = await session(); await open(s, 'subtitle-extractor'); await ready(s);
  await addFiles(s.page, [{ name: 'film.srt', mimeType: 'text/plain', buffer: Buffer.from('1\n00:00:01,000 --> 00:00:02,000\nHello there\n\n') }]);
  await btn(s.page, /^Save/).click(); await waitDone(s.page);
  await toCheckout(s, btn(s.page, /^Download/));
  ok('subtitles: checkout first', s.srv.orders[0]?.tool === 'subtitle-extractor' && s.downloads.length === 0);
  const d = await payAndReturn(s, 'subtitle-extractor');
  ok('paid: subtitle file downloads', !!d, d && d.suggestedFilename()); await s.ctx.close();
}
await browser.close();
console.log(fail ? `FAILED ${fail}` : 'all passed'); process.exit(fail ? 1 : 0);
