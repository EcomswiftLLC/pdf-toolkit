// Design Studio, Menu Maker: the menu as data. No DOM, no network.
//   menu = { name, tagline, allergy, footer, cur, pos, style, showKey, sections: [{ id, name, note, off, dishes: [{ id, name, desc, price, tags }] }] }
//   cleanMenu(raw)            repairs anything loaded from storage or a paste
//   priceText(price, menu)    the price as it is printed
//   parseList(text)           plain text, tab separated text or CSV -> { sections, dishes, noPrice }
//   m(...) builds the sample menus used by templates-menu.js

export const TAGS = [['V', 'Vegetarian'], ['VG', 'Vegan'], ['GF', 'Gluten free'], ['DF', 'Dairy free'], ['N', 'Contains nuts'], ['S', 'Spicy'], ['H', 'Halal']];
const TAG_IDS = TAGS.map(t => t[0]);
export const tagLabel = id => (TAGS.find(t => t[0] === id) || ['', id])[1];

// [value, label]. Symbols are limited to the ones every studio font can draw.
export const CURRENCIES = [['$', '$ dollar'], ['€', '€ euro'], ['£', '£ pound'], ['¥', '¥ yen or yuan'], ['A$', 'A$ Australian dollar'], ['C$', 'C$ Canadian dollar'], ['NZ$', 'NZ$ New Zealand dollar'], ['S$', 'S$ Singapore dollar'], ['R$', 'R$ Brazilian real'], ['R', 'R South African rand'], ['Rs', 'Rs rupee'], ['AED', 'AED dirham'], ['SAR', 'SAR riyal'], ['CHF', 'CHF Swiss franc'], ['kr', 'kr krone or krona'], ['TL', 'TL Turkish lira'], ['', 'No symbol']];
export const PRICE_STYLES = [['asis', 'As I type them'], ['two', 'Always two decimals: 12.00'], ['short', 'Hide .00: 12']];

export const LIMITS = { sections: 40, dishes: 300 };
export const newId = () => Math.random().toString(36).slice(2, 8);
const str = (v, n) => (typeof v === 'string' ? v : v == null ? '' : String(v)).slice(0, n);
const line = (v, n) => str(v, n).replace(/\s+/g, ' ').replace(/^ /, '');

export function cleanMenu(raw) {
  const r = raw && typeof raw === 'object' ? raw : {}, seen = new Set();
  const id = v => { let x = typeof v === 'string' && /^[\w]{1,24}$/.test(v) ? v : newId(); while (seen.has(x)) x = newId(); seen.add(x); return x; };
  let total = 0;
  const sections = (Array.isArray(r.sections) ? r.sections : []).slice(0, LIMITS.sections).map(s => ({
    id: id(s && s.id), name: line(s && s.name, 80), note: line(s && s.note, 240), off: !!(s && s.off),
    dishes: (Array.isArray(s && s.dishes) ? s.dishes : []).filter(() => total++ < LIMITS.dishes).map(d => ({
      id: id(d && d.id), name: line(d && d.name, 120), desc: line(d && d.desc, 400), price: line(d && d.price, 40), tags: TAG_IDS.filter(t => Array.isArray(d && d.tags) && d.tags.includes(t)),
    })),
  }));
  return {
    name: line(r.name, 80), tagline: line(r.tagline, 160), allergy: line(r.allergy, 300), footer: line(r.footer, 300),
    cur: CURRENCIES.some(c => c[0] === r.cur) ? r.cur : '$', pos: r.pos === 'after' ? 'after' : 'before', style: PRICE_STYLES.some(p => p[0] === r.style) ? r.style : 'asis', showKey: r.showKey !== false, sections,
  };
}
export const shownSections = menu => menu.sections.filter(s => !s.off && (s.name.trim() || s.note.trim() || s.dishes.some(d => d.name.trim() || d.desc.trim() || d.price.trim())));
export const allDishes = menu => menu.sections.flatMap(s => s.dishes);
export const usedTags = menu => TAG_IDS.filter(t => shownSections(menu).some(s => s.dishes.some(d => d.tags.includes(t))));
// The dietary key printed at the foot of a menu, e.g. "V vegetarian, GF gluten free"
export const keyText = menu => (menu.showKey ? usedTags(menu).map(t => `${t} ${tagLabel(t).toLowerCase()}`).join(', ') : '');

// ------------------------------------------------------------------ prices
const SYM = 'NZ\\$|A\\$|C\\$|S\\$|R\\$|US\\$|\\$|€|£|¥|₹|AED|SAR|CHF|USD|EUR|GBP|INR|PKR|Rs\\.?|kr\\.?|TL|₺';
const NUM = '\\d{1,3}(?:,\\d{3})+(?:\\.\\d{1,2})?|\\d+(?:[.,]\\d{1,2})?';
const stripSym = s => s.replace(new RegExp(`(?:${SYM})\\s*(?=\\d|\\.\\d)|(\\d)\\s*(?:${SYM})(?![A-Za-z])`, 'gi'), '$1').replace(/\s+/g, ' ').trim();
export function priceText(price, menu) {
  const raw = stripSym(String(price || '')); if (!raw) return '';
  if (/[a-z]/i.test(raw) || !/\d/.test(raw)) return raw;     // "Market price", "Small 4, large 6"
  const cur = menu.cur || '', word = /[a-z]$/i.test(cur) && cur.length > 0, gap = word ? ' ' : '';
  return raw.replace(/\s*[\/|]\s*/g, ' / ').replace(new RegExp(NUM, 'g'), n => {
    let v = n; const dec = /[.,]\d{1,2}$/.exec(n) && !/^\d{1,3}(,\d{3})+$/.test(n);
    if (menu.style === 'two') v = !dec ? n + '.00' : (/[.,]\d$/.test(n) ? n + '0' : n);
    else if (menu.style === 'short') v = n.replace(/[.,]00?$/, '');
    if (!cur) return v;
    return menu.pos === 'after' ? v + (word ? ' ' : '') + cur : cur + gap + v;
  });
}
export const typedPrice = stripSym;

// ------------------------------------------------------------------ reading a pasted list
const TAG_WORDS = { v: 'V', veg: 'V', veggie: 'V', vegetarian: 'V', vg: 'VG', ve: 'VG', vegan: 'VG', gf: 'GF', 'gluten free': 'GF', 'gluten-free': 'GF', df: 'DF', 'dairy free': 'DF', 'dairy-free': 'DF', n: 'N', nuts: 'N', 'contains nuts': 'N', s: 'S', spicy: 'S', hot: 'S', h: 'H', halal: 'H' };
const readTags = s => { const parts = s.split(/[,/;&+]|\s{2,}/).map(x => x.trim().toLowerCase()).filter(Boolean); const one = parts.map(p => TAG_WORDS[p] ? [TAG_WORDS[p]] : p.split(/\s+/).map(x => TAG_WORDS[x])); return one.length && one.every(a => a.every(Boolean)) ? [...new Set(one.flat())] : null; };
const ONE = `(?:(?:${SYM})\\s*)?(?:${NUM}|\\.\\d{2})(?:\\s*(?:${SYM}))?`;
const PRICE = `${ONE}(?:\\s*[/|]\\s*${ONE})*|market price|m\\.?p\\.?|free|poa`;
const TAIL = new RegExp(`^(.*?)(?:[\\s,;:|\\t.·…_–—-]+|(?=[$€£¥₹]))(${PRICE})\\s*[.]?$`, 'i');
const ONLY = new RegExp(`^(?:${PRICE})$`, 'i');
const YEAR = /^(19|20)\d{2}$/;

function splitRow(text, sep) {
  const out = []; let cur = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; }
    else if (c === '"' && !cur.trim()) { q = true; cur = ''; } else if (c === sep) { out.push(cur.trim()); cur = ''; } else cur += c;
  }
  out.push(cur.trim()); return out;
}
const COLS = { section: /^(section|category|course|group|heading)$/i, name: /^(name|dish|item|title|product|service|drink)$/i, desc: /^(desc|description|details|ingredients|notes?)$/i, price: /^(price|cost|amount|rate)$/i, tags: /^(tags?|diet|dietary|allergens?|labels?)$/i };

const mk = (name, desc, price, tags) => ({ id: newId(), name: name || '', desc: desc || '', price: stripSym(price || ''), tags: tags || [] });
const mkSec = (name, note) => ({ id: newId(), name: name || '', note: note || '', off: false, dishes: [] });

function dishOf(text, price) {
  let t = text.trim(); const tags = [];
  t = t.replace(/\s*[([]([^)\]]{1,60})[)\]]/g, (all, inner) => { const g = readTags(inner); if (!g) return all; tags.push(...g); return ''; });
  let parts;
  if (t.includes('\t')) parts = splitRow(t, '\t'); else if (/\s[|]\s|\|/.test(t)) parts = splitRow(t, '|'); else if (/^"|,\s*"/.test(t)) parts = splitRow(t, ',');
  else if (/\s[–—-]\s/.test(t)) parts = t.split(/\s[–—-]\s/); else if (t.includes(';')) parts = splitRow(t, ';'); else if (/:\s/.test(t)) parts = [t.slice(0, t.indexOf(':')), t.slice(t.indexOf(':') + 1)]; else parts = splitRow(t, ',');
  parts = parts.map(x => x.trim().replace(/[\s.…·_]{2,}$/, '').trim()).filter(Boolean);
  let name = parts[0] || '';
  // short codes typed after the name without brackets: "Lentil soup VG GF"
  for (let g = /\s(V|VG|GF|DF)$/.exec(name); g; g = /\s(V|VG|GF|DF)$/.exec(name)) { tags.push(g[1]); name = name.slice(0, g.index).trim(); }
  return mk(name, parts.slice(1).join(', '), price, TAG_IDS.filter(x => tags.includes(x)));
}

export function parseList(text) {
  const rows = String(text || '').replace(/\r\n?/g, '\n').replace(/\u00a0/g, ' ').split('\n').slice(0, 1200);
  const first = rows.find(r => r.trim()) || '';
  // a table with a heading row
  for (const sep of ['\t', ';', ',']) {
    const head = splitRow(first, sep); const map = {};
    head.forEach((c, i) => { for (const k of Object.keys(COLS)) if (map[k] === undefined && COLS[k].test(c.trim())) map[k] = i; });
    if (map.name !== undefined && Object.keys(map).length >= 2) {
      const secs = [];
      rows.slice(rows.indexOf(first) + 1).filter(r => r.trim()).forEach(r => {
        const c = splitRow(r, sep), g = k => (map[k] === undefined ? '' : c[map[k]] || ''), sn = g('section');
        let s = sn ? secs.find(x => x.name.toLowerCase() === sn.toLowerCase()) : secs[secs.length - 1]; if (!s) { s = mkSec(sn); secs.push(s); }
        if (g('name') || g('price')) s.dishes.push(mk(g('name'), g('desc'), g('price'), readTags(g('tags')) || []));
      });
      return tally(secs);
    }
  }
  // free text
  const read = rows.map(r => {
    const raw = r.trim(); if (!raw) return { blank: true };
    const hash = /^#+\s*/.test(raw), t = raw.replace(/^#+\s*/, '').replace(/^[•*▪‣·-]\s+/, '').replace(/^\d{1,3}[.)]\s+/, '');
    if (hash) return { head: t.replace(/:$/, '') };
    if (ONLY.test(t) && !YEAR.test(t)) return { price: t };
    let mt = TAIL.exec(t); if (mt && (YEAR.test(mt[2].trim()) || !mt[1].trim())) mt = null;
    if (mt) return { text: mt[1], price: mt[2] };
    // dietary labels typed after the price: "Crab cakes, 11 (GF)" or "Crab cakes, 11 GF V"
    const lt = /^(.*\S)\s*[([]([^)\]]+)[)\]]$/.exec(t) || /^(.*\d)\s+((?:VG|GF|DF|V|N|S|H)(?:[\s,/]+(?:VG|GF|DF|V|N|S|H))*)$/.exec(t);
    if (lt && readTags(lt[2])) { const m2 = TAIL.exec(lt[1]); if (m2 && m2[1].trim() && !YEAR.test(m2[2].trim())) return { text: `${m2[1]} (${lt[2]})`, price: m2[2] }; }
    const words = t.split(/\s+/).length, letters = t.replace(/[^A-Za-zÀ-ÿ]/g, '');
    return { plain: t, colon: /:$/.test(t), caps: letters.length > 2 && letters === letters.toUpperCase(), short: words <= 5 && !/[,.;]/.test(t.replace(/:$/, '')), paren: /^\(.*\)$/.test(t), sent: /[.!]$/.test(t) && words > 2, year: YEAR.test(t.split(/\s+/).pop()) };
  });
  const secs = []; let cur = null, last = null, fresh = false;
  // one-line dishes only: a plain short line between two priced lines is a heading, not a description
  const priced = read.filter(r => r.text !== undefined).length, after = read.filter((r, i) => r.plain && i && read[i - 1].text !== undefined).length;
  const lineByLine = priced > 1 && after < priced * .4;
  if (read.filter(r => r.price !== undefined && r.text === undefined).length > 1 && !priced) return tally(stacked(read));
  const nextOf = i => { let j = i + 1; while (j < read.length && read[j].blank) j++; return read[j] || null; };
  const open = name => { cur = mkSec(name); secs.push(cur); last = null; fresh = true; };
  read.forEach((r, i) => {
    if (r.blank) return;
    if (r.head !== undefined) { open(r.head); return; }
    if (r.price !== undefined && r.text === undefined) { if (last && !last.price) last.price = stripSym(r.price); else { if (!cur) open(''); last = mk('', '', r.price); cur.dishes.push(last); } fresh = false; return; }
    if (r.text !== undefined) { if (!cur) open(''); last = dishOf(r.text, r.price); cur.dishes.push(last); fresh = false; return; }
    const prevBlank = i === 0 || read[i - 1].blank, nx = nextOf(i), nextTouches = read[i + 1] && !read[i + 1].blank;
    // a line without a price: a heading, a note, a description, or a dish that has no price yet
    if (r.colon || r.caps || (r.short && !r.year && lineByLine && /^[A-ZÀ-Þ]/.test(r.plain) && nx && nx.text !== undefined) || (r.short && !r.year && prevBlank && nx && (nx.text !== undefined || (nextTouches && nx.price === undefined && !nx.sent && nextOf(i + 1) && nextOf(i + 1).price !== undefined)))) { open(r.plain.replace(/:$/, '')); return; }
    if (fresh && cur && !cur.dishes.length && (r.paren || r.sent)) { cur.note = r.plain.replace(/^\(|\)$/g, ''); return; }
    const g = last && /^[([]?([^)\]]+)[)\]]?$/.exec(r.plain), tg = g && readTags(g[1]); if (tg) { last.tags = TAG_IDS.filter(x => tg.includes(x) || last.tags.includes(x)); return; }
    if (last && !last.desc && !prevBlank && last.name && !r.year) { last.desc = r.paren ? r.plain.slice(1, -1) : r.plain; return; }
    if (!cur) open(''); last = dishOf(r.plain, ''); cur.dishes.push(last); fresh = false;
  });
  return tally(secs.filter(s => s.name || s.dishes.length));
}
// Dishes written over several lines: name, then a description, then the price on its own line.
function stacked(read) {
  const secs = []; let cur = null, buf = []; const sec = n => { cur = mkSec(n); secs.push(cur); };
  const put = price => { if (buf.length > 2) sec(buf.shift().replace(/:$/, '')); if (!cur) sec(''); const d = dishOf(buf[0] || '', price); d.desc = [d.desc, ...buf.slice(1)].filter(Boolean).join(', '); cur.dishes.push(d); buf = []; };
  for (const r of read) {
    if (r.blank) { if (buf.length === 1) { sec(buf[0].replace(/:$/, '')); buf = []; } else if (buf.length) put(''); }
    else if (r.head !== undefined) { if (buf.length) put(''); sec(r.head); } else if (r.price !== undefined) put(r.price); else if (r.colon || (r.caps && !buf.length)) sec(r.plain.replace(/:$/, '')); else buf.push(r.plain);
  }
  if (buf.length) put(''); return secs;
}
function tally(sections) { const d = sections.flatMap(s => s.dishes); return { sections, dishes: d.length, noPrice: d.filter(x => !x.price).length, headings: sections.filter(s => s.name).length }; }

// The list back as text, so it can be kept, emailed or pasted into another menu.
export const menuToText = menu => menu.sections.map(s => [`# ${s.name || 'Menu'}`, s.note ? `(${s.note})` : '', ...s.dishes.map(d => { const q = v => (/[,"]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v); return [q(d.name), d.desc ? q(d.desc) : ''].filter(Boolean).join(', ') + (d.tags.length ? ` (${d.tags.join(', ')})` : '') + (d.price ? `, ${d.price}` : ''); })].filter(Boolean).join('\n')).join('\n\n');

// ------------------------------------------------------------------ sample menus (fictional places)
// m(name, tagline, footer, [ ['Section', 'note', 'Dish|description|price|V GF', ...] ], extra)
export const ALLERGY = 'Please tell us about any allergies before you order. Our kitchen handles nuts, gluten, dairy, eggs, fish and shellfish.';
export function m(name, tagline, footer, secs, extra = {}) {
  return cleanMenu({ name, tagline, footer, allergy: ALLERGY, cur: '$', style: 'asis', ...extra,
    sections: secs.map((s, i) => ({ id: 's' + i, name: s[0], note: s[1], dishes: s.slice(2).map((d, j) => { const [n, desc, price, tags] = d.split('|'); return { id: `s${i}d${j}`, name: n, desc, price, tags: tags ? tags.split(' ') : [] }; }) })) });
}
export const BLANK_MENU = () => cleanMenu({ name: '', allergy: ALLERGY, sections: [{ name: '', dishes: [{}] }] });
