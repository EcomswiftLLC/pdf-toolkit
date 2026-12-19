// Measures per-character advances (1/1000 em, base-36 pairs) for every studio font at 400 and 700 -> prints the FONT_ADV table for pages-print.js
// node studio-test/print-metrics.mjs > table.txt   (needs the python server on 8783)
import { createRequire } from 'node:module';
const require = createRequire('C:/Users/Pc/Downloads/shopify-tools-work/pw/node_modules/');
const { chromium } = require('playwright-core');
const PORT = process.env.PORT || 8783;
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
const page = await browser.newPage();
await page.goto(`http://localhost:${PORT}/studio-test/harness.html`);
await page.waitForFunction(() => window.__ready, null, { timeout: 20000 });
const CH = " abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.,'&$%-:!?()/+@#";
const out = await page.evaluate(async CH => {
  const { fonts, render, model } = window.studio; const res = {};
  const w = async (f, wt, s) => (await render.layoutText(model.newEl('text', { text: s, font: f, weight: wt, size: 1000, w: 9e6, fit: 'none', ls: 0 }))).lines[0].w;
  for (const f of fonts.FONTS) {
    const row = [];
    for (const wt of [400, 700]) {
      const base = await w(f.id, wt, 'aa'); let s = '';
      for (const c of CH) {
        let a;
        if (c === ' ') a = (await w(f.id, wt, 'a a')) - base - 0; // space + one extra a - 'aa' ... = space width
        else a = await w(f.id, wt, c);
        if (c === ' ') a = (await w(f.id, wt, 'a a')) - base;
        const v = Math.max(0, Math.min(1295, Math.round(a)));
        s += v.toString(36).padStart(2, '0');
      }
      row.push(s);
    }
    res[f.id] = row;
  }
  return res;
}, CH);
console.log('const ADV_CHARS = ' + JSON.stringify(CH) + ';');
console.log('const FONT_ADV = {');
console.log(Object.entries(out).map(([k, v]) => `  '${k}': ['${v[0]}', '${v[1]}']`).join(',\n'));
console.log('};');
await browser.close();
