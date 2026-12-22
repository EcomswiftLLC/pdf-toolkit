// Packaging box template maker: inner size in, print ready dieline out (PDF, SVG, DXF).
import { h, icon, announce, panel, select, seg, check, field, debounce, store, exporter, userError, zipBlob, canvasOf } from './lib.js';
import { STYLES, SHEETS, buildBox, boundsOf, fitsSheet, tiling } from './packaging-box-template-maker-geo.js';
import { render3d } from './packaging-box-template-maker-3d.js';
import { COLORS, arrange, safeInset, fmtLen, toSVG, toDXF, fullSizePdf, printPdf } from './packaging-box-template-maker-files.js';

const MATERIALS = [
  { v: '0.4', t: 'Paperboard, 0.4 mm' }, { v: '0.6', t: 'Heavy card, 0.6 mm' },
  { v: '1.6', t: 'E-flute, 1.6 mm' }, { v: '3', t: 'B-flute, 3 mm' }, { v: 'own', t: 'Own thickness' },
];
const DEFAULT = { style: 'ste', unit: 'mm', L: 80, W: 45, H: 120, T: 0.4, mat: '0.4', bleed: 3, safe: 3, paper: 'a4', dims: true, thumb: true, lidH: 25 };
const SAMPLES = [
  { style: 'mailer', L: 220, W: 160, H: 60, T: 1.6, mat: '1.6', paper: 'a4' },
  { style: 'ste', L: 70, W: 45, H: 130, T: 0.4, mat: '0.4', paper: 'a4' },
  { style: 'tray', L: 160, W: 110, H: 40, T: 0.6, mat: '0.6', paper: 'a3', lidH: 20 },
  { style: 'sleeve', L: 120, W: 90, H: 30, T: 0.4, mat: '0.4', paper: 'a4' },
];

export function mountBoxes(container, { slug = 'packaging-box-template-maker', gate } = {}) {
  const s = store.load(slug, DEFAULT);
  if (!STYLES[s.style]) s.style = 'ste';
  if (!SHEETS[s.paper]) s.paper = 'a4';
  let box = null, problem = '';
  const view = { t: 1, yaw: -0.6, pitch: 0.45 };

  // ---------- inputs
  const toShow = mm => (s.unit === 'in' ? Math.round(mm / 25.4 * 1000) / 1000 : Math.round(mm * 100) / 100);
  const fromShow = v => (s.unit === 'in' ? v * 25.4 : v);
  const LIMITS = { L: [15, 1000], W: [15, 1000], H: [10, 1000], T: [0.1, 8], bleed: [0, 10], safe: [0, 15], lidH: [8, 300] };
  const NAMES = { L: 'Length', W: 'Width', H: 'Height', T: 'Thickness', bleed: 'Bleed', safe: 'Safe zone', lidH: 'Lid height' };
  const inputs = {};
  const make = (key, label, help) => {
    const f = field({ label, type: 'number', step: 'any', min: 0, help, value: toShow(s[key]), onInput: () => { const v = f.num(); s[key] = Number.isFinite(v) ? fromShow(v) : NaN; if (key === 'T') { s.mat = 'own'; material.set('own'); } update(); } });
    inputs[key] = f; return f;
  };
  make('L', 'Length'); make('W', 'Width'); make('H', 'Height'); make('T', 'Material thickness'); make('bleed', 'Bleed'); make('safe', 'Safe zone'); make('lidH', 'Lid height');
  function labels() {
    for (const [k, f] of Object.entries(inputs)) f.el.querySelector('label').textContent = `${NAMES[k]} (${s.unit})`;
  }
  const fill = () => { for (const [k, f] of Object.entries(inputs)) f.set(toShow(s[k])); };
  const unit = seg({ label: 'Units', value: s.unit, choices: [{ v: 'mm', t: 'Millimetres' }, { v: 'in', t: 'Inches' }], onInput: v => {
    for (const k of Object.keys(inputs)) if (!Number.isFinite(s[k])) s[k] = DEFAULT[k];
    s.unit = v; fill(); labels(); update();
  } });
  const material = select({ label: 'Material', value: s.mat, choices: MATERIALS, onInput: v => { s.mat = v; if (v !== 'own') { s.T = Number(v); inputs.T.set(toShow(s.T)); } update(); } });
  const cards = h('div', { class: 'pra-styles', role: 'group', 'aria-label': 'Box style' }, Object.entries(STYLES).map(([key, o]) => {
    const ic = canvasOf(112, 84); ic.setAttribute('aria-hidden', 'true');
    const demo = buildBox({ style: key, L: 80, W: 50, H: key === 'mailer' || key === 'tray' ? 30 : 90, T: 0.5, thumb: true, lidH: 15 });
    drawFlat(ic, demo, { bleed: 0, safe: 0 }, 3);
    return h('button', { class: 'pra-style', type: 'button', 'data-style': key, 'aria-pressed': String(s.style === key), onclick: () => { s.style = key; update(); } }, ic, h('strong', {}, o.t));
  }));
  const styleNote = h('p', { class: 'help' });
  const thumb = check({ label: 'Add a thumb cut at both ends', value: s.thumb, onInput: v => { s.thumb = v; update(); } });
  const dims = check({ label: 'Include panel names and dimensions (own layer)', value: s.dims, onInput: v => { s.dims = v; update(); } });
  const paper = select({ label: 'Paper for the printable pages', value: s.paper, choices: Object.entries(SHEETS).map(([v, o]) => ({ v, t: o.t })), onInput: v => { s.paper = v; update(); } });
  let sampleAt = 0;
  const sample = h('button', { class: 'btn btn-quiet', type: 'button', onclick: () => {
    Object.assign(s, SAMPLES[sampleAt++ % SAMPLES.length]);
    fill(); material.set(s.mat); paper.set(s.paper); update();
    announce('Sample loaded: ' + STYLES[s.style].t);
  } }, icon('file', 'sm'), 'Load sample data');

  // ---------- 2D preview (a small picture, not the file itself)
  function drawFlat(canvas, b, o, scale) {
    const pieces = arrange(b, o.bleed, 'mm'), g = canvas.getContext('2d');
    const W = Math.max(...pieces.map(p => p.x + p.w + o.bleed)), H = Math.max(...pieces.map(p => p.y + p.h + o.bleed));
    const k = Math.min((canvas.width - 2 * scale * 2) / W, (canvas.height - 2 * scale * 2) / H);
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, canvas.width, canvas.height);
    g.setTransform(k, 0, 0, k, (canvas.width - W * k) / 2, (canvas.height - H * k) / 2);
    const trace = (pts, close) => { g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); if (close) g.closePath(); };
    g.lineJoin = 'round';
    if (o.bleed > 0) { g.fillStyle = g.strokeStyle = COLORS.bleed; g.lineWidth = o.bleed * 2; for (const p of pieces) for (const q of p.polys) { trace(q, true); g.fill(); g.stroke(); } }
    g.fillStyle = '#fff'; for (const p of pieces) for (const q of p.polys) { trace(q, true); g.fill(); }
    if (o.safe > 0) { g.strokeStyle = COLORS.safe; g.lineWidth = 0.9 / k; g.setLineDash([2 / k, 2.5 / k]); for (const p of pieces) for (const r of p.safeRects) { const i = safeInset(r, o.safe); if (i) g.strokeRect(i[0], i[1], i[2] - i[0], i[3] - i[1]); } }
    g.lineWidth = 1.5 / k * Math.min(1, scale / 2.5); g.setLineDash([]); g.strokeStyle = COLORS.cut;
    for (const p of pieces) for (const c of p.cuts) { trace(c); g.stroke(); }
    g.strokeStyle = COLORS.crease; g.setLineDash([5 / k, 3 / k]);
    for (const p of pieces) for (const c of p.folds) { trace(c); g.stroke(); }
    g.setLineDash([]); g.setTransform(1, 0, 0, 1, 0, 0);
  }
  const flat = canvasOf(700, 520); flat.className = 'bz-canvas pra-flat'; flat.setAttribute('role', 'img');
  const legend = h('ul', { class: 'pra-legend' }, [['cut', 'Cut'], ['crease', 'Fold'], ['bleed', 'Bleed'], ['safe', 'Safe zone']].map(([k, t]) => h('li', { class: 'pra-k-' + k }, t)));
  const three = canvasOf(700, 460); three.className = 'pra-3d'; three.setAttribute('role', 'img'); three.setAttribute('tabindex', '0');
  three.setAttribute('aria-label', 'Folded 3D preview. Drag, or use the arrow keys, to turn it.');
  let raf = 0;
  const draw3d = () => {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(() => {
      if (!box) { three.getContext('2d').clearRect(0, 0, three.width, three.height); return; }
      const kraft = s.T >= 1;
      render3d(three, box.pieces, { ...view, outside: kraft ? [214, 176, 128] : [246, 243, 236], inside: kraft ? [190, 154, 110] : [199, 190, 174] });
    });
  };
  three.addEventListener('pointerdown', e => {
    e.preventDefault(); three.focus({ preventScroll: true });
    let x = e.clientX, y = e.clientY;
    const move = ev => { view.yaw += (ev.clientX - x) * 0.01; view.pitch = Math.min(1.5, Math.max(-1.5, view.pitch + (ev.clientY - y) * 0.01)); x = ev.clientX; y = ev.clientY; draw3d(); };
    const up = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up); };
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
  });
  three.addEventListener('keydown', e => {
    const d = { ArrowLeft: [-0.15, 0], ArrowRight: [0.15, 0], ArrowUp: [0, -0.12], ArrowDown: [0, 0.12] }[e.key]; if (!d) return;
    e.preventDefault(); view.yaw += d[0]; view.pitch = Math.min(1.5, Math.max(-1.5, view.pitch + d[1])); draw3d();
  });
  const foldIn = h('input', { type: 'range', class: 'rg', min: 0, max: 100, value: 100, id: 'pra-fold' });
  foldIn.addEventListener('input', () => { cancelAnimationFrame(anim); view.t = foldIn.value / 100; draw3d(); });
  let anim = 0;
  const play = h('button', { class: 'btn btn-quiet btn-sm pra-tool', type: 'button', onclick: () => {
    cancelAnimationFrame(anim);
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { view.t = 1; foldIn.value = 100; draw3d(); return; }
    let start = 0;
    const step = now => { start ||= now; view.t = Math.min(1, (now - start) / 3200); foldIn.value = Math.round(view.t * 100); draw3d(); if (view.t < 1) anim = requestAnimationFrame(step); };
    anim = requestAnimationFrame(step);
  } }, icon('rotr', 'sm'), 'Play folding');

  // ---------- results
  const status = h('p', { class: 'bz-sum', role: 'status' }), alert = h('div', { class: 'alerts' });
  const fits = h('ul', { class: 'pra-fits', 'aria-label': 'Which paper sizes fit' });
  const need = h('p', { class: 'pra-need' });
  const spec = h('dl', { class: 'pra-spec' });
  const flatStage = h('div', { class: 'pra-board' }, flat);

  function validate() {
    let msg = '';
    for (const [k, f] of Object.entries(inputs)) {
      const used = k !== 'lidH' || s.style === 'tray';
      const [lo, hi] = LIMITS[k], v = s[k];
      const bad = used && !(Number.isFinite(v) && v >= lo - 1e-6 && v <= hi + 1e-6);
      f.error(bad ? `Enter ${toShow(lo)} to ${toShow(hi)} ${s.unit}.` : '');
      if (bad && !msg) msg = `Fix ${NAMES[k].toLowerCase()} to see the dieline.`;
    }
    if (!msg && s.T > Math.min(s.L, s.W, s.H) / 8) msg = 'The material is too thick for a box this small. Choose a thinner material or a larger box.';
    if (!msg && s.style === 'mailer' && (s.W < 40 || s.H < 15 || s.L < 40)) msg = `A mailer box needs at least ${toShow(40)} x ${toShow(40)} x ${toShow(15)} ${s.unit} inside so the locks can work.`;
    return msg;
  }
  const titleOf = () => `${STYLES[s.style].t} ${fmtLen(s.L, s.unit)} x ${fmtLen(s.W, s.unit)} x ${fmtLen(s.H, s.unit)} ${s.unit}`;
  const opts = () => ({ bleed: s.bleed, safe: s.safe, dims: s.dims, unit: s.unit, title: titleOf() + ' dieline' });

  const paint = debounce(() => {
    draw3d();
    if (!box) { flatStage.hidden = true; need.textContent = ''; fits.replaceChildren(); spec.replaceChildren(); status.textContent = ''; return; }
    flatStage.hidden = false;
    drawFlat(flat, box, s, 4);
    flat.setAttribute('aria-label', 'Flat preview of the ' + STYLES[s.style].t + ' dieline with cut and fold lines');
    const sizes = box.pieces.map(p => { const b = boundsOf(p); return { name: p.name, w: b.w + 2 * s.bleed, h: b.h + 2 * s.bleed }; });
    need.replaceChildren(...sizes.map(z => h('span', {}, h('strong', {}, `${fmtLen(z.w, s.unit)} x ${fmtLen(z.h, s.unit)} ${s.unit}`), `${z.name.toLowerCase()} sheet size needed${s.bleed > 0 ? ', bleed included' : ''}`)));
    fits.replaceChildren(...Object.entries(SHEETS).map(([key, sh]) => {
      const ok = sizes.every(z => fitsSheet(z.w, z.h, sh));
      const pages = sizes.reduce((a, z) => { const g = tiling(z.w, z.h, sh); return a + g.cols * g.rows; }, 0);
      return h('li', { class: (ok ? 'ok' : 'no') + (key === s.paper ? ' on' : '') }, h('strong', {}, sh.t), h('span', {}, ok ? 'Fits' : `${pages} pages, taped`));
    }));
    const u = v => fmtLen(v, s.unit);
    spec.replaceChildren(...box.spec.flatMap(([name, a, b]) => [h('dt', {}, name), h('dd', {}, b === undefined ? `${u(a)} ${s.unit}` : `${u(a)} x ${u(b)} ${s.unit}`)]));
    status.textContent = titleOf() + ' (inside size).';
  }, 90);

  function update() {
    store.save(slug, { ...s, ...Object.fromEntries(Object.keys(inputs).map(k => [k, Number.isFinite(s[k]) ? s[k] : DEFAULT[k]])) });
    for (const b of cards.children) b.setAttribute('aria-pressed', String(b.dataset.style === s.style));
    styleNote.textContent = STYLES[s.style].d;
    thumb.el.hidden = s.style !== 'sleeve'; inputs.lidH.el.hidden = s.style !== 'tray';
    problem = validate();
    box = problem ? null : buildBox(s);
    alert.replaceChildren(...(problem ? [h('div', { class: 'alert warn', role: 'alert' }, icon('alert'), h('div', { style: 'min-width:0' }, problem))] : []));
    paint();
  }

  const exp = exporter(gate, {
    label: 'Export dieline files', sig: () => JSON.stringify(s),
    build: async () => {
      if (problem || !box) throw userError(problem || 'Enter the inside size of your box first.');
      const o = opts(), sheet = SHEETS[s.paper];
      const base = `${s.style}-box-${fmtLen(s.L, s.unit)}x${fmtLen(s.W, s.unit)}x${fmtLen(s.H, s.unit)}${s.unit}`;
      const files = [
        { name: `${base}-full-size.pdf`, blob: await fullSizePdf(box, o) },
        { name: `${base}-print-on-${s.paper}.pdf`, blob: await printPdf(box, o, sheet) },
        { name: `${base}.svg`, blob: new Blob([toSVG(box, o)], { type: 'image/svg+xml' }) },
        { name: `${base}.dxf`, blob: new Blob([toDXF(box, o)], { type: 'application/dxf' }) },
      ];
      return { files: [{ name: base + '-dieline.zip', blob: await zipBlob(files) }] };
    },
  });

  container.replaceChildren(h('div', { class: 'bz-grid pra-boxes' },
    h('div', { class: 'bz-form' },
      h('div', { class: 'pra-start' }, sample),
      panel('Box style', cards, styleNote, thumb.el),
      panel('Inside size', unit.el, h('div', { class: 'bz-3' }, inputs.L.el, inputs.W.el, inputs.H.el), inputs.lidH.el,
        h('p', { class: 'help' }, 'Measure the space the product needs, not the outside of the box.'),
        h('div', { class: 'bz-2' }, material.el, inputs.T.el)),
      panel('Print setup', h('div', { class: 'bz-2' }, inputs.bleed.el, inputs.safe.el), paper.el, dims.el)),
    h('div', { class: 'bz-side' }, h('section', { class: 'card panel bz-preview', 'aria-label': 'Preview' },
      h('h2', {}, 'Folded'), three,
      h('div', { class: 'pra-foldrow' }, h('label', { for: 'pra-fold' }, 'Fold'), foldIn, play),
      h('h2', {}, 'Flat dieline'), alert, flatStage, legend, status, need, fits,
      h('details', { class: 'pra-exact' }, h('summary', {}, 'Panel sizes'), spec),
      exp,
      h('p', { class: 'help' }, 'You get a zip with a full-size PDF, printable pages, SVG and DXF. Cut and fold one plain test copy before ordering a print run.')))));
  labels(); update();
}
