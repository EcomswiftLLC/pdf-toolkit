// Calendar arithmetic for the calendar maker: months, ISO weeks, public holidays, moon phases, own dates, list import and .ics.
// A day is a whole number: days since 1 January 1970 (UTC), so nothing here depends on clocks or summer time.
export const day = (y, m, d) => { const t = new Date(0); t.setUTCFullYear(y, m - 1, d); return Math.round(t.getTime() / 864e5); };
export const leap = y => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
export const parts = n => { const t = new Date(n * 864e5); return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate(), w: t.getUTCDay() }; }; // w: 0 Sunday
export const weekday = n => ((n % 7) + 11) % 7; // 1 January 1970 was a Thursday
export const daysIn = (y, m) => [31, leap(y) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1];
const p2 = v => String(v).padStart(2, '0');
export const iso = n => { const q = parts(n); return `${String(q.y).padStart(4, '0')}-${p2(q.m)}-${p2(q.d)}`; };
export const fromIso = s => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ''); if (!m || +m[2] < 1 || +m[2] > 12 || +m[3] < 1 || +m[3] > daysIn(+m[1], +m[2])) return null; return day(+m[1], +m[2], +m[3]); };
export const isoWeek = n => { const th = n - ((weekday(n) + 6) % 7) + 3, y = parts(th).y; return { y, w: Math.floor((th - day(y, 1, 1)) / 7) + 1 }; };

// twelve months from a start month -> [{ y, m }]
export const monthsFrom = (y, m) => Array.from({ length: 12 }, (_, i) => ({ y: y + Math.floor((m - 1 + i) / 12), m: (m - 1 + i) % 12 + 1 }));
// rows of seven days covering a month
export function weeksOf(y, m, monday) {
  const first = day(y, m, 1), lead = monday ? (weekday(first) + 6) % 7 : weekday(first), n = Math.ceil((lead + daysIn(y, m)) / 7);
  return Array.from({ length: n }, (_, r) => Array.from({ length: 7 }, (_, c) => first - lead + r * 7 + c));
}

// ---- public holidays, worked out from the rules in force now
export function easter(y) { // Gregorian calendar, western churches
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = b >> 2, e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30, i = c >> 2, k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), q = h + l - 7 * m + 114;
  return day(y, Math.floor(q / 31), q % 31 + 1);
}
const nth = (y, m, w, n) => { const f = day(y, m, 1); return f + (w - weekday(f) + 7) % 7 + 7 * (n - 1); };
const last = (y, m, w) => { const l = day(y, m, daysIn(y, m)); return l - (weekday(l) - w + 7) % 7; };
const SAT = 6, SUN = 0, MON = 1;
const RULES = {
  us(y) {
    const out = [[nth(y, 1, MON, 3), 'Martin Luther King Jr. Day'], [nth(y, 2, MON, 3), "Presidents' Day"], [last(y, 5, MON), 'Memorial Day'], [nth(y, 9, MON, 1), 'Labor Day'], [nth(y, 10, MON, 2), "Columbus Day / Indigenous Peoples' Day"], [nth(y, 11, 4, 4), 'Thanksgiving Day']];
    // Federal rule: Saturday moves to the Friday before, Sunday to the Monday after.
    const fix = (n, t, main = true) => { if (main) out.push([n, t]); const w = weekday(n); if (w === SAT) out.push([n - 1, t + ' (observed)']); else if (w === SUN) out.push([n + 1, t + ' (observed)']); };
    fix(day(y, 1, 1), "New Year's Day"); fix(day(y, 6, 19), 'Juneteenth'); fix(day(y, 7, 4), 'Independence Day'); fix(day(y, 11, 11), 'Veterans Day'); fix(day(y, 12, 25), 'Christmas Day');
    if (weekday(day(y + 1, 1, 1)) === SAT) out.push([day(y, 12, 31), "New Year's Day (observed)"]);
    return out.filter(([n]) => parts(n).y === y);
  },
  uk(y) {
    const e = easter(y), ny = day(y, 1, 1), x = day(y, 12, 25), w = weekday(x), sub = ' (substitute day)';
    const out = [[ny, "New Year's Day"], [e - 2, 'Good Friday'], [e + 1, 'Easter Monday'], [nth(y, 5, MON, 1), 'Early May bank holiday'], [last(y, 5, MON), 'Spring bank holiday'], [last(y, 8, MON), 'Summer bank holiday'], [x, 'Christmas Day'], [x + 1, 'Boxing Day']];
    if (weekday(ny) === SAT) out.push([ny + 2, "New Year's Day" + sub]); if (weekday(ny) === SUN) out.push([ny + 1, "New Year's Day" + sub]);
    if (w === 5) out.push([x + 3, 'Boxing Day' + sub]);
    if (w === SAT) out.push([x + 2, 'Christmas Day' + sub], [x + 3, 'Boxing Day' + sub]);
    if (w === SUN) out.push([x + 2, 'Christmas Day' + sub]);
    return out;
  },
  ca(y) { // Canada Labour Code list. Only Canada Day has its moved date written in law (2 July when 1 July is a Sunday).
    const c = day(y, 7, 1), v = day(y, 5, 24), out = [[day(y, 1, 1), "New Year's Day"], [easter(y) - 2, 'Good Friday'], [v - (weekday(v) + 6) % 7, 'Victoria Day'], [c, 'Canada Day'], [nth(y, 9, MON, 1), 'Labour Day'], [day(y, 9, 30), 'National Day for Truth and Reconciliation'], [nth(y, 10, MON, 2), 'Thanksgiving'], [day(y, 11, 11), 'Remembrance Day'], [day(y, 12, 25), 'Christmas Day'], [day(y, 12, 26), 'Boxing Day']];
    if (weekday(c) === SUN) out.push([c + 1, 'Canada Day (observed)']); return out;
  },
  au(y) { // Days shared by every state and territory. The Australia Day Monday is the only moved day that is the same everywhere.
    const e = easter(y), a = day(y, 1, 26), w = weekday(a), out = [[day(y, 1, 1), "New Year's Day"], [a, 'Australia Day'], [e - 2, 'Good Friday'], [e + 1, 'Easter Monday'], [day(y, 4, 25), 'Anzac Day'], [day(y, 12, 25), 'Christmas Day'], [day(y, 12, 26), 'Boxing Day']];
    if (w === SAT) out.push([a + 2, 'Australia Day holiday']); if (w === SUN) out.push([a + 1, 'Australia Day holiday']); return out;
  },
};
export const HOLIDAY_FROM = 2024; // earlier years had one-off days and older rules
export const holidays = (country, y) => (RULES[country] && y >= HOLIDAY_FROM ? RULES[country](y).sort((a, b) => a[0] - b[0]).map(([n, t]) => ({ n, t })) : []);
export const COUNTRIES = [
  { v: 'none', t: 'None', note: '' },
  { v: 'us', t: 'United States', note: 'Federal holidays, with the weekday they are observed on. States and employers can differ.' },
  { v: 'uk', t: 'UK: England and Wales', note: 'Bank holidays with substitute days. Scotland and Northern Ireland have other dates.' },
  { v: 'ca', t: 'Canada', note: 'Holidays for federally regulated workplaces. Provinces add or leave out days, and moved days can differ.' },
  { v: 'au', t: 'Australia', note: "National days only. States set their own dates for the King's Birthday, Labour Day and most substitute days." },
];

// ---- moon phases (Meeus, Astronomical Algorithms, chapter 49). Moments are good to about a minute.
const rad = d => d * Math.PI / 180;
function phaseJde(k) { // k: whole number = new moon, .25 first quarter, .5 full, .75 last quarter
  const q = Math.round((((k % 1) + 1) % 1) * 4), T = k / 1236.85, T2 = T * T, T3 = T2 * T, T4 = T3 * T, s = d => Math.sin(rad(d)), c = d => Math.cos(rad(d));
  let j = 2451550.09766 + 29.530588861 * k + 0.00015437 * T2 - 0.00000015 * T3 + 0.00000000073 * T4;
  const E = 1 - 0.002516 * T - 0.0000074 * T2, M = 2.5534 + 29.1053567 * k - 0.0000014 * T2 - 0.00000011 * T3, N = 201.5643 + 385.81693528 * k + 0.0107582 * T2 + 0.00001238 * T3 - 0.000000058 * T4, F = 160.7108 + 390.67050284 * k - 0.0016118 * T2 - 0.00000227 * T3 + 0.000000011 * T4, O = 124.7746 - 1.56375588 * k + 0.0020672 * T2 + 0.00000215 * T3;
  if (q === 0 || q === 2) {
    const [a, b, d, e, f, g] = q ? [-0.40614, 0.17302, 0.01614, 0.01043, 0.00734, -0.00515] : [-0.4072, 0.17241, 0.01608, 0.01039, 0.00739, -0.00514];
    j += a * s(N) + b * E * s(M) + d * s(2 * N) + e * s(2 * F) + f * E * s(N - M) + g * E * s(N + M) + (q ? 0.00209 : 0.00208) * E * E * s(2 * M) - 0.00111 * s(N - 2 * F) - 0.00057 * s(N + 2 * F) + 0.00056 * E * s(2 * N + M) - 0.00042 * s(3 * N) + 0.00042 * E * s(M + 2 * F) + 0.00038 * E * s(M - 2 * F) - 0.00024 * E * s(2 * N - M) - 0.00017 * s(O) - 0.00007 * s(N + 2 * M) + 0.00004 * s(2 * N - 2 * F) + 0.00004 * s(3 * M) + 0.00003 * s(N + M - 2 * F) + 0.00003 * s(2 * N + 2 * F) - 0.00003 * s(N + M + 2 * F) + 0.00003 * s(N - M + 2 * F) - 0.00002 * s(N - M - 2 * F) - 0.00002 * s(3 * N + M) + 0.00002 * s(4 * N);
  } else {
    j += -0.62801 * s(N) + 0.17172 * E * s(M) - 0.01183 * E * s(N + M) + 0.00862 * s(2 * N) + 0.00804 * s(2 * F) + 0.00454 * E * s(N - M) + 0.00204 * E * E * s(2 * M) - 0.0018 * s(N - 2 * F) - 0.0007 * s(N + 2 * F) - 0.0004 * s(3 * N) - 0.00034 * E * s(2 * N - M) + 0.00032 * E * s(M + 2 * F) + 0.00032 * E * s(M - 2 * F) - 0.00028 * E * E * s(N + 2 * M) + 0.00027 * E * s(2 * N + M) - 0.00017 * s(O);
    const W = 0.00306 - 0.00038 * E * c(M) + 0.00026 * c(N) - 0.00002 * c(N - M) + 0.00002 * c(N + M) + 0.00002 * c(2 * F); j += q === 1 ? W : -W;
  }
  const A = [[299.77 + 0.107408 * k - 0.009173 * T2, 325], [251.88 + 0.016321 * k, 165], [251.83 + 26.651886 * k, 164], [349.42 + 36.412478 * k, 126], [84.66 + 18.206239 * k, 110], [141.74 + 53.303771 * k, 62], [207.14 + 2.453732 * k, 60], [154.84 + 7.30686 * k, 56], [34.52 + 27.261239 * k, 47], [207.19 + 0.121824 * k, 42], [291.34 + 1.844379 * k, 40], [161.72 + 24.198154 * k, 37], [239.56 + 25.513099 * k, 35], [331.55 + 3.592518 * k, 23]];
  for (const [a, w] of A) j += w * 1e-6 * s(a);
  return j;
}
export const phaseTime = k => (phaseJde(k) - 2440587.5) * 864e5 - 70000; // milliseconds since 1970 in UTC; clocks run about 70 s behind
// phases in the visitor's own time zone between two days -> Map(day -> 0 new, 1 first quarter, 2 full, 3 last quarter)
export function moons(a, b) {
  const out = new Map(); let k = Math.floor((a * 864e5 - phaseTime(0)) / (29.530588861 * 864e5)) - 1;
  for (let i = 0; i < 1000; i++, k += 0.25) { const t = new Date(phaseTime(k)), n = day(t.getFullYear(), t.getMonth() + 1, t.getDate()); if (n > b) break; if (n >= a) out.set(n, Math.round((((k % 1) + 1) % 1) * 4) % 4); }
  return out;
}

// ---- own dates: { id, t, from: 'YYYY-MM-DD', to: '' | iso, yearly, c: colour }
// A yearly date on 29 February falls on the last day of February in other years; the .ics file says the same.
export function spread(list, a, b) { // -> [{ n, e, first }] for every day between a and b
  const out = [];
  for (const e of list) {
    const f = fromIso(e.from); if (f === null || !e.t.trim()) continue;
    const t = e.to ? fromIso(e.to) : null, len = t !== null && t > f ? Math.min(t - f, 366) : 0, q = parts(f), starts = [];
    if (e.yearly) for (let y = parts(a - len).y; y <= parts(b).y; y++) starts.push(day(y, q.m, Math.min(q.d, daysIn(y, q.m)))); else starts.push(f);
    for (const s of starts) for (let i = 0; i <= len; i++) if (s + i >= a && s + i <= b) out.push({ n: s + i, e, first: i === 0 || s + i === a, len });
  }
  return out;
}

const FULL = 'january february march april may june july august september october november december'.split(' ');
const monthNo = w => (w.length > 2 ? (w === 'sept' ? 9 : FULL.findIndex(f => f.startsWith(w)) + 1) : 0);
// Reads one written date. order: 'mdy' or 'dmy' for 3/4/2027. -> { y|null, m, d } or null
export function readDate(raw, order = 'mdy') {
  const s = String(raw || '').trim().toLowerCase().replace(/(\d)(st|nd|rd|th)\b/g, '$1').replace(/,/g, ' ').replace(/\s+/g, ' ').replace(/^(mon|tue|wed|thu|fri|sat|sun)[a-z]*\.? /, ''); let m, y = null, mo, d;
  const yr = v => (v === undefined || v === '' ? null : v.length === 2 ? (+v > 50 ? 1900 : 2000) + +v : +v);
  if ((m = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:[t ]\d.*)?$/.exec(s))) { y = +m[1]; mo = +m[2]; d = +m[3]; }
  else if ((m = /^(\d{1,2})[-/.](\d{1,2})(?:[-/.](\d{4}|\d{2}))?\.?$/.exec(s))) { y = yr(m[3]); [mo, d] = order === 'dmy' ? [+m[2], +m[1]] : [+m[1], +m[2]]; }
  else if ((m = /^([a-z]{3,9})\.? (\d{1,2})(?: (\d{4}))?$/.exec(s))) { mo = monthNo(m[1]); d = +m[2]; y = yr(m[3]); }
  else if ((m = /^(\d{1,2})[ -]([a-z]{3,9})\.?(?:[ -](\d{4}))?$/.exec(s))) { mo = monthNo(m[2]); d = +m[1]; y = yr(m[3]); }
  else return null;
  if (mo < 1 || mo > 12 || d < 1 || d > (y ? daysIn(y, mo) : [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][mo - 1]) || (y !== null && (y < 1800 || y > 2300))) return null;
  return { y, m: mo, d };
}
const YES = /^(y|yes|true|1|x|yearly|annual|annually|every year|birthday|anniversary)$/i, NO = /^(n|no|false|0|once)$/i;
// rows: string[][] from a pasted list or CSV. -> { list: own dates without ids, bad: [line numbers] }
export function readRows(rows, { order = 'mdy', year = 2027, yearly = true } = {}) {
  let head = null, off = 0; const list = [], bad = [], low = (rows[0] || []).map(c => c.trim().toLowerCase());
  const find = re => low.findIndex(c => re.test(c)), iDate = find(/^(date|day|start|start date|birthday|when)$/), iName = find(/^(name|event|title|subject|summary|description|what|person)$/);
  if (iDate >= 0 && iName >= 0) { head = { date: iDate, name: iName, end: find(/^(end|end date|until|to)$/), rep: find(/^(repeat|repeats|yearly|every year|recurring|type)$/), color: find(/^colou?r$/) }; off = 1; }
  rows.slice(off).forEach((r, i) => {
    const cells = r.map(c => c.trim()); let d, name, end = null, rep = null, color = '';
    if (head) { d = readDate(cells[head.date], order); name = cells[head.name]; if (head.end >= 0) end = readDate(cells[head.end], order); if (head.rep >= 0) rep = cells[head.rep]; if (head.color >= 0) color = cells[head.color]; }
    else {
      let k = -1, take = 1; for (let j = 0; j < cells.length && k < 0; j++) { d = j + 1 < cells.length && readDate(cells[j] + ' ' + cells[j + 1], order); if (d && /[a-z]/i.test(cells[j]) && /^\d{4}$/.test(cells[j + 1])) { k = j; take = 2; } else { d = readDate(cells[j], order); if (d) k = j; } }
      const rest = k < 0 ? cells.slice() : cells.filter((_, j) => j < k || j >= k + take); color = rest.find(c => /^#[0-9a-f]{6}$/i.test(c)) || ''; rep = rest.slice(1).find(c => YES.test(c) || NO.test(c)) || null;
      const e2 = rest.slice(1).find(c => readDate(c, order)); if (e2) end = readDate(e2, order); name = rest.find(c => c && c !== color && c !== e2) || '';
      if (k < 0 && cells.length === 1) { // "March 5 Ana" or "Ana March 5"
        const t = cells[0].split(/\s+/); outer: for (let n = Math.min(3, t.length - 1); n > 0; n--) for (const front of [true, false]) { const q = readDate((front ? t.slice(0, n) : t.slice(-n)).join(' ').replace(/[:;–-]+$/, ''), order); if (q) { d = q; name = (front ? t.slice(n) : t.slice(0, -n)).join(' ').replace(/^[\s:;–-]+|[\s:;–-]+$/g, ''); break outer; } }
      }
    }
    if (!d || !name) { bad.push(i + 1 + off); return; }
    const y = d.y ?? (d.m === 2 && d.d === 29 ? year - year % 4 : year), at = q => `${String(q.y ?? y).padStart(4, '0')}-${p2(q.m)}-${p2(q.d)}`;
    const o = { t: name.slice(0, 80), from: at({ ...d, y }), to: '', yearly: d.y === null ? !(rep && NO.test(rep)) : rep ? YES.test(rep) : d.y < year && yearly, c: /^#[0-9a-f]{6}$/i.test(color) ? color.toLowerCase() : '' };
    if (end) { const t = at(end); if (fromIso(t) > fromIso(o.from)) o.to = t; } list.push(o);
  });
  return { list, bad };
}

// ---- iCalendar file of own dates, all-day events
const fold = line => { const enc = new TextEncoder(); let out = '', cur = '', n = 0; for (const ch of line) { const b = enc.encode(ch).length; if (n + b > (out ? 74 : 75)) { out += (out ? '\r\n ' : '') + cur; cur = ''; n = 0; } cur += ch; n += b; } return out + (out ? '\r\n ' : '') + cur; };
const esc = t => String(t).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
export function icsOf(list, name, stamp = new Date()) {
  const s = stamp.toISOString().replace(/[-:]/g, '').replace(/\.\d+/, ''), c = i => i.replace(/-/g, ''), L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Calendar Maker//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:' + esc(name)];
  for (const e of list) {
    const f = fromIso(e.from); if (f === null || !e.t.trim()) continue; const t = e.to ? fromIso(e.to) : null, q = parts(f);
    L.push('BEGIN:VEVENT', `UID:${e.id}@calendar-maker`, 'DTSTAMP:' + s, 'DTSTART;VALUE=DATE:' + c(e.from), 'DTEND;VALUE=DATE:' + c(iso((t !== null && t > f ? t : f) + 1)));
    if (e.yearly) L.push(q.m === 2 && q.d === 29 ? 'RRULE:FREQ=YEARLY;BYMONTH=2;BYMONTHDAY=-1' : 'RRULE:FREQ=YEARLY');
    L.push('SUMMARY:' + esc(e.t.trim()), 'TRANSP:TRANSPARENT', 'END:VEVENT');
  }
  L.push('END:VCALENDAR'); return L.map(fold).join('\r\n') + '\r\n';
}
