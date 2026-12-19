// Contact sheets of every sticker/meme template at design size and at a second format.
// usage: python -m http.server 8784 (repo root) ; node studio-test/sticker-sheet.mjs
import { createRequire } from 'node:module';
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const require = createRequire('C:/Users/Pc/Downloads/shopify-tools-work/pw/node_modules/');
const { chromium } = require('playwright-core');
const here = path.dirname(fileURLToPath(import.meta.url)), OUT = path.join(here, 'out'); fs.mkdirSync(OUT, { recursive: true });
const PORT = process.env.PORT || 8784;
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
const errors = []; page.on('console', m => { if (m.type() === 'error' && !/favicon/.test(m.location().url || '')) errors.push(m.text()); }); page.on('pageerror', e => errors.push('pageerror: ' + e.message));
await page.goto(`http://localhost:${PORT}/studio-test/sticker-harness.html`);
await page.waitForFunction(() => window.__ready, null, { timeout: 30000 });
const meta = await page.evaluate(() => ({ cats: H.tpl.STICKER_CATS, items: H.tpl.STICKER_TEMPLATES.map(t => ({ id: t.id, cat: t.cat, name: t.name })) }));
console.log('templates', meta.items.length, 'cats', meta.cats.length);
const fails = [];
// render all (design size + second format) into the page as thumbnails
const report = await page.evaluate(async () => {
  const { model, exp, tpl, MEME_FORMATS } = H;
  const sel = { 'meme-square': 'meme-portrait', 'meme-portrait': 'meme-wide', 'meme-story': 'meme-square', 'meme-wide': 'meme-square', 'meme-classic': 'meme-story', 'sticker-whatsapp': 'sticker-large' };
  const idOf = pg => (MEME_FORMATS.find(f => f.w === pg.w && f.h === pg.h) || {}).id;
  const scaleEl = (e, s, ox, oy) => {
    e.x = ox + e.x * s; e.y = oy + e.y * s; e.w *= s; e.h *= s;
    if (e.type === 'text') { e.size = Math.max(4, e.size * s); if (e.stroke) e.stroke.w *= s; if (e.bg) { e.bg.padX *= s; e.bg.padY *= s; e.bg.radius *= s; } }
    if (e.type === 'shape') { e.radius = (e.radius || 0) * s; if (e.stroke) e.stroke.w *= s; }
    if (e.shadow) { e.shadow.x *= s; e.shadow.y *= s; e.shadow.blur *= s; }
  };
  const results = [];
  const root = document.getElementById('out'); root.innerHTML = '';
  for (const t of tpl.STICKER_TEMPLATES) {
    const built = t.build();
    const p = model.newProject('sticker', { w: t.page.w, h: t.page.h, unit: 'px' });
    p.bg = built.bg; p.els = built.els; const np = model.normalise(p);
    const sc = Math.min(1, 520 / Math.max(t.page.w, t.page.h)) * (t.page.w <= 512 ? 1 : 1);
    const t0 = performance.now();
    const png = await exp.toPNG(np, { scale: t.page.w <= 512 ? 1 : sc, transparent: false });
    const ms = performance.now() - t0;
    const url1 = URL.createObjectURL(png);
    // second format
    const tid = idOf(t.page) || 'sticker-whatsapp'; const f2 = MEME_FORMATS.find(f => f.id === sel[tid]);
    const p2 = JSON.parse(JSON.stringify(np)); const s = Math.min(f2.w / np.page.w, f2.h / np.page.h), ox = (f2.w - np.page.w * s) / 2, oy = (f2.h - np.page.h * s) / 2;
    p2.page = { ...p2.page, w: f2.w, h: f2.h }; for (const e of p2.els) scaleEl(e, s, ox, oy);
    const np2 = model.normalise(p2);
    const png2 = await exp.toPNG(np2, { scale: Math.min(1, 520 / Math.max(f2.w, f2.h)) });
    const warnings = (png.warnings || []).concat((png2.warnings || []).map(x => '[2nd] ' + x));
    results.push({ id: t.id, cat: t.cat, name: t.name, ms: Math.round(ms), pw: png.pxW, ph: png.pxH, w2: f2.w, h2: f2.h, warnings, url1, url2: URL.createObjectURL(png2), size1: png.size });
  }
  window.__res = results;
  return results.map(r => ({ id: r.id, cat: r.cat, ms: r.ms, warnings: r.warnings }));
});
for (const r of report) { if (r.warnings.length) { fails.push(r.id + ': ' + r.warnings.join(' | ')); } }
console.log('render ms max', Math.max(...report.map(r => r.ms)), 'warnings on', fails.length);
fails.forEach(f => console.log('WARN', f));
// build sheets per category
for (const c of meta.cats) {
  for (const which of ['1', '2']) {
    await page.evaluate(({ cat, which }) => {
      const root = document.getElementById('out'); root.innerHTML = '';
      root.style.cssText = 'font:14px Arial;padding:16px;display:flex;flex-wrap:wrap;gap:16px;background:#e8eaf0;width:1568px';
      for (const r of window.__res.filter(r => r.cat === cat)) {
        const cell = document.createElement('div'); cell.style.cssText = 'width:300px';
        const img = document.createElement('img'); img.src = which === '1' ? r.url1 : r.url2; img.style.cssText = 'width:300px;display:block;border-radius:6px;background:repeating-conic-gradient(#fff 0 25%,#d9dce4 0 50%) 0 0/20px 20px';
        const lab = document.createElement('div'); lab.textContent = r.id + (which === '1' ? '' : ' @' + r.w2 + 'x' + r.h2); lab.style.cssText = 'margin-top:4px;color:#222';
        cell.append(img, lab); root.append(cell);
      }
    }, { cat: c.id, which });
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(OUT, `sticker-sheet-${c.id}${which === '2' ? '-fmt2' : ''}.png`), fullPage: true });
  }
}

// brand stickers with awkward brands: very long name, one letter, light accent, accents in the name
await page.evaluate(async () => {
  const { model, exp, tpl } = H; const root = document.getElementById('out'); root.innerHTML = '';
  root.style.cssText = 'font:14px Arial;padding:16px;display:flex;flex-wrap:wrap;gap:12px;background:#e8eaf0;width:1568px';
  const brands = [
    { name: 'The Extraordinarily Long Company Name & Sons Ltd', tagline: 'Fine goods for every kitchen, since forever', initials: 'TE', palette: { accent: '#FFC83D', fg: '#14172B' }, fonts: { head: 'fraunces' } },
    { name: 'Nu', tagline: 'Tiny', initials: 'N', palette: { accent: '#0F7B62', fg: '#0F7B62' } },
    { name: 'Caf\u00e9 Z\u00e9phyr', tagline: 'Coffee & pastry', palette: { accent: '#E03A3E' } },
  ];
  for (const b of brands) for (const t of tpl.STICKER_TEMPLATES.filter(t => t.cat === 'brand')) {
    const bl = t.build(b); const p = model.newProject('sticker', { w: 512, h: 512, unit: 'px' }); p.bg = bl.bg; p.els = bl.els;
    const png = await exp.toPNG(model.normalise(p), { scale: 0.5 });
    const img = document.createElement('img'); img.src = URL.createObjectURL(png); img.style.cssText = 'width:256px;border-radius:6px;background:repeating-conic-gradient(#fff 0 25%,#d9dce4 0 50%) 0 0/20px 20px'; root.append(img);
    for (const w of png.warnings) console.warn('brand warn ' + w);
  }
  await Promise.all([...root.querySelectorAll('img')].map(i => i.decode()));
});
await page.screenshot({ path: path.join(OUT, 'sticker-sheet-brand-variants.png'), fullPage: true });
console.log('console errors', errors.length, errors.slice(0, 5));
await browser.close();
