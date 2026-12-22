// Draws one label on a canvas at 300 dpi, sizes the text to fit, and lays labels out on sheets.
import qrcode from '../../../vendor/qr/qrcode.js';
import { canvasOf, FONT, pdfLib, toBlob } from './lib.js';
import { HEAD, AGES, WARNINGS } from './gpsr-label-generator-data.js';

export const PX = 300 / 25.4; // pixels per millimeter
const PT = 25.4 / 72;         // millimeters per point

// id, name, label size (mm); sheet: fixed template positions (mm)
export const SIZES = [
  { id: '100x100', t: '100 × 100 mm', w: 100, h: 100 },
  { id: '100x70', t: '100 × 70 mm', w: 100, h: 70 },
  { id: '100x50', t: '100 × 50 mm', w: 100, h: 50 },
  { id: '80x50', t: '80 × 50 mm', w: 80, h: 50 },
  { id: '57x32', t: '57 × 32 mm (small thermal)', w: 57, h: 32 },
  { id: '4x6', t: '4 × 6 in shipping label', w: 101.6, h: 152.4 },
  { id: 'a6', t: 'A6 (105 × 148 mm)', w: 105, h: 148 },
  { id: 'l7165', t: 'Avery L7165, A4, 8 per sheet', w: 99.1, h: 67.7, sheet: { paper: 'a4', cols: 2, rows: 4, left: 4.65, top: 13.1, gx: 2.5, gy: 0 } },
  { id: 'l7173', t: 'Avery L7173, A4, 10 per sheet', w: 99.1, h: 57, sheet: { paper: 'a4', cols: 2, rows: 5, left: 4.65, top: 6, gx: 2.5, gy: 0 } },
  { id: 'l7169', t: 'Avery L7169, A4, 4 per sheet', w: 99.1, h: 139, sheet: { paper: 'a4', cols: 2, rows: 2, left: 4.65, top: 9.5, gx: 2.5, gy: 0 } },
  { id: '5163', t: 'Avery 5163, Letter, 10 per sheet', w: 101.6, h: 50.8, sheet: { paper: 'letter', cols: 2, rows: 5, left: 3.97, top: 12.7, gx: 4.76, gy: 0 } },
  { id: '5164', t: 'Avery 5164, Letter, 6 per sheet', w: 101.6, h: 84.67, sheet: { paper: 'letter', cols: 2, rows: 3, left: 3.97, top: 12.7, gx: 4.76, gy: 0 } },
  { id: 'custom', t: 'My own size' },
];
export const PAPER = { a4: { t: 'A4', w: 210, h: 297 }, letter: { t: 'US Letter', w: 215.9, h: 279.4 } };

export function sizeOf(s) {
  const p = SIZES.find(x => x.id === s.size) || SIZES[0];
  if (p.id !== 'custom') return p;
  const clamp = (v, d) => Math.min(200, Math.max(25, Number(v) || d));
  return { id: 'custom', t: 'Custom', w: clamp(s.cw, 100), h: clamp(s.ch, 70) };
}
export function gridOf(size, paper) {
  if (size.sheet) return { ...size.sheet, w: size.w, h: size.h };
  const P = PAPER[paper] || PAPER.a4, m = 7, g = 2;
  const cols = Math.floor((P.w - 2 * m + g) / (size.w + g)), rows = Math.floor((P.h - 2 * m + g) / (size.h + g));
  if (cols < 1 || rows < 1) return null;
  return { paper, cols, rows, left: (P.w - cols * size.w - (cols - 1) * g) / 2, top: (P.h - rows * size.h - (rows - 1) * g) / 2, gx: g, gy: g, w: size.w, h: size.h };
}

// ---------------------------------------------------------------- pictograms, drawn in a 100 × 100 box
const path = (g, d, fill) => { const p = new Path2D(d); if (fill) g.fill(p); else g.stroke(p); };
const ban = g => { g.lineWidth = 8; path(g, 'M50 5a45 45 0 1 0 .1 0Z'); path(g, 'M19 19 81 81'); };
const tri = g => { g.lineWidth = 8; path(g, 'M50 8 95 90H5Z'); };
export const PICTOS = [
  { id: 'warning', t: 'General warning', draw: g => { tri(g); g.fillRect(45, 36, 10, 30); g.beginPath(); g.arc(50, 77, 6, 0, 7); g.fill(); } },
  { id: 'manual', t: 'Read the instructions', draw: g => { g.lineWidth = 7; path(g, 'M50 24C38 14 22 14 8 18V80C22 76 38 76 50 86 62 76 78 76 92 80V18C78 14 62 14 50 24ZM50 24V84'); g.lineWidth = 4; path(g, 'M18 34H40M18 48H40M18 62H40M60 34H82M60 48H82M60 62H82'); } },
  { id: 'age03', t: 'Not for ages 0 to 3', draw: g => { g.lineWidth = 8; path(g, 'M50 5a45 45 0 1 0 .1 0Z'); g.lineWidth = 4; path(g, 'M50 18a17 17 0 1 0 .1 0Z'); for (const x of [43, 57]) { g.beginPath(); g.arc(x, 31, 2.8, 0, 7); g.fill(); } path(g, 'M42 41q8 -6 16 0'); g.font = FONT(29, 700); g.textAlign = 'center'; g.fillText('0-3', 50, 79); g.lineWidth = 7; path(g, 'M19 19 81 81'); } },
  { id: 'noflame', t: 'Keep away from flame', draw: g => { path(g, 'M52 16C58 32 74 40 70 62 67 76 58 82 49 82 37 82 29 73 30 60 31 52 36 46 40 42 40 50 43 54 47 55 42 40 46 28 52 16Z', true); ban(g); } },
  { id: 'children', t: 'Keep away from children', draw: g => { g.beginPath(); g.arc(50, 31, 10, 0, 7); g.fill(); g.lineWidth = 9; path(g, 'M50 44V64M32 50 50 46 68 50M39 82 50 64 61 82'); ban(g); } },
  { id: 'indoor', t: 'Indoor use only', draw: g => { g.lineWidth = 8; path(g, 'M8 50 50 14 92 50M20 42V88H80V42'); path(g, 'M41 88V64H59V88'); } },
  { id: 'dry', t: 'Keep dry', draw: g => { g.lineWidth = 7; path(g, 'M10 50C12 26 30 14 50 14S88 26 90 50Q80 42 70 50 60 42 50 50 40 42 30 50 20 42 10 50ZM50 50V78a9 9 0 0 1-18 0M50 6V14'); } },
  { id: 'hot', t: 'Hot surface', draw: g => { tri(g); g.lineWidth = 6; for (const x of [36, 50, 64]) path(g, `M${x} 40c-8 8 8 12 0 22`); path(g, 'M26 76H74'); } },
  { id: 'electric', t: 'Electricity', draw: g => { tri(g); path(g, 'M54 30 36 61H48L45 80 65 51H52L58 30Z', true); } },
  { id: 'weee', t: 'Crossed-out bin (electrical waste)', draw: g => { g.lineWidth = 6; path(g, 'M28 30 33 70H67L72 30M24 24H76M42 24V16H58V24M42 40 44 60M58 40 56 60'); g.beginPath(); g.arc(38, 75, 5, 0, 7); g.stroke(); path(g, 'M16 12 84 80M16 80 84 12'); g.fillRect(24, 87, 52, 9); } },
  // Conformity mark: two half rings with the standard proportions. Offered only after the seller confirms they may use it.
  { id: 'ce', t: 'CE mark', mark: true, draw: g => { g.lineWidth = 11; g.lineCap = 'butt'; g.beginPath(); g.arc(34, 50, 29, Math.PI / 2, Math.PI * 1.5); g.stroke(); g.beginPath(); g.arc(92, 50, 29, Math.PI / 2, Math.PI * 1.5); g.stroke(); g.fillRect(64, 44.5, 25, 11); } },
];
export function drawPicto(g, id, x, y, s) {
  const p = PICTOS.find(q => q.id === id); if (!p) return;
  g.save(); g.translate(x, y); g.scale(s / 100, s / 100); g.fillStyle = g.strokeStyle = '#000'; g.lineCap = 'round'; g.lineJoin = 'round'; p.draw(g); g.restore();
}

// ---------------------------------------------------------------- label content
export const urlOf = v => { const t = String(v || '').trim(); return !t ? '' : /^[a-z][a-z0-9+.-]*:/i.test(t) ? t : 'https://' + t; };
const head = (k, langs) => [...new Set(langs.slice(0, 2).map(l => HEAD[k][l]))].join(' / ');
export function warningsOf(s, product, lang) {
  const age = AGES.find(a => a.id === s.age);
  return { age: age && age.text ? age.text[lang] : '', list: WARNINGS.filter(w => s.warns.includes(w.id)).map(w => w.text[lang]) };
}
export const customOf = (s, product) => [...String(s.custom || '').split('\n'), ...String(product.warnings || '').split('|')].map(t => t.trim()).filter(Boolean);
export function operators(s) {
  const out = [['manufacturer', s.mfr]];
  if (s.importer.on) out.push(['importer', s.importer]);
  if (s.rp.on) out.push(['responsible', s.rp]);
  return out.filter(([, o]) => [o.name, o.brand, o.address, o.contact].some(v => String(v || '').trim()));
}
const linesOf = o => [[o.name, o.brand].map(v => String(v || '').trim()).filter(Boolean).join(', '), String(o.address || '').split('\n').map(v => v.trim()).filter(Boolean).join(', '), String(o.contact || '').trim()].filter(Boolean);
export function idsOf(p, langs) { return ['type', 'batch', 'serial'].filter(k => String(p[k] || '').trim()).map(k => `${head(k, langs)}: ${p[k].trim()}`); }

// Blocks in reading order; each {t, w: weight, k: size factor, gap}
function blocks(s, p) {
  const langs = s.langs.length ? s.langs : ['en'];
  const id = [{ t: p.name || '', w: 700, k: 1.45 }, ...idsOf(p, langs).map(t => ({ t, w: 500 }))];
  const who = [];
  for (const [k, o] of operators(s)) { who.push({ t: head(k, langs), w: 700, gap: 0.55 }); for (const t of linesOf(o)) who.push({ t }); }
  const warn = [];
  const custom = customOf(s, p);
  if (WARNINGS.some(w => s.warns.includes(w.id)) || s.age !== 'none' || custom.length) {
    warn.push({ t: head('safety', langs), w: 700 });
    for (const l of langs) {
      const { age, list } = warningsOf(s, p, l);
      if (!age && !list.length) continue;
      const pre = langs.length > 1 ? l.toUpperCase() + '  ' : '';
      if (age) warn.push({ t: pre + age, w: 700, gap: 0.3 });
      if (list.length) warn.push({ t: (age ? '' : pre) + list.join(' '), gap: age ? 0 : 0.3 });
    }
    for (const t of custom) warn.push({ t, gap: 0.3 });
  }
  return { id, who, warn };
}

// Flow blocks into a column; the QR box (if any) narrows the lines beside it. Returns bottom y, or draws when paint is true.
function flow(g, list, col, base, qr, paint) {
  let y = col.y, ok = true;
  for (const b of list) {
    const size = base * (b.k || 1), lh = size * 1.22;
    if (b.gap) y += base * b.gap;
    g.font = FONT(size, b.w || 400);
    const width = () => (qr && y < qr.y + qr.s && col.x + col.w > qr.x ? qr.x - base * 0.6 - col.x : col.w);
    let line = '';
    const put = () => { if (paint) g.fillText(line, col.x, y + size * 0.95); y += lh; line = ''; };
    for (let word of String(b.t).split(/(\s+)/)) {
      if (!word) continue;
      if (/^\s+$/.test(word)) { if (line) line += word; continue; }
      if (line && g.measureText(line + word).width > width()) { line = line.trimEnd(); put(); }
      while (g.measureText(line + word).width > width() && word.length > 1) { // one very long word
        let i = word.length - 1; while (i > 1 && g.measureText(word.slice(0, i)).width > width()) i--;
        line = word.slice(0, i); word = word.slice(i); put();
      }
      if (width() < size * 3) ok = false;
      line += word;
    }
    if (line) put();
  }
  return { y, ok };
}

// -> { canvas, pt (text size used), fits }
export function drawLabel(s, p) {
  const size = sizeOf(s), W = Math.round(size.w * PX), H = Math.round(size.h * PX);
  const c = canvasOf(W, H), g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.fillStyle = '#000'; g.textBaseline = 'alphabetic'; g.textAlign = 'left';
  const small = Math.min(size.w, size.h), M = (small < 45 ? 1.8 : 3) * PX;
  const url = urlOf(s.url || p.url);
  let code = null;
  if (s.qr !== false && urlOf(p.url || s.url)) { try { code = qrcode(0, 'M'); code.addData(unescape(encodeURIComponent(urlOf(p.url || s.url)))); code.make(); } catch (e) { code = null; } }
  const two = size.w >= size.h * 1.3 && size.w >= 75;
  const qs = code ? Math.min(24, Math.max(small < 45 ? 11 : 14, small * 0.2)) * PX : 0;
  const qr = code ? { x: W - M - qs, y: M, s: qs } : null;
  const marks = s.pictos.filter(id => PICTOS.some(q => q.id === id) && (id !== 'ce' || s.ceOk));
  let icon = marks.length ? Math.min(11, Math.max(6, small * 0.11)) * PX : 0;
  if (marks.length) icon = Math.min(icon, (W - 2 * M) / (marks.length * 1.25));
  if (marks.includes('ce')) icon = Math.max(icon, 7.5 * PX); // keeps the CE letters at least 5 mm high
  const bottom = H - M - (icon ? icon + 1.2 * PX : 0);
  const b = blocks(s, p);
  const cw = two ? (W - 2 * M - 3 * PX) / 2 : W - 2 * M;
  const layout = (base, paint) => {
    if (two) {
      const left = flow(g, [...b.id, ...b.who], { x: M, y: M, w: cw }, base, null, paint);
      const right = flow(g, b.warn, { x: M + cw + 3 * PX, y: M, w: cw }, base, qr, paint);
      return { y: Math.max(left.y, right.y, qr ? qr.y + qr.s : 0), ok: left.ok && right.ok };
    }
    const r = flow(g, [...b.id, ...b.who, ...b.warn.map((x, i) => (i ? x : { ...x, gap: 0.6 }))], { x: M, y: M, w: cw }, base, qr, paint);
    return { y: Math.max(r.y, qr ? qr.y + qr.s : 0), ok: r.ok };
  };
  let pt = 11, fits = false;
  for (; pt >= 4.4; pt -= 0.25) { const r = layout(pt * PT * PX, false); if (r.ok && r.y <= bottom) { fits = true; break; } }
  if (!fits) pt = 4.5;
  g.save(); g.beginPath(); g.rect(0, 0, W, fits ? H : bottom); g.clip(); layout(pt * PT * PX, true); g.restore();
  if (code) {
    const n = code.getModuleCount(), m = qr.s / n;
    g.fillStyle = '#fff'; g.fillRect(qr.x - m, qr.y - m, qr.s + 2 * m, qr.s + 2 * m); g.fillStyle = '#000';
    for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (code.isDark(r, k)) g.fillRect(Math.round(qr.x + k * m), Math.round(qr.y + r * m), Math.ceil(m), Math.ceil(m));
  }
  marks.forEach((id, i) => drawPicto(g, id, M + i * icon * 1.25, H - M - icon, icon));
  return { canvas: c, pt, fits, url, size };
}

// ---------------------------------------------------------------- PDFs
const mmPt = v => v * 72 / 25.4;
// labels: [{ canvas, copies }] ; each picture is embedded once
export async function sheetPdf(labels, size, grid, { start = 1, guides = true } = {}) {
  const { PDFDocument, rgb } = await pdfLib();
  const doc = await PDFDocument.create(), P = PAPER[grid.paper], per = grid.cols * grid.rows;
  let page = null, at = start - 1;
  for (const l of labels) {
    const img = await doc.embedPng(await (await toBlob(l.canvas)).arrayBuffer());
    for (let k = 0; k < l.copies; k++, at++) {
      if (!page || at % per === 0) page = doc.addPage([mmPt(P.w), mmPt(P.h)]);
      const i = at % per, x = grid.left + (i % grid.cols) * (size.w + grid.gx), y = grid.top + Math.floor(i / grid.cols) * (size.h + grid.gy);
      const box = { x: mmPt(x), y: mmPt(P.h - y - size.h), width: mmPt(size.w), height: mmPt(size.h) };
      page.drawImage(img, box);
      if (guides) page.drawRectangle({ ...box, borderWidth: 0.4, borderColor: rgb(0.72, 0.72, 0.72) });
    }
  }
  return new Blob([await doc.save()], { type: 'application/pdf' });
}
export async function singlePdf(labels, size) {
  const { PDFDocument } = await pdfLib();
  const doc = await PDFDocument.create();
  for (const l of labels) {
    const img = await doc.embedPng(await (await toBlob(l.canvas)).arrayBuffer());
    for (let k = 0; k < l.copies; k++) doc.addPage([mmPt(size.w), mmPt(size.h)]).drawImage(img, { x: 0, y: 0, width: mmPt(size.w), height: mmPt(size.h) });
  }
  return new Blob([await doc.save()], { type: 'application/pdf' });
}

// ---------------------------------------------------------------- text for the online listing
export function listingText(s, p, langName) {
  const langs = s.langs.length ? s.langs : ['en'];
  const out = [];
  for (const l of langs) {
    out.push(`--- ${langName(l)} ---`, `${HEAD.product[l]}: ${p.name}`);
    for (const k of ['type', 'batch', 'serial']) if (String(p[k] || '').trim()) out.push(`${HEAD[k][l]}: ${p[k].trim()}`);
    for (const [k, o] of operators(s)) out.push('', `${HEAD[k][l]}:`, ...linesOf(o));
    const { age, list } = warningsOf(s, p, l), custom = customOf(s, p);
    if (age || list.length || custom.length) out.push('', `${HEAD.safety[l]}:`, ...[age, ...list, ...custom].filter(Boolean).map(t => '- ' + t));
    if (urlOf(p.url || s.url)) out.push('', urlOf(p.url || s.url));
    out.push('');
  }
  return out.join('\r\n');
}
