// Product Description Generator: product facts in, a listing for each marketplace out. One product at a time, or many from a CSV file.
import { h, icon, announce, field, textarea, select, seg, debounce, copyText, downloadButton, note } from '../../ui.js';
import { csvObjects, csvBlob, readText, fileDrop, fileSafe } from '../pro/lib.js';
import { MARKETS, TONES, build, productFlags, COLUMNS, guessColumns, parseFeatures, SAMPLE_CSV, withoutGaps } from './gen-product.js';
import { gapNodes, focusField, saver, load, undoBar, more, ib, meter, grow, aiBlock, AI_RULES, jumpTo, setState } from './gen-ui.js';
import { plainGaps, countGaps, clean } from './gen-lang.js';

const EXAMPLE = { name: 'Harbor Throw', brand: 'Loom & Bay', type: 'blanket', material: 'recycled cotton', colors: 'gray, navy, sand', sizes: '50 x 60 in', audience: 'people who read on the sofa', uses: 'movie nights, naps', care: 'Machine wash cold, tumble dry low', scene: 'folded over the arm of a gray sofa', keywords: 'couch blanket, housewarming gift', inbox: '', made: 'Portugal', form: 'auto',
  features: [{ f: 'machine washable', b: 'clean it at home' }, { f: 'fringed edges', b: 'drape it over a sofa and leave it out' }, { f: 'tight weave', b: 'keeps you warm without the weight' }] };
const LIMIT = 2000;
const bytes = s => new TextEncoder().encode(s).length;

export function mountProduct(container, { slug = 'product-description-generator' } = {}) {
  const S = Object.assign({ p: {}, market: 'shopify', tone: 'plain', fmt: 'plain', edit: {}, pick: {} }, load(slug, {})); if (!Array.isArray(S.p.features) || !S.p.features.length) S.p.features = [{ f: '', b: '' }, { f: '', b: '' }, { f: '', b: '' }];
  const sv = saver(slug, () => S), undo = undoBar(), F = {}, touch = debounce(() => render(), 140); let out = null;
  const f = (k, label, placeholder, o = {}) => { F[k] = field({ label, placeholder, value: S.p[k] || '', help: o.help, onInput: v => { S.p[k] = v; touch(); } }); return F[k].el; };

  // ---- facts ----
  const form = select({ label: 'In sentences, call it', value: S.p.form || 'auto', choices: [{ v: 'auto', t: 'Decide for me' }, { v: 'sg', t: 'it (one mug)' }, { v: 'pl', t: 'they (two socks)' }, { v: 'mass', t: 'it, without "a" (coffee)' }], onInput: v => { S.p.form = v; render(); } });
  const rows = h('ol', { class: 'wg-feats' });
  const add = h('button', { class: 'btn btn-quiet btn-sm', type: 'button', onclick: () => { S.p.features.push({ f: '', b: '' }); feats(); rows.lastElementChild.querySelector('input').focus(); touch(); } }, icon('wgplus', 'sm'), 'Add a feature');
  function feats() {
    rows.replaceChildren(...S.p.features.map((r, i) => {
      const a = field({ label: 'What it has', placeholder: ['machine washable', 'fringed edges', 'tight weave'][i] || 'gift box', value: r.f, onInput: v => { r.f = v; touch(); } }), b = field({ label: 'so the customer can...', placeholder: ['clean it at home', 'leave it out on the sofa', 'stay warm without the weight'][i] || 'give it without wrapping', value: r.b, onInput: v => { r.b = v; touch(); } }); b.input.setAttribute('aria-label', `Feature ${i + 1}: so the customer can`); a.input.setAttribute('aria-label', `Feature ${i + 1}: what it has`);
      const mv = d => { const [x] = S.p.features.splice(i, 1); S.p.features.splice(i + d, 0, x); feats(); render(); const t = rows.children[i + d].querySelectorAll('button')[d < 0 ? 0 : 1]; (t.disabled ? rows.children[i + d].querySelector('input') : t).focus(); announce(`Feature moved to position ${i + d + 1}.`); };
      return h('li', {}, h('div', { class: 'wg-row wg-between' }, h('b', {}, `Feature ${i + 1}`), h('div', { class: 'wg-row' }, ib('up', `Move feature ${i + 1} up`, () => mv(-1), { disabled: !i }), ib('down', `Move feature ${i + 1} down`, () => mv(1), { disabled: i === S.p.features.length - 1 }), ib('trash', `Remove feature ${i + 1}`, () => { const old = S.p.features.slice(); S.p.features.splice(i, 1); if (!S.p.features.length) S.p.features.push({ f: '', b: '' }); feats(); render(); undo.show('Feature removed.', () => { S.p.features = old; feats(); render(); }); add.focus(); }))), a.el, b.el);
    }));
  }
  const goto = k => { const m = k.match(/^f(\d+)$/); if (m) focusField(rows.children[+m[1]]?.querySelectorAll('input')[1]); else if (k === 'feat') focusField([...rows.children].map(r => r.querySelector('input')).find(x => !x.value) || (add.click(), rows.lastElementChild.querySelector('input'))); else if (F[k]) focusField(F[k].input); };
  const put = p => { S.p = { ...p, features: p.features && p.features.length ? p.features.map(x => ({ f: x.f, b: x.b })) : [{ f: '', b: '' }, { f: '', b: '' }, { f: '', b: '' }] }; S.edit = {}; for (const k in F) F[k].set(S.p[k] || ''); form.set(S.p.form || 'auto'); feats(); render(); };
  const swap = (p, msg) => { const old = structuredClone(S.p), e = S.edit; put(p); undo.show(msg, () => { put(old); S.edit = e; render(); }); };
  const facts = h('section', { class: 'card panel', 'aria-label': 'Product facts' }, h('h2', {}, 'Product facts'), f('name', 'Product name', 'Harbor Throw'), f('type', 'What kind of product is it?', 'blanket', { help: 'A plain word that shoppers use.' }), f('material', 'What is it made of?', 'recycled cotton'),
    h('div', { class: 'wg-two' }, f('sizes', 'Size or sizes', '50 x 60 in'), f('colors', 'Colors', 'gray, navy, sand')), f('audience', 'Who is it for?', 'people who read on the sofa'),
    h('h3', { class: 'wg-h3' }, 'Features and what they do'), h('p', { class: 'wg-why' }, 'Start with the feature that matters most to a customer. Finish the second line in your own words.'), rows, add,
    h('div', { class: 'wg-gapt' }), more('More facts', 'brand, uses, care, photo', f('brand', 'Brand', 'Loom & Bay'), f('uses', 'What do people use it for?', 'movie nights, naps', { help: 'Separate with commas.' }), f('care', 'Care', 'Machine wash cold, tumble dry low'), f('inbox', 'In the box', 'One blanket and a cotton bag'), f('made', 'Made in', 'Portugal'), f('scene', 'What does the main photo show?', 'folded over the arm of a gray sofa', { help: 'Used for the alt text.' }), f('keywords', 'Other words shoppers search for', 'couch blanket, housewarming gift', { help: 'Used for Etsy tags and Amazon search terms.' }), form.el),
    h('div', { class: 'wg-row' }, h('button', { class: 'btn btn-quiet btn-sm', type: 'button', onclick: () => swap(structuredClone(EXAMPLE), 'Example added.') }, 'Try an example'), h('button', { class: 'btn btn-text btn-sm', type: 'button', onclick: () => swap({}, 'Facts cleared.') }, 'Clear')), undo.el, sv.el, jumpTo('Go to the listing', () => one.children[1].firstChild));

  // ---- listing ----
  const market = seg({ label: 'Where do you sell it?', value: S.market, choices: Object.entries(MARKETS).map(([v, m]) => ({ v, t: m.t })), onInput: v => { S.market = v; render(); } }), tone = seg({ label: 'Tone', value: S.tone, choices: TONES, onInput: v => { S.tone = v; render(); } });
  const rule = h('p', { class: 'wg-note' }), blocks = h('div', { class: 'wg-blocks' }), state = h('p', { class: 'wg-state', role: 'status' }), flags = h('ul', { class: 'wg-checks' });
  const fmt = seg({ label: 'Description format', value: S.fmt, choices: [{ v: 'plain', t: 'Plain text' }, { v: 'html', t: 'HTML' }], onInput: v => { S.fmt = v; render(); } });
  const eKey = k => S.market + ':' + (k === 'desc' ? 'desc-' + (MARKETS[S.market].html ? S.fmt : 'plain') : k), value = (k, raw) => S.edit[eKey(k)] ?? plainGaps(raw);
  const copyIb = (get, label) => { const b = h('button', { class: 'btn btn-quiet btn-sm', type: 'button', 'aria-label': label, onclick: async () => { const ok = await copyText(get()); b.replaceChildren(icon(ok ? 'check' : 'alert', 'sm'), ok ? 'Copied' : 'Copy failed'); announce(ok ? 'Copied.' : 'Could not copy. Select the text and copy it yourself.'); setTimeout(() => b.replaceChildren(icon('copy', 'sm'), 'Copy'), 1500); } }, icon('copy', 'sm'), 'Copy'); return b; };
  // k key, raw text with gaps, m meter options, o { list, code, help, bytes }
  function block(k, label, raw, m, o = {}) {
    const ek = eKey(k), ed = S.edit[ek] != null, mt = m ? meter(m) : null, sz = t => (o.bytes ? bytes(t) : t), upd = () => mt && mt.set(sz(value(k, raw)));
    let bodyEl; if (ed) { bodyEl = h('textarea', { class: 'field area' + (o.code ? ' mono' : ''), rows: 2, 'aria-label': label + ', edited by you' }); bodyEl.value = S.edit[ek]; grow(bodyEl); bodyEl.addEventListener('input', () => { S.edit[ek] = bodyEl.value; upd(); follow(k); sv.later(); }); }
    else if (o.code) bodyEl = h('pre', { class: 'wg-code wg-scroll', tabindex: '0', 'aria-label': label }, plainGaps(raw));
    else if (!raw) bodyEl = h('p', { class: 'wg-why' }, o.empty || 'Nothing yet.');
    else bodyEl = h('div', { class: 'wg-out' + (o.big ? ' big' : '') }, ...raw.split('\n\n').map(p => { const ls = p.split('\n'); return ls.every(l => /^\u2022 /.test(l)) ? h('ul', {}, ls.map(l => h('li', {}, ...gapNodes(l.slice(2), goto)))) : h('p', p === 'Details' ? { class: 'dt' } : {}, ...gapNodes(p, goto)); }));
    const edit = h('button', { class: 'btn btn-text btn-sm', type: 'button', 'aria-label': (ed ? 'Undo your edits: ' : 'Edit: ') + label, onclick: () => { if (ed) { const old = S.edit[ek]; delete S.edit[ek]; render(); undo2.show('Your edits were removed.', () => { S.edit[ek] = old; render(); }); } else { S.edit[ek] = plainGaps(raw); render(); } const el = blocks.querySelector(`[data-k="${k}"]`); (ed ? el.querySelector('.wg-ed') : el.querySelector('textarea')).focus(); } }, ed ? 'Undo edits' : 'Edit'); edit.classList.add('wg-ed'); upd();
    return h('section', { class: 'wg-block', 'data-k': k, 'aria-label': label }, h('div', { class: 'wg-block-h' }, h('h3', {}, label), h('div', { class: 'wg-row' }, raw || ed ? edit : null, raw || ed ? copyIb(() => value(k, raw), 'Copy ' + label.toLowerCase()) : null)), o.help ? h('p', { class: 'wg-why' }, o.help) : null, bodyEl, mt && (ed || (raw && !/\uE000/.test(raw))) ? mt.el : null);
  }
  const undo2 = undoBar(); let titleRaw = '';
  const parts = () => { const M = MARKETS[S.market], t = [['title', 'Title', titleRaw]]; if (M.hi) t.push(['hi', 'Item highlights', out.highlights]); if (M.sub) t.push(['sub', 'Subtitle', out.subtitle]); if (S.market === 'woo') t.push(['short', 'Short description', out.short]); out.bullets.length && t.push(['bullets', 'Bullets', out.bullets.map(b => '\u2022 ' + b).join('\n')]);
    t.push(['desc', 'Description', M.html && S.fmt === 'html' ? out.descHtml : out.descText]); if (M.terms) t.push(['terms', 'Search terms', out.terms]); if (M.tag) t.push(['tags', 'Tags', out.tags.join(', ')]); if (M.seoT) t.push(['seoT', 'Search title', out.seoT], ['seoD', 'Search description', out.seoD]); if (M.alt) t.push(['alt', 'Alt text for the main photo', out.alt]); return t; };
  // item highlights and search terms leave out words from the title and bullets in use, so they follow the version picked and any typing
  const make = () => build(S.p, S.market, S.tone, { pick: S.pick[S.market] || 0, title: S.edit[S.market + ':title'], bullets: S.edit[S.market + ':bullets'] });
  const hiB = P => block('hi', 'Item highlights', P.hi, { max: 125 }, { help: 'Amazon shows this next to the title. Facts already in your title are left out.' });
  const termsB = P => block('terms', 'Search terms', P.terms, { max: 249, unit: 'bytes' }, { bytes: 1, help: 'Hidden words shoppers may type. Words from your title and bullets, and your brand, are left out. Amazon ignores or cuts anything past 249 bytes in most countries.', empty: clean(S.p.keywords) ? 'Your title and bullets already use every search word.' : 'Add "Other words shoppers search for" under More facts.' });
  function follow(k) { if (S.market !== 'amazon' || (k !== 'title' && k !== 'bullets')) return; out = make(); const P = Object.fromEntries(parts().map(x => [x[0], x[2]])); for (const [n, f] of [['hi', hiB], ['terms', termsB]]) if (S.edit[eKey(n)] == null) blocks.querySelector(`[data-k="${n}"]`).replaceWith(f(P)); count(); }
  function render() {
    const M = MARKETS[S.market], html = M.html && S.fmt === 'html'; out = make(); if ((S.pick[S.market] || 0) >= out.titles.length) { S.pick[S.market] = 0; out = make(); } titleRaw = out.titles[S.pick[S.market] || 0];
    rule.replaceChildren(M.note + " Check your category's rules before you publish. ", h('a', { href: M.src, target: '_blank', rel: 'noopener' }, `Read the ${M.t} page`), S.market === 'woo' ? '.' : ' (checked December 25, 2026).');
    const tl = M.title, mTitle = tl.max ? { max: tl.max } : { soft: tl.soft, softNote: `Shorter names read better in a product grid` }, P = Object.fromEntries(parts().map(x => [x[0], x[2]])), B = [];
    B.push(block('title', 'Title', P.title, mTitle, { big: 1 }));
    if (out.titles.length > 1 && S.edit[eKey('title')] == null) B[0].append(h('fieldset', { class: 'wg-alts' }, h('legend', {}, 'Choose a version'), ...out.titles.map((t, i) => h('label', {}, h('input', { type: 'radio', name: 'wg-title', checked: i === (S.pick[S.market] || 0), onchange: () => { S.pick[S.market] = i; render(); blocks.querySelectorAll('.wg-alts input')[i]?.focus(); } }), h('span', {}, plainGaps(t))))));
    if (M.hi) B.push(hiB(P));
    if (M.sub) B.push(block('sub', 'Subtitle', P.sub, { max: 55 }, { help: 'Optional. eBay charges extra for it.', empty: 'Add a feature to get a subtitle.' }));
    if (S.market === 'woo') B.push(block('short', 'Short description', P.short, null, { help: 'Shown next to the price.' }));
    const bl = block('bullets', S.market === 'amazon' ? 'Bullet points' : 'Feature bullets', P.bullets, null); if (M.bullet) { const lens = value('bullets', P.bullets).split('\n').filter(clean).map(b => b.replace(/^\u2022 /, '').length), bad = lens.filter(n => n > 255).length, m = h('p', { class: 'wg-fact' + (bad || lens.length < 3 ? ' bad' : '') }, `${lens.length} bullets, the longest is ${Math.max(...lens)} characters. ${bad ? `${bad} ${bad === 1 ? 'is' : 'are'} over Amazon's 255 limit.` : lens.length < 3 ? 'Amazon asks for at least 3.' : 'All are within 255.'}`); bl.append(m); } B.push(bl);
    B.push(block('desc', 'Description', P.desc, S.market === 'ebay' ? { soft: 800, softNote: 'Phones show about the first 800' } : { }, { code: html, help: S.market === 'amazon' ? 'Limits differ by category. Amazon removes HTML other than line breaks.' : '' }));
    if (M.html) B[B.length - 1].querySelector('.wg-block-h').after(fmt.el);
    if (M.terms) B.push(termsB(P));
    if (M.tag) { const b = block('tags', 'Tags', P.tags, null, { help: 'Etsy takes 13 tags of up to 20 characters each. Longer words from your facts are left out.', empty: 'Add a product name to get tags.' }); b.append(h('p', { class: 'wg-fact' }, `${out.tags.length} of 13 tags. ${out.tags.length < 13 ? 'Add colors, uses or other search words to fill the rest.' : ''}`)); B.push(b); }
    if (M.seoT) B.push(block('seoT', 'Search title', P.seoT, { ...M.seoT, softNote: 'Google may cut it' }), block('seoD', 'Search description', P.seoD, M.seoD));
    if (M.alt) B.push(block('alt', 'Alt text for the main photo', P.alt, { ...M.alt, softNote: 'Shorter is easier to listen to' }));
    blocks.replaceChildren(...B);
    count();
    const fl = productFlags(S.p); flags.replaceChildren(...fl.map(x => h('li', {}, icon('alert', 'sm'), h('span', {}, x)))); sv.later();
  }
  function count() { const n = new Set(parts().filter(([k]) => S.edit[eKey(k)] == null).flatMap(([, , t]) => [...String(t).matchAll(/\uE000([^\uE001]*)\uE001/g)].map(m => m[1]))).size; setState(state, n, '', 'No open questions in this listing.'); }
  const all = () => parts().map(([k, l, t]) => `${l.toUpperCase()}\n${value(k, t)}`).join('\n\n') + '\n', fname = ext => () => `${fileSafe(S.p.name || 'product')}-${S.market}.${ext}`;
  const ai = aiBlock({ label: 'Rewrite the description with on-device AI', about: 'Makes the description flow better. It is asked to use only your facts.', useLabel: 'Use this description', getPrompt: () => (clean(S.p.name) ? { system: 'You write product descriptions. ' + AI_RULES, user: `Tone: ${S.tone}. Keep the Details list as it is.\n\n${S.edit[S.market + ':desc-plain'] ?? plainGaps(out.descText)}` } : null), onUse: (t, box) => { S.fmt = 'plain'; fmt.set('plain'); S.edit[S.market + ':desc-plain'] = t; box.hidden = true; render(); const el = blocks.querySelector('[data-k=desc] textarea'); if (el) focusField(el); announce('The AI text is now the description.'); } });
  const one = h('div', { class: 'wg-cols wg-cols-b' }, facts, h('div', { class: 'wg-side' }, h('section', { class: 'card panel', 'aria-label': 'Your listing' }, market.el, tone.el, rule, state, flags, blocks, undo2.el, h('div', { class: 'lt-bar' }, downloadButton(all, fname('txt'), 'Download listing .txt'))), ai.el));

  // ---- many products ----
  const bulk = h('div', { class: 'wg-side', hidden: true }), bState = h('div', { role: 'status' }), bBody = h('div', { class: 'wg-side' }); let csv = null, map = {}, bm = S.market === 'shopify' ? 'shopify' : S.market, bt = S.tone;
  const drop = fileDrop({ title: 'Drop a CSV file here', hint: 'One product per row, with a header row. The file is read in your browser.', accept: '.csv,.tsv,.txt,text/csv', onFiles: async fs => { try { useCSV(await readText(fs[0], 10), fs[0].name); } catch (e) { bState.replaceChildren(note(e.message || 'That file could not be read. Save it as CSV (UTF-8) and try again.', 'err')); } } });
  bulk.append(h('section', { class: 'card panel', 'aria-label': 'Your file' }, h('h2', {}, 'Many products from a CSV file'), drop, h('p', { class: 'wg-why wg-gapt' }, 'Put features in one column, like this: ', h('b', {}, 'machine washable > clean it at home; fringed edges > leave it out on the sofa')), downloadButton(() => csvBlob(SAMPLE_CSV), 'sample-products.csv', 'Download a sample file'), bState), bBody);
  function useCSV(text, name) {
    const { headers, rows: rs } = csvObjects(text); bBody.replaceChildren();
    if (!headers.length || !rs.length) { bState.replaceChildren(note('No products found. The first row needs column names, with one product in each row below.', 'err')); return; }
    csv = { headers, rows: rs.slice(0, LIMIT), name: name.replace(/\.\w+$/, '') }; map = guessColumns(headers); bState.replaceChildren(note(`${csv.rows.length} ${csv.rows.length === 1 ? 'product' : 'products'} read from ${name}.${rs.length > LIMIT ? ` The file has ${rs.length} rows. Only the first ${LIMIT} are used, so split the file for the rest.` : ''}`)); mapUI();
  }
  const rowP = r => { const p = {}; for (const [k] of COLUMNS) p[k] = map[k] ? r[map[k]] || '' : ''; p.features = parseFeatures(p.features); return p; };
  function result(r) {
    const M = MARKETS[bm], o = build(rowP(r), bm, bt), w = withoutGaps, raw = [o.titles[0], ...o.bullets, o.descText, o.alt, o.highlights || ''].join('\n'), need = [...new Set([...raw.matchAll(/\uE001([^\uE002]*)\uE002/g)].map(m => m[1]))], bl = o.bullets.map(w).filter(Boolean), c = {};
    c['Generated title'] = w(o.titles[0]); if (M.hi) c['Item highlights'] = w(o.highlights); if (M.sub) c.Subtitle = w(o.subtitle || ''); if (bm === 'woo') c['Short description'] = w(o.short);
    if (M.bullet) for (let i = 0; i < 5; i++) c[`Bullet ${i + 1}`] = bl[i] || ''; else c.Bullets = bl.join('\n');
    c.Description = w(o.descText); if (M.html) c['Description HTML'] = w(o.descHtml); if (M.terms) c['Search terms'] = o.terms; if (M.tag) c.Tags = o.tags.join(', '); if (M.seoT) { c['Search title'] = w(o.seoT); c['Search description'] = w(o.seoD); } if (M.alt) c['Alt text'] = w(o.alt);
    c['Still needed'] = need.join(' '); c.Check = productFlags(rowP(r)).join(' '); return c;
  }
  function mapUI() {
    const pv = h('div'), sel = COLUMNS.map(([k, l]) => select({ label: l, value: map[k], choices: [{ v: '', t: 'Not in my file' }, ...csv.headers.map(x => ({ v: x, t: x || '(no name)' }))], onInput: v => { map[k] = v; prev(); } }));
    const m2 = seg({ label: 'Write for', value: bm, choices: Object.entries(MARKETS).map(([v, m]) => ({ v, t: m.t })), onInput: v => { bm = v; prev(); } }), t2 = seg({ label: 'Tone', value: bt, choices: TONES, onInput: v => { bt = v; prev(); } });
    const dl = downloadButton(() => { const res = csv.rows.map(result), cols = Object.keys(res[0]); return csvBlob([[...csv.headers, ...cols], ...csv.rows.map((r, i) => [...csv.headers.map(x => r[x] ?? ''), ...cols.map(c => res[i][c])])]); }, () => `${fileSafe(csv.name)}-${bm}-listings.csv`, `Download ${csv.rows.length} ${csv.rows.length === 1 ? 'listing' : 'listings'} .csv`, 'text/csv', 'btn btn-primary btn-sm');
    const prev = () => { const n = Math.min(5, csv.rows.length); dl.disabled = !map.name; if (!map.name) { pv.replaceChildren(note('Choose the column that holds the product name.', 'warn')); return; }
      pv.replaceChildren(h('p', { class: 'wg-why' }, n === csv.rows.length ? 'All your products. ' : `The first ${n} of ${csv.rows.length} products. `, 'Anything missing is left out of the text and listed under "Still needed".'), ...csv.rows.slice(0, n).map((r, i) => { const c = result(r); return h('details', { class: 'wg-more', open: i === 0 }, h('summary', {}, h('span', {}, c['Generated title'] || `Row ${i + 1}, no name`), h('small', {}, c['Still needed'] ? `${(c['Still needed'].match(/\?/g) || []).length} facts missing` : 'complete')), h('dl', { class: 'wg-dl' }, Object.entries(c).filter(x => x[1]).map(([k, v]) => h('div', {}, h('dt', {}, k), h('dd', {}, v))))); })); };
    bBody.replaceChildren(h('section', { class: 'card panel', 'aria-label': 'Match your columns' }, h('h2', { tabindex: '-1' }, 'Match your columns'), h('div', { class: 'wg-two' }, sel.map(x => x.el)), m2.el, t2.el), h('section', { class: 'card panel wg-prev', 'aria-label': 'Preview' }, h('h2', {}, 'Preview'), pv, h('div', { class: 'lt-bar' }, dl), h('p', { class: 'help' }, 'Cells that a spreadsheet could read as a formula get an apostrophe in front, so they stay text. Your own columns are kept.'))); prev(); bBody.querySelector('h2').focus({ preventScroll: true });
  }
  const mode = seg({ label: 'How many products?', value: 'one', choices: [{ v: 'one', t: 'One product' }, { v: 'many', t: 'Many, from a CSV file' }], onInput: v => { one.hidden = v !== 'one'; bulk.hidden = v === 'one'; } });
  container.append(h('div', { class: 'wg' }, h('div', { class: 'wg-mode' }, mode.el), one, bulk)); feats(); render();
  return () => { sv.now(); ai.destroy(); container.replaceChildren(); };
}
