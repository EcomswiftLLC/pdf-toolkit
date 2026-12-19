// Luxury logo templates: contact sheet and the fit / clipping / contrast matrix. Not shipped.
//   node studio-test/luxury-check.mjs sheet [--brand maison|oak|x|long|max|cjk|cyr|digits] [--pal own|<palette id>] [--cols 6] [--cell 330] [--slice 0-12] [--out path.png]
//   node studio-test/luxury-check.mjs matrix [--quick]        every luxury template x brands x palettes: build, render, edge clearance, text overlap, text contrast, console errors
//   node studio-test/luxury-check.mjs suggest                 generateSuggestions: luxury first, at least 24 distinct luxury ideas, determinism, seeds, locked palettes
import fs from 'node:fs'; import path from 'node:path';
import { start, launch, OUT } from './logo-server.mjs';
const mode = process.argv[2] || 'sheet';
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const quick = process.argv.includes('--quick');
export const BRANDS = {
  maison: { name: 'Maison Aurelle', tagline: 'Fine jewellery' },
  x: { name: 'X', tagline: '' }, oak: { name: 'Oak', tagline: 'Fine jewellery' },
  long: { name: 'Featherstone & Whitlock Design Partners', tagline: 'Estate planning and private wealth advice for families' },
  max: { name: 'Wolfeschlegelsteinhausenberger Studio X', tagline: 'Hand finished leather goods made to order in small batches by hand' },
  notag: { name: 'Lumen & Oak', tagline: '' },
  digits: { name: '24/7 Fit', tagline: 'Open all night' },
  cjk: { name: '桜花 Sakura', tagline: '' }, cyr: { name: 'Белая Роза', tagline: 'Ювелирный дом' },
};
const srv = await start(); const { browser, page, errors } = await launch({ width: 1400, height: 900 });
let fails = 0; const bad = m => { fails++; if (fails <= 120) console.log('FAIL ' + m); };
try {
  for (const k of ['tplError', 'brandError', 'metricsError']) { const e = await page.evaluate(k => window.studio[k], k); if (e) throw new Error(k + ': ' + e); }
  if (mode === 'sheet') {
    const brandKey = arg('brand', 'maison'), pal = arg('pal', 'own'), cols = +arg('cols', 6), cell = +arg('cell', 330);
    const res = await page.evaluate(async ({ brand, pal, cols, cell, slice }) => {
      const { model, exp, tpl } = window.studio; const { PALETTES } = await import('/js/kits/studio/data/palettes.js');
      const sl = (slice || '').split('-').map(Number); let list = tpl.LOGO_TEMPLATES.filter(t => t.cat === 'luxury'); if (sl.length === 2) list = list.slice(sl[0], sl[1]); const lab = 26, rows = Math.ceil(list.length / cols), els = [], errs = [];
      list.forEach((t, i) => {
        const c = i % cols, r = Math.floor(i / cols), x = c * cell, y = r * (cell + lab);
        const b = { ...brand, initials: '' }; if (pal !== 'own') { b.palette = { ...PALETTES[pal].colors }; b.lockPalette = true; }
        let out; try { out = t.build(b); } catch (e) { errs.push(t.id + ': ' + e.message); return; }
        els.push(model.newEl('shape', { kind: 'rect', x: x + 4, y: y + 4, w: cell - 8, h: cell - 8, fill: out.bg || '#ffffff' }));
        els.push(model.newEl('group', { x: x + 4, y: y + 4, w: cell - 8, h: cell - 8, iw: 1000, ih: 1000, els: out.els }));
        els.push(model.newEl('text', { text: t.id.replace('lux-', ''), font: 'inter', size: 15, fill: '#555555', x, y: y + cell - 4, w: cell, align: 'center', fit: 'shrink' }));
      });
      const p = model.normalise({ tool: 'logo', page: { w: cols * cell, h: rows * (cell + lab), unit: 'px', presetId: 'custom', dpi: 96 }, bg: '#f0f0f0', els });
      const png = await exp.toPNG(p, { scale: 1 });
      const buf = new Uint8Array(await png.arrayBuffer()); let s = ''; for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
      return { b64: btoa(s), n: list.length, errs, warnings: [...new Set(png.warnings || [])] };
    }, { brand: BRANDS[brandKey], pal, cols, cell, slice: arg('slice', '') });
    const file = arg('out', path.join(OUT, `luxury-sheet-${brandKey}-${pal}${arg('slice', '') ? '-' + arg('slice', '') : ''}.png`));
    fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, Buffer.from(res.b64, 'base64'));
    console.log(file, 'templates:', res.n, 'build errors:', res.errs, 'warnings:', res.warnings, 'console errors:', errors);
    if (res.errs.length || errors.length) fails++;
  } else if (mode === 'matrix') {
    const ids = await page.evaluate(() => window.studio.tpl.LOGO_TEMPLATES.filter(t => t.cat === 'luxury').map(t => t.id));
    const brandKeys = quick ? ['x', 'maison', 'long', 'max', 'cjk'] : Object.keys(BRANDS);
    const pals = quick ? ['own', 'ivory-bronze', 'signal'] : ['own', 'ivory-bronze', 'obsidian-champagne', 'emerald-antique', 'signal', 'sunbeam'];
    const stat = { renders: 0, templates: ids.length, tooClose: 0, overlaps: 0, lowContrast: 0, systemFont: 0, worstEdge: 999 };
    const INTENDED = new Set(['lux-interlock', 'lux-wax-seal']);
    for (const id of ids) {
      const r = await page.evaluate(async ({ id, brands, pals, INT }) => {
        const { model, exp, tpl } = window.studio; const { PALETTES } = await import('/js/kits/studio/data/palettes.js');
        const t = tpl.LOGO_TEMPLATES.find(x => x.id === id), out = { fails: [], n: 0, worstEdge: 999, sys: 0, lowC: 0, ov: 0 };
        const lumOf = hex => { const h = String(hex).replace('#', ''); const v = [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(c => c <= .03928 ? c / 12.92 : Math.pow((c + .055) / 1.055, 2.4)); return .2126 * v[0] + .7152 * v[1] + .0722 * v[2]; };
        const cr = (a, b) => { const x = lumOf(a), y = lumOf(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
        const bounds = async png => {
          const bmp = await createImageBitmap(png); const c = new OffscreenCanvas(bmp.width, bmp.height), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(bmp, 0, 0);
          const d = x.getImageData(0, 0, bmp.width, bmp.height).data, W = bmp.width, H = bmp.height; let x0 = W, y0 = H, x1 = -1, y1 = -1;
          for (let y = 0; y < H; y++) for (let xx = 0; xx < W; xx++) if (d[(y * W + xx) * 4 + 3] > 12) { if (xx < x0) x0 = xx; if (xx > x1) x1 = xx; if (y < y0) y0 = y; if (y > y1) y1 = y; }
          return { x0, y0, x1, y1, W, H, d };
        };
        for (const [bk, b] of brands) for (const pk of pals) {
          const brand = { name: b.name, tagline: b.tagline, initials: '' }; if (pk !== 'own') { brand.palette = { ...PALETTES[pk].colors }; brand.lockPalette = true; }
          const tag = `${id} / ${bk} / ${pk}`;
          let o; try { o = t.build(brand); } catch (e) { out.fails.push(tag + ' build threw ' + e.message); continue; }
          if (!o.els.length) { out.fails.push(tag + ' no elements'); continue; }
          if (typeof o.bg !== 'string') out.fails.push(tag + ' no plate');
          for (const e of o.els) for (const k of ['x', 'y', 'w', 'h']) if (!Number.isFinite(e[k])) out.fails.push(tag + ' non finite');
          const p = model.normalise({ tool: 'logo', page: { w: 1000, h: 1000, unit: 'px', presetId: 'logo-square', dpi: 96 }, bg: null, els: o.els });
          let png; try { png = await exp.toPNG(p, { scale: .5, transparent: true }); } catch (e) { out.fails.push(tag + ' render threw ' + e.message); continue; }
          const w = (png.warnings || []).filter(m => !/system font/i.test(m)); if (w.length) out.fails.push(tag + ' warnings: ' + w.join('; ')); out.sys += (png.warnings || []).length - w.length;
          const bx = await bounds(png); if (!bx || bx.x1 < 0) { out.fails.push(tag + ' blank'); continue; }
          const k = 2, L = bx.x0 * k, R = (bx.x1 + 1) * k, Tp = bx.y0 * k, Bt = (bx.y1 + 1) * k, edge = Math.min(L, Tp, 1000 - R, 1000 - Bt);
          out.worstEdge = Math.min(out.worstEdge, edge);
          if (edge < 28) out.fails.push(`${tag} ink within ${Math.round(edge)}px of the edge`);
          // contrast of text on the plate
          const kitM = await import('/js/kits/studio/templates-logo-luxury-kit.js'); const KO = (id === 'lux-plaque' || id === 'lux-disc-lockup') ? kitM.foilStops((brand.palette || PALETTES[t.look.palette].colors).accent, o.bg, 'light').map(s => s[1]) : null;
          const waxA = id === 'lux-wax-seal' ? (brand.palette ? brand.palette.accent : PALETTES[t.look.palette].colors.accent) : o.bg;
          for (const e of o.els) if (e.type === 'text' && typeof o.bg === 'string' && e.name !== 'Emboss shadow') { const plate = e.name === 'Wax initials' ? waxA : o.bg;
            const cols = typeof e.fill === 'string' ? [e.fill] : (e.fill && e.fill.stops ? e.fill.stops.map(s => s[1]) : []);
            const cs = cols.filter(c => c.length === 7).flatMap(c => KO && e.name === 'Knockout' ? KO.map(p => cr(c, p)) : [cr(c, plate)]); if (!cs.length) continue;
            const need = (e.size >= 60 ? 3 : 4.5); if (Math.min(...cs) < need && !/#[0-9a-f]{6}00$/i.test(String(e.fill))) { out.lowC++; out.fails.push(`${tag} text "${String(e.text).slice(0, 14)}" ${e.size.toFixed(0)}px contrast ${Math.min(...cs).toFixed(2)} < ${need}`); }
          }
          // text elements must not overlap each other
          if (!INT.includes(id)) {
            const texts = o.els.filter(e => e.type === 'text' && e.text && /\S/.test(e.text));
            const masks = [];
            for (const e of texts) { const pr = await exp.toPNG(p, { scale: .35, transparent: true, only: [e.id] }); const m = await bounds(pr); masks.push(m && m.x1 >= 0 ? m : null); }
            for (let i = 0; i < masks.length; i++) for (let j = i + 1; j < masks.length; j++) {
              const A = masks[i], B = masks[j]; if (!A || !B) continue;
              const ax0 = Math.max(A.x0, B.x0), ax1 = Math.min(A.x1, B.x1), ay0 = Math.max(A.y0, B.y0), ay1 = Math.min(A.y1, B.y1); if (ax1 < ax0 || ay1 < ay0) continue;
              let hit = 0; for (let y = ay0; y <= ay1 && hit < 6; y++) for (let x = ax0; x <= ax1 && hit < 6; x++) if (A.d[(y * A.W + x) * 4 + 3] > 40 && B.d[(y * B.W + x) * 4 + 3] > 40) hit++;
              if (hit >= 4) { out.ov++; out.fails.push(`${tag} text overlap: "${String(texts[i].text).slice(0, 12)}" x "${String(texts[j].text).slice(0, 12)}"`); }
            }
          }
          out.n++;
        }
        return out;
      }, { id, brands: brandKeys.map(k => [k, BRANDS[k]]), pals, INT: [...INTENDED] });
      stat.renders += r.n; stat.worstEdge = Math.min(stat.worstEdge, r.worstEdge); stat.systemFont += r.sys; stat.lowContrast += r.lowC; stat.overlaps += r.ov;
      for (const f of r.fails) bad(f);
    }
    console.log('stats', JSON.stringify(stat));
    if (errors.length) bad('console errors: ' + errors.slice(0, 3).join(' | '));
  } else if (mode === 'suggest') {
    const r = await page.evaluate(async () => {
      const { tpl, brand: BR } = window.studio; const out = { fails: [], stats: {} }; const F = m => out.fails.push(m);
      const { PALETTES } = await import('/js/kits/studio/data/palettes.js');
      for (const [nm, ind] of [['Maison Aurelle', 'fashion'], ['X', ''], ['Featherstone & Whitlock Design Partners', 'legal'], ['Kiddo Toys', 'kids']]) {
        const sg = BR.generateSuggestions({ name: nm, tagline: 'Fine jewellery', industry: ind }, 96, { seed: 0 });
        const lux = sg.filter(s => s.cat === 'luxury'); out.stats[nm.slice(0, 8)] = { total: sg.length, lux: lux.length, first: sg.slice(0, 3).map(s => s.template.id).join(','), pals: new Set(lux.map(s => s.brand.paletteId)).size };
        if (lux.length < 24) F(nm + ': fewer than 24 luxury ideas ' + lux.length);
        if (new Set(lux.map(s => s.template.id)).size !== lux.length) F(nm + ': repeated luxury template');
        if (!sg.slice(0, lux.length).every(s => s.cat === 'luxury')) F(nm + ': luxury is not first');
        if (new Set(lux.map(s => s.brand.paletteId)).size < 8) F(nm + ': luxury palettes not varied');
        const cats = new Set(sg.map(s => s.cat)); for (const c of tpl.LOGO_CATS) if (!cats.has(c.id)) F(nm + ': category missing from 96 ideas: ' + c.id);
        const pl = sg.map((s, i) => s.cat === 'playful' ? i : -1).filter(i => i >= 0), nonPl = sg.map((s, i) => s.cat !== 'playful' ? i : -1).filter(i => i >= 0); if (!pl.length || pl[0] < 66 || pl.slice(1).some(i => i < nonPl[nonPl.length - 8])) F(nm + ': playful styles are not demoted: ' + pl.join(','));
        for (const s of sg) { for (const k of ['id', 'name', 'cat', 'brand', 'template', 'minimalist']) if (s[k] === undefined) F('suggestion missing ' + k); try { s.template.build(s.brand); } catch (e) { F('build ' + s.id + ' ' + e.message); } }
      }
      const a = BR.generateSuggestions({ name: 'Maison Aurelle' }, 24).map(s => s.id).join(), b = BR.generateSuggestions({ name: 'Maison Aurelle' }, 24).map(s => s.id).join(); if (a !== b) F('not deterministic');
      const c = BR.generateSuggestions({ name: 'Maison Aurelle' }, 96, { seed: 2 }); const d = BR.generateSuggestions({ name: 'Maison Aurelle' }, 96, { seed: 0 });
      if (c.map(s => s.template.id).join() === d.map(s => s.template.id).join()) F('seed does not change the order'); if (c.slice(0, 40).filter(s => s.cat === 'luxury').length !== 40) F('seeded list lost luxury');
      const locked = BR.generateSuggestions({ name: 'Maison Aurelle', palette: PALETTES['emerald-antique'].colors, paletteId: 'emerald-antique', lockPalette: true }, 30);
      if (!locked.every(s => s.brand.paletteId === 'emerald-antique' && s.brand.lockPalette)) F('locked palette not kept');
      const s24 = BR.generateSuggestions({ name: 'Maison Aurelle' }, 24); if (s24.length !== 24 || !s24.every(s => s.cat === 'luxury')) F('first 24 are not all luxury');
      out.stats.sample = JSON.stringify(BR.SAMPLE_LUXURY); out.stats.cats = tpl.LOGO_CATS.map(c => c.id).join(',');
      return out;
    });
    console.log(JSON.stringify(r.stats)); for (const f of r.fails) bad(f);
    if (errors.length) bad('console errors: ' + errors.join(' | '));
  }
  console.log(fails ? `LUXURY ${mode.toUpperCase()} FAIL (${fails})` : `LUXURY ${mode.toUpperCase()} PASS`);
} finally { await browser.close(); srv.close(); }
