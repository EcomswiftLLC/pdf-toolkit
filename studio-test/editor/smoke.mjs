// node studio-test/editor/smoke.mjs [query] [js to evaluate]   quick load + screenshot + console check
import { createRequire } from 'node:module'; import path from 'node:path'; import fs from 'node:fs'; import { fileURLToPath } from 'node:url';
import { start } from './server.mjs';
const require = createRequire('C:/Users/Pc/Downloads/shopify-tools-work/pw/node_modules/');
const { chromium } = require('playwright-core');
const here = path.dirname(fileURLToPath(import.meta.url)), OUT = path.join(here, 'out'); fs.mkdirSync(OUT, { recursive: true });
const srv = await start(8781);
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
const query = process.argv[2] || 'tool=logo&fresh';
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.on('console', m => { if (['error', 'warning'].includes(m.type())) errors.push(m.type() + ': ' + m.text()); });
page.on('response', r => { if (r.status() >= 400) errors.push('HTTP ' + r.status() + ' ' + r.url()); });
page.on('pageerror', e => errors.push('pageerror: ' + e.message));
try {
  await page.goto('http://localhost:8781/studio-test/editor/page.html?' + query);
  await page.waitForFunction(() => window.__ready, null, { timeout: 15000 });
  await page.waitForTimeout(2500);
  if (process.argv[3]) { const r = await page.evaluate(process.argv[3]); console.log('EVAL', JSON.stringify(r)); await page.waitForTimeout(1500); }
  await page.screenshot({ path: path.join(OUT, 'smoke.png') });
} catch (e) { errors.push('FAIL ' + e.message); }
console.log(errors.length ? errors.join('\n') : 'no console errors');
await browser.close(); srv.close();
