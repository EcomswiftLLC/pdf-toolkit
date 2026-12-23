// Label sheet layouts. Everything is stored in points (1/72 inch).
//
// US Letter sources (sizes and pitches in inches):
//  - Microsoft Knowledge Base Q146892, "Avery LaserJet and InkJet Product Information": label height and width, labels across and
//    down, horizontal and vertical pitch for 5160, 5161, 5162, 5163, 5164, 5267 (same layout as 5167), 5266, 5371, 5395.
//  - Margins: top margins and centered side margins as in the gLabels template database (avery-us-templates.xml, github.com/jimevins/glabels-qt)
//    and the "Avery label sheets" table gist.github.com/armadsen/5084458. 5159 and 5168 are taken from those two, which agree.
//    gLabels lists 5160 with a 2.78 in pitch; the Microsoft table and the gist both give 2.75 in with 0.1875 in side margins, used here.
// A4 source (millimeters): Label Planet, a UK label manufacturer, "Label templates for rounded rectangle labels", the information
//    table of each size (LP24/63, LP21/63, LP18/63, LP14/99, LP16/99, LP12/63, LP10/99, LP8/99, LP6/99, LP4/99, LP2/199, LP40/45, LP65/38),
//    checked against gLabels avery-iso-templates.xml for the L7160 to L7169, L7651 and L4770 entries.
//    Sizes whose margins differ by more than about 1 mm between those two (LP16, LP12, LP4) carry no Avery number.
// Left out because two sources disagreed or only one unofficial source was found: round labels (5293, 5294, 5295), 5196, 5197, 5126, L7414.
const IN = 72, MM = 72 / 25.4;
const us = (id, use, cols, rows, w, h, px, py, left, top, code, r = 0.0625) => ({ id, paper: 'letter', use, cols, rows, w: w * IN, h: h * IN, px: px * IN, py: py * IN, left: left * IN, top: top * IN, code, r: r * IN });
const a4 = (id, use, cols, rows, w, h, px, py, left, top, code) => ({ id, paper: 'a4', use, cols, rows, w: w * MM, h: h * MM, px: px * MM, py: py * MM, left: left * MM, top: top * MM, code, r: 1.8 * MM });
export const PAPERS = { letter: { t: 'US Letter', w: 612, h: 792 }, a4: { t: 'A4', w: 210 * MM, h: 297 * MM } };
const T = 1 / 3;
export const SHEETS = [
  us('5160', 'Address labels', 3, 10, 2.625, 1, 2.75, 1, 0.1875, 0.5, 'Avery 5160, 5260, 8160'),
  us('5161', 'Wide address labels', 2, 10, 4, 1, 4.1875, 1, 0.15625, 0.5, 'Avery 5161, 5261, 8161'),
  us('5162', 'Large address labels', 2, 7, 4, 4 * T, 4.1875, 4 * T, 0.15625, 5 / 6, 'Avery 5162, 5262, 8162'),
  us('5159', 'Large address labels', 2, 7, 4, 1.5, 4.1875, 1.5, 0.15625, 0.25, 'Avery 5159'),
  us('5167', 'Return address labels', 4, 20, 1.75, 0.5, 2.0625, 0.5, 0.28125, 0.5, 'Avery 5167, 5267, 8167'),
  us('5163', 'Shipping and product labels', 2, 5, 4, 2, 4.1875, 2, 0.15625, 0.5, 'Avery 5163, 5263, 8163', 0.125),
  us('5164', 'Shipping and product labels', 2, 3, 4, 10 * T, 4.1875, 10 * T, 0.15625, 0.5, 'Avery 5164, 5264, 8164', 0.125),
  us('5168', 'Large shipping labels', 2, 2, 3.5, 5, 4, 5, 0.5, 0.5, 'Avery 5168'),
  us('5366', 'File and price labels', 2, 15, 3.4375, 2 * T, 4, 2 * T, 0.53125, 0.5, 'Avery 5266, 5366, 8166'),
  us('5395', 'Name badges', 2, 4, 3.375, 7 * T, 3.75, 2.5, 0.6875, 7 / 12, 'Avery 5395, 5895', 0.1875),
  us('5371', 'Cards and tags', 2, 5, 3.5, 2, 3.5, 2, 0.75, 0.5, 'Avery 5371, 8371', 0),
  a4('lp21', 'Address labels', 3, 7, 63.5, 38.1, 66, 38.1, 7.25, 15.15, 'Avery L7160'),
  a4('lp24', 'Address labels', 3, 8, 63.5, 33.9, 66, 33.9, 7.25, 12.9, 'Avery L7159'),
  a4('lp18', 'Address labels', 3, 6, 63.5, 46.6, 66, 46.6, 7.25, 8.7, 'Avery L7161'),
  a4('lp14', 'Wide address labels', 2, 7, 99.1, 38.1, 101.6, 38.1, 4.65, 15.15, 'Avery L7163'),
  a4('lp16', 'Wide address labels', 2, 8, 99.1, 33.9, 101.6, 33.9, 4.65, 12.9, ''),
  a4('lp65', 'Return address and price labels', 5, 13, 38.1, 21.2, 40.6, 21.2, 4.75, 10.7, 'Avery L7651'),
  a4('lp40', 'Small product labels', 4, 10, 45.7, 25.4, 48.3, 25.4, 9.7, 21.5, 'Avery L7654'),
  a4('lp12', 'Product labels', 3, 4, 63.5, 72, 66, 72, 7.25, 4.5, ''),
  a4('lp10', 'Shipping and product labels', 2, 5, 99.1, 57, 101.6, 57, 4.65, 6, 'Avery L7173'),
  a4('lp8', 'Shipping and product labels', 2, 4, 99.1, 67.7, 101.6, 67.7, 4.65, 13.1, 'Avery L7165'),
  a4('lp6', 'Shipping labels', 2, 3, 99.1, 93.1, 101.6, 93.1, 4.65, 8.85, ''),
  a4('lp4', 'Large shipping labels', 2, 2, 99.1, 139, 101.6, 139, 4.65, 9.5, ''),
  a4('lp2', 'Half sheet labels', 1, 2, 199.6, 143.5, 199.6, 143.5, 5.2, 5, ''),
];
// one label per page, for roll printers: the page is the label
export const ROLLS = [['2.25x1.25', 2.25, 1.25, 'in'], ['4x6', 4, 6, 'in'], ['2x1', 2, 1, 'in'], ['3x2', 3, 2, 'in'], ['57x32', 57, 32, 'mm'], ['100x50', 100, 50, 'mm'], ['100x150', 100, 150, 'mm'], ['62x29', 62, 29, 'mm']].map(([id, w, h, u]) => ({ id: 'r' + id, w: w * (u === 'in' ? IN : MM), h: h * (u === 'in' ? IN : MM), t: `${w} × ${h} ${u}` }));

const frac = v => { const n = Math.floor(v + 1e-4), f = v - n, m = [[1 / 8, '⅛'], [1 / 4, '¼'], [1 / 3, '⅓'], [3 / 8, '⅜'], [1 / 2, '½'], [5 / 8, '⅝'], [2 / 3, '⅔'], [3 / 4, '¾'], [7 / 8, '⅞']].find(x => Math.abs(x[0] - f) < 0.002); return f < 0.002 ? String(n) : m ? (n || '') + m[1] : v.toFixed(3).replace(/0+$/, ''); };
export const sizeText = (w, h, unit) => (unit === 'mm' ? `${+(w / MM).toFixed(1)} × ${+(h / MM).toFixed(1)} mm` : `${frac(w / IN)} × ${frac(h / IN)} in`);
export const sheetText = s => `${s.cols * s.rows} per sheet, ${sizeText(s.w, s.h, s.paper === 'a4' ? 'mm' : 'in')}, ${s.use.toLowerCase()}`;
export const toPt = (v, unit) => v * (unit === 'mm' ? MM : IN);
export const mm = v => v * MM;

// s: tool state -> { ok, error, pw, ph, cols, rows, w, h, px, py, left, top, r, per, roll }
export function layoutOf(s) {
  if (s.paper === 'roll') {
    const p = ROLLS.find(x => x.id === s.roll), u = s.rollUnit, w = p ? p.w : toPt(Number(s.rollW), u), h = p ? p.h : toPt(Number(s.rollH), u);
    if (!(w >= 28 && h >= 20 && w <= 900 && h <= 1300)) return { ok: false, error: 'Enter a label width and height between 10 mm (0.4 in) and 300 mm (12 in).' };
    return { ok: true, roll: true, unit: p ? (p.t.endsWith('mm') ? 'mm' : 'in') : u, pw: w, ph: h, cols: 1, rows: 1, w, h, px: w, py: h, left: 0, top: 0, r: 0, per: 1 };
  }
  if (s.paper === 'custom') {
    const c = s.custom, u = c.unit, n = k => toPt(Number(c[k]), u), P = PAPERS[c.page] || { w: n('pw'), h: n('ph') }, L = { roll: false, unit: u, pw: P.w, ph: P.h, cols: Math.round(Number(c.cols)), rows: Math.round(Number(c.rows)), w: n('w'), h: n('h'), left: n('left'), top: n('top'), r: 0 };
    L.px = L.w + n('gx'); L.py = L.h + n('gy');
    const bad = m => ({ ok: false, error: m });
    if (![L.pw, L.ph, L.w, L.h, L.left, L.top, L.px, L.py].every(Number.isFinite)) return bad('Fill in every custom sheet size with a number.');
    if (!(L.cols >= 1 && L.rows >= 1 && L.cols <= 30 && L.rows <= 60)) return bad('Use 1 to 30 labels across and 1 to 60 down.');
    if (L.w < 14 || L.h < 14) return bad('Labels must be at least 5 mm (0.2 in) wide and tall.');
    if (L.left < 0 || L.top < 0 || L.px < L.w - 0.01 || L.py < L.h - 0.01) return bad('Margins and gaps cannot be negative.');
    if (L.pw > 1300 || L.ph > 1300) return bad('The page can be at most 450 mm (18 in) wide or tall.');
    const over = (L.left + (L.cols - 1) * L.px + L.w) - L.pw, down = (L.top + (L.rows - 1) * L.py + L.h) - L.ph, f = v => (u === 'mm' ? `${(v / MM).toFixed(1)} mm` : `${(v / IN).toFixed(2)} in`);
    if (over > 0.6) return bad(`The labels run ${f(over)} past the right edge of the page. Check the width, left margin, gap or number across.`);
    if (down > 0.6) return bad(`The labels run ${f(down)} past the bottom of the page. Check the height, top margin, gap or number down.`);
    return { ok: true, ...L, per: L.cols * L.rows };
  }
  const list = SHEETS.filter(x => x.paper === s.paper), q = list.find(x => x.id === s.sheet) || list[0], P = PAPERS[q.paper];
  return { ok: true, roll: false, ...q, unit: q.paper === 'a4' ? 'mm' : 'in', pw: P.w, ph: P.h, per: q.cols * q.rows };
}
export const cellOf = (L, i) => ({ x: L.left + (i % L.cols) * L.px, y: L.top + Math.floor(i / L.cols) * L.py });
