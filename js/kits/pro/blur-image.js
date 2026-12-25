// Blur Image: blur or pixelate a whole photo, chosen regions, or everything outside a sharp oval. Good for backgrounds and hiding faces, plates and personal data. Photos stay in this browser.
import { h, icon, announce, registerIcons } from '../../core.js';
import { store, canvasOf, toBlob, exporter, userError, fileSafe, readImage, dropzone } from './lib.js';
import { seg, range } from '../../ui.js';
import { btn } from './collage-maker-shared.js';

registerIcons({ peblClose: '<path d="M6 6l12 12M18 6 6 18"/>' });

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const EYEBROW = 'margin:0;font-size:16px;font-weight:600';
// Safari and older engines lack canvas ctx.filter; detect once and blur in JS instead so the tool still works there.
// Reading g.filter back proves nothing (an unsupported property just stores the text), so blur a real dot and look for spread.
const FILTER_OK = (() => { try { const a = canvasOf(9, 9), x = a.getContext('2d'); x.fillRect(4, 4, 1, 1); const g = canvasOf(9, 9).getContext('2d'); g.filter = 'blur(1px)'; g.drawImage(a, 0, 0); return g.getImageData(3, 4, 1, 1).data[3] > 0; } catch (e) { return false; } })();
function boxPass(data, w, hh, r, horiz) {
  const len = horiz ? w : hh, n = horiz ? hh : w, win = 2 * r + 1, stride = horiz ? 4 : w * 4, scratch = new Uint8ClampedArray(len * 4);
  for (let i = 0; i < n; i++) {
    const base = horiz ? i * w * 4 : i * 4;
    for (let k = 0; k < len; k++) { const c = base + k * stride, t = k * 4; scratch[t] = data[c]; scratch[t + 1] = data[c + 1]; scratch[t + 2] = data[c + 2]; scratch[t + 3] = data[c + 3]; }
    let sr = 0, sg = 0, sb = 0, sa = 0;
    for (let k = -r; k <= r; k++) { const kk = (k < 0 ? 0 : k >= len ? len - 1 : k) * 4; sr += scratch[kk]; sg += scratch[kk + 1]; sb += scratch[kk + 2]; sa += scratch[kk + 3]; }
    for (let k = 0; k < len; k++) {
      const o = base + k * stride; data[o] = sr / win; data[o + 1] = sg / win; data[o + 2] = sb / win; data[o + 3] = sa / win;
      const out = (k - r < 0 ? 0 : k - r) * 4, inp = (k + r + 1 >= len ? len - 1 : k + r + 1) * 4;
      sr += scratch[inp] - scratch[out]; sg += scratch[inp + 1] - scratch[out + 1]; sb += scratch[inp + 2] - scratch[out + 2]; sa += scratch[inp + 3] - scratch[out + 3];
    }
  }
}
function jsBlur(img, radius) { const r = Math.round(radius); if (r < 1) return; for (let p = 0; p < 3; p++) { boxPass(img.data, img.width, img.height, r, true); boxPass(img.data, img.width, img.height, r, false); } }

const BLANK = () => ({ mode: 'region', strength: 60, block: 40, regions: [], oval: { cx: 0.5, cy: 0.5, rx: 0.3, ry: 0.3 }, format: 'jpg' });

export function mountBlur(container, { slug, gate }) {
  let s = store.load(slug, BLANK());
  if (!Array.isArray(s.regions)) s.regions = [];
  if (!s.oval) s.oval = BLANK().oval;
  let orig = null, name = 'photo', pvSrc = null, raf = 0, imgId = 0;

  const blurPx = w => Math.max(2, s.strength / 100 * w * 0.06);
  function blurred(src, px) {
    // the picture is extended past its edges first: otherwise the blur fades out there and the sharp photo shows through
    const c = canvasOf(src.width, src.height), g = c.getContext('2d'), p = Math.ceil(px * 3), W = src.width, H = src.height;
    if (FILTER_OK) {
      const big = canvasOf(W + 2 * p, H + 2 * p), b = big.getContext('2d');
      b.drawImage(src, 0, 0, W, H, 0, 0, big.width, big.height);
      b.drawImage(src, 0, 0, W, 1, p, 0, W, p); b.drawImage(src, 0, H - 1, W, 1, p, H + p, W, p);
      b.drawImage(src, 0, 0, 1, H, 0, p, p, H); b.drawImage(src, W - 1, 0, 1, H, W + p, p, p, H);
      b.clearRect(p, p, W, H); b.drawImage(src, p, p);
      g.filter = `blur(${px}px)`; g.drawImage(big, -p, -p); g.filter = 'none'; big.width = big.height = 1;
    } else { g.drawImage(src, 0, 0); const img = g.getImageData(0, 0, W, H); jsBlur(img, px); g.putImageData(img, 0, 0); }
    return c;
  }
  function pixelateRegion(g, src, x, y, w, hh, outW) {
    const block = Math.max(2, Math.round(s.block / 100 * outW * 0.08)), sw = Math.max(1, Math.round(w / block)), sh = Math.max(1, Math.round(hh / block));
    const small = canvasOf(sw, sh), sg = small.getContext('2d'); sg.imageSmoothingEnabled = false; sg.drawImage(src, x, y, w, hh, 0, 0, sw, sh);
    g.save(); g.imageSmoothingEnabled = false; g.beginPath(); g.rect(x, y, w, hh); g.clip(); g.drawImage(small, 0, 0, sw, sh, x, y, w, hh); g.restore();
  }
  const rectPx = (r, w, hh) => ({ x: Math.round(clamp(Math.min(r.x, r.x + r.w)) * w), y: Math.round(clamp(Math.min(r.y, r.y + r.h)) * hh), w: Math.round(Math.abs(r.w) * w), h: Math.round(Math.abs(r.h) * hh) });
  function render(src) {
    const w = src.width, hh = src.height, out = canvasOf(w, hh), g = out.getContext('2d');
    // the sharp photo is never left underneath: in a see-through PNG it would show between the blurred pixels
    if (s.mode === 'all') { g.drawImage(blurred(src, blurPx(w)), 0, 0); return out; }
    if (s.mode === 'focus') {
      g.drawImage(blurred(src, blurPx(w)), 0, 0);
      const o = s.oval, cx = o.cx * w, cy = o.cy * hh, rx = Math.max(6, o.rx * w), ry = Math.max(6, o.ry * hh);
      const sharp = canvasOf(w, hh), sg = sharp.getContext('2d'); sg.drawImage(src, 0, 0);
      const feather = 0.25; sg.save(); sg.globalCompositeOperation = 'destination-in'; sg.translate(cx, cy); sg.scale(rx, ry);
      const rg = sg.createRadialGradient(0, 0, 0, 0, 0, 1); rg.addColorStop(Math.max(0, 1 - feather), 'rgba(0,0,0,1)'); rg.addColorStop(1, 'rgba(0,0,0,0)');
      sg.fillStyle = rg; sg.beginPath(); sg.arc(0, 0, 1, 0, 7); sg.fill(); sg.restore();
      g.drawImage(sharp, 0, 0); return out;
    }
    g.drawImage(src, 0, 0);
    const bl = s.mode === 'region' ? blurred(src, blurPx(w)) : null;
    for (const r of s.regions) { const p = rectPx(r, w, hh); if (p.w < 2 || p.h < 2) continue; g.clearRect(p.x, p.y, p.w, p.h); if (s.mode === 'pixelate') pixelateRegion(g, src, p.x, p.y, p.w, p.h, w); else { g.save(); g.beginPath(); g.rect(p.x, p.y, p.w, p.h); g.clip(); g.drawImage(bl, 0, 0); g.restore(); } }
    return out;
  }

  // ---- preview with pointer region drawing
  const view = h('canvas', { role: 'img', 'aria-label': 'Photo preview. Drag to cover an area.' });
  const overlay = h('div', { class: 'pe-over', style: 'pointer-events:none' });
  const wrap = h('div', { class: 'pe-canvaswrap', style: 'cursor:crosshair' }, view, overlay);
  const stage = h('div', { class: 'pe-stage' }, wrap);
  function boxEl(x, y, w, hh, extra = '') { return h('div', { class: 'pe-region', style: `left:${x * 100}%;top:${y * 100}%;width:${w * 100}%;height:${hh * 100}%;${extra}` }); }
  const norm = r => ({ x: Math.min(r.x, r.x + r.w), y: Math.min(r.y, r.y + r.h), w: Math.abs(r.w), h: Math.abs(r.h) });
  const boxes = []; // one handle per area, reused so a drag or keyboard focus is never lost
  function handle(i) {
    const grip = h('span', { class: 'pe-corner', 'aria-hidden': 'true' });
    const e = h('button', { type: 'button', class: 'pe-region', style: 'pointer-events:auto;touch-action:none;cursor:move;padding:0' }, grip);
    let from = null;
    e.addEventListener('pointerdown', ev => { if (ev.button) return; ev.preventDefault(); e.focus(); e.setPointerCapture(ev.pointerId); from = { x: ev.clientX, y: ev.clientY, size: ev.target === grip, r: { ...s.regions[i] } }; });
    e.addEventListener('pointermove', ev => {
      if (!from) return; const q = view.getBoundingClientRect(), dx = (ev.clientX - from.x) / q.width, dy = (ev.clientY - from.y) / q.height, r = s.regions[i], o = from.r;
      if (from.size) { r.w = Math.min(Math.max(0.03, o.w + dx), 1 - o.x); r.h = Math.min(Math.max(0.03, o.h + dy), 1 - o.y); }
      else { r.x = Math.min(Math.max(0, o.x + dx), 1 - o.w); r.y = Math.min(Math.max(0, o.y + dy), 1 - o.h); }
      draw();
    });
    const end = () => { if (from) { from = null; changed(); } };
    e.addEventListener('pointerup', end); e.addEventListener('pointercancel', end);
    e.addEventListener('keydown', ev => {
      if (ev.key === 'Delete' || ev.key === 'Backspace') { ev.preventDefault(); removeRegion(i); return; }
      const d = { ArrowLeft: [-0.02, 0], ArrowRight: [0.02, 0], ArrowUp: [0, -0.02], ArrowDown: [0, 0.02] }[ev.key]; if (!d) return;
      ev.preventDefault(); const r = s.regions[i];
      if (ev.shiftKey) { r.w = Math.min(Math.max(0.03, r.w + d[0]), 1 - r.x); r.h = Math.min(Math.max(0.03, r.h + d[1]), 1 - r.y); }
      else { r.x = Math.min(Math.max(0, r.x + d[0]), 1 - r.w); r.y = Math.min(Math.max(0, r.y + d[1]), 1 - r.h); }
      save(); draw(); announce(ev.shiftKey ? 'Area resized.' : 'Area moved.');
    });
    return e;
  }
  // The sharp oval is drawn with the pointer; with the keyboard, the arrow keys move it and Shift resizes it.
  const ovalEl = h('button', { type: 'button', class: 'pe-region', 'aria-label': 'Sharp oval. Arrow keys move it, Shift and arrow keys resize it.' });
  ovalEl.addEventListener('keydown', ev => {
    const d = { ArrowLeft: [-0.02, 0], ArrowRight: [0.02, 0], ArrowUp: [0, -0.02], ArrowDown: [0, 0.02] }[ev.key]; if (!d) return;
    ev.preventDefault(); const o = s.oval, lim = (v, a, b) => Math.min(b, Math.max(a, v));
    if (ev.shiftKey) { o.rx = lim(o.rx + d[0], 0.03, 0.7); o.ry = lim(o.ry + d[1], 0.03, 0.7); } else { o.cx = clamp(o.cx + d[0]); o.cy = clamp(o.cy + d[1]); }
    save(); draw(); announce(ev.shiftKey ? 'Oval resized.' : 'Oval moved.');
  });
  function drawBoxes() {
    wrap.style.touchAction = s.mode === 'all' ? 'auto' : 'none'; wrap.style.cursor = s.mode === 'all' ? 'default' : 'crosshair';
    if (s.mode === 'focus') { const o = s.oval; ovalEl.style.cssText = `border-radius:50%;padding:0;pointer-events:none;left:${(o.cx - o.rx) * 100}%;top:${(o.cy - o.ry) * 100}%;width:${o.rx * 200}%;height:${o.ry * 200}%`; if (overlay.firstChild !== ovalEl || overlay.children.length > 1) overlay.replaceChildren(ovalEl); return; }
    const list = s.mode === 'all' ? [] : s.regions;
    while (boxes.length < list.length) boxes.push(handle(boxes.length));
    list.forEach((r, i) => {
      const e = boxes[i]; e.style.left = r.x * 100 + '%'; e.style.top = r.y * 100 + '%'; e.style.width = r.w * 100 + '%'; e.style.height = r.h * 100 + '%';
      e.setAttribute('aria-label', `Area ${i + 1}. Arrow keys move it, Shift and arrow keys resize it, Delete removes it.`);
    });
    const want = boxes.slice(0, list.length);
    if (overlay.children.length !== want.length || want.some((e, i) => overlay.children[i] !== e)) overlay.replaceChildren(...want);
  }
  function paint() { raf = 0; if (!orig) return; const out = render(pvSrc); view.width = out.width; view.height = out.height; view.getContext('2d').drawImage(out, 0, 0); drawBoxes(); }
  const draw = () => { raf ||= requestAnimationFrame(paint); };
  let st = 0; const save = () => { clearTimeout(st); st = setTimeout(() => store.save(slug, s), 250); };
  const changed = () => { save(); draw(); drawList(); };

  const at = e => { const r = view.getBoundingClientRect(); return [clamp((e.clientX - r.left) / r.width), clamp((e.clientY - r.top) / r.height)]; };
  let drag = null;
  view.addEventListener('pointerdown', e => { if (!orig || e.button || s.mode === 'all') return; view.setPointerCapture(e.pointerId); const [x, y] = at(e); drag = { x, y }; e.preventDefault(); });
  view.addEventListener('pointermove', e => {
    if (!drag) return; const [x, y] = at(e);
    if (s.mode === 'focus') s.oval = { cx: clamp((drag.x + x) / 2), cy: clamp((drag.y + y) / 2), rx: Math.max(0.02, Math.abs(x - drag.x) / 2), ry: Math.max(0.02, Math.abs(y - drag.y) / 2) };
    else drag.cur = { x: drag.x, y: drag.y, w: x - drag.x, h: y - drag.y };
    if (s.mode === 'focus') { drawBoxes(); draw(); }
    else if (drag.cur) { const p = drag.cur; overlay.replaceChildren(...s.regions.concat(p).map(r => boxEl(Math.min(r.x, r.x + r.w), Math.min(r.y, r.y + r.h), Math.abs(r.w), Math.abs(r.h), r === p ? 'border-style:dashed' : ''))); }
  });
  const endDrag = () => {
    if (!drag) return; const d = drag; drag = null;
    if (s.mode === 'focus') { changed(); announce('Sharp area set.'); return; }
    if (d.cur && Math.abs(d.cur.w) > 0.02 && Math.abs(d.cur.h) > 0.02) { s.regions.push(norm(d.cur)); changed(); announce(`Area ${s.regions.length} added.`); } else changed();
  };
  view.addEventListener('pointerup', endDrag); view.addEventListener('pointercancel', endDrag);

  // ---- region list (keyboard-accessible)
  const listWrap = h('div', { style: 'display:grid;gap:8px' });
  function removeRegion(i) { s.regions.splice(i, 1); changed(); announce(`Area removed. ${s.regions.length} left.`); }
  function addBox() { const off = Math.min(0.18, s.regions.length * 0.05); s.regions.push({ x: 0.28 + off, y: 0.28 + off, w: 0.4, h: 0.3 }); changed(); announce(`Area ${s.regions.length} added. Drag it to move it, or drag its corner to resize it.`); }
  function drawList() {
    if (s.mode === 'all' || s.mode === 'focus') { listWrap.replaceChildren(); return; }
    const head = h('div', { style: 'display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap' },
      h('p', { class: 'help', style: 'margin:0' }, s.regions.length ? `${s.regions.length} area${s.regions.length === 1 ? '' : 's'} covered. Drag a box to move it, or its corner to resize it.` : 'Drag a box on the photo, or add one, to cover an area.'),
      h('div', { style: 'display:flex;gap:6px' }, btn('Add a box', null, addBox, 'btn btn-quiet btn-sm'), s.regions.length ? btn('Clear all', null, () => { s.regions = []; changed(); announce('All areas cleared.'); }, 'btn btn-quiet btn-sm') : null));
    const items = s.regions.map((r, i) => h('li', { class: 'pe-layeritem' }, h('span', { class: 'pe-grip' }, `Area ${i + 1}`), h('button', { type: 'button', class: 'iconbtn', 'aria-label': `Remove area ${i + 1}`, title: 'Remove', onclick: () => removeRegion(i) }, icon('peblClose', 'sm'))));
    listWrap.replaceChildren(...[head, items.length ? h('ul', { class: 'pe-layerlist' }, items) : null].filter(Boolean));
  }

  async function load(file) {
    try {
      orig = await readImage(file); imgId++; s.regions = []; s.oval = BLANK().oval; name = fileSafe(file.name.replace(/\.[^.]+$/, '')) || 'photo';
      const k = Math.min(1, 820 / Math.max(orig.width, orig.height)); pvSrc = canvasOf(orig.width * k, orig.height * k); pvSrc.getContext('2d').drawImage(orig, 0, 0, pvSrc.width, pvSrc.height);
      show(true); modeCtl.set(s.mode); drawMode(); draw(); drawList(); announce('Photo loaded. Choose what to do, then drag on the photo.');
    } catch (e) { drop.replaceChildren(dropzone({ title: 'Add a photo', hint, onFiles: f => load(f[0]) }), h('div', { class: 'alert warn', role: 'alert', style: 'margin-top:10px' }, icon('alert'), h('div', {}, e.user ? e.message : 'That photo could not be opened.'))); }
  }

  const exp = exporter(null, { label: 'Download photo', sig: () => JSON.stringify(s) + imgId, build: async () => {
    if (!orig) throw userError('Add a photo first.');
    if ((s.mode === 'region' || s.mode === 'pixelate') && !s.regions.length) throw userError('Drag on the photo to cover at least one area first.');
    const out = render(orig), jpg = s.format === 'jpg';
    if (jpg) { const g = out.getContext('2d'); g.globalCompositeOperation = 'destination-over'; g.fillStyle = '#fff'; g.fillRect(0, 0, out.width, out.height); }
    const blob = await toBlob(out, jpg ? 'image/jpeg' : 'image/png', 0.95); out.width = out.height = 1; announce('Photo ready.');
    return { files: [{ name: `${name}-blurred.${jpg ? 'jpg' : 'png'}`, blob }] };
  } });

  // ---- mode-dependent controls
  const extra = h('div', { style: 'display:grid;gap:10px' });
  function drawMode() {
    const kids = [];
    if (s.mode !== 'pixelate') kids.push(range({ label: s.mode === 'focus' ? 'Background blur' : 'Blur strength', min: 5, max: 100, step: 1, value: s.strength, format: v => v + '%', onInput: v => { s.strength = v; changed(); } }).el);
    else kids.push(range({ label: 'Block size', min: 10, max: 100, step: 1, value: s.block, format: v => v + '%', onInput: v => { s.block = v; changed(); } }).el);
    if (s.mode === 'focus') kids.push(h('p', { class: 'help', style: 'margin:0' }, 'Drag on the photo to set the sharp oval. Everything outside it is blurred.'));
    if (s.mode === 'region' || s.mode === 'pixelate') kids.push(h('p', { class: 'help', style: 'margin:0' }, 'Hiding a name, number or face? A light effect can sometimes be guessed. Use a strong setting and check the saved photo.'));
    extra.replaceChildren(...kids); drawList(); draw();
  }
  const modeCtl = seg({ label: 'What to do', value: s.mode, choices: [{ v: 'all', t: 'Whole photo' }, { v: 'region', t: 'Blur areas' }, { v: 'pixelate', t: 'Pixelate areas' }, { v: 'focus', t: 'Keep oval sharp' }], onInput: v => { s.mode = v; drawMode(); save(); } });

  // ---- page
  const hint = 'JPG, PNG or WebP, up to 25 MB. It stays on your device.';
  const drop = h('div', {}, dropzone({ title: 'Add a photo', hint, onFiles: f => load(f[0]) }));
  const fmt = seg({ label: 'File type', value: s.format, choices: [{ v: 'jpg', t: 'JPG, smaller file' }, { v: 'png', t: 'PNG, lossless' }], onInput: v => { s.format = v; save(); } });
  const exportCard = h('section', { class: 'card', style: 'padding:16px;display:grid;gap:12px' }, h('h3', { style: EYEBROW }, 'Save your photo'), fmt.el, exp, h('p', { class: 'help' }, 'Saved at the full size of your original. Photos are edited in your browser and never uploaded.'));
  const controlCard = h('div', { class: 'card', style: 'padding:14px;display:grid;gap:12px' }, modeCtl.el, extra, listWrap);
  const bar = h('div', { style: 'display:flex;justify-content:center' }, btn('Use another photo', 'upload', () => { orig = null; show(false); }, 'btn btn-quiet btn-sm'));
  const editor = h('div', { class: 'pe-wrap pe-split', style: 'display:none' }, h('div', { class: 'pe-col' }, stage, bar), h('div', { class: 'pe-col' }, controlCard, exportCard));
  const root = h('div', { class: 'pebl pe-wrap' }, drop, editor);
  function show(on) { drop.hidden = on; editor.style.display = on ? '' : 'none'; }
  container.replaceChildren(root);
  drawMode();
}
