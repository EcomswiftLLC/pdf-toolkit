// Groups keywords by shared wording or by shared result addresses. Self-contained; runs in the page or in a Worker.
export function clusterCore(T) {
  const MAX = 20000, isUrl = v => /^(https?:\/\/|www\.)\S+$/i.test(v) || /^[a-z0-9-]+(\.[a-z0-9-]+)+\/\S*$/i.test(v);
  const PAT = { kw: /^(.*\b)?(keywords?|quer(y|ies)|search terms?|top queries|phrase|suchbegriff|palabras? clave|mots?[- ]cl[eé]s?|parola chiave|palavra)/i, vol: /volume|searches|\bvol\b|\bsv\b|impressions|suchvolumen|volumen/i, kd: /difficulty|\bkd\b|\bkd ?%|competition \(indexed|dificultad/i, cpc: /\bcpc\b|cost per click|top of page bid \(high/i, url: /\burls?\b|landing|\bpage\b|address|serp|links?$/i };
  function open(text) {
    let rows = T.table(text); if (!rows.length) return { rows: [], head: [], map: {}, headed: false, urls: [] };
    let at = -1, hi = 0; rows.slice(0, 6).forEach((r, i) => { if (!r.some(c => PAT.kw.test(c) && c.length < 40)) return; const v = r.filter(c => c && c.length < 60 && !/^\d/.test(c)).length; if (v > hi) { hi = v; at = i; } }); let headed = at >= 0 && (rows[at].length > 1 || /^(keywords?|quer(y|ies)|search terms?|top queries)$/i.test(rows[at][0]));
    const wide = headed ? rows[at].length : Math.max(...rows.slice(0, 50).map(r => r.length)), head = headed ? rows[at].map((c, i) => c || `Column ${i + 1}`) : Array.from({ length: wide }, (_, i) => `Column ${i + 1}`); rows = headed ? rows.slice(at + 1) : rows;
    const some = rows.slice(0, 200), col = i => some.map(r => r[i] || '').filter(Boolean), share = (i, f) => { const c = col(i); return c.length ? c.filter(f).length / c.length : 0; }, number = v => /^[\d.,\s\u00a0kKmM$\u20ac\u00a3%<>+-]+$/.test(v) && /\d/.test(v);
    const used = new Set(), map = { kw: -1, vol: -1, kd: -1, cpc: -1, url: -1 }, take = (k, i) => { if (i >= 0) { map[k] = i; used.add(i); } };
    if (headed) for (const k of ['kw', 'vol', 'kd', 'cpc']) take(k, head.findIndex((c, i) => !used.has(i) && PAT[k].test(c) && (k === 'kw' ? share(i, number) < 0.8 : share(i, v => number(v) || /[–-]/.test(v)) > 0.5)));
    const urls = head.map((c, i) => i).filter(i => !used.has(i) && share(i, v => isUrl(v.split(/[\s|]+/)[0])) > 0.6);
    if (map.kw < 0) take('kw', head.findIndex((c, i) => !used.has(i) && !urls.includes(i) && share(i, number) < 0.5)); if (map.kw < 0) take('kw', 0);
    if (!headed) { const nums = head.map((c, i) => i).filter(i => !used.has(i) && share(i, number) > 0.8); if (nums.length) take('vol', nums[0]); }
    if (urls.length) map.url = urls.length > 1 ? 'all' : urls[0]; return { rows, head, map, headed, urls };
  }
  const vol = v => { const s = String(v || ''); const m = /^\s*([\d.,]+\s*[kKmM]?)\s*[\u2013\u2014-]\s*[\d.,]+/.exec(s); return T.num(m ? m[1] : s, true); };
  function load(text, map) {
    const f = open(text), m = { ...f.map, ...(map || {}) }, by = new Map(), kws = []; let dup = 0, over = 0, blank = 0;
    const ucols = m.url === 'all' ? f.urls : m.url >= 0 ? [m.url] : [];
    for (const r of f.rows) {
      const k = T.norm(r[m.kw] || '').replace(/^[["+]+|[\]"]+$/g, '').replace(/\s+/g, ' ').trim(); if (!k || !/[\p{L}\p{N}]/u.test(k) || k.length > 200) { blank++; continue; }
      const u = ucols.flatMap(i => (r[i] || '').split(/[\s|]+|,(?=https?:)/)).filter(isUrl).map(x => x.replace(/^https?:\/\/(www\.)?/i, '').replace(/[?#].*$/, '').replace(/\/$/, '').toLowerCase());
      let q = by.get(k); const v = m.vol >= 0 ? vol(r[m.vol]) : null, d = m.kd >= 0 ? T.num(r[m.kd]) : null, c = m.cpc >= 0 ? T.num(r[m.cpc]) : null;
      if (q) { if (!u.length || u.every(x => q.u.has(x))) dup++; u.forEach(x => q.u.add(x)); if (v != null && (q.v == null || v > q.v)) q.v = v; if (q.d == null) q.d = d; if (q.c == null) q.c = c; continue; }
      if (kws.length >= MAX) { over++; continue; } q = { k, v, d, c, u: new Set(u) }; by.set(k, q); kws.push(q);
    }
    return { f, m, kws, dup, over, blank };
  }
  // words that say what the searcher wants rather than what the subject is
  const MOD = new Set('best top good great cheap cheapest affordable buy price prices pricing cost costs online sale deal deals discount coupon review reviews rated near nearby me free vs versus how what why when where which who does guide tips ideas make making use using get work works 2020 2021 2022 2023 2024 2025 2026 2027'.split(' '));
  const isLearn = (ws, all) => /^(how|what|why|when|who|can|does|do|is|are|should|will)$/.test(all[0]);
  const LEVEL = { 1: 0.24, 2: 0.36, 3: 0.5, 4: 0.6, 5: 0.76 };
  function group({ text, map, mode, strict, share, brands, lang }, progress) {
    const L = load(text, map), n = L.kws.length, toks = L.kws.map(q => T.tokens(q.k).w), lg = !lang || lang === 'auto' ? T.detect(toks.flat()).lang : lang, stop = T.stopSet(lg), id = new Map(), feats = [], df = []; const say = (d, t) => progress && progress(d, t);
    const useUrl = mode === 'url' && L.kws.some(q => q.u.size);
    for (let i = 0; i < n; i++) {
      const f = new Map(), add = (k, w) => { let x = id.get(k); if (x === undefined) { x = id.size; id.set(k, x); df.push(0); } if (!f.has(x)) { df[x]++; f.set(x, w); } else if (f.get(x) < w) f.set(x, w); };
      if (useUrl) for (const u of L.kws[i].u) add(u, 1);
      else { let ws = toks[i].filter(w => !stop.has(w) || (lg === 'en' && MOD.has(w))); if (!ws.length) ws = toks[i]; const st = ws.map(w => T.stem(w, lg)); st.forEach((s, j) => add(s, MOD.has(ws[j]) ? 0.35 : 1)); if (isLearn(ws, toks[i])) add('#learn', 0.9); const core = st.filter((s, j) => !MOD.has(ws[j])); for (let j = 0; j + 1 < core.length; j++) if (core[j] !== core[j + 1]) add([core[j], core[j + 1]].sort().join('+'), 0.4); }
      feats.push(f);
    }
    // rarer words say more about the subject, so they weigh more
    const idf = df.map(d => (useUrl ? 1 : 0.35 + Math.log(1 + n / d) / Math.log(1 + n))), sum = new Float64Array(n), F = feats.map((f, i) => { const a = [...f].map(([x, w]) => [x, w * idf[x]]); sum[i] = a.reduce((s, y) => s + y[1], 0); return a; });
    const post = id.size ? Array.from({ length: id.size }, () => []) : []; F.forEach((a, i) => a.forEach(([x]) => post[x].push(i)));
    const order = [...Array(n).keys()].sort((a, b) => (L.kws[b].v || 0) - (L.kws[a].v || 0) || F[a].length - F[b].length || L.kws[a].k.length - L.kws[b].k.length || a - b), acc = new Float64Array(n), of = new Int32Array(n).fill(-1), seeds = [], th = useUrl ? 0 : LEVEL[strict] || LEVEL[3], need = Math.max(1, share || 3);
    // Light words alone can never reach the limit, so only the heavy ones look for candidates. That keeps long lists quick.
    F.forEach(a => a.sort((x, y) => y[1] - x[1])); const own = new Float64Array(id.size), mark = new Int32Array(n).fill(-1);
    const scan = i => {
      const hit = [], a = F[i]; let rest = sum[i]; for (const [x, w] of a) own[x] = w;
      for (const [x, w] of a) { if (!useUrl && rest < th * sum[i] - 1e-9) break; rest -= w; const p = post[x]; for (let j = 0; j < p.length; j++) if (mark[p[j]] !== i) { mark[p[j]] = i; hit.push(p[j]); } }
      for (const j of hit) { let t = 0; const f = F[j]; for (let q = 0; q < f.length; q++) { const o = own[f[q][0]]; if (o) t += Math.min(o, f[q][1]); } acc[j] = t; } for (const [x] of a) own[x] = 0; return hit;
    };
    const near = (i, j) => (useUrl ? (acc[j] >= Math.min(need, L.kws[i].u.size, L.kws[j].u.size) - 1e-9 && acc[j] >= Math.min(need, Math.max(L.kws[i].u.size, L.kws[j].u.size)) - 1e-9 ? acc[j] : 0) : (acc[j] / (sum[i] + sum[j] - acc[j])));
    const best = new Float64Array(n); let done = 0;
    for (const i of order) { // a keyword nobody has claimed starts a group; later groups may win a keyword that fits them better
      if (++done % 250 === 0) say(done, n); if (of[i] >= 0) continue; const c = seeds.length; seeds.push(i); of[i] = c; best[i] = 9; if (!F[i].length) continue;
      const hit = scan(i); for (const j of hit) { if (best[j] < 9) { const s = near(i, j); if (s && s >= th && s > best[j] + 1e-9) { of[j] = c; best[j] = s; } } } for (const j of hit) acc[j] = 0;
    }
    say(n, n); const clusters = seeds.map(() => []); for (const i of order) clusters[of[i]].push(i); const bt = (brands || '').split(/[\n,]/).map(x => T.norm(x.trim())).filter(Boolean);
    const kws = L.kws.map(q => ({ k: q.k, v: q.v, d: q.d, c: q.c, u: q.u.size, i: intent(q.k, bt) }));
    return { kws, clusters: clusters.filter(c => c.length), dup: L.dup, over: L.over, blank: L.blank, lang: lg, head: L.f.head, map: L.m, headed: L.f.headed, hasUrl: L.f.urls.length > 0, rows: L.f.rows.length, byUrl: useUrl, sample: L.f.rows.slice(0, 3) };
  }
  // a guess from the words alone
  const RULES = [['local', /\b(near me|nearby|in my area|close to me|open now)\b/], ['nav', /\b(login|log in|sign in|official (site|website)|customer (service|support)|phone number|contact number|app download)\b/], ['compare', /\b(best|top|reviews?|vs|versus|compare|comparison|alternatives?|rated|difference between)\b/], ['buy', /\b(buy|price|prices|pricing|cost|costs|cheap|cheapest|affordable|discount|coupon|promo code|for sale|sale|deals?|order|shop|store|delivery|hire|quote|quotes|rental|rent|wholesale|bulk|subscription|free shipping)\b/], ['learn', /^(how|what|why|when|where|who|which|can|does|do|is|are|should|will)\b|\b(guide|tutorial|tips|ideas|examples?|meaning|definition|diy|recipe|learn|template|checklist|benefits|symptoms|causes)\b/]];
  function intent(k, brands) { if (/^(how much|how many .* cost)/.test(k)) return 'buy'; if (/^(how|what|why|when|who|can|does|do|is|are|should|will)\b/.test(k) && !/\bnear me\b/.test(k)) return 'learn'; if (brands.some(b => (' ' + k + ' ').includes(' ' + b + ' '))) return 'nav'; for (const [t, re] of RULES) if (re.test(k)) return t; return ''; }
  return { open: (t, m) => { const f = open(t); return { head: f.head, map: f.map, headed: f.headed, rows: f.rows.length }; }, group };
}
// intent of a whole cluster: the kind that holds most of the searches, or of the keywords when there are no volumes
export function clusterIntent(kws, items) { const t = {}; let all = 0; const vols = items.some(i => kws[i].v); for (const i of items) { const w = vols ? kws[i].v || 0 : 1; all += w; const k = kws[i].i || 'none'; t[k] = (t[k] || 0) + w; } const s = Object.entries(t).filter(x => x[0] !== 'none' && x[1] > 0).sort((a, b) => b[1] - a[1]); if (!s.length || s[0][1] < all * 0.15) return { i: '', mixed: false }; return { i: s[0][0], mixed: s.length > 1 && s[1][1] > s[0][1] * 0.6 }; }
export const INTENT = { learn: ['Wants to learn', 'Guide or how-to article'], compare: ['Comparing options', 'Comparison or best-of page'], buy: ['Ready to buy', 'Product, category or service page'], local: ['Looking nearby', 'Location page'], nav: ['Looking for a brand', 'Brand or help page'], '': ['Not clear from the words', 'Check the results page first'] };
