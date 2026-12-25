// Paraphraser rules: one table per mode, plus sentence order, joins and splits. A plain sentence with nothing safe to change stays as it is. No DOM in here.
import { compile, find, context, contract, expand, dashes, splits, facts, hasVerb, startsClause, DET, BE, HAVE, PRON, MODAL } from './rewrite-core.js';
import { moves } from './clause-core.js';
import { WORDING } from './paraphrase-words.js';
import { frames } from './humanize-more.js';
import { near, INFLATED, WORDY, SIMPLER, HEDGE, STOCK, OPENER, lead, stockOf, notOnly, role, fits, vary } from './humanize-core.js';
import { matchCase, resolve, isCap, countWords, cap } from './lang.js';

export const MODES = {
  simpler: { t: 'Simpler', d: 'Everyday words and shorter sentences.' }, shorter: { t: 'Shorter', d: 'Same points, fewer words.' }, formal: { t: 'Formal', d: 'Full forms and businesslike words.' }, casual: { t: 'Casual', d: 'Contractions and relaxed words.' }, smoother: { t: 'Smoother', d: 'Joins choppy sentences, splits long ones and varies the wording.' },
};
export const KINDS = { phrase: 'Phrases', word: 'Words', voice: 'Active and passive', link: 'Linking words', trim: 'Words left out', order: 'Sentence order', join: 'Joined sentences', length: 'Split sentences', dash: 'Long dashes', contraction: 'Contractions' };
const P = { cat: 'phrase', why: 'The same thing said another way.' }, W = { cat: 'word', why: 'A word with the same meaning here.' }, T = { cat: 'trim', why: 'The sentence says the same without it.' };

// ---- every mode ----
const PHRASES = compile([`
as a result of > because of
due to > because of
in addition to > besides | along with
instead of > rather than
for example, > for instance,
for instance, > for example,
a number of > several
at first > initially
in the past > previously
most of the time > usually
right away > immediately
all over the world > around the world | worldwide
around the world > worldwide | across the world
throughout the world > around the world | worldwide
{take} place > {happen}
{look} for > {search} for
{carry} out > {conduct} | {perform}
{point} out > {note} | {mention}
{put} off > {delay} | {postpone}
{deal} with > {handle} | {manage}
{think} about > {consider}
{arrive} at > {reach}
{go} back to > {return} to
{speak} to > {talk} to
{increase} by > {rise} by | {grow} by
{decrease} by > {fall} by | {drop} by
{come} up with > {think} of | {develop}
{be} responsible for > {be} in charge of
{be} located in > {be} in
{be} made up of > {consist} of
in spite of > despite
as long as > provided that | if
even though > although
although > even though | though
the reason for > the cause of
in the future > later | in time
on the other hand, > by contrast, | then again,
as well > too
a wide range of > many kinds of | a broad range of
a lack of > a shortage of | too little
a variety of > different | several
`], P);
const WORDS = compile([`
{begin} > {start}
{choose} > {pick} | {select}
{complete} > {finish}
{examine} > {study} | {check}
{happen} > {occur}
{gather} > {collect}
{construct} > {build}
{shut} > {close}
{accomplish} > {achieve}
[difficult] > hard | tough
[large] > big
[rapid] > fast | quick
[entire] > whole
[whole] > entire
[various] > different | several
[helpful] > useful
[useful] > helpful
[main] > primary
often > frequently | regularly
usually > normally | generally
almost > nearly
nearly > almost
quickly > fast | rapidly
mainly > mostly | chiefly
mostly > mainly | largely
perhaps > maybe
maybe > perhaps
immediately > at once | right away
sometimes > at times | now and then
currently > now | at present
previously > earlier | before
only > just
`], W);

// ---- simpler ----
const EASY = compile([`
{construct} > {build}
{consume} > {use} | {eat}
{conclude} > {end} | {finish}
{determine} > {find} out | {decide}
{establish} > {set} up | {start}
{comprehend} > {understand}
{accumulate} > {collect} | {gather}
{allocate} > {give} | {set} aside
{evaluate} > {check} | {judge}
{exceed} > {go} over | {pass}
{initiate} > {start} | {begin}
{maintain} > {keep}
{mitigate} > {reduce} | {ease}
{participate} in > {take} part in | {join}
{perceive} > {see}
{relocate} > {move}
{resolve} > {fix} | {settle}
{reveal} > {show}
{transmit} > {send}
{verify} > {check} | {confirm}
{accompany} > {go} with
{collaborate} > {work} together
{contribute} to > {add} to | {help} with
[adequate] > enough
{be} located in > {be} in
{be} able to > {can}
{inform} > {tell}
[complex] > complicated
[considerable] > large | big
[crucial] > very important
[detrimental] > harmful
[diverse] > different | varied
[fundamental] > basic | main
[inexpensive] > cheap
[prominent] > well-known
[subsequent] > next | later
[widespread] > common
[severe] > serious | bad
[primary] > main
{transform} > {change}
{recommend} > {suggest}
{convert} into > {turn} into
{date} back to > {go} back to
{attend} > {come} to | {go} to
{assess} > {check} | {judge}
{adhere} to > {follow} | {stick} to
{comply} with > {follow} | {meet}
{depart} > {leave}
{persist} > {last} | {go} on
{allege} > {claim}
{designate} > {name} | {choose}
{forward} > {send}
{enquire} > {ask}
{encounter} > {meet} | {face}
roughly > about | around
entirely > fully | wholly
nevertheless > still
numerous > many
annually > every year | yearly
gradually > slowly | bit by bit
particularly > especially
simultaneously > at the same time
sufficiently > enough
whereas > while
regarding > about
concerning > about
upon > on
despite > even with
due to > because of
with the exception of > except for
in accordance with > under | following
in the absence of > without
`, ['therefore,', 'so', { start: true }], ['consequently,', 'so', { start: true }], ['thus,', 'so', { start: true }]], { cat: 'word', why: 'A simpler word for the same thing.' });

// ---- shorter ----
const TRIM = compile([`
very >
really >
quite >
actually >
basically >
literally >
simply >
truly >
absolutely >
completely >
totally >
extremely >
it is important to note that >
it is worth noting that >
it should be noted that >
please note that >
as a matter of fact, >
in actual fact, >
for all intents and purposes, >
needless to say, >
in conclusion, >
in general, >
`], T);
const TIGHT = compile([`
as a result of > because of
in spite of > despite
at all times > always
a number of > several
a lot of > much | many
a lot more > much more
in the future > later
in the past > before
more than > over
less than > under
{make} an attempt to > {try} to
{make} changes to > {change}
{make} improvements to > {improve}
{make} a list of > {list}
{give} an explanation of > {explain}
{give} permission to > {allow} | {let}
{have} an effect on > {affect}
{have} an impact on > {affect}
{have} to > {must}
{put} emphasis on > {stress}
{take} action to > {act} to
{take} steps to > {act} to
{be} able to > {can}
{come} to an agreement > {agree}
{reach} an agreement > {agree}
{reach} a decision > {decide}
{hold} a meeting > {meet}
{carry} out > {do}
{get} in touch with > {contact}
{talk} about > {discuss}
{think} about > {consider}
in most cases > usually
in some cases > sometimes
in many cases > often
from time to time > sometimes
the reason is that > because
on the grounds that > because
is a person who > 
until such time as > until
with the exception of > except
with the help of > with | using
by means of > by | with
during the course of > during
in the course of > during
in the vicinity of > near
on top of that, > also,
in addition, > also,
as well as > and
all of the > all the
half of the > half the
end result > result
final outcome > outcome
past history > history
future plans > plans
advance planning > planning
free gift > gift
added bonus > bonus
close together > close
completely finished > finished
absolutely essential > essential
basic fundamentals > basics
each individual > each
repeat again > repeat
combine together > combine
combined together > combined
`], { cat: 'phrase', why: 'Fewer words, same meaning.' });

// ---- formal ----
const FORMAL = compile([`
due to the fact that > because
in order to > to
at the end of the day, > ultimately,
{help} > {assist}
{need} > {require}
{ask} for > {request}
{ask} about > {inquire} about
{find} out > {determine} | {learn}
{give} up > {abandon}
{put} off > {postpone}
{look} into > {investigate} | {examine}
{talk} about > {discuss}
{get} rid of > {remove} | {eliminate}
{get} in touch with > {contact}
{point} out > {note} | {indicate}
{go} up > {increase} | {rise}
{go} down > {decrease} | {decline}
{want} to > {wish} to
{let} us know > {inform} us
{let} me know > {inform} me
{make} sure > {ensure}
{deal} with > {address} | {handle}
{carry} out > {conduct}
{think} about > {consider}
{end} up > {finish}
{show} that > {demonstrate} that | {indicate} that
kids > children
kid > child
guys > colleagues
folks > people
gonna > going to
wanna > want to
gotta > have to
kinda > somewhat
lots of > many
a bunch of > several | a number of
right now > at present | currently
right away > immediately
these days > at present | currently
in the end > ultimately
all the time > constantly
more and more > increasingly | an increasing number of
pretty much > largely | almost
[big] > large
[enough] > sufficient
[tough] > difficult
[hard] > difficult
[cheap] > inexpensive
[whole] > entire
maybe > perhaps
sure, > certainly,
anyway, > in any case,
plus, > in addition,
like > such as
okay > acceptable
thanks for > thank you for
thanks, > thank you,
hi > hello
`, ['but', 'however,', { start: true }], ['so,', 'therefore,', { start: true }], ['so', 'therefore,', { start: true }], ['also,', 'in addition,', { start: true }]], { cat: 'word', why: 'A more formal way to put it.' });

// ---- casual ----
const RELAXED = compile([`
{purchase} > {buy}
{require} > {need}
{obtain} > {get}
{receive} > {get}
{assist} > {help}
{attempt} to > {try} to
{discuss} > {talk} about
{inform} > {tell}
{conclude} > {wrap} up | {finish}
{ensure} that > {make} sure
{request} > {ask} for
{repair} > {fix}
{select} > {pick}
{consider} > {think} about
{inquire} > {ask}
{postpone} > {put} off
{investigate} > {look} into
{remove} > {get} rid of
children > kids
[excellent] > great
[difficult] > tough | hard
[numerous] > lots of | many
[significant] > big
[large] > big
[additional] > more | extra
[sufficient] > enough
[satisfactory] > fine | good
[essential] > really important
very > really
extremely > really
a great deal of > a lot of
a large number of > lots of
a significant number of > lots of
approximately > around | about
currently > right now
immediately > right away
frequently > a lot | often
perhaps > maybe
furthermore, > plus, | also,
moreover, > plus, | also,
additionally, > plus, | also,
in addition, > plus, | also,
nevertheless, > still,
for instance, > for example,
prior to > before
regarding > about
thank you for > thanks for
hello > hi
dear all, > hi everyone,
sincerely, > thanks,
`, ['however,', 'but', { start: true }], ['therefore,', 'so', { start: true }], ['consequently,', 'so', { start: true }]], { cat: 'word', why: 'A more relaxed way to put it.' });

// ---- words around a match that make a swap wrong ----
const UNITS = /^(?:\d|one|two|three|four|five|six|seven|eight|nine|ten|twenty|thirty|fifty|a hundred|half)/;
function safe(c, x) {
  const w = c.W(x.i), p = c.W(x.i - 1), n = c.W(x.j + 1), nt = c.tk[x.j + 1], pat = x.entry.pat, { lex } = c, noun = q => lex.can(q, 'N') || lex.can(q, 'S'), end = !nt || nt.k === 'p';
  if (/^\{[^ ]+\}$/.test(pat)) { // one verb: it needs an object, unless the pair works without one
    const free = /^\{(?:begin|start|happen|collaborate|relocate|commence|shut)\}$/.test(pat);
    if (/^(?:up|out|off|down|over|on|into|away|back|through|around|together|for|with|from|as|by)$/.test(n) && !(free && /^(?:on|with|in)$/.test(n))) return false;
    if (!free && (end || /^(?:to|that|in|at|and|or|but|when|if|is|are|was|were)$/.test(n))) return false; if (lex.is(w, 'G') && (DET.has(p) || lex.can(p, 'J') && !BE.has(p) && !/^(?:by|for|of|in|and)$/.test(p) || noun(n) && !DET.has(n) && (c.starts.has(x.i)))) return false;
    if (DET.has(p) && !/^(?:that|this)$/.test(p)) return false; if (BE.has(p) && !lex.is(w, 'G') && !/^(?:purchase|buy|receive|repair|fix|collect|gather|construct|obtain|complete|reduce|establish|evaluate|verify|resolve|select|choose)$/.test(pat.slice(1, -1))) return false; if (BE.has(p) && lex.can(w, 'J') && end) return false;
  }
  switch (pat) {
    case '[primary]': return !/^(?:school|schools|care|key|colors?|elections?|source)$/.test(n) && noun(n); case '{attend}': return false; case '{recommend}': return DET.has(n) || lex.is(n, 'G') || n === 'that' || lex.can(n, 'S'); case '{transform}': return DET.has(n) || noun(n); case 'roughly': return !!nt && (nt.k === 'n' || UNITS.test(n)); case '{forward}': return DET.has(n) && !/^(?:look|looking|looks|looked|move|step|go)$/.test(p) && w !== 'forward'; case '{respond}': return end; case '{encounter}': return DET.has(n) || noun(n); case '{designate}': return DET.has(n); case '{persist}': case '{depart}': return end && !BE.has(p); case 'numerous': return !DET.has(p) && lex.can(n, 'S') || lex.can(n, 'J'); case 'nevertheless': return false;
    case '{help}': return /^(?:you|us|them|me|him|her|people|customers|users|students|clients|patients|visitors)$/.test(n) && !/^(?:\p{L}+)$/u.test('') && !['to', 'with', 'in'].includes('') && (() => { const q = c.tk[x.j + 2]; return !q || q.k === 'p' || q.lc === 'with' || q.lc === 'in'; })();
    case '{need}': return !!n && n !== 'to' && !MODAL.has(p) | p === 'will' && (DET.has(n) || noun(n)) && !near(c, x.j, 7, 'to');
    case '{want} to': case '{try} to': case '{attempt} to': return !BE.has(p) || w.endsWith('ing'); case '{start}': return !!n && (DET.has(n) || noun(n)) && !/^(?:to|over|up)$/.test(n) && w !== 'starts'; case '{begin}': return !/^(?:to)$/.test(p) || true;
    case '{have} to': return !MODAL.has(p) && p !== 'to' && /^(?:have|has)$/.test(w) && !/^(?:not|ever|never)$/.test(p) && lex.can(n, 'V') && !/^(?:we|i|you|they|he|she|it)$/.test(n) && !/^(?:what|all|much|little|something|nothing|work|lot|time|money|question|ability|right|chance|will)$/.test(p); case '{be} able to': return /^(?:is|are|am)$/.test(w) && !/^(?:being|been|not|to)$/.test(p) && !MODAL.has(p);
    case '{make} sure': return n === 'that' || c.W(x.j + 1) === 'you' || DET.has(n); case '{fix}': return DET.has(n); case '{complete}': return DET.has(n) || lex.can(n, 'N'); case '{discover}': return DET.has(n) || noun(n); case '{reduce}': case '{examine}': case '{choose}': case '{gather}': return DET.has(n) || noun(n) && !/^(?:to|from|between)$/.test(n);
    case '{happen}': return n !== 'to' && !MODAL.has(p); case '{maintain}': return DET.has(n) && !/^(?:that)$/.test(n); case '{resolve}': return DET.has(n) && n !== 'that'; case '{conclude}': return DET.has(n) && n !== 'that'; case '{determine}': return DET.has(n) || /^(?:how|what|why|which|whether|who|when|where)$/.test(n); case '{establish}': return /^(?:a|an|new)$/.test(n); case '{consume}': return DET.has(n) || noun(n); case '{request}': return DET.has(n) && !DET.has(p); case '{contact}': return !DET.has(p) && (DET.has(n) || /^(?:us|me|him|them)$/.test(n)); case '{consider}': return DET.has(n) || lex.is(n, 'G'); case '{discuss}': return DET.has(n) || noun(n); case '{reveal}': return DET.has(n) || n === 'that'; case '{ensure} that': return true; case '{remove}': return DET.has(n) && !/^(?:any|this|that)$/.test(n) | n === 'this' && !near(c, x.j, 7, 'from'); case '{inform}': return /^(?:you|us|me|them|him|her|the|your|our|all|customers)$/.test(n) && !BE.has(p);
    case '[large]': case '[big]': case '[main]': case '[whole]': case '[great]': case '[hard]': case '[tough]': case '[cheap]': case '[significant]': case '[considerable]': case '[enough]': case '[rapid]': case '[quick]': case '[useful]': case '[helpful]': case '[severe]': case '[complex]': case '[diverse]': case '[fundamental]': {
      if (pat === '[enough]') return !DET.has(p) && !/^(?:not|good|big|small|old|long|is|are)$/.test(p) && noun(n); if (pat === '[hard]' || pat === '[tough]') return (BE.has(p) && n === 'to') || /^(?:question|decision|choice|time|task|problem|job)s?$/.test(n) && n !== 'time'; if (pat === '[great]') return !/^(?:deal|grandmother|grandfather|britain|lakes?|wall|number|care|length)$/.test(n) && noun(n); if (pat === '[quick]' || pat === '[rapid]') return noun(n) && !/^(?:look|question|note|start|succession|eye|word|time)$/.test(n); if (pat === '[main]') return DET.has(p) && !/^(?:street|road|course|stage|character)s?$/.test(n); if (pat === '[whole]') return /^(?:the|this|our|your|their|my|a)$/.test(p) && lex.is(n, 'N') && !/^(?:thing|lot|grain|milk|wheat|number|point|new)$/.test(n); if (pat === '[big]') return noun(n) && !/^(?:deal|brother|sister|picture|data|day|fan|bang|ben|apple|time|name|city)$/.test(n); if (pat === '[large]') return noun(n) && !/^(?:number|numbers|part|amount|amounts|scale|quantity|quantities|extent|majority)$/.test(n); if (pat === '[helpful]' || pat === '[useful]') return noun(n) || end; if (pat === '[significant]') return noun(n) && !/^(?:other|number|part|figures?)$/.test(n) && !/statistic/i.test(c.text); if (pat === '[considerable]') return /^(?:amount|sum|number|size|distance|effort)$/.test(n); if (pat === '[complex]') return BE.has(p) || noun(n) && !/^(?:number|numbers|carbohydrates?|sentence)$/.test(n); return noun(n); }
    case '[difficult]': return p !== 'more' && p !== 'most'; case '[various]': return lex.can(n, 'S') && !DET.has(p); case '[frequent]': return n !== 'flyer' && noun(n); case '[accurate]': return noun(n) || end; case '[additional]': return !DET.has(p) && lex.can(n, 'S'); case '[adequate]': case '[sufficient]': return !DET.has(p) && noun(n) && !lex.can(p, 'R') | BE.has(p); case '[essential]': return BE.has(p); case '[numerous]': return !DET.has(p) && lex.can(n, 'S');
    case 'only': return false; case 'several': return lex.can(n, 'S') && !DET.has(p); case 'almost': return !!nt && nt.t !== ',' && !/^(?:never|no|nothing|nobody|any|anything)$/.test(n); case 'nearly': return !/^(?:not)$/.test(p) && !!nt; case 'quickly': return end || /^(?:and|when|to|in)$/.test(n); case 'usually': return !!n && !/^(?:as|than)$/.test(p); case 'often': return !/^(?:how|more|as|too|so|very|most|quite)$/.test(p) && !/^(?:than|as|enough)$/.test(n); case 'mostly': case 'mainly': return !!n; case 'immediately': return !/^(?:after|before|following|adjacent|below|above|available)$/.test(n); case 'sometimes': return true; case 'currently': return !!n && x.r.toLowerCase() !== 'now' ? true : BE.has(p); case 'previously': return end || lex.can(n, 'P') && BE.has(p) === false; case 'perhaps': case 'maybe': return c.starts.has(x.i);
    case 'very': case 'really': case 'quite': case 'extremely': case 'absolutely': case 'completely': case 'totally': case 'truly': case 'actually': case 'literally': case 'simply': case 'basically': {
      if (x.r !== '') return (lex.can(n, 'J') || lex.can(n, 'R')) && !/^(?:not|the|this|much|same|well)$/.test(p) && !/^(?:much|well|same|little|few|best|first|last|own)$/.test(n); if (/^(?:not|n't|never|the|too|so|but|or)$/.test(p) || /n't$/.test(p)) return false; if (pat === 'very' && /^(?:much|same|first|last|best|few|little|well|own|soon|often)$/.test(n)) return false; if (pat === 'quite' && /^(?:a|an|the|some|so)$/.test(n)) return false; if (/^(?:completely|totally|absolutely)$/.test(pat)) return lex.can(n, 'J') && !/^(?:different|new|separate)$/.test(n); if (pat === 'simply') return lex.can(n, 'V') && !c.starts.has(x.i); if (pat === 'actually') return !end || c.starts.has(x.i) === false && !!nt; return !!n && !/^(?:and|or|but|is|are|to)$/.test(n); }
    case 'a lot of': return lex.can(n, 'S') || c.lex.can(c.W(x.j + 2), 'S') || (x.r !== 'much' && false) || (x.entry.outs[0] === 'a great deal of' && noun(n)); case 'more than': case 'less than': return !!nt && (nt.k === 'n' || /^(?:one|two|three|four|five|six|seven|eight|nine|ten|twenty|half|a)$/.test(n)) && n !== 'a' && !/^(?:no|much|little|any|not|once|far|many|even)$/.test(p) && n !== 'one';
    case '{think} about': return !!n && !end && !(n === 'it' && c.W(x.j + 2) === 'for') && !/^(?:how|what|why)$/.test(n); case '{receive}': return fits(c, x); case 'due to': return c.W(x.j + 2) !== 'fact' && !/^(?:is|are|was|were|be|not|now)$/.test(p) && !lex.can(n, 'V') | DET.has(n) && !!n; case 'such as': return !!n && !(end) && !/^(?:this|these|that|those|it|them)$/.test(n); case 'like': return false; case 'even though': case 'although': return n !== ''; case 'as long as': return !c.tk.slice(Math.max(0, x.i - 3), x.i).some(t => /^(?:twice|times|for|as)$/.test(t.lc)); case 'at the same time': return c.starts.has(x.i) || end; case 'as well': return end && !c.starts.has(x.i); case 'a couple of': return x.r === 'two' ? /^(?:of)$/.test('') || lex.can(n, 'S') : true;
    case 'in the past': return end || c.starts.has(x.i); case 'in the future': return end; case 'a variety of': return lex.can(n, 'S') || lex.can(c.W(x.j + 2), 'S'); case 'a number of': case 'a bunch of': return !!n; case 'despite': return DET.has(n) && !c.starts.has(x.i); case 'upon': return n !== 'request' && p !== 'once' && p !== 'based' && c.tk[x.i - 1] && !c.starts.has(x.i); case 'until': return /^(?:\d|noon|midnight|late|the|next)/.test(nt ? nt.t : ''); case 'thus': case 'therefore': return c.starts.has(x.i) && nt && nt.t === ',' ? false : /^(?:is|are|and)$/.test(p) ? p === 'and' : false; case 'consequently': return false; case 'sufficiently': return false; case 'particularly': return !!n; case 'gradually': return true; case 'whereas': return true; case 'concerning': return DET.has(n) && !BE.has(p); case 'regarding': return !!n && !BE.has(p); case 'hi': case 'hello': return c.starts.has(x.i); case 'okay': return false; case 'kid': return DET.has(p); case 'plenty of': return true; case 'outside of': case 'inside of': return DET.has(n); case 'as well as': return fits(c, x); case 'frequently': return /^(?:asked)$/.test(n) ? false : end || x.r !== 'a lot'; case 'is a person who': return false; case '{set} up': case '{carry} out': case '{look} into': case '{look} for': case '{talk} about': case '{deal} with': return !!n && !end && !(BE.has(p) && !w.endsWith('ing')) && !/^(?:it|them|this|that)$/.test(c.W(x.i + 1)) && !(pat === '{look} for' && /^(?:ward)/.test(n)); case '{point} out': return n === 'that' || n === 'how'; case '{go} up': case '{go} down': return /^(?:by|from|in|again|every|each|this|last)$/.test(n) || end; case '{ask} for': return !!n; case '{come} up with': return DET.has(n); case '{find} out': return !end && !/^(?:about|more)$/.test(n); case '{show} that': return !BE.has(p); case '{give} up': return DET.has(n); case '{end} up': return false; case '{arrive} at': return DET.has(n); case '{think} of': return true; case '{speak} to': return !!n; case 'really important': return true;
    case 'but': case 'so': case 'and': return x.entry.start && nt && nt.t !== ',' && !/^(?:that|far|much|many|long|do|did|is|are|were)$/.test(n) && !!n; case 'also,': return true; case 'all of the': return !!n; case 'the reason is that': return false; case 'children': return !/^(?:in|of)$/.test('') && n !== 'under' && n !== 'aged'; case 'in general,': case 'of course,': case 'in my opinion,': return c.starts.has(x.i); case 'really': return true; default: return true;
  }
}

// ---------- sentence order ----------
// "If you need help, call us." -> "Call us if you need help."
function order(c) {
  const out = [], { tk } = c;
  c.sents.forEach((s, n) => {
    if (!s.stop || c.text[s.e - 1] !== '.') return; const a = c.sentOf.indexOf(n); let b = a; while (b + 1 < tk.length && c.sentOf[b + 1] === n) b++; const w = c.W(a); if (!/^(?:if|when|because|although|before|after|while|since|unless|once|in|on|during)$/.test(w)) return;
    const commas = []; for (let i = a; i < b; i++) if (/^[,;:()"\u201C\u2014\u2013]$/.test(tk[i].t)) commas.push(i); if (commas.length !== 1 || tk[commas[0]].t !== ',') return; const k = commas[0], prep = /^(?:in|on|during)$/.test(w), len = b - k - 1; if (len < 3 || len > (prep ? 9 : 14) || k - a < 2 || k - a > 13) return;
    if (prep && !(tk[k - 1].k === 'n' || /^(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|january|february|march|april|may|june|july|august|september|october|november|december|spring|summer|autumn|winter|morning|afternoon|evening)$/.test(c.W(k - 1)))) return;
    for (let i = k + 1; i < b; i++) { if (/^(?:he|she|they|it|him|her|them|his|hers|their|its|theirs|this|that|these|those|then|and|but|or|so|because|if|when|while|who|which|where|before|after|since|until|in|on|during)$/.test(tk[i].lc) && !(/^(?:in|on)$/.test(tk[i].lc) && !prep)) return; if (tk[i].k === 'n' && prep) return; }
    if (!startsClause(c, k + 1, b - 1) && !(/^(?:if|when|before|after|once|unless)$/.test(w) && c.lex.can(c.W(k + 1), 'V') && !DET.has(c.W(k + 1)) && (DET.has(c.W(k + 2)) || /^(?:us|me|it|them|in|to|for|a)$/.test(c.W(k + 2))))) return; if (!prep && !/^(?:before|after)$/.test(w) && !hasVerb(c, a + 1, k - 1)) return; if (!c.free(tk[a].s, tk[k].e)) return;
    const nx = c.sents[n + 1], pv = c.sents[n - 1], first = q => (q && q.p === s.p ? (/^[\p{L}']+/u.exec(c.text.slice(q.s, q.e)) || [''])[0].toLowerCase() : ''); if (first(nx) === w || first(pv) === w || /^(?:otherwise|if|but|else)$/.test(first(nx)) || /^(?:not|do|does|did|so)$|n't$/.test(c.W(k - 1)) || /^(?:before|after)$/.test(w) && !hasVerb(c, a + 1, k - 1)) return; if (nx && nx.p === s.p && /^(?:he|she|they|it|this|that|these|those)\b/i.test(c.text.slice(nx.s, nx.e))) return; const lead = c.text.slice(tk[a].s, tk[k].s), why = 'The two halves of the sentence trade places.', pair = 'o' + n;
    out.push({ s: tk[a].s, e: tk[k + 1].s, r: '', alts: [''], cat: 'order', why, capNext: true, pair, i: a, j: k }, { s: tk[b].s, e: tk[b].s, r: ' ' + lead[0].toLowerCase() + lead.slice(1), cat: 'order', why, pair, i: b, j: b });
  }); return out;
}
// "The room is small. It has one window." -> "The room is small, and it has one window."
function joins(c) {
  const out = []; let last = -2; const { tk } = c;
  for (let n = 0; n + 1 < c.sents.length; n++) {
    const s = c.sents[n], x = c.sents[n + 1]; if (s.p !== x.p || s.bullet || !x.stop || n - last < 2 || c.text[s.e - 1] !== '.' || c.text[x.e - 1] !== '.') continue; const ls = countWords(c.text.slice(s.s, s.e)), lx = countWords(c.text.slice(x.s, x.e)); if (ls < 3 || ls > 10 || lx < 3 || lx > 11 || ls + lx > 19) continue;
    const a = c.sentOf.indexOf(n), b = c.sentOf.indexOf(n + 1), w = c.W(b), t1 = c.text.slice(s.s, s.e); if (/[,:;?"\u201C\u201D()]/.test(t1) || /^(?:if|when|because|although|so|and|but|then)$/.test(c.W(a)) || /\b(?:and|but|because|so|if|when)\b/i.test(t1)) continue; if (!hasVerb(c, a, b - 2) || !startsClause(c, a, b - 2)) continue; const w0 = c.W(a), same = w0 === w || (DET.has(w0) && /^(?:it|they)$/.test(w) && !/^(?:my|our|your)$/.test(w0)) || { my: 'i', our: 'we', his: 'he', her: 'she', their: 'they', your: 'you' }[w0] === w;
    let r = null, e = tk[b].e; if (/^(?:but|so|and|yet)$/.test(w) && tk[b + 1].t !== ',' && hasVerb(c, b + 1, b + 6)) r = ', ' + w; else if (same && /^(?:it|he|she|they|we|i|you)$/.test(w) && startsClause(c, b, b + 6) && !/\b(?:not|never|no)\b|n['\u2019]t\b/i.test(t1) && !/[,;:]/.test(c.text.slice(x.s, x.e))) r = ', and ' + (w === 'i' ? 'I' : w); if (!r || !c.free(s.e - 1, e)) continue;
    out.push({ s: s.e - 1, e, r, cat: 'join', why: 'Two short sentences in a row read better as one.', i: b - 1, j: b, join: `${tk[b - 2] ? tk[b - 2].t : ''}. ${tk[b].t}` }); last = n;
  } return out;
}

export function paraphrase(text, lex, { mode = 'simpler', amount = 2, keep = [] } = {}) {
  const c = context(text, lex, { keep }), all = amount > 1; let list = [];
  const say = (t, f) => find(c, t).filter(x => (f ? f(c, x) : true)), tight = t => say(t, fits).map(x => ({ ...x, cat: 'phrase', why: 'Fewer words, same meaning.' })), easy = t => say(t, fits).map(x => ({ ...x, cat: 'word', why: 'A simpler word for the same thing.' }));
  if (all) { const o = mode === 'formal' ? [] : order(c), taken = new Set(o.map(x => c.sentOf[x.i])); list.push(...o, ...(mode === 'smoother' ? joins(c).filter(x => !taken.has(c.sentOf[x.i]) && !taken.has(c.sentOf[x.j])) : [])); for (const x of list) { taken.add(c.sentOf[x.i]); taken.add(c.sentOf[x.j]); } list.push(...moves(c, mode, taken), ...extra(c, mode), ...(/^(?:shorter|simpler|casual)$/.test(mode) ? squeeze(c, mode) : []), ...reword(c, mode)); }
  const stock = () => stockOf(c).map(x => ({ ...x, cat: 'phrase', why: 'A plainer way to put a stock phrase.' })), openers = () => lead(c).map(x => ({ ...x, cat: x.r ? 'phrase' : 'trim', why: x.r ? 'A shorter link between two sentences.' : 'The sentence says the same without it.' })), only = () => notOnly(c).map(x => ({ ...x, cat: 'phrase', why: 'A plain \u201Cand\u201D says the same.' }));
  if (mode !== 'formal' && mode !== 'casual') list.push(...openers()); if (all && mode !== 'formal') list.push(...frames(c).map(x => ({ ...x, cat: 'phrase', why: 'A plainer way to put a stock phrase.' })), ...stock(), ...only()); if (/^(?:simpler|shorter|casual)$/.test(mode)) list.push(...lets(c));
  if (mode === 'simpler') { list.push(...splits(c, all ? 13 : 20, 'length', 'Two shorter sentences are easier to follow.'), ...tight(WORDY), ...say(HEDGE), ...say(EASY, safe), ...easy(INFLATED), ...easy(SIMPLER)); if (all) list.push(...say(PHRASES, safe).filter(x => /^(?:\{take\} place|\{put\} off|all over|at first|due to|in spite)/.test(x.entry.pat)), ...say(WORDS, safe).filter(x => /^(?:\{(?:begin|complete|construct|examine|accomplish|gather)\}|\[(?:difficult|rapid|various|entire|accurate|frequent)\]|frequently|previously)$/.test(x.entry.pat))); }
  if (mode === 'shorter') { list.push(...say(TIGHT, safe).map(fixFrame.bind(null, c)).filter(Boolean), ...tight(WORDY), ...say(HEDGE), ...say(TRIM, safe)); if (all) list.push(...[...easy(INFLATED), ...easy(SIMPLER)].filter(x => x.r.length < x.e - x.s - 1), ...clauses(c), ...contract(c, 'contraction', 'The short form saves a word.')); }
  if (mode === 'formal') { list.push(...expand(c), ...say(FORMAL, safe)); if (all) list.push(...say(PHRASES, safe).filter(x => !/^(?:\{speak\}|\{arrive\}|\{increase\}|such as|\{respond\}|\{decrease\})/.test(x.entry.pat)), ...say(WORDS, safe).filter(x => /^(?:often|\{happen\}|\{choose\}|\{complete\}|quickly|usually|maybe|\[main\])$/.test(x.entry.pat)).map(x => ({ ...x, ...{ quickly: null }[x.entry.pat] }))); }
  if (mode === 'casual') { list.push(...say(RELAXED, safe), ...(all ? openers() : []), ...contract(c)); if (all) list.push(...tight(WORDY), ...easy(INFLATED), ...easy(SIMPLER), ...say(EASY, safe).filter(x => !/^\{(?:exceed|perceive|mitigate)/.test(x.entry.pat))); }
  if (mode === 'smoother') { list.push(...joins(c), ...splits(c, 28, 'length', 'Two sentences are easier to follow than one long one.'), ...dashes(c), ...tight(WORDY)); if (all) list.push(...easy(INFLATED), ...say(PHRASES, safe), ...say(WORDS, safe)); }
  list = list.filter(x => !x.entry || spot(c, x));
  for (const x of list) if (x.entry && x.entry.pat === 'more and more' && c.lex.can(c.W(x.j + 1), 'S')) x.r = isCap(x.r) ? 'An increasing number of' : 'an increasing number of';
  list = vary(c, resolve(list).map(x => ({ ...x, from: text.slice(x.s, x.e) }))); let open = 0;
  list.forEach(x => { x.alts = [x.r, ...(x.alts || []).filter(a => a !== x.r)]; if (/[()]/.test(x.r) && x.dash) { if (x.r === ' (') open = x.s; x.pair = 'b' + open; } });
  // two sentences close together do not open with the same linking word
  { let last = '', at = -9; for (const x of list) { const m = /^(Plus|Also|Next|Then|After that|Additionally|Furthermore|Moreover|However|But|So),?$/.exec(x.r.trim()); if (!m) continue; const k = c.sentOf[x.i]; if (m[1] === last && k - at < 4) { const o = x.alts.find(y => y.trim() && y.replace(/,/g, '').trim().toLowerCase() !== last.toLowerCase()); if (o) { x.alts = [matchCase(x.r.trim(), o.trim()) + (/\s$/.test(x.r) ? ' ' : ''), ...x.alts.filter(y => y !== o)]; x.r = x.alts[0]; last = ''; } else x.drop = true; } else last = m[1]; at = k; } list = list.filter(x => !x.drop); }
  // wordings the other modes would pick also fit here, so the visitor can choose them; the end that never changes ("the", "$") is not part of the edit
  for (const x of list) {
    if (x.more) x.alts = [...new Set([...x.alts, ...x.more.filter(a => facts(a) === facts(x.from) && spot(c, { ...x, r: a }))])].slice(0, 4);
    if (x.entry && x.r) for (let m; (m = /(?: (?:the|a|an|to|by|that|your|our|their|his|her|its|this)|\$)$/.exec(x.from)) && x.from.length > m[0].length && x.alts.every(a => a.endsWith(m[0]) && a.length > m[0].length);) { const n = m[0].length; x.from = x.from.slice(0, -n); x.e -= n; x.r = x.r.slice(0, -n); x.alts = x.alts.map(a => a.slice(0, -n)); if (m[0] === '$') { const t = /\s+$/.exec(x.from); if (t && x.alts.every(a => a.endsWith(t[0]))) { x.from = x.from.slice(0, -t[0].length); x.e -= t[0].length; x.r = x.r.slice(0, -t[0].length); x.alts = x.alts.map(a => a.slice(0, -t[0].length)); } } }
  }
  const pairs = {}; for (const x of list) if (x.pair !== undefined) pairs[x.pair] = (pairs[x.pair] || 0) + 1; list = list.filter(x => (x.pair === undefined || pairs[x.pair] === 2) && (/^(?:order|voice)$/.test(x.cat) || facts(x.from) === facts(x.r)));
  return { edits: list, c };
}
// places where a one-word verb is not a verb, or "have to" cannot turn into "must"
function spot(c, x) {
  const { W, lex, tk } = c, w = W(x.i), p = W(x.i - 1), n = W(x.j + 1), pat = x.entry.pat, noun = q => lex.can(q, 'N') || lex.can(q, 'S');
  if (/^must\b/.test(x.r) && /^(?:never|always|often|still|only|also|not|usually|sometimes|don't|doesn't|didn't|will|would|may|might|could|should|to)$/.test(p)) return false;
  if (pat === 'half of the' && /^(?:first|second|other|the|one|this|that|last|each|top|bottom|front|back|left|right|better)$/.test(p)) return false;
  if (/^(?:would like|wish)/.test(x.r) && p === 'really') return false;
  if (pat === 'in the future' && /^(?:be|is|was|are|were|not)$/.test(p)) return false;
  if (!/^\{/.test(pat)) return true; if (/^\{(?:need|have)\} to$/.test(pat) && (BE.has(p) || BE.has(W(x.i - 2)))) return false;
  if (/^\{(?:purchase|request|contact|review|test|repair|select)\}/.test(pat) && /^(?:order|orders|price|prices|date|history|page|form|number|details|copy|text|list|value|team)$/.test(n) && !DET.has(W(x.i + 1))) return false;
  if (/ that$/.test(pat) && lex.is(n, 'N') && !DET.has(n) && !PRON.has(n) && !lex.is(n, 'S') && !/^\p{Lu}/u.test(tk[x.j + 1] ? tk[x.j + 1].t : '')) return false;
  if (x.i === x.j && /s$/.test(w) && lex.can(w, 'S') && !lex.is(w, 'V') && !DET.has(n) && !(tk[x.j + 1] && tk[x.j + 1].k === 'n') && !/^(?:he|she|it|who|which|this)$/.test(p)) return false;
  const past = lex.can(w, 'P') || lex.can(w, 'D'); if (!past || lex.is(w, 'V') || !tk[x.j + 1]) return true;
  if (/^(?:any|no|much|some|more|less|further|a|an|the|its|my|your|our|their|his|her|every|each|of|with|without|by|for|in|on|from)$/.test(p) && x.j === x.i) return false; if (/^(?:any|no|much|some|further)$/.test(p)) return false;
  if (x.i === x.j && BE.has(p) && !lex.is(w, 'G') && noun(n) && !DET.has(n) && tk[x.j + 1].k === 'w' && !/^(?:in|on|at|by|to|for|of|and|or|as)$/.test(n)) return false; // "is leveraged income"
  // "blocks protected content", "commonly published rules": the word describes the noun after it
  if (x.i === x.j && !BE.has(p) && !HAVE.has(p) && !PRON.has(p) && !/'(?:ve|re|s|d)$/.test(p) && tk[x.j + 1].k === 'w' && !DET.has(n) && !PRON.has(n) && !/^\p{Lu}/u.test(tk[x.j + 1].t) && (noun(n) || lex.can(n, 'J')) && !/^(?:in|on|at|by|to|for|of|and|or|as)$/.test(n)) return !!(lex.can(w, 'D') && (lex.is(p, 'N') || lex.is(p, 'S') || /^(?:and|who|which)$/.test(p) || isCap(tk[x.i - 1] ? tk[x.i - 1].t : '')) && !lex.can(p, 'V') && !lex.can(p, 'Z'));
  return true;
}
// the big table of everyday wording; "are required to" cannot follow "do not"
function reword(c, mode) { return find(c, WORDING[mode]).filter(x => { const o = x.entry.outs, d = /^(?:do|does|did|don't|doesn't|didn't)$/, neg = d.test(c.W(x.i - 1)) || d.test(c.W(x.i - 2)); return !(neg && o.some(y => y.startsWith('{be}'))); }).map(x => (x.r === '' ? { ...x, cat: 'trim' } : x)); }
// wordings that need a number or a name in the middle: "an extra six miles", "told the council that", "60 percent"
function extra(c, mode) {
  const out = [], { tk, W, text, lex } = c, num = t => t && (t.k === 'n' || /^(?:two|three|four|five|six|seven|eight|nine|ten|twelve|twenty|thirty|fifty)$/.test(t.lc)), add = (i, j, alts, why = 'Another way to say the same thing here.', cat = 'word') => { if (c.free(tk[i].s, tk[j].e)) out.push({ s: tk[i].s, e: tk[j].e, r: alts[0], alts, cat, why, i, j }); };
  for (let i = 0; i < tk.length - 2; i++) {
    const w = W(i); if ((w === 'an' && /^extra$/.test(W(i + 1)) || w === 'an' && W(i + 1) === 'additional') && num(tk[i + 2]) && lex.can(W(i + 3), 'S') && !/^(?:miles|percent)$/.test(W(i + 4))) { const n = text.slice(tk[i + 2].s, tk[i + 2].e), u = W(i + 3); add(i, i + 3, mode === 'formal' ? [`an additional ${n} ${u}`] : mode === 'smoother' ? [`an additional ${n} ${u}`, `another ${n} ${u}`] : mode === 'casual' ? [`another ${n} ${u}`, `${n} more ${u}`] : [`${n} more ${u}`]); }
    if (tk[i].k === 'n' && W(i + 1) === 'percent' && mode === 'shorter') out.push({ s: tk[i].e, e: tk[i + 1].e, r: '%', alts: ['%'], cat: 'phrase', why: 'The sign is shorter.', i, j: i + 1 });
    if (/^(?:tell|tells|told|telling)$/.test(w) && DET.has(W(i + 1)) && !(BE.has(W(i - 1)))) { let j = i + 2; while (j < i + 6 && W(j) && W(j) !== 'that' && !/^(?:to|about|how|what|and|or|a|an|the|of)$/.test(W(j))) j++; if (W(j) === 'that' && j > i + 2 && c.free(tk[i].s, tk[j].e)) { const who = text.slice(tk[i + 1].s, tk[j - 1].e), f = { tell: 'inform', tells: 'informs', told: 'informed', telling: 'informing' }[w], l = { tell: 'let', tells: 'lets', told: 'let', telling: 'letting' }[w], x = { tell: 'explain', tells: 'explains', told: 'explained', telling: 'explaining' }[w]; if (mode === 'shorter') out.push({ s: tk[j].s, e: tk[j + 1].s, r: '', alts: [''], cat: 'trim', why: 'The sentence says the same without it.', i: j, j }); else add(i, j, mode === 'formal' ? [`${f} ${who} that`] : mode === 'smoother' ? [`${x} to ${who} that`, `${f} ${who} that`] : [`${l} ${who} know that`]); } }
    if (mode === 'shorter' && /^(?:say|says|said|think|thinks|thought|know|knew|believe|believes|hope|hopes|mean|means)$/.test(w) && W(i + 1) === 'that' && (/^(?:i|you|he|she|it|we|they|there)$/.test(W(i + 2)) || DET.has(W(i + 2))) && !/^(?:is|are|was|were|will|has|have|had)$/.test(W(i + 3)) | /^(?:i|you|he|she|it|we|they|there|the|our|your|their|my|a|an)$/.test(W(i + 2))) out.push({ s: tk[i + 1].s, e: tk[i + 2].s, r: '', alts: [''], cat: 'trim', why: 'The sentence says the same without it.', i: i + 1, j: i + 1 });
  } return out;
}
// small cuts that need the words around them: "rose by 8" -> "rose 8", "early on Sunday morning" -> "early Sunday morning"
function squeeze(c, mode) {
  const out = [], { tk, W, lex, text } = c, short = mode === 'shorter', why = 'The sentence says the same without it.', cut = (i, j) => { if (tk[j + 1] && c.free(tk[i].s, tk[j + 1].e)) out.push({ s: tk[i].s, e: tk[j + 1].s, r: '', alts: [''], cat: 'trim', why, i, j }); };
  for (let i = 1; i < tk.length - 3; i++) {
    const w = W(i), p = W(i - 1), n = W(i + 1), n2 = W(i + 2);
    if (short && w === 'by' && /^(?:rise|rises|rose|risen|fall|falls|fell|fallen|drop|drops|dropped|grow|grows|grew|grown|climb|climbs|climbed)$/.test(p) && tk[i + 1].k === 'n' && /^(?:percent|%|points?|degrees|dollars)$/.test(n2 || tk[i + 2].t)) cut(i, i);
    if (short && w === 'on' && /^(?:early|late)$/.test(p) && /day$/.test(n) && /^(?:morning|afternoon|evening|night)$/.test(n2)) cut(i, i);
    // "helps you to see" -> "helps you see"
    if (w === 'to' && /^(?:me|you|us|them|him|people|users|customers|children|students)$/.test(p) && /^(?:help|helps|helped|helping)$/.test(W(i - 2)) && lex.can(n, 'V')) cut(i, i);
    // "You should always carry water" -> "Always carry water"
    if (short && c.starts.has(i - 1) && p === 'you' && w === 'should' && /^(?:always|never)$/.test(n) && lex.can(n2, 'V') && c.free(tk[i - 1].s, tk[i + 1].e)) out.push({ s: tk[i - 1].s, e: tk[i + 1].e, r: cap(n), alts: [cap(n)], cat: 'phrase', why: 'Fewer words, same meaning.', i: i - 1, j: i + 1 });
    // "do not need any experience" -> "need no experience"
    if (short && /^(?:do|did)$/.test(w) && n === 'not' && /^(?:need|have)$/.test(n2) && W(i + 3) === 'any' && lex.can(W(i + 4), 'N') && c.free(tk[i].s, tk[i + 3].e)) { const r = (w === 'did' ? { need: 'needed', have: 'had' }[n2] : n2) + ' no'; out.push({ s: tk[i].s, e: tk[i + 3].e, r, alts: [r], cat: 'phrase', why: 'Fewer words, same meaning.', i, j: i + 3 }); }
    // "Anything that is left" -> "Anything left"
    if (w === 'that' && /^(?:anything|everything|something|nothing)$/.test(p) && n === 'is' && /^(?:left|missing|broken|lost|new|wrong)$/.test(n2)) cut(i, i + 1);
    // "ships that were built by local children" -> "ships that local children built"
    if (/^(?:that|which)$/.test(w) && /^(?:was|were)$/.test(n) && tk[i - 1].t !== ',' && (lex.is(p, 'S') || lex.is(p, 'N')) && lex.can(n2, 'P') && lex.can(n2, 'D') && W(i + 3) === 'by' && !DET.has(n2)) { let j = i + 4; while (j < i + 8 && tk[j] && tk[j].k === 'w' && (DET.has(W(j)) || lex.is(W(j), 'J') || lex.can(W(j), 'N') || lex.can(W(j), 'S'))) j++; const who = tk[j] && /^[.;!?]$/.test(tk[j].t) && j > i + 4 && !/^(?:hand|hands|mistake|accident|then|now|law|far|end|time|day|night)$/.test(W(j - 1)) ? text.slice(tk[i + 4].s, tk[j - 1].e) : ''; if (who && who.split(' ').length < 4 && c.free(tk[i].s, tk[j - 1].e)) out.push({ s: tk[i + 1].s, e: tk[j - 1].e, r: `${who} ${tk[i + 2].t}`, alts: [`${who} ${tk[i + 2].t}`], cat: 'voice', why: 'The sentence says who does it first.', i: i + 1, j: j - 1 }); }
    // ", which was designed by Ida Holm, opened" -> ", designed by Ida Holm, opened"
    if (short && /^(?:which|who)$/.test(w) && tk[i - 1].t === ',' && /^(?:is|are|was|were)$/.test(n) && lex.can(n2, 'P') && !lex.is(n2, 'J') && /^(?:by|in|on|from|at)$/.test(W(i + 3))) cut(i, i + 1);
    // "Vegetables that are in season" -> "Vegetables in season"
    if (short && w === 'that' && /^(?:is|are|was|were)$/.test(n) && n2 === 'in' && /^(?:season|stock|use|danger|need|trouble|line|print)$/.test(W(i + 3)) && lex.can(p, 'S')) cut(i, i + 1);
  } return out;
}
// how many sentences have no change
export function untouched(c, edits) { let n = 0; c.sents.forEach((s, k) => { if (!edits.some(x => x.s >= s.s && x.s <= s.e && x.e >= s.s || (x.i !== undefined && (c.sentOf[x.i] === k || c.sentOf[x.j] === k)))) n++; }); return n; }
// "have to go" -> "must go", "is able to see" -> "can see"
function fixFrame(c, x) { const pat = x.entry.pat; if (pat === '{have} to') return { ...x, r: 'must', alts: ['must', 'need to'].slice(0, c.W(x.i) === 'has' ? 1 : 2) }; if (/^\{have\} an (?:effect|impact) on$/.test(pat)) return x; if (pat === 'a lot of') { const s = c.lex.can(c.W(x.j + 1), 'S') || c.lex.can(c.W(x.j + 2), 'S'); return s ? { ...x, r: isCap(x.r) ? 'Many' : 'many', alts: [] } : null; } if (pat === '{give} permission to') return null; if (/^(?:in addition,|on top of that,)$/.test(pat) && !c.starts.has(x.i)) return null; return x; }
// "enables users to manage" -> "lets users manage"
function lets(c) {
  const out = [], { tk, W } = c; for (let i = 0; i < tk.length - 4; i++) { const f = { enable: 'let', enables: 'lets', enabled: 'let', enabling: 'letting', allow: 'let', allows: 'lets', allowed: 'let', allowing: 'letting' }[W(i)]; if (!f || isCap(tk[i].t) || BE.has(W(i - 1)) || (/ed$/.test(W(i)) && (DET.has(W(i - 1)) || /^(?:not|have|has|had|also)$/.test(W(i - 1))))) continue; let j = i + 1; while (j < i + 5 && W(j) && W(j) !== 'to' && !/^(?:for|by|and|or|that|in|on|of)$/.test(W(j))) j++; if (W(j) !== 'to' || j === i + 1 || !(c.lex.can(W(j + 1), 'V') || (/ly$/.test(W(j + 1)) && c.lex.can(W(j + 2), 'V'))) || !c.free(tk[i].s, tk[j + 1].e)) continue; const why = 'A shorter word for the same thing.'; out.push({ s: tk[i].s, e: tk[i].e, r: f, cat: 'word', why, pair: 'l' + i, i, j: i }, { s: tk[j].s, e: tk[j + 1].s, r: '', cat: 'word', why, pair: 'l' + i, i: j, j }); }
  return out;
}
// "the book that is on the table" -> "the book on the table"; "people who are waiting" -> "people waiting"
function clauses(c) {
  const out = [], { tk, W } = c; for (let i = 2; i < tk.length - 3; i++) if (/^(?:that|which|who)$/.test(W(i)) && /^(?:is|are|was|were)$/.test(W(i + 1)) && tk[i - 1].k === 'w' && (c.lex.is(W(i - 1), 'N') || c.lex.is(W(i - 1), 'S')) && !(c.lex.is(W(i - 1), 'V') && c.lex.tag(W(i - 1)).indexOf('V') < 2) && !/^(?:one|fact|idea|news|way|reason|problem|thing|day|time)$/.test(W(i - 1)) && c.free(tk[i].s, tk[i + 2].e)) {
    const n = W(i + 2), n2 = W(i + 3); if ((c.lex.only(n, 'DP') || c.lex.is(n, 'G') || c.lex.is(n, 'P') && !c.lex.can(n, 'J')) && /^(?:in|on|by|for|at|from|to|with|near|under|the|a|an)$/.test(n2) || /^(?:in|on|near|under|behind|from)$/.test(n) && (DET.has(n2) || isCap(tk[i + 3].t))) out.push({ s: tk[i].s, e: tk[i + 2].s, r: '', cat: 'trim', why: 'The sentence says the same without it.', i, j: i + 1 });
  } return out;
}
export { cap };
