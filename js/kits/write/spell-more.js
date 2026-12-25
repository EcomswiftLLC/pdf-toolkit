// More checks on neighboring words: apostrophes after a number, it's before an adjective, double comparison, past time with a present verb, bare plural subjects, adjectives used as adverbs. No DOM in here.
import { IRREGULAR, lemmaOf, verbForm, plural, matchCase } from './lang.js';
const S = s => new Set(s.split(' '));
const COUNT = S('two three four five six seven eight nine ten eleven twelve twenty thirty forty fifty hundred many several few both some all these those'), AFTER = S('and or but is are was were in on at for to of with from by that which who when if because as than has have had will can could would should may might must so then there here now too also into over under about after before per each every during without within since until while where today yesterday last this');
const PRE = S('of in with on from by to for into within under at about over through around behind inside outside'), OWNVERB = S('hurt lost lose loses launched launch launches opened opens changed changes built builds updated updates improved improves closed closes released releases moved raised celebrated celebrates announced announces published expanded completed protects protected wagged broke broken cleaned renamed doubled tripled sold sells reached lowered won finished replaced replaces extended extends reduced reduces shows showed kept keeps has had');
const PEOPLE = S('customers employees workers students teachers children people users members visitors residents parents clients patients neighbors neighbours colleagues guests players farmers engineers doctors nurses drivers passengers pupils orders prices products items files results tickets cars houses flowers books shoes shops stores machines computers emails messages');
const DEPT = S('sales operations accounts logistics communications friends cats sports news mathematics physics economics politics series species means gas headquarters thanks regards congratulations'), PASTWORD = /^(?:yesterday)$/, UNIT = /^(?:night|week|month|year|summer|winter|spring|autumn|fall|monday|tuesday|wednesday|thursday|friday|saturday|sunday|weekend)$/, SPAN = /^(?:minutes?|hours?|days?|weeks?|months?|years?)$/;
const STATE = S('think remember regret hope know believe guess miss love like hate mean suppose feel wonder want have do be will can may might must should would could need let well still even just also people all both always often never now');
const ADV = { quick: 'quickly', careful: 'carefully', quiet: 'quietly', good: 'well', bad: 'badly', beautiful: 'beautifully', perfect: 'perfectly', polite: 'politely', nervous: 'nervously', proper: 'properly', correct: 'correctly', regular: 'regularly', serious: 'seriously', rapid: 'rapidly', sudden: 'suddenly', honest: 'honestly', angry: 'angrily', patient: 'patiently' };
const ACT = S('run walk speak talk drive play work sing dance move write sleep eat perform cook swim behave act listen drink answer reply');
export function moreRules(tk, c, add) {
  const { lex } = c, W = i => (tk[i] && tk[i].k === 'w' ? tk[i].lc : ''), pun = i => !tk[i] || tk[i].k === 'p', stop = i => pun(i) || AFTER.has(W(i)), first = i => i === 0 || (pun(i - 1) && /^[.!?]$/.test(tk[i - 1].t)), bare = w => w.replace(/'s$/, '');
  const sentenceEnd = i => { while (tk[i] && !/^[.!?]$/.test(tk[i].t)) i++; return i; }, sentenceStart = i => { while (i > 0 && !/^[.!?]$/.test(tk[i - 1].t)) i--; return i; };
  // where in tokens a..b does a finished past time stand: yesterday, last week, two days ago
  const pastTime = (a, b) => { for (let i = a; i < b; i++) { if (PASTWORD.test(W(i)) && !PRE.has(W(i - 1)) && W(i - 1) !== 'since') return i; if (W(i) === 'last' && UNIT.test(W(i + 1)) && !PRE.has(W(i - 1)) && !/^(?:the|since)$/.test(W(i - 1))) return i; if (W(i) === 'ago' && SPAN.test(W(i - 1))) return i; } return -1; };
  for (let i = 0; i < tk.length; i++) {
    const w = W(i), a = W(i - 1), b = W(i + 1), t = tk[i];
    // three apple's, two new shirt's
    if (/'s$/.test(w) && w.length > 4 && lex.can(bare(w), 'N') && lex.is(plural(bare(w)), 'S') && stop(i + 1) && !(tk[i + 1] && /^['"\u201D\u2019-]$/.test(tk[i + 1].t))) {
      const num = j => (tk[j] && tk[j].k === 'n' && /^\d{1,3}(?:,\d{3})*$/.test(tk[j].t) && tk[j].t !== '1') || (COUNT.has(W(j)) && !/^(?:some|all|both)$/.test(W(j))), j = num(i - 1) ? i - 1 : lex.can(a, 'J') && num(i - 2) ? i - 2 : -1;
      if (j >= 0 && W(j - 1) !== 'of' && !/^(?:year|day|week|month|minute|hour|dollar)$/.test(bare(w)) && !/^[$\u00A3\u20AC/-]$/.test((tk[j - 1] || {}).t || '')) { const p = plural(tk[i].t.replace(/['\u2019]s$/, '')); add({ rule: 'yours', s: t.s, e: t.e, fixes: [p], why: 'More than one takes “s” without an apostrophe. An apostrophe shows that something belongs to someone.', safe: true }); continue; }
    }
    // working on it's new logo, hurt it's left paw
    if (w === "it's" && (PRE.has(a) || OWNVERB.has(a)) && lex.can(b, 'J') && !/^(?:not|just|only|all|more|less|too|so|very|likely|clear|true|possible|important)$/.test(b)) {
      let j = i + 2; while (lex.is(W(j), 'J') && !stop(j) && !lex.is(W(j), 'N')) j++; const n = W(j), from = sentenceStart(i), sub = tk.slice(from, i).some(x => /^(?:when|if|because|while|what|where|whenever|once|although)$/.test(x.lc));
      if (n && (lex.is(n, 'N') || lex.is(n, 'S')) && (stop(j + 1) || lex.is(W(j + 1), 'N')) && !/^(?:day|weather|time|news|idea|fun|value|to)$/.test(n) && !sub && !/^(?:that|who|which|to|is|are)$/.test(W(j + 1))) { add({ rule: 'its', s: t.s, e: t.e, fixes: [matchCase(t.t, 'its')], why: 'Here something belongs to “it”, so there is no apostrophe.', safe: false }); continue; }
    }
    // more taller, most easiest
    if (/^(?:more|most)$/.test(w) && /(?:er|est)$/.test(b) && tk[i + 1].sp) {
      const er = /er$/.test(b), st = b.replace(/(?:er|est)$/, ''), stems = [st, st.replace(/i$/, 'y'), st + 'e', st.replace(/(.)\1$/, '$1')], base = stems.find(x => x.length > 2 && lex.is(x, 'J'));
      if (base && (w === 'most') === !er && (!lex.is(b, 'N') || /^(?:cleaner|cooler)$/.test(b)) && !/^(?:proper|clever|sober|tender|bitter|former|latter|inner|outer|upper|other|eager|slender|sinister|modest|honest|earnest|interest|forest)$/.test(b) && (!er || stop(i + 2) ) && b !== 'later') { add({ rule: 'compare', s: t.s, e: tk[i + 1].e, fixes: [matchCase(t.t, b)], why: 'This word already says “more” or “most” by itself.', safe: true }); i++; continue; }
    }
    // I have went ... yesterday, he has saw the film
    if (/^(?:have|has|had|i've|he's|she's|we've|they've|you've)$/.test(w)) {
      const f = lemmaOf(b, lex), irr = f && IRREGULAR[f.lemma], wrong = irr && irr.D === b && irr.D !== irr.P && irr.V !== b && !/^(?:got|forgot|was|were|did|ate|broke|woke|struck|lay|bore|bit)$/.test(b), saw = b === 'saw' && (/^(?:the|a|an|my|his|her|our|their|that|this|it|him|them|you|me|us)$/.test(W(i + 2)));
      if ((wrong && b !== 'saw') || saw) {
        const v = saw ? IRREGULAR.see : irr, en = sentenceEnd(i), past = w === 'had' ? -1 : pastTime(sentenceStart(i), en), clip = /'/.test(w) ? t.t.replace(/['\u2019].*$/, '') : '';
        if (/'s$/.test(w) && !/^(?:went|saw|took|gave|wrote)$/.test(b)) { /* he's got */ } else if (past >= 0) { add({ rule: 'verbform', s: t.s, e: tk[i + 1].e, fixes: [clip ? `${clip} ${v.D}` : v.D, `${t.t} ${v.P}`], why: `The sentence names a finished time, so the plain past form “${v.D}” fits.`, safe: true }); i++; continue; }
        else if (saw || clip) { add({ rule: 'verbform', s: t.s, e: tk[i + 1].e, fixes: [`${t.t} ${v.P}`], why: `After “have” the form is “${v.P}”.`, safe: true }); i++; continue; }
      }
    }
    // Yesterday I go; two days ago I see him
    if (/^(?:i|you|he|she|it|we|they)$/.test(w) && b && lex.can(b, 'V') && lex.tier(b) < 2 && !lex.can(b, 'D') && !lex.can(b, 'P') && !STATE.has(b) && tk[i + 1].sp) {
      const from = sentenceStart(i), en = sentenceEnd(i), at = pastTime(from, i), k = tk[i - 1] && tk[i - 1].t === ',' ? i - 1 : i, lead = at >= 0 && (at === k - 1 || (W(at) === 'last' && at === k - 2)) && (at === from || SPAN.test(W(at - 1)) && at - from <= 3), l = lemmaOf(b, lex);
      let tail = false; if (!lead && first(i) && /^(?:i|he|she|we|they)$/.test(w)) { const p = pastTime(i + 2, en), q = p < 0 ? -1 : W(p) === 'last' ? p + 2 : p + 1; tail = p > 0 && q === en && !tk.slice(i + 2, p).some(x => x.k === 'p' || /^(?:that|what|how|who|which|when|because|if|about|and|but|from|than)$/.test(x.lc)); }
      if ((lead || tail) && l && /V/.test(l.forms)) { const d = verbForm(l.lemma, 'D', lex); add({ rule: 'verbform', s: tk[i + 1].s, e: tk[i + 1].e, fixes: [matchCase(tk[i + 1].t, d)], why: `The sentence is about the past, so the verb is “${d}”.`, safe: false }); i++; continue; }
    }
    // Customers has complained, Prices has gone up
    if (first(i) && b && /^(?:has|hasn't|doesn't|was|wasn't|is|isn't)$/.test(b) && (lex.only(w, 'Ss') || PEOPLE.has(w)) && !DEPT.has(w) && !/ics$/.test(w) && lex.tier(w) < 2) {
      const n = /^(?:not|already|now|also|always|never|been)$/.test(W(i + 2)) ? W(i + 3) || W(i + 2) : W(i + 2); if (/^(?:has|hasn't|doesn't)$/.test(b) ? (lex.can(n, 'P') || lex.can(n, 'V') || n === 'been') && (/^has/.test(b) || true) : PEOPLE.has(w) && !!n && !/^(?:a|an|the|key|what|how)$/.test(n)) { const f = { has: 'have', is: 'are', was: 'were', "doesn't": "don't", "hasn't": "haven't", "isn't": "aren't", "wasn't": "weren't" }[b]; add({ rule: 'agreement', s: t.s, e: tk[i + 1].e, fixes: [`${t.t} ${f}`], why: `“${t.t}” is more than one, so the verb is “${f}”.`, safe: true }); i++; continue; }
    }
    // he ran quick, she drives careful, played good
    { const l = w && lemmaOf(w, lex); if (l && ACT.has(l.lemma) && a && !/^(?:a|an|the|my|his|her|our|their|your|this|that|its|some|any|no|of|very|more|in|for|is|was|are|were|be)$/.test(a) && !/'s$/.test(a) && !lex.only(a, 'J')) {
      let j = i + 1; if (/^(?:very|so|too|really|quite|pretty|extremely)$/.test(W(j))) j++; const x = W(j), r = ADV[x], n = W(j + 1);
      if (r && tk[j].sp && (!tk[j + 1] || /^[.!?;,]$/.test(tk[j + 1].t) || /^(?:to|in|on|at|when|because|through|across|down|up|into|with|last|yesterday|today|every|around|during|until|but|for|this)$/.test(n)) && !(/^(?:good|bad)$/.test(x) && (/^(?:for|to|on|at|in|with|and)$/.test(n) && l.lemma !== 'play' && l.lemma !== 'sing' || l.lemma === 'act' || l.lemma === 'eat')) && !(tk[j + 1] && tk[j + 1].t === ',' && lex.can(W(j + 2), 'J')) && !(x === 'good' && /^(?:drink)$/.test(l.lemma))) { add({ rule: 'adverb', s: tk[j].s, e: tk[j].e, fixes: [r], why: `This word tells how someone does something, so it is “${r}”.`, safe: false }); i = j; continue; }
    } }
  }
}
