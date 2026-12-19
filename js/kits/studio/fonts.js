// Design Studio fonts: catalogue + loader. One .woff per family/weight/style is fetched once, parsed with opentype.js (for outlines)
// and registered as a FontFace on document.fonts (for CSS previews in the UI). All fonts are self-hosted in vendor/studio/fonts.
import { VENDOR } from '../../vendor-url.js';

export const FONT_CATS = [
  { id: 'sans', label: 'Sans serif' }, { id: 'serif', label: 'Serif' }, { id: 'display', label: 'Display' },
  { id: 'script', label: 'Script' }, { id: 'fun', label: 'Fun and meme' }, { id: 'mono', label: 'Monospace' },
];
export const FONT_TAGS = ['luxury', 'minimal', 'bold', 'playful', 'elegant', 'tech', 'modern', 'classic', 'clean', 'friendly', 'handwritten', 'retro', 'headline', 'geometric', 'wedding', 'fashion', 'meme', 'comic', 'neon'];

// id, display name, category, weights and italic weights that ship in vendor/studio/fonts, search tags
export const FONTS = [
  { id: 'montserrat', name: 'Montserrat', cat: 'sans', weights: [300,400,500,600,700,800], italics: [], tags: ['modern','clean','bold','minimal'] },
  { id: 'poppins', name: 'Poppins', cat: 'sans', weights: [300,400,500,600,700,800], italics: [], tags: ['modern','friendly','clean'] },
  { id: 'inter', name: 'Inter', cat: 'sans', weights: [300,400,500,600,700,800], italics: [], tags: ['minimal','clean','tech'] },
  { id: 'dm-sans', name: 'DM Sans', cat: 'sans', weights: [300,400,500,700], italics: [], tags: ['minimal','modern','clean'] },
  { id: 'manrope', name: 'Manrope', cat: 'sans', weights: [300,400,500,600,700,800], italics: [], tags: ['modern','minimal','tech'] },
  { id: 'outfit', name: 'Outfit', cat: 'sans', weights: [300,400,500,600,700,800], italics: [], tags: ['modern','minimal','geometric'] },
  { id: 'jost', name: 'Jost', cat: 'sans', weights: [300,400,500,600,700], italics: [], tags: ['minimal','geometric','luxury'] },
  { id: 'raleway', name: 'Raleway', cat: 'sans', weights: [300,400,500,600,700,800], italics: [], tags: ['elegant','minimal','modern'] },
  { id: 'work-sans', name: 'Work Sans', cat: 'sans', weights: [300,400,500,600,700], italics: [], tags: ['clean','modern'] },
  { id: 'space-grotesk', name: 'Space Grotesk', cat: 'sans', weights: [300,400,500,600,700], italics: [], tags: ['tech','modern','bold'] },
  { id: 'sora', name: 'Sora', cat: 'sans', weights: [300,400,600,700,800], italics: [], tags: ['tech','modern','geometric'] },
  { id: 'urbanist', name: 'Urbanist', cat: 'sans', weights: [300,400,500,600,700,800], italics: [], tags: ['minimal','modern','geometric'] },
  { id: 'lexend', name: 'Lexend', cat: 'sans', weights: [300,400,500,600,700], italics: [], tags: ['clean','friendly','modern'] },
  { id: 'plus-jakarta-sans', name: 'Plus Jakarta Sans', cat: 'sans', weights: [300,400,500,600,700,800], italics: [], tags: ['modern','luxury','clean'] },
  { id: 'figtree', name: 'Figtree', cat: 'sans', weights: [300,400,500,600,700,800], italics: [], tags: ['friendly','clean','modern'] },
  { id: 'red-hat-display', name: 'Red Hat Display', cat: 'sans', weights: [400,500,700,900], italics: [], tags: ['bold','modern','clean'] },
  { id: 'playfair-display', name: 'Playfair Display', cat: 'serif', weights: [400,500,600,700,800,900], italics: [400,700], tags: ['luxury','elegant','classic'] },
  { id: 'cormorant-garamond', name: 'Cormorant Garamond', cat: 'serif', weights: [300,400,500,600,700], italics: [400,600], tags: ['luxury','elegant','classic'] },
  { id: 'cormorant', name: 'Cormorant', cat: 'serif', weights: [300,400,500,600,700], italics: [400], tags: ['luxury','elegant','classic'] },
  { id: 'bodoni-moda', name: 'Bodoni Moda', cat: 'serif', weights: [400,500,600,700,800,900], italics: [400], tags: ['luxury','elegant','fashion'] },
  { id: 'lora', name: 'Lora', cat: 'serif', weights: [400,500,600,700], italics: [400], tags: ['classic','elegant'] },
  { id: 'libre-baskerville', name: 'Libre Baskerville', cat: 'serif', weights: [400,700], italics: [400], tags: ['classic','elegant'] },
  { id: 'dm-serif-display', name: 'DM Serif Display', cat: 'serif', weights: [400], italics: [400], tags: ['luxury','bold','elegant'] },
  { id: 'fraunces', name: 'Fraunces', cat: 'serif', weights: [300,400,600,700,900], italics: [400], tags: ['modern','friendly','elegant'] },
  { id: 'marcellus', name: 'Marcellus', cat: 'serif', weights: [400], italics: [], tags: ['luxury','elegant','classic'] },
  { id: 'cinzel', name: 'Cinzel', cat: 'serif', weights: [400,500,600,700,800,900], italics: [], tags: ['luxury','classic','elegant'] },
  { id: 'italiana', name: 'Italiana', cat: 'serif', weights: [400], italics: [], tags: ['luxury','elegant','minimal'] },
  { id: 'tenor-sans', name: 'Tenor Sans', cat: 'sans', weights: [400], italics: [], tags: ['luxury','elegant','minimal'] },
  { id: 'forum', name: 'Forum', cat: 'serif', weights: [400], italics: [], tags: ['luxury','classic','elegant'] },
  { id: 'prata', name: 'Prata', cat: 'serif', weights: [400], italics: [], tags: ['luxury','elegant','fashion'] },
  { id: 'gilda-display', name: 'Gilda Display', cat: 'serif', weights: [400], italics: [], tags: ['luxury','elegant','classic'] },
  { id: 'bebas-neue', name: 'Bebas Neue', cat: 'display', weights: [400], italics: [], tags: ['bold','headline','modern'] },
  { id: 'anton', name: 'Anton', cat: 'display', weights: [400], italics: [], tags: ['bold','headline'] },
  { id: 'oswald', name: 'Oswald', cat: 'display', weights: [300,400,500,600,700], italics: [], tags: ['bold','headline','modern'] },
  { id: 'abril-fatface', name: 'Abril Fatface', cat: 'display', weights: [400], italics: [], tags: ['bold','luxury','headline'] },
  { id: 'archivo-black', name: 'Archivo Black', cat: 'display', weights: [400], italics: [], tags: ['bold','headline','modern'] },
  { id: 'league-spartan', name: 'League Spartan', cat: 'display', weights: [300,400,500,600,700,800,900], italics: [], tags: ['bold','geometric','modern'] },
  { id: 'unbounded', name: 'Unbounded', cat: 'display', weights: [300,400,500,600,700,800,900], italics: [], tags: ['tech','bold','modern'] },
  { id: 'syne', name: 'Syne', cat: 'display', weights: [400,500,600,700,800], italics: [], tags: ['modern','bold','tech'] },
  { id: 'righteous', name: 'Righteous', cat: 'display', weights: [400], italics: [], tags: ['retro','bold','playful'] },
  { id: 'monoton', name: 'Monoton', cat: 'display', weights: [400], italics: [], tags: ['retro','neon','bold'] },
  { id: 'alfa-slab-one', name: 'Alfa Slab One', cat: 'display', weights: [400], italics: [], tags: ['bold','retro','headline'] },
  { id: 'bungee', name: 'Bungee', cat: 'display', weights: [400], italics: [], tags: ['bold','retro','playful'] },
  { id: 'big-shoulders-display', name: 'Big Shoulders Display', cat: 'display', weights: [300,400,500,600,700,800,900], italics: [], tags: ['bold','headline','modern'] },
  { id: 'pacifico', name: 'Pacifico', cat: 'script', weights: [400], italics: [], tags: ['playful','retro','handwritten'] },
  { id: 'dancing-script', name: 'Dancing Script', cat: 'script', weights: [400,500,600,700], italics: [], tags: ['elegant','handwritten','playful'] },
  { id: 'great-vibes', name: 'Great Vibes', cat: 'script', weights: [400], italics: [], tags: ['luxury','elegant','wedding'] },
  { id: 'allura', name: 'Allura', cat: 'script', weights: [400], italics: [], tags: ['luxury','elegant','wedding'] },
  { id: 'sacramento', name: 'Sacramento', cat: 'script', weights: [400], italics: [], tags: ['elegant','handwritten'] },
  { id: 'parisienne', name: 'Parisienne', cat: 'script', weights: [400], italics: [], tags: ['luxury','elegant','wedding'] },
  { id: 'satisfy', name: 'Satisfy', cat: 'script', weights: [400], italics: [], tags: ['handwritten','retro'] },
  { id: 'caveat', name: 'Caveat', cat: 'script', weights: [400,500,600,700], italics: [], tags: ['handwritten','playful'] },
  { id: 'permanent-marker', name: 'Permanent Marker', cat: 'script', weights: [400], italics: [], tags: ['handwritten','bold','playful'] },
  { id: 'kaushan-script', name: 'Kaushan Script', cat: 'script', weights: [400], italics: [], tags: ['handwritten','bold'] },
  { id: 'yellowtail', name: 'Yellowtail', cat: 'script', weights: [400], italics: [], tags: ['retro','handwritten'] },
  { id: 'alex-brush', name: 'Alex Brush', cat: 'script', weights: [400], italics: [], tags: ['luxury','elegant','wedding'] },
  { id: 'bangers', name: 'Bangers', cat: 'fun', weights: [400], italics: [], tags: ['meme','comic','bold'] },
  { id: 'luckiest-guy', name: 'Luckiest Guy', cat: 'fun', weights: [400], italics: [], tags: ['meme','comic','bold','playful'] },
  { id: 'fredoka', name: 'Fredoka', cat: 'fun', weights: [300,400,500,600,700], italics: [], tags: ['playful','friendly'] },
  { id: 'baloo-2', name: 'Baloo 2', cat: 'fun', weights: [400,500,600,700,800], italics: [], tags: ['playful','friendly'] },
  { id: 'chewy', name: 'Chewy', cat: 'fun', weights: [400], italics: [], tags: ['playful','comic'] },
  { id: 'lilita-one', name: 'Lilita One', cat: 'fun', weights: [400], italics: [], tags: ['playful','bold','meme'] },
  { id: 'titan-one', name: 'Titan One', cat: 'fun', weights: [400], italics: [], tags: ['playful','bold','meme'] },
  { id: 'passion-one', name: 'Passion One', cat: 'fun', weights: [400,700,900], italics: [], tags: ['bold','meme','headline'] },
  { id: 'londrina-solid', name: 'Londrina Solid', cat: 'fun', weights: [100,300,400,900], italics: [], tags: ['playful','meme','bold'] },
  { id: 'space-mono', name: 'Space Mono', cat: 'mono', weights: [400,700], italics: [400,700], tags: ['tech','retro'] },
  { id: 'jetbrains-mono', name: 'JetBrains Mono', cat: 'mono', weights: [300,400,500,600,700,800], italics: [], tags: ['tech','clean'] },
  { id: 'dm-mono', name: 'DM Mono', cat: 'mono', weights: [300,400,500], italics: [], tags: ['tech','minimal'] },
];

export const FONT_BY_ID = Object.fromEntries(FONTS.map(f => [f.id, f]));
export const DEFAULT_FONT = 'inter';
export const fontInfo = id => FONT_BY_ID[id] || null;

let BASE = null;
export function setFontBase(url) { BASE = url ? String(url).replace(/\/?$/, '/') : null; }
const base = () => BASE || (VENDOR + 'studio/fonts/');

// The weight/italic the family really ships that is closest to the request. synthItalic = italic wanted but only upright exists.
export function resolveFace(id, weight = 400, italic = false) {
  const f = FONT_BY_ID[id]; if (!f) return null;
  const w = Number.isFinite(+weight) ? +weight : 400;
  const pick = (list, want) => list.reduce((best, c) => {
    const d = Math.abs(c - want), bd = Math.abs(best - want);
    return d < bd || (d === bd && (want >= 500 ? c > best : c < best)) ? c : best;
  }, list[0]);
  if (italic && f.italics.length) return { id, weight: pick(f.italics, w), italic: true, synthItalic: false };
  return { id, weight: pick(f.weights, w), italic: false, synthItalic: !!italic };
}
export const fontUrl = (id, weight, italic) => { const r = resolveFace(id, weight, italic); return r ? `${base()}${id}-${r.weight}-${r.italic ? 'italic' : 'normal'}.woff` : ''; };
export const fontFamilyName = id => 'ES ' + ((FONT_BY_ID[id] || {}).name || id);
const STACK = { sans: 'system-ui, "Segoe UI", Arial, sans-serif', serif: 'Georgia, "Times New Roman", serif', display: 'Impact, "Arial Black", sans-serif', script: 'cursive', fun: '"Comic Sans MS", cursive', mono: 'ui-monospace, Consolas, monospace' };
// CSS font-family value for previews. Pair it with font-weight / font-style, after previewFont() has resolved.
export const fontCss = id => { const f = FONT_BY_ID[id]; return f ? `"${fontFamilyName(id)}", ${STACK[f.cat] || STACK.sans}` : STACK.sans; };
// Generic system stack used when a glyph is missing from the chosen font (non-Latin scripts and emoji).
export const SYSTEM_STACK = 'system-ui, "Segoe UI", "Noto Sans", "Helvetica Neue", Arial, "Noto Sans CJK SC", "Noto Sans Arabic", "Noto Sans Devanagari", "Apple Color Emoji", "Segoe UI Emoji", sans-serif';

// ---------------------------------------------------------------- loading
const bufCache = new Map();   // url -> Promise<ArrayBuffer>
const faceCache = new Map();  // url -> Promise<FontFace|null>
const fontCache = new Map();  // key -> Promise<result>
let otMod = null;
const loadOt = () => otMod || (otMod = import('../../../vendor/studio/opentype.mjs').then(m => m.default && m.default.parse ? m.default : m));

function fetchBuf(url) {
  let p = bufCache.get(url);
  if (!p) {
    p = fetch(url).then(r => { if (!r.ok) throw new Error('HTTP ' + r.status + ' ' + url); return r.arrayBuffer(); });
    p.catch(() => bufCache.delete(url));
    bufCache.set(url, p);
  }
  return p;
}
function registerFace(r, url, buf) {
  if (typeof document === 'undefined' || typeof FontFace === 'undefined' || !document.fonts) return Promise.resolve(null);
  let p = faceCache.get(url);
  if (!p) {
    p = (async () => {
      try {
        const face = new FontFace(fontFamilyName(r.id), buf.slice(0), { weight: String(r.weight), style: r.italic ? 'italic' : 'normal', display: 'block' });
        await face.load(); document.fonts.add(face); return face;
      } catch (e) { return null; }
    })();
    faceCache.set(url, p);
  }
  return p;
}
// FontFace only (cheap, no outline parsing): for font pickers and UI previews. Never rejects. -> boolean
export async function previewFont(id, weight = 400, italic = false) {
  const r = resolveFace(id, weight, italic); if (!r) return false;
  const url = fontUrl(id, weight, italic);
  try { const buf = await fetchBuf(url); return !!(await registerFace(r, url, buf)); } catch (e) { return false; }
}

// -> { id, weight, italic, synthItalic, face, ot, url, fallback }. Never rejects: unknown or unloadable fonts resolve to Inter
// with fallback:true, and if even that fails ot is null (the renderer then draws SVG <text> with a system font).
export function ensureFont(id, weight = 400, italic = false) {
  const r = resolveFace(id, weight, italic) || resolveFace(DEFAULT_FONT, weight, italic);
  const fallback = !FONT_BY_ID[id];
  const key = `${r.id}|${r.weight}|${r.italic}`;
  let p = fontCache.get(key);
  if (!p) {
    p = (async () => {
      const url = fontUrl(r.id, r.weight, r.italic);
      try {
        const [ot, buf] = await Promise.all([loadOt(), fetchBuf(url)]);
        const font = ot.parse(buf.slice(0));
        const face = await registerFace(r, url, buf);
        return { id: r.id, weight: r.weight, italic: r.italic, synthItalic: r.synthItalic, face, ot: font, url, fallback: false };
      } catch (e) {
        fontCache.delete(key);
        return { id: r.id, weight: r.weight, italic: r.italic, synthItalic: false, face: null, ot: null, url, fallback: true, error: String(e && e.message || e) };
      }
    })();
    fontCache.set(key, p);
  }
  return p.then(res => {
    if (res.ot) return { ...res, synthItalic: r.synthItalic, fallback: fallback || res.fallback };
    if (r.id !== DEFAULT_FONT) return ensureFont(DEFAULT_FONT, weight, italic).then(x => ({ ...x, fallback: true }));
    return res;
  });
}
export const isFontLoaded = (id, weight = 400, italic = false) => { const r = resolveFace(id, weight, italic); return !!r && fontCache.has(`${r.id}|${r.weight}|${r.italic}`); };

// ---------------------------------------------------------------- coverage
const IGNORE = /[\s\u200b-\u200f\u2060\ufeff\u00ad]/;
// Characters of `text` the font has no glyph for (unique, in order).
export function missingChars(ot, text) {
  const out = [];
  if (!ot) return Array.from(new Set(Array.from(String(text || '')).filter(c => !IGNORE.test(c))));
  for (const ch of String(text || '')) {
    if (IGNORE.test(ch) || out.includes(ch)) continue;
    let idx = 0; try { idx = ot.charToGlyphIndex(ch); } catch (e) { idx = 0; }
    if (!idx) out.push(ch);
  }
  return out;
}
export const hasGlyphs = (ot, text) => !!ot && missingChars(ot, text).length === 0;
export async function coverage(id, weight, italic, text) { const f = await ensureFont(id, weight, italic); return hasGlyphs(f.ot, text); }
