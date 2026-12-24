// robots.txt.liquid: template, preview from a set of default rules, and an RFC 9309 matcher. Pure, tested in Node.
// A shortened example of the rules Shopify writes. Real stores have more lines, so the page asks for the visitor's own file.
const D = `cart
/*/cart
/cart.js
/checkout
/*/checkout
/checkouts/
/orders
/*/orders
/account
/*/account
/carts
/admin
/services
/recommendations/products
/collections/*sort_by*
/*/collections/*sort_by*
/collections/*+*
/collections/*%2B*
/collections/*filter*&*filter*
/blogs/*+*
/*?*oseid=*
/*preview_theme_id*
/*preview_script_id*`.split('\n').map((v, i) => `Disallow: ${i ? v : '/' + v}`).join('\n');
export const EXAMPLE = `User-agent: *\nAllow: /\nAllow: /account/login\n${D}\n\nSitemap: https://example.com/sitemap.xml\n\nUser-agent: adsbot-google\nDisallow: /checkout\nDisallow: /checkouts/\nDisallow: /carts\nDisallow: /orders\n`;

// [purpose, what a block means, [[token, owner, note]]]
export const BOTS = [
  ['train', 'AI training', 'These collect pages that can be used to train AI models. Blocking them does not change Google Search.', [['GPTBot', 'OpenAI', ''], ['ClaudeBot', 'Anthropic', ''], ['Google-Extended', 'Google', 'A control name, not a separate crawler. It covers Gemini and does not change Google Search.'], ['Applebot-Extended', 'Apple', 'A control name for training. Applebot still visits for search.'], ['meta-externalagent', 'Meta', 'Also used to index content directly.'], ['Amazonbot', 'Amazon', 'Improves Amazon products and may train its models.'], ['CCBot', 'Common Crawl', 'An open archive of the web that many AI projects use.']]],
  ['search', 'AI search', 'These build the index of AI search products. If you block them, your store may not show up in those answers.', [['OAI-SearchBot', 'OpenAI', 'ChatGPT search.'], ['Claude-SearchBot', 'Anthropic', ''], ['PerplexityBot', 'Perplexity', ''], ['Amzn-SearchBot', 'Amazon', ''], ['meta-webindexer', 'Meta', '']]],
  ['user', 'Visits a person asks for', 'These open a page because somebody asked an assistant about it. Some makers say robots.txt may not apply here.', [['ChatGPT-User', 'OpenAI', 'Rules may not apply.'], ['Claude-User', 'Anthropic', ''], ['Perplexity-User', 'Perplexity', 'Generally ignores robots.txt.'], ['Amzn-User', 'Amazon', ''], ['meta-externalfetcher', 'Meta', 'May skip robots.txt.']]],
];
export const TOKENS = BOTS.flatMap(b => b[3].map(x => x[0]));
export const QUICK = [
  { id: 'filter', t: 'Filtered collection pages', n: 'Addresses with filter. in them, such as filter.v.price. Shopify\u2019s default already covers pages with two or more filters.', r: ['Disallow: /collections/*?*filter.', 'Disallow: /*/collections/*?*filter.'] },
  { id: 'sort', t: 'Sorted collection pages', n: 'Already in the current default. Turn it on only if your own file does not have it.', r: ['Disallow: /collections/*sort_by*', 'Disallow: /*/collections/*sort_by*'] },
  { id: 'search', t: 'Search result pages', n: 'Search pages of your store. The current default lets crawlers open them.', r: ['Disallow: /search', 'Disallow: /*/search'] },
  { id: 'q', t: 'Addresses with ?q=', n: 'The example in Shopify\u2019s own guide.', r: ['Disallow: /*?q=*'] },
];

export function parse(text) {
  const groups = [], sitemaps = [], bad = []; let g = null, open = false; String(text).replace(/^\ufeff/, '').split(/\r\n|\r|\n/).forEach((raw, i) => {
    const l = raw.replace(/#.*$/, '').trim(); if (!l) return; const m = /^([A-Za-z][A-Za-z-]*)\s*:\s*(.*)$/.exec(l); if (!m) { bad.push({ line: i + 1, text: l }); return; } const k = m[1].toLowerCase(), v = m[2].trim();
    if (k === 'user-agent') { if (!g || !open) groups.push(g = { agents: [], rules: [], sitemap: '' }); g.agents.push(v); open = true; return; } if (k === 'sitemap') { sitemaps.push(v); if (g && !g.sitemap) g.sitemap = v; return; } if (!g) { bad.push({ line: i + 1, text: l, early: true }); return; } open = false; g.rules.push({ d: k === 'allow' ? 'Allow' : k === 'disallow' ? 'Disallow' : m[1], v, line: i + 1 });
  }); return { groups, sitemaps, bad };
}
export const defaultsFrom = text => { const p = parse(text), first = p.groups.findIndex(g => g.sitemap); return p.groups.flatMap((g, i) => g.agents.map((a, k) => ({ agent: a, rules: g.rules.map(r => ({ d: r.d, v: r.v })), sitemap: i === first && !k ? g.sitemap : g.sitemap && k === 0 ? g.sitemap : '' }))); };

// ---- what the visitor chose -> clean lists
const okAgent = a => /^[A-Za-z][A-Za-z_-]*$/.test(a) || a === '*';
export function clean(o) {
  const err = [], add = [], seen = new Set(), push = (l, where) => { if (seen.has(l)) return; seen.add(l); add.push(l); };
  const readRules = (text, where) => String(text || '').split(/\r?\n/).map(x => x.trim()).filter(x => x && x[0] !== '#').map(l => {
    let m = /^(allow|disallow|crawl-delay)\s*:\s*(.*)$/i.exec(l); if (!m && /^([/*]|https?:)/i.test(l)) m = [0, 'Disallow', l]; if (!m) { err.push({ level: 'error', where, msg: `"${l.slice(0, 60)}" is not a rule.`, fix: 'Write Disallow: /path or Allow: /path.' }); return null; } const d = m[1][0].toUpperCase() + m[1].slice(1).toLowerCase(); let v = m[2].trim();
    if (/^https?:/i.test(v)) { try { const u = new URL(v); v = u.pathname + u.search; err.push({ level: 'info', where, msg: 'A rule holds a path, not a full address.', fix: `${v} is used.` }); } catch (e) { /* the check below reports it */ } } if (d === 'Crawl-delay' ? !/^\d+(\.\d+)?$/.test(v) : v && !/^[/*$]/.test(v)) { err.push({ level: 'error', where, msg: `The path "${v.slice(0, 60)}" does not start with a slash.`, fix: `Write /${v.replace(/^\/+/, '').slice(0, 40)}.` }); return null; }
    if (/\{\{|\{%|%\}|\}\}/.test(v) || /\s/.test(v)) { err.push({ level: 'error', where, msg: `The path "${v.slice(0, 60)}" has a space or Liquid code in it.`, fix: 'Write %20 for a space.' }); return null; } return `${d}: ${v}`;
  }).filter(Boolean);
  for (const q of QUICK) if (o.quick && o.quick[q.id]) q.r.forEach(l => push(l)); readRules(o.rules, 'Your own rules').forEach(l => push(l));
  const groups = []; const blocked = TOKENS.filter(t => o.bots && o.bots[t]); if (blocked.length) groups.push({ agents: blocked, rules: ['Disallow: /'] });
  (o.groups || []).forEach((g, i) => { const where = `Crawler group ${i + 1}`, agents = String(g.agents || '').split(/[\s,;]+/).filter(Boolean), no = agents.filter(a => !okAgent(a)); if (no.length) err.push({ level: 'error', where, msg: `"${no[0].slice(0, 50)}" is not a crawler name.`, fix: 'Use the short name, such as discobot, without a version number.' }); const a = agents.filter(okAgent), r = readRules(g.rules, where); if (!a.length) { if (r.length && !no.length) err.push({ level: 'error', where, msg: 'The crawler name is missing.' }); return; } if (a.includes('*')) err.push({ level: 'warn', where, msg: 'A second * group is added to the first one by Google.', fix: 'It is clearer to put these lines under Your own rules.' }); for (const x of a) if (blocked.some(b => b.toLowerCase() === x.toLowerCase())) err.push({ level: 'warn', where, msg: `${x} is also blocked above. The two groups count as one.` }); groups.push({ agents: a, rules: r, copy: !!g.copy }); });
  const sitemaps = []; String(o.sitemaps || '').split(/\r?\n/).map(x => x.trim().replace(/^sitemap:\s*/i, '')).filter(Boolean).forEach(s => { let u = null; try { u = new URL(s); } catch (e) { /* reported below */ } if (!u || !/^https?:$/.test(u.protocol) || /[\s{}]/.test(s)) err.push({ level: 'error', where: 'Sitemaps', msg: `"${s.slice(0, 60)}" is not a full address.`, fix: 'Start with https:// and your domain.' }); else sitemaps.push(s); });
  return { err, add, groups, sitemaps, skip: [...new Set(o.skip || [])].filter(x => !/[|'{}]/.test(x)), all: o.where === 'all' };
}
// ---- the template
export function template(c) {
  const L = ['{%- comment -%}', '  Keeps the default rules through robots.default_groups, so later changes by Shopify still arrive.', '  To go back, delete this file. Shopify then writes robots.txt by itself again.', '{%- endcomment -%}']; if (c.skip.length) L.push(`{%- assign skip = '${c.skip.join('|')}' | split: '|' -%}`);
  const loop = c.skip.length ? ["{% assign line = rule.directive | append: ': ' | append: rule.value -%}", '{% unless skip contains line -%}', '{{ rule.directive }}: {{ rule.value }}', '{% endunless -%}'] : ['{{ rule.directive }}: {{ rule.value }}'];
  L.push('{% for group in robots.default_groups -%}', 'User-agent: {{ group.user_agent.value }}', '{% for rule in group.rules -%}', ...loop, '{% endfor -%}'); if (c.add.length) L.push(...(c.all ? c.add : ["{% if group.user_agent.value == '*' -%}", ...c.add, '{% endif -%}'])); L.push('{% if group.sitemap != blank -%}', 'Sitemap: {{ group.sitemap.value }}', '{% endif %}', '{% endfor -%}');
  for (const g of c.groups) { L.push(...g.agents.map(a => `User-agent: ${a}`)); if (g.copy) L.push('{% for group in robots.default_groups -%}', "{% if group.user_agent.value == '*' -%}", '{% for rule in group.rules -%}', ...loop, '{% endfor -%}', ...c.add, '{% endif -%}', '{% endfor -%}'); L.push(...g.rules, ''); } for (const s of c.sitemaps) L.push(`Sitemap: ${s}`);
  return L.join('\n').replace(/\n+$/, '') + '\n';
}
// ---- the file it makes. Each line: { t, k: '' | 'add' | 'cut' }
export function render(c, defs) {
  const out = [], P = (t, k = '') => out.push({ t, k }), cut = new Set(c.skip); for (const g of defs) { P(`User-agent: ${g.agent}`); for (const r of g.rules) { const l = `${r.d}: ${r.v}`; P(l, cut.has(l) ? 'cut' : ''); } if (c.all || g.agent === '*') c.add.forEach(l => P(l, 'add')); if (g.sitemap) P(`Sitemap: ${g.sitemap}`); P(''); }
  const star = defs.filter(g => g.agent === '*'); for (const g of c.groups) { g.agents.forEach(a => P(`User-agent: ${a}`, 'add')); if (g.copy) for (const s of star) { s.rules.forEach(r => { const l = `${r.d}: ${r.v}`; if (!cut.has(l)) P(l, 'add'); }); c.add.forEach(l => P(l, 'add')); } g.rules.forEach(l => P(l, 'add')); P(''); } for (const s of c.sitemaps) P(`Sitemap: ${s}`, 'add'); while (out.length && !out[out.length - 1].t) out.pop(); return out;
}
export const textOf = lines => lines.filter(l => l.k !== 'cut').map(l => l.t).join('\n') + '\n';

// ================================================================ RFC 9309
const enc = new TextEncoder(), hex = b => '%' + b.toString(16).toUpperCase().padStart(2, '0');
// one spelling for every address: letters as UTF-8 bytes, capital hex, and no escapes for plain characters
export const norm = s => String(s).replace(/%([0-9a-f]{2})/gi, (m, h) => { const c = String.fromCharCode(parseInt(h, 16)); return /[A-Za-z0-9._~-]/.test(c) ? c : m.toUpperCase(); }).replace(/[^\x21-\x7e]+/g, x => [...enc.encode(x)].map(hex).join(''));
export function matches(pattern, path) {
  let p = pattern, end = false; if (p.endsWith('$')) { end = true; p = p.slice(0, -1); } const parts = p.split('*'); if (!path.startsWith(parts[0])) return false; let at = parts[0].length; if (parts.length === 1) return !end || at === path.length;
  for (let i = 1; i < parts.length; i++) { const x = parts[i]; if (end && i === parts.length - 1) return path.length - x.length >= at && path.endsWith(x); const k = path.indexOf(x, at); if (k < 0) return false; at = k + x.length; } return true;
}
const FALL = { 'googlebot-image': ['googlebot'], 'googlebot-news': ['googlebot'], 'googlebot-video': ['googlebot'], applebot: ['googlebot'] }, OWN = new Set(['adsbot-google', 'adsbot-google-mobile', 'mediapartners-google']);
export function groupFor(parsed, ua) {
  const tok = a => (a.trim() === '*' ? '*' : ((/^[A-Za-z_-]+/.exec(a.trim()) || [''])[0].toLowerCase())), want = String(ua).trim().toLowerCase().replace(/[^a-z_*-].*$/, ''), names = [want, ...(FALL[want] || []), ...(OWN.has(want) ? [] : ['*'])]; for (const n of names) { const l = parsed.groups.filter(g => g.agents.some(a => tok(a) === n)); if (l.length) return { name: n, rules: l.flatMap(g => g.rules) }; } return { name: '', rules: [] };
}
export function toPath(s) { let t = String(s).trim(); if (/^[a-z][a-z0-9+.-]*:\/\//i.test(t)) t = t.replace(/^[a-z][a-z0-9+.-]*:\/\/[^/?#]*/i, ''); else if (/^[\w-]+(\.[\w-]+)+(\/|$)/.test(t)) t = t.replace(/^[^/]*/, ''); t = t.replace(/#.*$/, ''); if (t[0] !== '/') t = '/' + t; return t; }
export function test(parsed, ua, url) {
  const p = norm(toPath(url)), g = groupFor(parsed, ua); if (p === '/robots.txt') return { ok: true, rule: '', group: g.name, why: 'Crawlers may always read robots.txt.' }; let best = null; for (const r of g.rules) { if (!/^(Allow|Disallow)$/.test(r.d) || !r.v) continue; const v = norm(r.v); if (matches(v, p) && (!best || v.length > best.n || (v.length === best.n && r.d === 'Allow'))) best = { n: v.length, r }; } const ok = !best || best.r.d === 'Allow';
  return { ok, rule: best ? `${best.r.d}: ${best.r.v}` : '', group: g.name, why: best ? `${best.r.d}: ${best.r.v}` : g.name ? 'No rule fits, so it is allowed.' : 'No group for this crawler, so it is allowed.' };
}
// ---- risky results: compare important addresses before and after
const PROBE = [['/', 'your home page'], ['/products/linen-shirt', 'product pages'], ['/products/linen-shirt?variant=123', 'product pages with a chosen variant. Shopping ads often use these addresses'], ['/collections/summer', 'collection pages'], ['/collections/summer?page=2', 'the next pages of a collection, where crawlers find more products'], ['/collections/summer/products/linen-shirt', 'product links inside collections'], ['/pages/about', 'pages'], ['/blogs/news/first-post', 'blog posts'], ['/cdn/shop/files/shirt.jpg', 'images'], ['/cdn/shop/t/1/assets/theme.css', 'theme files such as CSS. Google needs them to see the page the way people do'], ['/sitemap.xml', 'the sitemap']];
export function risks(c, before, after) {
  const out = [], hit = ua => PROBE.filter(([u]) => test(before, ua, u).ok && !test(after, ua, u).ok); const g = hit('Googlebot'); if (g.some(x => x[0] === '/')) out.push({ level: 'error', msg: 'Google may not crawl your home page any more.', fix: 'Remove the rule that blocks it, unless you want the store out of search.' }); else for (const [u, t] of g) out.push({ level: 'error', msg: `Google may no longer crawl ${t}.`, fix: `The rule is ${test(after, 'Googlebot', u).rule}.` });
  if (!g.length) { const b = hit('SomeOtherBot'); if (b.length) out.push({ level: 'warn', msg: `Crawlers without their own group lose access to ${b[0][1].split('. ')[0]}.` }); if (hit('AdsBot-Google').length) out.push({ level: 'warn', msg: 'Google\u2019s ad check loses access to pages it could open before.', fix: 'Ads for blocked landing pages can be disapproved.' }); }
  for (const l of c.skip) if (/^Disallow: .*\/?(checkout|cart|orders|account|admin)/.test(l)) { out.push({ level: 'warn', msg: `You removed ${l}.`, fix: 'Cart, checkout and account pages have no value in search, so most stores keep this rule.' }); break; }
  if (c.add.includes('Disallow: /') && !c.skip.includes('Allow: /')) out.push({ level: 'warn', msg: 'Disallow: / does nothing here, because the default rule Allow: / wins a tie.', fix: 'To close a new store to visitors and crawlers, use the store password.' });
  const noRules = c.groups.filter(x => !x.copy && !x.rules.includes('Disallow: /')); for (const x of noRules) out.push({ level: 'info', msg: `${x.agents.join(', ')} follows only its own group and skips every rule under *.`, fix: 'Tick the box to repeat the default rules there, if you want both.' }); if (c.groups.some(x => x.rules.some(r => /^Crawl/.test(r)))) out.push({ level: 'info', msg: 'Google does not use Crawl-delay.' });
  const s = c.groups.flatMap(x => (x.rules.includes('Disallow: /') ? x.agents : [])), hits = BOTS[1][3].map(b => b[0]).filter(t => s.includes(t)); if (hits.length) out.push({ level: 'warn', msg: `You block AI search crawlers: ${hits.join(', ')}.`, fix: 'Your products may not show up in those search answers.' }); if (s.some(a => /^(googlebot|bingbot)$/i.test(a))) out.push({ level: 'error', msg: 'You block a main search engine completely.', fix: 'Your store can disappear from its results.' });
  return out;
}
