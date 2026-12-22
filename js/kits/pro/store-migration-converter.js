// Store migration converter: exports from another platform -> Shopify import CSVs, redirects, collections and a report.
import { h, icon, announce, panel, field, select, check, debounce, store, exporter, userError, fileDrop, toCSV, csvBlob, zipBlob, tiles, report, num } from './lib.js';
import { PLATFORMS, DEFAULT_PATHS, MAP_FIELDS, autoMap, detect, parseTable, convert, readOrders, readCustomers, isDead, CUSTOMER_HEAD, customerRow, headerRow, productRows, csvParts, ticker } from './store-migration-converter-core.js';
import { sample } from './store-migration-converter-samples.js';
import { idbGet, idbSet, idbDel } from './store-migration-converter-idb.js';

const KINDS = [
  { k: 'products', label: 'Products', title: 'Add your product export', hint: 'CSV. Add several files if your store split the export. Up to 80 MB each.' },
  { k: 'customers', label: 'Customers', title: 'Customers (optional)', hint: 'Customer or contact export as CSV.' },
  { k: 'orders', label: 'Orders', title: 'Orders (optional)', hint: 'Order export as CSV, used for a history summary.' },
];
const BLANK = () => ({
  platform: 'woo', format: 'current', vendor: '', unit: 'kg', status: 'active', prefix: DEFAULT_PATHS.woo[0], catPrefix: DEFAULT_PATHS.woo[1], suffix: '.html', imageBase: '',
  useSale: true, clean: true, catTags: true, collectionCol: true, typeFromCat: true, track: true, autoSku: false, altFromTitle: true, seoFill: false, fromOrders: true, historyNote: true, custTag: 'migrated', map: {},
});
const SEV = { error: ['Fix before import', 0], warn: ['Check', 1], info: ['Good to know', 2] };
const CHECKLIST = [
  'Import into a new store or a test store first, and keep your old store running until the checks below pass.',
  'Compare the product CSV header row with a CSV exported from your own Shopify admin, in case Shopify has changed column names.',
  'Products, then Import, then upload each shopify-products file in order. Leave overwrite off on the first import.',
  'Open a few products: price, compare-at price, variants, stock, weight and every image.',
  'Create automated collections from the tags, or keep the ones the Collection column created. Use collections.csv as your list.',
  'Customers, then Import. Upload the customers files. Only send marketing to people who agreed to receive it.',
  'Online Store, Navigation, URL redirects, Import. Upload the redirects file after your products exist.',
  'Set up payments, shipping rates, taxes and policies. Tax and legal settings depend on your country, so check the current official rules.',
  'Place a test order, and check the confirmation email.',
  'Point your domain to Shopify, then open your old top pages and confirm each one redirects.',
  'Submit your new sitemap in Google Search Console and watch for 404 errors for a few weeks.',
  'Tell customers that passwords do not move between platforms and they will need to activate a new account.',
];
const n0 = v => Number(v).toLocaleString('en-US');

export function mountMigrate(container, { slug, gate }) {
  const s = store.load(slug, BLANK());
  let files = { products: [], customers: [], orders: [] };
  const cache = new WeakMap();
  let result = null, running = null, seq = 0, stamp = 0;

  const save = () => store.save(slug, s);
  const status = h('p', { class: 'bz-sum', role: 'status' });
  const out = h('div', { class: 'prd-out' });
  const fileList = h('div', { class: 'prd-files' });
  const mapBox = h('div', { class: 'bz-2' });
  const how = h('p', { class: 'help' });

  const parsed = async (f, tick) => { if (!cache.has(f)) cache.set(f, await parseTable(f.text, tick)); return cache.get(f); };

  async function process() {
    const my = ++seq;
    result = null;
    if (!files.products.length && !files.customers.length && !files.orders.length) { status.textContent = ''; renderResult(); return; }
    out.setAttribute('aria-busy', 'true');
    const say = m => { if (my === seq) status.textContent = m + '…'; };
    say('Reading your files');
    await new Promise(r => setTimeout(r, 30));
    try {
      const tick = ticker(say), tables = { products: [], customers: [], orders: [] };
      for (const k of Object.keys(tables)) for (const f of files[k]) tables[k].push(await parsed(f, tick));
      if (my !== seq) return;
      if (s.platform === 'generic' && tables.products.length) drawMap(tables.products[0].headers);
      const conv = await convert(s.platform, tables.products, { ...s, map: s.platform === 'generic' ? autoMap(tables.products[0]?.headers || [], s.map) : {} }, say);
      const orders = await readOrders(tables.orders, say);
      const customers = await readCustomers(tables.customers, orders, s, conv.issues, say);
      if (my !== seq) return;
      if (tables.products.length && !conv.products.length && !conv.issues.length) conv.issues.unshift({ sev: 'error', code: 'No products found', item: '', detail: `The product file did not match the ${PLATFORMS.find(p => p.v === s.platform).t} layout. Pick the right platform, or choose Other CSV and map the columns.` });
      result = { ...conv, orders, customers, variants: conv.products.reduce((a, p) => a + p.variants.length, 0), images: conv.products.reduce((a, p) => a + p.images.length, 0) };
      status.textContent = 'Conversion ready.';
      renderResult();
    } catch (e) {
      console.warn(e);
      if (my === seq) { status.textContent = 'We could not read that file. Save it as a UTF-8 CSV and add it again.'; renderResult(); }
    } finally { if (my === seq) out.removeAttribute('aria-busy'); }
  }
  const later = debounce(() => { running = process(); }, 250);
  const changed = () => { stamp++; save(); result = null; later(); };

  // ---- files ----
  const persist = () => idbSet(slug, { files });
  function drawFiles() {
    fileList.replaceChildren(...KINDS.flatMap(({ k, label }) => files[k].map((f, i) => h('div', { class: 'prd-file' },
      h('span', { class: 'prd-tag' }, label), h('span', { class: 'prd-name' }, f.name),
      h('button', { class: 'iconbtn', type: 'button', 'aria-label': 'Remove ' + f.name, onclick: () => { files[k].splice(i, 1); persist(); drawFiles(); changed(); announce('File removed.'); } }, icon('x', 'sm'))))));
  }
  async function addFiles(kind, list) {
    for (const file of list) {
      if (file.size > 80 * 1024 * 1024) { status.textContent = `${file.name} is larger than 80 MB. Export it in smaller parts and add them all.`; continue; }
      if (!/\.(csv|tsv|txt)$/i.test(file.name)) { status.textContent = `${file.name} is not a CSV file. In a spreadsheet, use Save as and choose CSV UTF-8.`; continue; }
      const text = await file.text();
      const nl = text.indexOf('\n');
      if (text.slice(0, 2) === 'PK' || nl < 0) { status.textContent = `${file.name} does not look like a CSV with a header row and data.`; continue; }
      if (files[kind].some(f => f.sample)) files = { products: [], customers: [], orders: [] };
      if (!files[kind].some(f => f.name === file.name && f.text === text)) files[kind].push({ name: file.name, text });
      if (kind === 'products') {
        const head = (await parseTable(text.slice(0, text.indexOf('\n', 0) + 1) + 'x')).headers;
        const found = detect(head);
        if (found === 'shopify') { files.products.pop(); status.textContent = `${file.name} is already in Shopify's format. Import it directly in your Shopify admin.`; continue; }
        if (found !== 'generic' && found !== s.platform) { setPlatform(found); announce(`Detected a ${PLATFORMS.find(p => p.v === found).t} export.`); }
      }
    }
    persist(); drawFiles(); changed();
  }

  // ---- settings ----
  const chips = h('div', { class: 'prd-chips', role: 'group', 'aria-label': 'Current platform' }, PLATFORMS.map(p => h('button', { class: 'bz-chip', type: 'button', 'data-v': p.v, onclick: () => { setPlatform(p.v); changed(); } }, p.t)));
  const inputs = {};
  const T = (key, label, o = {}) => { const c = field({ label, value: s[key], ...o }); inputs[key] = c; c.input.addEventListener('input', () => { s[key] = c.get(); changed(); }); return c.el; };
  const S = (key, label, choices) => { const c = select({ label, value: s[key], choices }); inputs[key] = c; c.input.addEventListener('change', () => { s[key] = c.get(); changed(); }); return c.el; };
  const C = (key, label) => check({ label, value: s[key], onInput: v => { s[key] = v; changed(); } }).el;

  const paths = h('div', { class: 'bz-2' }, T('prefix', 'Old product address starts with', { placeholder: '/product/', spellcheck: false }), T('catPrefix', 'Old category address starts with', { placeholder: 'Blank for no category redirects', spellcheck: false }));
  const magento = h('div', { class: 'bz-2' }, T('imageBase', 'Magento media base address', { placeholder: 'https://yourstore.com/media/catalog/product', type: 'url', spellcheck: false }), T('suffix', 'Magento URL suffix', { placeholder: '.html', spellcheck: false }));
  function setPlatform(v) {
    if (s.platform !== v) { s.platform = v; [s.prefix, s.catPrefix] = DEFAULT_PATHS[v]; inputs.prefix.set(s.prefix); inputs.catPrefix.set(s.catPrefix); save(); }
    chips.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === v)));
    how.textContent = PLATFORMS.find(p => p.v === v).how;
    magento.hidden = v !== 'magento'; paths.hidden = v === 'etsy' || v === 'squarespace'; mapPanel.hidden = v !== 'generic';
  }
  function drawMap(headers) {
    const map = autoMap(headers, s.map);
    if (mapBox.dataset.h === headers.join('|')) return;
    mapBox.dataset.h = headers.join('|');
    mapBox.replaceChildren(...MAP_FIELDS.map(([k, label]) => {
      const c = select({ label, value: map[k], choices: [{ v: '', t: 'Not in file' }, ...headers.map(x => ({ v: x, t: x }))] });
      c.input.addEventListener('change', () => { s.map[k] = c.get(); changed(); });
      return c.el;
    }));
  }
  const mapPanel = panel('Match your columns', h('p', { class: 'help' }, 'Rows that share a product ID or title become variants of one product.'), mapBox);

  // ---- results ----
  function grouped(issues) {
    const by = new Map();
    for (const i of issues) { let g = by.get(i.code); if (!g) by.set(i.code, g = { code: i.code, sev: i.sev, items: [] }); g.items.push(i); if (SEV[i.sev][1] < SEV[g.sev][1]) g.sev = i.sev; }
    return [...by.values()].sort((a, b) => SEV[a.sev][1] - SEV[b.sev][1] || b.items.length - a.items.length);
  }
  function renderResult() {
    if (!result) { out.replaceChildren(h('div', { class: 'bz-stage' }, h('div', { class: 'bz-holder' }, icon('file'), h('p', {}, 'Add an export or load the sample to see your counts, problems and first rows.')))); return; }
    const r = result;
    const counts = tiles([
      { label: 'Products', value: n0(r.products.length) }, { label: 'Variants', value: n0(r.variants) }, { label: 'Images', value: n0(r.images) },
      { label: 'Collections', value: n0(r.collections.length) }, { label: 'Redirects', value: n0(r.redirects.length) }, { label: 'Customers', value: n0(r.customers.length) }, { label: 'Orders', value: n0(r.orders.length) },
      { label: 'To fix', value: n0(r.issues.filter(i => i.sev === 'error').length), hint: `${n0(r.issues.filter(i => i.sev === 'warn').length)} to check` },
    ]);
    const probs = grouped(r.issues);
    const problems = h('div', { class: 'prd-probs' }, probs.length ? probs.map(g => h('details', { class: 'prd-prob ' + g.sev },
      h('summary', {}, h('span', { class: 'prd-sev' }, SEV[g.sev][0]), h('span', { class: 'prd-code' }, g.code), h('b', {}, n0(g.items.length))),
      h('ul', {}, g.items.slice(0, 3).map(i => h('li', {}, i.item ? h('strong', {}, i.item + ': ') : null, i.detail))),
      g.items.length > 3 ? h('p', { class: 'help' }, `${n0(g.items.length - 3)} more are listed in the export.`) : null)) : h('p', { class: 'lt-empty' }, 'No problems found.'));
    const rows = [];
    for (const p of r.products) { if (rows.length >= 5) break; p.variants.slice(0, 5 - rows.length).forEach((v, i) => rows.push([p.handle, i ? '' : p.title, v.vals.join(' / ') || 'Default Title', v.sku, v.price == null ? '' : v.price.toFixed(2), i ? '' : String(p.images.length)])); }
    const total = r.variants;
    const tbl = r.products.length ? h('div', {}, h('div', { class: 'tbl-wrap', tabindex: '0', role: 'region', 'aria-label': 'First rows of the product file' }, h('table', { class: 'dt' },
      h('thead', {}, h('tr', {}, ['Handle', 'Title', 'Option', 'SKU', 'Price', 'Images'].map(x => h('th', { scope: 'col' }, x)))),
      h('tbody', {}, rows.map(row => h('tr', {}, row.map(c => h('td', {}, c.length > 40 ? c.slice(0, 39) + '…' : c))))))),
      h('p', { class: 'help' }, `Showing ${rows.length} of ${n0(total)} variant rows. The full files are in the export.`)) : null;
    out.replaceChildren(...[counts, h('h3', {}, 'Problems found'), problems, tbl && h('h3', {}, 'Preview'), tbl].filter(Boolean));
  }

  // ---- export ----
  function reportPdf(r, names) {
    const pg = report({ accent: '#1B2342' });
    const platform = PLATFORMS.find(p => p.v === s.platform).t;
    pg.title('Store migration report', `${platform} to Shopify. Prepared ${new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}.`);
    pg.tiles([{ label: 'Products', value: n0(r.products.length) }, { label: 'Variants', value: n0(r.variants) }, { label: 'Images', value: n0(r.images) }, { label: 'Collections', value: n0(r.collections.length) }, { label: 'Redirects', value: n0(r.redirects.length) }, { label: 'Customers', value: n0(r.customers.length) }, { label: 'Orders', value: n0(r.orders.length) }, { label: 'Items to fix', value: n0(r.issues.filter(i => i.sev === 'error').length) }]);
    pg.heading('Files in this pack');
    pg.table([{ t: 'File', w: 2 }, { t: 'What it is for', w: 4 }], names);
    pg.heading('Problem summary');
    const probs = grouped(r.issues);
    if (probs.length) pg.table([{ t: 'Problem', w: 4 }, { t: 'Level', w: 1.6 }, { t: 'Count', w: 0.8, a: 'right' }], probs.map(g => [g.code, SEV[g.sev][0], n0(g.items.length)]));
    else pg.text('No problems were found.');
    let left = 400;
    const detail = [];
    for (const g of probs) { if (g.sev === 'info') continue; const take = g.items.slice(0, Math.min(left, 60)); left -= take.length; take.forEach(i => detail.push([g.code, i.item, i.detail])); if (left <= 0) break; }
    if (detail.length) {
      pg.heading('What to check');
      pg.table([{ t: 'Problem', w: 1.4 }, { t: 'Where', w: 1.6 }, { t: 'Detail', w: 3 }], detail, { size: 21 });
      pg.text('Long lists are shortened here. migration-problems.csv has every item.', { size: 23, color: pg.MUTED });
    }
    const live = r.orders.filter(o => !isDead(o));
    if (r.orders.length) {
      pg.heading('Order history summary');
      const months = new Map();
      for (const o of live) { const m = o.date.slice(0, 7) || 'No date'; const x = months.get(m) || [0, 0, 0]; x[0]++; x[1] += o.items; x[2] += o.total; months.set(m, x); }
      pg.text(`${n0(live.length)} orders counted, ${n0(r.orders.length - live.length)} cancelled, refunded or failed left out. Shopify has no CSV order import, so keep these files as your record.`);
      pg.table([{ t: 'Month', w: 2 }, { t: 'Orders', w: 1, a: 'right' }, { t: 'Items', w: 1, a: 'right' }, { t: 'Order value', w: 2, a: 'right' }], [...months].sort().slice(-36).map(([m, x]) => [m, n0(x[0]), n0(x[1]), x[2].toFixed(2)]));
    }
    pg.heading('Go-live checklist');
    CHECKLIST.forEach((t, i) => pg.text(`[  ]  ${i + 1}. ${t}`, { size: 25 }));
    pg.finish('Store migration report');
    return pg;
  }

  async function build() {
    if (running) await running;
    if (!result) await (running = process());
    const r = result;
    if (!r || (!r.products.length && !r.customers.length && !r.orders.length)) throw userError('Add a product export, or load the sample, before you export.');
    const list = [], names = [];
    const add = (name, blob, what) => { list.push({ name, blob }); names.push([name, what]); };
    const numbered = (base, parts, what) => parts.forEach((b, i) => add(`${base}${parts.length > 1 ? '-' + (i + 1) : ''}.csv`, b, what + (parts.length > 1 ? ` (part ${i + 1} of ${parts.length})` : '')));
    if (r.products.length) numbered('shopify-products', await csvParts(headerRow(s.format), r.products.map(p => () => productRows(p, s))), 'Shopify product import');
    if (r.customers.length) numbered('shopify-customers', await csvParts(CUSTOMER_HEAD, r.customers.map(c => () => [customerRow(c)])), 'Shopify customer import');
    if (r.redirects.length) add('shopify-redirects.csv', csvBlob([['Redirect from', 'Redirect to'], ...r.redirects]), 'URL redirect import');
    if (r.collections.length) add('collections.csv', csvBlob([['Collection title', 'Collection handle', 'Products', 'Automated condition', 'Old address'], ...r.collections.map(c => [c.title, c.handle, c.count, s.catTags ? `Product tag is equal to ${c.title.replace(/,/g, ' ')}` : '', c.oldPath])]), 'Your collection list');
    if (r.orders.length) add('orders-history.csv', csvBlob([['Order', 'Date', 'Status', 'Email', 'Items', 'Total', 'Currency'], ...r.orders.map(o => [o.id, o.date, o.status, o.person.email, o.items, o.total.toFixed(2), o.currency])]), 'Order record to keep');
    if (r.issues.length) add('migration-problems.csv', csvBlob([['Level', 'Problem', 'Where', 'Detail'], ...r.issues.map(i => [SEV[i.sev][0], i.code, i.item, i.detail])]), 'Every problem found');
    names.push(['migration-report.pdf', 'Summary, problems and go-live checklist']);
    await new Promise(res => setTimeout(res, 30));
    const pdf = await reportPdf(r, names).toPdf();
    list.push({ name: 'migration-report.pdf', blob: pdf });
    return { files: [{ name: 'shopify-migration-pack.zip', blob: await zipBlob(list) }] };
  }

  const exp = exporter(gate, { label: 'Export store pack', sig: () => JSON.stringify([s, stamp, KINDS.map(x => files[x.k].map(f => [f.name, f.text.length]))]), build });

  const drop = x => fileDrop({ title: x.title, hint: x.hint, accept: '.csv,.tsv,.txt,text/csv', multiple: true, button: x.k === 'products' ? 'Choose product CSV' : `Choose ${x.k} CSV`, onFiles: f => addFiles(x.k, f) });

  const useSample = async () => { files = sample(s.platform); Object.values(files).flat().forEach(f => { f.sample = true; }); persist(); drawFiles(); changed(); announce('Sample data loaded.'); if (matchMedia('(max-width:900px)').matches) setTimeout(() => container.querySelector('.bz-side').scrollIntoView({ behavior: 'smooth' }), 500); };
  const reset = async () => {
    if (!confirm('Remove all files and reset the settings?')) return;
    await idbDel(slug); try { localStorage.removeItem('es-biz:' + slug); } catch (e) { /* ignore */ }
    seq++; container.replaceChildren(); mountMigrate(container, { slug, gate });
  };

  container.replaceChildren(h('div', { class: 'bz-grid prd' },
    h('div', { class: 'bz-form' },
      panel('1. Where is your store now?', chips, how),
      panel('2. Add your export files', h('button', { class: 'btn btn-quiet prd-sample', type: 'button', onclick: useSample }, 'Load sample data'),
        drop(KINDS[0]), h('div', { class: 'bz-2 prd-opt' }, drop(KINDS[1]), drop(KINDS[2])), fileList),
      mapPanel,
      panel('3. Settings',
        h('div', { class: 'bz-2' }, T('vendor', 'Vendor when the file has none'), S('status', 'Product status', [{ v: 'active', t: 'Active' }, { v: 'draft', t: 'Draft (review first)' }])),
        h('div', { class: 'bz-2' }, S('unit', 'Weight unit in your files', [{ v: 'kg', t: 'Kilograms' }, { v: 'g', t: 'Grams' }, { v: 'lb', t: 'Pounds' }, { v: 'oz', t: 'Ounces' }]), S('format', 'Product column names', [{ v: 'current', t: 'Current (Title, URL handle)' }, { v: 'classic', t: 'Classic (Handle, Variant Price)' }])),
        paths, magento,
        h('div', { class: 'prd-checks' }, C('useSale', 'Use sale price, keep regular as compare-at'), C('clean', 'Clean up description HTML'), C('catTags', 'Add category names as tags'), C('collectionCol', 'Fill the Collection column'),
          C('typeFromCat', 'Use category as product type'), C('track', 'Track stock quantities'), C('altFromTitle', 'Use title as image alt text'), C('autoSku', 'Create SKUs where blank'), C('seoFill', 'Fill blank SEO descriptions'),
          C('fromOrders', 'Build customers from orders if no customer file'), C('historyNote', 'Add order history to customer notes')),
        T('custTag', 'Tag for imported customers')),
      h('div', {}, h('button', { class: 'btn btn-text', type: 'button', onclick: reset }, 'Clear everything'))),
    h('div', { class: 'bz-side' }, h('section', { class: 'card panel bz-preview', 'aria-label': 'Results' }, h('h2', {}, 'Your Shopify pack'), status, out, exp,
      h('p', { class: 'help' }, 'One zip with the Shopify import files, redirects, collection list, problem list and a PDF report. Files are converted in your browser.')))));
  setPlatform(s.platform);
  renderResult();
  idbGet(slug).then(saved => { if (saved?.files && !Object.values(files).some(a => a.length)) { files = saved.files; drawFiles(); running = process(); } });
}
