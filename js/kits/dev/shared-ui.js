// The shared bench of the developer tools: input pane, output pane, status lines, big-text handling and the Worker engine.
import { h, icon, announce, store, VENDOR } from '../pro/lib.js';
import { copyButton, downloadButton, uid } from '../../ui.js';
import { linkOption } from '../../linkload.js';
import { fmtBytes } from '../../core.js';
export { h, icon, announce, store, fmtBytes, uid };
export { field, select, seg, check, debounce } from '../../ui.js';

let faces = false;
export function loadMono() {
  if (faces || !('FontFace' in window)) return; faces = true;
  for (const w of [400, 600]) { const f = new FontFace('Dv Mono', `url(${VENDOR()}studio/fonts/jetbrains-mono-${w}-normal.woff)`, { weight: String(w), display: 'swap' }); document.fonts.add(f); f.load().catch(() => { /* the system mono face is used */ }); }
}
export const root = (container, ...kids) => { loadMono(); const el = h('div', { class: 'dv' }, ...kids); container.append(el); return el; };
export const btn = (label, onclick, ic, cls = 'btn btn-quiet dv-b') => h('button', { class: cls, type: 'button', onclick }, ic ? icon(ic, 'sm') : null, label);
export const link = (label, onclick) => h('button', { class: 'dv-link', type: 'button', onclick }, label);
export const copyBtn = (get, label = 'Copy') => copyButton(get, label, 'btn btn-quiet dv-b');
export const copyOf = (get, what) => { const b = copyButton(get, 'Copy', 'btn btn-quiet dv-b dv-cp'); b.setAttribute('aria-label', 'Copy ' + what); return b; };
export const saveBtn = (get, name, label = 'Download', mime) => downloadButton(get, name, label, mime, 'btn btn-quiet dv-b');
export const plural = (n, w, p) => `${n.toLocaleString('en-US')} ${n === 1 ? w : p || w + 's'}`;
export const secretNote = t => h('p', { class: 'dv-safe' }, icon('shield', 'sm'), h('span', {}, t));

// one line that says how things stand: kind ok | warn | err | info
export function status(live = true) {
  const text = h('span', {}), ic = h('span', { class: 'dv-st-i' }), el = h('div', { class: 'dv-st', role: live ? 'status' : false }, ic, text); let last = '';
  return { el, set(kind, msg, ...more) { const k = kind + msg; el.dataset.kind = msg ? kind : ''; if (k !== last || more.length) { last = k; ic.replaceChildren(msg && kind !== 'plain' ? icon({ ok: 'check', warn: 'alert', err: 'alert', info: 'info' }[kind] || 'info', 'sm') : ''); text.replaceChildren(msg || '', ...more); } } };
}
export function pane({ title, id, actions = [], body, foot, cls = '' }) {
  return h('section', { class: 'dv-pane ' + cls, 'aria-label': title }, h('div', { class: 'dv-ph' }, id ? h('label', { class: 'dv-pt', for: id }, title) : h('h2', { class: 'dv-pt' }, title), h('div', { class: 'dv-pa' }, actions)), h('div', { class: 'dv-pb' }, body), foot ? h('div', { class: 'dv-pf' }, foot) : null);
}
export const bench = (bar, ...panes) => h('div', { class: 'dv-bench' + (panes.some(p => p.classList.contains('dv-short')) ? ' short' : '') }, bar && bar.length ? h('div', { class: 'dv-bar' }, bar.map(b => b.el || b)) : null, h('div', { class: 'dv-panes' }, panes));
export const card = (title, ...kids) => h('section', { class: 'dv-card', 'aria-label': title || false }, title ? h('h2', {}, title) : null, ...kids);
export const more = (title, ...kids) => h('details', { class: 'dv-more' }, h('summary', {}, icon('right', 'sm'), title), h('div', { class: 'dv-more-b' }, ...kids));

// file button + drop + link, for any file type
export function opener({ onFiles, drop, multiple, label = 'Open file', accept = '' }) {
  const input = h('input', { type: 'file', class: 'sr', multiple: !!multiple, tabindex: '-1', 'aria-hidden': 'true', accept: accept || false });
  input.addEventListener('change', () => { if (input.files.length) onFiles([...input.files]); input.value = ''; });
  if (drop) { let n = 0; drop.addEventListener('dragenter', e => { e.preventDefault(); n++; drop.classList.add('over'); }); drop.addEventListener('dragover', e => e.preventDefault()); drop.addEventListener('dragleave', () => { if (--n <= 0) { n = 0; drop.classList.remove('over'); } }); drop.addEventListener('drop', e => { e.preventDefault(); n = 0; drop.classList.remove('over'); const f = [...(e.dataTransfer?.files || [])]; if (f.length) { e.stopPropagation(); onFiles(multiple ? f : f.slice(0, 1)); } }); }
  return { btn: h('span', { class: 'dv-open' }, btn(label, () => input.click(), 'upload'), input), link: linkOption({ accept, multiple, onFiles, drop, label: 'Use a link' }) };
}

export const FLAT = 'dv-b dv-flat';
const HOLD = 400000, SHOW = 200000;
// Text input that stays quick: long text is held in memory and only its start is shown.
// o: { title, placeholder, sample, sampleLabel, onChange(text, name), lines, maxMb, files: false }
export function textIn(o) {
  const id = uid('dv'), ta = h('textarea', { id, class: 'dv-ta', spellcheck: 'false', autocapitalize: 'off', autocomplete: 'off', placeholder: o.placeholder || false, wrap: o.wrap ? 'soft' : 'off', rows: o.rows || 8, 'aria-describedby': id + 's' });
  const gut = o.lines ? h('div', { class: 'dv-gut', 'aria-hidden': 'true' }, h('pre')) : null, max = (o.maxMb || 30) * 1048576;
  const st = status(); st.el.id = id + 's'; let held = null, name = '', gl = 0;
  const heldName = h('strong'), heldPre = h('pre', { class: 'dv-pre', tabindex: '0', 'aria-label': 'Start of the text' });
  const heldBox = h('div', { class: 'dv-held', hidden: true }, h('p', {}, heldName, h('span', {}, 'This is long, so only the start is shown. All of it is used.')), heldPre);
  const box = h('div', { class: 'dv-tbox' + (gut ? ' has-gut' : '') }, gut, ta);
  const drawGut = () => { if (!gut) return; let n = 1; for (let i = ta.value.indexOf('\n'); i >= 0; i = ta.value.indexOf('\n', i + 1)) n++; if (n !== gl) { gl = n; gut.firstChild.textContent = Array.from({ length: n }, (_, i) => i + 1).join('\n'); } gut.firstChild.style.transform = `translateY(${-ta.scrollTop}px)`; };
  ta.addEventListener('scroll', () => { if (gut) gut.firstChild.style.transform = `translateY(${-ta.scrollTop}px)`; }, { passive: true });
  const api = {
    id, ta, status: st, get name() { return name; },
    get: () => (held !== null ? held : ta.value),
    set(t, n = '', quiet) { name = n; const big = t.length > HOLD; held = big ? t : null; ta.value = big ? '' : t; box.hidden = big; heldBox.hidden = !big; if (big) { heldName.textContent = `${n || 'Pasted text'}, ${fmtBytes(t.length)}`; heldPre.textContent = t.slice(0, 3000) + '\n\u2026'; } drawGut(); if (!quiet) o.onChange(t, n); },
    select(a, b) { if (held !== null) return; ta.focus(); ta.setSelectionRange(a, b); const line = ta.value.slice(0, a).split('\n').length, lh = parseFloat(getComputedStyle(ta).lineHeight) || 20; ta.scrollTop = Math.max(0, line * lh - ta.clientHeight / 2); },
  };
  ta.addEventListener('input', () => { name = ''; drawGut(); if (ta.value.length > HOLD * 1.5) api.set(ta.value); else o.onChange(ta.value, ''); });
  ta.addEventListener('paste', e => { const t = e.clipboardData && e.clipboardData.getData('text/plain'); if (t && t.length > HOLD) { e.preventDefault(); if (t.length > max) { st.set('err', `That is ${fmtBytes(t.length)}. The limit here is ${o.maxMb || 30} MB.`); return; } api.set((ta.value.slice(0, ta.selectionStart) + t + ta.value.slice(ta.selectionEnd)), ''); } });
  const readFile = async f => { if (o.onFile && o.onFile(f)) return; if (f.size > max) { st.set('err', `${f.name} is ${fmtBytes(f.size)}. The limit here is ${o.maxMb || 30} MB.`); return; } try { const b = new Uint8Array(await f.arrayBuffer()); let t; if (b[0] === 0xff && b[1] === 0xfe) t = new TextDecoder('utf-16le').decode(b); else if (b[0] === 0xfe && b[1] === 0xff) t = new TextDecoder('utf-16be').decode(b); else { try { t = new TextDecoder('utf-8', { fatal: true }).decode(b); } catch (e) { t = new TextDecoder('windows-1252').decode(b); } } if (/\u0000/.test(t.slice(0, 4000))) { st.set('err', `${f.name} is not a text file.`); return; } api.set(t, f.name); announce(`${f.name} opened.`); } catch (e) { st.set('err', `${f.name} could not be read. Try opening it again.`); } };
  const op = o.files === false ? null : opener({ onFiles: f => readFile(f[0]), drop: null });
  const acts = [op && op.btn, o.sample != null && btn(o.sampleLabel || 'Sample', () => { const s = typeof o.sample === 'function' ? o.sample() : o.sample; api.set(s, ''); }, null, FLAT), btn('Clear', () => { api.set('', ''); ta.focus(); }, null, FLAT)];
  api.el = pane({ title: o.title, id, actions: [...(o.actions || []), ...acts], body: [box, heldBox, o.below || null], foot: [st.el, o.footLink || null, op && !o.noLink && op.link], cls: 'dv-in' + (o.short ? ' dv-short' : '') });
  if (op) { let n = 0; const d = api.el; d.addEventListener('dragenter', e => { e.preventDefault(); n++; d.classList.add('over'); }); d.addEventListener('dragover', e => e.preventDefault()); d.addEventListener('dragleave', () => { if (--n <= 0) { n = 0; d.classList.remove('over'); } }); d.addEventListener('drop', e => { n = 0; d.classList.remove('over'); const f = e.dataTransfer?.files; if (f && f.length) { e.preventDefault(); e.stopPropagation(); readFile(f[0]); } }); }
  return api;
}
const TOK = /("(?:\\.|[^"\\])*")(\s*:)?|(-?\d[\d.eE+-]*)|\b(true|false|null)\b/g;
export function paintJson(el, text) { // coloured JSON as text nodes and spans
  const f = document.createDocumentFragment(); let p = 0; const s = (c, t) => { const x = document.createElement('span'); x.className = c; x.textContent = t; f.append(x); };
  for (const m of text.matchAll(TOK)) { if (m.index > p) f.append(text.slice(p, m.index)); if (m[1]) { s(m[2] ? 'j-k' : 'j-s', m[1]); if (m[2]) f.append(m[2]); } else s(m[3] ? 'j-n' : 'j-l', m[0]); p = m.index + m[0].length; }
  f.append(text.slice(p)); el.replaceChildren(f);
}
// Read-only result. o: { title, name: () => file name, mime, json, lines, actions, empty }
export function textOut(o) {
  let full = ''; const pre = h('pre', { class: 'dv-pre dv-out' + (o.wrap ? ' soft' : ''), tabindex: '0', role: 'group', 'aria-label': o.title }), st = status(), cut = h('p', { class: 'dv-cut', hidden: true });
  pre.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a') { e.preventDefault(); const r = document.createRange(); r.selectNodeContents(pre); const s = (pre.getRootNode().getSelection || getSelection).call(pre.getRootNode().getSelection ? pre.getRootNode() : window); s.removeAllRanges(); s.addRange(r); } });
  const api = { pre, status: st, get: () => full, set(t) { full = t || ''; const big = full.length > SHOW, v = big ? full.slice(0, SHOW) : full; if (o.json && api.color !== false && v.length < 120000) paintJson(pre, v); else pre.textContent = v; pre.scrollTop = 0; pre.classList.toggle('empty', !full); if (!full && o.empty) pre.textContent = o.empty; cut.hidden = !big; if (big) cut.textContent = `Showing the first ${fmtBytes(SHOW)} of ${fmtBytes(full.length)}. Copy and Download use all of it.`; } };
  api.el = pane({ title: o.title, actions: [...(o.actions || []), copyBtn(api.get), o.name ? saveBtn(o.save || api.get, o.name, 'Download', o.mime) : null], body: [pre, cut, o.below || null], foot: st.el, cls: 'dv-res' }); return api;
}

// Runs a self-contained core here for small input and in a Worker for large input. The side that did the last job keeps its state.
export function engine(factories, { big = 150000 } = {}) {
  const [outer, inner] = factories; let local = null, worker = null, remote = false, seq = 0, dead = false; const wait = new Map();
  const here = () => (local ||= inner ? outer(inner()) : outer());
  const kill = () => { if (worker) worker.terminate(); worker = null; for (const w of wait.values()) w.rej(Object.assign(new Error('stopped'), { stopped: true })); wait.clear(); };
  function start() {
    if (worker || dead) return worker; const src = `const api=(${outer})(${inner ? `(${inner})()` : ''});onmessage=async e=>{const{id,m,a}=e.data;try{const r=await api[m](...a.map(x=>x==='\\u0000progress'?(d,t)=>postMessage({id,p:[d,t]}):x));postMessage({id,r})}catch(x){postMessage({id,x:String(x&&x.message||x)})}}`;
    const url = URL.createObjectURL(new Blob([src], { type: 'text/javascript' }));
    try { worker = new Worker(url); } catch (e) { dead = true; return null; } setTimeout(() => URL.revokeObjectURL(url), 10000);
    worker.onmessage = e => { const { id, r, x, p } = e.data, w = wait.get(id); if (!w) return; if (p) { if (w.progress) w.progress(...p); return; } wait.delete(id); if (x) w.rej(new Error(x)); else w.res(r); };
    worker.onerror = e => { e.preventDefault(); dead = true; const all = [...wait.values()]; wait.clear(); worker = null; all.forEach(w => Promise.resolve().then(() => here()[w.m](...w.a.map(v => (v === '\u0000progress' ? w.progress : v)))).then(w.res, w.rej)); remote = false; }; return worker;
  }
  const ask = (m, a, progress) => new Promise((res, rej) => { const id = ++seq; wait.set(id, { res, rej, m, a, progress }); worker.postMessage({ id, m, a }); });
  return {
    // fresh: replaces a job that is still running
    async run(m, a, { size = 0, fresh = true, force, progress } = {}) { if ((size > big || force) && !dead) { if (fresh && wait.size) kill(); if (start()) { remote = true; return ask(m, a, progress); } } else if (fresh && wait.size) kill(); remote = false; return here()[m](...a.map(v => (v === '\u0000progress' ? progress : v))); },
    ask(m, ...a) { return remote && worker ? ask(m, a) : Promise.resolve(here()[m](...a)); }, stop: kill, get remote() { return remote; },
  };
}
export const PROGRESS = '\u0000progress';
// runs work(isCurrent) so that only the newest result is shown; busy(size) appears after a moment
export function latest(st) { let n = 0; return async (size, work, show) => { const my = ++n, t = setTimeout(() => { if (my === n && st) st.set('info', `Working on ${fmtBytes(size)}\u2026`); }, 200); try { const r = await work(); if (my === n) show(r); } catch (e) { if (!e.stopped && my === n) { if (st) st.set('err', 'That did not work. The data may be too large for this browser.'); console.warn(e); } } finally { clearTimeout(t); } }; }
export const settings = (slug, def) => { const s = store.load(slug, def); return { ...s, save(p) { Object.assign(this, p); const o = {}; for (const k in def) o[k] = this[k]; store.save(slug, o); } }; };
export function table(head, rows, cls = '') { return h('div', { class: 'dv-tw ' + cls, tabindex: '0', role: 'group', 'aria-label': 'Table, scrolls sideways' }, h('table', { class: 'dv-t' }, h('thead', {}, h('tr', {}, head.map(x => h('th', { scope: 'col' }, x)))), h('tbody', {}, rows.map(r => h('tr', {}, r.map(c => h('td', {}, c))))))); }
