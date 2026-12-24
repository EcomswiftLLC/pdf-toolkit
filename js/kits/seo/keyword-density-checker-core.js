// Phrase counter. Self-contained: receives the language helpers, runs in the page or in a Worker.
export function densityCore(T) {
  const N = 4; let S = null;
  const keyer = o => (o.group === 'forms' ? w => T.stem(w, o.lang) : o.group === 'plural' ? w => T.plural(w, o.lang) : w => w);
  // counts phrases of 1 to 4 words that do not cross punctuation; a longer phrase is only tried where its parts were frequent enough
  function grams(tok, keyOf, vocab, min) {
    const n = tok.w.length, ids = new Int32Array(n), cache = new Map();
    for (let i = 0; i < n; i++) { const w = tok.w[i]; let id = cache.get(w); if (id === undefined) { const k = keyOf(w); id = vocab.map.get(k); if (id === undefined) { id = vocab.list.length; vocab.map.set(k, id); vocab.list.push(k); } cache.set(w, id); } ids[i] = id; }
    const at = [null], count = [null], first = [null]; let pre = null, pc = null;
    for (let g = 1; g <= N; g++) {
      const a = new Int32Array(n).fill(-1), c = [], f = [], map = new Map(), last = n - g;
      for (let i = 0; i <= last; i++) {
        let key; if (g === 1) key = ids[i]; else { if (tok.b[i + g - 1]) continue; const p = pre[i], q = pre[i + 1]; if (p < 0 || q < 0 || pc[p] < min || pc[q] < min) continue; key = p * 4194304 + ids[i + g - 1]; }
        let id = map.get(key); if (id === undefined) { id = c.length; map.set(key, id); c.push(0); f.push(i); } a[i] = id; c[id]++;
      }
      at.push(a); count.push(c); first.push(f); pre = a; pc = c;
    }
    return { ids, at, count, first, n };
  }
  const phraseKey = (G, vocab, g, i) => { let k = vocab.list[G.ids[i]]; for (let j = 1; j < g; j++) k += ' ' + vocab.list[G.ids[i + j]]; return k; };
  const zoneFlags = (tok, ranges) => { const f = new Uint8Array(tok.w.length); let i = 0; const r = [...ranges].sort((a, b) => a[0] - b[0]); for (const [s, e, bit] of r) { while (i > 0 && tok.s[i - 1] >= s) i--; while (i < tok.w.length && tok.e[i] <= s) i++; for (let j = i; j < tok.w.length && tok.s[j] < e; j++) f[j] |= bit; } return f; };
  function analyze({ text, ranges = [], zones = {}, other = '', targets = '', opt }) {
    const tok = T.tokens(text), det = T.detect(tok.w), lang = opt.lang === 'auto' ? det.lang : opt.lang, o = { ...opt, lang }, keyOf = keyer(o), words = tok.w.length;
    const min = opt.min || 1, vocab = { map: new Map(), list: [] }, G = grams(tok, keyOf, vocab, min);
    const stop = opt.stop ? new Set(T.stopSet(lang)) : new Set(); for (const w of T.tokens(opt.custom || '').w) stop.add(w);
    const flags = zoneFlags(tok, ranges); S = { tok, G, vocab, text };
    // where else: the same phrases in the title, description, alt text and address
    const Z = {}; for (const z in zones) { const t = T.tokens(zones[z]), m = new Map(); const k = t.w.map(keyOf); for (let g = 1; g <= N; g++) for (let i = 0; i + g <= k.length; i++) { let ok = true; for (let j = 1; j < g; j++) if (t.b[i + j]) ok = false; if (ok) { const key = k.slice(i, i + g).join(' '); m.set(key, (m.get(key) || 0) + 1); } } Z[z] = m; }
    const rows = {}, totals = {}, uniq = new Set(tok.w).size, BINS = 40;
    for (let g = 1; g <= N; g++) {
      const c = G.count[g], f = G.first[g], pick = [];
      for (let id = 0; id < c.length; id++) { if (c[id] < min) continue; const i = f[id], a = tok.w[i], z = tok.w[i + g - 1]; if (stop.has(a) || stop.has(z)) continue; if (g === 1 && [...a].length < (opt.minLen || 1)) continue; pick.push(id); }
      totals[g] = pick.length; pick.sort((x, y) => c[y] - c[x] || f[x] - f[y]); const top = pick.slice(0, 2000), info = new Map(top.map(id => [id, { forms: new Map(), h1: 0, h: 0, a: 0, bins: new Set(), pos: [] }])), at = G.at[g];
      for (let i = 0; i < at.length; i++) { const r = info.get(at[i]); if (!r) continue; const form = tok.w.slice(i, i + g).join(' '); r.forms.set(form, (r.forms.get(form) || 0) + 1); let fl = flags[i]; for (let j = 1; j < g; j++) fl &= flags[i + j]; if (fl & 1) r.h1++; if (fl & 2) r.h++; if (fl & 4) r.a++; r.bins.add(Math.min(BINS - 1, Math.floor(i / words * BINS))); r.pos.push(i); }
      rows[g] = top.map(id => {
        const r = info.get(id), key = phraseKey(G, vocab, g, f[id]), forms = [...r.forms].sort((x, y) => y[1] - x[1]), n = c[id]; let clump = false; for (let i = 3; i < r.pos.length; i++) if (r.pos[i] - r.pos[i - 3] <= 60) clump = true;
        const often = words >= 100 && (g === 1 ? n >= 8 && n / words > 0.05 : n >= 6 && words / n < 40);
        const z = { h1: r.h1, h: r.h, link: r.a }; for (const k in Z) z[k] = Z[k].get(key) || 0;
        return { id, n: g, p: forms[0][0], forms: forms.length > 1 ? forms.slice(0, 6) : null, c: n, d: n / words * 100, z, bins: [...r.bins], rep: often ? 'often' : clump && g > 1 && words >= 100 ? 'close' : '' };
      });
    }
    const sent = T.sentences(text), out = { words, uniq, chars: [...text.replace(/\s+/g, ' ').trim()].length, sentences: sent.length, lang, detected: det, rows, totals };
    out.targets = targets.split('\n').map(x => x.trim()).filter(Boolean).slice(0, 200).map(t => target(t, tok, keyer({ ...o, group: 'forms' }), sent, flags, zones));
    if (other.trim()) out.gap = gap(other, tok, keyOf, stop, min, o);
    return out;
  }
  function target(t, tok, keyOf, sent, flags, zones) {
    const q = T.tokens(t).w, k = q.map(keyOf), n = q.length; if (!n) return { t, state: 'missing', exact: 0, form: 0, miss: [], where: [] };
    const run = (tk, f) => { const has = { exact: 0, form: 0, fl: 0 }; const keys = tk.w.map(keyOf); for (let i = 0; i + n <= keys.length; i++) { let e = true, m = true; for (let j = 0; j < n; j++) { if (j && tk.b[i + j]) { m = false; break; } if (keys[i + j] !== k[j]) { m = false; break; } if (tk.w[i + j] !== q[j]) e = false; } if (m) { if (e) has.exact++; else has.form++; if (f) { let x = 7; for (let j = 0; j < n; j++) x &= f[i + j]; has.fl |= x; } } } return { has, keys }; };
    const b = run(tok, flags), where = []; for (const z of ['title', 'desc']) if (zones[z]) { const r = run(T.tokens(zones[z])).has; if (r.exact + r.form) where.push(z); }
    if (b.has.fl & 1) where.push('h1'); if (b.has.fl & 2) where.push('h'); if (b.has.fl & 4) where.push('link'); for (const z of ['alt', 'url']) if (zones[z]) { const r = run(T.tokens(zones[z])).has; if (r.exact + r.form) where.push(z); }
    const all = new Set(b.keys), miss = q.filter((w, i) => !all.has(k[i])); let near = 0;
    if (!miss.length && n > 1) { let i = 0; for (const [s, e] of sent) { const set = new Set(); while (i < tok.w.length && tok.s[i] < e) { if (tok.s[i] >= s) set.add(b.keys[i]); i++; } if (k.every(x => set.has(x))) near++; } }
    const state = b.has.exact ? 'exact' : b.has.form ? 'form' : !miss.length ? 'partial' : miss.length < n ? 'some' : 'missing';
    return { t, state, exact: b.has.exact, form: b.has.form, near, miss, where };
  }
  function gap(other, tok, keyOf, stop, min, o) {
    const t2 = T.tokens(other), low = Math.max(tok.w.length, t2.w.length) < 60000 ? 1 : min, maps = [tok, t2].map(t => { const v = { map: new Map(), list: [] }, G = grams(t, keyOf, v, low), m = new Map(); for (let g = 1; g <= 3; g++) for (let id = 0; id < G.count[g].length; id++) { const i = G.first[g][id]; if (stop.has(t.w[i]) || stop.has(t.w[i + g - 1]) || (g === 1 && [...t.w[i]].length < (o.minLen || 1))) continue; m.set(phraseKey(G, v, g, i), { p: t.w.slice(i, i + g).join(' '), g, c: G.count[g][id] }); } return m; });
    const rows = [], need = Math.max(2, min), a = Math.max(1, tok.w.length), b = Math.max(1, t2.w.length);
    for (const [k, y] of maps[1]) { const x = maps[0].get(k), c = x ? x.c : 0; if (y.c >= need || c >= need) rows.push({ p: y.p, n: y.g, a: c, b: y.c, ra: c / a * 1000, rb: y.c / b * 1000 }); }
    for (const [k, x] of maps[0]) if (x.c >= need && !maps[1].has(k)) rows.push({ p: x.p, n: x.g, a: x.c, b: 0, ra: x.c / a * 1000, rb: 0 });
    for (const r of rows) r.s = r.a ? (r.b ? 'both' : 'yours') : 'other'; rows.sort((x, y) => (y.rb - y.ra) - (x.rb - x.ra)); return { rows: rows.slice(0, 5000), words: t2.w.length, total: rows.length };
  }
  // positions of one phrase, for the marked text
  function find(n, id) { if (!S) return []; const at = S.G.at[n], out = []; for (let i = 0; i < at.length && out.length < 5000; i++) if (at[i] === id) out.push([S.tok.s[i], S.tok.e[i + n - 1]]); return out; }
  return { analyze, find };
}
