// Conversion engine for the store migration converter. No DOM. Long loops yield so large exports never freeze the page.
import { num, toCSV } from './lib.js';

// ---- cooperative scheduling ----
export function ticker(onProgress) {
  let last = performance.now();
  return async (label) => {
    if (performance.now() - last < 40) return;
    if (onProgress && label) onProgress(label);
    await new Promise(r => setTimeout(r, 0));
    last = performance.now();
  };
}

// ---- CSV reading (chunked) -> { headers, rows: string[][] } ----
export async function parseTable(text, tick) {
  const s = String(text).replace(/^\uFEFF/, '');
  const nl = s.indexOf('\n'), first = s.slice(0, nl < 0 ? s.length : nl);
  const delim = [',', ';', '\t'].map(d => [d, first.split(d).length]).sort((a, b) => b[1] - a[1])[0][0];
  const stop = delim === ',' ? /[,\r\n]/g : delim === ';' ? /[;\r\n]/g : /[\t\r\n]/g;
  const rows = []; let row = [], i = 0, n = 0;
  const len = s.length;
  while (i < len) {
    let cell = '';
    if (s[i] === '"') {
      i++;
      for (;;) {
        const q = s.indexOf('"', i);
        if (q < 0) { cell += s.slice(i); i = len; break; }
        cell += s.slice(i, q);
        if (s[q + 1] === '"') { cell += '"'; i = q + 2; continue; }
        i = q + 1; break;
      }
    }
    stop.lastIndex = i;
    const m = stop.exec(s), end = m ? m.index : len;
    cell += s.slice(i, end);
    row.push(cell);
    if (!m) { i = len; break; }
    i = end + 1;
    if (s[end] !== delim) {
      if (s[end] === '\r' && s[i] === '\n') i++;
      if (row.some(v => v.trim() !== '')) rows.push(row);
      row = [];
      if (++n % 500 === 0 && tick) await tick(`Reading rows: ${rows.length.toLocaleString('en-US')}`);
    } else if (i >= len) row.push('');
  }
  if (row.some(v => v.trim() !== '')) rows.push(row);
  const headers = (rows.shift() || []).map(h => h.trim());
  return { headers, rows };
}

// case-insensitive column access: get(row, 'Name', 'Title')
export function getter(headers) {
  const at = new Map();
  headers.forEach((h, i) => { const k = h.trim().toLowerCase(); if (!at.has(k)) at.set(k, i); });
  const col = (...names) => { for (const n of names) { const i = at.get(String(n).toLowerCase()); if (i !== undefined) return i; } return -1; };
  const get = (row, ...names) => {
    for (const n of names) { const i = at.get(String(n).toLowerCase()); if (i !== undefined) { const v = (row[i] ?? '').trim(); if (v !== '') return v; } }
    return '';
  };
  get.has = (...names) => col(...names) >= 0;
  return get;
}

export const PLATFORMS = [
  { v: 'woo', t: 'WooCommerce', how: 'In WordPress: Products, All Products, Export. Keep all columns. Customers and orders: WooCommerce, Analytics, then Download.' },
  { v: 'etsy', t: 'Etsy', how: 'In Shop Manager: Settings, Options, Download Data. Choose Currently for Sale Listings. Orders download from the same page.' },
  { v: 'bigcommerce', t: 'BigCommerce', how: 'In the control panel: Products, Export. The default and bulk edit templates both work.' },
  { v: 'squarespace', t: 'Squarespace', how: 'In the Products panel choose Export (all products). Customer profiles export from Contacts.' },
  { v: 'magento', t: 'Magento', how: 'In Admin: System, Data Transfer, Export. Entity type Products. Add your media base address in Settings so image links work.' },
  { v: 'wix', t: 'Wix', how: 'In the dashboard: Store Products, More actions, Export. Contacts export from the Contacts page.' },
  { v: 'generic', t: 'Other CSV', how: 'Upload any product CSV, then match its columns in the mapping panel.' },
];

export function detect(headers) {
  const g = getter(headers), has = g.has;
  if ((has('handle') && has('title') && has('variant price', 'body (html)')) || has('url handle')) return 'shopify';
  if (has('handleid') || (has('fieldtype') && has('name'))) return 'wix';
  if (has('variation 1 type') || (has('currency_code') && has('title'))) return 'etsy';
  if (has('product id [non editable]') || has('hosted image urls')) return 'squarespace';
  if (has('attribute_set_code') || (has('url_key') && has('sku') && has('product_type'))) return 'magento';
  if (has('item type') || (has('item') && has('inventory') && has('id'))) return 'bigcommerce';
  if (has('regular price') && has('name')) return 'woo';
  return 'generic';
}

export const DEFAULT_PATHS = {
  woo: ['/product/', '/product-category/'], etsy: ['', ''], bigcommerce: ['/', '/'], squarespace: ['/shop/p/', ''],
  magento: ['/', '/'], wix: ['/product-page/', '/category/'], generic: ['/products/', '/category/'],
};

export const MAP_FIELDS = [
  ['title', 'Title', 'title|name|product name|product title'], ['group', 'Product ID or handle (groups variants)', 'handle|product id|parent sku|slug|group'],
  ['desc', 'Description', 'description|body|body (html)|long description|details'], ['vendor', 'Vendor or brand', 'vendor|brand|manufacturer|maker|supplier'],
  ['type', 'Product type', 'type|product type'], ['category', 'Category or collection', 'category|categories|collection'], ['tags', 'Tags', 'tags|keywords'],
  ['sku', 'SKU', 'sku|item number|product code'], ['barcode', 'Barcode', 'barcode|upc|ean|gtin'], ['price', 'Price', 'price|regular price|unit price'],
  ['sale', 'Sale price', 'sale price|special price'], ['compare', 'Compare-at price', 'compare at price|compare-at price|msrp|rrp'], ['cost', 'Cost per item', 'cost|cost price|cost per item'],
  ['qty', 'Stock quantity', 'quantity|stock|qty|inventory'], ['weight', 'Weight', 'weight'], ['images', 'Image links', 'images|image|image url|image src|photo'],
  ['o1n', 'Option 1 name', 'option1 name|option name 1'], ['o1v', 'Option 1 value', 'option1 value|option value 1|size'],
  ['o2n', 'Option 2 name', 'option2 name|option name 2'], ['o2v', 'Option 2 value', 'option2 value|option value 2|color|colour'],
  ['o3n', 'Option 3 name', 'option3 name|option name 3'], ['o3v', 'Option 3 value', 'option3 value|option value 3'],
  ['seoTitle', 'SEO title', 'seo title|meta title'], ['seoDesc', 'SEO description', 'seo description|meta description'],
  ['url', 'Old product URL', 'url|product url|permalink|link'], ['status', 'Status or published', 'status|published|visible'],
];
export function autoMap(headers, saved = {}) {
  const low = headers.map(h => h.toLowerCase()), map = {};
  for (const [k, , alias] of MAP_FIELDS) {
    if (saved[k] !== undefined && (saved[k] === '' || headers.includes(saved[k]))) { map[k] = saved[k]; continue; }
    const hit = alias.split('|').map(a => low.indexOf(a)).find(i => i >= 0);
    map[k] = hit === undefined ? '' : headers[hit];
  }
  return map;
}

// ---- text cleanup ----
export const slugify = s => String(s || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/['\u2019]/g, '').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '').slice(0, 200).replace(/-+$/, '');
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '\u2013', mdash: '\u2014', rsquo: '\u2019', lsquo: '\u2018' };
export const unent = s => String(s || '').replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (m, e) => {
  if (e[0] === '#') { const c = e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10); return c > 0 && c < 0x110000 ? String.fromCodePoint(c) : m; }
  return ENT[e.toLowerCase()] ?? m;
});
const escText = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
export const plain = html => unent(String(html || '').replace(/<(br|\/p|\/li|\/h\d|\/div)\b[^>]*>/gi, ' ').replace(/<[^>]*>/g, '')).replace(/\s+/g, ' ').trim();
const KEEP = new Set('p br b strong i em u ul ol li h1 h2 h3 h4 h5 h6 a img table thead tbody tr th td blockquote hr sup sub'.split(' '));

export function cleanHtml(src, strip = true) {
  let s = String(src || '').replace(/\\r\\n|\\n/g, '\n').replace(/\r\n?/g, '\n').trim();
  const notes = [];
  if (!s) return { html: '', notes };
  if (!/<\/?[a-z][^>]*>/i.test(s)) {
    const html = s.split(/\n{2,}/).map(p => '<p>' + escText(unent(p.trim())).replace(/\n/g, '<br>') + '</p>').join('');
    return { html, notes };
  }
  const bad = /<(script|style|iframe|object|embed|form|noscript|svg)\b[\s\S]*?(<\/\1\s*>|$)/gi;
  if (bad.test(s)) { notes.push('scripts, styles, forms or embedded frames'); s = s.replace(bad, ''); }
  s = s.replace(/<!--[\s\S]*?-->/g, '');
  const shortcode = /\[\/?(?:vc_|et_pb_|fusion_|av_|caption|gallery|embed|video|audio|product|contact-form|elementor)[^\]]*\]/gi;
  if (shortcode.test(s)) { notes.push('page builder shortcodes'); s = s.replace(shortcode, ''); }
  if (strip) {
    let removed = false;
    s = s.replace(/<(\/?)([a-z][a-z0-9-]*)\b((?:"[^"]*"|'[^']*'|[^'">])*)>/gi, (m, close, name, attrs) => {
      const tag = name.toLowerCase();
      if (!KEEP.has(tag)) { removed = true; return tag === 'div' ? (close ? '<br>' : '') : ''; }
      if (close) return `</${tag}>`;
      const keep = [];
      const want = tag === 'a' ? ['href'] : tag === 'img' ? ['src', 'alt'] : tag === 'td' || tag === 'th' ? ['colspan', 'rowspan'] : [];
      for (const a of want) {
        const v = new RegExp('\\s' + a + '\\s*=\\s*(?:"([^"]*)"|\'([^\']*)\'|([^\\s>]+))', 'i').exec(attrs);
        if (v) { const val = v[1] ?? v[2] ?? v[3]; if (!/^\s*(javascript|data|vbscript):/i.test(unent(val))) keep.push(`${a}="${val.replace(/"/g, '&quot;')}"`); }
      }
      if (/\s(style|class|id)\s*=/i.test(attrs)) removed = true;
      return `<${tag}${keep.length ? ' ' + keep.join(' ') : ''}>`;
    });
    if (removed) notes.push('inline styles, classes or unsupported tags');
  } else s = s.replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '');
  return { html: s.replace(/<p>(\s|&nbsp;)*<\/p>/g, '').replace(/(<br>\s*){3,}/g, '<br><br>').replace(/^(\s|<br>)+|(\s|<br>)+$/g, ''), notes };
}

// ---- helpers shared by adapters ----
const list = (v, sep = ',') => String(v || '').split(sep).map(x => x.trim()).filter(Boolean);
const escList = v => String(v || '').replace(/\\,/g, '\u0001').split(',').map(x => x.replace(/\u0001/g, ',').trim()).filter(Boolean);
const price = v => (String(v ?? '').trim() === '' ? null : /\d/.test(v) ? num(v) : NaN);
const intQty = v => (String(v ?? '').trim() === '' || !/\d/.test(v) ? null : Math.round(num(v)));
export const pathOf = u => {
  let s = String(u || '').trim(); if (!s) return '';
  s = s.replace(/^https?:\/\/[^/]+/i, '').split('#')[0].split('?')[0];
  if (!s.startsWith('/')) s = '/' + s;
  return s.length > 1 ? s.replace(/\/+$/, '') || '/' : s;
};
const joinPath = (prefix, slug, suffix = '') => (prefix && slug ? pathOf('/' + String(prefix).replace(/^\/+|\/+$/g, '') + '/' + slug + suffix) : '');
const GRAMS = { kg: 1000, g: 1, lb: 453.59237, oz: 28.349523 };
const grams = (v, unit) => (/\d/.test(v || '') ? Math.round(num(v) * (GRAMS[unit] || 1000)) : null);
const blank = o => ({ title: '', handle: '', desc: '', vendor: '', type: '', tags: [], cats: [], status: '', options: [], variants: [], images: [], seoTitle: '', seoDesc: '', oldPath: '', ...o });
const variant = o => ({ vals: [], sku: '', price: null, compare: null, cost: null, grams: null, qty: null, barcode: '', image: '', ...o });
const addImage = (p, src, alt = '') => { if (src && !p.images.some(i => i.src === src)) p.images.push({ src, alt }); };
function priced(regular, sale, useSale) {
  const r = price(regular), s = price(sale);
  if (useSale && s != null && s > 0 && (r == null || s < r)) return { price: s, compare: r != null && r > 0 ? r : null };
  return { price: r ?? s, compare: null };
}

// ---- adapters: (table, ctx) -> products ----
const ADAPTERS = {
  async woo({ headers, rows }, ctx) {
    const g = getter(headers), out = [], byKey = new Map(), children = [];
    const wh = headers.find(h => /^weight \(/i.test(h)) || 'Weight';
    const unit = (/\((kg|lbs?|g|oz)\)/i.exec(wh)?.[1] || ctx.unit).toLowerCase().replace('lbs', 'lb');
    const attrs = [...new Set(headers.map(h => /^attribute (\d+) name$/i.exec(h)?.[1]).filter(Boolean))];
    const attrOf = r => attrs.map(n => ({ name: g(r, `Attribute ${n} name`), values: escList(g(r, `Attribute ${n} value(s)`)) })).filter(a => a.name);
    const images = r => escList(g(r, 'Images')).map(x => x.split(' ! ')[0].trim());
    for (const r of rows) {
      await ctx.tick('Reading WooCommerce products');
      const kind = g(r, 'Type').toLowerCase();
      if (/variation/.test(kind)) { children.push(r); continue; }
      const name = unent(g(r, 'Name'));
      const cats = escList(g(r, 'Categories')).map(c => c.split('>').map(x => unent(x.trim())).filter(Boolean)).filter(c => c.length);
      const pub = g(r, 'Published');
      const seo = v => (/%%|%[a-z_]+%/i.test(v) ? '' : v);
      const p = blank({
        title: name, desc: g(r, 'Description') || g(r, 'Short description'), cats, tags: escList(g(r, 'Tags')), vendor: g(r, 'Brands', 'Brand', 'Meta: _brand'),
        status: pub && pub !== '1' ? 'draft' : '', seoTitle: seo(g(r, 'Meta: _yoast_wpseo_title', 'Meta: rank_math_title')), seoDesc: seo(g(r, 'Meta: _yoast_wpseo_metadesc', 'Meta: rank_math_description')),
      });
      const slug = g(r, 'Slug') || slugify(name);
      p.handle = slugify(slug);
      p.oldPath = pathOf(g(r, 'Permalink', 'URL')) || joinPath(ctx.prefix, slug);
      images(r).forEach(src => addImage(p, src));
      p.attrs = attrOf(r);
      p.base = variant({ sku: g(r, 'SKU'), ...priced(g(r, 'Regular price'), g(r, 'Sale price'), ctx.useSale), qty: intQty(g(r, 'Stock')), grams: grams(g(r, wh), unit), barcode: g(r, 'GTIN, UPC, EAN, or ISBN', 'Meta: _gtin', 'Meta: _barcode') });
      p.variable = /variable/.test(kind);
      if (/grouped|external/.test(kind)) { ctx.issue('warn', 'Grouped or external products', name, `This is a "${kind}" product. Shopify has no direct equivalent, so it is imported as a draft.`); p.status = 'draft'; }
      out.push(p);
      if (g(r, 'SKU')) byKey.set(g(r, 'SKU'), p);
      if (g(r, 'ID')) byKey.set('id:' + g(r, 'ID'), p);
    }
    for (const r of children) {
      await ctx.tick('Joining variations to products');
      const parent = byKey.get(g(r, 'Parent'));
      if (!parent) { ctx.issue('error', 'Variations without a parent', g(r, 'Name') || g(r, 'SKU'), `Parent "${g(r, 'Parent') || 'blank'}" was not found in the file. Export variable products together with their variations.`); continue; }
      const own = attrOf(r), names = parent.attrs.map(a => a.name);
      own.forEach(a => { if (!names.includes(a.name)) { names.push(a.name); parent.attrs.push({ name: a.name, values: a.values }); } });
      let combos = [[]];
      for (const a of parent.attrs) {
        const hit = own.find(x => x.name === a.name);
        let vals = hit && hit.values.length ? [hit.values[0]] : a.values;
        if (!(hit && hit.values.length) && vals.length > 1) ctx.issue('warn', '"Any" variations expanded', parent.title, `A variation allowed any "${a.name}", so one Shopify variant was made for each value.`);
        if (!vals.length) vals = ['Default'];
        combos = combos.flatMap(c => vals.map(v => [...c, v])).slice(0, 2048);
      }
      const img = images(r)[0] || '';
      if (img) addImage(parent, img);
      for (const vals of combos) {
        const b = parent.base;
        const pr = priced(g(r, 'Regular price'), g(r, 'Sale price'), ctx.useSale);
        parent.variants.push(variant({ vals, sku: g(r, 'SKU'), price: pr.price, compare: pr.compare, qty: intQty(g(r, 'Stock')) ?? (b.qty ?? null), grams: grams(g(r, wh), unit) ?? b.grams, barcode: g(r, 'GTIN, UPC, EAN, or ISBN', 'Meta: _gtin'), image: img }));
      }
    }
    for (const p of out) {
      if (p.variants.length) p.options = p.attrs.map(a => a.name);
      else {
        const multi = p.attrs.filter(a => a.values.length > 1);
        if (p.variable && multi.length) ctx.issue('error', 'Variable products with no variations', p.title, 'No variation rows were found, so it has a single variant.');
        p.variants = [p.base];
      }
      p.unit = unit;
    }
    return out;
  },

  async etsy({ headers, rows }, ctx) {
    const g = getter(headers), out = [];
    for (const r of rows) {
      await ctx.tick('Reading Etsy listings');
      const title = unent(g(r, 'TITLE'));
      const p = blank({ title, desc: unent(g(r, 'DESCRIPTION')), tags: list(g(r, 'TAGS')).map(t => t.replace(/_/g, ' ')), vendor: '', unit: ctx.unit });
      p.handle = slugify(title).split('-').slice(0, 10).join('-');
      const mats = list(g(r, 'MATERIALS')).map(t => t.replace(/_/g, ' '));
      if (mats.length) p.desc += `\n\nMaterials: ${mats.join(', ')}`;
      for (let i = 1; i <= 20; i++) addImage(p, g(r, `IMAGE${i}`));
      const sets = [1, 2, 3].map(n => ({ name: g(r, `VARIATION ${n} NAME`) || g(r, `VARIATION ${n} TYPE`), values: list(g(r, `VARIATION ${n} VALUES`)) })).filter(s => s.name && s.values.length);
      const skus = list(g(r, 'SKU')), pr = price(g(r, 'PRICE')), qty = intQty(g(r, 'QUANTITY'));
      let combos = [[]];
      for (const s of sets) combos = combos.flatMap(c => s.values.map(v => [...c, unent(v)])).slice(0, 2048);
      p.options = sets.map(s => unent(s.name));
      p.variants = combos.map((vals, i) => variant({ vals, sku: skus.length === combos.length ? skus[i] : combos.length === 1 ? skus[0] || '' : '', price: pr, qty: combos.length === 1 ? qty : qty == null ? null : Math.floor(qty / combos.length) + (i < qty % combos.length ? 1 : 0) }));
      if (combos.length > 1) ctx.issue('warn', 'Etsy variation stock and prices', title, `Etsy exports one price and one total quantity per listing. Check the ${combos.length} variants: the quantity was split between them.`);
      if (combos.length > 1 && skus.length && skus.length !== combos.length) ctx.issue('warn', 'Variant SKUs not matched', title, `The listing has ${skus.length} SKU(s) for ${combos.length} variants, so variant SKUs were left blank.`);
      out.push(p);
    }
    return out;
  },

  async bigcommerce({ headers, rows }, ctx) {
    const g = getter(headers), out = []; let cur = null;
    const v3 = !g.has('Item Type');
    for (const r of rows) {
      await ctx.tick('Reading BigCommerce products');
      const kind = g(r, v3 ? 'Item' : 'Item Type').toLowerCase();
      if (kind === 'product') {
        const name = g(r, 'Product Name', 'Name');
        const p = blank({
          title: name, desc: g(r, 'Product Description', 'Description'), vendor: g(r, 'Brand Name', 'Brand', 'Brand + Name'),
          cats: list(g(r, 'Category', 'Categories'), ';').map(c => c.split('/').map(x => x.trim()).filter(Boolean)).filter(c => c.length && !/^\d+$/.test(c[0])),
          seoTitle: g(r, 'Page Title'), seoDesc: g(r, 'Meta Description'), tags: list(g(r, 'Search Keywords')),
          status: /^(n|no|false|0)$/i.test(g(r, 'Product Visible', 'Product Visible?', 'Is Visible')) ? 'draft' : '', unit: ctx.unit,
        });
        const url = g(r, 'Product URL');
        p.handle = slugify(pathOf(url).split('/').filter(Boolean).pop() || name);
        p.oldPath = url ? pathOf(url) : joinPath(ctx.prefix === '/' ? '' : ctx.prefix, p.handle) || '/' + p.handle;
        for (let i = 1; i <= 25; i++) addImage(p, g(r, `Product Image URL - ${i}`), g(r, `Product Image Description - ${i}`));
        list(g(r, 'Images'), '|').filter(x => /^https?:/i.test(x)).forEach(x => addImage(p, x));
        if (v3) addImage(p, g(r, 'Image URL (Import)', 'Image URL', 'Variant Image URL'));
        const reg = g(r, 'Price'), sale = g(r, 'Sale Price'), retail = price(g(r, 'Retail Price', 'MSRP'));
        const pr = priced(reg, num(sale) > 0 ? sale : '', ctx.useSale);
        if (pr.compare == null && retail > (pr.price || 0)) pr.compare = retail;
        p.base = variant({ sku: g(r, 'Product Code/SKU', 'SKU'), ...pr, cost: price(g(r, 'Cost Price', 'Cost')), qty: intQty(g(r, 'Current Stock Level', 'Current Stock', 'Inventory')), grams: grams(g(r, 'Product Weight', 'Weight'), ctx.unit), barcode: g(r, 'Product UPC/EAN', 'UPC/EAN') });
        out.push(p); cur = p;
      } else if (cur && (kind === 'sku' || kind === 'variant')) {
        const raw = g(r, 'Product Name', 'Name', 'Options'), opts = [];
        const re = v3 || /Value=/.test(g(r, 'Options')) ? /Name=([^|;]*)\|Value=([^|;]*)/g : /(?:\[[A-Z]+\])?([^,=[\]]+)=([^,]*)/g;
        const src = v3 ? g(r, 'Options') : raw;
        for (let m; (m = re.exec(src));) opts.push([m[1].trim(), m[2].split(':')[0].trim()]);
        if (!opts.length) { ctx.issue('warn', 'Variant rows without options', cur.title, `A variant row had no readable option values: "${raw.slice(0, 60)}".`); continue; }
        opts.forEach(([n]) => { if (!cur.options.includes(n)) cur.options.push(n); });
        const b = cur.base, own = price(g(r, 'Price'));
        cur.variants.push(variant({
          vals: cur.options.map(n => opts.find(o => o[0] === n)?.[1] || ''), sku: g(r, 'Product Code/SKU', 'SKU'),
          price: own > 0 ? own : b.price, compare: own > 0 ? null : b.compare, cost: price(g(r, 'Cost Price', 'Cost')) || b.cost,
          qty: intQty(g(r, 'Current Stock Level', 'Current Stock', 'Inventory')), grams: grams(g(r, 'Product Weight', 'Weight'), ctx.unit) || b.grams,
          barcode: g(r, 'Product UPC/EAN', 'UPC/EAN'), image: g(r, 'Product Image URL - 1', 'Variant Image URL'),
        }));
        const vi = cur.variants[cur.variants.length - 1].image; if (vi) addImage(cur, vi);
      } else if (cur && kind === 'image') addImage(cur, g(r, 'Image URL (Import)', 'Image URL'), g(r, 'Image Description'));
    }
    for (const p of out) if (!p.variants.length) p.variants = [p.base];
    return out;
  },

  async squarespace({ headers, rows }, ctx) {
    const g = getter(headers), out = []; let cur = null;
    for (const r of rows) {
      await ctx.tick('Reading Squarespace products');
      const title = g(r, 'Title'), pid = g(r, 'Product ID [Non Editable]');
      if (title && (!cur || !pid || pid !== cur.pid)) {
        const slug = g(r, 'Product URL'), page = g(r, 'Product Page');
        const p = blank({ pid, title, desc: g(r, 'Description'), tags: list(g(r, 'Tags')), cats: list(g(r, 'Categories')).map(c => c.split('/').map(x => x.trim()).filter(Boolean).map(x => (x === x.toLowerCase() ? x.replace(/-/g, ' ').replace(/(^|\s)\p{L}/gu, m => m.toUpperCase()) : x))), status: /^no$/i.test(g(r, 'Visible')) ? 'draft' : '', unit: ctx.unit });
        p.handle = slugify(slug || title);
        p.oldPath = slug ? (page ? joinPath(`${page}/p`, slug) : joinPath(ctx.prefix, slug)) : '';
        const t = g(r, 'Product Type [Non Editable]'); if (t && !/^physical$/i.test(t)) p.type = t.toLowerCase();
        out.push(p); cur = p;
      }
      if (!cur) continue;
      String(g(r, 'Hosted Image URLs')).split(/\s+/).filter(Boolean).forEach(x => addImage(cur, x));
      const opts = [1, 2, 3, 4, 5, 6].map(n => [g(r, `Option Name ${n}`), g(r, `Option Value ${n}`)]).filter(o => o[0] || o[1]);
      opts.forEach(([n]) => { if (n && !cur.options.includes(n)) cur.options.push(n); });
      const sale = /^yes$/i.test(g(r, 'On Sale')) ? g(r, 'Sale Price') : '';
      const stock = g(r, 'Stock');
      cur.variants.push(variant({ vals: cur.options.map(n => opts.find(o => o[0] === n)?.[1] || ''), sku: g(r, 'SKU'), ...priced(g(r, 'Price'), sale, ctx.useSale), qty: /unlimited/i.test(stock) ? null : intQty(stock), grams: grams(g(r, 'Weight'), ctx.unit) || null }));
    }
    return out;
  },

  async magento({ headers, rows }, ctx) {
    const g = getter(headers), out = [], bySku = new Map(), views = new Set();
    const media = String(ctx.imageBase || '').replace(/\/+$/, '');
    const img = v => (!v || v === 'no_selection' ? '' : /^https?:/i.test(v) ? v : media ? media + '/' + v.replace(/^\/+/, '') : v);
    for (const r of rows) {
      await ctx.tick('Reading Magento products');
      const sku = g(r, 'sku');
      if (!sku) { if (bySku.size) String(g(r, 'additional_images')).split(',').filter(Boolean).forEach(x => out.length && addImage(out[out.length - 1], img(x.trim()))); continue; }
      if (g(r, 'store_view_code')) { views.add(g(r, 'store_view_code')); continue; }
      const name = g(r, 'name'), key = g(r, 'url_key') || slugify(name);
      const cats = list(g(r, 'categories')).map(c => c.split('/').map(x => x.trim()).filter(x => x && !/^(default category|root catalog)$/i.test(x))).filter(c => c.length);
      const p = blank({ title: name || sku, desc: g(r, 'description') || g(r, 'short_description'), cats, seoTitle: g(r, 'meta_title'), seoDesc: g(r, 'meta_description'), tags: list(g(r, 'meta_keywords')), status: g(r, 'product_online') === '2' ? 'draft' : '', unit: ctx.unit });
      p.handle = slugify(key); p.sku = sku;
      p.oldPath = key ? pathOf('/' + key + ctx.suffix) : '';
      const extra = Object.fromEntries(String(g(r, 'additional_attributes')).split(/,(?=[a-z0-9_]+=)/i).map(kv => { const i = kv.indexOf('='); return [kv.slice(0, i), kv.slice(i + 1)]; }).filter(x => x[0]));
      p.vendor = extra.manufacturer || extra.brand || '';
      addImage(p, img(g(r, 'base_image')), g(r, 'base_image_label'));
      String(g(r, 'additional_images')).split(',').map(x => img(x.trim())).forEach(x => addImage(p, x));
      p.base = variant({ sku, ...priced(g(r, 'price'), g(r, 'special_price'), ctx.useSale), cost: price(g(r, 'cost')), qty: intQty(g(r, 'qty')), grams: grams(g(r, 'weight'), ctx.unit), barcode: extra.barcode || extra.upc || extra.ean || '' });
      p.kind = g(r, 'product_type').toLowerCase();
      p.conf = g(r, 'configurable_variations');
      p.labels = Object.fromEntries(list(g(r, 'configurable_variation_labels')).map(x => x.split('=')));
      p.extra = extra;
      bySku.set(sku, p); out.push(p);
    }
    const used = new Set();
    for (const p of out) {
      await ctx.tick('Joining configurable products');
      if (!p.conf) continue;
      for (const part of p.conf.split('|')) {
        const kv = Object.fromEntries(part.split(/,(?=[a-z0-9_]+=)/i).map(x => { const i = x.indexOf('='); return [x.slice(0, i).trim(), x.slice(i + 1).trim()]; }));
        const child = bySku.get(kv.sku);
        const codes = Object.keys(kv).filter(k => k && k !== 'sku');
        codes.forEach(c => { const label = p.labels[c] || c.replace(/_/g, ' ').replace(/^./, m => m.toUpperCase()); if (!p.options.includes(label)) p.options.push(label); });
        if (!child) { ctx.issue('error', 'Configurable variants missing from file', p.title, `SKU ${kv.sku || '(blank)'} is listed as a variant but has no row in the export.`); continue; }
        used.add(kv.sku);
        const b = child.base;
        p.variants.push({ ...b, vals: codes.map(c => kv[c]), price: b.price || p.base.price, image: child.images[0]?.src || '' });
        child.images.forEach(i => addImage(p, i.src, i.alt));
      }
    }
    if (views.size) ctx.issue('info', 'Store view translations skipped', '', `Rows for store views (${[...views].slice(0, 8).join(', ')}) were skipped. Only the default values were converted.`);
    const keep = out.filter(p => !used.has(p.sku));
    for (const p of keep) {
      if (!p.variants.length) p.variants = [p.base];
      if (p.kind === 'bundle' || p.kind === 'grouped') { ctx.issue('warn', 'Grouped or external products', p.title, `Magento "${p.kind}" products need a bundle app in Shopify. Imported as a draft.`); p.status = 'draft'; }
    }
    return keep;
  },

  async wix({ headers, rows }, ctx) {
    const g = getter(headers), out = []; let cur = null;
    const media = v => (/^https?:/i.test(v) ? v : 'https://static.wixstatic.com/media/' + v.replace(/^wix:image:\/\/v1\//, '').split('/')[0]);
    for (const r of rows) {
      await ctx.tick('Reading Wix products');
      const kind = g(r, 'fieldType').toLowerCase();
      if (kind === 'product' || (!kind && g(r, 'name'))) {
        const name = g(r, 'name');
        const p = blank({
          title: name, desc: g(r, 'description', 'plainDescription'), vendor: g(r, 'brand'), cats: list(g(r, 'collection', 'collections'), ';').map(c => [c]),
          status: /^(false|no|0)$/i.test(g(r, 'visible')) ? 'draft' : '', unit: ctx.unit,
        });
        p.handle = slugify(name);
        p.oldPath = joinPath(ctx.prefix, p.handle);
        list(g(r, 'productImageUrl', 'media'), ';').forEach(x => addImage(p, media(x)));
        const ribbon = g(r, 'ribbon'); if (ribbon) p.tags.push(ribbon);
        p.choices = [];
        for (let i = 1; i <= 6; i++) {
          const n = g(r, `productOptionName${i}`, `productOptionName[${i}]`);
          if (!n) continue;
          p.options.push(n);
          p.choices.push(list(g(r, `productOptionDescription${i}`, `productOptionChoices[${i}]`), ';').map(c => (/^(#|rgb)[^:]*:/i.test(c) ? c.slice(c.indexOf(':') + 1) : c)));
        }
        const full = price(g(r, 'price')), dv = num(g(r, 'discountValue')), mode = g(r, 'discountMode').toUpperCase(), strike = price(g(r, 'strikethroughPrice'));
        let pr = full, compare = strike > (full || 0) ? strike : null;
        if (ctx.useSale && dv > 0 && full > 0) { pr = Math.round((mode === 'PERCENT' ? full * (1 - dv / 100) : full - dv) * 100) / 100; compare = full; }
        const inv = g(r, 'inventory');
        p.base = variant({ sku: g(r, 'sku'), price: pr, compare, cost: price(g(r, 'cost')), qty: /^(instock|outofstock)$/i.test(inv) ? (/out/i.test(inv) ? 0 : null) : intQty(inv), grams: grams(g(r, 'weight'), ctx.unit), barcode: g(r, 'barcode') });
        out.push(p); cur = p;
      } else if (cur && kind === 'variant') {
        const vals = cur.options.map((n, i) => g(r, `productOptionDescription${i + 1}`, `productOptionChoices[${i + 1}]`).replace(/^(#|rgb)[^:]*:/i, ''));
        const sur = num(g(r, 'surcharge')), own = price(g(r, 'price')), b = cur.base, inv = g(r, 'inventory');
        const image = list(g(r, 'productImageUrl', 'media'), ';')[0];
        if (image) addImage(cur, media(image));
        cur.variants.push(variant({
          vals, sku: g(r, 'sku'), price: own ?? (b.price == null ? null : Math.round((b.price + sur) * 100) / 100), compare: b.compare == null ? null : Math.round((b.compare + sur) * 100) / 100,
          cost: price(g(r, 'cost')) ?? b.cost, qty: /^(instock|outofstock)$/i.test(inv) ? (/out/i.test(inv) ? 0 : null) : intQty(inv), grams: grams(g(r, 'weight'), ctx.unit) ?? b.grams, barcode: g(r, 'barcode'), image: image ? media(image) : '',
        }));
      } else if (cur && kind === 'media') addImage(cur, media(g(r, 'media')));
    }
    for (const p of out) {
      if (p.variants.length) continue;
      if (p.options.length) {
        let combos = [[]];
        for (const c of p.choices) combos = combos.flatMap(x => (c.length ? c : ['Default']).map(v => [...x, v])).slice(0, 2048);
        p.variants = combos.map(vals => ({ ...p.base, vals, sku: combos.length === 1 ? p.base.sku : '', qty: combos.length === 1 ? p.base.qty : null }));
        if (combos.length > 1) ctx.issue('warn', 'Options without variant rows', p.title, `No variant rows were exported, so ${combos.length} variants were built from the option choices. Check SKUs and stock.`);
      } else p.variants = [p.base];
    }
    return out;
  },

  async generic({ headers, rows }, ctx) {
    const g = getter(headers), m = ctx.map, out = [], by = new Map();
    const v = (r, k) => (m[k] ? g(r, m[k]) : '');
    if (!m.title && !m.group) { ctx.issue('error', 'Columns not mapped', '', 'Choose at least the Title column in the mapping panel.'); return out; }
    for (const r of rows) {
      await ctx.tick('Reading products');
      const title = v(r, 'title'), key = v(r, 'group') || title;
      if (!key) { ctx.issue('warn', 'Rows without a title', '', 'A row had no title or product ID and was skipped.'); continue; }
      let p = by.get(key);
      if (!p) {
        const st = v(r, 'status').toLowerCase();
        p = blank({
          title: title || key, desc: v(r, 'desc'), vendor: v(r, 'vendor'), type: v(r, 'type'), tags: list(v(r, 'tags').replace(/[;|]/g, ',')),
          cats: list(v(r, 'category').replace(/[;|]/g, ',')).map(c => c.split('>').map(x => x.trim()).filter(Boolean)),
          status: /^(draft|0|false|no|hidden|private)$/.test(st) ? 'draft' : /^archived$/.test(st) ? 'archived' : '', seoTitle: v(r, 'seoTitle'), seoDesc: v(r, 'seoDesc'), unit: ctx.unit,
        });
        p.handle = slugify(v(r, 'group') && /[a-z]/i.test(v(r, 'group')) ? v(r, 'group') : p.title);
        p.oldPath = v(r, 'url') ? pathOf(v(r, 'url')) : joinPath(ctx.prefix, p.handle);
        p.options = [1, 2, 3].filter(i => m[`o${i}v`]).map(i => v(r, `o${i}n`) || m[`o${i}v`].replace(/option ?\d ?value|value/i, '').trim() || `Option ${i}`);
        by.set(key, p); out.push(p);
      }
      String(v(r, 'images')).split(/[,;|\s]+/).filter(Boolean).forEach(x => addImage(p, x));
      const reg = v(r, 'price'), pr = priced(reg, v(r, 'sale'), ctx.useSale);
      if (price(v(r, 'compare')) > (pr.price || 0)) pr.compare = price(v(r, 'compare'));
      const vals = [1, 2, 3].filter(i => m[`o${i}v`]).map(i => v(r, `o${i}v`));
      if (p.variants.length && !vals.some(Boolean) && !v(r, 'sku') && !reg) continue;
      p.variants.push(variant({ vals, sku: v(r, 'sku'), ...pr, cost: price(v(r, 'cost')), qty: intQty(v(r, 'qty')), grams: grams(v(r, 'weight'), ctx.unit), barcode: v(r, 'barcode'), image: p.options.length ? String(v(r, 'images')).split(/[,;|\s]+/)[0] || '' : '' }));
    }
    for (const p of out) {
      if (!p.variants.length) p.variants = [variant()];
      const used = p.options.map((_, i) => p.variants.some(x => x.vals[i]));
      p.options = p.options.filter((_, i) => used[i]);
      p.variants.forEach(x => { x.vals = x.vals.filter((_, i) => used[i]); });
      if (!p.options.length && p.variants.length > 1) { p.options = ['Variant']; p.variants.forEach((x, i) => { x.vals = [x.sku || `Variant ${i + 1}`]; }); ctx.issue('warn', 'Variants without option names', p.title, 'Rows shared one product ID but had no option columns. SKU was used as the option value.'); }
    }
    return out;
  },
};
// ---- normalize, check and build collections and redirects ----
const badPrefix = /^\/(apps?|application|cart|carts|orders|services|shop$|a|community|tools)(\/|$)|^\/(products|collections|collections\/all|collections\/vendors|collections\/types)$/i;

export async function convert(platform, tables, o, onProgress) {
  const tick = ticker(onProgress), issues = [];
  const issue = (sev, code, item, detail) => issues.push({ sev, code, item: String(item || '').slice(0, 120), detail });
  const ctx = { tick, issue, unit: o.unit, useSale: o.useSale, map: o.map, prefix: o.prefix, suffix: o.suffix, imageBase: o.imageBase };
  let products = [];
  const need = { woo: ['name'], etsy: ['title'], bigcommerce: ['item type', 'item'], squarespace: ['title'], magento: ['sku'], wix: ['fieldtype', 'name'] }[platform];
  for (const t of tables) {
    if (need && !getter(t.headers).has(...need)) { issue('error', 'File not recognised', '', `A product file has no "${need[0]}" column, so it was skipped. Pick the right platform, or choose Other CSV and map the columns.`); continue; }
    products = products.concat(await ADAPTERS[platform](t, ctx));
  }

  const handles = new Set(), skus = new Map(), cols = new Map(), redirects = new Map();
  const leafCount = new Map();
  for (const p of products) for (const c of p.cats) for (let i = 1; i <= c.length; i++) { const full = c.slice(0, i).join('>'), leaf = slugify(c[i - 1]); if (!leafCount.has(leaf)) leafCount.set(leaf, new Set()); leafCount.get(leaf).add(full); }
  const addRedirect = (from, to) => {
    if (!from || from === '/' || from === to) return;
    if (badPrefix.test(from)) { issue('warn', 'Redirects Shopify will not accept', from, 'Shopify does not allow redirects from this path, so it was left out.'); return; }
    if (redirects.has(from) && redirects.get(from) !== to) { issue('warn', 'Two products shared one old URL', from, 'Only the first redirect was kept.'); return; }
    redirects.set(from, to);
  };
  const clip = (value, max, code, item) => { if (value.length <= max) return value; issue('warn', code, item, `Shortened from ${value.length} to ${max} characters.`); return value.slice(0, max - 1).replace(/\s+\S*$/, '') || value.slice(0, max); };

  let n = 0;
  for (const p of products) {
    await tick(`Checking products: ${(++n).toLocaleString('en-US')} of ${products.length.toLocaleString('en-US')}`);
    if (!p.title) { p.title = p.variants[0]?.sku || 'Untitled product'; issue('error', 'Products without a title', p.title, 'Shopify requires a title. Rename this product before importing.'); }
    p.title = clip(p.title.replace(/\s+/g, ' ').trim(), 255, 'Titles over 255 characters', p.title.slice(0, 60));
    let base = p.handle || slugify(p.title) || 'product', handle = base, k = 1;
    while (handles.has(handle)) handle = `${base}-${++k}`;
    if (k > 1) issue('warn', 'Duplicate URL handles', p.title, `"${base}" was already used, so this product became "${handle}".`);
    handles.add(handle); p.handle = handle;

    const c = cleanHtml(p.desc, o.clean); p.html = c.html;
    if (c.notes.length) issue('info', 'Descriptions cleaned', p.title, 'Removed ' + c.notes.join(', ') + '.');
    if (!p.html) issue('warn', 'Missing descriptions', p.title, 'No description text.');
    if (/<img\b[^>]*src="(?!https?:)/i.test(p.html)) issue('warn', 'Pictures inside descriptions', p.title, 'The description has an image with a relative address. Upload it to Shopify and update the link.');
    if (p.html.length > 512000) issue('warn', 'Very long descriptions', p.title, 'The description is over 512 KB and may be rejected.');

    if (!p.vendor) p.vendor = o.vendor;
    if (!p.type && o.typeFromCat && p.cats[0]) p.type = p.cats[0][p.cats[0].length - 1];
    if (!p.status) p.status = o.status;

    // options: Shopify allows three
    let keep = p.options.map((_, i) => i).filter(i => p.variants.some(v => v.vals[i]));
    let names = keep.map(i => p.options[i] || `Option ${i + 1}`);
    p.variants.forEach(v => { v.vals = keep.map(i => v.vals[i] || 'Default'); });
    if (names.length > 3) {
      issue('error', 'More than 3 options', p.title, `It has ${names.length} options (${names.join(', ')}). Options 3 onward were joined into one. Review this product.`);
      names = [names[0], names[1], names.slice(2).join(' / ')];
      p.variants.forEach(v => { v.vals = [v.vals[0], v.vals[1], v.vals.slice(2).join(' / ')]; });
    }
    p.options = names;
    if (!names.length && p.variants.length > 1) p.variants = p.variants.slice(0, 1);
    if (names.length) {
      const seen = new Set();
      p.variants = p.variants.filter(v => { const key = v.vals.join('\u0001').toLowerCase(); if (seen.has(key)) { issue('error', 'Repeated option combinations', p.title, `"${v.vals.join(' / ')}" appeared twice. The second copy was left out.`); return false; } seen.add(key); return true; });
    }
    if (p.variants.length > 2048) { issue('error', 'Too many variants', p.title, `${p.variants.length} variants. Shopify allows 2,048, so the rest were left out.`); p.variants.length = 2048; }

    for (const v of p.variants) {
      const label = p.title + (v.vals.length ? ` (${v.vals.join(' / ')})` : '');
      if (!v.sku && o.autoSku) v.sku = (handle.slice(0, 24) + (v.vals.length ? '-' + slugify(v.vals.join('-')).slice(0, 20) : '')).toUpperCase();
      if (!v.sku) issue('info', 'Missing SKUs', label, 'No SKU.');
      else { const key = v.sku.toLowerCase(); if (skus.has(key)) issue('warn', 'Duplicate SKUs', v.sku, `Used by "${skus.get(key)}" and "${label}".`); else skus.set(key, label); }
      if (v.price != null && !Number.isFinite(v.price)) { issue('error', 'Prices that are not numbers', label, 'The price could not be read.'); v.price = null; }
      if (v.price == null) issue('error', 'Missing prices', label, 'No price. Shopify would import it as 0.00.');
      else if (v.price <= 0) issue('warn', 'Zero or negative prices', label, `Price is ${v.price}.`);
      if (v.price < 0) v.price = 0;
      if (!Number.isFinite(v.compare) || v.compare <= (v.price || 0)) v.compare = null;
      if (v.qty < 0) { issue('warn', 'Negative stock', label, `Stock was ${v.qty}. Check it before importing.`); }
      if (v.image && !/^https?:\/\//i.test(v.image)) v.image = '';
    }

    const rel = p.images.filter(i => !/^https?:\/\//i.test(i.src));
    if (rel.length) issue('error', 'Image links Shopify cannot fetch', p.title, `"${rel[0].src.slice(0, 60)}" is not a full web address. ${platform === 'magento' ? 'Add your media base address in Settings.' : 'Images must start with https://.'}`);
    p.images = p.images.filter(i => /^https?:\/\//i.test(i.src));
    if (!p.images.length) issue('warn', 'Missing images', p.title, 'No usable image link.');
    if (p.images.length > 250) { issue('warn', 'Over 250 images', p.title, 'Shopify allows 250 images per product.'); p.images.length = 250; }
    p.images.forEach(i => { i.alt = (i.alt || (o.altFromTitle ? p.title : '')).slice(0, 512); if (/\s/.test(i.src)) i.src = i.src.replace(/\s/g, '%20'); });

    const catNames = [];
    for (const path of p.cats) for (let i = 1; i <= path.length; i++) {
      const leaf = path[i - 1], dup = leafCount.get(slugify(leaf))?.size > 1 && i > 1;
      const title = dup ? `${path[i - 2]} - ${leaf}` : leaf, h = slugify(title);
      if (!h) continue;
      let col = cols.get(h);
      if (!col) { col = { title, handle: h, count: 0, oldPath: '', path: path.slice(0, i) }; cols.set(h, col); }
      if (!catNames.includes(title)) { catNames.push(title); col.count++; }
    }
    p.collection = p.cats[0] ? catNames[p.cats[0].length - 1] || catNames[0] : '';
    let tags = [...p.tags, ...(o.catTags ? catNames : [])].map(t => unent(t).replace(/,/g, ' ').trim()).filter(Boolean);
    tags = [...new Map(tags.map(t => [t.toLowerCase(), t])).values()];
    if (tags.some(t => t.length > 255)) issue('warn', 'Tags over 255 characters', p.title, 'Long tags were shortened.');
    tags = tags.map(t => t.slice(0, 255));
    if (tags.length > 250) { issue('warn', 'Over 250 tags', p.title, 'Only the first 250 were kept.'); tags.length = 250; }
    p.tags = tags;

    p.seoTitle = clip(plain(p.seoTitle), 70, 'SEO titles over 70 characters', p.title);
    p.seoDesc = clip(plain(p.seoDesc) || (o.seoFill ? plain(p.html).slice(0, 155) : ''), 320, 'SEO descriptions over 320 characters', p.title);
    if (platform !== 'etsy') addRedirect(p.oldPath, '/products/' + p.handle);
  }

  const collections = [...cols.values()].sort((a, b) => a.title.localeCompare(b.title));
  if (o.catPrefix && ['woo', 'bigcommerce', 'magento', 'wix', 'generic'].includes(platform)) {
    for (const c of collections) {
      c.oldPath = joinPath(platform === 'bigcommerce' || platform === 'magento' ? '' : o.catPrefix, c.path.map(slugify).join('/'), platform === 'magento' ? o.suffix : '') || pathOf('/' + c.path.map(slugify).join('/') + (platform === 'magento' ? o.suffix : ''));
      addRedirect(c.oldPath, '/collections/' + c.handle);
    }
  }
  if (platform === 'etsy') issue('info', 'No redirects for Etsy', '', 'Etsy pages live on etsy.com, so they cannot redirect to your store. Add your new store link to your Etsy shop announcement instead.');
  return { products, collections, redirects: [...redirects], issues };
}

// ---- customers ----
const COUNTRY = { 'united states': 'US', 'united states of america': 'US', usa: 'US', 'united states (us)': 'US', 'united kingdom': 'GB', 'united kingdom (uk)': 'GB', uk: 'GB', 'great britain': 'GB', england: 'GB', scotland: 'GB', canada: 'CA', australia: 'AU', 'new zealand': 'NZ', germany: 'DE', france: 'FR', italy: 'IT', spain: 'ES', netherlands: 'NL', 'the netherlands': 'NL', belgium: 'BE', ireland: 'IE', sweden: 'SE', norway: 'NO', denmark: 'DK', finland: 'FI', switzerland: 'CH', austria: 'AT', poland: 'PL', portugal: 'PT', greece: 'GR', 'czech republic': 'CZ', czechia: 'CZ', hungary: 'HU', romania: 'RO', india: 'IN', pakistan: 'PK', bangladesh: 'BD', china: 'CN', japan: 'JP', 'south korea': 'KR', singapore: 'SG', malaysia: 'MY', indonesia: 'ID', philippines: 'PH', thailand: 'TH', vietnam: 'VN', 'hong kong': 'HK', 'united arab emirates': 'AE', uae: 'AE', 'saudi arabia': 'SA', qatar: 'QA', israel: 'IL', turkey: 'TR', 'south africa': 'ZA', nigeria: 'NG', kenya: 'KE', egypt: 'EG', brazil: 'BR', mexico: 'MX', argentina: 'AR', chile: 'CL', colombia: 'CO' };
const REGIONS = {
  US: 'alabama:AL,alaska:AK,arizona:AZ,arkansas:AR,california:CA,colorado:CO,connecticut:CT,delaware:DE,district of columbia:DC,florida:FL,georgia:GA,hawaii:HI,idaho:ID,illinois:IL,indiana:IN,iowa:IA,kansas:KS,kentucky:KY,louisiana:LA,maine:ME,maryland:MD,massachusetts:MA,michigan:MI,minnesota:MN,mississippi:MS,missouri:MO,montana:MT,nebraska:NE,nevada:NV,new hampshire:NH,new jersey:NJ,new mexico:NM,new york:NY,north carolina:NC,north dakota:ND,ohio:OH,oklahoma:OK,oregon:OR,pennsylvania:PA,rhode island:RI,south carolina:SC,south dakota:SD,tennessee:TN,texas:TX,utah:UT,vermont:VT,virginia:VA,washington:WA,west virginia:WV,wisconsin:WI,wyoming:WY',
  CA: 'alberta:AB,british columbia:BC,manitoba:MB,new brunswick:NB,newfoundland and labrador:NL,northwest territories:NT,nova scotia:NS,nunavut:NU,ontario:ON,prince edward island:PE,quebec:QC,saskatchewan:SK,yukon:YT',
};
const regionMap = Object.fromEntries(Object.entries(REGIONS).map(([c, s]) => [c, Object.fromEntries(s.split(',').map(x => x.split(':')))]));
const emailOk = e => /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(e);

function person(g, r) {
  const email = g(r, 'email', 'email address', 'billing_email', 'billing email', 'customer_email', 'customer email', 'email 1', 'user_email', 'buyer email').toLowerCase();
  let first = g(r, 'first name', 'firstname', 'billing_first_name', 'billing first name', 'first_name', 'customer_firstname', 'billing name first');
  let last = g(r, 'last name', 'lastname', 'billing_last_name', 'billing last name', 'last_name', 'customer_lastname');
  if (!first && !last) {
    const full = g(r, 'name', 'full name', 'customer name', 'billing name', 'shipping name', 'ship name', 'customer', 'display name').split(/\s+/).filter(Boolean);
    if (full.length) { first = full[0]; last = full.slice(1).join(' '); }
  }
  let country = g(r, 'default address country code', 'country code', 'billing_country', 'billing country', 'country', 'ship country', 'shipping country', 'address 1 - country', 'country / region', 'billing country/region');
  const cc = country.length === 2 ? country.toUpperCase() : COUNTRY[country.toLowerCase()] || '';
  let region = g(r, 'default address province code', 'province code', 'billing_state', 'billing state', 'state', 'province', 'region', 'ship state', 'shipping state', 'state/province', 'address 1 - state/region', 'billing province');
  if (cc && region.length > 3) region = regionMap[cc]?.[region.toLowerCase()] || region;
  return {
    email, first, last, countryRaw: country && !cc ? country : '', cc, region: region.replace(new RegExp(`^${cc}-`, 'i'), ''),
    company: g(r, 'company', 'billing_company', 'billing company', 'default address company'),
    address1: g(r, 'address1', 'address 1', 'default address address1', 'billing_address_1', 'billing address 1', 'address', 'street', 'street address', 'ship address1', 'shipping address 1', 'address 1 - street'),
    address2: g(r, 'address2', 'address 2', 'default address address2', 'billing_address_2', 'billing address 2', 'ship address2', 'shipping address 2'),
    city: g(r, 'city', 'default address city', 'billing_city', 'billing city', 'ship city', 'shipping city', 'address 1 - city'),
    zip: g(r, 'zip', 'postal code', 'postcode', 'zipcode', 'zip code', 'default address zip', 'billing_postcode', 'billing zip', 'ship zipcode', 'shipping zip', 'address 1 - zip', 'zip/post code'),
    phone: g(r, 'phone', 'phone number', 'billing_phone', 'billing phone', 'telephone', 'default address phone', 'phone 1', 'shipping phone'),
  };
}
const truthy = v => /^(yes|y|true|1|subscribed|subscribe)$/i.test(v.trim());

export async function readOrders(tables, onProgress) {
  const tick = ticker(onProgress), orders = new Map();
  let auto = 0;
  for (const { headers, rows } of tables) {
    const g = getter(headers);
    for (const r of rows) {
      await tick('Reading orders');
      const id = g(r, 'order id', 'order number', 'order #', 'order_number', 'order_id', 'increment_id', 'order', 'name', 'id') || `row-${++auto}`;
      let o = orders.get(id);
      const total = g(r, 'order total', 'total amount', 'grand total', 'grand_total', 'order_total', 'total', 'order value', 'total price', 'amount', 'net sales', 'n. revenue', 'n. revenue (formatted)');
      if (!o) {
        const when = g(r, 'order date', 'sale date', 'date', 'created at', 'created_at', 'date created', 'paid at', 'order date/time', 'date paid', 'purchase date');
        const iso = /^\s*(\d{4})-(\d\d)-(\d\d)/.exec(when), d = iso ? new Date(+iso[1], +iso[2] - 1, +iso[3]) : new Date(when);
        o = { id, date: Number.isNaN(+d) ? '' : `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`, total: num(total), status: g(r, 'order status', 'status', 'financial status'), currency: g(r, 'currency', 'order currency'), items: 0, person: person(g, r) };
        orders.set(id, o);
      } else if (!o.total && total) o.total = num(total);
      o.items += Math.max(0, Math.round(num(g(r, 'quantity', 'qty', 'item quantity', 'number of items', 'quantity ordered', 'lineitem quantity', 'items sold') || '1')));
    }
  }
  return [...orders.values()];
}
export const isDead = o => /cancel|refund|fail|trash|void/i.test(o.status);

export async function readCustomers(tables, orders, o, issues, onProgress) {
  const tick = ticker(onProgress), by = new Map(), phones = new Map();
  const issue = (sev, code, item, detail) => issues.push({ sev, code, item, detail });
  const stats = new Map();
  for (const x of orders) if (x.person.email && !isDead(x)) { const s = stats.get(x.person.email) || { n: 0, sum: 0 }; s.n++; s.sum += x.total; stats.set(x.person.email, s); }
  let row = 0;
  const add = c => {
    const key = c.email || c.phone.replace(/\D/g, '');
    if (!key) { issue('warn', 'Customers without email or phone', `${c.first} ${c.last}`.trim() || `Row ${row}`, 'Shopify needs an email or phone to match a customer. Skipped.'); return; }
    if (c.email && !emailOk(c.email)) { issue('error', 'Invalid email addresses', c.email, 'This address is not valid. Skipped.'); return; }
    const old = by.get(key);
    if (old) { if (old.listed && c.listed) issue('info', 'Duplicate customers merged', key, 'Listed more than once. The rows were merged.'); for (const k in c) if (!old[k] && c[k]) old[k] = c[k]; return; }
    by.set(key, c);
  };
  for (const { headers, rows } of tables) {
    const g = getter(headers);
    for (const r of rows) {
      await tick('Reading customers'); row++;
      const c = person(g, r);
      c.listed = true;
      c.accepts = truthy(g(r, 'accepts email marketing', 'accepts marketing', 'accepts_marketing', 'newsletter', 'is_subscribed', 'subscribed', 'email subscriber status', 'receive review/abandoned cart emails?'));
      c.tags = g(r, 'tags', 'labels', 'group', 'customer group', 'group_id');
      c.note = g(r, 'note', 'notes', 'customer note');
      c.orders = g(r, 'total orders', 'orders', 'order count', 'order_count'); c.spent = g(r, 'total spent', 'total spend', 'total_spent', 'lifetime sales');
      add(c);
    }
  }
  if (!tables.length && o.fromOrders) for (const x of orders) { row++; if (x.person.email || x.person.phone) add({ ...x.person, accepts: false, tags: '', note: '', orders: '', spent: '' }); }
  const out = [...by.values()];
  for (const c of out) {
    if (c.phone) { const d = c.phone.replace(/\D/g, ''); if (d.length > 6) { if (phones.has(d)) { issue('warn', 'Repeated phone numbers', c.email || c.phone, 'Shopify skips repeated phone numbers, so the phone was kept only on the first profile.'); c.phone = ''; } else phones.set(d, 1); } }
    if (c.countryRaw) issue('warn', 'Countries not recognised', c.email || c.first, `"${c.countryRaw}" has no country code here. Add the two letter code before importing.`);
    const s = stats.get(c.email);
    if (s) { c.orders = String(s.n); c.spent = s.sum.toFixed(2); }
    c.tags = [...new Set([...list(c.tags), o.custTag].filter(Boolean))].join(', ');
    if (o.historyNote && c.orders && num(c.orders) > 0) c.note = [c.note, `Previous store: ${c.orders} order(s)${c.spent ? `, ${num(c.spent).toFixed(2)} spent` : ''}.`].filter(Boolean).join(' ');
  }
  return out;
}
export const CUSTOMER_HEAD = ['First Name', 'Last Name', 'Email', 'Accepts Email Marketing', 'Default Address Company', 'Default Address Address1', 'Default Address Address2', 'Default Address City', 'Default Address Province Code', 'Default Address Country Code', 'Default Address Zip', 'Default Address Phone', 'Phone', 'Accepts SMS Marketing', 'Accepts WhatsApp Marketing', 'Total Spent', 'Total Orders', 'Note', 'Tax Exempt', 'Tags'];
export const customerRow = c => [c.first, c.last, c.email, c.accepts ? 'yes' : 'no', c.company, c.address1, c.address2, c.city, c.region, c.cc, c.zip, c.phone, c.phone, 'no', 'no', c.spent ? num(c.spent).toFixed(2) : '', c.orders, c.note, 'no', c.tags];

// ---- Shopify product rows ----
// [internal key, current column name, classic column name]
export const COLUMNS = [
  ['title', 'Title', 'Title'], ['handle', 'URL handle', 'Handle'], ['html', 'Description', 'Body (HTML)'], ['vendor', 'Vendor', 'Vendor'], ['cat', 'Product category', 'Product Category'], ['type', 'Type', 'Type'], ['tags', 'Tags', 'Tags'], ['collection', 'Collection', 'Collection'],
  ['published', 'Published on online store', 'Published'], ['status', 'Status', 'Status'], ['sku', 'SKU', 'Variant SKU'], ['barcode', 'Barcodes', 'Variant Barcode'],
  ['o1n', 'Option1 name', 'Option1 Name'], ['o1v', 'Option1 value', 'Option1 Value'], ['o2n', 'Option2 name', 'Option2 Name'], ['o2v', 'Option2 value', 'Option2 Value'], ['o3n', 'Option3 name', 'Option3 Name'], ['o3v', 'Option3 value', 'Option3 Value'],
  ['price', 'Price', 'Variant Price'], ['compare', 'Compare-at price', 'Variant Compare At Price'], ['cost', 'Cost per item', 'Cost per item'], ['tax', 'Charge tax', 'Variant Taxable'],
  ['tracker', 'Inventory tracker', 'Variant Inventory Tracker'], ['qty', 'Inventory quantity', 'Variant Inventory Qty'], ['policy', 'Continue selling when out of stock', 'Variant Inventory Policy'],
  ['grams', 'Weight value (grams)', 'Variant Grams'], ['unit', 'Weight unit for display', 'Variant Weight Unit'], ['ship', 'Requires shipping', 'Variant Requires Shipping'], ['service', 'Fulfillment service', 'Variant Fulfillment Service'],
  ['img', 'Product image URL', 'Image Src'], ['pos', 'Image position', 'Image Position'], ['alt', 'Image alt text', 'Image Alt Text'], ['vimg', 'Variant image URL', 'Variant Image'], ['gift', 'Gift card', 'Gift Card'],
  ['seoTitle', 'SEO title', 'SEO Title'], ['seoDesc', 'SEO description', 'SEO Description'],
];
export const headerRow = fmt => COLUMNS.map(c => c[fmt === 'classic' ? 2 : 1]);
const cash = v => (v == null ? '' : v.toFixed(2));

export function productRows(p, o) {
  const count = Math.max(p.variants.length, p.images.length, 1), rows = [];
  for (let i = 0; i < count; i++) {
    const r = { handle: p.handle }, v = p.variants[i], img = p.images[i];
    if (i === 0) Object.assign(r, { title: p.title, html: p.html, vendor: p.vendor, type: p.type, tags: p.tags.join(', '), collection: o.collectionCol ? p.collection : '', published: p.status === 'active' ? 'true' : 'false', status: p.status, gift: 'false', seoTitle: p.seoTitle, seoDesc: p.seoDesc });
    if (v) {
      if (i === 0) { r.o1n = p.options[0] || 'Title'; r.o2n = p.options[1] || ''; r.o3n = p.options[2] || ''; }
      r.o1v = v.vals[0] || 'Default Title'; r.o2v = v.vals[1] || ''; r.o3v = v.vals[2] || '';
      const tracked = o.track && v.qty != null;
      Object.assign(r, { sku: v.sku, barcode: v.barcode, price: cash(v.price), compare: cash(v.compare), cost: cash(Number.isFinite(v.cost) ? v.cost : null), tax: 'true', tracker: tracked ? 'shopify' : '', qty: tracked ? v.qty : '', policy: 'deny', grams: v.grams ?? '', unit: v.grams != null ? p.unit || o.unit : '', ship: 'true', service: 'manual', vimg: v.image });
    }
    if (img) { r.img = img.src; r.pos = i + 1; r.alt = img.alt; }
    rows.push(COLUMNS.map(c => r[c[0]] ?? ''));
  }
  return rows;
}

// Split into files under Shopify's import size limit, never splitting one product.
export async function csvParts(head, groups, onProgress, limit = 14e6) {
  const tick = ticker(onProgress), enc = new TextEncoder(), headLine = toCSV([head]), parts = [];
  let buf = [], size = 0;
  const flush = () => { if (buf.length) parts.push(new Blob(['\uFEFF', headLine, ...buf], { type: 'text/csv;charset=utf-8' })); buf = []; size = 0; };
  for (const make of groups) {
    await tick('Writing CSV files');
    const t = toCSV(make()), b = enc.encode(t).length;
    if (size + b > limit) flush();
    buf.push(t); size += b;
  }
  flush();
  return parts;
}
