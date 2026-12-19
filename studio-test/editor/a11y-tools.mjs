// Accessibility checks for the new tools UI: names, focus rings, contrast.  node studio-test/editor/a11y-tools.mjs
import { createRequire } from 'node:module'; import { start } from './server.mjs';
const require = createRequire('C:/Users/Pc/Downloads/shopify-tools-work/pw/node_modules/'); const { chromium } = require('playwright-core');
const srv = await start(8786); const br = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
const page = await (await br.newContext({ viewport: { width: 1440, height: 900 } })).newPage(); const sleep = ms => new Promise(r => setTimeout(r, ms));
await page.goto('http://localhost:8786/studio-test/editor/page.html?tool=logo&fresh'); await page.waitForFunction(() => window.__ready); await sleep(500);
let fails = 0; const ok = (n, c, i = '') => { if (!c) fails++; console.log((c ? 'PASS ' : 'FAIL ') + n + (i ? '  ' + i : '')); };
const audit = () => page.evaluate(() => {
  const root = window.__studio.api.container; const lum = c => { const [r, g, b] = c.match(/[\d.]+/g).slice(0, 3).map(Number).map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; };
  const bgOf = el => { for (let e = el; e; e = e.parentElement) { const c = getComputedStyle(e).backgroundColor; const m = c.match(/[\d.]+/g); if (m && (m.length < 4 || +m[3] > .9)) return c; } return 'rgb(255,255,255)'; };
  const unnamed = [], low = [];
  for (const b of root.querySelectorAll('button, [role=button], input, select')) { if (b.closest('[hidden]') || b.type === 'file' || b.closest('[aria-hidden=true]') || !b.getBoundingClientRect().width) continue; const n = (b.getAttribute('aria-label') || b.getAttribute('title') || b.textContent || '').trim() || (b.labels && b.labels[0] && b.labels[0].textContent.trim()) || b.getAttribute('aria-labelledby'); if (!n) unnamed.push(b.className + ' ' + b.outerHTML.slice(0, 80)); }
  for (const t of root.querySelectorAll('.st-panel-b *, .st-drawer-b *')) { if (t.closest('[aria-hidden=true]') || t.children.length || !t.textContent.trim() || !t.getBoundingClientRect().width) continue; const cs = getComputedStyle(t); const a = lum(cs.color), b = lum(bgOf(t)); const r = (Math.max(a, b) + .05) / (Math.min(a, b) + .05); const big = parseFloat(cs.fontSize) >= 18.66 || (parseFloat(cs.fontSize) >= 14 && +cs.fontWeight >= 700); if (r < (big ? 3 : 4.5)) low.push(t.textContent.trim().slice(0, 24) + ' ' + r.toFixed(2) + ' ' + cs.color); }
  return { unnamed, low: [...new Set(low)] };
});
const focusRing = sel => page.evaluate(sel => { const el = window.__studio.api.container.querySelector(sel); if (!el) return 'missing'; el.focus({ focusVisible: true }); const cs = getComputedStyle(el); return (cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) >= 2) || cs.boxShadow !== 'none' ? 'ok' : 'none:' + cs.outline + '|' + cs.boxShadow; }, sel);
await page.locator('.st-tab', { hasText: 'Elements' }).click(); await sleep(400); await page.locator('.st-chip[data-g="icons"]').click(); await sleep(500);
await page.keyboard.press('Tab');
let r = await audit(); ok('elements/icons: every control has an accessible name', r.unnamed.length === 0, r.unnamed.slice(0, 3).join(' | ')); ok('elements/icons: text contrast at least 4.5:1', r.low.length === 0, r.low.slice(0, 6).join(' | '));
for (const s of ['.st-gicon-b', '#st-panel-elements .st-chip', '.st-iconstyle .st-seg-b']) { await page.keyboard.press('Tab'); ok('focus ring visible on ' + s, (await focusRing(s)) === 'ok', await focusRing(s)); }
await page.evaluate(() => window.__studio.api.addText('heading', { text: 'Hi', w: 500 })); await sleep(400); await page.locator('.st-tb-details').click(); await sleep(400);
r = await audit(); ok('drawer: every control has an accessible name', r.unnamed.length === 0, r.unnamed.slice(0, 3).join(' | ')); ok('drawer: text contrast at least 4.5:1', r.low.length === 0, r.low.slice(0, 6).join(' | '));
ok('focus ring visible on style cards', (await focusRing('.st-drawer .st-sty')) === 'ok', await focusRing('.st-drawer .st-sty'));
const pressed = await page.evaluate(() => { const c = window.__studio.api.container; return [...c.querySelectorAll('.st-drawer .st-sty')].every(b => b.hasAttribute('aria-pressed') || b.hasAttribute('aria-label')); }); ok('style cards expose a name', pressed);
await page.locator('.st-drawer .st-sty', { hasText: 'Gold foil' }).first().click(); await sleep(300);
ok('applied style is announced in a live region', await page.evaluate(() => [...window.__studio.api.container.querySelectorAll('[aria-live],[role=status]')].some(n => /Gold foil style applied/.test(n.textContent))));
await br.close(); srv.close(); process.exit(fails ? 1 : 0);
