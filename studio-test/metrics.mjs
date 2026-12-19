// Compares our text widths with Chrome's own text layout for every font (kerning included).
import { createRequire } from 'node:module';
const require = createRequire('C:/Users/Pc/Downloads/shopify-tools-work/pw/node_modules/');
const { chromium } = require('playwright-core');
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
const page = await browser.newPage();
await page.goto(`http://localhost:${process.env.PORT || 8765}/studio-test/harness.html`);
await page.waitForFunction(() => window.__ready);
const rows = await page.evaluate(async () => {
  const { fonts, render } = window.studio; const out = [];
  const text = 'AVATAR To Wa Yo Type Lumen';
  for (const f of fonts.FONTS) {
    const w = f.weights.includes(400) ? 400 : f.weights[0];
    await fonts.previewFont(f.id, w, false); await document.fonts.ready;
    const span = document.createElement('span'); span.style.cssText = `position:absolute;white-space:pre;font:${w} 100px ${fonts.fontCss(f.id)};font-variant-ligatures:none;font-feature-settings:"liga" 0`; span.textContent = text; document.body.append(span);
    const dom = span.getBoundingClientRect().width; span.remove();
    const L = await render.layoutText({ type: 'text', text, font: f.id, weight: w, size: 100, w: 0, ls: 0 });
    out.push({ id: f.id, dom, ours: L.lines[0].w, d: L.lines[0].w - dom });
  }
  return out;
});
let bad = 0; for (const r of rows) { if (Math.abs(r.d) > 0.6) { bad++; console.log('DIFF', r.id, r.dom.toFixed(2), r.ours.toFixed(2), r.d.toFixed(2)); } }
console.log(rows.length, 'fonts compared,', bad, 'differ by more than 0.6px at 100px');
await browser.close();
