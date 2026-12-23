// Reading search term reports and deciding what to block or add. No DOM here.
import { parseCSV, num, userError } from './lib.js';

export const FIELDS = [
  { k: 'term', label: 'Search term', req: true, re: [/^customer search term$/, /^search term$/, /search ?term(?!.*(match|impression))/, /search query|^query$/] },
  { k: 'clicks', label: 'Clicks', req: true, re: [/^clicks$/, /^interactions$/] },
  { k: 'spend', label: 'Spend or cost', req: true, re: [/^spend\b/, /^cost$/, /^(total )?cost(?!.*(per|\/))/, /spend/] },
  { k: 'orders', label: 'Orders or conversions', re: [/total orders/, /^orders$/, /^purchases\b/, /^conversions$/, /^conv\.?$/, /orders(?!.*rate)/] },
  { k: 'sales', label: 'Sales or conversion value', re: [/total sales/, /^sales\b/, /^conv\.? value$/, /^(total )?conv(ersion)?\.? value(?!.*\/)/, /sales(?!.*(acos|roas|cost))/] },
  { k: 'impressions', label: 'Impressions', re: [/^impressions$/, /^impr\.?$/] },
  { k: 'campaign', label: 'Campaign', re: [/^campaign name$/, /^campaign$/, /^campaign name \(/] },
  { k: 'adgroup', label: 'Ad group', re: [/^ad group name$/, /^ad group$/, /^ad group name \(/] },
  { k: 'matchtype', label: 'Match type', re: [/^match type$/, /^search terms? match type$/] },
  { k: 'targeting', label: 'Keyword or targeting', re: [/^targeting$/, /^keyword( text)?$/] },
  { k: 'status', label: 'Added or excluded (Google)', re: [/^added\/excluded$/] },
  { k: 'campaignId', label: 'Campaign ID (bulk file)', re: [/^campaign id$/] },
  { k: 'adgroupId', label: 'Ad group ID (bulk file)', re: [/^ad group id$/] },
];
// Clicks and impressions are whole numbers, so 1.034 and 1 034 both mean one thousand and thirty-four.
const count = v => { const t = String(v ?? '').trim(); return /^\d{1,3}([.\s]\d{3})+$/.test(t) ? Number(t.replace(/\D/g, '')) : num(t); };
const clean = h => String(h).replace(/\s+/g, ' ').trim().toLowerCase();
export function guessMap(headers) {
  const low = headers.map(clean), map = {}, used = new Set();
  for (const f of FIELDS) {
    map[f.k] = -1;
    for (const re of f.re) { const i = low.findIndex((h, j) => !used.has(j) && re.test(h)); if (i >= 0) { map[f.k] = i; used.add(i); break; } }
  }
  return map;
}
export const guessPlatform = headers => headers.map(clean).some(h => /^(impr\.?|cost|conversions|conv\. value|added\/excluded)$/.test(h)) ? 'google' : 'amazon';

export async function readReport(file) {
  if (!file.size) throw userError('That file is empty. Download the search term report again and upload the CSV.');
  if (file.size > 25 * 1024 * 1024) throw userError('That file is larger than 25 MB. Choose a shorter date range and download the report again.');
  const b = new Uint8Array(await file.arrayBuffer());
  if (/\.xls[xmb]?$/i.test(file.name) || (b[0] === 0x50 && b[1] === 0x4B) || (b[0] === 0xD0 && b[1] === 0xCF)) throw userError('Excel and zip files are not supported. Open the report, choose Save As, pick CSV, then upload that file.');
  const enc = b[0] === 0xFF && b[1] === 0xFE ? 'utf-16le' : b[0] === 0xFE && b[1] === 0xFF ? 'utf-16be' : 'utf-8';
  return new TextDecoder(enc).decode(b);
}
// Skips the title lines Google Ads puts above the header, and finds the separator from the header line itself.
export function parseReport(text) {
  const lines = String(text).replace(/^﻿/, '').split(/\r\n|\n|\r/);
  const looksHead = l => /search ?term|search query|\bquery\b/i.test(l) && /[,;\t]/.test(l) && /click|cost|spend|impr/i.test(l);
  let at = lines.slice(0, 30).findIndex(looksHead);
  if (at < 0) at = Math.max(0, lines.slice(0, 30).findIndex(l => l.split(/[,;\t]/).length > 2));
  const rows = parseCSV(lines.slice(at).join('\n'));
  if (rows.length < 2) throw userError('No data rows were found. Upload a search term report saved as CSV.');
  if (rows.length > 200001) throw userError('That report has more than 200,000 rows. Choose a shorter date range.');
  const headers = rows[0].map(x => x.trim());
  if (headers.length < 3) throw userError('That file does not look like a search term report. It needs columns for the search term, clicks and spend.');
  return { headers, rows: rows.slice(1) };
}

export const words = s => String(s).toLowerCase().normalize('NFKC').replace(/[^\p{L}\p{M}\p{N}'&.+-]+/gu, ' ').split(' ').map(w => w.replace(/^[.'&+-]+|[.'&-]+$/g, '')).filter(Boolean);
export const phraseList = s => String(s || '').split(/[\n,;]+/).map(x => words(x).join(' ')).filter(Boolean);
const has = (termWords, phrase) => (' ' + termWords + ' ').includes(' ' + phrase + ' ');
const isAsin = t => /^b0[a-z0-9]{8}$/i.test(t.trim());
const STOP = new Set('a an and are as at be by for from in is it of on or that the this to with your my me de la el para le les und der die für'.split(' '));

// Rows -> records, using the column mapping. Total rows are skipped.
export function records({ rows }, map) {
  const out = [];
  const get = (r, k) => (map[k] >= 0 ? String(r[map[k]] ?? '').trim() : '');
  for (const r of rows) {
    const term = get(r, 'term').replace(/\s+/g, ' ');
    if (!term || /^(total\b.*:|total:|--)/i.test(term) || /^total$/i.test(get(r, 'campaign'))) continue;
    out.push({
      term, campaign: get(r, 'campaign'), adgroup: get(r, 'adgroup'), matchtype: get(r, 'matchtype'), targeting: get(r, 'targeting'), status: get(r, 'status'),
      campaignId: get(r, 'campaignId'), adgroupId: get(r, 'adgroupId'),
      impressions: count(get(r, 'impressions')), clicks: count(get(r, 'clicks')), spend: num(get(r, 'spend')), orders: num(get(r, 'orders')), sales: num(get(r, 'sales')),
    });
  }
  return out;
}

const M = ['impressions', 'clicks', 'spend', 'orders', 'sales'];
const addInto = (t, r) => { for (const k of M) t[k] += r[k]; };
function group(list, keyOf, init) {
  const m = new Map();
  for (const r of list) { const k = keyOf(r); let g = m.get(k); if (!g) m.set(k, g = init(r)); addInto(g, r); }
  return m;
}
const zero = () => ({ impressions: 0, clicks: 0, spend: 0, orders: 0, sales: 0 });
export const acos = t => (t.sales > 0 ? t.spend / t.sales * 100 : null);

// Limits as commonly documented by each platform; the user checks the current rules.
const LIMIT = { amazon: { phrase: 4, exact: 10, broad: 10 }, google: { phrase: 10, exact: 10, broad: 10 } };
export const keywordText = (term, platform) => String(term).toLowerCase()
  .replace(platform === 'google' ? /[!@%,*\\^()={}[\];~`<>?|"$:]/g : /[!@%,*\\^()={}[\];~`<>?|"$:#_/]/g, ' ').replace(/\s+/g, ' ').trim();

export function analyse(recs, o) {
  const platform = o.platform, level = o.level;
  const scopeKey = r => level === 'adgroup' ? r.campaign + '\u0001' + r.adgroup : r.campaign;
  const exactKw = new Set();
  for (const r of recs) if (/^exact( match)?$/i.test(r.matchtype) && r.targeting) exactKw.add(scopeKey(r) + '\u0001' + words(r.targeting).join(' '));
  const terms = [...group(recs, r => scopeKey(r) + '\u0001' + r.term.toLowerCase(), r => ({
    term: r.term.toLowerCase(), campaign: r.campaign, adgroup: level === 'adgroup' ? r.adgroup : '', campaignId: r.campaignId, adgroupId: level === 'adgroup' ? r.adgroupId : '',
    scope: scopeKey(r), status: '', ...zero(),
  })).values()];
  const status = new Map();
  for (const r of recs) if (r.status && !/none/i.test(r.status)) status.set(scopeKey(r) + '\u0001' + r.term.toLowerCase(), r.status);
  const statusOf = t => status.get(t.scope + '\u0001' + t.term) || '';

  const brand = phraseList(o.brand), keep = phraseList(o.protect);
  const minClicks = o.minClicks, maxSpend = o.maxSpend;
  const wasteful = t => t.orders <= 0 && t.sales <= 0 && ((minClicks > 0 && t.clicks >= minClicks) || (maxSpend > 0 && t.spend >= maxSpend));
  const total = { ...zero(), noSaleSpend: 0, noSaleTerms: 0 };
  const block = [], add = [], high = [], shielded = [], skipped = [], asinBlock = [], asinAdd = [];

  for (const t of terms) {
    addInto(total, t);
    t.words = words(t.term).join(' ');
    t.acos = acos(t); t.cpc = t.clicks > 0 ? t.spend / t.clicks : 0;
    t.brand = brand.some(b => has(t.words, b));
    t.protected = t.brand || keep.some(p => has(t.words, p));
    t.asin = isAsin(t.term);
    const st = statusOf(t), none = t.orders <= 0 && t.sales <= 0;
    if (none && t.spend > 0) { total.noSaleSpend += t.spend; total.noSaleTerms++; }
    t.decision = 'Keep watching'; t.reason = none ? 'No sale yet, below your limits' : 'Has sales, below your add rule';
    const tooHigh = !none && o.maxAcos > 0 && t.acos != null && t.acos > o.maxAcos;
    let why = '';
    if (wasteful(t)) why = minClicks > 0 && t.clicks >= minClicks ? `${t.clicks} clicks, no sale` : `spend ${t.spend.toFixed(2)}, no sale`;
    else if (tooHigh) {
      t.decision = 'High ACoS'; t.reason = `ACoS ${t.acos.toFixed(0)}% is above ${o.maxAcos}%`;
      if (o.blockHigh) why = t.reason; else high.push(t);
    }
    if (why) {
      if (t.protected) { t.decision = 'Protected'; t.reason = `${why}; ${t.brand ? 'contains a brand term' : 'contains a protected word'}`; shielded.push(t); }
      else if (/excluded/i.test(st)) { t.decision = 'Already excluded'; t.reason = why; }
      else { t.decision = 'Block'; t.reason = why; (t.asin ? asinBlock : block).push(t); }
      continue;
    }
    if (!tooHigh && !none && o.minOrders > 0 && t.orders >= o.minOrders && (!(o.targetAcos > 0) || (t.acos != null && t.acos <= o.targetAcos))) {
      if (/added/i.test(st) || exactKw.has(t.scope + '\u0001' + t.words)) { t.decision = 'Already a keyword'; t.reason = 'Already targeted in this report'; }
      else if (t.brand && o.skipBrand) { t.decision = 'Brand term'; t.reason = 'Left out of the add list'; }
      else { t.decision = 'Add'; t.reason = `${+t.orders.toFixed(2)} orders` + (t.acos != null ? `, ACoS ${t.acos.toFixed(0)}%` : ''); (t.asin ? asinAdd : add).push(t); }
    }
  }

  // ---- word groups (1 to 3 words) ----
  const grams = [[], [], []];
  for (const n of [1, 2, 3]) {
    const m = new Map();
    for (const t of terms) {
      if (t.asin) continue;
      const w = t.words.split(' '), seen = new Set();
      for (let i = 0; i + n <= w.length; i++) seen.add(w.slice(i, i + n).join(' '));
      for (const g of seen) { let e = m.get(g); if (!e) m.set(g, e = { gram: g, n, terms: 0, ...zero() }); e.terms++; addInto(e, t); }
    }
    grams[n - 1] = [...m.values()].filter(e => !(n === 1 && (STOP.has(e.gram) || e.gram.length < 2))).map(e => ({ ...e, acos: acos(e), waste: e.orders <= 0 && e.sales <= 0 }))
      .sort((a, b) => (b.waste - a.waste) || b.spend - a.spend);
  }

  // a keyword needs an ad group: at campaign level use the one where the term sold most
  if (level === 'campaign' && (add.length || asinAdd.length)) {
    const best = new Map();
    for (const g of group(recs, r => [r.campaign, r.adgroup, r.term.toLowerCase()].join('\u0001'), r => ({ key: r.campaign + '\u0001' + r.term.toLowerCase(), adgroup: r.adgroup, ...zero() })).values())
      if (!best.has(g.key) || g.orders > best.get(g.key).orders) best.set(g.key, g);
    for (const t of add.concat(asinAdd)) t.adgroup = best.get(t.scope + '\u0001' + t.term)?.adgroup || '';
  }

  // ---- negative keyword rows ----
  // Terms a negative must never catch: the ones that sell and the protected ones.
  const keepers = terms.filter(t => t.orders > 0 || t.sales > 0 || t.protected || t.decision === 'Add');
  const neg = [], notes = { tooLong: 0, downgraded: 0, covered: 0 };
  const push = (t, text, match, source) => neg.push({ campaign: t.campaign, adgroup: t.adgroup, campaignId: t.campaignId, adgroupId: t.adgroupId, scope: t.scope, text, match, source, spend: t.spend, clicks: t.clicks });
  const fits = (text, match) => text.split(' ').length <= LIMIT[platform][match] && text.length <= 80;
  const subPhrases = (str, lengths) => { const w = str.split(' '), out = new Set(); for (const n of lengths) for (let i = 0; i + n <= w.length; i++) out.add(w.slice(i, i + n).join(' ')); return out; };

  // phrase negatives: words the user typed, plus repeated waste words when asked. One pass over the terms.
  const picks = new Map(phraseList(o.manual).map(g => [g, true]));
  if (o.useGrams) for (const list of grams) for (const e of list)
    if (e.waste && e.terms >= 2 && ((minClicks > 0 && e.clicks >= minClicks) || (maxSpend > 0 && e.spend >= maxSpend)) && !picks.has(e.gram)) picks.set(e.gram, false);
  const lengths = [...new Set([...picks.keys()].map(g => g.split(' ').length))];
  const found = new Map(), unsafe = new Set(), scopes = new Map();
  for (const t of terms) {
    if (!scopes.has(t.scope)) scopes.set(t.scope, t);
    const keeper = t.protected || t.orders > 0 || t.sales > 0;
    for (const g of subPhrases(t.words, lengths)) {
      if (!picks.has(g)) continue;
      if (keeper) unsafe.add(t.scope + '\u0001' + g);
      let m = found.get(g); if (!m) found.set(g, m = new Map());
      let sum = m.get(t.scope); if (!sum) m.set(t.scope, sum = { ...t, ...zero() });
      addInto(sum, t);
    }
  }
  const phraseAt = new Set(), used = new Set();
  for (const [w, manual] of [...picks].sort((a, b) => a[0].split(' ').length - b[0].split(' ').length)) {
    if (brand.concat(keep).some(x => has(w, x) || has(x, w))) continue;
    if ([...subPhrases(w, [1, 2, 3])].some(x => used.has(x))) continue; // a shorter phrase already covers it
    const text = keywordText(w, platform);
    if (!text || !fits(text, 'phrase')) continue;
    for (const [scope, first] of scopes) {
      const t = found.get(w)?.get(scope) || (manual ? { ...first, ...zero() } : null);
      if (!t || unsafe.has(scope + '\u0001' + w)) continue;
      push(t, text, 'phrase', manual ? 'your word list' : 'repeated waste words'); phraseAt.add(scope + '\u0001' + text); used.add(w);
    }
  }
  const allLengths = [...Array(10).keys()].map(i => i + 1);
  // inverted index of keeper words, so phrase and broad negatives can be checked quickly
  const index = new Map();
  if (o.negMatch !== 'exact') for (const k of keepers) for (const w of new Set(k.words.split(' '))) { const key = k.scope + '\u0001' + w; (index.get(key) || index.set(key, []).get(key)).push(k); }
  const catches = (t, match) => {
    const w = [...new Set(t.words.split(' '))];
    const lists = w.map(x => index.get(t.scope + '\u0001' + x) || []).sort((a, b) => a.length - b.length);
    return (lists[0] || []).some(k => (match === 'phrase' ? has(k.words, t.words) : w.every(x => has(k.words, x))));
  };
  for (const t of block) {
    const text = keywordText(t.term, platform);
    if ([...subPhrases(words(text).join(' '), allLengths)].some(p => phraseAt.has(t.scope + '\u0001' + p))) { notes.covered++; continue; }
    let match = o.negMatch;
    if (match !== 'exact' && (!fits(text, match) || catches(t, match))) { match = 'exact'; notes.downgraded++; }
    if (!text || !fits(text, match)) { notes.tooLong++; skipped.push(t); continue; }
    push(t, text, match, 'search term');
  }

  const adds = [];
  for (const t of add) {
    const text = keywordText(t.term, platform);
    if (!text || !fits(text, o.addMatch)) { notes.tooLong++; skipped.push(t); continue; }
    adds.push({ ...t, text, match: o.addMatch, bid: t.cpc });
  }

  const by = k => (a, b) => b[k] - a[k];
  block.sort(by('spend')); asinBlock.sort(by('spend')); high.sort(by('spend')); shielded.sort(by('spend')); add.sort(by('sales')); adds.sort((a, b) => b.sales - a.sales || b.orders - a.orders); neg.sort(by('spend'));
  const wasted = block.concat(asinBlock).filter(t => t.orders <= 0 && t.sales <= 0).reduce((a, t) => a + t.spend, 0);
  const converting = terms.reduce((a, t) => a + (t.orders > 0 || t.sales > 0 ? t.spend : 0), 0);
  total.acos = acos(total);
  return { terms, total, wasted, converting, block, neg, add: adds, high, shielded, skipped, asinBlock, asinAdd, grams, notes };
}
