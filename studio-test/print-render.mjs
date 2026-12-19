// Flyer + poster template check: node studio-test/print-render.mjs <flyer|poster> [idFilter] [--sheet] [--full]
// Needs: python -m http.server 8783 in the repo root (PORT=<n> to change), playwright-core in ../pw/node_modules, system Chrome.
// For every template: builds at the design page + extra pages, renders PNG, checks text overlap / clipping / contrast, writes contact sheets to studio-test/out/print-<kind>-*.png
import { createRequire } from 'node:module';
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const require = createRequire('C:/Users/Pc/Downloads/shopify-tools-work/pw/node_modules/');
const { chromium } = require('playwright-core');
const here = path.dirname(fileURLToPath(import.meta.url)), OUT = path.join(here, 'out'); fs.mkdirSync(OUT, { recursive: true });
const PORT = process.env.PORT || 8783;
const kind = process.argv[2] || 'flyer';
const filter = process.argv[3] && !process.argv[3].startsWith('--') ? process.argv[3] : '';
const flags = new Set(process.argv.slice(2).filter(a => a.startsWith('--')));
const SIZES = kind === 'flyer' ? ['design', 'a4', 'square-post', 'landscape', 'story'] : ['design', '18x24', 'a2', 'landscape', 'story'];
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
const errors = [];
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
page.on('response', r => { if (r.status() >= 400) errors.push('HTTP ' + r.status() + ' ' + r.url()); });
page.on('pageerror', e => errors.push('pageerror: ' + e.message));
await page.route('**/favicon.ico', r => r.fulfill({ status: 204, body: '' }));
await page.goto(`http://localhost:${PORT}/studio-test/harness.html`);
await page.waitForFunction(() => window.__ready, null, { timeout: 20000 });

const res = await page.evaluate(async ({ kind, filter, SIZES, thumb }) => {
  const mod = await import(kind === 'flyer' ? '/js/kits/studio/templates-flyer.js' : '/js/kits/studio/templates-poster.js');
  const kit = await import('/js/kits/studio/pages-print.js');
  const { render, exp, model } = window.studio;
  const TPL = kind === 'flyer' ? mod.FLYER_TEMPLATES : mod.POSTER_TEMPLATES;
  const PAGES = kind === 'flyer' ? kit.FLYER_PAGES : kit.POSTER_PAGES;
  const pageFor = (t, s) => {
    const d = PAGES.find(p => p.id === (typeof t.page === 'string' ? t.page : null)) || { id: 'x', w: t.page.w, h: t.page.h, unit: 'in', dpi: 300 };
    if (s === 'design') return d;
    if (s === 'landscape') return kind === 'flyer' ? { id: 'ls', w: 1100, h: 850, unit: 'in', dpi: 300, bleed: 12.5 } : { id: 'ls', w: 2400, h: 1800, unit: 'in', dpi: 150, bleed: 12.5 };
    return PAGES.find(p => p.id === s);
  };
  const out = []; const issues = [];
  const solidOf = (p) => typeof p === 'string' ? p.slice(0, 7) : (p && p.stops ? p.stops : null);
  for (const t of TPL) {
    if (filter && !t.id.includes(filter)) continue;
    const row = { id: t.id, name: t.name, cat: t.cat, shots: [] };
    for (const sz of SIZES) {
      const pgs = pageFor(t, sz); if (!pgs) continue;
      let built, err = null;
      try { built = kit.fitToPage(t, pgs, undefined)(undefined); } catch (e) { err = String(e && e.stack || e); }
      if (err) { issues.push({ id: t.id, size: sz, kind: 'build-error', msg: err.slice(0, 300) }); continue; }
      const proj = { v: 1, id: 'p_t', tool: kind, name: t.name, page: { w: pgs.w, h: pgs.h, bleed: 0, unit: pgs.unit, presetId: pgs.id, dpi: pgs.dpi }, bg: built.bg, els: built.els, meta: {} };
      const n = model.normalise(proj);
      const sc = thumb / Math.max(pgs.w, pgs.h);
      const t0 = performance.now();
      const r = await render.renderSVG(n, { scale: sc, forThumb: true });
      const png = await exp.toPNG(n, { scale: sc }); const buf = new Uint8Array(await png.arrayBuffer()); let b = ''; for (let i = 0; i < buf.length; i += 0x8000) b += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
      const ms = performance.now() - t0;
      // --- checks
      const texts = n.els.filter(e => e.type === 'text');
      const boxes = [];
      for (let i = 0; i < n.els.length; i++) {
        const e = n.els[i]; if (e.type !== 'text') continue;
        const L = await render.layoutText(e);
        const est = built.els.find(x => x.id === e.id);
        const box = { i, id: e.id, text: e.text.slice(0, 24), x: e.x, y: e.y, w: e.w, h: L.h, size: L.size, rot: e.rot, curve: e.curve, est: est ? est.h : 0, art: /^Art:/.test(e.name), lines: L.lines.length, fill: e.fill, esize: e.size };
        boxes.push(box);
        if (L.fallback) issues.push({ id: t.id, size: sz, kind: 'fallback-font', msg: e.text.slice(0, 24) });
        const art = /^Art:/.test(e.name);
        if (!e.rot && !e.curve && !art) {
          if (e.y + L.h > n.page.h - Math.min(n.page.w, n.page.h) * .025 || e.y < -2 || e.x < -2 || e.x + e.w > n.page.w + 2) issues.push({ id: t.id, size: sz, kind: 'off-page', msg: `${box.text} y=${Math.round(e.y)} h=${Math.round(L.h)} page ${n.page.w}x${n.page.h}` });
          if (e.fit !== 'shrink' && L.h > box.est * 1.2 + 4) issues.push({ id: t.id, size: sz, kind: 'taller-than-estimate', msg: `${box.text} est ${Math.round(box.est)} real ${Math.round(L.h)} lines ${L.lines.length}` });
        }
        // contrast against what is painted under the text centre
        if (!e.rot) {
          const cx = e.x + Math.min(e.w, (L.lines[0] ? L.lines[0].w : e.w)) / 2 * (e.align === 'left' ? 1 : 1), cy = e.y + L.h / 2;
          let under = null, onImage = false;
          for (let j = i - 1; j >= 0 && !under && !onImage; j--) {
            const s = n.els[j]; if (s.hidden || s.rot) continue;
            if (cx >= s.x && cx <= s.x + s.w && cy >= s.y && cy <= s.y + s.h) {
              if (s.type === 'shape' && s.fill && (s.opacity === 1) && s.kind !== 'line') { const sf = solidOf(s.fill); if (Array.isArray(sf) && sf.some(x => x[1].length > 7)) continue; under = sf; }
              else if (s.type === 'icon' && String(s.icon).startsWith('solid:') && typeof s.fill === 'string' && s.opacity === 1 && !/^(frame|corner|div|burst|ribbon)/.test(String(s.icon).slice(6))) under = s.fill.slice(0, 7);
              else if (s.type === 'image') onImage = true; else if (s.type === 'qr') under = s.bg;
            }
          }
          if (!under && !onImage) under = solidOf(n.bg && n.bg.image ? '#808080' : n.bg);
          const fa = typeof e.fill === 'string' && e.fill.length === 9 ? parseInt(e.fill.slice(7), 16) : 255;
          if (!onImage && under && fa > 40) {
            const fg = solidOf(e.fill); const fc = typeof fg === 'string' ? [fg] : (fg ? fg.map(x => x[1].slice(0, 7)) : ['#000000']);
            const bgs = typeof under === 'string' ? [under] : under.map(x => x[1].slice(0, 7));
            let worst = 99; for (const f of fc) for (const g of bgs) worst = Math.min(worst, kit.contrast(f, g));
            const large = e.size * (n.page.unit === 'px' ? 1 : 1) >= 25 / (n.page.w / (kind === 'flyer' ? 850 : 1800) < 1 ? 1 : 1) ;
            const need = (L.size >= 25 * (kind === 'poster' ? 1.6 : 1) || e.weight >= 700 && L.size >= 19) ? 3 : 4.5;
            if (worst < need && (e.opacity === undefined || e.opacity >= 0.99)) issues.push({ id: t.id, size: sz, kind: 'contrast', msg: `${box.text} ${worst.toFixed(2)} < ${need} (size ${Math.round(L.size)})` });
          }
        }
      }
      for (let a = 0; a < boxes.length; a++) for (let c = a + 1; c < boxes.length; c++) {
        const A = boxes[a], B = boxes[c]; if (A.rot || B.rot || A.curve || B.curve || A.art || B.art) continue;
        const ax = A.x, ay = A.y + A.h * .12, ah = A.h * .76, bx = B.x, by = B.y + B.h * .12, bh = B.h * .76;
        const ox = Math.min(ax + A.w, bx + B.w) - Math.max(ax, bx), oy = Math.min(ay + ah, by + bh) - Math.max(ay, by);
        if (ox > 6 && oy > 3) issues.push({ id: t.id, size: sz, kind: 'text-overlap', msg: `"${A.text}" x "${B.text}" (${Math.round(ox)}x${Math.round(oy)})` });
      }
      row.shots.push({ size: sz, w: pgs.w, h: pgs.h, png: btoa(b), ms: Math.round(ms), warn: r.warnings });
      if (r.warnings.length) issues.push({ id: t.id, size: sz, kind: 'render-warning', msg: r.warnings.join('; ').slice(0, 200) });
    }
    out.push(row);
  }
  return { out, issues };
}, { kind, filter, SIZES, thumb: flags.has('--full') ? 1100 : 560 });

// ---- contact sheets (one sheet = rows of templates x sizes)
const PER = flags.has('--full') ? 2 : 4;
const sheetPage = await browser.newPage({ viewport: { width: 1800, height: 1000 } });
let n = 0;
for (let i = 0; i < res.out.length; i += PER) {
  const chunk = res.out.slice(i, i + PER);
  const html = `<body style="margin:0;background:#2b2f36;font:13px system-ui;color:#fff"><div style="padding:10px">${chunk.map(r => `<div style="margin-bottom:14px"><div style="margin:2px 0 6px"><b>${r.id}</b> - ${r.name} (${r.cat})</div><div style="display:flex;gap:10px;align-items:flex-start">${r.shots.map(s => `<div><img src="data:image/png;base64,${s.png}" style="display:block;max-height:${flags.has('--full') ? 900 : 380}px;max-width:${flags.has('--full') ? 700 : 340}px;box-shadow:0 2px 10px #0008"><div style="opacity:.7;font-size:11px">${s.size} ${s.w}x${s.h} ${s.ms}ms</div></div>`).join('')}</div></div>`).join('')}</div></body>`;
  await sheetPage.setContent(html); await sheetPage.waitForTimeout(150);
  const f = path.join(OUT, `print-${kind}-${filter || 'all'}-${String(n++).padStart(2, '0')}.png`);
  await sheetPage.screenshot({ path: f, fullPage: true });
}
const byKind = {}; for (const is of res.issues) { (byKind[is.kind] = byKind[is.kind] || []).push(is); }
console.log(`templates: ${res.out.length}, sheets: ${n}, issues: ${res.issues.length}`);
for (const k of Object.keys(byKind)) { console.log(`-- ${k} (${byKind[k].length})`); for (const is of byKind[k].slice(0, 60)) console.log(`   ${is.id} [${is.size}] ${is.msg}`); }
console.log('console errors:', errors.length ? errors.slice(0, 8) : 'none');
await browser.close();
