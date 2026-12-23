import { calcTool, tierFee, pct } from './a-lib.js';

const flat = (r, min = 0.30) => ({ m: 'whole', t: [[0, r]], min });
const P = (min, ...t) => ({ m: 'portion', t, min });
const W = (min, ...t) => ({ m: 'whole', t, min });
// referral fee by category (amazon.com)
const CATS = {
  home: ['Home and Kitchen', flat(15)],
  other: ['Everything Else', flat(15)],
  appliC: ['Appliances, compact', P(0.30, [300, 15], [0, 8])],
  appliF: ['Appliances, full size', flat(8)],
  auto: ['Automotive and Powersports', flat(12)],
  baby: ['Baby Products', W(0.30, [10, 8], [0, 15])],
  bags: ['Backpacks, Handbags and Luggage', flat(15)],
  beauty: ['Beauty, Health and Personal Care', W(0.30, [10, 8], [0, 15])],
  powertool: ['Base Equipment Power Tools', flat(12)],
  business: ['Business, Industrial and Scientific', flat(12)],
  clothing: ['Clothing and Accessories', W(0.30, [15, 5], [20, 10], [0, 17])],
  computers: ['Computers', flat(8)],
  electronics: ['Consumer Electronics', flat(8)],
  elecacc: ['Electronics Accessories', P(0.30, [100, 15], [0, 8])],
  eyewear: ['Eyewear', flat(15)],
  art: ['Fine Art', P(1.00, [100, 20], [1000, 15], [5000, 10], [0, 5])],
  footwear: ['Footwear', flat(15)],
  furniture: ['Furniture', P(0.30, [200, 15], [0, 10])],
  gift: ['Gift Cards', flat(20, 0)],
  grocery: ['Grocery and Gourmet', W(0, [15, 8], [0, 15])],
  jewelry: ['Jewelry', P(0.30, [250, 20], [0, 5])],
  lawn: ['Lawn and Garden', flat(15)],
  mowers: ['Lawn Mowers and Snow Throwers', W(0.30, [500, 15], [0, 8])],
  mattress: ['Mattresses', flat(15)],
  media: ['Media: books, DVD, music, software, video', flat(15, 0)],
  instruments: ['Musical Instruments and AV Production', flat(15)],
  office: ['Office Products', flat(15)],
  pet: ['Pet Supplies', flat(15)],
  petvet: ['Pet Supplies: veterinary diets', flat(22)],
  sports: ['Sports and Outdoors', flat(15)],
  tires: ['Tires', flat(10)],
  tools: ['Tools and Home Improvement', flat(15)],
  toys: ['Toys and Games', flat(15)],
  consoles: ['Video Game Consoles', flat(8, 0)],
  games: ['Video Games and Gaming Accessories', flat(15, 0)],
  printers3d: ['3D Printers', P(0.30, [200, 12], [0, 5])],
  devacc: ['Amazon Device Accessories', flat(45)],
  watches: ['Watches', P(0.30, [1500, 16], [0, 3])],
};
const defOf = s => (CATS[s.cat] || CATS.home)[1];
const has = i => s => defOf(s).t.length > i;

export function mountFbaFee(container, { slug }) {
  calcTool(container, slug, {
    name: 'Amazon FBA fee calculator', short: 'Amazon.com (US) rates',
    defaults: { cat: 'home', plan: 'pro', units: '', price: '', ship: '', fba: '', basis: 'base', storage: '', inbound: '', ads: '', returns: '', cost: '', other: '', surPct: '3.5', indiv: '0.99', proMonth: '39.99', closing: '1.80' },
    sample: { price: '29.99', fba: '5.00', basis: 'base', units: '300', storage: '0.18', inbound: '0.55', ads: '4', returns: '3', cost: '7.2', other: '0' },
    cur: () => 'USD',
    presetKeys: ['cat'],
    presets(s) {
      const d = defOf(s), o = { min: d.min.toFixed(2) };
      for (let i = 0; i < 4; i++) { o['r' + i] = d.t[i] ? String(d.t[i][1]) : ''; if (i < 3) o['l' + i] = d.t[i] && d.t[i][0] ? String(d.t[i][0]) : ''; }
      return o;
    },
    fixedRates: ['surPct', 'indiv', 'proMonth', 'closing'],
    coverage: 'Referral and plan fees are for Amazon.com (US). FBA fulfillment and storage fees depend on your product’s size, weight and price, so you enter them from Amazon’s Revenue Calculator or rate card. Holiday peak fulfillment fees run from 15 October 2026 to 14 January 2027, and new 2027 fees start on 15 January 2027.',
    sources: [
      ['Amazon: selling plans and referral fees', 'https://sell.amazon.com/pricing'],
      ['Amazon: fuel and logistics surcharge on FBA', 'https://sellercentral.amazon.com/seller-forums/discussions/t/7cbc0233-ee5b-4359-978a-dee7cad5c6f4'],
      ['Amazon: Revenue Calculator for your fulfillment fee', 'https://sellercentral.amazon.com/revcal'],
      ['Amazon: 2027 fee changes', 'https://sellingpartners.aboutamazon.com/update-to-us-referral-and-fulfillment-by-amazon-fees-for-2027'],
    ],
    groups: [
      { title: 'Your sale', fields: [
        { k: 'cat', l: 'Referral category', t: 'select', c: Object.entries(CATS).map(([v, x]) => ({ v, t: x[0] })) },
        { k: 'plan', l: 'Selling plan', t: 'select', c: [{ v: 'pro', t: 'Professional (monthly)' }, { v: 'ind', t: 'Individual (per item)' }] },
        { k: 'price', l: 'Sale price', t: 'money' },
        { k: 'ship', l: 'Shipping or gift wrap charged', t: 'money' },
        { k: 'units', l: 'Units sold per month', t: 'num', show: s => s.plan === 'pro', help: 'Shares the monthly plan fee across units.' },
      ] },
      { title: 'FBA fees for this product', note: 'Look these up for your exact item in Amazon’s Revenue Calculator or rate card.', fields: [
        { k: 'fba', l: 'Fulfillment fee per unit', t: 'money', help: 'Use the holiday peak figure from 15 October to 14 January.' },
        { k: 'basis', l: 'Fuel surcharge', t: 'select', c: [{ v: 'base', t: 'Add it to my figure' }, { v: 'incl', t: 'Already included' }], help: 'Rate card figures need it added. The Revenue Calculator already includes it.' },
        { k: 'storage', l: 'Storage cost per unit sold', t: 'money' }, { k: 'inbound', l: 'Inbound, placement and prep per unit', t: 'money' },
      ] },
      { title: 'Your costs per unit', fields: [
        { k: 'cost', l: 'Product cost, landed', t: 'money' }, { k: 'ads', l: 'Advertising per unit sold', t: 'money' },
        { k: 'returns', l: 'Units refunded', t: 'pct', help: 'Refunded sales are taken off your income. Fees are not credited back here.' }, { k: 'other', l: 'Other', t: 'money' },
      ] },
    ],
    rates: { fields: [
      { k: 'r0', l: 'Referral fee', t: 'pct' }, { k: 'l0', l: 'First tier ends at', t: 'money', show: has(1) },
      { k: 'r1', l: 'Second tier rate', t: 'pct', show: has(1) }, { k: 'l1', l: 'Second tier ends at', t: 'money', show: has(2) },
      { k: 'r2', l: 'Third tier rate', t: 'pct', show: has(2) }, { k: 'l2', l: 'Third tier ends at', t: 'money', show: has(3) },
      { k: 'r3', l: 'Fourth tier rate', t: 'pct', show: has(3) },
      { k: 'min', l: 'Minimum referral fee', t: 'money' },
      { k: 'closing', l: 'Media closing fee', t: 'money', show: s => s.cat === 'media' },
      { k: 'surPct', l: 'Fuel surcharge on fulfillment fee', t: 'pct', show: s => s.basis === 'base' },
      { k: 'proMonth', l: 'Professional plan per month', t: 'money', show: s => s.plan === 'pro' },
      { k: 'indiv', l: 'Individual fee per item', t: 'money', show: s => s.plan === 'ind' },
    ] },
    compute(s, n, price) {
      const d = defOf(s), total = price + n.ship, lines = [], notes = [], missing = [];
      const fee = (l, a) => lines.push({ l, a, g: 'fee' }), cost = (l, a) => lines.push({ l, a, g: 'cost' });
      const tiers = [[n.l0 || 0, n.r0], [n.l1 || 0, n.r1], [n.l2 || 0, n.r2], [0, n.r3]].slice(0, d.t.length);
      const raw = tierFee(total, tiers, d.m), ref = Math.max(raw, n.min);
      fee(`Referral fee (${ref > raw ? 'minimum' : pct(total ? ref / total * 100 : n.r0, 2)})`, ref);
      if (s.cat === 'media') fee('Closing fee', n.closing);
      fee('FBA fulfillment', n.fba);
      if (s.basis === 'base') fee(`Fuel surcharge (${pct(n.surPct, 2)})`, n.fba * n.surPct / 100);
      if (!n.fba) missing.push('Enter your FBA fulfillment fee per unit. The profit is overstated until you do.');
      fee('Storage', n.storage); fee('Inbound and prep', n.inbound);
      if (s.plan === 'ind') fee('Individual selling fee', n.indiv);
      else if (n.units) fee('Share of Professional plan', n.proMonth / n.units);
      else notes.push('Add units sold per month to share the $39.99 Professional plan fee across each sale.');
      cost('Product', n.cost); cost('Advertising', n.ads); cost('Refunded sales', total * n.returns / 100); cost('Other', n.other);
      return { rev: total, lines, notes, missing };
    },
    extra: (r, s, n, m) => {
      const inv = n.cost + n.inbound;
      return inv ? [['Return on product and inbound cost', pct(r.profit / inv * 100, 0)]] : [];
    },
  });
}
