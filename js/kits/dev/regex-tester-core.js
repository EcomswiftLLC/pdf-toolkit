// Regular expressions: running them (in a Worker), reading them (own parser), judging speed, and writing them for other languages.

// ---- the part that runs in the Worker: self-contained ----
export function regexRunner() {
  function expand(tpl, m, text, groups) { // the replacement rules of String.prototype.replace
    let o = ''; const n = m.length - 1;
    for (let i = 0; i < tpl.length; i++) {
      const c = tpl[i], d = tpl[i + 1];
      if (c !== '$' || d === undefined) { o += c; continue; }
      if (d === '$') { o += '$'; i++; } else if (d === '&') { o += m[0]; i++; } else if (d === '`') { o += text.slice(0, m.index); i++; } else if (d === "'") { o += text.slice(m.index + m[0].length); i++; }
      else if (d >= '0' && d <= '9') {
        const two = tpl.slice(i + 1, i + 3), k2 = /^\d\d$/.test(two) ? Number(two) : 0, k1 = Number(d);
        if (k2 >= 1 && k2 <= n) { o += m[k2] ?? ''; i += 2; } else if (k1 >= 1 && k1 <= n) { o += m[k1] ?? ''; i++; } else o += c;
      } else if (d === '<' && groups) { const e = tpl.indexOf('>', i + 2); if (e < 0) { o += c; continue; } o += groups[tpl.slice(i + 2, e)] ?? ''; i = e; }
      else o += c;
    }
    return o;
  }
  const make = (p, f) => new RegExp(p, f);
  function run(p, flags, text, o = {}) {
    let re, hasD = true; const f = flags.replace('d', '');
    try { make(p, flags); } catch (e) { return { ok: false, error: String(e.message).replace(/^Invalid regular expression: (\/.*\/[a-z]*: )?/s, '') }; }
    try { re = make(p, f + 'd'); } catch (e) { re = make(p, f); hasD = false; }
    const all = /[gy]/.test(f), keep = o.keep || 5000, res = [], names = [], t0 = Date.now(); let count = 0, m;
    const out = { ok: true, matches: res, groupCount: make(p + '|', f.replace(/[gy]/g, '')).exec('').length - 1, names };
    const wantR = o.replace != null, wantL = o.list != null; let rep = '', last = 0; const list = []; let size = 0;
    const g = f.includes('g'); re.lastIndex = 0;
    while ((m = re.exec(text))) {
      count++;
      if (res.length < keep) res.push({ s: m.index, e: m.index + m[0].length, g: Array.from({ length: m.length - 1 }, (_, i) => (m[i + 1] === undefined ? null : hasD && m.indices[i + 1] ? [m.indices[i + 1][0], m.indices[i + 1][1], m[i + 1]] : [-1, -1, m[i + 1]])) });
      if (m.groups && !names.length) for (const k of Object.keys(m.groups)) names.push(k);
      if (wantR && size < 4e7) { const x = expand(o.replace, m, text, m.groups); rep += text.slice(last, m.index) + x; last = m.index + m[0].length; size += x.length; }
      if (wantL && list.length < 200000) list.push(expand(o.list, m, text, m.groups));
      if (!g) break;
      if (m[0] === '') { const cp = /[uv]/.test(f) ? text.codePointAt(re.lastIndex) : 0; re.lastIndex += cp > 0xffff ? 2 : 1; if (re.lastIndex > text.length) break; }
    }
    out.count = count; out.all = all; if (wantR) out.replaced = rep + text.slice(last); if (wantL) out.list = list;
    if (o.split) { const parts = text.split(make(p, f)); out.parts = parts.slice(0, 20000).map(x => x ?? null); out.partCount = parts.length; }
    out.ms = Date.now() - t0; return out;
  }
  function cases(p, flags, list) { let re; try { re = make(p, flags.replace(/[gy]/g, '')); } catch (e) { return null; } return list.map(t => { const m = re.exec(t); return m ? { hit: m[0], full: m[0] === t } : null; }); }
  return { run, cases, expand };
}

// ---- parser ----
const isHex = s => /^[0-9a-fA-F]+$/.test(s);
export function parseRegex(p, flags = '') {
  const u = /[uv]/.test(flags), v = flags.includes('v'); let i = 0, n = 0; const names = [];
  { let cls = 0, total = 0; for (let k = 0; k < p.length; k++) { const c = p[k]; if (c === '\\') k++; else if (cls) { if (c === '[' && v) cls++; else if (c === ']') cls--; } else if (c === '[') cls = 1; else if (c === '(') { if (p[k + 1] !== '?') total++; else { const m = /^\(\?<([^>=!][^>]*)>/.exec(p.slice(k, k + 200)); if (m) { total++; names.push(m[1]); } } } } var groups = total; }
  const node = (type, start, x) => ({ type, start, end: i, raw: p.slice(start, i), ...x });
  function alt() { const s = i, alts = [seq()]; while (p[i] === '|') { i++; alts.push(seq()); } return alts.length === 1 ? alts[0] : node('alt', s, { kids: alts }); }
  function seq() { const s = i, kids = []; while (i < p.length && p[i] !== '|' && p[i] !== ')') kids.push(term()); return node('seq', s, { kids }); }
  function term() {
    const s = i, a = atom(); const q = quant(); if (!q) return a;
    return node('quant', s, { kids: [a], min: q[0], max: q[1], lazy: q[2], q: q[3] });
  }
  function quant() {
    const s = i; let min, max; const c = p[i];
    if (c === '*') { min = 0; max = Infinity; i++; } else if (c === '+') { min = 1; max = Infinity; i++; } else if (c === '?') { min = 0; max = 1; i++; }
    else if (c === '{') { const m = /^\{(\d+)(,(\d*))?\}/.exec(p.slice(i, i + 40)); if (!m) return null; min = Number(m[1]); max = m[2] ? (m[3] ? Number(m[3]) : Infinity) : min; i += m[0].length; } else return null;
    let lazy = false; if (p[i] === '?') { lazy = true; i++; } return [min, max, lazy, p.slice(s, i)];
  }
  function atom() {
    const s = i, c = p[i];
    if (c === '^' || c === '$') { i++; return node('assert', s, { k: c }); }
    if (c === '.') { i++; return node('dot', s); }
    if (c === '[') return cls();
    if (c === '(') {
      i++; let x = { k: 'capture' };
      if (p[i] === '?') {
        const r = p.slice(i, i + 200); let m;
        if ((m = /^\?(=|!|<=|<!)/.exec(r))) { x = { k: 'look', behind: m[1][0] === '<', neg: m[1].endsWith('!') }; i += m[0].length; }
        else if ((m = /^\?<([^>]+)>/.exec(r))) { x = { k: 'capture', name: m[1] }; i += m[0].length; }
        else if ((m = /^\?([ims]*)(?:-([ims]*))?:/.exec(r))) { x = { k: 'group', on: m[1], off: m[2] || '' }; i += m[0].length; }
        else i++;
      }
      if (x.k === 'capture') x.n = ++n;
      const body = alt(); if (p[i] === ')') i++; else x.open = true;
      return node(x.k === 'look' ? 'look' : 'group', s, { ...x, kids: [body] });
    }
    if (c === '\\') return esc(false);
    const cp = u ? p.codePointAt(i) : p.charCodeAt(i); i += cp > 0xffff ? 2 : 1; return node('char', s, { cp });
  }
  function esc(inCls) {
    const s = i; i++; const c = p[i]; if (c === undefined) return node('char', s, { cp: 92 }); i++;
    if (!inCls && (c === 'b' || c === 'B')) return node('assert', s, { k: '\\' + c });
    if (inCls && c === 'b') return node('char', s, { cp: 8 });
    if ('dDwWsS'.includes(c)) return node('set', s, { k: c });
    if ((c === 'p' || c === 'P') && u) { const m = /^\{([^}]*)\}/.exec(p.slice(i, i + 80)); if (m) { i += m[0].length; return node('prop', s, { neg: c === 'P', name: m[1] }); } }
    const ctl = { n: 10, r: 13, t: 9, v: 11, f: 12 }[c]; if (ctl) return node('char', s, { cp: ctl });
    if (c === 'c' && /[A-Za-z]/.test(p[i] || '')) { const cp = p.charCodeAt(i) % 32; i++; return node('char', s, { cp }); }
    if (c === 'x' && isHex(p.slice(i, i + 2)) && p.slice(i, i + 2).length === 2) { const cp = parseInt(p.slice(i, i + 2), 16); i += 2; return node('char', s, { cp }); }
    if (c === 'u') {
      const m = u && /^\{([0-9a-fA-F]+)\}/.exec(p.slice(i, i + 20)); if (m) { i += m[0].length; return node('char', s, { cp: parseInt(m[1], 16) }); }
      const h4 = p.slice(i, i + 4); if (h4.length === 4 && isHex(h4)) { let cp = parseInt(h4, 16); i += 4; if (u && cp >= 0xd800 && cp < 0xdc00) { const l = /^\\u([dD][c-fC-F][0-9a-fA-F]{2})/.exec(p.slice(i, i + 6)); if (l) { cp = (cp - 0xd800) * 1024 + parseInt(l[1], 16) - 0xdc00 + 0x10000; i += 6; } } return node('char', s, { cp }); }
    }
    if (!inCls && c === 'k' && (u || names.length)) { const m = /^<([^>]+)>/.exec(p.slice(i, i + 100)); if (m) { i += m[0].length; return node('ref', s, { name: m[1] }); } }
    if (/[1-9]/.test(c) && !inCls) { const m = /^\d*/.exec(p.slice(i, i + 5)), k = Number(c + m[0]); if (u || k <= groups) { i += m[0].length; return node('ref', s, { n: k }); } }
    if (/[0-7]/.test(c) && !u) { const m = /^(?:[0-3][0-7]{0,2}|[4-7][0-7]?)/.exec(p.slice(i - 1, i + 2)); i += m[0].length - 1; return node('char', s, { cp: parseInt(m[0], 8), octal: m[0].length > 1 || c !== '0' }); }
    if (c === '0') return node('char', s, { cp: 0 });
    const cp = u ? p.codePointAt(i - 1) : p.charCodeAt(i - 1); if (cp > 0xffff) i++; return node('char', s, { cp, esc: true });
  }
  function cls() {
    const s = i; i++; let neg = false; if (p[i] === '^') { neg = true; i++; } const kids = []; let op = null;
    while (i < p.length && p[i] !== ']') {
      if (v && (p.startsWith('--', i) || p.startsWith('&&', i))) { op = p.slice(i, i + 2); i += 2; continue; }
      if (v && p[i] === '[') { kids.push(cls()); continue; }
      if (v && p.startsWith('\\q{', i)) { const st = i, e = p.indexOf('}', i); i = e < 0 ? p.length : e + 1; kids.push(node('strings', st, { list: p.slice(st + 3, i - 1).split('|') })); continue; }
      const st = i, a = one();
      if (p[i] === '-' && p[i + 1] !== ']' && p[i + 1] !== undefined && a.type === 'char' && !(v && p[i + 1] === '-')) {
        const back = i; i++; const b = one(); if (b.type === 'char') { kids.push(node('range', st, { from: a.cp, to: b.cp, a: a.raw, b: b.raw })); continue; } i = back;
      }
      kids.push(a);
    }
    i++; return node('class', s, { neg, kids, op });
  }
  function one() { if (p[i] === '\\') return esc(true); const s = i, cp = u ? p.codePointAt(i) : p.charCodeAt(i); i += cp > 0xffff ? 2 : 1; return node('char', s, { cp }); }
  let tree = alt(); if (i < p.length) { const rest = i; i = p.length; tree = node('seq', 0, { kids: [tree, node('char', rest, { cp: p.charCodeAt(rest) })] }); }
  return { tree, groups, names };
}

// ---- plain English ----
const NAMED = { 0: 'null character', 8: 'backspace', 9: 'tab', 10: 'line feed (new line)', 11: 'vertical tab', 12: 'form feed', 13: 'carriage return', 32: 'space', 160: 'no-break space', 0x200b: 'zero-width space', 0xfeff: 'byte order mark' };
export const charName = cp => (NAMED[cp] ? NAMED[cp] : cp < 32 || (cp >= 127 && cp < 160) || (cp >= 0xd800 && cp < 0xe000) ? 'U+' + cp.toString(16).toUpperCase().padStart(4, '0') : `\u201c${String.fromCodePoint(cp)}\u201d`);
const SETS = { d: 'a digit, 0 to 9', D: 'any character that is not a digit', w: 'a word character: a to z, A to Z, 0 to 9 or _', W: 'any character that is not a word character', s: 'white space: space, tab, line break and similar', S: 'any character that is not white space' };
const PROPS = { L: 'letter', Letter: 'letter', Lu: 'uppercase letter', Ll: 'lowercase letter', N: 'number', Nd: 'decimal digit', P: 'punctuation mark', S: 'symbol', Sc: 'currency symbol', Z: 'separator', Zs: 'space separator', M: 'combining mark', C: 'control or unassigned character', Alphabetic: 'letter-like character', Emoji: 'emoji character (this includes the digits 0 to 9, # and *)', Emoji_Presentation: 'character shown as an emoji', Extended_Pictographic: 'pictograph', White_Space: 'white space character', Uppercase: 'uppercase character', Lowercase: 'lowercase character', RGI_Emoji: 'complete emoji, including joined ones', ASCII: 'ASCII character', Any: 'character' };
const propName = x => { const m = /^(Script|sc|Script_Extensions|scx|General_Category|gc)=(.+)$/.exec(x); if (m) return m[1][0] === 'g' || m[1][0] === 'G' ? (PROPS[m[2]] || m[2]) : `character of the ${m[2].replace(/_/g, ' ')} script`; return PROPS[x] || `character with the Unicode property ${x.replace(/_/g, ' ')}`; };
const an = t => (/^[aeiou]/i.test(t) && !/^(un|one)/i.test(t) ? 'an ' : 'a ') + t;
const times = (min, max) => (min === 0 && max === 1 ? 'optional: zero or one time' : min === 0 && max === Infinity ? 'zero or more times' : min === 1 && max === Infinity ? 'one or more times' : max === Infinity ? `${min} or more times` : min === max ? (min === 1 ? 'exactly once' : `exactly ${min} times`) : `${min} to ${max} times`);
export function explain(ast, flags = '') {
  const m = flags.includes('m'), s = flags.includes('s');
  const part = k => (k.type === 'range' ? `${charName(k.from)} to ${charName(k.to)}` : k.type === 'char' ? charName(k.cp) : k.type === 'set' ? SETS[k.k] : k.type === 'prop' ? (k.neg ? `anything except ${an(propName(k.name))}` : an(propName(k.name))) : k.type === 'strings' ? `the text ${k.list.map(x => `\u201c${x}\u201d`).join(' or ')}` : k.type === 'class' ? 'the set ' + k.raw : k.raw);
  function walk(n) {
    const o = (text, kids) => ({ raw: n.raw, start: n.start, end: n.end, text, kids: kids || [] });
    switch (n.type) {
      case 'alt': return o(`Any one of ${n.kids.length} choices, tried from left to right`, n.kids.map((k, i) => ({ raw: k.raw, start: k.start, end: k.end, text: `Choice ${i + 1}${k.kids.length ? '' : ': nothing at all'}`, kids: kidsOf(k) })));
      case 'seq': return o('In this order', kidsOf(n));
      case 'quant': {
        const a = walk(n.kids[0]), how = times(n.min, n.max), fixed = n.min === n.max;
        const greedy = fixed ? (n.lazy ? ' The ? after a fixed count changes nothing.' : '') : n.lazy ? ' Lazy: takes as few as possible, then more only if the rest needs it.' : ' Greedy: takes as many as possible, then gives some back if the rest needs it.';
        const simple = !a.kids.length;
        return { ...o(simple ? `${a.text}, ${how}.${greedy}` : `The part below, ${how}.${greedy}`, simple ? [] : [a]) };
      }
      case 'group': { const inner = kidsOf(n.kids[0]); if (n.k === 'capture') return o(n.name ? `Group ${n.n}, named \u201c${n.name}\u201d. What it matches is kept.` : `Group ${n.n}. What it matches is kept.`, inner); return o(n.on || n.off ? `Group that is not kept${n.on ? `, with ${[...n.on].map(f => FLAG_NAMES[f]).join(' and ')} on` : ''}${n.off ? `, with ${[...n.off].map(f => FLAG_NAMES[f]).join(' and ')} off` : ''}` : 'Group used only to hold parts together. It is not kept.', inner); }
      case 'look': return o(`${n.neg ? 'Must not be' : 'Must be'} ${n.behind ? 'just before this point' : 'coming next'}. It is checked but not included in the match.`, kidsOf(n.kids[0]));
      case 'ref': return o(n.name ? `The same text that group \u201c${n.name}\u201d matched` : `The same text that group ${n.n} matched`);
      case 'assert': return o(n.k === '^' ? (m ? 'Start of the text or of any line' : 'Start of the text') : n.k === '$' ? (m ? 'End of the text or of any line' : 'End of the text') : n.k === '\\b' ? 'Word boundary: the edge between a word character and anything else' : 'Not a word boundary');
      case 'dot': return o(s ? 'Any character, line breaks included' : 'Any character except a line break');
      case 'set': return o(cap(SETS[n.k]));
      case 'prop': return o(n.neg ? `Any character except ${an(propName(n.name))}` : cap(an(propName(n.name))));
      case 'class': {
        if (!n.kids.length) return o(n.neg ? 'Any character at all' : 'Nothing: an empty set can never match');
        if (n.op) return o(`${n.neg ? 'Any character except those in' : 'One item from'} the ${n.op === '--' ? 'first set, minus the sets after it' : 'overlap of these sets'}: ${n.kids.map(part).join(n.op === '--' ? ', minus ' : ' and ')}`);
        const l = n.kids.map(part), list = l.length > 1 ? l.slice(0, -1).join(', ') + ' or ' + l[l.length - 1] : l[0]; return o(n.neg ? `One character that is not ${list}` : `One character: ${list}`);
      }
      default: return o(`The character ${charName(n.cp)}`);
    }
  }
  const cap = t => t[0].toUpperCase() + t.slice(1);
  function kidsOf(n) { // runs of plain characters read better as one piece of text
    if (n.type !== 'seq') return [walk(n)]; const out = []; let run = [];
    const flush = () => { if (run.length === 1) out.push(walk(run[0])); else if (run.length) out.push({ raw: run.map(x => x.raw).join(''), start: run[0].start, end: run[run.length - 1].end, text: `The text \u201c${run.map(x => String.fromCodePoint(x.cp)).join('')}\u201d`, kids: [] }); run = []; };
    for (const k of n.kids) { if (k.type === 'char' && k.cp >= 32 && !(k.cp >= 0xd800 && k.cp < 0xe000)) run.push(k); else { flush(); out.push(walk(k)); } } flush(); return out;
  }
  return kidsOf(ast.tree);
}
export const FLAG_NAMES = { i: 'ignore case', m: 'multiline', s: 'dot matches line breaks' };
export const FLAGS = [['g', 'Global', 'Find every match, not only the first'], ['i', 'Ignore case', 'Treat A and a as the same'], ['m', 'Multiline', '^ and $ also match at line breaks'], ['s', 'Dot all', 'The dot also matches line breaks'], ['u', 'Unicode', 'Read whole characters and allow \\p{...}'], ['v', 'Unicode sets', 'Like u, plus set subtraction and overlap in [ ]'], ['y', 'Sticky', 'Each match must start exactly where the last one ended'], ['d', 'Indices', 'Also report where each group starts and ends']];

// ---- speed: finds loops where one text can be split in many ways ----
const SAMPLE = [...Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)), '\n', '\t', '\r', '\u00e9', '\u4e2d', '\u00a0'];
export function speedRisk(ast, flags = '') {
  const pos = [], edges = new Map(), out = []; const f = flags.replace(/[gyd]/g, ''); let over = false;
  const link = (a, b) => { if (over) return; for (const x of a) for (const y of b) { const k = x * 4096 + y; edges.set(k, (edges.get(k) || 0) + 1); } };
  const NIL = { first: [], last: [], nul: true };
  function build(n) {
    if (pos.length > 220) { over = true; return NIL; }
    switch (n.type) {
      case 'char': case 'dot': case 'set': case 'prop': case 'class': { let re; try { re = new RegExp(`^(?:${n.raw})$`, f); } catch (e) { return NIL; } const set = new Set(); SAMPLE.forEach((c, i) => { if (re.test(c)) set.add(i); }); if (n.type === 'char' && !set.size) set.add(1000 + n.cp); pos.push({ set, n }); const p = [pos.length - 1]; return { first: p, last: p, nul: false }; }
      case 'group': return build(n.kids[0]);
      case 'look': return NIL;
      case 'alt': { const r = n.kids.map(build); return { first: r.flatMap(x => x.first), last: r.flatMap(x => x.last), nul: r.some(x => x.nul) }; }
      case 'seq': { let c = NIL; for (const k of n.kids) { const b = build(k); link(c.last, b.first); c = { first: c.nul ? [...c.first, ...b.first] : c.first, last: b.nul ? [...c.last, ...b.last] : b.last, nul: c.nul && b.nul }; } return c; }
      case 'quant': { if (n.max === 0) return NIL; const b = build(n.kids[0]); if (n.max === Infinity || n.max >= 10) { link(b.last, b.first); for (const p of b.first) if (n.max === Infinity) pos[p].loop = pos[p].loop || n; } return { first: b.first, last: b.last, nul: b.nul || n.min === 0 }; }
      default: return NIL;
    }
  }
  const looks = []; (function find(n) { if (n.type === 'look') looks.push(n.kids[0]); (n.kids || []).forEach(k => typeof k === 'object' && find(k)); })(ast.tree);
  for (const t of [ast.tree, ...looks]) {
    pos.length = 0; edges.clear(); over = false; build(t); if (over || pos.length > 220) { out.push({ level: 'info', text: 'This pattern is long, so its speed was not checked.' }); break; }
    const N = pos.length, next = Array.from({ length: N }, () => []); for (const [k, c] of edges) next[Math.floor(k / 4096)].push([k % 4096, c]);
    const meet = (a, b) => { for (const x of pos[a].set) if (pos[b].set.has(x)) return true; return false; };
    // exponential: from (q,q) two different paths come back to (q,q) on the same text
    let bad = null; const budget = { n: 400000 };
    for (let q = 0; q < N && !bad; q++) {
      const seen = new Set(), stack = [[q, q, 0]];
      while (stack.length && budget.n-- > 0) {
        const [a, b, diff] = stack.pop();
        for (const [x, c1] of next[a]) for (const [y] of next[b]) {
          if (!meet(x, y)) continue; const d = diff || (x !== y || (a === b && x === y && c1 > 1) ? 1 : 0);
          if (x === q && y === q && d) { bad = q; stack.length = 0; break; }
          const key = (x * N + y) * 2 + d; if (!seen.has(key)) { seen.add(key); stack.push([x, y, d]); }
        }
        if (bad !== null) break;
      }
      if (bad !== null) break;
    }
    if (bad !== null) { out.push({ level: 'warn', at: pos[bad].n, text: `The repeat of "${pos[bad].n.raw}" can split the same text in very many ways. On text that almost matches, the time can double with every extra character.`, fix: 'Make each repeat start with something the previous one cannot contain, or remove one of the nested repeats.' }); continue; }
    // quadratic: two loops that can share the same characters with nothing certain between them
    const loops = []; for (let q = 0; q < N; q++) if (next[q].some(([x]) => x === q)) loops.push(q);
    pair: for (const a of loops) for (const b of loops) {
      if (a === b || pos[a].n.start >= pos[b].n.start) continue;
      for (const c of pos[a].set) { if (!pos[b].set.has(c)) continue; const seen = new Set([a]), st = [a]; let hit = false; while (st.length) { const x = st.pop(); for (const [y] of next[x]) if (pos[y].set.has(c) && !seen.has(y)) { if (y === b) hit = true; seen.add(y); st.push(y); } } if (hit) { out.push({ level: 'info', at: pos[b].n, text: `The repeats of ${pos[a].n.raw} and ${pos[b].n.raw} can both take the same characters. On long text without a match, twice the length can take about four times as long.`, fix: 'This is fine for short text. For long text, narrow one of the two.' }); break pair; } }
    }
  }
  return out;
}

// ---- the same pattern for other languages ----
const GC = { Letter: 'L', Uppercase_Letter: 'Lu', Lowercase_Letter: 'Ll', Titlecase_Letter: 'Lt', Modifier_Letter: 'Lm', Other_Letter: 'Lo', Mark: 'M', Nonspacing_Mark: 'Mn', Spacing_Mark: 'Mc', Number: 'N', Decimal_Number: 'Nd', Letter_Number: 'Nl', Other_Number: 'No', Punctuation: 'P', Symbol: 'S', Math_Symbol: 'Sm', Currency_Symbol: 'Sc', Modifier_Symbol: 'Sk', Other_Symbol: 'So', Separator: 'Z', Space_Separator: 'Zs', Other: 'C', Control: 'Cc', Format: 'Cf' };
const isGC = x => /^(L[ultmo]?|M[nce]?|N[dlo]?|P[cdseifo]?|S[mcko]?|Z[slp]?|C[cfson]?)$/.test(x);
export function translate(ast, flags, lang) {
  const notes = [], note = t => { if (!notes.includes(t)) notes.push(t); }, m = flags.includes('m'), u = /[uv]/.test(flags); let fail = '';
  const X = (cp, w) => cp.toString(16).toUpperCase().padStart(w, '0');
  const code = cp => { // a character as an escape
    if (cp === 10) return '\\n'; if (cp === 13) return '\\r'; if (cp === 9) return '\\t'; if (cp < 256) return '\\x' + X(cp, 2);
    if (lang === 'php' || lang === 'go') return `\\x{${X(cp, 1)}}`; if (lang === 'java') return cp > 0xffff ? `\\x{${X(cp, 1)}}` : '\\u' + X(cp, 4); if (lang === 'python') return cp > 0xffff ? '\\U' + X(cp, 8) : '\\u' + X(cp, 4); if (lang === 'ruby') return `\\u{${X(cp, 1)}}`;
    if (cp > 0xffff) { const h = Math.floor((cp - 0x10000) / 1024) + 0xd800, l = ((cp - 0x10000) % 1024) + 0xdc00; return `\\u${X(h, 4)}\\u${X(l, 4)}`; } return '\\u' + X(cp, 4);
  };
  const ch = (cp, inCls) => {
    if (cp >= 0xd800 && cp < 0xe000) { note('The pattern holds half of a character above U+FFFF. Add the u flag here first.'); return String.fromCharCode(cp); }
    if (cp < 32 || (cp >= 127 && cp <= 160) || cp === 0x2028 || cp === 0x2029 || cp === 0xfeff || (cp >= 0x200b && cp <= 0x200f)) return code(cp); if (cp > 0xffff && lang === 'csharp' && inCls) { fail ||= 'C# reads a character above U+FFFF, such as most emoji, as two. Move it out of [ ] and write it as a choice with |.'; return code(cp); }
    const c = String.fromCodePoint(cp); return (inCls ? /[\\\]\[^&~|-]/ : /[\\^$.*+?()[\]{}|]/).test(c) || (lang === 'ruby' && c === '#') ? '\\' + c : c;
  };
  const prop = (n, neg) => {
    const x = n.name, mm = /^(?:Script|sc|Script_Extensions|scx)=(.+)$/.exec(x); let g = x.replace(/^(General_Category|gc)=/, ''); g = GC[g] || g; const P = neg ? '\\P' : '\\p';
    if (lang === 'python') { fail ||= 'Python\u2019s built-in re module has no \\p{...}. Install the third-party regex module, which reads it, and write import regex as re.'; return `${P}{${mm ? mm[1] : g}}`; }
    if (mm) { if (lang === 'csharp') { fail ||= `C# has no script classes, so ${n.raw} has to be written as a range of characters.`; } return lang === 'java' ? `${P}{Is${mm[1]}}` : `${P}{${mm[1]}}`; }
    if (isGC(g)) return `${P}{${g}}`; if (lang === 'java' && ['Alphabetic', 'Uppercase', 'Lowercase', 'White_Space'].includes(g)) return `${P}{Is${g}}`; if (lang === 'java' && /^(Emoji|Emoji_Presentation|Extended_Pictographic)$/.test(g)) { note(`\\p{Is${g}} needs Java 21 or newer.`); return `${P}{Is${g}}`; } if (lang === 'ruby' && ['Alphabetic', 'Uppercase', 'Lowercase', 'White_Space', 'Emoji'].includes(g)) return `${P}{${g}}`;
    fail ||= `${n.raw} has no direct match in this language.`; return `${P}{${g}}`;
  };
  function cls(n) {
    if (n.op || n.kids.some(k => k.type === 'class' || k.type === 'strings')) { fail ||= 'Set subtraction, overlap and nested sets from the v flag have to be rewritten by hand for this language.'; return n.raw; }
    if (!n.kids.length) return n.neg ? '[\\s\\S]' : lang === 'go' ? '[^\\x00-\\x{10FFFF}]' : '(?!)';
    return '[' + (n.neg ? '^' : '') + n.kids.map(k => (k.type === 'range' ? ch(k.from, true) + '-' + ch(k.to, true) : k.type === 'char' ? ch(k.cp, true) : k.type === 'set' ? set(k) : prop(k, k.neg))).join('') + ']';
  }
  function set(n) {
    const c = n.k.toLowerCase();
    if (c !== 's' && lang === 'python') note('In Python, \\d and \\w also match digits and letters of other scripts. Add re.ASCII for the JavaScript meaning.');
    if (c !== 's' && lang === 'csharp') note('In C#, \\d and \\w also match digits and letters of other scripts. Write [0-9] or [A-Za-z0-9_] for the JavaScript meaning.');
    if (c !== 's' && lang === 'php' && u) note('With the u modifier, \\d and \\w in PHP also match other scripts.');
    if (c === 's' && /^(java|go|ruby|php)$/.test(lang) && !(lang === 'php' && u)) note('\\s here means plain spaces, tabs and line breaks. JavaScript also counts no-break and other Unicode spaces.');
    return '\\' + n.k;
  }
  let hasNum = false, hasName = false, look = false, dollar = false;
  function w(n) {
    switch (n.type) {
      case 'alt': return n.kids.map(w).join('|');
      case 'seq': return n.kids.map(w).join('');
      case 'quant': { const a = n.kids[0]; if (lang === 'go' && ((n.max !== Infinity && n.max > 1000) || n.min > 1000)) fail ||= 'Go allows a repeat count of at most 1,000.'; let b = w(a); if (a.type === 'char' && b.length > 2 && lang === 'csharp' && a.cp > 0xffff) b = `(?:${b})`; if (a.type === 'look') b = `(?:${b})`; const q = n.lazy ? n.q.slice(0, -1) : n.q; if (n.lazy && n.min === n.max) return b + q; return b + q + (n.lazy ? '?' : ''); }
      case 'group': { const b = w(n.kids[0]); if (n.k === 'group') return n.on || n.off ? `(?${fl(n.on)}${n.off ? '-' + fl(n.off) : ''}:${b})` : `(?:${b})`; if (!n.name) { hasNum = true; return `(${b})`; } hasName = true; if (lang === 'java' && !/^[A-Za-z][A-Za-z0-9]*$/.test(n.name)) fail ||= `Java group names use letters and digits only, so rename \u201c${n.name}\u201d.`; if (/[^\w]/.test(n.name)) note(`The group name \u201c${n.name}\u201d may not be accepted. Letters, digits and _ are safe.`); return (lang === 'python' || lang === 'go' ? '(?P<' : '(?<') + n.name + '>' + b + ')'; }
      case 'look': look = true; if (lang === 'go') fail ||= 'Go\u2019s regexp package has no lookahead or lookbehind. Capture the wider text and check it in code.'; if (n.behind && /^(python|php|ruby|java)$/.test(lang) && varLen(n.kids[0])) (lang === 'python' ? (fail ||= 'Python needs a lookbehind of one fixed length.') : note(`A lookbehind of changing length is limited in ${{ php: 'PHP', ruby: 'Ruby', java: 'Java' }[lang]}. Test it there.`)); return `(?${n.behind ? '<' : ''}${n.neg ? '!' : '='}${w(n.kids[0])})`;
      case 'ref': if (lang === 'go') fail ||= 'Go\u2019s regexp package has no backreferences. Compare the captured texts in code.'; note('If the group took no part in the match, JavaScript lets the backreference match nothing, while most other languages fail there.'); return n.name ? (lang === 'python' ? `(?P=${n.name})` : `\\k<${n.name}>`) : lang === 'ruby' ? `\\k<${n.n}>` : `(?:\\${n.n})`;
      case 'assert': if (n.k === '$') { if (m) return '$'; dollar = true; return { python: '\\Z', java: '\\z', csharp: '\\z', ruby: '\\z', php: '\\z' }[lang] || '$'; } if (n.k === '^') return lang === 'ruby' && !m ? '\\A' : '^'; if (/^(python|csharp)$/.test(lang)) note('Word boundaries follow the wider meaning of \\w here, so they also see accented letters.'); return n.k;
      case 'dot': return '.';
      case 'set': return set(n);
      case 'prop': return prop(n, n.neg);
      case 'class': return cls(n);
      default: return ch(n.cp, false);
    }
  }
  const fl = x => (lang === 'ruby' ? x.replace(/m/g, '').replace(/s/g, 'm') : x);
  const out = w(ast.tree);
  if (dollar && lang !== 'go') note('$ is written as the strict end of the text, because $ alone also accepts a final line break in this language.');
  if (lang === 'ruby' && hasNum && hasName) note('Ruby does not number plain groups when named groups are present. Name them all.');
  if (/[y]/.test(flags)) note({ python: 'For the y flag, use pattern.match(text, pos).', php: 'For the y flag, start the pattern with \\G.', java: 'For the y flag, start the pattern with \\G.', csharp: 'For the y flag, start the pattern with \\G.', ruby: 'For the y flag, start the pattern with \\G.', go: 'Go has no match for the y flag.' }[lang]);
  void look; return { pattern: out, notes, fail };
}
function varLen(n) { const len = x => { switch (x.type) { case 'alt': { const l = x.kids.map(len); return l.every(v => v === l[0]) ? l[0] : NaN; } case 'seq': return x.kids.reduce((a, k) => a + len(k), 0); case 'quant': return x.min === x.max ? x.min * len(x.kids[0]) : NaN; case 'group': return len(x.kids[0]); case 'look': case 'assert': return 0; case 'ref': return NaN; default: return 1; } }; return Number.isNaN(len(n)); }

const q1 = s => "'" + s.replace(/[\\']/g, '\\$&') + "'", qd = s => '"' + s.replace(/[\\"]/g, '\\$&') + '"';
// php and ruby single quotes: a backslash only needs doubling before another backslash, a quote or the end, but doubling always is simplest to read back
export function codeFor(lang, p, flags, ast) {
  const has = f => flags.includes(f), g = has('g');
  if (lang === 'js') { const lit = String(new RegExp(p, flags)); return { code: g ? `const pattern = ${lit};\n\nfor (const match of text.matchAll(pattern)) {\n  console.log(match.index, match[0]);\n}\n\nconst replaced = text.replaceAll(pattern, '');` : `const pattern = ${lit};\n\nconst match = pattern.exec(text);\nif (match) console.log(match.index, match[0]);`, notes: [has('v') ? 'The v flag needs a browser from 2023 or later, or Node 20.' : '', has('d') ? 'The d flag fills match.indices with the place of each group.' : ''].filter(Boolean), fail: '' }; }
  const t = translate(ast, flags, lang), P = t.pattern; let code = '';
  if (lang === 'python') { const fl = [has('i') && 're.IGNORECASE', has('m') && 're.MULTILINE', has('s') && 're.DOTALL'].filter(Boolean).join(' | '), raw = !P.includes('"') && !/\\$/.test(P) ? `r"${P}"` : !P.includes("'") && !/\\$/.test(P) ? `r'${P}'` : qd(P); code = `import re\n\npattern = re.compile(${raw}${fl ? ', ' + fl : ''})\n\n${g ? 'for match in pattern.finditer(text):\n    print(match.start(), match.group())\n\nreplaced = pattern.sub("", text)' : 'match = pattern.search(text)\nif match:\n    print(match.start(), match.group())'}`; }
  if (lang === 'php') { const d = ['~', '#', '%', '/'].find(x => !P.includes(x)) || '~', body = P.includes(d) ? P.split(d).join('\\' + d) : P; const s = q1(d + body + d + (has('i') ? 'i' : '') + (has('m') ? 'm' : '') + (has('s') ? 's' : '') + (has('u') || has('v') || /[^\x00-\x7f]|\\x\{/.test(P) ? 'u' : '')); code = `$pattern = ${s};\n\n${g ? 'preg_match_all($pattern, $text, $matches, PREG_SET_ORDER);\nforeach ($matches as $match) {\n    echo $match[0], PHP_EOL;\n}\n\n$replaced = preg_replace($pattern, \'\', $text);' : 'if (preg_match($pattern, $text, $match)) {\n    echo $match[0], PHP_EOL;\n}'}`; }
  if (lang === 'java') { const fl = [has('i') && 'Pattern.CASE_INSENSITIVE', has('i') && (has('u') || has('v') || /[^\x00-\x7f]|\\u/.test(P)) && 'Pattern.UNICODE_CASE', has('m') && 'Pattern.MULTILINE', has('s') && 'Pattern.DOTALL'].filter(Boolean).join(' | '); code = `import java.util.regex.*;\n\nPattern pattern = Pattern.compile(${qd(P)}${fl ? ', ' + fl : ''});\nMatcher matcher = pattern.matcher(text);\n\n${g ? 'while' : 'if'} (matcher.find()) {\n    System.out.println(matcher.start() + " " + matcher.group());\n}`; }
  if (lang === 'csharp') { const fl = [has('i') && 'RegexOptions.IgnoreCase', has('i') && 'RegexOptions.CultureInvariant', has('m') && 'RegexOptions.Multiline', has('s') && 'RegexOptions.Singleline'].filter(Boolean).join(' | '); code = `using System.Text.RegularExpressions;\n\nvar pattern = new Regex(@"${P.replace(/"/g, '""')}"${fl ? ', ' + fl : ''});\n\n${g ? 'foreach (Match match in pattern.Matches(text))\n{\n    Console.WriteLine($"{match.Index} {match.Value}");\n}\n\nvar replaced = pattern.Replace(text, "");' : 'var match = pattern.Match(text);\nif (match.Success) Console.WriteLine($"{match.Index} {match.Value}");'}`; }
  if (lang === 'go') { const f = (has('i') ? 'i' : '') + (has('m') ? 'm' : '') + (has('s') ? 's' : ''), full = (f ? `(?${f})` : '') + P; code = `import (\n\t"fmt"\n\t"regexp"\n)\n\nvar pattern = regexp.MustCompile(${full.includes('`') ? qd(full) : '`' + full + '`'})\n\n${g ? 'for _, loc := range pattern.FindAllStringIndex(text, -1) {\n\tfmt.Println(loc[0], text[loc[0]:loc[1]])\n}' : 'if loc := pattern.FindStringIndex(text); loc != nil {\n\tfmt.Println(loc[0], text[loc[0]:loc[1]])\n}'}`; }
  if (lang === 'ruby') { code = `pattern = /${P.replace(/\//g, '\\/')}/${has('i') ? 'i' : ''}${has('s') ? 'm' : ''}\n\n${g ? 'text.scan(pattern) { puts Regexp.last_match[0] }\n\nreplaced = text.gsub(pattern, "")' : 'if (match = pattern.match(text))\n  puts match[0]\nend'}`; }
  return { code, notes: t.notes, fail: t.fail };
}

// ---- library: every entry is checked in dev/c-test.mjs ----
export const LIBRARY = [
  { t: 'Email address', p: '[A-Za-z0-9._%+\\-]+@[A-Za-z0-9](?:[A-Za-z0-9\\-]*[A-Za-z0-9])?(?:\\.[A-Za-z0-9](?:[A-Za-z0-9\\-]*[A-Za-z0-9])?)*\\.[A-Za-z]{2,}', f: 'g', d: 'Finds common addresses. It cannot tell if the mailbox exists, and it skips rare legal forms such as quoted names. To be sure, send a confirmation message.', y: ['mara@example.com', 'first.last+tag@mail.example.co.uk', 'a@b-c.org'], n: ['mara@example', '@example.com', 'mara example.com', 'mara@-example.com'] },
  { t: 'Web address (http or https)', p: 'https?:\\/\\/[^\\s\\/?#"<>]+[^\\s"<>]*', f: 'gi', d: 'Finds links in text. It also takes punctuation that touches the end of a link, and does not check that the site exists. In code, new URL() is the better test.', y: ['https://example.com', 'http://localhost:3000/a?b=1#c', 'https://example.com/caf\u00e9'], n: ['ftp://example.com', 'example.com', 'https://'] },
  { t: 'Date, 2026-03-14', p: '\\b\\d{4}-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\\d|3[01])\\b', f: 'g', d: 'Year, month and day with zeros. It accepts days that do not exist, such as 2026-02-31.', y: ['2026-03-14', '1999-12-31'], n: ['2026-13-01', '2026-3-14', '14-03-2026', '2026-00-10'] },
  { t: 'Date, 3/14/2026', p: '\\b(?:0?[1-9]|1[0-2])\\/(?:0?[1-9]|[12]\\d|3[01])\\/\\d{4}\\b', f: 'g', d: 'US order: month first. It cannot know if someone wrote the day first, so 04/05/2026 always counts as April 5.', y: ['3/14/2026', '12/01/2025'], n: ['14/3/2026', '3-14-2026', '3/32/2026'] },
  { t: 'Time, 24-hour clock', p: '\\b(?:[01]\\d|2[0-3]):[0-5]\\d(?::[0-5]\\d)?\\b', f: 'g', d: 'Hours and minutes, seconds optional. Leap seconds (:60) are not accepted.', y: ['09:26', '23:59:59'], n: ['24:00', '9:26', '12:60'] },
  { t: 'IPv4 address', p: '\\b(?:(?:25[0-5]|2[0-4]\\d|1\\d\\d|[1-9]?\\d)\\.){3}(?:25[0-5]|2[0-4]\\d|1\\d\\d|[1-9]?\\d)\\b', f: 'g', d: 'Four numbers from 0 to 255 without extra zeros. In running text it can also pick up part of a longer dotted number, such as a version.', y: ['192.0.2.10', '255.255.255.255', '0.0.0.0'], n: ['256.1.1.1', '192.0.2', '192.0.2.'] },
  { t: 'IPv6 address (whole text)', p: '^(?:(?:[0-9a-f]{1,4}:){7}[0-9a-f]{1,4}|(?=(?:[0-9a-f]{0,4}:){2,7}[0-9a-f]{0,4}$)(?:(?:[0-9a-f]{1,4}:){0,6}[0-9a-f]{1,4})?::(?:(?:[0-9a-f]{1,4}:){0,6}[0-9a-f]{1,4})?)$', f: 'i', d: 'Full and shortened forms. Forms with an IPv4 tail (::ffff:192.0.2.1) or a zone (%eth0) are not covered.', y: ['2001:db8:0:0:0:0:0:1', '2001:db8::1', '::1', '::', 'fe80::1:2'], n: ['2001:db8::1::2', '12345::', '1:2:3:4:5:6:7:8:9', '1:2:3:4:5:6:7:8::', ':1'] },
  { t: 'URL slug (whole text)', p: '^[a-z0-9]+(?:-[a-z0-9]+)*$', f: '', d: 'Lowercase words joined by single hyphens. Letters with accents are not accepted.', y: ['blue-stoneware-mug', 'item-2'], n: ['Blue-Mug', 'blue--mug', '-mug', 'blue_mug'] },
  { t: 'Hex color', p: '#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})\\b', f: 'gi', d: 'CSS colors with 3, 4, 6 or 8 digits. An anchor such as #face looks the same and is matched too.', y: ['#0B6B60', '#fff', '#1234', '#11223344'], n: ['#12', '#12345', '0B6B60'] },
  { t: 'UUID', p: '\\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\\b', f: 'gi', d: 'Any version, by shape only.', y: ['123e4567-e89b-12d3-a456-426614174000'], n: ['123e4567e89b12d3a456426614174000', '123e4567-e89b-12d3-a456-42661417400g'] },
  { t: 'Number with thousands commas', p: '(?<![\\d.,])-?\\d{1,3}(?:,\\d{3})*(?:\\.\\d+)?(?![\\d,]*\\d)', f: 'g', d: 'US style: 1,234,567.89. Numbers of four or more digits without commas are skipped.', y: ['1,234.50', '-12', '999', '1,000,000'], n: ['1,23', '12345'] },
  { t: 'Phone in international form', p: '\\+[1-9]\\d{6,14}\\b', f: 'g', d: 'A plus sign and 7 to 15 digits with no spaces. It checks the shape, not whether the number is in use.', y: ['+12025550143', '+442079460958'], n: ['12025550143', '+0123456789', '+12345'] },
  { t: 'Repeated word', p: '\\b(\\w+)\\s+\\1\\b', f: 'gi', d: 'Finds \u201cthe the\u201d. Some repeats are correct, such as \u201chad had\u201d, so check each one.', y: ['the the', 'It it'], n: ['the then', 'one two'] },
  { t: 'Spaces at line ends', p: '[ \\t]+$', f: 'gm', d: 'Replace with nothing to clean the text. Markdown uses two spaces at a line end for a line break.', y: ['a  ', 'b\t'], n: ['a', ' a'] },
  { t: 'HTML tag', p: '<\\/?([a-z][a-z0-9\\-]*)\\b(?:[^>"\']|"[^"]*"|\'[^\']*\')*>', f: 'gi', d: 'Good for a quick search. It does not understand comments, scripts or nesting, so use a real HTML parser to change a page, and never to make HTML safe.', y: ['<a href="x">', '</div>', '<br/>', '<a title="a > b">'], n: ['< a>', 'a < b', '<1>'] },
  { t: 'Version number, 1.4.0-beta.2', p: '\\b(0|[1-9]\\d*)\\.(0|[1-9]\\d*)\\.(0|[1-9]\\d*)(?:-([0-9A-Za-z\\-]+(?:\\.[0-9A-Za-z\\-]+)*))?(?:\\+([0-9A-Za-z\\-]+(?:\\.[0-9A-Za-z\\-]+)*))?', f: 'g', d: 'Major, minor and patch, with optional labels. A label such as -01 is accepted although strict semantic versioning forbids the zero.', y: ['1.4.0', '1.4.0-beta.2', '2.0.0+build.5'], n: ['1.4', '01.2.3'] },
];
export const REFERENCE = [
  ['Characters', [['.', 'Any character except a line break'], ['\\d  \\D', 'Digit, not a digit'], ['\\w  \\W', 'Word character, not one'], ['\\s  \\S', 'White space, not white space'], ['\\p{L}', 'Any letter (needs u or v)'], ['\\u00E9', 'Character by its code'], ['\\.', 'A real dot: \\ removes special meaning']]],
  ['Sets', [['[abc]', 'a, b or c'], ['[^abc]', 'Anything except a, b or c'], ['[a-z0-9]', 'Ranges'], ['[\\w--\\d]', 'Subtract (needs v)'], ['[\\w&&[a-z]]', 'Overlap (needs v)']]],
  ['How many', [['*  +  ?', '0 or more, 1 or more, 0 or 1'], ['{3}', 'Exactly 3'], ['{2,5}  {2,}', '2 to 5, 2 or more'], ['*?  +?', 'Lazy: as few as possible'], ['*+  ++', 'Possessive, never gives back. Not in JavaScript']]],
  ['Places', [['^  $', 'Start and end (of lines with m)'], ['\\b  \\B', 'Word boundary, not a boundary'], ['(?=x)  (?!x)', 'Followed by x, not followed'], ['(?<=x)  (?<!x)', 'Preceded by x, not preceded']]],
  ['Groups', [['(x)', 'Keep as group 1, 2, 3'], ['(?<year>x)', 'Keep under a name'], ['(?:x)', 'Hold together, do not keep'], ['a|b', 'a or b'], ['\\1  \\k<year>', 'Same text as the group'], ['(?i:x)', 'Flag for one part (new browsers)']]],
  ['In a replacement', [['$1  $<year>', 'Text of a group'], ['$&', 'The whole match'], ['$$', 'A dollar sign'], ["$`  $'", 'Text before, text after']]],
];
