// Design Studio editor: everything that changes the document on the user's behalf (add, copy, align, order, templates, uploads).
import { newEl, cloneEl, uid, alignEls, distribute, groupEls, ungroupEl, normalise, bboxOf, bbox, PAGE_PRESETS, normColor } from './model.js';
import { h, clamp, deepClone, loadImage, fileToDataURL, lum, paintBase, num, round } from './editor-util.js';

export const DEFAULT_BRAND = { name: 'Lumen & Oak', tagline: 'Slow furniture', initials: 'LO', palette: { bg: '#FFFFFF', fg: '#1B2342', accent: '#4558E8', muted: '#8A93B0' }, fonts: { head: 'cormorant-garamond', body: 'jost' } };
export const pageScale = pg => clamp(Math.min(pg.w, pg.h) / 850, 0.55, 4);
const MAX_UPLOAD = 15 * 1024 * 1024, MAX_SIDE = 2600;
const OK_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml', 'image/gif'];

export function createActions({ store, canvas, cfg, toast, say }) {
  let clip = [], pasteN = 0;
  const A = { uploads: [], defaultBrand: { ...DEFAULT_BRAND, ...(cfg.defaultBrand || {}) } };
  const P = () => store.project;
  const brandOf = () => { const b = P().meta && P().meta.brand; return b && b.name !== undefined ? { ...A.defaultBrand, ...b, palette: { ...A.defaultBrand.palette, ...(b.palette || {}) }, fonts: { ...A.defaultBrand.fonts, ...(b.fonts || {}) } } : A.defaultBrand; };
  A.brand = brandOf;
  const bgColor = () => { const b = P().bg; return typeof b === 'string' ? b : b && b.stops ? b.stops[0][1] : null; };
  const inkColor = () => { const bgc = bgColor(); const dark = bgc ? lum(bgc) < 0.35 : false; const br = brandOf(); return dark ? '#FFFFFF' : (br.palette.fg || '#1B2342'); };
  const accentColor = () => brandOf().palette.accent || '#4558E8';
  A.pages = () => { const out = {}; for (const p of cfg.pages && cfg.pages.length ? cfg.pages : Object.values(PAGE_PRESETS)) out[p.id] = p; return out; };

  // ---- adding ----
  A.add = (els, o = {}) => {
    const list = (Array.isArray(els) ? els : [els]).filter(Boolean).map(e => (e.id ? e : newEl(e.type, e)));
    const c = o.at || canvas.viewCentre(), k = P().els.filter(e => Math.abs(e.x - (c.x - e.w / 2)) < 2 && Math.abs(e.y - (c.y - e.h / 2)) < 2).length, off = k * 18 * pageScale(P().page);
    for (const e of list) { if (!o.keepPos) { e.x = c.x - e.w / 2 + off; e.y = c.y - e.h / 2 + off; } }
    store.update(p => { p.els.push(...list.map(e => deepClone(e))); }, { ids: list.map(e => e.id) });
    if (o.select !== false) store.select(list.map(e => e.id));
    return list;
  };
  const fontDefaults = () => { const f = brandOf().fonts; return { head: f.head || 'montserrat', body: f.body || 'inter' }; };
  A.addText = (kind = 'heading', o = {}) => {
    const s = pageScale(P().page), pg = P().page, fd = fontDefaults();
    const t = { heading: { text: 'Add a heading', size: 76 * s, weight: 700, font: fd.head, lh: 1.1 }, sub: { text: 'Add a subheading', size: 40 * s, weight: 600, font: fd.head, lh: 1.2 }, body: { text: 'Add a little bit of body text', size: 24 * s, weight: 400, font: fd.body, lh: 1.4 } }[kind] || {};
    const w = clamp(pg.w * (kind === 'body' ? .55 : .72), 160, 1800);
    const el = newEl('text', { ...t, w, fill: inkColor(), align: 'center', ...o, name: undefined });
    return A.add(el)[0];
  };
  A.addShape = (kind, o = {}) => {
    const s = pageScale(P().page), m = Math.min(P().page.w, P().page.h), side = m * 0.28, ac = accentColor();
    let props = { kind, w: side, h: side, fill: ac, stroke: null };
    if (kind === 'line') props = { kind, w: m * 0.4, h: Math.max(10, 8 * s), fill: null, stroke: { color: inkColor(), w: 6 * s, dash: '', cap: 'round', join: 'round' } };
    if (kind === 'arrow') props = { kind, w: side * 1.3, h: side * .7, fill: ac };
    if (kind === 'ring') props = { kind, w: side, h: side, fill: ac, inner: .7 };
    if (kind === 'rect-round') props = { kind: 'rect', w: side * 1.3, h: side, radius: side * .22, fill: ac };
    if (kind === 'polygon') props.sides = 6;
    return A.add(newEl('shape', { ...props, ...o }))[0];
  };
  A.inkColor = inkColor; A.accentColor = accentColor;
  A.iconColor = () => (inkColor() === '#FFFFFF' ? '#FFFFFF' : accentColor());
  A.addIcon = (id, o = {}) => {
    const side = Math.min(P().page.w, P().page.h) * 0.22;
    return A.add(newEl('icon', { icon: id.includes(':') ? id : 'lucide:' + id, w: side, h: side, stroke: { color: inkColor() === '#FFFFFF' ? '#FFFFFF' : accentColor(), w: 2, cap: 'round', join: 'round' }, fill: null, ...o }))[0];
  };
  A.addQR = (data = 'https://ecomswiftllc.com', o = {}) => {
    const side = Math.min(P().page.w, P().page.h) * 0.28;
    return A.add(newEl('qr', { data, w: side, h: side, fg: '#111111', bg: '#FFFFFF', ...o }))[0];
  };
  A.addImage = (src, nw, nh, o = {}) => {
    const m = Math.min(P().page.w, P().page.h) * 0.6, r = nw && nh ? nw / nh : 1;
    const w = r >= 1 ? m : m * r, hh = r >= 1 ? m / r : m;
    return A.add(newEl('image', { src, w, h: hh, fit: 'cover', ...o }))[0];
  };
  // upload: validates, downsizes huge rasters, returns {src,w,h,name}
  A.readImage = async file => {
    if (!file) return null;
    const type = file.type || (/\.svg$/i.test(file.name) ? 'image/svg+xml' : '');
    if (!OK_TYPES.includes(type)) { toast('That file type is not supported. Use a PNG, JPG, WebP or SVG image.', { kind: 'err' }); return null; }
    if (file.size > MAX_UPLOAD) { toast(`That image is ${(file.size / 1048576).toFixed(1)} MB. Use one under 15 MB.`, { kind: 'err' }); return null; }
    let src = await fileToDataURL(file), img;
    try { img = await loadImage(src); } catch (e) { toast('That image could not be read. Try saving it as a PNG or JPG first.', { kind: 'err' }); return null; }
    let w = img.naturalWidth || 400, hh = img.naturalHeight || 400;
    if (type !== 'image/svg+xml' && Math.max(w, hh) > MAX_SIDE) {
      const k = MAX_SIDE / Math.max(w, hh), cv = document.createElement('canvas'); cv.width = Math.round(w * k); cv.height = Math.round(hh * k);
      cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height); src = cv.toDataURL(type === 'image/jpeg' ? 'image/jpeg' : 'image/png', 0.92); w = cv.width; hh = cv.height;
    }
    const rec = { src, w, h: hh, name: file.name || 'Image' }; A.uploads.unshift(rec); if (A.uploads.length > 40) A.uploads.pop();
    return rec;
  };
  A.addImageFile = async (file, o = {}) => { const r = await A.readImage(file); if (!r) return null; const el = A.addImage(r.src, r.w, r.h, { name: r.name.replace(/\.[^.]+$/, '').slice(0, 30), ...o }); say && say('Image added.'); return el; };
  A.addFiles = async files => { let n = 0; for (const f of [...files]) { if (await A.addImageFile(f)) n++; } if (n) toast(n === 1 ? 'Image added' : `${n} images added`); };

  // ---- selection edits ----
  const selIds = () => new Set(store.selection());
  A.updateSel = (patch, o = {}) => {
    const ids = selIds(); if (!ids.size) return;
    store.update(p => { for (const el of p.els) if (ids.has(el.id)) { if (typeof patch === 'function') patch(el, p); else Object.assign(el, deepClone(patch)); } }, { coalesce: o.coalesce, ids: [...ids] });
  };
  A.remove = ids => {
    ids = new Set(ids && ids.length ? ids : store.selection()); const locked = P().els.filter(e => ids.has(e.id) && e.locked);
    const del = new Set([...ids].filter(i => !locked.some(l => l.id === i)));
    if (!del.size) { if (locked.length) toast('That element is locked. Unlock it in the Layers panel first.'); return; }
    store.update(p => { p.els = p.els.filter(e => !del.has(e.id)); });
    say && say(del.size === 1 ? 'Element deleted.' : `${del.size} elements deleted.`);
  };
  A.duplicate = () => {
    const sel = store.selected(); if (!sel.length) return; const off = 22 * pageScale(P().page);
    const copies = sel.map(e => cloneEl(e, { offset: off }));
    store.update(p => { p.els.push(...copies); }); store.select(copies.map(c => c.id)); say && say('Duplicated.');
  };
  A.copy = () => { const sel = store.selected(); if (!sel.length) return false; clip = deepClone(sel); pasteN = 0; return true; };
  A.cut = () => { if (A.copy()) A.remove(); };
  A.paste = () => {
    if (!clip.length) return false; pasteN++; const off = pasteN * 22 * pageScale(P().page);
    const copies = clip.map(e => cloneEl(e, { offset: off })); store.update(p => { p.els.push(...copies); }); store.select(copies.map(c => c.id)); say && say('Pasted.'); return true;
  };
  A.hasClip = () => clip.length > 0;
  A.selectAll = () => store.select(P().els.filter(e => !e.hidden && !e.locked).map(e => e.id));
  A.toggleLock = (ids) => { ids = ids ? new Set(ids) : selIds(); store.update(p => { const some = p.els.some(e => ids.has(e.id) && !e.locked); for (const e of p.els) if (ids.has(e.id)) e.locked = some; }); };
  A.toggleHide = (ids) => { ids = ids ? new Set(ids) : selIds(); store.update(p => { const some = p.els.some(e => ids.has(e.id) && !e.hidden); for (const e of p.els) if (ids.has(e.id)) e.hidden = some; }); };
  // turn the selection a quarter turn (dir -1 = left, 1 = right); each element turns about its own centre
  A.rotate90 = dir => A.updateSel(e => { if (!e.locked) e.rot = ((((e.rot || 0) + (dir < 0 ? -90 : 90)) + 180) % 360 + 360) % 360 - 180; });
  A.flip = axis => A.updateSel(e => { if (axis === 'x') e.flipX = !e.flipX; else e.flipY = !e.flipY; });
  A.rename = (id, name) => store.update(p => { const e = p.els.find(x => x.id === id); if (e) e.name = String(name).slice(0, 60); }, { coalesce: 'rename' + id });

  // stacking: front | back | forward | backward
  A.order = mode => {
    const ids = selIds(); if (!ids.size) return;
    store.update(p => {
      const els = p.els;
      if (mode === 'front') { const s = els.filter(e => ids.has(e.id)); p.els = [...els.filter(e => !ids.has(e.id)), ...s]; }
      else if (mode === 'back') { const s = els.filter(e => ids.has(e.id)); p.els = [...s, ...els.filter(e => !ids.has(e.id))]; }
      else if (mode === 'forward') { for (let i = els.length - 2; i >= 0; i--) if (ids.has(els[i].id) && !ids.has(els[i + 1].id)) [els[i], els[i + 1]] = [els[i + 1], els[i]]; }
      else if (mode === 'backward') { for (let i = 1; i < els.length; i++) if (ids.has(els[i].id) && !ids.has(els[i - 1].id)) [els[i], els[i - 1]] = [els[i - 1], els[i]]; }
    });
  };
  A.moveTo = (id, index) => store.update(p => { const i = p.els.findIndex(e => e.id === id); if (i < 0) return false; const [e] = p.els.splice(i, 1); p.els.splice(clamp(index, 0, p.els.length), 0, e); });
  A.align = (mode, toPage) => {
    const ids = selIds(); if (!ids.size) return; const pg = P().page;
    store.update(p => { const list = p.els.filter(e => ids.has(e.id) && !e.locked); alignEls(list, mode, (list.length === 1 || toPage) ? { x: 0, y: 0, w: pg.w, h: pg.h } : undefined); }, { ids: [...ids] });
  };
  A.distribute = axis => {
    if (store.selection().length < 3) { toast('Select three or more elements to space them evenly.'); return; }
    const ids = selIds(); store.update(p => { distribute(p.els.filter(e => ids.has(e.id) && !e.locked), axis); });
  };
  A.group = () => {
    const sel = store.selected(); if (sel.length < 2) { toast('Select two or more elements to group them.'); return; }
    const ids = new Set(sel.map(e => e.id)); let gid = '';
    store.update(p => { const list = p.els.filter(e => ids.has(e.id)); const top = Math.max(...list.map(e => p.els.indexOf(e))); const grp = groupEls(list); gid = grp.id; const at = top - list.length + 1; p.els = p.els.filter(e => !ids.has(e.id)); p.els.splice(at, 0, grp); });
    store.select([gid]); say && say('Grouped.');
  };
  A.ungroup = () => {
    const sel = store.selected().filter(e => e.type === 'group'); if (!sel.length) return; let out = [];
    store.update(p => { for (const gp of sel) { const i = p.els.findIndex(e => e.id === gp.id); if (i < 0) continue; const kids = ungroupEl(p.els[i]); out.push(...kids.map(k => k.id)); p.els.splice(i, 1, ...kids); } });
    store.select(out); say && say('Ungrouped.');
  };
  A.nudge = (dx, dy) => A.updateSel(e => { if (!e.locked) { e.x += dx; e.y += dy; } }, { coalesce: 'nudge' });

  // ---- page + templates ----
  const scaleEl = (e, s, ox, oy) => {
    e.x = ox + e.x * s; e.y = oy + e.y * s; e.w *= s; e.h *= s;
    if (e.type === 'text') { e.size = Math.max(4, e.size * s); if (e.stroke) e.stroke.w *= s; if (e.bg) { e.bg.padX *= s; e.bg.padY *= s; e.bg.radius *= s; } }
    if (e.type === 'shape') { e.radius = (e.radius || 0) * s; if (e.stroke) e.stroke.w *= s; }
    if (e.shadow) { e.shadow.x *= s; e.shadow.y *= s; e.shadow.blur *= s; }
    if (e.type === 'image' && e.stroke) e.stroke.w *= s;
  };
  A.setPage = (spec, o = {}) => {
    const cur = P().page; const nw = Math.round(clamp(num(spec.w, cur.w), 50, 9000)), nh = Math.round(clamp(num(spec.h, cur.h), 50, 9000));
    const scale = o.scale !== false;
    store.update(p => {
      const s = Math.min(nw / cur.w, nh / cur.h), ox = (nw - cur.w * s) / 2, oy = (nh - cur.h * s) / 2;
      p.page = { ...p.page, w: nw, h: nh, unit: spec.unit || p.page.unit, presetId: spec.presetId || 'custom', dpi: spec.dpi || p.page.dpi, bleed: spec.bleed !== undefined ? spec.bleed : p.page.bleed };
      if (scale && p.els.length) for (const e of p.els) scaleEl(e, s, ox, oy);
    });
    canvas.fit(); say && say(`Page size ${nw} by ${nh}.`);
  };
  const resolvePage = pg => {
    if (!pg) return null; if (typeof pg === 'string') { const r = A.pages()[pg] || PAGE_PRESETS[pg]; return r ? { w: r.w, h: r.h, unit: r.unit, presetId: r.id, dpi: r.dpi } : null; }
    if (pg.presetId) return resolvePage(pg.presetId); const hit = Object.values(A.pages()).find(r => r.w === pg.w && r.h === pg.h);
    return { w: pg.w, h: pg.h, unit: pg.unit || (hit && hit.unit) || P().page.unit, presetId: hit ? hit.id : 'custom', dpi: pg.dpi || (hit && hit.dpi) };
  };
  A.templatePage = resolvePage;
  A.buildTemplate = (t, brand) => { const out = t.build(brand || brandOf()) || {}; return { bg: out.bg === undefined ? '#ffffff' : out.bg, els: deepClone(out.els || []) }; };
  A.applyTemplate = (t, o = {}) => {
    let built; try { built = A.buildTemplate(t); } catch (e) { console.error(e); toast('That template could not be loaded.', { kind: 'err' }); return; }
    const pg = resolvePage(t.page); const old = P().els.filter(e => e.type === 'text' && !e.hidden);
    const bySize = l => [...l].sort((a, b) => (b.size * b.w) - (a.size * a.w) || a.y - b.y);
    if (o.keepText && old.length) {
      const src = bySize(old), dst = bySize(built.els.filter(e => e.type === 'text'));
      dst.forEach((d, i) => { if (src[i]) d.text = src[i].text; });
    }
    const raw = deepClone(P());
    raw.page = { ...raw.page, ...(pg || {}) }; raw.bg = built.bg; raw.els = built.els; raw.meta = { ...(raw.meta || {}), templateId: t.id };
    for (const e of raw.els) if (!e.id) e.id = uid('e');
    store.set(normalise(raw), { keepHistory: true, raw: true });
    canvas.fit(); say && say(`Template ${t.name} applied.`);
  };
  A.setBackground = (bg) => store.update(p => { p.bg = bg === undefined ? null : deepClone(bg); }, { coalesce: 'bg' });
  A.setName = name => store.update(p => { p.name = String(name).slice(0, 80) || 'Untitled design'; }, { coalesce: 'name' });
  A.setBrand = brand => store.update(p => { p.meta = { ...(p.meta || {}), brand: deepClone(brand) }; });

  // colors used in this design, for the picker
  A.docColors = () => {
    const out = new Set(); const add = c => { const n = typeof c === 'string' ? (normColor(c) || '') : ''; if (n && n.length <= 7) out.add(n); };
    const addPaint = p => { if (typeof p === 'string') add(p); else if (p && p.stops) p.stops.forEach(s => add(s[1])); };
    addPaint(P().bg && P().bg.image ? null : P().bg);
    for (const e of P().els) { addPaint(e.fill); if (e.stroke) add(e.stroke.color); if (e.shadow) add(e.shadow.color); if (e.bg && typeof e.bg === 'object') add(e.bg.color); if (e.type === 'qr') { add(e.fg); add(e.bg); } }
    return [...out].slice(0, 16);
  };
  A.brandColors = () => { const pl = brandOf().palette || {}; return [...new Set(Object.values(pl).filter(v => typeof v === 'string').map(v => normColor(v) || v))].slice(0, 10); };
  A.scale = () => pageScale(P().page);
  return A;
}
