// Made-up sample exports, one per platform, with a few deliberate problems so the checks have something to show.
import { toCSV } from './lib.js';

const IMG = n => `https://example.com/images/${n}.jpg`;
const GOODS = [
  { n: 'Linen Apron', d: '<p style="color:#333">Stonewashed <strong>linen</strong> apron with two deep pockets.</p>', cat: ['Kitchen', 'Textiles'], tags: 'linen, apron', price: '38.00', sale: '32.00', qty: 24, w: '0.3', sizes: ['Oat', 'Charcoal'], opt: 'Color', sku: 'APR' },
  { n: 'Stoneware Mug', d: '<div class="x"><p>Hand glazed mug, 350 ml.</p><script>track()</script></div>', cat: ['Kitchen', 'Tableware'], tags: 'mug, ceramic', price: '18.00', sale: '', qty: 60, w: '0.4', sizes: [], sku: 'MUG-01' },
  { n: 'Oak Serving Board', d: '<p>Solid oak board finished with food safe oil.</p>', cat: ['Kitchen'], tags: 'oak, board', price: '54.00', sale: '', qty: 12, w: '1.2', sizes: [], sku: 'MUG-01' },
  { n: 'Beeswax Candle', d: '<p>Poured in small batches.</p>', cat: ['Home'], tags: 'candle', price: '', sale: '', qty: 0, w: '0.25', sizes: [], sku: '', noImg: true },
  { n: 'Wool Throw', d: '<p>Soft lambswool throw.</p>', cat: ['Home'], tags: 'wool, throw', price: '120.00', sale: '99.00', qty: 8, w: '1.1', sizes: ['Small', 'Large'], opt: 'Size', sku: 'THR' },
  { n: 'Brass Plant Mister', d: '<p>Polished brass mister for houseplants.</p>', cat: ['Home'], tags: 'brass, garden', price: '29.00', sale: '', qty: 31, w: '0.35', sizes: [], sku: 'MST-9' },
];
const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-');
const vsku = (p, s) => `${p.sku}-${s.slice(0, 3).toUpperCase()}`;
const imgs = p => (p.noImg ? [] : [IMG(slug(p.n) + '-1'), IMG(slug(p.n) + '-2')]);
const table = (head, objs) => toCSV([head, ...objs.map(o => head.map(k => o[k] ?? ''))]);

const PRODUCTS = {
  woo() {
    const head = ['ID', 'Type', 'SKU', 'Name', 'Published', 'Description', 'Sale price', 'Regular price', 'Categories', 'Tags', 'Images', 'Parent', 'Stock', 'Weight (kg)', 'Attribute 1 name', 'Attribute 1 value(s)'];
    const rows = [];
    GOODS.forEach((p, i) => {
      const id = 100 + i * 10, v = p.sizes.length;
      rows.push({ ID: id, Type: v ? 'variable' : 'simple', SKU: p.sku, Name: p.n, Published: 1, Description: p.d, 'Regular price': v ? '' : p.price, 'Sale price': v ? '' : p.sale, Categories: p.cat.join(' > '), Tags: p.tags, Images: imgs(p).join(', '), Stock: v ? '' : p.qty, 'Weight (kg)': p.w, 'Attribute 1 name': v ? p.opt : '', 'Attribute 1 value(s)': p.sizes.join(', ') });
      p.sizes.forEach((s, k) => rows.push({ ID: id + k + 1, Type: 'variation', SKU: vsku(p, s), Name: `${p.n} - ${s}`, Published: 1, 'Regular price': p.price, 'Sale price': p.sale, Parent: p.sku, Stock: Math.floor(p.qty / v), 'Weight (kg)': p.w, 'Attribute 1 name': p.opt, 'Attribute 1 value(s)': s }));
    });
    return table(head, rows);
  },
  etsy() {
    const head = ['TITLE', 'DESCRIPTION', 'PRICE', 'CURRENCY_CODE', 'QUANTITY', 'TAGS', 'MATERIALS', 'IMAGE1', 'IMAGE2', 'VARIATION 1 TYPE', 'VARIATION 1 NAME', 'VARIATION 1 VALUES', 'SKU'];
    return table(head, GOODS.map(p => ({ TITLE: p.n, DESCRIPTION: p.d.replace(/<script.*?<\/script>|<[^>]+>/g, ''), PRICE: p.price, CURRENCY_CODE: 'USD', QUANTITY: p.qty, TAGS: p.tags.replace(/, /g, ',').replace(/ /g, '_'), MATERIALS: 'natural', IMAGE1: imgs(p)[0], IMAGE2: imgs(p)[1], 'VARIATION 1 TYPE': p.sizes.length ? p.opt : '', 'VARIATION 1 NAME': p.sizes.length ? p.opt : '', 'VARIATION 1 VALUES': p.sizes.join(','), SKU: p.sizes.length ? p.sizes.map(s => vsku(p, s)).join(',') : p.sku })));
  },
  bigcommerce() {
    const head = ['Item Type', 'Product Name', 'Product Code/SKU', 'Brand Name', 'Product Description', 'Price', 'Sale Price', 'Product Weight', 'Category', 'Product Image URL - 1', 'Product Image URL - 2', 'Product Visible', 'Current Stock Level', 'Product URL'];
    const rows = [];
    for (const p of GOODS) {
      rows.push({ 'Item Type': 'Product', 'Product Name': p.n, 'Product Code/SKU': p.sku, 'Brand Name': 'Northfield', 'Product Description': p.d, Price: p.price, 'Sale Price': p.sale, 'Product Weight': p.w, Category: p.cat.join('/'), 'Product Image URL - 1': imgs(p)[0], 'Product Image URL - 2': imgs(p)[1], 'Product Visible': 'Y', 'Current Stock Level': p.qty, 'Product URL': `/${slug(p.n)}/` });
      for (const s of p.sizes) rows.push({ 'Item Type': 'SKU', 'Product Name': `[S]${p.opt}=${s}`, 'Product Code/SKU': vsku(p, s), 'Current Stock Level': Math.floor(p.qty / p.sizes.length) });
    }
    return table(head, rows);
  },
  squarespace() {
    const head = ['Product ID [Non Editable]', 'Product Type [Non Editable]', 'Product Page', 'Product URL', 'Title', 'Description', 'SKU', 'Option Name 1', 'Option Value 1', 'Price', 'Sale Price', 'On Sale', 'Stock', 'Categories', 'Tags', 'Weight', 'Visible', 'Hosted Image URLs'];
    const rows = [];
    GOODS.forEach((p, i) => (p.sizes.length ? p.sizes : ['']).forEach((s, k) => rows.push({ 'Product ID [Non Editable]': 'p' + i, 'Product Type [Non Editable]': 'PHYSICAL', 'Product Page': k ? '' : 'shop', 'Product URL': k ? '' : slug(p.n), Title: k ? '' : p.n, Description: k ? '' : p.d, SKU: s ? vsku(p, s) : p.sku, 'Option Name 1': s ? p.opt : '', 'Option Value 1': s, Price: p.price, 'Sale Price': p.sale, 'On Sale': p.sale ? 'Yes' : 'No', Stock: Math.floor(p.qty / (p.sizes.length || 1)), Categories: k ? '' : '/' + p.cat.join('/').toLowerCase(), Tags: k ? '' : p.tags, Weight: p.w, Visible: k ? '' : 'Yes', 'Hosted Image URLs': k ? '' : imgs(p).join(' ') })));
    return table(head, rows);
  },
  magento() {
    const head = ['sku', 'product_type', 'categories', 'name', 'description', 'weight', 'product_online', 'price', 'special_price', 'url_key', 'base_image', 'additional_images', 'qty', 'configurable_variations', 'configurable_variation_labels'];
    const rows = [];
    for (const p of GOODS) {
      const cats = 'Default Category/' + p.cat.join('/');
      for (const s of p.sizes) rows.push({ sku: vsku(p, s), product_type: 'simple', name: `${p.n}-${s}`, weight: p.w, price: p.price, special_price: p.sale, url_key: slug(`${p.n}-${s}`), qty: Math.floor(p.qty / p.sizes.length) });
      rows.push({ sku: p.sku || slug(p.n), product_type: p.sizes.length ? 'configurable' : 'simple', categories: cats, name: p.n, description: p.d, weight: p.w, product_online: 1, price: p.price, special_price: p.sale, url_key: slug(p.n), base_image: imgs(p)[0], additional_images: imgs(p).slice(1).join(','), qty: p.qty, configurable_variations: p.sizes.map(s => `sku=${vsku(p, s)},${p.opt.toLowerCase()}=${s}`).join('|'), configurable_variation_labels: p.sizes.length ? `${p.opt.toLowerCase()}=${p.opt}` : '' });
    }
    return table(head, rows);
  },
  wix() {
    const head = ['handleId', 'fieldType', 'name', 'description', 'productImageUrl', 'collection', 'sku', 'price', 'surcharge', 'visible', 'discountMode', 'discountValue', 'inventory', 'weight', 'productOptionName1', 'productOptionDescription1', 'brand'];
    const rows = [];
    GOODS.forEach((p, i) => {
      rows.push({ handleId: 'product_' + i, fieldType: 'Product', name: p.n, description: p.d, productImageUrl: imgs(p).join(';'), collection: p.cat.join(';'), sku: p.sizes.length ? '' : p.sku, price: p.price, visible: 'true', discountMode: 'AMOUNT', discountValue: p.sale ? Number(p.price) - Number(p.sale) : 0, inventory: p.qty, weight: p.w, productOptionName1: p.opt || '', productOptionDescription1: p.sizes.join(';'), brand: 'Northfield' });
      for (const s of p.sizes) rows.push({ handleId: 'product_' + i, fieldType: 'Variant', sku: vsku(p, s), surcharge: 0, visible: 'true', inventory: Math.floor(p.qty / p.sizes.length), weight: p.w, productOptionDescription1: s });
    });
    return table(head, rows);
  },
  generic() {
    const head = ['Product ID', 'Product Name', 'Details', 'Maker', 'Category', 'SKU', 'Unit Price', 'Stock', 'Size', 'Image', 'Link'];
    const rows = [];
    for (const p of GOODS) for (const s of p.sizes.length ? p.sizes : ['']) rows.push({ 'Product ID': slug(p.n), 'Product Name': p.n, Details: p.d, Maker: 'Northfield', Category: p.cat.join(' > '), SKU: s ? vsku(p, s) : p.sku, 'Unit Price': p.price, Stock: p.qty, Size: s, Image: imgs(p)[0], Link: `https://old.example.com/item/${slug(p.n)}` });
    return table(head, rows);
  },
};

const CUSTOMERS = table(['First Name', 'Last Name', 'Email', 'Billing Address 1', 'Billing City', 'Billing State', 'Billing Postcode', 'Billing Country', 'Phone', 'Accepts Marketing'], [
  { 'First Name': 'Ava', 'Last Name': 'Sample', Email: 'ava@example.com', 'Billing Address 1': '12 Orchard Row', 'Billing City': 'Portland', 'Billing State': 'Oregon', 'Billing Postcode': '97201', 'Billing Country': 'United States', Phone: '+1 503 555 0142', 'Accepts Marketing': 'yes' },
  { 'First Name': 'Ben', 'Last Name': 'Example', Email: 'ben@example.com', 'Billing Address 1': '4 Mill Lane', 'Billing City': 'Leeds', 'Billing Postcode': 'LS1 4AP', 'Billing Country': 'GB', 'Accepts Marketing': 'no' },
  { 'First Name': 'Cara', 'Last Name': 'Demo', Email: 'cara(at)example.com', 'Billing Country': 'US' },
  { 'First Name': 'Ava', 'Last Name': 'Sample', Email: 'ava@example.com' },
]);
const ORDERS = table(['Order ID', 'Order Date', 'Status', 'Order Total', 'Currency', 'Email', 'Quantity'], [
  { 'Order ID': 1001, 'Order Date': '2026-07-04', Status: 'completed', 'Order Total': '74.00', Currency: 'USD', Email: 'ava@example.com', Quantity: 2 },
  { 'Order ID': 1002, 'Order Date': '2026-08-19', Status: 'completed', 'Order Total': '54.00', Currency: 'USD', Email: 'ben@example.com', Quantity: 1 },
  { 'Order ID': 1003, 'Order Date': '2026-08-27', Status: 'refunded', 'Order Total': '18.00', Currency: 'USD', Email: 'ben@example.com', Quantity: 1 },
  { 'Order ID': 1004, 'Order Date': '2026-10-02', Status: 'completed', 'Order Total': '131.00', Currency: 'USD', Email: 'ava@example.com', Quantity: 3 },
]);

export const sample = platform => ({
  products: [{ name: `sample-${platform}-products.csv`, text: (PRODUCTS[platform] || PRODUCTS.woo)() }],
  customers: [{ name: 'sample-customers.csv', text: CUSTOMERS }],
  orders: [{ name: 'sample-orders.csv', text: ORDERS }],
});
