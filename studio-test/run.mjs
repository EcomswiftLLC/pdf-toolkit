// Engine test: node studio-test/run.mjs  (needs: python -m http.server <port> in the repo root, playwright-core in ../pw/node_modules, system Chrome)
import { createRequire } from 'node:module';
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const require = createRequire('C:/Users/Pc/Downloads/shopify-tools-work/pw/node_modules/');
const { chromium } = require('playwright-core');
const here = path.dirname(fileURLToPath(import.meta.url)), OUT = path.join(here, 'out'); fs.mkdirSync(OUT, { recursive: true });
const PORT = process.env.PORT || 8765, URL_ = `http://localhost:${PORT}/studio-test/harness.html`;
const only = process.argv[2] || '';
const results = []; const fail = [];
const ok = (name, cond, info = '') => { results.push({ name, ok: !!cond, info }); if (!cond) fail.push(name + (info ? ' :: ' + info : '')); console.log((cond ? 'PASS ' : 'FAIL ') + name + (info ? '  ' + info : '')); };

const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
const page = await browser.newPage({ viewport: { width: 1200, height: 900 } });
const errors = [];
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', e => errors.push('pageerror: ' + e.message));
await page.goto(URL_);
await page.waitForFunction(() => window.__ready, null, { timeout: 20000 });
const names = await page.evaluate(() => window.studio.buildSamples().map(s => s.name));

// ---- A. every sample renders, parses, rasterises
for (const n of names) {
  if (only && !n.includes(only)) continue;
  const r = await page.evaluate(async n => {
    const { render, exp, buildSamples } = window.studio;
    const s = buildSamples().find(x => x.name === n);
    const t0 = performance.now();
    const res = await render.renderSVG(s.project, {});
    const tr = performance.now() - t0;
    const doc = new DOMParser().parseFromString(res.svg, 'image/svg+xml');
    const parseOK = !doc.querySelector('parsererror');
    const p = window.studio.model.normalise(s.project);
    const sc = Math.min(1.2, 1100 / Math.max(p.page.w, p.page.h));
    const png = await exp.toPNG(s.project, { scale: sc });
    const injected = /onload|alert\(/.test(res.svg);
    const buf = new Uint8Array(await png.arrayBuffer()); let b = ''; for (let i = 0; i < buf.length; i += 0x8000) b += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
    return { injected, parseOK, warnings: res.warnings, tr, len: res.svg.length, png: btoa(b), pw: png.pxW, ph: png.pxH, magic: [...buf.slice(0, 4)] };
  }, n);
  fs.writeFileSync(path.join(OUT, n + '.png'), Buffer.from(r.png, 'base64'));
  ok('render ' + n, r.parseOK && !r.injected && r.magic[1] === 0x50, `svg ${r.len}B, ${Math.round(r.tr)} ms, png ${r.pw}x${r.ph}, warnings: ${JSON.stringify(r.warnings)}`);
}
if (!only) {
  // ---- B. exports on a flyer and a logo
  const ex = await page.evaluate(async () => {
    const { exp, buildSamples, model } = window.studio;
    const S = n => buildSamples().find(x => x.name === n).project;
    const out = {};
    const bytes = async b => new Uint8Array(await b.arrayBuffer());
    const flyer = S('11-flyer-bleed'), logo = S('01-logo-wordmark'), sticker = S('12-sticker');
    const png = await exp.toPNG(logo, { scale: 1 }); const pb = await bytes(png);
    out.png = { type: png.type, magic: [...pb.slice(0, 4)], w: png.pxW, h: png.pxH };
    const jpg = await exp.toJPG(logo, { scale: 1, quality: .9 }); const jb = await bytes(jpg);
    out.jpg = { type: jpg.type, magic: [...jb.slice(0, 3)] };
    const tp = await exp.toPNG(sticker, { scale: 1, transparent: true });
    // check the sticker corner pixel is transparent
    const bmp = await createImageBitmap(tp); const c = new OffscreenCanvas(bmp.width, bmp.height); const cx = c.getContext('2d'); cx.drawImage(bmp, 0, 0);
    out.stickerCornerAlpha = cx.getImageData(2, 2, 1, 1).data[3]; out.stickerCenterAlpha = cx.getImageData(256, 250, 1, 1).data[3];
    const svg = await exp.toSVG(flyer, {}); const st = await svg.text();
    out.svg = { type: svg.type, parse: !new DOMParser().parseFromString(st, 'image/svg+xml').querySelector('parsererror'), hasText: /<text\b/.test(st), hasImage: /<image\b/.test(st), len: st.length };
    const sv = await exp.toSVG(S('05-nonlatin'), {}); out.svgFallbackWarn = sv.warnings;
    const pdf = await exp.toPDF(flyer, { bleed: true, cropMarks: true }); const pdb = await bytes(pdf);
    out.pdf = { type: pdf.type, head: String.fromCharCode(...pdb.slice(0, 5)), size: pdb.length, warnings: pdf.warnings };
    const doc = await window.PDFLib.PDFDocument.load(pdb); const pg = doc.getPage(0);
    out.pdfInfo = { pages: doc.getPageCount(), w: pg.getWidth(), h: pg.getHeight(), trim: pg.getTrimBox(), bleed: pg.getBleedBox() };
    window.__pdfBytes = pdb;
    const pdf2 = await exp.toPDF(S('06-shapes'), {}); const p2 = await bytes(pdf2); out.pdf2 = { size: p2.length, warnings: pdf2.warnings, pages: (await window.PDFLib.PDFDocument.load(p2)).getPageCount() };
    window.__pdfShapes = p2;
    const pdf3 = await exp.toPDF(S('09-qr-groups'), {}); window.__pdfQR = await bytes(pdf3);
    const pdf4 = await exp.toPDF(S('04-text-styles'), {}); window.__pdfStyles = await bytes(pdf4); out.pdfStylesWarn = pdf4.warnings;
    const pdf5 = await exp.toPDF(S('07-images-masks'), {}); window.__pdfImages = await bytes(pdf5);
    const pdf6 = await exp.toPDF(S('03-curved-text'), {}); window.__pdfCurve = await bytes(pdf6);
    const pngs = []; for (const s of [16, 32, 48, 64, 128, 256]) pngs.push(await exp.toPNG(logo, { scale: s / 1000 }));
    const ico = await exp.toICO(pngs); const ib = await bytes(ico);
    out.ico = { type: ico.type, head: [...ib.slice(0, 6)], entries: ib[4] | ib[5] << 8, size: ib.length, e0: [...ib.slice(6, 8)], e5: [ib[6 + 5 * 16], ib[7 + 5 * 16]] };
    const z = await exp.zip({ 'logo.png': png, 'logo.svg': await exp.toSVG(logo), 'README.txt': 'hello' }); const zb = await bytes(z);
    const un = window.fflate.unzipSync(zb); out.zip = { type: z.type, names: Object.keys(un), readme: new TextDecoder().decode(un['README.txt']), pngMagic: [...un['logo.png'].slice(0, 4)] };
    out.sizes = { poster: exp.exportSizes(S('10-poster-24x36')).map(s => s.label + (s.capped ? ' capped' : '')), logo: exp.exportSizes(logo).map(s => s.label), flyer: exp.exportSizes(flyer).map(s => s.label) };
    return out;
  });
  ok('png export', ex.png.magic[1] === 0x50 && ex.png.type === 'image/png', JSON.stringify(ex.png));
  ok('jpg export', ex.jpg.magic[0] === 0xff && ex.jpg.magic[1] === 0xd8, JSON.stringify(ex.jpg));
  ok('transparent png', ex.stickerCornerAlpha === 0 && ex.stickerCenterAlpha > 0, `corner alpha ${ex.stickerCornerAlpha}, centre alpha ${ex.stickerCenterAlpha}`);
  ok('svg export', ex.svg.parse && !ex.svg.hasText && ex.svg.hasImage, JSON.stringify(ex.svg));
  ok('svg system-font warning', ex.svgFallbackWarn.length > 0, JSON.stringify(ex.svgFallbackWarn));
  ok('pdf export (flyer, bleed+marks)', ex.pdf.head === '%PDF-' && ex.pdfInfo.pages === 1, JSON.stringify(ex.pdf) + ' ' + JSON.stringify(ex.pdfInfo));
  ok('pdf export (shapes)', ex.pdf2.pages === 1, JSON.stringify(ex.pdf2));
  ok('ico export', ex.ico.head.join() === '0,0,1,0,6,0' && ex.ico.entries === 6 && ex.ico.e5[0] === 0, JSON.stringify(ex.ico));
  ok('zip export', ex.zip.names.length === 3 && ex.zip.readme === 'hello' && ex.zip.pngMagic[1] === 0x50, JSON.stringify(ex.zip));
  console.log('sizes', JSON.stringify(ex.sizes));
  // render the PDFs with pdf.js to look at them
  for (const [key, file] of [['__pdfBytes', 'pdf-11-flyer'], ['__pdfShapes', 'pdf-06-shapes'], ['__pdfQR', 'pdf-09-qr'], ['__pdfStyles', 'pdf-04-styles'], ['__pdfImages', 'pdf-07-images'], ['__pdfCurve', 'pdf-03-curve']]) {
    const b64 = await page.evaluate(async key => {
      const pdfjs = await import('../vendor/pdfjs/pdf.min.mjs'); pdfjs.GlobalWorkerOptions.workerSrc = '../vendor/pdfjs/pdf.worker.min.mjs';
      const doc = await pdfjs.getDocument({ data: window[key].slice(), cMapUrl: '../vendor/pdfjs/cmaps/', standardFontDataUrl: '../vendor/pdfjs/standard_fonts/', wasmUrl: '../vendor/pdfjs/wasm/', iccUrl: '../vendor/pdfjs/iccs/' }).promise;
      const pg = await doc.getPage(1); const vp0 = pg.getViewport({ scale: 1 }); const sc = 1000 / Math.max(vp0.width, vp0.height); const vp = pg.getViewport({ scale: sc });
      const c = document.createElement('canvas'); c.width = Math.round(vp.width); c.height = Math.round(vp.height);
      await pg.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise;
      return c.toDataURL('image/png').split(',')[1];
    }, key).catch(e => { console.log('pdfjs render failed', file, e.message); return null; });
    if (b64) fs.writeFileSync(path.join(OUT, file + '.png'), Buffer.from(b64, 'base64'));
  }
  // flyer with bleed and crop marks as an image too
  const fb = await page.evaluate(async () => {
    const { exp, buildSamples } = window.studio; const s = buildSamples().find(x => x.name === '11-flyer-bleed').project;
    const b = await exp.toPNG(s, { scale: .9, bleed: true, cropMarks: true }); const u = new Uint8Array(await b.arrayBuffer()); let t = ''; for (let i = 0; i < u.length; i += 0x8000) t += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(t);
  });
  fs.writeFileSync(path.join(OUT, '11-flyer-bleed-marks.png'), Buffer.from(fb, 'base64'));

  // ---- C. performance and pixel cap on the 24x36 poster
  const perf = await page.evaluate(async () => {
    const { exp, render, buildSamples } = window.studio; const s = buildSamples().find(x => x.name === '10-poster-24x36').project;
    const t0 = performance.now(); const r = await render.renderSVG(s, { scale: 1.5 }); const t1 = performance.now();
    const png = await exp.toPNG(s, {}); const t2 = performance.now();
    const big = await exp.toPNG(s, { scale: 10 }); // asks for far more than the cap
    return { renderMs: t1 - t0, pngMs: t2 - t1, w: png.pxW, h: png.pxH, bigW: big.pxW, bigH: big.pxH, svgLen: r.svg.length };
  });
  ok('poster 24x36 render under 5 s', perf.renderMs + perf.pngMs < 5000, `svg ${Math.round(perf.renderMs)} ms + png ${Math.round(perf.pngMs)} ms, ${perf.w}x${perf.h}`);
  ok('pixel cap honoured', perf.bigW * perf.bigH <= 64e6 && perf.bigW <= 16384 && perf.bigH <= 16384, `${perf.bigW}x${perf.bigH} = ${(perf.bigW * perf.bigH / 1e6).toFixed(1)} MP`);

  // ---- D. determinism, tiny scale, unusual options
  const det = await page.evaluate(async () => {
    const { render, buildSamples } = window.studio; const out = {};
    for (const s of buildSamples()) { const a = await render.renderSVG(s.project, {}); const b = await render.renderSVG(JSON.parse(JSON.stringify(s.project)), {}); out[s.name] = a.svg === b.svg; }
    const tiny = await render.renderSVG(buildSamples()[0].project, { scale: 0.02 });
    const thumb = await render.renderSVG(buildSamples()[3].project, { forThumb: true, scale: .3 });
    const only = await render.renderSVG(buildSamples()[0].project, { only: [buildSamples()[0].project.els[1].id] });
    const grid = await render.renderSVG(buildSamples()[0].project, { grid: true, hideBg: true });
    return { out, tiny: [tiny.width, tiny.height], thumbLen: thumb.svg.length, thumbShadow: /feGaussianBlur/.test(thumb.svg), onlyLen: only.svg.length, grid: grid.svg.includes('stroke="#2563eb"') };
  });
  const nonDet = Object.entries(det.out).filter(([, v]) => !v).map(([k]) => k);
  ok('deterministic output (all samples, same bytes)', nonDet.length === 0, nonDet.join(','));
  ok('tiny scale', det.tiny[0] >= 1 && det.tiny[1] >= 1, JSON.stringify(det.tiny));
  ok('thumb mode skips filters', !det.thumbShadow, '');
  ok('grid option', det.grid, '');
  // determinism across page loads
  const sig1 = await page.evaluate(async () => { const { render, buildSamples } = window.studio; const r = await render.renderSVG(buildSamples()[0].project, {}); let h = 0; for (const c of r.svg) h = (h * 31 + c.charCodeAt(0)) | 0; return h; });
  await page.reload(); await page.waitForFunction(() => window.__ready);
  const sig2 = await page.evaluate(async () => { const { render, buildSamples } = window.studio; const r = await render.renderSVG(buildSamples()[0].project, {}); let h = 0; for (const c of r.svg) h = (h * 31 + c.charCodeAt(0)) | 0; return h; });
  ok('deterministic across reloads', sig1 === sig2, `${sig1} vs ${sig2}`);
}
if (!only) {
  // ---- E. fonts, layout API, shadow DOM, AMD loader page, outlines:false
  const m = await page.evaluate(async () => {
    const { fonts, render, model, exp } = window.studio; const out = {};
    const lt = await render.layoutText({ type: 'text', text: 'Hello brave new world of design', font: 'montserrat', weight: 700, size: 100, w: 400, lh: 1.2 });
    out.layout = { lines: lt.lines.length, h: lt.h, expectH: lt.lines.length * 120, w: lt.w, widest: Math.max(...lt.lines.map(l => l.w)) };
    const unk = await fonts.ensureFont('no-such-font', 400, false); out.unknownFont = { fallback: unk.fallback, hasOt: !!unk.ot, id: unk.id };
    const snap = await fonts.ensureFont('montserrat', 650, false); out.snap = snap.weight;
    const again = await fonts.ensureFont('montserrat', 700, false); out.cached = again.ot === (await fonts.ensureFont('montserrat', 700, false)).ot;
    out.fontCount = fonts.FONTS.length; out.cats = [...new Set(fonts.FONTS.map(f => f.cat))];
    await fonts.previewFont('playfair-display', 700, false);
    const host = document.createElement('div'); document.body.append(host); const sr = host.attachShadow({ mode: 'open' });
    sr.innerHTML = '<p id="p" style="font:700 40px ' + fonts.fontCss('playfair-display') + '">Shadow DOM</p>';
    out.shadowFont = document.fonts.check('700 20px "ES Playfair Display"');
    const p = model.newProject('logo'); p.els.push(model.newEl('text', { text: 'In shadow', font: 'playfair-display', weight: 700, size: 100, w: 800, x: 50, y: 400 }));
    const png = await exp.toPNG(p, { scale: .5 }); out.shadowPng = png.size > 1000;
    const o = await render.renderSVG(p, { outlines: false }); out.outlinesFalse = /<text\b/.test(o.svg) && /font-family/.test(o.svg);
    const e = await render.renderSVG({ v: 1, tool: 'logo', page: { w: 100, h: 100 }, els: [{ type: 'group', x: 10, y: 10, w: 80, h: 80, rot: 33, flipX: true, els: [{ type: 'shape', kind: 'rect', x: 0, y: 0, w: 80, h: 80, fill: '#000', shadow: { x: 5, y: 5, blur: 9, color: '#000' } }] }] }, {});
    out.groupOk = e.warnings.length === 0 && e.svg.includes('feGaussianBlur');
    return out;
  });
  ok('layoutText wraps and reports height', m.layout.lines > 1 && Math.abs(m.layout.h - m.layout.expectH) < 0.01 && m.layout.widest <= 400.01, JSON.stringify(m.layout));
  ok('unknown font falls back to Inter', m.unknownFont.fallback && m.unknownFont.hasOt && m.unknownFont.id === 'inter', JSON.stringify(m.unknownFont));
  ok('weight snaps to a shipped weight', m.snap === 600 || m.snap === 700, String(m.snap));
  ok('font cache returns one parsed font', m.cached, '');
  ok('catalogue (68 families, 6 categories)', m.fontCount >= 60 && m.cats.length === 6, `${m.fontCount} ${m.cats}`);
  ok('FontFace registered for CSS previews (shadow DOM)', m.shadowFont, '');
  ok('export works with a shadow root on the page', m.shadowPng, '');
  ok('outlines:false emits SVG text', m.outlinesFalse, '');
  ok('group with rotation, flip and shadow', m.groupOk, '');
  // ---- F. fuzz: garbage in every field must never throw, and the SVG must stay parseable
  const fz = await page.evaluate(async () => {
    const { render, buildSamples } = window.studio; const base = buildSamples().filter(s => !/10-poster|13-bad|07-images/.test(s.name)).map(s => s.project);
    let seed = 12345; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
    const junk = [null, undefined, NaN, Infinity, -Infinity, '', 'abc', '#zzz', '#12345678', 1e12, -1e12, 0, -1, {}, [], [1, 2], { type: 'linear' }, { stops: 5 }, true, false, 'url(javascript:alert(1))', '<script>', '"><x y="'];
    const mutate = o => { for (const k of Object.keys(o)) { if (rnd() < .08) o[k] = junk[Math.floor(rnd() * junk.length)]; else if (o[k] && typeof o[k] === 'object' && !Array.isArray(o[k])) mutate(o[k]); else if (Array.isArray(o[k])) o[k].forEach(x => { if (x && typeof x === 'object') mutate(x); }); } };
    let thrown = 0, bad = 0, inject = 0, n = 0; const msgs = [];
    for (let i = 0; i < 160; i++) {
      const p = JSON.parse(JSON.stringify(base[i % base.length])); mutate(p);
      n++;
      try {
        const res = await render.renderSVG(p, { scale: .2 });
        const doc = new DOMParser().parseFromString(res.svg, 'image/svg+xml');
        if (doc.querySelector('parsererror')) { bad++; msgs.push(doc.querySelector('parsererror').textContent.slice(0, 120)); }
        if (/<script|javascript:|onload=/i.test(res.svg)) inject++;
      } catch (e) { thrown++; msgs.push(String(e && e.message)); }
    }
    const { exp } = window.studio; let pdfFail = 0;
    for (let i = 0; i < 24; i++) { const p = JSON.parse(JSON.stringify(base[i % base.length])); mutate(p); try { const b = await exp.toPDF(p, { bleed: i % 2 === 0, cropMarks: i % 3 === 0 }); if (b.size < 400) pdfFail++; } catch (e) { pdfFail++; msgs.push('pdf: ' + e.message); } }
    return { n, thrown, bad, inject, pdfFail, msgs: msgs.slice(0, 3) };
  });
  ok('fuzz: 160 corrupted projects (24 also as PDF) never throw, SVG stays valid and clean', fz.thrown === 0 && fz.bad === 0 && fz.inject === 0 && fz.pdfFail === 0, JSON.stringify(fz));
  // AMD page: a loader that would swallow UMD libraries must not break zip / pdf loading
  const p2 = await browser.newPage(); const err2 = []; p2.on('pageerror', e => err2.push(e.message));
  await p2.addInitScript(() => { window.define = function () {}; window.define.amd = {}; });
  await p2.goto(URL_); await p2.waitForFunction(() => window.__ready);
  const amd = await p2.evaluate(async () => {
    const { exp, model } = window.studio; const z = await exp.zip({ 'a.txt': 'x' }); const pr = model.newProject('flyer'); const pdf = await exp.toPDF(pr, {});
    return { zip: z.size > 20, pdf: pdf.size > 500, amd: typeof window.define === 'function' && !!window.define.amd };
  });
  ok('on-demand libraries load next to an AMD loader', amd.zip && amd.pdf && amd.amd, JSON.stringify(amd) + ' ' + err2.join('|'));
  await p2.close();
}
const realErrors = errors.filter(e => !/favicon|404/.test(e));
ok('no console errors', realErrors.length === 0, realErrors.slice(0, 5).join(' | '));
await browser.close();
fs.writeFileSync(path.join(OUT, 'results.json'), JSON.stringify(results, null, 1));
console.log(fail.length ? `\n${fail.length} FAILED:\n` + fail.join('\n') : '\nALL PASSED');
process.exit(fail.length ? 1 : 0);
