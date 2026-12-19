import { start } from './server.mjs'; import { launch, sleep, watch, routeLive, readProject, textPos } from './lib.mjs';
const srv = await start(8785), browser = await launch(), errors = [];
try {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } }); await routeLive(ctx);
  const page = await ctx.newPage(); watch(page, errors);
  await page.goto('http://localhost:8785/studio-test/tools/el.html?tool=free-logo-maker&gate=test'); await page.waitForSelector('.st-w-card');
  await sleep(2500); await page.locator('.st-w-card').nth(2).click(); await sleep(1500);
  const tp = await textPos(page, 'logo'); console.log('target', tp.el.text, tp.x, tp.y);
  await page.mouse.dblclick(tp.x, tp.y); await sleep(500);
  console.log('editor count', await page.locator('.st-te').count());
  await page.keyboard.press('Control+A'); await page.keyboard.type('Maple & Stone Co'); await sleep(300);
  console.log('te text', await page.locator('.st-te').innerText());
  await page.keyboard.press('Escape'); await sleep(1500);
  const p = await readProject(page, 'logo'); console.log(p.els.filter(e => e.type === 'text').map(e => e.text));
} finally { await browser.close(); srv.close(); }
console.log(errors);
