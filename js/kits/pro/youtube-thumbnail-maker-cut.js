// Background removal on this device, with the same model file and browser cache as the product background remover.
import { canvasOf, loadScript, VENDOR } from './lib.js';

const SIDE = 1024; let ready = null;
async function session(onText) {
  ready ||= (async () => {
    const dir = VENDOR() + 'bg/'; await loadScript(dir + 'ort.wasm.min.js'); const ort = window.ort;
    ort.env.wasm.wasmPaths = dir; ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.min(4, navigator.hardwareConcurrency || 1) : 1;
    let bytes = null, cache = null; const url = dir + 'isnet-q.onnx';
    try { cache = await caches.open('es-bg-v1'); const hit = await cache.match(url); if (hit) bytes = new Uint8Array(await hit.arrayBuffer()); } catch (e) { /* no cache in private windows */ }
    if (!bytes) {
      const r = await fetch(url); if (!r.ok) throw new Error('model ' + r.status);
      const total = Number(r.headers.get('content-length')) || 46360717, reader = r.body.getReader(), parts = []; let got = 0;
      for (;;) { const { done, value } = await reader.read(); if (done) break; parts.push(value); got += value.length; onText(`Getting the background remover, first time only: ${Math.min(99, Math.round(got / total * 100))}%`, got / total); }
      bytes = new Uint8Array(got); let at = 0; for (const p of parts) { bytes.set(p, at); at += p.length; }
      try { if (cache) await cache.put(url, new Response(bytes.slice())); } catch (e) { /* storage full: it is fetched again next time */ }
    }
    onText('Starting the background remover.', 1); return ort.InferenceSession.create(bytes, { executionProviders: ['wasm'], graphOptimizationLevel: 'all' });
  })().catch(e => { ready = null; throw e; });
  return ready;
}
// canvas -> canvas of the same size with a transparent background
export async function cutout(src, onText) {
  const s = await session(onText), ort = window.ort; onText('Removing the background. The page may pause for up to a minute.', 1); await new Promise(r => setTimeout(r, 80));
  const small = canvasOf(SIDE, SIDE), g = small.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#fff'; g.fillRect(0, 0, SIDE, SIDE); g.imageSmoothingQuality = 'high'; g.drawImage(src, 0, 0, SIDE, SIDE);
  const px = g.getImageData(0, 0, SIDE, SIDE).data, n = SIDE * SIDE, input = new Float32Array(3 * n);
  for (let i = 0; i < n; i++) { input[i] = px[i * 4] / 255 - 0.5; input[n + i] = px[i * 4 + 1] / 255 - 0.5; input[2 * n + i] = px[i * 4 + 2] / 255 - 0.5; }
  const out = await s.run({ [s.inputNames[0]]: new ort.Tensor('float32', input, [1, 3, SIDE, SIDE]) }), m = out[s.outputNames[0]].data;
  let lo = Infinity, hi = -Infinity; for (let i = 0; i < n; i++) { if (m[i] < lo) lo = m[i]; if (m[i] > hi) hi = m[i]; }
  const mask = g.createImageData(SIDE, SIDE), k = 1 / (hi - lo || 1); let kept = 0; for (let i = 0; i < n; i++) { const v = Math.max(0, Math.min(1, ((m[i] - lo) * k - 0.06) / 0.88)); mask.data[i * 4 + 3] = v * 255; kept += v; } g.putImageData(mask, 0, 0);
  if (kept / n < 0.004 || kept / n > 0.985) throw Object.assign(new Error('No clear subject was found in this photo. Try one where the person or object stands out from what is behind it.'), { user: true });
  const res = canvasOf(src.width, src.height), rg = res.getContext('2d'); rg.drawImage(src, 0, 0); rg.globalCompositeOperation = 'destination-in'; rg.imageSmoothingQuality = 'high'; rg.drawImage(small, 0, 0, src.width, src.height); return res;
}
