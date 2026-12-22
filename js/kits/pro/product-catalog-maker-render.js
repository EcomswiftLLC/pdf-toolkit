// Catalog pages: plan() decides what goes on each page, render() draws one page on a canvas (200 dpi).
import { canvasOf, wrapLines, money } from './lib.js';
import { priceOf, moqOf } from './product-catalog-maker-data.js';

const SANS = '"Schibsted Grotesk", "Segoe UI", system-ui, sans-serif';
const SERIF = 'Georgia, "Times New Roman", serif';
const INK = '#191B24', MUTED = '#6A6F80', LINE = '#E4E4E8', SOFT = '#F5F4F1';
export const paperSize = s => (s.paper === 'letter' ? { W: 1700, H: 2200, pt: [612, 792] } : { W: 1654, H: 2339, pt: [595.28, 841.89] });
const M = 110;

export const LAYOUTS = [
  { v: 'g6', t: 'Grid 2 x 3', d: 'Six large pictures a page' }, { v: 'g9', t: 'Grid 3 x 3', d: 'Nine products a page' },
  { v: 'list', t: 'Line sheet', d: 'Rows with SKU, price, RRP, MOQ' }, { v: 'one', t: 'One per page', d: 'Hero image and full detail' },
];

const sectionName = (p, s) => (s.section === 'type' ? p.type : s.section === 'collection' ? p.collection : s.section === 'vendor' ? p.vendor : '') || (s.section === 'none' ? '' : 'More products');
export function sections(products, s) {
  const list = [...products];
  const first = p => { const v = priceOf(p.variants[0], s); return v ?? Infinity; };
  if (s.sort === 'name') list.sort((a, b) => a.name.localeCompare(b.name));
  if (s.sort === 'price') list.sort((a, b) => first(a) - first(b));
  const by = new Map();
  for (const p of list) { const n = sectionName(p, s); if (!by.has(n)) by.set(n, []); by.get(n).push(p); }
  return [...by].map(([name, items]) => ({ name, items }));
}

const LIST_ROW = 46, LIST_MIN = 150;
const listBlockHeight = (p, s) => Math.max(LIST_MIN, (s.showOptions || p.variants.length > 1 ? 58 + p.variants.length * LIST_ROW : 110) + 30);
const orderRows = (groups, s) => groups.flatMap(g => g.items.flatMap(p => p.variants.map(v => ({ p, v }))));

export function plan(products, s) {
  const { H } = paperSize(s), groups = sections(products, s), body = [];
  const top = M + 130, bottom = H - 130;
  if (s.layout === 'g6' || s.layout === 'g9') {
    const n = s.layout === 'g6' ? 6 : 9;
    for (const g of groups) for (let i = 0; i < g.items.length; i += n) body.push({ kind: 'grid', section: g.name, items: g.items.slice(i, i + n), first: i === 0 });
  } else if (s.layout === 'one') {
    for (const g of groups) g.items.forEach((p, i) => body.push({ kind: 'one', section: g.name, p, first: i === 0 }));
  } else {
    let page = null, y = 0;
    const open = () => { page = { kind: 'list', blocks: [] }; body.push(page); y = top + 60; };
    for (const g of groups) {
      let firstOfSection = true;
      for (const p of g.items) {
        // products with many variants continue over pages
        const per = Math.max(1, Math.floor((bottom - top - 200) / LIST_ROW));
        for (let i = 0; i < p.variants.length; i += per) {
          const vars = p.variants.slice(i, i + per), h = listBlockHeight({ ...p, variants: vars }, s);
          const head = firstOfSection && g.name ? 90 : 0;
          if (!page || y + h + head > bottom) open();
          if (firstOfSection) { if (g.name) { page.blocks.push({ head: g.name, y }); y += 90; } page.marks = [...(page.marks || []), g.name]; firstOfSection = false; }
          page.blocks.push({ p, vars, y, h }); y += h;
        }
      }
    }
  }
  const pages = [{ kind: 'cover' }];
  const named = groups.filter(g => g.name);
  const perToc = Math.floor((H - M - 420) / 96);
  const extras = (s.orderForm ? 1 : 0) + (s.termsPage ? 1 : 0);
  const useToc = s.toc && named.length + extras > 1;
  const entries = [];
  const tocCount = useToc ? Math.ceil((named.length + extras) / perToc) : 0;
  const offset = 1 + tocCount;
  body.forEach((pg, i) => {
    const marks = pg.kind === 'list' ? pg.marks || [] : pg.first ? [pg.section] : [];
    for (const m of marks) if (m) entries.push({ name: m, page: offset + i, count: groups.find(g => g.name === m).items.length });
  });
  const order = [];
  if (s.orderForm) {
    const rows = orderRows(groups, s);
    const perFirst = Math.floor((H - M - 130 - 640 - 120) / 58), per = Math.floor((H - M - 130 - 220 - 120) / 58);
    let i = 0;
    do { const n = i === 0 ? perFirst : per; order.push({ kind: 'order', rows: rows.slice(i, i + n), start: i, first: i === 0 }); i += n; } while (i < rows.length);
    order[order.length - 1].last = true;
    entries.push({ name: 'Order form', page: offset + body.length });
  }
  if (s.termsPage) entries.push({ name: s.mode === 'wholesale' ? 'Terms and contact' : 'Contact', page: offset + body.length + order.length });
  for (let i = 0; i < tocCount; i++) pages.push({ kind: 'toc', entries: entries.slice(i * perToc, (i + 1) * perToc) });
  pages.push(...body, ...order);
  if (s.termsPage) pages.push({ kind: 'terms' });
  return pages;
}

// ---- drawing ----
function kit(g, s) {
  const head = s.style === 'editorial' ? SERIF : SANS;
  const font = (size, weight = 400, fam = SANS) => { g.font = `${weight} ${size}px ${fam}`; };
  const text = (t, x, y, size, weight, color, align = 'left', fam = SANS) => { font(size, weight, fam); g.fillStyle = color; g.textAlign = align; g.textBaseline = 'alphabetic'; g.fillText(t, x, y); return g.measureText(t).width; };
  const lines = (t, width, size, weight, max, fam = SANS) => {
    font(size, weight, fam);
    const all = wrapLines(g, t, width);
    if (all.length <= max) return all;
    const out = all.slice(0, max); let last = out[max - 1];
    while (last && g.measureText(last + '…').width > width) last = last.slice(0, -1);
    out[max - 1] = last.trimEnd() + '…';
    return out;
  };
  const fit = (t, width, size, weight, fam = SANS, min = 16) => { font(size, weight, fam); while (size > min && g.measureText(t).width > width) font(--size, weight, fam); return size; };
  const clipText = (t, width, size, weight) => lines(String(t).replace(/\s+/g, ' '), width, size, weight, 1)[0] || '';
  return { head, font, text, lines, fit, clipText };
}
function contain(g, img, x, y, w, h, pad = 0) {
  const k = Math.min((w - pad * 2) / img.width, (h - pad * 2) / img.height);
  const iw = img.width * k, ih = img.height * k;
  g.drawImage(img, x + (w - iw) / 2, y + (h - ih) / 2, iw, ih);
}
function cover(g, img, x, y, w, h) {
  const k = Math.max(w / img.width, h / img.height), sw = w / k, sh = h / k;
  g.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, x, y, w, h);
}
// The frame takes the colours of the picture's left and right edges, so a studio backdrop runs to the sides.
function picture(g, K, img, x, y, w, h) {
  g.fillStyle = SOFT; g.fillRect(x, y, w, h);
  if (!img) { K.text('No image', x + w / 2, y + h / 2, 24, 500, '#A3A6B0', 'center'); return; }
  const k = Math.min(w / img.width, h / img.height), iw = img.width * k, ih = img.height * k, ix = x + (w - iw) / 2, iy = y + (h - ih) / 2;
  if (ix - x > 1) { g.drawImage(img, 0, 0, 2, img.height, x, iy, ix - x + 1, ih); g.drawImage(img, img.width - 2, 0, 2, img.height, ix + iw - 1, iy, x + w - ix - iw + 1, ih); }
  if (iy - y > 1) { g.drawImage(img, 0, 0, img.width, 2, ix, y, iw, iy - y + 1); g.drawImage(img, 0, img.height - 2, img.width, 2, ix, iy + ih - 1, iw, y + h - iy - ih + 1); }
  contain(g, img, x, y, w, h);
}

const rangeOf = (p, s) => {
  const list = p.variants.map(v => priceOf(v, s)).filter(v => v != null);
  if (!list.length) return null;
  const lo = Math.min(...list), hi = Math.max(...list);
  return { lo, varies: lo !== hi };
};
const rrpOf = p => { const l = p.variants.map(v => v.retail).filter(v => v != null); return l.length ? Math.min(...l) : null; };

// images(product) -> array of drawable images; brandLogo may be null
export function render(page, index, total, s, images, extras = {}) {
  const { W, H } = paperSize(s);
  const c = canvasOf(W, H), g = c.getContext('2d'), K = kit(g, s), fmt = money(s.currency);
  const { text, lines, fit, clipText, head } = K;
  g.imageSmoothingQuality = 'high';
  g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);
  const accent = s.accent;
  const wholesale = s.mode === 'wholesale';
  const fields = [], links = [];

  const header = title => {
    if (extras.logo) { const k = Math.min(260 / extras.logo.width, 70 / extras.logo.height); g.drawImage(extras.logo, W - M - extras.logo.width * k, 72, extras.logo.width * k, extras.logo.height * k); }
    else text(clipText(s.brand, 460, 28, 700), W - M, 118, 28, 700, accent, 'right');
    if (title) { const size = fit(title, W - 2 * M - 340, 52, 700, head, 28); text(title, M, 130, size, 700, INK, 'left', head); }
    g.fillStyle = accent; g.fillRect(M, 162, 90, 6); g.fillStyle = LINE; g.fillRect(M + 90, 165, W - 2 * M - 90, 2);
  };
  const footer = () => {
    text(clipText([s.title, s.season].filter(Boolean).join('  ·  '), W / 2, 23, 400), M, H - 56, 23, 400, MUTED);
    text(String(index + 1), W - M, H - 56, 23, 600, INK, 'right');
  };

  if (page.kind === 'cover') {
    const pics = extras.coverPics || [];
    const split = pics.length ? Math.round(H * 0.56) : 0;
    if (pics.length === 1) cover(g, pics[0], 0, 0, W, split);
    else if (pics.length === 2) pics.forEach((p, i) => cover(g, p, i * (W / 2 + 4), 0, W / 2 - 4, split));
    else if (pics.length) { const big = Math.round(W * 0.62); cover(g, pics[0], 0, 0, big, split); cover(g, pics[1], big + 8, 0, W - big - 8, split / 2 - 4); cover(g, pics[2], big + 8, split / 2 + 4, W - big - 8, split / 2 - 4); }
    g.fillStyle = accent; g.fillRect(0, split, W, H - split);
    g.strokeStyle = 'rgba(255,255,255,.28)'; g.lineWidth = 2; g.strokeRect(54, split + 54, W - 108, H - split - 108);
    let y = split + (pics.length ? 190 : 560);
    if (extras.logo) {
      const k = Math.min(440 / extras.logo.width, 150 / extras.logo.height), lw = extras.logo.width * k, lh = extras.logo.height * k;
      g.fillStyle = '#fff'; g.beginPath(); g.roundRect(M + 10, y - 90, lw + 56, lh + 44, 14); g.fill(); g.drawImage(extras.logo, M + 38, y - 68, lw, lh); y += lh + 50;
    }
    if (s.brand) { text(clipText(s.brand, W - 2 * M - 20, 34, 600), M + 10, y, 34, 600, 'rgba(255,255,255,.85)'); y += 40; }
    g.fillStyle = 'rgba(255,255,255,.55)'; g.fillRect(M + 10, y, 120, 4); y += 40;
    const size = pics.length ? 96 : 130;
    for (const l of lines(s.title || (wholesale ? 'Wholesale Line Sheet' : 'Product Catalog'), W - 2 * M - 20, size, 700, 3, head)) { y += size; text(l, M + 10, y, size, 700, '#fff', 'left', head); y += size * 0.12; }
    if (s.subtitle) { y += 30; for (const l of lines(s.subtitle, W - 2 * M - 20, 36, 400, 3)) { y += 46; text(l, M + 10, y, 36, 400, 'rgba(255,255,255,.82)'); } }
    if (s.season) text(clipText(s.season, 900, 32, 600), M + 10, H - M - 20, 32, 600, '#fff');
    text(wholesale ? 'Wholesale' : 'Retail', W - M - 10, H - M - 20, 28, 500, 'rgba(255,255,255,.75)', 'right');
  }

  if (page.kind === 'toc') {
    header('Contents');
    let y = 320;
    for (const e of page.entries) {
      const w = text(clipText(e.name, W - 2 * M - 340, 40, 600), M, y, 40, 600, INK, 'left', head);
      let after = M + w + 24;
      if (e.count) { after += text(`${e.count} product${e.count === 1 ? '' : 's'}`, after, y, 24, 400, MUTED) + 24; }
      g.fillStyle = '#C9CAD2'; for (let x = after; x < W - M - 90; x += 16) g.fillRect(x, y - 6, 3, 3);
      text(String(e.page + 1), W - M, y, 36, 700, accent, 'right');
      links.push({ x: M, y: y - 50, w: W - 2 * M, h: 70, to: e.page });
      y += 96;
    }
    footer();
  }

  const priceLine = (p, x, y, width, big) => {
    const r = rangeOf(p, s);
    if (!r) { text('Price on request', x, y, big - 8, 600, MUTED); return; }
    let cx = x;
    if (r.varies) cx += text('from ', cx, y, big - 12, 400, MUTED) + 4;
    cx += text(fmt(r.lo), cx, y, big, 700, accent) + 18;
    if (wholesale && s.showRrp) { const rrp = rrpOf(p); if (rrp != null && cx - x + 170 < width) text(`RRP ${fmt(rrp)}`, cx, y, big - 13, 400, MUTED); }
    if (!wholesale) { const cmp = p.variants[0].compare; if (cmp > r.lo) { const w = text(fmt(cmp), cx, y, big - 10, 400, MUTED); g.fillStyle = MUTED; g.fillRect(cx, y - (big - 10) * 0.32, w, 2); } }
  };
  const skuOf = p => { const l = p.variants.map(v => v.sku).filter(Boolean); return l.length > 2 ? `${l[0]} +${l.length - 1} more` : l.join(', '); };
  const optionsOf = p => p.variants.map(v => v.label).filter(Boolean).join(', ');

  if (page.kind === 'grid') {
    header(page.section || s.title);
    const cols = s.layout === 'g6' ? 2 : 3, rows = 3, gx = 46, gy = 40, top = 210, bottom = H - 110;
    const w = (W - 2 * M - gx * (cols - 1)) / cols, h = (bottom - top - gy * (rows - 1)) / rows;
    const textH = cols === 2 ? 204 : 190;
    page.items.forEach((p, i) => {
      const x = M + (i % cols) * (w + gx), y = top + Math.floor(i / cols) * (h + gy);
      const ih = h - textH;
      picture(g, K, images(p)[0], x, y, w, ih);
      let ty = y + ih + 40;
      const nameSize = cols === 2 ? 36 : 29;
      const nm = lines(p.name, w, nameSize, 700, s.showOptions && optionsOf(p) ? 1 : 2, head);
      nm.forEach(l => { text(l, x, ty, nameSize, 700, INK, 'left', head); ty += nameSize + 6; });
      if (s.showSku && skuOf(p)) { text(clipText(skuOf(p), w, 24, 400), x, ty - 2, 24, 400, MUTED); ty += 33; }
      if (s.showOptions && optionsOf(p)) { text(clipText(optionsOf(p), w, 24, 400), x, ty - 2, 24, 400, MUTED); ty += 33; }
      if (s.showDesc && p.desc && cols === 2 && ty < y + h - 80) { text(clipText(p.desc, w, 24, 400), x, ty - 2, 24, 400, MUTED); ty += 33; }
      const py = y + h - 8;
      const moq = wholesale && s.showMoq ? moqOf(p, p.variants[0], s) : '';
      const moqW = moq ? 130 : 0;
      priceLine(p, x, py, w - moqW, cols === 2 ? 40 : 33);
      if (moq) { K.font(20, 600); const label = `MOQ ${moq}`, pw = g.measureText(label).width + 26; g.fillStyle = SOFT; g.beginPath(); g.roundRect(x + w - pw, py - 29, pw, 38, 19); g.fill(); text(label, x + w - pw / 2, py - 3, 20, 600, INK, 'center'); }
    });
    footer();
  }

  if (page.kind === 'list') {
    header(s.title || 'Line sheet');
    const cols = [['Product', M + 160]];
    const xMoq = W - M - 20, xRrp = xMoq - (s.showMoq ? 130 : 0), xPrice = !wholesale ? xMoq : xRrp - (s.showRrp ? 170 : 0), xSku = W - M - (wholesale ? 720 : 500);
    if (s.showSku) cols.push(['SKU', xSku]);
    if (wholesale) { cols.push(['Wholesale', xPrice - (s.showRrp ? 0 : 0), 'right']); if (s.showRrp) cols.push(['RRP', xRrp, 'right']); if (s.showMoq) cols.push(['MOQ', xMoq, 'right']); } else cols.push(['Price', xPrice, 'right']);
    g.fillStyle = accent; g.fillRect(M, 200, W - 2 * M, 54);
    cols.forEach(([t, x, a], i) => text(t, i === 0 ? M + 20 : x, 236, 23, 600, '#fff', a || 'left'));
    for (const b of page.blocks) {
      if (b.head) { text(clipText(b.head, W - 2 * M, 36, 700), M, b.y + 66, 36, 700, accent, 'left', head); continue; }
      const { p, vars, y } = b;
      picture(g, K, images(p)[0], M, y + 16, 128, 128);
      const nameW = (s.showSku ? xSku : xPrice - 140) - (M + 160) - 24;
      text(clipText(p.name, nameW, 29, 700), M + 160, y + 52, 29, 700, INK, 'left', head);
      const simple = !s.showOptions && vars.length === 1;
      if (s.showDesc && p.desc) text(clipText(p.desc, simple || !vars[0].label ? nameW : W - M - (M + 160), 23, 400), M + 160, y + 88, 23, 400, MUTED);
      let vy = vars.length === 1 && !vars[0].label ? y + 52 : y + 130;
      for (const v of vars) {
        if (v.label) text(clipText(v.label, nameW, 23, 400), M + 160, vy, 23, 400, INK);
        if (s.showSku) text(clipText(v.sku, 190, 23, 400), xSku, vy, 23, 400, INK);
        const pr = priceOf(v, s);
        text(pr == null ? 'Ask' : fmt(pr), xPrice, vy, 24, 700, INK, 'right');
        if (wholesale && s.showRrp) text(v.retail == null ? '' : fmt(v.retail), xRrp, vy, 23, 400, MUTED, 'right');
        if (wholesale && s.showMoq) text(moqOf(p, v, s), xMoq, vy, 23, 400, INK, 'right');
        vy += LIST_ROW;
      }
      g.fillStyle = LINE; g.fillRect(M, y + b.h - 2, W - 2 * M, 2);
    }
    footer();
  }

  if (page.kind === 'one') {
    const p = page.p;
    header(page.section || s.title);
    const pics = images(p), thumbs = pics.slice(1, 5), ih = Math.round(H * (thumbs.length ? 0.45 : 0.52));
    picture(g, K, pics[0], M, 210, W - 2 * M, ih);
    let y = 210 + ih;
    if (thumbs.length) { const tw = (W - 2 * M - 3 * 20) / 4; thumbs.forEach((t, i) => picture(g, K, t, M + i * (tw + 20), y + 20, tw, 190)); y += 210; }
    y += 80;
    for (const l of lines(p.name, W - 2 * M, 56, 700, 2, head)) { text(l, M, y, 56, 700, INK, 'left', head); y += 64; }
    priceLine(p, M, y + 6, W - 2 * M, 46);
    const moq = wholesale && s.showMoq ? moqOf(p, p.variants[0], s) : '';
    if (moq) text(`Minimum order ${moq}`, W - M, y + 6, 27, 600, INK, 'right');
    y += 62;
    if (s.showDesc && p.desc) for (const l of lines(p.desc, W - 2 * M, 28, 400, 5)) { text(l, M, y, 28, 400, MUTED); y += 42; }
    y += 22;
    const rows = p.variants.filter(v => v.sku || v.label);
    if (rows.length && (s.showSku || s.showOptions)) {
      g.fillStyle = accent; g.fillRect(M, y, W - 2 * M, 2); y += 46;
      const max = Math.max(0, Math.floor((H - 130 - y) / 46));
      rows.slice(0, rows.length > max ? max - 1 : max).forEach(v => {
        text(clipText(v.label || p.name, 620, 25, 400), M, y, 25, 400, INK);
        if (s.showSku) text(clipText(v.sku, 420, 25, 400), M + 660, y, 25, 400, MUTED);
        const pr = priceOf(v, s); text(pr == null ? 'Ask' : fmt(pr), W - M, y, 26, 700, INK, 'right'); y += 46;
      });
      if (rows.length > max) text(`and ${rows.length - max + 1} more options${s.orderForm ? ', listed on the order form' : ''}`, M, y, 23, 400, MUTED);
    }
    footer();
  }

  if (page.kind === 'order') {
    header(page.first ? 'Order form' : 'Order form, continued');
    let y = 220;
    if (page.first) {
      const box = (label, x, by, w, h, name, multi) => { text(label, x, by, 22, 600, MUTED); fields.push({ name, x, y: by + 12, w, h, multi }); };
      const half = (W - 2 * M - 40) / 2;
      box('Business name', M, 236, half, 52, 'buyer_business'); box('Contact name', M + half + 40, 236, half, 52, 'buyer_contact');
      box('Email', M, 332, half, 52, 'buyer_email'); box('Phone', M + half + 40, 332, half, 52, 'buyer_phone');
      box('Shipping address', M, 428, half, 132, 'buyer_address', true); const q = (half - 30) / 2; box('PO number', M + half + 40, 428, q, 52, 'po_number'); box('Order date', M + half + 70 + q, 428, q, 52, 'order_date');
      y = 620;
    }
    const xSku = M + 20, xName = M + 300, xPrice = W - M - 430, xQty = W - M - 390, xTot = W - M - 210;
    g.fillStyle = accent; g.fillRect(M, y, W - 2 * M, 54);
    [['SKU', xSku], ['Product', xName], ['Unit price', xPrice, 'right'], ['Quantity', xQty + 20], ['Line total', xTot + 20]].forEach(([t, x, a]) => text(t, x, y + 36, 23, 600, '#fff', a || 'left'));
    y += 54;
    page.rows.forEach(({ p, v }, i) => {
      if (i % 2) { g.fillStyle = '#F8F8F6'; g.fillRect(M, y, W - 2 * M, 58); }
      text(clipText(v.sku, 260, 24, 400), xSku, y + 37, 24, 400, MUTED);
      text(clipText(p.name + (v.label ? ` (${v.label})` : ''), xPrice - xName - 150, 25, 500), xName, y + 37, 25, 500, INK);
      const pr = priceOf(v, s); text(pr == null ? 'Ask' : fmt(pr), xPrice, y + 37, 23, 600, INK, 'right');
      const n = page.start + i + 1;
      fields.push({ name: `qty_${n}`, x: xQty, y: y + 8, w: 160, h: 42 }, { name: `total_${n}`, x: xTot, y: y + 8, w: 210, h: 42 });
      y += 58; g.fillStyle = LINE; g.fillRect(M, y - 2, W - 2 * M, 2);
    });
    if (page.last) {
      y += 50; text('Order total', xTot - 30, y + 6, 27, 700, INK, 'right'); fields.push({ name: 'order_total', x: xTot, y: y - 30, w: 210, h: 52 });
      if (s.minOrder) text(clipText(`Minimum order: ${s.minOrder}`, 700, 23, 500), M, y + 6, 23, 500, MUTED);
    }
    footer();
  }

  if (page.kind === 'terms') {
    header(wholesale ? 'Terms and contact' : 'Contact');
    let y = 260;
    const block = (title, body) => {
      if (!String(body || '').trim() || y > H - 240) return;
      text(title, M, y, 27, 700, accent); y += 46;
      for (const l of lines(body, W - 2 * M, 28, 400, Math.max(1, Math.floor((H - 200 - y) / 42)))) { text(l, M, y, 28, 400, INK); y += 42; }
      y += 46;
    };
    block('Contact', s.contact);
    if (wholesale) { block('Minimum order', s.minOrder); block('Payment terms', s.payment); block('Lead time and shipping', s.leadTime); }
    block(wholesale ? 'Terms' : 'Information', s.terms);
    footer();
  }
  return { canvas: c, fields, links };
}
