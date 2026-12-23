// Address label maker: mail merge or repeated labels on common sheets, rolls and custom layouts, exported as a vector PDF.
import { h, icon, announce, panel, field, textarea, select, seg, check, range, debounce, store, previewOf, exporter, userError, fileSafe, fileDrop, readImage, canvasOf } from './lib.js';
import { saveBlob } from '../../core.js';
import { PAPERS, SHEETS, ROLLS, layoutOf, cellOf, sheetText, sizeText, mm } from './address-label-maker-sheets.js';
import { FIELDS, tableOf, autoMap, recordsOf, readListFile } from './address-label-maker-data.js';
import { FONTS, facesFor, linesOf, codeOf, layoutLabel, paintLabel, labelsPdf, testPdf } from './address-label-maker-draw.js';

const MAX = 6000;
const STYLES = [['address', 'Address'], ['return', 'Return address'], ['product', 'Product'], ['price', 'Price'], ['custom', 'Your own text']];
const D = o => ({ font: 'figtree', scale: 100, align: 'left', valign: 'middle', bold: true, upper: false, border: 'none', color: '#1b2342', accent: '#1b2342', pad: 3, logoPos: 'left', logoSize: 50, code: 'none', codePos: 'right', codeSize: 70, codeText: '', city: 'us', currency: '$', lead: '', text: '', ...o });
const DESIGNS = () => ({ address: D(), return: D({ align: 'center', font: 'lora' }), product: D({ code: 'none', logoPos: 'top' }), price: D({ align: 'center', accent: '#9c1c2e', logoPos: 'top', logoSize: 40 }), custom: D({ align: 'center', text: '' }) });
const LOOKS = [
  ['Clean', { font: 'figtree', border: 'none', align: 'left', bold: true, upper: false, color: '#1b2342', accent: '#1b2342' }], ['Classic', { font: 'baskerville', border: 'double', align: 'center', bold: true, upper: false, color: '#1f1f24', accent: '#1f1f24' }],
  ['Script', { font: 'allura', border: 'none', align: 'center', bold: false, upper: false, color: '#1b2342', accent: '#1b2342' }], ['Frame', { font: 'garamond', border: 'round', align: 'center', bold: true, upper: false, color: '#143d36', accent: '#1f6b5e' }], ['Postal capitals', { font: 'worksans', border: 'none', align: 'left', bold: false, upper: true, color: '#000000', accent: '#000000' }],
];
const BLANK = () => ({
  style: 'address', data: 'list', text: '', listName: '', hasHead: 'auto', maps: {}, qty: '1', zeros: true, dedupe: false,
  one: { address: {}, return: {}, product: {}, price: {}, custom: {} }, count: '', numStart: '1',
  paper: 'letter', sheet: '5160', roll: 'r2.25x1.25', rollW: '2', rollH: '1', rollUnit: 'in', start: '1', nx: '0', ny: '0', outlines: false,
  custom: { page: 'letter', unit: 'in', pw: '8.5', ph: '11', cols: '3', rows: '10', w: '2.625', h: '1', left: '0.1875', top: '0.5', gx: '0.125', gy: '0' }, d: DESIGNS(), logo: '',
});
const tsv = rows => rows.map(r => r.join('\t')).join('\n');
const SAMPLE = {
  address: tsv([['Name', 'Company', 'Address', 'Address 2', 'City', 'State', 'ZIP', 'Country'], ['Amelia Foster', '', '214 Harbor Street', 'Apt 5B', 'Boston', 'MA', '2108', ''], ['Renée Dubois', 'Atelier Lumière', '88 Orchard Lane', '', 'Portland', 'OR', '97205', ''], ['Marcus Whitfield', 'Whitfield & Sons Restoration', '1590 Old Mill Road', 'Building C', 'Asheville', 'NC', '28801', ''], ['Søren Ødegaard', '', '402 Lakeview Terrace', '', 'Duluth', 'MN', '55802', ''], ['Bartholomew Featherstone-Hughes III', 'The Northern Rivers Conservation Trust', '20715 Upper Meadowbrook Crossing', 'Suite 1450', 'Rancho Santa Margarita', 'CA', '92688', ''], ['Priya Raman', '', '6 Juniper Court', '', 'Santa Fe', 'NM', '87501', ''], ['Łukasz Wójcik', 'Wójcik Glassworks', '933 Station Avenue', '', 'Chicago', 'IL', '60614', ''], ['Hannah Cole', '', '71 Maple Ridge', '', 'Burlington', 'VT', '5401', '']]),
  product: tsv([['Product', 'Details', 'Extra', 'Price', 'SKU', 'Quantity'], ['Cedar & Sage Candle', 'Soy wax, 220 g', 'Burn time 45 hours', '24.00', 'CAN-0220-CS', '10'], ['Linen Table Runner', '40 × 180 cm, oat', 'Machine wash cold', '38.00', 'RUN-0180-OA', '6'], ['Stoneware Mug', '350 ml, slate blue', 'Dishwasher safe', '19.50', 'MUG-0350-SB', '8'], ['Rosewood Hand Cream', '75 ml', 'Lot 2612A', '14.00', 'CRM-0075-RW', '6']]),
  price: tsv([['Product', 'Price', 'Old price', 'Details', 'SKU'], ['Stoneware Mug', '19.50', '26.00', '350 ml', 'MUG-0350'], ['Linen Napkins', '28.00', '', 'Set of 4', 'NAP-0004'], ['Brass Candle Snuffer', '16.00', '22.00', 'Solid brass', 'SNF-0001'], ['Oak Serving Board', '45.00', '', '40 × 20 cm', 'BRD-0040']]),
  custom: tsv([['Item', 'Room', 'Box'], ['Dinner plates', 'Kitchen', '1 of 3'], ['Winter coats', 'Hall closet', '1 of 2'], ['Photo albums', 'Study', '2 of 2']]),
};
SAMPLE.return = SAMPLE.address;
const ONE = { address: { name: 'Amelia Foster', line1: '214 Harbor Street, Apt 5B', city: 'Boston', state: 'MA', zip: '02108' }, return: { name: 'The Bennett Family', line1: '47 Larkspur Way', city: 'Savannah', state: 'GA', zip: '31401' }, product: { title: 'Cedar & Sage Candle', details: 'Soy wax, 220 g', extra: 'Burn time 45 hours', price: '24.00', code: 'CAN-0220-CS' }, price: { title: 'Stoneware Mug', price: '19.50', was: '26.00', details: '350 ml', code: 'MUG-0350' }, custom: {} };

export function mountLabelsSheet(container, { slug, gate }) {
  const merge = o => { const b = BLANK(); return { ...b, ...o, custom: { ...b.custom, ...o.custom }, one: { ...b.one, ...o.one }, d: Object.fromEntries(Object.entries(b.d).map(([k, v]) => [k, { ...v, ...(o.d || {})[k] }])) }; };
  let s = merge(store.load(slug, BLANK())), logo = null, cur = 0, run = 0, state = { L: null, items: [], error: '' }, formMsg = '', tableEl = null;
  const form = h('div', { class: 'bz-form' }), one = h('div', { class: 'prI-bench' }), nav = h('div', { class: 'prI-nav' }), sheet = h('div', { class: 'prI-page' }), sheetCap = h('p', { class: 'prI-cap' }), status = h('p', { class: 'bz-sum', role: 'status' }), warn = h('div', { class: 'prI-warn', role: 'status' }), mini = h('div', { class: 'prI-mini', 'aria-hidden': 'true' });
  const d = () => s.d[s.style];

  // ---- the label list in printing order
  function records() {
    if (s.data === 'same') { const rec = { ...s.one[s.style], cells: {} }, n = parseInt(s.count, 10); return { list: [{ rec, qty: n > 0 ? Math.min(MAX, n) : null, row: 1 }], blank: 0, dup: 0, table: null }; }
    const table = tableOf(s.text, s.hasHead), key = table.head.join('|'); if (!s.maps[s.style] || s.maps[s.style + ':h'] !== key) { s.maps[s.style] = autoMap(s.style, table.head); s.maps[s.style + ':h'] = key; } // new columns: match them again
    return { ...recordsOf(s, table), table };
  }
  const startOf = L => (L.roll ? 0 : Math.min(L.per, Math.max(1, parseInt(s.start, 10) || 1)) - 1);
  const nudge = () => { const v = x => Math.min(15, Math.max(-15, parseFloat(String(x).replace(',', '.')) || 0)); return { dx: mm(v(s.nx)), dy: mm(v(s.ny)) }; };
  function expand(R, L) { // -> [{ rec, n, key, row }]
    const out = [], start = startOf(L), numbered = /\{#+\}/.test(d().text + d().codeText); let n = Math.max(0, parseInt(s.numStart, 10) || 0), total = 0;
    R.list.forEach((x, i) => { const q = x.qty === null ? L.per - start : x.qty; total += q; for (let c = 0; c < q && out.length < MAX; c++, n++) out.push({ rec: x.rec, n, key: numbered ? `${i}#${n}` : String(i), i, row: x.row }); });
    return { items: out, total };
  }
  const hasContent = rec => linesOf(d(), s.style, rec, 1).length || codeOf(d(), s.style, rec, 1);

  async function show() {
    store.save(slug, s); const my = ++run, R = records(), L = layoutOf(s), msgs = [];
    if (tableEl) drawTable(R);
    const list = R.list.filter(x => hasContent(x.rec)); cur = Math.min(cur, Math.max(0, list.length - 1));
    const texts = []; for (const x of list) { for (const l of linesOf(d(), s.style, x.rec, 1234567890)) texts.push(l.text); texts.push(codeOf(d(), s.style, x.rec, 1234567890)); }
    let faces; try { faces = await facesFor(d(), ['0123456789', ...texts]); } catch (e) { if (my === run) { state = { L, items: [], error: 'The label fonts did not load. Check your connection and reload the page.' }; warnings([state.error]); } return; }
    if (my !== run) return;
    const env = { faces, logo }, X = L.ok ? expand({ list }, L) : { items: [], total: 0 }; state = { L, items: X.items, total: X.total, env, error: L.ok ? '' : L.error, list };
    if (!L.ok) msgs.push(L.error);
    // one label, enlarged
    const ok = L.ok && list.length;
    if (ok) {
      const x = list[cur], lay = layoutLabel(env, d(), s.style, x.rec, L.w, L.h, Math.max(0, parseInt(s.numStart, 10) || 0)), k = Math.min(640 / L.w, 440 / L.h), c = canvasOf(L.w * k, L.h * k), g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); paintLabel(g, env, lay, 0, 0, k);
      const pv = previewOf(c, 640); pv.style.borderRadius = `${Math.min(14, L.r * 1.2)}px`; pv.setAttribute('aria-label', 'Label preview: ' + (linesOf(d(), s.style, x.rec, 1).map(l => l.text).join(', ') || 'code only'));
      one.replaceChildren(pv, h('p', {}, `${sizeText(L.w, L.h, L.unit)}${lay.used ? `, smallest text ${lay.used.min.toFixed(1)} pt` : ''}`));
      mini.replaceChildren(previewOf(c, 420)); mini.hidden = false; lay.notes.forEach(m => msgs.push(m));
    } else mini.hidden = true, one.replaceChildren(h('div', { class: 'bz-holder' }, icon('file'), h('p', {}, L.ok ? (s.data === 'list' ? 'Add your list and the first label appears here.' : 'Fill in the label and it appears here.') : 'Fix the sheet sizes to see your labels.')));
    const b = (t, ic, on, dis) => h('button', { class: 'iconbtn', type: 'button', 'aria-label': t, disabled: dis, onclick: on }, icon(ic, 'sm'));
    nav.replaceChildren(...(ok && list.length > 1 ? [b('Previous label', 'left', () => { cur--; show(); }, cur === 0), h('span', {}, `Label ${cur + 1} of ${list.length}`), b('Next label', 'right', () => { cur++; show(); }, cur === list.length - 1)] : []));
    // first sheet
    sheet.replaceChildren(); sheetCap.textContent = '';
    if (L.ok && !L.roll) {
      const start = startOf(L), k = 700 / Math.max(L.pw, L.ph), c = canvasOf(L.pw * k, L.ph * k), g = c.getContext('2d'), n = nudge(); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
      for (let i = 0; i < L.per; i++) {
        const q = cellOf(L, i), it = X.items[i - start]; g.beginPath(); g.roundRect((q.x) * k, (q.y) * k, L.w * k, L.h * k, L.r * k); g.fillStyle = i < start ? '#E6E9F3' : '#fff'; g.fill(); g.strokeStyle = '#B9C2DE'; g.lineWidth = 1; g.stroke();
        if (it && i >= start) paintLabel(g, env, layoutLabel(env, d(), s.style, it.rec, L.w, L.h, it.n), (q.x + n.dx) * k, (q.y + n.dy) * k, k);
      }
      const pv = previewOf(c, 700); pv.setAttribute('aria-label', `First sheet, ${L.cols} labels across and ${L.rows} down, starting at label ${start + 1}`); sheet.append(pv);
      pv.style.pointerEvents = 'auto'; pv.style.cursor = 'pointer'; pv.title = 'Click a label to start printing there';
      pv.addEventListener('click', e => { const r = pv.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * L.pw, y = (e.clientY - r.top) / r.height * L.ph; for (let i = 0; i < L.per; i++) { const q = cellOf(L, i); if (x >= q.x && x <= q.x + L.w && y >= q.y && y <= q.y + L.h) { s.start = String(i + 1); if (startIn) startIn.set(s.start); announce(`Printing starts at label ${i + 1}.`); touch(); return; } } });
    }
    if (L.ok) {
      const total = X.total, pages = Math.ceil((startOf(L) + X.items.length) / L.per); sheetCap.textContent = total ? `${total.toLocaleString('en-US')} ${total === 1 ? 'label' : 'labels'} on ${pages.toLocaleString('en-US')} ${L.roll ? (pages === 1 ? 'page, one per label' : 'pages, one per label') : pages === 1 ? 'sheet' : 'sheets'}` : '';
      if (!L.roll && total) sheetCap.append(h('span', {}, `Click or tap a label to start printing there.`));
      if (s.data === 'list' && R.table) { const used = (s.style === 'custom' ? d().text : '') + (d().code !== 'none' && s.style !== 'product' && s.style !== 'price' ? d().codeText : ''), un = [...new Set([...used.matchAll(/\{([^{}#]+)\}/g)].map(q => q[1]))].filter(k => !R.table.head.some(x => x.toLowerCase() === k.trim().toLowerCase())); if (R.table.head.length && un.length) msgs.push(`Your list has no column called ${un.map(k => `"${k}"`).join(', ')}. Use one of: ${R.table.head.slice(0, 8).join(', ')}.`); }
      if (total > MAX) msgs.push(`That is ${total.toLocaleString('en-US')} labels. One file holds up to ${MAX.toLocaleString('en-US')}, so split the list or lower the copies.`);
      const small = [], bad = [], sizes = [];
      for (const x of list.slice(0, 1500)) { const lay = layoutLabel(env, d(), s.style, x.rec, L.w, L.h, 1); if (lay.used && lay.used.min < 5) small.push(x.row); if (lay.used) sizes.push(lay.used.size); if (lay.notes.length && x !== list[cur]) bad.push(x.row); }
      const rows = a => a.slice(0, 6).join(', ') + (a.length > 6 ? ` and ${a.length - 6} more` : '');
      if (small.length) msgs.push(s.data === 'same' ? 'The text prints smaller than 5 pt, which is hard to read. Choose a bigger label or shorten the text.' : `Text on ${small.length === 1 ? 'row' : 'rows'} ${rows(small)} prints smaller than 5 pt. Choose a bigger label or shorten it.`);
      if (bad.length) msgs.push(`Check the code on ${bad.length === 1 ? 'row' : 'rows'} ${rows(bad)}.`);
      const big = Math.max(0, ...sizes), shrunk = sizes.filter(v => v < big * 0.9).length; status.textContent = shrunk && list.length > 1 ? `Long text was made smaller on ${shrunk} of ${list.length} labels so it fits.` : '';
    } else status.textContent = '';
    if (faces.missing.size) msgs.push(`This device has no font for ${[...faces.missing].slice(0, 8).join(' ')}. Those characters would print as empty boxes, so export is paused until you change them.`);
    else if (faces.device.size) msgs.push(`The label font has no shapes for ${[...faces.device].slice(0, 6).join(' ')}${faces.device.size > 6 ? ' and others' : ''}. Those lines are printed as sharp pictures using a font from this device.`);
    warnings(msgs);
  }
  const warnings = msgs => warn.replaceChildren(...(msgs.length ? [h('div', { class: 'alert warn' }, icon('alert'), h('div', {}, [...new Set(msgs)].map(m => h('p', {}, m))))] : []));
  const update = debounce(show, 140), touch = () => { const m = container.querySelector('.bz-exportbox .err-t'); if (m) m.textContent = ''; update(); };

  // ---- list panel
  let startIn = null, mapBox = null, mapSig = '', custBox = null;
  function drawTable(R) {
    const T = R.table, n = R.list.length, parts = [];
    if (T && T.rows.length) {
      parts.push(h('p', { class: 'prI-found' }, h('b', {}, `${n.toLocaleString('en-US')} ${n === 1 ? 'row' : 'rows'} ready`), [R.blank ? `${R.blank} empty skipped` : '', R.dup ? `${R.dup} repeated skipped` : ''].filter(Boolean).map(t => h('span', {}, t))));
      parts.push(h('div', { class: 'tbl-wrap', tabindex: '0', role: 'region', 'aria-label': 'First rows of your list' }, h('table', { class: 'dt' }, h('thead', {}, h('tr', {}, T.head.map(x => h('th', { scope: 'col' }, x)))), h('tbody', {}, T.rows.slice(0, 5).map(r => h('tr', {}, r.map(v => h('td', {}, v))))))));
      if (T.rows.length > 5) parts.push(h('p', { class: 'help' }, `First 5 of ${T.rows.length.toLocaleString('en-US')} rows shown.`));
    } else if (s.text.trim()) parts.push(h('p', { class: 'help' }, 'Only one line was found. Add rows below the column names, or set "First row" to "Is a label".'));
    if (formMsg) parts.unshift(h('p', { class: 'err-t', role: 'alert' }, formMsg)); tableEl.replaceChildren(...parts);
    const sig = T ? s.style + '|' + T.head.join('|') : ''; if (sig !== mapSig) { mapSig = sig; drawMap(T); }
  }
  function drawMap(T) {
    mapBox.replaceChildren(); if (!T || !T.head.length) return;
    const m = s.maps[s.style];
    const cols = [{ v: '', t: 'Not used' }, ...T.head.map((x, i) => ({ v: String(i), t: x }))], sel = (k, label, extra = []) => select({ label, value: m[k] ?? '', choices: [cols[0], ...extra, ...cols.slice(1)], onInput: v => { m[k] = v; touch(); } }).el;
    if (s.style === 'custom') mapBox.append(h('p', { class: 'help' }, 'Insert columns into your text in the Label text box below.'), h('div', { class: 'bz-2' }, sel('qty', 'Copies column')));
    else { const n = FIELDS[s.style].filter(([k]) => m[k]).length, need = s.style === 'address' || s.style === 'return' ? !m.line1 || !(m.name || m.company) : !m.title; mapBox.append(h('details', { class: 'prI-more', open: need }, h('summary', {}, `Match columns (${n} of ${FIELDS[s.style].length} found)`), h('div', { class: 'bz-2' }, FIELDS[s.style].map(([k, t]) => sel(k, t, k === 'name' && T.head.length > 1 && autoMap(s.style, T.head).name === '*fl' ? [{ v: '*fl', t: 'First name + last name' }] : [])), sel('qty', 'Copies column')))); }
    if (custBox) custBox();
  }
  function contentPanel() {
    const body = h('div', { class: 'prI-mode' }), wide = s.style;
    const draw = () => {
      if (s.data === 'list') {
        tableEl = h('div', { class: 'prI-mode' }); mapBox = h('div', {}); mapSig = '\u0000';
        const box = textarea({ label: 'Your list', value: s.text, rows: 6, nowrap: true, spellcheck: false, placeholder: s.style === 'custom' ? 'Paste rows from your spreadsheet, column names first' : 'Name\tAddress\tCity\tState\tZIP', help: 'Paste rows straight from Excel or Google Sheets. You can edit them here.', onInput: v => { s.text = v; s.listName = ''; formMsg = ''; touch(); } });
        const load = async f => { try { const t = await readListFile(f[0]); s.text = t; s.listName = f[0].name; formMsg = ''; box.set(t); cur = 0; announce('List loaded.'); } catch (e) { formMsg = e.user ? e.message : 'That file could not be read. Save it as CSV and add it again.'; } touch(); };
        body.replaceChildren(fileDrop({ title: 'Add your list', hint: 'A .csv or .xlsx file, one label per row. It stays on your device.', accept: '.csv,.tsv,.txt,.xlsx,text/csv', onFiles: load, button: 'Choose file' }), box.el, tableEl, mapBox,
          h('div', { class: 'bz-2' }, select({ label: 'First row', value: s.hasHead, choices: [{ v: 'auto', t: 'Automatic' }, { v: 'yes', t: 'Holds column names' }, { v: 'no', t: 'Is a label' }], onInput: v => { s.hasHead = v; touch(); } }).el, field({ label: 'Copies of each label', type: 'number', min: 1, max: 500, value: s.qty, inputmode: 'numeric', help: 'Used when a row has no copies value.', onInput: v => { s.qty = v; touch(); } }).el),
          h('div', { class: 'bz-checks' }, check({ label: 'Skip repeated rows', value: s.dedupe, onInput: v => { s.dedupe = v; touch(); } }).el, s.style === 'address' || s.style === 'return' ? check({ label: 'Restore lost zeros in US ZIP codes', value: s.zeros, onInput: v => { s.zeros = v; touch(); } }).el : ''));
      } else {
        tableEl = mapBox = null; const o = s.one[s.style];
        body.replaceChildren(...(FIELDS[s.style].length ? [h('div', { class: 'bz-2' }, FIELDS[s.style].map(([k, t]) => field({ label: t, value: o[k] || '', maxlength: 160, onInput: v => { o[k] = v; touch(); } }).el))] : [h('p', { class: 'help' }, 'Type the text in the Label text box below. It repeats on every label.')]),
          field({ label: 'How many labels', type: 'number', min: 1, max: MAX, value: s.count, inputmode: 'numeric', placeholder: 'Fill the sheet', onInput: v => { s.count = v; touch(); } }).el);
      }
    };
    const src = seg({ label: 'Where the labels come from', value: s.data, choices: [{ v: 'list', t: 'A list, one label per row' }, { v: 'same', t: 'The same label repeated' }], onInput: v => { s.data = v; cur = 0; draw(); if (custBox) custBox(); touch(); } });
    draw(); return panel(wide === 'custom' ? 'Your labels' : 'Your details', src.el, body);
  }

  // ---- sheet panel
  function sheetPanel() {
    const body = h('div', { class: 'prI-mode' });
    const num = (o, k, label, extra = {}) => field({ label, value: o[k], inputmode: 'decimal', type: 'number', step: 'any', onInput: v => { o[k] = v; touch(); }, ...extra }).el;
    const draw = () => {
      startIn = field({ label: 'Start at label', type: 'number', min: 1, value: s.start, inputmode: 'numeric', help: 'Skip labels already used on the first sheet.', onInput: v => { s.start = v; touch(); } });
      const place = [startIn.el];
      if (s.paper === 'roll') {
        const own = h('div', { class: 'bz-3' }, num(s, 'rollW', 'Width'), num(s, 'rollH', 'Height'), select({ label: 'Unit', value: s.rollUnit, choices: [{ v: 'in', t: 'Inches' }, { v: 'mm', t: 'Millimeters' }], onInput: v => { s.rollUnit = v; touch(); } }).el); own.hidden = s.roll !== 'own';
        body.replaceChildren(select({ label: 'Label size', value: s.roll, choices: [...ROLLS.map(r => ({ v: r.id, t: r.t })), { v: 'own', t: 'My own size' }], help: 'Each label is its own page. Pick the same size in your label printer settings.', onInput: v => { s.roll = v; own.hidden = v !== 'own'; touch(); } }).el, own);
      } else if (s.paper === 'custom') {
        const c = s.custom, size = h('div', { class: 'bz-2' }, num(c, 'pw', 'Page width'), num(c, 'ph', 'Page height')); size.hidden = c.page !== 'own';
        body.replaceChildren(h('div', { class: 'bz-2' }, select({ label: 'Page', value: c.page, choices: [{ v: 'letter', t: 'US Letter' }, { v: 'a4', t: 'A4' }, { v: 'own', t: 'My own page size' }], onInput: v => { c.page = v; size.hidden = v !== 'own'; touch(); } }).el, select({ label: 'Unit', value: c.unit, choices: [{ v: 'in', t: 'Inches' }, { v: 'mm', t: 'Millimeters' }], onInput: v => { if (v === c.unit) return; const k = v === 'mm' ? 25.4 : 1 / 25.4; for (const q of ['pw', 'ph', 'w', 'h', 'left', 'top', 'gx', 'gy']) if (c[q] !== '' && Number.isFinite(Number(c[q]))) c[q] = String(+(Number(c[q]) * k).toFixed(v === 'mm' ? 2 : 4)); c.unit = v; draw(); touch(); } }).el), size,
          h('div', { class: 'bz-2' }, num(c, 'cols', 'Labels across', { step: 1 }), num(c, 'rows', 'Labels down', { step: 1 }), num(c, 'w', 'Label width'), num(c, 'h', 'Label height'), num(c, 'left', 'Left margin'), num(c, 'top', 'Top margin'), num(c, 'gx', 'Gap between columns'), num(c, 'gy', 'Gap between rows')), ...place);
      } else {
        const list = SHEETS.filter(x => x.paper === s.paper); if (!list.some(x => x.id === s.sheet)) s.sheet = list[0].id;
        const works = h('p', { class: 'prI-works' }), say = () => { const q = list.find(x => x.id === s.sheet); works.replaceChildren(q.code ? h('span', {}, `Works with sheets that use the ${q.code} layout. `, h('b', {}, 'Not affiliated with Avery.')) : 'Check the sizes on your label pack, then print the test page on plain paper.'); };
        say(); body.replaceChildren(select({ label: 'Label sheet', value: s.sheet, choices: list.map(x => ({ v: x.id, t: sheetText(x) })), onInput: v => { s.sheet = v; s.start = '1'; startIn.set('1'); say(); touch(); } }).el, works, ...place);
      }
    };
    const paper = seg({ label: 'Paper', value: s.paper, choices: [{ v: 'letter', t: 'US Letter' }, { v: 'a4', t: 'A4' }, { v: 'roll', t: 'Label roll' }, { v: 'custom', t: 'Custom sheet' }], onInput: v => { s.paper = v; s.start = '1'; draw(); touch(); } });
    draw(); return panel('Paper and sheet', paper.el, body);
  }

  // ---- design panel
  function designPanel() {
    const q = d(), set = (k, v) => { q[k] = v; touch(); }, sel = (k, label, choices, o = {}) => select({ label, value: q[k], choices: choices.map(([v, t]) => ({ v, t })), onInput: v => { set(k, v); if (o.then) o.then(v); }, help: o.help }).el;
    const color = (k, label) => h('label', { class: 'prI-own' }, h('input', { type: 'color', value: q[k], oninput: e => { q[k] = e.target.value; touch(); } }), h('span', {}, label));
    const kids = [h('div', {}, h('p', { class: 'prI-lbl' }, 'Ready looks'), h('div', { class: 'prI-row', role: 'group', 'aria-label': 'Ready looks' }, LOOKS.map(([t, v]) => h('button', { class: 'bz-chip', type: 'button', onclick: () => { Object.assign(q, v); const f = designPanel(); el.replaceWith(f); announce(`${t} look applied.`); touch(); f.querySelector(`[data-look="${t}"]`)?.focus(); }, 'data-look': t }, t))))];
    custBox = null;
    if (s.style === 'custom') {
      const box = textarea({ label: 'Label text', value: q.text, rows: 4, maxlength: 600, placeholder: 'Type your text. The first line is the title.', help: 'Add {#} for a running number, or {###} for 001, 002, 003.', onInput: v => set('text', v) }), chips = h('div', { class: 'prI-row' }), first = field({ label: 'First running number', type: 'number', min: 0, value: s.numStart, inputmode: 'numeric', onInput: v => { s.numStart = v; touch(); } });
      const ins = t => { const i = box.input, a = i.selectionStart ?? i.value.length, b = i.selectionEnd ?? a; i.value = i.value.slice(0, a) + t + i.value.slice(b); i.focus(); i.selectionStart = i.selectionEnd = a + t.length; set('text', i.value); };
      custBox = () => { const T = s.data === 'list' ? tableOf(s.text, s.hasHead) : { head: [] }; chips.replaceChildren(...[...T.head.slice(0, 12), '#'].map(x => h('button', { class: 'bz-chip', type: 'button', onclick: () => ins(`{${x}}`) }, x === '#' ? 'Insert running number' : `Insert ${x}`))); }; custBox();
      kids.unshift(box.el, chips, first.el);
    }
    kids.push(h('div', { class: 'bz-2' }, sel('font', 'Font', FONTS.map(f => [f.id, f.t])), range({ label: 'Text size', min: 50, max: 180, step: 5, value: q.scale, format: v => v + '%', onInput: v => set('scale', v) }).el, sel('align', 'Align text', [['left', 'Left'], ['center', 'Center'], ['right', 'Right']]), sel('valign', 'Position', [['top', 'Top'], ['middle', 'Middle'], ['bottom', 'Bottom']]),
      sel('border', 'Border', [['none', 'None'], ['line', 'Thin line'], ['round', 'Rounded line'], ['double', 'Double line'], ['bold', 'Bold rounded']]), range({ label: 'Space inside the edge', min: 1, max: 12, step: 0.5, value: q.pad, format: v => v + ' mm', onInput: v => set('pad', v) }).el));
    if (s.style === 'address' || s.style === 'return') kids.push(sel('city', 'City line', [['us', 'City, State ZIP (US, Canada, Australia)'], ['zipfirst', 'Postal code City (most of Europe)'], ['uk', 'City, then postcode on its own line (UK)']]));
    if (s.style === 'return') kids.push(field({ label: 'Line above the name (optional)', value: q.lead, maxlength: 40, placeholder: 'If undelivered, return to', onInput: v => set('lead', v) }).el);
    if (s.style === 'product' || s.style === 'price') kids.push(field({ label: 'Currency sign or code', value: q.currency, maxlength: 4, help: 'Added in front of prices that are plain numbers.', onInput: v => set('currency', v.trim()) }).el);
    kids.push(h('div', { class: 'bz-checks' }, check({ label: 'Bold first line', value: q.bold, onInput: v => set('bold', v) }).el, check({ label: 'All capitals', value: q.upper, onInput: v => set('upper', v) }).el), h('div', { class: 'prI-inks' }, color('color', 'Text color'), color('accent', s.style === 'price' || s.style === 'product' ? 'Price and border color' : 'Border color')));
    const el = panel('Design', ...kids); return el;
  }
  function extrasPanel() {
    const q = d(), set = (k, v) => { q[k] = v; touch(); }, logoBox = h('div', { class: 'prI-mode' }), codeBox = h('div', { class: 'prI-mode' }), msg = h('p', { class: 'err-t', role: 'alert' });
    const drawLogo = () => {
      if (!logo) { logoBox.replaceChildren(fileDrop({ title: 'Add a logo', hint: 'PNG, JPG or WebP. Printed at full quality.', accept: 'image/png,image/jpeg,image/webp', button: 'Choose logo', onFiles: async f => { try { const c = trim(await readImage(f[0], 1000)); s.logo = c.toDataURL('image/png'); if (s.logo.length > 2e6) s.logo = ''; logo = { canvas: c, w: c.width, h: c.height }; msg.textContent = ''; drawLogo(); touch(); } catch (e) { msg.textContent = e.user ? e.message : 'That image could not be opened.'; } } }), msg); return; }
      const t = previewOf(logo.canvas, 120); t.className = 'prI-logo'; t.setAttribute('aria-label', 'Your logo');
      logoBox.replaceChildren(h('div', { class: 'prI-row' }, t, h('button', { class: 'btn btn-quiet btn-sm', type: 'button', onclick: () => { logo = null; s.logo = ''; drawLogo(); touch(); } }, icon('trash', 'sm'), 'Remove logo')), h('div', { class: 'bz-2' }, select({ label: 'Logo position', value: q.logoPos, choices: [{ v: 'left', t: 'Left' }, { v: 'right', t: 'Right' }, { v: 'top', t: 'Top' }, { v: 'none', t: 'Hide on this label' }], onInput: v => set('logoPos', v) }).el, range({ label: 'Logo size', min: 15, max: 100, step: 5, value: q.logoSize, format: v => v + '%', onInput: v => set('logoSize', v) }).el));
    };
    const drawCode = () => {
      const own = s.style !== 'product' && s.style !== 'price';
      codeBox.replaceChildren(...(q.code === 'none' ? [] : [own ? field({ label: q.code === 'qr' ? 'QR code opens or contains' : 'Barcode value', value: q.codeText, maxlength: 300, placeholder: q.code === 'qr' ? 'https://your-shop.com' : 'ITEM-{###}', help: s.data === 'list' ? 'Use a column name in braces, such as {SKU}, for a different code on every label.' : 'Add {###} for a running number.', onInput: v => set('codeText', v) }).el : h('p', { class: 'help' }, 'Uses the SKU or barcode number of each label.'),
        h('div', { class: 'bz-2' }, q.code === 'qr' ? select({ label: 'QR code position', value: q.codePos, choices: [{ v: 'right', t: 'Right' }, { v: 'left', t: 'Left' }, { v: 'bottom', t: 'Bottom' }], onInput: v => set('codePos', v) }).el : '', range({ label: 'Code size', min: 40, max: 100, step: 5, value: q.codeSize, format: v => v + '%', onInput: v => set('codeSize', v) }).el)]));
    };
    drawLogo(); drawCode();
    return panel('Logo and code', logoBox, select({ label: 'Code on the label', value: q.code, choices: [{ v: 'none', t: 'None' }, { v: 'qr', t: 'QR code' }, { v: 'code128', t: 'Code 128 barcode' }, { v: 'ean13', t: 'EAN-13 barcode' }, { v: 'upca', t: 'UPC-A barcode' }], onInput: v => { set('code', v); drawCode(); } }).el, codeBox);
  }
  function trim(c) { // cut empty borders around the logo
    const g = c.getContext('2d', { willReadFrequently: true }), p = g.getImageData(0, 0, c.width, c.height).data; let a = c.width, b = c.height, x1 = -1, y1 = -1;
    for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) { const i = (y * c.width + x) * 4; if (p[i + 3] > 8 && (p[i] < 248 || p[i + 1] < 248 || p[i + 2] < 248)) { if (x < a) a = x; if (x > x1) x1 = x; if (y < b) b = y; if (y > y1) y1 = y; } }
    if (x1 < 0) return c; const o = canvasOf(x1 - a + 1, y1 - b + 1); o.getContext('2d').drawImage(c, -a, -b); return o;
  }
  function printPanel() {
    const msg = h('p', { class: 'help', role: 'status' }), n = (k, label, help) => field({ label, type: 'number', step: 0.1, min: -15, max: 15, value: s[k], suffix: 'mm', help, onInput: v => { s[k] = v; touch(); } }).el;
    return panel('Printing', h('p', { class: 'help' }, 'Print the test page on plain paper, hold it against a label sheet in front of a light, and correct any shift here before you export.'),
      h('div', { class: 'prI-row' }, h('button', { class: 'btn btn-quiet btn-sm', type: 'button', onclick: async () => { const L = layoutOf(s); if (!L.ok) { msg.textContent = L.error; return; } try { saveBlob(await testPdf(L, nudge()), 'label-test-page.pdf'); msg.textContent = 'Test page saved. Print it at 100% or "Actual size".'; } catch (e) { msg.textContent = 'The test page could not be made. Reload the page and try again.'; } } }, icon('download', 'sm'), 'Download test page'), msg),
      h('div', { class: 'bz-2' }, n('nx', 'Move right', 'Use a minus number to move left.'), n('ny', 'Move down', 'Use a minus number to move up.')), check({ label: 'Print label outlines for cutting plain paper', value: s.outlines, onInput: v => { s.outlines = v; touch(); } }).el);
  }

  function buildForm() {
    const reset = f => { cur = 0; formMsg = ''; f(); buildForm(); touch(); };
    form.replaceChildren(h('div', { class: 'prI-top' },
        h('button', { class: 'btn btn-quiet btn-sm', type: 'button', onclick: () => reset(() => { s.text = SAMPLE[s.style]; s.listName = 'sample'; s.maps = {}; s.hasHead = 'auto'; s.one[s.style] = { ...ONE[s.style] }; if (s.style === 'product') { d().code = 'code128'; if (s.paper === 'letter' && s.sheet === '5160') s.sheet = '5163'; } if (s.style === 'custom') { d().text = s.data === 'list' ? '{Item}\n{Room}\nBox {Box}' : 'Handle with care\nBox {##}'; } announce('Sample data loaded.'); }) }, icon('file', 'sm'), 'Load sample data'),
        h('button', { class: 'btn btn-text', type: 'button', onclick: () => reset(() => { s = BLANK(); logo = null; announce('Everything cleared.'); }) }, 'Start again')), mini,
      panel('Kind of label', h('div', { class: 'prI-kinds', role: 'group', 'aria-label': 'Kind of label' }, STYLES.map(([v, t]) => h('button', { type: 'button', class: 'prI-kind', 'aria-pressed': String(s.style === v), onclick: () => { if (s.style === v) return; const wasSample = Object.values(SAMPLE).includes(s.text); s.modes = { ...s.modes, [s.style]: s.data }; s.style = v; s.data = s.modes[v] || (v === 'return' ? 'same' : 'list'); if (wasSample) { s.text = SAMPLE[v]; s.maps = {}; if (v === 'custom' && !d().text) d().text = '{Item}\n{Room}\nBox {Box}'; if (s.data === 'same') s.one[v] = { ...ONE[v] }; } cur = 0; buildForm(); form.querySelector('.prI-kind[aria-pressed="true"]').focus(); touch(); } }, kindPic(v), h('span', {}, t))))),
      contentPanel(), sheetPanel(), designPanel(), extrasPanel(), printPanel());
  }
  const kindPic = v => { // small line drawings of each label
    const p = { address: '<path d="M8 12h26M8 18h34M8 24h22"/>', return: '<path d="M18 13h20M14 18h28M20 23h16"/>', product: '<path d="M8 10h24M8 15h16M9 22v7M12 22v7M14 22v7M18 22v7M20 22v7M24 22v7M27 22v7M29 22v7"/>', price: '<path d="M18 9h20"/><path d="M23 17c-5-2.500-7 3-2 4s3 6-3 3.500M20.500 14v14M29 15v12M34 15h5v5h-5v7h5"/>', custom: '<path d="M20 12h16M28 12v15M24 27h8"/>' }[v], q = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    q.setAttribute('viewBox', '0 0 56 36'); q.setAttribute('aria-hidden', 'true'); q.innerHTML = `<rect x="1" y="1" width="54" height="34" rx="4"/>${p}`; return q;
  };

  const exp = exporter(gate, { label: 'Export print-ready PDF', sig: () => JSON.stringify({ ...s, logo: s.logo.length + (logo ? `${logo.w}x${logo.h}` : '') + s.logo.slice(-80), listName: 0 }),
    build: async () => {
      run++; await show(); const { L, items, env, error, total, list } = state;
      if (error) throw userError(error);
      if (!items.length) throw userError(s.data === 'list' ? 'Add your list first: paste rows or choose a file.' : s.style === 'custom' ? 'Type the label text first.' : 'Fill in the label first.');
      if (total > MAX) throw userError(`One file holds up to ${MAX.toLocaleString('en-US')} labels. Split the list or lower the copies.`);
      if (env.faces.missing.size) throw userError(`This device has no font for ${[...env.faces.missing].slice(0, 8).join(' ')}. Change those characters, or make the labels on a device that shows them.`);
      const bad = []; for (const x of list) { const c = codeOf(d(), s.style, x.rec, 1); if (d().code !== 'none' && c && layoutLabel(env, d(), s.style, x.rec, L.w, L.h, 1).notes.some(n => !/scan/.test(n))) bad.push(x); }
      if (bad.length) { const n = layoutLabel(env, d(), s.style, bad[0].rec, L.w, L.h, 1).notes[0]; throw userError(`${s.data === 'list' ? `Row ${bad[0].row}: ` : ''}${n}${bad.length > 1 ? ` ${bad.length - 1} more rows need the same check.` : ''}`); }
      const n = nudge(), blob = await labelsPdf(env, L, items.map(it => ({ key: it.key, make: () => layoutLabel(env, d(), s.style, it.rec, L.w, L.h, it.n) })), { start: startOf(L), ...n, outlines: s.outlines, title: `${STYLES.find(x => x[0] === s.style)[1]} labels`, onStep: (a, b) => { status.textContent = `Building sheet ${a} of ${b}…`; } });
      status.textContent = 'Labels ready. Print at 100% or "Actual size".';
      return { files: [{ name: `${fileSafe(s.style === 'custom' ? 'custom' : s.style)}-labels-${items.length}.pdf`, blob }] };
    } });

  container.replaceChildren(h('div', { class: 'bz-grid prI prI-labels' }, form, h('div', { class: 'bz-side' }, h('section', { class: 'card panel bz-preview', 'aria-label': 'Label preview' }, h('h2', {}, 'Your labels'), one, nav, warn, h('div', { class: 'prI-sheetbox' }, sheet, sheetCap), status, exp, h('p', { class: 'prI-legal' }, 'Print at 100% or "Actual size", with "Fit to page" off. Avery is a trademark of its owner. Not affiliated with Avery.')))));
  buildForm(); show();
  if (s.logo) { const im = new Image(); im.onload = () => { const c = canvasOf(im.width, im.height); c.getContext('2d').drawImage(im, 0, 0); logo = { canvas: c, w: c.width, h: c.height }; buildForm(); show(); }; im.src = s.logo; }
}
