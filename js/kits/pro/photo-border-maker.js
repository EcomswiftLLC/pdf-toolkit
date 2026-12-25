// Photo Border & Frame Maker: add a border, frame, matte or float around a photo. Photos stay in this browser.
import { h, announce } from '../../core.js';
import { store, canvasOf, toBlob, exporter, userError, fileSafe, readImage, dropzone } from './lib.js';
import { field, select, range } from '../../ui.js';
import { FONTS, faceOf, needFaceFor, line, trace, FALLBACK } from './collage-maker-shared.js';

const PREVIEW_MAX = 1000;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const swatch = (label, value, onInput) => {
  const inp = h('input', { type: 'color', value, style: 'width:36px;height:30px;border:1px solid #d9deea;border-radius:7px;padding:0;background:none;cursor:pointer' });
  inp.addEventListener('input', e => onInput(e.target.value));
  return h('label', { style: 'display:inline-flex;align-items:center;gap:8px;font-size:14px;font-weight:500;color:inherit' }, inp, h('span', {}, label));
};
const STYLES = [
  { v: 'solid', t: 'Solid color', d: 'A clean border, square corners' },
  { v: 'gradient', t: 'Gradient', d: 'Two colors blended' },
  { v: 'rounded', t: 'Rounded', d: 'A color border, soft corners' },
  { v: 'polaroid', t: 'Polaroid', d: 'Wide base for a caption' },
  { v: 'inset', t: 'Inset line', d: 'A hairline inside a margin' },
  { v: 'double', t: 'Double line', d: 'Two thin lines' },
  { v: 'float', t: 'Shadow float', d: 'Photo floating on a card' },
];
const styleName = v => (STYLES.find(x => x.v === v) || STYLES[0]).t;
const DEFAULT = () => ({ style: 'solid', thickness: 5, radius: 6, matte: 0, color: '#ffffff', lineColor: '#1b2342', c2: '#1b2342', angle: 45, card: '#f3f4f8', shadow: 35, capOn: false, cap: '', capFont: 'caveat-700-normal.woff', capColor: '#222222', format: 'png' });

const mctxC = canvasOf(8, 8);
function unitOf(file, ch, weight = 600) {
  const l = JOINED.test(ch) ? null : line(file, ch, weight); if (l) return l;
  const g = mctxC.getContext('2d'); g.font = `${weight} 100px ${FALLBACK}`; const m = g.measureText(ch);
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
function drawUnit(g, u, x, y, size, fill) {
  g.save(); g.translate(x, y);
  if (u.cmds) { g.scale(size, size); trace(g, u.cmds); g.fillStyle = fill; g.fill(); }
  else { g.font = `${u.weight || 600} ${size}px ${FALLBACK}`; g.textBaseline = 'alphabetic'; g.textAlign = 'left'; g.fillStyle = fill; g.fillText(u.text, 0, 0); }
  g.restore();
}
function drawCaption(g, file, text, cx, cy, fontPx, maxW, color) {
  const us = pieces(text).map(ch => unitOf(file, ch)); let w = us.reduce((a, u) => a + u.w * fontPx, 0);
  if (w > maxW && w > 0) { fontPx *= maxW / w; w = maxW; }
  const face = faceOf(file), asc = face ? face.ot.ascender / face.em : 0.8, desc = face ? -face.ot.descender / face.em : 0.2;
  let x = cx - w / 2; const y = cy + (asc - (asc + desc) / 2) * fontPx;
  for (const u of us) { drawUnit(g, u, x, y, fontPx, color); x += u.w * fontPx; }
}

export function mountBorder(container, { slug, gate }) {
  let s = store.load(slug, DEFAULT());
  let src = null, origName = 'photo', imgKey = 0, raf = 0, loading = false;

  const stage = h('div', { class: 'pe-stage' }, h('p', { class: 'help' }, 'Add a photo to begin.'));
  const controls = h('div', { style: 'display:flex;flex-direction:column;gap:14px' });
  const status = h('p', { class: 'bz-sum', role: 'status' });

  let st = 0; const save = () => { clearTimeout(st); st = setTimeout(() => store.save(slug, s), 200); };
  const draw = () => { if (src) raf ||= requestAnimationFrame(paint); };
  const capReady = () => (s.capOn && s.cap.trim() && (s.style === 'polaroid' || s.style === 'float'));
  const loadCapThenDraw = () => { if (capReady()) needFaceFor(s.capFont, [s.cap]).then(draw, draw); else draw(); };

  function build(scale) {
    const pw = Math.max(1, Math.round(src.width * scale)), ph = Math.max(1, Math.round(src.height * scale));
    const shortSide = Math.min(pw, ph), st2 = s.style;
    const framed = st2 === 'solid' || st2 === 'rounded' || st2 === 'gradient' || st2 === 'polaroid';
    const b = Math.round(s.thickness / 100 * shortSide);
    const matte = framed ? Math.round(s.matte / 100 * shortSide) : 0;
    const radius = st2 === 'rounded' || st2 === 'gradient' || st2 === 'float' ? s.radius / 100 * shortSide : 0; // the styles that offer the slider
    let padL = b + matte, padR = b + matte, padT = b + matte, padB = b + matte;
    if (st2 === 'polaroid') padB = b + matte + Math.round(b * 3.2);
    const capOn = capReady();
    if (st2 === 'float' && capOn) padB += Math.round(shortSide * 0.16);
    const outW = pw + padL + padR, outH = ph + padT + padB;
    const c = canvasOf(outW, outH), g = c.getContext('2d');
    // background / border fill
    if (st2 === 'gradient') { const ang = s.angle * Math.PI / 180, cx = outW / 2, cy = outH / 2, dx = Math.cos(ang) * outW / 2, dy = Math.sin(ang) * outH / 2; const grd = g.createLinearGradient(cx - dx, cy - dy, cx + dx, cy + dy); grd.addColorStop(0, s.color); grd.addColorStop(1, s.c2); g.fillStyle = grd; }
    else if (st2 === 'inset' || st2 === 'double' || st2 === 'float') g.fillStyle = s.card;
    else g.fillStyle = s.color;
    roundRect(g, 0, 0, outW, outH, radius); g.fill();
    // matte ring in card colour
    if (matte > 0) { roundRect(g, padL - matte, padT - matte, pw + 2 * matte, ph + 2 * matte, Math.max(0, radius - b)); g.fillStyle = s.card; g.fill(); }
    const pr = st2 === 'float' ? radius : (st2 === 'rounded' || st2 === 'solid' || st2 === 'gradient') ? Math.max(0, radius - b - matte) : 0;
    // photo
    if (st2 === 'float') {
      g.save(); g.shadowColor = 'rgba(15,18,30,' + (0.16 + 0.5 * s.shadow / 100).toFixed(3) + ')'; g.shadowBlur = Math.max(2, Math.round(shortSide * 0.06 * (0.4 + 0.6 * s.shadow / 100))); g.shadowOffsetY = Math.max(1, Math.round(shortSide * 0.025));
      roundRect(g, padL, padT, pw, ph, pr); g.fillStyle = '#ffffff'; g.fill(); g.restore();
      g.save(); roundRect(g, padL, padT, pw, ph, pr); g.clip(); g.drawImage(src, padL, padT, pw, ph); g.restore();
    } else {
      g.save(); if (pr > 0) { roundRect(g, padL, padT, pw, ph, pr); g.clip(); } g.drawImage(src, padL, padT, pw, ph); g.restore();
    }
    // thin-line styles
    const lw = Math.max(1, Math.round(shortSide * 0.004));
    if (st2 === 'inset') { const off = Math.max(lw * 2, b * 0.45); g.strokeStyle = s.lineColor || '#1b2342'; g.lineWidth = lw; roundRect(g, padL - off, padT - off, pw + 2 * off, ph + 2 * off, Math.max(0, radius * 0.4)); g.stroke(); }
    if (st2 === 'double') { g.strokeStyle = s.lineColor || '#1b2342'; g.lineWidth = lw; const o1 = Math.max(lw * 2, b * 0.3), o2 = Math.max(lw * 5, b * 0.6); roundRect(g, padL - o1, padT - o1, pw + 2 * o1, ph + 2 * o1, 0); g.stroke(); roundRect(g, padL - o2, padT - o2, pw + 2 * o2, ph + 2 * o2, 0); g.stroke(); }
    // caption
    if (capOn) { const y0 = st2 === 'polaroid' ? padT + ph : outH - padB, y1 = st2 === 'polaroid' ? outH - (b + matte) : outH; const cy = (y0 + y1) / 2, region = Math.max(8, y1 - y0); drawCaption(g, s.capFont, s.cap.trim(), outW / 2, cy, Math.round(region * 0.42), pw * 0.92, s.capColor); }
    return c;
  }

  function paint() {
    raf = 0; if (!src) return;
    const c = build(Math.min(1, PREVIEW_MAX / src.width));
    c.className = 'bz-canvas'; c.setAttribute('role', 'img'); c.setAttribute('aria-label', `Your photo with a ${styleName(s.style)} frame`);
    stage.replaceChildren(c); save();
  }

  // ---- controls
  const rg = (label, min, max, step, get, set, fmt) => range({ label, min, max, step, value: get(), format: fmt, onInput: v => { set(v); draw(); } }).el;
  function controlsCard() {
    const st2 = s.style, k = [];
    const grid = h('div', { class: 'pe-sizes', role: 'group', 'aria-label': 'Frame style' }, STYLES.map(o => h('button', { type: 'button', class: 'pe-size' + (o.v === st2 ? ' on' : ''), 'aria-pressed': String(o.v === st2), onclick: () => { s.style = o.v; renderControls(); loadCapThenDraw(); } }, h('span', {}, o.t), h('small', {}, o.d))));
    const thickLabel = st2 === 'inset' || st2 === 'double' ? 'Margin width' : st2 === 'float' ? 'Card margin' : 'Border thickness';
    k.push(rg(thickLabel, 1, 25, 0.5, () => s.thickness, v => { s.thickness = v; }, v => v + '%'));
    if (st2 === 'rounded' || st2 === 'gradient' || st2 === 'float') k.push(rg('Corner radius', 0, 50, 0.5, () => s.radius, v => { s.radius = v; }, v => v + '%'));
    if (st2 === 'solid' || st2 === 'rounded' || st2 === 'gradient' || st2 === 'polaroid') k.push(rg('Inner matte', 0, 20, 0.5, () => s.matte, v => { s.matte = v; }, v => v + '%'));
    if (st2 === 'float') k.push(rg('Shadow strength', 0, 100, 1, () => s.shadow, v => { s.shadow = v; }, v => v + '%'));
    const colors = [];
    if (st2 === 'gradient') { colors.push(swatch('From', s.color, v => { s.color = v; draw(); }), swatch('To', s.c2, v => { s.c2 = v; draw(); })); k.push(rg('Gradient angle', 0, 360, 5, () => s.angle, v => { s.angle = v; }, v => v + '°')); }
    else if (st2 === 'inset' || st2 === 'double') colors.push(swatch('Line color', s.lineColor || '#1b2342', v => { s.lineColor = v; draw(); }));
    else if (st2 !== 'float') colors.push(swatch('Border color', s.color, v => { s.color = v; draw(); }));
    if (st2 === 'solid' || st2 === 'rounded' || st2 === 'gradient' || st2 === 'polaroid') colors.push(swatch('Matte color', s.card, v => { s.card = v; draw(); }));
    if (st2 === 'inset' || st2 === 'double' || st2 === 'float') colors.push(swatch('Card color', s.card, v => { s.card = v; draw(); }));
    k.push(h('div', { style: 'display:flex;flex-wrap:wrap;gap:16px;align-items:center' }, ...colors));
    return h('section', { class: 'card', style: 'display:flex;flex-direction:column;gap:12px' }, h('h3', {}, 'Frame style'), grid, ...k);
  }
  function captionCard() {
    if (s.style !== 'polaroid' && s.style !== 'float') return null;
    const toggle = h('input', { type: 'checkbox', checked: s.capOn }); toggle.addEventListener('change', () => { s.capOn = toggle.checked; renderControls(); loadCapThenDraw(); });
    const kids = [h('div', { class: 'opt' }, h('label', { style: 'display:inline-flex;gap:8px;align-items:center' }, toggle, h('span', {}, 'Add a caption')))];
    if (s.capOn) kids.push(
      field({ label: 'Caption', value: s.cap, maxlength: 80, placeholder: 'Type a caption', onInput: v => { s.cap = v; loadCapThenDraw(); } }).el,
      h('div', { class: 'bz-2' }, select({ label: 'Caption font', value: s.capFont, choices: FONTS, onInput: v => { s.capFont = v; loadCapThenDraw(); } }).el, h('div', { style: 'align-self:end' }, swatch('Caption color', s.capColor, v => { s.capColor = v; draw(); }))));
    return h('section', { class: 'card', style: 'display:flex;flex-direction:column;gap:12px' }, h('h3', {}, 'Caption'), ...kids);
  }
  function renderControls() { controls.replaceChildren(...(src ? [controlsCard(), captionCard()].filter(Boolean) : [h('section', { class: 'card' }, h('p', { class: 'help' }, 'Add a photo, then choose a frame style.'))])); }

  // ---- upload
  async function onFiles(files) {
    if (loading || !files.length) return; loading = true; status.textContent = 'Opening your photo…';
    try { src = await readImage(files[0]); origName = files[0].name || 'photo'; imgKey++; renderControls(); loadCapThenDraw(); opened(); status.textContent = 'Photo added.'; announce('Photo added.'); }
    catch (e) { status.textContent = e && e.user ? e.message : 'That image could not be opened.'; announce(status.textContent); }
    finally { loading = false; }
  }
  const drop = dropzone({ title: 'Add or change a photo', hint: 'JPG, PNG or WebP. It stays on your device and is never uploaded.', onFiles, button: 'Choose photo' });
  const opened = () => { drop.classList.add('pe-mini'); drop.querySelector('.bz-drop-t').textContent = 'Use another photo'; };

  // ---- export (free: gate is null, so the file saves directly, no paywall)
  const build2 = exporter(null, {
    label: 'Download photo',
    sig: () => JSON.stringify({ k: imgKey, ...s }),
    build: async () => {
      if (!src) throw userError('Add a photo first.');
      if (capReady()) { try { await needFaceFor(s.capFont, [s.cap]); } catch (e) { /* device font renders instead */ } }
      const c = build(1), jpg = s.format === 'jpg', base = fileSafe(origName.replace(/\.[^.]+$/, '')) || 'photo';
      if (jpg) { const g = c.getContext('2d'); g.globalCompositeOperation = 'destination-over'; g.fillStyle = '#ffffff'; g.fillRect(0, 0, c.width, c.height); }
      return { files: [{ name: `${base}-framed.${jpg ? 'jpg' : 'png'}`, blob: await toBlob(c, jpg ? 'image/jpeg' : 'image/png', 0.95) }] };
    },
  });
  const exportCard = h('section', { class: 'card', 'aria-label': 'Save your photo', style: 'display:flex;flex-direction:column;gap:12px' },
    h('h3', {}, 'Save'),
    select({ label: 'File type', value: s.format, choices: [{ v: 'png', t: 'PNG' }, { v: 'jpg', t: 'JPG' }], onInput: v => { s.format = v; save(); } }).el,
    build2, h('p', { class: 'help' }, 'The full-resolution photo is built in your browser. Nothing is uploaded.'));

  const colA = h('div', { style: 'display:flex;flex-direction:column;gap:14px;min-width:0' }, drop, stage, status);
  const colB = h('div', { style: 'display:flex;flex-direction:column;gap:14px;min-width:0' }, controls, exportCard);
  container.replaceChildren(h('div', { class: 'pe-wrap pe-split' }, colA, colB));
  renderControls();
}
