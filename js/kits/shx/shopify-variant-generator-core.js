// Variant generator: combinations, SKU patterns, price and weight rules, and the product CSV. Pure, tested in Node.
import { cents, plain, slugify } from './xh-lib.js';
import { scan } from './shopify-discount-calculator-core.js';
import { classifyHeader } from '../shopify-calc-lib.js';

export const MAX = 2048, SEP = '\u0001', UNITS = { g: 1, kg: 1000, oz: 28.349523125, lb: 453.59237 };
const SIZES = { 'extra small': 'XS', small: 'S', medium: 'M', large: 'L', 'extra large': 'XL', 'one size': 'OS', 'xx-large': 'XXL', '2x-large': '2XL', '3x-large': '3XL' };
// short code of a value: Red -> RED, Navy Blue -> NBL, Extra Large -> XL, 10.5 -> 10.5
export function autoCode(v) { const t = String(v).normalize('NFKD').replace(/[\u0300-\u036f]/g, '').trim(), k = t.toLowerCase(); if (SIZES[k]) return SIZES[k]; const c = t.replace(/[^\w.\s-]/g, '').trim(); if (/^[\w.-]{1,4}$/.test(c) || /^[\d.]+$/.test(c)) return c.toUpperCase(); const w = c.split(/[\s_-]+/).filter(Boolean); return (w.length > 1 ? w[0][0] + (w[1].length > 1 ? w[1].slice(0, 2) : w[1]) + (w[2] ? w[2][0] : '') : (w[0] || '').slice(0, 3)).toUpperCase(); }
export function setCodes(vals) { const seen = new Set(vals.filter(x => x.own).map(x => x.code)); for (const x of vals) { if (x.own) continue; const b = autoCode(x.v) || 'V'; let c = b, k = 2; while (seen.has(c)) c = b + k++; seen.add(c); x.code = c; } return vals; }
// text from a spreadsheet column, or a list with commas, semicolons, bars or slashes between spaces -> values
export function readValues(t) { const s = String(t), parts = /\n/.test(s.trim()) ? s.split(/\r?\n/).map(x => x.split('\t')[0]) : s.split(/[,;|\t]|\s\/\s/), seen = new Set(), out = []; for (const p of parts) { const v = p.trim().replace(/^"|"$/g, '').replace(/\s+/g, ' '); if (v && !seen.has(v.toLowerCase())) { seen.add(v.toLowerCase()); out.push(v); } } return out; }
export const mkVal = v => ({ v, code: '', price: '', weight: '', img: '' });
export const mkProduct = (o = {}) => ({ title: 'New product', handle: '', vendor: '', type: '', tags: '', desc: '', status: 'draft', price: '20.00', compare: '', cost: '', weight: '', unit: 'g', qty: '0', track: true, policy: 'deny', ship: true, tax: true, sku: '{product}-{1}-{2}-{3}', barcode: 'blank', bstart: '1', options: [], rules: [], edits: {}, off: {}, ...o });
const V = (v, x = {}) => ({ ...mkVal(v), ...x });
export const sample = () => { const p = mkProduct({ title: 'Everyday Tee', vendor: 'Example Studio', type: 'T-Shirts', price: '24.00', cost: '8.50', weight: '180', qty: '10', options: [{ name: 'Size', vals: ['S', 'M', 'L', 'XL'].map(v => V(v)) }, { name: 'Color', vals: [V('Black'), V('White'), V('Navy Blue')] }] }); p.options[0].vals[3].price = '+2'; p.options[0].vals[3].weight = '+20'; p.rules = [{ a: ['XL', 'White', ''] }]; p.options.forEach(o => setCodes(o.vals)); return p; };
export const handleOf = p => slugify(p.handle || p.title) || 'product';

// a rule on a value: '' | +5 | -5 | +10% | =30
export function readRule(t) { const s = String(t ?? '').replace(/[$\u20ac\u00a3\s]/g, ''); if (!s) return null; const m = /^([+=-]?)(\d+(?:[.,]\d+)?)(%?)$/.exec(s); if (!m || (m[1] === '=' && m[3])) return { bad: true }; return { op: m[1] || '+', n: Number(m[2].replace(',', '.')), pc: !!m[3] }; }
const apply = (cur, base, r, k) => (!r || r.bad ? cur : r.op === '=' ? Math.round(r.n * k) : cur + (r.op === '-' ? -1 : 1) * (r.pc ? Math.round(base * r.n / 100) : Math.round(r.n * k)));
const clean = s => s.replace(/([-_./ ])[-_./ ]*(?=\1)/g, '').replace(/([-_.])\1+/g, '$1').replace(/^[-_./ ]+|[-_./ ]+$/g, '');
export function sku(pattern, x) {
  const n = String(x.n), t = String(pattern).replace(/\{(product|vendor|type|title|n(?::\d)?|[123]|v[123])\}/gi, (_, k) => { k = k.toLowerCase(); if (k === 'n') return n; if (k.startsWith('n:')) return n.padStart(Number(k[2]), '0'); if (k === 'product' || k === 'title') return autoCode(x.p.title); if (k === 'vendor') return autoCode(x.p.vendor || ''); if (k === 'type') return autoCode(x.p.type || ''); if (k[0] === 'v') return slugify(x.vals[k[1] - 1] ?? '').toUpperCase(); return x.codes[k - 1] ?? ''; });
  return clean(t);
}
// 13 digits that start with 2: the range GS1 keeps for use inside a company. Never a real product number
export const checkDigit = d => String((10 - [...d].reduce((s, c, i) => s + Number(c) * (i % 2 ? 3 : 1), 0) % 10) % 10);
export const internalCode = n => { const d = '200' + String(n).padStart(9, '0').slice(-9); return d + checkDigit(d); };
export const keyOf = vals => vals.map(v => String(v).trim().toLowerCase()).join(SEP);
const live = p => p.options.filter(o => o.name.trim() && o.vals.length);
export const countOf = p => live(p).reduce((a, o) => a * o.vals.length, live(p).length ? 1 : 0);
const cut = (p, vals) => p.rules.some(r => r.a.some(x => x) && r.a.every((x, i) => !x || String(vals[i] ?? '').toLowerCase() === x.toLowerCase()));
// all variants of one product. n: running number of the whole file
export function build(p, start = 1) {
  const os = live(p), total = countOf(p); if (!os.length || total > 20000) return { rows: [], total, next: start }; const base = cents(p.price), w0 = p.weight === '' ? NaN : Number(String(p.weight).replace(',', '.')) * UNITS[p.unit], rows = []; let n = start, b = Math.max(1, Math.floor(Number(p.bstart)) || 1);
  const idx = os.map(() => 0);
  for (let i = 0; i < total; i++) {
    const ch = os.map((o, k) => o.vals[idx[k]]), vals = ch.map(x => x.v), key = keyOf(vals), ex = p.exist ? p.exist[key] : undefined, e = p.edits[key] || {};
    let price = base, grams = w0; for (const c of ch) { price = apply(price, base, readRule(c.price), 100); if (Number.isFinite(w0)) grams = apply(grams, w0, readRule(c.weight), UNITS[p.unit]); }
    const off = ex !== undefined ? false : p.off[key] !== undefined ? p.off[key] : cut(p, vals), r = { key, vals, exist: ex, off };
    if (ex !== undefined) Object.assign(r, p.existRow[ex]); else { r.sku = e.sku ?? (off ? '' : sku(p.sku, { p, vals, codes: ch.map(c => c.code), n })); r.price = e.price ?? (Number.isFinite(price) ? plain(Math.max(0, price)) : ''); r.compare = e.compare ?? p.compare; r.cost = e.cost ?? p.cost; r.qty = e.qty ?? p.qty; r.grams = e.grams ?? (Number.isFinite(grams) ? String(Math.max(0, Math.round(grams))) : ''); r.barcode = e.barcode ?? (p.barcode === 'internal' && !off ? internalCode(b) : ''); r.img = e.img ?? ((ch.find(c => c.img.trim()) || {}).img || ''); r.edited = Object.keys(e).length > 0; if (!off) { n++; b++; } }
    rows.push(r); for (let k = os.length - 1; k >= 0; k--) { if (++idx[k] < os[k].vals.length) break; idx[k] = 0; }
  }
  return { rows, total, next: n };
}
export function review(list, built) {
  const out = [], add = (level, where, msg, fix = '') => out.push({ level, where, msg, fix }), all = new Map(), hs = new Map(), bars = new Map();
  list.forEach((p, i) => {
    const w = p.title || `Product ${i + 1}`, b = built[i], on = b.rows.filter(r => !r.off), h = handleOf(p); if (!p.title.trim()) add('error', `Product ${i + 1}`, 'The title is empty.', 'Shopify needs a title for a new product.');
    if (hs.has(h)) add('error', w, `The handle "${h}" is used by two products.`, 'Change one title or handle, or Shopify reads them as one product.'); hs.set(h, 1);
    if (p.handle && slugify(p.handle) !== p.handle) add('warn', w, `The handle is saved as "${slugify(p.handle)}".`, 'Handles have lowercase letters, numbers and dashes here.');
    const os = p.options; if (!live(p).length) add('error', w, 'Add an option with at least one value.'); os.forEach((o, k) => { if (o.vals.length && !o.name.trim()) add('error', w, `Option ${k + 1} has values but no name.`); if (o.name.trim() && !o.vals.length) add('error', w, `Option "${o.name}" has no values.`); o.vals.forEach(v => { if ((readRule(v.price) || {}).bad) add('error', w, `The price rule "${v.price}" of ${v.v} cannot be read.`, 'Use +5, -5, +10% or =30.'); if ((readRule(v.weight) || {}).bad) add('error', w, `The weight rule "${v.weight}" of ${v.v} cannot be read.`, 'Use +50, -50, +10% or =300.'); if (v.img.trim() && !/^https?:\/\/\S+$/i.test(v.img.trim())) add('error', w, `The image of ${v.v} is not a full web address.`, 'It must start with https:// and be open to everyone.'); if (v.v.length > 255) add('warn', w, `The value "${v.v.slice(0, 30)}\u2026" is very long.`); }); });
    const nm = os.map(o => o.name.trim().toLowerCase()).filter(Boolean); if (new Set(nm).size < nm.length) add('error', w, 'Two options have the same name.');
    if (on.length > MAX) add('error', w, `${on.length.toLocaleString('en-US')} variants. Shopify allows up to 2,048 for one product.`, 'Leave out combinations, or split the product.'); else if (b.total > 20000) add('error', w, `These options make ${b.total.toLocaleString('en-US')} combinations.`, 'Shorten the lists. Shopify allows up to 2,048.'); else if (on.length > 100) add('info', w, `${on.length} variants. Some themes, apps and sales channels do not support more than 100.`, 'Check your theme before you import.');
    if (b.rows.length && !on.length) add('error', w, 'Every combination is left out.'); if (!Number.isFinite(cents(p.price))) add('error', w, 'The price is not a number.');
    let noSku = 0; for (const r of on) { if (!r.sku) noSku++; else { const k = r.sku.toLowerCase(); all.set(k, [...(all.get(k) || []), `${w} ${r.vals.join(' / ')}`]); } if (r.barcode) { if (bars.has(r.barcode)) bars.set(r.barcode, 2); else bars.set(r.barcode, 1); } if (r.exist !== undefined) continue; for (const [f, n] of [['price', 'price'], ['compare', 'compare-at price'], ['cost', 'cost']]) if (r[f] !== '' && !Number.isFinite(cents(r[f]))) { add('error', w, `${r.vals.join(' / ')}: "${r[f]}" is not a ${n}.`); break; } if (r.qty !== '' && !/^-?\d+$/.test(r.qty)) add('error', w, `${r.vals.join(' / ')}: the quantity must be a whole number.`); if (r.grams !== '' && !/^\d+$/.test(r.grams)) add('error', w, `${r.vals.join(' / ')}: the weight must be whole grams.`); }
    if (noSku) add('info', w, `${noSku} ${noSku === 1 ? 'variant has' : 'variants have'} no SKU.`, 'Shopify allows this, but apps and warehouses often need one.'); const cmp = on.filter(r => r.exist === undefined && r.compare !== '' && cents(r.compare) <= cents(r.price)).length; if (cmp) add('warn', w, `The compare-at price of ${cmp} ${cmp === 1 ? 'variant is' : 'variants are'} not higher than the price, so no sale shows.`);
  });
  const dup = [...all].filter(x => x[1].length > 1); for (const [k, v] of dup.slice(0, 5)) add('error', 'SKU', `"${k.toUpperCase()}" is used ${v.length} times: ${v.slice(0, 3).join(', ')}${v.length > 3 ? ' and more' : ''}.`, 'Give each value its own code, or add {n} to the pattern.'); if (dup.length > 5) add('error', 'SKU', `${dup.length - 5} more SKUs are used twice.`); if ([...bars.values()].includes(2)) add('error', 'Barcode', 'Two variants have the same barcode.', 'Start each product at a different number.');
  const R = 'ewi'; return out.sort((a, b) => R.indexOf(a.level[0]) - R.indexOf(b.level[0])).slice(0, 14);
}

// ================================================================ CSV
const cell = v => { let s = String(v ?? ''); if (/^[=@\t\r]/.test(s) || /^[+-](?![\d.]+$)/.test(s)) s = "'" + s; return /[",\r\n]/.test(s) || /^\s|\s$/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
export const HEAD = ['Title', 'URL handle', 'Description', 'Vendor', 'Type', 'Tags', 'Status', 'SKU', 'Barcodes', 'Option1 name', 'Option1 value', 'Option2 name', 'Option2 value', 'Option3 name', 'Option3 value', 'Price', 'Compare-at price', 'Cost per item', 'Charge tax', 'Inventory tracker', 'Inventory quantity', 'Continue selling when out of stock', 'Weight value (grams)', 'Weight unit for display', 'Requires shipping', 'Fulfillment service', 'Product image URL', 'Image position', 'Image alt text', 'Variant image URL'];
const values = (p, r) => ({ sku: r.sku, barcodes: r.barcode, barcode: r.barcode, price: r.price === '' ? '' : plain(cents(r.price)), compare: r.compare === '' ? '' : plain(cents(r.compare)), cost: r.cost === '' ? '' : plain(cents(r.cost)), taxable: p.tax ? 'TRUE' : 'FALSE', tracker: p.track ? 'shopify' : '', qty: p.track ? r.qty : '', policy: p.policy, grams: r.grams || '0', weightUnit: p.unit, requiresShipping: p.ship ? 'TRUE' : 'FALSE', fulfillment: 'manual', variantImage: r.img });
const F = ['title', 'handle', 'body', 'vendor', 'type', 'tags', 'status', 'sku', 'barcodes', 'opt1n', 'opt1v', 'opt2n', 'opt2v', 'opt3n', 'opt3v', 'price', 'compare', 'cost', 'taxable', 'tracker', 'qty', 'policy', 'grams', 'weightUnit', 'requiresShipping', 'fulfillment', 'imageUrl', 'imagePos', 'imageAlt', 'variantImage'];
export function newCsv(list, built) {
  const lines = [HEAD.join(',')];
  list.forEach((p, i) => { if (p.exist) return; const on = built[i].rows.filter(r => !r.off), os = live(p), h = handleOf(p), imgs = [...new Map(on.filter(r => r.img).map(r => [r.img, r.vals])).entries()], n = Math.max(on.length, imgs.length);
    for (let k = 0; k < n; k++) { const r = on[k], o = { handle: h }; if (r) { Object.assign(o, values(p, r)); os.forEach((x, j) => { if (!k) o[`opt${j + 1}n`] = x.name.trim(); o[`opt${j + 1}v`] = r.vals[j]; }); } if (!k) Object.assign(o, { title: p.title.trim(), body: p.desc, vendor: p.vendor, type: p.type, tags: p.tags, status: p.status }); if (imgs[k]) Object.assign(o, { imageUrl: imgs[k][0], imagePos: k + 1, imageAlt: `${p.title.trim()}` }); lines.push(F.map(f => cell(o[f])).join(',')); } });
  return lines.join('\n') + '\n';
}
// ---- an exported file: which products it has, and one of them ready for more values
export function openExport(text) {
  if (!text.trim()) return { error: 'The file is empty.' }; const s = scan(text); if (s.bad) return { error: `A quoted cell that starts in row ${s.bad} is never closed.` }; const col = {}, heads = []; for (let c = 0; c < s.width(0); c++) { const raw = s.get(0, c), k = classifyHeader(raw); heads.push(k); if (k && col[k.field] === undefined) col[k.field] = c; }
  if (col.handle === undefined) return { error: 'There is no URL handle column. Open a product CSV that was exported from Shopify.' }; if (col.opt1v === undefined || col.opt1n === undefined) return { error: 'There are no option columns in this file, so variants cannot be added.' };
  const prod = new Map(); let last = ''; for (let r = 1; r < s.rows; r++) { const h = s.get(r, col.handle).trim() || last; if (!h) continue; last = h; if (!prod.has(h)) prod.set(h, []); prod.get(h).push(r); } return { s, col, heads, prod, list: [...prod].map(([h, rows]) => [h, (rows.map(r => s.get(r, col.title ?? -1)).find(Boolean) || h)]) };
}
export function pick(f, h) {
  const { s, col } = f, rows = f.prod.get(h), g = (r, k) => (col[k] === undefined ? '' : s.get(r, col[k]).trim()), first = rows[0], os = [1, 2, 3].map(k => ({ name: rows.map(r => g(r, `opt${k}n`)).find(Boolean) || '', vals: [] })).filter(o => o.name); if (!os.length || (os.length === 1 && os[0].name === 'Title' && rows.map(r => g(r, 'opt1v')).filter(Boolean).join() === 'Default Title')) return { error: 'This product has no options yet. Add the first option in Shopify, export the file again, and open it here.' };
  if (rows.some(r => g(r, 'optlink1') || g(r, 'optlink2') || g(r, 'optlink3'))) return { error: 'The options of this product are linked to metafields. Add values to those in Shopify, because a new value also needs an entry there.' };
  const exist = {}, existRow = {}, vr = rows.filter(r => g(r, 'opt1v')), code = os.map(() => new Map());
  for (const r of vr) { const vals = os.map((_, k) => g(r, `opt${k + 1}v`)); vals.forEach((v, k) => { if (v && !os[k].vals.some(x => x.v.toLowerCase() === v.toLowerCase())) os[k].vals.push({ ...mkVal(v), old: true }); }); exist[keyOf(vals)] = r; const sk = g(r, 'sku'); existRow[r] = { sku: sk, price: g(r, 'price'), compare: g(r, 'compare'), cost: g(r, 'cost'), qty: g(r, 'qty'), grams: g(r, 'grams'), barcode: g(r, 'barcodes') || g(r, 'barcode'), img: g(r, 'variantImage') }; const parts = sk.split(/[-_.]/); vals.forEach((v, k) => { const p = parts[parts.length - os.length + k]; if (p) { const m = code[k].get(v) || new Map(); m.set(p, (m.get(p) || 0) + 1); code[k].set(v, m); } }); }
  os.forEach((o, k) => { o.vals.forEach(v => { const m = code[k].get(v.v); if (m && m.size === 1) { v.code = [...m.keys()][0]; v.own = true; } }); setCodes(o.vals); });
  const e = existRow[vr[0]] || {}, u = (g(vr[0], 'weightUnit') || 'g').toLowerCase(), unit = UNITS[u] ? u : 'g', sep = (/[-_.]/.exec(e.sku || '') || ['-'])[0], lead = (e.sku || '').split(/[-_.]/).slice(0, -os.length).join(sep).replace(/[{}]/g, '');
  return mkProduct({ title: g(first, 'title') || h, handle: h, vendor: g(first, 'vendor'), type: g(first, 'type'), options: os, exist, existRow, rowsOf: rows, price: e.price || '', compare: e.compare || '', cost: e.cost || '', weight: e.grams ? String(+(Number(e.grams) / UNITS[unit]).toFixed(3)) : '', unit, qty: '0', track: (g(vr[0], 'tracker') || 'shopify') === 'shopify', policy: g(vr[0], 'policy').toLowerCase() === 'continue' ? 'continue' : 'deny', ship: !/^false$/i.test(g(vr[0], 'requiresShipping')), tax: !/^false$/i.test(g(vr[0], 'taxable')), sku: [lead || '{product}', ...os.map((_, k) => `{${k + 1}}`)].join(sep) });
}
// the rows of this product as they were, then the new variants, under the original headings
export function addCsv(f, p, built) {
  const { s } = f, raw = r => { const a = s.span(r, 0)[0]; return s.text.slice(a, s.end(r)); }, out = [raw(0), ...p.rowsOf.map(raw)], os = live(p), seen = new Set();
  for (const r of built.rows) { if (r.off || r.exist !== undefined) continue; const o = { handle: p.handle, ...values(p, r) }; os.forEach((_, k) => { o[`opt${k + 1}v`] = r.vals[k]; }); seen.clear(); out.push(f.heads.map(k => { if (!k || seen.has(k.field)) return ''; seen.add(k.field); return cell(o[k.field] ?? ''); }).join(',')); }
  return out.join('\n') + '\n';
}
export const missingCols = (f, p) => [['price', 'Price'], ['sku', 'SKU'], ['qty', 'Inventory quantity']].filter(x => f.col[x[0]] === undefined).map(x => x[1]);
