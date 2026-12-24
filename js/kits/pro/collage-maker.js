// Collage maker: grids, automatic mosaic, scattered prints and shape collages. Photos stay in this browser.
import { h, icon, announce, field, textarea, select, seg, check, range, store, exporter, userError, fileDrop, canvasOf, zipBlob } from './lib.js';
import { registerIcons, sniff } from '../../core.js';
import { idbDel, idbGet, idbSet } from './profit-report-generator-idb.js';
import { FONTS, btn, color, faceOf, history, iconBtn, imagePdf, maxPixels, needFace, needFaceFor, watchMini, pageName, pageOf, customError, sizeControls, tabs, toBlob, withDpi } from './collage-maker-shared.js';
import { gridsFor, place, SHAPE_FONT } from './collage-maker-layouts.js';
import { FILTERS, applyFilter, aspectOf, compute, fitOf, lowRes, render, textLines } from './collage-maker-draw.js';
import { samplePhotos } from './collage-maker-sample.js';

const MAX = 30, TYPES = 'image/jpeg,image/png,image/webp,image/gif,image/bmp', KEYS = 'collage-maker-files';
registerIcons({
  rotl90: '<path d="M4 4v5h5"/><path d="M4.500 9a8 8 0 0 1 15.500 3"/><rect x="7" y="13" width="9" height="7" rx="1.500"/>',
  rotr90: '<path d="M20 4v5h-5"/><path d="M19.500 9A8 8 0 0 0 4 12"/><rect x="8" y="13" width="9" height="7" rx="1.500"/>',
  fliph: '<path d="M12 3v18" stroke-dasharray="2 2.500"/><path d="M9 7 3 17h6zM15 7l6 10h-6z"/>',
  flipv: '<path d="M3 12h18" stroke-dasharray="2 2.500"/><path d="M7 9 17 3v6zM7 15l10 6v-6z"/>',
  shuffle: '<path d="M4 7h3c5 0 5 10 10 10h3"/><path d="M4 17h3c1.700 0 2.800-1.100 3.700-2.600M13.300 9.600C14.200 8.100 15.300 7 17 7h3"/><path d="m18 4 3 3-3 3M18 14l3 3-3 3"/>',
});
const TITLE = 'Two weeks by the sea';
const BLANK = () => ({ size: 'ig45', custom: { w: 1080, h: 1080, u: 'px' }, land: false, double: false, style: 'mosaic', layout: 'even', seed: 4, tree: null, treeKey: '', gap: 12, margin: 36, radius: 0, border: 0, borderColor: '#ffffff', shadow: 0,
  bg: 'color', c1: '#ffffff', c2: '#f3c7ad', angle: 160, blur: 60, bgPhoto: '', filter: 'none', strength: 100, shape: 'heart', word: 'LO VE', fine: 0, spread: 60, printSize: 100, print: 'print', paper: '#ffffff', capFont: 'caveat-700-normal.woff',
  texts: [{ id: 'sample', t: TITLE, font: 'fraunces-600-normal.woff', size: 7, color: '#1f5c66', at: 'below', al: 'c', x: 0.5, y: 0.5, back: 'none', backColor: '#ffffff' }], photos: [], jpg: true, png: true, pdf: true, tab: 'photos' });
const photoOf = (id, name, iw, ih) => ({ id, name, iw, ih, z: 1, px: 0, py: ih > iw ? -0.3 : 0, q: 0, tilt: 0, fx: false, fy: false, whole: false, cap: '', keep: false });
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), short = n => (n.length < 31 ? n : /\.\w{2,5}$/.test(n) ? n.slice(0, 18) + '…' + n.slice(-9) : n.slice(0, 28) + '…');

export function mountCollage(container, { slug, gate }) {
  let s = store.load(slug, BLANK()), o = null, page = null, sel = null, raf = 0, bad = new Map(), missingFonts = false, oddDone = '', loading = false;
  const pics = new Map(); // id -> { small, blob, tone, toned }
  const samples = samplePhotos(); for (const p of samples) pics.set(p.id, { small: p.canvas });
  let sampleList = samples.map(p => photoOf(p.id, p.name, p.w, p.h));
  const isSample = () => !s.photos.length, photos = () => (isSample() ? sampleList : s.photos);
  if (!Array.isArray(s.photos)) s = BLANK();

  // ---- stage
  const canvas = canvasOf(10, 10); canvas.className = 'prL-canvas'; canvas.setAttribute('role', 'img');
  const over = h('div', { class: 'prL-over' }), sheet = h('div', { class: 'prL-sheet' }, canvas, over), bench = h('div', { class: 'prL-bench' }, sheet), mini = canvasOf(10, 10), miniBox = h('div', { class: 'prL-mini', 'aria-hidden': 'true', hidden: true }, mini);
  const note = h('p', { class: 'prL-note' }), warn = h('div', { role: 'status', class: 'prL-warn' }), status = h('p', { class: 'bz-sum', role: 'status' }), tools = h('div', { class: 'prL-tools' });
  const undoB = iconBtn('Undo', 'rotl', () => hist.undo()), redoB = iconBtn('Redo', 'rotr', () => hist.redo());
  const hist = history(() => { const { tab, ...rest } = s; return rest; }, v => { s = { ...v, tab: s.tab }; if (sel && !photos().some(p => p.id === sel)) sel = null; ui.redraw(); drawTools(); draw(); announce('Done.'); }, st => { undoB.disabled = !st.undo; redoB.disabled = !st.redo; });

  function toned(p) {
    const e = pics.get(p.id); if (!e || !e.small) return null; if (s.filter === 'none' || !s.strength || p.keep) return e.small;
    const k = s.filter + s.strength; if (e.tone !== k) { const c = canvasOf(e.small.width, e.small.height); c.getContext('2d', { willReadFrequently: true }).drawImage(e.small, 0, 0); e.toned = applyFilter(c, s.filter, s.strength); e.tone = k; } return e.toned;
  }
  const bgPic = () => { const e = pics.get(photos().some(p => p.id === s.bgPhoto) ? s.bgPhoto : photos()[0].id); return e && e.small; };
  function wantFonts() {
    const need = new Set(s.texts.filter(t => t.t.trim()).map(t => t.font)); if (photos().some(p => p.cap)) need.add(s.capFont); if (s.style === 'shape' && s.shape === 'text') need.add(SHAPE_FONT);
    const text = [...s.texts.map(t => t.t), ...photos().map(p => p.cap)], odd = text.join('').replace(/[\u0000-\u00ff\u2010-\u2026\u20ac]/g, ''), miss = [...need].filter(f => !faceOf(f)); if ((miss.length || (odd && odd !== oddDone)) && need.size) { oddDone = odd; Promise.all([...need].map(f => needFaceFor(f, text))).then(() => { missingFonts = false; draw(); }, () => { missingFonts = true; warnings(); }); }
  }
  function paint() {
    raf = 0;  wantFonts(); page = pageOf(s, maxPixels()); const k = 1000 / Math.max(...page.px), W = Math.round(page.px[0] * k), H = Math.round(page.px[1] * k), list = photos();
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; } const g = canvas.getContext('2d'); g.clearRect(0, 0, W, H);
    o = compute(s, list, W, H); render(g, s, list, o, { getImg: toned, bgImg: bgPic(), raw: false, sync: true });
    sheet.style.setProperty('--r', W / H); sheet.classList.toggle('is-clear', s.bg === 'none'); canvas.setAttribute('aria-label', `Collage preview with ${list.length} ${isSample() ? 'sample pictures' : list.length === 1 ? 'photo' : 'photos'}`);
    const mk = 176 / Math.max(W, H); mini.width = W * mk; mini.height = H * mk; mini.getContext('2d').drawImage(canvas, 0, 0, mini.width, mini.height);
    const tiles = o.cells.length; note.textContent = isSample() ? 'Sample artwork. It disappears when you add your photos.' : tiles > list.length ? `This shape has ${tiles} tiles, so some of your ${list.length} photos repeat.` : ''; bad = isSample() ? new Map() : lowRes(o, list, page, 1 / k); overlay(); warnings(); save();
  }
  const draw = () => { raf ||= requestAnimationFrame(paint); };
  let st = 0; const save = () => { clearTimeout(st); st = setTimeout(() => store.save(slug, s), 200); };
  const changed = () => { const m = container.querySelector('.bz-exportbox .err-t'); if (m) m.textContent = ''; if (status.textContent) status.textContent = ''; draw(); hist.touch(); };

  function warnings() {
    const m = [];
    if (missingFonts) m.push('A text font did not load. Check your connection and reload the page.');
    if (o && o.shapeError) m.push(o.shapeError);
    if (bad.size) { const names = [...bad.keys()].slice(0, 4).map(i => `${i + 1} (${short(photos()[i].name)})`).join(', '), more = bad.size > 4 ? ` and ${bad.size - 4} more` : ''; m.push(page.print ? `Photo ${names}${more} will look soft at this print size: under 150 pixels per inch. Use a larger original, a smaller cell or less zoom.` : `Photo ${names}${more} is smaller than its frame and will look soft. Use a larger original, a smaller cell or less zoom.`); }
    if (page && page.capped) m.push(page.print ? `This page is very large, so it is saved at ${page.dpi} pixels per inch (${page.px.join(' × ')} px). The printed size stays exact.` : `This page is very large, so it is saved at ${page.px.join(' × ')} px.`);
    if (s.texts.some(t => t.t.trim() && faceOf(t.font) && textLines(t).some(l => l && (l.alt || !l.cmds) && l.text.trim()))) m.push('The chosen font lacks some letters in your text, so those lines use a plain fallback font.');
    const sig = m.join('|'); if (warn.dataset.s === sig) return; warn.dataset.s = sig; warn.replaceChildren(...(m.length ? [h('div', { class: 'alert warn' }, icon('alert'), h('div', {}, m.map(x => h('p', {}, x))))] : []));
  }

  // ---- buttons laid over the drawing: photos, borders between them and movable text
  const pool = { cell: [], div: [], text: [] };
  const pct = (el, c) => { el.style.left = c.x / o.W * 100 + '%'; el.style.top = c.y / o.H * 100 + '%'; el.style.width = c.w / o.W * 100 + '%'; el.style.height = c.h / o.H * 100 + '%'; };
  function sync(kind, list, make, set) { const a = pool[kind]; while (a.length < list.length) { const e = make(a.length); a.push(e); over.append(e); } a.forEach((e, i) => { e.hidden = i >= list.length; if (i < list.length) set(e, list[i], i); }); }
  function overlay() {
    const list = photos();
    sync('cell', o.cells, cellButton, (e, c, i) => {
      pct(e, c); e.style.transform = c.r ? `rotate(${c.r}deg)` : ''; e.style.zIndex = s.style === 'scatter' ? 10 + (c.order || 0) : 1; const p = list[c.i], on = p.id === sel;
      e.classList.toggle('on', on); e.setAttribute('aria-pressed', String(on)); e.setAttribute('aria-label', `Photo ${c.i + 1} of ${list.length}, ${p.name}${bad.has(c.i) ? ', low resolution' : ''}`); e.tabIndex = c.rep ? -1 : 0; e.classList.toggle('low', bad.has(c.i));
    });
    sync('div', o.divs, divider, (e, d, i) => {
      const t = Math.max(d.col ? d.w : d.h, 0); e.classList.toggle('col', d.col); e.style.left = (d.x + (d.col ? t / 2 : 0)) / o.W * 100 + '%'; e.style.top = (d.y + (d.col ? 0 : t / 2)) / o.H * 100 + '%'; e.style.width = d.col ? '' : d.w / o.W * 100 + '%'; e.style.height = d.col ? d.h / o.H * 100 + '%' : '';
      const n = nodeAt(d.path), a = n.w[d.i], b = n.w[d.i + 1]; e.setAttribute('aria-orientation', d.col ? 'vertical' : 'horizontal'); e.setAttribute('aria-valuenow', Math.round(a / (a + b) * 100)); e.setAttribute('aria-label', `Border ${i + 1}: resize the photos on both sides`);
    });
    const tx = o.texts.filter(b => b.t.at === 'over'); sync('text', tx, textButton, (e, b) => { pct(e, { x: b.cx - b.w / 2, y: b.cy - b.h / 2, w: b.w, h: b.h }); e.dataset.id = b.t.id; e.setAttribute('aria-label', `Text: ${b.t.t}. Drag, or use the arrow keys, to move it.`); });
  }
  const nodeAt = path => path.reduce((n, i) => n.k[i], s.tree);
  const at = e => { const r = over.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * o.W, (e.clientY - r.top) / r.height * o.H]; };
  const capture = (el, e) => { try { el.setPointerCapture(e.pointerId); } catch (x) { /* synthetic pointer */ } };
  const pick = (id, focus) => { if (sel !== id) { sel = id; drawTools(); overlay(); } if (focus) { const i = o.cells.findIndex(c => photos()[c.i].id === id); pool.cell[i]?.focus(); } };
  const frameOf = i => o.cells.find(c => c.i === i);
  function nudge(p, dx, dy, c) { // dx, dy in page pixels: the photo follows the finger
    if (s.style === 'scatter') { const b = o.box; p.sx = clamp((c.x + c.w / 2 + dx - b.x) / b.w, 0, 1); p.sy = clamp((c.y + c.h / 2 + dy - b.y) / b.h, 0, 1); return; }
    const f = fitOf(p, c.w, c.h), a = -f.t, x = dx * Math.cos(a) - dy * Math.sin(a), y = dx * Math.sin(a) + dy * Math.cos(a); if (f.mx > 0.5) p.px = clamp(p.px - x / f.mx, -1, 1); if (f.my > 0.5) p.py = clamp(p.py - y / f.my, -1, 1);
  }
  const zoom = (p, z) => { if (s.style === 'scatter') p.sk = clamp(z, 0.4, 2.5); else p.z = clamp(z, 1, 5); }, zoomOf = p => (s.style === 'scatter' ? p.sk || 1 : p.z);
  let drag = null; const fingers = new Map(); let pinch = null;
  function cellButton(i) {
    const e = h('button', { type: 'button', class: 'prL-cell' }), cell = () => o.cells[i], ph = () => photos()[cell().i];
    e.addEventListener('pointerdown', ev => {
      if (ev.button) return; const was = ph().id === sel; fingers.set(ev.pointerId, [ev.clientX, ev.clientY]);
      if (fingers.size === 2 && sel) { const [a, b] = [...fingers.values()]; const p = photos().find(x => x.id === sel); pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, z: zoomOf(p), p }; drag = null; capture(e, ev); return; }
      if (ev.pointerType === 'touch' && !was) return; // first tap selects, so a finger can still scroll the page
      capture(e, ev); pick(ph().id); drag = { id: ev.pointerId, i, last: at(ev), from: [ev.clientX, ev.clientY], moved: false, swap: s.style !== 'scatter' && mode === 'swap' };
    });
    e.addEventListener('pointermove', ev => {
      if (fingers.has(ev.pointerId)) fingers.set(ev.pointerId, [ev.clientX, ev.clientY]);
      if (pinch && fingers.size > 1) { const [a, b] = [...fingers.values()]; zoom(pinch.p, pinch.z * Math.hypot(a[0] - b[0], a[1] - b[1]) / pinch.d); draw(); return; }
      if (!drag || drag.id !== ev.pointerId) return; if (!drag.moved && Math.hypot(ev.clientX - drag.from[0], ev.clientY - drag.from[1]) < 4) return; drag.moved = true; const p = at(ev);
      if (drag.swap) { const t = o.cells.findIndex(c => p[0] >= c.x && p[0] <= c.x + c.w && p[1] >= c.y && p[1] <= c.y + c.h); drag.to = t; pool.cell.forEach((b, k) => b.classList.toggle('target', k === t && o.cells[k].i !== o.cells[drag.i].i)); e.classList.add('lift'); return; }
      nudge(ph(), p[0] - drag.last[0], p[1] - drag.last[1], cell()); drag.last = p; if (s.style === 'scatter') paint(); else draw();
    });
    const end = ev => {
      fingers.delete(ev.pointerId); if (pinch && fingers.size < 2) { pinch = null; drawTools(); changed(); return; }
      if (!drag || drag.id !== ev.pointerId) return; const d = drag; drag = null; pool.cell.forEach(b => b.classList.remove('target', 'lift')); if (!d.moved) return;
      if (d.swap) { if (ev.type === 'pointerup' && d.to >= 0) swap(o.cells[d.i].i, o.cells[d.to].i); } else { drawTools(); changed(); }
    };
    e.addEventListener('pointerup', end); e.addEventListener('pointercancel', end);
    e.addEventListener('click', () => pick(ph().id));
    e.addEventListener('wheel', ev => { if (ph().id !== sel) return; ev.preventDefault(); zoom(ph(), zoomOf(ph()) * Math.exp(-ev.deltaY * 0.0015)); changed(); toolSync(); }, { passive: false });
    e.addEventListener('keydown', ev => {
      const p = ph(), step = (ev.shiftKey ? 40 : 10) * o.u, mv = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[ev.key]; if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
      if (mv) { pick(p.id); nudge(p, ...mv, cell()); } else if (ev.key === '+' || ev.key === '=') { pick(p.id); zoom(p, zoomOf(p) * 1.1); } else if (ev.key === '-') { pick(p.id); zoom(p, zoomOf(p) / 1.1); } else if (ev.key === 'r' || ev.key === 'R') { pick(p.id); turn(p, 1); } else if (ev.key === 'Delete' && !isSample()) { remove(p.id); } else return;
      ev.preventDefault(); changed(); toolSync();
    });
    return e;
  }
  function divider(i) {
    const e = h('div', { class: 'prL-div', role: 'separator', tabindex: '0', 'aria-valuemin': 10, 'aria-valuemax': 90 }); let from = null;
    const move = px => { const d = o.divs[i], n = nodeAt(d.path), sum = d.sum, min = sum * Math.min(0.08, 0.3 / n.w.length), pair = n.w[d.i] + n.w[d.i + 1], a = clamp(n.w[d.i] + px / d.total * sum, min, pair - min); n.w[d.i] = a; n.w[d.i + 1] = pair - a; };
    e.addEventListener('pointerdown', ev => { if (ev.button) return; ev.preventDefault(); e.focus(); from = at(ev); capture(e, ev); e.classList.add('on'); });
    e.addEventListener('pointermove', ev => { if (!from) return; const p = at(ev), k = o.divs[i].col ? 0 : 1; move(p[k] - from[k]); from = p; paint(); });
    const end = () => { if (from) { from = null; e.classList.remove('on'); changed(); } }; e.addEventListener('pointerup', end); e.addEventListener('pointercancel', end);
    e.addEventListener('keydown', ev => { const c = o.divs[i].col, v = { [c ? 'ArrowLeft' : 'ArrowUp']: -1, [c ? 'ArrowRight' : 'ArrowDown']: 1 }[ev.key]; if (!v) return; ev.preventDefault(); move(v * (ev.shiftKey ? 40 : 12) * o.u); changed(); });
    return e;
  }
  function textButton() {
    const e = h('button', { type: 'button', class: 'prL-textbtn' }), t = () => s.texts.find(x => x.id === e.dataset.id); let from = null;
    const mv = (x, y) => { const q = t(); q.x = clamp(q.x + x / o.W, 0, 1); q.y = clamp(q.y + y / o.H, 0, 1); };
    e.addEventListener('pointerdown', ev => { if (ev.button) return; from = at(ev); capture(e, ev); });
    e.addEventListener('pointermove', ev => { if (!from) return; const p = at(ev); mv(p[0] - from[0], p[1] - from[1]); from = p; draw(); });
    const end = () => { if (from) { from = null; changed(); if (ui.get() === 'text') ui.redraw(); } }; e.addEventListener('pointerup', end); e.addEventListener('pointercancel', end);
    e.addEventListener('click', () => ui.go('text')); e.addEventListener('keydown', ev => { const k = (ev.shiftKey ? 40 : 10) * o.u, d = { ArrowLeft: [-k, 0], ArrowRight: [k, 0], ArrowUp: [0, -k], ArrowDown: [0, k] }[ev.key]; if (!d) return; ev.preventDefault(); mv(...d); changed(); });
    return e;
  }

  // ---- photo actions
  const setPhotos = list => { if (isSample()) sampleList = list; else s.photos = list; };
  function swap(a, b) { if (a === b) return; const l = [...photos()]; [l[a], l[b]] = [l[b], l[a]]; setPhotos(l); drawTools(); if (ui.get() === 'photos') ui.redraw(); changed(); announce(`Photos ${a + 1} and ${b + 1} swapped.`); }
  function turn(p, d) { p.q = (p.q + d + 4) % 4; p.px = p.py = 0; }
  function flip(p, horizontal) { const k = horizontal === (p.q % 2 === 0) ? 'fx' : 'fy'; p[k] = !p[k]; if (horizontal) p.px = -p.px; else p.py = -p.py; }
  function remove(id) { s.photos = s.photos.filter(p => p.id !== id); if (sel === id) sel = null; drawTools(); ui.redraw(); changed(); announce('Photo removed. Undo brings it back.'); }
  let mode = 'swap', toolSync = () => {};
  function drawTools() {
    const list = photos(), i = list.findIndex(p => p.id === sel), p = list[i], sc = s.style === 'scatter'; toolSync = () => {};
    const modeEl = sc ? null : seg({ label: 'When you drag a photo', value: mode, choices: [{ v: 'swap', t: 'Swap photos' }, { v: 'pan', t: 'Move in frame' }], onInput: v => { mode = v; } }).el;
    if (!p) { tools.replaceChildren(...[modeEl, h('p', { class: 'help' }, sc ? 'Select a print to move, turn or resize it.' : `Select a photo to zoom, turn, flip or caption it.${s.style === 'shape' ? '' : ' Drag the borders between photos to resize them.'}`)].filter(Boolean)); return; }
    const c = frameOf(i), r = (label, min, max, step, get, set, format) => { const f = range({ label, min, max, step, value: get(), format, onInput: v => { set(v); changed(); } }); f.pull = () => f.set(get()); return f; }, pc = v => (v > 0 ? '+' : '') + v;
    const sl = sc ? [r('Print size', 40, 250, 5, () => Math.round((p.sk || 1) * 100), v => { p.sk = v / 100; }, v => v + '%'), r('Angle', -45, 45, 1, () => p.sr ?? frameOf(i)?.r ?? 0, v => { p.sr = v; }, v => v + '°'),
      r('Left to right', 0, 100, 1, () => { const q = frameOf(i); return Math.round((q.x + q.w / 2 - o.box.x) / o.box.w * 100); }, v => { p.sx = v / 100; }), r('Top to bottom', 0, 100, 1, () => { const q = frameOf(i); return Math.round((q.y + q.h / 2 - o.box.y) / o.box.h * 100); }, v => { p.sy = v / 100; })]
      : [r('Zoom', 100, 500, 5, () => Math.round(p.z * 100), v => { p.z = v / 100; }, v => v + '%'), r('Straighten', -45, 45, 1, () => p.tilt, v => { p.tilt = v; }, v => v + '°'), r('Left to right', -100, 100, 2, () => Math.round(p.px * 100), v => { p.px = v / 100; }, pc), r('Top to bottom', -100, 100, 2, () => Math.round(p.py * 100), v => { p.py = v / 100; }, pc)];
    toolSync = () => sl.forEach(f => f.pull());
    const act = f => () => { f(); changed(); toolSync(); };
    const sw = sc || list.length < 2 ? null : select({ label: 'Swap with', value: '', choices: [{ v: '', t: 'Choose' }, ...list.map((q, k) => ({ v: String(k), t: `${k + 1}. ${short(q.name)}` })).filter((_, k) => k !== i)], onInput: v => { if (v !== '') swap(i, Number(v)); } });
    const cap = field({ label: 'Caption', value: p.cap, maxlength: 60, placeholder: 'Optional', onInput: v => { p.cap = v; changed(); } });
    tools.replaceChildren(...[modeEl, h('div', { class: 'prL-toolhead' }, h('h3', {}, `Photo ${i + 1}: ${short(p.name)}`), btn('Close', 'x', () => { const id = sel; sel = null; drawTools(); overlay(); pool.cell[o.cells.findIndex(q => photos()[q.i].id === id)]?.focus(); }, 'btn btn-text')),
      h('div', { class: 'prL-row' }, iconBtn('Turn left', 'rotl90', act(() => turn(p, 3))), iconBtn('Turn right', 'rotr90', act(() => turn(p, 1))), iconBtn('Flip left to right', 'fliph', act(() => flip(p, true))), iconBtn('Flip top to bottom', 'flipv', act(() => flip(p, false))),
        sc ? btn('Bring to front', 'up', act(() => { p.o = 1 + Math.max(0, ...list.map(q => q.o || 0)); })) : null, btn('Reset', null, act(() => { Object.assign(p, photoOf(p.id, p.name, p.iw, p.ih), { cap: p.cap, keep: p.keep }); delete p.sx; delete p.sy; delete p.sr; delete p.sk; paint(); drawTools(); })), isSample() ? null : btn('Remove', 'trash', () => remove(p.id))),
      h('div', { class: 'bz-2' }, sl.map(f => f.el)), h('div', { class: 'bz-2' }, cap.el, sw && sw.el),
      h('div', { class: 'bz-checks' }, check({ label: 'Show the whole photo', value: p.whole, onInput: v => { p.whole = v; changed(); } }).el, s.filter !== 'none' ? check({ label: 'Keep original colors', value: p.keep, onInput: v => { p.keep = v; changed(); } }).el : null)].filter(Boolean));
    if (!c) sel = null;
  }

  // ---- adding photos
  const names = () => store.load(KEYS, { ids: [] }).ids, remember = ids => store.save(KEYS, { ids });
  async function decode(blob) {
    const bm = await createImageBitmap(blob, { imageOrientation: 'from-image' }), k = Math.min(1, 1000 / Math.max(bm.width, bm.height)), c = canvasOf(Math.max(1, bm.width * k), Math.max(1, bm.height * k)), g = c.getContext('2d');
    g.imageSmoothingQuality = 'high'; g.drawImage(bm, 0, 0, c.width, c.height); const r = { small: c, iw: bm.width, ih: bm.height }; bm.close(); return r;
  }
  async function add(files) {
    if (loading) return; loading = true; const errs = [], room = MAX - s.photos.length, take = files.slice(0, room), fresh = []; let kept = true;
    for (let i = 0; i < take.length; i++) {
      const f = take[i]; status.textContent = `Adding photo ${i + 1} of ${take.length}…`;
      try {
        const kind = await sniff(f); if (kind === 'heic') { errs.push(`${short(f.name)} is a HEIC photo, which browsers cannot read. Save it as JPG first.`); continue; } if (kind === 'unknown' || kind === 'pdf') { errs.push(`${short(f.name)} is not a JPG, PNG or WebP photo.`); continue; }
        if (f.size > 60 * 1048576) { errs.push(`${short(f.name)} is larger than 60 MB.`); continue; }
        const d = await decode(f), id = 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7), blob = f.slice(0, f.size, f.type); pics.set(id, { small: d.small, blob }); fresh.push(photoOf(id, f.name || 'photo', d.iw, d.ih));
        remember([...names(), id]); if ((await idbSet('collage:' + id, blob)) === undefined) kept = false;
      } catch (e) { errs.push(`${short(f.name)} could not be opened. It may be damaged or too large.`); }
    }
    if (files.length > room) errs.push(`A collage holds up to ${MAX} photos, so ${files.length - room} ${files.length - room === 1 ? 'was' : 'were'} not added.`);
    if (!kept) errs.push('This browser has no room to keep your photos. They work now, but will be gone if the page is closed.');
    loading = false; if (fresh.length) { if (isSample()) { s.texts = s.texts.filter(t => !(t.id === 'sample' && t.t === TITLE)); sel = null; } s.photos = [...s.photos, ...fresh]; pickLayout(); }
    addMsg = errs; status.textContent = fresh.length ? `${fresh.length} ${fresh.length === 1 ? 'photo' : 'photos'} added.` : ''; drawTools(); ui.redraw(); changed(); if (fresh.length) status.textContent = `${fresh.length} ${fresh.length === 1 ? 'photo' : 'photos'} added.`; hist.flush();
  }
  let addMsg = []; const pageA = () => { const p = pageOf(s), b = o && o.box; return b ? b.w / b.h : p.px[0] / p.px[1]; };
  function pickLayout() { if (s.style === 'grid') { const l = gridsFor(photos().length, pageA()); if (l.length && !l.some(g => g.id === s.layout)) s.layout = l[0].id; } }
  function shuffle() {
    const l = [...photos()]; for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } for (const p of l) { delete p.sx; delete p.sy; delete p.sr; }
    s.seed = (s.seed % 9973) + 1; setPhotos(l); drawTools(); if (ui.get() === 'photos') ui.redraw(); changed(); announce('Shuffled.');
  }

  // ---- control tabs
  const sr = (key, label, min, max, step = 1, format) => range({ label, min, max, step, value: s[key], format, onInput: v => { s[key] = v; changed(); } }).el;
  const photosTab = () => {
    const full = s.photos.length >= MAX, drop = full ? h('p', { class: 'help' }, `You have added ${MAX} photos, the most a collage can hold.`) : fileDrop({ title: s.photos.length ? 'Add more photos' : 'Add 2 to 30 photos', hint: 'JPG, PNG or WebP. Choose several at once. They stay on your device.', accept: TYPES, multiple: true, onFiles: add, button: 'Choose photos' });
    const thumbs = s.photos.map((p, i) => { const e = pics.get(p.id), c = canvasOf(120, 120), g = c.getContext('2d'), z = Math.max(120 / p.iw, 120 / p.ih); if (e && e.small) g.drawImage(e.small, (120 - p.iw * z) / 2, (120 - p.ih * z) / 2, p.iw * z, p.ih * z);
      return h('li', {}, h('button', { type: 'button', class: 'prL-thumb', 'aria-label': `Select photo ${i + 1}, ${p.name}`, onclick: () => pick(p.id, true) }, c), h('button', { type: 'button', class: 'prL-x', 'aria-label': `Remove photo ${i + 1}, ${p.name}`, onclick: () => remove(p.id) }, icon('x', 'sm'))); });
    return [drop, addMsg.length ? h('div', { class: 'alert warn', role: 'alert' }, icon('alert'), h('div', {}, addMsg.map(m => h('p', {}, m)))) : null, thumbs.length ? h('div', {}, h('p', { class: 'prL-lbl' }, `Your photos (${thumbs.length})`), h('ul', { class: 'prL-thumbs' }, thumbs)) : null, s.photos.length === 1 ? h('p', { class: 'help' }, 'Add at least one more photo to make a collage.') : null];
  };
  const mini1 = tree => { const NS = 'http://www.w3.org/2000/svg', v = document.createElementNS(NS, 'svg'), a = clamp(pageA(), 0.5, 1.9), W = a > 1 ? 44 : 44 * a, H = a > 1 ? 44 / a : 44; v.setAttribute('viewBox', `0 0 ${W} ${H}`); v.setAttribute('width', W); v.setAttribute('height', H); v.setAttribute('aria-hidden', 'true'); for (const c of place(tree, 1, 1, W - 2, H - 2, photos().length > 12 ? 1 : 1.8).cells) { const r = document.createElementNS(NS, 'rect'); for (const [k, z] of Object.entries({ x: c.x, y: c.y, width: c.w, height: c.h, rx: 0.8 })) r.setAttribute(k, z.toFixed(2)); v.append(r); } return v; };
  const layoutTab = () => {
    const kind = seg({ label: 'Collage style', value: s.style, choices: [{ v: 'mosaic', t: 'Mosaic' }, { v: 'grid', t: 'Grid' }, { v: 'scatter', t: 'Prints' }, { v: 'shape', t: 'Shape' }], onInput: v => { s.style = v; if (v === 'shape' && s.gap > 10) s.gap = 6; if (v === 'scatter' && !s.shadow) { s.shadow = 45; s.autoShadow = true; } else if (v !== 'scatter' && s.autoShadow) { s.shadow = 0; s.autoShadow = false; } pickLayout(); ui.redraw(); drawTools(); changed(); ui.el.querySelector(`input[value="${v}"]`)?.focus(); } }).el, kids = [kind];
    if (s.style === 'mosaic') kids.push(h('p', { class: 'help' }, 'Frames follow the shape of each photo, so very little is cropped.'), btn('Try another arrangement', 'shuffle', () => { s.seed = (s.seed % 9973) + 1; changed(); }));
    if (s.style === 'grid') { const l = gridsFor(photos().length, pageA()); if (!l.some(g => g.id === s.layout) && l[0]) s.layout = l[0].id; const g = h('div', { class: 'prL-grids', role: 'group', 'aria-label': 'Grid layouts' }, l.map(q => h('button', { type: 'button', class: 'prL-grid', 'aria-label': q.name, title: q.name, 'aria-pressed': String(q.id === s.layout), onclick: e => { s.layout = q.id; s.tree = null; g.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b === e.currentTarget))); changed(); } }, mini1(q.tree)))); kids.push(h('p', { class: 'help' }, `${l.length} layouts for ${photos().length} ${photos().length === 1 ? 'photo' : 'photos'}.`), g); }
    if (s.style === 'scatter') kids.push(select({ label: 'Print style', value: s.print, choices: [{ v: 'print', t: 'White border' }, { v: 'polaroid', t: 'Instant photo, wide lower border' }, { v: 'none', t: 'No border' }], onInput: v => { s.print = v; changed(); } }).el, h('div', { class: 'bz-2' }, sr('printSize', 'Size of the prints', 60, 160, 5, v => v + '%'), sr('spread', 'Looseness', 0, 100, 5)));
    if (s.style === 'shape') { const word = field({ label: 'Letter, number or short word', value: s.word, maxlength: 12, help: 'A space starts a new line, so LO VE fills a tall page better than LOVE.', onInput: v => { s.word = v; changed(); } }); word.el.hidden = s.shape !== 'text'; kids.push(seg({ label: 'Shape', value: s.shape, choices: [{ v: 'heart', t: 'Heart' }, { v: 'circle', t: 'Circle' }, { v: 'text', t: 'Letters' }], onInput: v => { s.shape = v; word.el.hidden = v !== 'text'; changed(); } }).el, word.el, sr('fine', 'Extra rows of tiles', 0, 10), h('p', { class: 'help' }, 'Photos repeat when the shape has more tiles than photos.')); }
    kids.push(h('div', { class: 'bz-2' }, s.style === 'scatter' ? null : sr('gap', 'Photo spacing', 0, 60), sr('margin', 'Outer margin', 0, 160, 2))); return kids;
  };
  const look = h('div', { class: 'prL-stack' });
  const lookTab = () => {
    const bgOpts = [{ v: 'color', t: 'Color' }, { v: 'grad', t: 'Gradient' }, { v: 'blur', t: 'Blurred photo' }, { v: 'none', t: 'Transparent' }], pair = h('div', { class: 'prL-stack' }), fl = h('div', {});
    const dBg = () => pair.replaceChildren(...[s.bg === 'color' ? color({ label: 'Background color', value: s.c1, onInput: v => { s.c1 = v; changed(); } }) : null, s.bg === 'grad' ? h('div', { class: 'prL-row' }, color({ label: 'From', value: s.c1, onInput: v => { s.c1 = v; changed(); } }), color({ label: 'To', value: s.c2, onInput: v => { s.c2 = v; changed(); } })) : null, s.bg === 'grad' ? sr('angle', 'Direction', 0, 360, 5, v => v + '°') : null,
      s.bg === 'blur' ? select({ label: 'Photo to blur', value: photos().some(p => p.id === s.bgPhoto) ? s.bgPhoto : photos()[0].id, choices: photos().map((p, i) => ({ v: p.id, t: `${i + 1}. ${short(p.name)}` })), onInput: v => { s.bgPhoto = v; changed(); } }).el : null, s.bg === 'blur' ? sr('blur', 'Blur', 10, 100, 5) : null, s.bg === 'none' ? h('p', { class: 'help' }, 'The PNG keeps the transparency. JPG and PDF get a white background.') : null].filter(Boolean));
    const dF = () => fl.replaceChildren(...(s.filter === 'none' ? [] : [sr('strength', 'Filter strength', 0, 100, 5, v => v + '%')])); dBg(); dF();
    look.replaceChildren(...[h('div', { class: 'bz-2' }, s.style === 'scatter' && s.print !== 'none' ? null : sr('radius', 'Rounded corners', 0, 120, 2), sr('shadow', 'Photo shadow', 0, 100, 5), s.style === 'scatter' ? null : sr('border', 'Photo border', 0, 40)),
      h('div', { class: 'prL-row' }, s.style === 'scatter' ? null : color({ label: 'Border color', value: s.borderColor, onInput: v => { s.borderColor = v; if (!s.border) { s.border = 8; ui.redraw(); } changed(); } }), color({ label: 'Paper color', value: s.paper, onInput: v => { s.paper = v; changed(); } })), h('p', { class: 'help prL-tight' }, 'Paper color shows on prints and around photos set to "Show the whole photo".'), h('hr', { class: 'prL-hr' }),
      seg({ label: 'Background', value: s.bg, choices: bgOpts, onInput: v => { s.bg = v; dBg(); changed(); } }).el, pair, h('hr', { class: 'prL-hr' }), select({ label: 'Photo filter', value: s.filter, choices: FILTERS, onInput: v => { s.filter = v; dF(); drawTools(); changed(); } }).el, fl]); return [look];
  };
  const textTab = () => {
    const one = (t, n) => {
      const opt = h('div', { class: 'prL-stack' }), rg = (k, label, min, max, step, f, m = 1) => range({ label, min, max, step, value: Math.round(t[k] * m * 10) / 10, format: f, onInput: v => { t[k] = v / m; changed(); } }).el;
      const dO = () => opt.replaceChildren(...(t.at !== 'over' ? [] : [h('div', { class: 'bz-2' }, rg('x', 'Left to right', 0, 100, 1, v => v + '%', 100), rg('y', 'Top to bottom', 0, 100, 1, v => v + '%', 100)), select({ label: 'Behind the text', value: t.back, choices: [{ v: 'none', t: 'Nothing' }, { v: 'shadow', t: 'Soft shadow' }, { v: 'label', t: 'Solid label' }], onInput: v => { t.back = v; dO(); changed(); } }).el, t.back === 'label' ? color({ label: 'Label color', value: t.backColor, onInput: v => { t.backColor = v; changed(); } }) : null].filter(Boolean))); dO();
      return h('div', { class: 'prL-text', role: 'group', 'aria-label': `Text ${n + 1}` }, textarea({ label: `Text ${n + 1}`, rows: 2, value: t.t, maxlength: 240, onInput: v => { t.t = v; changed(); } }).el,
        h('div', { class: 'bz-2' }, select({ label: 'Font', value: t.font, choices: FONTS, onInput: v => { t.font = v; changed(); } }).el, select({ label: 'Place', value: t.at, choices: [{ v: 'above', t: 'Above photos' }, { v: 'below', t: 'Below photos' }, { v: 'over', t: 'Over photos' }], onInput: v => { t.at = v; if (v === 'over' && t.back === 'none') { t.back = 'label'; } dO(); changed(); } }).el, rg('size', 'Size', 2, 24, 0.5), select({ label: 'Alignment', value: t.al, choices: [{ v: 'l', t: 'Left' }, { v: 'c', t: 'Center' }, { v: 'r', t: 'Right' }], onInput: v => { t.al = v; changed(); } }).el), opt,
        h('div', { class: 'prL-row prL-between' }, color({ label: 'Text color', value: t.color, onInput: v => { t.color = v; changed(); } }), btn('Remove text', 'trash', () => { s.texts = s.texts.filter(x => x !== t); ui.redraw(); changed(); announce('Text removed.'); })));
    };
    return [...s.texts.map(one), s.texts.length < 6 ? btn(s.texts.length ? 'Add another text' : 'Add a title', 'annotate', () => { s.texts.push({ id: 't' + Date.now().toString(36), t: s.texts.length ? 'New text' : 'Your title', font: s.texts.length ? 'jost-500-normal.woff' : 'fraunces-600-normal.woff', size: s.texts.length ? 4 : 8, color: '#1b2342', at: s.texts.length ? 'below' : 'above', al: 'c', x: 0.5, y: 0.5, back: 'none', backColor: '#ffffff' }); ui.redraw(); changed(); const a = ui.el.querySelectorAll('textarea'); a[a.length - 1].focus(); a[a.length - 1].select(); }) : null,
      select({ label: 'Font for photo captions', value: s.capFont, choices: FONTS, help: 'Select a photo to write its caption.', onInput: v => { s.capFont = v; changed(); } }).el];
  };
  const pageTab = () => {
    const f = (k, label) => check({ label, value: s[k], onInput: v => { s[k] = v; changed(); } }).el, sz = h('p', { class: 'help' }), pdf = f('pdf', 'PDF at true print size');
    const tell = () => { const p = pageOf(s, maxPixels()); pdf.hidden = !p.print; sz.textContent = p.print ? `Saved at ${p.px.join(' × ')} px, ${p.dpi} pixels per inch.` : `Saved at ${p.px.join(' × ')} px.`; }; tell();
    return [sizeControls(s, { select, field, seg, check }, () => { tell(); changed(); }, 'double'), sz, h('hr', { class: 'prL-hr' }), h('fieldset', { class: 'prL-fs' }, h('legend', { class: 'prL-lbl' }, 'Files in the ZIP'), h('div', { class: 'bz-checks' }, f('jpg', 'JPG'), f('png', 'PNG'), pdf))];
  };
  const ui = tabs({ label: 'Collage controls', value: s.tab, items: [{ id: 'photos', t: 'Photos', make: photosTab }, { id: 'layout', t: 'Layout', make: layoutTab }, { id: 'look', t: 'Look', make: lookTab }, { id: 'text', t: 'Text', make: textTab }, { id: 'page', t: 'Page', make: pageTab }], onChange: id => { s.tab = id; save(); } });

  // ---- export at full size: each original is opened, drawn and closed again, one at a time
  async function fullSize(limit) {
    const p = pageOf(s, limit), list = photos(), c = canvasOf(...p.px), g = c.getContext('2d'); if (!g || c.width !== p.px[0]) throw new Error('canvas');
    const oo = compute(s, list, p.px[0], p.px[1]); if (oo.shapeError) throw userError(oo.shapeError);
    await render(g, s, list, oo, { getImg: q => { const e = pics.get(q.id); return createImageBitmap(e.blob, { imageOrientation: 'from-image' }); }, bgImg: bgPic(), done: async (i, n) => { status.textContent = `Drawing photo ${i} of ${n}…`; await new Promise(r => setTimeout(r)); } });
    return { p, c };
  }
  const exp = exporter(gate, { label: 'Export collage', sig: () => JSON.stringify({ ...s, tab: 0 }), build: async () => {
    if (loading) throw userError('Your photos are still being added. Try again in a moment.');
    if (isSample()) throw userError('These are sample pictures. Add your own photos first, then export.'); if (s.photos.length < 2) throw userError('Add at least two photos to make a collage.');
    const ce = s.size === 'custom' && customError(s.custom); if (ce) throw userError(ce); const pr = pageOf(s).print; if (!s.jpg && !s.png && !(pr && s.pdf)) throw userError('Choose at least one file type on the Page tab.');
    const fonts = [...new Set([...s.texts.map(t => t.font), s.capFont, SHAPE_FONT])]; try { await Promise.all(fonts.map(f => needFaceFor(f, [...s.texts.map(t => t.t), ...s.photos.map(p => p.cap)]))); } catch (e) { throw userError('A text font did not load. Check your connection and try again.'); }
    try {
      let r; try { r = await fullSize(maxPixels()); } catch (e) { if (e.user) throw e; r = await fullSize(12e6); status.textContent = ''; }
      const { p, c } = r, base = `collage-${pageName(p)}`, files = []; status.textContent = 'Saving the files…'; await new Promise(q => setTimeout(q, 20)); if (s.png) files.push({ name: base + '.png', blob: await withDpi(await toBlob(c), p.dpi) });
      if (s.jpg || (s.pdf && p.print)) { const g = c.getContext('2d'); if (s.bg === 'none') { g.globalCompositeOperation = 'destination-over'; g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); } const j = await withDpi(await toBlob(c, 'image/jpeg', 0.95), p.dpi); if (s.jpg) files.push({ name: base + '.jpg', blob: j }); if (s.pdf && p.print) files.push({ name: base + '.pdf', blob: await imagePdf(j, p.wIn, p.hIn, 'Collage') }); }
      c.width = c.height = 1; status.textContent = `Collage ready: ${p.px.join(' × ')} px.`; return { files: [{ name: base + '.zip', blob: await zipBlob(files) }] };
    } catch (e) { status.textContent = ''; if (e.user) throw e; throw userError('This device ran out of memory for a page this large. Choose a smaller page size and try again.'); }
  } });

  // ---- page
  const reset = btn('Start again', null, () => { for (const id of names()) idbDel('collage:' + id); remember([]); for (const id of [...pics.keys()]) if (!id.startsWith('sample')) pics.delete(id); sampleList = samples.map(p => photoOf(p.id, p.name, p.w, p.h)); s = BLANK(); sel = null; addMsg = []; mode = 'swap'; ui.go('photos'); ui.redraw(); drawTools(); draw(); hist.reset(); announce('Everything cleared, including the saved photos.'); }, 'btn btn-text');
  const stage = h('section', { class: 'card prL-stagecard', 'aria-label': 'Your collage' }, h('div', { class: 'prL-bar' }, undoB, redoB, btn('Shuffle', 'shuffle', shuffle), reset), bench, note, warn, tools);
  const out = h('section', { class: 'card prL-out', 'aria-label': 'Export' }, h('p', { class: 'help' }, 'One ZIP with the files you chose on the Page tab.'), status, exp, h('p', { class: 'prL-small' }, 'Photos are not uploaded. Your collage is kept in this browser until you choose Start again.'));
  const left = h('div', { class: 'prL-left' }, stage), right = h('div', { class: 'prL-right' }, miniBox, ui.el), root = h('div', { class: 'prL', onkeydown: e => { if ((e.ctrlKey || e.metaKey) && !e.altKey && /^[zy]$/i.test(e.key) && !/^(textarea|input)$/i.test(e.target.tagName + (e.target.type === 'range' || e.target.type === 'checkbox' || e.target.type === 'radio' ? 'x' : ''))) { e.preventDefault(); e.key.toLowerCase() === 'y' || e.shiftKey ? hist.redo() : hist.undo(); } } }, left, right);
  const narrow = matchMedia('(max-width:900px)'), put = () => (narrow.matches ? root : left).append(out); narrow.addEventListener('change', put); put();
  watchMini(miniBox, ui.el.firstChild);
  container.replaceChildren(root);

  // ---- bring back the last visit
  (async () => {
    const known = names(); if (s.photos.length) { loading = true; status.textContent = 'Opening your photos…'; const ok = []; const hold = s.photos; s.photos = [];
      for (const p of hold) { try { const b = await idbGet('collage:' + p.id); if (b) { const d = await decode(b); pics.set(p.id, { small: d.small, blob: b }); ok.push(p); } } catch (e) { /* this photo is gone */ } }
      s.photos = ok; loading = false; status.textContent = ''; if (ok.length < hold.length) addMsg = [`${hold.length - ok.length} of your ${hold.length} photos ${hold.length - ok.length === 1 ? 'was' : 'were'} not kept by this browser. Add ${hold.length - ok.length === 1 ? 'it' : 'them'} again.`]; }
    const live = new Set(s.photos.map(p => p.id)); for (const id of known) if (!live.has(id)) idbDel('collage:' + id); remember([...live]); ui.redraw(); drawTools(); paint(); drawTools(); hist.reset();
  })();
}
