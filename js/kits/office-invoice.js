// Invoice and packing slip generator. The document is drawn on a canvas, so the preview matches the PDF and any language works.
import { dropAndLink } from '../linkload.js';
import { h, icon, panel, field, textarea, select, seg, announce, debounce } from '../ui.js';
import { store, canvasOf, canvasesToPdf, previewOf, exporter, readImage, fileSafe, userError } from './office-lib.js';

const CURRENCIES = ['USD', 'EUR', 'GBP', 'CAD', 'AUD', 'NZD', 'CHF', 'SEK', 'NOK', 'DKK', 'PLN', 'AED', 'SAR', 'INR', 'PKR', 'BDT', 'SGD', 'HKD', 'JPY', 'CNY', 'ZAR', 'NGN', 'KES', 'BRL', 'MXN', 'TRY'];
const ACCENTS = [['#1B2342', 'Navy'], ['#3748CF', 'Blue'], ['#0F766E', 'Teal'], ['#7A5A12', 'Gold'], ['#9F1239', 'Wine'], ['#111111', 'Black']];
const today = () => new Date().toLocaleDateString('en-CA');
const plus = d => new Date(Date.now() + d * 864e5).toLocaleDateString('en-CA');
const BLANK = () => ({
  from: '', to: '', shipTo: '', number: 'INV-1001', order: '', date: today(), due: plus(14), currency: 'USD', paper: 'letter',
  tax: '', discount: '', shipping: '', notes: 'Thank you for your business.', accent: ACCENTS[0][0], logo: '',
  items: [{ d: '', sku: '', q: '1', p: '' }],
});
const num = v => { const n = Number(String(v).replace(/,/g, '').trim()); return Number.isFinite(n) ? n : 0; };

export function totals(s) {
  const sub = s.items.reduce((a, i) => a + num(i.q) * num(i.p), 0);
  const disc = Math.min(sub, sub * Math.max(0, num(s.discount)) / 100);
  const tax = (sub - disc) * Math.max(0, num(s.tax)) / 100;
  const ship = Math.max(0, num(s.shipping));
  return { sub, disc, tax, ship, total: sub - disc + tax + ship };
}
function moneyFn(cur) {
  let f; try { f = new Intl.NumberFormat('en-US', { style: 'currency', currency: cur }); } catch (e) { f = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2 }); }
  return v => f.format(v);
}
function wrapText(g, text, width) {
  const out = [];
  for (const para of String(text || '').split('\n')) {
    let line = '';
    for (const word of para.split(/\s+/)) {
      const t = line ? line + ' ' + word : word;
      if (g.measureText(t).width <= width) { line = t; continue; }
      if (line) out.push(line);
      line = word;
      while (g.measureText(line).width > width && line.length > 1) { let i = line.length - 1; while (i > 1 && g.measureText(line.slice(0, i)).width > width) i--; out.push(line.slice(0, i)); line = line.slice(i); }
    }
    out.push(line);
  }
  return out;
}

// Pages are drawn at 200 dpi.
export function render(s, type, logo) {
  const [W, H] = s.paper === 'a4' ? [1654, 2339] : [1700, 2200];
  const M = 120, R = W - M, slip = type === 'slip', money = moneyFn(s.currency);
  const F = (size, weight = 400) => `${weight} ${size}px "Schibsted Grotesk", "Segoe UI", system-ui, sans-serif`;
  const pages = []; let g, y;
  const INK = '#171B2E', MUTED = '#5C647F', LINE = '#E3E6F0';
  const text = (t, x, yy, size, weight, color, align = 'left') => { g.font = F(size, weight); g.fillStyle = color; g.textAlign = align; g.fillText(t, x, yy); };
  const rule = (yy, color = LINE, hgt = 2) => { g.fillStyle = color; g.fillRect(M, yy, R - M, hgt); };
  const newPage = () => {
    const c = canvasOf(W, H); g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);
    g.fillStyle = s.accent; g.fillRect(0, 0, W, 16); g.textBaseline = 'alphabetic'; pages.push(c); y = M + 20;
  };
  const cols = slip
    ? [{ t: 'Item', x: M, w: 820 }, { t: 'SKU', x: M + 860, w: 330 }, { t: 'Qty', x: R - 150, a: 'right' }, { t: 'Packed', x: R, a: 'right' }]
    : [{ t: 'Description', x: M, w: 820 }, { t: 'Qty', x: R - 520, a: 'right' }, { t: 'Unit price', x: R - 260, a: 'right' }, { t: 'Amount', x: R, a: 'right' }];
  const tableHead = () => {
    g.fillStyle = s.accent; g.fillRect(M - 24, y, R - M + 48, 62);
    cols.forEach(c => text(c.t, c.x, y + 41, 25, 600, '#fff', c.a || 'left'));
    y += 62;
  };

  newPage();
  // header: logo and sender on the left, document title and numbers on the right
  let left = y;
  if (logo) { const k = Math.min(420 / logo.width, 160 / logo.height, 1.6); g.drawImage(logo, M, left, logo.width * k, logo.height * k); left += logo.height * k + 30; }
  const from = String(s.from || 'Your business name\nStreet, city\nEmail or phone').split('\n');
  g.font = F(34, 700); wrapText(g, from[0], 720).forEach(l => { text(l, M, left + 32, 34, 700, INK); left += 44; });
  g.font = F(26); wrapText(g, from.slice(1).join('\n'), 720).forEach(l => { text(l, M, left + 30, 26, 400, MUTED); left += 37; });
  text(slip ? 'Packing slip' : 'Invoice', R, y + 62, 72, 700, s.accent, 'right');
  const meta = slip
    ? [['Order', s.order || s.number], ['Date', s.date]]
    : [['Invoice no.', s.number], ['Date', s.date], ['Due date', s.due], ['Order', s.order]];
  let right = y + 120;
  meta.filter(m => m[1]).forEach(([k, v]) => { text(k, R - 300, right, 25, 400, MUTED, 'right'); text(String(v).slice(0, 24), R, right, 26, 600, INK, 'right'); right += 42; });
  y = Math.max(left, right) + 40; rule(y); y += 62;

  // parties
  const block = (title, value, x, width) => {
    let yy = y; text(title, x, yy, 24, 700, s.accent); yy += 42;
    const lines = String(value || 'Customer name\nAddress').split('\n');
    g.font = F(29, 600); wrapText(g, lines[0], width).forEach(l => { text(l, x, yy, 29, 600, INK); yy += 39; });
    g.font = F(26); wrapText(g, lines.slice(1).join('\n'), width).forEach(l => { text(l, x, yy, 26, 400, MUTED); yy += 37; });
    return yy;
  };
  const a = block(slip ? 'Ship to' : 'Bill to', slip ? (s.shipTo || s.to) : s.to, M, 640);
  const b = !slip && s.shipTo ? block('Ship to', s.shipTo, W / 2 + 40, 640) : (slip && s.shipTo && s.to ? block('Billed to', s.to, W / 2 + 40, 640) : a);
  y = Math.max(a, b) + 46;

  tableHead();
  const rows = s.items.filter(i => i.d.trim() || i.sku.trim() || num(i.p));
  let count = 0;
  for (const it of rows.length ? rows : [{ d: 'Item description', sku: 'SKU', q: '1', p: '0' }]) {
    g.font = F(27); const desc = wrapText(g, it.d, 800), sku = slip ? wrapText(g, it.sku, 320) : [];
    if (!slip && it.sku) desc.push('SKU ' + it.sku);
    const rowH = Math.max(desc.length, sku.length, 1) * 38 + 36;
    if (y + rowH > H - 260) { newPage(); tableHead(); }
    desc.forEach((l, k) => text(l, M, y + 49 + k * 38, k && !slip && l.startsWith('SKU ') ? 23 : 27, 400, k && l.startsWith('SKU ') ? MUTED : INK));
    if (slip) {
      sku.forEach((l, k) => text(l, cols[1].x, y + 49 + k * 38, 26, 400, MUTED));
      text(String(num(it.q)), cols[2].x, y + 49, 29, 700, INK, 'right');
      g.strokeStyle = '#8A91AB'; g.lineWidth = 3; g.strokeRect(R - 52, y + 22, 34, 34);
    } else {
      text(String(num(it.q)), cols[1].x, y + 49, 27, 400, INK, 'right');
      text(money(num(it.p)), cols[2].x, y + 49, 27, 400, INK, 'right');
      text(money(num(it.q) * num(it.p)), cols[3].x, y + 49, 27, 600, INK, 'right');
    }
    count += num(it.q); y += rowH; rule(y);
  }

  // totals and notes
  const t = totals(s);
  const lines = slip ? [['Total items', String(count)]] : [['Subtotal', money(t.sub)], t.disc ? [`Discount (${num(s.discount)}%)`, '-' + money(t.disc)] : null, t.tax ? [`Tax (${num(s.tax)}%)`, money(t.tax)] : null, t.ship ? ['Shipping', money(t.ship)] : null].filter(Boolean);
  if (y + lines.length * 46 + 300 > H - 120) newPage();
  y += 28;
  lines.forEach(([k, v]) => { text(k, R - 330, y + 30, 27, 400, MUTED, 'right'); text(v, R, y + 30, 27, 600, INK, 'right'); y += 46; });
  if (!slip) {
    y += 18; g.fillStyle = s.accent; g.fillRect(R - 620, y, 644, 90);
    text('Total due', R - 590, y + 57, 30, 600, '#fff'); text(money(t.total), R - 6, y + 59, 40, 700, '#fff', 'right'); y += 90;
  }
  if (s.notes.trim()) {
    y += 70; text('Notes', M, y, 24, 700, s.accent); y += 40;
    g.font = F(26); for (const l of wrapText(g, s.notes, R - M)) { if (y > H - 90) newPage(); text(l, M, y, 26, 400, MUTED); y += 37; }
  }
  if (pages.length > 1) pages.forEach((c, i) => { g = c.getContext('2d'); text(`Page ${i + 1} of ${pages.length}`, R, H - 60, 22, 400, MUTED, 'right'); });
  return { pages, size: s.paper === 'a4' ? [595.28, 841.89] : [612, 792] };
}

export function mountInvoice(container, { slug, start, gate }) {
  const s = store.load(slug, BLANK());
  if (!s.items.length) s.items = BLANK().items;
  let type = start, logo = null, pageNo = 0;
  const stage = h('div', { class: 'bz-stage bz-paper' }), pager = h('div', { class: 'bz-pager' }), sum = h('p', { class: 'bz-sum', role: 'status' });

  const draw = debounce(() => {
    store.save(slug, s);
    const doc = render(s, type, logo); pageNo = Math.min(pageNo, doc.pages.length - 1);
    const pv = previewOf(doc.pages[pageNo], 1100);
    pv.setAttribute('aria-label', `Preview of your ${type === 'slip' ? 'packing slip' : 'invoice'}, page ${pageNo + 1} of ${doc.pages.length}`);
    stage.replaceChildren(pv);
    pager.replaceChildren(...(doc.pages.length > 1 ? doc.pages.map((_, i) => h('button', { class: 'bz-chip', type: 'button', 'aria-pressed': String(i === pageNo), onclick: () => { pageNo = i; draw(); } }, `Page ${i + 1}`)) : []));
    sum.hidden = type !== 'slip'; sum.textContent = type === 'slip' ? 'Packing slips show quantities, not prices.' : '';
  }, 140);

  const bind = (ctl, key) => { const i = ctl.input || ctl.el.querySelector('input,select,textarea'); i.addEventListener('input', () => { s[key] = ctl.get(); draw(); }); i.addEventListener('change', () => { s[key] = ctl.get(); draw(); }); return ctl.el; };
  const T = (key, label, o = {}) => bind(field({ label, value: s[key], ...o }), key);
  const A = (key, label, o = {}) => bind(textarea({ label, value: s[key], rows: 3, ...o }), key);

  // line items
  const list = h('div', { class: 'bz-items' });
  const invoiceOnly = [], slipOnly = [];
  const itemRow = (it, n) => {
    const f = (key, label, cls, o = {}) => { const c = field({ label, value: it[key], class: cls, ...o }); c.input.addEventListener('input', () => { it[key] = c.get(); draw(); }); return c.el; };
    return h('div', { class: 'bz-item', role: 'group', 'aria-label': 'Line ' + (n + 1) },
      f('d', 'Item', 'bz-i-d', { placeholder: 'Product or service' }), f('sku', 'SKU', 'bz-i-s'), f('q', 'Qty', 'bz-i-q', { inputmode: 'decimal' }),
      type === 'slip' ? null : f('p', 'Unit price', 'bz-i-p', { inputmode: 'decimal', placeholder: '0.00' }),
      h('button', { class: 'iconbtn bz-i-x', type: 'button', 'aria-label': 'Remove line ' + (n + 1), disabled: s.items.length === 1, onclick: () => { s.items.splice(n, 1); items(); draw(); announce('Line removed.'); } }, icon('trash', 'sm')));
  };
  const items = () => list.replaceChildren(...s.items.map(itemRow));
  const add = h('button', { class: 'btn btn-quiet btn-sm', type: 'button', onclick: () => { if (s.items.length >= 100) return; s.items.push({ d: '', sku: '', q: '1', p: '' }); items(); draw(); list.lastChild.querySelector('input').focus(); } }, '+ Add line');

  const logoIn = h('input', { type: 'file', class: 'qr-file', accept: 'image/png,image/jpeg,image/webp', 'aria-label': 'Add your logo' });
  const logoX = h('button', { class: 'btn btn-text', type: 'button', onclick: () => { s.logo = ''; logo = null; logoIn.value = ''; logoX.hidden = true; draw(); } }, 'Remove logo');
  const useLogo = src => { const im = new Image(); im.onload = () => { logo = im; logoX.hidden = false; draw(); }; im.src = src; };
  logoIn.addEventListener('change', async () => { try { const c = await readImage(logoIn.files[0], 500); s.logo = c.toDataURL('image/png'); useLogo(s.logo); } catch (e) { announce(e.message); } });
  logoX.hidden = true;

  const swatches = h('div', { class: 'bz-swatches', role: 'group', 'aria-label': 'Accent color' }, ACCENTS.map(([c, name]) => {
    const b = h('button', { class: 'bz-sw', type: 'button', style: `--c:${c}`, 'aria-label': name, 'aria-pressed': String(s.accent === c), onclick: () => { s.accent = c; swatches.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(x === b))); draw(); } });
    return b;
  }));

  const typeSeg = seg({ label: 'Document', value: type, choices: [{ v: 'invoice', t: 'Invoice' }, { v: 'slip', t: 'Packing slip' }], onInput: v => { type = v; pageNo = 0; sync(); items(); draw(); } });
  const paperSeg = seg({ label: 'Paper', value: s.paper, choices: [{ v: 'letter', t: 'US Letter' }, { v: 'a4', t: 'A4' }], onInput: v => { s.paper = v; draw(); } });
  const due = T('due', 'Due date', { type: 'date' });
  const cur = bind(select({ label: 'Currency', value: s.currency, choices: CURRENCIES.map(c => ({ v: c, t: c })) }), 'currency');
  const money = h('div', { class: 'bz-3' }, T('tax', 'Tax %', { inputmode: 'decimal' }), T('discount', 'Discount %', { inputmode: 'decimal' }), T('shipping', 'Shipping', { inputmode: 'decimal' }));
  invoiceOnly.push(due, cur, money);
  const sync = () => invoiceOnly.forEach(e => { e.hidden = type === 'slip'; });
  sync();

  const exp = exporter(gate, {
    label: 'Export PDF',
    sig: () => JSON.stringify([s, type]),
    build: async () => {
      if (!s.items.some(i => i.d.trim())) throw userError('Add at least one item before you export.');
      if (!s.from.trim()) throw userError('Enter your business name under From before you export.');
      const doc = render(s, type, logo);
      const name = fileSafe((type === 'slip' ? 'packing-slip-' + (s.order || s.number) : 'invoice-' + s.number)) || type;
      return { files: [{ name: name + '.pdf', blob: await canvasesToPdf(doc.pages, ...doc.size) }] };
    },
  });
  const clear = h('button', { class: 'btn btn-text', type: 'button', onclick: () => { if (!confirm('Clear every field?')) return; try { localStorage.removeItem('es-biz:' + slug); } catch (e) { /* ignore */ } container.replaceChildren(); mountInvoice(container, { slug, start: type, gate }); } }, 'Clear form');

  items();
  container.replaceChildren(h('div', { class: 'bz-grid' },
    h('div', { class: 'bz-form' },
      panel('Document', typeSeg.el, h('div', { class: 'bz-2' }, paperSeg.el, h('div', { class: 'opt lt-field' }, h('span', { class: 't' }, 'Accent color'), swatches)), dropAndLink(logoIn, h('div', { class: 'opt lt-field' }, h('span', { class: 't' }, 'Logo (optional)'), logoIn, logoX))),
      panel('From and to', A('from', 'From', { placeholder: 'Business name\nStreet, city, postcode\nEmail, phone, tax ID' }), h('div', { class: 'bz-2' }, A('to', 'Bill to', { placeholder: 'Customer name\nAddress' }), A('shipTo', 'Ship to (optional)', { placeholder: 'If different' }))),
      panel('Details', h('div', { class: 'bz-2' }, T('number', 'Invoice number'), T('order', 'Order number (optional)')), h('div', { class: 'bz-3' }, T('date', 'Date', { type: 'date' }), due, cur)),
      panel('Items', list, add, money, A('notes', 'Notes', { rows: 2 })),
      h('div', {}, clear)),
    h('div', { class: 'bz-side' }, h('section', { class: 'card panel bz-preview', 'aria-label': 'Preview' }, h('h2', {}, 'Preview'), stage, pager, sum, exp))));
  if (s.logo) useLogo(s.logo);
  if (document.fonts) document.fonts.load('700 32px "Schibsted Grotesk"').then(draw, draw);
  draw();
}
