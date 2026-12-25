// Small interface pieces shared by the article, headline, product and email tools. Styles are the .wg- rules in css/kit-write-b.css.
import { h, icon, announce, uid, debounce } from '../../ui.js';
import { registerIcons } from '../../core.js';
import { splitGaps, len, noDash } from './gen-lang.js';
import { aiPanel } from './ondevice.js';

registerIcons({ wgplus: '<path d="M12 5v14M5 12h14"/>', wgmail: '<rect x="3.5" y="5.5" width="17" height="13" rx="2"/><path d="m4 7 8 6 8-6"/>', wgcopy2: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5.500a1.500 1.500 0 0 0-1.500-1.500h-9A1.500 1.500 0 0 0 4 5.500v9A1.500 1.500 0 0 0 5.500 16H8"/>' });

// ---- open questions: a gap in generated text is a button that takes you to the field that fills it ----
export function gapNodes(text, onGap) { return splitGaps(text).map(p => (typeof p === 'string' ? p : h('button', { class: 'wg-gap', type: 'button', onclick: () => onGap(p.key), 'aria-label': 'Open question: ' + p.q }, p.q))); }
export function focusField(el) { if (!el) return false; let d = el.closest('details'); while (d) { d.open = true; d = d.parentElement && d.parentElement.closest('details'); } el.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); el.focus({ preventScroll: true }); el.classList.add('wg-flash'); setTimeout(() => el.classList.remove('wg-flash'), 1400); return true; }

// ---- length meter: bar plus words, never color alone. o: { max, soft, unit, whose } ----
export function meter(o = {}) {
  const bar = h('i'), t = h('span'), el = h('div', { class: 'wg-meter' }, h('div', { class: 'wg-meter-b', 'aria-hidden': 'true' }, bar), t);
  return { el, set(value, extra = '') {
    const n = typeof value === 'number' ? value : len(value), lim = o.max || o.soft, unit = o.unit || 'characters'; let s = '', msg = `${n} ${n === 1 ? unit.replace(/s$/, '') : unit}`;
    if (lim) { if (o.max && n > o.max) { s = 'over'; msg = `${n} of ${o.max} ${unit}, ${n - o.max} too many`; } else if (o.soft && n > o.soft) { s = 'near'; msg = o.max ? `${n} of ${o.max} ${unit}. ${o.softNote || `Aim for ${o.soft} or fewer`}` : `${n} ${unit}. ${o.softNote || `Aim for ${o.soft} or fewer`}`; } else msg = `${n} of ${lim}${o.max ? '' : ' suggested'} ${unit}`; }
    bar.style.width = lim ? Math.min(100, n / lim * 100) + '%' : '0'; el.classList.toggle('no-lim', !lim); el.dataset.s = s; t.textContent = msg + (extra ? '. ' + extra : ''); return s !== 'over';
  } };
}

// ---- autosave that says so honestly ----
const K = 'es-write:';
export const load = (k, d = null) => { try { const v = JSON.parse(localStorage.getItem(K + k)); return v ?? d; } catch (e) { return d; } };
export const save = (k, v) => { try { if (v == null) localStorage.removeItem(K + k); else localStorage.setItem(K + k, JSON.stringify(v)); return true; } catch (e) { return false; } };
export function saver(key, get) {
  const el = h('p', { class: 'wg-saved' }, icon('shield', 'sm'), h('span', {}, 'Your work stays in this browser.')), t = el.lastChild;
  const now = () => { const ok = save(key, get()); el.classList.toggle('bad', !ok); t.textContent = ok ? 'Saved in this browser. Nothing is uploaded.' : 'This browser is not saving. Copy or download your work before you leave.'; return ok; }, later = debounce(now, 400);
  return { el, later, now };
}

// ---- one line with an Undo button ----
export function undoBar() {
  let fn = null; const t = h('span'), b = h('button', { class: 'btn btn-quiet btn-sm', type: 'button', onclick: () => { const f = fn; hide(); if (f) f(); } }, icon('rotl', 'sm'), 'Undo'), el = h('div', { class: 'wg-undo', hidden: true }, t, b);
  const hide = () => { fn = null; el.hidden = true; };
  return { el, hide, show(text, undo) { fn = undo; t.textContent = text; el.hidden = false; announce(text + ' You can undo this.'); } };
}
export const more = (title, hint, ...kids) => h('details', { class: 'wg-more' }, h('summary', {}, h('span', {}, title), hint ? h('small', {}, hint) : null), h('div', { class: 'wg-more-b' }, ...kids));
export const ib = (ic, label, fn, o = {}) => h('button', { class: 'iconbtn wg-ib ' + (o.cls || ''), type: 'button', 'aria-label': label, title: label, onclick: fn, disabled: o.disabled, 'aria-pressed': o.pressed }, icon(ic, 'sm'));

// on phones the result sits below the form, so each form ends with a way to get there. target() returns the element to show
export const jumpTo = (label, target) => h('button', { class: 'btn btn-quiet wg-jump', type: 'button', onclick: () => { const t = target(); t.tabIndex = -1; t.scrollIntoView({ block: 'start' }); t.focus({ preventScroll: true }); } }, icon('down', 'sm'), label);
// status line that is announced only when its words change
export function setState(el, n, open, done) { const t = n ? `${n} open ${n === 1 ? 'question' : 'questions'}. ${open || 'Press a highlighted question to answer it.'}` : done; if (el.dataset.t === t) return; el.dataset.t = t; el.className = 'wg-state' + (n ? ' warn' : ' ok'); el.replaceChildren(icon(n ? 'alert' : 'check', 'sm'), h('span', {}, t)); }

// ---- textarea that grows with its text ----
export function grow(ta) { const fit = () => { if (!ta.isConnected || !ta.offsetWidth) return; ta.style.height = 'auto'; ta.style.height = ta.scrollHeight + 2 + 'px'; }; ta.addEventListener('input', fit); const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(e => { const w = Math.round(e[0].contentRect.width); if (w !== ta._w) { ta._w = w; fit(); } }) : null; if (ro) ro.observe(ta); else requestAnimationFrame(fit); return fit; }

// ---- optional on-device AI. The result lands in its own box, so it never overwrites the writer's text ----
export function aiBlock({ label, about, getPrompt, useLabel = 'Copy', onUse }) {
  const id = uid('ai'), out = h('textarea', { class: 'field area', id, rows: 6 }), fit = grow(out), use = h('button', { class: 'btn btn-quiet btn-sm', type: 'button' }, icon('check', 'sm'), useLabel);
  const box = h('div', { class: 'wg-ai-out', hidden: true }, h('label', { class: 't', for: id }, 'AI result'), h('p', { class: 'help' }, 'Check every fact, name and number. AI can add things you did not write.'), out, h('div', { class: 'lt-bar' }, use, h('button', { class: 'btn btn-quiet btn-sm', type: 'button', onclick: () => { box.hidden = true; } }, 'Discard')));
  use.addEventListener('click', () => { if (out.value.trim()) onUse(out.value.trim(), box); });
  const p = aiPanel({ label, about, getPrompt, onResult: (t, done) => { box.hidden = false; out.value = noDash(t.replace(/\*\*/g, '')); use.disabled = !done; fit(); } });
  return { el: h('div', { class: 'wg-ai' }, p.el, box), destroy: () => p.destroy && p.destroy() };
}
export const AI_RULES = 'Use only facts that the user gives you. Never add numbers, names, quotes, reviews, results or claims that are not there. Where something in square brackets is a question, keep it in square brackets. Write plain, active US English in sentence case. Do not use emoji, em dashes, or the words best, ultimate and guarantee. Return only the text.';
let cv; export function px(text, font = '400 20px Arial, sans-serif') { cv = cv || document.createElement('canvas').getContext('2d'); cv.font = font; return Math.round(cv.measureText(String(text || '')).width); }
