// Profit report generator: drop seller exports, add your costs, export the full report.
import { dropAndLink } from '../../linkload.js';
import { h, icon, announce, store, exporter, userError, fileDrop, parseCSV, readText, money, CURRENCIES, tiles, panel, field, select, check, debounce } from './lib.js';
import { TYPES, readTable, detectType, autoMap, missingFields, dateOrder, combine, compute, listProducts, parseCosts, amount } from './profit-report-generator-core.js';
import { buildZip, bridge } from './profit-report-generator-report.js';
import { sampleFiles, sampleSettings } from './profit-report-generator-sample.js';
import { idbGet, idbSet, idbDel } from './profit-report-generator-idb.js';

const BLANK = () => ({ business: '', paper: 'letter', currency: '', rates: {}, from: '', to: '', cogsPct: '', shipPerOrder: '', shipExtra: '', restock: false, countUnmatched: false, costs: {}, ads: [{ channel: 'Meta ads', amount: '', month: '' }], fixed: [{ name: 'Apps and subscriptions', amount: '', per: 'month' }] });
const MAX_ROWS = 60000;
const MONTH = m => new Date(m + '-01T00:00:00').toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
const pct = v => (v == null ? 'n/a' : (v * 100).toFixed(1) + '%');

export function makeFile(name, text) {
  const grid = parseCSV(text);
  if (grid.length < 2) throw userError(`${name} has no data rows. Export it again as a CSV with its header row.`);
  if (grid.length > MAX_ROWS) throw userError(`${name} has more than ${MAX_ROWS.toLocaleString('en-US')} rows. Export a shorter date range.`);
  const table = readTable(grid), type = detectType(table.headers);
  return { id: Math.random().toString(36).slice(2), name, text, ...table, type, map: autoMap(type, table.headers), dateOrder: '' };
}

export function mountProfit(container, { slug, gate }) {
  const s = store.load(slug, BLANK());
  let files = [], data = { records: [], notes: [] }, model = null, shown = 30, filter = '', version = 0;
  const key = slug + ':files';
  const save = () => store.save(slug, s);
  const persistFiles = () => idbSet(key, files.map(f => ({ name: f.name, text: f.text, type: f.type, map: f.map, dateOrder: f.dateOrder, id: f.id })));

  const fileList = h('div', { class: 'prc-files' }), fileMsg = h('p', { class: 'err-t', role: 'alert' });
  const setup = h('div', { class: 'prc-stack' });
  const productsBox = h('div', {}), results = h('div', { class: 'prc-results' });

  const currencyGuess = records => {
    const n = {}; for (const r of records) if (r.currency && r.gross) n[r.currency] = (n[r.currency] || 0) + 1;
    return Object.entries(n).sort((a, b) => b[1] - a[1])[0]?.[0] || 'USD';
  };
  const effective = () => ({ ...s, currency: s.currency || currencyGuess(data.records) });

  const recombine = () => {
    const usable = files.filter(f => !missingFields(f.type, f.map).length);
    data = combine(usable, { countUnmatched: s.countUnmatched });
    version++;
    drawSetup(); drawProducts(); refresh();
  };
  const refresh = debounce(() => {
    save();
    model = data.records.length ? compute(data.records, effective()) : null;
    drawResults();
  }, 120);

  async function addFiles(list) {
    fileMsg.textContent = '';
    for (const file of list) {
      try {
        if (/\.(xlsx?|numbers|pdf)$/i.test(file.name)) throw userError(`${file.name} is not a CSV. In your spreadsheet or dashboard, export or save it as CSV.`);
        const f = makeFile(file.name, await readText(file, 25));
        if (files.some(x => x.name === f.name && x.text === f.text)) throw userError(`${file.name} is already added.`);
        files.push(f);
      } catch (e) { fileMsg.textContent = e.user ? e.message : `${file.name} could not be read. Save it as a CSV and try again.`; }
    }
    drawFiles(); recombine(); persistFiles();
    announce(`${files.length} file${files.length === 1 ? '' : 's'} loaded.`);
  }

  function loadSample() {
    files = sampleFiles().map(([name, text]) => makeFile(name, text));
    Object.assign(s, BLANK(), sampleSettings());
    syncCostInputs(); drawFiles(); recombine(); persistFiles();
    announce('Sample data loaded.');
  }

  const drop = fileDrop({ title: 'Drop your sales exports', hint: 'Shopify orders or payments, PayPal, Etsy, Amazon transactions, or any sales CSV. You can add several at once.', accept: '.csv,.tsv,.txt,text/csv', multiple: true, onFiles: addFiles, button: 'Choose files' });
  const sample = h('button', { class: 'btn btn-quiet', type: 'button', onclick: loadSample }, 'Load sample data');

  function drawFiles() {
    fileList.replaceChildren(...files.map(f => {
      const miss = missingFields(f.type, f.map);
      const typeSel = select({ label: 'File type', value: f.type, choices: Object.entries(TYPES).map(([v, t]) => ({ v, t: t.label })), onInput: v => { f.type = v; f.map = autoMap(v, f.headers); drawFiles(); recombine(); persistFiles(); } });
      const maps = h('div', { class: 'bz-2' }, TYPES[f.type].fields.map(fl => select({ label: fl.label, value: f.map[fl.key], choices: [{ v: '', t: 'Not in this file' }, ...f.headers.filter(Boolean).map(x => ({ v: x, t: x }))], onInput: v => { f.map[fl.key] = v; const open = true; drawFiles(); if (open) fileList.querySelector(`[data-f="${f.id}"] details`).open = true; recombine(); persistFiles(); } }).el));
      const dateValues = f.rows.slice(0, 2000).map(r => r[f.map.date] || '');
      const ambiguous = !dateOrder(dateValues) && dateValues.some(v => /^\s*\d{1,2}[/-]\d{1,2}[/-]\d{2,4}/.test(v));
      const orderSel = ambiguous ? select({ label: 'Dates in this file are written', value: f.dateOrder || 'mdy', choices: [{ v: 'mdy', t: 'Month first (03/25)' }, { v: 'dmy', t: 'Day first (25/03)' }], onInput: v => { f.dateOrder = v; recombine(); persistFiles(); } }) : null;
      return h('div', { class: 'prc-file', 'data-f': f.id },
        h('div', { class: 'prc-file-h' },
          h('span', { class: 'prc-ic' }, icon(miss.length ? 'alert' : 'check', 'sm')),
          h('div', { class: 'prc-file-n' }, h('strong', {}, f.name), h('span', {}, `${f.rows.length.toLocaleString('en-US')} rows`)),
          h('button', { class: 'iconbtn prc-x', type: 'button', 'aria-label': 'Remove ' + f.name, onclick: () => { files = files.filter(x => x !== f); drawFiles(); recombine(); persistFiles(); announce('File removed.'); } }, icon('trash', 'sm'))),
        typeSel.el,
        miss.length ? h('p', { class: 'alert warn' }, `Choose the column for: ${miss.join(', ')}. This file is not counted yet.`) : null,
        orderSel ? orderSel.el : null,
        h('details', { class: 'prc-more', open: miss.length > 0 }, h('summary', {}, 'Check column matching'), maps));
    }));
  }

  // ---- currency, period, matching ----
  function drawSetup() {
    const cur = effective().currency;
    const present = [...new Set(data.records.map(r => r.currency).filter(Boolean))].sort();
    const months = [...new Set(data.records.map(r => r.date.slice(0, 7)).filter(Boolean))].sort();
    const monthSel = (k, label) => select({ label, value: s[k], choices: [{ v: '', t: k === 'from' ? 'First month' : 'Last month' }, ...months.map(m => ({ v: m, t: MONTH(m) }))], onInput: v => { s[k] = v; refresh(); } }).el;
    const curSel = select({ label: 'Report currency', value: cur, choices: [...new Set([...present, ...CURRENCIES])].map(c => ({ v: c, t: c })), onInput: v => { s.currency = v; s.rates = {}; drawSetup(); refresh(); } });
    const rates = present.filter(c => c !== cur).map(c => {
      const f = field({ label: `1 ${c} in ${cur}`, value: s.rates[c] || '', inputmode: 'decimal', placeholder: 'Your rate' });
      f.input.addEventListener('input', () => { s.rates[c] = f.get(); refresh(); });
      return f.el;
    });
    const unmatched = data.stats && data.stats.unmatched ? check({ label: 'Count payment sales that match no order', value: s.countUnmatched, help: 'Turn on only if those payments are sales outside the orders file.', onInput: v => { s.countUnmatched = v; recombine(); } }).el : null;
    setup.replaceChildren(...[
      h('div', { class: 'bz-3' }, curSel.el, monthSel('from', 'From'), monthSel('to', 'To')),
      rates.length ? h('div', { class: 'prc-rates' }, h('p', { class: 'muted' }, 'Your files use more than one currency. Enter a rate to include each one. Without a rate it is listed separately and never added in.'), h('div', { class: 'bz-3' }, rates)) : null,
      unmatched].filter(Boolean));
  }

  // ---- your costs ----
  const costFields = {};
  const txt = (k, label, o = {}) => { const f = field({ label, value: s[k], ...o }); f.input.addEventListener('input', () => { s[k] = f.get(); refresh(); }); costFields[k] = f; return f.el; };
  const restock = check({ label: 'Refunded items go back into stock', value: s.restock, onInput: v => { s.restock = v; refresh(); } });
  const paper = select({ label: 'Report paper', value: s.paper, choices: [{ v: 'letter', t: 'US Letter' }, { v: 'a4', t: 'A4' }], onInput: v => { s.paper = v; save(); } });

  const costCsv = h('input', { type: 'file', class: 'sr', accept: '.csv,text/csv', tabindex: '-1', 'aria-hidden': 'true' });
  const costMsg = h('p', { class: 'muted prc-small', role: 'status' });
  costCsv.addEventListener('change', async () => {
    const file = costCsv.files[0]; costCsv.value = ''; if (!file) return;
    try {
      const got = parseCosts(parseCSV(await readText(file, 5)));
      if (!got) throw userError('That file needs a SKU or product column and a cost column.');
      const known = new Set(listProducts(data.records).map(p => p.key)); const hit = Object.keys(got).filter(k => known.has(k)).length;
      Object.assign(s.costs, got); drawProducts(); refresh();
      costMsg.textContent = `Costs read from ${file.name}: ${hit} of your products matched.`;
    } catch (e) { costMsg.textContent = e.user ? e.message : 'We could not read that cost file.'; }
  });

  const prodList = h('div', { class: 'prc-prods' }), moreBtn = h('button', { class: 'btn btn-text', type: 'button', onclick: () => { shown += 50; drawProductRows(); } }, 'Show more products');
  const search = field({ label: 'Find a product', value: '', placeholder: 'Name or SKU' });
  search.input.addEventListener('input', () => { filter = search.get().toLowerCase(); shown = 30; drawProductRows(); });
  let products = [];
  function drawProductRows() {
    const list = products.filter(p => !filter || (p.name + ' ' + p.sku).toLowerCase().includes(filter));
    prodList.replaceChildren(...list.slice(0, shown).map((p, i) => {
      const id = 'prc-cost-' + i;
      const input = h('input', { id, class: 'field', inputmode: 'decimal', value: s.costs[p.key] ?? '', placeholder: '0.00' });
      input.addEventListener('input', () => { s.costs[p.key] = input.value; refresh(); });
      return h('div', { class: 'prc-prod' }, h('label', { for: id }, h('span', {}, p.name), h('small', {}, (p.sku ? p.sku + ', ' : '') + `${p.units} sold`)), input);
    }));
    moreBtn.hidden = list.length <= shown;
  }
  function drawProducts() {
    products = listProducts(data.records);
    productsBox.hidden = false;
    search.el.hidden = products.length <= 8;
    drawProductRows();
    productsBox.querySelector('.prc-none').hidden = products.length > 0;
    productsBox.querySelector('.prc-unit').textContent = `Cost of one unit, in ${effective().currency}.`;
  }
  productsBox.append(
    h('p', { class: 'muted prc-unit' }, ''),
    dropAndLink(costCsv, h('div', {}, h('div', { class: 'prc-row' }, h('button', { class: 'btn btn-quiet btn-sm prc-tap', type: 'button', onclick: () => costCsv.click() }, icon('upload', 'sm'), 'Import cost CSV'), costCsv))),
    costMsg, search.el, h('p', { class: 'muted prc-none' }, 'Products appear here when a file with product lines is added.'), prodList, moreBtn);

  function rowsEditor(listKey, blank, label, makeRow, addText) {
    const box = h('div', { class: 'prc-stack' });
    const draw = () => box.replaceChildren(...s[listKey].map((r, n) => h('div', { class: 'prc-line prc-line-' + listKey, role: 'group', 'aria-label': `${label} ${n + 1}` }, ...makeRow(r),
      h('button', { class: 'iconbtn prc-x', type: 'button', 'aria-label': `Remove ${label.toLowerCase()} ${n + 1}`, onclick: () => { s[listKey].splice(n, 1); draw(); refresh(); } }, icon('trash', 'sm')))),
      h('button', { class: 'btn btn-quiet btn-sm prc-tap', type: 'button', onclick: () => { if (s[listKey].length >= 100) return; s[listKey].push(blank()); draw(); box.querySelectorAll('.prc-line')[s[listKey].length - 1].querySelector('input').focus(); } }, addText));
    draw();
    return { box, draw };
  }
  const bindRow = (r, k, f) => { f.input.addEventListener('input', () => { r[k] = f.get(); refresh(); }); f.input.addEventListener('change', () => { r[k] = f.get(); refresh(); }); return f.el; };
  const ads = rowsEditor('ads', () => ({ channel: '', amount: '', month: '' }), 'Ad spend', r => [
    bindRow(r, 'channel', field({ label: 'Ad channel', value: r.channel, placeholder: 'Google ads' })),
    bindRow(r, 'amount', field({ label: 'Spend', value: r.amount, inputmode: 'decimal' })),
    bindRow(r, 'month', field({ label: 'Month (optional)', value: r.month, type: 'month' })),
  ], '+ Add ad channel');
  const fixed = rowsEditor('fixed', () => ({ name: '', amount: '', per: 'month' }), 'Expense', r => [
    bindRow(r, 'name', field({ label: 'Expense', value: r.name, placeholder: 'Rent, staff, software' })),
    bindRow(r, 'amount', field({ label: 'Amount', value: r.amount, inputmode: 'decimal' })),
    bindRow(r, 'per', select({ label: 'How often', value: r.per, choices: [{ v: 'month', t: 'Every month' }, { v: 'once', t: 'One-off' }] })),
  ], '+ Add expense');
  function syncCostInputs() {
    for (const [k, f] of Object.entries(costFields)) f.set(s[k]);
    restock.set(s.restock); paper.set(s.paper); ads.draw(); fixed.draw();
  }

  // ---- results: headline numbers and three products; the rest is in the export ----
  function drawResults() {
    if (!model || !model.used.length) {
      results.replaceChildren(h('div', { class: 'prc-empty' }, h('p', { class: 'ans-l' }, 'Net profit'), h('p', {}, model && (Object.keys(model.excluded).length) ? 'Every row is in another currency or outside the dates. Enter a rate or change the period.' : 'Add a sales export, or load the sample data, to see your profit.')));
      return;
    }
    const m = model, t = m.total, fmt = money(m.currency);
    const steps = bridge(t).filter(([n, v]) => Math.abs(v) >= 0.005 || n === 'Sales' || n === 'Net profit');
    const max = Math.max(1, ...steps.map(x => Math.abs(x[1])));
    const warn = [];
    if (m.missingCost.length) warn.push(`${m.missingCost.length} product${m.missingCost.length === 1 ? ' has' : 's have'} no cost yet, so profit is higher than it really is.`);
    if (m.noDetailSales > 0) warn.push(`${fmt(m.noDetailSales)} of sales have no product detail. Set a default product cost % to cover them.`);
    for (const [c, x] of Object.entries(m.excluded)) warn.push(`Not included: ${money(c)(x.gross)} sales, ${money(c)(x.refund)} refunds and ${money(c)(x.fee)} fees in ${c}. Enter a ${c} rate to add them.`);
    if (m.undated) warn.push(`${m.undated} rows have no readable date and are left out. Check the date column.`);
    results.replaceChildren(...[
      h('div', { class: 'answer prc-answer' + (t.profit < 0 ? ' loss' : '') },
        h('p', { class: 'ans-l' }, `Net profit, ${MONTH(m.months[0])}${m.months.length > 1 ? ' to ' + MONTH(m.months[m.months.length - 1]) : ''}`),
        h('p', { class: 'ans-v' }, fmt(t.profit)),
        h('p', { class: 'ans-s' }, `${pct(t.margin)} margin on ${fmt(t.net)} net sales`)),
      h('ul', { class: 'prc-bridge', 'aria-label': 'From sales to profit' }, steps.map(([n, v]) => h('li', { class: n === 'Sales' ? 'top' : n === 'Net profit' ? (v < 0 ? 'end neg' : 'end') : 'cost' },
        h('span', {}, n), h('b', {}, fmt(v)), h('i', { style: `--w:${(Math.abs(v) / max * 100).toFixed(1)}%`, 'aria-hidden': 'true' })))),
      tiles([
        { label: 'Orders', value: t.orders.toLocaleString('en-US') }, { label: 'Fee rate', value: pct(t.feeRate) },
        { label: 'Break-even ROAS', value: t.breakEvenRoas == null ? 'n/a' : t.breakEvenRoas.toFixed(2) + 'x' }, { label: 'Your ROAS', value: t.roas == null ? 'n/a' : t.roas.toFixed(2) + 'x' },
      ]),
      m.products.length ? h('div', {}, h('h3', {}, 'Top 3 products by profit'), h('ol', { class: 'prc-top' }, m.products.slice(0, 3).map(p => h('li', {}, h('span', {}, p.name), h('b', {}, fmt(p.profit)))))) : null,
      h('p', { class: 'prc-inc' }, `The export adds ${m.byMonth.length} month${m.byMonth.length === 1 ? '' : 's'}, ${m.products.length} product${m.products.length === 1 ? '' : 's'} (${m.products.filter(p => p.profit < 0).length} losing money), ${m.byChannel.length} channel${m.byChannel.length === 1 ? '' : 's'} and ${m.byCountry.length} ${m.byCountry.length === 1 ? 'country' : 'countries'}, with charts and CSV files.`),
      warn.length ? h('div', { class: 'alert warn' }, h('ul', {}, warn.map(w => h('li', {}, w)))) : null,
      h('details', { class: 'prc-more' }, h('summary', {}, 'What was counted'), h('ul', { class: 'prc-notes' }, data.notes.map(n => h('li', {}, n))))].filter(Boolean));
  }

  const exp = exporter(gate, {
    label: 'Export report',
    sig: () => JSON.stringify([s, version, files.map(f => [f.name, f.text.length, f.type, f.map, f.dateOrder])]),
    build: async () => {
      if (!files.length) throw userError('Add at least one sales export before you export the report.');
      model = data.records.length ? compute(data.records, effective()) : null;
      if (!model || !model.used.length) throw userError('There are no sales to report. Check the columns, the dates and any currency rate.');
      const notes = [...data.notes];
      for (const [c, x] of Object.entries(model.excluded)) notes.push(`Left out because no ${c} rate was entered: ${x.rows} rows with ${x.gross.toFixed(2)} ${c} sales, ${x.refund.toFixed(2)} ${c} refunds and ${x.fee.toFixed(2)} ${c} fees.`);
      for (const c of model.currencies) if (c !== model.currency && !model.excluded[c]) notes.push(`${c} converted at your rate: 1 ${c} = ${amount(s.rates[c])} ${model.currency}. One rate is used for the whole period.`);
      if (model.missingCost.length) notes.push(`${model.missingCost.length} products have no cost entered, so their cost is counted as zero.`);
      if (s.cogsPct) notes.push(`Products without a unit cost use ${amount(s.cogsPct)}% of sales as cost.`);
      notes.push(s.restock ? 'Refunded items are treated as returned to stock.' : 'Refunded items still carry their product cost.');
      return { files: [await buildZip(model, { business: s.business.trim(), paper: s.paper, notes })] };
    },
  });

  const clear = h('button', { class: 'btn btn-text', type: 'button', onclick: () => { if (!confirm('Remove all files and costs from this device?')) return; try { localStorage.removeItem('es-biz:' + slug); } catch (e) { /* ignore */ } idbDel(key); container.replaceChildren(); mountProfit(container, { slug, gate }); } }, 'Clear everything');

  container.replaceChildren(h('div', { class: 'bz-grid prc' },
    h('div', { class: 'bz-form' },
      panel('Sales files', drop, h('div', { class: 'prc-row' }, sample), fileMsg, fileList),
      panel('Currency and period', setup),
      panel('Product costs', productsBox),
      panel('Other costs',
        h('div', { class: 'bz-2' }, txt('shipPerOrder', 'Shipping you pay per order', { inputmode: 'decimal', placeholder: '0.00' }), txt('shipExtra', 'Extra shipping, whole period', { inputmode: 'decimal', placeholder: '0.00' })),
        txt('cogsPct', 'Default product cost, % of sales', { inputmode: 'decimal', placeholder: 'Used when no unit cost is set' }),
        restock.el),
      panel('Ad spend', h('p', { class: 'muted prc-small' }, 'Etsy Ads and Amazon advertising found in your files are already counted. Add other channels here.'), ads.box),
      panel('Fixed expenses', fixed.box),
      panel('Report', h('div', { class: 'bz-2' }, txt('business', 'Business name (optional)'), paper.el)),
      h('div', {}, clear)),
    h('div', { class: 'bz-side' }, h('section', { class: 'card panel bz-preview', 'aria-label': 'Your profit' }, h('h2', {}, 'Your profit'), h('div', { role: 'status', class: 'sr' }), results, exp))));

  const status = container.querySelector('[role=status].sr');
  const say = new MutationObserver(() => { status.textContent = model && model.used.length ? `Net profit ${money(model.currency)(model.total.profit)}` : ''; });
  say.observe(results, { childList: true });

  drawFiles(); recombine();
  idbGet(key).then(saved => {
    if (!saved || !saved.length || files.length) return;
    files = saved.flatMap(f => { try { return [{ ...makeFile(f.name, f.text), type: f.type, map: f.map, dateOrder: f.dateOrder, id: f.id }]; } catch (e) { return []; } });
    drawFiles(); recombine();
  });
  if (document.fonts) document.fonts.load('700 32px "Schibsted Grotesk"').catch(() => {});
}
