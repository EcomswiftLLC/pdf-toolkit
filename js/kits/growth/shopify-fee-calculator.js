import { calcTool, SHOPIFY_PLANS, planChoices, SRC_SHOPIFY, pct } from './a-lib.js';

const METHODS = [
  { v: 'online', t: 'Online, standard card' }, { v: 'premium', t: 'Online, premium card' },
  { v: 'person', t: 'In person, card present' }, { v: 'manual', t: 'In person, card typed in' },
  { v: 'third', t: 'Another payment provider' },
];
const third = s => s.method === 'third';
const online = s => s.method === 'online' || s.method === 'premium';

export function mountShopifyFee(container, { slug }) {
  calcTool(container, slug, {
    name: 'Shopify fee calculator', short: 'US store rates',
    defaults: { plan: 'basic', method: 'online', price: '', ship: '', tax: '', intl: false, conv: false, cost: '', shipCost: '', ad: '', other: '', planCost: '', orders: '', provPct: '', provFix: '', intlPct: '1', convPct: '1.5' },
    sample: { price: '48', ship: '6', tax: '7', cost: '14', shipCost: '7.5', ad: '8', other: '1', planCost: '', orders: '' },
    cur: () => 'USD',
    presetKeys: ['plan', 'method'],
    presets(s) {
      const p = SHOPIFY_PLANS[s.plan], c = Array.isArray(p[s.method]) ? p[s.method] : [0, 0];
      return { cardPct: String(c[0]), cardFix: c[1].toFixed(2), tpPct: String(p.third) };
    },
    fixedRates: ['intlPct', 'convPct'],
    coverage: 'Preset rates are for stores based in the United States on the Basic, Grow, Advanced and Plus plans. Other countries have different card rates: type yours in the fields above.',
    sources: [...SRC_SHOPIFY, ['Shopify Help Center: currency conversion fee', 'https://help.shopify.com/en/manual/international/pricing/fees'], ['Shopify Help Center: third-party transaction fees', 'https://help.shopify.com/en/manual/your-account/manage-billing/billing-charges/types-of-charges/third-party-charges/third-party-transaction-fees']],
    groups: [
      { title: 'Your sale', fields: [
        { k: 'plan', l: 'Shopify plan', t: 'select', c: planChoices },
        { k: 'method', l: 'How the customer pays', t: 'select', c: METHODS },
        { k: 'price', l: 'Order total before shipping', t: 'money' },
        { k: 'ship', l: 'Shipping charged to customer', t: 'money' },
        { k: 'tax', l: 'Sales tax added at checkout', t: 'pct' },
        { k: 'intl', l: 'International card', t: 'check', show: online },
        { k: 'conv', l: 'Paid in another currency', t: 'check', show: s => !third(s), help: 'Shopify normally builds this fee into the converted price the customer sees.' },
      ] },
      { title: 'Your costs for this order', fields: [
        { k: 'cost', l: 'Product cost', t: 'money' }, { k: 'shipCost', l: 'Shipping you pay', t: 'money' },
        { k: 'ad', l: 'Ad spend per order', t: 'money' }, { k: 'other', l: 'Packaging and other', t: 'money' },
        { k: 'planCost', l: 'Plan and apps per month', t: 'money', help: 'Optional. Shared across your orders.' },
        { k: 'orders', l: 'Orders per month', t: 'num', help: 'Optional. Needed to share the monthly cost.' },
      ] },
    ],
    rates: { fields: [
      { k: 'cardPct', l: 'Card rate', t: 'pct', show: s => !third(s) }, { k: 'cardFix', l: 'Card fee per order', t: 'money', show: s => !third(s) },
      { k: 'intlPct', l: 'International card extra', t: 'pct', show: s => online(s) && s.intl },
      { k: 'convPct', l: 'Currency conversion', t: 'pct', show: s => !third(s) && s.conv },
      { k: 'tpPct', l: 'Shopify third-party transaction fee', t: 'pct', show: third },
      { k: 'provPct', l: 'Your provider’s rate', t: 'pct', show: third, help: 'From your provider’s own price list.' },
      { k: 'provFix', l: 'Your provider’s fee per order', t: 'money', show: third },
    ] },
    compute(s, n, price) {
      const rev = price + n.ship, taxAmt = rev * n.tax / 100, charged = rev + taxAmt, lines = [], notes = [], missing = [];
      const fee = (l, a) => lines.push({ l, a, g: 'fee' }), cost = (l, a) => lines.push({ l, a, g: 'cost' });
      if (third(s)) {
        fee('Payment provider fee', charged * n.provPct / 100 + n.provFix);
        fee(`Shopify third-party fee (${pct(n.tpPct, 2)})`, charged * n.tpPct / 100);
        if (!n.provPct && !n.provFix) missing.push('Enter your payment provider’s rate. It is not included yet.');
      } else {
        fee(`Card processing (${pct(n.cardPct, 2)} + $${n.cardFix.toFixed(2)})`, charged * n.cardPct / 100 + n.cardFix);
        if (online(s) && s.intl) fee('International card', charged * n.intlPct / 100);
        if (s.conv) fee('Currency conversion', charged * n.convPct / 100);
      }
      cost('Product', n.cost); cost('Shipping you pay', n.shipCost); cost('Ads', n.ad); cost('Packaging and other', n.other);
      if (n.planCost && n.orders) cost('Share of plan and apps', n.planCost / n.orders);
      else if (n.planCost) missing.push('Enter orders per month to include the plan and apps cost.');
      if (taxAmt) notes.push('Sales tax is passed on, so it is not counted as income. Fees are charged on the full amount the customer pays, tax included.');
      return { rev, lines, notes, missing };
    },
  });
}
