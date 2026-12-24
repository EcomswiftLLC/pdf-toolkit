// Size charts: templates, inch and centimeter conversion, HTML, Liquid snippet and section. Pure, tested in Node.
import { esc, liqText, liqStr, slugify, indent } from './xh-lib.js';

// ---- numbers inside a cell: 34, 34.5, 34,5, 34 1/2, 1/2, 34½, and ranges such as 34-36
const VF = { '\u00bd': .5, '\u00bc': .25, '\u00be': .75, '\u215b': .125, '\u215c': .375, '\u215d': .625, '\u215e': .875 }, NUM = /(\d+)[ \u00a0-]?([\u00bd\u00bc\u00be\u215b-\u215e])|([\u00bd\u00bc\u00be\u215b-\u215e])|(\d+)\s+(\d+)\/(\d+)|(\d+)\/(\d+)|\d+(?:[.,]\d+)?/g;
const toNum = m => (m[2] ? +m[1] + VF[m[2]] : m[3] ? VF[m[3]] : m[4] ? +m[4] + m[5] / m[6] : m[7] ? m[7] / m[8] : Number(m[0].replace(',', '.')));
export const numbers = s => [...String(s).matchAll(NUM)].map(toNum).filter(Number.isFinite);
const FR = [['', 0], ['1/8', .125], ['1/4', .25], ['3/8', .375], ['1/2', .5], ['5/8', .625], ['3/4', .75], ['7/8', .875]];
export function fmt(n, step, frac) { const v = Math.round(n / step + 1e-9) * step; if (frac) { const w = Math.floor(v + 1e-9), f = FR.find(x => Math.abs(x[1] - (v - w)) < .01); if (f) return f[0] ? (w ? `${w} ${f[0]}` : f[0]) : String(w); } return String(+v.toFixed(2)); }
export const unitOf = (s, base) => (/\d\s*(cm|centimet\w*)\b/i.test(s) ? 'cm' : /\d\s*(in|inch|inches)\b|\d\s*(["\u2033\u201d]|'')/i.test(s) ? 'in' : base);
const bare = s => String(s ?? '').replace(/(\d|[\u00bd\u00bc\u00be\u215b-\u215e])\s*(cm|centimet\w*|inches|inch|in|["\u2033\u201d]|'')(?![a-z])/gi, '$1').trim();
// the text of one cell in the wanted unit. Text that is not a number stays as it is
export function show(cell, ch, unit) {
  const from = unitOf(cell, ch.base), t = bare(cell).replace(/(?<=[\d\u00bd\u00bc\u00be\u215b-\u215e])\s*(?:[-\u2013\u2014]|\bto\b)\s*(?=[\d\u00bd\u00bc\u00be\u215b-\u215e])/gi, '\u2013'), k = from === unit ? 1 : from === 'in' ? 2.54 : 1 / 2.54;
  if (from === unit) return t; const st = unit === 'cm' ? ch.rcm : ch.rin, fr = unit === 'in' && ch.frac;
  const parts = t.replace(NUM, (...a) => { const m = a.slice(0, 9); return fmt(toNum(m) * k, st, fr); }); return parts.replace(/^([\d.]+(?: \d\/\d)?)\u2013\1$/, '$1');
}
// a chart check in plain words
export function review(ch) {
  const out = [], add = (level, msg) => out.push({ level, msg });
  if (!ch.rows.length || !ch.cols.length) add('error', 'The table is empty. Add a row and a column.');
  if (!ch.mine) add('warn', 'These numbers are starting points. Replace them with measurements of your own products, then tick the box above the table.');
  const heads = ch.cols.map(c => c.n.trim()); if (heads.some(x => !x)) add('error', 'A column has no heading. Shoppers and screen readers need one.'); const dup = heads.find((x, i) => x && heads.indexOf(x) !== i); if (dup) add('warn', `Two columns are called "${dup}".`);
  ch.cols.forEach((c, j) => { if (c.k !== 'l') return; let last = null, lastRow = ''; ch.rows.forEach((r, i) => { const v = r[j] || '', n = numbers(bare(v)); if (v.trim() && !n.length && !/^[-\u2013\u2014]$/.test(v.trim())) add('warn', `Row ${i + 1}, ${c.n}: "${v}" has no number, so it is shown the same in inches and centimeters.`); if (!v.trim()) add('info', `Row ${i + 1}, ${c.n} is empty.`); if (n.length > 1 && n[1] < n[0]) add('error', `Row ${i + 1}, ${c.n}: the range "${v}" goes down. Write the smaller number first.`); if (n.length) { const f = unitOf(v, ch.base) === 'cm' ? n[0] / 2.54 : n[0]; if (last !== null && f < last - .01) add('warn', `${c.n} gets smaller from "${lastRow}" to "${r[0]}". Check that this is right.`); last = f; lastRow = r[0]; } }); });
  const a = ch.rows.map(r => (r[0] || '').trim()), d = a.find((x, i) => x && a.indexOf(x) !== i); if (d) add('warn', `The size "${d}" is listed twice.`);
  return out.sort((x, y) => 'ewi'.indexOf(x.level[0]) - 'ewi'.indexOf(y.level[0])).slice(0, 8);
}

// ---- how to measure
export const HOW = {
  bust: ['Bust', 'Wrap the tape around the fullest part of the bust and keep it level across the back.'], chest: ['Chest', 'Wrap the tape under the arms and around the fullest part of the chest.'], waist: ['Waist', 'Measure around the narrowest part of the waist, usually just above the navel. Keep one finger under the tape.'],
  hip: ['Hips', 'Stand with your feet together and measure around the fullest part of the hips.'], inseam: ['Inseam', 'Measure from the top of the inner leg down to the ankle.'], height: ['Height', 'Stand straight against a wall without shoes and measure from the floor to the top of the head.'],
  foot: ['Foot length', 'Stand on a sheet of paper, mark the heel and the longest toe, and measure between the marks. Measure both feet and use the longer one.'], ring: ['Finger', 'Wrap a strip of paper around the base of the finger, mark where it meets, and measure the strip in millimeters. That is the inside circumference.'],
  hand: ['Hand', 'Measure around the palm just below the knuckles, without the thumb.'], head: ['Head', 'Wrap the tape around the head above the ears and across the middle of the forehead.'], under: ['Underbust', 'Measure firmly around the ribs, directly under the bust, and breathe out first.'], bustline: ['Bust', 'Measure loosely around the fullest part of the bust. Subtract the underbust to get the difference.'],
  neck: ['Neck', 'Measure around the base of the neck where the collar sits. Leave room for two fingers.'], girth: ['Chest', 'Measure around the widest part of the rib cage, behind the front legs.'], back: ['Back length', 'Measure from the base of the neck to the start of the tail while your pet is standing.'],
};
const L = (d, w = 2) => `<path d="${d}" fill="none" stroke="#5B6480" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const BODY = `<circle cx="100" cy="26" r="16" fill="#EEF0F6" stroke="#5B6480" stroke-width="2"/>${L('M92 41v10c-14 4-28 6-33 14-5 9-7 34-10 60l-3 34M108 41v10c14 4 28 6 33 14 5 9 7 34 10 60l3 34')}<path d="M66 72c4 16 6 26 4 40-4 14-8 24-7 40l5 108h22l8-84h4l8 84h22l5-108c1-16-3-26-7-40-2-14 0-24 4-40" fill="#F5F6FA" stroke="#5B6480" stroke-width="2" stroke-linejoin="round"/>`;
const FIG = {
  body: { v: '0 0 200 280', art: BODY, m: { bust: [64, 84, 136, 84], chest: [64, 84, 136, 84], waist: [69, 114, 131, 114], hip: [62, 146, 138, 146], under: [68, 98, 132, 98], bustline: [64, 84, 136, 84], inseam: [100, 178, 100, 256], height: [178, 10, 178, 262] } },
  foot: { v: '0 0 200 280', art: `<path d="M84 236c-22-2-28-26-24-54 4-30-8-52-6-82 2-28 18-46 40-48 30-2 44 22 44 52 0 34-16 50-16 78 0 30-8 56-38 54Z" fill="#F5F6FA" stroke="#5B6480" stroke-width="2"/><circle cx="72" cy="44" r="13" fill="#F5F6FA" stroke="#5B6480" stroke-width="2"/><circle cx="96" cy="37" r="9" fill="#F5F6FA" stroke="#5B6480" stroke-width="2"/><circle cx="114" cy="41" r="8" fill="#F5F6FA" stroke="#5B6480" stroke-width="2"/><circle cx="129" cy="51" r="7" fill="#F5F6FA" stroke="#5B6480" stroke-width="2"/><circle cx="140" cy="65" r="6" fill="#F5F6FA" stroke="#5B6480" stroke-width="2"/>${L('M50 28h122M60 238h112', 1.5)}`, m: { foot: [168, 30, 168, 236] } },
  hand: { v: '0 0 200 280', art: `<path d="M66 250v-60c-8-14-26-34-32-50-5-13 10-20 18-9l20 28V62c0-14 18-14 18 0v54-70c0-14 19-14 19 0v70-62c0-14 18-14 18 0v66-46c0-13 17-13 17 0v80c0 24-10 34-14 46v50" fill="#F5F6FA" stroke="#5B6480" stroke-width="2" stroke-linejoin="round"/>`, m: { hand: [71, 142, 145, 142], ring: [109, 92, 127, 92] } },
  head: { v: '0 0 200 240', art: `<path d="M62 118c0-46 16-78 48-78s50 30 48 76c-1 34-16 74-48 74s-47-38-48-72Z" fill="#F5F6FA" stroke="#5B6480" stroke-width="2"/>${L('M62 118c-10-4-14 8-10 18 3 8 8 12 14 10M158 118c10-4 14 8 10 18-3 8-8 12-14 10M92 188v26M128 188v26M88 124h12M120 124h12M100 162c6 4 14 4 20 0')}`, m: { head: [61, 86, 159, 86] } },
  pet: { v: '0 0 260 200', art: `<path d="M44 62c8-14 28-18 40-8 8 7 14 16 26 18 30 4 66-2 86 2 10 2 14 8 20 0l16-24c5-6 12-2 9 6-6 16-14 26-20 34-4 8-3 18-1 30l4 48h-14l-10-46c-20 6-50 8-70 4l-4 42h-14l-4-54c-8-6-14-16-18-28-10 4-24 6-36 4-10-2-14-12-6-16Z" fill="#F5F6FA" stroke="#5B6480" stroke-width="2" stroke-linejoin="round"/>${L('M62 50c-8 6-10 18-4 28')}<circle cx="50" cy="66" r="2" fill="#5B6480"/>`, m: { neck: [84, 90, 106, 62], girth: [128, 74, 128, 126], back: [104, 56, 206, 56] } },
};
export const FIGS = [['', 'No drawing'], ['body', 'Body'], ['foot', 'Foot'], ['hand', 'Hand'], ['head', 'Head'], ['pet', 'Pet']];
export function figure(ch, accent) {
  const f = FIG[ch.fig]; if (!f) return ''; const marks = ch.how.map((x, i) => [f.m[x.k], String.fromCharCode(65 + i)]).filter(x => x[0]); if (!marks.length) return '';
  const vb = f.v.split(' '), c = accent; return `<svg viewBox="${f.v}" width="${vb[2]}" height="${vb[3]}" role="img" aria-label="Drawing that shows where to measure: ${marks.map(x => x[1]).join(', ')}">${f.art}${marks.map(([[a, b, x, y], l]) => { const vert = Math.abs(a - x) < 4, lx = vert ? a : x + 14, ly = vert ? (b + y) / 2 : y; return `<path d="M${a} ${b}L${x} ${y}" fill="none" stroke="${c}" stroke-width="2.5" stroke-dasharray="${vert && ch.fig === 'body' ? '' : '5 4'}"/><circle cx="${Math.min(lx, vb[2] - 12)}" cy="${ly}" r="10" fill="${c}"/><text x="${Math.min(lx, vb[2] - 12)}" y="${ly + 4}" text-anchor="middle" font-family="Arial,sans-serif" font-size="12" font-weight="700" fill="${ink(c)}">${l}</text>`; }).join('')}</svg>`;
}
const lum = h => { const c = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(v => (v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4)); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; };
export const okHex = (h, d) => (/^#[\da-f]{6}$/i.test(h) ? h : d);
export const ink = h => (1.05 / (lum(okHex(h, '#000000')) + .05) >= 4.5 ? '#FFFFFF' : '#111111');

// ---- templates: starting points, to be replaced by the seller
const how = (...k) => k.map(x => ({ k: x, t: HOW[x][0], d: HOW[x][1] })), S = { head: '#1F2937', stripe: true, lines: 'rows', radius: 8, size: 15, align: 'center' };
const C = (name, base, cols, rows, o) => ({ name, base, rcm: base === 'in' ? .5 : .5, rin: .25, frac: false, note: '', fig: 'body', mine: false, units: 'both', style: { ...S }, cols: cols.map(c => (Array.isArray(c) ? { n: c[0], k: 'l' } : { n: c, k: 't' })), rows, ...o });
const EASE = 'Between two sizes? Take the larger one for a looser fit.', BRANDS = 'Shoe sizes are not the same across brands. Compare the foot length first.';
export const TPL = {
  women: ['Women\u2019s clothing', () => C('Women\u2019s size chart', 'in', ['Size', 'US', ['Bust'], ['Waist'], ['Hips']], [['XS', '0-2', '32-33', '24-25', '34.5-35.5'], ['S', '4-6', '34-35', '26-27', '36.5-37.5'], ['M', '8-10', '36-37', '28-29', '38.5-39.5'], ['L', '12-14', '38.5-40', '30.5-32', '41-42.5'], ['XL', '16-18', '41.5-43', '33.5-35', '44-45.5'], ['2XL', '20-22', '45-47', '37-39', '47.5-49.5']], { how: how('bust', 'waist', 'hip'), note: EASE })],
  men: ['Men\u2019s clothing', () => C('Men\u2019s size chart', 'in', ['Size', ['Chest'], ['Waist'], ['Hips']], [['S', '35-37', '29-31', '35-37'], ['M', '38-40', '32-34', '38-40'], ['L', '41-43', '35-37', '41-43'], ['XL', '44-46', '38-40', '44-46'], ['2XL', '47-49', '41-43', '47-49']], { how: how('chest', 'waist', 'hip'), note: EASE })],
  kids: ['Kids\u2019 clothing', () => C('Kids\u2019 size chart', 'in', ['Size', 'Age', ['Height'], ['Chest'], ['Waist']], [['2T', '2', '33-35', '21', '20'], ['3T', '3', '36-38', '22', '20.5'], ['4T', '4', '39-41', '23', '21'], ['5', '5', '42-44', '24', '21.5'], ['6', '6', '45-47', '25', '22'], ['7', '7', '48-49', '26', '22.5'], ['8', '8', '50-52', '27', '23.5'], ['10', '10', '53-55', '28.5', '24.5'], ['12', '12', '56-59', '30', '25.5']], { how: how('height', 'chest', 'waist'), note: 'Go by height and chest. Age is only a guide.' })],
  shoesw: ['Shoes, women', () => C('Women\u2019s shoe size chart', 'cm', ['US', 'UK', 'EU', ['Foot length']], [['5', '3', '35.5', '22'], ['6', '4', '37', '23'], ['7', '5', '38', '24'], ['8', '6', '39', '25'], ['9', '7', '40.5', '26'], ['10', '8', '42', '27'], ['11', '9', '43', '28']], { how: how('foot'), fig: 'foot', note: BRANDS, rin: .125 })],
  shoesm: ['Shoes, men', () => C('Men\u2019s shoe size chart', 'cm', ['US', 'UK', 'EU', ['Foot length']], [['7', '6.5', '40', '25'], ['8', '7.5', '41', '26'], ['9', '8.5', '42.5', '27'], ['10', '9.5', '44', '28'], ['11', '10.5', '45', '29'], ['12', '11.5', '46', '30'], ['13', '12.5', '47.5', '31']], { how: how('foot'), fig: 'foot', note: BRANDS, rin: .125 })],
  rings: ['Rings', () => C('Ring size chart', 'cm', ['US', 'UK', 'Inside diameter (mm)', 'Inside circumference (mm)'], [['5', 'J 1/2', '15.7', '49.3'], ['6', 'L 1/2', '16.5', '51.9'], ['7', 'N 1/2', '17.3', '54.4'], ['8', 'P 1/2', '18.1', '57.0'], ['9', 'R 1/2', '18.9', '59.5'], ['10', 'T 1/2', '19.8', '62.1'], ['11', 'V 1/2', '20.6', '64.6'], ['12', 'X 1/2', '21.4', '67.2']], { how: how('ring'), fig: 'hand', note: 'Measure in the evening, when fingers are warm. Wide bands feel tighter.', units: 'none' })],
  gloves: ['Gloves', () => C('Glove size chart', 'in', ['Size', ['Hand around the palm']], [['XS', '6.5-7'], ['S', '7.5-8'], ['M', '8.5-9'], ['L', '9.5-10'], ['XL', '10.5-11']], { how: how('hand'), fig: 'hand', note: 'Measure the hand you write with.' })],
  hats: ['Hats', () => C('Hat size chart', 'cm', ['Size', 'US hat size', ['Head']], [['S', '6 3/4-6 7/8', '54-55'], ['M', '7-7 1/8', '56-57'], ['L', '7 1/4-7 3/8', '58-59'], ['XL', '7 1/2-7 5/8', '60-61']], { how: how('head'), fig: 'head', rin: .125, frac: true, note: '' })],
  bras: ['Bra bands', () => C('Bra band size chart', 'cm', ['US and UK', 'EU', 'France', ['Underbust']], [['32', '70', '85', '68-72'], ['34', '75', '90', '73-77'], ['36', '80', '95', '78-82'], ['38', '85', '100', '83-87'], ['40', '90', '105', '88-92'], ['42', '95', '110', '93-97']], { how: how('under'), note: 'Bands fit differently from brand to brand. Try the size next to yours as well.' })],
  cups: ['Bra cups', () => C('Bra cup size chart', 'cm', ['Cup', ['Bust minus underbust']], [['AA', '10-12'], ['A', '12-14'], ['B', '14-16'], ['C', '16-18'], ['D', '18-20'], ['E', '20-22']], { how: how('under', 'bustline'), note: 'Cup letters above D differ between the US, the UK and Europe. Say which system you use.' })],
  pets: ['Dogs and cats', () => C('Pet size chart', 'in', ['Size', ['Neck'], ['Chest'], ['Back length']], [['XS', '8-10', '12-15', '8-10'], ['S', '10-13', '15-19', '10-13'], ['M', '13-16', '19-25', '13-17'], ['L', '16-20', '25-31', '17-22'], ['XL', '20-24', '31-37', '22-26']], { how: how('neck', 'girth', 'back'), fig: 'pet', note: 'Go by the chest first. Breeds of the same weight have different shapes.' })],
  blank: ['Empty chart', () => C('Size chart', 'in', ['Size', ['Chest'], ['Length']], [['S', '', ''], ['M', '', ''], ['L', '', '']], { how: how('chest'), mine: true })],
};
export const handleOf = ch => slugify(ch.name) || 'size-chart';
// tab, comma or semicolon text from a spreadsheet -> rows
export function readCells(text) { const t = String(text).replace(/\r\n?/g, '\n').replace(/\n+$/, ''); const sep = t.includes('\t') ? '\t' : null; const out = []; let row = [], c = '', q = false; if (!sep && !t.includes('\n')) return [[t.trim()]]; const D = sep || ','; for (let i = 0; i < t.length; i++) { const x = t[i]; if (q) { if (x === '"') { if (t[i + 1] === '"') { c += '"'; i++; } else q = false; } else c += x; } else if (x === '"' && !c) q = true; else if (x === D) { row.push(c.trim()); c = ''; } else if (x === '\n') { row.push(c.trim()); out.push(row); row = []; c = ''; } else c += x; } row.push(c.trim()); out.push(row); return out; }

// ---- HTML. E escapes text (HTML, or HTML that is also safe inside Liquid)
const hasLen = ch => ch.cols.some(c => c.k === 'l') && ch.units !== 'none';
export const unitsOf = ch => (!hasLen(ch) ? [] : ch.units === 'both' ? [ch.base, ch.base === 'in' ? 'cm' : 'in'] : [ch.units]);
function css(ch) { const s = ch.style, h = okHex(s.head, S.head), pad = Math.round(s.size * .65), line = s.lines === 'none' ? '0' : '1px solid #D9DCE3'; return { h, pad, line, th: `padding:${pad}px ${pad + 2}px;background:${h};color:${ink(h)};text-align:${s.align};font-weight:600;${s.lines === 'all' ? `border:${line};` : ''}`, td: `padding:${pad}px ${pad + 2}px;text-align:${s.align};${s.lines === 'all' ? `border:${line};` : s.lines === 'rows' ? `border-bottom:${line};` : ''}`, box: `width:100%;border-collapse:collapse;font-size:${s.size}px;line-height:1.4;` }; }
const head = (c, u, E) => E(c.n) + (c.k === 'l' && u ? ` (${u})` : '');
// plain table with inline styles, for a page or a product description
export function toHtml(ch) {
  const E = esc, k = css(ch), us = unitsOf(ch), out = [], one = u => `<div style="overflow-x:auto;margin:0 0 16px;">\n  <table style="${k.box}">\n    <caption style="text-align:left;padding:0 0 8px;font-weight:600;">${E(ch.name)}${us.length > 1 ? `, ${u === 'in' ? 'inches' : 'centimeters'}` : ''}</caption>\n    <thead>\n      <tr>${ch.cols.map(c => `<th scope="col" style="${k.th}">${head(c, u, E)}</th>`).join('')}</tr>\n    </thead>\n    <tbody>\n${ch.rows.map((r, i) => `      <tr${ch.style.stripe && i % 2 ? ' style="background:#F6F7F9;"' : ''}>${ch.cols.map((c, j) => (j ? `<td style="${k.td}">` : `<th scope="row" style="${k.td}font-weight:600;">`) + E(c.k === 'l' && u ? show(r[j] ?? '', ch, u) : r[j] ?? '') + (j ? '</td>' : '</th>')).join('')}</tr>`).join('\n')}\n    </tbody>\n  </table>\n</div>`;
  out.push(...(us.length ? us : [null]).map(one)); if (ch.note.trim()) out.push(`<p>${E(ch.note.trim())}</p>`);
  if (ch.how.length) out.push(`<h3>How to measure</h3>\n<ul>\n${ch.how.map(x => `  <li><strong>${E(x.t)}:</strong> ${E(x.d)}</li>`).join('\n')}\n</ul>`); return out.join('\n') + '\n';
}
const vars = ch => { const h = okHex(ch.style.head, S.head), s = ch.style; return `--sc-head: ${h}; --sc-ink: ${ink(h)}; --sc-size: ${s.size}px; --sc-radius: ${s.radius}px; --sc-align: ${s.align};`; };
// the inside of the popup, also used for the preview
export function panel(ch, E = liqText, first) {
  const us = unitsOf(ch), u0 = first || us[0], cell = t => { if (us.length < 2) return E(us[0] ? show(t, ch, us[0]) : t); return us.map(u => `<span data-unit="${u}"${u === u0 ? '' : ' hidden'}>${E(show(t, ch, u))}</span>`).join(''); };
  const hd = c => E(c.n) + (c.k !== 'l' || !us.length ? '' : us.length < 2 ? ` (${us[0]})` : us.map(u => `<span data-unit="${u}"${u === u0 ? '' : ' hidden'}> (${u})</span>`).join(''));
  const fig = figure(ch, okHex(ch.style.head, S.head));
  return `<div class="size-chart__body size-chart__body--${ch.style.lines}${ch.style.stripe ? ' size-chart__body--stripe' : ''}" style="${vars(ch)}">
  <h2 class="size-chart__title">${E(ch.name)}</h2>${us.length > 1 ? `
  <div class="size-chart__units" role="group" aria-label="Units">
${us.map(u => `    <button type="button" data-set-unit="${u}" aria-pressed="${u === u0}">${u === 'in' ? 'Inches' : 'Centimeters'}</button>`).join('\n')}
  </div>` : ''}
  <div class="size-chart__scroll" role="region" aria-label="${E(ch.name)}" tabindex="0">
    <table>
      <thead>
        <tr>${ch.cols.map(c => `<th scope="col">${hd(c)}</th>`).join('')}</tr>
      </thead>
      <tbody>
${ch.rows.map(r => `        <tr>${ch.cols.map((c, j) => (j ? '<td>' : '<th scope="row">') + (c.k === 'l' ? cell(r[j] ?? '') : E(r[j] ?? '')) + (j ? '</td>' : '</th>')).join('')}</tr>`).join('\n')}
      </tbody>
    </table>
  </div>${ch.note.trim() ? `
  <p>${E(ch.note.trim())}</p>` : ''}${ch.how.length ? `
  <h3>How to measure</h3>
  <div class="size-chart__how${fig ? ' size-chart__how--fig' : ''}">${fig ? '\n    ' + fig : ''}
    <ol>
${ch.how.map(x => `      <li><strong>${E(x.t)}.</strong> ${E(x.d)}</li>`).join('\n')}
    </ol>
  </div>` : ''}
</div>`;
}
export const CSS = `.size-chart__open {
  min-height: 44px;
  padding: 0;
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
  text-decoration: underline;
  text-underline-offset: 3px;
  cursor: pointer;
}

.size-chart__dialog {
  width: min(720px, calc(100vw - 24px));
  max-height: calc(100dvh - 24px);
  padding: 0;
  border: 0;
  border-radius: 12px;
  background: #fff;
  color: #1c1f26;
}

.size-chart__dialog::backdrop {
  background: rgb(0 0 0 / 55%);
}

.size-chart__close {
  position: sticky;
  top: 0;
  z-index: 1;
  display: block;
  width: 48px;
  height: 48px;
  margin: 0 0 -48px auto;
  border: 0;
  background: none;
  color: inherit;
  font-size: 28px;
  line-height: 1;
  cursor: pointer;
}

.size-chart__body {
  padding: 24px;
  font-size: var(--sc-size, 15px);
  line-height: 1.5;
}

.size-chart__body h2,
.size-chart__body h3 {
  margin: 0 0 12px;
  padding-right: 40px;
  line-height: 1.25;
}

.size-chart__body h3 {
  margin-top: 24px;
}

.size-chart__units {
  display: inline-flex;
  gap: 4px;
  margin-bottom: 14px;
}

.size-chart__units button {
  min-height: 44px;
  padding: 0 16px;
  border: 1px solid #767b87;
  border-radius: var(--sc-radius, 8px);
  background: #fff;
  color: #1c1f26;
  font: inherit;
  cursor: pointer;
}

.size-chart__units button[aria-pressed='true'] {
  border-color: var(--sc-head);
  background: var(--sc-head);
  color: var(--sc-ink);
}

.size-chart__scroll {
  overflow-x: auto;
  border-radius: var(--sc-radius, 8px);
}

.size-chart__body table {
  width: 100%;
  border-collapse: collapse;
}

.size-chart__body :is(th, td) {
  padding: 0.65em 0.8em;
  text-align: var(--sc-align, center);
  white-space: nowrap;
}

.size-chart__body tbody tr {
  background: #fff;
}

.size-chart__body tbody th {
  position: sticky;
  left: 0;
  background: inherit;
}

.size-chart__body thead th {
  white-space: normal;
}

.size-chart__body thead th {
  background: var(--sc-head);
  color: var(--sc-ink);
}

.size-chart__body--rows tbody :is(th, td) {
  border-bottom: 1px solid #d9dce3;
}

.size-chart__body--all :is(th, td) {
  border: 1px solid #d9dce3;
}

.size-chart__body--stripe tbody tr:nth-child(even) {
  background: #f6f7f9;
}

.size-chart__how--fig {
  display: grid;
  grid-template-columns: 150px minmax(0, 1fr);
  gap: 20px;
  align-items: start;
}

.size-chart__how svg {
  width: 100%;
  height: auto;
}

.size-chart__how ol {
  margin: 0;
  padding-left: 24px;
  list-style: upper-alpha;
}

.size-chart__how li + li {
  margin-top: 8px;
}

.size-chart :focus-visible {
  outline: 2px solid currentColor;
  outline-offset: 2px;
}

@media (max-width: 560px) {
  .size-chart__body {
    padding: 18px 14px;
  }

  .size-chart__how--fig {
    grid-template-columns: minmax(0, 1fr);
  }

  .size-chart__how svg {
    max-width: 150px;
  }
}`;
const JS = `if (!customElements.get('size-chart')) {
  customElements.define(
    'size-chart',
    class SizeChart extends HTMLElement {
      connectedCallback() {
        if (this.ready) return;
        this.ready = true;
        const dialog = this.querySelector('dialog');
        this.addEventListener('click', (event) => {
          if (event.target.closest('.size-chart__open')) dialog.showModal();
          else if (dialog && (event.target === dialog || event.target.closest('.size-chart__close'))) dialog.close();
          const button = event.target.closest('[data-set-unit]');
          if (!button) return;
          const unit = button.dataset.setUnit;
          this.querySelectorAll('[data-unit]').forEach((el) => (el.hidden = el.dataset.unit !== unit));
          this.querySelectorAll('[data-set-unit]').forEach((el) => el.setAttribute('aria-pressed', String(el === button)));
        });
      }
    }
  );
}`;
const uniq = list => { const seen = {}; return list.map(c => { let h = handleOf(c), k = 2; while (seen[h]) h = `${handleOf(c)}-${k++}`; seen[h] = 1; return [h, c]; }); };
export function snippet(list, label = 'Size chart') {
  const charts = uniq(list);
  return `{%- doc -%}
  Size chart with a popup and a unit switch.

  @param {string} chart - Which chart to show: ${charts.map(x => x[0]).join(', ')}
  @param {string} [label] - Text of the button that opens the chart
  @param {boolean} [inline] - Show the chart on the page without a popup

  @example
  {% render 'size-chart', chart: '${charts[0][0]}' %}
{%- enddoc -%}

{%- capture content -%}
  {%- case chart -%}
${charts.map(([h, c]) => `    {%- when '${h}' -%}\n${indent(panel(c), 6)}`).join('\n')}
  {%- endcase -%}
{%- endcapture -%}
{%- assign size_chart_label = label | default: ${liqStr(label)} -%}

{%- if content != blank -%}
  <size-chart class="size-chart">
    {%- if inline -%}
      {{ content }}
    {%- else -%}
      <button type="button" class="size-chart__open" aria-haspopup="dialog">{{ size_chart_label | escape }}</button>
      <dialog class="size-chart__dialog" aria-label="{{ size_chart_label | escape }}">
        <button type="button" class="size-chart__close" aria-label="Close">&times;</button>
        {{ content }}
      </dialog>
    {%- endif -%}
  </size-chart>
{%- endif -%}

{% stylesheet %}
${indent(CSS, 2)}
{% endstylesheet %}

{% javascript %}
${indent(JS, 2)}
{% endjavascript %}
`;
}
export function section(list, label = 'Size chart') {
  const charts = uniq(list), sc = { name: 'Size chart', tag: 'section', settings: [{ type: 'select', id: 'chart', label: 'Chart', options: charts.map(([h, c]) => ({ value: h, label: c.name.slice(0, 60) })), default: charts[0][0], info: 'On a product page, the product\u2019s own size chart metafield is used first.' }, { type: 'text', id: 'label', label: 'Button text', default: label || 'Size chart' }, { type: 'checkbox', id: 'inline', label: 'Show the chart without a popup', default: false }], presets: [{ name: 'Size chart' }] };
  return `{%- liquid
  assign chart = section.settings.chart
  if product
    assign chart = product.metafields.custom.size_chart.value | default: chart
  endif
-%}

<div class="page-width">
  {% render 'size-chart', chart: chart, label: section.settings.label, inline: section.settings.inline %}
</div>

{% schema %}
${JSON.stringify(sc, null, 2).replace(/\{%/g, '{\\u0025').replace(/%\}/g, '\\u0025}')}
{% endschema %}
`;
}
export const csvRows = ch => { const us = unitsOf(ch), hd = [], rows = ch.rows.map(() => []); ch.cols.forEach((c, j) => { if (c.k === 'l' && us.length) for (const u of us) { hd.push(`${c.n} (${u})`); ch.rows.forEach((r, i) => rows[i].push(show(r[j] ?? '', ch, u))); } else { hd.push(c.n); ch.rows.forEach((r, i) => rows[i].push(r[j] ?? '')); } }); return [hd, ...rows]; };
export const previewDoc = (ch, unit) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><style>*{box-sizing:border-box}body{margin:0;background:#fff;color:#1c1f26;font-family:system-ui,sans-serif}[hidden]{display:none!important}${CSS.replace(/\s+/g, ' ')}</style></head><body><div class="size-chart">${panel(ch, esc, unit)}</div></body></html>`;
