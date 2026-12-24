// Word cloud output: canvas, SVG with outlines, vector PDF, CSV. Also reads the visitor's own silhouette picture.
import { canvasOf, csvBlob, pdfLib } from './lib.js';
import { FALLBACK, cmdBounds, toBlob, trace, withDpi } from './word-cloud-generator-base.js';

const boxOf = l => (l.cmds ? (l.b ||= cmdBounds(l.cmds)) : l.ink);
export function drawCloud(g, items, colorOf, k, bg, W, H) {
  if (bg) { g.fillStyle = bg; g.fillRect(0, 0, W * k, H * k); }
  for (const p of items) { const b = boxOf(p.l); g.save(); g.translate(p.x * k, p.y * k); g.rotate(p.a * Math.PI / 180); g.scale(p.size * k, p.size * k); g.translate(-(b[0] + b[2]) / 2, -(b[1] + b[3]) / 2); g.fillStyle = colorOf(p); if (p.l.cmds) { trace(g, p.l.cmds); g.fill(); } else { g.scale(0.01, 0.01); g.font = `${p.l.weight} 100px ${FALLBACK}`; g.textBaseline = 'alphabetic'; g.fillText(p.l.text, 0, 0); } g.restore(); }
}
export function cloudCanvas(items, colorOf, page, long, bg) { const k = long / Math.max(...page.px), c = canvasOf(page.px[0] * k, page.px[1] * k); drawCloud(c.getContext('2d'), items, colorOf, c.width / page.px[0], bg, page.px[0], page.px[1]); return c; }
// outline points on the page
function placed(p) {
  const b = boxOf(p.l), a = p.a * Math.PI / 180, c = Math.cos(a) * p.size, s = Math.sin(a) * p.size, mx = (b[0] + b[2]) / 2, my = (b[1] + b[3]) / 2;
  return p.l.cmds.map(q => { const o = [q[0]]; for (let i = 1; i < q.length; i += 2) { const x = q[i] - mx, y = q[i + 1] - my; o.push(p.x + x * c - y * s, p.y + x * s + y * c); } return o; });
}
// a word in a script the font lacks becomes a small picture
async function picture(p, color, k) {
  const b = boxOf(p.l), a = p.a * Math.PI / 180, bw = (b[2] - b[0]) * p.size, bh = (b[3] - b[1]) * p.size, w = Math.abs(bw * Math.cos(a)) + Math.abs(bh * Math.sin(a)) + 4 / k, h = Math.abs(bw * Math.sin(a)) + Math.abs(bh * Math.cos(a)) + 4 / k, c = canvasOf(Math.ceil(w * k), Math.ceil(h * k));
  drawCloud(c.getContext('2d'), [{ ...p, x: w / 2, y: h / 2 }], () => color, k, null, w, h); return { blob: await toBlob(c), x: p.x - w / 2, y: p.y - h / 2, w: c.width / k, h: c.height / k };
}
const dataUrl = b => new Promise((r, j) => { const f = new FileReader(); f.onload = () => r(f.result); f.onerror = j; f.readAsDataURL(b); });
const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])), f2 = v => +v.toFixed(2);

export async function cloudSvg(items, colorOf, page, bg) {
  const [W, H] = page.px, size = page.print ? `width="${+page.wIn.toFixed(4)}in" height="${+page.hIn.toFixed(4)}in"` : `width="${W}" height="${H}"`; const out = [];
  for (const p of items) {
    if (p.l.cmds) out.push(`<path fill="${colorOf(p)}" data-word="${esc(p.l.text)}" d="${placed(p).map(c => (c[0] === 'Z' ? 'Z' : c[0] + c.slice(1).map(f2).join(' '))).join('')}"/>`);
    else { const m = await picture(p, colorOf(p), 4000 / Math.max(W, H)); out.push(`<image data-word="${esc(p.l.text)}" x="${f2(m.x)}" y="${f2(m.y)}" width="${f2(m.w)}" height="${f2(m.h)}" href="${await dataUrl(m.blob)}"/>`); }
  }
  return new Blob([`<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" ${size} viewBox="0 0 ${W} ${H}" role="img"><title>Word cloud</title>${bg ? `<rect width="${W}" height="${H}" fill="${bg}"/>` : ''}\n${out.join('\n')}\n</svg>\n`], { type: 'image/svg+xml' });
}
export const pdfInches = page => (page.print ? [page.wIn, page.hIn] : page.px.map(v => v / Math.max(...page.px) * 10));
export async function cloudPdf(items, colorOf, page, bg) {
  const { PDFDocument } = await pdfLib(), doc = await PDFDocument.create(), [W, H] = page.px, [w, h] = pdfInches(page).map(v => v * 72), kx = w / W, ky = h / H, f = v => +v.toFixed(3), rgb = c => { const n = parseInt(c.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255].map(v => +(v / 255).toFixed(4)).join(' ') + ' rg\n'; };
  const pg = doc.addPage([w, h]); doc.setTitle('Word cloud'); let s = bg ? `q ${rgb(bg)}0 0 ${f(w)} ${f(h)} re f Q\n` : ''; s += `q ${kx} 0 0 ${-ky} 0 ${f(h)} cm\n`; const pics = [];
  for (const p of items) {
    if (!p.l.cmds) { pics.push(p); continue; } let x = 0, y = 0; s += rgb(colorOf(p));
    for (const c of placed(p)) {
      if (c[0] === 'Z') { s += 'h\n'; continue; } if (c[0] === 'M' || c[0] === 'L') s += `${f(c[1])} ${f(c[2])} ${c[0] === 'M' ? 'm' : 'l'}\n`;
      else if (c[0] === 'Q') s += [x + 2 / 3 * (c[1] - x), y + 2 / 3 * (c[2] - y), c[3] + 2 / 3 * (c[1] - c[3]), c[4] + 2 / 3 * (c[2] - c[4]), c[3], c[4]].map(f).join(' ') + ' c\n'; else s += c.slice(1).map(f).join(' ') + ' c\n';
      x = c[c.length - 2]; y = c[c.length - 1];
    } s += 'f\n';
  }
  pg.node.addContentStream(doc.context.register(doc.context.flateStream(s + 'Q\n')));
  for (const p of pics) { const m = await picture(p, colorOf(p), 4000 / Math.max(W, H)), im = await doc.embedPng(await m.blob.arrayBuffer()); pg.drawImage(im, { x: m.x * kx, y: h - (m.y + m.h) * ky, width: m.w * kx, height: m.h * ky }); }
  return new Blob([await doc.save()], { type: 'application/pdf' });
}
export async function cloudFiles({ items, colorOf, page, bg, long, table }) {
  const dpi = page.print ? Math.round(long / Math.max(page.wIn, page.hIn)) : 0, files = [], png = async b => { const c = cloudCanvas(items, colorOf, page, long, b), o = await withDpi(await toBlob(c), dpi); c.width = c.height = 1; return o; };
  if (bg) files.push({ name: 'word-cloud.png', blob: await png(bg) }); files.push({ name: 'word-cloud-transparent.png', blob: await png(null) });
  files.push({ name: 'word-cloud.svg', blob: await cloudSvg(items, colorOf, page, bg) }, { name: 'word-cloud.pdf', blob: await cloudPdf(items, colorOf, page, bg) }, { name: 'word-counts.csv', blob: csvBlob([['Word', 'Count', 'In the cloud'], ...table]) }); return files;
}

// ---- own silhouette: transparent pictures use their transparency, others split dark from light
export function silhouette(src, level, flip) {
  const k = Math.min(1, 700 / Math.max(src.width, src.height)), c = canvasOf(Math.max(1, src.width * k), Math.max(1, src.height * k)), g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(src, 0, 0, c.width, c.height);
  const im = g.getImageData(0, 0, c.width, c.height), d = im.data, n = d.length / 4, on = new Uint8Array(n); let clear = 0; for (let i = 0; i < n; i++) if (d[4 * i + 3] < 128) clear++;
  if (clear > n * 0.02) for (let i = 0; i < n; i++) on[i] = d[4 * i + 3] >= 128 ? 1 : 0;
  else {
    const lum = new Uint8Array(n), hist = new Float64Array(256); for (let i = 0; i < n; i++) { lum[i] = 0.2126 * d[4 * i] + 0.7152 * d[4 * i + 1] + 0.0722 * d[4 * i + 2]; hist[lum[i]]++; }
    let sum = 0; for (let i = 0; i < 256; i++) sum += i * hist[i]; let wb = 0, sb = 0, top = -1, th = 128; for (let i = 0; i < 256; i++) { wb += hist[i]; if (!wb || wb === n) continue; sb += i * hist[i]; const mb = sb / wb, mf = (sum - sb) / (n - wb), v = wb * (n - wb) * (mb - mf) ** 2; if (v > top) { top = v; th = i; } }
    th = Math.min(254, Math.max(1, th + level * 1.2)); let edge = 0, cnt = 0; const W = c.width, H = c.height; for (let x = 0; x < W; x++) { edge += (lum[x] <= th) + (lum[(H - 1) * W + x] <= th); cnt += 2; } for (let y = 0; y < H; y++) { edge += (lum[y * W] <= th) + (lum[y * W + W - 1] <= th); cnt += 2; }
    const dark = edge / cnt < 0.5; for (let i = 0; i < n; i++) on[i] = (lum[i] <= th) === dark ? 1 : 0; // the picture's edge is the background
  }
  let x0 = c.width, y0 = c.height, x1 = -1, y1 = -1, area = 0; for (let i = 0; i < n; i++) { const v = flip ? 1 - on[i] : on[i]; d[4 * i] = 40; d[4 * i + 1] = 52; d[4 * i + 2] = 92; d[4 * i + 3] = v * 255; if (v) { const x = i % c.width, y = (i / c.width) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); area++; } }
  if (area < n * 0.01) return null; g.putImageData(im, 0, 0); const o = canvasOf(x1 - x0 + 1, y1 - y0 + 1); o.getContext('2d').drawImage(c, -x0, -y0); return o;
}
