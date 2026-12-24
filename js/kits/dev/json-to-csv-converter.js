// JSON to CSV and CSV to JSON. The engine is json-to-csv-converter-core.js.
import { h, root, bench, card, textIn, textOut, engine, latest, settings, btn, seg, check, select, field, debounce, plural, secretNote, fmtBytes, table, more, icon, announce, link } from './shared-ui.js';
import { note } from './json-formatter.js';
import { jsonCore } from './json-formatter-core.js';
import { csvCore } from './json-to-csv-converter-core.js';

const JS = `{
  "store": "Harbor Goods",
  "orders": [
    { "id": 1042, "customer": { "name": "Ines Duarte", "zip": "02139" }, "tags": ["gift", "rush"], "total": 48.50, "note": null },
    { "id": 1043, "customer": { "name": "Tom Okafor", "zip": "94110" }, "tags": [], "total": 19.00, "note": "Leave at the door, please" },
    { "id": 1044, "customer": { "name": "Zoë Marsh", "zip": "60614" }, "tags": ["wholesale"], "total": 310.25, "note": null }
  ]
}`;
const CS = `id,customer.name,customer.zip,tags.0,tags.1,total,paid
1042,Ines Duarte,02139,gift,rush,48.50,true
1043,Tom Okafor,94110,,,19.00,false
1044,"Marsh, Zoë",60614,wholesale,,310.25,true`;
const DELIMS = [{ v: ',', t: 'Comma' }, { v: ';', t: 'Semicolon' }, { v: '\t', t: 'Tab' }, { v: '|', t: 'Pipe' }];

export function mountJsonCsv(container, { slug }) {
  const set = settings(slug, { dir: 'csv', style: 'dot', arrays: 'join', joiner: '; ', delim: ',', quote: 'need', eol: 'crlf', header: true, bom: true, guard: false, nulls: '', inDelim: 'auto', inHeader: true, types: true, empty: 'null', nested: 'dot', format: 'array', indent: '2' });
  const eng = engine([csvCore, jsonCore]); let columns = null, from = '', last = null, lastText = null;
  const toCsv = () => set.dir === 'csv', base = () => (input.name ? input.name.replace(/\.[^.]*$/, '') : 'data');
  const input = textIn({ title: 'Input', placeholder: 'Paste here, or drop a file', sample: () => (toCsv() ? JS : CS), maxMb: 40, lines: true, onChange: (t, name) => { columns = null; from = ''; lastText = null; if (name && /\.(csv|tsv)$/i.test(name) && toCsv()) return setDir('json'); if (name && /\.(json|jsonl|ndjson)$/i.test(name) && !toCsv()) return setDir('csv'); soon(); } });
  const out = textOut({ title: 'Result', name: () => base() + (toCsv() ? (set.delim === '\t' ? '.tsv' : '.csv') : set.format === 'lines' ? '.jsonl' : '.json'), json: true, save: () => (toCsv() && set.bom && out.get() ? '\ufeff' : '') + out.get(), empty: 'The converted data appears here.' });
  const titleIn = input.el.querySelector('.dv-pt'), below = h('div', { class: 'dv-stack' });
  const opt = (Ctl, key, o) => Ctl({ ...o, value: set[key], onInput: v => { set.save({ [key]: v }); if (o.redraw) draw(); run(); } });
  const rowsFrom = select({ label: 'Rows from', choices: [{ v: '', t: 'Automatic' }], onInput: v => { from = v; columns = null; run(); } });
  const dir = seg({ label: 'Convert', value: set.dir, choices: [{ v: 'csv', t: 'JSON to CSV' }, { v: 'json', t: 'CSV to JSON' }], onInput: v => { const swap = last && last.ok && last.out && last.out.length < 5e6 ? last.out : null; set.save({ dir: v }); draw(); if (swap) { input.set(swap, ''); } else input.set(v === 'csv' ? JS : CS, ''); } });
  const setDir = v => { set.save({ dir: v }); dir.set(v); draw(); run(); };

  const A = {
    arrays: opt(select, 'arrays', { label: 'Lists inside a row', redraw: true, choices: [{ v: 'join', t: 'Join in one cell' }, { v: 'index', t: 'One column per item' }, { v: 'rows', t: 'One row per item' }, { v: 'json', t: 'Keep as JSON' }] }),
    joiner: field({ label: 'Join with', value: set.joiner, onInput: debounce(v => { set.save({ joiner: v }); run(); }, 200) }),
    style: opt(select, 'style', { label: 'Names of nested columns', choices: [{ v: 'dot', t: 'customer.name' }, { v: 'bracket', t: 'customer[name]' }] }),
    delim: opt(select, 'delim', { label: 'Separator', choices: DELIMS }),
    quote: opt(select, 'quote', { label: 'Quotes', choices: [{ v: 'need', t: 'Only where needed' }, { v: 'all', t: 'Around every cell' }] }),
    eol: opt(select, 'eol', { label: 'Line endings', choices: [{ v: 'crlf', t: 'Windows (CRLF)' }, { v: 'lf', t: 'Unix (LF)' }] }),
    nulls: opt(select, 'nulls', { label: 'Write null as', choices: [{ v: '', t: 'Empty cell' }, { v: 'null', t: 'The word null' }] }),
    header: opt(check, 'header', { label: 'First row holds the column names' }), bom: opt(check, 'bom', { label: 'Mark the download as UTF-8 for Excel' }), guard: opt(check, 'guard', { label: 'Protect cells that look like formulas' }),
  };
  const B = {
    delim: opt(select, 'inDelim', { label: 'Separator', choices: [{ v: 'auto', t: 'Detect' }, ...DELIMS] }), format: opt(select, 'format', { label: 'Result', redraw: true, choices: [{ v: 'array', t: 'List of objects' }, { v: 'lines', t: 'JSON Lines' }, { v: 'rows', t: 'List of rows' }] }),
    nested: opt(select, 'nested', { label: 'Nested names', choices: [{ v: 'dot', t: 'Rebuild from a.b' }, { v: 'bracket', t: 'Rebuild from a[b]' }, { v: '', t: 'Keep names flat' }] }), empty: opt(select, 'empty', { label: 'Empty cells', choices: [{ v: 'null', t: 'Write null' }, { v: 'text', t: 'Write empty text' }, { v: 'skip', t: 'Leave out' }] }),
    indent: opt(select, 'indent', { label: 'Layout', choices: [{ v: '2', t: '2 spaces' }, { v: '4', t: '4 spaces' }, { v: '0', t: 'Minified' }] }), header: opt(check, 'inHeader', { label: 'First row holds the column names' }), types: opt(check, 'types', { label: 'Turn numbers and true or false into real values' }),
  };
  const bar = h('div', { class: 'dv-barin' }), file = h('div', { class: 'dv-more-b dv-nopad' }), settingsBox = more('File settings', file);
  function draw() {
    const c = toCsv(); titleIn.textContent = c ? 'JSON or JSON Lines' : 'CSV'; input.ta.placeholder = c ? 'Paste JSON here, or drop a file' : 'Paste CSV or cells from a spreadsheet, or drop a file'; out.color = !c;
    bar.replaceChildren(...(c ? [rowsFrom, A.arrays, set.arrays === 'join' ? A.joiner : null, A.style, A.delim] : [B.format, B.delim, B.nested, B.empty]).filter(Boolean).map(x => x.el));
    file.replaceChildren(...(c ? [h('div', { class: 'dv-grid' }, A.quote.el, A.eol.el, A.nulls.el), A.header.el, A.bom.el, A.guard.el] : [h('div', { class: 'dv-grid' }, B.indent.el), set.format === 'rows' ? null : B.header.el, B.types.el].filter(Boolean)));
  }
  const go = latest(input.status);
  function run() {
    const text = input.get(); if (!text.trim()) { last = null; out.set(''); out.status.set(''); below.replaceChildren(); input.status.set('info', 'Paste data, open a file or load the sample.'); return; }
    const c = toCsv(), args = c ? [text, { rowsFrom: from, style: set.style, arrays: set.arrays, joiner: set.joiner, nulls: set.nulls, delim: set.delim, quote: set.quote, eol: set.eol, header: set.header, guard: set.guard, columns }] : [text, { delim: set.inDelim, header: set.inHeader ? 'yes' : 'no', types: set.types, empty: set.empty, nested: set.nested, format: set.format, indent: Number(set.indent) }];
    go(text.length, () => eng.run(c ? 'jsonToCsv' : 'csvToJson', args, { size: text.length }), r => { last = r; show(r, text, c); });
  }
  function show(r, text, c) {
    if (!r.ok) { const e = r.error; out.set(''); out.status.set(''); below.replaceChildren(); input.status.set('err', `Line ${e.line}${c ? `, column ${e.col}` : ''}: ${e.msg} ${e.hint}${c ? ' The JSON Formatter on this site can repair common mistakes.' : ''}`); return; }
    out.color = !c; out.set(r.out); const kids = [];
    if (c) {
      input.status.set('ok', r.lines ? `JSON Lines, ${plural(r.lines, 'value')}. ${fmtBytes(text.length)}.` : `Valid JSON. ${fmtBytes(text.length)}.`); out.status.set('plain', `${plural(r.rows, 'row')}, ${plural(r.head.length, 'column')}, ${fmtBytes(r.out.length)}`);
      const ch = [...(r.isList ? [] : [{ v: 'whole', t: 'The whole object, one row' }]), ...r.lists.map(l => ({ v: l.path, t: `${l.path === '$' ? 'The main list' : l.path} (${l.count.toLocaleString('en-US')})` }))];
      rowsFrom.input.replaceChildren(...ch.map(o => h('option', { value: o.v }, o.t))); rowsFrom.set(r.from);
      if (r.extraRows) kids.push(note('info', `${plural(r.extraRows, 'extra row')} from lists`, 'Each list item has its own row and the other cells repeat. Lists of different lengths sit side by side. Take care when you add up a repeated column.'));
      if (r.guarded) kids.push(set.guard ? note('info', `${plural(r.guarded, 'cell')} protected`, 'A single quote was added in front of cells that a spreadsheet could run as a formula.') : riskNote(r.guarded));
      kids.push(columnCard(r));
      kids.push(card('Preview', h('p', { class: 'dv-help' }, r.rows > 50 ? `The first 50 of ${plural(r.rows, 'row')}.` : `All ${plural(r.rows, 'row')}.`), r.head.length ? table(r.head, r.preview) : h('p', {}, 'Turn on at least one column.')));
    } else {
      const names = { ',': 'commas', ';': 'semicolons', '\t': 'tabs', '|': 'pipes' };
      input.status.set(r.uneven || r.stray ? 'warn' : 'ok', `${plural(r.rows, 'row')} read, split at ${names[r.delim] || r.delim}.${r.uneven ? ` ${plural(r.uneven, 'row')} ${r.uneven === 1 ? 'has' : 'have'} more or fewer cells than the first row.` : ''}${r.stray ? ` ${plural(r.stray, 'cell')} had text after a closing quote.` : ''}`); out.status.set('plain', `${plural(r.rows, set.format === 'rows' ? 'row' : 'object')}, ${fmtBytes(r.out.length)}`);
      if (r.renamed.length) kids.push(note('info', 'Some column names were filled in', 'Names that were empty or used twice got a new one.', r.renamed));
      kids.push(card('Columns and types', h('p', { class: 'dv-help' }, 'A column becomes numbers only when every cell in it is a number. Codes with leading zeros and very long numbers stay text.'), table(r.head.map((x, i) => `${x}`), [r.kinds.map(k => h('span', { class: 'dv-kind' }, k)), ...r.preview])));
    }
    below.replaceChildren(...kids);
  }
  function riskNote(n) { const x = note('warn', `${plural(n, 'cell')} could run as a formula`, 'Cells that start with =, +, - or @ can run in a spreadsheet. If the data came from other people, protect them before you open the file.'); x.lastChild.append(h('div', { class: 'dv-acts' }, btn('Protect these cells', () => { A.guard.set(true); set.save({ guard: true }); run(); }, 'shield'))); return x; }
  function columnCard(r) {
    const cols = r.columns, ul = h('ul', { class: 'dv-cols' });
    const paint = focus => { ul.replaceChildren(...cols.map((c, i) => { const mv = d => () => { [cols[i], cols[i + d]] = [cols[i + d], cols[i]]; announce(`${c.name} moved to place ${i + d + 1}.`); paint([i + d, d]); soonApply(); }; return h('li', {}, h('label', {}, h('input', { type: 'checkbox', checked: c.on, onchange: e => { c.on = e.target.checked; soonApply(); } }), c.name), h('button', { class: 'iconbtn', type: 'button', 'aria-label': `Move ${c.name} up`, disabled: i === 0, onclick: mv(-1) }, icon('up', 'sm')), h('button', { class: 'iconbtn', type: 'button', 'aria-label': `Move ${c.name} down`, disabled: i === cols.length - 1, onclick: mv(1) }, icon('down', 'sm'))); })); if (focus) { const b = ul.children[focus[0]].querySelectorAll('button'); (b[focus[1] < 0 ? 0 : 1].disabled ? b[focus[1] < 0 ? 1 : 0] : b[focus[1] < 0 ? 0 : 1]).focus(); } };
    const soonApply = debounce(() => { columns = cols.map(c => ({ ...c })); const text = input.get(); go(text.length, () => eng.run('jsonToCsv', [text, { rowsFrom: from, style: set.style, arrays: set.arrays, joiner: set.joiner, nulls: set.nulls, delim: set.delim, quote: set.quote, eol: set.eol, header: set.header, guard: set.guard, columns }], { size: text.length }), q => { last = q; out.set(q.out); out.status.set('plain', `${plural(q.rows, 'row')}, ${plural(q.head.length, 'column')}, ${fmtBytes(q.out.length)}`); const p = below.lastElementChild; p.lastElementChild.replaceWith(q.head.length ? table(q.head, q.preview) : h('p', {}, 'Turn on at least one column.')); }); }, 250);
    paint(); const all = on => () => { cols.forEach(c => { c.on = on; }); paint(); soonApply(); };
    return card(null, h('div', { class: 'dv-head' }, h('h2', {}, 'Columns'), h('div', { class: 'dv-acts' }, link('All', all(true)), link('None', all(false)), link('Original order', () => { columns = null; run(); }))), ul);
  }
  const soon = debounce(run, 200); draw();
  root(container, bench([dir, bar], input.el, out.el), settingsBox, below, secretNote('Your data stays in this browser. Only your settings are remembered.'));
  input.set(toCsv() ? JS : CS, '', true); run();
  return () => eng.stop();
}
