// Geometry, photo checks, sheet layout and file writers for the passport photo maker. No face or background editing anywhere in this file.
import { canvasOf, toBlob, pdfLib, VENDOR, userError } from './lib.js';

const RAD = Math.PI / 180;
export const mm2px = (mm, dpi) => mm / 25.4 * dpi;
export const mm2pt = mm => mm / 25.4 * 72;

// ---- crop geometry. crop = { cx, cy, H, rot } in photo pixels and degrees; aspect = width / height ----
const turn = (dx, dy, deg) => { const c = Math.cos(deg * RAD), s = Math.sin(deg * RAD); return [dx * c - dy * s, dx * s + dy * c]; };
export function project(p, crop, aspect) { const [x, y] = turn(p.x - crop.cx, p.y - crop.cy, crop.rot); return { x: x / (crop.H * aspect) + .5, y: y / crop.H + .5 }; }
const reach = (H, aspect, rot) => { const c = Math.abs(Math.cos(rot * RAD)), s = Math.abs(Math.sin(rot * RAD)), w = H * aspect; return [(w * c + H * s) / 2, (w * s + H * c) / 2]; };
export function maxH(src, aspect, rot) { const [ex, ey] = reach(1, aspect, rot); return Math.min(src.width / 2 / ex, src.height / 2 / ey); }
// Keep the frame inside the photo, so an export never contains invented edges.
export function clampCrop(src, crop, aspect) {
  const H = Math.min(crop.H, maxH(src, aspect, crop.rot)), [ex, ey] = reach(H, aspect, crop.rot);
  const fit = (v, e, size) => Math.min(Math.max(v, e), Math.max(e, size - e));
  return { ...crop, H, cx: fit(crop.cx, ex, src.width), cy: fit(crop.cy, ey, src.height) };
}
export function pan(crop, dx, dy) { const [x, y] = turn(-dx, -dy, -crop.rot); return { ...crop, cx: crop.cx + x, cy: crop.cy + y }; }
export const eyeMid = m => ({ x: (m.left.x + m.right.x) / 2, y: (m.left.y + m.right.y) / 2 });
export const eyeTilt = m => { const [a, b] = m.left.x <= m.right.x ? [m.left, m.right] : [m.right, m.left]; return Math.atan2(b.y - a.y, b.x - a.x) / RAD; };

export function measure(crop, marks, spec) {
  const a = spec.w / spec.h, top = project(marks.top, crop, a), chin = project(marks.chin, crop, a), eye = project(eyeMid(marks), crop, a);
  const mid = (top.x + chin.x) / 4 + eye.x / 2;
  return { top, chin, eye, head: (chin.y - top.y) * spec.h, headShare: chin.y - top.y, eyeUp: 1 - eye.y, gap: top.y * spec.h, off: (mid - .5) * spec.w, tilt: eyeTilt(marks) + crop.rot };
}
export function headState(m, spec) { if (!spec.head) return 'none'; return m.head < spec.head[0] - .02 ? 'small' : m.head > spec.head[1] + .02 ? 'large' : 'in'; }
export const eyeOk = (m, spec) => !spec.eye || (m.eyeUp >= spec.eye[0] - .001 && m.eyeUp <= spec.eye[1] + .001);

// Frame the head from the markers: aim for the middle of the allowed range, then step towards its edges until the frame fits inside the photo.
export function autoCrop(src, marks, spec, rot = 0) {
  const a = spec.w / spec.h, em = eyeMid(marks), origin = { cx: src.width / 2, cy: src.height / 2, H: 1, rot };
  const r = p => turn(p.x - origin.cx, p.y - origin.cy, rot), top = r(marks.top), chin = r(marks.chin), eye = r(em);
  const headPx = Math.max(8, chin[1] - top[1]), midX = (top[0] + chin[0]) / 4 + eye[0] / 2;
  const lo = spec.head ? spec.head[0] / spec.h : .66, hi = spec.head ? spec.head[1] / spec.h : .78, aim = (lo + hi) / 2, inset = (hi - lo) * .06, steps = [];
  for (let i = 0; i <= 20; i++) steps.push(lo + inset + (hi - lo - 2 * inset) * i / 20);
  steps.sort((x, y) => Math.abs(x - aim) - Math.abs(y - aim));
  let best = null, bestScore = Infinity;
  for (const f of steps) {
    const H = headPx / f, gap = (1 - f) * .42;
    const y0 = spec.eyeAim ? eye[1] - (1 - spec.eyeAim) * H : top[1] - gap * H; // top edge of the frame
    const [ox, oy] = turn(midX, y0 + H / 2, -rot);
    const c = clampCrop(src, { cx: origin.cx + ox, cy: origin.cy + oy, H, rot }, a), m = measure(c, marks, spec);
    const score = (c.H < H - .01 ? 5 : 0) + (m.top.y < .012 ? 3 : 0) + (m.chin.y > .98 ? 3 : 0) + (eyeOk(m, spec) ? 0 : 2) + Math.max(0, Math.abs(m.off) / spec.w - .02) * 20 + Math.abs(f - aim) * .5;
    if (score < bestScore) { bestScore = score; best = c; }
  }
  return best;
}
export function renderCrop(src, crop, aspect, w, h) {
  const c = canvasOf(w, h), g = c.getContext('2d', { willReadFrequently: true }), k = c.height / crop.H;
  g.imageSmoothingQuality = 'high'; g.translate(c.width / 2, c.height / 2); g.scale(c.width / (crop.H * aspect), k); g.rotate(crop.rot * RAD); g.translate(-crop.cx, -crop.cy); g.drawImage(src, 0, 0);
  return c;
}
export function rotate90(src, marks, dir) {
  const c = canvasOf(src.height, src.width), g = c.getContext('2d');
  g.translate(c.width / 2, c.height / 2); g.rotate(dir * Math.PI / 2); g.drawImage(src, -src.width / 2, -src.height / 2);
  const go = p => (dir > 0 ? { x: src.height - p.y, y: p.x } : { x: p.y, y: src.width - p.x });
  return { canvas: c, marks: { top: go(marks.top), chin: go(marks.chin), left: go(marks.left), right: go(marks.right) } };
}

// ---- photo advice. Every line is a hint, never a pass ----
const lum = (d, i) => .2126 * d[i] + .7152 * d[i + 1] + .0722 * d[i + 2];
export function inspect(src, crop, marks, spec) {
  const a = spec.w / spec.h, h = 450, w = Math.round(h * a), g = renderCrop(src, crop, a, w, h).getContext('2d'), d = g.getImageData(0, 0, w, h).data, m = measure(crop, marks, spec), out = [];
  const add = (id, level, title, text) => out.push({ id, level, title, text });
  // resolution
  const dpi = crop.H / (spec.h / 25.4), need = spec.digital && spec.digital.mode === 'crop' ? (spec.digital.exact ? spec.digital.exact[1] : spec.digital.minH) : 0;
  if (dpi < 200) add('res', 'fix', 'Low resolution', `Only about ${Math.round(dpi)} dots per inch at print size. Use the original camera file, or take the photo from closer.`);
  else if (dpi < 300 || crop.H < need) add('res', 'look', 'Resolution is a little low', crop.H < need ? `The cropped area is ${Math.round(crop.H)} px tall and the online file needs ${need} px, so it would be enlarged.` : `About ${Math.round(dpi)} dots per inch at print size. 300 or more prints sharper.`);
  else add('res', 'ok', 'Resolution', `About ${Math.round(dpi)} dots per inch at print size.`);
  // sharpness: edge energy inside the face, relative to its contrast
  const S = 300, fc = { ...crop }, hp = m.headShare * crop.H, mid = { x: (marks.top.x + marks.chin.x) / 2, y: (marks.top.y + marks.chin.y) / 2 };
  fc.cx = mid.x; fc.cy = mid.y; fc.H = hp; const fg = renderCrop(src, fc, .62, S * .62, S), fw = fg.width, fd = fg.getContext('2d').getImageData(0, 0, fw, S).data, L = new Float32Array(fw * S);
  for (let i = 0; i < L.length; i++) L[i] = lum(fd, i * 4);
  let sum = 0, sq = 0, n = 0, ls = 0, lq = 0, hot = 0, dark = 0, lt = 0, rt = 0, ln = 0, rn = 0;
  for (let y = 60; y < S - 12; y++) for (let x = 12; x < fw - 12; x++) {
    const i = y * fw + x, v = L[i], k = 4 * v - L[i - 1] - L[i + 1] - L[i - fw] - L[i + fw];
    sum += k; sq += k * k; ls += v; lq += v * v; n++; if (v > 250) hot++; if (v < 22) dark++;
    if (y > 120 && y < 240) { if (x > fw * .16 && x < fw * .42) { lt += v; ln++; } else if (x > fw * .58 && x < fw * .84) { rt += v; rn++; } }
  }
  const mean = ls / n, sharp = (sq / n - (sum / n) ** 2) / Math.max(60, lq / n - mean * mean) * 1000;
  if (sharp < 6) add('blur', 'fix', 'The face looks blurred', 'Hold the camera steady, tap the face to focus and take it again.');
  else if (sharp < 14) add('blur', 'look', 'The face may be a little soft', 'Zoom in on the original and check that the eyes are crisp.');
  else add('blur', 'ok', 'Sharpness', 'The face looks in focus.');
  // light
  const L1 = lt / ln, R1 = rt / rn, side = Math.abs(L1 - R1) / Math.max(L1, R1, 1);
  if (mean < 62) add('light', 'fix', 'The face looks dark', 'Face a window or a soft lamp and take it again. Do not brighten the photo in an editor.');
  else if (hot / n > .08) add('light', 'fix', 'Bright spots on the face', 'Turn the flash off or move back from the light.');
  else if (side > .2) add('light', 'look', 'One side of the face is darker', 'Turn towards the light so both cheeks are lit evenly.');
  else add('light', 'ok', 'Lighting', 'Both sides of the face look evenly lit.');
  // background: everything outside a generous oval around head and hair, above the shoulders
  const rx = m.headShare * h * .56, ry = m.headShare * h * .68, cx = m.eye.x * w, cyy = (m.top.y + m.chin.y) / 2 * h, yEnd = Math.min(h, Math.round(m.eye.y * h + m.headShare * h * .15)), px = [];
  for (let y = 3; y < yEnd; y += 3) for (let x = 3; x < w - 3; x += 3) if (((x - cx) / rx) ** 2 + ((y - cyy) / ry) ** 2 > 1) px.push((y * w + x) * 4);
  if (px.length < 60) add('bg', 'look', 'Not much background is visible', 'Look at it yourself: it should be plain, with no shadows.');
  else {
    let s1 = 0, s2 = 0, sat = 0; const v = px.map(i => { const q = lum(d, i); s1 += q; s2 += q * q; sat += Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2]); return q; }).sort((x, y) => x - y);
    const avg = s1 / v.length, dev = Math.sqrt(Math.max(0, s2 / v.length - avg * avg)), spread = v[Math.floor(v.length * .96)] - v[Math.floor(v.length * .04)], col = sat / v.length;
    if (avg < 140) add('bg', 'fix', 'The background looks dark', `Stand in front of a plain, light wall. This document asks for: ${spec.background.toLowerCase()}.`);
    else if (dev > 17 || spread > 52) add('bg', 'fix', 'The background looks uneven', 'Shadows or objects show behind the head. Step about half a metre away from the wall and light it evenly.');
    else if (spec.white && (avg < 205 || col > 26)) add('bg', 'look', 'The background may not be white enough', 'Use a white wall or hang a white sheet, with more light on it.');
    else if (dev > 9 || spread > 28) add('bg', 'look', 'The background shades slightly', 'Check for a soft shadow behind the head.');
    else add('bg', 'ok', 'Background', 'It looks plain and even.');
  }
  // tilt, centring, room
  const t = Math.abs(m.tilt);
  if (t > 6) add('tilt', 'fix', 'The head is tilted', `The eyes are about ${t.toFixed(0)}° off level. Straighten it, or better, take it again with the head upright.`);
  else if (t > 2) add('tilt', 'look', 'The eyes are not quite level', `About ${t.toFixed(1)}° off. Select Level the eyes.`);
  else add('tilt', 'ok', 'Head position', 'The eyes are level.');
  if (Math.abs(m.off) > spec.w * .05) add('mid', 'look', 'The head is off centre', 'Drag the photo in the frame, or select Reset the crop.');
  if (m.top.y < .012) add('room', 'fix', 'The top of the head touches the edge', 'Take the photo again with more space above the head.');
  if (m.chin.y > .97) add('room2', 'fix', 'The chin touches the edge', 'Take the photo again with the shoulders in view.');
  if (spec.eye && !eyeOk(m, spec)) add('eye', 'fix', 'Eye height is outside the range', `The eyes sit ${Math.round(m.eyeUp * 100)}% up from the bottom. This document asks for ${Math.round(spec.eye[0] * 100)}% to ${Math.round(spec.eye[1] * 100)}%.`);
  const rank = { fix: 0, look: 1, ok: 2 };
  return out.sort((x, y) => rank[x.level] - rank[y.level]);
}

// ---- print sheets ----
export const PAPERS = [
  { id: '4x6', t: '4 × 6 in', w: 101.6, h: 152.4 }, { id: '5x7', t: '5 × 7 in', w: 127, h: 177.8 }, { id: '10x15', t: '10 × 15 cm', w: 100, h: 150 },
  { id: 'a4', t: 'A4', w: 210, h: 297, big: true }, { id: 'letter', t: 'Letter', w: 215.9, h: 279.4, big: true },
];
const STRIP = 14; // mm kept free at the bottom of A4 and Letter for the measuring line
function shelves(items, W, H, gap) {
  const out = []; let x = 0, y = 0, rowH = 0, maxX = 0;
  for (const it of items) {
    if (it.w > W + .001) return null;
    if (x > 0 && x + it.w > W + .001) { x = 0; y += rowH + gap; rowH = 0; }
    if (y + it.h > H + .001) return null;
    out.push({ ...it, x, y }); x += it.w + gap; rowH = Math.max(rowH, it.h); maxX = Math.max(maxX, x - gap);
  }
  return { out, w: maxX, h: y + rowH };
}
// sizes = [{ key, w, h, n }], the first one may have n = 'fill'. Returns { W, H, items, capacity, strip } or null when it does not fit.
export function layout(paperId, sizes, tight) {
  const p = PAPERS.find(x => x.id === paperId) || PAPERS[0], margin = tight ? 0 : p.big ? 8 : 3, gap = tight ? 0 : p.big ? 2.5 : 1.5; let best = null;
  for (const [W, H] of [[p.w, p.h], [p.h, p.w]]) {
    const iw = W - 2 * margin, ih = H - 2 * margin - (p.big ? STRIP : 0), [main, ...rest] = sizes;
    const list = n => [main, ...rest].flatMap((s, i) => Array.from({ length: i ? s.n : n }, () => s)).sort((a, b) => b.h - a.h || b.w - a.w);
    let cap = 0, fit = null, wanted = null;
    for (let n = 1; n <= 200; n++) { const r = shelves(list(n), iw, ih, gap); if (!r) break; cap = n; fit = r; if (n === main.n) wanted = r; }
    if (!cap) continue;
    const r = main.n === 'fill' ? fit : wanted || fit;
    if (!best || cap > best.capacity) best = { W, H, capacity: cap, count: main.n === 'fill' ? cap : Math.min(main.n, cap), strip: !!p.big, gap, margin, items: r.out.map(i => ({ ...i, x: i.x + (W - r.w) / 2, y: i.y + margin + (p.big ? Math.min(6, (ih - r.h) / 2) : (ih - r.h) / 2) })) };
  }
  return best;
}
// cut guides as [x1, y1, x2, y2] in mm. They are drawn first, so a photo always covers any line that would cross it.
export function guides(L, mode) {
  if (mode === 'none') return []; const s = [];
  for (const i of L.items) for (const [x, y] of [[i.x, i.y], [i.x + i.w, i.y], [i.x, i.y + i.h], [i.x + i.w, i.y + i.h]]) {
    if (mode === 'full') s.push([0, y, L.W, y], [x, 0, x, L.H - (L.strip ? STRIP : 0)]);
    else { const dx = x === i.x ? -1 : 1, dy = y === i.y ? -1 : 1; s.push([x, y, x + dx * 3, y], [x, y, x, y + dy * 3]); }
  }
  return s;
}
let fontP = null;
const font = () => (fontP ||= (async () => { try { const f = new FontFace('PP Manrope', `url(${VENDOR()}fonts/manrope-latin-wght-normal.woff2)`, { weight: '200 800' }); await f.load(); document.fonts.add(f); } catch (e) { /* the page font is used instead */ } })());
const FACE = '"PP Manrope","Schibsted Grotesk","Segoe UI",sans-serif';
async function strip(dpi) { // 120 x 9 mm: a 50 mm line and one sentence
  await font(); const k = dpi / 25.4, c = canvasOf(120 * k, 9 * k), g = c.getContext('2d'), y = 2.2 * k;
  g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = '#1B2342';
  g.fillRect(35 * k, y - .1 * k, 50 * k, .2 * k); g.fillRect(35 * k, y - 1.4 * k, .2 * k, 2.8 * k); g.fillRect(84.8 * k, y - 1.4 * k, .2 * k, 2.8 * k);
  g.font = `600 ${2.7 * k}px ${FACE}`; g.textAlign = 'center'; g.fillText('This line is 50 mm long. If yours is not, print again at 100% with no scaling.', 60 * k, 7.4 * k);
  return c;
}
// photos: key -> function(w, h) that returns the cropped photo as a canvas
export async function sheetCanvas(L, photos, mode, dpi) {
  const px = v => Math.round(mm2px(v, dpi)), c = canvasOf(px(L.W), px(L.H)), g = c.getContext('2d');
  if (!g) throw userError('This device cannot draw a sheet that large. Choose 300 dpi.');
  g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.strokeStyle = '#8A93AD'; g.lineWidth = Math.max(1, px(.12)); g.beginPath();
  for (const [a, b, x, y] of guides(L, mode)) { g.moveTo(px(a), px(b)); g.lineTo(px(x), px(y)); } g.stroke();
  const made = {};
  for (const i of L.items) { const w = px(i.w), h = px(i.h), k = i.key; made[k] ||= photos[k](w, h); g.drawImage(made[k], px(i.x), px(i.y)); }
  if (L.strip) { const s = await strip(dpi); g.drawImage(s, Math.round((c.width - s.width) / 2), px(L.H - STRIP + 1)); }
  return c;
}
export async function sheetPdf(L, photos, mode, dpi, title) {
  const { PDFDocument, rgb, PrintScaling } = await pdfLib(), doc = await PDFDocument.create(), W = mm2pt(L.W), H = mm2pt(L.H), page = doc.addPage([W, H]);
  doc.setTitle(title); try { doc.catalog.getOrCreateViewerPreferences().setPrintScaling(PrintScaling.None); } catch (e) { /* a hint for the print dialog only */ }
  for (const [a, b, x, y] of guides(L, mode)) page.drawLine({ start: { x: mm2pt(a), y: H - mm2pt(b) }, end: { x: mm2pt(x), y: H - mm2pt(y) }, thickness: .35, color: rgb(.54, .58, .68) });
  const made = {};
  for (const i of L.items) {
    made[i.key] ||= await doc.embedJpg(await (await toBlob(photos[i.key](mm2px(i.w, dpi), mm2px(i.h, dpi)), 'image/jpeg', .96)).arrayBuffer());
    page.drawImage(made[i.key], { x: mm2pt(i.x), y: H - mm2pt(i.y + i.h), width: mm2pt(i.w), height: mm2pt(i.h) });
  }
  if (L.strip) { const s = await doc.embedPng(await (await toBlob(await strip(600))).arrayBuffer()); page.drawImage(s, { x: (W - mm2pt(120)) / 2, y: mm2pt(STRIP - 1 - 9), width: mm2pt(120), height: mm2pt(9) }); }
  return new Blob([await doc.save()], { type: 'application/pdf' });
}

// ---- JPEG with the right dots per inch in its header ----
export async function jpegWithDpi(canvas, dpi, q) {
  const blob = await toBlob(canvas, 'image/jpeg', q), b = new Uint8Array(await blob.arrayBuffer());
  const app0 = [0xFF, 0xE0, 0, 16, 0x4A, 0x46, 0x49, 0x46, 0, 1, 1, 1, dpi >> 8, dpi & 255, dpi >> 8, dpi & 255, 0, 0];
  const has = b[2] === 0xFF && b[3] === 0xE0 && b[6] === 0x4A && b[7] === 0x46, skip = has ? 4 + (b[4] << 8 | b[5]) : 2;
  return new Blob([b.slice(0, 2), new Uint8Array(app0), b.slice(skip)], { type: 'image/jpeg' });
}
// One JPEG inside the pixel and KB limits. Never drops below the pixel minimum; says so when a limit cannot be met.
export async function digitalFile(src, crop, spec, userKB) {
  const D = spec.digital, ratio = D.w / D.h, base = spec.w / spec.h, c = { ...crop, H: Math.min(crop.H, crop.H * base / ratio) };
  const maxB = Math.min(D.maxKB || Infinity, userKB || Infinity) * 1000, minB = (D.minKB || 0) * 1024, size = h => (D.exact ? D.exact : [Math.round(h * ratio), Math.round(h)]);
  let h = D.exact ? D.exact[1] : Math.round(Math.min(D.maxH, Math.max(D.minH, c.H)));
  const make = async (hh, q) => { const [w, y] = size(hh); return jpegWithDpi(renderCrop(src, c, ratio, w, y), 300, q); };
  let blob = await make(h, .95);
  for (let go = 0; blob.size > maxB && go < 12; go++) {
    let lo = .55, hi = .95, ok = null;
    for (let i = 0; i < 6; i++) { const q = (lo + hi) / 2, t = await make(h, q); if (t.size <= maxB) { ok = t; lo = q; } else hi = q; }
    if (ok) { blob = ok; break; }
    if (D.exact || h <= D.minH) { blob = await make(h, .4); break; }
    h = Math.max(D.minH, Math.round(h * .85)); blob = await make(h, .95);
  }
  if (blob.size < minB) { blob = await make(h, 1); while (blob.size < minB && !D.exact && h < D.maxH) { h = Math.min(D.maxH, Math.round(h * 1.15)); blob = await make(h, 1); } }
  const [w, y] = size(h);
  return { blob, w, h: y, tooBig: blob.size > maxB, tooSmall: blob.size < minB, enlarged: y > c.H * 1.02 };
}