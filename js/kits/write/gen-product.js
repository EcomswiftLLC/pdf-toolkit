// Turns product facts into a title, bullets, description, search text, alt text, tags and search terms for each marketplace. No DOM.
import { clean, noEnd, lc, cap, kind, toDo, unThird, thirdWord, isClause, isPlural, isMass, withDet, agree, plural, singular, head, titleCase, list, items, uniq, sent, gap, plainGaps, fitParts, shorten, len, esc, words, VERBS } from './gen-lang.js';

// Checked on 25 December 2026. src = where the figure comes from. No figure is shown where the marketplace does not publish one.
export const MARKETS = {
  shopify: { t: 'Shopify', title: { soft: 70 }, seoT: { max: 70, soft: 60 }, seoD: { max: 160 }, alt: { max: 512, soft: 125 }, html: true,
    note: 'Shopify takes up to 70 characters for a page title and suggests about 160 for the description. Alt text can be 512 characters, and Shopify recommends 125 or fewer.', src: 'https://help.shopify.com/en/manual/promoting-marketing/seo/adding-keywords' },
  amazon: { t: 'Amazon', title: { max: 75 }, hi: { max: 125 }, bullet: { max: 255, min: 10 }, terms: { max: 249 }, html: false,
    note: 'Since July 27, 2026, Amazon asks for titles of 75 characters or fewer in every category except media, with 125 more in Item highlights. Bullets run from 10 to 255 characters, at least three of them.', src: 'https://sellercentral.amazon.com/seller-forums/discussions/t/145b6d0f-999c-4555-896c-c694bda2e470' },
  etsy: { t: 'Etsy', title: { max: 140 }, alt: { max: 250 }, tag: { max: 20, n: 13 }, html: false,
    note: 'Etsy takes 140 characters in a title and suggests fewer than 15 words. You get 13 tags of up to 20 characters each, and 250 characters of alt text per photo.', src: 'https://help.etsy.com/hc/en-us/articles/115015628707-How-to-Create-a-Listing' },
  ebay: { t: 'eBay', title: { max: 80 }, sub: { max: 55 }, desc: { max: 500000 }, html: true,
    note: 'eBay takes 80 characters in a title and 55 in a subtitle, which costs extra. Phones show about the first 800 characters of the description.', src: 'https://developer.ebay.com/api-docs/user-guides/static/trading-user-guide/listing-title.html' },
  woo: { t: 'WooCommerce', title: { soft: 70 }, seoT: { soft: 60 }, seoD: { soft: 155 }, alt: { soft: 125 }, html: true,
    note: 'WooCommerce sets no length limits for these fields. The figures here are common display lengths. An SEO plugin adds the search title and description fields.', src: 'https://woocommerce.com/document/managing-products/' },
};
export const TONES = [{ v: 'plain', t: 'Plain' }, { v: 'warm', t: 'Warm' }, { v: 'refined', t: 'Refined' }, { v: 'lively', t: 'Lively' }];

const ADJ_END = /(?:(?<!c|t|veget|st)able|ible|proof|resistant|weight|friendly|safe|free|less|repellent)$/i, ADJ_ONE = /^(?:soft|light|heavy|durable|compact|quiet|warm|cool|dry|thick|thin|vegan|organic|handmade|cordless|wireless|insulated|padded|lined|quilted|flexible|sturdy|slim|foldable|odorless|(?:\w+-)*(?!(?:bed|seed|speed|feed|weed|breed|reed|deed)$)\w+ed)$/i,
  QUAL = /^(?:rich|deep|lasting|long|longer|great|good|better|bright|clear|crisp|clean|fresh|smooth|even|steady|strong|full|true|natural|pure|total|real|instant|fast|faster|quick|quiet|quieter|soft|softer|low|high|higher|lower|extra|maximum|minimal|everyday|daily|year-round|all-day|all-night|hands-free|double|triple|two|three|four|five|both|\w+(?:ful|ous|ive|less))\s/i;
const PART = /^(?:[a-z]+-)?(?:\w+ed|made|cut|sewn|woven|built|cast|hand-?made|sewn|bound|spun|knit|ground|grown)\s+(?:in|from|of|by|with|without|for|to|on|at|every|each|twice|once|fresh|daily|weekly|locally|after|before)\b/i;
const DOES = new Set('dries fits folds holds weighs keeps gets comes works runs lasts charges packs stands includes has uses needs opens closes stays resists repels absorbs stretches makes turns connects converts attaches slides cleans cools heats warms softens reduces removes protects prevents helps lets gives goes sits hangs adjusts rolls stores cuts washes measures takes saves feels looks reaches rotates swivels tilts recharges brews blends mixes grinds'.split(' '));
const isAdj = l => { const ws = l.split(' '); return PART.test(l) || (ws.length > 2 && ADJ_END.test(ws[0]) && /^(?:to|up|down|for|in|on|against|from|with|at|by)$/i.test(ws[1])) || (ws.length === 1 && ADJ_ONE.test(l)) || (ws.length <= 3 && ADJ_END.test(ws[ws.length - 1])) || /^(?:\w+ed|\w+able|soft|light|warm|thin|slim|compact|sturdy|quiet) (?:and|but) (?:\w+ed|\w+able|soft|light|warm|thin|slim|compact|sturdy|quiet|lightweight)$/i.test(l) || /^(?:safe|easy|gentle|soft|suitable|ready|quick|simple) (?:for|to|on)\s/i.test(l); };
const theirs = s => s.replace(/\btheir\b/gi, 'your').replace(/\bthey can\b/gi, 'you can').replace(/\bthemselves\b/gi, 'yourself').replace(/\bthey\b/gi, 'you');
// -> { k: 'can' | 'third' | 'clause' | 'thing' | '', t }
export function benefit(raw) {
  let t = noEnd(raw); if (!t) return { k: '', t: '' };
  const lead = /^(?:so\s+)?(?:that\s+)?(?:(?:the\s+)?(?:customers?|buyers?|people|users?|shoppers?)|they|you|he|she|we|i)\s+(?:can|could|will be able to|are able to|is able to)\s+/i;
  if (lead.test(t)) return { k: 'can', t: theirs(lc(t.replace(lead, ''))) };
  t = theirs(t.replace(/^(?:so that|so|which means|meaning|because)\s+/i, '')); t = lc(t.replace(/^(?:that|which|it|they|this)\s+(?=\w+s\b)/i, m => (unThird(t.slice(m.length).split(' ')[0]) ? '' : m)));
  t = t.replace(/^to\s+/i, '');
  if (/^(?:will|won't|can't|cannot|does|doesn't|is|isn't|has)\s\w/i.test(t)) return { k: 'third', t };
  if (/^(?:even|both|all|every|each) .+ (?:can|will|is|are|stays?|fits?)\s/i.test(t)) return { k: 'clause', t };
  if (/^hold up\b/i.test(t)) return { k: 'third', t: t.replace(/^hold/i, 'holds') };
  if (/^(?:warm|dry|cool|clean|cold|hot|fresh|soft|smooth) (?:feet|hands|ears|toes|fingers|skin|hair|clothes|coffee|drinks|water|food|air|sheets)\b/i.test(t) || /^(?:two|three|four|five|\d+) [\w-]+ in one$/i.test(t) || (QUAL.test(t) && !isClause(t) && !VERBS.has(t.split(' ')[0].toLowerCase()) && !/^(?:easy|safe|gentle|soft|quick|quiet|good|great) (?:to|for|on|enough)\b/i.test(t))) return { k: 'thing', t };
  if (isClause(t) || /^[a-z][\w-]*(?: [a-z][\w-]*)? (?:stays?|are|is|lasts?|feels?|looks?|will|can|won't|don't|doesn't|does not|do not|never|always)\s/i.test(t) && !VERBS.has(t.split(' ')[0].toLowerCase()) || /^drinks? (?:stays?|is|are|lasts?|will)\b/i.test(t) || /^(?:you|your|nothing|everything|no one|everyone|there)\b/i.test(t)) return { k: 'clause', t };
  if (/^(?:gentle|easy|safe|kind|soft|simple|quick|light|small|ready|good|great|suitable|perfect|ideal|quiet)\b(?! \w+ (?:is|are))/i.test(t) || (isAdj(t) && !VERBS.has(t.split(' ')[0].toLowerCase()))) return { k: 'adj', t };
  if (/^last\b/i.test(t)) return { k: 'third', t: t.replace(/^last/i, 'lasts') };
  const k = kind(t), w = t.split(' ')[0].toLowerCase(), obj = /^\w+ you\b(?! can)/i.test(t);
  if (k === 'third' || (unThird(w) && !VERBS.has(w) && t.includes(' '))) return { k: 'third', t };
  if (k === 'do') return obj && /^(?:keep|help|let|give|protect|save|make|hold|support|remind|show|bring)$/.test(w) ? { k: 'third', t: thirdWord(w) + t.slice(w.length) } : { k: 'can', t };
  if (k === 'doing') return { k: 'can', t: toDo(t) };
  if (unThird(w) && t.includes(' ') && DOES.has(w)) return { k: 'third', t };
  // the field asks "so the customer can ...", so anything that does not look like a thing is an action
  return /^(?:a|an|the|more|less|fewer|better|extra|no|all|zero|\d+)\s/i.test(t) || !t.includes(' ') || isMass(t) ? { k: 'thing', t } : { k: 'can', t };
}
export function feature(raw) {
  let t = noEnd(raw); if (!t) return null; const m = t.match(/^(?:it|they|this|these)\s+(?:is|are)\s+(?=\S)/i); if (m && !/^(?:a|an|the)\s/i.test(t.slice(m[0].length))) return { k: 'adj', t: lc(t.slice(m[0].length)) };
  if (/^\S.* included$/i.test(t) && !/\b(?:is|are) included$/i.test(t)) return { k: 'third', t: 'comes with ' + withDet(lc(t.replace(/ included$/i, ''))) };
  t = t.replace(/^(?:it|they)\s+/i, ''); const l = lc(t), w = l.split(' ')[0].toLowerCase(), had = t !== noEnd(raw);
  if (/^(?:this|these|you|we|your|our)\s/i.test(t) && isClause(t)) return { k: 'clause', t: l };
  if (had) return { k: 'third', t: VERBS.has(w) && !unThird(w) ? l.replace(/^\S+/, thirdWord(w)) : l };
  if (isAdj(l) && !(isPlural(l) && !PART.test(l))) return { k: 'adj', t: l };
  if (DOES.has(w) && l.includes(' ')) return { k: 'third', t: l };
  return { k: 'thing', t: l };
}
const you = t => (/^(?:never|always|no longer|don't|won't|do not)\b/i.test(t) ? `you ${t}` : `you can ${t}`);
const un3 = (t, pl) => (pl ? t.replace(/^\w+/, w => (w.toLowerCase() === 'has' ? 'have' : w.toLowerCase() === 'is' ? 'are' : unThird(w) || (DOES.has(w.toLowerCase()) ? w.replace(/(?<=[sxz]|ch|sh)es$|s$/, '') : w))) : t);

function facts(p) {
  const name = noEnd(p.name), type = noEnd(p.type), brand = noEnd(p.brand);
  const hw = type ? singular(head(type).w).toLowerCase() : '', inName = !type || name.toLowerCase().split(/[^\p{L}\p{N}]+/u).some(w => w === hw || singular(w) === hw);
  const nameNoBrand = brand && name.toLowerCase().startsWith(brand.toLowerCase() + ' ') ? name.slice(brand.length + 1) : name;
  const force = p.form && p.form !== 'auto' ? p.form : isPlural(type || name) ? 'pl' : isMass(type || name) ? 'mass' : 'sg';
  const a = agree(type || name, force), proper = /\s\S*[A-Z]/.test(name) || /^\S*[A-Z]\S*$/.test(name) && !inName || (/^[A-Z]/.test(name) && type && !inName);
  const base = [nameNoBrand, inName ? '' : proper ? titleCase(type) : type].filter(Boolean).join(' ');
  return { name, type, brand, force, a, proper, inName, nameNoBrand, base, mat: lc(noEnd(p.material)).replace(/^(?:made (?:from|of|with)|in)\s+/i, ''), colors: items(p.colors).map(noEnd), sizes: items(p.sizes).map(noEnd), aud: noEnd(p.audience).replace(/^for\s+/i, ''), uses: items(p.uses).map(x => lc(noEnd(x)).replace(/^for\s+/i, '')), care: noEnd(p.care), inbox: noEnd(p.inbox), made: noEnd(p.made).replace(/^(?:made )?in\s+/i, ''), scene: noEnd(p.scene), keys: items(p.keywords).map(noEnd), brandIn: !!brand && name.toLowerCase().includes(brand.toLowerCase()) };
}
const audText = a => (!a ? '' : /^(?:anyone|everyone|people|the|my|your|our|a|an)\b/i.test(a) ? lc(a) : lc(plural(a)));
const colorN = c => (c.length > 4 ? `${c.length} colors` : list(c.map(x => lc(x)), 'or'));

const withOr = t => (/^(?:less|fewer|more)\b/i.test(t) ? ` for ${t}` : `, with ${t}`);
const featQ = (f, i) => gap('f' + i, `What does ${agree(f.t).p && f.k === 'thing' ? 'this' : 'this'} let the customer do?`);
// full sentence for the description. n rotates the wording so that no two in a row start the same way
export function featureSentence(raw, b, a, n, i) {
  const f = feature(raw); if (!f) return ''; const pl = a.p, B = benefit(b), fp = f.k === 'thing' && isPlural(f.t), det = f.k === 'thing' ? withDet(f.t) : f.t;
  const never = B.k === 'can' && !/^you can /.test(you(B.t)), join = f.k === 'clause' ? 0 : 1;
  const tail = B.k === 'can' ? `, so ${you(B.t)}` : B.k === 'clause' ? `, so ${B.t}` : B.k === 'third' ? (join ? ` and ${un3(B.t, pl)}` : `, which ${B.t}`) : B.k === 'adj' ? (join ? ` and ${a.is} ${B.t}` : `, which is ${B.t}`) : B.k === 'thing' ? withOr(B.t) : `, so you can ${featQ(f, i)}`, none = f.k === 'thing' && /^(?:no|zero)\s/i.test(f.t);
  if (f.k === 'clause') return cap(f.t) + tail + '.';
  if (f.k === 'third') return `${a.It} ${un3(f.t, pl)}${tail}.`;
  if (f.k === 'adj') return `${a.It} ${a.is} ${f.t}${tail}.`;
  if (B.k === 'can') return [`${a.It} ${a.has} ${det}, so ${you(B.t)}.`, `With ${det}, ${you(B.t)}.`, never ? `With ${det}, ${you(B.t)}.` : `${cap(det)} ${fp ? 'let' : 'lets'} you ${B.t}.`, `Thanks to ${det}, ${you(B.t)}.`][none ? 0 : n % 4];
  if (none && B.k === 'third') return `${a.It} ${a.has} ${det}, so ${lc(a.It)} ${un3(B.t, pl)}.`;
  if (none && B.k === 'adj') return `${a.It} ${a.has} ${det}, so ${lc(a.It)} ${a.is} ${B.t}.`;
  if (B.k === 'adj') return `${a.It} ${a.has} ${det} that ${fp ? 'are' : 'is'} ${B.t}.`;
  if (B.k === 'third') return n % 2 ? `${a.It} ${a.has} ${det} that ${un3(B.t, fp)}.` : `${cap(det)} ${un3(B.t, fp)}.`;
  if (B.k === 'clause') return n % 2 ? `With ${det}, ${B.t}.` : `${a.It} ${a.has} ${det}, so ${B.t}.`;
  if (B.k === 'thing') return n % 2 ? `With ${det}, you get ${B.t}.` : `${a.It} ${a.has} ${det} for ${B.t}.`;
  return `${a.It} ${a.has} ${det}, so you can ${featQ(f, i)}.`;
}
export function featureBullet(raw, b, style, i) {
  const f = feature(raw); if (!f) return ''; const B = benefit(b), t = cap(f.t), fp = f.k === 'thing' && isPlural(f.t);
  if (style === 'amazon') return `${t}: ${B.k ? (B.k === 'third' ? un3(B.t, fp).replace(/^is /, '') : B.t) : featQ(f, i)}`;
  if (/^(?:no|zero)\s/i.test(f.t) && f.k === 'thing' && (B.k === 'third' || B.k === 'adj' || B.k === 'can')) return `${t}: ${B.t}`;
  return t + (B.k === 'can' ? `, so ${you(B.t)}` : B.k === 'adj' ? (f.k === 'thing' ? ` that ${fp ? 'are' : 'is'} ${B.t}` : ` and ${B.t}`) : B.k === 'clause' ? `, so ${B.t}` : B.k === 'third' ? (f.k === 'thing' ? ` that ${un3(B.t, fp)}` : f.k === 'clause' ? `, which ${B.t}` : ` and ${B.t}`) : B.k === 'thing' ? (f.k === 'thing' ? ` for ${B.t}` : withOr(B.t)) : `, so you can ${featQ(f, i)}`);
}

function opening(x, tone) {
  const { a } = x, isGen = !x.proper, whole = a.p && !x.inName && x.proper && !isPlural(x.name), nm = (whole ? `${x.name} ${lc(x.type)}` : x.name) || gap('name', 'What is the product called?');
  const the = !x.name ? nm : isGen ? `${a.This} ${lc(nm)}` : `${/^(?:the|a|an|my|our|your)\s|:/i.test(nm) || (x.brandIn && nm.toLowerCase() === x.brand.toLowerCase()) ? '' : 'The '}${nm}`, The = x.name ? cap(the) : the;
  const mat = x.mat ? `made ${FOOD.test(head(x.type || x.name).w) ? 'with' : 'from'} ${x.mat}` : '', aud = audText(x.aud), s = [];
  const what = !x.inName && !whole ? withDet(lc(x.type), x.force) : '';
  if (what) {
    const w = [what, mat].filter(Boolean).join(' ');
    s.push(isGen ? `${The} ${a.is} ${w}.` : tone === 'warm' ? `Meet ${the.replace(/^The /, 'the ')}, ${w}.` : tone === 'lively' ? `Say hello to ${the.replace(/^The /, 'the ')}, ${w}.` : tone === 'refined' ? `${The} ${a.is} ${w}.` : `${The} ${a.is} ${w}.`);
  } else if (mat) s.push(tone === 'warm' && !isGen ? `Meet ${the.replace(/^The /, 'the ')}, ${mat}.` : tone === 'lively' && !isGen ? `Say hello to ${the.replace(/^The /, 'the ')}, ${mat}.` : `${The} ${a.is} ${mat}.`);
  else if (aud) { s.push(`${The} ${a.is} made for ${aud}.`); return s; }
  else s.push(`${The}${isGen ? '' : ''} ${a.is} ${gap('type', 'What kind of product is it?')}.`);
  if (aud) s.push({ plain: `${a.It} ${a.is} made for ${aud}.`, warm: `${a.It} ${a.is} a good match for ${aud}.`, refined: `Designed with ${aud} in mind.`, lively: `${cap(aud)}, ${a.p ? 'these are' : 'this one is'} for you.` }[tone]);
  if (a.p && aud && tone === 'warm') s[s.length - 1] = `They are a good match for ${aud}.`;
  if (tone === 'refined' && aud) s[s.length - 1] = `${a.It} ${a.is} designed with ${aud} in mind.`;
  return s;
}
const useLine = (x, tone) => (!x.uses.length ? '' : { plain: `Use ${x.a.them} for ${list(x.uses)}.`, warm: `${x.a.It} ${x.a.p ? 'work' : 'works'} well for ${list(x.uses)}.`, refined: `${x.a.It} ${x.a.is} suited to ${list(x.uses)}.`, lively: `Ready for ${list(x.uses, 'or')}? So ${x.a.is} ${x.a.it}.` }[tone]);
// comma list, but "for ..." reads on without a comma
const joinT = (parts, max, sep = ', ') => { let o = ''; for (const p of parts.filter(Boolean)) { const n = o ? o + (/^for\s/i.test(p) ? ' ' : sep) + p : p; if (len(n) <= max) o = n; else if (!o) o = shorten(n, max); } return o; };
const FOOD = /^(?:coffee|tea|honey|chocolate|sauce|jam|spice|seasoning|granola|snack|cookie|candy|bread|cake|flour|oil|vinegar|juice|wine|beer|syrup|matcha|soap|shampoo|conditioner|lotion|serum|cream|balm|perfume|cologne|scrub|deodorant|sunscreen|toothpaste|supplement|vitamin|powder|treat|food|kibble|jerky|cereal|pasta|rice|salsa)s?$/i;

// chosen: { pick, title, bullets } = the title version in use, or the words the seller typed instead. Item highlights and search terms avoid repeating them.
export function build(p, market, tone = 'plain', chosen = {}) {
  const M = MARKETS[market], x = facts(p), { a } = x, feats = (p.features || []).filter(f => clean(f.f));
  const G = (k, q) => gap(k, q), base = x.base || G('name', 'What is the product called?');
  // ---- titles, most useful facts first ----
  const one = x.colors.length === 1 ? x.colors[0] : '', oneS = x.sizes.length === 1 ? x.sizes[0] : '', matS = x.mat && !base.toLowerCase().includes(x.mat.toLowerCase()) ? x.mat.replace(/^\d+% (?=\w+$)/, '').split(/\s+with\s+/)[0] : '', aud = audText(x.aud);
  const tc = s => titleCase(s), okAmz = s => s.replace(/[!$?_{}^\u00AC\u00A6]/g, '').replace(/\s+/g, ' ').trim(), withBrand = x.brand && !x.brandIn ? `${x.brand} ${base}` : x.brandIn ? x.name + (x.inName ? '' : ' ' + tc(x.type)) : base;
  let titles;
  if (market === 'amazon') titles = [[withBrand, matS, one, oneS], [withBrand, aud && 'for ' + aud, one, oneS], [withBrand, x.uses[0] && 'for ' + x.uses[0], matS, one]].map(t => okAmz(tc(joinT(t, 75))));
  else if (market === 'ebay') titles = [[withBrand, matS, one, oneS], [withBrand, one, oneS, aud && 'for ' + aud], [base, matS, one, x.brand && !x.brandIn ? x.brand : '']].map(t => tc(joinT(t.map(v => v && v.replace(/,/g, '')), 80, ' ')));
  else if (market === 'etsy') { const few = t => { const o = [t[0].split(' ').slice(0, 14).join(' ')]; for (const v of t.slice(1).filter(Boolean)) if (words(joinT([...o, v], 140)) < 15) o.push(v); return joinT(o, 140); }; titles = [[base, aud && 'for ' + aud, matS, one], [base, x.uses[0] && 'for ' + x.uses[0], matS, x.made && 'made in ' + x.made, oneS], [base, matS, one, oneS]].map(t => tc(few(t))); }
  else titles = [[base], [base, matS], [base, aud && 'for ' + aud]].map(t => tc(joinT(t, 200)));
  titles = uniq(titles.filter(Boolean));
  // ---- bullets ----
  const fact = [['Material', x.mat], [x.sizes.length > 1 ? 'Sizes' : 'Size', x.sizes.join(', ')], [x.colors.length > 1 ? 'Colors' : 'Color', x.colors.map(c => lc(c)).join(', ')], ['Care', lc(x.care)], ['In the box', lc(x.inbox)], ['Made in', x.made]].filter(f => f[1]);
  let bullets = feats.map((f, i) => featureBullet(f.f, f.b, market, i));
  if (market === 'amazon') bullets = [...bullets, ...fact.map(([k, v]) => `${k}: ${v}`)].slice(0, 5).map(b => b.replace(/[\u2122\u00AE\u00A9~]/g, ''));
  if (!bullets.length && market !== 'amazon') bullets = fact.map(([k, v]) => `${k}: ${v}`);
  while (bullets.length < (market === 'amazon' ? 3 : 1)) { const n = bullets.length; bullets.push(gap('feat', ['What is the first thing a customer would notice about it?', 'What does it do better than the one they have now?', 'What question do customers ask most, and what is the answer?'][n])); }
  // ---- description ----
  const open = opening(x, tone), use = useLine(x, tone), off = { plain: 0, warm: 2, refined: 1, lively: 3 }[tone];
  const fs = feats.map((f, i) => featureSentence(f.f, f.b, a, i + off, i)), P = [open.join(' ')], half = fs.length > 3 ? Math.ceil(fs.length / 2) : fs.length;
  if (fs.length) P.push(fs.slice(0, half).join(' ')); if (fs.length > half) P.push(fs.slice(half).join(' ')); if (use) P.push(use);
  if (!fs.length) P.push(gap('feat', 'What does it do for the customer? Add at least one feature.'));
  const food = FOOD.test(head(x.type || x.name).w), factL = fact.map(f => (f[0] === 'Material' && food ? ['Ingredients', f[1]] : f)); if (!x.mat) factL.unshift(food ? ['Ingredients', gap('material', `What ${a.is} in ${a.it}?`)] : ['Material', gap('material', `What ${a.is} ${a.it} made of?`)]); if (!x.sizes.length) factL.push(['Size', gap('sizes', `How big ${a.is} ${a.it}?`)]); if (!x.care && !food) factL.push(['Care', gap('care', `How should ${a.it} be cleaned or cared for?`)]);
  const descText = [...P, 'Details', factL.map(([k, v]) => `\u2022 ${k}: ${cap(v)}`).join('\n')].join('\n\n');
  const E = s => esc(s), descHtml = P.map(t => `<p>${E(t)}</p>`).join('\n') + '\n<h3>Details</h3>\n<ul>\n' + factL.map(([k, v]) => `  <li><strong>${E(k)}:</strong> ${E(cap(v))}</li>`).join('\n') + '\n</ul>';
  // ---- search listing ----
  const seoParts = [[base, matS, x.brand && !x.brandIn ? '| ' + x.brand : ''], [base, x.brand && !x.brandIn ? '| ' + x.brand : ''], [base, matS], [base]].map(t => tc(t.filter(Boolean).join(', ').replace(/, \|/g, ' |')));
  const seoT = seoParts.find(t => len(t) <= 60) || shorten(seoParts[3], 60);
  const dMax = M.seoD ? M.seoD.max || M.seoD.soft : 155; let seoD = len(open[0]) > dMax ? shorten(cap(base), 90) + '.' : '';
  for (const s of [open[0], ...fs.filter(s => !/\uE000/.test(s)), x.colors.length > 1 ? `Choose ${colorN(x.colors)}.` : '', x.sizes.length > 1 && x.sizes.length < 7 ? `Sizes: ${x.sizes.join(', ')}.` : '', open[1]].filter(Boolean)) { const n = seoD ? seoD + ' ' + s : s; if (len(n) <= dMax) seoD = n; } if (!seoD) seoD = open[0];
  const sc = lc(x.scene), alt = x.scene ? cap(base + (one ? ` in ${lc(one)}` : '')) + (/^(?:on|in|at|by|with|over|under|next|beside|from|against|held|worn|folded|hanging|standing|sitting|lying|being|seen|shown|and|placed|open|closed|laid|rolled|stacked|filled|draped|\w+ing\b)/i.test(sc) ? ' ' : ', ') + sc : cap(base) + ' ' + gap('scene', 'What does the main photo show?');
  const out = { titles, bullets, descText, descHtml, seoT, seoD, alt, facts: x };
  const wordsOf = s => new Set(String(s).replace(/\uE000[^\uE002]*\uE002/g, ' ').toLowerCase().match(/[\p{L}\p{N}]+/gu)), title = chosen.title ?? titles[chosen.pick || 0] ?? titles[0], inTitle = wordsOf(title), said = s => [...wordsOf(s)].filter(w => !/^(?:for|and|the|a|an|of|with|to|in|on|at|who)$/.test(w)).every(w => inTitle.has(w)), fresh = l => l.filter(s => !said(s));
  if (M.hi) { const us = fresh(x.uses).slice(0, 2), cs = x.colors.length > 1 ? fresh(x.colors) : []; out.highlights = cap(fitParts([matS && !said(matS) && matS, ...fresh(feats.map(f => feature(f.f)).filter(f => f && f.k !== 'clause').map(f => f.t)), aud && !said(aud) && 'for ' + aud, us.length && 'for ' + list(us), cs.length && (x.colors.length > 4 ? colorN(x.colors) : cs.map(c => lc(c)).join(', '))].filter(v => v && !/\uE000/.test(v)), 125, ', ')) || gap('material', 'Which material, use or feature helps shoppers compare it?'); }
  if (M.terms) { const seen = wordsOf([title, x.brand, chosen.bullets ?? bullets.join(' ')].join(' ')); let t = ''; for (const w of uniq([...x.keys, ...x.uses, aud, ...x.colors].join(' ').toLowerCase().match(/[\p{L}\p{N}-]+/gu) || [])) { if (w.split('-').every(y => !y || seen.has(y)) || /^(?:for|and|the|a|an|of|with|to|in|who|best|cheap|new|sale|free|or|on|at)$/.test(w)) continue; const n = t ? t + ' ' + w : w; if (new TextEncoder().encode(n).length < 250) t = n; } out.terms = t; }
  if (M.tag) {
    const h1 = head(x.type || x.name).w.toLowerCase(), ty = lc(x.type || x.name).toLowerCase(), m1 = x.mat.replace(/\d+%\s*/g, '').split(/\s*(?:,|\band\b|\bwith\b)\s*/)[0].toLowerCase();
    out.tags = uniq([ty, m1 && !ty.includes(m1) && `${m1} ${h1}`, m1 && !ty.includes(m1) && `${m1} ${ty}`, ...x.keys.map(k => k.toLowerCase()), ...x.colors.slice(0, 3).map(c => `${c.toLowerCase()} ${h1}`), ...x.uses.map(u => `${singular(u).toLowerCase()} ${h1}`), aud && `${h1} for ${aud.toLowerCase()}`, aud && aud.split(' ').length < 3 && `${singular(aud).toLowerCase()} ${h1}`, ...feats.map(f => feature(f.f)).filter(f => f && f.k !== 'clause' && f.k !== 'third' && !PART.test(f.t) && f.t.split(' ').length < 4).map(f => f.t.toLowerCase()), x.name.toLowerCase()].filter(Boolean).map(t => t.replace(/[^\p{L}\p{N}\s'-]/gu, ' ').replace(/\s+/g, ' ').trim()).filter(t => t && t.length <= 20)).slice(0, 13); }
  if (M.sub) out.subtitle = cap(fitParts([matS && cap(matS), ...feats.map(f => feature(f.f)).filter(f => f && f.k !== 'clause').map(f => f.t)].filter(Boolean), 55, ', '));
  if (market === 'woo') out.short = [open.join(' '), fs[0]].filter(Boolean).join(' ');
  return out;
}

// ---- wording that marketplaces restrict or that needs proof ----
const FLAGS = [
  [/\b(?:best[- ]?sell(?:er|ing)|number one|no\. ?1|top[- ]rated|best)\b|#\s?1\b/i, 'claims to be the leading choice. Marketplaces often remove claims like this, so describe what it does instead'],
  [/\bguarantee[ds]?\b|\b(?:full|100%) refund\b|\bmoney[- ]back\b/i, 'promises a refund or outcome. Amazon does not allow this in bullets'],
  [/\b(?:eco[- ]?friendly|environmentally friendly|sustainable|biodegradable|compostable|green)\b(?!\s+(?:tea|color|glass|ceramic|cotton|wool|linen|mug|and|or))/i, 'is an environmental claim. Say exactly what is recycled, certified or compostable'],
  [/\b(?:anti-?bacterial|anti-?microbial|cures?|heals?|treats?|kills? (?:germs|bacteria)|prevents? (?:disease|illness)|fda[- ]approved)\b/i, 'is a health or germ claim. It may need approval or proof'],
  [/\b(?:free shipping|on sale|\d+% off|discount|limited time)\b/i, 'is an offer. Keep offers out of titles and bullets, because they date quickly and marketplaces restrict them'],
  [/\b(?:non-?toxic|chemical[- ]free|hypoallergenic|bpa[- ]free|made in (?:the )?usa)\b/i, 'needs proof you can show if asked'],
];
export function productFlags(p) { const t = [p.name, p.material, p.audience, p.uses, ...(p.features || []).flatMap(f => [f.f, f.b])].filter(Boolean).join(' \n '), out = []; for (const [re, why] of FLAGS) { const m = t.match(re); if (m) out.push(`"${m[0]}" ${why}.`); } return out; }

// Leaves out whatever still needs an answer, so nothing in square brackets can reach a live listing.
export const withoutGaps = t => { const G = '\uE000[^\uE002]*\uE002', x = String(t).replace(new RegExp(`,? so you can ${G}`, 'g'), '').replace(new RegExp(`^\\s*<li>.*${G}.*</li>\\n?`, 'gm'), '').replace(new RegExp(`^\u2022 .*${G}.*\\n?`, 'gm'), '').replace(new RegExp(`[^.!?\\n>]*${G}[^.!?\\n<]*[.!?]?`, 'g'), m => (/ $|^\S.*[a-z] \uE000/i.test(m) && !/[.!?]$/.test(m) && !/\b(?:is|are)\s*\uE000/.test(m) ? m.replace(new RegExp(G, 'g'), '').trimEnd() : '')).replace(/<p>\s*<\/p>\n?/g, '').replace(/<h3>Details<\/h3>\n<ul>\s*<\/ul>/, ''); return x.replace(/\n\nDetails\s*$/, '').replace(/\n{3,}/g, '\n\n').trim(); };

// ---- bulk: which column is what ----
export const COLUMNS = [['name', 'Product name', /^(?:product[ _]?)?(?:name|title)$|^item[ _]?name$/i], ['brand', 'Brand', /brand|vendor|manufacturer/i], ['type', 'Kind of product', /type|category|kind/i], ['material', 'Material', /material|fabric|made (?:of|from)|composition/i], ['colors', 'Colors', /colou?r/i], ['sizes', 'Sizes', /size|dimension/i], ['features', 'Features', /feature|bullet|highlight/i], ['audience', 'Audience', /audience|customer|for whom|target/i], ['uses', 'Uses', /^uses?$|occasion|use case/i], ['care', 'Care', /care|clean|wash/i], ['inbox', 'In the box', /in the box|include|contents/i], ['made', 'Made in', /made in|origin|country/i], ['keywords', 'Other search words', /keyword|search|tags?/i], ['scene', 'Main photo shows', /photo|image alt|alt text|scene/i]];
export const guessColumns = headers => { const used = new Set(), m = {}; for (const [k, , re] of COLUMNS) { const hit = headers.find(x => !used.has(x) && re.test(x.trim())); m[k] = hit || ''; if (hit) used.add(hit); } return m; };
// "feature > benefit; feature > benefit"
export const parseFeatures = s => clean(String(s || '').replace(/\r?\n/g, ';')).split(/\s*[;|]\s*/).filter(Boolean).map(x => { const [f, ...b] = x.split(/\s*(?:>|=>)\s*/); return { f, b: b.join(' ') }; });
export const SAMPLE_CSV = [['Product name', 'Brand', 'Kind of product', 'Material', 'Colors', 'Sizes', 'Features', 'Audience', 'Care', 'Main photo shows'],
  ['Harbor Throw', 'Loom & Bay', 'blanket', 'recycled cotton', 'gray, navy, sand', '50 x 60 in', 'machine washable > clean it at home; fringed edges > drape it over a sofa and leave it out', 'people who read on the sofa', 'Machine wash cold, tumble dry low', 'folded over the arm of a sofa'],
  ['Trail Socks', 'Loom & Bay', 'hiking socks', 'merino wool and nylon', 'forest green', 'S, M, L', 'cushioned heel > walk further before your feet get sore; flat toe seam > keeps your toes from rubbing', 'hikers', 'Wash at 30 C', 'worn with brown boots on a rock'],
  ['Oslo Desk Lamp', 'Loom & Bay', 'lamp', 'steel and oak', 'black', '18 in tall', 'adjustable arm > point the light where you need it; warm LED bulb included', 'people who work from home', '', '']];
export { plainGaps };
