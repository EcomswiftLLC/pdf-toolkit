// PHP writing and reading shared by the WordPress generators. No DOM here, so Node can test it.
export class Raw { constructor(s) { this.s = s; } }          // an expression printed as it is
export class Arr { constructor(p = []) { this.p = p; } }      // an ordered PHP array: [[key | null, value], ...]
export class Fn { constructor(n, a) { this.n = n; this.a = a; } } // a call that was read from code
export const raw = s => new Raw(s);
export const arr = p => new Arr(p.filter(Boolean));
// text with line breaks becomes a double-quoted string with \n, so later indentation cannot change it
export const q = s => (/[\r\n]/.test(s) ? '"' + String(s).replace(/[\\"$]/g, '\\$&').replace(/\n/g, '\\n').replace(/\r/g, '\\r') + '"' : "'" + String(s).replace(/[\\']/g, '\\$&') + "'");
// text for comments and file headers: nothing in it may end the comment or the PHP block
export const cmt = s => String(s ?? '').replace(/[\r\n\u2028\u2029\0]+/g, ' ').replace(/\*(?=\/)/g, '* ').replace(/\?(?=>)/g, '? ').replace(/<(?=\?)/g, '< ').trim();
export const slugify = (s, sep = '-') => String(s ?? '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, sep).replace(new RegExp(`^\\${sep}+|\\${sep}+$`, 'g'), '');
export const ident = (s, d = 'my') => { let v = slugify(s, '_') || d; if (/^\d/.test(v)) v = d + '_' + v; return v; };
export const tr = (s, td) => (td ? raw(`__( ${q(s)}, ${q(td)} )`) : q1(s));
const q1 = s => String(s);
export const trx = (s, c, td) => (td ? raw(`_x( ${q(s)}, ${q(c)}, ${q(td)} )`) : String(s));
const T = n => '\t'.repeat(n);
export const indent = (s, n) => s.split('\n').map(l => (l ? T(n) + l : l)).join('\n');

// WordPress style: array(), tabs, aligned arrows, trailing commas
export function php(v, ind = 0) {
  if (v instanceof Raw) return v.s.replace(/\n/g, '\n' + T(ind));
  if (v instanceof Fn) return `${v.n}(${v.a.length ? ' ' + v.a.map(x => php(x, ind)).join(', ') + ' ' : ''})`;
  if (v === null || v === undefined) return 'null';
  if (typeof v === 'boolean' || typeof v === 'number') return String(v);
  if (typeof v === 'string') return q(v);
  const p = v instanceof Arr ? v.p : Array.isArray(v) ? v.map(x => [null, x]) : Object.entries(v);
  if (!p.length) return 'array()';
  const simple = x => !(x instanceof Arr) && (typeof x !== 'object' || x === null || x instanceof Raw || x instanceof Fn);
  if (p.every(([k, x]) => k === null && simple(x))) { const one = `array( ${p.map(([, x]) => php(x, ind)).join(', ')} )`; if (one.length < 90 && !one.includes('\n')) return one; }
  if (p.length === 1 && p[0][0] !== null && simple(p[0][1])) { const one = `array( ${key(p[0][0])} => ${php(p[0][1], ind)} )`; if (one.length < 80 && !one.includes('\n')) return one; }
  const w = Math.max(0, ...p.filter(([k]) => k !== null).map(([k]) => key(k).length));
  return `array(\n${p.map(([k, x]) => T(ind + 1) + (k === null ? '' : key(k).padEnd(w) + ' => ') + php(x, ind + 1) + ',').join('\n')}\n${T(ind)})`;
}
const key = k => (typeof k === 'number' ? String(k) : k instanceof Raw ? k.s : q(k));

// ---- reading PHP ----
const PUNCT = /^(?:<=>|\*\*=|\.\.\.|<<=|>>=|\?\?=|\?->|===|!==|=>|->|::|==|!=|<=|>=|&&|\|\||\?\?|\+\+|--|\.=|\+=|-=|\*=|\/=)/;
export function tokens(src) {
  const out = []; let i = 0; const n = src.length; const open = /<\?php|<\?=/i.exec(src); if (open && !/[^\s\ufeff]/.test(src.slice(0, open.index))) i = open.index + open[0].length;
  const push = (t, v, s) => out.push({ t, v, s, e: i });
  while (i < n) {
    const c = src[i], s = i;
    if (/\s/.test(c)) { i++; continue; }
    if (c === '#' && src[i + 1] !== '[' || (c === '/' && src[i + 1] === '/')) { while (i < n && src[i] !== '\n' && !(src[i] === '?' && src[i + 1] === '>')) i++; continue; }
    if (c === '/' && src[i + 1] === '*') { const e = src.indexOf('*/', i + 2); i = e < 0 ? n : e + 2; continue; }
    if (c === '?' && src[i + 1] === '>') { const re = /<\?php|<\?=/gi; re.lastIndex = i; const m = re.exec(src); i = m ? m.index + m[0].length : n; out.push({ t: 'p', v: ';', s, e: i }); continue; }
    if (c === "'" || c === '"') {
      let v = '', dyn = false; i++;
      while (i < n && src[i] !== c) {
        if (src[i] === '\\') { const x = src[i + 1]; if (c === "'") { if (x === "'" || x === '\\') { v += x; i += 2; } else { v += '\\'; i++; } } else { const m = { n: '\n', t: '\t', r: '\r', '"': '"', '\\': '\\', $: '$' }[x]; if (m !== undefined) { v += m; i += 2; } else { v += '\\'; i++; } } continue; }
        if (c === '"' && ((src[i] === '$' && /[a-z_{]/i.test(src[i + 1] || '')) || (src[i] === '{' && src[i + 1] === '$'))) dyn = true;
        v += src[i++];
      }
      if (i >= n) throw Object.assign(new Error('A quote is opened and never closed.'), { pos: s }); i++; push(dyn ? 'dyn' : 'str', v, s); continue;
    }
    const hd = src.startsWith('<<<', i) && /^<<<[ \t]*(['"]?)([a-z_]\w*)\1\r?\n/i.exec(src.slice(i, i + 200));
    if (hd) { const e = new RegExp(`\\n[ \\t]*${hd[2]}\\b`, 'g'); e.lastIndex = i + hd[0].length - 1; const m = e.exec(src); i = m ? m.index + m[0].length : n; push('dyn', '', s); continue; }
    let m = /^\$[a-z_\u0080-\uffff][\w\u0080-\uffff]*/i.exec(src.slice(i, i + 200)); if (m) { i += m[0].length; push('var', m[0], s); continue; }
    m = /^(?:0x[\da-f_]+|\d[\d_]*(?:\.\d+)?(?:e[+-]?\d+)?|\.\d+)/i.exec(src.slice(i, i + 60)); if (m) { i += m[0].length; push('num', Number(m[0].replace(/_/g, '')), s); continue; }
    m = /^\\?[a-z_\u0080-\uffff][\w\u0080-\uffff\\]*/i.exec(src.slice(i, i + 300)); if (m) { i += m[0].length; push('id', m[0], s); continue; }
    m = PUNCT.exec(src.slice(i, i + 3)); i += m ? m[0].length : 1; push('p', m ? m[0] : c, s);
  }
  return out;
}
// Finds calls such as register_post_type( 'x', $args ) with variables filled in. want: names in lower case.
export function calls(src, want) {
  const tk = tokens(src), env = new Map(), found = []; let i = 0, deep = 0;
  const is = (v, k = i) => tk[k] && tk[k].t === 'p' && tk[k].v === v;
  const OPEN = { '(': 1, '[': 1, '{': 1 }, SHUT = { ')': 1, ']': 1, '}': 1 };
  const skip = from => { let d = 0; while (i < tk.length) { const x = tk[i]; if (x.t === 'p') { if (OPEN[x.v]) d++; else if (SHUT[x.v]) { if (!d) break; d--; } else if (!d && (x.v === ',' || x.v === ';' || x.v === '=>')) break; } i++; } return raw(src.slice(tk[from].s, i > from ? tk[i - 1].e : tk[from].e)); };
  const list = shut => { const p = []; while (i < tk.length && !is(shut)) { if (is(',')) { i++; continue; } let v = expr(), k = null; if (is('=>')) { i++; k = v; v = expr(); } if (typeof k === 'number' || typeof k === 'string' || k === null) p.push([k, v]); const at = i; if (is(',')) i++; else if (!is(shut) && i === at) { i++; } } i++; return new Arr(p); };
  function prim() {
    const t = tk[i]; if (!t) return null;
    if (t.t === 'str' || t.t === 'num') { i++; return t.v; }
    if (t.t === 'var') { i++; if (env.has(t.v) && !is('->') && !is('[') && !is('(')) return env.get(t.v); return undefined; }
    if (is('-') && tk[i + 1] && tk[i + 1].t === 'num') { i += 2; return -tk[i - 1].v; }
    if (is('[')) { i++; return list(']'); }
    if (is('(') && tk[i + 1] && tk[i + 1].t === 'id' && is(')', i + 2) && /^(int|bool|string|array|float|object)$/i.test(tk[i + 1].v)) return undefined;
    if (t.t === 'id') {
      const n = t.v.replace(/^\\/, '').toLowerCase();
      if (n === 'array' && is('(', i + 1)) { i += 2; return list(')'); }
      if (n === 'true' || n === 'false' || n === 'null') { i++; return { true: true, false: false, null: null }[n]; }
      if (n === 'new' && tk[i + 1] && tk[i + 1].t === 'id') { i++; return prim(); }
      if (is('(', i + 1)) {
        const s = i; i += 2; const a = list(')').p.map(x => x[1]);
        if (want.includes(n)) found.push({ name: n, args: a, pos: t.s });
        if (is('->') || is('::')) { i = s; return undefined; }
        if (/^(__|_x|_n_noop|esc_html__|esc_attr__|esc_html_x|esc_attr_x)$/.test(n) && typeof a[0] === 'string') return Object.assign(new Fn(n, a), { text: a[0], td: typeof a[a.length - 1] === 'string' && a.length > 1 ? a[a.length - 1] : '' });
        if (n === 'apply_filters' && a.length > 1 && a[1] instanceof Arr) return a[1];
        if ((n === 'array_merge' || n === 'wp_parse_args') && a.length && a.every(x => x instanceof Arr)) { const m = new Arr(); for (const x of n === 'array_merge' ? a : [...a].reverse()) for (const [k, v] of x.p) { const o = k !== null && m.p.find(y => y[0] === k); if (o) o[1] = v; else m.p.push([k, v]); } return m; }
        return new Fn(t.v, a);
      }
    }
    return undefined;
  }
  function expr() {
    if (++deep > 200) throw Object.assign(new Error('This code is nested too deeply to read.'), { pos: tk[i] ? tk[i].s : 0 });
    try {
      const s = i, n0 = found.length; let v = prim();
      while (v !== undefined && is('.')) { i++; const w = prim(); v = (typeof v === 'string' || typeof v === 'number') && (typeof w === 'string' || typeof w === 'number') ? String(v) + w : undefined; }
      if (v === undefined || !(is(',') || is(')') || is(']') || is(';') || is('=>') || is('}') || i >= tk.length)) { i = s; found.length = n0; const from = i; const r = skip(from); if (i === from) i++; return r; }
      return v;
    } finally { deep--; }
  }
  while (i < tk.length) {
    const t = tk[i], at = i;
    if (t.t === 'var' && is('=', i + 1)) { i += 2; const n0 = found.length; env.set(t.v, expr()); found.length = n0; i = at + 2; continue; }
    if (t.t === 'var' && is('[', i + 1) && tk[i + 2] && tk[i + 2].t === 'str' && is(']', i + 3) && is('=', i + 4) && env.get(t.v) instanceof Arr) { const k = tk[i + 2].v; i += 5; const n0 = found.length, v = expr(), a = new Arr(env.get(t.v).p.map(x => [...x])), o = a.p.find(x => x[0] === k); found.length = n0; if (o) o[1] = v; else a.p.push([k, v]); env.set(t.v, a); i = at + 5; continue; }
    if (t.t === 'id' && want.includes(t.v.replace(/^\\/, '').toLowerCase()) && is('(', i + 1) && !(tk[i - 1] && tk[i - 1].t === 'id' && tk[i - 1].v.toLowerCase() === 'function')) { prim(); i = Math.max(i, at + 1); continue; }
    i++;
  }
  return { found, env };
}
// first array literal in a piece of code: "array( ... )", "[ ... ]" or "$args = ..."
export function firstArray(src) {
  const { env } = calls(src.includes('$') && /\$\w+\s*=[^=>]/.test(src) ? src : '$_a = ' + src.replace(/^\s*<\?php/i, '').replace(/;?\s*$/, ';'), []);
  let best = null; for (const [k, v] of env) if (v instanceof Arr && (!best || /args|query/i.test(k) || v.p.length > best.p.length)) best = v; return best;
}
export const get = (a, k) => { const x = a instanceof Arr && a.p.find(y => y[0] === k); return x ? x[1] : undefined; };
export const str = (v, d = '') => (typeof v === 'string' ? v : typeof v === 'number' ? String(v) : v instanceof Fn && v.text !== undefined ? v.text : d);
export const lineOf = (s, pos) => s.slice(0, pos).split('\n').length;
export const shq = s => (/^[\w@%+=:,./-]+$/.test(s) ? s : "'" + String(s).replace(/'/g, "'\\''") + "'");

export const pluralOf = w => { const m = /^(.*?)(\p{L}+)$/u.exec(w); if (!m) return w; const [, a, b] = m, l = b.toLowerCase(), irr = { person: 'people', child: 'children', man: 'men', woman: 'women', staff: 'staff', news: 'news', series: 'series', mouse: 'mice', foot: 'feet', tooth: 'teeth', leaf: 'leaves', shelf: 'shelves', life: 'lives', half: 'halves', faq: 'FAQs', equipment: 'equipment', information: 'information' }[l];
  if (irr) return a + (b[0] !== l[0] ? irr[0].toUpperCase() + irr.slice(1) : irr);
  return a + (/[^aeiou]y$/i.test(b) ? b.slice(0, -1) + 'ies' : /(s|x|z|ch|sh)$/i.test(b) ? b + 'es' : b + 's'); };
export const lcf = s => (/^\p{Lu}{2}/u.test(s) ? s : s.split(' ').map(w => (/^\p{Lu}\p{Ll}*$/u.test(w) ? w.toLowerCase() : w)).join(' '));
export const td = s => slugify(s) || 'my-text-domain';
export const VERS = ['7.2', '7.1', '7.0', '6.9', '6.8', '6.7', '6.6', '6.5', '6.4', '6.3'], PHPV = ['7.4', '8.0', '8.1', '8.2', '8.3', '8.4', '8.5'];
