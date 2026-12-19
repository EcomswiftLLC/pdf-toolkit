// The combined hub (all bundle) must list the 4 design tools as cards and must not contain the editor.
import { start } from './server.mjs'; import { launch, sleep, watch, routeLive, OUT } from './lib.mjs'; import path from 'node:path'; import fs from 'node:fs';
const srv = await start(8785), browser = await launch(), errors = [];
try {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } }); await routeLive(ctx);
  const page = await ctx.newPage(); watch(page, errors);
  await page.goto('http://localhost:8785/studio-test/tools/el.html?hub=all'); await page.waitForSelector('.tgrid'); await sleep(800);
  const cards = await page.locator('.tcard[data-cat="Design"] h3').allInnerTexts(); console.log('design cards:', cards.join(' | '));
  await page.screenshot({ path: path.join(OUT, 'tools-hub.png') });
  const all = fs.readFileSync('js/element.all.bundle.js', 'utf8');
  console.log('editor in all bundle:', /mountStudio|st-dlg-wrap|opentype/.test(all), 'size', all.length);
} finally { await browser.close(); srv.close(); }
console.log('errors', errors.length);
