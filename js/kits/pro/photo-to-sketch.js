// Photo to sketch: pencil, graphite, ink, crosshatch, charcoal, colored pencil, coloring page and stencil. The drawing is worked out in this browser.
import { h, icon, announce, select, seg, range, store, exporter, userError, fileDrop, canvasOf, fileSafe } from './lib.js';
import { registerIcons, sniff } from '../../core.js';
import { idbDel, idbGet, idbSet } from './profit-report-generator-idb.js';
import { btn, color, history, iconBtn, maxPixels, tabs, watchMini } from './collage-maker-shared.js';
import { CPU } from './calendar-maker-draw.js';
import { makeSketcher } from './photo-to-sketch-engine.js';
import { cropper, cut, turn } from './photo-to-sketch-crop.js';
import { buildFiles } from './photo-to-sketch-files.js';
import SAMPLE from './photo-to-sketch-sample.js';

registerIcons({ sketchcrop: '<path d="M7 2.500V17h14.500"/><path d="M2.500 7H17v14.500"/>' });
const KEYS = 'photo-to-sketch-files', TYPES = 'image/jpeg,image/png,image/webp,image/gif,image/bmp', WORK = 1400, SHOW = 1200;
const base = (o = {}) => ({ detail: 0.55, thick: 0.35, dark: 0.5, contrast: 0.5, specks: 0.3, grain: 0.6, tooth: 0.4, levels: 3, paper: '#ffffff', ink: '#1c1c1e', ...o });
const STYLES = [
  { id: 'pencil', t: 'Pencil sketch', p: base(), use: ['detail', 'thick', 'dark', 'contrast', 'grain'] },
  { id: 'graphite', t: 'Soft graphite', p: base(), use: ['detail', 'thick', 'dark', 'contrast', 'grain'] },
  { id: 'charcoal', t: 'Charcoal', p: base({ tooth: 0.5 }), use: ['detail', 'thick', 'dark', 'contrast', 'grain'] },
  { id: 'color', t: 'Colored pencil', p: base({ ink: '#2a2a2e' }), use: ['detail', 'thick', 'dark', 'contrast', 'grain'] },
  { id: 'ink', t: 'Ink pen', p: base({ tooth: 0 }), use: ['detail', 'thick', 'dark', 'contrast', 'specks'] },
  { id: 'crosshatch', t: 'Crosshatch', p: base({ tooth: 0 }), use: ['detail', 'thick', 'dark', 'contrast', 'specks'] },
  { id: 'coloring', t: 'Coloring page', p: base({ detail: 0.4, thick: 0.4, tooth: 0, ink: '#000000' }), use: ['detail', 'thick', 'fine', 'specks'], tip: 'The main shapes have closed outlines. Small dark details, such as eyes and lips, are solid strokes. Fur, hair and leaves leave many small marks, so lower the detail or remove more specks.' },
  { id: 'stencil', t: 'Stencil', p: base({ tooth: 0, ink: '#000000' }), use: ['levels', 'detail', 'dark', 'specks'], tip: 'Each layer is a separate SVG in the ZIP. No bridges are added, so loose middle parts fall out when you cut. Add your own bridges in your cutting program.' },
];
const CTRL = { detail: ['Detail', 'detail'], thick: ['Line thickness', 'thick'], dark: ['Darkness', 'dark'], fine: ['Extra fine lines', 'dark'], contrast: ['Contrast', 'contrast'], grain: ['Grain', 'grain'], specks: ['Remove specks', 'specks'] };
const PAPERS = [['#ffffff', 'White'], ['#f8f1e3', 'Cream'], ['#e6e7ea', 'Light gray'], ['#d3b48c', 'Kraft'], ['#dce7ee', 'Pale blue']], INKS = [['#1c1c1e', 'Graphite'], ['#000000', 'Black'], ['#5a3a22', 'Sepia'], ['#1f2f63', 'Navy'], ['#7d2f22', 'Red chalk']];
const RATIOS = [['0', 'Free'], ['orig', 'Same as photo'], ['1', 'Square'], ['0.8', '4 × 5 portrait'], ['1.25', '5 × 4 landscape'], ['0.7727', 'Letter portrait'], ['1.2941', 'Letter landscape'], ['0.7071', 'A4 portrait'], ['1.4142', 'A4 landscape']];
const BLANK = () => ({ style: 'pencil', by: Object.fromEntries(STYLES.map(x => [x.id, { ...x.p }])), photo: null, q: 0, fine: 0, crop: [0, 0, 1, 1], long: 4000, split: 50, tab: 'style' });
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), short = n => (n.length < 31 ? n : n.slice(0, 18) + '…' + n.slice(-10)), rest = () => new Promise(r => setTimeout(r));

export function mountSketch(container, { slug, gate }) {
  let s = store.load(slug, BLANK()), src = null, view = null, turnedKey = '', busy = false, loading = true, crop = null, err = '', timer = 0, run = 0, drawn = '', lastSplit = 50;
  const d0 = BLANK(); if (!STYLES.some(x => x.id === s.style) || !Array.isArray(s.crop)) s = d0; for (const x of STYLES) s.by[x.id] = { ...d0.by[x.id], ...s.by[x.id] };
  const pics = new Map(), sketcher = makeSketcher(), small = makeSketcher(), known = () => store.load(KEYS, { ids: [] }).ids, remember = ids => store.save(KEYS, { ids });
  const st = () => STYLES.find(x => x.id === s.style), p = () => s.by[s.style];

  // ---- stage
  const canvas = canvasOf(4, 4), photo = canvasOf(4, 4), mini = canvasOf(4, 4); canvas.className = 'prL-canvas'; photo.className = 'prL-canvas prN-before'; canvas.setAttribute('role', 'img'); photo.setAttribute('aria-hidden', 'true');
  const handle = h('div', { class: 'prN-split', role: 'slider', tabindex: '0', 'aria-label': 'Photo shown on the left, sketch on the right', 'aria-valuemin': '0', 'aria-valuemax': '100' }, h('span', { 'aria-hidden': 'true' }, icon('left', 'sm'), icon('right', 'sm')));
  const cropLayer = h('div', { class: 'prL-over prN-croplayer', hidden: true }), sheet = h('div', { class: 'prL-sheet prN-sheet' }, canvas, photo, handle, cropLayer), bench = h('div', { class: 'prL-bench prN-bench' }, sheet), miniBox = h('div', { class: 'prL-mini', 'aria-hidden': 'true', hidden: true }, mini);
  const note = h('p', { class: 'prL-note' }), warn = h('div', { role: 'status', class: 'prL-warn' }), status = h('p', { class: 'bz-sum', role: 'status' }), bar = h('div', { class: 'prL-prog', hidden: true }, h('span', {})), tools = h('div', { class: 'prL-tools' });
  const undoB = iconBtn('Undo', 'rotl', () => hist.undo()), redoB = iconBtn('Redo', 'rotr', () => hist.redo());
  const hist = history(() => { const { tab, split, ...r } = s; return r; }, v => { s = { ...v, tab: s.tab, split: s.split }; leaveCrop(); sizeSel.input.value = String(s.long); ui.redraw(); source(); save(); announce('Done.'); }, q => { undoB.disabled = !q.undo; redoB.disabled = !q.redo; });
  const save = () => store.save(slug, s), touch = () => { save(); hist.touch(); if (status.textContent) status.textContent = ''; const m = container.querySelector('.bz-exportbox .err-t'); if (m) m.textContent = ''; };
  function setSplit(v) { s.split = clamp(Math.round(v), 0, 100); handle.style.left = s.split + '%'; photo.style.clipPath = `inset(0 ${100 - s.split}% 0 0)`; handle.setAttribute('aria-valuenow', s.split); handle.setAttribute('aria-valuetext', `${s.split}% photo, ${100 - s.split}% sketch`); flip.lastChild.textContent = s.split ? 'Full sketch' : 'Compare'; }
  const flip = btn('', null, () => { if (s.split) { lastSplit = s.split; setSplit(0); } else setSplit(lastSplit || 50); save(); });
  let hold = null; const atX = e => { const r = sheet.getBoundingClientRect(); return (e.clientX - r.left) / r.width * 100; };
  handle.addEventListener('pointerdown', e => { if (e.button) return; hold = e.pointerId; try { handle.setPointerCapture(e.pointerId); } catch (x) { /* synthetic pointer */ } }); handle.addEventListener('pointermove', e => { if (hold === e.pointerId) setSplit(atX(e)); });
  for (const t of ['pointerup', 'pointercancel']) handle.addEventListener(t, () => { hold = null; save(); });
  handle.addEventListener('keydown', e => { const v = { ArrowLeft: s.split - 2, ArrowDown: s.split - 2, ArrowRight: s.split + 2, ArrowUp: s.split + 2, PageDown: s.split - 10, PageUp: s.split + 10, Home: 0, End: 100 }[e.key]; if (v === undefined || e.ctrlKey || e.metaKey || e.altKey) return; e.preventDefault(); setSplit(v); save(); });
  sheet.addEventListener('dragover', e => e.preventDefault()); sheet.addEventListener('drop', e => { e.preventDefault(); const f = [...(e.dataTransfer?.files || [])]; if (f.length) add(f); });

  // ---- the photo, turned and cropped, then handed to the drawing engine
  const pic = () => (s.photo && pics.get(s.photo.id)) || pics.get('sample');
  function turned() { const q = pic(), k = `${s.photo ? s.photo.id : 'sample'}|${s.q}|${s.fine}`; if (k !== turnedKey) { view = turn(q.small, s.q, s.fine); turnedKey = k; } return view; }
  function source() {
    if (!pic()) return; const t = turned(); src = cut(t, s.crop, WORK, 1000); sketcher.stopAll(); const W = src.width, H = src.height; sketcher.image(src.getContext('2d', CPU).getImageData(0, 0, W, H));
    const k = Math.min(1, SHOW / Math.max(W, H)); photo.width = Math.round(W * k); photo.height = Math.round(H * k); photo.getContext('2d', CPU).drawImage(src, 0, 0, photo.width, photo.height); sheet.style.setProperty('--r', W / H); if (!drawn || drawn.at(-1) !== '|') { drawn = '|'; canvas.width = photo.width; canvas.height = photo.height; const g = canvas.getContext('2d', CPU); g.fillStyle = '#fff'; g.fillRect(0, 0, canvas.width, canvas.height); g.globalAlpha = 0.3; g.drawImage(photo, 0, 0); } thumbs(true); messages(); drawTools(); draw(true);
  }
  function messages() {
    const m = []; if (err) m.push(err); if (s.photo && pic()) { const o = s.q % 2 ? [s.photo.ih, s.photo.iw] : [s.photo.iw, s.photo.ih], a = Math.round(o[0] * s.crop[2]), b = Math.round(o[1] * s.crop[3]); if (Math.max(a, b) < 900) m.push(`This picture is only ${a} × ${b} pixels, so small features will be missing from the sketch. Use a larger original or crop less.`); }
    warn.replaceChildren(...(m.length ? [h('div', { class: 'alert warn' }, icon('alert'), h('div', {}, m.map(x => h('p', {}, x))))] : []));
  }

  // ---- preview: always the newest settings, an unfinished drawing is dropped
  function draw(now) { clearTimeout(timer); timer = setTimeout(go, now ? 0 : 70); }
  async function go() {
    if (busy || !src || crop) return; const me = ++run, W = photo.width, H = photo.height, key = JSON.stringify([s.style, p(), turnedKey, s.crop]); if (key === drawn) return; sketcher.stopAll(); bench.classList.add('is-busy'); const slow = setTimeout(() => { if (me === run) note.textContent = 'Drawing…'; }, 250);
    try {
      const r = await sketcher.render({ style: s.style, p: p(), W, H }); if (me !== run) return; canvas.width = W; canvas.height = H; canvas.getContext('2d', CPU).putImageData(new ImageData(new Uint8ClampedArray(r.px), W, H), 0, 0); drawn = key; canvas.setAttribute('aria-label', `${st().t} made from ${s.photo ? 'your photo' : 'the sample picture'}`);
      const k = 240 / Math.max(W, H); mini.width = W * k; mini.height = H * k; mini.getContext('2d', CPU).drawImage(canvas, 0, 0, mini.width, mini.height); note.textContent = s.photo ? '' : 'Sample picture. Add your own photo to replace it.'; bench.classList.remove('is-busy'); thumbs();
    } catch (e) { if (me === run && !e.stopped) { note.textContent = ''; err = 'This photo could not be drawn on this device. Try a smaller photo.'; messages(); bench.classList.remove('is-busy'); } } finally { clearTimeout(slow); }
  }
  // the style buttons show the current photo, one after another once the main drawing is there
  const thumbPics = new Map(); let thumbKey = '', thumbRun = 0; const paintThumb = b => { const im = thumbPics.get(b.dataset.id), c = b.querySelector('canvas'); if (!im) return; c.width = im.width; c.height = im.height; c.getContext('2d', CPU).putImageData(im, 0, 0); };
  async function thumbs(fresh) {
    if (fresh) { thumbKey = ''; thumbRun++; small.stopAll(); return; } const k = JSON.stringify([turnedKey, s.crop]); if (thumbKey === k) return; thumbKey = k; const me = ++thumbRun, c = cut(src, [0, 0, 1, 1], 520), q = 230 / Math.max(c.width, c.height), W = Math.round(c.width * q), H = Math.round(c.height * q); small.image(c.getContext('2d', CPU).getImageData(0, 0, c.width, c.height));
    for (const x of STYLES) { try { const r = await small.render({ style: x.id, p: { ...x.p, thick: Math.min(1, x.p.thick + 0.3), grain: 0.4, tooth: 0 }, W, H }); if (me !== thumbRun) return; thumbPics.set(x.id, new ImageData(new Uint8ClampedArray(r.px), W, H)); const b = container.querySelector(`.prN-design[data-id="${x.id}"]`); if (b) paintThumb(b); } catch (e) { if (me !== thumbRun) return; } await rest(); }
  }

  // ---- photo in
  async function decode(blob) { const bm = await createImageBitmap(blob, { imageOrientation: 'from-image' }), k = Math.min(1, 3000 / Math.max(bm.width, bm.height)), c = canvasOf(Math.max(1, bm.width * k), Math.max(1, bm.height * k)), g = c.getContext('2d', CPU); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.imageSmoothingQuality = 'high'; g.drawImage(bm, 0, 0, c.width, c.height); const r = { small: c, iw: bm.width, ih: bm.height }; bm.close(); return r; }
  async function add([f]) {
    if (loading || busy) return; err = ''; const say = m => { err = m; status.textContent = ''; messages(); }; const kind = await sniff(f).catch(() => 'unknown');
    if (kind === 'heic') return say(`${short(f.name)} is a HEIC photo, which browsers cannot read. Save it as JPG first.`); if (kind === 'unknown' || kind === 'pdf') return say(`${short(f.name)} is not a JPG, PNG or WebP photo.`); if (f.size > 60 * 1048576) return say(`${short(f.name)} is larger than 60 MB. Save a smaller copy and try again.`);
    loading = true; status.textContent = 'Opening your photo…'; await rest();
    try {
      const d = await decode(f); if (Math.min(d.iw, d.ih) < 60) { loading = false; return say('That picture is too small to draw. Use one that is at least 60 pixels on each side.'); } const id = 'k' + Date.now().toString(36), blob = f.slice(0, f.size, f.type); pics.set(id, d); const old = [...pics.keys()].filter(k => k !== 'sample'); if (old.length > 3) pics.delete(old[0]);
      leaveCrop(); Object.assign(s, { photo: { id, name: f.name || 'photo', iw: d.iw, ih: d.ih }, q: 0, fine: 0, crop: [0, 0, 1, 1] }); for (const k of known()) idbDel('sketch:' + k); remember([id]); if ((await idbSet('sketch:' + id, blob)) === undefined) err = 'This browser has no room to keep your photo. It works now, but will be gone if the page is closed.';
      ui.go('style'); ui.redraw(); source(); touch(); hist.flush(); status.textContent = 'Photo added.';
    } catch (e) { say(`${short(f.name)} could not be opened. It may be damaged or too large.`); } loading = false;
  }
  const picker = h('input', { type: 'file', class: 'sr', accept: TYPES, tabindex: '-1', 'aria-hidden': 'true', onchange: e => { const f = [...e.target.files]; e.target.value = ''; if (f.length) add(f); } });

  // ---- crop and turn happens on the picture itself
  function enterCrop() {
    if (crop || !pic()) return; const was = JSON.stringify([s.q, s.fine, s.crop]); sketcher.stopAll(); run++; bench.classList.remove('is-busy'); note.textContent = '';
    const c = canvasOf(4, 4); c.className = 'prL-canvas'; const size = () => { const t = turned(); return [t.width, t.height]; }, over = h('div', { class: 'prL-over' });
    const box = cropper({ over, size, get: () => s.crop, set: v => { s.crop = v; } }); over.append(box.el); cropLayer.replaceChildren(c, over); cropLayer.hidden = false; canvas.hidden = photo.hidden = handle.hidden = true;
    const show = () => { const t = turned(), k = Math.min(1, SHOW / Math.max(t.width, t.height)); c.width = Math.round(t.width * k); c.height = Math.round(t.height * k); c.getContext('2d', CPU).drawImage(t, 0, 0, c.width, c.height); sheet.style.setProperty('--r', t.width / t.height); box.show(); };
    let want = '0'; const lock = () => { const [w, hh] = size(); box.setRatio(want === 'orig' ? w / hh : Number(want)); }, by = d => { s.q = (s.q + d + 4) % 4; s.crop = [0, 0, 1, 1]; show(); if (want !== '0') lock(); };
    const fine = range({ label: 'Straighten', min: -15, max: 15, step: 0.5, value: s.fine, format: v => `${v}°`, onInput: v => { s.fine = v; show(); } }), sel = select({ label: 'Shape', value: want, choices: RATIOS.map(([v, t]) => ({ v, t })), onInput: v => { want = v; lock(); } });
    const done = btn('Use this crop', 'check', () => { leaveCrop(); source(); touch(); const b = tools.querySelector('button'); if (b) b.focus(); }, 'btn btn-primary btn-sm');
    crop = { was }; tools.replaceChildren(h('div', { class: 'prL-row prN-cropbar' }, btn('Turn left', 'rotl', () => by(-1)), btn('Turn right', 'rotr', () => by(1)), btn('Reset', null, () => { s.q = 0; s.fine = 0; s.crop = [0, 0, 1, 1]; fine.set(0); sel.input.value = want = '0'; box.setRatio(0); show(); })), h('div', { class: 'bz-2' }, sel.el, fine.el), h('div', { class: 'prL-row' }, done, btn('Cancel', null, () => { [s.q, s.fine, s.crop] = JSON.parse(was); leaveCrop(); source(); })));
    show(); box.focus(); announce('Crop area shown on the photo.');
  }
  function leaveCrop() { if (!crop) return; crop = null; cropLayer.hidden = true; cropLayer.replaceChildren(); canvas.hidden = photo.hidden = handle.hidden = false; drawTools(); }
  function drawTools() { if (crop) return; tools.replaceChildren(h('div', { class: 'prL-row prN-toolrow' }, s.photo ? btn('Change photo', 'upload', () => picker.click()) : btn('Add your photo', 'upload', () => picker.click(), 'btn btn-primary btn-sm'), btn('Crop and turn', 'sketchcrop', enterCrop), flip)); }

  // ---- control tabs
  const styleTab = () => {
    const ctl = h('div', { class: 'prL-stack' }), box = h('div', { class: 'prN-designs prN-styles', role: 'group', 'aria-label': 'Drawing styles' }, STYLES.map(x => { const b = h('button', { type: 'button', class: 'prN-design', 'data-id': x.id, 'aria-pressed': String(x.id === s.style), onclick: () => { s.style = x.id; box.querySelectorAll('button').forEach(q => q.setAttribute('aria-pressed', String(q === b))); fill(); draw(true); touch(); } }, h('span', { class: 'prN-pic' }, canvasOf(4, 4)), h('span', {}, x.t)); paintThumb(b); return b; }));
    const fill = () => { const q = p(), x = st(); ctl.replaceChildren(...[h('div', { class: 'prN-sliders' }, x.use.map(k => {
      if (k === 'levels') return seg({ label: 'Layers', value: String(q.levels), choices: ['2', '3', '4'].map(v => ({ v, t: v })), onInput: v => { q.levels = Number(v); draw(); touch(); } }).el;
      const [label, key] = CTRL[k]; return range({ label, min: 0, max: 100, step: 1, value: Math.round(q[key] * 100), onInput: v => { q[key] = v / 100; draw(); touch(); } }).el;
    })), x.tip ? h('p', { class: 'help' }, x.tip) : null, h('div', {}, btn('Reset this style', null, () => { s.by[x.id] = { ...x.p }; fill(); draw(true); touch(); const b = ctl.querySelector('button'); if (b) b.focus(); announce(`${x.t} settings reset.`); }))].filter(Boolean)); };
    fill(); return [box, ctl];
  };
  const swatches = (label, list, key) => { const box = h('div', { class: 'prN-dots', role: 'group', 'aria-label': label }), q = p(), set = v => { q[key] = v; mark(); draw(); touch(); }, custom = color({ label: 'Other color', value: q[key], onInput: set }), mark = () => { box.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === q[key]))); custom.querySelector('input').value = q[key]; }; box.append(...list.map(([v, t]) => h('button', { type: 'button', class: 'prN-dotb prN-paperb', style: `--c:${v}`, 'data-v': v, 'aria-label': t, title: t, onclick: () => set(v) })), custom); mark(); return h('div', {}, h('p', { class: 'prL-lbl', 'aria-hidden': 'true' }, label), box); };
  const paperTab = () => [swatches('Paper color', PAPERS, 'paper'), s.style === 'color' ? h('p', { class: 'help' }, 'Colored pencil takes its line colors from the photo.') : swatches(s.style === 'stencil' ? 'Stencil color' : 'Line color', INKS, 'ink'), range({ label: 'Paper texture', min: 0, max: 100, step: 1, value: Math.round(p().tooth * 100), onInput: v => { p().tooth = v / 100; draw(); touch(); } }).el, h('p', { class: 'help' }, `These settings belong to the ${st().t.toLowerCase()} style. The transparent PNG has no paper.`)];
  const photoTab = () => [fileDrop({ title: s.photo ? 'Replace the photo' : 'Drop a photo here', hint: 'JPG, PNG or WebP, up to 60 MB', accept: TYPES, onFiles: add, button: 'Choose photo' }), s.photo ? h('p', { class: 'help' }, `${short(s.photo.name)}, ${s.photo.iw} × ${s.photo.ih} pixels`) : null, h('p', { class: 'help' }, 'Photos with even light and a plain background give the cleanest lines. Crop close to the face or the subject.')];
  const ui = tabs({ label: 'Sketch controls', value: s.tab, items: [{ id: 'photo', t: 'Photo', make: photoTab }, { id: 'style', t: 'Style', make: styleTab }, { id: 'paper', t: 'Paper', make: paperTab }], onChange: id => { s.tab = id; save(); } });

  // ---- export
  const outSize = () => { const [a, b] = [src.width, src.height], m = Math.max(a, b), L = Math.min(s.long, Math.sqrt(maxPixels() * m / Math.min(a, b))); return [Math.max(1, Math.round(a * L / m)), Math.max(1, Math.round(b * L / m))]; };
  const sizeSel = select({ label: 'Picture size', value: String(s.long), choices: [['4000', 'Large, 4000 pixels on the long side'], ['3000', 'Medium, 3000 pixels'], ['2000', 'Small, 2000 pixels']].map(([v, t]) => ({ v, t })), onInput: v => { s.long = Number(v); touch(); } });
  const exp = exporter(gate, { label: 'Export sketch', sig: () => JSON.stringify([s.style, p(), s.photo ? s.photo.id : 'sample', s.q, s.fine, s.crop, s.long]), build: async () => {
    if (loading || !src) { bar.hidden = false; bar.firstChild.style.width = '3%'; status.textContent = 'Opening the picture…'; for (let i = 0; (loading || !src) && i < 600; i++) await new Promise(f => setTimeout(f, 50)); bar.hidden = true; if (loading || !src) throw userError('The picture did not open. Add it again.'); }
    if (crop) throw userError('Choose Use this crop or Cancel first.');
    busy = true; bar.hidden = false; clearTimeout(timer); sketcher.stopAll(); small.stopAll(); thumbRun++; let last = ''; const say = (t, v) => { if (t !== last) status.textContent = last = t; bar.firstChild.style.width = v * 100 + '%'; };
    try { const [W, H] = outSize(), name = (fileSafe((s.photo ? s.photo.name : 'sample').replace(/\.[^.]*$/, '')) || 'photo').toLowerCase(), b = `${name}-${st().t.toLowerCase().replace(/ /g, '-')}`, r = await buildFiles({ sketcher, style: s.style, p: { ...p() }, W, H, base: b, title: st().t, say }); status.textContent = `Sketch ready: ${W} × ${H} pixels${s.photo ? '' : ', made from the sample picture'}.${r.noSvg ? ' There is no SVG this time, because this drawing has too many small marks. Less detail or more speck removal helps.' : ''}`; return { files: [{ name: `${b}.zip`, blob: r.zip }] }; }
    catch (e) { status.textContent = ''; if (e.user) throw e; throw userError('This device ran out of memory. Choose a smaller picture size and try again.'); } finally { busy = false; bar.hidden = true; thumbKey = ''; draw(true); if (drawn) thumbs(); }
  } });

  // ---- page
  const reset = btn('Start again', null, () => { for (const id of known()) idbDel('sketch:' + id); remember([]); for (const k of [...pics.keys()]) if (k !== 'sample') pics.delete(k); leaveCrop(); const tab = 'style'; s = { ...BLANK(), tab }; err = ''; drawn = ''; sizeSel.input.value = '4000'; ui.go(tab); ui.redraw(); setSplit(50); save(); source(); hist.reset(); status.textContent = ''; announce('Everything cleared, including the saved photo.'); }, 'btn btn-text');
  const stage = h('section', { class: 'card prL-stagecard', 'aria-label': 'Your sketch' }, h('div', { class: 'prL-bar' }, undoB, redoB, reset), bench, note, warn, tools, picker);
  const out = h('section', { class: 'card prL-out', 'aria-label': 'Export' }, sizeSel.el, h('p', { class: 'help' }, 'One ZIP with a PNG, a transparent PNG and print PDFs for Letter and A4. Ink pen, coloring page and stencil also include an SVG.'), bar, status, exp, h('p', { class: 'prL-small' }, 'Your photo is not uploaded. It is kept in this browser until you choose Start again.'));
  const left = h('div', { class: 'prL-left' }, stage), right = h('div', { class: 'prL-right' }, miniBox, ui.el), root = h('div', { class: 'prL prN', onkeydown: e => { if ((e.ctrlKey || e.metaKey) && !e.altKey && /^[zy]$/i.test(e.key) && !(/^(textarea|select)$/i.test(e.target.tagName) || (e.target.tagName === 'INPUT' && !/^(range|checkbox|radio)$/.test(e.target.type)))) { e.preventDefault(); e.key.toLowerCase() === 'y' || e.shiftKey ? hist.redo() : hist.undo(); } } }, left, right);
  const narrow = matchMedia('(max-width:900px)'), put = () => (narrow.matches ? root : left).append(out); narrow.addEventListener('change', put); put(); container.replaceChildren(root); watchMini(miniBox, ui.el.firstChild); setSplit(s.split); drawTools();

  // ---- the sample, and the photo from the last visit
  (async () => {
    const lost = async () => { s.photo = null; s.q = s.fine = 0; s.crop = [0, 0, 1, 1]; err = 'Your last photo was not kept by this browser. Add it again.'; };
    try { const im = new Image(); im.src = SAMPLE; await im.decode(); const c = canvasOf(im.naturalWidth, im.naturalHeight); c.getContext('2d', CPU).drawImage(im, 0, 0); pics.set('sample', { small: c, iw: c.width, ih: c.height }); } catch (e) { const c = canvasOf(900, 600), g = c.getContext('2d', CPU); g.fillStyle = '#ddd'; g.fillRect(0, 0, 900, 600); pics.set('sample', { small: c, iw: 900, ih: 600 }); }
    if (s.photo) { status.textContent = 'Opening your photo…'; try { const b = await idbGet('sketch:' + s.photo.id); if (b) pics.set(s.photo.id, await decode(b)); else await lost(); } catch (e) { await lost(); } status.textContent = ''; }
    loading = false; for (const id of known()) if (!s.photo || id !== s.photo.id) idbDel('sketch:' + id); remember(s.photo ? [s.photo.id] : []); ui.redraw(); source(); hist.reset();
  })();
}
