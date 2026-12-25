// Humanizer rules: the habits that make text sound machine-written, what replaces them, and what only the writer can fix. No DOM in here.
import { compile, find, fill, context, contract, expand, dashes, splits, facts, DET, BE, MODAL } from './rewrite-core.js';
import { resolve, applyEdits, countWords, sentences, lemmaOf } from './lang.js';
import { MORE_STOCK, MORE_OPENERS, openings, frames, chain } from './humanize-more.js';

export const KINDS = {
  stock: 'Stock phrases', inflated: 'Inflated words', opener: 'Filler openers', wordy: 'Long ways to say it', hedge: 'Stacked hedging', notonly: '\u201CNot only\u201D pairs', dash: 'Long dashes', length: 'Long sentences', contraction: 'Contractions', format: 'Leftover formatting',
};
const WHY = {
  stock: 'A stock phrase that shows up in a great deal of generated text.', inflated: 'A bigger word than the sentence needs.', opener: 'The sentence works without this opener.', wordy: 'Fewer words say the same.', hedge: 'One hedge is enough.',
};
export const STOCK = compile([`
{delve} deep? into > {look} into | {explore} | {study}
{delve} deeper into > {look} closer at | {study}
{dive} deep? into > {look} into | {get} into
{unlock} the full potential of > {get} more from | {make} better use of
{unlock} the potential of > {get} more from | {make} better use of
{harness} the power of > {use} | {work} with
{leverage} the power of > {use}
{navigate} the complexities of > {handle} | {deal} with
{navigate} the complex world of > {handle} | {deal} with
{navigate} the challenges of > {handle} | {deal} with
{stand} as a testament to > {show} | {prove}
{serve} as a testament to > {show} | {prove}
{be} a testament to > {show} | {prove}
{serve} as a reminder that > {remind} us that
{serve} as a powerful reminder that > {remind} us that
{shed} light on > {explain} | {show}
{pave} the way for > {make} room for | {lead} to
{embark} on a journey to > {set} out to
{embark} on > {start} | {begin}
{push} the boundaries of > {stretch} | {go} beyond
{raise} the bar for > {improve} | {set} a new level for
{strike} a balance between > {balance}
{strike} the right balance between > {balance}
in this day and age > today | now
in the realm of > in
in the world of > in
in the field of > in
in the heart of > in | in the middle of
in the ever-evolving landscape of > in
in the ever-changing landscape of > in
in the ever-evolving world of > in
the landscape of >
a rich tapestry of > a mix of | many kinds of
a tapestry of > a mix of
a treasure trove of > a lot of | plenty of
a wealth of > a lot of | plenty of
a plethora of > a lot of | plenty of
a myriad of > many | a lot of
a multitude of > many | a lot of
a wide array of > a range of | many kinds of
a vast array of > a range of | many kinds of
a diverse array of > a range of | many kinds of
a diverse range of > a range of | many kinds of
an array of > a range of | several
a game changer > a big change | a real improvement
a game-changer > a big change | a real improvement
at the end of the day, >
when it comes to > for | with
rest assured that >
rest assured, >
look no further than > try
needless to say, >
it goes without saying that >
first and foremost, > first,
last but not least, > finally,
of paramount importance > very important
of utmost importance > very important
of the utmost importance > very important
the importance of this cannot be overstated > this matters a lot
truly unique > unique
stands out as > is
stand out as > are
is nestled in > is in | sits in
are nestled in > are in | sit in
nestled in > in
nestled between > between
nestled among > among
`, MORE_STOCK, ['{play} a crucial/vital/pivotal/key/significant/critical/important/central/major role in', '{help}', { ok: (c, i, j) => c.lex.is(c.W(j + 1), 'G') && c.tk[j + 1] && lemmaOf(c.W(j + 1), c.lex), role: true }],
  ['{play} a crucial/vital/pivotal/key/critical/important/central/major role in', '{matter} for | {be} important for', { ok: (c, i, j) => !!c.W(j + 1) && !c.lex.is(c.W(j + 1), 'G') && !/^(?:how|what|why|that|this|it)$/.test(c.W(j + 1)) }]], { cat: 'stock', why: WHY.stock });
export const OPENER = compile([`
it is important to note that >
it is important to remember that >
it is important to understand that >
it is important to recognize that >
it is important to mention that >
it is worth noting that >
it is worth mentioning that >
it is worth pointing out that >
it's important to note that >
it's important to remember that >
it's important to understand that >
it's important to recognize that >
it's worth noting that >
it's worth mentioning that >
it's worth pointing out that >
it should be noted that >
it should be mentioned that >
it must be noted that >
it is essential to note that >
it is crucial to note that >
it is crucial to understand that >
it is interesting to note that >
please note that >
note that >
in conclusion, >
in summary, >
to sum up, >
to summarize, >
all in all, >
overall, >
ultimately, >
notably, >
importantly, >
more importantly, >
most importantly, >
interestingly, >
essentially, >
basically, >
in essence, >
fundamentally, >
simply put, >
in other words, >
as we all know, >
as previously mentioned, >
as mentioned earlier, >
consequently, > so
therefore, > so
thus, > so
hence, > so
that being said, > still, | but
that said, > still, | but
having said that, > still, | but
with that in mind, > so
in light of this, > so
with that being said, > still, | but
nevertheless, > still, | even so,
nonetheless, > still, | even so,
conversely, > but
on the other hand, > but
in contrast, > but
`, MORE_OPENERS], { cat: 'opener', why: WHY.opener, start: true });
const ADDERS = compile([`
moreover, > | also, | and
furthermore, > | also, | and
additionally, > | also, | and
in addition, > | also, | and
what's more, > | also, | and
equally important, > | also,
on top of that, > | also,
not only that, but > |
`], { cat: 'opener', why: 'The sentence follows on without a formal connector.', start: true });
export const INFLATED = compile([`
{utilize} > {use}
{leverage} > {use}
{facilitate} > {support} | {help} with | {ease}
{boast} > {have} | {offer}
{showcase} > {show}
{underscore} > {show} | {stress}
{bolster} > {strengthen} | {support}
{garner} > {get} | {win} | {earn}
{enhance} > {improve} | {strengthen}
{streamline} > {simplify} | {speed} up
{ascertain} > {find} out | {check}
{endeavor} to > {try} to
{commence} action > {take} action
{commence} > {start} | {begin}
{optimize} > {improve} | {refine}
{spearhead} > {lead}
{elucidate} > {explain}
{exemplify} > {show}
{encompass} > {include} | {cover}
{necessitate} > {require} | {need}
{expedite} > {speed} up
{cultivate} > {build} | {develop}
{foster} > {encourage} | {build}
{navigate} > {handle} | {deal} with
{embark} on > {start}
{unveil} > {show} | {present}
{adhere} to > {follow}
{augment} > {add} to | {increase}
{envision} > {imagine} | {picture}
{galvanize} > {push} | {move}
{delve} into > {look} into
{amplify} > {increase} | {strengthen}
{revolutionize} > {change}
{prioritize} > {put} first
{transcend} > {go} beyond
[crucial] > important | key
[pivotal] > important | key
[paramount] > very important
[vital] > important | key
[robust] > strong | solid | reliable
[seamless] > smooth | easy
[cutting-edge] > modern | new
[state-of-the-art] > modern | new
[groundbreaking] > new
[ever-evolving] > changing
[ever-changing] > changing
[multifaceted] > complex
[meticulous] > careful | thorough
[comprehensive] > full | complete | thorough
[intricate] > complex | detailed
[vibrant] > lively
[bustling] > busy
[numerous] > many
[invaluable] > very useful | very helpful
[noteworthy] > notable
[innovative] > new
[tailored] > custom
seamlessly > smoothly | easily
meticulously > carefully
profoundly > deeply
significantly > greatly | a lot
effortlessly > easily
[holistic] > complete | broad
[unparalleled] > rare
[transformative] > major | big
[compelling] > strong | convincing
[myriad] > many
[indispensable] > essential
[integral] > essential | important
[profound] > deep | strong
[burgeoning] > growing
[ever-growing] > growing
[ever-increasing] > growing
[user-friendly] > easy to use
[hassle-free] > easy
[actionable] > practical
paramount > very important
underpinned by > based on | built on
tirelessly > hard
holistically > as a whole
strategically > carefully
inherently > by nature
individuals > people
endeavors > efforts
methodologies > methods
`], { cat: 'inflated', why: WHY.inflated });
export const WORDY = compile([`
in order to > to
so as to > to
due to the fact that > because
owing to the fact that > because
because of the fact that > because
in light of the fact that > because
despite the fact that > although | even though
in spite of the fact that > although | even though
in the event that > if
in the event of > if there is
at this point in time > now
at this moment in time > now
at the present time > now
at that point in time > then
on a regular basis > regularly | often
on a daily basis > every day | daily
on a weekly basis > every week | weekly
on a monthly basis > every month | monthly
in a timely manner > on time | promptly
on a timely basis > on time | promptly
with regard to > about
with regards to > about
in regard to > about
in regards to > about
with respect to > about
in relation to > about
for the purpose of > for
in the process of > now
in close proximity to > near
prior to > before
subsequent to > after
a large number of > many
a significant number of > many
a considerable number of > many
a growing number of > more and more
the vast majority of > most
the majority of > most
a majority of > most
as well as > and
{have} the ability to > {can}
{have} the capacity to > {can}
{have} the opportunity to > {can}
{make} a decision to > {decide} to
{make} use of > {use}
{take} into consideration > {consider}
{take} into account > {consider}
{conduct} an analysis of > {analyze}
{conduct} research on > {research} | {study}
{provide} assistance to > {help}
{provide} support to > {support}
{come} to the conclusion that > {conclude} that
{be} in need of > {need}
each and every > every | each
any and all > all
subsequently > later | then
whether or not > whether
until such time as > until
the reason why is that > because
the fact that > that
`], { cat: 'wordy', why: WHY.wordy });
export const HEDGE = compile([`
may potentially > may
might potentially > might
could potentially > could
can potentially > can
may possibly > may
might possibly > might
could possibly > could
may perhaps > may
might perhaps > might
perhaps may > may
potentially could > could
potentially may > may
seems to suggest that > suggests that
seem to suggest that > suggest that
appears to suggest that > suggests that
appear to suggest that > suggest that
tends to be generally > is generally
generally speaking, > in general, | mostly,
`], { cat: 'hedge', why: WHY.hedge });
export const SIMPLER = compile([`
{purchase} > {buy}
{obtain} > {get}
{acquire} > {get} | {gain}
{require} > {need}
{assist} > {help}
{provide} > {give} | {offer}
{demonstrate} > {show}
{indicate} > {show} | {suggest}
{attempt} to > {try} to
{ensure} that > {make} sure that
{inquire} > {ask}
{terminate} > {end}
{retain} > {keep}
{remain} > {stay}
{reside} > {live}
{select} > {choose} | {pick}
{implement} > {put} in place | {set} up
{modify} > {change}
{possess} > {have}
{notify} > {tell}
{permit} > {let}
<individual> > <person>
[additional] > more | extra
[sufficient] > enough
[beneficial] > helpful | useful
[essential] > important | needed
[initial] > first
[optimal] > ideal
[entire] > whole
approximately > about | around
frequently > often
currently > now
immediately > right away | at once
rapidly > quickly | fast
primarily > mainly | mostly
furthermore > also
however, > but
`], { cat: 'inflated', why: 'An everyday word does the job.' });
const CASUAL = compile([`
[numerous] > lots of
for example, > say,
{receive} > {get}
very important > really important
very useful > really useful
many > lots of
{discuss} > {talk} about
{contact} > {get} in touch with
`], { cat: 'inflated', why: 'A more relaxed way to put it.' });
const FORMALISH = compile([`
a lot of > a great deal of | many
lots of > many
kids > children
{get} rid of > {remove}
{find} out > {learn}
pretty good > good
really good > very good
gonna > going to
wanna > want to
gotta > have to
kind of > somewhat
`], { cat: 'inflated', why: 'A more professional way to put it.' });

export const DEFAULTS = { tone: 'natural', contractions: 'auto', kinds: Object.keys(KINDS), simpler: true, keep: [] };

// "not only saves time but also cuts costs" -> "saves time and cuts costs", when both halves have the same shape
export function notOnly(c) {
  const out = [], { tk, W, lex } = c, shape = w => (/^(?:in|on|at|by|for|with|to|from|through|about|of)$/.test(w) ? w : DET.has(w) ? 'd' : lex.is(w, 'Z') && !lex.is(w, 'S') ? 'z' : lex.is(w, 'G') ? 'g' : lex.is(w, 'Z') ? 'z' : lex.is(w, 'V') && !lex.is(w, 'N') ? 'v' : lex.is(w, 'J') ? 'j' : lex.can(w, 'V') ? 'v' : lex.is(w, 'N') || lex.is(w, 'S') ? 'n' : '');
  for (let i = 1; i < tk.length; i++) if (W(i) === 'not' && /^(?:only|just|merely|simply)$/.test(W(i + 1)) && !c.starts.has(i)) {
    let j = i + 2; while (j < tk.length && j < i + 24 && W(j) !== 'but' && c.sentOf[j] === c.sentOf[i]) j++; if (W(j) !== 'but') continue; const k = W(j + 1) === 'also' ? j + 2 : j + 1, comma = tk[j - 1].t === ',', inner = tk.slice(i + 2, comma ? j - 1 : j);
    if (inner.some(t => t.k === 'p' && t.t !== '-') || !inner.length) continue; const a = shape(W(i + 2)), b = shape(W(k)); if (!a || a !== b || !c.free(tk[i].s, tk[k].e)) continue;
    out.push({ s: tk[i].s, e: tk[i + 2].s, r: '', cat: 'notonly', why: 'The \u201Cnot only, but also\u201D frame is overused. A plain \u201Cand\u201D says the same.', i, j: i + 1, pair: j }, { s: comma ? tk[j - 1].s : tk[j].s - 1, e: tk[k].s, r: ' and ', cat: 'notonly', why: 'The \u201Cnot only, but also\u201D frame is overused. A plain \u201Cand\u201D says the same.', i: j, j: k - 1, pair: j });
  }
  return out;
}
function formatting(c) {
  const { text } = c, out = [], add = (m, s, e, r, why) => c.free(s, e) && out.push({ s, e, r, cat: 'format', why }); let m;
  for (const re of [/\*\*(?=\S)([^*\n]+?)(?<=\S)\*\*/g, /__(?=\S)([^_\n]+?)(?<=\S)__/g]) while ((m = re.exec(text))) { add(m, m.index, m.index + 2, '', 'These marks make text bold in a chat window and show up as signs everywhere else.'); add(m, m.index + m[0].length - 2, m.index + m[0].length, '', 'These marks make text bold in a chat window and show up as signs everywhere else.'); }
  const h = /^[ \t]*#{1,6}[ \t]+/gm; while ((m = h.exec(text))) add(m, m.index, m.index + m[0].length, '', 'This mark makes a heading in a chat window and shows up as a sign everywhere else.');
  const e = /[ \t]?(?:\p{Extended_Pictographic}|\p{Regional_Indicator}{2})(?:\uFE0F|\u200D\p{Extended_Pictographic}|\p{Emoji_Modifier})*[ \t]?/gu; while ((m = e.exec(text))) if (!/[\u00A9\u00AE\u2122]/.test(m[0])) { const l = /^[ \t]/.test(m[0]), r = /[ \t]$/.test(m[0]), edge = m.index === 0 || text[m.index - 1] === '\n'; add(m, m.index, m.index + m[0].length, l && r && !edge ? ' ' : '', 'Icons in front of lines are a habit of chat assistants.'); }
  return out;
}

// openers, also the ones that follow another opener: "In today's market, it is important to note that ..."
export function lead(c) { const { out, opened } = openings(c), added = opened.filter(i => i >= 0 && !c.starts.has(i)); added.forEach(i => c.starts.add(i)); const a = adders(c); for (const x of a) { const i = x.j + 1; if (x.r === '' && c.tk[i] && !c.starts.has(i)) { c.starts.add(i); added.push(i); } } const again = openings({ ...c, sents: c.sents.map(s => { const x = a.find(y => y.r === '' && y.s === s.s); return x ? { ...s, s: x.e } : s; }) }).out, b = find(c, OPENER); added.forEach(i => c.starts.delete(i)); return resolve([...out, ...a, ...again, ...b]); }
// phrases, with "plays a key role in fostering engagement" seen as one phrase
export function stockOf(c) { const list = find(c, STOCK); return list.map(x => role(c, x)).filter(Boolean); }
// "moreover" and its family go; an "also" is one click away
export function adders(c) { return find(c, ADDERS).map(x => ({ ...x, alts: ['', ...x.alts.map(a => a + ' ')] })); }

export function humanize(text, lex, opts = {}) {
  const o = { ...DEFAULTS, ...opts }, on = k => o.kinds.includes(k), c = context(text, lex, { keep: o.keep }); let list = [];
  if (on('format')) list.push(...formatting(c));
  if (on('dash')) list.push(...dashes(c));
  if (on('opener')) { list.push(...lead(c)); }
  if (on('hedge')) list.push(...find(c, HEDGE)); if (on('stock')) list.push(...frames(c), ...stockOf(c)); if (on('notonly')) list.push(...notOnly(c)); if (on('wordy')) list.push(...find(c, WORDY).filter(x => fits(c, x)));
  if (on('inflated')) { list.push(...find(c, INFLATED).filter(x => fits(c, x))); if (o.tone === 'casual') list.push(...find(c, CASUAL).filter(x => fits(c, x))); if (o.tone === 'professional') list.push(...find(c, FORMALISH)); else if (o.simpler) list.push(...find(c, SIMPLER).filter(x => fits(c, x))); }
  if (on('contraction')) { const mode = o.contractions === 'auto' ? (o.tone === 'professional' ? 'keep' : 'use') : o.contractions; if (mode === 'use') list.push(...contract(c)); if (mode === 'full') list.push(...expand(c)); }
  if (on('length')) list.push(...splits(c));
  list = vary(c, chain(dropHalves(resolve(list))).map(x => ({ ...x, from: text.slice(x.s, x.e) })).filter(x => facts(x.from) === facts(x.r) || x.cat === 'format'));
  list.forEach(x => { x.alts = [x.r, ...(x.alts || []).filter(a => a !== x.r)]; }); let open = 0; for (const x of list) if (/[()]/.test(x.r) && x.dash) { if (x.r === ' (') open = x.s; x.pair = 'b' + open; }
  return { edits: list, flags: flags(c, list), c };
}
// "plays a key role in improving health" -> "helps improve health"
export function role(c, x) {
  if (!x.entry.role) return x; const n = x.j + 1, l = lemmaOf(c.W(n), c.lex); if (!l || !c.free(x.s, c.tk[n].e)) return null;
  for (const t of [STOCK, INFLATED]) for (const e of t.index.get(c.W(n)) || []) { if (!e.els[0].v || (t === INFLATED && e.els.length > 1) || !e.els.every((el, k) => c.tk[n + k] && el.f.has(c.tk[n + k].lc))) continue; const end = n + e.els.length - 1, alts = e.outs.map(o => fill(c, o, { i: n, code: 'V', num: '' })).filter(Boolean).map(a => x.r + ' ' + a); if (alts.length && c.free(x.s, c.tk[end].e)) return { ...x, e: c.tk[end].e, r: alts[0], alts, j: end }; }
  return { ...x, e: c.tk[n].e, r: x.r + ' ' + l.lemma, alts: [x.r + ' ' + l.lemma], j: n };
}
// two different words close together should not both become the same everyday word
export function vary(c, list) { for (let k = 1; k < list.length; k++) { const x = list[k], o = list.slice(Math.max(0, k - 3), k).find(y => y.r && y.i !== undefined && x.i - y.i < 22 && y.r.toLowerCase() === x.r.toLowerCase() && y.from.toLowerCase() !== x.from.toLowerCase()); if (o && x.alts && x.alts.length > 1 && x.entry) x.r = x.alts.find(a => a.toLowerCase() !== x.r.toLowerCase()); } return list; }
// is there such a word in the next few, before the sentence ends
export const near = (c, j, n, w) => { for (let i = j + 1; i <= j + n && c.tk[i]; i++) { if (/^[.!?;:]$/.test(c.tk[i].t)) return false; if (c.tk[i].lc === w) return true; } return false; };
// words around a match that make the everyday word wrong
export function fits(c, x) {
  const { W } = c, p = W(x.i - 1), n = W(x.j + 1), w = W(x.i), nt = c.tk[x.j + 1], pat = x.entry.pat;
  if (/^\{(?:provide|obtain|acquire|purchase|require|retain|utilize|leverage|enhance|optimize|facilitate|foster|cultivate|bolster|encompass|necessitate|amplify|expedite|implement|modify|possess|select|receive|discuss|contact|garner|showcase|underscore|streamline)\}$/.test(pat)) { // needs an object after it
    if (!n || (nt && nt.k === 'p')) return false; if (/^(?:for|to|by|in|on|at|with|and|or|but|that|from|as|when|if)$/.test(n)) return false; }
  if (pat === '{receive}') return !/^(?:have|has|had|been|be|is|was|were|are)$/.test(p) && !/^(?:yet|not|just|already)$/.test(p); if (pat === '{provide}') return !/^(?:it|this|these|those|one)$/.test(n) && !/^(?:you|us|them|me|him|her|users?|customers?|people|students?|readers?|employees|teams|companies|businesses|patients|clients)$/.test(n) && !(DET.has(n) && c.tk.slice(x.j + 2, x.j + 7).some(t => t.lc === 'with')) && !c.tk.slice(x.j + 1, x.j + 6).some(t => /^(?:with|that)$/.test(t.lc));
  if (pat === '{require}') return !near(c, x.j, 8, 'to') && !BE.has(p) && !/^(?:is|are|be)$/.test(p) && !/^(?:that|by)$/.test(n) && !(c.lex.is(w, 'D') && DET.has(p));
  if (pat === '{permit}') return false; if (pat === '{remain}') return c.lex.can(n, 'J') && !DET.has(n); if (pat === '{assist}') return /^(?:you|us|them|me|him|her|people|customers|users|students)$/.test(n);
  if (pat === '{prioritize}') return false; if (pat === '{indicate}' || pat === '{demonstrate}') return /^(?:that|how|the|a|an|their|our|your)$/.test(n); if (pat === '{notify}') return n !== 'by' && !BE.has(p); if (pat === '{acquire}' && BE.has(p)) return false;
  if (pat === '{terminate}' || pat === '{commence}' || pat === '{possess}') return !BE.has(p) || pat !== '{possess}'; if (pat === '{select}') return !c.lex.can(p, 'J') && !DET.has(p) && !/^(?:from)$/.test(n); if (pat === '{underscore}' || pat === '{showcase}') return DET.has(n) || /^(?:how|why|that|what|new)$/.test(n) || c.lex.can(n, 'J') || c.lex.can(n, 'S');
  if (pat === '[additional]') return !DET.has(p) && (c.lex.is(n, 'S') || /^(?:information|time|help|support|work|space|money)$/.test(n)); if (pat === '[sufficient]') return !DET.has(p); if (pat === '[initial]') return DET.has(p); if (pat === '[entire]') return /^(?:the|this|an|our|your|their|my)$/.test(p) && c.lex.is(n, 'N'); if (pat === '[numerous]') return !DET.has(p) && !!n && c.lex.can(n, 'S') | c.lex.can(n, 'J'); if (pat === '{boast}') return w !== 'boasting' && (DET.has(n) || (nt && nt.k === 'n')); if (pat === '[essential]') return BE.has(p) && !/^(?:oils?|workers?)$/.test(n);
  if (pat === '[vital]') return !/^(?:signs?|organs?|records)$/.test(n); if (pat === '[comprehensive]') return !/^(?:insurance|school|cover|exam)$/.test(n); if (pat === '[tailored]') return !!n && !/^(?:to|for|and|suits?|jackets?)$/.test(n); if (pat === '[invaluable]' || pat === '[paramount]') return BE.has(p) || (!!n && pat === '[invaluable]' && DET.has(p)); if (pat === '[innovative]' || pat === '[groundbreaking]') return !!n && c.lex.can(n, 'N') | c.lex.can(n, 'S') && p !== 'new';
  if (pat === 'significantly') return !/statistic|\bp\s*[<=]|signifi\w+ level/i.test(c.text) &&( c.lex.can(n, 'D') || c.lex.can(n, 'V') || c.lex.can(p, 'V') ? !/^(?:more|less|better|higher|lower|faster|larger|smaller)$/.test(n) : false); if (pat === 'approximately') return !!nt && (nt.k === 'n' || c.lex.known(n)); if (pat === 'currently') return !BE.has(p) && c.starts.has(x.i) ? nt && nt.t === ',' : false; if (pat === 'furthermore') return false;
  if (pat === 'as well as') { const q = c.tk[x.i - 1]; const pre = c.tk.slice(Math.max(0, x.i - 8), x.i); return q && q.t !== ',' && !/^(?:is|are|was|were|be|do|does|did|can|will|have|has|works?|worked|just|known|not|perform|performs)$/.test(p) && !c.lex.is(p, 'V') && !c.lex.is(n, 'G') && !PRONS.test(n) && !pre.some(t => t.lc === 'and' || t.t === ',') && !near(c, x.j, 7, 'and'); }
  if (pat === 'the fact that') return /^(?:shows?|means?|proves?|mention|mentions|know|knows|accept|note|forget|remember|notice|noticed|realize|realized)$/.test(p); if (pat === 'in the process of') return false; if (pat === 'whether or not') return !(nt && nt.k === 'p') && !!n; if (pat === 'in the event of') return /^(?:a|an)$/.test(n);
  if (/^\{have\} the/.test(pat)) return !MODAL.has(p) && p !== 'to' && !/^(?:will|not|n't|having)$/.test(p) && w !== 'having' && !c.lex.can(p, 'R'); if (pat === '{take} into consideration' || pat === '{take} into account') return !!n && !/^(?:when|by|and|for|in|as|that|how|if|before)$/.test(n) && !(nt && nt.k === 'p');
  if (/^(?:the|a) (?:vast )?majority of$/.test(pat)) return !/^(?:the|our|your|my|his|her|their|these|those|this|that|its)$/.test(n); if (pat === 'many') return !DET.has(p) && !/^(?:how|so|as|too|not|very|of|have|are|is|were)$/.test(p) && c.lex.can(n, 'S'); if (pat === 'for example,') return c.starts.has(x.i);
  if (pat === '<individual>') return /^(?:an|each|every|the|one|this|that|any)$/.test(p) && !c.lex.can(n, 'N') && !c.lex.can(n, 'S'); if (pat === 'however,') return c.starts.has(x.i);
  return true;
}
const PRONS = /^(?:i|you|he|she|it|we|they)$/;
// halves that only make sense together: two brackets, "not only" with "and"
function dropHalves(list) { const pairs = new Map(); for (const x of list) if (x.pair) pairs.set(x.pair, (pairs.get(x.pair) || 0) + 1); const open = list.filter(x => x.r === ' (').length, close = list.filter(x => x.r === ') ').length; return list.filter(x => (!x.pair || pairs.get(x.pair) === 2) && (open === close || !/[()]/.test(x.r))); }

// ---------- what only the writer can fix ----------
export const FLAG_WHY = {
  hedge: 'Makes a claim and steps back from it. Say it plainly, or say what makes you unsure.', source: 'Says that someone found or believes this, but not who. Name the source or drop the claim.', notjust: 'The \u201Cnot this, but that\u201D contrast turns up in nearly every generated text. Say what it is and stop there.', triple: 'Three things in a row, as so often. Keep the one or two that matter, or give a real detail about each.', whether: 'Speaks to everyone at once. Pick the reader you mean.', tail: 'The part after the comma adds a claim without proof. Cut it, or say what happened.',
  question: 'A question that is answered at once is a stage trick. Start with the answer.', empty: 'This could close any text on any subject. End on your last real point.', vague: 'Praise without a detail. Give a number, a name or an example.', even: 'Several sentences in a row have almost the same length. Shorten one or join two.', long: 'A long sentence that could not be split safely. Try to make two of it.', imagine: 'A stock opening. Begin with the point or with something that happened.',
};
const FLAGS = [
  ['hedge', /\bit (?:could|can|may|might) be (?:argued|said) that\b|\barguably\b|\bsome (?:would|might) (?:say|argue)\b|\bto some extent\b|\bin (?:many|some) ways\b/i],
  ['source', /\b(?:studies|research|experts?|scientists|researchers|surveys|statistics|many people|critics|observers|industry reports|evidence)\s+(?:have\s+|has\s+|widely\s+|often\s+)?(?:shows?|shown|suggests?|suggested|agrees?|believe|say|indicates?|found|finds|argue|proves?|proven|recommend)\b|\bit is (?:widely|generally|commonly) (?:believed|accepted|known|regarded)\b/i],
  ['notjust', /\b(?:is|are|was|were)(?:n't|n\u2019t| not)\s+(?:just|only|merely|simply)\b[^.!?]{2,120}?(?:[,;\u2014]\s*(?:it|they|he|she|this|that)(?:'s|\u2019s|'re|\u2019re| is| are)|\bbut\b)|\b(?:more than just|not just about|not only\b[^.!?]{2,120}\bbut\b)|\bnot just\b[^.!?]{2,120}\bbut\b/i],
  ['whether', /^\s*whether you(?:'re|\u2019re| are)\b[^.!?]*\bor\b/i],
  ['tail', /,\s*(?:thereby\s+|thus\s+|further\s+)?(?:highlighting|underscoring|emphasizing|showcasing|reflecting|demonstrating|solidifying|cementing|fostering|ensuring|contributing to|paving the way|making it (?:a|an) (?:ideal|perfect|great|excellent))\b[^.!?]*[.!?]/i],
  ['empty', /\b(?:the (?:possibilities|opportunities) are (?:endless|limitless)|the future (?:looks bright|is bright|of [^.!?]{2,40} is (?:bright|here))|only time will tell|the journey (?:is just beginning|has only just begun)|a brighter future|a step in the right direction|one thing is (?:clear|certain)|continues? to (?:evolve|shape)|embrace the (?:future|change|journey))\b/i],
  ['vague', /\b(?:truly|incredibly|remarkably|undeniably|exceptionally|unparalleled|unmatched|world-class|second to none|breathtaking|unforgettable|must-(?:have|visit|see)|exceptional (?:service|quality|value|results|experience)|tirelessly|we have you covered|something for everyone|next level|to new heights)\b/i],
  ['imagine', /^\s*(?:imagine (?:a|an|being|having|walking|waking)|picture this|have you ever wondered|in a world where|welcome to|let(?:'|\u2019)s (?:dive|explore|delve|face it)|are you (?:looking for|tired of|ready to))\b/i],
];
function flags(c, edits) {
  const out = [], { text } = c, len = c.sents.map(s => countWords(text.slice(s.s, s.e))), triples = [];
  c.sents.forEach((s, n) => {
    const t = text.slice(s.s, s.e), why = []; for (const [k, re] of FLAGS) if (re.test(t) && !(k === 'notjust' && edits.some(x => x.cat === 'notonly' && x.s >= s.s && x.e <= s.e)) && !(/^(?:whether|empty|imagine)$/.test(k) && edits.some(x => x.r === '' && x.s <= s.s && x.e >= s.s + 12 || (k === 'whether' || k === 'empty') && x.r === '' && x.s >= s.s && x.s <= s.s + 2 && x.e - x.s > 12))) why.push(k);
    const nx = c.sents[n + 1]; if (!why.includes('notjust') && nx && /(?:\bnot|n['\u2019]t) (?:about|just|only)\b/i.test(t) && /^(?:it|this|that|they)(?:['\u2019]s|['\u2019]re| is| are)\b/i.test(text.slice(nx.s, nx.e))) why.push('notjust');
    if (/\?["\u201D]?$/.test(t) && len[n] <= 9 && c.sents[n + 1] && c.sents[n + 1].p === s.p && len[n + 1] <= 12 && /^(?:the|and|so|what|why|how|but)\b/i.test(t) && !/^["\u201C]/.test(t)) why.push('question');
    if (/(?<![\p{L},]\s*,[^,]{1,40}),?\s*\b([\p{L}-]+(?: [\p{L}-]+){0,2}), ([\p{L}-]+(?: [\p{L}-]+){0,2}),? and ([\p{L}-]+(?: [\p{L}-]+){0,2})\b/u.test(t) && (t.match(/,/g) || []).length <= 3) triples.push([n, why]);
    if (len[n] > 32 && !edits.some(x => (x.split || x.dash && x.r === '. ') && x.s > s.s && x.e < s.e)) why.push('long');
    if (why.length || triples.some(x => x[0] === n)) out.push({ n, s: s.s, e: s.e, why, text: t });
  });
  if (triples.length > 1) for (const [n, why] of triples) why.push('triple');
  const after = rhythm(applyEdits(text, edits).text); for (const r of after.runs) { const s0 = after.list[r[0]]; const src = c.sents[Math.min(c.sents.length - 1, r[0])]; if (s0 && src) { const f = out.find(x => x.n === src.n || x.s === src.s); if (f) { if (!f.why.includes('even')) f.why.push('even'); } else out.push({ s: src.s, e: src.e, why: ['even'], text: text.slice(src.s, src.e) }); } }
  return out.filter(x => x.why.length).sort((a, b) => a.s - b.s);
}

// ---------- rhythm: the length of every sentence ----------
export function rhythm(text) {
  const list = sentences(text).filter(s => s.stop || !s.bullet).map(s => ({ ...s, words: countWords(text.slice(s.s, s.e)) })), runs = []; let a = 0;
  for (let i = 1; i <= list.length; i++) { const seg = list.slice(a, i + 1).map(x => x.words); if (i < list.length && list[i].p === list[a].p && Math.max(...seg) - Math.min(...seg) <= 3) continue; if (i - a >= 4) runs.push([a, i - 1]); a = i; }
  const w = list.map(x => x.words), mean = w.reduce((x, y) => x + y, 0) / (w.length || 1), sd = Math.sqrt(w.reduce((x, y) => x + (y - mean) ** 2, 0) / (w.length || 1));
  return { list, runs, mean, sd, min: Math.min(...w, 1e9), max: Math.max(...w, 0), varied: w.length > 1 && sd / (mean || 1) >= 0.35 && Math.max(...w) - Math.min(...w) >= 8 };
}
