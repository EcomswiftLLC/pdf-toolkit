// The rewriting engine behind the humanizer and the paraphraser: phrase tables, checks on the words around a match, contractions, dashes, sentence splits. No DOM in here.
// Table line:  pattern > first choice | second choice
//   {verb} any form of the verb, the answer gets the same form     <noun> singular or plural, the same in the answer     [adj] an adjective in a place where one can stand
//   word? may be missing     a/b either word     an empty answer removes the phrase
import { tokenize, sentences, protectedRanges, inRanges, isCap, allCaps, cap, verbForm, lemmaOf, plural, IRREGULAR, escapeRe, countWords } from './lang.js';

const set = s => new Set(s.split(' '));
export const DET = set('the a an this that these those my your his her its our their some any no every each both all several many few another'), MODAL = set("will would can could shall should may might must cannot can't won't wouldn't couldn't shouldn't don't doesn't didn't do does did"), BE = set("be is are was were been being am isn't aren't wasn't weren't"), HAVE = set("have has had having haven't hasn't hadn't"), PRON = set('i you he she it we they'), OBJ = set('me him her it us them you one'), PREP = set('in on at of for with from by about into over under between through during without within across after before against among to as per via');
const SKIPADV = w => /^(?:not|also|then|still|always|never|often|just|only|really|already|even|now|ever|quickly|soon)$/.test(w) || (/ly$/.test(w) && w.length > 4 && !/^(?:family|supply|reply|apply|only|rely|early|daily|assembly|ally|italy|july|fly)$/.test(w));

export function context(text, lex, { keep = [], quotes = true } = {}) {
  const tk = tokenize(text), sents = sentences(text), prot = protectedRanges(text, { quotes }), starts = new Set(), sentOf = new Int32Array(tk.length).fill(-1);
  for (const k of keep) if (k.trim()) for (const m of text.matchAll(new RegExp('(?<![\\p{L}\\p{N}])' + escapeRe(k.trim()).replace(/\s+/g, '\\s+') + '(?![\\p{L}\\p{N}])', 'giu'))) prot.push([m.index, m.index + m[0].length]);
  prot.sort((a, b) => a[0] - b[0]); let i = 0; sents.forEach((s, n) => { while (i < tk.length && tk[i].s < s.s) i++; let j = i; while (j < tk.length && tk[j].k === 'p') j++; if (j < tk.length && tk[j].s < s.e) starts.add(j); while (i < tk.length && tk[i].s < s.e) sentOf[i++] = n; });
  return { text, lex, tk, sents, prot, starts, sentOf, W: n => (tk[n] && tk[n].k === 'w' ? tk[n].lc : ''), free: (a, b) => !inRanges(prot, a, b) };
}
const nounish = (c, w) => c.lex.can(w, 'N') || c.lex.can(w, 'S');
function prevWord(c, i) { let j = i - 1; while (j >= 0 && c.tk[j].k === 'w' && SKIPADV(c.W(j))) j--; return j; }
const opensObject = (c, n) => { const w = c.W(n); return (!!c.tk[n] && c.tk[n].k === 'n') || DET.has(w) || OBJ.has(w) || /^(?:how|what|why|new|more|better|people|users|customers|data)$/.test(w) || c.lex.is(w, 'S') || (c.lex.only(w, 'JN') && !!w); };
export function verbSpot(c, i, code) {
  const w = c.W(i), { lex } = c; if (code === 'G') return !DET.has(c.W(i - 1)) && c.W(i + 1) !== 'of'; if (code !== 'V' && code !== 'Z') return true;
  if (!nounish(c, w) && !lex.can(w, 'J')) return true; const j = prevWord(c, i), p = c.W(j), start = c.starts.has(i) || (j >= 0 && c.tk[j].k === 'p');
  if (code === 'Z') return /^(?:he|she|it|which|who|that|this)$/.test(p) || (!!p && !DET.has(p) && !PREP.has(p) && (nounish(c, p) || p === 'and') && !lex.only(p, 'J') && opensObject(c, i + 1));
  if (p === 'to' || MODAL.has(p) || /^(?:i|you|we|they|who|let's|please|help|helps)$/.test(p)) return true;
  return opensObject(c, i + 1) && (start || p === 'and' || p === 'or' || lex.is(p, 'S'));
}
const nounSpot = (c, i, j) => { const p = c.W(i - 1), n = c.W(j + 1); return (DET.has(p) || PREP.has(p) || c.lex.can(p, 'J') || /'s$/.test(p) || c.starts.has(i) || BE.has(p)) && !DET.has(n) && !(PRON.has(n) && n !== 'it'); };
export function adjSpot(c, i, j = i) {
  const p = c.W(i - 1), n = c.tk[j + 1], nw = c.W(j + 1); if (/^(?:more|most|less|least|as|so)$/.test(p)) return false;
  if (nw && n.sp !== false && (nounish(c, nw) || (c.lex.can(nw, 'J') && nounish(c, c.W(j + 2)))) && !PREP.has(nw) && !/^(?:and|or|but|that|when|if|is|are|was|were|will|can)$/.test(nw)) return !PRON.has(p);
  return (BE.has(p) || SKIPADV(p) || /^(?:very|quite|seems?|looks?|feels?|becomes?|became|remains?|stays?|too)$/.test(p)) && (!n || n.k === 'p' || /^(?:and|or|but|for|to|in|when|because|as|at|if|with|on|that|after|before)$/.test(nw));
}
// went/gone, used/used: which of the two is meant
function pastCode(c, i) { for (let j = i - 1, n = 0; j >= 0 && n < 4; j--, n++) { const w = c.W(j); if (BE.has(w) || HAVE.has(w) || /^(?:get|gets|got|getting)$/.test(w) || /'(?:ve|re|s|d)$/.test(w) && PRON.has(w.replace(/'.*/, ''))) return 'P'; if (!SKIPADV(w) && !(n && c.lex.can(w, 'P') && w !== 'and')) break; } const n = c.W(i + 1); return (n === 'by' && !(c.tk[i + 2] && (c.tk[i + 2].k === 'n' || /^(?:\$|half|two|three|four|five|ten|more|less|nearly|almost|about|over)$/.test(c.tk[i + 2].lc)))) || DET.has(c.W(i - 1)) ? 'P' : 'D'; }
function beForm(c, i, code) { const p = c.W(prevWord(c, i)); if (code === 'G') return 'being'; if (code === 'Z') return 'is'; if (code === 'P') return 'been'; const many = /^(?:they|we|you|these|those|and)$/.test(p) || c.lex.is(p, 'S') || (/^(?:that|which|who)$/.test(p) && c.lex.is(c.W(i - 2), 'S')); if (code === 'D') return many ? 'were' : 'was'; return p === 'to' || MODAL.has(p) || c.starts.has(i) ? 'be' : p === 'i' ? 'am' : 'are'; }

// ---------- tables ----------
function element(x) {
  let m; if ((m = /^\{(.+)\}$/.exec(x))) { const v = m[1], f = new Map(); for (const k of 'VZDPG') { const w = verbForm(v, k); f.set(w, (f.get(w) || '') + k); } if (v === 'be') { for (const [w, k] of [['are', 'V'], ['am', 'V'], ['were', 'D'], ['is', 'Z'], ['was', 'D']]) f.set(w, k); } return { v, f }; }
  if ((m = /^<(.+)>$/.exec(x))) return { n: m[1], f: new Map([[m[1], 'N'], [plural(m[1]), 'S']]) };
  if ((m = /^\[(.+)\]$/.exec(x))) return { j: m[1], f: new Map([[m[1], 'J']]) };
  return { f: new Map(x.split('/').map(w => [w, ''])) };
}
export function compile(source, base = {}) {
  const index = new Map(), all = [];
  const put = (pat, out, o) => {
    const words = pat.split(' '), opt = words.findIndex(w => w.length > 1 && w.endsWith('?')); if (opt >= 0) { const a = [...words], b = [...words]; a[opt] = a[opt].slice(0, -1); b.splice(opt, 1); put(a.join(' '), out, o); if (b.length) put(b.join(' '), out, o); return; }
    const els = []; let adj = false; for (let w of words) { if (w[0] === '[' && w.includes('-')) { adj = true; w = w.slice(1, -1); } const parts = /^[{<[]/.test(w) ? [w] : w.split(/(?=[-,])|(?<=-)/); parts.forEach((p, i) => els.push({ ...element(p), join: i > 0 && !/^,/.test(p) })); }
    const e = { els, adj, outs: out.split('|').map(s => s.trim()), pat, ...base, ...o }; all.push(e); for (const w of els[0].f.keys()) { if (!index.has(w)) index.set(w, []); index.get(w).push(e); }
  };
  for (const x of source) { if (typeof x === 'string') { for (const l of x.split('\n')) { if (!l.trim()) continue; const at = l.search(/ >/); put(l.slice(0, at).trim(), l.slice(at + 3).trim(), {}); } } else put(x[0], x[1], x[2] || {}); }
  for (const l of index.values()) l.sort((a, b) => b.els.length - a.els.length); return { index, all };
}
export function fill(c, out, m) { // writes the answer with the same verb form and number as the match
  if (!out) return ''; let bad = false;
  const r = out.replace(/\{([^}]+)\}/g, (_, v) => { let k = m.code; if (!k) { bad = true; return ''; } if (/^VDP$/.test(k)) { const q = prevWord(c, m.i), pw = c.W(q), before = c.tk[m.i - 1]; if (!(MODAL.has(pw) || /^(?:to|please|and|not)$/.test(pw) || c.starts.has(m.i) || BE.has(pw) || HAVE.has(pw) || /'(?:ve|re|s)$/.test(pw) || /^(?:he|she|it)$/.test(pw) || c.lex.is(pw, 'N') && !c.lex.is(pw, 'S') || /^(?:you|we|they|i)$/.test(pw) && !/^(?:put|cut|let|hit|shut|set|hurt)$/.test(c.W(m.i))) || before && before.k === 'p') { bad = true; return ''; } } if (k.length > 1) k = /^V?DP$/.test(k) ? (k[0] === 'V' && (MODAL.has(c.W(prevWord(c, m.i))) || /^(?:to|please|and)$/.test(c.W(prevWord(c, m.i))) || c.starts.has(m.i) || PRON.has(c.W(m.i - 1))) ? 'V' : pastCode(c, m.i)) : k[0]; return v === 'be' ? beForm(c, m.i, k) : verbForm(v, k); }).replace(/<([^>]+)>/g, (_, n) => (m.num === 'S' ? plural(n) : n));
  return bad ? null : r;
}
export function find(c, table, { cat, why } = {}) {
  const out = [], { tk } = c;
  for (let i = 0; i < tk.length; i++) {
    if (tk[i].k !== 'w') continue; const list = table.index.get(tk[i].lc); if (!list) continue;
    for (const e of list) {
      const n = e.els.length, last = i + n - 1; if (last >= tk.length) continue; let ok = true, code = '', num = '', vi = -1;
      for (let k = 0; k < n && ok; k++) { const t = tk[i + k], el = e.els[k]; if (!el.f.has(t.lc) || (k && el.join !== undefined && el.join === t.sp && t.lc !== ',') || (k && t.k === 'w' && isCap(t.t) && t.t !== 'I')) { ok = false; break; } const f = el.f.get(t.lc); if (el.v) { code = f; vi = i + k; } else if (el.n) num = f; }
      if (!ok || !c.free(tk[i].s, tk[last].e)) continue; const start = c.starts.has(i), t0 = tk[i];
      if ((isCap(t0.t) && !start && !(tk[i - 1] && /^["\u201C(:\u2022*#-]$/.test(tk[i - 1].t))) || (allCaps(t0.t) && t0.t.length > 1) || (tk[last + 1] && !tk[last + 1].sp && /^[-_/@]$/.test(tk[last + 1].t)) || (tk[i - 1] && !t0.sp && /^[-_/@]$/.test(tk[i - 1].t))) continue;
      const el0 = e.els[0]; if (n === 1 || e.check) { if (el0.v && !e.own && !verbSpot(c, i, code.length > 1 ? (code[0] === 'V' && !/[DP]/.test(code) ? 'V' : 'D') : code)) continue; if (el0.j && !adjSpot(c, i)) continue; if (el0.n && (c.lex.can(tk[i].lc, 'V') || c.lex.can(tk[i].lc, 'J') || c.lex.can(tk[i].lc, 'Z')) && !nounSpot(c, i, last)) continue; }
      if (e.adj && !adjSpot(c, i, last)) continue; if (e.start && !start && !(tk[i - 1] && tk[i - 1].t === ',' && c.starts.has(i - 2))) continue; if (e.mid && start) continue;
      const before = c.text.slice(Math.max(0, t0.s - 60), t0.s), after = c.text.slice(tk[last].e, tk[last].e + 60); if ((e.after && !e.after.test(after)) || (e.notAfter && e.notAfter.test(after)) || (e.before && !e.before.test(before)) || (e.notBefore && e.notBefore.test(before)) || (e.ok && !e.ok(c, i, last, code))) continue;
      const m = { i: vi >= 0 ? vi : i, code, num }; const alts = [...new Set(e.outs.map(o => fill(c, o, m)))].filter(x => x !== null); if (!alts.length) continue;
      const from = c.text.slice(t0.s, tk[last].e), up = start || isCap(t0.t) ? cap : x => x; let s = t0.s, en = tk[last].e, capNext = false, r = up(alts[0]);
      if (r === '') { const nx = tk[last + 1]; if (nx && nx.k === 'p' && nx.t !== '"' && nx.t !== '\u201C' && !start) { while (s > 0 && c.text[s - 1] === ' ') s--; } else en = nx ? nx.s : en; capNext = start; if (start && (!nx || nx.k === 'p' && /[.!?]/.test(nx.t))) continue; }
      if (r === from) continue; out.push({ s, e: en, r, alts: alts.map(up).filter(a => a && a !== from), more: e.more && r ? e.more.map(o => fill(c, o, m)).filter(Boolean).map(up).filter(a => a !== from) : undefined, cat: e.cat || cat, why: e.why || why, capNext, i, j: last, entry: e }); i = last; break;
    }
  }
  return out;
}

// ---------- contractions ----------
const NOT = { do: "don't", does: "doesn't", did: "didn't", is: "isn't", are: "aren't", was: "wasn't", were: "weren't", will: "won't", would: "wouldn't", should: "shouldn't", could: "couldn't", have: "haven't", has: "hasn't", had: "hadn't" };
const LONG = { "can't": 'cannot', "won't": 'will not', "let's": 'let us', "i'm": 'I am', "shan't": 'shall not' };
export function contract(c, cat = 'contraction', why = 'Speech uses the short form, and so does relaxed writing.') {
  const out = [], { tk, W } = c, edge = n => { const t = tk[n]; return !t || t.k === 'p'; }, add = (i, j, r) => { if (c.free(tk[i].s, tk[j].e) && !(allCaps(tk[i].t) && tk[i].t.length > 1) && !tk.slice(i + 1, j + 1).some(t => isCap(t.t) && t.t !== 'I')) out.push({ s: tk[i].s, e: tk[j].e, r: isCap(tk[i].t) ? cap(r) : r, cat, why, i, j }); };
  const q = /[\u2019]/.test(c.text) && !/\p{L}'\p{L}/u.test(c.text) ? '\u2019' : "'";
  for (let i = 0; i < tk.length; i++) {
    const w = W(i), n = W(i + 1), n2 = W(i + 2); if (!w || !n && w !== 'cannot') continue; if (tk[i + 1] && !tk[i + 1].sp) continue;
    if (w === 'cannot') { if (!/^(?:but|only)$/.test(n)) add(i, i, "can't"); continue; }
    if (NOT[w] && n === 'not' && !/^(?:only|just|merely|simply|to|because|necessarily)$/.test(n2) && !edge(i + 2) && !/^(?:why|how|or)$/.test(W(i - 1))) { if (W(i - 1) === 'i' && w === 'am') continue; add(i, i + 1, NOT[w]); i++; continue; }
    if (edge(i + 2)) continue; const p = W(i - 1), clause = !/^(?:what|how|where|who|whatever|than|as|which|when|why|and|or|if|whether)$/.test(p) || c.starts.has(i);
    if (n2 === 'not' && /^(?:is|are|have|has|had|will|would)$/.test(n)) continue;
    if (n === 'is' && /^(?:it|he|she|that|there|here|what)$/.test(w) && clause) { if (/^(?:that|there|here|what)$/.test(w) && !c.starts.has(i)) continue; if (/^(?:and|but|or|because|if|in|for|as|too|to)$/.test(n2)) continue; if (w === 'what' || (w === 'that' && /^(?:to|when|where|how)$/.test(n2))) continue; add(i, i + 1, w + "'s"); i++; continue; }
    if (n === 'would' && /^(?:i|you|he|she|we|they)$/.test(w) && /^(?:like|love|prefer)$/.test(n2) && clause) { add(i, i + 1, (w === 'i' ? 'I' : w) + "'d"); i++; continue; }
    if (w === 'i' && n === 'am' && clause) { add(i, i + 1, "I'm"); i++; continue; }
    if (n === 'are' && /^(?:you|we|they)$/.test(w) && clause && !/^(?:and|but|or|because|if|in|for|as|to)$/.test(n2)) { add(i, i + 1, w + "'re"); i++; continue; }
    if (n === 'will' && /^(?:i|you|he|she|it|we|they)$/.test(w) && !/^(?:and|or|but)$/.test(n2)) { add(i, i + 1, (w === 'i' ? 'I' : w) + "'ll"); i++; continue; }
    if (n === 'have' && /^(?:i|you|we|they)$/.test(w) && (c.lex.is(n2, 'P') || n2 === 'been') && !/^(?:set|cut|put|read|cost|hurt)$/.test(n2) && !(p && MODAL.has(p))) { add(i, i + 1, (w === 'i' ? 'I' : w) + "'ve"); i++; continue; }
    if (w === 'let' && n === 'us' && c.starts.has(i) && c.lex.can(n2, 'V') && n2 !== 'know') { add(i, i + 1, "let's"); i++; }
  }
  return q === "'" ? out : out.map(x => ({ ...x, r: x.r.replace(/'/g, q) }));
}
export function expand(c, cat = 'contraction', why = 'Formal writing uses the full form.') {
  const out = [], { tk, W, lex } = c;
  for (let i = 0; i < tk.length; i++) {
    const w = W(i); if (!w.includes("'") || !c.free(tk[i].s, tk[i].e)) continue; let r = LONG[w], n = W(i + 1);
    if (r) { if (w === "let's" && !c.starts.has(i)) continue; if (/not$/.test(r) && tk[i + 1] && PRON.has(n)) continue; }
    else if (/n't$/.test(w) && NOT[w.slice(0, -3)]) { if (PRON.has(n) || (c.starts.has(i) && !/^do/.test(w))) continue; r = w.slice(0, -3) + ' not'; }
    else { const m = /^(i|you|he|she|it|we|they|that|there)'(re|ve|ll|s|d)$/.exec(w); if (!m) continue; const p = m[1] === 'i' ? 'I' : m[1], k = SKIPADV(n) ? W(i + 2) : n; if (m[2] === 're') r = p + ' are'; else if (m[2] === 've') r = p + ' have'; else if (m[2] === 'll') r = p + ' will'; else if (m[2] === 's') { if (k === 'been' || k === 'got' || (lex.only(k, 'PD') && !/ed$/.test(k) || k === 'had')) r = p + ' has'; else if (lex.can(k, 'P') && !lex.can(k, 'J') && !DET.has(k)) continue; else r = p + ' is'; } else { if (lex.only(k, 'PD') || k === 'better' || k === 'been') r = p + ' had'; else if (lex.can(k, 'V') || k === 'be' || k === 'have') r = p + ' would'; else continue; } }
    out.push({ s: tk[i].s, e: tk[i].e, r: isCap(tk[i].t) ? cap(r) : r, cat, why, i, j: i });
  }
  return out;
}

// ---------- does this stretch of words hold a finished clause ----------
export function hasVerb(c, a, b) { // tokens a..b
  const { lex, W } = c; for (let i = a; i <= b; i++) { const w = W(i); if (!w) continue; if (/^(?:is|are|was|were|am|has|have|had|does|do|did|will|can|could|should|would|may|might|must)$/.test(w) || /^(?:it|he|she|that|there|we|you|they|i|who|what)'(?:s|re|m|ll|ve|d)$/.test(w) || /n't$/.test(w)) return true; if (i > a && (lex.only(w, 'D') || lex.is(w, 'Z') && !lex.is(w, 'S') || (lex.can(w, 'D') && /^(?:i|he|she|it|we|they|you|who)$/.test(W(prevWord(c, i)))) || (lex.can(w, 'V') && /^(?:i|we|they|you)$/.test(W(prevWord(c, i)))) || (lex.only(w, 'DP') && !BE.has(W(i - 1)) && nounish(c, W(i - 1))))) return true; if (i > a && lex.can(w, 'Z') && opensObject(c, i + 1) && nounish(c, W(i - 1))) return true; }
  return false;
}
const SUBJ = /^(?:i|you|he|she|it|we|they|this|that|these|those|there|it's|that's|they're|we're|you're|i'm|he's|she's|there's|i've|we've)$/;
export const startsClause = (c, a, b) => { const w = c.W(a); if (SUBJ.test(w)) return hasVerb(c, a, Math.min(b, a + 4)); if (DET.has(w) || nounish(c, w)) return hasVerb(c, a, Math.min(b, a + 7)); return false; };

// ---------- dashes ----------
export function dashes(c, cat = 'dash', why = 'Long dashes in every paragraph are a habit of machine-written text. A comma, a colon or a period does the job.') {
  const out = [], { tk, text } = c, isDash = i => { const t = tk[i]; if (!t) return false; if (t.t === '\u2014' || t.t === '\u2015') return true; if (t.t === '\u2013') return t.sp && /\s/.test(text[t.e] || ''); return t.t === '-' && tk[i - 1] && ((t.sp && tk[i + 1] && tk[i + 1].t === '-' && !tk[i + 1].sp && /\s/.test(text[tk[i + 1].e] || '')) || (tk[i + 1] && tk[i + 1].t === '-' && !tk[i + 1].sp && tk[i - 1].k === 'w' && tk[i + 2] && tk[i + 2].k === 'w')); };
  const end = i => (tk[i].t === '-' ? tk[i + 1].e : tk[i].e), nextTok = i => (tk[i].t === '-' ? i + 2 : i + 1);
  c.sents.forEach((s, n) => {
    const a = c.sentOf.indexOf(n); if (a < 0) return; let b = a; while (b + 1 < tk.length && c.sentOf[b + 1] === n) b++;
    const ds = []; for (let i = a; i <= b; i++) if (isDash(i)) { ds.push(i); if (tk[i].t === '-') i++; } if (!ds.length) return;
    const put = (i, mark, extra = {}) => { const x = nextTok(i); let st = tk[i].s; while (/[ \t]/.test(text[st - 1] || '')) st--; const e = tk[x] ? tk[x].s : end(i); if (!c.free(st, e)) return false; const alts = [', ', ': ', '. '].filter(z => z !== mark); out.push({ s: st, e, r: mark, alts: [mark, ...alts], cat, why, i, j: x - 1, dash: true, ...extra }); return true; };
    if (ds.some(i => i === a || i === b || (tk[i - 1].k === 'n' && tk[nextTok(i)] && tk[nextTok(i)].k === 'n'))) return; // a list mark, a cut-off sentence, a range
    const vq = tk[b].t; if (ds.length === 2) {
      const [x, y] = ds, inner = tk.slice(nextTok(x), y), comma = inner.some(t => /[,;:]/.test(t.t)), clause = startsClause(c, nextTok(x), y - 1) && !/^(?:which|who|and|but|or|not)$/.test(c.W(nextTok(x)));
      if (comma || clause || inner.length > 14) { if (put(x, ' (', { alts: [' (', ', '] })) { const st = tk[y].s; let k = st; while (/\s/.test(text[k - 1])) k--; const e = tk[nextTok(y)].s; out.push({ s: k, e, r: ') ', alts: [') ', ', '], cat, why, i: y, j: y, dash: true }); } }
      else { put(x, ', '); put(y, ', '); } return;
    }
    if (ds.length > 2) return; const i = ds[0], x = nextTok(i), w = c.W(x); let k = b; while (k > x && tk[k].k === 'p') k--;
    if (/^(?:and|but|or|so|yet|nor|which|who|whose|because|although|though|especially|particularly|including|not|even|with|without|from|whether|like|such|unless|if|when|where|while|since|until|as|plus|then|to|for|in|at|on|by|perhaps|maybe|often|sometimes|usually|all|thanks|than)$/.test(w) || (w && c.lex.is(w, 'G') && !nounish(c, w))) { put(i, ', '); return; }
    const left = hasVerb(c, a, i - 1), hasColon = tk.slice(a, b + 1).some(t => t.t === ':' || t.t === ';');
    if (startsClause(c, x, k) && left && vq !== '?' && k - x > 1) { put(i, '. ', { capNext: true, alts: ['. ', '; ', ', '] }); return; }
    put(i, hasColon || (left && tk[x].k === 'w' && c.lex.is(w, 'R')) ? ', ' : ': ');
  });
  return out;
}

// ---------- splitting a long sentence at ", and it ..." ----------
export function splits(c, max = 26, cat = 'length', why = 'A shorter sentence breaks up the even rhythm.') {
  const out = [], { tk } = c;
  c.sents.forEach((s, n) => {
    if (!s.stop || countWords(c.text.slice(s.s, s.e)) <= max) return; const a = c.sentOf.indexOf(n); let b = a; while (b + 1 < tk.length && c.sentOf[b + 1] === n) b++; if (tk[b].t === '?' || /^(?:if|when|while|although|because|since|unless|whether|once|as|after|before)$/.test(c.W(a))) return; let pick = null, gap = 1e9;
    for (let i = a + 7; i < b - 6; i++) { if (tk[i].t !== ',') continue; const w = c.W(i + 1); if (!/^(?:and|but|so)$/.test(w)) continue; if (tk.slice(a, i).some(t => /[(:"\u201C;]/.test(t.t)) || /^(?:if|when|because|although|that|whether)$/.test(c.W(i + 2))) continue; if (!SUBJ.test(c.W(i + 2)) || !startsClause(c, i + 2, b) || !hasVerb(c, a, i - 1)) continue; if (tk.slice(a, i).some(t => t.t === ',') && w === 'and' && tk.slice(Math.max(a, i - 8), i).some(t => t.t === ',')) continue; const d = Math.abs((i - a) - (b - i)); if (d < gap) { gap = d; pick = i; } }
    if (pick == null) return; const w = c.W(pick + 1), e = w === 'and' ? tk[pick + 2].s : tk[pick + 1].e; if (!c.free(tk[pick].s, e)) return;
    out.push({ s: tk[pick].s, e, r: w === 'and' ? '. ' : w === 'but' ? '. But' : '. So', capNext: w === 'and', cat, why, i: pick, j: pick + 1, split: true });
  });
  return out;
}

// numbers, addresses and quotations must come out exactly as they went in
export const facts = t => { const q = protectedRanges(t).map(([a, b]) => t.slice(a, b)); return [...(t.match(/\d[\d.,:/%-]*\d|\d/g) || []), ...q].sort().join('\u0001'); };
export { lemmaOf, IRREGULAR };
