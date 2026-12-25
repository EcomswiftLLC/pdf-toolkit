// Add Text to Photo: a rich caption and text-layer editor. Photos stay in this browser; nothing is uploaded.
import { h, icon, announce, registerIcons } from '../../core.js';
import { store, canvasOf, toBlob, exporter, userError, fileSafe, readImage, dropzone } from './lib.js';
import { textarea, select, seg, check, range } from '../../ui.js';
import { btn, iconBtn, FONTS, faceOf, needFaceFor, line, trace, FALLBACK } from './collage-maker-shared.js';

registerIcons({
  petxAdd: '<path d="M12 5v14M5 12h14"/>',
  petxUndo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>',
  petxRedo: '<path d="m15 14 5-5-5-5"/><path d="M20 9H10a6 6 0 0 0 0 12h3"/>',
  petxDup: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/>',
});

const PREVIEW_MAX = 1000;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const short = t => { t = String(t || '').replace(/\s+/g, ' ').trim(); return t ? (t.length < 24 ? t : t.slice(0, 22) + '…') : '(empty text)'; };
const rid = () => 't' + Math.random().toString(36).slice(2, 8);
const swatch = (label, value, onInput) => {
  const inp = h('input', { type: 'color', value, style: 'width:36px;height:30px;border:1px solid #d9deea;border-radius:7px;padding:0;background:none;cursor:pointer' });
  inp.addEventListener('input', e => onInput(e.target.value));
  return h('label', { style: 'display:inline-flex;align-items:center;gap:8px;font-size:14px;font-weight:500;color:inherit' }, inp, h('span', {}, label));
};

const LAYER = (over = {}) => ({
  id: rid(), text: 'Your text', font: 'anton-400-normal.woff', size: 9, color: '#ffffff', align: 'center',
  lineHeight: 1.15, spacing: 0, opacity: 100, rotate: 0, x: 0.5, y: 0.5,
  strokeOn: false, strokeColor: '#000000', strokeW: 4,
  shadowOn: false, shadowColor: '#000000', shadowBlur: 10, shadowX: 3, shadowY: 4,
  boxOn: false, boxColor: '#111111', boxPad: 18, boxRadius: 12, ...over,
});
const PRESETS = {
  Meme: { font: 'anton-400-normal.woff', color: '#ffffff', align: 'center', size: 11, text: 'TOP TEXT', strokeOn: true, strokeColor: '#000000', strokeW: 7 },
  Quote: { font: 'cormorant-garamond-600-normal.woff', color: '#ffffff', align: 'center', size: 7, lineHeight: 1.3, text: 'An elegant line', shadowOn: true, shadowColor: '#000000', shadowBlur: 14 },
  Label: { font: 'jost-500-normal.woff', color: '#ffffff', align: 'center', size: 6, text: 'Label', boxOn: true, boxColor: '#111111', boxPad: 20, boxRadius: 14 },
  Headline: { font: 'archivo-black-400-normal.woff', color: '#ffffff', align: 'center', size: 13, text: 'HEADLINE', shadowOn: true, shadowColor: '#000000', shadowBlur: 10 },
};
const DEFAULT = () => ({ layers: [LAYER()], sel: null, format: 'png' });

const mctxC = canvasOf(8, 8);
const measure = () => mctxC.getContext('2d');
function unitOf(file, ch, weight = 600) {
  const l = JOINED.test(ch) ? null : line(file, ch, weight); if (l) return l;
  const g = measure(); g.font = `${weight} 100px ${FALLBACK}`; const m = g.measureText(ch);
  return { text: ch, w: m.width / 100, cmds: null, weight, asc: 0.95, desc: 0.28 };
}
// Letters are placed one by one, except where a script joins or reorders them (Arabic, Hebrew, Hindi, Thai and others): there the whole line is drawn at once.
const JOINED = /[\u0590-\u08FF\u0900-\u0DFF\u0E00-\u0EFF\u1000-\u109F\u1780-\u17FF\uFB1D-\uFDFF\uFE70-\uFEFC]/;
const pieces = str => (JOINED.test(str) ? [str] : typeof Intl !== 'undefined' && Intl.Segmenter ? [...new Intl.Segmenter().segment(str)].map(x => x.segment) : [...str]);
function roundRect(g, x, y, w, hh, r) {
  r = Math.max(0, Math.min(r, w / 2, hh / 2)); g.beginPath(); g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + hh, r); g.arcTo(x + w, y + hh, x, y + hh, r);
  g.arcTo(x, y + hh, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}
function drawUnit(g, u, x, y, size, L, strokePx) { // with strokePx only the outline is drawn, otherwise only the fill
  g.save(); g.translate(x, y);
  if (u.cmds) {
    g.scale(size, size); trace(g, u.cmds);
    if (strokePx) { g.lineJoin = 'round'; g.lineWidth = (strokePx * 2) / size; g.strokeStyle = L.strokeColor; g.stroke(); }
    else { g.fillStyle = L.color; g.fill(); }
  } else {
    g.font = `${u.weight || 600} ${size}px ${FALLBACK}`; g.textBaseline = 'alphabetic'; g.textAlign = 'left';
    if (strokePx) { g.lineJoin = 'round'; g.lineWidth = strokePx * 2; g.strokeStyle = L.strokeColor; g.strokeText(u.text, 0, 0); }
    else { g.fillStyle = L.color; g.fillText(u.text, 0, 0); }
  }
  g.restore();
}
function blockCanvas(L, fontPx) {
  const file = L.font, face = faceOf(file);
  const asc = face ? face.ot.ascender / face.em : 0.8, desc = face ? -face.ot.descender / face.em : 0.22;
  const spacingPx = (L.spacing / 100) * fontPx, lineStep = L.lineHeight * fontPx;
  const lines = String(L.text || '').split('\n');
  const laid = lines.map(str => { const us = pieces(str).map(ch => unitOf(file, ch)); const w = us.reduce((a, u) => a + u.w * fontPx, 0) + spacingPx * Math.max(0, us.length - 1); return { us, w }; });
  const blockW = Math.max(1, ...laid.map(l => l.w));
  const blockH = (lines.length - 1) * lineStep + (asc + desc) * fontPx;
  const strokePx = L.strokeOn ? (L.strokeW / 100) * fontPx : 0;
  const boxPad = L.boxOn ? (L.boxPad / 100) * fontPx : 0;
  const margin = Math.ceil(boxPad + strokePx + 4);
  const cw = Math.max(1, Math.ceil(blockW + 2 * margin)), ch = Math.max(1, Math.ceil(blockH + 2 * margin));
  const c = canvasOf(cw, ch), g = c.getContext('2d');
  if (L.boxOn) { roundRect(g, margin - boxPad, margin - boxPad, blockW + 2 * boxPad, blockH + 2 * boxPad, (L.boxRadius / 100) * fontPx); g.fillStyle = L.boxColor; g.fill(); }
  const topBaseline = margin + asc * fontPx;
  // every outline first, then every letter, so an outline never covers the letter next to it
  for (const pass of strokePx ? [strokePx, 0] : [0]) laid.forEach((ln, i) => {
    const y = topBaseline + i * lineStep; let x = margin;
    if (L.align === 'center') x = margin + (blockW - ln.w) / 2; else if (L.align === 'right') x = margin + (blockW - ln.w);
    for (const u of ln.us) { drawUnit(g, u, x, y, fontPx, L, pass); x += u.w * fontPx + spacingPx; }
  });
  return { c, cw, ch };
}

export function mountText(container, { slug, gate }) {
  let s = store.load(slug, DEFAULT());
  if (!Array.isArray(s.layers) || !s.layers.length) s = DEFAULT();
  if (!s.sel || !s.layers.some(l => l.id === s.sel)) s.sel = s.layers[0].id;
  let src = null, origName = 'photo', imgKey = 0, raf = 0, loading = false;
  const boxes = {};

  const prev = canvasOf(10, 10); prev.className = 'bz-canvas'; prev.setAttribute('role', 'img');
  const over = h('div', { class: 'pe-over' });
  const wrap = h('div', { class: 'pe-canvaswrap' }, prev, over);
  const stage = h('div', { class: 'pe-stage' }, h('p', { class: 'help' }, 'Add a photo to begin.'));
  const controls = h('div', { style: 'display:flex;flex-direction:column;gap:14px' });
  const status = h('p', { class: 'bz-sum', role: 'status' });

  // ---- history: one step per pause in editing, kept for this visit only
  let past = [JSON.stringify(s)], ahead = [], undoBtn = null, redoBtn = null;
  const same = (a, b) => { const x = JSON.parse(a), y = JSON.parse(b); return JSON.stringify(x.layers) === JSON.stringify(y.layers); };
  const histUi = () => { if (undoBtn) { undoBtn.disabled = past.length < 2; redoBtn.disabled = !ahead.length; } };
  const commit = () => { const n = JSON.stringify(s); if (!same(n, past[past.length - 1])) { past.push(n); if (past.length > 80) past.shift(); ahead = []; } histUi(); };
  const restore = (j, msg) => { const f = s.format; s = { ...JSON.parse(j), format: f }; ensureFonts(); renderControls(); draw(); announce(msg); };
  const undo = () => { clearTimeout(st); commit(); if (past.length < 2) return; ahead.push(past.pop()); restore(past[past.length - 1], 'Undone.'); };
  const redo = () => { if (!ahead.length) return; const j = ahead.pop(); past.push(j); restore(j, 'Redone.'); };
  let st = 0; const save = () => { clearTimeout(st); st = setTimeout(() => { store.save(slug, s); commit(); }, 350); };
  const draw = () => { if (src) raf ||= requestAnimationFrame(paint); };
  const sel = () => s.layers.find(l => l.id === s.sel) || null;

  function paint() {
    raf = 0; if (!src) return;
    const W = Math.min(src.width, PREVIEW_MAX), H = Math.max(1, Math.round(W * src.height / src.width));
    if (prev.width !== W || prev.height !== H) { prev.width = W; prev.height = H; }
    const g = prev.getContext('2d'); g.clearRect(0, 0, W, H); g.drawImage(src, 0, 0, W, H);
    for (const L of s.layers) boxes[L.id] = drawLayer(g, L, W, H);
    prev.setAttribute('aria-label', `Your photo with ${s.layers.length} text ${s.layers.length === 1 ? 'layer' : 'layers'}`);
    syncOverlay(); save();
  }
  function drawLayer(g, L, W, H) {
    const fontPx = Math.max(1, (L.size / 100) * Math.min(W, H));
    const { c, cw, ch } = blockCanvas(L, fontPx), cx = L.x * W, cy = L.y * H;
    g.save(); g.translate(cx, cy); g.rotate(L.rotate * Math.PI / 180); g.globalAlpha = clamp(L.opacity / 100, 0, 1);
    if (L.shadowOn) { g.shadowColor = L.shadowColor; g.shadowBlur = (L.shadowBlur / 100) * fontPx; g.shadowOffsetX = (L.shadowX / 100) * fontPx; g.shadowOffsetY = (L.shadowY / 100) * fontPx; }
    g.drawImage(c, -cw / 2, -ch / 2); g.restore();
    return { cx, cy, cw, ch };
  }
  const ensureFonts = () => { const seen = new Set(); for (const L of s.layers) { if (seen.has(L.font)) continue; seen.add(L.font); needFaceFor(L.font, [L.text || '']).then(draw, draw); } };

  // ---- draggable text handles over the canvas
  function syncOverlay() {
    const ids = s.layers.map(l => l.id);
    [...over.children].forEach(k => { if (!ids.includes(k.dataset.id)) k.remove(); });
    s.layers.forEach((L, i) => {
      let e = [...over.children].find(k => k.dataset.id === L.id);
      if (!e) { e = makeHandle(L.id); over.append(e); }
      const b = boxes[L.id]; if (!b) return;
      e.style.left = (b.cx - b.cw / 2) / prev.width * 100 + '%'; e.style.top = (b.cy - b.ch / 2) / prev.height * 100 + '%';
      e.style.width = b.cw / prev.width * 100 + '%'; e.style.height = b.ch / prev.height * 100 + '%';
      e.classList.toggle('on', L.id === s.sel); e.setAttribute('aria-pressed', String(L.id === s.sel));
      e.setAttribute('aria-label', `Text layer ${i + 1}: ${short(L.text)}. Drag or press the arrow keys to move it.`);
    });
  }
  function makeHandle(id) {
    const e = h('button', { type: 'button', class: 'pe-layer', 'data-id': id, style: 'touch-action:none;min-width:16px;min-height:16px' });
    let from = null;
    e.addEventListener('pointerdown', ev => { if (ev.button) return; pick(id); from = { x: ev.clientX, y: ev.clientY }; try { e.setPointerCapture(ev.pointerId); } catch (x) {} });
    e.addEventListener('pointermove', ev => { if (!from) return; const r = over.getBoundingClientRect(), L = s.layers.find(l => l.id === id); if (!L) return; L.x = clamp(L.x + (ev.clientX - from.x) / r.width, 0, 1); L.y = clamp(L.y + (ev.clientY - from.y) / r.height, 0, 1); from = { x: ev.clientX, y: ev.clientY }; paint(); });
    const end = () => { if (from) { from = null; save(); } };
    e.addEventListener('pointerup', end); e.addEventListener('pointercancel', end);
    e.addEventListener('click', () => pick(id));
    e.addEventListener('keydown', ev => {
      const L = s.layers.find(l => l.id === id); if (!L) return; const step = ev.shiftKey ? 0.05 : 0.01;
      const d = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[ev.key];
      if (!d) return; ev.preventDefault(); pick(id); L.x = clamp(L.x + d[0], 0, 1); L.y = clamp(L.y + d[1], 0, 1); paint(); announce('Text moved.');
    });
    return e;
  }
  const pick = id => { if (s.sel === id) return; s.sel = id; renderControls(); syncOverlay(); save(); };

  // ---- layer actions
  const addLayer = (over2, msg) => {
    // untouched starter text is replaced; otherwise the new layer goes to a free height so nothing lands on top of it
    if (s.layers.length === 1 && s.layers[0].text === 'Your text' && over2.text) s.layers = [];
    const y = [0.5, 0.2, 0.8, 0.35, 0.65].find(v => !s.layers.some(l => Math.abs(l.y - v) < 0.12)) ?? 0.5;
    const L = LAYER({ y, ...over2 }); s.layers.push(L); s.sel = L.id; ensureFonts(); renderControls(); draw(); announce(msg || 'Text layer added.'); };
  const duplicate = () => { const L = sel(); if (!L) return; const c = { ...L, id: rid(), x: clamp(L.x + 0.03, 0, 1), y: clamp(L.y + 0.03, 0, 1) }; s.layers.push(c); s.sel = c.id; renderControls(); draw(); announce('Layer duplicated.'); };
  const removeLayer = id => { s.layers = s.layers.filter(x => x.id !== id); if (!s.layers.length) s.layers = [LAYER()]; if (!s.layers.some(l => l.id === s.sel)) s.sel = s.layers[s.layers.length - 1].id; renderControls(); draw(); announce('Layer removed.'); };
  const moveLayer = dir => { const i = s.layers.findIndex(l => l.id === s.sel), j = i + dir; if (i < 0 || j < 0 || j >= s.layers.length) return; [s.layers[i], s.layers[j]] = [s.layers[j], s.layers[i]]; renderControls(); draw(); announce(dir > 0 ? 'Brought forward.' : 'Sent back.'); };

  // ---- controls
  const changed = () => draw();
  const rg = (label, min, max, step, get, set, fmt) => range({ label, min, max, step, value: get(), format: fmt, onInput: v => { set(v); changed(); } }).el;

  function layersCard() {
    const list = h('ul', { class: 'pe-layerlist', style: 'margin-top:10px' }, s.layers.map((x, i) => h('li', { class: 'pe-layeritem' + (x.id === s.sel ? ' on' : '') },
      h('button', { type: 'button', class: 'pe-grip', 'aria-pressed': String(x.id === s.sel), onclick: () => pick(x.id) }, short(x.text) || 'Empty text'),
      iconBtn(`Remove text layer ${i + 1}`, 'trash', () => removeLayer(x.id)))).reverse()); // front layer first
    undoBtn = iconBtn('Undo', 'petxUndo', undo); redoBtn = iconBtn('Redo', 'petxRedo', redo); histUi();
    const bar = h('div', { class: 'pe-tools', style: 'margin-top:10px' },
      btn('Add text', 'petxAdd', () => addLayer({})), iconBtn('Duplicate selected layer', 'petxDup', duplicate),
      iconBtn('Bring selected layer forward', 'up', () => moveLayer(1)), iconBtn('Send selected layer back', 'down', () => moveLayer(-1)), undoBtn, redoBtn);
    const presets = h('div', { class: 'pe-presets', style: 'margin-top:10px' }, Object.keys(PRESETS).map(k => h('button', { type: 'button', class: 'pe-preset', onclick: () => addLayer(PRESETS[k], `${k} text added.`) }, k)));
    return h('section', { class: 'card' }, h('h3', {}, 'Text layers'), list, bar, h('p', { class: 'help', style: 'margin-top:8px' }, 'Or add a ready-made style and change the words.'), presets);
  }
  function editCard() {
    const L = sel(); if (!L) return h('section', { class: 'card' }, h('p', { class: 'help' }, 'Add a text layer to begin.'));
    const effect = (title, on, setOn, body) => h('div', { class: 'pe-effect', role: 'group', 'aria-label': title },
      check({ label: title, value: on(), onInput: v => { setOn(v); renderControls(); changed(); } }).el, ...(on() ? body() : []));
    return h('section', { class: 'card', style: 'display:flex;flex-direction:column;gap:12px' },
      h('h3', {}, 'Edit selected text'),
      textarea({ label: 'Text', rows: 3, value: L.text, maxlength: 300, onInput: v => { L.text = v; changed(); } }).el,
      h('div', { class: 'bz-2' },
        select({ label: 'Font', value: L.font, choices: FONTS, onInput: v => { L.font = v; needFaceFor(v, [L.text || '']).then(draw, draw); } }).el,
        select({ label: 'Alignment', value: L.align, choices: [{ v: 'left', t: 'Left' }, { v: 'center', t: 'Center' }, { v: 'right', t: 'Right' }], onInput: v => { L.align = v; changed(); } }).el),
      swatch('Text color', L.color, v => { L.color = v; changed(); }),
      h('div', { class: 'bz-2' }, rg('Size', 2, 40, 0.5, () => L.size, v => { L.size = v; }), rg('Rotation', -180, 180, 1, () => L.rotate, v => { L.rotate = v; }, v => v + '°')),
      h('div', { class: 'bz-2' }, rg('Line height', 0.8, 2.2, 0.05, () => L.lineHeight, v => { L.lineHeight = v; }), rg('Letter spacing', -10, 50, 1, () => L.spacing, v => { L.spacing = v; })),
      h('div', { class: 'bz-2' }, rg('Opacity', 10, 100, 1, () => L.opacity, v => { L.opacity = v; }, v => v + '%'), rg('Left to right', 0, 100, 1, () => Math.round(L.x * 100), v => { L.x = v / 100; }, v => v + '%')),
      rg('Top to bottom', 0, 100, 1, () => Math.round(L.y * 100), v => { L.y = v / 100; }, v => v + '%'),
      effect('Outline', () => L.strokeOn, v => { L.strokeOn = v; }, () => [h('div', { class: 'bz-2', style: 'margin-top:8px' }, rg('Outline width', 0, 20, 0.5, () => L.strokeW, v => { L.strokeW = v; }), h('div', { style: 'align-self:end' }, swatch('Outline color', L.strokeColor, v => { L.strokeColor = v; changed(); })))]),
      effect('Drop shadow', () => L.shadowOn, v => { L.shadowOn = v; }, () => [h('div', { class: 'bz-2', style: 'margin-top:8px' }, rg('Blur', 0, 40, 1, () => L.shadowBlur, v => { L.shadowBlur = v; }), h('div', { style: 'align-self:end' }, swatch('Shadow color', L.shadowColor, v => { L.shadowColor = v; changed(); }))), h('div', { class: 'bz-2' }, rg('Shadow across', -30, 30, 1, () => L.shadowX, v => { L.shadowX = v; }), rg('Shadow down', -30, 30, 1, () => L.shadowY, v => { L.shadowY = v; }))]),
      effect('Highlight box', () => L.boxOn, v => { L.boxOn = v; }, () => [h('div', { class: 'bz-2', style: 'margin-top:8px' }, rg('Padding', 0, 60, 1, () => L.boxPad, v => { L.boxPad = v; }), rg('Corner radius', 0, 60, 1, () => L.boxRadius, v => { L.boxRadius = v; })), h('div', { style: 'margin-top:8px' }, swatch('Box color', L.boxColor, v => { L.boxColor = v; changed(); }))]));
  }
  function renderControls() { controls.replaceChildren(...(src ? [layersCard(), editCard()] : [h('section', { class: 'card' }, h('p', { class: 'help' }, 'Add a photo, then add and style text layers.'))])); }

  // ---- upload
  async function onFiles(files) {
    if (loading || !files.length) return; loading = true; status.textContent = 'Opening your photo…';
    try { src = await readImage(files[0]); origName = files[0].name || 'photo'; imgKey++; stage.replaceChildren(wrap); drop.classList.add('pe-mini'); drop.querySelector('.bz-drop-t').textContent = 'Use another photo'; ensureFonts(); renderControls(); draw(); status.textContent = 'Photo added.'; announce('Photo added.'); }
    catch (e) { status.textContent = e && e.user ? e.message : 'That image could not be opened.'; announce(status.textContent); }
    finally { loading = false; }
  }
  const drop = dropzone({ title: 'Add or change a photo', hint: 'JPG, PNG or WebP. It stays on your device and is never uploaded.', onFiles, button: 'Choose photo' });

  // ---- export (free: gate is null, so the file saves directly, no paywall)
  const build = exporter(null, {
    label: 'Download photo',
    sig: () => JSON.stringify({ k: imgKey, f: s.format, layers: s.layers }),
    build: async () => {
      if (!src) throw userError('Add a photo first.');
      const fonts = [...new Set(s.layers.map(l => l.font))];
      try { await Promise.all(fonts.map(f => needFaceFor(f, s.layers.map(l => l.text || '')))); } catch (e) { /* device font renders instead */ }
      const W = src.width, H = src.height, c = canvasOf(W, H), g = c.getContext('2d');
      g.drawImage(src, 0, 0, W, H); for (const L of s.layers) drawLayer(g, L, W, H);
      const jpg = s.format === 'jpg', base = fileSafe(origName.replace(/\.[^.]+$/, '')) || 'photo';
      if (jpg) { g.globalCompositeOperation = 'destination-over'; g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, H); }
      return { files: [{ name: `${base}-text.${jpg ? 'jpg' : 'png'}`, blob: await toBlob(c, jpg ? 'image/jpeg' : 'image/png', 0.95) }] };
    },
  });
  const exportCard = h('section', { class: 'card', 'aria-label': 'Save your photo', style: 'display:flex;flex-direction:column;gap:12px' },
    h('h3', {}, 'Save'),
    seg({ label: 'File type', value: s.format, choices: [{ v: 'png', t: 'PNG' }, { v: 'jpg', t: 'JPG' }], onInput: v => { s.format = v; save(); } }).el,
    build, h('p', { class: 'help' }, 'The full-resolution photo is built in your browser. Nothing is uploaded.'));

  const colA = h('div', { style: 'display:flex;flex-direction:column;gap:14px;min-width:0' }, drop, stage, status);
  const colB = h('div', { style: 'display:flex;flex-direction:column;gap:14px;min-width:0' }, controls, exportCard);
  container.replaceChildren(h('div', { class: 'pe-wrap pe-split' }, colA, colB));
  renderControls(); ensureFonts();
}
