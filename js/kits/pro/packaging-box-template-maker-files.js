// Writers for the dieline: vector PDF (full size + printable pages, with layers and spot colours), SVG and DXF.
import { pdfLib } from './lib.js';
import { linesOf, boundsOf, tiling, PRINT_MARGIN } from './packaging-box-template-maker-geo.js';

const PT = 72 / 25.4;
export const COLORS = { cut: '#E6007E', crease: '#0077C8', safe: '#1E8E4A', bleed: '#FBE3EF', dim: '#44495C' };
export const fmtLen = (mm, unit) => (unit === 'in' ? (mm / 25.4).toFixed(3).replace(/0$/, '') : (Math.round(mm * 10) / 10).toString());
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// pieces placed left to right in one coordinate space
export function arrange(box, bleed, unit) {
  let cursor = 0;
  return box.pieces.map(piece => {
    const b = boundsOf(piece), dx = cursor - b.x0 + bleed, dy = -b.y0 + bleed;
    cursor += b.w + 2 * bleed + 24;
    const mv = ([x, y]) => [x + dx, y + dy];
    const lines = linesOf(piece);
    const safeRects = bleed >= 0 ? piece.panels.filter(p => p.main).map(p => [p.main[0] + dx, p.main[1] + dy, p.main[2] + dx, p.main[3] + dy]) : [];
    return {
      name: piece.name,
      x: b.x0 + dx, y: b.y0 + dy, w: b.w, h: b.h,
      polys: piece.panels.map(p => p.pts.map(mv)),
      cuts: lines.cuts.map(c => c.map(mv)),
      folds: lines.folds.map(f => f.map(mv)),
      safeRects,
      labels: piece.panels.filter(p => p.main).map(p => ({ name: p.name, size: `${fmtLen(p.main[2] - p.main[0], unit)} x ${fmtLen(p.main[3] - p.main[1], unit)}`, at: mv([(p.main[0] + p.main[2]) / 2, (p.main[1] + p.main[3]) / 2]), room: [p.main[2] - p.main[0], p.main[3] - p.main[1]] })),
    };
  });
}
export const safeInset = (r, s) => (r[2] - r[0] > 2 * s + 2 && r[3] - r[1] > 2 * s + 2 ? [r[0] + s, r[1] + s, r[2] - s, r[3] - s] : null);
const labelSize = l => Math.min(3.6, l.room[0] / 11, l.room[1] / 4);

// ---------------------------------------------------------------- SVG (millimetre units, named layers)
export function toSVG(box, o) {
  const pieces = arrange(box, o.bleed, o.unit), pad = o.dims ? 14 : 2;
  const W = Math.max(...pieces.map(p => p.x + p.w + o.bleed)), H = Math.max(...pieces.map(p => p.y + p.h + o.bleed));
  const f = v => +v.toFixed(3);
  const pts = l => l.map(p => `${f(p[0])},${f(p[1])}`).join(' ');
  const layer = (id, attrs, body) => `<g id="${id}" inkscape:groupmode="layer" inkscape:label="${id}" ${attrs}>\n${body}\n</g>`;
  const out = [];
  if (o.bleed > 0) out.push(layer('Bleed', `fill="${COLORS.bleed}" stroke="${COLORS.bleed}" stroke-width="${o.bleed * 2}" stroke-linejoin="round"`, [...pieces.flatMap(p => p.polys.map(q => `<polygon points="${pts(q)}"/>`)), ...pieces.flatMap(p => p.polys.map(q => `<polygon points="${pts(q)}" fill="#fff" stroke="none"/>`))].join('\n')));
  if (o.safe > 0) out.push(layer('Safe-zone', `fill="none" stroke="${COLORS.safe}" stroke-width="0.2" stroke-dasharray="1 1.2"`, pieces.flatMap(p => p.safeRects.map(r => safeInset(r, o.safe)).filter(Boolean).map(r => `<rect x="${f(r[0])}" y="${f(r[1])}" width="${f(r[2] - r[0])}" height="${f(r[3] - r[1])}"/>`)).join('\n')));
  out.push(layer('Cut', `fill="none" stroke="${COLORS.cut}" stroke-width="0.25"`, pieces.flatMap(p => p.cuts.map(c => `<polyline points="${pts(c)}"/>`)).join('\n')));
  out.push(layer('Crease', `fill="none" stroke="${COLORS.crease}" stroke-width="0.25" stroke-dasharray="3 1.5"`, pieces.flatMap(p => p.folds.map(c => `<polyline points="${pts(c)}"/>`)).join('\n')));
  if (o.dims) {
    const t = (x, y, s, size, extra = '') => `<text x="${f(x)}" y="${f(y)}" font-size="${f(size)}" text-anchor="middle" ${extra}>${esc(s)}</text>`;
    const body = pieces.flatMap(p => {
      const top = p.y - o.bleed - 5, left = p.x - o.bleed - 5;
      return [
        `<path d="M${f(p.x)} ${f(top)}H${f(p.x + p.w)}M${f(p.x)} ${f(top - 2)}v4M${f(p.x + p.w)} ${f(top - 2)}v4M${f(left)} ${f(p.y)}V${f(p.y + p.h)}M${f(left - 2)} ${f(p.y)}h4M${f(left - 2)} ${f(p.y + p.h)}h4" fill="none" stroke="${COLORS.dim}" stroke-width="0.2"/>`,
        t(p.x + p.w / 2, top - 1.5, `${p.name}: ${fmtLen(p.w, o.unit)} ${o.unit}`, 4),
        t(left - 1.5, p.y + p.h / 2, `${fmtLen(p.h, o.unit)} ${o.unit}`, 4, `transform="rotate(-90 ${f(left - 1.5)} ${f(p.y + p.h / 2)})"`),
        ...p.labels.filter(l => labelSize(l) > 1.4).map(l => t(l.at[0], l.at[1] - labelSize(l) * 0.15, l.name, labelSize(l)) + t(l.at[0], l.at[1] + labelSize(l) * 1.05, l.size, labelSize(l))),
      ];
    }).join('\n');
    out.push(layer('Dimensions', `fill="${COLORS.dim}" font-family="Arial, sans-serif"`, body));
  }
  return `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape" width="${f(W + 2 * pad)}mm" height="${f(H + 2 * pad)}mm" viewBox="${-pad} ${-pad} ${f(W + 2 * pad)} ${f(H + 2 * pad)}">\n${out.join('\n')}\n</svg>\n`;
}

// ---------------------------------------------------------------- DXF R12, millimetres, layers CUT and CREASE
export function toDXF(box, o) {
  const pieces = arrange(box, 0, o.unit), H = Math.max(...pieces.map(p => p.y + p.h));
  const out = [];
  const g = (...a) => { for (let i = 0; i < a.length; i += 2) out.push(a[i], a[i + 1]); };
  const n = v => v.toFixed(4);
  g(0, 'SECTION', 2, 'HEADER', 9, '$ACADVER', 1, 'AC1009', 9, '$INSUNITS', 70, 4, 9, '$MEASUREMENT', 70, 1, 0, 'ENDSEC');
  g(0, 'SECTION', 2, 'TABLES');
  g(0, 'TABLE', 2, 'LTYPE', 70, 2, 0, 'LTYPE', 2, 'CONTINUOUS', 70, 0, 3, 'Solid', 72, 65, 73, 0, 40, '0.0', 0, 'LTYPE', 2, 'DASHED', 70, 0, 3, 'Dashed', 72, 65, 73, 2, 40, '4.5', 49, '3.0', 49, '-1.5', 0, 'ENDTAB');
  g(0, 'TABLE', 2, 'LAYER', 70, 2, 0, 'LAYER', 2, 'CUT', 70, 0, 62, 1, 6, 'CONTINUOUS', 0, 'LAYER', 2, 'CREASE', 70, 0, 62, 5, 6, 'DASHED', 0, 'ENDTAB', 0, 'ENDSEC');
  g(0, 'SECTION', 2, 'ENTITIES');
  const line = (layer, a, b) => g(0, 'LINE', 8, layer, 10, n(a[0]), 20, n(H - a[1]), 30, '0.0', 11, n(b[0]), 21, n(H - b[1]), 31, '0.0');
  for (const p of pieces) {
    for (const path of p.cuts) {
      const closed = path.length > 2 && Math.hypot(path[0][0] - path[path.length - 1][0], path[0][1] - path[path.length - 1][1]) < 0.01;
      const v = closed ? path.slice(0, -1) : path;
      g(0, 'POLYLINE', 8, 'CUT', 66, 1, 70, closed ? 1 : 0, 10, '0.0', 20, '0.0', 30, '0.0');
      for (const q of v) g(0, 'VERTEX', 8, 'CUT', 10, n(q[0]), 20, n(H - q[1]), 30, '0.0');
      g(0, 'SEQEND', 8, 'CUT');
    }
    for (const [a, b] of p.folds) line('CREASE', a, b);
  }
  g(0, 'ENDSEC', 0, 'EOF');
  return out.join('\r\n') + '\r\n';
}

// ---------------------------------------------------------------- PDF
const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255);

async function newDoc(o) {
  const lib = await pdfLib();
  const { PDFDocument, PDFName, PDFHexString, StandardFonts } = lib;
  const doc = await PDFDocument.create(), ctx = doc.context;
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const names = ['Bleed', 'Safe zone', 'Cut', 'Crease', 'Dimensions'];
  const refs = names.map(n => ctx.register(ctx.obj({ Type: 'OCG', Name: PDFHexString.fromText(n) })));
  doc.catalog.set(PDFName.of('OCProperties'), ctx.obj({ OCGs: refs, D: { Order: refs, ON: refs } }));
  // named spot colours so a printer or cutter can pick the lines up
  const spot = (name, cmyk) => ctx.register(ctx.obj([PDFName.of('Separation'), PDFName.of(name), PDFName.of('DeviceCMYK'), ctx.obj({ FunctionType: 2, Domain: [0, 1], C0: [0, 0, 0, 0], C1: cmyk, N: 1 })]));
  const spaces = { CsCut: spot('CutContour', [0, 1, 0, 0]), CsCrease: spot('Crease', [1, 0.35, 0, 0]) };
  doc.setTitle(o.title);
  const addPage = (w, h) => {
    const page = doc.addPage([w * PT, h * PT]);
    const { Resources } = page.node.normalizedEntries();
    Resources.set(PDFName.of('Properties'), ctx.obj(Object.fromEntries(refs.map((r, i) => ['oc' + i, r]))));
    Resources.set(PDFName.of('ColorSpace'), ctx.obj(spaces));
    return page;
  };
  return { lib, doc, font, addPage };
}

// draws the arranged pieces with the flat point (fx, fy) placed at page millimetre (px, py from the top)
function drawDie(env, page, pageH, pieces, o, { dx, dy, clip }) {
  const L = env.lib, { PDFName, PDFOperator } = L;
  const op = (name, ...args) => PDFOperator.of(name, args);
  const ops = [], layer = (i, body) => ops.push(op('BDC', PDFName.of('OC'), PDFName.of('oc' + i)), L.pushGraphicsState(), ...body, L.popGraphicsState(), op('EMC'));
  const path = (pts, close) => [L.moveTo(pts[0][0], pts[0][1]), ...pts.slice(1).map(p => L.lineTo(p[0], p[1])), ...(close ? [L.closePath()] : [])];
  if (o.bleed > 0) {
    const c = L.rgb(...hex(COLORS.bleed));
    layer(0, [L.setFillingColor(c), L.setStrokingColor(c), L.setLineWidth(o.bleed * 2), op('j', L.PDFNumber.of(1)), ...pieces.flatMap(p => p.polys.flatMap(q => [...path(q, true), op('B')])),
      // only the band outside the cut line stays tinted
      L.setFillingColor(L.rgb(1, 1, 1)), ...pieces.flatMap(p => p.polys.flatMap(q => [...path(q, true), L.fill()]))]);
  }
  if (o.safe > 0) layer(1, [L.setStrokingColor(L.rgb(...hex(COLORS.safe))), L.setLineWidth(0.2), L.setDashPattern([1, 1.2], 0),
    ...pieces.flatMap(p => p.safeRects.map(r => safeInset(r, o.safe)).filter(Boolean).flatMap(r => [...path([[r[0], r[1]], [r[2], r[1]], [r[2], r[3]], [r[0], r[3]]], true), L.stroke()]))]);
  layer(2, [op('CS', PDFName.of('CsCut')), op('SCN', L.PDFNumber.of(1)), L.setLineWidth(0.25), ...pieces.flatMap(p => p.cuts.flatMap(c => [...path(c), L.stroke()]))]);
  layer(3, [op('CS', PDFName.of('CsCrease')), op('SCN', L.PDFNumber.of(1)), L.setLineWidth(0.25), L.setDashPattern([3, 1.5], 0), ...pieces.flatMap(p => p.folds.flatMap(c => [...path(c), L.stroke()]))]);
  // millimetres, y down
  const head = [L.pushGraphicsState()];
  if (clip) head.push(L.moveTo(clip[0] * PT, (pageH - clip[1]) * PT), L.lineTo((clip[0] + clip[2]) * PT, (pageH - clip[1]) * PT), L.lineTo((clip[0] + clip[2]) * PT, (pageH - clip[1] - clip[3]) * PT), L.lineTo(clip[0] * PT, (pageH - clip[1] - clip[3]) * PT), L.closePath(), L.clip(), L.endPath());
  page.pushOperators(...head, L.pushGraphicsState(), L.concatTransformationMatrix(PT, 0, 0, -PT, dx * PT, (pageH - dy) * PT), ...ops, L.popGraphicsState());

  if (o.dims) {
    const color = L.rgb(...hex(COLORS.dim)), X = x => (x + dx) * PT, Y = y => (pageH - y - dy) * PT;
    page.pushOperators(op('BDC', PDFName.of('OC'), PDFName.of('oc4')));
    const text = (s, x, y, mm, rotate) => {
      const size = mm * PT, w = env.font.widthOfTextAtSize(s, size);
      page.drawText(s, { x: X(x) - (rotate ? 0 : w / 2), y: Y(y) - (rotate ? w / 2 : 0), size, font: env.font, color, rotate: rotate ? L.degrees(90) : undefined });
    };
    const seg = (a, b) => page.drawLine({ start: { x: X(a[0]), y: Y(a[1]) }, end: { x: X(b[0]), y: Y(b[1]) }, thickness: 0.5, color });
    for (const p of pieces) {
      const top = p.y - o.bleed - 5, left = p.x - o.bleed - 5;
      seg([p.x, top], [p.x + p.w, top]); seg([p.x, top - 2], [p.x, top + 2]); seg([p.x + p.w, top - 2], [p.x + p.w, top + 2]);
      seg([left, p.y], [left, p.y + p.h]); seg([left - 2, p.y], [left + 2, p.y]); seg([left - 2, p.y + p.h], [left + 2, p.y + p.h]);
      text(`${p.name}: ${fmtLen(p.w, o.unit)} ${o.unit}`, p.x + p.w / 2, top - 1.5, 3.6);
      text(`${fmtLen(p.h, o.unit)} ${o.unit}`, left - 1.5, p.y + p.h / 2, 3.6, true);
      for (const l of p.labels) { const s = labelSize(l); if (s <= 1.4) continue; text(l.name, l.at[0], l.at[1] - s * 0.15, s); text(l.size, l.at[0], l.at[1] + s * 1.05, s); }
    }
    page.pushOperators(op('EMC'));
  }
  page.pushOperators(L.popGraphicsState());
}

function scaleBar(env, page, x, y) {
  const { rgb } = env.lib, black = rgb(0, 0, 0);
  const line = (a, b, c, d) => page.drawLine({ start: { x: a * PT, y: b * PT }, end: { x: c * PT, y: d * PT }, thickness: 0.6, color: black });
  line(x, y, x + 50, y); line(x, y - 1.5, x, y + 1.5); line(x + 50, y - 1.5, x + 50, y + 1.5);
  page.drawText('This bar is 50 mm. Print at 100% (actual size) and measure it.', { x: (x + 53) * PT, y: (y - 1) * PT, size: 7.5, font: env.font, color: black });
}

// one page per piece at exactly the size of the dieline
export async function fullSizePdf(box, o) {
  const env = await newDoc(o);
  for (const p of arrange(box, o.bleed, o.unit)) {
    const pad = 14, W = Math.max(p.w + 2 * o.bleed + 2 * pad, 170), H = p.h + 2 * o.bleed + 2 * pad + 8;
    const page = env.addPage(W, H);
    drawDie(env, page, H, [p], o, { dx: (W - p.w) / 2 - p.x, dy: pad + o.bleed - p.y });
    scaleBar(env, page, 8, 4);
  }
  return new Blob([await env.doc.save()], { type: 'application/pdf' });
}

// the same dieline on office paper: one sheet when it fits, overlapping tiles when it does not
export async function printPdf(box, o, sheet) {
  const env = await newDoc(o), m = PRINT_MARGIN, { rgb } = env.lib;
  for (const p of arrange(box, o.bleed, o.unit)) {
    const bw = p.w + 2 * o.bleed, bh = p.h + 2 * o.bleed;
    const g = tiling(bw, bh, sheet);
    const step = [g.cw - m.overlap, g.ch - m.overlap];
    // the piece is centred in the area the tiles cover
    const span = [g.cols === 1 ? g.cw : g.cols * step[0] + m.overlap, g.rows === 1 ? g.ch : g.rows * step[1] + m.overlap];
    const start = [p.x - o.bleed - (span[0] - bw) / 2, p.y - o.bleed - (span[1] - bh) / 2];
    for (let r = 0; r < g.rows; r++) for (let c = 0; c < g.cols; c++) {
      const page = env.addPage(g.pw, g.ph);
      const dx = m.side - (start[0] + c * step[0]), dy = m.top - (start[1] + r * step[1]);
      drawDie(env, page, g.ph, [p], o, { dx, dy, clip: [m.side, m.top, g.cw, g.ch] });
      if (g.cols * g.rows > 1) {
        const grey = rgb(0.55, 0.57, 0.64);
        page.drawRectangle({ x: m.side * PT, y: m.bottom * PT, width: g.cw * PT, height: g.ch * PT, borderColor: grey, borderWidth: 0.4, borderDashArray: [2, 3] });
        const mark = (x1, y1, x2, y2) => page.drawLine({ start: { x: x1 * PT, y: y1 * PT }, end: { x: x2 * PT, y: y2 * PT }, thickness: 0.5, color: rgb(0, 0, 0) });
        // trim / overlap guides for joining the sheets
        if (c > 0) { const x = m.side + m.overlap; mark(x, m.bottom - 4, x, m.bottom); mark(x, g.ph - m.top, x, g.ph - m.top + 4); }
        if (r > 0) { const y = g.ph - m.top - m.overlap; mark(m.side - 4, y, m.side, y); mark(g.pw - m.side, y, g.pw - m.side + 4, y); }
        page.drawText(`${p.name}: row ${r + 1} of ${g.rows}, column ${c + 1} of ${g.cols}. Neighbouring sheets overlap by ${m.overlap} mm.`, { x: m.side * PT, y: 10 * PT, size: 7, font: env.font, color: rgb(0, 0, 0) });
      }
      scaleBar(env, page, m.side, 7);
    }
  }
  return new Blob([await env.doc.save()], { type: 'application/pdf' });
}
