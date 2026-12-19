// Quick look: node studio-test/tools/smoke.mjs logo|flyer|poster   (dev page, source modules)
import { start } from './server.mjs'; import { launch, VIEWS, OUT, sleep, watch } from './lib.mjs'; import path from 'node:path';
const tool = process.argv[2] || 'logo';
const srv = await start(8785), browser = await launch(), errors = [];
try {
  for (const [vn, vp] of Object.entries(VIEWS)) {
    const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 1 }), page = await ctx.newPage(); watch(page, errors);
    await page.goto(`http://localhost:8785/studio-test/tools/dev.html?tool=${tool}&fresh&gate=test`); await page.waitForFunction(() => window.__ready, null, { timeout: 20000 });
    await sleep(2500);
    await page.screenshot({ path: path.join(OUT, `tools-smoke-${tool}-${vn}.png`) });
    await ctx.close();
  }
} finally { await browser.close(); srv.close(); }
console.log('errors:', errors.length); errors.slice(0, 10).forEach(e => console.log(e));
