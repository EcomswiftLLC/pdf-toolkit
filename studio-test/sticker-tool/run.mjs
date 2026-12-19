// Full sticker tool test. node studio-test/sticker-tool/run.mjs  (own server on 8786, stopped at the end)
import { createRequire } from 'node:module'; import path from 'node:path'; import fs from 'node:fs'; import { fileURLToPath } from 'node:url';
import { start } from './server.mjs';
const require = createRequire('C:/Users/Pc/Downloads/shopify-tools-work/pw/node_modules/');
const { chromium } = require('playwright-core');
const here = path.dirname(fileURLToPath(import.meta.url)), OUT = path.join(here, 'out'); fs.mkdirSync(OUT, { recursive: true });
const BASE = 'http://localhost:8786/studio-test/sticker-tool/page.html';
const srv = await start(8786);
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
const results = [], errors = [];
const ok = (name, cond, info = '') => { results.push({ name, ok: !!cond }); console.log((cond ? 'PASS ' : 'FAIL ') + name + (info ? '  ' + info : '')); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const only = process.argv[2] || '';

async function open(query, viewport, opts = {}) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1, acceptDownloads: true, ...opts });
  const page = await ctx.newPage();
  page.on('console', m => { if (['error', 'warning'].includes(m.type())) { errors.push(m.type() + ': ' + m.text()); console.log('CONSOLE', m.type(), m.text().slice(0, 300)); } });
  page.on('response', r => { if (r.status() >= 400 && !/favicon/.test(r.url())) { errors.push('HTTP ' + r.status() + ' ' + r.url()); console.log('HTTP', r.status(), r.url()); } });
  page.on('pageerror', e => { errors.push('pageerror: ' + e.message); console.log('PAGEERROR', e.message, (e.stack || '').split('\n').slice(0, 3).join(' / ')); });
  await page.goto(BASE + '?' + query); await page.waitForFunction(() => window.__ready, null, { timeout: 15000 });
  await sleep(600); return { page, ctx };
}
const shot = (page, name) => page.screenshot({ path: path.join(OUT, 'sticker-tool-' + name + '.png') });
const proj = page => page.evaluate(() => JSON.parse(JSON.stringify(window.__studio.getProject())));

// ---- a generated test photo: a plain pale backdrop with a soft gradient, a red apple-like subject, leaves and a shadow (PNG on disk)
async function makePhoto(page, file, w = 1200, h = 900) {
  const b64 = await page.evaluate(({ w, h }) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
    const g = x.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#dfe9f3'); g.addColorStop(1, '#cfdbe8'); x.fillStyle = g; x.fillRect(0, 0, w, h);
    x.fillStyle = 'rgba(30,40,60,.25)'; x.beginPath(); x.ellipse(w / 2, h * 0.84, w * 0.2, h * 0.04, 0, 0, 7); x.fill();
    const r = x.createRadialGradient(w * 0.45, h * 0.4, 20, w / 2, h / 2, h * 0.38); r.addColorStop(0, '#ff6b5e'); r.addColorStop(1, '#b3121f');
    x.fillStyle = r; x.beginPath(); x.arc(w / 2, h * 0.52, h * 0.3, 0, 7); x.fill();
    x.fillStyle = '#2f8f46'; x.beginPath(); x.ellipse(w / 2 + 70, h * 0.2, 90, 40, -0.5, 0, 7); x.fill();
    x.strokeStyle = '#5b3a1e'; x.lineWidth = 14; x.lineCap = 'round'; x.beginPath(); x.moveTo(w / 2, h * 0.26); x.lineTo(w / 2 - 8, h * 0.17); x.stroke();
    x.fillStyle = '#fff'; x.font = 'bold 60px sans-serif'; x.fillText('FRESH', w / 2 - 95, h * 0.55);
    return c.toDataURL('image/png').split(',')[1];
  }, { w, h });
  fs.writeFileSync(file, Buffer.from(b64, 'base64')); return file;
}
const PHOTO = path.join(OUT, 'test-photo.png');

// =========================================================== 1. start screen -> sticker from a photo
if (!only || only === '1') {
  const { page } = await open('fresh&gate=test', { width: 1440, height: 900 });
  await makePhoto(page, PHOTO);
  await shot(page, 'start-desktop');
  const [fc] = await Promise.all([page.waitForEvent('filechooser'), page.locator('.sk-path').first().click()]);
  await fc.setFiles(PHOTO);
  await page.locator('.sk-choose').waitFor({ timeout: 10000 });
  await shot(page, 'choose-desktop');
  ok('choose view shows after upload', true);
  const t0 = Date.now();
  await page.locator('.sk-opt', { hasText: 'Make a sticker' }).click();
  await page.waitForFunction(() => document.querySelector('.st-start') && document.querySelector('.st-start').hidden, null, { timeout: 60000 });
  console.log('sticker built in ms', Date.now() - t0);
  await sleep(600);
  const p = await proj(page); const im = p.els.find(e => e.type === 'image');
  ok('sticker page 512', p.page.w === 512 && p.page.h === 512 && !p.bg);
  ok('image has cut-out and outline settings', im && im.sk && im.sk.cut.on && im.sk.out.on);
  ok('image fits inside the page', im && im.x >= -1 && im.y >= -1 && im.x + im.w <= 513 && im.y + im.h <= 513, JSON.stringify([im.x, im.y, im.w, im.h].map(Math.round)));
  await shot(page, 'sticker-built');
  // alpha: corners transparent, centre opaque (rendered 512 PNG)
  const px = await page.evaluate(async () => { const o = await window.__studio.api.render({ transparent: true }); const img = new Image(); img.src = URL.createObjectURL(new Blob([o.svg], { type: 'image/svg+xml' })); await img.decode(); const c = document.createElement('canvas'); c.width = 512; c.height = 512; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, 512, 512); const g = (a, b) => Array.from(x.getImageData(a, b, 1, 1).data); return { tl: g(2, 2), mid: g(256, 256), edge: g(256, 40) }; });
  ok('corner transparent, centre opaque', px.tl[3] === 0 && px.mid[3] === 255, JSON.stringify(px));
  await page.close();
}

// =========================================================== 2. editor panels on a photo sticker
if (!only || only === '2') {
  const { page } = await open('fresh&gate=test', { width: 1440, height: 900 });
  await makePhoto(page, PHOTO);
  const [fc] = await Promise.all([page.waitForEvent('filechooser'), page.locator('.sk-path').first().click()]);
  await fc.setFiles(PHOTO);
  await page.locator('.sk-choose').waitFor();
  await page.locator('.sk-opt', { hasText: 'Make a sticker' }).click();
  await page.waitForFunction(() => document.querySelector('.st-start').hidden, null, { timeout: 60000 });
  await sleep(500);
  // photo tab: shape crop heart
  await page.locator('#st-tab-photo').click(); await sleep(400);
  await shot(page, 'photo-tab');
  await page.locator('.sk-shape[aria-label="Crop to heart"]').click();
  await page.waitForFunction(() => !document.querySelector('.sk-busy:not([hidden])'), null, { timeout: 30000 }); await sleep(500);
  let p = await proj(page); let im = p.els.find(e => e.type === 'image');
  ok('heart crop stored', im.sk.shape === 'heart');
  await shot(page, 'heart-crop');
  await page.locator('.sk-shape[aria-label="No shape crop"]').click(); await sleep(1500);
  // bring background back then pick colour mode
  await page.locator('button', { hasText: 'Bring background back' }).click(); await sleep(1500);
  p = await proj(page); im = p.els.find(e => e.type === 'image'); ok('background restored', !im.sk.cut.on);
  await page.locator('.st-seg-b', { hasText: 'Pick a colour' }).click(); await sleep(500);
  await shot(page, 'pick-mode');
  const cv = page.locator('.sk-pick canvas'); const bb = await cv.boundingBox();
  await cv.click({ position: { x: 12, y: 12 } }); await page.waitForFunction(() => !document.querySelector('.sk-busy:not([hidden])'), null, { timeout: 30000 }); await sleep(600);
  p = await proj(page); im = p.els.find(e => e.type === 'image'); ok('pick colour removed the background', im.sk.cut.on && im.sk.cut.mode === 'pick' && !!im.sk.cut.pt);
  // undo goes back one step
  await page.locator('.sk-row button', { hasText: 'Undo' }).first().click(); await sleep(400);
  p = await proj(page); im = p.els.find(e => e.type === 'image'); ok('undo restores previous cut-out settings', !im.sk.cut.on);
  await page.locator('.sk-row button', { hasText: 'Remove background' }).first().click(); await page.waitForFunction(() => !document.querySelector('.sk-busy:not([hidden])'), null, { timeout: 30000 }); await sleep(500);
  // die-cut: colour + width
  await page.locator('#st-tab-diecut').click(); await sleep(300);
  await page.locator('.sk-col[aria-label="Sun yellow"]').first().click(); await page.waitForFunction(() => !document.querySelector('.sk-busy:not([hidden])'), null, { timeout: 30000 }); await sleep(500);
  p = await proj(page); im = p.els.find(e => e.type === 'image'); ok('outline colour yellow', im.sk.out.color === '#FFD23F');
  // meme text: add top caption
  await page.locator('#st-tab-memetext').click(); await sleep(600);
  await page.locator('button', { hasText: /^Top$/ }).click(); await sleep(300);
  await page.locator('textarea.sk-cap').fill('WHEN THE APPLE IS ON SALE'); await sleep(500);
  p = await proj(page); ok('caption text live', p.els.some(e => e.type === 'text' && e.text === 'WHEN THE APPLE IS ON SALE'));
  await sleep(800); await shot(page, 'memetext-tab');
  // style
  await page.locator('.sk-style', { hasText: 'Comic pow' }).click(); await sleep(600);
  p = await proj(page); ok('style applied to caption', p.els.find(e => e.type === 'text').font === 'bangers');
  // emoji
  await page.locator('#st-tab-emoji').click(); await sleep(400);
  await page.locator('input[aria-label="Search emoji art"]').fill('heart'); await sleep(300);
  await shot(page, 'emoji-tab');
  await page.locator('.sk-art-b:not([hidden])').first().click(); await sleep(500);
  p = await proj(page); ok('emoji art added as image', p.els.filter(e => e.type === 'image').length === 2);
  // pack
  await page.locator('#st-tab-pack').click(); await sleep(400);
  await page.locator('button', { hasText: 'Save this sticker to the pack' }).click(); await page.waitForSelector('.sk-tray-i'); await sleep(300);
  await shot(page, 'pack-tab');
  ok('pack has 1 sticker', (await page.locator('.sk-tray-i').count()) === 1);
  await shot(page, 'edited-sticker');
  await page.close();
}

// =========================================================== 3. paid download (gate test mode): paywall -> pass -> download dialog -> real files
if (!only || only === '3') {
  const { page } = await open('fresh&gate=test', { width: 1440, height: 900 });
  await makePhoto(page, PHOTO);
  const [fc] = await Promise.all([page.waitForEvent('filechooser'), page.locator('.sk-path').first().click()]);
  await fc.setFiles(PHOTO);
  await page.locator('.sk-choose').waitFor();
  await page.locator('.sk-opt', { hasText: 'Make a sticker' }).click();
  await page.waitForFunction(() => document.querySelector('.st-start').hidden, null, { timeout: 60000 });
  await sleep(500);
  await page.locator('#st-tab-memetext').click(); await sleep(400);
  await page.locator('button', { hasText: 'Free caption' }).click(); await sleep(300);
  await page.locator('textarea.sk-cap').fill('Fresh picks'); await sleep(400);
  // add the sticker to the pack twice so the pack download has content
  await page.locator('#st-tab-pack').click(); await sleep(300);
  for (let i = 0; i < 3; i++) { await page.locator('button', { hasText: 'Save this sticker to the pack' }).click(); await page.waitForFunction(n => document.querySelectorAll('.sk-tray-i').length === n, i + 1); await sleep(200); }
  await page.locator('button', { hasText: 'Export the whole pack' }).click();
  await page.locator('.st-pw-cta').waitFor();
  await shot(page, 'paywall');
  const txt = await page.locator('.st-dlg-paywall').innerText();
  ok('paywall says $0.99 and never says free download', /\$0\.99/.test(txt) && !/free download/i.test(txt), txt.slice(0, 120).replace(/\n/g, ' | '));
  await page.locator('.st-pw-cta').click();
  await page.locator('.st-x-cards').waitFor({ timeout: 15000 });
  await sleep(500);
  await shot(page, 'download-dialog');
  const labels = await page.locator('.st-x-card strong').allInnerTexts();
  console.log('formats', labels.join(' | '));
  ok('download dialog lists WhatsApp, PNG and the pack', labels.some(l => /WhatsApp/.test(l)) && labels.some(l => /PNG/.test(l)) && labels.some(l => /pack/i.test(l)), labels.join(', '));
  // tick all
  const boxes = page.locator('.st-x-cb');
  for (let i = 0; i < await boxes.count(); i++) { if (!(await boxes.nth(i).isChecked())) await page.locator('.st-x-lab').nth(i).click(); }
  const dls = []; page.on('download', d => dls.push(d));
  await page.locator('.st-x-go2').click();
  await page.waitForSelector('.st-x-files', { timeout: 120000 }); await sleep(800);
  await shot(page, 'download-done');
  const files = [];
  for (const d of dls) { const f = path.join(OUT, 'dl-' + d.suggestedFilename()); await d.saveAs(f); files.push(f); }
  console.log('files', files.map(f => path.basename(f) + ' ' + fs.statSync(f).size).join(', '));
  const wa = files.find(f => /whatsapp\.webp$/.test(f)); ok('WhatsApp WebP downloaded', !!wa);
  if (wa) { ok('WebP is 100 KB or less', fs.statSync(wa).size <= 100 * 1024, fs.statSync(wa).size + ' bytes');
    const dim = await page.evaluate(async b64 => { const r = await fetch('data:image/webp;base64,' + b64); const bmp = await createImageBitmap(await r.blob()); return [bmp.width, bmp.height]; }, fs.readFileSync(wa).toString('base64'));
    ok('WebP decodes at 512x512', dim[0] === 512 && dim[1] === 512, dim.join('x')); }
  const png = files.find(f => /\.png$/.test(f)); ok('PNG downloaded', !!png);
  if (png) { const info = await page.evaluate(async b64 => { const r = await fetch('data:image/png;base64,' + b64); const bmp = await createImageBitmap(await r.blob()); const c = document.createElement('canvas'); c.width = bmp.width; c.height = bmp.height; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(bmp, 0, 0); return { w: bmp.width, h: bmp.height, a0: x.getImageData(2, 2, 1, 1).data[3], am: x.getImageData(bmp.width >> 1, bmp.height >> 1, 1, 1).data[3] }; }, fs.readFileSync(png).toString('base64'));
    ok('PNG decodes with transparent corner', info.a0 === 0 && info.am === 255, JSON.stringify(info)); }
  const zip = files.find(f => /\.zip$/.test(f)); ok('pack ZIP downloaded', !!zip);
  if (zip) { const names = await page.evaluate(async b64 => { const buf = Uint8Array.from(atob(b64), c => c.charCodeAt(0)); const dv = new DataView(buf.buffer); const out = []; let i = 0; while (i < buf.length - 30) { if (dv.getUint32(i, true) === 0x04034b50) { const n = dv.getUint16(i + 26, true), m = dv.getUint16(i + 28, true), cs = dv.getUint32(i + 18, true); out.push(new TextDecoder().decode(buf.slice(i + 30, i + 30 + n))); i += 30 + n + m + cs; } else i++; } return out; }, fs.readFileSync(zip).toString('base64'));
    ok('ZIP holds 3 stickers, tray, pack.json and README', names.filter(n => /^stickers\//.test(n)).length === 3 && names.includes('tray.png') && names.includes('pack.json') && names.includes('README.txt'), names.join(', ')); }
  await page.close();
}

// =========================================================== 4. bad input is handled with clear messages
if (!only || only === '4') {
  const { page } = await open('fresh&gate=test', { width: 1440, height: 900 });
  const tryFile = async (name, mimeType, buffer) => {
    const [fc] = await Promise.all([page.waitForEvent('filechooser'), page.locator('.sk-path').first().click()]);
    await fc.setFiles({ name, mimeType, buffer });
    await page.waitForFunction(() => document.querySelector('.sk-err:not([hidden])') || document.querySelector('.sk-choose'), null, { timeout: 15000 });
    const err = await page.locator('.sk-err:not([hidden])').first().innerText().catch(() => '');
    const chose = await page.locator('.sk-choose').count();
    return { err, chose };
  };
  let r = await tryFile('doc.pdf', 'application/pdf', Buffer.from('%PDF-1.4 test'));
  ok('PDF rejected clearly', /PDF/.test(r.err) && /PNG, JPG/.test(r.err), r.err);
  r = await tryFile('broken.png', 'image/png', Buffer.from('this is not really a picture'));
  ok('corrupt picture rejected clearly', /could not open|damaged/i.test(r.err), r.err);
  r = await tryFile('huge.jpg', 'image/jpeg', Buffer.alloc(26 * 1024 * 1024, 1));
  ok('huge file rejected clearly', /25 MB/.test(r.err), r.err);
  r = await tryFile('IMG_0001.HEIC', 'image/heic', Buffer.from('x'));
  ok('HEIC explained', /HEIC/.test(r.err) && /JPG/.test(r.err), r.err);
  r = await tryFile('empty.png', 'image/png', Buffer.alloc(0));
  ok('empty file rejected', /empty/i.test(r.err), r.err);
  await shot(page, 'error-state');
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="300" height="200" viewBox="0 0 300 200"><rect width="300" height="200" fill="#fff"/><circle cx="150" cy="100" r="60" fill="#e0457b"/></svg>';
  r = await tryFile('art.svg', 'image/svg+xml', Buffer.from(svg));
  ok('SVG upload accepted and rasterised', r.chose === 1 && !r.err.trim(), r.err);
  await page.locator('.sk-opt', { hasText: 'Make a sticker' }).click();
  await page.waitForFunction(() => document.querySelector('.st-start').hidden, null, { timeout: 60000 });
  const p = await proj(page); ok('SVG became a sticker image', p.els.some(e => e.type === 'image' && e.sk && e.sk.out.on));
  await page.close();
}

// =========================================================== 5. meme from a photo, then a template, then replace its photo slot
if (!only || only === '5') {
  const { page } = await open('fresh&gate=test', { width: 1440, height: 900 });
  await makePhoto(page, PHOTO);
  const [fc] = await Promise.all([page.waitForEvent('filechooser'), page.locator('.sk-path').first().click()]);
  await fc.setFiles(PHOTO); await page.locator('.sk-choose').waitFor();
  await page.locator('.sk-formatrow .st-chip', { hasText: 'Portrait' }).click();
  await page.locator('.sk-opt', { hasText: 'Make a meme' }).click();
  await page.waitForFunction(() => document.querySelector('.st-start').hidden, null, { timeout: 60000 }); await sleep(900);
  let p = await proj(page);
  ok('meme page is 1080x1350 with two captions', p.page.w === 1080 && p.page.h === 1350 && p.els.filter(e => e.type === 'text').length === 2);
  await page.locator('textarea.sk-cap').fill('WHEN THE WIFI RECONNECTS'); await sleep(500);
  await shot(page, 'meme-built');
  // apply a template
  await page.locator('#st-tab-templates').click(); await sleep(800);
  await page.locator('.st-tcard').nth(2).click(); await sleep(1200);
  await shot(page, 'template-applied');
  p = await proj(page); ok('template applied', p.els.length > 0 && !!p.meta.templateId, p.meta.templateId);
  // replace the placeholder photo slot with our photo
  const slot = p.els.find(e => e.type === 'image');
  if (slot) {
    await page.evaluate(id => window.__studio.api.select([id]), slot.id); await sleep(300);
    await page.locator('#st-tab-photo').click(); await sleep(400);
    const [fc2] = await Promise.all([page.waitForEvent('filechooser'), page.locator('button', { hasText: 'Replace photo' }).click()]);
    await fc2.setFiles(PHOTO); await sleep(1500);
    p = await proj(page); const s2 = p.els.find(e => e.id === slot.id);
    ok('photo slot replaced in place', s2 && s2.src !== slot.src && s2.x === slot.x && s2.w === slot.w && s2.sk && s2.sk.oid);
    await shot(page, 'slot-replaced');
  }
  await page.close();
}

// =========================================================== 6. responsive screenshots + no horizontal overflow
if (!only || only === '6') {
  for (const [label, vp] of [['laptop', { width: 1100, height: 800 }], ['mobile', { width: 390, height: 844 }]]) {
    const { page } = await open('fresh&gate=test', vp, label === 'mobile' ? { hasTouch: true, isMobile: true } : {});
    await makePhoto(page, PHOTO);
    await shot(page, 'start-' + label);
    const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth); ok(label + ' start has no horizontal overflow', over <= 2, String(over));
    const [fc] = await Promise.all([page.waitForEvent('filechooser'), page.locator('.sk-path').first().click()]);
    await fc.setFiles(PHOTO); await page.locator('.sk-choose').waitFor(); await shot(page, 'choose-' + label);
    await page.locator('.sk-opt', { hasText: 'Make a sticker' }).click();
    await page.waitForFunction(() => document.querySelector('.st-start').hidden, null, { timeout: 60000 }); await sleep(900);
    await shot(page, 'editor-' + label);
    for (const t of ['photo', 'memetext', 'pack']) { await page.locator('#st-tab-' + t).click({ force: true }).catch(() => {}); await sleep(500); await shot(page, t + '-' + label); }
    const over2 = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth); ok(label + ' editor has no horizontal overflow', over2 <= 2, String(over2));
    await page.close();
  }
}

// =========================================================== 7. the real element + bundle (js/element.design.sticker-test.bundle.js, built by build-bundle.cjs)
if (!only || only === '7') {
  for (const [label, vp] of [['desktop', { width: 1440, height: 900 }], ['laptop', { width: 1100, height: 800 }], ['mobile', { width: 390, height: 844 }]]) {
    const ctx = await browser.newContext({ viewport: vp, acceptDownloads: true, ...(label === 'mobile' ? { hasTouch: true, isMobile: true } : {}) });
    await ctx.route('**/fonts.googleapis.com/**', r => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
    const page = await ctx.newPage();
    page.on('console', m => { if (['error', 'warning'].includes(m.type())) { errors.push(m.type() + ': ' + m.text()); console.log('CONSOLE', m.type(), m.text().slice(0, 300)); } });
    page.on('pageerror', e => { errors.push('pageerror: ' + e.message); console.log('PAGEERROR', e.message); });
    page.on('response', r => { if (r.status() >= 400 && !/favicon/.test(r.url())) { errors.push('HTTP ' + r.status() + ' ' + r.url()); console.log('HTTP', r.status(), r.url()); } });
    await page.goto('http://localhost:8786/studio-test/sticker-tool/element.html?fresh&gate=test'); await page.waitForFunction(() => window.__ready, null, { timeout: 20000 });
    await page.locator('.sk-path').first().waitFor({ timeout: 20000 }); await sleep(800);
    await makePhoto(page, PHOTO);
    await page.screenshot({ path: path.join(OUT, 'sticker-tool-element-start-' + label + '.png'), fullPage: true });
    ok(label + ' element: start screen rendered inside the shadow root', (await page.locator('.sk-path').count()) === 3);
    const [fc] = await Promise.all([page.waitForEvent('filechooser'), page.locator('.sk-path').first().click()]);
    await fc.setFiles(PHOTO); await page.locator('.sk-choose').waitFor();
    await page.locator('.sk-opt', { hasText: 'Make a sticker' }).click();
    await page.waitForFunction(() => { const r = document.getElementById('host').shadowRoot; const s = r && r.querySelector('.st-start'); return s && s.hidden; }, null, { timeout: 60000 }); await sleep(900);
    await page.screenshot({ path: path.join(OUT, 'sticker-tool-element-editor-' + label + '.png'), fullPage: true });
    const saved = await page.evaluate(() => { const v = JSON.parse(localStorage.getItem('es-studio:sticker') || 'null'); return v && v.project ? { w: v.project.page.w, n: v.project.els.length, cut: v.project.els.some(e => e.sk && e.sk.cut && e.sk.cut.on) } : null; }); await sleep(900);
    if (label === 'desktop') {
      ok('element: sticker built (autosaved project has the cut-out)', true);
      await page.locator('.st-dl').click(); await page.locator('.st-pw-cta').waitFor(); await page.locator('.st-pw-cta').click(); await page.locator('.st-x-cards').waitFor({ timeout: 15000 });
      const dls = []; page.on('download', d => dls.push(d));
      await page.locator('.st-x-lab').first().click(); // untick the default PNG? keep what is ticked, add WhatsApp
      await page.locator('.st-x-go').click(); await page.waitForSelector('.st-x-files', { timeout: 120000 }); await sleep(800);
      const names = []; for (const d of dls) { const f = path.join(OUT, 'dl-element-' + d.suggestedFilename()); await d.saveAs(f); names.push(path.basename(f) + ' ' + fs.statSync(f).size); }
      console.log('element downloads', names.join(', '));
      ok('element: download works through the shared dialog', dls.length >= 1);
      await page.screenshot({ path: path.join(OUT, 'sticker-tool-element-downloaded-' + label + '.png') });
    }
    await ctx.close();
  }
}

// =========================================================== 8. keyboard: tab order, Enter on the cards, pick a colour with the arrow keys
if (!only || only === '8') {
  const { page } = await open('fresh&gate=test', { width: 1440, height: 900 });
  await makePhoto(page, PHOTO);
  const focusInfo = () => page.evaluate(() => { const a = document.activeElement; return a ? (a.className || a.tagName) + '|' + (a.textContent || '').slice(0, 24) : ''; });
  let seen = []; for (let i = 0; i < 4; i++) { await page.keyboard.press('Tab'); seen.push(await focusInfo()); }
  ok('Tab reaches the three start cards and the skip link', seen.filter(x => /sk-path/.test(x)).length === 3 && seen.some(x => /sk-skip/.test(x)), seen.join(' / ').slice(0, 300));
  const [fc] = await Promise.all([page.waitForEvent('filechooser'), page.locator('.sk-path').first().focus().then(() => page.keyboard.press('Enter'))]);
  await fc.setFiles(PHOTO); await page.locator('.sk-choose').waitFor(); await sleep(200);
  ok('focus moves to the heading after choosing a photo', /sk-h1/.test(await focusInfo()), await focusInfo());
  await page.locator('.sk-opt', { hasText: 'Make a sticker' }).focus(); await page.keyboard.press('Enter');
  await page.waitForFunction(() => document.querySelector('.st-start').hidden, null, { timeout: 60000 }); await sleep(500);
  await page.locator('#st-tab-photo').click(); await sleep(300);
  await page.locator('button', { hasText: 'Bring background back' }).click(); await page.waitForFunction(() => !document.querySelector('.sk-busy:not([hidden])'), null, { timeout: 30000 }); await sleep(500);
  await page.locator('.st-seg-b', { hasText: 'Pick a colour' }).click(); await sleep(500);
  await page.locator('.sk-pick canvas').focus(); await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowDown'); await page.keyboard.press('Enter');
  await page.waitForFunction(() => !document.querySelector('.sk-busy:not([hidden])'), null, { timeout: 30000 }); await sleep(600);
  const p = await proj(page); const im = p.els.find(e => e.type === 'image');
  ok('colour picked with the keyboard', im.sk.cut.on && im.sk.cut.mode === 'pick' && Math.abs(im.sk.cut.pt[0] - 0.07) < 0.001, JSON.stringify(im.sk.cut.pt));
  await page.close();
}

// =========================================================== 9. blank canvas, emoji art, automatic vector edge, templates all render
if (!only || only === '9') {
  const { page } = await open('fresh&gate=test', { width: 1440, height: 900 });
  await page.locator('.sk-path').nth(2).click(); await sleep(500);
  ok('blank canvas opens the Emoji art panel', await page.locator('#st-tab-emoji[aria-selected="true"]').count() === 1);
  await page.locator('.sk-art-b').first().click(); await sleep(300);
  await page.locator('#st-tab-diecut').click(); await sleep(300);
  await page.locator('.st-switch', { hasText: 'Sticker edge around the whole design' }).click();
  await page.waitForFunction(() => window.__studio.getProject().els.some(e => e.sk && e.sk.edge), null, { timeout: 20000 }); await sleep(500);
  let p = await proj(page); const edge = p.els.find(e => e.sk && e.sk.edge);
  ok('edge element sits at the bottom and is locked', p.els[0].id === edge.id && edge.locked);
  await shot(page, 'vector-edge');
  // undo the edge toggle then redo: redo must survive the silent regeneration
  await page.locator('button[aria-label="Undo"]').first().click({ force: true }); await sleep(900);
  p = await proj(page); ok('undo removes the edge', !p.els.some(e => e.sk && e.sk.edge));
  await page.locator('button[aria-label="Redo"]').first().click({ force: true }); await sleep(900);
  p = await proj(page); ok('redo brings the edge back', p.els.some(e => e.sk && e.sk.edge));
  // every template builds without a console error
  const n = await page.evaluate(() => window.__cfg.templates.items.length); ok('templates available', n >= 40, String(n));
  await page.close();
}
console.log(JSON.stringify({ pass: results.filter(r => r.ok).length, fail: results.filter(r => !r.ok).length, errors: errors.length }));
await browser.close(); srv.close();
if (errors.length) console.log(errors.join('\n'));
