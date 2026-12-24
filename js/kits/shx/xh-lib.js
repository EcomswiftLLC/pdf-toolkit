// Pure helpers shared by the Shopify theme and product tools. No DOM here, so Node can test it.
export const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
// text typed by the user, placed in a .liquid file: safe as HTML and never read as Liquid
export const liqText = s => esc(s).replace(/[{}]/g, c => (c === '{' ? '&#123;' : '&#125;'));
// a Liquid string literal. Liquid has no escape character, so the quote that is not in the text is used
export function liqStr(s) {
  let t = String(s ?? '').replace(/[\r\n]+/g, ' ').replace(/\{\{|\}\}|\{%|%\}/g, m => m[0] + ' ' + m[1]);
  if (!t.includes("'")) return `'${t}'`;
  if (t.includes('"')) t = t.replace(/"/g, '\u201d');
  return `"${t}"`;
}
export const slugify = (s, sep = '-') => String(s ?? '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/&/g, ' and ').replace(/['\u2019]/g, '').replace(/[^a-z0-9]+/g, sep).replace(new RegExp(`^\\${sep}+|\\${sep}+$`, 'g'), '');
export const indent = (t, n) => String(t).split('\n').map(l => (l ? ' '.repeat(n) + l : l)).join('\n');
export const lineOf = (t, i) => { let n = 1; for (let k = t.indexOf('\n'); k >= 0 && k < i; k = t.indexOf('\n', k + 1)) n++; return n; };

// Strict JSON with the place of every value. -> { ok, value, pos: Map(path -> offset) } or { ok: false, line, col, msg }
export function readJson(src) {
  let i = 0; const pos = new Map(), s = String(src);
  const fail = (msg, at = i) => { const e = new Error(msg); e.at = Math.min(at, s.length); throw e; };
  const ws = () => { for (;;) { while (/\s/.test(s[i] || 'x') || s[i] === '\ufeff') i++; if (s[i] === '/' && (s[i + 1] === '/' || s[i + 1] === '*')) fail('JSON does not allow comments. Delete this one.'); return; } };
  const str = () => {
    const a = i; i++;
    for (;; i++) { const c = s[i]; if (c === undefined || c === '\n') fail('This text is never closed. Add the missing double quote.', a); if (c === '\\') { i++; continue; } if (c === '"') { i++; break; } }
    try { return JSON.parse(s.slice(a, i).replace(/\t/g, '\\t')); } catch (e) { fail('This text has a backslash that JSON does not allow. Write \\\\ for a real backslash.', a); }
  };
  const val = path => {
    ws(); pos.set(path, i); const c = s[i];
    if (c === '{') {
      const o = {}; i++; ws(); if (s[i] === '}') { i++; return o; }
      for (;;) {
        ws(); if (s[i] === '}') fail('There is a comma after the last item. Delete it.', s.lastIndexOf(',', i)); if (s[i] !== '"') fail(s[i] === "'" || s[i] === '\u201c' || s[i] === '\u201d' ? 'Use straight double quotes around names and text.' : 'A name in double quotes is expected here.');
        const at = i, k = str(); if (Object.prototype.hasOwnProperty.call(o, k)) fail(`"${k}" is written twice in the same place. Keep one.`, at);
        ws(); if (s[i] !== ':') fail(`A colon is missing after "${k}".`); i++; const v = val(path + '/' + k); if (k !== '__proto__') o[k] = v; ws();
        if (s[i] === ',') { i++; continue; } if (s[i] === '}') { i++; return o; } fail(i >= s.length ? 'The JSON ends too early. A closing bracket is missing.' : 'A comma is missing before this.');
      }
    }
    if (c === '[') { const a = []; i++; ws(); if (s[i] === ']') { i++; return a; } for (;;) { ws(); if (s[i] === ']') fail('There is a comma after the last item. Delete it.', s.lastIndexOf(',', i)); a.push(val(path + '/' + a.length)); ws(); if (s[i] === ',') { i++; continue; } if (s[i] === ']') { i++; return a; } fail(i >= s.length ? 'The JSON ends too early. A closing bracket is missing.' : 'A comma is missing before this.'); } }
    if (c === '"') return str();
    const m = /^-?(0|[1-9]\d*)(\.\d+)?([eE][+-]?\d+)?/.exec(s.slice(i, i + 40)); if (m) { i += m[0].length; return Number(m[0]); }
    for (const [w, v] of [['true', true], ['false', false], ['null', null]]) if (s.startsWith(w, i)) { i += w.length; return v; }
    fail(c === undefined ? 'The JSON ends too early.' : c === "'" || c === '\u201c' || c === '\u201d' ? 'Use straight double quotes around names and text.' : 'This is not valid JSON. Text needs double quotes.');
  };
  try { const value = val(''); ws(); if (i < s.length) fail('There is extra text after the end of the JSON.'); return { ok: true, value, pos }; } catch (e) { if (e.at === undefined) throw e; const line = lineOf(s, e.at); return { ok: false, line, col: e.at - s.lastIndexOf('\n', e.at - 1), msg: e.message, at: e.at }; }
}
// ---- money in whole cents
export const cents = v => { const t = String(v ?? '').trim().replace(/[$\u20ac\u00a3\s]/g, '').replace(/,(?=\d{3}\b)/g, '').replace(/,(\d{1,2})$/, '.$1'); return t === '' || !/^-?(\d+\.?\d*|\.\d+)$/.test(t) ? NaN : Math.round(Number(t) * 100 + (Number(t) < 0 ? -1e-7 : 1e-7)); };
export const plain = c => { const n = Math.round(c), a = Math.abs(n); return (n < 0 ? '-' : '') + Math.floor(a / 100) + '.' + String(a % 100).padStart(2, '0'); };
// price endings: '' | '99' | '95' | '00' | '49'; dir: near | up | down
export function endPrice(c, end, dir = 'near') {
  c = Math.round(c); if (!end) return c; const e = Number(end), lo = Math.floor((c - e) / 100) * 100 + e, hi = lo === c ? c : lo + 100;
  const r = dir === 'up' ? hi : dir === 'down' ? lo : c - lo < hi - c ? lo : hi; return r < 0 ? Math.max(e, 0) : r;
}
