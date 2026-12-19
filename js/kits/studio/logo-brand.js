// Design Studio logo tool: brand helpers for the start screen (industries, default brand, palette and pairing pickers,
// and generateSuggestions which fills the gallery of live-rendered logos for the user's name).
//   brand = { name, tagline, initials, industry, palette:{bg,fg,accent,muted,soft}, paletteId, fonts:{head,body}, pairingId,
//             iconHint, lockPalette, lockFonts }
// lockPalette / lockFonts tell the templates to use the brand's colours / fonts instead of each template's own look.
import { PALETTES } from './data/palettes.js';
import { PAIRINGS } from './data/pairings.js';
import { LOGO_TEMPLATES, suggestIcons } from './templates-logo.js';
import { LUX_PALETTES } from './templates-logo-luxury-kit.js';
import { initialsOf, cleanText, fullPalette, PAIR_BY_ID } from './logo-layout.js';

export { initialsOf };

// id, label, palettes (data/palettes.js), pairings (data/pairings.js)
export const INDUSTRIES = [
  { id: 'coffee', label: 'Coffee and cafe', palettes: ['umber-honey', 'sienna', 'greige-bronze', 'sorbet'], pairings: ['cafe', 'vintage', 'gilded', 'quiet'] },
  { id: 'fashion', label: 'Fashion and apparel', palettes: ['ivory-noir', 'midnight-gold', 'blush-noir', 'stone-gold'], pairings: ['maison', 'couture', 'atelier', 'plain'] },
  { id: 'beauty', label: 'Beauty and salon', palettes: ['rosewater', 'petal', 'onyx-rose', 'champagne'], pairings: ['salon', 'couture', 'bridal', 'calm'] },
  { id: 'fitness', label: 'Fitness and sport', palettes: ['carbon-ember', 'signal', 'electric', 'charcoal'], pairings: ['stadium', 'impact', 'heavyweight', 'gridiron'] },
  { id: 'tech', label: 'Tech and software', palettes: ['ink-blue', 'graphite-mint', 'electric', 'pearl-graphite'], pairings: ['devkit', 'saas', 'terminal', 'quiet'] },
  { id: 'food', label: 'Food and restaurant', palettes: ['sienna', 'peach-fuzz', 'olive-grove', 'tangerine'], pairings: ['sunny', 'marquee', 'journal', 'vintage'] },
  { id: 'real estate', label: 'Real estate', palettes: ['tide-navy', 'stone-gold', 'forest-gold', 'slate'], pairings: ['grand', 'heritage', 'quiet', 'studio'] },
  { id: 'legal', label: 'Legal', palettes: ['navy-mono', 'forest-gold', 'ruby', 'charcoal'], pairings: ['grand', 'heritage', 'essay', 'reserve'] },
  { id: 'finance', label: 'Finance and accounting', palettes: ['emerald', 'tide-navy', 'sapphire', 'slate'], pairings: ['heritage', 'ledger', 'swiss', 'studio'] },
  { id: 'education', label: 'Education', palettes: ['sail', 'sapphire', 'matcha', 'sorbet'], pairings: ['broadsheet', 'journal', 'sunny', 'saas'] },
  { id: 'health', label: 'Health and medical', palettes: ['mint-cream', 'lagoon', 'harbour', 'powder'], pairings: ['calm', 'sage', 'airy', 'studio'] },
  { id: 'travel', label: 'Travel and hospitality', palettes: ['harbour', 'canyon-dusk', 'deep-sea', 'sand-olive'], pairings: ['monoline', 'journal', 'bloom', 'quiet'] },
  { id: 'pets', label: 'Pets', palettes: ['sorbet', 'peach-fuzz', 'mint-cream', 'macaron'], pairings: ['sunny', 'bubble', 'arcade', 'studio'] },
  { id: 'photography', label: 'Photography and film', palettes: ['charcoal', 'paper-ink', 'warm-grey', 'midnight-gold'], pairings: ['plain', 'quiet', 'monoline', 'swiss'] },
  { id: 'music', label: 'Music and events', palettes: ['amethyst', 'carbon-ember', 'midnight-gold', 'magenta-pop'], pairings: ['jukebox', 'neon', 'poster', 'atelier'] },
  { id: 'construction', label: 'Construction and trades', palettes: ['sunbeam', 'carbon-ember', 'warm-grey', 'tide-navy'], pairings: ['blocks', 'impact', 'heavyweight', 'swiss'] },
  { id: 'ecommerce', label: 'Online store', palettes: ['sail', 'magenta-pop', 'ivory-noir', 'tangerine'], pairings: ['saas', 'plain', 'studio', 'swiss'] },
  { id: 'kids', label: 'Kids and toys', palettes: ['macaron', 'sunbeam', 'powder', 'mint-cream'], pairings: ['bubble', 'sunny', 'arcade', 'airy'] },
  { id: 'wellness', label: 'Wellness and yoga', palettes: ['eucalyptus', 'lagoon', 'moss-bark', 'lilac'], pairings: ['calm', 'bloom', 'sage', 'airy'] },
  { id: 'consulting', label: 'Consulting and agency', palettes: ['navy-mono', 'pearl-graphite', 'tide-navy', 'stone-gold'], pairings: ['heritage', 'swiss', 'plain', 'saas'] },
];
const IND_BY_ID = Object.fromEntries(INDUSTRIES.map(i => [i.id, i]));
export function industryOf(x) {
  const k = String(x || '').toLowerCase().replace(/[-_]/g, ' ').trim();
  if (IND_BY_ID[k]) return IND_BY_ID[k];
  const byLabel = INDUSTRIES.find(i => i.label.toLowerCase() === k || k.includes(i.id) || (k && i.id.includes(k)));
  if (byLabel) return byLabel;
  return IND_BY_ID.consulting;
}
// i-th palette of the industry (wraps) -> { id, name, colors }
export function pickPalette(industry, i = 0) {
  const ind = industryOf(industry), id = ind.palettes[((i % ind.palettes.length) + ind.palettes.length) % ind.palettes.length];
  const p = PALETTES[id];
  return { id, name: p.name, colors: { ...p.colors } };
}
// i-th font pairing of the industry (wraps) -> pairing record
export function pickPairing(industry, i = 0) {
  const ind = industryOf(industry), id = ind.pairings[((i % ind.pairings.length) + ind.pairings.length) % ind.pairings.length];
  return PAIR_BY_ID[id] || PAIRINGS[0];
}
export const paletteColors = id => (PALETTES[id] ? { ...PALETTES[id].colors } : null);

// A complete brand for the editor (meta.brand). The palette is the industry's first, the template fonts stay each template's own.
export function defaultBrand(name, tagline, industry) {
  const ind = industryOf(industry), pal = pickPalette(ind.id, 0);
  const n = cleanText(name, 60) || 'Your Brand';
  return {
    name: n, tagline: cleanText(tagline, 70), initials: initialsOf(n), industry: ind.id,
    palette: pal.colors, paletteId: pal.id, lockPalette: true,
    fonts: { head: 'cormorant-garamond', body: 'jost' }, iconHint: suggestIcons(ind.id)[0],
  };
}

// ---------------------------------------------------------------- suggestions
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const hash = s => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
const FONT_SAFE = new Set(['minimalist', 'wordmark', 'icon-name', 'stacked', 'monogram']);   // designs that survive any pairing
const shuffle = (a, r) => { const x = a.slice(); for (let i = x.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [x[i], x[j]] = [x[j], x[i]]; } return x; };

// A good sample for the gallery and the name field before the user types: a fictional house, never a real trademark.
export const SAMPLE_LUXURY = { name: 'Maison Aurelle', tagline: 'Fine jewellery' };
// the ten luxury palettes (data/palettes.js, category "luxe"): metallic foil on dark and ivory plates
export const LUXURY_PALETTES = LUX_PALETTES.slice();

// Order of the gallery. 1. Luxury (the hero designs, strongest first), 2. refined minimalist, 3. everything else with the playful and cartoonish
// categories last (they stay available in their own filters). Every category keeps at least one idea as long as n allows it.
const LUX_FIRST = ['lux-foil-wordmark', 'lux-ring-monogram', 'lux-seal-emblem', 'lux-wax-seal', 'lux-arch-monogram', 'lux-plaque', 'lux-shield-crest', 'lux-deco-fan', 'lux-ornate-caps', 'lux-diamond-monogram', 'lux-script-signature', 'lux-engraved-frame', 'lux-gem', 'lux-sunburst-monogram', 'lux-didone-stack', 'lux-laurel-wreath'];
const MIN_FIRST = ['min-monogram-rule', 'min-corner-frame', 'min-arch-monogram', 'min-spaced-caps', 'min-horizon', 'min-diamond-divider', 'min-italic-serif', 'min-rule-sandwich', 'min-big-initial', 'min-outline-initials', 'min-icon-above', 'min-vesica', 'min-dot-above', 'min-icon-divider', 'min-weight-contrast', 'min-slash-initials'];
const CAT_PRIORITY = ['vintage', 'script', 'monogram', 'stacked', 'icon-name', 'wordmark', 'beauty', 'bold', 'tech', 'food', 'fitness', 'playful'];
const byOrder = (list, first) => { const at = id => { const i = first.indexOf(id); return i < 0 ? 1e6 : i; }; return list.map((t, k) => [t, k]).sort((a, b) => at(a[0].id) - at(b[0].id) || a[1] - b[1]).map(x => x[0]); };

// n varied { id, template, brand } combos for the start screen gallery: luxury first, then minimalist, then the other styles.
// opts.seed changes the selection and the palettes (a "more ideas" button); opts.minimalShare is accepted for older callers and ignored.
// Extra field on each suggestion: luxury (boolean).
export function generateSuggestions(brand, n = 24, opts = {}) {
  const b0 = brand || {};
  const ind = industryOf(b0.industry), name = cleanText(b0.name, 60) || 'Your Brand';
  const seed = opts.seed || 0, r = rng(hash(name + '|' + ind.id) + (seed * 7919));
  const icons = suggestIcons(ind.id);
  const luxAll = LOGO_TEMPLATES.filter(t => t.cat === 'luxury'), minAll = LOGO_TEMPLATES.filter(t => t.cat === 'minimalist'), others = LOGO_TEMPLATES.filter(t => t.cat !== 'minimalist' && t.cat !== 'luxury');
  const luxList = seed ? shuffle(luxAll, r) : byOrder(luxAll, LUX_FIRST);
  const mins = seed ? [...shuffle(minAll.filter(t => MIN_FIRST.includes(t.id)), r), ...shuffle(minAll.filter(t => !MIN_FIRST.includes(t.id)), r)] : byOrder(minAll, MIN_FIRST);
  // one template of every category first (so every filter has something to show, playful last), then the rest in turn, playful at the very end
  const byCat = {}; for (const t of shuffle(others, r)) (byCat[t.cat] = byCat[t.cat] || []).push(t);
  const cats = [...CAT_PRIORITY.filter(c => byCat[c]), ...Object.keys(byCat).filter(c => !CAT_PRIORITY.includes(c))];
  const rest = cats.map(c => byCat[c].shift());
  const later = cats.filter(c => c !== 'playful');
  for (let k = 0; k < others.length; k++) for (const c of later) if (byCat[c][k]) rest.push(byCat[c][k]);
  if (byCat.playful) rest.push(...byCat.playful);
  const picked = [...luxList, ...mins, ...rest].slice(0, n);
  const out = []; let li = 0;
  picked.forEach((t, i) => {
    const luxury = t.cat === 'luxury', minimal = t.cat === 'minimalist';
    const variant = { name, tagline: cleanText(b0.tagline, 70), initials: b0.initials || initialsOf(name), industry: ind.id, iconHint: icons[i % icons.length] };
    if (b0.lockPalette && b0.palette) { variant.palette = { ...b0.palette }; variant.paletteId = b0.paletteId; variant.lockPalette = true; }   // the user already picked colours: keep them
    else if (luxury) {
      // luxury designs keep their own foil palette (a different one on every "new ideas" press); industry colours do not apply
      const pid = seed ? LUX_PALETTES[(li + seed * 3 + (hash(name) % 7)) % LUX_PALETTES.length] : t.look.palette;
      variant.palette = { ...PALETTES[pid].colors }; variant.paletteId = pid; variant.lockPalette = true;
    } else {
      const mode = i % 3;                              // 0: industry palette, 1: template's own look, 2: second industry palette
      if (mode === 1) variant.lockPalette = false;
      else { const pal = pickPalette(ind.id, mode === 0 ? Math.floor(i / 3) : Math.floor(i / 3) + 1); variant.palette = pal.colors; variant.paletteId = pal.id; variant.lockPalette = true; }
    }
    if (luxury) li++;
    if (!luxury && FONT_SAFE.has(t.cat) && i % 2 === 1) {
      const pr = pickPairing(ind.id, Math.floor(i / 2)); variant.fonts = { head: pr.head, body: pr.body }; variant.pairingId = pr.id; variant.lockFonts = true;
    } else variant.lockFonts = false;
    out.push({ id: t.id + '#' + i, template: t, brand: variant, name: t.name, cat: t.cat, minimalist: minimal, luxury });
  });
  return out;
}
