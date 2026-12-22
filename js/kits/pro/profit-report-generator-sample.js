// Made-up sample exports: a small shop selling on Shopify, Etsy and Amazon.
const q = v => (/[",\n]/.test(String(v)) ? '"' + String(v).replace(/"/g, '""') + '"' : String(v));
const csv = rows => rows.map(r => r.map(q).join(',')).join('\n') + '\n';
const P = [['Linen apron', 'APR-LIN', 34], ['Stoneware mug', 'MUG-STN', 22], ['Beeswax candle set', 'CND-SET', 28], ['Recipe journal', 'JRN-REC', 18], ['Walnut serving board', 'BRD-WAL', 59], ['Gift wrap bundle', 'WRP-BND', 6]];
const MONTHS = [7, 8, 9, 10, 11];
const d = (m, n) => `2026-${String(m).padStart(2, '0')}-${String(1 + (n * 7 + m) % 27).padStart(2, '0')}`;
const f = v => v.toFixed(2);

export function sampleFiles() {
  const orders = [['Name', 'Financial Status', 'Created at', 'Currency', 'Total', 'Taxes', 'Refunded Amount', 'Lineitem quantity', 'Lineitem name', 'Lineitem price', 'Lineitem sku', 'Shipping Country', 'Payment Method']];
  const pays = [['Transaction Date', 'Type', 'Order', 'Amount', 'Fee', 'Net', 'Currency']];
  let no = 1001;
  MONTHS.forEach((m, mi) => {
    for (let i = 0; i < 14 + mi * 3; i++, no++) {
      const a = P[(i + mi) % 5], two = i % 4 === 0, qty = i % 7 === 0 ? 2 : 1;
      const goods = a[2] * qty + (two ? P[5][2] : 0), ship = goods > 50 ? 0 : 6, tax = Math.round(goods * 8) / 100, total = goods + ship + tax;
      const refunded = i % 13 === 5 ? total : 0;
      orders.push([`#${no}`, refunded ? 'refunded' : 'paid', d(m, i) + ' 10:00:00 +0000', 'USD', f(total), f(tax), f(refunded), qty, a[0], f(a[2]), a[1], ['US', 'US', 'US', 'CA', 'GB', 'AU'][(i + mi) % 6], 'Shopify Payments']);
      if (two) orders.push([`#${no}`, '', '', '', '', '', '', 1, P[5][0], f(P[5][2]), P[5][1], '', '']);
      const fee = Math.round((total * 2.9 + 30)) / 100;
      pays.push([d(m, i), 'charge', `#${no}`, f(total), f(fee), f(total - fee), 'USD']);
      if (refunded) pays.push([d(m, i), 'refund', `#${no}`, f(-total), '0.00', f(-total), 'USD']);
    }
  });
  const etsy = [['Date', 'Type', 'Title', 'Info', 'Currency', 'Amount', 'Fees & Taxes', 'Net']];
  const M = ['July', 'August', 'September', 'October', 'November'];
  MONTHS.forEach((m, mi) => {
    for (let i = 0; i < 6 + mi; i++) {
      const id = 3100000000 + m * 100 + i, price = P[(i * 2 + 1) % 5][2], day = `${M[mi]} ${1 + (i * 3) % 27}, 2026`;
      etsy.push([day, 'Sale', `Payment for Order #${id}`, '', 'USD', `$${f(price)}`, '--', `$${f(price)}`]);
      etsy.push([day, 'Fee', 'Transaction fee', `Order #${id}`, 'USD', '--', `-$${f(price * 0.065)}`, `-$${f(price * 0.065)}`]);
      etsy.push([day, 'Fee', 'Processing fee', `Order #${id}`, 'USD', '--', `-$${f(price * 0.03 + 0.25)}`, `-$${f(price * 0.03 + 0.25)}`]);
    }
    etsy.push([`${M[mi]} 28, 2026`, 'Marketing', 'Etsy Ads', '', 'USD', '--', '-$31.00', '-$31.00']);
    etsy.push([`${M[mi]} 27, 2026`, 'Shipping', 'USPS shipping label', '', 'USD', '--', '-$18.40', '-$18.40']);
    etsy.push([`${M[mi]} 26, 2026`, 'Deposit', 'Sent to your bank account', '', 'USD', '--', '--', '--']);
  });
  const amz = [['date/time', 'type', 'order id', 'sku', 'description', 'quantity', 'marketplace', 'product sales', 'shipping credits', 'gift wrap credits', 'promotional rebates', 'selling fees', 'fba fees', 'other transaction fees', 'other', 'total']];
  const A = ['Jul', 'Aug', 'Sep', 'Oct', 'Nov'];
  MONTHS.forEach((m, mi) => {
    for (let i = 0; i < 5 + mi * 2; i++) {
      const a = P[i % 3 === 0 ? 3 : 2], fee = a[2] * 0.15, fba = 6.1;
      amz.push([`${A[mi]} ${1 + (i * 2) % 27}, 2026 9:00:00 AM PST`, 'Order', `112-${m}00${i}-55`, a[1], a[0], 1, 'amazon.com', f(a[2]), '0', '0', '0', f(-fee), f(-fba), '0', '0', f(a[2] - fee - fba)]);
    }
    amz.push([`${A[mi]} 28, 2026 9:00:00 AM PST`, 'Service Fee', '', '', 'Cost of Advertising', '', '', '0', '0', '0', '0', '0', '0', '0', '-42.00', '-42.00']);
    amz.push([`${A[mi]} 28, 2026 9:00:00 AM PST`, 'FBA Inventory Fee', '', '', 'FBA storage fee', '', '', '0', '0', '0', '0', '0', '0', '0', '-9.80', '-9.80']);
  });
  return [['sample-shopify-orders.csv', csv(orders)], ['sample-shopify-payments.csv', csv(pays)], ['sample-etsy-statement.csv', csv(etsy)], ['sample-amazon-transactions.csv', csv(amz)]];
}

export const sampleSettings = () => ({
  business: 'Sample Home Goods', currency: 'USD', shipPerOrder: '3.10', cogsPct: '35',
  costs: { 'APR-LIN': '11.50', 'MUG-STN': '6.75', 'CND-SET': '12.00', 'JRN-REC': '9.50', 'BRD-WAL': '24.00', 'WRP-BND': '7.20' },
  ads: [{ channel: 'Meta ads', amount: '380', month: '' }, { channel: 'Google ads', amount: '160', month: '' }],
  fixed: [{ name: 'Apps and subscriptions', amount: '79', per: 'month' }, { name: 'Studio rent', amount: '90', per: 'month' }],
});
