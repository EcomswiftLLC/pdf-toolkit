import { h, icon, announce, field, copyButton, store, card, btn, buildForm, moneyFmt, moneyStrip, parseNum, pct, planChoices, SHOPIFY_PLANS, SRC_SHOPIFY, sourcesBlock, downloadCsv, CHECKED } from './a-lib.js';

const money = moneyFmt('USD');
const KEY = 'grow-r20261223-';
const BLANK = () => ({
  plan: 'basic', payPct: '2.9', payFix: '0.30', shipFirst: '', shipExtra: '', pack: '', ad: '', compare: 'separate',
  items: [{ name: '', price: '', cost: '', q: '1' }, { name: '', price: '', cost: '', q: '1' }],
  tiers: [{ sets: '1', off: '10' }, { sets: '2', off: '15' }, { sets: '3', off: '20' }],
});
const SAMPLE = () => ({
  shipFirst: '5.5', shipExtra: '0.9', pack: '0.6', ad: '6',
  items: [{ name: 'Face cleanser', price: '18', cost: '4.5', q: '1' }, { name: 'Day cream', price: '26', cost: '7', q: '1' }, { name: 'Lip balm', price: '8', cost: '1.2', q: '1' }],
  tiers: [{ sets: '1', off: '10' }, { sets: '2', off: '15' }, { sets: '3', off: '20' }],
});

// items: [{price,cost,q}] numbers; o: {payPct,payFix,shipFirst,shipExtra,pack,ad,compare}
export function tierResult(items, sets, off, o) {
  const units = sets * items.reduce((a, i) => a + i.q, 0);
  const list = sets * items.reduce((a, i) => a + i.price * i.q, 0);
  const goods = sets * items.reduce((a, i) => a + i.cost * i.q, 0);
  const ship = n => (n ? o.shipFirst + o.shipExtra * (n - 1) : 0);
  const at = discount => {
    const rev = list * (1 - discount / 100);
    const fees = rev * o.payPct / 100 + o.payFix;
    const lines = [{ l: 'Payment processing', a: fees, g: 'fee' }, { l: 'Products', a: goods, g: 'cost' }, { l: 'Shipping you pay', a: ship(units), g: 'cost' }, { l: 'Packaging', a: o.pack, g: 'cost' }, { l: 'Ads', a: o.ad, g: 'cost' }];
    return { rev, lines, profit: rev - lines.reduce((a, l) => a + l.a, 0) };
  };
  const b = at(off);
  // the same units sold at full price: each item as its own order, or all together in one order
  const orders = o.compare === 'separate' ? units : 1;
  const single = list - (list * o.payPct / 100 + o.payFix * orders) - goods - (o.compare === 'separate' ? ship(1) * units : ship(units)) - (o.pack + o.ad) * orders;
  const slope = list * (1 - o.payPct / 100);
  const fixedCost = o.payFix + goods + ship(units) + o.pack + o.ad;
  const maxOff = profit => (slope > 0 ? (1 - (profit + fixedCost) / slope) * 100 : NaN);
  return { ...b, units, list, saves: list - b.rev, margin: b.rev > 0 ? b.profit / b.rev * 100 : NaN, single, diff: b.profit - single, breakEvenOff: maxOff(0), matchOff: maxOff(single) };
}

export function mountBundle(container, { slug }) {
  const state = store.load(KEY + slug, BLANK());
  if (!Array.isArray(state.items) || !state.items.length) state.items = BLANK().items;
  if (!Array.isArray(state.tiers) || !state.tiers.length) state.tiers = BLANK().tiers;
  let last = null, sel = 0;

  const form = buildForm(state, k => {
    if (k === 'plan') { const p = SHOPIFY_PLANS[state.plan].online; state.payPct = String(p[0]); state.payFix = p[1].toFixed(2); form.set(); }
    update();
  });
  const itemsBox = h('div', { class: 'gra-rows' }), tiersBox = h('div', { class: 'gra-rows' });
  let rowChecks = [];

  function cell(obj, key, label, opts = {}) {
    const f = field({ label, value: obj[key], inputmode: opts.text ? 'text' : 'decimal', maxlength: opts.text ? 40 : 12, placeholder: opts.ph, prefix: opts.pre, suffix: opts.suf, onInput: v => { obj[key] = v; update(); } });
    if (!opts.text) rowChecks.push(() => {
      const v = parseNum(obj[key]);
      const msg = Number.isNaN(v) ? 'Numbers only.' : opts.max && v > opts.max ? `Up to ${opts.max}.` : opts.int && obj[key] !== '' && (!Number.isInteger(v) || v < 1) ? 'Whole number, 1 or more.' : '';
      f.error(msg); return !msg;
    });
    return f.el;
  }
  function removeBtn(list, i, what, redraw) {
    const b = h('button', { class: 'iconbtn gra-x', type: 'button', 'aria-label': `Remove ${what} ${i + 1}`, onclick: () => { list.splice(i, 1); redraw(); update(); (what === 'product' ? addItem : addTier).focus(); announce(what + ' removed.'); } }, icon('x', 'sm'));
    if (list.length < 2) b.disabled = true;
    return b;
  }
  function drawRows() {
    rowChecks = [];
    itemsBox.replaceChildren(...state.items.map((it, i) => h('div', { class: 'gra-item', role: 'group', 'aria-label': 'Product ' + (i + 1) },
      h('div', { class: 'gra-name' }, cell(it, 'name', `Product ${i + 1} name`, { text: true, ph: 'Optional' })),
      removeBtn(state.items, i, 'product', drawRows),
      h('div', { class: 'gra-nums' }, cell(it, 'price', 'Sells for', { pre: '$', ph: '0' }), cell(it, 'cost', 'Costs you', { pre: '$', ph: '0' }), cell(it, 'q', 'In bundle', { int: true })))));
    tiersBox.replaceChildren(...state.tiers.map((t, i) => h('div', { class: 'gra-tier', role: 'group', 'aria-label': 'Tier ' + (i + 1) },
      cell(t, 'sets', 'Bundles bought', { int: true, max: 100 }), cell(t, 'off', 'Discount', { suf: '%', max: 99 }), removeBtn(state.tiers, i, 'tier', drawRows))));
  }

  const addItem = btn('Add product', 'gra-plus', () => { if (state.items.length >= 12) return announce('Up to 12 products.'); state.items.push({ name: '', price: '', cost: '', q: '1' }); drawRows(); update(); announce('Product added.'); });
  const addTier = btn('Add tier', 'gra-plus', () => { if (state.tiers.length >= 6) return announce('Up to 6 tiers.'); const last2 = state.tiers[state.tiers.length - 1]; state.tiers.push({ sets: String((parseNum(last2.sets) || 0) + 1), off: String(Math.min(99, (parseNum(last2.off) || 0) + 5)) }); drawRows(); update(); announce('Tier added.'); });

  const toolbar = h('div', { class: 'gra-toolbar' },
    btn('Load sample data', 'file', () => { Object.assign(state, BLANK(), SAMPLE()); form.set(); drawRows(); update(); announce('Sample data loaded.'); }),
    btn('Clear', 'x', () => { Object.assign(state, BLANK()); form.set(); drawRows(); update(); announce('All fields cleared.'); }),
    h('p', { class: 'gra-stamp' }, `Shopify Payments US presets. Rates checked ${CHECKED}.`));

  const left = h('div', { class: 'bz-form' },
    card('Products in the bundle', itemsBox, h('div', {}, addItem)),
    card('Discount tiers', h('p', { class: 'gra-note' }, 'Each tier is one order holding that many bundles.'), tiersBox, h('div', {}, addTier)),
    card('Order costs', form.grid([
      { k: 'shipFirst', l: 'Shipping you pay, first item', t: 'money' }, { k: 'shipExtra', l: 'Extra shipping per added item', t: 'money' },
      { k: 'pack', l: 'Packaging per order', t: 'money' }, { k: 'ad', l: 'Ad spend per order', t: 'money' },
    ]), form.grid([{ k: 'compare', l: 'Compare each tier with', t: 'select', c: [{ v: 'separate', t: 'Items sold one per order' }, { v: 'together', t: 'One order at full price' }] }], 'gra-one')),
    card('Rates used', h('p', { class: 'gra-note' }, 'Every rate is editable. Shipping charged to the customer is not included.'),
      form.grid([{ k: 'plan', l: 'Shopify plan', t: 'select', c: planChoices }, { k: 'payPct', l: 'Payment rate', t: 'pct' }, { k: 'payFix', l: 'Payment fee per order', t: 'money' }]),
      sourcesBlock('The presets are Shopify Payments online standard card rates for US stores. If you use another platform or provider, type your own rate.', SRC_SHOPIFY)));
  const head = h('div', { class: 'gra-head', role: 'status' }), body = h('div', { class: 'gra-body' }), peek = h('div', { class: 'gra-peek', 'aria-hidden': 'true' });
  left.append(peek);

  const actions = h('div', { class: 'lt-bar gra-actions' },
    copyButton(() => last && last.map(t => `${t.label}: ${money(t.rev)} (${pct(t.off)} off), profit ${money(t.profit)}, margin ${pct(t.margin)}, ${money(t.diff)} against full price`).join('\n'), 'Copy summary'),
    btn('Download CSV', 'download', () => {
      if (!last) return announce('Enter your numbers first.');
      const f = v => v.toFixed(2);
      downloadCsv(slug + '.csv', [['Bundle profit calculator', `Rates checked ${CHECKED}`], [],
        ['Tier', 'Units', 'Full price', 'Discount %', 'Bundle price', 'Payment fee', 'Products', 'Shipping', 'Packaging', 'Ads', 'Profit', 'Margin %', 'Profit at full price', 'Difference'],
        ...last.map(t => [t.label, t.units, f(t.list), t.off, f(t.rev), ...t.lines.map(l => f(l.a)), f(t.profit), t.margin.toFixed(2), f(t.single), f(t.diff)]),
        [], ['Product', 'Price', 'Cost', 'In bundle'], ...state.items.map((i, k) => [i.name || 'Product ' + (k + 1), i.price, i.cost, i.q]),
        [], ['Compared with', state.compare === 'separate' ? 'Each item sold as its own order' : 'Same items in one order at full price'], ['Payment rate %', state.payPct], ['Payment fee per order', state.payFix]]);
    }));
  const side = h('div', { class: 'gra-side' }, h('section', { class: 'card gra-result', 'aria-label': 'Result' }, head, body, actions));
  const tiersOut = h('div', { class: 'gra-compare' });
  container.replaceChildren(h('div', { class: 'gra-tool' }, toolbar, h('div', { class: 'bz-grid gra-grid' }, left, side), tiersOut));

  function setHead(label, value, sub, tone) {
    head.className = 'gra-head ' + tone;
    head.replaceChildren(h('p', { class: 'gra-hl' }, label), h('p', { class: 'gra-hv' }, value), h('p', { class: 'gra-hs' }, sub));
    peek.className = 'gra-peek ' + tone;
    peek.replaceChildren(h('span', {}, label), h('strong', {}, value));
  }

  function update() {
    store.save(KEY + slug, state);
    form.sync('USD');
    const { n, bad } = form.read();
    const ok = rowChecks.map(f => f()).every(Boolean);
    const items = state.items.map(i => ({ price: parseNum(i.price), cost: parseNum(i.cost), q: parseNum(i.q) || 1 }));
    const fail = bad || !ok;
    if (fail || !items.some(i => i.price > 0)) {
      last = null; body.replaceChildren(); tiersOut.replaceChildren();
      return fail ? setHead('Check your numbers', '-', 'Fix the highlighted fields.', 'idle') : setHead('Your bundle profit', '-', 'Enter product prices, or load the sample data.', 'idle');
    }
    const o = { ...n, compare: state.compare };
    last = state.tiers.map(t => {
      const sets = parseNum(t.sets) || 1, off = parseNum(t.off) || 0;
      return { ...tierResult(items, sets, off, o), off, label: `${sets} ${sets === 1 ? 'bundle' : 'bundles'}` };
    });
    sel = Math.min(sel, last.length - 1);
    draw();
  }

  function draw() {
    const t = last[sel];
    setHead(t.profit < 0 ? `You lose on ${t.label}` : `Profit on ${t.label}`, money(t.profit), `${money(t.rev)} price, ${pct(t.margin)} margin, customer saves ${money(t.saves)}.`, t.profit < 0 ? 'loss' : 'gain');
    const pick = h('div', { class: 'gra-pick', role: 'group', 'aria-label': 'Tier to break down' }, last.map((x, i) => h('button', { class: 'bz-chip', type: 'button', 'aria-pressed': String(i === sel), onclick: () => { sel = i; draw(); body.querySelectorAll('.gra-pick button')[i].focus(); } }, `${x.label}, ${pct(x.off)} off`)));
    const verdict = t.diff >= 0
      ? `This tier earns ${money(t.diff)} more than the same ${t.units} items at full price${state.compare === 'separate' ? ' in separate orders' : ' in one order'}.`
      : `This tier earns ${money(-t.diff)} less than the same ${t.units} items at full price${state.compare === 'separate' ? ' in separate orders' : ' in one order'}. It pays off only if the offer wins sales you would not get otherwise.`;
    const limit = v => (v > 0 ? pct(Math.min(v, 100)) : 'No discount');
    body.replaceChildren(pick,
      h('dl', { class: 'gra-extra' },
        h('div', {}, h('dt', {}, 'Largest discount before a loss'), h('dd', {}, limit(t.breakEvenOff))),
        h('div', {}, h('dt', {}, 'Largest discount that still matches full price'), h('dd', {}, limit(t.matchOff)))),
      h('p', { class: t.diff >= 0 ? 'gra-hint' : 'gra-warn' }, icon(t.diff >= 0 ? 'info' : 'alert', 'sm'), h('span', {}, verdict)),
      moneyStrip(t.rev, t.lines, t.profit, money));

    const max = Math.max(...last.flatMap(x => [Math.abs(x.profit), Math.abs(x.single)]), 0.01);
    const bar = (label, v, cls) => h('div', { class: 'gra-hbar' }, h('span', { class: 'gra-hl2' }, label), h('span', { class: 'gra-track' }, h('i', { class: v < 0 ? 'neg' : cls, style: `width:${Math.abs(v) / max * 100}%` })), h('span', { class: 'gra-hv2' }, money(v)));
    tiersOut.replaceChildren(card('Profit per tier against full price',
      h('p', { class: 'gra-note' }, state.compare === 'separate' ? 'Full price means the same items sold one per order, each paying its own card fee, shipping, packaging and ads.' : 'Full price means the same items in one order with no discount.'),
      h('div', { class: 'gra-tiers' }, last.map(x => h('div', { class: 'gra-tcard' }, h('h3', {}, `${x.label}, ${pct(x.off)} off`), h('p', { class: 'gra-note' }, `${x.units} items for ${money(x.rev)} instead of ${money(x.list)}`), bar('Bundle', x.profit, 'b'), bar('Full price', x.single, 's'))))));
  }

  drawRows();
  update();
}
