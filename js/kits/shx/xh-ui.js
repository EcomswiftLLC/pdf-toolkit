// Shared controls of the Shopify theme and product tools.
import { h, icon, announce, field, select, check, btn, copyBtn, saveBtn, plural } from '../dev/shared-ui.js';
import { textarea } from '../../ui.js';
export { textarea };
// inputs bound to obj[key]; every change calls on(key)
export const bind = (obj, on) => ({
  text: (label, key, o = {}) => field({ label, value: obj[key] ?? '', ...o, onInput: v => { obj[key] = o.type === 'number' ? (v === '' ? '' : Number(v)) : v; on(key); } }),
  num: (label, key, o = {}) => field({ label, value: obj[key] ?? '', inputmode: 'decimal', ...o, onInput: v => { obj[key] = v; on(key); } }),
  area: (label, key, o = {}) => textarea({ label, value: obj[key] ?? '', rows: 3, ...o, onInput: v => { obj[key] = v; on(key); } }),
  sel: (label, key, choices, o = {}) => select({ label, value: obj[key] ?? '', choices: choices.map(c => (Array.isArray(c) ? { v: c[0], t: c[1] } : typeof c === 'string' ? { v: c, t: c } : c)), ...o, onInput: v => { obj[key] = v; on(key); } }),
  chk: (label, key, o = {}) => check({ label, value: obj[key], ...o, onInput: v => { obj[key] = v; on(key); } }),
});
export const grid = (...k) => h('div', { class: 'dv-grid' }, k.map(x => (x && x.el) || x));
export const els = (...k) => k.filter(Boolean).map(x => x.el || x);
export const icBtn = (name, label, onclick, o = {}) => h('button', { class: 'iconbtn', type: 'button', 'aria-label': label, title: label, onclick, ...o }, icon(name, 'sm'));
// problems and notes with a word for the level, so colour is not the only sign. items: [{ level: error|warn|info|fine, msg, where, fix, go }]
export function checks(items, okText) {
  const W = { error: 'Fix:', warn: 'Check:', info: 'Note:', fine: 'Good:' }, list = items.length ? items : okText ? [{ level: 'fine', msg: okText }] : [];
  return h('ul', { class: 'dv-checks xh-checks' }, list.map(x => h('li', { class: x.level }, icon(x.level === 'fine' ? 'check' : x.level === 'info' ? 'info' : 'alert', 'sm'), h('span', {}, h('strong', {}, W[x.level] + ' '), x.where ? h('b', { class: 'xh-where' }, x.where + '. ') : null, x.msg, x.fix ? ' ' + x.fix : null, x.go ? h('button', { class: 'dv-link', type: 'button', onclick: x.go }, x.goText || 'Show') : null))));
}
// one result card with a button per file. set([{ t: tab, name: file name, code, note, mime, save }])
export function codeCard(title, o = {}) {
  let list = [], cur = 0; const tabs = h('div', { class: 'xh-tabs', role: 'group', 'aria-label': 'Choose what to show' }), file = h('code', { class: 'xh-file' }), note = h('p', { class: 'dv-help' }), pre = h('pre', { class: 'dv-pre dv-out xh-code', tabindex: '0', role: 'group', 'aria-label': title });
  const now = () => list[cur] || { code: '' }, acts = h('div', { class: 'dv-acts' }, copyBtn(() => now().code), saveBtn(() => now().save || now().code, () => now().name || 'code.txt', 'Download'));
  const show = () => { const f = now(); [...tabs.children].forEach((b, i) => b.setAttribute('aria-pressed', String(i === cur))); file.textContent = f.name || ''; note.textContent = f.note || ''; note.hidden = !f.note; const top = pre.scrollTop; pre.textContent = f.code.length > 200000 ? f.code.slice(0, 200000) + '\n\u2026 The rest is in the copy and the download.' : f.code; pre.scrollTop = top; };
  const el = h('section', { class: 'dv-card xh-codecard' + (o.cls ? ' ' + o.cls : ''), 'aria-label': title }, h('div', { class: 'dv-head' }, h('h2', {}, title), acts), tabs, h('div', { class: 'xh-codebox' }, file, pre), note);
  return { el, pre, get: () => now().code, set(l) { list = l; if (cur >= l.length) cur = 0; tabs.hidden = l.length < 2; if (tabs.children.length !== l.length || [...tabs.children].some((b, i) => b.textContent !== l[i].t)) tabs.replaceChildren(...l.map((f, i) => h('button', { class: 'xh-tab', type: 'button', onclick: () => { cur = i; pre.scrollTop = 0; show(); } }, f.t))); show(); }, pick(i) { cur = i; show(); } };
}
// reorder: grip that drags with mouse or finger and moves with the arrow keys. rows: elements with data-i inside list
export function grip(label, i, n, move) {
  const b = h('button', { class: 'xh-grip', type: 'button', 'aria-label': `Move ${label}. Use the up and down arrow keys, or drag.`, title: 'Drag, or use the arrow keys' }, icon('grip', 'sm'));
  b.addEventListener('keydown', e => { const d = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0; if (!d) return; e.preventDefault(); const to = i + d; if (to < 0 || to >= n) return; announce(`${label} moved to place ${to + 1} of ${n}.`); move(i, to); });
  b.addEventListener('pointerdown', e => {
    if (e.button) return; e.preventDefault(); b.focus(); const li = b.closest('[data-i]'), list = li.parentElement, sib = [...list.children].filter(x => x.dataset.i !== undefined); let to = i; b.setPointerCapture(e.pointerId); li.classList.add('drag');
    const mv = ev => { const y = ev.clientY; to = i; sib.forEach((x, k) => { const r = x.getBoundingClientRect(); if (k < i && y < r.top + r.height / 2) to = Math.min(to, k); if (k > i && y > r.top + r.height / 2) to = Math.max(to, k); }); sib.forEach((x, k) => { x.classList.toggle('drop-a', k === to && to < i); x.classList.toggle('drop-b', k === to && to > i); }); };
    const end = ev => { b.removeEventListener('pointermove', mv); b.removeEventListener('pointerup', end); b.removeEventListener('pointercancel', end); li.classList.remove('drag'); sib.forEach(x => x.classList.remove('drop-a', 'drop-b')); if (ev.type === 'pointerup' && to !== i) move(i, to); };
    b.addEventListener('pointermove', mv); b.addEventListener('pointerup', end); b.addEventListener('pointercancel', end);
  }); return b;
}
export const moveIn = (a, from, to) => { a.splice(to, 0, a.splice(from, 1)[0]); return a; };
export const facts = list => h('dl', { class: 'dv-facts' }, list.map(([k, v]) => h('div', {}, h('dt', {}, k), h('dd', {}, v))));
export const steps = list => h('ol', { class: 'xh-steps' }, list.map(x => h('li', {}, x)));
// asks once inside the page before something is thrown away
export function confirmBtn(label, onYes, { ask = 'Press again to clear', ic } = {}) { let armed = 0; const b = btn(label, () => { if (!armed) { armed = 1; b.lastChild.textContent = ask; announce(ask); setTimeout(() => { armed = 0; b.lastChild.textContent = label; }, 3500); return; } armed = 0; b.lastChild.textContent = label; onYes(); }, ic || null, 'dv-b dv-flat'); return b; }
export { plural };
