// Interface parts shared by the crawl and share tools.
import { h, icon, copyBtn, plural, announce } from '../dev/shared-ui.js';
import { VENDOR, zipBlob } from '../pro/lib.js';
import { saveBlob } from '../../core.js';
export { saveBlob };
export const ibtn = (ic, label, onclick, cls = '') => h('button', { class: 'iconbtn ' + cls, type: 'button', 'aria-label': label, title: label, onclick }, icon(ic, 'sm'));
export const ext = (href, text) => h('a', { href, target: '_blank', rel: 'noopener noreferrer' }, text, h('span', { class: 'sr' }, ' (opens in a new tab)'));
export const nf = n => Number(n).toLocaleString('en-US');
const WORD = { err: 'Problem', warn: 'Check', info: 'Note', ok: 'Good' }, IC = { err: 'alert', warn: 'alert', info: 'info', ok: 'check' };
// issues: [{ level, msg, n?, count?, where?: [] }]; onGo(line) makes the line number a button
export function issueList(list, { onGo, empty = 'No problems found.', max = 60 } = {}) {
  if (!list.length) return h('ul', { class: 'xt-iss' }, h('li', { 'data-level': 'ok' }, icon('check', 'sm'), h('div', {}, h('strong', {}, empty))));
  return h('div', { class: 'xt-issb' }, h('ul', { class: 'xt-iss' }, list.slice(0, max).map(i => h('li', { 'data-level': i.level }, icon(IC[i.level], 'sm'), h('div', {}, h('p', {}, h('strong', {}, WORD[i.level] + (i.count > 1 ? `, ${nf(i.count)} times` : '')), i.n ? [' ', onGo ? h('button', { class: 'xt-ln', type: 'button', onclick: () => onGo(i.n) }, `Line ${i.n}`) : h('span', { class: 'xt-ln0' }, `Line ${i.n}`)] : null), h('p', {}, i.msg), i.where && i.where.length ? h('ul', { class: 'dv-mono-list' }, i.where.slice(0, 5).map(w => h('li', {}, w)), i.count > 5 ? h('li', {}, `and ${nf(i.count - Math.min(5, i.where.length))} more`) : null) : null)))), list.length > max ? h('p', { class: 'dv-help' }, `${plural(list.length - max, 'more line')} not shown. Fix these first.`) : null);
}
export const tally = list => { const n = k => list.filter(i => i.level === k).length, e = n('err'), w = n('warn'); return { kind: e ? 'err' : w ? 'warn' : 'ok', text: e || w ? [e && plural(e, 'problem'), w && plural(w, 'thing') + ' to check'].filter(Boolean).join(', ') + '.' : 'No problems found.' }; };
export const linkRow = (label, url, more) => h('li', { class: 'xt-link' }, h('div', {}, h('strong', {}, label), h('code', {}, url), more ? h('p', { class: 'dv-help' }, more) : null), h('div', { class: 'dv-acts' }, copyBtn(() => url), h('a', { class: 'btn btn-quiet dv-b', href: url, target: '_blank', rel: 'noopener noreferrer' }, 'Open', h('span', { class: 'sr' }, ` ${label} in a new tab`))));
export const move = (a, i, d) => { const j = i + d; if (j < 0 || j >= a.length) return false; [a[i], a[j]] = [a[j], a[i]]; return true; };
export const small = (label, value, onInput, o = {}) => { const el = h(o.area ? 'textarea' : 'input', { class: 'field' + (o.mono ? ' mono' : ''), 'aria-label': label, type: o.area ? false : o.type || 'text', placeholder: o.placeholder || false, spellcheck: o.spell ? false : 'false', autocomplete: 'off', autocapitalize: o.spell ? false : 'off', rows: o.area || false, list: o.list || false }); el.value = value || ''; el.addEventListener('input', () => onInput(el.value, el)); return el; };
export const pick = (label, value, choices, onInput) => { const el = h('select', { class: 'field', 'aria-label': label }, choices.map(c => h('option', { value: c.v, selected: c.v === value }, c.t))); el.addEventListener('change', () => onInput(el.value)); return el; };
// keeps the file and its findings in view next to a long form
export const sticky = pane => { pane.classList.add('xt-file'); const b = pane.querySelector('.dv-pb'), w = h('div', { class: 'xt-stick' }); w.append(...b.childNodes); b.append(w); };
export const refocus = (box, sel) => { const e = box.querySelector(sel); if (e) e.focus(); };
export async function saveZip(files, name) { saveBlob(await zipBlob(files.map(f => ({ name: f.name, blob: f.blob || new Blob([f.text], { type: 'text/plain;charset=utf-8' }) }))), name); announce('ZIP saved.'); }
// typefaces for pictures and print, from the studio set
export const FACES = [['xt-serif', 'Classic serif', 'playfair-display-700-normal', 700], ['xt-fr', 'Soft serif', 'fraunces-700-normal', 700], ['xt-sans', 'Modern sans', 'manrope-800-normal', 800], ['xt-geo', 'Geometric', 'sora-700-normal', 700], ['xt-wide', 'Heavy', 'archivo-black-400-normal', 400], ['xt-tall', 'Tall', 'oswald-600-normal', 600], ['xt-body', '', 'manrope-500-normal', 500], ['xt-body', '', 'manrope-700-normal', 700]];
const loaded = new Map();
export const loadFace = async id => Promise.all(FACES.filter(f => f[0] === id).map(([fam, , file, w]) => { if (!loaded.has(file)) { const f = new FontFace(fam, `url(${VENDOR()}studio/fonts/${file}.woff)`, { weight: String(w) }); loaded.set(file, f.load().then(x => document.fonts.add(x), () => { loaded.delete(file); })); } return loaded.get(file); }));
export const faceFont = (id, px, w) => `${w || (FACES.find(f => f[0] === id) || [])[3] || 700} ${px}px "${id}", "Schibsted Grotesk", system-ui, sans-serif`;
// draws text wrapped into a box, shrinking until it fits; returns the height used
export function fitText(g, text, x, y, w, hMax, o) {
  let size = o.size, lines; const lh = o.lh || 1.12, words = String(text || '').split(/\s+/).filter(Boolean); if (!words.length) return 0;
  const wrap = m => { const a = ['']; for (const wd of words) { const k = a.length - 1, t = a[k] ? a[k] + ' ' + wd : wd; if (g.measureText(t).width <= m || !a[k]) a[k] = t; else a.push(wd); } return a; };
  for (; ; size -= Math.max(1, size * 0.04)) { g.font = faceFont(o.face, size, o.weight); lines = wrap(w); if ((lines.length * size * lh <= hMax && lines.every(l => g.measureText(l).width <= w)) || size <= o.min) break; }
  if (o.balance) for (let m = w * 0.96; m > w * 0.5; m -= w * 0.04) { const a = wrap(m); if (a.length > lines.length || a.some(l => g.measureText(l).width > m)) break; lines = a; } // even line lengths
  const cap = Math.max(1, Math.floor(hMax / (size * lh))); if (lines.length > cap) { lines = lines.slice(0, cap); lines[cap - 1] = lines[cap - 1].replace(/\W*$/, '') + '\u2026'; } for (let i = 0; i < lines.length; i++) if (g.measureText(lines[i]).width > w) { let s = [...lines[i]]; while (s.length > 1 && g.measureText(s.join('') + '\u2026').width > w) s.pop(); lines[i] = s.join('') + '\u2026'; }
  const H = lines.length * size * lh; if (!o.measure) { g.fillStyle = o.color; g.textAlign = o.align || 'left'; g.textBaseline = 'alphabetic'; const top = o.bottom ? y + hMax - H : o.middle ? y + (hMax - H) / 2 : y; lines.forEach((l, i) => g.fillText(l, o.align === 'center' ? x + w / 2 : x, top + (i * lh + 0.5 * lh + 0.35) * size)); } return H;
}
