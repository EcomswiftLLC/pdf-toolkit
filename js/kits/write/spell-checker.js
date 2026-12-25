// Spell checker and grammar fixer: a text box with marks, a list of issues, one-click fixes. Everything runs in this browser.
import { h, icon, announce, debounce, btn, pane, bench, card, more, FLAT, copyBtn, status, seg, check, field, root, editor, options, memory, saveMenu, lexicon, plural, aiPanel, aiCard } from './shared.js';
import { Checker, runner, RULE_NAMES } from './spell-core.js';

const SAMPLE = `Subject: Our new opening hours

Hi everyone,

I wanted to let you know that we are changing are opening hours from next monday. We recieved alot of feedback from you're survey answers, and its clear that people want too shop later in the evening.

The store will now be open untill 9 p.m. on weekdays. On Saturdays we will definately stay open an hour longer then before. There is also many new products on the shelfs, including a organic range that customers has been asking for.

If your a member, you should of had an email with a 15% discount code allready. If it did not arrive, please let us know and we we will send it again .

Thank you for your support. We look forward to see you soon!

Priya Sharma
Store manager`;
const CATS = { spelling: 'Spelling', grammar: 'Grammar', punctuation: 'Punctuation', style: 'Style' };
const SHOW = 60;
const labelOf = (f, x) => (f === '' ? 'Remove it' : f === ' ' ? 'Use one space' : x.rule === 'spacebefore' || x.rule === 'spaceafter' ? 'Fix the space' : f);

export function mountSpell(container, { slug = 'spell-checker' } = {}) {
  const opt = options(slug, { dialect: /^en-(?!US)/i.test(navigator.language || '') ? 'uk' : 'us', off: [], caps: false });
  let own = memory.get('dictionary', []), ignored = new Set(memory.get(slug + ':ignored', [])), checker = null, run = null, issues = [], limit = SHOW, only = 'all', focusAt = -1, wait = null, pass = 0, dead = false, foreign = 0, blocks = 0;
  if (!Array.isArray(own)) own = [];
  const st = status(), list = h('ol', { class: 'wr-list' }), moreBtn = btn('Show more', () => { limit += SHOW; draw(); }), blank = h('div', { class: 'wr-blank' });
  const keyOf = (x, t) => x.rule + '|' + t.slice(x.s, x.e).toLowerCase();
  const visible = () => issues.filter(x => only === 'all' || x.cat === only);

  const ed = editor({ slug, title: 'Your text', placeholder: 'Type or paste your text here. Mistakes are marked as you write.', sample: SAMPLE, onChange: () => { if (wait === null) typed(); else { const w = wait; wait = null; go(w); } }, onMark: id => { const c = list.querySelector(`[data-id="${id}"]`); if (c) mark(id, c); }, onHistory: () => { undo.disabled = !ed.canUndo; redo.disabled = !ed.canRedo; }, stays: 'Your dictionary and settings stay.', onClear: () => { ignored = new Set(); memory.drop(slug + ':ignored'); }, popover: id => { const x = issues.find(i => i.id === id); return x ? choices(x, true) : null; } });
  const undo = btn('Undo', () => { ed.undo(); announce('Undone.'); }, null, FLAT), redo = btn('Redo', () => { ed.redo(); announce('Done again.'); }, null, FLAT); undo.disabled = redo.disabled = true;
  const fixAll = h('button', { class: 'btn btn-primary dv-b', type: 'button', onclick: fixSafe }, 'Auto-fix'); fixAll.disabled = true;
  const lang = seg({ label: 'English', value: opt.dialect, choices: [{ v: 'us', t: 'US' }, { v: 'uk', t: 'UK' }], onInput: v => { opt.save({ dialect: v }); if (checker) { checker.setDialect(v); run.reset(); go(); } } });
  const filters = h('div', { class: 'wr-filters', role: 'group', 'aria-label': 'Show' });

  // ---------- checking ----------
  const typed = debounce(() => go(), 260);
  async function go(after) {
    if (dead) return; const text = ed.get(), my = ++pass; if (!checker) return;
    if (!text.trim()) { run.stop(); issues = []; ed.setMarks([]); draw(); return; }
    const slow = setTimeout(() => { if (my === pass) st.set('info', 'Checking\u2026'); }, 250), r = await run.run(text); clearTimeout(slow); if (!r || my !== pass || dead) return;
    let n = 0; issues = r.issues.filter(x => !opt.off.includes(x.cat) && !ignored.has(keyOf(x, text))).map(x => ({ ...x, id: 'i' + n++, text: text.slice(x.s, x.e) }));
    ed.setMarks(issues.filter(x => !x.wide).map(x => ({ id: x.id, s: x.s, e: x.e, cls: 'wr-' + x.cat }))); foreign = r.foreign; blocks = r.blocks; draw();
    if (after) after();
  }
  function choices(x, inPop) {
    const fix = f => () => { focusAt = inPop ? -1 : visible().indexOf(x); wait = () => { if (inPop) ed.ta.focus(); else refocus(); }; ed.replace(x.s, x.e, f); if (inPop) ed.ta.setSelectionRange(x.s + f.length, x.s + f.length); announce(labelOf(f, x) === f ? `Changed to ${f}.` : 'Fixed.'); };
    return h('div', { class: 'wr-choices' }, inPop ? h('p', {}, x.why) : null,
      h('div', { class: 'wr-fixes' }, (x.fixes || []).slice(0, inPop ? 3 : 5).map(f => h('button', { class: 'wr-fix', type: 'button', onclick: fix(f), 'aria-label': labelOf(f, x) === f ? `Change ${x.text} to ${f}` : labelOf(f, x) }, labelOf(f, x))),
        h('button', { class: 'dv-link', type: 'button', onclick: () => { ignored.add(keyOf(x, ed.get())); memory.set(slug + ':ignored', [...ignored].slice(-500)); after(x, inPop); announce('Ignored.'); }, 'aria-label': `Ignore ${x.text}` }, 'Ignore'),
        x.rule === 'spelling' ? h('button', { class: 'dv-link', type: 'button', onclick: () => { learn(x.text); after(x, inPop); announce(`${x.text} is now in your dictionary.`); }, 'aria-label': `Add ${x.text} to my dictionary` }, 'Add to dictionary') : null));
  }
  const after = (x, inPop) => { focusAt = inPop ? -1 : visible().indexOf(x); ed.hide(); go(() => (inPop ? ed.ta.focus() : refocus())); };
  function refocus() { const c = list.children, el = c[Math.min(focusAt, c.length - 1)], b = el && el.querySelector('.wr-choices button'); if (b) b.focus(); else ed.ta.focus(); focusAt = -1; }
  const mark = (id, c) => { list.querySelectorAll('.on').forEach(e => e.classList.remove('on')); c.classList.add('on'); const top = c.offsetTop - list.offsetTop; if (top < list.scrollTop || top + c.offsetHeight > list.scrollTop + list.clientHeight) list.scrollTop = top - 12; };
  async function fixSafe() {
    let t = ed.get(), n = 0; fixAll.disabled = true;
    for (let k = 0; k < 4; k++) { const r = await run.run(t); if (!r) return; const s = r.issues.filter(x => x.safe && x.fixes && x.fixes.length && !x.wide && !opt.off.includes(x.cat) && !ignored.has(keyOf(x, t))); if (!s.length) break; for (const x of s.reverse()) t = t.slice(0, x.s) + x.fixes[0] + t.slice(x.e); n += s.length; }
    wait = () => { announce(`${plural(n, 'change')} made. ${issues.length ? plural(issues.length, 'issue') + ' left for you to decide.' : 'Nothing else was found.'} Undo brings the old text back.`); const b = list.querySelector('.wr-choices button'); (b || undo).focus(); }; ed.set(t);
  }

  // ---------- list of issues ----------
  function draw() {
    const text = ed.get(), shown = visible(), sure = issues.filter(x => x.safe && x.fixes && x.fixes.length).length; const by = {}; for (const x of issues) by[x.cat] = (by[x.cat] || 0) + 1;
    fixAll.disabled = !sure; fixAll.textContent = sure ? `Auto-fix ${sure}` : 'Auto-fix';
    if (only !== 'all' && !by[only]) { only = 'all'; draw(); return; }
    const names = Object.keys(CATS).filter(c => by[c]); filters.hidden = names.length < 2;
    filters.replaceChildren(...['all', ...names].map(c => h('button', { class: 'wr-chip', type: 'button', 'data-cat': c, 'aria-pressed': String(only === c), onclick: () => { only = c; limit = SHOW; draw(); filters.querySelector(`[data-cat="${c}"]`).focus(); } }, c === 'all' ? 'All' : CATS[c], h('b', {}, String(c === 'all' ? issues.length : by[c])))));
    list.replaceChildren(...shown.slice(0, limit).map(x => {
      const a = Math.max(0, x.s - 34), pre = text.slice(a, x.s).replace(/^\S*\s/, a ? '' : '$&').replace(/\s*\n\s*/g, ' '), post = x.wide ? '' : text.slice(x.e, x.e + 34).replace(/\s\S*$/, '').replace(/\s*\n[\s\S]*/, ''), body = x.wide ? x.text.slice(0, 90).replace(/\s\S*$/, '') + '\u2026' : x.text;
      return h('li', { class: 'wr-issue', 'data-id': x.id }, h('div', { class: 'wr-kind wr-k-' + x.cat }, RULE_NAMES[x.rule] || CATS[x.cat]),
        h('button', { class: 'wr-snip', type: 'button', 'aria-label': `Show in the text: ${pre}${body}${post}`, onclick: e => { mark(x.id, e.currentTarget.closest('li')); ed.reveal(x.id); ed.activate(x.id); ed.ta.focus({ preventScroll: matchMedia('(min-width:820px)').matches }); ed.ta.setSelectionRange(x.s, x.e); } }, a && !x.wide ? '\u2026' : '', x.wide ? '' : pre, h('mark', { class: 'wr-hit' }, /^\s*$/.test(body) ? '\u2423' : body), post, post && x.e + 34 < text.length ? '\u2026' : ''),
        h('p', { class: 'wr-why' }, x.why), choices(x));
    }));
    moreBtn.hidden = shown.length <= limit; list.hidden = !shown.length; blank.hidden = !!shown.length;
    if (!checker) return;
    if (!text.trim()) { st.set('plain', 'Ready. Paste your text or open a file.'); blank.replaceChildren(h('p', {}, 'Issues are listed here with a reason and a fix.'), h('ul', { class: 'wr-legend' }, Object.entries(CATS).map(([k, v]) => h('li', {}, h('span', { class: 'wr-m wr-' + k }, v))))); return; }
    const none = foreign && foreign === blocks, skipped = foreign && !none ? ` ${plural(foreign, 'paragraph')} skipped, because ${foreign === 1 ? 'it does' : 'they do'} not look like English.` : '';
    if (issues.length) st.set('warn', `${plural(issues.length, 'issue')} found.${skipped}`); else st.set(foreign ? 'info' : 'ok', none ? 'This does not look like English, so it was not checked.' : skipped ? `No issues found in the English part.${skipped}` : 'No issues found.');
    if (!issues.length) blank.replaceChildren(h('p', {}, none ? 'This tool checks US and UK English.' : 'Nothing to fix. A checker cannot catch every mistake, so read important text once more yourself.'));
  }

  // ---------- my dictionary ----------
  const words = h('ul', { class: 'wr-words' }), add = field({ label: 'Add a word', maxlength: 60, spellcheck: false });
  function learn(w) { w = w.trim().replace(/\u2019/g, "'").replace(/'s$/, ''); if (!w || own.some(x => x.toLowerCase() === w.toLowerCase())) return; own = [...own, w].sort((a, b) => a.localeCompare(b)); saveOwn(); }
  function saveOwn() { memory.set('dictionary', own); if (checker) { checker.own = new Set(own.map(w => w.toLowerCase())); run.reset(); } drawOwn(); }
  function drawOwn() { words.replaceChildren(...own.map((w, i) => h('li', {}, w, h('button', { class: 'wr-x', type: 'button', 'aria-label': `Remove ${w} from my dictionary`, onclick: () => { own = own.filter(x => x !== w); saveOwn(); go(); const b = words.children[Math.min(i, words.children.length - 1)]; (b ? b.querySelector('button') : add.input).focus(); announce(`${w} removed.`); } }, icon('x', 'sm'))))); emptyOwn.hidden = own.length > 0; }
  const emptyOwn = h('p', { class: 'dv-help' }, 'No words yet. Names, product names and terms you add here are never marked, in every text you check in this browser.');
  const addForm = h('form', { class: 'wr-addform', onsubmit: e => { e.preventDefault(); const w = add.get(); if (!w.trim()) return; w.split(/[,\s]+/).forEach(learn); add.set(''); go(); announce(`${w.trim()} added.`); add.input.focus(); } }, add.el, h('button', { class: 'btn btn-quiet dv-b', type: 'submit' }, 'Add'));
  const kinds = h('fieldset', { class: 'wr-set' }, h('legend', { class: 'wr-leg' }, 'Look for'), Object.entries(CATS).map(([k, v]) => check({ label: { spelling: 'Spelling and capital letters', grammar: 'Grammar and mixed-up words', punctuation: 'Punctuation and spaces', style: 'Style: wordy phrases and long sentences' }[k] || v, value: !opt.off.includes(k), onInput: on => { opt.save({ off: on ? opt.off.filter(x => x !== k) : [...opt.off, k] }); go(); } }).el), check({ label: 'Check words in capitals, such as HEADINGS', value: opt.caps, onInput: on => { opt.save({ caps: on }); if (checker) { checker.caps = on; run.reset(); go(); } } }).el);

  const ai = aiCard({ onUse: t => { ed.set(t); ed.ta.focus(); }, title: 'Corrected by on-device AI' });
  const panel = aiPanel({ label: 'Correct it with on-device AI', about: 'Your browser can also read the whole text and correct sentences the rules cannot judge.', getPrompt: () => (ed.get().trim() ? { system: `You are a careful proofreader. Correct spelling, grammar and punctuation in ${opt.dialect === 'uk' ? 'British' : 'American'} English. Do not change the meaning, the tone, names, numbers, quotes or the paragraph breaks. Do not add anything. Reply with the corrected text only.`, user: ed.get() } : null), onResult: ai.show });
  const issuesPane = pane({ title: 'Issues', actions: [undo, redo, fixAll], body: [filters, blank, list, h('div', { class: 'wr-morebtn' }, moreBtn)], foot: st.el, cls: 'wr-side' });
  const el = root(container,
    bench([lang, h('div', { class: 'wr-barend' }, copyBtn(ed.get, 'Copy text'), saveMenu(ed.get, 'corrected-text'))], ed.el, issuesPane),
    h('p', { class: 'dv-safe' }, icon('shield', 'sm'), h('span', {}, 'The dictionary and the rules run in this browser. Your text is not uploaded. It is kept on this device until you press Clear. Your dictionary and settings stay after that.')),
    panel.el, ai.el,
    more('My dictionary', addForm, words, emptyOwn), more('What to check', kinds),
    more('How it works', h('p', { class: 'dv-help' }, 'Words are looked up in a dictionary of about 113,000 English words plus names, brands and common web terms. An unknown word that starts with a capital letter is taken for a name, and a word in all capitals for an abbreviation, so both are skipped. Codes, links, email addresses and file names are never changed. Suggestions are ranked by how close the letters are and how common the word is.'), h('p', { class: 'dv-help' }, 'Grammar rules only speak up when they are fairly sure, so some mistakes go unmarked. \u201CAuto-fix\u201D changes only what has one clear answer. Everything else waits for you.'), h('p', { class: 'dv-help' }, 'The word list is made from SCOWL by Kevin Atkinson, which includes the UK Advanced Cryptics Dictionary by J Ross Beresford, and from WordNet by Princeton University.')));
  moreBtn.hidden = true; filters.hidden = true; list.hidden = true; st.set('info', 'Opening the dictionary\u2026');
  ed.start(); drawOwn();
  const load = () => lexicon().then(lex => { if (dead) return; checker = new Checker(lex, { dialect: opt.dialect, own, caps: opt.caps }); run = runner(checker); draw(); go(); }).catch(e => { if (dead) return; console.warn(e); st.set('err', 'The dictionary could not be loaded.', h('button', { class: 'dv-link', type: 'button', onclick: () => { st.set('info', 'Opening the dictionary\u2026'); load(); } }, 'Try again')); });
  load();
  return () => { dead = true; pass++; if (run) run.stop(); ed.destroy(); panel.destroy(); el.remove(); };
}
