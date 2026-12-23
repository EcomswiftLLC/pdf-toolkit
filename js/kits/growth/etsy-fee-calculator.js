import { calcTool, pct, SYM } from './a-lib.js';

// code: [label, currency, processing %, processing fixed, regulatory operating fee %]
const C = {
  us: ['United States', 'USD', 3, 0.25, 0],
  uk: ['United Kingdom', 'GBP', 4, 0.20, 0.48],
  ca: ['Canada (Canadian and US buyers)', 'CAD', 3, 0.25, 0.50],
  cai: ['Canada (other international buyers)', 'CAD', 4, 0.25, 0.50],
  au: ['Australia (domestic buyers)', 'AUD', 3, 0.25, 0],
  aui: ['Australia (international buyers)', 'AUD', 4, 0.25, 0],
  de: ['Germany', 'EUR', 4, 0.30, 0],
  fr: ['France', 'EUR', 4, 0.30, 1.14],
  it: ['Italy', 'EUR', 4, 0.30, 0.80],
  es: ['Spain', 'EUR', 4, 0.30, 0.88],
  nl: ['Netherlands', 'EUR', 4, 0.30, 0],
};
const cur = s => (C[s.country] || C.us)[1];
const foreign = s => cur(s) !== 'USD';

export function mountEtsyFee(container, { slug }) {
  calcTool(container, slug, {
    name: 'Etsy fee calculator', short: 'Etsy rates by seller country',
    checked: 'Preset rates as at 23 December 2026, confirm them on Etsy’s fee pages',
    defaults: { country: 'us', price: '', qty: '1', ship: '', tax: '', offsite: '0', conv: false, cost: '', shipCost: '', ad: '', other: '', fx: '', vat: '', txPct: '6.5', listUsd: '0.20', capUsd: '100', convPct: '2.5' },
    sample: { price: '32', qty: '1', ship: '5', tax: '7', offsite: '0', cost: '9', shipCost: '5.5', ad: '1.5', other: '0.8', fx: '' },
    cur,
    presetKeys: ['country', 'offsite'],
    presets: s => { const c = C[s.country] || C.us; return { procPct: String(c[2]), procFix: c[3].toFixed(2), regPct: String(c[4]), offPct: s.offsite === '0' ? '' : s.offsite }; },
    fixedRates: ['txPct', 'listUsd', 'capUsd', 'convPct'],
    coverage: 'Processing rates depend on the country of your bank account. Presets cover sellers in the US, UK, Canada, Australia, Germany, France, Italy, Spain and the Netherlands. VAT on Etsy’s fees is not included unless you enter it.',
    sources: [
      ['Etsy Fees and Payments Policy', 'https://www.etsy.com/legal/fees/'],
      ['Etsy Help: payment processing fees by country', 'https://help.etsy.com/hc/en-us/articles/115015628847-What-are-Payment-Processing-Fees-for-Selling-on-Etsy'],
      ['Etsy Help: Regulatory Operating Fee', 'https://help.etsy.com/hc/en-us/articles/1500011073202-What-is-a-Regulatory-Operating-Fee'],
      ['Etsy Help: how Offsite Ads work', 'https://help.etsy.com/hc/en-us/articles/360000338367-How-Etsy-s-Offsite-Ads-Work'],
    ],
    groups: [
      { title: 'Your sale', fields: [
        { k: 'country', l: 'Seller country', t: 'select', c: Object.entries(C).map(([v, x]) => ({ v, t: x[0] })) },
        { k: 'price', l: 'Item price (each)', t: 'money' }, { k: 'qty', l: 'Quantity', t: 'num' },
        { k: 'ship', l: 'Shipping and gift wrap charged', t: 'money' },
        { k: 'tax', l: 'Sales tax added at checkout', t: 'pct', help: 'Leave empty if tax is already inside your prices.' },
        { k: 'offsite', l: 'Sale came from Offsite Ads', t: 'select', c: [{ v: '0', t: 'No' }, { v: '15', t: 'Yes, 15% shop (under $10,000 a year)' }, { v: '12', t: 'Yes, 12% shop ($10,000 or more)' }] },
        { k: 'fx', l: '1 US dollar in your currency', t: 'num', ph: 'e.g. today’s rate', show: foreign, help: 'Converts the US$0.20 listing fee and the US$100 ads cap.' },
        { k: 'conv', l: 'Listing currency differs from payment account', t: 'check' },
      ] },
      { title: 'Your costs', fields: [
        { k: 'cost', l: 'Materials and product (each)', t: 'money' }, { k: 'shipCost', l: 'Shipping you pay', t: 'money' },
        { k: 'ad', l: 'Etsy Ads spend per order', t: 'money' }, { k: 'other', l: 'Packaging and other', t: 'money' },
      ] },
    ],
    rates: { fields: [
      { k: 'listUsd', l: 'Listing fee in US dollars', t: 'money', cur: 'USD' },
      { k: 'txPct', l: 'Transaction fee', t: 'pct' },
      { k: 'procPct', l: 'Payment processing rate', t: 'pct' }, { k: 'procFix', l: 'Processing fee per order', t: 'money' },
      { k: 'regPct', l: 'Regulatory Operating Fee', t: 'pct' },
      { k: 'offPct', l: 'Offsite Ads rate', t: 'pct', show: s => s.offsite !== '0' }, { k: 'capUsd', l: 'Offsite Ads cap (US dollars)', t: 'money', cur: 'USD', show: s => s.offsite !== '0' },
      { k: 'convPct', l: 'Currency conversion', t: 'pct', show: s => s.conv },
      { k: 'vat', l: 'VAT on Etsy fees', t: 'pct', help: 'Only if Etsy charges you VAT on fees.' },
    ] },
    compute(s, n, price) {
      const qty = Math.max(1, Math.floor(n.qty) || 1), order = price * qty + n.ship, taxAmt = order * n.tax / 100, lines = [], notes = [], missing = [];
      const fee = (l, a) => lines.push({ l, a, g: 'fee' }), cost = (l, a) => lines.push({ l, a, g: 'cost' });
      const rate = foreign(s) ? n.fx : 1;
      fee(qty > 1 ? `Listing fee (${qty} items)` : 'Listing fee', n.listUsd * rate * qty);
      if (foreign(s) && !n.fx) missing.push(`Enter what 1 US dollar is worth in ${cur(s)} so the listing fee and ads cap can be converted.`);
      fee(`Transaction fee (${pct(n.txPct, 2)})`, order * n.txPct / 100);
      fee(`Payment processing (${pct(n.procPct, 2)} + ${SYM[cur(s)]}${n.procFix.toFixed(2)})`, (order + taxAmt) * n.procPct / 100 + n.procFix);
      if (n.regPct) fee(`Regulatory Operating Fee (${pct(n.regPct, 2)})`, order * n.regPct / 100);
      if (s.offsite !== '0') fee(`Offsite Ads (${pct(n.offPct, 2)})`, rate ? Math.min(order * n.offPct / 100, n.capUsd * rate) : order * n.offPct / 100);
      if (s.conv) fee('Currency conversion', order * n.convPct / 100);
      if (n.vat) fee(`VAT on Etsy fees (${pct(n.vat, 2)})`, lines.reduce((a, l) => a + l.a, 0) * n.vat / 100);
      cost('Materials and product', n.cost * qty); cost('Shipping you pay', n.shipCost); cost('Etsy Ads', n.ad); cost('Packaging and other', n.other);
      if (taxAmt) notes.push('Sales tax is not counted as income, and no transaction fee is taken on it, but the processing fee is charged on the amount including tax.');
      return { rev: order, lines, notes, missing };
    },
  });
}
