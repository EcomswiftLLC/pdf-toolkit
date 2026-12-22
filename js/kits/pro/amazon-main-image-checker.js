// Main image checker and fixer. The photo is checked and repaired on this device; it is never uploaded.
import { h, icon, announce, panel, seg, check, range, debounce, store, canvasOf, previewOf, exporter, userError, fileSafe, fileDrop, loadScript, VENDOR } from './lib.js';
import { PRESETS, TYPE_NAME, fileFacts, measure, judge, fixImage, jpgOf } from './amazon-main-image-checker-core.js';

const MAX = 20;
const uiCopy = {
  intro: ['Pure white 255 background, with the off-white areas painted on your photo', 'How much of the frame the product fills', 'Pixel size, square shape, file type, size and color mode', 'Sharpness and parts cut off at the edges', 'Likely text, badges, borders and extra items'],
  rule: p => `${p.t}: ${p.white === 'required' ? 'white background expected' : 'white background advised'}, longest side ${p.min} px or more (${p.good} px preferred), up to ${p.mb} MB. Rules change and some categories differ, so check ${p.t}'s current image requirements.`,
};

// ---------------------------------------------------------------- background removal model (same steps as the background remover)
let sessionP = null;
const SIDE = 1024;
async function session(onText) {
  sessionP ||= (async () => {
    const dir = VENDOR() + 'bg/';
    await loadScript(dir + 'ort.wasm.min.js');
    const ort = window.ort;
    ort.env.wasm.wasmPaths = dir; ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.min(4, navigator.hardwareConcurrency || 1) : 1;
    let bytes = null, cache = null;
    const url = dir + 'isnet-q.onnx';
    try { cache = await caches.open('es-bg-v1'); const hit = await cache.match(url); if (hit) bytes = new Uint8Array(await hit.arrayBuffer()); } catch (e) { /* no cache in private windows */ }
    if (!bytes) {
      const r = await fetch(url);
      if (!r.ok) throw new Error('model ' + r.status);
      const total = Number(r.headers.get('content-length')) || 46360717, reader = r.body.getReader(), parts = []; let got = 0;
      for (;;) { const { done, value } = await reader.read(); if (done) break; parts.push(value); got += value.length; onText(`Loading the background remover once: ${Math.min(99, Math.round(got / total * 100))}%`); }
      bytes = new Uint8Array(got); let at = 0; for (const p of parts) { bytes.set(p, at); at += p.length; }
      try { await cache.put(url, new Response(bytes.slice())); } catch (e) { /* ignore */ }
    }
    onText('Starting…');
    return ort.InferenceSession.create(bytes, { executionProviders: ['wasm'], graphOptimizationLevel: 'all' });
  })().catch(e => { sessionP = null; throw e; });
  return sessionP;
}
async function cutout(src, onText) {
  const s = await session(onText), ort = window.ort;
  onText('Removing the background. This can take up to a minute on older computers.');
  await new Promise(r => setTimeout(r, 60));
  const small = canvasOf(SIDE, SIDE), sg = small.getContext('2d', { willReadFrequently: true });
  sg.fillStyle = '#fff'; sg.fillRect(0, 0, SIDE, SIDE); sg.drawImage(src, 0, 0, SIDE, SIDE);
  const px = sg.getImageData(0, 0, SIDE, SIDE).data, n = SIDE * SIDE, input = new Float32Array(3 * n);
  for (let i = 0; i < n; i++) { input[i] = px[i * 4] / 255 - 0.5; input[n + i] = px[i * 4 + 1] / 255 - 0.5; input[2 * n + i] = px[i * 4 + 2] / 255 - 0.5; }
  const out = await s.run({ [s.inputNames[0]]: new ort.Tensor('float32', input, [1, 3, SIDE, SIDE]) });
  const m = out[s.outputNames[0]].data;
  let lo = Infinity, hi = -Infinity; for (let i = 0; i < n; i++) { const v = m[i]; if (v < lo) lo = v; if (v > hi) hi = v; }
  const mask = sg.createImageData(SIDE, SIDE), k = 255 / (hi - lo || 1);
  for (let i = 0; i < n; i++) mask.data[i * 4 + 3] = (m[i] - lo) * k;
  sg.putImageData(mask, 0, 0);
  const res = canvasOf(src.width, src.height), g = res.getContext('2d');
  g.drawImage(src, 0, 0); g.globalCompositeOperation = 'destination-in'; g.imageSmoothingQuality = 'high'; g.drawImage(small, 0, 0, src.width, src.height);
  return res;
}

// ---------------------------------------------------------------- sample photo: an amber bottle, small and off center on a gray-white backdrop
function samplePhoto() {
  const c = canvasOf(1400, 1200), g = c.getContext('2d');
  g.fillStyle = 'rgb(244,243,240)'; g.fillRect(0, 0, 1400, 1200);
  const box = (x, y, w, hh, r, fill) => { g.fillStyle = fill; g.beginPath(); g.roundRect(x, y, w, hh, r); g.fill(); };
  const grad = (x, w, a, b, m) => { const l = g.createLinearGradient(x, 0, x + w, 0); l.addColorStop(0, a); l.addColorStop(0.32, b); l.addColorStop(1, m); return l; };
  box(452, 330, 124, 96, 44, grad(452, 124, '#2a2a30', '#6b6b76', '#17171b'));
  box(432, 410, 164, 96, 12, grad(432, 164, '#23232a', '#55555f', '#121216'));
  for (let x = 442; x < 590; x += 14) { g.fillStyle = 'rgba(255,255,255,.14)'; g.fillRect(x, 420, 4, 76); }
  box(470, 500, 88, 50, 6, grad(470, 88, '#6d3410', '#a85a1e', '#4a2008'));
  box(372, 538, 284, 480, [70, 70, 34, 34], grad(372, 284, '#6a300c', '#c46f26', '#451c05'));
  box(372, 660, 284, 240, 4, grad(372, 284, '#e9dfc9', '#fdf7e8', '#d8cbb0'));
  g.textAlign = 'center'; g.fillStyle = '#4a2a12';
  g.font = '700 46px Georgia, serif'; g.fillText('ARGAN', 514, 744);
  g.font = '400 30px Georgia, serif'; g.fillText('hair and skin oil', 514, 794);
  g.fillRect(454, 820, 120, 3); g.font = '600 24px system-ui, sans-serif'; g.fillText('100 ml', 514, 866);
  g.fillStyle = 'rgba(255,255,255,.22)'; g.beginPath(); g.roundRect(398, 556, 26, 440, 13); g.fill();
  return new Promise(res => c.toBlob(b => res(new File([b], 'sample-oil-bottle.jpg', { type: 'image/jpeg' })), 'image/jpeg', 0.95));
}

async function openPhoto(file) {
  if (file.size > 30 * 1024 * 1024) throw userError(`${file.name} is larger than 30 MB. Save a smaller copy and add it again.`);
  const facts = await fileFacts(file);
  if (facts.type === 'tiff' || facts.type === 'heic') throw userError(`Browsers cannot open ${TYPE_NAME[facts.type]} files. Save ${file.name} as JPG or PNG and add it again.`);
  if (facts.type === 'unknown') throw userError(`${file.name} is not a picture this tool can read. Use JPG, PNG, WebP, GIF or BMP.`);
  let bm;
  try { bm = await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch (e) { throw userError(`${file.name} could not be opened. It may be damaged. Save it again and retry.`); }
  const W = bm.width, H = bm.height;
  if (W < 50 || H < 50) throw userError(`${file.name} is only ${W} × ${H} px. Add the full-size photo.`);
  const k = Math.min(1, 3000 / Math.max(W, H)), src = canvasOf(W * k, H * k), g = src.getContext('2d');
  g.imageSmoothingQuality = 'high'; g.drawImage(bm, 0, 0, src.width, src.height); bm.close();
  const m = measure(src);
  m.W = W; m.H = H; // the report speaks about the file as it is, not the working copy
  return { name: file.name, facts, src, m, cut: null };
}

const baseOf = name => fileSafe(String(name).replace(/\.[^.]+$/, '')) || 'photo';
const STATUS = { pass: ['check', 'Pass'], warn: ['alert', 'Check'], fail: ['x', 'Fix'] };

export function mountImageCheck(container, { slug, gate }) {
  const s = store.load(slug, { preset: 'amazon', bg: 'whiten', reach: 24, center: true, fill: 87, sharp: false });
  const items = [];
  let cur = 0, view = 'compare', split = 50, ver = 0, busy = false, after = null;
  const preset = () => PRESETS.find(p => p.id === s.preset) || PRESETS[0];

  const status = h('p', { class: 'bz-sum', role: 'status' });
  const stage = h('div', { class: 'bz-stage prB-stage' });
  const readout = h('p', { class: 'prB-readout' });
  const corners = h('div', { class: 'prB-corners' });
  const thumbs = h('div', { class: 'bz-pager prB-thumbs', role: 'group', 'aria-label': 'Your photos' });
  const report = h('div', { class: 'prB-report' });
  const fixNote = h('div', { class: 'prB-fixnote', role: 'status' });

  // ---- viewer
  const square = (src, side) => { const c = canvasOf(side, side), g = c.getContext('2d'), k = Math.min(side / src.width, side / src.height); g.imageSmoothingQuality = 'high'; g.drawImage(src, (side - src.width * k) / 2, (side - src.height * k) / 2, src.width * k, src.height * k); c.className = 'prB-shot'; return c; };
  function heatView(it) {
    const { m } = it, c = canvasOf(m.w, m.h), g = c.getContext('2d');
    g.drawImage(it.src, 0, 0, m.w, m.h);
    const img = g.getImageData(0, 0, m.w, m.h), d = img.data, tint = [null, [255, 196, 0], [255, 112, 0], [225, 20, 110]];
    for (let i = 0; i < m.heat.length; i++) { const t = tint[m.heat[i]]; if (t) for (let c = 0; c < 3; c++) d[i * 4 + c] = d[i * 4 + c] * 0.3 + t[c] * 0.7; }
    g.putImageData(img, 0, 0);
    g.lineWidth = Math.max(2, m.w / 300); g.strokeStyle = '#4558E8'; g.setLineDash([g.lineWidth * 3, g.lineWidth * 2]);
    for (const b of [...m.words, ...m.items]) g.strokeRect(b.x0 - 4, b.y0 - 4, b.x1 - b.x0 + 9, b.y1 - b.y0 + 9);
    if (m.box) { g.strokeStyle = '#0F766E'; g.setLineDash([]); g.strokeRect(m.box.x0, m.box.y0, m.box.x1 - m.box.x0 + 1, m.box.y1 - m.box.y0 + 1); }
    const out = previewOf(c, 640); out.className = 'prB-shot'; return square(out, 640);
  }
  function drawStage() {
    const it = items[cur];
    readout.textContent = '';
    if (!it) {
      stage.replaceChildren(h('div', { class: 'bz-holder' }, icon('img2pdf'), h('p', {}, 'Add a photo to see its score, the off-white areas and a fixed version beside it.')));
      return;
    }
    const before = square(it.src, 640);
    before.setAttribute('role', 'img'); before.setAttribute('aria-label', 'Your photo as uploaded');
    if (view === 'heat') {
      const c = heatView(it); c.setAttribute('role', 'img'); c.setAttribute('aria-label', 'Off-white areas of your photo painted in yellow, orange and pink');
      stage.replaceChildren(h('div', { class: 'prB-frame' }, c));
    } else if (view === 'thumb') {
      const one = (label, src) => { const c = square(src, 170); c.setAttribute('role', 'img'); c.setAttribute('aria-label', label + ' as a small search result'); return h('figure', { class: 'prB-card' }, c, h('figcaption', {}, label)); };
      stage.replaceChildren(h('div', { class: 'prB-cards' }, one('Now', it.src), after ? one('Fixed', after.preview) : null));
    } else if (!after) {
      stage.replaceChildren(h('div', { class: 'prB-frame' }, before));
    } else {
      const fixed = square(after.preview, 640); fixed.classList.add('prB-after');
      fixed.setAttribute('role', 'img'); fixed.setAttribute('aria-label', 'Reduced preview of the fixed photo');
      const line = h('div', { class: 'prB-line', 'aria-hidden': 'true' });
      const frame = h('div', { class: 'prB-frame' }, before, fixed, line, h('span', { class: 'prB-tag l' }, 'Now'), h('span', { class: 'prB-tag r' }, 'Fixed'));
      frame.style.setProperty('--split', split + '%');
      const slider = h('input', { type: 'range', class: 'prB-split', min: 0, max: 100, value: split, 'aria-label': 'Compare: drag to show more of your photo or of the fixed one' });
      slider.addEventListener('input', () => { split = Number(slider.value); frame.style.setProperty('--split', split + '%'); });
      stage.replaceChildren(frame, slider);
    }
    const frame = stage.querySelector('.prB-frame');
    if (frame) {
      const read = e => {
        const r = frame.getBoundingClientRect(), fx = (e.clientX - r.left) / r.width, fy = (e.clientY - r.top) / r.height;
        const useAfter = view === 'compare' && after && fx * 100 > split;
        const src = useAfter ? after.preview : it.src, k = 1 / Math.max(src.width, src.height);
        const x = (fx - (1 - src.width * k) / 2) / (src.width * k), y = (fy - (1 - src.height * k) / 2) / (src.height * k);
        if (x < 0 || y < 0 || x >= 1 || y >= 1) { readout.textContent = ''; return; }
        const c = canvasOf(1, 1), g = c.getContext('2d', { willReadFrequently: true });
        g.fillStyle = '#fff'; g.fillRect(0, 0, 1, 1); g.imageSmoothingEnabled = false; g.drawImage(src, Math.floor(x * src.width), Math.floor(y * src.height), 1, 1, 0, 0, 1, 1);
        const [R, G, B] = g.getImageData(0, 0, 1, 1).data;
        readout.textContent = `${useAfter ? 'Fixed' : 'Now'}: RGB ${R}, ${G}, ${B}${R === 255 && G === 255 && B === 255 ? ' (pure white)' : ''}`;
      };
      frame.addEventListener('pointermove', read); frame.addEventListener('pointerdown', read);
    }
  }
  function drawCorners() {
    const it = items[cur];
    corners.replaceChildren(...(it ? it.m.corners.map(c => {
      const ok = c.rgb.every(v => v === 255);
      return h('div', { class: 'prB-corner' + (ok ? ' ok' : '') }, h('i', { style: `background:rgb(${c.rgb})`, 'aria-hidden': 'true' }), h('span', {}, c.t), h('b', {}, c.rgb.join(' ')));
    }) : []));
    corners.setAttribute('aria-label', 'Corner colors of your photo');
  }

  // ---- report
  const ring = (score, label) => h('div', { class: 'prB-ring ' + (score >= 90 ? 'good' : score >= 65 ? 'mid' : 'bad'), style: `--v:${score}` }, h('b', {}, String(score)), h('span', {}, label));
  const checkRow = c => h('li', { class: 'prB-check ' + c.status },
    h('span', { class: 'prB-badge' }, icon(STATUS[c.status][0], 'sm'), STATUS[c.status][1]),
    h('div', {}, h('h3', {}, c.title), h('p', {}, c.detail), c.fix ? h('p', { class: 'prB-how' }, c.fix) : null));
  function drawReport() {
    const it = items[cur], p = preset();
    if (!it) {
      report.replaceChildren(h('h2', {}, 'What gets checked'), h('ul', { class: 'prB-intro' }, uiCopy.intro.map(t => h('li', {}, icon('check', 'sm'), t))));
      return;
    }
    const r = judge(it.m, it.facts, p);
    const open = r.checks.filter(c => c.status !== 'pass'), passed = r.checks.filter(c => c.status === 'pass');
    const verdict = r.fails ? `${r.fails} to fix${r.warns ? `, ${r.warns} to check` : ''}` : r.warns ? `${r.warns} to check` : 'All checks passed';
    const sumText = () => [`${p.t} image check: ${it.name}`, `Score ${r.score} of 100. ${verdict}.`, ...r.checks.map(c => `${STATUS[c.status][1].toUpperCase()}  ${c.title}: ${c.detail}${c.fix ? ' How to fix: ' + c.fix : ''}`), 'Checked in your browser. Image rules change, so confirm against the marketplace\'s current requirements.'].join('\n');
    const copy = h('button', { class: 'btn btn-quiet btn-sm', type: 'button', onclick: async () => {
      try { await navigator.clipboard.writeText(sumText()); copy.replaceChildren(icon('check', 'sm'), 'Report copied'); announce('Report copied.'); }
      catch (e) { announce('Could not copy the report.'); copy.replaceChildren(icon('alert', 'sm'), 'Copy blocked by browser'); }
    } }, icon('copy', 'sm'), 'Copy report');
    report.replaceChildren(
      h('div', { class: 'prB-scores' }, ring(r.score, 'Now'), after ? h('span', { class: 'prB-arrow' }, icon('right')) : null, after ? ring(after.result.score, 'Fixed') : null,
        h('div', { class: 'prB-verdict' }, h('h2', {}, verdict), h('p', {}, `${p.t} ${p.sub.toLowerCase()} rules`))),
      open.length ? h('ul', { class: 'prB-list' }, open.map(checkRow)) : h('p', { class: 'prB-clean' }, 'Nothing needs attention in your photo.'),
      passed.length ? h('details', { class: 'prB-passed' }, h('summary', {}, `${passed.length} ${passed.length === 1 ? 'check' : 'checks'} passed`), h('ul', { class: 'prB-list' }, passed.map(checkRow))) : null,
      h('div', {}, copy));
  }

  // ---- fix and preview
  let chain = Promise.resolve(); // the model runs one photo at a time
  function getCut(it) {
    const next = chain.then(async () => { if (!it.cut) it.cut = await cutout(it.src, t => { status.textContent = t; }); return it.cut; });
    chain = next.catch(() => {});
    return next;
  }
  async function makeFixed(it) {
    const p = preset();
    const cut = s.bg === 'remove' ? await getCut(it) : null;
    const canvas = fixImage(it.src, cut, s, p.out);
    const blob = await jpgOf(canvas, p.mb);
    return { canvas, blob };
  }
  let token = 0;
  const refix = debounce(async () => {
    const it = items[cur], mine = ++token;
    store.save(slug, s);
    after = null; fixNote.replaceChildren();
    if (!it) { drawStage(); drawReport(); return; }
    if (busy) return;
    busy = true; status.textContent = 'Working on your photo…';
    await new Promise(r => setTimeout(r, 40));
    try {
      const { canvas, blob } = await makeFixed(it);
      if (mine === token && items[cur] === it) {
        const m = measure(canvas), result = judge(m, { type: 'jpeg', bytes: blob.size, mode: 'RGB', profile: 'sRGB', animated: false }, preset());
        after = { preview: previewOf(canvas, 640), result };
        const left = result.checks.filter(c => c.status !== 'pass').map(c => c.title.replace(' (estimate)', '').toLowerCase());
        const notes = [];
        if (left.length) notes.push(`Still to look at after fixing: ${left.join(', ')}.`);
        if (s.bg === 'keep' && judge(it.m, it.facts, preset()).checks.some(c => c.id === 'white' && c.status !== 'pass')) notes.push('The backdrop is left as it is. Choose "Whiten near-white" or "Remove background" to make it white.');
        if (canvas.enlarged > 1.6) notes.push(`The product is enlarged ${canvas.enlarged.toFixed(1)} times, so it may look soft. A larger photo gives a better result.`);
        fixNote.replaceChildren(...(notes.length ? [h('div', { class: 'alert warn' }, icon('alert'), h('div', {}, notes.map(n => h('p', {}, n))))] : []));
        status.textContent = `Fixed version ready: ${preset().out} × ${preset().out} px sRGB JPG, score ${result.score}.`;
      }
    } catch (e) {
      status.textContent = e.user ? e.message : s.bg === 'remove' ? 'The background could not be removed on this device. Choose "Whiten near-white", or use a recent version of Chrome or Edge.' : 'This photo could not be processed. Try a smaller copy of it.';
    }
    busy = false;
    drawStage(); drawReport();
    if (mine !== token) refix();
  }, 220);

  function show() {
    after = null;
    thumbs.replaceChildren(...(items.length > 1 ? items.map((x, i) => {
      const r = judge(x.m, x.facts, preset());
      const c = square(x.src, 96); c.setAttribute('aria-hidden', 'true');
      return h('button', { class: 'prB-thumb', type: 'button', 'aria-pressed': String(i === cur), 'aria-label': `${x.name}, score ${r.score}`, onclick: () => { cur = i; show(); } }, c, h('b', { class: r.fails ? 'bad' : r.warns ? 'mid' : 'good' }, String(r.score)));
    }) : []));
    workspace.classList.toggle('empty', !items.length);
    fixPanel.hidden = exportPanel.hidden = !items.length;
    drawStage(); drawCorners(); drawReport(); refix();
    count.textContent = items.length > 1 ? `${items.length} photos in this set. Every photo gets the same fix settings.` : '';
  }

  async function add(files) {
    const room = MAX - items.length;
    const list = files.slice(0, room), problems = [];
    if (files.length > room) problems.push(`You can work on ${MAX} photos at a time.`);
    for (let i = 0; i < list.length; i++) {
      status.textContent = `Checking ${list.length > 1 ? `photo ${i + 1} of ${list.length}` : 'your photo'}…`;
      await new Promise(r => setTimeout(r, 20));
      try { items.push(await openPhoto(list[i])); cur = items.length - 1; ver++; }
      catch (e) { problems.push(e.user ? e.message : `${list[i].name} could not be checked. Try saving it as JPG.`); }
    }
    drop.classList.toggle('prB-compact', !!items.length);
    errors.replaceChildren(...(problems.length ? [h('div', { class: 'alert err', role: 'alert' }, icon('alert'), h('div', {}, problems.map(p => h('p', {}, p))))] : []));
    status.textContent = '';
    show();
    if (items[cur]) announce(`${items[cur].name} checked. Score ${judge(items[cur].m, items[cur].facts, preset()).score} of 100.`);
  }

  // ---- controls
  const drop = fileDrop({ title: 'Drop product photos here', hint: `JPG or PNG, up to ${MAX} at a time. They stay on your device.`, accept: 'image/*,.tif,.tiff,.heic', multiple: true, onFiles: add, button: 'Choose photos' });
  const errors = h('div', {}), count = h('p', { class: 'help' });
  const sample = h('button', { class: 'btn btn-quiet btn-sm', type: 'button', onclick: async () => { sample.disabled = true; await add([await samplePhoto()]); sample.disabled = false; } }, icon('img2pdf', 'sm'), 'Load sample data');
  const reset = h('button', { class: 'btn btn-text', type: 'button', onclick: () => { items.length = 0; cur = 0; ver++; drop.classList.remove('prB-compact'); errors.replaceChildren(); status.textContent = ''; show(); } }, 'Start again');
  const marks = h('div', { class: 'prB-markets', role: 'group', 'aria-label': 'Check against' }, PRESETS.map(p => h('button', {
    class: 'bz-preset', type: 'button', 'data-id': p.id, 'aria-pressed': String(s.preset === p.id), onclick: () => {
      s.preset = p.id; marks.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.id === p.id))); ruleNote.textContent = uiCopy.rule(preset()); show(); } },
    h('strong', {}, p.t), h('span', {}, `${p.out} × ${p.out} export`))));
  const ruleNote = h('p', { class: 'help' }, uiCopy.rule(preset()));

  const views = seg({ label: 'View', value: view, choices: [{ v: 'compare', t: 'Before and after' }, { v: 'heat', t: 'Off-white map', d: 'Yellow is almost white, orange is visibly gray, pink is far from white. Dashed boxes mark possible overlays.' }, { v: 'thumb', t: 'Search thumbnail', d: 'Roughly how small the product looks in search results.' }], onInput: v => { view = v; drawStage(); } });

  const bg = seg({ label: 'Background', value: s.bg, choices: [
    { v: 'whiten', t: 'Whiten near-white', d: 'Fast. Best when the backdrop is already close to white.' },
    { v: 'remove', t: 'Remove background', d: 'For gray, colored or busy backdrops. Downloads a 46 MB model once, then runs on your device. Check the edges.' },
    { v: 'keep', t: 'Keep as is' }], onInput: v => { s.bg = v; reach.el.hidden = v !== 'whiten'; refix(); } });
  const reach = range({ label: 'Whitening reach', min: 8, max: 60, value: s.reach, format: v => v < 18 ? 'Gentle' : v < 34 ? 'Medium' : 'Strong', help: 'Stronger removes grayer shading, and may eat into very pale products.', onInput: v => { s.reach = v; refix(); } });
  reach.el.hidden = s.bg !== 'whiten';
  const center = check({ label: 'Center and resize the product', value: s.center, onInput: v => { s.center = v; fill.el.hidden = !v; refix(); } });
  const fill = range({ label: 'Product fill', min: 70, max: 95, value: s.fill, format: v => v + '%', onInput: v => { s.fill = v; refix(); } });
  fill.el.hidden = !s.center;
  const sharp = check({ label: 'Sharpen slightly', value: s.sharp, onInput: v => { s.sharp = v; refix(); } });

  const exp = exporter(gate, { label: 'Export fixed images', sig: () => JSON.stringify([ver, s]),
    build: async () => {
      if (!items.length) throw userError('Add a photo first.');
      const p = preset(), files = [], used = new Set();
      try {
        for (let i = 0; i < items.length; i++) {
          status.textContent = items.length > 1 ? `Preparing photo ${i + 1} of ${items.length}…` : 'Preparing your photo…';
          await new Promise(r => setTimeout(r, 20));
          const { blob } = await makeFixed(items[i]);
          let name = `${baseOf(items[i].name)}-${p.id}-main-${p.out}.jpg`;
          for (let n = 2; used.has(name); n++) name = `${baseOf(items[i].name)}-${p.id}-main-${p.out}-${n}.jpg`;
          used.add(name); files.push({ name, blob });
        }
      } catch (e) { throw e.user ? e : userError(s.bg === 'remove' ? 'The background could not be removed on this device. Choose another background option and export again.' : 'The images could not be built. Try fewer or smaller photos.'); }
      status.textContent = `${files.length} ${files.length === 1 ? 'image' : 'images'} prepared.`;
      return { files, zip: 'amazon-images' };
    } });

  const fixPanel = panel('Fix it', bg.el, reach.el, center.el, fill.el, sharp.el);
  fixPanel.classList.add('prB-fix');
  const exportPanel = h('section', { class: 'card panel bz-preview prB-export', 'aria-label': 'Export' }, h('h2', {}, 'Fixed images'), count, fixNote, status, exp);
  const workspace = h('div', { class: 'bz-grid prB-grid' },
    h('div', { class: 'bz-form prB-col' }, h('section', { class: 'card panel bz-preview prB-view', 'aria-label': 'Preview' }, views.el, stage, readout, corners, thumbs), fixPanel),
    h('div', { class: 'bz-form prB-col' }, h('section', { class: 'card panel bz-preview prB-rep', 'aria-label': 'Check report' }, report), exportPanel));

  container.replaceChildren(h('div', { class: 'prB-tool' },
    h('div', { class: 'prB-top' }, h('div', { class: 'prB-add' }, drop, errors, h('div', { class: 'prB-row' }, sample, reset)),
      h('div', { class: 'prB-pick' }, h('h2', {}, 'Check against'), marks, ruleNote)),
    workspace));
  show();
}
