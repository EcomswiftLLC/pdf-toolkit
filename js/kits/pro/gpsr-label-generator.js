// GPSR product information label maker (EU Regulation 2023/988). A label maker only: the seller checks the rules for their product.
import { h, icon, announce, panel, field, textarea, select, seg, check, debounce, store, previewOf, exporter, userError, fileSafe, fileDrop, csvObjects, csvBlob, readText, zipBlob, toBlob } from './lib.js';
import { saveBlob } from '../../core.js';
import { LANGS, AGES, WARNINGS, COUNTRY_HINT } from './gpsr-label-generator-data.js';
import { SIZES, PAPER, PICTOS, sizeOf, gridOf, drawPicto, drawLabel, sheetPdf, singlePdf, listingText, urlOf } from './gpsr-label-generator-draw.js';

const MAX_ROWS = 100, MAX_LABELS = 2000;
const party = () => ({ on: false, name: '', brand: '', address: '', contact: '' });
const BLANK = () => ({
  mode: 'one', one: { name: '', type: '', batch: '', serial: '' }, csv: '', csvName: '',
  mfr: party(), inEu: 'no', importer: party(), rp: party(),
  langs: ['en'], warns: [], age: 'none', custom: '',
  pictos: [], ceOk: false, url: '', qr: true,
  size: '100x100', cw: '100', ch: '70', paper: 'a4', copies: '', start: '1', guides: true,
});
const SAMPLE_CSV = [
  ['product_name', 'type', 'batch', 'serial', 'warnings', 'copies', 'safety_url'],
  ['Lumo night light, moon', 'NL-200M', '2026-11-A', '', '', '12', ''],
  ['Lumo night light, cloud', 'NL-200C', '2026-11-A', '', '', '12', ''],
  ['Lumo night light, star', 'NL-200S', '2026-11-B', '', '', '8', ''],
  ['Lumo charging cable 1 m', 'CB-1', '2026-10-C', '', 'Use only with a 5 V supply.', '20', ''],
  ['Lumo travel pouch', 'TP-4', '2026-09-A', '', '', '6', ''],
  ['Lumo wall mount', 'WM-2', '2026-11-A', '', '', '6', ''],
];
const sample = () => Object.assign(BLANK(), {
  one: { name: 'Lumo silicone night light', type: 'NL-200', batch: '2026-11-A', serial: '' },
  csv: SAMPLE_CSV.map(r => r.map(c => (/[",]/.test(c) ? `"${c}"` : c)).join(',')).join('\n'), csvName: 'sample products',
  mfr: { on: true, name: 'Brightleaf Goods Co., Ltd', brand: 'Lumo', address: '18 Harbour Road, Nanshan\n518000 Shenzhen, China', contact: 'www.example.com/brightleaf' },
  rp: { on: true, name: 'Nordlicht Handel GmbH', brand: '', address: 'Beispielstraße 12\n10115 Berlin, Germany', contact: 'www.example.com/nordlicht' },
  langs: ['en', 'de'], warns: ['read', 'damaged', 'indoor', 'fire'], pictos: ['warning', 'manual', 'indoor', 'noflame'], url: 'www.example.com/safety/nl-200',
});

function productsOf(s) {
  if (s.mode === 'one') return { list: [s.one], note: '' };
  if (!s.csv.trim()) return { list: [], note: 'Add a CSV file with one product per line.' };
  const { headers, rows } = csvObjects(s.csv);
  const key = names => headers.find(x => names.includes(x.toLowerCase().replace(/[\s-]+/g, '_')));
  const cols = { name: key(['product_name', 'name', 'product', 'title']), type: key(['type', 'model', 'sku']), batch: key(['batch', 'lot']), serial: key(['serial', 'serial_number']), warnings: key(['warnings', 'warning']), copies: key(['copies', 'quantity', 'qty']), url: key(['safety_url', 'url', 'link']) };
  if (!cols.name) return { list: [], note: 'The file needs a column called product_name. Use the CSV template.' };
  const list = rows.slice(0, MAX_ROWS).map(r => Object.fromEntries(Object.entries(cols).map(([k, c]) => [k, c ? r[c] : ''])));
  return { list, note: rows.length > MAX_ROWS ? `Only the first ${MAX_ROWS} of ${rows.length} products are used. Split the file to do the rest.` : list.length ? '' : 'The file has a header line but no products.' };
}

// -> [{ t, ok, need }] ; need = required before export
function checklist(s, products) {
  const has = v => !!String(v || '').trim();
  const addr = v => /@.+\..+|\w\.\w{2,}/.test(String(v || ''));
  const list = [
    { t: 'Product name', ok: products.length > 0 && products.every(p => has(p.name)), need: true },
    { t: 'Type, batch or serial number', ok: products.length > 0 && products.every(p => has(p.type) || has(p.batch) || has(p.serial)), need: true },
    { t: 'Manufacturer name or trademark', ok: has(s.mfr.name) || has(s.mfr.brand), need: true },
    { t: 'Manufacturer postal address', ok: has(s.mfr.address), need: true },
    { t: 'Manufacturer email or website', ok: addr(s.mfr.contact), need: true },
  ];
  const full = o => o.on && (has(o.name) || has(o.brand)) && has(o.address) && addr(o.contact);
  if (s.inEu === 'no') list.push({ t: 'EU importer or responsible person with name, postal address and email or website', ok: full(s.importer) || full(s.rp), need: true });
  list.push({ t: 'At least one label language', ok: s.langs.length > 0, need: true });
  list.push({ t: 'Warnings or safety information (if your product needs any)', ok: s.warns.length > 0 || s.age !== 'none' || has(s.custom) || (s.mode === 'many' && products.some(p => has(p.warnings))), need: false });
  return list;
}

export function mountGpsr(container, { slug, gate }) {
  let s = store.load(slug, BLANK()), ver = 0, cur = 0, page = null;
  const form = h('div', { class: 'bz-form' });
  const stage = h('div', { class: 'bz-stage prB-bench' }), pager = h('div', { class: 'bz-pager', role: 'group', 'aria-label': 'Products' });
  const status = h('p', { class: 'bz-sum', role: 'status' }), warnBox = h('div', { class: 'prB-fixnote', role: 'status' });
  const meter = h('div', {}), sheetMap = h('div', { class: 'prB-sheetrow' }), listing = h('div', {});

  const copiesFor = (p, grid) => {
    const own = parseInt(p.copies, 10); if (s.mode === 'many' && own > 0) return Math.min(own, 1000);
    const all = parseInt(s.copies, 10); if (all > 0) return Math.min(all, 1000);
    return s.mode === 'one' && grid ? grid.cols * grid.rows : 1;
  };
  const startFor = grid => (grid ? Math.min(Math.max(parseInt(s.start, 10) || 1, 1), grid.cols * grid.rows) : 1);

  const update = debounce(() => {
    store.save(slug, s);
    const { list, note } = productsOf(s), size = sizeOf(s), grid = gridOf(size, s.paper);
    cur = Math.min(cur, Math.max(0, Math.min(list.length, 5) - 1));
    // label preview
    const p = list[cur] || { name: '' };
    const started = !!(p.name || s.mfr.name);
    let drawn = null;
    if (started) {
      drawn = drawLabel(s, p);
      const pv = previewOf(drawn.canvas, 700); pv.setAttribute('aria-label', `Reduced preview of the label for ${p.name || 'your product'}, ${size.w} by ${size.h} millimeters`);
      stage.replaceChildren(h('div', { class: 'prB-dim w' }, `${+size.w.toFixed(1)} mm`), h('div', { class: 'prB-labelrow' }, h('div', { class: 'prB-label' }, pv), h('div', { class: 'prB-dim h' }, `${+size.h.toFixed(1)} mm`)));
    } else stage.replaceChildren(h('div', { class: 'bz-holder' }, icon('file'), h('p', {}, 'Your label appears here as you type. Load sample data to see a finished one.')));
    pager.replaceChildren(...(list.length > 1 ? [...list.slice(0, 5).map((x, i) => h('button', { class: 'bz-chip', type: 'button', 'aria-pressed': String(i === cur), onclick: () => { cur = i; update(); } }, (x.name || `Line ${i + 2}`).slice(0, 26))), list.length > 5 ? h('span', { class: 'prB-more' }, `and ${list.length - 5} more`) : null].filter(Boolean) : []));
    // sheet map and counts
    const total = list.reduce((a, x) => a + copiesFor(x, grid), 0);
    sheetMap.replaceChildren();
    if (grid) {
      const P = PAPER[grid.paper], per = grid.cols * grid.rows, start = startFor(grid);
      const sheets = Math.max(1, Math.ceil((start - 1 + total) / per));
      const map = h('div', { class: 'prB-sheet', style: `aspect-ratio:${P.w}/${P.h}`, 'aria-hidden': 'true' }, Array.from({ length: per }, (_, i) => h('i', { class: i >= start - 1 && i < start - 1 + total ? 'on' : '', style: `left:${(grid.left + (i % grid.cols) * (size.w + grid.gx)) / P.w * 100}%;top:${(grid.top + Math.floor(i / grid.cols) * (size.h + grid.gy)) / P.h * 100}%;width:${size.w / P.w * 100}%;height:${size.h / P.h * 100}%` })));
      sheetMap.append(map, h('p', {}, h('b', {}, `${total} ${total === 1 ? 'label' : 'labels'} on ${sheets} ${P.t} ${sheets === 1 ? 'sheet' : 'sheets'}`), h('span', {}, `${per} per sheet. Print at 100% (actual size), with "fit to page" off.`)));
    } else sheetMap.append(h('p', {}, h('b', {}, `${total} ${total === 1 ? 'label' : 'labels'}, one per page`), h('span', {}, `This size does not fit on ${PAPER[s.paper].t}, so no sheet file is made.`)));
    // messages
    const msgs = [];
    if (note) msgs.push(note);
    if (drawn && !drawn.fits) msgs.push('The text does not fit on this label. Choose a bigger size, fewer languages or fewer warnings.');
    else if (drawn && drawn.pt < 6) msgs.push(`The text prints at ${drawn.pt.toFixed(1)} pt, which is hard to read. A bigger label is better.`);
    if (started && sizeOf(s).w < 60 && urlOf(p.url || s.url)) msgs.push('Test that the QR code scans from a printed label of this size.');
    warnBox.replaceChildren(...(msgs.length ? [h('div', { class: 'alert warn' }, icon('alert'), h('div', {}, msgs.map(m => h('p', {}, m))))] : []));
    // completeness
    const items = checklist(s, list), need = items.filter(i => i.need), done = need.filter(i => i.ok).length;
    const wasOpen = meter.querySelector('details')?.open;
    meter.replaceChildren(h('details', { class: 'prB-complete' + (done === need.length ? ' done' : ''), open: wasOpen ?? (started && done < need.length) },
      h('summary', {}, h('span', {}, done === need.length ? `All ${need.length} required details filled in` : `${done} of ${need.length} required details filled in`), h('progress', { max: need.length, value: done, 'aria-label': 'Required details filled in' })),
      h('ul', {}, items.map(i => h('li', { class: i.ok ? 'ok' : i.need ? 'miss' : 'opt' }, icon(i.ok ? 'check' : i.need ? 'x' : 'info', 'sm'), h('span', {}, i.t, h('span', { class: 'sr' }, i.ok ? ', done' : i.need ? ', missing' : ', optional')))))));
    // partial listing text
    listing.replaceChildren();
    if (started) {
      const all = listingText(s, p, langName).split('\r\n').filter(Boolean);
      listing.append(h('div', { class: 'prB-listing' }, h('h3', {}, 'Listing text, first lines'), h('p', {}, all.slice(0, 5).join('\n')), h('p', { class: 'help' }, `The export holds all ${all.length} lines. Add a product picture to the listing too.`)));
    }
    status.textContent = '';
  }, 160);
  const langName = l => LANGS.find(x => x[0] === l)[1];
  const change = () => { ver++; const m = container.querySelector('.bz-exportbox .err-t'); if (m) m.textContent = ''; update(); };

  // ---- form
  const text = (obj, key, label, o = {}) => (o.area ? textarea : field)({ label, value: obj[key], rows: o.rows || 2, maxlength: o.max || 200, placeholder: o.ph, help: o.help, type: o.type, onInput: v => { obj[key] = v; change(); } }).el;
  const chips = (label, choices, list, onChange) => h('div', { class: 'prB-chips', role: 'group', 'aria-label': label }, choices.map(([v, t, extra]) => {
    const b = h('button', { class: 'bz-chip', type: 'button', 'aria-pressed': String(list.includes(v)), onclick: () => {
      const i = list.indexOf(v); if (i < 0) list.push(v); else list.splice(i, 1); b.setAttribute('aria-pressed', String(list.includes(v))); onChange && onChange(); change(); } }, extra, t);
    return b;
  }));
  const partyFields = o => [text(o, 'name', 'Company or person name'), text(o, 'brand', 'Trade name or trademark (optional)'), text(o, 'address', 'Postal address', { area: true, max: 300 }), text(o, 'contact', 'Email or website', { ph: 'name@company.com or www.company.com' })];
  const operator = (o, label, help) => {
    const body = h('div', { class: 'prB-sub' }, ...partyFields(o));
    body.hidden = !o.on;
    return [check({ label, value: o.on, help, onInput: v => { o.on = v; body.hidden = !v; change(); } }).el, body];
  };

  function productPanel() {
    const one = h('div', { class: 'prB-sub' }, text(s.one, 'name', 'Product name', { ph: 'What the buyer calls it' }), h('div', { class: 'bz-3' }, text(s.one, 'type', 'Type or model'), text(s.one, 'batch', 'Batch or lot'), text(s.one, 'serial', 'Serial number')));
    const info = h('p', { class: 'help' }, s.csv ? `Loaded: ${s.csvName || 'your file'}, ${productsOf({ ...s, mode: 'many' }).list.length} products.` : '');
    const table = h('div', { class: 'prB-tablewrap' });
    const showRows = () => {
      const { list } = productsOf({ ...s, mode: 'many' });
      table.replaceChildren(...(list.length ? [h('table', { class: 'prB-table' }, h('thead', {}, h('tr', {}, ['Product', 'Type', 'Batch', 'Copies'].map(t => h('th', { scope: 'col' }, t)))), h('tbody', {}, list.slice(0, 5).map(p => h('tr', {}, [p.name, p.type, p.batch, p.copies || '1'].map(v => h('td', {}, v))))))] : []), list.length > 5 ? h('p', { class: 'help' }, `First 5 of ${list.length} products shown.`) : '');
    };
    const load = async files => {
      try {
        const f = files[0];
        if (!/\.(csv|tsv|txt)$/i.test(f.name)) throw userError('Choose a .csv file. In a spreadsheet, use Save as and pick CSV.');
        const body = await readText(f, 1);
        if (/\u0000/.test(body)) throw userError('That file is not plain text. Save it as CSV (UTF-8) and add it again.');
        s.csv = body; s.csvName = f.name; cur = 0;
        const r = productsOf({ ...s, mode: 'many' });
        info.textContent = r.list.length ? `Loaded: ${f.name}, ${r.list.length} products.` : r.note;
        announce(info.textContent); showRows(); change();
      } catch (e) { info.textContent = e.user ? e.message : 'The file could not be read. Save it as CSV (UTF-8) and try again.'; announce(info.textContent); }
    };
    const many = h('div', { class: 'prB-sub' },
      fileDrop({ title: 'Drop a product CSV', hint: 'One product per line: product_name, type, batch, serial, warnings, copies, safety_url.', accept: '.csv,.tsv,.txt,text/csv', onFiles: load, button: 'Choose CSV' }),
      info, table,
      h('button', { class: 'btn btn-quiet btn-sm', type: 'button', onclick: () => saveBlob(csvBlob(SAMPLE_CSV.slice(0, 2)), 'gpsr-products-template.csv') }, icon('download', 'sm'), 'CSV template'));
    one.hidden = s.mode !== 'one'; many.hidden = s.mode !== 'many'; showRows();
    const mode = seg({ label: 'How many products', value: s.mode, choices: [{ v: 'one', t: 'One product' }, { v: 'many', t: 'Many from CSV' }], onInput: v => { s.mode = v; one.hidden = v !== 'one'; many.hidden = v !== 'many'; cur = 0; change(); } });
    return panel('Product', mode.el, one, many);
  }

  function buildForm() {
    const eu = h('div', { class: 'prB-sub' });
    const euHelp = h('p', { class: 'help' });
    const setHelp = () => { euHelp.textContent = s.inEu === 'no' ? 'With a manufacturer outside the EU, an EU-based importer or responsible person is expected on the product information. Fill in at least one.' : 'Add an importer or responsible person only if there is one.'; };
    eu.append(euHelp, ...operator(s.importer, 'Add an EU importer'), ...operator(s.rp, 'Add an EU responsible person', 'For example an authorized representative or fulfillment service that accepted the role.'));
    setHelp();

    const groups = [...new Set(WARNINGS.map(w => w.group))];
    const warnList = h('div', { class: 'prB-warns' }, groups.map(gr => h('fieldset', {}, h('legend', {}, gr), WARNINGS.filter(w => w.group === gr).map(w => {
      const c = check({ label: w.text.en, value: s.warns.includes(w.id), onInput: v => { s.warns = v ? [...s.warns, w.id] : s.warns.filter(x => x !== w.id); change(); } });
      return c.el;
    }))));

    const ceChip = () => chips('Pictograms', PICTOS.filter(p => !p.mark || s.ceOk).map(p => {
      const c = document.createElement('canvas'); c.width = c.height = 52; c.setAttribute('aria-hidden', 'true'); drawPicto(c.getContext('2d'), p.id, 2, 2, 48);
      return [p.id, p.t, c];
    }), s.pictos);
    let pics = ceChip();
    const ce = check({ label: 'I am entitled to put the CE mark on this product', value: s.ceOk, help: 'CE is only for products covered by EU rules that require it, after the conformity steps are done. Using it otherwise is not allowed. Not sure? Leave it off.', onInput: v => {
      s.ceOk = v; if (v) { if (!s.pictos.includes('ce')) s.pictos.push('ce'); } else s.pictos = s.pictos.filter(x => x !== 'ce');
      const next = ceChip(); pics.replaceWith(next); pics = next; change(); } });

    const custom = h('div', { class: 'bz-2' }, text(s, 'cw', 'Width in mm (25 to 200)', { type: 'number' }), text(s, 'ch', 'Height in mm (25 to 200)', { type: 'number' }));
    const paper = seg({ label: 'Sheet paper', value: s.paper, choices: Object.entries(PAPER).map(([v, p]) => ({ v, t: p.t })), onInput: v => { s.paper = v; change(); } });
    const guides = check({ label: 'Print thin cutting lines on the sheet', value: s.guides, onInput: v => { s.guides = v; change(); } });
    const toggleSize = () => { custom.hidden = s.size !== 'custom'; const t = !!sizeOf(s).sheet; paper.el.hidden = t; guides.el.hidden = t; };
    const size = select({ label: 'Label size', value: s.size, choices: SIZES.map(x => ({ v: x.id, t: x.t })), onInput: v => { s.size = v; toggleSize(); change(); } });
    toggleSize();

    form.replaceChildren(
      h('div', { class: 'prB-row' }, h('button', { class: 'btn btn-quiet btn-sm', type: 'button', onclick: () => { const mode = s.mode; s = sample(); s.mode = mode; cur = 0; buildForm(); change(); announce('Sample data loaded.'); } }, icon('file', 'sm'), 'Load sample data'),
        h('button', { class: 'btn btn-text', type: 'button', onclick: () => { s = BLANK(); cur = 0; buildForm(); change(); announce('Form cleared.'); } }, 'Start again')),
      productPanel(),
      panel('Manufacturer', ...partyFields(s.mfr), seg({ label: 'Where is the manufacturer based?', value: s.inEu, choices: [{ v: 'yes', t: 'In the EU' }, { v: 'no', t: 'Outside the EU' }], onInput: v => { s.inEu = v; setHelp(); change(); } }).el),
      panel('EU contact', eu),
      panel('Warnings and safety information',
        h('div', {}, h('p', { class: 'prB-lbl' }, 'Label languages'), chips('Label languages', LANGS.map(([v, t]) => [v, t]), s.langs), h('p', { class: 'help' }, `Use the language buyers in each country of sale understand easily. ${COUNTRY_HINT}`)),
        select({ label: 'Age warning', value: s.age, choices: AGES.map(a => ({ v: a.id, t: a.t })), onInput: v => { s.age = v; change(); } }).el,
        h('details', { class: 'prB-pickwarn', open: true }, h('summary', {}, 'Standard phrases (tick what applies)'), warnList),
        text(s, 'custom', 'Your own warnings, one per line (optional)', { area: true, rows: 3, max: 600, help: 'Printed exactly as typed, so write them in each language you need.' })),
      panel('Pictograms and QR code', pics, ce.el,
        text(s, 'url', 'Link to online safety information (optional)', { ph: 'www.company.com/safety', help: 'Adds a QR code. The label still needs the details in print.' })),
      panel('Label and printing', size.el, custom, paper.el,
        h('div', { class: 'bz-2' }, text(s, 'copies', 'Copies of each label', { type: 'number', ph: 'Full sheet' }), text(s, 'start', 'Start at sheet position', { type: 'number' })),
        guides.el));
  }

  const exp = exporter(gate, { label: 'Export label set', sig: () => String(ver) + JSON.stringify(s),
    build: async () => {
      const { list, note } = productsOf(s);
      if (!list.length) throw userError(note || 'Add a product first.');
      const missing = checklist(s, list).filter(i => i.need && !i.ok);
      if (missing.length) throw userError('Fill in first: ' + missing.map(i => i.t).join('; ') + '.');
      const size = sizeOf(s), grid = gridOf(size, s.paper);
      const count = list.reduce((a, p) => a + copiesFor(p, grid), 0);
      if (count > MAX_LABELS) throw userError(`That is ${count} labels. Lower the copies so the total is ${MAX_LABELS} or less.`);
      const labels = [], files = [], texts = [], used = new Set();
      for (let i = 0; i < list.length; i++) {
        status.textContent = `Drawing label ${i + 1} of ${list.length}…`;
        await new Promise(r => setTimeout(r, 0));
        const p = list[i], d = drawLabel(s, p);
        if (!d.fits) throw userError(`The text for "${p.name}" does not fit a ${size.w} × ${size.h} mm label. Choose a bigger size, fewer languages or fewer warnings.`);
        labels.push({ canvas: d.canvas, copies: copiesFor(p, grid) });
        let name = fileSafe(p.name) || `product-${i + 1}`;
        for (let n = 2; used.has(name.toLowerCase()); n++) name = `${fileSafe(p.name) || 'product'}-${n}`;
        used.add(name.toLowerCase());
        files.push({ name: `label-${name}-${Math.round(size.w)}x${Math.round(size.h)}mm.png`, blob: await toBlob(d.canvas) });
        texts.push((list.length > 1 ? `======== ${p.name} ========\r\n` : '') + listingText(s, p, langName));
      }
      status.textContent = 'Building the print files…';
      if (grid) files.unshift({ name: `labels-sheet-${grid.paper}.pdf`, blob: await sheetPdf(labels, size, grid, { start: startFor(grid), guides: s.guides && !size.sheet }) });
      files.unshift({ name: 'labels-one-per-page.pdf', blob: await singlePdf(labels, size) });
      files.push({ name: 'listing-text.txt', blob: new Blob(['\ufeff' + texts.join('\r\n')], { type: 'text/plain;charset=utf-8' }) });
      const blob = await zipBlob(files);
      status.textContent = 'Label set ready.';
      return { files: [{ name: `gpsr-labels-${fileSafe(list.length === 1 ? list[0].name : 'set') || 'set'}.zip`, blob }] };
    } });

  buildForm();
  container.replaceChildren(h('div', { class: 'bz-grid prB-gpsr' }, form,
    h('div', { class: 'bz-side' }, h('section', { class: 'card panel bz-preview', 'aria-label': 'Label preview' }, h('h2', {}, 'Your label'), stage, pager, warnBox, meter, sheetMap, listing,
      h('p', { class: 'prB-legal' }, 'This makes labels. It does not tell you whether your product meets the rules. Check what applies to your product in Regulation (EU) 2023/988 and any product-specific law before you sell.'),
      status, exp))));
  update();
}
