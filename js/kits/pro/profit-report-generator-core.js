// Profit report: reading seller exports and doing the money maths. No DOM, no imports, so it can be tested on its own.
// A "record" is one order, payment row or fee row. Amounts are positive for what they name (refund, fee, ship, ads, other).

const F = (key, label, ...cands) => ({ key, label, cands });
export const TYPES = {
  shopifyOrders: {
    label: 'Shopify orders export', channel: 'Shopify', need: ['name', 'total', 'lineQty'],
    detect: ['lineitem quantity', 'financial status'],
    fields: [F('name', 'Order number', 'Name'), F('date', 'Order date', 'Created at', 'Paid at'), F('status', 'Payment status', 'Financial Status'), F('currency', 'Currency', 'Currency'), F('total', 'Order total', 'Total'), F('taxes', 'Taxes', 'Taxes'), F('refunded', 'Refunded amount', 'Refunded Amount'), F('lineQty', 'Line quantity', 'Lineitem quantity'), F('lineName', 'Line product', 'Lineitem name'), F('linePrice', 'Line price', 'Lineitem price'), F('sku', 'Line SKU', 'Lineitem sku'), F('country', 'Country', 'Shipping Country', 'Billing Country'), F('country2', 'Backup country', 'Billing Country'), F('payMethod', 'Payment method', 'Payment Method'), F('cancelled', 'Cancelled at', 'Cancelled at')],
  },
  shopifyPayments: {
    label: 'Shopify Payments transactions', channel: 'Shopify', need: ['type', 'amount', 'fee'],
    detect: ['transaction date', 'type', 'order', 'amount', 'fee', 'net'],
    fields: [F('date', 'Date', 'Transaction Date'), F('type', 'Type', 'Type'), F('order', 'Order number', 'Order'), F('amount', 'Amount', 'Amount'), F('fee', 'Fee', 'Fee'), F('currency', 'Currency', 'Currency')],
  },
  shopifyPayouts: {
    label: 'Shopify payouts summary', channel: 'Shopify', need: ['date', 'charges', 'fees'],
    detect: ['payout date', 'charges', 'refunds', 'fees'],
    fields: [F('date', 'Payout date', 'Payout Date'), F('charges', 'Charges', 'Charges'), F('refunds', 'Refunds', 'Refunds'), F('adjust', 'Adjustments', 'Adjustments'), F('fees', 'Fees', 'Fees'), F('currency', 'Currency', 'Currency')],
  },
  paypal: {
    label: 'PayPal activity', channel: 'PayPal', need: ['gross', 'type'],
    detect: ['gross', 'fee', 'net', 'transaction id'],
    fields: [F('date', 'Date', 'Date'), F('type', 'Type', 'Type', 'Description'), F('status', 'Status', 'Status'), F('gross', 'Gross', 'Gross'), F('fee', 'Fee', 'Fee'), F('currency', 'Currency', 'Currency'), F('txn', 'Transaction ID', 'Transaction ID'), F('invoice', 'Invoice number', 'Invoice Number'), F('custom', 'Custom number', 'Custom Number'), F('product', 'Item title', 'Item Title'), F('sku', 'Item ID', 'Item ID'), F('qty', 'Quantity', 'Quantity'), F('country', 'Country code', 'Country Code', 'Country'), F('tax', 'Sales tax', 'Sales Tax'), F('impact', 'Balance impact', 'Balance Impact')],
  },
  etsyStatement: {
    label: 'Etsy payment account', channel: 'Etsy', need: ['type', 'amount', 'fees'],
    detect: ['type', 'title', 'fees & taxes', 'net'],
    fields: [F('date', 'Date', 'Date'), F('type', 'Type', 'Type'), F('title', 'Title', 'Title'), F('info', 'Info', 'Info'), F('currency', 'Currency', 'Currency'), F('amount', 'Amount', 'Amount'), F('fees', 'Fees and taxes', 'Fees & Taxes'), F('net', 'Net', 'Net')],
  },
  etsyOrders: {
    label: 'Etsy orders', channel: 'Etsy', need: ['order', 'value'],
    detect: ['sale date', 'order id', 'order value'],
    fields: [F('date', 'Sale date', 'Sale Date'), F('order', 'Order ID', 'Order ID'), F('value', 'Order value', 'Order Value'), F('discount', 'Discount', 'Discount Amount'), F('shipDiscount', 'Shipping discount', 'Shipping Discount'), F('shipping', 'Shipping charged', 'Shipping'), F('currency', 'Currency', 'Currency'), F('country', 'Country', 'Ship Country'), F('qty', 'Item count', 'Number of Items')],
  },
  etsyItems: {
    label: 'Etsy order items', channel: 'Etsy', need: ['order', 'price', 'qty'],
    detect: ['sale date', 'item name', 'price', 'quantity'],
    fields: [F('date', 'Sale date', 'Sale Date'), F('order', 'Order ID', 'Order ID'), F('product', 'Item name', 'Item Name'), F('sku', 'SKU', 'SKU'), F('qty', 'Quantity', 'Quantity'), F('price', 'Price', 'Price'), F('discount', 'Discount', 'Discount Amount'), F('shipping', 'Order shipping', 'Order Shipping', 'Shipping'), F('currency', 'Currency', 'Currency'), F('country', 'Country', 'Ship Country')],
  },
  amazon: {
    label: 'Amazon transaction report', channel: 'Amazon', need: ['date', 'type', 'sales', 'total'],
    detect: ['date/time', 'type', 'product sales', 'total'],
    fields: [F('date', 'Date', 'date/time'), F('type', 'Type', 'type'), F('order', 'Order ID', 'order id'), F('sku', 'SKU', 'sku'), F('desc', 'Description', 'description'), F('qty', 'Quantity', 'quantity'), F('market', 'Marketplace', 'marketplace'), F('sales', 'Product sales', 'product sales'), F('shipCredit', 'Shipping credits', 'shipping credits'), F('wrap', 'Gift wrap credits', 'gift wrap credits'), F('promo', 'Promotional rebates', 'promotional rebates'), F('selling', 'Selling fees', 'selling fees'), F('fba', 'FBA fees', 'fba fees'), F('otherFee', 'Other transaction fees', 'other transaction fees'), F('other', 'Other', 'other'), F('total', 'Total', 'total')],
  },
  generic: {
    label: 'Other CSV (map the columns)', channel: 'Other', need: ['date', 'amount'], detect: [],
    fields: [F('date', 'Date', 'date', 'created at', 'order date', 'transaction date', 'created'), F('amount', 'Sale amount', 'amount', 'total', 'gross', 'sales', 'revenue', 'order total', 'price'), F('refund', 'Refund amount', 'refund', 'refunds', 'refunded amount', 'refunded'), F('fee', 'Fee', 'fee', 'fees', 'processing fee'), F('tax', 'Tax included in sale', 'tax', 'taxes', 'sales tax', 'vat'), F('shipCost', 'Shipping cost you paid', 'shipping cost', 'label cost'), F('currency', 'Currency', 'currency'), F('order', 'Order ID', 'order id', 'order', 'order number', 'id'), F('product', 'Product', 'product', 'item', 'product name', 'item name', 'title'), F('sku', 'SKU', 'sku'), F('qty', 'Quantity', 'quantity', 'qty', 'units'), F('country', 'Country', 'country', 'ship country', 'shipping country'), F('channel', 'Channel', 'channel', 'source', 'platform', 'marketplace')],
  },
};

const low = s => String(s ?? '').trim().toLowerCase();

export function amount(v) {
  let t = String(v ?? '').replace(/\u2212/g, '-').trim();
  if (!t || t === '--') return 0;
  const neg = /^\(.*\)$/.test(t) || /^[^\d]*-/.test(t) || /\d-$/.test(t);
  t = t.replace(/[^\d.,]/g, '');
  if (/,\d{1,2}$/.test(t)) t = t.replace(/\./g, '').replace(',', '.'); else t = t.replace(/,/g, '');
  const n = parseFloat(t);
  return Number.isFinite(n) ? (neg ? -n : n) : 0;
}

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const iso = (y, m, d) => (m >= 1 && m <= 12 && d >= 1 && d <= 31) ? `${y < 100 ? 2000 + y : y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}` : '';
// order: 'mdy' or 'dmy', only matters for 03/04/2026 style dates
export function parseDate(v, order = 'mdy') {
  const s = String(v ?? '').trim(); let m;
  if ((m = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/.exec(s))) return iso(+m[1], +m[2], +m[3]);
  if ((m = /^([A-Za-z]{3,9})\.?\s+(\d{1,2}),?\s+(\d{4})/.exec(s))) return iso(+m[3], MONTHS.indexOf(m[1].slice(0, 3).toLowerCase()) + 1, +m[2]);
  if ((m = /^(\d{1,2})[\s-]+([A-Za-z]{3,9})\.?,?[\s-]+(\d{2,4})/.exec(s))) return iso(+m[3], MONTHS.indexOf(m[2].slice(0, 3).toLowerCase()) + 1, +m[1]);
  if ((m = /^(\d{1,2})([/.-])(\d{1,2})\2(\d{2,4})/.exec(s))) {
    let a = +m[1], b = +m[3];
    if (m[2] === '.' || order === 'dmy') [a, b] = [b, a];
    if (a > 12 && b <= 12) [a, b] = [b, a];
    return iso(+m[4], a, b);
  }
  return '';
}
// Work out day/month order from the values themselves. '' when nothing settles it.
export function dateOrder(values) {
  let mdy = false, dmy = false;
  for (const v of values) { const m = /^\s*(\d{1,2})[/-](\d{1,2})[/-]\d{2,4}/.exec(v || ''); if (!m) continue; if (+m[1] > 12) dmy = true; if (+m[2] > 12) mdy = true; }
  return dmy && !mdy ? 'dmy' : mdy && !dmy ? 'mdy' : '';
}

// grid = parsed CSV rows. Finds the header row (Amazon puts notes above it).
export function readTable(grid) {
  let at = 0;
  for (let i = 0; i < Math.min(40, grid.length); i++) { const r = grid[i].map(low); if (r.includes('date/time') && r.includes('total')) { at = i; break; } }
  const headers = (grid[at] || []).map(x => String(x).trim());
  const preamble = grid.slice(0, at).map(r => r.join(' ')).join(' ');
  const cur = /amounts in ([A-Z]{3})/.exec(preamble);
  const rows = grid.slice(at + 1).map(r => Object.fromEntries(headers.map((k, i) => [k, String(r[i] ?? '').trim()])));
  return { headers, rows, currency: cur ? cur[1] : '' };
}

export function detectType(headers) {
  const have = new Set(headers.map(low));
  for (const k of ['amazon', 'shopifyOrders', 'shopifyPayouts', 'shopifyPayments', 'etsyStatement', 'etsyOrders', 'paypal', 'etsyItems']) if (TYPES[k].detect.every(x => have.has(x))) return k;
  return 'generic';
}
export function autoMap(type, headers) {
  const byLow = new Map(headers.map(x => [low(x), x]));
  return Object.fromEntries(TYPES[type].fields.map(f => [f.key, f.cands.map(c => byLow.get(low(c))).find(Boolean) || '']));
}
export const missingFields = (type, map) => TYPES[type].need.filter(k => !map[k]).map(k => TYPES[type].fields.find(f => f.key === k).label);

const MARKET = { 'amazon.com': 'US', 'amazon.co.uk': 'GB', 'amazon.de': 'DE', 'amazon.fr': 'FR', 'amazon.it': 'IT', 'amazon.es': 'ES', 'amazon.ca': 'CA', 'amazon.com.mx': 'MX', 'amazon.com.au': 'AU', 'amazon.co.jp': 'JP', 'amazon.nl': 'NL', 'amazon.se': 'SE', 'amazon.pl': 'PL', 'amazon.ae': 'AE', 'amazon.sa': 'SA', 'amazon.in': 'IN', 'amazon.sg': 'SG', 'amazon.com.be': 'BE', 'amazon.com.br': 'BR', 'amazon.com.tr': 'TR' };
let regions;
export function countryName(v) {
  const s = String(v ?? '').trim();
  if (!s) return 'Unknown';
  if (/^[A-Za-z]{2}$/.test(s)) { try { regions = regions || new Intl.DisplayNames(['en'], { type: 'region' }); return regions.of(s.toUpperCase()) || s.toUpperCase(); } catch (e) { return s.toUpperCase(); } }
  return s;
}

const rec = o => ({ kind: 'row', channel: '', orderId: '', date: '', country: '', currency: '', gross: 0, refund: 0, fee: 0, ship: 0, ads: 0, other: 0, lines: [], ...o });
const curOf = v => String(v || '').trim().toUpperCase().slice(0, 3);
const line = (sku, name, qty, amt) => ({ sku: String(sku || '').trim(), name: String(name || '').trim() || String(sku || '').trim() || 'Unnamed item', qty, amt });

// One file -> records, plus counts of rows left out and why.
export function normalize(file) {
  const { type, map, rows, currency: fileCur = '', channelName = '' } = file;
  const T = TYPES[type];
  const col = (r, k) => (map[k] ? r[map[k]] ?? '' : '');
  const n = (r, k) => amount(col(r, k));
  const order = file.dateOrder || dateOrder(rows.map(r => col(r, 'date'))) || 'mdy';
  const d = r => parseDate(col(r, 'date'), order);
  const out = [], skipped = {};
  const skip = why => { skipped[why] = (skipped[why] || 0) + 1; };
  const push = o => out.push(rec({ source: type, channel: channelName || T.channel, ...o }));

  if (type === 'shopifyOrders') {
    const groups = new Map();
    for (const r of rows) { const name = col(r, 'name'); if (!name) { skip('row without an order number'); continue; } if (!groups.has(name)) groups.set(name, []); groups.get(name).push(r); }
    for (const [name, list] of groups) {
      const head = list.find(r => col(r, 'total') !== '') || list[0];
      const status = low(col(head, 'status'));
      if (['voided', 'pending', 'expired', 'authorized'].includes(status)) { skip(`${status} order (no money received)`); continue; }
      const total = n(head, 'total'), taxes = n(head, 'taxes'), gross = total - taxes;
      const refunded = n(head, 'refunded');
      push({
        kind: 'order', orderId: name, date: d(head), currency: curOf(col(head, 'currency')), country: countryName(col(head, 'country') || col(head, 'country2')),
        gross, refund: total > 0 ? Math.min(gross, refunded * gross / total) : 0, total, payMethod: col(head, 'payMethod'),
        lines: list.filter(r => col(r, 'lineName') || col(r, 'sku')).map(r => line(col(r, 'sku'), col(r, 'lineName'), n(r, 'lineQty') || 1, n(r, 'linePrice') * (n(r, 'lineQty') || 1))),
      });
    }
  } else if (type === 'shopifyPayments') {
    for (const r of rows) {
      const t = low(col(r, 'type')), amt = n(r, 'amount'), fee = n(r, 'fee'), base = { kind: 'pay', date: d(r), orderId: col(r, 'order'), currency: curOf(col(r, 'currency')), fee };
      if (t === 'charge' || t === 'sale') push({ ...base, gross: amt });
      else if (t.includes('refund') || t.includes('chargeback') || t.includes('dispute')) push({ ...base, refund: -amt });
      else if (t.includes('payout') || t.includes('transfer') || t.includes('reserve')) skip('payout, transfer or reserve row');
      else if (t) push({ ...base, other: -amt });
      else skip('row without a type');
    }
  } else if (type === 'shopifyPayouts') {
    for (const r of rows) {
      if (!d(r)) { skip('row without a date'); continue; }
      push({ kind: 'summary', date: d(r), currency: curOf(col(r, 'currency')), gross: n(r, 'charges'), refund: Math.abs(n(r, 'refunds')), fee: Math.abs(n(r, 'fees')), other: -n(r, 'adjust') });
    }
  } else if (type === 'paypal') {
    for (const r of rows) {
      const t = low(col(r, 'type')), status = low(col(r, 'status')), gross = n(r, 'gross'), fee = -n(r, 'fee');
      if (status && !['completed', 'reversed', 'refunded', 'partially refunded'].includes(status)) { skip(`${status} PayPal row`); continue; }
      if (low(col(r, 'impact')) === 'memo') { skip('memo row'); continue; }
      if (/withdrawal|currency conversion|hold|release|authori|deposit|transfer|general credit card|debit card|reserve/.test(t)) { skip('withdrawal, conversion, hold or authorisation'); continue; }
      const base = { kind: 'pay', date: d(r), currency: curOf(col(r, 'currency')), txn: col(r, 'txn'), invoice: col(r, 'invoice') || col(r, 'custom'), country: col(r, 'country') ? countryName(col(r, 'country')) : '' };
      if (/chargeback fee|dispute fee/.test(t)) push({ ...base, fee: -gross + fee });
      else if (/refund|reversal|chargeback/.test(t)) push({ ...base, refund: -gross, fee });
      else if (gross > 0) {
        const tax = n(r, 'tax'), qty = n(r, 'qty') || 1, name = col(r, 'product');
        push({ ...base, gross: gross - tax, total: gross, fee, lines: name ? [line(col(r, 'sku'), name, qty, gross - tax)] : [] });
      } else skip('money you sent (a purchase, not a sale)');
    }
  } else if (type === 'etsyStatement') {
    for (const r of rows) {
      const t = low(col(r, 'type')), title = col(r, 'title'), text = low(title + ' ' + col(r, 'info'));
      const amt = n(r, 'amount'), fees = n(r, 'fees'), net = map.net ? n(r, 'net') : amt + fees;
      const oid = (/order\s*#\s*(\d+)/i.exec(title + ' ' + col(r, 'info')) || [])[1] || '';
      const base = { date: d(r), currency: curOf(col(r, 'currency')), orderId: oid };
      if (t === 'deposit' || t === 'payout') skip('deposit to your bank');
      else if (t === 'sale') push({ ...base, kind: 'pay', gross: amt, fee: -fees });
      else if (t === 'refund') push({ ...base, kind: 'pay', refund: -(amt || net) , fee: amt ? -fees : 0 });
      else if (t === 'tax') { if (/buyer/.test(text)) push({ ...base, kind: 'tax', gross: net }); else push({ ...base, kind: 'pay', fee: -net }); }
      else if (t === 'marketing' || /etsy ads|offsite ads/.test(text)) push({ ...base, kind: 'pay', ads: -net });
      else if (t === 'shipping' || /shipping label/.test(text)) push({ ...base, kind: 'pay', ship: -net });
      else if (t) push({ ...base, kind: 'pay', fee: -net });
      else skip('row without a type');
    }
  } else if (type === 'etsyOrders') {
    for (const r of rows) {
      const id = col(r, 'order'); if (!id) { skip('row without an order ID'); continue; }
      const gross = n(r, 'value') - n(r, 'discount') + n(r, 'shipping') - n(r, 'shipDiscount');
      push({ kind: 'order', orderId: id, date: d(r), currency: curOf(col(r, 'currency')), country: countryName(col(r, 'country')), gross, total: gross, units: n(r, 'qty') });
    }
  } else if (type === 'etsyItems') {
    const groups = new Map();
    for (const r of rows) { const id = col(r, 'order'); if (!id) { skip('row without an order ID'); continue; } if (!groups.has(id)) groups.set(id, []); groups.get(id).push(r); }
    for (const [id, list] of groups) {
      const lines = list.map(r => line(col(r, 'sku'), col(r, 'product'), n(r, 'qty') || 1, n(r, 'price') * (n(r, 'qty') || 1) - n(r, 'discount')));
      const h = list[0], gross = lines.reduce((a, l) => a + l.amt, 0) + n(h, 'shipping');
      push({ kind: 'items', orderId: id, date: d(h), currency: curOf(col(h, 'currency')), country: countryName(col(h, 'country')), gross, total: gross, lines });
    }
  } else if (type === 'amazon') {
    for (const r of rows) {
      const t = low(col(r, 'type')), desc = col(r, 'desc'), total = n(r, 'total');
      const date = d(r); if (!date) { skip('row without a date'); continue; }
      if (t === 'transfer') { skip('transfer to your bank'); continue; }
      const market = low(col(r, 'market'));
      const base = { date, currency: fileCur, orderId: col(r, 'order'), country: MARKET[market] ? countryName(MARKET[market]) : '' };
      const rev = n(r, 'sales') + n(r, 'shipCredit') + n(r, 'wrap') + n(r, 'promo');
      const fee = -(n(r, 'selling') + n(r, 'fba') + n(r, 'otherFee'));
      if (t === 'order') push({ ...base, gross: rev, fee, other: -n(r, 'other'), lines: [line(col(r, 'sku'), desc, n(r, 'qty') || 1, rev)] });
      else if (/refund|chargeback|a-to-z/.test(t)) push({ ...base, refund: -rev, fee, other: -n(r, 'other'), refundSku: col(r, 'sku') });
      else if (/advertising/i.test(desc) || /advertising/.test(t)) push({ ...base, ads: -total });
      else if (/shipping services/.test(t)) push({ ...base, ship: -total });
      else if (/fee|service|deal|coupon|lightning/.test(t)) push({ ...base, fee: -total });
      else push({ ...base, other: -total });
    }
  } else {
    for (const r of rows) {
      const date = d(r); if (!date) { skip('row without a readable date'); continue; }
      const amt = n(r, 'amount'), tax = n(r, 'tax'), refundCol = Math.abs(n(r, 'refund'));
      const gross = amt > 0 ? amt - tax : 0, refund = refundCol + (amt < 0 ? -amt : 0), qty = n(r, 'qty') || 1;
      const name = col(r, 'product'), sku = col(r, 'sku');
      push({ date, channel: col(r, 'channel') || channelName || 'Other', orderId: col(r, 'order'), currency: curOf(col(r, 'currency')), country: map.country ? countryName(col(r, 'country')) : '', gross, refund, fee: Math.abs(n(r, 'fee')), ship: Math.abs(n(r, 'shipCost')), lines: (name || sku) && gross ? [line(sku, name, qty, gross)] : [] });
    }
  }
  return { records: out, skipped };
}

const DAY = 864e5;
const orderKey = id => String(id || '').trim().replace(/^#/, '').toLowerCase();

// All files -> one list with no sale counted twice. opts.countUnmatched counts payment sales that match no order.
export function combine(files, opts = {}) {
  const parts = files.map(f => ({ file: f, ...normalize(f) }));
  const notes = [];
  const seen = new Set();
  const orders = new Map(); // channel|orderId -> record
  const out = [];
  const hasType = t => parts.some(p => p.file.type === t && p.records.length);
  let dupes = 0;

  // 1. the same rows uploaded twice
  for (const p of parts) {
    const local = [];
    const counts = new Map();
    p.records = p.records.filter(r => {
      let key;
      if (r.kind === 'order') key = `o|${r.source}|${orderKey(r.orderId)}`;
      else if (r.txn) key = 'p|' + r.txn;
      else {
        const base = 'r|' + JSON.stringify([r.source, r.date, r.orderId, r.currency, r.gross, r.refund, r.fee, r.ship, r.ads, r.other, r.lines.map(l => [l.sku, l.name, l.qty])]);
        const k = (counts.get(base) || 0) + 1; counts.set(base, k); key = base + '|' + k; // identical rows inside one file are kept
      }
      if (seen.has(key)) { dupes++; return false; }
      local.push(key); return true;
    });
    local.forEach(k => seen.add(k));
  }
  if (dupes) notes.push(`${dupes} row${dupes === 1 ? '' : 's'} appeared in more than one file and ${dupes === 1 ? 'was' : 'were'} counted once.`);

  // 2. orders files are the source of sales
  for (const p of parts) for (const r of p.records) if (r.kind === 'order') { orders.set(r.channel + '|' + orderKey(r.orderId), r); out.push(r); }
  for (const p of parts) for (const r of p.records) if (r.kind === 'items') {
    const o = orders.get(r.channel + '|' + orderKey(r.orderId));
    if (o) { if (!o.lines.length) o.lines = r.lines; }
    else { const x = { ...r, kind: 'order' }; orders.set(x.channel + '|' + orderKey(x.orderId), x); out.push(x); }
  }
  const shopOrders = [...orders.values()].filter(o => o.source === 'shopifyOrders');
  const etsyOrders = [...orders.values()].filter(o => o.source === 'etsyOrders' || o.source === 'etsyItems');

  // 3. payment files add fees to matching orders; their sale amounts are not counted again
  const payRefund = new Map();
  const stats = { matched: 0, unmatched: 0, unmatchedAmount: {} };
  const usedByPaypal = new Set();
  const matchPaypal = r => {
    const ref = orderKey(r.invoice);
    if (ref) { const hit = shopOrders.find(o => orderKey(o.orderId) === ref); if (hit) return hit; }
    if (!(r.gross > 0) || !r.date) return null;
    const t = Date.parse(r.date);
    return shopOrders.find(o => !usedByPaypal.has(o) && /paypal/i.test(o.payMethod || '') && (!o.currency || o.currency === r.currency) && Math.abs((o.total || 0) - r.total) < 0.005 && Math.abs(Date.parse(o.date) - t) <= 3 * DAY) || null;
  };
  const paypalRefundHit = r => {
    const ref = orderKey(r.invoice);
    return ref ? shopOrders.find(o => orderKey(o.orderId) === ref) : shopOrders.find(o => usedByPaypal.has(o) && o.refund > 0 && (!o.currency || o.currency === r.currency) && r.refund <= (o.total || 0) + 0.005);
  };
  const statementHasEtsy = hasType('etsyStatement');
  for (const p of parts) for (const r of p.records) {
    if (r.kind === 'order' || r.kind === 'items') continue;
    if (r.kind === 'summary') {
      if (hasType('shopifyPayments')) continue;
      if (shopOrders.length) out.push({ ...r, gross: 0, refund: 0 }); else out.push(r);
      continue;
    }
    if (r.kind === 'tax') { if (!etsyOrders.length) out.push({ ...r, kind: 'row' }); continue; }
    if (r.kind !== 'pay') { out.push(r); continue; }
    const pool = r.source === 'etsyStatement' ? etsyOrders : shopOrders;
    if (!pool.length || (!r.gross && !r.refund)) {
      const o = r.orderId && orders.get(r.channel + '|' + orderKey(r.orderId));
      if (o) { out.push({ ...r, gross: 0, refund: 0, date: r.date, country: r.country || o.country, orderId: o.orderId, attached: true }); } else out.push(r);
      continue;
    }
    let o = null;
    if (r.source === 'paypal') { o = r.gross > 0 ? matchPaypal(r) : paypalRefundHit(r); if (o && r.gross > 0) usedByPaypal.add(o); }
    else o = orders.get(r.channel + '|' + orderKey(r.orderId));
    if (o) {
      if (r.gross) stats.matched++;
      if (r.refund) payRefund.set(o, (payRefund.get(o) || 0) + r.refund);
      out.push({ ...r, gross: 0, refund: 0, lines: [], channel: o.channel, country: o.country, orderId: o.orderId, attached: true });
    } else {
      if (r.gross) { stats.unmatched++; const c = r.currency || '?'; stats.unmatchedAmount[c] = (stats.unmatchedAmount[c] || 0) + r.gross; }
      out.push(opts.countUnmatched ? r : { ...r, gross: 0, refund: 0, lines: [] });
    }
  }
  // The orders file's own refunded amount wins. Otherwise (Etsy has none) the payment refund is used, with tax taken out in proportion.
  for (const [o, v] of payRefund) if (!o.refund) o.refund = Math.min(o.gross, o.total > 0 ? v * o.gross / o.total : v);

  // what was used
  for (const p of parts) {
    const t = p.file.type, label = `${p.file.name} (${TYPES[t].label})`;
    let used = 'sales, refunds, fees and costs';
    if (t === 'shopifyOrders' || t === 'etsyOrders') used = 'sales, products and countries' + (t === 'shopifyOrders' ? ' and refunds' : '');
    else if (t === 'etsyItems') used = hasType('etsyOrders') ? 'product lines only' : 'sales and products';
    else if (t === 'shopifyPayments' && shopOrders.length) used = 'fees and refunds; sales come from the orders file';
    else if (t === 'paypal' && shopOrders.length) used = 'fees and refunds; sales matched to Shopify orders are not counted twice';
    else if (t === 'etsyStatement' && etsyOrders.length) used = 'fees, ads, labels and refunds; sales come from the orders file';
    else if (t === 'shopifyPayouts') used = hasType('shopifyPayments') ? 'not used: the transactions file is more detailed' : shopOrders.length ? 'fees and adjustments only' : 'sales, refunds and fees by payout date';
    notes.push(`${label}: used for ${used}.`);
    for (const [why, k] of Object.entries(p.skipped)) notes.push(`${p.file.name}: left out ${k} x ${why}.`);
  }
  if (hasType('shopifyPayments') && !shopOrders.length) notes.push('Shopify Payments amounts include any tax charged. Add the orders export to remove tax and see products.');
  if (statementHasEtsy && !etsyOrders.length) notes.push('Without an Etsy orders file there is no product or country detail for Etsy sales.');
  if (stats.unmatched) notes.push(`${stats.unmatched} payment sale${stats.unmatched === 1 ? '' : 's'} matched no order (${Object.entries(stats.unmatchedAmount).map(([c, v]) => `${v.toFixed(2)} ${c}`).join(', ')}). ${opts.countUnmatched ? 'Counted as extra sales, as you chose.' : 'Their fees are counted, the sales are not.'}`);
  return { records: out, notes, stats };
}

export const costKey = l => l.sku || l.name;
export function listProducts(records) {
  const m = new Map();
  for (const r of records) for (const l of r.lines) { const k = costKey(l), p = m.get(k) || { key: k, name: l.name, sku: l.sku, units: 0 }; p.units += l.qty; m.set(k, p); }
  return [...m.values()].sort((a, b) => b.units - a.units || a.name.localeCompare(b.name));
}

const zero = () => ({ gross: 0, refund: 0, cogs: 0, fee: 0, ship: 0, ads: 0, other: 0, fixed: 0, orders: 0, units: 0 });
const KEYS = ['gross', 'refund', 'cogs', 'fee', 'ship', 'ads', 'other', 'fixed', 'orders', 'units'];
export function derive(t) {
  const net = t.gross - t.refund;
  const contribution = net - t.cogs - t.fee - t.ship - t.other;
  const profit = contribution - t.ads - t.fixed;
  return { ...t, net, contribution, profit, margin: net > 0 ? profit / net : null, feeRate: t.gross > 0 ? t.fee / t.gross : null, refundRate: t.gross > 0 ? t.refund / t.gross : null, breakEvenRoas: contribution > 0 && net > 0 ? net / contribution : null, roas: t.ads > 0 ? net / t.ads : null, aov: t.orders ? t.gross / t.orders : null };
}
const monthList = (a, b) => {
  const out = []; let [y, m] = a.split('-').map(Number);
  for (let i = 0; i < 600; i++) { const s = `${y}-${String(m).padStart(2, '0')}`; if (s > b) break; out.push(s); if (++m > 12) { m = 1; y++; } }
  return out;
};

// records + the seller's costs -> every breakdown, in the report currency only.
export function compute(records, s) {
  const base = s.currency || 'USD', rates = s.rates || {};
  const rateOf = c => (!c || c === base ? 1 : (amount(rates[c]) > 0 ? amount(rates[c]) : 0));
  const inRange = m => m && (!s.from || m >= s.from) && (!s.to || m <= s.to);
  const used = [], excluded = {}, currencies = new Set();
  let undated = 0;
  for (const r of records) {
    const c = r.currency || base; currencies.add(c);
    const month = r.date.slice(0, 7);
    if (!month) { undated++; continue; }
    if (!inRange(month)) continue;
    const k = rateOf(c);
    if (!k) { const x = excluded[c] || (excluded[c] = { gross: 0, refund: 0, fee: 0, ship: 0, ads: 0, rows: 0 }); x.rows++; for (const f of ['gross', 'refund', 'fee', 'ship', 'ads']) x[f] += r[f]; continue; }
    used.push({ ...r, month, cur: c, rate: k, gross: r.gross * k, refund: r.refund * k, fee: r.fee * k, ship: r.ship * k, ads: r.ads * k, other: r.other * k, lines: r.lines.map(l => ({ ...l, amt: l.amt * k })) });
  }
  const months = used.length ? monthList(used.reduce((a, r) => (r.month < a ? r.month : a), '9999'), used.reduce((a, r) => (r.month > a ? r.month : a), '0000')) : [];
  const byMonth = new Map(months.map(m => [m, zero()])), byChannel = new Map(), byCountry = new Map(), byProduct = new Map();
  const total = zero();
  const bucket = (map, key) => map.get(key) || (map.set(key, zero()), map.get(key));
  const perOrder = Math.max(0, amount(s.shipPerOrder)), pct = Math.max(0, amount(s.cogsPct)) / 100;
  const orderSeen = new Set();
  const missing = new Set(); let noDetailSales = 0;
  const costs = s.costs || {};
  const unitCost = l => { const v = costs[costKey(l)]; return v !== undefined && String(v).trim() !== '' ? amount(v) : null; };
  const skuInfo = new Map(); // for Amazon refunds, which name the SKU only

  for (const r of used) {
    const x = { ...zero(), gross: r.gross, refund: r.refund, fee: r.fee, ship: r.ship, ads: r.ads, other: r.other };
    const isSale = r.gross > 0 && r.kind !== 'summary' && !r.attached;
    if (isSale) {
      const id = r.orderId ? r.channel + '|' + orderKey(r.orderId) : '';
      if (!id || !orderSeen.has(id)) { x.orders = 1; if (id) orderSeen.add(id); x.ship += perOrder; }
    }
    const share = r.gross > 0 ? Math.min(1, r.refund / r.gross) : 0;
    const sumAmt = r.lines.reduce((a, l) => a + Math.max(0, l.amt), 0), sumQty = r.lines.reduce((a, l) => a + l.qty, 0) || 1;
    const lineParts = r.lines.map(l => {
      const w = sumAmt > 0 ? Math.max(0, l.amt) / sumAmt : l.qty / sumQty;
      const uc = unitCost(l);
      let cogs = uc != null ? uc * l.qty : pct * r.gross * w;
      if (uc == null && !pct) missing.add(costKey(l));
      if (s.restock && share) cogs *= 1 - share;
      x.cogs += cogs; x.units += l.qty;
      return { l, w, cogs, uc };
    });
    if (!r.lines.length && r.gross > 0 && !r.attached) {
      x.units += r.units || 0;
      if (pct) x.cogs += pct * r.gross * (s.restock ? 1 - share : 1); else noDetailSales += r.gross;
    }
    // Amazon refunds arrive as separate rows: give the product its refund, and its cost back if restocked.
    if (r.refundSku && skuInfo.has(r.refundSku)) {
      const info = skuInfo.get(r.refundSku), p = byProduct.get(info.key);
      p.refund += r.refund; p.fee += r.fee;
      if (s.restock && info.price > 0) { const back = info.unit * Math.min(1, r.refund / info.price); x.cogs -= back; p.cogs -= back; }
    }
    for (const b of [total, bucket(byMonth, r.month), bucket(byChannel, r.channel || 'Other'), bucket(byCountry, r.country || 'Unknown')]) for (const k of KEYS) b[k] += x[k];
    for (const { l, w, cogs, uc } of lineParts) {
      const key = costKey(l);
      let p = byProduct.get(key); if (!p) byProduct.set(key, p = { key, name: l.name, sku: l.sku, ...zero(), unit: uc });
      p.gross += r.gross * w; p.refund += r.refund * w; p.fee += r.fee * w; p.ship += x.ship * w; p.cogs += cogs; p.units += l.qty; p.orders += 1; p.other += r.other * w;
      if (l.sku) skuInfo.set(l.sku, { key, unit: cogs / (l.qty || 1), price: (r.gross * w) / (l.qty || 1) });
    }
  }
  // Fees on a matched payment row belong to that order's products.
  const orderLines = new Map();
  for (const r of used) if (r.lines.length && r.orderId) orderLines.set(r.channel + '|' + orderKey(r.orderId), r);
  for (const r of used) {
    if (!r.attached || !r.fee) continue;
    const o = orderLines.get(r.channel + '|' + orderKey(r.orderId)); if (!o) continue;
    const sum = o.lines.reduce((a, l) => a + Math.max(0, l.amt), 0);
    for (const l of o.lines) byProduct.get(costKey(l)).fee += r.fee * (sum > 0 ? Math.max(0, l.amt) / sum : 1 / o.lines.length);
  }

  // costs you typed in
  const spread = (field, v, month, channelRow) => {
    if (month) { const b = byMonth.get(month); if (!b) return 0; b[field] += v; }
    else if (months.length) for (const m of months) byMonth.get(m)[field] += v / months.length;
    total[field] += v; return v;
  };
  const adsByName = new Map();
  for (const [name, b] of byChannel) if (b.ads) adsByName.set(name + ' (from your files)', b.ads);
  for (const a of s.ads || []) {
    const v = amount(a.amount); if (!v) continue;
    const k = rateOf(a.currency || base); if (!k) continue;
    const got = spread('ads', v * k, a.month || '');
    if (got) adsByName.set(a.channel || 'Advertising', (adsByName.get(a.channel || 'Advertising') || 0) + got);
  }
  const fixedList = [];
  for (const f of s.fixed || []) {
    const v = amount(f.amount); if (!v) continue;
    const k = rateOf(f.currency || base); if (!k || !months.length) continue;
    const sum = f.per === 'once' ? v * k : v * k * months.length;
    spread('fixed', sum, '');
    fixedList.push({ name: f.name || 'Other expense', per: f.per === 'once' ? 'once' : 'month', amount: v * k, total: sum });
  }
  const extraShip = Math.max(0, amount(s.shipExtra));
  if (extraShip && months.length) spread('ship', extraShip, '');

  const rows = m => [...m.entries()].map(([name, t]) => ({ name, ...derive(t) }));
  const products = [...byProduct.values()].map(p => ({ ...derive(p), key: p.key, name: p.name, sku: p.sku, costKnown: p.unit != null || pct > 0 })).sort((a, b) => b.profit - a.profit);
  const t = derive(total);
  const monthly = t.fixed && months.length ? t.fixed / months.length : 0;
  const perOrderAfterAds = t.orders ? (t.contribution - t.ads) / t.orders : 0;
  return {
    currency: base, months, total: t,
    byMonth: rows(byMonth), byChannel: rows(byChannel).sort((a, b) => b.net - a.net), byCountry: rows(byCountry).sort((a, b) => b.net - a.net), products,
    adsByName: [...adsByName.entries()], fixedList,
    ordersToCoverFixed: monthly && perOrderAfterAds > 0 ? Math.ceil(monthly / perOrderAfterAds) : null,
    excluded, currencies: [...currencies].sort(), missingCost: [...missing], noDetailSales, undated, used,
  };
}

// Product cost list: any CSV with a SKU or product column and a cost column.
export function parseCosts(grid) {
  const head = (grid[0] || []).map(low);
  const find = (...names) => head.findIndex(x => names.includes(x));
  let k = find('sku', 'lineitem sku', 'variant sku'), n = find('product', 'name', 'title', 'item', 'lineitem name', 'product name', 'item name');
  let c = find('cost', 'unit cost', 'cost per item', 'cogs', 'cost price');
  let start = 1;
  if (c < 0 && grid[0] && grid[0].length >= 2 && /\d/.test(grid[0][1])) { k = 0; c = 1; n = -1; start = 0; }
  if (c < 0 || (k < 0 && n < 0)) return null;
  const out = {};
  for (const r of grid.slice(start)) {
    const cost = String(r[c] ?? '').trim(); if (!cost) continue;
    for (const i of [k, n]) if (i >= 0 && String(r[i] ?? '').trim()) out[String(r[i]).trim()] = String(amount(cost));
  }
  return out;
}
