// Email Writer: pick a situation, fill in the facts, get a finished email. Missing facts stay visible as open questions.
import { h, icon, announce, field, textarea, select, seg, debounce, copyButton, copyText, downloadButton } from '../../ui.js';
import { GROUPS, SITUATIONS, OWN, compose, emailChecks, mailto, MAILTO_MAX } from './gen-email.js';
import { gapNodes, focusField, saver, load, undoBar, more, aiBlock, AI_RULES, meter, jumpTo, setState, grow } from './gen-ui.js';
import { plainGaps, countGaps, clean, words } from './gen-lang.js';

const TONES = [{ v: 'w', t: 'Warm' }, { v: 'n', t: 'Neutral' }, { v: 'f', t: 'Formal' }], LEN = [{ v: '1', t: 'Short' }, { v: '2', t: 'Standard' }, { v: '3', t: 'Detailed' }];
const SHARED = [['me', 'Your name', 'Dana Reed', 'name'], ['title', 'Your role (optional)', 'Customer support', 'organization-title'], ['co', 'Company (optional)', 'North Studio', 'organization'], ['contact', 'Phone or website (optional)', '555-0100', 'off']];

export function mountEmail(container, { slug = 'email-writer' } = {}) {
  const S = Object.assign({ id: '', shared: {}, v: {}, tone: 'n', length: '2', subj: {}, edit: {}, addr: {} }, load(slug, {})), sv = saver(slug, () => S), undo = undoBar();
  let fields = {}, cur = null, out = null; const sit = () => SITUATIONS.find(x => x.id === S.id);

  // ---- choose a situation ----
  const find = field({ label: 'Search situations', type: 'search', placeholder: 'refund, invoice, meeting', onInput: () => pickList() }), groups = h('div', { class: 'wg-pick' }), found = h('p', { class: 'sr', role: 'status' });
  const picker = h('section', { class: 'card panel', 'aria-label': 'Choose a situation' }, h('h2', { tabindex: '-1' }, 'What do you need to write?'), find.el, found, groups);
  function pickList() {
    const q = clean(find.get()).toLowerCase().split(' ').filter(Boolean), hit = SITUATIONS.filter(s => { const t = `${s.t} ${s.d} ${GROUPS.find(g => g[0] === s.g)[1]}`.toLowerCase(); return q.every(w => t.includes(w)); });
    found.textContent = q.length ? `${hit.length} situations found.` : '';
    groups.replaceChildren(...(hit.length ? GROUPS.map(([k, name]) => { const l = hit.filter(s => s.g === k); return l.length ? h('section', { class: 'wg-pick-g' }, h('h3', {}, name), h('ul', {}, l.map(s => h('li', {}, h('button', { type: 'button', class: 'wg-pick-b', 'aria-pressed': String(s.id === S.id), onclick: () => choose(s.id) }, h('b', {}, s.t), h('span', {}, s.d)))))) : null; }).filter(Boolean) : [h('p', { class: 'wg-why' }, 'No situation matches. Try another word, such as "price" or "late".')]));
  }
  function choose(id) { S.id = id; build(); show(false); head.focus(); announce(sit().t + '. Fill in the facts.'); sv.later(); }
  function show(pick) { picker.hidden = !pick; work.hidden = pick; if (pick) { find.set(''); pickList(); } }

  // ---- facts ----
  const head = h('h2', { tabindex: '-1' }), sub = h('p', { class: 'wg-why' }), facts = h('div'), noteEl = h('p', { class: 'wg-note' });
  const sharedF = SHARED.map(([k, l, ph, ac]) => { const f = field({ label: l, placeholder: ph, value: S.shared[k] || '', autocomplete: ac, onInput: v => { S.shared[k] = v; touch(); } }); return [k, f]; });
  const jobN = h('p', { class: 'help', hidden: true }, 'This email is about your own job, so it leaves out your role and company.');
  const mine = more('Your details', 'kept for your next email', h('div', { class: 'wg-two' }, ...sharedF.map(x => x[1].el)), jobN), sharedOf = k => sharedF.find(x => x[0] === k)[1];
  const tone = seg({ label: 'Tone', value: S.tone, choices: TONES, onInput: v => { S.tone = v; render(); } }), length = seg({ label: 'Length', value: S.length, choices: LEN, onInput: v => { S.length = v; render(); } });
  const touch = debounce(() => render(), 120), vals = () => (S.v[S.id] = S.v[S.id] || {});
  function build() {
    const s = cur = sit(); if (!s) return; const v = vals(); fields = {}; head.textContent = s.t; sub.textContent = s.d; noteEl.textContent = s.note || ''; noteEl.hidden = !s.note; const job = OWN.includes(s.id); sharedOf('title').el.hidden = sharedOf('co').el.hidden = job; jobN.hidden = !job; sharedOf('co').el.querySelector('label').textContent = JSON.stringify(s.b).includes('{co}') ? 'Company' : 'Company (optional)';
    const mk = f => { const o = { label: f.label + (f.r ? '' : ' (optional)'), placeholder: f.ph, value: v[f.k] ?? '', onInput: x => { vals()[f.k] = x; touch(); } }; const el = f.sel ? select({ ...o, value: v[f.k] || f.sel[0][0], choices: f.sel.map(c => ({ v: c[0], t: c[1] })) }) : f.t ? textarea({ ...o, rows: 2 }) : field(o); fields[f.k] = el; if (f.t && !f.sel) grow(el.input); return el.el; };
    fields.to = field({ label: s.to ? 'Their name (optional)' : 'Their name', placeholder: s.to ? 'Leave empty to greet the ' + s.to.replace(/^the /, '') : 'Sam', value: v.to || '', onInput: x => { vals().to = x; touch(); } });
    facts.replaceChildren(fields.to.el, ...s.f.map(mk)); addr.set(S.addr[S.id] || ''); render();
  }
  function example() { const s = sit(), old = { ...vals() }, oldS = { ...S.shared }; S.v[S.id] = Object.fromEntries([['to', 'Sam'], ...s.f.map(f => [f.k, f.sel ? f.sel[0][0] : f.ph])]); for (const [k, , ph] of SHARED) if (!clean(S.shared[k])) S.shared[k] = ph; syncShared(); build(); undo.show('Example added.', () => { S.v[S.id] = old; S.shared = oldS; syncShared(); build(); }); }
  function clear() { const old = vals(); S.v[S.id] = {}; build(); undo.show('Facts cleared.', () => { S.v[S.id] = old; build(); }); }
  const syncShared = () => sharedF.forEach(([k, f]) => f.set(S.shared[k] || ''));
  const goto = k => { const f = fields[k] || (sharedF.find(x => x[0] === k) || [])[1]; if (f) focusField(f.input); };

  // ---- the email ----
  const subs = h('fieldset', { class: 'wg-subs' }), subM = meter({ soft: 60, softNote: 'Many inboxes cut it here' }), body = h('div', { class: 'wg-mail-b', 'aria-label': 'Email preview', role: 'group' });
  const edS = field({ label: 'Subject', onInput: v => { S.edit[S.id].subject = v; after(); } }), edB = textarea({ label: 'Email text', rows: 14, onInput: v => { S.edit[S.id].body = v; after(); } });
  const editBtn = h('button', { class: 'btn btn-quiet btn-sm', type: 'button', onclick: toggle }), state = h('p', { class: 'wg-state', role: 'status' }), notes = h('ul', { class: 'wg-checks' }), wc = h('p', { class: 'wg-fact wg-wc' });
  const addr = field({ label: 'Their email address (optional)', type: 'email', placeholder: 'sam@example.com', onInput: v => { S.addr[S.id] = v; after(); } });
  const open = h('a', { class: 'btn btn-quiet btn-sm', href: '#' }, icon('wgmail', 'sm'), h('span')), openN = h('p', { class: 'help' });
  const text = () => (S.edit[S.id] ? S.edit[S.id].body : plainGaps(out.text)), subject = () => (S.edit[S.id] ? S.edit[S.id].subject : plainGaps(out.subjects[S.subj[S.id] || 0] || out.subjects[0]));
  function toggle() {
    if (S.edit[S.id]) { const old = S.edit[S.id]; delete S.edit[S.id]; render(); undo2.show('Your edits were removed.', () => { S.edit[S.id] = old; render(); }); editBtn.focus(); }
    else { S.edit[S.id] = { subject: subject(), body: text() }; render(); edB.input.focus(); announce('You can now edit the text. The facts form no longer changes it.'); }
  }
  const undo2 = undoBar();
  function render() {
    if (!cur) return; out = compose(S.id, { ...S.shared, ...vals() }, { tone: S.tone, length: +S.length }); const e = S.edit[S.id]; if ((S.subj[S.id] || 0) >= out.subjects.length) S.subj[S.id] = 0;
    subs.hidden = body.hidden = !!e; edS.el.hidden = edB.el.hidden = !e; editBtn.replaceChildren(icon(e ? 'rotl' : 'annotate', 'sm'), e ? 'Go back to the form version' : 'Edit by hand');
    if (e) { if (edS.get() !== e.subject) edS.set(e.subject); if (edB.get() !== e.body) edB.set(e.body); }
    else {
      subs.replaceChildren(h('legend', {}, 'Subject'), ...out.subjects.map((s, i) => { const r = h('input', { type: 'radio', name: 'wg-subj', checked: i === (S.subj[S.id] || 0), 'aria-label': plainGaps(s), onchange: () => { S.subj[S.id] = i; after(); } }); return h('div', { class: 'wg-sub' }, h('label', {}, r), h('span', { onclick: ev => { if (ev.target.closest('.wg-gap')) return; r.checked = true; S.subj[S.id] = i; after(); } }, ...gapNodes(s, goto))); }));
      body.replaceChildren(...out.text.split('\n\n').map(p => { const ls = p.split('\n'), o = []; let ul = null; ls.forEach((l, i) => { if (/^\u2022 /.test(l)) { if (!ul) o.push(ul = h('ul')); ul.append(h('li', {}, ...gapNodes(l.slice(2), goto))); } else { ul = null; o.push(h('p', { class: i ? 'on' : '' }, ...gapNodes(l, goto))); } }); return h('div', {}, ...o); }));
    }
    after();
  }
  function after() {
    const e = S.edit[S.id], t = text(), s = subject(), n = e ? (t.match(/\[[^\]\n]*\?\]/g) || []).length : countGaps(out.text); subM.set(s); subM.el.hidden = !e && countGaps(out.subjects[S.subj[S.id] || 0] || '') > 0;
    setState(state, n, e ? 'Look for the square brackets.' : '', 'No open questions.'); wc.textContent = `${words(t)} words`;
    notes.replaceChildren(...emailChecks(e ? t : out.text, e ? s : (out.subjects[S.subj[S.id] || 0] || ''), vals(), cur).map(x => h('li', {}, icon('info', 'sm'), h('span', {}, x))));
    const full = mailto(addr.get(), s, t), long = full.length > MAILTO_MAX; open.href = long ? mailto(addr.get(), s, '') : full; open.lastChild.textContent = long ? 'Open with the subject only' : 'Open in my email app';
    openN.textContent = long ? 'This email is too long for some email apps to receive through a link. Copy the text, open your email app here, then paste.' : ''; openN.hidden = !long; sv.later();
  }
  open.addEventListener('click', async () => { if (open.lastChild.textContent.startsWith('Open with')) { const ok = await copyText(text()); announce(ok ? 'The text is copied. Paste it into your email.' : ''); } });
  const ai = aiBlock({ label: 'Smooth the wording with on-device AI', about: 'Rewrites this email so it flows better. It is asked to use only your facts.', useLabel: 'Use this text',
    getPrompt: () => ({ system: 'You edit business emails. Keep the greeting, the sign-off and every fact. ' + AI_RULES, user: `Tone: ${TONES.find(x => x.v === S.tone).t.toLowerCase()}.\n\n${text()}` }),
    onUse: (t, box) => { S.edit[S.id] = { subject: subject(), body: t }; box.hidden = true; render(); announce('The AI text is now in the editor.'); edB.input.focus(); } });

  const work = h('div', { class: 'wg-cols wg-cols-b', hidden: true },
    h('section', { class: 'card panel', 'aria-label': 'Facts' }, h('div', { class: 'wg-row wg-between wg-head' }, head, h('button', { class: 'btn btn-quiet btn-sm', type: 'button', onclick: () => { show(true); picker.querySelector('h2').focus(); } }, 'Change situation')), sub, noteEl, facts, mine,
      h('div', { class: 'wg-row' }, h('button', { class: 'btn btn-quiet btn-sm', type: 'button', onclick: example }, 'Try an example'), h('button', { class: 'btn btn-text btn-sm', type: 'button', onclick: clear }, 'Clear')), undo.el, sv.el, jumpTo('Go to the email', () => work.children[1].firstChild)),
    h('div', { class: 'wg-side' }, h('section', { class: 'card panel', 'aria-label': 'Your email' }, h('div', { class: 'wg-two' }, tone.el, length.el), h('div', { class: 'wg-mail' }, subs, edS.el, subM.el, body, edB.el), wc, state, notes,
      h('div', { class: 'lt-bar' }, copyButton(() => text(), 'Copy email', 'btn btn-primary btn-sm'), copyButton(() => subject(), 'Copy subject'), editBtn), undo2.el, h('div', { class: 'wg-send' }, addr.el, open, openN), downloadButton(() => `Subject: ${subject()}\n\n${text()}\n`, () => `${S.id}-email.txt`, 'Download .txt')), ai.el));
  container.append(h('div', { class: 'wg' }, picker, work));
  if (sit()) { build(); show(false); } else show(true);
  return () => { sv.now(); ai.destroy(); container.replaceChildren(); };
}
