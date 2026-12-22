// Product data for the catalog maker: CSV -> products, price rules, image matching and drawn sample products.
import { num, canvasOf, toBlob } from './lib.js';

export const FIELDS = [
  ['name', 'Product name', ['title', 'name', 'product name', 'product title']],
  ['handle', 'Handle or product ID', ['url handle', 'handle', 'product id', 'parent sku']],
  ['sku', 'SKU', ['variant sku', 'sku', 'item number', 'product code']],
  ['retail', 'Retail price', ['variant price', 'price', 'retail price', 'rrp', 'msrp', 'unit price']],
  ['wholesale', 'Wholesale price', ['wholesale price', 'wholesale', 'trade price', 'price / wholesale', 'price / b2b', 'b2b price']],
  ['compare', 'Compare-at price', ['variant compare at price', 'compare-at price', 'compare at price']],
  ['moq', 'Minimum order quantity', ['moq', 'minimum order quantity', 'min qty', 'case pack', 'pack size']],
  ['type', 'Product type', ['type', 'product type', 'category']],
  ['collection', 'Collection', ['collection', 'collections']],
  ['vendor', 'Vendor or brand', ['vendor', 'brand']],
  ['desc', 'Description', ['body (html)', 'description']],
  ['image', 'Image link', ['image src', 'product image url', 'image url', 'image', 'images']],
];
export function mapColumns(headers, saved = {}) {
  const low = headers.map(h => h.toLowerCase()), map = {};
  for (const [k, , alias] of FIELDS) {
    if (saved[k] !== undefined && (saved[k] === '' || headers.includes(saved[k]))) { map[k] = saved[k]; continue; }
    const hit = alias.map(a => low.indexOf(a)).find(i => i >= 0);
    map[k] = hit === undefined ? '' : headers[hit];
  }
  return map;
}
const strip = s => String(s || '').replace(/<\/(p|li|h\d|div)>|<br\s*\/?>/gi, ' ').replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/\s+/g, ' ').trim();
const money = v => (/\d/.test(v || '') ? num(v) : null);
export const keyOf = s => String(s || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '');

export function productsFromCsv(headers, rows, map, includeDrafts) {
  const low = headers.map(h => h.toLowerCase());
  const at = n => low.indexOf(n);
  const col = k => (map[k] ? headers.indexOf(map[k]) : -1);
  const c = Object.fromEntries(FIELDS.map(([k]) => [k, col(k)]));
  const optCols = [1, 2, 3].map(i => [at(`option${i} name`), at(`option${i} value`)]);
  const statusAt = at('status'), pubAt = Math.max(at('published'), at('published on online store')), vimg = Math.max(at('variant image'), at('variant image url'));
  const by = new Map(), out = [];
  let last = null, skipped = 0;
  for (const r of rows) {
    const v = i => (i >= 0 ? String(r[i] ?? '').trim() : '');
    const name = v(c.name), handle = v(c.handle);
    const key = handle || name || (last ? last.key : '');
    if (!key) continue;
    let p = by.get(key);
    if (!p) {
      const st = v(statusAt).toLowerCase(), pub = v(pubAt).toLowerCase();
      p = { key, handle: keyOf(handle || name), name: name || handle, type: v(c.type), collection: v(c.collection), vendor: v(c.vendor), desc: strip(v(c.desc)), variants: [], urls: [], moq: '', optionNames: [], hidden: st === 'draft' || st === 'archived' || (!st && pub === 'false') };
      by.set(key, p);
      if (p.hidden && !includeDrafts) skipped++; else out.push(p);
      optCols.forEach(([n], i) => { p.optionNames[i] = v(n); });
    }
    last = p;
    for (const x of [v(c.image), v(vimg)]) for (const u of x.split(/[\s,;|]+/)) if (/^https?:\/\//i.test(u) && !p.urls.includes(u)) p.urls.push(u);
    const retail = money(v(c.retail)), wholesale = money(v(c.wholesale)), sku = v(c.sku);
    const values = optCols.map(([, vi]) => v(vi)).filter(x => x && x !== 'Default Title');
    if (retail == null && wholesale == null && !sku && !values.length) continue;
    p.variants.push({ sku, label: values.join(' / '), retail, wholesale, compare: money(v(c.compare)), moq: v(c.moq) });
    if (!p.moq) p.moq = v(c.moq);
  }
  for (const p of out) if (!p.variants.length) p.variants = [{ sku: '', label: '', retail: null, wholesale: null, compare: null, moq: '' }];
  return { products: out, skipped };
}

export function productsFromManual(list) {
  return list.filter(m => m.name.trim()).map(m => {
    const v = { sku: m.sku.trim(), label: '', retail: money(m.retail), wholesale: money(m.wholesale), compare: money(m.compare), moq: m.moq.trim() };
    const opts = m.options.split(',').map(x => x.trim()).filter(Boolean);
    return { key: 'manual-' + m.id, manual: m.id, handle: keyOf(m.name), name: m.name.trim(), type: m.type.trim(), collection: m.type.trim(), vendor: '', desc: m.desc.trim(), urls: [], moq: m.moq.trim(), variants: opts.length ? opts.map(o => ({ ...v, label: o })) : [v] };
  });
}

// ---- prices ----
export function priceOf(v, s) {
  if (s.mode === 'retail') return v.retail ?? v.wholesale;
  if (s.priceSource === 'column' && v.wholesale != null) return v.wholesale;
  if (v.retail == null) return v.wholesale;
  let p = v.retail * (1 - Math.min(95, Math.max(0, num(s.discount))) / 100);
  const step = Number(s.round) || 0.01;
  p = Math.round(p / step) * step;
  return Math.round(p * 100) / 100;
}
export const moqOf = (p, v, s) => String(v.moq || p.moq || s.moq || '').trim();

// ---- uploaded images matched by file name to SKU or handle ----
export function imageIndex(images) {
  const exact = new Map();
  for (const im of images) exact.set(keyOf(im.name.replace(/\.[^.]+$/, '')), im);
  return exact;
}
export function matchImages(p, index) {
  if (p.manual != null) { const own = index.get('manual-' + p.manual); if (own) return [own]; }
  const keys = [...new Set([p.handle, ...p.variants.map(v => keyOf(v.sku))].filter(Boolean))];
  const found = [];
  const add = im => { if (im && !found.includes(im)) found.push(im); };
  keys.forEach(k => add(index.get(k)));
  keys.forEach(k => { for (let i = 1; i <= 6; i++) add(index.get(`${k}-${i}`)); });
  return found;
}

// ---- sample products with drawn studio pictures ----
const SAMPLES = [
  ['Stoneware Mug', 'Tableware', 'MUG', 18, 'mug', '#C9704F', ['Terracotta', 'Sand'], 'Wheel thrown stoneware with a matte glaze. 350 ml.'],
  ['Ribbed Carafe', 'Tableware', 'CAR', 34, 'bottle', '#7C9A92', [], 'Mouth blown recycled glass with a ribbed body. 1 litre.'],
  ['Serving Bowl', 'Tableware', 'BWL', 42, 'bowl', '#D8C3A0', [], 'Wide, shallow bowl for salads and bread.'],
  ['Dinner Plate', 'Tableware', 'PLT', 22, 'plate', '#8C9BB5', ['Slate', 'Chalk'], 'Reactive glaze plate, 27 cm.'],
  ['Soy Wax Candle', 'Home Fragrance', 'CND', 26, 'candle', '#E2B66C', ['Fig', 'Cedar'], 'Hand poured soy wax in a reusable jar. 40 hour burn.'],
  ['Reed Diffuser', 'Home Fragrance', 'DIF', 32, 'bottle', '#6E5C7E', [], 'Water based diffuser oil with rattan reeds. 120 ml.'],
  ['Room Spray', 'Home Fragrance', 'SPR', 19, 'bottle', '#A8605E', [], 'Fine mist room spray made with essential oils.'],
  ['Linen Cushion', 'Textiles', 'CSH', 48, 'cushion', '#B9A58A', ['Oat', 'Olive'], 'Washed linen cover with a recycled fibre insert. 45 cm.'],
  ['Wool Throw', 'Textiles', 'THR', 120, 'throw', '#94604C', [], 'Soft lambswool throw with a hand finished fringe.'],
  ['Cotton Apron', 'Textiles', 'APR', 38, 'throw', '#4F6478', [], 'Heavy cotton apron with two deep pockets.'],
];
function drawSample(shape, color) {
  const c = canvasOf(900, 900), g = c.getContext('2d');
  const bg = g.createLinearGradient(0, 0, 0, 900); bg.addColorStop(0, '#F7F4EF'); bg.addColorStop(0.68, '#EFEAE2'); bg.addColorStop(0.681, '#E6DFD4'); bg.addColorStop(1, '#EDE7DD');
  g.fillStyle = bg; g.fillRect(0, 0, 900, 900);
  const sh = g.createRadialGradient(450, 700, 10, 450, 700, 320); sh.addColorStop(0, 'rgba(60,45,30,.28)'); sh.addColorStop(1, 'rgba(60,45,30,0)');
  g.save(); g.translate(450, 700); g.scale(1, 0.18); g.translate(-450, -700); g.fillStyle = sh; g.beginPath(); g.arc(450, 700, 320, 0, 7); g.fill(); g.restore();
  const body = g.createLinearGradient(220, 0, 680, 0); body.addColorStop(0, color); body.addColorStop(0.35, color); body.addColorStop(1, '#3a2f2a');
  const shade = () => { g.fillStyle = color; g.fill(); const l = g.createLinearGradient(200, 0, 700, 0); l.addColorStop(0, 'rgba(255,255,255,.22)'); l.addColorStop(0.45, 'rgba(255,255,255,0)'); l.addColorStop(1, 'rgba(0,0,0,.28)'); g.fillStyle = l; g.fill(); };
  const box = (x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); shade(); };
  const oval = (x, y, rx, ry, fill) => { g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fillStyle = fill; g.fill(); };
  if (shape === 'mug') { g.lineWidth = 44; g.strokeStyle = color; g.beginPath(); g.arc(605, 510, 95, -1.4, 1.4); g.stroke(); box(285, 340, 330, 370, [16, 16, 70, 70]); oval(450, 345, 165, 30, 'rgba(0,0,0,.34)'); oval(450, 340, 165, 28, 'rgba(255,255,255,.16)'); }
  if (shape === 'bottle') { box(405, 180, 90, 150, 14); box(330, 300, 240, 410, [90, 90, 36, 36]); box(398, 160, 104, 40, 8); g.fillStyle = 'rgba(255,255,255,.82)'; g.fillRect(360, 450, 180, 120); g.fillStyle = 'rgba(40,30,25,.55)'; g.fillRect(395, 490, 110, 8); g.fillRect(415, 515, 70, 6); }
  if (shape === 'bowl') { g.beginPath(); g.moveTo(180, 480); g.bezierCurveTo(210, 750, 690, 750, 720, 480); g.closePath(); shade(); oval(450, 480, 270, 62, color); oval(450, 484, 250, 50, 'rgba(0,0,0,.24)'); }
  if (shape === 'plate') { oval(450, 620, 320, 110, color); oval(450, 610, 305, 98, 'rgba(255,255,255,.2)'); oval(450, 618, 215, 66, 'rgba(0,0,0,.12)'); oval(450, 612, 205, 60, color); }
  if (shape === 'candle') { box(300, 380, 300, 330, [20, 20, 46, 46]); oval(450, 384, 150, 30, '#F3E6CB'); g.strokeStyle = '#3a2f2a'; g.lineWidth = 8; g.beginPath(); g.moveTo(450, 385); g.lineTo(450, 340); g.stroke(); oval(450, 300, 22, 44, '#F5A93C'); oval(450, 312, 10, 24, '#FFE9B0'); g.fillStyle = 'rgba(255,255,255,.86)'; g.fillRect(345, 490, 210, 110); g.fillStyle = 'rgba(40,30,25,.55)'; g.fillRect(385, 530, 130, 8); g.fillRect(410, 555, 80, 6); }
  if (shape === 'cushion') { g.beginPath(); g.moveTo(220, 280); g.quadraticCurveTo(450, 330, 680, 280); g.quadraticCurveTo(635, 500, 690, 710); g.quadraticCurveTo(450, 665, 210, 710); g.quadraticCurveTo(265, 500, 220, 280); g.closePath(); shade(); g.strokeStyle = 'rgba(0,0,0,.14)'; g.setLineDash([10, 9]); g.lineWidth = 3; g.stroke(); g.setLineDash([]); }
  if (shape === 'throw') { for (let i = 3; i >= 0; i--) box(230 + i * 6, 430 + i * 72, 440 - i * 12, 78, 30); g.strokeStyle = 'rgba(255,255,255,.3)'; g.lineWidth = 5; for (let x = 250; x < 660; x += 22) { g.beginPath(); g.moveTo(x, 722); g.lineTo(x - 3, 750); g.strokeStyle = color; g.stroke(); } }
  return c;
}
export async function sampleData() {
  const headers = ['URL handle', 'Title', 'Type', 'Description', 'Option1 name', 'Option1 value', 'SKU', 'Price', 'MOQ', 'Status'];
  const rows = [], images = [];
  for (const [name, type, code, price, shape, color, opts, desc] of SAMPLES) {
    const handle = keyOf(name);
    (opts.length ? opts : ['']).forEach((o, i) => rows.push([handle, i ? '' : name, i ? '' : type, i ? '' : desc, o ? 'Colour' : '', o, o ? `${code}-${o.slice(0, 3).toUpperCase()}` : `${code}-01`, price.toFixed(2), i ? '' : price > 40 ? '4' : '6', i ? '' : 'active']));
    images.push({ name: handle + '.jpg', blob: await toBlob(drawSample(shape, color), 'image/jpeg', 0.9) });
  }
  return { headers, rows, images };
}
