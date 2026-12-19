// Shared parts of the premium start screens (logo, flyer, poster, sticker): the display face, the one-time entrance,
// the style tabs (text tabs on wide screens, one native select on phones) and small DOM helpers.
// Styles live in css/kit-studio.css under "premium start screens" (every class starts with lx-).
import { h } from '../../core.js';
import { ic } from './editor-util.js';
import { fontCss, previewFont } from './fonts.js';

export const DISPLAY_FONT = 'bodoni-moda';
export const displayVar = () => `--lx-display:${fontCss(DISPLAY_FONT)}`;

// Loads the display face, then plays the single entrance animation (never longer than ~0.9 s of waiting).
export function enter(root) {
  root.classList.add('lx-pre');
  const done = () => { if (!root.classList.contains('lx-pre')) return; root.classList.remove('lx-pre'); root.classList.add('lx-on'); };
  Promise.race([Promise.all([previewFont(DISPLAY_FONT, 500), previewFont(DISPLAY_FONT, 400, true)]), new Promise(r => setTimeout(r, 900))]).catch(() => {}).then(done);
  setTimeout(done, 1200);
}

export const reducedMotion = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } };
export const scrollToEl = el => { try { el.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'start' }); } catch (e) { el.scrollIntoView(); } };

// Style tabs: <div role=group> of text buttons (aria-pressed) plus a <select> that replaces them on phones.
// items: [{ id, label, n? }]. onPick(id). Returns { el, set(items, value) }.
export function styleTabs({ label, onPick }) {
  const uid = 'lxs' + Math.random().toString(36).slice(2, 7);
  const row = h('div', { class: 'lx-tabs', role: 'group', 'aria-label': label });
  const sel = h('select', { class: 'lx-sel', id: uid, 'aria-label': label });
  const wrap = h('div', { class: 'lx-tabwrap' }, row, h('div', { class: 'lx-selwrap' }, sel, ic('chevD')));
  sel.addEventListener('change', () => onPick(sel.value));
  return {
    el: wrap,
    set(items, value) {
      row.replaceChildren(...items.map(it => {
        const b = h('button', { type: 'button', class: 'lx-tab', 'aria-pressed': String(it.id === value) }, it.label, it.n != null ? h('span', { class: 'lx-tab-n' }, String(it.n)) : null);
        b.addEventListener('click', () => onPick(it.id)); return b;
      }));
      sel.replaceChildren(...items.map(it => h('option', { value: it.id, selected: it.id === value }, it.n != null ? `${it.label} (${it.n})` : it.label)));
      sel.value = value;
    },
  };
}

// Pick a plate (dark or pearl) for a thumbnail from the colour of its biggest text: light ink goes on dark.
const lum = c => { const m = /^#?([0-9a-f]{6})/i.exec(String(c || '')); if (!m) return null; const v = [0, 2, 4].map(i => parseInt(m[1].slice(i, i + 2), 16) / 255).map(x => (x <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4)); return .2126 * v[0] + .7152 * v[1] + .0722 * v[2]; };
export function plateFor(built) {
  if (built && typeof built.bg === 'string') return lum(built.bg) != null && lum(built.bg) < .35 ? 'dark' : 'pearl';
  if (built && built.bg) return 'dark';
  let best = null; (function walk(els) { for (const e of els || []) { if (e.type === 'text' && typeof e.fill === 'string') { const a = (e.size || 1) * (e.w || 1); if (!best || a > best.a) best = { a, c: e.fill }; } if (e.els) walk(e.els); } })(built && built.els);
  const l = best ? lum(best.c) : null; return l != null && l > .55 ? 'dark' : 'pearl';
}

// After a pick the studio shrinks from its full-height start screen back to the fixed editor; bring the editor's top edge into view
// (a little below the top, so a sticky site header does not cover it).
export function revealEditor(api) {
  try { const r = api.container.getBoundingClientRect(); if (r.top < 0) window.scrollBy({ top: r.top - 12, behavior: 'auto' }); } catch (e) { /* the page keeps its scroll position */ }
}
