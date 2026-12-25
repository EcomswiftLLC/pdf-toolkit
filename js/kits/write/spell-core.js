// The spell checker's engine: finds unknown words and slips, one paragraph at a time, and ranks suggestions. No DOM in here.
import { checkText } from '../text-grammar.js';
import { tokenize, sentences, protectedRanges, inRanges, isCap, allCaps, cap, matchCase, countWords } from './lang.js';
import { MISSPELT, MUST_CAP } from './spell-data.js';
import { RULES, tokenRules } from './spell-rules.js';
import { moreRules } from './spell-more.js';

export const RULE_NAMES = {
  spelling: 'Spelling', dialect: 'Other spelling', capital: 'Capital letter', its: 'Its or it’s', your: 'Your or you’re', yours: 'Extra apostrophe', their: 'There, their, they’re', than: 'Then or than', too: 'To or too', to: 'To or too',
  of: '“Of” for “have”', lose: 'Lose or loose', effect: 'Affect or effect', advice: 'Advice or advise', accept: 'Accept or except', piece: 'Piece or peace', breathe: 'Breath or breathe', quite: 'Quiet or quite', whether: 'Weather or whether', past: 'Passed or past', led: 'Lead or led', mix: 'Mixed-up word', our: 'Are or our', off: 'Of or off',
  everyday: 'Everyday or every day', apart: 'Apart or a part', maybe: 'Maybe or may be', whose: 'Whose or who’s', where: 'Were, where, we’re', lets: 'Lets or let’s', wont: 'Missing apostrophe', phrase: 'Set phrase', supposed: 'Supposed to', usedto: 'Used to', login: 'One word or two', forward: 'Verb form', prep: 'Preposition', agree: 'Verb form', double: 'Double negative', forme: 'I or me', compare: 'Double comparison', uncount: 'Uncountable word', kinds: 'Singular or plural', comma: 'Missing comma', question: 'Question mark', marks: 'Extra punctuation', less: 'Less or fewer',
  article: 'A or an', number: 'Singular or plural', agreement: 'Subject and verb', verbform: 'Verb form', possessive: 'Missing apostrophe', adverb: 'Adjective or adverb',
  repeated: 'Repeated word', doublespace: 'Extra space', spacebefore: 'Extra space', spaceafter: 'Missing space', brackets: 'Bracket or quote', endpunct: 'End of paragraph', longsentence: 'Long sentence', wordy: 'Wordy phrase',
};
const CONTR = new Set("ain't aren't can't couldn't daren't didn't doesn't don't hadn't hasn't haven't isn't mightn't mustn't needn't oughtn't shan't shouldn't wasn't weren't won't wouldn't i'm i've i'll i'd you're you've you'll you'd he's he'll he'd she's she'll she'd it's it'll it'd we're we've we'll we'd they're they've they'll they'd that's that'll that'd there's there'll there'd here's what's what're what'll what'd what've who's who'll who'd who've where's where'd when's why's how's how'd let's y'all ma'am o'clock e'er ne'er should've could've would've might've must've may've i'd've wouldn't've couldn't've shouldn't've d'you c'mon gov't int'l cont'd 'em rock'n'roll o'er".split(' '));
const PRE = ['non', 'anti', 'multi', 'micro', 'mini', 'super', 'hyper', 'cyber', 'geo', 'bio', 'auto', 'semi', 'inter', 'over', 'under', 'pre', 'sub', 'un', 'out', 'mis', 'counter', 'ultra', 'mega', 'tele', 'post', 're'], SUF = ['ness', 'less', 'like', 'wise', 'able', 'ish'];
const SUGG_VOWEL = 'aeiouy', PAIRS = new Set('ck cs sz gj fv mn dt bp qk kc sc zs jg vf nm td pb kq'.split(' '));
const KEYS = {}; for (const r of ['qwertyuiop', 'asdfghjkl', 'zxcvbnm']) for (let i = 0; i < r.length; i++) KEYS[r[i]] = (r[i - 1] || '') + (r[i + 1] || '');
for (const [a, b] of ['qa', 'aw', 'ws', 'se', 'ed', 'dr', 'rf', 'ft', 'tg', 'gy', 'yh', 'hu', 'uj', 'ji', 'ik', 'ko', 'ol', 'lp', 'az', 'zs', 'sx', 'xd', 'dc', 'cf', 'fv', 'vg', 'gb', 'bh', 'hn', 'nj', 'jm', 'mk'].map(x => [...x])) { KEYS[a] += b; KEYS[b] += a; }
const REP_OK = new Set('that had very really so no bye many long far ha haha blah knock now well there never ever please yes boo choo is do'.split(' ')); // a second time can be meant
const NEVER = /^(?:f+u+c+k|shit|cunt|bitch|nigg|fag|dyke|whore|slut|cock|dick|piss|wank|twat|tits?$|arse|asshole|rape|kike|spic|coon|penis|vagin|anus|anal$|porn|cum$|jism|turd|retard|crap|bastard|boob|poof)/; // never offered as a suggestion
const TIERCOST = [0, 0.12, 0.38, 0.75, 1.15, 1.7];

// is the word part of a longer thing: CODE15, save_as, go.js
const glued = (n, w, next) => !!n && (next ? n.s === w.e && (n.k !== 'p' || /[_@\\/#&+=-]/.test(n.t)) : n.e === w.s && (n.k !== 'p' || /[_@\\/#&.+=-]/.test(n.t)));

export class Checker {
  constructor(lex, { dialect = 'us', own = [], caps = false } = {}) { this.lex = lex; this.caps = caps; this.own = new Set(own.map(w => w.toLowerCase())); this.sug = new Map(); this.setDialect(dialect); }
  setDialect(d) { this.dialect = d; this.other = d === 'uk' ? this.lex.toUK : this.lex.toUS; this.sug.clear(); }

  // 0 fine, 1 unknown
  knows(w) { // w: lower case, straight apostrophe
    const { lex } = this;
    if (this.own.has(w) || lex.known(w) || CONTR.has(w)) return true;
    const p = /^(.+?)(?:'s|s'|'|'ll|'d|'ve|'re)$/.exec(w); if (p) { const b = w.endsWith("s'") ? w.slice(0, -1) : p[1]; if (this.own.has(b) || lex.known(b) || lex.names.has(b)) return true; }
    const plain = w.normalize('NFD').replace(/\p{M}/gu, ''); if (plain !== w && (lex.known(plain) || lex.names.has(plain))) return true;
    if (w.length > 6) {
      for (const x of PRE) if (w.startsWith(x)) { const r = w.slice(x.length); if (r.length >= (x.length < 3 ? 5 : 4) && lex.tier(r) <= 2) return true; }
      for (const x of SUF) if (w.endsWith(x)) { const r = w.slice(0, -x.length); if (r.length >= 4 && lex.tier(r) <= 2) return true; }
    }
    if (/^[a-z]{8,}$/.test(w)) for (let i = 4; i <= w.length - 4; i++) { const a = w.slice(0, i), b = w.slice(i); if (lex.tier(a) <= 1 && lex.tier(b) <= 1 && /[NJV]/.test(lex.tag(a)) && /[NS]/.test(lex.tag(b))) return true; } // packfile, patchset: new compounds
    return false;
  }

  // one paragraph -> { issues, words, unknown }. seen: names that appear with a capital in the middle of a sentence somewhere in the text
  check(text, seen = new Set()) {
    const { lex } = this, out = [], add = x => { if (!out.some(y => y.cat !== 'style' && x.s < y.e && y.s < x.e)) out.push(x); };
    const plainText = text.replace(/[\u2019\u02BC]/g, "'"), prot = protectedRanges(text, { quotes: false }), tk = tokenize(text), sents = sentences(text), starts = new Set();
    for (const s of sents) { const f = tk.find(t => t.s >= s.s && t.k !== 'p'); if (f) starts.add(f.s); }
    for (let i = 1; i < tk.length; i++) if (tk[i].k === 'w' && /[:\u201C"(\u2018\u2013\u2014*]/.test(tk[i - 1].t)) starts.add(tk[i].s); // a capital is normal here too
    // ---- spelling ----
    let words = 0, unknown = 0; const spell = [];
    for (let i = 0; i < tk.length; i++) {
      const t = tk[i]; if (t.k !== 'w') continue; words++; const w = t.lc, prev = tk[i - 1], next = tk[i + 1];
      if (w.length < 2 && w !== 'i') continue;
      if (inRanges(prot, t.s, t.e)) continue;
      if ((prev && !t.sp && (prev.k === 'n' || /[_\\/@#$]/.test(prev.t))) || (next && !next.sp && (next.k === 'n' || /[_\\/@]/.test(next.t)))) continue; // 3D, mp3, and/or, file_name
      if (w === 'i') { if (t.t === 'i' && !(next && !next.sp && /[.)\-:]/.test(next.t) && !(next.t === '.' && !tk[i + 2])) && !(prev && /[("\u201C-]/.test(prev.t))) spell.push({ rule: 'capital', cat: 'spelling', s: t.s, e: t.e, fixes: ['I'], why: 'The word “I” is always a capital letter.', safe: true }); continue; }
      if (/[^\p{Script=Latin}\p{M}'\u2019]/u.test(t.t)) continue; // another alphabet
      if (this.own.has(w)) continue;
      const base = w.replace(/'s$/, ''), tail = w.slice(base.length), up = isCap(t.t), atStart = starts.has(t.s), bad = MISSPELT.get(w) || (tail && MISSPELT.get(base));
      if (/\p{Ll}\p{Lu}/u.test(t.t)) continue;                       // iPhone, JavaScript
      const shout = this.caps && allCaps(t.t) && t.t.length > 3; if (!shout && allCaps(t.t) && (t.t.length < 6 || !bad)) continue; // initials
      if (bad && !(up && !atStart && lex.names.has(w))) { const all = bad.split('/').map(b => matchCase(t.t, this.local(MUST_CAP.has(b) ? cap(b) : b)) + (MISSPELT.has(w) ? '' : tail)); spell.push({ rule: 'spelling', cat: 'spelling', s: t.s, e: t.e, word: t.t, fixes: all, why: 'This is a common misspelling.', safe: all.length === 1 }); continue; }
      const nt = /^(.*[a-z])'nt$/.exec(w) || /^(.*[a-z])n;t$/.exec(w); if (nt && CONTR.has(nt[1].replace(/n$/, '') + "n't")) { spell.push({ rule: 'wont', cat: 'spelling', s: t.s, e: t.e, word: t.t, fixes: [matchCase(t.t, nt[1].replace(/n$/, '') + "n't")], why: 'The apostrophe stands where the “o” of “not” was.', safe: true }); continue; }
      if (!up && MUST_CAP.has(base)) { const n = lex.names.get(base); spell.push({ rule: 'capital', cat: 'spelling', s: t.s, e: t.e, word: t.t, fixes: [(n ? n.w : cap(base)) + t.t.slice(base.length)], why: 'Names of days, months, places, languages and brands start with a capital letter.', safe: true }); continue; }
      const alt = this.other.get(base); if (alt && !(up && !atStart)) { spell.push({ rule: 'dialect', cat: 'spelling', s: t.s, e: t.e, word: t.t, fixes: [matchCase(t.t, alt) + t.t.slice(base.length)], why: this.dialect === 'uk' ? 'This is the American spelling. You chose UK English.' : 'This is the British spelling. You chose US English.', safe: true }); continue; }
      if (this.knows(w) || (w.length < 4 && !/[aeiouy]/.test(w))) continue;
      if (up && !shout && (!atStart || seen.has(base))) continue;                // most likely a name
      const nm = lex.names.get(base);
      if (nm) { if (!up && !allCaps(nm.w)) spell.push({ rule: 'capital', cat: 'spelling', s: t.s, e: t.e, word: t.t, fixes: [nm.w + t.t.slice(base.length)], why: 'Names start with a capital letter.', safe: false }); continue; }
      unknown++; spell.push({ rule: 'spelling', cat: 'spelling', s: t.s, e: t.e, word: t.t, lookup: true, soft: up && !shout, fixes: null, why: 'This word is not in the dictionary.', safe: false });
    }
    if (words >= 12 && unknown / words > 0.5) return { issues: [], words, unknown, foreign: true };
    for (const x of spell) add(x);
    // ---- grammar rules ----
    const ctx = { lex, text }, g = x => { if (!inRanges(prot, x.s, x.e)) add({ cat: 'grammar', safe: false, ...x }); };
    for (const r of RULES) {
      r.re.lastIndex = 0; let m;
      while ((m = r.re.exec(plainText))) {
        if (!m[0]) { r.re.lastIndex++; continue; }
        m.before = plainText.slice(0, m.index); m.after = plainText.slice(m.index + m[0].length); m.end = m.index + m[0].length;
        if (r.ok && !r.ok(m, ctx)) { r.re.lastIndex = m.index + Math.max(1, m[0].search(/\s|$/)); continue; }
        let fx = r.fix(m, ctx); fx = (Array.isArray(fx) ? fx : [fx]).map(f => { f = f.replace(/^\p{Ll}/u, c => (isCap(m[0]) ? c.toUpperCase() : c)); return /\u2019/.test(text) && !/'/.test(text) ? f.replace(/'/g, '\u2019') : f; });
        if (fx[0] === m[0]) continue;
        const s = r.tail ? m.end - r.tail : m.index; if (r.tail) fx = fx.map(f => f.slice(-r.tail));
        g({ rule: r.id, cat: r.cat || 'grammar', s, e: m.end, fixes: fx, why: r.why, safe: !!r.safe, tail: r.tail });
      }
    }
    const put = x => g({ ...x, fixes: x.fixes.map(f => (/\u2019/.test(text) && !/'/.test(text) ? f.replace(/'/g, '\u2019') : f)) }); moreRules(tk, ctx, put); tokenRules(tk, ctx, put);
    // ---- punctuation and style ----
    for (let i = 1; i < tk.length; i++) { const a = tk[i - 1], b = tk[i]; if (a.k === 'w' && b.k === 'w' && b.sp && a.lc === b.lc && !REP_OK.has(a.lc) && !(isCap(a.t) && isCap(b.t) && !starts.has(a.s)) && allCaps(a.t) === allCaps(b.t) && !glued(tk[i + 1], b, true) && !glued(tk[i - 2], a, false)) g({ rule: 'repeated', cat: 'grammar', s: a.s, e: b.e, fixes: [a.t], why: `“${a.t}” appears twice in a row.`, safe: lex.tier(a.lc) === 0 || a.lc.length < 4 }); }
    for (const f of checkText(text)) if (['doublespace', 'spacebefore', 'spaceafter', 'brackets', 'wordy'].includes(f.rule) && !(f.rule !== 'wordy' && inRanges(prot, f.s, f.e))) {
      if (f.rule === 'spacebefore' && /^\s+[:;]$/.test(text.slice(f.s, f.e)) && /^[)(DPp]/.test(text.slice(f.e))) continue;
      if (f.rule === 'brackets' && text[f.s] === ')' && /(?:^|\s)[\p{L}\d]{1,2}$/u.test(text.slice(0, f.s))) continue; // 1) or a)
      if (f.rule === 'spaceafter' && text[f.s] === ':') continue;
      const wordy = f.rule === 'wordy';
      g({ rule: f.rule, cat: wordy ? 'style' : 'punctuation', s: f.s, e: f.e, fixes: f.replace !== undefined ? [f.replace] : [], why: wordy ? (f.replace ? `“${f.replace.toLowerCase()}” says the same in fewer words.` : 'The sentence usually reads better without this.') : f.rule === 'doublespace' ? 'One space is enough here.' : f.why, safe: f.rule !== 'brackets' && !wordy });
    }
    sents.forEach((s, i) => {
      const f = tk.find(t => t.s >= s.s && t.k !== 'p'), prev = sents[i - 1], n = countWords(text.slice(s.s, s.e));
      if (f && f.k === 'w' && !s.bullet && /^\p{Ll}/u.test(f.t) && !/\p{Lu}/u.test(f.t) && f.t.length > 0 && (prev ? prev.stop : s.stop) && !/^(?:www|http)/.test(f.t) && !inRanges(prot, f.s, f.e) && !/^[.)\-/:_]$/.test((tk[tk.indexOf(f) + 1] || { t: '' }).t) && f.s === s.s) {
        const hit = out.find(x => x.s === f.s); if (hit) { if (hit.fixes) hit.fixes = hit.fixes.map(cap); hit.capital = true; } else add({ rule: 'capital', cat: 'punctuation', s: f.s, e: f.e, fixes: [cap(f.t)], why: 'A sentence starts with a capital letter.', safe: true });
      }
      if (n > 40) out.push({ rule: 'longsentence', cat: 'style', s: s.s, e: s.e, fixes: [], wide: true, why: `This sentence has ${n} words. Readers follow it more easily as two sentences.`, safe: false });
    });
    const last = sents[sents.length - 1]; if (last && !last.stop && !last.bullet && sents.length > 1 && sents[sents.length - 2].stop && countWords(text.slice(last.s, last.e)) >= 4 && /[\p{L}\p{N}]$/u.test(text.slice(last.s, last.e))) { const t = tk.filter(x => x.e <= last.e && x.k !== 'p').pop(); if (t && !inRanges(prot, t.s, t.e)) add({ rule: 'endpunct', cat: 'punctuation', s: t.s, e: t.e, fixes: [t.t + '.'], why: 'The last sentence has no mark at the end.', safe: false }); }
    out.sort((a, b) => a.s - b.s || b.e - a.e); return { issues: out, words, unknown };
  }
  local(w) { return (this.dialect === 'uk' ? this.lex.toUK : this.lex.toUS).get(w) || w; }

  // ---------- suggestions: [{ w, score }] best first ----------
  index() {
    if (this.ix) return this.ix; const by = []; for (const [w, t] of this.lex.map) { const tier = t.charCodeAt(0) - 48; if (tier > 4 || w.length < 2 || NEVER.test(w)) continue; (by[w.length] ||= []).push(w); }
    for (const w of this.lex.lower) if (/^[a-z]{3,}$/.test(w) && !this.lex.map.has(w)) (by[w.length] ||= []).push(w);
    this.ix = by.map(list => ({ list, mask: Int32Array.from(list, maskOf) })); return this.ix;
  }
  suggest(word) {
    const w = word.toLowerCase().replace(/\u2019/g, "'"), key = w; if (this.sug.has(key)) return this.sug.get(key);
    const { lex } = this, stem = w.replace(/'s?$/, ''), tail = w.slice(stem.length), limit = stem.length <= 3 ? 1.05 : stem.length <= 4 ? 1.5 : stem.length <= 6 ? 2 : 2.6, found = [], ix = this.index(), m = maskOf(stem);
    for (let L = Math.max(2, stem.length - 2); L <= stem.length + 2; L++) { const b = ix[L]; if (!b) continue; for (let i = 0; i < b.list.length; i++) { if (bits(b.mask[i] ^ m) > 4) continue; const c = editCost(stem, b.list[i], limit); if (c <= limit) found.push({ w: b.list[i], cost: c, score: c + TIERCOST[Math.min(5, lex.tier(b.list[i]))] + (b.list[i][0] !== stem[0] ? 0.45 : 0) + (b.list[i].at(-1) !== stem.at(-1) ? 0.12 : 0) }); } }
    for (const [k, n] of lex.names) if (Math.abs(k.length - stem.length) <= 1 && stem.length > 4 && k[0] === stem[0] && !n.both) { const c = editCost(stem, k, 1.05); if (c <= 1.05) found.push({ w: n.w, cost: c, score: c + 0.6, name: true }); }
    for (let i = 1; i < stem.length; i++) { const a = stem.slice(0, i), b = stem.slice(i); if ((a.length > 1 || a === 'a' || a === 'i') && (b.length > 1 || b === 'a') && lex.tier(a) <= 1 && lex.tier(b) <= 1 && a.length + b.length > 4) { const short = Math.min(a.length, b.length); found.push({ w: (a === 'i' ? 'I' : a) + ' ' + b, cost: 1, split: true, score: 0.95 + TIERCOST[lex.tier(a)] + TIERCOST[lex.tier(b)] + (short < 3 ? 0.5 : 0) }); } }
    const seen = new Set(), res = [];
    for (const f of found.sort((a, b) => a.score - b.score)) { const x = this.local(f.w); if (seen.has(x) || (this.other.has(x) && x === f.w)) continue; seen.add(x); res.push({ ...f, w: x + tail }); if (res.length === 6) break; }
    const out = res.filter(f => f.score < res[0].score + 1.1); this.sug.set(key, out); return out;
  }
  // fills in the suggestions of an unknown word. Returns false when the word is better left alone.
  finish(x) {
    if (!x.lookup) return true; x.lookup = false; const list = this.suggest(x.word), top = list[0], second = list[1];
    x.fixes = list.slice(0, 5).map(f => matchCase(x.word, f.w)); if (x.capital) x.fixes = x.fixes.map(cap);
    if (x.soft && !(top && top.cost <= 1 && !top.split && this.lex.tier(top.w) <= 1 && x.word.length > 4)) return false; // a sentence may start with a name we do not know
    x.safe = !!top && !x.soft && !top.split && !top.name && top.cost <= 1 && this.lex.tier(top.w) <= 2 && x.word.length > 4 && (!second || second.score - top.score > 0.45);
    if (!list.length) x.why = 'This word is not in the dictionary. If it is right, add it to your dictionary.'; return true;
  }
}
const maskOf = w => { let m = 0; for (let i = 0; i < w.length; i++) { const c = w.charCodeAt(i) - 97; if (c >= 0 && c < 26) m |= 1 << c; } return m; };
const bits = n => { n -= (n >>> 1) & 0x55555555; n = (n & 0x33333333) + ((n >>> 2) & 0x33333333); return (((n + (n >>> 4)) & 0x0F0F0F0F) * 0x01010101) >>> 24; };
const subCost = (a, b) => (a === b ? 0 : SUGG_VOWEL.includes(a) && SUGG_VOWEL.includes(b) ? 0.7 : PAIRS.has(a + b) ? 0.75 : (KEYS[a] || '').includes(b) ? 0.85 : 1);
const row0 = new Float32Array(48), rowA = new Float32Array(48), rowB = new Float32Array(48);
// edit distance with cheap slips: doubled letters, swapped neighbours, vowels, letters that sound or sit alike
export function editCost(a, b, limit) {
  const n = a.length, m = b.length; if (n > 46 || m > 46 || Math.abs(n - m) > limit * 2) return 99; let p2 = row0, p1 = rowA, cur = rowB; p1[0] = 0;
  for (let j = 1; j <= m; j++) p1[j] = p1[j - 1] + (j > 1 && b[j - 1] === b[j - 2] ? 0.5 : 1);
  for (let i = 1; i <= n; i++) {
    const del = i > 1 && a[i - 1] === a[i - 2] ? 0.5 : 1; let low = (cur[0] = p1[0] + del);
    for (let j = 1; j <= m; j++) {
      const ins = (j > 1 && b[j - 1] === b[j - 2]) ? 0.5 : (b[j - 1] === 'h' || (b[j - 1] === 'e' && j === m)) ? 0.8 : 1;
      let v = Math.min(p1[j - 1] + subCost(a[i - 1], b[j - 1]), p1[j] + del, cur[j - 1] + ins);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1] && a[i - 1] !== a[i - 2]) v = Math.min(v, p2[j - 2] + 0.65);
      cur[j] = v; if (v < low) low = v;
    }
    if (low > limit) return 99; const t = p2; p2 = p1; p1 = cur; cur = t;
  }
  return p1[m];
}
// Names written with a capital in the middle of a sentence. The same word at the start of a sentence is then not questioned.
export function namesIn(text) { const s = new Set(); for (const m of text.matchAll(/(?<=[\p{Ll},]\s)(\p{Lu}[\p{L}\u2019'-]+)/gu)) s.add(m[1].toLowerCase().replace(/['\u2019]s$/, '')); return s; }

// Checks a long text in short slices so the page never freezes. Paragraphs that did not change keep their result.
const later = () => new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); r(); }; c.port2.postMessage(0); });
export function blocksOf(text) {
  const out = []; let at = 0; const put = t => { if (/\S/.test(t)) out.push({ s: at, t }); at += t.length; };
  for (const b of text.split(/(\n[ \t]*\n+)/)) { if (b.length < 2500) put(b); else for (const x of b.split(/(?<=[.!?:]["\u201D')]?[ \t]*\n)(?=[\p{Lu}\d\u2022*-])/u)) { if (x.length < 5000) put(x); else { let c = ''; for (const y of x.split(/(?<=[.!?]["\u201D')]?\s)(?=\p{Lu})/u)) { if (c.length + y.length > 2500 && c) { put(c); c = ''; } c += y; } if (c) put(c); } } }
  return out;
}
export function runner(checker) {
  let cache = new Map(), sig = '', job = 0;
  return {
    reset() { cache = new Map(); }, stop() { job++; },
    // -> { issues, foreign } or null when a newer check took over. onPart(issues so far) runs between slices.
    async run(text, onPart) {
      const my = ++job, seen = namesIn(text), s = [...seen].sort().join(); if (s !== sig) { sig = s; cache = new Map(); }
      const out = [], next = new Map(); let foreign = 0, blocks = 0, t0 = performance.now();
      for (const b of blocksOf(text)) { blocks++;
        let r = cache.get(b.t);
        if (!r) { r = checker.check(b.t, seen); const keep = []; for (const x of r.issues) { if (performance.now() - t0 > 9) { if (onPart) onPart(out); await later(); if (my !== job) return null; t0 = performance.now(); } if (checker.finish(x)) keep.push(x); } r = { ...r, issues: keep }; }
        next.set(b.t, r); if (r.foreign) foreign++; for (const x of r.issues) out.push({ ...x, s: x.s + b.s, e: x.e + b.s });
        if (performance.now() - t0 > 9) { if (onPart) onPart(out); await later(); if (my !== job) return null; t0 = performance.now(); }
      }
      cache = next; return { issues: out, foreign, blocks };
    },
  };
}
