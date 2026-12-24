// Word cloud generator: counts words, fits them together by letter pixels, exports PNG, SVG outlines, PDF and CSV.
import { h, icon, announce, debounce, field, textarea, select, seg, check, range, store, exporter, userError, fileDrop, readImage, readText, parseCSV, num, canvasOf, zipBlob } from './lib.js';
import { registerIcons } from '../../core.js';
import { FONTS, btn, color, contrast, customError, faceOf, history, iconBtn, line, needFace, needFaceFor, pageOf, rng, sizeControls, tabs, watchMini } from './word-cloud-generator-base.js';
import { PALETTES, SAMPLE, STOP } from './word-cloud-generator-data.js';
import { cased, countList, countText, findPhrases } from './word-cloud-generator-words.js';
import { LETTER_FONT, SHAPES, makeBoard, pack, shapePath } from './word-cloud-generator-pack.js';
import { cloudCanvas, cloudFiles, silhouette } from './word-cloud-generator-files.js';

registerIcons({ again: '<path d="M4 7h3c5 0 5 10 10 10h3"/><path d="M4 17h3c1.700 0 2.800-1.100 3.700-2.600M13.300 9.600C14.200 8.100 15.300 7 17 7h3"/><path d="m18 4 3 3-3 3M18 14l3 3-3 3"/>' });
const LIMIT = 1000000;
const BLANK = () => ({ mode: 'text', text: SAMPLE, list: '', lang: 'auto', extra: '', phrases: '', plurals: true, numbers: false, casing: 'asis', min: 1, max: 100, edits: {}, added: [],
  shape: 'page', letter: 'A', own: '', ownLevel: 0, ownFlip: false, margin: 40, angle: 'mix', vert: 30, tilt: 12, angles: '-30, 0, 30', contrast: 60, density: 60, repeat: false, seed: 1, font: 'league-spartan-700-normal.woff',
  pal: 'harbor', colors: PALETTES[0].c, colorBy: 'size', bg: '#ffffff', clear: false, size: 'ig', custom: { w: 1600, h: 1200, u: 'px' }, land: false, long: '4000', tab: 'text' });
const SHAPE_NAMES = [['page', 'Whole page'], ['circle', 'Circle'], ['heart', 'Heart'], ['star', 'Star'], ['cloud', 'Cloud'], ['bubble', 'Speech bubble'], ['tree', 'Tree'], ['letter', 'Letter'], ['own', 'Your own shape']];
const list3 = (a, n = 6) => a.slice(0, n).join(', ') + (a.length > n ? ` and ${a.length - n} more` : '');
const few = (n, one, many) => `${n.toLocaleString('en-US')} ${n === 1 ? one : many || one + 's'}`;

export function mountWordCloud(container, { slug, gate }) {
  let s = store.load(slug, BLANK()), data = { words: [], lang: 'en' }, chosen = [], result = null, doneKey = '', job = null, sil = null, silKey = '', ownPic = null, msgFile = '', fontsFailed = false, stopped = false;
  const words = () => chosen;

  // ---- words
  function count() {
    data = s.mode === 'text' ? countText(s.text, s) : countList(s.list);
    const all = data.words.map(w => { const e = s.edits[w.k] || {}; return { ...w, base: w.n, n: e.n ?? w.n, hide: !!e.hide, c: e.c || '' }; });
    for (const a of s.added) if (!all.some(w => w.k === a.k)) { const e = s.edits[a.k] || {}; all.push({ ...a, base: a.n, n: e.n ?? a.n, hide: !!e.hide, c: e.c || '', own: true }); }
    all.sort((a, b) => b.n - a.n || (a.k < b.k ? -1 : a.k > b.k ? 1 : 0)); data.all = all; chosen = all.filter(w => !w.hide && w.n >= s.min && w.n > 0).slice(0, s.max).map(w => ({ ...w, t: cased(w.t, s.casing) }));
  }
  const page = () => pageOf(s, 36e6);
  function anglesOf() {
    if (s.angle === 'flat') return [0]; if (s.angle === 'mix') return [0, 90]; if (s.angle === 'tilt') return null;
    const a = [...new Set(String(s.angles).split(/[^\d.\-]+/).map(Number).filter(v => Number.isFinite(v) && Math.abs(v) <= 180))].slice(0, 12); return a.length ? a : [0];
  }
  const keyOf = () => { const p = page(); return JSON.stringify([chosen.map(w => [w.t, w.n]), s.shape, s.shape === 'letter' && s.letter, s.shape === 'own' && [s.own.length, s.own.slice(-40), s.ownLevel, s.ownFlip], s.margin, s.angle, s.vert, s.tilt, s.angles, s.contrast, s.density, s.repeat, s.seed, s.font, (p.px[0] / p.px[1]).toFixed(4)]); };

  // ---- colors: changing them never moves a word
  function painter() {
    const n = s.colors.length, own = Object.fromEntries((data.all || []).filter(w => w.c).map(w => [w.k, w.c])), big = result ? Math.max(...result.items.map(p => p.size)) : 1, R = rng(s.seed * 31 + 7), rnd = new Map(), sizes = result ? [...new Set(result.items.filter(p => !p.rep).map(p => p.size))].sort((a, b) => b - a) : []; if (result) for (const p of result.items) rnd.set(p, Math.floor(R() * n));
    const low = sizes[sizes.length - 1], many = result && result.items.filter(p => p.size === low).length > result.items.length * 0.3; // a large group of equally small words shares the last two colors
    const bySize = p => { if (p.rep) return rnd.get(p); if (many && n > 2 && p.size === low) return n - 1 - rnd.get(p) % 2; const r = sizes.indexOf(p.size) / Math.max(1, sizes.length), v = 1 - p.size / big; return Math.min(n - 1, Math.floor((r * 0.5 + v * 0.5) * n * 1.15)); };
    return p => own[result.words[p.i]?.k] || s.colors[s.colorBy === 'one' ? 0 : s.colorBy === 'size' ? bySize(p) : rnd.get(p)] || '#1b2342';
  }

  // ---- stage
  const canvas = canvasOf(10, 10); canvas.className = 'prL-canvas'; canvas.setAttribute('role', 'img'); const empty = h('p', { class: 'prL-empty', hidden: true }), sheet = h('div', { class: 'prL-sheet' }, canvas, empty), bench = h('div', { class: 'prL-bench' }, sheet), mini = canvasOf(10, 10), miniBox = h('div', { class: 'prL-mini', 'aria-hidden': 'true', hidden: true }, mini);
  const bar = h('div', { class: 'prL-prog' }, h('span')), progText = h('span', {}), stopB = btn('Stop', 'x', () => { if (job) { job.token.stop = true; job = null; stopped = true; busy(false); warnings(); announce('Stopped.'); } }), prog = h('div', { class: 'prL-work' }, h('div', { class: 'prL-workin' }, progText, bar), stopB); prog.hidden = true;
  const sum = h('p', { class: 'prL-note', role: 'status' }), warn = h('div', { role: 'status', class: 'prL-warn' }), status = h('p', { class: 'bz-sum', role: 'status' });
  function show() {
    const p = page(), W = p.px[0], H = p.px[1], k = 1000 / Math.max(W, H); canvas.width = Math.round(W * k); canvas.height = Math.round(H * k); sheet.style.setProperty('--r', W / H); sheet.classList.toggle('is-clear', s.clear); const g = canvas.getContext('2d'); g.clearRect(0, 0, canvas.width, canvas.height);
    const none = !chosen.length; empty.hidden = !none; empty.textContent = s.mode === 'text' ? (s.text.trim() ? 'No words are left. Lower the minimum count or keep common words.' : 'Paste some text and the cloud appears here.') : 'Add words, one per line, and the cloud appears here.';
    if (!s.clear) { g.fillStyle = s.bg; g.fillRect(0, 0, canvas.width, canvas.height); } empty.style.color = !s.clear && contrast(s.bg, '#ffffff') > 5 ? '#ffffff' : '#465062';
    if (result && !none) { const [ow, oh] = result.page, z = Math.min(W / ow, H / oh), src = cloudCanvas(result.items, painter(), { px: [ow, oh] }, Math.max(ow, oh) * z * k, null); g.drawImage(src, (canvas.width - src.width) / 2, (canvas.height - src.height) / 2); }
    canvas.setAttribute('aria-label', none ? 'Empty word cloud' : `Word cloud preview. Largest words: ${chosen.slice(0, 8).map(w => w.t).join(', ')}.`); const mk = 176 / Math.max(canvas.width, canvas.height); mini.width = canvas.width * mk; mini.height = canvas.height * mk; mini.getContext('2d').drawImage(canvas, 0, 0, mini.width, mini.height); warnings();
  }
  function warnings() {
    const m = []; if (fontsFailed) m.push('The font did not load. Check your connection and reload the page.');
    if (stopped) m.push('Stopped before the words were arranged. Choose Rearrange to run it again.');
    if (result && !job && chosen.length && result.missing.length && doneKey === keyOf()) m.push(`${few(result.missing.length, 'word')} did not fit: ${list3(result.missing.map(w => w.t))}. Lower the number of words, reduce the size difference, or pick a wider shape.`);
    if (s.mode === 'list' && data.bad && data.bad.length) m.push(`${data.bad.length === 1 ? 'Line' : 'Lines'} ${list3(data.bad)} could not be read. Write one word per line, a comma, then a number above zero.`);
    if (faceOf(s.font) && !job) { // say which words are not in the chosen font, and what that means for the files
      const name = FONTS.find(x => x.v === s.font).t, ls = chosen.map(w => [w.t, line(s.font, w.t)]), alt = ls.filter(x => x[1] && x[1].alt).map(x => x[0]), dev = ls.filter(x => x[1] && !x[1].cmds).map(x => x[0]), one = dev.length === 1;
      if (alt.length) m.push(`${name} lacks some letters in ${list3(alt, 4)}, so ${alt.length === 1 ? 'it is' : 'they are'} set in Liberation Sans.`);
      if (dev.length) m.push(`${name} has no letters for ${list3(dev, 4)}. ${one ? 'This word uses' : 'These words use'} a font from your device. In the SVG and PDF ${one ? 'it is a small picture, not an outline' : 'they are small pictures, not outlines'}.`);
    }
    if (!s.clear) { const b = s.colors.filter(c => contrast(c, s.bg) < 2.2); if (b.length) m.push(`${few(b.length, 'color is', 'colors are')} hard to see on this background. Change the colors or the background.`); }
    if (s.shape === 'own' && !s.own) m.push('Add a picture on the Shape tab to use your own shape. Until then the whole page is used.'); if (s.shape === 'own' && s.own && ownPic && !sil) m.push('No clear shape was found in that picture. Move the light and dark slider, or use a plain silhouette.');
    if (s.shape === 'letter' && faceOf(LETTER_FONT) && !shapePath(s)) m.push('That letter is not available as a shape. Use a Latin letter or a number.');
    const sig = m.join('|'); if (warn.dataset.s !== sig) { warn.dataset.s = sig; warn.replaceChildren(...(m.length ? [h('div', { class: 'alert warn' }, icon('alert'), h('div', {}, m.map(x => h('p', {}, x))))] : [])); }
    const t = !chosen.length ? '' : `${few(result && doneKey === keyOf() ? chosen.length - result.missing.length : chosen.length, 'word')} in the cloud${data.all.length > chosen.length ? `, from ${few(data.all.length, 'different word')}` : ''}.${s.mode === 'text' && s.lang === 'auto' && data.total > 5 ? ` Common ${STOP[data.lang].t} words removed.` : ''}`; if (sum.textContent !== t) sum.textContent = t;
  }
  const busy = on => { prog.hidden = !on; if (!on) bar.firstChild.style.width = '0'; };

  // ---- arranging
  async function arrange() {
    if (job) job.token.stop = true; const key = keyOf(); if (key === doneKey && result) { job = null; busy(false); return true; } if (!chosen.length) { job = null; result = null; doneKey = ''; busy(false); show(); return true; }
    stopped = false; const token = { stop: false }, me = { token, key }; job = me; me.p = (async () => {
      try { await Promise.all([needFaceFor(s.font, chosen.map(w => w.t)), s.shape === 'letter' ? needFace(LETTER_FONT) : null]); fontsFailed = false; } catch (e) { fontsFailed = true; job = null; busy(false); warnings(); return false; } if (token.stop) return false;
      const late = setTimeout(() => { if (job === me) { progText.textContent = 'Arranging words…'; busy(true); } }, 250); mask(); const p = page(), list = chosen, board = makeBoard(s, ...p.px, sil), an = anglesOf(); if (!shapePath(s) && s.shape === 'letter') warnings();
      const o = { contrast: s.contrast, density: s.density, repeat: s.repeat, seed: s.seed, spreadAll: s.shape !== 'page', angle: R => (an === null ? Math.round((R() * 2 - 1) * s.tilt) : s.angle === 'mix' ? (R() < s.vert / 100 ? (R() < 0.5 ? 90 : -90) : 0) : an[Math.floor(R() * an.length)]), others: a => (an === null ? [0] : s.angle === 'mix' ? (s.vert <= 0 ? [] : s.vert >= 100 ? [-a] : a ? [0] : [90]) : an.filter(x => x !== a)) };
      const r = board.area < 400 ? { items: [], missing: list, fill: 0 } : await pack(board, list, t => line(s.font, t, 700), o, (i, n) => { if (job !== me) return; progText.textContent = n ? `Arranging words, ${i} of ${n}…` : `Filling the gaps, ${i} words placed…`; bar.firstChild.style.width = (n ? i / n * 100 : 100) + '%'; }, token);
      clearTimeout(late); if (!r || token.stop) return false; result = { ...r, words: list, page: p.px }; doneKey = key; job = null; busy(false); show(); return true;
    })(); return me.p;
  }
  function mask() { const k = [s.own.length, s.own.slice(-40), s.ownLevel, s.ownFlip].join(); if (s.shape !== 'own' || !ownPic) { if (s.shape === 'own') sil = null; return; } if (k !== silKey) { sil = silhouette(ownPic, s.ownLevel, s.ownFlip); silKey = k; } }
  const later = debounce(arrange, 180); let st = 0; const save = () => { clearTimeout(st); st = setTimeout(() => store.save(slug, s), 250); };
  function changed(what) { const m = container.querySelector('.bz-exportbox .err-t'); if (m) m.textContent = ''; status.textContent = ''; if (what !== 'color') { count(); if (what !== 'layout') tableSoon(); } show(); save(); hist.touch(); if (what !== 'color') later(); }

  const undoB = iconBtn('Undo', 'rotl', () => hist.undo()), redoB = iconBtn('Redo', 'rotr', () => hist.redo());
  const hist = history(() => { const { tab, ...r } = s; return r; }, v => { const pic = v.own !== s.own; s = { ...v, tab: s.tab }; if (pic) loadOwn(); ui.redraw(); count(); show(); save(); later(); announce('Done.'); }, x => { undoB.disabled = !x.undo; redoB.disabled = !x.redo; });

  // ---- tabs
  const sr = (key, label, min, max, step = 1, format, what = 'layout', help) => range({ label, min, max, step, value: s[key], format, help, onInput: v => { s[key] = v; changed(what); } }).el, pc = v => v + '%';
    async function openFile(f) {
    msgFile = ''; try {
      let t = await readText(f, 5); if (/\u0000/.test(t.slice(0, 2000)) || /^(%PDF|PK\u0003)/.test(t)) throw userError('That file is not plain text. Save it as TXT or CSV, or paste the text.'); if (/\uFFFD/.test(t)) t = new TextDecoder('windows-1252').decode(await f.arrayBuffer()); // older files saved without Unicode
      if (/\.(csv|tsv)$/i.test(f.name)) {
        const rows = parseCSV(t), w = Math.max(0, ...rows.map(r => r.length)), body = rows.slice(1), isN = v => /^\s*[\d.,]+\s*$/.test(v || ''), nCol = Array.from({ length: w }, (_, i) => i).find(i => body.length && body.filter(r => isN(r[i])).length > body.length * 0.7), tCol = Array.from({ length: w }, (_, i) => i).find(i => i !== nCol && body.some(r => /\p{L}/u.test(r[i] || '')));
        if (nCol !== undefined && tCol !== undefined) { const src = rows[0] && isN(rows[0][nCol]) ? rows : body; s.mode = 'list'; s.list = src.filter(r => (r[tCol] || '').trim()).map(r => `${r[tCol].trim()}, ${num(r[nCol])}`).join('\n').slice(0, LIMIT); }
        else { s.mode = 'text'; s.text = rows.map(r => r.join(' ')).join('\n').slice(0, LIMIT); }
      } else { const L = t.split(/\r?\n/).filter(x => x.trim()), hit = L.filter(x => /\S\s*[,;:\t]\s*\d[\d.,]*\s*$/.test(x)).length; if (L.length > 2 && hit > L.length * 0.8) { s.mode = 'list'; s.list = t.slice(0, LIMIT); } else { s.mode = 'text'; s.text = t.slice(0, LIMIT); } }
      if (t.length > LIMIT) msgFile = 'Only the first million characters were used.'; s.edits = {}; s.added = []; announce(`${f.name} opened.`);
    } catch (e) { msgFile = e.user ? e.message : 'That file could not be opened. Choose a TXT or CSV file.'; } ui.redraw(); changed();
  }
  const textTab = () => {
    const isT = s.mode === 'text', ta = textarea({ label: isT ? 'Your text' : 'Words and weights', rows: 9, value: isT ? s.text : s.list, maxlength: LIMIT, help: isT ? '' : 'One per line: a word or phrase, a comma, then a number. A bigger number gives a bigger word.', placeholder: isT ? 'Paste or type your text here' : 'coffee, 40\nfresh bread, 28\ngarden, 15', onInput: v => { s[isT ? 'text' : 'list'] = v; typed(); } });
    const phr = textarea({ label: 'Phrases to keep together', rows: 2, value: s.phrases, placeholder: 'olive oil, New York', help: 'Separate phrases with commas or new lines.', onInput: v => { s.phrases = v; typed(); } });
    const find = btn('Find repeated phrases', 'search', () => { const f = findPhrases(s.text, s), have = new Set(s.phrases.split(/[\n,;]+/).map(x => x.trim().toLowerCase())), add = f.filter(x => !have.has(x)); if (add.length) { s.phrases = [s.phrases.trim().replace(/,$/, ''), ...add].filter(Boolean).join(', '); phr.set(s.phrases); changed(); } find.nextSibling.textContent = add.length ? `${few(add.length, 'phrase')} added.` : 'No other two-word phrase appears more than once.'; });
    return [seg({ label: 'What do you have?', value: s.mode, choices: [{ v: 'text', t: 'Text' }, { v: 'list', t: 'Words with numbers' }], onInput: v => { s.mode = v; if (v === 'list' && !s.list) s.list = data.all.slice(0, 40).map(w => `${w.t}, ${w.n}`).join('\n'); ui.redraw(); changed(); ui.el.querySelector(`input[value="${v}"]`).focus(); } }).el, h('div', {}, ta.el, clearText),
      fileDrop({ title: 'Or open a file', hint: 'TXT, or CSV with a word column and a number column.', accept: '.txt,.csv,.tsv,text/plain,text/csv', onFiles: f => openFile(f[0]) }), msgFile ? h('div', { class: 'alert warn', role: 'alert' }, icon('alert'), h('div', {}, h('p', {}, msgFile))) : null,
      ...(isT ? [select({ label: 'Remove common words', value: s.lang, choices: [{ v: 'auto', t: 'Yes, detect the language' }, ...Object.entries(STOP).map(([v, l]) => ({ v, t: l.t })), { v: 'all', t: 'All six languages' }, { v: 'none', t: 'No, keep every word' }], onInput: v => { s.lang = v; changed(); } }).el, field({ label: 'Also remove', value: s.extra, placeholder: 'word, another word', onInput: v => { s.extra = v; typed(); } }).el, phr.el, h('div', { class: 'prL-row' }, find, h('span', { class: 'help', role: 'status' })),
        h('div', { class: 'bz-checks' }, check({ label: 'Count plurals with the singular', value: s.plurals, onInput: v => { s.plurals = v; changed(); } }).el, check({ label: 'Include numbers', value: s.numbers, onInput: v => { s.numbers = v; changed(); } }).el)] : [])];
  };
  const typed = debounce(() => changed(), 220);
  let tableBox = null; const tableSoon = debounce(() => { if (tableBox && tableBox.isConnected && !tableBox.contains(document.activeElement) && !tableBox.contains(tableBox.getRootNode().activeElement)) drawTable(); }, 150); let rowsShown = 40;
  function drawTable() {
    const inCloud = new Set(chosen.map(w => w.k)), paint = painter(), shown = new Map(); if (result) for (const p of result.items) { const w = result.words[p.i]; if (w && !p.rep) shown.set(w.k, paint(p)); }
    const ed = (w, o) => { s.edits[w.k] = { ...s.edits[w.k], ...o }; };
    const rows = data.all.slice(0, rowsShown).map(w => { const st = h('span', { class: 'prL-in' }), tell = () => { st.textContent = w.hide ? 'Hidden' : new Set(chosen.map(x => x.k)).has(w.k) ? 'In the cloud' : 'Left out'; }; st.textContent = w.hide ? 'Hidden' : inCloud.has(w.k) ? 'In the cloud' : 'Left out';
      return h('tr', {}, h('th', { scope: 'row' }, w.t, st), h('td', {}, h('input', { class: 'field prL-num', type: 'number', min: 0, step: 'any', value: w.n, 'aria-label': `Weight of ${w.t}`, onchange: e => { const v = Number(e.target.value); if (!(v > 0)) { e.target.value = w.n; return; } w.n = v; ed(w, { n: v }); changed(); tell(); } })),
        h('td', {}, h('input', { type: 'color', value: w.c || shown.get(w.k) || s.colors[0], 'aria-label': `Color of ${w.t}`, oninput: e => { ed(w, { c: e.target.value }); w.c = e.target.value; data.all.find(x => x.k === w.k).c = e.target.value; changed('color'); } })),
        h('td', {}, h('label', { class: 'prL-show' }, h('input', { type: 'checkbox', checked: !w.hide, 'aria-label': `Show ${w.t}`, onchange: e => { w.hide = !e.target.checked; ed(w, { hide: w.hide }); changed(); tell(); } })))); });
    tableBox.replaceChildren(...(data.all.length ? [h('div', { class: 'prL-tablewrap', tabindex: '0', role: 'region', 'aria-label': 'Word table' }, h('table', { class: 'prL-table' }, h('thead', {}, h('tr', {}, ['Word', 'Weight', 'Color', 'Show'].map(t => h('th', { scope: 'col' }, t)))), h('tbody', {}, rows))), data.all.length > rowsShown ? btn(`Show more (${data.all.length - rowsShown} left)`, 'down', () => { rowsShown += 100; drawTable(); }) : null].filter(Boolean) : [h('p', { class: 'help' }, 'No words yet. Add some on the Text tab.')]));
  }
  const wordsTab = () => {
    tableBox = h('div', { class: 'prL-stack' }); drawTable(); const hard = Math.max(1, ...data.words.map(w => w.n)), add = field({ label: 'Add a word', maxlength: 80 }), wt = field({ label: 'Weight', type: 'number', min: 0, step: 'any', value: Math.max(1, Math.round(hard / 2)) });
    const put = () => { const t = add.get().trim().replace(/\s+/g, ' '), n = Number(wt.get()); if (!/[\p{L}\p{N}]/u.test(t)) { add.error('Type a word first.'); return; } if (!(n > 0)) { wt.error('Use a number above zero.'); return; } add.clear(); wt.clear(); const k = t.toLocaleLowerCase(); if (data.all.some(w => w.k === k)) s.edits[k] = { ...s.edits[k], n, hide: false }; else s.added.push({ k, t, n }); add.set(''); changed(); drawTable(); announce(`${t} added.`); add.input.focus(); }; add.input.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); put(); } });
    const edited = Object.keys(s.edits).length || s.added.length;
    return [h('div', { class: 'bz-2' }, sr('max', 'Most words to use', 10, 300, 5, undefined, ''), sr('min', 'Minimum count', 1, 20, 1, undefined, '')), select({ label: 'Letter case', value: s.casing, choices: [{ v: 'asis', t: 'As written' }, { v: 'lower', t: 'lower case' }, { v: 'upper', t: 'UPPER CASE' }, { v: 'title', t: 'Title Case' }], onInput: v => { s.casing = v; changed(); } }).el, h('div', { class: 'prL-add' }, add.el, wt.el, btn('Add', null, put)), tableBox, edited ? btn('Undo all word changes', 'rotl', () => { s.edits = {}; s.added = []; changed(); ui.redraw(); announce('Word changes removed.'); }) : null];
  };
  const shapeIcon = v => { const NS = 'http://www.w3.org/2000/svg', e = document.createElementNS(NS, 'svg'), p = SHAPES[v]; e.setAttribute('viewBox', '-6 -6 112 112'); e.setAttribute('aria-hidden', 'true'); if (v === 'letter') { const t = document.createElementNS(NS, 'text'); for (const [k, z] of Object.entries({ x: 50, y: 88, 'text-anchor': 'middle', 'font-size': 108, 'font-weight': 700 })) t.setAttribute(k, z); t.textContent = 'A'; e.append(t); return e; } const q = document.createElementNS(NS, 'path'); q.setAttribute('d', v === 'page' ? 'M4 14H96V86H4Z' : v === 'own' ? 'M14 92C10 60 26 60 32 52C20 44 18 12 48 8C80 4 82 40 66 52C76 60 92 62 88 92Z' : p.map(c => c[0] + c.slice(1).join(' ')).join('')); e.append(q); return e; };
  const shapeTab = () => {
    const rep = check({ label: 'Repeat words to fill the gaps', value: s.repeat, help: 'Smaller copies make a shape easier to see. They do not change the counts.', onInput: v => { s.repeat = v; changed('layout'); } }), more = h('div', { class: 'prL-stack' }), angBox = h('div', { class: 'prL-stack' }), g = h('div', { class: 'prL-shapes', role: 'group', 'aria-label': 'Shapes' }, SHAPE_NAMES.map(([v, t]) => h('button', { type: 'button', class: 'prL-shape', 'aria-pressed': String(v === s.shape), onclick: e => { if (v !== 'page' && s.shape === 'page') { s.repeat = true; rep.set(true); } s.shape = v; g.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b === e.currentTarget))); dM(); changed('layout'); } }, shapeIcon(v), h('span', {}, t))));
    const dM = () => {
      const k = []; if (s.shape === 'letter') k.push(field({ label: 'Letter, number or short word', value: s.letter, maxlength: 6, onInput: v => { s.letter = v; changed('layout'); } }).el);
      if (s.shape === 'own') { if (s.own && ownPic) { mask(); const c = canvasOf(150, 110), gg = c.getContext('2d'); if (sil) { const z = Math.min(142 / sil.width, 102 / sil.height); gg.drawImage(sil, 75 - sil.width * z / 2, 55 - sil.height * z / 2, sil.width * z, sil.height * z); } c.className = 'prL-sil'; c.setAttribute('role', 'img'); c.setAttribute('aria-label', 'Your shape. Words go into the dark area.'); const redo = () => { mask(); dM(); changed('layout'); }; k.push(h('div', { class: 'prL-row' }, c, btn('Remove picture', 'trash', () => { s.own = ''; ownPic = null; sil = null; dM(); changed('layout'); })), range({ label: 'Light and dark limit', min: -80, max: 80, step: 5, value: s.ownLevel, help: 'Used for pictures without transparency.', onInput: v => { s.ownLevel = v; mask(); const x = more.querySelector('canvas').getContext('2d'); x.clearRect(0, 0, 150, 110); if (sil) { const z = Math.min(142 / sil.width, 102 / sil.height); x.drawImage(sil, 75 - sil.width * z / 2, 55 - sil.height * z / 2, sil.width * z, sil.height * z); } changed('layout'); } }).el, check({ label: 'Swap inside and outside', value: s.ownFlip, onInput: v => { s.ownFlip = v; redo(); more.querySelector('input[type=checkbox]').focus(); } }).el); }
        else k.push(fileDrop({ title: 'Add your shape', hint: 'A dark silhouette on a plain light background, or a PNG with transparency.', accept: 'image/png,image/jpeg,image/webp', button: 'Choose picture', onFiles: async f => { try { const c = await readImage(f[0], 700); s.own = c.toDataURL('image/png'); if (s.own.length > 1.2e6) s.own = c.toDataURL('image/webp', 0.8); s.ownLevel = 0; s.ownFlip = false; ownPic = c; silKey = ''; mask(); dM(); changed('layout'); announce('Shape added.'); } catch (e) { more.lastChild.textContent = e.user ? e.message : 'That picture could not be opened. Choose a JPG, PNG or WebP image.'; } } }), h('p', { class: 'err-t', role: 'alert' })); }
      more.replaceChildren(...k);
    }; dM();
    const dA = () => angBox.replaceChildren(...[s.angle === 'mix' ? sr('vert', 'Upright words', 0, 100, 5, pc) : null, s.angle === 'tilt' ? sr('tilt', 'Most tilt', 2, 45, 1, v => v + '°') : null, s.angle === 'custom' ? field({ label: 'Angles in degrees', value: s.angles, help: 'Separate with commas, from -180 to 180. Up to 12.', onInput: v => { s.angles = v; changed('layout'); } }).el : null].filter(Boolean)); dA();
    return [g, more, h('hr', { class: 'prL-hr' }), seg({ label: 'Word direction', value: s.angle, choices: [{ v: 'flat', t: 'Horizontal' }, { v: 'mix', t: 'Mixed' }, { v: 'tilt', t: 'Slight tilt' }, { v: 'custom', t: 'Custom' }], onInput: v => { s.angle = v; dA(); changed('layout'); } }).el, angBox, h('hr', { class: 'prL-hr' }), h('div', { class: 'bz-2' }, sr('density', 'Density', 0, 100, 5, pc), sr('contrast', 'Size difference', 0, 100, 5, pc), sr('margin', 'Outer margin', 0, 200, 5)), rep.el];
  };
  const styleTab = () => {
    const own = h('div', { class: 'prL-row' }), g = h('div', { class: 'prL-pals', role: 'group', 'aria-label': 'Color palettes' });
    const dP = () => g.replaceChildren(...PALETTES.map(p => h('button', { type: 'button', class: 'prL-pal', 'aria-pressed': String(p.v === s.pal), onclick: () => { s.pal = p.v; s.colors = [...p.c]; if (!s.clear) s.bg = p.bg; ui.redraw(); changed('color'); ui.el.querySelector('.prL-pal[aria-pressed="true"]').focus(); } }, h('span', { class: 'prL-sws', style: `background:${p.bg}` }, p.c.map(c => h('i', { style: `background:${c}` }))), h('span', {}, p.t)))); dP();
    const dO = () => own.replaceChildren(...s.colors.map((c, i) => h('span', { class: 'prL-onec' }, h('input', { type: 'color', value: c, 'aria-label': `Color ${i + 1}`, oninput: e => { s.colors = s.colors.map((x, k) => (k === i ? e.target.value : x)); s.pal = 'own'; g.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', 'false')); changed('color'); } }), s.colors.length > 1 ? h('button', { type: 'button', class: 'prL-x', 'aria-label': `Remove color ${i + 1}`, onclick: () => { s.colors = s.colors.filter((_, k) => k !== i); s.pal = 'own'; dP(); dO(); changed('color'); own.querySelector('input').focus(); } }, icon('x', 'sm')) : null)), s.colors.length < 8 ? btn('Add color', null, () => { s.colors = [...s.colors, '#4558e8']; s.pal = 'own'; dP(); dO(); changed('color'); }) : null); dO();
    const bg = color({ label: 'Background color', value: s.bg, onInput: v => { s.bg = v; changed('color'); } }); bg.hidden = s.clear;
    return [select({ label: 'Font', value: s.font, choices: FONTS, onInput: v => { s.font = v; changed('layout'); } }).el, h('div', {}, h('p', { class: 'prL-lbl' }, 'Palette'), g), h('div', {}, h('p', { class: 'prL-lbl' }, 'Your colors'), own), seg({ label: 'Color words', value: s.colorBy, choices: [{ v: 'size', t: 'By size' }, { v: 'random', t: 'At random' }, { v: 'one', t: 'First color only' }], onInput: v => { s.colorBy = v; changed('color'); } }).el, h('hr', { class: 'prL-hr' }), check({ label: 'Transparent background', value: s.clear, onInput: v => { s.clear = v; bg.hidden = v; changed('color'); } }).el, bg];
  };
  const pageTab = () => [sizeControls(s, { select, field, seg, check }, () => changed('layout')), select({ label: 'PNG size, longest side', value: s.long, choices: [{ v: '2000', t: '2000 px' }, { v: '3000', t: '3000 px' }, { v: '4000', t: '4000 px' }], onInput: v => { s.long = v; changed('color'); } }).el, h('p', { class: 'help' }, 'The PDF has the exact print size you choose here. For screen sizes, its longest side is 10 inches.'), h('hr', { class: 'prL-hr' }), field({ label: 'Arrangement number', type: 'number', min: 1, max: 99999, step: 1, value: s.seed, help: 'The same words, settings and number give the same cloud again.', onInput: v => { const n = Math.round(Number(v)); if (n >= 1 && n <= 99999) { s.seed = n; changed('layout'); } } }).el];
  const clearText = btn('Clear text', null, () => { s[s.mode === 'text' ? 'text' : 'list'] = ''; if (s.mode === 'text') s.phrases = ''; s.edits = {}; s.added = []; ui.go('text'); ui.redraw(); changed(); ui.el.querySelector('textarea').focus(); }, 'btn btn-text');
  const ui = tabs({ label: 'Word cloud controls', value: s.tab, items: [{ id: 'text', t: 'Text', make: textTab }, { id: 'words', t: 'Words', make: wordsTab }, { id: 'shape', t: 'Shape', make: shapeTab }, { id: 'style', t: 'Style', make: styleTab }, { id: 'page', t: 'Page', make: pageTab }], onChange: id => { s.tab = id; save(); } });

  // ---- export
  const exp = exporter(gate, { label: 'Export word cloud', sig: () => JSON.stringify({ ...s, tab: 0 }), build: async () => {
    count(); if (!chosen.length) throw userError(s.mode === 'text' ? 'There are no words to arrange. Paste some text first.' : 'There are no words to arrange. Add words with numbers first.'); const ce = s.size === 'custom' && customError(s.custom); if (ce) throw userError(ce);
    if (keyOf() !== doneKey) { status.textContent = 'Arranging the words first…'; const ok = await (job && job.key === keyOf() ? job.p : arrange()); if (!ok || keyOf() !== doneKey) { status.textContent = ''; throw userError(fontsFailed ? 'The font did not load. Check your connection and try again.' : 'The words changed or were stopped while exporting. Export again.'); } }
    if (!result.items.length) throw userError('None of the words fit this shape. Choose a larger shape or fewer words.'); status.textContent = 'Making the files…'; await new Promise(r => setTimeout(r, 20));
    const p = { ...page() }, z = p.px[0] / result.page[0], items = z === 1 ? result.items : result.items.map(q => ({ ...q, x: q.x * z, y: q.y * z, size: q.size * z })), miss = new Set(result.missing.map(w => w.k)), inn = new Set(chosen.map(w => w.k));
    try { const files = await cloudFiles({ items, colorOf: (f => q => f(result.items[items.indexOf(q)] || q))(painter()), page: p, bg: s.clear ? null : s.bg, long: Number(s.long), table: data.all.map(w => [w.t, w.n, w.hide ? 'No, hidden' : miss.has(w.k) ? 'No, did not fit' : inn.has(w.k) ? 'Yes' : 'No, below your limits']) }); const zip = await zipBlob(files); status.textContent = 'Word cloud files ready.'; return { files: [{ name: 'word-cloud.zip', blob: zip }] }; }
    catch (e) { status.textContent = ''; if (e.user) throw e; throw userError('This device could not build files this large. Choose a smaller PNG size on the Page tab and try again.'); }
  } });

  const fresh = btn('Rearrange', 'again', () => { s.seed = (s.seed % 99999) + 1; if (ui.get() === 'page') ui.redraw(); changed('layout'); announce('New arrangement.'); }), reset = btn('Start again', null, () => { s = BLANK(); ownPic = sil = null; msgFile = ''; stopped = false; rowsShown = 40; ui.go('text'); ui.redraw(); changed(); hist.reset(); announce('Everything cleared.'); }, 'btn btn-text');
  const stage = h('section', { class: 'card prL-stagecard', 'aria-label': 'Your word cloud' }, h('div', { class: 'prL-bar' }, undoB, redoB, fresh, reset), bench, prog, sum, warn), out = h('section', { class: 'card prL-out', 'aria-label': 'Export' }, h('p', { class: 'help' }, 'One ZIP: PNG, transparent PNG, SVG, PDF and a CSV of the counts.'), status, exp, h('p', { class: 'prL-small' }, 'Your text is not uploaded. It is kept in this browser until you choose Start again.'));
  const left = h('div', { class: 'prL-left' }, stage), right = h('div', { class: 'prL-right' }, miniBox, ui.el), root = h('div', { class: 'prL' }, left, right), narrow = matchMedia('(max-width:900px)'), put = () => (narrow.matches ? root : left).append(out); narrow.addEventListener('change', put); put();
  watchMini(miniBox, ui.el.firstChild); container.replaceChildren(root);
  function loadOwn() { ownPic = null; silKey = ''; if (!s.own) { sil = null; return; } const im = new Image(); im.onload = () => { ownPic = canvasOf(im.width, im.height); ownPic.getContext('2d').drawImage(im, 0, 0); doneKey = ''; if (ui.get() === 'shape') ui.redraw(); show(); later(); }; im.src = s.own; }
  loadOwn(); count(); show(); hist.reset(); arrange();
}
