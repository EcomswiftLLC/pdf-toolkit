// Full verification of the logo content: data ids, every template x brands x palettes (render, ink bounds, centring), suggestions.
//   node studio-test/logo-verify.mjs [--quick]
import fs from 'node:fs'; import path from 'node:path';
import { start, launch, OUT } from './logo-server.mjs';
const quick = process.argv.includes('--quick');
const srv = await start(); const { browser, page, errors } = await launch({ width: 1200, height: 900 });
let fails = 0; const bad = m => { fails++; if (fails <= 80) console.log('FAIL ' + m); };
try {
  for (const k of ['tplError', 'brandError', 'metricsError']) { const e = await page.evaluate(k => window.studio[k], k); if (e) throw new Error(k + ': ' + e); }
  const r = await page.evaluate(async ({ quick }) => {
    const { model, exp, tpl, brand: BR } = window.studio;
    const { ICONS } = await import('/js/kits/studio/data/icons.js'); const { SOLIDS } = await import('/js/kits/studio/data/shapes.js');
    const { PALETTES } = await import('/js/kits/studio/data/palettes.js'); const { PAIRINGS } = await import('/js/kits/studio/data/pairings.js');
    const { FONTS } = await import('/js/kits/studio/fonts.js');
    const out = { fails: [], stats: {} };
    const F = m => out.fails.push(m);
    const T = tpl.LOGO_TEMPLATES;
    out.stats.templates = T.length; out.stats.minimalist = T.filter(t => t.cat === 'minimalist').length; out.stats.cats = [...new Set(T.map(t => t.cat))];
    if (new Set(T.map(t => t.id)).size !== T.length) F('duplicate template ids');
    if (T[0].cat !== 'luxury') F('luxury not first'); if (tpl.LOGO_CATS[0].id !== 'luxury') F('luxury is not the first category'); out.stats.luxury = T.filter(t => t.cat === 'luxury').length; if (out.stats.luxury < 30) F('fewer than 30 luxury templates');
    const catIds = tpl.LOGO_CATS.map(c => c.id); for (const t of T) if (!catIds.includes(t.cat)) F(t.id + ' has unknown cat ' + t.cat);
    const fontIds = new Set(FONTS.map(f => f.id));
    for (const t of T) { if (!PALETTES[t.look.palette]) F(t.id + ' unknown palette ' + t.look.palette); const pr = PAIRINGS.find(p => p.id === t.look.pairing); if (!pr) F(t.id + ' unknown pairing'); }
    for (const p of PAIRINGS) { if (!fontIds.has(p.head) || !fontIds.has(p.body)) F('pairing font missing ' + p.id); }
    // industries
    out.stats.industries = BR.INDUSTRIES.length;
    for (const ind of BR.INDUSTRIES) {
      for (const id of ind.palettes) if (!PALETTES[id]) F(ind.id + ' palette ' + id);
      for (const id of ind.pairings) if (!PAIRINGS.find(p => p.id === id)) F(ind.id + ' pairing ' + id);
      const ic = tpl.suggestIcons(ind.id); if (ic.length < 3 || ic.length > 6) F(ind.id + ' icons count ' + ic.length);
      for (const i of ic) { const n = i.replace('lucide:', ''); if (!ICONS[n]) F('icon missing ' + i + ' (' + ind.id + ')'); }
    }
    if (tpl.suggestIcons('something else').length < 3) F('suggestIcons fallback');
    if (tpl.suggestIcons('Coffee shop')[0] !== 'lucide:coffee') F('suggestIcons loose match');
    // brands
    const brands = [
      { k: 'lumen', name: 'Lumen & Oak', tagline: 'Slow furniture, made to last' }, { k: 'oak', name: 'Oak', tagline: '' },
      { k: 'long', name: 'The Wandering Cartographer Society', tagline: 'Maps, atlases and field notes for curious travellers' }, { k: 'nova', name: 'NOVA', tagline: '' },
      { k: 'cafe', name: 'Café Élan', tagline: 'Coffee and pastry' }, { k: 'notag', name: 'Lumen & Oak', tagline: '' }, { k: 'x', name: 'X', tagline: '' },
      { k: 'max', name: 'Featherstone & Whitlock Design Partners', tagline: 'Estate planning for families' }, { k: 'digits', name: '24/7 Fit', tagline: 'Open all night' },
    ].slice(0, quick ? 4 : 9);
    const pals = [null, 'midnight-gold', 'signal', 'eucalyptus'].slice(0, quick ? 2 : 4);
    let n = 0, warns = new Set(), worstC = [];
    const S = 500;
    const alphaBox = async png => {
      const bmp = await createImageBitmap(png); const c = new OffscreenCanvas(bmp.width, bmp.height), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(bmp, 0, 0);
      const d = x.getImageData(0, 0, bmp.width, bmp.height).data, W = bmp.width, H = bmp.height; let x0 = W, y0 = H, x1 = -1, y1 = -1;
      for (let y = 0; y < H; y++) for (let xx = 0; xx < W; xx++) if (d[(y * W + xx) * 4 + 3] > 12) { if (xx < x0) x0 = xx; if (xx > x1) x1 = xx; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      return x1 < 0 ? null : { x0, y0, x1, y1, W, H };
    };
    for (const t of T) for (const b of brands) for (const pk of pals) {
      const brand = { name: b.name, tagline: b.tagline, initials: '' };
      if (pk) { brand.palette = { ...PALETTES[pk].colors }; brand.lockPalette = true; }
      const tag = `${t.id} / ${b.k} / ${pk || 'own'}`;
      let o; try { o = t.build(brand); } catch (e) { F(tag + ' build threw ' + e.message); continue; }
      if (!Array.isArray(o.els) || !o.els.length) { F(tag + ' no elements'); continue; }
      const ids = o.els.map(e => e.id); if (new Set(ids).size !== ids.length) F(tag + ' duplicate ids');
      for (const e of o.els) {
        for (const k of ['x', 'y', 'w', 'h']) if (!Number.isFinite(e[k])) F(tag + ' non finite ' + k);
        if (e.type === 'icon') { const nm = String(e.icon); const isS = nm.startsWith('solid:'); if (isS ? !SOLIDS[nm.slice(6)] : !ICONS[nm.replace('lucide:', '')]) F(tag + ' missing icon ' + nm); }
        if (e.type === 'text' && !fontIds.has(e.font)) F(tag + ' unknown font ' + e.font);
      }
      const p = model.normalise({ tool: 'logo', page: { w: 1000, h: 1000, unit: 'px', presetId: 'logo-square', dpi: 96 }, bg: o.bg, els: o.els });
      let png; try { png = await exp.toPNG(p, { scale: S / 1000, transparent: !o.bg ? true : false }); } catch (e) { F(tag + ' render threw ' + e.message); continue; }
      for (const w of png.warnings || []) { warns.add(w); }
      // ink bounds on a transparent render of the elements only (plates drawn by the template as bg count as the canvas)
      const pt = model.normalise({ ...p, bg: null });
      const png2 = await exp.toPNG(pt, { scale: S / 1000, transparent: true });
      const bx = await alphaBox(png2); if (!bx) { F(tag + ' blank'); continue; }
      const k = 1000 / S, L = bx.x0 * k, R = bx.x1 * k, Tp = bx.y0 * k, Bt = bx.y1 * k;
      if (L < 20 || R > 980 || Tp < 20 || Bt > 980) F(`${tag} ink touches the edge (${Math.round(L)},${Math.round(Tp)} - ${Math.round(R)},${Math.round(Bt)})`);
      const cx = (L + R) / 2, cy = (Tp + Bt) / 2;
      if (Math.abs(cx - 500) > 34 || Math.abs(cy - 500) > 50) worstC.push({ tag, cx: Math.round(cx), cy: Math.round(cy), w: Math.round(R - L), h: Math.round(Bt - Tp) });
      if (R - L < 120 && b.k !== 'x') { /* very small mark */ worstC.push({ tag, tiny: Math.round(R - L) }); }
      n++;
    }
    out.stats.renders = n; out.warnings = [...warns]; out.offcentre = worstC;
    // suggestions
    const sg = BR.generateSuggestions(BR.defaultBrand('Lumen & Oak', 'Slow furniture', 'coffee'), 24);
    out.stats.suggestions = sg.length; out.stats.sugMin = sg.filter(s => s.template.cat === 'minimalist').length; out.stats.sugFirst = sg.slice(0, 6).map(s => s.template.cat).join(','); if (!sg.every(s => s.template.cat === 'luxury')) F('the first 24 suggestions are not all luxury');
    if (sg.length !== 24) F('suggestions length ' + sg.length);
    if (new Set(sg.map(s => s.template.id)).size !== sg.length) F('suggestions repeat a template');
    const sg2 = BR.generateSuggestions(BR.defaultBrand('Lumen & Oak', 'Slow furniture', 'coffee'), 24); if (JSON.stringify(sg2.map(s => s.id)) !== JSON.stringify(sg.map(s => s.id))) F('suggestions not deterministic');
    const sg3 = BR.generateSuggestions(BR.defaultBrand('Lumen & Oak', 'Slow furniture', 'coffee'), 24, { seed: 3 }); if (JSON.stringify(sg3.map(s => s.id)) === JSON.stringify(sg.map(s => s.id))) F('seed does not change suggestions');
    for (const s of BR.generateSuggestions(BR.defaultBrand('', '', ''), 60)) { try { s.template.build(s.brand); } catch (e) { F('suggestion build ' + e.message); } }
    if (BR.initialsOf('The Wandering Cartographer Society') !== 'WC' || BR.initialsOf('Lumen & Oak') !== 'LO' || BR.initialsOf('Oak') !== 'O' || BR.initialsOf('') !== '') F('initialsOf');
    return out;
  }, { quick });
  console.log('stats', JSON.stringify(r.stats));
  console.log('render warnings:', JSON.stringify(r.warnings));
  console.log('off-centre / tiny:', r.offcentre.length); for (const o of r.offcentre.slice(0, 60)) console.log('  ', JSON.stringify(o));
  for (const f of r.fails) bad(f);
  if (r.warnings.length) bad('render warnings present');
  if (errors.length) bad('console errors: ' + errors.slice(0, 3).join(' | '));
  console.log(fails ? `VERIFY FAIL (${fails})` : 'VERIFY PASS');
} finally { await browser.close(); srv.close(); }
