// Headline Generator: fills a large set of written patterns with the writer's own facts. Every line can be edited, saved and copied.
import { h, icon, announce, field, select, seg, debounce, copyButton, downloadButton, copyText } from '../../ui.js';
import { csvBlob } from '../pro/lib.js';
import { FORMATS, GROUPS, PATTERN_COUNT, headlines, order, verdict, readTopic, articleChoice, context } from './gen-headlines.js';
import { gapNodes, focusField, saver, load, undoBar, more, ib, grow, aiBlock, AI_RULES, px, jumpTo } from './gen-ui.js';
import { isClause, clean, len } from './gen-lang.js';

const EXAMPLE = { topic: 'standing desk', audience: 'people who work from home', benefit: 'sit less during the day', number: '7', time: '10 minutes', problem: 'back pain', alt: 'desk converter', brand: 'Upwell', offer: '', kind: '', article: true };
const PER = globalThis.innerWidth < 600 ? 3 : 5;

export function mountHeadline(container, { slug = 'headline-generator' } = {}) {
  const S = Object.assign({ v: {}, format: 'blog', cas: 'sentence', group: 'all', fav: [], seed: 0 }, load(slug, {})), undo = undoBar(), F = {}, edits = new Map(), open = new Set(); let list = [], ctx = {};
  const sv = saver(slug, () => S), touch = debounce(() => { read(); render(); }, 140);
  const f = (k, o) => { F[k] = field({ ...o, value: S.v[k] || '', onInput: touch }); return F[k].el; };

  const kindSel = select({ label: 'Your topic is', value: S.v.kind || '', choices: [{ v: '', t: 'Decide for me' }, { v: 'd', t: 'Something people do' }, { v: 'b', t: 'Something people buy' }, { v: 's', t: 'A subject or idea' }], onInput: () => { read(); render(); } });
  const artIn = h('input', { type: 'checkbox', onchange: () => { S.v.article = artIn.checked; S.v.artSet = true; render(); } }), artT = h('span'), art = h('label', { class: 'wg-tick', hidden: true }, artIn, artT);
  const warn = h('p', { class: 'wg-hint', role: 'status' });
  const form = h('section', { class: 'card panel wg-form', 'aria-label': 'What the headline is about' },
    h('h2', {}, 'What is it about?'),
    f('topic', { label: 'Topic', placeholder: 'standing desk', help: 'A thing, an activity or a subject. Use capitals only for names.' }), art,
    f('audience', { label: 'Who is it for?', placeholder: 'people who work from home' }),
    f('benefit', { label: 'What do they get?', placeholder: 'sit less during the day', help: 'Start with an action, such as "save money".' }), warn,
    f('number', { label: 'How many tips, items or ways?', placeholder: '7', inputmode: 'numeric', help: 'Use the real number in your piece.' }),
    more('More facts for more ideas', 'time, problem, brand', kindSel.el, f('time', { label: 'How long does it take?', placeholder: '10 minutes' }), f('problem', { label: 'What problem does it solve?', placeholder: 'back pain' }), f('alt', { label: 'What do people compare it with?', placeholder: 'desk converter' }), f('brand', { label: 'Brand or name', placeholder: 'Upwell' }), f('offer', { label: 'Your offer', placeholder: '20% off until Friday' })),
    h('div', { class: 'wg-row' }, h('button', { class: 'btn btn-quiet btn-sm', type: 'button', onclick: () => swap({ ...EXAMPLE }, 'Example added.') }, 'Try an example'), h('button', { class: 'btn btn-text btn-sm', type: 'button', onclick: () => swap({}, 'Form cleared.') }, 'Clear')), undo.el, sv.el, jumpTo('Go to the headlines', () => ideasBox));

  const format = seg({ label: 'Where will it appear?', value: S.format, choices: FORMATS.map(x => ({ v: x.v, t: x.t, d: x.note })), onInput: v => { S.format = v; S.group = 'all'; open.clear(); render(); ownRun(); } });
  const cas = seg({ label: 'Capital letters', value: S.cas, choices: [{ v: 'sentence', t: 'Sentence case' }, { v: 'title', t: 'Title Case' }], onInput: v => { S.cas = v; edits.clear(); render(); } });
  const groupSel = select({ label: 'Kind of headline', value: 'all', choices: [{ v: 'all', t: 'All kinds' }], onInput: v => { S.group = v; render(); } });
  const count = h('p', { class: 'wg-count', role: 'status' }), ideas = h('div', { class: 'wg-ideas' });
  const mix = h('button', { class: 'btn btn-quiet btn-sm', type: 'button', onclick: () => { S.seed = Date.now() % 1e6; open.clear(); render(); announce('Showing a different mix of ideas.'); } }, icon('rotr', 'sm'), 'Show a different mix');

  // ---- saved headlines ----
  const favList = h('ol', { class: 'wg-favs' }), favN = h('span'), favBox = h('section', { class: 'card panel', 'aria-label': 'Saved headlines' }, h('h2', {}, 'Saved ', favN), favList,
    h('div', { class: 'lt-bar' }, copyButton(() => S.fav.map(x => x.t).join('\n'), 'Copy all'), downloadButton(() => S.fav.map(x => x.t).join('\n') + '\n', 'headlines.txt', 'Download .txt'), downloadButton(() => csvBlob([['Headline', 'Where', 'Characters'], ...S.fav.map(x => [x.t, FORMATS.find(y => y.v === x.f).t, len(x.t)])]), 'headlines.csv', 'Download .csv')));
  function favs() {
    favBox.hidden = !S.fav.length; favN.textContent = `(${S.fav.length})`;
    favList.replaceChildren(...S.fav.map((x, i) => { const ta = h('textarea', { class: 'wg-line', rows: 1, 'aria-label': `Saved headline ${i + 1}` }); ta.value = x.t; grow(ta); ta.addEventListener('input', () => { x.t = ta.value.replace(/\n/g, ' '); sv.later(); });
      return h('li', { class: 'wg-idea' }, ta, h('div', { class: 'wg-idea-a' }, cp(() => x.t, `Copy saved headline ${i + 1}`), ib('trash', `Remove saved headline ${i + 1}`, () => { const old = S.fav.slice(); S.fav.splice(i, 1); favs(); render(true); sv.later(); undoFav.show('Headline removed.', () => { S.fav = old; favs(); render(true); sv.later(); }); }))); }));
  }
  const undoFav = undoBar(); favBox.append(undoFav.el);
  const cp = (get, label) => { const b = ib('copy', label, async () => { const ok = await copyText(get()); b.replaceChildren(icon(ok ? 'check' : 'alert', 'sm')); announce(ok ? 'Copied.' : 'Could not copy. Select the text and copy it yourself.'); setTimeout(() => b.replaceChildren(icon('copy', 'sm')), 1500); }); return b; };

  // ---- one idea ----
  const facts = (t, el) => { const p = px(t), v = verdict(t, S.format, p); el.className = 'wg-fact' + (v.bad ? ' bad' : v.warn ? ' warn' : ''); el.replaceChildren(v.bad || v.warn ? icon('alert', 'sm') : '', h('span', {}, `${len(t)} characters${S.format === 'blog' || S.format === 'product' ? `, about ${p} pixels` : ''}. ${v.t}`)); };
  function idea(x) {
    const val = edits.get(x.id) || x.text, ta = h('textarea', { class: 'wg-line', rows: 1, 'aria-label': 'Headline, editable' }), m = h('p'), star = ib('check', 'Save this headline', () => { const t = ta.value.trim(), at = S.fav.findIndex(y => y.t === t && y.f === S.format); if (at >= 0) { S.fav.splice(at, 1); announce('Removed from saved.'); } else { S.fav.push({ t, f: S.format }); announce('Saved.'); } favs(); mark(); sv.later(); }, { cls: 'wg-keep' });
    const mark = () => { const on = S.fav.some(y => y.t === ta.value.trim() && y.f === S.format); star.dataset.on = on ? '1' : ''; star.replaceChildren(icon(on ? 'check' : 'wgplus', 'sm'), h('span', {}, on ? 'Saved' : 'Save')); star.setAttribute('aria-label', `${on ? 'Saved' : 'Save'}: ${ta.value}`); star.title = on ? 'Remove from saved' : 'Save'; };
    ta.value = val; grow(ta); facts(val, m); mark();
    ta.addEventListener('keydown', e => { if (e.key === 'Enter') e.preventDefault(); });
    ta.addEventListener('input', () => { edits.set(x.id, ta.value); facts(ta.value, m); mark(); });
    return h('li', { class: 'wg-idea' }, h('div', { class: 'wg-idea-m' }, ta, m), h('div', { class: 'wg-idea-a' }, star, cp(() => ta.value, 'Copy: ' + val)));
  }
  function read() { for (const k in F) S.v[k] = F[k].get(); S.v.kind = kindSel.get(); }
  function render(keep) {
    if (keep !== true) sv.later();
    const o = { ...S.v, kind: S.v.kind || undefined, article: S.v.artSet ? S.v.article : undefined }, t = clean(o.topic), r = headlines(o, S.format, S.cas); list = order(r.list, S.seed); ctx = r.ctx;
    const g = readTopic(t).guess, name = { d: 'something people do', b: 'something people buy', s: 'a subject or idea' }; kindSel.input.options[0].textContent = t ? `Decide for me (${name[g]})` : 'Decide for me';
    const ac = t && readTopic(t, o.kind).kind === 's' ? articleChoice(t) : null; art.hidden = !ac; if (ac) { artT.textContent = `Write it as "${ac.text}"`; artIn.checked = S.v.artSet ? !!S.v.article : ac.on; }
    warn.textContent = clean(o.benefit) && isClause(o.benefit) ? 'Shorten "What do they get?" to an action, such as "sleep better", so it can be used in a headline.' : clean(o.number) && !ctx.N ? 'Use a number from 2 to 999.' : '';
    const groups = [...new Set(list.map(x => x.g))]; if (!groups.includes(S.group)) S.group = 'all';
    groupSel.input.replaceChildren(h('option', { value: 'all' }, `All kinds (${list.length})`), ...groups.map(k => h('option', { value: k }, `${GROUPS[k][0]} (${list.filter(x => x.g === k).length})`))); groupSel.set(S.group);
    mix.disabled = !list.length; groupSel.input.disabled = !list.length;
    if (!t) { count.textContent = ''; ideas.replaceChildren(h('div', { class: 'wg-blank' }, h('p', { class: 'wg-blank-t' }, 'Type a topic to see headline ideas.'), h('p', {}, `The tool has ${PATTERN_COUNT} headline patterns. It uses only the ones your facts can fill, so each extra answer unlocks more.`))); return; }
    if (!list.length) { count.textContent = 'No ideas yet.'; ideas.replaceChildren(h('div', { class: 'wg-blank' }, h('p', { class: 'wg-blank-t' }, S.format === 'product' ? 'Product page headlines need something people can buy.' : 'Add one more fact to see ideas.'), S.format === 'product' ? h('button', { class: 'btn btn-quiet btn-sm', type: 'button', onclick: () => { kindSel.set('b'); read(); render(); announce('Topic set to something people buy.'); } }, 'My topic is something people buy') : h('p', {}, 'Who it is for and what they get help most.'))); return; }
    const ct = `${list.length} ideas from your facts.`; if (count.textContent !== ct) count.textContent = ct;
    const miss = [['audience', 'A', 'Who is it for?'], ['benefit', 'B', 'What do they get?'], ['number', 'N', 'How many tips or items?'], ['problem', 'P', 'What problem does it solve?']].filter(x => !ctx[x[1]]);
    ideas.replaceChildren(...(miss.length ? [h('p', { class: 'wg-unlock' }, 'Answer to unlock more: ', ...miss.map(m => gapNodes(`\uE000${m[0]}\uE001${m[2]}\uE002`, k => focusField(F[k].input))).flat())] : []),
      ...(S.group === 'all' ? groups : [S.group]).map(k => { const all = list.filter(x => x.g === k), lim = S.group !== 'all' || open.has(k) ? all.length : PER, ol = h('ul', { class: 'wg-list' }, all.slice(0, lim).map(idea));
        const btn = all.length > lim ? h('button', { class: 'btn btn-text btn-sm', type: 'button', onclick: () => { open.add(k); const first = ol.children.length; ol.append(...all.slice(lim).map(idea)); btn.remove(); ol.children[first].querySelector('textarea').focus(); } }, icon('down', 'sm'), `Show ${all.length - lim} more in ${GROUPS[k][0].toLowerCase()}`) : null;
        return h('section', { class: 'wg-group' }, h('h3', {}, GROUPS[k][0]), h('p', { class: 'wg-why' }, GROUPS[k][1]), ol, btn); }));
  }
  function swap(v, msg) { read(); const old = { ...S.v }; put(v); undo.show(msg, () => put(old)); }
  function put(v) { S.v = { ...v }; for (const k in F) F[k].set(v[k] || ''); kindSel.set(v.kind || ''); edits.clear(); open.clear(); render(); }

  // ---- check your own ----
  const ownM = h('p', { class: 'wg-fact' }), own = field({ label: 'Your headline', placeholder: 'Type or paste a headline', onInput: () => ownRun() });
  const ownRun = () => { const t = own.get().trim(); if (!t) ownM.replaceChildren(); else facts(t, ownM); };
  const ownBox = more('Check a headline you already have', 'length and cut-off', own.el, ownM, h('p', { class: 'help' }, 'This checks length only. It cannot tell you how many people will click.'));
  const ai = aiBlock({ label: 'Suggest more with on-device AI', about: 'Writes ten more headlines. It is asked to use only the facts in the form.', useLabel: 'Save these headlines',
    getPrompt: () => (clean(S.v.topic) ? { system: 'You write headlines. ' + AI_RULES + ' Write one headline per line, without numbers in front.', user: `Write 10 headlines for: ${FORMATS.find(x => x.v === S.format).t}.\n${[['Topic', 'topic'], ['Reader', 'audience'], ['Benefit', 'benefit'], ['Number of items', 'number'], ['Time it takes', 'time'], ['Problem it solves', 'problem'], ['People compare it with', 'alt'], ['Brand or name', 'brand'], ['Offer', 'offer']].filter(x => clean(S.v[x[1]])).map(x => `${x[0]}: ${clean(S.v[x[1]])}`).join('\n')}` } : null),
    onUse: (t, box) => { const ls = t.split('\n').map(x => clean(x).replace(/^(?:\d+[.)]|[-*\u2022])\s*/, '').replace(/^"|"$/g, '')).filter(Boolean); S.fav.push(...ls.map(x => ({ t: x, f: S.format }))); box.hidden = true; favs(); render(true); sv.later(); announce(`${ls.length} headlines saved.`); } });

  const ideasBox = h('section', { class: 'card panel', 'aria-label': 'Headline ideas' }, h('div', { class: 'wg-bar' }, format.el, h('div', { class: 'wg-bar-2' }, cas.el, groupSel.el)), h('div', { class: 'wg-row wg-between' }, count, mix), ideas);
  container.append(h('div', { class: 'wg wg-cols wg-cols-a' }, form, h('div', { class: 'wg-side' }, favBox,
    ideasBox, h('section', { class: 'card panel wg-tight' }, ownBox), ai.el)));
  favs(); render();
  return () => { sv.now(); ai.destroy(); container.replaceChildren(); };
}
