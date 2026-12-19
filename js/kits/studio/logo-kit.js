// Design Studio: Logo Kit builder (SPEC section 8, `logokit`).
//   const zipBlob = await buildLogoKit(project, { onProgress(label, done, total), brandName })
// Pure client side. Never checks payment (the editor and the gate decide when this runs). Every part of the kit runs in its own
// try/catch: one failing part never kills the kit, it is listed in kit-report.txt instead.
import { normalise, deepCopy, newEl, parseColor, rgbaHex, normColor, isGradient, usedFonts } from './model.js';
import { toPNG, toSVG, toPDF, toICO, zip, loadPdfLib } from './export.js';
import { warmFonts } from './render.js';
import { fontInfo } from './fonts.js';

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const bytesOf = async b => (b instanceof Uint8Array ? b : new Uint8Array(await b.arrayBuffer()));
const lumOf = c => { const p = parseColor(c), f = v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }; return .2126 * f(p.r) + .7152 * f(p.g) + .0722 * f(p.b); };
const contrastOf = (a, b) => { const x = lumOf(a), y = lumOf(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
const mixC = (a, b, t) => { const A = parseColor(a), B = parseColor(b); return rgbaHex(A.r + (B.r - A.r) * t, A.g + (B.g - A.g) * t, A.b + (B.b - A.b) * t); };
const hex6 = c => (normColor(c) || '#000000').slice(0, 7);
const isTextual = e => e && e.type === 'text';

// ---------------------------------------------------------------- recolouring
const firstColor = p => (typeof p === 'string' ? p : isGradient(p) ? p.stops[0][1] : null);
function mapPaint(p, fn) {
  if (p === null || p === undefined) return p;
  if (typeof p === 'string') return fn(p);
  if (isGradient(p)) return { ...p, stops: p.stops.map(([o, c]) => [o, fn(c)]) };
  return p;
}
function flat(els, out = []) { for (const e of els || []) { out.push(e); if (e.type === 'group') flat(e.els, out); } return out; }
const boxOf = e => ({ x: e.x, y: e.y, w: e.w, h: e.h });
const inside = (a, b, pad = 0) => a.x >= b.x - pad && a.y >= b.y - pad && a.x + a.w <= b.x + b.w + pad && a.y + a.h <= b.y + b.h + pad;

// Plates: big filled shapes that carry text in another colour (colour blocks, tiles, blobs). In one-colour versions the plate becomes the ink
// and the text on it is knocked out in the opposite colour, so it stays readable.
const PLATE_SOLID = /^solid:(blob|burst|seal(?!-ring)|badge|disc$|hexagon$|diamond$|shield$|label-pill|ribbon|tag$|ticket|bubble|cloud|splat|arch$|quarter$|circle-|half-disc)/;
function findPlates(els) {
  const all = flat(els).filter(e => !e.hidden);
  const ink = all.filter(e => e.w > 0 && e.h > 0);
  const total = Math.max(1, ...ink.map(e => e.x + e.w)) * Math.max(1, ...ink.map(e => e.y + e.h));
  const plates = new Map(); // text id -> plate id
  for (const pl of ink) {
    const isPlate = (pl.type === 'shape' && ['rect', 'ellipse', 'blob', 'polygon', 'star', 'heart', 'triangle'].includes(pl.kind) && pl.fill && !pl.stroke)
      || (pl.type === 'icon' && PLATE_SOLID.test(String(pl.icon)) && pl.fill);
    if (!isPlate || pl.w * pl.h < total * .02) continue;
    const pc = firstColor(pl.fill); if (!pc) continue;
    for (const t of ink) if (isTextual(t) && t !== pl) {
      const tc = firstColor(t.fill);
      const c = { x: t.x + t.w / 2, y: t.y + t.h / 2, w: 0, h: 0 };
      if (tc && inside(c, boxOf(pl)) && contrastOf(tc, pc) > 1.8) plates.set(t.id, pl.id);
    }
  }
  return { texts: new Set(plates.keys()), plates: new Set(plates.values()) };
}

// mode: 'full' | 'black' | 'white' | 'brand' (one colour, opts.color) | 'reversed' (white on a brand colour plate, opts.color) | 'onwhite' (light inks turned dark, for white paper)
export function recolorProject(project, mode = 'full', opts = {}) {
  const p = deepCopy(normalise(project));
  if (mode === 'full') return p;
  const pal = (p.meta && p.meta.brand && p.meta.brand.palette) || {};
  const dark = hex6(opts.dark || (pal.bg && lumOf(pal.bg) < .3 ? pal.bg : '#111111'));
  const { texts, plates } = findPlates(p.els);
  const ink = mode === 'black' ? '#000000' : mode === 'white' || mode === 'reversed' ? '#ffffff' : hex6(opts.color || '#111111');
  const knock = mode === 'black' || mode === 'brand' ? '#ffffff' : mode === 'white' ? '#000000' : (opts.color ? hex6(opts.color) : '#111111');
  const keepA = (c, to) => { const a = parseColor(c).a; return a < 1 ? to + Math.round(a * 255).toString(16).padStart(2, '0') : to; };
  const one = to => c => keepA(c, to);
  for (const e of flat(p.els)) {
    const isKnock = texts.has(e.id);
    const to = isKnock ? knock : ink;
    if (mode === 'onwhite') {
      const fix = c => (lumOf(c) > .6 ? keepA(c, dark) : c);
      if ('fill' in e && e.fill) e.fill = mapPaint(e.fill, fix);
      if (e.stroke && e.stroke.color) e.stroke.color = isGradient(e.stroke.color) ? mapPaint(e.stroke.color, fix) : fix(e.stroke.color);
      if (e.bg && e.type === 'text' && e.bg.color) e.bg.color = fix(e.bg.color);
      continue;
    }
    if (e.type === 'text') { e.fill = mapPaint(e.fill, one(to)); if (e.stroke) e.stroke.color = to; if (e.bg) e.bg.color = ink; }
    else if (e.type === 'shape' || e.type === 'icon') {
      if (e.fill) e.fill = mapPaint(e.fill, one(plates.has(e.id) ? ink : to));
      if (e.stroke) e.stroke.color = isGradient(e.stroke.color) ? ink : ink;
    } else if (e.type === 'qr') { e.fg = ink; e.bg = null; }
    else if (e.type === 'image') { e.filter = { ...(e.filter || {}), brightness: mode === 'white' || mode === 'reversed' ? 3 : 0, gray: 1 }; }
    e.shadow = null;
  }
  p.bg = mode === 'reversed' ? hex6(opts.color || '#111111') : (mode === 'onwhite' ? null : null);
  return normalise(p);
}

// ---------------------------------------------------------------- brand facts from the project
function brandOf(project, opts = {}) {
  const b = (project.meta && project.meta.brand) || {};
  const texts = flat(project.els).filter(isTextual).sort((a, c) => (c.size * (c.text || '').length) - (a.size * (a.text || '').length));
  const name = String(opts.brandName || b.name || (texts[0] && texts[0].text) || project.name || 'Your Brand').replace(/\s+/g, ' ').trim().slice(0, 60) || 'Your Brand';
  const fonts = usedFonts(project);
  return { name, tagline: b.tagline || '', palette: b.palette || {}, head: (fonts[0] && fonts[0].id) || (b.fonts && b.fonts.head) || 'inter', body: (fonts[1] && fonts[1].id) || (b.fonts && b.fonts.body) || (fonts[0] && fonts[0].id) || 'inter', fonts };
}
function mainColors(project, brand) {
  // area weighted colours of the drawn elements, most used first
  const acc = new Map();
  for (const e of flat(project.els)) {
    if (e.hidden) continue;
    const c = firstColor(e.fill) || (e.stroke && firstColor(e.stroke.color)) || null;
    if (!c || parseColor(c).a < .5) continue;
    const k = hex6(c), area = e.type === 'text' ? e.size * e.size * (e.text || '').length * .35 : e.type === 'icon' ? e.w * e.h * .25 : e.w * e.h;
    acc.set(k, (acc.get(k) || 0) + area);
  }
  const list = [...acc.entries()].sort((a, b) => b[1] - a[1]).map(x => x[0]);
  const pal = brand.palette || {};
  const out = []; const push = (role, c) => { if (!c) return; const h = hex6(c); if (!out.some(o => o.hex.toLowerCase() === h.toLowerCase())) out.push({ role, hex: h }); };
  push('Primary', list[0] || pal.fg); push('Accent', pal.accent || list.find(c => c !== (list[0] || '')) || list[1]);
  if (typeof project.bg === 'string') push('Background', project.bg); else push('Background', pal.bg);
  push('Text', pal.fg); push('Muted', pal.muted);
  for (const c of list) { if (out.length >= 5) break; push('Support', c); }
  return out.slice(0, 5);
}
function plateColor(project, brand, cols) {
  const cand = [brand.palette && brand.palette.accent, brand.palette && brand.palette.fg, ...cols.map(c => c.hex)].filter(Boolean).map(hex6);
  return cand.find(c => contrastOf(c, '#ffffff') >= 4.5) || '#111111';
}

// ---------------------------------------------------------------- raster helpers and ink bounds
async function inkBox(project, scale = 1) {
  const png = await toPNG(project, { scale, transparent: true });
  const bmp = await createImageBitmap(png);
  const c = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(bmp.width, bmp.height) : Object.assign(document.createElement('canvas'), { width: bmp.width, height: bmp.height });
  const ctx = c.getContext('2d', { willReadFrequently: true }); ctx.drawImage(bmp, 0, 0);
  const d = ctx.getImageData(0, 0, bmp.width, bmp.height).data, W = bmp.width, H = bmp.height;
  let x0 = W, y0 = H, x1 = -1, y1 = -1;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (d[(y * W + x) * 4 + 3] > 10) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 < 0) return { x: 0, y: 0, w: project.page.w, h: project.page.h, empty: true };
  return { x: x0 / scale, y: y0 / scale, w: (x1 - x0 + 1) / scale, h: (y1 - y0 + 1) / scale };
}
// the logo's elements wrapped in a group scaled so that `ink` fills rect {x,y,w,h} (contain, centred)
function logoGroup(project, ink, rect, grow = true) {
  const k = Math.min(rect.w / ink.w, rect.h / ink.h);
  const s = grow ? k : Math.min(1, k);
  const w = ink.w * s, h = ink.h * s;
  const els = deepCopy(project.els).map(e => ({ ...e, x: e.x - ink.x, y: e.y - ink.y }));
  return newEl('group', { x: rect.x + (rect.w - w) / 2, y: rect.y + (rect.h - h) / 2, w, h, iw: ink.w, ih: ink.h, els, name: 'Logo' });
}
function sheet(w, h, bg, els, extra = {}) {
  return normalise({ tool: 'logo', name: extra.name || 'Logo kit part', page: { w, h, unit: extra.unit || 'px', presetId: 'custom', dpi: extra.dpi || 96, bleed: extra.bleed || 0 }, bg, els, meta: { brand: extra.brand || null } });
}
const pngBytes = async (project, o) => bytesOf(await toPNG(project, o));
async function rasterOf(project, longSide, transparent = true) {
  const s = longSide / Math.max(project.page.w, project.page.h);
  return pngBytes(project, { scale: s, transparent });
}

// icon only mark: ids of the non-text artwork, or null when the design has none
export function findMark(project) {
  const els = (project.els || []).filter(e => !e.hidden);
  const bad = id => /^solid:(div-|brush|corner|frame-corners|ribbon|marker|underline)/.test(id);
  const cand = els.filter(e => {
    if (e.w < 36 || e.h < 36 || Math.min(e.w, e.h) / Math.max(e.w, e.h) < .2) return false;
    if (e.type === 'icon') return !bad(String(e.icon));
    if (e.type === 'image') return true;
    if (e.type === 'shape') return !['rect', 'line'].includes(e.kind);
    return false;
  });
  if (!cand.length) return null;
  const pageArea = project.page.w * project.page.h;
  cand.sort((a, b) => b.w * b.h - a.w * a.h);
  const main = cand[0];
  if (main.w * main.h > pageArea * .6) return null;
  const mb = boxOf(main);
  const grown = { x: mb.x - 24, y: mb.y - 24, w: mb.w + 48, h: mb.h + 48 };
  const ids = [main.id];
  for (const e of cand.slice(1)) if (e.icon === main.icon || inside({ x: e.x, y: e.y, w: e.w, h: e.h }, grown)) ids.push(e.id);
  const parts = els.filter(e => ids.includes(e.id)), u = { x0: Math.min(...parts.map(e => e.x)), y0: Math.min(...parts.map(e => e.y)), x1: Math.max(...parts.map(e => e.x + e.w)), y1: Math.max(...parts.map(e => e.y + e.h)) };
  for (const t of els.filter(isTextual)) {
    const cx = t.x + t.w / 2, cy = t.y + t.h / 2;
    if (cx >= u.x0 && cx <= u.x1 && cy >= u.y0 && cy <= u.y1) { if ((t.text || '').trim().length > 3) return null; ids.push(t.id); }   // a name sits inside: no separate symbol
  }
  return ids;
}

// ---------------------------------------------------------------- the kit
const FAV_SIZES = [[16, 'favicon-16x16.png'], [32, 'favicon-32x32.png'], [48, 'favicon-48x48.png'], [64, 'favicon-64x64.png'], [128, 'favicon-128x128.png'], [180, 'apple-touch-icon.png'], [192, 'android-chrome-192x192.png'], [256, 'favicon-256x256.png'], [512, 'android-chrome-512x512.png']];
const COVERS = [
  { file: 'facebook-cover-820x312.png', w: 820, h: 312, fit: [.5, .55] },
  { file: 'linkedin-banner-1584x396.png', w: 1584, h: 396, fit: [.36, .55] },
  { file: 'youtube-banner-2560x1440.png', w: 2560, h: 1440, fit: [0, 0], safe: { w: 1546, h: 423 } },
  { file: 'x-header-1500x500.png', w: 1500, h: 500, fit: [.34, .52] },
];
const slug = s => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'logo';

export async function buildLogoKit(project, opts = {}) {
  const P0 = normalise(project);
  const report = [], files = {};
  const brand = brandOf(P0, opts);
  const base = slug(brand.name);
  const steps = 12; let done = 0;
  const progress = label => { try { opts.onProgress && opts.onProgress(label, done, steps); } catch (e) { /* ignore */ } };
  const part = async (name, fn) => {
    const t0 = Date.now(); progress(name);
    try { await fn(); report.push({ name, ok: true, ms: Date.now() - t0 }); }
    catch (e) { report.push({ name, ok: false, err: String((e && e.message) || e) }); }
    done++;
  };
  const add = async (path, blob) => { files[path] = blob instanceof Uint8Array || typeof blob === 'string' ? blob : await bytesOf(blob); };

  try { await warmFonts(P0); } catch (e) { report.push({ name: 'fonts', ok: false, err: String(e.message || e) }); }
  const cols = mainColors(P0, brand);
  const plate = plateColor(P0, brand, cols);
  let ink = { x: 0, y: 0, w: P0.page.w, h: P0.page.h };
  try { ink = await inkBox(P0, 1); } catch (e) { report.push({ name: 'measure logo', ok: false, err: String(e.message || e) }); }
  const pad = Math.max(ink.w, ink.h) * .05;
  const padded = { x: ink.x - pad, y: ink.y - pad, w: ink.w + 2 * pad, h: ink.h + 2 * pad };
  const hasPlateBg = typeof P0.bg === 'string' && lumOf(P0.bg) < .45;
  const lightInk = flat(P0.els).some(e => isTextual(e) && firstColor(e.fill) && lumOf(firstColor(e.fill)) > .8);
  const meta = { brand: P0.meta && P0.meta.brand };

  // a project that shows `proj` tight-cropped with padding (page = ink + padding), optional background
  const tight = (proj, bg, extraPad = 0) => {
    const pd = pad + extraPad;
    const g = logoGroup(proj, ink, { x: pd, y: pd, w: ink.w, h: ink.h }, false);
    return sheet(ink.w + 2 * pd, ink.h + 2 * pd, bg, [g], { name: brand.name, brand: meta.brand });
  };
  const V = { full: P0 };
  V.onwhite = hasPlateBg || lightInk ? recolorProject(P0, 'onwhite', {}) : P0;
  V.black = recolorProject(P0, 'black'); V.white = recolorProject(P0, 'white');
  V.reversed = recolorProject(P0, 'reversed', { color: plate });

  // 01 primary logo
  await part('Primary logo (PNG, SVG, PDF)', async () => {
    const trans = tight(P0, null);
    const s = 4000 / Math.max(trans.page.w, trans.page.h);
    await add('01-logo/logo-transparent-4000px.png', await toPNG(trans, { scale: s, transparent: true }));
    await add('01-logo/logo-on-white-4000px.png', await toPNG(tight(V.onwhite, '#ffffff'), { scale: s, transparent: false }));
    const svg = await toSVG(tight(P0, null), { transparent: true }); await add('01-logo/logo.svg', svg);
    await add('01-logo/logo.pdf', await toPDF(tight(V.onwhite, '#ffffff'), {}));
  });

  // 02 colour variants
  await part('Colour variants', async () => {
    const defs = [['full-colour', P0, null], ['black', V.black, null], ['white', V.white, null], ['one-colour-reversed', V.reversed, plate]];
    for (const [name, proj, bg] of defs) {
      const t = tight(proj, bg, bg ? pad : 0), s = 2400 / Math.max(t.page.w, t.page.h);
      await add(`02-variants/${base}-${name}.png`, await toPNG(t, { scale: s, transparent: !bg }));
      await add(`02-variants/${base}-${name}.svg`, await toSVG(t, { transparent: !bg }));
    }
  });

  // 03 icon-only mark
  let markIds = null, markProject = null;
  try { markIds = findMark(P0); } catch (e) { markIds = null; }
  if (markIds) {
    await part('Icon-only mark', async () => {
      markProject = normalise({ ...deepCopy(P0), bg: null, els: deepCopy(P0.els).filter(e => markIds.includes(e.id)) });
      const mink = await inkBox(markProject, 1), mp = Math.max(mink.w, mink.h) * .1, side = Math.max(mink.w, mink.h) + 2 * mp;
      const mk = sheet(side, side, null, [logoGroup(markProject, mink, { x: mp, y: mp, w: side - 2 * mp, h: side - 2 * mp }, false)], { name: brand.name + ' mark' });
      markProject.__ink = mink;
      await add('03-icon/icon-mark-transparent-2000px.png', await toPNG(mk, { scale: 2000 / side, transparent: true }));
      const dark = hasPlateBg || lightInk ? recolorProject(markProject, 'onwhite', {}) : markProject;
      const mw = sheet(side, side, '#ffffff', [logoGroup(dark, mink, { x: mp, y: mp, w: side - 2 * mp, h: side - 2 * mp }, false)]);
      await add('03-icon/icon-mark-on-white-2000px.png', await toPNG(mw, { scale: 2000 / side }));
      await add('03-icon/icon-mark.svg', await toSVG(mk, { transparent: true }));
    });
  } else report.push({ name: 'Icon-only mark', ok: true, note: 'skipped: this design has no separate icon or symbol (text-only logo)' });

  // favicon / app icon source: the mark (or the initials) in white on a brand colour tile
  const initials = (() => { const b = P0.meta && P0.meta.brand; const i = b && b.initials; if (i) return String(i).slice(0, 2); const w = brand.name.split(/\s+/).filter(x => !/^[&+]$/.test(x)); return (w.length > 1 ? w[0][0] + w[1][0] : w[0] ? w[0][0] : 'A').toUpperCase(); })();
  const tile = (radius, whiteArt) => {
    const els = [newEl('shape', { kind: 'rect', x: 0, y: 0, w: 1000, h: 1000, fill: plate, radius, name: 'Tile' })];
    if (whiteArt && markProject && markProject.__ink) {
      const wm = recolorProject(markProject, 'white'), mi = markProject.__ink;
      els.push(logoGroup(wm, mi, { x: 200, y: 200, w: 600, h: 600 }, true));
    } else {
      els.push(newEl('text', { text: initials, font: brand.head, weight: 600, size: 470, x: 100, y: 500 - 470 * .55, w: 800, align: 'center', lh: 1, fill: '#ffffff', fit: 'shrink', ls: initials.length > 1 ? 20 : 0, name: 'Initials' }));
    }
    return sheet(1000, 1000, null, els, { name: brand.name + ' icon' });
  };
  await part('Favicon set', async () => {
    const round = tile(220, true), square = tile(0, true);
    const icoPngs = [];
    for (const [px, file] of FAV_SIZES) {
      const src = /apple|android/.test(file) ? square : round;
      const b = await toPNG(src, { scale: px / 1000, transparent: true });
      await add('04-favicon/' + file, b);
      if ([16, 32, 48, 64, 128, 256].includes(px)) icoPngs.push(await toPNG(round, { scale: px / 1000, transparent: true }));
    }
    await add('04-favicon/favicon.ico', await toICO(icoPngs));
    const manifest = { name: brand.name, short_name: brand.name.slice(0, 12), icons: [{ src: '/android-chrome-192x192.png', sizes: '192x192', type: 'image/png' }, { src: '/android-chrome-512x512.png', sizes: '512x512', type: 'image/png' }], theme_color: plate, background_color: '#ffffff', display: 'standalone' };
    await add('04-favicon/site.webmanifest', JSON.stringify(manifest, null, 2) + '\n');
    await add('04-favicon/README.txt', [
      'FAVICON SET', '', 'Copy these files to the root folder of your website, then paste this into the <head> of every page:', '',
      '<link rel="icon" href="/favicon.ico" sizes="any">', '<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png">', '<link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png">',
      '<link rel="apple-touch-icon" href="/apple-touch-icon.png">', '<link rel="manifest" href="/site.webmanifest">', `<meta name="theme-color" content="${plate}">`, '',
      'Wix, Shopify, Squarespace and WordPress have a "favicon" upload field in their settings: use favicon-512x512 / android-chrome-512x512.png there.', ''].join('\n'));
  });

  // 05 social
  await part('Social avatar and covers', async () => {
    const prim = (cols[0] || { hex: '#111111' }).hex, pb = brand.palette && brand.palette.bg;
    const onBg = hasPlateBg ? P0.bg : lightInk ? plate : (pb && lumOf(pb) > .5 && contrastOf(pb, prim) >= 3 ? hex6(pb) : '#ffffff');
    const artP = markProject && markProject.__ink ? markProject : P0, artInk = markProject && markProject.__ink ? markProject.__ink : ink;
    // avatar: art centred inside the circle-safe zone (a circle of 76 % of the width)
    const A = 1080, diam = A * .72, k = Math.min(diam / Math.hypot(artInk.w, artInk.h), (A * .7) / artInk.w);
    const aw = artInk.w * k, ah = artInk.h * k;
    const av = sheet(A, A, onBg, [logoGroup(artP, artInk, { x: (A - aw) / 2, y: (A - ah) / 2, w: aw, h: ah }, true)], { name: brand.name + ' avatar' });
    const avPng = await toPNG(av, { scale: 1 });
    await add('05-social/avatar-square-1080.png', avPng);
    // circle-safe preview: the avatar cut to a circle on grey, with the safe zone ring
    const bmp = await createImageBitmap(avPng), c = Object.assign(document.createElement('canvas'), { width: 1180, height: 1180 }), x = c.getContext('2d');
    x.fillStyle = '#e6e8ec'; x.fillRect(0, 0, 1180, 1180); x.save(); x.beginPath(); x.arc(590, 590, 540, 0, Math.PI * 2); x.clip(); x.drawImage(bmp, 50, 50, 1080, 1080); x.restore();
    x.strokeStyle = 'rgba(0,0,0,.18)'; x.lineWidth = 3; x.setLineDash([14, 12]); x.beginPath(); x.arc(590, 590, 540 * .76, 0, Math.PI * 2); x.stroke();
    await add('05-social/avatar-circle-preview-1180.png', await new Promise((res, rej) => c.toBlob(b => (b ? res(b) : rej(new Error('preview failed'))), 'image/png')));
    for (const cv of COVERS) {
      const fitW = (cv.safe ? cv.safe.w : cv.w) * (cv.safe ? .6 : cv.fit[0]), fitH = (cv.safe ? cv.safe.h : cv.h) * (cv.safe ? .62 : cv.fit[1]);
      const rect = { x: (cv.w - fitW) / 2, y: (cv.h - fitH) / 2, w: fitW, h: fitH };
      const cp = sheet(cv.w, cv.h, onBg, [logoGroup(P0, ink, rect, true)], { name: brand.name + ' cover' });
      await add('05-social/' + cv.file, await toPNG(cp, { scale: 1 }));
    }
    await add('05-social/README.txt', 'Avatar: upload avatar-square-1080.png. Platforms crop it to a circle, the preview file shows what stays visible.\nCovers: facebook 820x312, linkedin 1584x396, youtube 2560x1440 (the logo sits inside the 1546x423 safe area that shows on every screen), x 1500x500.\nProfile photos overlap the lower left of some covers, the logo is kept in the middle so it is never covered.\n');
  });

  // fonts for the printed pieces
  const headF = brand.head, bodyF = brand.body;
  const txt = (text, font, weight, size, x, y, w, fill, o = {}) => newEl('text', { text, font, weight, size, x, y, w, fill, lh: o.lh || 1, align: o.align || 'left', ls: o.ls || 0, upper: !!o.upper, fit: 'shrink', name: o.name || text.slice(0, 20) });
  const printBg = hasPlateBg ? P0.bg : '#ffffff';
  const printInk = hasPlateBg ? '#ffffff' : '#111111', printMuted = hasPlateBg ? '#c8ccd4' : '#5b6270';

  // 06 print
  await part('Business card (front and back PDF)', async () => {
    const W = 350, H = 200, B = 12.5, pg = { name: brand.name + ' business card', unit: 'in', dpi: 300, bleed: B };
    const front = sheet(W, H, printBg, [logoGroup(hasPlateBg ? P0 : V.onwhite, ink, { x: W * .22, y: H * .26, w: W * .56, h: H * .48 }, true)], pg);
    const back = [];
    const mk = markProject && markProject.__ink ? [logoGroup(hasPlateBg ? markProject : recolorProject(markProject, 'onwhite', {}), markProject.__ink, { x: W - 26 - 34, y: 24, w: 34, h: 34 }, true)] : [];
    back.push(txt('Your name', headF, 700, 17, 26, 36, 220, printInk, { name: 'Name' }), txt('Job title', bodyF, 400, 10.5, 26, 58, 220, printMuted, { name: 'Title' }));
    back.push(newEl('shape', { kind: 'rect', x: 26, y: 84, w: 30, h: 1.6, fill: plate === printBg ? '#888888' : plate, name: 'Rule' }));
    back.push(txt('email@yourbusiness.com', bodyF, 400, 10, 26, 128, 260, printInk, { name: 'Email' }), txt('+1 000 000 0000', bodyF, 400, 10, 26, 144, 260, printInk, { name: 'Phone' }), txt('yourbusiness.com', bodyF, 400, 10, 26, 160, 260, printInk, { name: 'Website' }));
    back.push(txt(brand.name, headF, 600, 9, 26, 20, 200, printMuted, { name: 'Brand', upper: true, ls: 140 }));
    const backP = sheet(W, H, printBg, [...mk, ...back], pg);
    const P = await loadPdfLib(); const out = await P.PDFDocument.create();
    for (const prj of [front, backP]) { const src = await P.PDFDocument.load(await bytesOf(await toPDF(prj, { bleed: true }))); const [pgx] = await out.copyPages(src, [0]); out.addPage(pgx); }
    out.setTitle(brand.name + ' business card'); out.setProducer('Ecom Swift Design Studio');
    await add('06-print/business-card-front-back-3.5x2in-with-bleed.pdf', await out.save());
  });
  await part('Letterhead (PDF)', async () => {
    const W = 850, H = 1100;
    const lh = V.onwhite, kk = Math.min(230 / ink.w, 120 / ink.h), g = logoGroup(lh, ink, { x: 75, y: 70, w: ink.w * kk, h: ink.h * kk }, true);
    const gh = g.h;
    const els = [newEl('shape', { kind: 'rect', x: 0, y: 0, w: W, h: H, fill: '#ffffff', name: 'Paper' }), g];
    const rule = plate;
    els.push(newEl('shape', { kind: 'rect', x: 75, y: 70 + gh + 28, w: W - 150, h: 1.5, fill: rule, name: 'Rule' }));
    els.push(txt('Date', bodyF, 400, 11, 75, 70 + gh + 70, 300, '#5b6270', { name: 'Date' }), ...['Recipient name', 'Address line', 'City, State ZIP'].map((l, i) => txt(l, bodyF, 400, 11, 75, 70 + gh + 110 + i * 17, 300, '#111111', { name: 'Recipient ' + (i + 1) })));
    els.push(newEl('shape', { kind: 'rect', x: 75, y: H - 96, w: W - 150, h: 1, fill: '#d6d9df', name: 'Footer rule' }));
    els.push(txt(`${brand.name}  |  yourbusiness.com  |  email@yourbusiness.com  |  +1 000 000 0000`, bodyF, 400, 9.5, 75, H - 76, W - 150, '#5b6270', { align: 'center', name: 'Footer' }));
    const lp = sheet(W, H, '#ffffff', els, { name: brand.name + ' letterhead', unit: 'in', dpi: 300 });
    await add('06-print/letterhead-us-letter.pdf', await toPDF(lp, {}));
  });

  // 07 brand guide
  await part('Brand guide (PDF)', async () => { await add('07-brand-guide/brand-guide.pdf', await buildGuide({ project: P0, brand, cols, plate, ink, V, tight, hasPlateBg, lightInk })); });

  // text files
  await part('README and licence note', async () => {
    await add('README.txt', readme(brand, !!markIds));
    await add('LICENSE-NOTE.txt', licenceNote(brand, P0));
  });

  const lines = ['LOGO KIT REPORT', brand.name, new Date().toISOString().slice(0, 10), ''];
  for (const r of report) lines.push((r.ok ? 'OK      ' : 'FAILED  ') + r.name + (r.err ? '  ->  ' + r.err : '') + (r.note ? '  (' + r.note + ')' : ''));
  const failed = report.filter(r => !r.ok).length;
  lines.push('', failed ? `${failed} part(s) could not be created. Everything else is in this ZIP. Write to support@ecomswiftllc.com with this file and we will make the missing parts for you.` : 'All parts were created.');
  files['kit-report.txt'] = lines.join('\n') + '\n';
  const out = await zip(Object.fromEntries(Object.entries(files).map(([k, v]) => [`${base}-logo-kit/${k}`, v])));
  out.report = report;
  return out;
}

// ---------------------------------------------------------------- text files
function readme(brand, hasMark) {
  return [
    `${brand.name.toUpperCase()}  -  LOGO KIT`, '',
    'Made with Ecom Swift Design Studio by Ecom Swift LLC. Questions: support@ecomswiftllc.com', '',
    'WHAT IS IN THIS FOLDER', '',
    '01-logo           Your main logo: transparent PNG (4000 px), PNG on white, SVG and PDF. Use the SVG or PDF whenever something is printed or enlarged.',
    '02-variants       Full colour, black, white and one-colour reversed (white on a brand colour). PNG for screens, SVG for print and signs.',
    hasMark ? '03-icon           The symbol on its own, for small spaces such as profile pictures and stamps.' : '03-icon           Not included: this design is text only, so there is no separate symbol. The favicon and avatar use your initials.',
    '04-favicon        Website icons in every size, favicon.ico, site.webmanifest and the code to paste (see the README in that folder).',
    '05-social         Square avatar, a circle preview, and covers for Facebook, LinkedIn, YouTube and X.',
    '06-print          Business card (front and back, 3.5 x 2 in with 0.125 in bleed) and a US Letter letterhead. The text on them is placeholder wording: open the PDF in any editor, or re-create it in the Design Studio.',
    '07-brand-guide    One page with your colours (HEX, RGB, CMYK), fonts, clear space, minimum size and do and don\'t.', '',
    'WHICH FILE SHOULD I USE?', '',
    'Website, email, social:  PNG (transparent or on white).    Print, signs, shirts:  PDF or SVG.    Dark background:  the white version.',
    'CMYK values in the guide are close approximations for reference. Ask your printer for a proof before a large print run.', '',
    'YOUR FONTS', '',
    brand.fonts.map(f => `${(fontInfo(f.id) || { name: f.id }).name} (${f.weight})`).join(', ') || 'see the brand guide',
    'The letters in every file are converted to shapes, so you do not need to install any font to use the logo. Install the fonts (they are free) only if you want to type new text in the same style.', '',
    'EDIT LATER', '', 'You can reopen and edit your design in Ecom Swift Design Studio while your pass is active.', '',
  ].join('\n');
}
function licenceNote(brand, project) {
  return [
    'LICENCE NOTE (plain English)', '',
    `This note covers the logo kit for "${brand.name}" made with Ecom Swift Design Studio. It is a summary, not legal advice.`, '',
    '1. You may use this logo and every file in this kit for your own business or project, including selling products and services under it, in print and online, with no extra fee and no credit needed.',
    '2. The logo is created from your text and your choices, using templates and shapes made by Ecom Swift LLC. You may not resell, share or publish the files as a template, stock logo or clip art for others to use.',
    '3. Fonts: every font in the studio is free under an open licence (SIL Open Font License 1.1, or Apache 2.0). Both allow commercial use and turning the letters into artwork, which is what the logo files contain. You may download the same fonts again for free.',
    '4. Icons: the line icons come from the Lucide project (ISC licence), which allows commercial use. Filled shapes, borders and dividers were drawn by Ecom Swift LLC for the studio.',
    '5. No trademark search has been done by us. A logo or a name can look like someone else\'s. Before you register a brand, print in large numbers or launch widely, search your country\'s trademark database and ask a professional if you are unsure. We cannot guarantee that the name or the design is free to register.',
    '6. If you uploaded your own pictures or typed a name that belongs to someone else, you are responsible for having the right to use them.',
    '7. Support: support@ecomswiftllc.com. Ecom Swift LLC.', '',
  ].join('\n');
}

// ---------------------------------------------------------------- brand guide (pdf-lib, one landscape Letter page)
const winAnsi = s => String(s).replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, '-').replace(/[^\x20-\x7e\xa0-\xff]/g, '?');
const rgbOf = c => { const p = parseColor(c); return [p.r, p.g, p.b]; };
function cmykOf(c) {
  const [r, g, b] = rgbOf(c).map(v => v / 255), k = 1 - Math.max(r, g, b);
  if (k >= 1) return [0, 0, 0, 100];
  return [(1 - r - k) / (1 - k), (1 - g - k) / (1 - k), (1 - b - k) / (1 - k), k].map(v => Math.round(v * 100));
}
async function buildGuide(ctx) {
  const { brand, cols, plate, ink, V, tight, project, hasPlateBg, lightInk } = ctx;
  const P = await loadPdfLib();
  const doc = await P.PDFDocument.create();
  doc.setTitle(`${brand.name} brand guide`); doc.setProducer('Ecom Swift Design Studio'); doc.setCreator('Ecom Swift LLC');
  const W = 792, H = 612, pg = doc.addPage([W, H]);
  const F = await doc.embedFont(P.StandardFonts.Helvetica), FB = await doc.embedFont(P.StandardFonts.HelveticaBold);
  const rgbc = c => { const [r, g, b] = rgbOf(c); return P.rgb(r / 255, g / 255, b / 255); };
  const text = (s, x, y, size, o = {}) => pg.drawText(winAnsi(s), { x, y, size, font: o.bold ? FB : F, color: rgbc(o.color || '#1b2030'), opacity: o.opacity });
  const textW = (s, size, bold) => (bold ? FB : F).widthOfTextAtSize(winAnsi(s), size);
  const label = (s, x, y) => text(s.toUpperCase(), x, y, 7.5, { bold: true, color: '#6b7280' });
  const box = (x, y, w, h, fill, stroke) => pg.drawRectangle({ x, y, width: w, height: h, color: fill ? rgbc(fill) : undefined, borderColor: stroke ? rgbc(stroke) : undefined, borderWidth: stroke ? .6 : 0 });
  // images
  const logoLight = lightInk && !hasPlateBg ? V.onwhite : V.full;
  const mkImg = async (proj, bg) => { const t = tight(proj, bg); const s = 1500 / Math.max(t.page.w, t.page.h); const b = await bytesOf(await toPNG(t, { scale: s, transparent: !bg })); return { img: await doc.embedPng(b), ar: t.page.w / t.page.h }; };
  const full = await mkImg(hasPlateBg ? V.full : V.onwhite, hasPlateBg ? project.bg : null);
  const rev = await mkImg(V.reversed, plate), blk = await mkImg(V.black, null);
  const drawFit = (im, x, y, w, h, o = {}) => { const k = Math.min(w / im.ar, h); const dw = k * im.ar, dh = k; pg.drawImage(im.img, { x: x + (w - dw) / 2, y: y + (h - dh) / 2, width: dw, height: dh, ...o }); return { w: dw, h: dh, x: x + (w - dw) / 2, y: y + (h - dh) / 2 }; };
  // header
  box(0, H - 62, W, 62, '#f4f5f7'); text(brand.name, 36, H - 38, 22, { bold: true }); text('Brand guide', 36, H - 54, 9.5, { color: '#6b7280' });
  text('Logo, colour, type and usage rules', W - 36 - textW('Logo, colour, type and usage rules', 9.5), H - 54, 9.5, { color: '#6b7280' });
  // logo box
  label('Primary logo', 36, 524); box(36, 372, 344, 144, hasPlateBg ? project.bg : '#ffffff', '#d9dce3'); drawFit(full, 56, 388, 304, 112);
  // colours
  label('Colours  (HEX, RGB, CMYK approx.)', 404, 524);
  cols.forEach((c, i) => {
    const x = 404 + i * 71, y = 426, rgb = rgbOf(c.hex), cm = cmykOf(c.hex);
    box(x, y + 28, 62, 62, c.hex, contrastOf(c.hex, '#ffffff') < 1.3 ? '#cfd3da' : null);
    text(c.role, x, y + 16, 7.5, { bold: true }); text(c.hex.toUpperCase(), x, y + 4, 7); text(`RGB ${rgb.join(' ')}`, x, y - 6, 6.2, { color: '#4b5563' }); text(`CMYK ${cm.join(' ')}`, x, y - 15, 6.2, { color: '#4b5563' });
  });
  text('Print colours are close approximations. Ask your printer for a proof.', 404, 396, 6.8, { color: '#6b7280' });
  // clear space
  label('Clear space', 36, 352); box(36, 196, 344, 148, '#ffffff', '#d9dce3');
  const cl = drawFit(full, 36 + 96, 196 + 50, 152, 62);
  const X = cl.h / 4;
  pg.drawRectangle({ x: cl.x - X, y: cl.y - X, width: cl.w + 2 * X, height: cl.h + 2 * X, borderColor: rgbc('#e0245e'), borderWidth: .8, borderDashArray: [3, 2] });
  for (const [sx, sy] of [[-X, cl.h], [cl.w, cl.h], [-X, -X], [cl.w, -X]]) pg.drawRectangle({ x: cl.x + sx, y: cl.y + sy, width: X, height: X, color: rgbc('#e0245e'), opacity: .14 });
  text('X', cl.x - X / 2 - 2, cl.y + cl.h + X / 2 - 2.5, 7, { bold: true, color: '#e0245e' });
  text('Keep a margin of X on every side, where X is one quarter of the logo height.', 46, 201, 7.5, { color: '#4b5563' });
  // typography
  label('Typography', 404, 352);
  const fonts = (brand.fonts || []).slice(0, 4);
  let ty = 330;
  for (const f of fonts) {
    const info = fontInfo(f.id) || { name: f.id, cat: '' };
    text(info.name, 404, ty, 11, { bold: true }); text(`weight ${f.weight}${f.italic ? ', italic' : ''}  |  ${info.cat || ''}  |  free open licence`, 404 + textW(info.name, 11, true) + 8, ty + 1.5, 7, { color: '#6b7280' });
    ty -= 17;
  }
  if (!fonts.length) text('The letters are drawn as shapes in the logo files.', 404, ty, 9);
  // minimum size
  label('Minimum size', 404, 262);
  box(404, 196, 352, 58, '#ffffff', '#d9dce3');
  drawFit(full, 414, 206, 72, 36); text('Print: 1 in (25 mm) wide', 566, 232, 8, { bold: true }); text('Below this the thin lines and small text get hard to read.', 566, 221, 6.8, { color: '#4b5563' });
  drawFit(full, 498, 210, 48, 24); text('Screen: 120 px wide', 566, 206, 8, { bold: true });
  // do / don't
  label('Do and don\'t', 36, 176);
  const tiles = [
    { ok: true, cap: 'Use on a light background', bg: '#ffffff', draw: (x, y, w, h) => drawFit(full, x + 10, y + 10, w - 20, h - 20) },
    { ok: true, cap: 'Use the reversed version on colour', bg: plate, draw: (x, y, w, h) => drawFit(rev, x + 6, y + 6, w - 12, h - 12) },
    { ok: true, cap: 'One colour: black or white', bg: '#eef0f3', draw: (x, y, w, h) => drawFit(blk, x + 10, y + 10, w - 20, h - 20) },
    { ok: false, cap: 'Do not stretch or squash', bg: '#ffffff', clip: true, draw: (x, y, w, h) => { pg.drawImage(full.img, { x: x + 4, y: y + h * .3, width: w - 8, height: h * .4 }); } },
    { ok: false, cap: 'Do not rotate or tilt', bg: '#ffffff', draw: (x, y, w, h) => { const d = drawFit(full, x + 20, y + 16, w - 40, h - 32, { rotate: P.degrees(14) }); } },
    { ok: false, cap: 'Do not use on low-contrast colour', bg: mixC(cols[0] ? cols[0].hex : '#444444', '#ffffff', .3), draw: (x, y, w, h) => drawFit(full, x + 10, y + 10, w - 20, h - 20) },
  ];
  tiles.forEach((t, i) => {
    const w = 112, h = 66, x = 36 + i * 120, y = 98;
    box(x, y, w, h, t.bg, '#d9dce3');
    pg.pushOperators(P.pushGraphicsState(), P.moveTo(x, y), P.lineTo(x + w, y), P.lineTo(x + w, y + h), P.lineTo(x, y + h), P.closePath(), P.clip(), P.endPath());
    try { t.draw(x, y, w, h); } catch (e) { /* tile stays empty */ }
    pg.pushOperators(P.popGraphicsState());
    const col = t.ok ? '#15803d' : '#c81e1e';
    pg.drawCircle({ x: x + 10, y: y + h - 10, size: 6.5, color: rgbc(col) });
    if (t.ok) { pg.drawLine({ start: { x: x + 7, y: y + h - 10 }, end: { x: x + 9.3, y: y + h - 12.5 }, thickness: 1.3, color: rgbc('#ffffff') }); pg.drawLine({ start: { x: x + 9.3, y: y + h - 12.5 }, end: { x: x + 13.5, y: y + h - 7.5 }, thickness: 1.3, color: rgbc('#ffffff') }); }
    else { pg.drawLine({ start: { x: x + 7.6, y: y + h - 7.6 }, end: { x: x + 12.4, y: y + h - 12.4 }, thickness: 1.3, color: rgbc('#ffffff') }); pg.drawLine({ start: { x: x + 7.6, y: y + h - 12.4 }, end: { x: x + 12.4, y: y + h - 7.6 }, thickness: 1.3, color: rgbc('#ffffff') }); }
    text(t.cap, x, y - 11, 7.2, { color: '#374151' });
  });
  text('Made with Ecom Swift Design Studio by Ecom Swift LLC  |  support@ecomswiftllc.com', 36, 36, 7, { color: '#9aa1ad' });
  return doc.save();
}
