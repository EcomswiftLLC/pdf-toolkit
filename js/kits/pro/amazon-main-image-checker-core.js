// Pixel work for the main image checker: file facts, background and subject measurement, rules per marketplace, fixes.
import { canvasOf, toBlob } from './lib.js';

// Commonly published image guidance. Marketplaces change it and some categories differ.
export const PRESETS = [
  { id: 'amazon', t: 'Amazon', sub: 'Main image', out: 2000, min: 1000, good: 1600, max: 10000, mb: 10, fill: 85, types: ['jpeg', 'png', 'tiff', 'gif'], white: 'required', text: 'not allowed' },
  { id: 'walmart', t: 'Walmart', sub: 'Main image', out: 2200, min: 1000, good: 2000, max: 10000, mb: 5, fill: 85, types: ['jpeg', 'png', 'bmp'], white: 'required', text: 'not allowed' },
  { id: 'ebay', t: 'eBay', sub: 'Gallery photo', out: 1600, min: 500, good: 1600, max: 9000, mb: 12, fill: 80, types: ['jpeg', 'png', 'gif', 'tiff', 'bmp', 'webp'], white: 'advised', text: 'not allowed' },
  { id: 'shopify', t: 'Shopify', sub: 'Product photo', out: 2048, min: 800, good: 2048, max: 5000, mb: 20, fill: 85, types: ['jpeg', 'png', 'gif', 'webp'], white: 'advised', text: 'advised against' },
];
export const TYPE_NAME = { jpeg: 'JPG', png: 'PNG', gif: 'GIF', webp: 'WebP', bmp: 'BMP', tiff: 'TIFF', heic: 'HEIC', unknown: 'Unknown' };

// ---------------------------------------------------------------- facts read from the file bytes
export async function fileFacts(file) {
  const b = new Uint8Array(await file.slice(0, 1024 * 1024).arrayBuffer());
  const s = (i, t) => [...t].every((c, k) => b[i + k] === c.charCodeAt(0));
  const u16 = i => (b[i] << 8) | b[i + 1], u32 = i => u16(i) * 65536 + u16(i + 2);
  const text = (a, z) => Array.from(b.subarray(a, Math.min(z, a + 8000)), c => c ? String.fromCharCode(c) : '').join('');
  const profileOf = t => /Display P3/i.test(t) ? 'Display P3' : /Adobe ?RGB/i.test(t) ? 'Adobe RGB' : /ProPhoto/i.test(t) ? 'ProPhoto RGB' : /sRGB/i.test(t) ? 'sRGB' : 'embedded profile';
  const f = { type: 'unknown', bytes: file.size, mode: 'RGB', profile: '', animated: false };
  if (b[0] === 0xFF && b[1] === 0xD8) {
    f.type = 'jpeg';
    for (let i = 2; i + 9 < b.length && b[i] === 0xFF;) {
      const m = b[i + 1]; if (m === 0xFF) { i++; continue; }
      const len = u16(i + 2);
      if (m === 0xE2 && s(i + 4, 'ICC_PROFILE') && !f.profile) f.profile = profileOf(text(i + 18, i + 2 + len));
      if (m >= 0xC0 && m <= 0xCF && m !== 0xC4 && m !== 0xC8 && m !== 0xCC) { const n = b[i + 9]; f.mode = n === 4 ? 'CMYK' : n === 1 ? 'Grayscale' : 'RGB'; break; }
      if (m === 0xDA) break;
      i += 2 + len;
    }
  } else if (b[0] === 0x89 && s(1, 'PNG')) {
    f.type = 'png'; const ct = b[25];
    f.mode = ct === 0 || ct === 4 ? 'Grayscale' : ct === 3 ? 'Indexed color' : 'RGB';
    for (let i = 8; i + 8 < b.length;) { const len = u32(i); if (s(i + 4, 'iCCP')) f.profile = profileOf(text(i + 8, i + 90)); if (s(i + 4, 'sRGB')) f.profile = 'sRGB'; if (s(i + 4, 'acTL')) f.animated = true; if (s(i + 4, 'IDAT')) break; i += 12 + len; }
  } else if (s(0, 'GIF8')) { f.type = 'gif'; f.mode = 'Indexed color'; f.animated = text(0, 2000).includes('NETSCAPE'); }
  else if (s(0, 'RIFF') && s(8, 'WEBP')) f.type = 'webp';
  else if (s(0, 'BM')) f.type = 'bmp';
  else if (s(0, 'II*') || s(0, 'MM')) f.type = 'tiff';
  else if (s(4, 'ftyp')) f.type = 'heic';
  return f;
}

// ---------------------------------------------------------------- measurement
function pixelsOf(src, maxSide) {
  const k = Math.min(1, maxSide / Math.max(src.width, src.height));
  const c = canvasOf(Math.max(1, src.width * k), Math.max(1, src.height * k)), g = c.getContext('2d', { willReadFrequently: true });
  g.imageSmoothingEnabled = false; // keep true pixel values, so an off-white pixel is never averaged into white
  g.drawImage(src, 0, 0, c.width, c.height);
  const img = g.getImageData(0, 0, c.width, c.height), d = img.data;
  let clear = 0;
  for (let i = 0; i < d.length; i += 4) {
    const a = d[i + 3];
    if (a < 255) { if (a < 250) clear++; const q = a / 255; d[i] = d[i] * q + 255 * (1 - q); d[i + 1] = d[i + 1] * q + 255 * (1 - q); d[i + 2] = d[i + 2] * q + 255 * (1 - q); d[i + 3] = 255; }
  }
  return { c, g, img, d, w: c.width, h: c.height, k, clear: clear / (c.width * c.height) };
}
const median = a => { a.sort((x, y) => x - y); return a.length ? a[a.length >> 1] : 255; };

// A drawn frame: a thin line of another color along at least three sides of an otherwise light image.
function findFrame(p) {
  const { d, w, h } = p, lim = Math.round(Math.min(w, h) * 0.06), gap = Math.round(Math.min(w, h) * 0.03) + 2;
  const share = (side, o) => {
    const len = side < 2 ? w : h; let n = 0, tot = 0;
    for (let t = Math.round(len * 0.1); t < len * 0.9; t++) {
      const x = side === 0 || side === 1 ? t : side === 2 ? o : w - 1 - o, y = side === 0 ? o : side === 1 ? h - 1 - o : t;
      const i = (y * w + x) * 4; if (Math.min(d[i], d[i + 1], d[i + 2]) < 232) n++; tot++;
    }
    return tot ? n / tot : 0;
  };
  let sides = 0, inset = 0;
  for (let s = 0; s < 4; s++) {
    for (let o = 0; o <= lim; o++) {
      if (share(s, o) < 0.96) continue;
      let end = o; while (end < o + gap && share(s, end + 1) >= 0.96) end++;
      if (end < o + gap && share(s, Math.min(end + gap, (s < 2 ? h : w) - 1)) < 0.4) { sides++; inset = Math.max(inset, end + 3); }
      break;
    }
  }
  return sides >= 3 ? inset : 0;
}

// Background = everything that can be reached from the edge without crossing a visible step.
function segment(p, tol, inset) {
  const { d, w, h } = p, n = w * h;
  const x0 = inset, y0 = inset, x1 = w - 1 - inset, y1 = h - 1 - inset;
  const ring = [];
  for (let x = x0; x <= x1; x++) ring.push(y0 * w + x, y1 * w + x);
  for (let y = y0 + 1; y < y1; y++) ring.push(y * w + x0, y * w + x1);
  const light = ring.filter(i => Math.min(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]) >= 232);
  const pick = light.length > ring.length * 0.25 ? light : ring;
  const M = [0, 1, 2].map(ch => median(pick.map(i => d[i * 4 + ch])));
  const step = Math.max(7, tol / 4);
  const far = i => Math.max(Math.abs(d[i * 4] - M[0]), Math.abs(d[i * 4 + 1] - M[1]), Math.abs(d[i * 4 + 2] - M[2]));
  const bg = new Uint8Array(n), stack = new Int32Array(n); let top = 0;
  for (const i of ring) if (!bg[i] && far(i) <= tol) { bg[i] = 1; stack[top++] = i; }
  const visit = (j, i) => {
    if (bg[j] || far(j) > tol) return;
    const a = j * 4, b = i * 4;
    if (Math.abs(d[a] - d[b]) > step || Math.abs(d[a + 1] - d[b + 1]) > step || Math.abs(d[a + 2] - d[b + 2]) > step) return;
    bg[j] = 1; stack[top++] = j;
  };
  while (top) {
    const i = stack[--top], x = i % w, y = (i / w) | 0;
    if (x > x0) visit(i - 1, i); if (x < x1) visit(i + 1, i); if (y > y0) visit(i - w, i); if (y < y1) visit(i + w, i);
  }
  // separate objects in what is left
  const label = new Int32Array(n), comps = [];
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const i = y * w + x; if (bg[i] || label[i]) continue;
    const c = { id: comps.length + 1, n: 0, x0: x, y0: y, x1: x, y1: y };
    label[i] = c.id; top = 0; stack[top++] = i;
    while (top) {
      const j = stack[--top], jx = j % w, jy = (j / w) | 0; c.n++;
      if (jx < c.x0) c.x0 = jx; if (jx > c.x1) c.x1 = jx; if (jy < c.y0) c.y0 = jy; if (jy > c.y1) c.y1 = jy;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const ax = jx + dx, ay = jy + dy; if (ax < x0 || ax > x1 || ay < y0 || ay > y1) continue;
        const q = ay * w + ax; if (!bg[q] && !label[q]) { label[q] = c.id; stack[top++] = q; }
      }
    }
    comps.push(c);
  }
  const tiny = Math.max(6, n * 0.00012);
  for (let i = 0; i < n; i++) if (label[i] && comps[label[i] - 1].n < tiny) { bg[i] = 1; label[i] = 0; }
  const real = comps.filter(c => c.n >= tiny).sort((a, b) => b.n - a.n);
  const main = real[0];
  const big = real.filter(c => main && c.n >= main.n * 0.04);
  const box = big.length ? { x0: Math.min(...big.map(c => c.x0)), y0: Math.min(...big.map(c => c.y0)), x1: Math.max(...big.map(c => c.x1)), y1: Math.max(...big.map(c => c.y1)) } : null;
  return { bg, label, comps: real, main, box, M, inset };
}

// Lines of small separate shapes look like lettering; other separate shapes look like extra items or badges.
function extras(seg, w, h) {
  const n = w * h, small = seg.comps.filter(c => c !== seg.main && c.n < n * 0.02 && c.y1 - c.y0 + 1 >= h * 0.008 && c.y1 - c.y0 + 1 <= h * 0.11);
  const used = new Set(), words = [];
  for (const a of [...small].sort((p, q) => p.x0 - q.x0)) {
    if (used.has(a)) continue;
    const line = [a]; let last = a;
    for (const b of [...small].sort((p, q) => p.x0 - q.x0)) {
      if (b === a || used.has(b) || b.x0 < last.x0) continue;
      const ha = last.y1 - last.y0 + 1, hb = b.y1 - b.y0 + 1;
      if (Math.abs((last.y0 + last.y1) - (b.y0 + b.y1)) / 2 < Math.max(ha, hb) * 0.6 && Math.max(ha, hb) / Math.min(ha, hb) < 2.2 && b.x0 - last.x1 < Math.max(ha, hb) * 1.8) { line.push(b); last = b; }
    }
    if (line.length >= 4) { line.forEach(c => used.add(c)); words.push({ x0: Math.min(...line.map(c => c.x0)), y0: Math.min(...line.map(c => c.y0)), x1: Math.max(...line.map(c => c.x1)), y1: Math.max(...line.map(c => c.y1)) }); }
  }
  const items = seg.comps.filter(c => c !== seg.main && !used.has(c) && c.n >= n * 0.0015);
  return { words, items };
}

// Blur estimate (Crete and others): how much detail disappears when the image is blurred again. 0 sharp, 1 very soft.
function blurOf(src, box, k) {
  const sx = box.x0 / k, sy = box.y0 / k, sw = Math.max(8, (box.x1 - box.x0 + 1) / k), sh = Math.max(8, (box.y1 - box.y0 + 1) / k);
  const q = Math.min(1, 1000 / Math.max(sw, sh)), c = canvasOf(Math.max(8, sw * q), Math.max(8, sh * q)), g = c.getContext('2d', { willReadFrequently: true });
  g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.imageSmoothingQuality = 'high'; g.drawImage(src, sx, sy, sw, sh, 0, 0, c.width, c.height);
  const d = g.getImageData(0, 0, c.width, c.height).data, w = c.width, h = c.height, L = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) L[i] = 0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2];
  const axis = (step, inLine) => {
    let all = 0, kept = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x, pos = inLine ? x : y, max = inLine ? w : h;
      if (pos < 5 || pos > max - 5) continue;
      const a = Math.abs(L[i] - L[i - step]);
      let now = 0, before = 0; for (let t = -4; t <= 4; t++) { now += L[i + t * step]; before += L[i + (t - 1) * step]; }
      const b = Math.abs(now - before) / 9;
      all += a; kept += Math.max(0, a - b);
    }
    return all ? (all - kept) / all : 0;
  };
  return Math.max(axis(1, true), axis(w, false));
}

export function measure(src, { tol = 40 } = {}) {
  const p = pixelsOf(src, 1400), { d, w, h } = p;
  const frame = findFrame(p), seg = segment(p, tol, frame);
  const { bg, box } = seg;
  let bgN = 0, pure = 0, near = 0, sum = 0;
  const heat = new Uint8Array(w * h);
  // pixels right against the product carry anti-aliasing and JPG ringing, so they are left out of the white figures
  const rim = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (bg[y * w + x] || x < frame || y < frame || x >= w - frame || y >= h - frame) continue;
    for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) { const ax = x + dx, ay = y + dy; if (ax >= 0 && ax < w && ay >= 0 && ay < h) rim[ay * w + ax] = 1; }
  }
  for (let i = 0; i < w * h; i++) {
    if (!bg[i] || rim[i]) continue;
    const m = Math.min(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]); bgN++; sum += m;
    if (m === 255) pure++; else heat[i] = 255 - m <= 4 ? 1 : 255 - m <= 14 ? 2 : 3;
    if (m >= 253) near++;
  }
  const rw = Math.max(2, Math.round(Math.min(w, h) * 0.012));
  let ringN = 0, ringPure = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const f = frame; // a drawn frame is reported separately
    if (x < f || y < f || x >= w - f || y >= h - f || (x >= f + rw && x < w - f - rw && y >= f + rw && y < h - f - rw) || rim[y * w + x]) continue;
    const i = (y * w + x) * 4; ringN++; if (d[i] === 255 && d[i + 1] === 255 && d[i + 2] === 255) ringPure++;
  }
  const cs = Math.max(3, Math.round(Math.min(w, h) * 0.03));
  const corners = [['Top left', 0, 0], ['Top right', w - cs, 0], ['Bottom left', 0, h - cs], ['Bottom right', w - cs, h - cs]].map(([t, ox, oy]) => {
    const a = [0, 0, 0];
    for (let y = oy; y < oy + cs; y++) for (let x = ox; x < ox + cs; x++) for (let c = 0; c < 3; c++) a[c] += d[(y * w + x) * 4 + c];
    return { t, rgb: a.map(v => Math.floor(v / (cs * cs))) };
  });
  const touch = { top: 0, bottom: 0, left: 0, right: 0 };
  if (!frame) {
    for (let x = 0; x < w; x++) { if (!bg[x]) touch.top++; if (!bg[(h - 1) * w + x]) touch.bottom++; }
    for (let y = 0; y < h; y++) { if (!bg[y * w]) touch.left++; if (!bg[y * w + w - 1]) touch.right++; }
  }
  const clipped = Object.entries(touch).filter(([s, n]) => n > (s === 'top' || s === 'bottom' ? w : h) * 0.006).map(([s]) => s);
  const fill = box ? Math.max((box.x1 - box.x0 + 1) / w, (box.y1 - box.y0 + 1) / h) * 100 : 0;
  const off = box ? Math.hypot((box.x0 + box.x1 + 1) / 2 / w - 0.5, (box.y0 + box.y1 + 1) / 2 / h - 0.5) * 100 : 0;
  return {
    W: src.width, H: src.height, w, h, k: p.k, clear: p.clear, frame, M: seg.M, box, heat, fill, off, clipped, corners,
    bgShare: bgN / (w * h), pureShare: bgN ? pure / bgN : 0, nearShare: bgN ? near / bgN : 0, avg: bgN ? sum / bgN : 0,
    ringShare: ringN ? ringPure / ringN : 0, blur: box ? blurOf(src, box, p.k) : 0, ...extras(seg, w, h),
  };
}

// ---------------------------------------------------------------- verdicts
const pct = v => (v >= 0.9995 ? '100' : v > 0.995 ? (v * 100).toFixed(1) : String(Math.floor(v * 100))) + '%';
export function judge(m, facts, preset) {
  const out = [], need = preset.white === 'required';
  const add = (id, weight, title, status, detail, fix = '') => out.push({ id, weight, title, status, detail, fix });
  const soft = s => (need || s !== 'fail' ? s : 'warn');

  const white = m.pureShare >= 0.99 && m.ringShare >= 0.985 ? 'pass' : m.nearShare >= 0.985 && m.ringShare > 0 ? 'warn' : 'fail';
  add('white', 22, 'Pure white background', soft(white),
    m.bgShare < 0.02 ? 'No plain background was found around the product.'
      : `${pct(m.pureShare)} of the background is pure white (255, 255, 255). Average brightness ${m.avg.toFixed(1)} of 255.`,
    white === 'pass' ? '' : m.avg >= 232 ? 'Use "Whiten near-white" in Fix it. Raise the reach if gray patches remain.' : 'This backdrop is too dark to whiten. Use "Remove background" in Fix it.');

  const lo = preset.fill - 2, f = Math.round(m.fill);
  add('fill', 18, 'Product fills the frame', !m.box ? 'fail' : m.fill >= lo ? 'pass' : m.fill >= preset.fill - 15 ? 'warn' : 'fail',
    m.box ? `The longest side of the product takes up ${f}% of the frame. Aim for about ${preset.fill}% or more.${m.off > 4 ? ' The product is also off center.' : ''}` : 'No product could be picked out from the background.',
    m.box && m.fill >= lo ? (m.off > 4 ? 'Turn on "Center and resize the product".' : '') : 'Turn on "Center and resize the product" and set the fill.');

  const long = Math.max(m.W, m.H);
  add('size', 14, 'Image size', long < preset.min || long > preset.max ? 'fail' : long < preset.good ? 'warn' : 'pass',
    `${m.W} × ${m.H} px. Longest side at least ${preset.min} px, ${preset.good} px or more for a good zoom, at most ${preset.max} px.`,
    long >= preset.good && long <= preset.max ? '' : `The export is ${preset.out} × ${preset.out} px. Enlarging cannot add detail, so shoot again larger if the result looks soft.`);

  add('square', 6, 'Square shape', Math.abs(m.W - m.H) <= long * 0.01 ? 'pass' : 'warn',
    Math.abs(m.W - m.H) <= long * 0.01 ? 'The image is square.' : `The image is ${(m.W / m.H).toFixed(2)} : 1. Square fills the product page best.`,
    Math.abs(m.W - m.H) <= long * 0.01 ? '' : 'The export is always square.');

  add('clip', 10, 'Nothing cut off', m.clipped.length ? 'fail' : 'pass',
    m.clipped.length ? `The product or another shape runs off the ${m.clipped.join(' and ')} edge.` : 'Nothing touches the edge of the image.',
    m.clipped.length ? 'Resizing cannot bring back a cut-off part. Use a photo with space on all sides.' : '');

  add('sharp', 10, 'Sharpness (estimate)', m.blur <= 0.45 ? 'pass' : m.blur <= 0.6 ? 'warn' : 'fail',
    m.blur <= 0.45 ? 'The product looks sharp.' : m.blur <= 0.6 ? 'The product looks a little soft. Check it at full size.' : 'The product looks blurred or heavily enlarged.',
    m.blur <= 0.45 ? '' : 'Try "Sharpen slightly". A badly blurred photo needs to be taken again.');

  const found = [m.words.length ? 'lines of shapes that look like lettering' : '', m.frame ? 'a border or frame line' : '', m.items.length ? `${m.items.length} separate ${m.items.length === 1 ? 'shape' : 'shapes'} apart from the main product (badge, prop or extra item)` : ''].filter(Boolean);
  add('text', 10, 'Text, badges and borders (estimate)', !found.length ? 'pass' : 'warn',
    found.length ? `Possibly found: ${found.join(', ')}. On ${preset.t} overlays are ${preset.text}.` : 'No separate lettering, badges or frame were found. Text printed across the product is not detected, so look yourself.',
    found.length ? 'Look at the marked areas. Remove overlays from the original photo, or try "Remove background". Items that are part of the sale are fine.' : '');

  const typeOk = preset.types.includes(facts.type);
  add('type', 4, 'File type', !typeOk || facts.animated ? 'fail' : 'pass',
    `${TYPE_NAME[facts.type]}${facts.animated ? ', animated' : ''}. ${preset.t} commonly accepts ${preset.types.map(t => TYPE_NAME[t]).join(', ')}.`, typeOk && !facts.animated ? '' : 'The export is a JPG.');

  const mb = facts.bytes / 1048576;
  add('bytes', 3, 'File size', mb > preset.mb ? 'fail' : 'pass', `${mb < 0.1 ? Math.round(facts.bytes / 1024) + ' KB' : mb.toFixed(1) + ' MB'}. Limit used here: ${preset.mb} MB.`, mb > preset.mb ? 'The export is compressed to fit.' : '');

  const wide = facts.profile && !['sRGB', 'embedded profile'].includes(facts.profile);
  const mode = facts.mode === 'CMYK' ? 'fail' : facts.mode !== 'RGB' || wide || m.clear > 0.002 ? 'warn' : 'pass';
  add('color', 3, 'Color mode', mode, `${facts.mode}${facts.profile ? ', ' + facts.profile : ''}${m.clear > 0.002 ? ', with transparent areas' : ''}. sRGB without transparency shows colors most predictably.`, mode === 'pass' ? '' : 'The export is an sRGB JPG with no transparency.');

  const total = out.reduce((a, c) => a + c.weight, 0);
  const score = Math.round(out.reduce((a, c) => a + c.weight * (c.status === 'pass' ? 1 : c.status === 'warn' ? 0.5 : 0), 0) / total * 100);
  const fails = out.filter(c => c.status === 'fail').length, warns = out.filter(c => c.status === 'warn').length;
  const rank = { fail: 0, warn: 1, pass: 2 };
  return { checks: out.sort((a, b) => rank[a.status] - rank[b.status]), score, fails, warns };
}

// ---------------------------------------------------------------- the fixed image
function sharpen(c) {
  const g = c.getContext('2d', { willReadFrequently: true }), img = g.getImageData(0, 0, c.width, c.height), d = img.data, o = new Uint8ClampedArray(d), w = c.width, row = w * 4;
  for (let y = 1; y < c.height - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * row + x * 4;
    if (o[i] === 255 && o[i + 1] === 255 && o[i + 2] === 255) continue;
    for (let k = i; k < i + 3; k++) d[k] = o[k] + 0.6 * (o[k] - (o[k - 4] + o[k + 4] + o[k - row] + o[k + row]) / 4);
  }
  g.putImageData(img, 0, 0);
}

// The model can leave stray flecks away from the product: clear every separate island under 0.15% of the image.
function dropFlecks(d, w, h) {
  const n = w * h, seen = new Uint8Array(n), stack = new Int32Array(n), limit = n * 0.0015;
  for (let start = 0; start < n; start++) {
    if (seen[start] || !d[start * 4 + 3]) continue;
    let top = 1, read = 0; stack[0] = start; seen[start] = 1;
    while (read < top) {
      const i = stack[read++], x = i % w;
      for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < n && !seen[j] && d[j * 4 + 3]) { seen[j] = 1; stack[top++] = j; }
    }
    if (top < limit) for (let k = 0; k < top; k++) d[stack[k] * 4 + 3] = 0;
  }
}

// opts: { bg: 'keep'|'whiten'|'remove', reach, center, fill, sharp }. cut = subject with a transparent background (for 'remove').
export function fixImage(src, cut, opts, size) {
  let base, box, backing = '#ffffff';
  if (opts.bg === 'remove') {
    base = canvasOf(cut.width, cut.height);
    const g = base.getContext('2d', { willReadFrequently: true }); g.drawImage(cut, 0, 0);
    const img = g.getImageData(0, 0, base.width, base.height), d = img.data;
    let x0 = base.width, y0 = base.height, x1 = -1, y1 = -1;
    for (let i = 3; i < d.length; i += 4) d[i] = Math.max(0, Math.min(255, (d[i] - 64) * 1.6)); // clear the faint haze the model can leave
    dropFlecks(d, base.width, base.height);
    for (let y = 0; y < base.height; y++) for (let x = 0; x < base.width; x++) {
      const i = (y * base.width + x) * 4 + 3;
      if (d[i] > 60 && Math.min(d[i - 3], d[i - 2], d[i - 1]) < 250) { /* a kept white backdrop is invisible and must not widen the box */ if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    }
    g.putImageData(img, 0, 0);
    box = x1 >= 0 ? { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 } : null;
  } else {
    const p = pixelsOf(src, 3000), frame = findFrame(p), seg = segment(p, opts.bg === 'whiten' ? opts.reach : 40, frame), { d, w, h } = p;
    box = seg.box && { x: seg.box.x0, y: seg.box.y0, w: seg.box.x1 - seg.box.x0 + 1, h: seg.box.y1 - seg.box.y0 + 1 };
    if (opts.bg === 'whiten') {
      const { bg } = seg;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const i = y * w + x, j = i * 4;
        if (bg[i] || x < frame || y < frame || x >= w - frame || y >= h - frame) { d[j] = d[j + 1] = d[j + 2] = 255; continue; }
        // soften the one-pixel rim so no gray halo is left around the product
        if ((bg[i - 1] || bg[i + 1] || bg[i - w] || bg[i + w]) && Math.min(d[j], d[j + 1], d[j + 2]) > 255 - opts.reach - 20) { d[j] = (d[j] + 255) >> 1; d[j + 1] = (d[j + 1] + 255) >> 1; d[j + 2] = (d[j + 2] + 255) >> 1; }
      }
    } else backing = `rgb(${seg.M.join(',')})`;
    p.g.putImageData(p.img, 0, 0); base = p.c;
  }
  const out = canvasOf(size, size), g = out.getContext('2d');
  g.fillStyle = backing; g.fillRect(0, 0, size, size); g.imageSmoothingQuality = 'high';
  let s, dx, dy;
  if (opts.center && box) { s = size * opts.fill / 100 / Math.max(box.w, box.h); dx = size / 2 - (box.x + box.w / 2) * s; dy = size / 2 - (box.y + box.h / 2) * s; }
  else { s = Math.min(size / base.width, size / base.height); dx = (size - base.width * s) / 2; dy = (size - base.height * s) / 2; }
  g.drawImage(base, dx, dy, base.width * s, base.height * s);
  if (opts.sharp) sharpen(out);
  out.enlarged = s * (opts.bg === 'remove' ? 1 : base.width / src.width);
  return out;
}

export async function jpgOf(canvas, maxMb) {
  let q = 0.95, blob = await toBlob(canvas, 'image/jpeg', q);
  while (blob.size > maxMb * 1048576 && q > 0.6) blob = await toBlob(canvas, 'image/jpeg', q -= 0.07);
  return blob;
}
