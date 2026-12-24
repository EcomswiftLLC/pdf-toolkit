// URL encoding, decoding and splitting. Untouched parts of an address keep their exact text.
const enc = new TextEncoder(), pct = b => '%' + b.toString(16).toUpperCase().padStart(2, '0');
const KEEP = { part: /[A-Za-z0-9\-_.!~*'()]/, strict: /[A-Za-z0-9\-_.~]/, url: /[A-Za-z0-9\-_.!~*'();/?:@&=+$,#[\]]/, form: /[A-Za-z0-9*\-._]/ };
// mode: part (encodeURIComponent), strict (RFC 3986), url (whole address, existing %XX kept when keep is on), form (space is +)
export function encodeText(text, mode, keep) {
  const re = KEEP[mode]; let out = '', i = 0;
  while (i < text.length) {
    const ch = String.fromCodePoint(text.codePointAt(i));
    if (ch.length === 1 && re.test(ch)) out += ch;
    else if (ch === ' ' && mode === 'form') out += '+';
    else if (keep && ch === '%' && /^[0-9a-f]{2}$/i.test(text.slice(i + 1, i + 3))) out += '%';
    else for (const b of enc.encode(ch)) out += pct(b);
    i += ch.length;
  }
  return out;
}
// -> { text, errors: [{pos, msg}] } broken pieces stay as they are
export function decodeText(text, plus) {
  const errors = []; let out = '', i = 0;
  while (i < text.length) {
    const c = text[i];
    if (c === '+' && plus) { out += ' '; i++; continue; }
    if (c !== '%') { let e = i; while (e < text.length && text[e] !== '%' && !(plus && text[e] === '+')) e++; out += text.slice(i, e); i = e; continue; }
    const m = /^(?:%[0-9a-f]{2})+/i.exec(text.slice(i, i + 3000));
    if (!m) { const n = text.slice(i, i + 3); errors.push({ pos: i, msg: n.length < 3 ? 'The text ends in the middle of a percent code.' : `${n} is not a percent code. A real percent sign is written %25.` }); out += '%'; i++; continue; }
    const codes = m[0], b = Uint8Array.from(codes.slice(1).split('%'), x => parseInt(x, 16));
    // read valid UTF-8 pieces one character at a time so one bad byte does not spoil the rest
    let p = 0; while (p < b.length) { const n = b[p] < 128 ? 1 : b[p] >= 0xf0 ? 4 : b[p] >= 0xe0 ? 3 : 2; let t = null; if (p + n <= b.length) try { t = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(b.subarray(p, p + n)); } catch (e) { /* not UTF-8 */ } if (t === null) { errors.push({ pos: i + p * 3, msg: `${codes.slice(p * 3, p * 3 + 3)} is not valid UTF-8 text. It may use an older character set.` }); out += codes.slice(p * 3, p * 3 + 3); p++; } else { out += t; p += n; } }
    i += codes.length;
  }
  return { text: out, errors };
}
// how many times the text was encoded: decoding is repeated while it still holds valid codes and stays free of errors
export function layers(text, plus) {
  let t = text, n = 0; const steps = [];
  while (n < 10 && /%[0-9a-f]{2}/i.test(t)) { const r = decodeText(t, plus && n === 0); if (r.errors.length && n > 0) break; if (r.text === t) break; t = r.text; steps.push(t); n++; if (r.errors.length) break; }
  return { count: n, steps };
}

// ---- punycode (RFC 3492) for showing international domain names ----
export function punyDecode(label) {
  let n = 128, i = 0, bias = 72; const cut = label.lastIndexOf('-'), out = cut > 0 ? [...label.slice(0, cut)].map(c => c.charCodeAt(0)) : [];
  for (let p = cut > 0 ? cut + 1 : 0; p < label.length;) {
    const old = i; for (let w = 1, k = 36; ; k += 36) { if (p >= label.length) throw new Error('puny'); const c = label.charCodeAt(p++), d = c - 48 < 10 && c >= 48 ? c - 22 : c >= 65 && c < 91 ? c - 65 : c >= 97 && c < 123 ? c - 97 : 36; if (d >= 36) throw new Error('puny'); i += d * w; const t = k <= bias ? 1 : k >= bias + 26 ? 26 : k - bias; if (d < t) break; w *= 36 - t; }
    let dl = i - old; const len = out.length + 1; dl = old === 0 ? Math.floor(dl / 700) : dl >> 1; dl += Math.floor(dl / len); let k = 0; for (; dl > 455; k += 36) dl = Math.floor(dl / 35); bias = k + Math.floor(36 * dl / (dl + 38));
    n += Math.floor(i / len); i %= len; if (n > 0x10ffff) throw new Error('puny'); out.splice(i++, 0, n);
  }
  return String.fromCodePoint(...out);
}
export function hostForms(host) { // -> { ascii, unicode, mixed } or null when the host is not valid
  if (!host) return null; let ascii; try { ascii = new URL('http://' + host + '/').hostname; } catch (e) { return null; }
  let mixed = false; const unicode = ascii.split('.').map(l => { if (!/^xn--/i.test(l)) return l; try { const u = punyDecode(l.slice(4)); const s = new Set([...u].map(c => (/\p{Script=Latin}/u.test(c) ? 'L' : /\p{Script=Cyrillic}/u.test(c) ? 'C' : /\p{Script=Greek}/u.test(c) ? 'G' : ''))); s.delete(''); if (s.size > 1) mixed = true; return u; } catch (e) { return l; } }).join('.');
  return { ascii, unicode, mixed };
}

// ---- split and rebuild ----
export function splitUrl(raw) {
  const s = String(raw).trim(), m = /^(?:([A-Za-z][A-Za-z0-9+.-]*):)?(?:\/\/([^/?#]*))?([^?#]*)(?:\?([^#]*))?(?:#([^]*))?$/.exec(s); if (!m) return null;
  let [, scheme, auth, path, query, hash] = m; let user = null, pass = null, host = null, port = null;
  if (scheme && auth === undefined && /^\d+(\/|$)/.test(path)) { auth = scheme + ':' + /^\d+/.exec(path)[0]; path = path.replace(/^\d+/, ''); scheme = undefined; } // "localhost:3000/x"
  else if (!scheme && auth === undefined && /^[\p{L}\p{N}-]+(\.[\p{L}\p{N}-]+)+(:\d+)?(\/|$)/u.test(path)) { const h = /^[^/]+/.exec(path)[0]; auth = h; path = path.slice(h.length); }
  if (auth != null) { const a = auth.lastIndexOf('@'); if (a >= 0) { const u = auth.slice(0, a), c = u.indexOf(':'); user = c < 0 ? u : u.slice(0, c); pass = c < 0 ? null : u.slice(c + 1); } const hp = auth.slice(a + 1), p = /:(\d*)$/.exec(hp); host = p ? hp.slice(0, p.index) : hp; port = p ? p[1] : null; }
  return { scheme: scheme || '', user, pass, host, port, path, hash: hash === undefined ? null : hash, hasQuery: query !== undefined, slashes: m[2] !== undefined, params: query === undefined ? [] : readQuery(query) };
}
export function readQuery(q) { if (q === '') return []; return q.split('&').map(part => { const e = part.indexOf('='); const rk = e < 0 ? part : part.slice(0, e), rv = e < 0 ? null : part.slice(e + 1); return { on: true, rawKey: rk, rawValue: rv, key: decodeText(rk, true).text, value: rv === null ? '' : decodeText(rv, true).text }; }); }
export function joinUrl(u) {
  const list = u.params.filter(p => p.on), plus = u.params.some(p => /\+/.test((p.rawKey || '') + (p.rawValue || '')));
  const e = t => { const r = encodeText(t, 'part').replace(/'/g, '%27'); return plus ? r.replace(/%20/g, '+') : r; };
  const q = list.map(p => (p.rawKey != null ? p.rawKey : e(p.key)) + (p.rawValue === null && !p.value ? '' : '=' + (p.rawValue != null ? p.rawValue : e(p.value)))).join('&');
  const auth = u.host == null ? '' : (u.slashes || u.scheme ? '//' : '') + (u.user != null ? u.user + (u.pass != null ? ':' + u.pass : '') + '@' : '') + u.host + (u.port != null ? ':' + u.port : '');
  return (u.scheme ? u.scheme + ':' : '') + auth + u.path + (list.length || (u.hasQuery && !u.params.length) ? '?' + q : '') + (u.hash != null ? '#' + u.hash : '');
}
export const setParam = (p, field, v) => { p[field] = v; if (field === 'key') p.rawKey = null; else p.rawValue = undefined; };
const TRACK = /^(utm_[a-z_]+|gclid|gclsrc|dclid|gbraid|wbraid|gad_source|gad_campaignid|srsltid|fbclid|fb_action_ids|fb_action_types|fb_source|msclkid|ttclid|twclid|li_fat_id|igshid|igsh|mc_cid|mc_eid|yclid|ysclid|_openstat|epik|sccid|_hsenc|_hsmi|__hssc|__hstc|__hsfp|hsctatracking|mkt_tok|vero_id|vero_conv|oly_enc_id|oly_anon_id|wickedid|s_kwcid|irclickid|irgwc|rb_clickid|_ga|_gl|_kx|_branch_match_id|_bta_tid|_bta_c|trk_contact|trk_msg|trk_module|trk_sid|pk_campaign|pk_kwd|pk_source|pk_medium|mtm_[a-z]+|matomo_[a-z]+|piwik_[a-z]+|ref_src|ref_url|cvid|oicd|ncid|nr_email_referer|sc_campaign|sc_channel|sc_content|sc_country|sc_geo|sc_medium|sc_outcome)$/i;
export const isTracking = k => TRACK.test(k);
