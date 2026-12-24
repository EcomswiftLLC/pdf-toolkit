// Language helpers shared by the SEO tools. textCore runs in the page or in a Worker, so it must stay self-contained.
export function textCore() {
  const STOP = {
    en: "a about above after again against all also am an and any are aren't as at be because been before being below between both but by can can't cannot could couldn't did didn't do does doesn't doing don't down during each few for from further had has have having he her here hers him his how i i'm i've if in into is isn't it it's its itself just let's me more most my no nor not now of off on once only or other our ours out over own same she should so some such than that that's the their theirs them then there there's these they they're this those through to too under until up us very was wasn't we we're we've were what when where which while who whom why will with won't would you you're you've your yours",
    es: 'a al algo algunos ante antes aquel aquella como con contra cual cuando de del desde donde dos el ella ellas ellos en entre era es esa ese eso esta está este esto estos estas están fue ha han hasta hay la las le les lo los más me mi mis mucho muy nada ni no nos nosotros o otra otro otros para pero poco por porque que qué quien se sea ser si sí sin sobre son su sus también tan tanto te tiene todo todos tu tus un una uno unos unas y ya yo',
    fr: "a à ai alors au aucun aussi autre aux avec avoir c'est ce ces cet cette comme dans de des donc dont du elle elles en encore est et été être eu fait il ils j'ai je l la le les leur leurs lui ma mais me même mes moi mon ne nos notre nous on ont ou où par pas peu peut plus pour qu'il que qui s'il sa sans se sera ses si son sont sous sur ta te tes toi ton tous tout toute toutes très tu un une vos votre vous y",
    de: 'aber alle allem allen aller alles als also am an ander andere auch auf aus bei beim bin bis bist da damit dann das dass dein deine dem den der des die dies diese dieser dieses doch dort du durch ein eine einem einen einer eines er es etwas euch euer für hab habe haben hat hatte hier ich ihm ihn ihnen ihr ihre im in ins ist ja jede jeder jedes jetzt kann kein keine man mehr mein meine mich mir mit muss nach nicht noch nur ob oder ohne schon sehr sein seine sich sie sind so über um und uns unser unter vom von vor war was weil welche wenn wer werden wie wieder wir wird wo zu zum zur zwischen',
    it: "a ad al alla alle allo anche avere aveva c'è che chi ci come con contro cui da dal dalla dalle degli dei del della delle dello di dove e è ed era essere fra gli ha hai hanno ho i il in io la le lei li lo loro lui ma mi mia mio molto ne nei nel nella nelle no noi non nostro o ogni per perché più poi quale quando quella quello questa queste questi questo se sei senza si sia sono sta su sua sue sul sulla suo tra tu tutti tutto un una uno vi voi",
    pt: 'a ao aos as às até com como da das de dela dele deles depois do dos e é ela elas ele eles em entre era essa esse esta está este eu foi há isso isto já lhe mais mas me mesmo meu minha muito na nas não nem no nos nós nossa nosso num numa o os ou para pela pelas pelo pelos por porque qual quando que quem se sem ser será seu seus só sua suas também te tem têm tenho ter teu todos tu tudo um uma você vocês',
    nl: 'aan al alles als altijd andere ben bij daar dan dat de der deze die dit doch doen door dus een en er ge geen haar had heb hebben heeft hem het hier hij hoe hun iemand iets ik in is ja je jij jouw kan kon maar me meer men met mij mijn moet na naar niet niets nog nu of om omdat ons onze ook op over reeds te tegen toch toen tot u uit uw van veel voor want waren was wat we wel werd wezen wie wij wil worden zal ze zei zelf zich zij zijn zo zonder zou',
    sv: 'alla att av bara blev bli blir de dem den denna deras dess det detta dig din dina ditt du där då efter ej eller en er ett från för ha hade han hans har henne hennes hon honom hur här i icke ingen inom inte jag ju kan kunde man med mellan men mig min mina mitt mot mycket ni nu när någon något några och om oss på samma sedan sig sin sina sitt skulle som så till under upp ut utan vad var vara varför varje vem vi vid vilken är',
  };
  const sets = {}, stopSet = l => (sets[l] ||= new Set((STOP[l] || '').split(' ').filter(Boolean)));
  const NOSPACE = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}\p{Script=Lao}\p{Script=Khmer}\p{Script=Myanmar}]/u;
  const WORD = /[\p{L}\p{N}][\p{L}\p{M}\p{N}]*(?:(?:['\u2019\u2011-]|[.,](?=\p{N}))[\p{L}\p{N}][\p{L}\p{M}\p{N}]*)*/gu;
  const BREAK = /[.!?;:,()[\]{}\n\r"\u201c\u201d\u00ab\u00bb\u2022\u2013\u2014|/\u2026\u3001\u3002\uff0c\uff01\uff1f]/;
  const norm = w => w.normalize('NFC').toLowerCase().replace(/[\u2019\u2018]/g, "'").replace(/\u2011/g, '-');
  // -> parallel arrays: w words in lower case, s and e positions, b true when punctuation or a line break comes before
  function tokens(text) {
    const w = [], s = [], e = [], b = []; let last = 0;
    const add = (t, i) => { b.push(!w.length || BREAK.test(text.slice(last, i))); w.push(norm(t)); s.push(i); last = i + t.length; e.push(last); };
    if (NOSPACE.test(text) && typeof Intl !== 'undefined' && Intl.Segmenter) { for (const g of new Intl.Segmenter(undefined, { granularity: 'word' }).segment(text)) if (g.isWordLike) add(g.segment, g.index); }
    else for (const m of text.matchAll(WORD)) add(m[0], m.index);
    return { w, s, e, b };
  }
  const KEEP = new Set("news lens gas bus plus yes this his its is was as us thus species series always perhaps means christmas texas paris besides sometimes whereas canvas atlas bias pancreas tennis basis analysis crisis iris chess jeans pants evening during nothing something anything everything wedding clothing ceiling morning hundred need seed feed speed bed embed red shed sled bleed breed greed weed reed indeed exceed proceed succeed king ring sing thing wing bring spring string swing sibling pudding sterling darling interesting".split(' '));
  const IRR = { women: 'woman', men: 'man', children: 'child', people: 'person', feet: 'foot', teeth: 'tooth', mice: 'mouse', geese: 'goose', knives: 'knife', wives: 'wife', lives: 'life', leaves: 'leaf', shelves: 'shelf', loaves: 'loaf', halves: 'half', wolves: 'wolf', scarves: 'scarf', womens: 'woman', mens: 'man', childrens: 'child', kids: 'kid' };
  function plural(w, lang) {
    w = w.replace(/'s?$/, ''); if (w.length < 4 && lang !== 'en') return w;
    if (lang === 'en') { if (IRR[w]) return IRR[w]; if (w.length < 4 || KEEP.has(w) || !/s$/.test(w) || /(ss|us|is|\d)s?$/.test(w) && !/(sses|uses|ises)$/.test(w)) return w; if (/ies$/.test(w) && w.length > 4) return w.slice(0, -3) + 'y'; if (/(ss|sh|ch|x|zz)es$/.test(w)) return w.slice(0, -2); if (/oes$/.test(w) && w.length > 5) return w.slice(0, -2); return w.slice(0, -1); }
    if (lang === 'es' || lang === 'pt') { if (lang === 'pt' && /ões$/.test(w)) return w.slice(0, -3) + 'ão'; if (/ces$/.test(w)) return w.slice(0, -3) + 'z'; if (/[lnrdj]es$/.test(w)) return w.slice(0, -2); return /[aeoáéó]s$/.test(w) ? w.slice(0, -1) : w; }
    if (lang === 'fr') return /(eau|eu)x$/.test(w) || /[^s]s$/.test(w) ? w.slice(0, -1) : w;
    return w;
  }
  // English word forms: plural, -ing, -ed, then a shared ending so that bake, bakes, baked and baking meet
  function stem(w, lang) {
    if (w === 'used' || w === 'using') return 'use'; w = plural(w, lang); if (lang !== 'en' || w.length < 4 || KEEP.has(w)) return w;
    const m = /^(.{2,}?)(ing|ed)$/.exec(w); let t = w;
    if (m && /[aeiouy]/.test(m[1]) && m[1].length > 2) { t = m[1]; if (/([bdfgklmnprt])\1$/.test(t) && !/(ll|ff)$/.test(t)) t = t.slice(0, -1); }
    if (/i$/.test(t)) t = t.slice(0, -1) + 'y'; return t.length > 3 && /[^aeiou]e$/.test(t) ? t.slice(0, -1) : t;
  }
  function detect(words) { const n = Math.min(words.length, 4000); let best = 'en', top = 0; if (!n) return { lang: 'en', share: 0 }; const share = {}; for (const l in STOP) { const st = stopSet(l); let c = 0; for (let i = 0; i < n; i++) if (st.has(words[i])) c++; share[l] = c / n; if (c > top) { top = c; best = l; } } return { lang: best, share: top / n, en: share.en }; }
  const ABBR = new Set('mr mrs ms dr prof sr jr st vs inc ltd co corp e.g i.e eg ie fig approx dept est vol a.m p.m cf ca mt gen col lt sgt capt rev hon no etc jan feb mar apr jun jul aug sep sept oct nov dec u.s u.k'.split(' '));
  // sentences as [start, end, ended with a mark]. A line break ends a sentence unless the next line goes on in lower case.
  function sentences(text) {
    const out = [], re = /[.!?\u2026]+["'\u201d\u2019)\]]*(?=\s|$)|[\u3002\uff01\uff1f]+|\n+/g; let a = 0, m;
    const add = (z, mark) => { const t = text.slice(a, z), l = t.search(/\S/); if (l >= 0 && /[\p{L}\p{N}]/u.test(t)) out.push([a + l, a + t.trimEnd().length, mark]); a = z; };
    while ((m = re.exec(text))) {
      const z = m.index + m[0].length;
      if (m[0][0] === '\n') { const nx = /^[ \t]*(\S)/.exec(text.slice(z, z + 40)); if (m[0].length === 1 && nx && /\p{Ll}/u.test(nx[1]) && z - a > 1) continue; add(z, false); continue; }
      if (m[0] === '.') { const tok = /(\S+)$/.exec(text.slice(Math.max(a, m.index - 20), m.index)); const t = tok ? tok[1].replace(/^[("'\u201c]+/, '') : ''; const next = /^\s+(\S)/.exec(text.slice(z, z + 6)); if (/^\d+$/.test(t) && !text.slice(a, m.index - t.length).trim()) continue; if (/^\p{Lu}$/u.test(t) && t !== 'I') continue; const lo = t.toLowerCase(); if (ABBR.has(lo) && !(/^(no|etc|inc|ltd|co|corp|a\.m|p\.m|u\.s|u\.k|st|mar)$/.test(lo) && (!next || /\p{Lu}/u.test(next[1])))) continue; if (next && /\p{Ll}/u.test(next[1])) continue; }
      add(z, true);
    }
    add(text.length, false); return out;
  }
  // delimited text -> rows; the separator is found from the first lines, outside quotes
  function table(text, delim) {
    let s = String(text).replace(/^\ufeff/, ''); const sep = /^sep=(.)\r?\n/i.exec(s); if (sep) { delim = sep[1]; s = s.slice(sep[0].length); }
    if (!delim) { const lines = []; let q = false, c = {}; for (let i = 0; i < s.length && lines.length < 12; i++) { const ch = s[i]; if (ch === '"') q = !q; else if (!q && ch === '\n') { lines.push(c); c = {}; } else if (!q && (ch === ',' || ch === ';' || ch === '\t' || ch === '|')) c[ch] = (c[ch] || 0) + 1; } if (Object.keys(c).length) lines.push(c); let best = 0; delim = ','; for (const d of ['\t', ';', ',', '|']) { const v = lines.filter(l => l[d]).length + (lines[0] && lines[0][d] ? lines.filter(l => l[d] === lines[0][d]).length : 0); if (v > best) { best = v; delim = d; } } }
    const rows = []; let row = [], cell = '', q = false;
    for (let i = 0; i < s.length; i++) { const c = s[i]; if (q) { if (c === '"') { if (s[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; } else if (c === '"' && !cell.trim()) { q = true; cell = ''; } else if (c === delim) { row.push(cell.trim()); cell = ''; } else if (c === '\n' || c === '\r') { if (c === '\r' && s[i + 1] === '\n') i++; row.push(cell.trim()); if (row.some(Boolean)) rows.push(row); row = []; cell = ''; } else cell += c; }
    row.push(cell.trim()); if (row.some(Boolean)) rows.push(row); return rows;
  }
  // whole: the column holds counts, so every separator is a thousands mark
  function num(v, whole) {
    let t = String(v ?? '').replace(/[\s\u00a0\u202f'\u2019%$\u20ac\u00a3]/g, ''); if (!t || !/\d/.test(t)) return null; const neg = /^[-\u2212(]/.test(t), mul = /k$/i.test(t) ? 1e3 : /m$/i.test(t) ? 1e6 : 1; t = t.replace(/[^\d.,]/g, '');
    if (whole && mul === 1) { if (!/^\d+[.,]0{1,2}$/.test(t) && !/^\d+[.,]\d{1,2}$/.test(t)) t = t.replace(/[.,]/g, ''); else t = t.replace(',', '.'); } else { const i = Math.max(t.lastIndexOf('.'), t.lastIndexOf(',')); if (i >= 0) { const sepr = t[i], many = t.split(sepr).length > 2; t = many ? t.replace(/[.,]/g, '') : t.slice(0, i).replace(/[.,]/g, '') + '.' + t.slice(i + 1); } }
    const n = parseFloat(t) * mul; return Number.isFinite(n) ? (neg ? -n : n) : null;
  }
  return { stopSet, langs: Object.keys(STOP), tokens, norm, plural, stem, detect, sentences, table, num, NOSPACE };
}
export const LANGS = { en: 'English', es: 'Spanish', fr: 'French', de: 'German', it: 'Italian', pt: 'Portuguese', nl: 'Dutch', sv: 'Swedish' };
