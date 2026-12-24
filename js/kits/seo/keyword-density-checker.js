// Keyword Density Checker. Counting happens in keyword-density-checker-core.js; page code is read by xs-html.js.
import { h, icon, root, bench, pane, card, more, textIn, engine, latest, settings, btn, link, select, check, field, debounce, secretNote, uid } from '../dev/shared-ui.js';
import { textCore, LANGS } from './xs-text.js';
import { densityCore } from './keyword-density-checker-core.js';
import { isHtml, zonesOf } from './xs-html.js';
import { tabs, grid, marker, csvBtn, facts, nf, round } from './xs-ui.js';

const SAMPLE = `<!doctype html>
<html lang="en">
<head>
<title>How to Choose Trail Running Shoes | Fern and Ridge</title>
<meta name="description" content="Pick trail running shoes that fit your feet and your terrain. Grip, cushioning, drop and sizing in plain words.">
<link rel="canonical" href="https://www.example.com/guides/choose-trail-running-shoes">
</head>
<body>
<h1>How to choose trail running shoes</h1>
<p>Trail running shoes have one job that road shoes do not: they must hold on to loose ground. Before you compare brands, think about where you run most often.</p>
<h2>Start with the ground</h2>
<p>Soft mud needs deep lugs with wide gaps, so the mud falls out between steps. Hard, dry trails wear deep lugs down quickly, and a lower pattern feels steadier. If half of your route is asphalt, look for a trail shoe with a flat, closely spaced sole.</p>
<h2>Check the fit late in the day</h2>
<p>Feet swell during a long run. Try trail running shoes in the afternoon, wear the socks you run in, and leave a thumb's width in front of the longest toe. Running downhill pushes your foot forward, and a short shoe will cost you a toenail.</p>
<img src="lugs.jpg" alt="Deep lugs on the sole of a trail running shoe">
<h2>Cushioning and drop</h2>
<p>More cushioning is kinder on long descents. Less cushioning lets you feel the ground. The drop is the height difference between heel and toe. If you change to a much lower drop, take a few weeks, because your calves will do more work.</p>
<h3>When to replace them</h3>
<p>Look at the lugs, not at the calendar. When the lugs are rounded and you slip on ground that used to feel safe, the shoes are finished. <a href="/collections/trail">See our trail running shoes</a> or read <a href="/guides/wash-shoes">how to wash running shoes</a>.</p>
</body>
</html>`;
const OTHER = `Waterproof trail running shoes keep your feet dry in wet grass, but they also hold water once it gets in over the collar. A breathable upper dries faster. Many runners own one waterproof pair for winter and one breathable pair for summer.

A rock plate protects your foot from sharp stones. You need a rock plate on rocky mountain trails and can do without one on forest paths. Check the heel lock too: a loose heel causes blisters.`;
const ZN = { title: 'Title', desc: 'Description', h1: 'H1', h: 'H2 to H6', link: 'Link text', alt: 'Alt text', url: 'Address' };

export function mount(container, { slug }) {
  const set = settings(slug, { group: 'plural', lang: 'auto', stop: true, min: '2', minLen: '2', formula: 'times' }), eng = engine([densityCore, textCore]);
  let last = null, src = { text: '', ranges: [], zones: {} }, n = 2, custom = '', target = 'trail running shoes\ntrail running shoe\nwaterproof trail shoes';
  const input = textIn({ title: 'Your text or page code', wrap: true, placeholder: 'Paste text or HTML, or drop a .txt, .md or .html file', sample: SAMPLE, maxMb: 10, onChange: () => soon() });
  input.el.classList.add('xs-in'); const go = latest(input.status);
  const opt = (Ctl, k, o) => Ctl({ ...o, value: set[k], onInput: v => { set.save({ [k]: v }); run(); } });
  const bar = [opt(select, 'group', { label: 'Count together', choices: [{ v: 'none', t: 'Nothing, as written' }, { v: 'plural', t: 'Singular and plural' }, { v: 'forms', t: 'All word forms' }] }), opt(select, 'lang', { label: 'Language', choices: [{ v: 'auto', t: 'Detect' }, ...Object.entries(LANGS).map(([v, t]) => ({ v, t }))] }), opt(select, 'min', { label: 'Shown from', choices: [1, 2, 3, 5, 10].map(v => ({ v: String(v), t: v === 1 ? 'Once' : v + ' times' })) }), opt(select, 'minLen', { label: 'Shortest word', choices: [1, 2, 3, 4, 5].map(v => ({ v: String(v), t: v === 1 ? '1 letter' : v + ' letters' })) }), opt(check, 'stop', { label: 'Hide stop words' })];
  const area = (label, value, on, help) => { const id = uid('xs'), t = h('textarea', { id, class: 'field area xs-area', rows: 4, spellcheck: 'false' }); t.value = value; t.addEventListener('input', debounce(() => on(t.value), 250)); return h('div', { class: 'lt-field' }, h('label', { class: 't', for: id }, label), t, help ? h('p', { class: 'dv-help' }, help) : null); };
  const checked = h('ul', { class: 'xs-targets', 'aria-label': 'Keyword check' }), sum = h('div');
  const side = pane({ title: 'Keywords you want to cover', body: h('div', { class: 'xs-side' }, area('One per line', target, v => { target = v; run(); }), checked), foot: sum });
  const body = h('div', { class: 'xs-panel' }), tb = tabs({ label: 'Phrase length', value: n, panel: body, items: [1, 2, 3, 4].map(v => ({ v, t: v === 1 ? '1 word' : v + ' words' })), onPick: v => { n = v; fill(); } });
  const dens = r => (set.formula === 'words' ? r.d * r.n : r.d), where = r => Object.keys(ZN).filter(z => r.z[z]).map(z => ZN[z] + (r.z[z] > 1 ? ` \u00d7${r.z[z]}` : ''));
  const strip = r => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 120 22'); s.setAttribute('class', 'xs-strip'); s.setAttribute('role', 'img'); const parts = ['start', 'middle', 'end'].filter((x, i) => r.bins.some(b => Math.min(2, Math.floor(b / 40 * 3)) === i)); s.setAttribute('aria-label', 'Found in the ' + parts.join(', ')); const l = document.createElementNS(s.namespaceURI, 'line'); for (const [k, v] of [['x1', 0], ['x2', 120], ['y1', 18.5], ['y2', 18.5]]) l.setAttribute(k, v); s.append(l); for (const b of r.bins) { const q = document.createElementNS(s.namespaceURI, 'rect'); for (const [k, v] of [['x', b * 3], ['y', 4], ['width', 2], ['height', 14]]) q.setAttribute(k, v); s.append(q); } return s; };
  const g = grid({ label: 'Phrases', sort: ['c', -1], page: 25, empty: 'No phrase fits these settings. Lower "Shown from", or turn off "Hide stop words".', cols: [
    { k: 'p', t: 'Phrase', head: true, cell: r => h('span', {}, link(r.p, () => mark(r)), r.forms ? h('small', {}, 'also ' + r.forms.slice(1, 4).map(f => f[0]).join(', ')) : null) },
    { k: 'c', t: 'Count', num: true }, { k: 'd', t: 'Density %', num: true, d: 2, val: dens, cell: r => nf(dens(r), 2) + '%' },
    { k: 'z', t: 'Also found in', cls: 'm', val: r => where(r).length, cell: r => h('span', { class: 'xs-where' }, where(r).join(', ') || '\u2013'), csv: r => where(r).join(', ') },
    { k: 'b', t: 'Spread through the text', nosort: true, nocsv: true, cell: strip },
    { k: 'rep', t: 'Repetition', val: r => (r.rep ? 1 : 0), cell: r => (r.rep ? h('span', { class: 'xs-flag' }, icon('alert', 'sm'), r.rep === 'often' ? 'Very frequent' : 'Close together') : ''), csv: r => (r.rep === 'often' ? 'very frequent' : r.rep ? 'close together' : '') }] });
  const find = field({ label: 'Search phrases', type: 'search', onInput: debounce(() => fill(), 150) }), only = check({ label: 'Only possible over-repetition', onInput: () => fill() }), mk = marker(); mk.el.hidden = true;
  const formula = select({ label: 'Density formula', value: set.formula, choices: [{ v: 'times', t: 'Uses \u00f7 all words' }, { v: 'words', t: 'Uses \u00d7 words in the phrase \u00f7 all words' }], onInput: v => { set.save({ formula: v }); fill(); } });
  const phrases = h('section', { class: 'dv-card', 'aria-label': 'Phrases' }, h('div', { class: 'dv-head' }, h('h2', {}, 'Phrases'), h('div', { class: 'dv-acts' }, csvBtn(() => last && [['Words', ...g.csv()[0]], ...[1, 2, 3, 4].flatMap(k => (last.rows[k] || []).map(r => [k, r.p, r.c, round(dens(r), 3), where(r).join(', '), r.rep === 'often' ? 'very frequent' : r.rep ? 'close together' : '']))], 'keyword-density.csv', 'Download all as CSV'))), tb.el, h('div', { class: 'xs-tools' }, find.el, formula.el, only.el), body);
  body.append(g.el);
  const gapG = grid({ label: 'Comparison', page: 25, sort: ['x', -1], empty: 'No phrase was used often enough in either text.', cols: [{ k: 'p', t: 'Phrase', head: true }, { k: 's', t: 'Used in', cell: r => ({ both: 'Both texts', yours: 'Only yours', other: 'Only the other' }[r.s]), csv: r => ({ both: 'both', yours: 'only yours', other: 'only the other' }[r.s]) }, { k: 'a', t: 'Yours', num: true }, { k: 'b', t: 'Other', num: true }, { k: 'ra', t: 'Yours per 1,000 words', num: true, d: 1 }, { k: 'rb', t: 'Other per 1,000 words', num: true, d: 1 }, { k: 'x', t: 'Difference', num: true, d: 1, val: r => r.rb - r.ra, cell: r => { const v = r.rb - r.ra; return (v > 0 ? '+' : v < 0 ? '\u2212' : '') + nf(Math.abs(v), 1); } }] });
  let gapRows = []; const gview = select({ label: 'Show', value: 'other', choices: [{ v: 'other', t: 'Only in the other text' }, { v: 'yours', t: 'Only in yours' }, { v: 'both', t: 'In both' }, { v: '', t: 'Everything' }], onInput: () => fillGap() }), fillGap = () => gapG.set(gapRows.filter(r => !gview.get() || r.s === gview.get()));
  const other = textIn({ title: 'Text to compare with', wrap: true, rows: 6, sample: OTHER, placeholder: 'Paste a second text or page, such as an older version or a page that covers the same topic', maxMb: 10, onChange: () => soon() }); other.el.classList.add('dv-short');
  const gapBox = h('div', { class: 'xs-panel', hidden: true }, h('div', { class: 'xs-tools' }, gview.el, h('div', { class: 'end' }, csvBtn(() => gapG.csv(), 'phrase-comparison.csv'))), gapG.el);
  const cmp = more('Compare with a second text', h('p', { class: 'dv-help' }, 'See which phrases the other text uses and yours does not. A missing phrase is a prompt to think about the topic, not a word you must add.'), h('div', { class: 'dv-bench short' }, h('div', { class: 'dv-panes', style: 'grid-template-columns:minmax(0,1fr)' }, other.el)), gapBox);
  const about = more('How the numbers are worked out', h('p', { class: 'dv-help' }, 'Density = times a phrase is used \u00f7 all words in the text \u00d7 100. Some tools multiply by the number of words in the phrase, so both formulas are offered. Headings, links and body text are counted. The title, description, alt text and address are listed but not added to the total. A phrase never crosses a comma, a full stop or a line break.'), h('p', { class: 'dv-help' }, 'Google publishes no ideal density. Its spam policies do name keyword stuffing, so use the numbers to spot repetition that would bother a reader. The mark "Very frequent" is our own judgment: a single word above 5% of the text, or a phrase used at least 6 times and more than once every 40 words. "Close together" means 4 uses within 60 words.'), area('Your own words to hide, separated by spaces or lines', '', v => { custom = v; run(); }));

  function mark(r) { eng.ask('find', r.n, r.id).then(p => { mk.el.hidden = false; mk.show(src.text, p, `\u201c${r.p}\u201d in the text`); mk.el.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); }); }
  function fill() { if (!last) { g.set([]); return; } const q = find.get().trim().toLowerCase(); g.set((last.rows[n] || []).filter(r => (!q || r.p.includes(q) || (r.forms || []).some(f => f[0].includes(q))) && (!only.get() || r.rep))); }
  const ST = { exact: ['ok', 'check', 'Used as written'], form: ['ok', 'check', 'Used in another form'], partial: ['warn', 'info', 'Words used apart'], some: ['warn', 'alert', 'Partly covered'], missing: ['err', 'x', 'Not found'] };
  function targets(list) { checked.replaceChildren(...list.map(t => { const s = ST[t.state], w = t.where.map(z => ZN[z]); return h('li', {}, h('div', {}, h('strong', {}, t.t), h('span', { class: 'xs-state', 'data-k': s[0] }, icon(s[1], 'sm'), s[2])), h('p', {}, t.state === 'exact' || t.state === 'form' ? `${nf(t.exact)} exact, ${nf(t.form)} in other forms.${w.length ? ` Also in: ${w.join(', ')}.` : ''}` : t.state === 'partial' ? (t.near ? `All words appear, together in ${nf(t.near)} sentence${t.near === 1 ? '' : 's'}.` : 'All words appear, but never in the same sentence.') : t.state === 'some' ? `Missing: ${t.miss.join(', ')}.` : 'None of its words appear.')); })); }
  function run() {
    const raw = input.get(); mk.el.hidden = true; if (!raw.trim()) { last = null; g.set([]); tb.set([1, 2, 3, 4].map(v => ({ v, t: v === 1 ? '1 word' : v + ' words' }))); checked.replaceChildren(); sum.replaceChildren(); gapBox.hidden = true; input.status.set('info', 'Paste text or page code, or load the sample.'); return; }
    const html = isHtml(raw), o2 = other.get(); src = html ? zonesOf(raw) : { text: raw.replace(/\r\n?/g, '\n'), ranges: [], zones: {} };
    go(raw.length, () => eng.run('analyze', [{ text: src.text, ranges: src.ranges, zones: src.zones, other: o2.trim() ? (isHtml(o2) ? zonesOf(o2).text : o2) : '', targets: target, opt: { lang: set.lang, group: set.group, stop: set.stop, custom, min: +set.min, minLen: +set.minLen } }], { size: src.text.length + o2.length }), r => {
      last = r; fill(); targets(r.targets); tb.set([1, 2, 3, 4].map(v => ({ v, t: v === 1 ? '1 word' : v + ' words', n: r.totals[v] })));
      input.status.set('ok', `${html ? 'Read as a web page' : 'Read as plain text'}. ${set.lang === 'auto' ? `Language: ${LANGS[r.lang]}${r.detected.share < 0.08 ? ' (a guess)' : ''}.` : ''}`);
      const sec = Math.round(r.words / 238 * 60); sum.replaceChildren(facts([['Words', nf(r.words)], ['Different words', nf(r.uniq)], ['Sentences', nf(r.sentences)], ['Reading time', sec < 60 ? `${sec} sec` : `${Math.floor(sec / 60)} min ${sec % 60} sec`]]));
      gapBox.hidden = !r.gap; if (r.gap) { gapRows = r.gap.rows; fillGap(); }
    });
  }
  const soon = debounce(run, 200);
  root(container, bench(bar, input.el, side), phrases, mk.el, cmp, about, secretNote('Your text stays in this browser. Only your settings are remembered.'));
  input.set(SAMPLE, '', true); run(); return () => eng.stop();
}
