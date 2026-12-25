// Circle Crop & Profile Picture Maker: crop a photo to a circle, rounded square or square, add a ring and background, and save a profile picture at any size. The photo stays on your device.
import { h, announce, registerIcons } from '../../core.js';
import { store, canvasOf, toBlob, exporter, userError, fileSafe, readImage, dropzone } from './lib.js';
import { field, select, seg, check, range } from '../../ui.js';
import { btn, color, iconBtn } from './collage-maker-shared.js';

registerIcons({
  peccCenter: '<circle cx="12" cy="12" r="8"/><path d="M12 4v3M12 17v3M4 12h3M17 12h3"/><circle cx="12" cy="12" r="1.5"/>',
  peccZoomIn: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/><path d="M11 8v6M8 11h6"/>',
  peccZoomOut: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/><path d="M8 11h6"/>',
});

// Common profile-picture sizes, by platform, plus a custom size. These are typical current values, not official specs.
const PRESETS = [
  { v: 'u400', t: 'Universal', px: 400 }, { v: 'u800', t: 'Universal large', px: 800 },
  { v: 'wa500', t: 'WhatsApp', px: 500 }, { v: 'ig320', t: 'Instagram', px: 320 },
  { v: 'fb170', t: 'Facebook', px: 170 }, { v: 'li400', t: 'LinkedIn', px: 400 },
  { v: 'x400', t: 'X / Twitter', px: 400 }, { v: 'yt800', t: 'YouTube', px: 800 },
  { v: 'dc128', t: 'Discord', px: 128 }, { v: 'tt200', t: 'TikTok', px: 200 },
  { v: 'custom', t: 'Custom', px: 0 },
];
const PV = 440; // preview resolution; framing is a fraction, so it matches any output size
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const BLANK = () => ({
  shape: 'circle', radius: 28, zoom: 1, px: 0, py: 0,
  bg: 'transparent', c1: '#ffffff', c2: '#dbe4ff', angle: 135,
  ring: false, ringColor: '#ffffff', ringWidth: 10,
  padding: 0, size: 'u400', custom: 512, format: 'png',
});

function roundRectPath(g, x, y, side, r) {
  r = Math.min(r, side / 2);
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + side, y, x + side, y + side, r); g.arcTo(x + side, y + side, x, y + side, r);
  g.arcTo(x, y + side, x, y, r); g.arcTo(x, y, x + side, y, r);
  g.closePath();
}
function shapePath(g, x, y, side, s) {
  if (s.shape === 'circle') { g.beginPath(); g.arc(x + side / 2, y + side / 2, side / 2, 0, Math.PI * 2); g.closePath(); }
  else if (s.shape === 'rounded') roundRectPath(g, x, y, side, (s.radius / 100) * (side / 2));
  else { g.beginPath(); g.rect(x, y, side, side); g.closePath(); }
}
function fillBg(g, s, dim) {
  if (s.bg === 'color') { g.fillStyle = s.c1; g.fillRect(0, 0, dim, dim); }
  else if (s.bg === 'grad') {
    const a = s.angle * Math.PI / 180, r = dim / 2, gx = Math.cos(a) * r, gy = Math.sin(a) * r;
    const gr = g.createLinearGradient(r - gx, r - gy, r + gx, r + gy);
    gr.addColorStop(0, s.c1); gr.addColorStop(1, s.c2); g.fillStyle = gr; g.fillRect(0, 0, dim, dim);
  }
}
function coverDraw(g, src, x, y, side, z, px, py) {
  const scale = Math.max(side / src.width, side / src.height) * z;
  const dw = src.width * scale, dh = src.height * scale;
  const mx = (dw - side) / 2, my = (dh - side) / 2;
  g.drawImage(src, x + side / 2 - dw / 2 + px * mx, y + side / 2 - dh / 2 + py * my, dw, dh);
}
function paint(dest, src, s, dim) {
  const g = dest.getContext('2d');
  g.clearRect(0, 0, dim, dim); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  const pad = s.padding / 100 * dim / 2, inner = dim - 2 * pad, x0 = pad, y0 = pad;
  if (s.bg !== 'transparent') fillBg(g, s, dim);
  // with a ring, the photo stops halfway under it so no photo pixels show along the outer edge
  const tuck = s.ring && s.ringWidth > 0 ? s.ringWidth * (dim / 400) / 2 : 0;
  g.save(); shapePath(g, x0 + tuck, y0 + tuck, inner - 2 * tuck, s); g.clip(); coverDraw(g, src, x0, y0, inner, s.zoom, s.px, s.py); g.restore();
  if (s.ring && s.ringWidth > 0) {
    // stroke the shape itself at double width, clipped to the shape: the ring always meets the edge exactly
    g.save(); shapePath(g, x0, y0, inner, s); g.clip();
    g.lineWidth = 2 * s.ringWidth * (dim / 400); g.strokeStyle = s.ringColor;
    shapePath(g, x0, y0, inner, s); g.stroke(); g.restore();
  }
}

export function mountCircle(container, { slug, gate }) {
  const s = store.load(slug, BLANK());
  let src = null, imgId = 0;
  const save = () => store.save(slug, s);
  const outSize = () => (s.size === 'custom' ? clamp(Math.round(s.custom) || 400, 32, 4096) : PRESETS.find(p => p.v === s.size).px);

  // ---- preview stage (never holds a full-size canvas)
  const prev = canvasOf(PV, PV);
  prev.className = 'bz-canvas'; prev.setAttribute('role', 'img'); prev.tabIndex = 0;
  prev.setAttribute('aria-label', 'Crop preview. Drag to move the photo; use the scroll wheel or arrow keys to adjust.');
  prev.style.cssText = 'touch-action:none;cursor:grab';
  const stageBox = h('div', { class: 'pe-stage is-alpha' }, prev);
  const sizeNote = h('p', { class: 'help', style: 'text-align:center;margin-top:10px' });
  const stage = h('div', {}, stageBox, sizeNote);

  const render = () => { if (!src) return; paint(prev, src, s, PV); const d = outSize(); sizeNote.textContent = `Output: ${d} × ${d} px, ${s.format.toUpperCase()}.`; save(); };

  // ---- pan and zoom on the preview
  function panBy(dxp, dyp) {
    const pad = s.padding / 100 * PV / 2, inner = PV - 2 * pad;
    const scale = Math.max(inner / src.width, inner / src.height) * s.zoom;
    const mx = (src.width * scale - inner) / 2, my = (src.height * scale - inner) / 2;
    if (mx > 0.5) s.px = clamp(s.px + dxp / mx, -1, 1);
    if (my > 0.5) s.py = clamp(s.py + dyp / my, -1, 1);
    render();
  }
  let drag = null;
  prev.addEventListener('pointerdown', e => { if (e.button || !src) return; try { prev.setPointerCapture(e.pointerId); } catch (x) { /* ignore */ } drag = { x: e.clientX, y: e.clientY }; });
  prev.addEventListener('pointermove', e => { if (!drag) return; const r = prev.getBoundingClientRect(), k = PV / r.width; panBy((e.clientX - drag.x) * k, (e.clientY - drag.y) * k); drag.x = e.clientX; drag.y = e.clientY; });
  const endDrag = () => { drag = null; };
  prev.addEventListener('pointerup', endDrag); prev.addEventListener('pointercancel', endDrag);
  prev.addEventListener('wheel', e => { if (!src) return; e.preventDefault(); setZoom(s.zoom * Math.exp(-e.deltaY * 0.0015)); }, { passive: false });
  prev.addEventListener('keydown', e => {
    if (!src) return; const step = e.shiftKey ? 24 : 8;
    const mv = { ArrowLeft: [step, 0], ArrowRight: [-step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] }[e.key];
    if (mv) { e.preventDefault(); panBy(...mv); } else if (e.key === '+' || e.key === '=') { e.preventDefault(); setZoom(s.zoom * 1.1); } else if (e.key === '-') { e.preventDefault(); setZoom(s.zoom / 1.1); }
  });

  // ---- controls
  let zoomCtl = null;
  const setZoom = z => { s.zoom = clamp(z, 1, 5); if (zoomCtl) zoomCtl.set(Math.round(s.zoom * 100)); render(); };
  const controls = h('div', { class: 'lt-stack' });
  const radiusBox = h('div', {}), bgBox = h('div', {}), ringBox = h('div', {});
  const drawRadius = () => radiusBox.replaceChildren(s.shape === 'rounded' ? range({ label: 'Corner rounding', min: 0, max: 100, step: 2, value: s.radius, format: v => v + '%', onInput: v => { s.radius = v; render(); } }).el : h('span'));
  function drawBg() {
    const k = [];
    if (s.bg === 'color') k.push(color({ label: 'Background color', value: s.c1, onInput: v => { s.c1 = v; render(); } }));
    if (s.bg === 'grad') {
      k.push(h('div', { class: 'bz-2' }, color({ label: 'From', value: s.c1, onInput: v => { s.c1 = v; render(); } }), color({ label: 'To', value: s.c2, onInput: v => { s.c2 = v; render(); } })));
      k.push(range({ label: 'Gradient angle', min: 0, max: 360, step: 5, value: s.angle, format: v => v + '°', onInput: v => { s.angle = v; render(); } }).el);
    }
    if (s.bg === 'transparent') k.push(h('p', { class: 'help' }, 'The PNG keeps the transparent corners. A JPG fills them with white.'));
    bgBox.replaceChildren(...k);
  }
  const drawRing = () => ringBox.replaceChildren(...(s.ring ? [h('div', { class: 'bz-2' },
    color({ label: 'Ring color', value: s.ringColor, onInput: v => { s.ringColor = v; render(); } }),
    range({ label: 'Ring width', min: 1, max: 40, step: 1, value: s.ringWidth, onInput: v => { s.ringWidth = v; render(); } }).el)] : []));

  function sizeGrid() {
    const customBox = h('div', { hidden: s.size !== 'custom' }, field({ label: 'Custom size (px)', type: 'number', min: 32, max: 4096, step: 1, inputmode: 'numeric', value: s.custom, help: 'From 32 to 4096.', onInput: (v, f) => { const n = Math.round(Number(v)), ok = n >= 32 && n <= 4096; f.error(ok ? '' : 'Enter 32 to 4096.'); if (ok) { s.custom = n; render(); } } }).el);
    const grid = h('div', { class: 'pe-sizes', role: 'group', 'aria-label': 'Output size' }, PRESETS.map(p =>
      h('button', { type: 'button', class: 'pe-size', 'aria-pressed': String(p.v === s.size), onclick: e => {
        s.size = p.v; grid.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', 'false')); e.currentTarget.setAttribute('aria-pressed', 'true');
        customBox.hidden = s.size !== 'custom'; render();
      } }, h('span', {}, p.t), h('small', {}, p.v === 'custom' ? '32 to 4096 px' : `${p.px} × ${p.px}`))));
    return h('div', {}, grid, customBox);
  }

  function buildControls() {
    zoomCtl = range({ label: 'Zoom', min: 100, max: 500, step: 5, value: Math.round(s.zoom * 100), format: v => v + '%', onInput: v => { s.zoom = v / 100; render(); } });
    const shape = seg({ label: 'Crop shape', value: s.shape, choices: [{ v: 'circle', t: 'Circle' }, { v: 'rounded', t: 'Rounded' }, { v: 'square', t: 'Square' }], onInput: v => { s.shape = v; drawRadius(); render(); } });
    drawRadius(); drawBg(); drawRing();
    controls.replaceChildren(
      shape.el, radiusBox, zoomCtl.el,
      h('div', { class: 'pe-tools' },
        iconBtn('Zoom in', 'peccZoomIn', () => setZoom(s.zoom * 1.15)),
        iconBtn('Zoom out', 'peccZoomOut', () => setZoom(s.zoom / 1.15)),
        iconBtn('Recenter', 'peccCenter', () => { s.px = 0; s.py = 0; s.zoom = 1; zoomCtl.set(100); render(); announce('View reset.'); })),
      h('hr', { style: 'border:none;border-top:1px solid #e6e9f2;width:100%;margin:0' }),
      seg({ label: 'Background', value: s.bg, choices: [{ v: 'transparent', t: 'Transparent' }, { v: 'color', t: 'Color' }, { v: 'grad', t: 'Gradient' }], onInput: v => { s.bg = v; drawBg(); render(); } }).el,
      bgBox,
      check({ label: 'Ring around the crop', value: s.ring, onInput: v => { s.ring = v; drawRing(); render(); } }).el,
      ringBox,
      range({ label: 'Outer padding', min: 0, max: 30, step: 1, value: s.padding, format: v => v + '%', onInput: v => { s.padding = v; render(); } }).el,
      h('hr', { style: 'border:none;border-top:1px solid #e6e9f2;width:100%;margin:0' }),
      h('h3', { style: 'margin:0 0 4px;font-size:15px' }, 'Output size'),
      sizeGrid(),
      select({ label: 'File type', value: s.format, choices: [{ v: 'png', t: 'PNG (keeps transparency)' }, { v: 'jpg', t: 'JPG (smaller, no transparency)' }], help: 'Use PNG for a circle or rounded shape on any background.', onInput: v => { s.format = v; render(); } }).el,
    );
  }

  // ---- export (free: null gate saves straight to the device)
  const exp = exporter(gate, {
    label: 'Download picture',
    sig: () => JSON.stringify({ ...s, imgId }),
    build: async () => {
      if (!src) throw userError('Add a photo first.');
      const dim = outSize(), c = canvasOf(dim, dim); paint(c, src, s, dim);
      let blob, ext;
      if (s.format === 'jpg') {
        const g = c.getContext('2d');
        if (s.bg === 'transparent') { g.globalCompositeOperation = 'destination-over'; g.fillStyle = '#ffffff'; g.fillRect(0, 0, dim, dim); }
        blob = await toBlob(c, 'image/jpeg', 0.95); ext = 'jpg';
      } else { blob = await toBlob(c, 'image/png'); ext = 'png'; }
      c.width = c.height = 1; announce('Picture ready.');
      return { files: [{ name: fileSafe(`profile-${s.shape}-${dim}x${dim}`) + '.' + ext, blob }] };
    },
  });

  // ---- upload and layout
  const root = h('div', { class: 'pe-wrap' });
  const drop = dropzone({ title: 'Add a photo', hint: 'JPG, PNG or WebP. It stays on your device.', onFiles: files => take(files[0]), button: 'Choose photo' });
  const uploadCard = h('section', { class: 'card', 'aria-label': 'Add a photo' }, drop);
  const err = h('p', { class: 'err-t', role: 'alert' });

  async function take(file) {
    err.textContent = '';
    try { src = await readImage(file); imgId++; s.px = 0; s.py = 0; s.zoom = 1; show(); announce('Photo added.'); }
    catch (e) { err.textContent = e && e.user ? e.message : 'That photo could not be opened.'; announce(err.textContent); }
  }
  function show() {
    buildControls();
    const replace = btn('Use another photo', 'upload', () => drop.querySelector('input').click());
    root.className = 'pe-wrap pe-split';
    root.replaceChildren(stage, h('section', { class: 'card', 'aria-label': 'Options' }, controls,
      h('div', { style: 'margin-top:16px' }, exp),
      h('p', { class: 'help', style: 'margin-top:10px' }, 'Your photo is never uploaded. Everything happens in this browser. Sizes are common current values, not official specs.'),
      h('div', { style: 'margin-top:10px' }, replace)));
    render();
  }

  root.replaceChildren(uploadCard);
  container.replaceChildren(h('div', {}, err, root));
}
