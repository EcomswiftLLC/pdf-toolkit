// Certificate maker: wording per type, placeholders, lists of people and numbering.
import { parseCSV } from './lib.js';

export const MAX = 500;
export const TYPES = [
  { v: 'completion', t: 'Completion', design: 'lace', w: { title: 'Certificate of Completion', lead: 'This certificate is presented to', recipient: 'Marguerite Okonkwo', body: 'for completing {course}', issuer: 'Hollow Lane Flower School', values: { course: 'Introduction to Flower Arranging' }, n1: 'Ines Calloway', r1: 'Course teacher', n2: 'Theo Marsh', r2: 'Director' }, seal: { top: 'HOLLOW LANE', bottom: 'FLOWER SCHOOL' } },
  { v: 'achievement', t: 'Achievement', design: 'medallion', w: { title: 'Certificate of Achievement', lead: 'Proudly presented to', recipient: 'Daniel Reyes', body: 'in recognition of excellent work on {project}', issuer: 'Fern Street Community Club', values: { project: 'the spring exhibition' }, n1: 'Ruth Adler', r1: 'Program lead', n2: '', r2: '' }, seal: { top: 'EXCELLENT WORK', bottom: 'WELL EARNED' } },
  { v: 'appreciation', t: 'Appreciation', design: 'garden', w: { title: 'With Our Thanks', lead: 'This certificate of appreciation is for', recipient: 'Samira Haddad', body: 'for the time, care and good humor given to {project}', issuer: 'Riverside Reading Room', values: { project: 'our Saturday story hour' }, n1: 'Owen Whitlock', r1: 'Volunteer coordinator', n2: '', r2: '' }, seal: { top: 'WITH THANKS', bottom: 'FROM ALL OF US' } },
  { v: 'participation', t: 'Participation', design: 'shapes', w: { title: 'Certificate of Participation', lead: 'This is to thank', recipient: 'Jonah Lindqvist', body: 'for taking part in {event}', issuer: 'Northfield Makers Weekend', values: { event: 'the two-day furniture repair workshop' }, n1: 'Petra Novak', r1: 'Event organizer', n2: '', r2: '' }, seal: { top: 'I TOOK PART', bottom: 'NORTHFIELD' } },
  { v: 'employee', t: 'Employee of the month', design: 'spotlight', w: { title: 'Employee of the Month', lead: 'Awarded to', recipient: 'Amara Osei', body: 'for {month}, in recognition of steady, thoughtful work and for making the whole team better', issuer: 'Copper Kettle Bakery', values: { month: 'December 2026' }, n1: 'Lucas Brandt', r1: 'Manager', n2: '', r2: '' }, seal: { top: 'TEAM FAVORITE', bottom: 'OF THE MONTH' } },
  { v: 'training', t: 'Training or course', design: 'band', w: { title: 'Certificate of Training', lead: 'This is to confirm that', recipient: 'Noor Rahman', body: 'attended {hours} hours of training in {course}', issuer: 'Tidewater Skills Studio', values: { hours: '12', course: 'food safety for small kitchens' }, n1: 'Grace Lindholm', r1: 'Trainer', n2: 'Marco Bellini', r2: 'Studio owner' }, seal: { top: 'TRAINING DAY', bottom: 'TIDEWATER' } },
  { v: 'sports', t: 'Sports', design: 'pitch', w: { title: 'Player of the Season', lead: 'This award goes to', recipient: 'Maya Fitzgerald', body: 'for {achievement} with the {team}', issuer: 'Harbor Road Youth Soccer', values: { achievement: '14 goals and never missing a practice', team: 'Under 12s' }, n1: 'Coach Ben Ferrara', r1: 'Head coach', n2: '', r2: '' }, seal: { top: 'TEAM SPIRIT', bottom: 'SEASON 2026' } },
  { v: 'kids', t: 'Kids’ award', design: 'pencils', w: { title: 'Super Star Award', lead: 'Hooray for', recipient: 'Leo Mbeki', body: 'for being kind, curious and brave in {place}', issuer: 'Sunflower Class', values: { place: 'the school garden' }, n1: 'Miss Okafor', r1: 'Class teacher', n2: '', r2: '' }, seal: { top: 'SUPER STAR', bottom: 'WELL DONE' } },
];
export const typeOf = v => TYPES.find(t => t.v === v) || TYPES[0];

// ---- dates
export const DATES = [{ v: 'long', t: 'December 24, 2026' }, { v: 'dmy', t: '24 December 2026' }, { v: 'words', t: 'the 24th day of December, 2026' }, { v: 'us', t: '12/24/2026' }, { v: 'iso', t: '2026-12-24' }];
const nth = n => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
export function dateOf(v, style) { // text that is not a plain date stays as it was typed
  const m = /^(\d{4})-(\d\d?)-(\d\d?)$/.exec(String(v || '').trim()); if (!m) return String(v || '').trim(); const d = new Date(+m[1], m[2] - 1, +m[3]); if (d.getMonth() !== m[2] - 1) return v; const mon = d.toLocaleDateString('en-US', { month: 'long' }), p = n => String(n).padStart(2, '0');
  return style === 'dmy' ? `${d.getDate()} ${mon} ${m[1]}` : style === 'words' ? `the ${nth(d.getDate())} day of ${mon}, ${m[1]}` : style === 'us' ? `${p(d.getMonth() + 1)}/${p(d.getDate())}/${m[1]}` : style === 'iso' ? `${m[1]}-${p(d.getMonth() + 1)}-${p(d.getDate())}` : `${mon} ${d.getDate()}, ${m[1]}`;
}
export const today = () => { const d = new Date(), p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };

// ---- placeholders
const RX = /\{\s*([^{}\n]{1,40}?)\s*\}/g; export const keyOf = t => t.trim().toLowerCase().replace(/\s+/g, ' ');
const BUILT = ['name', 'date', 'number', 'issuer'];
export const TEXTS = ['title', 'lead', 'body', 'link'];
export const placeholders = s => [...new Set(TEXTS.flatMap(k => [...String(s[k] || '').matchAll(RX)].map(m => keyOf(m[1]))))];
export const ownPlaceholders = s => placeholders(s).filter(k => !BUILT.includes(k));
export const fillIn = (t, rec) => String(t || '').replace(RX, (_, k) => rec[keyOf(k)] ?? '').replace(/[ \t]{2,}/g, ' ').replace(/ +([,.;!?])/g, '$1').trim();

// ---- list
const HEAD = /^(full |first |last |student |recipient |participant |employee |player |course |event |certificate )?(name|names|student|recipient|participant|attendee|employee|player|course|class|date|number|no\.?|id|hours|email|title|event|project|team|month|score|grade|place|achievement|surname)$/i;
export const looksLikeHeader = rows => rows.length > 0 && rows[0].some(c => HEAD.test(c.trim()));
const rowsOf = text => parseCSV(text).map(r => r.map(c => c.replace(/\s+/g, ' ').trim()));
let memo = {};
export function table(s) { // -> { cols: [names], rows: [[...]] }
  if (memo.t === s.list && memo.h === s.header) return memo.v; const all = s.list.trim() ? rowsOf(s.list) : [], w = Math.max(0, ...all.map(r => r.length)), head = s.header === 'auto' ? looksLikeHeader(all) : s.header === 'yes', seen = {};
  const cols = Array.from({ length: w }, (_, i) => { let n = (head && all[0][i]) || (w === 1 ? 'Name' : `Column ${i + 1}`); const k = n.toLowerCase(); seen[k] = (seen[k] || 0) + 1; if (seen[k] > 1) n += ` ${seen[k]}`; return n; });
  const v = { cols, head, rows: (head ? all.slice(1) : all).filter(r => r.some(Boolean)) }; memo = { t: s.list, h: s.header, v }; return v;
}
const ALIAS = { name: /^(full |student |recipient |participant |employee |player |attendee )?names?$|^(student|recipient|participant|employee|player|attendee)s?$/i, date: /date|^completed$|^completion$/i, number: /^(certificate )?(number|no\.?|#|id)$/i, course: /course|class|training|subject/i };
// which column feeds a placeholder: the choice made by hand, or the column whose name matches
export function columnFor(s, key, cols) { const own = s.map[key]; if (own === '-') return -1; if (own !== undefined) { const i = cols.indexOf(own); if (i >= 0) return i; } let i = cols.findIndex(c => keyOf(c) === key); if (i < 0 && ALIAS[key]) i = cols.findIndex(c => ALIAS[key].test(c.trim())); if (i < 0 && key === 'name' && cols.length) i = 0; return i; }
export const numberOf = (s, i) => `${s.prefix}${String(Math.max(0, Math.round(+s.start || 0)) + i).padStart(Math.min(8, Math.max(1, +s.digits || 1)), '0')}`;
export function records(s) { // one filled record per certificate
  const base = { ...Object.fromEntries(ownPlaceholders(s).map(k => [k, s.values[k] || ''])), date: dateOf(s.date, s.dateStyle), issuer: s.issuer, name: s.recipient }, { cols, rows } = table(s);
  if (!rows.length) return [{ ...base, number: s.showNumber ? numberOf(s, 0) : '' }]; const keys = [...new Set(['name', 'date', 'number', ...ownPlaceholders(s)])], at = Object.fromEntries(keys.map(k => [k, columnFor(s, k, cols)]));
  return rows.slice(0, MAX).map((r, i) => { const o = { ...base, number: s.showNumber ? numberOf(s, i) : '', row: r }; for (const k of keys) if (at[k] >= 0) { const v = r[at[k]] || ''; o[k] = k === 'date' ? dateOf(v, s.dateStyle) || o.date : v || (k === 'name' ? '' : k === 'number' ? o.number : o[k]); if (k === 'number' && !s.showNumber) o.number = v; } return o; });
}
const fold = t => t.normalize('NFKC').toLocaleLowerCase().replace(/\s+/g, ' ').trim();
export function repeats(recs) { // -> Map index -> index of the first one with the same name or number
  const names = new Map(), nums = new Map(), out = new Map(); recs.forEach((r, i) => { const n = fold(r.name || ''), q = fold(r.number || ''); if (n && names.has(n)) out.set(i, { k: 'name', of: names.get(n) }); else if (n) names.set(n, i); if (q && nums.has(q)) out.set(i, { k: 'number', of: nums.get(q) }); else if (q) nums.set(q, i); }); return out;
}
