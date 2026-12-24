// Discount math in whole cents, and a CSV price changer that touches only the price cells. Pure, tested in Node.
import { cents, plain, endPrice } from './xh-lib.js';
import { classifyHeader } from '../shopify-calc-lib.js';

const pct = (c, p) => Math.round(c * p / 100), num = (v, d = 0) => { const n = Number(String(v ?? '').replace(',', '.').trim()); return String(v ?? '').trim() !== '' && Number.isFinite(n) ? n : d; };
export const KINDS = [['percent', 'Percent off'], ['amount', 'Amount off the order'], ['each', 'Amount off each item'], ['fixed', 'New fixed price'], ['bxgy', 'Buy X, get Y'], ['tiers', 'Quantity tiers'], ['ship', 'Free shipping from an amount'], ['stack', 'Several codes together']];
export const newOffer = (k = 'percent') => ({ k, pct: '15', amt: '10', price: '40', buy: '2', get: '1', off: '100', tiers: [{ q: '2', p: '10' }, { q: '3', p: '15' }, { q: '5', p: '20' }], min: '75', stack: [{ t: 'item', v: '10' }, { t: 'pct', v: '10' }, { t: 'amt', v: '5' }] });
export function offerName(o) {
  const m = v => '$' + plain(cents(v) || 0).replace(/\.00$/, ''); switch (o.k) { case 'percent': return `${num(o.pct)}% off`; case 'amount': return `${m(o.amt)} off the order`; case 'each': return `${m(o.amt)} off each item`; case 'fixed': return `Price ${m(o.price)}`; case 'bxgy': return `Buy ${num(o.buy)}, get ${num(o.get)}${num(o.off) >= 100 ? ' free' : ` at ${num(o.off)}% off`}`; case 'tiers': return 'Quantity tiers'; case 'ship': return `Free shipping from ${m(o.min)}`; }
  return `${o.stack.length} codes together`;
}
// the inputs as numbers, with plain messages for what cannot be read
export function readBase(b) {
  const err = {}, money = (k, req) => { const v = cents(b[k] === '' || b[k] === undefined ? (req ? '' : '0') : b[k]); if (!Number.isFinite(v)) err[k] = req && !String(b[k] || '').trim() ? 'Enter a price.' : 'Use a number such as 24.90.'; else if (v < 0) err[k] = 'Use 0 or more.'; return Number.isFinite(v) && v > 0 ? v : 0; }, P = (k, max) => { const n = num(b[k], NaN), t = String(b[k] ?? '').trim(); if (t && !(n >= 0 && n <= max)) err[k] = `Use a number from 0 to ${max}.`; return n >= 0 && n <= max ? n : 0; };
  const r = { price: money('price', true), cost: money('cost'), charged: money('charged'), ship: money('ship'), feeP: P('feeP', 50), feeF: money('feeF'), other: money('other'), qty: Math.floor(num(b.qty, NaN)), orders: Math.floor(num(b.orders, NaN)), floor: P('floor', 90) };
  if (!(r.qty >= 1 && r.qty <= 10000)) { err.qty = 'Use a whole number from 1.'; r.qty = 1; } if (!(r.orders >= 1 && r.orders <= 1e7)) { err.orders = 'Use a whole number from 1.'; r.orders = 100; } if (!err.price && !r.price) err.price = 'Enter a price above 0.';
  return { v: r, err };
}
// one order. steps explain how the discount was reached
export function order(v, o) {
  const sub = v.price * v.qty, steps = [], warn = []; let item = 0, ord = 0, ship = v.charged; const take = (l, c) => { if (c > 0) steps.push([l, c]); };
  const K = o ? o.k : ''; const p100 = x => Math.min(100, Math.max(0, num(x)));
  if (K === 'percent') { item = pct(v.price, p100(o.pct)) * v.qty; take(`${p100(o.pct)}% off ${v.qty === 1 ? 'the item' : 'each item'}`, item); }
  if (K === 'each') { item = Math.min(v.price, Math.max(0, cents(o.amt) || 0)) * v.qty; take('Amount off each item', item); }
  if (K === 'fixed') { const np = Math.max(0, cents(o.price) || 0); if (np >= v.price) warn.push('The fixed price is not lower than your price, so there is no discount.'); item = Math.max(0, v.price - np) * v.qty; take('Down to the fixed price', item); }
  if (K === 'amount') { ord = Math.min(sub, Math.max(0, cents(o.amt) || 0)); take('Amount off the order', ord); }
  if (K === 'bxgy') { const b = Math.max(1, Math.floor(num(o.buy, 1))), g = Math.max(1, Math.floor(num(o.get, 1))), sets = Math.floor(v.qty / (b + g)); if (!sets) warn.push(`The order has ${v.qty} ${v.qty === 1 ? 'item' : 'items'}. This offer needs ${b + g}, so nothing is taken off. Raise the items per order.`); item = pct(v.price, p100(o.off)) * sets * g; take(`${sets * g} ${sets * g === 1 ? 'item' : 'items'} at ${p100(o.off)}% off`, item); }
  if (K === 'tiers') { const t = o.tiers.map(x => ({ q: Math.floor(num(x.q, NaN)), p: p100(x.p) })).filter(x => x.q >= 1).sort((a, b) => a.q - b.q), hit = t.filter(x => x.q <= v.qty).pop(); if (!hit) warn.push(t.length ? `The first tier starts at ${t[0].q} items. This order has ${v.qty}.` : 'Add at least one tier.'); else { item = pct(v.price, hit.p) * v.qty; take(`${hit.p}% off for ${hit.q} or more`, item); } }
  if (K === 'stack') {
    let unit = v.price; for (const c of o.stack.filter(x => x.t === 'item')) { const d = pct(unit, p100(c.v)); unit -= d; take(`${p100(c.v)}% off each item`, d * v.qty); item += d * v.qty; }
    const s = sub - item; let left = s; for (const c of o.stack.filter(x => x.t === 'pct')) { const d = Math.min(left, pct(s, p100(c.v))); left -= d; take(`${p100(c.v)}% off the order`, d); }
    for (const c of o.stack.filter(x => x.t === 'amt')) { const d = Math.min(left, Math.max(0, cents(c.v) || 0)); left -= d; take('Amount off the order', d); } ord = s - left;
    if (o.stack.some(x => x.t === 'ship') && ship) { take('Free shipping', ship); ship = 0; }
    if (o.stack.filter(x => x.t === 'item').length > 1) warn.push('More than one product discount on the same item needs the Shopify Plus plan.'); if (o.stack.filter(x => x.t !== 'ship').length > 5) warn.push('A shopper can use up to 5 product or order codes, plus 1 shipping code.');
  }
  if (K === 'ship') { const min = Math.max(0, cents(o.min) || 0); if (sub >= min) { if (!ship) warn.push('You already charge nothing for shipping, so this changes nothing. Enter what the customer pays for shipping now.'); take('Free shipping', ship); ship = 0; } else warn.push(`This order is ${plain(min - sub)} below the amount for free shipping.`); }
  const paid = sub - item - ord, rev = paid + ship, fee = rev > 0 ? pct(rev, v.feeP) + v.feeF : 0, goods = v.cost * v.qty, profit = rev - fee - goods - v.ship - v.other;
  return { sub, off: item + ord, shipOff: v.charged - ship, paid, ship, rev, fee, goods, shipCost: v.ship, other: v.other, profit, margin: rev > 0 ? profit / rev * 100 : null, steps, warn };
}
// lowest item price that still leaves the wanted margin, and the discount this is
export function lowest(v) { const ok = p => { const r = order({ ...v, price: p }); return r.profit >= 0 && (r.rev > 0 ? r.profit / r.rev * 100 >= v.floor - 1e-9 : false); }; if (!ok(v.price)) return null; let lo = 0, hi = v.price; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (ok(m)) hi = m; else lo = m; } return { price: hi, pct: Math.floor((v.price - hi) / v.price * 1000) / 10 }; }
export function compare(v, o) { const a = order(v), b = order(v, o), need = b.profit > 0 && a.profit > 0 ? Math.ceil(v.orders * a.profit / b.profit - 1e-9) : null; return { a, b, need, extra: need === null ? null : need - v.orders, low: lowest(v) }; }
export function salePrice(price, how, val, end, dir) { const c = cents(price), n = how === 'amt' ? c - (cents(val) || 0) : c - pct(c, Math.min(100, Math.max(0, num(val)))); if (!Number.isFinite(c)) return null; const p = Math.max(0, endPrice(Math.max(0, n), end, dir)); return { price: p, compare: c, off: c ? Math.round((c - p) / c * 1000) / 10 : 0 }; }

// ================================================================ product CSV
// Reads a CSV and keeps the place of every cell, so a change can be written into the original text
export function scan(text) {
  const n = text.length, A = [], B = [], R = [], E = []; let i = text.charCodeAt(0) === 0xFEFF ? 1 : 0; const eol = /\r\n/.test(text.slice(0, 100000)) ? '\r\n' : '\n'; let bad = 0;
  while (i < n) {
    R.push(A.length); for (;;) { const a = i; if (text.charCodeAt(i) === 34) { i++; for (;;) { const q = text.indexOf('"', i); if (q < 0) { bad = R.length; i = n; break; } if (text.charCodeAt(q + 1) === 34) { i = q + 2; continue; } i = q + 1; break; } } let c; while (i < n && (c = text.charCodeAt(i)) !== 44 && c !== 10 && c !== 13) i++; A.push(a); B.push(i); if (i < n && text.charCodeAt(i) === 44) { i++; if (i === n) { A.push(i); B.push(i); break; } continue; } break; }
    E.push(i); if (text.charCodeAt(i) === 13) i++; if (text.charCodeAt(i) === 10) i++;
  }
  R.push(A.length); const rows = E.length, width = r => R[r + 1] - R[r], get = (r, c) => { const k = R[r] + c; if (c < 0 || k >= R[r + 1]) return ''; const s = text.slice(A[k], B[k]); return s[0] === '"' ? s.slice(1, s.endsWith('"') && s.length > 1 ? -1 : undefined).replace(/""/g, '"') : s; };
  return { text, rows, width, get, span: (r, c) => [A[R[r] + c], B[R[r] + c]], end: r => E[r], eol, bad };
}
const cell = v => { const s = String(v); return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
export function openCsv(text) {
  if (!text.trim()) return { error: 'The file is empty.' }; const s = scan(text); if (s.bad) return { error: `A quoted cell that starts in row ${s.bad} is never closed. Export the file from Shopify again, or fix the quote.` };
  const col = {}, heads = []; for (let c = 0; c < s.width(0); c++) { const raw = s.get(0, c), k = classifyHeader(raw); heads.push(raw); if (k && col[k.field] === undefined) col[k.field] = c; }
  if (col.handle === undefined) return { error: heads.length === 1 && /[;\t]/.test(heads[0]) ? 'The columns are not split by commas. Export the file from Shopify again, or save it as CSV (comma delimited).' : 'There is no URL handle column. Open a product CSV that was exported from Shopify.' }; if (col.price === undefined) return { error: 'There is no Price column in this file.' };
  const items = [], prod = new Map(); let p = null, blank = 0;
  for (let r = 1; r < s.rows; r++) {
    if (s.width(r) === 1 && !s.get(r, 0)) { blank++; continue; } const h = s.get(r, col.handle).trim(); if (h && (!p || p.h !== h)) { p = prod.get(h) || null; if (!p) { p = { h, title: '', vendor: '', type: '', tags: '', collection: '', rows: [] }; prod.set(h, p); } } if (!p) continue;
    for (const k of ['title', 'vendor', 'type', 'tags', 'collection']) if (!p[k] && col[k] !== undefined) p[k] = s.get(r, col[k]).trim(); p.rows.push(r);
    const raw = s.get(r, col.price).trim(); if (!raw) continue; const price = cents(raw), opts = [1, 2, 3].map(k => (col[`opt${k}v`] === undefined ? '' : s.get(r, col[`opt${k}v`]).trim())).filter(x => x && x !== 'Default Title').join(' / ');
    items.push({ r, p, opts, price, raw, cmp: col.compare === undefined ? NaN : cents(s.get(r, col.compare)), cost: col.cost === undefined ? NaN : cents(s.get(r, col.cost)) });
  }
  if (!items.length) return { error: 'No row in this file has a price.' };
  const uniq = k => [...new Set([...prod.values()].map(x => x[k]).filter(Boolean))].sort((a, b) => a.localeCompare(b)), tags = [...new Set([...prod.values()].flatMap(x => x.tags.split(',').map(t => t.trim()).filter(Boolean)))].sort((a, b) => a.localeCompare(b));
  return { s, col, heads, items, prod, vendors: uniq('vendor'), types: uniq('type'), tags, market: heads.filter(x => /^(compare-at )?price \/ /i.test(x)).length, blank };
}
export const newRule = () => ({ act: 'sale', how: 'pct', val: '20', from: 'high', end: '', dir: 'near', floor: 'cost', margin: '0', nocost: 'skip', vendor: '', type: '', tag: '', coll: '', title: '' });
export function plan(f, o) {
  const out = [], n = num(o.val, NaN), has = (a, b) => a.toLowerCase().includes(b.trim().toLowerCase()), sum = { change: 0, same: 0, cost: 0, nocost: 0, bad: 0, filtered: 0 };
  if (o.act !== 'end' && !(n >= 0) ) return { out, sum, error: 'Enter how much to change the price, for example 20.' }; if (o.act !== 'end' && o.how === 'pct' && n > (o.act === 'up' ? 1000 : 100)) return { out, sum, error: 'A discount can be up to 100 percent.' };
  for (const x of f.items) {
    const p = x.p; if ((o.vendor && p.vendor !== o.vendor) || (o.type && p.type !== o.type) || (o.tag && !p.tags.split(',').some(t => t.trim().toLowerCase() === o.tag.toLowerCase())) || (o.coll.trim() && !has(p.collection, o.coll)) || (o.title.trim() && !has(p.title || p.h, o.title))) { sum.filtered++; continue; }
    const row = { x, np: x.price, nc: x.cmp, why: '' }; out.push(row); if (!Number.isFinite(x.price)) { row.why = `"${x.raw}" is not a price`; sum.bad++; continue; }
    const onSale = x.cmp > x.price;
    if (o.act === 'end') { if (!onSale) { row.why = 'Not on sale'; sum.same++; continue; } row.np = x.cmp; row.nc = NaN; sum.change++; row.ch = 1; continue; }
    const base = o.act === 'sale' && o.from === 'high' && onSale ? x.cmp : x.price, d = o.how === 'pct' ? pct(base, n) : cents(o.val), want = o.act === 'up' ? base + d : base - d; let np = Math.max(0, endPrice(Math.max(0, want), o.end, o.dir));
    if (o.act === 'sale' && np > base) np = endPrice(Math.max(0, want), o.end, 'down');
    const known = Number.isFinite(x.cost) && x.cost > 0;
    if (np < x.price || o.act === 'sale') {
      if (!known && o.nocost === 'skip') { row.why = 'No cost in the file'; sum.nocost++; continue; }
      if (known) { const m = Math.min(95, Math.max(0, num(o.margin))), min = Math.ceil(x.cost / (1 - m / 100) - 1e-9); if (np < min) { if (o.floor === 'skip' || min >= base) { row.why = min > x.cost ? 'Below your lowest margin' : 'Below cost'; sum.cost++; continue; } np = o.end ? endPrice(min, o.end, 'up') : min; if (np >= base) { row.why = 'Below cost'; sum.cost++; continue; } row.note = 'Raised to your lowest price'; } }
    }
    if (np <= 0) { row.why = 'The price would be 0'; sum.bad++; continue; }
    row.np = np; row.nc = o.act === 'sale' ? (np < base ? base : x.cmp) : onSale && x.cmp > np ? x.cmp : NaN; if (o.act !== 'sale' && !Number.isFinite(x.cmp)) row.nc = NaN;
    if (row.np === x.price && (row.nc === x.cmp || (Number.isNaN(row.nc) && Number.isNaN(x.cmp)))) { row.why = 'No change'; sum.same++; continue; } row.ch = 1; sum.change++;
  }
  return { out, sum };
}
const cmpHead = f => (/^variant /i.test(f.heads[f.col.price]) ? 'Variant Compare At Price' : 'Compare-at price');
// the whole file, with only the changed cells different
export function fullFile(f, pl) {
  const { s, col } = f, ed = [], add = col.compare === undefined, by = new Map(pl.out.filter(x => x.ch).map(x => [x.x.r, x])), put = (r, c, v) => { const [a, b] = s.span(r, c); ed.push([a, b, s.text[a] === '"' ? `"${v}"` : v]); };
  if (add) ed.push([s.end(0), s.end(0), ',' + cmpHead(f)]);
  for (let r = 1; r < s.rows; r++) { const x = by.get(r); if (x) { put(r, col.price, plain(x.np)); if (!add) { if (col.compare < s.width(r)) put(r, col.compare, Number.isFinite(x.nc) ? plain(x.nc) : ''); else if (Number.isFinite(x.nc)) ed.push([s.end(r), s.end(r), ','.repeat(col.compare - s.width(r) + 1) + plain(x.nc)]); } } if (add && !(s.width(r) === 1 && !s.get(r, 0))) ed.push([s.end(r), s.end(r), ','.repeat(Math.max(1, f.heads.length - s.width(r) + 1)) + (x && Number.isFinite(x.nc) ? plain(x.nc) : '')]); }
  ed.sort((a, b) => a[0] - b[0]); const out = []; let at = 0; for (const [a, b, v] of ed) { out.push(s.text.slice(at, a), v); at = b; } out.push(s.text.slice(at)); return out.join('');
}
// a small file with prices only, for the changed products. old: true gives the way back
export function smallFile(f, pl, old) {
  const { s, col } = f, by = new Map(pl.out.filter(x => x.ch).map(x => [x.x.r, x])), prods = new Set([...by.values()].map(x => x.x.p)), itemAt = new Map(f.items.map(x => [x.r, x])), keys = ['handle', 'title', 'opt1n', 'opt1v', 'optlink1', 'opt2n', 'opt2v', 'optlink2', 'opt3n', 'opt3v', 'optlink3'].filter(k => col[k] !== undefined);
  const rows = [[...keys.map(k => f.heads[col[k]]), f.heads[col.price], col.compare === undefined ? cmpHead(f) : f.heads[col.compare]]], m = v => (Number.isFinite(v) ? plain(v) : '');
  for (const p of f.prod.values()) { if (!prods.has(p)) continue; let first = true; for (const r of p.rows) { const x = itemAt.get(r); if (!x) continue; const q = by.get(r), a = keys.map(k => s.get(r, col[k])); if (first && col.title !== undefined && !a[keys.indexOf('title')]) a[keys.indexOf('title')] = p.title; first = false; rows.push([...a, old || !q ? x.raw : m(q.np), old || !q ? m(x.cmp) : m(q.nc)]); } }
  return rows.map(r => r.map(cell).join(',')).join('\n') + '\n';
}
export const SAMPLE = `Title,URL handle,Description,Vendor,Type,Tags,Collection,Status,SKU,Option1 name,Option1 value,Price,Compare-at price,Cost per item,Product image URL
Linen Shirt,linen-shirt,"<p>Light, breathable linen.</p>",Example Studio,Shirts,"linen, summer",Summer,active,LIN-S,Size,S,48.00,,19.50,https://example.com/shirt.jpg
,linen-shirt,,,,,,,LIN-M,Size,M,48.00,,19.50,
,linen-shirt,,,,,,,LIN-L,Size,L,48.00,,19.50,
Canvas Tote,canvas-tote,<p>Holds a week of groceries.</p>,Example Studio,Bags,"cotton, summer",Summer,active,TOTE-1,Title,Default Title,22.00,28.00,9.00,
Wool Scarf,wool-scarf,<p>Soft lambswool.</p>,North Example,Scarves,"wool, winter",Winter,active,SCARF-G,Color,Gray,35.00,,24.00,
,wool-scarf,,,,,,,SCARF-N,Color,Navy,35.00,,31.00,
Desk Lamp,desk-lamp,<p>Warm light with a dimmer.</p>,North Example,Lighting,home,Home,active,LAMP-1,Title,Default Title,64.00,,,
`;
