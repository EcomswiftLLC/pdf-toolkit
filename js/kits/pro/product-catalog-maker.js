// Product catalog and wholesale line sheet maker: CSV or manual entry -> one designed PDF.
import { dropAndLink } from '../../linkload.js';
import { h, icon, announce, panel, field, textarea, select, seg, check, debounce, store, exporter, userError, fileDrop, tiles, previewOf, toBlob, pdfLib, readImage, fileSafe, canvasOf, CURRENCIES } from './lib.js';
import { parseTable, ticker } from './store-migration-converter-core.js';
import { idbGet, idbSet, idbDel } from './store-migration-converter-idb.js';
import { FIELDS, mapColumns, productsFromCsv, productsFromManual, imageIndex, matchImages, sampleData, priceOf } from './product-catalog-maker-data.js';
import { plan, render, paperSize, sections, LAYOUTS } from './product-catalog-maker-render.js';

const ACCENTS = [['#1F2A44', 'Navy'], ['#2F4A3C', 'Forest'], ['#6B2D3C', 'Wine'], ['#8A5A2B', 'Bronze'], ['#2F5D73', 'Ocean'], ['#1A1A1A', 'Black']];
const MAX_PRODUCTS = 1500;
const NEW = id => ({ id, name: '', sku: '', type: '', retail: '', wholesale: '', compare: '', moq: '', options: '', desc: '' });
const BLANK = () => ({
  source: 'csv', mode: 'wholesale', layout: 'g6', paper: 'a4', style: 'modern', currency: 'USD', accent: ACCENTS[0][0], logo: '',
  brand: '', title: '', subtitle: '', season: '', priceSource: 'percent', discount: '50', round: '0.01', moq: '', showRrp: true, showSku: true, showMoq: true, showOptions: true, showDesc: true,
  section: 'type', sort: 'file', toc: true, orderForm: true, termsPage: true, includeDrafts: false, useUrls: false,
  contact: '', minOrder: '', payment: '', leadTime: '', terms: '', coverStyle: 'mosaic', map: {}, manual: [NEW(1)],
});

export function mountCatalog(container, { slug, gate }) {
  const s = store.load(slug, BLANK());
  if (!s.manual?.length) s.manual = [NEW(1)];
  let csv = null, images = [], logo = null, stamp = 0, seq = 0, isSample = false;
  const bitmaps = new Map(), remote = new Map(); // drawable pictures, loaded on demand
  let index = new Map(), products = [], skipped = 0;

  const status = h('p', { class: 'bz-sum', role: 'status' });
  const summary = h('div', {}), stage = h('div', { class: 'bz-stage' }), note = h('p', { class: 'help' });
  const save = () => store.save(slug, s);
  const persist = () => idbSet(slug, { csv, images, isSample });

  // ---- pictures ----
  async function bitmap(key, blob) {
    if (!bitmaps.has(key)) bitmaps.set(key, await createImageBitmap(blob).catch(() => null));
    return bitmaps.get(key);
  }
  async function fromUrl(url) {
    if (!remote.has(url)) remote.set(url, (async () => {
      try {
        const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 12000);
        const r = await fetch(url, { mode: 'cors', credentials: 'omit', referrerPolicy: 'no-referrer', signal: ctl.signal });
        clearTimeout(t);
        if (!r.ok) return null;
        const bm = await createImageBitmap(await r.blob()), k = Math.min(1, 1100 / Math.max(bm.width, bm.height));
        const cv = canvasOf(bm.width * k, bm.height * k), g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); g.drawImage(bm, 0, 0, cv.width, cv.height); bm.close();
        return cv;
      } catch (e) { return null; }
    })());
    return remote.get(url);
  }
  // load every picture a set of products needs -> (product) => drawables
  async function loadPictures(list, max, tick) {
    const map = new Map();
    for (const p of list) {
      const out = [];
      for (const im of matchImages(p, index).slice(0, max)) { const b = await bitmap(im.name, im.blob); if (b) out.push(b); }
      if (s.useUrls) for (const u of p.urls) { if (out.length >= max) break; const b = await fromUrl(u); if (b) out.push(b); }
      map.set(p, out);
      if (tick) await tick('Loading pictures');
    }
    return p => map.get(p) || [];
  }

  function compute() {
    index = imageIndex(images);
    skipped = 0;
    if (s.source === 'manual') products = productsFromManual(s.manual);
    else if (csv) { const r = productsFromCsv(csv.headers, csv.rows, mapColumns(csv.headers, s.map), s.includeDrafts); products = r.products; skipped = r.skipped; }
    else products = [];
  }
  const pagesOf = () => plan(products.slice(0, MAX_PRODUCTS), s);
  const coverProducts = () => {
    if (s.coverStyle === 'plain') return [];
    const n = s.coverStyle === 'single' ? 1 : 3;
    const have = sections(products, s).flatMap(g => g.items).filter(p => matchImages(p, index).length || (s.useUrls && p.urls.length));
    const step = Math.max(1, Math.floor(have.length / n));
    return have.filter((_, i) => i % step === 0).slice(0, n);
  };
  async function coverPics() {
    const list = coverProducts(), get = await loadPictures(list, 1);
    return list.map(p => get(p)[0]).filter(Boolean);
  }

  async function draw() {
    const my = ++seq;
    compute();
    if (!products.length) {
      summary.replaceChildren(); note.textContent = '';
      status.textContent = s.source === 'csv' && csv ? 'No products found. Check the Product name column under Columns, or include drafts.' : '';
      stage.replaceChildren(h('div', { class: 'bz-holder' }, icon('file'), h('p', {}, s.source === 'csv' ? 'Upload a product CSV or load the sample to see your cover and first page.' : 'Type a product name to see your cover and first page.')));
      return;
    }
    const pages = pagesOf();
    const first = pages.findIndex(p => ['grid', 'list', 'one'].includes(p.kind));
    const pg = pages[first];
    const shown = pg.kind === 'grid' ? pg.items : pg.kind === 'one' ? [pg.p] : pg.blocks.filter(b => b.p).map(b => b.p);
    const pics = await coverPics(), get = await loadPictures(shown, 5);
    if (my !== seq) return;
    const fig = (i, caption) => {
      const cv = previewOf(render(pages[i], i, pages.length, s, get, { logo, coverPics: pics }).canvas, 700);
      cv.setAttribute('aria-label', `Reduced preview of the ${caption.toLowerCase()}`);
      return h('figure', {}, cv, h('figcaption', {}, caption));
    };
    stage.replaceChildren(h('div', { class: 'prd-pages' }, fig(0, 'Cover'), fig(first, 'First product page')));
    const all = products.slice(0, MAX_PRODUCTS);
    const local = all.filter(p => matchImages(p, index).length).length;
    const bad = new Set();
    for (const [u, job] of remote) if (!(await job)) bad.add(u);
    if (my !== seq) return;
    const viaUrl = s.useUrls ? all.filter(p => !matchImages(p, index).length && p.urls.some(u => !bad.has(u))).length : 0;
    const noPrice = all.filter(p => p.variants.every(v => priceOf(v, s) == null)).length;
    summary.replaceChildren(tiles([{ label: 'Products', value: all.length }, { label: 'PDF pages', value: pages.length }, { label: 'Sections', value: sections(all, s).filter(g => g.name).length }, { label: s.useUrls ? 'With file or link' : 'With picture', value: local + viaUrl }]));
    const bits = [];
    const missing = all.length - local - viaUrl;
    if (missing) bits.push(`${missing} without a picture. Name image files after the SKU or handle, or ${s.useUrls ? 'check the image links' : 'tick Use image links'}.`);
    if (noPrice) bits.push(`${noPrice} without a price, shown as "Price on request".`);
    if (skipped) bits.push(`${skipped} draft or archived product${skipped === 1 ? '' : 's'} left out.`);
    if (products.length > MAX_PRODUCTS) bits.push(`Only the first ${MAX_PRODUCTS} products are used. Split larger ranges into several catalogs.`);
    if (s.useUrls) { const failed = bad.size; if (failed) bits.push(`${failed} image link(s) could not be loaded because the host blocks it or the link is broken. Upload those pictures instead.`); }
    if (my !== seq) return;
    note.textContent = bits.join(' ');
    status.textContent = `Preview updated. ${pages.length} pages.`;
  }
  const later = debounce(() => draw().catch(e => { console.warn(e); status.textContent = 'The preview could not be drawn. Check your file and pictures.'; }), 220);
  const changed = () => { stamp++; save(); later(); };

  // ---- controls ----
  const T = (key, label, o = {}) => { const c = field({ label, value: s[key], ...o }); c.input.addEventListener('input', () => { s[key] = c.get(); changed(); }); return c.el; };
  const A = (key, label, o = {}) => { const c = textarea({ label, value: s[key], rows: 2, ...o }); c.input.addEventListener('input', () => { s[key] = c.get(); changed(); }); return c.el; };
  const S = (key, label, choices, after) => { const c = select({ label, value: s[key], choices }); c.input.addEventListener('change', () => { s[key] = c.get(); if (after) after(); changed(); }); return c.el; };
  const G = (key, label, choices, after) => seg({ label, value: s[key], choices, onInput: v => { s[key] = v; if (after) after(); changed(); } }).el;
  const C = (key, label) => check({ label, value: s[key], onInput: v => { s[key] = v; changed(); } }).el;

  // images
  const imgCount = h('p', { class: 'help', role: 'status' });
  const imgClear = h('button', { class: 'btn btn-text', type: 'button', onclick: () => { images = images.filter(i => i.name.startsWith('manual-')); bitmaps.clear(); persist(); countImages(); changed(); } }, 'Remove pictures');
  const countImages = () => { const n = images.filter(i => !i.name.startsWith('manual-')).length; imgCount.textContent = n ? `${n} picture${n === 1 ? '' : 's'} added.` : 'No pictures added yet.'; imgClear.hidden = !n; };
  const shrink = async file => {
    const c = await readImage(file, 1100), g = c.getContext('2d');
    g.globalCompositeOperation = 'destination-over'; g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
    return toBlob(c, 'image/jpeg', 0.88);
  };
  async function addImages(list) {
    let bad = 0, n = 0;
    for (const f of list) {
      try {
        const item = { name: f.name, blob: await shrink(f) };
        images = images.filter(i => i.name !== f.name); images.push(item); bitmaps.delete(f.name); n++;
        if (n % 10 === 0) imgCount.textContent = `Adding pictures: ${n} of ${list.length}…`;
      } catch (e) { bad++; }
    }
    persist(); countImages(); changed();
    announce(`${n} picture${n === 1 ? '' : 's'} added.${bad ? ` ${bad} file(s) were not usable images. Use JPG, PNG or WebP.` : ''}`);
    if (bad) imgCount.textContent += ` ${bad} file(s) skipped: use JPG, PNG or WebP under 25 MB.`;
  }

  // CSV
  const csvInfo = h('p', { class: 'help', role: 'status' });
  const mapBox = h('div', { class: 'bz-2' });
  function drawMap() {
    csvInfo.textContent = csv ? `${csv.name}: ${csv.rows.length.toLocaleString('en-US')} rows.` : 'No CSV added yet.';
    mapWrap.hidden = !csv;
    if (!csv) return;
    const map = mapColumns(csv.headers, s.map);
    mapBox.replaceChildren(...FIELDS.map(([k, label]) => {
      const c = select({ label, value: map[k], choices: [{ v: '', t: 'Not in file' }, ...csv.headers.map(x => ({ v: x, t: x }))] });
      c.input.addEventListener('change', () => { s.map[k] = c.get(); if (k === 'wholesale' && s.map[k]) { s.priceSource = 'column'; priceSeg.set('column'); syncMode(); } changed(); });
      return c.el;
    }));
  }
  const mapWrap = h('details', { class: 'prd-prob' }, h('summary', {}, h('span', { class: 'prd-code' }, 'Columns (matched automatically)')), mapBox);
  async function addCsv([file]) {
    if (!/\.(csv|tsv|txt)$/i.test(file.name)) { csvInfo.textContent = `${file.name} is not a CSV file. Export your products as CSV and try again.`; return; }
    if (file.size > 30 * 1024 * 1024) { csvInfo.textContent = 'That file is larger than 30 MB. Export a smaller set of products.'; return; }
    csvInfo.textContent = 'Reading the file…';
    const t = await parseTable(await file.text(), ticker());
    if (!t.headers.length || !t.rows.length) { csvInfo.textContent = 'That file has no data rows. It needs a header row and at least one product.'; return; }
    if (isSample) { images = []; bitmaps.clear(); isSample = false; }
    csv = { name: file.name, headers: t.headers, rows: t.rows }; s.map = {};
    const map = mapColumns(t.headers);
    s.priceSource = map.wholesale ? 'column' : 'percent'; priceSeg.set(s.priceSource); syncMode();
    persist(); drawMap(); countImages(); changed();
  }

  // manual
  const man = h('div', { class: 'prd-man' });
  const card = (m, n) => {
    const f = (key, label, o = {}) => { const c = field({ label, value: m[key], ...o }); c.input.addEventListener('input', () => { m[key] = c.get(); changed(); }); return c.el; };
    const file = h('input', { type: 'file', class: 'sr', accept: 'image/png,image/jpeg,image/webp', tabindex: '-1', 'aria-hidden': 'true' });
    const has = () => images.some(i => i.name === `manual-${m.id}`);
    const pick = h('button', { class: 'btn btn-quiet btn-sm', type: 'button', onclick: () => file.click() }, has() ? 'Change picture' : 'Add picture');
    file.addEventListener('change', async () => {
      if (!file.files[0]) return;
      try { const blob = await shrink(file.files[0]), name = `manual-${m.id}`; images = images.filter(i => i.name !== name); images.push({ name, blob }); bitmaps.delete(name); persist(); pick.textContent = 'Change picture'; changed(); announce('Picture added.'); }
      catch (e) { announce(e.message); }
    });
    return h('div', { class: 'prd-card', role: 'group', 'aria-label': 'Product ' + (n + 1) },
      h('div', { class: 'prd-card-h' }, h('span', {}, 'Product ' + (n + 1)), h('button', { class: 'iconbtn', type: 'button', 'aria-label': 'Remove product ' + (n + 1), disabled: s.manual.length === 1, onclick: () => { s.manual.splice(n, 1); drawManual(); changed(); announce('Product removed.'); } }, icon('trash', 'sm'))),
      h('div', { class: 'bz-2' }, f('name', 'Name'), f('type', 'Type or section')),
      h('div', { class: 'bz-3' }, f('sku', 'SKU'), f('retail', 'Retail price', { inputmode: 'decimal' }), f('wholesale', 'Wholesale', { inputmode: 'decimal' }), f('moq', 'MOQ', { inputmode: 'numeric' })),
      f('options', 'Options, separated by commas', { placeholder: 'Small, Medium, Large' }), f('desc', 'Short description'), dropAndLink(file, h('div', {}, h('div', { class: 'prd-filebtn' }, pick, file)), 'Drop a picture, or use a link'));
  };
  const drawManual = () => man.replaceChildren(...s.manual.map(card));
  const addProduct = h('button', { class: 'btn btn-quiet btn-sm', type: 'button', onclick: () => { if (s.manual.length >= 150) return; s.manual.push(NEW(Math.max(0, ...s.manual.map(m => m.id)) + 1)); drawManual(); changed(); man.lastChild.querySelector('input').focus(); } }, '+ Add product');

  const csvBox = h('div', { class: 'bz-form' }, fileDrop({ title: 'Add your product CSV', hint: 'A Shopify product export works as it is. Any other CSV can be matched by column.', accept: '.csv,.tsv,.txt,text/csv', button: 'Choose CSV', onFiles: addCsv }), csvInfo, mapWrap, C('includeDrafts', 'Include draft and archived products'));
  const manBox = h('div', { class: 'bz-form' }, man, h('div', {}, addProduct));
  const syncSource = () => { csvBox.hidden = s.source !== 'csv'; manBox.hidden = s.source !== 'manual'; };

  // pricing
  const priceSeg = seg({ label: 'Wholesale price from', value: s.priceSource, choices: [{ v: 'percent', t: 'Percent off retail' }, { v: 'column', t: 'My wholesale prices', d: 'Products without one use the percent off retail.' }], onInput: v => { s.priceSource = v; syncMode(); changed(); } });
  const wholesaleBox = h('div', { class: 'bz-form' }, priceSeg.el,
    h('div', { class: 'bz-3' }, T('discount', 'Percent off retail', { inputmode: 'decimal' }), S('round', 'Round to', [{ v: '0.01', t: 'Cents' }, { v: '0.5', t: 'Nearest 0.50' }, { v: '1', t: 'Whole amount' }]), T('moq', 'Default MOQ', { inputmode: 'numeric', placeholder: 'e.g. 6' })),
    h('div', { class: 'prd-checks' }, C('showRrp', 'Show RRP'), C('showMoq', 'Show MOQ')));
  const wholesaleTerms = h('div', { class: 'bz-form' }, h('div', { class: 'bz-2' }, T('minOrder', 'Minimum order', { placeholder: 'e.g. 250.00 per order' }), T('payment', 'Payment terms', { placeholder: 'e.g. 50% deposit' })), T('leadTime', 'Lead time and shipping', { placeholder: 'e.g. Ships in 2 weeks' }));
  const syncMode = () => { wholesaleBox.hidden = wholesaleTerms.hidden = s.mode !== 'wholesale'; };

  // look
  const layouts = h('div', { class: 'prd-layouts', role: 'group', 'aria-label': 'Page layout' }, LAYOUTS.map(l => {
    const b = h('button', { class: 'bz-preset', type: 'button', 'aria-pressed': String(s.layout === l.v), onclick: () => { s.layout = l.v; layouts.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(x === b))); changed(); } }, l.t, h('span', {}, l.d));
    return b;
  }));
  const custom = h('input', { type: 'color', value: s.accent, 'aria-label': 'Custom brand color' });
  const swatches = h('div', { class: 'prd-color', role: 'group', 'aria-label': 'Brand color' }, ACCENTS.map(([c, name]) => h('button', { class: 'bz-sw', type: 'button', style: `--c:${c}`, 'aria-label': name, 'data-c': c, onclick: () => setAccent(c) })), custom);
  const setAccent = c => { s.accent = c; custom.value = c; swatches.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.c.toLowerCase() === c.toLowerCase()))); changed(); };
  custom.addEventListener('input', () => setAccent(custom.value));

  const logoIn = h('input', { type: 'file', class: 'sr', accept: 'image/png,image/jpeg,image/webp', tabindex: '-1', 'aria-hidden': 'true' });
  const logoBtn = h('button', { class: 'btn btn-quiet btn-sm', type: 'button', onclick: () => logoIn.click() }, 'Choose logo');
  const logoX = h('button', { class: 'btn btn-text', type: 'button', onclick: () => { s.logo = ''; logo = null; logoX.hidden = true; changed(); } }, 'Remove logo');
  const useLogo = src => new Promise(res => { const im = new Image(); im.onload = () => { logo = im; logoX.hidden = false; res(); }; im.onerror = () => res(); im.src = src; });
  logoIn.addEventListener('change', async () => { try { const c = await readImage(logoIn.files[0], 600); s.logo = c.toDataURL('image/png'); await useLogo(s.logo); changed(); announce('Logo added.'); } catch (e) { announce(e.message); } logoIn.value = ''; });
  logoX.hidden = true;

  // ---- export ----
  async function build() {
    compute();
    if (!products.length) throw userError(s.source === 'csv' ? 'Upload a product CSV, or load the sample, before you export.' : 'Add at least one product name before you export.');
    const tick = ticker(m => { status.textContent = m + '…'; });
    const pages = pagesOf(), size = paperSize(s), k = size.pt[0] / size.W;
    const { PDFDocument, rgb, PDFString } = await pdfLib();
    const doc = await PDFDocument.create();
    doc.setTitle(s.title || (s.mode === 'wholesale' ? 'Wholesale Line Sheet' : 'Product Catalog'));
    if (s.brand) doc.setAuthor(s.brand);
    const pics = await coverPics();
    const form = doc.getForm(), linkList = [], used = new Set();
    for (let i = 0; i < pages.length; i++) {
      const pg = pages[i];
      const shown = pg.kind === 'grid' ? pg.items : pg.kind === 'one' ? [pg.p] : pg.kind === 'list' ? pg.blocks.filter(b => b.p).map(b => b.p) : [];
      const get = await loadPictures(shown, pg.kind === 'one' ? 5 : 1);
      const r = render(pg, i, pages.length, s, get, { logo, coverPics: pics });
      const jpg = await doc.embedJpg(await (await toBlob(r.canvas, 'image/jpeg', 0.9)).arrayBuffer());
      const page = doc.addPage(size.pt);
      page.drawImage(jpg, { x: 0, y: 0, width: size.pt[0], height: size.pt[1] });
      r.canvas.width = r.canvas.height = 0;
      for (const f of r.fields) {
        let name = f.name; while (used.has(name)) name += '_'; used.add(name);
        const tf = form.createTextField(name);
        if (f.multi) tf.enableMultiline();
        tf.addToPage(page, { x: f.x * k, y: size.pt[1] - (f.y + f.h) * k, width: f.w * k, height: f.h * k, borderWidth: 0.6, borderColor: rgb(0.78, 0.8, 0.86), backgroundColor: rgb(0.965, 0.97, 0.99) });
        tf.setFontSize(9);
      }
      for (const l of r.links) linkList.push([page, l]);
      status.textContent = `Building page ${i + 1} of ${pages.length}…`;
      await tick();
    }
    for (const [page, l] of linkList) {
      const target = doc.getPage(l.to);
      page.node.addAnnot(doc.context.register(doc.context.obj({ Type: 'Annot', Subtype: 'Link', Rect: [l.x * k, size.pt[1] - (l.y + l.h) * k, (l.x + l.w) * k, size.pt[1] - l.y * k], Border: [0, 0, 0], Dest: [target.ref, 'Fit'] })));
    }
    const blob = new Blob([await doc.save()], { type: 'application/pdf' });
    const lost = s.useUrls ? (await Promise.all([...remote.values()])).filter(x => !x).length : 0;
    status.textContent = lost ? `Your catalog is ready. ${lost} image link(s) could not be loaded, so those products have no picture from the link.` : 'Your catalog is ready.';
    return { files: [{ name: (fileSafe([s.brand, s.title || (s.mode === 'wholesale' ? 'line-sheet' : 'catalog')].filter(Boolean).join(' ')) || 'catalog') + '.pdf', blob }] };
  }
  const exp = exporter(gate, { label: 'Export catalog PDF', sig: () => JSON.stringify([s, stamp, csv?.name, csv?.rows.length, images.map(i => [i.name, i.blob.size])]), build });

  async function useSample() {
    const d = await sampleData();
    csv = { name: 'sample-products.csv', headers: d.headers, rows: d.rows }; images = d.images; bitmaps.clear(); isSample = true;
    Object.assign(s, { source: 'csv', map: {}, priceSource: 'percent', brand: 'Northfield Studio', title: 'Autumn Collection', subtitle: 'Considered homeware, made in small batches', season: 'Autumn and Winter', moq: '6', minOrder: '250.00 per order', payment: 'Payment in full with first order', leadTime: 'Orders ship within 10 working days', contact: 'Northfield Studio\n14 Example Street, Portland\ntrade@example.com', terms: 'Prices exclude taxes and shipping. Stock is subject to availability.' });
    persist(); save();
    remount(); announce('Sample data loaded.');
    if (matchMedia('(max-width:900px)').matches) setTimeout(() => container.querySelector('.bz-side').scrollIntoView({ behavior: 'smooth' }), 500);
  }
  const remount = () => { seq++; container.replaceChildren(); mountCatalog(container, { slug, gate }); };
  const reset = async () => {
    if (!confirm('Clear the products, pictures and settings?')) return;
    await idbDel(slug); try { localStorage.removeItem('es-biz:' + slug); } catch (e) { /* ignore */ }
    remount();
  };

  container.replaceChildren(h('div', { class: 'bz-grid prd prd-cat' },
    h('div', { class: 'bz-form' },
      panel('1. Products', h('button', { class: 'btn btn-quiet prd-sample', type: 'button', onclick: useSample }, 'Load sample data'),
        G('source', 'Start from', [{ v: 'csv', t: 'CSV file' }, { v: 'manual', t: 'Type them in' }], () => { syncSource(); drawManual(); }), csvBox, manBox),
      panel('2. Pictures', fileDrop({ title: 'Add product pictures', hint: 'Name each file after the SKU or handle, for example mug-01.jpg. Add -2, -3 for extra views.', accept: 'image/png,image/jpeg,image/webp', multiple: true, button: 'Choose pictures', onFiles: addImages }), h('div', { class: 'prd-filebtn' }, imgCount, imgClear),
        C('useUrls', 'Use image links from the CSV'), h('p', { class: 'help' }, 'This asks the image host for each picture. Hosts that block it are skipped.')),
      panel('3. Catalog style', G('mode', 'Catalog for', [{ v: 'wholesale', t: 'Wholesale' }, { v: 'retail', t: 'Retail' }], syncMode), layouts,
        h('div', { class: 'opt lt-field' }, h('span', { class: 't' }, 'Brand color'), swatches),
        h('div', { class: 'bz-2' }, G('paper', 'Paper', [{ v: 'a4', t: 'A4' }, { v: 'letter', t: 'US Letter' }]), G('style', 'Headings', [{ v: 'modern', t: 'Modern' }, { v: 'editorial', t: 'Editorial' }]))),
      panel('4. Cover', h('div', { class: 'bz-2' }, T('brand', 'Brand name'), T('title', 'Catalog title', { placeholder: 'Wholesale Line Sheet' })), h('div', { class: 'bz-2' }, T('subtitle', 'Subtitle'), T('season', 'Season or date')),
        S('coverStyle', 'Cover pictures', [{ v: 'mosaic', t: 'Three product pictures' }, { v: 'single', t: 'One large picture' }, { v: 'plain', t: 'No picture' }]),
        dropAndLink(logoIn, h('div', { class: 'opt lt-field' }, h('span', { class: 't' }, 'Logo (optional)'), h('div', { class: 'prd-filebtn' }, logoBtn, logoX, logoIn)))),
      panel('5. Prices and layout', S('currency', 'Currency', CURRENCIES.map(c => ({ v: c, t: c }))), wholesaleBox,
        h('div', { class: 'bz-2' }, S('section', 'Group into sections by', [{ v: 'type', t: 'Product type' }, { v: 'collection', t: 'Collection' }, { v: 'vendor', t: 'Vendor' }, { v: 'none', t: 'No sections' }]), S('sort', 'Order products by', [{ v: 'file', t: 'File order' }, { v: 'name', t: 'Name' }, { v: 'price', t: 'Price, low to high' }])),
        h('div', { class: 'prd-checks' }, C('showSku', 'Show SKUs'), C('showOptions', 'Show options'), C('showDesc', 'Show descriptions'), C('toc', 'Table of contents'), C('orderForm', 'Fillable order form'), C('termsPage', 'Contact and terms page'))),
      panel('6. Contact and terms', A('contact', 'Contact details', { rows: 3, placeholder: 'Business name\nAddress\nEmail, phone' }), wholesaleTerms, A('terms', 'Terms or notes', { rows: 3 })),
      h('div', {}, h('button', { class: 'btn btn-text', type: 'button', onclick: reset }, 'Clear everything'))),
    h('div', { class: 'bz-side' }, h('section', { class: 'card panel bz-preview', 'aria-label': 'Preview' }, h('h2', {}, 'Preview'), stage, summary, note, status, exp,
      h('p', { class: 'help' }, 'One PDF with every page, clickable contents and an order form your buyer can type into.')))));

  setAccent(s.accent); stamp--; syncSource(); syncMode(); drawManual(); countImages(); drawMap();
  (async () => {
    const saved = await idbGet(slug);
    if (saved) { csv = saved.csv || csv; images = saved.images || images; isSample = !!saved.isSample; drawMap(); countImages(); drawManual(); }
    if (s.logo) await useLogo(s.logo);
    if (document.fonts) await document.fonts.load('700 32px "Schibsted Grotesk"').catch(() => {});
    await draw();
  })().catch(e => { console.warn(e); status.textContent = 'The preview could not be drawn. Clear everything and add your files again.'; });
}
