// Writers for traced artwork: layered SVG, vector PDF with layers, DXF R12 outlines. Plus the canvas painter used for the small preview.
const NAMES = [['Black', 0, 0, 0], ['White', 255, 255, 255], ['Gray', 128, 128, 128], ['Light gray', 208, 208, 208], ['Charcoal', 60, 62, 66], ['Red', 220, 38, 38], ['Dark red', 128, 20, 24], ['Orange', 245, 130, 32], ['Amber', 250, 180, 40], ['Yellow', 250, 225, 60], ['Yellow', 248, 205, 28], ['Lime', 160, 210, 50], ['Green', 40, 160, 75], ['Dark green', 20, 80, 45], ['Mint', 160, 230, 195], ['Teal', 20, 130, 130], ['Aqua', 60, 200, 215], ['Sky blue', 120, 185, 240], ['Blue', 45, 95, 220], ['Navy', 25, 35, 80], ['Purple', 120, 60, 190], ['Lavender', 190, 170, 235], ['Magenta', 210, 40, 150], ['Pink', 248, 165, 195], ['Coral', 250, 115, 95], ['Brown', 115, 70, 40], ['Tan', 205, 170, 125], ['Cream', 250, 240, 215], ['Olive', 120, 120, 40]];
export const rgbOf = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
export function colorName(hex) {
  const [r, g, b] = rgbOf(hex); let best = 'Color', bd = 1e9;
  for (const [n, R, G, B] of NAMES) { const m = (r + R) / 2, d = (2 + m / 256) * (r - R) ** 2 + 4 * (g - G) ** 2 + (2 + (255 - m) / 256) * (b - B) ** 2; if (d < bd) { bd = d; best = n; } }
  return best;
}
export function layerNames(layers) {
  const seen = new Map(); return layers.map(l => { const n = colorName(l.color), k = (seen.get(n) || 0) + 1; seen.set(n, k); return k > 1 ? `${n} ${k}` : n; });
}
const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
export const esc = s => String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '').replace(/[&<>"]/g, c => ESC[c]);

// Path commands are flat numbers: 0 x y move, 1 x y line, 2 x1 y1 x2 y2 x y curve, 3 close. Relative text keeps files small; sums are done in hundredths so nothing drifts.
const f2 = n => { let s = (n / 100).toString(); if (s.startsWith('0.')) s = s.slice(1); else if (s.startsWith('-0.')) s = '-' + s.slice(2); return s; };
export function pathText(d) {
  let o = '', x = 0, y = 0, sx = 0, sy = 0; const r = v => Math.round(v * 100);
  const join = a => { let s = ''; a.forEach((n, i) => { const t = f2(n); s += i && t[0] !== '-' ? ' ' + t : t; }); return s; };
  for (let i = 0; i < d.length;) {
    const c = d[i];
    if (c === 0) { x = sx = r(d[i + 1]); y = sy = r(d[i + 2]); o += 'M' + join([x, y]); i += 3; }
    else if (c === 1) { const X = r(d[i + 1]), Y = r(d[i + 2]); if (X !== x || Y !== y) { const closing = d[i + 3] === 3 && X === sx && Y === sy; if (!closing) o += Y === y ? 'h' + f2(X - x) : X === x ? 'v' + f2(Y - y) : 'l' + join([X - x, Y - y]); } x = X; y = Y; i += 3; }
    else if (c === 2) { const v = [1, 2, 3, 4, 5, 6].map(k => r(d[i + k])); o += 'c' + join([v[0] - x, v[1] - y, v[2] - x, v[3] - y, v[4] - x, v[5] - y]); x = v[4]; y = v[5]; i += 7; }
    else { o += 'z'; x = sx; y = sy; i++; }
  }
  return o;
}

// art: { W, H (original pixels), layers: [{ color, d }], names, title }, size: { unit: 'px'|'in'|'mm', w, h }
const trim = n => String(+n.toFixed(3));
export function toSVG(art, size) {
  const u = size.unit === 'px' ? '' : size.unit;
  return `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape" width="${trim(size.w)}${u}" height="${trim(size.h)}${u}" viewBox="0 0 ${art.W} ${art.H}">\n<title>${esc(art.title)}</title>\n`
    + art.layers.map((l, i) => `<g id="${art.names[i].replace(/\s+/g, '-')}" inkscape:groupmode="layer" inkscape:label="${esc(art.names[i])} ${l.color}" fill="${l.color}"><path d="${pathText(l.d)}"/></g>\n`).join('') + '</svg>\n';
}
export const inMm = size => (size.unit === 'mm' ? size.w : size.unit === 'in' ? size.w * 25.4 : size.w * 25.4 / 96);

export function toPDF(art, size) {
  const k = inMm(size) / 25.4 * 72 / art.W, W = art.W * k, H = art.H * k, n = v => String(+v.toFixed(3)), enc = s => String(s).replace(/[^\x20-\x7e]/g, '?').replace(/([()\\])/g, '\\$1');
  const parts = [`${k.toFixed(8)} 0 0 ${(-k).toFixed(8)} 0 ${n(H)} cm`];
  art.layers.forEach((l, i) => {
    const c = rgbOf(l.color).map(v => n(v / 255)).join(' '), d = l.d, o = [`/OC /L${i} BDC`, `${c} rg`];
    for (let j = 0; j < d.length;) { if (d[j] === 0) { o.push(`${n(d[j + 1])} ${n(d[j + 2])} m`); j += 3; } else if (d[j] === 1) { o.push(`${n(d[j + 1])} ${n(d[j + 2])} l`); j += 3; } else if (d[j] === 2) { o.push(`${n(d[j + 1])} ${n(d[j + 2])} ${n(d[j + 3])} ${n(d[j + 4])} ${n(d[j + 5])} ${n(d[j + 6])} c`); j += 7; } else { o.push('h'); j++; } }
    o.push('f', 'EMC'); parts.push(o.join('\n'));
  });
  let body = parts.join('\n'), filter = ''; const E = new TextEncoder(); let data = E.encode(body);
  if (window.fflate) { data = window.fflate.zlibSync(data, { level: 6 }); filter = ' /Filter /FlateDecode'; }
  const first = 6, refs = art.layers.map((_, i) => `${first + i} 0 R`).join(' ');
  const objs = [
    `<< /Type /Catalog /Pages 2 0 R /OCProperties << /OCGs [${refs}] /D << /Order [${refs}] /ON [${refs}] >> >> >>`,
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${n(W)} ${n(H)}] /Contents 4 0 R /Resources << /Properties << ${art.layers.map((_, i) => `/L${i} ${first + i} 0 R`).join(' ')} >> >> >>`,
    null, `<< /Title (${enc(art.title)}) >>`,
    ...art.layers.map((l, i) => `<< /Type /OCG /Name (${enc(art.names[i] + ' ' + l.color)}) >>`),
  ];
  const chunks = [], off = []; let at = 0; const put = b => { const u = typeof b === 'string' ? E.encode(b) : b; chunks.push(u); at += u.length; };
  put('%PDF-1.5\n%\u00e2\u00e3\u00cf\u00d3\n');
  objs.forEach((o, i) => { off[i] = at; put(`${i + 1} 0 obj\n`); if (o === null) { put(`<< /Length ${data.length}${filter} >>\nstream\n`); put(data); put('\nendstream'); } else put(o); put('\nendobj\n'); });
  const x = at; put(`xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${off.map(v => String(v).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size ${objs.length + 1} /Root 1 0 R /Info 5 0 R >>\nstartxref\n${x}\n%%EOF\n`);
  return new Blob(chunks, { type: 'application/pdf' });
}

// Curves become short straight steps no further than tol (output units) from the true curve.
export function flatten(d, tol) {
  const loops = []; let cur = null, x = 0, y = 0;
  for (let i = 0; i < d.length;) {
    if (d[i] === 0) { cur = [[x = d[i + 1], y = d[i + 2]]]; loops.push(cur); i += 3; } else if (d[i] === 1) { cur.push([x = d[i + 1], y = d[i + 2]]); i += 3; }
    else if (d[i] === 2) {
      const [x1, y1, x2, y2, X, Y] = d.slice(i + 1, i + 7), dd = Math.max(Math.hypot(x - 2 * x1 + x2, y - 2 * y1 + y2), Math.hypot(x1 - 2 * x2 + X, y1 - 2 * y2 + Y)), n = Math.max(1, Math.min(200, Math.ceil(Math.sqrt(0.75 * dd / tol))));
      for (let k = 1; k <= n; k++) { const t = k / n, s = 1 - t; cur.push([s * s * s * x + 3 * s * s * t * x1 + 3 * s * t * t * x2 + t * t * t * X, s * s * s * y + 3 * s * s * t * y1 + 3 * s * t * t * y2 + t * t * t * Y]); } x = X; y = Y; i += 7;
    } else i++;
  }
  return loops;
}
const ACI = [[1, 255, 0, 0], [2, 255, 255, 0], [3, 0, 255, 0], [4, 0, 255, 255], [5, 0, 0, 255], [6, 255, 0, 255], [7, 0, 0, 0], [7, 255, 255, 255], [8, 128, 128, 128], [9, 192, 192, 192], [30, 255, 127, 0], [34, 153, 76, 0], [94, 0, 127, 0], [174, 0, 0, 127], [200, 127, 0, 255], [14, 127, 0, 0]];
export function toDXF(art, size) { // R12, millimetres, y up, one named layer per colour, closed polylines
  const k = inMm(size) / art.W, H = art.H * k, o = [], g = (...a) => { for (let i = 0; i < a.length; i += 2) o.push(String(a[i]), String(a[i + 1])); };
  const ln = art.names.map((n, i) => `${n}_${art.layers[i].color.slice(1)}`.toUpperCase().replace(/[^A-Z0-9_]/g, '_')), aci = art.layers.map(l => { const c = rgbOf(l.color); return ACI.map(a => [a[0], (a[1] - c[0]) ** 2 + (a[2] - c[1]) ** 2 + (a[3] - c[2]) ** 2]).sort((a, b) => a[1] - b[1])[0][0]; });
  g(0, 'SECTION', 2, 'HEADER', 9, '$ACADVER', 1, 'AC1009', 9, '$INSUNITS', 70, 4, 9, '$EXTMIN', 10, 0, 20, 0, 9, '$EXTMAX', 10, (art.W * k).toFixed(4), 20, H.toFixed(4), 0, 'ENDSEC');
  g(0, 'SECTION', 2, 'TABLES', 0, 'TABLE', 2, 'LTYPE', 70, 1, 0, 'LTYPE', 2, 'CONTINUOUS', 70, 0, 3, 'Solid line', 72, 65, 73, 0, 40, 0, 0, 'ENDTAB', 0, 'TABLE', 2, 'LAYER', 70, ln.length); ln.forEach((n, i) => g(0, 'LAYER', 2, n, 70, 0, 62, aci[i], 6, 'CONTINUOUS')); g(0, 'ENDTAB', 0, 'ENDSEC', 0, 'SECTION', 2, 'ENTITIES');
  art.layers.forEach((l, i) => { for (const p of flatten(l.d, 0.02 / k)) {
    const v = []; for (const [x, y] of p) { const a = (x * k).toFixed(4), b = (H - y * k).toFixed(4), z = v[v.length - 1]; if (!z || z[0] !== a || z[1] !== b) v.push([a, b]); } while (v.length > 1 && v[0][0] === v[v.length - 1][0] && v[0][1] === v[v.length - 1][1]) v.pop(); if (v.length < 3) continue;
    g(0, 'POLYLINE', 8, ln[i], 66, 1, 10, 0, 20, 0, 30, 0, 70, 1); for (const [a, b] of v) g(0, 'VERTEX', 8, ln[i], 10, a, 20, b, 30, 0); g(0, 'SEQEND', 8, ln[i]);
  } });
  g(0, 'ENDSEC', 0, 'EOF'); return o.join('\r\n') + '\r\n';
}

// ---- small on-screen picture ----
export function toPath2D(d) { const p = new Path2D(); for (let i = 0; i < d.length;) { if (d[i] === 0) { p.moveTo(d[i + 1], d[i + 2]); i += 3; } else if (d[i] === 1) { p.lineTo(d[i + 1], d[i + 2]); i += 3; } else if (d[i] === 2) { p.bezierCurveTo(d[i + 1], d[i + 2], d[i + 3], d[i + 4], d[i + 5], d[i + 6]); i += 7; } else { p.closePath(); i++; } } return p; }
export function eachNode(d, fn) { for (let i = 0; i < d.length;) { if (d[i] === 0) i += 3; else if (d[i] === 1) { fn(d[i + 1], d[i + 2]); i += 3; } else if (d[i] === 2) { fn(d[i + 5], d[i + 6]); i += 7; } else i++; } }
