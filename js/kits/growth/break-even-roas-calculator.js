import { h, calcTool, SHOPIFY_PLANS, planChoices, SRC_SHOPIFY, pct } from './a-lib.js';

const x = v => (Number.isFinite(v) && v > 0 ? v.toFixed(2) + 'x' : 'Not possible');

// From the result of compute(): contribution before ad spend, then the ad limits that follow from it.
export function roasFigures(r, n) {
  const before = r.rev - r.lines.filter(l => l.l !== 'Ad spend').reduce((a, l) => a + l.a, 0);
  const keep = before - r.rev * n.target / 100;
  return { before, beRoas: before > 0 ? r.rev / before : NaN, tRoas: keep > 0 ? r.rev / keep : NaN, beCpa: Math.max(0, before), tCpa: Math.max(0, keep) };
}

export function mountRoas(container, { slug }) {
  calcTool(container, slug, {
    name: 'Break-even ROAS calculator', short: 'Shopify Payments US presets', profitLabel: 'Left for ads and profit', priceKey: 'price', target: false,
    emptyLabel: 'Your break-even ROAS', emptyText: 'Enter an average order value, or load the sample data.',
    defaults: { plan: 'basic', price: '', ship: '', cost: '', shipCost: '', other: '', refund: '', target: '15', spend: '', revenue: '', cvr: '' },
    sample: { price: '60', ship: '5', cost: '18', shipCost: '7', other: '1.5', refund: '4', target: '15', spend: '1200', revenue: '3300', cvr: '2.5' },
    cur: () => 'USD',
    presetKeys: ['plan'],
    presets(s) { const p = SHOPIFY_PLANS[s.plan].online; return { payPct: String(p[0]), payFix: p[1].toFixed(2) }; },
    coverage: 'The payment fee presets are Shopify Payments online standard card rates for US stores. If you use another platform or provider, type your own rate.',
    sources: SRC_SHOPIFY,
    groups: [
      { title: 'One average order', fields: [
        { k: 'price', l: 'Average order value (items)', t: 'money' }, { k: 'ship', l: 'Shipping charged to customer', t: 'money' },
        { k: 'cost', l: 'Product cost per order', t: 'money' }, { k: 'shipCost', l: 'Shipping you pay', t: 'money' },
        { k: 'other', l: 'Packaging, apps and other', t: 'money' }, { k: 'refund', l: 'Orders refunded', t: 'pct' },
        { k: 'target', l: 'Profit margin you want after ads', t: 'pct' },
      ] },
      { title: 'Your current ads (optional)', fields: [
        { k: 'spend', l: 'Ad spend', t: 'money' }, { k: 'revenue', l: 'Sales from those ads', t: 'money' },
        { k: 'cvr', l: 'Store conversion rate', t: 'pct', help: 'Turns your cost per order limit into a cost per click limit.' },
      ] },
    ],
    rates: { fields: [
      { k: 'plan', l: 'Shopify plan', t: 'select', c: planChoices },
      { k: 'payPct', l: 'Payment rate', t: 'pct' }, { k: 'payFix', l: 'Payment fee per order', t: 'money' },
    ] },
    compute(s, n, price) {
      const rev = price + n.ship;
      return { rev, lines: [
        { l: 'Payment processing', a: rev * n.payPct / 100 + n.payFix, g: 'fee' },
        { l: 'Product', a: n.cost, g: 'cost' }, { l: 'Shipping you pay', a: n.shipCost, g: 'cost' }, { l: 'Packaging, apps and other', a: n.other, g: 'cost' },
        { l: 'Refunded orders', a: rev * n.refund / 100, g: 'cost' },
      ], notes: ['ROAS here means sales from ads divided by ad spend. A refunded order loses its income while its costs and fees are still paid.'] };
    },
    headline(r, s, n, m) {
      const f = roasFigures(r, n);
      if (!(f.before > 0)) return { label: 'No ad spend can break even', value: m(f.before), sub: 'Each order loses money before any advertising. Raise the price or cut costs.', tone: 'loss' };
      return { label: 'Your break-even ROAS', value: x(f.beRoas), sub: `Every $1 of ads must bring back more than $${f.beRoas.toFixed(2)} in sales.`, tone: 'gain' };
    },
    extra(r, s, n, m) {
      const f = roasFigures(r, n), out = [
        ['Most you can pay per order', m(f.beCpa)],
        [`ROAS for ${pct(n.target)} margin`, x(f.tRoas)],
        [`Cost per order for ${pct(n.target)} margin`, m(f.tCpa)],
      ];
      if (n.cvr) out.push(['Break-even cost per click', m(f.beCpa * n.cvr / 100)], ['Target cost per click', m(f.tCpa * n.cvr / 100)]);
      return out;
    },
    after(r, s, n, m) {
      const f = roasFigures(r, n);
      const box = [];
      if (n.spend && n.revenue) {
        const actual = n.revenue / n.spend, profit = n.revenue * f.before / r.rev - n.spend;
        const good = profit >= 0, hit = actual >= f.tRoas;
        box.push(h('p', { class: good ? 'gra-hint gra-verdict' : 'gra-warn gra-verdict' }, h('span', {}, `Your ads run at ${x(actual)} and ${good ? 'make' : 'lose'} about ${m(Math.abs(profit))} on this spend. ${hit ? 'That reaches your target margin.' : good ? 'Above break-even, below your target.' : 'That is below break-even.'}`)));
      } else if (n.spend || n.revenue) box.push(h('p', { class: 'gra-hint' }, h('span', {}, 'Enter both ad spend and sales from ads to check your current campaign.')));
      if (f.before > 0) {
        const steps = [1.5, 2, 3, 4, 6];
        box.push(h('div', { class: 'tbl-wrap', tabindex: '0', role: 'region', 'aria-label': 'Profit per order at different ROAS' }, h('table', { class: 'dt' },
          h('thead', {}, h('tr', {}, ['ROAS', 'Ad cost', 'Profit', 'Margin'].map(t => h('th', { scope: 'col' }, t)))),
          h('tbody', {}, steps.map(v => { const ad = r.rev / v, p = f.before - ad; return h('tr', { class: p < 0 ? 'gra-neg' : false }, h('th', { scope: 'row' }, v + 'x'), h('td', {}, m(ad)), h('td', {}, m(p)), h('td', {}, pct(p / r.rev * 100))); })))));
      }
      return h('div', { class: 'gra-after' }, box);
    },
    compareRows(r, s, n, m) {
      const f = roasFigures(r, n), v = !!n.price;
      return [['Order value', m(r.rev)], ['Left before ads', v ? m(f.before) : '-'], ['Break-even ROAS', v ? x(f.beRoas) : '-'], ['Target ROAS', v ? x(f.tRoas) : '-'], ['Most per order', v ? m(f.beCpa) : '-']];
    },
  });
}
