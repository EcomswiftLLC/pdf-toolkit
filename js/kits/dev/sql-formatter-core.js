// SQL: tokenizer and formatter for eight dialects. Layout only: every result is read again and compared token by token with the input.
export function sqlCore() {
  const set = s => new Set(s.trim().split(/\s+/));
  // words that are safe to print in another case, because none of these dialects lets them be a plain name in the places we touch
  const RES = set(`SELECT FROM WHERE GROUP BY HAVING ORDER UNION INTERSECT EXCEPT ALL DISTINCT AS ON USING JOIN INNER LEFT RIGHT FULL OUTER CROSS NATURAL AND OR NOT IN IS NULL LIKE ILIKE BETWEEN EXISTS CASE WHEN THEN ELSE END INSERT INTO VALUES UPDATE SET DELETE CREATE TABLE ALTER DROP PRIMARY FOREIGN REFERENCES CHECK UNIQUE CONSTRAINT WITH LIMIT ASC DESC UNIQUE TRUE FALSE GRANT REVOKE FETCH DEFAULT TO FOR`);
  // these count as keywords only next to the words that make them one
  const PAIRS = [['RECURSIVE', /^WITH$/], ['IF', 0, /^(NOT|EXISTS)$/], ['REPLACE', /^OR$/], ['VIEW', /^(CREATE|REPLACE|MATERIALIZED|DROP|ALTER|TEMP|TEMPORARY)$/], ['INDEX', /^(CREATE|UNIQUE|DROP)$/], ['PARTITION', 0, /^BY$/], ['OVER', /^\)$/, /^\($/], ['FILTER', /^\)$/, /^\($/], ['WITHIN', /^\)$/, /^GROUP$/], ['OFFSET', /^(\d.*|[?:@$].*)$/], ['OFFSET', 0, /^(\d.*|[?:@$].*)$/], ['MERGE', 0, /^INTO$/], ['MATCHED', /^(WHEN|NOT)$/], ['NULLS', 0, /^(FIRST|LAST)$/], ['FIRST', /^NULLS$/], ['LAST', /^NULLS$/], ['KEY', /^(PRIMARY|FOREIGN|DUPLICATE)$/], ['DUPLICATE', /^ON$/, /^KEY$/], ['CONFLICT', /^ON$/], ['DO', /^(CONFLICT|\))$/, /^(NOTHING|UPDATE)$/], ['NOTHING', /^DO$/], ['LATERAL', /^(JOIN|,|FROM|APPLY)$/, /^(\(|\w+)$/], ['APPLY', /^(CROSS|OUTER)$/], ['TEMPORARY', /^CREATE$/], ['TEMP', /^CREATE$/], ['CASCADE', /^(DELETE|UPDATE)$/], ['BEGIN', /^(?!(?:FROM|JOIN|SELECT|INTO|UPDATE|TABLE|BY|ON|WHERE|AND|OR|SET|USING|IN|LIKE|NOT|DISTINCT)$)(;|\)|'.*|[\w@#$]+)$/], ['IF', /^(;|BEGIN|THEN|ELSE|END|LOOP|DO|AS|IS)$/], ['LOOP', /^(?!(?:FROM|JOIN|SELECT|INTO|UPDATE|TABLE|BY)$)(;|\)|[\w@]+)$/], ['WHILE', /^(;|BEGIN|THEN|ELSE|END|LOOP|DO|AS|IS)$/], ['DO', /^(?!(?:FROM|JOIN|SELECT|INTO|UPDATE|TABLE|BY)$)(\)|\w+)$/, /^(?!(?:FROM|WHERE|AS)$)[A-Z]\w*$/], ['ELSIF', /^;$/], ['ELSEIF', /^;$/], ['DECLARE', /^(;|BEGIN|THEN|ELSE|AS|IS|LOOP|DO)$/], ['EXCEPTION', /^;$/, /^WHEN$/], ['RETURN', /^(;|BEGIN|THEN|ELSE|LOOP|AS|IS)$/], ...['PROCEDURE', 'PROC', 'FUNCTION', 'TRIGGER', 'PACKAGE', 'SCHEMA', 'DATABASE', 'SEQUENCE'].map(w => [w, /^(CREATE|REPLACE|ALTER|DROP)$/]), ['ADD', 0, /^(COLUMN|CONSTRAINT|PRIMARY|FOREIGN|UNIQUE)$/], ['COLUMN', /^(ADD|DROP|ALTER|MODIFY|RENAME)$/], ['TOP', /^(SELECT|DISTINCT)$/, /^(\d+|\()$/], ['PRECEDING', /^(UNBOUNDED|\d+)$/], ['FOLLOWING', /^(UNBOUNDED|\d+)$/], ['UNBOUNDED', 0, /^(PRECEDING|FOLLOWING)$/], ['CURRENT', /^(BETWEEN|AND|ROWS|RANGE)$/, /^ROW$/], ['ROW', /^CURRENT$/], ['ROWS', 0, /^(BETWEEN|UNBOUNDED|CURRENT)$/], ['RANGE', 0, /^(BETWEEN|UNBOUNDED|CURRENT)$/], ['RETURNING', /^(\)|\w.*|'.*)$/, /^(\*|\w.*)$/], ['QUALIFY', /^(\w.*|\)|;)$/, /^\w.*$/]];
  const PAIR = {}; for (const [w, a, b] of PAIRS) (PAIR[w] ||= []).push([a, b]);
  const D = {
    standard: {}, mysql: { bt: 1, dq: 'str', bs: 1, hash: 1, dash: 1, delim: 1 }, postgresql: { nest: 1, dollar: 1, e: 1, pg: 1, psql: 1 }, sqlserver: { nest: 1, br: 1, go: 1 }, sqlite: { bt: 1, br: 1, dot: 1 },
    oracle: { q: 1, slash: 1 }, bigquery: { bt: 1, dq: 'str', bs: 1, hash: 1, triple: 1, dashid: 1 }, snowflake: { dollar: 1, bs: 1, ss: 1, stage: 1 },
  };
  const OPS = ['<=>', '->>', '**=', '!~~*', '~~*', '!~~', '!~*', '#>>', '::', ':=', '=>', '<>', '!=', '>=', '<=', '||', '->', '**', '<<', '>>', '&&', '+=', '-=', '*=', '/=', '%=', '&=', '|=', '^=', '!<', '!>', '~*', '!~', '~~', '#>', '@>', '<@', '?|', '?&', '..'].sort((a, b) => b.length - a.length);
  // token: { t: ws nl? | lc bc str id num w op ( ) , ; param tpl raw delim, v, p }
  function lex(s, dn) {
    const d = D[dn] || D.standard, out = [], problems = []; let i = 0, delim = ';', bol = true; const n = s.length;
    const line = p => { let c = 1; for (let k = s.indexOf('\n'); k >= 0 && k < p; k = s.indexOf('\n', k + 1)) c++; return c; };
    const add = (t, e, x) => { out.push({ t, v: s.slice(i, e), p: i, ...x }); i = e; };
    const until = (from, q, bs, dbl = true) => { let k = from; while (k < n) { const c = s[k]; if (bs && c === '\\') { k += 2; continue; } if (c === q) { if (dbl && s[k + 1] === q) { k += 2; continue; } return k + 1; } k++; } return -1; };
    const str = (from, q, bs, what, t = 'str', dbl) => { let e = until(from, q, bs, dbl); if (e < 0) { problems.push({ line: line(i), msg: `The ${what} that starts here is never closed.`, fatal: true, pos: i }); e = n; } add(t, e); };
    while (i < n) {
      const c = s[i], c2 = s[i + 1];
      if (/\s/.test(c) || c === '\ufeff') { let e = i + 1; while (e < n && (/\s/.test(s[e]) || s[e] === '\ufeff')) e++; const v = s.slice(i, e); if (v.includes('\n')) bol = true; add('ws', e); continue; }
      if (bol) { // whole lines that belong to a client program, not to SQL
        let e = s.indexOf('\n', i); if (e < 0) e = n; const L = s.slice(i, e).replace(/\r$/, ''); let m;
        const own = () => { let k = i - 1; while (k >= 0 && s[k] !== '\n') { if (!/\s/.test(s[k])) return false; k--; } return true; };
        if (own()) {
          if (d.delim && (m = /^DELIMITER[ \t]+(\S+)\s*$/i.exec(L))) { delim = m[1]; add('raw', i + L.length); bol = false; continue; }
          if (d.go && /^GO(\s+\d+)?\s*(--.*)?$/i.test(L)) { add('raw', i + L.trimEnd().length); bol = false; continue; }
          if (d.slash && /^\/\s*$/.test(L)) { add('raw', i + 1); bol = false; continue; }
          if (d.dot && /^\.[a-z]/i.test(L) && (!out.some(x => x.t !== 'ws' && x.t !== 'raw' && x.t !== 'lc' && x.t !== 'bc') || lastReal(out)?.v === ';')) { add('raw', i + L.trimEnd().length); bol = false; continue; }
          if (d.psql && /^\\[a-z!?]/i.test(L)) { add('raw', i + L.trimEnd().length); bol = false; continue; }
        }
        bol = false;
      }
      if (delim !== ';' && s.startsWith(delim, i)) { add('delim', i + delim.length); continue; }
      if (c === '-' && c2 === '-' && (!d.dash || i + 2 >= n || /\s/.test(s[i + 2]))) { let e = s.indexOf('\n', i); if (e < 0) e = n; if (s[e - 1] === '\r') e--; add('lc', e); continue; }
      if ((c === '#' && d.hash) || (c === '/' && c2 === '/' && d.ss)) { let e = s.indexOf('\n', i); if (e < 0) e = n; if (s[e - 1] === '\r') e--; add('lc', e); continue; }
      if (c === '/' && c2 === '*') { let e = i + 2, k = 1; while (e < n && k) { if (s[e] === '*' && s[e + 1] === '/') { k--; e += 2; } else if (d.nest && s[e] === '/' && s[e + 1] === '*') { k++; e += 2; } else e++; } if (k) problems.push({ line: line(i), msg: 'The comment that starts here with /* is never closed.', fatal: true, pos: i }); add('bc', Math.min(e, n)); continue; }
      if (c === '{' && (c2 === '{' || c2 === '%' || c2 === '#')) { const e = s.indexOf({ '{': '}}', '%': '%}', '#': '#}' }[c2], i + 2); if (e > 0) { add('tpl', e + 2); continue; } }
      if (c === '$' && c2 === '{') { const e = s.indexOf('}', i); if (e > 0) { add('tpl', e + 1); continue; } }
      if (c === '#' && c2 === '{') { const e = s.indexOf('}', i); if (e > 0) { add('tpl', e + 1); continue; } }
      if (d.dollar && c === '$') { const m = /^\$([A-Za-z_\u0080-\uffff][\w\u0080-\uffff]*)?\$/.exec(s.slice(i, i + 80)); if (m) { let e = s.indexOf(m[0], i + m[0].length); if (e < 0) { problems.push({ line: line(i), msg: `The ${m[0]} text that starts here is never closed.`, fatal: true, pos: i }); e = n; } else e += m[0].length; add('str', e, { dollar: true }); continue; } }
      if (d.triple) { const m = /^(?:r|b|rb|br)?('''|""")/i.exec(s.slice(i, i + 5)); if (m) { let e = i + m[0].length; for (;;) { if (e >= n) { problems.push({ line: line(i), msg: `The ${m[1]} text that starts here is never closed.`, fatal: true, pos: i }); e = n; break; } if (s[e] === '\\') { e += 2; continue; } if (s.startsWith(m[1], e)) { e += 3; break; } e++; } add('str', Math.min(e, n)); continue; } const r = /^(?:r|b|rb|br)(['"])/i.exec(s.slice(i, i + 3)); if (r) { str(i + r[0].length, r[1], true, 'text', 'str', false); continue; } }
      if (d.q) { const m = /^n?q'(.)/is.exec(s.slice(i, i + 5)); if (m && !/\s/.test(m[1])) { const cl = { '[': ']', '{': '}', '(': ')', '<': '>' }[m[1]] || m[1]; let e = s.indexOf(cl + "'", i + m[0].length); if (e < 0) { problems.push({ line: line(i), msg: `The ${m[0]} text that starts here is never closed.`, fatal: true, pos: i }); e = n; } else e += 2; add('str', e); continue; } }
      if (c === "'") { str(i + 1, "'", d.bs, 'text in single quotes', 'str', dn !== 'bigquery'); continue; }
      { const m = /^(?:[NBXE]|U&|_[a-z0-9]+)'/i.exec(s.slice(i, i + 12)); if (m && !/[\w$]/.test(s[i - 1] || ' ') && (m[0][0] !== '_' || dn === 'mysql')) { str(i + m[0].length, "'", d.bs || (d.e && /^e/i.test(m[0])), 'text in single quotes'); continue; } }
      if (c === '"') { str(i + 1, '"', d.bs && d.dq, d.dq ? 'text in double quotes' : 'name in double quotes', d.dq || 'id', dn !== 'bigquery'); continue; }
      if (c === '`' && d.bt) { str(i + 1, '`', dn === 'bigquery', 'name in backticks', 'id'); continue; }
      if (c === '[' && d.br) { const e = s[i + 1] === ']' ? -1 : until(i + 1, ']', false, true); if (e > 0 || dn === 'sqlserver') { if (e < 0) problems.push({ line: line(i), msg: 'The name that starts here with [ is never closed.', fatal: true, pos: i }); add('id', e < 0 ? n : e); continue; } }
      if (/[0-9]/.test(c) || (c === '.' && /[0-9]/.test(c2 || '') && !/[\w)\]"`]/.test(s[i - 1] || ' '))) { const m = /^(?:0x[0-9a-f]+|(?:\d+(?:\.(?!\.)\d*)?|\.\d+)(?:e[+-]?\d+)?)[\w$]*/i.exec(s.slice(i, i + 400)); add('num', i + m[0].length); continue; }
      if (/[A-Za-z_\u0080-\uffff]/.test(c) && c !== '\ufeff') { let e = i + 1; while (e < n && /[\w$#\u0080-\uffff]/.test(s[e]) && !(s[e] === '#' && (d.hash || s[e + 1] === '>' || s[e + 1] === '-')) && !/\s/.test(s[e])) e++; add('w', e); continue; }
      { const r = s.slice(i, i + 200); let m; if ((m = /^(?:\?\d+|\$\d+|\$[A-Za-z_]\w*|@@[\w.$]+|@[A-Za-z_#][\w$#]*|#{1,2}[A-Za-z_]\w*|%\(\w+\)s|%s(?!\w))/.exec(r)) && !(c === '#' && d.pg) && !(c === '@' && c2 === '@' && d.pg)) { add('param', i + m[0].length); continue; }
        if (c === ':' && c2 !== ':' && c2 !== '=' && (m = /^:[A-Za-z_]\w*|^:\d+/.exec(r)) && !/[\w)\]"':]/.test(s[i - 1] || ' ')) { add('param', i + m[0].length); continue; }
        if (d.stage && (m = /^@[~%\w."/-]+/.exec(r))) { add('param', i + m[0].length); continue; } }
      if ('(),;'.includes(c)) {
        add(c, i + 1);
        if (c === ';' && d.psql) { // rows that follow COPY ... FROM stdin are data
          let k = out.length - 2; const w = []; while (k >= 0 && out[k].t !== ';' && w.length < 200) { if (out[k].t === 'w') w.unshift(out[k].v.toUpperCase()); k--; } const m = w[0] === 'COPY' && w.some((x, j) => x === 'FROM' && w[j + 1] === 'STDIN') && /^[^\n]*\n([\s\S]*?\n)??\\\.(?=\r?\n|$)/.exec(s.slice(i)); if (m) { const e = i + m[0].length; i = s.indexOf('\n', i) + 1; out.push({ t: 'ws', v: '\n', p: i - 1 }); add('raw', e); }
        } continue;
      }
      if (c === '[' || c === ']') { add(c, i + 1); continue; }
      if (d.pg && '+-*/<>=~!@#%^&|`?'.includes(c)) { let e = i; while (e < n && '+-*/<>=~!@#%^&|`?'.includes(s[e]) && !(e > i && (s.startsWith('--', e) || s.startsWith('/*', e)))) e++; let v = s.slice(i, e); if (v.length > 1 && !/[~!@#%^&|`?]/.test(v)) while (v.length > 1 && /[+-]$/.test(v)) v = v.slice(0, -1); add('op', i + v.length); continue; }
      const op = OPS.find(o => s.startsWith(o, i) && !(o === '**' && dn !== 'oracle') && !((o[0] === '?' || o[0] === '#' || o === '@>' || o === '<@' || o[0] === '~' || o.startsWith('!~')) && !d.pg)); add('op', i + (op ? op.length : s.codePointAt(i) > 0xffff ? 2 : 1));
    }
    return { toks: out, problems, line };
  }
  const lastReal = a => { for (let k = a.length - 1; k >= 0; k--) if (!/^(ws|lc|bc)$/.test(a[k].t)) return a[k]; return null; };

  // marks each token: U = upper-case word, sp = space before, nb = line breaks before, kw = keyword here
  function mark(toks) {
    const r = []; let sp = false, nb = 0;
    for (const x of toks) { if (x.t === 'ws') { sp = true; nb += (x.v.match(/\n/g) || []).length; continue; } r.push({ ...x, sp, nb, U: x.t === 'w' ? x.v.toUpperCase() : x.v }); sp = false; nb = 0; }
    const real = r.filter(x => x.t !== 'lc' && x.t !== 'bc'), near = x => (x && x.t !== 'raw' && x.t !== 'delim' ? (x.t === 'w' ? x.U : x.v) : ';');
    real.forEach((x, k) => {
      if (x.t !== 'w') return; const a = real[k - 1], b = real[k + 1];
      if ((a && a.v === '.') || (b && b.v === '.') || (a && a.v === '@') || (a && a.t === 'op' && a.v === ':')) return;
      if (RES.has(x.U)) { x.kw = !(a && a.U === 'AS' && !/^(SELECT|WITH|VALUES|INSERT|UPDATE|DELETE|NOT|ON|DEFAULT|NULL)$/.test(x.U)); return; }
      const P = PAIR[x.U]; if (P) x.kw = P.some(([p, q]) => (!p || p.test(near(a))) && (!q || q.test(near(b))));
    });
    return r;
  }
  // brackets and CASE ... END become groups
  function tree(toks, problems, line) {
    const root = { kids: [] }, st = [root], top = () => st[st.length - 1];
    toks.forEach((x, k) => {
      if (x.t === '(' || x.t === '[') { const g = { g: x.t, open: x, kids: [] }; top().kids.push(g); st.push(g); return; }
      if (x.t === ')' || x.t === ']') {
        const want = x.t === ')' ? '(' : '['; let at = st.length - 1; while (at > 0 && st[at].g !== want) at--;
        if (at > 0) { while (st.length - 1 > at) uncase(); top().close = x; st.pop(); } else { problems.push({ line: line(x.p), msg: `This ${x.t} has no opening ${want}.`, pos: x.p }); top().kids.push(x); } return;
      }
      if (x.kw && x.U === 'CASE' && !(toks[k - 1] && toks[k - 1].U === 'END')) { const g = { g: 'case', open: x, kids: [] }; top().kids.push(g); st.push(g); return; }
      if (x.U === 'END' && x.t === 'w' && top().g === 'case') { top().close = x; st.pop(); return; }
      if ((x.t === ';' || x.t === 'raw') && st.length > 1) { while (st.length > 1 && top().g === 'case') uncase(); if (st.length > 1 && x.t === 'raw') while (st.length > 1) uncase(true); }
      top().kids.push(x);
    });
    while (st.length > 1) uncase(true);
    function uncase(report) { const g = st.pop(); if (g.g !== 'case') { if (report || true) problems.push({ line: line(g.open.p), msg: `This ${g.g} is never closed.`, pos: g.open.p }); return; } const p = top(); p.kids.pop(); p.kids.push({ ...g.open }, ...g.kids); }
    return root.kids;
  }

  const cache = new Map();
  function joinSafe(a, b, dn) { const key = dn + a.v + '\u0000' + b.v; if (cache.has(key)) return cache.get(key); let ok = false; if (a.v.length + b.v.length < 400) { const l = lex(' ' + a.v + b.v, dn); ok = !l.problems.length && l.toks.length === 3 && l.toks[1].v === a.v && l.toks[2].v === b.v && l.toks[1].t === a.t && l.toks[2].t === b.t; } if (cache.size > 20000) cache.clear(); cache.set(key, ok); return ok; }
  const KWP = set('IN VALUES AS ON AND OR NOT WHERE EXISTS USING SELECT FROM JOIN WHEN THEN ELSE CASE BY UNION ALL HAVING OVER FILTER SET CHECK KEY BETWEEN LIKE IS INTO EXCEPT INTERSECT DISTINCT ANY SOME WITH INTERVAL LIMIT RETURNING LATERAL GROUP OFFSET TOP MATERIALIZED');
  const KWP2 = set('ANY SOME INTERVAL OFFSET TOP MATERIALIZED');
  // what goes between two tokens on one line
  function gap(a, b, pre, dn) {
    if (!a) return ''; const src = b.sp ? ' ' : '', tight = b.sp && !joinSafe(a, b, dn) ? ' ' : '';
    if (b.t === ',' || b.t === ';' || b.t === ')' || b.t === ']') return tight; if (a.t === '(' || a.t === '[') return tight;
    if (a.t === 'tpl' || b.t === 'tpl' || a.v === '.' || b.v === '.' || a.v === '..' || b.v === '..' || b.t === 'delim') return src;
    if (b.t === '(') { if (a.t === 'w') return a.kw && KWP.has(a.U) && !(a.U === 'LEFT' || a.U === 'RIGHT') || (a.U === 'INTERVAL' && b.sp) ? ' ' : src; if (a.t === 'op') return pre ? src : ' '; return a.t === ',' ? ' ' : src; }
    if (b.t === '[') return a.t === ',' || (a.t === 'op' && !pre) ? ' ' : src;
    if (a.v === '::' || b.v === '::') return tight;
    if (/^(:|@|!|\\|\{|\}|\$|\?)$/.test(a.v) || /^(:|@|!|\\|\{|\}|\$)$/.test(b.v)) return a.t === ',' ? ' ' : src;
    if ((a.v === '%' || b.v === '%') && dn === 'oracle') return src; if ((a.v === '-' || b.v === '-') && dn === 'bigquery') return src;
    if (pre && a.t === 'op') return src; // after a sign such as -1
    return ' ';
  }
  const isPre = (a, b) => b.t === 'op' && /^[-+~]$/.test(b.v) && (!a || a.t === 'op' || a.t === ',' || a.t === '(' || a.t === '[' || a.kw);
  const show = (x, o) => (x.kw && o.kwcase !== 'keep' ? (o.kwcase === 'lower' ? x.v.toLowerCase() : x.U) : x.v);
  const first = n => (n.g ? n.open : n);
  const leaves = (nodes, out = []) => { for (const n of nodes) { if (n.g) { out.push(n.open); leaves(n.kids, out); if (n.close) out.push(n.close); } else out.push(n); } return out; };

  function format(text, dn, o) {
    const L = lex(text, dn), problems = L.problems; const T = mark(L.toks);
    if (problems.some(p => p.fatal)) return { ok: false, problems, out: '' };
    const nodes = tree(T, problems, L.line), W = Math.max(40, o.width || 80), TAB = o.indent === 'tab' ? '\t' : ' '.repeat(Number(o.indent) || 2), TW = o.indent === 'tab' ? 4 : TAB.length;
    const out = []; let glue = false, cur = '', len = 0, prev = null, pre = false, need = -1;
    const flush = () => { out.push(cur.replace(/[ \t]+$/, (m) => (prev && prev.t === 'lc' ? m : ''))); cur = ''; len = 0; };
    const nl = ind => { glue = false; if (cur) flush(); need = -1; cur = ''; len = 0; pend = ind; }; let pend = 0;
    const write = (s) => { if (!cur) { cur = TAB.repeat(pend); len = pend * TW; } cur += s; const k = s.lastIndexOf('\n'); if (k >= 0) len = s.length - k - 1; else len += s.length; };
    function put(x, ind) {
      if (need >= 0 || (cur && prev && prev.t === 'str' && x.t === 'str' && x.nb && dn !== 'sqlserver')) nl(ind);
      const isC = x.t === 'lc' || x.t === 'bc';
      if (isC && x.nb && cur) nl(ind);
      if (glue) glue = false; else if (cur) write(isC || (prev && prev.t === 'bc') ? ((isC && !x.sp && x.t === 'bc') || /^[,;)]$/.test(x.t) ? '' : ' ') : gap(prev, x, pre, dn));
      const bcw = prev; write(show(x, o)); if (!isC) { pre = isPre(bcw && bcw.t !== 'bc' ? bcw : prev, x); } prev = x;
      if (x.t === 'lc') need = ind; else if (x.t === 'bc') x.after = true;
    }
    function flat(ns) { // the one-line text, or null when it needs more than one line
      let s = '', a = null, p = false; for (const x of leaves(ns)) { if (x.t === 'lc' || x.t === 'raw' || (x.t === 'bc' && (x.nb || x.v.includes('\n'))) || (a && a.t === 'bc' && x.nb && !/^[,;)]$/.test(x.t)) || (x.t === 'str' && (x.v.includes('\n') || (a && a.t === 'str' && x.nb)))) return null; const c = x.t === 'bc' || (a && a.t === 'bc'); if (a) s += c ? ((x.t === 'bc' && !x.sp) || /^[,;)]$/.test(x.t) ? '' : ' ') : gap(a, x, p, dn); s += show(x, o); p = isPre(a, x); a = x; if (s.length > W + 200) return s; } return s;
    }
    const fits = (ns, extra = 0) => { const f = flat(ns); return f !== null && (cur ? len + 1 : pend * TW) + f.length + extra <= W && !hasSub(ns); };
    const hasSub = ns => ns.some(n => n.g && (isSub(n) ? (flat([n]) || 'x'.repeat(99)).length > 46 : hasSub(n.kids)));
    const words = (n, k = 0) => { const a = []; for (const x of n.kids) { if (!x.g && (x.t === 'lc' || x.t === 'bc')) continue; if (x.g) break; a.push(x.U); if (a.length > k) break; } return a; };
    function isSub(n) { return n.g === '(' && /^(SELECT|WITH|INSERT|UPDATE|DELETE|VALUES|MERGE)$/.test(words(n)[0] || ''); }
    const seq = (ns, ind) => { for (const n of ns) { afterBc(n, ind); n.g ? group(n, ind) : put(n, ind); } };
    const afterBc = (n, ind) => { if (prev && prev.t === 'bc' && first(n).nb && cur && n.t !== ')') nl(ind); };
    function split(ns, test) { const r = [[]]; ns.forEach((n, k) => { if (test(n, k)) { r[r.length - 1].sep = n; r.push([]); } else r[r.length - 1].push(n); }); return r; }
    // a trailing comment stays on the line of the item it belongs to
    function tidy(items, before) { for (let k = 0; k + 1 < items.length; k++) { const next = items[k + 1]; items[k].tail = []; while (next.length && !next[0].g && (next[0].t === 'lc' || next[0].t === 'bc') && !next[0].nb && next[0].t === 'lc') items[k].tail.push(next.shift()); if (!before) { while (items[k].length && !items[k][items[k].length - 1].g && items[k][items[k].length - 1].t === 'lc' && !items[k][items[k].length - 1].nb) items[k].tail.unshift(items[k].pop()); } } return items; }
    function list(ns, ind, fillNums) {
      const items = tidy(split(ns, n => n.t === ','), o.comma === 'first');
      if (fillNums && items.length > 6 && items.every(x => x.length === 1 && !x.g && !x[0].g && /^(num|str|param)$/.test(x[0].t) && !x[0].v.includes('\n') && !(x.tail || []).length)) { items.forEach((x, k) => { if (cur && len + 2 + x[0].v.length + 1 > W) nl(ind); put(x[0], ind); if (x.sep) put(x.sep, ind); }); return; }
      items.forEach((x, k) => {
        if (k) nl(ind); if (k && o.comma === 'first') { put(items[k - 1].sep, ind); if (!x.length) return; write(' '); prev = null; glue = true; }
        seq(x, ind); if (x.tail) { if (o.comma !== 'first' && x.sep) put(x.sep, ind); x.tail.forEach(c => put(c, ind)); } else if (x.sep && o.comma !== 'first') put(x.sep, ind);
      });
    }
    function conds(ns, ind) {
      let bt = false; const items = split(ns, n => { if (n.g || !n.kw) return false; if (n.U === 'BETWEEN') { bt = true; return false; } if (n.U === 'AND' && bt) { bt = false; return false; } return n.U === 'AND' || n.U === 'OR'; }); tidy(items, o.logic !== 'end');
      items.forEach((x, k) => { if (k) { nl(ind); if (o.logic !== 'end') put(items[k - 1].sep, ind); } seq(x, ind); if (o.logic === 'end' && x.sep) put(x.sep, ind); (x.tail || []).forEach(c => put(c, ind)); });
    }
    const logical = ns => { let bt = false; return ns.some(n => { if (n.g || !n.kw) return false; if (n.U === 'BETWEEN') bt = true; else if (n.U === 'AND' && bt) bt = false; else return n.U === 'AND' || n.U === 'OR'; return false; }); };
    const count = ns => ns.reduce((a, n) => a + (n.t === ',' ? 1 : 0), 1);
    function group(n, ind) {
      if (need >= 0) nl(ind);
      if (n.g === 'case') {
        if (fits([n], 1)) return seqFlat(n); const base = ind; put(n.open, ind);
        n.kids.forEach((k, i) => { if (!k.g && k.kw && (k.U === 'WHEN' || k.U === 'ELSE')) { nl(base + 1); } afterBc(k, base + 1); k.g ? group(k, base + 1) : put(k, base + 1); }); if (n.close) { nl(base); put(n.close, base); } return;
      }
      if (!n.force && fits([n], 1)) return seqFlat(n);
      if (!n.kids.length) { put(n.open, ind); if (n.close) put(n.close, ind); return; }
      const win = /^(PARTITION|ORDER)$/.test(words(n)[0] || '') && n.kids[1] && n.kids[1].U === 'BY';
      put(n.open, ind);
      if (isSub(n)) { nl(ind + 1); statement(n.kids, ind + 1); } else if (win) { nl(ind + 1); clauses(n.kids, ind + 1, WIN); } else if (count(n.kids) > 1) { nl(ind + 1); list(n.kids, ind + 1, true); } else if (logical(n.kids)) { nl(ind + 1); conds(n.kids, ind + 1); }
      else { const br = leaves(n.kids).some(x => x.t === 'lc' || (x.t === 'bc' && x.nb)) || n.kids.length > 1; if (br) nl(ind + 1); seq(n.kids, br ? ind + 1 : ind); if (!br) { if (n.close) put(n.close, ind); return; } }
      if (n.close) { nl(ind); put(n.close, ind); }
    }
    const seqFlat = n => { for (const x of leaves([n])) put(x, 0); };

    // ---- clauses ----
    const WIN = (ns, k) => { const U = ns[k].U, b = ns[k + 1] && ns[k + 1].U; return (U === 'PARTITION' || U === 'ORDER') && b === 'BY' ? [2, 'list'] : /^(ROWS|RANGE|GROUPS)$/.test(U) && /^(BETWEEN|UNBOUNDED|CURRENT|\d+)$/.test(b || '') ? [1, 'plain'] : null; };
    function matcher(kind) {
      return (ns, k) => {
        const x = ns[k]; if (x.g || x.t !== 'w') return null; const U = x.U, N = j => (ns[k + j] && !ns[k + j].g ? ns[k + j].U : ns[k + j] ? '(' : ''), pn = ns[k - 1], P = pn ? (pn.g ? ')' : pn.U) : '';
        if (P === '.' || N(1) === '.' || (pn && pn.t === 'op' && P !== '*') || (P === 'AS' && !/^(SELECT|WITH|VALUES|INSERT|UPDATE|DELETE)$/.test(U))) return null;
        const start = k === 0 || P === 'AS' || P === ';';
        switch (U) {
          case 'SELECT': { let c = 1; while (/^(DISTINCT|ALL|TOP|DISTINCTROW|SQL_CALC_FOUND_ROWS)$/.test(N(c))) { c++; if (N(c - 1) === 'TOP') { c++; if (N(c) === 'PERCENT') c++; if (N(c) === 'WITH' && N(c + 1) === 'TIES') c += 2; } else if (N(c - 1) === 'DISTINCT' && N(c) === 'ON' && N(c + 1) === '(') c += 2; } return [c, 'list']; }
          case 'FROM': return P === 'DISTINCT' && /^(IS|NOT)$/.test(ns[k - 2] && ns[k - 2].U) ? null : [1, 'join'];
          case 'WHERE': case 'HAVING': return [1, 'cond']; case 'QUALIFY': return x.kw ? [1, 'cond'] : null;
          case 'GROUP': return N(1) === 'BY' && P !== 'WITHIN' ? [2, 'list'] : null; case 'ORDER': return N(1) === 'BY' ? [2, 'list'] : N(1) === 'SIBLINGS' ? [3, 'list'] : null;
          case 'PARTITION': case 'CLUSTER': return kind === 'CREATE' && N(1) === 'BY' ? [2, 'list'] : null;
          case 'LIMIT': return /^\($|^[\d?:@$]|^ALL$/.test(N(1)) || ns[k + 1]?.t === 'param' || ns[k + 1]?.t === 'tpl' ? [1, 'plain'] : null; case 'OFFSET': return /^[\d?:@$(]/.test(N(1)) && k > 0 ? [1, 'plain'] : null; case 'FETCH': return /^(FIRST|NEXT)$/.test(N(1)) ? [1, 'plain'] : null;
          case 'WINDOW': return N(2) === 'AS' ? [1, 'list'] : null;
          case 'UNION': case 'INTERSECT': case 'EXCEPT': case 'MINUS': return N(1) === '(' && U === 'EXCEPT' && kind !== 'SET' && dn === 'bigquery' ? null : /^(ALL|DISTINCT)$/.test(N(1)) ? [2, 'setop'] : /^(SELECT|\(|WITH|VALUES|TABLE)$/.test(N(1)) ? [1, 'setop'] : null;
          case 'WITH': { if (kind === 'GRANT') return null; let c = 1; if (N(1) === 'RECURSIVE') c++; const a = N(c + 1); return a === 'AS' && /^(\(|MATERIALIZED|NOT)$/.test(N(c + 2)) || (a === '(' && N(c + 2) === 'AS') ? [c, 'with'] : null; }
          case 'VALUES': return pn && (pn.t === 'op' || pn.t === ',') ? null : [1, 'values'];
          case 'SET': return kind === 'UPDATE' || kind === 'MERGE' || (kind === 'INSERT') ? [1, 'list'] : null;
          case 'INSERT': if (kind === 'MERGE' && P === 'THEN') return [1, 'plain']; return start && N(1) !== '(' ? [N(1) === 'INTO' ? 2 : 1, 'plain'] : null; case 'UPDATE': if (kind === 'MERGE' && P === 'THEN') return N(1) === 'SET' ? [2, 'list'] : null; return start ? [1, 'join'] : null; case 'DELETE': if (kind === 'MERGE' && P === 'THEN') return [1, 'plain']; return start ? [N(1) === 'FROM' ? 2 : 1, 'join'] : null;
          case 'MERGE': return start ? [N(1) === 'INTO' ? 2 : 1, 'plain'] : null; case 'USING': return kind === 'MERGE' || (kind === 'DELETE' && pn) ? [1, 'plain'] : null;
          case 'ON': return kind === 'MERGE' ? [1, 'cond'] : N(1) === 'CONFLICT' ? [2, 'plain'] : N(1) === 'DUPLICATE' ? [4, 'list'] : null;
          case 'WHEN': return kind === 'MERGE' ? [1, 'when'] : null; case 'RETURNING': return [1, 'list'];
          case 'OUTPUT': return /^(INSERT|UPDATE|DELETE|MERGE)$/.test(kind) && dn === 'sqlserver' ? [1, 'list'] : null;
          case 'CONNECT': return N(1) === 'BY' ? [2, 'cond'] : null; case 'START': return N(1) === 'WITH' && kind !== 'CREATE' ? [2, 'cond'] : null;
          case 'FOR': return /^(UPDATE|SHARE|JSON|XML)$/.test(N(1)) && k > 1 ? [2, 'plain'] : null;
          default: return null;
        }
      };
    }
    const JOIN = set('JOIN INNER LEFT RIGHT FULL CROSS NATURAL OUTER STRAIGHT_JOIN');
    function joinAt(ns, k) { const x = ns[k]; if (x.g || x.t !== 'w' || !JOIN.has(x.U)) return 0; if (k && !ns[k - 1].g && (ns[k - 1].v === '.' || ns[k - 1].U === 'AS')) return 0; let c = k; while (ns[c] && !ns[c].g && /^(INNER|LEFT|RIGHT|FULL|CROSS|NATURAL|OUTER|ANTI|SEMI|ASOF|HASH|LOOP|MERGE|GLOBAL)$/.test(ns[c].U)) c++; return ns[c] && !ns[c].g && /^(JOIN|APPLY|STRAIGHT_JOIN)$/.test(ns[c].U) ? c - k + 1 : 0; }
    function joins(ns, ind, base) {
      const parts = [[]]; for (let k = 0; k < ns.length;) { const j = joinAt(ns, k); if (j) { parts.push(ns.slice(k, k + j)); parts[parts.length - 1].j = j; k += j; } else parts[parts.length - 1].push(ns[k++]); }
      parts.forEach((p, i) => {
        if (!p.length) return; if (i) nl(base); if (!p.j) { if (count(p) > 1 && !fits(p)) { nl(ind); list(p, ind); } else seq(p, base); return; }
        const on = p.findIndex(n => !n.g && n.U === 'ON' && n.kw); if (on < 0) return seq(p, base);
        const cond = p.slice(on + 1); seq(p.slice(0, on + 1), base); if (logical(cond) && !fits(cond)) { conds(cond, base + 1); } else seq(cond, base);
      });
    }
    function body(kind, ns, ind, base) {
      if (!ns.length) return;
      if (kind === 'list') { const c = count(ns); const f = fits(ns); if (f && c <= 3) return seq(ns, ind); if (c === 1) { return seq(ns, base); } nl(ind); return list(ns, ind); }
      if (kind === 'cond') { if (logical(ns)) { const f = flat(ns); if (f !== null && !hasSub(ns) && f.length <= Math.min(50, W - len - 1) && !/[()]/.test(f) && (f.match(/ (AND|OR) /gi) || []).length <= 1 && len + 1 + f.length <= W) return seq(ns, ind); nl(ind); return conds(ns, ind); } return seq(ns, base); }
      if (kind === 'join') return joins(ns, ind, base);
      if (kind === 'values') { const c = count(ns); if (c === 1) return seq(ns, base); nl(ind); return list(ns, ind); }
      if (kind === 'with') { const it = tidy(split(ns, n => n.t === ','), false); it.forEach((x, k) => { if (k) nl(base); x.forEach(n => { if (isSub(n)) n.force = true; }); seq(x, base); if (x.sep) put(x.sep, base); (x.tail || []).forEach(c => put(c, base)); }); return; }
      seq(ns, base);
    }
    function clauses(ns, ind, m) {
      const cuts = []; for (let k = 0; k < ns.length;) { const r = m(ns, k); if (r) { cuts.push([k, r[0], r[1]]); k += Math.max(1, r[0]); } else k++; }
      const lead = ns.slice(0, cuts.length ? cuts[0][0] : ns.length); if (lead.length) { seq(lead, ind); }
      let shift = 0; const m0 = cuts.length && m === WIN;
      cuts.forEach(([k, n, kind], i) => {
        if (kind === 'when') shift = 0; const at = ind + shift; const end = i + 1 < cuts.length ? cuts[i + 1][0] : ns.length;
        let e = end, moved = []; // comments on their own line before the next clause belong to that clause
        while (e > k + n && !ns[e - 1].g && (ns[e - 1].t === 'lc' || ns[e - 1].t === 'bc') && ns[e - 1].nb && i + 1 < cuts.length) e--; moved = ns.slice(e, end);
        if (cur && (k > 0 || need >= 0)) nl(at); seq(ns.slice(k, k + n), at); let rest = ns.slice(k + n, e);
        while (rest.length && !rest[0].g && rest[0].t === 'lc' && !rest[0].nb) put(rest.shift(), at + 1);
        body(kind, rest, at + 1, m0 || kind === 'plain' || kind === 'join' || kind === 'with' || kind === 'setop' ? at : at); if (kind === 'when') shift = 1;
        if (moved.length) { nl(ind + (cuts[i + 1][2] === 'when' ? 0 : shift)); seq(moved, ind + shift); }
      });
    }
    function statement(ns, ind) {
      const w0 = ns.filter(n => !(n.t === 'lc' || n.t === 'bc')), U = k => (w0[k] ? (w0[k].g ? '(' : w0[k].U) : ''); let kind = U(0);
      if (kind === 'WITH' || kind === 'EXPLAIN') { const x = ns.find(n => !n.g && n.kw && /^(SELECT|INSERT|UPDATE|DELETE|MERGE)$/.test(n.U)); kind = x ? x.U : kind; } if (kind === 'REPLACE') kind = 'INSERT';
      if (/^(GRANT|REVOKE|DENY|COMMENT|USE|SHOW|DROP|TRUNCATE|SET|CALL|EXEC|EXECUTE|COMMIT|ROLLBACK|ANALYZE|VACUUM|PRAGMA)$/.test(kind)) return seq(ns, ind);
      if (kind === 'ALTER') { if (count(ns) > 1 && !fits(ns)) { const c = ns.findIndex(n => !n.g && /^(ADD|DROP|MODIFY|ALTER|CHANGE|RENAME)$/.test(n.U) && n !== w0[0]); if (c > 0) { seq(ns.slice(0, c), ind); nl(ind + 1); return list(ns.slice(c), ind + 1); } } return seq(ns, ind); }
      if (kind === 'CREATE') { const tb = w0.slice(0, 7).findIndex(n => !n.g && n.U === 'TABLE'), g = ns.find(n => n.g === '('); if (tb > 0 && g && !isSub(g) && g.kids.length > 2) g.force = true; }
      clauses(ns, ind, matcher(kind));
    }

    // ---- scripts: statements, procedural blocks, client lines ----
    let depth = 0, stack = [], first1 = true, proc = false, header = false;
    const gapLines = raw => { if (first1) return; nl(0); if (!raw) if (depth === 0 && !proc) for (let k = 0; k < (o.gap ?? 1); k++) out.push(''); };
    const begin = raw => { gapLines(raw); first1 = false; nl(depth); };
    const PROC = ns => { const a = ns.filter(n => !n.g && n.t === 'w').slice(0, 12).map(n => n.U); if (!a.length) return ''; if (/^(CREATE|ALTER)$/.test(a[0]) && a.slice(1, 9).some(x => /^(PROCEDURE|PROC|FUNCTION|TRIGGER|PACKAGE|EVENT)$/.test(x)) && !a.slice(1, 3).some(x => /^(TABLE|VIEW|INDEX)$/.test(x))) return 'head'; if (a[0] === 'BEGIN' && !/^(TRAN|TRANSACTION|WORK|ISOLATION|READ|DEFERRED|IMMEDIATE|EXCLUSIVE|CONCURRENT)?$/.test(a[1] || '')) return 'block'; if (/^(IF|WHILE|LOOP|REPEAT)$/.test(a[0])) return 'block'; if (a[0] === 'DECLARE' && /^(oracle|snowflake|postgresql)$/.test(dn)) return 'block'; return ''; };
    // cut the node list into statements
    const isDelim = nodes.some(x => x.t === 'delim'); let buf = []; const emitStmt = (term, extra) => {
      const ns = buf; buf = []; const real = ns.some(n => n.g || (n.t !== 'lc' && n.t !== 'bc'));
      if (!ns.length && !term) return; begin();
      const pre0 = []; while (ns.length && !ns[0].g && (ns[0].t === 'lc' || ns[0].t === 'bc') && (ns.length === 1 || first(ns[1]).nb || ns[0].t === 'lc')) pre0.push(ns.shift()); pre0.forEach(c => { if (cur) nl(depth); put(c, depth); nl(depth); });
      const tail = []; if (term && real && !(extra && extra.length)) while (ns.length && !ns[ns.length - 1].g && ns[ns.length - 1].t === 'lc') tail.unshift(ns.pop());
      if (ns.length) { proc ? procPart(ns) : statement(ns, depth); } if (term) { if (cur && prev && prev.t === 'lc') nl(depth); put(term, depth); } tail.forEach(c => put({ ...c, nb: 0, sp: true }, depth)); (extra || []).forEach(c => put(c, depth));
    };
    // inside procedural code: BEGIN, THEN, ELSE, LOOP and END steer the indentation, the statements between them are formatted as usual
    function procPart(ns) {
      let seg = []; const isW = (n, r) => n && !n.g && n.t === 'w' && r.test(n.U); 
      const line1 = () => { if (cur) nl(depth); else pend = depth; };
      const done = () => { if (!seg.length) return; const s = seg; seg = []; line1(); const h = s.find(n => n.g || (n.t !== 'lc' && n.t !== 'bc')); if (header || (h && isW(h, /^(IF|ELSIF|ELSEIF|WHILE|FOR|WHEN|EXCEPTION|DECLARE|RETURN|RAISE|CALL|EXEC|EXECUTE|PRINT|OPEN|CLOSE|FETCH|LOOP|REPEAT|UNTIL)$/)) || (h && !h.g && h.t !== 'w')) seq(s, depth + (header ? 1 : 0)); else statement(s, depth); };
      ns.forEach((n, k) => {
        const next = ns.slice(k + 1).find(x => x.g || (x.t !== 'lc' && x.t !== 'bc')), prevN = ns[k - 1];
        if (n.g || n.t !== 'w' || (prevN && (prevN.v === '.' || prevN.t === 'op'))) { seg.push(n); return; }
        const atStart = !seg.some(x => x.g || (x.t !== 'lc' && x.t !== 'bc'));
        if (header && /^(AS|IS)$/.test(n.U) && !(next && next.t === 'str')) { seg.push(n); done(); header = false; if (dn !== 'sqlserver' && !isW(next, /^(BEGIN|SELECT|WITH|DECLARE)$/)) { stack.push('decl'); depth++; } return; }
        if (/^BEGIN$/.test(n.U) && !(isW(next, /^(TRAN|TRANSACTION|WORK)$/))) { done(); header = false; if (stack[stack.length - 1] === 'decl') { stack.pop(); depth--; } line1(); put(n, depth); if (isW(next, /^(TRY|CATCH)$/)) { next.eat = true; put(next, depth); } stack.push('b'); depth++; return; }
        if (n.eat) return;
        if (header) { seg.push(n); return; }
        if (n.U === 'DECLARE' && atStart && /^(oracle|snowflake|postgresql)$/.test(dn)) { done(); line1(); put(n, depth); stack.push('decl'); depth++; return; }
        if (n.U === 'END') { done(); const what = isW(next, /^(IF|LOOP|CASE|WHILE|REPEAT|FOR)$/); while (stack.length) { const top = stack.pop(); depth = Math.max(0, depth - 1); if (what ? top !== 'decl' : top === 'b' || (top === 'loop' && !stack.includes('b'))) break; } line1(); put(n, depth); if (isW(next, /^(IF|LOOP|CASE|WHILE|REPEAT|TRY|CATCH|FOR)$/)) { next.eat = true; put(next, depth); } return; }
        if (n.U === 'EXCEPTION' && atStart && stack[stack.length - 1] === 'b' && isW(next, /^WHEN$/)) { done(); depth--; line1(); put(n, depth); depth++; return; }
        if (/^(ELSE|ELSIF|ELSEIF)$/.test(n.U)) { const inIf = stack[stack.length - 1] === 'then'; if (inIf) depth--; if (n.U === 'ELSE') { done(); line1(); put(n, depth); if (inIf) depth++; return; } if (inIf) stack.pop(); seg.push(n); return; }
        if (n.U === 'WHEN' && atStart && stack[stack.length - 1] === 'then' && stack.when) { stack.pop(); depth--; seg.push(n); return; }
        if (n.U === 'THEN' && seg.length && isW(seg.find(x => x.g || (x.t !== 'lc' && x.t !== 'bc')), /^(IF|ELSIF|ELSEIF|WHEN)$/)) { stack.when = isW(seg[0], /^WHEN$/); seg.push(n); done(); stack.push('then'); depth++; return; }
        if (/^(LOOP|DO)$/.test(n.U) && (atStart || isW(seg[0], /^(WHILE|FOR)$/)) && !(prevN && prevN.U === 'END')) { seg.push(n); done(); stack.push('loop'); depth++; return; }
        if (n.U === 'REPEAT' && atStart && !next?.g) { seg.push(n); done(); stack.push('loop'); depth++; return; }
        seg.push(n);
      });
      done();
    }
    for (let k = 0; k < nodes.length; k++) {
      const n = nodes[k];
      if (n.t === 'raw') { emitStmt(null); proc = false; depth = 0; stack = []; begin(/^(GO\b|\/|DELIMITER\s+;)/i.test(n.v) || /\\\.$/.test(n.v) || (nodes[k - 1] && nodes[k - 1].t === 'raw')); put(n, 0); need = 0; continue; }
      if (n.t === ';' || n.t === 'delim') {
        const tail = []; while (nodes[k + 1] && !nodes[k + 1].g && nodes[k + 1].t === 'lc' && !nodes[k + 1].nb) tail.push(nodes[++k]);
        if (!proc && buf.length) { const p = PROC(buf); if (p) { proc = true; header = p === 'head'; } }
        if (n.t === 'delim') { emitStmt(n, tail); proc = false; header = false; depth = 0; stack = []; continue; }
        
        emitStmt(n, tail); header = false; if (proc && !stack.length && !isDelim && !(dn === 'sqlserver')) { proc = false; depth = 0; } if (!stack.length && dn === 'sqlserver') proc = false; continue;
      }
      if (n.t === 'str' && n.dollar) { buf.push(n); continue; }
      buf.push(n);
    }
    if (buf.length) { if (!proc) { const p = PROC(buf); if (p) { proc = true; header = p === 'head'; } } emitStmt(null); }
    if (cur) flush(); while (out.length && out[0] === '') out.shift();
    const res = out.join('\n'), same = compare(T, mark(lex(res, dn).toks));
    if (!same) return { ok: true, out: text, problems: [...problems, { line: 1, msg: 'This text could not be laid out without a risk of changing it, so it is shown as you typed it.', kept: true }], kept: true };
    return { ok: true, out: res, problems };
  }
  // same tokens, same order. Case may differ only in words that both sides see as keywords. Comments are compared as their own list.
  function compare(A, B) {
    const real = l => l.filter(x => x.t !== 'lc' && x.t !== 'bc'), com = l => l.filter(x => x.t === 'lc' || x.t === 'bc').map(x => x.v); const a = real(A), b = real(B); if (a.length !== b.length) return false;
    for (let k = 0; k < a.length; k++) { if (a[k].t !== b[k].t || (a[k].v !== b[k].v && !(a[k].kw && b[k].kw && a[k].U === b[k].U))) return false; if (k && a[k].t === 'str' && a[k - 1].t === 'str' && !a[k].nb !== !b[k].nb) return false; }
    const ca = com(A), cb = com(B); return ca.length === cb.length && ca.every((x, k) => x === cb[k]);
  }
  function minify(text, dn, keepComments) {
    const L = lex(text, dn), problems = L.problems; if (problems.some(p => p.fatal)) return { ok: false, problems, out: '' }; const T = mark(L.toks); tree(T, problems, L.line);
    let s = '', a = null, brk = false; const keep = x => keepComments || /^\/\*[!+]/.test(x.v) || /^--\+/.test(x.v);
    for (const x of T) {
      if ((x.t === 'lc' || x.t === 'bc') && !keep(x)) { brk = true; continue; }
      if (x.t === 'raw') { if (s) s += '\n'; s += x.v + '\n'; a = null; continue; }
      if (a) { const sp = x.sp || brk; if (a.t === 'lc' || (a.t === 'str' && x.t === 'str' && x.nb)) s += '\n'; else if (sp && !((a.t === 'w' && x.t === '(' && !a.kw) ? false : (/^[(),;[\]]$/.test(a.t + '') || /^[(),;[\]]$/.test(x.t) || a.t === 'op' || x.t === 'op') && !/^[-.:@%?!$\\{}]/.test(a.v) && !/^[-.:@%?!$\\{}]/.test(x.v) && joinSafe(a, x, dn))) s += ' '; else if (!sp && brk) s += ' '; }
      s += x.v; a = x; brk = false;
    }
    const strip = l => l.filter(x => (x.t !== 'lc' && x.t !== 'bc') || keep(x)); if (!compare(strip(T), mark(lex(s, dn).toks))) return { ok: true, out: text, kept: true, problems: [...problems, { line: 1, msg: 'This text could not be made smaller without a risk of changing it.', kept: true }] };
    return { ok: true, out: s, problems };
  }
  function tables(text, dn) {
    const L = lex(text, dn); if (L.problems.some(p => p.fatal)) return []; const ns = tree(mark(L.toks).filter(x => x.t !== 'lc' && x.t !== 'bc'), [], L.line), found = new Map(), ctes = new Set();
    const SKIP = /^(ONLY|LATERAL|IF|NOT|EXISTS|IGNORE|LOW_PRIORITY|QUICK|TABLE|TOP|OVERWRITE)$/;
    const name = (l, k) => { while (l[k] && !l[k].g && (SKIP.test(l[k].U) && l[k + 1] && l[k + 1].v !== '.')) k++; if (!l[k] || l[k].g || !/^(w|id|param|tpl)$/.test(l[k].t) || (l[k].t === 'w' && RES.has(l[k].U) && l[k].kw)) return null; let s = l[k].v; k++; while (l[k] && !l[k].g && (l[k].v === '.' || (l[k].v === '-' && dn === 'bigquery' && !l[k].sp) || (l[k - 1].v === '.' && l[k].t !== ',') || (l[k - 1].v === '-' && !l[k].sp && dn === 'bigquery') || ((l[k].t === 'tpl' || l[k - 1].t === 'tpl') && !l[k].sp))) s += l[k++].v; if (l[k] && l[k].g === '(' && !l[k].open.sp) return { fn: s, k }; return { s, k }; };
    const add = (s, how) => { const key = s.replace(/["`[\]]/g, '').toLowerCase(); if (ctes.has(key)) return; const e = found.get(key) || { name: s, uses: 0, how: new Set() }; e.uses++; e.how.add(how); found.set(key, e); };
    const cte = l => { l.forEach((n, k) => { if (n.g) cte(n.kids); else if (n.U === 'WITH' && n.kw) { let j = k + 1; if (l[j] && l[j].U === 'RECURSIVE') j++; while (l[j] && !l[j].g) { const nm = l[j]; let q = j + 1; if (l[q] && l[q].g === '(') q++; if (!(l[q] && l[q].U === 'AS')) break; ctes.add(nm.v.replace(/["`[\]]/g, '').toLowerCase()); q++; while (l[q] && !l[q].g) q++; q++; if (l[q] && l[q].t === ',') j = q + 1; else break; } } }); };
    const walk = (l, sub) => l.forEach((n, k) => {
      if (n.g) return walk(n.kids, n.g === '(' ? /^(SELECT|WITH|INSERT|UPDATE|DELETE|MERGE)$/.test(n.kids[0] && !n.kids[0].g ? n.kids[0].U : '') || (n.kids[0] && n.kids[0].g === '(') || (l[k - 1] && /^(FROM|JOIN)$/.test(l[k - 1].U)) : sub);
      if (n.t !== 'w' || !sub) return; const P = l[k - 1] && !l[k - 1].g ? l[k - 1].U : ''; if (P === '.') return; let r;
      if (n.U === 'FROM' && P !== 'DISTINCT') { let j = k + 1; for (;;) { r = name(l, j); if (r && r.s) add(r.s, P === 'DELETE' ? 'deleted from' : 'read'); j = r ? r.k : j + 1; while (l[j] && (l[j].g || (l[j].t !== ',' && !/^(WHERE|GROUP|ORDER|UNION|HAVING|LIMIT|SET|SELECT|WINDOW|EXCEPT|INTERSECT|RETURNING)$/.test(l[j].U) && l[j].t !== ';'))) j++; if (!l[j] || l[j].t !== ',') break; j++; } }
      else if (n.U === 'JOIN' || n.U === 'STRAIGHT_JOIN' || (n.U === 'USING' && l.some(x => x.U === 'MERGE'))) { r = name(l, k + 1); if (r && r.s) add(r.s, 'read'); } else if (n.U === 'INTO' && !/^(SELECT)$/.test(P)) { r = name(l, k + 1); const x = r && (r.s || r.fn); if (x) add(x, 'written'); }
      else if (n.U === 'UPDATE' && !/^(DO|FOR|KEY|ON|THEN|BEFORE|AFTER|OR)$/.test(P) && l[k + 1] && l[k + 1].U !== 'SET') { r = name(l, k + 1); if (r && r.s) add(r.s, 'changed'); } else if (n.U === 'TABLE' && /^(CREATE|ALTER|DROP|TRUNCATE|TEMP|TEMPORARY|EXTERNAL|UNLOGGED|GLOBAL|LOCAL|REPLACE|TRANSIENT)$/.test(P)) { let j = k + 1; r = name(l, j); const x = r && (r.s || r.fn); if (x) add(x, 'defined'); }
      else if (n.U === 'REFERENCES') { r = name(l, k + 1); const x = r && (r.s || r.fn); if (x) add(x, 'referenced'); }
    });
    cte(ns); walk(ns, true); const refs = (l) => l.forEach((n, k) => { if (n.g) refs(n.kids); else if (n.U === 'REFERENCES' && n.kw) { const r = name(l, k + 1), x = r && (r.s || r.fn); if (x && !found.has(x.replace(/["`[\]]/g, '').toLowerCase())) add(x, 'referenced'); } }); refs(ns);
    return [...found.values()].map(e => ({ name: e.name, uses: e.uses, how: [...e.how] }));
  }
  // colours for the result: [class, text] pairs
  function paint(text, dn) { const T = lex(text, dn).toks; const M = mark(T).values(); return T.map(x => { if (x.t === 'ws') return ['', x.v]; const m = M.next().value; return [m.kw ? 'j-k' : x.t === 'str' ? 'j-s' : x.t === 'num' ? 'j-n' : x.t === 'lc' || x.t === 'bc' ? 'xc-c' : x.t === 'param' || x.t === 'tpl' || x.t === 'raw' ? 'j-l' : '', x.v]; }); }
  const stmts = (text, dn) => { const l = lex(text, dn).toks; let n = 0, some = false; for (const x of l) { if (x.t === ';' || x.t === 'delim' || x.t === 'raw') { if (some) n++; some = false; } else if (!/^(ws|lc|bc)$/.test(x.t)) some = true; } return n + (some ? 1 : 0); };
  function process(text, dn, o) { const r = o.mode === 'min' ? minify(text, dn, o.comments) : format(text, dn, o); r.problems.sort((a, b) => a.line - b.line); r.tables = r.ok ? tables(text, dn) : []; r.stmts = r.ok ? stmts(text, dn) : 0; r.paint = r.ok && r.out.length < 120000 ? paint(r.out, dn) : null; return r; }
  return { process, format, minify, tables, lex, mark, compare };
}
export const DIALECTS = [{ v: 'standard', t: 'Standard SQL' }, { v: 'mysql', t: 'MySQL, MariaDB' }, { v: 'postgresql', t: 'PostgreSQL' }, { v: 'sqlserver', t: 'SQL Server' }, { v: 'sqlite', t: 'SQLite' }, { v: 'oracle', t: 'Oracle' }, { v: 'bigquery', t: 'BigQuery' }, { v: 'snowflake', t: 'Snowflake' }];
