// The paid download: upload-style CSV files, the full analysis and a PDF summary, in one zip.
import { csvBlob, zipBlob, report, money } from './lib.js';

const dec = v => (Math.round(v * 100) / 100).toFixed(2);
const pct = v => (v == null ? '' : dec(v));
const NEG = { exact: 'Negative Exact', phrase: 'Negative Phrase', broad: 'Negative Broad' };
const KW = { exact: 'Exact', phrase: 'Phrase', broad: 'Broad' };
const metric = t => [t.impressions, t.clicks, dec(t.spend), +t.orders.toFixed(2), dec(t.sales), pct(t.acos)];
const METRIC_H = ['Impressions', 'Clicks', 'Spend', 'Orders', 'Sales', 'ACoS %'];

export function platformFiles(res, o) {
  const files = [], ag = o.level === 'adgroup';
  const add = (name, rows) => files.push({ name, blob: csvBlob(rows) });
  if (o.platform === 'google') {
    // Google Ads Editor column names
    if (res.neg.length) add('google-negative-keywords.csv', [['Campaign', ...(ag ? ['Ad group'] : []), 'Keyword', 'Criterion Type'], ...res.neg.map(n => [n.campaign, ...(ag ? [n.adgroup] : []), n.text, ag ? NEG[n.match] : 'Campaign ' + NEG[n.match]])]);
    if (res.add.length) add('google-new-keywords.csv', [['Campaign', 'Ad group', 'Keyword', 'Criterion Type', 'Max CPC'], ...res.add.map(t => [t.campaign, t.adgroup, t.text, KW[t.match], dec(t.bid)])]);
    return files;
  }
  if (res.neg.length) {
    add('amazon-negative-keywords.csv', [['Campaign Name', ...(ag ? ['Ad Group Name'] : []), 'Keyword Text', 'Match Type'], ...res.neg.map(n => [n.campaign, ...(ag ? [n.adgroup] : []), n.text, NEG[n.match]])]);
    const groups = new Map();
    for (const n of res.neg) { const k = [n.campaign || 'No campaign column', ag ? n.adgroup : '', NEG[n.match]].filter(Boolean).join(' | '); (groups.get(k) || groups.set(k, []).get(k)).push(n.text); }
    files.push({ name: 'amazon-paste-lists.txt', blob: new Blob([[...groups].map(([k, v]) => `=== ${k} ===\r\n${v.join('\r\n')}`).join('\r\n\r\n') + '\r\n'], { type: 'text/plain' }) });
    const ids = res.neg.filter(n => n.campaignId && (!ag || n.adgroupId));
    if (ids.length) add('amazon-bulk-sheet-rows.csv', [['Product', 'Entity', 'Operation', 'Campaign ID', 'Ad Group ID', 'State', 'Keyword Text', 'Match Type'], ...ids.map(n => ['Sponsored Products', ag ? 'Negative keyword' : 'Campaign negative keyword', 'Create', n.campaignId, ag ? n.adgroupId : '', 'enabled', n.text, n.match === 'exact' ? 'negativeExact' : 'negativePhrase'])]);
  }
  if (res.add.length) add('amazon-new-keywords.csv', [['Campaign Name', 'Ad Group Name', 'Keyword Text', 'Match Type', 'Bid (your average CPC)'], ...res.add.map(t => [t.campaign, t.adgroup, t.text, KW[t.match], dec(t.bid)])]);
  if (res.asinBlock.length) add('amazon-negative-product-targets.csv', [['Campaign Name', 'Ad Group Name', 'ASIN', ...METRIC_H], ...res.asinBlock.map(t => [t.campaign, t.adgroup, t.term.toUpperCase(), ...metric(t)])]);
  if (res.asinAdd.length) add('amazon-new-product-targets.csv', [['Campaign Name', 'Ad Group Name', 'ASIN', ...METRIC_H], ...res.asinAdd.map(t => [t.campaign, t.adgroup, t.term.toUpperCase(), ...metric(t)])]);
  return files;
}

async function summaryPdf(res, o) {
  if (document.fonts) await document.fonts.load('700 32px "Schibsted Grotesk"').catch(() => {});
  const m = money(o.currency), r = report({ paper: o.paper });
  r.title('Search term clean-up report', `${o.platform === 'google' ? 'Google Ads' : 'Amazon Sponsored Products'}, ${o.fileName}. Amounts in ${o.currency}.`);
  r.tiles([
    { label: 'Total spend', value: m(res.total.spend) }, { label: 'Spend on block list, no sales', value: m(res.wasted), color: '#9F1239' },
    { label: 'Total sales', value: m(res.total.sales) }, { label: 'Overall ACoS', value: res.total.acos == null ? 'n/a' : res.total.acos.toFixed(1) + '%' },
    { label: 'Search terms', value: res.terms.length }, { label: 'Negative keywords', value: res.neg.length }, { label: 'Keywords to add', value: res.add.length }, { label: 'ASIN targets to block', value: res.asinBlock.length },
  ]);
  r.heading('Rules used');
  r.pairs([
    ['Block without a sale', [o.minClicks > 0 && `${o.minClicks} or more clicks`, o.maxSpend > 0 && `spend of ${m(o.maxSpend)} or more`].filter(Boolean).join(', or ') || 'off'],
    ['ACoS limit', o.maxAcos > 0 ? `${o.maxAcos}% (${o.blockHigh ? 'added to the block list' : 'listed for bid review'})` : 'off'],
    ['Add as keyword', o.minOrders > 0 ? `${o.minOrders} or more orders` + (o.targetAcos > 0 ? `, ACoS ${o.targetAcos}% or lower` : '') : 'off'],
    ['Level', o.level === 'adgroup' ? 'Ad group' : 'Campaign'], ['Protected words', o.protect || 'none'], ['Brand terms', o.brand || 'none'],
  ]);
  const n = res.notes;
  if (n.downgraded) r.text(`Negatives to exact so they cannot block a term that sells or is protected, or because of word limits: ${n.downgraded}.`);
  if (n.covered) r.text(`Terms already covered by a phrase negative, not listed twice: ${n.covered}.`);
  if (n.tooLong) r.text(`Terms longer than the usual keyword limits, left out of the keyword files: ${n.tooLong}.`);
  const table = (title, list, cols, row) => {
    if (!list.length) return;
    r.heading(title + (list.length > 30 ? ` (top 30 of ${list.length}, all in the CSV files)` : ''));
    r.table(cols, list.slice(0, 30).map(row));
  };
  const cols = [{ t: 'Term', w: 5 }, { t: 'Campaign', w: 3 }, { t: 'Clicks', w: 1, a: 'right' }, { t: 'Spend', w: 1.5, a: 'right' }, { t: 'Sales', w: 1.5, a: 'right' }];
  const row = t => [t.term, t.campaign, String(t.clicks), m(t.spend), m(t.sales)];
  table('Terms to block', res.block, cols, row);
  table('Keywords to add', res.add, cols, row);
  table('High ACoS, review the bid', res.high, cols, row);
  table('Protected terms that met a block rule', res.shielded, cols, row);
  const waste = res.grams.flat().filter(g => g.waste && g.terms > 1).sort((a, b) => b.spend - a.spend);
  table('Words and phrases that spend without selling', waste, [{ t: 'Words', w: 5 }, { t: 'Terms', w: 1, a: 'right' }, { t: 'Clicks', w: 1, a: 'right' }, { t: 'Spend', w: 1.5, a: 'right' }], g => [g.gram, String(g.terms), String(g.clicks), m(g.spend)]);
  r.heading('Before you upload');
  r.text('Review every list first. Check the import preview in your ad platform, and check its current keyword rules: column names and limits can change.');
  r.finish('Made from your own search term report');
  return r.toPdf();
}

export async function buildZip(res, o) {
  const files = platformFiles(res, o);
  files.push({ name: 'all-terms-with-decisions.csv', blob: csvBlob([['Search term', 'Campaign', 'Ad group', ...METRIC_H, 'Decision', 'Reason'], ...res.terms.slice().sort((a, b) => b.spend - a.spend).map(t => [t.term, t.campaign, t.adgroup, ...metric(t), t.decision, t.reason])]) });
  files.push({ name: 'word-analysis.csv', blob: csvBlob([['Words', 'Word count', 'Search terms', ...METRIC_H], ...res.grams.flat().map(g => [g.gram, g.n, g.terms, ...metric(g)])]) });
  files.push({ name: 'summary-report.pdf', blob: await summaryPdf(res, o) });
  return { name: 'search-term-cleanup.zip', blob: await zipBlob(files) };
}
