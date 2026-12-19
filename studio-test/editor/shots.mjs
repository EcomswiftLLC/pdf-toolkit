// Screenshots of the editor tools for design review: node studio-test/editor/shots.mjs [outDir]
import { createRequire } from 'node:module'; import path from 'node:path'; import fs from 'node:fs'; import { fileURLToPath } from 'node:url';
import { start } from './server.mjs';
const require = createRequire('C:/Users/Pc/Downloads/shopify-tools-work/pw/node_modules/');
const { chromium } = require('playwright-core');
const OUT = process.argv[2] || 'C:/Users/Pc/Downloads/shopify-tools-work/pw/shots3'; fs.mkdirSync(OUT, { recursive: true });
const srv = await start(8783);
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const sizes = { '1440': { width: 1440, height: 900 }, '900': { width: 900, height: 800 }, '390': { width: 390, height: 844 } };
for (const [tag, vp] of Object.entries(sizes)) {
  const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 1, hasTouch: tag === '390' }); const page = await ctx.newPage();
  page.on('pageerror', e => console.log('PAGEERROR', e.message)); page.on('console', m => { if (m.type() === 'error') console.log('CONSOLE', m.text().slice(0, 200)); });
  await page.goto('http://localhost:8783/studio-test/editor/page.html?tool=logo&fresh'); await page.waitForFunction(() => window.__ready); await page.evaluate(() => window.__studio.api.settled()); await sleep(400);
  const shot = n => page.screenshot({ path: path.join(OUT, `${n}-${tag}.png`) });
  console.log('size', tag); if (!(await page.locator('.st-tcard').first().isVisible())) { await page.locator('.st-tab', { hasText: 'Templates' }).click(); await sleep(300); } await page.locator('.st-tcard', { hasText: 'Monogram' }).click(); await sleep(700);
  // 1 elements overview
  await page.locator('.st-tab', { hasText: 'Elements' }).click(); await sleep(600); await shot('tools-1-elements');
  // 2 icons group
  await page.locator('.st-chip[data-g="icons"]').click(); await sleep(500); await shot('tools-2-icons');
  // 3 search
  await page.locator('#st-panel-elements input[type=search]').fill('gem'); await sleep(500); await shot('tools-3-icon-search');
  await page.locator('#st-panel-elements input[type=search]').fill('');
  // 4 frames
  await page.locator('.st-chip[data-g="frames"]').click(); await sleep(400); await shot('tools-4-frames');
  // 5 text panel styles
  await page.locator('.st-tab', { hasText: 'Text' }).click(); await sleep(500); await page.locator('#st-panel-text .st-sty-gh').first().scrollIntoViewIfNeeded(); await shot('tools-5-text-styles');
  if (tag === '390') { await page.locator('.st-panelwrap .st-btn[aria-label="Close"], .st-panelwrap [aria-label="Close panel"]').first().click().catch(() => {}); await sleep(300); }
  // select the text element: click it
  const c = await page.evaluate(() => { const p = window.__studio.getProject(), e = p.els.find(x => x.type === 'text'); const b = document.querySelector('.st-pagebox').getBoundingClientRect(); const z = b.width / p.page.w; return { x: b.left + (e.x + e.w / 2) * z, y: b.top + (e.y + e.h / 2) * z }; });
  await page.mouse.click(c.x, c.y); await sleep(500);
  await page.locator('.st-tb-details').click(); await sleep(500); await shot('tools-6-drawer-styles');
  await page.locator('.st-sty', { hasText: 'Gold foil' }).first().click(); await sleep(500); await shot('tools-7-gold-applied');
  // gradient picker
  await page.locator('.st-swbtn[aria-label="Text color"]').click().catch(() => {}); await sleep(400);
  if (await page.locator('.st-cp').count()) { await page.locator('.st-cp .st-seg-b', { hasText: 'Gradient' }).click(); await sleep(300); await page.locator('.st-cp .st-gm', { hasText: 'Rose gold' }).click(); await sleep(300); await shot('tools-8-gradient'); await page.keyboard.press('Escape'); await sleep(200); }
  // image: duotone
  await page.evaluate(async () => { const c = document.createElement('canvas'); c.width = 400; c.height = 300; const x = c.getContext('2d'); const g = x.createLinearGradient(0, 0, 400, 300); g.addColorStop(0, '#f6d365'); g.addColorStop(1, '#5b6ee1'); x.fillStyle = g; x.fillRect(0, 0, 400, 300); x.fillStyle = '#fff'; x.beginPath(); x.arc(150, 120, 60, 0, 7); x.fill(); window.__studio.api.addImage(c.toDataURL('image/png'), 400, 300, {}); });
  await sleep(600); if (!(await page.locator('.st-drawer:not([hidden])').count())) { await page.locator('.st-tb-details').click(); await sleep(400); }
  await page.locator('.st-drawer .st-switch', { hasText: 'Duotone' }).click(); await sleep(500); await page.locator('.st-drawer .st-duo').nth(1).click(); await sleep(400);
  await page.locator('.st-drawer .st-switch', { hasText: 'Duotone' }).scrollIntoViewIfNeeded(); await shot('tools-9-image-duotone');
  await ctx.close();
}
await browser.close(); srv.close();
