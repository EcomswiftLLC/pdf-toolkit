// Builds a real logo kit and checks every file.  node studio-test/logo-kit-check.mjs [templateId] [brand=lumen|oak|long|cafe] [--keep]
// Unzips into studio-test/out/logo-kit-<id>/ (not committed) and renders the PDFs with pdf.js to PNG for a visual check.
import fs from 'node:fs'; import path from 'node:path';
import { start, launch, OUT } from './logo-server.mjs';
const tid = process.argv[2] || 'min-arch-monogram', bkey = process.argv[3] || 'lumen';
const BR = { lumen: { name: 'Lumen & Oak', tagline: 'Slow furniture, made to last' }, oak: { name: 'Oak', tagline: '' }, long: { name: 'The Wandering Cartographer Society', tagline: 'Maps, atlases and field notes' }, cafe: { name: 'Café Élan', tagline: 'Coffee and pastry' } };
const srv = await start(); const { browser, page, errors } = await launch({ width: 1200, height: 900 });
let ok = true; const bad = m => { ok = false; console.log('FAIL', m); };
try {
  if (await page.evaluate(() => window.studio.kitError)) throw new Error(await page.evaluate(() => window.studio.kitError));
  const res = await page.evaluate(async ({ tid, brand }) => {
    const { model, tpl, kit } = window.studio;
    const t = tpl.LOGO_TEMPLATES.find(x => x.id === tid);
    const b = { ...brand, initials: '' };
    const out = t.build(b);
    const p = model.newProject('logo'); p.els = out.els; p.bg = out.bg; p.name = brand.name; const { PALETTES } = await import('/js/kits/studio/data/palettes.js'); p.meta.brand = { ...b, initials: '', palette: PALETTES[t.look.palette].colors };
    const prj = model.normalise(p);
    const t0 = performance.now(); const prog = [];
    const blob = await kit.buildLogoKit(prj, { onProgress: (l, d, n) => prog.push(l) });
    const ms = performance.now() - t0;
    const buf = new Uint8Array(await blob.arrayBuffer());
    await window.studio.exp.loadFflate();
    const un = window.fflate.unzipSync(buf);
    const info = {};
    const P = await window.studio.exp.loadPdfLib();
    for (const [name, data] of Object.entries(un)) {
      const i = { size: data.length };
      if (/\.png$/.test(name)) { const dv = new DataView(data.buffer, data.byteOffset); i.png = data[1] === 0x50 && data[2] === 0x4e; i.w = dv.getUint32(16); i.h = dv.getUint32(20); }
      else if (/\.svg$/.test(name)) { const doc = new DOMParser().parseFromString(new TextDecoder().decode(data), 'image/svg+xml'); i.svg = !doc.querySelector('parsererror') && doc.documentElement.tagName === 'svg'; }
      else if (/\.pdf$/.test(name)) { try { const d = await P.PDFDocument.load(data); i.pdfPages = d.getPageCount(); const pg = d.getPage(0); i.pdfW = Math.round(pg.getWidth() * 100) / 100; i.pdfH = Math.round(pg.getHeight() * 100) / 100; } catch (e) { i.pdfErr = e.message; } }
      else if (/\.ico$/.test(name)) { i.ico = [data[0], data[1], data[2], data[3]].join(','); i.entries = data[4] | data[5] << 8; }
      else if (/\.webmanifest$/.test(name)) { try { i.json = !!JSON.parse(new TextDecoder().decode(data)).icons; } catch (e) { i.json = false; } }
      info[name] = i;
    }
    const files = {}; for (const [n, d] of Object.entries(un)) { let s = ''; for (let k = 0; k < d.length; k += 0x8000) s += String.fromCharCode.apply(null, d.subarray(k, k + 0x8000)); files[n] = btoa(s); }
    return { ms, info, report: blob.report, files, prog };
  }, { tid, brand: BR[bkey] });
  const dir = path.join(OUT, `logo-kit-${tid}-${bkey}`); fs.rmSync(dir, { recursive: true, force: true });
  for (const [n, b64] of Object.entries(res.files)) { const f = path.join(dir, n); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, Buffer.from(b64, 'base64')); }
  console.log('built in', Math.round(res.ms), 'ms; files:', Object.keys(res.info).length);
  for (const r of res.report) console.log((r.ok ? 'ok   ' : 'FAIL ') + r.name + (r.err ? ' :: ' + r.err : '') + (r.note ? ' (' + r.note + ')' : ''));
  for (const [n, i] of Object.entries(res.info)) {
    const flags = []; if (i.png === false) flags.push('bad png'); if (i.svg === false) flags.push('bad svg'); if (i.pdfErr) flags.push('bad pdf'); if (i.json === false) flags.push('bad json'); if (i.ico && i.ico !== '0,0,1,0') flags.push('bad ico');
    if (flags.length) bad(n + ' ' + flags.join()); else console.log('  ' + n.padEnd(78) + JSON.stringify({ ...i, size: undefined }).replace(/[{}"]/g, '') + ' ' + i.size + 'B');
  }
  if (res.report.some(r => !r.ok)) bad('some parts failed');
  // render pdfs
  const pdfs = Object.keys(res.files).filter(n => n.endsWith('.pdf'));
  for (const n of pdfs) {
    const b64 = await page.evaluate(async b64 => {
      const pdfjs = await import('/vendor/pdfjs/pdf.min.mjs'); pdfjs.GlobalWorkerOptions.workerSrc = '/vendor/pdfjs/pdf.worker.min.mjs';
      const data = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
      const doc = await pdfjs.getDocument({ data, cMapUrl: '/vendor/pdfjs/cmaps/', standardFontDataUrl: '/vendor/pdfjs/standard_fonts/', wasmUrl: '/vendor/pdfjs/wasm/', iccUrl: '/vendor/pdfjs/iccs/' }).promise;
      const outs = [];
      for (let i = 1; i <= doc.numPages; i++) { const pg = await doc.getPage(i); const v0 = pg.getViewport({ scale: 1 }); const v = pg.getViewport({ scale: 1400 / Math.max(v0.width, v0.height) }); const c = document.createElement('canvas'); c.width = Math.round(v.width); c.height = Math.round(v.height); await pg.render({ canvasContext: c.getContext('2d'), viewport: v }).promise; outs.push(c.toDataURL('image/png').split(',')[1]); }
      return outs;
    }, res.files[n]).catch(e => { bad('pdf.js ' + n + ' ' + e.message); return []; });
    b64.forEach((s, i) => fs.writeFileSync(path.join(dir, 'pdf-' + path.basename(n, '.pdf') + (b64.length > 1 ? '-p' + (i + 1) : '') + '.png'), Buffer.from(s, 'base64')));
  }
  if (errors.length) bad('console errors: ' + errors.slice(0, 4).join(' | '));
  console.log(ok ? 'KIT CHECK PASS' : 'KIT CHECK FAIL', dir);
} finally { await browser.close(); srv.close(); }
