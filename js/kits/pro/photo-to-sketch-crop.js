// Turning, straightening and cropping. The crop is kept as fractions of the turned photo.
import { h, canvasOf } from './lib.js';
import { CPU } from './calendar-maker-draw.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
// quarter turns plus a fine angle; the picture is enlarged just enough that no empty corner shows
export function turn(src, q, fine) {
  if (!q && !fine) return src; const odd = q % 2, W = odd ? src.height : src.width, H = odd ? src.width : src.height, c = canvasOf(W, H), g = c.getContext('2d', CPU), a = Math.abs(fine) * Math.PI / 180, k = Math.cos(a) + Math.sin(a) * Math.max(W / H, H / W);
  g.imageSmoothingQuality = 'high'; g.translate(W / 2, H / 2); g.rotate((q * 90 + fine) * Math.PI / 180); g.scale(k, k); g.drawImage(src, -src.width / 2, -src.height / 2); return c;
}
export function cut(src, [x, y, w, hh], max, min = 0) {
  const sw = Math.max(8, w * src.width), sh = Math.max(8, hh * src.height), k = clamp(1, min / Math.max(sw, sh), max / Math.max(sw, sh)), c = canvasOf(Math.max(8, sw * k), Math.max(8, sh * k)), g = c.getContext('2d', CPU);
  g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.imageSmoothingQuality = 'high'; g.drawImage(src, x * src.width, y * src.height, sw, sh, 0, 0, c.width, c.height); return c;
}

// over: positioned element that covers the picture. size() -> [w, h] of the turned photo in pixels
export function cropper({ over, size, get, set }) {
  let ratio = 0, from = null; const MIN = 0.06;
  const box = h('div', { class: 'prN-crop', role: 'group', 'aria-label': 'Crop' }), move = h('button', { type: 'button', class: 'prN-move', 'aria-label': 'Crop area. Arrow keys move it, Shift and arrow keys change its size.' });
  const corners = [[0, 0, 'Top left'], [1, 0, 'Top right'], [0, 1, 'Bottom left'], [1, 1, 'Bottom right']].map(([cx, cy, t]) => { const b = h('button', { type: 'button', class: 'prN-corner', 'aria-label': t + ' corner of the crop area. Arrow keys move it.' }); b.style.left = cx * 100 + '%'; b.style.top = cy * 100 + '%'; hook(b, cx, cy); return b; });
  box.append(move, ...corners); hook(move, -1, -1);
  const at = e => { const r = over.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]; };
  const show = () => { const [x, y, w, hh] = get(); Object.assign(box.style, { left: x * 100 + '%', top: y * 100 + '%', width: w * 100 + '%', height: hh * 100 + '%' }); };
  const put = r => { set(r.map(v => +clamp(v, 0, 1).toFixed(5))); show(); };
  function corner(r, cx, cy, px, py) { // drag one corner, the opposite one stays
    const [x, y, w, hh] = r, ax = cx ? x : x + w, ay = cy ? y : y + hh, maxW = cx ? 1 - ax : ax, maxH = cy ? 1 - ay : ay; let W = clamp(cx ? px - ax : ax - px, MIN, maxW), H = clamp(cy ? py - ay : ay - py, MIN, maxH);
    if (ratio) { const [pw, ph] = size(), k = ratio * ph / pw; W = Math.max(W, H * k); H = W / k; const f = Math.min(1, maxW / W, maxH / H); W *= f; H *= f; } put([cx ? ax : ax - W, cy ? ay : ay - H, W, H]);
  }
  function hook(el, cx, cy) {
    el.addEventListener('pointerdown', e => { if (e.button) return; e.stopPropagation(); from = { p: at(e), r: get(), id: e.pointerId }; try { el.setPointerCapture(e.pointerId); } catch (x) { /* synthetic pointer */ } });
    el.addEventListener('pointermove', e => { if (!from || from.id !== e.pointerId) return; e.stopPropagation(); const p = at(e), dx = p[0] - from.p[0], dy = p[1] - from.p[1], [x, y, w, hh] = from.r; if (cx < 0) put([clamp(x + dx, 0, 1 - w), clamp(y + dy, 0, 1 - hh), w, hh]); else corner(from.r, cx, cy, (cx ? x + w : x) + dx, (cy ? y + hh : y) + dy); });
    for (const t of ['pointerup', 'pointercancel']) el.addEventListener(t, () => { from = null; });
    el.addEventListener('keydown', e => { const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!d || e.ctrlKey || e.metaKey || e.altKey) return; e.preventDefault(); e.stopPropagation(); const s = 0.015, [x, y, w, hh] = get(); if (cx >= 0) corner(get(), cx, cy, (cx ? x + w : x) + d[0] * s, (cy ? y + hh : y) + d[1] * s); else if (e.shiftKey) corner(get(), 1, 1, x + w + d[0] * s, y + hh + d[1] * s); else put([clamp(x + d[0] * s, 0, 1 - w), clamp(y + d[1] * s, 0, 1 - hh), w, hh]); });
  }
  return { el: box, focus: () => move.focus({ preventScroll: true }), show, setRatio(r) { ratio = r; if (!r) return; const [pw, ph] = size(), k = r * ph / pw, [x, y, w, hh] = get(), mx = x + w / 2, my = y + hh / 2; let W = Math.max(w, hh * k), H = W / k; const f = Math.min(1, 1 / W, 1 / H); W *= f; H *= f; put([clamp(mx - W / 2, 0, 1 - W), clamp(my - H / 2, 0, 1 - H), W, H]); } };
}
