// Shared engine for the fee and profit calculators (growth line A). Everything runs in the browser.
import { h, icon, announce, saveBlob, registerIcons } from '../../core.js';
import { field, select, check, copyButton } from '../../ui.js';
import { store } from '../office-lib.js';
import { csvBlob } from '../pro/lib.js';

export { h, icon, announce, field, select, check, copyButton, store };
export const CHECKED = '23 December 2026';
const KEY = 'grow-r20261223-';
registerIcons({ 'gra-plus': '<path d="M12 5v14M5 12h14"/>' });

// ---- numbers ----
export function parseNum(v) {
  const t = String(v ?? '').replace(/[\s,$£€%]|CA\$|A\$/g, '');
  if (t === '') return 0;
  const n = Number(t);
  return /^\d*\.?\d+$|^\d+\.$/.test(t) && n <= 1e9 ? n : NaN;
}
export function moneyFmt(cur = 'USD') {
  const f = new Intl.NumberFormat('en-US', { style: 'currency', currency: cur });
  return v => (Number.isFinite(v) ? f.format(Math.abs(v) < 0.005 ? 0 : v) : '-');
}
export const pct = (v, d = 1) => (Number.isFinite(v) ? (Math.abs(v) < 0.05 ? 0 : v).toFixed(d).replace(/\.0$/, '') + '%' : '-');
export const SYM = { USD: '$', GBP: '£', EUR: '€', CAD: 'CA$', AUD: 'A$' };

// Tiered fee. tiers: [[upTo|0, rate%], ...]. 'portion' charges each rate on its slice; 'whole' picks one rate for the whole amount.
export function tierFee(amount, tiers, mode) {
  if (mode === 'whole') {
    const t = tiers.find(x => !x[0] || amount <= x[0] + 1e-9) || tiers[tiers.length - 1];
    return amount * t[1] / 100;
  }
  let fee = 0, from = 0;
  for (const [to, r] of tiers) {
    const top = to ? Math.min(to, amount) : amount;
    if (top > from) fee += (top - from) * r / 100;
    if (!to || amount <= to) break;
    from = to;
  }
  return fee;
}

// Smallest price (to the cent) where meets(price) is true. Scans first because tiered fees can make profit drop at a boundary.
export function solvePrice(meets) {
  let lo = 0, p = 0.01;
  while (p <= 1e7) {
    if (meets(p)) {
      let a = lo, b = p;
      for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (meets(m)) b = m; else a = m; }
      let c = Math.ceil(b * 100 - 1e-6) / 100;
      for (let i = 0; i < 100 && !meets(c); i++) c = Math.round((c + 0.01) * 100) / 100;
      return meets(c) ? c : null;
    }
    lo = p; p += Math.max(0.01, p * 0.0005);
  }
  return null;
}

// ---- small UI parts ----
export const card = (title, ...kids) => h('section', { class: 'card lt-panel gra-panel' }, title ? h('h2', {}, title) : null, ...kids);
export const btn = (label, ic, onclick, cls = 'btn btn-quiet btn-sm') => h('button', { class: cls, type: 'button', onclick }, ic ? icon(ic, 'sm') : null, label);

export function sourcesBlock(coverage, sources, note) {
  return h('div', { class: 'gra-src' },
    h('p', { class: 'gra-date' }, icon('check', 'sm'), note || `Rates checked ${CHECKED}`),
    h('p', { class: 'gra-cover' }, coverage),
    h('ul', {}, sources.map(([t, u]) => h('li', {}, h('a', { href: u, target: '_blank', rel: 'noopener noreferrer' }, t)))));
}

// Where the money goes: one bar split into fees, costs and profit, then the same figures as a ledger.
const FEE_C = ['#3748CF', '#6675E8', '#93A0F2', '#B9C2F8', '#4F5DB8', '#8A95D6', '#CDD3FA'];
const COST_C = ['#8C6D1F', '#B4922F', '#D6B457', '#EBD28C', '#6F5A24', '#C7A54A'];
export function moneyStrip(rev, lines, profit, money, name = 'Profit') {
  let f = 0, c = 0;
  const rows = lines.filter(l => Math.abs(l.a) >= 0.005).map(l => ({ ...l, color: l.g === 'fee' ? FEE_C[f++ % FEE_C.length] : COST_C[c++ % COST_C.length] }));
  const out = rows.reduce((a, l) => a + l.a, 0);
  const whole = Math.max(rev, out) || 1;
  const segs = rows.concat(profit > 0 ? [{ l: name, a: profit, color: '#0F766E' }] : []);
  const bar = h('div', { class: 'gra-bar', role: 'img', 'aria-label': `Of ${money(rev)} received, ${money(out)} goes on fees and costs and ${profit >= 0 ? money(profit) + ' is profit' : 'you lose ' + money(-profit)}.` },
    segs.map(s => h('span', { style: `flex-grow:${s.a / whole};background:${s.color}`, title: `${s.l}: ${money(s.a)}` })));
  if (profit < 0 && rev < out) bar.append(h('i', { class: 'gra-mark', style: `left:${rev / whole * 100}%`, title: 'Money received' }));
  const share = a => (rev > 0 ? pct(a / rev * 100) : '-');
  const ul = h('ul', { class: 'gra-ledger' });
  const item = (l) => h('li', {}, h('span', { class: 'gra-sw', style: `background:${l.color}` }), h('span', { class: 'gra-l' }, l.l), h('span', { class: 'gra-a' }, '-' + money(l.a)), h('span', { class: 'gra-p' }, share(l.a)));
  ul.append(h('li', { class: 'gra-top' }, h('span', { class: 'gra-sw', style: 'visibility:hidden' }), h('span', { class: 'gra-l' }, 'You receive'), h('span', { class: 'gra-a' }, money(rev)), h('span', { class: 'gra-p' })));
  for (const g of ['fee', 'cost']) {
    const list = rows.filter(r => r.g === g); if (!list.length) continue;
    ul.append(h('li', { class: 'gra-grp' }, h('span', { class: 'gra-sw', style: 'visibility:hidden' }), h('span', { class: 'gra-l' }, g === 'fee' ? 'Fees' : 'Your costs'), h('span', { class: 'gra-a' }, '-' + money(list.reduce((a, l) => a + l.a, 0))), h('span', { class: 'gra-p' }, share(list.reduce((a, l) => a + l.a, 0)))));
    list.forEach(l => ul.append(item(l)));
  }
  ul.append(h('li', { class: 'gra-end' + (profit < 0 ? ' loss' : '') }, h('span', { class: 'gra-sw', style: `background:${profit < 0 ? '#B42318' : '#0F766E'}` }), h('span', { class: 'gra-l' }, profit < 0 ? 'Loss' : name), h('span', { class: 'gra-a' }, money(profit)), h('span', { class: 'gra-p' }, rev > 0 ? pct(profit / rev * 100) : '-')));
  return h('div', { class: 'gra-strip' }, bar, ul);
}

export function downloadCsv(name, rows) { saveBlob(csvBlob(rows), name); announce('CSV file downloaded.'); }

// ---- form built from a field list ----
// field def: { k, l, t: 'money'|'pct'|'num'|'select'|'check', c: choices, help, show(s), suf, ph }
export function buildForm(state, onChange) {
  const made = [];
  function make(d) {
    let f;
    const changed = v => { state[d.k] = v; onChange(d.k); };
    if (d.t === 'select') f = select({ label: d.l, choices: d.c, value: state[d.k], help: d.help, onInput: changed });
    else if (d.t === 'check') f = check({ label: d.l, value: state[d.k], help: d.help, onInput: changed });
    else {
      f = field({ label: d.l, value: state[d.k], help: d.help, inputmode: 'decimal', placeholder: d.ph ?? '0', prefix: d.t === 'money' ? '$' : null, suffix: d.t === 'pct' ? '%' : d.suf, maxlength: 14, onInput: changed });
    }
    made.push({ d, f });
    return f.el;
  }
  return {
    make,
    grid: (defs, cls = 'bz-2') => h('div', { class: cls + ' gra-fields' }, defs.map(make)),
    sync(cur) {
      for (const { d, f } of made) {
        f.el.hidden = d.show ? !d.show(state) : false;
        if (d.t === 'money') { const p = f.el.querySelector('.pre'); if (p) p.textContent = SYM[d.cur || cur] || cur; }
      }
    },
    set() { for (const { d, f } of made) f.set(state[d.k]); },
    // returns parsed numbers for every visible numeric field; marks the invalid ones
    read() {
      const n = {}; let bad = false;
      for (const { d, f } of made) {
        if (d.t === 'select' || d.t === 'check') continue;
        const hidden = d.show && !d.show(state);
        let v = hidden ? 0 : parseNum(state[d.k]), msg = '';
        if (Number.isNaN(v)) msg = 'Enter a number, 0 or more.';
        else if (d.t === 'pct' && v > (d.max || 100)) msg = `Enter a percentage up to ${d.max || 100}.`;
        f.error(msg); if (msg) { bad = true; v = 0; }
        n[d.k] = v;
      }
      return { n, bad };
    },
    label: k => made.find(m => m.d.k === k)?.d.l || k,
    fields: () => made,
  };
}

// ---- the calculator shell shared by the fee tools and the ROAS tool ----
// cfg: { name, defaults, sample, coverage, sources, cur(s), presets(s), presetKeys, groups:[{title,note,fields,cls}], rates:{note,fields},
//        compute(s,n,price) -> {rev, lines:[{l,a,g}], notes:[], missing:[]}, priceKey, headline, extra, compareRows, target }
export function calcTool(container, slug, cfg) {
  const fresh = () => { const s = { ...cfg.defaults, _saved: [], _tType: 'margin', _tVal: '20' }; Object.assign(s, cfg.presets ? cfg.presets(s) : {}); return s; };
  const state = store.load(KEY + slug, fresh());
  if (!Array.isArray(state._saved)) state._saved = [];
  const priceKey = cfg.priceKey || 'price';
  let last = null;

  const form = buildForm(state, k => {
    if (cfg.presetKeys?.includes(k)) { Object.assign(state, cfg.presets(state)); form.set(); }
    update();
  });
  const head = h('div', { class: 'gra-head', role: 'status' });
  const body = h('div', { class: 'gra-body' });
  const peek = h('div', { class: 'gra-peek', 'aria-hidden': 'true' });
  const compare = h('div', { class: 'gra-compare' });
  const notes = h('div', { class: 'gra-notes' });

  const load = data => { const saved = state._saved; Object.assign(state, fresh(), data, { _saved: saved }); form.set(); update(); };
  const toolbar = h('div', { class: 'gra-toolbar' },
    btn('Load sample data', 'file', () => { load(cfg.sample); announce('Sample data loaded.'); }),
    btn('Clear', 'x', () => { state._saved = []; load({}); announce('All fields cleared.'); }),
    h('p', { class: 'gra-stamp' }, `${cfg.short}. ${cfg.checked || `Rates checked ${CHECKED}`}.`));

  const left = h('div', { class: 'bz-form' }, cfg.groups.map(g => card(g.title, g.note ? h('p', { class: 'gra-note' }, g.note) : null, form.grid(g.fields, g.cls))));

  // price needed for a target
  if (cfg.target !== false) {
    const out = h('div', { class: 'gra-tout', role: 'status' });
    const tType = select({ label: 'Target', value: state._tType, choices: [{ v: 'margin', t: 'Profit margin (%)' }, { v: 'profit', t: 'Profit per sale (amount)' }], onInput: v => { state._tType = v; update(); } });
    const tVal = field({ label: 'Target value', value: state._tVal, inputmode: 'decimal', maxlength: 10, onInput: v => { state._tVal = v; update(); } });
    cfg._target = { out, tType, tVal };
    left.append(card('Price for a target', h('p', { class: 'gra-note' }, 'Work backwards: the lowest price that reaches your target with the fees and costs above.'), h('div', { class: 'bz-2' }, tType.el, tVal.el), out));
  }

  if (cfg.rates) {
    left.append(card('Rates used', h('p', { class: 'gra-note' }, cfg.rates.note || 'Every rate is editable. Change one to match your own account.'),
      form.grid(cfg.rates.fields, 'bz-2'),
      h('div', {}, btn('Reset to preset rates', 'rotl', () => { Object.assign(state, cfg.presets(state)); if (cfg.fixedRates) for (const k of cfg.fixedRates) state[k] = cfg.defaults[k]; form.set(); update(); announce('Preset rates restored.'); })),
      sourcesBlock(cfg.coverage, cfg.sources, cfg.checked)));
  } else if (cfg.sources) left.append(card('Sources', sourcesBlock(cfg.coverage, cfg.sources, cfg.checked)));
  left.append(peek);

  const actions = h('div', { class: 'lt-bar gra-actions' },
    copyButton(() => last && summary(), 'Copy summary'),
    btn('Download CSV', 'download', () => last ? csv() : announce('Enter your numbers first.')),
    btn('Keep for comparison', 'gra-plus', () => {
      if (!last) return announce('Enter your numbers first.');
      if (state._saved.length >= 3) return announce('You can compare up to 3 kept scenarios. Remove one first.');
      const { _saved, ...snap } = state;
      let i = 1; while (_saved.some(x => x.name === 'Scenario ' + i)) i++;
      _saved.push({ name: 'Scenario ' + i, snap }); update(); announce('Scenario ' + i + ' kept. See the comparison below.');
    }));
  const side = h('div', { class: 'gra-side' }, h('section', { class: 'card gra-result', 'aria-label': 'Result' }, head, body, notes, actions));
  container.replaceChildren(h('div', { class: 'gra-tool' }, toolbar, h('div', { class: 'bz-grid gra-grid' }, left, side), compare));

  // evaluate one state without touching the form
  function evaluate(s, n, price) {
    const r = cfg.compute(s, n, price);
    const out = r.lines.reduce((a, l) => a + l.a, 0);
    r.profit = r.rev - out;
    r.fees = r.lines.filter(l => l.g === 'fee').reduce((a, l) => a + l.a, 0);
    r.costs = r.lines.filter(l => l.g === 'cost').reduce((a, l) => a + l.a, 0);
    r.margin = r.rev > 0 ? r.profit / r.rev * 100 : NaN;
    r.price = price;
    return r;
  }
  const numsOf = s => { const n = {}; for (const { d } of form.fields()) if (d.t !== 'select' && d.t !== 'check') { const v = d.show && !d.show(s) ? 0 : parseNum(s[d.k]); n[d.k] = Number.isNaN(v) ? 0 : v; } return n; };
  const money = () => moneyFmt(cfg.cur(state));

  function summary() {
    const m = money();
    return [`${cfg.name} (${cfg.short}, ${cfg.checked || `rates checked ${CHECKED}`})`, `Price: ${m(last.price)}`, `You receive: ${m(last.rev)}`,
      ...last.lines.filter(l => l.a >= 0.005).map(l => `${l.l}: -${m(l.a)}`), `${last.profit < 0 ? 'Loss' : cfg.profitLabel || 'Profit'}: ${m(last.profit)}`, `Margin: ${pct(last.margin)}`,
      ...(cfg.extra ? cfg.extra(last, state, last.n, m).map(([a, b]) => `${a}: ${b}`) : [])].join('\n');
  }
  function csv() {
    const m = money(), c = cfg.cur(state), f = v => v.toFixed(2);
    const rows = [[cfg.name, cfg.checked || `Rates checked ${CHECKED}`], [], ['Line', 'Type', `Amount (${c})`, 'Percent of money received'], ['You receive', 'income', f(last.rev), '100']];
    for (const l of last.lines) rows.push([l.l, l.g, f(-l.a), last.rev ? (l.a / last.rev * 100).toFixed(2) : '']);
    rows.push([cfg.profitLabel || 'Profit', 'result', f(last.profit), last.rev ? last.margin.toFixed(2) : '']);
    if (cfg.extra) rows.push([], ...cfg.extra(last, state, last.n, m));
    rows.push([], ['Your inputs']);
    for (const { d } of form.fields()) if (!d.show || d.show(state)) rows.push([d.l, d.t === 'select' ? (d.c.find(o => o.v === state[d.k])?.t || state[d.k]) : d.t === 'check' ? (state[d.k] ? 'Yes' : 'No') : state[d.k]]);
    if (state._saved.length) rows.push([], ['Comparison'], ...compareData().map(r => r));
    downloadCsv(slug + '.csv', rows);
  }
  function compareData() {
    const cols = [{ name: 'Current', s: state }, ...state._saved.map(x => ({ name: x.name, s: x.snap }))].map(c => {
      const n = numsOf(c.s); const r = evaluate(c.s, n, n[priceKey]); r.n = n;
      return { name: c.name, rows: cfg.compareRows(r, c.s, n, moneyFmt(cfg.cur(c.s))) };
    });
    return [['', ...cols.map(c => c.name)], ...cols[0].rows.map((row, i) => [row[0], ...cols.map(c => c.rows[i][1])])];
  }

  function update() {
    store.save(KEY + slug, state);
    const cur = cfg.cur(state), m = moneyFmt(cur);
    form.sync(cur);
    const { n, bad } = form.read();
    const price = n[priceKey];
    let h1;
    if (bad) h1 = { label: 'Check your numbers', value: '-', sub: 'Fix the highlighted fields.', tone: 'idle' };
    else if (!price) h1 = { label: cfg.emptyLabel || 'Your profit per sale', value: '-', sub: cfg.emptyText || 'Enter a sale price, or load the sample data.', tone: 'idle' };
    if (h1) { last = null; body.replaceChildren(); notes.replaceChildren(); }
    else {
      const r = evaluate(state, n, price); r.n = n; last = r;
      const missing = r.missing || [];
      h1 = cfg.headline ? cfg.headline(r, state, n, m) : { label: r.profit < 0 ? 'You lose on each sale' : 'Your profit per sale', value: m(r.profit), sub: `${pct(r.margin)} margin. Fees take ${m(r.fees)}${r.rev ? ` (${pct(r.fees / r.rev * 100)})` : ''}.`, tone: r.profit < 0 ? 'loss' : 'gain' };
      if (missing.length) h1 = { ...h1, label: h1.label + ' (incomplete)', tone: 'idle' };
      const ex = cfg.extra ? cfg.extra(r, state, n, m) : [];
      body.replaceChildren(ex.length ? h('dl', { class: 'gra-extra' }, ex.map(([a, b]) => h('div', {}, h('dt', {}, a), h('dd', {}, b)))) : '', moneyStrip(r.rev, r.lines, r.profit, m, cfg.profitLabel), cfg.after ? cfg.after(r, state, n, m) : '');
      notes.replaceChildren(...missing.map(t => h('p', { class: 'gra-warn' }, icon('alert', 'sm'), h('span', {}, t))), ...(r.notes || []).map(t => h('p', { class: 'gra-hint' }, icon('info', 'sm'), h('span', {}, t))));
    }
    head.className = 'gra-head ' + h1.tone;
    head.replaceChildren(h('p', { class: 'gra-hl' }, h1.label), h('p', { class: 'gra-hv' }, h1.value), h('p', { class: 'gra-hs' }, h1.sub));
    peek.className = 'gra-peek ' + h1.tone;
    peek.replaceChildren(h('span', {}, h1.label), h('strong', {}, h1.value));
    drawTarget(n, bad, m);
    drawCompare(m);
  }

  function drawTarget(n, bad, m) {
    if (!cfg._target) return;
    const { out, tType } = cfg._target;
    const price = n[priceKey];
    const raw = String(state._tVal).trim(), t = parseNum(raw), margin = tType.get() === 'margin';
    cfg._target.tVal.error(Number.isNaN(t) || (margin && t >= 100) ? (margin ? 'Enter a margin below 100.' : 'Enter an amount, 0 or more.') : '');
    if (bad || raw === '' || Number.isNaN(t) || (margin && t >= 100)) return out.replaceChildren();
    if (!price && !evaluate(state, n, 0).costs) return out.replaceChildren(h('p', { class: 'gra-hint' }, icon('info', 'sm'), h('span', {}, 'Add your costs or a sale price to see the price you need.')));
    const p = solvePrice(x => { const r = evaluate(state, n, x); return r.rev > 0 && (margin ? r.profit >= r.rev * t / 100 - 1e-9 : r.profit >= t - 1e-9); });
    if (p == null) return out.replaceChildren(h('p', { class: 'gra-warn' }, icon('alert', 'sm'), h('span', {}, 'No price reaches this target: the percentage fees plus the target add up to the whole sale or more.')));
    const r = evaluate(state, n, p);
    out.replaceChildren(h('div', { class: 'gra-tres' },
      h('div', {}, h('p', { class: 'gra-hl' }, 'Charge at least'), h('p', { class: 'gra-tv' }, m(p)), h('p', { class: 'gra-hs' }, `${m(r.profit)} profit, ${pct(r.margin)} margin`)),
      btn('Use this price', 'check', () => { state[priceKey] = p.toFixed(2); form.set(); update(); announce('Price updated to ' + m(p)); })));
  }

  function drawCompare() {
    if (!state._saved.length) return compare.replaceChildren();
    const [hd, ...rows] = compareData();
    compare.replaceChildren(card('Side by side',
      h('p', { class: 'gra-note' }, 'Change the fields above and the Current column follows. Kept scenarios stay as they were.'),
      h('div', { class: 'tbl-wrap', tabindex: '0', role: 'region', 'aria-label': 'Scenario comparison' }, h('table', { class: 'dt' },
        h('thead', {}, h('tr', {}, hd.map((c, i) => h('th', { scope: 'col' }, i ? c : h('span', { class: 'sr' }, 'Measure'))))),
        h('tbody', {}, rows.map(r => h('tr', {}, r.map((c, i) => h(i ? 'td' : 'th', i ? {} : { scope: 'row' }, c))))))),
      h('div', { class: 'lt-bar' }, state._saved.map((x, i) => h('span', { class: 'gra-pair' },
        btn('Load ' + x.name, 'upload', () => { load(x.snap); announce(x.name + ' loaded into the form.'); }),
        h('button', { class: 'iconbtn gra-x', type: 'button', 'aria-label': 'Remove ' + x.name, onclick: () => { state._saved.splice(i, 1); update(); toolbar.querySelector('button').focus(); announce(x.name + ' removed.'); } }, icon('x', 'sm')))))));
  }

  cfg.compareRows ||= (r, s, n, m) => [['Price', m(r.price)], ['You receive', m(r.rev)], ['Fees', m(r.fees)], ['Your costs', m(r.costs)], ['Profit', m(r.profit)], ['Margin', pct(r.margin)]];
  update();
}

// Shopify Payments, US presets (online and in person), used by several tools.
export const SHOPIFY_PLANS = {
  basic: { t: 'Basic', online: [2.9, 0.30], premium: [3.5, 0.30], person: [2.6, 0.10], manual: [3.5, 0.10], third: 2 },
  grow: { t: 'Grow', online: [2.7, 0.30], premium: [3.3, 0.30], person: [2.5, 0.10], manual: [3.5, 0.10], third: 1 },
  advanced: { t: 'Advanced', online: [2.5, 0.30], premium: [3.1, 0.30], person: [2.4, 0.10], manual: [3.5, 0.10], third: 0.6 },
  plus: { t: 'Plus', online: [2.25, 0.30], premium: [2.95, 0.30], person: [2.3, 0.10], manual: [3.4, 0.10], third: 0.2 },
};
export const planChoices = Object.entries(SHOPIFY_PLANS).map(([v, p]) => ({ v, t: p.t }));
export const SRC_SHOPIFY = [['Shopify pricing: card rates and third-party transaction fees', 'https://www.shopify.com/pricing']];
