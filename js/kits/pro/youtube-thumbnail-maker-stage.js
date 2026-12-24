// The canvas you work on: pick, move, resize and rotate with mouse, touch or keys, with snapping and guides.
import { h } from './lib.js';
import { regionOf, unitOf } from './youtube-thumbnail-maker-layouts.js';
import { textHeight } from './youtube-thumbnail-maker-draw.js';

const HANDLES = [['nw', -1, -1], ['ne', 1, -1], ['se', 1, 1], ['sw', -1, 1], ['n', 0, -1], ['e', 1, 0], ['s', 0, 1], ['w', -1, 0]];
const rotv = (x, y, a) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
export const free = l => l.type === 'text' && l.auto === false;
// a text box with its own size grows and shrinks with the words
export function fitBox(l) { if (!free(l)) return; const H = Math.max(4, textHeight(l)); if (Math.abs(H - l.h) < 0.5) return; const a = (l.rot || 0) * Math.PI / 180, [dx, dy] = rotv(0, (H - l.h) / 2, a); l.x += dx; l.y += dy; l.h = H; }
// sizes that grow with the layer, so outlines and shadows keep their look
const GROW = ['fs', 'lw', 'ow', 'sd', 'sb', 'blur'];
// scale a layer about its center
export function scaleLayer(l, s, o = l) { l.w = o.w * s; l.h = o.h * s; for (const k of GROW) if (o[k]) l[k] = o[k] * s; fitBox(l); }

// api: { size(), layers(), sel(), select(id, fromCanvas), changed(live), openText(), dropFiles(files, layer), key(e) }
export function stage(api) {
  const canvas = h('canvas', { class: 'prP-canvas', role: 'img', 'aria-label': 'Your design' }), box = h('div', { class: 'prP-box', 'aria-hidden': 'true' }), vline = h('div', { class: 'prP-gl v', hidden: true }), hline = h('div', { class: 'prP-gl h', hidden: true }), zones = h('div', { class: 'prP-zones', 'aria-hidden': 'true' });
  const hs = HANDLES.map(([k, sx, sy]) => { const e = h('div', { class: 'prP-h ' + (sx && sy ? 'c' : 's'), 'data-h': k }); e.sx = sx; e.sy = sy; return e; }), turn = h('div', { class: 'prP-h r', 'data-h': 'rot' });
  const over = h('div', { class: 'prP-over', tabindex: '0', role: 'application', 'aria-label': 'Canvas. Page up and Page down pick a layer, arrow keys move it, plus and minus resize it.' }, zones, vline, hline, box, ...hs, turn), sheet = h('div', { class: 'prP-sheet' }, canvas, over), el = h('div', { class: 'prP-bench' }, sheet);
  const cur = () => api.layers().find(l => l.id === api.sel());
  const scale = () => over.clientWidth / api.size().w;

  function place() {
    const l = cur(), z = api.size(), r = over.clientWidth / z.w, on = !!l && !l.hide; box.hidden = !on; [...hs, turn].forEach(e => { e.hidden = !on || l.lock; }); over.style.touchAction = on && !l.lock ? 'none' : 'pan-y pinch-zoom'; over.classList.toggle('locked', !!(l && l.lock)); if (!on) return;
    const w = l.w * r, hh = l.h * r, a = (l.rot || 0) * Math.PI / 180; Object.assign(box.style, { width: w + 'px', height: hh + 'px', transform: `translate(${l.x * r - w / 2}px,${l.y * r - hh / 2}px) rotate(${l.rot || 0}deg)` });
    const ew = Math.max(w, 46) / 2, eh = Math.max(hh, 46) / 2, W = over.clientWidth, H = over.clientHeight, fix = (e, x, y) => { const [dx, dy] = rotv(x, y, a); e.style.transform = `translate(${Math.min(W + 6, Math.max(-6, l.x * r + dx))}px,${Math.min(H + 6, Math.max(-6, l.y * r + dy))}px)`; };
    const sides = !['icon', 'face'].includes(l.type) && !free(l); for (const e of hs) { fix(e, e.sx * ew, e.sy * eh); if (!(e.sx && e.sy)) e.hidden = l.lock || (free(l) ? !e.sx : !sides) || (e.sx ? hh < 64 : w < 64); }
    const [, up] = rotv(0, -eh - 30, a), high = l.y * r + up < -4; fix(turn, 0, high ? eh + 30 : -eh - 30); if (high && l.y * r + rotv(0, eh + 30, a)[1] > H) fix(turn, 0, -eh + 40);
  }
  function drawZones(list) { const z = api.size(); zones.replaceChildren(...list.map(o => h('div', { class: 'prP-zone ' + o.kind, style: `left:${o.x / z.w * 100}%;top:${o.y / z.h * 100}%;width:${o.w / z.w * 100}%;height:${o.h / z.h * 100}%` }, h('span', {}, o.t)))); }

  const at = e => { const b = over.getBoundingClientRect(), z = api.size(); return [(e.clientX - b.left) / b.width * z.w, (e.clientY - b.top) / b.height * z.h]; };
  const hits = (l, [x, y], pad = 0) => { const [dx, dy] = rotv(x - l.x, y - l.y, -(l.rot || 0) * Math.PI / 180); return Math.abs(dx) <= l.w / 2 + pad && Math.abs(dy) <= l.h / 2 + pad; };
  const pickAt = p => { const pad = 6 / scale(); return [...api.layers()].reverse().find(l => !l.hide && !l.lock && hits(l, p, l.type === 'mark' || l.type === 'text' ? pad : 0)); };

  const extents = l => { const a = (l.rot || 0) * Math.PI / 180, w = Math.abs(Math.cos(a)) * l.w + Math.abs(Math.sin(a)) * l.h, hh = Math.abs(Math.sin(a)) * l.w + Math.abs(Math.cos(a)) * l.h; return [w / 2, hh / 2]; };
  function snap(l) {
    vline.hidden = hline.hidden = true; if (!api.snapOn()) return; const z = api.size(), R = regionOf(z), tol = 6 / scale(), [ex, ey] = extents(l), m = 0.04 * Math.min(R.w, R.h);
    const xs = [z.w / 2, 0, z.w, R.x + m, R.x + R.w - m, R.x, R.x + R.w], ys = [z.h / 2, 0, z.h, R.y + m, R.y + R.h - m, R.y, R.y + R.h]; for (const o of api.layers()) { if (o.id === l.id || o.hide) continue; const [a, b] = extents(o); xs.push(o.x, o.x - a, o.x + a); ys.push(o.y, o.y - b, o.y + b); }
    const best = (list, c, e) => { let b = null; for (const t of list) for (const o of [0, -e, e]) { const d = t - (c + o); if (Math.abs(d) <= tol && (!b || Math.abs(d) < Math.abs(b.d))) b = { d, t }; } return b; };
    const bx = best(xs, l.x, ex), by = best(ys, l.y, ey); if (bx) { l.x += bx.d; vline.hidden = false; vline.style.left = bx.t / z.w * 100 + '%'; } if (by) { l.y += by.d; hline.hidden = false; hline.style.top = by.t / z.h * 100 + '%'; }
  }
  const pts = new Map(); let act = null;
  const pinch = l => { const [a, b] = [...pts.values()]; return { d: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, a: Math.atan2(b[1] - a[1], b[0] - a[0]), cx: (a[0] + b[0]) / 2, cy: (a[1] + b[1]) / 2, o: { ...l } }; };
  over.addEventListener('pointerdown', e => {
    if (e.button > 0) return; const p = at(e); pts.set(e.pointerId, p); let l = cur();
    if (pts.size === 2 && l && !l.lock) { act = { m: 'pinch', s: pinch(l) }; return; } if (pts.size > 1) return;
    const hd = e.target.dataset && e.target.dataset.h;
    if (hd && l) { e.preventDefault(); try { over.setPointerCapture(e.pointerId); } catch (x) { /* pointer already gone */ } const a = (l.rot || 0) * Math.PI / 180; if (hd === 'rot') act = { m: 'rot', o: { ...l }, a0: Math.atan2(p[1] - l.y, p[0] - l.x) }; else { const [, sx, sy] = HANDLES.find(q => q[0] === hd), [ax, ay] = rotv(-sx * l.w / 2, -sy * l.h / 2, a), [gx, gy] = rotv(sx * l.w / 2, sy * l.h / 2, a); act = { m: 'size', sx, sy, o: { ...l }, ax: l.x + ax, ay: l.y + ay, ox: l.x + gx - p[0], oy: l.y + gy - p[1] }; } return; }
    const touch = e.pointerType === 'touch', hit = l && !l.lock && !l.hide && hits(l, p) && (touch || pickAt(p) === l || e.altKey) ? l : pickAt(p);
    if (!hit) { act = { m: 'empty', p }; if (!touch) { act = null; api.select(null, true); } return; }
    if (touch && hit !== l) { act = { m: 'tap', id: hit.id, p }; return; }
    if (hit !== l) { api.select(hit.id, true); l = cur(); } try { over.setPointerCapture(e.pointerId); } catch (x) { /* ignore */ } act = { m: 'move', o: { ...l }, p, moved: false };
  });
  over.addEventListener('pointermove', e => {
    if (!pts.has(e.pointerId)) { const p = at(e); if (e.pointerType === 'mouse' && !(e.target.dataset && e.target.dataset.h)) over.style.cursor = pickAt(p) ? 'move' : 'default'; return; }
    const p = at(e); pts.set(e.pointerId, p); const l = cur(); if (!act || !l) return; const tol = 3 / scale();
    if (act.m === 'pinch') { if (pts.size < 2) return; const n = pinch(l), s = act.s; scaleLayer(l, Math.max(0.05, n.d / s.d), s.o); let r = (s.o.rot || 0) + (n.a - s.a) * 180 / Math.PI; r = tidy(r); l.rot = r; l.x = s.o.x + n.cx - s.cx; l.y = s.o.y + n.cy - s.cy; }
    else if (act.m === 'move') { const dx = p[0] - act.p[0], dy = p[1] - act.p[1]; if (!act.moved && Math.hypot(dx, dy) < tol) return; act.moved = true; l.x = act.o.x + dx; l.y = act.o.y + dy; if (e.shiftKey) Math.abs(dx) > Math.abs(dy) ? (l.y = act.o.y) : (l.x = act.o.x); snap(l); }
    else if (act.m === 'rot') { act.moved = true; l.rot = tidy((act.o.rot || 0) + (Math.atan2(p[1] - l.y, p[0] - l.x) - act.a0) * 180 / Math.PI, e.shiftKey); }
    else if (act.m === 'size') {
      act.moved = true; const o = act.o, a = (o.rot || 0) * Math.PI / 180, [lx, ly] = rotv(p[0] + act.ox - act.ax, p[1] + act.oy - act.ay, -a), { sx, sy } = act, min = 14 * unitOf(api.size()); let w = o.w, hh = o.h;
      if (sx && sy) { const s = Math.max(min / Math.min(o.w, o.h), (lx * sx * o.w + ly * sy * o.h) / (o.w * o.w + o.h * o.h)); w = o.w * s; hh = o.h * s; for (const k of GROW) if (o[k]) l[k] = o[k] * s; } else if (sx) w = Math.max(min, lx * sx); else hh = Math.max(min, ly * sy);
      l.w = w; l.h = hh; if (free(l)) l.h = textHeight(l); const [cx, cy] = rotv(sx * l.w / 2, (free(l) && !sy ? 0 : sy) * l.h / 2, a); l.x = act.ax + cx; l.y = act.ay + cy; if (free(l) && !sy) { const [qx, qy] = rotv(0, (l.h - o.h) / 2, a); l.x += qx; l.y += qy; }
    } else return;
    api.changed(true);
  });
  const end = e => {
    pts.delete(e.pointerId); vline.hidden = hline.hidden = true; const a = act; if (pts.size) { if (a && a.m === 'pinch') act = null; api.changed(); return; } act = null; if (!a || e.type === 'pointercancel') return;
    if (a.m === 'tap') { const p = at(e); if (Math.hypot(p[0] - a.p[0], p[1] - a.p[1]) < 12 / scale()) api.select(a.id, true); } else if (a.m === 'empty') api.select(null, true); else if (a.moved || a.m === 'pinch') api.changed();
  };
  over.addEventListener('pointerup', end); over.addEventListener('pointercancel', end);
  over.addEventListener('dblclick', e => { const l = pickAt(at(e)); if (l && (l.type === 'text' || l.type === 'badge')) { api.select(l.id, true); api.openText(); } });
  for (const t of ['dragenter', 'dragover']) el.addEventListener(t, e => { e.preventDefault(); el.classList.add('over'); });
  el.addEventListener('dragleave', e => { if (!el.contains(e.relatedTarget)) el.classList.remove('over'); });
  el.addEventListener('drop', e => { e.preventDefault(); el.classList.remove('over'); const f = [...((e.dataTransfer && e.dataTransfer.files) || [])]; if (f.length) { const p = at(e), l = [...api.layers()].reverse().find(q => q.type === 'photo' && !q.hide && hits(q, p)); api.dropFiles(f, l); } });
  over.addEventListener('keydown', api.key); new ResizeObserver(() => api.resized()).observe(sheet);
  return { el, sheet, canvas, over, place, drawZones };
}
export const tidy = (r, step) => { r = ((r + 180) % 360 + 360) % 360 - 180; if (step) return Math.round(r / 15) * 15; const n = Math.round(r / 45) * 45; return Math.abs(r - n) < 3 ? (n === -180 ? 180 : n) : Math.round(r * 10) / 10; };
