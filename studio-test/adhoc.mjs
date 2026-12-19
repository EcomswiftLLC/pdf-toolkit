import { createRequire } from 'node:module';
const require = createRequire('C:/Users/Pc/Downloads/shopify-tools-work/pw/node_modules/');
const { chromium } = require('playwright-core');
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
const page = await browser.newPage();
page.on('console', m => console.log('[c]', m.text())); page.on('pageerror', e => console.log('[err]', e.message));
await page.goto('http://localhost:8765/studio-test/harness.html'); await page.waitForFunction(() => window.__ready);
const b64 = await page.evaluate(async () => {
  const { model, exp } = window.studio; const { newEl: E } = model;
  const p = model.newProject('logo', { w: 800, h: 500 }); p.bg = '#fef3c7';
  p.els = [
    E('text', { text: 'Glow', font: 'pacifico', size: 160, x: 20, y: 20, w: 400, fill: '#ffffff', shadow: { x: 30, y: 30, blur: 40, color: '#b45309cc' } }),
    E('shape', { kind: 'heart', x: 470, y: 40, w: 220, h: 200, fill: '#e11d48', rot: 25, shadow: { x: -20, y: 24, blur: 30, color: '#00000088' } }),
    E('text', { text: 'Pill label', font: 'dm-sans', weight: 700, size: 44, x: 30, y: 330, w: 0, fill: '#fff', bg: { color: '#0f766e', padX: 28, padY: 14, radius: 40 }, shadow: { x: 0, y: 12, blur: 24, color: '#0f766e88' }, rot: -5 }),
    E('text', { text: 'EDGE', font: 'anton', size: 200, x: 440, y: 300, w: 400, fill: '#111', shadow: { x: 12, y: 12, blur: 0, color: '#e11d48' } }),
  ];
  const b = await exp.toPNG(p, { scale: 1.3 }); const u = new Uint8Array(await b.arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s);
});
require('node:fs').writeFileSync('out/adhoc.png', Buffer.from(b64, 'base64')); await browser.close();
