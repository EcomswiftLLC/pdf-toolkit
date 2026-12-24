// Screen parts shared by the WordPress generators: bound form controls, tabs, code output with colours, and the file tree.
import { h, icon, root, btn, copyBtn, saveBtn, textOut, card, field, select, seg, check, announce, uid, status, plural, debounce, settings, opener } from '../dev/shared-ui.js';
import { textarea, copyText } from '../../ui.js';
import { saveBlob, registerIcons } from '../../core.js';
import { zipBlob } from '../pro/lib.js';
export { h, icon, root, btn, copyBtn, saveBtn, textOut, card, field, select, seg, check, announce, uid, status, plural, debounce, settings, textarea, copyText, saveBlob, zipBlob };
export { more, link, textIn } from '../dev/shared-ui.js';

registerIcons({ folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2.500h8a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>', plus: '<path d="M12 5v14M5 12h14"/>' });
export const getPath = (o, p) => p.split('.').reduce((a, k) => (a == null ? undefined : a[k]), o);
export const setPath = (o, p, v) => { const k = p.split('.'), l = k.pop(); let a = o; for (const x of k) a = a[x] ??= {}; a[l] = v; };
// Controls tied to one state object. Every edit calls change(path).
export function bind(s, change) {
  const v = (k, d = '') => getPath(s, k) ?? d, on = (k, f) => x => { setPath(s, k, f ? f(x) : x); change(k); };
  return {
    text: (k, label, o = {}) => { const f = field({ label, value: v(k), spellcheck: o.code ? false : undefined, onInput: on(k), ...o }); if (o.code) f.input.classList.add('mono'); return f.el; },
    num: (k, label, o = {}) => field({ label, type: 'number', value: v(k), onInput: on(k), ...o }).el,
    area: (k, label, o = {}) => textarea({ label, value: v(k), rows: 3, onInput: on(k), ...o }).el,
    pick: (k, label, choices, o = {}) => select({ label, value: String(v(k)), choices: opts(choices), onInput: on(k), ...o }).el,
    seg: (k, label, choices, o = {}) => seg({ label, value: String(v(k)), choices: opts(choices), onInput: on(k), ...o }).el,
    tick: (k, label, help) => check({ label, value: !!v(k, false), help, onInput: on(k) }).el,
    // a set of ticks that writes a list
    set: (k, label, choices) => h('fieldset', { class: 'xw-set' }, h('legend', {}, label), opts(choices).map(c => { const i = h('input', { type: 'checkbox', checked: v(k, []).includes(c.v) }); i.addEventListener('change', () => { const cur = v(k, []).filter(x => x !== c.v); setPath(s, k, i.checked ? opts(choices).map(x => x.v).filter(x => x === c.v || cur.includes(x)).concat(cur.filter(x => !opts(choices).some(y => y.v === x))) : cur); change(k); }); return h('label', {}, i, h('span', {}, c.t)); })),
  };
}
export const opts = c => c.map(x => (Array.isArray(x) ? { v: x[0], t: x[1], d: x[2] } : typeof x === 'string' ? { v: x, t: x } : x));
export const grid = (...k) => h('div', { class: 'xw-grid' }, ...k);
export const help = (...t) => h('p', { class: 'dv-help' }, ...t);
export const code = t => h('code', { class: 'xw-c' }, t);
export const removeBtn = (what, fn) => h('button', { class: 'iconbtn', type: 'button', 'aria-label': 'Remove ' + what, onclick: fn }, icon('trash'));

// tabs with arrow keys. list: [[id, label, build() => node]]
export function tabs(label, list, { value, onChange } = {}) {
  const id = uid('xt'), body = h('div', { class: 'xw-tabp', role: 'tabpanel', id: id + 'p', tabindex: '-1' }); let cur = null;
  const bs = list.map(([k, t]) => h('button', { type: 'button', role: 'tab', id: `${id}-${k}`, 'aria-controls': id + 'p', onclick: () => api.show(k) }, t));
  const bar = h('div', { class: 'xw-tabs', role: 'tablist', 'aria-label': label }, bs);
  bar.addEventListener('keydown', e => { const n = { ArrowRight: 1, ArrowLeft: -1, Home: -99, End: 99 }[e.key]; if (!n) return; e.preventDefault(); const i = bs.findIndex(b => b.tabIndex === 0), j = n === -99 ? 0 : n === 99 ? bs.length - 1 : (i + n + bs.length) % bs.length; bs[j].focus(); api.show(list[j][0]); });
  const api = { el: h('div', { class: 'xw-tabbox' }, bar, body), bar, body, get cur() { return cur; }, show(k, quiet) { const i = Math.max(0, list.findIndex(x => x[0] === k)); cur = list[i][0]; bs.forEach((b, j) => { b.setAttribute('aria-selected', String(i === j)); b.tabIndex = i === j ? 0 : -1; }); body.setAttribute('aria-labelledby', `${id}-${cur}`); const n = list[i][2](); if (n) body.replaceChildren(...[n].flat().filter(Boolean)); if (!quiet) { bs[i].scrollIntoView({ block: 'nearest', inline: 'nearest' }); if (onChange) onChange(cur); } } };
  api.show(value ?? list[0][0], true); return api;
}

// ---- code colours, always as text nodes ----
const G = {
  php: [/(\/\*[\s\S]*?\*\/|(?:\/\/|#)[^\n]*|<!--[\s\S]*?-->)|('(?:\\[\s\S]|[^'\\])*'|"(?:\\[\s\S]|[^"\\])*")|(\$\w+)|\b(\d+(?:\.\d+)?|true|false|null)\b|(<\?php|\?>|\b(?:function|return|if|else|elseif|while|endwhile|endif|foreach|as|new|class|public|private|static|final|namespace|use|array|defined|exit|require_once|require|echo|const|var|let)\b)/g],
  css: [/(\/\*[\s\S]*?\*\/)|("[^"\n]*"|'[^'\n]*')|(--[\w-]+|[\w-]+(?=\s*:[^{}]*;))|(#[\da-f]{3,8}\b|-?\d+(?:\.\d+)?(?:px|rem|em|%|vw|s)?\b)|(@[\w-]+)/gi],
  nginx: [/((?:^|\s)#[^\n]*)|("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')|(\$\w+)|(?<=\s)(\d+[kmgdhs]?|on|off)(?=[\s;])|((?<=^[ \t]*)[a-z_\d]+(?=[\s;{]))/gm],
  sh: [/(#[^\n]*)|('[^']*'|"[^"]*")|(--[\w-]+)|\b(\d+)\b|((?<=^)(?:sudo |wp )[\w-]*)/gm],
  text: null,
};
G.js = G.php; G.json = [/(?!)()|("(?:\\.|[^"\\])*"(?!\s*:))|("(?:\\.|[^"\\])*"(?=\s*:))|\b(-?\d+(?:\.\d+)?|true|false|null)\b|(?!)()/g];
const CL = ['', 'x-cm', 'j-s', 'j-k', 'j-n', 'j-l'];
export function paint(el, text, lang) {
  const g = G[lang]; if (!g || text.length > 150000) { el.textContent = text; return; }
  const f = document.createDocumentFragment(); let p = 0;
  for (const m of text.matchAll(g[0])) { if (!m[0]) continue; const k = [1, 2, 3, 4, 5].find(i => m[i] !== undefined); if (m.index > p) f.append(text.slice(p, m.index)); f.append(h('span', { class: CL[k] }, m[0])); p = m.index + m[0].length; }
  f.append(text.slice(p)); el.replaceChildren(f);
}
export const langOf = n => (/\.(php|js|css|json)$/.exec(n) || [, /\.(xml|dist)$/.test(n) ? 'php' : 'text'])[1];

// one code pane whose text can change: views [[id, label, lang, file name]]
export function codeOut({ title, views, value, onView, actions = [], empty }) {
  let cur = value && views.some(v => v[0] === value) ? value : views[0][0], data = {}; const V = () => views.find(v => v[0] === cur);
  const o = textOut({ title, name: () => { const n = V()[3]; return typeof n === 'function' ? n() : n; }, actions, empty });
  const note = h('div', { class: 'xw-onote' }); const show = () => { const d = data[cur] || {}; o.set(d.text || ''); if (d.text) paint(o.pre, d.text, V()[2]); else if (d.empty) o.pre.textContent = d.empty; note.replaceChildren(...(d.note ? [d.note].flat().map(n => (n.nodeType ? n : h('p', {}, n))) : [])); note.hidden = !d.note; };
  const pick = views.length > 1 ? tabs(title + ' format', views.map(v => [v[0], v[1], () => { cur = v[0]; show(); return null; }]), { value: cur, onChange: onView }) : null;
  if (pick) { pick.bar.classList.add('xw-otabs'); o.pre.before(pick.bar, note); o.pre.setAttribute('role', 'tabpanel'); pick.bar.querySelectorAll('[role=tab]').forEach(b => b.removeAttribute('aria-controls')); } else o.pre.before(note);
  o.el.classList.add('xw-code'); return { el: o.el, status: o.status, set(d) { const top = o.pre.scrollTop; data = d; show(); o.pre.scrollTop = top; }, show: k => pick && pick.show(k), get cur() { return cur; }, pre: o.pre };
}

// file tree + code + ZIP. set([{ path, text } | { path, blob() , note }]) ; root folder name is part of the ZIP only
export function explorer({ title = 'Files', zipName, rootName, zipLabel = 'Download ZIP', actions = [] }) {
  let files = [], cur = null;
  const tree = h('div', { class: 'xw-tree', role: 'group', 'aria-label': 'Files in the package' }), pre = h('pre', { class: 'dv-pre xw-src', tabindex: '0', role: 'group', 'aria-label': 'File contents' }), name = h('strong', { class: 'xw-fn' }), img = h('div', { class: 'xw-imgv', hidden: true }), count = h('span', { class: 'dv-help' });
  const F = () => files.find(f => f.path === cur), cp = copyBtn(() => (F() || {}).text || ''), dl = btn('This file', async () => { const f = F(); if (f) saveBlob(f.blob ? await f.blob() : new Blob([f.text], { type: 'text/plain;charset=utf-8' }), f.path.split('/').pop()); }, 'download');
  dl.setAttribute('aria-label', 'Download this file');
  const zip = btn(zipLabel, async () => {
    zip.disabled = true; try { const list = []; for (const f of files) list.push({ name: `${rootName()}/${f.path}`, blob: f.blob ? await f.blob() : new Blob([f.text]) }); saveBlob(await zipBlob(list), zipName()); announce('ZIP downloaded.'); } catch (e) { announce('The ZIP could not be made. Try again.'); console.warn(e); } finally { zip.disabled = false; }
  }, 'download', 'btn btn-primary dv-b');
  async function show() { const f = F(); if (!f) return; name.textContent = f.path; const t = f.text !== undefined; pre.hidden = !t; img.hidden = t; cp.hidden = !t; if (t) { const top = pre.dataset.f === f.path ? pre.scrollTop : 0; paint(pre, f.text, langOf(f.path)); pre.dataset.f = f.path; pre.scrollTop = top; } else { const b = await f.blob(); if (F() !== f) return; const i = h('img', { alt: f.note || f.path }), u = URL.createObjectURL(b); i.onload = i.onerror = () => URL.revokeObjectURL(u); i.src = u; img.replaceChildren(i); } }
  function draw() {
    const node = {}; for (const f of files) { const p = f.path.split('/'), n = p.pop(); let at = node; for (const d of p) at = (at[d + '/'] ??= {}); if (n) at[n] = f; }
    const row = (o, depth) => Object.entries(o).sort(([a], [b]) => (b.endsWith('/') - a.endsWith('/')) || a.localeCompare(b)).flatMap(([k, v]) => (k.endsWith('/') ? [h('div', { class: 'xw-dir', style: `--d:${depth}` }, icon('folder', 'sm'), k), ...row(v, depth + 1)] : [h('button', { type: 'button', class: 'xw-file', style: `--d:${depth}`, 'aria-current': v.path === cur ? 'true' : false, onclick: () => { cur = v.path; draw(); show(); const b = tree.querySelector('[aria-current]'); if (b) b.focus({ preventScroll: true }); } }, icon('file', 'sm'), h('span', {}, k))]));
    tree.replaceChildren(h('div', { class: 'xw-dir top', style: '--d:0' }, icon('folder', 'sm'), rootName() + '/'), ...row(node, 1)); count.textContent = plural(files.filter(f => !f.path.endsWith('/')).length, 'file');
  }
  const el = h('section', { class: 'dv-bench xw-ex', 'aria-label': title }, h('div', { class: 'dv-ph' }, h('h2', { class: 'dv-pt' }, title, ' ', count), h('div', { class: 'dv-pa' }, actions, zip)), h('div', { class: 'xw-exb' }, tree, h('div', { class: 'xw-view' }, h('div', { class: 'xw-vh' }, name, h('div', { class: 'dv-pa' }, cp, dl)), pre, img)));
  return { el, zip, set(list, open) { files = list; if (open && list.some(f => f.path === open)) cur = open; if (!files.some(f => f.path === cur)) cur = (files.find(f => f.text !== undefined) || files[0] || {}).path; draw(); show(); }, open(p) { cur = p; draw(); show(); }, get files() { return files; } };
}
// what to fix and what to know. list: [{ k: 'err' | 'warn' | 'info', t, d }]
export function checksBox(okText) {
  const el = h('div', { class: 'xw-checks', role: 'status' }); let last = '';
  return { el, set(list) { list = list.filter((x, i) => list.findIndex(y => y.t === x.t) === i); const s = JSON.stringify(list); if (s === last) return; last = s; const w = { err: 'Fix', warn: 'Check', info: 'Note' }; el.replaceChildren(list.length ? h('ul', {}, list.map(x => h('li', { 'data-kind': x.k }, icon(x.k === 'info' ? 'info' : 'alert', 'sm'), h('div', {}, h('strong', {}, `${w[x.k]}: ${x.t}`), x.d ? h('p', {}, x.d) : null)))) : h('p', { class: 'ok' }, icon('check', 'sm'), okText)); } };
}
export const steps = (title, list) => card(title, h('ol', { class: 'xw-steps' }, list.map(x => h('li', {}, x))));
export const cmdBox = (get, what) => { const pre = h('pre', { class: 'dv-pre xw-cmd', tabindex: '0', role: 'group', 'aria-label': what }); return { el: h('div', { class: 'xw-cmdb' }, pre, copyBtn(() => pre.textContent)), set(t) { paint(pre, t, 'sh'); } }; };
export const resetBtn = fn => btn('Start again', fn, 'rotl');
// code pasted for import
export function importer({ title, intro, placeholder, action = 'Read this code', sample, onRead }) {
  const ta = textarea({ label: 'Code to read', rows: 8, mono: true, spellcheck: false, placeholder, nowrap: true }), st = status();
  const go = () => { const t = ta.get(); if (!t.trim()) { st.set('err', 'Paste some code first.'); return; } if (t.length > 1e6) { st.set('err', 'That is over 1 MB of text. Paste only the part you want to edit.'); return; } try { st.set('ok', onRead(t) || 'Loaded into the form.'); } catch (e) { st.set('err', e.message); } };
  const body = h('div', { class: 'dv-more-b' }), op = opener({ accept: '.php,.json,.txt,.inc', drop: body, onFiles: async f => { ta.set(await f[0].text()); go(); } });
  body.append(help(intro), ta.el, h('div', { class: 'dv-acts' }, btn(action, go, 'check', 'btn btn-primary dv-b'), op.btn, sample ? btn('Load an example', () => ta.set(sample), null, 'btn btn-quiet dv-b') : ''), op.link, st.el);
  return h('details', { class: 'dv-more xw-imp' }, h('summary', {}, icon('right', 'sm'), title), body);
}
export const addBtn = (label, fn) => btn(label, fn, 'plus');
export const inl = (title, ...kids) => h('details', { class: 'xw-inl' }, h('summary', {}, title), h('div', { class: 'dv-stack' }, ...kids));
// keeps the caret where it was when a form is drawn again
export function redraw(box, build) {
  const all = () => [...box.querySelectorAll('input,select,textarea,button,summary')], a = box.getRootNode().activeElement, i = all().indexOf(a), n = a && a.getAttribute && a.getAttribute('data-f'), open = [...box.querySelectorAll('details')].map(d => d.open); build();
  box.querySelectorAll('details').forEach((d, j) => { if (open[j]) d.open = true; }); if (i < 0) return; const t = (n && box.querySelector(`[data-f="${n}"]`)) || all()[Math.min(i, all().length - 1)]; if (t) t.focus({ preventScroll: true });
}
