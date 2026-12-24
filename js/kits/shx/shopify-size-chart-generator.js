// Size chart maker: a real table editor on top, the live chart below it, then the files for Shopify.
import { h, icon, root, card, btn, seg, status, announce, debounce, store } from '../dev/shared-ui.js';
import { more } from '../dev/shared-ui.js';
import { saveBlob } from '../../ui.js';
import { toCSV } from '../shopify-calc-lib.js';
import { bind, grid, els, icBtn, checks, codeCard, confirmBtn, steps } from './xh-ui.js';
import { TPL, HOW, FIGS, review, show, unitsOf, toHtml, snippet, section, csvRows, previewDoc, readCells, handleOf, okHex, ink } from './shopify-size-chart-generator-core.js';

export function mount(container, { slug }) {
  const saved = store.load(slug, { list: [], i: 0, label: 'Size chart' }); let list = Array.isArray(saved.list) && saved.list.length ? saved.list : [TPL.women[1]()], cur = Math.min(saved.i || 0, list.length - 1), label = { t: saved.label || 'Size chart' }, unit = '', wide = 'desktop';
  const ch = () => list[cur], stat = status(), tableBox = h('div', { class: 'xh-sheet' }), look = h('div', { class: 'xh-look' }), text = h('div', { class: 'xh-form' }), chk = h('div'), tabs = h('div', { class: 'xh-charts', role: 'group', 'aria-label': 'Your charts' }), frame = h('iframe', { class: 'xh-frame', title: 'Preview of the size chart', sandbox: 'allow-same-origin' }), code = codeCard('Files for Shopify');
  const keep = debounce(() => { store.save(slug, { list, i: cur, label: label.t }); }, 400);
  const redraw = debounce(() => out(), 160), change = () => { redraw(); keep(); };

  // ---- table
  const cellAt = (r, c) => tableBox.querySelector(`[data-r="${r}"][data-c="${c}"]`), focusCell = (r, c) => { const e = cellAt(r, c); if (e) { e.focus(); e.select(); } };
  const addRow = () => { ch().rows.push(ch().cols.map(() => '')); };
  function paste(e, r, c) {
    const t = (e.clipboardData || window.clipboardData).getData('text'); if (!/[\t\n]/.test(t.replace(/\n+$/, ''))) return; e.preventDefault(); const m = readCells(t), x = ch();
    m.forEach((row, i) => { const rr = r + i; row.forEach((v, j) => { const cc = c + j; if (cc > 11) return; while (x.cols.length <= cc) { x.cols.push({ n: `Column ${x.cols.length + 1}`, k: 't' }); x.rows.forEach(q => q.push('')); } if (rr < 0) x.cols[cc].n = v; else if (rr < 60) { while (x.rows.length <= rr) addRow(); x.rows[rr][cc] = v; } }); });
    drawTable(); change(); focusCell(r, c); stat.set('ok', `Pasted ${m.length} ${m.length === 1 ? 'row' : 'rows'} and ${Math.max(...m.map(q => q.length))} columns.${c + m[0].length > 12 ? ' A chart can have up to 12 columns, so the rest was left out.' : ''}`);
  }
  function key(e, r, c) {
    const x = ch(), t = e.target, go = (a, b) => { e.preventDefault(); focusCell(a, b); };
    if (e.key === 'Enter') { if (r + 1 === x.rows.length && !e.shiftKey) { if (x.rows.length < 60) { addRow(); drawTable(); change(); } } return go(e.shiftKey ? r - 1 : r + 1, c); }
    if (e.key === 'ArrowDown') return go(r + 1, c); if (e.key === 'ArrowUp') return go(r - 1, c);
    if (e.key === 'ArrowRight' && t.selectionStart === t.value.length && c + 1 < x.cols.length) return go(r, c + 1); if (e.key === 'ArrowLeft' && t.selectionEnd === 0 && c > 0) return go(r, c - 1);
  }
  const input = (r, c, v, lab) => { const i = h('input', { type: 'text', value: v, 'data-r': r, 'data-c': c, 'aria-label': lab, autocomplete: 'off', spellcheck: 'false' }); i.addEventListener('input', () => { if (r < 0) ch().cols[c].n = i.value; else ch().rows[r][c] = i.value; change(); }); i.addEventListener('keydown', e => key(e, r, c)); i.addEventListener('paste', e => paste(e, r, c)); return i; };
  function drawTable() {
    const x = ch(), kind = (c, j) => { const s = h('select', { 'aria-label': `What ${c.n || 'column ' + (j + 1)} holds` }, h('option', { value: 't', selected: c.k === 't' }, 'Text or size'), h('option', { value: 'l', selected: c.k === 'l' }, x.base === 'in' ? 'Inches' : 'Centimeters')); s.addEventListener('change', () => { c.k = s.value; change(); }); return s; };
    tableBox.replaceChildren(h('table', {}, h('thead', {},
      h('tr', { class: 'k' }, x.cols.map((c, j) => h('td', {}, h('div', {}, kind(c, j), x.cols.length > 1 ? icBtn('x', `Remove column ${c.n || j + 1}`, () => { x.cols.splice(j, 1); x.rows.forEach(r => r.splice(j, 1)); drawTable(); change(); announce('Column removed.'); }) : null))), h('td', {})),
      h('tr', {}, x.cols.map((c, j) => h('th', { scope: 'col' }, input(-1, j, c.n, `Heading of column ${j + 1}`))), h('td', {}))),
      h('tbody', {}, x.rows.map((r, i) => h('tr', {}, x.cols.map((c, j) => h(j ? 'td' : 'th', j ? {} : { scope: 'row' }, input(i, j, r[j] ?? '', `${c.n || 'Column ' + (j + 1)}, row ${i + 1}`))), h('td', { class: 'x' }, icBtn('trash', `Remove row ${r[0] || i + 1}`, () => { x.rows.splice(i, 1); drawTable(); change(); announce('Row removed.'); })))))));
  }
  // ---- charts, texts, look
  const go = i => { cur = i; unit = ''; stat.set('info', ''); all(); keep(); };
  function drawTabs() { tabs.replaceChildren(...list.map((c, i) => h('button', { type: 'button', class: 'xh-chip', 'aria-pressed': String(i === cur), onclick: () => go(i) }, c.name || 'Untitled')), btn('Save as another chart', () => { const c = JSON.parse(JSON.stringify(ch())); c.name = `${c.name} copy`; list.push(c); go(list.length - 1); announce('Copied. You are editing the copy.'); }, 'copy', 'dv-b dv-flat'), list.length > 1 ? confirmBtn('Delete this chart', () => { list.splice(cur, 1); go(Math.max(0, cur - 1)); }, { ask: 'Press again to delete', ic: 'trash' }) : ''); }
  function drawText() {
    const x = ch(), F = bind(x, k => { if (k === 'name') drawTabs(); change(); });
    const howBox = h('div', { class: 'xh-how' }, x.how.map((q, i) => h('fieldset', { class: 'xh-fs' }, h('legend', {}, `Step ${String.fromCharCode(65 + i)}`), ...els(bind(q, change).text('Body part', 't'), bind(q, change).area('What to do', 'd', { rows: 3 })), h('div', { class: 'dv-acts' }, btn('Remove step', () => { x.how.splice(i, 1); drawText(); change(); }, 'trash')))));
    const add = { k: 'bust' }; text.replaceChildren(...els(F.area('Note under the table', 'note', { rows: 2 }), F.sel('Drawing', 'fig', FIGS)), howBox, h('div', { class: 'xh-inline' }, bind(add, () => {}).sel('Measurement', 'k', Object.keys(HOW).map(k => [k, { girth: 'Pet chest', back: 'Pet back length', neck: 'Neck', bustline: 'Bust over underbust' }[k] || HOW[k][0]])).el, btn('Add step', () => { x.how.push({ k: add.k, t: HOW[add.k][0], d: HOW[add.k][1] }); drawText(); change(); })));
  }
  function drawLook() {
    const x = ch(), s = x.style, F = bind(s, () => { change(); }), n = { size: String(s.size), radius: String(s.radius), stripe: s.stripe ? '1' : '' }, N = bind(n, () => { s.size = Number(n.size); s.radius = Number(n.radius); s.stripe = !!n.stripe; change(); });
    look.replaceChildren(...els(F.text('Heading color', 'head', { type: 'color' }), F.sel('Lines', 'lines', [['rows', 'Between rows'], ['all', 'Full grid'], ['none', 'None']]), N.sel('Row shading', 'stripe', [['1', 'Every second row'], ['', 'Off']]), F.sel('Text alignment', 'align', [['center', 'Center'], ['left', 'Left']]), N.sel('Text size', 'size', [['13', 'Small'], ['15', 'Normal'], ['17', 'Large']]), N.sel('Corners', 'radius', [['0', 'Square'], ['8', 'Soft'], ['16', 'Round']])));
  }
  // ---- preview: a page without scripts. The unit buttons are answered from here
  const size = () => { const d = frame.contentDocument; if (d && d.body) { frame.style.height = '60px'; } if (d && d.body) frame.style.height = Math.min(1600, d.documentElement.scrollHeight + 2) + 'px'; };
  frame.addEventListener('load', () => { const d = frame.contentDocument; if (!d) return; d.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-set-unit]'); if (!b) return; unit = b.dataset.setUnit; d.querySelectorAll('[data-unit]').forEach(x => { x.hidden = x.dataset.unit !== unit; }); d.querySelectorAll('[data-set-unit]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); size(); }); size(); });
  function out() {
    const x = ch(), us = unitsOf(x); if (!us.includes(unit)) unit = us[0] || ''; frame.srcdoc = previewDoc(x, unit); frame.classList.toggle('phone', wide === 'phone');
    chk.replaceChildren(checks(review(x)));
    const hd = handleOf(x); hs.replaceChildren(...list.map(c => h('code', {}, handleOf(c)))); code.set([
      { t: 'HTML', name: `${hd}.html`, code: toHtml(x), note: 'For a page or a product description. In the Shopify editor, press Show HTML (</>) and paste. It shows inches and centimeters as two tables, because a description has no unit switch.' },
      { t: 'Snippet', name: 'size-chart.liquid', code: snippet(list, label.t), note: `Save as snippets/size-chart.liquid. It holds ${list.length === 1 ? 'your chart' : `all ${list.length} charts`}, the popup and the unit switch.` },
      { t: 'Section', name: 'size-chart.liquid', code: section(list, label.t), note: 'Optional. Save as sections/size-chart.liquid. It needs the snippet, and lets you add the chart in the theme editor.' },
    ]);
  }
  // ---- picture and CSV
  async function png() {
    try { await Promise.all([document.fonts.load('400 16px "Schibsted Grotesk"'), document.fonts.load('600 16px "Schibsted Grotesk"')]); } catch (e) { /* the fallback font is used */ }
    const x = ch(), us = unitsOf(x), rows = csvRows(x), pad = 18, S = 2, hh = okHex(x.style.head, '#1F2937'), F = (b, s) => `${b ? 600 : 400} ${s}px "Schibsted Grotesk", system-ui, sans-serif`, c = document.createElement('canvas'), g = c.getContext('2d'); g.font = F(1, 16);
    const w = rows[0].map((_, j) => Math.max(90, ...rows.map(r => g.measureText(String(r[j])).width + pad * 2))), W = Math.max(420, w.reduce((a, b) => a + b, 0)), k = W / w.reduce((a, b) => a + b, 0), words = x.note.trim().split(/\s+/), lines = []; g.font = F(0, 15); for (const q of words) { const l = lines[lines.length - 1]; if (l !== undefined && g.measureText(`${l} ${q}`).width < W) lines[lines.length - 1] = `${l} ${q}`; else if (q) lines.push(q); }
    const H = 74 + rows.length * 46 + (lines.length ? 18 + lines.length * 22 : 0) + 24; c.width = (W + 48) * S; c.height = H * S; g.scale(S, S); g.fillStyle = '#fff'; g.fillRect(0, 0, W + 48, H); g.fillStyle = '#1c1f26'; g.textBaseline = 'middle'; g.font = F(1, 22); g.fillText(x.name, 24, 38, W);
    rows.forEach((r, i) => { const y = 74 + i * 46; if (!i || (x.style.stripe && i % 2 === 0)) { g.fillStyle = i ? '#F6F7F9' : hh; g.fillRect(24, y, W, 46); } let px = 24; r.forEach((v, j) => { g.fillStyle = i ? '#1c1f26' : ink(hh); g.font = F(!i || !j, 16); const ww = w[j] * k, L = x.style.align === 'left'; g.textAlign = L ? 'left' : 'center'; g.fillText(String(v), L ? px + pad : px + ww / 2, y + 23); if (x.style.lines === 'all') { g.strokeStyle = '#D9DCE3'; g.strokeRect(px, y, ww, 46); } px += ww; }); g.textAlign = 'left'; if (x.style.lines === 'rows' && i) { g.fillStyle = '#D9DCE3'; g.fillRect(24, y + 45, W, 1); } });
    g.font = F(0, 15); g.fillStyle = '#4B5163'; lines.forEach((l, i) => g.fillText(l, 24, 74 + rows.length * 46 + 26 + i * 22)); c.toBlob(b => { if (!b) return stat.set('err', 'Your browser could not make the picture. Try fewer rows.'); saveBlob(b, `${handleOf(x)}.png`); stat.set('ok', 'Picture saved. Add alt text in Shopify, because the numbers in a picture cannot be read aloud.'); }, 'image/png');
  }
  const csv = () => { saveBlob(new Blob(['\ufeff' + toCSV(csvRows(ch()), true)], { type: 'text/csv;charset=utf-8' }), `${handleOf(ch())}.csv`); stat.set('ok', 'CSV saved.'); };

  // ---- page
  const setBox = h('div', { class: 'xh-sets' }), start = { t: '' };
  function drawSet() {
    const x = ch(), n = { rcm: String(x.rcm), rin: x.frac ? 'f' + x.rin : String(x.rin), own: x.mine }, F = bind(x, k => { if (k === 'name') drawTabs(); if (k === 'base') { x.rows.forEach(r => x.cols.forEach((c, j) => { if (c.k === 'l' && r[j]) r[j] = show(r[j], { ...x, base: x.base === 'in' ? 'cm' : 'in' }, x.base); })); unit = ''; drawTable(); announce(`The table is now in ${x.base === 'in' ? 'inches' : 'centimeters'}.`); } change(); });
    const N = bind(n, () => { x.rcm = Number(n.rcm); x.frac = n.rin[0] === 'f'; x.rin = Number(n.rin.replace('f', '')); x.mine = n.own; drawOwn(); change(); });
    setBox.replaceChildren(...els(F.text('Chart name', 'name', { maxlength: 80 }), F.sel('Table is typed in', 'base', [['in', 'Inches'], ['cm', 'Centimeters']]), F.sel('Shoppers see', 'units', [['both', 'Inches and centimeters'], ['in', 'Inches only'], ['cm', 'Centimeters only'], ['none', 'As typed, no units']]), N.sel('Round centimeters to', 'rcm', [['0.1', '0.1 cm'], ['0.5', '0.5 cm'], ['1', '1 cm']]), N.sel('Round inches to', 'rin', [['0.1', '0.1 in'], ['0.25', '0.25 in'], ['0.5', '0.5 in'], ['f0.125', '1/8 in, as a fraction'], ['f0.25', '1/4 in, as a fraction'], ['f0.5', '1/2 in, as a fraction']])));
    const drawOwn = () => own.replaceChildren(...els(bind(n, () => { x.mine = n.own; drawOwn(); change(); }).chk('These are my own measurements', 'own')), x.mine ? '' : h('p', {}, 'The numbers below are only starting points. Measure your products or ask your supplier, then replace them.')); drawOwn();
  }
  const own = h('div', { class: 'xh-own' });
  const tplSel = bind(start, () => { if (!start.t) return; const c = TPL[start.t][1](); list.push(c); start.t = ''; tplSel.set(''); go(list.length - 1); announce(`${c.name} added.`); }).sel('Add a chart from a template', 't', [['', 'Choose a template'], ...Object.entries(TPL).map(([k, v]) => [k, v[0]])]);
  function all() { drawTabs(); drawSet(); drawTable(); drawText(); drawLook(); out(); }
  const howto = h('div', { class: 'xh-form' }, h('h3', {}, 'One chart for every product'), steps([h('span', {}, 'Save ', h('code', {}, 'snippets/size-chart.liquid'), ' in your theme. Work on a copy of the theme first.'), h('span', {}, 'Open the section file of your product page and add this line near the size picker: ', h('code', {}, "{% render 'size-chart', chart: 'womens-size-chart' %}"), '. Use the handle of your chart.')]), h('h3', {}, 'A different chart for each product'), steps(['In Shopify admin, open Settings, Metafields and metaobjects, Products, and add a definition named Size chart. Set the namespace and key to custom.size_chart and the type to single line text. Add the chart handles as preset choices, so nobody mistypes them.', h('span', {}, 'Use this line instead: ', h('code', {}, "{% render 'size-chart', chart: product.metafields.custom.size_chart.value %}")), 'Choose the chart on each product. Products without a choice show nothing.']), h('p', { class: 'dv-help' }, 'Chart handles come from the chart names: '), h('p', { class: 'xh-handles' }));
  const hs = howto.querySelector('.xh-handles');
  root(container,
    h('div', { class: 'dv-bench' }, h('div', { class: 'dv-bar xh-chartbar' }, tabs, tplSel.el), h('div', { class: 'xh-ed' }, setBox, own, tableBox, h('div', { class: 'dv-acts' }, btn('Add row', () => { if (ch().rows.length >= 60) return stat.set('warn', 'A chart can have up to 60 rows.'); addRow(); drawTable(); change(); focusCell(ch().rows.length - 1, 0); }), btn('Add column', () => { const x = ch(); if (x.cols.length >= 12) return stat.set('warn', 'A chart can have up to 12 columns.'); x.cols.push({ n: 'New column', k: 'l' }); x.rows.forEach(r => r.push('')); drawTable(); change(); focusCell(-1, x.cols.length - 1); }), btn('Download PNG', png, 'download'), btn('Download CSV', csv, 'download')), h('p', { class: 'dv-help' }, 'Paste a block of cells from Excel or Google Sheets into any cell. Enter and the arrow keys move between cells. Ranges such as 34-36 and fractions such as 34 1/2 are converted.'), stat.el, chk)),
    h('section', { class: 'dv-card', 'aria-label': 'Preview' }, h('div', { class: 'dv-head' }, h('h2', {}, 'What shoppers see'), seg({ label: 'Preview size', value: 'desktop', choices: [{ v: 'desktop', t: 'Desktop' }, { v: 'phone', t: 'Phone' }], onInput: v => { wide = v; frame.classList.toggle('phone', v === 'phone'); setTimeout(size, 60); } }).el), look, h('div', { class: 'xh-stage' }, frame)),
    more('Note, drawing and measuring steps', text), code.el, h('div', { class: 'xh-under' }, bind(label, () => change()).text('Button text in your store', 't', { maxlength: 40 }).el, h('p', { class: 'dv-help' }, 'Charts are saved in this browser only. Clearing the browser data removes them, so download the files you need.')), more('How to add it to your store', howto));
  all();
}
