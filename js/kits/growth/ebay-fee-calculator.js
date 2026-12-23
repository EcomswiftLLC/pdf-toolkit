import { calcTool, tierFee, pct } from './a-lib.js';

const P = (...t) => ({ m: 'portion', t });
const W = (...t) => ({ m: 'whole', t });
const MOST = P([7500, 13.6], [0, 2.35]);
const S127 = P([2500, 12.7], [0, 2.35]);
const S935 = P([2500, 9.35], [0, 2.35]);
const CARDS = [P([7500, 13.25], [0, 2.35]), P([2500, 12.35], [0, 2.35])];
// id: [label, without a Store, with a Basic or higher Store]
const CATS = {
  most: ['Most categories', MOST, S127],
  home: ['Home, garden, health, beauty, toys, sports, pets, crafts', MOST, S127],
  clothing: ['Clothing, shoes and accessories (most)', MOST, S127],
  sneakers: ['Athletic shoes', W([149.99, 13.6], [0, 8]), W([149.99, 12.7], [0, 7])],
  bags: ['Women’s bags and handbags', W([2000, 15], [0, 9]), W([2000, 13], [0, 7])],
  jewelry: ['Jewelry (not watches)', W([5000, 15], [0, 9]), W([5000, 13], [0, 7])],
  watches: ['Watches, parts and accessories', P([1000, 15], [7500, 6.5], [0, 3]), P([1000, 12.5], [5000, 4], [0, 3])],
  media: ['Books, movies, music (not vinyl)', P([7500, 15.3], [0, 2.35]), P([2500, 15.3], [0, 2.35])],
  vinyl: ['Vinyl records', MOST, S127],
  cards: ['Trading cards and comics', ...CARDS],
  coins: ['Coins and paper money', P([7500, 13.25], [0, 2.35]), P([4000, 9], [0, 2.35])],
  bullion: ['Bullion', W([7500, 13.6], [0, 7]), W([1500, 7.5], [10000, 5], [0, 4.5])],
  stamps: ['Stamps', MOST, P([2500, 9.7], [0, 2.35])],
  electronics: ['Consumer electronics, cameras, phones (most devices)', MOST, S935],
  accessories: ['Electronics, camera and phone accessories', MOST, S127],
  computers: ['Computers, tablets and networking (most)', MOST, S935],
  laptops: ['Laptops, desktops, tablets, monitors, printers, components', MOST, P([2500, 7.35], [0, 2.35])],
  consoles: ['Video game consoles', MOST, P([2500, 7.35], [0, 2.35])],
  games: ['Video games and game accessories', MOST, S127],
  guitars: ['Guitars and basses', P([7500, 6.7], [0, 2.35]), P([2500, 6.7], [0, 2.35])],
  music: ['Musical instruments and gear (most)', MOST, P([2500, 10.35], [0, 2.35])],
  dj: ['DJ and pro audio equipment', MOST, S935],
  motors: ['Car and truck parts and accessories', MOST, P([1000, 11.5], [0, 2.35])],
  tires: ['Tires and wheels', MOST, P([1000, 9.5], [0, 2.35])],
  heavy: ['Heavy equipment, printing presses, food trucks', P([15000, 3], [0, 0.5]), P([15000, 2.5], [0, 0.5])],
};
const tiersOf = s => (CATS[s.cat] || CATS.most)[s.store === 'yes' ? 2 : 1];
const has = i => s => tiersOf(s).t.length > i;

export function mountEbayFee(container, { slug }) {
  calcTool(container, slug, {
    name: 'eBay fee calculator', short: 'eBay.com (US) rates',
    defaults: { cat: 'most', store: 'no', price: '', qty: '1', ship: '', tax: '', ad: '', intl: false, extra: '', insert: '', cost: '', shipCost: '', other: '', poLow: '0.30', poHigh: '0.40', intlPct: '1.65' },
    sample: { price: '65', qty: '1', ship: '8', tax: '7', ad: '4', cost: '22', shipCost: '8.4', other: '1' },
    cur: () => 'USD',
    presetKeys: ['cat', 'store'],
    presets(s) {
      const t = tiersOf(s).t, o = {};
      for (let i = 0; i < 3; i++) { o['r' + i] = t[i] ? String(t[i][1]) : ''; if (i < 2) o['l' + i] = t[i] && t[i][0] ? String(t[i][0]) : ''; }
      return o;
    },
    fixedRates: ['poLow', 'poHigh', 'intlPct'],
    coverage: 'Preset rates are for US-registered sellers on eBay.com: no Store, or a Basic, Premium, Anchor or Enterprise Store (a Starter Store is not covered). Store subscription fees are not included.',
    sources: [
      ['eBay: selling fees for sellers without a Store', 'https://www.ebay.com/help/selling/fees-credits-invoices/selling-fees?id=4822'],
      ['eBay: Store selling fees', 'https://www.ebay.com/help/selling/fees-credits-invoices/store-selling-fees?id=4809'],
      ['eBay: general campaign strategy (ad fee base)', 'https://www.ebay.com/help/selling/ebay-advertising/promoted-listings/general-campaign-strategy?id=4164'],
    ],
    groups: [
      { title: 'Your sale', fields: [
        { k: 'cat', l: 'Category', t: 'select', c: Object.entries(CATS).map(([v, x]) => ({ v, t: x[0] })) },
        { k: 'store', l: 'eBay Store', t: 'select', c: [{ v: 'no', t: 'No Store' }, { v: 'yes', t: 'Basic Store or higher' }] },
        { k: 'price', l: 'Sold price (each)', t: 'money' }, { k: 'qty', l: 'Quantity', t: 'num' },
        { k: 'ship', l: 'Shipping and handling charged', t: 'money' },
        { k: 'tax', l: 'Sales tax paid by buyer', t: 'pct' },
        { k: 'ad', l: 'Promoted listing ad rate', t: 'pct', help: 'Leave empty if not promoted.' },
        { k: 'intl', l: 'Buyer outside the US', t: 'check', help: 'Tick only if you do not use eBay International Shipping.' },
      ] },
      { title: 'Your costs', fields: [
        { k: 'cost', l: 'Item cost (each)', t: 'money' }, { k: 'shipCost', l: 'Shipping you pay', t: 'money' },
        { k: 'other', l: 'Packaging and other', t: 'money' }, { k: 'insert', l: 'Insertion fee', t: 'money', help: 'US$0.35 once your free listings are used up (250 a month for most categories).' },
      ] },
    ],
    rates: { note: 'Final value fee tiers for your category, per item. Edit any figure to match your account.', fields: [
      { k: 'r0', l: 'Final value fee', t: 'pct' }, { k: 'l0', l: 'First tier ends at', t: 'money', show: has(1) },
      { k: 'r1', l: 'Second tier rate', t: 'pct', show: has(1) }, { k: 'l1', l: 'Second tier ends at', t: 'money', show: has(2) },
      { k: 'r2', l: 'Third tier rate', t: 'pct', show: has(2) },
      { k: 'poLow', l: 'Per order fee, $10 or less', t: 'money' }, { k: 'poHigh', l: 'Per order fee, over $10', t: 'money' },
      { k: 'intlPct', l: 'International fee', t: 'pct', show: s => s.intl },
      { k: 'extra', l: 'Seller performance surcharge', t: 'pct', help: 'eBay adds 6% if Below Standard, or 5% for very high “not as described” returns. Counted here as extra percent of the sale.' },
    ] },
    compute(s, n, price) {
      const def = tiersOf(s), qty = Math.max(1, Math.floor(n.qty) || 1), rev = price * qty + n.ship, taxAmt = rev * n.tax / 100, total = rev + taxAmt;
      const tiers = [[n.l0 || 0, n.r0], [n.l1 || 0, n.r1], [0, n.r2]].slice(0, def.t.length);
      const lines = [], notes = [], missing = [];
      const fee = (l, a) => lines.push({ l, a, g: 'fee' }), cost = (l, a) => lines.push({ l, a, g: 'cost' });
      const each = total / qty;
      const fvf = tierFee(each, tiers, def.m) * qty;
      fee(`Final value fee (${total ? pct(fvf / total * 100, 2) : pct(n.r0, 2)})`, fvf);
      const noOrderFee = s.cat === 'sneakers' && each >= 150;
      if (!noOrderFee) fee('Per order fee', total <= 10 ? n.poLow : n.poHigh);
      if (n.extra) fee('Performance surcharge', total * n.extra / 100);
      if (n.ad) fee(`Promoted listing fee (${pct(n.ad, 2)})`, total * n.ad / 100);
      if (s.intl) fee('International fee', total * n.intlPct / 100);
      if (n.insert) fee('Insertion fee', n.insert);
      cost('Item cost', n.cost * qty); cost('Shipping you pay', n.shipCost); cost('Packaging and other', n.other);
      if (taxAmt) notes.push('eBay charges its percentage fees on the total the buyer pays, including shipping and sales tax. The tax itself is not your income.');
      if (noOrderFee) notes.push('No per order fee on athletic shoes sold for $150 or more.');
      return { rev, lines, notes, missing };
    },
  });
}
