// Profit report export: a multi-page PDF with charts, plus CSV files, in one zip.
import { report, csvBlob, zipBlob, money, FONT } from './lib.js';

const BLUE = '#4558E8', NAVY = '#1B2342', TEAL = '#0F766E', RED = '#B42318', GREY = '#8A91AB';
const MONTH = m => new Date(m + '-01T00:00:00').toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
const pct = v => (v == null ? 'n/a' : (v * 100).toFixed(1) + '%');
const x2 = v => (v == null ? 'n/a' : v.toFixed(2) + 'x');
const r2 = v => (Math.round((v + Number.EPSILON) * 100) / 100).toFixed(2);

// The steps from sales down to profit, shared with the on-screen chart.
export const bridge = t => [
  ['Sales', t.gross], ['Refunds', -t.refund], ['Product cost', -t.cogs], ['Fees', -t.fee], ['Shipping', -t.ship], ['Ads', -t.ads], ['Fixed and other', -(t.fixed + t.other)], ['Net profit', t.profit],
];

function chartArea(R, height) {
  R.need(height + 20);
  const c = { x: R.M, y: R.y, w: R.W - 2 * R.M, h: height };
  R.y += height + 30;
  return c;
}
function text(g, t, x, y, size, color, align = 'left', weight = 400) { g.font = FONT(size, weight); g.fillStyle = color; g.textAlign = align; g.textBaseline = 'alphabetic'; g.fillText(t, x, y); }
const clip = (g, t, w, size) => { g.font = FONT(size); let s = String(t); if (g.measureText(s).width <= w) return s; while (s.length > 1 && g.measureText(s + '…').width > w) s = s.slice(0, -1); return s + '…'; };

function waterfall(R, t, fmt) {
  const steps = bridge(t).filter(([n, v]) => v || n === 'Sales' || n === 'Net profit');
  const rowH = 74, a = chartArea(R, steps.length * rowH), g = R.g;
  const labelW = 260, valueW = 250, x0 = a.x + labelW, w = a.w - labelW - valueW;
  let run = 0; const spans = steps.map(([n, v]) => { if (n === 'Sales') { run = v; return [0, v]; } if (n === 'Net profit') return [0, v]; const s = run; run += v; return [s, run]; });
  const lo = Math.min(0, ...spans.flat()), hi = Math.max(1, ...spans.flat());
  const X = v => x0 + (v - lo) / (hi - lo) * w;
  steps.forEach(([n, v], i) => {
    const y = a.y + i * rowH, [s, e] = spans[i];
    text(g, n, a.x, y + 44, 27, R.INK, 'left', 500);
    g.fillStyle = n === 'Sales' ? NAVY : n === 'Net profit' ? (v >= 0 ? TEAL : RED) : (v > 0 ? TEAL : '#9DAAF0');
    g.fillRect(X(Math.min(s, e)), y + 12, Math.max(3, Math.abs(X(e) - X(s))), rowH - 26);
    text(g, fmt(v), a.x + a.w, y + 44, 27, v < 0 && n === 'Net profit' ? RED : R.INK, 'right', 600);
  });
  g.fillStyle = GREY; g.fillRect(X(0), a.y, 2, steps.length * rowH);
}

function monthChart(R, rows, fmt) {
  const list = rows.slice(-18);
  const a = chartArea(R, 520), g = R.g, left = 200, bottom = 70;
  const vals = list.flatMap(m => [m.net, m.profit]);
  const hi = Math.max(1, ...vals), lo = Math.min(0, ...vals), H = a.h - bottom - 40;
  const Y = v => a.y + 40 + (hi - v) / (hi - lo) * H;
  g.fillStyle = BLUE; g.fillRect(a.x, a.y, 22, 22); text(g, 'Net sales', a.x + 32, a.y + 20, 24, R.MUTED);
  g.fillStyle = TEAL; g.fillRect(a.x + 190, a.y, 22, 22); text(g, 'Net profit (red when a loss)', a.x + 222, a.y + 20, 24, R.MUTED);
  for (let i = 0; i <= 4; i++) { const v = lo + (hi - lo) * i / 4; g.fillStyle = R.LINE; g.fillRect(a.x + left, Y(v), a.w - left, 2); text(g, fmt(v), a.x + left - 14, Y(v) + 8, 22, R.MUTED, 'right'); }
  const slot = (a.w - left) / list.length, bw = Math.min(48, slot * 0.34);
  list.forEach((m, i) => {
    const cx = a.x + left + slot * i + slot / 2;
    for (const [v, color, dx] of [[m.net, BLUE, -bw], [m.profit, m.profit >= 0 ? TEAL : RED, 0]]) { g.fillStyle = color; g.fillRect(cx + dx, Math.min(Y(v), Y(0)), bw - 4, Math.max(2, Math.abs(Y(v) - Y(0)))); }
    const label = MONTH(m.name).split(' ');
    text(g, label[0], cx, a.y + a.h - 36, 22, R.MUTED, 'center');
    if (i === 0 || label[0] === 'Jan') text(g, label[1], cx, a.y + a.h - 8, 20, R.MUTED, 'center');
  });
  g.fillStyle = GREY; g.fillRect(a.x + left, Y(0), a.w - left, 2);
}

function bars(R, items, fmt) {
  const rowH = 62, a = chartArea(R, items.length * rowH), g = R.g, labelW = 520, valueW = 230, w = a.w - labelW - valueW - 20;
  const max = Math.max(1, ...items.map(i => Math.abs(i[1])));
  items.forEach(([name, v], i) => {
    const y = a.y + i * rowH;
    text(g, clip(g, name, labelW - 20, 25), a.x, y + 38, 25, R.INK);
    g.fillStyle = v >= 0 ? TEAL : RED; g.fillRect(a.x + labelW, y + 12, Math.max(3, Math.abs(v) / max * w), rowH - 28);
    text(g, fmt(v), a.x + a.w, y + 38, 25, v < 0 ? RED : R.INK, 'right', 600);
  });
}

const moneyCols = first => [{ t: first, w: 2.2 }, { t: 'Net sales', w: 1.3, a: 'right' }, { t: 'Product cost', w: 1.25, a: 'right' }, { t: 'Fees', w: 1, a: 'right' }, { t: 'Shipping', w: 1, a: 'right' }, { t: 'Profit', w: 1.25, a: 'right' }, { t: 'Margin', w: .85, a: 'right' }];
const moneyRow = (label, x, fmt) => [label, fmt(x.net), fmt(x.cogs), fmt(x.fee), fmt(x.ship), fmt(x.profit), pct(x.margin)];

export function buildPdf(m, info) {
  const R = report({ paper: info.paper, accent: NAVY });
  const fmt = money(m.currency), t = m.total;
  const period = m.months.length ? `${MONTH(m.months[0])} to ${MONTH(m.months[m.months.length - 1])}` : '';
  R.title('Profit report', `${info.business ? info.business + '. ' : ''}${period}. All amounts in ${m.currency}.`);
  R.tiles([
    { label: 'Net sales', value: fmt(t.net) }, { label: 'Net profit', value: fmt(t.profit), color: t.profit < 0 ? RED : TEAL }, { label: 'Net margin', value: pct(t.margin) }, { label: 'Orders', value: t.orders.toLocaleString('en-US') },
    { label: 'Average order', value: t.aov == null ? 'n/a' : fmt(t.aov) }, { label: 'Fee rate', value: pct(t.feeRate) }, { label: 'Break-even ROAS', value: x2(t.breakEvenRoas) }, { label: 'Your ROAS', value: x2(t.roas) },
  ]);
  R.heading('From sales to profit');
  waterfall(R, t, fmt);
  R.text('Sales exclude tax. Fees include platform and payment fees found in your files. Break-even ROAS is net sales divided by profit before ads and fixed costs: ads earning less than that per unit of spend lose money on average.', { size: 23, color: R.MUTED });
  if (m.ordersToCoverFixed) R.text(`At this margin you need about ${m.ordersToCoverFixed.toLocaleString('en-US')} orders a month to cover your fixed expenses.`, { size: 26, weight: 600 });

  R.page();
  R.heading('Month by month');
  if (m.byMonth.length) monthChart(R, m.byMonth, v => fmt(v).replace(/\.\d\d$/, ''));
  R.table(moneyCols('Month'), m.byMonth.map(x => moneyRow(MONTH(x.name), x, fmt)), { size: 22 });
  R.text('Profit also takes off ads, fixed expenses and adjustments, shown in months.csv.', { size: 22, color: R.MUTED });

  if (m.products.length) {
    R.page();
    R.heading('Best products by profit');
    bars(R, m.products.slice(0, 10).map(p => [p.name, p.profit]), fmt);
    const losers = m.products.filter(p => p.profit < 0).reverse();
    R.heading(losers.length ? `Products losing money (${losers.length})` : 'Products losing money');
    if (losers.length) bars(R, losers.slice(0, 10).map(p => [p.name, p.profit]), fmt);
    else R.text('No product lost money before ads and fixed expenses in this period.');
    R.heading('Product table');
    const cap = 60;
    R.table([{ t: 'Product', w: 3 }, { t: 'Units', w: .7, a: 'right' }, { t: 'Net sales', w: 1.2, a: 'right' }, { t: 'Cost', w: 1.1, a: 'right' }, { t: 'Profit', w: 1.2, a: 'right' }, { t: 'Margin', w: .85, a: 'right' }, { t: 'BE ROAS', w: .85, a: 'right' }],
      m.products.slice(0, cap).map(p => [p.name + (p.sku ? ` (${p.sku})` : '') + (p.costKnown ? '' : ' *'), String(p.units), fmt(p.net), fmt(p.cogs), fmt(p.profit), pct(p.margin), x2(p.breakEvenRoas)]), { size: 22 });
    R.text(`Product profit is before ads and fixed expenses. * no product cost entered.${m.products.length > cap ? ` The first ${cap} of ${m.products.length} products are shown; products.csv has all of them.` : ''}`, { size: 22, color: R.MUTED });
  }

  R.page();
  R.heading('By sales channel');
  R.table(moneyCols('Channel'), m.byChannel.map(x => moneyRow(x.name, x, fmt)), { size: 22 });
  R.heading('By country');
  R.table(moneyCols('Country'), m.byCountry.slice(0, 40).map(x => moneyRow(x.name, x, fmt)), { size: 22 });
  if (m.byCountry.length > 40) R.text(`countries.csv has all ${m.byCountry.length} countries.`, { size: 22, color: R.MUTED });
  if (m.adsByName.length) { R.heading('Advertising spend'); R.table([{ t: 'Source', w: 3 }, { t: 'Spend', w: 1, a: 'right' }, { t: 'Share', w: 1, a: 'right' }], m.adsByName.map(([n, v]) => [n, fmt(v), pct(t.ads ? v / t.ads : null)]), { size: 22 }); }
  if (m.fixedList.length) { R.heading('Fixed expenses'); R.table([{ t: 'Expense', w: 3 }, { t: 'Entered as', w: 1.4 }, { t: 'In this period', w: 1.2, a: 'right' }], m.fixedList.map(f => [f.name, f.per === 'once' ? 'one-off' : `${fmt(f.amount)} a month`, fmt(f.total)]), { size: 22 }); }

  R.heading('What this report is built from');
  for (const n of info.notes) R.text(n, { size: 23 });
  R.text('This is a management summary made from the files and costs you entered. It is not an accounting statement or a tax return.', { size: 23, color: R.MUTED });
  R.finish(info.business ? info.business + ' profit report' : 'Profit report');
  return R;
}

export function buildCsvs(m, info) {
  const head = ['Net sales', 'Gross sales', 'Refunds', 'Product cost', 'Fees', 'Shipping', 'Ads', 'Other', 'Fixed', 'Net profit', 'Margin %', 'Orders', 'Units'];
  const vals = x => [r2(x.net), r2(x.gross), r2(x.refund), r2(x.cogs), r2(x.fee), r2(x.ship), r2(x.ads), r2(x.other), r2(x.fixed), r2(x.profit), x.margin == null ? '' : r2(x.margin * 100), x.orders, x.units];
  const table = (label, rows) => csvBlob([[label, 'Currency', ...head], ...rows.map(x => [x.name, m.currency, ...vals(x)])]);
  const t = m.total;
  const summary = [['Measure', 'Value', 'Currency'],
    ...[['Gross sales', t.gross], ['Refunds', t.refund], ['Net sales', t.net], ['Product cost', t.cogs], ['Fees', t.fee], ['Shipping', t.ship], ['Ads', t.ads], ['Other adjustments', t.other], ['Fixed expenses', t.fixed], ['Net profit', t.profit]].map(([a, b]) => [a, r2(b), m.currency]),
    ['Net margin %', t.margin == null ? '' : r2(t.margin * 100), ''], ['Fee rate %', t.feeRate == null ? '' : r2(t.feeRate * 100), ''], ['Break-even ROAS', t.breakEvenRoas == null ? '' : r2(t.breakEvenRoas), ''], ['ROAS', t.roas == null ? '' : r2(t.roas), ''], ['Orders', t.orders, ''],
    [], ['Notes'], ...info.notes.map(n => [n])];
  return [
    { name: 'summary.csv', blob: csvBlob(summary) },
    { name: 'months.csv', blob: table('Month', m.byMonth) },
    { name: 'channels.csv', blob: table('Channel', m.byChannel) },
    { name: 'countries.csv', blob: table('Country', m.byCountry) },
    { name: 'products.csv', blob: csvBlob([['Product', 'SKU', 'Currency', 'Units', 'Gross sales', 'Refunds', 'Net sales', 'Product cost', 'Fees', 'Shipping', 'Profit before ads and fixed', 'Margin %', 'Break-even ROAS', 'Cost entered'], ...m.products.map(p => [p.name, p.sku, m.currency, p.units, r2(p.gross), r2(p.refund), r2(p.net), r2(p.cogs), r2(p.fee), r2(p.ship), r2(p.profit), p.margin == null ? '' : r2(p.margin * 100), p.breakEvenRoas == null ? '' : r2(p.breakEvenRoas), p.costKnown ? 'yes' : 'no'])]) },
    { name: 'transactions.csv', blob: csvBlob([['Date', 'Source file type', 'Channel', 'Order', 'Country', 'Original currency', 'Rate used', `Sales (${m.currency})`, 'Refunds', 'Fees', 'Shipping from files', 'Ads from files', 'Other'], ...m.used.map(r => [r.date, r.source, r.channel, r.orderId, r.country, r.cur, r.rate, r2(r.gross), r2(r.refund), r2(r.fee), r2(r.ship), r2(r.ads), r2(r.other)])]) },
  ];
}

export async function buildZip(m, info) {
  const R = buildPdf(m, info);
  const pdf = await R.toPdf();
  return { name: `profit-report-${m.months[0]}-to-${m.months[m.months.length - 1]}.zip`, blob: await zipBlob([{ name: 'profit-report.pdf', blob: pdf }, ...buildCsvs(m, info)]) };
}
