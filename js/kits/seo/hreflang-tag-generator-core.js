// hreflang: build sets from a grid, CSV or URL pattern; check pages or a sitemap for return links and code mistakes.
export function hreflangCore(W) {
  const abs = s => { const u = W.url(String(s || '').trim()); return u && /^https?:$/.test(u.protocol) ? u.href : ''; };
  // set: { codes: ['en', ...], xdef: code | 'url' | '', pages: [{ urls: { code: url }, x: url }] }
  const altsOf = (set, p) => { const a = set.codes.filter(c => abs(p.urls[c])).map(c => ({ code: c, href: abs(p.urls[c]) })), x = set.xdef === 'url' ? abs(p.x) : set.xdef ? abs(p.urls[set.xdef]) : ''; if (x) a.push({ code: 'x-default', href: x }); return a; };
  const html = (set, p) => altsOf(set, p).map(a => `<link rel="alternate" hreflang="${W.esc(a.code)}" href="${W.esc(a.href)}">`).join('\n');
  const header = (set, p) => { const a = altsOf(set, p); return a.length ? 'Link: ' + a.map(x => `<${x.href.replace(/[<>]/g, encodeURIComponent)}>; rel="alternate"; hreflang="${x.code}"`).join(', ') : ''; };
  function sitemap(set) {
    const out = ['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"', '        xmlns:xhtml="http://www.w3.org/1999/xhtml">'], seen = new Set();
    for (const p of set.pages) { const a = altsOf(set, p); if (!a.length) continue; const links = a.map(x => `    <xhtml:link rel="alternate" hreflang="${W.esc(x.code)}" href="${W.esc(x.href)}"/>`); for (const h of new Set(a.map(x => x.href))) { if (seen.has(h)) continue; seen.add(h); out.push('  <url>', `    <loc>${W.esc(h)}</loc>`, ...links, '  </url>'); } }
    out.push('</urlset>'); return out.join('\n') + '\n';
  }
  function checkSet(set) {
    const out = [], seen = new Map(), add = (level, msg, row, code) => out.push({ level, msg, row, code });
    const dup = set.codes.filter((c, i) => set.codes.indexOf(c) !== i); dup.forEach(c => add('err', `${c} is in the list twice.`)); for (const c of set.codes) { const r = W.hreflang(c); if (r.msg) add(r.ok ? 'warn' : 'err', r.msg); }
    const reg = {}; set.codes.forEach(c => { const l = c.split('-')[0]; (reg[l] ||= []).push(c); }); for (const l in reg) if (reg[l].length > 1 && !reg[l].includes(l)) add('info', `You have ${reg[l].join(', ')} but no plain ${l}. Google suggests one general version for people elsewhere who read this language.`);
    if (!set.xdef) add('info', 'There is no x-default. It is optional, and tells Google which page to show when no language fits.');
    set.pages.forEach((p, i) => { const filled = set.codes.filter(c => String(p.urls[c] || '').trim()); if (!filled.length) return; for (const c of filled) { const v = p.urls[c].trim(), u = abs(v); if (!u) { add('err', `Page ${i + 1}, ${c}: ${/^[/.]/.test(v) ? 'the address is relative. Use the full address with https://.' : 'this is not a full web address.'}`, i, c); continue; } if (/#/.test(v)) add('warn', `Page ${i + 1}, ${c}: the address has a # part, which search engines ignore.`, i, c); const o = seen.get(u); if (o && o[0] !== i) add('err', `Page ${i + 1}, ${c}: this address is already on page ${o[0] + 1}. One page can belong to one set only.`, i, c); else if (o && o[1].split('-')[0] !== c.split('-')[0]) add('warn', `Page ${i + 1}: ${o[1]} and ${c} are different languages with the same address.`, i, c); else seen.set(u, [i, c]); } if (filled.length === 1) add('warn', `Page ${i + 1} has one version only, so it needs no hreflang tags.`, i); });
    return out;
  }
  function fromCsv(text) {
    const rows = W.csv(text), head = (rows[0] || []).map(x => x.trim()), cols = [], bad = []; head.forEach((x, i) => { const c = x.replace(/^hreflang[:_ -]*/i, ''), r = W.hreflang(c); if (r.ok) cols.push([i, r.code]); else if (rows.slice(1, 10).some(q => /^https?:/i.test(q[i] || ''))) bad.push([x || `Column ${i + 1}`, r.msg, r.fix]); });
    const x = cols.find(c => c[1] === 'x-default'), codes = [...new Set(cols.filter(c => c !== x).map(c => c[1]))]; return { codes, xdef: x ? 'url' : '', bad, pages: rows.slice(1).map(r => ({ urls: Object.fromEntries(cols.filter(c => c !== x).map(([i, c]) => [c, (r[i] || '').trim()])), x: x ? (r[x[0]] || '').trim() : '' })).filter(p => Object.values(p.urls).some(Boolean)) };
  }
  // o: { site, method: folder | subdomain | domain | param, langs: [{ code, key }], paths, main }
  function pattern(o) {
    const s = W.url(/^https?:/i.test(o.site) ? o.site : 'https://' + o.site); if (!s || !s.hostname.includes('.')) return { error: 'Enter the site address, such as https://www.example.com.' }; const root = s.hostname.replace(/^www\./, ''), pre = s.pathname.replace(/\/$/, '');
    const list = String(o.paths || '/').split(/\r\n|\r|\n/).map(x => x.trim()).filter(Boolean).map(x => { const u = /^https?:/i.test(x) ? W.url(x) : null; return u ? u.pathname + u.search : x[0] === '/' ? x : '/' + x; });
    const url = (l, path) => { const k = (l.key || l.code.toLowerCase()).replace(/^\/+|\/+$/g, ''), home = l.code === o.main; if (o.method === 'domain') { const d = W.url(/^https?:/i.test(k) ? k : 'https://' + k); return (d && d.hostname.includes('.') ? d.origin : s.origin) + path; } if (home) return s.origin + pre + path; if (o.method === 'subdomain') return `${s.protocol}//${k}.${root}${pre}${path}`; if (o.method === 'param') { const u = new URL(s.origin + pre + path); u.searchParams.set('lang', k); return u.href; } return `${s.origin}${pre}/${k}${path}`; };
    return { codes: o.langs.map(l => l.code), pages: list.map(p => ({ urls: Object.fromEntries(o.langs.map(l => [l.code, url(l, p)])), x: '' })) };
  }
  // ---- checker ----
  function readPages(pages) {
    return pages.map((p, i) => { const t = W.tags(p.html, ['link', 'body', 'meta', 'base']), body = t.find(x => x.name === 'body'), can = t.find(x => x.name === 'link' && /(^|\s)canonical(\s|$)/i.test(x.attrs.rel || '')), given = abs(p.url), noindex = t.some(x => x.name === 'meta' && /^(robots|googlebot)$/i.test(x.attrs.name || '') && /noindex|none/i.test(x.attrs.content || ''));
      return { n: i + 1, url: given || (can ? abs(can.attrs.href) : ''), guessed: !given, canonical: can ? can.attrs.href || '' : null, noindex, links: t.filter(x => x.name === 'link' && x.attrs.hreflang !== undefined && /(^|\s)alternate(\s|$)/i.test(x.attrs.rel || '')).map(x => ({ code: x.attrs.hreflang, href: (x.attrs.href || '').trim(), body: !!body && x.pos > body.pos, media: x.attrs.media !== undefined })), norel: t.filter(x => x.name === 'link' && x.attrs.hreflang !== undefined && !/(^|\s)alternate(\s|$)/i.test(x.attrs.rel || '')).length }; });
  }
  const readSitemap = xml => W.entries(xml).map((e, i) => ({ n: i + 1, line: e.line, url: abs(e.loc), raw: e.loc, canonical: null, links: e.alts.map(a => ({ code: a.code, href: a.href.trim() })) }));
  function check(input) {
    const pages = input.xml !== undefined ? readSitemap(input.xml) : readPages(input.pages), map = new Map(), out = new Map(), nm = p => p.url || `Page ${p.n}`, slashless = u => u.replace(/\/$/, '');
    const add = (level, key, msg, where) => { let i = out.get(key); if (!i) out.set(key, i = { level, msg, count: 0, where: [] }); i.count++; if (i.where.length < 100) i.where.push(where); };
    for (const p of pages) { if (!p.url) add('err', 'nourl', 'The address of a page is not known. Enter it, so its return links can be checked.', nm(p)); else if (map.has(p.url)) add('warn', 'twice', 'The same page is listed twice.', nm(p)); else map.set(p.url, p); }
    const near = new Map([...map.keys()].map(u => [slashless(u), u])), codes = new Set(), rows = [];
    for (const p of pages) {
      const by = new Map(), row = { url: nm(p), cells: {} }; rows.push(row); if (!p.links.length) { add(input.xml !== undefined ? 'info' : 'err', 'none', 'The page has no hreflang tags.', nm(p)); continue; }
      if (p.norel) add('err', 'rel', 'A tag has hreflang but no rel="alternate", so it is not read.', nm(p));
      for (const l of p.links) {
        const c = W.hreflang(l.code), code = c.ok ? c.code : l.code || '(empty)', at = `${nm(p)}  ${code}`; codes.add(code); if (!c.ok) add('err', 'code' + l.code, c.msg + (c.fix ? ` Use ${c.fix}.` : ''), nm(p)); else if (c.level) add('warn', 'code' + l.code, c.msg, nm(p));
        const h = abs(l.href); if (!h) { add('err', 'abs', 'An hreflang address is not complete. It needs https:// and the site name.', `${at}  ${l.href || '(empty)'}`); row.cells[code] = 'bad'; continue; }
        if (l.body) add('err', 'body', 'An hreflang tag stands in the body. Google reads them in the head only.', at); if (l.media) add('warn', 'media', 'hreflang is combined with a media attribute. Google asks for a separate tag.', at);
        if (by.has(code)) { add(by.get(code) === h ? 'info' : 'err', by.get(code) === h ? 'same' : 'two', by.get(code) === h ? 'The same tag appears twice.' : 'One code points to two different addresses.', `${at}  ${h}`); continue; } by.set(code, h);
        const q = map.get(h); let st = 'unseen'; if (h === p.url) st = 'self'; else if (q) { const back = q.links.some(x => abs(x.href) === p.url); st = back ? 'ok' : 'noreturn'; if (!back) add('err', 'return', 'No return link. The first page points to the second, but the second does not point back, so Google may ignore both.', `${nm(p)}  to  ${h}`); else if (q.links.length && !p.links.every(x => q.links.some(y => abs(y.href) === abs(x.href)))) add('warn', 'differ', 'The pages of one set do not all list the same versions.', `${nm(p)}  and  ${h}`); } else if (near.has(slashless(h))) { st = 'noreturn'; add('err', 'slash', 'An hreflang address differs from the page address by the last slash only. Use the exact address.', `${h}  and  ${near.get(slashless(h))}`); } else if (p.url && [...map.keys()].some(u => u.replace(/^https?:/, '') === h.replace(/^https?:/, ''))) { st = 'noreturn'; add('err', 'proto', 'An hreflang address uses http while the page uses https, or the reverse.', at); } row.cells[code] = st;
      }
      if (p.url && ![...by.values()].includes(p.url)) add('err', 'self', 'The page does not list itself. Every page needs a tag with its own address.', nm(p)); if (by.size && !by.has('x-default')) add('info', 'xdef', 'There is no x-default. It is optional.', nm(p)); if (by.size === 1) add('warn', 'one', 'The page lists only one version, so the tags do nothing.', nm(p));
      if (p.canonical !== null && p.canonical !== undefined && p.url) { const c = W.url(p.canonical, p.url); if (!p.guessed && c && c.href !== p.url) add('err', 'canon', 'The canonical tag points to another page. A language version should be its own canonical, or its hreflang tags are ignored.', `${nm(p)}  canonical ${c.href}`); } if (p.noindex) add('err', 'noindex', 'The page is set to noindex, so it cannot appear in search for any language.', nm(p));
    }
    const unseen = new Set(); for (const p of pages) for (const l of p.links) { const h = abs(l.href); if (h && !map.has(h)) unseen.add(h); } if (unseen.size) out.set('unseen', { level: 'info', msg: input.xml !== undefined ? 'Addresses in the tags that have no entry of their own in this sitemap, so their return links are missing here.' : 'Pages in the tags that you have not added yet. Add them to check their return links.', count: unseen.size, where: [...unseen].slice(0, 100) }); if (input.xml !== undefined && unseen.size) out.get('unseen').level = 'err';
    const order = { err: 0, warn: 1, info: 2 }; return { pages: pages.length, tagged: pages.filter(p => p.links.length).length, tags: pages.reduce((a, p) => a + p.links.length, 0), codes: [...codes].sort((a, b) => (a === 'x-default') - (b === 'x-default') || (a < b ? -1 : 1)), rows: rows.slice(0, 200), rowCount: rows.length, issues: [...out.values()].sort((a, b) => order[a.level] - order[b.level]) };
  }
  return { html, header, sitemap, checkSet, fromCsv, pattern, check, altsOf };
}
