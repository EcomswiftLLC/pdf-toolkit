// Article Writer: interviews the writer, then arranges the answers into a structured draft. Several drafts, saved in this browser.
import { h, icon, announce, field, textarea, select, seg, check, debounce, copyButton, copyText, downloadButton, uid } from '../../ui.js';
import { fileSafe } from '../pro/lib.js';
import { TYPES, TONES, LENGTHS, SECTION, addable, defaultSections, assemble, articleContext, metaFor, articleChecks, toHtml, toMarkdown, toText, sectionMd } from './gen-article.js';
import { gapNodes, focusField, saver, load, undoBar, more, ib, meter, aiBlock, AI_RULES, px, jumpTo, setState, grow } from './gen-ui.js';
import { plainGaps, hasGap, clean, titleCase } from './gen-lang.js';

const MAX = 30, id = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const fresh = (type = 'howto') => ({ id: id(), type, topic: '', topic2: '', alt: '', keyword: '', reader: '', tone: 'n', length: 2, title: '', pick: 0, metaT: '', metaD: '', link: true, v: {}, sections: defaultSections(type).map(k => ({ u: id(), k })) });
const rowKeys = d => d.sub.map(s => s.k), full = r => Object.values(r).some(x => clean(x));

export function mountArticle(container, { slug = 'article-writer' } = {}) {
  let S = load(slug, null); if (!S || !Array.isArray(S.drafts) || !S.drafts.length) S = { cur: '', drafts: [fresh()] }; S.drafts = S.drafts.filter(d => TYPES[d.type] && Array.isArray(d.sections)); if (!S.drafts.length) S.drafts = [fresh()];
  let A = S.drafts.find(d => d.id === S.cur) || S.drafts[0]; S.cur = A.id;
  const sv = saver(slug, () => S), undo = undoBar(), undoS = undoBar(); let D = null, first = null; const open = new Set([A.sections[0]?.u]), refs = new Map();
  const changed = debounce(() => draw(), 160), touch = () => { A.t = Date.now(); changed(); };

  // ---- drafts ----
  const pick = select({ label: 'Draft', value: A.id, choices: [{ v: A.id, t: '' }], onInput: v => go(v) });
  const nameOf = d => clean(d.name) || clean(d.title) || clean(d.topic) || 'Untitled draft';
  const names = () => { pick.input.replaceChildren(...S.drafts.map(d => h('option', { value: d.id }, `${nameOf(d).slice(0, 70)} (${TYPES[d.type].t.toLowerCase()})`))); pick.set(A.id); };
  function go(v) { A = S.drafts.find(d => d.id === v); S.cur = v; open.clear(); open.add(A.sections[0]?.u); load1(); }
  function addDraft(d, msg) { if (S.drafts.length >= MAX) { announce(`You can keep ${MAX} drafts. Delete one first.`); undo.show(`You can keep ${MAX} drafts. Delete one first.`, () => {}); return; } S.drafts.unshift(d); go(d.id); announce(msg); F.topic.input.focus(); }
  const drafts = h('section', { class: 'wg-drafts', 'aria-label': 'Drafts' }, pick.el, h('div', { class: 'wg-row' }, h('button', { class: 'btn btn-quiet btn-sm', type: 'button', onclick: () => addDraft(fresh(A.type), 'New draft.') }, icon('wgplus', 'sm'), 'New draft'),
    h('button', { class: 'btn btn-quiet btn-sm', type: 'button', onclick: () => { const c = structuredClone(A); c.id = id(); c.name = `${nameOf(A)} (copy)`; addDraft(c, 'Draft duplicated.'); } }, 'Duplicate'),
    h('button', { class: 'btn btn-text btn-sm', type: 'button', onclick: () => { const old = S.drafts.slice(), cur = A.id; S.drafts = S.drafts.filter(d => d !== A); if (!S.drafts.length) S.drafts = [fresh()]; go(S.drafts[0].id); undo.show('Draft deleted.', () => { S.drafts = old; go(cur); }); } }, 'Delete draft')));

  // ---- the basics ----
  const F = {}, tf = (k, o) => { F[k] = field({ ...o, value: A[k] || '', onInput: v => { A[k] = v; touch(); if (k === 'topic') A.name = ''; if (k === 'topic' || k === 'alt') whoLabels(); } }); return F[k].el; };
  const type = seg({ label: 'What are you writing?', value: A.type, choices: Object.entries(TYPES).map(([v, t]) => ({ v, t: t.t, d: t.d })), onInput: v => setType(v) });
  const tone = seg({ label: 'Tone', value: A.tone, choices: TONES, onInput: v => { A.tone = v; touch(); } }), length = seg({ label: 'Length', value: String(A.length), choices: LENGTHS.map(l => ({ v: String(l.v), t: l.t, d: `About ${l.w.toLocaleString('en-US')} words. Longer pieces ask more questions.` })), onInput: v => { A.length = +v; form(); touch(); } });
  const typeNote = h('p', { class: 'wg-note' });
  const basics = h('section', { class: 'card panel', 'aria-label': 'The basics' }, type.el, typeNote, h('div', { class: 'wg-two wg-basics' }, tf('topic', { label: 'Topic' }), tf('topic2', { label: 'What did they want to do?' }), tf('alt', { label: 'Second option' }), tf('keyword', { label: 'Main keyword (optional)', placeholder: 'sourdough bread', help: 'The words people would type into a search engine.' }), tf('reader', { label: 'Who will read it? (optional)', placeholder: 'busy parents' })), h('div', { class: 'wg-two' }, tone.el, length.el));
  function setType(v) {
    const old = { type: A.type, sections: A.sections, v: A.v, title: A.title }; const by = {}; A.sections.forEach(s => { by[s.k] = by[s.k] || s; }); A.type = v;
    A.sections = defaultSections(v).map(k => (['faq', 'end'].includes(k) && by[k] ? by[k] : { u: id(), k })).concat([]); const own = old.sections.filter(s => s.k === 'custom' || (s.k === 'faq' && !A.sections.includes(s) && A.v[s.u] && (A.v[s.u].rows || []).some(full))); if (own.length) A.sections.splice(A.sections.length - 1, 0, ...own); A.title = ''; A.pick = 0;
    open.clear(); open.add(A.sections[0].u); load1(); if (old.sections.some(s => (A.v[s.u] && Object.values(A.v[s.u]).some(x => (Array.isArray(x) ? x.some(full) : clean(x))))) ) undo.show(`Changed to ${TYPES[v].t.toLowerCase()}. Answers that do not fit are set aside.`, () => { Object.assign(A, old); load1(); });
  }

  // ---- questions ----
  const qs = h('ol', { class: 'wg-secs' }), who = [];
  const whoLabels = () => who.forEach(([l, i]) => { l.textContent = [A.topic, A.alt][i] || ['First option', 'Second option'][i]; });
  const vOf = u => (A.v[u] = A.v[u] || {});
  function input(f, get, set, label) {
    const o = { label: label || f.l, placeholder: f.ph, value: get(), onInput: v => { set(v); touch(); } };
    if (f.t !== 'lines' && !f.big) return field(o); const t = textarea({ ...o, rows: f.t === 'lines' ? 3 : f.big > 1 ? 4 : 2 }); grow(t.input); return t;
  }
  function rowsUI(s, f, map) {
    const v = vOf(s.u); if (!Array.isArray(v[f.k]) || !v[f.k].length) v[f.k] = [Object.fromEntries(rowKeys(f).map(k => [k, '']))]; const list = v[f.k], ol = h('ol', { class: 'wg-items' }), noun = f.num || f.add.replace(/^Add (?:an?|the) /, '').replace(/^./, m => m.toUpperCase());
    const paint = focus => { ol.replaceChildren(...list.map((r, i) => {
      const ins = f.sub.filter(x => (x.lv || 0) <= A.length || clean(r[x.k])).map(x => { const c = input(x, () => r[x.k] || '', y => { r[x.k] = y; }); map.set(`${f.k}.${i}.${x.k}`, c.input); if (x.who != null) who.push([c.el.querySelector('label'), x.who]); return c.el; });
      const mv = d => { const [x] = list.splice(i, 1); list.splice(i + d, 0, x); paint(); touch(); const b = ol.children[i + d].querySelectorAll('.wg-ib')[d < 0 ? 0 : 1]; (b.disabled ? ol.children[i + d].querySelector('input,textarea') : b).focus(); announce(`${noun} moved to position ${i + d + 1}.`); };
      return h('li', {}, h('div', { role: 'group', 'aria-label': `${noun} ${i + 1}` }, h('div', { class: 'wg-row wg-between' }, h('b', {}, `${noun} ${i + 1}`), h('div', { class: 'wg-row' }, ib('up', `Move ${noun.toLowerCase()} ${i + 1} up`, () => mv(-1), { disabled: !i }), ib('down', `Move ${noun.toLowerCase()} ${i + 1} down`, () => mv(1), { disabled: i === list.length - 1 }), ib('trash', `Remove ${noun.toLowerCase()} ${i + 1}`, () => { const old = list.slice(); list.splice(i, 1); if (!list.length) list.push(Object.fromEntries(rowKeys(f).map(k => [k, '']))); paint(); touch(); add.focus(); undoS.show(`${noun} removed.`, () => { list.splice(0, list.length, ...old); form(); touch(); }); }))), ...ins)); }));
      whoLabels(); if (focus != null) ol.children[focus].querySelector('input,textarea').focus(); };
    const add = h('button', { class: 'btn btn-quiet btn-sm', type: 'button', onclick: () => { list.push(Object.fromEntries(rowKeys(f).map(k => [k, '']))); paint(list.length - 1); touch(); } }, icon('wgplus', 'sm'), f.add); paint();
    return h('div', { class: 'wg-rowsbox' }, h('p', { class: 'wg-q' }, f.l), ol, add);
  }
  function section(s, i) {
    const d = SECTION(A.type, s.k), v = vOf(s.u), map = new Map(), n = h('small'), m = meter({ unit: 'words' }), last = A.sections.length - 1, title = h('span', {}, d.name);
    const det = h('details', { class: 'wg-sec', open: open.has(s.u) }); det.addEventListener('toggle', () => { if (det.open) open.add(s.u); else open.delete(s.u); });
    let body; if (s.own != null) { const t = textarea({ label: 'Your text for this section', rows: 10, value: s.own, help: 'Start a line with ### for a smaller heading, or with - for a list. Leave an empty line between paragraphs.', onInput: x => { s.own = x; touch(); } }); grow(t.input); map.set('own', t.input); body = [t.el]; }
    else body = d.f.filter(f => (f.lv || 0) <= A.length || clean(v[f.k])).map(f => { if (f.t === 'rows') return rowsUI(s, f, map); const c = input(f, () => v[f.k] || '', x => { v[f.k] = x; }, f.l + (f.r ? '' : ' (optional)')); map.set(f.k, c.input); return c.el; });
    const head = s.k === 'intro' && !d.h ? null : field({ label: 'Section heading', value: s.h || '', onInput: x => { s.h = x || null; touch(); } });
    const grip = h('span', { class: 'wg-grip', 'aria-hidden': 'true', title: 'Drag to move' }, icon('grip', 'sm')), li = h('li', { 'data-u': s.u }, h('div', { class: 'wg-sec-h' }, grip, ib('up', `Move section up: ${d.name}`, () => move(i, -1), { disabled: !i }), ib('down', `Move section down: ${d.name}`, () => move(i, 1), { disabled: i === last })), det);
    grip.addEventListener('pointerdown', () => { li.draggable = true; }); grip.addEventListener('pointerup', () => { li.draggable = false; });
    li.addEventListener('dragstart', e => { if (!li.draggable) return; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', d.name); qs._drag = s.u; li.classList.add('drag'); }); li.addEventListener('dragend', () => { li.draggable = false; li.classList.remove('drag'); qs._drag = null; qs.querySelectorAll('.over,.overb').forEach(x => x.classList.remove('over', 'overb')); });
    li.addEventListener('dragover', e => { if (!qs._drag) return; e.preventDefault(); const r = li.getBoundingClientRect(), b = e.clientY > r.top + r.height / 2; li.classList.toggle('over', !b); li.classList.toggle('overb', b); }); li.addEventListener('dragleave', () => li.classList.remove('over', 'overb'));
    li.addEventListener('drop', e => { if (!qs._drag) return; e.preventDefault(); const r = li.getBoundingClientRect(), after = e.clientY > r.top + r.height / 2, from = A.sections.findIndex(x => x.u === qs._drag), [x] = A.sections.splice(from, 1); let to = A.sections.findIndex(y => y.u === s.u); if (to < 0) to = i; A.sections.splice(x.u === s.u ? from : to + (after ? 1 : 0), 0, x); qs._drag = null; form(); touch(); announce(`${SECTION(A.type, x.k).name} moved.`); });
    det.append(h('summary', {}, title, n), h('div', { class: 'wg-sec-b' }, d.tip ? h('p', { class: 'wg-tip' }, d.tip) : null, ...body, head ? head.el : null, m.el,
      h('div', { class: 'wg-row' }, h('button', { class: 'btn btn-text btn-sm', type: 'button', onclick: () => { if (s.own != null) { const old = s.own; s.own = null; form(); touch(); undoS.show('The section uses your answers again.', () => { s.own = old; form(); touch(); }); } else { s.own = sectionMd(D.sections.find(x => x.u === s.u)); form(); touch(); refs.get(s.u).map.get('own').focus(); } } }, s.own != null ? 'Use my answers instead' : 'Edit this section as text'),
        h('button', { class: 'btn btn-text btn-sm', type: 'button', 'aria-label': 'Remove section: ' + d.name, onclick: () => { const old = A.sections.slice(); A.sections.splice(i, 1); form(); touch(); addSec.focus(); undoS.show(`${d.name} removed.`, () => { A.sections = old; form(); touch(); }); } }, 'Remove section'))));
    refs.set(s.u, { map, n, m, det, head }); return li;
  }
  function move(i, d) { const [x] = A.sections.splice(i, 1); A.sections.splice(i + d, 0, x); form(); touch(); const b = qs.children[i + d].querySelectorAll('.wg-sec-h .wg-ib')[d < 0 ? 0 : 1]; (b.disabled ? qs.children[i + d].querySelector('.wg-sec-h .wg-ib:not([disabled])') : b).focus(); announce(`${SECTION(A.type, x.k).name} moved to position ${i + d + 1} of ${A.sections.length}.`); }
  const addSec = h('select', { class: 'field', id: uid('as') }), addBtn = h('button', { class: 'btn btn-quiet', type: 'button', onclick: () => { const s = { u: id(), k: addSec.value }; const at = A.sections.at(-1)?.k === 'end' ? A.sections.length - 1 : A.sections.length; A.sections.splice(at, 0, s); open.add(s.u); form(); touch(); const f1 = [...refs.get(s.u).map.values()][0]; if (f1) focusField(f1); } }, 'Add section');
  const questions = h('section', { class: 'card panel', 'aria-label': 'Questions' }, h('h2', {}, 'Answer what you know'), h('p', { class: 'wg-why' }, 'Short answers are fine. Skipped questions stay in the draft as open questions, except the optional ones.'), qs, undoS.el, h('div', { class: 'wg-add' }, h('div', { class: 'opt lt-field' }, h('label', { class: 't', for: addSec.id }, 'Add a section'), addSec), addBtn));
  function form() {
    refs.clear(); who.length = 0; qs.replaceChildren(...A.sections.map(section)); whoLabels();
    const have = new Set(A.sections.map(s => s.k)); addSec.replaceChildren(h('option', { value: 'custom' }, 'Your own section'), ...addable(A.type).filter(k => !have.has(k)).map(k => h('option', { value: k }, SECTION(A.type, k).name)));
  }
  function goto(u, k) {
    if (['topic', 'alt', 'topic2'].includes(k) && F[k]) return focusField(F[k].input);
    const r = refs.get(u); if (!r) return; r.det.open = true; const el = r.map.get(k) || [...r.map].filter(([x]) => x.startsWith(k + '.')).map(x => x[1]).find(x => !x.value) || r.map.get('own'); if (el) focusField(el);
  }

  // ---- the draft ----
  const titles = h('fieldset', { class: 'wg-alts wg-titles' }), own = field({ label: 'Or write your own title', onInput: v => { A.title = v; A.name = ''; touch(); } }), tMeter = meter({ soft: 60, softNote: 'Google may cut it' });
  const paper = h('article', { class: 'wg-paper', 'aria-label': 'Draft preview' }), total = meter({ unit: 'words' }), state = h('p', { class: 'wg-state', role: 'status' }), checks = h('ul', { class: 'wg-checks wg-live' });
  const mT = field({ label: 'Search title', onInput: v => { A.metaT = v; touch(); } }), mD = textarea({ label: 'Search description', rows: 3, onInput: v => { A.metaD = v; touch(); } }), mTm = meter({ soft: 60, softNote: 'Google may cut it' }), mDm = meter({ soft: 155, softNote: 'Google may cut it' });
  const reset = h('button', { class: 'btn btn-text btn-sm', type: 'button', onclick: () => { A.metaT = A.metaD = ''; draw(); mT.input.focus(); announce('Suggestions restored.'); } }, 'Use the suggestions');
  const linkCk = check({ label: 'Add short linking sentences', value: A.link, help: 'Such as "There are four steps." They add no facts or opinions.', onInput: v => { A.link = v; touch(); } }), capCk = check({ label: 'Use Title Case for headings', value: !!A.caps, onInput: v => { A.caps = v; touch(); } });
  const copyRich = h('button', { class: 'btn btn-primary btn-sm', type: 'button' }, icon('copy', 'sm'), 'Copy article'); copyRich.addEventListener('click', async () => { let ok = false; const html = toHtml(D, meta()), txt = toText(D); try { await navigator.clipboard.write([new ClipboardItem({ 'text/html': new Blob([html], { type: 'text/html' }), 'text/plain': new Blob([txt], { type: 'text/plain' }) })]); ok = true; } catch (e) { ok = await copyText(txt); } copyRich.replaceChildren(icon(ok ? 'check' : 'alert', 'sm'), ok ? 'Copied' : 'Copy failed'); announce(ok ? 'Copied with headings and lists.' : 'Could not copy. Select the text and copy it yourself.'); setTimeout(() => copyRich.replaceChildren(icon('copy', 'sm'), 'Copy article'), 1800); });
  const meta = () => metaFor(A, D), fn = ext => () => `${fileSafe(plainGaps(D.title).replace(/[[\]?]/g, '') || 'article')}.${ext}`;
  function draw() {
    D = assemble(A); if (A.caps) { D.title = clean(A.title) || titleCase(D.title); D.sections.forEach(s => { if (s.h) s.h = titleCase(s.h); }); } D.titles = D.titles.map(t => (A.caps ? titleCase(t) : t)); if (!clean(A.title) && D.titles[A.pick]) D.title = D.titles[A.pick]; else if (!D.titles[A.pick]) A.pick = 0;
    const keep = container.getRootNode().activeElement, keepI = titles.contains(keep) ? [...titles.querySelectorAll('input')].indexOf(keep) : -1;
    titles.hidden = !D.titles.length; titles.replaceChildren(h('legend', {}, 'Title ideas'), ...D.titles.map((t, i) => h('label', {}, h('input', { type: 'radio', name: 'wg-at', checked: !clean(A.title) && i === (A.pick || 0), onchange: () => { A.pick = i; A.title = ''; own.set(''); draw(); } }), h('span', {}, t)))); if (keepI >= 0) titles.querySelectorAll('input')[keepI]?.focus();
    tMeter.el.hidden = hasGap(D.title); tMeter.set(D.title, `About ${px(D.title)} pixels wide`);
    const u0 = A.sections[0]?.u, gn = (t, u) => gapNodes(t, k => goto(u, k)), cell = (t, u) => h('td', {}, ...gn(t, u));
    paper.replaceChildren(h('h3', { class: 'wg-h1' }, ...gn(D.title, u0)), ...D.sections.flatMap(s => [s.h ? h('h4', {}, ...gn(s.h, s.u)) : null, ...s.blocks.map(b => (b.p != null ? h('p', {}, ...gn(b.p, s.u)) : b.h3 != null ? h('h5', {}, ...gn(b.h3, s.u)) : b.ul ? h('ul', {}, b.ul.map(x => h('li', {}, ...gn(x, s.u)))) : b.quote ? h('blockquote', {}, h('p', {}, ...gn(b.quote.t, s.u)), h('p', { class: 'by' }, ...gn(b.quote.by, s.u))) : b.table ? h('div', { class: 'wg-scroll', tabindex: '0', role: 'region', 'aria-label': 'Table' }, h('table', {}, h('thead', {}, h('tr', {}, b.table.head.map((x, i) => (x ? h('th', { scope: 'col' }, x) : h('td'))))), h('tbody', {}, b.table.rows.map(r => h('tr', {}, r.map((x, i) => (i ? cell(x, s.u) : h('th', { scope: 'row' }, ...gn(x, s.u))))))))) : null))]).filter(Boolean));
    first = null; for (const s of D.sections) { const r = refs.get(s.u); if (!r) continue; r.n.textContent = s.gaps ? `${s.gaps} open ${s.gaps === 1 ? 'question' : 'questions'}` : s.words ? `${s.words} words` : ''; r.n.className = s.gaps ? 'warn' : ''; r.m.set(s.words, ''); const pc = s.target ? s.words / s.target : 1; r.m.el.querySelector('i').style.width = Math.min(100, pc * 100) + '%'; r.m.el.classList.remove('no-lim'); r.m.el.querySelector('span').textContent = `${s.words} of about ${s.target} words`; if (r.head) r.head.input.placeholder = plainGaps(D.sections.find(x => x.u === s.u).h); if (!first && s.gaps) first = paper; }
    total.set(D.words); total.el.classList.remove('no-lim'); total.el.querySelector('i').style.width = Math.min(100, D.words / D.target * 100) + '%'; total.el.querySelector('span').textContent = `${D.words.toLocaleString('en-US')} of about ${D.target.toLocaleString('en-US')} words`;
    setState(state, D.gaps, '', 'No open questions. Read the draft once more before you publish.');
    const m = meta(); if (!clean(A.metaT)) mT.set(m.t); if (!clean(A.metaD)) mD.set(plainGaps(m.d)); mTm.set(mT.get(), mT.get() ? `About ${px(mT.get())} pixels wide` : ''); mDm.set(mD.get()); reset.hidden = !clean(A.metaT) && !clean(A.metaD);
    const jump = { keyword: ['Add', () => focusField(F.keyword.input)], title: ['Change title', () => focusField(own.input)], gap: ['Show the first', () => { const g = paper.querySelector('.wg-gap'); if (g) focusField(g); }], length: null };
    checks.replaceChildren(...articleChecks(A, D, m).map(c => h('li', { class: c.ok ? 'ok' : c.ok === null ? '' : 'todo' }, icon(c.ok ? 'check' : c.ok === null ? 'info' : 'alert', 'sm'), h('span', {}, h('span', { class: 'sr' }, c.ok ? 'Done: ' : c.ok === null ? 'Note: ' : 'To do: '), c.t), !c.ok && jump[c.k] ? h('button', { class: 'btn btn-text btn-sm', type: 'button', onclick: jump[c.k][1] }, jump[c.k][0]) : null)));
    const sel = aiSec.input.value; aiSec.input.replaceChildren(...D.sections.map(s => h('option', { value: s.u }, s.name))); if (D.sections.some(s => s.u === sel)) aiSec.set(sel); names(); sv.later();
  }
  const aiSec = select({ label: 'Section to rewrite with on-device AI', choices: [{ v: '', t: '' }] }), ai = aiBlock({ label: 'Rewrite this section', about: 'Smooths one section at a time. It is asked to use only what you wrote.', useLabel: 'Use this text',
    getPrompt: () => { const s = D.sections.find(x => x.u === aiSec.get()); return s && s.words ? { system: 'You edit articles. Keep lines that start with ### or - as they are. ' + AI_RULES, user: `Article: ${plainGaps(D.title)}\nReader: ${A.reader || 'general'}\nTone: ${TONES.find(t => t.v === A.tone).t}\nRewrite this section so it reads smoothly:\n\n${sectionMd(s)}` } : null; },
    onUse: (t, box) => { const s = A.sections.find(x => x.u === aiSec.get()); if (!s) return; const old = s.own; s.own = t; open.add(s.u); box.hidden = true; form(); draw(); focusField(refs.get(s.u).map.get('own')); undoS.show('AI text added to the section.', () => { s.own = old ?? null; form(); draw(); }); } });
  const aiWrap = h('div', { class: 'wg-aiw' }, aiSec.el, ai.el), aiEl = ai.el.firstChild, sync = () => { aiWrap.hidden = aiEl.hidden; }, mo = new MutationObserver(sync); mo.observe(aiEl, { attributes: true, attributeFilter: ['hidden'] }); sync();

  const draft = h('div', { class: 'wg-side' }, h('section', { class: 'card panel', 'aria-label': 'Your draft' }, h('h2', {}, 'Your draft'), state, total.el, more('Title', 'ideas from your topic', titles, own.el, tMeter.el), paper,
    h('div', { class: 'lt-bar' }, copyRich, copyButton(() => toMarkdown(D), 'Copy Markdown'), copyButton(() => toHtml(D, meta()), 'Copy HTML')), h('div', { class: 'lt-bar' }, downloadButton(() => toMarkdown(D), fn('md'), 'Download .md', 'text/markdown;charset=utf-8'), downloadButton(() => toHtml(D, meta(), true), fn('html'), 'Download .html', 'text/html;charset=utf-8'), downloadButton(() => toText(D), fn('txt'), 'Download .txt'))),
    h('section', { class: 'card panel', 'aria-label': 'Checks' }, h('h2', {}, 'Checks'), checks), h('section', { class: 'card panel', 'aria-label': 'Search listing' }, h('h2', {}, 'Search listing'), mT.el, mTm.el, h('div', { class: 'wg-gapt' }), mD.el, mDm.el, reset), aiWrap);
  function example() { const old = structuredClone(A), T = TYPES[A.type]; Object.assign(A, { topic: T.ph, topic2: T.topic2Ph || '', alt: T.altPh || '', keyword: A.type === 'howto' ? 'sourdough bread' : T.ph, reader: '', title: '', metaT: '', metaD: '' }); A.sections = defaultSections(A.type).map(k => ({ u: id(), k })); A.v = {}; for (const s of A.sections) { const v = A.v[s.u] = {}; for (const f of SECTION(A.type, s.k).f) if ((f.lv || 0) <= A.length) v[f.k] = f.t === 'rows' ? [Object.fromEntries(f.sub.map(x => [x.k, (x.lv || 0) > A.length ? '' : f === SECTION('howto', 'faq').f[0] && A.type !== 'howto' ? '' : x.ph]))] : f.ph; } open.clear(); open.add(A.sections[0].u); load1(); undo.show('Example added. It shows one short answer to each question.', () => { Object.assign(A, old); load1(); }); }
  function load1() {
    const T = TYPES[A.type]; type.set(A.type); typeNote.textContent = T.note || ''; typeNote.hidden = !T.note; tone.set(A.tone); length.set(String(A.length)); for (const k in F) F[k].set(A[k] || ''); own.set(A.title || ''); mT.set(A.metaT); mD.set(A.metaD); linkCk.set(A.link !== false); capCk.set(!!A.caps);
    const lab = (k, l, ph, show) => { F[k].el.querySelector('label').textContent = l; F[k].input.placeholder = ph || ''; F[k].el.hidden = !show; }; lab('topic', T.topic, T.ph, true); lab('topic2', T.topic2 || '', T.topic2Ph, !!T.topic2); lab('alt', (T.alt || '') + (T.altOpt ? ' (optional)' : ''), T.altPh, !!T.alt); F.keyword.input.placeholder = A.type === 'howto' ? 'sourdough bread' : T.ph; form(); draw();
  }
  basics.append(h('div', { class: 'wg-row' }, h('button', { class: 'btn btn-quiet btn-sm', type: 'button', onclick: example }, 'Try an example')), undo.el); questions.append(linkCk.el, capCk.el, sv.el, jumpTo('Go to the draft', () => draft.firstChild));
  container.append(h('div', { class: 'wg wg-side' }, drafts, basics, h('div', { class: 'wg-cols wg-cols-b' }, questions, draft))); load1();
  return () => { sv.now(); mo.disconnect(); ai.destroy(); container.replaceChildren(); };
}
