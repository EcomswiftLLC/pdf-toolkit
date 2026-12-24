// Screen parts shared by the invitation and certificate makers: folding panels, undo, colors, fonts, picture loading.
import { registerIcons } from '../../core.js';
import { h, icon, announce, canvasOf, debounce, readImage, userError } from './lib.js';
import { dropAndLink } from '../../linkload.js';
import { bounds, line, pathD } from './invitation-maker-scene.js';
import { faces } from './business-card-maker-type.js';

registerIcons({
  prOeye: '<path d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12z"/><circle cx="12" cy="12" r="3"/>',
  prOoff: '<path d="M4 4l16 16"/><path d="M9.700 5.800A9.500 9.500 0 0 1 12 5.500c6 0 9.500 6.500 9.500 6.500a17 17 0 0 1-3 3.700M6.300 7.500A16.500 16.500 0 0 0 2.500 12S6 18.500 12 18.500a9.600 9.600 0 0 0 4-.9"/>',
  prOchev: '<path d="m6 9 6 6 6-6"/>',
});
export const listOf = l => (l.length > 1 ? l.slice(0, -1).join(', ') + ' and ' + l[l.length - 1] : l[0] || '');

// a panel that opens on demand; note() text shows what is set while it is closed
export function fold(title, body, { open = false, id, state } = {}) {
  const note = h('span', {}), el = h('details', { class: 'prO-fold', open: state ? !!state[id] : open }, h('summary', {}, h('h2', {}, title), note, icon('prOchev')), h('div', {}, body));
  if (state) el.addEventListener('toggle', () => { state[id] = el.open; });
  return { el, note: t => { note.textContent = t || ''; }, open: () => { el.open = true; } };
}
export const chips = (label, list, value, onPick) => { const box = h('div', { class: 'prO-chips', role: 'group', 'aria-label': label }); const btns = list.map(c => h('button', { type: 'button', class: 'prO-chip', 'aria-pressed': String(c.v === value), onclick: () => { api.set(c.v); onPick(c.v); } }, c.t)); box.append(...btns); const api = { el: box, set: v => btns.forEach((b, i) => b.setAttribute('aria-pressed', String(list[i].v === v))) }; return api; };

// undo: snapshots of the state object. Long strings (pictures) are shared between snapshots, not copied.
export function undoer({ get, set, skip = [], onChange }) {
  let hist = []; const copy = s => Object.fromEntries(Object.entries(s).filter(([k]) => !skip.includes(k)).map(([k, v]) => [k, v && typeof v === 'object' ? JSON.parse(JSON.stringify(v)) : v])), same = (a, b) => Object.keys(a).every(k => a[k] === b[k] || (typeof a[k] === 'object' && JSON.stringify(a[k]) === JSON.stringify(b[k])));
  const btn = h('button', { class: 'btn btn-quiet btn-sm', type: 'button', disabled: true, onclick: () => undo() }, icon('rotl', 'sm'), 'Undo');
  const keep = () => { const c = copy(get()); if (!hist.length || !same(hist[hist.length - 1], c)) { hist.push(c); if (hist.length > 60) hist.shift(); } btn.disabled = hist.length < 2; }, soon = debounce(keep, 450);
  async function undo() { keep(); if (hist.length < 2) return; hist.pop(); await set(copy(hist[hist.length - 1])); btn.disabled = hist.length < 2; onChange(); announce('Last change undone.'); }
  return { btn, keep, touch() { btn.disabled = false; soon(); } };
}

export function themePicker({ themes, get, names, onTheme, onCustom }) {
  const box = h('div', { class: 'prO-stack' });
  const draw = focus => { const { id, colors } = get(); box.replaceChildren(h('div', { class: 'prO-swatches', role: 'group', 'aria-label': 'Color themes' }, themes.map(t => h('button', { type: 'button', class: 'prO-theme', 'data-t': t.id, 'aria-pressed': String(t.id === id), 'aria-label': t.name, title: t.name, onclick: () => { onTheme(t.id); draw(t.id); announce(`${t.name} colors.`); } }, [t.K, t.A, t.B, t.P].map(c => h('i', { style: `background:${c}` }))))),
    h('div', { class: 'prO-own' }, Object.entries(names).map(([k, t]) => h('label', {}, h('input', { type: 'color', value: colors[k], oninput: e => { onCustom({ ...get().colors, [k]: e.target.value }); box.querySelectorAll('.prO-theme').forEach(b => b.setAttribute('aria-pressed', 'false')); } }), h('span', {}, t))))); if (focus) box.querySelector(`[data-t="${focus}"]`)?.focus(); };
  return { el: box, draw };
}
const short = t => { t = (t || '').trim() || 'Your event'; if (t.length <= 24) return t; const c = t.slice(0, 24), i = c.lastIndexOf(' '); return i > 8 ? c.slice(0, i) : c; };
export function fontPicker({ fonts, get, onPick }) {
  const box = h('div', { class: 'prO-fonts', role: 'group', 'aria-label': 'Font pairs' });
  const draw = () => { const { id, text } = get(); box.replaceChildren(...fonts.map(f => {
    const c = canvasOf(360, 60); c.setAttribute('aria-hidden', 'true'); if (faces[f.d]) { const g = c.getContext('2d'), l = line(f.d, short(text), 0), b = bounds([{ cmds: l.cmds() }]); if (b) { const k = Math.min(344 / b.w, 42, 44 / b.h); g.translate(2 - b.x * k, 30 - (b.y + b.h / 2) * k); g.scale(k, k); g.fillStyle = '#1b2342'; g.fill(new Path2D(pathD(l.cmds()))); } }
    return h('button', { type: 'button', class: 'prO-font', 'aria-pressed': String(f.id === id), onclick: () => { onPick(f.id); box.querySelectorAll('button').forEach((b, i) => b.setAttribute('aria-pressed', String(fonts[i].id === f.id))); announce(`${f.name} selected.`); } }, c, h('span', {}, f.name));
  })); };
  return { el: box, draw };
}

// ---------------------------------------------------------------- pictures
export const dataCanvas = url => new Promise(res => { if (!url) return res(null); const im = new Image(); im.onload = () => { const c = canvasOf(im.width, im.height); c.getContext('2d').drawImage(im, 0, 0); res(c); }; im.onerror = () => res(null); im.src = url; });
export async function readPicture(file, side) { // PNG, JPG, WebP; SVG is drawn large
  if (!/svg/.test(file.type) && !/\.svg$/i.test(file.name)) return readImage(file, side); if (file.size > 4e6) throw userError('That SVG is larger than 4 MB. Use a simpler one, or a PNG.');
  const el = new DOMParser().parseFromString(await file.text(), 'image/svg+xml').documentElement; if (el.nodeName !== 'svg') throw userError('That SVG could not be opened. Try a PNG.');
  const vb = (el.getAttribute('viewBox') || '').split(/[\s,]+/).map(Number), ok = vb.length === 4 && vb[2] > 0, w = ok ? vb[2] : parseFloat(el.getAttribute('width')) || 300, hh = ok ? vb[3] : parseFloat(el.getAttribute('height')) || 300, k = side / Math.max(w, hh); if (!ok) el.setAttribute('viewBox', `0 0 ${w} ${hh}`); el.setAttribute('width', w * k); el.setAttribute('height', hh * k);
  const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(el)], { type: 'image/svg+xml' })), c = await dataCanvas(url); URL.revokeObjectURL(url); if (!c) throw userError('That SVG could not be opened. Try a PNG.');
  try { c.getContext('2d').getImageData(0, 0, 1, 1); } catch (e) { throw userError('That SVG uses outside files, so the browser will not read it. Try a PNG.'); } return c;
}
export const flat = c => { const o = canvasOf(c.width, c.height), g = o.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, o.width, o.height); g.drawImage(c, 0, 0); return o; };
// white paper away: ink darkness becomes opacity when `ink`, otherwise only white joined to the edge goes. Cut to the artwork.
export function cutOut(src, { ink = false, clean = true } = {}) {
  const w = src.width, hh = src.height, c = canvasOf(w, hh), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(src, 0, 0); const im = g.getImageData(0, 0, w, hh), d = im.data, low = i => Math.min(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]); let solid = true; for (const i of [0, w - 1, (hh - 1) * w, hh * w - 1]) if (d[i * 4 + 3] < 250) solid = false;
  if (ink && solid) { const hist = new Uint32Array(256); for (let i = 0; i < w * hh; i++) hist[low(i)]++; let n = 0, paper = 255; for (let v = 255; v > 0; v--) { n += hist[v]; if (n > w * hh * 0.35) { paper = v; break; } } const a = paper - 18, b = Math.max(20, paper - 90); for (let i = 0; i < w * hh; i++) d[i * 4 + 3] = Math.round(255 * Math.min(1, Math.max(0, (a - low(i)) / (a - b)))); }
  else if (clean && solid) { const seen = new Uint8Array(w * hh), st = [], push = i => { if (!seen[i] && low(i) > 200) { seen[i] = 1; st.push(i); } }; for (let x = 0; x < w; x++) { push(x); push((hh - 1) * w + x); } for (let y = 0; y < hh; y++) { push(y * w); push(y * w + w - 1); } while (st.length) { const i = st.pop(), x = i % w; if (low(i) < 245) { d[i * 4 + 3] = Math.min(255, (255 - low(i)) / 55 * 255); continue; } d[i * 4 + 3] = 0; if (x) push(i - 1); if (x < w - 1) push(i + 1); if (i >= w) push(i - w); if (i < w * (hh - 1)) push(i + w); } }
  let x0 = w, y0 = hh, x1 = -1, y1 = -1; for (let i = 0; i < w * hh; i++) if (d[i * 4 + 3] > 24) { const x = i % w, y = (i / w) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } if (x1 < x0) return null;
  g.putImageData(im, 0, 0); const o = canvasOf(x1 - x0 + 1, y1 - y0 + 1); o.getContext('2d').drawImage(c, -x0, -y0); return o;
}
// upload row: button, remove, drop and link. onFile(canvas), onRemove()
export function picker({ label, svg = false, side = 1600, has, onFile, onRemove, onError, preview, extra }) {
  const input = h('input', { type: 'file', class: 'sr', accept: svg ? 'image/png,image/jpeg,image/webp,image/svg+xml,.svg' : 'image/png,image/jpeg,image/webp', tabindex: '-1', 'aria-hidden': 'true' }), box = h('div', { class: 'prO-stack' });
  input.addEventListener('change', async () => { const f = input.files[0]; if (!f) return; try { await onFile(await readPicture(f, side)); onError(''); draw(true); } catch (e) { onError(e.user ? e.message : 'That picture could not be opened. Use a JPG, PNG or WebP file.'); } input.value = ''; });
  const draw = focus => { const b = h('button', { class: 'btn btn-quiet btn-sm', type: 'button', onclick: () => input.click() }, icon('upload', 'sm'), has() ? `Change ${label}` : `Add ${label}`), host = h('div', { class: 'prO-stack' }, h('div', { class: 'prO-row' }, has() && preview ? preview() : null, b, has() ? h('button', { class: 'btn btn-text', type: 'button', onclick: async () => { await onRemove(); draw(true); announce(`${label[0].toUpperCase()}${label.slice(1)} removed.`); } }, `Remove ${label}`) : null), input); dropAndLink(input, host, 'Drop a file or use a link'); box.replaceChildren(host, ...(has() && extra ? extra() : [])); if (focus) b.focus(); };
  draw(); return { el: box, draw };
}
