// Contact sheets of the logo templates.
//   node studio-test/logo-sheet.mjs [--cat minimalist|all|<cat>] [--ids a,b,c] [--brand lumen|oak|long|nova|cafe|x|max] [--pal own|<palette id>] [--cols 5] [--cell 360] [--tag name]
// Writes studio-test/out/logo-sheet-<tag>.png. Starts its own server on 8782 and stops it.
import fs from 'node:fs'; import path from 'node:path';
import { start, launch, OUT } from './logo-server.mjs';
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const opts = { cat: arg('cat', 'minimalist'), ids: arg('ids', ''), brand: arg('brand', 'lumen'), pal: arg('pal', 'own'), cols: +arg('cols', 5), cell: +arg('cell', 360), tag: arg('tag', '') , fonts: arg('fonts', '')};
const BRANDS = {
  lumen: { name: 'Lumen & Oak', tagline: 'Slow furniture, made to last' },
  oak: { name: 'Oak', tagline: '' },
  long: { name: 'The Wandering Cartographer Society', tagline: 'Maps, atlases and field notes for curious travellers' },
  nova: { name: 'NOVA', tagline: '' },
  cafe: { name: 'Café Élan', tagline: 'Coffee and pastry' },
  x: { name: 'X', tagline: '' },
  max: { name: 'Featherstone & Whitlock Design Partners', tagline: '' },
  notag: { name: 'Lumen & Oak', tagline: '' },
};
export const run = async () => {
  const srv = await start(); const { browser, page, errors } = await launch({ width: 1400, height: 900 });
  try {
    if (await page.evaluate(() => window.studio.tplError)) throw new Error(await page.evaluate(() => window.studio.tplError));
    const res = await page.evaluate(async ({ opts, BRANDS }) => {
      const { model, exp, tpl } = window.studio;
      const { PALETTES } = await import('/js/kits/studio/data/palettes.js');
      const { PAIRINGS } = await import('/js/kits/studio/data/pairings.js');
      let list = tpl.LOGO_TEMPLATES;
      if (opts.ids) list = opts.ids.split(',').map(id => list.find(t => t.id === id)).filter(Boolean);
      else if (opts.cat !== 'all') list = list.filter(t => t.cat === opts.cat || (opts.cat === 'rest' && t.cat !== 'minimalist'));
      if (opts.cat === 'rest') list = tpl.LOGO_TEMPLATES.filter(t => t.cat !== 'minimalist');
      const brand = { ...BRANDS[opts.brand], initials: '' };
      if (opts.pal !== 'own') { brand.palette = { ...PALETTES[opts.pal].colors }; brand.lockPalette = true; }
      if (opts.fonts) { const p = PAIRINGS.find(p => p.id === opts.fonts); brand.fonts = { head: p.head, body: p.body }; brand.lockFonts = true; }
      const cols = opts.cols, cell = opts.cell, lab = 26, rows = Math.ceil(list.length / cols);
      const els = [], errs = [];
      list.forEach((t, i) => {
        const c = i % cols, r = Math.floor(i / cols), x = c * cell, y = r * (cell + lab);
        let out; try { out = t.build(brand); } catch (e) { errs.push(t.id + ': ' + e.message); return; }
        els.push(model.newEl('shape', { kind: 'rect', x: x + 4, y: y + 4, w: cell - 8, h: cell - 8, fill: '#ffffff', stroke: { color: '#d9d9d9', w: 1 } }));
        if (out.bg) els.push(model.newEl('shape', { kind: 'rect', x: x + 4, y: y + 4, w: cell - 8, h: cell - 8, fill: out.bg }));
        els.push(model.newEl('group', { x: x + 4, y: y + 4, w: cell - 8, h: cell - 8, iw: 1000, ih: 1000, els: out.els }));
        els.push(model.newEl('text', { text: t.id, font: 'inter', size: 15, fill: '#555555', x, y: y + cell - 4, w: cell, align: 'center', fit: 'shrink' }));
      });
      const p = model.normalise({ tool: 'logo', page: { w: cols * cell, h: rows * (cell + lab), unit: 'px', presetId: 'custom', dpi: 96 }, bg: '#f0f0f0', els });
      const png = await exp.toPNG(p, { scale: 1 });
      const buf = new Uint8Array(await png.arrayBuffer()); let s = ''; for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
      return { b64: btoa(s), n: list.length, errs, warnings: png.warnings };
    }, { opts, BRANDS });
    const file = path.join(OUT, `logo-sheet-${opts.tag || [opts.cat, opts.brand, opts.pal].join('-')}.png`);
    fs.writeFileSync(file, Buffer.from(res.b64, 'base64'));
    console.log(file, 'templates:', res.n, 'build errors:', res.errs, 'render warnings:', [...new Set(res.warnings)].slice(0, 8), 'console errors:', errors);
  } finally { await browser.close(); srv.close(); }
};
if (process.argv[1] && process.argv[1].endsWith('logo-sheet.mjs')) await run();
