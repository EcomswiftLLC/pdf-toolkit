// Paraphrasing tool: rewrites phrase by phrase from tables, with a choice of wordings on every changed word. Everything runs in this browser.
import { h, icon, announce, debounce, btn, bench, more, FLAT, seg, field, root, editor, options, lexicon, plural, countWords, aiPanel, aiCard } from './shared.js';
import { paraphrase, untouched, MODES, KINDS } from './paraphrase-core.js';
import { Choices, resultPane, changeList, applyEdits } from './rewrite-ui.js';

const SAMPLE = `If you need to change your booking, contact our front desk. The office is located in the main building, and it is open from 8 a.m. to 6 p.m. on weekdays. A significant number of guests ask for a late checkout, which costs an additional $25.

Due to the fact that the pool is being repaired, it will remain closed until 14 June. We are able to offer guests free entry to the public pool next door. It is a large pool. It has a separate area for children.

Please inform us in advance if you require a parking space. We will attempt to find one close to the entrance.`;

export function mountParaphrase(container, { slug = 'paraphrasing-tool' } = {}) {
  const opt = options(slug, { mode: 'simpler', amount: 2, keep: [] }), choices = new Choices(); let lex = null, res = null, dead = false; if (!Array.isArray(opt.keep)) opt.keep = []; if (!MODES[opt.mode]) opt.mode = 'simpler';
  const ed = editor({ slug, title: 'Your text', placeholder: 'Type or paste the text you want to put another way', sample: SAMPLE, onChange: () => typed(), stays: 'Locked words and settings stay.', onClear: () => choices.clear() });
  const use = btn('Edit this version', () => { const t = out.get(); choices.clear(); ed.set(t); ed.ta.focus(); announce('The result is now in the text box. Undo with Ctrl and Z.'); }, null, FLAT);
  const choose = (x, v) => { choices.set(x, v); paint(); };
  const out = resultPane({ title: 'New wording', fileName: 'paraphrased-text', empty: 'The new wording appears here. Changed words are marked. Select one to see other wordings, bring your own back or lock it.', onChoice: choose, use, extra: (x, close) => (x.dash || !/^(?:word|phrase|contraction)$/.test(x.cat) || !x.from.trim() || x.pair !== undefined ? null : h('button', { class: 'dv-link', type: 'button', onclick: () => { close(); const w = x.from.trim().replace(/[,;:]+$/, ''), l = [...new Set([...opt.keep, w])]; opt.save({ keep: l }); keep.set(l.join(', ')); run(); out.focus(); announce(`${w} is locked.`); } }, `Lock \u201C${x.from.trim().replace(/[,;:]+$/, '')}\u201D`)) });
  const list = changeList({ kinds: KINDS, onChoice: choose });
  const about = h('p', { class: 'wr-bar-note' }, MODES[opt.mode].d), mode = seg({ label: 'Make it', value: opt.mode, class: 'wr-modes', choices: Object.entries(MODES).map(([v, m]) => ({ v, t: m.t })), onInput: v => { choices.clear(); opt.save({ mode: v }); about.textContent = MODES[v].d; run(); } });
  const amount = seg({ label: 'Change', value: String(opt.amount), choices: [{ v: '1', t: 'A little' }, { v: '2', t: 'More' }], onInput: v => { opt.save({ amount: +v }); run(); } });
  const keep = field({ label: 'Locked words', value: opt.keep.join(', '), help: 'Separate words or phrases with commas. They are never changed.', spellcheck: false, onInput: debounce(() => { opt.save({ keep: keep.get().split(/[,\n]+/).map(x => x.trim()).filter(Boolean) }); run(); }, 300) });

  const typed = debounce(() => run(), 260);
  function run() { if (dead || !lex) return; const t = ed.get(); if (!t.trim()) { res = null; paint(); return; } try { res = paraphrase(t, lex, opt); choices.label(res.edits); } catch (e) { console.warn(e); out.status.set('err', 'This text could not be reworded. Try a shorter part of it.'); return; } paint(); }
  function paint() {
    const t = ed.get(); if (!res) { ed.setMarks([]); out.render('', { text: '', parts: [] }); list.draw([], choices); use.disabled = true; if (lex) out.status.set('plain', 'Ready. Paste your text or open a file.'); return; }
    const edits = choices.apply(res.edits), r = applyEdits(t, edits), n = new Set(edits.map(x => x.key)).size, a = countWords(t), b = countWords(r.text), same = untouched(res.c, edits); use.disabled = !n;
    ed.setMarks(edits.filter(x => x.s < x.e).map((x, i) => ({ id: 'e' + i, s: x.s, e: x.e, cls: 'wr-changed' }))); out.render(t, r); list.draw(res.edits, choices);
    out.status.set(n ? 'info' : 'warn', n ? `${plural(n, 'change')}. ${a} words before, ${b} after.${same ? ` ${plural(same, 'sentence')} left as ${same === 1 ? 'it was' : 'they were'}.` : ''}` : res.edits.length ? 'You kept your own wording everywhere, so nothing is changed.' : 'No safe change found for this text in this mode. Try another mode.');
  }
  const ai = aiCard({ onUse: t => { choices.clear(); ed.set(t); ed.ta.focus(); } }), HOW = { simpler: 'in simple, everyday words with short sentences', shorter: 'in fewer words, keeping every point', formal: 'in a formal, businesslike tone', casual: 'in a relaxed, friendly tone', smoother: 'so that it flows well, with varied sentences' };
  const panel = aiPanel({ label: 'Rewrite it with on-device AI', about: 'Your browser can also reword whole sentences, which goes further than the tables here.', getPrompt: () => (ed.get().trim() ? { system: `Paraphrase the text ${HOW[opt.mode]}. Keep the meaning. Keep every fact, name, number and quotation exactly as it is, and do not add anything.${opt.keep.length ? ` Never change these words: ${opt.keep.join(', ')}.` : ''} Keep the paragraph breaks. Reply with the paraphrased text only.`, user: ed.get() } : null), onResult: ai.show });
  const el = root(container, bench([h('div', { class: 'wr-modebox' }, mode.el, about), amount, h('div', { class: 'wr-keep' }, keep.el)], ed.el, out.el),
    h('p', { class: 'dv-safe' }, icon('shield', 'sm'), h('span', {}, 'The rewriting runs in this browser. Your text is not uploaded. It is kept on this device until you press Clear. Locked words and settings stay after that.')),
    list.el, panel.el, ai.el,
    more('How it works', h('p', { class: 'dv-help' }, 'The tool compares your text with tables of phrases and words that mean the same, and checks the words around each match before it swaps anything. On More, it can also move a time or a reason to the other end of a sentence, split a sentence, join two short ones, or link them another way.'), h('p', { class: 'dv-help' }, 'When it is not sure, it leaves the sentence as it is. The line under the result says how many sentences stayed the same.'), h('p', { class: 'dv-help' }, 'Numbers, links, quotations and locked words stay exactly as you wrote them. Read the result once: a word can have a shade of meaning that only you know.'), h('p', { class: 'dv-help' }, 'If the ideas come from someone else, name the source, even when the wording is new.')));
  out.status.set('info', 'Opening the word list\u2026'); ed.start(); paint();
  const load = () => lexicon().then(l => { if (dead) return; lex = l; run(); }).catch(e => { if (dead) return; console.warn(e); out.status.set('err', 'The word list could not be loaded.', h('button', { class: 'dv-link', type: 'button', onclick: () => { out.status.set('info', 'Opening the word list\u2026'); load(); } }, 'Try again')); }); load();
  return () => { dead = true; ed.destroy(); out.destroy(); panel.destroy(); el.remove(); };
}
