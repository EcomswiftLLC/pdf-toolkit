// Cookies: read every common export format, check the rules browsers apply, write any format back.
// Cookie: { name, value, domain (no leading dot), hostOnly, path, expires (seconds or null), secure, httpOnly, sameSite: ''|'lax'|'strict'|'none', partitioned, partitionKey?, extra? }
import { jsonCore } from './json-formatter-core.js';
export const DAY = 86400, CAP = 400 * DAY;
const stop = (msg, hint) => { throw Object.assign(new Error(msg), { user: true, hint: hint || '' }); };
export const blank = () => ({ name: '', value: '', domain: '', hostOnly: true, path: '/', expires: null, secure: false, httpOnly: false, sameSite: '', partitioned: false });
const site = v => { const t = String(v == null ? '' : v).toLowerCase().replace(/[\s_-]/g, ''); return t === 'lax' || t === 'strict' ? t : t === 'none' || t === 'norestriction' ? 'none' : ''; };
const yes = v => v === true || v === 1 || /^(true|yes|1|\u2713|\u2714|y)$/i.test(String(v).trim());
export function when(v) { // any written expiry -> seconds or null for a session cookie
  if (v == null || v === '' || v === -1 || v === 0) return null; if (typeof v === 'number') return v < 0 ? null : v > 1e11 ? v / 1000 : v;
  const t = String(v).trim(); if (!t || /^(session|n\/a|-1|0|at end of session)$/i.test(t)) return null; if (/^\d+(\.\d+)?$/.test(t)) return when(Number(t));
  const m = /^(?:[a-z]+, ?)?(\d{1,2})[ -]([a-z]{3})[a-z]*[ -](\d{2,4})[ ,]+(\d{1,2}):(\d{2})(?::(\d{2}))?/i.exec(t);
  if (m) { const mo = 'janfebmaraprmayjunjulaugsepoctnovdec'.indexOf(m[2].toLowerCase()); if (mo >= 0 && mo % 3 === 0) { let y = +m[3]; if (y < 70) y += 2000; else if (y < 100) y += 1900; return Date.UTC(y, mo / 3, +m[1], +m[4], +m[5], +(m[6] || 0)) / 1000; } }
  const d = Date.parse(t); return Number.isNaN(d) ? undefined : d / 1000;
}
const dom = c => { const d = String(c.domain || '').trim(); if (d.startsWith('.')) { c.domain = d.slice(1); c.hostOnly = false; } else c.domain = d; return c; };

// ---- readers ----
const known = new Set(['name', 'value', 'domain', 'hostonly', 'path', 'expires', 'expirationdate', 'expiry', 'maxage', 'max-age', 'secure', 'issecure', 'httponly', 'ishttponly', 'samesite', 'session', 'partitioned', 'partitionkey', 'storeid', 'id', 'size', 'host']);
function fromObject(o) {
  const g = {}; for (const k in o) g[k.toLowerCase()] = o[k]; if (g.name === undefined && g.value === undefined) return null; const c = blank();
  c.name = String(g.name ?? ''); c.value = typeof g.value === 'object' && g.value !== null ? JSON.stringify(g.value) : String(g.value ?? ''); c.domain = String(g.domain ?? g.host ?? ''); if (!c.domain && g.url) { try { c.domain = new URL(g.url).hostname; } catch (e) { /* no address */ } }
  const dot = c.domain.startsWith('.'); c.hostOnly = typeof g.hostonly === 'boolean' ? g.hostonly : !dot; if (dot) c.domain = c.domain.slice(1); c.path = String(g.path ?? '/') || '/';
  const ex = g.expirationdate ?? g.expires ?? g.expiry; c.expires = g.session === true ? null : when(ex); if (c.expires === undefined) { c.expires = null; c.warn = `The expiry ${JSON.stringify(ex)} could not be read.`; } if (ex === undefined && (g.maxage ?? g['max-age']) != null) c.expires = Math.floor(Date.now() / 1000) + Number(g.maxage ?? g['max-age']);
  c.secure = yes(g.secure ?? g.issecure ?? false); c.httpOnly = yes(g.httponly ?? g.ishttponly ?? false); c.sameSite = site(g.samesite);
  const pk = g.partitionkey; if (pk || g.partitioned === true) { c.partitioned = true; if (pk) c.partitionKey = pk; } if (g.storeid != null) c.storeId = g.storeid;
  const extra = {}; let any = false; for (const k in o) if (!known.has(k.toLowerCase()) && k !== 'url' && k !== '__proto__') { extra[k] = o[k]; any = true; } if (any) c.extra = extra; return c;
}
function fromJson(text) {
  const r = jsonCore().process(text, { indent: 0 }); if (!r.ok) stop(`This looks like JSON, but it has a mistake on line ${r.error.line}, column ${r.error.col}. ${r.error.msg}`, r.error.hint + (r.fixable ? ' The JSON Formatter on this site can repair it.' : ''));
  const o = JSON.parse(text.replace(/^\ufeff/, '')); let list = null, format = 'JSON', origins = null;
  if (Array.isArray(o)) list = o; else if (Array.isArray(o.cookies)) { list = o.cookies; if (Array.isArray(o.origins)) { format = 'Playwright storageState'; origins = o.origins; } } else if (Array.isArray(o.data)) list = o.data;
  else if (o.cookies && typeof o.cookies === 'object') list = Object.entries(o.cookies).map(([name, value]) => ({ name, value }));
  else if (o.name !== undefined && o.value !== undefined) list = [o]; else if (o && typeof o === 'object' && Object.values(o).every(v => v === null || typeof v !== 'object')) { list = Object.entries(o).map(([name, value]) => ({ name, value })); format = 'JSON name and value list'; }
  if (!list) stop('This JSON does not hold a list of cookies.', 'Export the cookies again and choose JSON.');
  if (format === 'JSON') { const s = list.find(x => x && typeof x === 'object') || {}; format = 'expirationDate' in s || 'hostOnly' in s || 'storeId' in s ? 'Extension JSON' : 'sourceScheme' in s || 'sameParty' in s || 'size' in s ? 'Puppeteer JSON' : 'JSON'; }
  const cookies = [], skipped = []; list.forEach((x, i) => { const c = x && typeof x === 'object' ? fromObject(x) : null; if (c) cookies.push(c); else skipped.push(`Item ${i + 1} has no name or value.`); }); return { format, cookies, skipped, origins };
}
function fromNetscape(lines) {
  const cookies = [], skipped = []; let spaces = 0;
  lines.forEach((raw, i) => {
    let l = raw, http = false; if (/^\s*#HttpOnly_/i.test(l)) { http = true; l = l.replace(/^\s*#HttpOnly_/i, ''); } else if (/^\s*(#|$)/.test(l)) return;
    let f = l.split('\t'); if (f.length < 6) { const m = /^\s*(\S+)\s+(TRUE|FALSE)\s+(\S+)\s+(TRUE|FALSE)\s+(-?\d+(?:\.\d+)?)\s+(\S+)(?:\s+(.*?))?\s*$/i.exec(l); if (!m) { skipped.push(`Line ${i + 1} does not have the seven fields of a cookies.txt line.`); return; } f = m.slice(1); spaces++; }
    if (!/^(TRUE|FALSE)$/i.test(f[1].trim()) || !/^(TRUE|FALSE)$/i.test(f[3].trim()) || !/^-?\d+(\.\d+)?$/.test(f[4].trim())) { skipped.push(`Line ${i + 1} does not have the seven fields of a cookies.txt line.`); return; }
    const c = blank(); c.domain = f[0].trim(); c.hostOnly = !/^TRUE$/i.test(f[1].trim()); if (c.domain.startsWith('.')) c.domain = c.domain.slice(1); c.path = f[2].trim() || '/'; c.secure = /^TRUE$/i.test(f[3].trim()); c.expires = when(Number(f[4])); c.name = f[5]; c.value = f.slice(6).join('\t'); c.httpOnly = http; cookies.push(c);
  });
  return { format: 'Netscape cookies.txt', cookies, skipped, note: spaces ? 'The tabs in this file were lost, so fields were read by their spaces. Check values that contain spaces.' : '' };
}
export function parseSetCookie(line, now = Date.now()) {
  const segs = line.replace(/^\s*set-cookie\s*:\s*/i, '').split(';'), first = segs.shift(), e = first.indexOf('='), c = blank(); c.path = '';
  c.name = (e < 0 ? '' : first.slice(0, e)).trim(); c.value = (e < 0 ? first : first.slice(e + 1)).trim(); let age = null; const odd = [];
  for (const s of segs) { const q = s.indexOf('='), k = (q < 0 ? s : s.slice(0, q)).trim().toLowerCase(), v = q < 0 ? '' : s.slice(q + 1).trim();
    if (k === 'domain') { if (v) { c.domain = v.replace(/^\./, ''); c.hostOnly = false; } } else if (k === 'path') c.path = v; else if (k === 'expires') { if (age === null) { const w = when(v.replace(/^"|"$/g, '')); if (w === undefined) c.warn = `The expiry ${JSON.stringify(v)} could not be read.`; else c.expires = w; } } else if (k === 'max-age') { if (/^-?\d+$/.test(v)) { age = Number(v); c.expires = age <= 0 ? 1 : Math.floor(now / 1000) + age; } }
    else if (k === 'secure') c.secure = true; else if (k === 'httponly') c.httpOnly = true; else if (k === 'samesite') c.sameSite = site(v); else if (k === 'partitioned') c.partitioned = true; else if (k === 'priority') c.extra = { priority: v }; else if (k) odd.push(s.trim()); }
  if (!c.path || !c.path.startsWith('/')) c.path = '/'; if (odd.length) c.warn = `Not read: ${odd.join('; ')}`; return c;
}
// several Set-Cookie values joined with commas on one line
function splitJoined(line) { const out = []; let start = 0, attr = false; for (let i = 0; i < line.length; i++) { if (line[i] === ';') attr = true; else if (line[i] === ',' && attr && /^\s*[^\s;,=()<>@"/[\]?{}\\]+=/.test(line.slice(i + 1, i + 300))) { out.push(line.slice(start, i)); start = i + 1; attr = false; } } out.push(line.slice(start)); return out.map(x => x.trim()).filter(Boolean); }
export function parseCookieHeader(t) { return t.replace(/^\s*cookie\s*:\s*/i, '').split(';').map(x => x.trim()).filter(Boolean).map(p => { const e = p.indexOf('='), c = blank(); c.name = e < 0 ? '' : p.slice(0, e).trim(); c.value = e < 0 ? p : p.slice(e + 1).trim(); return c; }); }
const DATEISH = /^(session|\d{4}-\d\d-\d\dT[\d:.]+Z?|[a-z]{3}, \d.*|\d{1,2}\/\d{1,2}\/\d{2,4}.*)$/i;
function fromTable(lines) {
  const rows = lines.filter(l => l.trim()).map(l => l.split('\t').map(x => x.trim())); let head = null; if (/^name$/i.test(rows[0][0])) head = rows.shift().map(x => x.toLowerCase());
  const col = (re, i) => { if (!head) return i; return head.findIndex(x => re.test(x)); }, at = { name: col(/^name$/, 0), value: col(/^value$/, 1), domain: col(/^domain$/, 2), path: col(/^path$/, 3), exp: col(/^expires/, 4), http: col(/^httponly$/, 6), sec: col(/^secure$/, 7), same: col(/^samesite$/, 8), part: head ? col(/^partition key/, 0) : 9 };
  const cookies = [], skipped = [];
  rows.forEach((r, i) => { const c = blank(), g = k => (at[k] < 0 ? '' : r[at[k]] || ''); c.name = g('name'); c.value = g('value'); c.domain = g('domain'); c.path = g('path') || '/'; c.hostOnly = true; dom(c); const w = when(g('exp')); if (w === undefined) c.warn = `The expiry ${JSON.stringify(g('exp'))} could not be read.`; else c.expires = w; c.httpOnly = yes(g('http')); c.secure = yes(g('sec')); c.sameSite = site(g('same')); const pk = g('part'); if (/^https?:/.test(pk)) { c.partitioned = true; c.partitionKey = pk; } if (!c.name && !c.value) skipped.push(`Row ${i + 1} is empty.`); else cookies.push(c); });
  return { format: 'DevTools table', cookies, skipped };
}
const shell = s => { let m = /^\$?'((?:[^']|'\\'')*)'/.exec(s); if (m) return m[1].replace(/'\\''/g, "'"); m = /^"((?:\\[^]|[^"\\])*)"/.exec(s); return m ? m[1].replace(/\\(["\\$`])/g, '$1') : /^\S+/.exec(s)[0]; };
// -> { format, cookies, skipped: [text], note?, origins? }
export function parseCookies(raw, now) {
  const text = String(raw || '').replace(/^\ufeff/, ''), t = text.trim(); if (!t) stop('There are no cookies here yet.', 'Paste an export or open a file.');
  const lines = text.split(/\r\n|\n|\r/);
  if (/^[[{]/.test(t)) return fromJson(t);
  if (/^curl\s/i.test(t)) { const flat = t.replace(/\\\r?\n/g, ' '), m = /(?:^|\s)(?:-b|--cookie)(?:\s+|=)/.exec(flat), h = /(?:-H|--header)(?:\s+|=)(?=\$?["']cookie:)/i.exec(flat), x = m || h; if (!x) stop('This curl command sends no cookies.', 'Look for a -b or -H "Cookie: ..." part.'); const cookies = parseCookieHeader(shell(flat.slice(x.index + x[0].length))), u = /https?:\/\/([^/\s"'?:]+)/.exec(flat); if (u) cookies.forEach(c => { c.domain = u[1]; }); return { format: 'curl command', cookies, skipped: [], note: 'A request holds only names and values. The other settings are filled with defaults.' }; }
  if (/^\s*#\s*(Netscape |)HTTP Cookie File/im.test(t) || lines.some(l => /^(#HttpOnly_)?\S+\s+(TRUE|FALSE)\s+\/\S*\s+(TRUE|FALSE)\s+-?\d+/i.test(l.trim()))) return fromNetscape(lines);
  const sets = lines.filter(l => /^\s*set-cookie\s*:/i.test(l)), host = (/^\s*(?:host|:authority)\s*:\s*([^\s:]+)/im.exec(t) || [])[1];
  if (sets.length) return { format: 'Set-Cookie headers', cookies: sets.flatMap(splitJoined).map(x => parseSetCookie(x, now)), skipped: [] };
  const ck = lines.filter(l => /^\s*cookie\s*:/i.test(l)); if (ck.length) { const cookies = ck.flatMap(parseCookieHeader); if (host) cookies.forEach(c => { c.domain = host; }); return { format: 'Cookie header', cookies, skipped: [], note: 'A Cookie header holds only names and values. The other settings are filled with defaults.' }; }
  if (lines.some(l => { const f = l.split('\t'); return f.length >= 5 && (/^name$/i.test(f[0].trim()) || DATEISH.test(f[4].trim())); })) return fromTable(lines);
  const full = lines.map(l => l.trim()).filter(Boolean), attr = /;\s*(path\s*=|domain\s*=|expires\s*=|max-age\s*=|secure\b|httponly\b|samesite\s*=|partitioned\b)/i;
  if (full.every(l => l.includes('=') || l.includes(';')) && full.some(l => attr.test(l))) return { format: 'Set-Cookie values', cookies: full.flatMap(splitJoined).map(x => parseSetCookie(x, now)), skipped: [] };
  if (full.every(l => /^[^\s=;]+\s*=/.test(l))) return { format: full.length > 1 ? 'Name and value lines' : 'Cookie header', cookies: full.flatMap(parseCookieHeader), skipped: [], note: 'This holds only names and values. The other settings are filled with defaults.' };
  stop('This does not look like cookies.', 'It reads JSON, cookies.txt, Cookie and Set-Cookie headers, curl commands and rows copied from DevTools.');
}

// ---- checks: [{ level: 'error'|'warn', text }] ----
export const bytes = s => new TextEncoder().encode(s).length;
export const keyOf = c => [c.name, c.domain.toLowerCase(), c.path, c.partitioned ? 1 : 0].join('\u0001');
export function check(c, now, counts) {
  const out = [], e = t => out.push({ level: 'error', text: t }), w = t => out.push({ level: 'warn', text: t }), n = c.name.toLowerCase();
  if (!c.name) w('The name is empty. Some servers ignore cookies like this.'); else if (/[\u0000-\u0020\u007f()<>@,;:\\"/[\]?={}]/.test(c.name)) (/[\u0000-\u001f\u007f;=]/.test(c.name) ? e : w)('The name has a character that cookie names should not use.'); else if (/[^\u0021-\u007e]/.test(c.name)) w('The name has characters outside plain ASCII.');
  if (/[\u0000-\u0008\u000a-\u001f\u007f;]/.test(c.value)) e('The value has a semicolon or control character. Browsers cut or refuse it, so URL-encode the value.'); else if (/[\s",\\]/.test(c.value.replace(/^"(.*)"$/, '$1'))) w('The value has a space, comma, quote or backslash. Many servers misread these, so URL-encode it to be safe.'); else if (/[^\u0021-\u007e]/.test(c.value)) w('The value has characters outside plain ASCII. URL-encode it to be safe.');
  const size = bytes(c.name) + bytes(c.value); if (size > 4096) e(`Name and value are ${size.toLocaleString('en-US')} bytes. Browsers refuse more than 4,096.`);
  if (c.expires != null) { const left = c.expires - now / 1000; if (left <= 0) w('Expired. A browser would delete it.'); else if (left > CAP + 3600) w('Lasts more than 400 days. Chrome shortens it to 400 days.'); }
  if (c.sameSite === 'none' && !c.secure) e('SameSite=None needs Secure. Browsers refuse it without.'); if (c.partitioned && !c.secure) e('Partitioned needs Secure.');
  if (n.startsWith('__host-')) { const miss = [!c.secure && 'Secure', c.path !== '/' && 'path /', !c.hostOnly && 'this host only (no Domain)'].filter(Boolean); if (miss.length) e(`Names that start with __Host- need ${miss.join(' and ')}.`); } else if (n.startsWith('__secure-') && !c.secure) e('Names that start with __Secure- need Secure.');
  if (!c.path.startsWith('/')) e('The path must start with /.'); if (c.domain && (/[\s/:;,]/.test(c.domain) && !/^\[.*\]$/.test(c.domain))) e('The domain must be a host name such as example.com, with no https:// or port.');
  if (counts && counts.get(keyOf(c)) > 1) w('Another cookie has the same name, domain and path. A browser keeps only the last one.'); if (c.warn) w(c.warn); return out;
}
export function countKeys(list) { const m = new Map(); for (const c of list) { const k = keyOf(c); m.set(k, (m.get(k) || 0) + 1); } return m; }

// ---- writers ----
const cap = { lax: 'Lax', strict: 'Strict', none: 'None' }, dotted = c => (c.hostOnly || !c.domain ? c.domain : '.' + c.domain), many = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
export const httpDate = s => new Date(Math.floor(s) * 1000).toUTCString();
const unsafe = c => /[\u0000-\u0008\u000a-\u001f\u007f;]/.test(c.value) || /[\u0000-\u001f\u007f;=]/.test(c.name), attrBad = c => /[\u0000-\u001f\u007f;]/.test(c.domain + c.path);
export const setCookie = (c, o = {}) => `${c.name}=${c.value}` + (!c.hostOnly && c.domain ? `; Domain=${c.domain}` : '') + `; Path=${c.path || '/'}` + (o.maxAge != null ? `; Max-Age=${o.maxAge}` : '') + (c.expires != null && o.expires !== false ? `; Expires=${httpDate(c.expires)}` : '') + (c.secure ? '; Secure' : '') + (c.httpOnly && !o.script ? '; HttpOnly' : '') + (c.sameSite ? `; SameSite=${cap[c.sameSite]}` : '') + (c.partitioned ? '; Partitioned' : '');
const pretty = o => JSON.stringify(o, null, 2) + '\n';
export const quoteSh = s => "'" + s.replace(/'/g, "'\\''") + "'";
export const FORMATS = [['extension', 'JSON for browser extensions', 'cookies.json'], ['playwright', 'Playwright storageState', 'storageState.json'], ['puppeteer', 'Puppeteer JSON', 'cookies.puppeteer.json'], ['netscape', 'Netscape cookies.txt', 'cookies.txt'], ['header', 'Cookie request header', 'cookie-header.txt'], ['setcookie', 'Set-Cookie headers', 'set-cookie.txt'], ['curl', 'curl command', 'request.sh'], ['script', 'document.cookie script', 'cookies.js']];
// -> { text, notes: [text] } notes say what this format leaves out, only when the list really has it
export function write(list, format, o = {}) {
  const notes = [], has = f => list.filter(f).length, drop = (n, t) => { if (n) notes.push(t); }; let use = list;
  const noDomain = has(c => !c.domain), needDomain = t => drop(noDomain, `${many(noDomain, 'cookie')} ${noDomain === 1 ? 'has' : 'have'} no domain. ${t}`);
  const clean = (attrs) => { const bad = use.filter(c => unsafe(c) || (attrs && attrBad(c))); if (bad.length) { use = use.filter(c => !bad.includes(c)); notes.push(`Left out ${many(bad.length, 'cookie')} with a semicolon or control character: ${bad.slice(0, 4).map(c => c.name || '(no name)').join(', ')}. URL-encode the value to include ${bad.length === 1 ? 'it' : 'them'}.`); } };
  const extras = () => drop(has(c => c.extra), 'Extra fields from the original export, such as priority, are left out.');
  if (format === 'extension') { needDomain('Extensions need one to import it.'); return { notes, text: pretty(list.map(c => ({ domain: dotted(c), ...(c.expires != null ? { expirationDate: c.expires } : {}), hostOnly: c.hostOnly, httpOnly: c.httpOnly, name: c.name, path: c.path, sameSite: c.sameSite === 'none' ? 'no_restriction' : c.sameSite || 'unspecified', secure: c.secure, session: c.expires == null, storeId: c.storeId ?? null, value: c.value, ...(c.partitioned ? { partitionKey: typeof c.partitionKey === 'string' ? { topLevelSite: c.partitionKey } : c.partitionKey || {} } : {}), ...(c.extra || {}) }))) }; }
  if (format === 'playwright') { extras(); needDomain('Playwright needs one.'); drop(has(c => !c.sameSite), 'Playwright always wants a SameSite value, so cookies without one are written as Lax.'); drop(has(c => c.partitioned && !c.partitionKey), 'Partitioned cookies need the top-level site, which this list does not hold, so they are written as normal cookies.'); const pk = c => (typeof c.partitionKey === 'object' ? c.partitionKey.topLevelSite || c.partitionKey.sourceOrigin : c.partitionKey); return { notes, text: pretty({ cookies: list.map(c => ({ name: c.name, value: c.value, domain: dotted(c), path: c.path, expires: c.expires ?? -1, httpOnly: c.httpOnly, secure: c.secure, sameSite: cap[c.sameSite] || 'Lax', ...(c.partitioned && pk(c) ? { partitionKey: pk(c) } : {}) })), origins: o.origins || [] }) }; }
  if (format === 'puppeteer') { extras(); needDomain('Puppeteer needs one.'); return { notes, text: pretty(list.map(c => ({ name: c.name, value: c.value, domain: dotted(c), path: c.path, expires: c.expires ?? -1, httpOnly: c.httpOnly, secure: c.secure, session: c.expires == null, ...(c.sameSite ? { sameSite: cap[c.sameSite] } : {}), ...(c.partitioned && c.partitionKey ? { partitionKey: c.partitionKey } : {}) }))) }; }
  if (format === 'netscape') {
    extras(); drop(has(c => c.sameSite), 'cookies.txt has no place for SameSite, so it is left out.'); drop(has(c => c.partitioned), 'cookies.txt has no place for Partitioned, so it is left out.'); drop(has(c => c.expires != null && c.expires % 1), 'Expiry times are rounded down to whole seconds.');
    const bad = list.filter(c => /[\u0000-\u001f\u007f]/.test(c.name + c.value + c.domain + c.path) || !c.domain); if (bad.length) { use = list.filter(c => !bad.includes(c)); notes.push(`Left out ${many(bad.length, 'cookie')} with no domain or with a tab or line break: ${bad.slice(0, 4).map(c => c.name || '(no name)').join(', ')}.`); }
    return { notes, text: '# Netscape HTTP Cookie File\n\n' + use.map(c => [(c.httpOnly ? '#HttpOnly_' : '') + dotted(c), c.hostOnly ? 'FALSE' : 'TRUE', c.path, c.secure ? 'TRUE' : 'FALSE', c.expires == null ? 0 : Math.floor(c.expires), c.name, c.value].join('\t')).join('\n') + (use.length ? '\n' : '') };
  }
  const now = o.now || Date.now();
  if (format === 'header' || format === 'curl') {
    const old = has(c => c.expires != null && c.expires * 1000 <= now); if (old) { use = use.filter(c => !(c.expires != null && c.expires * 1000 <= now)); notes.push(`Left out ${many(old, 'expired cookie')}.`); } clean(); if (list.length) notes.unshift('Only names and values are sent in a request. Domain, path, expiry and the flags are left out.');
    const sites = [...new Set(use.map(c => c.domain).filter(Boolean))], roots = new Set(sites.map(s => s.split('.').slice(-2).join('.'))); if (roots.size > 1) notes.push(`This mixes cookies from ${roots.size} sites. Filter by domain first to send only the ones for your site.`);
    const pair = use.map(c => (c.name ? c.name + '=' : '') + c.value).join('; '); if (format === 'header') return { notes, text: use.length ? `Cookie: ${pair}\n` : '' };
    notes.push('The quoting is for bash and zsh.'); const host = (sites.sort((a, b) => a.length - b.length)[0] || 'example.com').replace(/[^\w.[\]:-]/g, ''); return { notes, text: use.length ? `curl ${quoteSh(`https://${host}/`)} \\\n  -H ${quoteSh('Cookie: ' + pair)}\n` : '' };
  }
  if (format === 'setcookie') { clean(true); drop(has(c => c.hostOnly && c.domain), 'Cookies for one host only are written without Domain, so the host itself is not in the text.'); drop(has(c => c.expires != null && c.expires % 1), 'Expiry times are rounded down to whole seconds.'); return { notes, text: use.map(c => 'Set-Cookie: ' + setCookie(c)).join('\n') + (use.length ? '\n' : '') }; }
  if (format === 'script') {
    const http = has(c => c.httpOnly); use = use.filter(c => !c.httpOnly); clean(true); if (http) notes.push(`Left out ${many(http, 'HttpOnly cookie')}. Scripts are not allowed to set ${http === 1 ? 'it' : 'them'}.`); if (use.length) notes.push('Run it in the console of your own site. A page can only set cookies for its own domain.');
    const js = s => JSON.stringify(s).replace(/</g, '\\u003c').replace(/[\u2028\u2029]/g, c => '\\u' + c.charCodeAt(0).toString(16)); return { notes, text: (http ? `// ${many(http, 'HttpOnly cookie')} left out: scripts cannot set ${http === 1 ? 'it' : 'them'}\n` : '') + use.map(c => `document.cookie = ${js(setCookie(c, { script: true }))};`).join('\n') + (use.length ? '\n' : '') };
  }
  return { notes, text: '' };
}

// ---- reading a value ----
export function views(v) { // -> [{ label, text }] every way this value can be read
  const out = []; let u = v; if (/%[0-9a-f]{2}/i.test(v)) { try { u = decodeURIComponent(v); out.push({ label: 'URL decoded', text: u }); } catch (e) { /* not URL-encoded */ } }
  const j = t => { if (!/^\s*[[{]/.test(t)) return null; const r = jsonCore().process(t, { indent: 2 }); return r.ok ? r.out : null; }, b = t => { const s = t.replace(/-/g, '+').replace(/_/g, '/').replace(/=+$/, ''); if (!/^[A-Za-z0-9+/]+$/.test(s) || s.length % 4 === 1) return null; try { const d = new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(atob(s), c => c.charCodeAt(0))); return /[\u0000-\u0008\u000e-\u001f]/.test(d) ? null : d; } catch (e) { return null; } };
  const jw = /^(?:s:)?([\w-]+)\.([\w-]+)\.([\w-]*)/.exec(u); if (jw) { const h = b(jw[1]), p = b(jw[2]); if (h && j(h) && p && j(p)) { out.push({ label: 'JSON Web Token header', text: j(h) }, { label: 'JSON Web Token payload', text: j(p) }); return out; } }
  const js = j(u.replace(/^j:/, '')); if (js) out.push({ label: 'JSON', text: js }); else if (u.length >= 8) { const d = b(u); if (d && (j(d) || /^[\x20-\x7e\s\u00a0-\uffff]{5,}$/.test(d) && (/[+/=\-_]/.test(u) || u.length % 4 === 0) && /[aeiou :.,{]/i.test(d) && !/[^\x20-\x7e\s]/.test(d))) out.push({ label: 'Base64 decoded', text: j(d) || d }); }
  return out;
}
// ---- code for the Set-Cookie builder ----
export function snippets(c, maxAge) {
  const q = JSON.stringify, s1 = t => "'" + String(t).replace(/\\/g, '\\\\').replace(/'/g, "\\'") + "'", ss = cap[c.sameSite], dm = !c.hostOnly && c.domain, exp = c.expires != null && maxAge == null;
  return [['Express (Node.js)', `res.cookie(${q(c.name)}, ${q(c.value)}, {\n` + [`path: ${q(c.path)}`, dm && `domain: ${q(c.domain)}`, maxAge != null && `maxAge: ${maxAge * 1000}`, exp && `expires: new Date(${q(new Date(c.expires * 1000).toISOString())})`, c.secure && 'secure: true', c.httpOnly && 'httpOnly: true', ss && `sameSite: ${q(c.sameSite)}`, c.partitioned && 'partitioned: true', 'encode: String'].filter(Boolean).map(x => '  ' + x).join(',\n') + '\n});'],
    ['PHP', c.partitioned ? `header(${s1('Set-Cookie: ' + setCookie(c, { maxAge, expires: maxAge == null }))}, false);` : `setrawcookie(${s1(c.name)}, ${s1(c.value)}, [\n` + [(maxAge != null || exp) && `'expires' => ${maxAge != null ? `time() + ${maxAge}` : Math.floor(c.expires)}`, `'path' => ${s1(c.path)}`, dm && `'domain' => ${s1(c.domain)}`, `'secure' => ${c.secure}`, `'httponly' => ${c.httpOnly}`, ss && `'samesite' => '${ss}'`].filter(Boolean).map(x => '    ' + x + ',').join('\n') + '\n]);'],
    ['Flask (Python)', `response.set_cookie(\n` + [q(c.name), q(c.value), maxAge != null && `max_age=${maxAge}`, exp && `expires=${Math.floor(c.expires)}`, `path=${q(c.path)}`, dm && `domain=${q(c.domain)}`, `secure=${c.secure ? 'True' : 'False'}`, `httponly=${c.httpOnly ? 'True' : 'False'}`, ss && `samesite="${ss}"`, c.partitioned && 'partitioned=True'].filter(Boolean).map(x => '    ' + x + ',').join('\n') + '\n)'],
    ...(/\$/.test(c.value) ? [] : [['nginx', `add_header Set-Cookie ${s1(setCookie(c, { maxAge, expires: maxAge == null }))} always;`]])]; // nginx reads $ as a variable
}
