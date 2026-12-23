// Shared parts of the search and campaign tools (Google preview, schema markup, UTM links).
import { h, icon, announce, saveBlob } from '../../core.js';
import { field, textarea, select, check, copyButton } from '../../ui.js';
import { store } from '../office-lib.js';
export { h, icon, announce, saveBlob, field, textarea, select, check, copyButton, store };

export const clean = v => String(v ?? '').replace(/\s+/g, ' ').trim();
export const esc = v => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export const isUrl = v => /^https?:\/\/[^\s/?#]+\.[^\s]+$/i.test(String(v).trim()) || /^https?:\/\/localhost\b/i.test(String(v).trim());
export const lines = v => String(v ?? '').split('\n').map(x => x.trim()).filter(Boolean);

export const card = (title, ...kids) => h('section', { class: 'card grb-card', 'aria-label': title }, h('h2', {}, title), ...kids);
export const btn = (label, onclick, { ic, cls = 'btn btn-quiet btn-sm', ...attrs } = {}) => h('button', { class: cls, type: 'button', onclick, ...attrs }, ic ? icon(ic, 'sm') : null, label);

// form controls bound to one object: every change writes the value back and calls done()
export function binder(obj, done) {
  const wire = (c, key, el) => { const i = c.input; const on = () => { obj[key] = c.get(); done(key); }; i.addEventListener('input', on); i.addEventListener('change', on); return el || c.el; };
  return {
    text: (key, label, o = {}) => wire(field({ label, value: obj[key], ...o }), key),
    area: (key, label, o = {}) => wire(textarea({ label, value: obj[key], rows: 3, ...o }), key),
    pick: (key, label, choices, o = {}) => wire(select({ label, value: obj[key], choices: choices.map(c => (Array.isArray(c) ? { v: c[0], t: c[1] } : { v: c, t: c })), ...o }), key),
    tick: (key, label, o = {}) => { const c = check({ label, value: obj[key], ...o, onInput: v => { obj[key] = v; done(key); } }); return c.el; },
  };
}

// one-of-many buttons (aria-pressed)
export function chips({ label, choices, value, onPick }) {
  const box = h('div', { class: 'grb-chips', role: 'group', 'aria-label': label });
  const set = v => box.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === v)));
  box.append(...choices.map(([v, t]) => h('button', { class: 'bz-chip', type: 'button', 'data-v': v, onclick: () => { set(v); onPick(v); } }, t)));
  set(value);
  box.set = set;
  return box;
}

// [{s:'ok'|'warn'|'err'|'info', t}] -> checklist. The state is written out for screen readers.
const MARK = { ok: ['check', 'Passed: '], warn: ['alert', 'Improve: '], err: ['x', 'Fix: '], info: ['info', 'Note: '] };
export function checklist(el, list) {
  el.replaceChildren(...list.map(({ s, t }) => h('li', { class: 'grb-li ' + s }, icon(MARK[s][0], 'sm'), h('span', {}, h('span', { class: 'sr' }, MARK[s][1]), t))));
}

// summary line that only speaks when it changes
export function liveLine(cls = 'grb-status') {
  const el = h('p', { class: cls, role: 'status' }); let last = '';
  el.set = (text, state = '') => { if (text !== last) { el.textContent = text; last = text; } el.dataset.s = state; };
  return el;
}

export function sampleBar(onSample, onClear) {
  return h('div', { class: 'grb-top' }, btn('Load sample data', onSample, { ic: 'file' }), btn('Clear form', () => { if (confirm('Clear every field in this tool?')) onClear(); }, { cls: 'btn btn-text' }));
}
export const codeBox = label => h('pre', { class: 'grb-code', tabindex: '0', role: 'region', 'aria-label': label });
