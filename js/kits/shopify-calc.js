// Shopify tools that run fully in the browser: profit margin calculator, product CSV validator, policy generator, 301 redirect mapper.
// All logic lives in ./shopify-calc-lib.js (pure functions, tested in Node). Nothing here sends data anywhere.
// Classes are prefixed shc- (see css/kit-shopify-calc.css).
import { linkOption, dropAndLink } from '../linkload.js';
import { registerIcons } from '../core.js';
import { h, icon, field, textarea, select, seg, check, panel, answer, note, copyButton, downloadButton, bind, announce, stack, row, stats, setStats, uid, debounce } from '../ui.js';
import { ctaStack, ctaShopify, ctaServices, tableOf, pill } from './shopify-lib.js';
import * as L from './shopify-calc-lib.js';

registerIcons({
  'shc-profit': '<path d="M4 20V10"/><path d="M10 20V5"/><path d="M16 20v-8"/><path d="M3 20h18"/><path d="m14 5 2-2 2 2"/><path d="M16 3v5"/>',
  'shc-csv': '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/><path d="m9 14 2 2 4-4"/>',
  'shc-policy': '<path d="M12 3 5 6v5c0 4.5 3 8 7 10 4-2 7-5.5 7-10V6z"/><path d="M9 10h6M9 13h4"/>',
  'shc-redirect': '<path d="M4 7h11a4 4 0 0 1 0 8H8"/><path d="m11 11-4 4 4 4"/><path d="M4 7V4"/>',
});

const SUFFIX = ' | Ecom Swift LLC';
const TRUST = 'Runs in your browser, nothing is uploaded';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const readFileText = (file) => new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(String(fr.result)); fr.onerror = () => rej(fr.error); fr.readAsText(file, 'utf-8'); });
const fmtBytes = n => (n < 1024 ? n + ' B' : n < 1048576 ? (n / 1024).toFixed(0) + ' KB' : (n / 1048576).toFixed(1) + ' MB');
const num = n => Number(n).toLocaleString('en-US');
const sub = t => h('h3', { class: 'shc-sub' }, t);
// On a phone each table row becomes a small card, so no column is hidden off to the side. The labels come from the header cells.
function cardify(wrap) {
  const labels = [...wrap.querySelectorAll('thead th')].map(t => t.textContent);
  wrap.querySelectorAll('tbody tr').forEach(tr => [...tr.children].forEach((td, i) => td.setAttribute('data-label', labels[i] || '')));
  wrap.classList.add('shc-cards');
  return wrap;
}
// A number box that reads itself with one of the lib parsers and shows the error at the field.
function nbox(o, parse) {
  const f = field({ ...o, type: 'text', inputmode: o.inputmode || 'decimal', spellcheck: false });
  f.read = () => { const r = parse(f.get()); f.error(r.kind === 'bad' ? r.msg : ''); return r; };
  return f;
}

// ====================================================================== 1. profit margin calculator
const SYMBOLS = [{ v: '$', t: 'Dollar ($)' }, { v: '£', t: 'Pound (£)' }, { v: '€', t: 'Euro (€)' }, { v: 'CA$', t: 'Canadian dollar (CA$)' }, { v: 'A$', t: 'Australian dollar (A$)' }];
const ZERO = { n: 0n, s: 0 };

function mountProfit(root) {
  root.classList.add('shc-tool');
  let sym = '$';
  const moneyBoxes = [];
  const mny = (o) => { const f = nbox({ prefix: sym, ...o }, L.parseMoney); moneyBoxes.push(f); return f; };
  const pct = (o, po) => nbox({ suffix: '%', ...o }, v => L.parsePct(v, po));
  const mode = seg({ label: 'What do you want to work out?', value: 'profit', choices: [{ v: 'profit', t: 'My profit at a price' }, { v: 'target', t: 'The price for a target margin' }], onInput: () => upd() });
  const cur = select({ label: 'Currency symbol', choices: SYMBOLS, value: '$', help: 'Changes the symbol only. Amounts are not converted.', onInput: v => { sym = v; moneyBoxes.forEach(f => { const p = f.el.querySelector('.pre'); if (p) p.textContent = v; }); upd(); } });
  const price = mny({ label: 'Selling price', help: 'The price on your product page, before any discount.' });
  const disc = pct({ label: 'Discount (optional)', help: 'The customer pays the price after this discount.' }, { max: 100, maxExcl: true, msg: 'Enter a discount from 0 up to, but not including, 100.' });
  const target = pct({ label: 'Target profit margin', help: 'Profit as a share of the price the customer pays, for example 40.' }, { max: 100, maxExcl: true, msg: 'Enter a margin from 0 up to, but not including, 100.' });
  const cost = mny({ label: 'Product cost', help: 'What you pay for one unit.' });
  const ship = mny({ label: 'Shipping cost you pay', help: 'Postage and handling you pay per order. Leave empty if the customer pays it all.' });
  const pack = mny({ label: 'Packaging and other costs', help: 'Boxes, inserts, labels and anything else per order.' });
  const adMode = seg({ label: 'How do you want to enter ad spend?', value: 'amount', choices: [{ v: 'amount', t: 'Cost per order' }, { v: 'roas', t: 'Set by a ROAS target' }], onInput: () => upd() });
  const ad = mny({ label: 'Ad cost per order', help: 'Total ad spend divided by orders. Leave empty for no ads.' });
  const roas = nbox({ label: 'Target ROAS', suffix: 'x', help: 'Revenue for each 1.00 spent on ads. A ROAS of 4 means ads cost 25% of the price.' }, v => { const r = L.parseDec(v, { maxDp: 2 }); if (r.kind === 'ok' && (r.n === 0n || Number(r.n) / 10 ** r.s > 1000)) return { kind: 'bad', msg: 'Enter a ROAS above 0 and up to 1000, for example 3.5.' }; return r; });
  const fee = pct({ label: 'Payment processing fee', value: '2.9', help: 'Example rate. Your real rate depends on your platform plan, your country and your payment provider. Check the payments settings in your admin.' }, { max: 100, maxExcl: true });
  const feeFixed = mny({ label: 'Fixed fee per order', value: '0.30', help: 'Example amount. Check your payment provider for the real figure.' });
  const txn = pct({ label: 'Platform transaction fee (optional)', value: '0', help: 'Some platforms charge this when you use an outside payment provider. Check your plan. Leave 0 if it does not apply.' }, { max: 100, maxExcl: true });
  const refund = pct({ label: 'Refund and return rate (optional)', help: 'The share of orders you refund. Refunded orders count as lost revenue, and fees and costs are not recovered.' }, { max: 100 });
  const example = h('button', { class: 'btn btn-quiet btn-sm', type: 'button' }, icon('check', 'sm'), 'Fill in an example');
  example.addEventListener('click', () => {
    price.set('49.00'); disc.set(''); cost.set('16.50'); ship.set('4.50'); pack.set('1.25'); adMode.set('amount'); ad.set('9.00'); refund.set('3'); target.set('35');
    upd(); announce('Example numbers filled in.');
  });
  const priceBox = h('div', { class: 'shc-grp' }, price.el);
  const targetBox = h('div', { class: 'shc-grp', hidden: true }, target.el);
  const adBox = h('div', { class: 'shc-grp' }, ad.el);
  const roasBox = h('div', { class: 'shc-grp', hidden: true }, roas.el);
  const inputs = panel('Your numbers', mode.el, cur.el,
    sub('Price'), priceBox, targetBox, disc.el,
    sub('Costs per order'), cost.el, ship.el, pack.el,
    sub('Advertising'), adMode.el, adBox, roasBox,
    sub('Fees and refunds'), fee.el, feeFixed.el, txn.el, refund.el,
    h('div', { class: 'lt-bar' }, example));
  inputs.classList.add('shc-form');
  const ans = answer('Net profit per order', '', '');
  ans.el.classList.add('shc-answer');
  const tiles = stats([]);
  const notes = h('div', { class: 'shc-notes' });
  const working = h('ol', { class: 'shc-working' });
  const workWrap = h('details', { class: 'shc-details', open: true }, h('summary', {}, 'Show the arithmetic'), working);
  const cta = ctaStack(ctaServices('We build, speed up and grow online stores on Shopify, Wix, WooCommerce, BigCommerce and more. Tell us what you need.', null, 'Need help with your store?'), ctaShopify('tools'));
  const outputs = panel('Result', ans.el, notes, tiles, workWrap, cta);
  outputs.classList.add('shc-result');
  root.append(h('div', { class: 'lt-cols shc-cols' }, inputs, outputs));

  const idle = (msg) => { ans.set(mode.get() === 'profit' ? 'Net profit per order' : 'Price for your target margin', '', msg || ''); setStats(tiles, []); working.replaceChildren(); workWrap.hidden = true; };
  function upd() {
    const profitMode = mode.get() === 'profit', roasMode = adMode.get() === 'roas';
    priceBox.hidden = !profitMode; targetBox.hidden = profitMode; adBox.hidden = roasMode; roasBox.hidden = !roasMode;
    notes.replaceChildren(); workWrap.hidden = false;
    const bad = [];
    const rd = (f) => { const r = f.read(); if (r.kind === 'bad') bad.push(f); return r; };
    const rPrice = profitMode ? rd(price) : (price.clear(), { kind: 'empty' });
    const rTarget = profitMode ? (target.clear(), { kind: 'empty' }) : rd(target);
    const rDisc = rd(disc), rCost = rd(cost), rShip = rd(ship), rPack = rd(pack), rFee = rd(fee), rFixed = rd(feeFixed), rTxn = rd(txn), rRef = rd(refund);
    const rAd = roasMode ? (ad.clear(), { kind: 'empty' }) : rd(ad);
    const rRoas = roasMode ? rd(roas) : (roas.clear(), { kind: 'empty' });
    if (bad.length) return idle('Fix the highlighted fields to see your result.');
    if (profitMode && rPrice.kind === 'empty') return idle('Enter a selling price to see your profit.');
    if (profitMode && rPrice.cents === 0n) { price.error('Enter a price above 0.'); return idle('Enter a selling price above 0.'); }
    if (!profitMode && rTarget.kind === 'empty') return idle('Enter a target margin, for example 40, to see the price you need.');
    if (roasMode && rRoas.kind === 'empty') return idle('Enter a target ROAS, for example 4, or switch to ad cost per order.');
    const c = {
      cost: rCost.cents || 0n, ship: rShip.cents || 0n, pack: rPack.cents || 0n, adMode: roasMode ? 'roas' : 'amount', ad: rAd.cents || 0n, roas: roasMode ? { n: rRoas.n, s: rRoas.s } : { n: 1n, s: 0 },
      feePct: rFee.kind === 'ok' ? rFee : ZERO, feeFixed: rFixed.cents || 0n, txnPct: rTxn.kind === 'ok' ? rTxn : ZERO, refundPct: rRef.kind === 'ok' ? rRef : ZERO,
    };
    const dsc = rDisc.kind === 'ok' ? rDisc : ZERO;
    const m = v => L.fmtCents(v, sym);
    let res, S, listP;
    if (profitMode) {
      listP = rPrice.cents; S = L.salePrice(listP, dsc);
      if (S === 0n) return idle('The discount takes the price to 0. Lower the discount.');
      res = L.orderCalc(S, c);
    } else {
      const sol = L.solveSalePrice(c, rTarget);
      if (!sol.ok) return idle('No price can reach that margin. Fees, refunds and ads already take 100% or more of the price once the target is added. Lower the target or the percentages.');
      S = sol.S; listP = L.listPriceFor(S, dsc); res = L.orderCalc(S, c);
    }
    const be = L.solveSalePrice(c, ZERO);
    const beList = be.ok ? L.listPriceFor(be.S, dsc) : null;
    const marginTxt = res.marginH === null ? '' : L.fmtHund(res.marginH);
    if (profitMode) {
      ans.set('Net profit per order', m(res.net), `${marginTxt} margin on a ${m(S)} sale${dsc.n !== 0n ? ' after the discount' : ''}`);
    } else {
      ans.set(`Price for a ${L.decText(rTarget)}% margin`, m(S), dsc.n !== 0n ? `Set the list price to ${m(listP)} so it sells at ${m(S)} after the ${L.decText(dsc)}% discount. Profit is ${m(res.net)} per order.` : `Profit is ${m(res.net)} per order at this price.`);
    }
    if (res.net < 0n) notes.append(note(`At this price you lose ${m(-res.net)} on every order.`, 'warn'));
    else if (res.net === 0n) notes.append(note('At this price you break even and make no profit.', 'warn'));
    if (res.beReturnH === null) notes.append(note('Even before ads, this price does not cover your product, shipping, fees and refunds, so no ad return can break even.', 'warn'));
    const roasTxt = res.beReturnH === null ? 'Not possible' : `${(Number(res.beReturnH) / 100).toFixed(2)}x`;
    const list = [];
    if (profitMode) list.push({ label: 'Margin', value: marginTxt || 'n/a', hint: 'Profit / sale price' }, { label: 'Markup', value: res.markupH === null ? 'n/a' : L.fmtHund(res.markupH), hint: 'Profit / total cost' });
    else list.push({ label: 'Sale price', value: m(S), hint: 'What the customer pays' }, { label: 'List price', value: m(listP), hint: dsc.n !== 0n ? `Before the ${L.decText(dsc)}% discount` : 'No discount' }, { label: 'Net profit per order', value: m(res.net), hint: `${marginTxt} margin` });
    list.push({ label: 'Break-even ROAS', value: roasTxt, hint: res.beReturnH === null ? 'Ads cannot pay for themselves' : 'Ad return needed to cover ads' });
    list.push({ label: 'Break-even price', value: be.ok ? m(beList) : 'Not possible', hint: be.ok ? (dsc.n !== 0n ? `List price. Sells at ${m(be.S)} after discount` : 'Lowest price with no loss') : 'Fees and refunds take the whole price' });
    for (const n of [10, 50, 100]) list.push({ label: `Profit at ${n} orders a month`, value: m(res.net * BigInt(n)), hint: n === 10 ? 'Net profit per order x 10' : `x ${n}` });
    setStats(tiles, list);
    const lines = [];
    if (dsc.n !== 0n && profitMode) lines.push(`Sale price: ${m(listP)} less ${L.decText(dsc)}% = ${m(S)}.`);
    if (profitMode) lines.push(...L.profitWorking(res, c, sym));
    else lines.push(...L.priceWorking(c, rTarget, S, sym), `Check: at ${m(S)} the profit is ${m(res.net)}, which is ${marginTxt}.`);
    if (profitMode) lines.push(`Break-even ROAS: ${m(S)} / ${m(res.beforeAd)} profit before ads = ${roasTxt}.`);
    working.replaceChildren(...lines.map(t => h('li', {}, t)));
    working.setAttribute('aria-label', 'The arithmetic');
  }
  bind([price, disc, target, cost, ship, pack, ad, roas, fee, feeFixed, txn, refund], upd, 60);
  upd();
}

export const PROFIT_TOOL = {
  id: 'ecommerce-profit-margin-calculator', slug: 'ecommerce-profit-margin-calculator', name: 'Ecommerce Profit Margin Calculator',
  blurb: 'Work out profit, margin, markup and break-even ROAS per order, or the price you need for a target margin.',
  keywords: 'ecommerce profit margin calculator markup break even roas price fees ads refunds target margin shopify wix woocommerce',
  icon: 'shc-profit', kind: 'live', trust: TRUST,
  seo: {
    title: 'Ecommerce Profit Margin Calculator: Free' + SUFFIX,
    description: 'Ecommerce profit margin calculator: work out net profit, margin, markup and break-even ROAS per order after fees, shipping, ads and refunds.',
    h1: 'Ecommerce Profit Margin Calculator',
    intro: 'Ecommerce profit margin calculator: enter your price and costs to see what you keep from each order after payment fees, shipping, packaging, ads and refunds. You also get margin, markup, break-even ROAS, break-even price and profit at 10, 50 and 100 orders a month. The arithmetic is shown. It works for any store, on Shopify, Wix, WooCommerce or anywhere else, and runs in your browser.',
    steps: ['Enter the selling price, any discount and your costs per order.', 'Set your ad cost, payment fees and refund rate. The fee rates are examples, so change them to match your plan.', 'Read the profit, margin and break-even figures, or switch to the target margin mode to find the price you need.'],
    faq: [
      ['How is net profit per order worked out?', 'It starts with the price the customer pays after any discount. It then takes off the payment fee, any platform transaction fee, the expected refunds, your product cost, shipping, packaging and ad cost. The tool shows each step under the result.'],
      ['What is the difference between margin and markup?', 'Margin is profit divided by the sale price. Markup is profit divided by your total cost. A product that sells for 100 and costs 60 in total has a 40% margin and a 66.67% markup.'],
      ['Are the default payment fees right for my store?', 'No. 2.9% plus 0.30 is only an example. Your real rate depends on your platform plan, your country and your payment provider. Check the payments settings in your store admin, then type your own rates.'],
      ['How is break-even ROAS calculated?', 'It is the sale price divided by the profit you make before ad spend. If your ads return less revenue than that for each 1.00 spent, you lose money on those orders. When the order loses money before ads, the tool says no ad return can break even.'],
      ['How are refunds counted?', 'The refund rate is the share of orders you refund. Each refunded order counts as lost revenue. The tool assumes you do not get back fees, shipping, ad cost or the product, so the result is cautious. Set the rate to 0 to leave refunds out.'],
      ['How does the target margin mode find the price?', 'It solves for the price at which profit divided by price equals your target, rounds up to the next cent, then checks the answer by running the full profit sum at that price. If fees, refunds and your target add up to 100% or more, no price can reach it and the tool says so.'],
      ['Does this include sales tax or VAT?', 'No. Enter prices and costs without tax. Tax collected for the government is not your revenue.'],
      ['Is anything sent to a server?', 'No. The sums are done in your browser, nothing is uploaded and nothing is saved.'],
    ],
    related: ['discount-calculator', 'percentage-calculator', 'store-policy-generator', 'shopify-csv-validator'],
  },
  mount: mountProfit,
};

// ====================================================================== 2. product CSV validator
function mountCsv(root) {
  root.classList.add('shc-tool');
  let source = null, result = null, level = 'all', shown = 300;
  const fileId = uid('shcf');
  const fileIn = h('input', { type: 'file', id: fileId, class: 'shc-file-in', accept: '.csv,text/csv,text/plain' });
  const fileLab = h('label', { class: 'btn btn-primary shc-filebtn', for: fileId }, icon('upload', 'sm'), 'Choose a CSV file');
  const fileMsg = h('p', { class: 'shc-filemsg', role: 'status' });
  const fileErr = h('p', { class: 'err-t', role: 'alert' });
  const paste = textarea({ label: 'Or paste the CSV text', rows: 7, mono: true, nowrap: true, spellcheck: false, placeholder: 'URL handle,Title,Option1 name,Option1 value,Price\nblue-shirt,Blue shirt,Size,S,19.99' });
  const run = h('button', { class: 'btn btn-primary', type: 'button' }, 'Check pasted text');
  const clear = h('button', { class: 'btn btn-quiet', type: 'button' }, icon('x', 'sm'), 'Start again');
  const drop = h('div', { class: 'shc-drop' }, h('p', { class: 'shc-drop-t' }, 'Drop a Shopify product CSV here, or'), h('div', { class: 'shc-drop-a' }, fileIn, fileLab), h('p', { class: 'shc-drop-h' }, 'Files up to 10 MB. The file is read in this tab and never uploaded.'), fileMsg, fileErr);
  const scope = note('This tool checks the file format and common mistakes. Shopify has the final say when you import, so it can still reject or accept things this tool does not check.');
  const inputs = panel('Your product file', drop, paste.el, h('div', { class: 'lt-bar' }, run, clear), scope);
  inputs.classList.add('shc-form');

  const status = h('p', { class: 'shc-status', role: 'status' });
  const infoBox = h('div', { class: 'shc-notes' });
  const tiles = stats([]);
  const filter = seg({ label: 'Show', value: 'all', choices: [{ v: 'all', t: 'All' }, { v: 'error', t: 'Errors' }, { v: 'warning', t: 'Warnings' }], onInput: v => { level = v; shown = 300; drawTable(); } });
  const dl = downloadButton(() => (result && result.issues.length ? L.issuesToCSV(result.issues) : ''), 'shopify-csv-error-report.csv', 'Download error report (.csv)', 'text/csv;charset=utf-8', 'btn btn-quiet');
  const bar = h('div', { class: 'shc-bar' }, filter.el, dl);
  const tableHost = h('div', { class: 'shc-tablehost' });
  const more = h('button', { class: 'btn btn-quiet', type: 'button', hidden: true }, 'Show more rows');
  const results = panel('Results', status, infoBox, tiles, bar, tableHost, more);
  results.classList.add('shc-result'); results.hidden = true;
  root.append(inputs, results, ctaStack(ctaShopify('own')));

  function drawTable() {
    if (!result) return;
    const all = result.issues.filter(i => level === 'all' || i.level === level);
    const slice = all.slice(0, shown);
    tableHost.replaceChildren();
    if (!all.length) {
      tableHost.append(h('p', { class: 'lt-empty' }, result.issues.length ? `No ${level === 'error' ? 'errors' : 'warnings'} to show.` : 'Nothing to fix was found.'));
    } else {
      const rows = slice.map(i => [i.row === 0 ? 'File' : i.row === 1 ? '1 (header)' : String(i.row), i.col || '-', pill(i.level === 'error' ? 'Error' : 'Warning', i.level === 'error' ? 'bad' : 'warn'), i.problem, i.fix]);
      const t = tableOf(['Row', 'Column', 'Level', 'Problem', 'How to fix'], rows, 'Problems found in your CSV');
      t.classList.add('shc-tbl'); tableHost.append(cardify(t), h('p', { class: 'shc-scrollhint' }, 'Scroll the table sideways to see every column.'));
    }
    more.hidden = all.length <= shown;
    more.textContent = `Show ${num(Math.min(300, all.length - shown))} more rows (${num(all.length - shown)} left)`;
  }
  more.addEventListener('click', () => { shown += 300; drawTable(); });
  function show(r, name) {
    result = r; level = 'all'; filter.set('all'); shown = 300;
    const s = r.stats;
    results.hidden = false;
    const e = s.errors, w = s.warnings;
    status.textContent = (e || w)
      ? `Found ${e} ${e === 1 ? 'error' : 'errors'} and ${w} ${w === 1 ? 'warning' : 'warnings'}${name ? ` in ${name}` : ''}. Fix the errors first.`
      : `No errors or warnings found${name ? ` in ${name}` : ''}. Shopify still has the final say when you import.`;
    status.classList.toggle('is-ok', !e && !w);
    infoBox.replaceChildren();
    for (const n of r.notes) infoBox.append(note(n));
    if (r.legacy.length) infoBox.append(note(`The file uses older Shopify column names (${[...new Set(r.legacy)].slice(0, 4).join(', ')}${new Set(r.legacy).size > 4 ? ', ...' : ''}). Shopify says it still reads older names, and this tool accepts them.`));
    if (s.truncated) infoBox.append(note('There are more than 20,000 problems. Only the first 20,000 are listed. Fix the first ones and check again.', 'warn'));
    setStats(tiles, [{ label: 'Product rows', value: num(s.rows) }, { label: 'Products', value: num(s.products) }, { label: 'Variants', value: num(s.variants) }, { label: 'Errors', value: num(e) }, { label: 'Warnings', value: num(w) }]);
    bar.hidden = !(e || w);
    drawTable();
    announce(status.textContent);
  }
  async function runCheck(text, name, size) {
    status.textContent = 'Checking the file...'; results.hidden = false;
    await sleep(30);
    let r;
    try { r = L.validateProductCsv(text, { size }); } catch (err) { console.error(err); results.hidden = true; fileErr.textContent = 'Something went wrong while reading that file. Check that it is a CSV and try again.'; return; }
    show(r, name);
  }
  async function loadFile(file) {
    fileErr.textContent = ''; fileMsg.textContent = '';
    if (!file) return;
    if (file.size > L.MAX_BYTES) { fileErr.textContent = `That file is ${fmtBytes(file.size)}. This tool reads files up to 10 MB. Split the file by product and check each part.`; results.hidden = true; return; }
    if (!/\.(csv|txt)$/i.test(file.name) && file.type && !/text|csv|excel/i.test(file.type)) { fileErr.textContent = 'Choose a .csv file. If you have an Excel file, save it as CSV (comma delimited) first.'; return; }
    fileMsg.textContent = `Reading ${file.name} (${fmtBytes(file.size)})...`;
    try {
      const text = await readFileText(file);
      source = { text, name: file.name, size: file.size };
      paste.set('');
      fileMsg.textContent = `${file.name} (${fmtBytes(file.size)})`;
      await runCheck(text, file.name, file.size);
    } catch (err) { fileMsg.textContent = ''; fileErr.textContent = 'That file could not be read. Try saving it again as a CSV.'; }
  }
  fileIn.addEventListener('change', () => { const f = fileIn.files[0]; fileIn.value = ''; loadFile(f); });
  for (const ev of ['dragenter', 'dragover']) drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.add('over'); });
  for (const ev of ['dragleave', 'drop']) drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.remove('over'); });
  drop.addEventListener('drop', e => { const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]; if (f) loadFile(f); });
  drop.append(linkOption({ accept: fileIn.accept, onFiles: f => loadFile(f[0]), drop }));
  const runPaste = () => { const t = paste.get(); fileErr.textContent = ''; if (!t.trim()) { results.hidden = true; source = null; return; } fileMsg.textContent = ''; source = { text: t, name: '', size: t.length }; runCheck(t, '', t.length); };
  run.addEventListener('click', () => { if (!paste.get().trim()) { fileErr.textContent = 'Paste your CSV text above, or choose a file.'; paste.input.focus(); return; } runPaste(); });
  paste.input.addEventListener('input', debounce(() => { if (paste.get().trim().length) runPaste(); else { results.hidden = true; } }, 700));
  clear.addEventListener('click', () => { paste.set(''); source = null; result = null; results.hidden = true; fileMsg.textContent = ''; fileErr.textContent = ''; announce('Cleared.'); fileLab.focus(); });
}

export const CSV_TOOL = {
  id: 'shopify-csv-validator', slug: 'shopify-csv-validator', name: 'Shopify Product CSV Validator',
  blurb: 'Check a Shopify product import CSV for missing columns, bad prices, broken handles and image links before you upload it.',
  keywords: 'shopify product csv import validator checker handle variant price sku image errors spreadsheet',
  icon: 'shc-csv', kind: 'live', trust: TRUST,
  seo: {
    title: 'Shopify Product CSV Validator' + SUFFIX,
    description: 'Shopify product CSV validator: check an import file for missing columns, bad prices, handles, duplicate SKUs and image links, then download the error report.',
    h1: 'Shopify Product CSV Validator',
    intro: 'Shopify product CSV validator: drop in or paste a Shopify product CSV and see the common mistakes before you import it: missing or misspelled columns, handles with spaces, prices that are not numbers, bad image links, duplicate SKUs and more. Each problem has a row, a column and a fix. It checks the file format only, and Shopify has the final say. The file is read in your browser and never uploaded.',
    steps: ['Choose a CSV file or paste its text.', 'Read the summary, then filter the table to errors or warnings.', 'Fix the file, check it again, and download the error report if you need to share it.'],
    faq: [
      ['What does the validator check?', 'It checks the header row (required, unknown, misspelled and duplicate columns), handles, prices, compare-at prices, weights and quantities, true or false and other fixed-value columns, image links, option names and values, duplicate SKUs and variants, the number of rows, and the file size and encoding.'],
      ['Will a clean result guarantee a successful import?', 'No. The tool checks the file format and common mistakes. Shopify has the final say and can still reject a file for reasons this tool cannot see, such as a collection that cannot take CSV products or an image that is not publicly reachable.'],
      ['Which column names does it accept?', "The names on Shopify's product CSV help page, such as URL handle, Title, Price and Compare-at price. Older names such as Handle, Variant Price and Image Src also work, because Shopify says it keeps reading older names."],
      ['Why is a missing Price column only a warning?', "Shopify's help page says Price defaults to 0.00, so the import can still run. The tool warns you because every variant would be free."],
      ['Why does it warn about Windows line endings?', 'Shopify asks for UTF-8 with LF line endings. Excel and other Windows programs often save CRLF. If an import behaves oddly, save the file again with LF endings.'],
      ['How do I fix a price like 1,299.00?', 'Remove the comma and any currency symbol, so the cell reads 1299.00. Use a dot for decimals.'],
      ['Why are capital letters in a handle a warning?', 'Shopify handles are lower case, and handles that differ only by case point to the same product. Use lower-case letters, numbers and dashes.'],
      ['Is my file uploaded anywhere?', 'No. The file is read in your browser with your browser, up to 10 MB, and nothing is sent or saved.'],
    ],
    related: ['shopify-redirect-mapper', 'ecommerce-profit-margin-calculator', 'store-policy-generator', 'remove-duplicate-lines'],
  },
  mount: mountCsv,
};

// ====================================================================== 3. policy generator
const TABS = [['refund', 'Refund policy'], ['shipping', 'Shipping policy'], ['privacy', 'Privacy policy'], ['terms', 'Terms of service']];
const FILES = { refund: 'refund-policy.txt', shipping: 'shipping-policy.txt', privacy: 'privacy-policy.txt', terms: 'terms-of-service.txt' };

function renderDoc(doc) {
  const el = h('div', { class: 'shc-doc' });
  let ul = null;
  const withPh = (txt) => {
    const out = [];
    String(txt).split(/(\[[^\]\n]+\])/).forEach(part => { if (!part) return; out.push(/^\[[^\]\n]+\]$/.test(part) && part.length > 3 ? h('mark', { class: 'shc-ph' }, part) : part); });
    return out;
  };
  for (const b of doc.blocks) {
    if (b.t !== 'li') ul = null;
    if (b.t === 'title') el.append(h('h3', { class: 'shc-doc-t' }, b.text));
    else if (b.t === 'h') el.append(h('h4', { class: 'shc-doc-h' }, b.text));
    else if (b.t === 'li') { if (!ul) { ul = h('ul', {}); el.append(ul); } ul.append(h('li', {}, ...withPh(b.text))); } else el.append(h('p', {}, ...withPh(b.text)));
  }
  return el;
}

function mountPolicy(root) {
  root.classList.add('shc-tool');
  const today = new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
  const txt = (label, o = {}) => field({ label, spellcheck: false, ...o });
  const F = {};
  F.storeName = txt('Store name', { placeholder: 'Acme Goods' });
  F.legalName = txt('Legal business name (optional)', { help: 'Added only if you fill it in.' });
  F.url = txt('Store web address (optional)', { placeholder: 'https://example.com', inputmode: 'url' });
  F.email = txt('Contact email', { type: 'email', inputmode: 'email', autocomplete: 'off', placeholder: 'support@example.com' });
  F.country = txt('Country', { placeholder: 'United States' });
  F.region = txt('State or region (optional)', { placeholder: 'Texas' });
  F.bizType = select({ label: 'What do you sell?', choices: [{ v: 'physical', t: 'Physical products' }, { v: 'digital', t: 'Digital products only' }, { v: 'both', t: 'Physical and digital products' }, { v: 'dropship', t: 'Physical products fulfilled by suppliers (dropshipping)' }], value: 'physical' });
  F.currency = txt('Currency', { placeholder: 'USD', help: 'Used in prices and the free shipping line.', maxlength: 12 });
  F.platform = txt('Store platform', { placeholder: 'Shopify, Wix or WooCommerce', help: 'Named in the privacy policy as the platform your store runs on.' });
  F.payments = txt('Payment providers', { placeholder: 'Stripe, PayPal', help: 'The providers a customer pays through.' });
  F.returnDays = txt('Return window, in days', { inputmode: 'numeric', placeholder: '30' });
  F.returnShip = select({ label: 'Who pays for return shipping?', choices: [{ v: '', t: 'Choose one' }, { v: 'customer', t: 'The customer' }, { v: 'store', t: 'We do' }, { v: 'fault', t: 'We do if it is our mistake, otherwise the customer' }], value: '' });
  F.restock = select({ label: 'Restocking fee', choices: [{ v: '', t: 'Choose one' }, { v: 'none', t: 'No restocking fee' }, { v: 'percent', t: 'Yes, a percentage of the item price' }], value: '' });
  F.restockPct = txt('Restocking fee percentage', { suffix: '%', inputmode: 'decimal', placeholder: '15' });
  F.refundMethod = select({ label: 'How are refunds paid?', choices: [{ v: '', t: 'Choose one' }, { v: 'original', t: 'To the original payment method' }, { v: 'credit', t: 'As store credit' }, { v: 'either', t: 'Original payment method, or store credit if asked' }], value: '' });
  F.refundDays = txt('Days to process a refund (optional)', { inputmode: 'numeric', help: 'The sentence is left out if you leave this empty.' });
  F.nonReturnable = textarea({ label: 'Items that cannot be returned (one per line)', rows: 3, placeholder: 'Gift cards\nCustom-made items', spellcheck: false });
  F.returnAddress = textarea({ label: 'Return address (optional)', rows: 2, spellcheck: false, help: 'If empty, the policy tells customers to contact you first.' });
  F.unused = check({ label: 'Returned items must be unused and in the original packaging' });
  F.exchanges = check({ label: 'We offer exchanges' });
  F.shipRegions = txt('Where do you ship?', { placeholder: 'the United States and Canada' });
  F.procMin = txt('Fastest processing time (business days)', { inputmode: 'numeric', placeholder: '1' });
  F.procMax = txt('Slowest processing time (business days)', { inputmode: 'numeric', placeholder: '3' });
  F.carriers = txt('Carriers', { placeholder: 'USPS, UPS' });
  F.delivery = textarea({ label: 'Delivery estimates (one per line)', rows: 3, placeholder: 'Standard shipping: 5 to 7 business days\nExpress shipping: 2 to 3 business days', spellcheck: false });
  F.freeAbove = txt('Free shipping above order total (optional)', { inputmode: 'decimal', placeholder: '75', help: 'The line is left out if you leave this empty.' });
  F.duties = select({ label: 'Duties and taxes on international orders', choices: [{ v: '', t: 'Not mentioned' }, { v: 'customer', t: 'The customer pays them' }, { v: 'included', t: 'Included in the price at checkout' }], value: '' });
  F.tracking = check({ label: 'We email a tracking number when an order ships' });
  F.collectEmails = check({ label: 'We collect emails for marketing or a newsletter' });
  F.analytics = check({ label: 'We use analytics' });
  F.analyticsTools = txt('Analytics tools', { placeholder: 'Google Analytics' });
  F.ads = check({ label: 'We use advertising pixels' });
  F.adsPlatforms = txt('Advertising platforms', { placeholder: 'Meta, TikTok' });
  F.euUk = check({ label: 'We accept customers in the EU or the UK' });
  F.retention = txt('How long do you keep order records?', { placeholder: 'seven years' });

  const intField = (f, name) => { const v = f.get().trim(); if (!v) { f.error(''); return ''; } if (!/^\d{1,4}$/.test(v) || Number(v) === 0) { f.error(`Enter ${name} as a whole number above 0, for example 3.`); return ''; } f.error(''); return String(Number(v)); };
  function answers() {
    const g = k => (F[k].get ? F[k].get() : '').toString().trim();
    const a = {};
    for (const k of ['storeName', 'legalName', 'url', 'email', 'country', 'region', 'bizType', 'currency', 'payments', 'returnShip', 'restock', 'refundMethod', 'nonReturnable', 'returnAddress', 'shipRegions', 'carriers', 'delivery', 'duties', 'analyticsTools', 'adsPlatforms', 'retention']) a[k] = g(k);
    a.nonReturnable = F.nonReturnable.get(); a.delivery = F.delivery.get(); a.returnAddress = F.returnAddress.get();
    a.returnDays = intField(F.returnDays, 'the return window'); a.refundDays = intField(F.refundDays, 'the number of days');
    a.procMin = intField(F.procMin, 'the processing time'); a.procMax = intField(F.procMax, 'the processing time');
    const rp = L.parsePct(F.restockPct.get()); F.restockPct.error(rp.kind === 'bad' ? 'Enter a percentage from 0 to 100, for example 15.' : ''); a.restockPct = rp.kind === 'ok' ? L.decText(rp) : '';
    const fa = L.parseMoney(F.freeAbove.get()); F.freeAbove.error(fa.kind === 'bad' ? fa.msg : ''); a.freeAbove = fa.kind === 'ok' && fa.cents > 0n ? L.fmtCents(fa.cents, '').replace(/\.00$/, '') : '';
    for (const k of ['unused', 'exchanges', 'tracking', 'collectEmails', 'analytics', 'ads', 'euUk']) a[k] = F[k].get();
    return a;
  }
  // which questions apply to what you sell
  function vis() {
    const b = F.bizType.get(), phys = b !== 'digital';
    for (const k of ['returnDays', 'returnShip', 'restock', 'nonReturnable', 'returnAddress', 'unused', 'exchanges', 'shipRegions', 'procMin', 'procMax', 'carriers', 'delivery', 'freeAbove', 'duties', 'tracking']) F[k].el.hidden = !phys;
    F.restockPct.el.hidden = !phys || F.restock.get() !== 'percent';
    F.analyticsTools.el.hidden = !F.analytics.get(); F.adsPlatforms.el.hidden = !F.ads.get();
  }
  const group = (title, ...kids) => h('fieldset', { class: 'shc-fs' }, h('legend', {}, title), ...kids.map(k => k.el || k));
  const notice = h('div', { class: 'alert warn shc-notice', role: 'note' }, icon('alert'), h('div', { style: 'min-width:0' }, h('strong', {}, 'Starting templates, not legal advice. '), 'A lawyer should review these texts before you use them. Shopify can also create basic policy templates for you in Settings > Policies.'));
  const skip = h('a', { class: 'shc-skip', href: '#' }, 'Go to your policies');
  const form = panel('Your answers',
    group('About your store', F.storeName, F.legalName, F.url, F.email, row(F.country, F.region), F.bizType, F.currency, F.platform, F.payments),
    group('Returns and refunds', F.returnDays, F.returnShip, F.restock, F.restockPct, F.refundMethod, F.refundDays, F.unused, F.exchanges, F.nonReturnable, F.returnAddress),
    group('Shipping', F.shipRegions, row(F.procMin, F.procMax), F.carriers, F.delivery, F.freeAbove, F.duties, F.tracking),
    group('Privacy and data', F.collectEmails, F.analytics, F.analyticsTools, F.ads, F.adsPlatforms, F.euUk, F.retention));
  form.classList.add('shc-form');

  // tabs
  let docs = null, cur = 'refund';
  const tabBtns = {}, tablist = h('div', { class: 'shc-tabs', role: 'tablist', 'aria-label': 'Policies' });
  const panelId = uid('shcp');
  const countEls = {};
  for (const [k, name] of TABS) {
    const cnt = h('span', { class: 'shc-tabn' });
    const b = h('button', { class: 'shc-tab', type: 'button', role: 'tab', id: `${panelId}-${k}`, 'aria-controls': panelId, 'aria-selected': 'false', tabindex: '-1' }, h('span', {}, name), cnt);
    b.addEventListener('click', () => pick(k, true));
    b.addEventListener('keydown', e => {
      const i = TABS.findIndex(t => t[0] === k); let j = -1;
      if (e.key === 'ArrowRight') j = (i + 1) % TABS.length; else if (e.key === 'ArrowLeft') j = (i + TABS.length - 1) % TABS.length; else if (e.key === 'Home') j = 0; else if (e.key === 'End') j = TABS.length - 1;
      if (j >= 0) { e.preventDefault(); pick(TABS[j][0], true); }
    });
    tabBtns[k] = b; countEls[k] = cnt; tablist.append(b);
  }
  const tabInfo = h('p', { class: 'shc-tabinfo' });
  const copy = copyButton(() => (docs ? L.policyToText(docs[cur]) : ''), 'Copy', 'btn btn-quiet');
  const dl = downloadButton(() => (docs ? L.policyToText(docs[cur]) : ''), () => FILES[cur], 'Download .txt', 'text/plain;charset=utf-8', 'btn btn-quiet');
  const docHost = h('div', { class: 'shc-dochost', role: 'tabpanel', id: panelId, tabindex: '0' });
  const bar = h('div', { class: 'shc-bar' }, tabInfo, h('div', { class: 'lt-bar shc-bar-b' }, copy, dl));
  const cta = ctaStack(ctaServices('We build, speed up and grow online stores on Shopify, Wix, WooCommerce, BigCommerce and more. Tell us what you need.', null, 'Need help with your store?'), ctaShopify('tools'));
  const out = panel('Your policies', tablist, bar, docHost, cta);
  out.classList.add('shc-result'); out.id = panelId + '-out'; out.setAttribute('tabindex', '-1');
  skip.addEventListener('click', e => { e.preventDefault(); out.scrollIntoView({ block: 'start' }); out.focus({ preventScroll: true }); });
  root.append(notice, h('p', { class: 'shc-skipwrap' }, skip), h('div', { class: 'lt-cols shc-cols shc-pol' }, form, out));

  function pick(k, focus) {
    cur = k;
    for (const [key] of TABS) { const on = key === k; tabBtns[key].setAttribute('aria-selected', String(on)); tabBtns[key].tabIndex = on ? 0 : -1; }
    docHost.setAttribute('aria-labelledby', `${panelId}-${k}`);
    if (focus) tabBtns[k].focus();
    draw();
  }
  function draw() {
    if (!docs) return;
    const d = docs[cur];
    docHost.replaceChildren(renderDoc(d));
    tabInfo.textContent = d.placeholders ? `${d.placeholders} ${d.placeholders === 1 ? 'answer is' : 'answers are'} missing. Fill in the [bracketed] parts before you use this text.` : 'No [bracketed] parts left. Read it through before you use it.';
    tabInfo.classList.toggle('is-ok', !d.placeholders);
    for (const [k] of TABS) { const n = docs[k].placeholders; countEls[k].textContent = n ? String(n) : ''; countEls[k].hidden = !n; countEls[k].setAttribute('aria-label', n ? `${n} to fill in` : ''); }
  }
  const upd = () => { vis(); docs = L.buildPolicies(answers(), today); draw(); };
  bind(Object.values(F).filter(f => f.input), upd, 150);
  F.bizType.input.addEventListener('change', upd);
  upd(); pick('refund', false);
}

export const POLICY_TOOL = {
  id: 'store-policy-generator', slug: 'store-policy-generator', name: 'Store Policy Generator',
  blurb: 'Answer a few questions and get starting drafts of a refund, shipping, privacy and terms of service policy for your store.',
  keywords: 'store policy generator refund policy shipping policy privacy policy terms of service template shopify wix woocommerce',
  icon: 'shc-policy', kind: 'live', trust: TRUST,
  seo: {
    title: 'Store Policy Generator: Refund and Privacy' + SUFFIX,
    description: 'Store policy generator: answer a few questions to get starting drafts of a refund, shipping, privacy and terms of service policy for your store.',
    h1: 'Store Policy Generator',
    intro: 'Store policy generator: answer questions about your store, returns, shipping and data, and get four plain-text drafts: a refund policy, a shipping policy, a privacy policy and terms of service. The texts use only your answers, and anything you skip is marked with a [bracketed] placeholder. They are starting templates, not legal advice, and a lawyer should review them before you use them. It works for any online store and runs in your browser.',
    steps: ['Answer the questions about your store, returns, shipping and customer data.', 'Open each tab and fill in any [bracketed] parts that are left.', 'Copy or download each policy, then paste it into your store\'s policy pages after a lawyer has reviewed it.'],
    faq: [
      ['Is this legal advice?', 'No. These are starting templates. Laws differ by country and state, so a lawyer who knows your business should review the texts before you use them.'],
      ['Does the privacy policy make my store GDPR or CCPA compliant?', 'No. The generator does not claim compliance with any law. If you accept customers in the EU or the UK it adds a section that lists common rights and leaves placeholders for the legal basis and data transfers, which you need to complete with legal advice.'],
      ['What are the [bracketed] parts?', 'Each one marks an answer you have not given. The generator never invents numbers or promises, so it leaves a placeholder instead. Fill it in or delete the sentence before you publish.'],
      ['Where do I put the policies in my store?', 'In Shopify, open Settings > Policies, choose the policy and paste the text. In Wix, add a page or use the policy settings in your store dashboard. In WooCommerce and WordPress, create a page and paste the text. You can format the headings after you paste.'],
      ['What if I only sell digital products?', 'Choose digital products only. The shipping and return questions are hidden, the shipping policy says products are delivered electronically, and the refund policy leaves a placeholder for your digital refund rules.'],
      ['Why does the refund policy not say what happens with sale items?', 'It only says what you tell it. List sale items or any other exclusions under items that cannot be returned and they appear in the policy.'],
      ['Does it work for Wix, WooCommerce and other platforms?', 'Yes. Type your platform in the store platform box and the privacy policy names it. The drafts are plain text, so you can paste them anywhere.'],
      ['Is anything I type sent to a server?', 'No. The texts are built in your browser, nothing is uploaded and nothing is saved.'],
    ],
    related: ['ecommerce-profit-margin-calculator', 'shopify-csv-validator', 'shopify-redirect-mapper', 'word-counter'],
  },
  mount: mountPolicy,
};

// ====================================================================== 4. 301 redirect mapper
const CONF = { exact: ['exact', 'good'], slug: ['slug', 'good'], guess: ['guess', 'warn'], given: ['given', 'info'], none: ['no match', 'bad'], manual: ['manual', 'info'] };

function mountRedirects(root) {
  root.classList.add('shc-tool');
  let data = { rows: [], skipped: [], counts: null }, build = null, level = 'all', shown = 200;
  const edits = new Map();
  const oldBox = textarea({ label: 'Old URLs, one per line', rows: 8, mono: true, nowrap: true, spellcheck: false, placeholder: 'https://old-store.com/shop/blue-shirt.html\n/product/red-hat/\n/old/summer-sale-2020', help: 'Full URLs or paths. Write "old,new" on a line to give a pair yourself.' });
  const newBox = textarea({ label: 'New URLs, paths or handles, one per line', rows: 8, mono: true, nowrap: true, spellcheck: false, placeholder: '/products/blue-shirt\n/collections/summer-sale\nred-hat', help: 'Handles such as red-hat are turned into paths using the choice below.' });
  const bare = select({ label: 'A bare handle is a', choices: [{ v: 'products', t: 'Product (/products/handle)' }, { v: 'collections', t: 'Collection (/collections/handle)' }, { v: 'pages', t: 'Page (/pages/handle)' }], value: 'products' });
  const keepQ = check({ label: 'Keep query strings on old URLs', help: 'Off by default. Turn it on for old sites that use addresses like /index.php?p=12.' });
  const mkFile = (label, target) => {
    const id = uid('shcf');
    const inp = h('input', { type: 'file', id, class: 'shc-file-in', accept: '.csv,.txt,text/csv,text/plain' });
    const lab = h('label', { class: 'btn btn-quiet btn-sm shc-filebtn', for: id }, icon('upload', 'sm'), label);
    inp.addEventListener('change', async () => {
      const f = inp.files[0]; inp.value = ''; if (!f) return;
      if (f.size > 10 * 1024 * 1024) { fileErr.textContent = 'That file is over 10 MB. Split it into smaller files.'; return; }
      fileErr.textContent = '';
      try {
        const t = await readFileText(f);
        const rec = L.parseCSV(t).records.filter(r => r.some(c => c.trim()));
        target.set(rec.map(r => (target === oldBox && r.length > 1 && r[1].trim() ? `${r[0].trim()}\t${r[1].trim()}` : r[0].trim())).join('\n'));
        edits.clear(); recalc(); announce(`Loaded ${rec.length} lines from ${f.name}.`);
      } catch (e) { fileErr.textContent = 'That file could not be read. Try a plain CSV or text file.'; }
    });
    return dropAndLink(inp, h('div', { class: 'shc-pick' }, h('span', {}, inp, lab)));
  };
  const fileErr = h('p', { class: 'err-t', role: 'alert' });
  const inputs = panel('Your URLs', h('div', { class: 'shc-two' }, h('div', {}, oldBox.el, mkFile('Load old URLs from a CSV', oldBox)), h('div', {}, newBox.el, mkFile('Load new URLs from a CSV', newBox))), row(bare, keepQ), fileErr);
  inputs.classList.add('shc-form');

  const sum = h('p', { class: 'shc-status', role: 'status' });
  const tiles = stats([]);
  const legend = h('p', { class: 'shc-legend' }, h('strong', {}, 'exact'), ' the same path exists on the new side, so no redirect is needed. ', h('strong', {}, 'slug'), ' the last part of the path matches. ', h('strong', {}, 'guess'), ' matched on shared words, so check it. ', h('strong', {}, 'manual'), ' you changed it.');
  const filter = seg({ label: 'Show', value: 'all', choices: [{ v: 'all', t: 'All' }, { v: 'guess', t: 'Guesses' }, { v: 'none', t: 'No match' }], onInput: v => { level = v; shown = 200; drawTable(); } });
  const tableHost = h('div', { class: 'shc-tablehost' });
  const more = h('button', { class: 'btn btn-quiet', type: 'button', hidden: true }, 'Show more rows');
  const matchPanel = panel('Matches', sum, tiles, legend, filter.el, tableHost, more);
  matchPanel.classList.add('shc-result'); matchPanel.hidden = true;

  const unmatchedTa = textarea({ label: 'Old URLs with no redirect yet', rows: 5, readonly: true, mono: true, nowrap: true });
  const unmatchedBox = h('div', { class: 'shc-unmatched' }, unmatchedTa.el, h('div', { class: 'lt-bar' }, copyButton(() => unmatchedTa.get(), 'Copy list')));
  const skippedList = h('ul', { class: 'shc-skiplist' });
  const skippedBox = h('details', { class: 'shc-details' }, h('summary', {}, 'Skipped old URLs'), skippedList);
  const removedHost = h('div', {}); const removedBox = h('details', { class: 'shc-details' }, h('summary', {}, 'Removed rows'), removedHost);
  const shortHost = h('ul', { class: 'shc-skiplist' }); const shortBox = h('details', { class: 'shc-details' }, h('summary', {}, 'Shortened chains'), shortHost);
  const outNotes = h('div', { class: 'shc-notes' });
  const outTa = textarea({ label: 'Shopify redirect file (preview)', rows: 8, readonly: true, mono: true, nowrap: true });
  let lastCsv = '';
  const copyB = copyButton(() => lastCsv, 'Copy CSV', 'btn btn-quiet');
  const dlB = downloadButton(() => lastCsv, 'redirects.csv', 'Download redirects.csv', 'text/csv;charset=utf-8', 'btn btn-primary');
  const how = h('details', { class: 'shc-details' }, h('summary', {}, 'How the URLs are cleaned'), h('ul', { class: 'shc-skiplist' },
    h('li', {}, 'The domain is removed, so every path starts with / and works on your primary domain.'),
    h('li', {}, 'Query strings (?a=b) and #fragments are removed. Shopify warns that query strings may not behave as expected, and the same page with different tracking codes would make duplicates. The checkbox above keeps them on old URLs.'),
    h('li', {}, 'A trailing slash is removed, so /shirts/ and /shirts are the same. Double slashes are collapsed.'),
    h('li', {}, 'Matching ignores upper and lower case. The file keeps the case you typed.'),
    h('li', {}, 'Duplicates, redirects to the same address and loops are removed and listed. Chains such as A to B to C become A to C.'),
    h('li', {}, 'Shopify only redirects an old address that returns "page not found" on your store. If the old address still shows a page, the redirect will not run.')));
  const outPanel = panel('Redirect file', outNotes, h('div', { class: 'shc-outcount', role: 'status' }), outTa.el, h('div', { class: 'lt-bar' }, dlB, copyB),
    h('p', { class: 'shc-importhint' }, 'Import it in your admin under Online Store > Navigation > URL redirects > Import.'), unmatchedBox, skippedBox, removedBox, shortBox, how);
  outPanel.classList.add('shc-result'); outPanel.hidden = true;
  const outCount = outPanel.querySelector('.shc-outcount');
  root.append(inputs, matchPanel, outPanel, ctaStack(ctaShopify('switch')));

  function renderOutput() {
    build = L.buildRedirectFile(data.rows);
    lastCsv = build.count ? build.csv : '';
    const lines = build.csv.split('\n');
    outTa.set(lines.length > 201 ? lines.slice(0, 201).join('\n') + `\n... ${num(build.count - 200)} more rows in the download` : build.csv.trimEnd());
    outCount.textContent = build.count ? `${num(build.count)} ${build.count === 1 ? 'redirect' : 'redirects'} ready to import.` : 'No redirects yet. Choose a target for at least one old URL.';
    outNotes.replaceChildren(...build.warnings.map(w => note(w, 'warn')));
    const un = data.rows.filter(r => !r.to).map(r => r.from);
    unmatchedBox.hidden = !un.length; unmatchedTa.set(un.join('\n'));
    unmatchedTa.el.querySelector('label').textContent = `Old URLs with no redirect yet (${num(un.length)})`;
    skippedBox.hidden = !data.skipped.length; skippedBox.querySelector('summary').textContent = `Skipped old URLs (${num(data.skipped.length)})`;
    skippedList.replaceChildren(...data.skipped.slice(0, 300).map(s => h('li', {}, h('code', {}, s.from || s.raw || '(empty)'), ' ' + s.reason)));
    removedBox.hidden = !build.removed.length; removedBox.querySelector('summary').textContent = `Removed rows (${num(build.removed.length)})`;
    removedHost.replaceChildren(build.removed.length ? tableOf(['Redirect from', 'Redirect to', 'Why it was removed'], build.removed.slice(0, 300).map(r => [r.from, r.to, r.reason]), 'Removed redirects') : '');
    removedHost.firstChild && removedHost.firstChild.classList && removedHost.firstChild.classList.add('shc-tbl');
    shortBox.hidden = !build.shortened.length; shortBox.querySelector('summary').textContent = `Shortened chains (${num(build.shortened.length)})`;
    shortHost.replaceChildren(...build.shortened.slice(0, 300).map(s => h('li', {}, h('code', {}, s.from), ' now goes straight to ', h('code', {}, s.to), ' instead of through ', h('code', {}, s.via.join(', ')))));
    const c = data.counts, un2 = un.length;
    setStats(tiles, [{ label: 'Redirects in the file', value: num(build.count) }, { label: 'Guesses to check', value: num(data.rows.filter(r => r.conf === 'guess' && !r.manual).length) }, { label: 'No redirect yet', value: num(un2) }, { label: 'Skipped', value: num(data.skipped.length) }, { label: 'Same path, none needed', value: num(c.exact) }]);
  }
  function setTo(r, to) {
    r.to = to; r.manual = true; edits.set(r.from, to); renderOutput();
    announce(to ? `Redirect set to ${to}.` : 'No redirect for this URL.');
  }
  function rowEl(r) {
    const pillCell = h('td', {}), selCell = h('td', {});
    const paintPill = () => { const k = r.manual ? 'manual' : r.conf; const [t, kind] = CONF[k]; pillCell.replaceChildren(pill(k === 'guess' ? `${t} ${Math.round(r.score * 100)}%` : t, kind)); };
    paintPill();
    const sel = h('select', { class: 'field shc-sel', 'aria-label': `Redirect to, for ${r.from}` });
    const opts = [];
    if (r.to) opts.push(r.to);
    for (const c of r.cands) if (!opts.includes(c)) opts.push(c);
    const other = h('input', { class: 'field shc-other', type: 'text', placeholder: '/products/handle', 'aria-label': `Type a path to redirect ${r.from} to`, hidden: true, spellcheck: 'false', autocomplete: 'off' });
    const err = h('p', { class: 'err-t', role: 'alert' });
    sel.append(h('option', { value: '' }, 'No redirect'), ...opts.map(o => h('option', { value: o }, o)), ...(opts.includes('/') ? [] : [h('option', { value: '/' }, 'Home page (/)')]), h('option', { value: '__other' }, 'Other path...'));
    sel.value = r.to || '';
    sel.addEventListener('change', () => {
      err.textContent = '';
      if (sel.value === '__other') { other.hidden = false; other.focus(); return; }
      other.hidden = true; setTo(r, sel.value); paintPill();
    });
    other.addEventListener('change', () => {
      const n = L.normalizeUrl(other.value);
      if (!n || !other.value.trim()) { err.textContent = 'Enter a path such as /products/blue-shirt.'; return; }
      err.textContent = ''; setTo(r, n.path); paintPill();
    });
    selCell.append(sel, other, err);
    return h('tr', {}, h('td', { class: 'shc-url' }, r.from), pillCell, selCell);
  }
  function drawTable() {
    const all = data.rows.filter(r => level === 'all' || (level === 'guess' && r.conf === 'guess') || (level === 'none' && r.conf === 'none'));
    tableHost.replaceChildren();
    if (!all.length) { tableHost.append(h('p', { class: 'lt-empty' }, data.rows.length ? 'No rows in this view.' : 'Add old and new URLs above to see matches.')); more.hidden = true; return; }
    const body = h('tbody', {}, all.slice(0, shown).map(rowEl));
    const t = h('div', { class: 'tbl-wrap sh-tbl shc-tbl shc-maptbl', tabindex: '0', role: 'region', 'aria-label': 'Matches between old and new URLs. Scroll to see more.' },
      h('table', { class: 'dt' }, h('caption', { class: 'sr' }, 'Matches between old and new URLs'), h('thead', {}, h('tr', {}, ['Old path', 'Match', 'Redirect to'].map(c => h('th', { scope: 'col' }, c)))), body));
    tableHost.append(cardify(t));
    more.hidden = all.length <= shown; more.textContent = `Show ${num(Math.min(200, all.length - shown))} more rows (${num(all.length - shown)} left)`;
  }
  more.addEventListener('click', () => { shown += 200; drawTable(); });
  function recalc() {
    const oldLines = oldBox.get().split(/\r?\n/).filter(l => l.trim());
    const newLines = newBox.get().split(/\r?\n/).filter(l => l.trim());
    if (!oldLines.length) { matchPanel.hidden = true; outPanel.hidden = true; return; }
    const targets = L.parseTargets(newLines, bare.get());
    data = L.mapRedirects(oldLines, targets, { keepQuery: keepQ.get() });
    for (const r of data.rows) if (edits.has(r.from)) { r.to = edits.get(r.from); r.manual = true; }
    const c = data.counts;
    matchPanel.hidden = false; outPanel.hidden = false;
    const read = c.total + data.skipped.length;
    const parts = [`${num(read)} old ${read === 1 ? 'URL' : 'URLs'} read.`];
    if (!targets.length && newLines.length === 0) parts.push('Add new URLs or handles to get matches.');
    else parts.push(`${num(targets.length)} new ${targets.length === 1 ? 'target' : 'targets'}.`);
    sum.textContent = parts.join(' ');
    shown = 200; renderOutput(); drawTable();
  }
  const run = debounce(recalc, 350);
  for (const f of [oldBox, newBox]) f.input.addEventListener('input', run);
  bare.input.addEventListener('change', () => { edits.clear(); recalc(); });
  keepQ.input.addEventListener('change', () => { edits.clear(); recalc(); });
  drawTable();
}

export const REDIRECT_TOOL = {
  id: 'shopify-redirect-mapper', slug: 'shopify-redirect-mapper', name: 'Shopify 301 Redirect Mapper',
  blurb: 'Match old URLs to new product and collection URLs and get a CSV you can import into Shopify URL redirects.',
  keywords: 'shopify 301 redirect mapper url redirects csv import migration old urls new urls slug handles',
  icon: 'shc-redirect', kind: 'live', trust: TRUST,
  seo: {
    title: 'Shopify 301 Redirect Mapper' + SUFFIX,
    description: 'Shopify 301 redirect mapper: match old URLs to new Shopify URLs and download a Redirect from, Redirect to CSV ready for the URL redirects import.',
    h1: 'Shopify 301 Redirect Mapper',
    intro: 'Shopify 301 redirect mapper: paste your old URLs and your new URLs or product handles. The tool matches them by path, by the last part of the path and by shared words, shows how sure each match is, and lets you change any row. Then it gives you a Redirect from, Redirect to CSV in the format Shopify imports, with duplicates and loops removed. It runs in your browser.',
    steps: ['Paste the old URLs and the new URLs, paths or handles. You can also load them from CSV files.', 'Check the guesses in the table and change any row you disagree with.', 'Download redirects.csv and import it under Online Store > Navigation > URL redirects.'],
    faq: [
      ['What file does the tool make?', 'A CSV with two columns, Redirect from and Redirect to. Every value is a path that starts with /, with no domain, which is what the Shopify URL redirects import reads.'],
      ['How does it match old and new URLs?', 'First by exact path. Then by the last part of the path, ignoring endings such as .html. Then by the words the last parts share, which gives a guess with a score. Every row shows how it was matched, and you can change the target or choose no redirect.'],
      ['What happens to query strings and trailing slashes?', 'Query strings and #fragments are removed by default, and a trailing slash is removed, so /shirts/ and /shirts count as the same address. A checkbox keeps query strings on old URLs for sites that use addresses like /index.php?p=12.'],
      ['Why were some old URLs skipped?', "Shopify does not allow redirects from some paths, such as those starting with /cart, /orders, /apps, /services or /shop, and from the fixed /products and /collections paths. The tool lists them with the reason."],
      ['Why does a redirect not work when I test it?', 'Shopify only redirects an address that returns page not found on your store. If the old address still opens a page, for example a product that is still published, the redirect does not run.'],
      ['What does it do with loops, duplicates and chains?', 'A redirect to itself, a duplicate Redirect from, and any loop are removed and listed so you can see them. A chain such as A to B to C is shortened to A to C.'],
      ['How many redirects can I import?', "Shopify's help page says a store can have up to 100,000 URL redirects, and Shopify Plus stores can have more. The tool warns when the file has more than 20,000 rows, because big imports are easier to check in batches."],
      ['Is anything uploaded?', 'No. Matching happens in your browser, nothing is uploaded and nothing is saved.'],
    ],
    related: ['shopify-csv-validator', 'store-policy-generator', 'ecommerce-profit-margin-calculator', 'text-to-slug'],
  },
  mount: mountRedirects,
};

export const SHOPIFY_CALC_TOOLS = [PROFIT_TOOL, CSV_TOOL, POLICY_TOOL, REDIRECT_TOOL];
