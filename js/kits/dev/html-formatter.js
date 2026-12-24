// HTML, CSS and XML Formatter: format, make small, find mistakes, browse XML. The engine is html-formatter-core.js.
import { h, root, bench, card, more, textIn, textOut, engine, latest, settings, btn, seg, check, select, field, debounce, plural, secretNote, copyBtn, copyOf, fmtBytes, pane, status, link } from './shared-ui.js';
import { markupCore } from './html-formatter-core.js';
import { paintInto, findings } from './xc-code.js';

const HTML = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Stoneware mugs</title>
<style>.card{display:grid;gap:12px;border-radius:16px}.card h2,.card p{margin:0}@media (max-width:600px){.card{gap:8px}}</style></head>
<body><main><article class="card" id="mug">
<h2 id="mug">Blue mug</h2>
<p>Holds <strong>350 ml</strong> and is <em>safe</em> for the dishwasher.</p><pre>Height   9 cm
Width    8 cm</pre>
<ul><li>Glazed by hand<li>Made in small batches</ul>
<a class="button button--primary" href="/cart?add=mug&amp;qty=1" data-product="mug" title="Put one mug in your cart">Add to cart</a>
<script>document.querySelector('.button').addEventListener('click',()=>{track("add</"+"cart>")})</script></article>
<div><p>Questions? <a href="/help">Read the help page</a></div></main></body></html>`;
const CSS = `:root{--ink:#1b2342;--gap:16px}.card{display:grid;gap:var(--gap);padding:20px;border:1px solid #d9dff1;border-radius:16px}.card>h2,.card p{margin:0;color:var(--ink)}
/* Phones */@media (max-width:600px){.card{padding:14px;grid-template-columns:repeat(auto-fit,minmax(140px,1fr))}}
.button:not([disabled]):hover{background:url("data:image/svg+xml;utf8,<svg/>"),#2f3fbf;color:#fff}`;
const XML = `<?xml version="1.0" encoding="UTF-8"?>
<order xmlns="https://example.com/order" xmlns:p="https://example.com/product" id="1042"><customer type="new"><name>Mara Lind</name><city>Uppsala</city></customer>
<items><p:item sku="MUG-BLUE" qty="2"><p:title>Blue mug</p:title><p:price currency="USD">18.00</p:price></p:item><p:item sku="BOWL-S" qty="1"><p:title>Small bowl</p:title><p:price currency="USD">24.00</p:price></p:item></items>
<note><![CDATA[Leave at the door & ring <once>]]></note></order>`;
const NAMES = { html: 'HTML', css: 'CSS', xml: 'XML' };
async function gzip(t) { if (!('CompressionStream' in window)) return null; const s = new Blob([t]).stream().pipeThrough(new CompressionStream('gzip')); return (await new Response(s).arrayBuffer()).byteLength; }

export function mount(container, { slug }) {
  const set = settings(slug, { lang: 'auto', mode: 'pretty', indent: '2', width: '80', wrap: 'auto', space: 'css', drop: true, sort: false, blank: true, css: true }), eng = engine([markupCore], { big: 60000 }), treeEng = engine([markupCore], { big: 60000 }); let res = null, view = 'text', seq = 0;
  const save = k => v => { set.save({ [k]: v }); run(); }, pickS = (k, label, l) => select({ label, value: set[k], choices: l.map(([v, t]) => ({ v, t })), onInput: save(k) });
  const input = textIn({ title: 'Your code', lines: true, maxMb: 8, placeholder: 'Paste HTML, CSS or XML, or drop a file', onChange: () => soon(), actions: [h('span', { class: 'xc-samples' }, h('span', { class: 'dv-help' }, 'Samples'), ...[['HTML', HTML], ['CSS', CSS], ['XML', XML]].map(([t, s]) => btn(t, () => { lang.set('auto'); set.save({ lang: 'auto' }); input.set(s); }, null, 'dv-b dv-flat')))] });
  const EXT = { html: ['html', 'text/html'], css: ['css', 'text/css'], xml: ['xml', 'application/xml'] };
  const views = seg({ label: 'View', value: 'text', choices: [{ v: 'text', t: 'Code' }, { v: 'tree', t: 'Tree' }], onInput: v => { view = v; paintView(); } }); views.el.classList.add('dv-tabs'); views.el.hidden = true;
  const out = textOut({ title: 'Result', actions: [views.el], name: () => { const e = EXT[(res && res.lang) || 'html'][0]; return input.name ? input.name.replace(/\.\w+$/, '') + (set.mode === 'min' ? '.min.' : '.formatted.') + e : `code.${e}`; }, mime: 'text/plain;charset=utf-8', empty: 'The result appears here.' }), latest1 = latest(out.status);
  const lang = select({ label: 'Language', value: set.lang, choices: [{ v: 'auto', t: 'Detect it' }, { v: 'html', t: 'HTML' }, { v: 'css', t: 'CSS' }, { v: 'xml', t: 'XML' }], onInput: save('lang') }), mode = seg({ label: 'Make it', value: set.mode, choices: [{ v: 'pretty', t: 'Easy to read' }, { v: 'min', t: 'Small' }], onInput: v => { set.save({ mode: v }); optShow(); run(); } }), indent = pickS('indent', 'Indent', [['2', '2 spaces'], ['4', '4 spaces'], ['tab', 'Tabs']]), width = pickS('width', 'Break lines after', [['80', '80 characters'], ['100', '100 characters'], ['120', '120 characters'], ['160', '160 characters']]);
  const pretty = h('div', { class: 'dv-grid' }, pickS('wrap', 'Attributes', [['auto', 'Wrap when too long'], ['force', 'One on each line'], ['never', 'Never wrap']]).el, check({ label: 'Format CSS inside style tags', value: set.css, onInput: save('css') }).el, check({ label: 'Empty line between CSS rules', value: set.blank, onInput: save('blank') }).el, check({ label: 'Sort CSS properties by name', value: set.sort, onInput: save('sort') }).el), small = h('div', { class: 'dv-grid' }, check({ label: 'Remove comments', value: set.drop, onInput: save('drop') }).el);
  const space = pickS('space', 'Spaces around tags', [['css', 'Follow normal page layout'], ['strict', 'Never add or remove one']]);
  const optShow = () => { const p = set.mode === 'pretty'; pretty.hidden = indent.el.hidden = width.el.hidden = !p; small.hidden = p; };
  const probs = findings(p => input.select(p.pos || 0, (p.pos || 0) + 1));
  // how much smaller, measured
  const bars = h('div', { class: 'xc-sizes' }), sizes = card('Size', bars, h('p', { class: 'dv-help' }, 'The compressed size is what this browser gets with gzip. Your server may use other settings.'));
  const sizeRow = (label, a, b) => { const m = Math.max(a, b, 1), pct = a ? Math.round((1 - b / a) * 100) : 0; return h('div', { class: 'xc-size' }, h('h3', {}, label), ...[['Before', a], ['After', b]].map(([t, n], i) => h('div', { class: 'xc-bar' }, h('span', {}, t), h('i', { style: `--w:${(n / m) * 100}%`, class: i ? 'on' : '' }), h('b', {}, fmtBytes(n)))), h('p', {}, pct > 0 ? `${pct}% smaller` : pct < 0 ? `${-pct}% larger` : 'Same size')); };
  async function drawSizes(a, b) { const my = ++seq; const s = [new Blob([a]).size, new Blob([b]).size]; bars.replaceChildren(sizeRow('File', ...s)); try { const [x, y] = await Promise.all([gzip(a), gzip(b)]); if (my === seq && x !== null) bars.append(sizeRow('Compressed with gzip', x, y)); } catch (e) { /* the plain sizes stay */ } }
  // XML tree
  const tl = h('ul', { class: 'xc-xt' }), path = h('code', { class: 'dv-path' }, 'Choose a row to see its XPath'), find = field({ label: 'Search names, attributes and text', type: 'search', onInput: debounce(() => drawTree(), 200) }), tst = h('p', { class: 'dv-help', role: 'status' }), treeBox = h('div', { class: 'dv-treebox', hidden: true }, h('div', { class: 'dv-find' }, find.el), h('div', { class: 'dv-sel' }, path, h('div', { class: 'dv-acts' }, copyBtn(() => (path.dataset.x ? path.textContent : ''), 'Copy XPath'))), tst, tl); out.pre.before(treeBox); let T = null, sel = null;
  const pickX = (b, x) => { if (sel) sel.setAttribute('aria-pressed', 'false'); sel = b; b.setAttribute('aria-pressed', 'true'); path.textContent = x; path.dataset.x = '1'; };
  function drawTree() {
    if (!T) return; const q = find.get().trim().toLowerCase(), l = T.list.filter(r => !q || r.n.toLowerCase().includes(q) || (r.full || r.t || '').toLowerCase().includes(q) || r.a.some(a => (a.n + '=' + a.v).toLowerCase().includes(q))); tst.textContent = !T.list.length ? 'The tree needs well-formed XML. Fix the problems first.' : q ? plural(l.length, 'match', 'matches') : `${plural(T.list.length, 'element')}${T.cut ? ', the rest is not shown' : ''}`;
    tl.replaceChildren(...l.slice(0, 1500).map(r => { const at = r.a.map(a => { const b = h('button', { class: 'xc-xa', type: 'button', 'aria-pressed': 'false', onclick: () => pickX(b, a.x) }, h('span', { class: 'j-n' }, a.n), '=', h('span', { class: 'j-s' }, a.v.length > 60 ? a.v.slice(0, 60) + '\u2026' : a.v)); return b; }); const b = h('button', { class: 'xc-xn', type: 'button', 'aria-pressed': 'false', onclick: () => pickX(b, r.x) }, h('span', { class: 'j-k' }, r.n), r.t ? h('span', { class: 'v' }, r.t) : null); return h('li', { style: `--d:${q ? 0 : Math.min(r.d, 14)}` }, b, ...at); }));
  }
  async function paintView() { const xml = !!(res && res.lang === 'xml'); views.el.hidden = !xml; if (!xml && view === 'tree') { view = 'text'; views.set('text'); } const tree = view === 'tree'; treeBox.hidden = !tree; out.pre.hidden = tree; if (!tree) return; try { T = await treeEng.run('xmlTree', [input.get(), 5000], { size: input.get().length }); if (Array.isArray(T)) T = { list: T }; } catch (e) { return; } path.textContent = 'Choose a row to see its XPath'; delete path.dataset.x; sel = null; drawTree(); }
  function run() {
    const t = input.get(); if (!t.trim()) { eng.stop(); res = null; out.set(''); out.status.set('plain', ''); input.status.set('plain', 'Paste code to start.'); probs.set('', []); sizes.hidden = true; paintView(); return; }
    latest1(t.length, () => eng.run('process', [t, { lang: set.lang, mode: set.mode, indent: set.indent, width: Number(set.width), wrap: set.wrap, space: set.space, dropComments: set.drop, sort: set.sort, blank: set.blank, css: set.css }], { size: t.length }), r => {
      res = r; out.set(r.out || ''); if (r.paint) paintInto(out.pre, r.paint); input.status.set('plain', `${NAMES[r.lang]}${set.lang === 'auto' ? ' found' : ''}, ${plural(t.split('\n').length, 'line')}${r.templates ? '. Template tags are kept as they are' : ''}`);
      probs.set(r.ok ? 'Worth checking' : 'Fix this first', r.problems, r.count); if (!r.ok) out.status.set('err', `Not changed. This ${NAMES[r.lang]} has ${plural(r.count, 'problem')}, listed below.`); else if (r.count) out.status.set('warn', `Done, with ${plural(r.count, 'thing')} to check below.`); else out.status.set('ok', set.mode === 'min' ? 'Smaller, and nothing to correct.' : 'Formatted. No mistakes found.');
      sizes.hidden = !(r.ok && set.mode === 'min'); if (!sizes.hidden) drawSizes(t, r.out); paintView();
    });
  }
  const soon = debounce(() => run(), 180); optShow();
  for (const p of [input, out]) p.el.classList.add('xc-tp');
  root(container, bench([lang, mode, indent, width], input.el, out.el), probs.el, sizes, more('More options', pretty, small, h('div', { class: 'dv-grid' }, space.el), h('p', { class: 'dv-help' }, 'Normal page layout ignores spaces next to blocks such as div and p, so those may move. If your CSS turns such elements into inline ones, choose \u201cNever add or remove one\u201d. Scripts, pre and textarea always stay exactly as they are.')), secretNote('Your code stays on this page. It is not opened, run or sent.')); input.set(HTML);
}
