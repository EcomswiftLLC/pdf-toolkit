// Design Studio: project model. Pure data and geometry helpers, no DOM, no fonts, no network.
// The schema is the one in the Studio spec (section 2). Every function here is safe to call on bad data.

export const SCHEMA_VERSION = 1;
export const TOOLS = ['logo', 'flyer', 'poster', 'sticker', 'post', 'story', 'banner', 'menu'];
export const ELEMENT_TYPES = ['text', 'shape', 'icon', 'image', 'qr', 'group'];
export const SHAPE_KINDS = ['rect', 'ellipse', 'triangle', 'star', 'polygon', 'line', 'ring', 'heart', 'arrow', 'path', 'blob'];
export const MASKS = ['none', 'circle', 'rounded', 'squircle', 'star', 'heart', 'hex', 'triangle', 'diamond', 'pentagon', 'octagon', 'arch', 'blob', 'leaf', 'cross', 'seal'];
export const BLENDS = ['normal', 'multiply', 'screen', 'overlay', 'darken', 'lighten', 'color-dodge', 'color-burn', 'hard-light', 'soft-light', 'difference', 'exclusion'];
export const ALIGNS = ['left', 'center', 'right', 'justify'];

// ------------------------------------------------------------------ numbers and ids
export const isNum = v => typeof v === 'number' && Number.isFinite(v);
export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
// Coerce to a finite number inside [lo, hi]; anything else becomes def.
export function num(v, def = 0, lo = -Infinity, hi = Infinity) {
  if (typeof v === 'string' && v.trim() !== '') v = Number(v);
  if (!isNum(v)) v = def;
  return clamp(v, lo, hi);
}
const rnd = () => {
  try {
    const a = new Uint32Array(2); (globalThis.crypto || {}).getRandomValues(a);
    return (a[0].toString(36) + a[1].toString(36)).slice(0, 9).padEnd(6, '0');
  } catch (e) { return Math.random().toString(36).slice(2, 11).padEnd(6, '0'); }
};
export const uid = (prefix = 'e') => `${prefix}_${rnd()}`;
const isObj = v => v && typeof v === 'object' && !Array.isArray(v);
export const deepCopy = v => v === undefined ? undefined : JSON.parse(JSON.stringify(v));

// ------------------------------------------------------------------ color
const NAMED = { white: '#ffffff', black: '#000000', transparent: '#00000000', red: '#ff0000', green: '#008000', blue: '#0000ff', yellow: '#ffff00', gray: '#808080', grey: '#808080', orange: '#ffa500', purple: '#800080', pink: '#ffc0cb' };
const HEX_RE = /^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
// -> '#rrggbb' | '#rrggbbaa' (lower case) or null when the string is not a color.
export function normColor(s) {
  if (typeof s !== 'string') return null;
  let t = s.trim().toLowerCase();
  if (NAMED[t]) return NAMED[t];
  const m = t.match(/^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:[\s,/]+([\d.]+)(%?))?\s*\)$/);
  if (m) {
    const c = [m[1], m[2], m[3]].map(v => clamp(Math.round(Number(v)), 0, 255));
    let a = m[4] === undefined ? 1 : Number(m[4]) / (m[5] ? 100 : 1);
    a = clamp(Number.isFinite(a) ? a : 1, 0, 1);
    return rgbaHex(c[0], c[1], c[2], a);
  }
  if (!HEX_RE.test(t)) return null;
  if (t.length === 4 || t.length === 5) t = '#' + t.slice(1).split('').map(c => c + c).join('');
  if (t.length === 9 && t.slice(7) === 'ff') t = t.slice(0, 7);
  return t;
}
const h2 = n => clamp(Math.round(n), 0, 255).toString(16).padStart(2, '0');
export function rgbaHex(r, g, b, a = 1) { return '#' + h2(r) + h2(g) + h2(b) + (a >= 1 ? '' : h2(a * 255)); }
// '#rrggbb[aa]' -> { r, g, b, a } (a 0..1). Bad input -> opaque black.
export function parseColor(s) {
  const t = normColor(s) || '#000000';
  return { r: parseInt(t.slice(1, 3), 16), g: parseInt(t.slice(3, 5), 16), b: parseInt(t.slice(5, 7), 16), a: t.length === 9 ? parseInt(t.slice(7, 9), 16) / 255 : 1 };
}
export const isGradient = p => isObj(p) && (p.type === 'linear' || p.type === 'radial');

// Repair a Paint. Returns a valid Paint, or `def` when the input is unusable.
export function normPaint(p, def = null) {
  if (p === null || p === undefined) return def;
  if (typeof p === 'string') return normColor(p) || def;
  if (!isGradient(p)) return def;
  let stops = Array.isArray(p.stops) ? p.stops.map(s => Array.isArray(s) ? [num(s[0], 0, 0, 1), normColor(s[1]) || '#000000'] : null).filter(Boolean) : [];
  if (stops.length === 0) return def;
  if (stops.length === 1) stops = [[0, stops[0][1]], [1, stops[0][1]]];
  stops.sort((a, b) => a[0] - b[0]);
  if (p.type === 'linear') return { type: 'linear', angle: num(p.angle, 90, -3600, 3600), stops };
  return { type: 'radial', cx: num(p.cx, .5, -2, 3), cy: num(p.cy, .5, -2, 3), stops };
}
function normStroke(s, def, extra) {
  if (!isObj(s)) return null;
  const o = { color: normColor(s.color) || def, w: num(s.w, 2, 0, 2000) };
  if (extra) {
    o.dash = Array.isArray(s.dash) ? s.dash.map(v => num(v, 0, 0, 5000)).filter(v => v > 0).slice(0, 6) : [];
    o.cap = ['butt', 'round', 'square'].includes(s.cap) ? s.cap : 'butt';
    o.join = ['miter', 'round', 'bevel'].includes(s.join) ? s.join : 'miter';
  }
  return o;
}

// ------------------------------------------------------------------ page presets
// du = design units. Print pages use 100 du per inch; px pages are 1 du = 1 px.
export const PAGE_PRESETS = {
  letter: { id: 'letter', label: 'US Letter 8.5 x 11 in', w: 850, h: 1100, unit: 'in', dpi: 300, bleed: 12.5, group: 'Flyer' },
  a4: { id: 'a4', label: 'A4 210 x 297 mm', w: 827, h: 1169, unit: 'mm', dpi: 300, bleed: 12.5, group: 'Flyer' },
  a5: { id: 'a5', label: 'A5 148 x 210 mm', w: 583, h: 827, unit: 'mm', dpi: 300, bleed: 12.5, group: 'Flyer' },
  a6: { id: 'a6', label: 'A6 105 x 148 mm', w: 413, h: 583, unit: 'mm', dpi: 300, bleed: 12.5, group: 'Flyer' },
  'half-letter': { id: 'half-letter', label: 'Half Letter 5.5 x 8.5 in', w: 550, h: 850, unit: 'in', dpi: 300, bleed: 12.5, group: 'Flyer' },
  'dl': { id: 'dl', label: 'DL 99 x 210 mm', w: 390, h: 827, unit: 'mm', dpi: 300, bleed: 12.5, group: 'Flyer' },
  'postcard': { id: 'postcard', label: 'Postcard 4 x 6 in', w: 400, h: 600, unit: 'in', dpi: 300, bleed: 12.5, group: 'Flyer' },
  'tabloid': { id: 'tabloid', label: 'Tabloid 11 x 17 in', w: 1100, h: 1700, unit: 'in', dpi: 300, bleed: 12.5, group: 'Flyer' },
  'square-post': { id: 'square-post', label: 'Social square 1080 x 1080 px', w: 1080, h: 1080, unit: 'px', dpi: 96, bleed: 0, group: 'Screen' },
  'portrait-post': { id: 'portrait-post', label: 'Social portrait 1080 x 1350 px', w: 1080, h: 1350, unit: 'px', dpi: 96, bleed: 0, group: 'Screen' },
  'story': { id: 'story', label: 'Story 1080 x 1920 px', w: 1080, h: 1920, unit: 'px', dpi: 96, bleed: 0, group: 'Screen' },
  'landscape-post': { id: 'landscape-post', label: 'Landscape 1920 x 1080 px', w: 1920, h: 1080, unit: 'px', dpi: 96, bleed: 0, group: 'Screen' },
  'x-post': { id: 'x-post', label: 'X post 1600 x 900 px', w: 1600, h: 900, unit: 'px', dpi: 96, bleed: 0, group: 'Screen' },
  'fb-post': { id: 'fb-post', label: 'Facebook and link post 1200 x 630 px', w: 1200, h: 630, unit: 'px', dpi: 96, bleed: 0, group: 'Screen' },
  'pin': { id: 'pin', label: 'Pinterest pin 1000 x 1500 px', w: 1000, h: 1500, unit: 'px', dpi: 96, bleed: 0, group: 'Screen' },
  'yt-banner': { id: 'yt-banner', label: 'YouTube banner 2560 x 1440 px', w: 2560, h: 1440, unit: 'px', dpi: 96, bleed: 0, group: 'Banner' },
  'fb-cover': { id: 'fb-cover', label: 'Facebook cover 1702 x 630 px', w: 1702, h: 630, unit: 'px', dpi: 96, bleed: 0, group: 'Banner' },
  'x-header': { id: 'x-header', label: 'X header 1500 x 500 px', w: 1500, h: 500, unit: 'px', dpi: 96, bleed: 0, group: 'Banner' },
  'li-cover': { id: 'li-cover', label: 'LinkedIn profile cover 1584 x 396 px', w: 1584, h: 396, unit: 'px', dpi: 96, bleed: 0, group: 'Banner' },
  'twitch-banner': { id: 'twitch-banner', label: 'Twitch banner 1200 x 480 px', w: 1200, h: 480, unit: 'px', dpi: 96, bleed: 0, group: 'Banner' },
  'web-banner': { id: 'web-banner', label: 'Website banner 1920 x 600 px', w: 1920, h: 600, unit: 'px', dpi: 96, bleed: 0, group: 'Banner' },
  'legal': { id: 'legal', label: 'US Legal 8.5 x 14 in', w: 850, h: 1400, unit: 'in', dpi: 300, bleed: 12.5, group: 'Menu' },
  'menu-slim': { id: 'menu-slim', label: 'Slim menu 4.25 x 11 in', w: 425, h: 1100, unit: 'in', dpi: 300, bleed: 12.5, group: 'Menu' },
  '8x10': { id: '8x10', label: '8 x 10 in', w: 800, h: 1000, unit: 'in', dpi: 300, bleed: 12.5, group: 'Poster' },
  '11x17': { id: '11x17', label: '11 x 17 in', w: 1100, h: 1700, unit: 'in', dpi: 300, bleed: 12.5, group: 'Poster' },
  '12x18': { id: '12x18', label: '12 x 18 in', w: 1200, h: 1800, unit: 'in', dpi: 300, bleed: 12.5, group: 'Poster' },
  '16x20': { id: '16x20', label: '16 x 20 in', w: 1600, h: 2000, unit: 'in', dpi: 200, bleed: 12.5, group: 'Poster' },
  '18x24': { id: '18x24', label: '18 x 24 in', w: 1800, h: 2400, unit: 'in', dpi: 200, bleed: 12.5, group: 'Poster' },
  '24x36': { id: '24x36', label: '24 x 36 in', w: 2400, h: 3600, unit: 'in', dpi: 150, bleed: 12.5, group: 'Poster' },
  'a3': { id: 'a3', label: 'A3 297 x 420 mm', w: 1169, h: 1654, unit: 'mm', dpi: 300, bleed: 12.5, group: 'Poster' },
  'a2': { id: 'a2', label: 'A2 420 x 594 mm', w: 1654, h: 2339, unit: 'mm', dpi: 200, bleed: 12.5, group: 'Poster' },
  'a1': { id: 'a1', label: 'A1 594 x 841 mm', w: 2339, h: 3311, unit: 'mm', dpi: 150, bleed: 12.5, group: 'Poster' },
  'logo-square': { id: 'logo-square', label: 'Logo canvas 1000 x 1000', w: 1000, h: 1000, unit: 'px', dpi: 96, bleed: 0, group: 'Logo' },
  'logo-wide': { id: 'logo-wide', label: 'Logo wide 1600 x 800', w: 1600, h: 800, unit: 'px', dpi: 96, bleed: 0, group: 'Logo' },
  'sticker': { id: 'sticker', label: 'Sticker 512 x 512', w: 512, h: 512, unit: 'px', dpi: 96, bleed: 0, group: 'Sticker' },
  'meme-square': { id: 'meme-square', label: 'Meme square 1000 x 1000', w: 1000, h: 1000, unit: 'px', dpi: 96, bleed: 0, group: 'Meme' },
  'meme-portrait': { id: 'meme-portrait', label: 'Meme portrait 1080 x 1350', w: 1080, h: 1350, unit: 'px', dpi: 96, bleed: 0, group: 'Meme' },
  'meme-wide': { id: 'meme-wide', label: 'Meme wide 1200 x 675', w: 1200, h: 675, unit: 'px', dpi: 96, bleed: 0, group: 'Meme' },
};
export const DEFAULT_PRESET = { logo: 'logo-square', flyer: 'letter', poster: '18x24', sticker: 'sticker', post: 'portrait-post', story: 'story', banner: 'yt-banner', menu: 'letter' };
export const pagePreset = id => PAGE_PRESETS[id] || null;
export const BLEED_DU = 12.5; // 0.125 in

// ------------------------------------------------------------------ element defaults
const COMMON = () => ({ id: '', type: '', name: '', x: 0, y: 0, w: 100, h: 100, rot: 0, opacity: 1, locked: false, hidden: false, flipX: false, flipY: false, shadow: null, blend: 'normal' });
const TYPE_DEFAULTS = {
  text: () => ({
    w: 480, h: 74, text: 'Your text', font: 'inter', weight: 400, italic: false, size: 64, fill: '#111111', align: 'left', lh: 1.15, ls: 0, upper: false,
    curve: 0, fit: 'none', stroke: null, bg: null, autoH: true, valign: 'top',
  }),
  shape: () => ({ w: 240, h: 240, kind: 'rect', radius: 0, sides: 5, inner: .5, d: '', fill: '#111111', stroke: null }),
  icon: () => ({ w: 120, h: 120, icon: 'lucide:star', fill: null, stroke: { color: '#111111', w: 2, cap: 'round', join: 'round' } }),
  image: () => ({ w: 320, h: 320, src: '', fit: 'cover', fx: { x: 0, y: 0, zoom: 1 }, mask: 'none', radius: 0, filter: { brightness: 1, contrast: 1, saturate: 1, blur: 0, gray: 0, sepia: 0 }, stroke: null }),
  qr: () => ({ w: 240, h: 240, data: 'https://ecomswiftllc.com', fg: '#111111', bg: '#ffffff', ecc: 'M', radius: 0, quiet: 2 }),
  group: () => ({ w: 100, h: 100, els: [], iw: 0, ih: 0 }),
};
const NAMES = { text: 'Text', shape: 'Shape', icon: 'Icon', image: 'Image', qr: 'QR code', group: 'Group' };

function mergeDeep(base, over) {
  if (!isObj(over)) return base;
  const out = { ...base };
  for (const k of Object.keys(over)) {
    const v = over[k];
    if (v === undefined) continue;
    out[k] = isObj(v) && isObj(base[k]) ? mergeDeep(base[k], v) : (isObj(v) ? { ...v } : Array.isArray(v) ? deepCopy(v) : v);
  }
  return out;
}
// Defaults for one element type (a fresh object each call).
export const defaultsFor = type => ({ ...COMMON(), ...(TYPE_DEFAULTS[type] || TYPE_DEFAULTS.shape)(), type });

// New element with sensible defaults. props override the defaults (nested objects such as stroke/fx/filter are merged).
export function newEl(type, props = {}) {
  if (!TYPE_DEFAULTS[type]) type = 'shape';
  let el = mergeDeep(defaultsFor(type), props);
  el.type = type;
  if (!el.id) el.id = uid('e');
  if (!el.name) el.name = el.type === 'text' ? String(el.text || NAMES.text).slice(0, 24) : NAMES[type];
  if (type === 'text' && !('h' in props) && el.autoH) el.h = Math.round(el.size * el.lh * 100) / 100;
  if (type === 'group') {
    el.els = (el.els || []).map(c => (c && c.id ? c : newEl(c && c.type, c)));
    if (!el.iw) el.iw = el.w; if (!el.ih) el.ih = el.h;
  }
  return el;
}

// ------------------------------------------------------------------ projects
export function newProject(tool = 'logo', pageOpts = {}) {
  if (!TOOLS.includes(tool)) tool = 'logo';
  const pre = PAGE_PRESETS[pageOpts.presetId] || PAGE_PRESETS[DEFAULT_PRESET[tool]];
  const page = { w: pre.w, h: pre.h, bleed: 0, unit: pre.unit, presetId: pre.id, dpi: pre.dpi };
  for (const k of ['w', 'h', 'bleed', 'unit', 'presetId', 'dpi']) if (pageOpts[k] !== undefined && pageOpts[k] !== null) page[k] = pageOpts[k];
  if (pageOpts.w !== undefined && pageOpts.presetId === undefined) page.presetId = 'custom';
  const now = new Date().toISOString();
  return normalise({
    v: SCHEMA_VERSION, id: uid('p'), tool, name: 'Untitled design', page,
    bg: tool === 'sticker' ? null : '#ffffff', els: [],
    meta: { brand: null, templateId: null, created: now, modified: now },
  });
}
export const cloneProject = (p, opts = {}) => {
  const c = deepCopy(p);
  if (opts.newId) c.id = uid('p');
  return c;
};
// Copy an element with fresh ids (also for children of groups).
export function cloneEl(el, opts = {}) {
  const c = deepCopy(el);
  const fresh = e => {
    if (opts.keepIds) return;
    e.id = uid('e');
    if (e.type === 'group' && Array.isArray(e.els)) e.els.forEach(fresh);
  };
  fresh(c);
  if (opts.offset) { c.x += opts.offset; c.y += opts.offset; }
  return c;
}

// ------------------------------------------------------------------ traversal
export function walk(els, fn, depth = 0, parent = null) {
  for (const el of els || []) {
    if (!el) continue;
    if (fn(el, depth, parent) === false) return false;
    if (el.type === 'group' && Array.isArray(el.els) && walk(el.els, fn, depth + 1, el) === false) return false;
  }
  return true;
}
export const flatten = els => { const out = []; walk(els, e => { out.push(e); }); return out; };
export function findEl(src, id) {
  let hit = null;
  walk(Array.isArray(src) ? src : src && src.els, e => { if (e.id === id) { hit = e; return false; } });
  return hit;
}
// Every distinct { id, weight, italic } the project's text elements use (for warmFonts).
export function usedFonts(project) {
  const seen = new Map();
  walk(project && project.els, e => {
    if (e.type !== 'text') return;
    const k = `${e.font || 'inter'}|${num(e.weight, 400)}|${!!e.italic}`;
    if (!seen.has(k)) seen.set(k, { id: e.font || 'inter', weight: num(e.weight, 400), italic: !!e.italic });
  });
  return [...seen.values()];
}

// ------------------------------------------------------------------ geometry (angles in degrees, clockwise, y down)
const RAD = Math.PI / 180;
export const centre = el => ({ x: el.x + el.w / 2, y: el.y + el.h / 2 });
// Rotate point (x, y) about (cx, cy) by deg.
export function rotatePoint(x, y, cx, cy, deg) {
  const r = deg * RAD, c = Math.cos(r), s = Math.sin(r), dx = x - cx, dy = y - cy;
  return { x: cx + dx * c - dy * s, y: cy + dx * s + dy * c };
}
// The four corners of the rotated box, clockwise from top-left.
export function corners(el) {
  const c = centre(el), hw = el.w / 2, hh = el.h / 2;
  return [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]].map(([dx, dy]) => rotatePoint(c.x + dx, c.y + dy, c.x, c.y, el.rot || 0));
}
// Axis-aligned bounds of the rotated box -> {x,y,w,h}
export function bbox(el) {
  if (!el) return { x: 0, y: 0, w: 0, h: 0 };
  const pts = corners(el);
  const xs = pts.map(p => p.x), ys = pts.map(p => p.y);
  const x = Math.min(...xs), y = Math.min(...ys);
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
}
export function unionBox(boxes) {
  const l = boxes.filter(Boolean);
  if (!l.length) return { x: 0, y: 0, w: 0, h: 0 };
  const x0 = Math.min(...l.map(b => b.x)), y0 = Math.min(...l.map(b => b.y));
  const x1 = Math.max(...l.map(b => b.x + b.w)), y1 = Math.max(...l.map(b => b.y + b.h));
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}
export const bboxOf = els => unionBox((els || []).map(bbox));
// Is the point (px, py) in the parent's coordinates inside the rotated box? pad grows the box on every side.
export function hit(el, px, py, pad = 0) {
  if (!el || el.hidden) return false;
  const c = centre(el), p = rotatePoint(px, py, c.x, c.y, -(el.rot || 0));
  return Math.abs(p.x - c.x) <= el.w / 2 + pad && Math.abs(p.y - c.y) <= el.h / 2 + pad;
}
// Topmost visible, unlocked element at the point (els is paint order, last = top). Returns the element or null.
export function hitTest(els, px, py, opts = {}) {
  for (let i = (els || []).length - 1; i >= 0; i--) {
    const e = els[i];
    if (!e || e.hidden || (e.locked && !opts.locked)) continue;
    if (hit(e, px, py, opts.pad || 0)) return e;
  }
  return null;
}
export const boxesIntersect = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
// Elements whose rotated bounds touch the rectangle (marquee select).
export const hitRect = (els, rect, opts = {}) => (els || []).filter(e => e && !e.hidden && (!e.locked || opts.locked) && boxesIntersect(bbox(e), rect));

// Resize/rotate handles in the parent's coordinates, ready to draw. 'rot' sits rotOffset above the top edge.
const HANDLE_DEFS = [['nw', -1, -1], ['n', 0, -1], ['ne', 1, -1], ['e', 1, 0], ['se', 1, 1], ['s', 0, 1], ['sw', -1, 1], ['w', -1, 0]];
const CURSORS = ['ew-resize', 'nwse-resize', 'ns-resize', 'nesw-resize'];
export function handlesFor(el, opts = {}) {
  const off = opts.rotOffset === undefined ? 28 : opts.rotOffset, rot = el.rot || 0;
  const c = centre(el);
  const out = HANDLE_DEFS.map(([id, sx, sy]) => {
    const p = rotatePoint(c.x + sx * el.w / 2, c.y + sy * el.h / 2, c.x, c.y, rot);
    // pick the resize cursor from the direction the handle points after rotation
    const ang = (Math.atan2(sy, sx) / RAD + rot + 360) % 180;
    return { id, x: p.x, y: p.y, sx, sy, cursor: CURSORS[Math.round(ang / 45) % 4] };
  });
  if (off !== false) {
    const p = rotatePoint(c.x, el.y - off, c.x, c.y, rot);
    out.push({ id: 'rot', x: p.x, y: p.y, sx: 0, sy: -1, cursor: 'grab' });
  }
  return out;
}
// New {x,y,w,h} when handle `id` is dragged to the point (px, py) in parent coordinates. The opposite side stays put
// (or the centre with opts.fromCenter). opts: keepAspect, fromCenter, minW, minH.
export function resizeFromHandle(el, id, px, py, opts = {}) {
  const def = HANDLE_DEFS.find(d => d[0] === id);
  if (!def) return { x: el.x, y: el.y, w: el.w, h: el.h };
  const [, sx, sy] = def, minW = opts.minW ?? 1, minH = opts.minH ?? 1, rot = el.rot || 0, fc = !!opts.fromCenter;
  const c = centre(el), p = rotatePoint(px, py, c.x, c.y, -rot);
  const lx = p.x - c.x, ly = p.y - c.y; // pointer in the element's own frame, origin at its centre
  const ax = fc ? 0 : -sx * el.w / 2, ay = fc ? 0 : -sy * el.h / 2; // fixed anchor in that frame
  let w = sx ? Math.max(minW, fc ? 2 * sx * lx : sx * (lx - ax)) : el.w;
  let h = sy ? Math.max(minH, fc ? 2 * sy * ly : sy * (ly - ay)) : el.h;
  if (opts.keepAspect && el.w > 0 && el.h > 0) {
    const r = el.w / el.h;
    if (sx && sy) { if (w / el.w > h / el.h) h = w / r; else w = h * r; }
    else if (sx) h = w / r;
    else if (sy) w = h * r;
    w = Math.max(minW, w); h = Math.max(minH, h);
  }
  const ncx = ax + (sx && !fc ? sx * w / 2 : 0), ncy = ay + (sy && !fc ? sy * h / 2 : 0); // new centre in the old frame
  const wc = rotatePoint(c.x + ncx, c.y + ncy, c.x, c.y, rot);
  return { x: wc.x - w / 2, y: wc.y - h / 2, w, h };
}
// Rotation (degrees, -180..180) that points the top handle at (px, py). opts.snap = step in degrees (hold Shift).
export function rotationFromPoint(el, px, py, opts = {}) {
  const c = centre(el);
  let a = Math.atan2(py - c.y, px - c.x) / RAD + 90;
  if (opts.snap) a = Math.round(a / opts.snap) * opts.snap;
  a = ((a + 180) % 360 + 360) % 360 - 180;
  return Math.round(a * 100) / 100;
}

// Move el so its rotated bounds start at (bx, by) - keeps rotation correct.
export function moveBboxTo(el, bx, by) { const b = bbox(el); el.x += bx - b.x; el.y += by - b.y; return el; }

// Align elements by their rotated bounds. Mutates the elements and returns them.
// mode: 'left' | 'center' (horizontal centre) | 'right' | 'top' | 'middle' (vertical centre) | 'bottom'
// ref: optional {x,y,w,h} to align to (e.g. the page, or the selection when omitted).
export function alignEls(els, mode, ref) {
  const list = (els || []).filter(Boolean);
  if (!list.length) return list;
  const m = ({ hcenter: 'center', centerh: 'center', 'center-h': 'center', vcenter: 'middle', centerv: 'middle', 'center-v': 'middle' })[String(mode).toLowerCase()] || mode;
  const r = ref || bboxOf(list);
  for (const e of list) {
    const b = bbox(e);
    if (m === 'left') e.x += r.x - b.x;
    else if (m === 'right') e.x += r.x + r.w - (b.x + b.w);
    else if (m === 'center') e.x += r.x + r.w / 2 - (b.x + b.w / 2);
    else if (m === 'top') e.y += r.y - b.y;
    else if (m === 'bottom') e.y += r.y + r.h - (b.y + b.h);
    else if (m === 'middle') e.y += r.y + r.h / 2 - (b.y + b.h / 2);
  }
  return list;
}
// Equal gaps between three or more elements along an axis ('h' | 'v'). Mutates and returns the elements.
export function distribute(els, axis = 'h') {
  const list = (els || []).filter(Boolean);
  if (list.length < 3) return list;
  const hz = /^(h|x|horiz)/i.test(String(axis));
  const items = list.map(e => ({ e, b: bbox(e) })).sort((a, b) => hz ? a.b.x - b.b.x : a.b.y - b.b.y);
  const first = items[0].b, last = items[items.length - 1].b;
  const span = hz ? last.x + last.w - first.x : last.y + last.h - first.y;
  const total = items.reduce((s, i) => s + (hz ? i.b.w : i.b.h), 0);
  const gap = (span - total) / (items.length - 1);
  let pos = hz ? first.x : first.y;
  for (const it of items) {
    if (hz) it.e.x += pos - it.b.x; else it.e.y += pos - it.b.y;
    pos += (hz ? it.b.w : it.b.h) + gap;
  }
  return list;
}

// Wrap elements in a group whose box is their union (children keep their look; coordinates become group-local).
export function groupEls(els, props = {}) {
  const list = (els || []).filter(Boolean);
  const b = bboxOf(list);
  const kids = list.map(e => { const c = deepCopy(e); c.x -= b.x; c.y -= b.y; return c; });
  return newEl('group', { x: b.x, y: b.y, w: Math.max(1, b.w), h: Math.max(1, b.h), iw: Math.max(1, b.w), ih: Math.max(1, b.h), els: kids, name: 'Group', ...props });
}
// Children of a group converted to the group's parent coordinates (rotation and scale of the group applied).
export function ungroupEl(g) {
  const sx = g.iw > 0 ? g.w / g.iw : 1, sy = g.ih > 0 ? g.h / g.ih : 1, gc = centre(g);
  return (g.els || []).map(k => {
    const c = deepCopy(k);
    const kc = { x: (k.x + k.w / 2) * sx, y: (k.y + k.h / 2) * sy };
    const p = rotatePoint(g.x + kc.x, g.y + kc.y, gc.x, gc.y, g.rot || 0);
    c.w = k.w * sx; c.h = k.h * sy; c.x = p.x - c.w / 2; c.y = p.y - c.h / 2;
    c.rot = (k.rot || 0) + (g.rot || 0);
    if (c.type === 'text' && Math.abs(sy - sx) < 1e-6 && sx !== 1) c.size = (k.size || 16) * sx;
    c.opacity = clamp((k.opacity ?? 1) * (g.opacity ?? 1), 0, 1);
    c.hidden = !!(k.hidden || g.hidden);
    return c;
  });
}

// ------------------------------------------------------------------ repair
const LIM = { coord: 1e5, size: 1e5 };
// Repair one element (returns a new object) or null when it cannot be saved. warn(msg) collects problems.
function repairEl(raw, warn, seen) {
  if (!isObj(raw)) { warn('An element was not an object and was removed.'); return null; }
  const type = raw.type;
  if (!TYPE_DEFAULTS[type]) { warn(`Unknown element type "${type}" removed.`); return null; }
  const d = defaultsFor(type);
  const e = mergeDeep(d, raw);
  // identity
  if (typeof e.id !== 'string' || !e.id || seen.has(e.id)) { if (e.id) warn(`Duplicate id "${e.id}" replaced.`); e.id = uid('e'); }
  seen.add(e.id);
  e.type = type;
  e.name = typeof e.name === 'string' ? e.name.slice(0, 80) : '';
  if (!e.name) e.name = type === 'text' ? String(e.text || NAMES.text).slice(0, 24) : NAMES[type];
  // geometry
  e.x = num(e.x, 0, -LIM.coord, LIM.coord); e.y = num(e.y, 0, -LIM.coord, LIM.coord);
  e.w = num(e.w, d.w, 0, LIM.size); e.h = num(e.h, d.h, 0, LIM.size);
  e.rot = num(e.rot, 0, -3600, 3600); e.opacity = num(e.opacity, 1, 0, 1);
  e.locked = !!e.locked; e.hidden = !!e.hidden; e.flipX = !!e.flipX; e.flipY = !!e.flipY;
  e.blend = BLENDS.includes(e.blend) ? e.blend : 'normal';
  if (isObj(e.shadow)) {
    e.shadow = { x: num(e.shadow.x, 0, -2000, 2000), y: num(e.shadow.y, 4, -2000, 2000), blur: num(e.shadow.blur, 8, 0, 500), color: normColor(e.shadow.color) || '#00000066' };
  } else e.shadow = null;
  if (type === 'text') {
    e.text = typeof e.text === 'string' ? e.text.slice(0, 20000) : String(e.text ?? '');
    e.font = typeof e.font === 'string' && e.font ? e.font : 'inter';
    e.weight = clamp(Math.round(num(e.weight, 400) / 100) * 100, 100, 900); e.italic = !!e.italic;
    e.size = num(e.size, 64, 1, 5000);
    e.fill = normPaint(e.fill, '#111111');
    e.align = ALIGNS.includes(e.align) ? e.align : 'left';
    e.valign = ['top', 'middle', 'bottom'].includes(e.valign) ? e.valign : 'top';
    e.lh = num(e.lh, 1.15, .5, 4); e.ls = num(e.ls, 0, -500, 3000); e.upper = !!e.upper;
    e.curve = num(e.curve, 0, -100, 100); e.fit = e.fit === 'shrink' ? 'shrink' : 'none';
    e.stroke = normStroke(e.stroke, '#000000', false);
    if (isObj(e.bg)) e.bg = { color: normColor(e.bg.color) || '#000000', padX: num(e.bg.padX, 16, 0, 2000), padY: num(e.bg.padY, 8, 0, 2000), radius: num(e.bg.radius, 0, 0, 2000) }; else e.bg = null;
    e.autoH = e.autoH !== false;
  } else if (type === 'shape') {
    e.kind = SHAPE_KINDS.includes(e.kind) ? e.kind : 'rect';
    e.radius = num(e.radius, 0, 0, 5000); e.sides = Math.round(num(e.sides, 5, 3, 24)); e.inner = num(e.inner, .5, .05, .95);
    e.d = typeof e.d === 'string' ? e.d.slice(0, 20000) : '';
    e.fill = normPaint(e.fill, null); e.stroke = normStroke(e.stroke, '#000000', true);
  } else if (type === 'icon') {
    e.icon = typeof e.icon === 'string' && e.icon ? e.icon : 'lucide:star';
    e.fill = normPaint(e.fill, null);
    e.stroke = isObj(raw.stroke) || raw.stroke === undefined ? normStroke({ ...d.stroke, ...(isObj(raw.stroke) ? raw.stroke : {}) }, '#111111', true) : null;
  } else if (type === 'image') {
    e.src = typeof e.src === 'string' ? e.src : '';
    e.fit = e.fit === 'contain' ? 'contain' : 'cover';
    e.fx = { x: num(e.fx && e.fx.x, 0, -5, 5), y: num(e.fx && e.fx.y, 0, -5, 5), zoom: num(e.fx && e.fx.zoom, 1, .1, 20) };
    e.mask = MASKS.includes(e.mask) ? e.mask : 'none'; e.radius = num(e.radius, 0, 0, 5000);
    const f = e.filter || {};
    e.filter = { brightness: num(f.brightness, 1, 0, 3), contrast: num(f.contrast, 1, 0, 3), saturate: num(f.saturate, 1, 0, 3), blur: num(f.blur, 0, 0, 100), gray: num(f.gray, 0, 0, 1), sepia: num(f.sepia, 0, 0, 1) };
    // duotone (optional, added later): maps shadows to color a and highlights to color b. Absent in older projects.
    if (isObj(f.duo)) { const da = normColor(f.duo.a), db = normColor(f.duo.b); if (da && db) e.filter.duo = { a: da.slice(0, 7), b: db.slice(0, 7) }; }
    e.stroke = normStroke(e.stroke, '#000000', false);
  } else if (type === 'qr') {
    e.data = typeof e.data === 'string' ? e.data.slice(0, 2500) : '';
    e.fg = normColor(e.fg) || '#111111'; e.bg = e.bg === null ? null : (normColor(e.bg) || '#ffffff');
    e.ecc = ['L', 'M', 'Q', 'H'].includes(e.ecc) ? e.ecc : 'M'; e.radius = num(e.radius, 0, 0, 1000); e.quiet = num(e.quiet, 2, 0, 8);
  } else if (type === 'group') {
    e.iw = num(e.iw, e.w, 0, LIM.size) || e.w; e.ih = num(e.ih, e.h, 0, LIM.size) || e.h;
    e.els = (Array.isArray(e.els) ? e.els : []).map(c => repairEl(c, warn, seen)).filter(Boolean);
  }
  return e;
}

// Repair a whole project. Returns { project, warnings }. Never throws; never mutates the input.
export function repair(raw) {
  const warnings = [], warn = m => { if (warnings.length < 50) warnings.push(m); };
  const src = isObj(raw) ? raw : {};
  if (!isObj(raw)) warn('The project was not an object; a blank one was created.');
  const tool = TOOLS.includes(src.tool) ? src.tool : 'logo';
  const pre = PAGE_PRESETS[(src.page || {}).presetId] || PAGE_PRESETS[DEFAULT_PRESET[tool]];
  const pg = isObj(src.page) ? src.page : {};
  const unit = ['in', 'px', 'mm'].includes(pg.unit) ? pg.unit : pre.unit;
  const page = {
    w: num(pg.w, pre.w, 1, 12000), h: num(pg.h, pre.h, 1, 12000), bleed: num(pg.bleed, 0, 0, 100),
    unit, presetId: typeof pg.presetId === 'string' ? pg.presetId : pre.id, dpi: num(pg.dpi, pre.dpi, 36, 1200),
  };
  let bg;
  if (src.bg === null || src.bg === undefined) bg = src.bg === undefined && !('bg' in src) ? '#ffffff' : null;
  else if (isObj(src.bg) && typeof src.bg.image === 'string') bg = { image: src.bg.image, fit: src.bg.fit === 'contain' ? 'contain' : 'cover', dim: num(src.bg.dim, 0, 0, 1) };
  else bg = normPaint(src.bg, '#ffffff');
  const seen = new Set();
  const els = (Array.isArray(src.els) ? src.els : []).map(e => repairEl(e, warn, seen)).filter(Boolean);
  const m = isObj(src.meta) ? src.meta : {};
  const now = new Date().toISOString();
  const project = {
    v: SCHEMA_VERSION, id: typeof src.id === 'string' && src.id ? src.id : uid('p'), tool,
    name: typeof src.name === 'string' && src.name.trim() ? src.name.slice(0, 120) : 'Untitled design',
    page, bg, els,
    meta: { ...deepCopy(m), brand: isObj(m.brand) ? deepCopy(m.brand) : null, templateId: m.templateId ?? null, created: typeof m.created === 'string' ? m.created : now, modified: typeof m.modified === 'string' ? m.modified : now },
  };
  return { project, warnings };
}
// Convenience: the repaired project only.
export const normalise = raw => repair(raw).project;
export const normalize = normalise;
