// Reads pasted page code without ever putting it in the page: DOMParser documents run no scripts and load no images.
export const isHtml = t => /<(!doctype\s+html|html|head|body|div|p|h[1-6]|title|meta|article|section|ul|ol|span|main)\b[^>]*>/i.test(t.slice(0, 200000));
const RAW = new Set(['script', 'style', 'title', 'textarea', 'noscript', 'template', 'iframe', 'xmp', 'noembed', 'noframes']);
// Walks the source once: every opening tag with its place, and the contents of script, noscript and similar as one piece.
export function scan(src) {
  const out = [], re = /<!--|<(\/?)([a-zA-Z][\w:-]*)/g; let m;
  while ((m = re.exec(src))) {
    if (m[0] === '<!--') { const e = src.indexOf('-->', m.index + 4); re.lastIndex = e < 0 ? src.length : e + 3; continue; }
    const tag = m[2].toLowerCase(); let i = re.lastIndex, q = ''; for (; i < src.length; i++) { const c = src[i]; if (q) { if (c === q) q = ''; } else if ((c === '"' || c === "'") && /=\s*$/.test(src.slice(Math.max(0, i - 6), i))) q = c; else if (c === '>') break; }
    const t = { tag, close: !!m[1], pos: m.index, end: i + 1, attrs: src.slice(re.lastIndex, i) }; re.lastIndex = i + 1;
    if (!t.close && RAW.has(tag)) { const c = new RegExp(`</${tag}[\\s/>]`, 'ig'); c.lastIndex = i + 1; const e = c.exec(src), g = e ? src.indexOf('>', e.index) : -1; t.inner = [i + 1, e ? e.index : src.length]; t.stop = e ? (g < 0 ? src.length : g + 1) : src.length; re.lastIndex = t.stop; }
    out.push(t);
  }
  return out;
}
// noscript blocks are cut out, so the result matches a browser that runs scripts
export function parseDoc(src, tags = scan(src)) { let s = '', p = 0; for (const t of tags) if (t.tag === 'noscript' && !t.close) { s += src.slice(p, t.pos); p = t.stop; } return new DOMParser().parseFromString(s + src.slice(p), 'text/html'); }
const SKIP = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE', 'SVG', 'svg', 'IFRAME', 'OBJECT', 'VIDEO', 'AUDIO', 'CANVAS', 'SELECT', 'DATALIST', 'TEXTAREA', 'HEAD', 'TITLE', 'math']);
const INLINE = new Set('A ABBR ACRONYM B BDI BDO BIG CITE CODE DATA DEL DFN EM FONT I INS KBD LABEL MARK Q RUBY S SAMP SMALL SPAN STRONG SUB SUP TIME TT U VAR WBR'.split(' '));
// visible text with a line break between blocks; ranges mark headings and links: 1 = h1, 2 = h2 to h6, 4 = link
export function bodyText(rootEl) {
  // pieces are joined at the end: looking back at one long string would take minutes on a large page
  const parts = [], ranges = []; let len = 0, last = ''; const add = t => { if (t) { parts.push(t); len += t.length; last = t[t.length - 1]; } }, gap = () => { if (!len || last === '\n') return; if (last === ' ') { const p = parts.pop(); len--; if (p.length > 1) parts.push(p.slice(0, -1)); } add('\n'); };
  const st = [[rootEl, 0]]; if (!rootEl) return { text: '', ranges };
  while (st.length) { const it = st.pop(); if (typeof it === 'function') { it(); continue; } const [n] = it; if (n.nodeType === 3) { let t = n.data.replace(/\s+/g, ' '); if (!len || /\s/.test(last)) t = t.replace(/^ /, ''); add(t); continue; } if (n.nodeType !== 1 || SKIP.has(n.nodeName) || n.hasAttribute('hidden')) continue; if (n.nodeName === 'BR') { gap(); continue; } const block = !INLINE.has(n.nodeName), bit = n.nodeName === 'H1' ? 1 : /^H[2-6]$/.test(n.nodeName) ? 2 : n.nodeName === 'A' ? 4 : 0; if (block) gap(); const a = len; st.push(() => { if (bit && len > a) ranges.push([a, len, bit]); if (block) gap(); }); for (let c = n.lastChild; c; c = c.previousSibling) st.push([c, 0]); }
  return { text: parts.join('').trimEnd(), ranges };
}
const sq = t => String(t || '').replace(/\s+/g, ' ').trim();
export function zonesOf(src) {
  const d = parseDoc(src), meta = n => { const m = [...d.querySelectorAll('meta[name]')].find(x => x.getAttribute('name').toLowerCase() === n); return m ? sq(m.getAttribute('content')) : ''; }, canon = d.querySelector('link[rel~="canonical" i]'); let url = canon ? canon.getAttribute('href') || '' : '';
  try { url = decodeURIComponent(url); } catch (e) { /* keep the encoded form */ } const b = bodyText(d.body);
  return { ...b, zones: { title: sq(d.querySelector('title') && d.querySelector('title').textContent), desc: meta('description'), alt: [...d.querySelectorAll('img[alt]')].map(i => sq(i.getAttribute('alt'))).filter(Boolean).join('\n'), url: url.replace(/^https?:\/\/[^/]*/i, '').replace(/[-_/.?=&+]+/g, ' ').trim() } };
}
// everything the tag analyzer looks at, as plain data
export function factsOf(src) {
  const tags = scan(src), d = parseDoc(src, tags), nl = [0]; for (let i = src.indexOf('\n'); i >= 0; i = src.indexOf('\n', i + 1)) nl.push(i + 1);
  const line = p => { let a = 0, b = nl.length - 1; while (a < b) { const m = (a + b + 1) >> 1; if (nl[m] <= p) a = m; else b = m - 1; } return a + 1; };
  const by = {}; for (const t of tags) if (!t.close) (by[t.tag] ||= []).push(t);
  const q = s => { const l = [...d.querySelectorAll(s)], r = by[s] || []; return l.map((el, i) => [el, l.length === r.length ? line(r[i].pos) : 0]); }, inHead = el => !!el.closest('head'), at = (el, n) => el.getAttribute(n);
  const out = { size: src.length, doctype: /^\s*(?:<!--[\s\S]*?-->\s*)*<!doctype html/i.test(src), hasHead: !!by.head, lang: d.documentElement.getAttribute('lang') || '', base: d.querySelector('base[href]') ? at(d.querySelector('base[href]'), 'href') : '' };
  out.titles = q('title').filter(([el]) => !el.closest('svg')).map(([el, l]) => ({ t: sq(el.textContent), line: l, head: inHead(el) }));
  out.metas = q('meta').map(([el, l]) => ({ name: (at(el, 'name') || '').trim().toLowerCase(), prop: (at(el, 'property') || '').trim().toLowerCase(), http: (at(el, 'http-equiv') || '').toLowerCase(), charset: at(el, 'charset') || '', content: at(el, 'content'), line: l, head: inHead(el) }));
  out.links = q('link').map(([el, l]) => ({ rel: (at(el, 'rel') || '').toLowerCase().trim(), href: (at(el, 'href') || '').trim(), hreflang: at(el, 'hreflang') || '', sizes: at(el, 'sizes') || '', type: at(el, 'type') || '', line: l, head: inHead(el) }));
  const lv = [1, 2, 3, 4, 5, 6].flatMap(n => q('h' + n).map(([el, l]) => ({ el, l: n, line: l }))); lv.sort((a, b) => (a.el === b.el ? 0 : a.el.compareDocumentPosition(b.el) & 4 ? -1 : 1));
  out.headings = lv.map(({ el, l, line: ln }) => ({ l, line: ln, t: sq(el.textContent), alt: sq([...el.querySelectorAll('img[alt]')].map(i => at(i, 'alt')).join(' ')) }));
  out.images = q('img').map(([el, l]) => ({ src: at(el, 'src') || at(el, 'data-src') || (at(el, 'srcset') || '').split(/\s/)[0], alt: at(el, 'alt'), w: at(el, 'width'), h: at(el, 'height'), sized: /aspect-ratio|(?:^|;)\s*(?:height)\s*:/i.test(at(el, 'style') || ''), lazy: (at(el, 'loading') || '').toLowerCase() === 'lazy', hidden: at(el, 'aria-hidden') === 'true' || at(el, 'role') === 'presentation', inLink: !!el.closest('a[href]'), line: l }));
  out.anchors = q('a').filter(([el]) => el.hasAttribute('href')).map(([el, l]) => ({ href: at(el, 'href').trim(), t: sq(el.textContent), name: sq(at(el, 'aria-label') || at(el, 'title') || [...el.querySelectorAll('img[alt]')].map(i => at(i, 'alt')).join(' ') || (el.querySelector('svg title') || {}).textContent), rel: (at(el, 'rel') || '').toLowerCase(), line: l }));
  out.jsonld = q('script').filter(([el]) => /^application\/ld\+json/i.test((at(el, 'type') || '').trim())).map(([el, l]) => { const raw = el.textContent.trim(), r = { line: l, raw, types: [], err: '', ctx: false }; if (!raw) { r.err = 'The block is empty.'; return r; } try { const j = JSON.parse(raw); const walk = (x, deep) => { if (Array.isArray(x)) x.forEach(y => walk(y, deep)); else if (x && typeof x === 'object') { if (/schema\.org/i.test(JSON.stringify(x['@context'] || ''))) r.ctx = true; const t = x['@type']; if (t) r.types.push(...[].concat(t).map(y => ({ t: String(y), deep }))); else if (!deep && !x['@graph']) r.untyped = true; for (const k in x) if (k !== '@context') walk(x[k], k === '@graph' ? deep : deep + 1); } }; walk(j, 0); } catch (e) { r.err = String(e.message || e).replace(/^JSON\.parse:\s*/, ''); } return r; });
  out.micro = d.querySelectorAll('[itemscope][itemtype]').length;
  // the first thing a head may not hold: a parser ends the head there
  const OK = new Set(['title', 'meta', 'link', 'script', 'style', 'base', 'noscript', 'template', 'html', 'head']), hi = tags.findIndex(t => t.tag === 'head' && !t.close), he = tags.findIndex((t, i) => i > hi && t.tag === 'head' && t.close); out.noscripts = [];
  if (hi >= 0) { let prev = tags[hi].end; for (let i = hi + 1; i < tags.length && (he < 0 || i <= he); i++) { const t = tags[i]; if (he < 0 && t.tag === 'body') break; const txt = src.slice(prev, t.pos).replace(/<!--[\s\S]*?-->/g, '').trim(); if (txt && !out.breaks) { out.breaks = { tag: 'text', text: txt.slice(0, 60), line: line(prev + src.slice(prev, t.pos).search(/\S/)) }; } if (i === he) break; if (!t.close && !OK.has(t.tag) && !out.breaks) out.breaks = { tag: t.tag, line: line(t.pos) }; if (t.tag === 'noscript' && !t.close) { const inner = src.slice(t.inner[0], t.inner[1]), bad = [...inner.matchAll(/<([a-z][\w-]*)/gi)].map(x => x[1].toLowerCase()).find(x => !/^(link|meta|style)$/.test(x)); if (bad) out.noscripts.push({ tag: bad, line: line(t.pos) }); } prev = t.stop || t.end; } if (out.breaks && he >= 0) { const inside = tags.slice(tags.findIndex(t => line(t.pos) >= out.breaks.line && t.tag === out.breaks.tag) + 1 || hi, he).filter(t => !t.close && /^(title|meta|link|base)$/.test(t.tag)); out.breaks.after = inside.length; } }
  const cs = tags.find(t => t.tag === 'meta' && !t.close && /charset/i.test(t.attrs)); if (cs) out.charsetAt = new TextEncoder().encode(src.slice(0, cs.end)).length;
  const b = bodyText(d.body); out.words = (b.text.match(/[\p{L}\p{N}]+(?:['\u2019-][\p{L}\p{N}]+)*/gu) || []).length; out.scripts = (by.script || []).length; return out;
}
