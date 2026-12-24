// robots.txt: parse, check, edit and test. Matching follows RFC 9309 and Google's published rules.
export const LIMIT = 500 * 1024;
const FIELDS = { 'user-agent': 1, allow: 1, disallow: 1, sitemap: 1, 'crawl-delay': 1 };
const OTHER = {
  noindex: ['err', 'Google does not support noindex in robots.txt. Use a robots meta tag or an X-Robots-Tag header on the page, and leave the page open to crawling so it can be seen.'],
  nofollow: ['err', 'nofollow does not work in robots.txt. Use it in a robots meta tag or on the link.'],
  host: ['warn', 'host was used by Yandex only. Google and Bing ignore it. Use redirects and canonical tags to choose the main address.'],
  'clean-param': ['info', 'clean-param is read by Yandex only. Other crawlers ignore it.'],
  'content-signal': ['info', 'content-signal is a proposal about how content may be used. It does not block crawling.'],
  'content-usage': ['info', 'content-usage is a proposal about how content may be used. It does not block crawling.'],
  'request-rate': ['warn', 'request-rate is not part of the standard and the large search engines ignore it.'], 'visit-time': ['warn', 'visit-time is not part of the standard and the large search engines ignore it.'],
};
const TYPO = { useragent: 'user-agent', 'user agent': 'user-agent', 'user_agent': 'user-agent', agent: 'user-agent', dissallow: 'disallow', disalow: 'disallow', dissalow: 'disallow', diasllow: 'disallow', disallaw: 'disallow', dissallaw: 'disallow', alow: 'allow', allows: 'allow', 'site-map': 'sitemap', 'site map': 'sitemap', sitemaps: 'sitemap', crawldelay: 'crawl-delay', 'crawl delay': 'crawl-delay', craw_delay: 'crawl-delay' };

// Percent-encoding: unreserved octets are decoded, everything else is upper-case %XX. rule: keeps * and a final $ as wildcards.
const enc = new TextEncoder(), hex = b => '%' + b.toString(16).toUpperCase().padStart(2, '0');
export function normPath(s, rule) {
  let out = '';
  for (let i = 0; i < s.length; i++) {
    const c = s[i], n = s.charCodeAt(i);
    if (c === '%' && /^[0-9a-f]{2}$/i.test(s.slice(i + 1, i + 3))) { const b = parseInt(s.slice(i + 1, i + 3), 16), ch = String.fromCharCode(b); out += /[A-Za-z0-9\-._~]/.test(ch) ? ch : hex(b); i += 2; }
    else if (n > 126 || n < 33 || '"<>`{}^|\\'.includes(c)) { const cp = String.fromCodePoint(s.codePointAt(i)); if (cp.length > 1) i++; for (const b of enc.encode(cp)) out += hex(b); }
    else if (c === '*' && !rule) out += '%2A'; else if (c === '$' && !(rule && i === s.length - 1)) out += '%24'; else out += c;
  }
  return out;
}
export function matches(pattern, path) {
  const end = pattern.endsWith('$'), parts = (end ? pattern.slice(0, -1) : pattern).split('*'), last = parts.length - 1;
  if (!path.startsWith(parts[0])) return false; let pos = parts[0].length;
  if (!last) return end ? path.length === pos : true;
  for (let i = 1; i <= last; i++) { if (i === last && end) return path.length - parts[i].length >= pos && path.endsWith(parts[i]); const at = path.indexOf(parts[i], pos); if (at < 0) return false; pos = at + parts[i].length; }
  return true;
}
const agentKey = v => { const s = v.trim().toLowerCase(); return s === '*' || /^\*\s/.test(s) ? '*' : s; };
const sameAgent = (line, token) => { if (line === token) return true; if (token === '*' || line === '*') return false; return (/^[a-z_-]+/.exec(line) || [''])[0] === token || line.split(/[\s/*]/)[0] === token; };

export function parse(text) {
  const bom = text.charCodeAt(0) === 0xfeff, lines = [], groups = [], sitemaps = [], orphans = []; let cur = null, ruled = true, size = 0;
  (bom ? text.slice(1) : text).split(/\r\n|\r|\n/).forEach((raw, i) => {
    size += enc.encode(raw).length + 1; const h = raw.indexOf('#'), body = (h < 0 ? raw : raw.slice(0, h)).trim(), comment = h < 0 ? '' : raw.slice(h).trim(), c = body.indexOf(':');
    const L = { n: i + 1, raw, comment, key: c < 0 ? '' : body.slice(0, c).trim().toLowerCase(), val: c < 0 ? body : body.slice(c + 1).trim(), body, over: size > LIMIT + 1 }; lines.push(L); if (!body || L.over) return;
    if (L.key === 'user-agent') { if (!cur || ruled) { cur = { agents: [], rules: [], delay: null, n: L.n }; groups.push(cur); ruled = false; } if (L.val) cur.agents.push({ name: L.val, key: agentKey(L.val), n: L.n }); }
    else if (L.key === 'allow' || L.key === 'disallow') { if (!cur) { orphans.push(L); return; } ruled = true; const pat = normPath(L.val, true); cur.rules.push({ allow: L.key === 'allow', path: L.val, pat, len: pat.length - 2 * (pat.slice(0, -1).match(/%24/g) || []).length * (/\$./.test(L.val) ? 1 : 0), n: L.n }); }
    else if (L.key === 'sitemap') sitemaps.push(L); else if (L.key === 'crawl-delay' && cur) cur.delay = { v: L.val, n: L.n };
  });
  return { bom, lines, groups, sitemaps, orphans, size: enc.encode(text).length };
}

// Crawlers for the tester. as: names looked for in order; star false: does not follow the * group.
export const CRAWLERS = [
  { id: 'Googlebot', t: 'Googlebot (Google Search)', as: ['googlebot'] }, { id: 'Googlebot-Image', t: 'Googlebot-Image', as: ['googlebot-image', 'googlebot'] }, { id: 'Googlebot-News', t: 'Googlebot-News', as: ['googlebot-news', 'googlebot'] }, { id: 'Googlebot-Video', t: 'Googlebot-Video', as: ['googlebot-video', 'googlebot'] },
  { id: 'Storebot-Google', t: 'Storebot-Google (Shopping)', as: ['storebot-google'] }, { id: 'AdsBot-Google', t: 'AdsBot-Google (ad pages)', as: ['adsbot-google'], star: false, note: 'AdsBot-Google ignores the * group. It follows rules only when it is named.' },
  { id: 'Google-Extended', t: 'Google-Extended (Gemini use)', as: ['google-extended'] }, { id: 'Bingbot', t: 'Bingbot (Bing)', as: ['bingbot'] }, { id: 'DuckDuckBot', t: 'DuckDuckBot', as: ['duckduckbot'] }, { id: 'YandexBot', t: 'YandexBot', as: ['yandexbot', 'yandex'] },
  { id: 'Applebot', t: 'Applebot (Siri, Spotlight)', as: ['applebot', 'googlebot'], note: 'Applebot uses the Googlebot rules when it is not named itself.' },
  { id: 'OAI-SearchBot', t: 'OAI-SearchBot (ChatGPT search)', as: ['oai-searchbot'] }, { id: 'GPTBot', t: 'GPTBot (OpenAI training)', as: ['gptbot'] }, { id: 'Claude-SearchBot', t: 'Claude-SearchBot', as: ['claude-searchbot'] }, { id: 'ClaudeBot', t: 'ClaudeBot (Anthropic training)', as: ['claudebot'] }, { id: 'PerplexityBot', t: 'PerplexityBot', as: ['perplexitybot'] }, { id: 'CCBot', t: 'CCBot (Common Crawl)', as: ['ccbot'] }, { id: '*', t: 'Any other crawler', as: [] },
];
export const custom = name => ({ id: name, t: name, as: [((/^[^\s/*]+/.exec(name.trim()) || [''])[0]).toLowerCase()].filter(Boolean) });

export function rulesFor(p, crawler) {
  for (const a of crawler.as) { const g = p.groups.filter(x => x.agents.some(y => sameAgent(y.key, a))); if (g.length) return { agent: a, groups: g, rules: g.flatMap(x => x.rules) }; }
  if (crawler.star === false) return { agent: '', groups: [], rules: [] };
  const g = p.groups.filter(x => x.agents.some(y => y.key === '*')); return { agent: g.length ? '*' : '', groups: g, rules: g.flatMap(x => x.rules) };
}
export function target(raw) {
  let s = raw.trim(); if (!s) return null; if (s.startsWith('/')) s = 'https://example.com' + s; else if (!/^[a-z][a-z0-9+.-]*:/i.test(s) || /^[\w.-]+:\d/.test(s)) s = 'https://' + s;
  let u; try { u = new URL(s); } catch (e) { return { bad: 'This is not a complete address.' }; } if (!/^https?:$/.test(u.protocol)) return { bad: 'Only http and https addresses are crawled.' };
  u.username = ''; u.password = ''; u.hash = ''; return { url: u.href, host: raw.trim().startsWith('/') ? '' : u.host, origin: u.origin, path: normPath(u.href.slice(u.origin.length).replace(/#$/, '')) };
}
// -> { ok, path, allowed, rule, tie, agent, why }
export function decide(p, crawler, raw) {
  const t = target(raw); if (!t || t.bad) return { ok: false, msg: t ? t.bad : 'Empty line' };
  const r = rulesFor(p, crawler), base = { ok: true, path: t.path, host: t.host, agent: r.agent, rule: null };
  if (t.path === '/robots.txt') return { ...base, allowed: true, why: 'robots.txt itself can always be read.' };
  let a = null, d = null; for (const x of r.rules) { if (!x.pat || !matches(x.pat, t.path)) continue; if (x.allow) { if (!a || x.len > a.len) a = x; } else if (!d || x.len > d.len) d = x; }
  if (!a && !d) return { ...base, allowed: true, why: !r.agent ? (crawler.star === false ? 'No group names this crawler, and it ignores the * group.' : 'No group applies to this crawler.') : 'No rule matches this address.' };
  const allowed = !!a && (!d || a.len >= d.len), rule = allowed ? a : d, lost = allowed ? d : a;
  return { ...base, allowed, rule, lost, why: !lost ? 'This is the only kind of rule that matches.' : a.len === d.len ? `Same length as line ${lost.n}, so Allow wins.` : `Longer, so more specific, than line ${lost.n}.` };
}

const lev = (a, b) => { const d = Array.from({ length: a.length + 1 }, (_, i) => [i]); for (let j = 1; j <= b.length; j++) d[0][j] = j; for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); return d[a.length][b.length]; };
export function validate(text, p = parse(text)) {
  const out = [], add = (level, n, msg) => out.push({ level, n, msg }); if (!text.trim()) return [{ level: 'info', n: 0, msg: 'The file is empty, so every crawler may read every page.' }];
  if (/^\ufeff?\s*<(!doctype|html|\?xml|head)/i.test(text)) return [{ level: 'err', n: 1, msg: 'This is a web page, not a robots.txt file. The address may be redirecting or showing an error page.' }];
  if (p.bom) add('warn', 1, 'The file starts with a hidden byte order mark. Google skips it, but some crawlers misread the first line. Save the file as UTF-8 without BOM.');
  if (p.size > LIMIT) add('err', (p.lines.find(l => l.over) || { n: 0 }).n, `The file is ${Math.round(p.size / 1024).toLocaleString('en-US')} KB. Google reads the first 500 KB and ignores the rest.`);
  for (const l of p.lines) {
    if (!l.body || l.over) continue;
    if (!l.key) { add('err', l.n, /^[a-z-]+\s+\S/i.test(l.body) && FIELDS[l.body.split(/\s/)[0].toLowerCase()] ? `The colon is missing. Write ${l.body.split(/\s/)[0]}: ${l.body.split(/\s+/).slice(1).join(' ')}` : 'This line has no field and colon, such as Disallow: /cart/. Crawlers skip it. Start notes with #.'); continue; }
    if (!FIELDS[l.key]) { const near = TYPO[l.key] || Object.keys(FIELDS).find(k => lev(k, l.key) <= 2); if (OTHER[l.key]) add(OTHER[l.key][0], l.n, OTHER[l.key][1]); else if (near) add('err', l.n, `${l.key} is misspelled. The field is ${near}.`); else add('warn', l.n, `${l.key} is not a known field. Crawlers skip this line.`); continue; }
    if (l.key === 'user-agent') { if (!l.val) add('err', l.n, 'The user agent is empty. Write a crawler name, or * for all crawlers.'); else if (/^mozilla\//i.test(l.val)) add('err', l.n, 'Use the short crawler name, such as Googlebot, not the full browser string.'); else if (/,/.test(l.val)) add('err', l.n, 'One name per line. Put each crawler on its own User-agent line.'); else if (/^.+\*/.test(l.val)) add('warn', l.n, 'The * works alone, not as part of a name.'); }
    if (l.key === 'crawl-delay') { if (!/^\d+(\.\d+)?$/.test(l.val)) add('err', l.n, 'Crawl-delay needs a number of seconds.'); else { add('info', l.n, 'Google ignores Crawl-delay. Bing and Anthropic say they follow it. Yandex, Apple and Amazon do not.'); if (+l.val > 30) add('warn', l.n, `A wait of ${l.val} seconds allows at most ${Math.floor(86400 / l.val).toLocaleString('en-US')} pages a day.`); } if (!p.groups.length || p.groups[0].n > l.n) add('err', l.n, 'Crawl-delay stands before the first User-agent line, so it belongs to no crawler.'); }
    if (l.key === 'sitemap') { if (!l.val) add('err', l.n, 'The sitemap address is empty.'); else if (!/^https?:\/\/[^/\s]+/i.test(l.val)) add('err', l.n, 'The sitemap needs a full address that starts with https://.'); else if (/\s/.test(l.val)) add('err', l.n, 'One sitemap per line, without spaces.'); }
    if (l.key === 'allow' || l.key === 'disallow') {
      if (/^https?:/i.test(l.val)) add('err', l.n, 'Rules take a path, not a full address. Start with the first slash after the domain.'); else if (l.val && !/^[/*]/.test(l.val)) add('err', l.n, `The path must start with /. As written, this matches nothing. Try /${l.val.replace(/^\.\//, '')}`);
      if (/\s/.test(l.val)) add('warn', l.n, 'There is a space inside the path. One rule per line, and write a space in an address as %20.'); if (/.\$./.test(l.val)) add('warn', l.n, '$ means end of address only as the last character. Here it is read as a plain dollar sign.');
      if (/[^*]\*$/.test(l.val)) add('info', l.n, 'The * at the end changes nothing. Rules already match everything that follows.');
    }
  }
  for (const l of p.orphans) add('err', l.n, 'This rule comes before any User-agent line, so no crawler follows it.');
  const seen = new Map();
  for (const g of p.groups) {
    const names = g.agents.map(a => a.name).join(', '); if (!g.rules.length) add('warn', g.n, `The group for ${names || 'this crawler'} has no Allow or Disallow line, so it blocks nothing.`);
    for (const a of g.agents) { if (seen.has(a.key) && seen.get(a.key) !== g) add('info', a.n, `${a.name} already has a group on line ${seen.get(a.key).n}. Crawlers that follow the standard merge them, but one group is easier to read.`); else seen.set(a.key, g); }
    const all = g.rules.find(r => !r.allow && /^\/\*?$/.test(r.path)), star = g.agents.some(a => a.key === '*'), se = g.agents.filter(a => /^(googlebot|bingbot)$/.test(a.key));
    if (all && (star || se.length)) { const open = g.rules.filter(r => r.allow && r.path); add(open.length ? 'warn' : 'err', all.n, `This blocks the whole site for ${star ? 'every crawler without its own group' : se.map(a => a.name).join(' and ')}${open.length ? `, except the ${open.length === 1 ? 'path' : 'paths'} you allow` : ''}. Keep it only for a site that should not be crawled.`); }
    const dup = new Map(); for (const r of g.rules) { const k = r.pat, o = dup.get(k); if (o && r.path) add(o.allow === r.allow ? 'info' : 'warn', r.n, o.allow === r.allow ? `Same rule as line ${o.n}.` : `Line ${o.n} says the opposite for the same path. Allow wins a tie.`); else dup.set(k, r); if (!r.allow && /\.(css|js)\$?$/i.test(r.path)) add('warn', r.n, 'Google needs style and script files to see the page as visitors do. Blocking them can hurt how it is understood.'); }
  }
  const star = p.groups.filter(g => g.agents.some(a => a.key === '*')), named = p.groups.filter(g => !star.includes(g) && g.rules.some(r => !/^\/\*?$/.test(r.path) || r.allow));
  if (star.some(g => g.rules.some(r => !r.allow && r.path)) && named.length) add('info', named[0].n, `${named[0].agents.map(a => a.name).slice(0, 3).join(', ')} follows only its own group. The rules under * do not apply to it, so repeat the ones you need.`);
  if (!p.groups.length && !p.orphans.length) add('info', 0, 'There is no User-agent group, so every crawler may read every page.');
  const rank = { err: 0, warn: 1, info: 2 }; return out.sort((a, b) => rank[a.level] - rank[b.level] || a.n - b.n);
}

// ---- editable model: comments and unknown lines stay where they are ----
export function toModel(text) {
  const m = { lead: [], groups: [], sitemaps: [], tail: [] }; let cur = null, ruled = true, hold = [];
  for (const l of parse(text).lines) {
    if (!l.body) { if (l.comment) hold.push(l.comment); continue; }
    if (l.key === 'user-agent') { if (!cur || ruled) { cur = { before: hold, agents: [], rules: [] }; m.groups.push(cur); hold = []; ruled = false; } else { cur.before.push(...hold); hold = []; } cur.agents.push(l.val); if (l.comment) cur.before.push(l.comment); continue; }
    if (l.key === 'sitemap') { if (hold.length) { (cur ? m.tail : m.lead).push(...hold); hold = []; } m.sitemaps.push(l.val); continue; }
    const to = cur ? cur.rules : m.lead; if (cur) hold.forEach(c => to.push({ t: 'raw', v: c })); else m.lead.push(...hold); hold = [];
    if (!cur) { m.lead.push(l.raw.trim()); continue; } if (l.key === 'allow' || l.key === 'disallow') ruled = true;
    to.push(l.key === 'allow' || l.key === 'disallow' || l.key === 'crawl-delay' ? { t: l.key, v: l.val, c: l.comment } : { t: 'raw', v: l.raw.trim() });
  }
  m.tail.push(...hold); return m;
}
const NAME = { allow: 'Allow', disallow: 'Disallow', 'crawl-delay': 'Crawl-delay' }, one = s => String(s).replace(/[\r\n]+/g, ' ').trim();
export function toText(m) {
  const parts = []; if (m.lead.length) parts.push(m.lead.join('\n'));
  for (const g of m.groups) parts.push([...g.before, ...(g.agents.length ? g.agents : ['']).map(a => 'User-agent: ' + one(a)), ...g.rules.map(r => (r.t === 'raw' ? r.v : `${NAME[r.t]}: ${one(r.v)}`.trim() + (r.c ? ' ' + r.c : '')))].join('\n'));
  const s = [...m.tail, ...m.sitemaps.map(x => 'Sitemap: ' + one(x))]; if (s.length) parts.push(s.join('\n')); return parts.length ? parts.join('\n\n') + '\n' : '';
}

// ---- AI crawlers, from each company's own documentation (December 2026) ----
export const AI = [
  { id: 'train', t: 'Training', d: 'Collects pages that may be used to train AI models. Blocking these does not remove you from search.', bots: [['GPTBot', 'OpenAI'], ['ClaudeBot', 'Anthropic'], ['Google-Extended', 'Google. Controls Gemini training and grounding, not Google Search'], ['Applebot-Extended', 'Apple. Controls training use only'], ['meta-externalagent', 'Meta. Training and product indexing'], ['Amazonbot', 'Amazon. Improves products and may train models'], ['MistralAI-Training', 'Mistral'], ['CCBot', 'Common Crawl, an open archive many models use']] },
  { id: 'search', t: 'Search and answers', d: 'Finds pages to show and link in AI answers. Blocking these can remove your links from those answers.', bots: [['OAI-SearchBot', 'ChatGPT search'], ['Claude-SearchBot', 'Claude search'], ['PerplexityBot', 'Perplexity search'], ['meta-webindexer', 'Meta AI answers'], ['Amzn-SearchBot', 'Alexa and Amazon search'], ['MistralAI-Index', 'Mistral search'], ['DuckAssistBot', 'DuckDuckGo answers']] },
  { id: 'user', t: 'Opened for a person', d: 'Opens a page when someone asks about it. Several companies say these visits may not follow robots.txt.', bots: [['ChatGPT-User', 'OpenAI. May not follow robots.txt'], ['Claude-User', 'Anthropic'], ['Perplexity-User', 'Perplexity. Generally ignores robots.txt'], ['meta-externalfetcher', 'Meta. May bypass robots.txt'], ['Amzn-User', 'Amazon. May not follow every rule'], ['MistralAI-User', 'Mistral']] },
];
const AIALL = new Set(AI.flatMap(g => g.bots.map(b => b[0].toLowerCase()))), full = g => g.rules.filter(r => r.t !== 'raw').length === 1 && g.rules.some(r => r.t === 'disallow' && r.v === '/');
export const aiState = (m, bot) => { const g = m.groups.filter(x => x.agents.some(a => a.toLowerCase() === bot.toLowerCase())); return !g.length ? 'open' : g.every(full) ? 'blocked' : 'own'; };
export function aiSet(m, bots, block) {
  for (const b of bots) { const k = b.toLowerCase(), st = aiState(m, b); if (st === 'own' || (st === 'blocked') === block) continue; if (block) { let g = m.groups.find(x => full(x) && x.agents.length && x.agents.every(a => AIALL.has(a.toLowerCase()))); if (!g) { g = { before: [], agents: [], rules: [{ t: 'disallow', v: '/' }] }; m.groups.push(g); } g.agents.push(b); } else { for (const g of m.groups) if (full(g)) g.agents = g.agents.filter(a => a.toLowerCase() !== k); m.groups = m.groups.filter(g => g.agents.length); } }
  return m;
}
const G = (agents, rules) => 'User-agent: ' + agents + '\n' + rules.map(r => (r[0] === '+' ? 'Allow: ' + r.slice(1) : 'Disallow: ' + r)).join('\n') + '\n';
export const PRESETS = [
  { v: 'open', t: 'Allow everything', text: G('*', ['']), d: 'Every crawler may read every page.' },
  { v: 'store', t: 'Online store', text: G('*', ['/cart', '/checkout', '/account', '/search', '/*?*sort=', '/*?*filter=']), d: 'Keeps crawlers out of the cart, checkout, account, search and sorted lists. Change the paths to match your store.' },
  { v: 'wp', t: 'WordPress', text: G('*', ['/wp-admin/', '+/wp-admin/admin-ajax.php']), d: 'The same rules WordPress creates by itself.' },
  { v: 'woo', t: 'WooCommerce', text: G('*', ['/wp-admin/', '+/wp-admin/admin-ajax.php', '/cart/', '/checkout/', '/my-account/', '/*?*add-to-cart=', '/*?*orderby=']), d: 'WordPress rules, plus the default WooCommerce pages and links that add to the cart.' },
  { v: 'magento', t: 'Magento', text: G('*', ['/checkout/', '/customer/', '/catalogsearch/', '/catalog/product_compare/', '/wishlist/', '/*?*product_list_order=', '/*?*product_list_limit=']), d: 'Checkout, customer area, search results, compare lists and sorted lists.' },
  { v: 'drupal', t: 'Drupal', text: G('*', ['/admin/', '/comment/reply/', '/filter/tips', '/node/add/', '/search/', '/user/register', '/user/password', '/user/login', '/user/logout']), d: 'The main admin, search and user pages. Drupal ships a longer file with its core.' },
  { v: 'joomla', t: 'Joomla', text: G('*', ['/administrator/', '/api/', '/bin/', '/cache/', '/cli/', '/components/', '/includes/', '/installation/', '/language/', '/layouts/', '/libraries/', '/logs/', '/modules/', '/plugins/', '/tmp/']), d: 'The folders in the file that comes with Joomla.' },
  { v: 'next', t: 'Web app', text: G('*', ['/api/', '/dashboard/', '/login']), d: 'API routes and signed-in pages. Leave script files open so pages can be drawn.' },
  { v: 'closed', t: 'Block everything', text: G('*', ['/']), d: 'For a test site. A password protects it better, because blocked pages can still be listed by address.' },
];
