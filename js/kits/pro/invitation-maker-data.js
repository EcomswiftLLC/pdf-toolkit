// Occasions with editable wording, date and time styles, guest names and the calendar file.
import { foldLine, normaliseUrl } from '../qr-core.js';

export const FIELDS = ['host', 'headline', 'names', 'date', 'time', 'venue', 'address', 'details', 'rsvp', 'contact'];
// in: days from today; dow: weekday the sample date falls on (0 Sunday)
const O = (v, t, design, lead, time, end, inDays, dow, w) => ({ v, t, design, lead, time, end, inDays, dow, w });
export const OCCASIONS = [
  O('wedding', 'Wedding', 'arch', 'names', '16:00', '22:00', 170, 6, { host: 'Together with their families', names: 'Clara Whitfield & Julian Moss', headline: 'invite you to celebrate their wedding', venue: 'The Orchard House', address: '14 Mill Lane, Hudson, NY 12534', details: 'Dinner and dancing to follow', rsvp: 'Kindly reply by May 1', contact: 'clara.julian@example.com' }),
  O('save', 'Save the date', 'photoarch', 'names', '', '', 240, 6, { host: 'Save the date for the wedding of', names: 'Priya & Daniel', headline: '', venue: 'Santa Fe, New Mexico', address: '', details: 'Formal invitation to follow', rsvp: '', contact: '' }),
  O('birthday', 'Birthday', 'bigtype', 'headline', '19:00', '23:00', 45, 6, { host: '', headline: 'Maya turns thirty', names: 'Come for dinner, stay for the dancing', venue: 'The Lantern Room', address: '212 Water Street, Portland, OR 97209', details: '', rsvp: 'Tell us if you can make it', contact: '(503) 555-0127' }),
  O('kids', 'Kids’ birthday', 'balloons', 'headline', '14:00', '16:30', 38, 6, { host: 'Hooray!', headline: 'Leo is turning six', names: 'Cake, games and a treasure hunt', venue: 'Maple Park Pavilion', address: '80 Maple Avenue, Madison, WI 53703', details: 'Bring socks for the bouncy castle', rsvp: 'Reply to Leo’s dad, Sam', contact: '(608) 555-0164' }),
  O('baby', 'Baby shower', 'rainbow', 'headline', '13:00', '15:30', 52, 0, { host: 'Please join us for a', headline: 'Baby shower', names: 'in honor of Amelia Hart', venue: 'Rosalind’s garden', address: '6 Fern Court, Asheville, NC 28801', details: 'Bring a favorite picture book for the baby’s first shelf', rsvp: 'Reply to Rosalind', contact: '(828) 555-0119' }),
  O('graduation', 'Graduation', 'grad', 'names', '17:00', '20:00', 150, 6, { host: 'Please join us to celebrate', names: 'Jordan Avery', headline: 'Graduation party', venue: 'The Avery home', address: '31 Birch Road, Ann Arbor, MI 48104', details: 'Barbecue in the backyard, rain or shine', rsvp: 'Reply by text', contact: '(734) 555-0182' }),
  O('house', 'Housewarming', 'door', 'headline', '18:00', '21:00', 24, 5, { host: 'We finally unpacked', headline: 'Housewarming', names: 'Ines and Tom', venue: 'Our new place', address: '47 Juniper Street, Denver, CO 80209', details: 'Drinks, snacks and the full tour', rsvp: 'Let us know you’re coming', contact: 'ines.tom@example.com' }),
  O('dinner', 'Dinner or holiday party', 'evergreen', 'headline', '19:30', '23:00', 30, 5, { host: 'You are invited to our', headline: 'Winter supper', names: 'with Ana and Theo', venue: 'Long Table Studio', address: '9 Harbor Row, Boston, MA 02110', details: 'Three courses, one long table', rsvp: 'Please tell us about any food allergies', contact: 'ana@example.com' }),
  O('business', 'Business event', 'modern', 'headline', '09:30', '16:00', 60, 4, { host: 'Northfield Partners presents', headline: 'The small shop summit', names: 'A day of talks for independent retailers', venue: 'Foundry Hall, second floor', address: '500 Canal Street, Chicago, IL 60607', details: 'Coffee and lunch included', rsvp: 'Register by the 10th', contact: 'events@example.com' }),
];
export const occasionOf = v => OCCASIONS.find(o => o.v === v) || OCCASIONS[0];
const pad = n => String(n).padStart(2, '0');
export const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export function sampleDate(o, from = new Date()) { const d = new Date(from.getFullYear(), from.getMonth(), from.getDate() + o.inDays); while (d.getDay() !== o.dow) d.setDate(d.getDate() + 1); return iso(d); }

// ---------------------------------------------------------------- dates
const ONES = ['', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth', 'eleventh', 'twelfth', 'thirteenth', 'fourteenth', 'fifteenth', 'sixteenth', 'seventeenth', 'eighteenth', 'nineteenth', 'twentieth'];
const dayWord = n => (n <= 20 ? ONES[n] : n === 30 ? 'thirtieth' : (n < 30 ? 'twenty-' : 'thirty-') + ONES[n % 10]);
const NUM = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'], TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
const small = n => (n < 20 ? NUM[n] : TENS[Math.floor(n / 10)] + (n % 10 ? '-' + NUM[n % 10] : ''));
const yearWord = y => (y >= 2000 && y < 2100 ? 'two thousand' + (y % 100 ? ' ' + small(y % 100) : '') : String(y));
export const parseDate = s => { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(s || ''); if (!m) return null; const d = new Date(+m[1], +m[2] - 1, +m[3]); return d.getMonth() === +m[2] - 1 && +m[1] > 1900 ? d : null; };
const F = (d, o) => new Intl.DateTimeFormat('en-US', o).format(d);
export const DATE_STYLES = [
  { v: 'design', t: 'As the design shows it' }, { v: 'long', t: 'Saturday, June 12, 2027' }, { v: 'noyear', t: 'Saturday, June 12' }, { v: 'day', t: '12 June 2027' }, { v: 'words', t: 'Saturday, the twelfth of June' }, { v: 'formal', t: 'All words, with the year' }, { v: 'us', t: '06/12/2027' }, { v: 'own', t: 'Type it myself' },
];
export function dateText(s) {
  if (s.dateStyle === 'own') return (s.dateOwn || '').trim(); const d = parseDate(s.date); if (!d) return ''; const wd = F(d, { weekday: 'long' }), mo = F(d, { month: 'long' }), n = d.getDate(), y = d.getFullYear();
  return { noyear: `${wd}, ${mo} ${n}`, day: `${n} ${mo} ${y}`, words: `${wd}, the ${dayWord(n)} of ${mo}`, formal: `${wd}, the ${dayWord(n)} of ${mo}, ${yearWord(y)}`, us: `${pad(d.getMonth() + 1)}/${pad(n)}/${y}` }[s.dateStyle] || `${wd}, ${mo} ${n}, ${y}`;
}
export const TIME_STYLES = [{ v: '12', t: '6:00 PM' }, { v: '24', t: '18:00' }, { v: 'words', t: 'six o’clock in the evening' }];
function oneTime(t, style) {
  const m = /^(\d\d):(\d\d)/.exec(t || ''); if (!m) return ''; const hr = +m[1], mi = +m[2], h12 = hr % 12 || 12;
  if (style === '24') return `${pad(hr)}:${pad(mi)}`; if (style !== 'words') return `${h12}:${pad(mi)} ${hr < 12 ? 'AM' : 'PM'}`;
  if (hr === 12 && !mi) return 'noon'; if (hr === 0 && !mi) return 'midnight'; const part = hr < 12 ? 'in the morning' : hr < 17 ? 'in the afternoon' : 'in the evening';
  return `${mi === 0 ? `${NUM[h12]} o’clock` : mi === 30 ? `half past ${NUM[h12]}` : mi === 15 ? `quarter past ${NUM[h12]}` : mi === 45 ? `quarter to ${NUM[h12 % 12 + 1]}` : `${NUM[h12]} ${mi < 10 ? 'oh ' : ''}${small(mi)}`} ${part}`;
}
export function timeText(s) { const a = oneTime(s.time, s.timeStyle), b = a && oneTime(s.end, s.timeStyle); return b ? (s.timeStyle === 'words' ? `${a} until ${b}` : `${a} to ${b}`) : a; }
export function dateParts(s) { const d = parseDate(s.date); if (!d || s.dateStyle !== 'design') return null; return { wd: F(d, { weekday: 'long' }), mo: F(d, { month: 'long' }), mon: F(d, { month: 'short' }), day: String(d.getDate()), year: String(d.getFullYear()), a: oneTime(s.time, s.timeStyle), b: oneTime(s.end, s.timeStyle) }; }

// ---------------------------------------------------------------- everything a design needs, hidden fields left out
export function content(s, guest = '') {
  const g = k => (s.hide.includes(k) ? '' : (s[k] || '').trim()), lead = s.lead === 'auto' ? occasionOf(s.occasion).lead : s.lead, other = lead === 'names' ? 'headline' : 'names', first = g(lead) ? lead : other, second = first === lead ? other : lead;
  const showDate = !s.hide.includes('date'), showTime = !s.hide.includes('time'), parts = showDate ? dateParts(s) : null; if (parts && !showTime) parts.a = parts.b = '';
  return { host: g('host'), lead: { role: first, t: g(first) }, sub: { role: second, t: g(second) }, date: showDate ? dateText(s) : '', time: showTime ? timeText(s) : '', parts, venue: g('venue'), address: g('address'), details: g('details'), rsvp: g('rsvp'), contact: g('contact'), guest: guest && s.guestLine ? s.guestLine.replace(/\{guest\}/gi, guest) : '', year: parseDate(s.date) && showDate ? String(parseDate(s.date).getFullYear()) : '' };
}
export function linkOf(s) { // -> { text, error }
  if (s.qr === 'map') { const a = [s.venue, s.address].map(t => t.trim()).filter(Boolean).join(', '); return a ? { text: 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(s.address.trim() || a) } : { text: '', error: 'Add an address so the QR code has a place to open.' }; }
  if (s.qr !== 'link') return { text: '' }; const u = normaliseUrl(s.link); if (!s.link.trim()) return { text: '', error: 'Add the web address the QR code should open.' }; if (u.error || !/\.[^.\s]{2,}/.test(s.link)) return { text: '', error: u.error || 'Check the QR code link, for example www.example.com/rsvp.' }; return { text: u.text };
}
export const GUEST_MAX = 150;
export const guestsOf = text => [...new Set(String(text || '').split(/\r?\n/).map(t => t.replace(/[\t;]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 70)).filter(Boolean))];

// ---------------------------------------------------------------- calendar file. Floating local time: 6 PM stays 6 PM on every device.
export function icsText(s, uid = 'event') {
  const d = parseDate(s.date); if (!d) return ''; const esc = t => t.replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/;/g, '\\;').replace(/,/g, '\\,'), day = x => iso(x).replace(/-/g, ''), plus = n => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n), T = t => t.replace(':', '') + '00', c = content({ ...s, hide: s.hide.filter(k => k === 'details' || k === 'rsvp' || k === 'contact') }), url = linkOf(s), now = new Date();
  const title = c.sub.role === 'names' && c.sub.t && c.sub.t.length < 26 ? `${c.lead.t}, ${c.sub.t}` : c.lead.role === 'names' ? (c.sub.t && c.sub.t.length < 26 && !/^[a-z]/.test(c.sub.t) ? `${c.lead.t}: ${c.sub.t}` : `${occasionOf(s.occasion).t}: ${c.lead.t}`) : c.lead.t, L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Invitation Maker//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'BEGIN:VEVENT', `UID:${uid}-${day(d)}@invitation-maker.invalid`, `DTSTAMP:${now.toISOString().replace(/[-:]/g, '').slice(0, 15)}Z`];
  if (s.time) { L.push(`DTSTART:${day(d)}T${T(s.time)}`); if (s.end && s.end !== s.time) L.push(`DTEND:${day(s.end < s.time ? plus(1) : d)}T${T(s.end)}`); } else L.push(`DTSTART;VALUE=DATE:${day(d)}`, `DTEND;VALUE=DATE:${day(plus(1))}`);
  L.push(`SUMMARY:${esc((title || 'Event').replace(/\s+/g, ' '))}`); const loc = [c.venue, c.address].filter(Boolean).join(', ').replace(/\s*\n\s*/g, ', '), note = [c.details, [c.rsvp, c.contact].filter(Boolean).join(': ')].filter(Boolean).join('\n');
  if (loc) L.push(`LOCATION:${esc(loc)}`); if (note) L.push(`DESCRIPTION:${esc(note)}`); if (s.qr === 'link' && url.text) L.push(`URL:${url.text}`); L.push('END:VEVENT', 'END:VCALENDAR'); return L.map(foldLine).join('\r\n') + '\r\n';
}
