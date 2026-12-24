// Combination engine: exact count first, then the combinations one slice at a time.
export const CAP = 200000, SCAN = 3000000;
export const listItems = t => { const s = new Set(); for (const x of String(t).split(/\r?\n/)) { const v = x.replace(/\s+/g, ' ').trim(); if (v) s.add(v); } return [...s]; };
const fact = n => (n < 2 ? 1 : n * fact(n - 1));
// lists: [{ items, optional }] ; empty lists are ignored
const usable = lists => lists.filter(l => l.items.length);
function subsets(lists) { // which lists take part: all of them first, then with optional ones left out
  let out = [[]]; lists.forEach((l, i) => { out = out.flatMap(s => (l.optional ? [[...s, i], s] : [[...s, i]])); }); return out.filter(s => s.length).sort((a, b) => b.length - a.length);
}
export function count(lists, any) { const u = usable(lists); return subsets(u).reduce((a, s) => a + (any ? fact(s.length) : 1) * s.reduce((p, i) => p * u[i].items.length, 1), 0); }
function* orders(a) { if (a.length < 2) { yield a; return; } for (let i = 0; i < a.length; i++) for (const r of orders([...a.slice(0, i), ...a.slice(i + 1)])) yield [a[i], ...r]; }
export function* combos(lists, any) {
  const u = usable(lists);
  for (const s of subsets(u)) for (const o of any ? orders(s) : [s]) { const idx = o.map(() => 0), L = o.map(i => u[i].items); for (;;) { yield idx.map((x, i) => L[i][x]); let p = idx.length - 1; while (p >= 0 && ++idx[p] === L[p].length) idx[p--] = 0; if (p < 0) break; } }
}
export const slugOf = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/&/g, ' and ').replace(/['\u2019]/g, '').replace(/ß/g, 'ss').replace(/ø/g, 'o').replace(/æ/g, 'ae').replace(/ł/g, 'l').replace(/[^\p{L}\p{M}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '').normalize('NFC');
const BAD = /[,!@%^()={};~`<>?\\|*[\]"]/g;
export const adText = t => t.replace(BAD, ' ').replace(/\s+/g, ' ').trim();
const lower = t => t.toLowerCase();
// o: { any, sep, prefix, suffix, lower, minW, maxW, maxC, noRepeat, sameWords, without }
export function job(lists, o) {
  const it = combos(lists, o.any), seen = new Set(), out = [], st = { made: 0, dup: 0, order: 0, filtered: 0, repeat: 0, capped: false, done: false }, bad = listItems(o.without || '').map(lower), sep = o.sep ?? ' ', pre = o.prefix || '', suf = o.suffix || '';
  return { out, st, step(n) {
    for (let k = 0; k < n; k++) {
      const r = it.next(); if (r.done) { st.done = true; return true; } if (out.length >= CAP || st.made >= SCAN) { st.capped = true; st.done = true; return true; } st.made++;
      let t = pre + r.value.join(sep) + suf; t = t.replace(/\s+/g, ' ').trim(); if (o.lower) t = lower(t); const l = lower(t), w = l.split(/[\s]+/);
      if (o.noRepeat) { const ws = l.split(/[^\p{L}\p{M}\p{N}']+/u).filter(Boolean); if (new Set(ws).size < ws.length) { st.repeat++; continue; } }
      if ((o.minW && w.length < o.minW) || (o.maxW && w.length > o.maxW) || (o.maxC && [...t].length > o.maxC) || bad.some(b => l.includes(b))) { st.filtered++; continue; }
      if (seen.has(l)) { st.dup++; continue; } if (o.sameWords) { const key = '\u0001' + l.split(/[^\p{L}\p{M}\p{N}']+/u).filter(Boolean).sort().join(' '); if (seen.has(key)) { st.order++; continue; } seen.add(key); } seen.add(l); out.push(t);
    } return false;
  } };
}
const WRAP = { broad: t => t, phrase: t => `"${t}"`, exact: t => `[${t}]` };
// how: plain | ads | slug ; types: ['broad','phrase','exact'] ; negative ; editor (dash before negatives)
export function format(list, { how, types = ['broad'], negative, editor, base = '' }) {
  if (how === 'slug') { const s = new Set(); for (const t of list) { const x = slugOf(t); if (x) s.add(base + x); } return { lines: [...s], cut: 0, cleaned: 0 }; }
  if (how !== 'ads') return { lines: list, cut: 0, cleaned: 0 };
  const lines = [], rows = [], s = new Set(); let cut = 0, cleaned = 0;
  for (const t of list) { const x = adText(t); if (x !== t) cleaned++; if (!x || s.has(lower(x))) continue; if ([...x].length > 80 || x.split(' ').length > 10) { cut++; continue; } s.add(lower(x)); for (const m of types) { lines.push((negative && editor ? '-' : '') + WRAP[m](x)); rows.push([x, (negative ? 'Negative ' : '') + (negative ? m : m[0].toUpperCase() + m.slice(1))]); } }
  return { lines, rows, cut, cleaned };
}
