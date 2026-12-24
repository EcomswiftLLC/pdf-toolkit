// Cron: parsing for five formats, next runs in any time zone, plain English, conversion, and ready-made configuration.
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i), pad = n => String(n).padStart(2, '0');
export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MON = MONTHS.map(x => x.slice(0, 3).toUpperCase()), DOW = DAYS.map(x => x.slice(0, 3).toUpperCase());
const F = { sec: { n: 'Second', min: 0, max: 59 }, min: { n: 'Minute', min: 0, max: 59 }, hour: { n: 'Hour', min: 0, max: 23 }, dom: { n: 'Day of month', min: 1, max: 31 }, mon: { n: 'Month', min: 1, max: 12 }, dow: { n: 'Day of week', min: 0, max: 7 }, year: { n: 'Year', min: 1970, max: 2199 } };
export const FORMATS = {
  std: { t: 'Standard cron, 5 fields', f: ['min', 'hour', 'dom', 'mon', 'dow'], d: 'crontab, Kubernetes, GitHub Actions, Laravel, cPanel' },
  sec: { t: 'With seconds, 6 fields', f: ['sec', 'min', 'hour', 'dom', 'mon', 'dow'], d: 'node-cron, Spring and other libraries that put seconds first' },
  quartz: { t: 'Quartz', f: ['sec', 'min', 'hour', 'dom', 'mon', 'dow', 'year'], q: true, d: 'Quartz scheduler: ? L W and #, Sunday is 1, year is optional' },
  aws: { t: 'AWS EventBridge', f: ['min', 'hour', 'dom', 'mon', 'dow', 'year'], q: true, d: 'cron(...) or rate(...): ? L W and #, Sunday is 1' },
};
export const FIELD = F;
const NICK = { '@yearly': '0 0 1 1 *', '@annually': '0 0 1 1 *', '@monthly': '0 0 1 * *', '@weekly': '0 0 * * 0', '@daily': '0 0 * * *', '@midnight': '0 0 * * *', '@hourly': '0 * * * *' };
class CronError extends Error {}
const bad = (m, field) => { const e = new CronError(m); e.field = field; throw e; };

function parseField(raw, k, q) {
  const d = F[k], s = raw.toUpperCase(), f = { k, raw, vals: new Set(), any: false, star: s[0] === '*' || s === '?', items: [], sp: [] }; const names = k === 'mon' ? MON : k === 'dow' ? DOW : null, base = q && k === 'dow' ? 1 : 0, lo = q && k === 'dow' ? 1 : d.min;
  const num = t => { if (names && names.includes(t)) return names.indexOf(t) + (k === 'mon' ? 1 : base); if (!/^\d+$/.test(t)) bad(`\u201c${raw}\u201d is not valid for ${d.n.toLowerCase()}. ${names ? `Use ${lo} to ${d.max} or names such as ${names[1]}.` : `Use numbers from ${lo} to ${d.max}, or *`}`, k); const v = Number(t); if (v < lo || v > d.max) bad(`${d.n} goes from ${lo} to ${d.max}, so ${t} does not work.`, k); return v; };
  if (s === '?') { if (!q) bad('The ? sign belongs to Quartz and AWS. Use * here.', k); if (k !== 'dom' && k !== 'dow') bad('Use ? only for day of month or day of week.', k); f.any = f.q = f.full = true; return f; }
  for (const part of s.split(',')) {
    if (!part) bad(`There is an empty item in \u201c${raw}\u201d. Check the commas.`, k); let m;
    if (/[LW#]/.test(part.replace(/JUL|WED/g, '')) && (k === 'dom' || k === 'dow')) {
      if (!q) bad(`L, W and # belong to Quartz and AWS. This format does not read \u201c${part}\u201d.`, k);
      if (k === 'dom') { if (part === 'L') f.sp.push({ t: 'last', off: 0 }); else if ((m = /^L-(\d+)$/.exec(part)) && m[1] <= 30) f.sp.push({ t: 'last', off: Number(m[1]) }); else if (part === 'LW') f.sp.push({ t: 'lastw' }); else if ((m = /^(\d+)W$/.exec(part)) && m[1] >= 1 && m[1] <= 31) f.sp.push({ t: 'near', d: Number(m[1]) }); else bad(`\u201c${part}\u201d is not valid for day of month. Use L, L-3, LW or 15W.`, k); }
      else if (part === 'L') { f.vals.add(6); f.items.push({ a: 7, b: 7, s: 1 }); } else if ((m = /^(\w+)L$/.exec(part))) f.sp.push({ t: 'lastd', d: num(m[1]) - base }); else if ((m = /^(\w+)#([1-5])$/.exec(part))) f.sp.push({ t: 'nth', d: num(m[1]) - base, n: Number(m[2]) }); else bad(`\u201c${part}\u201d is not valid for day of week. Use 6L or 2#1, with a number from 1 to 5 after #.`, k);
      continue;
    }
    const [r, st, extra] = part.split('/'); if (extra !== undefined) bad(`\u201c${part}\u201d has two slashes.`, k); let a, b, step = 1; if (st !== undefined) { if (!/^\d+$/.test(st) || !Number(st)) bad(`The step after / must be a whole number of 1 or more, not \u201c${st}\u201d.`, k); step = Number(st); }
    if (r === '*') { a = lo; b = k === 'dow' && !q ? 6 : d.max; } else if (r.includes('-')) { const p = r.split('-'); if (p.length !== 2 || !p[0] || !p[1]) bad(`\u201c${r}\u201d is not a valid range. Write it as 1-5.`, k); a = num(p[0]); b = num(p[1]); if (a > b) { if (k === 'dow' && b === 0) b = 7; else if (q && k !== 'year') { for (let v = a; v <= d.max; v += step) add(v); for (let v = lo + ((step - ((d.max - a + 1) % step)) % step); v <= b; v += step) add(v); f.items.push({ a, b, s: step, wrap: true }); continue; } else bad(`The range ${r} runs backwards. ${k === 'hour' ? `For a range over midnight write ${a}-23,0-${b}.` : `Write ${a}-${d.max === 7 ? 6 : d.max},${lo}-${b}.`}`, k); } } else { a = num(r); b = st !== undefined ? (k === 'dow' && !q ? 6 : d.max) : a; if (st !== undefined) f.open = true; }
    for (let v = a; v <= b; v += step) add(v); f.items.push({ a, b, s: step, star: r === '*', one: a === b && st === undefined, open: st !== undefined && !r.includes('-') && r !== '*' });
    if (r === '*' && step === 1) f.any = true; if (step > d.max - lo && step > 1) f.big = step;
  }
  function add(v) { f.vals.add(k === 'dow' ? (q ? v - 1 : v % 7) : v); }
  if (!f.sp.length) { const all = k === 'dow' ? 7 : k === 'year' ? 230 : d.max - d.min + 1; if (f.vals.size >= all) f.full = true; } if (f.any) f.full = true;
  return f;
}
export function detectFormat(text) { const s = text.trim(); if (/^(cron|rate)\(/i.test(s)) return 'aws'; if (/^@/.test(s)) return 'std'; const n = s.split(/\s+/), c = n.length; if (c === 7) return 'quartz'; if (c === 6) return /^\d{4}([-,/]|$)/.test(n[5]) || (/^(\*|\?)$/.test(n[5]) && (n[2] === '?' || n[4] === '?')) ? 'aws' : /[?LW#]/i.test(n.slice(3).join(' ').replace(/JUL|WED/gi, '')) ? 'quartz' : 'sec'; return 'std'; }
export function parseCron(text, fmt = 'std') {
  let s = text.trim(); if (!s) return { ok: false, error: 'Type a cron expression, or start from an example.' };
  try {
    const q = !!FORMATS[fmt].q; let m;
    if (fmt === 'aws') { if ((m = /^rate\(\s*(\d+)\s+(minute|minutes|hour|hours|day|days)\s*\)$/i.exec(s))) { const n = Number(m[1]), u = m[2].toLowerCase(); if (!n) bad('A rate must be 1 or more.'); if ((n === 1) === u.endsWith('s')) bad(`AWS wants \u201crate(${n} ${n === 1 ? u.replace(/s$/, '') : u.replace(/s?$/, 's')})\u201d: one takes the singular, more take the plural.`); return { ok: true, fmt, rate: { n, u: u.replace(/s$/, ''), ms: n * { minute: 60000, hour: 3600000, day: 86400000 }[u.replace(/s$/, '')] }, text: s }; } if (/^rate/i.test(s)) bad('Write a rate as rate(5 minutes), rate(1 hour) or rate(2 days).'); m = /^cron\((.*)\)$/i.exec(s); if (m) s = m[1].trim(); }
    let nick = ''; if (s[0] === '@') { const l = s.toLowerCase(); if (l === '@reboot') return { ok: true, fmt, reboot: true, text: s }; if (!NICK[l]) bad(`${s} is not a known nickname. Use @hourly, @daily, @weekly, @monthly, @yearly or @reboot.`); if (fmt !== 'std') bad('Nicknames such as @daily work in standard cron only.'); nick = l; s = NICK[l]; }
    const parts = s.split(/\s+/), names = FORMATS[fmt].f, need = names.length; if (!(parts.length === need || (fmt === 'quartz' && parts.length === 6))) { const other = parts.length >= 5 && detectFormat(s); bad(`${FORMATS[fmt].t.split(',')[0]} needs ${fmt === 'quartz' ? '6 or 7' : need} parts with spaces between them. This has ${parts.length}.${fmt === 'std' && parts.length === 6 ? ' For six parts, choose the format with seconds, Quartz or AWS.' : ''}${other && other !== fmt ? ` It looks like ${FORMATS[other].t.split(',')[0]}.` : ''}`); }
    const c = { ok: true, fmt, text: s, nick, q, f: {} }; parts.forEach((p, i) => { c.f[names[i]] = parseField(p, names[i], q); });
    if (q) { const a = c.f.dom.q, b = c.f.dow.q; if (a && b) bad('Only one of the two day fields can be ?. Put * or a value in the other.', 'dow'); if (!a && !b) bad(`${fmt === 'aws' ? 'AWS' : 'Quartz'} needs ? in one of the two day fields. ${c.f.dow.full ? 'Write ? for day of week.' : c.f.dom.full ? 'Write ? for day of month.' : 'It cannot combine a day of month with a day of week, so use two schedules.'}`, 'dow'); }
    if (fmt === 'aws') { if (c.f.dow.raw.includes('/')) bad('AWS does not read / in day of week. List the days instead, as in 2,4,6.', 'dow'); if (c.f.dow.sp.length > 1 && c.f.dow.raw.includes('#')) bad('AWS reads only one # entry in day of week. Use two schedules.', 'dow'); }
    c.or = !q && !c.f.dom.star && !c.f.dow.star; return c;
  } catch (e) { if (!(e instanceof CronError)) throw e; return { ok: false, error: e.message, field: e.field }; }
}

// ---- days and times ----
const dim = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate(), wd = (y, m, d) => new Date(Date.UTC(y, m - 1, d)).getUTCDay();
export function dayMatches(c, y, m, d) {
  const f = c.f; if (f.year && !f.year.full && !f.year.vals.has(y)) return false; if (!f.mon.vals.has(m)) return false; const L = dim(y, m), w = wd(y, m, d);
  const dom = f.dom.q || f.dom.vals.has(d) || f.dom.sp.some(s => { if (s.t === 'last') return d === L - s.off; if (s.t === 'lastw') { let x = L; while (wd(y, m, x) % 6 === 0) x--; return d === x; } if (s.d > L) return false; const k = wd(y, m, s.d); let x = s.d; if (k === 6) x = s.d === 1 ? 3 : s.d - 1; if (k === 0) x = s.d === L ? s.d - 2 : s.d + 1; return d === x; });
  const dow = f.dow.q || f.dow.vals.has(w) || f.dow.sp.some(s => s.d === w && (s.t === 'lastd' ? d + 7 > L : Math.ceil(d / 7) === s.n)); return c.or ? dom || dow : dom && dow;
}
const DTF = new Map(); function offsetAt(ms, tz) { let f = DTF.get(tz); if (!f) { f = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' }); DTF.set(tz, f); } const p = {}; for (const x of f.formatToParts(new Date(ms))) p[x.type] = Number(x.value); return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - Math.floor(ms / 1000) * 1000; }
export const zoneOk = tz => { try { new Intl.DateTimeFormat('en-US', { timeZone: tz }); return true; } catch (e) { return false; } };
export const wallOf = (ms, tz) => { const d = new Date(ms + offsetAt(ms, tz)); return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate(), h: d.getUTCHours(), i: d.getUTCMinutes(), s: d.getUTCSeconds(), w: d.getUTCDay(), off: offsetAt(ms, tz) / 60000 }; };
// Next runs after `from`. Each: { ms, wall, note } where note is 'gap' (that clock time does not exist), 'first' or 'second' (it happens twice).
export function nextRuns(c, tz, from, n = 10, { until = Infinity, years = 12 } = {}) {
  if (!c.ok || c.reboot) return []; if (c.rate) return Array.from({ length: n }, (_, i) => ({ ms: from + c.rate.ms * (i + 1), note: '' })).filter(x => x.ms <= until).map(x => ({ ...x, wall: wallOf(x.ms, tz) }));
  const out = [], S = c.f.sec ? [...c.f.sec.vals].sort((a, b) => a - b) : [0], M = [...c.f.min.vals].sort((a, b) => a - b), H = [...c.f.hour.vals].sort((a, b) => a - b), w = wallOf(from, tz); let real = 0;
  if (c.f.year && !c.f.year.full) { const y = [...c.f.year.vals]; years = Math.max(years, Math.max(...y) - w.y + 1); }
  for (let k = 0; k < years * 366 + 2; k++) {
    const D = new Date(Date.UTC(w.y, w.m - 1, w.d + k)), y = D.getUTCFullYear(), m = D.getUTCMonth() + 1, d = D.getUTCDate(); if (!c.f.mon.vals.has(m)) { continue; } if (!dayMatches(c, y, m, d)) continue;
    const base = D.getTime(), o1 = offsetAt(base - 14 * 3600000, tz), o2 = offsetAt(base + 38 * 3600000, tz), same = o1 === o2 && offsetAt(base + 12 * 3600000, tz) === o1; if (base - Math.max(o1, o2) - 3 * 3600000 > until) break; const day = [];
    outer: for (const h of H) for (const mi of M) for (const s of S) {
      const wall = base + ((h * 60 + mi) * 60 + s) * 1000; if (same) { const ms = wall - o1; if (ms > from) { day.push({ ms, note: '' }); if (day.length + real >= n) break outer; } continue; }
      const c1 = [...new Set([wall - o1, wall - o2, wall - offsetAt(wall - o1, tz), wall - offsetAt(wall - o2, tz)])].filter(x => x + offsetAt(x, tz) === wall).sort((a, b) => a - b);
      if (!c1.length) { const at = wall - Math.min(o1, o2); if (at > from) day.push({ ms: at, note: 'gap', want: { y, m, d, h, i: mi, s } }); } else c1.forEach((ms, j) => { if (ms > from) day.push({ ms, note: c1.length > 1 ? (j ? 'second' : 'first') : '' }); });
    }
    day.sort((a, b) => a.ms - b.ms); for (const r of day) { if (r.ms > until) return out; r.wall = r.want || wallOf(r.ms, tz); if (r.want) r.wall.w = D.getUTCDay(); out.push(r); if (r.note !== 'gap' && ++real >= n) return out; }
  }
  return out;
}

// ---- plain English ----
const ord = n => n + (n % 10 === 1 && n % 100 !== 11 ? 'st' : n % 10 === 2 && n % 100 !== 12 ? 'nd' : n % 10 === 3 && n % 100 !== 13 ? 'rd' : 'th'), and = l => (l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' and ' + l[l.length - 1]);
export const clock = (h, m, s, h12) => (h12 ? `${h % 12 || 12}:${pad(m)}${s ? ':' + pad(s) : ''} ${h < 12 ? 'AM' : 'PM'}` : `${pad(h)}:${pad(m)}${s ? ':' + pad(s) : ''}`);
function runsOf(vals) { const r = []; for (const v of [...vals].sort((a, b) => a - b)) { const l = r[r.length - 1]; if (l && v === l[1] + 1) l[1] = v; else r.push([v, v]); } return r; }
const step = f => (f.items.length === 1 && f.items[0].s > 1 && f.items[0].star && !f.sp.length ? f.items[0].s : 0);
export function describe(c, h12 = false) {
  if (!c.ok) return ''; if (c.reboot) return 'Once each time the computer starts.'; if (c.rate) return `Every ${c.rate.n === 1 ? '' : c.rate.n + ' '}${c.rate.u}${c.rate.n === 1 ? '' : 's'}, counted from the moment the rule is created.`;
  const f = c.f, S = f.sec, secs = S ? [...S.vals].sort((a, b) => a - b) : [0], M = [...f.min.vals].sort((a, b) => a - b), H = [...f.hour.vals].sort((a, b) => a - b), one = secs.length === 1, T = (h, m, s) => clock(h, m, s, h12); let t;
  const span = () => { if (f.hour.full) return ''; const hs = step(f.hour); if (hs && 24 % hs === 0) return M.length === 1 && !f.min.full ? '' : ` during every ${ord(hs)} hour (${and(H.slice(0, 4).map(h => T(h, 0)))}${H.length > 4 ? ' and so on' : ''})`; const r = runsOf(H); return ', ' + and(r.map(([a, b]) => `from ${T(a, M[0], one ? secs[0] : 0)} through ${T(b, M[M.length - 1], 0)}`)); };
  const ms = step(f.min), ss = S ? step(S) : 0;
  if (S && !one) { const lead = S.full ? 'Every second' : ss && 60 % ss === 0 ? `Every ${ss} seconds` : `At seconds ${and(secs.map(String))}`; t = lead + (f.min.full ? '' : ms && 60 % ms === 0 ? ` during every ${ord(ms)} minute` : ` of minute${M.length > 1 ? 's' : ''} ${and(runsOf(M).map(([a, b]) => (a === b ? String(a) : `${a} to ${b}`)))}`) + (f.min.full || f.hour.full ? span() : span()); }
  else {
    const s = secs[0], tail = s ? `, ${s} second${s > 1 ? 's' : ''} after the minute` : '';
    if (f.min.full) t = 'Every minute' + tail + span(); else if (ms && 60 % ms === 0) t = `Every ${ms} minutes` + tail + span();
    else if (f.hour.full) t = M.length === 1 ? (M[0] ? `Every hour, at ${M[0]} minute${M[0] > 1 ? 's' : ''} past` : 'Every hour, on the hour') + tail : `Every hour, at ${and(runsOf(M).length < M.length && M.length > 3 ? runsOf(M).map(([a, b]) => (a === b ? String(a) : `${a} to ${b}`)) : M.map(String))} minutes past` + tail;
    else { const hs = step(f.hour); if (M.length === 1 && hs && 24 % hs === 0 && hs > 1) t = `Every ${hs} hours, at ${and(H.length <= 4 ? H.map(h => T(h, M[0], s)) : [T(H[0], M[0], s), T(H[1], M[0], s)])}${H.length > 4 ? ' and so on' : ''}`; else if (H.length * M.length <= 8) t = 'At ' + and(H.flatMap(h => M.map(m => T(h, m, s)))); else if (M.length === 1) t = `Every hour ${and(runsOf(H).map(([a, b]) => (a === b ? 'at ' + T(a, M[0], s) : `from ${T(a, M[0], s)} through ${T(b, M[0], s)}`)))}`; else t = `At ${and(runsOf(M).map(([a, b]) => (a === b ? String(a) : `${a} to ${b}`)))} minutes past the hour` + tail + span(); }
  }
  const dn = v => DAYS[v], dowT = () => { const v = [...f.dow.vals].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)), p = []; if (v.length) p.push(v.length === 5 && v.every(x => x > 0 && x < 6) ? 'Monday through Friday' : v.length === 2 && v[0] === 6 && v[1] === 0 ? 'Saturday and Sunday' : v.length > 2 && v.every((x, i) => !i || (x + 6) % 7 === ((v[i - 1] + 6) % 7) + 1) ? `${dn(v[0])} through ${dn(v[v.length - 1])}` : and(v.map(dn))); f.dow.sp.forEach(s => p.push(s.t === 'lastd' ? `the last ${dn(s.d)} of the month` : `the ${ord(s.n)} ${dn(s.d)} of the month`)); return and(p); };
  const domT = () => { const p = []; if (f.dom.vals.size) { const ds = step(f.dom), r = runsOf(f.dom.vals); p.push(ds ? `every ${ord(ds)} day of the month, starting on the 1st` : r.length === 1 && r[0][1] > r[0][0] ? `days ${r[0][0]} through ${r[0][1]} of the month` : `the ${and([...f.dom.vals].sort((a, b) => a - b).map(ord))}`); } f.dom.sp.forEach(s => p.push(s.t === 'last' ? (s.off ? `${s.off} day${s.off > 1 ? 's' : ''} before the last day of the month` : 'the last day of the month') : s.t === 'lastw' ? 'the last weekday of the month' : `the weekday nearest to the ${ord(s.d)}`)); return and(p); };
  const freeM = f.dom.full || f.dom.q, freeW = f.dow.full || f.dow.q; let d = ''; const mons = f.mon.full ? '' : (() => { const m = step(f.mon); if (m && 12 % m === 0) return `every ${ord(m)} month (${and([...f.mon.vals].map(x => MONTHS[x - 1]))})`; const r = runsOf(f.mon.vals); return and(r.flatMap(([a, b]) => (b - a > 1 ? [`${MONTHS[a - 1]} through ${MONTHS[b - 1]}`] : range(a, b).map(x => MONTHS[x - 1])))); })();
  if (freeM && freeW) d = /^At/.test(t) || mons ? (mons ? '' : ', every day') : ''; else if (freeM) d = `, on ${dowT()}`; else if (freeW) d = `, on ${domT()}`; else d = c.or ? `, on ${domT()} and also on every ${dowT()}` : `, on ${domT()}, but only when that is a ${dowT().replace(/ and (?=[^ ]*$)/, ' or ')}`;
  if (mons) d += `, in ${mons}`; if (f.year && !f.year.full) d += `, in ${and(runsOf(f.year.vals).slice(0, 6).map(([a, b]) => (a === b ? String(a) : `${a} to ${b}`)))}`; return t + d + '.';
}

// ---- warnings ----
export function warnings(c, { tz = 'UTC', target = '' } = {}) {
  if (!c.ok || c.reboot || c.rate) return []; const f = c.f, w = [], add = (level, t, d) => w.push({ level, t, d });
  if (c.or) add('warn', 'Both day fields are set', 'Standard cron runs when either one matches, not only when both do. This schedule runs on the chosen dates and also on every chosen weekday.');
  if (!c.q && !c.or && f.dom.star !== f.dow.star && ((f.dom.star && !f.dom.full) || (f.dow.star && !f.dow.full))) add('warn', 'A step such as */2 in one day field', 'The classic cron on Linux then needs both day fields to match, as shown here. Some other programs, Kubernetes among them, run when either one matches. Avoid the mix if you can.');
  if (!c.q) for (const k in f) for (const i of f[k].items) if (i.open) add('warn', `${i.a}/${i.s} is not read by every cron`, `Write ${i.a}-${k === 'dow' ? 6 : F[k].max}/${i.s} instead. It means the same and works everywhere.`);
  const uneven = (k, n, unit, whole) => { const s = f[k] && step(f[k]); if (s && n % s) { const last = Math.floor((n - 1) / s) * s; add('warn', `*/${s} is not even`, `${whole === 'month' ? `It counts again from the 1st of each month, so the gap at the month end is shorter.` : `It counts again from 0 each ${whole}, so the gap from ${unit} ${last} to the next ${whole} is ${n - last}, not ${s}.`}`); } };
  uneven('sec', 60, 'second', 'minute'); uneven('min', 60, 'minute', 'hour'); uneven('hour', 24, 'hour', 'day'); { const s = step(f.dom); if (s && s < 31) uneven('dom', 1e9 + 7, 'day', 'month'); }
  for (const k in f) if (f[k].big) add('warn', `Step ${f[k].big} is larger than the field`, `It matches only the first value of ${F[k].n.toLowerCase()}, so it does not mean every ${f[k].big}.`);
  const dom = [...f.dom.vals], max = Math.max(0, ...[...f.mon.vals].map(m => (m === 2 ? 29 : dim(2023, m)))); if (dom.length && !c.or && !f.dom.full) { const lo = Math.min(...dom); if (lo > max) add('err', 'This never runs', `No chosen month has a day ${lo}.`); else if (lo === 29 && f.mon.vals.size === 1 && f.mon.vals.has(2)) add('warn', 'Only in leap years', 'February 29 comes once in four years.'); else if (lo > 28 && [...f.mon.vals].some(m => (m === 2 ? 28 : dim(2023, m)) < lo)) add('warn', `Not every month has a day ${lo}`, `Months without it are skipped. ${c.q ? 'Use L for the last day of the month.' : 'For the last day of the month, run the job on days 28 to 31 and let the script check if tomorrow is the 1st.'}`); }
  const perHour = f.min.vals.size * (f.sec ? f.sec.vals.size : 1); if (perHour >= 60) add('info', f.sec && f.sec.vals.size > 1 ? 'Runs more than once a minute' : 'Runs every minute', 'If one run can take longer than that, runs can overlap. A lock such as flock prevents it.');
  if (target === 'github') { if (f.min.full || (step(f.min) && step(f.min) < 5) || minGap(f.min.vals) < 5) add('warn', 'GitHub runs schedules at most every 5 minutes', 'Shorter intervals are not honored.'); if (f.min.vals.has(0) && f.min.vals.size === 1) add('info', 'The start of the hour is busy on GitHub', 'Scheduled jobs can be delayed or dropped when load is high. A minute such as 17 is a safer choice.'); }
  if ((target === 'github' || target === 'aws') && tz !== 'UTC') add('warn', target === 'github' ? 'Check the time zone' : 'EventBridge rules use UTC', target === 'github' ? 'GitHub uses UTC unless the workflow has a timezone line under the cron line. The GitHub Actions output below includes it.' : 'EventBridge scheduled rules read the expression in UTC. EventBridge Scheduler has its own time zone setting.');
  if (c.fmt === 'aws' && f.year && !f.year.full && Math.min(...f.year.vals) < 1970) add('warn', 'Year out of range', ''); return w;
}
const minGap = v => { const a = [...v].sort((x, y) => x - y); if (a.length < 2) return 60; let g = 60 - a[a.length - 1] + a[0]; for (let i = 1; i < a.length; i++) g = Math.min(g, a[i] - a[i - 1]); return g; };

// ---- conversion ----
function writeField(f, to) { // same values in another dialect's spelling
  if (f.k !== 'dow') return f.raw === '?' ? '*' : f.raw.toUpperCase(); const q = to.q, name = v => (q ? v + 1 : v); if (f.full) return '*';
  return runsOf(f.vals).map(([a, b]) => (b - a > 1 ? `${name(a)}-${name(b)}` : range(a, b).map(name).join(','))).join(',');
}
export function convert(c, to) {
  const T = FORMATS[to]; if (!c.ok) return { ok: false, why: 'Fix the expression first.' }; if (c.reboot) return { ok: false, why: '@reboot exists only in crontab files.' };
  if (c.rate) { const { n, u } = c.rate, m = u === 'minute' ? n : u === 'hour' ? n * 60 : n * 1440; if (to === 'aws') return { ok: true, list: [c.text] }; let s; if (m < 60 && 60 % m === 0) s = `${m === 1 ? '*' : '*/' + m} * * * *`; else if (m % 60 === 0 && m < 1440 && 1440 % m === 0) s = `0 ${m === 60 ? '*' : '*/' + m / 60} * * *`; else if (m === 1440) s = '0 0 * * *'; else return { ok: false, why: 'A cron expression cannot count this interval, because it starts again every hour, day or month.' }; const r = convert(parseCron(s), to); return { ...r, notes: ['A rate counts from the moment it is created. Cron follows the clock.', ...(r.notes || [])] }; }
  const f = c.f, notes = [], sp = [...f.dom.sp, ...f.dow.sp]; let sec = '0', year = '';
  if (f.sec) { if (T.f.includes('sec')) sec = f.sec.raw; else { if (f.sec.vals.size > 1) return { ok: false, why: `${T.t.split(',')[0]} cannot run more than once a minute.` }; const s = [...f.sec.vals][0]; if (s) notes.push(`The start at second ${s} is lost. It runs at the start of the minute.`); } }
  if (f.year && !f.year.full) { if (T.f.includes('year')) year = f.year.raw; else return { ok: false, why: `${T.t.split(',')[0]} has no year field.` }; }
  if (sp.length && !T.q) return { ok: false, why: `${T.t.split(',')[0]} has no L, W or #. Run the job every day that could match and let the script check the date.` };
  if (T.q && !c.q && !c.or && !f.dom.full && !f.dow.full) return { ok: false, why: `${T.t.split(',')[0]} cannot ask for a date and a weekday together.` };
  const mk = (dom, dow) => T.f.map(k => (k === 'sec' ? sec : k === 'dom' ? dom : k === 'dow' ? dow : k === 'year' ? year || (to === 'aws' ? '*' : '') : f[k].raw.toUpperCase())).filter(Boolean).join(' ');
  const wrap = s => (to === 'aws' ? `cron(${s})` : s), dom = c.q ? (f.dom.q ? '*' : f.dom.raw.toUpperCase()) : f.dom.raw, dowRaw = c.q === !!T.q ? f.dow.raw.toUpperCase() : writeField(f.dow, T), clean = s => (s === '?' ? '*' : s);
  const over = ['sec', 'min', 'hour', 'mon'].some(k => f[k] && f[k].items.some(i => i.wrap)); if (over && !T.q) { for (const k of ['sec', 'min', 'hour', 'mon', 'dom']) if (f[k] && f[k].items.some(i => i.wrap)) return { ok: false, why: `The range ${f[k].raw} passes the end of the field. Split it in two first, as in 22-23,0-4.` }; }
  if (!T.q) return { ok: true, list: [wrap(mk(clean(dom), clean(dowRaw)))], notes };
  if (c.q) return { ok: true, list: [wrap(mk(f.dom.raw.toUpperCase(), f.dow.raw.toUpperCase()))], notes }; if (c.or) return { ok: true, list: [wrap(mk(dom, '?')), wrap(mk('?', dowRaw))], notes: [...notes, 'Two schedules are needed, because this format cannot combine a date with a weekday. On a day that matches both, the job runs twice.'] };
  return { ok: true, list: [wrap(f.dow.full ? mk(dom, '?') : mk('?', dowRaw))], notes };
}

// ---- ready-made configuration ----
const sq = s => "'" + String(s).replace(/'/g, "'\\''") + "'", yq = s => "'" + String(s).replace(/'/g, "''") + "'";
export function crontabLine(expr, o) { // % ends a crontab command unless it is escaped
  let cmd = o.cmd.trim().replace(/\r?\n/g, ' ') || '/path/to/command'; if (o.flock) cmd = `flock -n /tmp/${(o.name || 'job').replace(/[^\w.-]/g, '-')}.lock sh -c ${sq(cmd)}`; if (o.log === 'file') cmd += ` >> ${/^[\w./~$%+-]+$/.test(o.file) ? o.file : sq(o.file || '/var/log/job.log')} 2>&1`; if (o.log === 'none') cmd += ' > /dev/null 2>&1'; return `${expr} ${cmd.replace(/(?<!\\)%/g, '\\%')}`;
}
export function toSystemd(c, tz) {
  if (!c.ok || c.rate || c.reboot) return { ok: false, why: c.reboot ? 'Use OnBootSec=1min in the [Timer] section instead.' : 'Use OnUnitActiveSec in the [Timer] section for a plain interval.' }; const f = c.f; if (f.dom.sp.some(s => s.t !== 'last') || f.dow.sp.length) return { ok: false, why: 'systemd has no nearest weekday or first Monday of the month in one expression.' };
  const nums = (g, wide) => { if (g.full || g.q) return '*'; const s = step(g); if (s && g.k !== 'dom' && g.k !== 'mon') return `${pad(0)}/${s}`; if (g.sp.length) return null; return runsOf(g.vals).map(([a, b]) => (b - a > 1 ? `${pad(a)}..${pad(b)}` : range(a, b).map(pad).join(','))).join(','); };
  const time = `${nums(f.hour)}:${nums(f.min)}:${f.sec ? nums(f.sec) : '00'}`, y = f.year && !f.year.full ? runsOf(f.year.vals).map(([a, b]) => (a === b ? a : `${a}..${b}`)).join(',') : '*', D3 = v => DAYS[v].slice(0, 3), order = [...f.dow.vals].map(v => (v + 6) % 7), dow = f.dow.full || f.dow.q ? '' : runsOf(order).map(([a, b]) => (b - a > 1 ? `${D3((a + 1) % 7)}..${D3((b + 1) % 7)}` : range(a, b).map(v => D3((v + 1) % 7)).join(','))).join(',') + ' ', z = tz ? ' ' + tz : ''; const dates = f.dom.sp.length ? f.dom.sp.map(s => `${y}-${nums(f.mon)}~${pad(s.off + 1)}`).concat(f.dom.vals.size ? [`${y}-${nums(f.mon)}-${nums({ ...f.dom, sp: [] })}`] : []) : [`${y}-${nums(f.mon)}-${nums(f.dom)}`];
  if (c.or) return { ok: true, list: [`${dates[0]} ${time}${z}`, `${dow}${y}-${nums(f.mon)}-* ${time}${z}`] }; return { ok: true, list: dates.map(d => `${dow}${d} ${time}${z}`) };
}
export function outputs(c, o) { // { cmd, tz, name }
  const std = convert(c, 'std'), sec = convert(c, 'sec'), tz = o.tz || 'UTC', cmd = (o.cmd || '').trim() || '/path/to/command', name = (o.name || 'my-job').toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 52).replace(/-+$/, '') || 'my-job', one = r => (r.ok ? r.list : []), S = one(std), js = s => JSON.stringify(s).replace(/\u2028|\u2029/g, m => '\\u' + m.charCodeAt(0).toString(16)), r = {};
  r.k8s = std.ok ? { code: `apiVersion: batch/v1\nkind: CronJob\nmetadata:\n  name: ${name}\nspec:\n  schedule: ${yq(S[0])}\n  timeZone: ${yq(tz)}\n  concurrencyPolicy: Forbid\n  jobTemplate:\n    spec:\n      template:\n        spec:\n          restartPolicy: OnFailure\n          containers:\n            - name: ${name}\n              image: busybox:1.36\n              command: ["/bin/sh", "-c", ${js(cmd)}]\n`, note: 'timeZone needs Kubernetes 1.27 or later. Without it the cluster\u2019s own zone is used, usually UTC. Forbid skips a run while the last one is still going.' } : { why: std.why };
  r.github = std.ok ? { code: `name: ${name}\non:\n  schedule:\n${S.map(x => `    - cron: ${yq(x)}\n      timezone: ${yq(tz)}`).join('\n')}\n  workflow_dispatch:\n\njobs:\n  run:\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@v4\n      - run: |\n${cmd.split(/\r?\n/).map(l => '          ' + l).join('\n')}\n`, note: 'GitHub runs schedules from the default branch, at most every 5 minutes, and they can start late when it is busy.' } : { why: std.why };
  const php = s => "'" + s.replace(/[\\']/g, '\\$&') + "'"; r.laravel = std.ok ? { code: `<?php\n// routes/console.php\n\nuse Illuminate\\Support\\Facades\\Schedule;\n\n${S.map(x => `Schedule::exec(${php(cmd)})\n    ->cron(${php(x)})\n    ->timezone(${php(tz)})\n    ->withoutOverlapping();`).join('\n\n')}\n`, note: 'For Laravel 11 and later. The server still needs one crontab line that runs php artisan schedule:run every minute.' } : { why: std.why };
  r.node = sec.ok ? { code: `import cron from 'node-cron';\nimport { exec } from 'node:child_process';\n\n${one(sec).map(x => `cron.schedule(${js(f0(x))}, () => {\n  exec(${js(cmd)}, (error, stdout, stderr) => {\n    if (error) console.error(stderr || error.message);\n    else console.log(stdout);\n  });\n}, { timezone: ${js(tz)} });`).join('\n\n')}\n`, note: 'Uses the node-cron package. It runs only while this Node process is running.' } : { why: sec.why }; function f0(x) { return x.replace(/^0 /, ''); }
  const sd = toSystemd(c, tz); r.systemd = sd.ok ? { code: `# /etc/systemd/system/${name}.timer\n[Unit]\nDescription=Timer for ${name}\n\n[Timer]\n${sd.list.map(x => 'OnCalendar=' + x).join('\n')}\nPersistent=true\n\n[Install]\nWantedBy=timers.target\n\n# /etc/systemd/system/${name}.service\n[Unit]\nDescription=${name}\n\n[Service]\nType=oneshot\nExecStart=/bin/sh -c ${'"' + cmd.replace(/\r?\n/g, ' ').replace(/[\\"]/g, '\\$&').replace(/%/g, '%%').replace(/\$/g, '$$$$') + '"'}\n`, note: `Start it with systemctl enable --now ${name}.timer. Persistent=true runs a missed job once after the computer was off. Check the times with systemd-analyze calendar.` } : { why: sd.why };
  return r;
}

// ---- a whole crontab file ----
export function readCrontab(text, system) {
  const env = {}; return text.split(/\r?\n/).map((raw, i) => {
    const line = i + 1, s = raw.trim(); if (!s) return null; if (s[0] === '#') { const x = s.replace(/^#+\s*/, ''), p = /^((\S+\s+){5})\S/.exec(x); return { line, kind: 'comment', text: x, off: !!(p && parseCron(p[1]).ok && /[\d*]/.test(x[0])) }; }
    let m = /^([A-Za-z_]\w*)\s*=\s*(.*)$/.exec(s); if (m) { const v = m[2].replace(/^(["'])(.*)\1$/, '$2'); env[m[1]] = v; return { line, kind: 'env', name: m[1], value: v, text: m[1] === 'MAILTO' ? (v ? 'Output of the jobs below is mailed to this address.' : 'Output of the jobs below is not mailed.') : m[1] === 'PATH' ? 'Where the jobs below look for programs.' : m[1] === 'SHELL' ? 'The shell that runs the jobs below.' : /^(CRON_TZ|TZ)$/.test(m[1]) ? 'Time zone. CRON_TZ is read by some cron versions only, so check the manual of yours.' : 'A variable for the jobs below.' }; }
    m = s[0] === '@' ? /^(@\w+)\s*(.*)$/.exec(s) : /^((?:\S+\s+){4}\S+)\s*(.*)$/.exec(s); if (!m) return { line, kind: 'bad', text: s, error: 'This line does not have five time fields and a command.' }; let rest = m[2], user = ''; if (system) { const u = /^(\S+)\s+(.*)$/.exec(rest); if (u) { user = u[1]; rest = u[2]; } } const c = parseCron(m[1]); if (!c.ok) return { line, kind: 'bad', text: s, error: c.error };
    const notes = []; if (!rest) notes.push('There is no command after the time.'); if (/(?<!\\)%/.test(rest)) notes.push('A % that is not written as \\% ends the command here. The rest is sent to it as input.'); if (rest && !/^[/~.]|^(cd|sh|bash|flock|test|\[|if|for|export|\(|curl|php|python3?|node|perl|ruby|env)\b|\//.test(rest)) notes.push('The program is written without a full path. Cron has a short PATH, so it may not be found.'); if (rest && !/[>|]/.test(rest) && env.MAILTO === undefined) notes.push('Its output is not saved. Add >> file 2>&1 to keep it.'); return { line, kind: 'job', expr: m[1].replace(/\s+/g, ' '), c, user, cmd: rest, notes, tz: env.CRON_TZ || '' };
  }).filter(Boolean);
}
export const EXAMPLES = [['*/15 * * * *', 'Every 15 minutes'], ['0 * * * *', 'Every hour'], ['0 9 * * 1-5', 'Weekdays at 9:00'], ['30 2 * * *', 'Every night at 2:30'], ['0 0 * * 0', 'Sundays at midnight'], ['0 0 1 * *', 'First of the month'], ['0 */6 * * *', 'Every 6 hours'], ['0 8,12,18 * * *', 'Three times a day'], ['0 0 1 1,4,7,10 *', 'Every quarter'], ['*/5 9-17 * * 1-5', 'Every 5 minutes in office hours']];
