// Product photo tools: background remover (model runs in the browser) and marketplace photo resizer. Photos are never uploaded.
import { h, icon, panel, select, seg, range, announce, debounce } from '../ui.js';
import { canvasOf, previewOf, exporter, toBlob, readImage, dropzone, loadScript, VENDOR, fileSafe, userError, store } from './office-lib.js';

const baseOf = name => fileSafe(String(name).replace(/\.[^.]+$/, '')) || 'photo';

// ---------------------------------------------------------------- background remover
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
  onText('Removing the background… this can take up to a minute on older computers.');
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
function flatten(c, color) { const o = canvasOf(c.width, c.height), g = o.getContext('2d'); g.fillStyle = color; g.fillRect(0, 0, o.width, o.height); g.drawImage(c, 0, 0); return o; }

export function mountBgRemover(container, { gate }) {
  const items = []; // {name, cut}
  let backdrop = 'transparent', current = 0, working = false;
  const stage = h('div', { class: 'bz-stage bz-checker' }), status = h('p', { class: 'bz-sum', role: 'status' }), thumbs = h('div', { class: 'bz-pager' });
  const show = () => {
    const it = items[current];
    if (!it) { stage.replaceChildren(h('div', { class: 'bz-holder' }, icon('cut'), h('p', {}, 'Your cut-out photo appears here.'))); thumbs.replaceChildren(); return; }
    const pv = previewOf(backdrop === 'transparent' ? it.cut : flatten(it.cut, backdrop), 760);
    pv.setAttribute('aria-label', 'Preview of ' + it.name + ' without its background');
    stage.replaceChildren(pv);
    thumbs.replaceChildren(...(items.length > 1 ? items.map((x, i) => h('button', { class: 'bz-chip', type: 'button', 'aria-pressed': String(i === current), onclick: () => { current = i; show(); } }, x.name.slice(0, 22))) : []));
  };
  const add = async files => {
    if (working) return;
    working = true;
    const list = files.slice(0, 10 - items.length);
    if (!list.length) status.textContent = 'You can work on 10 photos at a time.';
    try {
      for (let i = 0; i < list.length; i++) {
        const src = await readImage(list[i], 3000);
        const cut = await cutout(src, t => { status.textContent = list.length > 1 ? `Photo ${i + 1} of ${list.length}. ${t}` : t; });
        items.push({ name: list[i].name, cut }); current = items.length - 1; show();
      }
      if (list.length) { status.textContent = `Done. ${items.length} ${items.length === 1 ? 'photo' : 'photos'} ready.`; announce(status.textContent); }
    } catch (e) {
      status.textContent = e.user ? e.message : 'The background could not be removed on this device. Try a smaller photo, or a recent version of Chrome or Edge.';
    } finally { working = false; }
  };
  const drop = dropzone({ title: 'Drop product photos here', hint: 'JPG, PNG or WebP, up to 10 at a time. They stay on your device.', multiple: true, onFiles: add, button: 'Choose photos' });
  const bg = seg({ label: 'Preview background', value: backdrop, choices: [{ v: 'transparent', t: 'Transparent' }, { v: '#ffffff', t: 'White' }], onInput: v => { backdrop = v; show(); } });
  let ver = 0;
  const exp = exporter(gate, { label: 'Export cut-out', sig: () => items.length + ':' + ver,
    build: async () => {
      if (!items.length) throw userError('Add a photo first.');
      const files = [];
      for (const it of items) {
        const png = await toBlob(it.cut), jpg = await toBlob(flatten(it.cut, '#ffffff'), 'image/jpeg', 0.95);
        const out = { [baseOf(it.name) + '-transparent.png']: new Uint8Array(await png.arrayBuffer()), [baseOf(it.name) + '-white.jpg']: new Uint8Array(await jpg.arrayBuffer()) };
        files.push({ name: baseOf(it.name) + '-cutout.zip', blob: new Blob([window.fflate.zipSync(out, { level: 0 })], { type: 'application/zip' }) });
      }
      return { files, zip: 'cutouts' };
    } });
  const reset = h('button', { class: 'btn btn-text', type: 'button', onclick: () => { if (working) return; items.length = 0; current = 0; ver++; status.textContent = ''; show(); } }, 'Start again');
  container.replaceChildren(h('div', { class: 'bz-grid' },
    h('div', { class: 'bz-form' }, drop, panel('Result options', bg.el, h('p', { class: 'help' }, 'Every export holds a transparent PNG and a white-background JPG of each photo.')), h('div', {}, reset)),
    h('div', { class: 'bz-side' }, h('section', { class: 'card panel bz-preview', 'aria-label': 'Preview' }, h('h2', {}, 'Preview'), stage, thumbs, status, exp))));
  show();
}

// ---------------------------------------------------------------- marketplace resizer
export const PRESETS = [
  { id: 'amazon', t: 'Amazon', w: 2000, h: 2000 }, { id: 'shopify', t: 'Shopify', w: 2048, h: 2048 }, { id: 'etsy', t: 'Etsy', w: 2700, h: 2025 },
  { id: 'ebay', t: 'eBay', w: 1600, h: 1600 }, { id: 'walmart', t: 'Walmart', w: 2200, h: 2200 }, { id: 'tiktok', t: 'TikTok Shop', w: 1200, h: 1200 },
  { id: 'instagram', t: 'Instagram portrait', w: 1080, h: 1350 }, { id: 'facebook', t: 'Facebook Marketplace', w: 1200, h: 1200 },
];
export function fitImage(src, W, H, { mode, pad, color }) {
  const c = canvasOf(W, H), g = c.getContext('2d');
  g.fillStyle = color; g.fillRect(0, 0, W, H); g.imageSmoothingQuality = 'high';
  const m = mode === 'fit' ? Math.min(W, H) * pad / 100 : 0;
  const k = mode === 'fit' ? Math.min((W - 2 * m) / src.width, (H - 2 * m) / src.height) : Math.max(W / src.width, H / src.height);
  const w = src.width * k, hh = src.height * k;
  g.drawImage(src, (W - w) / 2, (H - hh) / 2, w, hh);
  return c;
}

export function mountResizer(container, { slug, gate }) {
  const s = store.load(slug, { picks: ['amazon', 'shopify'], mode: 'fit', pad: 5, color: '#ffffff', type: 'jpg' });
  const items = []; let cur = 0, shown = null, ver = 0;
  const stage = h('div', { class: 'bz-stage' }), status = h('p', { class: 'bz-sum', role: 'status' }), photos = h('div', { class: 'bz-pager' }), sizes = h('div', { class: 'bz-pager' }), warn = h('div', {});
  const picked = () => PRESETS.filter(p => s.picks.includes(p.id));
  const draw = debounce(() => {
    store.save(slug, s);
    const it = items[cur], list = picked();
    if (!list.some(p => p.id === shown)) shown = list[0] && list[0].id;
    const p = list.find(x => x.id === shown);
    if (!it || !p) {
      stage.replaceChildren(h('div', { class: 'bz-holder' }, icon('resize'), h('p', {}, !p ? 'Pick at least one marketplace.' : 'Your resized photo appears here.')));
      sizes.replaceChildren(); photos.replaceChildren(); warn.replaceChildren(); status.textContent = ''; return;
    }
    const pv = previewOf(fitImage(it.img, p.w, p.h, s), 760); pv.setAttribute('aria-label', `Preview at ${p.t} size`); stage.replaceChildren(pv);
    sizes.replaceChildren(...list.map(x => h('button', { class: 'bz-chip', type: 'button', 'aria-pressed': String(x.id === shown), onclick: () => { shown = x.id; draw(); } }, x.t)));
    photos.replaceChildren(...(items.length > 1 ? items.map((x, i) => h('button', { class: 'bz-chip', type: 'button', 'aria-pressed': String(i === cur), onclick: () => { cur = i; draw(); } }, x.name.slice(0, 22))) : []));
    status.textContent = `${p.w} × ${p.h} px. ${items.length} ${items.length === 1 ? 'photo' : 'photos'}, ${list.length} ${list.length === 1 ? 'size' : 'sizes'} each.`;
    const small = items.filter(x => Math.max(x.img.width, x.img.height) < 1000).length;
    warn.replaceChildren(...(small ? [h('div', { class: 'alert warn', role: 'status' }, icon('alert'), h('div', {}, `${small === 1 ? 'One photo is' : small + ' photos are'} smaller than 1000 px and may look soft when enlarged.`))] : []));
  }, 120);
  const add = async files => {
    for (const f of files.slice(0, 20 - items.length)) {
      try { items.push({ name: f.name, img: await readImage(f, 6000) }); ver++; } catch (e) { announce(e.message); status.textContent = e.message; }
    }
    cur = Math.max(0, items.length - 1); draw();
  };
  const drop = dropzone({ title: 'Drop product photos here', hint: 'JPG, PNG or WebP, up to 20 at a time. They stay on your device.', multiple: true, onFiles: add, button: 'Choose photos' });
  const marks = h('div', { class: 'bz-presets', role: 'group', 'aria-label': 'Marketplaces' }, PRESETS.map(p => {
    const b = h('button', { class: 'bz-preset', type: 'button', 'aria-pressed': String(s.picks.includes(p.id)), onclick: () => {
      s.picks = s.picks.includes(p.id) ? s.picks.filter(x => x !== p.id) : [...s.picks, p.id]; b.setAttribute('aria-pressed', String(s.picks.includes(p.id))); if (s.picks.includes(p.id)) shown = p.id; draw(); } },
      h('strong', {}, p.t), h('span', {}, `${p.w} × ${p.h}`));
    return b;
  }));
  const mode = seg({ label: 'How the photo fits', value: s.mode, choices: [{ v: 'fit', t: 'Whole photo, with border', d: 'Nothing is cut off.' }, { v: 'fill', t: 'Fill the frame', d: 'The edges may be cropped.' }], onInput: v => { s.mode = v; draw(); } });
  const pad = range({ label: 'Border', min: 0, max: 20, value: s.pad, format: v => v + '%', onInput: v => { s.pad = v; draw(); } });
  const color = h('input', { type: 'color', class: 'qr-swatch', value: s.color, 'aria-label': 'Border color', oninput: e => { s.color = e.target.value; draw(); } });
  const type = seg({ label: 'File type', value: s.type, choices: [{ v: 'jpg', t: 'JPG' }, { v: 'png', t: 'PNG' }], onInput: v => { s.type = v; draw(); } });
  const exp = exporter(gate, { label: 'Export resized photos', sig: () => JSON.stringify([ver, s]),
    build: async () => {
      if (!items.length) throw userError('Add a photo first.');
      const list = picked(); if (!list.length) throw userError('Pick at least one marketplace.');
      const files = [];
      for (const it of items) {
        const out = {}; let single = null;
        for (const p of list) {
          const blob = await toBlob(fitImage(it.img, p.w, p.h, s), s.type === 'jpg' ? 'image/jpeg' : 'image/png', 0.93);
          const name = `${baseOf(it.name)}-${p.id}-${p.w}x${p.h}.${s.type}`;
          single = { name, blob };
          if (list.length > 1) out[name] = new Uint8Array(await blob.arrayBuffer());
        }
        files.push(list.length === 1 ? single : { name: baseOf(it.name) + '-marketplace-sizes.zip', blob: new Blob([window.fflate.zipSync(out, { level: 0 })], { type: 'application/zip' }) });
      }
      return { files, zip: 'marketplace-photos' };
    } });
  const reset = h('button', { class: 'btn btn-text', type: 'button', onclick: () => { items.length = 0; cur = 0; ver++; draw(); } }, 'Start again');
  container.replaceChildren(h('div', { class: 'bz-grid' },
    h('div', { class: 'bz-form' }, drop, panel('Marketplaces', marks, h('p', { class: 'help' }, 'Common sizes for each channel. Check the channel rules for your category before you list.')),
      panel('Layout', mode.el, pad.el, h('div', { class: 'opt lt-field' }, h('span', { class: 't' }, 'Border color'), color), type.el), h('div', {}, reset)),
    h('div', { class: 'bz-side' }, h('section', { class: 'card panel bz-preview', 'aria-label': 'Preview' }, h('h2', {}, 'Preview'), stage, sizes, photos, status, warn, exp))));
  draw();
}
