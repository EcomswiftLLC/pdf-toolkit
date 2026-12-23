// PNG to SVG Converter: traces a picture into clean vector shapes on the visitor's device. Tracer in png-to-svg-engine.js, writers in png-to-svg-files.js.
import { h, icon, announce, store, exporter, userError, canvasOf, toBlob, fileSafe, dropzone, panel, field, select, seg, check, range, debounce, zipBlob, loadScript, VENDOR } from './lib.js';
import { fmtBytes, baseName, registerIcons } from '../../core.js';
import { makeTracer, prepareImage } from './png-to-svg-engine.js';
import { colorName, layerNames, toSVG, toPDF, toDXF, toPath2D, eachNode } from './png-to-svg-files.js';
import { idbGet, idbSet, idbDel } from './store-migration-converter-idb.js';

registerIcons({
  'prG-undo': '<path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>',
  'prG-curve': '<path d="M5 18C5 9 19 15 19 6"/><rect x="3" y="17" width="4" height="4" rx="1"/><rect x="17" y="3" width="4" height="4" rx="1"/>',
});
const DEFAULTS = {
  mode: 'logo', colors: 12, pcolors: 24, detail: { logo: 8, line: 8, photo: 6 }, smooth: { logo: 35, line: 35, photo: 35 },
  calm: false, bg: 'off', stack: 'stack', silhouette: false, fill: false, ink: '#000000', threshold: 50, even: false, invert: false,
  edits: [], recolor: {}, unit: 'px', width: 0, pdf: false, dxf: false,
};
const SPECKS = [900, 400, 200, 110, 60, 36, 18, 6, 3, 0]; // smallest shape kept, in pixels of a picture about 1000 px wide
const MAX_MB = 40, MAX_MP = 80, SHOW = 700, KEY = 'png-to-svg';
const PER_INCH = { px: 96, in: 1, mm: 25.4 };
const n0 = v => Math.round(v).toLocaleString('en-US');
const plural = (n, w) => `${n0(n)} ${w}${n === 1 ? '' : 's'}`;
const HEX = /^#?([0-9a-f]{6}|[0-9a-f]{3})$/i;
const cleanHex = v => { const m = HEX.exec(String(v).trim()); if (!m) return ''; const t = m[1].toLowerCase(); return '#' + (t.length === 3 ? [...t].map(c => c + c).join('') : t); };

async function kindOf(file) {
  const b = new Uint8Array(await file.slice(0, 256).arrayBuffer()), t = String.fromCharCode(...b);
  if (t.startsWith('\x89PNG')) return 'png';
  if (b[0] === 0xff && b[1] === 0xd8) return 'jpg';
  if (t.startsWith('RIFF') && t.slice(8, 12) === 'WEBP') return 'webp';
  return /<svg|<\?xml/i.test(t) ? 'svg' : '';
}

// A quick look at the picture to choose a sensible starting mode.
function guessMode(src) {
  const c = canvasOf(140, 140), g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingEnabled = false; g.drawImage(src, 0, 0, 140, 140);
  const d = g.getImageData(0, 0, 140, 140).data, bins = new Map(); let n = 0, vivid = 0, mid = 0;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 128) continue; n++;
    const hi = Math.max(d[i], d[i + 1], d[i + 2]), lo = Math.min(d[i], d[i + 1], d[i + 2]); if (hi - lo > 36) vivid++; if (hi > 70 && lo < 185) mid++;
    const k = (d[i] >> 4) << 8 | (d[i + 1] >> 4) << 4 | d[i + 2] >> 4; bins.set(k, (bins.get(k) || 0) + 1);
  }
  if (!n) return 'logo';
  const top = [...bins.values()].sort((a, b) => b - a).slice(0, 10).reduce((a, v) => a + v, 0) / n;
  if (vivid / n < 0.01 && mid / n < 0.12) return 'line';
  return top > 0.72 ? 'logo' : 'photo';
}

async function sampleImage() {
  try { await document.fonts.load('700 100px "Schibsted Grotesk"'); } catch (e) { /* the fallback font is fine */ }
  const c = canvasOf(1200, 1100), g = c.getContext('2d'), shape = (color, pts) => { g.fillStyle = color; g.beginPath(); pts.forEach(p => (p.length === 2 ? g.lineTo(...p) : g.bezierCurveTo(...p))); g.closePath(); g.fill(); };
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, 1200, 1100);
  g.save(); g.beginPath(); g.arc(600, 440, 350, 0, 7); g.clip();
  g.fillStyle = '#bfe3e6'; g.fillRect(200, 60, 800, 800);
  g.fillStyle = '#f6b73c'; g.beginPath(); g.arc(742, 296, 92, 0, 7); g.fill();
  shape('#3f8a78', [[200, 600], [420, 300], [560, 480], [640, 400], [860, 640], [1000, 560], [1000, 900], [200, 900]]);
  shape('#ffffff', [[420, 300], [480, 377], [446, 402], [420, 376], [392, 408], [362, 379]]);
  shape('#1f5a50', [[200, 640], [330, 560, 470, 620, 600, 640], [740, 662, 880, 590, 1000, 620], [1000, 900], [200, 900]]);
  shape('#e8643c', [[250, 760], [420, 690, 540, 742, 640, 716], [760, 684, 850, 700, 960, 740], [960, 900], [250, 900]]);
  g.fillStyle = '#173b3a'; for (const [x, y, k] of [[360, 700, 1], [452, 724, 0.72], [820, 706, 0.9]]) { for (const [a, b, w] of [[-190, -90, 46], [-130, -34, 62], [-74, 22, 78]]) { g.beginPath(); g.moveTo(x, y + a * k); g.lineTo(x + w * k, y + b * k); g.lineTo(x - w * k, y + b * k); g.closePath(); g.fill(); } g.fillRect(x - 9 * k, y + 20 * k, 18 * k, 50 * k); }
  g.restore();
  g.fillStyle = '#173b3a'; g.textAlign = 'center'; g.font = '700 136px "Schibsted Grotesk", Georgia, serif'; g.fillText('Alder & Pine', 600, 970);
  return new File([await toBlob(c)], 'alder-and-pine-logo.png', { type: 'image/png' });
}

export function mountPngSvg(container, { slug, gate }) {
  const saved = store.load(slug, DEFAULTS);
  const s = { ...DEFAULTS, ...saved, detail: { ...DEFAULTS.detail, ...saved.detail }, smooth: { ...DEFAULTS.smooth, ...saved.smooth }, edits: Array.isArray(saved.edits) ? saved.edits : [], recolor: saved.recolor || {} };
  let pic = null;            // { name, W, H, src, prep, mode, id }
  let res = null, resKey = '', job = null, picId = 0, loading = 0, stopped = false;
  let view = 'compare', split = 0.5, zoom = 1, cx = 0.5, cy = 0.5, picked = '', history = [], lastEdit = '', paths = [], svgBytes = 0;
  const tracer = makeTracer();
  const save = () => store.save(slug, s);
  const single = () => s.mode === 'line' || s.silhouette;

  // ---------------------------------------------------------------- picture and result
  const canvas = h('canvas', { class: 'prG-canvas', role: 'img' });
  const divider = h('span', { class: 'prG-divider', 'aria-hidden': 'true' }, h('span', {}));
  const tagA = h('span', { class: 'prG-tag prG-a' }, 'Original'), tagB = h('span', { class: 'prG-tag prG-b' }, 'Vector');
  const frame = h('div', { class: 'prG-frame' }, canvas, divider, tagA, tagB);
  const bar = h('progress', { class: 'prG-bar', max: 1, value: 0, 'aria-label': 'Tracing progress' });
  const barText = h('span', {}, 'Tracing');
  const cancelBtn = h('button', { class: 'btn btn-quiet btn-sm', type: 'button', onclick: () => { stopped = true; tracer.cancel(); } }, 'Cancel');
  const progress = h('div', { class: 'prG-progress', hidden: true }, bar, h('div', {}, barText, cancelBtn));
  const empty = h('div', { class: 'prG-empty' }, icon('prG-curve'), h('p', {}, 'Your picture and its vector version appear here, side by side.'));
  const stage = h('div', { class: 'prG-stage' }, empty, frame);
  const slider = h('input', { type: 'range', class: 'rg', min: 0, max: 100, value: 50, 'aria-label': 'Compare: how much of the original to show', oninput: e => { split = e.target.value / 100; paint(); } });
  const views = h('div', { class: 'bz-pager', role: 'group', 'aria-label': 'View' }, [['compare', 'Compare'], ['vector', 'Vector'], ['original', 'Original'], ['nodes', 'Outlines']].map(([v, t]) => h('button', { class: 'bz-chip', type: 'button', 'data-v': v, 'aria-pressed': String(v === view), onclick: () => { view = v; syncView(); paint(); } }, t)));
  const zoomBtn = h('button', { class: 'bz-chip', type: 'button', 'aria-pressed': 'false', onclick: () => { zoom = zoom === 1 ? 3 : 1; cx = cy = 0.5; syncView(); redraw(); } }, 'Zoom in');
  const zoomHelp = h('p', { class: 'help prG-zoomhelp', hidden: true }, 'Drag the picture, or use the arrow keys, to look around.');
  const stats = h('dl', { class: 'stats prG-stats' });
  const status = h('p', { class: 'bz-sum', role: 'status' });
  const again = h('button', { class: 'btn btn-quiet btn-sm', type: 'button', hidden: true, onclick: () => run() }, 'Trace again');
  const notes = h('div', { class: 'prG-notes' });
  const say = t => { status.textContent = t; };

  let layerCanvas = null, origCanvas = null;
  function art() {
    const layers = res.layers.map(l => ({ color: single() ? s.ink : s.recolor[l.hex] || l.hex, d: l.d }));
    return { W: pic.W, H: pic.H, layers, names: layerNames(layers), title: baseName(pic.name) };
  }
  function viewBox() { const w = 1 / zoom, x = Math.min(1 - w, Math.max(0, cx - w / 2)), y = Math.min(1 - w, Math.max(0, cy - w / 2)); return [x, y]; }
  // The screen only ever gets a small picture of the result, never the shapes themselves.
  function redraw() {
    if (!pic) return;
    const k = SHOW / Math.max(pic.W, pic.H), w = Math.max(1, Math.round(pic.W * k)), hh = Math.max(1, Math.round(pic.H * k)), [vx, vy] = viewBox();
    canvas.width = w; canvas.height = hh; frame.style.setProperty('--ar', w / hh);
    origCanvas = canvasOf(w, hh); let g = origCanvas.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(pic.src, -vx * w * zoom, -vy * hh * zoom, w * zoom, hh * zoom);
    layerCanvas = canvasOf(w, hh);
    if (res && !res.empty) {
      const a = art(), q = w / pic.W * zoom; g = layerCanvas.getContext('2d'); g.setTransform(q, 0, 0, hh / pic.H * zoom, -vx * w * zoom, -vy * hh * zoom);
      a.layers.forEach((l, i) => { g.fillStyle = l.color; g.fill(paths[i]); });
    }
    paint();
  }
  function paint() {
    if (!origCanvas) return;
    const g = canvas.getContext('2d'), w = canvas.width, hh = canvas.height, has = res && !res.empty, v = has ? view : 'original';
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, hh); divider.hidden = v !== 'compare'; tagA.hidden = v !== 'compare' && v !== 'original'; tagB.hidden = v === 'original';
    tagB.textContent = v === 'nodes' ? 'Outlines' : 'Vector';
    if (v === 'original') g.drawImage(origCanvas, 0, 0);
    else if (v === 'vector') g.drawImage(layerCanvas, 0, 0);
    else if (v === 'compare') {
      const x = Math.round(w * split); if (x > 0) g.drawImage(origCanvas, 0, 0, x, hh, 0, 0, x, hh); if (x < w) g.drawImage(layerCanvas, x, 0, w - x, hh, x, 0, w - x, hh);
      divider.style.left = split * 100 + '%'; tagA.style.opacity = split < 0.16 ? 0 : 1; tagB.style.opacity = split > 0.84 ? 0 : 1;
    } else {
      const [vx, vy] = viewBox(), q = w / pic.W * zoom, r = hh / pic.H * zoom; g.fillStyle = '#fff'; g.fillRect(0, 0, w, hh); g.globalAlpha = 0.16; g.drawImage(layerCanvas, 0, 0); g.globalAlpha = 1;
      g.setTransform(q, 0, 0, r, -vx * w * zoom, -vy * hh * zoom); g.lineWidth = 1.1 / q; g.strokeStyle = '#4558e8'; paths.forEach(p => g.stroke(p)); g.setTransform(1, 0, 0, 1, 0, 0);
      const total = res.layers.reduce((a, l) => a + l.nodes, 0);
      if (total / (zoom * zoom) < 2500) { g.fillStyle = '#1b2342'; res.layers.forEach(l => eachNode(l.d, (x, y) => { const X = (x / pic.W - vx) * w * zoom, Y = (y / pic.H - vy) * hh * zoom; if (X > -3 && Y > -3 && X < w + 3 && Y < hh + 3) g.fillRect(X - 1.8, Y - 1.8, 3.6, 3.6); })); }
    }
    if (v !== 'original') { tagA.style.opacity = v === 'compare' ? tagA.style.opacity : 1; } else tagA.style.opacity = 1;
    if (v !== 'compare') tagB.style.opacity = 1;
    canvas.setAttribute('aria-label', has ? `${{ compare: 'Original on the left, vector on the right', vector: 'Vector result', original: 'Original picture', nodes: 'Outlines of the vector result' }[v]}: ${pic.name}` : `Original picture: ${pic.name}`);
    slider.value = Math.round(split * 100); slider.setAttribute('aria-valuetext', `${Math.round(split * 100)}% original`);
  }
  function syncView() {
    const has = !!(res && !res.empty);
    views.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === view)));
    views.hidden = !has; slider.hidden = !has || view !== 'compare'; if (!views.contains(zoomBtn)) views.append(zoomBtn);
    zoomBtn.setAttribute('aria-pressed', String(zoom > 1)); zoomBtn.textContent = zoom > 1 ? 'Zoom out' : 'Zoom in'; zoomHelp.hidden = !has || zoom === 1;
    if (zoom > 1) { frame.tabIndex = 0; frame.setAttribute('role', 'group'); frame.setAttribute('aria-label', 'Zoomed picture. Use the arrow keys to look around.'); } else { ['tabindex', 'role', 'aria-label'].forEach(a => frame.removeAttribute(a)); }
    frame.classList.toggle('prG-pan', zoom > 1); frame.classList.toggle('prG-split', zoom === 1 && view === 'compare' && has);
    frame.hidden = !pic; empty.hidden = !!pic;
  }
  let drag = null;
  const move = e => {
    const b = frame.getBoundingClientRect();
    if (zoom === 1) { split = Math.min(1, Math.max(0, (e.clientX - b.left) / b.width)); paint(); return; }
    const m = 1 / (2 * zoom); cx = Math.min(1 - m, Math.max(m, drag.cx - (e.clientX - drag.x) / b.width / zoom)); cy = Math.min(1 - m, Math.max(m, drag.cy - (e.clientY - drag.y) / b.height / zoom)); redrawSoon();
  };
  let raf = 0; const redrawSoon = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; redraw(); }); };
  frame.addEventListener('pointerdown', e => { if (e.button || !res || (zoom === 1 && view !== 'compare')) return; drag = { x: e.clientX, y: e.clientY, cx, cy }; frame.setPointerCapture(e.pointerId); move(e); });
  frame.addEventListener('pointermove', e => { if (drag) move(e); });
  ['pointerup', 'pointercancel'].forEach(t => frame.addEventListener(t, () => { drag = null; }));
  frame.addEventListener('keydown', e => { const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!d || zoom === 1) return; e.preventDefault(); const m = 1 / (2 * zoom); cx = Math.min(1 - m, Math.max(m, cx + d[0] * 0.06)); cy = Math.min(1 - m, Math.max(m, cy + d[1] * 0.06)); redraw(); });

  function drawStats() {
    const has = res && !res.empty, sum = k => res.layers.reduce((a, l) => a + l[k], 0);
    stats.replaceChildren(...[['Colors', has ? n0(res.layers.length) : '–'], ['Shapes', has ? n0(sum('shapes')) : '–'], ['Nodes', has ? n0(sum('nodes')) : '–'], ['SVG size', has ? fmtBytes(svgBytes) : '–']].map(([t, v]) => h('div', { class: 'stat' }, h('dt', {}, t), h('dd', {}, v))));
  }
  function drawNotes() {
    const out = [], add = (t, kind = 'info') => out.push(h('div', { class: 'alert ' + kind }, icon(kind === 'info' ? 'info' : 'alert'), h('div', {}, t)));
    if (pic && res) {
      const nodes = res.layers.reduce((a, l) => a + l.nodes, 0);
      if (res.empty) add(s.mode === 'line' ? 'No dark lines were found. Raise "Ink amount", or turn on "Trace the light parts".' : 'Nothing is left to trace. Keep the background, or restore a color you deleted.', 'warn');
      if (s.mode === 'photo') add('Photos turn into stylized, poster-like shapes, not an exact copy. Simple logos, icons and drawings trace best.');
      else if (nodes > 12000) add(`This picture made ${n0(nodes)} nodes. Use fewer colors or less detail, or switch to Photo if it is one.`, 'warn');
      if (nodes > 12000 && s.mode === 'photo') add(`${n0(nodes)} nodes is fine for screens and print, but slow in cutting software. Use fewer colors and less detail before you cut it.`);
      if (Math.max(pic.W, pic.H) < 240) add('This picture is very small, so its edges are estimated. A larger original gives a closer trace.');
      if (s.stack === 'cut' && !single() && res.layers.length > 1) add('Cut-out shapes meet edge to edge. On a screen, faint hairlines can show between them. Pick Stacked for web and print.');
    }
    notes.replaceChildren(...out);
  }

  // ---------------------------------------------------------------- tracing
  const traceOpts = () => {
    const speck = SPECKS[s.detail[s.mode] - 1] * Math.min(16, Math.max(0.2, (Math.max(pic.W, pic.H) / 1000) ** 2)), sil = s.silhouette && s.mode !== 'line';
    return { mode: s.mode, colors: s.mode === 'photo' ? s.pcolors : s.colors, speck, smooth: s.smooth[s.mode], bg: sil ? (s.fill ? 'edges' : 'all') : s.bg, stack: s.stack, threshold: s.threshold, even: s.even, invert: s.invert, silhouette: sil, fill: sil && s.fill, calm: s.calm && s.mode !== 'line', edits: s.edits };
  };
  const traceKey = () => (pic ? pic.id + JSON.stringify(traceOpts()) : '');
  function run() {
    if (!pic) return Promise.resolve();
    const key = traceKey(); stopped = false; again.hidden = true; if (status.textContent === 'Tracing stopped.') say('');
    if (key === resKey && res) { finishPaint(); return Promise.resolve(); }
    if (job && job.key === key) return job.p;
    const me = { key }; job = me; bar.value = 0; barText.textContent = 'Getting ready'; stage.setAttribute('aria-busy', 'true');
    const slow = setTimeout(() => { if (job === me) progress.hidden = false; }, 250); // quick traces do not flash a progress bar
    me.p = (async () => {
      try {
        if (!pic.prep || pic.mode !== s.mode) { await new Promise(r => setTimeout(r, 0)); if (job !== me) return; pic.prep = prepareImage(pic.src, pic.W, pic.H, s.mode); pic.mode = s.mode; tracer.image(pic.prep); }
        const r = await tracer.trace({ ...traceOpts(), scale: pic.prep.scale, scaleY: pic.prep.scaleY }, (p, t) => { if (job !== me) return; bar.value = p; if (t) barText.textContent = t; });
        if (job !== me) return;
        if (!r.layers.some(l => l.shapes)) r.empty = true;
        res = r; resKey = key; paths = r.layers.map(l => toPath2D(l.d)); svgBytes = r.empty ? 0 : new Blob([toSVG(art(), { unit: 'px', w: pic.W, h: pic.H })]).size;
        const nodes = r.layers.reduce((a, l) => a + l.nodes, 0);
        say(r.empty ? '' : `Traced in ${(r.ms / 1000).toFixed(1)} seconds.`); if (!r.empty) announce(`Trace finished: ${plural(r.layers.length, 'color')}, ${plural(nodes, 'node')}.`);
        finishPaint();
      } catch (e) {
        if (job !== me) return;
        if (e && e.stopped) { if (stopped) { say('Tracing stopped.'); again.hidden = false; } } else { say('This picture could not be traced. Try fewer colors, or a smaller picture.'); again.hidden = false; }
        me.failed = true;
      } finally { clearTimeout(slow); if (job === me) { job = null; progress.hidden = true; stage.removeAttribute('aria-busy'); } }
    })();
    return me.p;
  }
  const soon = debounce(run, 280);
  function finishPaint() { drawPalette(); syncView(); redraw(); drawStats(); drawNotes(); }
  const change = () => { save(); say(''); syncControls(); if (pic) { again.hidden = true; soon(); } };

  // ---------------------------------------------------------------- files
  const dropErr = h('p', { class: 'err-t', role: 'alert' });
  const fail = t => { dropErr.textContent = t; };
  async function open(file, { keep = false, sample = false } = {}) {
    const my = ++loading; dropErr.textContent = '';
    if (!file.size) return fail('That file is empty. Choose another picture.');
    if (file.size > MAX_MB * 1024 * 1024) return fail(`That picture is larger than ${MAX_MB} MB. Save a smaller copy and try again.`);
    let kind = ''; try { kind = await kindOf(file); } catch (e) { return fail('That file could not be read. Choose it again.'); }
    if (kind === 'svg') return fail('That file is already an SVG or XML file. Choose a PNG, JPG or WebP picture.');
    if (!kind) return fail('That is not a PNG, JPG or WebP picture. Choose one of those.');
    let bm; try { bm = await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch (e) { return fail('That picture is damaged or too large for this browser. Open it in an image editor, save a new copy and try again.'); }
    if (my !== loading) { bm.close(); return; }
    const W = bm.width, H = bm.height;
    if (W * H > MAX_MP * 1e6) { bm.close(); return fail(`That picture has more than ${MAX_MP} million pixels. Save a smaller copy and try again.`); }
    if (W < 8 || H < 8) { bm.close(); return fail('That picture is too small to trace. Use one at least 8 pixels wide and tall.'); }
    if (pic && pic.src.close) pic.src.close();
    tracer.cancel(); job = null;
    pic = { name: file.name || 'picture.png', W, H, src: bm, prep: null, mode: '', id: ++picId }; res = null; resKey = ''; paths = []; zoom = 1; cx = cy = 0.5; split = 0.5; picked = ''; history = []; lastEdit = ''; view = 'compare';
    if (!keep) {
      const mode = guessMode(bm); Object.assign(s, { mode, calm: kind === 'jpg', edits: [], recolor: {}, silhouette: false, bg: 'off', invert: false, threshold: 50, width: +(W / 96 * PER_INCH[s.unit]).toFixed(s.unit === 'px' ? 0 : 2) }); save();
      idbSet(KEY, { name: pic.name, blob: file });
    }
    fileLine.replaceChildren(h('strong', {}, pic.name), h('span', {}, `${n0(W)} × ${n0(H)} px, ${fmtBytes(file.size)}`));
    syncAll(); syncView(); redraw(); drawStats(); drawNotes(); drawPalette(); await run();
    if (!sample && !keep && s.mode !== 'logo') announce(`Started in ${s.mode === 'photo' ? 'photo' : 'line art'} mode.`);
  }
  const loadSample = async () => open(await sampleImage(), { sample: true });
  function clear() {
    loading++; tracer.cancel(); job = null; if (pic && pic.src.close) pic.src.close(); pic = null; res = null; resKey = ''; paths = []; origCanvas = layerCanvas = null; s.edits = []; s.recolor = {}; history = []; picked = ''; save(); idbDel(KEY); progress.hidden = true; stage.removeAttribute('aria-busy');
    say(''); again.hidden = true; syncAll(); syncView(); drawStats(); drawNotes(); drawPalette(); drop.querySelector('button').focus();
  }
  const drop = dropzone({ title: 'Drop a picture here', hint: `PNG, JPG or WebP, up to ${MAX_MB} MB. You can paste one too. It stays on your device.`, onFiles: f => open(f[0]), button: 'Choose picture' });
  const fileLine = h('p', { class: 'prG-file' });
  const removeBtn = h('button', { class: 'btn btn-text', type: 'button', onclick: clear }, 'Remove picture');
  const fileBar = h('div', { class: 'prG-filebar' }, h('button', { class: 'btn btn-quiet btn-sm', type: 'button', onclick: loadSample }, 'Load sample data'), removeBtn);
  const onPaste = e => {
    if (!container.isConnected) { document.removeEventListener('paste', onPaste); return; }
    const f = [...(e.clipboardData?.files || [])].find(x => /^image\//.test(x.type)); if (f) { e.preventDefault(); open(f); }
  };
  document.addEventListener('paste', onPaste);

  // ---------------------------------------------------------------- settings
  const mode = seg({ label: 'What kind of picture is it?', value: s.mode, choices: [
    { v: 'logo', t: 'Logo', d: 'Flat colors with crisp edges: logos, icons, stickers, clip art.' },
    { v: 'line', t: 'Line art', d: 'One ink color on a clear background: sketches, signatures, stamps, text.' },
    { v: 'photo', t: 'Photo', d: 'Many tones: photos, paintings and shaded illustrations.' }], onInput: v => { s.mode = v; if (v !== 'photo' && s.colors > 24) s.colors = 24; change(); } });
  const colors = range({ label: 'Most colors to use', min: 2, max: 24, value: s.colors, onInput: v => { s.colors = v; change(); } });
  const pcolors = range({ label: 'Most colors to use', min: 4, max: 64, value: s.pcolors, onInput: v => { s.pcolors = v; change(); } });
  const detail = range({ label: 'Detail', min: 1, max: 10, value: s.detail[s.mode], format: v => `${v} of 10`, help: 'Lower it to drop small specks. Raise it to keep tiny parts.', onInput: v => { s.detail[s.mode] = v; change(); } });
  const smooth = range({ label: 'Smoothness', min: 0, max: 100, step: 5, value: s.smooth[s.mode], format: v => v + '%', help: 'Higher gives softer curves and fewer nodes. Sharp corners stay sharp.', onInput: v => { s.smooth[s.mode] = v; change(); } });
  const calm = check({ label: 'Clean up JPG noise', value: s.calm, help: 'Smooths the blotches that JPG compression leaves around edges.', onInput: v => { s.calm = v; change(); } });
  const threshold = range({ label: 'Ink amount', min: 5, max: 95, step: 5, value: s.threshold, format: v => (v === 50 ? 'Auto' : v > 50 ? `+${v - 50}` : `−${50 - v}`), help: 'Raise it to catch faint lines. Lower it to thin heavy ones.', onInput: v => { s.threshold = v; change(); } });
  const even = check({ label: 'Even out shadows', value: s.even, help: 'For drawings photographed on paper with uneven light.', onInput: v => { s.even = v; change(); } });
  const invert = check({ label: 'Trace the light parts', value: s.invert, help: 'For white lines on a dark background.', onInput: v => { s.invert = v; change(); } });
  const bg = seg({ label: 'Background color', value: s.bg, choices: [{ v: 'off', t: 'Keep' }, { v: 'edges', t: 'Remove outside', d: 'Clears the background around the artwork. The same color inside it stays.' }, { v: 'all', t: 'Remove all', d: 'Clears that color everywhere, including inside letters.' }], onInput: v => { s.bg = v; change(); } });

  const colorPair = (label, get, set) => { // color picker and hex box that stay in step
    const well = h('input', { type: 'color', class: 'prG-well', 'aria-label': label + ', color picker', oninput: e => { hex.set(e.target.value); hex.clear(); set(e.target.value); } });
    const hex = field({ label, maxlength: 7, spellcheck: false, onInput: v => { const c = cleanHex(v); if (c) { hex.clear(); well.value = c; set(c); } else hex.error(v.trim().length >= 7 ? 'Use a color code like #1b2342.' : ''); } });
    return { el: h('div', { class: 'prG-pair' }, well, hex.el), show() { const v = get(); well.value = v; if (cleanHex(hex.get()) !== v) hex.set(v); hex.clear(); } };
  };
  const recolored = () => { save(); if (res && !res.empty) { redraw(); svgBytes = new Blob([toSVG(art(), { unit: 'px', w: pic.W, h: pic.H })]).size; drawStats(); } };
  const ink = colorPair('Ink color', () => s.ink, v => { s.ink = v; recolored(); });

  // ---------------------------------------------------------------- palette
  const snap = tag => { if (tag && tag === lastEdit) return; history.push(JSON.stringify([s.edits, s.recolor])); if (history.length > 60) history.shift(); lastEdit = tag || ''; };
  const palList = h('div', { class: 'prG-swatches', role: 'group', 'aria-label': 'Colors in the trace' });
  const palEdit = h('div', { class: 'prG-edit' });
  const undo = h('button', { class: 'btn btn-quiet btn-sm', type: 'button', onclick: () => { [s.edits, s.recolor] = JSON.parse(history.pop()); lastEdit = ''; change(); recolored(); drawPalette(); if (undo.hidden) palList.querySelector('button')?.focus(); } }, icon('prG-undo', 'sm'), 'Undo');
  const reset = h('button', { class: 'btn btn-text', type: 'button', onclick: () => { snap(); s.edits = []; s.recolor = {}; change(); recolored(); drawPalette(); palList.querySelector('button')?.focus(); } }, 'Reset colors');
  const shown = hex => s.recolor[hex] || hex;
  const change1 = colorPair('Color', () => shown(picked), v => { snap('c' + picked); s.recolor[picked] = v; const b = palList.querySelector(`[data-hex="${picked}"]`); if (b) b.style.setProperty('--c', v); recolored(); syncPalButtons(); });
  const mergeSel = h('div', {});
  const syncPalButtons = () => { undo.hidden = !history.length; reset.hidden = !s.edits.length && !Object.keys(s.recolor).length; };
  function drawPalette() {
    const list = res && !single() ? res.palette : []; palette.hidden = !list.length; if (!list.length) return;
    if (!list.some(p => p.hex === picked)) picked = (list.find(p => !p.gone && p.hex !== res.bg) || list[0]).hex;
    const had = palList.contains(palList.getRootNode().activeElement);
    palList.replaceChildren(...list.map(p => h('button', { class: 'prG-sw' + (p.gone ? ' prG-gone' : ''), type: 'button', 'data-hex': p.hex, style: `--c:${shown(p.hex)}`, title: shown(p.hex), 'aria-pressed': String(p.hex === picked), 'aria-label': `${colorName(shown(p.hex))} ${shown(p.hex)}, ${p.gone ? 'taken out' : pct(p.share)}`, onclick: () => { picked = p.hex; lastEdit = ''; drawPalette(); } })));
    if (had) palList.querySelector('[aria-pressed="true"]').focus();
    const cur = list.find(p => p.hex === picked), live = list.filter(p => !p.gone), e = s.edits.find(x => x.from === picked);
    const edit = x => { snap(); s.edits = [...s.edits.filter(y => y.from !== picked), ...(x ? [x] : [])]; change(); };
    if (cur.gone || e) {
      palEdit.replaceChildren(h('p', { class: 'prG-cur' }, e && e.into ? `${colorName(shown(picked))} is merged into ${colorName(shown(e.into)).toLowerCase()} ${shown(e.into)}.` : `${colorName(shown(picked))} is deleted.`), h('button', { class: 'btn btn-quiet btn-sm', type: 'button', onclick: () => { edit(null); palList.querySelector('[aria-pressed="true"]').focus(); } }, 'Restore this color'));
    } else {
      change1.show();
      const others = live.filter(p => p.hex !== picked);
      const m = select({ label: 'Merge into', value: '', choices: [{ v: '', t: 'Choose a color' }, ...others.map(p => ({ v: p.hex, t: `${colorName(shown(p.hex))} ${shown(p.hex)}` }))], onInput: v => { if (v) { edit({ from: picked, into: v }); palList.querySelector('[aria-pressed="true"]').focus(); } } });
      mergeSel.replaceChildren(m.el); mergeSel.hidden = !others.length;
      const del = h('button', { class: 'btn btn-quiet btn-sm prG-del', type: 'button', disabled: !others.length, onclick: () => { edit({ from: picked, drop: true }); palList.querySelector('[aria-pressed="true"]').focus(); } }, icon('trash', 'sm'), 'Delete this color');
      if (!palEdit.contains(change1.el)) palEdit.replaceChildren(change1.el, mergeSel, del); else palEdit.lastChild.replaceWith(del);
    }
    syncPalButtons();
  }
  const pct = v => (v >= 0.01 ? Math.round(v * 100) + '% of the picture' : 'under 1% of the picture');
  const palette = panel('Colors', h('p', { class: 'help prG-tight' }, 'Pick a color to change it, merge it or take it out.'), palList, palEdit, h('div', { class: 'prG-row prG-hist' }, undo, reset));

  // ---------------------------------------------------------------- output
  const stack = seg({ label: 'How the colors fit together', value: s.stack, choices: [
    { v: 'stack', t: 'Stacked', d: 'Each color runs under the next, so no gaps can show. Best for web, print and layered vinyl.' },
    { v: 'cut', t: 'Cut-out', d: 'Colors sit side by side with no overlap, like puzzle pieces. Best for flat vinyl, inlay and paper.' }], onInput: v => { s.stack = v; change(); } });
  const sil = check({ label: 'One-color silhouette', value: s.silhouette, help: 'Fills all the artwork with one color. Inner colors are not kept.', onInput: v => { s.silhouette = v; change(); } });
  const fill = check({ label: 'Fill the holes inside', value: s.fill, onInput: v => { s.fill = v; change(); } });
  const width = field({ label: 'Width', type: 'number', min: 0, step: 'any', value: s.width || '', onInput: v => { s.width = Number(v) || 0; save(); syncSize(); } });
  const unit = select({ label: 'Unit', value: s.unit, choices: [{ v: 'px', t: 'Pixels' }, { v: 'in', t: 'Inches' }, { v: 'mm', t: 'Millimeters' }], onInput: v => { s.width = +(s.width / PER_INCH[s.unit] * PER_INCH[v]).toFixed(v === 'px' ? 0 : 2); s.unit = v; width.set(s.width || ''); save(); syncSize(); } });
  const tall = h('p', { class: 'help prG-tight' });
  const okSize = () => s.width > 0 && s.width / PER_INCH[s.unit] <= 400;
  function syncSize() { width.error(pic && !okSize() ? 'Enter a width above 0, up to 400 inches.' : ''); tall.textContent = pic && okSize() ? `Height: ${+(s.width * pic.H / pic.W).toFixed(s.unit === 'px' ? 0 : 2)} ${s.unit}. An SVG stays sharp at any size.` : 'The height follows the picture. An SVG stays sharp at any size.'; }
  const pdf = check({ label: 'Add a PDF', value: s.pdf, help: 'Vector PDF with one layer per color.', onInput: v => { s.pdf = v; save(); syncExport(); } });
  const dxf = check({ label: 'Add a DXF', value: s.dxf, help: 'Outlines in millimeters for CAD, laser and CNC software.', onInput: v => { s.dxf = v; save(); syncExport(); } });
  const contents = h('p', { class: 'help prG-contents' });
  function syncExport() { const l = ['SVG', s.pdf && 'PDF', s.dxf && 'DXF'].filter(Boolean); contents.textContent = l.length > 1 ? `Your download is one ZIP with ${l.slice(0, -1).join(', ')} and ${l[l.length - 1]}.` : 'Your download is one SVG file with a named layer for each color.'; }

  const show = (c, on) => { (c.el || c).hidden = !on; };
  function syncControls() {
    const line = s.mode === 'line', sl = s.silhouette && !line;
    show(colors, s.mode === 'logo'); show(pcolors, s.mode === 'photo'); [threshold, even, invert].forEach(c => show(c, line)); show(calm, !line); show(bg, !line && !sl); show(sil, !line); show(fill, sl); show(ink, line || sl); show(stack, !line && !sl);
    detail.set(s.detail[s.mode]); smooth.set(s.smooth[s.mode]); palette.hidden = !res || single();
  }
  function syncAll() {
    mode.set(s.mode); colors.set(s.colors); pcolors.set(s.pcolors); calm.set(s.calm); threshold.set(s.threshold); even.set(s.even); invert.set(s.invert); bg.set(s.bg); stack.set(s.stack); sil.set(s.silhouette); fill.set(s.fill); ink.show(); width.set(s.width || ''); unit.set(s.unit); pdf.set(s.pdf); dxf.set(s.dxf);
    drop.classList.toggle('prG-small', !!pic); fileLine.hidden = !pic; removeBtn.hidden = !pic; drop.querySelector('.bz-drop-t').textContent = pic ? 'Drop another picture to replace it' : 'Drop a picture here';
    syncControls(); syncSize(); syncExport();
  }

  // ---------------------------------------------------------------- export
  async function build() {
    if (!pic) throw userError('Add a picture first, or load the sample data.');
    if (!okSize()) throw userError('Enter a width above 0, up to 400 inches.');
    await run();
    if (resKey !== traceKey() || !res) throw userError('The trace was stopped or did not finish. Choose "Trace again", then export.');
    if (res.empty) throw userError('There is nothing to export yet. Change the settings until shapes appear.');
    const a = art(), size = { unit: s.unit, w: s.width, h: s.width * pic.H / pic.W }, name = fileSafe(baseName(pic.name)) || 'picture', files = [{ name: name + '.svg', blob: new Blob([toSVG(a, size)], { type: 'image/svg+xml' }) }];
    if (s.pdf || s.dxf) {
      if (!window.fflate) await loadScript(VENDOR() + 'fflate.js');
      if (s.pdf) files.push({ name: name + '.pdf', blob: await toPDF(a, size) });
      if (s.dxf) files.push({ name: name + '.dxf', blob: new Blob([toDXF(a, size)], { type: 'application/dxf' }) });
    }
    if (files.length === 1) return { files };
    return { files: [{ name: name + '-vector.zip', blob: await zipBlob(files) }] };
  }
  const exp = exporter(gate, { label: 'Export SVG', sig: () => traceKey() + JSON.stringify([s.ink, s.recolor, s.unit, s.width, s.pdf, s.dxf]), build });

  // ---------------------------------------------------------------- layout
  const top = h('div', { class: 'prG-top' }, drop, dropErr, h('div', { class: 'prG-under' }, fileLine, fileBar));
  const side = h('section', { class: 'card panel prG-preview', 'aria-label': 'Preview and export' }, h('div', { class: 'prG-stagewrap' }, stage, progress), slider, views, zoomHelp, stats, h('div', { class: 'prG-action' }, exp, contents, h('div', { class: 'prG-row prG-mid' }, status, again)), notes);
  const form = h('div', { class: 'bz-form prG-form' },
    panel('Trace settings', mode.el, colors.el, pcolors.el, threshold.el, detail.el, smooth.el, even.el, invert.el, calm.el, bg.el, sil.el, fill.el, ink.el),
    palette,
    panel('Output', stack.el, h('div', { class: 'bz-2 prG-size' }, width.el, unit.el), tall, pdf.el, dxf.el, h('p', { class: 'help prG-tight' }, 'SVG is a format that Cricut Design Space, Silhouette Studio Designer Edition, Illustrator, Inkscape and Figma can import. This tool is not affiliated with those brands.')));
  container.replaceChildren(h('div', { class: 'prG-grid' }, top, h('div', { class: 'prG-side' }, side), form));
  syncAll(); syncView(); drawStats(); drawPalette();
  idbGet(KEY).then(r => { if (r && r.blob && !pic && !loading) open(new File([r.blob], r.name, { type: r.blob.type }), { keep: true }); });
}
