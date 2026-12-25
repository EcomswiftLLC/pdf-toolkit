// Text summarizer: picks the sentences that carry the text, word for word. Everything runs in this browser.
import { h, icon, announce, debounce, btn, bench, card, more, FLAT, seg, field, root, editor, options, plural, readingTime, copyBtn, saveMenu, pane, status, aiPanel, aiCard, num } from './shared.js';
import { range } from '../../ui.js';
import { analyse, summarize, keyPoints } from './summarize-core.js';

const SAMPLE = `City council approves new flood barrier

The city council voted 7 to 2 on Tuesday to build a flood barrier along the Harlow River. The barrier will run for 3.2 kilometers and protect about 4,800 homes. Construction is expected to begin in April and take two years.

The river has flooded the low-lying Eastgate district three times in the past ten years. The worst flood, in 2019, damaged more than 900 homes and closed the main hospital for a week. Many residents still pay higher insurance premiums because of it.

"People here watch the weather forecast every night," said Maria Olsen, who has lived in Eastgate since 1994. She said the vote was long overdue.

The barrier will cost $68 million. The state government will cover half of the cost, and the city will borrow the rest. The two council members who voted against the plan said the debt would limit spending on schools and roads.

Engineers looked at four other options, including wider drains and a new reservoir upstream. They found that the drains would not cope with a flood as large as the one in 2019. A reservoir would have cost twice as much and taken six years to finish.

Environmental groups support the barrier but want changes to the design. They worry that high walls would cut off a nesting area used by herons and otters. The city has agreed to add two gates that stay open when the water is low.

Work on the northern section will start first, because that is where the river bank is weakest. Residents can see the plans at the town hall until the end of the month. A public meeting will take place on 12 March.`;
const later = () => new Promise(r => setTimeout(r, 30));

export function mountSummarize(container, { slug = 'text-summarizer' } = {}) {
  const opt = options(slug, { by: 'sentences', count: 4, percent: 25, format: 'paragraph', focus: '' }), st = status(); let a = null, res = null, drop = new Set(), dead = false, job = 0, open = null;
  const ed = editor({ slug, title: 'Your text', placeholder: 'Paste an article, a report or your notes', sample: SAMPLE, sampleLabel: 'Sample', onChange: () => typed(), stays: 'Focus words and settings stay.', onClear: () => { drop = new Set(); } });
  const out = h('div', { class: 'wr-out wr-sum', role: 'group', tabindex: '0', 'aria-label': 'Summary text' }), pop = h('div', { class: 'wr-pop', role: 'group', 'aria-label': 'Sentence', hidden: true }), box = h('div', { class: 'wr-obox' }, out, pop);
  const text = () => (!res ? '' : opt.format === 'bullets' ? res.pick.map(s => '- ' + s.text.replace(/\s*\n\s*/g, ' ')).join('\n') : res.pick.map((s, i) => (i ? (s.p !== res.pick[i - 1].p && res.pick.length > 7 && i % 4 === 0 ? '\n\n' : ' ') : '') + s.text.replace(/\s*\n\s*/g, ' ')).join(''));

  const words = () => opt.focus.split(/[,\n]+/).map(x => x.trim()).filter(Boolean);
  const count = range({ label: 'Sentences', min: 1, max: 20, value: opt.count, onInput: v => { opt.save({ count: v }); pickSoon(); } }), percent = range({ label: 'Share of the text', min: 5, max: 60, step: 5, value: opt.percent, format: v => v + '%', onInput: v => { opt.save({ percent: v }); pickSoon(); } });
  const by = seg({ label: 'Length by', value: opt.by, choices: [{ v: 'sentences', t: 'Sentences' }, { v: 'percent', t: 'Percent' }], onInput: v => { opt.save({ by: v }); size(); pick(); } }), size = () => { count.el.hidden = opt.by !== 'sentences'; percent.el.hidden = opt.by !== 'percent'; };
  const focus = field({ label: 'Focus on', value: opt.focus, placeholder: 'For example: cost, schedule', help: 'Sentences with these words are more likely to be chosen.', onInput: debounce(() => { opt.save({ focus: focus.get() }); pick(); }, 300) });
  const format = seg({ label: 'Layout', class: 'wr-view', value: opt.format, choices: [{ v: 'paragraph', t: 'Paragraph' }, { v: 'bullets', t: 'Bullets' }], onInput: v => { opt.save({ format: v }); draw(); } });
  const back = btn('Bring back left-out sentences', () => { drop = new Set(); pick(); out.focus(); announce('All sentences are in play again.'); }, null, FLAT); back.hidden = true;
  const termBox = h('div', { class: 'wr-terms' }), pointBox = h('dl', { class: 'wr-points' }), termCard = card('Key terms', h('p', { class: 'dv-help' }, 'Select a term to focus the summary on it.'), termBox), pointCard = card('Key points', h('p', { class: 'dv-help' }, 'One sentence from the text for each main subject.'), pointBox, h('div', { class: 'dv-acts' }, copyBtn(() => (a ? keyPoints(a, 6).map(k => `- ${cap(k.term)}: ${k.s.text}`).join('\n') : ''), 'Copy key points')));
  const cap = t => t[0].toUpperCase() + t.slice(1), statBox = h('dl', { class: 'dv-facts' }), statCard = card('What you save', statBox);

  const typed = debounce(() => run(), 300), pickSoon = debounce(() => pick(), 60);
  async function run() {
    const t = ed.get(), my = ++job; drop = new Set(); if (!t.trim()) { a = res = null; draw(); return; } if (t.length > 60000) { st.set('info', 'Reading the text\u2026'); await later(); if (my !== job || dead) return; }
    a = analyse(t); count.input.max = Math.max(5, Math.min(40, a.list.length - 1)); pick();
  }
  function pick() { if (!a || dead) return; res = summarize(a, { by: opt.by, count: opt.count, percent: opt.percent, focus: words(), drop }); draw(); }
  const show = s => { ed.activate('s' + s.i); ed.reveal('s' + s.i); ed.ta.focus({ preventScroll: true }); ed.ta.setSelectionRange(s.s, s.e); ed.el.scrollIntoView({ block: 'nearest' }); };
  const hide = () => { pop.hidden = true; if (open) open.setAttribute('aria-expanded', 'false'); open = null; };
  function draw() {
    hide(); const empty = !res || !res.pick.length; out.classList.toggle('empty', empty); for (const b of acts.querySelectorAll('button')) b.disabled = empty; back.hidden = !drop.size; termCard.hidden = pointCard.hidden = statCard.hidden = empty;
    if (empty) { ed.setMarks([]); out.textContent = a ? '' : 'The summary appears here. Its sentences are also marked in your text.'; if (!a) st.set('plain', 'Ready. Paste your text or open a file.'); else if (drop.size) st.set('info', 'You left out every sentence. Bring them back to see a summary.'); else st.set('info', 'There are no full sentences to choose from. Add more text.'); return; }
    ed.setMarks(res.pick.map(s => ({ id: 's' + s.i, s: s.s, e: s.e, cls: 'wr-picked' })));
    const sent = (s, i) => { const e = h('span', { class: 'wr-sent', role: 'button', tabindex: i ? '-1' : '0', 'aria-expanded': 'false' }, s.text.replace(/\s*\n\s*/g, ' ')); e._s = s; return e; };
    out.replaceChildren(opt.format === 'bullets' ? h('ul', {}, res.pick.map((s, i) => h('li', {}, sent(s, i)))) : h('p', {}, res.pick.flatMap((s, i) => (i ? [res.pick.length > 7 && i % 4 === 0 && s.p !== res.pick[i - 1].p ? h('span', { class: 'wr-gap' }) : ' ', sent(s, i)] : [sent(s, i)]))));
    const back1 = res.pick.filter(s => s.dangle && !res.pick.some(p => p.n === s.n - 1) && s.n > 0).length, fw = words(), miss = fw.filter((_, i) => res.focusHits[i] === 0), few = a.list.length < 5;
    const msg = `${plural(res.pick.length, 'sentence')} of ${num(a.list.length)}, taken word for word. Select one to leave it out.`;
    st.set(miss.length ? 'warn' : 'info', few ? `${msg} The text is short, so there is little to leave out.` : miss.length ? `${msg} Not in the text: ${miss.join(', ')}.` : back1 ? `${msg} ${back1 === 1 ? 'One starts' : back1 + ' start'} with a word such as \u201CThey\u201D that points back. Read it in the text.` : msg);
    const save = a.words - res.words, cell = (k, v) => h('div', {}, h('dt', {}, k), h('dd', {}, v)); statBox.replaceChildren(cell('Your text', plural(a.words, 'word')), cell('Summary', plural(res.words, 'word')), cell('Share of the original', Math.round(res.words / a.words * 100) + '%'), cell('Reading time saved', save > 0 ? readingTime(save) : '0 sec'));
    const on = new Set(fw.map(x => x.toLowerCase())); termCard.hidden = !a.terms.length; termBox.replaceChildren(...a.terms.map(t => h('button', { class: 'wr-chip', type: 'button', 'aria-pressed': String(on.has(t.t.toLowerCase())), onclick: () => { const l = words(), k = l.findIndex(x => x.toLowerCase() === t.t.toLowerCase()); if (k < 0) l.push(t.t); else l.splice(k, 1); opt.save({ focus: l.join(', ') }); focus.set(opt.focus); pick(); const b = [...termBox.children].find(x => x.firstChild.textContent === t.t); if (b) b.focus(); } }, t.t, ' ', h('b', {}, String(t.n), h('span', { class: 'sr' }, t.n === 1 ? ' time' : ' times')))));
    const kp = keyPoints(a, 6); pointCard.hidden = kp.length < 2; pointBox.replaceChildren(...kp.map(k => h('div', {}, h('dt', {}, cap(k.term)), h('dd', {}, k.s.text))));
  }
  function openFor(e) {
    hide(); open = e; const s = e._s; e.setAttribute('aria-expanded', 'true'); pop.replaceChildren(h('div', { class: 'wr-fixes' }, h('button', { class: 'wr-fix', type: 'button', onclick: () => { hide(); show(s); } }, 'Show in the text'), h('button', { class: 'wr-fix', type: 'button', onclick: () => { const i = items().indexOf(e), had = new Set(res.pick.map(p => p.i)); drop.add(s.i); pick(); const fresh = !!res && res.pick.some(p => !had.has(p.i)), left = res ? res.pick.length : 0; const l = items(); focusItem(l[Math.min(i, l.length - 1)] || out); announce(fresh ? 'Left out. Another sentence took its place.' : left ? `Left out. ${plural(left, 'sentence')} left, and none took its place.` : 'Left out. No sentences are left. Bring back the ones you left out to start again.'); } }, 'Leave it out')));
    pop.hidden = false; const r = e.getClientRects()[0], b = box.getBoundingClientRect(), last = [...e.getClientRects()].pop(); pop.style.left = Math.max(6, Math.min(r.left - b.left, b.width - pop.offsetWidth - 6)) + 'px'; pop.style.top = Math.min(last.bottom - b.top + 6, Math.max(6, b.height - pop.offsetHeight - 6)) + 'px'; pop.querySelector('button').focus({ preventScroll: true });
  }
  const items = () => [...out.querySelectorAll('.wr-sent')], focusItem = el => { items().forEach(e => { e.tabIndex = -1; }); if (el !== out) el.tabIndex = 0; el.focus(); };
  out.addEventListener('click', e => { const el = e.target.closest('.wr-sent'); if (el) { if (open === el) hide(); else openFor(el); } });
  out.addEventListener('keydown', e => { const el = e.target.closest('.wr-sent'); if (!el) return; const l = items(), i = l.indexOf(el); if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openFor(el); } else if (e.key === 'ArrowDown' || e.key === 'ArrowRight') { e.preventDefault(); focusItem(l[Math.min(l.length - 1, i + 1)]); } else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') { e.preventDefault(); focusItem(l[Math.max(0, i - 1)]); } });
  pop.addEventListener('keydown', e => { if (e.key === 'Escape') { const o = open; hide(); if (o) focusItem(o); } });
  const outside = e => { if (!pop.hidden && !e.composedPath().some(n => n === pop || (n.classList && n.classList.contains('wr-sent')))) hide(); }; document.addEventListener('pointerdown', outside);

  const acts = h('span', { class: 'wr-acts' }, copyBtn(text), saveMenu(text, 'summary')), ai = aiCard({ title: 'Summary written by on-device AI', useLabel: 'Put it in the text box', onUse: t => { ed.set(t); ed.ta.focus(); } });
  const panel = aiPanel({ label: 'Write a summary with on-device AI', about: 'Your browser can also write a summary in its own words instead of choosing sentences.', getPrompt: () => (ed.get().trim() ? { system: `Summarize the text in ${opt.by === 'sentences' ? `about ${opt.count} sentences` : `about ${Math.max(20, Math.round((a ? a.words : 200) * opt.percent / 100))} words`}${opt.format === 'bullets' ? ' as a bullet list' : ''}.${words().length ? ` Focus on: ${words().join(', ')}.` : ''} Use only what the text says. Keep names and numbers exact. Reply with the summary only.`, user: ed.get() } : null), onResult: ai.show });
  const el = root(container, bench([by, h('div', { class: 'wr-size' }, count.el, percent.el), h('div', { class: 'wr-keep' }, focus.el)], ed.el, pane({ title: 'Summary', actions: [acts], body: [h('div', { class: 'wr-viewbar' }, format.el, back), box], foot: st.el, cls: 'wr-res' })),
    h('p', { class: 'dv-safe' }, icon('shield', 'sm'), h('span', {}, 'The summary is made in this browser. Your text is not uploaded. It is kept on this device until you press Clear. Focus words and settings stay after that.')),
    h('div', { class: 'wr-duo' }, statCard, termCard), pointCard, panel.el, ai.el,
    more('How it works', h('p', { class: 'dv-help' }, 'The summary is made of sentences from your text. Nothing is rewritten or added. Each sentence gets a score for how many other sentences share its subject, where it stands in the text and whether it holds your focus words. Sentences that repeat one already chosen are passed over.'), h('p', { class: 'dv-help' }, 'This works well for news, reports, essays and articles. It works less well for stories, dialogue and lists. Check the summary against the text before you rely on it.')));
  size(); ed.start(); draw(); if (ed.get().trim()) run();
  return () => { dead = true; job++; ed.destroy(); panel.destroy(); document.removeEventListener('pointerdown', outside); el.remove(); };
}
