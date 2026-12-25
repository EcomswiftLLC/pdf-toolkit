// Social Media Image Resizer: one photo, resized to every platform size you pick, in a single step. Pick one for a single file, or several for a ZIP. The photo stays on your device.
import { h, icon, announce, registerIcons } from '../../core.js';
import { store, canvasOf, toBlob, exporter, userError, fileSafe, readImage, dropzone, zipBlob } from './lib.js';
import { field, select, seg, check } from '../../ui.js';
import { btn, color, iconBtn, withDpi } from './collage-maker-shared.js';

registerIcons({
  peszTarget: '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M9 4v16M15 4v16M4 9h16M4 15h16"/>',
  peszFocus: '<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3"/>',
});

// Target sizes grouped by platform. w x h in pixels; A4 carries a print resolution.
const GROUPS = [
  ['Instagram', [['Post', 1080, 1080], ['Portrait', 1080, 1350], ['Story / Reel', 1080, 1920], ['Profile', 320, 320]]],
  ['Facebook', [['Post', 1200, 630], ['Story', 1080, 1920], ['Cover', 851, 315], ['Profile', 170, 170]]],
  ['X / Twitter', [['Post', 1600, 900], ['Header', 1500, 500]]],
  ['LinkedIn', [['Post', 1200, 627], ['Cover', 1584, 396]]],
  ['Pinterest', [['Pin', 1000, 1500]]],
  ['YouTube', [['Thumbnail', 1280, 720], ['Channel art', 2560, 1440]]],
  ['TikTok', [['Video', 1080, 1920]]],
  ['Web / print', [['Full HD', 1920, 1080], ['Square', 2000, 2000], ['A4 portrait', 2480, 3508, 300]]],
];
const PRESETS = GROUPS.flatMap(([group, list]) => list.map(([label, w, hh, dpi]) => ({ key: fileSafe(group + '-' + label).toLowerCase(), group, label, w, h: hh, dpi: dpi || 0 })));
const byKey = k => PRESETS.find(p => p.key === k);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const BLANK = () => ({ picks: ['instagram-post'], highlight: 'instagram-post', fit: 'crop', bgColor: '#ffffff', fx: 0.5, fy: 0.5, format: 'jpg', cw: 1080, ch: 1080 });

// Soft blurred fill that works in every browser (Safari has no canvas ctx.filter): shrink the photo to a
// thumbnail, blur the thumbnail's pixels, then draw it back up.
function blurFill(g, src, w, hh) {
  const k = 72 / Math.max(w, hh), sw = Math.max(2, Math.round(w * k)), sh = Math.max(2, Math.round(hh * k));
  const small = canvasOf(sw, sh), sg = small.getContext('2d');
  sg.imageSmoothingEnabled = true; sg.imageSmoothingQuality = 'high';
  const cs = Math.max(sw / src.width, sh / src.height), cw = src.width * cs, ch = src.height * cs;
  sg.drawImage(src, (sw - cw) / 2, (sh - ch) / 2, cw, ch);
  const im = sg.getImageData(0, 0, sw, sh), R = 4;
  let a = Float32Array.from(im.data);
  const pass = (n, m, at) => { const b = new Float32Array(a.length); for (let y = 0; y < m; y++) for (let x = 0; x < n; x++) for (let c = 0; c < 4; c++) { let t = 0; for (let d = -R; d <= R; d++) t += a[at(clamp(x + d, 0, n - 1), y) + c]; b[at(x, y) + c] = t / (2 * R + 1); } a = b; };
  for (let i = 0; i < 3; i++) { pass(sw, sh, (x, y) => (y * sw + x) * 4); pass(sh, sw, (y, x) => (y * sw + x) * 4); }
  im.data.set(a); sg.putImageData(im, 0, 0);
  g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(small, 0, 0, w, hh);
}
// render the source into a w x h target with the chosen fit mode
function renderTarget(dest, src, s, w, hh) {
  dest.width = w; dest.height = hh;
  const g = dest.getContext('2d'); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  g.clearRect(0, 0, w, hh);
  if (s.fit === 'crop') {
    const scale = Math.max(w / src.width, hh / src.height), dw = src.width * scale, dh = src.height * scale;
    g.drawImage(src, clamp(s.fx * (w - dw), w - dw, 0), clamp(s.fy * (hh - dh), hh - dh, 0), dw, dh);
  } else {
    if (s.fit === 'blur') blurFill(g, src, w, hh);
    else { g.fillStyle = s.bgColor; g.fillRect(0, 0, w, hh); }
    const scale = Math.min(w / src.width, hh / src.height), dw = src.width * scale, dh = src.height * scale;
    g.drawImage(src, (w - dw) / 2, (hh - dh) / 2, dw, dh);
  }
}

export function mountResize(container, { slug, gate }) {
  const s = store.load(slug, BLANK());
  let src = null, imgId = 0;
  const save = () => store.save(slug, s);
  const customObj = () => ({ key: 'custom', group: 'Custom', label: 'size', w: clamp(Math.round(s.cw) || 1, 1, 6000), h: clamp(Math.round(s.ch) || 1, 1, 6000), dpi: 0 });
  const hi = () => (s.highlight === 'custom' ? customObj() : byKey(s.highlight) || byKey(s.picks[0]) || PRESETS[0]);
  const picked = () => s.picks.map(k => (k === 'custom' ? customObj() : byKey(k))).filter(Boolean);

  // ---- preview of the highlighted size, scaled to fit a box
  const prev = canvasOf(10, 10);
  prev.className = 'bz-canvas'; prev.setAttribute('role', 'img'); prev.tabIndex = 0;
  prev.style.cssText = 'max-height:58vh;touch-action:none';
  const stageBox = h('div', { class: 'pe-stage' }, prev);
  const sizeNote = h('p', { class: 'help', style: 'text-align:center;margin-top:10px' });
  const stage = h('div', {}, stageBox, sizeNote);
  const buf = canvasOf(10, 10); // full-size scratch, reused per render, never in the DOM

  function render() {
    if (!src) return;
    const p = hi();
    renderTarget(buf, src, s, p.w, p.h);
    const k = Math.min(1, 640 / Math.max(p.w, p.h));
    prev.width = Math.max(1, Math.round(p.w * k)); prev.height = Math.max(1, Math.round(p.h * k));
    prev.getContext('2d').drawImage(buf, 0, 0, prev.width, prev.height);
    prev.setAttribute('aria-label', `Preview: ${p.group} ${p.label}, ${p.w} by ${p.h} pixels${s.fit === 'crop' ? '. Drag to move the photo.' : ''}`);
    const n = picked().length;
    sizeNote.textContent = `${p.group} ${p.label}: ${p.w} × ${p.h} px. ${n} size${n === 1 ? '' : 's'} selected for export.`;
    save();
  }

  // ---- focal point drag (crop mode)
  let drag = null;
  // the photo follows the pointer; the part that can move is what the frame cuts off
  const panBy = (dx, dy) => {
    const p = hi(), r = prev.getBoundingClientRect(), k = p.w / r.width, scale = Math.max(p.w / src.width, p.h / src.height), ox = p.w - src.width * scale, oy = p.h - src.height * scale;
    if (ox < -0.5) s.fx = clamp(s.fx + dx * k / ox, 0, 1); if (oy < -0.5) s.fy = clamp(s.fy + dy * k / oy, 0, 1); render();
  };
  prev.addEventListener('pointerdown', e => { if (e.button || !src || s.fit !== 'crop') return; try { prev.setPointerCapture(e.pointerId); } catch (x) { /* ignore */ } drag = { x: e.clientX, y: e.clientY }; });
  prev.addEventListener('pointermove', e => { if (!drag) return; panBy(e.clientX - drag.x, e.clientY - drag.y); drag = { x: e.clientX, y: e.clientY }; });
  const endDrag = () => { drag = null; };
  prev.addEventListener('pointerup', endDrag); prev.addEventListener('pointercancel', endDrag);
  prev.addEventListener('keydown', e => {
    if (!src || s.fit !== 'crop') return; const step = e.shiftKey ? 0.1 : 0.03;
    const mv = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
    if (!mv) return; e.preventDefault(); s.fx = clamp(s.fx + mv[0], 0, 1); s.fy = clamp(s.fy + mv[1], 0, 1); render();
  });

  // ---- controls
  const bgBox = h('div', {});
  const drawBg = () => {
    bgBox.hidden = s.fit === 'blur';
    bgBox.replaceChildren(...(s.fit === 'color' ? [color({ label: 'Background color', value: s.bgColor, onInput: v => { s.bgColor = v; render(); } })]
      : s.fit === 'crop' ? [h('p', { class: 'help', style: 'margin:0 0 8px' }, 'Drag the preview, or use the arrow keys on it, to choose which part to keep.'),
        btn('Center the photo', null, () => { s.fx = 0.5; s.fy = 0.5; render(); })] : []));
    prev.style.cursor = s.fit === 'crop' ? 'grab' : 'default';
  };
  const controls = h('div', { class: 'lt-stack' });
  const sizeField = (label, key) => field({ label, type: 'number', min: 1, max: 6000, step: 1, inputmode: 'numeric', value: s[key], onInput: (v, f) => { const n = Math.round(Number(v)), ok = n >= 1 && n <= 6000; f.error(ok ? '' : 'Enter 1 to 6000.'); if (ok) { s[key] = n; if (s.highlight === 'custom') render(); } } }).el;
  const customBox = h('div', { hidden: !s.picks.includes('custom') },
    h('div', { class: 'bz-2' },
      sizeField('Custom width (px)', 'cw'),
      sizeField('Custom height (px)', 'ch')));

  function sizeButton(key, label, sub) {
    const on = () => s.picks.includes(key), high = () => s.highlight === key;
    const e = h('button', { type: 'button', class: 'pe-size' }, h('span', {}, label), sub ? h('small', {}, sub) : null);
    e._paint = () => { e.setAttribute('aria-pressed', String(on())); e.classList.toggle('on', high()); };
    e.addEventListener('click', () => {
      // first tap selects and shows a size; tapping the one already shown clears it
      if (!on()) { s.picks = [...s.picks, key]; s.highlight = key; }
      else if (!high()) s.highlight = key;
      else if (s.picks.length > 1) { s.picks = s.picks.filter(k => k !== key); s.highlight = s.picks[s.picks.length - 1]; } customBox.hidden = !s.picks.includes('custom');
      refreshButtons(); render();
    });
    return e;
  }
  let allButtons = [];
  const refreshButtons = () => allButtons.forEach(b => b._paint());

  function buildControls() {
    allButtons = [];
    const groups = GROUPS.map(([group, list]) => h('div', {},
      h('p', { style: 'font-weight:600;margin:0 0 6px;font-size:13px;color:#5c647f' }, group),
      h('div', { class: 'pe-sizes', role: 'group', 'aria-label': group }, list.map(([label, w, hh]) => {
        const b = sizeButton(fileSafe(group + '-' + label).toLowerCase(), label, `${w} × ${hh}`); allButtons.push(b); return b;
      }))));
    const customBtn = sizeButton('custom', 'Custom', 'up to 6000 px'); allButtons.push(customBtn);
    refreshButtons(); drawBg();
    controls.replaceChildren(
      seg({ label: 'Fit mode', value: s.fit, choices: [
        { v: 'crop', t: 'Crop to fill', d: 'Fills the frame and trims the edges.' },
        { v: 'color', t: 'Fit + color', d: 'Shows the whole photo on a color you pick.' },
        { v: 'blur', t: 'Fit + blur', d: 'Shows the whole photo on a blurred copy of it.' }], onInput: v => { s.fit = v; drawBg(); render(); } }).el,
      bgBox,
      h('hr', { style: 'border:none;border-top:1px solid #e6e9f2;width:100%;margin:0' }),
      h('h3', {}, 'Sizes to export'),
      h('p', { class: 'help', style: 'margin:0 0 10px' }, 'Tap a size to add it and see it. Tap the one in the preview again to remove it.'),
      ...groups, h('div', { class: 'pe-sizes' }, customBtn), customBox,
      h('hr', { style: 'border:none;border-top:1px solid #e6e9f2;width:100%;margin:0' }),
      select({ label: 'File type', value: s.format, choices: [{ v: 'jpg', t: 'JPG (smaller files)' }, { v: 'png', t: 'PNG (lossless)' }], onInput: v => { s.format = v; render(); } }).el,
    );
  }

  // ---- export (free: null gate saves straight to the device)
  const exp = exporter(gate, {
    label: 'Download sizes',
    sig: () => JSON.stringify({ ...s, imgId }),
    build: async () => {
      if (!src) throw userError('Add a photo first.');
      const list = picked(); if (!list.length) throw userError('Pick at least one size.');
      const ext = s.format === 'png' ? 'png' : 'jpg', type = s.format === 'png' ? 'image/png' : 'image/jpeg';
      const files = [];
      for (const p of list) {
        const c = canvasOf(p.w, p.h); renderTarget(c, src, s, p.w, p.h);
        if (ext === 'jpg') { const g = c.getContext('2d'); g.globalCompositeOperation = 'destination-over'; g.fillStyle = '#ffffff'; g.fillRect(0, 0, c.width, c.height); }
        let blob = await toBlob(c, type, 0.92); if (p.dpi) blob = await withDpi(blob, p.dpi);
        files.push({ name: fileSafe(`${p.group}-${p.label}-${p.w}x${p.h}`).toLowerCase() + '.' + ext, blob });
        c.width = c.height = 1; await new Promise(r => setTimeout(r));
      }
      announce(`${files.length} image${files.length === 1 ? '' : 's'} ready.`);
      if (files.length === 1) return { files };
      return { files: [{ name: 'social-image-sizes.zip', blob: await zipBlob(files) }] };
    },
  });

  // ---- upload and layout
  const rootEl = h('div', { class: 'pe-wrap' });
  const drop = dropzone({ title: 'Add a photo', hint: 'JPG, PNG or WebP. It stays on your device.', onFiles: files => take(files[0]), button: 'Choose photo' });
  const uploadCard = h('section', { class: 'card', 'aria-label': 'Add a photo' }, drop);
  const err = h('p', { class: 'err-t', role: 'alert' });

  async function take(file) {
    err.textContent = '';
    try { src = await readImage(file); imgId++; s.fx = 0.5; s.fy = 0.5; show(); announce('Photo added.'); }
    catch (e) { err.textContent = e && e.user ? e.message : 'That photo could not be opened.'; announce(err.textContent); }
  }
  function show() {
    buildControls();
    const replace = btn('Use another photo', 'upload', () => drop.querySelector('input').click());
    rootEl.className = 'pe-wrap pe-split';
    rootEl.replaceChildren(stage, h('section', { class: 'card', 'aria-label': 'Options' }, controls,
      h('div', { style: 'margin-top:16px' }, exp),
      h('p', { class: 'help', style: 'margin-top:10px' }, 'Your photo is never uploaded. Everything happens in this browser. Sizes are common current values, not official specs.'),
      h('div', { style: 'margin-top:10px' }, replace)));
    render();
  }

  rootEl.replaceChildren(uploadCard);
  container.replaceChildren(h('div', {}, err, rootEl));
}
