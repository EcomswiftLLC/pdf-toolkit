// Negative keyword finder for Amazon Sponsored Products and Google Ads search term reports. Runs in the browser.
import { h, icon, announce, panel, field, textarea, select, seg, check, debounce, store, fileDrop, exporter, userError, money, CURRENCIES, tiles } from './lib.js';
import { FIELDS, guessMap, guessPlatform, readReport, parseReport, records, analyse } from './negative-keyword-finder-core.js';
import { buildZip } from './negative-keyword-finder-export.js';
import { idbGet, idbSet, idbDel } from './profit-report-generator-idb.js';

const count = (v, one, many) => `${v.toLocaleString('en-US')} ${v === 1 ? one : many}`;
const BLANK = () => ({ platform: 'auto', level: 'adgroup', currency: 'USD', paper: 'letter', minClicks: '10', maxSpend: '15', maxAcos: '', blockHigh: false, minOrders: '2', targetAcos: '30', negMatch: 'exact', addMatch: 'exact', protect: '', brand: '', skipBrand: true, manual: '', useGrams: false });
const n = v => { const x = Number(String(v).replace(',', '.').trim()); return Number.isFinite(x) && x > 0 ? x : 0; };

function sampleCSV() {
  const head = ['Campaign Name', 'Ad Group Name', 'Targeting', 'Match Type', 'Customer Search Term', 'Impressions', 'Clicks', 'Spend', '7 Day Total Sales', '7 Day Total Orders (#)'];
  const A = ['Bottles - Auto', 'Steel bottle', 'close-match', '-'], B = ['Bottles - Broad', 'Insulated', 'water bottle', 'BROAD'];
  const data = [
    [A, 'insulated water bottle 32 oz', 4120, 96, 71.4, 389.83, 17], [A, 'plastic water bottle', 2210, 23, 18.9, 0, 0], [B, 'cheap plastic water bottle', 980, 14, 11.2, 0, 0],
    [B, 'water bottle for kids', 1760, 19, 16.35, 0, 0], [A, 'kids water bottle with straw', 1340, 12, 10.6, 0, 0], [B, 'stainless steel water bottle', 3890, 71, 58.1, 224.9, 10],
    [A, 'glass water bottle', 1105, 11, 9.45, 0, 0], [B, 'water bottle replacement lid', 640, 21, 17.8, 0, 0], [A, 'hydro flask 32 oz', 890, 17, 22.4, 22.99, 1],
    [B, 'metal water bottle', 2050, 34, 27.2, 91.96, 4], [A, 'collapsible water bottle', 760, 8, 7.1, 0, 0], [B, 'water bottle sticker pack', 530, 13, 6.2, 0, 0],
    [A, 'b07xq1smpl', 410, 15, 12.3, 0, 0], [B, 'gym water bottle', 1420, 26, 21.7, 68.97, 3], [A, 'northpeak bottle', 320, 18, 9.8, 0, 0],
    [B, 'free water bottle', 450, 9, 16.1, 0, 0], [A, 'insulated bottle black', 610, 7, 4.9, 22.99, 1], [B, 'plastic sports bottle bulk', 390, 11, 8.75, 0, 0],
  ];
  return [head, ...data.map(([c, term, ...m]) => [...c, term, ...m])].map(r => r.join(',')).join('\n');
}

export function mountKeywords(container, { slug, gate }) {
  const s = store.load(slug, BLANK());
  const key = slug + ':report';
  let file = null, data = null, map = null, res = null, recs = [];

  const opts = () => ({
    ...s, platform: s.platform === 'auto' ? (data ? guessPlatform(data.headers) : 'amazon') : s.platform,
    minClicks: n(s.minClicks), maxSpend: n(s.maxSpend), maxAcos: n(s.maxAcos), minOrders: n(s.minOrders), targetAcos: n(s.targetAcos), fileName: file?.name || 'report',
  });

  const msg = h('p', { class: 'err-t', role: 'alert' });
  const fileLine = h('p', { class: 'pre-file', role: 'status' });
  const mapBox = h('div', { class: 'bz-2' }), mapHint = h('p', { class: 'pre-note' });
  const mapping = h('details', { class: 'pre-map' }, h('summary', {}, 'Column matching'), mapHint, mapBox);
  const out = h('div', { class: 'pre-out', tabindex: '-1', role: 'region', 'aria-label': 'Results' });
  const say = h('p', { class: 'sr', role: 'status' });

  // ---- results ----
  const run = () => {
    store.save(slug, s);
    res = null;
    if (!data) { out.replaceChildren(h('div', { class: 'card panel pre-wide pre-blank' }, h('h2', {}, 'Your lists appear here'), h('p', { class: 'pre-note' }, 'Upload a search term report, or load the sample data to see how it works.'))); return; }
    const miss = FIELDS.filter(f => f.req && map[f.k] < 0).map(f => f.label);
    if (map.orders < 0 && map.sales < 0) miss.push('Orders or Sales');
    if (miss.length) {
      mapping.open = true;
      out.replaceChildren(h('div', { class: 'card panel pre-wide' }, h('div', { class: 'alert warn' }, icon('alert'), h('div', {}, `Choose the column for ${miss.join(', ')} under Column matching.`))));
      return;
    }
    const o = opts();
    recs = records(data, map);
    if (!recs.length) { out.replaceChildren(h('div', { class: 'card panel pre-wide' }, h('div', { class: 'alert warn' }, icon('alert'), h('div', {}, 'No search terms were found in the chosen column. Check Column matching.')))); return; }
    res = analyse(recs, o);
    render(o);
  };
  const later = debounce(run, 250);

  const render = o => {
    const m = money(s.currency), T = res.total;
    const watching = Math.max(0, T.spend - res.converting - res.wasted);
    const share = v => (T.spend > 0 ? v / T.spend * 100 : 0);
    const parts = [['waste', 'On the block list, no sales', res.wasted], ['watch', 'No sales yet, not blocked', watching], ['sell', 'On terms that sold', res.converting]];
    const bar = h('div', { class: 'pre-split' },
      h('div', { class: 'pre-splitbar', 'aria-hidden': 'true' }, parts.map(([c, , v]) => h('i', { class: c, style: `flex-grow:${share(v)}` }))),
      h('ul', {}, parts.map(([c, label, v]) => h('li', { class: c }, h('span', {}, label), h('strong', {}, `${m(v)} (${share(v).toFixed(0)}%)`)))));
    const table = (title, hint, list, cols, empty) => h('section', { class: 'card panel pre-wide', 'aria-label': title },
      h('div', { class: 'pre-th' }, h('h2', {}, title), h('span', {}, list.length ? (list.length > 5 ? `first 5 of ${list.length.toLocaleString('en-US')}` : `${list.length} in total`) : '')),
      hint ? h('p', { class: 'pre-note' }, hint) : null,
      list.length ? h('div', { class: 'tbl-wrap', tabindex: '0', role: 'region', 'aria-label': title + ' preview' }, h('table', { class: 'dt' },
        h('thead', {}, h('tr', {}, cols.map(c => h('th', { scope: 'col' }, c[0])))),
        h('tbody', {}, list.slice(0, 5).map(t => h('tr', {}, cols.map(c => h('td', {}, c[1](t)))))))) : h('p', { class: 'pre-note' }, empty));
    const where = t => h('div', { class: 'pre-term' }, h('b', {}, t.term ?? t.text), h('span', {}, [t.campaign, t.adgroup].filter(Boolean).join(', ')));
    const M = t => m(t.spend);
    const isG = o.platform === 'google';
    const waste = res.grams.flat().filter(g => g.waste && g.terms > 1).sort((a, b) => b.spend - a.spend);
    const notes = [];
    if (res.notes.downgraded) notes.push(`${count(res.notes.downgraded, 'negative is', 'negatives are')} set to exact so they cannot block a term that sells, or because of word limits.`);
    if (res.notes.covered) notes.push(`${count(res.notes.covered, 'term is', 'terms are')} already covered by a phrase negative.`);
    if (res.notes.tooLong) notes.push(`${count(res.notes.tooLong, 'term is', 'terms are')} too long for a keyword, so listed only in the full analysis.`);
    if (res.shielded.length) notes.push(`${count(res.shielded.length, 'term', 'terms')} with a protected or brand word met a block rule and ${res.shielded.length === 1 ? 'is' : 'are'} kept.`);
    if (map.sales < 0) notes.push('This report has no sales value column, so the ACoS rules cannot apply.');
    const gramToggle = check({ label: 'Add repeated waste words to the negative phrase list', value: s.useGrams, onInput: v => { s.useGrams = v; run(); out.querySelector('.pre-gramck input')?.focus(); } });
    gramToggle.el.classList.add('pre-gramck');

    const exp = exporter(gate, {
      label: 'Export lists and report (zip)',
      sig: () => JSON.stringify([s, map, file?.name, data.rows.length, JSON.stringify(data.rows).length]),
      build: async () => {
        const now = opts(), r = analyse(records(data, map), now);
        if (!r.neg.length && !r.add.length && !r.asinBlock.length && !r.asinAdd.length && !r.high.length) throw userError('No term meets your rules yet, so there is nothing to export. Lower a limit and try again.');
        return { files: [await buildZip(r, now)] };
      },
    });

    say.textContent = `${res.neg.length} negative keywords and ${res.add.length} keywords to add from ${res.terms.length} search terms.`;
    out.replaceChildren(...[
      h('section', { class: 'card panel pre-wide', 'aria-label': 'Totals' },
        h('p', { class: 'pre-l' }, 'Spend on terms to block that never sold'), h('p', { class: 'pre-v' }, m(res.wasted)), bar,
        tiles([
          { label: 'Negative keywords', value: res.neg.length }, { label: 'Keywords to add', value: res.add.length },
          ...(res.asinBlock.length || res.asinAdd.length ? [{ label: 'ASINs to block or add', value: `${res.asinBlock.length} / ${res.asinAdd.length}` }] : []),
          { label: 'Search terms', value: res.terms.length.toLocaleString('en-US'), hint: `${T.clicks.toLocaleString('en-US')} clicks` }, { label: 'ACoS', value: T.acos == null ? 'n/a' : T.acos.toFixed(1) + '%', hint: `${m(T.spend)} spend, ${m(T.sales)} sales` },
        ]),
        notes.length ? h('div', { class: 'alert info' }, icon('info'), h('div', {}, notes.map(x => h('p', {}, x)))) : null,
        exp, h('p', { class: 'pre-note' }, `${isG ? 'Google Ads Editor' : 'Amazon'} CSV files, every term with its decision, word analysis and a PDF summary.`)),
      table('Negative keywords', null, res.neg, [['Keyword', where], ['Match', t => t.match], ['Clicks', t => t.clicks], ['Spend', M]], 'No term meets your block rules.'),
      table('Keywords to add', null, res.add, [['Search term', where], ['Orders', t => +t.orders.toFixed(2)], ['ACoS', t => (t.acos == null ? 'n/a' : t.acos.toFixed(0) + '%')], ['Sales', t => m(t.sales)]], 'No term meets your add rule.'),
      res.asinBlock.length ? table('Product ASINs to block', 'ASINs are blocked as negative product targets, not as keywords.', res.asinBlock, [['ASIN', t => where({ ...t, term: t.term.toUpperCase() })], ['Clicks', t => t.clicks], ['Spend', M]], '') : null,
      o.maxAcos > 0 && !s.blockHigh ? table('High ACoS, review the bid', 'These sold, so they are not blocked.', res.high, [['Search term', where], ['ACoS', t => t.acos.toFixed(0) + '%'], ['Spend', M], ['Sales', t => m(t.sales)]], 'No selling term is above your ACoS limit.') : null,
      h('section', { class: 'card panel pre-wide', 'aria-label': 'Word analysis' },
        h('div', { class: 'pre-th' }, h('h2', {}, 'Words that waste spend'), h('span', {}, waste.length > 5 ? `first 5 of ${waste.length.toLocaleString('en-US')}` : '')),
        h('p', { class: 'pre-note' }, 'Words and phrases of up to 3 words found in two or more terms, none of which sold.'),
        waste.length ? h('div', { class: 'tbl-wrap', tabindex: '0', role: 'region', 'aria-label': 'Word analysis preview' }, h('table', { class: 'dt' },
          h('thead', {}, h('tr', {}, ['Words', 'Terms', 'Clicks', 'Spend'].map(x => h('th', { scope: 'col' }, x)))),
          h('tbody', {}, waste.slice(0, 5).map(g => h('tr', {}, h('td', {}, g.gram), h('td', {}, g.terms), h('td', {}, g.clicks), h('td', {}, m(g.spend))))))) : h('p', { class: 'pre-note' }, 'No repeated word spends without selling.'),
        gramToggle.el)].filter(Boolean));
  };

  // ---- file and mapping ----
  const renderMap = () => {
    mapBox.replaceChildren(...FIELDS.map(f => {
      const c = select({ label: f.label + (f.req ? ' (required)' : ''), value: String(map[f.k]), choices: [{ v: '-1', t: 'Not in this file' }, ...data.headers.map((x, i) => ({ v: String(i), t: x || `Column ${i + 1}` }))] });
      c.input.addEventListener('change', () => { map[f.k] = Number(c.get()); save(); run(); });
      return c.el;
    }));
    const found = FIELDS.filter(f => map[f.k] >= 0).length;
    mapHint.textContent = `${found} columns matched automatically or by you. Change any that look wrong.`;
  };
  const save = () => { if (file) idbSet(key, { name: file.name, text: file.text, map }); };
  const use = (name, text, saved) => {
    const d = parseReport(text);
    data = d; file = { name, text };
    map = saved && Object.values(saved).every(i => i < d.headers.length) ? saved : guessMap(d.headers);
    mapping.hidden = false; mapping.open = false; renderMap(); remove.hidden = false; jump.hidden = false; drop.classList.add('pre-loaded');
    fileLine.textContent = `${name}: ${d.rows.length.toLocaleString('en-US')} rows, read as ${opts().platform === 'google' ? 'a Google Ads' : 'an Amazon'} report.`;
    run();
  };
  const onFiles = async ([f]) => {
    msg.textContent = ''; fileLine.textContent = 'Reading your file…';
    try { use(f.name, await readReport(f)); save(); }
    catch (e) { fileLine.textContent = data ? `Still showing ${file.name}.` : ''; msg.textContent = e.user ? e.message : 'That file could not be read. Save the report as CSV and upload it again.'; }
  };
  const drop = fileDrop({ title: 'Drop your search term report', hint: 'CSV from Amazon Sponsored Products or Google Ads. Save Excel reports as CSV first. The file stays on your device.', accept: '.csv,.tsv,.txt,text/csv', onFiles, button: 'Choose CSV' });
  const remove = h('button', { class: 'btn btn-text', type: 'button', onclick: () => { data = file = map = null; idbDel(key); mapping.hidden = true; remove.hidden = true; jump.hidden = true; drop.classList.remove('pre-loaded'); fileLine.textContent = ''; msg.textContent = ''; run(); announce('Report removed.'); } }, 'Remove report');
  const sample = h('button', { class: 'btn btn-quiet', type: 'button', onclick: () => { msg.textContent = ''; if (!s.brand) { s.brand = 'northpeak'; brand.set(s.brand); } use('sample-search-terms.csv', sampleCSV()); save(); } }, 'Load sample data');
  const jump = h('button', { class: 'btn btn-quiet pre-jump', type: 'button', onclick: () => { out.scrollIntoView({ block: 'start' }); out.focus({ preventScroll: true }); } }, 'See results');
  mapping.hidden = true; remove.hidden = true; jump.hidden = true;

  // ---- rules ----
  const bind = (ctl, k) => { const i = ctl.input; const on = () => { s[k] = ctl.get(); later(); }; i.addEventListener('input', on); i.addEventListener('change', on); return ctl.el; };
  const N = (k, label) => bind(field({ label, value: s[k], inputmode: 'decimal', placeholder: 'Off' }), k);
  const brand = textarea({ label: 'Brand terms (never blocked)', value: s.brand, rows: 2, placeholder: 'your brand, product line' });
  const platform = seg({ label: 'Report from', value: s.platform, choices: [{ v: 'auto', t: 'Detect' }, { v: 'amazon', t: 'Amazon' }, { v: 'google', t: 'Google Ads' }], onInput: v => { s.platform = v; syncMatch(); run(); } });
  const level = seg({ label: 'Add negatives to', value: s.level, choices: [{ v: 'adgroup', t: 'Ad groups' }, { v: 'campaign', t: 'Campaigns' }], onInput: v => { s.level = v; run(); } });
  const neg = select({ label: 'Negative match type', value: s.negMatch, choices: [{ v: 'exact', t: 'Negative exact' }, { v: 'phrase', t: 'Negative phrase' }, { v: 'broad', t: 'Negative broad (Google)' }] });
  const syncMatch = () => {
    const amazon = s.platform === 'amazon' || (s.platform === 'auto' && (!data || guessPlatform(data.headers) === 'amazon'));
    neg.input.options[2].disabled = amazon;
    if (amazon && s.negMatch === 'broad') { s.negMatch = 'exact'; neg.set('exact'); }
  };
  const highCk = check({ label: 'Put high ACoS terms on the block list', value: s.blockHigh, onInput: v => { s.blockHigh = v; run(); } });
  const brandCk = check({ label: 'Leave brand terms out of keywords to add', value: s.skipBrand, onInput: v => { s.skipBrand = v; run(); } });

  container.replaceChildren(h('div', { class: 'pre pre-kw' },
    h('div', { class: 'pre-start' }, sample, remove, jump),
    drop, msg, fileLine, mapping,
    h('div', { class: 'pre-cols' },
      h('div', { class: 'bz-form' },
        panel('Block when there is no sale', h('div', { class: 'bz-2' }, N('minClicks', 'Clicks at least'), N('maxSpend', 'Or spend at least')), h('p', { class: 'pre-note' }, 'Leave a box empty to switch that rule off.'), N('maxAcos', 'ACoS limit % for terms with sales'), highCk.el),
        panel('Add as keyword when it sells', h('div', { class: 'bz-2' }, N('minOrders', 'Orders at least'), N('targetAcos', 'ACoS % at most')), bind(select({ label: 'New keyword match type', value: s.addMatch, choices: [{ v: 'exact', t: 'Exact' }, { v: 'phrase', t: 'Phrase' }, { v: 'broad', t: 'Broad' }] }), 'addMatch')),
        panel('Words to protect or block', bind(textarea({ label: 'Protected words (never blocked)', value: s.protect, rows: 2, placeholder: 'stainless, insulated' }), 'protect'), bind(brand, 'brand'), brandCk.el,
          bind(textarea({ label: 'Words you always want blocked (negative phrase)', value: s.manual, rows: 2, placeholder: 'used, repair' }), 'manual')),
        panel('Report and files', platform.el, level.el, bind(neg, 'negMatch'), h('div', { class: 'bz-2' }, bind(select({ label: 'Currency', value: s.currency, choices: CURRENCIES.map(c => ({ v: c, t: c })) }), 'currency'), bind(select({ label: 'PDF paper', value: s.paper, choices: [{ v: 'letter', t: 'US Letter' }, { v: 'a4', t: 'A4' }] }), 'paper')))),
      out),
    say));
  neg.input.addEventListener('focus', syncMatch);
  run();
  idbGet(key).then(v => { if (v && !data) { try { use(v.name, v.text, v.map); syncMatch(); } catch (e) { idbDel(key); } } });
}
