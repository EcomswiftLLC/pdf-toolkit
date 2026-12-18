// Pure logic for the Shopify tools in shopify-calc.js (profit calculator, product CSV validator, policy generator, redirect mapper).
// No imports and no DOM, so it loads in a browser and in Node. Money is whole cents held in BigInt; percentages are exact decimals.
// Nothing in here sends data anywhere.

const P10 = k => 10n ** BigInt(k);
const babs = x => (x < 0n ? -x : x);
// a / b rounded half away from zero (b is not zero)
export function roundDiv(a, b) {
  if (b < 0n) { a = -a; b = -b; }
  const neg = a < 0n, x = neg ? -a : a;
  let q = x / b; if (2n * (x % b) >= b) q += 1n;
  return neg ? -q : q;
}
// a / b rounded up (b > 0)
export function ceilDiv(a, b) { let q = a / b; if (a % b > 0n) q += 1n; return q; }

// ---------------------------------------------------------------- number parsing
// Reads "24.99", "1,299.00", "$12", "2.9%". Returns { kind: 'empty' } | { kind: 'bad', msg } | { kind: 'ok', n: BigInt, s: number } (value = n / 10^s).
export function parseDec(raw, o = {}) {
  const maxDp = o.maxDp ?? 2;
  let t = String(raw ?? '').trim();
  if (t === '') return { kind: 'empty' };
  t = t.replace(/^([+-]?)\s*[$£€]\s*/, '$1').replace(/\s*%$/, '').replace(/\s+/g, '');
  let neg = false;
  if (/^[+-]/.test(t)) { neg = t[0] === '-'; t = t.slice(1); }
  if (/^\d{1,3}(,\d{3})+(\.\d*)?$/.test(t)) t = t.replace(/,/g, '');
  else if (/,/.test(t)) return { kind: 'bad', msg: 'Use a dot for decimals and commas only for thousands, for example 1,299.50.' };
  if (!/^(\d+\.?\d*|\.\d+)$/.test(t)) return { kind: 'bad', msg: 'Enter a number, for example 24.99. Letters and symbols are not allowed.' };
  const [ip, fp = ''] = t.split('.');
  if (ip.replace(/^0+/, '').length > 9) return { kind: 'bad', msg: 'That number is too large. Enter a value under 1,000,000,000.' };
  const fpt = fp.replace(/0+$/, '');
  if (fpt.length > maxDp) return { kind: 'bad', msg: maxDp === 2 ? 'Use at most 2 decimal places, for example 24.99.' : `Use at most ${maxDp} decimal places.` };
  let n = BigInt((ip || '0') + fpt), s = fpt.length;
  if (neg) { if (n === 0n) neg = false; else n = -n; }
  if (neg && !o.allowNeg) return { kind: 'bad', msg: 'This cannot be negative. Enter 0 or more.' };
  return { kind: 'ok', n, s };
}
// money in whole cents: { kind, cents }
export function parseMoney(raw, o = {}) {
  const r = parseDec(raw, { maxDp: 2, ...o });
  if (r.kind !== 'ok') return r;
  return { kind: 'ok', cents: r.n * P10(2 - r.s), n: r.n * P10(2 - r.s), s: 0 };
}
// percentage between min and max (inclusive unless exclusive flags are set)
export function parsePct(raw, o = {}) {
  const r = parseDec(raw, { maxDp: 4, ...o });
  if (r.kind !== 'ok') return r;
  const lo = o.min ?? 0, hi = o.max ?? 100;
  const v = Number(r.n) / 10 ** r.s;
  if (v < lo || v > hi || (o.maxExcl && v >= hi) || (o.minExcl && v <= lo)) return { kind: 'bad', msg: o.msg || `Enter a percentage from ${lo}${o.minExcl ? ' (above)' : ''} to ${hi}${o.maxExcl ? ' (below)' : ''}.` };
  return r;
}

// ---------------------------------------------------------------- formatting
const group = s => s.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
export function fmtCents(c, sym = '$') {
  const neg = c < 0n, a = babs(c), whole = a / 100n, cents = (a % 100n).toString().padStart(2, '0');
  return (neg ? '-' : '') + sym + group(whole.toString()) + '.' + cents;
}
// hundredths of a percent (e.g. 1234n = 12.34%) -> "12.34%"
export function fmtHund(h) { const neg = h < 0n, a = babs(h); return (neg ? '-' : '') + group((a / 100n).toString()) + '.' + (a % 100n).toString().padStart(2, '0') + '%'; }
// plain decimal text for an exact decimal, trailing zeros trimmed
export function decText(d) {
  const neg = d.n < 0n, a = babs(d.n).toString().padStart(d.s + 1, '0');
  let ip = a.slice(0, a.length - d.s), fp = d.s ? a.slice(a.length - d.s).replace(/0+$/, '') : '';
  return (neg ? '-' : '') + ip + (fp ? '.' + fp : '');
}

// ---------------------------------------------------------------- profit per order
const pctOf = (cents, dec) => roundDiv(cents * dec.n, 100n * P10(dec.s));
const ZERO = { n: 0n, s: 0 };
// price after a percentage discount
export function salePrice(list, disc) { return roundDiv(list * (100n * P10(disc.s) - disc.n), 100n * P10(disc.s)); }
// Everything that happens to one order at sale price S (cents).
// c: { cost, ship, pack, adMode: 'amount' | 'roas', ad (cents), roas (dec), feePct, feeFixed (cents), txnPct, refundPct } (percentages are exact decimals)
export function orderCalc(S, c) {
  const feeVar = pctOf(S, c.feePct), txn = pctOf(S, c.txnPct), refund = pctOf(S, c.refundPct);
  const ad = c.adMode === 'roas' ? roundDiv(S * P10(c.roas.s), c.roas.n) : c.ad;
  const fee = feeVar + c.feeFixed;
  const beforeAd = S - fee - txn - refund - c.cost - c.ship - c.pack;
  const net = beforeAd - ad;
  const totalCost = S - net;
  return {
    S, feeVar, feeFixed: c.feeFixed, fee, txn, refund, ad, cost: c.cost, ship: c.ship, pack: c.pack, beforeAd, net, totalCost,
    marginH: S > 0n ? roundDiv(net * 10000n, S) : null,
    markupH: totalCost > 0n ? roundDiv(net * 10000n, totalCost) : null,
    beReturnH: beforeAd > 0n ? roundDiv(S * 100n, beforeAd) : null, // break-even ROAS x100
  };
}
// Lowest sale price (cents) whose profit margin is at least `target` percent (an exact decimal). target 0 = break even.
// Returns { ok: true, S } or { ok: false }. The answer is checked with orderCalc, so it already includes rounding to the cent.
export function solveSalePrice(c, target = ZERO) {
  const sc = Math.max(c.feePct.s, c.txnPct.s, c.refundPct.s, target.s);
  const up = d => d.n * P10(sc - d.s);
  const den = 100n * P10(sc);
  const kPct = up(c.feePct) + up(c.txnPct) + up(c.refundPct) + up(target);
  let N, D;
  if (c.adMode === 'roas') { N = (den - kPct) * c.roas.n - P10(c.roas.s) * den; D = den * c.roas.n; } else { N = den - kPct; D = den; }
  if (N <= 0n) return { ok: false };
  const F = c.feeFixed + c.cost + c.ship + c.pack + (c.adMode === 'roas' ? 0n : c.ad);
  const okAt = S => { const r = orderCalc(S, c); return r.net * 100n * P10(target.s) >= target.n * S; };
  let S = ceilDiv(F * D, N); if (S < 1n) S = 1n;
  let g = 0;
  while (!okAt(S) && g++ < 2000) S += 1n;
  while (S > 1n && okAt(S - 1n) && g++ < 4000) S -= 1n;
  return okAt(S) ? { ok: true, S } : { ok: false };
}
// The list price (before the discount) that sells at sale price S after the discount.
export function listPriceFor(S, disc) {
  if (disc.n === 0n) return S;
  const base = 100n * P10(disc.s);
  let L = ceilDiv(S * base, base - disc.n), g = 0;
  while (salePrice(L, disc) < S && g++ < 1000) L += 1n;
  while (L > 1n && salePrice(L - 1n, disc) >= S && g++ < 2000) L -= 1n;
  return L;
}
// The "working" lines shown under the answer.
export function profitWorking(r, c, sym = '$') {
  const m = v => fmtCents(v, sym);
  const lines = [];
  lines.push(`Sale price: ${m(r.S)}.${r.refund ? ` Expected refunds take off ${m(r.refund)}.` : ''}`);
  lines.push(`Payment processing: ${decText(c.feePct)}% of ${m(r.S)} = ${m(r.feeVar)}, plus ${m(r.feeFixed)} fixed = ${m(r.fee)}.`);
  if (c.txnPct.n !== 0n) lines.push(`Platform transaction fee: ${decText(c.txnPct)}% of ${m(r.S)} = ${m(r.txn)}.`);
  if (c.refundPct.n !== 0n) lines.push(`Refunds: ${decText(c.refundPct)}% of ${m(r.S)} = ${m(r.refund)} on average per order.`);
  lines.push(`Product ${m(r.cost)} + shipping ${m(r.ship)} + packaging and other ${m(r.pack)} + ads ${m(r.ad)}.`);
  const costs = r.fee + r.txn + r.refund + r.cost + r.ship + r.pack + r.ad;
  lines.push(`Net profit: ${m(r.S)} - ${m(costs)} total costs = ${m(r.net)}.`);
  if (r.marginH !== null) lines.push(`Margin: ${m(r.net)} / ${m(r.S)} = ${fmtHund(r.marginH)}.`);
  if (r.markupH !== null) lines.push(`Markup: ${m(r.net)} / ${m(r.totalCost)} total cost = ${fmtHund(r.markupH)}.`);
  return lines;
}

// The "working" for the price solver (target margin or break-even): shows the formula with the numbers filled in.
export function priceWorking(c, target, S, sym = '$') {
  const m = v => fmtCents(v, sym);
  const F = c.feeFixed + c.cost + c.ship + c.pack + (c.adMode === 'roas' ? 0n : c.ad);
  const parts = [`${decText(c.feePct)}% payment fee`];
  if (c.txnPct.n !== 0n) parts.push(`${decText(c.txnPct)}% platform fee`);
  if (c.refundPct.n !== 0n) parts.push(`${decText(c.refundPct)}% refunds`);
  if (c.adMode === 'roas') parts.push(`${fmtHund(roundDiv(10000n * P10(c.roas.s), c.roas.n))} ads (1 / ROAS)`);
  const out = [`Costs that stay the same on every order: ${m(F)} (product ${m(c.cost)}, shipping ${m(c.ship)}, packaging and other ${m(c.pack)}, fixed fee ${m(c.feeFixed)}${c.adMode === 'roas' ? '' : `, ads ${m(c.ad)}`}).`,
    `Costs that grow with the price: ${parts.join(' + ')}.`];
  out.push(`Price = fixed costs / (100% - those percentages - ${decText(target)}% margin) = ${m(F)} / the rest. Rounded to the cent and checked: ${m(S)}.`);
  return out;
}

// ================================================================ CSV reading (RFC 4180)
// Quoted fields, commas and line breaks inside quotes, doubled quotes, a leading BOM and CRLF, LF or CR line ends.
// Returns { records: string[][], issues: [{ rec, kind, msg }], hadBom, crlf, lf, cr }. `rec` is the record number (1 = header).
export function parseCSV(input) {
  let text = String(input ?? ''), hadBom = false;
  if (text.charCodeAt(0) === 0xFEFF) { text = text.slice(1); hadBom = true; }
  const records = [], issues = [];
  let rec = [], f = '', quoted = false, inQ = false, qStart = 0, crlf = 0, lf = 0, cr = 0, i = 0;
  const n = text.length;
  const endField = () => { rec.push(f); f = ''; quoted = false; };
  const endRec = () => { endField(); records.push(rec); rec = []; };
  while (i < n) {
    const ch = text[i];
    if (inQ) {
      if (ch === '"') {
        if (text[i + 1] === '"') { f += '"'; i += 2; continue; }
        inQ = false; i++;
        const nx = text[i];
        if (nx !== undefined && nx !== ',' && nx !== '\n' && nx !== '\r') issues.push({ rec: records.length + 1, kind: 'after-quote', msg: 'Text follows a closing quote.' });
        continue;
      }
      f += ch; i++; continue;
    }
    if (ch === '"' && f === '' && !quoted) { inQ = true; quoted = true; qStart = records.length + 1; i++; continue; }
    if (ch === ',') { endField(); i++; continue; }
    if (ch === '\r') { if (text[i + 1] === '\n') { crlf++; i += 2; } else { cr++; i++; } endRec(); continue; }
    if (ch === '\n') { lf++; i++; endRec(); continue; }
    if (ch === '"') issues.push({ rec: records.length + 1, kind: 'stray-quote', msg: 'A quote sits inside an unquoted cell.' });
    f += ch; i++;
  }
  if (inQ) issues.push({ rec: qStart, kind: 'unterminated', msg: 'A quoted cell is never closed.' });
  if (f !== '' || rec.length > 0 || quoted) endRec();
  return { records, issues, hadBom, crlf, lf, cr };
}
// One CSV cell, quoted when needed. With `safe`, cells that a spreadsheet could read as a formula get a leading apostrophe.
export function csvCell(v, safe = false) {
  let s = String(v ?? '');
  if (safe && /^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return /[",\r\n]/.test(s) || /^\s|\s$/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}
export const toCSV = (rows, safe = false, eol = '\r\n') => rows.map(r => r.map(c => csvCell(c, safe)).join(',')).join(eol);

// ================================================================ Shopify product CSV: column names
// Current names are from Shopify's help page "Using CSV files to import and export products". Older names are still read by Shopify
// ("Shopify maintains backward compatibility with older column names"), so they are accepted too.
export const MAX_BYTES = 10 * 1024 * 1024;
export const ROW_WARN = 5000;
const COLS = [
  ['handle', 'URL handle'], ['handle', 'Handle', 1], ['title', 'Title'], ['body', 'Description'], ['body', 'Body (HTML)', 1], ['vendor', 'Vendor'],
  ['category', 'Product category'], ['type', 'Type'], ['tags', 'Tags'], ['collection', 'Collection'], ['collection', 'Category', 1],
  ['published', 'Published on online store'], ['published', 'Published', 1], ['status', 'Status'], ['sku', 'SKU'], ['sku', 'Variant SKU', 1],
  ['barcodes', 'Barcodes'], ['barcode', 'Barcode', 1], ['barcode', 'Variant Barcode', 1],
  ['price', 'Price'], ['price', 'Variant Price', 1], ['compare', 'Compare-at price'], ['compare', 'Variant Compare At Price', 1], ['compare', 'Compare At Price', 1],
  ['cost', 'Cost per item'], ['taxable', 'Charge tax'], ['taxable', 'Variant Taxable', 1], ['taxcode', 'Variant Tax Code', 1],
  ['tracker', 'Inventory tracker'], ['tracker', 'Variant Inventory Tracker', 1], ['qty', 'Inventory quantity'], ['qty', 'Variant Inventory Qty', 1],
  ['policy', 'Continue selling when out of stock'], ['policy', 'Variant Inventory Policy', 1],
  ['grams', 'Weight value (grams)'], ['grams', 'Variant Grams', 1], ['weightUnit', 'Weight unit for display'], ['weightUnit', 'Variant Weight Unit', 1],
  ['packLen', 'Packed product length'], ['packWid', 'Packed product width'], ['packHei', 'Packed product height'], ['packUnit', 'Packed product dimension unit'],
  ['requiresShipping', 'Requires shipping'], ['requiresShipping', 'Variant Requires Shipping', 1], ['fulfillment', 'Fulfillment service'], ['fulfillment', 'Variant Fulfillment Service', 1],
  ['imageUrl', 'Product image URL'], ['imageUrl', 'Image Src', 1], ['imagePos', 'Image position'], ['imageAlt', 'Image alt text'],
  ['variantImage', 'Variant image URL'], ['variantImage', 'Variant Image', 1], ['giftCard', 'Gift card'], ['seoTitle', 'SEO title'], ['seoDesc', 'SEO description'],
  ['google', 'Google Shopping / Google Product Category'],
];
for (let k = 1; k <= 3; k++) COLS.push(['opt' + k + 'n', `Option${k} name`], ['opt' + k + 'v', `Option${k} value`], ['optlink' + k, `Option${k} LinkedTo`]);
// legacy files wrote the option name as "Option1 Name"; keys are compared in lower case so both spellings match the same entry
const BY_KEY = new Map();
for (const [field, name, legacy] of COLS) BY_KEY.set(name.toLowerCase(), { field, name, legacy: !!legacy });
const GOOGLE_FIELDS = ['gender', 'age group', 'mpn', 'condition', 'custom product', 'custom label 0', 'custom label 1', 'custom label 2', 'custom label 3', 'custom label 4', 'google product category', 'size type', 'size system', 'adwords grouping', 'adwords labels', 'ad group name', 'ads labels', 'product highlight', 'product category'];
const normKey = s => String(s).replace(/\s+/g, ' ').trim().toLowerCase();
// What is this header? -> { field, name, legacy } or null
export function classifyHeader(raw) {
  const k = normKey(raw);
  const hit = BY_KEY.get(k);
  if (hit) return hit;
  if (/\((product|variant)\.metafields\.[a-z0-9_-]+\.[a-z0-9_-]+\)\s*$/i.test(k)) return { field: 'metafield', name: raw.trim(), legacy: false };
  if (/^price \/ .+/.test(k)) return { field: 'marketPrice', name: raw.trim(), legacy: false };
  if (/^compare[- ]at price \/ .+/.test(k)) return { field: 'marketCompare', name: raw.trim(), legacy: false };
  if (/^included \/ .+/.test(k)) return { field: 'included', name: raw.trim(), legacy: false };
  if (/^google shopping( \/ .+| \(.+\))$/.test(k)) return { field: 'google', name: raw.trim(), legacy: false };
  return null;
}
export const KNOWN_HEADERS = COLS.map(c => c[1]).filter((n, i) => !COLS[i][2]);
const ALL_NAMES = COLS.map(c => c[1]);
// optimal-string-alignment distance (a swap of two letters counts as one change)
export function editDistance(a, b) {
  const m = a.length, n = b.length; if (!m) return n; if (!n) return m;
  const d = Array.from({ length: m + 1 }, (_, i) => { const r = new Array(n + 1).fill(0); r[0] = i; return r; });
  for (let j = 0; j <= n; j++) d[0][j] = j;
  for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) {
    const c = a[i - 1] === b[j - 1] ? 0 : 1;
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + c);
    if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
  }
  return d[m][n];
}
// closest valid header name for a misspelled one, or ''
export function suggestHeader(raw) {
  const k = normKey(raw); if (!k) return '';
  let best = '', bd = 99;
  for (const name of ALL_NAMES) {
    const d = editDistance(k, name.toLowerCase());
    if (d < bd) { bd = d; best = name; }
  }
  return bd <= Math.max(1, Math.floor(k.length / 4)) ? best : '';
}

// ================================================================ Shopify product CSV: checks
const BOOL = ['true', 'false'];
const MULTI = ['metafield', 'marketPrice', 'marketCompare', 'included', 'google'];
const ENUMS = {
  published: [BOOL, 'true or false'], taxable: [BOOL, 'true or false'], requiresShipping: [BOOL, 'true or false'], giftCard: [BOOL, 'true or false'], included: [BOOL, 'true or false'],
  status: [['active', 'draft', 'archived'], 'active, draft or archived'],
  policy: [['deny', 'continue'], 'deny or continue'],
  tracker: [['shopify', 'shipwire', 'amazon_marketplace_web', ''], 'shopify, shipwire, amazon_marketplace_web, or blank'],
  weightUnit: [['g', 'kg', 'lb', 'oz'], 'g, kg, lb or oz'],
  packUnit: [['cm', 'in'], 'cm or in'],
};
const NUM_FIX = {
  'has a currency symbol': 'Remove the symbol and keep only digits and a dot, for example 24.99.',
  'has a thousands comma': 'Remove the comma, for example 1299.00 instead of 1,299.00.',
  'uses a comma as the decimal mark': 'Use a dot for decimals, for example 12.50.',
  'is not a number': 'Use digits and one dot only, for example 24.99.',
  'is not a whole number': 'Use a whole number such as 25.',
  'is negative': 'Use 0 or a positive number.',
};
export function badNumber(v, o = {}) {
  if (/^-?\s*[$£€¥]|[$£€¥]$/.test(v)) return 'has a currency symbol';
  if (/^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(v)) return 'has a thousands comma';
  if (/^-?\d+,\d{1,2}$/.test(v)) return 'uses a comma as the decimal mark';
  if (!/^-?(\d+\.?\d*|\.\d+)$/.test(v)) return 'is not a number';
  if (o.int && !/^-?\d+(\.0*)?$/.test(v)) return 'is not a whole number';
  if (!o.neg && v.startsWith('-') && Number(v) !== 0) return 'is negative';
  return null;
}
// handle problems: returns [{ level, problem, fix }]
export function handleProblems(h) {
  const out = [];
  if (/\s/.test(h)) out.push({ level: 'error', problem: `Handle "${h}" contains a space.`, fix: 'Use letters, numbers and dashes only, for example blue-t-shirt.' });
  const bad = h.replace(/[A-Za-z0-9_\-\s]/g, '');
  if (bad && !/[^\x00-\x7F]/.test(bad)) out.push({ level: 'error', problem: `Handle "${h}" contains characters that are not allowed (${[...new Set(bad)].join(' ')}).`, fix: 'Use letters, numbers and dashes only, for example blue-t-shirt.' });
  else if (/[^\x00-\x7F]/.test(h)) out.push({ level: 'warning', problem: `Handle "${h}" contains accented or non-English characters.`, fix: 'Shopify handles are safest as lower-case English letters, numbers and dashes.' });
  if (/[A-Z]/.test(h)) out.push({ level: 'warning', problem: `Handle "${h}" has upper-case letters.`, fix: 'Use lower case, for example ' + h.toLowerCase() + '. Handles that differ only by case point to the same product.' });
  if (/_/.test(h)) out.push({ level: 'warning', problem: `Handle "${h}" contains an underscore.`, fix: "Shopify's help page lists letters, numbers and dashes. Use dashes instead." });
  if (/^-|-$/.test(h)) out.push({ level: 'warning', problem: `Handle "${h}" starts or ends with a dash.`, fix: 'Remove the dash at the start or end.' });
  if (h.length > 255) out.push({ level: 'warning', problem: 'Handle is longer than 255 characters.', fix: 'Shorten the handle.' });
  return out;
}

// text: the file as text. o.size: file size in bytes (optional). Returns { issues, stats, headers, legacy, notes }.
// issue: { row (0 = whole file, 1 = header row), col, level: 'error' | 'warning', problem, fix }
export function validateProductCsv(text, o = {}) {
  const issues = [], MAXI = 20000;
  let errors = 0, warnings = 0, truncated = false;
  const add = (row, col, level, problem, fix) => {
    if (level === 'error') errors++; else warnings++;
    if (issues.length < MAXI) issues.push({ row, col: col || '', level, problem, fix: fix || '' }); else truncated = true;
  };
  const stats = { rows: 0, products: 0, variants: 0, images: 0, columns: 0, errors: 0, warnings: 0, truncated: false };
  const out = () => { stats.errors = errors; stats.warnings = warnings; stats.truncated = truncated; return { issues, stats, headers: headersInfo, legacy, notes }; };
  let headersInfo = [], legacy = [], notes = [];
  if ((o.size ?? 0) > MAX_BYTES || String(text).length > MAX_BYTES) { add(0, '', 'error', 'The file is larger than 10 MB, which this tool does not read.', 'Split the file into smaller files by product and check each one.'); return out(); }
  if (String(text ?? '').trim() === '') { add(0, '', 'error', 'The file is empty.', 'Choose a file that has a header row and at least one product.'); return out(); }
  const parsed = parseCSV(text);
  const recs = parsed.records;
  if (parsed.hadBom) notes.push('The file starts with a byte order mark (BOM). It was ignored while reading.');
  for (const p of parsed.issues) {
    if (p.kind === 'unterminated') add(p.rec, '', 'error', 'A quote opened in this row is never closed, so the rest of the file is read as one cell.', 'Add the closing quote, or remove the stray quote character.');
    else if (p.kind === 'stray-quote') add(p.rec, '', 'warning', 'A quote character sits inside an unquoted cell.', 'Wrap the whole cell in quotes and double any quote inside it, for example "5"" pipe".');
    else add(p.rec, '', 'warning', 'Text follows a closing quote in this row.', 'A quoted cell must end at the closing quote. Check for a missing comma.');
  }
  if (String(text).includes('�')) add(0, '', 'warning', 'The file has characters that could not be read as UTF-8 (shown as the replacement character).', 'Save the file again as UTF-8, then check accented letters and symbols.');
  if (parsed.crlf > 0 || parsed.cr > 0) add(0, '', 'warning', parsed.cr > 0 && !parsed.crlf ? 'The file uses old Mac line endings (CR).' : 'The file uses Windows line endings (CRLF).', "Shopify's help page asks for UTF-8 with LF line endings. Excel often saves CRLF. If the import shows odd errors, save the file again with LF.");
  const header = recs[0] || [];
  if (header.length === 1 && /[;\t]/.test(header[0])) { add(1, '', 'error', 'The header row looks separated by semicolons or tabs, not commas.', 'Shopify needs commas between columns. Save the file as CSV (comma delimited) UTF-8.'); return out(); }
  stats.columns = header.length;
  // ---- header row
  const colInfo = [];     // per column: { raw, key, info }
  const fieldCols = {};   // field -> first column index
  const fieldNames = {};  // field -> [names]
  const seenKeys = new Map();
  header.forEach((raw, ci) => {
    const key = normKey(raw), label = raw.trim();
    if (raw !== raw.trim() && label) add(1, label, 'warning', 'The column name has spaces at the start or end.', 'Remove the extra spaces so Shopify can match the name.');
    if (key === '') { if (ci < header.length - 1 || recs.slice(1).some(r => (r[ci] ?? '').trim() !== '')) add(1, `Column ${ci + 1}`, 'error', 'This column has no name.', 'Give the column a name from Shopify\'s template, or delete the column.'); else add(1, `Column ${ci + 1}`, 'warning', 'There is an empty column at the end of the header row.', 'Delete the empty column, often caused by a trailing comma.'); colInfo.push({ raw, key, info: null }); return; }
    if (/^option([4-9]|\d{2,})\b/.test(key)) { add(1, label, 'error', 'More than 3 option columns. Shopify products can have up to 3 options.', 'Remove this column, or merge options so each product has 3 or fewer.'); colInfo.push({ raw, key, info: null }); return; }
    if (seenKeys.has(key)) add(1, label, 'error', `Duplicate column name. "${label}" is already used in column ${seenKeys.get(key) + 1}.`, 'Delete or rename one of the two columns. Shopify reads only one of them.');
    else seenKeys.set(key, ci);
    const info = classifyHeader(raw);
    if (!info) {
      const sug = suggestHeader(raw);
      add(1, label, 'warning', `"${label}" is not a column name from Shopify's product CSV.`, sug ? `Did you mean "${sug}"? Otherwise remove the column, because Shopify will not use it.` : 'Check the spelling against the Shopify template, or remove the column because Shopify will not use it.');
    } else {
      if (info.legacy) legacy.push(label);
      if (!(info.field in fieldCols)) fieldCols[info.field] = ci;
      else if (!MULTI.includes(info.field)) { const first = colInfo[fieldCols[info.field]]; if (first && first.key !== key) add(1, label, 'error', `"${label}" and "${first.raw.trim()}" are the same Shopify column under two names.`, 'Keep one of them and delete the other.'); }
      (fieldNames[info.field] ||= []).push(label);
    }
    colInfo.push({ raw, key, info });
  });
  headersInfo = colInfo.map(c => ({ name: c.raw.trim(), field: c.info ? c.info.field : null, legacy: !!(c.info && c.info.legacy) }));
  const has = f => f in fieldCols;
  if ('barcode' in fieldCols && 'barcodes' in fieldCols) add(1, 'Barcode', 'error', 'The file has both a Barcode and a Barcodes column.', 'Delete the old Barcode column and keep Barcodes. Shopify rejects a file that has both.');
  if (!has('title')) add(1, 'Title', 'error', 'The Title column is missing.', 'Add a column named Title. Shopify requires it.');
  const variantFields = ['sku', 'price', 'compare', 'qty', 'grams', 'tracker', 'policy', 'barcodes', 'barcode', 'opt1n', 'opt1v', 'imageUrl'];
  if (!has('handle')) {
    const needs = variantFields.some(f => has(f));
    add(1, 'URL handle', needs ? 'error' : 'warning', needs ? 'The URL handle (Handle) column is missing, and the file has variant or image columns.' : 'The URL handle (Handle) column is missing.',
      needs ? 'Add a column named URL handle (or Handle). Rows for extra variants and images need it to find their product.' : 'Shopify will build each handle from the Title. Add a URL handle column if you want to control it.');
  }
  const variantCols = ['sku', 'price', 'compare', 'qty', 'grams', 'tracker', 'policy', 'barcodes', 'barcode', 'cost', 'taxable', 'weightUnit'].some(f => has(f));
  if (variantCols && !(has('opt1n') && has('opt1v'))) add(1, 'Option1 name', 'warning', 'The file has variant columns but no Option1 name and Option1 value columns.', "Shopify's help page says variant columns need Option1 name and Option1 value. Without them a default variant is created, and an overwrite import can delete existing variants.");
  if ((has('opt1n') || has('opt1v')) && !has('price')) add(1, 'Price', 'warning', 'The file has options but no Price column.', 'Every variant will get the default price 0.00. Add a Price column (or Variant Price).');
  // ---- data rows
  let lastIdx = recs.length - 1;
  while (lastIdx > 0 && recs[lastIdx].every(c => c.trim() === '')) lastIdx--;
  const cell = (r, f) => { const ci = fieldCols[f]; return ci === undefined ? '' : String(r[ci] ?? '').trim(); };
  const colName = f => (fieldNames[f] && fieldNames[f][0]) || f;
  const groups = new Map();          // handle (lower) -> { first row, images, optNames:[..], variants:Set, tags... }
  const skuSeen = new Map();
  let lastKey = null, products = 0, variants = 0, images = 0, dataRows = 0;
  const colNumberFields = [['price', {}], ['compare', {}], ['cost', {}], ['grams', {}], ['packLen', {}], ['packWid', {}], ['packHei', {}], ['qty', { int: true, neg: true }], ['imagePos', { int: true }]];
  for (let ri = 1; ri <= lastIdx; ri++) {
    const r = recs[ri], row = ri + 1;
    if (r.every(c => c.trim() === '')) { add(row, '', 'warning', 'This row is blank.', 'Delete the blank row. Shopify can read it as a product with no title.'); continue; }
    dataRows++;
    if (r.length > header.length && r.slice(header.length).some(c => c.trim() !== '')) { add(row, '', 'error', `This row has ${r.length} cells but the header has ${header.length}.`, 'An unquoted comma inside a cell usually causes this. Wrap that cell in quotes.'); continue; }
    if (r.length < header.length) add(row, '', 'warning', `This row has only ${r.length} of ${header.length} cells.`, 'Missing cells are read as empty. Check that no cell was lost.');
    const handle = cell(r, 'handle'), title = cell(r, 'title');
    const hcol = colName('handle');
    let g = null, key = '';
    if (has('handle') || has('title')) {
      if (handle === '') {
        if (title !== '') add(row, hcol, 'warning', 'The handle is empty on a row that has a title.', 'Shopify will build the handle from the title. Fill it in so repeated rows, images and later updates match this product.');
        else add(row, hcol, 'error', 'The handle is empty on a row that carries variant or image data.', 'Copy the handle of the product above into this row. Every row of a product needs its handle.');
      } else {
        for (const p of handleProblems(handle)) add(row, hcol, p.level, p.problem, p.fix);
        key = handle.toLowerCase();
        if (key !== lastKey) {
          if (groups.has(key)) add(row, hcol, 'error', `The handle "${handle}" appears again here after other products (first used in row ${groups.get(key).row}).`, 'Keep all rows of one product together, one block after another.');
          else { groups.set(key, { row, images: 0, optNames: {}, combos: new Set() }); products++; if (title === '' && has('title')) add(row, colName('title'), 'error', `The first row of product "${handle}" has no title.`, 'Fill in the Title on the first row of each product. Shopify requires it.'); }
          lastKey = key;
        }
        g = groups.get(key);
      }
    }
    // enums
    for (const f of Object.keys(ENUMS)) {
      if (!has(f)) continue;
      const v = cell(r, f).toLowerCase();
      if (v === '') continue;
      if (!ENUMS[f][0].includes(v)) add(row, colName(f), 'error', `"${cell(r, f)}" is not an accepted value for ${colName(f)}.`, `Use ${ENUMS[f][1]}.`);
    }
    colInfo.forEach((c, ci) => { if (c.info && c.info.field === 'included') { const v = String(r[ci] ?? '').trim().toLowerCase(); if (v !== '' && !BOOL.includes(v)) add(row, c.raw.trim(), 'error', `"${r[ci].trim()}" is not an accepted value for ${c.raw.trim()}.`, 'Use true or false.'); } });
    if (has('fulfillment')) { const v = cell(r, 'fulfillment'); if (v && !/^[a-z0-9_-]+$/i.test(v)) add(row, colName('fulfillment'), 'warning', `"${v}" does not look like a fulfillment service handle.`, 'Use manual, shipwire, webgistix, amazon_marketplace_web, or the lower-case handle of your custom service.'); }
    if (has('tracker') && cell(r, 'tracker').toLowerCase() === 'shopify') {
      if (has('policy') && cell(r, 'policy') === '') add(row, colName('policy'), 'error', 'Inventory is tracked by Shopify but this cell is empty.', "Shopify's help page says it cannot be blank when the tracker is shopify. Use deny or continue.");
      if (has('fulfillment') && cell(r, 'fulfillment') === '') add(row, colName('fulfillment'), 'error', 'Inventory is tracked by Shopify but this cell is empty.', "Shopify's help page says it cannot be blank when the tracker is shopify. Use manual or your service handle.");
    }
    // numbers
    for (const [f, opt] of colNumberFields) {
      if (!has(f)) continue;
      const v = cell(r, f); if (v === '') continue;
      const why = badNumber(v, opt);
      if (why) add(row, colName(f), 'error', `"${v}" ${why}.`, NUM_FIX[why]);
    }
    colInfo.forEach((c, ci) => { if (c.info && (c.info.field === 'marketPrice' || c.info.field === 'marketCompare')) { const v = String(r[ci] ?? '').trim(); if (v) { const why = badNumber(v, {}); if (why) add(row, c.raw.trim(), 'error', `"${v}" ${why}.`, NUM_FIX[why]); } } });
    if (has('price') && has('compare')) {
      const p = cell(r, 'price'), c = cell(r, 'compare');
      if (p !== '' && c !== '' && !badNumber(p) && !badNumber(c) && Number(c) !== 0 && Number(c) < Number(p)) add(row, colName('compare'), 'warning', `Compare-at price (${c}) is lower than the price (${p}).`, 'Shopify shows a sale only when compare-at is higher than the price. Swap the two values or clear the compare-at price.');
    }
    // packed dimensions: all four or none
    if (has('packLen') || has('packWid') || has('packHei') || has('packUnit')) {
      const vals = ['packLen', 'packWid', 'packHei', 'packUnit'].map(f => (has(f) ? cell(r, f) : ''));
      const filled = vals.filter(Boolean).length;
      if (filled > 0 && filled < 4) add(row, colName(['packLen', 'packWid', 'packHei', 'packUnit'][vals.findIndex(v => !v)]), 'error', 'The packed product columns are only partly filled in.', 'Fill in length, width, height and the dimension unit, or leave all four empty. A partial set causes an import error.');
    }
    // images
    for (const f of ['imageUrl', 'variantImage']) {
      if (!has(f)) continue;
      const v = cell(r, f); if (v === '') continue;
      if (!/^https?:\/\//i.test(v)) add(row, colName(f), 'error', `"${v.length > 60 ? v.slice(0, 57) + '...' : v}" is not a web address that starts with http:// or https://.`, 'Use the full public link to the image, for example https://example.com/photo.jpg.');
      else if (/\s/.test(v)) add(row, colName(f), 'warning', 'The image link contains a space.', 'Replace spaces with %20 or rename the file so the link works.');
      else if (/_(thumb|small|medium)\.[a-z0-9]+(\?|$)/i.test(v)) add(row, colName(f), 'warning', 'The image link ends in _thumb, _small or _medium.', "Shopify's help page asks for the final image file, not a resized copy.");
      if (f === 'imageUrl') { images++; if (g) { g.images++; if (g.images === 251) add(row, colName(f), 'error', `Product "${handle}" has more than 250 images.`, 'Shopify allows up to 250 images per product. Remove the extra image rows.'); } }
    }
    if (has('imageAlt') && cell(r, 'imageAlt').length > 512) add(row, colName('imageAlt'), 'warning', 'The image alt text is longer than 512 characters.', 'Shorten it. Around 125 characters or fewer is best.');
    if (has('seoTitle') && cell(r, 'seoTitle').length > 70) add(row, colName('seoTitle'), 'warning', 'The SEO title is longer than 70 characters.', 'Shorten it to 70 characters or fewer.');
    if (has('seoDesc') && cell(r, 'seoDesc').length > 320) add(row, colName('seoDesc'), 'warning', 'The SEO description is longer than 320 characters.', 'Shorten it to 320 characters or fewer.');
    if (has('collection') && cell(r, 'collection').length > 255) add(row, colName('collection'), 'warning', 'The collection name is longer than 255 characters.', 'Shorten it to 255 characters or fewer.');
    if (has('tags') && cell(r, 'tags').split(',').filter(t => t.trim()).length > 250) add(row, colName('tags'), 'warning', 'This row has more than 250 tags.', 'Shopify allows up to 250 tags per product.');
    if (has('giftCard') && cell(r, 'giftCard').toLowerCase() === 'true') add(row, colName('giftCard'), 'warning', 'Gift card is set to true.', "Shopify's help page says gift cards cannot be created with a CSV. Create the gift card product in the admin.");
    // options
    let anyOptValue = false;
    for (let k = 1; k <= 3; k++) {
      if (!has('opt' + k + 'n') && !has('opt' + k + 'v')) continue;
      const nm = cell(r, 'opt' + k + 'n'), val = cell(r, 'opt' + k + 'v');
      if (nm && g) g.optNames[k] = nm;
      if (nm && !val && has('opt' + k + 'v')) add(row, colName('opt' + k + 'v'), 'error', `Option${k} name is "${nm}" but its value is empty.`, `Fill in the Option${k} value for this row, or clear the Option${k} name.`);
      if (val) { anyOptValue = true; if (g && !g.optNames[k] && has('opt' + k + 'n')) add(row, colName('opt' + k + 'n'), 'error', `Option${k} has the value "${val}" but the product has no Option${k} name.`, `Put the Option${k} name (for example Size) on the first row of this product.`); }
    }
    if (anyOptValue) {
      variants++;
      if (g) {
        const combo = [1, 2, 3].map(k => cell(r, 'opt' + k + 'v').toLowerCase()).join('\u0001');
        if (g.combos.has(combo)) add(row, colName('opt1v'), 'error', `Another row of "${handle}" has the same option values.`, 'Each variant needs a different combination of option values. Change or remove one of them.');
        g.combos.add(combo);
      }
      if (has('price') && !has('marketPrice') && cell(r, 'price') === '') add(row, colName('price'), 'warning', 'This variant has no price.', 'Shopify uses the default price 0.00. Fill in the price if that is not what you want.');
    }
    // SKU
    const sku = cell(r, 'sku');
    if (sku) { if (skuSeen.has(sku.toLowerCase())) add(row, colName('sku'), 'warning', `The SKU "${sku}" is also used in row ${skuSeen.get(sku.toLowerCase())}.`, 'Give each variant its own SKU, or leave a duplicate on purpose if you manage stock another way.'); else skuSeen.set(sku.toLowerCase(), row); }
  }
  stats.rows = dataRows; stats.products = products; stats.variants = variants; stats.images = images;
  if (dataRows === 0) add(0, '', 'error', 'The file has a header row but no product rows.', 'Add at least one product row under the header.');
  if (dataRows > ROW_WARN) add(0, '', 'warning', `The file has ${dataRows.toLocaleString('en-US')} rows.`, 'Big files take longer to fix and to re-import. Consider splitting it into batches of a few thousand rows.');
  return out();
}
export function issuesToCSV(issues) {
  return toCSV([['Row', 'Column', 'Level', 'Problem', 'How to fix'], ...issues.map(i => [i.row === 0 ? 'File' : i.row, i.col, i.level === 'error' ? 'Error' : 'Warning', i.problem, i.fix])], true);
}

// ================================================================ 301 redirect mapper
// Shopify's import file (Online Store > Navigation > URL redirects > Import) has two columns: Redirect from, Redirect to.
export const REDIRECT_HEADERS = ['Redirect from', 'Redirect to'];
export const REDIRECT_WARN = 20000;
export const SHOPIFY_REDIRECT_CAP = 100000; // per store, from Shopify's help page (Plus stores can have more)
const FILE_EXT = /\.(html?|php\d?|aspx?|jsp|cgi|shtml)$/i;
// Turns a full URL, a bare domain + path or a path into { path, query }. The domain and the #fragment are dropped, the path always starts with /,
// duplicate slashes are collapsed and a trailing slash is removed (except for "/").
export function normalizeUrl(raw) {
  let s = String(raw ?? '').trim().replace(/^["']+|["']+$/g, '').trim();
  if (!s) return null;
  s = s.replace(/\\/g, '/');
  if (/^(mailto|tel|javascript|data):/i.test(s)) return null;
  let m = /^(?:[a-z][a-z0-9+.-]*:)?\/\/[^/?#]*/i.exec(s);
  if (m) s = s.slice(m[0].length);
  else if ((m = /^((?:www\.)?[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,})(?::\d+)?(?=\/|$|\?|#)/i.exec(s)) && !FILE_EXT.test(m[1])) s = s.slice(m[0].length);
  const hi = s.indexOf('#'); if (hi >= 0) s = s.slice(0, hi);
  const qi = s.indexOf('?'); let query = '';
  if (qi >= 0) { query = s.slice(qi + 1); s = s.slice(0, qi); }
  s = s.replace(/\s/g, '%20').replace(/\/{2,}/g, '/');
  if (!s.startsWith('/')) s = '/' + s;
  if (s.length > 1) s = s.replace(/\/+$/, '') || '/';
  return { path: s, query };
}
// Paths Shopify does not let you redirect from (Shopify help page "URL redirects"). Returns the reason or ''.
export function reservedReason(path) {
  const p = path.toLowerCase();
  const under = x => p === x || p.startsWith(x + '/');
  for (const x of ['/apps', '/application', '/cart', '/carts', '/orders', '/services', '/shop']) if (under(x)) return `Shopify does not allow redirects from paths that start with ${x}.`;
  if (p === '/products' || p === '/collections' || p === '/collections/all') return 'Shopify does not allow a redirect from this fixed path.';
  for (const x of ['/collections/vendors', '/collections/types', '/a', '/community', '/tools']) if (under(x)) return `Shopify does not allow redirects from ${x} paths.`;
  if (/^\/collections\/[^/]+\/[^/]+$/.test(p) && !p.endsWith('/products')) return 'This looks like a collection tag filter URL, and Shopify does not allow redirects from those.';
  return '';
}
export const slugOf = path => {
  let last = path.split('/').filter(Boolean).pop() || '';
  try { last = decodeURIComponent(last); } catch (e) { /* keep as is */ }
  return last.toLowerCase().replace(FILE_EXT, '');
};
const tokensOf = s => {
  const out = new Set();
  for (let t of s.toLowerCase().split(/[^a-z0-9]+/)) { if (!t) continue; if (t.length > 3 && t.endsWith('s') && !t.endsWith('ss')) t = t.slice(0, -1); out.add(t); }
  return out;
};
const jaccard = (a, b) => { if (!a.size || !b.size) return 0; let i = 0; for (const x of a) if (b.has(x)) i++; return i / (a.size + b.size - i); };
// "old,new" or "old<TAB>new" on one line -> [old, new]; otherwise [line, '']
export function splitPair(line) {
  const t = line.indexOf('\t');
  if (t > 0) return [line.slice(0, t).trim(), line.slice(t + 1).trim()];
  const m = /^(.*?),\s*((?:https?:\/\/|\/)\S*)\s*$/.exec(line);
  return m ? [m[1].trim(), m[2].trim()] : [line.trim(), ''];
}
// New side: full URLs, paths, "products/blue-shirt" or a bare handle (bare = 'products' | 'collections' | 'pages')
export function parseTargets(lines, bare = 'products') {
  const out = [], seen = new Set();
  for (const raw of lines) {
    let l = String(raw).trim().replace(/^["']+|["']+$/g, '').trim(); if (!l) continue;
    if (/^redirect to$/i.test(l)) continue;
    const isBare = !/[/\\]/.test(l) && !/^[a-z][a-z0-9+.-]*:/i.test(l) && !/\.[a-z]{2,}$/i.test(l.replace(/\?.*$/, ''));
    const n = normalizeUrl(isBare ? `/${bare}/${l}` : l); if (!n) continue;
    const key = n.path.toLowerCase(); if (seen.has(key)) continue; seen.add(key);
    const slug = slugOf(n.path);
    out.push({ path: n.path, slug, st: tokensOf(slug), pt: tokensOf(n.path) });
  }
  return out;
}
// Matches each old URL with a new target.
//   exact: the same path exists on the new side (no redirect is needed)    slug: the last part of the path matches
//   guess: the words in the last part overlap (score 0 to 1)               given: the user wrote "old,new" on the line
// opts: { keepQuery }. Returns { rows, skipped, counts }. row: { n, raw, from, conf, score, to, cands, note }; `to` is '' for "no redirect".
export function mapRedirects(oldLines, targets, opts = {}) {
  const rows = [], skipped = [];
  const byPath = new Map(targets.map((t, i) => [t.path.toLowerCase(), i]));
  const bySlug = new Map();
  const inv = new Map();
  targets.forEach((t, i) => {
    if (t.slug) { if (!bySlug.has(t.slug)) bySlug.set(t.slug, []); bySlug.get(t.slug).push(i); }
    for (const tk of t.st) { if (!inv.has(tk)) inv.set(tk, []); inv.get(tk).push(i); }
  });
  oldLines.forEach((rawLine, li) => {
    const line = String(rawLine).trim(); if (!line) return;
    const [oldRaw, newRaw] = splitPair(line);
    if (li === 0 && /^(redirect from|old( url)?s?|from|url)$/i.test(oldRaw)) return;
    const n = normalizeUrl(oldRaw);
    if (!n) { skipped.push({ raw: oldRaw, from: '', reason: 'This is not a web address or a path.' }); return; }
    const from = opts.keepQuery && n.query ? `${n.path}?${n.query}` : n.path;
    if (n.path === '/' && !(opts.keepQuery && n.query)) { skipped.push({ raw: oldRaw, from, reason: 'The home page address cannot be redirected.' }); return; }
    const rsv = reservedReason(n.path);
    if (rsv) { skipped.push({ raw: oldRaw, from, reason: rsv }); return; }
    const lower = n.path.toLowerCase();
    const noExt = lower.replace(FILE_EXT, '');
    if (noExt !== lower && byPath.has(noExt)) { skipped.push({ raw: oldRaw, from, reason: 'Shopify does not allow a redirect from a .html address to the same address without .html. Shopify already serves it.' }); return; }
    const row = { n: rows.length + 1, raw: oldRaw, from, conf: 'none', score: 0, to: '', cands: [], note: '' };
    // candidates by shared words
    const slug = slugOf(n.path), st = tokensOf(slug), pt = tokensOf(n.path);
    const hits = new Map();
    const lists = [...st].map(tk => inv.get(tk) || []).sort((x, y) => x.length - y.length);
    for (const l of lists) { if (l.length > 1500 && hits.size) continue; for (const i of l) hits.set(i, true); }
    const scored = [];
    for (const i of hits.keys()) { const t = targets[i]; scored.push([i, 0.8 * jaccard(st, t.st) + 0.2 * jaccard(pt, t.pt)]); }
    scored.sort((a, b) => b[1] - a[1] || a[0] - b[0]);
    row.cands = scored.slice(0, 8).map(x => targets[x[0]].path);
    if (newRaw) {
      const nn = normalizeUrl(newRaw);
      if (nn) { row.conf = 'given'; row.to = nn.path; row.score = 1; row.note = 'You gave this pair.'; if (!row.cands.includes(nn.path)) row.cands.unshift(nn.path); rows.push(row); return; }
    }
    if (byPath.has(lower)) { row.conf = 'exact'; row.to = targets[byPath.get(lower)].path; row.score = 1; row.note = 'The same path exists on the new side, so no redirect is needed.'; rows.push(row); return; }
    const same = slug ? bySlug.get(slug) : null;
    if (same && same.length) {
      let best = same[0], bs = -1;
      for (const i of same) { const s = jaccard(pt, targets[i].pt); if (s > bs) { bs = s; best = i; } }
      row.conf = 'slug'; row.to = targets[best].path; row.score = 1;
      row.note = same.length > 1 ? `${same.length - 1} other target${same.length > 2 ? 's share' : ' shares'} this ending. Check the choice.` : 'The last part of the path is the same.';
      const p = targets[best].path; if (!row.cands.includes(p)) row.cands.unshift(p);
    } else if (scored.length && scored[0][1] >= 0.4) {
      row.conf = 'guess'; row.score = scored[0][1]; row.to = targets[scored[0][0]].path; row.note = 'Matched on shared words. Check it.';
    } else row.note = 'No close match found.';
    rows.push(row);
  });
  const counts = { total: rows.length, exact: 0, slug: 0, guess: 0, given: 0, none: 0 };
  for (const r of rows) counts[r.conf]++;
  return { rows, skipped, counts };
}
// Turns the chosen pairs into the file. Removes self-redirects, duplicates and loops (and lists them), and shortens chains (A to B to C becomes A to C).
// Returns { csv, pairs, removed: [{ from, to, reason }], shortened: [{ from, via, to }], count, warnings }
export function buildRedirectFile(rows) {
  const removed = [], shortened = [], warnings = [];
  let list = rows.filter(r => r.to).map(r => ({ from: r.from, to: r.to }));
  const keep = [], seen = new Map();
  for (const r of list) {
    const lf = r.from.toLowerCase();
    if (lf === r.to.toLowerCase()) { removed.push({ ...r, reason: 'Redirects to itself, so it was removed.' }); continue; }
    if (seen.has(lf)) { const prev = seen.get(lf); removed.push({ ...r, reason: prev.to.toLowerCase() === r.to.toLowerCase() ? 'Duplicate of an earlier row.' : `The same Redirect from already points to ${prev.to}. The first row was kept.` }); continue; }
    seen.set(lf, r); keep.push(r);
  }
  // loops: follow each chain through the kept rows
  const map = new Map(keep.map(r => [r.from.toLowerCase(), r]));
  const state = new Map(); // from(lower) -> 'bad' | 'ok'
  const bad = new Map(), end = new Map();
  for (const r of keep) {
    const path = []; const idx = new Map(); let cur = r, loop = false;
    while (true) {
      const k = cur.from.toLowerCase();
      if (idx.has(k)) { loop = true; break; }
      idx.set(k, path.length); path.push(cur);
      const nx = map.get(cur.to.toLowerCase());
      if (!nx) break;
      cur = nx;
      if (path.length > 50) { loop = true; break; }
    }
    if (loop) { const at = idx.get(cur.from.toLowerCase()) ?? 0; path.forEach((p, i) => bad.set(p.from.toLowerCase(), i >= at ? 'loop' : 'into')); }
    else end.set(r.from.toLowerCase(), path);
  }
  const final = [];
  for (const r of keep) {
    const k = r.from.toLowerCase();
    if (bad.has(k)) { removed.push({ ...r, reason: bad.get(k) === 'loop' ? 'Part of a redirect loop (it leads back to where it started), so it was removed.' : 'Leads into a redirect loop, so it was removed.' }); continue; }
    const path = end.get(k) || [r];
    if (path.length > 1) { const last = path[path.length - 1]; shortened.push({ from: r.from, via: path.slice(1).map(p => p.from), to: last.to }); final.push({ from: r.from, to: last.to }); } else final.push(r);
  }
  // after shortening a row may point at its own start
  const pairs = [];
  for (const r of final) { if (r.from.toLowerCase() === r.to.toLowerCase()) removed.push({ ...r, reason: 'Redirects to itself, so it was removed.' }); else pairs.push(r); }
  if (pairs.length > REDIRECT_WARN) warnings.push(`This file has ${pairs.length.toLocaleString('en-US')} redirects. Large imports are easier to check in batches of ${REDIRECT_WARN.toLocaleString('en-US')} or fewer.`);
  if (pairs.length > SHOPIFY_REDIRECT_CAP) warnings.push(`Shopify's help page says a store can hold up to ${SHOPIFY_REDIRECT_CAP.toLocaleString('en-US')} URL redirects (Shopify Plus stores can hold more).`);
  const csv = REDIRECT_HEADERS.join(',') + '\n' + pairs.map(p => csvCell(p.from) + ',' + csvCell(p.to)).join('\n') + (pairs.length ? '\n' : '');
  return { csv, pairs, removed, shortened, count: pairs.length, warnings };
}

// ================================================================ policy generator
export const POLICY_KEYS = ['refund', 'shipping', 'privacy', 'terms'];
export const POLICY_NAMES = { refund: 'Refund policy', shipping: 'Shipping policy', privacy: 'Privacy policy', terms: 'Terms of service' };
const listWords = arr => (arr.length < 2 ? arr.join('') : arr.length === 2 ? arr.join(' and ') : arr.slice(0, -1).join(', ') + ' and ' + arr[arr.length - 1]);
const lines = s => String(s ?? '').split(/\r?\n/).map(x => x.trim()).filter(Boolean);
// Builds the four texts from the answers. Where an answer is missing the text carries a [bracketed] placeholder.
// a: { storeName, legalName, url, email, country, region, bizType, currency, returnDays, returnShip, restock, restockPct, refundMethod, refundDays, exchanges, unused, nonReturnable, returnAddress,
//      shipRegions, procMin, procMax, carriers, delivery, freeAbove, duties, tracking, collectEmails, analytics, analyticsTools, ads, adsPlatforms, euUk, payments, retention }
// Returns { refund, shipping, privacy, terms }, each { title, blocks: [{ t: 'h' | 'p' | 'li', text }], placeholders }
export function buildPolicies(a, today = '') {
  const mk = () => {
    const blocks = [], labels = new Set();
    const P = label => { labels.add(label); return `[${label}]`; };
    const val = (v, label) => (String(v ?? '').trim() ? String(v).trim() : P(label));
    return { blocks, P, val, h: t => blocks.push({ t: 'h', text: t }), p: t => blocks.push({ t: 'p', text: t }), li: t => blocks.push({ t: 'li', text: t }), count: () => labels.size };
  };
  const biz = a.bizType || '';
  const hasPhysical = biz !== 'digital';
  const hasDigital = biz === 'digital' || biz === 'both';
  const money = n => { const v = String(n ?? '').trim(); return v; };
  const finish = (title, d) => ({ title, blocks: d.blocks, placeholders: d.count() });
  const store = d => d.val(a.storeName, 'your store name');
  const email = d => d.val(a.email, 'your contact email');
  const intro = (d, what) => {
    const url = String(a.url || '').trim(), legal = String(a.legalName || '').trim();
    d.p(`${what} ${store(d)}${url ? ` (${url})` : ''}${legal ? `, which is operated by ${legal}` : ''}.`);
    d.p(`Last updated: ${today || d.P('date')}`);
  };

  // ---- refund
  const r = mk();
  r.blocks.push({ t: 'title', text: POLICY_NAMES.refund });
  intro(r, 'This refund policy applies to purchases from');
  if (hasPhysical) {
    r.h('Returns');
    r.p(`You can ask to return an item within ${r.val(a.returnDays, 'number of days')} days after it arrives.`);
    r.p(`Contact us at ${email(r)} before you send anything back, so we can tell you what to do next. Please include your order number.`);
    if (a.unused) r.p('To be accepted, items must be unused, in the same condition you received them, and in the original packaging.');
    r.h('Items that cannot be returned');
    const nr = lines(a.nonReturnable);
    if (nr.length) { r.p('These items cannot be returned:'); nr.forEach(x => r.li(x)); } else r.p(r.P('list the items that cannot be returned, or delete this section'));
    r.h('Return shipping');
    const rs = { customer: 'You pay for the cost of sending the item back.', store: 'We pay for the cost of sending the item back.', fault: 'If we sent the wrong item, or the item arrived damaged, we pay for return shipping. In all other cases you pay for return shipping.' }[a.returnShip];
    r.p(rs || r.P('say who pays for return shipping'));
    const addr = String(a.returnAddress || '').trim();
    r.p(addr ? `Send returns to: ${addr}` : 'After you contact us, we will tell you where to send the item.');
    r.h('Restocking fee');
    if (a.restock === 'none') r.p('We do not charge a restocking fee.');
    else if (a.restock === 'percent') r.p(`A restocking fee of ${r.val(a.restockPct, 'percentage')}% of the item price may be taken from your refund.`);
    else r.p(r.P('say whether you charge a restocking fee'));
  }
  if (hasDigital) {
    r.h('Digital products');
    r.p(r.P('say whether digital products can be refunded, and under what conditions'));
  }
  r.h('Refunds');
  const rm = { original: 'We return approved refunds to your original payment method.', credit: 'We issue approved refunds as store credit.', either: 'We return approved refunds to your original payment method, or as store credit if you ask for it.' }[a.refundMethod];
  r.p(rm || r.P('say how refunds are paid'));
  if (String(a.refundDays || '').trim()) r.p(`We process approved refunds within ${String(a.refundDays).trim()} days${hasPhysical ? ' of receiving the returned item' : ' of approving the request'}.`);
  r.p('After we process a refund, your bank or card company may need extra time to show it.');
  if (a.exchanges && hasPhysical) { r.h('Exchanges'); r.p(`If you want a different size, color or item, contact us at ${email(r)} and we will arrange an exchange if we have it in stock.`); }
  if (hasPhysical) { r.h('Damaged or wrong items'); r.p(`If your order arrives damaged or you received the wrong item, email ${email(r)} with your order number and a photo of the problem.`); }
  r.h('Contact us'); r.p(`If you have questions about this policy, email ${email(r)}.`);

  // ---- shipping
  const s = mk();
  s.blocks.push({ t: 'title', text: POLICY_NAMES.shipping });
  intro(s, 'This shipping policy applies to orders from');
  if (hasPhysical) {
    s.h('Where we ship'); s.p(`We ship to ${s.val(a.shipRegions, 'countries or regions you ship to')}.`);
    s.h('Order processing');
    const mn = String(a.procMin || '').trim(), mx = String(a.procMax || '').trim();
    s.p(mn && mx && mn !== mx ? `We process orders within ${mn} to ${mx} business days after payment.` : (mn || mx) ? `We process orders within ${mn || mx} business days after payment.` : `We process orders within ${s.P('processing time')} after payment.`);
    if (biz === 'dropship') s.p('Your order is fulfilled by our suppliers. Items in one order may ship separately and from different locations.');
    s.h('Carriers');
    const car = String(a.carriers || '').trim();
    s.p(car ? `We ship with ${car}.` : `We ship with ${s.P('carriers you use')}.`);
    s.h('Delivery times');
    const est = lines(a.delivery);
    if (est.length) { s.p('Estimated delivery times after your order ships:'); est.forEach(x => s.li(x)); } else s.p(s.P('delivery time for each shipping option'));
    s.p('Delivery times are estimates. Carriers can be delayed by weather, customs and other events outside our control.');
    s.h('Shipping costs');
    const fa = money(a.freeAbove), cur = String(a.currency || '').trim();
    s.p('Shipping costs are calculated at checkout, before you pay.');
    if (fa) s.p(`Orders of ${cur || s.P('currency')} ${fa} or more ship free.`);
    if (a.duties === 'customer') { s.h('International orders'); s.p('You are responsible for any import duties, taxes and customs fees charged by the country you ship to.'); }
    else if (a.duties === 'included') { s.h('International orders'); s.p('Import duties and taxes for international orders are included in your order total at checkout.'); }
    if (a.tracking) { s.h('Tracking'); s.p('We email you a tracking number when your order ships.'); }
    s.h('Lost or damaged parcels'); s.p(`If your order is lost or arrives damaged, email ${email(s)} with your order number.`);
  }
  if (hasDigital) { s.h('Digital products'); s.p('Digital products are delivered electronically, by email or a download link. Nothing is shipped.'); }
  s.h('Contact us'); s.p(`If you have questions about shipping, email ${email(s)}.`);

  // ---- privacy
  const v = mk();
  v.blocks.push({ t: 'title', text: POLICY_NAMES.privacy });
  intro(v, 'This privacy policy explains how we collect, use and share personal information when you visit or buy from');
  const where = [String(a.region || '').trim(), String(a.country || '').trim()].filter(Boolean).join(', ');
  v.h('Who we are');
  v.p(`${store(v)} is based in ${where || v.P('state or region and country')}. You can contact us at ${email(v)}.`);
  const plat = String(a.platform || '').trim() || v.P('store platform');
  v.p(`Our online store is built on ${plat}. ${plat} processes information for us so that the store, cart and checkout work.`);
  v.h('Information we collect');
  v.li('Order details: your name, email address, billing and shipping address, phone number if you give one, and the items you order.');
  v.li('Payment information: you enter your payment details with our payment providers, ' + (String(a.payments || '').trim() ? `which are ${String(a.payments).trim()}` : `which are ${v.P('payment providers you use')}`) + '.');
  v.li('Technical information: your IP address, browser, device and the pages you view, collected with cookies and similar technologies.');
  if (a.collectEmails) v.li('Your email address and name if you sign up for our emails.');
  v.li('Messages you send us.');
  v.h('How we use information');
  v.li('To take and deliver your orders, and to give you order updates.');
  v.li('To answer your questions and give support.');
  if (a.collectEmails) v.li(`To send you marketing emails if you signed up. You can unsubscribe at any time with the link in our emails or by emailing ${email(v)}.`);
  v.li('To detect and prevent fraud and misuse.');
  if (a.analytics || a.ads) v.li('To understand how people use our store and to measure our advertising.');
  v.li('To meet legal and tax requirements.');
  if (a.analytics) { v.h('Analytics'); v.p(`We use ${String(a.analyticsTools || '').trim() || v.P('analytics tools you use')} to see how visitors use our store.`); }
  if (a.ads) { v.h('Advertising'); v.p(`We use advertising pixels from ${String(a.adsPlatforms || '').trim() || v.P('advertising platforms you use')} to measure our ads and to show our ads to people who visited our store. These providers may collect information with cookies and similar technologies.`); }
  v.h('Cookies');
  v.p('Our store uses cookies, which are small files saved on your device. Some are needed for the cart and checkout to work.' + (a.analytics || a.ads ? ' Others help us measure visits and advertising.' : ''));
  v.p('You can block or delete cookies in your browser settings. Parts of the store may stop working if you do.');
  v.h('Who we share information with');
  v.li('Shopify, which hosts our store.');
  v.li(`Our payment providers: ${String(a.payments || '').trim() || v.P('payment providers you use')}.`);
  if (hasPhysical) v.li(`Carriers that deliver your order: ${String(a.carriers || '').trim() || v.P('carriers you use')}.`);
  if (a.analytics) v.li(`Analytics providers: ${String(a.analyticsTools || '').trim() || v.P('analytics tools you use')}.`);
  if (a.ads) v.li(`Advertising providers: ${String(a.adsPlatforms || '').trim() || v.P('advertising platforms you use')}.`);
  if (a.collectEmails) v.li('Email service providers that send our emails.');
  v.li('Authorities or other parties when the law requires it.');
  v.h('How long we keep information');
  v.p(String(a.retention || '').trim() ? `We keep personal information for ${String(a.retention).trim()}.` : `We keep personal information for ${v.P('how long you keep order and customer records')}.`);
  v.h('Your choices');
  v.p(`You can ask us to give you a copy of your personal information, correct it or delete it. Email ${email(v)}. We may need to keep some information, for example to meet legal or tax requirements.`);
  if (a.euUk) {
    v.h('Customers in the EU and the UK');
    v.p('If you are in the European Economic Area or the United Kingdom, you may have rights under data protection law. These can include the right to access your personal data, have it corrected or deleted, object to or restrict some uses, and receive a copy in a portable format. You may also be able to complain to your local data protection authority.');
    v.p(v.P('describe the legal basis you rely on for each use of personal data, with advice from a lawyer'));
    v.p(v.P('describe where personal data is sent outside the EU and the UK, and the safeguards you use'));
  }
  v.h('Changes to this policy');
  v.p('We may update this policy from time to time. The date at the top shows when it was last changed.');
  v.h('Contact us'); v.p(`If you have questions about this policy, email ${email(v)}.`);

  // ---- terms
  const t = mk();
  t.blocks.push({ t: 'title', text: POLICY_NAMES.terms });
  intro(t, 'These terms of service apply when you visit or buy from');
  t.p('By using our store or placing an order, you agree to these terms. If you do not agree, please do not use the store.');
  t.h('Using our store');
  t.p('You must be old enough to make a binding contract where you live. You agree to use the store only for lawful purposes and to give us correct information when you order.');
  t.h('Products and prices');
  t.p(`We try to describe and show our products accurately. Colors may look different on your screen.${biz === 'dropship' ? ' Some products come from third-party suppliers.' : ''}`);
  t.p(`Prices are shown in ${String(a.currency || '').trim() || t.P('currency')}. We can change prices and product availability at any time.`);
  t.h('Orders and payment');
  t.p('When you place an order you are asking to buy the products. We can accept or refuse an order, and we can cancel an order, for example if a product is unavailable or a price was wrong. If we cancel an order you already paid for, we will refund it.');
  t.p(`Payments are processed by ${String(a.payments || '').trim() || t.P('payment providers you use')}.`);
  t.h('Shipping, returns and refunds');
  t.p('Our shipping policy and refund policy are part of these terms.');
  t.h('Intellectual property');
  t.p(`The content of this store, including text, images, logos and designs, belongs to ${String(a.legalName || '').trim() || store(t)} or its licensors. You may not copy or use it without our written permission.`);
  t.h('What you may not do');
  t.li('Break the law or use the store to harm others.');
  t.li('Try to get into our systems or interfere with how the store works.');
  t.li('Use the store to send spam or harmful code.');
  t.h('Disclaimer');
  t.p('We provide the store and products as they are. We do not promise that the store will always be available or free of errors, to the extent the law allows.');
  t.h('Limit on our liability');
  t.p('To the extent the law allows, we are not responsible for indirect or consequential losses arising from your use of the store or products. Nothing in these terms limits any right you have under law that cannot be limited.');
  t.h('Governing law');
  t.p(`These terms are governed by the laws of ${where || t.P('state or region and country')}.`);
  t.h('Changes to these terms');
  t.p('We may update these terms from time to time. The date at the top shows when they were last changed.');
  t.h('Contact us'); t.p(`If you have questions about these terms, email ${email(t)}.`);

  return { refund: finish(POLICY_NAMES.refund, r), shipping: finish(POLICY_NAMES.shipping, s), privacy: finish(POLICY_NAMES.privacy, v), terms: finish(POLICY_NAMES.terms, t) };
}
// Plain text for Copy and .txt download: title, then headings on their own line, paragraphs separated by a blank line.
export function policyToText(doc) {
  const out = [];
  for (const b of doc.blocks) {
    if (b.t === 'title') out.push(b.text.toUpperCase());
    else if (b.t === 'h') out.push(b.text);
    else if (b.t === 'li') { if (out.length && out[out.length - 1].startsWith('- ')) out[out.length - 1] += '\n- ' + b.text; else out.push('- ' + b.text); } else out.push(b.text);
  }
  return out.join('\n\n') + '\n';
}
