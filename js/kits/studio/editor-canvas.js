// Design Studio editor: the stage. Every element is rendered by renderSVG() into its own layer (cached by fingerprint), so a
// change repaints one layer. Move and rotate are CSS transforms during the gesture; selection chrome is an HTML overlay.
import { bbox, bboxOf, hitTest, hitRect, handlesFor, resizeFromHandle, rotationFromPoint, centre, rotatePoint } from './model.js';
import { renderSVG, layoutText } from './render.js';
import { previewFont, fontCss } from './fonts.js';
import { h, ic, clamp, num, round, fingerprint, paintBase, rafThrottle, UNIT_PER_DU } from './editor-util.js';

const MIN_Z = 0.04, MAX_Z = 8;
const CARD = { text: 'text', shape: 'shape', icon: 'icon', image: 'image', qr: 'QR code', group: 'group' };
export const describeEl = el => { if (!el) return ''; const t = CARD[el.type] || el.type; return el.type === 'text' ? `text "${String(el.text || '').slice(0, 30)}"` : `${t}${el.name && el.name !== 'Shape' && el.name !== 'Image' ? ' ' + el.name : ''}`; };

// Layer SVGs sit side by side in one document, so ids (gradients, clips, filters) must be unique per layer.
function prepSvg(svg, pre) {
  let s = svg.replace(/<svg\b([^>]*)>/, (m, a) => '<svg' + a.replace(/\s(width|height)="[^"]*"/g, '') + ' style="display:block;width:100%;height:100%;overflow:visible">');
  const ids = new Set([...s.matchAll(/\sid="([^"]+)"/g)].map(m => m[1]));
  for (const id of ids) {
    const n = pre + id;
    s = s.split(`id="${id}"`).join(`id="${n}"`).split(`url(#${id})`).join(`url(#${n})`).split(`url('#${id}')`).join(`url('#${n}')`).split(`url("#${id}")`).join(`url("#${n}")`).split(`href="#${id}"`).join(`href="#${n}"`);
  }
  return s;
}

export function createCanvas({ store, root, say, onTextEdit }) {
  const settings = { snap: true, rulers: false, grid: false, safe: false, dark: false };
  let zoom = 1, panX = 0, panY = 0, fitMode = true, handTool = false, spaceDown = false, cropId = null, hoverId = null;
  const L = {}; const on = (e, f) => { (L[e] ||= new Set()).add(f); return () => L[e].delete(f); }; const emit = (e, d) => L[e] && [...L[e]].forEach(f => f(d));
  const layers = new Map(); const frozen = new Set(); let bgLayer = null;
  const pointers = new Map(); let g = null, guides = [], badge = '', editing = null, lastTap = { t: 0, x: 0, y: 0, id: '' };
  const PAD = () => (stage.clientWidth < 700 ? 18 : 64);

  // ---------- DOM ----------
  const layersEl = h('div', { class: 'st-layers' });
  const pageEl = h('div', { class: 'st-page' }, layersEl);
  const gridOv = h('div', { class: 'st-gridov' }), safeOv = h('div', { class: 'st-safeov' });
  const pageBox = h('div', { class: 'st-pagebox' }, pageEl, gridOv, safeOv);
  const ov = h('div', { class: 'st-ov' });
  const rulerT = h('canvas', { class: 'st-ruler st-ruler-t', 'aria-hidden': 'true' }), rulerL = h('canvas', { class: 'st-ruler st-ruler-l', 'aria-hidden': 'true' });
  const stage = h('div', { class: 'st-stage', tabindex: '0', role: 'group', 'aria-label': 'Design canvas. Tab selects the next element, arrow keys move it, Delete removes it, question mark lists all shortcuts.' }, pageBox, ov, rulerT, rulerL);

  // ---------- view ----------
  const pw = () => store.project.page.w, ph = () => store.project.page.h;
  const toPage = (cx, cy) => { const r = pageEl.getBoundingClientRect(); return { x: (cx - r.left) / zoom, y: (cy - r.top) / zoom }; };
  const sx = x => panX + x * zoom, sy = y => panY + y * zoom;
  function applyView() {
    if (!store.project) return;
    pageBox.style.cssText = `left:${panX}px;top:${panY}px;width:${pw() * zoom}px;height:${ph() * zoom}px`;
    gridOv.style.display = settings.grid ? '' : 'none'; gridOv.style.setProperty('--gs', 50 * zoom + 'px');
    safeOv.style.display = settings.safe ? '' : 'none'; safeOv.style.inset = 25 * zoom + 'px';
    stage.classList.toggle('st-dark', settings.dark); stage.classList.toggle('st-has-rulers', settings.rulers);
    drawRulers(); drawOverlay(); emit('view', { zoom, fitMode });
  }
  function fit(o = {}) {
    if (!store.project) return;
    const w = stage.clientWidth, hh = stage.clientHeight; if (!w || !hh) return;
    const pad = PAD() + (settings.rulers ? 22 : 0);
    zoom = clamp(Math.min((w - pad * 2) / pw(), (hh - pad * 2) / ph()), MIN_Z, o.max || 3);
    panX = Math.round((w - pw() * zoom) / 2); panY = Math.round((hh - ph() * zoom) / 2); fitMode = true; applyView();
  }
  function setZoom(z, cx, cy) {
    z = clamp(z, MIN_Z, MAX_Z); const r = stage.getBoundingClientRect();
    cx = cx ?? r.left + r.width / 2; cy = cy ?? r.top + r.height / 2;
    const px = (cx - r.left - panX) / zoom, py = (cy - r.top - panY) / zoom;
    zoom = z; panX = cx - r.left - px * zoom; panY = cy - r.top - py * zoom; fitMode = false; applyView();
  }
  const zoomBy = (f, cx, cy) => setZoom(zoom * f, cx, cy);
  function panBy(dx, dy) { panX += dx; panY += dy; fitMode = false; applyView(); }
  new ResizeObserver(() => { if (fitMode) fit(); else { drawRulers(); drawOverlay(); } }).observe(stage);

  function drawRulers() {
    if (!settings.rulers) { rulerT.style.display = rulerL.style.display = 'none'; return; }
    rulerT.style.display = rulerL.style.display = 'block';
    const W = stage.clientWidth, H = stage.clientHeight, dpr = window.devicePixelRatio || 1, T = 22;
    const unit = store.project.page.unit || 'px', per = UNIT_PER_DU[unit] || 1; // unit per du
    const steps = [0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000]; // in unit
    const pxPerUnit = zoom / per; let step = steps.find(s => s * pxPerUnit >= 56) || 2000;
    const cs = getComputedStyle(stage), ink = cs.getPropertyValue('--st-ruler-ink') || '#5A6585', bg = cs.getPropertyValue('--st-ruler-bg') || '#fff';
    const draw = (cv, horiz) => {
      cv.width = (horiz ? W : T) * dpr; cv.height = (horiz ? T : H) * dpr; cv.style.width = (horiz ? W : T) + 'px'; cv.style.height = (horiz ? T : H) + 'px';
      const c = cv.getContext('2d'); c.scale(dpr, dpr); c.fillStyle = bg.trim() || '#fff'; c.fillRect(0, 0, W, H);
      c.fillStyle = c.strokeStyle = ink.trim() || '#5A6585'; c.font = '10px sans-serif'; c.lineWidth = 1;
      const off = horiz ? panX : panY, len = horiz ? W : H;
      const first = Math.floor(-off / pxPerUnit / step) * step, last = (len - off) / pxPerUnit;
      for (let u = first; u <= last; u += step) {
        const p = Math.round(off + u * pxPerUnit) + .5; if (p < T || p > len) continue;
        c.beginPath(); if (horiz) { c.moveTo(p, T - 7); c.lineTo(p, T); } else { c.moveTo(T - 7, p); c.lineTo(T, p); } c.stroke();
        const lab = String(round(u, 2)); if (horiz) c.fillText(lab, p + 3, 10); else { c.save(); c.translate(10, p + 3); c.rotate(-Math.PI / 2); c.fillText(lab, 0, 0); c.restore(); }
      }
    };
    draw(rulerT, true); draw(rulerL, false);
  }

  // ---------- rendering ----------
  let rq = false, running = false, again = false; const waiters = [];
  const schedule = () => { if (rq) return; rq = true; requestAnimationFrame(() => { rq = false; run(); }); };
  async function run() {
    if (running) { again = true; return; }
    running = true;
    try { do { again = false; await sync(); } while (again); } catch (e) { console.error(e); } finally { running = false; drawOverlay(); const w = waiters.splice(0); w.forEach(f => f()); }
  }
  const settled = () => new Promise(res => { schedule(); waiters.push(res); });

  // The page size belongs in the key: a layer is drawn to the page, so a new page size must redraw it even when the element is unchanged.
  const layerFp = el => fingerprint(el) + pw() + 'x' + ph();
  async function renderLayer(el, layer, tok) {
    let target = el;
    if (el.type === 'text' && el.autoH !== false) {
      try { const lay = await layoutText(el); if (lay && Number.isFinite(lay.h) && Math.abs(lay.h - el.h) > 0.01) { el.h = lay.h; } } catch (e) { /* the renderer reports it */ }
    }
    const p = store.project;
    let out; try { out = await renderSVG({ ...p, els: [target], bg: null }, { transparent: true, hideBg: true }); } catch (e) { console.error(e); return; }
    if (layer.tok !== tok) return;
    layer.div.innerHTML = prepSvg(out.svg, layer.pre);
    layer.fp = layerFp(el); layer.xfClear();
  }
  async function sync() {
    const p = store.project; if (!p) return;
    pageEl.style.setProperty('--ar', pw() / ph());
    const seen = new Set(); const jobs = [];
    // page background
    const bgFp = fingerprint({ w: pw(), h: ph(), bg: p.bg });
    if (!bgLayer) { bgLayer = { div: h('div', { class: 'st-layer st-bg' }), fp: '', tok: 0, pre: 'bg_', xfClear() {} }; layersEl.prepend(bgLayer.div); }
    if (bgLayer.fp !== bgFp) {
      const tok = ++bgLayer.tok; bgLayer.fp = bgFp; pageEl.classList.toggle('st-clear', !p.bg);
      if (p.bg) jobs.push(renderSVG({ ...p, els: [] }, {}).then(o => { if (bgLayer.tok === tok) bgLayer.div.innerHTML = prepSvg(o.svg, 'bg_'); }).catch(e => console.error(e)));
      else bgLayer.div.innerHTML = '';
    }
    const order = [bgLayer.div];
    for (const el of p.els) {
      seen.add(el.id);
      let layer = layers.get(el.id);
      if (!layer) { layer = { div: h('div', { class: 'st-layer', 'data-id': el.id }), fp: '', tok: 0, pre: 'l' + el.id.replace(/[^a-z0-9]/gi, '') + '_', xf: false };
        layer.xfClear = () => { if (layer.xf) { layer.div.style.transform = ''; layer.xf = false; } }; layers.set(el.id, layer); }
      layer.div.style.display = el.hidden ? 'none' : '';
      layer.div.style.mixBlendMode = el.blend && el.blend !== 'normal' ? el.blend : '';
      order.push(layer.div);
      if (frozen.has(el.id)) continue;
      if (editing && editing.id === el.id) { layer.div.style.visibility = 'hidden'; } else layer.div.style.visibility = '';
      if (el.hidden) continue;
      const fp = layerFp(el);
      if (fp !== layer.fp || !layer.div.firstChild) { const tok = ++layer.tok; jobs.push(renderLayer(el, layer, tok)); } else layer.xfClear();
    }
    for (const [id, layer] of layers) if (!seen.has(id)) { layer.div.remove(); layers.delete(id); }
    const cur = [...layersEl.children];
    if (cur.length !== order.length || order.some((d, i) => cur[i] !== d)) layersEl.replaceChildren(...order);
    applyViewSize();
    await Promise.all(jobs);
  }
  function applyViewSize() { const p = store.project; pageBox.style.width = p.page.w * zoom + 'px'; pageBox.style.height = p.page.h * zoom + 'px'; }

  // ---------- snapping ----------
  function targets(excl) {
    const xs = [0, pw() / 2, pw()], ys = [0, ph() / 2, ph()];
    for (const e of store.project.els) { if (excl.has(e.id) || e.hidden) continue; const b = bbox(e); xs.push(b.x, b.x + b.w / 2, b.x + b.w); ys.push(b.y, b.y + b.h / 2, b.y + b.h); }
    return { xs, ys };
  }
  function bestSnap(vals, tgts, T) { let best = null; for (const v of vals) for (const t of tgts) { const d = t - v; if (Math.abs(d) <= T && (!best || Math.abs(d) < Math.abs(best))) best = d; } return best; }
  function snapMove(box, tg) {
    const T = 7 / zoom, dx = bestSnap([box.x, box.x + box.w / 2, box.x + box.w], tg.xs, T), dy = bestSnap([box.y, box.y + box.h / 2, box.y + box.h], tg.ys, T);
    return { dx: dx ?? 0, dy: dy ?? 0 };
  }
  function mkGuides(box, tg) {
    guides = [];
    for (const v of [box.x, box.x + box.w / 2, box.x + box.w]) if (tg.xs.some(t => Math.abs(t - v) < 0.05)) guides.push({ v: true, at: v });
    for (const v of [box.y, box.y + box.h / 2, box.y + box.h]) if (tg.ys.some(t => Math.abs(t - v) < 0.05)) guides.push({ v: false, at: v });
  }

  // ---------- overlay ----------
  const boxDiv = (x, y, w, hh, rot, cls) => { const d = h('div', { class: cls }); d.style.cssText = `left:${x}px;top:${y}px;width:${w}px;height:${hh}px;transform:rotate(${rot || 0}deg)`; return d; };
  const elBox = (el, cls) => boxDiv(sx(el.x), sy(el.y), el.w * zoom, el.h * zoom, el.rot, cls);
  function drawOverlay() {
    const p = store.project; if (!p) return;
    const frag = document.createDocumentFragment();
    const sel = store.selected();
    for (const gd of guides) frag.append(gd.v ? h('div', { class: 'st-guide st-guide-v', style: `left:${sx(gd.at)}px;top:${panY}px;height:${ph() * zoom}px` }) : h('div', { class: 'st-guide st-guide-h', style: `top:${sy(gd.at)}px;left:${panX}px;width:${pw() * zoom}px` }));
    if (hoverId && !sel.some(e => e.id === hoverId) && !g) { const he = p.els.find(e => e.id === hoverId); if (he && !he.hidden) frag.append(elBox(he, 'st-box st-hover')); }
    if (sel.length && !(editing)) {
      if (sel.length > 1) for (const e of sel) frag.append(elBox(e, 'st-box st-member'));
      const single = sel.length === 1 ? sel[0] : null;
      const u = single ? { x: single.x, y: single.y, w: single.w, h: single.h, rot: single.rot || 0 } : { ...bboxOf(sel), rot: 0 };
      const locked = sel.every(e => e.locked);
      const main = boxDiv(sx(u.x), sy(u.y), u.w * zoom, u.h * zoom, u.rot, 'st-box st-sel' + (locked ? ' st-locked' : '') + (cropId ? ' st-crop' : ''));
      if (!locked) {
        const hs = handlesFor({ x: 0, y: 0, w: u.w, h: u.h, rot: u.rot }, { rotOffset: false });
        const noVert = single && single.type === 'text' && single.autoH !== false;
        for (const hd of hs) {
          if (noVert && (hd.id === 'n' || hd.id === 's')) continue;
          if (cropId && hd.id.length === 1) continue;
          const d = h('div', { class: 'st-hd st-hd-' + hd.id, 'data-h': hd.id, style: `left:${(hd.sx + 1) * 50}%;top:${(hd.sy + 1) * 50}%;cursor:${hd.cursor}` });
          main.append(d);
        }
        if (!cropId) main.append(h('div', { class: 'st-stem', 'aria-hidden': 'true' }), h('div', { class: 'st-hd st-hd-rot', 'data-h': 'rot', style: 'cursor:grab', title: 'Rotate' }, ic('rotate')));
      } else main.append(h('div', { class: 'st-lockbadge' }, ic('lock')));
      if (badge) main.append(h('div', { class: 'st-badge', style: `--r:${-(u.rot || 0)}deg` }, badge));
      frag.append(main);
    }
    if (g && g.type === 'marquee' && g.rect) { const r = g.rect; frag.append(h('div', { class: 'st-marquee', style: `left:${sx(r.x)}px;top:${sy(r.y)}px;width:${r.w * zoom}px;height:${r.h * zoom}px` })); }
    if (editing) { const el = p.els.find(e => e.id === editing.id); if (el) frag.append(elBox(el, 'st-box st-sel st-editing')); }
    ov.replaceChildren(frag);
  }
  const redraw = rafThrottle(drawOverlay);

  // ---------- gestures ----------
  const live = (fn, ids) => store.live(fn, { ids });
  const items = els => els.map(e => ({ id: e.id, x: e.x, y: e.y, w: e.w, h: e.h, rot: e.rot || 0, size: e.size }));
  const byId = id => store.project.els.find(e => e.id === id);
  function freeze(ids) { ids.forEach(i => frozen.add(i)); }
  function unfreeze() { frozen.clear(); schedule(); }
  function setXf(ids, tf, origin) { for (const id of ids) { const l = layers.get(id); if (!l) continue; l.xf = true; l.div.style.transformOrigin = origin || '0 0'; l.div.style.transform = tf; } }

  function startMove(e, id) {
    const els = store.selected().filter(x => !x.locked); if (!els.length) { g = null; return; }
    store.begin(); g.type = 'move'; g.items = items(els); g.ids = els.map(x => x.id); g.box = bboxOf(els); g.tg = targets(new Set(g.ids)); freeze(g.ids);
    stage.classList.add('st-moving');
  }
  function doMove(e) {
    let dx = (e.clientX - g.x0) / zoom, dy = (e.clientY - g.y0) / zoom;
    if (e.shiftKey) { if (Math.abs(dx) > Math.abs(dy)) dy = 0; else dx = 0; }
    guides = [];
    if (settings.snap && !e.altKey) {
      const b = { x: g.box.x + dx, y: g.box.y + dy, w: g.box.w, h: g.box.h }; const s = snapMove(b, g.tg);
      if (!(e.shiftKey && dx === 0)) dx += s.dx; if (!(e.shiftKey && dy === 0)) dy += s.dy;
      mkGuides({ x: g.box.x + dx, y: g.box.y + dy, w: g.box.w, h: g.box.h }, g.tg);
    }
    live(p => { for (const it of g.items) { const el = p.els.find(x => x.id === it.id); if (el) { el.x = it.x + dx; el.y = it.y + dy; } } }, g.ids);
    setXf(g.ids, `translate(${dx * zoom}px,${dy * zoom}px)`);
    badge = ''; redraw();
  }

  function startResize(hid, e) {
    const els = store.selected().filter(x => !x.locked); if (!els.length) return;
    store.begin(); freeze([]);
    g = { type: 'resize', hid, items: items(els), ids: els.map(x => x.id), box: bboxOf(els), multi: els.length > 1 };
    const p0 = toPage(e.clientX, e.clientY); g.p0 = p0;
    if (!g.multi) g.tg = targets(new Set(g.ids));
    stage.classList.add('st-resizing');
  }
  function doResize(e) {
    const p = toPage(e.clientX, e.clientY); guides = [];
    if (g.multi) {
      const U = g.box, hid = g.hid, sxn = hid.includes('e') ? 1 : hid.includes('w') ? -1 : 0, syn = hid.includes('s') ? 1 : hid.includes('n') ? -1 : 0;
      const A = { x: U.x + (sxn > 0 ? 0 : sxn < 0 ? U.w : U.w / 2), y: U.y + (syn > 0 ? 0 : syn < 0 ? U.h : U.h / 2) };
      const a = sxn ? sxn * (p.x - A.x) / U.w : 0, b = syn ? syn * (p.y - A.y) / U.h : 0;
      const s = clamp(Math.max(a, b), 0.04, 40);
      live(pr => { for (const it of g.items) { const el = pr.els.find(x => x.id === it.id); if (!el) continue;
        const c = { x: it.x + it.w / 2, y: it.y + it.h / 2 }, nc = { x: A.x + (c.x - A.x) * s, y: A.y + (c.y - A.y) * s };
        el.w = it.w * s; el.h = it.h * s; el.x = nc.x - el.w / 2; el.y = nc.y - el.h / 2; if (el.type === 'text') el.size = Math.max(4, it.size * s); } }, g.ids);
      badge = `${Math.round(U.w * s)} Ã— ${Math.round(U.h * s)}`; schedule(); redraw(); return;
    }
    const it = g.items[0], orig = { x: it.x, y: it.y, w: it.w, h: it.h, rot: it.rot };
    const el0 = byId(it.id); if (!el0) return;
    const corner = g.hid.length === 2, t = el0.type;
    let keep = t === 'icon' || t === 'qr' || t === 'group' || (corner && (t === 'text' || t === 'image')) || (corner && e.shiftKey);
    if (e.shiftKey && !corner) keep = true;
    const minW = t === 'text' ? 16 : 4, minH = t === 'text' ? 8 : 2;
    let r = resizeFromHandle(orig, g.hid, p.x, p.y, { keepAspect: keep, fromCenter: e.altKey, minW, minH });
    if (settings.snap && !e.altKey && !orig.rot && !keep) {
      const T = 7 / zoom, hid = g.hid; const sxn = hid.includes('e') ? 1 : hid.includes('w') ? -1 : 0, syn = hid.includes('s') ? 1 : hid.includes('n') ? -1 : 0;
      if (sxn) { const edge = sxn > 0 ? r.x + r.w : r.x; const d = bestSnap([edge], g.tg.xs, T); if (d != null) { if (sxn > 0) r.w += d; else { r.x += d; r.w -= d; } } }
      if (syn) { const edge = syn > 0 ? r.y + r.h : r.y; const d = bestSnap([edge], g.tg.ys, T); if (d != null) { if (syn > 0) r.h += d; else { r.y += d; r.h -= d; } } }
      mkGuides(r, g.tg);
    }
    live(pr => {
      const el = pr.els.find(x => x.id === it.id); if (!el) return;
      el.x = r.x; el.y = r.y; el.w = r.w; el.h = r.h;
      if (t === 'text') { if (corner || keep) el.size = clamp(it.size * (r.w / it.w), 4, 2000); }
    }, g.ids);
    badge = `${Math.round(r.w)} Ã— ${Math.round(r.h)}`; schedule(); redraw();
  }

  function startRotate(e) {
    const els = store.selected().filter(x => !x.locked); if (!els.length) return;
    store.begin(); g = { type: 'rotate', items: items(els), ids: els.map(x => x.id), multi: els.length > 1 };
    const U = g.multi ? bboxOf(els) : null; g.pivot = g.multi ? { x: U.x + U.w / 2, y: U.y + U.h / 2 } : centre(els[0]);
    const p = toPage(e.clientX, e.clientY); g.a0 = Math.atan2(p.y - g.pivot.y, p.x - g.pivot.x); freeze(g.ids); stage.classList.add('st-rotating');
  }
  function doRotate(e) {
    const p = toPage(e.clientX, e.clientY);
    let delta;
    if (!g.multi) {
      const it = g.items[0]; let rot = rotationFromPoint({ x: it.x, y: it.y, w: it.w, h: it.h, rot: it.rot }, p.x, p.y, { snap: e.shiftKey ? 15 : 0 });
      if (!e.shiftKey && !e.altKey) { const nearest = Math.round(rot / 45) * 45; if (Math.abs(rot - nearest) < 2.5) rot = nearest; }
      delta = rot - it.rot; live(pr => { const el = pr.els.find(x => x.id === it.id); if (el) el.rot = rot; }, g.ids); badge = Math.round(rot) + 'Â°';
    } else {
      let d = (Math.atan2(p.y - g.pivot.y, p.x - g.pivot.x) - g.a0) * 180 / Math.PI; if (e.shiftKey) d = Math.round(d / 15) * 15; delta = d;
      live(pr => { for (const it of g.items) { const el = pr.els.find(x => x.id === it.id); if (!el) continue; const c = rotatePoint(it.x + it.w / 2, it.y + it.h / 2, g.pivot.x, g.pivot.y, d); el.x = c.x - it.w / 2; el.y = c.y - it.h / 2; el.rot = ((it.rot + d + 180) % 360 + 360) % 360 - 180; } }, g.ids);
      badge = Math.round(d) + 'Â°';
    }
    setXf(g.ids, `rotate(${delta}deg)`, `${sx(g.pivot.x) - panX}px ${sy(g.pivot.y) - panY}px`); redraw();
  }

  function startMarquee(e, add) { const p = toPage(e.clientX, e.clientY); g = { type: 'marquee', p0: p, base: add ? store.selection() : [], rect: null, x0: e.clientX, y0: e.clientY }; }
  function doMarquee(e) {
    const p = toPage(e.clientX, e.clientY), a = g.p0;
    g.rect = { x: Math.min(a.x, p.x), y: Math.min(a.y, p.y), w: Math.abs(p.x - a.x), h: Math.abs(p.y - a.y) };
    const hits = hitRect(store.project.els, g.rect).map(x => x.id); store.select([...new Set([...g.base, ...hits])]); redraw();
  }
  function startPan(e) { g = { type: 'pan', x0: e.clientX, y0: e.clientY, px: panX, py: panY }; stage.classList.add('st-panning'); }
  function startPinch() {
    const [a, b] = [...pointers.values()]; if (g && g.type !== 'pinch') { if (store.inTx) store.commit(); frozen.clear(); schedule(); }
    g = { type: 'pinch', d0: Math.hypot(a.x - b.x, a.y - b.y) || 1, z0: zoom, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2, px: panX, py: panY }; guides = [];
  }
  function startCropPan(e, el) { store.begin(); g = { type: 'crop', id: el.id, x0: e.clientX, y0: e.clientY, fx: { ...(el.fx || { x: 0, y: 0, zoom: 1 }) }, w: el.w, h: el.h }; }

  function endGesture(e, cancelled) {
    const gg = g; g = null; guides = []; badge = '';
    stage.classList.remove('st-moving', 'st-resizing', 'st-rotating', 'st-panning');
    if (!gg) return;
    if (gg.type === 'move' || gg.type === 'rotate' || gg.type === 'resize' || gg.type === 'crop') {
      if (cancelled) store.cancel(); else {
        store.live(p => { for (const id of gg.ids || [gg.id]) { const el = p.els.find(x => x.id === id); if (!el) continue; for (const k of ['x', 'y', 'w', 'h']) el[k] = round(el[k], 2); if (el.size) el.size = round(el.size, 2); if (el.rot) el.rot = round(el.rot, 2); } });
        store.commit();
      }
      unfreeze();
    } else if (gg.type === 'move-pending') {
      lastTap = { t: performance.now(), x: gg.x0, y: gg.y0, id: gg.id }; // a pure click: a second one soon after is a double click
      const sel = store.selection();
      if (gg.shift && gg.wasSelected) store.select(sel.filter(i => i !== gg.id));
      else if (!gg.shift && gg.wasSelected && sel.length > 1) store.select([gg.id]);
    } else if (gg.type === 'marquee') { if (!gg.rect && !gg.base.length) { /* click on empty space */ } }
    drawOverlay();
  }

  stage.addEventListener('pointerdown', e => {
    if (e.target.closest && e.target.closest('.st-te')) return;
    if (e.button === 2) return;
    if (editing) endTextEdit(true);
    stage.focus({ preventScroll: true });
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    try { stage.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    if (pointers.size === 2) { startPinch(); return; }
    if (pointers.size > 2) return;
    const hd = e.target.closest && e.target.closest('[data-h]');
    const pt = toPage(e.clientX, e.clientY);
    const touch = e.pointerType === 'touch';
    if (hd) { if (hd.dataset.h === 'rot') startRotate(e); else startResize(hd.dataset.h, e); return; }
    if (spaceDown || handTool || e.button === 1) { e.preventDefault(); startPan(e); return; }
    const els = store.project.els, hitEl = hitTest(els, pt.x, pt.y, { pad: (touch ? 10 : 4) / zoom });
    const additive = e.shiftKey || e.ctrlKey || e.metaKey;
    // double tap / click detection (text edit, crop)
    const now = performance.now(), dbl = now - lastTap.t < 380 && Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < 14 && hitEl && lastTap.id === hitEl.id;
    if (dbl) { lastTap.t = 0; g = null; if (hitEl.type === 'text') { store.select([hitEl.id]); startTextEdit(hitEl.id); } else if (hitEl.type === 'image') { store.select([hitEl.id]); setCrop(hitEl.id); } return; }
    if (cropId) {
      const ce = byId(cropId);
      if (ce && hitEl && hitEl.id === cropId) { startCropPan(e, ce); return; }
      setCrop(null);
    }
    if (hitEl) {
      const was = store.isSelected(hitEl.id);
      if (additive) { if (!was) store.select([...store.selection(), hitEl.id]); } else if (!was) store.select([hitEl.id]);
      g = { type: 'move-pending', id: hitEl.id, wasSelected: was, shift: additive, x0: e.clientX, y0: e.clientY };
    } else if (touch) { startPan(e); if (!additive) store.select([]); }
    else { if (!additive) store.select([]); startMarquee(e, additive); }
  });
  stage.addEventListener('pointermove', e => {
    if (pointers.has(e.pointerId)) pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (!g) {
      if (e.pointerType === 'mouse') { const pt = toPage(e.clientX, e.clientY); const he = hitTest(store.project.els, pt.x, pt.y, { pad: 3 / zoom }); const id = he ? he.id : ''; if (id !== hoverId) { hoverId = id; stage.classList.toggle('st-over-el', !!id); redraw(); } }
      return;
    }
    if (g.type === 'pinch') {
      if (pointers.size < 2) return; const [a, b] = [...pointers.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y) || 1, mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, r = stage.getBoundingClientRect();
      const z = clamp(g.z0 * d / g.d0, MIN_Z, MAX_Z), px = (g.mx - r.left - g.px) / g.z0, py = (g.my - r.top - g.py) / g.z0;
      zoom = z; panX = mx - r.left - px * z; panY = my - r.top - py * z; fitMode = false; applyView(); return;
    }
    if (g.type === 'move-pending') { if (Math.hypot(e.clientX - g.x0, e.clientY - g.y0) > 4) { startMove(e); if (g && g.type === 'move') doMove(e); } return; }
    if (g.type === 'move') doMove(e);
    else if (g.type === 'resize') doResize(e);
    else if (g.type === 'rotate') doRotate(e);
    else if (g.type === 'marquee') { if (Math.hypot(e.clientX - g.x0, e.clientY - g.y0) > 3) doMarquee(e); }
    else if (g.type === 'pan') { panX = g.px + e.clientX - g.x0; panY = g.py + e.clientY - g.y0; fitMode = false; applyView(); }
    else if (g.type === 'crop') {
      const dx = (e.clientX - g.x0) / zoom / g.w, dy = (e.clientY - g.y0) / zoom / g.h;
      live(p => { const el = p.els.find(x => x.id === g.id); if (el) el.fx = { ...g.fx, x: clamp(g.fx.x + dx, -1, 1), y: clamp(g.fx.y + dy, -1, 1) }; }, [g.id]); schedule();
    }
  });
  const up = e => { pointers.delete(e.pointerId); if (pointers.size > 0 && g && g.type === 'pinch') { return; } if (g && g.type === 'pinch') { g = null; return; } endGesture(e, e.type === 'pointercancel'); };
  stage.addEventListener('pointerup', up); stage.addEventListener('pointercancel', up);
  stage.addEventListener('pointerleave', () => { if (hoverId) { hoverId = ''; stage.classList.remove('st-over-el'); redraw(); } });
  stage.addEventListener('dblclick', e => {
    if (e.pointerType === 'touch') return;
    const pt = toPage(e.clientX, e.clientY), el = hitTest(store.project.els, pt.x, pt.y, { pad: 4 / zoom });
    if (!el) return; if (el.type === 'text') { store.select([el.id]); startTextEdit(el.id); } else if (el.type === 'image') { store.select([el.id]); setCrop(el.id); }
  });
  stage.addEventListener('contextmenu', e => { const pt = toPage(e.clientX, e.clientY), el = hitTest(store.project.els, pt.x, pt.y, { pad: 3 / zoom }); if (el && !store.isSelected(el.id)) store.select([el.id]); });
  stage.addEventListener('wheel', e => {
    if (e.ctrlKey || e.metaKey) { e.preventDefault(); zoomBy(Math.exp(-e.deltaY * (e.deltaMode ? 0.05 : 0.0022)), e.clientX, e.clientY); return; }
    if (!fitMode) { e.preventDefault(); panBy(e.shiftKey ? -e.deltaY : -e.deltaX, e.shiftKey ? 0 : -e.deltaY); }
  }, { passive: false });

  // ---------- text editing in place ----------
  async function startTextEdit(id, o = {}) {
    const el = byId(id); if (!el || el.type !== 'text' || el.locked) return;
    if (editing) endTextEdit(true);
    setCrop(null);
    try { await previewFont(el.font, el.weight, el.italic); } catch (e) { /* fallback font is fine */ }
    const node = h('div', { class: 'st-te', role: 'textbox', 'aria-multiline': 'true', 'aria-label': 'Edit text. Press Escape or click outside to finish.', spellcheck: 'true' });
    const plain = (() => { try { node.contentEditable = 'plaintext-only'; return node.contentEditable === 'plaintext-only'; } catch (e) { return false; } })();
    if (!plain) node.contentEditable = 'true';
    node.textContent = el.text;
    editing = { id, node, before: el.text }; store.begin();
    const place = () => {
      const e2 = byId(id); if (!e2 || !editing) return;
      const z = zoom, s = node.style;
      s.left = sx(e2.x) + 'px'; s.top = sy(e2.y) + 'px'; s.width = e2.w * z + 'px'; s.minHeight = e2.h * z + 'px';
      s.transform = `rotate(${e2.rot || 0}deg)`; s.fontFamily = fontCss(e2.font); s.fontSize = e2.size * z + 'px'; s.fontWeight = e2.weight; s.fontStyle = e2.italic ? 'italic' : 'normal';
      s.lineHeight = e2.lh; s.letterSpacing = (e2.ls || 0) / 1000 + 'em'; s.textAlign = e2.align === 'justify' ? 'justify' : e2.align; s.textTransform = e2.upper && plain ? 'uppercase' : 'none';
      s.color = paintBase(e2.fill);
    };
    editing.place = place; place(); stage.append(node);
    const lay = layers.get(id); if (lay) lay.div.style.visibility = 'hidden';
    node.addEventListener('input', () => { const v = (plain ? node.textContent : node.innerText).replace(/\n$/, ''); live(p => { const e2 = p.els.find(x => x.id === id); if (e2) e2.text = v; }, [id]); schedule(); const e3 = byId(id); if (e3) layoutText(e3).then(l => { if (editing && e3.autoH !== false) { node.style.minHeight = l.h * zoom + 'px'; } }).catch(() => {}); });
    node.addEventListener('keydown', ev => { ev.stopPropagation(); if (ev.key === 'Escape') { ev.preventDefault(); endTextEdit(true); stage.focus({ preventScroll: true }); } });
    node.addEventListener('paste', ev => { if (plain) return; ev.preventDefault(); const t = (ev.clipboardData || window.clipboardData).getData('text/plain'); document.execCommand('insertText', false, t); });
    node.addEventListener('blur', () => { setTimeout(() => { if (editing && editing.node === node && root.getRootNode().activeElement !== node) endTextEdit(true); }, 0); });
    node.focus();
    const range = document.createRange(); range.selectNodeContents(node); const sel = (node.getRootNode().getSelection ? node.getRootNode().getSelection() : window.getSelection()) || window.getSelection();
    if (sel) { sel.removeAllRanges(); if (o.select !== false) sel.addRange(range); else { range.collapse(false); sel.addRange(range); } }
    onTextEdit && onTextEdit(true); drawOverlay();
  }
  function endTextEdit(commit = true) {
    if (!editing) return; const ed = editing; editing = null;
    ed.node.remove(); const lay = layers.get(ed.id); if (lay) lay.div.style.visibility = '';
    if (commit) { store.commit(); const el = byId(ed.id); if (el && !String(el.text).trim()) { store.update(p => { p.els = p.els.filter(x => x.id !== ed.id); }); } }
    else store.cancel();
    onTextEdit && onTextEdit(false); schedule(); drawOverlay();
  }

  function setCrop(id) { if (cropId === id) return; cropId = id; emit('crop', id); schedule(); drawOverlay(); }

  // ---------- keyboard on the stage ----------
  function onKey(e) {
    if (editing) return false;
    const p = store.project, sel = store.selected(), els = p.els;
    if (e.key === ' ' && !e.repeat) { spaceDown = true; stage.classList.add('st-hand'); e.preventDefault(); return true; }
    if (e.key === 'Tab') {
      const vis = els.filter(x => !x.hidden); if (!vis.length) return false;
      const cur = sel.length ? vis.findIndex(x => x.id === sel[sel.length - 1].id) : -1, n = cur + (e.shiftKey ? -1 : 1);
      if (n < 0 || n >= vis.length) { if (sel.length && cur >= 0) { store.select([]); } return false; }
      e.preventDefault(); store.select([vis[n].id]); say && say(`Selected ${describeEl(vis[n])}, ${n + 1} of ${vis.length}.`); return true;
    }
    if (e.key.startsWith('Arrow')) {
      const mod = e.ctrlKey || e.metaKey;
      if (!sel.length || mod) { e.preventDefault(); const d = e.shiftKey ? 120 : 40; panBy(e.key === 'ArrowLeft' ? d : e.key === 'ArrowRight' ? -d : 0, e.key === 'ArrowUp' ? d : e.key === 'ArrowDown' ? -d : 0); return true; }
      const free = sel.filter(x => !x.locked); if (!free.length) return true;
      e.preventDefault(); const st = e.shiftKey ? 10 : 1;
      const dx = e.key === 'ArrowLeft' ? -st : e.key === 'ArrowRight' ? st : 0, dy = e.key === 'ArrowUp' ? -st : e.key === 'ArrowDown' ? st : 0;
      const ids = new Set(free.map(x => x.id));
      if (e.altKey) { // resize from the keyboard (text keeps its automatic height)
        store.update(pr => { for (const el of pr.els) if (ids.has(el.id)) { el.w = Math.max(4, el.w + dx); if (!(el.type === 'text' && el.autoH !== false)) el.h = Math.max(2, el.h + dy); } }, { coalesce: 'keysize' });
      } else store.update(pr => { for (const el of pr.els) if (ids.has(el.id)) { el.x += dx; el.y += dy; } }, { coalesce: 'nudge' });
      return true;
    }
    if ((e.key === '[' || e.key === ']') && !(e.ctrlKey || e.metaKey)) {
      const free = sel.filter(x => !x.locked); if (!free.length) return false; e.preventDefault(); const d = (e.key === '[' ? -1 : 1) * (e.shiftKey ? 15 : 1); const ids = new Set(free.map(x => x.id));
      store.update(pr => { for (const el of pr.els) if (ids.has(el.id)) el.rot = ((num(el.rot) + d + 180) % 360 + 360) % 360 - 180; }, { coalesce: 'keyrot' }); return true;
    }
    if (e.key === 'Enter' && sel.length === 1) { e.preventDefault(); if (sel[0].type === 'text') startTextEdit(sel[0].id); else if (sel[0].type === 'image') setCrop(sel[0].id); return true; }
    if (e.key === 'Escape') { if (cropId) { setCrop(null); return true; } if (sel.length) { store.select([]); return true; } return false; }
    if ((e.key === '+' || e.key === '=') && !(e.ctrlKey || e.metaKey)) { zoomBy(1.25); return true; }
    if ((e.key === '-' || e.key === '_') && !(e.ctrlKey || e.metaKey)) { zoomBy(0.8); return true; }
    if (e.key === '0' && !(e.ctrlKey || e.metaKey)) { fit(); return true; }
    if (e.key === '1' && !(e.ctrlKey || e.metaKey)) { setZoom(1); return true; }
    return false;
  }
  function onKeyUp(e) { if (e.key === ' ' && spaceDown) { spaceDown = false; if (!handTool) stage.classList.remove('st-hand'); } }

  const offSel = store.on('selection', () => { if (cropId && !store.isSelected(cropId)) setCrop(null); if (editing && !store.isSelected(editing.id)) endTextEdit(true); redraw(); });
  const offCh = store.on('change', d => { if (d && d.kind === 'load') { cropId = null; if (editing) endTextEdit(false); } schedule(); redraw(); if (editing && editing.place) editing.place(); });

  return {
    el: stage, on, fit, setZoom, zoomBy, panBy, onKey, onKeyUp, schedule, settled, redraw,
    get zoom() { return zoom; }, get fitMode() { return fitMode; }, get cropId() { return cropId; }, get editingId() { return editing ? editing.id : null; },
    startTextEdit, endTextEdit, setCrop,
    setHand(v) { handTool = !!v; stage.classList.toggle('st-hand', handTool); emit('hand', handTool); }, get hand() { return handTool; },
    setSetting(k, v) { settings[k] = v; if (k === 'rulers' && fitMode) fit(); else applyView(); },
    get settings() { return settings; },
    // where a new element should land (centre of the visible part of the page)
    viewCentre() {
      const r = stage.getBoundingClientRect(), p = toPage(r.left + r.width / 2, r.top + r.height / 2);
      return { x: clamp(p.x, 0, pw()), y: clamp(p.y, 0, ph()) };
    },
    destroy() { offSel(); offCh(); stage.remove(); },
  };
}
