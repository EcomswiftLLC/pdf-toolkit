// Passport photo maker: guided head markers, rule-aware crop, true-size print sheets and an online file. Photos never leave the device.
// The tool only crops, scales and straightens. It has no retouching, filters or background editing, because passport offices refuse those.
import { h, icon, announce, store, exporter, userError, fileDrop, panel, field, select, seg, check, range, debounce, canvasOf, zipBlob, previewOf } from './lib.js';
import { sniff, registerIcons, fmtBytes } from '../../core.js';
import { PRESETS, CHECKED, NOT_OFFERED, presetOf } from './passport-photo-maker-rules.js';
import { PAPERS, autoCrop, clampCrop, pan, maxH, measure, headState, eyeTilt, renderCrop, rotate90, inspect, layout, guides, sheetCanvas, sheetPdf, jpegWithDpi, digitalFile } from './passport-photo-maker-core.js';
import { samplePortrait } from './passport-photo-maker-sample.js';

registerIcons({
  'prh-cam': '<path d="M4 8h3l1.6-2.5h6.8L17 8h3a1.5 1.5 0 0 1 1.5 1.5V18a1.5 1.5 0 0 1-1.5 1.5H4A1.5 1.5 0 0 1 2.5 18V9.5A1.5 1.5 0 0 1 4 8z"/><circle cx="12" cy="13.2" r="3.7"/>',
  'prh-face': '<rect x="4" y="3" width="16" height="18" rx="2"/><circle cx="12" cy="10" r="3.2"/><path d="M6.5 21c.5-3.5 2.7-5 5.5-5s5 1.5 5.5 5"/>',
});
const SVG = (tag, a, ...kids) => { const e = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const k in a) e.setAttribute(k, a[k]); kids.flat().forEach(x => e.append(x)); return e; };
const link = (url, text) => h('a', { href: url, target: '_blank', rel: 'noopener noreferrer' }, text);
const MARKS = [['top', 'Top of head'], ['left', 'Eye on the left'], ['right', 'Eye on the right'], ['chin', 'Bottom of chin']];
const f1 = v => (Math.round(v * 10) / 10).toFixed(1);

async function loadPhoto(file) {
  const type = await sniff(file);
  if (type === 'heic') { try { return await decode(file, type); } catch (e) { throw userError('This browser cannot open HEIC photos. Save the photo as JPG first, then choose it again.'); } }
  if (!['jpeg', 'png', 'webp', 'gif', 'bmp'].includes(type)) throw userError('That file is not a photo this tool can open. Choose a JPG, PNG or WebP photo.');
  if (file.size > 40 * 1024 * 1024) throw userError('That photo is larger than 40 MB. Choose a smaller copy.');
  try { return await decode(file, type); } catch (e) { throw e.user ? e : userError('That photo could not be opened. It may be damaged. Try another copy.'); }
}
async function decode(file, type) {
  const bm = await createImageBitmap(file, { imageOrientation: 'from-image' }), w = bm.width, hh = bm.height;
  if (Math.min(w, hh) < 200) { bm.close(); throw userError('That photo is very small. Choose one that is at least 600 pixels wide.'); }
  const k = Math.min(1, Math.sqrt(16e6 / (w * hh))), c = canvasOf(w * k, hh * k), g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.imageSmoothingQuality = 'high'; g.drawImage(bm, 0, 0, c.width, c.height); bm.close();
  return { canvas: c, name: file.name || 'Camera photo', bytes: file.size, type, ow: w, oh: hh };
}
const guess = c => ({ top: { x: c.width / 2, y: c.height * .2 }, chin: { x: c.width / 2, y: c.height * .6 }, left: { x: c.width / 2 - c.height * .07, y: c.height * .41 }, right: { x: c.width / 2 + c.height * .07, y: c.height * .41 } });
// A few browsers ship a face detector. When it is there it gives the markers a better start; the person still checks them.
async function detect(c) {
  try {
    if (!('FaceDetector' in window)) return null;
    const [f] = await new window.FaceDetector({ maxDetectedFaces: 1 }).detect(c); if (!f) return null;
    const b = f.boundingBox, eyes = (f.landmarks || []).filter(l => l.type === 'eye').map(l => l.locations.reduce((a, p) => ({ x: a.x + p.x / l.locations.length, y: a.y + p.y / l.locations.length }), { x: 0, y: 0 })).sort((p, q) => p.x - q.x);
    const x = b.x + b.width / 2, y = b.y + b.height * .38;
    return { left: eyes[0] || { x: x - b.width * .2, y }, right: eyes[1] || { x: x + b.width * .2, y }, top: { x, y: Math.max(0, b.y - b.height * .22) }, chin: { x, y: Math.min(c.height, b.y + b.height) } };
  } catch (e) { return null; }
}

export function mountPassport(container, { slug, gate }) {
  const s = store.load(slug, { doc: 'us-passport', custom: { w: '35', h: '45', lo: '32', hi: '36', px: '' }, paper: '4x6', fill: true, copies: 2, extras: [], tight: false, cut: 'corner', dpi: 300, digital: true, limits: {} });
  if (!Array.isArray(s.extras)) s.extras = [];
  let photo = null, marks = null, crop = null, base = 0, ready = false, ver = 0, stream = null, digiRun = 0, rot = 0, loadRun = 0;
  const touched = new Set();
  const spec = () => presetOf(s.doc, s.custom), aspect = () => spec().w / spec().h;

  // ---------------------------------------------------------------- 1. document
  const groups = [...new Set(PRESETS.map(p => p.group))];
  const docSel = select({ label: 'Passport, visa or ID', choices: [], onInput: v => { s.doc = v; docChanged(); } });
  docSel.input.append(...groups.map(gp => h('optgroup', { label: gp }, PRESETS.filter(p => p.group === gp).map(p => h('option', { value: p.id }, p.name)))), h('optgroup', { label: 'Other' }, h('option', { value: 'custom' }, 'Custom size')));
  docSel.set(spec().id);
  const customSoon = debounce(() => docChanged(), 350);
  const cf = (key, label, suffix) => field({ label, suffix, inputmode: 'decimal', value: s.custom[key], onInput: v => { s.custom[key] = v; customSoon(); } }).el;
  const customBox = h('div', { class: 'bz-3' }, cf('w', 'Width', 'mm'), cf('h', 'Height', 'mm'), cf('lo', 'Smallest head', 'mm'), cf('hi', 'Largest head', 'mm'), cf('px', 'Online width', 'px'));
  const rules = h('div', { class: 'prh-rules' });
  const drawRules = () => {
    const p = spec();
    rules.replaceChildren(
      h('dl', { class: 'prh-facts' }, [['Photo size', p.size], ['Head, chin to top', p.headText], ['Background', p.background], ['Age of photo', p.recent], p.glasses ? ['Glasses', p.glasses] : null].filter(Boolean).map(([a, b]) => h('div', {}, h('dt', {}, a), h('dd', {}, b)))),
      h('div', { class: 'prh-edit' }, icon('shield'), h('div', {}, h('strong', {}, 'No retouching, no background change'), h('p', {}, p.edit))),
      h('p', { class: 'help' }, p.print, p.extra ? ' ' + p.extra : ''),
      p.custom ? h('p', { class: 'help' }, 'Type the sizes from your official page. Leave the head sizes empty if none are given.')
        : h('p', { class: 'help' }, 'Rules checked on ', CHECKED, p.via === 'search' ? ', from the official site’s text as shown in search results. ' : '. ', 'They can change, so read ', link(p.url, `the official page (${p.source})`), ...(p.more ? [' and ', link(p.more, 'this second official page')] : []), ' before you apply. The office decides whether to accept a photo.'));
    customBox.hidden = !p.custom;
  };

  // ---------------------------------------------------------------- 2. photo and markers
  const photoMsg = h('p', { class: 'err-t', role: 'alert' });
  const setPhoto = async (p, m) => {
    const run = ++loadRun, found = m || await detect(p.canvas); if (run !== loadRun) return;
    photo = p; ver++; touched.clear(); ready = !!m; setRot(0); marks = found || guess(p.canvas);
    reCrop(); drawStage(); refresh();
  };
  const addFile = async files => {
    photoMsg.textContent = ''; stopCam();
    try { await setPhoto(await loadPhoto(files[0])); announce('Photo loaded. Place the four markers.'); } catch (e) { photoMsg.textContent = e.user ? e.message : 'That photo could not be opened. Try another copy.'; }
  };
  const drop = fileDrop({ title: 'Add your photo', hint: 'JPG, PNG or WebP, head and shoulders, plain light background. It stays on your device.', accept: 'image/*', onFiles: addFile, button: 'Choose photo' });
  const loadSample = () => { photoMsg.textContent = ''; stopCam(); const q = samplePortrait(); setPhoto({ canvas: q.canvas, name: 'Sample illustration', bytes: 0, type: 'sample', ow: q.canvas.width, oh: q.canvas.height, sample: true }, q.marks); announce('Sample illustration loaded.'); };
  drop.append(h('div', { class: 'prh-alt' },
    h('button', { class: 'btn btn-quiet', type: 'button', onclick: () => openCam() }, icon('prh-cam', 'sm'), 'Use camera'),
    h('button', { class: 'btn btn-quiet', type: 'button', onclick: loadSample }, icon('prh-face', 'sm'), 'Load sample data')));

  // camera
  const video = h('video', { playsinline: true, 'aria-label': 'Camera view' }); video.muted = true;
  let facing = 'user', camRun = 0;
  const camMsg = h('p', { class: 'bz-sum', role: 'status' }), shoot = h('button', { class: 'btn btn-primary', type: 'button', onclick: () => countdown() }, icon('prh-cam', 'sm'), 'Take photo in 3 seconds');
  const cam = h('div', { class: 'prh-cam', hidden: true }, h('div', { class: 'prh-video' }, video, h('div', { class: 'prh-oval', 'aria-hidden': 'true' })), camMsg,
    h('div', { class: 'prh-row' }, shoot, h('button', { class: 'btn btn-quiet', type: 'button', onclick: () => { facing = facing === 'user' ? 'environment' : 'user'; openCam(); } }, 'Switch camera'), h('button', { class: 'btn btn-text', type: 'button', onclick: () => { stopCam(); drawStage(); } }, 'Cancel')));
  function stopCam() { camRun++; if (stream) stream.getTracks().forEach(t => t.stop()); stream = null; video.srcObject = null; cam.hidden = true; if (!photo) drop.hidden = false; }
  async function openCam() {
    stopCam(); photoMsg.textContent = ''; const run = camRun;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { photoMsg.textContent = 'This browser cannot use the camera here. Take the photo with your camera app and choose the file instead.'; return; }
    drop.hidden = true; cam.hidden = false; shoot.disabled = true; camMsg.textContent = 'Allow the camera when your browser asks.';
    try {
      const st = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: facing, width: { ideal: 3840 }, height: { ideal: 2160 } } });
      if (run !== camRun) { st.getTracks().forEach(t => t.stop()); return; }
      stream = st; video.srcObject = st; video.classList.toggle('mirror', facing === 'user'); await video.play(); if (run !== camRun) return;
      shoot.disabled = false; camMsg.textContent = 'Fit your head in the oval, look straight ahead and keep a plain wall behind you. A helper using the back camera gets a better photo.';
    } catch (e) {
      if (run !== camRun) return; stopCam();
      photoMsg.textContent = e.name === 'NotAllowedError' ? 'The camera is blocked. Allow it in your browser settings, or choose a photo file.' : 'No camera could be opened. Choose a photo file instead.';
    }
  }
  async function countdown() {
    const run = camRun; shoot.disabled = true;
    for (let i = 3; i > 0; i--) { camMsg.textContent = `Photo in ${i}`; await new Promise(r => setTimeout(r, 1000)); if (!container.isConnected) return stopCam(); if (run !== camRun) return; }
    if (!video.videoWidth) { camMsg.textContent = 'The camera is still starting. Try again in a moment.'; shoot.disabled = false; return; }
    const c = canvasOf(video.videoWidth, video.videoHeight); c.getContext('2d').drawImage(video, 0, 0); stopCam();
    await setPhoto({ canvas: c, name: 'Camera photo', bytes: 0, type: 'camera', ow: c.width, oh: c.height }); announce('Photo taken. Place the four markers.');
  }

  // marker stage
  const stageCanvas = canvasOf(10, 10); stageCanvas.className = 'prh-photo'; stageCanvas.setAttribute('role', 'img'); stageCanvas.setAttribute('aria-label', 'Your photo with four markers');
  const lines = SVG('svg', { class: 'prh-lines', 'aria-hidden': 'true' }), loupe = canvasOf(208, 208); loupe.className = 'prh-loupe'; loupe.hidden = true; loupe.setAttribute('aria-hidden', 'true');
  const stage = h('div', { class: 'prh-stage' }, stageCanvas, lines), handles = {};
  for (const [key, label] of MARKS) {
    const b = h('button', { class: `prh-mark prh-${key}`, type: 'button', 'aria-label': `${label} marker. Move it with the arrow keys, hold Shift for bigger steps.` }, h('i', {}), h('span', { 'aria-hidden': 'true' }, key === 'top' ? 'Top of head' : key === 'chin' ? 'Chin' : ''));
    b.addEventListener('keydown', e => {
      const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!d) return;
      e.preventDefault(); const st = photo.canvas.height / 600 * (e.shiftKey ? 10 : 1); moveMark(key, marks[key].x + d[0] * st, marks[key].y + d[1] * st);
    });
    b.addEventListener('pointerdown', e => {
      e.preventDefault(); const r = stageCanvas.getBoundingClientRect(), k = photo.canvas.width / r.width, at = ev => [(ev.clientX - r.left) * k, (ev.clientY - r.top) * k], [px, py] = at(e);
      const near = MARKS.map(([m]) => [m, Math.hypot(marks[m].x - px, marks[m].y - py)]).sort((a, c) => a[1] - c[1])[0][0], ox = marks[near].x - px, oy = marks[near].y - py;
      handles[near].focus({ preventScroll: true }); try { b.setPointerCapture(e.pointerId); } catch (x) { /* synthetic pointer */ }
      const mv = ev => { const [x, y] = at(ev); moveMark(near, x + ox, y + oy); drawLoupe(near); };
      const up = () => { b.removeEventListener('pointermove', mv); b.removeEventListener('pointerup', up); b.removeEventListener('pointercancel', up); loupe.hidden = true; };
      b.addEventListener('pointermove', mv); b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); drawLoupe(near);
    });
    handles[key] = b; stage.append(b);
  }
  stage.append(loupe);
  function drawLoupe(key) {
    const m = marks[key], g = loupe.getContext('2d'), half = photo.canvas.height / 16; loupe.hidden = false; loupe.classList.toggle('left', m.x > photo.canvas.width / 2);
    g.fillStyle = '#E3E6F0'; g.fillRect(0, 0, 208, 208); g.drawImage(photo.canvas, m.x - half, m.y - half, half * 2, half * 2, 0, 0, 208, 208);
    for (const [c, w] of [['#fff', 5], ['#4558E8', 2]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(0, 104); g.lineTo(208, 104); g.moveTo(104, 0); g.lineTo(104, 208); g.stroke(); }
  }
  function moveMark(key, x, y) {
    const c = photo.canvas; marks[key] = { x: Math.min(c.width, Math.max(0, x)), y: Math.min(c.height, Math.max(0, y)) };
    touched.add(key); if (touched.has('top') && touched.has('chin')) ready = true;
    placeMarks(); reCrop(); refresh();
  }
  function placeMarks() {
    const { width: W, height: H } = photo.canvas;
    for (const [k] of MARKS) { handles[k].style.left = marks[k].x / W * 100 + '%'; handles[k].style.top = marks[k].y / H * 100 + '%'; }
    lines.setAttribute('viewBox', `0 0 ${W} ${H}`); lines.setAttribute('preserveAspectRatio', 'none');
    const ln = (a, b, cl) => SVG('line', { x1: a.x, y1: a.y, x2: b.x, y2: b.y, class: cl, 'vector-effect': 'non-scaling-stroke' }), w = Math.abs(marks.chin.y - marks.top.y) * .42;
    const flat = m => ln({ x: m.x - w, y: m.y }, { x: m.x + w, y: m.y }, 'm');
    lines.replaceChildren(flat(marks.top), flat(marks.chin), ln(marks.left, marks.right, 'e'));
  }
  const confirm = h('button', { class: 'btn btn-primary', type: 'button', onclick: () => { ready = true; refresh(); handles.top.focus({ preventScroll: true }); announce('Markers confirmed.'); } }, icon('check', 'sm'), 'The markers are right');
  const tip = h('p', { class: 'prh-tip' }), nameEl = h('p', { class: 'help' });
  const editor = h('div', { class: 'prh-editor', hidden: true }, tip, h('div', { class: 'prh-mat' }, stage),
    h('div', { class: 'prh-row' }, confirm,
      h('button', { class: 'btn btn-quiet', type: 'button', onclick: () => turnPhoto(-1) }, icon('rotl', 'sm'), 'Turn left'), h('button', { class: 'btn btn-quiet', type: 'button', onclick: () => turnPhoto(1) }, icon('rotr', 'sm'), 'Turn right'),
      h('button', { class: 'btn btn-text', type: 'button', onclick: () => { loadRun++; photo = null; marks = null; crop = null; ready = false; ver++; drawStage(); refresh(); drop.querySelector('button').focus(); } }, 'Use another photo')), nameEl);
  function turnPhoto(dir) {
    const r = rotate90(photo.canvas, marks, dir); photo.canvas = r.canvas; [photo.ow, photo.oh] = [photo.oh, photo.ow];
    marks = guess(r.canvas); ready = false; touched.clear(); setRot(0); ver++; reCrop(); drawStage(); refresh(); announce('Photo turned. Place the markers again.');
  }
  function drawStage() {
    drop.hidden = !!photo || !cam.hidden; editor.hidden = !photo; if (!photo) return;
    const k = Math.min(1, 1000 / Math.max(photo.canvas.width, photo.canvas.height)); stageCanvas.width = Math.round(photo.canvas.width * k); stageCanvas.height = Math.round(photo.canvas.height * k);
    const g = stageCanvas.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(photo.canvas, 0, 0, stageCanvas.width, stageCanvas.height);
    nameEl.textContent = `${photo.name}, ${photo.ow} × ${photo.oh} px${photo.sample ? '. An illustration, not a real person.' : ''}`; placeMarks();
  }

  // ---------------------------------------------------------------- 3. the crop, beside a millimetre ruler
  const cropCanvas = canvasOf(10, 10); cropCanvas.className = 'prh-crop';
  const over = SVG('svg', { class: 'prh-over', 'aria-hidden': 'true' }), ruler = SVG('svg', { 'aria-hidden': 'true' }), nums = h('div', {}), tags = h('div', { class: 'prh-tags', 'aria-hidden': 'true' });
  const frame = h('div', { class: 'prh-frame', tabindex: '0', role: 'group', 'aria-label': 'Cropped photo. Drag to move it, use the arrow keys to nudge it, and plus or minus to zoom.' }, cropCanvas, over);
  const holder = h('div', { class: 'prh-empty' }, icon('prh-face'), h('p', {}, 'Your cropped photo appears here, next to a millimetre ruler.'));
  const board = h('div', { class: 'prh-board', hidden: true }, h('div', { class: 'prh-ruler', 'aria-hidden': 'true' }, ruler, nums), frame, tags);
  const verdict = h('div', { class: 'prh-verdict', role: 'status' }), gauge = h('div', { class: 'prh-gauge', 'aria-hidden': 'true' });
  const zoom = range({ label: 'Zoom', min: 60, max: 180, value: 100, format: v => v + '%', onInput: v => setZoom(v) });
  const tilt = range({ label: 'Straighten', min: -15, max: 15, step: .1, value: 0, format: v => f1(v) + '°', onInput: v => { rot = v; if (photo) { reCrop(); refresh(); } } });
  function setRot(v) { rot = v; tilt.set(v); }
  const tools = h('div', { class: 'prh-tools' }, zoom.el, tilt.el, h('div', { class: 'prh-row' },
    h('button', { class: 'btn btn-quiet btn-sm', type: 'button', onclick: () => { setRot(Math.max(-15, Math.min(15, Math.round(-eyeTilt(marks) * 10) / 10))); reCrop(); refresh(); announce('Eyes levelled.'); } }, 'Level the eyes'),
    h('button', { class: 'btn btn-quiet btn-sm', type: 'button', onclick: () => { setRot(0); reCrop(); refresh(); announce('Crop reset.'); } }, 'Reset the crop')));
  function reCrop() { if (!photo) return; crop = autoCrop(photo.canvas, marks, spec(), rot); base = crop.H; zoom.set(100); }
  function setZoom(v) { if (!photo) return; crop = clampCrop(photo.canvas, { ...crop, H: base * 100 / v }, aspect()); refresh(); }
  function nudge(dx, dy) { crop = clampCrop(photo.canvas, pan(crop, dx, dy), aspect()); refresh(); }
  const zoomTo = v => { zoom.set(Math.min(180, Math.max(60, v))); setZoom(zoom.get()); };
  frame.addEventListener('keydown', e => {
    if (!photo) return; const st = crop.H / 200 * (e.shiftKey ? 8 : 1), d = { ArrowLeft: [-st, 0], ArrowRight: [st, 0], ArrowUp: [0, -st], ArrowDown: [0, st] }[e.key];
    if (d) { e.preventDefault(); nudge(...d); } else if (/^[+=_-]$/.test(e.key)) { e.preventDefault(); zoomTo(zoom.get() + (/[+=]/.test(e.key) ? 2 : -2)); }
  });
  const pts = new Map(); let pinch = 0;
  const spread = () => { const [a, b] = [...pts.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
  frame.addEventListener('pointerdown', e => { if (!photo) return; pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); try { frame.setPointerCapture(e.pointerId); } catch (x) { /* synthetic pointer */ } if (pts.size === 2) pinch = spread() / zoom.get(); });
  frame.addEventListener('pointermove', e => {
    const p = pts.get(e.pointerId); if (!p || !photo) return; const k = crop.H / frame.clientHeight, dx = e.clientX - p.x, dy = e.clientY - p.y; pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.size === 2 && pinch) zoomTo(spread() / pinch); else nudge(dx * k, dy * k);
  });
  for (const t of ['pointerup', 'pointercancel']) frame.addEventListener(t, e => { pts.delete(e.pointerId); pinch = 0; });

  function drawCrop() {
    board.hidden = !photo; holder.hidden = !!photo; tools.hidden = !photo; gauge.hidden = !photo || !ready || !spec().head;
    if (!photo) { verdict.replaceChildren(); return; }
    const p = spec(), H = 640, W = Math.round(H * aspect()), c = renderCrop(photo.canvas, crop, aspect(), W, H), m = measure(crop, marks, p);
    cropCanvas.width = W; cropCanvas.height = H; cropCanvas.getContext('2d').drawImage(c, 0, 0); frame.style.aspectRatio = `${p.w} / ${p.h}`;
    over.setAttribute('viewBox', `0 0 ${p.w} ${p.h}`); over.setAttribute('preserveAspectRatio', 'none');
    const cy = m.chin.y * p.h, st = headState(m, p), good = st === 'in' || st === 'none', bits = [], NS = { 'vector-effect': 'non-scaling-stroke' };
    const line = (y, cl) => SVG('line', { x1: 0, x2: p.w, y1: y, y2: y, class: cl, ...NS });
    if (p.head) { const y1 = Math.max(0, cy - p.head[1]), y2 = Math.max(0, cy - p.head[0]); bits.push(SVG('rect', { x: 0, y: y1, width: p.w, height: Math.max(0, y2 - y1), class: 'band' })); }
    if (p.eye) bits.push(SVG('rect', { x: 0, y: p.h * (1 - p.eye[1]), width: p.w, height: p.h * (p.eye[1] - p.eye[0]), class: 'eyeband' }));
    over.replaceChildren(...bits, SVG('line', { x1: p.w / 2, x2: p.w / 2, y1: 0, y2: p.h, class: 'mid', ...NS }), line(m.top.y * p.h, good ? 'edge' : 'edge bad'), line(cy, 'edge'), line(m.eye.y * p.h, 'eye'));
    // ruler: 1 mm ticks counted up from the bottom edge
    ruler.setAttribute('viewBox', `0 0 18 ${H}`); ruler.setAttribute('preserveAspectRatio', 'none'); const ticks = [], big = [];
    for (let i = 0; i <= Math.floor(p.h); i++) { const y = H - i / p.h * H; ticks.push(SVG('line', { x1: i % 10 ? (i % 5 ? 11 : 6) : 0, x2: 18, y1: y, y2: y, ...NS })); if (i % 10 === 0 && i && i < p.h - 1) big.push(h('b', { style: `top:${(1 - i / p.h) * 100}%` }, i)); }
    ruler.replaceChildren(...ticks); nums.replaceChildren(...big);
    const tag = (y, t, cl) => h('span', { class: cl, style: `top:${Math.min(97, Math.max(3, y * 100))}%` }, t);
    tags.replaceChildren(tag(m.top.y, 'Top', good ? '' : 'bad'), tag(m.eye.y, 'Eyes', 'e'), tag(m.chin.y, 'Chin', ''));
    // readout
    const full = maxH(photo.canvas, aspect(), rot) <= crop.H + 1;
    const say = !ready ? ['wait', 'Place the markers first', 'Drag them on the photo. The crop and head size follow.']
      : st === 'none' ? ['in', `Head is ${f1(m.head)} mm tall`, 'No head size is set for this document.']
        : st === 'in' ? ['in', `Head is ${f1(m.head)} mm, inside the range`, `The rule is ${p.headText}.`]
          : ['out', `Head is ${f1(m.head)} mm, too ${st === 'small' ? 'small' : 'large'}`, `The rule is ${p.headText}. ${st === 'small' ? 'Zoom in.' : full ? 'There is no more room around the head. Take the photo again from further back.' : 'Zoom out.'}`];
    if (verdict.textContent !== say[1] + say[2]) { verdict.className = 'prh-verdict ' + say[0]; verdict.replaceChildren(h('strong', {}, say[1]), h('span', {}, say[2])); }
    if (p.head) { const sp = p.head[1] - p.head[0], lo = p.head[0] - sp, at = v => Math.min(100, Math.max(0, (v - lo) / (3 * sp || 1) * 100)); gauge.replaceChildren(h('i', { style: `left:${at(p.head[0])}%;right:${100 - at(p.head[1])}%` }), h('b', { class: good ? '' : 'bad', style: `left:${at(m.head)}%` }), h('span', { style: `left:${at(p.head[0])}%` }, f1(p.head[0])), h('span', { style: `left:${at(p.head[1])}%` }, f1(p.head[1]))); }
  }

  // ---------------------------------------------------------------- 4. photo advice
  const advice = h('ul', { class: 'prh-advice' }), advicePanel = panel('Photo check', h('p', { class: 'help' }, 'These are estimates to help you spot problems. They are not a decision by any passport office.'), advice);
  const drawAdvice = debounce(() => {
    advicePanel.hidden = !photo || !ready; if (advicePanel.hidden) return;
    advice.replaceChildren(...inspect(photo.canvas, crop, marks, spec()).map(a => h('li', { class: a.level }, icon(a.level === 'ok' ? 'check' : 'alert', 'sm'), h('div', {}, h('strong', {}, a.title), h('span', {}, a.text)))));
  }, 260);

  // ---------------------------------------------------------------- 5. print sheet
  const paper = select({ label: 'Paper', value: s.paper, choices: PAPERS.map(p => ({ v: p.id, t: p.t })), onInput: v => { s.paper = v; refresh(); } });
  const dpi = select({ label: 'Print resolution', value: String(s.dpi), choices: [{ v: '300', t: '300 dpi' }, { v: '600', t: '600 dpi' }], onInput: v => { s.dpi = +v; s.dpiSet = true; refresh(); } });
  const fillSeg = seg({ label: 'Copies', value: s.fill ? 'fill' : 'n', choices: [{ v: 'fill', t: 'Fill the sheet' }, { v: 'n', t: 'Choose a number' }], onInput: v => { s.fill = v === 'fill'; refresh(); } });
  const copies = field({ label: 'Number of copies', type: 'number', min: 1, max: 100, step: 1, value: s.copies, inputmode: 'numeric', onInput: v => { s.copies = Math.min(100, Math.max(1, parseInt(v, 10) || 1)); refresh(); } });
  const space = seg({ label: 'Spacing', value: s.tight ? 'tight' : 'gap', choices: [{ v: 'gap', t: 'Easy to cut', d: 'Leaves a small gap and margin. Most printers and photo labs can handle it.' }, { v: 'tight', t: 'Fit more', d: 'Photos touch each other and the paper edge. Needs borderless printing.' }], onInput: v => { s.tight = v === 'tight'; refresh(); } });
  const cut = seg({ label: 'Cut lines', value: s.cut, choices: [{ v: 'corner', t: 'Corner marks' }, { v: 'full', t: 'Full lines' }, { v: 'none', t: 'None' }], onInput: v => { s.cut = v; refresh(); } });
  const extraBox = h('div', { class: 'prh-extras' }), addExtra = h('button', { class: 'btn btn-quiet btn-sm', type: 'button', onclick: () => { const free = PRESETS.find(p => p.id !== s.doc && p.w !== spec().w) || PRESETS[0]; s.extras.push({ id: free.id, n: 2 }); drawExtras(); refresh(); } }, 'Add another size');
  function drawExtras() {
    extraBox.replaceChildren(...s.extras.map((x, i) => {
      const a = select({ label: 'Also print', value: x.id, choices: PRESETS.map(p => ({ v: p.id, t: `${p.name}, ${Math.round(p.w)} × ${Math.round(p.h)} mm` })), onInput: v => { x.id = v; refresh(); } }), n = field({ label: 'Copies', type: 'number', min: 1, max: 40, value: x.n, inputmode: 'numeric', onInput: v => { x.n = Math.min(40, Math.max(1, parseInt(v, 10) || 1)); refresh(); } });
      return h('div', { class: 'prh-extra' }, a.el, n.el, h('button', { class: 'iconbtn', type: 'button', 'aria-label': 'Remove this size', onclick: () => { s.extras.splice(i, 1); drawExtras(); refresh(); addExtra.focus(); } }, icon('x', 'sm')));
    })); addExtra.hidden = s.extras.length >= 2;
  }
  const sheetStage = h('div', { class: 'prh-sheet' }), sheetSum = h('p', { class: 'bz-sum', role: 'status' });
  const plan = () => { const p = spec(); return layout(s.paper, [{ key: 'main', w: p.w, h: p.h, n: s.fill ? 'fill' : s.copies }, ...s.extras.map((x, i) => { const q = presetOf(x.id, s.custom); return { key: 'x' + i, w: q.w, h: q.h, n: x.n }; })], s.tight); };
  // each size on a mixed sheet gets its own crop, worked out from the same markers
  const extraCrops = () => s.extras.map(x => { const q = presetOf(x.id, s.custom), c = autoCrop(photo.canvas, marks, q, rot); return { q, c, st: headState(measure(c, marks, q), q) }; });
  const makers = () => {
    const out = { main: (w, hh) => renderCrop(photo.canvas, crop, aspect(), w, hh) };
    extraCrops().forEach(({ q, c }, i) => { out['x' + i] = (w, hh) => renderCrop(photo.canvas, c, q.w / q.h, w, hh); }); return out;
  };
  let sheetRun = 0;
  const drawSheet = debounce(async () => {
    const run = ++sheetRun, L = plan(), P = PAPERS.find(x => x.id === s.paper) || PAPERS[0]; copies.el.hidden = s.fill;
    if (!L) { sheetStage.replaceChildren(h('p', { class: 'prh-nofit' }, 'These sizes do not fit on one sheet. Remove a size, lower the copies or pick larger paper.')); sheetSum.textContent = ''; return; }
    const more = !s.fill && s.copies > L.capacity, extra = L.items.length - L.count, bad = photo && ready ? extraCrops().filter(x => x.st === 'small' || x.st === 'large') : [];
    sheetSum.textContent = `${L.count} ${L.count === 1 ? 'photo' : 'photos'}${extra ? ` plus ${extra} in other sizes` : ''} on ${P.t}, ${L.W > L.H ? 'landscape' : 'portrait'}.${more ? ` Only ${L.capacity} fit on one sheet.` : ''}${bad.length ? ` The head size for ${bad.map(x => x.q.name).join(' and ')} is outside its range on this photo.` : ''}`;
    let node;
    if (photo) { node = previewOf(await sheetCanvas(L, makers(), s.cut, 72), 520); node.setAttribute('aria-label', 'Small preview of the print sheet'); }
    else node = SVG('svg', { viewBox: `0 0 ${L.W} ${L.H}`, class: 'prh-blank', role: 'img', 'aria-label': 'Print sheet layout' }, guides(L, s.cut).map(([x1, y1, x2, y2]) => SVG('line', { x1, y1, x2, y2 })), L.items.map(i => SVG('rect', { x: i.x, y: i.y, width: i.w, height: i.h })));
    if (run === sheetRun) sheetStage.replaceChildren(node);
  }, 160);

  // ---------------------------------------------------------------- 6. online file
  const digOn = check({ label: 'Include the online file', value: s.digital, onInput: v => { s.digital = v; refresh(); } }), digText = h('p', { class: 'help' }), digOut = h('div', { class: 'prh-digi', role: 'status' });
  const limit = field({ label: 'Keep the file under', suffix: 'KB', type: 'number', min: 10, inputmode: 'numeric', onInput: v => { const n = parseInt(v, 10); s.limits[s.doc] = n >= 10 ? n : 0; refresh(); } });
  const userKB = () => (spec().digital && spec().digital.userKB ? s.limits[s.doc] || spec().digital.userKB : 0);
  const wantDigital = () => !!(spec().digital && spec().digital.mode === 'crop' && s.digital);
  const drawDigital = debounce(async () => {
    const p = spec(), D = p.digital, run = ++digiRun, isCrop = !!D && D.mode === 'crop'; digOn.el.hidden = !isCrop; limit.el.hidden = !(isCrop && D.userKB && s.digital);
    digText.textContent = D ? D.text : p.custom ? 'Enter an online width above to get a digital copy too.' : 'No pixel or file size rule was found for this document, so the export holds the print files only.';
    if (!photo || !D || !ready || (isCrop && !s.digital)) { digOut.replaceChildren(); return; }
    const row = (ok, t) => h('div', { class: ok ? 'ok' : 'look' }, icon(ok ? 'check' : 'alert', 'sm'), h('span', {}, t));
    if (!isCrop) {
      const kb = photo.bytes / 1024, okSize = kb >= D.minKB && kb <= D.maxKB, list = [];
      if (photo.bytes) list.push(row(okSize, `Your original is ${fmtBytes(photo.bytes)}${okSize ? '.' : ', outside the size the form allows.'}`));
      else list.push(row(false, photo.sample ? 'The sample is an illustration, so it has no original file to upload.' : 'A photo taken here is not saved as an original file. For the online form, use your camera app.'));
      if (D.minW && photo.bytes) { const ok = photo.ow >= D.minW && photo.oh >= D.minHpx; list.push(row(ok, `It is ${photo.ow} × ${photo.oh} px${ok ? '.' : ', smaller than the form allows.'}`)); }
      digOut.replaceChildren(...list); return;
    }
    const r = await digitalFile(photo.canvas, crop, p, userKB()); if (run !== digiRun) return;
    digOut.replaceChildren(row(!r.tooBig && !r.tooSmall, `${r.w} × ${r.h} px JPG, ${Math.round(r.blob.size / 1000)} KB.${r.tooBig ? ' That is above the limit. Raise the limit if your form allows it.' : r.tooSmall ? ' That is below the smallest size allowed. Use a larger original photo.' : ''}`), ...(r.enlarged ? [row(false, 'The photo is smaller than this file needs, so it was enlarged and may look soft.')] : []));
  }, 420);

  // ---------------------------------------------------------------- export
  const howTo = (p, L, P) => ['How to print', '', '1. Open the PDF and print it at 100% or "Actual size". Turn off "Fit to page" and any scaling.', `2. Use ${P.t} photo paper (${L.W} x ${L.H} mm).`, L.strip ? '3. Measure the line at the bottom of the sheet. It should be exactly 50 mm.' : `3. Measure one photo. It should be ${f1(p.w)} x ${f1(p.h)} mm.`, '4. At a photo shop or kiosk, hand over the JPG and ask for no cropping and no enhancement.', '', p.print, p.edit, '', p.custom ? 'Check the current rules on the official page before you apply.' : `Rules checked on ${CHECKED}. Read the official page before you apply: ${p.url}`, 'The office that receives your application decides whether to accept the photo.', ''].join('\r\n');
  const exp = exporter(gate, {
    label: 'Export photo pack', sig: () => JSON.stringify([ver, s, crop, marks, rot]),
    build: async () => {
      if (!photo) throw userError('Add a photo first.');
      if (!ready) throw userError('Place the markers on the head first, or select “The markers are right”.');
      const p = spec(), L = plan(), P = PAPERS.find(x => x.id === s.paper) || PAPERS[0]; if (!L) throw userError('These sizes do not fit on one sheet. Remove a size or pick larger paper.');
      const mk = makers(), nm = `${p.id}-${L.count}x-${P.id}`, files = [{ name: `print-sheet-${nm}.pdf`, blob: await sheetPdf(L, mk, s.cut, s.dpi, `${p.name} photos on ${P.t}`) }];
      files.push({ name: `print-sheet-${nm}-${s.dpi}dpi.jpg`, blob: await jpegWithDpi(await sheetCanvas(L, mk, s.cut, s.dpi), s.dpi, .96) });
      if (wantDigital()) { const d = await digitalFile(photo.canvas, crop, p, userKB()); files.push({ name: `online-photo-${p.id}-${d.w}x${d.h}.jpg`, blob: d.blob }); }
      files.push({ name: 'how-to-print.txt', blob: new Blob([howTo(p, L, P)], { type: 'text/plain' }) });
      return { files: [{ name: `passport-photos-${nm}.zip`, blob: await zipBlob(files) }] };
    },
  });
  const packList = h('ul', { class: 'prh-pack' });
  const drawPack = () => packList.replaceChildren(...['Print sheet as a true-size PDF', `Print sheet as a ${s.dpi} dpi JPG`, wantDigital() ? 'Online photo file' : null, 'Printing notes'].filter(Boolean).map(t => h('li', {}, icon('check', 'sm'), t)));

  // ---------------------------------------------------------------- wiring
  function docChanged() { const p = spec(); if (!s.dpiSet) { s.dpi = p.dpi || 300; dpi.set(String(s.dpi)); } limit.set(userKB() || ''); drawRules(); reCrop(); refresh(); }
  let raf = 0;
  function refresh() {
    store.save(slug, s); exp.querySelector('.err-t').textContent = ''; if (raf) return;
    raf = requestAnimationFrame(() => {
      raf = 0; drawCrop(); confirm.hidden = ready;
      tip.textContent = `Drag the markers to ${spec().crown === 'hair' ? 'the top of the hair' : 'the top of the head (the skull, not the hairstyle)'}, the middle of each eye and the bottom of the chin, not the beard.`;
      drawAdvice(); drawSheet(); drawDigital(); drawPack();
    });
  }
  const step = (cls, el) => { el.classList.add(cls); return el; };
  const cropCard = h('section', { class: 'card panel bz-preview prh-c3', 'aria-label': 'Crop' }, h('h2', {}, 'Crop'), holder, board, verdict, gauge, tools);
  const exportCard = h('section', { class: 'card panel bz-preview prh-c7', 'aria-label': 'Export' }, h('h2', {}, 'Export'), packList, exp, h('p', { class: 'help prh-print' }, h('strong', {}, 'Print at 100%.'), ' Turn off “Fit to page” and any scaling, or the photos will come out the wrong size.'));
  container.replaceChildren(h('div', { class: 'bz-grid prh-grid' },
    h('div', { class: 'bz-form prh-col' },
      step('prh-c1', panel('Document', docSel.el, customBox, rules, h('p', { class: 'help' }, NOT_OFFERED))),
      step('prh-c2', panel('Photo', drop, cam, photoMsg, editor)), step('prh-c4', advicePanel),
      step('prh-c5', panel('Print sheet', sheetStage, sheetSum, h('div', { class: 'bz-2' }, paper.el, dpi.el), fillSeg.el, copies.el, extraBox, h('div', {}, addExtra), space.el, cut.el)),
      step('prh-c6', panel('Online application file', digText, digOn.el, limit.el, digOut))),
    h('div', { class: 'bz-side prh-col' }, cropCard, exportCard)));
  drawExtras(); limit.set(userKB() || ''); drawRules(); drawStage(); refresh();
}
