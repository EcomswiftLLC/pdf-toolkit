// Interface parts shared by the SEO analysis tools: tabs, sortable tables, marked text and CSV files.
import { h, icon, btn, uid, announce, plural } from '../dev/shared-ui.js';
import { downloadButton } from '../../ui.js';
import { csvBlob } from '../pro/lib.js';
export const nf = (v, d = 0) => (v == null || !Number.isFinite(v) ? '\u2013' : v.toLocaleString('en-US', { maximumFractionDigits: d, minimumFractionDigits: d }));
export const round = (v, d = 2) => (v == null || !Number.isFinite(v) ? '' : Math.round(v * 10 ** d) / 10 ** d);
export const csvBtn = (rows, name, label = 'Download CSV') => downloadButton(() => { const r = rows(); return r && r.length > 1 ? csvBlob(r) : null; }, name, label, 'text/csv', 'btn btn-quiet dv-b');
export const lines = v => String(v).split(/\r?\n/).map(x => x.trim()).filter(Boolean);

// tabs: items [{ v, t, n }] ; one panel is filled by the caller
export function tabs({ label, items, value, onPick, panel }) {
  const el = h('div', { class: 'xs-tabs', role: 'tablist', 'aria-label': label }), pid = panel ? (panel.id ||= uid('xp')) : false; let cur = value, list = [];
  const pick = (v, focus) => { cur = v; paint(); if (focus) list.find(b => b.dataset.v === String(v)).focus(); onPick(v); };
  const paint = () => list.forEach(b => { const on = b.dataset.v === String(cur); b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; if (on) { if (panel) panel.setAttribute('aria-labelledby', b.id); const r = b.offsetLeft - el.offsetLeft; if (el.scrollWidth > el.clientWidth) el.scrollLeft = r - 24; } });
  const set = its => { items = its; list = items.map(i => h('button', { type: 'button', role: 'tab', id: uid('xt'), 'data-v': String(i.v), 'aria-controls': pid, onclick: () => pick(i.v) }, i.t, i.n != null ? h('span', { class: 'xs-n' }, typeof i.n === 'number' ? nf(i.n) : i.n) : null)); el.replaceChildren(...list); paint(); };
  if (panel) panel.setAttribute('role', 'tabpanel');
  el.addEventListener('keydown', e => { const i = items.findIndex(x => x.v === cur), to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: items.length - 1 }[e.key]; if (to === undefined) return; e.preventDefault(); pick(items[(to + items.length) % items.length].v, true); });
  set(items); return { el, set, get: () => cur, pick: v => { cur = v; paint(); } };
}

// Sortable table that adds rows as asked. cols: { k, t, num, d, val(r), cell(r), csv(r), cls }
export function grid({ label, cols, sort, page = 50, empty = 'Nothing to show.', cls = '' }) {
  let rows = [], shown = page, by = sort || null, use = cols; const val = (c, r) => (c.val ? c.val(r) : r[c.k]);
  const head = h('tr'), body = h('tbody'), tw = h('div', { class: 'xs-tw ' + cls, tabindex: '0', role: 'region', 'aria-label': label }, h('table', { class: 'xs-t' }, h('thead', {}, head), body)), side = h('p', { class: 'dv-help', hidden: true }, 'Scroll the table sideways to see every column.'), foot = h('div', { class: 'xs-foot' }), none = h('p', { class: 'xs-none', hidden: true }), el = h('div', { class: 'xs-grid' }, side, tw, none, foot), wide = 'ResizeObserver' in window ? new ResizeObserver(() => { side.hidden = tw.scrollWidth <= tw.clientWidth + 2; }) : null; if (wide) wide.observe(tw);
  const order = () => { if (!by) return; const c = use.find(x => x.k === by[0]); if (!c) return; const s = by[1]; rows = rows.map((r, i) => [r, val(c, r), i]).sort((a, b) => { const x = a[1], y = b[1]; if (x == null || y == null) return x == null && y == null ? a[2] - b[2] : x == null ? 1 : -1; return (typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y))) * s || a[2] - b[2]; }).map(x => x[0]); };
  const drawHead = () => head.replaceChildren(...use.map(c => h('th', { scope: 'col', class: (c.num ? 'n ' : '') + (c.cls || ''), 'aria-sort': by && by[0] === c.k ? (by[1] > 0 ? 'ascending' : 'descending') : false }, c.nosort ? h('span', {}, c.t) : h('button', { type: 'button', onclick: () => { by = by && by[0] === c.k ? [c.k, -by[1]] : [c.k, c.num ? -1 : 1]; order(); drawHead(); draw(); head.querySelector('[aria-sort] button')?.focus(); announce(`Sorted by ${c.t}.`); } }, c.t, by && by[0] === c.k ? icon(by[1] > 0 ? 'up' : 'down', 'sm') : null))));
  const cell = (c, r) => { const v = c.cell ? c.cell(r) : c.num ? nf(val(c, r), c.d || 0) : val(c, r); return h(c.head ? 'th' : 'td', { class: (c.num ? 'n ' : '') + (c.cls || ''), scope: c.head ? 'row' : false }, v ?? ''); };
  const line = r => h('tr', {}, use.map(c => cell(c, r)));
  function draw() { body.replaceChildren(...rows.slice(0, shown).map(line)); footer(); }
  function footer() { const left = rows.length - shown; tw.hidden = !rows.length; none.hidden = !!rows.length; none.textContent = typeof empty === 'function' ? empty() : empty; foot.replaceChildren(...(rows.length > page ? [h('span', {}, `${nf(Math.min(shown, rows.length))} of ${nf(rows.length)} rows`), left > 0 ? btn(`Show ${Math.min(left, page * 2)} more`, () => { const a = shown; shown += page * 2; body.append(...rows.slice(a, shown).map(line)); footer(); }) : null].filter(Boolean) : [])); }
  return { el, cols(c) { use = c; drawHead(); }, set(r) { rows = r.slice(); shown = page; order(); drawHead(); draw(); }, rows: () => rows, csv: () => [use.filter(c => !c.nocsv).map(c => c.t), ...rows.map(r => use.filter(c => !c.nocsv).map(c => { const v = c.csv ? c.csv(r) : val(c, r); return typeof v === 'number' ? round(v, 4) : v ?? ''; }))] };
}

// Text with one phrase marked, a window at a time, with previous and next.
export function marker() {
  const WIN = 14000, pre = h('div', { class: 'xs-read', tabindex: '0', role: 'region', 'aria-label': 'Your text with the phrase marked' }), t = h('h2', {}, ''), n = h('span', { class: 'dv-help', role: 'status' }); let text = '', rs = [], at = 0;
  const step = d => { if (!rs.length) return; at = (at + d + rs.length) % rs.length; draw(); };
  const nav = h('div', { class: 'dv-acts' }, n, btn('Previous', () => step(-1)), btn('Next', () => step(1)));
  function draw() { const c = rs[at], a = c ? Math.max(0, Math.min(c[0] - WIN / 3, text.length - WIN)) : 0, z = Math.min(text.length, a + WIN), f = document.createDocumentFragment(); let p = a | 0; if (p) f.append('\u2026'); for (let i = 0; i < rs.length; i++) { const [s, e] = rs[i]; if (s < p) continue; if (e > z) break; f.append(text.slice(p, s), h('mark', { class: i === at ? 'on' : false }, text.slice(s, e))); p = e; } f.append(text.slice(p, z) + (z < text.length ? '\u2026' : '')); pre.replaceChildren(f); n.textContent = rs.length ? `${nf(at + 1)} of ${nf(rs.length)}` : ''; const on = pre.querySelector('.on'); pre.scrollTop = on ? on.offsetTop - pre.offsetTop - pre.clientHeight / 3 : 0; }
  return { el: h('section', { class: 'dv-card xs-marker', 'aria-label': 'Phrase in the text' }, h('div', { class: 'dv-head' }, t, nav), pre), show(txt, ranges, title) { text = txt; rs = ranges; at = 0; t.textContent = title; nav.hidden = !rs.length; draw(); } };
}
// one line of advice above a view: why it matters and what to do
export const advice = (why, todo) => h('div', { class: 'xs-adv' }, h('p', {}, h('strong', {}, 'Why it matters. '), why), todo ? h('p', {}, h('strong', {}, 'What to do. '), todo) : null);
export const fact = (label, value, sub) => h('div', {}, h('dt', {}, label), h('dd', {}, value, sub ? h('small', {}, sub) : null));
export const facts = (list, cls = '') => h('dl', { class: 'xs-facts ' + cls }, list.map(x => fact(...x)));
export { plural };
