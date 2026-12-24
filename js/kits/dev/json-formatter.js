// JSON Formatter: format, check, repair, browse. The engine is json-formatter-core.js.
import { h, icon, root, bench, card, textIn, textOut, engine, latest, settings, status, btn, copyBtn, seg, check, field, debounce, announce, plural, secretNote, fmtBytes, link } from './shared-ui.js';
import { jsonCore } from './json-formatter-core.js';

const SAMPLE = `{"order":{"id":10482,"reference":90071992547409931,"placed":"2026-03-14T09:26:53Z","paid":true,"customer":{"name":"Mara Lindqvist","email":"mara@example.com","notes":null},"items":[{"sku":"MUG-BLUE","title":"Stoneware mug, blue","qty":2,"price":14.50},{"sku":"TEA-EG-100","title":"Earl Grey, 100 g","qty":1,"price":9.00}],"tags":["gift","first-order"],"shipping":{"method":"standard","address":{"city":"Uppsala","postcode":"75320"}}}}`;
const BROKEN = `{
  // copied from a config file
  'name': 'Night build',
  retries: 3,
  "active": True,
  "paths": ["src", "test",],
  "owner": None
}`;

export function mountJson(container, { slug }) {
  const set = settings(slug, { indent: '2', sort: false, view: 'text' }), eng = engine([jsonCore]);
  let repair = false, result = null;
  const input = textIn({ title: 'JSON input', lines: true, placeholder: 'Paste JSON here, or drop a file', sample: SAMPLE, maxMb: 40, onChange: () => { repair = false; soon(); }, footLink: link('Try one with mistakes', () => input.set(BROKEN)) });
  const out = textOut({ title: 'Result', json: true, name: () => (input.name ? input.name.replace(/\.[^.]*$/, '') : 'data') + (set.indent === '0' ? '.min.json' : '.json'), mime: 'application/json', empty: 'The formatted JSON appears here.' });
  const go = latest(input.status), view = tree(eng), changes = h('div', { class: 'dv-stack' });
  const vseg = seg({ label: 'View', value: set.view, choices: [{ v: 'text', t: 'Text' }, { v: 'tree', t: 'Tree' }], onInput: v => { set.save({ view: v }); showView(); } });
  const showView = () => { const t = set.view === 'tree' && result && result.ok; out.pre.hidden = !!t; view.el.hidden = !t; if (t) view.open(result.root); };
  out.pre.after(view.el);
  const indent = seg({ label: 'Format', value: set.indent, choices: [{ v: '2', t: '2 spaces' }, { v: '4', t: '4 spaces' }, { v: 'tab', t: 'Tabs' }, { v: '0', t: 'Minify' }], onInput: v => { set.save({ indent: v }); run(); } });
  const sort = check({ label: 'Sort names A to Z', value: set.sort, onInput: v => { set.save({ sort: v }); run(); } });

  function run() {
    const text = input.get(); if (!text.trim()) { result = null; out.set(''); out.status.set(''); input.status.set('info', 'Paste JSON, open a file or load the sample.'); changes.replaceChildren(); showView(); return; }
    go(text.length, () => eng.run('process', [text, { indent: set.indent === 'tab' ? 'tab' : Number(set.indent), sort: set.sort, repair }], { size: text.length }), r => {
      result = r;
      if (!r.ok) {
        const e = r.error; out.set(''); out.status.set(''); showView();
        input.status.set('err', `Line ${e.line}, column ${e.col}: ${e.msg} ${e.hint}`);
        changes.replaceChildren(card('What needs fixing', h('p', { class: 'dv-ex', 'aria-label': `Line ${e.line} of the input` }, h('span', { class: 'dv-ln' }, String(e.line)), h('code', {}, e.before, h('mark', {}, e.at.trim() ? e.at : '\u00a0'), e.after)), h('p', {}, h('strong', {}, e.msg), ' ', e.hint),
          h('div', { class: 'dv-acts' }, r.fixable ? btn('Repair', () => { repair = true; run(); }, 'repair', 'btn btn-primary dv-b') : null, input.ta.closest('[hidden]') ? null : btn('Go to the mistake', () => input.select(e.pos, Math.min(text.length, e.pos + 1)), 'search')), r.fixable ? h('p', { class: 'dv-help' }, 'Repair fixes common mistakes and lists each change. Your input stays as it is until you replace it.') : null));
        return;
      }
      out.set(r.out); const s = r.stats; showView();
      input.status.set(repair && r.fixCount ? 'warn' : 'ok', repair && r.fixCount ? `Not valid as typed. The result has ${plural(r.fixCount, 'repair')}.` : `Valid JSON. ${fmtBytes(text.length)}, ${plural(text.split('\n').length, 'line')}.`);
      out.status.set('plain', `${fmtBytes(r.out.length)}${set.indent !== '0' ? `, or ${fmtBytes(r.min)} minified` : ''}`);
      const kids = [];
      if (repair && r.fixCount) { const list = r.fixes.slice(0, 200); kids.push(card(plural(r.fixCount, 'repair'), h('p', { class: 'dv-help' }, 'Check that each change is what you meant.'), h('ol', { class: 'dv-fixes', tabindex: '0', 'aria-label': 'Repairs' }, list.map(f => h('li', {}, h('span', {}, `Line ${f.line}`), f.msg))), r.fixCount > 200 ? h('p', { class: 'dv-help' }, `The first 200 of ${r.fixCount.toLocaleString('en-US')} are listed.`) : null, h('div', { class: 'dv-acts' }, btn('Use the repaired JSON as input', () => { repair = false; input.set(result.out, input.name); announce('Input replaced.'); }, 'check')))); }
      if (r.dupCount) kids.push(note('warn', `${plural(r.dupCount, 'name')} used twice in the same object`, 'Most programs keep only the last value. Both are kept here.', r.dup.map(d => d.path)));
      if (r.bigCount) kids.push(note('warn', `${plural(r.bigCount, 'number')} that JavaScript cannot hold exactly`, 'They are kept digit for digit here. Programs that read numbers as doubles will change them, so send long IDs as text.', r.big.map(b => `${b.path}  ${b.raw} becomes ${b.js}`)));
      kids.push(card('What is inside', h('dl', { class: 'dv-facts' }, [['Objects', s.objects], ['Lists', s.arrays], ['Names', s.keys], ['Text values', s.strings], ['Numbers', s.numbers], ['True or false', s.booleans], ['Null', s.nulls], ['Levels deep', s.depth]].map(([k, v]) => h('div', {}, h('dt', {}, k), h('dd', {}, v.toLocaleString('en-US')))))));
      changes.replaceChildren(...kids);
    });
  }
  const soon = debounce(run, 180);
  root(container, bench([indent, vseg, sort], input.el, out.el), changes, secretNote('Your JSON stays in this browser. Only your settings are remembered, never the data.'));
  input.set(SAMPLE, '', true); run();
  return () => eng.stop();
}
export function note(kind, title, text, list = []) {
  return h('section', { class: 'dv-note ' + kind, 'aria-label': title }, icon(kind === 'warn' || kind === 'err' ? 'alert' : 'info', 'sm'), h('div', {}, h('h3', {}, title), h('p', {}, text), list.length ? h('ul', { class: 'dv-mono-list' }, list.slice(0, 8).map(x => h('li', {}, x))) : null, list.length > 8 ? h('p', { class: 'dv-help' }, `and ${list.length - 8} more`) : null));
}

// ---- tree view: rows are loaded as they are opened ----
const CHUNK = 100;
function tree(eng) {
  const box = h('ul', { class: 'dv-tree', role: 'tree', 'aria-label': 'JSON tree' }), pathT = h('code', { class: 'dv-path' }, '$'), found = h('span', { class: 'dv-help', role: 'status' });
  let cur = null, hits = [], hit = -1, total = 0;
  const find = field({ label: 'Search names and values', type: 'search', onInput: debounce(() => search(), 250) });
  find.input.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); step(e.shiftKey ? -1 : 1); } });
  const val = { t: '' };
  const cpPath = copyBtn(() => pathT.textContent, 'Copy path'), cpVal = copyBtn(() => val.t, 'Copy value');
  const el = h('div', { class: 'dv-treebox', hidden: true }, h('div', { class: 'dv-find' }, find.el, h('div', { class: 'dv-acts' }, btn('Previous', () => step(-1)), btn('Next', () => step(1)), found)), h('div', { class: 'dv-sel' }, pathT, h('div', { class: 'dv-acts' }, cpPath, cpVal)), box);
  const rows = new WeakMap();
  function row(info, idx) {
    const kids = info.n !== undefined, li = h('li', { role: 'treeitem', tabindex: '-1', 'aria-expanded': kids && info.n ? 'false' : false, 'aria-selected': 'false' });
    const name = info.key == null ? null : h('span', { class: 'j-k' }, info.key), v = kids ? h('span', { class: 'dv-n' }, info.t === 'object' ? `{ ${plural(info.n, 'name')} }` : `[ ${plural(info.n, 'item')} ]`) : h('span', { class: { string: 'j-s', number: 'j-n' }[info.t] || 'j-l' }, info.text);
    const line = h('div', { class: 'dv-row' }, h('span', { class: 'dv-tw-i', 'aria-hidden': 'true' }, kids && info.n ? icon('right', 'sm') : null), name, name ? ': ' : null, v); li.append(line);
    rows.set(li, { info, idx, loaded: 0, ul: null }); line.addEventListener('click', () => { pick(li); if (kids && info.n) toggle(li); }); return li;
  }
  async function load(li, upto) {
    const r = rows.get(li); if (!r.ul) { r.ul = h('ul', { role: 'group' }); li.append(r.ul); }
    while (r.loaded < Math.min(r.info.n, upto)) { const list = await eng.ask('children', r.idx, r.loaded, CHUNK); if (!list.length) break; r.loaded += list.length; r.ul.querySelector(':scope>.dv-moreli')?.remove(); r.ul.append(...list.map(c => row(c, [...r.idx, c.i]))); }
    r.ul.querySelector(':scope>.dv-moreli')?.remove(); if (r.loaded < r.info.n) r.ul.append(h('li', { class: 'dv-moreli', role: 'none' }, link(`Show ${Math.min(CHUNK, r.info.n - r.loaded)} more of ${(r.info.n - r.loaded).toLocaleString('en-US')}`, () => load(li, r.loaded + CHUNK))));
  }
  async function toggle(li, on) { const r = rows.get(li); if (r.info.n === undefined || !r.info.n) return; const want = on === undefined ? li.getAttribute('aria-expanded') !== 'true' : on; if (want) await load(li, Math.max(CHUNK, r.loaded)); li.setAttribute('aria-expanded', String(want)); }
  async function pick(li, focus = true) {
    if (cur) { cur.setAttribute('aria-selected', 'false'); cur.tabIndex = -1; } cur = li; li.setAttribute('aria-selected', 'true'); li.tabIndex = 0; if (focus) li.focus({ preventScroll: false });
    const { idx } = rows.get(li); pathT.textContent = await eng.ask('pathOf', idx); val.t = await eng.ask('valueAt', idx, 2);
  }
  box.addEventListener('keydown', async e => {
    if (!cur || e.target.closest('button')) return; const all = [...box.querySelectorAll('[role=treeitem]')].filter(x => !x.parentElement.closest('[aria-expanded=false]')), i = all.indexOf(cur), k = e.key, open = cur.getAttribute('aria-expanded'); let to = null;
    if (k === 'ArrowDown') to = all[i + 1]; else if (k === 'ArrowUp') to = all[i - 1]; else if (k === 'Home') to = all[0]; else if (k === 'End') to = all[all.length - 1]; else if (k === 'ArrowRight') { if (open === 'false') toggle(cur, true); else if (open === 'true') to = all[i + 1]; else return; } else if (k === 'ArrowLeft') { if (open === 'true') toggle(cur, false); else to = cur.parentElement.closest('[role=treeitem]'); } else if (k === 'Enter' || k === ' ') toggle(cur); else return;
    e.preventDefault(); if (to) pick(to);
  });
  async function reveal(idx) { let li = box.firstElementChild; for (const n of idx) { await load(li, n + 1); li.setAttribute('aria-expanded', 'true'); li = [...rows.get(li).ul.children].find(x => rows.get(x) && rows.get(x).info.i === n); if (!li) return; } await pick(li, false); const b = li.firstChild.getBoundingClientRect(), o = box.getBoundingClientRect(); box.scrollTop += b.top - o.top - o.height / 2; }
  async function search() { const q = find.get().trim(); hits = []; hit = -1; if (!q) { found.textContent = ''; return; } const r = await eng.ask('search', q, 1000); if (q !== find.get().trim()) return; hits = r.out; total = r.total; if (!total) { found.textContent = 'No match'; return; } step(1); }
  async function step(d) { if (!hits.length) return; hit = (hit + d + hits.length) % hits.length; found.textContent = `${hit + 1} of ${total.toLocaleString('en-US')}${total > hits.length ? ' (first 1,000 can be opened)' : ''}`; await reveal(hits[hit]); }
  let shown = null;
  return { el, async open(info) { if (shown === info) return; shown = info; hits = []; hit = -1; found.textContent = ''; const li = row(info, []); box.replaceChildren(li); cur = null; await pick(li, false); await toggle(li, true); if (info.n && info.n < 30) for (const c of [...rows.get(li).ul.children].slice(0, 6)) if (rows.get(c) && rows.get(c).info.n) await toggle(c, true); if (find.get().trim()) search(); } };
}
