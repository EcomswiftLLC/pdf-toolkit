// Epoch and calendar maths. Moments are BigInt nanoseconds so nothing is rounded. Time zone rules come from the browser (Intl).
export const UNITS = [['s', 'Seconds', 1000000000n], ['ms', 'Milliseconds', 1000000n], ['us', 'Microseconds', 1000n], ['ns', 'Nanoseconds', 1n]];
const SIZE = Object.fromEntries(UNITS.map(u => [u[0], u[2]])), LIMIT = 8640000000000000n * 1000000n, G = 1000000000n;
const div = (a, b) => (a >= 0n ? a / b : -((-a + b - 1n) / b)); // floor
export const toMs = ns => Number(div(ns, 1000000n));
export const inUnit = (ns, unit) => div(ns, SIZE[unit]).toString();
const e = (msg, hint) => { throw Object.assign(new Error(msg), { hint: hint || '' }); };
export function detectUnit(digits) { const n = digits.replace(/^[-+]?0*/, '').length; return n <= 11 ? 's' : n <= 14 ? 'ms' : n <= 17 ? 'us' : 'ns'; }

// ---- zones ----
const fmts = new Map();
function fmt(zone) { if (!fmts.has(zone)) fmts.set(zone, new Intl.DateTimeFormat('en-US', { timeZone: zone, hourCycle: 'h23', era: 'short', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' })); return fmts.get(zone); }
export function parts(ms, zone) { const o = {}; for (const p of fmt(zone).formatToParts(ms)) o[p.type] = p.value; return { y: o.era && o.era[0] === 'B' ? 1 - +o.year : +o.year, mo: +o.month, d: +o.day, h: +o.hour % 24, mi: +o.minute, s: +o.second }; }
const utcMs = p => { const d = new Date(0); d.setUTCFullYear(p.y, p.mo - 1, p.d); d.setUTCHours(p.h, p.mi, p.s, 0); return d.getTime(); };
export const offsetSec = (ms, zone) => { if (zone === 'UTC') return 0; const f = Math.floor(ms / 1000) * 1000; return (utcMs(parts(f, zone)) - f) / 1000; };
export const offsetText = sec => { const a = Math.abs(sec), z = n => String(n).padStart(2, '0'); return (sec < 0 ? '-' : '+') + z(Math.floor(a / 3600)) + ':' + z(Math.floor(a / 60) % 60) + (a % 60 ? ':' + z(a % 60) : ''); };
// wall clock in a zone -> { kind: 'ok'|'gap'|'twice', ms: [..], shift } A skipped time gives the same clock moved forward by the jump
export function wallToMs(p, zone) {
  const w = utcMs(p), offs = new Set([-36, -12, 0, 12, 36].map(h => offsetSec(w + h * 3600000, zone))), found = [];
  for (const o of offs) { const t = w - o * 1000; if (offsetSec(t, zone) === o) found.push(t); }
  found.sort((a, b) => a - b); if (found.length === 1) return { kind: 'ok', ms: found }; if (found.length > 1) return { kind: 'twice', ms: found };
  const before = offsetSec(w - 86400000, zone), after = offsetSec(w + 86400000, zone); return { kind: 'gap', ms: [w - before * 1000], shift: after - before };
}
export function zones() { let l = []; try { l = Intl.supportedValuesOf('timeZone'); } catch (x) { l = ['Africa/Cairo', 'Africa/Johannesburg', 'America/Chicago', 'America/Denver', 'America/Los_Angeles', 'America/New_York', 'America/Sao_Paulo', 'Asia/Dubai', 'Asia/Karachi', 'Asia/Kolkata', 'Asia/Shanghai', 'Asia/Singapore', 'Asia/Tokyo', 'Australia/Sydney', 'Europe/Berlin', 'Europe/London', 'Europe/Paris', 'Pacific/Auckland']; } return ['UTC', ...l.filter(z => z !== 'UTC')]; }
export const validZone = z => { try { new Intl.DateTimeFormat('en-US', { timeZone: z }); return true; } catch (x) { return false; } };

// ---- reading input: a number in any unit, or a written date ----
const MON = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
const NAMED = { utc: 0, gmt: 0, z: 0, ut: 0, est: -5, edt: -4, cst: -6, cdt: -5, mst: -7, mdt: -6, pst: -8, pdt: -7 };
const okDate = p => { if (p.mo < 1 || p.mo > 12) e(`${p.mo} is not a month.`, 'Months go from 1 to 12.'); const dim = new Date(Date.UTC(2000 + ((p.y % 400) + 400) % 400, p.mo, 0)).getUTCDate(); if (p.d < 1 || p.d > dim) e(`That month has ${dim} days, not ${p.d}.`, 'Check the day.'); if (p.h > 24 || p.mi > 59 || p.s > 60 || (p.h === 24 && (p.mi || p.s))) e('That is not a time of day.', 'Use 00:00:00 to 23:59:59.'); if (p.s === 60) p.s = 59; return p; };
// -> { ns, unit?, kind: 'number'|'date', zoned, wall? }
export function read(text, unit, zone) {
  let t = String(text).trim().replace(/^["']|["',;]+$/g, '').trim(); if (!t) e('Nothing to convert yet.', 'Type a timestamp or a date.');
  const dis = /^<t:(-?\d+)(?::[tTdDfFRsS])?>$/.exec(t); if (dis) t = dis[1];
  let n = /^([+-]?)(\d+(?:[,_ ]\d{3})*|\d*)(?:\.(\d+))?$/.exec(t);
  if (n && (n[2] || n[3]) && !/^\d{4} \d/.test(t)) {
    const dg = (n[2] || '0').replace(/[,_ ]/g, ''), u = unit && unit !== 'auto' ? unit : detectUnit(dg), sz = SIZE[u], fr = (n[3] || '').slice(0, 9); let ns = BigInt(dg) * sz + (fr ? BigInt(fr) * sz / 10n ** BigInt(fr.length) : 0n); if (n[1] === '-') ns = -ns;
    if (ns > LIMIT || ns < -LIMIT) e('That number is too large for a date.', 'Browsers handle dates up to the year 275760. Check the unit.'); return { ns, unit: u, kind: 'number', auto: !unit || unit === 'auto' };
  }
  let p = null, off = null, frac = 0n;
  let m = /^([+-]\d{6}|\d{4})-?(\d{2})-?(\d{2})(?:[T ,]+(\d{1,2}):?(\d{2})(?::?(\d{2})(?:[.,](\d{1,9})\d*)?)?\s*(am\b|pm\b)?)?\s*(z|utc|gmt|[+-]\d{2}(?::?\d{2})?(?::?\d{2})?|\[?[A-Za-z]+\/[A-Za-z_/+-]+\]?)?$/i.exec(t);
  if (m) p = { y: +m[1], mo: +m[2], d: +m[3], h: +(m[4] || 0), mi: +(m[5] || 0), s: +(m[6] || 0), ap: m[8], fr: m[7], z: m[9] };
  else {
    m = /^(?:[A-Za-z]{3,9},?\s+)?(\d{1,2})[\s-]+([A-Za-z]{3,9})\.?,?[\s-]+(\d{4})(?:,?\s+(?:at\s+)?(\d{1,2}):(\d{2})(?::(\d{2})(?:\.(\d{1,9}))?)?\s*(am\b|pm\b)?)?\s*([A-Za-z]{1,4}|[+-]\d{2}:?\d{2})?$/i.exec(t); // 21 Oct 2026 07:28:00 GMT
    if (m && MON[m[2].slice(0, 3).toLowerCase()]) p = { y: +m[3], mo: MON[m[2].slice(0, 3).toLowerCase()], d: +m[1], h: +(m[4] || 0), mi: +(m[5] || 0), s: +(m[6] || 0), fr: m[7], ap: m[8], z: m[9] };
    else { m = /^(?:[A-Za-z]{3,9},?\s+)?([A-Za-z]{3,9})\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(?:(\d{4}),?\s*)?(?:(?:at\s+)?(\d{1,2}):(\d{2})(?::(\d{2})(?:\.(\d{1,9}))?)?\s*(am\b|pm\b)?)?\s*([A-Za-z]{1,4}|(?:GMT|UTC)?[+-]\d{2}:?\d{2})?(?:\s+(\d{4}))?(?:\s+\([^)]*\))?$/i.exec(t); // Oct 21, 2026 7:28 AM, or the Unix date command
      if (m && MON[m[1].slice(0, 3).toLowerCase()] && (m[3] || m[10])) p = { y: +(m[3] || m[10]), mo: MON[m[1].slice(0, 3).toLowerCase()], d: +m[2], h: +(m[4] || 0), mi: +(m[5] || 0), s: +(m[6] || 0), fr: m[7], ap: m[8], z: m[9] && m[9].replace(/^(GMT|UTC)(?=[+-])/i, '') }; }
  }
  if (!p) { if (/^\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4}/.test(t)) e('That date can be read two ways: day first or month first.', 'Write it as year-month-day, for example 2026-10-21 07:28.'); e('This is not a timestamp or a date this tool can read.', 'Try 1767225600, 2026-01-01 09:30, or 1 Jan 2026 09:30 GMT.'); }
  if (p.ap) { if (p.h < 1 || p.h > 12) e('That is not a 12-hour time.', 'Use 1 to 12 with AM or PM.'); p.h = p.h % 12 + (/pm/i.test(p.ap) ? 12 : 0); } okDate(p); if (p.fr) frac = BigInt(p.fr.padEnd(9, '0'));
  if (p.z) { const z = p.z.replace(/^\[|\]$/g, ''); if (NAMED[z.toLowerCase()] !== undefined) off = NAMED[z.toLowerCase()] * 3600; else if (/^[+-]\d/.test(z)) { const q = z.slice(1).replace(/:/g, ''); off = (z[0] === '-' ? -1 : 1) * (+q.slice(0, 2) * 3600 + +(q.slice(2, 4) || 0) * 60 + +(q.slice(4, 6) || 0)); } else if (z.includes('/') && validZone(z)) zone = z; else e(`The time zone ${z} is not known here.`, 'Use an offset such as +02:00, or pick a time zone from the list.'); }
  if (off !== null) return chk({ ns: (BigInt(utcMs(p)) - BigInt(off * 1000)) * 1000000n + frac, kind: 'date', zoned: true });
  const w = wallToMs(p, zone || 'UTC'); return chk({ ns: BigInt(w.ms[0]) * 1000000n + frac, kind: 'date', zoned: false, wall: w, zone: zone || 'UTC' });
}
const chk = r => { if (r.ns > LIMIT || r.ns < -LIMIT) e('That date is outside the range browsers can handle.', 'Use a year between -271821 and 275760.'); return r; };

// ---- writing dates ----
const z2 = (n, w = 2) => String(n).padStart(w, '0'), DAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], MNAME = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const yearIso = y => (y < 0 ? '-' + z2(-y, 6) : y > 9999 ? '+' + z2(y, 6) : z2(y, 4));
export function forms(ns, zone) {
  const ms = toMs(ns), p = parts(ms, zone), off = offsetSec(ms, zone), sub = ns - div(ns, G) * G, f = sub ? '.' + z2(sub, 9).replace(/(000){1,2}$/, '') : '', wd = new Date(utcMs(p)).getUTCDay(), date = `${yearIso(p.y)}-${z2(p.mo)}-${z2(p.d)}`, time = `${z2(p.h)}:${z2(p.mi)}:${z2(p.s)}`;
  const jan4 = (y) => { const d = new Date(0); d.setUTCFullYear(y, 0, 4); return d.getTime() - ((d.getUTCDay() + 6) % 7) * 86400000; }, day0 = Math.floor(utcMs(p) / 86400000) * 86400000; let wy = p.y + 1; while (jan4(wy) > day0) wy--; const doy = Math.round((day0 - utcMs({ y: p.y, mo: 1, d: 1, h: 0, mi: 0, s: 0 })) / 86400000) + 1;
  return { iso: `${date}T${time}${f}${zone === 'UTC' ? 'Z' : offsetText(off)}`, plain: `${date} ${time}`, long: `${DAY[wd]}, ${MNAME[p.mo - 1]} ${p.d}, ${p.y > 0 ? p.y : 1 - p.y + ' BC'}`, time: `${time}${f}`, rfc: `${DAY[wd].slice(0, 3)}, ${z2(p.d)} ${MNAME[p.mo - 1].slice(0, 3)} ${z2(p.y, 4)} ${time} ${offsetText(off).slice(0, 6).replace(':', '')}`, offset: 'UTC' + offsetText(off), week: `${z2(wy, 4)}-W${z2(Math.floor((day0 - jan4(wy)) / 604800000) + 1)}`, doy, p };
}
export function relative(ns, now) {
  let d = Number((ns - now) / 1000000n) / 1000; const a = Math.abs(d), U = [['year', 31556952], ['month', 2629746], ['day', 86400], ['hour', 3600], ['minute', 60], ['second', 1]]; const u = U.find(x => a >= x[1] * (x[0] === 'second' ? 0 : 1)) || U[5]; const n = Math.trunc(a / u[1]);
  if (u[0] === 'second' && n === 0) return 'now'; return d < 0 ? `${n.toLocaleString('en-US')} ${u[0]}${n === 1 ? '' : 's'} ago` : `in ${n.toLocaleString('en-US')} ${u[0]}${n === 1 ? '' : 's'}`;
}
export function difference(a, b) {
  const neg = b < a; let ns = neg ? a - b : b - a; const s = ns / G, rest = ns % G, out = { neg, seconds: s.toString() + (rest ? '.' + z2(rest, 9).replace(/0+$/, '') : ''), d: Number(s / 86400n), h: Number(s / 3600n % 24n), mi: Number(s / 60n % 60n), s: Number(s % 60n), rest };
  const n = (v, w) => (v ? `${v.toLocaleString('en-US')} ${w}${v === 1 ? '' : 's'}` : ''); out.text = [n(out.d, 'day'), n(out.h, 'hour'), n(out.mi, 'minute'), n(out.s, 'second')].filter(Boolean).join(', ') || (rest ? 'less than a second' : 'no difference'); return out;
}
export const DISCORD = [['t', 'Short time', { timeStyle: 'short' }], ['T', 'Long time', { timeStyle: 'medium' }], ['d', 'Short date', { dateStyle: 'short' }], ['D', 'Long date', { dateStyle: 'long' }], ['f', 'Date and time', { dateStyle: 'long', timeStyle: 'short' }], ['F', 'Day, date and time', { dateStyle: 'full', timeStyle: 'short' }], ['R', 'Relative', null]];
export const SNIPPETS = [
  ['JavaScript', 'Math.floor(Date.now() / 1000)', s => `new Date(${s} * 1000).toISOString()`], ['Python', 'import time\nint(time.time())', s => `from datetime import datetime, timezone\ndatetime.fromtimestamp(${s}, tz=timezone.utc).isoformat()`],
  ['PHP', 'time()', s => `gmdate('Y-m-d\\TH:i:s\\Z', ${s})`], ['Java', 'Instant.now().getEpochSecond()', s => `Instant.ofEpochSecond(${s}L).toString()`], ['C#', 'DateTimeOffset.UtcNow.ToUnixTimeSeconds()', s => `DateTimeOffset.FromUnixTimeSeconds(${s}).ToString("o")`],
  ['Go', 'time.Now().Unix()', s => `time.Unix(${s}, 0).UTC().Format(time.RFC3339)`], ['Ruby', 'Time.now.to_i', s => `Time.at(${s}).utc.strftime('%Y-%m-%dT%H:%M:%SZ')`], ['Swift', 'Int(Date().timeIntervalSince1970)', s => `Date(timeIntervalSince1970: ${s})`], ['Rust', 'SystemTime::now().duration_since(UNIX_EPOCH)?.as_secs()', s => `UNIX_EPOCH + Duration::from_secs(${s})`],
  ['Linux shell', 'date +%s', s => `date -u -d @${s}`], ['macOS shell', 'date +%s', s => `date -u -r ${s}`], ['PowerShell', '[DateTimeOffset]::UtcNow.ToUnixTimeSeconds()', s => `[DateTimeOffset]::FromUnixTimeSeconds(${s}).UtcDateTime`],
  ['PostgreSQL', 'SELECT extract(epoch FROM now())::bigint;', s => `SELECT to_timestamp(${s}) AT TIME ZONE 'UTC';`], ['MySQL', 'SELECT UNIX_TIMESTAMP();', s => `SELECT FROM_UNIXTIME(${s});  -- in the session time zone`], ['SQLite', "SELECT strftime('%s', 'now');", s => `SELECT datetime(${s}, 'unixepoch');`], ['Excel or Sheets', '=(NOW()-DATE(1970,1,1))*86400  (NOW is local time, not UTC)', s => `=${s}/86400+DATE(1970,1,1)`],
];
