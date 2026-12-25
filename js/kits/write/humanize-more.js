// More stock phrases for the humanizer, and the openers and endings that need a pattern instead of a fixed phrase. No DOM in here.
import { verbForm, lemmaOf } from './lang.js';

export const MORE_STOCK = `
{foster} meaningful/deeper/greater/stronger/genuine/active engagement > {get} people involved | {build} real interest
{foster} engagement > {get} people involved | {build} interest
{drive} meaningful engagement > {get} people involved | {build} real interest
{drive} engagement > {get} people involved | {build} interest
{boost} engagement > {get} more people involved
{foster} meaningful/deeper/stronger/lasting/genuine connections > {bring} people closer | {build} good relationships
{foster} a sense of > {create} a sense of | {build} a sense of
{foster} a culture of > {build} a culture of
{foster} collaboration > {help} people work together
{foster} innovation > {encourage} new ideas
{drive} innovation > {bring} new ideas
{drive} growth > {support} growth
{drive} sustainable growth > {support} steady growth
{drive} results > {get} results
{drive} success > {support} success
{make} data-driven decisions > {make} decisions based on data | {base} decisions on data
{make} informed/well-informed/better-informed decisions > {decide} well | {make} good decisions
{gain} valuable/actionable/deeper/deep/key insights into > {learn} more about | {understand}
{offer} valuable insights into > {show} | {explain}
{provide} valuable insights into > {show} | {explain}
actionable insights > useful findings
valuable insights > useful findings
{unlock} new opportunities/possibilities > {open} up new options | {find} new options
{unlock} opportunities > {open} up options
{unlock} growth > {support} growth
{unlock} long-term/lasting/sustainable success > {reach} long-term success | {do} well over time
{unlock} success > {succeed}
{unlock} value > {add} value
{unlock} your full? potential > {do} your best work | {make} the most of your skills
{unleash} the power of > {use}
{unleash} the full? potential of > {get} more from | {make} better use of
{tap} into the power of > {use}
{tap} into the potential of > {use} | {make} better use of
{realize} the full potential of > {get} the most from
{reach} its/their/your full potential > {do} as well as possible
{be} key to unlocking > {be} key to | {lead} to
{be} the key to unlocking > {be} the key to | {lead} to
{hold} the key to > {decide} | {be} the key to
{play} an important/essential/instrumental/integral/indispensable role in > {matter} for | {be} important for
{be} at the forefront of > {be} at the front of | {lead} in
{remain} at the forefront of > {keep} leading in
{stand} at the forefront of > {be} at the front of | {lead} in
{stay} ahead of the curve > {stay} ahead | {keep} up
{stay} ahead of the competition > {stay} ahead
{stay} ahead of the game > {stay} ahead
{keep} pace with > {keep} up with
{gain} a competitive edge > {get} ahead
{gain} a competitive advantage > {get} ahead
{give} you a competitive edge > {put} you ahead
{stand} the test of time > {last}
{leave} a lasting impression > {be} remembered | {stay} in people's minds
{leave} an indelible mark on > {change} | {shape}
{leave} a lasting impact on > {change} | {shape}
{have} a profound/significant/lasting/major/transformative impact on > {make} a big difference to | {affect}
{have} a positive impact on > {help} | {improve}
{make} a meaningful/real/lasting difference > {help} | {make} a difference
{make} a significant/profound impact > {make} a difference
{open} the door to > {make} room for | {allow}
{open} doors to > {make} room for | {allow}
{open} up a world of possibilities > {give} you many options
{open} up new avenues for > {give} new ways to approach
{set} the stage for > {prepare} the ground for | {lead} to
{lay} the groundwork for > {prepare} | {start}
{lay} the foundation for > {prepare} | {start}
{bridge} the gap between > {connect} | {link}
{bring} to the table > {offer} | {add}
{cater} to the needs of > {serve} | {suit}
{meet} the evolving needs of > {serve} | {suit}
{meet} the diverse needs of > {serve} | {suit}
{cut} through the noise > {get} noticed
{stand} out from the crowd > {stand} out
{stand} out in a crowded market/marketplace > {stand} out
{hit} the ground running > {start} fast | {start} well
{think} outside the box > {try} new ideas
{go} the extra mile > {do} more than asked | {try} harder
{go} above and beyond > {do} more than asked
{take} a deep dive into > {look} closely at | {study}
{do} a deep dive into > {look} closely at | {study}
a deep dive into > a close look at
{unpack} the complexities of > {explain}
{unravel} the complexities of > {explain}
{unravel} the mysteries of > {explain}
{navigate} the ever-changing/ever-evolving landscape of > {keep} up with
{navigate} the landscape of > {handle} | {deal} with
{navigate} the intricacies of > {handle} | {deal} with
{navigate} this journey > {get} through this
{weave} together > {combine} | {join}
{seamlessly} integrate > integrate
{seamlessly} integrates > integrates
{seamlessly} blends > mixes | blends
{seamlessly} blend > mix | blend
{resonate} with > {matter} to | {speak} to
{align} with your goals > {fit} your goals
{align} perfectly with > {fit}
{reap} the benefits of > {benefit} from
{reap} the rewards of > {benefit} from
{transform} the way > {change} the way
{revolutionize} the way > {change} the way
{redefine} the way > {change} the way
{reshape} the way > {change} the way
{reimagine} the way > {rethink} how
{elevate} the way > {improve} how
{elevate} your > {improve} your
{elevate} their > {improve} their
{elevate} our > {improve} our
{supercharge} your > {improve} your | {speed} up your
{empower} you to > {let} you
{empower} users to > {let} users
{empower} people to > {let} people
{empower} teams to > {let} teams
{empower} customers to > {let} customers
{empower} businesses to > {let} businesses
{empower} individuals to > {let} people
{empower} employees to > {let} employees
{curate} a > {put} together a
a carefully curated > a carefully chosen | a chosen
carefully curated > carefully chosen
thoughtfully curated > carefully chosen
meticulously crafted > carefully made
thoughtfully crafted > carefully made
expertly crafted > well-made
carefully crafted > carefully made
{be} not without its challenges > {have} its problems
{come} with its own set of challenges > {have} its own problems
{present} its own set of challenges > {have} its own problems
{pose} significant challenges > {cause} real problems
{face} a myriad of challenges > {face} many problems
unique challenges and opportunities > problems and chances
both challenges and opportunities > problems and chances
{emerge} as a powerful tool > {become} useful
{prove} to be a valuable tool > {turn} out useful
{be} a powerful tool for > {work} well for | {help} with
{be} a valuable tool for > {work} well for | {help} with
an essential tool for > a must for | needed for
an indispensable tool for > needed for
an integral part of > part of | a big part of
a crucial part of > a big part of
a crucial component of > a big part of
a vital component of > a big part of
a key component of > a big part of | part of
a cornerstone of > a big part of | central to
the cornerstone of > the base of | central to
the backbone of > the base of | what holds up
the lifeblood of > what drives
a beacon of > a sign of | an example of
a hub of > a center of
a hotbed of > a center of
a paradigm shift > a big change
a paradigm shift in > a big change in
a wide variety of > many kinds of | many
a rich history of > a long history of
a rich array of > many | many kinds of
a delicate balance > a balance
a delicate dance between > a balance between
an intricate web of > a web of
a complex interplay of > a mix of
the interplay between > how each side affects the other in
the intersection of > where different fields meet:
a holistic approach > a broad approach | a complete approach
a holistic approach to > a broad approach to
a proactive approach > early action
a strategic approach > a plan
a multifaceted approach > a mixed approach
a one-size-fits-all solution > one answer for everyone
a one-size-fits-all approach > one answer for everyone
a seamless experience > an easy experience
a seamless user experience > an easy experience for users
a seamless transition > an easy move
a user-friendly interface > an easy interface
a hassle-free experience > an easy experience
a memorable experience > a good experience
best practices > good habits | proven methods
key takeaways > main points
key takeaway > main point
core values > values
low-hanging fruit > easy wins
long-term success > lasting success | success over time
sustainable growth > steady growth
digital landscape > online world
competitive landscape > market
business landscape > business world
technological landscape > technology
ever-evolving landscape > changing field
the modern workplace > work today
in the modern world > today | now
in the modern era > today | now
in the digital age > today | now
in the digital era > today | now
in the age of > with
in the wake of > after
in light of > given | because of
in the face of > despite | against
at the heart of > central to | behind
at the core of > central to | behind
lies at the heart of > is central to | is behind
lies at the core of > is central to | is behind
at the forefront of > leading in
at an unprecedented pace > very fast
at an unprecedented rate > very fast
on an unprecedented scale > more than ever
to the fullest > fully
like never before > as never before | in a new way
now more than ever > now
now more than ever, > now
more important than ever > more important | very important
more than ever before > more than before
time and time again > again and again | often
time and again > often
by leaps and bounds > a lot | quickly
in no time > quickly | soon
with ease > easily
with confidence > confidently
without breaking the bank > without spending too much
peace of mind > calm
a world of difference > a big difference
second to none > very good
top-notch > very good | first-rate
world-class > first-rate | very good
best-in-class > very good
next-level > better
next-generation > new
mission-critical > essential
results-driven > practical
customer-centric > built around customers
value-added > extra
game-changing > important | big
forward-thinking > modern
thought-provoking > interesting
awe-inspiring > impressive
breathtaking > beautiful
unparalleled > rare | very good
unwavering > steady | firm
unwavering commitment to > firm commitment to
steadfast commitment to > firm commitment to
commitment to excellence > care for quality
{be} committed to providing > {work} to provide
{be} committed to delivering > {work} to deliver
{be} dedicated to providing > {work} to provide
{be} dedicated to delivering > {work} to deliver
{strive} to > {try} to | {work} to
{embrace} change > {accept} change
{embrace} new technologies > {use} new technology
{embrace} the power of > {use}
{embrace} innovation > {try} new things
{gain} traction > {become} popular | {catch} on
{gain} momentum > {pick} up speed | {grow}
{gain} popularity > {become} popular
{soar} to new heights > {grow} a lot | {rise}
{reach} new heights > {grow} a lot | {rise}
{yield} results > {work}
{yield} significant results > {work} well
{mitigate} risks > {reduce} risks | {lower} risks
{mitigate} the risks of > {reduce} the risks of
{maximize} your > {get} the most from your
{maximize} the > {get} the most from the
{optimize} your workflow > {work} better | {improve} how you work
{streamline} operations > {simplify} the work
{streamline} your workflow > {simplify} your work
{streamline} processes > {simplify} the work
{enhance} productivity > {help} people get more done
{boost} productivity > {help} people get more done
{increase} productivity > {help} people get more done
{enhance} the overall experience > {make} it better
{enrich} the lives of > {help}
{ignite} a passion for > {start} a love for
{spark} joy > {make} people happy
{evoke} a sense of > {give} a feeling of
{exude} > {show} | {have}
{captivate} audiences > {hold} people's attention
{captivate} readers > {hold} readers' attention
{immerse} yourself in > {spend} time with | {enjoy}
{embark} on this journey > {start}
{embark} on your journey > {start}
{be} poised to > {be} ready to | {be} about to
{be} set to revolutionize > {may} change
testament to the power of > sign of the power of
is a testament to the > shows the
underscores the importance of > shows why we need | shows the value of
underscore the importance of > show why we need | show the value of
highlights the importance of > shows why we need | shows the value of
highlight the importance of > show why we need | show the value of
emphasizes the importance of > shows why we need | shows the value of
cannot be overstated > is hard to overstate | matters a lot
cannot be understated > matters a lot
should not be underestimated > matters more than people think
speaks volumes about > says a lot about
say volumes about > say a lot about
the sheer volume of > the amount of
the vast world of > the world of
the intricate world of > the world of
the fascinating world of > the world of
the exciting world of > the world of
a journey of self-discovery > a time to learn about yourself
a transformative journey > a big change
a transformative experience > a big change
a transformative impact > a big effect
transformative power of > power of
the ever-growing demand for > the growing demand for
in an effort to > to
with the aim of > to help with
with a focus on > focusing on
with a keen eye for > with an eye for
with a passion for > who love
a keen understanding of > a good understanding of
a deep understanding of > a good understanding of
a deeper understanding of > a better understanding of
a comprehensive understanding of > a full understanding of
a comprehensive guide to > a full guide to | a guide to
a comprehensive overview of > a full overview of | an overview of
the ultimate guide to > a guide to
everything you need to know about > what to know about
tips and tricks > tips
ins and outs of > details of
the nuances of > the details of
the intricacies of > the details of
`.split('\n').filter(l => l && !/^\{(?:seamlessly|may)\}|\{may\}|people's minds|the interplay between|the intersection of|with a passion for|with the aim of|the lifeblood of|a one-size|open\} up new avenues|with confidence|core values|best practices|a delicate balance|soar|^in the face of|^at the forefront of|^with ease|customer-centric/.test(l)).join('\n');

export const MORE_OPENERS = `
at its core, >
at their core, >
at its heart, >
at its essence, >
in a nutshell, >
to put it simply, >
put simply, >
in short, >
in essence, >
in many ways, >
when all is said and done, >
at the end of the day, >
all things considered, >
the bottom line is that >
the truth is that >
the truth is, >
the reality is that >
the reality is, >
the fact is that >
the fact of the matter is that >
the good news is that >
here's the thing: >
let's face it: >
let's face it, >
let's be honest: >
let's be honest, >
it is no secret that >
it's no secret that >
it is clear that >
it's clear that >
it is evident that >
it is undeniable that >
it is safe to say that >
it's safe to say that >
it is no exaggeration to say that >
there is no doubt that >
there's no doubt that >
there is no denying that >
there's no denying that >
there is no question that >
without a doubt, >
without question, >
undoubtedly, >
undeniably, >
unsurprisingly, >
indeed, >
to that end, > so
as such, > so
as a result, > so
accordingly, > so
in light of this, > so
in this context, >
in this regard, >
in this article, we will explore > here is
with this in mind, > so
with that said, > still, | but
even so, > still,
firstly, > first,
secondly, > second,
thirdly, > third,
lastly, > finally,
`.split('\n').filter(l => l && !/in many ways|here is$|^even so/.test(l)).join('\n');

const PLACE = '(?:world|landscape|era|age|times?|market|marketplace|environment|economy|society|climate|workplace|day and age)', TODAY = `(?:today(?:'|\\u2019)s|this|our|the modern|the current)`, FAST = '(?:ever|rapidly|increasingly|constantly|fast|highly|hyper|quickly|continually)[\\w-]*';
const NOTE = '(?:note|remember|understand|recognize|recognise|mention|acknowledge|emphasize|stress|realize|consider|keep in mind|bear in mind|point out|highlight|say)', NOTING = '(?:noting|mentioning|remembering|pointing out|considering|highlighting|emphasizing|stressing|repeating)';
const ADJW = `(?:[\\w-]+,? ){0,4}?`;
// [pattern at the start of a sentence, answers, reason]
const OPENINGS = [
  [`In today(?:'|\\u2019)s ${ADJW}${PLACE}(?: of [\\w -]{2,40}?)?, `, [''], 'stock'],
  [`In (?:this|our|an|the|a) (?:[\\w-]+ )?${FAST}(?: and [\\w-]+)? (?:[\\w-]+ ){0,2}?${PLACE}(?: of [\\w -]{2,40}?)?, `, [''], 'stock'],
  [`In (?:this|our|the) (?:modern|digital|current|connected|hyperconnected|information) (?:[\\w-]+ )?${PLACE}, `, [''], 'stock'],
  [`In an? (?:era|age|world|time|age and era) of (?:rapid|constant|unprecedented|endless|increasing|growing|instant|digital|technological|information) [\\w -]{2,40}?, `, [''], 'stock'],
  [`As (?:we|businesses|companies|organizations|people|technology|the world|the digital landscape) (?:navigate|navigates|move forward|moves forward|continue to evolve|continues to evolve|step into the future|look to the future|move further into)(?: [\\w' -]{2,60}?)?, `, [''], 'stock'],
  [`(?:But |And |So )?(?:it is|it(?:'|\\u2019)s) (?:also |always |equally |therefore |particularly |especially |very )?(?:important|crucial|essential|vital|critical|necessary|interesting|useful|helpful|worthwhile|imperative|key|fair) to ${NOTE} that `, [''], 'opener'],
  [`(?:It is|It(?:'|\\u2019)s) (?:also |always )?worth ${NOTING} that `, [''], 'opener'],
  [`(?:We|One|You) (?:must|should|need to|have to|cannot|can(?:'|\\u2019)t) (?:remember|acknowledge|recognize|deny|ignore the fact) that `, [''], 'opener'],
  [`Whether you(?:'|\\u2019)re an? [^,.;:!?]{2,60}? or (?:just )?an? [^,.;:!?]{2,60}?, `, [''], 'stock'],
  [`Whether you are an? [^,.;:!?]{2,60}? or (?:just )?an? [^,.;:!?]{2,60}?, `, [''], 'stock'],
  [`When it comes to (?=[^,.;:!?]{2,50}, )`, ['As for ', 'With '], 'stock'],
  [`When it comes down to it, `, [''], 'opener'],
];
const EMPTY = /^(?:The (?:possibilities|opportunities|options) are (?:truly |virtually |literally |almost )?(?:endless|limitless)|The sky(?:'s| is) the limit|The future (?:is|looks) bright|Only time will tell|(?:So,? )?let(?:'|\u2019)s (?:dive|jump|get) (?:right )?(?:in|into it|started)|Buckle up|But that(?:'|\u2019)s not all|And that(?:'|\u2019)s not all|Read on to (?:find out|learn) more|The rest is history|The choice is yours)[.!]$/i;
const HOW = { stock: 'A stock opening that could stand in front of any sentence.', opener: 'The sentence works without this opener.' };
const at = (c, s) => c.tk.findIndex(t => t.s >= s), last = (c, e) => { let i = c.tk.findIndex(t => t.s >= e); return (i < 0 ? c.tk.length : i) - 1; };

export function openings(c) {
  const out = [], opened = [];
  c.sents.forEach((s, n) => {
    const t = c.text.slice(s.s, s.e); let from = 0;
    if (EMPTY.test(t) && c.sents.some((x, k) => k !== n && x.p === s.p) && c.free(s.s, s.e)) { const nx = c.sents[n + 1], tail = !nx || nx.p !== s.p; let a = s.s, b = nx && !tail ? nx.s : s.e; if (tail) while (a > 0 && /[ \t]/.test(c.text[a - 1])) a--; out.push({ s: a, e: b, r: '', alts: [''], cat: 'stock', why: 'This could close any text on any subject. The text works without it.', capNext: false, i: at(c, s.s), j: last(c, s.e) }); return; }
    for (let k = 0; k < 3; k++) {
      let hit = null; for (const [re, outs, cat] of OPENINGS) { const m = new RegExp('^' + re, 'iu').exec(t.slice(from)); if (m) { hit = { m, outs, cat }; break; } } if (!hit) break;
      const a = s.s + from, b = a + hit.m[0].length, rest = t.slice(from + hit.m[0].length), r = hit.outs[0]; if (!c.free(a, b) || /\d/.test(hit.m[0]) || rest.split(' ').length < 3 || (r === '' && /^(?:and|or|but|which|who|that|if)\b/i.test(rest))) break;
      if (/^Whether/i.test(hit.m[0]) && (/^(?:it|they|that|he|she|both|either|there)\b/i.test(rest) || /\d|\bfor (?:you|everyone)\b/.test(rest))) break;
      if (r) { out.push({ s: a, e: b, r: from ? r.toLowerCase() : r, alts: hit.outs.map(x => (from ? x.toLowerCase() : x)), cat: hit.cat, why: 'A stock way to name a subject.', capNext: false, i: at(c, a), j: last(c, b) }); break; }
      out.push({ s: a, e: b, r: '', alts: [''], cat: hit.cat, why: HOW[hit.cat], capNext: true, i: at(c, a), j: last(c, b) }); from += hit.m[0].length; opened.push(at(c, b));
    }
  });
  return { out, opened };
}

// "take your store to the next level" -> "improve your store"; "... in today's digital world." -> "... today."
export function frames(c) {
  const out = [], add = (s, e, alts, why) => { if (c.free(s, e) && alts[0] !== c.text.slice(s, e)) out.push({ s, e, r: alts[0], alts, cat: 'stock', why, i: at(c, s), j: last(c, e) }); }; let m;
  const a = /\b(tak(?:e|es|en|ing)|took|bring(?:s|ing)?|brought|elevat(?:e|es|ed|ing)) ((?:your|our|their|the|his|her|its|my|a|an) (?:[\p{L}'\u2019-]+ ){0,4}?[\p{L}'\u2019-]+) to (?:the next level|new heights|a whole new level|another level|a new level|greater heights)\b/giu;
  while ((m = a.exec(c.text))) { const l = lemmaOf(m[1].toLowerCase(), c.lex); if (l) { const f = l.forms.length > 1 ? (/DP/.test(l.forms) ? 'D' : l.forms[0]) : l.forms; add(m.index, m.index + m[0].length, ['improve', 'strengthen'].map(v => `${verbForm(v, f)} ${m[2]}`), 'A stock phrase that shows up in a great deal of generated text.'); } }
  const b = new RegExp(`(?<=[\\p{L}\\p{N}] )in (?:today(?:'|\\u2019)s|the modern|this modern) ${ADJW}${PLACE}(?=[.;!?,])`, 'giu'); while ((m = b.exec(c.text))) add(m.index, m.index + m[0].length, ['today', 'now'], 'One word says when.');
  return out;
}
// two removals next to each other become one change
export function chain(list) {
  const out = []; for (const x of list) { const p = out[out.length - 1]; if (p && p.r === '' && p.capNext && p.e === x.s && (x.cat === 'opener' || x.cat === 'stock' || x.cat === 'trim' || x.cat === 'phrase') && x.pair === undefined && p.pair === undefined && (x.r === '' || /^(?:As for|With) $/i.test(x.r) || x.entry && x.entry.start)) { p.e = x.e; p.j = x.j; p.r = x.r && x.r[0].toUpperCase() + x.r.slice(1); p.alts = (x.alts || [x.r]).map(a => a && a[0].toUpperCase() + a.slice(1)); p.capNext = x.r === ''; p.from = undefined; } else out.push({ ...x }); } return out;
}
