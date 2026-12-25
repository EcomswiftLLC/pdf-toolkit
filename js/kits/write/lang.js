// Language helpers shared by the writing tools: the word list, tokens, sentences, word forms and the edit engine. No DOM in here.

// ---------- the word list (vendor/words/en.txt) ----------
// Word classes: N noun, S plural noun, V verb, Z he/she/it form, D past, P participle, G -ing form, J adjective, R adverb. Small letter: rarely used that way.
export function parseWords(text) {
  const nl = text.indexOf('\n'), nl2 = text.indexOf('\n', nl + 1), nl3 = text.indexOf('\n', nl2 + 1);
  const tags = text.slice(nl + 1, nl2).split(' '), map = new Map();
  let prev = '', from = nl2 + 1;
  for (let i = nl2 + 1; i < nl3; i++) { const c = text.charCodeAt(i); if (c >= 0xC0) { const w = prev.slice(0, text.charCodeAt(from) - 65) + text.slice(from + 1, i); map.set(w, tags[c - 0xC0]); prev = w; from = i + 1; } }
  const toUS = new Map(), toUK = new Map();
  for (const l of text.slice(nl3 + 1).split('\n')) { const [uk, us, f] = l.split(' '); if (!us) continue; if (f & 1) toUS.set(uk, us); if (f & 2) toUK.set(us, uk); }
  return { map, toUS, toUK };
}
export function parseNames(text) {
  const names = new Map(), lower = new Set(); let low = false;
  for (const line of text.split('\n')) { if (!line || line[0] === '#') continue; if (line.startsWith('= lower')) { low = true; continue; } for (let w of line.trim().split(' ')) { if (low) { lower.add(w); continue; } const both = w.endsWith('!'); if (both) w = w.slice(0, -1); names.set(w.toLowerCase(), { w, both: both || (names.get(w.toLowerCase()) || {}).both }); } }
  return { names, lower };
}
export class Lexicon {
  constructor(words, names) { Object.assign(this, words, names); }
  tag(w) { return this.map.get(w) || ''; }
  tier(w) { const t = this.map.get(w); return t ? t.charCodeAt(0) - 48 : this.lower.has(w) ? 2 : 9; }
  known(w) { return this.map.has(w) || this.lower.has(w); }
  is(w, c) { const t = this.map.get(w); return !!t && t.indexOf(c, 1) > 0; }        // main use
  can(w, c) { const t = this.map.get(w); return !!t && (t.indexOf(c, 1) > 0 || t.indexOf(c.toLowerCase(), 1) > 0); } // any use
  only(w, c) { const t = this.map.get(w); return !!t && t.length > 1 && t.slice(1).split('').every(x => c.includes(x)); }
}
let loading = null;
export function loadLexicon(base) {
  return (loading ||= Promise.all(['en.txt', 'names.txt'].map(f => fetch(base + 'words/' + f).then(r => { if (!r.ok) throw new Error('words ' + r.status); return r.text(); })))
    .then(async ([a, b]) => { await new Promise(r => setTimeout(r)); return new Lexicon(parseWords(a), parseNames(b)); })
    .catch(e => { loading = null; throw e; }));
}

// ---------- tokens ----------
const TOKEN = /[\p{L}\p{M}]+(?:['\u2019][\p{L}\p{M}]+)*['\u2019]?|\d+(?:[.,:]\d+)*(?:st|nd|rd|th|s)?|[^\s\p{L}\p{M}\d]/gu;
export function tokenize(text, from = 0, to = text.length) {
  const out = []; TOKEN.lastIndex = from; let m, end = from;
  while ((m = TOKEN.exec(text)) && m.index < to) {
    let t = m[0]; const c = t.charCodeAt(0), word = /[\p{L}\p{M}]/u.test(t[0]);
    if (word && /['\u2019]$/.test(t) && !/s['\u2019]$/i.test(t)) { t = t.slice(0, -1); TOKEN.lastIndex = m.index + t.length; } // a closing quote, not an apostrophe
    out.push({ t, lc: word ? t.toLowerCase().replace(/\u2019/g, "'") : t, s: m.index, e: m.index + t.length, k: word ? 'w' : c >= 48 && c <= 57 ? 'n' : 'p', sp: m.index > end || m.index === from }); end = m.index + t.length;
  }
  return out;
}
export const isCap = w => /^\p{Lu}/u.test(w);
export const allCaps = w => w.length > 1 && w === w.toUpperCase() && w !== w.toLowerCase();
export const cap = w => (w ? w.replace(/\p{L}/u, c => c.toUpperCase()) : w);
export const matchCase = (from, to) => (allCaps(from) && from.replace(/[^\p{L}]/gu, '').length > 1 ? to.toUpperCase() : isCap(from) ? cap(to) : to);

// ---------- sentences ----------
const ABBR = new Set('mr mrs ms dr prof sr jr st vs inc ltd co corp fig approx dept est vol cf ca mt gen col lt sgt capt rev hon messrs jan feb mar apr jun jul aug sep sept oct nov dec eq sec ch pp ed eds'.split(' '));
const STARTERS = /^["'\u201C\u2018(]?(?:The|A|An|It|He|She|They|We|I|You|This|That|These|Those|In|On|At|But|And|So|If|When|While|However|There|My|Our|His|Her|Its|Their|For|After|Before|As|Most|Many|Some|All|No|Not|What|Who|Why|How|Where)\b/;
// -> [{ s, e, p }] : p is the paragraph number. A line break inside running text does not end a sentence; a heading or a list line does.
export function sentences(text) {
  const out = []; let p = -1; const blocks = [];
  const re = /[^\n]+/g; let m, last = null;
  while ((m = re.exec(text))) {
    if (!m[0].trim()) { last = null; continue; }
    const gap = last ? text.slice(last.e, m.index) : '', line = m[0], bullet = /^\s*(?:[-*\u2022\u2013\u2014]|\d{1,3}[.)]|[a-z][.)])\s/.test(line) || /^\s*#{1,6}\s/.test(line);
    const cont = last && gap.length === 1 && !bullet && !/[.!?:;\u2026]["'\u201D\u2019)\]]*\s*$/.test(last.t) && (last.t.length > 60 || /^\s*\p{Ll}/u.test(line)) && !/^\s*#{1,6}\s/.test(last.t);
    if (cont) { last.e = m.index + line.length; last.t = text.slice(last.s, last.e); } else { if (!last || gap.length > 1 || bullet || /\n\s*\n/.test(gap)) p++; last = { s: m.index, e: m.index + line.length, t: line, p, bullet }; blocks.push(last); }
  }
  for (const b of blocks) {
    let start = b.s; const lead = /^\s*(?:(?:[-*\u2022\u2013]|\d{1,3}[.)]|[a-z][.)]|#{1,6})\s+)?/.exec(b.t); start += lead ? lead[0].length : 0;
    const end = /[.!?\u2026]+["'\u201D\u2019)\]]*(?=\s|$)/g; end.lastIndex = start - b.s; let k;
    const push = (s, e, stop) => { while (s < e && /\s/.test(text[s])) s++; while (e > s && /\s/.test(text[e - 1])) e--; if (/[\p{L}\p{N}]/u.test(text.slice(s, e))) out.push({ s, e, p: b.p, bullet: !!b.bullet, stop }); };
    while ((k = end.exec(b.t))) {
      const e = b.s + k.index + k[0].length, rest = b.t.slice(k.index + k[0].length, k.index + k[0].length + 120).trimStart();
      if (rest && /^\./.test(k[0]) && k[0].replace(/["'\u201D\u2019)\]]/g, '').length === 1) {
        const tok = (/([\p{L}\p{N}.]+)$/u.exec(b.t.slice(Math.max(0, k.index - 60), k.index)) || ['', ''])[1], lt = tok.toLowerCase();
        if (ABBR.has(lt) && !/^(?:dec|mar|sec|est|co|inc|ltd|corp|jr|sr)$/.test(lt)) continue;
        if (/^(?:dec|mar|sec|est|co|inc|ltd|corp|jr|sr)$/.test(lt) && !STARTERS.test(rest)) continue;
        if (/^(?:e\.g|i\.e|cf|al)$/.test(lt) || (/^(?:etc|[ap]\.m|vs)$/.test(lt) && /^\p{Ll}/u.test(rest))) continue;
        if (lt === 'no' && /^\d/.test(rest)) continue;
        if (/^\p{Lu}$/u.test(tok) && tok !== 'I' && !STARTERS.test(rest)) continue;       // J. Smith
        if (/^(?:\p{L}\.)+\p{L}$/u.test(tok) && !STARTERS.test(rest)) continue;            // U.S. law, 5 p.m. today
      }
      if (rest && /^\p{Ll}/u.test(rest) && !/^i(?:Phone|Pad|OS|Mac)/.test(rest) && /["'\u201D\u2019)]$/.test(k[0])) continue; // "Stop!" she said
      if (rest && /^(?:\.{2,}|\u2026)/.test(k[0]) && /^\p{Ll}/u.test(rest)) continue;
      push(start, e, true); start = e;
    }
    push(start, b.e, false);
  }
  return out;
}
export const countWords = t => (t.match(/[\p{L}\p{N}]+(?:['\u2019.,\-\u2010\u2011][\p{L}\p{N}]+)*/gu) || []).length;

// ---------- parts no tool may touch: links, addresses, code, quoted words ----------
export function protectedRanges(text, { quotes = true } = {}) {
  const out = [], add = re => { for (const m of text.matchAll(re)) out.push([m.index, m.index + m[0].length]); };
  add(/(?:https?:\/\/|www\.)\S+|[\w.+-]+@[\w-]+(?:\.[\w-]+)+|(?<![\p{L}\p{N}@/.-])(?:[\w-]+\.)+(?:com|org|net|io|co|edu|gov|app|dev|ai|uk|us|de|fr|in|pk|info|biz|shop|store|js|jsx|ts|tsx|py|php|html?|css|json|xml|ya?ml|txt|md|csv|tsv|pdf|docx?|xls[xm]?|pptx?|png|jpe?g|gif|webp|svg|heic|psd|mp[34]|wav|mov|exe|msi|apk|dmg|zip|rar|7z|gz|epub|ics|log|bak|sql)(?:\/\S*)?(?![\p{L}\p{N}])/giu);
  add(/`[^`\n]+`|(?<![\p{L}\p{N}])[@#][\p{L}\p{N}_]+|\{\{?[^}\n]*\}?\}|<[^>\n]{1,200}>|(?:[A-Za-z]:)?(?:[\\/][\w.-]+){2,}/gu);
  // codes, part numbers, order numbers: CODE15, save10, AB-1234, #1234. Not 2nd, 10am, 1990s, 15-inch.
  for (const m of text.matchAll(/(?<![\p{L}\p{N}])#?(?=[\p{L}\p{N}_/-]*\d)[\p{L}\p{N}]+(?:[_/-][\p{L}\p{N}]+)*(?![\p{L}\p{N}])/gu)) { const t = m[0]; if (t[0] === '#' || /_/.test(t) || (/\p{L}/u.test(t) && ((/\p{L}\d|\d\p{L}/u.test(t) && !/^\d+(?:st|nd|rd|th|s|am|pm|km|cm|mm|m|kg|g|mg|l|ml|h|min|sec|ft|in|lb|lbs|oz|mph|k|x)$/i.test(t)) || /(?:^|-)\p{Lu}{2,}-\d|\d-\p{Lu}{2,}/u.test(t)))) out.push([m.index, m.index + t.length]); }
  if (quotes) add(/\[[^\]\n]*\]\([^)\s]*\)/gu); // a Markdown link, wording included
  if (quotes) add(/\u201C[^\u201D]*\u201D|"[^"\n]*"|(?<![\p{L}\p{N}])\u2018[^\u2019\n]*\u2019(?!\p{L})|(?<![\p{L}\p{N}])'[^'\n]{2,}'(?![\p{L}\p{N}])/gu);
  out.sort((a, b) => a[0] - b[0]); return out;
}
export const inRanges = (rs, s, e) => { for (const [a, b] of rs) { if (a >= e) return false; if (b > s) return true; } return false; };

// ---------- a or an ----------
const LETTER_AN = /^[aefhilmnorsx]/i;
const YOU = /^(?:u(?:ni(?!n|m[pmb]|d[eir]|ll)|s(?:[aeiu]|h?er)|sab|t[eio]|biq|k[ur]|ran[iu]|re[at]|rin|rol|surp|tah|vula|nanim|topi)|eu|ew|one(?!i)|once|oui|yous?)/i;
// true when the word starts with a vowel sound, false when it does not, null when it depends
export function vowelSound(word) {
  const w = word.replace(/^[^\p{L}\p{N}]+/u, ''); if (!w) return null;
  if (/^\d/.test(w)) { const n = w.replace(/[,.:].*$/, ''); return /^8/.test(n) || (/^(?:11|18)/.test(w.replace(/,/g, '').replace(/[.:].*$/, '')) && [2, 5, 8].includes(w.replace(/,/g, '').replace(/\D.*$/, '').length)); }
  if (/^[A-Z][A-Z0-9]+s?$/.test(w)) return /^(?:FBI|MRI|HTML?|HTTPS?|HR|MP\d?|MBA|MSc|SMS|SEO|SQL|SUV|NGO|NHS|NBA|NFL|XML|RSS|LLC|FAQ|ROI|SOS|LCD|HD|FM|AM|IT|ID|IP|IQ|ATM|API|AI|ECG|EU|EP|LP|OK|RV|SSD|RPG|MVP|NDA|IOU|UI|UX|UK|US|USA|USB|URL|UAE|UN|UFO|PDF|PNG|CEO|CFO|CV|DVD|CD|DNA|DIY|GPS|GPU|CPU|PC|PIN|PR|TV|VIP|VPN|VAT|KPI|QR|PhD|B2B|BBC|BMW|CRM|GIF|JPG|JPEG|LED)s?$/.test(w) ? (/^(?:LED|SQL|FAQ)/.test(w) ? null : LETTER_AN.test(w) ) : null;
  if (/^[A-Za-z]$/.test(w)) return LETTER_AN.test(w);
  const l = w.toLowerCase();
  if (/^x-/.test(l) || /^[fhlmnrsx]-/.test(l)) return true;
  if (/^(?:hour|honest|honou?r|heir|herb)/.test(l)) return /^herb/.test(l) ? (/^herb(?:s|al|alist)?$/.test(l) ? null : false) : true;
  if (/^(?:histor|hotel|hallucin|hilari|habitual|hypoth|heroic)/.test(l)) return null;
  if (YOU.test(l)) return /^(?:unin|unim|usher|ute(?:r)?$)/.test(l) ? /^(?:unin|unim|usher)/.test(l) : false;
  return /^[aeiou\u00e0-\u00e6\u00e8-\u00ef\u00f2-\u00f6\u00f9-\u00fc]/.test(l);
}

// ---------- word forms ----------
const IRR = {};
for (const l of ('be is was been being|have has had had having|do does did done doing|go goes went gone going|get gets got got getting|make makes made made making|take takes took taken taking|give gives gave given giving|come comes came come coming|see sees saw seen seeing|know knows knew known knowing|think thinks thought thought thinking|find finds found found finding|tell tells told told telling|become becomes became become becoming|leave leaves left left leaving|feel feels felt felt feeling|bring brings brought brought bringing|begin begins began begun beginning|keep keeps kept kept keeping|hold holds held held holding|write writes wrote written writing|stand stands stood stood standing|hear hears heard heard hearing|let lets let let letting|mean means meant meant meaning|set sets set set setting|meet meets met met meeting|run runs ran run running|pay pays paid paid paying|sit sits sat sat sitting|speak speaks spoke spoken speaking|lie lies lay lain lying|lead leads led led leading|read reads read read reading|grow grows grew grown growing|lose loses lost lost losing|fall falls fell fallen falling|send sends sent sent sending|build builds built built building|understand understands understood understood understanding|draw draws drew drawn drawing|break breaks broke broken breaking|spend spends spent spent spending|cut cuts cut cut cutting|rise rises rose risen rising|drive drives drove driven driving|buy buys bought bought buying|wear wears wore worn wearing|choose chooses chose chosen choosing|seek seeks sought sought seeking|throw throws threw thrown throwing|catch catches caught caught catching|deal deals dealt dealt dealing|win wins won won winning|forget forgets forgot forgotten forgetting|sell sells sold sold selling|fight fights fought fought fighting|teach teaches taught taught teaching|eat eats ate eaten eating|sing sings sang sung singing|strike strikes struck struck striking|hang hangs hung hung hanging|shake shakes shook shaken shaking|ride rides rode ridden riding|feed feeds fed fed feeding|shoot shoots shot shot shooting|drink drinks drank drunk drinking|hit hits hit hit hitting|arise arises arose arisen arising|fly flies flew flown flying|spread spreads spread spread spreading|sleep sleeps slept slept sleeping|cost costs cost cost costing|beat beats beat beaten beating|light lights lit lit lighting|bind binds bound bound binding|swim swims swam swum swimming|steal steals stole stolen stealing|hide hides hid hidden hiding|freeze freezes froze frozen freezing|undertake undertakes undertook undertaken undertaking|overcome overcomes overcame overcome overcoming|undergo undergoes underwent undergone undergoing|withdraw withdraws withdrew withdrawn withdrawing|show shows showed shown showing|put puts put put putting|shut shuts shut shut shutting|hurt hurts hurt hurt hurting|quit quits quit quit quitting|stick sticks stuck stuck sticking|sink sinks sank sunk sinking|ring rings rang rung ringing|tear tears tore torn tearing|blow blows blew blown blowing|bite bites bit bitten biting|lend lends lent lent lending|bend bends bent bent bending|dig digs dug dug digging|swear swears swore sworn swearing|wake wakes woke woken waking|forgive forgives forgave forgiven forgiving|say says said said saying|rebuild rebuilds rebuilt rebuilt rebuilding|rethink rethinks rethought rethought rethinking|shed sheds shed shed shedding|lay lays laid laid laying|weave weaves wove woven weaving|speed speeds sped sped speeding|foresee foresees foresaw foreseen foreseeing|mislead misleads misled misled misleading|overtake overtakes overtook overtaken overtaking').split('|')) { const [b, z, d, p, g] = l.split(' '); IRR[b] = { V: b, Z: z, D: d, P: p, G: g }; }
export const IRREGULAR = IRR;
const DOUBLE = new Set('cap jot refer prefer occur admit commit permit submit omit control regret compel equip confer defer deter incur infer patrol propel rebel recur transfer transmit expel outfit plan stop drop ship chat slip trim shop grab swap wrap jog nod rob rub beg hug ban scan skip step tap tip trip zip plug pop spot stir star fit bet jam map pat pin plot pot rip sin slam snap strip tag wrap clap chop crop drag drum flip hop hum knit lag log mob mop nap net peg pet rid rig sag scrub shrug snag sob span spin squat stun swig tug whip'.split(' '));
export function verbForm(lemma, form, lex) { // form: V Z D P G. "carry out" changes only its first word
  const sp = lemma.indexOf(' '); if (sp > 0) return verbForm(lemma.slice(0, sp), form, lex) + lemma.slice(sp);
  if (form === 'V') return lemma; if (IRR[lemma]) return IRR[lemma][form];
  const y = /[^aeiou]y$/.test(lemma), e = /e$/.test(lemma), dbl = DOUBLE.has(lemma), stem = dbl ? lemma + lemma.slice(-1) : lemma;
  if (form === 'Z') return y ? lemma.slice(0, -1) + 'ies' : /(?:s|x|z|ch|sh|[^aeiou]o)$/.test(lemma) ? lemma + 'es' : lemma + 's';
  if (form === 'G') return /ie$/.test(lemma) ? lemma.slice(0, -2) + 'ying' : e && !/(?:ee|oe|ye|inge)$/.test(lemma) ? lemma.slice(0, -1) + 'ing' : stem + 'ing';
  return y ? lemma.slice(0, -1) + 'ied' : e ? lemma + 'd' : stem + 'ed';
}
const IRRPL = { child: 'children', person: 'people', man: 'men', woman: 'women', foot: 'feet', tooth: 'teeth', mouse: 'mice', life: 'lives', wife: 'wives', knife: 'knives', leaf: 'leaves', half: 'halves', shelf: 'shelves', thief: 'thieves', loaf: 'loaves', analysis: 'analyses', basis: 'bases', crisis: 'crises', series: 'series', species: 'species', means: 'means' };
export const plural = n => { const m = /^(.*?)(\S+)$/.exec(n), w = m[2]; return m[1] + (IRRPL[w] || (/[^aeiou]y$/.test(w) ? w.slice(0, -1) + 'ies' : /(?:s|x|z|ch|sh)$/.test(w) ? w + 'es' : w + 's')); };
export function singular(w, lex) { for (const k in IRRPL) if (IRRPL[k] === w) return k; const t = [/ies$/.test(w) && w.slice(0, -3) + 'y', /es$/.test(w) && w.slice(0, -1), /(?:s|x|z|ch|sh|o)es$/.test(w) && w.slice(0, -2), /s$/.test(w) && w.slice(0, -1)]; return t.find(x => x && lex.can(x, 'N')) || null; }
// went -> { lemma: 'go', forms: 'D' }
const MORE_VERBS = new Set('showcase spearhead streamline onboard text email message leverage repurpose prioritize optimize download upload unsubscribe'.split(' '));
let back = null;
export function lemmaOf(w, lex) {
  if (!back) { back = new Map(); for (const b in IRR) for (const f of 'VZDPG') { const x = IRR[b][f]; if (!back.has(x)) back.set(x, { lemma: b, forms: '' }); if (back.get(x).lemma === b) back.get(x).forms += f; } }
  if (back.has(w)) return back.get(w);
  const ok = x => x && x.length > 1 && (lex.can(x, 'V') || MORE_VERBS.has(x)) && x, un = x => (/(.)\1$/.test(x) ? x.slice(0, -1) : x); let l;
  if (/ies$/.test(w) && (l = ok(w.slice(0, -3) + 'y'))) return { lemma: l, forms: 'Z' };
  if (/s$/.test(w) && !/ss$/.test(w)) { if ((l = ok(w.slice(0, -1)) || (/es$/.test(w) && ok(w.slice(0, -2))))) return { lemma: l, forms: 'Z' }; }
  if (/ied$/.test(w) && (l = ok(w.slice(0, -3) + 'y'))) return { lemma: l, forms: 'DP' };
  if (/ed$/.test(w)) { const a = w.slice(0, -2); if ((l = (un(a) !== a && DOUBLE.has(un(a)) && un(a)) || ok(w.slice(0, -1)) || ok(a) || ok(un(a)))) return { lemma: l, forms: 'DP' }; }
  if (/ying$/.test(w) && (l = ok(w.slice(0, -4) + 'ie'))) return { lemma: l, forms: 'G' };
  if (/ing$/.test(w)) { const a = w.slice(0, -3); if ((l = (un(a) !== a && DOUBLE.has(un(a)) && un(a)) || (/(?:[^aeiou][aeiou][^aeiouwxy]|[^aeiou][lr]|[cgsuvz])$/.test(a) && ok(a + 'e')) || ok(a) || ok(a + 'e') || ok(un(a)))) return { lemma: l, forms: 'G' }; }
  return ok(w) ? { lemma: w, forms: 'V' } : null;
}

// ---------- the edit engine ----------
// An edit: { s, e, r, cat, why, alts?, capNext? } on the original text. capNext: the next letter becomes a capital (an opening was removed).
// Earlier edits in the list win when two overlap.
export function resolve(edits) {
  const kept = [];
  for (const x of edits) if (!kept.some(k => x.s < k.e && k.s < x.e || (x.s === k.s && x.e === k.e))) kept.push(x);
  return kept.sort((a, b) => a.s - b.s || a.e - b.e);
}
// -> { text, parts: [{ t, edit? }] }. Fixes a/an before a changed word, and keeps a capital at the start of a sentence.
export function applyEdits(text, edits) {
  const parts = []; let at = 0, capNext = false, lowNext = false;
  const push = (t, edit) => { if (capNext && /\p{L}/u.test(t)) { t = cap(t); capNext = false; } if (lowNext && /\p{L}/u.test(t)) { t = t.replace(/\p{L}/u, x => x.toLowerCase()); lowNext = false; } if (t || edit) parts.push(edit ? { t, edit } : { t }); };
  for (const x of edits) { if (x.s < at) continue; push(text.slice(at, x.s)); push(x.r, x); if (x.capNext && !(x.r === '' && parts.length && /,[ ]*$/.test(parts.slice(-3).map(p => p.t).join('')))) capNext = true; if (x.lowNext) lowNext = true; at = x.e; }
  push(text.slice(at));
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i]; if (!p.edit) continue;
    const next = (p.t.trim() ? p.t : (parts[i + 1] || {}).t || ''), before = parts[i - 1]; if (!before || before.edit) continue;
    const m = /(^|[\s("\u201C])(an?)(\s+)$/i.exec(before.t); if (!m) continue;
    const word = (/^\s*([\p{L}\p{N}][\p{L}\p{N}'\u2019-]*)/u.exec(next) || [])[1]; if (!word) continue;
    const v = vowelSound(word); if (v == null) continue; const want = v ? 'an' : 'a';
    if (m[2].toLowerCase() !== want) before.t = before.t.slice(0, m.index + m[1].length) + matchCase(m[2] === 'A' ? 'Aa' : m[2], want) + m[3];
  }
  return { text: parts.map(p => p.t).join(''), parts };
}
export const escapeRe = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
