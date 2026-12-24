// Meta Tag Analyzer: a report on pasted page code. Reading is in xs-html.js, the checks are in meta-tag-analyzer-core.js.
import { h, icon, root, bench, card, more, textIn, settings, btn, link, field, debounce, secretNote, announce, plural, copyBtn, saveBtn } from '../dev/shared-ui.js';
import { factsOf, isHtml } from './xs-html.js';
import { audit, markdown, reportRows, AREAS } from './meta-tag-analyzer-core.js';
import { tabs, grid, csvBtn, facts, nf } from './xs-ui.js';

const SAMPLE = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>Stoneware Mugs, Handmade in Small Batches | Willow Kiln</title>
  <meta name="description" content="Handmade stoneware mugs in six glazes. Dishwasher safe, 12 oz, made in small batches.">
  <meta name="keywords" content="mugs, stoneware, handmade">
  <img src="https://pixel.example.com/visit.gif" height="1" width="1" alt="">
  <link rel="canonical" href="/collections/mugs?sort=price">
  <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1">
  <meta property="og:title" content="Stoneware Mugs">
  <meta property="og:image" content="/img/mugs.jpg">
  <link rel="alternate" hreflang="en-UK" href="https://www.example.com/uk/collections/mugs">
  <link rel="alternate" hreflang="de" href="https://www.example.com/de/collections/mugs">
  <script type="application/ld+json">
  {"@context":"https://schema.org","@type":"CollectionPage","name":"Stoneware Mugs",}
  </script>
  <script type="application/ld+json">
  {"@context":"https://schema.org","@type":"BreadcrumbList","itemListElement":[{"@type":"ListItem","position":1,"name":"Home","item":"https://www.example.com/"}]}
  </script>
</head>
<body>
  <a href="/"><img src="/img/logo.svg" alt=""></a>
  <nav><a href="/collections/mugs">Mugs</a> <a href="/collections/bowls">Bowls</a> <a href="/cart"><svg viewBox="0 0 24 24"></svg></a></nav>
  <h1>Stoneware mugs</h1>
  <p>Each mug is thrown by hand, dried for a week and fired twice. The glaze pools a little differently every time.</p>
  <img src="/img/moss.jpg" width="800" height="800" loading="lazy">
  <h3>Moss glaze</h3>
  <p>A soft green with a brown rim. <a href="/products/moss-mug">Read more</a></p>
  <img src="/img/slate.jpg" alt="Slate grey mug on a wooden table">
  <h3>Slate glaze</h3>
  <p>Matte and dark, food safe. <a href="/products/slate-mug">Read more</a></p>
  <h2>Care</h2>
  <p>All mugs can go in the dishwasher. See the <a href="http://www.example.com/care">care guide</a> or our <a href="https://social.example.net/willowkiln" rel="nofollow">photo page</a>.</p>
</body>
</html>`;
const LV = { problem: ['Problem', 'Problems', 'alert'], warning: ['Warning', 'Warnings', 'alert'], note: ['Note', 'Notes', 'info'], ok: ['Fine', 'Fine', 'check'] };
let cx; const width = (t, k) => { cx ||= document.createElement('canvas').getContext('2d'); cx.font = (k === 'title' ? 20 : 14) + 'px Arial, sans-serif'; return Math.round(cx.measureText(t).width); };
const cut = (t, k, max) => { if (width(t, k) <= max) return t; let a = 0, b = t.length; while (a < b) { const m = (a + b + 1) >> 1; if (width(t.slice(0, m) + ' ...', k) <= max) a = m; else b = m - 1; } return t.slice(0, a).replace(/\s+\S*$/, '') + ' ...'; };

export function mount(container, { slug }) {
  const set = settings(slug, { fine: true }); let all = false, f = null, r = null, tab = 'find', level = '', area = '', url = '', timer = 0;
  const input = textIn({ title: 'Page source', lines: true, rows: 9, short: true, placeholder: 'Paste the whole source of a page, or drop a saved .html file', sample: SAMPLE, maxMb: 10, onChange: () => soon() });
  const page = field({ label: 'Address of this page (optional)', placeholder: 'https://www.example.com/page', type: 'text', inputmode: 'url', onInput: debounce(v => { url = v; check(); }, 300) }); page.input.classList.add('mono');
  const how = more('How to get the source of a page', h('p', {}, h('strong', {}, 'The source as the server sends it')), h('ol', { class: 'xs-steps' }, h('li', {}, 'Open the page in your browser.'), h('li', {}, 'Press Ctrl+U on Windows or Option+Command+U on a Mac. In Safari, turn on the web developer features first.'), h('li', {}, 'Select everything, copy it and paste it here.')), h('p', {}, h('strong', {}, 'The page after scripts have run')), h('ol', { class: 'xs-steps' }, h('li', {}, 'Right-click the page and choose Inspect.'), h('li', {}, 'In the Elements panel, right-click the <html> line.'), h('li', {}, 'Choose Copy, then Copy outerHTML, and paste it here.')), h('p', { class: 'dv-help' }, 'Use the second way for pages that a script builds. If the two give different titles or canonicals, search engines may see either one, so it is worth fixing.'));
  const summary = h('section', { class: 'dv-card', hidden: true, 'aria-label': 'Summary' }), panel = h('div', { class: 'xs-panel' });
  const tb = tabs({ label: 'Report', value: tab, panel, items: [{ v: 'find', t: 'Findings' }], onPick: v => { tab = v; draw(); } }), report = h('section', { class: 'dv-card', hidden: true, 'aria-label': 'Report' }, tb.el, panel);
  const meta = () => ({ name: url || (r && r.canonical) || '', date: new Date().toISOString().slice(0, 10) });

  function read() {
    const t = input.get(); clearTimeout(timer); if (!t.trim()) { f = r = null; summary.hidden = report.hidden = true; input.status.set('info', 'Paste the source of a page, open an .html file or load the sample.'); return; }
    if (!isHtml(t) && !/<(meta|link|title|script|img|a)\b/i.test(t)) { f = r = null; summary.hidden = report.hidden = true; input.status.set('err', /^\s*https?:\/\/\S+\s*$/.test(t) ? 'That is an address. Paste the source of the page here, or use the live address checker below.' : 'No HTML tags were found. Copy the page source, not the visible text.'); return; }
    if (t.length > 1e6) input.status.set('info', 'Reading a large page\u2026'); timer = setTimeout(() => { try { f = factsOf(t); } catch (e) { console.warn(e); f = r = null; summary.hidden = report.hidden = true; input.status.set('err', 'This code could not be read. Copy the page source again.'); return; } check(); }, t.length > 1e6 ? 40 : 0);
  }
  function check() {
    if (!f) return; const bad = url.trim() && !/^(https?:\/\/)?[^\s/?#]+\.[^\s]+$/i.test(url.trim()); page.error(bad ? 'Write the full address, such as https://www.example.com/page.' : ''); r = audit(f, { url: bad ? '' : url, width });
    input.status.set('ok', `${nf(f.size)} characters read.${!f.hasHead ? ' This looks like a part of a page, so some findings may not apply.' : ''}`); summary.hidden = report.hidden = false;
    const shown = r.canonical && /^https?:/i.test(r.canonical) ? r.canonical : url || 'the address of the page', c = r.count;
    summary.replaceChildren(h('div', { class: 'xs-top' }, h('div', { class: 'xs-snip' }, h('h2', { style: 'margin-bottom:6px' }, 'Possible search result'), h('span', { class: 'u' }, shown), h('span', { class: 't' }, r.title ? cut(r.title, 'title', 600) : 'No title in the code'), h('span', { class: 'd' }, r.desc ? cut(r.desc, 'desc', 920) : 'No meta description. Google would use text from the page.'), h('span', { class: 'u' }, 'Google may show other text.')),
      h('div', { class: 'dv-stack', role: 'status' }, h('p', { class: 'xs-lv', 'data-k': r.noindex ? 'problem' : 'ok', style: 'font-size:16px' }, icon(r.noindex ? 'alert' : 'check', 'sm'), r.noindex ? 'The code keeps this page out of search' : 'No noindex rule in the code'), facts([['Words', nf(f.words)], ['Images', nf(f.images.length)], ['Internal links', nf(r.kinds.in)], ['External links', nf(r.kinds.out)], ['Scripts', nf(f.scripts)]]))));
    tb.set([{ v: 'find', t: 'Findings', n: c.problem + c.warning + c.note }, { v: 'head', t: 'Headings', n: f.headings.length }, { v: 'links', t: 'Links', n: f.anchors.length }, { v: 'img', t: 'Images', n: f.images.length }, { v: 'data', t: 'Structured data', n: f.jsonld.length }, { v: 'tags', t: 'All head tags', n: f.titles.length + f.metas.length + f.links.length }]); draw();
  }
  const go = l => (l && input.ta.closest('[hidden]') === null ? link(`Line ${nf(l)}`, () => { const t = input.get(); let p = 0; for (let i = 1; i < l; i++) p = t.indexOf('\n', p) + 1; const e = t.indexOf('\n', p); input.select(p, e < 0 ? t.length : e); input.el.scrollIntoView({ block: 'nearest' }); }) : l ? 'Line ' + nf(l) : '\u2013');
  function findings() {
    const c = r.count, chip = (v, t) => h('button', { type: 'button', 'aria-pressed': String(level === v), onclick: () => { level = v; all = false; draw(); panel.querySelector('[aria-pressed=true]')?.focus(); } }, t), used = AREAS.filter(a => r.findings.some(x => x.area === a)); if (area && !used.includes(area)) area = '';
    const list = r.findings.filter(x => (level ? x.level === level : x.level !== 'ok') && (!area || x.area === area)), sel = h('select', { class: 'field', id: 'xs-area-pick' }, h('option', { value: '' }, 'All parts'), used.map(a => h('option', { value: a, selected: a === area }, a))); sel.addEventListener('change', () => { area = sel.value; draw(); panel.querySelector('select').focus(); });
    return [h('div', { class: 'xs-tools' }, h('div', { class: 'xs-filter', role: 'group', 'aria-label': 'Filter by level' }, chip('', `To look at ${c.problem + c.warning + c.note}`), ...Object.keys(LV).map(k => chip(k, `${LV[k][1]} ${c[k]}`))), h('div', { class: 'lt-field' }, h('label', { class: 't', for: 'xs-area-pick' }, 'Part of the page'), sel)),
      list.length ? h('ul', { class: 'xs-finds' }, list.slice(0, all ? undefined : 8).map(x => h('li', { class: 'xs-find' }, h('div', {}, h('span', { class: 'xs-lv', 'data-k': x.level }, icon(LV[x.level][2], 'sm'), LV[x.level][0]), h('span', { class: 'xs-area2' }, x.area)), h('div', { class: 'c' }, h('h3', { tabindex: '-1' }, x.what), h('p', {}, x.why), x.fix ? h('p', {}, h('strong', {}, 'Fix: '), x.fix) : null, x.items ? h('ul', { class: 'xs-items', tabindex: x.items.length > 7 ? '0' : false, 'aria-label': 'Where' }, x.items.map(i => h('li', {}, i))) : null)))) : h('p', { class: 'xs-none' }, 'No finding of this kind.'), list.length > 8 && !all ? h('div', { class: 'dv-acts' }, btn(`Show the other ${list.length - 8}`, () => { all = true; draw(); panel.querySelectorAll('.xs-find h3')[8].focus(); })) : null,
      h('div', { class: 'dv-acts' }, copyBtn(() => markdown(r, meta()), 'Copy report'), saveBtn(() => markdown(r, meta()), 'page-tag-report.md', 'Download Markdown', 'text/markdown;charset=utf-8'), csvBtn(() => reportRows(r), 'page-tag-report.csv')), h('p', { class: 'dv-help' }, 'There is no overall score, because Google publishes none. A problem can stop something from working, a warning is worth fixing, and a note is for your information.')];
  }
  const T = (label, cols, rows, empty, file) => { const g = grid({ label, cols, empty, page: 100 }); g.set(rows); return [rows.length ? h('div', { class: 'dv-acts' }, csvBtn(() => g.csv(), file)) : null, g.el]; }, L = { k: 'line', t: 'Place', cell: x => go(x.line), num: false };
  function draw() {
    if (!r) return; let k;
    if (tab === 'find') k = findings();
    else if (tab === 'head') k = [h('p', { class: 'dv-help' }, 'The outline a screen reader user can jump through.'), f.headings.length ? h('ul', { class: 'xs-out' }, f.headings.slice(0, 500).map((x, i) => h('li', { style: `padding-left:${(x.l - 1) * 16}px` }, h('b', {}, 'H' + x.l), h('span', {}, x.t || (x.alt ? `Image: ${x.alt}` : '(empty)'), i && x.l > f.headings[i - 1].l + 1 ? h('span', { class: 'skip' }, ` Skips from H${f.headings[i - 1].l}`) : null), h('span', {}, go(x.line))))) : h('p', { class: 'xs-none' }, 'No headings in the code.')];
    else if (tab === 'links') k = T('Links', [{ k: 't', t: 'Text', head: true, val: x => x.t || x.name, cell: x => x.t || (x.name ? `${x.name} (from an image or label)` : '(no text)') }, { k: 'href', t: 'Address', cls: 'w' }, { k: 'kind', t: 'Kind', val: x => ({ in: 'Internal', out: 'External', unknown: 'Full address' }[x.kind] || 'Other') }, { k: 'rel', t: 'rel', cell: x => x.rel || '\u2013' }, L], f.anchors, 'No links in the code.', 'links.csv');
    else if (tab === 'img') k = T('Images', [{ k: 'src', t: 'File', head: true, val: x => (x.src || '').startsWith('data:') ? 'embedded image' : x.src || '(no address)' }, { k: 'alt', t: 'Alt text', cls: 'w', val: x => (x.alt === null ? 'Missing' : x.alt || 'Empty (decoration)') }, { k: 'size', t: 'Size set', val: x => (x.w && x.h ? `${x.w} \u00d7 ${x.h}` : x.sized ? 'In the style' : 'No') }, { k: 'lazy', t: 'Loads lazily', val: x => (x.lazy ? 'Yes' : 'No') }, L], f.images, 'No images in the code.', 'images.csv');
    else if (tab === 'data') k = f.jsonld.length ? f.jsonld.map((j, i) => { let p = j.raw; try { p = JSON.stringify(JSON.parse(j.raw), null, 2); } catch (e) { /* shown as written */ } const top = [...new Set(j.types.filter(t => !t.deep).map(t => t.t))], inner = [...new Set(j.types.filter(t => t.deep).map(t => t.t))]; return h('div', { class: 'dv-code' }, h('div', { class: 'dv-head' }, h('h3', {}, `Block ${i + 1}: ${top.join(', ') || (j.err ? 'cannot be read' : 'no type')}`), copyBtn(() => p)), j.err ? h('p', { class: 'xs-lv', 'data-k': 'problem' }, icon('alert', 'sm'), j.err) : inner.length ? h('p', { class: 'dv-help' }, `Inside it: ${inner.join(', ')}`) : null, h('pre', { class: 'dv-pre dv-inline', style: 'max-height:300px', tabindex: '0', 'aria-label': `Block ${i + 1}` }, p.length > 20000 ? p.slice(0, 20000) + '\n\u2026' : p)); }) : [h('p', { class: 'xs-none' }, 'No JSON-LD blocks in the code.')];
    else { const rows = [...f.titles.map(x => ({ tag: 'title', n: '', v: x.t, line: x.line, head: x.head })), ...f.metas.map(x => ({ tag: 'meta', n: x.name || x.prop || x.http || (x.charset ? 'charset' : ''), v: x.charset || x.content || '', line: x.line, head: x.head })), ...f.links.map(x => ({ tag: 'link', n: x.rel + (x.hreflang ? ' ' + x.hreflang : ''), v: x.href, line: x.line, head: x.head }))].sort((a, b) => a.line - b.line); k = T('Head tags', [{ k: 'n', t: 'Name', head: true, val: x => x.n || x.tag }, { k: 'tag', t: 'Tag' }, { k: 'v', t: 'Value', cls: 'w' }, { k: 'head', t: 'Read in', val: x => (x.head ? 'Head' : 'Body') }, L], rows, 'No head tags in the code.', 'head-tags.csv'); }
    panel.replaceChildren(...k.filter(Boolean));
  }
  const soon = debounce(read, 250);
  const live = h('p', { class: 'dv-lead' }, 'Prefer to check by address? The ', h('a', { href: 'https://www.ecomswiftllc.com/online-tools/website-seo-checker', target: '_top' }, 'website SEO checker'), ' opens a live page for you.');
  root(container, h('div', { class: 'dv-bench short' }, h('div', { class: 'dv-bar' }, h('div', { class: 'lt-field', style: 'flex:1 1 320px' }, page.el)), h('div', { class: 'dv-panes', style: 'grid-template-columns:minmax(0,1fr)' }, input.el)), how, summary, report, live, secretNote('The code is read in this browser. Its scripts do not run and its images are not loaded.'));
  page.input.style.width = '100%'; input.set(SAMPLE, '', true); page.set('https://www.example.com/collections/mugs'); url = page.get(); read(); return () => clearTimeout(timer);
}
