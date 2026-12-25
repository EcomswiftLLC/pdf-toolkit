// Shared parts of the writing tools: the text editor with marks, opening and saving files, counts, the result views. User text only ever goes in as text nodes.
import { h, icon, announce, copyButton, debounce, uid } from '../../ui.js';
import { saveBlob, fmtBytes } from '../../core.js';
import { loadScript, VENDOR } from '../office-lib.js';
import { btn, pane, bench, card, more, FLAT, copyBtn, status } from '../dev/shared-ui.js';
import { countWords, loadLexicon, tokenize } from './lang.js';
import { aiPanel } from './ondevice.js';
export { h, icon, announce, debounce, uid, btn, pane, bench, card, more, FLAT, copyBtn, status, countWords, aiPanel };
export { seg, check, field, textarea, select } from '../../ui.js';

export const num = n => Number(n).toLocaleString('en-US');
export const plural = (n, one, many) => `${num(n)} ${n === 1 ? one : many || one + 's'}`;
export const readingTime = words => { const s = Math.round(words / 230 * 60); return s < 60 ? `${s} sec` : `${Math.floor(s / 60)} min${s % 60 >= 5 && s < 600 ? ` ${s % 60} sec` : ''}`; };
export const MAX_CHARS = 300000;
export const root = (container, ...kids) => { const el = h('div', { class: 'dv wr' }, ...kids); container.append(el); return el; };
export const lexicon = () => loadLexicon(VENDOR());

// ---------- what this browser remembers ----------
const KEY = 'es-write:';
export const memory = {
  get(k, def) { try { const v = localStorage.getItem(KEY + k); return v == null ? def : JSON.parse(v); } catch (e) { return def; } },
  set(k, v) { try { localStorage.setItem(KEY + k, JSON.stringify(v)); return true; } catch (e) { return false; } }, // storage full or blocked: the tool still works
  drop(k) { try { localStorage.removeItem(KEY + k); } catch (e) { /* nothing stored */ } },
};
export function options(slug, def) { const o = { ...def, ...memory.get(slug + ':options', {}) }; return { ...o, save(p) { Object.assign(this, p); const x = {}; for (const k in def) x[k] = this[k]; memory.set(slug + ':options', x); } }; }

// ---------- files ----------
const fflate = async () => { if (!window.fflate) await loadScript(VENDOR() + 'fflate.js'); return window.fflate; };
class FileError extends Error {}
export async function readTextFile(f) {
  const ext = (/\.([a-z0-9]+)$/i.exec(f.name) || ['', ''])[1].toLowerCase();
  if (f.size > 15 * 1048576) throw new FileError(`${f.name} is ${fmtBytes(f.size)}. The limit is 15 MB.`);
  const b = new Uint8Array(await f.arrayBuffer());
  if (ext === 'docx' || (b[0] === 0x50 && b[1] === 0x4B)) {
    const z = (await fflate()).unzipSync(b, { filter: x => x.name === 'word/document.xml' }), d = z['word/document.xml']; if (!d) throw new FileError(`${f.name} is not a Word document.`);
    const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main', xml = new DOMParser().parseFromString(new TextDecoder().decode(d), 'application/xml'), out = [];
    for (const p of xml.getElementsByTagNameNS(W, 'p')) { let t = ''; for (const n of p.getElementsByTagNameNS(W, '*')) { if (n.closest && n.parentElement && n.parentElement.localName === 'del') continue; if (n.localName === 't') t += n.textContent; else if (n.localName === 'tab' && n.parentElement.localName === 'r') t += '\t'; else if (n.localName === 'br' || n.localName === 'cr') t += '\n'; } out.push(t); }
    return out.join('\n\n').replace(/\n{3,}/g, '\n\n').trim();
  }
  if (!['txt', 'md', 'markdown', 'text', 'log', ''].includes(ext) && !/^text\//.test(f.type)) throw new FileError(`This tool opens .txt, .md and .docx files. ${f.name} is something else.`);
  let t; if (b[0] === 0xFF && b[1] === 0xFE) t = new TextDecoder('utf-16le').decode(b); else if (b[0] === 0xFE && b[1] === 0xFF) t = new TextDecoder('utf-16be').decode(b); else { try { t = new TextDecoder('utf-8', { fatal: true }).decode(b); } catch (e) { t = new TextDecoder('windows-1252').decode(b); } }
  if (/\u0000/.test(t.slice(0, 4000))) throw new FileError(`${f.name} is not a text file.`);
  return t.replace(/\r\n?/g, '\n');
}
const xmlText = t => t.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c])).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');
export async function makeDocx(text) {
  const { zipSync, strToU8 } = await fflate(), NS = 'http://schemas.openxmlformats.org/', head = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
  const paras = text.split(/\n/).map(p => `<w:p>${p ? p.split('\t').map(x => `<w:r><w:t xml:space="preserve">${xmlText(x)}</w:t></w:r>`).join('<w:r><w:tab/></w:r>') : ''}</w:p>`).join('');
  return new Blob([zipSync({
    '[Content_Types].xml': strToU8(`${head}<Types xmlns="${NS}package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>`),
    '_rels/.rels': strToU8(`${head}<Relationships xmlns="${NS}package/2006/relationships"><Relationship Id="rId1" Type="${NS}officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`),
    'word/document.xml': strToU8(`${head}<w:document xmlns:w="${NS}wordprocessingml/2006/main"><w:body>${paras}<w:sectPr/></w:body></w:document>`),
  })], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
}
// Download button with a choice of file type
export function saveMenu(getText, name) {
  const go = async type => { const t = getText(); if (!t.trim()) { announce('Nothing to download yet.'); return; } try { saveBlob(type === 'docx' ? await makeDocx(t) : new Blob([t], { type: 'text/plain;charset=utf-8' }), `${name}.${type}`); } catch (e) { announce('The file could not be made. Try .txt instead.'); console.warn(e); } };
  return h('span', { class: 'wr-save', role: 'group', 'aria-label': 'Download' }, btn('.txt', () => go('txt'), 'download'), btn('.docx', () => go('docx')));
}

// ---------- the editor ----------
// A plain text box with marks drawn behind it. o: { slug, title, placeholder, sample, sampleLabel, actions, onChange(text), onMark(id), popover(id) -> node, readonlyMarks }
// Marks: { id, s, e, cls }. The box itself holds the text, so typing, selection, spelling of names and screen readers work as in any text box.
export function editor(o) {
  const id = uid('wr'), ta = h('textarea', { id, class: 'wr-ta', rows: 10, spellcheck: 'false', placeholder: o.placeholder || 'Type or paste your text here', 'aria-describedby': id + 'c' });
  const back = h('div', { class: 'wr-back', 'aria-hidden': 'true' }), pop = h('div', { class: 'wr-pop', role: 'group', 'aria-label': 'Suggestion', hidden: true });
  const box = h('div', { class: 'wr-box' }, h('div', { class: 'wr-clip' }, back), ta, pop), count = h('p', { class: 'wr-count', id: id + 'c' }), msg = h('p', { class: 'wr-msg', role: 'alert' });
  const file = h('input', { type: 'file', class: 'sr', accept: '.txt,.md,.docx,text/plain,text/markdown', tabindex: '-1', 'aria-hidden': 'true' });
  let marks = [], active = null, last = '', hist = [''], at = 0, name = '';
  const nodes = new Map();
  function draw() {
    const f = document.createDocumentFragment(), t = ta.value; let p = 0; nodes.clear();
    for (const m of marks) { if (m.s < p || m.e > t.length) continue; if (m.s > p) f.append(t.slice(p, m.s)); const x = h('mark', { class: 'wr-m ' + m.cls + (m.id === active ? ' on' : '') }, t.slice(m.s, m.e)); nodes.set(m.id, x); f.append(x); p = m.e; }
    f.append(t.slice(p) + '\n'); back.replaceChildren(f); size();
  }
  const size = () => { back.style.width = ta.clientWidth + 'px'; back.style.transform = `translateY(${-ta.scrollTop}px)`; place(); };
  function place() { if (pop.hidden) return; const m = nodes.get(active); if (!m) { hide(); return; } const a = m.getClientRects()[0], b = box.getBoundingClientRect(); if (!a || a.bottom < b.top || a.top > b.bottom) { hide(); return; } const w = pop.offsetWidth, below = a.bottom - b.top + 6; pop.style.left = Math.max(6, Math.min(a.left - b.left, b.width - w - 6)) + 'px'; pop.style.top = (below + pop.offsetHeight > b.height + 60 && a.top - b.top > pop.offsetHeight + 8 ? a.top - b.top - pop.offsetHeight - 6 : below) + 'px'; }
  const hide = () => { pop.hidden = true; pop.replaceChildren(); };
  const counts = () => { const w = countWords(ta.value); count.textContent = ta.value ? `${plural(w, 'word')}, ${plural(ta.value.length, 'character')}, about ${readingTime(w)} to read` : 'Nothing here yet'; clear.disabled = !ta.value; };
  const keep = debounce(() => { if (!o.slug) return; if (ta.value) memory.set(o.slug + ':text', ta.value); else memory.drop(o.slug + ':text'); }, 500);
  // after an edit the marks move along with the text; the ones that were touched go away until the next check
  function shift() {
    const a = last, b = ta.value; let i = 0; const n = Math.min(a.length, b.length); while (i < n && a[i] === b[i]) i++;
    let j = 0; while (j < n - i && a[a.length - 1 - j] === b[b.length - 1 - j]) j++; const end = a.length - j, d = b.length - a.length;
    marks = marks.filter(m => m.e < i || m.s > end).map(m => (m.s > end ? { ...m, s: m.s + d, e: m.e + d } : m)); last = b;
  }
  const snap = () => { if (ta.value === hist[at]) return; hist = hist.slice(Math.max(0, at - 60), at + 1); hist.push(ta.value); at = hist.length - 1; if (o.onHistory) o.onHistory(); };
  const typed = debounce(snap, 600); let frame = 0; // several input events in one frame are handled once
  function changed(quiet) { shift(); hide(); draw(); counts(); keep(); if (!quiet) o.onChange(ta.value); }
  ta.addEventListener('input', () => { msg.textContent = ''; if (ta.value.length > MAX_CHARS) { ta.value = ta.value.slice(0, MAX_CHARS); msg.textContent = `This tool works on up to ${num(MAX_CHARS)} characters at a time. The rest was left out.`; } typed(); if (!frame) frame = requestAnimationFrame(() => { frame = 0; changed(); }); });
  ta.addEventListener('scroll', size, { passive: true });
  ta.addEventListener('keydown', e => { if (e.key === 'Escape' && !pop.hidden) { hide(); return; } if (!(e.ctrlKey || e.metaKey) || e.altKey) return; const k = e.key.toLowerCase(); if (k === 'z' && !e.shiftKey) { e.preventDefault(); api.undo(); } else if (k === 'y' || (k === 'z' && e.shiftKey)) { e.preventDefault(); api.redo(); } });
  ta.addEventListener('click', () => { if (ta.selectionStart !== ta.selectionEnd) return; const c = ta.selectionStart, m = marks.find(x => x.s <= c && x.e >= c); if (!m) { hide(); return; } if (o.onMark) o.onMark(m.id); api.activate(m.id, true); });
  const outside = e => { if (!pop.hidden && !e.composedPath().includes(box)) hide(); }; document.addEventListener('pointerdown', outside);
  const ro = new ResizeObserver(() => size()); ro.observe(ta);
  async function open(f) { msg.textContent = ''; try { const t = await readTextFile(f); if (!t.trim()) throw new FileError(`${f.name} has no text in it.`); name = f.name.replace(/\.[^.]+$/, ''); api.set(t.slice(0, MAX_CHARS)); if (t.length > MAX_CHARS) msg.textContent = `${f.name} is long. The first ${num(MAX_CHARS)} characters were opened.`; announce(`${f.name} opened.`); } catch (e) { msg.textContent = e instanceof FileError ? e.message : `${f.name} could not be opened. Save it again as .docx or .txt and retry.`; } }
  file.addEventListener('change', () => { if (file.files[0]) open(file.files[0]); file.value = ''; });
  const clear = btn('Clear', () => { api.set(''); if (o.onClear) o.onClear(); ta.focus(); const m = `Your text is cleared from this browser.${o.stays ? ` ${o.stays}` : ''}`; msg.textContent = m; announce(m); }, null, FLAT);
  const api = {
    ta, box, count, get name() { return name; }, get: () => ta.value, get canUndo() { return at > 0; }, get canRedo() { return at < hist.length - 1; },
    set(t, quiet) { snap(); ta.value = t; snap(); if (!t) name = ''; changed(quiet); },
    replace(s, e, r) { snap(); const top = ta.scrollTop; ta.value = ta.value.slice(0, s) + r + ta.value.slice(e); ta.scrollTop = top; snap(); changed(); },
    undo() { snap(); if (at > 0) { at--; jump(); } }, redo() { if (at < hist.length - 1) { at++; jump(); } },
    setMarks(list) { marks = [...list].sort((a, b) => a.s - b.s || b.e - a.e); last = ta.value; draw(); },
    activate(mid, withPop) { const old = nodes.get(active); if (old) old.classList.remove('on'); active = mid; const m = nodes.get(mid); if (m) m.classList.add('on'); if (withPop && o.popover && m) { const n = o.popover(mid); if (n) { pop.replaceChildren(n); pop.hidden = false; place(); } } else hide(); },
    reveal(mid) { const m = nodes.get(mid); if (m) { ta.scrollTop = Math.max(0, m.offsetTop - ta.clientHeight / 3); size(); } }, hide,
    destroy() { cancelAnimationFrame(frame); ro.disconnect(); document.removeEventListener('pointerdown', outside); },
  };
  function jump() { const top = ta.scrollTop; ta.value = hist[at]; ta.scrollTop = top; changed(); if (o.onHistory) o.onHistory(); }
  api.el = pane({ title: o.title || 'Your text', id, actions: [h('span', { class: 'dv-open' }, btn('Open', () => file.click(), 'upload'), file), o.sample ? btn(o.sampleLabel || 'Sample', () => { api.set(typeof o.sample === 'function' ? o.sample() : o.sample); }, null, FLAT) : null, clear, ...(o.actions || [])], body: [box, o.below || null], foot: [h('div', { class: 'wr-foot' }, count, msg)], cls: 'wr-in' });
  api.el.querySelector('.dv-open button').setAttribute('aria-label', 'Open a .txt, .md or .docx file');
  let n = 0; const d = api.el; d.addEventListener('dragenter', e => { if (![...(e.dataTransfer?.types || [])].includes('Files')) return; e.preventDefault(); n++; d.classList.add('over'); }); d.addEventListener('dragover', e => { if ([...(e.dataTransfer?.types || [])].includes('Files')) e.preventDefault(); }); d.addEventListener('dragleave', () => { if (n && --n <= 0) { n = 0; d.classList.remove('over'); } }); d.addEventListener('drop', e => { n = 0; d.classList.remove('over'); const f = e.dataTransfer?.files?.[0]; if (f) { e.preventDefault(); e.stopPropagation(); open(f); } });
  api.start = () => { const t = o.slug ? memory.get(o.slug + ':text', '') : ''; ta.value = last = typeof t === 'string' ? t : ''; hist = [ta.value]; at = 0; draw(); counts(); return !!ta.value; };
  return api;
}

// ---------- word by word comparison ----------
// -> [{ t, k: '=' | '-' | '+' }]
export function diffWords(a, b) {
  const A = a.match(/\s+|[\p{L}\p{N}'\u2019-]+|[^\s\p{L}\p{N}]/gu) || [], B = b.match(/\s+|[\p{L}\p{N}'\u2019-]+|[^\s\p{L}\p{N}]/gu) || []; let s = 0; while (s < A.length && s < B.length && A[s] === B[s]) s++; let e = 0; while (e < A.length - s && e < B.length - s && A[A.length - 1 - e] === B[B.length - 1 - e]) e++;
  const x = A.slice(s, A.length - e), y = B.slice(s, B.length - e), out = [], put = (t, k) => { const l = out[out.length - 1]; if (l && l.k === k) l.t += t; else if (t) out.push({ t, k }); };
  put(A.slice(0, s).join(''), '=');
  if (x.length * y.length > 4e6) { put(x.join(''), '-'); put(y.join(''), '+'); } else {
    const n = x.length, m = y.length, L = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1)); for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = x[i] === y[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
    let i = 0, j = 0; while (i < n && j < m) { if (x[i] === y[j]) { put(x[i], '='); i++; j++; } else if (L[i + 1][j] >= L[i][j + 1]) put(x[i++], '-'); else put(y[j++], '+'); } put(x.slice(i).join(''), '-'); put(y.slice(j).join(''), '+');
  }
  put(e ? A.slice(A.length - e).join('') : '', '='); return out;
}

// ---------- the result of the on-device model: shown apart, used only when the visitor says so ----------
export function aiCard({ onUse, useLabel = 'Use this text', title = 'Written by on-device AI' }) {
  let text = ''; const body = h('div', { class: 'wr-aiout', tabindex: '0', role: 'group', 'aria-label': title }), note = h('p', { class: 'dv-help' }), use = btn(useLabel, () => { onUse(text); announce('Text replaced.'); }, 'check'), cp = copyBtn(() => text);
  const el = card(title, body, note, h('div', { class: 'dv-acts' }, use, cp)); el.hidden = true;
  return { el, show(t, done, info = {}) { text = t.trim(); el.hidden = !text; body.textContent = text; use.disabled = cp.disabled = !done; note.textContent = !done ? 'Writing…' : info.stopped || info.failed ? 'This text is unfinished.' : 'Compare it with your own text before you use it. Check names, numbers and facts.'; }, clear() { text = ''; el.hidden = true; } };
}
export { copyButton, tokenize };
