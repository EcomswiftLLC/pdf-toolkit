// Business name generator. Free: no paywall. Names come from hand-picked word lists and naming rules that run in the browser.
import { h, icon, announce, panel, field, select, store, csvBlob, fileSafe, VENDOR } from './lib.js';
import { registerIcons, saveBlob } from '../../core.js';
import { copyText } from '../../ui.js';
import { MOODS, MOOD_CODE } from './business-name-generator-words.js';
import { INDUSTRIES, METHODS, pool, pick, similar, taglines, word5, isRude, letters, hash } from './business-name-generator-engine.js';

registerIcons({
  prjsave: '<path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.2a4.3 4.3 0 0 1 7.5 2.6C19.5 15.4 12 20 12 20z"/>',
  prjmore: '<path d="M4 7h10M4 12h7M4 17h7"/><path d="M17.5 12v7M14 15.5h7"/>',
  prjtype: '<path d="M4 19 9.5 5 15 19M6 14.5h7"/><path d="M20.5 19v-7"/><circle cx="18" cy="15.6" r="2.6"/>',
  prjout: '<path d="M14 5h5v5"/><path d="m19 5-8 8"/><path d="M18 14v4a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h4"/>',
});

const SAMPLE = { text: 'Hand-poured soy candles for calm evenings', industry: '', mood: 'any', length: 'any', must: '', letter: '', founder: '', place: '', method: '' };
const BLANK = () => ({ ...SAMPLE, text: '', seed: 1, saved: [], open: false });
const PAGE = 12;

// ---- lettering: [font file, weight, tracking in em, case, italic]. Files come from vendor/studio/fonts and load only when a card is on screen.
const FACES = {
  m: [['urbanist', 600, -.03], ['sora', 600, -.045], ['outfit', 500, -.03], ['plus-jakarta-sans', 700, -.045], ['league-spartan', 600, -.04, 'lower'], ['red-hat-display', 700, -.03]],
  c: [['libre-baskerville', 400, -.02], ['lora', 500, -.015], ['cormorant-garamond', 600, -.01], ['playfair-display', 500, -.01], ['gilda-display', 400, 0]],
  l: [['italiana', 400, .02], ['forum', 400, .1, 'upper'], ['marcellus', 400, .02], ['tenor-sans', 400, .14, 'upper'], ['bodoni-moda', 500, -.02], ['cinzel', 500, .06, 'upper'], ['prata', 400, -.01]],
  p: [['fredoka', 600, -.02], ['baloo-2', 700, -.03], ['lexend', 600, -.045], ['syne', 700, -.03], ['fraunces', 700, -.03]],
  n: [['fraunces', 400, -.02], ['lora', 400, -.01, '', 1], ['cormorant', 600, -.01], ['marcellus', 400, .01], ['work-sans', 500, -.035]],
  b: [['archivo-black', 400, -.03], ['big-shoulders-display', 800, .01, 'upper'], ['unbounded', 700, -.04], ['league-spartan', 800, -.05], ['oswald', 600, .02, 'upper']],
  q: [['jost', 400, .01], ['tenor-sans', 400, .02], ['figtree', 500, -.02], ['cormorant', 500, 0], ['raleway', 500, .1, 'lower']],
  w: [['dm-serif-display', 400, -.01], ['fraunces', 600, -.03], ['figtree', 700, -.04], ['lora', 600, -.02], ['poppins', 600, -.04]],
  t: [['space-grotesk', 600, -.045], ['sora', 600, -.05, 'lower'], ['syne', 600, -.03], ['manrope', 700, -.05], ['urbanist', 700, -.03, 'lower']],
  v: [['abril-fatface', 400, 0], ['dm-serif-display', 400, -.01, '', 1], ['playfair-display', 800, -.01], ['oswald', 500, .1, 'upper'], ['bodoni-moda', 700, -.02]],
};
// ink and ground pairs, all above 7:1
const INKS = {
  m: [['#14213D', '#EEF2FB'], ['#103B3A', '#E9F4F2'], ['#FFFFFF', '#22315F']], c: [['#1F2A44', '#F3F4F8'], ['#4A1D2A', '#FAF0F2'], ['#F6F1E4', '#1D3A36']], l: [['#2B2430', '#F4F0F5'], ['#EADFC8', '#221E2B'], ['#33291B', '#F6F2EA']],
  p: [['#4B1D6B', '#F6EEFB'], ['#7A2413', '#FFF0E8'], ['#0C3F5E', '#E4F4FC']], n: [['#20402B', '#EDF5EC'], ['#4B3216', '#F7F1E6'], ['#F1F5E8', '#27452F']], b: [['#111827', '#FFE9B8'], ['#FFFFFF', '#8E1F1F'], ['#161616', '#EDEEF1']],
  q: [['#2D4654', '#ECF3F6'], ['#4A4460', '#F2F0F8'], ['#3C4A3F', '#EFF4F0']], w: [['#6A2B12', '#FDF1E7'], ['#43301A', '#FBF3DF'], ['#FFF3E3', '#7A3420']], t: [['#0D2B4E', '#E6F0FF'], ['#D9F2FF', '#0F2342'], ['#2A2170', '#EFEDFF']], v: [['#5A1F1F', '#F9EFE2'], ['#F8E9C8', '#26413F'], ['#2E2A4A', '#EFEAF6']],
};
const faces = new Map();
function loadFace([id, weight, , , it]) {
  const key = `prj-${id}-${weight}${it ? 'i' : ''}`;
  if (!faces.has(key)) faces.set(key, (async () => { try { const f = new FontFace(key, `url("${VENDOR()}studio/fonts/${id}-${weight}-${it ? 'italic' : 'normal'}.woff")`); await f.load(); document.fonts.add(f); return key; } catch (e) { return ''; } })());
  return faces.get(key);
}
const styleOf = (it, mood) => { const own = mood || it.moodHint || 'mclnwqb'[hash(it.full) % 7], F = FACES[own], C = INKS[own], k = hash(it.full + 'f') + (it.turn || 0); return { face: F[k % F.length], ink: C[(k >>> 3) % C.length] }; };

// A small wordmark. The type loads when the card scrolls into view, then the line is fitted to its box.
const io = typeof IntersectionObserver === 'function' ? new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { io.unobserve(e.target); e.target._draw?.(); } }), { rootMargin: '120px' }) : null;
function wordmark(it, mood, { size = 46, tag = 'div', min = 17 } = {}) {
  const { face, ink } = styleOf(it, mood), [, , track, cas] = face;
  const t = s => cas === 'upper' ? s.toUpperCase() : cas === 'lower' ? s.toLowerCase() : s;
  const main = h('span', { class: 'prj-wm-a' }, t(it.core)), sub = it.desc ? h('span', { class: 'prj-wm-b' }, t(it.desc)) : null;
  const line = h('span', { class: 'prj-wm-l', 'aria-hidden': 'true' }, main, sub);
  const el = h('div', { class: 'prj-wm', style: `color:${ink[0]};background:${ink[1]}` }, h(tag, { class: 'prj-wm-h' }, h('span', { class: 'sr' }, it.full), line));
  el._draw = async () => {
    const fam = await loadFace(face); main.style.cssText = `font-family:"${fam || 'Georgia'}",Georgia,serif;font-weight:400;letter-spacing:${track}em;font-synthesis:none`;
    if (sub) sub.style.fontFamily = main.style.fontFamily;
    const fit = () => { const room = el.clientWidth - 36; if (room <= 0) return; main.style.fontSize = size + 'px'; const w = main.getBoundingClientRect().width || main.scrollWidth; if (w > room) main.style.fontSize = Math.max(min, Math.floor(size * room / w * 10) / 10) + 'px'; };
    fit(); requestAnimationFrame(fit);
  };
  if (io) io.observe(el); else setTimeout(el._draw, 0);
  return el;
}

const open = url => { const w = window.open(url, '_blank', 'noopener,noreferrer'); return w; };
const CHECKS = [
  { t: 'Domain search', d: 'Look up the .com', base: 'https://www.namecheap.com/domains/', to: n => 'https://www.namecheap.com/domains/registration/results/?domain=' + encodeURIComponent(letters(n) + '.com') },
  { t: 'USPTO trademarks', d: 'We copy the name for you to paste', base: 'https://tmsearch.uspto.gov/search/search-information', copy: true },
  { t: 'WIPO brand database', d: 'Outside the US. Name copied to paste', base: 'https://branddb.wipo.int/', copy: true },
  { t: 'Instagram handle', d: 'See if the page exists', base: 'https://www.instagram.com/', to: n => 'https://www.instagram.com/' + letters(n) + '/' },
  { t: 'TikTok handle', d: 'See if the page exists', base: 'https://www.tiktok.com/', to: n => 'https://www.tiktok.com/@' + letters(n) },
  { t: 'Web search', d: 'Who already uses it', base: 'https://www.google.com/', to: n => 'https://www.google.com/search?q=' + encodeURIComponent('"' + n + '" business') },
];

export function mountBizName(container, { slug }) {
  const S = store.load(slug, BLANK()); if (!Array.isArray(S.saved)) S.saved = [];
  const persist = () => store.save(slug, S);
  let list = [], shown = PAGE, res = null, view = null, compareOpen = false, used = [], lastInk = '';
  const moodCode = () => MOOD_CODE[S.mood] || '';

  // ---- brief ----
  const F = {};
  F.text = field({ label: 'What does your business do?', placeholder: 'For example: hand-poured soy candles', value: S.text, maxlength: 160, help: 'A few plain words work best.' });
  F.industry = select({ label: 'Industry', value: S.industry, choices: [{ v: '', t: 'Work it out from my words' }, ...INDUSTRIES.slice().sort((a, b) => a.label.localeCompare(b.label)).map(i => ({ v: i.id, t: i.label }))] });
  F.mood = select({ label: 'Feeling', value: S.mood, choices: MOODS.map(([v, t]) => ({ v, t })) });
  F.length = select({ label: 'Length', value: S.length, choices: [['any', 'Any length'], ['short', 'One short word, up to 6 letters'], ['one', 'One longer word'], ['two', 'Two words or more']].map(([v, t]) => ({ v, t })) });
  F.must = field({ label: 'Must include this word', value: S.must, maxlength: 24, placeholder: 'For example: moon' });
  F.letter = select({ label: 'Starts with', value: S.letter, choices: [{ v: '', t: 'Any letter' }, ...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map(c => ({ v: c, t: c }))] });
  F.founder = field({ label: 'Your name', value: S.founder, maxlength: 40, placeholder: 'For founder names', autocomplete: 'off' });
  F.place = field({ label: 'Your town or area', value: S.place, maxlength: 30, placeholder: 'For place names' });
  F.method = select({ label: 'Kind of name', value: S.method, choices: [{ v: '', t: 'A mix of all kinds' }, ...Object.entries(METHODS).map(([v, t]) => ({ v, t }))] });
  const more = h('details', { class: 'prj-more', open: S.open }, h('summary', {}, 'More options'), h('div', { class: 'prj-more-g' }, F.must.el, F.letter.el, F.method.el, F.founder.el, F.place.el));
  more.addEventListener('toggle', () => { S.open = more.open; persist(); });
  const form = h('form', { class: 'prj-form', novalidate: true }, F.text.el, h('div', { class: 'prj-3' }, F.industry.el, F.mood.el, F.length.el), more,
    h('div', { class: 'prj-go' }, h('button', { class: 'btn btn-primary', type: 'submit' }, 'Generate names'),
      h('button', { class: 'btn btn-quiet', type: 'button', onclick: () => { fill(SAMPLE); S.seed = 1; run(true); } }, 'Load sample data'),
      h('button', { class: 'btn btn-text', type: 'button', onclick: () => { fill({ ...SAMPLE, text: '' }); S.seed = 1; run(); F.text.input.focus(); announce('Form cleared. Your shortlist is kept.'); } }, 'Clear')));
  function fill(o) { for (const k in F) { S[k] = o[k]; F[k].set(o[k]); F[k].clear(); } }
  const read = () => { for (const k in F) S[k] = F[k].get().trim ? F[k].get().trim() : F[k].get(); persist(); };
  form.addEventListener('submit', e => { e.preventDefault(); const before = sig(); read(); S.seed = before === sig() ? S.seed + 1 : 1; run(true); });
  for (const k of ['industry', 'mood', 'length', 'letter', 'method']) F[k].input.addEventListener('change', () => { read(); S.seed = 1; run(); });
  const sig = () => Object.keys(F).map(k => S[k]).join('|');

  // ---- results ----
  const head = h('h2', { class: 'prj-h', tabindex: '-1' }), sub = h('p', { class: 'prj-sub', role: 'status' }), headBtns = h('div', { class: 'prj-hb' });
  const grid = h('div', { class: 'prj-grid' }), foot = h('div', { class: 'prj-foot' }), aside = h('aside', { class: 'prj-side', 'aria-label': 'Shortlist' }), cmp = h('div', {});
  const jump = h('button', { class: 'btn btn-primary prj-jump', type: 'button', hidden: true, onclick: () => { aside.scrollIntoView({ block: 'start', behavior: calm() ? 'auto' : 'smooth' }); aside.querySelector('h2')?.focus({ preventScroll: true }); } });
  const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isSaved = it => S.saved.some(x => x.full === it.full);

  function run(move) {
    view = null; shown = PAGE; persist(); F.must.clear(); F.founder.clear(); F.place.clear();
    for (const k of ['must', 'founder', 'place']) if (S[k] && (isRude(S[k]) || !letters(S[k]))) { F[k].error(letters(S[k]) ? 'Try a different word here.' : 'Use letters A to Z here.'); more.open = true; F[k].input.focus(); return; }
    res = pool(S); list = pick(res, S.seed, 240); draw();
    if (move) { const r = head.getBoundingClientRect(); if (r.top < 0 || r.top > innerHeight * 0.75) head.scrollIntoView({ block: 'start', behavior: calm() ? 'auto' : 'smooth' }); }
  }
  function draw() {
    const items = view ? view.items : list, info = res.info;
    head.textContent = view ? `More like ${view.of.full}` : items.length ? (res.industry ? `Names for ${info.label.toLowerCase()}` : S.text ? 'Names to consider' : 'A starting set of names') : 'No names fit all of that';
    sub.textContent = view ? `${items.length} names that share its method, words or theme.` : !items.length ? 'Remove one of these limits to see names again.'
      : res.detected ? `We read this as ${info.label.toLowerCase()}. If that is off, pick the industry above.` : res.industry || !S.text ? (res.industry ? `${items.length} in this set. New set gives you different ones.` : 'Tell us what you do and pick a feeling for a closer fit.') : 'We could not match an industry to your words. Pick one above for a closer fit.';
    headBtns.replaceChildren(...(view ? [h('button', { class: 'btn btn-quiet btn-sm', type: 'button', onclick: () => { const y = view.y; view = null; shown = y.shown; draw(); head.focus(); } }, icon('left', 'sm'), 'Back to all names')]
      : items.length > PAGE ? [h('button', { class: 'btn btn-quiet btn-sm', type: 'button', onclick: () => { S.seed++; run(); announce('New set of names ready.'); } }, icon('rotr', 'sm'), 'New set')] : []));
    used = []; lastInk = ''; grid.replaceChildren(...items.slice(0, shown).map(card)); foots(items);
    if (!items.length) grid.replaceChildren(noFit());
  }
  function foots(items) {
    foot.replaceChildren(...(items.length > shown ? [h('button', { class: 'btn btn-quiet', type: 'button', onclick: () => { const from = shown; shown += PAGE; const add = items.slice(from, shown).map(card); grid.append(...add); foots(items); add[0].querySelector('button')?.focus({ preventScroll: true }); announce(`${add.length} more names shown.`); } }, 'Show more names')] : []));
  }
  function noFit() {
    const opts = [['must', 'the required word', ''], ['letter', 'the starting letter', ''], ['length', 'the length', 'any'], ['method', 'the kind of name', ''], ['mood', 'the feeling', 'any']].filter(([k, , v]) => S[k] !== v);
    return h('div', { class: 'prj-none' }, h('div', { class: 'lt-bar' }, opts.map(([k, t, v]) => h('button', { class: 'btn btn-quiet btn-sm', type: 'button', onclick: () => { S[k] = v; F[k].set(v); run(); head.focus(); } }, 'Remove ' + t))));
  }
  function card(it) {
    const mood = moodCode(), tags = it.tags || (it.tags = taglines(it, res.info, 3, used.slice(-6))); used.push(tags[0]);
    if (styleOf(it, mood).ink[1] === lastInk && it.turn === undefined) it.turn = 1; lastInk = styleOf(it, mood).ink[1];
    const box = h('article', { class: 'prj-card', 'aria-label': it.full }); let wm = wordmark(it, mood, { tag: 'h3' });
    const save = h('button', { class: 'prj-act prj-save', type: 'button', 'aria-pressed': String(isSaved(it)), 'aria-label': 'Save ' + it.full }, icon('prjsave', 'sm'), h('span', {}, isSaved(it) ? 'Saved' : 'Save'));
    save._sync = () => { const on = isSaved(it); save.setAttribute('aria-pressed', String(on)); save.lastChild.textContent = on ? 'Saved' : 'Save'; };
    save.addEventListener('click', () => { toggle(it, mood); });
    const restyle = h('button', { class: 'prj-aa', type: 'button', title: 'Change lettering', 'aria-label': 'Change lettering for ' + it.full, onclick: () => { it.turn = (it.turn || 0) + 1; const n = wordmark(it, mood, { tag: 'h3' }); wm.replaceWith(n); wm = n; const s = S.saved.find(x => x.full === it.full); if (s) { s.turn = it.turn; persist(); side(); } } }, icon('prjtype', 'sm'));
    restyle.style.color = styleOf(it, mood).ink[0]; restyle.addEventListener('click', () => { restyle.style.color = styleOf(it, mood).ink[0]; });
    let det = null; // opens as a full row under the card, so the grid stays tidy
    const more = h('button', { class: 'prj-act prj-dt', type: 'button', 'aria-expanded': 'false', 'aria-label': 'Taglines and checks for ' + it.full, onclick: () => { det ||= details(it, tags); const on = !det.isConnected; if (on) box.after(det); else det.remove(); more.setAttribute('aria-expanded', String(on)); } }, h('span', {}, 'Taglines and checks'), icon('down', 'sm'));
    box._save = save;
    box.append(h('div', { class: 'prj-stage' }, wm, restyle), h('div', { class: 'prj-body' }, h('p', { class: 'prj-tag' }, tags[0]), h('p', { class: 'prj-why' }, h('strong', {}, METHODS[it.method] + '. '), it.why),
      h('div', { class: 'prj-acts' }, save, copyAct(it.full), h('button', { class: 'prj-act', type: 'button', 'aria-label': 'More like this: ' + it.full, onclick: () => like(it) }, icon('prjmore', 'sm'), h('span', {}, 'More like this'))), more));
    return box;
  }
  function copyAct(text, label = 'Copy') {
    const s = h('span', {}, label), b = h('button', { class: 'prj-act', type: 'button', 'aria-label': `Copy ${text}` }, icon('copy', 'sm'), s);
    b.addEventListener('click', async () => { const ok = await copyText(text); s.textContent = ok ? 'Copied' : 'Copy failed'; announce(ok ? `${text} copied.` : 'Could not copy. Select the name and copy it yourself.'); setTimeout(() => { s.textContent = label; }, 1600); });
    return b;
  }
  const scoreRow = (k, t, v) => h('div', { class: 'prj-sc' }, h('dt', {}, t), h('dd', {}, h('span', { class: 'prj-bar', 'aria-hidden': 'true' }, h('i', { style: `width:${v}%` })), word5(k, v)));
  function details(it, tags) {
    const msg = h('p', { class: 'prj-note', role: 'status' });
    return h('section', { class: 'prj-det', 'aria-label': 'Taglines and checks for ' + it.full }, h('div', {}, h('h4', {}, 'Taglines for ' + it.core), h('ul', { class: 'prj-tags' }, tags.map(t => h('li', {}, h('span', {}, t), copyIcon(t))))), h('div', {}, h('h4', {}, 'How it holds up'), h('dl', { class: 'prj-scs' }, scoreRow('say', 'Saying it', it.say), scoreRow('spell', 'Spelling it', it.spell), scoreRow('memory', 'Remembering it', it.memory))),
      h('div', { class: 'prj-det-w' }, h('h4', {}, 'Is it taken?'), h('p', { class: 'prj-note' }, 'We cannot check that here. Each search opens in a new tab, and the name is only sent when you click.'),
      h('div', { class: 'prj-checks' }, CHECKS.map(c => { const a = h('a', { href: c.base, target: '_blank', rel: 'noopener noreferrer' }, h('span', {}, h('b', {}, c.t), h('small', {}, c.d)), icon('prjout', 'sm'), h('span', { class: 'sr' }, '(opens in a new tab)'));
        a.addEventListener('click', e => { if (c.copy) { copyText(it.full).then(ok => { msg.textContent = ok ? `“${it.full}” copied. Paste it into the search box.` : `Search for “${it.full}” on the page that opens.`; }); return; } e.preventDefault(); open(c.to(it.full)); }); return a; })), msg));
  }
  function copyIcon(t) { const b = h('button', { class: 'iconbtn', type: 'button', 'aria-label': 'Copy tagline: ' + t }, icon('copy', 'sm')); b.addEventListener('click', async () => { const ok = await copyText(t); b.replaceChildren(icon(ok ? 'check' : 'alert', 'sm')); announce(ok ? 'Tagline copied.' : 'Could not copy.'); setTimeout(() => b.replaceChildren(icon('copy', 'sm')), 1600); }); return b; }
  function like(it) {
    const y = view ? view.y : { shown }; view = { of: it, items: similar(it, S, S.seed, 24), y }; shown = PAGE; draw();
    head.scrollIntoView({ block: 'start', behavior: calm() ? 'auto' : 'smooth' }); head.focus({ preventScroll: true });
  }

  // ---- shortlist ----
  function toggle(it, mood) {
    if (isSaved(it)) { S.saved = S.saved.filter(x => x.full !== it.full); announce(`${it.full} removed from your shortlist.`); }
    else if (S.saved.length >= 60) { announce('Your shortlist is full at 60 names. Remove one first.'); sub.textContent = 'Your shortlist is full at 60 names. Remove one first.'; return; }
    else { const { full, core, desc, method, why, parts, th, say, spell, memory, turn, own } = it; S.saved.push({ full, core, desc, method, why, parts, th, say, spell, memory, turn, own, letters: it.letters, syllables: it.syllables, tags: it.tags, moodHint: mood || undefined, note: '', cmp: S.saved.filter(x => x.cmp).length < 4 }); announce(`${it.full} saved to your shortlist.`); }
    persist(); side(); sync();
  }
  const sync = () => grid.querySelectorAll('.prj-save').forEach(b => b._sync());
  function side() {
    const n = S.saved.length; jump.hidden = !n; jump.textContent = `Shortlist (${n})`;
    const picked = S.saved.filter(x => x.cmp);
    aside.replaceChildren(h('h2', { tabindex: '-1' }, n ? `Shortlist (${n})` : 'Shortlist'),
      n ? h('ul', { class: 'prj-list' }, S.saved.map(row)) : h('p', { class: 'prj-empty' }, 'Save the names you like. They stay in this browser, ready to compare and download.'),
      ...(n ? [h('button', { class: 'btn btn-primary prj-full', type: 'button', disabled: picked.length < 2, onclick: () => { compareOpen = true; compare(); cmp.scrollIntoView({ block: 'nearest', behavior: calm() ? 'auto' : 'smooth' }); cmp.querySelector('h2')?.focus({ preventScroll: true }); } }, picked.length < 2 ? 'Tick 2 names to compare' : `Compare ${picked.length} names`),
        h('div', { class: 'prj-dl' }, h('button', { class: 'btn btn-quiet btn-sm', type: 'button', 'aria-label': 'Download shortlist as CSV', onclick: csv }, icon('download', 'sm'), 'CSV'), h('button', { class: 'btn btn-quiet btn-sm', type: 'button', 'aria-label': 'Download shortlist as TXT', onclick: txt }, icon('download', 'sm'), 'TXT'), copyAll())] : []),
      h('a', { class: 'prj-next', href: '/online-tools/free-logo-maker' }, h('b', {}, 'Next: make the logo'), h('span', {}, 'Take your favorite to our free logo maker.'), icon('right', 'sm')));
    if (compareOpen) compare();
  }
  function row(x) {
    const ck = h('input', { type: 'checkbox', checked: !!x.cmp, 'aria-label': `Compare ${x.full}` });
    ck.addEventListener('change', () => { if (ck.checked && S.saved.filter(y => y.cmp).length >= 4) { ck.checked = false; announce('You can compare four names at a time.'); hint.textContent = 'Four at a time. Untick one first.'; return; } x.cmp = ck.checked; persist(); side(); [...aside.querySelectorAll('input[type=checkbox]')].find(i => i.getAttribute('aria-label') === `Compare ${x.full}`)?.focus(); });
    const hint = h('span', { class: 'prj-hint', role: 'alert' });
    const note = h('input', { class: 'field prj-notef', value: x.note || '', maxlength: 120, placeholder: 'Add a note', 'aria-label': `Note for ${x.full}` }); note.addEventListener('input', () => { x.note = note.value; persist(); });
    return h('li', {}, h('label', { class: 'prj-ck' }, ck), h('div', { class: 'prj-li' }, h('b', {}, x.full), note, hint), h('button', { class: 'iconbtn prj-x', type: 'button', 'aria-label': `Remove ${x.full}`, onclick: () => { toggle(x); aside.querySelector('h2').focus(); } }, icon('x', 'sm')));
  }
  function compare() {
    const p = S.saved.filter(x => x.cmp).slice(0, 4);
    if (p.length < 2) { compareOpen = false; cmp.replaceChildren(); return; }
    const R = (t, f) => h('tr', {}, h('th', { scope: 'row' }, t), p.map(x => h('td', {}, f(x))));
    const best = k => Math.max(...p.map(x => x[k])), sc = k => x => h('span', { class: 'prj-c-s' + (x[k] === best(k) ? ' top' : '') }, h('span', { class: 'prj-bar', 'aria-hidden': 'true' }, h('i', { style: `width:${x[k]}%` })), word5(k, x[k]));
    cmp.replaceChildren(h('section', { class: 'card panel lt-panel prj-cmp' }, h('div', { class: 'prj-top' }, h('h2', { tabindex: '-1' }, 'Side by side'), h('button', { class: 'btn btn-quiet btn-sm', type: 'button', onclick: () => { compareOpen = false; cmp.replaceChildren(); aside.querySelector('h2').focus(); } }, 'Close')),
      h('div', { class: 'prj-tw', tabindex: '0', role: 'region', 'aria-label': 'Comparison table' }, h('table', { class: 'prj-t' }, h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, h('span', { class: 'sr' }, 'Quality')), p.map(x => h('th', { scope: 'col' }, wordmark(x, '', { size: 30, min: 13 }))))),
        h('tbody', {}, R('Kind', x => METHODS[x.method]), R('Length', x => `${x.letters} letters, ${x.syllables} ${x.syllables === 1 ? 'syllable' : 'syllables'}`), R('Saying it', sc('say')), R('Spelling it', sc('spell')), R('Remembering it', sc('memory')), R('As a web address', x => letters(x.full) + '.com'), R('Tagline', x => x.tags[0]), R('Your note', x => x.note || 'None yet')))),
      h('p', { class: 'prj-note' }, 'Ratings come from length, sound patterns and letter combinations. They do not say whether a name or web address is free. Say each one aloud to someone and ask them to spell it.')));
  }
  const stamp = () => new Date().toLocaleDateString('en-CA');
  function csv() { saveBlob(csvBlob([['Name', 'Kind', 'Why it works', 'Tagline 1', 'Tagline 2', 'Tagline 3', 'Letters', 'Syllables', 'Easy to say (0-100)', 'Easy to spell (0-100)', 'Easy to remember (0-100)', 'Note'], ...S.saved.map(x => [x.full, METHODS[x.method], x.why, x.tags[0] || '', x.tags[1] || '', x.tags[2] || '', x.letters, x.syllables, x.say, x.spell, x.memory, x.note || ''])]), `business-names-${fileSafe(stamp())}.csv`); announce('CSV downloaded.'); }
  function txt() { saveBlob(new Blob([`Business name shortlist, ${stamp()}\r\n\r\n` + S.saved.map((x, i) => `${i + 1}. ${x.full}\r\n   ${METHODS[x.method]}. ${x.why}\r\n   Taglines: ${x.tags.join(' / ')}${x.note ? `\r\n   Note: ${x.note}` : ''}`).join('\r\n\r\n') + '\r\n\r\nBefore you choose: search the domain, trademark registers and social handles. Availability was not checked.\r\n'], { type: 'text/plain;charset=utf-8' }), `business-names-${fileSafe(stamp())}.txt`); announce('Text file downloaded.'); }
  function copyAll() { const b = h('button', { class: 'btn btn-quiet btn-sm', type: 'button' }, icon('copy', 'sm'), 'Copy'); b.setAttribute('aria-label', 'Copy all shortlisted names'); b.addEventListener('click', async () => { const ok = await copyText(S.saved.map(x => x.full).join('\n')); b.lastChild.textContent = ok ? 'Copied' : 'Failed'; announce(ok ? 'Shortlist copied.' : 'Could not copy.'); setTimeout(() => { b.lastChild.textContent = 'Copy'; }, 1600); }); return b; }

  container.replaceChildren(h('div', { class: 'prj' }, panel(null, form), h('div', { class: 'prj-main' }, h('section', { class: 'prj-res', 'aria-label': 'Names' }, h('div', { class: 'prj-top' }, h('div', {}, head, sub), headBtns), grid, foot), aside), cmp, jump));
  if (typeof IntersectionObserver === 'function') new IntersectionObserver(es => jump.classList.toggle('off', es[0].isIntersecting)).observe(aside);
  side(); run();
}
