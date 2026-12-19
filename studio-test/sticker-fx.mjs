// sticker-fx.js checks with synthetic pictures made in the page. usage: python -m http.server 8784 ; node studio-test/sticker-fx.mjs
import { createRequire } from 'node:module';
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const require = createRequire('C:/Users/Pc/Downloads/shopify-tools-work/pw/node_modules/');
const { chromium } = require('playwright-core');
const here = path.dirname(fileURLToPath(import.meta.url)), OUT = path.join(here, 'out'); fs.mkdirSync(OUT, { recursive: true });
const PORT = process.env.PORT || 8784;
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
const page = await browser.newPage({ viewport: { width: 1500, height: 900 } });
const errors = []; page.on('console', m => { if (m.type() === 'error' && !/favicon/.test(m.location().url || '')) errors.push(m.text()); }); page.on('pageerror', e => errors.push('pageerror: ' + e.message));
await page.goto(`http://localhost:${PORT}/studio-test/sticker-harness.html`);
await page.waitForFunction(() => window.__ready, null, { timeout: 30000 });
let bad = 0; const ok = (n, c, i = '') => { console.log((c ? 'PASS ' : 'FAIL ') + n + (i ? '  ' + i : '')); if (!c) bad++; };

const R = await page.evaluate(async () => {
  const fx = H.fx; const out = {}; const cvs = {};
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const px = (c, x, y) => Array.from(c.getContext('2d').getImageData(x, y, 1, 1).data);
  const alphaAt = (c, x, y) => px(c, x, y)[3];
  // ---- synthetic inputs (size S)
  const S = 1000;
  function solid(S) { const c = mk(S, S), x = c.getContext('2d'); x.fillStyle = '#f1efe9'; x.fillRect(0, 0, S, S); x.fillStyle = '#d64545'; x.beginPath(); x.arc(S * .5, S * .5, S * .26, 0, 7); x.fill(); x.fillStyle = '#2a58c9'; x.fillRect(S * .45, S * .55, S * .22, S * .2); x.fillStyle = '#222'; x.beginPath(); x.arc(S * .5, S * .44, S * .03, 0, 7); x.fill(); for (let i = 0; i < 40; i++) { x.fillStyle = i % 2 ? '#3a3a3a' : '#a33'; x.fillRect(20 + (i * 97) % (S - 40), 30 + (i * 61) % 140, 3, 3); } return c; }
  function cut(S) { const c = mk(S, S), x = c.getContext('2d'); x.fillStyle = '#2f9e6e'; x.beginPath(); x.arc(S * .5, S * .5, S * .3, 0, 7); x.fill(); x.fillStyle = '#ffd23f'; x.beginPath(); x.arc(S * .5, S * .5, S * .12, 0, 7); x.fill(); return c; }
  function grad(S) { const c = mk(S, S), x = c.getContext('2d'); const g = x.createLinearGradient(0, 0, S, S); g.addColorStop(0, '#7fc8f8'); g.addColorStop(.5, '#b9a6f2'); g.addColorStop(1, '#ffb7c9'); x.fillStyle = g; x.fillRect(0, 0, S, S);
    x.fillStyle = '#ff8a1f'; x.strokeStyle = '#3b2412'; x.lineWidth = S * .012; x.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = (i % 2 ? .13 : .3) * S; x.lineTo(S / 2 + Math.cos(a) * r, S / 2 + Math.sin(a) * r); } x.closePath(); x.fill(); x.stroke(); return c; }
  function photo(S) { const c = mk(S, S), x = c.getContext('2d'); const g = x.createLinearGradient(0, 0, 0, S); g.addColorStop(0, '#5aa0d8'); g.addColorStop(1, '#cfe4f2'); x.fillStyle = g; x.fillRect(0, 0, S, S);
    x.fillStyle = '#7a5230'; x.beginPath(); x.ellipse(S / 2, S * .52, S * .27, S * .3, 0, 0, 7); x.fill();
    const im = x.getImageData(0, 0, S, S), d = im.data; let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < d.length; i += 4) { const inSubj = ((((i / 4) % S) - S / 2) ** 2 / (S * .27) ** 2 + (Math.floor(i / 4 / S) - S * .52) ** 2 / (S * .3) ** 2) < 1; const n = (rnd() - .5) * (inSubj ? 60 : 12); d[i] += n; d[i + 1] += n; d[i + 2] += n; }
    x.putImageData(im, 0, 0); return c; }
  function donut(S) { const c = mk(S, S), x = c.getContext('2d'); x.fillStyle = '#e9edf5'; x.fillRect(0, 0, S, S); x.fillStyle = '#c0408a'; x.beginPath(); x.arc(S / 2, S / 2, S * .34, 0, 7); x.fill(); x.fillStyle = '#e9edf5'; x.beginPath(); x.arc(S / 2, S / 2, S * .14, 0, 7); x.fill(); return c; }
  const inputs = { solid: solid(S), transparent: cut(S), gradient: grad(S), photo: photo(S), donut: donut(S) };
  // ---- removeBackground
  const rb = {};
  for (const [k, c] of Object.entries(inputs)) {
    const t0 = performance.now(); const o = await fx.removeBackground(c, { tolerance: k === 'photo' ? 30 : 26 }); const ms = performance.now() - t0;
    cvs['rb-' + k] = o;
    const w = o.width, h = o.height;
    const d = o.getContext('2d').getImageData(0, 0, w, h).data; let fg = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 128) fg++;
    rb[k] = { ms: Math.round(ms), corners: [alphaAt(o, 1, 1), alphaAt(o, w - 2, 1), alphaAt(o, 1, h - 2), alphaAt(o, w - 2, h - 2)], centre: alphaAt(o, w / 2, h / 2 - 60), fgFrac: fg / (w * h) };
  }
  rb.solidSpeck = alphaAt(cvs['rb-solid'], 20 + (0 * 97) % 960, 30 + 0);  // a speck on the old backdrop
  // speck: any opaque pixel in the top 200px band?
  { const o = cvs['rb-solid']; const d = o.getContext('2d').getImageData(0, 0, o.width, 200).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 40) n++; rb.solidBandOpaque = n; }
  // pick mode: donut hole removed when picked
  const dp = await fx.removeBackground(await fx.removeBackground(inputs.donut, {}), { mode: 'pick', point: { x: 500, y: 500 }, tolerance: 20 });
  rb.donutHoleAfterPick = alphaAt(dp, 500, 500); rb.donutRingAfterPick = alphaAt(dp, 500 + 240, 500);
  rb.donutHoleBefore = alphaAt(cvs['rb-donut'], 500, 500);
  // pick mode alone on solid: pick the red circle => circle goes, backdrop stays
  const pk = await fx.removeBackground(inputs.solid, { mode: 'pick', point: { x: 500, y: 300 } }); rb.pickRed = [alphaAt(pk, 500, 330), alphaAt(pk, 30, 600)];
  out.rb = rb;
  // ---- dieCutOutline: red disc r=100 on 400x400, width 20
  {
    const c = mk(400, 400), x = c.getContext('2d'); x.fillStyle = '#d64545'; x.beginPath(); x.arc(200, 200, 100, 0, 7); x.fill();
    const t0 = performance.now(); const o = await fx.dieCutOutline(c, { width: 20, shadow: { blur: 8, y: 4, color: 'rgba(0,0,0,.35)' } }); const ms = performance.now() - t0;
    const oPlain = await fx.dieCutOutline(c, { width: 20, shadow: false });
    cvs.die = o; const pad = o.cut.pad, cx = pad + 200, cy = pad + 200;
    // outline width along +x: first pixel from the right where alpha >= 128 and colour is white
    let edge = -1, outer = -1; const row = oPlain.getContext('2d').getImageData(0, oPlain.cut.pad + 200, oPlain.width, 1).data; const cx2 = oPlain.cut.pad + 200;
    for (let xx = cx2; xx < oPlain.width; xx++) { const r = row[xx * 4], g = row[xx * 4 + 1], a = row[xx * 4 + 3]; if (a >= 128 && r > 240 && g > 240) outer = xx; }
    out.die = { ms: Math.round(ms), size: [o.width, o.height], pad, outerFromCentre: outer - cx2 + 0.5, expected: 120, corner: alphaAt(o, 1, 1), shadowBelow: alphaAt(o, cx, cy + 126) , insideArt: px(o, cx, cy) };
    // donut with a small hole gets filled
    const d2 = mk(400, 400), y = d2.getContext('2d'); y.fillStyle = '#2f6fe0'; y.beginPath(); y.arc(200, 200, 120, 0, 7); y.moveTo(230, 200); y.arc(200, 200, 30, 0, 7, true); y.fill('evenodd');
    const o2 = await fx.dieCutOutline(d2, { width: 14, shadow: false, fillHoles: true }); const o3 = await fx.dieCutOutline(d2, { width: 14, shadow: false, fillHoles: false });
    out.die.holeFilled = alphaAt(o2, o2.cut.pad + 200, o2.cut.pad + 200); out.die.holeOpenWhenOff = alphaAt(o3, o3.cut.pad + 200, o3.cut.pad + 200);
    cvs.die2 = await fx.dieCutOutline(d2, { width: 14, inner: { width: 2, color: '#b9c0d4' }, shadow: { blur: 8, y: 4, color: 'rgba(0,0,0,.3)' } });
    // gap
    const og = await fx.dieCutOutline(c, { width: 12, gap: 10, shadow: false }); out.die.gapTransparent = alphaAt(og, og.cut.pad + 200 + 105, og.cut.pad + 200);
    cvs.gap = og;
  }
  // ---- cropToShape
  { const sh = {}; const src = grad(600); for (const s of fx.SHAPES) { const o = fx.cropToShape(src, s, { size: 300 }); cvs['shape-' + s] = o; sh[s] = { corner: alphaAt(o, 2, 2), centre: alphaAt(o, 150, 150), size: [o.width, o.height] }; } out.shapes = sh; }
  // ---- trim / fit / downscale
  { const c = mk(800, 600), x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(200, 100, 300, 150); const t = fx.trimTransparent(c); out.trim = { w: t.width, h: t.height, box: t.trim };
    const f = fx.fitToSticker(c, 512, 20); const d = f.getContext('2d').getImageData(0, 0, 512, 512).data; let x0 = 512, x1 = -1, y0 = 512, y1 = -1; for (let yy = 0; yy < 512; yy++) for (let xx = 0; xx < 512; xx++) if (d[(yy * 512 + xx) * 4 + 3] > 8) { x0 = Math.min(x0, xx); x1 = Math.max(x1, xx); y0 = Math.min(y0, yy); y1 = Math.max(y1, yy); }
    out.fit = { size: [f.width, f.height], bbox: [x0, y0, x1, y1] };
    const big = mk(6000, 4000); big.getContext('2d').fillRect(0, 0, 6000, 4000); const t0 = performance.now(); const ds = await fx.downscale(big, 2048); out.down = { w: ds.width, h: ds.height, ms: Math.round(performance.now() - t0) };
    // transparent input is returned as transparent (trim of empty)
    out.trimEmpty = fx.trimTransparent(mk(50, 50)).trim; }
  // ---- timing at 2000px
  {
    const big = solid(2000); const t0 = performance.now(); const o = await fx.removeBackground(big, {}); const t1 = performance.now();
    const trimmed = fx.trimTransparent(o); const fitted = fx.fitToSticker(trimmed, 1200, 120, { trim: false });
    const t2 = performance.now(); const d = await fx.dieCutOutline(fitted, { width: 36 }); const t3 = performance.now();
    const t4 = performance.now(); const ms = await fx.makeSticker(big, { size: 512 }); const t5 = performance.now();
    const bigP = photo(2000); const t6 = performance.now(); await fx.removeBackground(bigP, { tolerance: 30 }); const t7 = performance.now();
    out.time = { removeBg2000: Math.round(t1 - t0), dieCut1200: Math.round(t3 - t2), makeSticker2000: Math.round(t5 - t4), removeBgPhoto2000: Math.round(t7 - t6), made: [ms.width, ms.height], madeCorner: alphaAt(ms, 1, 1) };
    cvs.made = ms;
  }
  // ---- encode
  { const e = await fx.encodeCanvas(cvs.made); const el = await fx.toImageElement(cvs.made, { w: 300, name: 'Cut-out' }); out.enc = { type: e.type, bytes: e.bytes, dataUrl: e.dataUrl.slice(0, 30), el: { type: el.type, w: el.w, h: el.h, src: el.src.slice(0, 22) } };
    const huge = mk(3000, 3000), hx = huge.getContext('2d'); const im = hx.createImageData(3000, 3000); let s = 1; for (let i = 0; i < im.data.length; i++) { s = (s * 16807) % 2147483647; im.data[i] = s & 255; } for (let i = 3; i < im.data.length; i += 4) im.data[i] = 255; hx.putImageData(im, 0, 0);
    const eh = await fx.encodeCanvas(huge, { maxBytes: 3 * 1024 * 1024 }); out.enc.huge = { bytes: eh.bytes, w: eh.w, type: eh.type, scaled: eh.scaled }; }
  // ---- contact sheet
  const root = document.getElementById('out'); root.innerHTML = ''; root.style.cssText = 'display:flex;flex-wrap:wrap;gap:10px;padding:10px;background:#e8eaf0;width:1480px;font:12px Arial';
  const cell = (name, c, w = 220) => { const d = document.createElement('div'); const i = new Image(); i.src = c.toDataURL('image/png'); i.style.cssText = `width:${w}px;display:block;background:repeating-conic-gradient(#fff 0 25%,#d9dce4 0 50%) 0 0/16px 16px;border-radius:4px`; const l = document.createElement('div'); l.textContent = name; d.append(i, l); root.append(d); };
  for (const k of Object.keys(inputs)) { cell(k + ' (input)', inputs[k]); cell(k + ' cut-out', cvs['rb-' + k]); }
  cell('die-cut disc', cvs.die); cell('die-cut inner line', cvs.die2); cell('gap outline', cvs.gap); cell('makeSticker 512', cvs.made, 256);
  for (const s of fx.SHAPES) cell('shape ' + s, cvs['shape-' + s], 120);
  await Promise.all([...root.querySelectorAll('img')].map(i => i.decode()));
  return out;
});
console.log(JSON.stringify(R, null, 0).slice(0, 3000));
const rb = R.rb;
for (const k of ['solid', 'transparent', 'gradient', 'photo', 'donut']) {
  ok(`removeBackground ${k}: all 4 corners transparent`, rb[k].corners.every(a => a <= 6), JSON.stringify(rb[k].corners));
  ok(`removeBackground ${k}: subject kept (centre opaque)`, rb[k].centre >= 250, 'alpha ' + rb[k].centre + ', fg ' + (rb[k].fgFrac * 100).toFixed(1) + '%');
}
ok('solid: speckles on old backdrop cleaned up', rb.solidBandOpaque < 30, 'opaque px in top band: ' + rb.solidBandOpaque);
ok('solid: foreground area plausible (circle+box ~ 22-26%)', rb.solid.fgFrac > .19 && rb.solid.fgFrac < .3, (rb.solid.fgFrac * 100).toFixed(1) + '%');
ok('donut: hole is kept by corners mode, removed by a pick click', rb.donutHoleBefore > 250 && rb.donutHoleAfterPick <= 6 && rb.donutRingAfterPick >= 250, `before ${rb.donutHoleBefore}, after ${rb.donutHoleAfterPick}, ring ${rb.donutRingAfterPick}`);
ok('pick mode removes the picked colour region only', rb.pickRed[0] <= 6 && rb.pickRed[1] >= 250, JSON.stringify(rb.pickRed));
ok('transparent PNG stays intact', rb.transparent.fgFrac > .27 && rb.transparent.fgFrac < .3, (rb.transparent.fgFrac * 100).toFixed(1) + '%');
const d = R.die;
ok('die-cut outline width = 20 px (+-1.5)', Math.abs(d.outerFromCentre - d.expected) <= 1.5, `outer edge at ${d.outerFromCentre} px from centre, expected ${d.expected}`);
ok('die-cut: canvas corner transparent, drop shadow present', d.corner === 0 && d.shadowBelow > 5, `corner ${d.corner}, shadow alpha ${d.shadowBelow}`);
ok('die-cut: small hole filled / left open with fillHoles:false', d.holeFilled > 250 && d.holeOpenWhenOff < 20, `${d.holeFilled} / ${d.holeOpenWhenOff}`);
ok('die-cut: gap leaves a transparent ring', d.gapTransparent < 30, 'alpha ' + d.gapTransparent);
for (const [s, v] of Object.entries(R.shapes)) ok(`cropToShape ${s}: corner transparent, centre opaque`, v.corner === 0 && v.centre === 255 && v.size[0] === 300, JSON.stringify(v));
ok('trimTransparent crops to 300x150', R.trim.w === 300 && R.trim.h === 150 && R.trim.box.x === 200, JSON.stringify(R.trim.box));
ok('trimTransparent on empty picture does not throw', R.trimEmpty && R.trimEmpty.w === 0);
ok('fitToSticker 512x512, centred, padding 20', R.fit.size[0] === 512 && R.fit.bbox[0] >= 19 && R.fit.bbox[2] <= 492 && Math.abs((R.fit.bbox[0] + R.fit.bbox[2]) / 2 - 256) < 2 && Math.abs((R.fit.bbox[1] + R.fit.bbox[3]) / 2 - 256) < 2, JSON.stringify(R.fit.bbox));
ok('downscale 6000x4000 -> max side 2048', Math.max(R.down.w, R.down.h) === 2048, JSON.stringify(R.down));
ok('runtime removeBackground 2000px < 1.5 s', R.time.removeBg2000 < 1500, R.time.removeBg2000 + ' ms (photo-like: ' + R.time.removeBgPhoto2000 + ' ms)');
ok('runtime dieCutOutline 1200px < 1.5 s', R.time.dieCut1200 < 1500, R.time.dieCut1200 + ' ms');
ok('makeSticker(2000px) < 3 s, 512x512, corner transparent', R.time.makeSticker2000 < 3000 && R.time.made[0] === 512 && R.time.made[1] === 512 && R.time.madeCorner === 0, JSON.stringify(R.time));
ok('encodeCanvas keeps embeds under 3 MB', R.enc.bytes < 3145728 && R.enc.huge.bytes < 3145728 && R.enc.el.type === 'image' && R.enc.el.src.startsWith('data:image/'), JSON.stringify(R.enc));
await page.waitForTimeout(300);
await page.screenshot({ path: path.join(OUT, 'sticker-fx-sheet.png'), fullPage: true });
ok('console clean', errors.length === 0, errors.slice(0, 3).join(' | '));
await browser.close();
process.exit(bad ? 1 : 0);
