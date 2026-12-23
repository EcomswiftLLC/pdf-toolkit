// Signature outlines -> PNG, JPG, SVG and PDF files.
import { canvasOf, pdfLib, toBlob } from './lib.js';
import { bounds, mapCmds, paint, pathD } from './signature-generator-ink.js';

export const lum = hex => { const n = parseInt(hex.slice(1), 16), f = v => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(n >> 16) + 0.7152 * f((n >> 8) & 255) + 0.0722 * f(n & 255); };
export const isLight = hex => lum(hex) > 0.55;
// canvas with the signature inside; fit to maxW x maxH, padding as a share of the longer side
export function signatureCanvas(groups, color, maxW, maxH, { pad = 0.03, bg = null } = {}) {
  const b = bounds(groups), p = Math.max(b.w, b.h) * pad, w = b.w + 2 * p, h = b.h + 2 * p, k = Math.min(maxW / w, maxH / h), c = canvasOf(Math.max(1, w * k), Math.max(1, h * k)), g = c.getContext('2d');
  if (bg) { g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height); }
  paint(g, groups, k, (p - b.x) * k, (p - b.y) * k, color); return c;
}
const placed = (groups, W) => { const b = bounds(groups), p = Math.max(b.w, b.h) * 0.03, k = W / (b.w + 2 * p); return { h: (b.h + 2 * p) * k, groups: groups.map(g => ({ cmds: mapCmds(g.cmds, (x, y) => [(x - b.x + p) * k, (y - b.y + p) * k]), stroke: (g.stroke || 0) * k })) }; };
export function signatureSvg(groups, color, title) {
  const { h, groups: gs } = placed(groups, 1000), esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  return `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 ${+h.toFixed(2)}" width="1000" height="${+h.toFixed(2)}" role="img"><title>${esc(title)}</title><g fill="${color}">${gs.map(g => `<path d="${pathD(g.cmds)}"${g.stroke ? ` stroke="${color}" stroke-width="${+g.stroke.toFixed(3)}" stroke-linejoin="round"` : ''}/>`).join('')}</g></svg>\n`;
}
export async function signaturePdf(groups, color, title) {
  const { PDFDocument } = await pdfLib(), doc = await PDFDocument.create(), W = 432; // 6 inches wide
  let { h, groups: gs } = placed(groups, W); if (h > 432) { const k = 432 / h; gs = gs.map(g => ({ cmds: mapCmds(g.cmds, (x, y) => [x * k, y * k]), stroke: g.stroke * k })); h = 432; }
  const w = Math.min(W, W * 432 / placed(groups, W).h), page = doc.addPage([w, h]); doc.setTitle(title);
  const n = parseInt(color.slice(1), 16), rgb = [n >> 16, (n >> 8) & 255, n & 255].map(v => +(v / 255).toFixed(4)).join(' '), f = v => +v.toFixed(3);
  let s = `q ${rgb} rg ${rgb} RG 1 j 1 J 1 0 0 -1 0 ${f(h)} cm\n`;
  for (const g of gs) {
    let x = 0, y = 0;
    for (const c of g.cmds) {
      if (c[0] === 'Z') { s += 'h\n'; continue; }
      if (c[0] === 'M') s += `${f(c[1])} ${f(c[2])} m\n`; else if (c[0] === 'L') s += `${f(c[1])} ${f(c[2])} l\n`;
      else if (c[0] === 'Q') s += [x + 2 / 3 * (c[1] - x), y + 2 / 3 * (c[2] - y), c[3] + 2 / 3 * (c[1] - c[3]), c[4] + 2 / 3 * (c[2] - c[4]), c[3], c[4]].map(f).join(' ') + ' c\n';
      else s += c.slice(1).map(f).join(' ') + ' c\n';
      x = c[c.length - 2]; y = c[c.length - 1];
    }
    s += g.stroke ? `${f(g.stroke)} w B\n` : 'f\n';
  }
  page.node.addContentStream(doc.context.register(doc.context.flateStream(s + 'Q')));
  return new Blob([await doc.save()], { type: 'application/pdf' });
}
export async function fileSet(groups, color, title, prefix) {
  const dark = isLight(color);
  return [
    { name: prefix + '-transparent.png', blob: await toBlob(signatureCanvas(groups, color, 3000, 2000)) },
    { name: prefix + '-transparent-small.png', blob: await toBlob(signatureCanvas(groups, color, 600, 300)) },
    { name: prefix + (dark ? '-on-dark.jpg' : '-white.jpg'), blob: await toBlob(signatureCanvas(groups, color, 3000, 2000, { pad: 0.08, bg: dark ? '#131A36' : '#ffffff' }), 'image/jpeg', 0.95) },
    { name: prefix + '.svg', blob: new Blob([signatureSvg(groups, color, title)], { type: 'image/svg+xml' }) },
    { name: prefix + '.pdf', blob: await signaturePdf(groups, color, title) },
  ];
}
