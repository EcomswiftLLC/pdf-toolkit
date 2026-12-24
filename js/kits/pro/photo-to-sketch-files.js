// Export: PNG, see-through PNG, print PDFs on Letter and A4, and SVG for the styles made of plain shapes.
import { canvasOf, toBlob, userError } from './lib.js';
import { withDpi } from './collage-maker-shared.js';
import { traceField } from './signature-generator-photo.js';
import { CPU, packZip, pdfBook } from './calendar-maker-draw.js';

export const VECTOR = ['ink', 'coloring', 'stencil'];
const MAX_SVG = 6e6, PAPERS = [['letter', 612, 792], ['a4', 595.276, 841.89]], MARGIN = 36;
const mix = (a, b, t) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('');
const rect = (x, y, w, h) => [['M', x, y], ['L', x + w, y], ['L', x + w, y + h], ['L', x, y + h], ['Z']];
const scaled = (cmds, k, dx = 0, dy = 0) => cmds.map(c => c.map((v, i) => (i === 0 ? v : v * k + (i % 2 ? dx : dy))));
const n1 = v => String(Math.round(v * 10) / 10), pathOf = cmds => cmds.map(c => c[0] + c.slice(1).map(n1).join(' ')).join('');
function image(buf, W, H) { const c = canvasOf(W, H); c.getContext('2d', CPU).putImageData(new ImageData(new Uint8ClampedArray(buf), W, H), 0, 0); return c; }

export async function buildFiles({ sketcher, style, p, W, H, base, title, say }) {
  const rest = () => new Promise(r => setTimeout(r)), files = [], vector = VECTOR.includes(style); say('Drawing at full size…', 0.05);
  const r = await sketcher.render({ style, p, W, H, clear: true, shapes: vector }, v => say('Drawing at full size…', 0.05 + v * 0.45));
  say('Saving the pictures…', 0.55); await rest(); let c = image(r.px, W, H); r.px = null; const png = await toBlob(c, 'image/png'); if (!png) throw userError('This device could not save a picture this large. Choose a smaller picture size.');
  files.push({ name: `${base}.png`, blob: await withDpi(png, 300) }); await rest(); let t = image(r.clear, W, H); r.clear = null; files.push({ name: `${base}-transparent.png`, blob: await withDpi(await toBlob(t, 'image/png'), 300) }); t.width = t.height = 1;
  // plain shapes, traced from the smooth line field
  let layers = null, noSvg = false; if (vector) {
    say('Tracing the lines…', 0.75); await rest(); layers = []; const k = W / r.w; for (let i = 0; i < r.shapes.length; i++) { const { cmds } = traceField({ d: new Float32Array(r.shapes[i]), w: r.w, h: r.h }, 1, { speck: 3, dropEdge: false }); layers.push({ cmds: scaled(cmds, k), fill: mix(p.paper, p.ink, (i + 1) / r.shapes.length) }); await rest(); }
    const doc = (list, bg) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">\n<title>${title}</title>\n${bg ? `<rect width="${W}" height="${H}" fill="${p.paper}"/>\n` : ''}${list.map(l => `<g id="${l.id}" fill="${l.fill}"><path d="${l.d}"/></g>`).join('\n')}\n</svg>\n`;
    const list = layers.map((l, i) => ({ id: style === 'stencil' ? `layer-${i + 1}` : 'lines', fill: l.fill, d: pathOf(l.cmds) })), size = list.reduce((a, l) => a + l.d.length, 0);
    if (size > MAX_SVG || !size) { layers = null; noSvg = true; } else { files.push({ name: `${base}.svg`, blob: new Blob([doc(list, style === 'stencil')], { type: 'image/svg+xml' }) }); if (style === 'stencil') list.forEach((l, i) => files.push({ name: `stencil-layers/layer-${i + 1}-of-${list.length}.svg`, blob: new Blob([doc([{ ...l, fill: '#000000' }], false)], { type: 'image/svg+xml' }) })); }
  }
  for (const [id, a, b] of PAPERS) {
    say('Making the print pages…', id === 'a4' ? 0.92 : 0.84); await rest(); const land = W > H, PW = land ? b : a, PH = land ? a : b, k = Math.min((PW - 2 * MARGIN) / W, (PH - 2 * MARGIN) / H), w = W * k, hh = H * k, x = (PW - w) / 2, y = (PH - hh) / 2, book = await pdfBook(title, 'Photo to Sketch'), pics = new Map(), ops = [];
    if (layers) { if (p.paper.toLowerCase() !== '#ffffff') ops.push({ fill: p.paper, cmds: rect(x, y, w, hh) }); for (const l of layers) ops.push({ fill: l.fill, cmds: scaled(l.cmds, k, x, y) }); }
    else { const o = { key: 'im', cmds: rect(x, y, w, hh) }; ops.push(o); const q = Math.min(1, 3200 / Math.max(W, H)), d = q < 1 ? canvasOf(W * q, H * q) : c; if (q < 1) { const g = d.getContext('2d', CPU); g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, d.width, d.height); } pics.set(o, { canvas: d, x, y, w, h: hh }); }
    await book.page({ W: PW, H: PH, ops }, pics, 0); files.push({ name: `${base}-${id}.pdf`, blob: await book.save() });
  }
  c.width = c.height = 1; say('Packing the ZIP…', 0.97); await rest(); return { zip: await packZip(files), noSvg };
}
