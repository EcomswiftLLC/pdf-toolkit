// Turns text or a typed list into weighted words.
import { STOP } from './word-cloud-generator-data.js';

const norm = t => String(t || '').normalize('NFC').replace(/[\u2018\u2019\u02BC]/g, "'").replace(/[\u00AD\u200B\uFEFF]/g, '');
const key = t => t.toLocaleLowerCase();
const WORD = /[\p{L}\p{N}][\p{L}\p{M}\p{N}]*(?:['\-][\p{L}\p{N}][\p{L}\p{M}\p{N}]*)*/gu;
const NOSPACE = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}\p{Script=Lao}\p{Script=Khmer}\p{Script=Myanmar}]/u;

export function guessLanguage(tokens) {
  const seen = tokens.slice(0, 4000).map(key); let best = 'en', top = 0;
  for (const [id, l] of Object.entries(STOP)) { const set = l.set ||= new Set(l.w); let n = 0; for (const t of seen) if (set.has(t)) n++; if (n > top) { top = n; best = id; } } return best;
}
export function tokenize(text) {
  const t = norm(text); if (!NOSPACE.test(t) || !Intl.Segmenter) return t.match(WORD) || [];
  const out = []; for (const part of t.split(/\n/)) for (const g of new Intl.Segmenter(undefined, { granularity: 'word' }).segment(part)) if (g.isWordLike) out.push(...(NOSPACE.test(g.segment) ? [g.segment] : g.segment.match(WORD) || [])); return out;
}
const phraseList = raw => [...new Set(norm(raw).split(/[\n,;]+/).map(x => x.trim().replace(/\s+/g, ' ')).filter(x => /\s/.test(x)))].sort((a, b) => b.length - a.length);
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// o: { lang, extra, phrases, plurals, numbers } -> { words: [{ k, t, n }], lang, removed, total }
export function countText(text, o) {
  let src = norm(text); const map = new Map(), add = (k, form, n = 1) => { const e = map.get(k) || map.set(k, { k, n: 0, forms: new Map() }).get(k); e.n += n; e.forms.set(form, (e.forms.get(form) || 0) + n); };
  let total = 0;
  for (const p of phraseList(o.phrases || '')) { const re = new RegExp(`(?<![\\p{L}\\p{N}])${p.split(' ').map(esc).join('\\s+')}(?![\\p{L}\\p{N}])`, 'giu'); src = src.replace(re, () => { total++; add(key(p), p); return ' \n '; }); }
  const tokens = tokenize(src), lang = o.lang === 'auto' ? guessLanguage(tokens) : o.lang, stop = new Set(lang === 'none' ? [] : lang === 'all' ? Object.values(STOP).flatMap(l => l.w) : STOP[lang].w); let removed = 0;
  const own = new Set((norm(o.extra).match(WORD) || []).map(key));
  for (let t of tokens) {
    total++; let k = key(t); if (own.has(k)) { removed++; continue; } if (stop.has(k)) { removed++; continue; }
    if (/'s$/i.test(t)) { t = t.slice(0, -2); k = key(t); } // the market's -> market
    else if (/^(?:[ldjmtsnc]|qu|dell|all|nell|sull|dall|un)'./i.test(t) && lang !== 'en' && lang !== 'none') { t = t.replace(/^[^']+'/, ''); k = key(t); } // l'eau -> eau
    if (stop.has(k) || own.has(k) || (k.length < 2 && !NOSPACE.test(k)) || (!o.numbers && /^[\p{N}\-]+$/u.test(k))) { removed++; continue; } add(k, t);
  }
  if (o.plurals) for (const [k, e] of [...map]) {
    if (/\s/.test(k) || k.length < 4 || !/s$/.test(k) || /(ss|us|is)$/.test(k)) continue;
    const one = [/ies$/.test(k) ? k.slice(0, -3) + 'y' : '', k.slice(0, -1), /es$/.test(k) ? k.slice(0, -2) : ''].find(x => x.length > 2 && map.has(x)); if (!one) continue;
    const t = map.get(one); t.n += e.n; map.delete(k); // counted under the singular
  }
  const words = [...map.values()].map(e => ({ k: e.k, n: e.n, t: [...e.forms].sort((a, b) => b[1] - a[1] || (a[0] === e.k ? -1 : b[0] === e.k ? 1 : 0))[0][0] }));
  return { words, lang, removed, total };
}
// "word, 12" / "word: 12" / "word<tab>12" / "12 word"
export function countList(text) {
  const map = new Map(), bad = []; const lines = norm(text).split(/\r?\n/);
  lines.forEach((raw, i) => {
    const l = raw.trim().replace(/^"(.*)"$/, '$1'); if (!l) return; if (i === 0 && /^(words?|terms?|keywords?|text|names?|label)\s*[,;:\t|]\s*(counts?|weights?|numbers?|value|frequency|size|n)$/i.test(l)) return; if (/^[,;:|=]/.test(l)) { bad.push(i + 1); return; } let m = /^(.*?\S)\s*[,;:\t|=]\s*"?(-?[\d][\d.,]*)"?\s*$/.exec(l), t, n;
    if (m) { t = m[1]; n = m[2]; } else if ((m = /^(.*\S)\s+(\d[\d.,]*)$/.exec(l))) { t = m[1]; n = m[2]; } else if ((m = /^(\d[\d.,]*)\s*[,;:\t|x×]?\s*(\D.*)$/.exec(l))) { t = m[2]; n = m[1]; } else { t = l.replace(/[,;:\t|=]+$/, ''); n = '1'; }
    t = t.replace(/^["']+|["',;]+$/g, '').replace(/\s+/g, ' ').trim(); if (/,\d{1,2}$/.test(n) && !/\./.test(n)) n = n.replace(',', '.'); n = Number(n.replace(/,/g, ''));
    if (!/[\p{L}\p{N}\p{S}]/u.test(t)) { bad.push(i + 1); return; } if (i === 0 && lines.length > 2 && /^(word|words|term|keyword|text|name|label)$/i.test(t) && n === 1) return; // header row
    if (!(n > 0)) { bad.push(i + 1); return; } t = t.slice(0, 80); const k = key(t), e = map.get(k); if (e) e.n += n; else map.set(k, { k, t, n });
  });
  return { words: [...map.values()], bad, removed: 0, total: map.size };
}
// two-word phrases that keep coming back
export function findPhrases(text, o) {
  const lang = o.lang === 'auto' ? guessLanguage(tokenize(text)) : o.lang, stop = new Set(lang === 'none' ? [] : lang === 'all' ? Object.values(STOP).flatMap(l => l.w) : STOP[lang].w), n = new Map();
  for (const part of norm(text).split(/[.,;:!?()\[\]"\n\u2014\u2013]+/)) { const t = (part.match(WORD) || []).map(key); for (let i = 0; i + 1 < t.length; i++) { const [a, b] = [t[i], t[i + 1]]; if (stop.has(a) || stop.has(b) || a.length < 3 || b.length < 3 || a === b || /\d/.test(a + b)) continue; n.set(a + ' ' + b, (n.get(a + ' ' + b) || 0) + 1); } }
  return [...n].filter(x => x[1] > 1).sort((a, b) => b[1] - a[1]).slice(0, 20).map(x => x[0]);
}
export const cased = (t, mode) => (mode === 'lower' ? t.toLocaleLowerCase() : mode === 'upper' ? t.toLocaleUpperCase() : mode === 'title' ? t.replace(/(^|[\s-])(\p{L})/gu, (m, a, b) => a + b.toLocaleUpperCase()) : t);
