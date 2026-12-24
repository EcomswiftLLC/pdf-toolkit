// Page designs of the calendar maker. Each function draws one page with the pen from calendar-maker-draw.js.
// Text sizes grow with the page (u = 1 on US Letter) but never go under a readable print size.
import { pen, mix, readable, onColor, wrap, capOf, BLEED } from './calendar-maker-draw.js';
import { day, parts, weekday, daysIn, weeksOf, isoWeek, monthsFrom } from './calendar-maker-dates.js';

export const FONTS = [
  { id: 'bodoni', t: 'Bodoni and Urbanist', d: 'bodoni-moda-500', b: 'urbanist-500', m: 'urbanist-700' },
  { id: 'spartan', t: 'League Spartan and Figtree', d: 'league-spartan-600', b: 'figtree-400', m: 'figtree-600', tr: -0.02 },
  { id: 'fraunces', t: 'Fraunces and Outfit', d: 'fraunces-600', b: 'outfit-400', m: 'outfit-600' },
  { id: 'cormorant', t: 'Cormorant and Jost', d: 'cormorant-garamond-600', b: 'jost-400', m: 'jost-500', k: 1.14 },
  { id: 'gilda', t: 'Gilda and Red Hat', d: 'gilda-display-400', b: 'red-hat-display-500', m: 'red-hat-display-700' },
  { id: 'oswald', t: 'Oswald and Work Sans', d: 'oswald-500', b: 'work-sans-400', m: 'work-sans-600', k: 0.92 },
  { id: 'baskerville', t: 'Baskerville and Manrope', d: 'libre-baskerville-400', b: 'manrope-500', m: 'manrope-700', k: 0.88 },
  { id: 'fredoka', t: 'Fredoka, rounded', d: 'fredoka-500', b: 'fredoka-400', m: 'fredoka-500' },
  { id: 'caveat', t: 'Caveat, handwritten', d: 'caveat-700', b: 'figtree-400', m: 'figtree-600', k: 1.3 },
].map(f => ({ k: 1, tr: 0, ...f, d: f.d + '-normal.woff', b: f.b + '-normal.woff', m: f.m + '-normal.woff' }));
export const PALETTES = [
  { id: 'harbor', t: 'Harbor', paper: '#ffffff', ink: '#17304a', accent: '#1f6f8b', soft: '#e3eef1' },
  { id: 'cherry', t: 'Cherry', paper: '#ffffff', ink: '#22242b', accent: '#b8203a', soft: '#f7e6e8' },
  { id: 'spruce', t: 'Spruce', paper: '#ffffff', ink: '#183029', accent: '#2d6a4f', soft: '#e4efe8' },
  { id: 'plum', t: 'Plum', paper: '#ffffff', ink: '#2f2140', accent: '#6f3d8f', soft: '#efe8f5' },
  { id: 'marigold', t: 'Marigold', paper: '#ffffff', ink: '#2d2a22', accent: '#a85f00', soft: '#fcefd2' },
  { id: 'graphite', t: 'Graphite', paper: '#ffffff', ink: '#1d1f22', accent: '#585d66', soft: '#eceef0' },
  { id: 'rose', t: 'Rose', paper: '#fffafa', ink: '#43232f', accent: '#b0476a', soft: '#f8e3e9' },
  { id: 'night', t: 'Night', paper: '#172436', ink: '#eef2f6', accent: '#f2b84b', soft: '#24364d' },
];

// ---- words
export const LANGS = [['en', 'English'], ['es', 'Spanish'], ['fr', 'French'], ['de', 'German'], ['it', 'Italian'], ['pt', 'Portuguese'], ['nl', 'Dutch'], ['pl', 'Polish'], ['cs', 'Czech'], ['sv', 'Swedish'], ['da', 'Danish'], ['nb', 'Norwegian'], ['fi', 'Finnish'], ['tr', 'Turkish'], ['id', 'Indonesian']].map(([v, t]) => ({ v, t }));
const WORDS = { en: ['Notes', 'To do', 'This month', 'Week'], es: ['Notas', 'Tareas', 'Este mes', 'Semana'], fr: ['Notes', 'À faire', 'Ce mois-ci', 'Semaine'], de: ['Notizen', 'Zu erledigen', 'Dieser Monat', 'Woche'], it: ['Note', 'Da fare', 'Questo mese', 'Settimana'], pt: ['Notas', 'A fazer', 'Este mês', 'Semana'], nl: ['Notities', 'Te doen', 'Deze maand', 'Week'], pl: ['Notatki', 'Do zrobienia', 'W tym miesiącu', 'Tydzień'], cs: ['Poznámky', 'Úkoly', 'Tento měsíc', 'Týden'], sv: ['Anteckningar', 'Att göra', 'Den här månaden', 'Vecka'], da: ['Noter', 'Opgaver', 'Denne måned', 'Uge'], nb: ['Notater', 'Gjøremål', 'Denne måneden', 'Uke'], fi: ['Muistiinpanot', 'Tehtävät', 'Tässä kuussa', 'Viikko'], tr: ['Notlar', 'Yapılacaklar', 'Bu ay', 'Hafta'], id: ['Catatan', 'Tugas', 'Bulan ini', 'Minggu'] };
export function wordsFor(lang) {
  const up = t => { const c = [...t.replace(/\.$/, '')]; return (c[0] || '').toLocaleUpperCase(lang) + c.slice(1).join(''); }, at = (n, o) => new Intl.DateTimeFormat(lang, { timeZone: 'UTC', calendar: 'gregory', numberingSystem: 'latn', ...o }).format(new Date(n * 864e5)), sun = day(2023, 1, 1);
  const mo = o => Array.from({ length: 12 }, (_, i) => up(at(day(2023, i + 1, 15), { month: o }))), wd = o => Array.from({ length: 7 }, (_, i) => up(at(sun + i, { weekday: o }))), [notes, todo, thisMonth, week] = WORDS[lang] || WORDS.en;
  return { months: mo('long'), monthsShort: mo('short'), long: wd('long'), short: wd('short'), narrow: wd('narrow'), notes, todo, thisMonth, week, full: n => up(at(n, { month: 'long', day: 'numeric' })), brief: n => at(n, { month: 'short', day: 'numeric' }) };
}

// ---- shared pieces. C: { s, pal, F, w: words, items: Map(day -> [{ t, c, hol, more }]), moon: Map, months, name, logo }
const muted = C => readable(mix(C.pal.ink, C.pal.paper, 0.36), C.pal.paper), rule = C => mix(C.pal.ink, C.pal.paper, 0.72), hair = C => mix(C.pal.ink, C.pal.paper, 0.84), accentText = (C, bg = C.pal.paper) => readable(C.pal.accent, bg);
const tiny = (P, n) => Math.max(5.4, n * P.u);
const label = (C, mo) => ({ name: C.w.months[mo.m - 1], year: String(mo.y) });
export const period = months => (months[0].y === months[11].y ? String(months[0].y) : `${months[0].y}–${String(months[11].y).slice(2)}`);

function page(C) { // a page with its paper, the binding strip and the area left for the design
  const P = pen(C.W, C.H), b = C.s.bind, g = 36; P.u = Math.min(C.W, C.H) / 612; P.rect(-BLEED, -BLEED, C.W + 2 * BLEED, C.H + 2 * BLEED, C.pal.paper);
  P.B = { x: b === 'left' ? g : 0, y: b === 'top' ? g : 0, w: C.W - (b === 'left' ? g : 0), h: C.H - (b === 'top' ? g : 0) }; P.m = Math.max(24, 30 * P.u); P.land = C.W > C.H; return P;
}
// grows a frame into the bleed on the sides that reach the cut line
const out = (P, C, x, y, w, h) => { const e = 0.01, l = x <= e && C.s.bind !== 'left' ? BLEED : 0, t = y <= e && C.s.bind !== 'top' ? BLEED : 0, r = x + w >= C.W - e ? BLEED : 0, b = y + h >= C.H - e ? BLEED : 0; return [x - l, y - t, w + l + r, h + t + b]; };
const photo = (P, C, i, x, y, w, h) => P.photo(C.photoKey(i), C.photoFit(i), ...out(P, C, x, y, w, h));
const block = (P, C, x, y, w, h, fill) => P.rect(...out(P, C, x, y, w, h), fill);
const cap = (f, s) => capOf(f) * s;

function moonMark(P, C, x, y, r, k, bg) {
  const c = muted(C); P.dot(x, y, r, c); if (k === 0) return; P.dot(x, y, r * 0.72, bg);
  if (k === 2) return; const q = r * 0.72, s = k === 1 ? -1 : 1; P.path([['M', x, y - q], ['C', x + s * q * 1.33, y - q, x + s * q * 1.33, y + q, x, y + q], ['Z']], c); // first quarter: right half lit, left half dark
}
// lines of text for one day inside a box; returns how many entries were left out
function dayText(P, C, list, x, y, w, h, size, al, bg) {
  if (!list.length) return 0; const avail = w - (al === 'c' ? 0 : size * 0.8), word = Math.max(...list.flatMap(e => e.t.split(/\s+/).map(t => P.width(t, size, e.hol ? C.F.b : C.F.m)))); if (word > avail) size = Math.max(size * 0.8, 5.2, size * avail / word); const lh = size * 1.22, room = Math.max(0, Math.floor((h + size * 0.2) / lh)); if (!room || w < 14) return list.length;
  const bar = size * 0.42, tw = w - (al === 'c' ? 0 : bar + size * 0.38); let rows = list.map(e => ({ e, l: wrap(e.t, size, e.hol ? C.F.b : C.F.m, tw, 3) })), total = () => rows.reduce((a, r) => a + r.l.length, 0), left = 0;
  for (const n of [2, 1]) if (total() > room) rows = rows.map(r => ({ e: r.e, l: wrap(r.e.t, size, r.e.hol ? C.F.b : C.F.m, tw, n) }));
  if (total() > room) { left = rows.length - Math.max(room - (room > 1 ? 1 : 0), room > 1 ? 0 : 1); rows = rows.slice(0, rows.length - left); }
  let yy = y;
  for (const r of rows) {
    const col = r.e.hol ? accentText(C, bg) : readable(C.pal.ink, bg); if (al !== 'c') P.rect(x, yy - size * 0.08, bar, r.l.length * lh - size * 0.14, r.e.hol ? C.pal.accent : r.e.c);
    r.l.forEach((t, i) => { const bx = al === 'c' ? x + w / 2 : x + bar + size * 0.38; P.text(t, bx, yy + size * 0.8 + i * lh, size, r.e.hol ? C.F.b : C.F.m, al === 'c' && !r.e.hol ? readable(r.e.c, bg) : col, { al: al === 'c' ? 'c' : 'l' }); }); yy += r.l.length * lh;
  }
  if (left && room > 1) P.text('+' + left, al === 'c' ? x + w / 2 : x, yy + size * 0.8, size, C.F.m, muted(C), { al: al === 'c' ? 'c' : 'l' });
  return left;
}
// The month grid. lines: 'all' | 'rows' | 'none'; al: where the number sits; ev: 'text' | 'dots'; key: names are listed elsewhere on the page
function grid(P, C, mo, o) {
  const { x, y, w, h, num = 12, al = 'l', lines = 'rows', ev = 'text', bg = C.pal.paper, numFont = C.F.b, head = 'auto', band = false, key = false, headSize = tiny(P, 7.6) } = o, s = C.s;
  const rows = weeksOf(mo.y, mo.m, s.monday), wk = s.iso ? Math.max(13, headSize * 2) : 0, cw = (w - wk) / 7, hh = headSize * (band ? 2.3 : 2), ch = (h - hh) / rows.length, X = x + wk, n1 = Math.min(num, ch * 0.62, cw * 0.62), pad = al === 'l' ? Math.max(2.4, Math.min(5 * P.u, cw * 0.07)) : 0;
  const kind = head !== 'auto' ? head : ['long', 'short', 'narrow'].find(k => C.w[k].every(t => P.width(t, headSize, C.F.m) <= cw - 5)) || 'narrow', px = c => (al === 'c' ? X + c * cw + cw / 2 : X + c * cw + pad);
  if (band) P.rect(x, y, w, hh, C.pal.soft); const hc = band ? readable(C.pal.ink, C.pal.soft) : muted(C);
  for (let c = 0; c < 7; c++) P.text(C.w[kind][(c + (s.monday ? 1 : 0)) % 7], px(c), y + hh * (band ? 0.62 : 0.46), headSize, C.F.m, hc, { al: al === 'c' ? 'c' : 'l', max: cw - pad - 1 });
  const G = y + hh, line = lines === 'all' ? rule(C) : hair(C), tk = Math.max(0.4, 0.5 * P.u);
  if (lines !== 'none') for (let r = 0; r <= rows.length; r++) P.hline(x, G + r * ch, w, tk, line);
  if (lines === 'all') { for (let c = 0; c <= 7; c++) P.vline(X + c * cw, band ? y : G, band ? h : h - hh, tk, line); if (wk) P.vline(x, G, h - hh, tk, line); if (band) P.hline(x, y, w, tk, line); }
  rows.forEach((row, r) => {
    const cy = G + r * ch; if (wk) P.text(isoWeek(row[(4 - weekday(row[0]) + 7) % 7]).w, x + wk * 0.44, cy + (al === 'c' && ev === 'dots' ? ch * 0.5 + 2 : pad + cap(C.F.b, n1) * 0.9 + 1), Math.max(5, headSize * 0.8), C.F.b, muted(C), { al: 'c' });
    row.forEach((n, c) => {
      const q = parts(n), cur = q.m === mo.m && q.y === mo.y, cx = X + c * cw; if (!cur && !s.outside) return;
      const list = cur ? C.items.get(n) || [] : [], hol = list.some(e => e.hol), wkd = q.w === 0 || q.w === 6, cn = cap(numFont, n1), col = !cur ? readable(mix(C.pal.ink, bg, 0.62), bg, 2) : hol || wkd ? accentText(C, bg) : readable(C.pal.ink, bg);
      if (al === 'c') {
        const base = ev === 'dots' ? cy + ch * 0.5 + cn * 0.42 : cy + Math.max(3, ch * 0.09) + cn; P.text(q.d, cx + cw / 2, base, n1, hol && ev === 'dots' ? C.F.m : numFont, col, { al: 'c' });
        if (ev === 'dots') { const k = list.slice(0, 4), d = Math.max(1.1, n1 * 0.11); k.forEach((e, i) => P.dot(cx + cw / 2 + (i - (k.length - 1) / 2) * d * 3, base + d * 3.5, d, e.hol ? C.pal.accent : e.c)); if (!key) P.over += list.length; }
        else if (cur) { const top = base + n1 * 0.38; P.over += dayText(P, C, list, cx + 2, top, cw - 4, cy + ch - top - 1.5, tiny(P, Math.min(7.4, cw / P.u * 0.1)), 'c', bg); }
      } else {
        P.text(q.d, px(c), cy + pad + cn, n1, numFont, col); const top = cy + pad + cn + n1 * 0.4;
        if (cur) P.over += dayText(P, C, list, px(c), top, cw - pad * 2, cy + ch - top - 1.5, tiny(P, Math.min(9, Math.max(6, cw / P.u * (ch > 78 * P.u ? 0.09 : 0.077)))), 'l', bg);
      }
      const mk = cur && C.moon && C.moon.get(n); if (cur && C.moon && mk !== undefined) { const mr = Math.max(1.8, Math.min(3.4 * P.u, n1 * 0.26)); const nw = P.width(q.d, n1, numFont); moonMark(P, C, al === 'c' ? cx + cw / 2 + nw / 2 + mr * 1.9 : px(c) + nw + mr * 2.1, al === 'c' ? (ev === 'dots' ? cy + ch * 0.5 : cy + Math.max(3, ch * 0.09) + cn / 2) : cy + pad + cn / 2, mr, mk, bg); }
    });
  });
}
// one line per dated entry of a month -> [{ d, t, c, hol }]; runs of days are joined
function entries(C, months) {
  const outL = []; for (const mo of months) for (let d = 1, n = day(mo.y, mo.m, 1); d <= daysIn(mo.y, mo.m); d++, n++) for (const e of C.items.get(n) || []) { const p = outL.find(q => q.e === e.e && q.hol === e.hol && q.t === e.t && q.b === n - 1); if (p) p.b = n; else outL.push({ a: n, b: n, t: e.t, c: e.c, hol: e.hol, e: e.e }); }
  return outL;
}
const span = (C, q, brief) => { const f = n => (brief ? C.w.brief(n) : String(parts(n).d)); return q.b > q.a ? `${f(q.a)}–${parts(q.a).m === parts(q.b).m ? parts(q.b).d : f(q.b)}` : f(q.a); };
// list in columns; returns the height used
function listOf(P, C, list, x, y, w, h, { size = tiny(P, 7.4), cols = 1, brief = false, bg = C.pal.paper } = {}) {
  const lh = size * 1.62, per = Math.max(1, Math.floor(h / lh)), cw = (w - (cols - 1) * size * 1.6) / cols, fit = per * cols, show = list.length > fit ? list.slice(0, fit - 1) : list, dw = Math.max(0, ...show.map(q => P.width(span(C, q, brief), size, C.F.m))) + size * 0.8;
  show.forEach((q, i) => { const cx = x + Math.floor(i / per) * (cw + size * 1.6), yy = y + (i % per) * lh + size; P.text(span(C, q, brief), cx, yy, size, C.F.m, q.hol ? accentText(C, bg) : readable(q.c, bg)); P.text(q.t, cx + dw, yy, size, C.F.b, readable(C.pal.ink, bg), { max: cw - dw, min: 0.9 }); });
  if (show.length < list.length) { P.text('+' + (list.length - show.length), x + (cols - 1) * (cw + size * 1.6), y + (per - 1) * lh + size, size, C.F.m, muted(C)); P.over += list.length - show.length; }
  return Math.min(per, show.length) * lh;
}
// the same entries as flowing text on at most n lines, centred
function keyLines(P, C, list, x, y, w, n, size, bg = C.pal.paper) {
  const gap = size * 1.5, rows = [[]]; let used = 0, left = 0; const sp = size * 0.4;
  list.forEach(q => { const a = P.width(span(C, q), size, C.F.m), b = Math.min(P.width(q.t, size, C.F.b), w - a - sp), wd = a + sp + b; if (left || used + (used ? gap : 0) + wd > w + 0.1) { if (left || rows.length === n) { left++; return; } rows.push([]); used = 0; } used += (used ? gap : 0) + wd; rows[rows.length - 1].push({ q, a, b, wd }); });
  rows.forEach((r, i) => { const tot = r.reduce((v, k) => v + k.wd, 0) + gap * (r.length - 1); let cx = x + (w - tot) / 2; const yy = y + size + i * size * 1.6; for (const k of r) { P.text(span(C, k.q), cx, yy, size, C.F.m, k.q.hol ? accentText(C, bg) : readable(k.q.c, bg)); P.text(k.q.t, cx + k.a + sp, yy, size, C.F.b, readable(C.pal.ink, bg), { max: k.b + 0.1, min: 0.95 }); cx += k.wd + gap; } });
  P.over += left;
}
function mini(P, C, mo, x, y, w, h, { size, title = true, bg = C.pal.paper, mark = true } = {}) {
  const f = size || Math.min(h / 9.6, w / 13.5), rows = weeksOf(mo.y, mo.m, C.s.monday), wk = C.s.iso && f > 4.6 ? f * 1.7 : 0, cw = (w - wk) / 7, top = title ? f * 2.1 : 0, lh = (h - top) / 7.1; // six rows and the weekday letters
  if (title) P.text(C.w.months[mo.m - 1], x + wk + cw * 0.5 - f * 0.3, y + f * 1.05, f * 1.28 * Math.min(1.1, C.F.k), C.F.d, accentText(C, bg), { max: w - wk - cw * 0.4, track: C.F.tr });
  for (let c = 0; c < 7; c++) P.text(C.w.narrow[(c + (C.s.monday ? 1 : 0)) % 7], x + wk + (c + 0.5) * cw, y + top + f, f * 0.86, C.F.m, muted(C), { al: 'c' });
  rows.forEach((row, r) => {
    const yy = y + top + (r + 1) * lh + f; if (wk) P.text(isoWeek(row[(4 - weekday(row[0]) + 7) % 7]).w, x + wk * 0.4, yy, f * 0.72, C.F.b, muted(C), { al: 'c' });
    row.forEach((n, c) => { const q = parts(n); if (q.m !== mo.m) return; const cx = x + wk + (c + 0.5) * cw, l = mark ? C.items.get(n) || [] : [], own = l.find(e => !e.hol), hol = l.some(e => e.hol), r2 = Math.min(cw * 0.47, lh * 0.5, f * 0.86);
      if (own) P.round(cx - r2, yy - f * 0.36 - r2, 2 * r2, 2 * r2, r2, own.c); else if (hol) { P.round(cx - r2, yy - f * 0.36 - r2, 2 * r2, 2 * r2, r2 * 0.45, C.pal.soft); }
      P.text(q.d, cx, yy, f, own || hol ? C.F.m : C.F.b, own ? onColor(own.c) : hol ? readable(C.pal.accent, C.pal.soft) : q.w === 0 || q.w === 6 ? accentText(C, bg) : readable(C.pal.ink, bg), { al: 'c' }); });
  });
}
// business name and logo at the foot of a page; returns the height it takes
function foot(P, C, x, y, w, { al = 'l', bg = C.pal.paper, size = tiny(P, 7.6), color } = {}) {
  const t = (C.s.name || '').trim(), L = C.logo; if (!t && !L) return; const lh = size * 2.1, lw = L ? Math.min(lh * L.w / L.h, w * 0.4) : 0, tw = t ? Math.min(P.width(t, size, C.F.m), w - lw - size) : 0, tot = lw + (L && t ? size * 0.7 : 0) + tw, x0 = al === 'c' ? x + (w - tot) / 2 : al === 'r' ? x + w - tot : x;
  if (L) P.logo('logo', x0, y - lh * 0.72, lw, lw * L.h / L.w); if (t) P.text(t, x0 + (L ? lw + size * 0.7 : 0), y, size, C.F.m, color || muted(C), { max: tw + 0.1, min: 0.8 });
}
const footH = (P, C) => ((C.s.name || '').trim() || C.logo ? tiny(P, 7.6) * 2 : 0);
const title = (P, C, t, x, y, size, o = {}) => P.text(t, x, y, size * C.F.k, C.F.d, o.color || C.pal.ink, { track: C.F.tr, ...o });
const boxTick = (P, C, x, y, r) => { P.rect(x, y, r, r, rule(C)); P.rect(x + 0.6, y + 0.6, r - 1.2, r - 1.2, C.pal.paper); };
function noteLines(P, C, x, y, w, h, step, tick) { for (let yy = y + step; yy <= y + h + 0.5; yy += step) { P.hline(x, yy, w, 0.45, rule(C)); if (tick) boxTick(P, C, x, yy - step * 0.62, step * 0.42); } }

// ---- monthly designs
const classic = (C, mo, i) => {
  const P = page(C), { B, m, u } = P, L = label(C, mo), ph = B.h * (P.land ? 0.47 : 0.49), f = footH(P, C); photo(P, C, i, B.x, B.y, B.w, ph);
  const x = B.x + m, w = B.w - 2 * m, ts = 32 * u, ty = B.y + ph + 14 * u + cap(C.F.d, ts * C.F.k); title(P, C, L.name, x, ty, ts, { max: w * 0.7 }); P.text(L.year, x + w, ty, 17 * u, C.F.b, accentText(C), { al: 'r' });
  const gy = ty + 15 * u; grid(P, C, mo, { x, y: gy, w, h: C.H - m * 0.8 - f - gy, num: 12.5 * u }); foot(P, C, x, C.H - m * 0.72, w, { al: 'r' }); return P;
};
const side = (C, mo, i) => {
  const P = page(C), { B, m, u } = P, L = label(C, mo), pw = B.w * (P.land ? 0.4 : C.W < 450 ? 0.27 : 0.36), f = footH(P, C); photo(P, C, i, B.x, B.y, pw, B.h);
  const x = B.x + pw + m, w = B.w - pw - 2 * m, ts = (P.land ? 36 : 38) * u, ty = B.y + m + cap(C.F.d, ts * C.F.k); title(P, C, L.name, x, ty, ts, { max: w }); P.text(L.year, x, ty + 19 * u, 13 * u, C.F.b, accentText(C));
  const gy = ty + 38 * u; grid(P, C, mo, { x, y: gy, w, h: C.H - m - f - gy, num: 13 * u }); foot(P, C, x, C.H - m * 0.8, w, { al: 'r' }); return P;
};
const full = (C, mo, i) => {
  const P = page(C), { B, u } = P, L = label(C, mo), g = 22 * u; photo(P, C, i, B.x, B.y, B.w, B.h);
  const w = P.land ? B.w * 0.46 : B.w - 2 * g, h = P.land ? B.h - 2 * g : B.h * 0.44, x = P.land ? B.x + B.w - w - g : B.x + g, y = B.y + B.h - h - g, p = 18 * u, f = footH(P, C); P.rect(x, y, w, h, C.pal.paper);
  const ts = 27 * u, ty = y + p + cap(C.F.d, ts * C.F.k); title(P, C, L.name, x + p, ty, ts, { max: w * 0.66 }); P.text(L.year, x + w - p, ty, 13 * u, C.F.b, accentText(C), { al: 'r' });
  const gy = ty + 15 * u; grid(P, C, mo, { x: x + p, y: gy, w: w - 2 * p, h: y + h - p * 0.7 - f - gy, num: 12 * u, al: P.land ? 'c' : 'l', lines: 'rows' }); foot(P, C, x + p, y + h - p * 0.62, w - 2 * p, { al: 'c' }); return P;
};
const framed = (C, mo, i) => {
  const P = page(C), { B, u } = P, L = label(C, mo), m = 44 * u, x = B.x + m, w = B.w - 2 * m, f = footH(P, C), size = tiny(P, 7.4), list = entries(C, [mo]);
  if (P.land) { // print on the left with a wide mat, small calendar on the right
    const pw = w * 0.6, ph = B.h - 2 * m; photo(P, C, i, x, B.y + m, pw, ph); const gx = x + pw + 32 * u, gw = B.x + B.w - m - gx, ty = B.y + m + cap(C.F.d, 26 * u * C.F.k); title(P, C, L.name, gx, ty, 26 * u, { max: gw }); P.text(L.year, gx, ty + 16 * u, 11 * u, C.F.b, accentText(C));
    const gh = gw * 0.94; grid(P, C, mo, { x: gx, y: ty + 34 * u, w: gw, h: gh, num: 10.5 * u, al: 'c', lines: 'none', ev: 'dots', key: true, head: 'narrow' }); const ly = ty + 34 * u + gh + 14 * u; P.hline(gx, ly - 6 * u, gw, 0.5, rule(C)); listOf(P, C, list, gx, ly + 2 * u, gw, B.y + B.h - m - f - ly, { size }); foot(P, C, gx, B.y + B.h - m, gw);
  } else {
    const ph = Math.min(w * 1.02, B.h * 0.53); photo(P, C, i, x, B.y + m, w, ph); const ty = B.y + m + ph + 26 * u + cap(C.F.d, 28 * u * C.F.k) * 0.8; title(P, C, L.name, B.x + B.w / 2, ty, 28 * u, { al: 'c', max: w * 0.8 }); P.text(L.year, B.x + B.w / 2, ty + 16 * u, 10.5 * u, C.F.b, accentText(C), { al: 'c' });
    const gw = w * 0.74, gy = ty + 30 * u, kh = size * 1.6 * 2, gh = B.y + B.h - m * 0.7 - f - kh - gy - 6 * u; grid(P, C, mo, { x: B.x + (B.w - gw) / 2, y: gy, w: gw, h: gh, num: 11.5 * u, al: 'c', lines: 'none', ev: 'dots', key: true, head: 'short' }); keyLines(P, C, list, x, gy + gh + 6 * u, w, 2, size); foot(P, C, x, B.y + B.h - m * 0.55, w, { al: 'c' });
  }
  return P;
};
const type = (C, mo) => {
  const P = page(C), { B, m, u } = P, L = label(C, mo), bh = B.h * (P.land ? 0.3 : 0.27), f = footH(P, C), on = readable(onColor(C.pal.accent), C.pal.accent, 3); block(P, C, B.x, B.y, B.w, bh, C.pal.accent);
  const w = B.w - 2 * m, unit = P.width(L.name, 1, C.F.d, C.F.tr), ts = Math.min(w / unit, (bh - m * 1.2) / cap(C.F.d, 1) * 0.86); title(P, C, L.name, B.x + m - ts * 0.04, B.y + bh - m * 0.62, ts / C.F.k, { color: on });
  P.text(L.year, B.x + B.w - m, B.y + m * 0.7 + cap(C.F.b, 14 * u), 14 * u, C.F.m, on, { al: 'r' }); const gy = B.y + bh + 18 * u; grid(P, C, mo, { x: B.x + m, y: gy, w, h: C.H - m * 0.8 - f - gy, num: 25 * u, lines: 'none', numFont: C.F.d }); foot(P, C, B.x + m, C.H - m * 0.72, w); return P;
};
const quiet = (C, mo) => {
  const P = page(C), { B, u } = P, L = label(C, mo), m = 48 * u, f = footH(P, C), size = tiny(P, 7.6), list = entries(C, [mo]);
  if (P.land) { const lw = B.w * 0.23, ty = B.y + m + cap(C.F.d, 30 * u * C.F.k); title(P, C, L.name, B.x + m, ty, 30 * u, { max: lw }); P.text(L.year, B.x + m, ty + 18 * u, 11 * u, C.F.b, accentText(C)); listOf(P, C, list, B.x + m, ty + 44 * u, lw, B.y + B.h - m - f - ty - 44 * u, { size }); foot(P, C, B.x + m, B.y + B.h - m, lw);
    const gx = B.x + m + lw + 30 * u; grid(P, C, mo, { x: gx, y: B.y + m, w: B.x + B.w - m - gx, h: B.h - 2 * m, num: 10 * u, al: 'c', ev: 'dots', key: true, head: 'short' }); }
  else { const ty = B.y + m + cap(C.F.d, 44 * u * C.F.k), w = B.w - 2 * m; title(P, C, L.name, B.x + m, ty, 44 * u, { max: w }); P.text(L.year, B.x + m, ty + 22 * u, 13 * u, C.F.b, accentText(C)); const lh = Math.min(B.h * 0.17, size * 1.62 * Math.max(3, Math.ceil(list.length / 2))), gy = B.y + B.h * 0.24, gh = B.y + B.h - m - f - lh - 16 * u - gy;
    grid(P, C, mo, { x: B.x + m, y: gy, w, h: gh, num: 12 * u, al: 'c', ev: 'dots', key: true }); listOf(P, C, list, B.x + m, gy + gh + 16 * u, w, lh, { size, cols: 2 }); foot(P, C, B.x + m, B.y + B.h - m * 0.8, w); }
  return P;
};
const boxes = (C, mo) => {
  const P = page(C), { B, m, u } = P, L = label(C, mo), f = footH(P, C), x = B.x + m, w = B.w - 2 * m, mw = 62 * u, mh = 56 * u, step = d => { const k = mo.m - 1 + d; return { y: mo.y + Math.floor(k / 12), m: (k % 12 + 12) % 12 + 1 }; };
  const ty = B.y + m * 0.8 + mh * 0.72; const ts = 44 * u; title(P, C, L.name, x, ty, ts, { max: w - 2 * mw - 90 * u }); const nw = Math.min(P.width(L.name, ts * C.F.k, C.F.d, C.F.tr), w - 2 * mw - 90 * u); P.text(L.year, x + nw + 12 * u, ty, 18 * u, C.F.b, accentText(C));
  mini(P, C, step(-1), x + w - 2 * mw - 18 * u, B.y + m * 0.8, mw, mh, { mark: false }); mini(P, C, step(1), x + w - mw, B.y + m * 0.8, mw, mh, { mark: false });
  const gy = B.y + m * 0.8 + mh + 9 * u; grid(P, C, mo, { x, y: gy, w, h: C.H - m * 0.85 - f - gy, num: 12.5 * u, lines: 'all', band: true, numFont: C.F.m }); foot(P, C, x, C.H - m * 0.72, w, { al: 'r' }); return P;
};
const planner = (C, mo) => {
  const P = page(C), { B, m, u } = P, L = label(C, mo), f = footH(P, C), x = B.x + m, w = B.w - 2 * m, bottom = C.H - m - f, hs = 10.5 * u, step = Math.max(14, 17.5 * u), list = entries(C, [mo]), ts = 32 * u, ty = B.y + m + cap(C.F.d, ts * C.F.k); title(P, C, L.name, x, ty, ts, { max: w * 0.6 });
  const nw = Math.min(P.width(L.name, ts * C.F.k, C.F.d, C.F.tr), w * 0.6), hd = (t, hx, hy, hw) => { P.text(t, hx, hy + cap(C.F.m, hs), hs, C.F.m, accentText(C), { max: hw }); return hy + hs * 1.35; }; P.text(L.year, x + nw + 10 * u, ty, 15 * u, C.F.b, accentText(C)); const gy = ty + 16 * u;
  if (P.land) { const cw = w * 0.25, gx = x + w - cw, gw = w - cw - 22 * u; grid(P, C, mo, { x, y: gy, w: gw, h: bottom - gy, num: 12 * u, lines: 'all', band: true }); let yy = B.y + m; const H = bottom - yy, a = list.length ? Math.min(H * 0.34, list.length * tiny(P, 7.4) * 1.62 + hs * 2.6) : 0;
    if (a) { const t = hd(C.w.thisMonth, gx, yy, cw); listOf(P, C, list, gx, t, cw, a - (t - yy)); yy += a + 6 * u; } const rest = bottom - yy, t2 = hd(C.w.todo, gx, yy, cw); noteLines(P, C, gx, t2, cw, rest * 0.48 - (t2 - yy), step, true); yy += rest * 0.5 + 6 * u; const t3 = hd(C.w.notes, gx, yy, cw); noteLines(P, C, gx, t3, cw, bottom - t3, step); }
  else { const gh = B.h * 0.56, by = gy + gh + 20 * u, g = 22 * u, cw = (w - g) / 2; grid(P, C, mo, { x, y: gy, w, h: gh, num: 12 * u, lines: 'all', band: true }); const t1 = hd(C.w.todo, x, by, cw); noteLines(P, C, x, t1, cw, bottom - t1, step, true); let ny = by; if (list.length) { const t = hd(C.w.thisMonth, x + cw + g, by, cw), hh = Math.min((bottom - t) * 0.5, list.length * tiny(P, 7.4) * 1.62); listOf(P, C, list, x + cw + g, t, cw, hh); ny = t + hh + 12 * u; } const t2 = hd(C.w.notes, x + cw + g, ny, cw); noteLines(P, C, x + cw + g, t2, cw, bottom - t2, step); }
  foot(P, C, x, C.H - m * 0.8, w, { al: 'r' }); return P;
};
// one line for each day, with columns for people or a single wide column
function dayRows(P, C, mo, x, y, w, h, from, to, cols, head) {
  const n = to - from + 1, hh = head ? tiny(P, 9) * 2 : 0, rh = (h - hh) / n, ns = Math.min(rh * 0.66, 12 * P.u), es = Math.max(5.4, Math.min(rh * 0.52, 8.2 * P.u)), dw = Math.max(...C.w.short.map(t => P.width(t, es, C.F.b))), a = ns * 1.5 + dw + 12 * P.u, cw = (w - a) / cols.length;
  if (head) cols.forEach((t, i) => P.text(t, x + a + i * cw + 5 * P.u, y + hh * 0.62, tiny(P, 9), C.F.m, C.pal.ink, { max: cw - 8 * P.u }));
  for (let d = from; d <= to; d++) {
    const N = day(mo.y, mo.m, d), q = parts(N), yy = y + hh + (d - from) * rh, wkd = q.w === 0 || q.w === 6, bg = wkd ? C.pal.soft : C.pal.paper, list = C.items.get(N) || [], base = yy + rh / 2 + cap(C.F.m, ns) / 2, hol = list.some(e => e.hol); if (wkd) P.rect(x, yy, w, rh, C.pal.soft);
    P.text(d, x + ns * 1.35, base, ns, C.F.m, wkd || hol ? accentText(C, bg) : C.pal.ink, { al: 'r' }); P.text(C.w.short[q.w], x + ns * 1.35 + 5 * P.u, base, es, C.F.b, readable(muted(C), bg)); P.hline(x, yy + rh, w, 0.45, rule(C));
    if (list.length) { let tx = x + a + 5 * P.u; const end = (head ? x + a + cw - 3 : x + w) - (C.moon && C.moon.get(N) !== undefined && cols.length < 2 ? es * 1.6 : 0); list.forEach((e, i) => { const left = end - tx; if (left < 16) { P.over++; return; } const c = e.hol ? accentText(C, bg) : readable(e.c, bg); if (!head) { P.dot(tx + es * 0.25, base - es * 0.34, es * 0.25, e.hol ? C.pal.accent : e.c); } const tt = tx + (head ? 0 : es * 0.8); tx = tt + P.text(e.t, tt, base, es, e.hol ? C.F.b : C.F.m, c, { max: left - es, min: 0.85 }) + es * 1.2; }); }
    const mk = C.moon && C.moon.get(N); if (mk !== undefined && mk !== null && C.moon) moonMark(P, C, x + w - es, yy + rh / 2, es * 0.42, mk, bg);
  }
  if (cols.length > 1 || head) for (let i = 0; i < cols.length; i++) P.vline(x + a + i * cw, y + (head ? hh * 0.2 : 0), h - (head ? hh * 0.2 : 0), 0.45, rule(C));
}
const list = (C, mo, i) => {
  const P = page(C), { B, m, u } = P, L = label(C, mo), n = daysIn(mo.y, mo.m), f = footH(P, C);
  if (P.land) { const pw = B.w * 0.32; photo(P, C, i, B.x, B.y, pw, B.h); const x = B.x + pw + m, w = B.w - pw - 2 * m, ty = B.y + m * 0.9 + cap(C.F.d, 30 * u * C.F.k); title(P, C, L.name, x, ty, 30 * u, { max: w * 0.75 }); P.text(L.year, x + w, ty, 14 * u, C.F.b, accentText(C), { al: 'r' }); const g = 16 * u, cw = (w - g) / 2, y = ty + 14 * u, h = C.H - m * 0.9 - f - y; dayRows(P, C, mo, x, y, cw, h, 1, 16, [''], false); dayRows(P, C, mo, x + cw + g, y, cw, h * (n - 16) / 16, 17, n, [''], false); foot(P, C, x, C.H - m * 0.75, w, { al: 'r' }); }
  else { const pw = B.w * 0.4; photo(P, C, i, B.x, B.y, pw, B.h); const x = B.x + pw + m * 0.9, w = B.w - pw - m * 1.8, ty = B.y + m + cap(C.F.d, 34 * u * C.F.k); title(P, C, L.name, x, ty, 34 * u, { max: w * 0.76 }); P.text(L.year, x + w, ty, 13 * u, C.F.b, accentText(C), { al: 'r' }); const y = ty + 14 * u; dayRows(P, C, mo, x, y, w, C.H - m - f - y, 1, n, [''], false); foot(P, C, x, C.H - m * 0.8, w, { al: 'r' }); }
  return P;
};
const family = (C, mo) => {
  const P = page(C), { B, m, u } = P, L = label(C, mo), f = footH(P, C), x = B.x + m, w = B.w - 2 * m, ts = (P.land ? 26 : 32) * u, ty = B.y + m * 0.85 + cap(C.F.d, ts * C.F.k); title(P, C, L.name, x, ty, ts, { max: w * 0.7 }); P.text(L.year, x + w, ty, 15 * u, C.F.b, accentText(C), { al: 'r' });
  const names = (C.s.people || '').split(',').map(t => t.trim()).filter(Boolean).slice(0, 7), y = ty + 8 * u; dayRows(P, C, mo, x, y, w, C.H - m * 0.85 - f - y, 1, daysIn(mo.y, mo.m), names.length ? names : ['', '', '', ''], true); foot(P, C, x, C.H - m * 0.7, w, { al: 'r' }); return P;
};
export const MONTHLY = [
  { id: 'classic', t: 'Photo on top', photo: true, f: classic }, { id: 'side', t: 'Photo beside', photo: true, f: side }, { id: 'full', t: 'Full-page photo', photo: true, f: full }, { id: 'framed', t: 'Framed print', photo: true, f: framed }, { id: 'list', t: 'Photo and day list', photo: true, f: list },
  { id: 'type', t: 'Bold name', f: type }, { id: 'quiet', t: 'Quiet', f: quiet }, { id: 'boxes', t: 'Writing boxes', f: boxes }, { id: 'planner', t: 'Planner with notes', f: planner }, { id: 'family', t: 'Family columns', f: family },
];

// ---- cover
export function cover(C, photoLayout) {
  const P = page(C), { B, m, u } = P, yr = period(C.months), t = (C.s.title || '').trim();
  if (photoLayout) {
    const bh = B.h * (P.land ? 0.27 : 0.24); photo(P, C, 12, B.x, B.y, B.w, B.h - bh); const y0 = B.y + B.h - bh, w = B.w - 2 * m, unit = P.width(yr, 1, C.F.d, C.F.tr), ys = Math.min((bh - m * 1.5) / cap(C.F.d, 1) * (t ? 0.8 : 1), w * (t ? 0.5 : 0.9) / unit), mid = y0 + (bh - m * 0.2) / 2 + cap(C.F.d, ys) / 2;
    title(P, C, yr, B.x + m, mid, ys / C.F.k); if (t) { const x = B.x + m + unit * ys + 26 * u, mw = B.x + B.w - m - x, ts = Math.max(9, 23 * u), ls = wrap(t, ts, C.F.b, mw, 3); ls.forEach((l, i) => P.text(l, x, mid - (ls.length - 1 - i) * ts * 1.22, ts, C.F.b, accentText(C))); } foot(P, C, B.x + m, B.y + B.h - m * 0.62, w, { al: 'r' });
  } else {
    block(P, C, B.x, B.y, B.w, B.h, C.pal.accent); const on = readable(onColor(C.pal.accent), C.pal.accent, 3), one = C.months[0].y === C.months[11].y, a = one ? yr.slice(0, 2) : yr.slice(0, 5), b = one ? yr.slice(2) : yr.slice(5), w = B.w - 2 * m, f2 = C.F.d;
    if (P.land || !one) { const s = Math.min(w / P.width(yr, 1, f2, C.F.tr), B.h * 0.62 / cap(f2, 1)); title(P, C, yr, B.x + B.w / 2, B.y + B.h * 0.5 + cap(f2, s) / 2, s / C.F.k, { al: 'c', color: on }); }
    else { const s = Math.min(w / Math.max(P.width(a, 1, f2, C.F.tr), P.width(b, 1, f2, C.F.tr)), B.h * 0.37 / cap(f2, 1)), ch = cap(f2, s), g = 22 * u, y0 = B.y + (B.h - 2 * ch - g) / 2 + ch; title(P, C, a, B.x + B.w / 2, y0, s / C.F.k, { al: 'c', color: on }); title(P, C, b, B.x + B.w / 2, y0 + ch + g, s / C.F.k, { al: 'c', color: on }); }
    if (t) P.text(t, B.x + m, B.y + m + cap(C.F.m, 20 * u), 20 * u, C.F.m, on, { max: w }); foot(P, C, B.x + m, B.y + B.h - m, w, { bg: C.pal.accent, color: on, size: tiny(P, 12) });
  }
  return P;
}

// ---- year on one page
function yearHead(P, C, x, y, w, size) { const yr = period(C.months), t = (C.s.title || '').trim(), b = y + cap(C.F.d, size * C.F.k); title(P, C, yr, x, b, size); const yw = P.width(yr, size * C.F.k, C.F.d, C.F.tr); if (t) P.text(t, x + w, b, Math.min(size * 0.36, 17 * P.u), C.F.b, accentText(C), { al: 'r', max: w - yw - 20 * P.u }); return b; }
function yearGrid(P, C, x, y, w, h, key) {
  const cols = P.land ? 4 : 3, rows = 12 / cols, g = 24 * P.u, list = key ? entries(C, C.months) : [], size = tiny(P, 6.8), kc = P.land ? 4 : 3, kh = list.length ? Math.min(h * 0.26, Math.ceil(list.length / kc) * size * 1.62) : 0, H = h - (kh ? kh + 14 * P.u : 0), cw = (w - g * (cols - 1)) / cols, ch = (H - g * 0.6 * (rows - 1)) / rows;
  C.months.forEach((mo, i) => mini(P, C, mo, x + (i % cols) * (cw + g), y + Math.floor(i / cols) * (ch + g * 0.6), cw, ch)); if (kh) { P.hline(x, y + H + 7 * P.u, w, 0.5, rule(C)); listOf(P, C, list, x, y + H + 13 * P.u, w, kh + 1, { size, cols: kc, brief: true }); }
}
const yBlocks = C => { const P = page(C), { B, m, u } = P, x = B.x + m, w = B.w - 2 * m, b = yearHead(P, C, x, B.y + m, w, (P.land ? 40 : 58) * u); yearGrid(P, C, x, b + 20 * u, w, C.H - m - footH(P, C) - b - 20 * u, C.s.key); foot(P, C, x, C.H - m * 0.8, w, { al: 'r' }); return P; };
const yPhoto = C => { const P = page(C), { B, m, u } = P, f = footH(P, C); if (P.land) { const pw = B.w * 0.3; photo(P, C, 12, B.x, B.y, pw, B.h); const x = B.x + pw + m, w = B.w - pw - 2 * m, b = yearHead(P, C, x, B.y + m, w, 34 * u); yearGrid(P, C, x, b + 18 * u, w, C.H - m - f - b - 18 * u, C.s.key); foot(P, C, x, C.H - m * 0.8, w, { al: 'r' }); }
  else { const ph = B.h * 0.3; photo(P, C, 12, B.x, B.y, B.w, ph); const x = B.x + m, w = B.w - 2 * m, b = yearHead(P, C, x, B.y + ph + m * 0.7, w, 36 * u); yearGrid(P, C, x, b + 15 * u, w, C.H - m - f - b - 15 * u, C.s.key); foot(P, C, x, C.H - m * 0.8, w, { al: 'r' }); } return P; };
const yRuler = C => { // one strip per month, weekdays lined up under each other
  const P = page(C), { B, m, u } = P, f = footH(P, C), x = B.x + m, w = B.w - 2 * m, b = yearHead(P, C, x, B.y + m, w, (P.land ? 38 : 54) * u), y = b + 18 * u, h = C.H - m - f - y, hs = tiny(P, 7.4);
  if (P.land) { const a = 58 * u, cw = (w - a) / 37, rh = (h - hs * 2) / 12, ns = Math.min(cw * 0.52, 9.5 * u); for (let c = 0; c < 37; c++) { const wd = (c + (C.s.monday ? 1 : 0)) % 7; if (wd === 0 || wd === 6) P.rect(x + a + c * cw, y, cw, h, C.pal.soft); P.text(C.w.narrow[wd], x + a + (c + 0.5) * cw, y + hs * 1.2, hs * 0.9, C.F.m, readable(muted(C), C.pal.soft), { al: 'c' }); }
    C.months.forEach((mo, r) => { const yy = y + hs * 2 + r * rh, f0 = day(mo.y, mo.m, 1), lead = C.s.monday ? (weekday(f0) + 6) % 7 : weekday(f0); P.hline(x, yy, w, 0.5, rule(C)); P.text(C.w.months[mo.m - 1], x, yy + 5 * u + cap(C.F.m, 9.5 * u), 9.5 * u, C.F.m, C.pal.ink, { max: a - 6 * u });
      for (let d = 1; d <= daysIn(mo.y, mo.m); d++) { const N = f0 + d - 1, q = parts(N), cx = x + a + (lead + d - 1) * cw, bg = q.w === 0 || q.w === 6 ? C.pal.soft : C.pal.paper, l = C.items.get(N) || []; if (d === 1) P.vline(cx, yy, rh, 0.5, rule(C)); P.vline(cx + cw, yy, rh, 0.4, hair(C)); P.text(d, cx + cw / 2, yy + 5 * u + cap(C.F.b, ns), ns, l.length ? C.F.m : C.F.b, l.some(e => e.hol) || q.w === 0 || q.w === 6 ? accentText(C, bg) : C.pal.ink, { al: 'c' }); l.slice(0, 3).forEach((e, i) => P.rect(cx + cw * 0.16, yy + rh * 0.52 + i * rh * 0.13, cw * 0.68, rh * 0.09, e.hol ? C.pal.accent : e.c)); } }); P.hline(x, y + h, w, 0.5, rule(C)); }
  else { const g = 5 * u, cw = (w - 11 * g) / 12, rh = (h - hs * 2.2) / 31, ns = Math.min(rh * 0.5, 8.4 * u); C.months.forEach((mo, c) => { const cx = x + c * (cw + g); P.text(C.w.monthsShort[mo.m - 1], cx, y + hs * 1.2, hs * 1.15, C.F.m, accentText(C), { max: cw }); for (let d = 1; d <= daysIn(mo.y, mo.m); d++) { const N = day(mo.y, mo.m, d), q = parts(N), yy = y + hs * 2.2 + (d - 1) * rh, wkd = q.w === 0 || q.w === 6, bg = wkd ? C.pal.soft : C.pal.paper, l = C.items.get(N) || []; if (wkd) P.rect(cx, yy, cw, rh, C.pal.soft); P.hline(cx, yy + rh, cw, 0.4, rule(C)); const base = yy + rh / 2 + cap(C.F.b, ns) / 2; P.text(d, cx + ns * 1.25, base, ns, l.length ? C.F.m : C.F.b, l.some(e => e.hol) || wkd ? accentText(C, bg) : C.pal.ink, { al: 'r' }); P.text(C.w.narrow[q.w], cx + ns * 1.6, base, ns * 0.74, C.F.b, readable(muted(C), bg)); l.slice(0, 2).forEach((e, i) => P.rect(cx + cw - 3.4 * u - i * 4.4 * u, yy + rh * 0.18, 3 * u, rh * 0.64, e.hol ? C.pal.accent : e.c)); } }); }
  foot(P, C, x, C.H - m * 0.8, w, { al: 'r' }); return P;
};
export const YEARLY = [{ id: 'blocks', t: 'Twelve months', f: yBlocks }, { id: 'yphoto', t: 'Photo and months', photo: true, f: yPhoto }, { id: 'ruler', t: 'Months in strips', f: yRuler }];

// ---- weeks
export function weekStarts(months, monday) { const a = day(months[0].y, months[0].m, 1), z = months[11], b = day(z.y, z.m, daysIn(z.y, z.m)), f = a - (monday ? (weekday(a) + 6) % 7 : weekday(a)), out = []; for (let n = f; n <= b; n += 7) out.push(n); return out; }
const range = (C, a) => `${C.w.full(a)} – ${C.w.full(a + 6)}`;
function weekHead(P, C, a, x, w, y) { const { u } = P, y0 = parts(a).y, y1 = parts(a + 6).y, s = 25 * u, b = y + cap(C.F.d, s * C.F.k), wn = C.s.iso ? `${C.w.week} ${isoWeek(a + (4 - weekday(a) + 7) % 7).w}` : ''; P.text(y0 === y1 ? String(y0) : `${y0}–${y1}`, x + w, b, 13 * u, C.F.b, accentText(C), { al: 'r' }); title(P, C, range(C, a), x, b, s, { max: w * 0.8 }); if (wn) P.text(wn, x, b + 15 * u, 10 * u, C.F.b, accentText(C)); return b + (wn ? 28 : 16) * u; }
const wRows = (C, a) => {
  const P = page(C), { B, m, u } = P, f = footH(P, C), x = B.x + m, w = B.w - 2 * m, y = weekHead(P, C, a, x, w, B.y + m), bottom = C.H - m - f, sw = P.land ? w * 0.27 : w * 0.3, g = 22 * u, dw = w - sw - g, rh = (bottom - y) / 7, hs = 10.5 * u, first = day(C.months[0].y, C.months[0].m, 1), end = C.months[11], th = parts(Math.min(day(end.y, end.m, 1), Math.max(first, a + 3)));
  for (let i = 0; i < 7; i++) { const n = a + i, q = parts(n), yy = y + i * rh, wkd = q.w === 0 || q.w === 6, l = C.items.get(n) || []; P.hline(x, yy, dw, 0.8, rule(C)); const ds = Math.min(24 * u, rh * 0.42); P.text(q.d, x, yy + 6 * u + cap(C.F.d, ds), ds, C.F.d, wkd || l.some(e => e.hol) ? accentText(C) : C.pal.ink); P.text(C.w.long[q.w], x, yy + 6 * u + cap(C.F.d, ds) + 12 * u, tiny(P, 8), C.F.b, muted(C)); const lx = x + 66 * u, used = l.length ? Math.min(rh * 0.5, l.length * tiny(P, 8.4) * 1.22) : 0; if (l.length) P.over += dayText(P, C, l, lx, yy + 7 * u, dw - 66 * u, used, tiny(P, 8.4), 'l', C.pal.paper); const st = Math.max(13, 17 * u); for (let ly = yy + used + 5 * u + st; ly < yy + rh - 3; ly += st) P.hline(lx, ly, dw - 66 * u, 0.4, hair(C)); } P.hline(x, bottom, dw, 0.8, rule(C));
  const sx = x + dw + g, mh = sw * 0.86; mini(P, C, { y: th.y, m: th.m }, sx, y, sw, mh); let yy = y + mh + 12 * u; const rest = bottom - yy, hd = (t, h0) => { P.text(t, sx, h0 + cap(C.F.m, hs), hs, C.F.m, accentText(C)); return h0 + hs * 1.35; }, st = Math.max(14, 17.5 * u); const t1 = hd(C.w.todo, yy); noteLines(P, C, sx, t1, sw, rest * 0.5 - (t1 - yy) - 8 * u, st, true); yy += rest * 0.5 + 4 * u; const t2 = hd(C.w.notes, yy); noteLines(P, C, sx, t2, sw, bottom - t2, st); foot(P, C, x, C.H - m * 0.8, w, { al: 'r' }); return P;
};
const wBoxes = (C, a) => {
  const P = page(C), { B, m, u } = P, f = footH(P, C), x = B.x + m, w = B.w - 2 * m, y = weekHead(P, C, a, x, w, B.y + m), bottom = C.H - m - f, cols = P.land ? 4 : 2, rows = 8 / cols, g = 8 * u, cw = (w - g * (cols - 1)) / cols, ch = (bottom - y - g * (rows - 1)) / rows, hh = 20 * u;
  for (let i = 0; i < 8; i++) { const cx = x + (i % cols) * (cw + g), cy = y + Math.floor(i / cols) * (ch + g), n = a + i, q = parts(n), note = i === 7, l = note ? [] : C.items.get(n) || []; const t = 0.6; P.rect(cx, cy, cw, ch, rule(C)); P.rect(cx + t, cy + t, cw - 2 * t, ch - 2 * t, C.pal.paper); P.rect(cx + t, cy + t, cw - 2 * t, hh, note ? C.pal.accent : C.pal.soft); const bg = note ? C.pal.accent : C.pal.soft, b = cy + hh / 2 + cap(C.F.m, 10.5 * u) / 2; P.text(note ? C.w.notes : C.w.long[q.w], cx + 8 * u, b, 10.5 * u, C.F.m, note ? readable(onColor(bg), bg) : readable(C.pal.ink, bg), { max: cw * 0.66 }); if (!note) P.text(q.d, cx + cw - 8 * u, b, 13 * u, C.F.m, readable(C.pal.accent, bg), { al: 'r' }); const es = tiny(P, 8.4), used = l.length ? Math.min(ch * 0.5, l.length * es * 1.22) : 0; if (l.length) P.over += dayText(P, C, l, cx + 8 * u, cy + hh + 7 * u, cw - 16 * u, used, es, 'l', C.pal.paper); const st = Math.max(14, 19 * u); for (let ly = cy + hh + used + 8 * u + st * 0.8; ly < cy + ch - 6 * u; ly += st) P.hline(cx + 8 * u, ly, cw - 16 * u, 0.4, hair(C)); }
  foot(P, C, x, C.H - m * 0.8, w, { al: 'r' }); return P;
};
export const WEEKLY = [{ id: 'wrows', t: 'Days in rows', f: wRows }, { id: 'wboxes', t: 'Days in boxes', f: wBoxes }];
export { monthsFrom };
