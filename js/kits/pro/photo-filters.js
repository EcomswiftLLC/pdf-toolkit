// Photo Filters & Editor: adjust light and color, apply one-tap looks, rotate, flip, then save a full-size JPG or PNG. Photos stay in this browser.
import { h, icon, announce, registerIcons } from '../../core.js';
import { store, canvasOf, toBlob, exporter, userError, fileSafe, readImage, dropzone } from './lib.js';
import { seg, range } from '../../ui.js';
import { btn, iconBtn } from './collage-maker-shared.js';

registerIcons({
  peflRotl: '<path d="M4 4v5h5"/><path d="M4.5 9a8 8 0 0 1 15.5 3"/><rect x="7" y="13" width="9" height="7" rx="1.5"/>',
  peflRotr: '<path d="M20 4v5h-5"/><path d="M19.5 9A8 8 0 0 0 4 12"/><rect x="8" y="13" width="9" height="7" rx="1.5"/>',
  peflFlipH: '<path d="M12 3v18" stroke-dasharray="2 2.5"/><path d="M9 7 3 17h6zM15 7l6 10h-6z"/>',
  peflFlipV: '<path d="M3 12h18" stroke-dasharray="2 2.5"/><path d="M7 9 17 3v6zM7 15l10 6v-6z"/>',
});

const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), c8 = v => (v < 0 ? 0 : v > 255 ? 255 : v);
const EYEBROW = 'margin:0;font-size:16px;font-weight:600';
// Safari and older engines lack canvas ctx.filter; detect once and fall back to pixel math so every look still works.
// Reading g.filter back proves nothing (an unsupported property just stores the text), so blur a real dot and look for spread.
const FILTER_OK = (() => { try { const a = canvasOf(9, 9), x = a.getContext('2d'); x.fillRect(4, 4, 1, 1); const g = canvasOf(9, 9).getContext('2d'); g.filter = 'blur(1px)'; g.drawImage(a, 0, 0); return g.getImageData(3, 4, 1, 1).data[3] > 0; } catch (e) { return false; } })();

// ---- pure-JS separable box blur (3 passes ≈ Gaussian); used only when ctx.filter is missing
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
// ---- per-pixel version of the CSS colour filters, same order as the filter string
function colorPass(d, s) {
  const kb = 1 + s.brightness / 100, kc = 1 + s.contrast / 100, ks = clamp(1 + s.saturation / 100, 0, 3), sep = s.sepia / 100, gray = s.grayscale / 100;
  const hr = s.hue * Math.PI / 180, cs = Math.cos(hr), sn = Math.sin(hr);
  for (let i = 0; i < d.length; i += 4) {
    let r = d[i], g = d[i + 1], b = d[i + 2];
    if (s.brightness) { r *= kb; g *= kb; b *= kb; }
    if (s.contrast) { r = (r - 128) * kc + 128; g = (g - 128) * kc + 128; b = (b - 128) * kc + 128; }
    if (s.saturation) { const l = 0.213 * r + 0.715 * g + 0.072 * b; r = l + (r - l) * ks; g = l + (g - l) * ks; b = l + (b - l) * ks; }
    if (s.hue) { const nr = r * (0.213 + cs * 0.787 - sn * 0.213) + g * (0.715 - cs * 0.715 - sn * 0.715) + b * (0.072 - cs * 0.072 + sn * 0.928), ng = r * (0.213 - cs * 0.213 + sn * 0.143) + g * (0.715 + cs * 0.285 + sn * 0.14) + b * (0.072 - cs * 0.072 - sn * 0.283), nb = r * (0.213 - cs * 0.213 - sn * 0.787) + g * (0.715 - cs * 0.715 + sn * 0.715) + b * (0.072 + cs * 0.928 + sn * 0.072); r = nr; g = ng; b = nb; }
    if (sep) { const sr = 0.393 * r + 0.769 * g + 0.189 * b, sg = 0.349 * r + 0.686 * g + 0.168 * b, sb = 0.272 * r + 0.534 * g + 0.131 * b; r += (sr - r) * sep; g += (sg - g) * sep; b += (sb - b) * sep; }
    if (gray) { const l = 0.213 * r + 0.715 * g + 0.072 * b; r += (l - r) * gray; g += (l - g) * gray; b += (l - b) * gray; }
    d[i] = c8(r); d[i + 1] = c8(g); d[i + 2] = c8(b);
  }
}

const ADJ = () => ({ brightness: 0, exposure: 0, contrast: 0, fade: 0, clarity: 0, saturation: 0, vibrance: 0, temperature: 0, tint: 0, hue: 0, sepia: 0, grayscale: 0, sharpen: 0, blur: 0, grain: 0, vignette: 0, vigSize: 55 });
const BLANK = () => ({ ...ADJ(), rot: 0, flipH: false, flipV: false, preset: 'original', format: 'jpg' });
const PRESETS = [
  { id: 'original', t: 'Original', v: {} },
  { id: 'noir', t: 'Noir', v: { grayscale: 100, contrast: 22, clarity: 20, vignette: 25 } },
  { id: 'sepia', t: 'Sepia', v: { sepia: 80, contrast: 8, temperature: 12, fade: 8 } },
  { id: 'vintage', t: 'Vintage', v: { sepia: 35, saturation: -18, fade: 26, temperature: 16, vignette: 28, contrast: -6 } },
  { id: 'fade', t: 'Fade', v: { fade: 34, contrast: -10, saturation: -12, brightness: 6 } },
  { id: 'warm', t: 'Warm', v: { temperature: 34, saturation: 10, brightness: 4, vibrance: 14 } },
  { id: 'cool', t: 'Cool', v: { temperature: -32, tint: -8, saturation: 6, brightness: 3 } },
  { id: 'punch', t: 'Punch', v: { contrast: 24, saturation: 26, vibrance: 22, clarity: 24, sharpen: 18 } },
  { id: 'matte', t: 'Matte', v: { fade: 20, contrast: -14, saturation: -6, vignette: 14 } },
  { id: 'film', t: 'Film', v: { contrast: 14, saturation: -8, temperature: 10, grain: 36, fade: 12, vignette: 18 } },
  { id: 'crisp', t: 'Crisp', v: { clarity: 30, sharpen: 30, contrast: 12, vibrance: 10 } },
  { id: 'cinematic', t: 'Cinematic', v: { contrast: 18, saturation: -10, temperature: -14, tint: 6, fade: 14, vignette: 30, clarity: 16 } },
];

export function mountFilters(container, { slug, gate }) {
  let s = store.load(slug, BLANK());
  let orig = null, name = 'photo', pvSrc = null, thumbSrc = null, raf = 0, sliders = [], imgId = 0, before = false;

  function transform(src) {
    const q = s.rot & 3, swap = q === 1 || q === 3, w = swap ? src.height : src.width, hh = swap ? src.width : src.height;
    const c = canvasOf(w, hh), g = c.getContext('2d');
    g.translate(w / 2, hh / 2); g.scale(s.flipH ? -1 : 1, s.flipV ? -1 : 1); g.rotate(q * Math.PI / 2); // flips act on the photo as it is seen, after any turn
    g.drawImage(src, -src.width / 2, -src.height / 2); return c;
  }
  // Blur with the picture extended past its edges, so the borders do not fade.
  function softened(src, px) {
    const W = src.width, H = src.height, p = Math.ceil(px * 3), big = canvasOf(W + 2 * p, H + 2 * p), b = big.getContext('2d'), c = canvasOf(W, H), g = c.getContext('2d');
    b.drawImage(src, 0, 0, W, H, 0, 0, big.width, big.height);
    b.drawImage(src, 0, 0, W, 1, p, 0, W, p); b.drawImage(src, 0, H - 1, W, 1, p, H + p, W, p);
    b.drawImage(src, 0, 0, 1, H, 0, p, p, H); b.drawImage(src, W - 1, 0, 1, H, W + p, p, p, H);
    b.clearRect(p, p, W, H); b.drawImage(src, p, p);
    g.filter = `blur(${px.toFixed(2)}px)`; g.drawImage(big, -p, -p); g.filter = 'none'; big.width = big.height = 1; return c;
  }
  function cssFilter() {
    const p = [];
    if (s.brightness) p.push(`brightness(${clamp(1 + s.brightness / 100, 0, 3)})`);
    if (s.contrast) p.push(`contrast(${clamp(1 + s.contrast / 100, 0, 3)})`);
    if (s.saturation) p.push(`saturate(${clamp(1 + s.saturation / 100, 0, 3)})`);
    if (s.hue) p.push(`hue-rotate(${s.hue}deg)`);
    if (s.sepia) p.push(`sepia(${s.sepia / 100})`);
    if (s.grayscale) p.push(`grayscale(${s.grayscale / 100})`);
    return p.join(' ') || 'none';
  }
  function unsharp(out, radius, amount) {
    const g = out.getContext('2d'), w = out.width, hh = out.height, cur = g.getImageData(0, 0, w, hh);
    let d;
    if (FILTER_OK) { const b = canvasOf(w, hh), bg = b.getContext('2d'); bg.filter = `blur(${radius}px)`; bg.drawImage(out, 0, 0); bg.filter = 'none'; d = bg.getImageData(0, 0, w, hh).data; }
    else { const bl = new ImageData(new Uint8ClampedArray(cur.data), w, hh); jsBlur(bl, radius); d = bl.data; }
    const a = cur.data;
    for (let i = 0; i < a.length; i += 4) { a[i] = c8(a[i] + amount * (a[i] - d[i])); a[i + 1] = c8(a[i + 1] + amount * (a[i + 1] - d[i + 1])); a[i + 2] = c8(a[i + 2] + amount * (a[i + 2] - d[i + 2])); }
    g.putImageData(cur, 0, 0);
  }
  function render(src) {
    const t = transform(src), w = t.width, hh = t.height, k = src.width / orig.width;
    const out = canvasOf(w, hh), g = out.getContext('2d', { willReadFrequently: true });
    if (FILTER_OK) { g.filter = cssFilter(); g.drawImage(t, 0, 0); g.filter = 'none'; if (s.blur > 0) { const soft = softened(out, s.blur / 100 * w * 0.03); g.clearRect(0, 0, w, hh); g.drawImage(soft, 0, 0); } }
    else { g.drawImage(t, 0, 0); const img = g.getImageData(0, 0, w, hh); colorPass(img.data, s); if (s.blur > 0) jsBlur(img, s.blur / 100 * w * 0.03); g.putImageData(img, 0, 0); }
    if (s.exposure || s.temperature || s.tint || s.vibrance || s.fade) {
      const img = g.getImageData(0, 0, w, hh), d = img.data, exp = 2 ** (s.exposure / 100), temp = s.temperature * 0.7, tint = s.tint * 0.7, vib = s.vibrance / 100, fade = s.fade / 100, lift = fade * 128;
      for (let i = 0; i < d.length; i += 4) {
        let r = d[i], gr = d[i + 1], b = d[i + 2];
        if (s.exposure) { r *= exp; gr *= exp; b *= exp; }
        if (temp) { r += temp; b -= temp; }
        if (tint) { gr += tint; r -= tint * 0.5; b -= tint * 0.5; }
        if (vib) { const mx = Math.max(r, gr, b), avg = (r + gr + b) / 3, amt = vib * (1.1 - (mx - avg) / 128); r = avg + (r - avg) * (1 + amt); gr = avg + (gr - avg) * (1 + amt); b = avg + (b - avg) * (1 + amt); }
        if (fade) { r = r * (1 - fade) + lift; gr = gr * (1 - fade) + lift; b = b * (1 - fade) + lift; }
        d[i] = c8(r); d[i + 1] = c8(gr); d[i + 2] = c8(b);
      }
      g.putImageData(img, 0, 0);
    }
    if (s.clarity) unsharp(out, Math.max(3, w / 90), s.clarity / 100 * 0.8);
    if (s.sharpen) unsharp(out, Math.max(0.6, w / 900), s.sharpen / 100 * 1.6);
    if (s.vignette) { const amt = s.vignette / 100, R = Math.hypot(w, hh) / 2, rad = g.createRadialGradient(w / 2, hh / 2, R * clamp(s.vigSize / 100, 0.1, 0.95), w / 2, hh / 2, R); rad.addColorStop(0, 'rgba(0,0,0,0)'); rad.addColorStop(1, `rgba(0,0,0,${(amt * 0.85).toFixed(3)})`); g.fillStyle = rad; g.fillRect(0, 0, w, hh); }
    if (s.grain) { const img = g.getImageData(0, 0, w, hh), d = img.data, amt = s.grain / 100 * 42 * Math.max(0.5, k); for (let i = 0; i < d.length; i += 4) { const nz = (Math.random() - 0.5) * amt; d[i] = c8(d[i] + nz); d[i + 1] = c8(d[i + 1] + nz); d[i + 2] = c8(d[i + 2] + nz); } g.putImageData(img, 0, 0); }
    return out;
  }

  // ---- live preview
  const view = h('canvas', { role: 'img', 'aria-label': 'Edited photo preview' });
  const stage = h('div', { class: 'pe-stage' }, view);
  function paint() {
    raf = 0; if (!orig) return; let out;
    if (before) { const keep = { ...s }; Object.assign(s, ADJ()); out = render(pvSrc); Object.assign(s, keep); } else out = render(pvSrc);
    view.width = out.width; view.height = out.height; view.getContext('2d').drawImage(out, 0, 0); }
  const draw = () => { raf ||= requestAnimationFrame(paint); };
  let st = 0; const save = () => { clearTimeout(st); st = setTimeout(() => store.save(slug, s), 250); };
  const changed = () => { if (before) compare.click(); save(); draw(); };

  // ---- presets with thumbnails rendered from the user's own image
  const presetRow = h('div', { class: 'pe-presets', role: 'group', 'aria-label': 'Filter presets' });
  function applyPreset(p) { Object.assign(s, ADJ(), p.v); s.preset = p.id; sliders.forEach(f => f.pull()); drawPresets(); changed(); announce(`${p.t} filter applied.`); }
  function drawPresets() {
    if (!thumbSrc) return;
    presetRow.replaceChildren(...PRESETS.map(p => {
      const keep = { ...s }; Object.assign(s, ADJ(), p.v); const tc = render(thumbSrc); Object.assign(s, keep);
      const on = s.preset === p.id, cv = h('canvas', { width: tc.width, height: tc.height, 'aria-hidden': 'true' });
      cv.getContext('2d').drawImage(tc, 0, 0);
      return h('button', { type: 'button', class: 'pe-preset', 'aria-pressed': String(on), onclick: () => applyPreset(p) }, cv, h('span', {}, p.t));
    }));
  }

  // ---- sliders
  function slider(key, label, min, max, fmt) {
    const f = range({ label, min, max, step: 1, value: s[key], format: fmt || (v => (v > 0 ? '+' : '') + v), onInput: v => { s[key] = v; if (s.preset !== 'custom') { s.preset = 'custom'; drawPresets(); } changed(); } });
    f.pull = () => f.set(s[key]); return f;
  }
  function group(title, defs) { sliders.push(...defs); return h('div', { class: 'card', style: 'padding:16px;display:grid;gap:12px' }, h('h3', { style: EYEBROW }, title), h('div', { class: 'bz-2' }, ...defs.map(f => f.el))); }

  const turn = d => { s.rot = (s.rot + (s.flipH !== s.flipV ? 4 - d : d)) % 4; changed(); announce('Photo rotated.'); };
  const flip = axis => { s[axis] = !s[axis]; changed(); announce(axis === 'flipH' ? 'Photo flipped left to right.' : 'Photo flipped top to bottom.'); };

  async function load(file) {
    try {
      orig = await readImage(file); imgId++; name = fileSafe(file.name.replace(/\.[^.]+$/, '')) || 'photo';
      const k = Math.min(1, 760 / Math.max(orig.width, orig.height)); pvSrc = canvasOf(orig.width * k, orig.height * k); pvSrc.getContext('2d').drawImage(orig, 0, 0, pvSrc.width, pvSrc.height);
      const tk = Math.min(1, 80 / Math.max(orig.width, orig.height)); thumbSrc = canvasOf(orig.width * tk, orig.height * tk); thumbSrc.getContext('2d').drawImage(orig, 0, 0, thumbSrc.width, thumbSrc.height);
      sliders.forEach(f => f.pull()); show(true); drawPresets(); draw(); announce('Photo loaded. Adjust it below.');
    } catch (e) { drop.replaceChildren(dropzone({ title: 'Add a photo', hint, onFiles: f => load(f[0]) }), h('div', { class: 'alert warn', role: 'alert', style: 'margin-top:10px' }, icon('alert'), h('div', {}, e.user ? e.message : 'That photo could not be opened.'))); }
  }
  const compare = btn('Show original', null, () => { before = !before; compare.setAttribute('aria-pressed', String(before)); compare.textContent = before ? 'Show edited' : 'Show original'; draw(); announce(before ? 'Showing the original.' : 'Showing your edits.'); }, 'btn btn-quiet btn-sm');
  const reset = () => { const fmt2 = s.format; s = { ...BLANK(), format: fmt2 }; sliders.forEach(f => f.pull()); drawPresets(); changed(); announce('All edits reset.'); };

  const exp = exporter(null, { label: 'Download photo', sig: () => JSON.stringify(s) + imgId, build: async () => {
    if (!orig) throw userError('Add a photo first.');
    const out = render(orig), jpg = s.format === 'jpg';
    if (jpg) { const g = out.getContext('2d'); g.globalCompositeOperation = 'destination-over'; g.fillStyle = '#fff'; g.fillRect(0, 0, out.width, out.height); }
    const blob = await toBlob(out, jpg ? 'image/jpeg' : 'image/png', 0.95);
    out.width = out.height = 1; announce('Photo ready.');
    return { files: [{ name: `${name}-edited.${jpg ? 'jpg' : 'png'}`, blob }] };
  } });

  // ---- page
  const hint = 'JPG, PNG or WebP, up to 25 MB. It stays on your device.';
  const drop = h('div', {}, dropzone({ title: 'Add a photo', hint, onFiles: f => load(f[0]) }));
  const tools = h('div', { class: 'card', style: 'padding:12px;display:flex;flex-wrap:wrap;gap:6px;justify-content:center' },
    iconBtn('Rotate left', 'peflRotl', () => turn(3)), iconBtn('Rotate right', 'peflRotr', () => turn(1)),
    iconBtn('Flip left to right', 'peflFlipH', () => flip('flipH')), iconBtn('Flip top to bottom', 'peflFlipV', () => flip('flipV')),
    compare, btn('Reset edits', null, reset, 'btn btn-quiet btn-sm'), btn('Use another photo', 'upload', () => { orig = null; show(false); }, 'btn btn-quiet btn-sm'));
  const controls = h('div', { style: 'display:grid;gap:12px' },
    group('Light', [slider('brightness', 'Brightness', -100, 100), slider('exposure', 'Exposure', -100, 100), slider('contrast', 'Contrast', -100, 100), slider('fade', 'Fade', 0, 100, v => v + '%'), slider('clarity', 'Clarity', -100, 100)]),
    group('Color', [slider('saturation', 'Saturation', -100, 100), slider('vibrance', 'Vibrance', -100, 100), slider('temperature', 'Temperature', -100, 100), slider('tint', 'Tint', -100, 100), slider('hue', 'Hue', -180, 180, v => v + '°'), slider('grayscale', 'Black and white', 0, 100, v => v + '%'), slider('sepia', 'Sepia', 0, 100, v => v + '%')]),
    group('Detail and effects', [slider('sharpen', 'Sharpen', 0, 100, v => v + '%'), slider('blur', 'Soften', 0, 100, v => v + '%'), slider('grain', 'Grain', 0, 100, v => v + '%'), slider('vignette', 'Vignette', 0, 100, v => v + '%'), slider('vigSize', 'Vignette size', 10, 95, v => v + '%')]));
  const fmt = seg({ label: 'File type', value: s.format, choices: [{ v: 'jpg', t: 'JPG, smaller file' }, { v: 'png', t: 'PNG, lossless' }], onInput: v => { s.format = v; save(); } });
  const exportCard = h('section', { class: 'card', style: 'padding:16px;display:grid;gap:12px' }, h('h3', { style: EYEBROW }, 'Save your photo'), fmt.el, exp, h('p', { class: 'help' }, 'Saved at the full size of your original. Photos are edited in your browser and never uploaded.'));
  const editor = h('div', { class: 'pe-wrap pe-split', style: 'display:none' },
    h('div', { class: 'pe-col pe-keep' }, stage, tools),
    h('div', { class: 'pe-col' }, h('div', { class: 'card' }, h('h3', { style: EYEBROW + ';margin-bottom:10px' }, 'Ready-made looks'), presetRow),
    controls, exportCard));
  const root = h('div', { class: 'pefl pe-wrap' }, drop, editor);
  function show(on) { drop.hidden = on; editor.style.display = on ? '' : 'none'; }
  container.replaceChildren(root);
  sliders.forEach(f => f.pull());
}
