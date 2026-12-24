// Palette from a picture: load, find the main colors, and pick single colors with a magnifier (mouse, touch or keyboard).
import { h, icon, announce, fileDrop, range, seg, readImage, canvasOf } from './lib.js';
import { extract, rgbToHex, inkOn } from './color-palette-generator-math.js';

// a small painted scene, so the tool can be tried without a picture of your own
function samplePicture() {
  const c = canvasOf(960, 600), g = c.getContext('2d'), fill = (v, f) => { g.fillStyle = v; g.beginPath(); f(); g.fill(); };
  const lin = (y0, y1, ...st) => { const q = g.createLinearGradient(0, y0, 0, y1); st.forEach(([o, v]) => q.addColorStop(o, v)); return q; };
  g.fillStyle = lin(0, 360, [0, '#27476E'], [0.45, '#C8647A'], [0.8, '#F6A15B'], [1, '#FCD58A']); g.fillRect(0, 0, 960, 360);
  fill('#FFF0C2', () => g.arc(610, 288, 52, 0, 7));
  const hill = (col, y, a, k, p) => fill(col, () => { g.moveTo(0, 400); for (let x = 0; x <= 960; x += 8) g.lineTo(x, y - a * Math.sin(x / k + p) - a * 0.45 * Math.sin(x / (k * 0.37) + p * 2)); g.lineTo(960, 400); });
  hill('#8E5070', 296, 40, 170, 0.6); hill('#5A3C62', 330, 34, 120, 2.2); hill('#2F2B4D', 362, 20, 90, 4.1);
  g.fillStyle = lin(366, 600, [0, '#E99463'], [0.35, '#8C5B78'], [1, '#1E3A5C']); g.fillRect(0, 366, 960, 234);
  for (let i = 0; i < 46; i++) { const y = 376 + i * 4.6, wide = 26 + i * 4.2 + 16 * Math.sin(i * 1.9); g.globalAlpha = 0.75 - i * 0.013; fill('#FFE3A6', () => g.ellipse(610 + 14 * Math.sin(i * 2.7), y, wide, 1.7, 0, 0, 7)); } g.globalAlpha = 1;
  fill('#14203A', () => { g.moveTo(170, 498); g.quadraticCurveTo(250, 540, 344, 498); g.lineTo(322, 528); g.lineTo(196, 528); }); fill('#F3EDE2', () => { g.moveTo(252, 488); g.lineTo(252, 352); g.quadraticCurveTo(330, 440, 336, 488); }); fill('#D9493B', () => { g.moveTo(244, 488); g.lineTo(244, 380); g.quadraticCurveTo(196, 450, 186, 488); });
  return c;
}

// api: { setAll(hexes), pick(hex, add) }
export function photoPanel({ setAll, pick, count, onCount }) {
  const wrap = h('div', { class: 'prM-photo' }), msg = h('p', { class: 'err-t', role: 'alert' }); let photo = null, small = null, k = count, target = 'replace', watching = null;
  async function load(files) { msg.textContent = ''; try { use(await readImage(files[0], 1600)); } catch (e) { msg.textContent = e.user && !/could not be opened/.test(e.message) ? e.message : 'That picture could not be opened. Choose a JPG, PNG or WebP file.'; } }
  function use(c) { photo = c; const s = Math.min(1, 260 / Math.max(c.width, c.height)); small = canvasOf(Math.max(1, c.width * s), Math.max(1, c.height * s)); const g = small.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, small.width, small.height); draw(); find(); }
  const shares = h('div', { class: 'prM-shares' });
  function find() {
    const l = extract(small.getContext('2d').getImageData(0, 0, small.width, small.height).data, k);
    if (!l.length) { msg.textContent = 'This picture is fully transparent. Choose another one.'; return; }
    msg.textContent = l.length < k ? `This picture has only ${l.length === 1 ? 'one clear color' : l.length + ' clear colors'}.` : '';
    shares.replaceChildren(...l.map(c => h('span', { style: `flex:${Math.max(0.05, c.share)};background:${c.hex};color:${inkOn(c.hex)}`, title: `${c.hex}, ${Math.round(c.share * 100)}% of the picture` }, c.share > 0.09 ? Math.round(c.share * 100) + '%' : ''))); shares.setAttribute('role', 'img'); shares.setAttribute('aria-label', 'Share of the picture: ' + l.map(c => `${c.hex} ${Math.round(c.share * 100)}%`).join(', '));
    setAll(l.map(c => c.hex));
  }
  function draw() {
    if (watching) { watching.disconnect(); watching = null; }
    if (!photo) {
      wrap.replaceChildren(fileDrop({ title: 'Add a picture', hint: 'JPG, PNG or WebP. The picture stays on your device.', accept: 'image/png,image/jpeg,image/webp', onFiles: load, button: 'Choose picture' }), h('button', { class: 'btn btn-quiet btn-sm', type: 'button', onclick: () => use(samplePicture()) }, 'Try a sample picture'), msg); return;
    }
    const view = canvasOf(photo.width, photo.height), g = view.getContext('2d', { willReadFrequently: true }); g.drawImage(photo, 0, 0);
    view.className = 'prM-pic'; view.tabIndex = 0; view.setAttribute('role', 'application'); view.setAttribute('aria-label', 'Your picture. Arrow keys move the color picker, Shift moves faster, Enter takes the color.');
    const loupe = canvasOf(132, 132), lg = loupe.getContext('2d'), code = h('span', {}), lens = h('div', { class: 'prM-loupe', 'aria-hidden': 'true', hidden: true }, loupe, code), box = h('div', { class: 'prM-picbox' }, view, lens); let x = Math.round(photo.width / 2), y = Math.round(photo.height / 2), hex = '#000000', say = 0;
    // averages 3 x 3 dots, so that noise in a photo does not decide the color
    const read = () => { const n = photo.width > 500 ? 3 : 1, o = (n - 1) / 2, d = g.getImageData(Math.max(0, x - o), Math.max(0, y - o), n, n).data, s = [0, 0, 0]; let w = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 3]) { s[0] += d[i]; s[1] += d[i + 1]; s[2] += d[i + 2]; w++; } hex = w ? rgbToHex(s.map(v => v / w)) : '#FFFFFF'; };
    const move = (px, py) => {
      x = Math.max(0, Math.min(photo.width - 1, Math.round(px))); y = Math.max(0, Math.min(photo.height - 1, Math.round(py))); read(); lens.hidden = false;
      lg.imageSmoothingEnabled = false; lg.fillStyle = '#FFFFFF'; lg.fillRect(0, 0, 132, 132); lg.drawImage(view, x - 5, y - 5, 11, 11, 0, 0, 132, 132); lg.strokeStyle = '#FFFFFF'; lg.lineWidth = 4; lg.strokeRect(59, 59, 14, 14); lg.strokeStyle = '#14171F'; lg.lineWidth = 1.5; lg.strokeRect(57, 57, 18, 18);
      code.textContent = hex; code.style.cssText = `background:${hex};color:${inkOn(hex)}`; const r = view.getBoundingClientRect(), b = box.getBoundingClientRect(), cx = r.left - b.left + (x + 0.5) / photo.width * r.width, cy = r.top - b.top + (y + 0.5) / photo.height * r.height;
      const room = cy > 160; lens.style.left = (room ? Math.max(0, Math.min(b.width - 112, cx - 56)) : cx > b.width / 2 ? Math.max(0, cx - 150) : Math.min(b.width - 112, cx + 38)) + 'px'; lens.style.top = (room ? cy - 162 : 4) + 'px'; cross.style.left = cx + 'px'; cross.style.top = cy + 'px'; cross.hidden = false;
    };
    const cross = h('i', { class: 'prM-cross', hidden: true, 'aria-hidden': 'true' }); box.append(cross);
    const at = e => { const r = view.getBoundingClientRect(); move((e.clientX - r.left) / r.width * photo.width - 0.5, (e.clientY - r.top) / r.height * photo.height - 0.5); }, take = () => pick(hex, target === 'add'), hide = () => { lens.hidden = true; cross.hidden = true; };
    view.addEventListener('pointermove', at); view.addEventListener('pointerdown', e => { e.preventDefault(); view.focus({ preventScroll: true }); try { view.setPointerCapture(e.pointerId); } catch (z) { /* synthetic pointer */ } at(e); }); view.addEventListener('pointerup', e => { at(e); take(); if (e.pointerType !== 'mouse') setTimeout(hide, 500); }); view.addEventListener('pointerleave', () => { if (wrap.getRootNode().activeElement !== view || !view.matches(':focus-visible')) hide(); }); view.addEventListener('blur', hide);
    view.addEventListener('focus', () => { if (view.matches(':focus-visible')) move(x, y); });
    view.addEventListener('keydown', e => { const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (d) { e.preventDefault(); const n = e.shiftKey ? 25 : 3; move(x + d[0] * n, y + d[1] * n); clearTimeout(say); say = setTimeout(() => announce(hex), 350); } else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); move(x, y); take(); } });
    wrap.replaceChildren(h('div', { class: 'prM-photo2' }, h('div', { class: 'prM-stack' }, box, shares), h('div', { class: 'prM-stack' },
      range({ label: 'Colors to find', min: 3, max: 10, value: k, onInput: v => { k = v; onCount(v); find(); } }).el,
      seg({ label: 'When you pick from the picture', value: target, choices: [{ v: 'replace', t: 'Replace the selected color' }, { v: 'add', t: 'Add a new color' }], onInput: v => { target = v; } }).el,
      h('p', { class: 'help' }, 'Move over the picture to magnify it, then click or tap to take that color.'),
      h('div', { class: 'prM-row2' }, h('button', { class: 'btn btn-quiet btn-sm', type: 'button', onclick: find }, 'Find colors again'), h('button', { class: 'btn btn-quiet btn-sm', type: 'button', onclick: () => { photo = small = null; msg.textContent = ''; draw(); } }, icon('upload', 'sm'), 'Another picture')), msg)));
  }
  draw(); return wrap;
}
