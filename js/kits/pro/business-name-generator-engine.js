// Business name generator: the engine. Pure functions, no DOM. Every name records its method, its parts and why it works.
import { LEX, TAILS, ROOTS, STEMS, ADJ, GROUP_ADJ, SURNAMES, STREETS, CONCEPTS, THEME_TAGS, BRANDS, RUDE, RUDE_COINED, MOOD_CODE } from './business-name-generator-words.js';
import { INDUSTRIES, EXTRA_HEADS, EXTRA_TAILS } from './business-name-generator-industries.js';
export { INDUSTRIES };
export const METHODS = {
  compound: 'Joined words', blend: 'Blend', affix: 'Prefix or suffix', metaphor: 'Metaphor', roots: 'Foreign or Latin word', phrase: 'Evocative phrase',
  alliteration: 'Alliteration', pair: 'Pairing', coined: 'Invented word', heritage: 'Founder or place', descriptive: 'Descriptive',
};
const lexOf = w => LEX[w] || EXTRA_HEADS[w], tailOf = w => TAILS[w] || EXTRA_TAILS[w];
const cap = s => s.replace(/(^|[\s-])(\p{L})/gu, (m, a, b) => a + b.toUpperCase());
export const letters = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
const uniq = a => [...new Set(a)];

// ---- small seeded random, so the same brief gives the same names until the visitor asks for new ones ----
export function hash(s) { let x = 2166136261; for (let i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 16777619); } x ^= x >>> 15; x = Math.imul(x, 2246822507); x ^= x >>> 13; return x >>> 0; }
const noise = (name, seed) => (hash(seed + ':' + name) % 10000) / 10000;

// ---- sound ----
export function syllables(word) {
  let w = letters(word); if (!w) return 0;
  if (w.length <= 3) return 1;
  const le = /[^aeiouy]le$/.test(w);
  if (!le) w = w.replace(/([^aeiou])e$/, '$1').replace(/([aeiou][^aeiou]+)es$/, '$1s');
  const g = w.match(/[aeiouy]+/g) || []; let n = g.length;
  for (const v of g) if (/^(ia|io|eo|ea$|ua|iu)/.test(v) && !/^ea/.test(v)) n++;
  return Math.max(1, n);
}
const sylOf = s => s.split(/[\s&-]+/).filter(Boolean).reduce((a, w) => a + syllables(w), 0);
const firstSound = w => { w = letters(w); if (/^kn|^gn/.test(w)) return 'n'; if (/^wr/.test(w)) return 'r'; if (/^ph/.test(w)) return 'f'; if (/^ch|^sh|^th/.test(w)) return w.slice(0, 2); if (/^c[eiy]/.test(w)) return 's'; if (/^[ckq]/.test(w)) return 'k'; if (/^g[ei]/.test(w)) return /^gi(l|f|v)|^ge(a|t)/.test(w) ? 'g' : 'j'; return w[0]; };
const units = c => c.replace(/ch|sh|th|ck|ng|ph/g, '1').replace(/(.)\1/g, '$1').length;

// Is "head + tail" easy to read and say as one word?
export function joins(a, b, max = 12) {
  a = letters(a); b = letters(b); const w = a + b;
  if (w.length > max || a === b || a.endsWith(b) || b.startsWith(a)) return false;
  if (a.at(-1) === b[0]) return false;                                            // Fernnest
  if (/[stcpgw]$/.test(a) && b[0] === 'h') return false;                         // a false "sh" or "th"
  if (/[aiouy]$/.test(a) && /^[aeiou]/.test(b)) return false;
  if (/e$/.test(a) && /^[aeiou]/.test(b)) return false;
  const c1 = (a.match(/[^aeiouy]+$/) || [''])[0], c2 = (b.match(/^[^aeiouy]+/) || [''])[0];
  if (units(c1) + units(c2) > 3) return false;
  if (/[aeiou](le)$/.test(a) && c2.length > 1) return false;
  if (syllables(a) + syllables(b) > 3) return false;
  if (a.slice(-3) === b.slice(-3)) return false;                                 // rhymes with itself
  if (a.length > 3 && b.length > 3 && a.slice(0, 2) === b.slice(0, 2) && a[2] === b[2]) return false;
  return !crossesRude(a, b);
}
function crossesRude(a, b) {
  const w = a + b, k = a.length;
  return RUDE.some(r => { let i = w.indexOf(r); while (i >= 0) { if (i < k && i + r.length > k) return true; i = w.indexOf(r, i + 1); } return false; });
}
export const isRude = s => { const parts = s.toLowerCase().split(/[^a-z]+/).filter(Boolean); return parts.some(p => RUDE.includes(p) || RUDE.includes(p.replace(/s$/, ''))); };
const near1 = (a, b) => {                                                         // at most one letter apart
  if (Math.abs(a.length - b.length) > 1) return false; let i = 0, j = 0, d = 0;
  while (i < a.length && j < b.length) { if (a[i] === b[j]) { i++; j++; continue; } if (++d > 1) return false; if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; } }
  return d + (a.length - i) + (b.length - j) <= 1;
};
const BRAND_LIST = [...BRANDS].filter(b => b.length >= 5);
export const isBrand = core => BRANDS.has(letters(core)) || BRANDS.has(letters(core.replace(/^the /i, '')));
const nearBrand = core => { const w = letters(core); return BRANDS.has(w) || (w.length >= 5 && BRAND_LIST.some(b => near1(w, b))); };

// ---- scores, 0 to 100, shown to the visitor as words ----
export function rate(it) {
  const core = it.core, w = letters(core), syl = sylOf(core), words = core.split(/[\s]+/).filter(x => x !== '&').length;
  const clusters = (w.match(/[^aeiouy]{4,}/g) || []).length;
  let say = 100 - Math.max(0, syl - 2) * 7 - clusters * 14 - (/[^aeiouy]{3}$/.test(w) ? 6 : 0);
  let spell = 100 - (w.match(/ph|gh|kn|wr|ae|eau|ieu|yr|yn|rh|ps|que/g) || []).length * 10 - (w.match(/([a-z])\1/g) || []).length * 4 - Math.max(0, w.length - 9) * 3;
  if (it.method === 'coined') spell -= 8 + (w.match(/z|y|x/g) || []).length * 6;
  if (it.method === 'roots') { spell -= 12; say -= 6; }
  if (it.method === 'blend') { spell -= 6; }
  let memory = 72 - Math.max(0, w.length - 8) * 2 + (words === 2 ? 4 : 0);
  if (['metaphor', 'phrase', 'pair', 'compound'].includes(it.method)) memory += 10;
  if (it.allit) memory += 12; if (it.method === 'blend') memory += 12; if (w.length <= 6) memory += 8; if (it.method === 'descriptive') memory -= 10;
  const cl = v => Math.max(20, Math.min(100, Math.round(v)));
  return { say: cl(say), spell: cl(spell), memory: cl(memory), letters: w.length, syllables: syl };
}
export const word5 = (k, v) => ({ say: ['Takes practice', 'Fine to say', 'Easy to say'], spell: ['May need spelling out', 'Fairly easy to spell', 'Easy to spell'], memory: ['Plain, but clear', 'Memorable', 'Very memorable'] })[k][v >= 85 ? 2 : v >= 68 ? 1 : 0];

// ---- reading the brief ----
const STOP = new Set('a an and are as at be best business by company for from get have i in is it its like local make makes making my new of on online or our premium quality sell selling sells service services shop small store that the their them they this to very want we who with you your high end all kind kinds based own some people customers more other also can do help helps'.split(' '));
const single = w => w.length > 4 && /ies$/.test(w) ? w.slice(0, -3) + 'y' : /(ss|us|is)$/.test(w) ? w : /(ch|sh|x|ss)es$/.test(w) ? w.slice(0, -2) : w.length > 3 && /s$/.test(w) ? w.slice(0, -1) : w;
export function readBrief(text) {
  const raw = String(text || '').toLowerCase().replace(/[^\p{L}\s'-]/gu, ' ').replace(/high[- ]end/g, 'highend').split(/[\s-]+/).filter(Boolean);
  const tokens = uniq(raw.filter(w => !STOP.has(w) && w.length > 1));
  const scores = INDUSTRIES.map(ind => [ind.id, raw.reduce((n, w, i) => n + (ind.detect.includes(w) || ind.detect.includes(single(w)) ? (ind.id === 'ecommerce' ? 0.4 : 1) + Math.max(0, 0.3 - i * 0.02) + (w === ind.detect[0] ? 0.4 : 0) : 0), 0)]).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]);
  const images = uniq(CONCEPTS.filter(c => tokens.some(t => c.keys.has(t) || c.keys.has(single(t)))).flatMap(c => c.words).concat(tokens.map(single).filter(t => LEX[t])));
  return { tokens, industry: scores[0]?.[0] || '', images };
}
// More exact words after the name when the visitor names the product
const SPECIFIC = {
  pottery: 'Pottery|Ceramics', ceramics: 'Ceramics|Pottery', sourdough: 'Sourdough|Bread Co.', bread: 'Bread Co.|Breads', cakes: 'Cakes|Cake Studio', cake: 'Cakes|Cake Studio', cookies: 'Cookies|Cookie Co.', cupcakes: 'Cupcakes|Cakes', donuts: 'Donuts|Donut Co.', chocolate: 'Chocolate|Chocolates',
  tea: 'Tea|Tea Co.|Tea House', honey: 'Honey|Honey Co.', soap: 'Soap Co.|Soap', soaps: 'Soap Co.|Soap', perfume: 'Perfume|Parfums', nails: 'Nails|Nail Studio', nail: 'Nails|Nail Studio', lashes: 'Lashes|Lash Studio', makeup: 'Makeup|Cosmetics', barber: 'Barbers|Barbershop', barbershop: 'Barbers|Barbershop', salon: 'Salon|Hair',
  yoga: 'Yoga|Yoga Studio', pilates: 'Pilates|Pilates Studio', massage: 'Massage|Bodywork', boxing: 'Boxing|Boxing Club', wine: 'Wines|Wine Co.', beer: 'Brewing|Brewing Co.', brewery: 'Brewing|Brewing Co.', cocktail: 'Bar|Cocktails', cocktails: 'Bar|Cocktails', gin: 'Distillers|Gin', juice: 'Juice|Juice Co.', kombucha: 'Kombucha|Brews',
  pizza: 'Pizza|Pizzeria', pizzeria: 'Pizzeria|Pizza', burger: 'Burgers|Burger Bar', burgers: 'Burgers|Burger Bar', tacos: 'Tacos|Taqueria', bbq: 'Barbecue|Smokehouse', sushi: 'Sushi|Sushi Bar', catering: 'Catering|Kitchen',
  shoes: 'Footwear|Shoes', sneakers: 'Footwear|Sneakers', bags: 'Bags|Leather Goods', handbags: 'Bags|Handbags', leather: 'Leather|Leather Goods', denim: 'Denim|Denim Co.', knitwear: 'Knitwear|Knits', knitting: 'Knits|Yarn Co.', yarn: 'Yarns|Yarn Co.', childrenswear: 'Kids|Childrenswear', toys: 'Toys|Toy Co.', toy: 'Toys|Toy Co.',
  rugs: 'Rugs|Rug Co.', bedding: 'Bedding|Linens', lighting: 'Lighting|Lamps', cabinets: 'Cabinetry|Cabinet Makers', carpentry: 'Carpentry|Joinery', plants: 'Plants|Plant Co.', plant: 'Plants|Plant Co.', landscaping: 'Landscaping|Landscapes', lawn: 'Lawn Care|Grounds',
  dog: 'Dog Co.|Pet Care', dogs: 'Dog Co.|Pet Care', cat: 'Cat Co.|Pet Care', cats: 'Cat Co.|Pet Care', grooming: 'Grooming', vet: 'Vets|Animal Care', veterinary: 'Vets|Animal Care', walking: 'Dog Walking', plumbing: 'Plumbing|Plumbing & Heating', plumber: 'Plumbing|Plumbing & Heating', roofing: 'Roofing|Roofing Co.', electrician: 'Electric|Electrical', electrical: 'Electric|Electrical', painting: 'Painting|Painters', hvac: 'Heating & Air', renovation: 'Renovations|Builders', handyman: 'Home Repair|Handyman Co.', laundry: 'Laundry|Laundry Co.',
  detailing: 'Detailing|Auto Detailing', tires: 'Tires', wedding: 'Weddings|Events', weddings: 'Weddings|Events', drone: 'Aerial|Films', video: 'Films|Pictures', videography: 'Films|Pictures', dental: 'Dental|Dentistry', dentist: 'Dental|Dentistry', dentistry: 'Dental|Dentistry', physiotherapy: 'Physio|Physiotherapy', chiropractic: 'Chiropractic', pharmacy: 'Pharmacy', nutrition: 'Nutrition',
  accounting: 'Accounting|Accountants', accountant: 'Accounting|Accountants', bookkeeping: 'Bookkeeping|Books', tax: 'Tax|Tax & Accounting', insurance: 'Insurance|Insurance Group', mortgage: 'Mortgage|Home Loans', courier: 'Couriers|Delivery', freight: 'Freight|Freight Co.', moving: 'Movers|Moving Co.', movers: 'Movers|Moving Co.', trucking: 'Trucking|Freight', tutoring: 'Tutoring|Tutors', daycare: 'Childcare|Daycare', childcare: 'Childcare', language: 'Languages', bookshop: 'Books|Bookshop', bookstore: 'Books|Booksellers', podcast: 'Podcast|Audio', bikes: 'Cycles|Bicycle Co.', bike: 'Cycles|Bicycle Co.', bicycle: 'Cycles|Bicycle Co.', cycling: 'Cycles|Cycling', surf: 'Surf|Surf Co.', camping: 'Camping|Outdoor', fishing: 'Fishing Co.|Tackle', recruiting: 'Talent|Recruiting', recruitment: 'Talent|Recruiting', seo: 'Search|Digital', architect: 'Architects|Architecture', architecture: 'Architects|Architecture', web: 'Web Studio|Digital', jewelry: 'Jewelry|Fine Jewelry', candles: 'Candles|Candle Co.', candle: 'Candles|Candle Co.', skincare: 'Skincare|Skin',
};

const SUFFIX = { folk: 'a suffix that makes it sound like a group of people', ery: 'the ending English uses for a place of work, as in bakery', wise: 'a suffix meaning skilled in' };
const PREFIX = { ever: 'always', true: 'honest and exact', good: 'exactly what it says', bright: 'full of light', far: 'reaching a long way', kind: 'gentle and considerate', wild: 'natural and free', fair: 'just, and also beautiful' };
const PREFIX_MOODS = { ever: 'cnlq', true: 'cmwt', good: 'wpm', bright: 'mpt', far: 'bnt', kind: 'qw', wild: 'nb', fair: 'cqv' };

const thingWord = t => letters(t.split(' ').at(-1));
const PLAIN_DESC = 'Co.|Studio|House|Works|& Co.'.split('|');

// Build the whole pool for a brief. opts: { industry, text, mood, length, must, letter, founder, place, method }
export function pool(opts) {
  const brief = readBrief(opts.text), id = opts.industry || brief.industry, ind = INDUSTRIES.find(x => x.id === id);
  const I0 = ind || { ...INDUSTRIES[0], desc: PLAIN_DESC, group: '*', id: '', what: 'work', tags: ['Good things, well made.', 'Simple. Useful. Yours.', 'Start as you mean to go on.', 'Made for the way you live.', 'Small details, big difference.'], things: 'Lantern Compass Button Harbor Kettle Anchor Parcel'.split(' '), blends: [] };
  const mood = MOOD_CODE[opts.mood] || '', serious = I0.serious && mood !== 'p';
  const L = (opts.letter || '').toLowerCase(), must = String(opts.must || '').trim().replace(/\s+/g, ' ').slice(0, 24);
  const okHead = w => { const d = lexOf(w); return d && !(serious && /^p/.test(d.moods) && !I0.heads.includes(w)); };
  const spec = uniq(brief.tokens.flatMap(t => (SPECIFIC[t] || '').split('|')).filter(Boolean));
  if (!ind && !spec.length && brief.tokens.length && brief.tokens.length <= 3 && !isRude(brief.tokens.at(-1))) spec.push(cap(brief.tokens.at(-1)), cap(brief.tokens.at(-1)) + ' Co.');
  const desc = spec.length ? spec : I0.desc;
  // images: the industry list first, then what the visitor's own words suggest, then the feeling
  let heads = uniq([...I0.heads.map(w => w), ...brief.images]).filter(okHead);
  const fits = w => !mood || lexOf(w).moods.includes(mood);
  if (mood && heads.filter(fits).length < 14) heads = heads.concat(Object.keys(LEX).filter(w => LEX[w].moods.slice(0, 2).includes(mood) && okHead(w) && !heads.includes(w) && letters(w).length <= 8).sort((a, b) => hash(id + a) - hash(id + b)).slice(0, 16));
  if (L) { const same = heads.filter(w => w[0] === L); if (same.length < 8) heads = heads.concat(Object.keys(LEX).filter(w => w[0] === L && !heads.includes(w) && okHead(w))); }
  const out = new Map();
  const add = it => {
    it.core = it.core.trim(); it.desc = it.desc || ''; it.full = it.desc ? it.core + ' ' + it.desc : it.core;
    const key = letters(it.full); if (!key || out.has(key)) return;
    if (it.desc && letters(it.core).includes(letters(it.desc).slice(0, 5)) && letters(it.desc).length > 3) return; // "Coffee House Coffee"
    if (/^& /.test(it.desc) && / & /.test(it.core)) return;
    if (!it.own && (isBrand(it.core) || isBrand(it.full))) return;
    if (it.method === 'coined' && !it.own && (nearBrand(it.core) || RUDE.concat(RUDE_COINED).some(r => letters(it.core).includes(r)))) return;
    const toks = it.core.split(/\s+/).filter(t => t !== '&' && t !== 'The').map(letters);
    for (let i = 1; i < toks.length; i++) if (crossesRude(toks[i - 1], toks[i])) return;
    it.letter = letters(it.core.replace(/^The /, ''))[0];
    Object.assign(it, rate(it)); out.set(key, it);
  };
  const g = w => lexOf(w)?.gloss, q = w => `“${cap(w)}”`;
  const moodHit = m => (mood && m.includes(mood) ? 16 : mood ? -16 : 0);
  const inInd = w => (I0.heads.includes(w) ? 12 : 0) + (brief.images.includes(w) ? 18 : 0);
  const descFor = (core, k = 0, sur = false) => { // a descriptor that does not repeat the name and does not clash in sound
    const list = desc.filter(d => (!/^& (Sons|Partners)/.test(d) || sur) && !letters(core).includes(letters(d).slice(0, 4)) && !(/^&/.test(d) && core.includes('&')));
    return list.length ? list[(hash(core) + k) % list.length] : ''; };
  const T = I0.group;

  // the visitor's own word leads everything when one is required
  if (must) mustPool();
  else {
    const tails = I0.tails.filter(tailOf);
    for (const a of heads) {
      const d = lexOf(a);
      // compound
      if (!NO_COMPOUND.has(a)) for (const b of tails) if (joins(a, b) && !BAD_JOIN.has(a + b)) add({ method: 'compound', core: cap(a + b), parts: [a, b], th: d.th, b: 48 + (syllables(a) + syllables(b) === 2 ? 7 : 0) + inInd(a) + moodHit(d.moods) + (tailOf(b).moods.includes(mood) && mood ? 4 : 0), why: `Joins “${a}” (${d.gloss}) with “${b}” (${tailOf(b).gloss}) into one easy word.` });
      // metaphor
      const dd = descFor(cap(a));
      if (dd) add({ method: 'metaphor', core: cap(a), desc: dd, parts: [a], th: d.th, b: 52 + inInd(a) + moodHit(d.moods), why: `One strong image: ${a}, ${d.gloss}. The second part says what you do.` });
      if (letters(a).length >= 5) add({ method: 'metaphor', core: cap(a), parts: [a], th: d.th, b: 42 + inInd(a) + moodHit(d.moods), why: `One real word with a clear picture: ${a}, ${d.gloss}.` });
    }
    // pairings
    if (I0.pair || mood === 'v' || mood === 'l') for (let i = 0; i < heads.length; i++) for (let j = 0; j < heads.length; j++) {
      const a = heads[i], b = heads[j]; if (i === j || syllables(a) > syllables(b) || syllables(b) > 2 || letters(a).length + letters(b).length > 12 || lexOf(a).th === 'J' && lexOf(b).th === 'T') continue;
      const al = firstSound(a) === firstSound(b); if (!al && syllables(a) !== 1) continue; if (a.slice(0, 3) === b.slice(0, 3)) continue;
      if (NO_PAIR.has(a) || NO_PAIR.has(b)) continue; const kin = lexOf(a).moods.split('').filter(x => lexOf(b).moods.includes(x)).length; if (kin < 2) continue;
      const base = { method: 'pair', core: `${cap(a)} & ${cap(b)}`, parts: [a, b], allit: al, th: lexOf(b).th, b: 44 + inInd(a) / 2 + inInd(b) / 2 + (al ? 12 : 0) + kin * 2 + moodHit(lexOf(a).moods + lexOf(b).moods), why: `Two images that belong together: ${a}, ${g(a)}, and ${b}, ${g(b)}.` + (al ? ' The shared first sound makes it stick.' : '') };
      add(base);
    }
    // adjective + thing
    const own = GROUP_ADJ[T] || GROUP_ADJ['*']; let adjs = ADJ.filter(x => own.includes(x.w) && (!mood || x.moods.includes(mood)));
    if (mood && adjs.length < 4) adjs = adjs.concat(ADJ.filter(x => x.moods[0] === mood && !adjs.includes(x) && !/^(Bouncy|Barefoot|Mossy|Peppy|Rooted)$/.test(x.w)));
    if (L) adjs = adjs.concat(ADJ.filter(x => x.w[0].toLowerCase() === L && !adjs.includes(x)));
    for (const x of adjs) for (const t of I0.things) {
      const al = firstSound(x.w) === firstSound(t); 
      if (letters(x.w) === letters(t) || syllables(x.w) + sylOf(t) > 5) continue;
      const the = !al && hash(t + x.w) % 5 > 1, th = al ? 'J' : 'S';
      add({ method: al ? 'alliteration' : 'phrase', core: `${the ? 'The ' : ''}${x.w} ${t}`, parts: [x.w.toLowerCase(), ...t.toLowerCase().split(' ')], allit: al, th, b: (al ? 60 : 40) + moodHit(x.moods), why: al ? `Both words open with the same sound, which makes the name easy to remember, and “${t.toLowerCase()}” places it in your trade.` : `A small scene in two words. “${x.w}” sets the feeling, “${t.toLowerCase()}” places it in your trade.` });
    }
    for (const a of heads) for (const t of I0.things) if (firstSound(a) === firstSound(t) && a !== letters(t) && !/\s/.test(t) && a.slice(0, 4) !== letters(t).slice(0, 4)) {
      add({ method: 'alliteration', core: `${cap(a)} & ${t}`, parts: [a, t.toLowerCase()], allit: true, th: lexOf(a).th, b: 54 + inInd(a) + moodHit(lexOf(a).moods), why: `Two words with the same first sound: ${a}, ${g(a)}, next to a word from your trade.` });
    }
    // foreign and Latin words
    for (const r of ROOTS) {
      const hit = r.groups.includes(T); if (!hit && !(L && letters(r.w)[0] === L)) continue;
      const base = { method: 'roots', core: r.w, parts: [letters(r.w)], th: r.th, b: 50 + (hit ? 10 : -20) + moodHit(r.moods), why: `${r.lang} for “${r.gloss}”. A real word with a story to tell.` };
      if (r.lang.length > 9 || r.gloss.length > 22) base.why = `${r.lang}: ${r.gloss}. A real word with a story to tell.`;
      const dd = descFor(r.w); if (dd) add({ ...base, desc: dd }); add({ ...base, b: base.b - 8 });
    }
    // invented
    for (const s of STEMS) { if (!s.groups.includes(T) && T !== '*' && !(L && s.s[0] === L)) continue;
      for (const c of s.names) add({ method: 'coined', core: c, parts: [s.s], th: s.th, b: 46 + moodHit(s.moods), why: `An invented word built on “${s.s}-” (${s.src}), with an ending that makes it read like a name.` }); }
    if (opts.length === 'short' || T === 'tech' || L) for (const c of openSyllables(L, mood)) { const o = { method: 'coined', core: cap(c), parts: [c.slice(0, 2)], th: 'S', b: 28, why: 'A short invented word made of open syllables, so it is easy to say and free to take on your meaning.' }; add(o); if (L && opts.length !== 'short') add({ ...o, desc: descFor(cap(c)), b: 24 }); }
    // blends (hand-checked)
    for (const b of I0.blends) if (b.r) add({ method: 'blend', core: b.r, parts: [b.x], th: 'J', b: 56 + (mood === 'p' ? 14 : mood && !'mtw'.includes(mood) ? -14 : 0), why: `Blends “${b.x}” and “${b.y}” where their sounds overlap, so both ideas fit in one word.` });
    // prefix and suffix
    const stems = uniq([...I0.tails, ...I0.things.filter(t => !/\s/.test(t)).map(t => t.toLowerCase())]);
    for (const p in PREFIX) for (const s of stems) if (s.length <= 6 && syllables(s) === 1 && tailOf(s) && joins(p, s, 10) && !BAD_JOIN.has(p + s) && (!/^(far|fair)$/.test(p) || PLACE_TAILS.has(s)) && (p !== 'good' || !PLACE_TAILS.has(s)) && !(serious && p === 'wild')) add({ method: 'affix', core: cap(p + s), parts: [p, s], th: 'T', b: 44 + moodHit(PREFIX_MOODS[p]), why: `“${cap(p)}” (${PREFIX[p]}) in front of “${s}” (${tailOf(s).gloss}). It sounds established from day one.` });
    for (const t of I0.things) { const s = t.toLowerCase(); if (/\s|-/.test(s) || syllables(s) > 2) continue;
      if (!serious && FOR_FOLK.has(s) && joins(s, 'folk', 12)) add({ method: 'affix', core: cap(s + 'folk'), parts: [s], th: 'J', b: 40 + moodHit('wpv'), why: `“${cap(s)}” with “-folk”, ${SUFFIX.folk}. Friendly and easy to picture.` });
      if (serious && FOR_WISE.has(s)) add({ method: 'affix', core: cap(s + 'wise'), parts: [s], th: 'T', b: 52 + moodHit('cmt'), why: `“${cap(s)}” with “-wise”, ${SUFFIX.wise}.` });
      if (FOR_ERY.has(s)) add({ method: 'affix', core: cap(s.replace(/e$/, '') + (/le$/.test(s) ? 'ery' : 'ery')), parts: [s], th: 'C', b: 50 + moodHit('vwc'), why: `“${cap(s)}” with “-ery”, ${SUFFIX.ery}.` }); }
    // descriptive
    for (const x of adjs) for (const d of desc) if (!/^&/.test(d) && (mood || /[wcqm]/.test(x.moods)) && DESC_ADJ.has(x.w) && letters(d).slice(0, 4) !== letters(x.w).slice(0, 4)) add({ method: 'descriptive', core: `${x.w} ${d}`, parts: [x.w.toLowerCase()], th: 'T', allit: firstSound(x.w) === firstSound(d), b: 40 + (spec.length ? 8 : 0) + moodHit(x.moods), why: 'Says what you do in plain words, so nobody has to guess. The first word adds the character.' });
    // heritage: streets and surnames
    for (const s of uniq([...(STREETS[T] || []), ...(STREETS[T] ? [] : STREETS['*']), ...(L ? STREETS['*'].filter(x => x[0].toLowerCase() === L) : [])])) { const d = descFor(s); if (d && !/^&/.test(d)) add({ method: 'heritage', core: s, desc: d, parts: s.toLowerCase().split(' '), th: 'T', b: 46 + (STREETS[T] ? 6 : 0) + moodHit('cvw'), why: 'Reads like a real address, which makes a new business feel rooted. Swap in a street that matters to you.' }); }
    if (!opts.founder) SURNAMES.forEach((s, i) => { const d = descFor(s, 0, true); const al = firstSound(s) === firstSound(d);
      add({ method: 'heritage', core: s, desc: d, parts: [s.toLowerCase()], th: 'T', allit: al, b: 38 + (al ? 12 : 0) + moodHit('cvl') + (serious ? 8 : 0), why: 'A surname style gives instant heritage. It works best with a family name you have a link to, so treat this one as a pattern.' });
      const t = SURNAMES[(i * 7 + 11) % SURNAMES.length]; if (serious && t !== s) add({ method: 'heritage', core: `${s} & ${t}`, parts: [s.toLowerCase(), t.toLowerCase()], th: 'T', b: 44 + moodHit('cvl'), why: 'Two surnames read like an established partnership. Use names that belong to your team, or treat this one as a pattern.' }); });
  }
  if (!must || true) ownNames();
  function mustPool() {
    const w = must.toLowerCase(), M = cap(must), one = !/[\s&-]/.test(must) && letters(must).length <= 8, gl = lexOf(w)?.gloss || 'your word', own = true, al = x => firstSound(x) === firstSound(w);
    const base = { own, parts: [w] };
    const known = !!lexOf(w) || INDUSTRIES.some(x => x.detect.includes(w) || x.things.some(t => t.toLowerCase() === w)); // a plain noun joins on either side, an unusual word only takes an ending
    const allDesc = uniq([...desc, ...I0.desc]);
    for (const d of allDesc) if (letters(d) !== letters(w)) add({ ...base, method: 'descriptive', core: M, desc: d, th: 'T', b: 56, why: 'Your word up front, followed by what you do. Clear from the first look.' });
    const more = uniq([...heads, ...Object.keys(LEX).filter(x => al(x) && okHead(x) && fits(x)).slice(0, 40)]);
    for (const a of more) { if (a === w) continue; const d = lexOf(a);
      if (one && known && joins(a, w, 12)) add({ ...base, method: 'compound', core: cap(a + letters(w)), parts: [a, w], th: d.th, b: 48 + inInd(a) + moodHit(d.moods), why: `Joins “${a}” (${d.gloss}) with your word “${w}”.` });
      add({ ...base, method: al(a) ? 'alliteration' : 'phrase', core: `${cap(a)} ${M}`, parts: [a, w], allit: al(a), th: d.th, b: 42 + (al(a) ? 16 : 0) + inInd(a) + moodHit(d.moods), why: `Puts a clear image, ${a} (${d.gloss}), in front of your word.` });
      if (syllables(a) <= 2 && !NO_PAIR.has(a)) add({ ...base, method: 'pair', core: sylOf(w) <= syllables(a) ? `${M} & ${cap(a)}` : `${cap(a)} & ${M}`, parts: [a, w], allit: al(a), th: d.th, b: 42 + (al(a) ? 14 : 0) + inInd(a) + moodHit(d.moods), why: `Pairs your word with ${a}, ${d.gloss}.` });
    }
    if (one) for (const b of uniq([...I0.tails, 'well', 'wick', 'stead', 'craft', 'house', 'works', 'field', 'folk'])) if (joins(w, b, 13)) add({ ...base, method: 'compound', core: cap(letters(w) + b), parts: [w, b], th: 'C', b: 54 + moodHit(tailOf(b)?.moods || 'wv'), why: `Your word “${w}” joined to “${b}”${tailOf(b) ? ` (${tailOf(b).gloss})` : ', a friendly word for people'}.` });
    if (one) for (const p in PREFIX) if (joins(p, w, 12)) add({ ...base, method: 'affix', core: cap(p + letters(w)), parts: [p, w], th: 'T', b: 46 + moodHit(PREFIX_MOODS[p]), why: `“${cap(p)}” (${PREFIX[p]}) in front of your word.` });
    for (const x of ADJ) if ((!mood || x.moods.includes(mood)) || al(x.w)) if (letters(x.w) !== letters(w)) add({ ...base, method: al(x.w) ? 'alliteration' : 'phrase', core: `${al(x.w) || hash(x.w + w) % 2 ? '' : 'The '}${x.w} ${M}`, parts: [x.w.toLowerCase(), w], allit: al(x.w), th: 'S', b: 44 + (al(x.w) ? 14 : 0) + moodHit(x.moods), why: al(x.w) ? 'Both words open with the same sound, which makes the name easy to remember.' : `“${x.w}” sets the feeling and your word carries the meaning.` });
    add({ ...base, method: 'heritage', core: 'House of ' + M, th: 'T', b: 50, why: 'A classic pattern that makes one word feel like a brand with a history.' });
  }
  function ownNames() {
    const f = String(opts.founder || '').trim().replace(/\s+/g, ' ').slice(0, 40), p = String(opts.place || '').trim().replace(/\s+/g, ' ').slice(0, 30), own = true;
    if (f) { const parts = f.split(' '), first = parts[0], last = parts.at(-1), two = parts.length > 1, w = 'Uses your own name, so there is a real person behind it. ';
      const m = (core, d, why, b = 78) => add({ method: 'heritage', core, desc: d, own, parts: [letters(core)], th: 'T', b, why: w + why });
      desc.slice(0, 3).forEach((d, i) => m(two && i ? last : f, d, 'The second part says what you do.'));
      m('House of ' + last, '', 'The “House of” pattern gives it a history.'); if (!/^&/.test(desc[0])) m(last, '& Co.', '“& Co.” leaves room for a team.');
      if (two) m(`${first} & ${last}`.replace(/ & /, ' '), '', 'Your full name works when you are the brand.');
      heads.filter(a => firstSound(a) === firstSound(last) || firstSound(a) === firstSound(first)).slice(0, 5).forEach(a => m(`${firstSound(a) === firstSound(last) ? last : first} & ${cap(a)}`, '', `“${cap(a)}” (${g(a)}) shares its first sound.`, 76)); }
    if (p) { const m = (core, d, why, b = 76) => add({ method: 'heritage', core, desc: d, own, parts: [letters(core)], th: 'T', b, why });
      desc.slice(0, 4).forEach(d => m(cap(p), d, 'Your place plus what you do. Useful when customers search nearby.'));
      ['North', 'Old', 'Little'].forEach((x, i) => m(`${x} ${cap(p)}`, desc[i % desc.length].replace(/^& /, ''), 'A local twist on your place name, so it feels like it belongs there.', 70));
      heads.slice(0, 6).forEach(a => m(`${cap(p)} & ${cap(a)}`, '', `Your place next to ${a}, ${g(a)}.`, 68)); }
  }
  let items = [...out.values()];
  if (must) items = items.filter(x => letters(x.full).includes(letters(must)));
  if (L) items = items.filter(x => x.letter === L);
  const words = x => x.full.split(/\s+/).length;
  if (opts.length === 'short') items = items.filter(x => words(x) === 1 && x.letters <= 6);
  if (opts.length === 'one') items = items.filter(x => words(x) === 1 && x.letters > 6);
  if (opts.length === 'two') items = items.filter(x => words(x) > 1);
  if (opts.method) items = items.filter(x => x.method === opts.method);
  for (const x of items) x.score = x.b + (x.say + x.spell + x.memory) / 3 * 0.55 - (words(x) > 3 ? 6 : 0);
  return { items, industry: ind?.id || '', detected: !opts.industry && !!brief.industry, info: I0, brief, mood, must: must.toLowerCase(), named: !!(opts.founder || opts.place) };
}

// Order: strong names first, every method represented, and no word repeated close together.
const PATTERN = ['compound', 'metaphor', 'pair', 'compound', 'roots', 'alliteration', 'affix', 'heritage', 'metaphor', 'coined', 'compound', 'phrase', 'blend', 'roots', 'descriptive', 'alliteration', 'compound', 'heritage'];
export function pick(res, seed = 1, count = 200) {
  const by = {}; for (const x of res.items) (by[x.method] ||= []).push(x);
  for (const m in by) by[m] = by[m].map(x => [x.score + noise(x.full, seed + (res.industry || '') + (res.mood || '')) * 34, x]).sort((a, b) => b[0] - a[0]).map(x => x[1]);
  const pat = res.named ? ['heritage', 'compound', 'heritage', ...PATTERN.slice(1, 7), 'heritage', ...PATTERN.slice(8)] : PATTERN;
  const out = [], recent = [], seen = new Set(); let guard = 0;
  while (out.length < count && guard++ < count * 12) {
    let m = pat[(guard - 1) % pat.length]; if (!by[m]?.length) { if (guard <= pat.length) continue; m = Object.keys(by).filter(k => by[k].length).sort((a, b) => by[b].length - by[a].length)[guard % 3 % Math.max(1, Object.keys(by).filter(k => by[k].length).length)]; if (!m) break; }
    const list = by[m]; let i = list.findIndex(x => !seen.has(letters(x.core)) && !x.parts.some(p => p !== res.must && recent.includes(p)) && !(x.desc && recent.includes('d:' + x.desc)) && !recent.includes('t:' + x.why.slice(0, 24) + x.parts[0]));
    if (i < 0) { if (guard < count * 6) { if (Object.values(by).flat().length > 60) { recent.splice(0, 2); continue; } } i = 0; }
    const x = list.splice(i, 1)[0]; if (seen.has(letters(x.core))) continue; seen.add(letters(x.core)); out.push(x);
    x.parts.forEach(p => recent.push(p)); if (x.desc) recent.push('d:' + x.desc); while (recent.length > 34) recent.shift();
  }
  return out;
}
// Names close to one the visitor likes: same method, a shared word, or the same theme.
export function similar(item, opts, seed = 1, count = 24) {
  const res = pool({ ...opts, method: '' }), me = letters(item.core);
  const scored = res.items.filter(x => letters(x.core) !== me).map(x => { const share = x.parts.some(p => item.parts.includes(p)); return [(x.method === item.method ? 26 : 0) + (share ? 30 : 0) + (x.th === item.th ? 12 : 0) - Math.abs(x.letters - item.letters) * 2 + x.score * 0.4 + noise(x.full, seed) * 14, x]; }).sort((a, b) => b[0] - a[0]);
  const out = [], n = {}, seen = new Set(); for (const [, x] of scored) { const c = letters(x.core); if (seen.has(c) || x.parts.some(k => (n[k] || 0) >= 5)) continue; x.parts.forEach(k => { n[k] = (n[k] || 0) + 1; }); seen.add(c); out.push(x); if (out.length >= count) break; }
  return out;
}
// skip: lines already used on nearby cards
export function taglines(item, info, n = 3, skip = []) {
  const t = info.tags, k = hash(item.full), th = THEME_TAGS[item.th] || THEME_TAGS.T;
  const line = uniq([t[k % t.length], th[(k >>> 4) % th.length], ...t]).find(x => !skip.includes(x));
  return uniq([line || t[k % t.length], th[(k >>> 4) % th.length], t[(k % t.length + 1 + (k >>> 8) % (t.length - 1)) % t.length], ...t]).slice(0, n);
}
function openSyllables(L, mood) {
  const on = (mood === 'b' || mood === 't' ? 'k t v d z n r' : mood === 'q' || mood === 'l' ? 'l m n s v' : 'b d f h j k l m n p r s t v z').split(' '), out = [];
  const starts = L ? [L] : on;
  for (const a of starts) for (const v of 'a e i o u'.split(' ')) for (const b of 'l m n r v d'.split(' ')) for (const e of ['o', 'a', 'io', 'ari', 'eno', 'ova', 'una']) {
    let c = /[aeiou]/.test(a) ? a + b + e + '' : a + v + b + e; if (a === 'q') c = 'qu' + v + b + e; if (c.length < 4 || c.length > 7 || /qu[uo]|v[aeiou]v|idio|ivio|uvu/.test(c)) continue;
    if (hash(c) % 5 === 0) out.push(c); }
  return uniq(out);
}
// Joins that read as something else, or as an existing common word or name
const BAD_JOIN = new Set(`waterfall honeywell firestone goldsmith silversmith cloverleaf hearthstone northgate brookstone copperfield mayfield stonewall oakwood silverware ironwork ironworks ironside birdhouse barnyard farmyard goodwill eastward onward wayward steward goodstay goodyear trueway newport newfield fairway fairfield fairview fairground wildfire wildlife wildwood wildfold newway evergreen brightwork newpost newport farfold foxtail pigtail doveport flintlock wedlock deadlock saltwater freshwater goodfall farfall truefall keelhall keelhaul rookyard rookpress anchorbell banjopatch picklehatch kindlebright kindlelight kindlewell inkwellpage galepass galeline galewild galetrack seedtable irisrow cypressrow wheatspoon flaxyarn loomyarn meadowfield basinstay thicketpatch saltkitchen trelliskin dovekin robinkin barleykin ottertree hearthroot ryelarder thymespoon foxglovevale foxgloveroot foxglovestem spokekey wolfhall goodworks everhall farmark goodmere goodlore plumbird summitcrest summitpeak summitridge basinspring sproutroot birchwood stonestead loomweave cottonthread satinstitch clayloom flaxloom loomthread spindleyarn steelyard coverow covevale petalbloom petalroot poppytail thistlewild sagelore marrowbone bellsong bellhall larkhall`.split(/\s+/));
const NO_COMPOUND = new Set('apron quince thimble spoke candor crumb whistle button biscuit pigeon rabbit parsley cinnamon crystal horizon meridian sequoia signal vector tandem atlas compass canopy fable quartz lumen marlow sterling bobbin needle'.split(' '));
const NO_PAIR = new Set('prism vector lumen relay signal tandem atlas compass meridian bright true still north haven bridge pivot'.split(' '));
// Prefixes that need a landscape or a place after them
const PLACE_TAILS = new Set('shore field reach stead view meadow gate land ridge light'.split(' '));
const FOR_FOLK = new Set('kettle needle paper button trowel acorn pencil lantern paddle crust pebble pixel bean hedge seed thimble bobbin kiln loom harvest leash petal crumb comb ribbon spoon bramble margin biscuit trail'.split(' '));
const FOR_WISE = new Set('ledger compass penny key plan'.split(' '));
const FOR_ERY = new Set('stitch thread loaf crumb petal kettle needle candle comb thimble paper pencil bloom stem jar brush print loom wick'.split(' '));
const DESC_ADJ = new Set('Clear Plain Open Bright Fair True Good Proper Honest Little Kind Quiet Slow Gentle Easy Golden Humble Daily Common First Northern Wild Brave Bold Blue Green Happy Merry Sunny Velvet Ivory'.split(' '));
