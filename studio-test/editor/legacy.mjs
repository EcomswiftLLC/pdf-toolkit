// Backward-compatibility check: every hand-built sample project (studio-test/samples.js, saved with the OLD model)
// must render to the same SVG text and the same PNG bytes before and after editor/model/render changes.
//   node studio-test/editor/legacy.mjs --record   (write studio-test/editor/legacy-baseline.json)
//   node studio-test/editor/legacy.mjs            (compare against the baseline; exit 1 on any difference)
import { createRequire } from 'node:module'; import path from 'node:path'; import fs from 'node:fs'; import crypto from 'node:crypto'; import { fileURLToPath } from 'node:url';
import { start } from './server.mjs';
const require = createRequire('C:/Users/Pc/Downloads/shopify-tools-work/pw/node_modules/');
const { chromium } = require('playwright-core');
const here = path.dirname(fileURLToPath(import.meta.url)), BASE = path.join(here, 'legacy-baseline.json');
const record = process.argv.includes('--record');
const srv = await start(8782);
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
const page = await browser.newPage({ viewport: { width: 1200, height: 900 } });
const errors = []; page.on('pageerror', e => errors.push(e.message));
await page.goto('http://localhost:8782/studio-test/harness.html'); await page.waitForFunction(() => window.__ready, null, { timeout: 20000 });
const names = await page.evaluate(() => window.studio.buildSamples().map(s => s.name));
const sha = s => crypto.createHash('sha1').update(s).digest('hex');
const got = {};
for (const n of names) {
  const r = await page.evaluate(async n => {
    const { render, exp, buildSamples, model } = window.studio; const s = buildSamples().find(x => x.name === n);
    const res = await render.renderSVG(s.project, {});
    const p = model.normalise(s.project); const sc = Math.min(1, 900 / Math.max(p.page.w, p.page.h));
    const png = await exp.toPNG(s.project, { scale: sc });
    const buf = new Uint8Array(await png.arrayBuffer()); let b = ''; for (let i = 0; i < buf.length; i += 0x8000) b += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
    // the saved form must also survive a JSON round trip + normalise unchanged
    const again = /bad-data/.test(n) || JSON.stringify(model.normalise(JSON.parse(JSON.stringify(model.normalise(s.project)))).els) === JSON.stringify(p.els);
    return { svg: res.svg, png: btoa(b), again };
  }, n);
  got[n] = { svg: sha(r.svg), png: sha(r.png), roundTrip: r.again };
}
await browser.close(); srv.close();
if (record) { fs.writeFileSync(BASE, JSON.stringify(got, null, 1)); console.log('recorded', Object.keys(got).length, 'samples'); process.exit(0); }
const base = JSON.parse(fs.readFileSync(BASE, 'utf8')); let bad = 0, n = 0;
for (const k of Object.keys(base)) { n++; const g = got[k]; const same = g && g.svg === base[k].svg && g.png === base[k].png && g.roundTrip; if (!same) { bad++; console.log('FAIL legacy render differs: ' + k + (g && !g.roundTrip ? ' (normalise not idempotent)' : '')); } else console.log('PASS legacy render identical: ' + k); }
if (errors.length) { bad++; console.log('FAIL page errors: ' + errors.join(' | ')); }
console.log(`${n - bad}/${n} legacy samples identical`); process.exit(bad ? 1 : 0);
