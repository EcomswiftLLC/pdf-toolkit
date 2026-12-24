// Palette -> text formats, Adobe ASE, GIMP GPL, SVG and a PNG sheet.
import { hexToRgb, inkOn, nearestName, shades, formats } from './color-palette-generator-math.js';

// colors: hex list -> [{ id, name, hex }] with names that work in code (coral, coral-2 …)
export function named(colors) {
  const seen = {};
  return colors.map(hex => { const n = nearestName(hex).name; seen[n] = (seen[n] || 0) + 1; const id = seen[n] > 1 ? n + '-' + seen[n] : n; return { id, name: id, hex }; });
}
export function css(colors, full) {
  const rows = named(colors).flatMap(c => [`  --${c.id}: ${c.hex};`, ...(full ? shades(c.hex).map(s => `  --${c.id}-${s.step}: ${s.hex};`) : [])]);
  return ':root {\n' + rows.join('\n') + '\n}\n';
}
export function scss(colors, full) {
  const n = named(colors), rows = n.flatMap(c => [`$${c.id}: ${c.hex};`, ...(full ? shades(c.hex).map(s => `$${c.id}-${s.step}: ${s.hex};`) : [])]);
  return rows.join('\n') + '\n\n$palette: (\n' + n.map(c => `  "${c.id}": $${c.id},`).join('\n') + '\n);\n';
}
export function tailwind(colors, full) {
  const rows = named(colors).map(c => (full ? `        "${c.id}": {\n          DEFAULT: "${c.hex}",\n${shades(c.hex).map(s => `          ${s.step}: "${s.hex}",\n`).join('')}        },` : `        "${c.id}": "${c.hex}",`));
  return '/** @type {import("tailwindcss").Config} */\nmodule.exports = {\n  theme: {\n    extend: {\n      colors: {\n' + rows.join('\n') + '\n      },\n    },\n  },\n};\n';
}
export function json(colors, full) {
  const list = named(colors).map(c => { const f = formats(c.hex); return { name: c.name, hex: f.HEX, rgb: f.RGB, hsl: f.HSL, oklch: f.OKLCH, cmykApprox: f.CMYK, ...(full ? { shades: Object.fromEntries(shades(c.hex).map(s => [s.step, s.hex])) } : {}) }; });
  return JSON.stringify({ colors: list }, null, 2) + '\n';
}
export function gpl(colors, full) {
  const line = (hex, n) => hexToRgb(hex).map(v => String(v).padStart(3)).join(' ') + '\t' + n;
  const rows = named(colors).flatMap(c => [line(c.hex, c.name), ...(full ? shades(c.hex).map(s => line(s.hex, c.name + ' ' + s.step)) : [])]);
  return `GIMP Palette\nName: My palette\nColumns: ${full ? 12 : colors.length}\n#\n` + rows.join('\n') + '\n';
}
// Adobe Swatch Exchange: signature, version 1.0, number of blocks, then group start, one block per color (RGB floats), group end
export function ase(colors, full) {
  const list = named(colors).flatMap(c => [c, ...(full ? shades(c.hex).map(s => ({ name: c.name + ' ' + s.step, hex: s.hex })) : [])]);
  const out = [], view = new DataView(new ArrayBuffer(4)), put = n => { for (let i = 0; i < n; i++) out.push(view.getUint8(i)); };
  const u16 = v => { view.setUint16(0, v); put(2); }, u32 = v => { view.setUint32(0, v); put(4); }, f32 = v => { view.setFloat32(0, v); put(4); };
  const text = s => { u16(s.length + 1); for (let i = 0; i < s.length; i++) u16(s.charCodeAt(i)); u16(0); };
  const group = 'My palette';
  out.push(65, 83, 69, 70); u16(1); u16(0); u32(list.length + 2);
  u16(0xc001); u32(2 + 2 * (group.length + 1)); text(group);
  for (const c of list) { u16(1); u32(2 + 2 * (c.name.length + 1) + 4 + 12 + 2); text(c.name); out.push(82, 71, 66, 32); hexToRgb(c.hex).forEach(v => f32(v / 255)); u16(2); }
  u16(0xc002); u32(0);
  return new Uint8Array(out);
}
export function svg(colors) {
  const W = 1200, H = 480, w = W / colors.length, n = named(colors), size = Math.min(26, w / 6), f = v => +v.toFixed(2);
  const col = (c, i) => `<g id="${c.id}"><rect x="${f(i * w)}" y="0" width="${f(w + (i < n.length - 1 ? 0.5 : 0))}" height="${H}" fill="${c.hex}"/><text x="${f((i + 0.5) * w)}" y="${H - 40}" fill="${inkOn(c.hex)}" font-family="Arial, Helvetica, sans-serif" font-size="${f(size)}" font-weight="700" text-anchor="middle">${c.hex}</text></g>`;
  return `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img"><title>Color palette</title>\n${n.map(col).join('\n')}\n</svg>\n`;
}
// one page: large swatches with their values, and the shade scale below each
export function sheet(colors) {
  const n = colors.length, rows = n > 5 ? 2 : 1, per = Math.ceil(n / rows), W = 2400, M = 80, gap = 28, w = (W - 2 * M - gap * (per - 1)) / per, sw = 420, info = 236, sc = 78, block = sw + info + sc + 60;
  const c = document.createElement('canvas'); c.width = W; c.height = 2 * M + rows * block - 60;
  const g = c.getContext('2d'), F = (s, k) => `${k} ${s}px "Schibsted Grotesk","Segoe UI",Arial,sans-serif`; g.fillStyle = '#FFFFFF'; g.fillRect(0, 0, W, c.height);
  named(colors).forEach((x, i) => {
    const px = M + (i % per) * (w + gap), py = M + Math.floor(i / per) * block, f = formats(x.hex);
    const t = (s, y, size, k, col) => { let z = size; g.font = F(z, k); while (g.measureText(s).width > w && z > 12) { z--; g.font = F(z, k); } g.fillStyle = col; g.fillText(s, px, y); };
    g.fillStyle = x.hex; g.fillRect(px, py, w, sw); g.strokeStyle = 'rgba(20,23,31,.16)'; g.lineWidth = 2; g.strokeRect(px, py, w, sw);
    t(x.hex, py + sw + 58, 46, 700, '#14171F'); t(x.name, py + sw + 98, 28, 500, '#4D5670'); t(f.RGB, py + sw + 142, 25, 400, '#4D5670'); t(f.HSL, py + sw + 176, 25, 400, '#4D5670'); t('CMYK about ' + f.CMYK, py + sw + 210, 25, 400, '#4D5670');
    const s = shades(x.hex), each = w / s.length; s.forEach((k, j) => { g.fillStyle = k.hex; g.fillRect(px + j * each, py + sw + info, j < s.length - 1 ? each + 1 : each, sc); });
  });
  return c;
}
export const FORMATS = [['png', 'PNG sheet'], ['svg', 'SVG'], ['css', 'CSS variables'], ['scss', 'SCSS'], ['tailwind', 'Tailwind config'], ['json', 'JSON'], ['ase', 'Adobe ASE'], ['gpl', 'GIMP GPL']];
