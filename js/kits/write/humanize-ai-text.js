// Humanize AI text: a rule-based editor for writing that sounds like a machine. Everything runs in this browser.
import { h, icon, announce, debounce, btn, bench, card, more, FLAT, seg, check, field, select, root, editor, options, lexicon, plural, countWords, aiPanel, aiCard } from './shared.js';
import { humanize, rhythm, KINDS, FLAG_WHY, DEFAULTS } from './humanize-core.js';
import { Choices, resultPane, changeList, applyEdits } from './rewrite-ui.js';

const SAMPLE = `In today's fast-paced digital world, small bakeries play a crucial role in bringing communities together. Moreover, it is important to note that customers are increasingly looking for local products. Our bakery, founded in 2011 by Ana Ruiz, utilizes flour from three nearby mills in order to support regional farmers.

Every loaf is a testament to patience \u2014 the dough rests for 18 hours before it goes into the oven. It is not only a matter of flavor but also a matter of texture. We leverage traditional methods, seasonal ingredients, and a robust daily schedule to keep quality high, and we open the doors at seven every morning.

Furthermore, individuals who visit us can purchase coffee, sandwiches, and pastries. Studies show that a good breakfast improves concentration. Whether you're a busy parent or a student on the go, we have something for everyone. The possibilities are endless.`;

const chart = (() => {
  const H = 96;
  return function bars(title, r, max) {
    const even = new Set(); for (const [a, b] of r.runs) for (let i = a; i <= b; i++) even.add(i); const tip = h('p', { class: 'wr-tip', 'aria-hidden': 'true' }), base = `${plural(r.list.length, 'sentence')}, ${r.min} to ${r.max} words`;
    const row = h('div', { class: 'wr-bars', style: `height:${H}px` }, r.list.slice(0, 120).map((s, i) => h('span', { class: even.has(i) ? 'even' : '', style: `height:${Math.max(4, Math.round(s.words / max * H))}px`, onpointerenter: () => { tip.textContent = `Sentence ${i + 1}: ${plural(s.words, 'word')}`; } })));
    row.addEventListener('pointerleave', () => { tip.textContent = base; }); tip.textContent = base;
    return h('div', { class: 'wr-fig', role: 'img', 'aria-label': `${title}: ${base}. Lengths in order: ${r.list.slice(0, 60).map(s => s.words).join(', ')}.${r.runs.length ? ` ${plural(r.runs.length, 'stretch', 'stretches')} of sentences with almost the same length.` : ''}` }, h('p', { class: 'wr-figt' }, title), row, tip);
  };
})();

export function mountHumanize(container, { slug = 'humanize-ai-text' } = {}) {
  const opt = options(slug, DEFAULTS), choices = new Choices(); let lex = null, res = null, dead = false; if (!Array.isArray(opt.keep)) opt.keep = [];
  const ed = editor({ slug, title: 'Your text', placeholder: 'Paste the text you want to edit', sample: SAMPLE, onChange: () => typed(), stays: 'The words you keep and your settings stay.', onClear: () => choices.clear() });
  const use = btn('Edit this version', () => { const t = out.get(); choices.clear(); ed.set(t); ed.ta.focus(); announce('The result is now in the text box. Undo with Ctrl and Z.'); }, null, FLAT);
  const choose = (x, v) => { choices.set(x, v); paint(); };
  const out = resultPane({ title: 'Edited text', fileName: 'edited-text', empty: 'The edited text appears here. Changed words are marked. Select one to see other wordings or to keep your own.', onChoice: choose, use, extra: (x, close) => (x.dash || x.cat === 'format' ? null : h('button', { class: 'dv-link', type: 'button', onclick: () => { close(); keepAdd(x.from.trim().replace(/[,;:]+$/, '')); announce(`${x.from.trim().replace(/[,;:]+$/, '')} will be kept everywhere.`); } }, 'Always keep')) });
  const list = changeList({ kinds: KINDS, onChoice: choose }), flagBox = h('ol', { class: 'wr-flags' }), flagCard = card('Sentences to fix yourself', h('p', { class: 'dv-help' }, 'These need a fact, a name or a decision that only you have.'), flagBox), charts = h('div', { class: 'wr-charts' }), rhythmNote = h('p', { class: 'dv-help' }), rhythmCard = card('Sentence rhythm', rhythmNote, charts);

  const tone = seg({ label: 'Tone', value: opt.tone, choices: [{ v: 'natural', t: 'Natural' }, { v: 'casual', t: 'Casual' }, { v: 'professional', t: 'Professional' }], onInput: v => { opt.save({ tone: v }); run(); } });
  const contr = select({ label: 'Contractions', value: opt.contractions, choices: [{ v: 'auto', t: 'Match the tone' }, { v: 'use', t: 'Use them (don\u2019t)' }, { v: 'full', t: 'Write them out (do not)' }, { v: 'keep', t: 'Leave as they are' }], onInput: v => { opt.save({ contractions: v }); run(); } });
  const keep = field({ label: 'Keep these words', value: opt.keep.join(', '), help: 'Separate words or phrases with commas. They are never changed.', spellcheck: false, onInput: debounce(() => { opt.save({ keep: words(keep.get()) }); run(); }, 300) });
  const words = s => s.split(/[,\n]+/).map(x => x.trim()).filter(Boolean);
  function keepAdd(w) { const l = [...new Set([...opt.keep, w])]; opt.save({ keep: l }); keep.set(l.join(', ')); run(); out.focus(); }

  const typed = debounce(() => run(), 260);
  function run() { if (dead || !lex) return; const t = ed.get(); if (!t.trim()) { res = null; paint(); return; } try { res = humanize(t, lex, opt); choices.label(res.edits); } catch (e) { console.warn(e); out.status.set('err', 'This text could not be edited. Try a shorter part of it.'); return; } paint(); }
  function paint() {
    const t = ed.get(); if (!res) { ed.setMarks([]); out.render('', { text: '', parts: [] }); list.draw([], choices); flagCard.hidden = rhythmCard.hidden = true; use.disabled = true; if (lex) out.status.set('plain', 'Ready. Paste your text or open a file.'); return; }
    const edits = choices.apply(res.edits), r = applyEdits(t, edits); use.disabled = !edits.length;
    ed.setMarks(edits.filter(x => x.s < x.e).map((x, i) => ({ id: 'e' + i, s: x.s, e: x.e, cls: 'wr-changed' }))); out.render(t, r); list.draw(res.edits, choices);
    const a = countWords(t), b = countWords(r.text), n = new Set(edits.map(x => x.key)).size, f = res.flags.length;
    out.status.set(n || f ? 'info' : 'ok', n ? `${plural(n, 'change')}. ${a} words before, ${b} after.${f ? ` ${plural(f, 'sentence')} for you to fix below.` : ''}` : res.edits.length ? `You kept your own wording everywhere, so nothing is changed.${f ? ` ${plural(f, 'sentence')} for you to fix below.` : ''}` : f ? `Nothing to change by rule. ${plural(f, 'sentence')} for you to fix below.` : 'Nothing to change. The text has none of the habits this tool looks for.');
    flagCard.hidden = !f; flagBox.replaceChildren(...res.flags.slice(0, 60).map((x, i) => h('li', {}, h('button', { class: 'wr-snip', type: 'button', 'aria-label': 'Show in your text: ' + x.text, onclick: () => { ed.ta.focus({ preventScroll: true }); ed.ta.setSelectionRange(x.s, x.e); ed.setMarks([{ id: 'f' + i, s: x.s, e: x.e, cls: 'on' }]); ed.reveal('f' + i); ed.el.scrollIntoView({ block: 'nearest' }); } }, x.text), x.why.map(w => h('p', { class: 'wr-why' }, FLAG_WHY[w])))));
    const r1 = rhythm(t), r2 = rhythm(r.text), max = Math.max(r1.max, r2.max, 10); rhythmCard.hidden = r1.list.length < 4; if (!rhythmCard.hidden) { charts.replaceChildren(chart('Your text', r1, max), chart('Edited text', r2, max)); rhythmNote.textContent = r2.runs.length ? 'Each bar is one sentence. The dark amber bars are four or more sentences in a row with almost the same length. Mix in a short one.' : r2.varied ? 'Each bar is one sentence. Long and short sentences are mixed.' : 'Each bar is one sentence. Most of them are close to the same length. A few short ones would vary the pace.'; }
  }

  const kinds = h('fieldset', { class: 'wr-set wr-two' }, h('legend', { class: 'wr-leg' }, 'Change these'), Object.entries(KINDS).filter(([k]) => k !== 'contraction').map(([k, v]) => check({ label: v, value: opt.kinds.includes(k), onInput: on => { opt.save({ kinds: on ? [...opt.kinds, k] : opt.kinds.filter(x => x !== k) }); run(); } }).el), check({ label: 'Everyday words (\u201Cbuy\u201D for \u201Cpurchase\u201D)', value: opt.simpler, onInput: v => { opt.save({ simpler: v }); run(); } }).el);
  const TONE = { natural: 'plain and natural', casual: 'relaxed and friendly', professional: 'clear and professional' }, ai = aiCard({ onUse: t => { choices.clear(); ed.set(t); ed.ta.focus(); } });
  const panel = aiPanel({ label: 'Rewrite it with on-device AI', about: 'Your browser can also rewrite whole sentences, starting from the edited text.', getPrompt: () => (out.get().trim() ? { system: `You are an editor. Rewrite the text so it reads ${TONE[opt.tone]}. Use plain words, active verbs and sentences of different lengths. Remove stock phrases and filler. Keep every fact, name, number and quotation exactly as it is, and do not add new claims.${opt.keep.length ? ` Never change these words: ${opt.keep.join(', ')}.` : ''} Keep the paragraph breaks. Reply with the rewritten text only.`, user: out.get() } : null), onResult: ai.show });
  const el = root(container, bench([tone, contr, h('div', { class: 'wr-keep' }, keep.el)], ed.el, out.el),
    h('p', { class: 'dv-safe' }, icon('shield', 'sm'), h('span', {}, 'The rules run in this browser. Your text is not uploaded. It is kept on this device until you press Clear. The words you keep and your settings stay after that.')),
    flagCard, rhythmCard, list.el, panel.el, ai.el, more('What to change', kinds),
    more('What this tool does and does not do', h('p', { class: 'dv-help' }, 'It is an editor with fixed rules. It finds habits that make writing sound generated, such as stock phrases, inflated words and rows of long dashes, and replaces them with plain wording. Text inside quotation marks, numbers, links and the words you list are left alone.'), h('p', { class: 'dv-help' }, 'It does not check who or what wrote a text, and it makes no promise about AI detection tools. Follow the rules of your school, publisher or employer on using AI, and say so when you used it.'), h('p', { class: 'dv-help' }, 'Good writing also needs your own facts and opinions. The list of sentences to fix yourself shows where they are missing.')));
  out.status.set('info', 'Opening the word list\u2026'); ed.start(); paint();
  const load = () => lexicon().then(l => { if (dead) return; lex = l; run(); }).catch(e => { if (dead) return; console.warn(e); out.status.set('err', 'The word list could not be loaded.', h('button', { class: 'dv-link', type: 'button', onclick: () => { out.status.set('info', 'Opening the word list\u2026'); load(); } }, 'Try again')); }); load();
  return () => { dead = true; ed.destroy(); out.destroy(); panel.destroy(); el.remove(); };
}
