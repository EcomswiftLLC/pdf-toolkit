// English helpers for the writing tools: a/an, singular and plural, verb forms, letter case, lists and marked gaps.
// No DOM here, so the same code runs in tests. Nothing in this file invents content.

const set = s => new Set(s.trim().split(/\s+/));

// ---- gaps: a missing fact travels through the text as key + question, and is drawn as a marked blank ----
const G0 = '\uE000', G1 = '\uE001', G2 = '\uE002';
export const GAP_RE = /\uE000([^\uE001]*)\uE001([^\uE002]*)\uE002/g;
export const gap = (key, question) => G0 + key + G1 + question + G2;
export const hasGap = s => String(s).includes(G0);
export const countGaps = s => (String(s).match(GAP_RE) || []).length;
export const plainGaps = s => String(s).replace(GAP_RE, (m, k, q) => `[${q}]`);
export const splitGaps = s => { const out = []; let p = 0; for (const m of String(s).matchAll(GAP_RE)) { if (m.index > p) out.push(s.slice(p, m.index)); out.push({ key: m[1], q: m[2] }); p = m.index + m[0].length; } if (p < s.length) out.push(s.slice(p)); return out; };
export const unGap = s => String(s || '').replace(/[\uE000-\uE002]/g, '');

// ---- cleaning what people type ----
export const clean = s => unGap(s).replace(/[\u200B\u200E\u200F\uFEFF]/g, '').replace(/\s+/g, ' ').trim();
export const lines = s => unGap(s).split(/\r?\n/).map(x => clean(x).replace(/^(?:[-*\u2022\u2013]|\d{1,2}[.)])\s+/, '')).filter(Boolean);
export const noEnd = s => clean(s).replace(/[\s.,;:!?]+$/, m => (/\betc\.$|\b[A-Z]\.[A-Z]\.$|\b(?:Inc|Ltd|Co|Jr|Sr|a\.m|p\.m)\.$/i.test(clean(s)) ? '.' : ''));
export const cap = s => { const t = String(s || ''); const w = t.match(/^["'(\u201C\u2018]*(\S+)/); if (w && /^[a-z][A-Z]|^\S+@\S+\.|^https?:|^www\./.test(w[1])) return t; return t.replace(/^(["'(\u201C\u2018]*)(\p{Ll})/u, (m, a, b) => a + b.toUpperCase()); };
export const words = s => (plainGaps(s).match(/[\p{L}\p{N}][\p{L}\p{N}'\u2019.,&%-]*/gu) || []).length;
// one or more complete sentences from what someone typed
export const sent = s => { const t = clean(s); if (!t) return ''; const c = t.replace(/([.!?]["')\u201D\u2019]?\s+)(\p{Ll})/gu, (m, a, b, i) => (/\b(?:e\.g|i\.e|vs|approx|etc|no|st|dr|mr|mrs|ms|a\.m|p\.m)\.\s+$/i.test(t.slice(0, i) + a) ? m : a + b.toUpperCase())); return cap(c).replace(/[,;:\s]+$/, '') .replace(/([^.!?\u2026])$/, (m, a) => (/["')\u201D\u2019]/.test(a) && /[.!?]["')\u201D\u2019]$/.test(c) ? a : a + '.')); };
export const paras = s => unGap(s).split(/\n\s*\n/).map(p => p.split(/\n/).map(x => clean(x)).filter(Boolean).map(sent).join(' ')).filter(Boolean);
export const sentences = s => String(s).replace(/\b(e\.g|i\.e|vs|approx|etc|No|St|Dr|Mr|Mrs|Ms|Inc|Ltd|a\.m|p\.m)\./g, '$1\u2024').split(/(?<=[.!?]["')\u201D\u2019]?)\s+/).map(x => x.replace(/\u2024/g, '.').trim()).filter(Boolean);

// ---- first word to lower case, but only when it is an ordinary word (names keep their capital) ----
const COMMON = set(`a an the this that these those my your our their his her its some any every each all both no most many more few several another other one two three four five six seven eight nine ten
i'm we you they he she it there here when where while if because since although after before during until with without within from for by at on in of off out over under up down to into onto about as than then so and or but not
new old good better great small big large long short high low hot cold warm cool dry wet soft hard light heavy dark bright fast slow quick easy simple plain clean fresh free full empty early late daily weekly monthly yearly busy first last next extra double single triple thick thin wide narrow deep shallow round square flat strong weak safe quiet loud young local online home house handmade homemade hand-poured hand-made organic natural cotton linen wool leather wood wooden oak walnut steel stainless ceramic glass plastic paper metal brass copper silver gold black white red blue green yellow orange pink purple brown gray grey navy beige olive waterproof adjustable reusable portable folding removable washable breathable lightweight machine
people parents beginners customers buyers sellers owners homeowners runners cooks bakers writers teachers students teams managers developers designers freelancers travelers gardeners women men kids children families anyone everyone someone small-business
water coffee tea bread soap candle candles food dog cat pet garden kitchen bathroom bedroom office car bike travel email search website price cost money time work sleep skin hair body hand hands feet foot head back data software marketing sales business product products order orders delivery shipping shoes shoe boots socks shirt shirts bag bags jacket jackets sheets blanket blankets mug mugs lamp lamps desk desks chair chairs table tables pan pans knife knives`);
const COMMON_END = /(?:ated|ized|cted|nted|shed|ally|tion|ness|able|ible|ful|less|ous)$/;
const COMMON_END2 = /(?:ent|ant|ic|al|ive|ary|ory|ity|ism|ology|ure|ance|ence|graphy|ment)$/;
export function lc(s) {
  const t = clean(s), m = t.match(/^([A-Z])([a-z'\u2019-]*)(?=[\s,.;:]|$)/); if (!m) return t;
  const w = m[0].toLowerCase(); if (w === 'i') return t;
  if (COMMON.has(w) || VERBS.has(w) || VERBS.has(unThird(w)) || GER.has(w) || (w.length > 5 && COMMON_END.test(w)) || (w.length > 6 && COMMON_END2.test(w) && !/^(?:january|february|atlantic|vincent|titanic|catholic|islamic|hispanic|celtic|olympic|germanic|provence|florence|clarence|lawrence|terrence|valentine|canadian)$/.test(w))) return w + t.slice(m[0].length);
  return t;
}

// ---- a / an ----
const SPELLED = 'AEFHILMNORSX';
export function aAn(phrase) {
  const t = clean(phrase).replace(/^["'(\u201C\u2018]+/, ''), w = (t.match(/^[\p{L}\p{N}.&$-]+/u) || [''])[0], l = w.toLowerCase();
  if (!w) return 'a';
  if (/^\d/.test(w)) return /^(?:8|11(?!\d)|18(?!\d))/.test(w) ? 'an' : 'a';
  const first = w.split('-')[0];
  if (/^[a-z]$/.test(first) && t !== 'a') return SPELLED.includes(first.toUpperCase()) ? 'an' : 'a';
  if (/^[A-Z]{2,}\d*$/.test(first) || /^[A-Z]$/.test(first)) return (first.length <= 3 || !/[AEIOU]/.test(first)) ? (SPELLED.includes(first[0]) ? 'an' : 'a') : /^[AEIOU]/.test(first) ? 'an' : 'a';
  if (/^(?:honest|honor|honour|hour|heir|herb(?!ert|ivore))/.test(l)) return 'an';
  if (/^(?:uni(?!n|m)|use|usa|usu|ute|eu|ewe|one(?!i)|once|ukulele|ubiq|urin|ura)/.test(l)) return 'a';
  return /^[aeiou]/.test(l) ? 'an' : 'a';
}
export const withA = p => `${aAn(p)} ${p}`;

// ---- nouns ----
const MASS = set(`mesh fleece foam felt lace velvet suede denim canvas ripstop padding stitching lighting charging coffee tea bread soap honey furniture software hardware clothing jewelry jewellery equipment advice marketing water milk juice wine beer rice pasta flour sugar salt chocolate butter oil cream shampoo conditioner paint ink paper wood leather cotton linen wool fabric yarn thread string clay sand soil compost mulch food meat cheese fish music art photography research information data news luggage baggage makeup skincare sunscreen perfume incense seo housing insurance traffic content copywriting money cash time work homework knowledge evidence training yoga pilates gravel cement concrete glue tape foam detergent bleach toothpaste deodorant lotion granola cereal oatmeal jerky popcorn candy tofu yogurt garlic ginger turmeric cinnamon matcha kombucha protein collagen magnesium stationery lingerie sportswear knitwear outerwear footwear cookware bakeware glassware tableware flatware silverware cutlery bedding lighting gardening baking cooking running cycling swimming budgeting fasting recycling composting networking accounting bookkeeping hosting coaching consulting hiring onboarding fishing hiking camping knitting sewing pottery carpentry wax mead cider lace denim velvet silk felt fleece grass moss straw charcoal firewood fertilizer jam marmalade syrup vinegar mustard ketchup salsa hummus
energy sleep health confidence control comfort space storage support freedom peace privacy safety security productivity focus balance strength stability warmth moisture heat growth engagement revenue income debt weight stress pain fun value quality speed performance visibility accuracy feedback communication exposure credit capital inventory waste noise dust rust mold parking shade access help relief protection hydration nutrition education insulation ventilation electricity gas fuel transportation shipping delivery packaging jewellery meditation fashion childcare healthcare self-care mindfulness patience praise trust attention mail tape glitter resin plastic rubber metal steel gold silver`);
const PL = { person: 'people', child: 'children', man: 'men', woman: 'women', foot: 'feet', tooth: 'teeth', mouse: 'mice', goose: 'geese', knife: 'knives', wife: 'wives', life: 'lives', leaf: 'leaves', shelf: 'shelves', loaf: 'loaves', half: 'halves', scarf: 'scarves', wolf: 'wolves', thief: 'thieves', self: 'selves', potato: 'potatoes', tomato: 'tomatoes', hero: 'heroes', echo: 'echoes', analysis: 'analyses', crisis: 'crises', thesis: 'theses', criterion: 'criteria', quiz: 'quizzes', series: 'series', species: 'species', sheep: 'sheep', aircraft: 'aircraft', bus: 'buses', gas: 'gases', lens: 'lenses', canvas: 'canvases', atlas: 'atlases', yes: 'yeses' };
const SG = Object.fromEntries(Object.entries(PL).map(([a, b]) => [b, a]));
const S_SINGULAR = set('glass dress lens bus gas canvas atlas news chess business class process access success analysis basis crisis thesis tennis yes plus virus bonus campus census cactus octopus status focus christmas brass grass moss boss bass compass mattress harness fitness wellness illness address princess mess press stress progress congress express pass mass loss cross kiss series species gps ios aws sms pos physics mathematics economics athletics politics cosmos iris tortoise swiss texas paris kansas asbestos citrus hummus walrus apparatus');
const PL_ONLY = set('people children men women feet teeth mice geese scissors pants jeans shorts trousers glasses sunglasses headphones earbuds pliers tweezers tights leggings pajamas clothes goods groceries dice criteria media police cattle binoculars');
const CUT = /\s+(?:of|for|with|without|in|from|that|which|who|to|by|on|at|under|over|made|using|between|about|near|aged|and\s+(?:its|their))\s+/i;
export function head(phrase) { let t = clean(phrase).replace(/\(.*$/, '').trim(); const cm = t.indexOf(','); if (cm > 0 && (t.slice(0, cm).includes(' ') || /s$/.test(t.slice(0, cm)))) t = t.slice(0, cm); const m = t.split(CUT)[0].trim(); const w = m.split(/\s+/).pop() || ''; return { pre: m.slice(0, m.length - w.length), w, post: t.slice(m.length) + clean(phrase).slice(t.length) }; }
export function isPlural(phrase) {
  const t = clean(phrase); if (/\s(?:and|&)\s/.test(t.split(CUT)[0]) && !/^(?:rock|salt|mac|bed)\s/i.test(t)) { const last = head(t).w.toLowerCase(); if (/s$/.test(last) && !S_SINGULAR.has(last)) return true; if (!MASS.has(last)) return true; }
  const w = head(t).w.toLowerCase().replace(/[^\p{L}-]/gu, ''); const tail = w.split('-').pop();
  if (PL_ONLY.has(tail)) return true; if (S_SINGULAR.has(tail) || MASS.has(tail)) return false;
  return /[^s]s$/.test(tail) && !/(?:ss|us|is)$/.test(tail) && tail.length > 2 || SG[tail] !== undefined && !S_SINGULAR.has(tail);
}
export function isMass(phrase) { const w = head(phrase).w.toLowerCase(); return MASS.has(w) || (/ing$/.test(w) && VERBS.has(unGerund(w)) && !/^(?:building|painting|drawing|ring|string|earring|covering|setting|meeting|listing|recording|cutting|wedding|landing|opening|clothing|topping|filling|frosting)$/.test(w)); }
const plWord = w => { const l = w.toLowerCase(); if (PL[l]) return l === w ? PL[l] : cap(PL[l]); if (/[^aeiou]y$/i.test(w)) return w.slice(0, -1) + 'ies'; if (/(?:s|x|z|ch|sh)$/i.test(w)) return w + 'es'; if (/man$/i.test(w) && !/(?:human|german|roman|shaman|talisman)$/i.test(w)) return w.slice(0, -2) + 'en'; return w + 's'; };
const sgWord = w => { const l = w.toLowerCase(); if (SG[l]) return l === w ? SG[l] : cap(SG[l]); if (PL_ONLY.has(l) || S_SINGULAR.has(l)) return w; if (/ies$/i.test(w) && w.length > 4 && !/^(?:movies|cookies|zombies|hoodies|smoothies|brownies|calories|selfies|newbies|foodies|walkies|onesies)$/i.test(w)) return w.slice(0, -3) + 'y'; if (/(?:[sx]|ch|sh|zz)es$/i.test(w) && !/(?:shoes|cases|vases|bases|houses|horses|nurses|purses|phases|roses|noses|hoses|blouses|courses|releases|purchases|exercises|causes|clauses|pauses|uses|mouses|spouses|axes)$/i.test(w)) return w.slice(0, -2); if (/[^s]s$/i.test(w)) return w.slice(0, -1); return w; };
const shape = (phrase, fn) => { const { pre, w, post } = head(phrase); const parts = w.split('-'), last = parts.pop(); return pre + [...parts, fn(last)].join('-') + post; };
export const plural = p => (isPlural(p) || isMass(p) ? clean(p) : shape(p, plWord));
export const singular = p => (isPlural(p) ? shape(p, sgWord) : clean(p));
export const count = (n, one, many) => `${n} ${n === 1 ? one : many || plural(one)}`;
const NUMW = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];
export const numWord = n => NUMW[n] || String(n);
// "Merino socks" + it/they agreement for the rest of a sentence
export const agree = (phrase, force) => { const p = force === 'pl' || (force !== 'sg' && force !== 'mass' && isPlural(phrase)); return p ? { p, is: 'are', has: 'have', does: 'do', it: 'they', It: 'They', them: 'them', its: 'their', this: 'these', This: 'These', s: '' } : { p, is: 'is', has: 'has', does: 'does', it: 'it', It: 'It', them: 'it', its: 'its', this: 'this', This: 'This', s: 's' }; };
// "a wool blanket", "wool socks", "ground coffee"
export const withDet = (phrase, force) => { const t = clean(phrase); if (/^(?:a|an|the|my|your|our|their|his|her|this|that|these|those|some|any|every|each|one|more|less|fewer|better|enough|no|\d+)\s/i.test(t)) return t; return force === 'pl' || force === 'mass' || (!force && (isPlural(t) || isMass(t))) ? t : withA(t); };

// ---- verbs ----
export const VERBS = set(`accept access achieve act adapt add adjust advertise afford age agree aim allow analyze announce answer apply approve arrange ask assemble assess attach attract automate avoid
back bake balance bathe beat become begin blend block blog boil book boost borrow brew bring browse brush budget build burn buy calculate call calm camp care carry carve catch celebrate change charge chase chat check choose clean clear climb close coach collect color combine commute compare compete complete compost connect consider control convert cook cool cope copy count cover craft create crochet cure cut cycle
dance deal declutter decorate defend delegate delete deliver design develop diagnose dig discover display do document draft drain draw dress drink drive drop dry dye earn eat edit eliminate email embroider empty enjoy ensure enter escape estimate exchange exercise expand explain explore export express extend
face fall fast feed feel ferment fight file fill film filter finance find finish fish fit fix flip fly focus fold follow forget format freeze freelance fry gain garden gather generate get gift give glue go grill grind grow guide
handle hang have heal hear heat help hide hike hire hit hold host identify ignore import improve increase inspect install insulate integrate invest invite iron join judge jump keep kick knit knock know
label land launch layer lead learn leave lend let level lift light limit link list listen live load lock look lose love lower maintain make manage map market master match maximize measure meditate meet melt mend mentor merge migrate minimize mix monitor mount move mow nail name navigate negotiate notice nurture
offer open operate optimize order organize outsource overcome own pack paint park pass pay peel perform persuade photograph pick pitch place plan plant play plug polish post pour practice praise prepare present preserve press prevent price print prioritize produce program promote proofread protect prove prune publish pull purchase push put
quit raise rank reach read rebuild receive recognize record recover recycle reduce refinance refinish refresh refund relax release remember remodel remove renovate rent repair replace reply report rescue research reset resist resize resolve respond rest restore retire reuse review reward ride rinse roast roll run
save saute scale scan schedule scrape scrub seal season secure see seed select sell send separate serve set settle sew shape share sharpen shave ship shoot shop shorten show shower shrink sign simplify sing sit skate sketch ski skip sleep slice slow smoke smooth soak solve sort sound sow speak speed spend split spot spray spread stack stage stain stand start stay steam stir stop store stream strengthen stretch structure study style submit subscribe succeed support survive sweep swim switch
take talk tame teach tell test text thank thicken think thread throw tie tighten tile time toast tone track trade train transfer transform translate transplant travel treat trim trust try tune turn type understand unlock unpack update upgrade upload use validate verify view visit volunteer wait wake walk want warm wash watch water wear weave welcome whip whittle win wipe wire work worry wrap write yield zoom hurt ache leak crack break squeak slip peel fade rust stretch stick smell bother contain feature include suit hug wick resist repel dissolve trap block point repot invoice onboard troubleshoot declutter meditate negotiate crochet embroider ferment pickle roast poach blanch caulk grout sand prune mulch propagate transplant fertilize germinate laminate frame reupholster refinish restore renovate insulate unclog defrost reseason deglaze proofread annotate outline brainstorm summarize paraphrase transcribe translate subtitle animate storyboard livestream monetize budget refinance consolidate incorporate trademark copyright patent license outsource delegate recruit interview retain upsell crosspost syndicate retarget segment scrape parse refactor debug deploy containerize encrypt decrypt reformat reinstall uninstall reboot sip soften absorb attach slide adjust pop snap nap jog hop chop peel bend swap sample taste tuck rotate steer aim charge recharge reheat rewash last`);
const NOUNISH = set('email search water time work price color light text list plan design market garden sleep travel exercise budget budgeting food fast fish coffee paint label report review research order offer');
const IRR_ING = { die: 'dying', lie: 'lying', tie: 'tying', see: 'seeing', be: 'being', dye: 'dyeing', whip: 'whipping', travel: 'traveling', cancel: 'canceling', refer: 'referring', begin: 'beginning', forget: 'forgetting', submit: 'submitting', permit: 'permitting', commit: 'committing', format: 'formatting', program: 'programming', label: 'labeling', level: 'leveling', control: 'controlling', transfer: 'transferring', prefer: 'preferring', quit: 'quitting', panic: 'panicking', transplant: 'transplanting', singe: 'singeing', budget: 'budgeting', market: 'marketing', fix: 'fixing', mix: 'mixing', wax: 'waxing', blog: 'blogging', unplug: 'unplugging', reset: 'resetting', upset: 'upsetting', zigzag: 'zigzagging', visit: 'visiting', edit: 'editing', limit: 'limiting', open: 'opening', listen: 'listening', season: 'seasoning', offer: 'offering', order: 'ordering', enter: 'entering', deliver: 'delivering', discover: 'discovering', develop: 'developing', gather: 'gathering', filter: 'filtering', recover: 'recovering', garden: 'gardening', answer: 'answering', cover: 'covering', monitor: 'monitoring', consider: 'considering', shower: 'showering', water: 'watering', remember: 'remembering', tighten: 'tightening', shorten: 'shortening', strengthen: 'strengthening', sharpen: 'sharpening', thicken: 'thickening', lower: 'lowering', mentor: 'mentoring', master: 'mastering', color: 'coloring' };
export function gerundWord(v) {
  const w = v.toLowerCase(); if (IRR_ING[w]) return IRR_ING[w];
  if (/[^aeiouy]?ee$|oe$|ye$/.test(w)) return w + 'ing'; if (/ie$/.test(w)) return w.slice(0, -2) + 'ying'; if (/e$/.test(w)) return w.slice(0, -1) + 'ing';
  if (/^(?:re|un|over|in|out|up|be|ad|for|com|con)(?:pot|cut|run|set|fit|wrap|plan|stop|skin|gin|mit|get|bid|ship|pel|plug|tap|pin|zip|tag|cap|map|sit|lap|fer|begin)$/.test(w) || /^(?:begin|admit|permit|submit|commit|refer|prefer|control|equip)$/.test(w)) return w + w.slice(-1) + 'ing';
  if (/^[^aeiou]*[aeiou][^aeiouwxy]$/.test(w) || /^qu[aeiou][^aeiouwxy]$/.test(w)) return w + w.slice(-1) + 'ing';
  return w + 'ing';
}
const GER = new Map(); for (const v of VERBS) GER.set(gerundWord(v), v);
export const unGerund = w => GER.get(w.toLowerCase()) || '';
export function thirdWord(v) { const w = v.toLowerCase(); if (w === 'have') return 'has'; if (w === 'be') return 'is'; if (/(?:s|x|z|ch|sh|o)$/.test(w)) return w + 'es'; if (/[^aeiou]y$/.test(w)) return w.slice(0, -1) + 'ies'; return w + 's'; }
const THIRD = new Map(); for (const v of VERBS) THIRD.set(thirdWord(v), v);
export function unThird(w) { return THIRD.get(String(w).toLowerCase()) || ''; }
const ADV = /^(?:quickly|easily|always|never|just|also|really|safely|finally|not|actually|slowly|better|simply|properly|confidently)$/i;
const firstVerb = t => { const ws = t.split(' '); let i = 0; while (i < ws.length - 1 && ADV.test(ws[i])) i++; return i; };
// 'do' (bake bread), 'doing' (baking bread), 'third' (keeps you warm) or 'thing' (sourdough bread)
// verbs that are the first half of a common noun
const NOUN_PAIR = /^(?:back (?:pain|ache|injur|support|brace|yard)|face (?:serum|cream|mask|wash|oil|moist|paint|cleanser|roller|towel)|book (?:club|cover|shop|store|review|shel|bag|light|stand|nook)|dress (?:shoe|shirt|code|sock|pants)|rest day|fall (?:risk|decor|wedding|color|fashion|outfit|recipe)|store (?:hours|front|manager|credit|layout)|plant (?:pest|pot|stand|food|care|based)|cover letter|charge card|paint chip|open (?:tabs|houses|source|mic)|clean (?:eating|energy)|score card|answer key|return polic|exchange rate|search engine|design system|build quality|support ticket|order form|sales? page|call cent|check ?list|travel (?:insurance|mug|bag|tip|size)|walk score|sleep (?:apnea|train|mask|schedule|routine))/i;
export function kind(phrase) {
  const t = clean(phrase).replace(/^(?:how )?to\s+/i, ''), ws = t.split(' '), w = (ws[firstVerb(t)] || '').toLowerCase().replace(/[^a-z-]/g, '');
  if (!w) return ''; if (/^(?:how )?to\s/i.test(clean(phrase))) return 'do';
  if (GER.has(w) && ws.length > 1) return isGerundPhrase(ws) ? 'doing' : 'thing'; if (GER.has(w)) return 'doing';
  if (NOUN_PAIR.test(t)) return 'thing';
  if (VERBS.has(w)) { if (/^(?:plan|paint)$/.test(w) && ws.length === 2 && /s$/.test(ws[1]) && !/^(?:colors|brushes|rollers|samples|swatches|templates)$/i.test(ws[1])) return 'do'; if (ws.length === 1) return NOUNISH.has(w) ? 'thing' : 'do'; const n = ws[1].toLowerCase(); if (/^(?:a|an|the|your|my|our|their|his|her|its|this|that|these|those|you|me|it|them|us|more|less|better|faster|longer|well|up|out|down|off|on|in|into|from|for|with|without|to|through|at|like|and|all|every|any|some|one|two|three|\d+|warm|cool|dry|clean|fresh|organized|less|fewer|new|money|time)$/.test(n)) return 'do'; if (NOUNISH.has(w) || /^(?:running|walking|hiking|shower|kitchen|sleeping|cutting|cooking|baking)$/.test(w)) return 'thing'; if (/^(?:clean|warm|cool|open|dry|smooth|light|last|level|slow|empty|fit|calm|play|work|shop|book|record|record|storage|press|drill|print|cover|drink|test|sound|stage|label|link|file|display|place|water|grill|charge|display|guide|gift|train|brush|filter|park|map|stand|stack|tile|wire|stain|dress|season|host|coach|judge|program|document|trade|support|access|control|exchange|import|export|purchase|release|return|repair|rent|ship|sign|stream|study|style|switch|track|transfer|update|upgrade|view|visit|voice|walk|wash|watch|wrap)$/.test(w) && !/s$/.test(n) && ws.length <= 3) return 'thing'; return 'do'; }
  if (THIRD.has(w) && ws.length > 1 && /^(?:you|your|the|a|an|up|out|in|on|to|well|all|without|with|it|them|over|under|flat|dry|warm|cool|clean|for|soft|shape|heat|cold|water|moisture|sweat|drinks|food|warmth|quietly|quickly|easily|securely|snugly|every|any|most|both|\d+)$/i.test(ws[1] || '')) return 'third';
  return 'thing';
}
const isGerundPhrase = ws => /^(?:a|an|the|your|my|our|their|it|them|up|out|down|off|on|in|with|without|from|for|to|at|more|less|better|and|about|\d+)$/i.test(ws[1]) || !/^(?:running|walking|hiking|sleeping|cutting|cooking|baking|swimming|cycling|sewing|knitting|gardening|fishing|camping|marketing|wedding|dining|sleeping|climbing|training|drawing|writing|reading|chopping|serving|mixing|measuring|carrying|storage|packing|shipping|lighting|landing|wrapping|drinking|folding|floating|hanging|rolling|standing)$/i.test(ws[0]);
export const toDo = p => { const t = clean(p).replace(/^(?:how )?to\s+/i, ''); const ws = t.split(' '), i = firstVerb(t), g = unGerund(ws[i]); if (g) ws[i] = g; else if (kind(t) === 'third') ws[i] = unThird(ws[i]); else if (VERBS.has(ws[i].toLowerCase())) ws[i] = ws[i].toLowerCase(); return ws.join(' '); };
// every verb that is joined with "and" / "or" / "," changes too: "mix, shape and bake a loaf" -> "mixing, shaping and baking a loaf"
export const toDoing = p => { const t = toDo(p), ws = t.split(' '), i = firstVerb(t); let more = true; return ws.map((w, k) => { const m = w.match(/^([a-z]+)(,?)$/i); if (k === i && m) return gerundWord(m[1]) + m[2]; const pv = (ws[k - 1] || ''); if (more && k > i && m && VERBS.has(m[1].toLowerCase()) && (/,$/.test(pv) || /^(?:and|or)$/i.test(pv)) && !(NOUNISH.has(m[1].toLowerCase()) && !ws[k + 1]) && (k - i <= 3 || /^(?:a|an|the|your|it|them|my)$/i.test(ws[k + 1] || ''))) return gerundWord(m[1]) + m[2]; return w; }).join(' '); };

// "your back hurts less", "I can't sleep": a whole statement where a short phrase was asked for
export function isClause(p) { const ws = clean(p).toLowerCase().split(' '); if (ws.length < 2) return false; const pro = /^(?:i|we|it|they|you|he|she|there|i'm|it's|they're|we're|you're)$/.test(ws[0]), pos = /^(?:my|your|our|their|his|her|its|the|a|an|this|these)$/.test(ws[0]); if (!pro && !pos) return false; return ws.slice(pro ? 1 : 2).some((w, i, a) => /^(?:is|are|was|were|has|have|had|can|can't|cannot|will|won't|do|does|don't|doesn't|isn't|aren't|gets?|never|always|keeps?)$/.test(w) || (THIRD.has(w) && (pro || i < 2) && (a.length > i + 1 || i > 0 || /^(?:hurts|aches|leaks|breaks|slips|fails|fades|smells)$/.test(w)))) || (pro && ws.length > 1); }

// ---- letter case ----
const SMALL = set('a an the and but or nor for so yet as at by in of off on per to via vs with from into than');
const KEEP = w => /[A-Z].*[A-Z]|[a-z][A-Z]|\d/.test(w);
const UNIT = set('x in ft yd cm mm m km oz lb lbs g kg mg ml l qt gal w v a mah hz');
export function titleCase(s) {
  if (/\uE000/.test(s)) return String(s).split(/(\uE000[^\uE002]*\uE002)/).map(x => (x[0] === '\uE000' ? x : titleCase(x))).join('');
  const ws = String(s).split(' '); let start = true;
  return ws.map((w, i) => { const core = w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, ''), last = i === ws.length - 1, was = start; start = /[:?!.]$/.test(w) || /^[|\u2013]$/.test(w); if (!core || KEEP(core)) return w; if (UNIT.has(core) && /^[\d./x-]+$/.test(ws[i - 1] || '')) return w; if (!was && !last && SMALL.has(core.toLowerCase()) && core === core.toLowerCase()) return w; return w.replace(/(^|[-/])(["'(\u201C\u2018]*)(\p{Ll})([\p{L}\p{N}'\u2019]*)/gu, (m, a, q, c, r, idx) => (a === '-' && SMALL.has(c + r) ? m : a + q + c.toUpperCase() + r)); }).join(' ');
}
export const sentCase = s => cap(String(s)).replace(/([:?!]\s+)(\p{Ll})/gu, (m, a, b) => (a[0] === ':' ? m : a + b.toUpperCase()));

// ---- joining ----
export const list = (a, w = 'and') => { const x = a.filter(Boolean); return x.length < 2 ? x[0] || '' : x.length === 2 ? `${x[0]} ${w} ${x[1]}` : `${x.slice(0, -1).join(', ')}, ${w} ${x[x.length - 1]}`; };
export const items = s => { const t = unGap(s); return (/\n/.test(t.trim()) ? lines(t) : t.split(/\s*[,;]\s*(?!\d{3}\b)/).map(clean).flatMap(x => { const y = x.replace(/^(?:and|or)\s+/i, ''), m = y.match(/^(\S+(?: \S+)?) (?:and|or) (\S+(?: \S+)?)$/i); return m && !/^(?:salt|black|rock|his|mac)$/i.test(m[1]) ? [m[1], m[2]] : [y]; })).filter(Boolean); };
export const uniq = a => { const s = new Set(); return a.filter(x => { const k = String(x).toLowerCase(); if (s.has(k)) return false; s.add(k); return true; }); };
// Joins parts with a separator and stops before the limit. Never cuts a word.
export function fitParts(parts, max, sep = ', ') { let out = ''; for (const p of parts.filter(Boolean)) { const t = out ? out + sep + p : p; if ([...t].length <= max) out = t; } return out; }
// drops whole words from the end until the text fits
export function shorten(s, max) { let t = String(s); while (len(t) > max && t.includes(' ')) t = t.slice(0, t.lastIndexOf(' ')).replace(/[\s,;:|-]+$/, ''); while (/\s(?:and|or|the|a|an|of|for|with|to|in|on|by|from)$/i.test(t)) t = t.slice(0, t.lastIndexOf(' ')); return t; }
export function fitText(s, max) { const t = clean(s); if ([...t].length <= max) return t; const ss = sentences(t); let o = ''; for (const x of ss) { const n = o ? o + ' ' + x : x; if ([...n].length > max) break; o = n; } if (o.length >= max * 0.45) return o; let c = [...t].slice(0, max - 3).join(''); c = c.slice(0, Math.max(c.lastIndexOf(' '), 1)); return c.replace(/[\s,;:]+$|\s+(?:and|or|the|a|an|of|for|with|to|in|so|that|you|can)$/gi, '').replace(/[\s,;:]+$|\s+(?:and|or|the|a|an|of|for|with|to|in|so|that|you|can)$/gi, '') + '...'; }
export const len = s => [...plainGaps(s)].length;
export const hash = s => { let x = 2166136261; for (const c of String(s)) { x ^= c.codePointAt(0); x = Math.imul(x, 16777619); } return x >>> 0; };
export const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const noDash = s => String(s).replace(/\s*\u2014\s*/g, ', ');
