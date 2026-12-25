// The result side of the humanizer and the paraphraser: changed words that can be clicked, a marked-up view, the list of changes.
import { h, icon, announce, btn, card, plural, copyBtn, saveMenu, pane, seg, status } from './shared.js';
import { applyEdits, matchCase } from './lang.js';

// ---------- the reader's choices ----------
// A choice is kept by the original words and their count in the text, so it survives edits elsewhere.
export class Choices {
  constructor() { this.map = new Map(); }
  clear() { this.map.clear(); }
  label(edits) { const n = new Map(), groups = new Map(); for (const x of edits) { const k = x.pair !== undefined ? 'p' + x.pair : null; if (k && groups.has(k)) { x.key = groups.get(k); continue; } const b = x.cat + '|' + x.from.toLowerCase(), i = (n.get(b) || 0) + 1; n.set(b, i); x.key = b + '#' + i; if (k) groups.set(k, x.key); } return edits; }
  of(x) { return this.map.get(x.key); }
  set(x, v) { if (v === undefined) this.map.delete(x.key); else this.map.set(x.key, v); }
  // -> edits as they will be applied; the ones that are switched off are left out
  apply(edits) { const out = []; for (const x of edits) { const c = this.map.get(x.key); if (c === false) continue; const r = typeof c === 'number' && c < x.alts.length ? x.alts[c] : x.alts[0]; out.push({ ...x, src: x, r, capNext: x.dash ? /[.?!]\s*$/.test(r) : x.capNext && (r === '' || x.split) }); } return out; }
}
const dashName = r => ({ ', ': 'a comma', ': ': 'a colon', '. ': 'a period', '; ': 'a semicolon', ' (': 'parentheses', ') ': 'parentheses' }[r]);
const bare = s => s.trim().replace(/^[.,;:]+\s*|[,;:]+$/g, '');
const moved = x => bare(x.from) || bare(x.r);
export const show = (x, r) => (x.dash && dashName(r) ? dashName(r) : x.cat === 'join' ? 'one sentence' : x.cat === 'order' ? (x.move === 'front' ? 'moved to the front' : 'moved to the end') : x.say ? x.say[1] : x.split && r.startsWith('. ') ? 'a new sentence' : r.trim() || 'nothing');
export const showFrom = x => (x.dash ? 'the dash' : x.cat === 'join' ? 'two sentences' : x.cat === 'order' ? moved(x) : x.say ? x.say[0] : x.cat === 'length' ? 'one sentence' : x.cat === 'format' ? (/\p{L}/u.test(x.from) ? x.from.trim() : x.from.trim() || 'mark') : x.from.trim());

const keepLabel = x => (x.dash ? 'Keep the dash' : x.cat === 'order' ? 'Keep my word order' : x.cat === 'join' ? 'Keep two sentences' : x.cat === 'length' ? 'Keep one sentence' : x.cat === 'voice' ? 'Keep my wording' : `Keep \u201C${x.say ? x.say[0] : bare(x.from)}\u201D`);
// what a screen reader hears on a changed word
const spoken = (x, t) => (x.cat === 'order' ? `${bare(t)}, ${show(x, x.r)}` : x.cat === 'length' ? `${bare(t) || 'Period'}, starts a new sentence` : x.cat === 'voice' ? `${bare(t)}, reworded` : `${bare(t)}, was ${bare(showFrom(x))}`) + '. Change';

// ---------- result pane ----------
// o: { title, fileName, onChoice(edit, value), extra(edit) -> buttons, views }
export function resultPane(o) {
  const out = h('div', { class: 'wr-out', role: 'group', tabindex: '0', 'aria-label': o.title }), pop = h('div', { class: 'wr-pop', role: 'group', 'aria-label': 'Other wording', hidden: true }), box = h('div', { class: 'wr-obox' }, out, pop), st = status(); let text = '', view = 'clean', parts = [], open = null, original = '';
  const hide = () => { pop.hidden = true; pop.replaceChildren(); if (open) { const e = out.querySelector(`[data-k="${open}"]`); if (e) e.setAttribute('aria-expanded', 'false'); } open = null; };
  const items = () => [...out.querySelectorAll('.wr-c')];
  function draw() {
    hide(); const f = document.createDocumentFragment(); let n = 0;
    for (const p of parts) {
      if (!p.edit) { f.append(p.t); continue; } const x = p.edit;
      if (view === 'marked') { const from = original.slice(x.s, x.e); if (from) f.append(h('del', {}, from)); if (p.t) f.append(h('ins', {}, p.t)); continue; }
      if (!p.t.trim()) { f.append(p.t); continue; } const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(p.t); f.append(m[1]);
      f.append(h('span', { class: 'wr-c wr-c-' + x.cat, role: 'button', tabindex: n ? '-1' : '0', 'data-k': String(n++), 'aria-expanded': 'false', 'aria-label': spoken(x.src, m[2]) }, m[2])); f.lastChild._x = x.src; f.append(m[3]);
    }
    if (!parts.length) out.append(); out.replaceChildren(f); out.classList.toggle('empty', !text); if (!text) out.textContent = o.empty || '';
  }
  function openFor(el) {
    const x = el._x; hide(); open = el.dataset.k; el.setAttribute('aria-expanded', 'true'); const cur = el.textContent, pick = v => { const k = +el.dataset.k; hide(); o.onChoice(x, v); const l = items(), t = l[Math.min(k, l.length - 1)] || out; focusItem(t); };
    pop.replaceChildren(h('p', {}, x.why), h('div', { class: 'wr-fixes' }, (/^(?:order|join|link|voice)$/.test(x.cat) || x.whole ? [] : x.alts).map((a, i) => (a.trim() || x.dash ? h('button', { class: 'wr-fix' + (matchCase(cur, a.trim()) === cur.trim() ? ' now' : ''), type: 'button', 'aria-pressed': String(matchCase(cur, a.trim()) === cur.trim()), onclick: () => pick(i) }, show(x, a)) : null)), h('button', { class: 'wr-fix', type: 'button', onclick: () => pick(false) }, keepLabel(x)), o.extra ? o.extra(x, () => hide()) : null));
    pop.hidden = false; const a = el.getClientRects()[0], b = box.getBoundingClientRect(), w = pop.offsetWidth, below = a.bottom - b.top + 6; pop.style.left = Math.max(6, Math.min(a.left - b.left, b.width - w - 6)) + 'px'; pop.style.top = (a.bottom + pop.offsetHeight > innerHeight - 8 && a.top - b.top > pop.offsetHeight ? a.top - b.top - pop.offsetHeight - 6 : below) + 'px';
    const first = pop.querySelector('button'); first.focus({ preventScroll: true });
  }
  const focusItem = el => { items().forEach(e => { e.tabIndex = -1; }); if (el !== out) el.tabIndex = 0; el.focus({ preventScroll: false }); };
  out.addEventListener('click', e => { const el = e.target.closest('.wr-c'); if (el) { if (open === el.dataset.k) hide(); else openFor(el); } });
  out.addEventListener('keydown', e => { const el = e.target.closest('.wr-c'); if (!el) return; const l = items(), i = l.indexOf(el); if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openFor(el); } else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); focusItem(l[Math.min(l.length - 1, i + 1)]); } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); focusItem(l[Math.max(0, i - 1)]); } });
  pop.addEventListener('keydown', e => { if (e.key === 'Escape') { const k = open; hide(); const el = out.querySelector(`[data-k="${k}"]`); if (el) focusItem(el); } });
  const outside = e => { if (!pop.hidden && !e.composedPath().some(n => n === pop || (n.classList && n.classList.contains('wr-c')))) hide(); }; document.addEventListener('pointerdown', outside);
  const vw = seg({ label: 'View', value: 'clean', choices: [{ v: 'clean', t: 'Result' }, { v: 'marked', t: 'Compare' }], class: 'wr-view', onInput: v => { view = v; draw(); } });
  const api = { box, status: st, view: vw, get: () => text, render(orig, r) { original = orig; text = r.text; parts = orig.trim() ? r.parts : []; draw(); for (const b of acts.querySelectorAll('button')) b.disabled = !text; }, focus: () => out.focus(), destroy() { document.removeEventListener('pointerdown', outside); } };
  const acts = h('span', { class: 'wr-acts' }, copyBtn(() => text), saveMenu(() => text, o.fileName));
  api.el = pane({ title: o.title, actions: [acts], body: [h('div', { class: 'wr-viewbar' }, vw.el, o.use), box], foot: st.el, cls: 'wr-res' });
  return api;
}

const common = l => { const n = {}; let b = l[0]; for (const x of l) { n[x] = (n[x] || 0) + 1; if (n[x] > n[b]) b = x; } return b; };

// ---------- list of changes ----------
export function changeList({ kinds, onChoice }) {
  const body = h('div', { class: 'wr-changes' }), el = card('Changes', body); let limit = 40, last = [];
  function draw(edits, choices) {
    last = [edits, choices]; el.hidden = !edits.length; const by = new Map(), done = new Set(); for (const x of edits) { if (x.pair !== undefined && done.has(x.pair)) continue; done.add(x.pair); if (!by.has(x.cat)) by.set(x.cat, []); by.get(x.cat).push(x); }
    let left = limit; const rows = []; let total = 0; for (const l of by.values()) total += l.length;
    for (const [cat, list] of by) { if (left <= 0) break; const show1 = list.slice(0, left); left -= show1.length; rows.push(h('h3', {}, kinds[cat] || cat, h('span', {}, String(list.length))), h('p', { class: 'dv-help' }, common(list.map(x => x.why))), h('ul', {}, show1.map(x => { const c = choices.of(x), off = c === false, r = off ? x.alts[0] : x.alts[c || 0]; const id = x.key;
      return h('li', { class: off ? 'off' : '' }, h('span', { class: 'wr-pair' }, x.cat === 'format' || x.cat === 'dash' ? null : h('del', {}, x.cat === 'join' ? x.join : x.pair !== undefined && x.cat === 'notonly' ? 'not only \u2026 but also' : x.cat === 'order' ? moved(x) : x.say ? x.say[0] : x.from.trim()), h('ins', {}, x.pair !== undefined && x.cat === 'notonly' ? 'and' : x.cat === 'order' || x.cat === 'join' || x.say ? show(x, r) : x.cat === 'format' ? (x.from.trim() ? `Removed ${x.from.trim()}` : 'Removed') : x.dash ? `Dash to ${show(x, r)}` : r.trim() ? r.trim() : 'removed')),
        h('button', { class: 'dv-link', type: 'button', 'data-key': id, 'aria-label': `${off ? 'Change' : 'Keep'} ${showFrom(x)}`, onclick: () => { onChoice(x, off ? undefined : false); announce(off ? 'Changed.' : 'Kept as it was.'); const b = [...body.querySelectorAll('[data-key]')].find(y => y.dataset.key === id); if (b) b.focus(); } }, off ? 'Change' : 'Keep mine')); }))); }
    if (total > limit) rows.push(btn(`Show all ${total}`, () => { limit = 1e6; draw(...last); }));
    body.replaceChildren(...rows);
  }
  return { el, draw };
}
export { applyEdits, plural, icon };
