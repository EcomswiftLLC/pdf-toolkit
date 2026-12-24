// JSON <-> CSV engine. Self-contained: J is the JSON engine from json-formatter-core.js. Numbers keep their exact text.
export function csvCore(J) {
  const { dec, isC, typeOf, step } = J, Q = JSON.stringify;
  let table = null; // { cols: [name], rows: [Map-like arrays] } from the last JSON input, kept so options re-run fast

  // ---------- JSON -> rows ----------
  function read(text) {
    const r = J.parse(text, { multi: true });
    return { root: r.values.length > 1 ? { k: null, v: r.values } : r.root, lines: r.values.length > 1 ? r.values.length : 0 };
  }
  // lists that could become the rows: [{ path, count, idx }]
  function lists(root) {
    const out = [];
    (function w(node, path, idx, d) {
      if (!isC(node) || d > 5 || out.length > 40) return;
      if (!node.k) { out.push({ path, count: node.v.length, idx, obj: node.v.some(isC) }); return; }
      node.v.forEach((v, i) => w(v, path + step(dec(node.k[i])), [...idx, i], d + 1));
    })(root, '$', [], 0);
    return out;
  }
  const join = (prefix, key, style, index) => {
    if (style === 'bracket') { const k = key.replace(/[\\[\]]/g, '\\$&'); return prefix === '' ? k : `${prefix}[${k}]`; }
    const k = index ? key : key.replace(/[\\.]/g, '\\$&'); return prefix === '' ? k : `${prefix}.${k}`;
  };
  function toTable(root, o) {
    const cols = [], pos = new Map(), rows = [], note = { widened: 0 };
    const col = name => { let p = pos.get(name); if (p === undefined) { p = cols.length; pos.set(name, p); cols.push(name); } return p; };
    const sep = o.joiner == null ? '; ' : o.joiner;
    // returns a list of partial rows, each an array of [column, cell]
    function flat(node, prefix) {
      if (!isC(node)) return [[[prefix || 'value', node]]];
      if (!node.v.length) return [[[prefix || 'value', node.k ? '{}' : o.arrays === 'join' ? 'null' : '[]', true]]];
      if (!node.k) {
        const simple = node.v.every(x => !isC(x));
        if (o.arrays === 'json' || (o.arrays === 'join' && !simple)) return [[[prefix || 'value', J.stringify(node, 0), true]]];
        if (o.arrays === 'join') return [[[prefix || 'value', node.v.map(x => (x[0] === '"' ? dec(x) : x === 'null' ? '' : x)).join(sep), true]]];
        if (o.arrays === 'index') { let parts = [[]]; node.v.forEach((x, i) => { parts = merge(parts, flat(x, join(prefix, String(i), o.style, true))); }); return parts; }
        const all = []; for (const x of node.v) for (const r of flat(x, prefix)) all.push(r); return all; // expanded into rows
      }
      let rowsOut = [[]]; const many = [];
      node.v.forEach((x, i) => { const f = flat(x, join(prefix, dec(node.k[i]), o.style)); if (f.length > 1) many.push(f); else rowsOut = merge(rowsOut, f); });
      if (many.length) { const n = Math.max(...many.map(m => m.length)), base = rowsOut[0]; rowsOut = []; for (let i = 0; i < n; i++) { const r = base.slice(); for (const m of many) if (m[i]) r.push(...m[i]); rowsOut.push(r); } }
      return rowsOut;
    }
    const merge = (a, b) => (b.length === 1 && a.length === 1 ? (a[0].push(...b[0]), a) : a.flatMap(x => b.map(y => [...x, ...y])));
    // register columns in the order the first full reading shows them
    const list = isC(root) && !root.k ? root.v : [root];
    const arrays = list.length > 0 && list.every(x => isC(x) && !x.k);
    for (const item of list) {
      const parts = arrays ? [item.v.map((x, i) => [`column_${i + 1}`, isC(x) ? J.stringify(x, 0) : x, isC(x)])] : flat(item, '');
      if (parts.length > 1) note.widened += parts.length - 1;
      for (const p of parts) { const r = []; for (const [name, cell, txt] of p) r[col(name)] = txt ? { t: cell } : cell; rows.push(r); if (rows.length > 2e6) throw { json: true, msg: 'This would make more than 2,000,000 rows.', hint: 'Choose another setting for lists, or convert a smaller part.', line: 1, col: 1, pos: 0 }; }
    }
    return { cols, rows, items: list.length, arrays, extraRows: note.widened };
  }
  const cellText = (c, o) => (c === undefined ? '' : typeof c === 'object' ? (c.t === 'null' ? '' : c.t) : c === 'null' ? (o.nulls === 'null' ? 'null' : '') : c[0] === '"' ? dec(c) : c);
  const RISK = /^[\s]*[=+\-@\t\r\uff1d\uff0b\uff0d\uff20]/, NUMBER = /^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/;
  function csvText(rows, o) { // rows: string[][]
    const d = o.delim || ',', eol = o.eol === 'lf' ? '\n' : '\r\n', need = new RegExp('["\\r\\n' + (d === '\t' ? '\\t' : d === '|' ? '|' : d) + ']|^\\s|\\s$'); let guarded = 0;
    const out = rows.map(r => { let s = ''; for (let i = 0; i < r.length; i++) { let t = r[i]; if (t && RISK.test(t) && !NUMBER.test(t)) { if (o.guard) t = "'" + t; guarded++; } s += (i ? d : '') + (o.quote === 'all' || need.test(t) || (r.length === 1 && t === '') ? '"' + t.replace(/"/g, '""') + '"' : t); } return s; });
    return { text: out.join(eol) + (rows.length ? eol : ''), guarded };
  }
  // o: { rowsFrom: '$.path' | '', style, arrays, joiner, nulls, delim, quote, eol, header, guard, columns: [{name, on}] | null }
  function jsonToCsv(text, o) {
    try { if (text !== null) { table = read(text); table.lists = lists(table.root); } } catch (e) { if (!e || !e.json) throw e; table = null; return { ok: false, error: e }; }
    if (!table) return { ok: false, error: { msg: 'There is no JSON here yet.', hint: 'Paste JSON or open a file.', line: 1, col: 1 } };
    const { root } = table; let pick = table.lists.find(l => l.path === o.rowsFrom);
    if (!pick && !(isC(root) && !root.k)) pick = table.lists.filter(l => l.obj).sort((a, b) => b.count - a.count)[0];
    if (o.rowsFrom === 'whole') pick = null;
    let node = root; if (pick) for (const i of pick.idx) node = node.v[i];
    let t; try { t = toTable(node, o); } catch (e) { if (!e || !e.json) throw e; return { ok: false, error: e }; }
    const pos = new Map(t.cols.map((c, i) => [c, i]));
    const known = (o.columns || []).filter(c => pos.has(c.name)), seen = new Set(known.map(c => c.name));
    const columns = [...known.map(c => ({ name: c.name, on: c.on })), ...t.cols.filter(c => !seen.has(c)).map(name => ({ name, on: true }))];
    const use = columns.filter(c => c.on).map(c => [c.name, pos.get(c.name)]);
    const body = t.rows.map(r => use.map(([, p]) => cellText(r[p], o)));
    const head = use.map(c => c[0]), w = csvText(o.header === false ? body : [head, ...body], o);
    return { ok: true, out: use.length ? w.text : '', guarded: w.guarded, columns, head, preview: body.slice(0, 50), rows: body.length, items: t.items, extraRows: t.extraRows, lines: table.lines,
      lists: table.lists.map(l => ({ path: l.path, count: l.count })), from: pick ? pick.path : isC(root) && !root.k ? '$' : 'whole', isList: isC(root) && !root.k };
  }

  // ---------- CSV -> JSON ----------
  function guessDelim(s) {
    const counts = { ',': [], ';': [], '\t': [], '|': [] }; let q = false, cur = { ',': 0, ';': 0, '\t': 0, '|': 0 }, lines = 0, any = false;
    for (let i = 0; i < s.length && i < 200000 && lines < 20; i++) { const c = s[i]; if (c === '"') q = !q; else if (!q) { if (c === '\n') { if (any) { for (const k in cur) counts[k].push(cur[k]); lines++; } cur = { ',': 0, ';': 0, '\t': 0, '|': 0 }; any = false; } else { if (cur[c] !== undefined) cur[c]++; if (c !== '\r') any = true; } } }
    if (any) for (const k in cur) counts[k].push(cur[k]);
    let best = ',', score = 0;
    for (const k in counts) { const a = counts[k], f = a[0] || 0; if (!f) continue; const same = a.filter(x => x === f).length / a.length, sc = same * 1000 + Math.min(f, 200); if (sc > score) { score = sc; best = k; } }
    return best;
  }
  function parseCsv(text, delim) {
    let s = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text; let forced = null;
    const m = /^sep=(.)\r?\n/i.exec(s); if (m) { forced = m[1]; s = s.slice(m[0].length); }
    const d = delim && delim !== 'auto' ? delim : forced || guessDelim(s), rows = [], n = s.length; let i = 0, row = [], line = 1, stray = 0, first = 1; const at = [];
    while (i <= n) {
      let cell;
      if (s[i] === '"') {
        const open = line; let j = i + 1, out = '';
        for (;;) { const e = s.indexOf('"', j); if (e < 0) throw { json: true, msg: 'A quoted cell never ends.', hint: `Check the double quote that opens on line ${open}.`, line: open, col: 1, pos: i }; out += s.slice(j, e); if (s[e + 1] === '"') { out += '"'; j = e + 2; continue; } j = e + 1; break; }
        for (let x = out.indexOf('\n'); x >= 0; x = out.indexOf('\n', x + 1)) line++;
        let e = j; while (e < n && s[e] !== d && s[e] !== '\n' && s[e] !== '\r') e++;
        if (e > j && s.slice(j, e).trim()) { stray++; out += s.slice(j, e); }
        cell = out; i = e;
      } else { let e = i; while (e < n) { const c = s[e]; if (c === d || c === '\n' || c === '\r') break; e++; } cell = s.slice(i, e); i = e; }
      row.push(cell);
      if (i >= n) { if (row.length > 1 || row[0] !== '') { rows.push(row); at.push(first); } break; }
      if (s[i] === d) { i++; continue; }
      if (s[i] === '\r' && s[i + 1] === '\n') i++;
      i++; line++; if (row.length > 1 || row[0] !== '') { rows.push(row); at.push(first); } row = []; first = line;
      if (i >= n) break;
    }
    return { rows, at, delim: d, stray };
  }
  const JNUM = /^-?(0|[1-9]\d*)(\.\d+)?([eE][+-]?\d+)?$/;
  const parts = (name, style) => { // "a.b" or "a[b][0]" -> ["a","b"], honours \. escapes
    const out = []; let cur = '';
    if (style === 'bracket') { const m = /^((?:\\.|[^\\[\]])*)((?:\[(?:\\.|[^\\[\]])*\])*)$/.exec(name); if (!m) return [name]; const un = t => t.replace(/\\([\\[\]])/g, '$1'); out.push(un(m[1])); for (const x of m[2].matchAll(/\[((?:\\.|[^\\[\]])*)\]/g)) out.push(un(x[1])); return out; }
    for (let i = 0; i < name.length; i++) { if (name[i] === '\\' && (name[i + 1] === '.' || name[i + 1] === '\\')) { cur += name[++i]; } else if (name[i] === '.') { out.push(cur); cur = ''; } else cur += name[i]; }
    out.push(cur); return out.some(x => x === '') ? [name] : out;
  };
  // o: { delim, header: 'yes'|'no', types, empty: 'null'|'text'|'skip', nested: ''|'dot'|'bracket', format: 'array'|'lines'|'rows', indent }
  function csvToJson(text, o) {
    if (!text.trim()) return { ok: false, error: { msg: 'There is no CSV here yet.', hint: 'Paste a table or open a file.', line: 1, col: 1 } };
    let p; try { p = parseCsv(text, o.delim); } catch (e) { if (!e || !e.json) throw e; return { ok: false, error: e }; }
    const all = p.rows, width = all.reduce((m, r) => Math.max(m, r.length), 0), headed = o.header !== 'no' && o.format !== 'rows', body = headed ? all.slice(1) : all, renamed = [];
    let head = headed ? all[0].map(x => x.trim()) : []; const used = new Set();
    for (let i = 0; i < width; i++) { let nme = head[i] || `column_${i + 1}`, k = 2; const base = nme; while (used.has(nme)) nme = `${base}_${k++}`; if (headed && nme !== head[i]) renamed.push(nme); used.add(nme); head[i] = nme; }
    const uneven = body.filter(r => r.length !== (headed ? all[0].length : width)).length;
    // one type per column, so a postcode column never becomes half text and half numbers
    const kinds = head.map((_, c) => {
      if (!o.types || (o.format === 'rows' && o.header !== 'no' && false)) return 'text'; let num = true, bool = true, any = false, zero = false, huge = false;
      for (const r of body) { const v = (r[c] || '').trim(); if (v === '' || v === 'null') continue; any = true; if (num && !JNUM.test(v)) { num = false; if (/^[+-]?0\d+$/.test(v)) zero = true; } if (num && J.risky(v)) { num = false; huge = true; } if (bool && !/^(true|false)$/i.test(v)) bool = false; if (!num && !bool) break; }
      return !any ? 'empty' : num ? 'number' : bool ? 'true or false' : zero ? 'text, zeros kept' : huge ? 'text, long number' : 'text';
    });
    const cell = (v, c) => { if (v === undefined || v === '') return o.empty === 'text' ? '""' : 'null'; const k = kinds[c]; if (k[0] !== 't' || k === 'true or false') { const t = v.trim(); if (t === '' || t === 'null') return 'null'; return k === 'number' ? t : k === 'empty' ? 'null' : t.toLowerCase(); } return o.types && v === 'null' ? 'null' : Q(v); };
    const path = head.map(x => (o.nested ? parts(x, o.nested) : [x]));
    const build = r => {
      const root = { k: [], v: [], m: new Map() };
      for (let c = 0; c < head.length; c++) {
        const v = r[c]; if ((v === undefined || v === '') && (o.empty === 'skip' || path[c].slice(1).some(x => /^\d+$/.test(x)))) continue;
        let node = root; const seg = path[c];
        for (let q = 0; q < seg.length; q++) {
          const key = seg[q], lastOne = q === seg.length - 1; let at2 = node.m.get(key);
          if (lastOne) { let kk = key; if (at2 !== undefined) kk = head[c]; node.m.set(kk, node.v.length); node.k.push(Q(kk)); node.v.push(cell(v, c)); break; }
          if (at2 === undefined || !isC(node.v[at2])) { if (at2 !== undefined) { root.k.push(Q(head[c])); root.v.push(cell(v, c)); break; } at2 = node.v.length; node.m.set(key, at2); node.k.push(Q(key)); node.v.push({ k: [], v: [], m: new Map() }); }
          node = node.v[at2];
        }
      }
      return o.nested ? listify(root, true) : { k: root.k, v: root.v };
    };
    const listify = (x, top) => { if (!isC(x)) return x; const v = x.v.map(y => listify(y)); if (!top && x.k.length && x.k.every((k, i) => /^"\d+"$/.test(k) && Number(dec(k)) === i)) return { k: null, v }; return { k: x.k, v }; };
    const items = o.format === 'rows' ? body.map(r => ({ k: null, v: head.map((_, c) => cell(r[c], c)) })) : body.map(build);
    const out = o.format === 'lines' ? items.map(x => J.stringify(x, 0)).join('\n') + (items.length ? '\n' : '') : J.stringify({ k: null, v: items }, o.indent);
    return { ok: true, out, rows: body.length, head, kinds, preview: body.slice(0, 50).map(r => head.map((_, c) => r[c] ?? '')), delim: p.delim, uneven, renamed, stray: p.stray };
  }
  return { jsonToCsv, csvToJson, parseCsv, guessDelim };
}
