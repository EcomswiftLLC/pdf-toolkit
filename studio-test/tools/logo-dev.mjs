import { start } from './server.mjs'; import { launch, OUT, sleep, watch } from './lib.mjs'; import path from 'node:path';
const srv = await start(8785), browser = await launch(), errors = [];
try {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true }), page = await ctx.newPage(); watch(page, errors);
  await page.goto('http://localhost:8785/studio-test/tools/dev.html?tool=logo&fresh&gate=test'); await page.waitForFunction(() => window.__ready);
  await page.locator('.st-w-in').first().fill('Maple & Stone'); await sleep(2500);
  await page.screenshot({ path: path.join(OUT, 'tools-dev-logo-1-wizard.png') });
  await page.locator('.st-w-card').nth(1).click(); await sleep(1500);
  await page.screenshot({ path: path.join(OUT, 'tools-dev-logo-2-editor.png') });
  await page.locator('#st-tab-brand').click(); await sleep(1500);
  await page.screenshot({ path: path.join(OUT, 'tools-dev-logo-3-brand.png') });
  await page.locator('.st-w-palc').nth(6).click(); await sleep(800);
  await page.screenshot({ path: path.join(OUT, 'tools-dev-logo-4-palette.png') });
  await page.getByRole('button', { name: 'Preview' }).click(); await sleep(1200);
  await page.screenshot({ path: path.join(OUT, 'tools-dev-logo-5-preview.png') });
  for (const n of ['Favicon', 'App icon', 'Profile picture', 'Light and dark']) { await page.locator('.st-prev-seg button', { hasText: n }).click(); await sleep(900); await page.screenshot({ path: path.join(OUT, 'tools-dev-logo-6-' + n.replace(/ /g, '-') + '.png') }); }
  await page.keyboard.press('Escape'); await sleep(300);
  await page.locator('.st-dl').click(); await sleep(900);
  await page.screenshot({ path: path.join(OUT, 'tools-dev-logo-7-paywall.png') });
  await page.locator('.st-pw-cta').click(); await sleep(1500);
  await page.screenshot({ path: path.join(OUT, 'tools-dev-logo-8-export-dialog.png') });
  const downloads = []; page.on('download', d => downloads.push(d.suggestedFilename()));
  await page.locator('.st-x-go').click(); await page.waitForSelector('.st-x-files', { timeout: 30000 }); await sleep(800);
  await page.screenshot({ path: path.join(OUT, 'tools-dev-logo-9-done.png') });
  console.log('downloads', downloads);
} finally { await browser.close(); srv.close(); }
console.log('errors:', errors.length); errors.slice(0, 10).forEach(e => console.log(e));
