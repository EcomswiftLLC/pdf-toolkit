// Shared parts of the Pro seller tools. Reuses the Business tools helpers and adds CSV, file drop, zip, money and report pages.
import { linkOption } from '../../linkload.js';
import { h, icon, announce } from '../../core.js';
import { canvasOf, canvasesToPdf, userError, loadScript, VENDOR } from '../office-lib.js';
export { h, icon, announce };
export { store, VENDOR, loadScript, pdfLib, toBlob, canvasOf, canvasesToPdf, previewOf, exporter, userError, fileSafe, readImage, dropzone } from '../office-lib.js';
export { panel, field, textarea, select, seg, check, range, debounce } from '../../ui.js';

// ---- drop area for any file type: accept e.g. '.csv,text/csv' ----
export function fileDrop({ title, hint, accept, multiple, onFiles, button = 'Choose file' }) {
  const input = h('input', { type: 'file', class: 'sr', accept, multiple: !!multiple, tabindex: '-1', 'aria-hidden': 'true' });
  const box = h('div', { class: 'bz-drop' },
    h('div', { class: 'bz-drop-ic' }, icon('upload')), h('p', { class: 'bz-drop-t' }, title), h('p', { class: 'bz-drop-h' }, hint),
    h('button', { class: 'btn btn-primary', type: 'button', onclick: () => input.click() }, button), input);
  input.addEventListener('change', () => { if (input.files.length) onFiles([...input.files]); input.value = ''; });
  ['dragenter', 'dragover'].forEach(t => box.addEventListener(t, e => { e.preventDefault(); box.classList.add('over'); }));
  ['dragleave', 'drop'].forEach(t => box.addEventListener(t, e => { e.preventDefault(); box.classList.remove('over'); }));
  box.addEventListener('drop', e => { const f = [...(e.dataTransfer?.files || [])]; if (f.length) onFiles(multiple ? f : f.slice(0, 1)); });
  box.append(linkOption({ accept, multiple, onFiles, drop: box }));
  return box;
}

// ---- CSV ----
export function parseCSV(text) {
  const s = String(text).replace(/^﻿/, '');
  const firstLine = s.slice(0, s.indexOf('\n') < 0 ? s.length : s.indexOf('\n'));
  const delim = [',', ';', '\t'].map(d => [d, firstLine.split(d).length]).sort((a, b) => b[1] - a[1])[0][0];
  const rows = []; let row = [], cell = '', q = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) { if (c === '"') { if (s[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
    else if (c === '"' && cell === '') q = true;
    else if (c === delim) { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && s[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += c;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows.filter(r => r.some(v => v.trim() !== ''));
}
// -> { headers: [...], rows: [ {Header: value} ] }
export function csvObjects(text) {
  const [head = [], ...rest] = parseCSV(text);
  const headers = head.map(x => x.trim());
  return { headers, rows: rest.map(r => Object.fromEntries(headers.map((k, i) => [k, (r[i] ?? '').trim()]))) };
}
// Cells that a spreadsheet would run as a formula get a leading quote mark.
const cellOut = v => { let t = String(v ?? ''); if (/^[=+\-@\t\r]/.test(t) && !/^-?\d+(\.\d+)?$/.test(t)) t = "'" + t; return /[",\r\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t; };
export const toCSV = rows => rows.map(r => r.map(cellOut).join(',')).join('\r\n') + '\r\n';
export const csvBlob = rows => new Blob(['﻿' + toCSV(rows)], { type: 'text/csv;charset=utf-8' });
export async function readText(file, maxMb = 20) {
  if (file.size > maxMb * 1024 * 1024) throw userError(`That file is larger than ${maxMb} MB.`);
  return file.text();
}

// ---- zip: files [{name, blob}] -> Blob ----
export async function zipBlob(files) {
  if (!window.fflate) await loadScript(VENDOR() + 'fflate.js');
  const out = {};
  for (const f of files) { let n = f.name, k = 1; while (out[n]) n = f.name.replace(/(\.[^.]*)?$/, `-${++k}$1`); out[n] = new Uint8Array(await f.blob.arrayBuffer()); }
  return new Blob([window.fflate.zipSync(out, { level: 6 })], { type: 'application/zip' });
}

// ---- numbers ----
export const num = v => { let t = String(v ?? '').trim(); const neg = /^\(.*\)$/.test(t) || /^-/.test(t); t = t.replace(/[^\d.,]/g, ''); if (/,\d{1,2}$/.test(t)) t = t.replace(/\./g, '').replace(',', '.'); else t = t.replace(/,/g, ''); const n = parseFloat(t); return Number.isFinite(n) ? (neg ? -n : n) : 0; };
export function money(cur = 'USD') { let f; try { f = new Intl.NumberFormat('en-US', { style: 'currency', currency: cur }); } catch (e) { f = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2 }); } return v => f.format(v); }
export const CURRENCIES = ['USD', 'EUR', 'GBP', 'CAD', 'AUD', 'NZD', 'CHF', 'SEK', 'NOK', 'DKK', 'PLN', 'AED', 'SAR', 'INR', 'PKR', 'SGD', 'HKD', 'JPY', 'ZAR', 'BRL', 'MXN', 'TRY'];

// ---- stat tiles for on-screen summaries ----
export const tiles = list => h('dl', { class: 'stats' }, list.map(s => h('div', { class: 'stat' }, h('dt', {}, s.label), h('dd', {}, String(s.value), s.hint ? h('span', { class: 'sh' }, s.hint) : null))));

// ---- report pages drawn on canvas (any language renders), 200 dpi ----
export const FONT = (size, weight = 400) => `${weight} ${size}px "Schibsted Grotesk", "Segoe UI", system-ui, sans-serif`;
export function wrapLines(g, text, width) {
  const out = [];
  for (const para of String(text ?? '').split('\n')) {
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
// report({paper:'letter'|'a4', accent, landscape}) -> flowing page builder
export function report({ paper = 'letter', accent = '#1B2342', landscape = false } = {}) {
  let [W, H] = paper === 'a4' ? [1654, 2339] : [1700, 2200]; let [wPt, hPt] = paper === 'a4' ? [595.28, 841.89] : [612, 792];
  if (landscape) { [W, H] = [H, W]; [wPt, hPt] = [hPt, wPt]; }
  const M = 110, INK = '#171B2E', MUTED = '#5C647F', LINE = '#E3E6F0';
  const pages = []; let g, y;
  const page = () => { const c = canvasOf(W, H); g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.fillStyle = accent; g.fillRect(0, 0, W, 16); pages.push(c); y = M; };
  const need = px => { if (y + px > H - M) page(); };
  const draw = (t, x, yy, size, weight, color, align = 'left') => { g.font = FONT(size, weight); g.fillStyle = color; g.textAlign = align; g.textBaseline = 'alphabetic'; g.fillText(t, x, yy); };
  page();
  const api = {
    W, H, M, INK, MUTED, LINE,
    get g() { return g; }, get y() { return y; }, set y(v) { y = v; },
    pages, page, need, draw,
    space(px) { y += px; },
    title(t, sub) { need(150); draw(t, M, y + 58, 60, 700, accent); y += 80; if (sub) { g.font = FONT(27); for (const l of wrapLines(g, sub, W - 2 * M)) { draw(l, M, y + 27, 27, 400, MUTED); y += 38; } } y += 24; },
    heading(t) { need(140); y += 24; draw(t, M, y + 34, 34, 700, INK); y += 50; g.fillStyle = LINE; g.fillRect(M, y, W - 2 * M, 2); y += 20; },
    text(t, { size = 27, weight = 400, color = INK } = {}) { g.font = FONT(size, weight); for (const l of wrapLines(g, t, W - 2 * M)) { need(size * 1.5); draw(l, M, y + size, size, weight, color); y += size * 1.45; } y += 8; },
    pairs(list) { for (const [k, v] of list) { g.font = FONT(27); const lines = wrapLines(g, v, W - 2 * M - 420); need(lines.length * 40 + 10); draw(k, M, y + 27, 27, 600, MUTED); lines.forEach(l => { draw(l, M + 420, y + 27, 27, 400, INK); y += 40; }); y += 6; } },
    tiles(list) { const n = Math.min(4, list.length), gap = 20, w = (W - 2 * M - gap * (n - 1)) / n; for (let r = 0; r < list.length; r += n) { need(160); list.slice(r, r + n).forEach((s, i) => { const x = M + i * (w + gap); g.fillStyle = '#F5F7FF'; g.fillRect(x, y, w, 140); g.fillStyle = accent; g.fillRect(x, y, 6, 140); draw(s.label, x + 30, y + 48, 24, 500, MUTED); let size = 46; g.font = FONT(size, 700); while (g.measureText(String(s.value)).width > w - 56 && size > 22) g.font = FONT(--size, 700); draw(String(s.value), x + 30, y + 108, size, 700, s.color || INK); }); y += 160; } },
    // cols: [{t:'Name', w: relative width, a:'left'|'right'}]; rows: string[][]
    table(cols, rows, { size = 24 } = {}) {
      const total = cols.reduce((a, c) => a + c.w, 0), inner = W - 2 * M, xs = []; let x = M;
      for (const c of cols) { const w = inner * c.w / total; xs.push([x, w]); x += w; }
      const head = () => { g.fillStyle = accent; g.fillRect(M, y, inner, 56); cols.forEach((c, i) => draw(c.t, c.a === 'right' ? xs[i][0] + xs[i][1] - 14 : xs[i][0] + 14, y + 36, size - 1, 600, '#fff', c.a || 'left')); y += 56; };
      need(56 + 60); head();
      for (const r of rows) {
        g.font = FONT(size); const cells = cols.map((c, i) => wrapLines(g, r[i] ?? '', xs[i][1] - 28));
        const hgt = Math.max(...cells.map(c => c.length), 1) * (size * 1.4) + 20;
        if (y + hgt > H - M) { page(); head(); }
        cells.forEach((lines, i) => lines.forEach((l, k) => draw(l, cols[i].a === 'right' ? xs[i][0] + xs[i][1] - 14 : xs[i][0] + 14, y + 10 + size + k * size * 1.4, size, 400, INK, cols[i].a || 'left')));
        y += hgt; g.fillStyle = LINE; g.fillRect(M, y, inner, 2);
      }
      y += 24;
    },
    // image canvas scaled into the content width, at most maxH tall
    image(img, { maxH = 1100, caption } = {}) { const k = Math.min((W - 2 * M) / img.width, maxH / img.height, 2), w = img.width * k, hh = img.height * k; need(hh + (caption ? 70 : 20)); if (caption) { draw(caption, M, y + 28, 26, 600, INK); y += 46; } g.drawImage(img, M, y, w, hh); g.strokeStyle = LINE; g.lineWidth = 2; g.strokeRect(M, y, w, hh); y += hh + 24; },
    finish(footer) { pages.forEach((c, i) => { g = c.getContext('2d'); if (footer) draw(footer, M, H - 48, 20, 400, MUTED); draw(`Page ${i + 1} of ${pages.length}`, W - M, H - 48, 20, 400, MUTED, 'right'); }); return pages; },
    toPdf() { return canvasesToPdf(pages, wPt, hPt); },
  };
  return api;
}
