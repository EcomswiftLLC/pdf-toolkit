// Design Studio sticker image processing (browser canvas only, no dependencies, no network).
// Everything accepts an ImageBitmap, HTMLImageElement, canvas or OffscreenCanvas and returns a canvas.
// Heavy steps work on typed arrays and yield to the event loop between stages, so the UI never freezes for long.
//
//   removeBackground(img, { tolerance, feather, mode:'corners'|'pick', point:{x,y} })
//   dieCutOutline(img, { width, color, gap, shadow, smooth, fillHoles, inner })
//   cropToShape(img, shape)         fitToSticker(img, size, padding)
//   trimTransparent(img)            downscale(img, maxPx)
//   makeSticker(img, opts)          one call: downscale -> cut out -> trim -> die-cut -> 512 canvas
//   encodeCanvas / toImageElement   embed the result in a project as an `image` element (data URL, < 3 MB)

const HAS_DOC = typeof document !== 'undefined';
export const MAX_WORK_SIDE = 2048;       // working size for the pixel loops
export const MAX_EMBED_BYTES = 3 * 1024 * 1024;

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const num = (v, d) => (typeof v === 'number' && isFinite(v) ? v : d);
export const tick = () => new Promise(r => setTimeout(r, 0));

// ---------------------------------------------------------------- canvas helpers
export function makeCanvas(w, h) {
  w = Math.max(1, Math.round(w)); h = Math.max(1, Math.round(h));
  if (HAS_DOC) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  return new OffscreenCanvas(w, h);
}
const ctxOf = (c, read) => c.getContext('2d', read ? { willReadFrequently: true } : undefined);
export function sizeOf(img) {
  if (!img) return { w: 0, h: 0 };
  return { w: img.naturalWidth || img.videoWidth || img.displayWidth || img.width || 0, h: img.naturalHeight || img.videoHeight || img.displayHeight || img.height || 0 };
}
// Any drawable -> new canvas of the same size (or scaled to at most maxSide on the longest side).
export function toCanvas(img, maxSide) {
  const s = sizeOf(img);
  if (!s.w || !s.h) throw new Error('That picture is empty or could not be read.');
  const k = maxSide ? Math.min(1, maxSide / Math.max(s.w, s.h)) : 1;
  if (k >= 1) { const c = makeCanvas(s.w, s.h); ctxOf(c).drawImage(img, 0, 0); return c; }
  return resizeCanvas(img, Math.round(s.w * k), Math.round(s.h * k));
}
// High quality resize by repeated halving, then one final draw.
function resizeCanvas(src, w, h) {
  let cur = src, cs = sizeOf(src);
  while (cs.w / 2 >= w && cs.h / 2 >= h) {
    const c = makeCanvas(Math.ceil(cs.w / 2), Math.ceil(cs.h / 2)), x = ctxOf(c);
    x.imageSmoothingQuality = 'high'; x.drawImage(cur, 0, 0, c.width, c.height);
    cur = c; cs = { w: c.width, h: c.height };
  }
  const out = makeCanvas(w, h), x = ctxOf(out);
  x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'; x.drawImage(cur, 0, 0, out.width, out.height);
  return out;
}

// File / Blob / URL / data URL / drawable -> something drawable. Uses createImageBitmap (decoded off the main thread).
export async function loadImage(src) {
  if (src && typeof src === 'object' && !(src instanceof Blob)) return src;
  let blob = src;
  if (typeof src === 'string') {
    try { blob = await (await fetch(src)).blob(); }
    catch (e) { return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('That picture could not be opened.')); i.src = src; }); }
  }
  try { return await createImageBitmap(blob); }
  catch (e) { throw new Error('That file is not a picture this browser can open (use PNG, JPG, WebP or GIF).'); }
}

// Never let a huge upload through at full size: longest side <= maxPx (default 2048) and at most 16 megapixels.
export async function downscale(img, maxPx = MAX_WORK_SIDE) {
  const s = sizeOf(img);
  let k = Math.min(1, maxPx / Math.max(s.w, s.h), Math.sqrt(16e6 / (s.w * s.h)));
  await tick();
  if (k >= 1) return toCanvas(img);
  return resizeCanvas(img, Math.max(1, Math.round(s.w * k)), Math.max(1, Math.round(s.h * k)));
}

// ---------------------------------------------------------------- colour (sRGB -> CIE Lab, D65)
const LIN = new Float32Array(256);
for (let i = 0; i < 256; i++) { const c = i / 255; LIN[i] = c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
const FN = 8192, FL = new Float32Array(FN + 2);
for (let i = 0; i <= FN + 1; i++) { const t = i / FN * 1.1; FL[i] = t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116; }
const F = t => FL[(t * (FN / 1.1) + 0.5) | 0];
function labAll(d, N) {
  const lab = new Float32Array(N * 3);
  for (let i = 0, j = 0, k = 0; i < N; i++, j += 4, k += 3) {
    const r = LIN[d[j]], g = LIN[d[j + 1]], b = LIN[d[j + 2]];
    const fx = F((0.4124564 * r + 0.3575761 * g + 0.1804375 * b) / 0.95047);
    const fy = F(0.2126729 * r + 0.7151522 * g + 0.0721750 * b);
    const fz = F((0.0193339 * r + 0.1191920 * g + 0.9503041 * b) / 1.08883);
    lab[k] = 116 * fy - 16; lab[k + 1] = 500 * (fx - fy); lab[k + 2] = 200 * (fy - fz);
  }
  return lab;
}

// ---------------------------------------------------------------- box blur on a float plane (2-3 passes ~ triangle/gaussian kernel)
// rect = [x0, y0, x1, y1] limits the work to the area that can change (outside it the plane must be flat).
function boxBlur(a, w, h, r, passes = 2, rect) {
  r = Math.round(r); if (r < 1) return a;
  const x0 = rect ? Math.max(0, rect[0]) : 0, y0 = rect ? Math.max(0, rect[1]) : 0, x1 = rect ? Math.min(w - 1, rect[2]) : w - 1, y1 = rect ? Math.min(h - 1, rect[3]) : h - 1;
  if (x1 < x0 || y1 < y0) return a;
  const tmp = new Float32Array(a.length), inv = 1 / (2 * r + 1);
  for (let p = 0; p < passes; p++) {
    for (let y = y0; y <= y1; y++) { // horizontal
      const o = y * w; let sum = 0;
      for (let k = -r; k <= r; k++) sum += a[o + clamp(x0 + k, x0, x1)];
      for (let x = x0; x <= x1; x++) { tmp[o + x] = sum * inv; sum += a[o + Math.min(x1, x + r + 1)] - a[o + Math.max(x0, x - r)]; }
    }
    for (let x = x0; x <= x1; x++) { // vertical
      let sum = 0;
      for (let k = -r; k <= r; k++) sum += tmp[clamp(y0 + k, y0, y1) * w + x];
      for (let y = y0; y <= y1; y++) { a[y * w + x] = sum * inv; sum += tmp[Math.min(y1, y + r + 1) * w + x] - tmp[Math.max(y0, y - r) * w + x]; }
    }
  }
  return a;
}

// ---------------------------------------------------------------- removeBackground
// Flood fill from the border (or from a picked point) with colour distance in Lab. A neighbour joins the background when it is close to
// a reference colour, or when it is a gentle step from its already-removed neighbour (so smooth gradients and soft shadows go too, but
// sharp object edges stop the fill). Then: speckle clean-up, a choke of the halo, and a feathered alpha edge.
// opts: tolerance 0..100 (default 26), feather px (default 1.5), mode 'corners'|'pick', point {x,y} in pixels of the input (or {x,y,fraction:true}),
//       choke px (default 1), speckle fraction of the picture (default 0.0002), keepLargest (default false), maxSide (default 2048).
export async function removeBackground(img, opts = {}) {
  const T = clamp(num(opts.tolerance, 26), 1, 100), feather = clamp(num(opts.feather, 1.5), 0, 12), choke = clamp(Math.round(num(opts.choke, 1)), 0, 4);
  const mode = opts.mode === 'pick' ? 'pick' : 'corners';
  await tick();
  const T0 = performance.now(), tm = {};
  const srcSize = sizeOf(img);
  const work = toCanvas(img, num(opts.maxSide, MAX_WORK_SIDE));
  const w = work.width, h = work.height, N = w * h;
  const kx = w / (srcSize.w || w), ky = h / (srcSize.h || h);
  const ctx = ctxOf(work, true);
  const im = ctx.getImageData(0, 0, w, h), d = im.data;
  await tick();
  // is it already a cut-out? (most of the border transparent)
  let transBorder = 0, borderN = 0;
  const isT = i => d[i * 4 + 3] < 16;
  for (let x = 0; x < w; x++) { borderN += 2; if (isT(x)) transBorder++; if (isT((h - 1) * w + x)) transBorder++; }
  for (let y = 1; y < h - 1; y++) { borderN += 2; if (isT(y * w)) transBorder++; if (isT(y * w + w - 1)) transBorder++; }
  const alreadyCut = transBorder / borderN > 0.5 && mode === 'corners';

  const bg = new Uint8Array(N);          // 1 = removed
  let seeded = 0;
  if (alreadyCut) {
    for (let i = 0; i < N; i++) if (d[i * 4 + 3] < 16) bg[i] = 1;
  } else {
    const lab = labAll(d, N);
    tm.lab = Math.round(performance.now() - T0);
    await tick();
    const refs = [];
    const patch = (cx, cy, r) => { // mean Lab of a small patch
      let L = 0, A = 0, B = 0, n = 0;
      for (let y = Math.max(0, cy - r); y <= Math.min(h - 1, cy + r); y++) for (let x = Math.max(0, cx - r); x <= Math.min(w - 1, cx + r); x++) { const i = (y * w + x) * 3; if (d[(y * w + x) * 4 + 3] < 16) continue; L += lab[i]; A += lab[i + 1]; B += lab[i + 2]; n++; }
      return n ? [L / n, A / n, B / n] : null;
    };
    const addRef = c => { if (!c) return; for (const r of refs) if (Math.hypot(r[0] - c[0], r[1] - c[1], r[2] - c[2]) < T * 0.4) return; refs.push(c); };
    const stack = new Int32Array(N);
    let sp = 0;
    if (mode === 'pick') {
      let px = opts.point ? num(opts.point.x, 0.5) : 0.5, py = opts.point ? num(opts.point.y, 0.5) : 0.5;
      if (opts.point && opts.point.fraction) { px *= w; py *= h; } else { px *= kx; py *= ky; }
      px = clamp(Math.round(px), 0, w - 1); py = clamp(Math.round(py), 0, h - 1);
      addRef(patch(px, py, 1));
      const i = py * w + px;
      if (refs.length) { bg[i] = 1; stack[sp++] = i; seeded++; }
      else { bg[i] = 1; stack[sp++] = i; refs.push([lab[i * 3], lab[i * 3 + 1], lab[i * 3 + 2]]); }
    } else {
      const r = Math.max(1, Math.min(6, Math.round(Math.min(w, h) * 0.008)));
      addRef(patch(r, r, r)); addRef(patch(w - 1 - r, r, r)); addRef(patch(r, h - 1 - r, r)); addRef(patch(w - 1 - r, h - 1 - r, r));
      // also the middle of each side: catches backdrops that differ along an edge
      for (const f of [0.25, 0.5, 0.75]) { const fx = Math.round(w * f), fy = Math.round(h * f); addRef(patch(fx, r, r)); addRef(patch(fx, h - 1 - r, r)); addRef(patch(r, fy, r)); addRef(patch(w - 1 - r, fy, r)); }
    }
    const nearest = k => { let best = 1e9; for (let q = 0; q < refs.length; q++) { const r = refs[q], a = lab[k] - r[0], b = lab[k + 1] - r[1], c = lab[k + 2] - r[2], v = a * a + b * b + c * c; if (v < best) best = v; } return Math.sqrt(best); };
    const stepT = T * 0.25, capT = T * 1.5; // the cap stops the fill from creeping through an anti-aliased edge into the subject
    if (mode === 'corners') {
      const seed = i => {
        if (bg[i]) return;
        if (d[i * 4 + 3] < 16 || nearest(i * 3) <= T) { bg[i] = 1; stack[sp++] = i; seeded++; }
      };
      for (let x = 0; x < w; x++) { seed(x); seed((h - 1) * w + x); }
      for (let y = 1; y < h - 1; y++) { seed(y * w); seed(y * w + w - 1); }
    }
    // flood
    const push = (n, i) => {
      if (bg[n]) return;
      let ok = d[n * 4 + 3] < 16;
      if (!ok) {
        const k = n * 3, dn = nearest(k);
        if (dn <= T) ok = true;
        else if (dn <= capT) { const j = i * 3, a = lab[k] - lab[j], b = lab[k + 1] - lab[j + 1], c = lab[k + 2] - lab[j + 2]; if (a * a + b * b + c * c <= stepT * stepT) ok = true; }
      }
      if (ok) { bg[n] = 1; stack[sp++] = n; }
    };
    let guard = 0;
    while (sp) {
      const i = stack[--sp], y = (i / w) | 0, x = i - y * w;
      if (x > 0) push(i - 1, i); if (x < w - 1) push(i + 1, i); if (y > 0) push(i - w, i); if (y < h - 1) push(i + w, i);
      if ((++guard & 0x3ffff) === 0) await tick();
    }
  }
  tm.flood = Math.round(performance.now() - T0);
  await tick();

  // speckle clean-up: drop small isolated foreground islands (and, with keepLargest, everything but the biggest piece)
  const minArea = Math.max(12, Math.round(N * clamp(num(opts.speckle, 0.0002), 0, 0.05)));
  {
    const seen = new Uint8Array(N), stack = new Int32Array(N), order = new Int32Array(N);
    const comps = []; let pos = 0;
    for (let s = 0; s < N; s++) {
      if (bg[s] || seen[s]) continue;
      let sp = 0; const start = pos; seen[s] = 1; stack[sp++] = s;
      while (sp) {
        const i = stack[--sp]; order[pos++] = i;
        const y = (i / w) | 0, x = i - y * w;
        if (x > 0 && !bg[i - 1] && !seen[i - 1]) { seen[i - 1] = 1; stack[sp++] = i - 1; }
        if (x < w - 1 && !bg[i + 1] && !seen[i + 1]) { seen[i + 1] = 1; stack[sp++] = i + 1; }
        if (y > 0 && !bg[i - w] && !seen[i - w]) { seen[i - w] = 1; stack[sp++] = i - w; }
        if (y < h - 1 && !bg[i + w] && !seen[i + w]) { seen[i + w] = 1; stack[sp++] = i + w; }
      }
      const len = pos - start;
      if (len < minArea) { for (let q = start; q < pos; q++) bg[order[q]] = 1; pos = start; }
      else comps.push([start, len]);
    }
    if (opts.keepLargest && comps.length > 1) {
      let big = comps[0]; for (const c of comps) if (c[1] > big[1]) big = c;
      for (const c of comps) if (c !== big) for (let q = c[0]; q < c[0] + c[1]; q++) bg[order[q]] = 1;
    }
  }
  tm.speckle = Math.round(performance.now() - T0);
  await tick();

  // choke the halo (peel `choke` pixels off the edge), then feather the alpha edge
  for (let c = 0; c < choke; c++) {
    const peel = [];
    for (let y = 0; y < h; y++) for (let x = 0, i = y * w; x < w; x++, i++) if (!bg[i] && ((x > 0 && bg[i - 1]) || (x < w - 1 && bg[i + 1]) || (y > 0 && bg[i - w]) || (y < h - 1 && bg[i + w]))) peel.push(i);
    for (let q = 0; q < peel.length; q++) bg[peel[q]] = 1;
  }
  let bx0 = w, by0 = h, bx1 = -1, by1 = -1;
  for (let y = 0; y < h; y++) { const o = y * w; let first = -1, last = -1; for (let x = 0; x < w; x++) if (!bg[o + x]) { if (first < 0) first = x; last = x; } if (first >= 0) { if (first < bx0) bx0 = first; if (last > bx1) bx1 = last; if (y < by0) by0 = y; by1 = y; } }
  const a = new Float32Array(N);
  for (let i = 0; i < N; i++) a[i] = bg[i] ? 0 : 1;
  tm.choke = Math.round(performance.now() - T0);
  if (feather > 0 && bx1 >= 0) {
    await tick();
    const br = Math.max(1, Math.round(feather * 0.8)), m = br * 2 + 2;
    boxBlur(a, w, h, br, 2, [bx0 - m, by0 - m, bx1 + m, by1 + m]);
  }
  tm.blur = Math.round(performance.now() - T0);
  await tick();
  // write alpha; edge pixels take the colour of the solid interior nearby so the old backdrop does not tint the edge
  const y0 = Math.max(0, by0 - 1), y1 = Math.min(h - 1, by1 + 1), x0 = Math.max(0, bx0 - 1), x1 = Math.min(w - 1, bx1 + 1);
  for (let i = 0; i < N; i++) if (a[i] <= 0.003) d[i * 4 + 3] = 0;
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const i = y * w + x, av = a[i];
      if (av <= 0.003) continue;
      const j = i * 4;
      if (av < 0.999 && feather > 0) {
        let r = 0, g = 0, b = 0, n = 0;
        for (let yy = Math.max(0, y - 2); yy <= Math.min(h - 1, y + 2); yy++) for (let xx = Math.max(0, x - 2); xx <= Math.min(w - 1, x + 2); xx++) { const q = yy * w + xx; if (a[q] > 0.999) { const k = q * 4; r += d[k]; g += d[k + 1]; b += d[k + 2]; n++; } }
        if (n) { d[j] = r / n; d[j + 1] = g / n; d[j + 2] = b / n; }
      }
      d[j + 3] = Math.round(av * d[j + 3]);
    }
  }
  ctx.putImageData(im, 0, 0);
  tm.total = Math.round(performance.now() - T0); work.timings = tm;
  
  return work;
}

// ---------------------------------------------------------------- trimTransparent
// Crop to the visible pixels (alpha > threshold). Returns a new canvas; `.trim` = {x,y,w,h} in the input.
export function trimTransparent(img, opts = {}) {
  const thr = num(opts.threshold, 8), pad = Math.max(0, Math.round(num(opts.padding, 0)));
  const src = toCanvas(img), w = src.width, h = src.height;
  const d = ctxOf(src, true).getImageData(0, 0, w, h).data;
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) { const o = y * w * 4; for (let x = 0; x < w; x++) if (d[o + x * 4 + 3] > thr) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } }
  if (x1 < 0) { const c = makeCanvas(1, 1); c.trim = { x: 0, y: 0, w: 0, h: 0 }; return c; }
  const bx = Math.max(0, x0 - pad), by = Math.max(0, y0 - pad), bw = Math.min(w, x1 + 1 + pad) - bx, bh = Math.min(h, y1 + 1 + pad) - by;
  const out = makeCanvas(bw, bh); ctxOf(out).drawImage(src, bx, by, bw, bh, 0, 0, bw, bh);
  out.trim = { x: bx, y: by, w: bw, h: bh };
  return out;
}

// ---------------------------------------------------------------- distance transform (exact Euclidean, Felzenszwalb)
const BIG = 1e12;
function edt(f, w, h) { // f: 0 where the feature is, BIG elsewhere; returns squared distances in place
  const n = Math.max(w, h), col = new Float64Array(n), out = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1);
  const run = len => {
    let k = 0; v[0] = 0; z[0] = -Infinity; z[1] = Infinity;
    for (let q = 1; q < len; q++) {
      let s = ((col[q] + q * q) - (col[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
      while (s <= z[k]) { k--; s = ((col[q] + q * q) - (col[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]); }
      k++; v[k] = q; z[k] = s; z[k + 1] = Infinity;
    }
    k = 0;
    for (let q = 0; q < len; q++) { while (z[k + 1] < q) k++; const dq = q - v[k]; out[q] = dq * dq + col[v[k]]; }
  };
  for (let x = 0; x < w; x++) { for (let y = 0; y < h; y++) col[y] = f[y * w + x]; run(h); for (let y = 0; y < h; y++) f[y * w + x] = out[y]; }
  for (let y = 0; y < h; y++) { const o = y * w; for (let x = 0; x < w; x++) col[x] = f[o + x]; run(w); for (let x = 0; x < w; x++) f[o + x] = out[x]; }
  return f;
}

// ---------------------------------------------------------------- dieCutOutline
// A sticker border around the visible pixels: exact round offset (distance transform), smoothed contour, optional holes filled,
// optional thin inner line, soft drop shadow. The result is larger than the input by `.cut.pad` pixels on every side.
// opts: width px (default 14), color (default #ffffff), gap px between art and outline (default 0), smooth true|px (default true),
//       fillHoles true|false (default true; holes larger than holeMax of the art box stay open), holeMax (default 0.06),
//       inner { width, color, inset } | null, shadow { blur, y, x, color } | false (default soft shadow), alphaThreshold (default 128)
export async function dieCutOutline(img, opts = {}) {
  const width = clamp(num(opts.width, 14), 1, 200), gap = clamp(num(opts.gap, 0), 0, 100);
  const color = opts.color || '#ffffff';
  const smoothPx = opts.smooth === false ? 0 : (typeof opts.smooth === 'number' ? opts.smooth : Math.max(2, Math.round(width * 0.35)));
  const sh = opts.shadow === false ? null : { blur: 8, x: 0, y: 4, color: 'rgba(15,20,40,.30)', ...(opts.shadow || {}) };
  const inner = opts.inner ? { width: 2, color: '#cfd5e2', inset: Math.max(3, width * 0.28), ...opts.inner } : null;
  const src = toCanvas(img, num(opts.maxSide, 4096));
  const sw = src.width, sh0 = src.height;
  const shadowPad = sh ? Math.ceil(sh.blur * 1.6 + Math.abs(sh.y || 0) + Math.abs(sh.x || 0)) : 0;
  const outPad = Math.ceil(width + gap + smoothPx * 2 + 2);
  const pad = outPad + shadowPad;
  const W = sw + 2 * pad, H = sh0 + 2 * pad, N = W * H;
  await tick();
  const sd = ctxOf(src, true).getImageData(0, 0, sw, sh0).data;
  const thr = clamp(num(opts.alphaThreshold, 128), 1, 254);
  // padded binary mask of the art
  const mask = new Uint8Array(N);
  let fgN = 0, bx0 = W, by0 = H, bx1 = 0, by1 = 0;
  for (let y = 0; y < sh0; y++) for (let x = 0; x < sw; x++) if (sd[(y * sw + x) * 4 + 3] >= thr) { mask[(y + pad) * W + x + pad] = 1; fgN++; if (x + pad < bx0) bx0 = x + pad; if (x + pad > bx1) bx1 = x + pad; if (y + pad < by0) by0 = y + pad; if (y + pad > by1) by1 = y + pad; }
  const out = makeCanvas(W, H), octx = ctxOf(out);
  out.cut = { pad, width, srcW: sw, srcH: sh0 };
  if (!fgN) { octx.drawImage(src, pad, pad); return out; }
  // fill holes the outline would otherwise leave as pinholes
  if (opts.fillHoles !== false) {
    const reach = new Uint8Array(N), stack = new Int32Array(N); let sp = 0;
    const seed = i => { if (!mask[i] && !reach[i]) { reach[i] = 1; stack[sp++] = i; } };
    for (let x = 0; x < W; x++) { seed(x); seed((H - 1) * W + x); }
    for (let y = 0; y < H; y++) { seed(y * W); seed(y * W + W - 1); }
    while (sp) { const i = stack[--sp], y = (i / W) | 0, x = i - y * W; if (x > 0) seed(i - 1); if (x < W - 1) seed(i + 1); if (y > 0) seed(i - W); if (y < H - 1) seed(i + W); }
    const maxHole = Math.max(30, clamp(num(opts.holeMax, 0.06), 0, 1) * (bx1 - bx0 + 1) * (by1 - by0 + 1));
    const seen = new Uint8Array(N), list = new Int32Array(N);
    for (let s = 0; s < N; s++) {
      if (mask[s] || reach[s] || seen[s]) continue;
      let n = 0, sp2 = 0; stack[sp2++] = s; seen[s] = 1;
      while (sp2) { const i = stack[--sp2]; list[n++] = i; const y = (i / W) | 0, x = i - y * W; for (const j of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, y > 0 ? i - W : -1, y < H - 1 ? i + W : -1]) if (j >= 0 && !mask[j] && !seen[j]) { seen[j] = 1; stack[sp2++] = j; } }
      if (n <= maxHole) for (let q = 0; q < n; q++) mask[list[q]] = 1;
    }
  }
  await tick();
  // distance from every pixel to the art
  const dist = new Float64Array(N);
  for (let i = 0; i < N; i++) dist[i] = mask[i] ? 0 : BIG;
  edt(dist, W, H);
  await tick();
  const R0 = gap, R1 = gap + width;
  let a = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    if (dist[i] > (R1 + 2) * (R1 + 2)) continue;
    const dd = Math.sqrt(dist[i]);
    let v = clamp(R1 - dd + 0.5, 0, 1);
    if (gap > 0) v *= clamp(dd - R0 + 0.5, 0, 1);
    if (!gap && mask[i]) v = 1;
    a[i] = v;
  }
  if (smoothPx > 0) {
    await tick();
    const m = Math.ceil(R1 + smoothPx * 3 + 4);
    boxBlur(a, W, H, smoothPx, 3, [bx0 - m, by0 - m, bx1 + m, by1 + m]);
    const gain = Math.max(2, smoothPx * 2.4);
    for (let i = 0; i < N; i++) a[i] = clamp((a[i] - 0.5) * gain + 0.5, 0, 1);
  }
  await tick();
  const col = parseCssColor(color);
  const layer = makeCanvas(W, H), lctx = ctxOf(layer, true), li = lctx.createImageData(W, H), ld = li.data;
  for (let i = 0, j = 0; i < N; i++, j += 4) { const v = a[i]; if (v > 0.002) { ld[j] = col[0]; ld[j + 1] = col[1]; ld[j + 2] = col[2]; ld[j + 3] = Math.round(v * col[3] * 255); } }
  lctx.putImageData(li, 0, 0);
  octx.save();
  if (sh) { octx.shadowColor = sh.color; octx.shadowBlur = sh.blur; octx.shadowOffsetX = sh.x || 0; octx.shadowOffsetY = sh.y || 0; }
  octx.drawImage(layer, 0, 0);
  octx.restore();
  if (inner) { // a thin line parallel to the cut edge, measured from the smoothed border
    const ins = new Float64Array(N);
    for (let i = 0; i < N; i++) ins[i] = a[i] >= 0.5 ? BIG : 0;
    edt(ins, W, H);
    const ic = parseCssColor(inner.color), rl = makeCanvas(W, H), rctx = ctxOf(rl, true), ri = rctx.createImageData(W, H), rd = ri.data;
    const lo = inner.inset, hi = inner.inset + inner.width;
    for (let i = 0, j = 0; i < N; i++, j += 4) {
      if (a[i] < 0.5) continue;
      const dd = Math.sqrt(ins[i]) - 0.5; // distance inside the border
      const v = clamp(Math.min(dd - lo + 0.5, hi - dd + 0.5), 0, 1);
      if (v > 0.002) { rd[j] = ic[0]; rd[j + 1] = ic[1]; rd[j + 2] = ic[2]; rd[j + 3] = Math.round(v * ic[3] * 255); }
    }
    rctx.putImageData(ri, 0, 0);
    octx.drawImage(rl, 0, 0);
  }
  octx.drawImage(src, pad, pad);
  return out;
}

// '#rgb' '#rrggbb' '#rrggbbaa' 'rgb()' 'rgba()' -> [r,g,b,a(0..1)]
function parseCssColor(s) {
  s = String(s || '#fff').trim();
  let m = /^#([0-9a-f]{3,8})$/i.exec(s);
  if (m) { let h = m[1]; if (h.length <= 4) h = [...h].map(c => c + c).join(''); return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16), h.length >= 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1]; }
  m = /^rgba?\(([^)]+)\)/i.exec(s);
  if (m) { const p = m[1].split(/[,\s/]+/).filter(Boolean).map(Number); return [p[0] | 0, p[1] | 0, p[2] | 0, p.length > 3 ? p[3] : 1]; }
  return [255, 255, 255, 1];
}

// ---------------------------------------------------------------- cropToShape
const HEART_D = 'M50 90C20 68 3 50 3 30C3 15 14 5 28 5C38 5 46 11 50 19C54 11 62 5 72 5C86 5 97 15 97 30C97 50 80 68 50 90Z';
function shapePath(shape, s) {
  const p = new Path2D();
  const poly = pts => { pts.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y))); p.closePath(); };
  switch (shape) {
    case 'circle': p.arc(s / 2, s / 2, s / 2, 0, Math.PI * 2); break;
    case 'rounded': { const r = s * 0.18; p.roundRect ? p.roundRect(0, 0, s, s, r) : poly([[0, 0], [s, 0], [s, s], [0, s]]); break; }
    case 'squircle': { const pts = []; for (let i = 0; i < 96; i++) { const t = i / 96 * Math.PI * 2, c = Math.cos(t), sn = Math.sin(t); pts.push([s / 2 + Math.sign(c) * Math.abs(c) ** 0.4 * s / 2, s / 2 + Math.sign(sn) * Math.abs(sn) ** 0.4 * s / 2]); } poly(pts); break; }
    case 'star': case 'hex': {
      const n = shape === 'star' ? 10 : 6, raw = [];
      for (let i = 0; i < n; i++) { const ang = -Math.PI / 2 + i * 2 * Math.PI / n, r = shape === 'star' && i % 2 ? 0.45 : 1; raw.push([Math.cos(ang) * r, Math.sin(ang) * r]); }
      const xs = raw.map(q => q[0]), ys = raw.map(q => q[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
      poly(raw.map(q => [(q[0] - x0) / (x1 - x0) * s, (q[1] - y0) / (y1 - y0) * s])); break;
    }
    case 'heart': { const m = new DOMMatrix().scale(s / 100, s / 95); const hp = new Path2D(HEART_D); p.addPath(hp, m); break; }
    default: poly([[0, 0], [s, 0], [s, s], [0, s]]);
  }
  return p;
}
export const SHAPES = ['circle', 'rounded', 'squircle', 'star', 'heart', 'hex'];
// Square crop (cover) of the picture clipped to a shape. opts: size (default shortest side, max 1024), zoom >= 1, x, y (-1..1 pan).
export function cropToShape(img, shape = 'circle', opts = {}) {
  const sz = sizeOf(img);
  const size = Math.round(clamp(num(opts.size, Math.min(sz.w, sz.h)), 16, 2048));
  const zoom = clamp(num(opts.zoom, 1), 1, 8);
  const side = Math.min(sz.w, sz.h) / zoom;
  const sx = (sz.w - side) / 2 + clamp(num(opts.x, 0), -1, 1) * (sz.w - side) / 2;
  const sy = (sz.h - side) / 2 + clamp(num(opts.y, 0), -1, 1) * (sz.h - side) / 2;
  const out = makeCanvas(size, size), c = ctxOf(out);
  c.imageSmoothingQuality = 'high';
  c.save(); c.clip(shapePath(shape, size)); c.drawImage(img, sx, sy, side, side, 0, 0, size, size); c.restore();
  return out;
}

// ---------------------------------------------------------------- fitToSticker
// Trim, scale to fit (keeping the aspect ratio) inside size x size minus padding, centre on a transparent square.
export function fitToSticker(img, size = 512, padding, opts = {}) {
  size = Math.round(clamp(num(size, 512), 16, 4096));
  const pad = padding === undefined || padding === null ? Math.round(size * 0.04) : Math.max(0, num(padding, 0));
  const art = opts.trim === false ? toCanvas(img) : trimTransparent(img);
  const out = makeCanvas(size, size), c = ctxOf(out);
  const box = Math.max(1, size - 2 * pad), k = Math.min(box / art.width, box / art.height, opts.noUpscale ? 1 : Infinity);
  const dw = Math.max(1, Math.round(art.width * k)), dh = Math.max(1, Math.round(art.height * k));
  const scaled = k < 1 ? resizeCanvas(art, dw, dh) : art;
  c.imageSmoothingQuality = 'high';
  c.drawImage(scaled, 0, 0, scaled.width, scaled.height, Math.round((size - dw) / 2), Math.round((size - dh) / 2), dw, dh);
  return out;
}

// ---------------------------------------------------------------- one-call pipeline
// makeSticker(file|img, { size:512, cutout:true|{tolerance,...}, outline:true|{width,...}|false })
// -> canvas size x size: background removed, trimmed, die-cut border and shadow, centred, nothing clipped.
export async function makeSticker(input, opts = {}) {
  const size = Math.round(clamp(num(opts.size, 512), 64, 2048));
  let img = await downscale(await loadImage(input), num(opts.maxSide, MAX_WORK_SIDE));
  if (opts.cutout !== false) img = await removeBackground(img, opts.cutout === true ? {} : (opts.cutout || {}));
  img = trimTransparent(img);
  if (opts.outline === false) return fitToSticker(img, size, Math.round(size * 0.04));
  const o = { width: Math.max(2, Math.round(size * 0.03)), shadow: { blur: Math.max(3, size * 0.012), y: Math.max(2, size * 0.008), color: 'rgba(15,20,40,.30)' }, ...(opts.outline === true ? {} : opts.outline || {}) };
  const extra = Math.ceil(o.width + (o.gap || 0) + (o.smooth === false ? 0 : Math.max(2, Math.round(o.width * 0.35)) * 2) + 2) + (o.shadow ? Math.ceil(o.shadow.blur * 1.6 + Math.abs(o.shadow.y || 0) + Math.abs(o.shadow.x || 0)) : 0);
  const inner = Math.max(16, size - 2 * extra);
  const fitted = fitToSticker(img, inner, 0, { trim: false });
  const cut = await dieCutOutline(fitted, o);
  const out = makeCanvas(size, size);
  ctxOf(out).drawImage(cut, Math.round((size - cut.width) / 2), Math.round((size - cut.height) / 2));
  out.cut = cut.cut;
  return out;
}

// ---------------------------------------------------------------- encode / embed
const canvasBlob = (c, type, q) => c.convertToBlob ? c.convertToBlob({ type, quality: q }) : new Promise(res => c.toBlob(b => res(b), type, q));
const blobToDataUrl = b => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(new Error('Could not read the encoded picture.')); r.readAsDataURL(b); });
// Pick the smaller of PNG and WebP (WebP keeps alpha); shrink if the result would exceed maxBytes.
// -> { dataUrl, type, bytes, w, h, scaled }
export async function encodeCanvas(canvas, opts = {}) {
  const maxBytes = num(opts.maxBytes, MAX_EMBED_BYTES);
  let c = canvas, scaled = 1;
  for (let attempt = 0; attempt < 7; attempt++) {
    const cands = [];
    const png = await canvasBlob(c, 'image/png'); if (png) cands.push(png);
    if (opts.format !== 'png') { const q = attempt > 2 ? 0.8 : 0.92; const wp = await canvasBlob(c, 'image/webp', q); if (wp && wp.type === 'image/webp') cands.push(wp); }
    const best = cands.reduce((m, b) => (!m || b.size < m.size ? b : m), null);
    if (best && best.size <= maxBytes) return { dataUrl: await blobToDataUrl(best), type: best.type, bytes: best.size, w: c.width, h: c.height, scaled };
    const k = 0.8; scaled *= k; c = resizeCanvas(c, Math.max(16, Math.round(c.width * k)), Math.max(16, Math.round(c.height * k)));
    await tick();
  }
  throw new Error('That picture is too large to embed. Try a smaller one.');
}
// Ready-to-add project element: editor.add(await toImageElement(canvas, { name:'Sticker', w:420 }))
export async function toImageElement(canvas, props = {}) {
  const enc = await encodeCanvas(canvas, props);
  const w = props.w || 300, h = props.h || Math.round(w * canvas.height / canvas.width);
  const { maxBytes, format, ...rest } = props;
  return { type: 'image', name: 'Sticker', fit: 'contain', src: enc.dataUrl, w, h, x: 0, y: 0, ...rest, w, h };
}
