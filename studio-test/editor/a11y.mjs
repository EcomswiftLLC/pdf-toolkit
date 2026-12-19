// Automated accessibility probe: unlabeled controls, contrast of every visible text node, focus ring, dialog roles.
import { createRequire } from 'node:module'; import { start } from './server.mjs';
const require = createRequire('C:/Users/Pc/Downloads/shopify-tools-work/pw/node_modules/'); const { chromium } = require('playwright-core');
const srv = await start(8781); const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
await page.goto('http://localhost:8781/studio-test/editor/page.html?tool=logo&fresh'); await page.waitForFunction(() => window.__ready); await page.waitForTimeout(1500);
await page.locator('.st-tcard', { hasText: 'Monogram' }).click(); await page.waitForTimeout(800);
const run = () => page.evaluate(() => {
  const root = document.querySelector('.studio'), out = { unlabeled: [], lowContrast: [], noFocus: [] };
  const lum = c => { const [r, g, b] = c.map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; };
  const parse = s => { const m = s.match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(/[ ,\/]+/).map(Number); return { c: p.slice(0, 3), a: p[3] == null ? 1 : p[3] }; };
  const bgOf = el => { let stack = []; for (let e = el; e; e = e.parentElement) { const p = parse(getComputedStyle(e).backgroundColor); if (p && p.a > 0) { stack.push(p); if (p.a >= 1) break; } } let base = [255, 255, 255]; for (const p of stack.reverse()) base = base.map((v, i) => v * (1 - p.a) + p.c[i] * p.a); return base; };
  for (const b of root.querySelectorAll('button,[role=button],input,select,textarea,[role=tab],[role=menuitem]')) {
    if (!b.offsetParent && getComputedStyle(b).position !== 'fixed') continue; if (b.type === 'hidden') continue;
    const name = (b.getAttribute('aria-label') || b.getAttribute('aria-labelledby') || b.textContent || b.title || (b.labels && b.labels[0] && b.labels[0].textContent) || '').trim();
    if (!name) out.unlabeled.push(b.className + ' <' + b.tagName + '>');
  }
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let n;
  while ((n = w.nextNode())) { const t = n.textContent.trim(); if (!t) continue; const el = n.parentElement; if (!el.offsetParent || el.closest('svg,.st-page,.st-layer,.st-pagebox,.st-tthumb,.st-fontrow-p')) continue; const cs = getComputedStyle(el); if (cs.visibility === 'hidden' || +cs.opacity === 0) continue;
    const fg = parse(cs.color); if (!fg) continue; const bg = bgOf(el); const fgc = fg.c.map((v, i) => v * fg.a + bg[i] * (1 - fg.a)); const L1 = lum(fgc), L2 = lum(bg); const r = (Math.max(L1, L2) + .05) / (Math.min(L1, L2) + .05);
    const size = parseFloat(cs.fontSize), bold = +cs.fontWeight >= 700, large = size >= 24 || (size >= 18.66 && bold);
    if (r < (large ? 3 : 4.5)) out.lowContrast.push(`${r.toFixed(2)} "${t.slice(0, 28)}" ${cs.color} on rgb(${bg.map(Math.round)}) ${size}px`); }
  return out;
});
const res = { main: await run() };
await page.locator('.st-tab', { hasText: 'Text' }).click(); await page.waitForTimeout(500); res.text = await run();
await page.locator('.st-tab', { hasText: 'Elements' }).click(); await page.waitForTimeout(600); res.elements = await run();
await page.locator('.st-tab', { hasText: 'Background' }).click(); await page.waitForTimeout(600); res.bg = await run();
await page.locator('.st-dl').click(); await page.waitForSelector('.st-dlg-paywall'); await page.waitForTimeout(500);
res.paywall = await run();
res.dialog = await page.evaluate(() => { const d = document.querySelector('.st-dlg'); return { role: d.getAttribute('role'), modal: d.getAttribute('aria-modal'), labelled: d.getAttribute('aria-labelledby'), focusInside: d.contains(d.getRootNode().activeElement) }; });
console.log(JSON.stringify(res, null, 1));
// focus-visible check: tab through first 12 controls and read outline
await page.keyboard.press('Escape'); await page.waitForTimeout(300);
const rings = [];
for (let i = 0; i < 14; i++) { await page.keyboard.press('Tab'); rings.push(await page.evaluate(() => { const a = document.querySelector('.studio').getRootNode().activeElement; if (!a) return null; const cs = getComputedStyle(a); return (a.getAttribute('aria-label') || a.textContent || a.className).trim().slice(0, 20) + ' | outline ' + cs.outlineStyle + ' ' + cs.outlineWidth + ' ' + cs.outlineColor + ' | shadow ' + (cs.boxShadow !== 'none' ? 'yes' : 'no'); })); }
console.log(rings.join('\n'));
await browser.close(); srv.close();
