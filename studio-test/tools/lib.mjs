// Shared Playwright helpers for the tool tests.
import { createRequire } from 'node:module'; import path from 'node:path'; import fs from 'node:fs'; import { fileURLToPath } from 'node:url';
const require = createRequire('C:/Users/Pc/Downloads/shopify-tools-work/pw/node_modules/');
export const { chromium } = require('playwright-core');
export const here = path.dirname(fileURLToPath(import.meta.url));
export const OUT = path.join(here, '..', 'out'); fs.mkdirSync(OUT, { recursive: true });
export const sleep = ms => new Promise(r => setTimeout(r, ms));
export const launch = () => chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
export const VIEWS = { desktop: { width: 1440, height: 900 }, laptop: { width: 1100, height: 800 }, mobile: { width: 390, height: 844 } };
export function watch(page, errors) {
  page.on('console', m => { if (['error', 'warning'].includes(m.type())) { const t = m.type() + ': ' + m.text(); if (!/favicon|Download the React/.test(t)) { errors.push(t); console.log('CONSOLE', t.slice(0, 260)); } } });
  page.on('response', r => { if (r.status() >= 400 && !/favicon/.test(r.url())) { errors.push('HTTP ' + r.status() + ' ' + r.url()); console.log('HTTP', r.status(), r.url()); } });
  page.on('pageerror', e => { errors.push('pageerror: ' + e.message); console.log('PAGEERROR', e.message, (e.stack || '').split('\n').slice(0, 3).join(' / ')); });
}

// ---- the real element: the live script asks github.io for its bundle, vendor files and fonts; serve them from this checkout ----
export const REPO = path.resolve(here, '../..');
export const LIVE_BASE = 'https://ecomswiftllc.github.io/pdf-toolkit/';
export async function routeLive(ctx) {
  await ctx.route('https://ecomswiftllc.github.io/pdf-toolkit/**', async route => {
    const rel = decodeURIComponent(new URL(route.request().url()).pathname.replace('/pdf-toolkit/', '')).split('?')[0];
    const f = path.join(REPO, rel);
    if (!f.startsWith(REPO) || !fs.existsSync(f)) return route.fulfill({ status: 404, body: 'not found' });
    const ext = path.extname(f), type = { '.js': 'text/javascript', '.css': 'text/css', '.woff': 'font/woff', '.mjs': 'text/javascript' }[ext] || 'application/octet-stream';
    route.fulfill({ status: 200, contentType: type, headers: { 'access-control-allow-origin': '*' }, body: fs.readFileSync(f) });
  });
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, route => route.fulfill({ status: 200, contentType: 'text/css', body: '' }));
}
export const readProject = (page, tool) => page.evaluate(t => { try { const d = JSON.parse(localStorage.getItem('es-studio:' + t) || 'null'); return d && d.project; } catch (e) { return null; } }, tool);
// screen position of the centre of the largest text element (or one matching a regex) of the saved design
export async function textPos(page, tool, re) {
  const p = await readProject(page, tool); if (!p) return null;
  const list = []; const walk = els => els.forEach(e => { if (e.type === 'text') list.push(e); if (e.els) walk(e.els); }); walk(p.els);
  const cand = list.filter(e => !re || re.test(e.text)).sort((a, b) => b.size * b.w - a.size * a.w)[0]; if (!cand) return null;
  const box = await page.locator('.st-pagebox').first().boundingBox(); const z = box.width / p.page.w;
  return { x: box.x + (cand.x + cand.w / 2) * z, y: box.y + (cand.y + cand.h / 2) * z, el: cand, project: p };
}
// ---- checking downloaded files ----
export const vendor = f => createRequire(import.meta.url)(path.join(REPO, 'vendor', f));
export function pngSize(buf) { if (buf.length < 24 || buf.readUInt32BE(0) !== 0x89504e47) return null; return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) }; }
export function jpgSize(buf) { if (buf[0] !== 0xff || buf[1] !== 0xd8) return null; let i = 2; while (i < buf.length) { if (buf[i] !== 0xff) { i++; continue; } const m = buf[i + 1]; if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return { h: buf.readUInt16BE(i + 5), w: buf.readUInt16BE(i + 7) }; i += 2 + buf.readUInt16BE(i + 2); } return null; }
export async function pdfInfo(buf) { const { PDFDocument } = vendor('pdf-lib.min.js'); const d = await PDFDocument.load(buf); const pg = d.getPage(0); const s = pg.getSize(); return { pages: d.getPageCount(), w: s.width, h: s.height }; }
export const unzip = buf => vendor('fflate.js').unzipSync(new Uint8Array(buf));
