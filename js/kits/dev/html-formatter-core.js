// HTML, CSS and XML: tolerant tokenizers, layout that keeps the rendered page the same, minifier, checks and an XML tree.
export function markupCore() {
  const set = s => new Set(s.split(' '));
  const VOID = set('area base br col embed hr img input link meta param source track wbr');
  const BLOCK = set('html body head title meta link base style script noscript template address article aside blockquote center details dialog dd div dl dt fieldset figcaption figure footer form frameset frame h1 h2 h3 h4 h5 h6 header hgroup hr legend li main menu nav ol p pre search section summary ul table caption colgroup col thead tbody tfoot tr td th option optgroup source track param area');
  const ATOM = set('select button video audio object canvas iframe meter progress datalist marquee'); // inline boxes: what is inside never touches the text outside
  const INVIS = set('script style link meta base template source track param area title'); // never drawn, so spaces around them count like spaces in text
  const unseen = x => !!x && (x.k === 'comment' || (x.k === 'el' && INVIS.has(x.name)));
  const RAW = set('script style textarea pre title xmp iframe noembed noframes');
  const OPTEND = { li: 'li', p: 'p', dt: 'dt dd', dd: 'dt dd', tr: 'tr', td: 'td th', th: 'td th', option: 'option optgroup', optgroup: 'optgroup', thead: 'tbody tfoot', tbody: 'tbody tfoot', colgroup: '', caption: '', tfoot: '', html: '', body: '', head: 'body', rt: 'rt rp', rp: 'rt rp' };
  const PCLOSE = set('address article aside blockquote center details dialog dir div dl fieldset figcaption figure footer form h1 h2 h3 h4 h5 h6 header hgroup hr main menu nav ol p pre section table ul search');
  const SCOPE = { li: 'ul ol menu', dt: 'dl', dd: 'dl', tr: 'table', td: 'table', th: 'table', tbody: 'table', thead: 'table', tfoot: 'table', option: 'select datalist', optgroup: 'select' };
  const WS = /[ \t\n\r\f]/, WSs = /[ \t\n\r\f]+/g, trimWs = s => s.replace(/^[ \t\n\r\f]+|[ \t\n\r\f]+$/g, '');
  const liner = s => { const at = [0]; for (let k = s.indexOf('\n'); k >= 0; k = s.indexOf('\n', k + 1)) at.push(k + 1); return p => { let lo = 0, hi = at.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (at[m] <= p) lo = m; else hi = m - 1; } return lo + 1; }; };
  // template tags are kept exactly as written: Liquid, Handlebars, PHP, ERB, ASP
  function tpl(s, i) {
    if (s[i] === '<') { if (s.startsWith('<?', i) && !/^<\?xml[\s?]/i.test(s.slice(i, i + 6))) { const e = s.indexOf('?>', i); return e < 0 ? s.length : e + 2; } if (s.startsWith('<%', i)) { const e = s.indexOf('%>', i); return e < 0 ? 0 : e + 2; } return 0; }
    if (s[i] !== '{') return 0; const c = s[i + 1]; let e = -1, l = 2;
    if (c === '{') { if (s.startsWith('{{!--', i)) { e = s.indexOf('--}}', i); l = 4; } else if (s[i + 2] === '{') { e = s.indexOf('}}}', i); l = 3; } else e = s.indexOf('}}', i); } else if (c === '%') { const v = /^\{%-?\s*(raw|comment|schema|javascript|stylesheet|verbatim)\b/.exec(s.slice(i, i + 40)); if (v) { const m = new RegExp(`\\{%-?\\s*end${v[1]}\\s*-?%\\}`, 'g'); m.lastIndex = i; const x = m.exec(s); if (x) return x.index + x[0].length; } e = s.indexOf('%}', i); } else if (c === '#') e = s.indexOf('#}', i); else return 0;
    return e < 0 ? 0 : e + l;
  }
  // ---- HTML ----
  function attrs(s, i, end) { // [{ raw, name, value, p, glue }] between the tag name and >
    const out = []; while (i < end) {
      let glue = true; while (i < end && WS.test(s[i])) { i++; glue = false; } if (i >= end) break; const st = i; let e = tpl(s, i), name = null, value = null;
      if (e && e <= end) { i = e; if (i < end && !WS.test(s[i]) && s[i] !== '=') { out.push({ raw: s.slice(st, i), p: st, glue }); continue; } if (s[i] !== '=') { out.push({ raw: s.slice(st, i), p: st, glue }); continue; } } else i++;
      while (i < end && !WS.test(s[i]) && s[i] !== '=') { e = tpl(s, i); i = e && e <= end ? e : i + 1; } name = s.slice(st, i); let k = i; while (k < end && WS.test(s[k])) k++;
      if (s[k] === '=' && k < end) { const nameEnd = i; k++; while (k < end && WS.test(s[k])) k++; const q = s[k]; let v = k; if (q === '"' || q === "'") { k++; while (k < end && s[k] !== q) { e = tpl(s, k); k = e && e <= end ? e : k + 1; } k = Math.min(end, k + 1); value = s.slice(v + 1, k - 1); } else { while (k < end && !WS.test(s[k])) { e = tpl(s, k); k = e && e <= end ? e : k + 1; } value = s.slice(v, k); } i = k; out.push({ raw: s.slice(st, nameEnd) + '=' + s.slice(v, k), name, value, p: st, glue }); } else out.push({ raw: name, name, value: null, p: st, glue });
    } return out;
  }
  function tagEnd(s, i) { let q = ''; const n = s.length; while (i < n) { const c = s[i]; if (q) { if (c === q) q = ''; else { const e = tpl(s, i); if (e) { i = e; continue; } } } else if (c === '>') return i; else if ((c === '"' || c === "'") && /=[ \t\n\r\f]*$/.test(s.slice(Math.max(0, i - 40), i))) q = c; else { const e = tpl(s, i); if (e) { i = e; continue; } } i++; } return -1; }
  function parseHtml(s) {
    const problems = [], line = liner(s), rep = (p, msg, kind = 'err') => { problems.push({ line: line(p), pos: p, msg, kind }); };
    const root = { k: 'root', kids: [] }, st = [root], top = () => st[st.length - 1]; let i = 0, text = 0; const n = s.length, ids = new Map(); let templates = false, deep = false;
    const flush = e => { if (e > text) top().kids.push({ k: 'text', v: s.slice(text, e), p: text }); };
    while (i < n) {
      const t = tpl(s, i); if (t) { flush(i); templates = true; const v = s.slice(i, t); top().kids.push({ k: 'tpl', v, p: i, st: /^(\{%|<\?|<%(?!=)|\{\{[#/!]|\{\{else)/.test(v) && !/^<\?=/.test(v) }); i = text = t; continue; }
      if (s[i] !== '<') { i++; continue; }
      if (s.startsWith('<!--', i)) { flush(i); let e = s.indexOf('-->', i + 2); if (e < 0) { rep(i, 'This comment is never closed with -->.'); e = n; } else e += 3; top().kids.push({ k: 'comment', v: s.slice(i, e), p: i }); i = text = e; continue; }
      if (/^<![a-z\[]/i.test(s.slice(i, i + 3)) || /^<\?xml/i.test(s.slice(i, i + 5))) { let e = s.startsWith('<![CDATA[', i) ? s.indexOf(']]>', i) + 2 : s.indexOf('>', i); if (e < 2) e = n - 1; flush(i); top().kids.push({ k: /^<!doctype/i.test(s.slice(i, i + 9)) ? 'doctype' : 'decl', v: s.slice(i, e + 1), p: i }); i = text = e + 1; continue; }
      const m = /^<(\/?)([A-Za-z][^\s/>\u0000]*)/.exec(s.slice(i, i + 130)); if (!m) { i++; continue; }
      const nm = m[2].split(/\{[{%]|<[?%]/)[0] || m[2], e = tagEnd(s, i + 1 + m[1].length + nm.length); if (e < 0) { rep(i, `The tag <${m[1]}${nm} is never closed with >.`); flush(i); top().kids.push({ k: 'raw', v: s.slice(i), p: i }); i = text = n; break; }
      flush(i); const name = nm.toLowerCase(), p = i, raw = s.slice(i, e + 1); i = text = e + 1;
      if (m[1]) {
        if (name === 'br' || name === 'p') { let at = st.length - 1; while (at > 0 && st[at].name !== name) at--; if (at === 0) { rep(p, name === 'br' ? '</br> is not a tag. Browsers read it as <br>.' : 'This </p> closes nothing. Browsers add an empty paragraph here.'); top().kids.push({ k: 'stray', name, v: raw, p }); continue; } }
        let at = st.length - 1; while (at > 0 && st[at].name !== name) at--;
        if (at <= 0) { rep(p, VOID.has(name) ? `</${nm}> is not needed. <${nm}> never has a closing tag.` : `</${nm}> closes nothing. There is no open <${nm}> here.`); top().kids.push({ k: 'stray', name, v: raw, p }); continue; }
        for (let j = st.length - 1; j > at; j--) { const o = st[j]; if (!(o.name in OPTEND)) { o.bad = true; rep(p, `</${nm}> closes here while <${o.tag}> from line ${line(o.p)} is still open.`); } }
        st[at].close = raw; st[at].closeP = p; st.length = at; continue;
      }
      // tags that end when the next one starts
      if (PCLOSE.has(name)) { let at = st.length - 1; while (at > 0 && st[at].name !== 'p' && !BLOCK.has(st[at].name) && st[at].name !== 'button') at--; if (at > 0 && st[at].name === 'p') { if (name !== 'p') { const near = s.slice(p, p + 20000).toLowerCase(), later = near.indexOf('</p'); if (later > 0 && !/<p[\s>]/.test(near.slice(0, later))) { rep(p, `<${nm}> cannot be inside <p>. The browser ends the paragraph from line ${line(st[at].p)} just before it.`); } } st.length = at; } }
      for (let j = st.length - 1; j > 0; j--) { const o = st[j].name; if ((OPTEND[o] || '').split(' ').includes(name)) { st.length = j; break; } if ((SCOPE[name] || '').split(' ').includes(o) || !(o in OPTEND)) break; }
      if (name === 'a' && st.some(x => x.name === 'a')) rep(p, `A link cannot be inside another link. The outer <a> is on line ${line(st.find(x => x.name === 'a').p)}.`); if (name === 'form' && st.some(x => x.name === 'form')) rep(p, 'A form cannot be inside another form. Browsers ignore this one.'); if (name === 'button' && st.some(x => x.name === 'button')) rep(p, 'A button cannot be inside another button.');
      const self = /\/$/.test(raw.slice(0, -1)), A = attrs(s, p + 1 + nm.length, self && !/=[^\s"']*\/>$/.test(raw) ? e - 1 : e), el = { k: 'el', name, tag: nm, a: A, p, self: self && !/=[^\s"']*\/>$/.test(raw), kids: [], raw };
      if ((name === 'html' || name === 'body' || name === 'head') && st.some(x => x.name === name)) { rep(p, `A page has only one <${nm}>. Browsers merge this one into the first.`); top().kids.push({ k: 'stray', name, v: raw, p }); continue; }
      const seen = new Set(); for (const x of A) { if (!x.name || /[{<]/.test(x.name)) continue; const q = x.name.toLowerCase(); if (seen.has(q)) rep(x.p, `${x.name} is written twice on this <${nm}>. Browsers use only the first one.`); seen.add(q); if (q === 'id' && x.value && !/\{[{%]|<[?%]/.test(x.value)) { if (ids.has(x.value) && !st.some(y => y.name === 'template')) rep(x.p, `The id \u201c${x.value}\u201d is already used on line ${ids.get(x.value)}. Each id can be used once per page.`); else ids.set(x.value, line(x.p)); } }
      top().kids.push(el); const svg = name === 'svg' || name === 'math' || st.some(x => x.name === 'svg' || x.name === 'math'); el.svg = svg;
      if (VOID.has(name) || (el.self && svg)) { el.void = true; continue; }
      if (RAW.has(name) && !(svg && name !== 'script' && name !== 'style')) {
        let q = i, depth = 1, c0 = -1, c1 = -1; const re = new RegExp(name === 'pre' ? '<(\\/?)pre(?=[\\s/>])' : `<(\\/)${name}(?=[\\s/>])`, 'gi'); re.lastIndex = q; let x; while ((x = re.exec(s))) { depth += x[1] ? -1 : 1; if (!depth) { c0 = x.index; c1 = s.indexOf('>', c0) + 1 || n; break; } } if (c0 < 0) { rep(p, `<${nm}> is never closed.`); el.bad = true; c0 = n; c1 = n; }
        el.rawText = s.slice(i, c0); el.close = s.slice(c0, c1) || null; if (name === 'pre') { const inner = parseHtml(el.rawText); inner.problems.forEach(y => problems.push({ ...y, line: y.line + line(el.p) - 1 + (raw.match(/\n/g) || []).length, pos: y.pos + i })); } i = text = c1; continue;
      }
      if (el.self && !svg) rep(p, `<${nm}/> does not close itself in HTML. It stays open until </${nm}>.`, 'warn'); if (st.length < 400) st.push(el); else { el.void = true; if (!deep) rep(p, 'Tags are nested more than 400 deep from here, so indentation stops.', 'warn'); deep = true; }
    }
    flush(n); for (let j = st.length - 1; j > 0; j--) if (!(st[j].name in OPTEND)) { st[j].bad = true; rep(st[j].p, `<${st[j].tag}> is never closed.`); }
    problems.sort((a, b) => a.pos - b.pos); return { root, problems, templates };
  }
  const isBlock = x => x.k === 'el' && !x.svg && BLOCK.has(x.name);
  function edge(x, side) { if (!x) return false; if (x.k === 'doctype') return true; if (x.k !== 'el' || x.svg || INVIS.has(x.name) || x.name === 'noscript') return false; if (isBlock(x)) return true; if (x.name === 'br') return true; if (x.void || x.rawText != null || ATOM.has(x.name)) return false; const l = side ? x.kids : [...x.kids].reverse(); for (const c of l) { if (unseen(c) || (c.k === 'text' && !trimWs(c.v))) continue; return edge(c, side); } return false; }
  const hasBlock = x => x.kids && x.kids.some(c => isBlock(c) || hasBlock(c));

  function formatHtml(s, o) {
    const P = parseHtml(s), W = o.width || 0, wide = W || 1e9, TAB = o.indent === 'tab' ? '\t' : ' '.repeat(Number(o.indent) || 2), TW = o.indent === 'tab' ? 4 : TAB.length, strict = o.space === 'strict'; const out = []; let cur = '', open = false;
    const free = a => !strict && a; const nl = () => { if (open) out.push(cur); cur = ''; open = false; }; const put = (t, ind) => { if (!open) { cur = TAB.repeat(ind); open = true; } cur += t; }; const len = ind => (open ? cur.length - cur.lastIndexOf('\n') - 1 : ind * TW);
    const attrText = x => x.a.map(a => (a.glue ? '' : ' ') + a.raw).join('');
    function openTag(x, ind) {
      const end = x.self ? (x.a.length && !/["']$/.test(x.a[x.a.length - 1].raw) ? ' />' : ' />') : '>', one = '<' + x.tag + attrText(x) + end; if (!x.a.length || o.wrap === 'never' || (one.includes('\n') && x.a.length < 2)) return one;
      if (o.wrap === 'force' ? x.a.filter(a => !a.glue).length > 1 : len(ind) + one.length > wide && x.a.length > 1) { const pad = '\n' + TAB.repeat(ind + 1); return '<' + x.tag + x.a.map(a => (a.glue ? '' : pad) + a.raw).join('') + '\n' + TAB.repeat(ind) + (x.self ? '/>' : '>'); } return one;
    }
    const closeTag = x => (x.close != null ? x.close.replace(/[ \t\n\r\f]+>$/, '>') : '');
    function rawEl(x, ind) { let body = x.rawText; if (x.name === 'style' && o.css !== false && !/\{[{%]|<[?%]/.test(body)) { const c = formatCss(body, { ...o, sort: false }); if (c.ok) body = trimWs(c.out) && '\n' + indentCss(c.out, TAB.repeat(ind + 1)) + '\n' + TAB.repeat(ind); } return openTag(x, ind) + body + closeTag(x); }
    // splits children into pieces: { s | x, ws: space before, nl: line break before, blank }
    function pieces(kids) {
      const r = []; let ws = false, brk = 0; const push = q => { r.push({ ...q, ws, brk }); ws = false; brk = 0; };
      for (const x of kids) { if (x.k === 'text') { for (const m of x.v.matchAll(/[ \t\n\r\f]+|[^ \t\n\r\f]+/g)) { if (WS.test(m[0][0])) { ws = true; brk += (m[0].match(/\n/g) || []).length; } else push({ s: m[0] }); } } else if (x.k === 'el') push({ x }); else push({ s: x.v, x: x.k === 'tpl' || x.k === 'raw' ? null : x, st: x.st || x.k === 'comment' || x.k === 'decl' || x.k === 'doctype', raw: true }); }
      r.endWs = ws; r.endBrk = brk; return r;
    }
    function kids(list, ind, parentBlock, box) { // returns whether the text ended with a place where a line may break
      const p = pieces(list); let prev = null;
      p.forEach((q, k) => {
        const first1 = !prev, L = lookL(p, k, box), R = lookR(p, k, box), may = q.ws || free(L || R || (first1 && parentBlock)), blocky = (q.x && (isBlock(q.x) || hasBlock(q.x))) || (prev && prev.x && (isBlock(prev.x) || hasBlock(prev.x))) || first1 && parentBlock === 2;
        const own = may && (blocky || (prev && prev.x && prev.x.name === 'br') || ((q.st || (prev && prev.st)) && q.brk > 0) || (q.x && q.x.rawText != null && q.x.name === 'textarea' && q.brk > 0));
        if (own) { nl(); if (q.brk > 1 && !first1 && o.blank !== false && out.length && out[out.length - 1] !== '') out.push(''); }
        if (!open) q.ws = false;
        if (q.x && q.x.k === 'el') { if (q.ws && !own) { const f = measure(q.x); if (len(ind) + 1 + f > wide) nl(); else put(' ', ind); } else if (may && !own && open && len(ind) + measure(q.x) > wide && free(L || R)) nl(); elem(q.x, ind); }
        else { if (q.ws && !own) { const glued = nextGlue(p, k); if (len(ind) + 1 + q.s.length + glued > wide) nl(); else put(' ', ind); } put(q.s, ind); }
        prev = q;
      });
      return { end: p.endWs || (!p.length && list.length > 0), lastEdge: lookL(p, p.length, false) };
    }
    const lookL = (p, k, box) => { let j = k - 1; while (j >= 0 && unseen(p[j].x)) j--; return j < 0 ? !!box : edge(p[j].x, false); }, lookR = (p, k, box) => { let j = k; while (j < p.length && unseen(p[j].x)) j++; return j >= p.length ? !!box : edge(p[j].x, true); };
    const nextGlue = (p, k) => { let l = 0; for (let j = k + 1; j < p.length && !p[j].ws; j++) { if (p[j].x && p[j].x.k === 'el') { l += p[j].x.tag.length + 2 + (p[j].x.void ? 0 : 1); break; } l += (p[j].s || '').length; } return Math.min(l, 40); };
    const measure = x => { if (x.rawText != null || x.void) return Math.min(200, x.a.reduce((a, b) => a + b.raw.length + 1, x.tag.length + (x.self ? 4 : 2))); const w = pieces(x.kids)[0]; return x.a.reduce((a, b) => a + b.raw.length + 1, x.tag.length + 2) + (w && !w.ws ? (w.s || '<aa>').length : 0); };
    function oneLine(x) { // whole element as one line of text when it has only text and simple inline parts
      if (x.k !== 'el') return x.v.includes('\n') ? null : x.v; if (x.rawText != null) { const r = o.wrap === 'force' && x.a.length > 1 ? '\n' : '<' + x.tag + attrText(x) + '>' + x.rawText + closeTag(x); return r.includes('\n') || x.name === 'style' && trimWs(x.rawText) ? null : r; }
      if (o.wrap === 'force' && x.a.filter(a => !a.glue).length > 1) return null; let t = '<' + x.tag + attrText(x) + (x.self ? ' />' : '>'); if (x.void) return t.includes('\n') ? null : t; let prevB = isBlock(x) ? 1 : 0, prevS = false; const p = pieces(x.kids);
      for (const q of p) { if (q.x && (isBlock(q.x) || hasBlock(q.x) || (q.x.name === 'br' && p.length > 1 && isBlock(x) && x.name !== 'td')) || ((q.st || prevS) && q.brk && (isBlock(x) || q !== p[0]))) return null; prevS = q.st; const u = q.x && q.x.k === 'el' ? oneLine(q.x) : q.s; if (u === null || u.includes('\n')) return null; t += (q.ws && !(prevB && !strict) ? ' ' : '') + u; prevB = 0; if (t.length > 2000) return null; } if (p.endWs && (p.length ? !(isBlock(x) && !strict) : !isBlock(x) || strict)) t += ' '; t += closeTag(x); return t.includes('\n') ? null : t;
    }
    function elem(x, ind) {
      if (x.rawText != null) { put(rawEl(x, ind), ind); return; } if (x.void) { put(openTag(x, ind), ind); return; }
      const one = x.name === 'html' || x.name === 'body' || x.name === 'head' ? null : oneLine(x); if (one !== null && len(ind) + one.length <= wide) { put(one, ind); return; }
      const block = isBlock(x), inner = x.name === 'html' && !x.kids.some(c => c.k === 'text' && trimWs(c.v)) ? ind : ind + 1, start = pieces(x.kids)[0]; put(openTag(x, ind), ind); if (!start) { const ws = x.kids.length > 0; if (ws && (strict || !block)) put(' ', ind); put(closeTag(x), ind); return; }
      const canS = start.ws || free(block || lookR(pieces(x.kids), 0, false)), blockIn = block || hasBlock(x); let r;
      if (blockIn) { if (canS) nl(); r = kids(x.kids, inner, canS ? 1 : 0, block); const canE = r.end || free(block || r.lastEdge); if (canE && (x.close != null || block)) nl(); }
      else { if (start.ws) { x.kids[0] = { ...x.kids[0] }; } r = inlineKids(x, ind); }
      if (x.close != null) put(closeTag(x), ind);
    }
    function inlineKids(x, ind) { const p = pieces(x.kids); if (p[0].ws) { if (len(ind) + 1 + (p[0].s || '').length > wide) nl(); else { put(' ', ind); } } const r = kids(stripLead(x.kids), ind, 0, false); if (r.end) put(' ', ind); return r; }
    const stripLead = l => { const k = [...l]; while (k.length && k[0].k === 'text') { const v = k[0].v.replace(/^[ \t\n\r\f]+/, ''); if (v) { k[0] = { ...k[0], v }; break; } k.shift(); } return k; };
    kids(P.root.kids, 0, 2, true); nl();
    return { ok: true, out: out.map(l => (/^[ \t]+$/.test(l) ? '' : l)).join('\n').replace(/^\n+|\n+$/g, ''), problems: P.problems, templates: P.templates };
  }
  function indentCss(css, pad) { // comments and strings that span lines keep their own lines
    const L = cssLex(css); let r = pad; for (const t of L) r += t.t === 'ws' ? t.v.replace(/\n(?!\n)/g, '\n' + pad) : t.v; return r;
  }
  function minifyHtml(s, o) {
    const P = parseHtml(s), strict = o.space === 'strict'; let out = '';
    const keepC = v => !o.dropComments || /^<!--(\[if|!|<!\[endif|\s*\/?ko\b)/i.test(v) || /<!\[endif\]-->$/i.test(v);
    const tag = x => '<' + x.tag + x.a.map(a => (a.glue ? '' : ' ') + a.raw).join('') + (x.self ? (x.a.length && !/["']$/.test(x.a[x.a.length - 1].raw) ? ' />' : '/>') : '>');
    function kids(list, block) {
      const l = list.filter(x => x.k !== 'comment' || keepC(x.v)); let ws = false, L = !!block; const rightOf = j => { while (j < l.length && (unseen(l[j]) || (l[j].k === 'text' && !trimWs(l[j].v)))) j++; return j >= l.length ? !!block : l[j].k === 'text' ? false : edge(l[j], true); };
      const space = R => { if (ws && (strict || !(L || R))) out += ' '; ws = false; };
      l.forEach((x, j) => { if (x.k === 'text') { const parts = x.v.split(WSs); parts.forEach((w, k) => { if (k) ws = true; if (w) { space(false); out += w; L = false; } }); return; } space(rightOf(j)); if (x.k === 'el') el(x); else out += x.v; if (!unseen(x)) L = edge(x, false); });
      if (ws && (strict || !(block || L))) out += ' ';
    }
    function el(x) { out += tag(x); if (x.rawText != null) { let b = x.rawText; if (x.name === 'style' && !/\{[{%]|<[?%]/.test(b)) { const c = minifyCss(b, o); if (c.ok) b = c.out; } out += b; } else if (!x.void) kids(x.kids, isBlock(x)); if (x.close != null) out += x.close.replace(/[ \t\n\r\f]+>$/, '>'); }
    kids(P.root.kids, true); return { ok: true, out, problems: P.problems, templates: P.templates };
  }

  // ---- CSS ----
  function cssLex(s) { // t: ws com str url tpl p({ } ; : , ( ) [ ]) x
    const out = []; let i = 0; const n = s.length, add = (t, e, x) => { out.push({ t, v: s.slice(i, e), p: i, ...x }); i = e; };
    while (i < n) {
      const c = s[i]; if (/[ \t\n\r\f\ufeff]/.test(c)) { let e = i + 1; while (e < n && /[ \t\n\r\f]/.test(s[e])) e++; add('ws', e); continue; }
      const t = (c === '{' && /[{%#]/.test(s[i + 1] || '')) || c === '<' ? tpl(s, i) : 0; if (t) { add('tpl', t); continue; }
      if (c === '/' && s[i + 1] === '*') { const e = s.indexOf('*/', i + 2); add('com', e < 0 ? n : e + 2, { open: e < 0 }); continue; }
      if (c === '"' || c === "'") { let e = i + 1, ok = false; while (e < n) { if (s[e] === '\\') { e += s[e + 1] === '\r' && s[e + 2] === '\n' ? 3 : 2; continue; } if (s[e] === c) { e++; ok = true; break; } if (s[e] === '\n') break; e++; } add('str', Math.min(e, n), { open: !ok }); continue; }
      if (/^url\(/i.test(s.slice(i, i + 4)) && !/[\w-]/.test(s[i - 1] || ' ')) { let k = i + 4; while (/[ \t\n\r\f]/.test(s[k] || '')) k++; if (s[k] !== '"' && s[k] !== "'") { let e = k; while (e < n && s[e] !== ')') { const y = tpl(s, e); e = y || (s[e] === '\\' ? e + 2 : e + 1); } add('url', Math.min(n, e + 1), { open: e >= n }); continue; } }
      if ('{};:,()[]'.includes(c)) { add(c, i + 1); continue; }
      let e = i; while (e < n && !/[ \t\n\r\f"'{};:,()[\]]/.test(s[e]) && !(s[e] === '/' && s[e + 1] === '*') && !(e > i && s[e] === '<' && tpl(s, e))) { if (s[e] === '\\') e += 2; else e++; if (/^url$/i.test(s.slice(e - 3, e)) && s[e] === '(' && !/[\w-]/.test(s[e - 4] || ' ')) { e = e - 3 > i ? e - 3 : e; break; } } add('x', Math.min(n, Math.max(e, i + 1)));
    } return out;
  }
  function parseCss(s) {
    const T = cssLex(s), line = liner(s), problems = [], rep = (p, msg, kind = 'err', fatal) => problems.push({ line: line(p), pos: p, msg, kind, fatal }); const root = { k: 'root', kids: [] }, st = [root]; let buf = [], nb = 0;
    for (const t of T) { if (t.open) rep(t.p, t.t === 'com' ? 'This comment is never closed with */.' : t.t === 'url' ? 'This url( is never closed.' : 'This text is not closed before the line ends.', 'err', t.t !== 'str'); }
    const top = () => st[st.length - 1], real = b => b.some(t => t.t !== 'ws' && t.t !== 'com'); let depth = 0;
    const decl = semi => { // comments before the declaration stand alone
      while (buf.length && (buf[0].t === 'ws' || buf[0].t === 'com')) { const t = buf.shift(); if (t.t === 'com') { top().kids.push({ k: 'com', v: t.v, nb, same: !nb && top().kids.length > 0 }); nb = 0; } else nb += (t.v.match(/\n/g) || []).length; }
      const tail = []; while (buf.length && buf[buf.length - 1].t === 'ws') buf.pop(); if (!buf.length) { if (semi) top().extra = true; return; }
      const f = buf.findIndex(t => t.t === ':'), at = buf[0].v[0] === '@', isT = buf.every(t => t.t === 'tpl' || t.t === 'ws'); if (!at && !isT && (f < 1 || st.length === 1)) rep(buf[0].p, st.length === 1 ? `\u201c${short(buf)}\u201d is outside any { } block, so browsers skip it.` : `\u201c${short(buf)}\u201d has no colon, so browsers skip it.`);
      top().kids.push({ k: at ? 'at' : f > 0 && !isT ? 'decl' : 'odd', t: buf, f, semi, nb, p: buf[0].p }); nb = 0; buf = []; void tail;
    };
    const short = b => { const v = b.map(t => t.v).join('').replace(/\s+/g, ' '); return v.length > 40 ? v.slice(0, 40) + '\u2026' : v; };
    for (const t of T) {
      if (t.t === '(' || t.t === '[') { depth++; buf.push(t); continue; } if (t.t === ')' || t.t === ']') { depth = Math.max(0, depth - 1); buf.push(t); continue; }
      const custom = buf.find(x => x.t !== 'ws' && x.t !== 'com'), isCustom = custom && custom.v.startsWith('--') && buf.some(x => x.t === ':');
      if (isCustom && (t.t === '{' || (t.t === '}' && top().cust))) { top().cust = (top().cust || 0) + (t.t === '{' ? 1 : -1); buf.push(t); continue; } if (isCustom && top().cust) { buf.push(t); continue; }
      if (depth && t.t === ';' ) { buf.push(t); continue; }
      if (t.t === '{') { if (depth) { rep(t.p, 'A ( before this { is not closed.'); depth = 0; } while (buf.length && (buf[0].t === 'ws' || buf[0].t === 'com')) { const c = buf.shift(); if (c.t === 'com') { top().kids.push({ k: 'com', v: c.v, nb, same: !nb && top().kids.length > 0 }); nb = 0; } else nb += (c.v.match(/\n/g) || []).length; } while (buf.length && buf[buf.length - 1].t === 'ws') buf.pop(); const r = { k: 'rule', t: buf, kids: [], p: buf.length ? buf[0].p : t.p, nb, braceP: t.p }; nb = 0; if (!buf.length) rep(t.p, 'This { has no selector before it.'); buf = []; top().kids.push(r); st.push(r); continue; }
      if (t.t === '}') { if (depth) { rep(t.p, 'A ( before this } is not closed.'); depth = 0; } if (real(buf)) decl(false); else { decl(false); } if (st.length > 1) { top().closed = true; top().endNb = nb; st.pop(); nb = 0; } else { rep(t.p, 'This } closes nothing.', 'err', true); } continue; }
      if (t.t === ';') { decl(true); continue; } buf.push(t);
    }
    if (depth && buf.length) rep(buf[0].p, 'A ( in this part is never closed.', 'err', true); decl(false); while (st.length > 1) { const r = st.pop(); rep(r.braceP, `The block \u201c${short(r.t) || '{'}\u201d is never closed with }.`, 'err', true); }
    for (const r of [root]) (function dup(b) { const seen = new Map(); for (const x of b.kids) { if (x.k === 'rule') { dup(x); continue; } if (x.k !== 'decl') continue; const key = x.t.map(t => t.v).join('').replace(/\s+/g, ' '); if (seen.has(key)) rep(x.p, `\u201c${short(x.t)}\u201d is in this block twice.`, 'warn'); seen.set(key, 1); } })(r);
    problems.sort((a, b) => a.pos - b.pos); return { root, problems };
  }
  const squash = (T, com = true) => { let r = ''; for (const t of T) { if (t.t === 'com' && !com) { if (!/[ \t\n]$/.test(r)) r += ' '; continue; } r += t.t === 'ws' ? (/ $/.test(r) ? '' : ' ') : t.v; } return r.trim(); };
  function declParts(x) { const prop = squash(x.t.slice(0, x.f)), rest = x.t.slice(x.f + 1); return { prop, val: prop.startsWith('--') ? rest.map(t => t.v).join('').replace(/^[ \t\n\r\f]+|[ \t\n\r\f]+$/g, '') : squash(rest) }; }
  const isAt = (x, re) => x.t[0] && re.test(x.t[0].v);
  const ROOTS = { 'line-height': 'font', top: 'inset', right: 'inset', bottom: 'inset', left: 'inset', 'row-gap': 'gap', 'column-gap': 'gap', 'grid-gap': 'gap', 'grid-row-gap': 'gap', 'grid-column-gap': 'gap', align: 'place', justify: 'place', width: 'size', height: 'size', min: 'size', max: 'size', block: 'size', inline: 'size', column: 'columns', word: 'overflow', white: 'text', x: 'x' };
  const rootOf = p => { const q = p.toLowerCase().replace(/^-(webkit|moz|ms|o)-/, ''); if (q.startsWith('--')) return q; return ROOTS[q] || ROOTS[q.split('-')[0]] || q.split('-')[0]; };
  function sortDecls(kids) { // only runs of plain declarations; related properties keep their order because the last one wins
    const out = []; let run = []; const flush = () => { if (run.length > 1 && !run.some(x => /^(all)$/i.test(declParts(x).prop) || x.t.some(t => t.t === 'tpl'))) { const g = new Map(); run.forEach(x => { const r = rootOf(declParts(x).prop); if (!g.has(r)) g.set(r, []); g.get(r).push(x); }); run = [...g.entries()].sort((a, b) => (a[0].startsWith('--') === b[0].startsWith('--') ? (a[0] < b[0] ? -1 : 1) : a[0].startsWith('--') ? -1 : 1)).flatMap(e => e[1]); } out.push(...run); run = []; };
    for (const x of kids) { if (x.k === 'decl') run.push(x); else { flush(); out.push(x); } } flush(); return out;
  }
  function selText(T) { // one selector per line
    const parts = [[]]; let d = 0; for (const t of T) { if (t.t === '(' || t.t === '[') d++; if (t.t === ')' || t.t === ']') d--; if (t.t === ',' && !d) parts.push([]); else parts[parts.length - 1].push(!d && t.t === 'x' && /[>+~]/.test(t.v) && !/[\\%]/.test(t.v) ? { t: 'x', v: t.v.replace(/[>+~]/g, ' $& ') } : t); } return parts.map(p => (p.some(t => t.t === 'str' || t.t === 'tpl' || t.t === 'com') ? squash(p) : squash(p).replace(/ {2,}/g, ' ')));
  }
  const atText = x => { const v = squash(x.t); return /^@(media|container)\b/i.test(v) && !/["'{]|\/\*/.test(v) ? v.replace(/\(\s*([a-z-]+)\s*:\s*/gi, '($1: ').replace(/\s+\)/g, ')') : v; };
  function formatCss(s, o) {
    const P = parseCss(s); if (P.problems.some(p => p.fatal)) return { ok: false, out: '', problems: P.problems }; const TAB = o.indent === 'tab' ? '\t' : ' '.repeat(Number(o.indent) || 2), out = [];
    (function walk(b, ind) {
      const pad = TAB.repeat(ind); let prev = null; const kids = o.sort ? sortDecls(b.kids) : b.kids;
      for (const x of kids) {
        if (x.k === 'com') { if (x.same && prev && prev.k !== 'rule' && !out[out.length - 1].endsWith('{')) { out[out.length - 1] += ' ' + x.v; continue; } if (prev && (prev.k === 'rule' || x.nb > 1)) out.push(''); out.push(pad + x.v); prev = x; continue; }
        if (x.k === 'rule') { if (prev && (prev.k !== 'com' || x.nb > 1)) out.push(''); const at = isAt(x, /^@/), sel = at ? [atText(x)] : selText(x.t); const head = sel.map((q, k) => pad + q + (k < sel.length - 1 ? ',' : '')).join('\n'); if (!x.kids.length) out.push(head + (head.trim() ? ' {}' : '{}')); else { out.push(head + (head.trim() ? ' {' : '{')); walk(x, ind + 1); out.push(pad + '}'); } prev = x; continue; }
        if (prev && (prev.k === 'rule' || (x.nb > 1 && prev.k !== 'com' && !o.sort) || (x.nb > 1 && prev.k === 'com'))) out.push(''); let v; if (x.k === 'decl') { const d = declParts(x); v = d.prop + ':' + (d.val ? ' ' + d.val : ' '); } else v = squash(x.t); out.push(pad + v + (x.k === 'odd' && x.t.every(t => t.t === 'tpl' || t.t === 'ws') && !x.semi ? '' : ';')); prev = x;
      }
    })(P.root, 0); return { ok: true, out: out.join('\n'), problems: P.problems };
  }
  function minifyCss(s, o = {}) {
    const P = parseCss(s); if (P.problems.some(p => p.fatal)) return { ok: false, out: '', problems: P.problems }; void o; let out = '';
    const val = T => { let r = '', d = 0; const l = T.filter(t => t.t !== 'com' || /^\/\*(!|\*\/$)/.test(t.v)); l.forEach((t, k) => { if (t.t === '(') d++; if (t.t === ')') d--; if (t.t === 'ws') { const a = l[k - 1], b = l[k + 1]; if (!a || !b || a.t === ',' || b.t === ',' || a.t === '(' || b.t === ')' || / $/.test(r) || (b.t === 'x' && b.v[0] === '!')) return; r += ' '; } else r += t.v; }); return r.trim(); };
    const stripT = T => { const r = []; T.forEach((t, k) => { if (t.t === 'com' && !/^\/\*!/.test(t.v)) { const a = r[r.length - 1], b = T[k + 1]; if (a && a.t !== 'ws' && b && b.t !== 'ws') r.push({ t: 'com', v: '/**/' }); return; } r.push(t); }); return r; };
    const sel = T => { let r = ''; const l = T.filter(t => t.t !== 'com'); l.forEach((t, k) => { if (t.t === 'ws') { const a = l[k - 1], b = l[k + 1]; if (!a || !b || a.t === ',' || b.t === ',' || /^[>~]$/.test(a.v) || /^[>~]$/.test(b.v) || (a.v === '+' || b.v === '+') && l.every(q => q.t !== '(') || / $/.test(r)) return; r += ' '; } else r += t.v; }); return r.trim(); };
    (function walk(b) {
      const l = b.kids.filter(x => x.k !== 'com' || /^\/\*!/.test(x.v)); l.forEach((x, k) => {
        if (x.k === 'com') { out += x.v; return; } if (x.k === 'rule') { const at = isAt(x, /^@/); out += (at ? squash(stripT(x.t)) : sel(x.t)) + '{'; walk(x); out += '}'; return; }
        if (x.k === 'decl') { const d = declParts(x); out += d.prop + ':' + (d.prop.startsWith('--') ? d.val || ' ' : val(stripT(x.t.slice(x.f + 1)))); } else out += squash(stripT(x.t)); if (k < l.length - 1 || (b.k === 'root' && x.k === 'at') || x.k === 'odd') if (!(x.k === 'odd' && !x.semi)) out += ';'; else out += ' ';
      });
    })(P.root); return { ok: true, out, problems: P.problems };
  }

  // ---- XML ----
  const NAME = /^[:A-Z_a-z\u00c0-\u02ff\u0370-\u1fff\u200c\u200d\u2070-\u218f\u2c00-\udfff\uf900-\ufffd][-.:\w\u00b7\u00c0-\u02ff\u0300-\u1fff\u200c\u200d\u2070-\u218f\u2c00-\udfff\uf900-\ufffd]*/;
  function parseXml(s) {
    const line = liner(s), problems = [], n = s.length; let i = s.charCodeAt(0) === 0xfeff ? 1 : 0, stop = false, dtd = false; const col = p => p - s.lastIndexOf('\n', p - 1), rep = (p, msg) => { problems.push({ line: line(p), col: col(p), pos: p, msg, kind: 'err' }); }; const root = { k: 'root', kids: [], ns: { xml: 1, xmlns: 1 } }, st = [root], top = () => st[st.length - 1];
    const ents = (v, p) => { for (const m of v.matchAll(/&([^;\s&<]*;?)/g)) { const e = m[1]; if (!e.endsWith(';')) rep(p + m.index, 'A bare & is not allowed. Write &amp; instead.'); else if (/^#/.test(e)) { const c = /^#x[0-9a-f]+;$/i.test(e) ? parseInt(e.slice(2), 16) : /^#\d+;$/.test(e) ? parseInt(e.slice(1), 10) : -1; if (!(c === 9 || c === 10 || c === 13 || (c >= 32 && c <= 0xd7ff) || (c >= 0xe000 && c <= 0xfffd) || (c >= 0x10000 && c <= 0x10ffff))) rep(p + m.index, `&${e} is not a character that XML allows.`); } else if (!/^(amp|lt|gt|quot|apos);$/.test(e) && !dtd) rep(p + m.index, `&${e} is not defined. XML knows only &amp; &lt; &gt; &quot; and &apos;.`); } const bad = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/.exec(v); if (bad) rep(p + bad.index, 'There is a control character here that XML does not allow.'); };
    const start = i;
    while (i < n && problems.length < 50 && !stop) {
      if (s[i] !== '<') { let e = s.indexOf('<', i); if (e < 0) e = n; const v = s.slice(i, e); if (st.length === 1) { const k = v.search(/[^ \t\r\n]/); if (k >= 0) { rep(i + k, root.kids.some(x => x.k === 'el') ? 'There is text after the last closing tag.' : 'There is text before the first tag.'); } } else { ents(v, i); const c = v.indexOf(']]>'); if (c >= 0) rep(i + c, ']]> is not allowed in text. Write ]]&gt; instead.'); top().kids.push({ k: 'text', v, p: i }); } i = e; continue; }
      if (s.startsWith('<!--', i)) { const e = s.indexOf('-->', i + 4); if (e < 0) { rep(i, 'This comment is never closed with -->.'); break; } const v = s.slice(i, e + 3); if (/--/.test(v.slice(4, -3)) || v.slice(4, -3).endsWith('-')) rep(i, 'A comment cannot contain -- inside.'); top().kids.push({ k: 'comment', v, p: i }); i = e + 3; continue; }
      if (s.startsWith('<![CDATA[', i)) { const e = s.indexOf(']]>', i); if (e < 0) { rep(i, 'This CDATA section is never closed with ]]>.'); break; } if (st.length === 1) rep(i, 'CDATA is only allowed inside an element.'); top().kids.push({ k: 'cdata', v: s.slice(i, e + 3), p: i }); i = e + 3; continue; }
      if (s.startsWith('<?', i)) { const e = s.indexOf('?>', i); if (e < 0) { rep(i, 'This instruction is never closed with ?>.'); break; } const v = s.slice(i, e + 2); if (/^<\?xml[\s?]/i.test(v)) { if (i !== start) rep(i, 'The <?xml ... ?> line must be the very first thing in the file, with no space or line before it.'); else if (!/^<\?xml\s+version\s*=\s*(["'])1\.\d+\1(\s+encoding\s*=\s*(["'])[A-Za-z][\w.-]*\3)?(\s+standalone\s*=\s*(["'])(yes|no)\5)?\s*\?>$/.test(v)) rep(i, 'The <?xml ... ?> line should look like <?xml version="1.0" encoding="UTF-8"?>.'); } top().kids.push({ k: 'pi', v, p: i }); i = e + 2; continue; }
      if (/^<!DOCTYPE/.test(s.slice(i, i + 9))) { let k = i, d = 0, q = ''; for (; k < n; k++) { const c = s[k]; if (q) { if (c === q) q = ''; } else if (c === '"' || c === "'") q = c; else if (c === '[') d++; else if (c === ']') d--; else if (c === '>' && !d) break; } if (k >= n) { rep(i, 'This DOCTYPE is never closed.'); break; } if (st.length > 1 || root.kids.some(x => x.k === 'el')) rep(i, 'DOCTYPE must come before the first element.'); dtd = true; top().kids.push({ k: 'doctype', v: s.slice(i, k + 1), p: i }); i = k + 1; continue; }
      if (s[i + 1] === '/') { const m = NAME.exec(s.slice(i + 2, i + 400)); const e = s.indexOf('>', i); if (!m || e < 0) { rep(i, 'This closing tag is not complete.'); break; } if (s.slice(i + 2 + m[0].length, e).trim()) rep(i, `</${m[0]}> can hold nothing but the name.`); const o = top(); if (st.length === 1) { rep(i, `</${m[0]}> closes nothing.`); i = e + 1; continue; } if (o.name !== m[0]) { const near = o.name.toLowerCase() === m[0].toLowerCase(); rep(i, `</${m[0]}> does not match <${o.name}> from line ${line(o.p)}.${near ? ' Capital and small letters count as different.' : ''}`); const at = st.map(x => x.name).lastIndexOf(m[0]); if (near) { st.pop(); i = e + 1; continue; } if (at < 1) { i = e + 1; continue; } st.length = at + 1; } st.pop(); i = e + 1; continue; }
      const m = NAME.exec(s.slice(i + 1, i + 400)); if (!m) { rep(i, 'A bare < is not allowed in text. Write &lt; instead.'); i++; const e = s.indexOf('<', i); i = e < 0 ? n : e; continue; }
      const el = { k: 'el', name: m[0], a: [], kids: [], p: i }; if (st.length === 1 && root.kids.some(x => x.k === 'el')) rep(i, `<${m[0]}> is a second top element. XML allows only one, so wrap them in one parent.`); i += 1 + m[0].length; let done = false; const seen = new Set();
      while (i < n) {
        const w = /^[ \t\r\n]*/.exec(s.slice(i, i + 2000))[0].length; i += w; if (s[i] === '>') { i++; done = true; break; } if (s[i] === '/' && s[i + 1] === '>') { el.self = true; i += 2; done = true; break; } if (i >= n) break;
        const a = NAME.exec(s.slice(i, i + 400)); if (!a) { rep(i, `\u201c${s[i]}\u201d is not expected inside the tag <${el.name}>.`); stop = true; break; } if (!w) rep(i, `Put a space before the attribute ${a[0]}.`); const p = i; i += a[0].length; const q = /^\s*=\s*/.exec(s.slice(i, i + 200)); if (!q) { rep(p, `The attribute ${a[0]} needs a value, as in ${a[0]}="...".`); continue; } i += q[0].length; const c = s[i]; if (c !== '"' && c !== "'") { rep(i, `The value of ${a[0]} must be in quotes.`); while (i < n && !/[\s>]/.test(s[i])) i++; continue; } const e = s.indexOf(c, i + 1); if (e < 0) { rep(i, `The quote that starts the value of ${a[0]} is never closed.`); stop = true; break; } const v = s.slice(i + 1, e); if (v.includes('<')) rep(i + 1 + v.indexOf('<'), 'A < is not allowed in an attribute. Write &lt; instead.'); ents(v, i + 1); if (seen.has(a[0])) rep(p, `The attribute ${a[0]} is on this tag twice.`); seen.add(a[0]); el.a.push({ name: a[0], raw: a[0] + '=' + s.slice(i, e + 1), value: v, p }); i = e + 1;
      }
      if (stop) break; if (!done) { rep(el.p, `The tag <${el.name} is never closed with >.`); break; }
      el.ns = Object.create(top().ns); for (const a of el.a) if (a.name.startsWith('xmlns:')) el.ns[a.name.slice(6)] = 1; for (const x of [{ name: el.name, p: el.p }, ...el.a]) { const c = x.name.indexOf(':'); if (c > 0 && !el.ns[x.name.slice(0, c)] && !x.name.startsWith('xmlns')) rep(x.p, `The prefix ${x.name.slice(0, c)}: is used without an xmlns:${x.name.slice(0, c)} address.`); } top().kids.push(el); if (!el.self) st.push(el);
    }
    if (!problems.length || !stop) for (let j = st.length - 1; j > 0; j--) if (problems.length < 50) rep(st[j].p, `<${st[j].name}> is never closed.`); if (!root.kids.some(x => x.k === 'el') && !problems.length) rep(0, 'There is no element in this text.'); problems.sort((a, b) => a.pos - b.pos); return { root, problems };
  }
  const xText = x => x.k === 'text' && /[^ \t\r\n]/.test(x.v);
  function formatXml(s, o) {
    const P = parseXml(s); if (P.problems.length) return { ok: false, out: '', problems: P.problems }; const min = o.mode === 'min', TAB = o.indent === 'tab' ? '\t' : ' '.repeat(Number(o.indent) || 2), W = o.width || 1e9, out = [];
    const tag = (x, ind) => { const one = '<' + x.name + x.a.map(a => ' ' + a.raw).join('') + (x.self ? '/>' : '>'); if (min || o.wrap === 'never' || x.a.length < 2 || !(o.wrap === 'force' || ind * 2 + one.length > W)) return one; const pad = '\n' + TAB.repeat(ind + 1); return '<' + x.name + x.a.map(a => pad + a.raw).join('') + '\n' + TAB.repeat(ind) + (x.self ? '/>' : '>'); };
    const asIs = x => (x.k !== 'el' ? x.v : tag(x, 0).includes('\n') ? '<' + x.name + x.a.map(a => ' ' + a.raw).join('') + (x.self ? '/>' : '>' + x.kids.map(asIs).join('') + `</${x.name}>`) : tag(x, 0) + (x.self ? '' : x.kids.map(asIs).join('') + `</${x.name}>`));
    const line1 = (t, ind) => { if (min) out.push(t); else out.push(TAB.repeat(ind) + t); };
    function el(x, ind) { if (x.self) return line1(tag(x, ind), ind); const keep = x.a.some(a => a.name === 'xml:space' && a.value === 'preserve'); if (keep || x.kids.some(c => xText(c) || c.k === 'cdata') || x.kids.every(c => c.k === 'text')) return line1(tag(x, ind) + x.kids.map(asIs).join('') + `</${x.name}>`, ind); line1(tag(x, ind), ind); x.kids.forEach(c => { if (c.k === 'el') el(c, ind + 1); else if (c.k !== 'text' && !(min && c.k === 'comment' && o.dropComments)) line1(c.v, ind + 1); }); line1(`</${x.name}>`, ind); }
    P.root.kids.forEach(x => { if (x.k === 'el') el(x, 0); else if (!(min && x.k === 'comment' && o.dropComments)) line1(x.v, 0); }); return { ok: true, out: out.join(min ? '' : '\n'), problems: [] };
  }
  // flat list for the tree view: elements, attributes and text with an XPath each
  function xmlTree(s, max = 5000) {
    const P = parseXml(s); if (P.problems.length) return []; const out = []; let cut = false; const dec = v => v.replace(/&(lt|gt|quot|apos|amp);/g, (m, e) => ({ lt: '<', gt: '>', quot: '"', apos: "'", amp: '&' }[e]));
    (function walk(x, path, d) { const els = x.kids.filter(c => c.k === 'el'), total = {}, at = {}; els.forEach(c => { total[c.name] = (total[c.name] || 0) + 1; }); for (const c of els) { if (out.length >= max) { cut = true; return; } at[c.name] = (at[c.name] || 0) + 1; const xp = path + '/' + c.name + (total[c.name] > 1 ? `[${at[c.name]}]` : ''), text = c.kids.filter(k => k.k === 'text' || k.k === 'cdata').map(k => (k.k === 'cdata' ? k.v.slice(9, -3) : dec(k.v))).join('').trim(); out.push({ d, n: c.name, x: xp, a: c.a.map(a => ({ n: a.name, v: dec(a.value), x: xp + '/@' + a.name })), t: text.length > 200 ? text.slice(0, 200) + '\u2026' : text, full: text.length > 200 ? null : text, kids: c.kids.some(k => k.k === 'el') }); walk(c, xp, d + 1); } })(P.root, '', 0); return { list: out, cut };
  }

  const KNOWN = /<(html|head|body|div|span|p|a|ul|ol|li|table|section|header|footer|main|nav|h[1-6]|img|br|form|input|button|script|style|meta|link|label|article|strong|em|b|i|template|iframe|video|select)[\s>/]/i;
  function detect(s) { const t = s.replace(/^\ufeff/, '').trimStart(); if (/^<\?xml/i.test(t)) return 'xml'; if (/^<!doctype html/i.test(t)) return 'html'; if (/^(<|\{%|\{\{)/.test(t) || (KNOWN.test(t) && !/^[^<]*\{[^<}]*:/.test(t))) { const r = /<([A-Za-z_][\w.:-]*)[\s/>]/.exec(t.replace(/<!--[\s\S]*?-->/g, '')); if (r && /^(rss|feed|svg|urlset|sitemapindex|project|configuration|manifest|note|catalog|xsl:\w+|soap\w*:\w+|kml|gpx|plist)$/i.test(r[1])) return 'xml'; return KNOWN.test(t) || !r ? 'html' : 'xml'; } if (/[{][^{}]*[:}]/.test(t) || /^@[a-z-]+/i.test(t) || /^\/\*/.test(t)) return 'css'; return 'html'; }
  // colours: [class, text]
  function paint(s, lang) {
    const out = [], push = (c, v) => { if (v) out.push([c, v]); };
    const css = v => { let val = false; const d = []; for (const t of cssLex(v)) { if (t.t === '{') { val = false; d.push(1); } if (t.t === ';' || t.t === '}') val = false; push(t.t === 'com' ? 'xc-c' : t.t === 'str' || t.t === 'url' ? 'j-s' : t.t === 'tpl' ? 'j-l' : t.t === 'x' && t.v[0] === '@' ? 'j-l' : val && t.t === 'x' && /^[#\d.-]/.test(t.v) ? 'j-n' : !val && t.t === 'x' && d.length ? 'j-k' : '', t.v); if (t.t === ':' && d.length) val = true; } };
    if (lang === 'css') { css(s); return out; }
    const tag = (raw, name, A, p) => { let k = p; const upto = e => { push('', s.slice(k, e)); k = e; }; push('', raw.startsWith('</') ? '</' : '<'); k += raw.startsWith('</') ? 2 : 1; push('j-k', s.slice(k, k + name.length)); k += name.length; for (const a of A) { upto(a.p); if (a.name == null) { let e = k; while (e < s.length && !/[\s>]/.test(s[e])) { const t = tpl(s, e); e = t || e + 1; } push('j-l', s.slice(k, e)); k = e; continue; } push('j-n', a.name); k += a.name.length; if (a.value !== null) { const m = /^\s*=\s*/.exec(s.slice(k, k + 200)); if (m) { push('', m[0]); k += m[0].length; const q = s[k] === '"' || s[k] === "'" ? 2 : 0; push('j-s', s.slice(k, k + a.value.length + q)); k += a.value.length + q; } } } upto(p + raw.length); };
    let i = 0; const n = s.length; while (i < n) {
      let e = lang === 'html' ? tpl(s, i) : 0; if (e) { push('j-l', s.slice(i, e)); i = e; continue; } if (s.startsWith('<!--', i)) { e = s.indexOf('-->', i); e = e < 0 ? n : e + 3; push('xc-c', s.slice(i, e)); i = e; continue; } if (s.startsWith('<![CDATA[', i)) { e = s.indexOf(']]>', i); e = e < 0 ? n : e + 3; push('j-s', s.slice(i, e)); i = e; continue; } if (/^<[!?]/.test(s.slice(i, i + 2))) { e = s.indexOf('>', i); e = e < 0 ? n : e + 1; push('j-l', s.slice(i, e)); i = e; continue; }
      const m = s[i] === '<' && /^<\/?([A-Za-z_][^\s/>]*)/.exec(s.slice(i, i + 200)); if (m) { e = tagEnd(s, i + m[0].length); if (e < 0) { push('', s.slice(i)); break; } const raw = s.slice(i, e + 1), nm = m[1]; tag(raw, nm, m[0][1] === '/' ? [] : attrs(s, i + 1 + nm.length, raw.endsWith('/>') ? e - 1 : e), i); i = e + 1; if (lang === 'html' && /^(script|style)$/i.test(nm) && m[0][1] !== '/') { const c = s.toLowerCase().indexOf('</' + nm.toLowerCase(), i), z = c < 0 ? n : c; if (/^style$/i.test(nm)) css(s.slice(i, z)); else push('', s.slice(i, z)); i = z; } continue; }
      e = i + 1; while (e < n && s[e] !== '<' && !(s[e] === '{' && tpl(s, e))) e++; push('', s.slice(i, e)); i = e;
    } return out;
  }
  function process(s, o) {
    const lang = o.lang === 'auto' ? detect(s) : o.lang; let r; if (lang === 'css') r = o.mode === 'min' ? minifyCss(s, o) : formatCss(s, o); else if (lang === 'xml') r = formatXml(s, o); else r = o.mode === 'min' ? minifyHtml(s, o) : formatHtml(s, o);
    r.lang = lang; r.paint = r.ok && r.out.length < 120000 ? paint(r.out, lang) : null; r.count = r.problems.length; r.problems = r.problems.slice(0, 300); return r;
  }
  return { process, parseHtml, parseCss, parseXml, formatHtml, formatCss, minifyHtml, minifyCss, formatXml, xmlTree, detect, paint, cssLex };
}
