// Signature generator: type a name, draw it, or clean up a photo of a paper signature. Everything runs on the device.
import { h, icon, announce, panel, field, select, seg, check, range, debounce, store, previewOf, exporter, userError, fileSafe, fileDrop, readImage, canvasOf, zipBlob } from './lib.js';
import { loadFace } from './signature-generator-type.js';
import { UNDERLINES, bounds, finish, missingChars, paint, strokeGroups, typeGroups } from './signature-generator-ink.js';
import { inkField, inkColor, traceField, turned, cropped } from './signature-generator-photo.js';
import { signatureCanvas, fileSet, isLight } from './signature-generator-files.js';

// each style: font, its own shape settings
const S = (id, name, font, o = {}) => ({ id, name, font: font + '-normal.woff', slant: 0, spacing: 0, cap: 1, rise: 0, thick: 0, under: 'none', ...o });
export const STYLES = [
  S('atelier', 'Atelier', 'allura-400'), S('verse', 'Verse', 'alex-brush-400', { cap: 1.1 }), S('monarch', 'Monarch', 'great-vibes-400'), S('riviera', 'Riviera', 'parisienne-400'),
  S('fineline', 'Fine line', 'sacramento-400', { cap: 1.2 }), S('letter', 'Letter', 'dancing-script-400', { slant: 6 }), S('notebook', 'Notebook', 'caveat-400', { slant: 10, spacing: -2 }), S('felt', 'Felt pen', 'satisfy-400', { slant: 4 }),
  S('director', 'Director', 'allura-400', { slant: 12, cap: 1.45, rise: 5, under: 'sweep' }), S('counsel', 'Counsel', 'sacramento-400', { slant: 16, spacing: -3, cap: 1.6, rise: 4, under: 'line' }),
  S('maestro', 'Maestro', 'alex-brush-400', { slant: 10, cap: 1.5, rise: 6, under: 'loop' }), S('estate', 'Estate', 'great-vibes-400', { slant: 8, cap: 1.25, under: 'double' }),
  S('courier', 'Swift note', 'caveat-500', { slant: 20, spacing: -5, cap: 1.5, rise: 7, under: 'zig' }), S('salon', 'Salon', 'parisienne-400', { slant: 10, cap: 1.3, rise: 4, under: 'sweep' }),
  S('captain', 'Captain', 'dancing-script-500', { slant: 16, spacing: -3, cap: 1.45, rise: 6, under: 'loop' }),
];
const styleOf = id => STYLES.find(x => x.id === id) || STYLES[0];
const INKS = [['#1b2342', 'Navy'], ['#111318', 'Black'], ['#1d3fa8', 'Royal blue'], ['#0b5d6b', 'Teal'], ['#5b1f33', 'Burgundy'], ['#4a3222', 'Sepia']];
const FULL = { x: 0, y: 0, w: 1, h: 1 };
const BLANK = () => ({ mode: 'type', name: '', form: 'full', style: 'atelier', color: '#1b2342', slant: 0, spacing: 0, cap: 100, rise: 0, thick: 0, under: 'none', strokes: [], photo: '', quarter: 0, fine: 0, crop: { ...FULL }, level: 0, speck: 30, edge: true, withInitials: false, initials: '', view: 'paper' });

const words = n => n.normalize('NFC').trim().split(/\s+/).filter(Boolean);
const initialsOf = n => { const w = words(n).filter(x => /\p{L}/u.test(x)); return (w.length > 3 ? [w[0], w[w.length - 1]] : w).map(x => [...x].find(c => /\p{L}/u.test(c)).toLocaleUpperCase()).join(''); };
function formOf(name, form) {
  const w = words(name); if (form === 'initials') return initialsOf(name);
  if (form === 'first') return w[0] || ''; if (form === 'short' && w.length > 1) return `${[...w[0]][0].toLocaleUpperCase()}. ${w.slice(1).join(' ')}`;
  return w.join(' ');
}
// a flowing sample made of pen points, recorded like a real drawing
function sampleStrokes() {
  const p = [], q = []; let t = 0;
  const key = [[150, 250], [172, 150], [214, 82], [246, 96], [232, 190], [204, 292], [236, 212], [282, 146], [306, 160], [292, 236], [304, 262], [340, 226], [356, 204], [348, 246], [368, 256], [396, 218], [420, 206], [408, 246], [430, 254], [462, 206], [498, 108], [512, 88], [500, 150], [484, 250], [512, 214], [540, 208], [538, 250], [566, 246], [600, 210], [626, 212], [606, 250], [640, 244], [690, 214], [770, 206], [850, 180]];
  for (let i = 0; i < key.length - 1; i++) for (let k = 0; k < 8; k++) { const a = key[Math.max(0, i - 1)], b = key[i], c = key[i + 1], d = key[Math.min(key.length - 1, i + 2)], u = k / 8, f = j => 0.5 * (2 * b[j] + (c[j] - a[j]) * u + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * u * u + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * u ** 3); p.push([f(0), f(1), (t += 8), 0.5]); }
  t = 0; for (let i = 0; i <= 40; i++) { const u = i / 40; q.push([200 + 560 * u, 322 - 26 * u - 14 * Math.sin(u * Math.PI), (t += 8), 0.5]); }
  return [{ p }, { p: q }];
}

export function mountSignature(container, { slug, gate }) {
  let s = store.load(slug, BLANK()); s.crop = { ...FULL, ...s.crop }; if (!STYLES.some(x => x.id === s.style)) s.style = 'atelier';
  let photo = null, turnedC = null, fieldC = null, traced = null, faces = {}, result = { groups: [], initials: [] }, redo = [], photoMsg = '', fontsFailed = false, run = 0;
  const form = h('div', { class: 'bz-form' }), stage = h('div', { class: 'prI-sheet' }), status = h('p', { class: 'bz-sum', role: 'status' }), warn = h('div', { class: 'prI-warn', role: 'status' }), mini = h('div', { class: 'prI-mini', 'aria-hidden': 'true' });
  const cards = h('div', { class: 'prI-styles', role: 'group', 'aria-label': 'Handwriting styles' });

  // ---- outlines from the current settings
  const thick = () => s.thick / 100;
  function typed(text, st, over) {
    const face = faces[st.font]; if (!face || !text) return [];
    const o = over || st;
    return finish(typeGroups(face, text, { spacing: o.spacing, cap: o.cap }), { slant: o.slant, rise: o.rise, extra: (o.thick / 100) * 9, under: o.under, pen: 1.7 + (o.thick / 100) * 3, base: 0 });
  }
  const mine = () => ({ slant: s.slant, spacing: s.spacing, cap: s.cap / 100, rise: s.rise, thick: s.thick, under: s.under });
  function build() {
    const st = styleOf(s.style), main = () => {
      if (s.mode === 'type') return typed(formOf(s.name, s.form), st, mine());
      if (s.mode === 'draw') return finish(s.strokes.flatMap(k => strokeGroups(k, 3.2 + thick() * 5)), { slant: s.slant, rise: s.rise, under: s.under, pen: 3.2 + thick() * 3 });
      return traced ? finish([{ cmds: traced.cmds }], { slant: s.slant, rise: s.rise, extra: thick() * traced.w * 0.012, under: s.under, pen: traced.w * 0.003 }) : [];
    };
    const groups = main().filter(g => g.cmds.length), ini = s.withInitials ? (s.initials.trim() || initialsOf(s.name)) : '';
    result = { groups: bounds(groups) ? groups : [], initials: ini ? typed(ini, st, { ...mine(), under: 'none' }) : [], ini };
  }

  // ---- preview: the signature on a signing line
  function show() {
    store.save(slug, s); build();
    const msgs = [], light = isLight(s.color);
    if (fontsFailed) msgs.push('The handwriting styles did not load. Check your connection and reload the page. Drawing and photo cleanup still work.');
    if (result.groups.length) {
      const c = signatureCanvas(result.groups, s.color, 640, 300, { pad: 0.01 }), pv = previewOf(c, 640);
      pv.className = 'prI-sig'; pv.setAttribute('aria-label', s.mode === 'type' ? `Signature preview for ${formOf(s.name, s.form)}` : 'Signature preview');
      stage.replaceChildren(h('div', { class: 'prI-line' }, pv)); mini.replaceChildren(previewOf(c, 420)); mini.hidden = s.mode === 'draw'; mini.classList.toggle('is-dark', light);
      if (result.initials.length) { const i = previewOf(signatureCanvas(result.initials, s.color, 150, 90, { pad: 0.02 }), 150); i.className = 'prI-ini'; i.setAttribute('aria-label', 'Initials preview'); stage.append(h('div', { class: 'prI-inibox' }, i, h('span', {}, 'Initials'))); }
    } else { mini.hidden = true; stage.replaceChildren(h('div', { class: 'prI-empty' }, h('p', {}, s.mode === 'type' ? 'Type a name to see your signature here.' : s.mode === 'draw' ? 'Draw in the box and your signature appears here.' : 'Add a photo and the cleaned signature appears here.'))); }
    stage.className = 'prI-sheet ' + (s.view === 'clear' ? 'is-clear' : '') + (light ? ' is-dark' : '');
    if (light) msgs.push('This ink is light, so the JPG is saved on a dark background.');
    const bad = faces[styleOf(s.style).font] ? missingChars(faces[styleOf(s.style).font], (s.mode === 'type' ? s.name : '') + (s.withInitials ? s.initials : '')) : [];
    if (bad.length) msgs.push(`These handwriting styles cannot write ${bad.slice(0, 8).join(' ')}. They cover Latin letters only. For other scripts, use Draw it or Use a photo.`);
    if (s.mode === 'photo' && photoMsg) msgs.push(photoMsg);
    warn.replaceChildren(...(msgs.length ? [h('div', { class: 'alert warn' }, icon('alert'), h('div', {}, msgs.map(m => h('p', {}, m))))] : []));
  }
  const update = debounce(show, 60), touch = () => { const m = container.querySelector('.bz-exportbox .err-t'); if (m) m.textContent = ''; update(); };

  // ---- style cards
  const drawCards = debounce(() => {
    const text = formOf(s.name, s.form) || 'Your Name';
    cards.replaceChildren(...STYLES.map(st => {
      const c = canvasOf(300, 110), g = c.getContext('2d'), gr = typed(text, st), b = bounds(gr);
      if (b) { const k = Math.min(276 / b.w, 88 / b.h, 1.15); paint(g, gr, k, 150 - (b.x + b.w / 2) * k, 55 - (b.y + b.h / 2) * k, isLight(s.color) ? '#1b2342' : s.color); }
      c.setAttribute('aria-hidden', 'true');
      return h('button', { type: 'button', class: 'prI-style', 'aria-pressed': String(st.id === s.style), onclick: e => { pick(st); cards.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(x === e.currentTarget))); } }, c, h('span', {}, st.name));
    }));
  }, 90);
  const ctl = {};
  function pick(st) {
    Object.assign(s, { style: st.id, slant: st.slant, spacing: st.spacing, cap: Math.round(st.cap * 100), rise: st.rise, thick: st.thick, under: st.under });
    for (const k of ['slant', 'spacing', 'cap', 'rise', 'thick', 'under']) if (ctl[k]) ctl[k].set(s[k]);
    announce(`${st.name} selected.`); touch();
  }

  // ---- drawing pad, 1000 x 420 units
  function drawPad() {
    const c = canvasOf(1400, 588), g = c.getContext('2d'); c.className = 'prI-pad'; c.setAttribute('role', 'img'); c.setAttribute('aria-label', 'Signature drawing area. Draw with a mouse, finger or pen. If you cannot draw here, use Type your name or Use a photo.');
    let cur = null, raf = 0;
    const btn = (t, ic, fn) => h('button', { class: 'btn btn-quiet btn-sm', type: 'button', onclick: fn }, icon(ic, 'sm'), t);
    const undo = btn('Undo', 'rotl', () => { if (s.strokes.length) { redo.push(s.strokes.pop()); sync(); } }), re = btn('Redo', 'rotr', () => { if (redo.length) { s.strokes.push(redo.pop()); sync(); } }), clear = btn('Clear', 'trash', () => { redo = s.strokes.slice().reverse(); s.strokes = []; sync(); announce('Drawing cleared. Redo brings it back one stroke at a time.'); });
    const redraw = () => {
      raf = 0; g.clearRect(0, 0, c.width, c.height); g.fillStyle = '#C9D2EE'; g.fillRect(84, 440, 1232, 2);
      const all = [...s.strokes, ...(cur ? [cur] : [])], ink = isLight(s.color) ? '#1b2342' : s.color;
      if (!all.length) { g.fillStyle = '#5A6585'; g.font = '500 32px "Schibsted Grotesk","Segoe UI",sans-serif'; g.textAlign = 'center'; g.fillText('Sign here', 700, 300); }
      for (const k of all) paint(g, strokeGroups(k, 3.2 + thick() * 5), 1.4, 0, 0, ink);
    };
    const sync = () => { undo.disabled = !s.strokes.length; clear.disabled = !s.strokes.length; re.disabled = !redo.length; redraw(); touch(); };
    const at = e => { const r = c.getBoundingClientRect(); return [+((e.clientX - r.left) / r.width * 1000).toFixed(1), +((e.clientY - r.top) / r.height * 420).toFixed(1), Math.round(e.timeStamp), +(e.pressure || 0).toFixed(2)]; };
    c.addEventListener('pointerdown', e => { if (e.button || cur) return; e.preventDefault(); try { c.setPointerCapture(e.pointerId); } catch (x) { /* synthetic pointer */ } cur = { id: e.pointerId, pen: e.pointerType === 'pen' && e.pressure > 0 && e.pressure !== 0.5, p: [at(e)] }; redraw(); });
    c.addEventListener('pointermove', e => { if (!cur || e.pointerId !== cur.id) return; e.preventDefault(); const l = e.getCoalescedEvents ? e.getCoalescedEvents() : []; for (const x of l.length ? l : [e]) if (cur.p.length < 4000) cur.p.push(at(x)); raf ||= requestAnimationFrame(redraw); });
    const end = e => { if (!cur || e.pointerId !== cur.id) return; const k = { pen: cur.pen, p: cur.p }; cur = null; s.strokes.push(k); redo = []; sync(); };
    c.addEventListener('pointerup', end); c.addEventListener('pointercancel', end);
    const box = h('div', { class: 'prI-mode', onkeydown: e => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); (e.shiftKey ? re : undo).click(); } } }, c, h('div', { class: 'prI-row' }, undo, re, clear), h('p', { class: 'help' }, 'Slow strokes come out thicker, quick ones thinner. A pressure pen controls the thickness itself.'));
    box.redraw = redraw; undo.disabled = clear.disabled = !s.strokes.length; re.disabled = !redo.length; redraw(); return box;
  }

  // ---- photo cleanup
  const process = debounce(async (refield = true) => {
    const my = ++run; if (!photo) { traced = null; touch(); return; }
    status.textContent = 'Cleaning the photo…'; await new Promise(r => setTimeout(r, 20)); if (my !== run) return;
    try {
      if (refield || !fieldC) fieldC = inkField(cropped(turnedC, s.crop));
      const lv = fieldC.auto * Math.pow(2, -s.level / 50), t = traceField(fieldC, lv, { speck: s.speck * Math.max(1, fieldC.w / 1000), dropEdge: s.edge });
      const b = bounds([{ cmds: t.cmds }]); traced = b ? { cmds: t.cmds, w: b.w } : null;
      let cover = 0; for (let i = 0; i < fieldC.d.length; i += 5) if (fieldC.d[i] >= lv) cover++;
      photoMsg = !b ? 'No ink was found. Raise the ink pickup, or crop closer to the signature.' : cover * 5 / fieldC.d.length > 0.3 ? 'Much of the photo counts as ink. Crop closer to the signature or lower the ink pickup.' : t.shapes > 400 ? 'Many small marks were found. Raise "Remove specks" or crop closer.' : '';
      status.textContent = b ? 'Signature cleaned.' : '';
    } catch (e) { traced = null; photoMsg = 'This photo could not be cleaned. Try a smaller or sharper photo.'; status.textContent = ''; }
    touch();
  }, 120);
  function photoPanel() {
    const wrap = h('div', { class: 'prI-mode' });
    const setPhoto = async c => {
      photo = c; s.quarter = 0; s.fine = 0; s.level = 0; s.speck = 30; s.crop = { ...FULL };
      s.photo = c.toDataURL('image/jpeg', 0.86); if (s.photo.length > 3e6) s.photo = ''; turnedC = turned(photo, 0, 0); render(); process();
    };
    const load = async files => { try { await setPhoto(await readImage(files[0], 1800)); } catch (e) { photoMsg = e.user ? e.message : 'That image could not be opened. Choose a JPG, PNG or WebP photo.'; announce(photoMsg); touch(); } };
    const drop = fileDrop({ title: 'Add a photo of your signature', hint: 'Sign on plain white paper with a dark pen, then photograph it from above. JPG, PNG or WebP.', accept: 'image/png,image/jpeg,image/webp', onFiles: load, button: 'Choose photo' });
    const sample = h('button', { class: 'btn btn-quiet btn-sm', type: 'button', onclick: () => setPhoto(samplePhoto()) }, icon('file', 'sm'), 'Load sample photo');
    const render = () => {
      if (!photo) { wrap.replaceChildren(drop, sample); return; }
      const view = previewOf(turnedC, 900), k = view.width; view.className = 'prI-photo'; view.setAttribute('aria-label', 'Your photo. Drag on it to crop, or use the crop sliders.');
      const sel = h('div', { class: 'prI-crop', 'aria-hidden': 'true' }), box = h('div', { class: 'prI-photobox' }, view, sel), sl = {};
      const place = () => { const r = s.crop; sel.style.cssText = `left:${r.x * 100}%;top:${r.y * 100}%;width:${r.w * 100}%;height:${r.h * 100}%`; };
      const slSet = () => { sl.l.set(Math.round(s.crop.x * 100)); sl.r.set(Math.round((1 - s.crop.x - s.crop.w) * 100)); sl.t.set(Math.round(s.crop.y * 100)); sl.b.set(Math.round((1 - s.crop.y - s.crop.h) * 100)); };
      let from = null; const at = e => { const r = view.getBoundingClientRect(); return [Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), Math.min(1, Math.max(0, (e.clientY - r.top) / r.height))]; };
      box.addEventListener('pointerdown', e => { if (e.button) return; e.preventDefault(); from = at(e); try { box.setPointerCapture(e.pointerId); } catch (x) { /* synthetic */ } });
      box.addEventListener('pointermove', e => { if (!from) return; const p = at(e); if (Math.abs(p[0] - from[0]) < 0.02 && Math.abs(p[1] - from[1]) < 0.02) return; s.crop = { x: Math.min(p[0], from[0]), y: Math.min(p[1], from[1]), w: Math.max(0.03, Math.abs(p[0] - from[0])), h: Math.max(0.03, Math.abs(p[1] - from[1])) }; place(); });
      const up = () => { if (from) { from = null; slSet(); process(); } }; box.addEventListener('pointerup', up); box.addEventListener('pointercancel', up);
      const trim = (key, label) => (sl[key] = range({ label, min: 0, max: 90, value: 0, format: v => v + '%', onInput: () => { const l = sl.l.get() / 100, t = sl.t.get() / 100; s.crop = { x: l, y: t, w: Math.max(0.05, 1 - l - sl.r.get() / 100), h: Math.max(0.05, 1 - t - sl.b.get() / 100) }; if (s.crop.x + s.crop.w > 1) s.crop.x = 1 - s.crop.w; if (s.crop.y + s.crop.h > 1) s.crop.y = 1 - s.crop.h; place(); process(); } })).el;
      const trims = h('div', { class: 'bz-2' }, trim('l', 'Crop left'), trim('r', 'Crop right'), trim('t', 'Crop top'), trim('b', 'Crop bottom')); slSet(); place();
      const q = (t, ic, fn) => h('button', { class: 'btn btn-quiet btn-sm', type: 'button', onclick: fn }, ic ? icon(ic, 'sm') : null, t);
      wrap.replaceChildren(box, h('p', { class: 'help' }, 'Drag over the photo to crop to your signature.'),
        h('div', { class: 'prI-row' }, q('Turn 90°', 'rotr', () => { s.quarter = (s.quarter + 1) % 4; s.crop = { ...FULL }; turnedC = turned(photo, s.quarter, s.fine); render(); process(); }), q('Whole photo', 'x', () => { s.crop = { ...FULL }; slSet(); place(); process(); }), q('Match ink color', 'check', () => { if (fieldC) { s.color = inkColor(fieldC); drawInk(); touch(); announce('Ink color taken from the photo.'); } }), q('Another photo', 'upload', () => { photo = traced = fieldC = null; s.photo = ''; photoMsg = ''; run++; status.textContent = ''; render(); touch(); })),
        h('div', { class: 'bz-2' }, range({ label: 'Ink pickup', min: -50, max: 50, value: s.level, format: v => (v > 0 ? '+' : '') + v, help: 'Higher keeps faint strokes.', onInput: v => { s.level = v; process(false); } }).el, range({ label: 'Remove specks', min: 0, max: 200, step: 5, value: s.speck, onInput: v => { s.speck = v; process(false); } }).el),
        range({ label: 'Straighten', min: -15, max: 15, step: 0.5, value: s.fine, format: v => v + '°', onInput: v => { s.fine = v; turnedC = turned(photo, s.quarter, v); const n = previewOf(turnedC, 900); view.getContext('2d').drawImage(n, 0, 0, k, view.height); process(); } }).el,
        h('details', { class: 'prI-more' }, h('summary', {}, 'Crop with sliders'), trims),
        check({ label: 'Remove marks that touch the edge', value: s.edge, onInput: v => { s.edge = v; process(false); } }).el);
    };
    render(); return wrap;
  }
  function samplePhoto() { // a pen signature on shaded, slightly grey paper
    const c = canvasOf(1500, 1000), g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 1500, 1000); gr.addColorStop(0, '#f4f1ea'); gr.addColorStop(0.55, '#d9d5cd'); gr.addColorStop(1, '#a9a59e'); g.fillStyle = gr; g.fillRect(0, 0, 1500, 1000);
    let r = 7; const im = g.getImageData(0, 0, 1500, 1000); for (let i = 0; i < im.data.length; i += 4) { r = (r * 16807) % 2147483647; const n = r % 9 - 4; im.data[i] += n; im.data[i + 1] += n; im.data[i + 2] += n; } g.putImageData(im, 0, 0);
    for (const k of sampleStrokes()) paint(g, strokeGroups(k, 4), 1.35, 60, 230, '#22357e'); return c;
  }

  // ---- ink colors
  const inkBox = h('div', { class: 'prI-inks' });
  function drawInk() {
    const own = !INKS.some(x => x[0] === s.color), set = v => { s.color = v; drawInk(); recolor(); touch(); };
    inkBox.replaceChildren(h('div', { class: 'bz-swatches', role: 'group', 'aria-label': 'Ink color' }, INKS.map(([v, t]) => h('button', { type: 'button', class: 'bz-sw', style: '--c:' + v, 'aria-label': t, title: t, 'aria-pressed': String(v === s.color), onclick: () => set(v) }))),
      h('label', { class: 'prI-own' }, h('input', { type: 'color', value: s.color, oninput: e => { s.color = e.target.value; recolorSoon(); }, onchange: () => { drawInk(); inkBox.querySelector('input[type=color]').focus(); } }), h('span', {}, own ? `Your color ${s.color}` : 'Your own color')));
  }
  let pad = null; const recolor = () => { if (pad && pad.redraw) pad.redraw(); if (s.mode === 'type') drawCards(); }, recolorSoon = debounce(() => { recolor(); touch(); }, 60);

  // ---- form
  function buildForm() {
    const body = h('div', { class: 'prI-modes' });
    const name = field({ label: 'Your name', value: s.name, maxlength: 60, placeholder: 'First and last name', autocomplete: 'name', onInput: v => { s.name = v; ini.input.placeholder = initialsOf(v) || 'AB'; drawCards(); touch(); } });
    const kind = seg({ label: 'What to write', value: s.form, choices: [{ v: 'full', t: 'Full name' }, { v: 'short', t: 'Initial and last name' }, { v: 'first', t: 'First name' }, { v: 'initials', t: 'Initials' }], onInput: v => { s.form = v; drawCards(); touch(); } });
    const only = [];
    const setMode = () => {
      if (s.mode === 'type') { pad = null; body.replaceChildren(name.el, kind.el, h('div', {}, h('p', { class: 'prI-lbl' }, 'Handwriting style'), cards)); drawCards(); }
      else if (s.mode === 'draw') { pad = drawPad(); body.replaceChildren(pad); }
      else { pad = null; body.replaceChildren(photoPanel()); if (photo && !traced) process(); }
      only.forEach(e => { e.hidden = s.mode !== 'type'; });
    };
    const mode = seg({ label: 'How do you want to sign?', value: s.mode, choices: [{ v: 'type', t: 'Type your name' }, { v: 'draw', t: 'Draw it' }, { v: 'photo', t: 'Use a photo' }], onInput: v => { s.mode = v; status.textContent = ''; Object.assign(s, { slant: 0, rise: 0, thick: 0, under: 'none' }); if (v === 'type') { const st = styleOf(s.style); Object.assign(s, { slant: st.slant, spacing: st.spacing, cap: Math.round(st.cap * 100), rise: st.rise, thick: st.thick, under: st.under }); } for (const k in ctl) ctl[k].set(s[k]); setMode(); touch(); } });
    const r = (k, label, min, max, format, step = 1) => (ctl[k] = range({ label, min, max, step, value: s[k], format, onInput: v => { s[k] = v; if (k === 'thick' && pad) pad.redraw(); touch(); } })).el;
    const spacing = r('spacing', 'Letter spacing', -12, 20, v => (v > 0 ? '+' : '') + v), cap = r('cap', 'First letter size', 80, 200, v => v + '%', 5); only.push(spacing, cap);
    ctl.under = select({ label: 'Underline', value: s.under, choices: UNDERLINES, onInput: v => { s.under = v; touch(); } });
    const ini = field({ label: 'Initials', value: s.initials, maxlength: 5, placeholder: initialsOf(s.name) || 'AB', help: 'Written in the selected handwriting style.', onInput: v => { s.initials = v; touch(); } }); ini.el.hidden = !s.withInitials;
    drawInk();
    form.replaceChildren(h('div', { class: 'prI-top' },
        h('button', { class: 'btn btn-quiet btn-sm', type: 'button', onclick: () => { const v = s.view; s = { ...BLANK(), mode: s.mode, view: v, name: 'Olivia Bennett', strokes: sampleStrokes() }; redo = []; photo = samplePhoto(); turnedC = turned(photo, 0, 0); fieldC = traced = null; s.photo = photo.toDataURL('image/jpeg', 0.86); pick(styleOf(s.mode === 'type' ? 'director' : 'atelier')); buildForm(); if (s.mode === 'photo') process(); announce('Sample data loaded.'); } }, icon('file', 'sm'), 'Load sample data'),
        h('button', { class: 'btn btn-text', type: 'button', onclick: () => { s = BLANK(); photo = turnedC = fieldC = traced = null; photoMsg = ''; redo = []; run++; status.textContent = ''; buildForm(); touch(); announce('Everything cleared, including the saved photo.'); } }, 'Start again')), mini,
      panel('Create your signature', mode.el, body),
      panel('Ink and shape', h('div', {}, h('p', { class: 'prI-lbl' }, 'Ink color'), inkBox), h('div', { class: 'bz-2' }, r('thick', 'Extra thickness', 0, 100, v => v + '%'), r('slant', 'Slant', -20, 35, v => v + '°'), r('rise', 'Upward angle', -10, 20, v => v + '°'), spacing, cap, ctl.under.el)),
      panel('Initials', check({ label: 'Add an initials version to the export', value: s.withInitials, onInput: v => { s.withInitials = v; ini.el.hidden = !v; touch(); } }).el, ini.el));
    setMode();
  }

  const exp = exporter(gate, { label: 'Export signature files', sig: () => JSON.stringify({ ...s, view: 0, photo: s.photo.length + ':' + s.photo.slice(-60) }) + (traced ? traced.cmds.length : 0),
    build: async () => {
      if (run && status.textContent.startsWith('Cleaning')) throw userError('The photo is still being cleaned. Try again in a moment.');
      build();
      if (!result.groups.length) throw userError(s.mode === 'type' ? (s.name.trim() ? 'This name cannot be written in the handwriting styles. Use Draw it or Use a photo.' : 'Type your name first.') : s.mode === 'draw' ? 'Draw your signature first.' : 'Add a photo of your signature first.');
      if (s.mode === 'type') { const bad = missingChars(faces[styleOf(s.style).font], formOf(s.name, s.form)); if (bad.length) throw userError(`This style cannot write ${bad.slice(0, 8).join(' ')}. Change the name, or use Draw it or Use a photo.`); }
      if (s.withInitials && !result.initials.length) throw userError('Type your initials, or turn the initials version off.');
      const base = (s.mode === 'type' && fileSafe(words(s.name).join('-').toLowerCase())) || 'my', files = await fileSet(result.groups, s.color, 'Signature', 'signature');
      if (result.initials.length) files.push(...(await fileSet(result.initials, s.color, 'Initials', 'initials')));
      status.textContent = 'Signature files ready.';
      return { files: [{ name: `${base}-signature.zip`, blob: await zipBlob(files) }] };
    } });

  const view = seg({ label: 'Preview on', value: s.view, choices: [{ v: 'paper', t: 'Signing line' }, { v: 'clear', t: 'Transparent' }], onInput: v => { s.view = v; show(); } });
  container.replaceChildren(h('div', { class: 'bz-grid prI' }, form, h('div', { class: 'bz-side' }, h('section', { class: 'card panel bz-preview', 'aria-label': 'Signature preview' }, h('h2', {}, 'Your signature'), stage, view.el, warn, h('p', { class: 'help' }, 'The export is one ZIP: large and small transparent PNG, JPG, SVG outlines and PDF.'), status, exp, h('p', { class: 'prI-legal' }, 'Only create your own signature. This makes a picture of a signature, not a certified or verified electronic signature. Check what the person receiving your document accepts. Your work is kept in this browser until you choose Start again.')))));
  buildForm(); show();
  Promise.all([...new Set(STYLES.map(x => x.font))].map(async f => { try { faces[f] = await loadFace(f); } catch (e) { fontsFailed = true; } })).then(() => { drawCards(); show(); });
  if (s.photo) { const im = new Image(); im.onload = () => { photo = canvasOf(im.width, im.height); photo.getContext('2d').drawImage(im, 0, 0); turnedC = turned(photo, s.quarter, s.fine); if (s.mode === 'photo') { buildForm(); process(); } }; im.src = s.photo; }
}
