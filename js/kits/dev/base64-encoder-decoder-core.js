// Base64 for text and bytes. Self-contained so large input can run in a Worker.
export function base64Core() {
  const STD = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/', ENC = [STD, STD.slice(0, 62) + '-_'].map(s => Uint8Array.from(s, c => c.charCodeAt(0)));
  const REV = new Int16Array(128).fill(-1); for (let i = 0; i < 64; i++) { REV[ENC[0][i]] = i; REV[ENC[1][i]] = i; }
  const ascii = new TextDecoder('latin1');
  // o: { url, pad, wrap: 0|64|76, eol }
  function encode(b, o) {
    o = o || {}; const T = ENC[o.url ? 1 : 0], n = b.length, full = Math.ceil(n / 3) * 4, out = new Uint8Array(full); let p = 0, i = 0;
    for (; i + 2 < n; i += 3) { const v = b[i] << 16 | b[i + 1] << 8 | b[i + 2]; out[p++] = T[v >> 18]; out[p++] = T[v >> 12 & 63]; out[p++] = T[v >> 6 & 63]; out[p++] = T[v & 63]; }
    if (i < n) { const v = b[i] << 16 | (b[i + 1] || 0) << 8; out[p++] = T[v >> 18]; out[p++] = T[v >> 12 & 63]; if (i + 1 < n) out[p++] = T[v >> 6 & 63]; if (o.pad !== false) while (p < full) out[p++] = 61; }
    const s = ascii.decode(out.subarray(0, p)); if (!o.wrap) return s;
    const lines = []; for (let q = 0; q < s.length; q += o.wrap) lines.push(s.slice(q, q + o.wrap)); return lines.join(o.eol || '\n');
  }
  function where(s, pos) { let line = 1, last = -1; for (let i = s.indexOf('\n'); i >= 0 && i < pos; i = s.indexOf('\n', i + 1)) { line++; last = i; } return { pos, line, col: pos - last }; }
  // -> { ok, bytes, mime, notes } or { ok: false, msg, hint, pos, line, col }
  function decode(text) {
    let s = String(text), start = 0, mime = ''; const notes = [], bad = (pos, msg, hint) => ({ ok: false, msg, hint, ...where(s, pos) });
    const m = /^\s*data:([^,]{0,200}),/i.exec(s.slice(0, 300));
    if (m) { mime = m[1].replace(/;base64$/i, '').trim(); start = m[0].length; if (!/;\s*base64\s*$/i.test(m[1])) { try { return { ok: true, bytes: new TextEncoder().encode(decodeURIComponent(s.slice(start))), mime: mime || 'text/plain', notes: ['This data URI holds percent-encoded text, not Base64.'] }; } catch (e) { return bad(start, 'This data URI is not Base64 and its text is not valid percent encoding.', 'Copy the whole data URI again.'); } } }
    const n = s.length, out = new Uint8Array(Math.floor((n - start) * 3 / 4) + 3); let p = 0, acc = 0, k = 0, pad = 0, std = false, url = false, count = 0, lastPos = 0;
    for (let i = start; i < n; i++) {
      const c = s.charCodeAt(i); if (c === 10 || c === 13 || c === 32 || c === 9 || c === 0xfeff) continue;
      if (c === 61) { if (!pad && k !== 2 && k !== 3) return bad(i, 'A padding sign (=) is in the wrong place.', count ? 'Padding is only allowed at the very end. Check that nothing is missing before it.' : 'Base64 cannot start with =.'); pad++; if (pad > 4 - k) return bad(i, 'There are too many = signs at the end.', 'Remove the extra ones.'); lastPos = i; continue; }
      const v = c < 128 ? REV[c] : -1;
      if (v < 0) { const ch = String.fromCodePoint(s.codePointAt(i)); return bad(i, `${ch === '%' ? 'A percent sign' : `The character ${JSON.stringify(ch)}`} is not part of Base64.`, ch === '%' ? 'The text looks URL-encoded. Decode it with the URL Decoder first.' : ch === '.' ? 'Dots separate the parts of a JSON Web Token. Use the JWT Decoder for those.' : 'Base64 uses letters, digits, + and / (or - and _), with = at the end.'); }
      if (pad) return bad(lastPos, 'There is more text after the = signs.', 'This may be two Base64 values joined together. Decode them one at a time.');
      if (c === 43 || c === 47) std = true; else if (c === 45 || c === 95) url = true;
      acc = acc << 6 | v; k++; count++; lastPos = i;
      if (k === 4) { out[p++] = acc >> 16 & 255; out[p++] = acc >> 8 & 255; out[p++] = acc & 255; acc = 0; k = 0; }
    }
    if (k === 1) return bad(lastPos, 'The text is cut off: one character is left over at the end.', 'Base64 comes in groups of four. Copy the whole value again.');
    if (k) { const spare = k === 2 ? acc & 15 : acc & 3; if (spare) notes.push('The last character carries extra bits that were ignored. The value may have been cut or edited.'); if (k === 2) out[p++] = acc >> 4 & 255; else { out[p++] = acc >> 10 & 255; out[p++] = acc >> 2 & 255; } if (pad < 4 - k) notes.push('The = padding at the end was missing. It was added for you.'); }
    if (url && std) notes.push('The text mixes the standard and the URL-safe alphabet. Both were read.'); else if (url) notes.push('Read as URL-safe Base64 (- and _ in place of + and /).');
    return { ok: true, bytes: out.slice(0, p), mime, notes };
  }

  // ---- character sets ----
  const maps = {};
  function reverse(cs) { // char -> bytes, built from the browser's own decoder
    if (maps[cs]) return maps[cs]; const m = new Map(), d = new TextDecoder(cs, { fatal: true }), multi = /^(shift_jis|euc-kr|big5|gbk)$/.test(cs);
    for (let a = 0; a < 256; a++) { try { const c = d.decode(Uint8Array.of(a)); if (c && c !== '\ufffd' && !m.has(c)) m.set(c, [a]); } catch (e) { /* lead byte or unused */ } }
    if (multi) for (let a = 0x81; a < 0xff; a++) for (let b = 0x40; b < 0xff; b++) { try { const c = d.decode(Uint8Array.of(a, b)); if ([...c].length === 1 && !m.has(c)) m.set(c, [a, b]); } catch (e) { /* unused */ } }
    return (maps[cs] = m);
  }
  function textToBytes(t, cs) {
    if (cs === 'utf-8') { let u = false; try { for (let i = 0; i < t.length; i += 5e4) { let j = i + 5e4; if (j < t.length && /[\ud800-\udbff]/.test(t[j - 1])) { encodeURIComponent(t.slice(i, j + 1)); i++; } else encodeURIComponent(t.slice(i, j)); } } catch (e) { u = true; } return { bytes: new TextEncoder().encode(t), note: u ? 'Broken characters in the text were replaced with \ufffd.' : '' }; }
    if (cs === 'utf-16le' || cs === 'utf-16be') { const b = new Uint8Array(t.length * 2), le = cs === 'utf-16le' ? 0 : 1; for (let i = 0; i < t.length; i++) { const c = t.charCodeAt(i); b[i * 2 + le] = c & 255; b[i * 2 + 1 - le] = c >> 8; } return { bytes: b }; }
    const max = cs === 'ascii' ? 128 : cs === 'latin1' ? 256 : 0, map = max ? null : reverse(cs), out = []; let i = 0;
    for (const ch of t) { const c = ch.codePointAt(0); if (max ? c < max : c < 128) out.push(c); else { const v = map && map.get(ch); if (!v) return { error: { msg: `The character ${JSON.stringify(ch)} does not exist in this character set.`, hint: 'Choose UTF-8, which has every character, or replace it.', ...where(t, i) } }; for (const x of v) out.push(x); } i += ch.length; }
    return { bytes: Uint8Array.from(out) };
  }
  function bytesToText(b, cs) { // -> { text, bad } bad = the bytes are not valid in this set
    if (cs === 'latin1' || cs === 'ascii') { let bad = false; const p = []; for (let i = 0; i < b.length; i += 8192) p.push(String.fromCharCode.apply(null, b.subarray(i, i + 8192))); if (cs === 'ascii') bad = b.some(x => x > 127); return { text: p.join(''), bad }; }
    try { return { text: new TextDecoder(cs, { fatal: true, ignoreBOM: true }).decode(b), bad: false }; } catch (e) { return { text: new TextDecoder(cs, { ignoreBOM: true }).decode(b), bad: true }; }
  }
  // ---- what kind of file is this ----
  function kind(b) {
    const s = (i, t) => { for (let k = 0; k < t.length; k++) if (b[i + k] !== t.charCodeAt(k)) return false; return true; }, x = (...a) => a.every((v, i) => b[i] === v);
    if (x(0x89, 0x50, 0x4e, 0x47)) return ['PNG image', 'png', 'image/png']; if (x(0xff, 0xd8, 0xff)) return ['JPEG image', 'jpg', 'image/jpeg']; if (s(0, 'GIF8')) return ['GIF image', 'gif', 'image/gif'];
    if (s(0, 'RIFF') && s(8, 'WEBP')) return ['WebP image', 'webp', 'image/webp']; if (s(4, 'ftypavif')) return ['AVIF image', 'avif', 'image/avif']; if (s(0, 'BM') && b.length > 26 && b[6] === 0 && b[7] === 0) return ['BMP image', 'bmp', 'image/bmp']; if (x(0, 0, 1, 0) && b.length > 22) return ['Icon', 'ico', 'image/x-icon'];
    if (s(0, '%PDF-')) return ['PDF document', 'pdf', 'application/pdf'];
    if (x(0x50, 0x4b, 3, 4)) { const t = new TextDecoder('latin1').decode(b.subarray(0, 4000)); return /word\//.test(t) ? ['Word document', 'docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'] : /xl\//.test(t) ? ['Excel workbook', 'xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'] : /ppt\//.test(t) ? ['PowerPoint file', 'pptx', 'application/vnd.openxmlformats-officedocument.presentationml.presentation'] : ['ZIP archive', 'zip', 'application/zip']; }
    if (x(0x1f, 0x8b)) return ['Gzip archive', 'gz', 'application/gzip']; if (s(0, 'ID3') || (b[0] === 0xff && (b[1] & 0xe6) === 0xe2 && b.length > 4)) return ['MP3 audio', 'mp3', 'audio/mpeg']; if (s(0, 'RIFF') && s(8, 'WAVE')) return ['WAV audio', 'wav', 'audio/wav']; if (s(0, 'OggS')) return ['Ogg audio', 'ogg', 'audio/ogg'];
    if (s(4, 'ftyp')) return ['MP4 video', 'mp4', 'video/mp4']; if (x(0x1a, 0x45, 0xdf, 0xa3)) return ['WebM video', 'webm', 'video/webm']; if (s(0, 'wOF2')) return ['WOFF2 font', 'woff2', 'font/woff2']; if (s(0, 'wOFF')) return ['WOFF font', 'woff', 'font/woff'];
    if (s(0, '7z\xbc\xaf')) return ['7-Zip archive', '7z', 'application/x-7z-compressed']; if (s(0, 'Rar!')) return ['RAR archive', 'rar', 'application/vnd.rar']; if (s(0, 'SQLite format 3')) return ['SQLite database', 'sqlite', 'application/vnd.sqlite3'];
    const head = new TextDecoder().decode(b.subarray(0, 600)).replace(/^\ufeff/, '').trimStart(); if (/^(<\?xml[^>]*>\s*)?(<!--[^]*?-->\s*)?(<!DOCTYPE svg[^>]*>\s*)?<svg[\s>]/i.test(head)) return ['SVG image', 'svg', 'image/svg+xml'];
    return null;
  }
  const control = t => /[\u0000-\u0008\u000e-\u001a\u001c-\u001f]/.test(t.slice(0, 20000));
  // whole jobs, so only the results cross from the Worker
  function encodeJob(x, o) { let b = x; if (typeof x === 'string') { const r = textToBytes(x, o.charset || 'utf-8'); if (r.error) return { ok: false, ...r.error }; b = r.bytes; if (r.note) o = { ...o, note: r.note }; } else if (!(x instanceof Uint8Array)) b = new Uint8Array(x); const out = encode(b, o); return { ok: true, size: b.length, kind: kind(b), out: o.dataUri ? `data:${o.mime || (kind(b) || [])[2] || 'text/plain;charset=' + (o.charset || 'utf-8')};base64,${out}` : out, note: o.note || '' }; }
  function decodeJob(t, cs) { const r = decode(t); if (!r.ok) return r; const k = kind(r.bytes), d = bytesToText(r.bytes, cs || 'utf-8'); return { ...r, kind: k, text: k && k[1] !== 'svg' ? '' : d.text, badText: d.bad, binary: (k && k[1] !== 'svg') || d.bad || control(d.text) }; }
  return { encode, decode, textToBytes, bytesToText, kind, encodeJob, decodeJob };
}
export const CHARSETS = [['utf-8', 'UTF-8 (standard)'], ['utf-16le', 'UTF-16 LE (Windows, PowerShell)'], ['utf-16be', 'UTF-16 BE'], ['ascii', 'ASCII'], ['latin1', 'ISO-8859-1 (Latin 1)'], ['windows-1252', 'Windows-1252 (Western)'], ['windows-1250', 'Windows-1250 (Central Europe)'], ['iso-8859-2', 'ISO-8859-2 (Central Europe)'], ['windows-1251', 'Windows-1251 (Cyrillic)'], ['koi8-r', 'KOI8-R (Cyrillic)'], ['windows-1253', 'Windows-1253 (Greek)'], ['windows-1254', 'Windows-1254 (Turkish)'], ['windows-1255', 'Windows-1255 (Hebrew)'], ['windows-1256', 'Windows-1256 (Arabic)'], ['shift_jis', 'Shift JIS (Japanese)'], ['euc-kr', 'EUC-KR (Korean)'], ['gbk', 'GBK (Simplified Chinese)'], ['big5', 'Big5 (Traditional Chinese)']];
