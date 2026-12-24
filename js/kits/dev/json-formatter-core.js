// JSON engine: strict parser with clear errors, repair, format, tree access. Runs in the page or in a Worker, so this
// function must stay self-contained (no imports, no outside names).
// Node shapes: a scalar is its exact JSON text ("12.50", "\"a\"", "true"); a container is { k: [raw keys] | null, v: [nodes] }.
export function jsonCore() {
  const MAXDEPTH = 1500;
  const WS = c => c === 32 || c === 10 || c === 13 || c === 9;
  const SPACES = /[\u00a0\u1680\u2000-\u200b\u2028\u2029\u202f\u205f\u3000\ufeff]/;
  const NUM = /-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/y;
  const WORD = /[\p{L}\p{N}_$][\p{L}\p{N}_$.\-]*/uy;
  const dec = raw => (raw.indexOf('\\') < 0 ? raw.slice(1, -1) : JSON.parse(raw));
  const isC = n => typeof n === 'object';
  const typeOf = n => (isC(n) ? (n.k ? 'object' : 'array') : n[0] === '"' ? 'string' : n === 'null' ? 'null' : n === 'true' || n === 'false' ? 'boolean' : 'number');

  function where(text, pos) {
    let line = 1, last = -1;
    for (let i = text.indexOf('\n'); i >= 0 && i < pos; i = text.indexOf('\n', i + 1)) { line++; last = i; }
    return { line, col: pos - last };
  }

  function parse(text, opt) {
    const repair = !!(opt && opt.repair), multi = !!(opt && opt.multi);
    const s = String(text), n = s.length; let i = 0, depth = 0;
    const fixes = []; let fixCount = 0;
    const fix = (pos, msg) => { fixCount++; if (fixes.length < 500) fixes.push({ pos, msg }); };
    const fail = (pos, msg, hint) => { const w = where(s, Math.min(pos, n)); throw { json: true, msg, hint: hint || '', pos: Math.min(pos, n), line: w.line, col: w.col }; };
    if (s.charCodeAt(0) === 0xfeff) i = 1;

    function skip() {
      for (;;) {
        while (i < n && WS(s.charCodeAt(i))) i++;
        if (i >= n) return;
        const c = s[i];
        if (repair) {
          if (c === '/' && s[i + 1] === '/') { fix(i, 'Removed a // comment'); const e = s.indexOf('\n', i); i = e < 0 ? n : e; continue; }
          if (c === '/' && s[i + 1] === '*') { fix(i, 'Removed a /* */ comment'); const e = s.indexOf('*/', i + 2); i = e < 0 ? n : e + 2; continue; }
          if (c === '#') { fix(i, 'Removed a # comment'); const e = s.indexOf('\n', i); i = e < 0 ? n : e; continue; }
          if (SPACES.test(c)) { fix(i, 'Replaced an unusual space character'); i++; continue; }
        }
        return;
      }
    }
    const nextWord = p => { WORD.lastIndex = p; const m = WORD.exec(s); return m ? m[0] : ''; };
    const CLOSE = { '"': '"', "'": "'", '`': '`', '\u201c': '\u201d', '\u201d': '\u201d', '\u2018': '\u2019', '\u2019': '\u2019' };
    const isQuote = c => repair ? CLOSE[c] !== undefined : c === '"';

    function strictString() {
      const start = i; i++;
      for (;;) {
        if (i >= n) fail(start, 'This text value never ends.', 'Add the missing closing double quote.');
        const c = s.charCodeAt(i);
        if (c === 34) { i++; return s.slice(start, i); }
        if (c === 92) {
          const e = s[i + 1];
          if (e === 'u') { if (!/^[0-9a-fA-F]{4}$/.test(s.slice(i + 2, i + 6))) fail(i, '\\u must be followed by four hexadecimal digits.', 'For example \\u00e9.'); i += 6; continue; }
          if (e === undefined) fail(start, 'This text value never ends.', 'Add the missing closing double quote.');
          if ('"\\/bfnrt'.indexOf(e) < 0) fail(i, `\\${e} is not a valid escape in JSON.`, 'Write a real backslash as \\\\.');
          i += 2; continue;
        }
        if (c < 32) { if (c === 10 || c === 13) fail(i, 'A line break inside a text value.', 'Close the quote on the same line, or write the line break as \\n.'); fail(i, c === 9 ? 'A tab inside a text value.' : 'A hidden control character inside a text value.', c === 9 ? 'Write it as \\t.' : 'Remove it or write it as a \\u escape.'); }
        i++;
      }
    }
    // repair mode: any quote style, raw line breaks, bad escapes, stray inner quotes, missing end quote
    function looseString() {
      const start = i, q = s[i], end = CLOSE[q]; let out = '', changed = false; i++;
      if (q !== '"') { fix(start, q === "'" ? 'Changed single quotes to double quotes' : q === '`' ? 'Changed backticks to double quotes' : 'Changed curly quotes to double quotes'); changed = true; }
      for (;;) {
        if (i >= n) { // no closing quote: end the text at the end of its line
          let e = s.indexOf('\n', start); if (e < 0) e = n; let t = s.slice(start + 1, e).replace(/\r$/, ''); const m = /[\s,}\]]*$/.exec(t); t = t.slice(0, m.index); i = start + 1 + t.length;
          fix(start, 'Added a missing closing quote'); return JSON.stringify(t);
        }
        const c = s[i], cc = s.charCodeAt(i);
        if (c === end || (q !== '"' && q !== "'" && q !== '`' && c === '"')) {
          let p = i + 1; while (p < n && (s[p] === ' ' || s[p] === '\t')) p++;
          const a = s[p], inner = p < n && a !== undefined && /[\p{L}\p{N}]/u.test(a) && a !== '\n' && s.slice(i + 1, i + 2000).split('\n', 1)[0].includes(end) && !/^[ \t]*[\p{L}_$][\p{L}\p{N}_$]*[ \t]*:/u.test(s.slice(i + 1, i + 80));
          if (inner) { fix(i, 'Escaped a quote mark inside a text value'); out += c; changed = true; i++; continue; }
          const p2 = i + 1; if (s[p2] === end && p2 === p && out && /^[ \t]*[,}\]:\n\r]/.test(s.slice(p2 + 1, p2 + 20) || '\n')) { fix(i, 'Escaped a quote mark inside a text value'); out += c; changed = true; i++; continue; }
          i++; return changed ? JSON.stringify(out) : s.slice(start, i);
        }
        if (c === '\\') {
          const e = s[i + 1];
          if (e === 'u' && /^[0-9a-fA-F]{4}$/.test(s.slice(i + 2, i + 6))) { out += JSON.parse('"' + s.slice(i, i + 6) + '"'); i += 6; continue; }
          if (e === 'x' && /^[0-9a-fA-F]{2}$/.test(s.slice(i + 2, i + 4))) { out += String.fromCharCode(parseInt(s.slice(i + 2, i + 4), 16)); fix(i, 'Rewrote a \\x escape'); changed = true; i += 4; continue; }
          if (e !== undefined && '"\\/bfnrt'.indexOf(e) >= 0) { out += JSON.parse('"\\' + e + '"'); i += 2; continue; }
          if (e === "'" || e === '`') { out += e; if (!changed) fix(i, `Removed a backslash that JSON does not allow before ${e}`); changed = true; i += 2; continue; }
          if (e === '\n' || e === '\r') { i += e === '\r' && s[i + 2] === '\n' ? 3 : 2; changed = true; fix(i, 'Joined a text value split over two lines'); continue; }
          out += '\\'; changed = true; fix(i, 'Doubled a single backslash'); i++; continue;
        }
        if (cc < 32) { fix(i, cc === 10 || cc === 13 ? 'Wrote a line break inside a text value as \\n' : cc === 9 ? 'Wrote a tab inside a text value as \\t' : 'Escaped a control character'); if (cc === 13 && s[i + 1] === '\n') { out += '\r\n'; i += 2; } else { out += c; i++; } changed = true; continue; }
        out += c; i++;
      }
    }
    const string = () => (repair ? looseString() : strictString());

    function number() {
      const start = i; NUM.lastIndex = i; const m = NUM.exec(s);
      if (m) { const e = i + m[0].length, c = s[e]; if (c === undefined || ',]}: \n\r\t'.indexOf(c) >= 0 || (repair && (c === '/' || c === '#' || c === ';' || c === ')'))) { i = e; return m[0]; } }
      let e = i; while (e < n && !/[\s,\]}:;)]/.test(s[e])) e++;
      const t = s.slice(start, e);
      if (!repair) {
        if (/^\+/.test(t)) fail(start, 'A number cannot start with a plus sign.', 'Remove the +.');
        if (/^-?0\d/.test(t)) fail(start, 'A number cannot start with a zero.', 'Remove the leading zeros, or put double quotes around the value if the zeros matter.');
        if (/^-?\./.test(t)) fail(start, 'A decimal number needs a digit before the point.', 'Write 0.5, not .5.');
        if (/^-?\d+\.(?!\d)/.test(t)) fail(start, 'A decimal number needs a digit after the point.', 'Write 1.0 or 1, not 1.');
        if (/^-?0x/i.test(t)) fail(start, 'JSON does not allow hexadecimal numbers.', 'Write it as a normal number, or in double quotes.');
        if (/^-?Inf|^-?NaN/i.test(t)) fail(start, `${t} is not allowed in JSON.`, 'Use null, or put it in double quotes.');
        fail(start, `"${t.slice(0, 30)}" is not a valid number.`, 'Put double quotes around it if it is text.');
      }
      i = e;
      if (/^[+-]?0x[0-9a-f]+$/i.test(t)) { fix(start, `Changed hexadecimal ${t} to a normal number`); return (t[0] === '-' ? '-' : '') + BigInt(t.replace(/^[+-]/, '')).toString(); }
      if (/^[+-]?(Infinity|NaN|inf|nan)$/.test(t)) { fix(start, `Changed ${t} to null`); return 'null'; }
      if (/^-?0\d+$/.test(t)) { fix(start, `Kept ${t} as text because of its leading zero`); return JSON.stringify(t); }
      const u = t.replace(/^\+/, '').replace(/^(-?)\./, '$10.').replace(/\.(?=$|[eE])/, '.0');
      NUM.lastIndex = 0; const k = NUM.exec(u);
      if (k && k[0].length === u.length) { fix(start, `Rewrote ${t} as ${u}`); return u; }
      if (/^-?\d[\d_]*\d$/.test(t) && t.includes('_')) { const v = t.replace(/_/g, ''); if (!/^-?0\d/.test(v)) { fix(start, `Rewrote ${t} as ${v}`); return v; } }
      fix(start, `Put quotes around ${t.slice(0, 40)}`); return JSON.stringify(t);
    }
    const PY = { True: 'true', False: 'false', None: 'null', TRUE: 'true', FALSE: 'false', NULL: 'null', Null: 'null', undefined: 'null', NaN: 'null', Infinity: 'null', nil: 'null', nan: 'null', inf: 'null' };

    function word(closers) {
      const w = nextWord(i), start = i;
      if (w === 'true' || w === 'false' || w === 'null') { i += w.length; return w; }
      if (!repair) {
        if (w === 'True' || w === 'False' || w === 'None') fail(i, `${w} is written the Python way.`, `Use ${PY[w]} in JSON.`);
        if (w === 'undefined' || w === 'NaN' || w === 'Infinity') fail(i, `${w} is not allowed in JSON.`, 'Use null instead.');
        if (w) fail(i, `"${w.slice(0, 30)}" has no quotes.`, 'Text values need double quotes. Only true, false and null go without them.');
        const c = s[i];
        if (c === "'") fail(i, 'Single quotes are not allowed.', 'Use double quotes around names and text.');
        if (c === '\u201c' || c === '\u201d') fail(i, 'Curly quotes are not allowed.', 'Use straight double quotes. Word processors often change them.');
        if (c === '/') fail(i, 'JSON does not allow comments.', 'Remove the comment.');
        if (c === '#') fail(i, 'JSON does not allow comments.', 'Remove the comment.');
        if (c === ',') fail(i, 'There is a comma with no value before it.', 'Remove the extra comma.');
        fail(i, `Unexpected character ${JSON.stringify(c)}.`, 'A value was expected here: text in double quotes, a number, true, false, null, { or [.');
      }
      if (PY[w] !== undefined) { i += w.length; fix(start, `Changed ${w} to ${PY[w]}`); return PY[w]; }
      if (/^[urbURB]{1,2}$/.test(w) && isQuote(s[i + w.length])) { i += w.length; fix(start, `Removed the Python ${w} before a text value`); return string(); }
      if (/^(ObjectId|ISODate|NumberLong|NumberInt|NumberDecimal|Date|UUID|datetime|Decimal|OrderedDict|set|dict)$/.test(w) && s[i + w.length] === '(') {
        i += w.length + 1; skip(); fix(start, `Removed the wrapper ${w}( )`); if (s[i] === ')') { i++; return 'null'; } const v = value(')'); skip(); if (s[i] === ')') i++; return v;
      }
      let e = i; while (e < n && s[e] !== '\n' && s[e] !== '\r' && ',]}'.indexOf(s[e]) < 0) e++;
      const t = s.slice(i, e).trim();
      if (!t || (!w && !/^[^\s,\]}:{["']/.test(t))) fail(i, `Unexpected character ${JSON.stringify(s[i])}.`, 'This could not be repaired automatically. Fix it by hand and try again.');
      i += s.slice(i, e).trimEnd().length; fix(start, `Put quotes around ${t.slice(0, 40)}`); return JSON.stringify(t);
    }

    function value(closer) {
      skip();
      if (i >= n) { if (repair) { fix(i, 'Added null for a missing value'); return 'null'; } fail(n, 'The text ends before the JSON is complete.', 'A value is missing at the end.'); }
      const c = s[i];
      if (c === '{') return object();
      if (c === '[') return array(']');
      if (repair && c === '(') { fix(i, 'Changed a Python tuple ( ) to a list [ ]'); return array(')'); }
      if (isQuote(c)) return string();
      if (c === '-' || c === '+' || (c >= '0' && c <= '9') || (c === '.' && /\d/.test(s[i + 1] || ''))) {
        if (repair && /^\d[\d.:-]*[\p{L}T:][^,\]}\n]*/u.test(s.slice(i, i + 60)) && !/^\d+(\.\d+)?e[+-]?\d+\b/i.test(s.slice(i, i + 40)) && !/^0x/i.test(s.slice(i, i + 2)) || (repair && /^\d+[-/.]\d+[-/.]/.test(s.slice(i, i + 40)))) { let e = i; while (e < n && '\n\r,]}'.indexOf(s[e]) < 0) e++; const t = s.slice(i, e).trim(); fix(i, `Put quotes around ${t.slice(0, 40)}`); i += s.slice(i, e).trimEnd().length; return JSON.stringify(t); }
        return number();
      }
      return word(closer);
    }
    const deeper = p => { if (++depth > MAXDEPTH) fail(p, `The data is nested more than ${MAXDEPTH} levels deep.`, 'This tool stops there to keep the page stable.'); };

    function array(end) {
      const open = i; deeper(i); i++; const v = [];
      skip(); if (s[i] === end) { i++; depth--; return { k: null, v }; }
      for (;;) {
        skip();
        if (repair) { while (s[i] === ',') { fix(i, 'Removed an extra comma'); i++; skip(); } if (s[i] === end) { i++; depth--; return { k: null, v }; } }
        if (i >= n) { if (repair) { fix(n, `Added a missing ${end === ')' ? ']' : end}`); depth--; return { k: null, v }; } const w = where(s, open); fail(n, 'The text ends before the list is closed.', `Add the missing ] for the list that starts on line ${w.line}.`); }
        if (!repair && s[i] === ']') fail(s.lastIndexOf(',', i), 'There is a comma after the last item.', 'Remove the comma before ].');
        v.push(value(end)); skip();
        const c = s[i];
        if (c === ',') { const at = i; i++; skip(); if (s[i] === end) { if (repair) { fix(at, `Removed a comma before ${end}`); } else fail(at, 'There is a comma after the last item.', `Remove the comma before ${end}.`); i++; depth--; return { k: null, v }; } continue; }
        if (c === end) { i++; depth--; return { k: null, v }; }
        if (i >= n) { if (repair) { fix(n, `Added a missing ${end === ')' ? ']' : end}`); depth--; return { k: null, v }; } const w = where(s, open); fail(n, 'The text ends before the list is closed.', `Add the missing ] for the list that starts on line ${w.line}.`); }
        if (!repair) { if (c === '}') fail(i, 'A list is closed with } instead of ].', `The list starts on line ${where(s, open).line}.`); if (c === ':') fail(i, 'A list cannot hold "name": value pairs.', 'Use { } around them, or remove the name.'); if (c === '/' || c === '#') fail(i, 'JSON does not allow comments.', 'Remove the comment.'); fail(i, 'A comma is missing between two items.', 'Add a comma before this.'); }
        if (c === '}' || c === ']' || c === ')' || c === ';') { fix(i, 'Added a missing ]'); depth--; return { k: null, v }; }
        fix(i, 'Added a missing comma');
      }
    }
    function object() {
      const open = i; deeper(i); i++; const k = [], v = [];
      skip(); if (s[i] === '}') { i++; depth--; return { k, v }; }
      for (;;) {
        skip();
        if (repair) { while (s[i] === ',') { fix(i, 'Removed an extra comma'); i++; skip(); } if (s[i] === '}') { i++; depth--; return { k, v }; } }
        if (i >= n) { if (repair) { fix(n, 'Added a missing }'); depth--; return { k, v }; } fail(n, 'The text ends before the object is closed.', `Add the missing } for the object that starts on line ${where(s, open).line}.`); }
        const c = s[i]; let key;
        if (isQuote(c)) key = string();
        else if (!repair) {
          if (c === '}') fail(s.lastIndexOf(',', i), 'There is a comma after the last item.', 'Remove the comma before }.');
          if (c === "'") fail(i, 'Single quotes are not allowed.', 'Use double quotes around names and text.');
          if (c === '\u201c' || c === '\u201d') fail(i, 'Curly quotes are not allowed.', 'Use straight double quotes. Word processors often change them.');
          if (c === '/' || c === '#') fail(i, 'JSON does not allow comments.', 'Remove the comment.');
          if (c === ',') fail(i, 'There is an extra comma.', 'Remove one of the commas.');
          const w = nextWord(i); if (w) fail(i, `The name ${w.slice(0, 40)} has no quotes.`, `Write it as "${w.slice(0, 40)}".`);
          fail(i, `Unexpected character ${JSON.stringify(c)}.`, 'A name in double quotes was expected here.');
        } else {
          const w = nextWord(i); if (!w) { if (c === ']' || c === ')') { fix(i, `Added a missing }`); depth--; return { k, v }; } fail(i, `Unexpected character ${JSON.stringify(c)}.`, 'This could not be repaired automatically. Fix it by hand and try again.'); }
          fix(i, `Put quotes around the name ${w.slice(0, 40)}`); key = JSON.stringify(w); i += w.length;
        }
        skip();
        if (s[i] !== ':') { if (!repair) fail(i, 'A colon is missing after the name.', `Write ${key.slice(0, 40)}: followed by the value.`); if (s[i] === '=') { const a = i; i += s[i + 1] === '>' ? 2 : 1; fix(a, 'Changed = to a colon'); } else if (i >= n || s[i] === ',' || s[i] === '}') { fix(i, 'Added null for a missing value'); k.push(key); v.push('null'); if (i >= n) { fix(n, 'Added a missing }'); depth--; return { k, v }; } if (s[i] === '}') { i++; depth--; return { k, v }; } i++; continue; } else fix(i, 'Added a missing colon'); } else i++;
        skip();
        if (s[i] === ',' || s[i] === '}') { if (!repair) fail(i, 'The value is missing after the colon.', 'Add a value, or null if there is none.'); fix(i, 'Added null for a missing value'); k.push(key); v.push('null'); } else { k.push(key); v.push(value('}')); }
        skip();
        const d = s[i];
        if (d === ',') { const at = i; i++; skip(); if (s[i] === '}') { if (repair) fix(at, 'Removed a comma before }'); else fail(at, 'There is a comma after the last item.', 'Remove the comma before }.'); i++; depth--; return { k, v }; } continue; }
        if (d === '}') { i++; depth--; return { k, v }; }
        if (i >= n) { if (repair) { fix(n, 'Added a missing }'); depth--; return { k, v }; } fail(n, 'The text ends before the object is closed.', `Add the missing } for the object that starts on line ${where(s, open).line}.`); }
        if (!repair) { if (d === ']') fail(i, 'An object is closed with ] instead of }.', `The object starts on line ${where(s, open).line}.`); if (d === '/' || d === '#') fail(i, 'JSON does not allow comments.', 'Remove the comment.'); fail(i, 'A comma is missing between two items.', 'Add a comma before this.'); }
        if (d === ']' || d === ')' || d === ';') { fix(i, 'Added a missing }'); depth--; return { k, v }; }
        if (d === '\\' ) fail(i, 'Unexpected character "\\\\".', 'This could not be repaired automatically. Fix it by hand and try again.');
        fix(i, 'Added a missing comma');
      }
    }

    skip();
    if (i >= n) fail(i, 'There is no JSON here yet.', 'Paste JSON or open a file.');
    let tail = '';
    if (repair) {
      let m = /^```[a-z0-9]*[ \t]*\r?\n/i.exec(s.slice(i, i + 40)); if (m) { fix(i, 'Removed the ``` marks around the code'); i += m[0].length; skip(); tail = '```'; }
      m = /^(?:export\s+default\s+|module\.exports\s*=\s*|(?:var|let|const)\s+[\w$]+\s*=\s*|[\w$.]+\s*=\s*(?=[{["']))/.exec(s.slice(i, i + 200)); if (m) { fix(i, `Removed ${m[0].trim()} before the data`); i += m[0].length; skip(); }
      m = /^[\w$.]+\s*\(\s*(?=[{[])/.exec(s.slice(i, i + 200)); if (m && !/^(set|dict|OrderedDict)\b/.test(m[0])) { fix(i, `Removed the function call ${m[0].trim()} )`); i += m[0].length; skip(); }
    }
    const values = [value()];
    for (;;) {
      skip();
      if (repair) { let go = true; while (go) { go = false; if (tail && s.startsWith(tail, i)) { i = n; go = false; } else if (s[i] === ';' || s[i] === ')') { fix(i, `Removed ${s[i]} after the data`); i++; skip(); go = true; } else if (s[i] === '}' || s[i] === ']') { fix(i, `Removed an extra ${s[i]}`); i++; skip(); go = true; } else if (s[i] === ',') { fix(i, 'Removed an extra comma'); i++; skip(); go = true; } } }
      if (i >= n) break;
      if (multi || repair) { values.push(value()); continue; }
      const c = s[i];
      if (c === '}' || c === ']') fail(i, `There is an extra ${c}.`, 'Remove it, or check for a missing opening bracket.');
      if (c === ',') fail(i, 'There is a comma after the end of the data.', 'Remove it, or put [ ] around the whole list.');
      if (c === '/' || c === '#') fail(i, 'JSON does not allow comments.', 'Remove the comment.');
      fail(i, 'There is more text after the end of the JSON.', 'One file holds one value. If each line is its own value, this is JSON Lines: put [ ] around the lines and commas between them.');
    }
    let root = values[0];
    if (repair && values.length > 1) { fix(0, `Put ${values.length} separate values into one list`); root = { k: null, v: values }; }
    fixes.sort((a, b) => a.pos - b.pos);
    // line numbers for the change list, in one pass
    let line = 1, last = -1, p = s.indexOf('\n');
    for (const f of fixes) { while (p >= 0 && p < f.pos) { line++; last = p; p = s.indexOf('\n', p + 1); } f.line = line; f.col = f.pos - last; }
    return { root, values, fixes, fixCount };
  }

  // ---- output ----
  function stringify(root, indent, sort) {
    const pad = indent === 'tab' ? '\t' : ' '.repeat(Number(indent) || 0), nl = pad ? '\n' : '', colon = pad ? ': ' : ':';
    const out = []; let buf = '';
    const add = t => { buf += t; if (buf.length > 65536) { out.push(buf); buf = ''; } };
    const pads = ['']; const P = d => { while (pads.length <= d) pads.push(pads[pads.length - 1] + pad); return pads[d]; };
    (function w(node, d) {
      if (!isC(node)) return add(node);
      const { k, v } = node, open = k ? '{' : '[', close = k ? '}' : ']';
      if (!v.length) return add(open + close);
      add(open); let order = null;
      if (k && sort) { const names = k.map(dec); order = names.map((_, x) => x).sort((a, b) => (names[a] < names[b] ? -1 : names[a] > names[b] ? 1 : a - b)); }
      for (let x = 0; x < v.length; x++) { const y = order ? order[x] : x; add((x ? ',' : '') + nl + P(pad ? d + 1 : 0) + (k ? k[y] + colon : '')); w(v[y], d + 1); }
      add(nl + P(pad ? d : 0) + close);
    })(root, 0);
    out.push(buf); return out.join('');
  }

  const step = (key, arr) => (arr ? `[${key}]` : /^[A-Za-z_$][\w$]*$/.test(key) ? '.' + key : `[${"'" + key.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/[\u0000-\u001f]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0')) + "'"}]`);
  function risky(raw) { // true when a normal JSON reader (double precision) would change this number
    if (raw.length < 16 && !/[eE]/.test(raw)) return false;
    const v = Number(raw); if (!Number.isFinite(v)) return true;
    if (/^-?\d+$/.test(raw)) return BigInt(v) !== BigInt(raw);
    const m = /^-?(\d+)(?:\.(\d+))?(?:[eE]([+-]?\d+))?$/.exec(raw); const norm = (a, b, e) => { let d = (a + (b || '')).replace(/^0+/, ''), x = Number(e || 0) - (b || '').length; const t = /0*$/.exec(d)[0].length; d = d.slice(0, d.length - t); return d ? d + 'e' + (x + t) : '0'; };
    const w = /^-?(\d+)(?:\.(\d+))?(?:[eE]([+-]?\d+))?$/.exec(String(v)); return norm(m[1], m[2], m[3]) !== norm(w[1], w[2], w[3]);
  }
  function inspect(root) {
    const st = { objects: 0, arrays: 0, keys: 0, strings: 0, numbers: 0, booleans: 0, nulls: 0, depth: 0 }, big = [], dup = []; let bigCount = 0, dupCount = 0;
    const path = [];
    (function w(node, d) {
      if (d > st.depth) st.depth = d;
      if (!isC(node)) { const c = node[0]; if (c === '"') st.strings++; else if (c === 'n') st.nulls++; else if (c === 't' || c === 'f') st.booleans++; else { st.numbers++; if (risky(node)) { bigCount++; if (big.length < 50) big.push({ path: '$' + path.join(''), raw: node, js: String(Number(node)) }); } } return; }
      if (node.k) {
        st.objects++; st.keys += node.k.length; const seen = new Set();
        for (let x = 0; x < node.v.length; x++) { const key = dec(node.k[x]); if (seen.has(key)) { dupCount++; if (dup.length < 50) dup.push({ path: '$' + path.join('') + step(key), key }); } seen.add(key); path.push(step(key)); w(node.v[x], d + 1); path.pop(); }
      } else { st.arrays++; for (let x = 0; x < node.v.length; x++) { path.push(`[${x}]`); w(node.v[x], d + 1); path.pop(); } }
    })(root, 0);
    return { stats: st, big, bigCount, dup, dupCount };
  }

  // ---- state for the tree view ----
  let doc = null;
  const at = idx => { let x = doc; for (const p of idx) x = x.v[p]; return x; };
  const pathOf = idx => { let x = doc, p = '$'; for (const q of idx) { p += x.k ? step(dec(x.k[q])) : `[${q}]`; x = x.v[q]; } return p; };
  const info = (node, key, i) => { const t = typeOf(node); return isC(node) ? { i, key, t, n: node.v.length } : { i, key, t, text: node.length > 400 ? node.slice(0, 400) + '\u2026' : node }; };

  function process(text, o) {
    o = o || {}; let r;
    try { r = parse(text, { repair: o.repair }); } catch (e) {
      if (!e || !e.json) throw e;
      doc = null; let fixable = false;
      if (!o.repair) { try { parse(text, { repair: true }); fixable = e.msg !== 'There is no JSON here yet.'; } catch (x) { if (!x || !x.json) throw x; } }
      const from = text.lastIndexOf('\n', e.pos - 1) + 1; let to = text.indexOf('\n', e.pos); if (to < 0) to = text.length;
      const a = Math.max(from, e.pos - 60), b = Math.min(to, e.pos + 60);
      return { ok: false, error: { msg: e.msg, hint: e.hint, pos: e.pos, line: e.line, col: e.col, before: (a > from ? '\u2026' : '') + text.slice(a, e.pos), at: text.slice(e.pos, Math.min(b, e.pos + 1)), after: text.slice(e.pos + 1, b).replace(/\r$/, '') }, fixable };
    }
    doc = r.root;
    const out = stringify(doc, o.indent, o.sort), min = o.indent ? stringify(doc, 0, false).length : out.length;
    if (o.sort) doc = (function s(x) { if (!isC(x)) return x; if (!x.k) return { k: null, v: x.v.map(s) }; const names = x.k.map(dec), ord = names.map((_, q) => q).sort((a, b) => (names[a] < names[b] ? -1 : names[a] > names[b] ? 1 : a - b)); return { k: ord.map(q => x.k[q]), v: ord.map(q => s(x.v[q])) }; })(doc);
    return { ok: true, out, min, fixes: r.fixes.map(f => ({ line: f.line, msg: f.msg })), fixCount: r.fixCount, root: info(doc, null, -1), ...inspect(doc) };
  }
  function children(idx, from, count) { const x = at(idx), out = []; for (let q = from; q < Math.min(x.v.length, from + count); q++) out.push(info(x.v[q], x.k ? dec(x.k[q]) : String(q), q)); return out; }
  function search(term, limit) {
    const q = String(term).toLowerCase(), out = []; let total = 0; if (!doc || !q) return { total, out };
    const idx = [];
    (function w(node, key) {
      const hit = (key != null && key.toLowerCase().includes(q)) || (!isC(node) && (node[0] === '"' ? dec(node) : node).toLowerCase().includes(q));
      if (hit) { total++; if (out.length < limit) out.push(idx.slice()); }
      if (isC(node)) for (let x = 0; x < node.v.length; x++) { idx.push(x); w(node.v[x], node.k ? dec(node.k[x]) : null); idx.pop(); }
    })(doc, null);
    return { total, out };
  }
  const valueAt = (idx, indent) => { const x = at(idx); return isC(x) ? stringify(x, indent, false) : x[0] === '"' ? dec(x) : x; };
  return { parse, stringify, inspect, process, children, search, valueAt, pathOf, where, dec, typeOf, isC, step, risky };
}
