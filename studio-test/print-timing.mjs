// Times every poster at 24 x 36 in (design units 2400 x 3600): SVG build + PNG export at the page dpi.   node studio-test/print-timing.mjs
import { createRequire } from 'node:module';
const require = createRequire('C:/Users/Pc/Downloads/shopify-tools-work/pw/node_modules/');
const { chromium } = require('playwright-core');
const PORT = process.env.PORT || 8783;
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
const page = await browser.newPage();
await page.route('**/favicon.ico', r => r.fulfill({ status: 204, body: '' }));
const errs = []; page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
await page.goto(`http://localhost:${PORT}/studio-test/harness.html`);
await page.waitForFunction(() => window.__ready, null, { timeout: 20000 });
const res = await page.evaluate(async () => {
  const { POSTER_TEMPLATES } = await import('/js/kits/studio/templates-poster.js'); const kit = await import('/js/kits/studio/pages-print.js');
  const { render, exp, model } = window.studio; const pg = kit.POSTER_PAGES.find(p => p.id === '24x36'); const out = [];
  for (const t of POSTER_TEMPLATES) {
    const b = kit.fitToPage(t, pg, undefined)(undefined);
    const n = model.normalise({ v: 1, id: 'p', tool: 'poster', name: t.name, page: { w: pg.w, h: pg.h, bleed: 0, unit: pg.unit, presetId: pg.id, dpi: pg.dpi }, bg: b.bg, els: b.els, meta: {} });
    const t0 = performance.now(); const r = await render.renderSVG(n, {}); const t1 = performance.now();
    const png = await exp.toPNG(n, {}); const t2 = performance.now();
    out.push({ id: t.id, build: Math.round(t1 - t0), png: Math.round(t2 - t1), px: png.pxW + 'x' + png.pxH, mb: +(png.size / 1e6).toFixed(1), els: n.els.length });
  }
  return out;
});
const sorted = [...res].sort((a, b) => b.png - a.png);
console.log('slowest 5 (ms svg / ms png):'); sorted.slice(0, 5).forEach(r => console.log(`  ${r.id}: ${r.build} / ${r.png}  ${r.px} ${r.mb} MB, ${r.els} elements`));
console.log('average:', Math.round(res.reduce((a, r) => a + r.build, 0) / res.length), '/', Math.round(res.reduce((a, r) => a + r.png, 0) / res.length), 'ms; count', res.length);
console.log('console errors:', errs.length ? errs : 'none');
await browser.close();
