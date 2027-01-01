// Barcode and SKU label generator: a list of products becomes printable labels (PDF) or one PNG per label.
import { h, icon, panel, field, textarea, select, seg, check, announce, debounce } from '../ui.js';
import { ENCODERS, checkDigit } from './office-barcode-core.js';
import { store, canvasOf, canvasesToPdf, previewOf, exporter, toBlob, fileSafe, userError } from './office-lib.js';

const DPI = 300;
// w,h = one label in inches; sheet = page in inches with grid; roll labels are one per page
export const SIZES = {
  '2.25x1.25': { t: '2.25 × 1.25 in thermal label', w: 2.25, h: 1.25 },
  '2x1': { t: '2 × 1 in thermal label', w: 2, h: 1 },
  '4x6': { t: '4 × 6 in shipping-size label', w: 4, h: 6 },
  'avery5160': { t: 'US Letter sheet, 30 labels (Avery 5160)', w: 2.625, h: 1, sheet: { W: 8.5, H: 11, cols: 3, rows: 10, x: 0.1875, y: 0.5, px: 2.75, py: 1 } },
  'a4-65': { t: 'A4 sheet, 65 labels (38 × 21 mm)', w: 1.5, h: 0.835, sheet: { W: 8.27, H: 11.69, cols: 5, rows: 13, x: 0.187, y: 0.422, px: 1.598, py: 0.835 } },
};
const BLANK = () => ({ format: 'code128', size: '2.25x1.25', lines: 'SKU-1001, Classic tee black M, $24.00, 1\nSKU-1002, Classic tee black L, $24.00, 1', showName: true, showPrice: true, showText: true,
  sku: { brand: 'ACME', product: 'TEE', colors: 'BLK, WHT', sizes: 'S, M, L', start: '1' } });

export function parseLines(text) {
  const rows = [];
  for (const raw of String(text).split('\n')) {
    if (!raw.trim()) continue;
    const p = raw.includes('\t') ? raw.split('\t') : raw.split(',');
    const code = (p[0] || '').trim();
    const qtyRaw = (p[3] || '').trim();
    rows.push({ code, name: (p[1] || '').trim(), price: (p[2] || '').trim(), qty: Math.max(1, Math.min(500, parseInt(qtyRaw, 10) || 1)) });
  }
  return rows;
}
export function makeSkus({ brand, product, colors, sizes, start }) {
  const clean = s => String(s).toUpperCase().replace(/[^A-Z0-9]+/g, '');
  const list = s => String(s).split(',').map(x => x.trim()).filter(Boolean);
  const out = []; let n = parseInt(start, 10) || 1;
  for (const c of list(colors).length ? list(colors) : ['']) for (const z of list(sizes).length ? list(sizes) : ['']) {
    const sku = [clean(brand), clean(product), clean(c), clean(z), String(n++).padStart(3, '0')].filter(Boolean).join('-');
    out.push(`${sku}, ${[product, c, z].filter(Boolean).join(' ')}, , 1`);
    if (out.length >= 200) return out;
  }
  return out;
}

function drawLabel(g, x, y, W, H, row, code, s) {
  const pad = Math.round(Math.min(W, H) * 0.07);
  const F = (px, weight = 500) => `${weight} ${px}px "Schibsted Grotesk", "Segoe UI", system-ui, sans-serif`;
  g.save(); g.beginPath(); g.rect(x, y, W, H); g.clip();
  g.fillStyle = '#000'; g.textAlign = 'center'; g.textBaseline = 'top';
  const base = Math.max(20, Math.min(W * 0.062, H * 0.11));
  let top = y + pad, bottom = y + H - pad;
  const fit = (t, px, weight) => { let size = px; g.font = F(size, weight); while (g.measureText(t).width > W - pad * 2 && size > 16) { size -= 1; g.font = F(size, weight); } let out = t; while (out.length > 4 && g.measureText(out).width > W - pad * 2) out = out.slice(0, -2) + '…'; return { out, size }; };
  if (s.showName && row.name) { const f = fit(row.name, base, 600); g.fillText(f.out, x + W / 2, top); top += f.size * 1.3; }
  if (s.showPrice && row.price) { const f = fit(row.price, base * 1.15, 700); g.fillText(f.out, x + W / 2, bottom - f.size); bottom -= f.size * 1.3; }
  if (s.showText) { const f = fit(code.text, base * 0.9, 500); g.fillText(f.out, x + W / 2, bottom - f.size); bottom -= f.size * 1.25; }
  const quiet = 10, n = code.modules.length + quiet * 2;
  const mod = Math.floor((W - pad) / n);
  if (mod < 2) { g.restore(); throw userError(`"${row.code}" is too long for this label size. Choose a wider label or a shorter code.`); }
  const bw = code.modules.length * mod, bx = x + Math.round((W - bw) / 2), bh = Math.max(40, Math.min(bottom - top - 4, H * 0.62));
  const by = Math.round(top + (bottom - top - bh) / 2);
  for (let i = 0; i < code.modules.length; i++) if (code.modules[i] === '1') g.fillRect(bx + i * mod, by, mod, Math.round(bh));
  g.restore();
}

// -> { pages: canvas[], size: [wPt, hPt], count, singles: [{row, canvas}] }
export function renderLabels(s, { onlyFirstPage = false } = {}) {
  const rows = parseLines(s.lines);
  if (!rows.length) throw userError('Add at least one line: code, name, price, quantity.');
  const enc = ENCODERS[s.format];
  const items = rows.map(r => ({ row: r, code: enc(r.code) }));
  const all = []; for (const it of items) for (let i = 0; i < it.row.qty; i++) all.push(it);
  if (all.length > 1000) throw userError('Please make at most 1,000 labels at a time.');
  const z = SIZES[s.size], lw = Math.round(z.w * DPI), lh = Math.round(z.h * DPI);
  const one = it => { const c = canvasOf(lw, lh), g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, lw, lh); drawLabel(g, 0, 0, lw, lh, it.row, it.code, s); return c; };
  const singles = () => items.map(it => ({ row: it.row, canvas: one(it) }));
  let pages, size;
  if (z.sheet) {
    const sh = z.sheet, per = sh.cols * sh.rows;
    pages = [];
    for (let p = 0; p * per < all.length && !(onlyFirstPage && p); p++) {
      const c = canvasOf(sh.W * DPI, sh.H * DPI), g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
      all.slice(p * per, (p + 1) * per).forEach((it, i) => drawLabel(g, Math.round((sh.x + (i % sh.cols) * sh.px) * DPI), Math.round((sh.y + Math.floor(i / sh.cols) * sh.py) * DPI), lw, lh, it.row, it.code, s));
      pages.push(c);
    }
    size = [sh.W * 72, sh.H * 72];
  } else {
    const cache = new Map();
    pages = (onlyFirstPage ? all.slice(0, 1) : all).map(it => { if (!cache.has(it)) cache.set(it, one(it)); return cache.get(it); });
    size = [z.w * 72, z.h * 72];
  }
  return { pages, size, count: all.length, singles };
}

export function mountBarcode(container, { slug, gate }) {
  const s = store.load(slug, BLANK());
  const stage = h('div', { class: 'bz-stage' }), sum = h('p', { class: 'bz-sum', role: 'status' }), err = h('div', {});
  const draw = debounce(() => {
    store.save(slug, s);
    try {
      const d = renderLabels(s, { onlyFirstPage: true });
      const pv = previewOf(d.pages[0], 900); pv.setAttribute('aria-label', 'Preview of your first label page');
      stage.replaceChildren(pv); err.replaceChildren();
      sum.textContent = `${d.count} ${d.count === 1 ? 'label' : 'labels'} will be made`;
    } catch (e) {
      stage.replaceChildren(h('div', { class: 'bz-holder' }, icon('barcode'), h('p', {}, 'Your label preview appears here.')));
      sum.textContent = '';
      err.replaceChildren(h('div', { class: 'alert err', role: 'alert' }, icon('alert'), h('div', {}, e.user ? e.message : 'These entries could not be drawn.')));
    }
  }, 160);

  const format = select({ label: 'Barcode type', value: s.format, choices: [{ v: 'code128', t: 'Code 128 (any SKU, letters and numbers)' }, { v: 'ean13', t: 'EAN-13 (retail, international)' }, { v: 'upca', t: 'UPC-A (retail, US and Canada)' }, { v: 'code39', t: 'Code 39' }] });
  format.input.addEventListener('change', () => { s.format = format.get(); if (s.format === 'ean13' || s.format === 'upca') note.hidden = false; else note.hidden = true; draw(); });
  const note = h('p', { class: 'help' }, 'Retail stores and marketplaces need EAN or UPC numbers issued to you by GS1. This tool draws the barcode; it does not issue numbers.');
  note.hidden = !(s.format === 'ean13' || s.format === 'upca');
  const size = select({ label: 'Label size', value: s.size, choices: Object.entries(SIZES).map(([v, z]) => ({ v, t: z.t })) });
  size.input.addEventListener('change', () => { s.size = size.get(); draw(); });
  const lines = textarea({ label: 'Labels: code, name, price, quantity (one product per line)', value: s.lines, rows: 8, mono: true, spellcheck: false, help: 'You can paste columns straight from a spreadsheet.' });
  lines.input.addEventListener('input', () => { s.lines = lines.get(); draw(); });
  const tick = (key, label) => check({ label, value: s[key], onInput: v => { s[key] = v; draw(); } }).el;

  const skuF = (key, label) => { const f = field({ label, value: s.sku[key] }); f.input.addEventListener('input', () => { s.sku[key] = f.get(); store.save(slug, s); }); return f.el; };
  const gen = h('button', { class: 'btn btn-quiet', type: 'button', onclick: () => {
    const made = makeSkus(s.sku);
    s.format = 'code128'; format.set('code128'); note.hidden = true; s.lines = made.join('\n'); lines.set(s.lines); draw(); announce(`${made.length} SKUs added to the list.`);
  } }, 'Make SKUs and fill the list');

  const names = new Map();
  const exPdf = exporter(gate, { label: 'Export label PDF', sig: () => JSON.stringify([s.lines, s.format, s.size, s.showName, s.showPrice, s.showText]),
    build: async () => { const d = renderLabels(s); return { files: [{ name: `labels-${s.format}-${d.count}.pdf`, blob: await canvasesToPdf(d.pages, ...d.size) }] }; } });
  const exPng = exporter(gate, { line: false, label: 'Export PNG images', cls: 'btn btn-quiet bz-export', sig: () => JSON.stringify([s.lines, s.format, s.size, s.showName, s.showPrice, s.showText]),
    build: async () => {
      const list = renderLabels(s, { onlyFirstPage: true }).singles();
      if (list.length > 100) throw userError('PNG export holds up to 100 products. Use the PDF for more.');
      names.clear();
      const pics = [];
      for (const it of list) pics.push({ name: (fileSafe(it.row.code) || 'label') + '.png', blob: await toBlob(it.canvas) });
      if (pics.length === 1) return { files: pics };
      const out = {}; for (const p of pics) { let n = p.name, k = 1; while (out[n]) n = p.name.replace('.png', `-${++k}.png`); out[n] = new Uint8Array(await p.blob.arrayBuffer()); }
      return { files: [{ name: 'barcodes.zip', blob: new Blob([window.fflate.zipSync(out, { level: 0 })], { type: 'application/zip' }) }] };
    } });

  container.replaceChildren(h('div', { class: 'bz-grid' },
    h('div', { class: 'bz-form' },
      panel('Label setup', format.el, note, size.el, h('div', { class: 'bz-checks' }, tick('showName', 'Product name'), tick('showPrice', 'Price'), tick('showText', 'Code under bars'))),
      panel('Products', lines.el),
      panel('SKU builder', h('div', { class: 'bz-2' }, skuF('brand', 'Brand code'), skuF('product', 'Product code'), skuF('colors', 'Colors (comma separated)'), skuF('sizes', 'Sizes (comma separated)')), skuF('start', 'Start number'), h('div', {}, gen))),
    h('div', { class: 'bz-side' }, h('section', { class: 'card panel bz-preview', 'aria-label': 'Preview' }, h('h2', {}, 'Preview'), stage, sum, err, exPdf, exPng))));
  draw();
}
export { checkDigit };
