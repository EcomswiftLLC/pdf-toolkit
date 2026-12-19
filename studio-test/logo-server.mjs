// Shared helpers for the logo content tests: own static server (port 8782) + a synthetic harness page + Playwright launcher.
// Not shipped. Usage from another script: const { start, launch } = await import('./logo-server.mjs');
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { createRequire } from 'node:module';
const here = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(here, '..');
export const OUT = path.join(here, 'out'); fs.mkdirSync(OUT, { recursive: true });
export const PORT = Number(process.env.LOGO_PORT) || 8782;
const MIME = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff': 'font/woff', '.woff2': 'font/woff2', '.png': 'image/png' };
const HARNESS = `<!doctype html><meta charset="utf-8"><title>logo harness</title><body style="margin:0;background:#fff"><div id="out"></div>
<script type="module">
import * as model from '/js/kits/studio/model.js';
import * as fonts from '/js/kits/studio/fonts.js';
import * as render from '/js/kits/studio/render.js';
import * as exp from '/js/kits/studio/export.js';
window.studio = { model, fonts, render, exp };
for (const [k, f] of [['tpl', 'templates-logo.js'], ['brand', 'logo-brand.js'], ['kit', 'logo-kit.js'], ['metrics', 'logo-metrics.js']]) {
  try { window.studio[k] = await import('/js/kits/studio/' + f + '?t=' + Date.now()); } catch (e) { window.studio[k + 'Error'] = String(e && e.stack || e); console.error(f + ': ' + e.message); }
}
window.__ready = true;
</script>`;
export function start(port = PORT) {
  const srv = http.createServer((req, res) => {
    let p = decodeURIComponent(req.url.split('?')[0]);
    if (p === '/favicon.ico') { res.writeHead(204); return res.end(); }
    if (p === '/__logo.html') { res.writeHead(200, { 'Content-Type': 'text/html' }); return res.end(HARNESS); }
    const f = path.join(ROOT, p);
    if (!f.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
    fs.readFile(f, (err, buf) => {
      if (err) { res.writeHead(404); return res.end('not found'); }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); res.end(buf);
    });
  });
  return new Promise(r => srv.listen(port, () => r(srv)));
}
export async function launch({ width = 1200, height = 900 } = {}) {
  const require = createRequire('C:/Users/Pc/Downloads/shopify-tools-work/pw/node_modules/');
  const { chromium } = require('playwright-core');
  const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const page = await browser.newPage({ viewport: { width, height } });
  const errors = [];
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  await page.goto(`http://localhost:${PORT}/__logo.html`);
  await page.waitForFunction(() => window.__ready, null, { timeout: 30000 });
  return { browser, page, errors };
}
