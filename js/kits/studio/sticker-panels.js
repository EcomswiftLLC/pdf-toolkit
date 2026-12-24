// Design Studio: Meme and Sticker Maker, editor side panels (part 1: Photo and Die-cut) and shared panel helpers.
import { linkOption } from '../../linkload.js';
import { h, ic, debounce, clamp } from './editor-util.js';
import { btn, segmented, switchRow, slider } from './editor-ui.js';
import { SHAPES, getSk, defaultSk, renderEdge, EDGE_NAME } from './sticker-photo.js';
import { fingerprint } from './editor-util.js';

export const WAND = '<path d="m5 19 10-10"/><path d="m14 6 4 4"/><path d="M18 3v3M16.500 4.500h3M6 3v2M5 4h2M19 14v2M18 15h2"/>';
export const sec = (title, sub, ...kids) => h('section', { class: 'sk-sec' }, title ? h('h3', { class: 'sk-sec-h' }, title) : null, sub ? h('p', { class: 'sk-sec-s' }, sub) : null, ...kids);
export const cta = (label, icon, cls, onClick) => { const b = h('button', { type: 'button', class: 'st-cta ' + (cls || 'st-cta-quiet') + ' st-cta-sm' }, icon ? ic(icon) : null, h('span', {}, label)); if (onClick) b.addEventListener('click', onClick); return b; };
export const rafOnce = fn => { let q = false; return () => { if (q) return; q = true; requestAnimationFrame(() => { q = false; fn(); }); }; };
export const isEdge = e => !!(e && e.sk && e.sk.edge);

// pushes the engine's busy / error state into a small block (several panels can show it)
export function statusBlock(engine, onCancel) {
  const spin = h('span', { class: 'sk-spin', 'aria-hidden': 'true' }), msg = h('span', { class: 'sk-grow' });
  const cancel = h('button', { type: 'button', class: 'st-btn st-btn-bordered' }, h('span', { class: 'st-btn-t' }, 'Cancel'));
  const busy = h('div', { class: 'sk-busy', role: 'status', hidden: true }, spin, msg, cancel);
  const err = h('div', { class: 'sk-err', role: 'alert', hidden: true }, ic('alert'), h('span', {}));
  const live = h('div', { class: 'st-sr', role: 'status', 'aria-live': 'polite' });
  let wasBusy = false;
  cancel.addEventListener('click', () => { engine.cancel(); if (onCancel) onCancel(); });
  const off = engine.on((s, m) => {
    busy.hidden = s !== 'busy'; if (s === 'busy') { msg.textContent = m; err.hidden = true; wasBusy = true; }
    if (s === 'error') { err.hidden = false; err.lastChild.textContent = m; }
    if (s === 'idle') { err.hidden = true; if (wasBusy) { live.textContent = ''; setTimeout(() => { live.textContent = 'Done. Your picture was updated.'; }, 30); } wasBusy = false; }
  });
  return { el: h('div', {}, busy, err, live), off };
}

export function colorChoices(api, { value, onPick, presets, label }) {
  const el = h('div', { class: 'sk-colors', role: 'group', 'aria-label': label });
  const set = v => { el.querySelectorAll('.sk-col').forEach(b => b.setAttribute('aria-pressed', String((b.dataset.c || '').toLowerCase() === String(v).toLowerCase()))); };
  for (const [c, name] of presets) {
    const b = h('button', { type: 'button', class: 'sk-col', style: `background:${c}`, 'aria-label': name, title: name, 'aria-pressed': 'false' }); b.dataset.c = c;
    b.addEventListener('click', () => { onPick(c); set(c); }); el.append(b);
  }
  const more = h('button', { type: 'button', class: 'sk-col sk-col-more', 'aria-label': label + ': custom colour' }, 'Custom');
  more.addEventListener('click', () => api.pickColor(more, { value: value() || '#FFFFFF', label, onLive: v => { if (typeof v === 'string') { onPick(v, true); } }, onCommit: v => { if (typeof v === 'string') { onPick(v); set(v); } } }));
  el.append(more); set(value());
  return { el, set };
}

// ------------------------------------------------------------------ which picture do the Photo and Die-cut tools work on
export function photoTarget(api) {
  const st = api.store, sel = st.selected().filter(e => e.type === 'image' && !isEdge(e));
  if (sel.length === 1) return sel[0];
  if (sel.length || st.selection().length) return null;
  const imgs = api.project().els.filter(e => e.type === 'image' && !e.hidden && !isEdge(e));
  return imgs.length === 1 ? imgs[0] : null;
}

const SHAPE_PATHS = {
  none: '<rect x="4" y="5" width="20" height="18" rx="2"/>', circle: '<circle cx="14" cy="14" r="10"/>', rounded: '<rect x="4" y="4" width="20" height="20" rx="6"/>',
  squircle: '<path d="M14 4C23 4 24 5 24 14S23 24 14 24 4 23 4 14 5 4 14 4z"/>', star: '<path d="m14 3 3.2 6.6 7.3 1-5.3 5.1 1.3 7.2L14 19.3 7.5 22.9l1.3-7.2L3.5 10.600l7.300-1z"/>',
  heart: '<path d="M14 24C7 19 3 15 3 10.500 3 7 5.500 4.500 8.500 4.500c2.200 0 4.200 1.200 5.500 3.200 1.300-2 3.300-3.200 5.500-3.200C22.500 4.500 25 7 25 10.500 25 15 21 19 14 24z"/>',
  hex: '<path d="M14 3l9.500 5.500v11L14 25 4.500 19.500v-11z"/>',
};

// ------------------------------------------------------------------ PHOTO panel
export function photoPanel(api, ctx) {
  return function mount(root) {
    const { engine } = ctx;
    const ui = { tol: 26, feather: 1.5, mode: 'corners' };
    const thumb = h('div', { class: 'sk-card-pic' }), title = h('div', { class: 'sk-card-t' }), subt = h('div', { class: 'sk-card-s' });
    const card = h('div', { class: 'sk-card' }, thumb, h('div', {}, title, subt));
    const upBtn = cta('Add a photo', 'upload', 'st-cta-primary', () => ctx.pickPhoto());
    const resetBtn = cta('Restore original', 'rotate', 'st-cta-quiet', async () => { const t = photoTarget(api); if (t) await engine.reset(t.id); });
    const undoBtn = cta('Undo', 'undo', 'st-cta-quiet', () => api.undo());
    const status = statusBlock(engine);

    // remove background
    const modeSeg = segmented({ label: 'How to find the background', value: ui.mode, options: [{ v: 'corners', text: 'Automatic' }, { v: 'pick', text: 'Pick a colour' }], onChange: v => { ui.mode = v; pickBox.hidden = v !== 'pick'; if (v === 'pick') drawPick(); updateButtons(); } });
    const rerunCut = debounce(() => { const t = photoTarget(api); if (t && getSk(t).cut.on) engine.apply(t.id, s => { s.cut.tol = ui.tol; s.cut.feather = ui.feather; }, { label: 'Updating the cut-out...', coalesce: true }); }, 380);
    const tolS = slider({ label: 'Tolerance', min: 1, max: 100, step: 1, value: ui.tol, fmt: v => String(Math.round(v)), onInput: v => { ui.tol = v; rerunCut(); } });
    const softS = slider({ label: 'Edge softness', min: 0, max: 6, step: 0.5, value: ui.feather, onInput: v => { ui.feather = v; rerunCut(); } });
    const pickCanvas = h('canvas', { width: 10, height: 10, role: 'application', 'aria-label': 'Your photo. Click the colour you want to remove, or use the arrow keys to move the marker and press Enter to remove the colour under it.', tabindex: '0' });
    const dot = h('span', { class: 'sk-pick-dot', hidden: true });
    const pickBox = h('div', { class: 'sk-pick', hidden: true }, pickCanvas, dot);
    const removeBtn = cta('Remove background', WAND, 'st-cta-primary', () => runCut());
    const keepBtn = cta('Bring background back', 'eye', 'st-cta-quiet', () => { const t = photoTarget(api); if (t) engine.apply(t.id, s => { s.cut.on = false; }, { label: 'Restoring the background...' }); });
    async function drawPick() {
      const t = photoTarget(api); if (!t) return; const o = await engine.preview(t.id); if (!o) return;
      const k = Math.min(1, 520 / Math.max(o.width, o.height)); pickCanvas.width = Math.round(o.width * k); pickCanvas.height = Math.round(o.height * k);
      pickCanvas.getContext('2d').drawImage(o, 0, 0, pickCanvas.width, pickCanvas.height);
      const pt = getSk(t).cut.pt; dot.hidden = !pt || getSk(t).cut.mode !== 'pick'; if (pt) placeDot(pt[0], pt[1]);
    }
    const placeDot = (fx, fy) => { dot.hidden = false; dot.style.left = (fx * 100) + '%'; dot.style.top = (fy * 100) + '%'; };
    pickCanvas.addEventListener('click', e => {
      const r = pickCanvas.getBoundingClientRect(), fx = clamp((e.clientX - r.left) / r.width, 0, 1), fy = clamp((e.clientY - r.top) / r.height, 0, 1);
      placeDot(fx, fy); const t = photoTarget(api); if (!t) return;
      engine.apply(t.id, s => { s.cut.on = true; s.cut.mode = 'pick'; s.cut.pt = [fx, fy]; s.cut.tol = ui.tol; s.cut.feather = ui.feather; }, { label: 'Removing that colour...' });
    });
    let kx = 0.05, ky = 0.05;
    const pickAt = (fx, fy) => { placeDot(fx, fy); const t = photoTarget(api); if (!t) return; engine.apply(t.id, s => { s.cut.on = true; s.cut.mode = 'pick'; s.cut.pt = [fx, fy]; s.cut.tol = ui.tol; s.cut.feather = ui.feather; }, { label: 'Removing that colour...' }); };
    pickCanvas.addEventListener('focus', () => placeDot(kx, ky));
    pickCanvas.addEventListener('keydown', e => {
      const step = e.shiftKey ? 0.1 : 0.02, mv = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
      if (mv) { e.preventDefault(); e.stopPropagation(); kx = clamp(kx + mv[0], 0, 1); ky = clamp(ky + mv[1], 0, 1); placeDot(kx, ky); }
      else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); pickAt(kx, ky); }
    });
    function runCut() {
      const t = photoTarget(api); if (!t) return;
      if (ui.mode === 'pick' && !getSk(t).cut.pt) { api.toast('Click the background colour on the photo first.', { kind: 'err' }); return; }
      engine.apply(t.id, s => { s.cut.on = true; s.cut.mode = ui.mode; s.cut.tol = ui.tol; s.cut.feather = ui.feather; }, { label: 'Removing the background...', fit: false });
    }

    // crop to shape
    const shapeBtns = SHAPES.map(([id, name]) => {
      const b = h('button', { type: 'button', class: 'sk-shape', 'aria-pressed': 'false', 'aria-label': id === 'none' ? 'No shape crop' : 'Crop to ' + name.toLowerCase() }, h('span', { 'aria-hidden': 'true' }), h('span', {}, name));
      b.querySelector('span').innerHTML = `<svg viewBox="0 0 28 28" focusable="false">${SHAPE_PATHS[id]}</svg>`;
      b.addEventListener('click', () => { const t = photoTarget(api); if (t) engine.apply(t.id, s => { s.shape = id; if (id === 'none') { s.zoom = 1; s.px = 0; s.py = 0; } }, { label: id === 'none' ? 'Restoring the photo shape...' : 'Cropping...' }); });
      return [id, b];
    });
    const shapes = h('div', { class: 'sk-shapes', role: 'group', 'aria-label': 'Crop to shape' }, shapeBtns.map(x => x[1]));
    const edit = (k) => debounce(v => { const t = photoTarget(api); if (t) engine.apply(t.id, s => { s[k] = v; }, { label: 'Cropping...', coalesce: true }); }, 260);
    const eZoom = edit('zoom'), ePx = edit('px'), ePy = edit('py');
    const zoomS = slider({ label: 'Zoom', min: 1, max: 4, step: 0.05, value: 1, fmt: v => v.toFixed(2) + 'x', onInput: v => eZoom(v) });
    const pxS = slider({ label: 'Move left or right', min: -100, max: 100, step: 1, value: 0, fmt: v => String(Math.round(v)), onInput: v => ePx(v / 100) });
    const pyS = slider({ label: 'Move up or down', min: -100, max: 100, step: 1, value: 0, fmt: v => String(Math.round(v)), onInput: v => ePy(v / 100) });

    // fit
    const fitTo = mode => { const t = photoTarget(api); if (!t) return; api.update(p => { const e = p.els.find(x => x.id === t.id); if (!e) return false; const pg = p.page, m = mode === 'fit' ? Math.min(pg.w, pg.h) * 0.04 : 0, k = mode === 'fill' ? Math.max(pg.w / e.w, pg.h / e.h) : Math.min((pg.w - 2 * m) / e.w, (pg.h - 2 * m) / e.h); e.w *= k; e.h *= k; e.x = (pg.w - e.w) / 2; e.y = (pg.h - e.h) / 2; if (mode === 'fill') e.fit = 'cover'; }, { ids: [t.id] }); api.fit(); };
    const centre = () => { const t = photoTarget(api); if (t) api.update(p => { const e = p.els.find(x => x.id === t.id); if (e) { e.x = (p.page.w - e.w) / 2; e.y = (p.page.h - e.h) / 2; } }, { ids: [t.id] }); };

    root.append(
      sec(null, null, card, h('div', { class: 'sk-row' }, upBtn, resetBtn, undoBtn), linkOption({ accept: 'image/*', onFiles: f => ctx.pickPhoto(f[0]), label: 'Use a photo link' }), status.el,
        h('p', { class: 'sk-note' }, 'Photos stay on your device. Large pictures are reduced to a working size so editing stays smooth.')),
      sec('Remove background', 'Works best on a plain backdrop. For a busy one, choose Pick a colour and click the background.', modeSeg.el, pickBox, tolS.el, softS.el, h('div', { class: 'sk-row' }, removeBtn, keepBtn)),
      sec('Crop to shape', 'Frames the photo in a shape. The die-cut outline follows it.', shapes, zoomS.el, pxS.el, pyS.el),
      sec('Fit on the sticker', null, h('div', { class: 'sk-row' }, cta('Fit', 'fit', 'st-cta-quiet', () => fitTo('fit')), cta('Fill', 'resize', 'st-cta-quiet', () => fitTo('fill')), cta('Centre', 'focus', 'st-cta-quiet', centre))));
    const btns = [removeBtn, keepBtn, resetBtn, ...shapeBtns.map(x => x[1])]; const sliders = [tolS, softS, zoomS, pxS, pyS];

    let lastSrc = '';
    function updateButtons() {
      const t = photoTarget(api), has = !!t, sk = t ? getSk(t) : defaultSk();
      for (const b of btns) b.disabled = !has;
      removeBtn.disabled = !has || (ui.mode === 'pick' && !sk.cut.pt && false);
      keepBtn.hidden = !(has && sk.cut.on); removeBtn.lastChild.textContent = has && sk.cut.on ? 'Update cut-out' : 'Remove background';
      resetBtn.disabled = !has || !sk.oid;
      undoBtn.disabled = !api.store.canUndo();
      for (const [id, b] of shapeBtns) b.setAttribute('aria-pressed', String(has && sk.shape === id));
      const shaped = has && sk.shape !== 'none'; for (const s of [zoomS, pxS, pyS]) s.rng.disabled = !shaped;
    }
    const sync = rafOnce(() => {
      const t = photoTarget(api), sk = t ? getSk(t) : defaultSk();
      upBtn.lastChild.textContent = t ? 'Replace photo' : 'Add a photo';
      if (!t) { thumb.replaceChildren(); title.textContent = 'No photo selected'; subt.textContent = api.store.selection().length ? 'Select a single photo on the page to edit it.' : 'Add a photo, or select one on the page.'; lastSrc = ''; }
      else { title.textContent = t.name || 'Photo'; subt.textContent = sk.cut.on && sk.out.on ? 'Cut out with a die-cut outline' : sk.cut.on ? 'Background removed' : sk.shape !== 'none' ? 'Cropped to a ' + sk.shape : sk.out.on ? 'Die-cut outline added' : 'Original photo'; if (t.src !== lastSrc) { lastSrc = t.src; thumb.replaceChildren(h('img', { src: t.src, alt: '' })); } }
      if (t) { if (!engine.busy) { ui.tol = sk.cut.on ? sk.cut.tol : ui.tol; tolS.set(ui.tol); softS.set(sk.cut.on ? sk.cut.feather : ui.feather); zoomS.set(sk.zoom); pxS.set(Math.round(sk.px * 100)); pyS.set(Math.round(sk.py * 100)); } if (sk.cut.mode === 'pick' && sk.cut.on) { ui.mode = 'pick'; modeSeg.set('pick'); } }
      pickBox.hidden = ui.mode !== 'pick' || !t; if (!pickBox.hidden && t) drawPick();
      updateButtons();
    });
    api.on('selection', sync); api.on('change', sync); api.on('history', sync); sync();
  };
}

// ------------------------------------------------------------------ DIE-CUT panel (photo outline + automatic vector edge)
export const OUTLINE_COLORS = [['#FFFFFF', 'White'], ['#111111', 'Black'], ['#FFD23F', 'Sun yellow'], ['#FF8FB3', 'Pink'], ['#7DD3FC', 'Sky blue'], ['#C9A25B', 'Gold']];

export function diecutPanel(api, ctx) {
  return function mount(root) {
    const { engine, edge } = ctx;
    const status = statusBlock(engine);
    const run = (fn, label, o = {}) => { const t = photoTarget(api); if (t) engine.apply(t.id, fn, { label: label || 'Drawing the outline...', ...o }); };
    const reEdit = k => debounce(v => run(s => { s.out[k] = v; }, 'Drawing the outline...', { coalesce: true }), 260);
    const eW = reEdit('width'), eG = reEdit('gap');
    const onSw = switchRow({ label: 'Die-cut outline', value: false, onChange: v => run(s => { s.out.on = v; }, v ? 'Drawing the outline...' : 'Removing the outline...', { fit: false }) });
    const wS = slider({ label: 'Width', min: 2, max: 48, step: 1, value: 14, fmt: v => Math.round(v) + ' px', onInput: v => eW(v) });
    const gS = slider({ label: 'Gap between photo and outline', min: 0, max: 24, step: 1, value: 0, fmt: v => Math.round(v) + ' px', onInput: v => eG(v) });
    const col = colorChoices(api, { label: 'Outline colour', value: () => { const t = photoTarget(api); return t ? getSk(t).out.color : '#FFFFFF'; }, presets: OUTLINE_COLORS, onPick: (c, live) => { if (live) return; run(s => { s.out.color = c; s.out.on = true; }, 'Colouring the outline...'); } });
    const smooth = switchRow({ label: 'Smooth, rounded corners', value: true, onChange: v => run(s => { s.out.smooth = v; }) });
    const shadow = switchRow({ label: 'Soft shadow', value: true, onChange: v => run(s => { s.out.shadow = v; }) });
    const inner = switchRow({ label: 'Thin inner line', value: false, onChange: v => run(s => { s.out.inner = v; }) });
    const hint = h('p', { class: 'sk-note' }, 'Select a photo on the page to give it a die-cut outline.');

    // vector sticker look
    const E = () => (api.project().meta && api.project().meta.skEdge) || { on: false, width: 12, gap: 0, color: '#FFFFFF', shadow: true };
    const setE = patch => api.update(p => { p.meta = p.meta || {}; p.meta.skEdge = { on: false, width: 12, gap: 0, color: '#FFFFFF', shadow: true, ...(p.meta.skEdge || {}), ...patch }; if (patch.on === false) p.els = p.els.filter(e => !isEdge(e)); }, { coalesce: 'skedge' });
    const eOn = switchRow({ label: 'Sticker edge around the whole design', value: false, onChange: v => setE({ on: v }) });
    const eWidth = slider({ label: 'Edge width', min: 2, max: 40, step: 1, value: 12, fmt: v => Math.round(v) + ' px', onInput: v => setE({ width: v }) });
    const eCol = colorChoices(api, { label: 'Edge colour', value: () => E().color, presets: OUTLINE_COLORS, onPick: (c, live) => { if (!live) setE({ color: c, on: true }); } });
    const eShadow = switchRow({ label: 'Soft shadow', value: true, onChange: v => setE({ shadow: v }) });
    const eMsg = h('p', { class: 'sk-note' }, 'Adds a white die-cut border under all your text, shapes and art, and keeps it up to date as you edit. Leave a little space between your art and the page edge.');

    root.append(
      sec('Photo outline', 'A die-cut border that follows the cut-out shape of the selected photo.', status.el, onSw.el, wS.el, gS.el, h('div', { class: 'st-lab', style: 'margin-top:12px' }, 'Outline colour'), col.el, smooth.el, shadow.el, inner.el, hint),
      sec('Vector sticker look', 'For stickers made of text, shapes and emoji art.', eOn.el, eWidth.el, h('div', { class: 'st-lab', style: 'margin-top:12px' }, 'Edge colour'), eCol.el, eShadow.el, eMsg));
    const ctrls = [wS, gS]; const sw = [smooth, shadow, inner];
    const sync = rafOnce(() => {
      const t = photoTarget(api), sk = t ? getSk(t) : defaultSk(); hint.hidden = !!t;
      onSw.input.disabled = !t; for (const s of sw) s.input.disabled = !t; for (const c of ctrls) c.rng.disabled = !t;
      if (t) { onSw.set(sk.out.on); wS.set(sk.out.width); gS.set(sk.out.gap); smooth.set(sk.out.smooth); shadow.set(sk.out.shadow); inner.set(sk.out.inner); col.set(sk.out.color); }
      const e = E(); eOn.set(e.on); eWidth.set(e.width); eShadow.set(e.shadow); eCol.set(e.color);
    });
    api.on('selection', sync); api.on('change', sync); api.on('history', sync); sync();
  };
}

// ------------------------------------------------------------------ automatic vector edge (a die-cut backing, kept in step with the artwork)
export function createEdgeController(api, say) {
  let lastSig = '', token = 0, busy = false;
  const meta = () => (api.project().meta && api.project().meta.skEdge) || null;
  const sigOf = () => { const p = api.project(), m = meta(); return JSON.stringify([m, p.page.w, p.page.h, p.els.filter(e => !isEdge(e)).map(fingerprint)]); };
  const run = debounce(async () => {
    const m = meta(), p = api.project(); if (!m || !m.on) { lastSig = ''; return; }
    const sig = sigOf(); if (sig === lastSig) return;
    const my = ++token; busy = true;
    try {
      const r = await renderEdge(p, m);
      if (my !== token) return;
      const cur = api.store.project; if (!cur || cur.id !== p.id) return;
      // silent in-place update: the edge is derived data, so it never adds an undo step or clears the redo stack
      const keep = cur.els.filter(e => !isEdge(e));
      cur.els = r ? [{ id: 'e_edge' + Math.random().toString(36).slice(2, 8), type: 'image', name: EDGE_NAME, x: r.x, y: r.y, w: r.w, h: r.h, rot: 0, opacity: 1, locked: true, hidden: false, flipX: false, flipY: false, shadow: null, blend: 'normal', src: r.dataUrl, fit: 'contain', fx: { x: 0, y: 0, zoom: 1 }, mask: 'none', radius: 0, filter: { brightness: 1, contrast: 1, saturate: 1, blur: 0, gray: 0, sepia: 0 }, stroke: null, sk: { edge: true } }, ...keep] : keep;
      lastSig = sigOf();
      api.store.emit('change', { kind: 'live' });
    } catch (e) { console.error(e); if (say) say('The sticker edge could not be drawn. Try a smaller width.'); }
    finally { if (my === token) busy = false; }
  }, 420);
  api.on('change', () => { const m = meta(); if (m && m.on) run(); else if (lastSig) lastSig = ''; });
  api.on('history', () => { const m = meta(); if (m && m.on) run(); });
  return { run, get busy() { return busy; }, destroy() { run.cancel(); token++; } };
}
