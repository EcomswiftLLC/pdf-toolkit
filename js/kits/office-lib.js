// Shared parts of the Business tools: saved form state, watermarked preview, export through the paywall, small helpers.
import { h, icon, saveBlob, announce } from '../core.js';

export const store = {
  load(slug, fallback) { try { return Object.assign(structuredClone(fallback), JSON.parse(localStorage.getItem('es-biz:' + slug) || '{}')); } catch (e) { return structuredClone(fallback); } },
  save(slug, data) { try { localStorage.setItem('es-biz:' + slug, JSON.stringify(data)); } catch (e) { /* storage full or blocked: the tool still works */ } },
};

export const VENDOR = () => import.meta.url.replace(/\/js\/.*$/, '/vendor/'); // works unbundled and from js/element.all.bundle.js
const scripts = new Map();
export function loadScript(src) {
  if (!scripts.has(src)) scripts.set(src, new Promise((res, rej) => {
    const d = window.define; try { window.define = undefined; } catch (e) { /* ignore */ }
    const done = () => { try { window.define = d; } catch (e) { /* ignore */ } };
    const s = document.createElement('script'); s.src = src;
    s.onload = () => { done(); res(); }; s.onerror = () => { done(); scripts.delete(src); rej(new Error('load ' + src)); };
    document.head.append(s);
  }));
  return scripts.get(src);
}
export const pdfLib = async () => { if (!window.PDFLib) await loadScript(VENDOR() + 'pdf-lib.min.js'); return window.PDFLib; };

export const toBlob = (canvas, type = 'image/png', q = 0.92) => new Promise((res, rej) => canvas.toBlob(b => (b ? res(b) : rej(new Error('canvas'))), type, q));
export const canvasOf = (w, h2) => { const c = document.createElement('canvas'); c.width = Math.round(w); c.height = Math.round(h2); return c; };

// canvases -> one PDF, each page the given size in points
export async function canvasesToPdf(pages, wPt, hPt) {
  const { PDFDocument } = await pdfLib();
  const doc = await PDFDocument.create();
  for (const c of pages) {
    const img = await doc.embedPng(await (await toBlob(c)).arrayBuffer());
    doc.addPage([wPt, hPt]).drawImage(img, { x: 0, y: 0, width: wPt, height: hPt });
  }
  return new Blob([await doc.save()], { type: 'application/pdf' });
}

// A small, stamped copy of the real output. The full-size file is never placed on the page.
export function previewOf(source, maxSide = 900) {
  const k = Math.min(1, maxSide / Math.max(source.width, source.height));
  const c = canvasOf(source.width * k, source.height * k), g = c.getContext('2d');
  g.imageSmoothingQuality = 'high'; g.drawImage(source, 0, 0, c.width, c.height);
  g.save(); g.translate(c.width / 2, c.height / 2); g.rotate(-Math.PI / 7);
  const size = Math.max(14, Math.round(Math.min(c.width, c.height) / 13));
  g.font = `700 ${size}px "Schibsted Grotesk", system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = 'rgba(69,88,232,.17)';
  const span = Math.hypot(c.width, c.height) / 2, stepX = size * 8, stepY = size * 4;
  for (let y = -span; y <= span; y += stepY) for (let x = -span; x <= span; x += stepX) g.fillText('PREVIEW', x + ((y / stepY) % 2) * size * 3, y);
  g.restore();
  c.className = 'bz-canvas'; c.setAttribute('role', 'img');
  return c;
}

// Export button. build() returns { files: [{name, blob}], zip }. Same content = same blobs, so a paid file is not charged twice.
export function exporter(gate, { label, sig, build, cls = 'btn btn-primary bz-export' }) {
  let lastSig = null, last = null, busy = false;
  const text = h('span', {}, label);
  const btn = h('button', { class: cls, type: 'button' }, icon('download', 'sm'), text);
  const msg = h('p', { class: 'err-t', role: 'alert' });
  btn.addEventListener('click', async () => {
    if (busy) return; busy = true; msg.textContent = ''; btn.setAttribute('aria-busy', 'true'); text.textContent = 'Preparing your file…';
    try {
      const s = sig();
      if (s !== lastSig || !last) { last = await build(); lastSig = s; }
      if (gate) await gate.pay(last.files, last.files.map((_, i) => i), last.zip);
      else for (const f of last.files) saveBlob(f.blob, f.name);
    } catch (e) {
      msg.textContent = e && e.user ? e.message : 'We could not build the file. Check your entries and try again.';
      announce(msg.textContent);
    } finally { busy = false; btn.removeAttribute('aria-busy'); text.textContent = label; }
  });
  return h('div', { class: 'bz-exportbox' }, btn, msg);
}
export const userError = m => Object.assign(new Error(m), { user: true });

export const fileSafe = s => String(s || '').replace(/[^\p{L}\p{N}._-]+/gu, '-').replace(/^-+|-+$/g, '').slice(0, 60);

export function readImage(file, maxSide) {
  return new Promise((res, rej) => {
    if (!file || !/^image\/(png|jpe?g|webp|gif|bmp)$/.test(file.type)) return rej(userError('Choose a JPG, PNG or WebP image.'));
    if (file.size > 25 * 1024 * 1024) return rej(userError('That image is larger than 25 MB.'));
    createImageBitmap(file, { imageOrientation: 'from-image' }).then(bm => {
      const k = maxSide ? Math.min(1, maxSide / Math.max(bm.width, bm.height)) : 1;
      const c = canvasOf(bm.width * k, bm.height * k); c.getContext('2d').drawImage(bm, 0, 0, c.width, c.height); bm.close(); res(c);
    }, () => rej(userError('That image could not be opened.')));
  });
}

// A labelled file drop area. onFiles(list)
export function dropzone({ title, hint, multiple, onFiles, button = 'Choose image' }) {
  const input = h('input', { type: 'file', class: 'sr', accept: 'image/png,image/jpeg,image/webp', multiple: !!multiple, tabindex: '-1', 'aria-hidden': 'true' });
  const box = h('div', { class: 'bz-drop' },
    h('div', { class: 'bz-drop-ic' }, icon('upload')), h('p', { class: 'bz-drop-t' }, title), h('p', { class: 'bz-drop-h' }, hint),
    h('button', { class: 'btn btn-primary', type: 'button', onclick: () => input.click() }, button), input);
  input.addEventListener('change', () => { if (input.files.length) onFiles([...input.files]); input.value = ''; });
  ['dragenter', 'dragover'].forEach(t => box.addEventListener(t, e => { e.preventDefault(); box.classList.add('over'); }));
  ['dragleave', 'drop'].forEach(t => box.addEventListener(t, e => { e.preventDefault(); box.classList.remove('over'); }));
  box.addEventListener('drop', e => { const f = [...(e.dataTransfer?.files || [])]; if (f.length) onFiles(multiple ? f : f.slice(0, 1)); });
  return box;
}
