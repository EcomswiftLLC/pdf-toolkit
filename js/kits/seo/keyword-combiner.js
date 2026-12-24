// Keyword Combiner: word lists side by side, a live count, then the result. The engine is keyword-combiner-core.js.
import { h, icon, root, bench, card, more, pane, textOut, settings, btn, link, seg, select, check, field, debounce, secretNote, announce, plural, uid, opener } from '../dev/shared-ui.js';
import { count, job, format, listItems, CAP, SCAN } from './keyword-combiner-core.js';
import { csvBtn, nf } from './xs-ui.js';

const P = {
  local: ['Services and cities', [['Service', 'roof repair\nroof replacement\ngutter cleaning'], ['Link', 'in', true], ['City', 'Austin\nRound Rock\nCedar Park\nGeorgetown']], {}],
  product: ['Product, color, size', [['Color', 'black\nolive green\nnavy'], ['Product', 'rain jacket\nwindbreaker'], ['Size', 'small\nmedium\nlarge']], {}],
  question: ['Questions', [['Question', 'how to clean\nhow to store\nhow long does\nwhat is'], ['Subject', 'cast iron pan\ncarbon steel wok']], {}],
  buy: ['Buying words', [['Before', 'buy\nbest\ncheap', true], ['Product', 'standing desk\nmonitor arm'], ['After', 'for home office\nwith drawers\nunder $300', true]], {}],
  ads: ['Google Ads, any order', [['Feature', 'waterproof\ninsulated'], ['Product', 'hiking boots\nwinter boots'], ['For', 'women\nmen']], { any: true, how: 'ads' }],
};
export function mount(container, { slug }) {
  const def = { any: false, sep: ' ', lower: true, noRepeat: true, sameWords: false, how: 'plain', broad: false, phrase: true, exact: true, negative: false, target: 'web', base: '' }, set = settings(slug, def);
  let lists = [], prefix = '', suffix = '', minW = '', maxW = '', maxC = '', without = '', made = { lines: [], rows: null }, run = 0;
  const wrap = h('div', { class: 'xs-sum' }), eq = h('div', { class: 'xs-eq', role: 'status' }), out = textOut({ title: 'Combinations', name: () => (set.how === 'slug' ? 'url-slugs.txt' : 'keywords.txt'), mime: 'text/plain;charset=utf-8', empty: 'The combinations appear here.' });
  out.el.querySelector('.dv-pa').append(csvBtn(() => (made.rows ? [['Keyword', 'Match type'], ...made.rows] : made.lines.length ? [[set.how === 'slug' ? 'Slug' : 'Keyword'], ...made.lines.map(l => [l])] : null), 'keywords.csv', 'CSV'));
  const chips = h('div', { class: 'xs-chips' }, h('span', {}, 'Start from'), Object.entries(P).map(([k, p]) => btn(p[0], () => preset(k))));
  function preset(k) { const [, l, o] = P[k]; lists = l.map(([name, text, optional]) => ({ name, text, optional: !!optional })); set.save({ any: !!o.any, how: o.how || 'plain' }); any.set(set.any ? 'any' : 'fixed'); how.set(set.how); draw(); options(); go(); }
  function draw() {
    wrap.replaceChildren(...lists.flatMap((l, i) => {
      const id = uid('xw'), n = h('span', { class: 'dv-help' }), ta = h('textarea', { id, spellcheck: 'false', rows: 7, placeholder: 'One per line' }), name = h('input', { class: 'field nm', value: l.name, 'aria-label': `Name of list ${i + 1}`, maxlength: 30 }), show = () => { n.textContent = plural(listItems(l.text).length, 'line'); }; ta.value = l.text; ta.setAttribute('aria-label', `${l.name}, list ${i + 1}, one per line`); show();
      ta.addEventListener('input', () => { l.text = ta.value; show(); soon(); }); name.addEventListener('input', () => { l.name = name.value; ta.setAttribute('aria-label', `${l.name || 'List'}, list ${i + 1}, one per line`); });
      const op = check({ label: 'Optional', value: l.optional, onInput: v => { l.optional = v; go(); } }), mv = (d, ic, t) => { const b = h('button', { class: 'iconbtn', type: 'button', 'aria-label': `Move ${l.name || 'list'} ${t}`, disabled: !lists[i + d], onclick: () => { lists.splice(i + d, 0, lists.splice(i, 1)[0]); draw(); go(); wrap.querySelectorAll('.nm')[i + d].focus(); announce(`${l.name} moved ${t}.`); } }, icon(ic, 'sm')); return b; };
      const el = h('div', { class: 'xs-wl', role: 'group', 'aria-label': `List ${i + 1}` }, name, ta, h('div', { class: 'hd', style: 'justify-content:flex-end' }, h('span', { style: 'display:flex' }, mv(-1, 'left', 'earlier'), mv(1, 'right', 'later'), lists.length > 2 ? h('button', { class: 'iconbtn', type: 'button', 'aria-label': `Remove ${l.name || 'list'}`, onclick: () => { lists.splice(i, 1); draw(); go(); announce('List removed.'); } }, icon('trash', 'sm')) : null)), h('div', { class: 'xs-op' }, op.el, n));
      return i ? [h('span', { class: 'xs-plus', 'aria-hidden': 'true' }, '+'), el] : [el];
    })); add.hidden = lists.length >= 5;
  }
  const add = btn('Add a list', () => { lists.push({ name: `List ${lists.length + 1}`, text: '', optional: false }); draw(); go(); const t = wrap.querySelectorAll('textarea'); t[t.length - 1].focus(); });
  const any = seg({ label: 'Word order', value: set.any ? 'any' : 'fixed', choices: [{ v: 'fixed', t: 'As shown' }, { v: 'any', t: 'Any order' }], onInput: v => { set.save({ any: v === 'any' }); go(); } });
  const how = seg({ label: 'Result', value: set.how, choices: [{ v: 'plain', t: 'Keywords' }, { v: 'ads', t: 'Google Ads' }, { v: 'slug', t: 'URL slugs' }], onInput: v => { set.save({ how: v }); options(); render(); } });
  const O = (Ctl, k, o, after = render) => Ctl({ ...o, value: set[k], onInput: v => { set.save({ [k]: v }); if (o.redraw) options(); after(); } });
  const box = h('div', { class: 'xs-side' }); let keep = [];
  function options() {
    const F = (label, get, on, type) => field({ label, value: get, type: type || 'text', min: type ? 1 : undefined, inputmode: type ? 'numeric' : undefined, onInput: debounce(v => { on(v); go(); }, 200) }).el;
    const ads = [h('div', {}, h('p', { class: 't' }, 'Match types'), O(check, 'broad', { label: 'Broad: keyword' }).el, O(check, 'phrase', { label: 'Phrase: "keyword"' }).el, O(check, 'exact', { label: 'Exact: [keyword]' }).el), O(check, 'negative', { label: 'As negative keywords', redraw: true }).el, set.negative ? O(select, 'target', { label: 'Where you will paste them', choices: [{ v: 'web', t: 'Google Ads website' }, { v: 'editor', t: 'Google Ads Editor, with a leading dash' }] }).el : null, set.negative ? h('p', { class: 'dv-help' }, 'Negative keywords do not cover close variants such as plurals. Add those forms to your lists if you need them.') : null];
    box.replaceChildren(...[...(set.how === 'ads' ? ads : set.how === 'slug' ? [field({ label: 'Put in front of each slug', value: set.base, placeholder: 'https://www.example.com/services/', onInput: debounce(v => { set.save({ base: v.trim() }); render(); }, 200) }).el, h('p', { class: 'dv-help' }, 'Slugs are in lower case, with hyphens and without accents.')] : [O(select, 'sep', { label: 'Between the words', choices: [{ v: ' ', t: 'Space' }, { v: '-', t: 'Hyphen' }, { v: '_', t: 'Underscore' }, { v: '+', t: 'Plus sign' }, { v: ', ', t: 'Comma' }, { v: '', t: 'Nothing' }] }, go).el]), O(check, 'lower', { label: 'Lower case' }, go).el, O(check, 'noRepeat', { label: 'Drop combinations that repeat a word' }, go).el, O(check, 'sameWords', { label: 'Same words in another order count as duplicates' }, go).el,
      extra(h('div', { class: 'dv-grid2 even' }, F('Text before', prefix, v => { prefix = v; }), F('Text after', suffix, v => { suffix = v; })), h('div', { class: 'dv-grid2 even' }, F('Fewest words', minW, v => { minW = v; }, 'number'), F('Most words', maxW, v => { maxW = v; }, 'number')), h('div', { class: 'dv-grid2 even' }, F('Most characters', maxC, v => { maxC = v; }, 'number'), F('Leave out if it contains', without, v => { without = v; })))].filter(Boolean));
  }
  let last = null;
  const det = h('details', { class: 'xs-det' }, h('summary', {}, icon('right', 'sm'), 'Add text and filter')), extra = (...k) => { det.replaceChildren(det.firstChild, h('div', { class: 'xs-detb' }, ...k)); return det; };
  function go() {
    const L = lists.map(l => ({ items: listItems(l.text), optional: l.optional })), full = L.filter(l => l.items.length), total = count(L, set.any), my = ++run; last = null;
    eq.replaceChildren(h('strong', {}, nf(total)), total === 1 ? 'combination possible' : 'combinations possible', full.length > 1 ? h('span', { class: 'dv-help', style: 'display:block' }, full.map(l => (l.optional ? `(${l.items.length} or none)` : l.items.length)).join(' \u00d7 ') + (set.any ? ', in any order' : '')) : '');
    if (!total) { made = { lines: [], rows: null }; out.set(''); out.status.set('info', 'Type at least one word in a list.'); return; }
    const j = job(L, { any: set.any, sep: set.how === 'plain' ? set.sep : ' ', prefix: prefix && !/\s$/.test(prefix) && (set.how !== 'plain' || set.sep === ' ') ? prefix + ' ' : prefix, suffix: suffix && !/^\s/.test(suffix) && (set.how !== 'plain' || set.sep === ' ') ? ' ' + suffix : suffix, lower: set.lower, noRepeat: set.noRepeat, sameWords: set.sameWords, minW: +minW || 0, maxW: +maxW || 0, maxC: +maxC || 0, without: without.replace(/,/g, '\n') });
    const step = () => { if (my !== run) return; const t = performance.now(); let end = false; while (!end && performance.now() - t < 24) end = j.step(2000); if (end) { last = { j, total }; render(); } else { out.status.set('info', `Working\u2026 ${nf(j.st.made)} of ${nf(Math.min(total, SCAN))}`); setTimeout(step); } }; step();
  }
  function render() {
    if (!last) { go(); return; } const { j, total } = last, st = j.st, types = ['broad', 'phrase', 'exact'].filter(t => set[t]); if (set.how === 'ads' && !types.length) { made = { lines: [], rows: null }; out.set(''); out.status.set('warn', 'Choose at least one match type.'); return; }
    made = format(j.out, { how: set.how, types, negative: set.negative, editor: set.target === 'editor', base: set.base }); out.set(made.lines.join('\n')); const s = [], dup = st.dup + st.order; if (dup) s.push(plural(dup, 'duplicate') + ' removed'); if (st.repeat) s.push(`${nf(st.repeat)} with a repeated word dropped`); if (st.filtered) s.push(`${nf(st.filtered)} filtered out`); if (made.cut) s.push(`${nf(made.cut)} over 80 characters or 10 words left out`); if (made.cleaned) s.push(`symbols Google Ads rejects removed from ${nf(made.cleaned)}`);
    out.status.set(st.capped ? 'warn' : 'ok', `${plural(made.lines.length, 'line')}.${st.capped ? ` Stopped at the limit of ${nf(CAP)} keywords, out of ${nf(total)} possible. Shorten a list to get the rest.` : ''}${s.length ? ' ' + s.join(', ').replace(/^./, c => c.toUpperCase()) + '.' : ''}`);
  }
  const soon = debounce(go, 200);
  root(container, chips, h('section', { class: 'dv-card', 'aria-label': 'Word lists' }, h('div', { class: 'dv-head' }, eq, h('div', { class: 'dv-acts' }, add, btn('Clear lists', () => { lists.forEach(l => { l.text = ''; }); draw(); go(); wrap.querySelector('textarea').focus(); }, null, 'dv-b dv-flat'))), wrap, h('p', { class: 'dv-help' }, 'An optional list is used once with each of its words and once without any.')), bench([any, how], pane({ title: 'Options', body: box }), out.el),
    more('Using the list', h('p', {}, 'A combination is an idea, not proof that anyone searches for it. Check the list in a keyword tool before you build pages or bids on it.'), h('p', {}, 'Do not publish one page for every line. Google\u2019s spam policies cover doorway pages, which are near copies made for similar searches. Make a page only where you have something different to say.')), secretNote('Your lists stay in this browser. Only the options are remembered.'));
  options(); preset('local'); return () => { run++; };
}
