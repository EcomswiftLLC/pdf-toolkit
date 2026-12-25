// Headline patterns and the engine that fills them. A pattern is only used when every blank it needs has been filled in by the writer.
import { isClause, unThird, clean, noEnd, lc, cap, kind, toDo, toDoing, isPlural, isMass, plural, singular, withDet, agree, titleCase, sentCase, hash, len, uniq, withA } from './gen-lang.js';

// ---- where the headline will run. Limits: Google Ads and YouTube publish theirs; the rest are display estimates and say so. ----
export const FORMATS = [
  { v: 'blog', t: 'Blog post', max: 0, px: 600, note: 'Google shows roughly the first 600 pixels of a title on a desktop screen. That is an estimate, because Google does not publish a limit.' },
  { v: 'video', t: 'YouTube', max: 100, soft: 60, note: 'YouTube accepts up to 100 characters. Many screens cut the title sooner, so put the main words in the first 60.' },
  { v: 'email', t: 'Email subject', max: 0, soft: 45, note: 'Inboxes set their own cut-off. Phones often show about 35 to 45 characters.' },
  { v: 'ad', t: 'Google ad', max: 30, note: 'A Google search ad headline can have up to 30 characters.' },
  { v: 'product', t: 'Product page', max: 0, px: 600, soft: 70, note: 'Aim for under 70 characters so the name stays readable in a product grid. Marketplaces set their own title limits.' },
];
export const GROUPS = {
  how: ['How-to', 'Says exactly what the reader will be able to do. Works when your piece really shows the steps.'],
  list: ['Numbered lists', 'The number tells people how much there is to read. Make sure your piece has that many items.'],
  ask: ['Questions', 'Uses the question a reader would type or ask. Answer it near the top of the piece.'],
  guide: ['Guides and explainers', 'Tells people they will get the whole picture in one place.'],
  fix: ['Problems and mistakes', 'Starts from something that is going wrong. Use it when your piece explains the fix.'],
  vs: ['Comparisons', 'For readers who are choosing between two things. Be fair to both sides.'],
  who: ['Speaks to one reader', 'Names who it is for, so the right people stop and the wrong people move on.'],
  gain: ['Leads with the result', 'Puts the benefit first. Your piece has to show how the reader gets it.'],
  own: ['From your experience', 'Use these only if they are true for you. Readers can tell when they are not.'],
  sell: ['Offers and news', 'Plain offers and announcements. Check that every date and price is right.'],
  name: ['Short and plain', 'Says what it is and stops. Easy to read at a glance.'],
};

/* Blanks. {T} topic as a thing or an -ing phrase, {DO} topic as an action, {ONE} "a standing desk" / "running shoes", {PL} plural, {SG} singular,
   {TA} topic in front of another noun, {A} readers, {B} benefit as an action, {BING} benefit with -ing, {N} number, {P} problem, {ALT} alternative, {ALTONE} with a or an,
   {BR} brand, {OF} offer, {TM} time, {is} {work} {last} {them} agree with the topic, {pthem} {pdo} agree with the problem.
   Kinds: d = something people do, b = something people buy, c = the same but countable (not coffee or soap), s = a subject.
   {WITH} topic with its article, {GEN} topic in general (plural for things). */
const RAW = {
  blog: `
how|d|How to {DO}
how|d|How to {DO} in {TM}
how|d|How to {DO} and {B}
how|d|How to {DO} without {P}
how|d|How to {DO}, step by step
how|d|How to {DO} for the first time
how|d|How to {DO}: a guide for {A}
how|d|How {A} can {DO}
how|d|How {A} can {DO} in {TM}
how|d|How to get better at {T}
how|d|How to {B} by {T}
how|d|How to {DO} on a small budget
how|d|How to plan your time when {T}
how|bs|How to {B} with {WITH}
how|bs|How {A} can {B} with {WITH}
how|b|How to choose {ONE}
how|b|How to choose {ONE} you will actually use
how|b|How to store and care for your {T}
how|c|How to get more use out of your {T}
how|b|How to compare {PL} before you buy
how|s|How to get started with {T}
how|s|How to explain {T} to someone new
how|s|How to tell if {T} {is} right for you
how|s|How to {B} using {T}
list|d|{N} ways to {DO}
list|d|{N} ways to {DO} without {P}
list|d|{N} ways for {A} to {DO}
list|d|{N} tips for {T}
list|d|{N} steps to {DO}
list|d|{N} mistakes to avoid when {T}
list|d|{N} things to know before you {DO}
list|d|{N} questions to ask before you {DO}
list|d|{N} reasons to {DO}
list|d|{N} tools that help you {DO}
list|d|{N} small changes that make {T} easier
list|b|{N} {KINDS} for {A}
list|b|{N} {KINDS} compared
list|b|{N} things to check before you buy {ONE}
list|b|{N} questions to ask before you buy {ONE}
list|b|{N} ways to use {ONE}
list|c|{N} signs it is time to replace your {T}
list|b|{N} mistakes to avoid when buying {ONE}
list|c|{N} features worth paying for in {ONE}
list|s|{N} things to know about {T}
list|s|{N} facts about {T}
list|s|{N} questions about {T}, answered
list|s|{N} {TA} tips for {A}
list|s|{N} {TA} mistakes to avoid
list|s|{N} {TA} examples to learn from
list|s|{N} {TA} terms explained
list|s|{N} ways {T} can help you {B}
list|dbs|{N} ways to {B}
list|dbs|{N} causes of {P} and what to do about {pthem}
ask|d|Should you {DO}?
ask|d|Is it worth {T}?
ask|d|What do you need to {DO}?
ask|d|How long does it take to {DO}?
ask|d|How much does it cost to {DO}?
ask|d|When is the right time to {DO}?
ask|d|Can you {DO} in {TM}?
ask|d|Can {A} {DO}?
ask|d|What happens when you {DO}?
ask|b|{IS} {ONE} worth it?
ask|b|Do you need {ONE}?
ask|b|Which {T} should you buy?
ask|b|How much should you spend on {ONE}?
ask|c|How long {does} {ONE} last?
ask|b|What makes {GOOD}?
ask|b|Who needs {ONE}?
ask|s|What {is} {T}?
ask|s|How {does} {T} work?
ask|s|{DOES} {T} work?
ask|s|{IS} {T} right for you?
ask|s|What {does} {T} cost?
ask|s|Who {is} {T} for?
ask|dbs|What causes {P}?
guide|d|{T}: a practical guide
guide|d|{T} for beginners|A
guide|d|A step-by-step guide to {T}
guide|d|What to know before you {DO}
guide|d|{T}: what you need and where to start
guide|d|{T} from start to finish
guide|d|A checklist for {T}
guide|d|{T} in {TM}: a step-by-step plan
guide|d|A first-timer's guide to {T}|A
guide|b|{PL}: a buying guide
guide|b|What to look for in {ONE}
guide|b|What to check before you buy {ONE}
guide|b|A buyer's guide to {PL}
guide|b|{PL} explained: types and prices
guide|b|What you get when you pay more for {ONE}
guide|s|{T}: a practical guide
guide|s|{T}, explained in plain English
guide|s|A beginner's guide to {T}|A
guide|s|What to know about {T} before you start
guide|s|How {T} {work}
guide|s|{T}: where to start
guide|s|The basics of {T}
guide|s|What {T} {is}, and what {it} {is} not
guide|s|{T}: common questions, answered
fix|d|Mistakes to avoid when {T}
fix|d|What to do when {T} goes wrong
fix|d|{T} without {P}
fix|d|Why {T} is hard at first, and what helps
fix|b|Mistakes to avoid when buying {ONE}
fix|b|Read this before you buy {ONE}
fix|s|Common {TA} mistakes and how to fix them
fix|s|What people get wrong about {T}
fix|dbs|How to prevent {P}
fix|dbs|What causes {P}, and how to fix {pthem}
fix|dbs|Still dealing with {P}? Start here
fix|dbs|{P}: causes, fixes and what to try first
fix|bs|How {GEN} can help with {P}
vs|dbs|{T} vs. {ALT}: which is right for you?
vs|dbs|{T} or {ALT}: how to choose
vs|dbs|{T} vs. {ALT} for {A}
vs|dbs|{T} vs. {ALT}: cost, effort and results
vs|b|The difference between {ONE} and {ALTONE}
vs|b|When to choose {ONE} over {ALTONE}
vs|b|{ONE} or {ALTONE}: which should you buy?
vs|ds|The difference between {T} and {ALT}
vs|ds|When to choose {T} over {ALT}
vs|dbs|Switching from {ALTONE} to {WITH}: what changes
who|dbs|{GEN} for {A}
who|dbs|{GEN} for {A}: a practical guide
who|d|What {A} should know before {T}
who|d|A plan for {A} who want to {DO}
who|bs|What {A} should know about {GEN}
who|bs|A guide to {GEN} for {A}
who|b|How {A} can choose {ONE}
who|dbs|How {A} can {B}
who|dbs|For {A} who want to {B}
who|dbs|Help for {A} dealing with {P}
gain|bs|{B} with {WITH}
gain|bs|Want to {B}? Try {WITH}
gain|d|Want to {B}? Start by {T}
gain|d|{B} by {T}
gain|bs|{GEN}: one way to {B}
gain|s|How {T} can help you {B}
gain|b|How {ONE} can help you {B}
gain|dbs|What it takes to {B}
gain|dbs|A simple plan to {B}
own|d|What I learned from {T}
own|d|What I wish I knew before {T}
own|d|What went wrong when I tried to {DO}
own|d|How we {DO}: our process, step by step
own|d|My notes on {T}, including what did not work
own|bs|What surprised me about {GEN}
own|b|What I look for in {ONE}
own|b|Why I bought {ONE}, and would I do it again?
own|s|What I learned about {T} by trying it
own|bs|What changed after we switched from {ALTONE} to {WITH}
own|dbs|What we tell {A} about {GEN}
name|d|{T}, step by step
name|d|{DO} in {TM}
name|s|{T}, explained
name|s|{T} made clear
name|b|{PL}, compared`,
  video: `
how|d|How to {DO}
how|d|How to {DO} (step by step)
how|d|How to {DO} in {TM}
how|d|How to {DO} without {P}
how|d|How to {DO} and {B}
how|d|{DO} with me
how|d|How {A} can {DO}
how|b|How to choose {ONE}
how|c|How to set up and use {ONE}
how|bs|How to {B} with {WITH}
how|s|How {T} {work}
how|s|How to get started with {T}
list|d|{N} mistakes to avoid when {T}
list|d|{N} tips before you {DO}
list|d|{N} ways to {DO}
list|d|{DO} in {N} steps
list|b|{N} {KINDS}, side by side
list|b|{N} things to check before you buy {ONE}
list|b|{N} ways to use {ONE}
list|s|{N} things to know about {T}
list|s|{N} {TA} mistakes and how to fix them
list|s|{N} {TA} examples, explained
list|dbs|{N} ways to {B}
ask|d|Can you {DO} in {TM}?
ask|d|Is it worth {T}?
ask|d|What do you need to {DO}?
ask|b|{IS} {ONE} worth it?
ask|b|Do you need {ONE}?
ask|b|Which {T} should you buy?
ask|s|What {is} {T}?
ask|s|{DOES} {T} work?
ask|s|{IS} {T} right for you?
guide|d|{T}: full walkthrough
guide|d|{T} for beginners: start here|A
guide|d|Watch this before you {DO}
guide|b|Watch this before you buy {ONE}
guide|b|{PL}: what to buy first
guide|b|{PL} explained for first-time buyers
guide|s|{T} explained in {TM}
guide|s|{T} explained with real examples
guide|s|{T} for beginners|A
guide|s|{T}: where to start
fix|dbs|{P}? Try this first
fix|dbs|How to fix {P}
fix|dbs|What causes {P}?
fix|d|{T}: what went wrong and how to fix it
fix|b|Don't buy {ONE} until you check this
fix|s|What people get wrong about {T}
vs|dbs|{T} vs. {ALT}: side by side
vs|dbs|{T} vs. {ALT}: which one should you pick?
vs|dbs|{T} vs. {ALT} for {A}
vs|b|{ONE} or {ALTONE}? How to decide
who|dbs|{GEN} for {A}
who|dbs|{A}: how to {B}
who|bs|{T}: what {A} should know
who|d|{A}, watch this before {T}
gain|bs|{B} with {WITH}
gain|d|{B} by {T}
gain|dbs|Want to {B}? Start here
own|d|What I learned from {T}
own|d|Trying to {DO} for the first time
own|d|What I wish I knew before {T}
own|d|How I {DO}, start to finish
own|c|Unboxing and first look: {T}
own|b|An honest look at my {T}
own|bs|What surprised me about {GEN}
own|dbs|Answering your questions about {GEN}
own|dbs|I switched from {ALTONE} to {WITH}. Here is what changed
name|d|{T}, start to finish
name|bs|{T} in {TM}
name|bs|{T}, explained`,
  email: `
how|d|How to {DO}
how|d|How to {DO} in {TM}
how|d|An easier way to {DO}
how|b|How to choose {ONE}
how|b|How to look after your {T}
how|s|Getting started with {T}
how|bs|How to {B} with {WITH}
list|d|{N} tips for {T}
list|d|{N} things to do before you {DO}
list|b|{N} {KINDS} to compare
list|b|{N} questions to ask before you buy {ONE}
list|s|{N} {TA} tips
list|s|{N} things to know about {T}
list|dbs|{N} ways to {B}
ask|d|Ready to {DO}?
ask|d|Planning to {DO}?
ask|d|What is stopping you from {T}?
ask|b|Still looking for {ONE}?
ask|b|Need {ONE}?
ask|c|Is it time to replace your {T}?
ask|s|Curious about {T}?
ask|s|{IS} {T} right for you?
ask|dbs|Want to {B}?
ask|dbs|Tired of {P}?
guide|d|Your checklist for {T}
guide|d|Before you {DO}
guide|b|Before you buy {ONE}
guide|b|A short guide to {PL}
guide|s|A short guide to {T}
guide|s|{T} in plain English
guide|s|{T}: start here
fix|dbs|Let's fix {P}
fix|dbs|What to do about {P}
fix|dbs|{P}? This may help
fix|d|A common mistake when {T}
fix|s|A common {TA} mistake
vs|dbs|{T} or {ALT}?
vs|b|{ONE} or {ALTONE}? Our view
vs|dbs|Moving from {ALTONE} to {WITH}
who|dbs|For {A}: {T}
who|dbs|A note for {A}
who|dbs|{GEN} for {A}
who|dbs|Made for {A} who want to {B}
gain|dbs|One idea to help you {B}
gain|dbs|{B}, one step at a time
gain|bs|{B} with {WITH}
gain|d|{B} by {T}
own|d|What we learned from {T}
own|bs|What we learned about {GEN} this month
own|b|The story behind our {T}
own|dbs|You asked about {GEN}
sell|b|{OF}: {T}
sell|ds|{OF}
sell|b|New from {BR}: {T}
sell|b|{T}, now at {BR}
sell|b|Your {T}: {OF}
sell|b|Back in stock: {T}
sell|ds|New from {BR}: help with {T}
name|b|Our {T}
name|s|About {T}
name|d|About {T}`,
  ad: `
how|d|How to {DO}
how|d|Learn to {DO}
how|d|{DO} in {TM}
how|b|How to choose {PL}
how|s|Learn about {T}
list|dbs|{N} ways to {B}
list|b|{N} {KINDS} to compare
list|d|{N} ways to {DO}
ask|d|Ready to {DO}?
ask|d|Want to {DO}?
ask|b|Need {ONE}?
ask|b|Looking for {PL}?
ask|s|New to {T}?
ask|dbs|Want to {B}?
ask|dbs|Tired of {P}?
guide|d|Start {T} today
guide|d|Get help with {T}
guide|b|{PL}: a buying guide
guide|s|Your guide to {T}
guide|s|{T} made clear
fix|dbs|Fix {P}
fix|dbs|Help with {P}
fix|dbs|Dealing with {P}?
vs|b|{T} vs. {ALT}
vs|b|An alternative to {ALTONE}
who|dbs|{T} for {A}
who|dbs|Made for {A}
who|dbs|Help for {A}
who|dbs|{A}, start here
gain|dbs|{B}
gain|bs|{B} with {WITH}
gain|dbs|Start {BING}
gain|dbs|{B} with {BR}
sell|b|Shop {PL}
sell|b|Shop {PL} at {BR}
sell|b|{BR} {T}
sell|b|See our {PL}
sell|b|Compare {PL}
sell|b|Find your {T}
sell|b|Order {ONE} online
sell|b|Browse {PL}
sell|b|See {TA} prices
sell|dbs|{OF}
sell|ds|Talk to {BR}
sell|ds|{T} with {BR}
sell|ds|Ask {BR} about {T}
sell|ds|Book a call with {BR}
name|b|{T}
name|s|{T}
name|d|{T}
name|dbs|{BR}`,
  product: `
name|b|{T}
name|b|{BR} {T}
name|b|{T} by {BR}
name|b|The {BR} {T}
name|b|Everyday {T}
who|b|{T} for {A}
who|b|{BR} {T} for {A}
who|b|{T} made for {A}
who|b|Made for {A} who want to {B}
who|b|{A}, meet your next {T}
who|b|{T} for {A} who want to {B}
gain|b|{B} with {ONE}
gain|b|{B} with the {BR} {T}
gain|b|{T} to help you {B}
gain|b|{T} designed to help you {B}
gain|b|{B}. {T} from {BR}
gain|b|A simple way to {B}
fix|b|{T} for people tired of {P}
fix|b|Dealing with {P}? Meet {ONE} that can help
fix|b|{T} built with {P} in mind
vs|b|An alternative to {ALTONE}
vs|b|For when {ALTONE} {altis} not enough
vs|b|{ONE} instead of {ALTONE}
ask|b|Looking for {ONE}?
ask|b|Want to {B}?
ask|b|Need {ONE} for {A}?
sell|b|New: {T}
sell|b|New from {BR}: {T}
sell|b|{T}: {OF}
sell|b|{BR} {T}, {OF}
sell|b|Meet the {BR} {T}
list|b|{N} reasons to choose {ONE}
list|b|{N} ways to use {ONE}
list|b|Choose from {N} {KINDS}`,
};
export const PATTERNS = Object.fromEntries(Object.entries(RAW).map(([f, t]) => [f, t.trim().split('\n').map(l => { const [g, k, s, no] = l.split('|'); return { g, k, s, no: no || '', need: uniq([...s.matchAll(/\{([A-Za-z]+)\}/g)].map(m => m[1])) }; })]));
export const PATTERN_COUNT = Object.values(PATTERNS).reduce((n, a) => n + a.length, 0);

// ---- reading the topic ----
const BUY = /(?:shoe|boot|sock|shirt|tee|jacket|coat|dress|hat|glove|scarf|bag|backpack|tote|wallet|belt|watch|ring|necklace|bracelet|earring|candle|mug|cup|glass|bottle|tumbler|pan|skillet|wok|pot|knife|knives|board|kettle|blender|mixer|oven|grill|desk|chair|table|lamp|light|bulb|sofa|couch|mattress|pillow|sheet|blanket|throw|towel|rug|curtain|shelf|shelves|cabinet|drawer|box|basket|bin|vacuum|heater|fan|filter|laptop|phone|tablet|monitor|keyboard|mouse|headphone|earbud|speaker|charger|cable|camera|lens|tripod|printer|router|case|stand|holder|bike|helmet|tent|cooler|toy|puzzle|doll|crib|stroller|leash|collar|bed|bowl|feeder|planter|tool|drill|saw|hammer|screwdriver|wrench|kit|set|machine|serum|cream|soap|shampoo|perfume|poster|print|frame|mirror|clock|vase|plate|notebook|journal|planner|pen|sticker|ornament|wreath|mat|robe|slipper|sneaker|sandal|hoodie|sweater|legging|jeans|coffee|tea|wallpaper|tile|faucet|mower|trimmer|umbrella|jar|kayak|paddle)s?$/i;
const CONCEPT = /(?:ing|tion|sion|ism|ity|ness|ship|ology|ance|ence|care|ment|ics|graphy|law|tech|crypto|bitcoin|blockchain|ai|fiction|poetry|history|science|faith|love|grief|anxiety|culture|leadership)$/i;
const COUNTED = /(?:loan|score|return|shed|wedding|budget|plan|contract|website|blog|podcast|business|store|shop|app|team|house|home|garden|car|trip|party|resume|portfolio|mortgage|lease|visa|passport|will|trust|logo|brand|newsletter|funnel|campaign|strategy|template|checklist|landing page|page|email|event|course|book|recipe|routine|habit|policy|audit|report|survey|interview|degree|license|permit|pool|deck|roof|kitchen|bathroom|puppy|dog|cat|horse|account|card|grant|invoice|quote|meeting|job|career|company|startup|franchise|diet|workout|marathon|system|process|network|domain|server|database|model|test|exam|baby|holiday|vacation)$/i;
// can this subject take "a" ("a credit score"), and does it probably want it
export function articleChoice(topic) { const t = clean(topic).replace(/^(?:how to|about)\s+/i, ''); if (!t || /^(?:a|an|the|my|your|our)\s/i.test(t) || kind(t) !== 'thing' || isPlural(t) || isMass(t) || /^[A-Z]{2,}$/.test(t)) return null; const w = t.split(/\s+(?:for|with|of|in|without|from)\s+/i)[0]; if (CONCEPT.test(w)) return null; return { text: withA(lc(t)), on: COUNTED.test(w) }; }
export function readTopic(topic, force) {
  const t = clean(topic).replace(/^(?:how to|about)\s+/i, ''), k = kind(topic);
  const w = t.split(/\s+(?:for|with|of|in|without|from)\s+/i)[0], guess = k === 'do' || k === 'doing' ? 'd' : BUY.test(w) || (/\w{3,}(?:ers?|izers?)$/i.test(w) && !/(?:career|water|paper|power|computer|teacher|career|beginner|summer|winter|weather|cancer|charter|father|mother|order|center|offer|letter|chapter|september|october|november|december|easter)s?$/i.test(w)) ? 'b' : 's';
  return { kind: force || guess, guess };
}
const benefitDo = b => { let t = noEnd(b).replace(/^(?:so (?:that )?)?(?:they|you|people|readers|customers) (?:can|will)\s+/i, '').replace(/^to\s+/i, ''); const k = kind(t); if (k === 'third') { t = toDo(t); t = t.replace(/^(?:help|let) you (?:to )?/, '').replace(/^keep you\b/, 'stay').replace(/^make you\b/, 'feel').replace(/^(save|give|get) you\b/, (m, v) => (v === 'give' ? 'get' : v)); return t; } if (k === 'do' || k === 'doing') return toDo(t).replace(/^keep you\b/, 'stay'); t = t.replace(/^no more\s+/i, 'rid of '); return 'get ' + (/^rid of/.test(t) ? t : withDet(lc(t))); };

export function context(o) {
  const topic = noEnd(o.topic).replace(/^(?:how to|about)\s+/i, '').replace(/\b(?:ai|seo|crm|diy|hr|vpn|api|usb|led|tv|usa|uk|faq|roi|kpi|b2b|pr|pdf|fba|llc)\b/g, m => m.toUpperCase()), { kind: k } = readTopic(o.topic, o.kind), c = { k };
  if (!topic) return c;
  if (k === 'd') { const act = kind(topic) === 'thing' && !o.kind ? topic : lc(topic); c.DO = lc(toDo(act)); c.T = c.WITH = c.GEN = toDoing(act); }
  else {
    let t = lc(kind(topic) === 'do' && k === 's' ? toDoing(topic) : topic); const ac = k === 's' && articleChoice(topic); if (ac && (o.article ?? ac.on)) t = ac.text;
    const a = agree(t), bare = t.replace(/^(?:a|an|the)\s+/i, '');
    c.T = k === 'b' ? bare : t; c.WITH = c.GEN = t; c.is = a.is; c.does = a.does; c.IS = a.is; c.DOES = a.does; c.it = a.it; c.work = a.p ? 'work' : 'works';
    if (bare.split(' ').length <= 3 && !/\s(?:of|for|with|in|and|from)\s/i.test(bare)) c.TA = singular(bare);
    if (k === 'b') { const mass = isMass(bare), pl = isPlural(bare); c.mass = mass; c.WITH = c.ONE = withDet(t); c.GEN = c.PL = plural(bare); c.SG = singular(bare); c.KINDS = mass ? 'kinds of ' + bare : plural(bare); c.GOOD = mass || pl ? 'good ' + bare : 'a good ' + bare; if (pl) { c.IS = 'are'; } }
  }
  const A = noEnd(o.audience).replace(/^for\s+/i, ''); if (A) c.A = /^(?:someone|anyone|everyone|a person|the person) who \S/i.test(A) ? 'people ' + A.replace(/^(?:a |the )?\S+ (who) (\S+)/i, (m, a, v) => 'who ' + (v === 'is' ? 'are' : v === 'has' ? 'have' : unThird(v) || v)) : lc(/^(?:anyone|everyone|someone|people|the|my|your|our)\b/i.test(A) ? A : plural(A.replace(/^(?:a|an)\s+/i, '')));
  if (clean(o.benefit) && !isClause(o.benefit)) { c.B = lc(benefitDo(o.benefit)); c.BING = toDoing(c.B); }
  const n = parseInt(o.number, 10); if (n >= 2 && n <= 999) c.N = String(n);
  if (clean(o.time)) c.TM = lc(noEnd(o.time)).replace(/^(?:in|under|within)\s+/i, '');
  if (clean(o.problem) && !isClause(o.problem)) { const p = lc(noEnd(o.problem)), a = agree(p); c.P = kind(p) === 'do' && !/^\S+(?: (?!a |an |the |your |out |up |off |to |on |in |too |my |for |with |time|money|sleep)\S+)$/i.test(p) ? toDoing(p) : p; c.pthem = a.them; }
  if (clean(o.alt)) { const a = lc(noEnd(o.alt)); c.ALT = k === 'd' && kind(a) === 'do' ? toDoing(a) : a.replace(/^(?:a|an)\s+/i, ''); c.ALTONE = k === 'b' ? withDet(a) : c.ALT; c.altis = agree(a).is; }
  if (clean(o.brand)) c.BR = noEnd(o.brand);
  if (clean(o.offer)) c.OF = noEnd(o.offer);
  return c;
}

const stem = w => w.toLowerCase().replace(/[^a-z]/g, '').replace(/(?:ing|ers|er|ed|es|s)$/, '').slice(0, 6);
const SKIP = new Set('with your from when what that this they them have before after about which should'.split(' ').map(stem));
// the same word twice reads badly ("How to start starting a podcast"), so such lines are dropped
function repeats(p, c, text) {
  const own = p.s.replace(/\{[A-Za-z]+\}/g, ' ').split(/[^A-Za-z']+/).filter(w => w.length > 2).map(stem).filter(x => x.length > 2 && !SKIP.has(x));
  const slots = p.need.filter(k => !['is', 'does', 'IS', 'DOES', 'it', 'work', 'pthem', 'altis', 'N'].includes(k)).map(k => uniq(String(c[k]).split(/[^\p{L}']+/u).filter(w => w.length > 3).map(stem).filter(x => x.length > 2 && !SKIP.has(x))));
  const all = [...uniq(own), ...slots.flat()]; return new Set(all).size !== all.length;
}
export const fill = (s, c) => s.replace(/\{([A-Za-z]+)\}/g, (m, k) => c[k]);

export function headlines(o, format, letterCase = 'sentence') {
  const c = context(o); if (!c.T) return { list: [], ctx: c };
  const seen = new Set(), out = [];
  for (const p of PATTERNS[format]) {
    if (!(p.k.includes(c.k) || (p.k === 'c' && c.k === 'b' && !c.mass)) || !p.need.every(k => c[k])) continue;
    if (p.no === 'A' && c.A && /beginner|first|new/i.test(c.A)) continue;
    if (repeats(p, c)) continue;
    let s = fill(p.s, c).replace(/\s+/g, ' ').trim();
    s = letterCase === 'title' ? titleCase(sentCase(s)) : sentCase(s);
    const key = s.toLowerCase(); if (seen.has(key)) continue; seen.add(key);
    out.push({ id: p.g + ':' + p.s, g: p.g, text: s, needs: p.need });
  }
  return { list: out, ctx: c };
}
export function order(list, seed) { return seed ? list.slice().sort((a, b) => hash(a.id + seed) - hash(b.id + seed)) : list; }
export function verdict(text, format, px) {
  const f = FORMATS.find(x => x.v === format), n = len(text);
  if (f.max && n > f.max) return { bad: true, t: `${n - f.max} over the ${f.max} limit` };
  if (f.px && px > f.px) return { warn: true, t: 'May be cut off in Google' };
  if (f.soft && n > f.soft) return { warn: true, t: format === 'email' ? 'May be cut off on phones' : format === 'video' ? 'Long, may be cut off' : 'Long for a product grid' };
  return { t: f.max ? `Fits the ${f.max} limit` : f.px ? 'Should fit in Google' : 'Short enough for most phones' };
}
