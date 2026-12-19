// Design Studio tool: Free Logo Maker (slug free-logo-maker).
// Start experience: a hero (huge name field, gold "Create my logo" button) with a live gallery of logo ideas, luxury first.
// Editor extras: a Brand tab (palette picker, font pairings, icon swap, colour variants), a Preview dialog with mockups
// (business card, favicon, app icon, social avatar, light and dark backdrops) and the two paid downloads:
//   export  one-time  transparent PNG, PNG on white (or with its own background), SVG, PDF
//   logokit one-time  the full brand package as one ZIP (built by logo-kit.js), with the single files also on offer
import { h } from '../../core.js';
import { ic } from './editor-util.js';
import { renderSVG } from './render.js';
import { PAGE_PRESETS, normColor, walk } from './model.js';
import { fontCss, fontInfo, previewFont } from './fonts.js';
import { LOGO_TEMPLATES, LOGO_CATS, suggestIcons } from './templates-logo.js';
import { INDUSTRIES, industryOf, initialsOf, generateSuggestions } from './logo-brand.js';
import { PALETTES, PALETTE_CATS } from './data/palettes.js';
import { PAIRINGS, PAIRING_CATS } from './data/pairings.js';
import { ICONS, ICON_META } from './data/icons.js';
import { openDownloadDialog, standardFormats, slugify, sceneEl, dataUrl, esc } from './export-ui.js';
import * as LB from './logo-brand.js';
import { enter, displayVar, styleTabs, plateFor, scrollToEl, reducedMotion, revealEditor } from './start-kit.js';

// The luxury sample name comes from logo-brand.js (SAMPLE_LUXURY); the fallback keeps this file working on its own.
const SAMPLE = (LB.SAMPLE_LUXURY && LB.SAMPLE_LUXURY.name) ? LB.SAMPLE_LUXURY : { name: 'Maison Aurelle', tagline: 'Fine jewellery' };
const debounce = (fn, ms) => { let t; const f = (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; f.cancel = () => clearTimeout(t); return f; };
const kitModule = () => import('./logo-kit.js');
const memory = { name: '', tagline: '', industry: '', paletteId: '' };

// ---------------------------------------------------------------------------------------------------- colour helpers
const hexOf = c => { const n = typeof c === 'string' ? normColor(c) : null; return n ? n.slice(0, 7).toLowerCase() : null; };
const alphaOf = c => { const n = typeof c === 'string' ? normColor(c) : null; return n && n.length > 7 ? n.slice(7) : ''; };
const toRgb = c => { const x = hexOf(c) || '#000000'; return [1, 3, 5].map(i => parseInt(x.slice(i, i + 2), 16)); };
const lumOf = c => { const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }; const [r, g, b] = toRgb(c); return .2126 * f(r) + .7152 * f(g) + .0722 * f(b); };
const satOf = c => { const [r, g, b] = toRgb(c).map(v => v / 255), mx = Math.max(r, g, b), mn = Math.min(r, g, b); return mx === mn ? 0 : (mx - mn) / (1 - Math.abs(mx + mn - 1)); };
const mixHex = (a, b, t) => '#' + toRgb(a).map((v, i) => Math.round(v + (toRgb(b)[i] - v) * t).toString(16).padStart(2, '0')).join('');

// Applies fn(hex) -> hex to a colour string, keeping its alpha.
const recolourStr = (c, fn) => { const x = hexOf(c); if (!x) return c; const o = fn(x); return o ? o + alphaOf(c) : c; };
const recolourPaint = (p, fn) => {
  if (typeof p === 'string') return recolourStr(p, fn);
  if (p && Array.isArray(p.stops)) return { ...p, stops: p.stops.map(s => [s[0], recolourStr(s[1], fn)]) };
  return p;
};
function recolourEl(e, fn) {
  if (e.fill != null) e.fill = recolourPaint(e.fill, fn);
  if (e.stroke && e.stroke.color) e.stroke.color = recolourStr(e.stroke.color, fn);
  if (e.shadow && e.shadow.color) e.shadow.color = recolourStr(e.shadow.color, fn);
  if (e.bg && typeof e.bg === 'object' && e.bg.color) e.bg.color = recolourStr(e.bg.color, fn);
  if (e.type === 'qr') { e.fg = recolourStr(e.fg, fn); if (e.bg) e.bg = recolourStr(e.bg, fn); }
  if (e.type === 'group' && Array.isArray(e.els)) e.els.forEach(k => recolourEl(k, fn));
}
function recolourProject(p, fn) {
  if (typeof p.bg === 'string' || (p.bg && p.bg.stops)) p.bg = recolourPaint(p.bg, fn);
  p.els.forEach(e => recolourEl(e, fn));
}
// distinct colours of a design with a weight (text weighs by area), heaviest first
function colourUsage(p) {
  const m = new Map(), add = (c, w) => { const x = hexOf(c); if (x) m.set(x, (m.get(x) || 0) + w); };
  const paint = (c, w) => { if (typeof c === 'string') add(c, w); else if (c && c.stops) c.stops.forEach(s => add(s[1], w / c.stops.length)); };
  walk(p.els, e => {
    const area = Math.max(1, (e.w || 1) * (e.h || 1)), ink = e.type === 'text' ? area * 1.4 : area;
    if (e.fill != null) paint(e.fill, ink);
    if (e.stroke && e.stroke.color) add(e.stroke.color, area * .3);
    if (e.type === 'qr') { add(e.fg, area); add(e.bg, area * .2); }
  });
  return [...m.entries()].sort((a, b) => b[1] - a[1]).map(([hex, w]) => ({ hex, w }));
}
// Map the colours of a logo onto a palette by role: ink -> fg, strongest accent -> accent, lights -> soft, mids -> muted.
function applyPalette(p, pal) {
  const bgNow = typeof p.bg === 'string' ? hexOf(p.bg) : null, use = colourUsage(p).filter(c => c.hex !== bgNow);
  const textInk = (() => { const t = new Map(); walk(p.els, e => { if (e.type === 'text' && typeof e.fill === 'string') { const x = hexOf(e.fill); if (x) t.set(x, (t.get(x) || 0) + e.w * e.size); } }); return [...t.entries()].sort((a, b) => b[1] - a[1]).map(x => x[0])[0]; })();
  const ink = textInk || (use[0] && use[0].hex);
  const accent = (use.find(c => c.hex !== ink && satOf(c.hex) > .22) || use.find(c => c.hex !== ink && Math.abs(lumOf(c.hex) - lumOf(ink || '#000')) > .25) || {}).hex;
  const bgLum = bgNow ? lumOf(bgNow) : 1;
  const map = new Map(); if (bgNow) map.set(bgNow, pal.bg); if (ink) map.set(ink, pal.fg); if (accent) map.set(accent, pal.accent);
  for (const c of use) {
    if (map.has(c.hex)) continue;
    const l = lumOf(c.hex), inkL = lumOf(ink || '#000');
    map.set(c.hex, Math.abs(l - bgLum) < Math.abs(l - inkL) * .55 ? (pal.soft || mixHex(pal.bg, pal.fg, .1)) : satOf(c.hex) > .22 ? pal.accent : pal.muted);
  }
  recolourProject(p, hx => map.get(hx) || null);
  p.bg = lumOf(pal.fg) > .45 ? pal.bg : null;   // the same rule the templates use: dark palettes get a colour plate
  return p;
}
function applyPairing(p, pr) {
  const texts = []; walk(p.els, e => { if (e.type === 'text') texts.push(e); });
  if (!texts.length) return p;
  const max = Math.max(...texts.map(t => t.size));
  const near = (id, w) => { const ws = (fontInfo(id) || {}).weights || [400, 700]; return ws.reduce((a, b) => Math.abs(b - w) < Math.abs(a - w) ? b : a, ws[0]); };
  for (const t of texts) {
    const head = t.size >= max * .62;
    t.font = head ? pr.head : pr.body; t.weight = near(head ? pr.head : pr.body, head ? (pr.weightHead || 500) : (pr.weightBody || 400));
    if (!(t.fit === 'shrink')) t.fit = t.fit || 'none';
  }
  return p;
}

// ---------------------------------------------------------------------------------------------------- start: the hero
// One huge headline, one huge name field with the gold "Create my logo" button, and the live gallery right below it.
// Secondary controls (tagline, industry, colours) sit in a quiet "Refine" row. The screen takes its natural height, so only the page scrolls.
function startScreen(el, api) {
  const st = { name: memory.name, tagline: memory.tagline, industry: memory.industry, paletteId: memory.paletteId, filter: '', seed: 0, limit: 24 };
  let gen = 0, io = null, list = [], queue = Promise.resolve();
  const urls = new Set(), cache = new Map();
  const uid = 'stw' + Math.random().toString(36).slice(2, 7);

  const nameIn = h('input', { class: 'lx-name', id: uid + 'n', type: 'text', maxlength: '40', autocomplete: 'off', spellcheck: 'false', enterkeyhint: 'go', placeholder: 'Your business name', value: st.name, 'aria-describedby': uid + 'hint' });
  const tagIn = h('input', { class: 'lx-in', id: uid + 't', type: 'text', maxlength: '60', autocomplete: 'off', placeholder: 'For example: ' + SAMPLE.tagline, value: st.tagline });
  const indSel = h('select', { class: 'lx-in', id: uid + 'i' }, h('option', { value: '' }, 'General business'), INDUSTRIES.map(i => h('option', { value: i.id, selected: i.id === st.industry }, i.label)));
  const palRow = h('div', { class: 'st-w-pals lx-pals', role: 'group', 'aria-label': 'Logo colours' });
  const grid = h('ul', { class: 'lx-grid' });
  const more = h('button', { type: 'button', class: 'lx-ghost lx-more' }, 'Show more ideas');
  const count = h('p', { class: 'lx-count', role: 'status', 'aria-live': 'polite' });
  const gh = h('h3', { class: 'lx-gh', id: uid + 'g', tabindex: '-1' }, 'Logo ideas');
  const hint = h('p', { class: 'lx-hint', id: uid + 'hint', role: 'status' }, 'Type your name and press Enter. For example: ' + SAMPLE.name + '.');
  const tabs = styleTabs({ label: 'Logo style', onPick: id => { st.filter = id; st.limit = 24; drawTabs(); drawGrid(); } });

  const brandNow = () => {
    const name = (st.name || '').trim() || SAMPLE.name, tag = (st.name || '').trim() ? (st.tagline || '').trim() : (st.tagline || '').trim() || SAMPLE.tagline;
    const ind = industryOf(st.industry || 'consulting');
    const b = { name, tagline: tag, initials: initialsOf(name), industry: ind.id };
    const pal = st.paletteId && PALETTES[st.paletteId];
    if (pal) { b.palette = { ...pal.colors }; b.paletteId = pal.id; b.lockPalette = true; }
    return b;
  };
  // Luxury first, then Minimalist, then every style, then the rest in the order of the catalogue.
  const labelOf = id => (LOGO_CATS.find(c => c.id === id) || {}).label || (id === 'luxury' ? 'Luxury' : id);
  const orderedFilters = () => {
    const rest = LOGO_CATS.filter(c => c.id !== 'luxury' && c.id !== 'minimalist').map(c => c.id);
    const has = id => id === 'all' || list.some(s => s.cat === id);
    return ['luxury', 'minimalist', 'all', ...rest].filter(has);
  };
  const countOf = id => (id === 'all' ? list.length : list.filter(s => s.cat === id).length);
  const labelFor = id => (id === 'all' ? 'All styles' : labelOf(id));

  function drawPalettes() {
    const ind = industryOf(st.industry || 'consulting');
    const ids = [...new Set([...ind.palettes, 'ivory-noir', 'midnight-gold', 'navy-mono', 'forest-gold', 'rosewater', 'emerald'])].filter(id => PALETTES[id]).slice(0, 9);
    const one = (id, label, bar) => {
      const b = h('button', { type: 'button', class: 'st-w-pal', 'aria-pressed': String(st.paletteId === id), 'aria-label': 'Colours: ' + label }, bar, h('span', {}, label));
      b.addEventListener('click', () => { st.paletteId = id; memory.paletteId = id; drawPalettes(); regen(); }); return b;
    };
    palRow.replaceChildren(one('', 'Auto', h('span', { class: 'st-w-bar st-w-auto', 'aria-hidden': 'true' }, ic('sparkle'))), ...ids.map(id => one(id, PALETTES[id].name, h('span', { class: 'st-w-bar', 'aria-hidden': 'true' }, [PALETTES[id].colors.bg, PALETTES[id].colors.fg, PALETTES[id].colors.accent].map(c => h('i', { style: `background:${c}` }))))));
  }
  function drawTabs() {
    const ids = orderedFilters();
    if (!ids.includes(st.filter)) st.filter = ids[0] || 'all';
    tabs.set(ids.map(id => ({ id, label: labelFor(id), n: countOf(id) })), st.filter);
  }

  const thumb = s => {
    const key = s.id + '|' + JSON.stringify(s.brand); if (cache.has(key)) return cache.get(key);
    const pr = (async () => {
      const built = api.actions.buildTemplate(s.template, s.brand);
      const proj = { v: 1, id: 'thumb', tool: 'logo', name: s.name, page: { w: 1000, h: 1000, bleed: 0, unit: 'px', presetId: 'logo-square' }, bg: built.bg, els: built.els, meta: {} };
      const out = await renderSVG(proj, built.bg ? { forThumb: true } : { forThumb: true, crop: { x: 90, y: 90, w: 820, h: 820 } }); const u = URL.createObjectURL(new Blob([out.svg], { type: 'image/svg+xml' })); urls.add(u);
      return { u, plate: plateFor(built) };
    })(); cache.set(key, pr); return pr;
  };
  function drawGrid() {
    if (io) io.disconnect();
    const myGen = gen;
    io = new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) { io.unobserve(e.target); const s = list.find(x => x.id === e.target.dataset.id); if (s) queue = queue.then(async () => { if (myGen !== gen || !e.target.isConnected) return; try { const r = await thumb(s); const box = e.target.querySelector('.lx-thumb'); if (box && box.isConnected) { box.replaceChildren(h('img', { src: r.u, alt: '', draggable: 'false' })); box.classList.add('ready', 'lx-plate-' + r.plate); } } catch (err) { console.error(err); } }); } }, { rootMargin: '400px' });
    const shown = list.filter(s => st.filter === 'all' || s.cat === st.filter);
    const page = shown.slice(0, st.limit);
    grid.replaceChildren(...(page.length ? page.map(s => {
      const b = h('button', { type: 'button', class: 'lx-card', 'data-id': s.id, 'aria-label': `Use the logo idea ${s.name}, ${labelOf(s.cat)}` },
        h('span', { class: 'lx-thumb' }), h('span', { class: 'lx-cap' }, h('strong', {}, s.name), h('small', {}, labelOf(s.cat))));
      b.addEventListener('click', () => pick(s)); io.observe(b); return h('li', {}, b);
    }) : [h('li', { class: 'lx-empty' }, 'No ideas in this style yet. Try All styles.')]));
    more.hidden = shown.length <= st.limit;
    const nm = (st.name || '').trim();
    gh.textContent = `Logo ideas for ${nm || SAMPLE.name}`;
    const ct = `${nm ? '' : 'Shown with a sample name. '}${shown.length} ${shown.length === 1 ? 'idea' : 'ideas'} in this style, ${page.length} shown.`; if (count.textContent !== ct) count.textContent = ct;
  }
  const regen = debounce(() => {
    gen++; list = generateSuggestions(brandNow(), 96, { seed: st.seed, minimalShare: .6 });
    drawTabs(); drawGrid();
  }, 220);

  function commitBrand(s) {
    const b = s ? { ...s.brand } : brandNow();
    if (!(st.name || '').trim()) { b.name = SAMPLE.name; b.tagline = SAMPLE.tagline; b.initials = initialsOf(SAMPLE.name); }
    return b;
  }
  function pick(s) {
    const base = api.project(), brand = commitBrand(s);
    const built = api.actions.buildTemplate(s.template, s.brand);
    api.set({ ...base, name: `${brand.name} logo`, page: { ...base.page, w: 1000, h: 1000, unit: 'px', presetId: 'logo-square' }, bg: built.bg, els: built.els, meta: { ...(base.meta || {}), brand, templateId: s.template.id } });
    memory.name = st.name; memory.tagline = st.tagline; memory.industry = st.industry;
    api.closeStart(); revealEditor(api); api.fit();
    api.toast((st.name || '').trim() ? `Loaded "${s.name}". Double-click any text to edit it.` : 'Loaded with a sample name. Double-click the name to type your own.', { ms: 4200 });
  }
  function blank(browse) {
    const brand = commitBrand(null); memory.name = st.name; memory.tagline = st.tagline; memory.industry = st.industry;
    api.update(p => { p.meta = { ...(p.meta || {}), brand }; if ((st.name || '').trim()) p.name = `${brand.name} logo`; });
    api.closeStart(); revealEditor(api); api.fit(); if (browse) api.openPanel('templates');
  }

  // "Create my logo": show the ideas for this name now and take the visitor to them.
  function create() {
    if (!(st.name || '').trim()) {
      hint.textContent = 'Enter your business name to see logo ideas.'; hint.classList.add('lx-bad'); nameIn.setAttribute('aria-invalid', 'true'); nameIn.focus(); return;
    }
    hint.classList.remove('lx-bad'); nameIn.removeAttribute('aria-invalid'); hint.textContent = 'Choose the one you like. You can change everything afterwards.';
    regen.cancel(); gen++; list = generateSuggestions(brandNow(), 96, { seed: st.seed, minimalShare: .6 }); drawTabs(); drawGrid();
    scrollToEl(gal); const first = grid.querySelector('.lx-card'); if (first) setTimeout(() => first.focus({ preventScroll: true }), reducedMotion() ? 0 : 450);
  }

  const goBtn = h('button', { type: 'submit', class: 'lx-go' }, 'Create my logo');
  const bar = h('form', { class: 'lx-bar', novalidate: '', 'aria-label': 'Create your logo' }, h('label', { class: 'st-sr', for: uid + 'n' }, 'Your business name'), nameIn, goBtn);
  bar.addEventListener('submit', e => { e.preventDefault(); create(); });
  nameIn.addEventListener('input', () => { st.name = nameIn.value; memory.name = st.name; if (st.name.trim() && nameIn.hasAttribute('aria-invalid')) { nameIn.removeAttribute('aria-invalid'); hint.classList.remove('lx-bad'); hint.textContent = 'Press Enter or Create my logo to see your ideas.'; } regen(); });
  tagIn.addEventListener('input', () => { st.tagline = tagIn.value; memory.tagline = st.tagline; regen(); });
  indSel.addEventListener('change', () => { st.industry = indSel.value; memory.industry = st.industry; drawPalettes(); regen(); });

  const refineBody = h('div', { class: 'lx-refine-b', id: uid + 'r', hidden: true },
    h('div', { class: 'lx-f' }, h('label', { class: 'lx-lab', for: uid + 't' }, 'Tagline (optional)'), tagIn),
    h('div', { class: 'lx-f' }, h('label', { class: 'lx-lab', for: uid + 'i' }, 'Industry'), indSel),
    h('div', { class: 'lx-f lx-f-wide' }, h('span', { class: 'lx-lab' }, 'Colours (optional)'), palRow));
  const refineBtn = h('button', { type: 'button', class: 'lx-refine-t', 'aria-expanded': 'false', 'aria-controls': uid + 'r' }, 'Refine tagline, industry and colours', ic('chevD'));
  refineBtn.addEventListener('click', () => { const on = refineBtn.getAttribute('aria-expanded') !== 'true'; refineBtn.setAttribute('aria-expanded', String(on)); refineBody.hidden = !on; });
  const quiet = h('div', { class: 'lx-quiet' },
    (() => { const b = h('button', { type: 'button', class: 'lx-link' }, 'Start from a blank canvas'); b.addEventListener('click', () => blank(false)); return b; })(),
    (() => { const b = h('button', { type: 'button', class: 'lx-link' }, 'Browse all templates'); b.addEventListener('click', () => blank(true)); return b; })());

  const hero = h('section', { class: 'lx-hero', 'aria-labelledby': uid + 'h' },
    h('h2', { class: 'lx-h', id: uid + 'h' }, 'Create your logo'),
    h('p', { class: 'lx-lead' }, 'Type your business name and see logo ideas on it, ready to edit. Designing is free, and you see the price before you export.'),
    bar, hint,
    h('div', { class: 'lx-refine' }, refineBtn, refineBody), quiet);
  const shuffle = h('button', { type: 'button', class: 'lx-ghost lx-shuffle' }, ic('rotate'), 'New ideas');
  shuffle.addEventListener('click', () => { st.seed++; regen(); });
  more.addEventListener('click', () => { st.limit += 24; drawGrid(); });
  const gal = h('section', { class: 'lx-gal', 'aria-labelledby': uid + 'g' }, h('div', { class: 'lx-gtop' }, h('div', { class: 'lx-gt' }, gh, count), shuffle), tabs.el, grid, more);
  const rootEl = h('div', { class: 'lx lx-logo', style: displayVar() }, hero, gal);
  el.replaceChildren(rootEl); enter(rootEl);

  drawPalettes(); gen++; list = generateSuggestions(brandNow(), 96, { seed: 0, minimalShare: .6 }); drawTabs(); drawGrid();
  setTimeout(() => { if (el.isConnected && !el.hidden && el.clientWidth > 700) nameIn.focus({ preventScroll: true }); }, 60);
}

// ---------------------------------------------------------------------------------------------------- Brand tab
const BRAND_ICON = '<circle cx="12" cy="12" r="9"/><circle cx="8.5" cy="10" r="1.3"/><circle cx="12" cy="7.5" r="1.3"/><circle cx="15.5" cy="10" r="1.3"/><path d="M12 21a3 3 0 0 1 0-6h2a2 2 0 0 0 1.5-3"/>';
function iconSvgEl(id, cls = 'st-w-ico') {
  const d = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); d.setAttribute('viewBox', '0 0 24 24'); d.setAttribute('class', cls); d.setAttribute('aria-hidden', 'true');
  d.setAttribute('fill', 'none'); d.setAttribute('stroke', 'currentColor'); d.setAttribute('stroke-width', '1.7'); d.setAttribute('stroke-linecap', 'round'); d.setAttribute('stroke-linejoin', 'round'); d.innerHTML = ICONS[id] || ''; return d;
}
function brandTab(panel, api) {
  const P = () => api.project();
  const brandOf = () => api.brand();
  const sec = (title, ...kids) => h('section', { class: 'st-sec' }, h('h3', { class: 'st-sec-h' }, title), ...kids);
  const guard = fn => { try { fn(); } catch (e) { console.error(e); api.toast('That change could not be applied.', { kind: 'err' }); } };

  // ---- logo colours (edit every use of one colour at once) ----
  const colRow = h('div', { class: 'st-w-cols' });
  function paintCols() {
    const p = P(), use = colourUsage(p); const items = [];
    if (typeof p.bg === 'string') items.push({ hex: hexOf(p.bg), label: 'Background' });
    use.slice(0, 6).forEach(c => items.push({ hex: c.hex, label: 'Colour' }));
    colRow.replaceChildren(...(items.length ? items.map((c, i) => {
      const b = h('button', { type: 'button', class: 'st-w-col', 'aria-label': `${c.label} ${c.hex.toUpperCase()}. Change this colour everywhere in the logo.`, title: c.hex.toUpperCase() }, h('i', { style: `background:${c.hex}` }), h('span', {}, c.hex.toUpperCase()));
      b.addEventListener('click', () => {
        let cur = c.hex;
        const apply = v => { const to = hexOf(v); if (!to) return; const from = cur; cur = to; api.store.live(pr => { recolourProject(pr, hx => (hx === from ? to : null)); }); };
        api.pickColor(b, { value: c.hex, label: 'Logo colour', onLive: apply, onCommit: v => { apply(v); api.store.commit(); paintCols(); } });
      });
      return b;
    }) : [h('p', { class: 'st-hint' }, 'Add something to the logo to see its colours here.')]));
  }
  // ---- palettes ----
  let pcat = 'all'; const palChips = h('div', { class: 'st-chips st-w-chiprow', role: 'group', 'aria-label': 'Palette styles' }), palGrid = h('div', { class: 'st-w-palgrid' });
  function paintPals() {
    const cur = (brandOf().paletteId) || '';
    palChips.replaceChildren(...[['all', 'All'], ...Object.entries(PALETTE_CATS)].map(([id, l]) => { const b = h('button', { type: 'button', class: 'st-chip', 'aria-pressed': String(id === pcat) }, l); b.addEventListener('click', () => { pcat = id; paintPals(); }); return b; }));
    palGrid.replaceChildren(...Object.values(PALETTES).filter(p => pcat === 'all' || p.cat === pcat).map(p => {
      const b = h('button', { type: 'button', class: 'st-w-palc', 'aria-pressed': String(cur === p.id), 'aria-label': `Apply the ${p.name} colours` },
        h('span', { class: 'st-w-bar st-w-bar-l', 'aria-hidden': 'true' }, [p.colors.bg, p.colors.fg, p.colors.accent, p.colors.muted, p.colors.soft].map(c => h('i', { style: `background:${c}` }))), h('span', { class: 'st-w-pn' }, p.name));
      b.addEventListener('click', () => guard(() => { api.update(pr => { applyPalette(pr, p.colors); pr.meta = { ...(pr.meta || {}), brand: { ...brandOf(), palette: { ...p.colors }, paletteId: p.id, lockPalette: true } }; }); paintPals(); paintCols(); api.toast(`${p.name} colours applied`); }));
      return b;
    }));
  }
  // ---- font pairings ----
  let fcat = 'all'; const fChips = h('div', { class: 'st-chips st-w-chiprow', role: 'group', 'aria-label': 'Pairing styles' }), fGrid = h('div', { class: 'st-w-pairs' });
  function paintPairs() {
    const cur = brandOf().pairingId || '', nm = (brandOf().name || SAMPLE.name);
    fChips.replaceChildren(...[['all', 'All'], ...Object.entries(PAIRING_CATS)].map(([id, l]) => { const b = h('button', { type: 'button', class: 'st-chip', 'aria-pressed': String(id === fcat) }, l); b.addEventListener('click', () => { fcat = id; paintPairs(); }); return b; }));
    fGrid.replaceChildren(...PAIRINGS.filter(p => fcat === 'all' || p.cat === fcat).map(p => {
      previewFont(p.head, p.weightHead || 400); previewFont(p.body, p.weightBody || 400);
      const b = h('button', { type: 'button', class: 'st-w-pair', 'aria-pressed': String(cur === p.id), 'aria-label': `Use the ${p.name} fonts: ${(fontInfo(p.head) || {}).name || p.head} with ${(fontInfo(p.body) || {}).name || p.body}` },
        h('span', { class: 'st-w-ph', style: `font-family:${fontCss(p.head)};font-weight:${p.weightHead || 400};letter-spacing:${(p.tracking || 0) / 1000 * .6}em;${p.upper ? 'text-transform:uppercase;font-size:16px' : ''}` }, nm),
        h('span', { class: 'st-w-pb', style: `font-family:${fontCss(p.body)};font-weight:${p.weightBody || 400}` }, p.name + ', ' + (p.mood || '')));
      b.addEventListener('click', () => guard(() => { api.update(pr => { applyPairing(pr, p); pr.meta = { ...(pr.meta || {}), brand: { ...brandOf(), fonts: { head: p.head, body: p.body }, pairingId: p.id, lockFonts: true } }; }); paintPairs(); api.toast(`${p.name} fonts applied`); }));
      return b;
    }));
  }
  // ---- icon swap ----
  const iconSearch = h('input', { class: 'st-input', type: 'search', placeholder: 'Search icons, e.g. leaf, coffee, key', 'aria-label': 'Search icons', autocomplete: 'off' });
  const iconGrid = h('div', { class: 'st-w-icons' }), iconHint = h('p', { class: 'st-hint' });
  function targetIcon() {
    const sel = api.store.selected().filter(e => e.type === 'icon'); if (sel.length) return sel[0];
    let found = null; walk(P().els, e => { if (!found && e.type === 'icon') found = e; }); return found;
  }
  function swapIcon(id) {
    const t = targetIcon();
    if (!t) { const col = hexOf((colourUsage(P()).find(c => satOf(c.hex) > .2) || colourUsage(P())[0] || {}).hex) || '#1b2342'; const el = api.addIcon('lucide:' + id, { w: 160, h: 160, stroke: { color: col, w: 2.4, cap: 'round', join: 'round' }, fill: null }); api.toast('Icon added. Drag it into place.'); return el; }
    api.update(p => { walk(p.els, e => { if (e.id !== t.id) return; const wasSolid = String(e.icon).startsWith('solid:'); e.icon = 'lucide:' + id; if (wasSolid || !e.stroke) { const col = (typeof e.fill === 'string' && e.fill) || (e.stroke && e.stroke.color) || '#1b2342'; e.stroke = { color: col, w: 2.6, cap: 'round', join: 'round' }; e.fill = null; } }); });
    api.toast('Icon swapped');
  }
  function paintIcons() {
    const q = iconSearch.value.trim().toLowerCase(), ind = brandOf().industry || '';
    let ids;
    if (q) ids = Object.keys(ICONS).filter(k => k.includes(q) || ((ICON_META[k] || {}).tags || []).some(t => String(t).toLowerCase().includes(q))).slice(0, 72);
    else ids = [...new Set([...suggestIcons(ind).map(s => s.replace('lucide:', '')), ...Object.keys(ICONS)])].filter(k => ICONS[k]).slice(0, 60);
    iconHint.textContent = q ? (ids.length ? `${ids.length} icons found. Selecting one replaces the logo's icon, or adds an icon if there is none.` : `No icon matches "${q}". Try a simpler word.`) : `Suggested for ${(industryOf(ind || 'consulting') || {}).label || 'your business'}. Selecting one replaces the logo's icon, or adds an icon if there is none.`;
    iconGrid.replaceChildren(...ids.map(k => { const b = h('button', { type: 'button', class: 'st-w-ib', 'aria-label': 'Use icon ' + k.replace(/-/g, ' '), title: k.replace(/-/g, ' ') }, iconSvgEl(k)); b.addEventListener('click', () => guard(() => swapIcon(k))); return b; }));
  }
  iconSearch.addEventListener('input', debounce(paintIcons, 140));
  // ---- colour variants ----
  const variants = h('div', { class: 'st-w-vars' }), varNote = h('p', { class: 'st-hint' }, 'How your logo looks in each version of the logo kit, on a light and a dark backdrop.');
  let vgen = 0;
  const paintVariants = async () => {
    const my = ++vgen; let kit; try { kit = await kitModule(); } catch (e) { variants.replaceChildren(h('p', { class: 'st-hint' }, 'Colour versions will appear here when you open the preview.')); return; }
    const p = P(), plate = !!p.bg, modes = [['full', 'Full colour'], ['black', 'Black'], ['white', 'White'], ['reversed', 'Reversed (white on colour)']];
    let box = { x: 0, y: 0, w: p.page.w, h: p.page.h };
    if (!plate) { try { const ink = await inkBox(p); if (ink) { const pad = Math.max(ink.w, ink.h) * .08, s2 = Math.max(ink.w, ink.h) + 2 * pad; box = { x: ink.x + ink.w / 2 - s2 / 2, y: ink.y + ink.h / 2 - s2 / 2, w: s2, h: s2 }; } } catch (e) { /* use the whole canvas */ } }
    const tiles = [];
    for (const [mode, label] of modes) {
      let proj; try { proj = kit.recolorProject(p, mode, { color: (brandOf().palette || {}).fg || '#1B2342' }); } catch (e) { console.error(e); continue; }
      let url = ''; try { const out = await renderSVG(proj, { forThumb: true, crop: box, transparent: !proj.bg }); url = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(out.svg); } catch (e) { continue; }
      if (my !== vgen) return;
      const own = !!proj.bg;
      tiles.push(h('figure', { class: 'st-w-var' }, h('div', { class: 'st-w-vp' + (own ? ' st-w-vown' : '') }, h('span', { class: 'st-w-vb st-w-vl' }, h('img', { src: url, alt: `${label} logo on a light background` })), own ? null : h('span', { class: 'st-w-vb st-w-vd' }, h('img', { src: url, alt: `${label} logo on a dark background` }))), h('figcaption', {}, label, own ? h('small', {}, 'with its own background') : null)));
    }
    if (my === vgen) variants.replaceChildren(...tiles);
  };
  const repaintVariants = debounce(() => { if (!panel.closest('[hidden]')) paintVariants(); }, 500);
  const brandSecs = [
    sec('Logo colours', h('p', { class: 'st-hint' }, 'Tap a colour to change it everywhere it is used in the logo.'), colRow),
    sec('Colour palettes', h('p', { class: 'st-hint' }, 'Recolours the whole logo with one palette. Every change can be undone.'), palChips, palGrid),
    sec('Font pairings', h('p', { class: 'st-hint' }, 'Re-fonts the logo with a matched heading and body font.'), fChips, fGrid),
    sec('Icon', iconSearch, iconHint, iconGrid),
    sec('Colour versions', varNote, variants),
  ];
  panel.append(...brandSecs);
  paintCols(); paintPals(); paintPairs(); paintIcons(); paintVariants();
  api.on('change', d => { if (d && (d.kind === 'edit' || d.kind === 'undo' || d.kind === 'load')) { paintCols(); paintPals(); paintPairs(); repaintVariants(); } });
  api.on('panel', () => { paintCols(); paintPals(); paintPairs(); paintIcons(); });
  api.on('selection', () => {});
}

// ---------------------------------------------------------------------------------------------------- logo sources for mockups
// The logo canvas is 1000 x 1000 with generous margins, so previews crop to the drawn logo (measured from a small render).
async function inkBox(project, extra = {}) {
  const k = .4, out = await renderSVG(project, { transparent: true, scale: k, forThumb: true, ...extra });
  const url = URL.createObjectURL(new Blob([out.svg], { type: 'image/svg+xml' }));
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('ink')); i.src = url; });
    const w = Math.max(1, Math.round(out.width)), hh = Math.max(1, Math.round(out.height)), c = document.createElement('canvas'); c.width = w; c.height = hh;
    const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, w, hh); const d = x.getImageData(0, 0, w, hh).data;
    let x0 = w, y0 = hh, x1 = -1, y1 = -1;
    for (let y = 0; y < hh; y++) for (let xx = 0; xx < w; xx++) if (d[(y * w + xx) * 4 + 3] > 12) { if (xx < x0) x0 = xx; if (xx > x1) x1 = xx; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    return x1 < 0 ? null : { x: x0 / k, y: y0 / k, w: (x1 - x0 + 1) / k, h: (y1 - y0 + 1) / k };
  } finally { URL.revokeObjectURL(url); }
}
// -> { logo, square, mark, white, black }: each { url, w, h } (data URL of a tight crop), or null when it cannot be made
export async function logoSources(api) {
  const p = api.project(), plate = !!p.bg, page = { x: 0, y: 0, w: p.page.w, h: p.page.h };
  const frame = async (proj, opts, square) => {
    let box = plate && !opts.only ? page : await inkBox(proj, opts); if (!box) box = page;
    const pad = plate && !opts.only ? 0 : Math.max(box.w, box.h) * .07; let x = box.x - pad, y = box.y - pad, w = box.w + 2 * pad, hh = box.h + 2 * pad;
    if (square) { const s = Math.max(w, hh); x -= (s - w) / 2; y -= (s - hh) / 2; w = s; hh = s; }
    return { x, y, w, h: hh };
  };
  const draw = async (proj, box, opts) => { const out = await renderSVG(proj, { crop: box, transparent: !(plate && !opts.only), ...opts }); return { url: dataUrl(out.svg), w: box.w, h: box.h }; };
  const wideBox = await frame(p, {}, false), sqBox = await frame(p, {}, true);
  const res = { logo: await draw(p, wideBox, {}), square: await draw(p, sqBox, {}), mark: null, white: null, black: null };
  try {
    const kit = await kitModule(), ids = kit.findMark(p);
    if (ids && ids.length) { const mb = await frame(p, { only: ids }, true); res.mark = await draw(p, mb, { only: ids }); }
    const w = kit.recolorProject(p, 'white'), b = kit.recolorProject(p, 'black');
    res.white = await draw(w, wideBox, {}); res.black = await draw(b, wideBox, {});
    res.whiteSq = await draw(w, sqBox, {});
  } catch (e) { /* the kit module or a variant is optional for previews */ }
  res.icon = res.mark || res.square; res.hasMark = !!res.mark;
  return res;
}
const fitIn = (src, bw, bh) => { const k = Math.min(bw / src.w, bh / src.h); return { w: src.w * k, h: src.h * k }; };
const place = (src, cx, cy, bw, bh, extra = '') => { const f = fitIn(src, bw, bh); return `<image href="${src.url}" x="${cx - f.w / 2}" y="${cy - f.h / 2}" width="${f.w}" height="${f.h}" ${extra}/>`; };

// ---------------------------------------------------------------------------------------------------- mockups (Preview dialog)
function logoMockups() {
  const pal = api => { const b = (api && api.brand && api.brand()) || {}, p = b.palette || {}; return { fg: p.fg || '#1B2342', accent: p.accent || '#4558E8', name: b.name || 'Your brand' }; };
  const lazy = build => (svg, p, api) => {
    const host = h('div', { class: 'st-scene st-scene-wait' }, h('p', { class: 'st-empty' }, 'Preparing the preview...'));
    logoSources(api).then(src => { const el = build(src, p, api); if (host.isConnected) host.replaceWith(el); }).catch(e => { console.error(e); host.replaceChildren(h('p', { class: 'st-empty' }, 'That preview could not be built.')); });
    return host;
  };
  const card = lazy((s, p, api) => {
    const c = pal(api), back = s.white || s.logo, dark = [c.fg, c.accent].find(x => lumOf(x) < .3) || '#1B2342';
    return sceneEl({ w: 960, h: 600, label: 'Business card mockup: front and back with your logo', body: `
      <defs><linearGradient id="d1" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2A3358"/><stop offset="1" stop-color="#141A33"/></linearGradient>
        <filter id="sh" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="0" dy="14" stdDeviation="14" flood-color="#05081a" flood-opacity=".5"/></filter></defs>
      <rect width="960" height="600" fill="url(#d1)"/>
      <g transform="rotate(-6 330 300)" filter="url(#sh)"><rect x="110" y="170" width="420" height="240" rx="10" fill="${dark}"/>${place(back, 320, 290, 280, 130)}</g>
      <g transform="rotate(4 650 320)" filter="url(#sh)"><rect x="440" y="220" width="420" height="240" rx="10" fill="#ffffff"/>
        ${place(s.logo, 540, 340, 170, 150)}
        <rect x="652" y="276" width="160" height="10" rx="5" fill="${c.fg}"/><rect x="652" y="300" width="110" height="7" rx="3.5" fill="#B9BFD3"/>
        <rect x="652" y="352" width="150" height="7" rx="3.5" fill="#D3D8E6"/><rect x="652" y="372" width="130" height="7" rx="3.5" fill="#D3D8E6"/><rect x="652" y="392" width="160" height="7" rx="3.5" fill="#D3D8E6"/></g>` });
  });
  const favicon = lazy((s, p, api) => {
    const ic1 = s.icon;
    return sceneEl({ w: 960, h: 440, label: 'Favicon preview at 16, 32 and 64 pixels', body: `
      <rect width="960" height="440" fill="#E9ECF5"/>
      <rect x="60" y="40" width="840" height="360" rx="16" fill="#ffffff" stroke="#D2D9EE"/>
      <path d="M60 56a16 16 0 0 1 16-16h808a16 16 0 0 1 16 16v44H60z" fill="#DDE2F2"/>
      <path d="M92 100V72a12 12 0 0 1 12-12h210a12 12 0 0 1 12 12v28z" fill="#ffffff"/>
      ${place(ic1, 114, 80, 16, 16)}<rect x="136" y="76" width="120" height="8" rx="4" fill="#9AA3B8"/>
      <rect x="92" y="112" width="560" height="28" rx="14" fill="#EEF1FA"/>
      <g text-anchor="middle" font-family="Arial,Helvetica,sans-serif" font-size="15" fill="#56607F">
        <rect x="110" y="176" width="160" height="190" rx="14" fill="#F6F8FD" stroke="#E4E9F7"/>${place(ic1, 190, 250, 16, 16)}<text x="190" y="340">16 px, browser tab</text>
        <rect x="290" y="176" width="160" height="190" rx="14" fill="#F6F8FD" stroke="#E4E9F7"/>${place(ic1, 370, 250, 32, 32)}<text x="370" y="340">32 px, bookmark</text>
        <rect x="470" y="176" width="160" height="190" rx="14" fill="#F6F8FD" stroke="#E4E9F7"/>${place(ic1, 550, 250, 64, 64)}<text x="550" y="340">64 px, shortcut</text>
        <rect x="650" y="176" width="200" height="190" rx="14" fill="#F6F8FD" stroke="#E4E9F7"/>${place(ic1, 750, 248, 110, 110)}<text x="750" y="340">180 px, touch icon</text>
      </g>` });
  });
  const app = lazy((s, p, api) => {
    const c = pal(api), ic1 = s.icon, row = [0, 1, 2].map(i => `<rect x="${176 + i * 128}" y="500" width="92" height="92" rx="22" fill="#${['C9D3F2', 'F2D9C9', 'CFE8DA'][i]}"/>`).join('');
    return sceneEl({ w: 960, h: 640, label: 'App icon preview on a phone home screen', body: `
      <defs><linearGradient id="w1" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#5A6DE8"/><stop offset="1" stop-color="#1B2342"/></linearGradient><clipPath id="sq"><rect x="368" y="130" width="224" height="224" rx="50"/></clipPath>
        <filter id="sh2" x="-30%" y="-30%" width="160%" height="170%"><feDropShadow dx="0" dy="14" stdDeviation="12" flood-color="#05081a" flood-opacity=".45"/></filter></defs>
      <rect width="960" height="640" fill="url(#w1)"/>
      <g filter="url(#sh2)"><rect x="368" y="130" width="224" height="224" rx="50" fill="${p.bg ? '#ffffff' : '#ffffff'}"/></g>
      <g clip-path="url(#sq)">${place(ic1, 480, 242, 160, 160)}</g>
      <text x="480" y="392" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" font-size="20" fill="#ffffff" fill-opacity=".92">${esc(c.name.slice(0, 22))}</text>
      <g opacity=".55">${row}<rect x="560" y="500" width="92" height="92" rx="22" fill="#ffffff" fill-opacity=".5"/></g>` });
  });
  const avatar = lazy((s, p, api) => {
    const c = pal(api), ic1 = s.icon;
    return sceneEl({ w: 960, h: 560, label: 'Social profile picture preview', body: `
      <defs><clipPath id="c1"><circle cx="210" cy="300" r="82"/></clipPath><clipPath id="c2"><circle cx="560" cy="440" r="44"/></clipPath><clipPath id="c3"><circle cx="700" cy="440" r="26"/></clipPath></defs>
      <rect width="960" height="560" fill="#F1F3FA"/>
      <rect x="40" y="40" width="880" height="190" rx="18" fill="${c.fg}"/><rect x="40" y="40" width="880" height="190" rx="18" fill="${c.accent}" opacity=".35"/>
      <rect x="40" y="230" width="880" height="290" fill="#ffffff"/>
      <circle cx="210" cy="300" r="92" fill="#ffffff"/><circle cx="210" cy="300" r="82" fill="#F6F8FD"/><g clip-path="url(#c1)">${place(ic1, 210, 300, 150, 150)}</g>
      <rect x="330" y="288" width="230" height="16" rx="8" fill="${c.fg}"/><rect x="330" y="322" width="160" height="10" rx="5" fill="#B9BFD3"/><rect x="330" y="350" width="360" height="9" rx="4.5" fill="#D3D8E6"/><rect x="330" y="370" width="300" height="9" rx="4.5" fill="#D3D8E6"/>
      <rect x="500" y="388" width="380" height="110" rx="14" fill="#F6F8FD" stroke="#E4E9F7"/>
      <circle cx="560" cy="440" r="46" fill="#ffffff"/><g clip-path="url(#c2)">${place(ic1, 560, 440, 80, 80)}</g>
      <circle cx="700" cy="440" r="28" fill="#ffffff"/><g clip-path="url(#c3)">${place(ic1, 700, 440, 46, 46)}</g>
      <text x="760" y="446" font-family="Arial,Helvetica,sans-serif" font-size="14" fill="#56607F">as it appears in comments</text>` });
  });
  const backdrops = lazy((s, p, api) => {
    const name = pal(api).name;
    const fig = (cls, src, cap) => h('figure', { class: 'st-w-bdp ' + cls }, h('img', { src: src.url, alt: cap + ': ' + name + ' logo' }), h('figcaption', {}, cap));
    return h('div', { class: 'st-w-bd' }, fig('st-w-bdl', s.logo, 'On white, as designed'), fig('st-w-bdd', s.white || s.logo, 'On dark, white version'), fig('st-w-bdl2', s.black || s.logo, 'On grey, black version'));
  });
  return [
    { id: 'card', label: 'Business card', render: card }, { id: 'favicon', label: 'Favicon', render: favicon }, { id: 'app', label: 'App icon', render: app },
    { id: 'avatar', label: 'Profile picture', render: avatar }, { id: 'backdrops', label: 'Light and dark', render: backdrops },
  ];
}

// ---------------------------------------------------------------------------------------------------- products + export
const KIT_INCLUDES = [
  'Your logo as transparent PNG, PNG on white, SVG and PDF',
  'Four colour versions: full colour, black, white and reversed',
  'Icon-only mark when your design has one',
  'Favicon set (16 to 512 px, .ico and Apple touch icon)',
  'Social profile picture (square and circle-safe) and 4 cover banners (Facebook, LinkedIn, YouTube, X)',
  'Business card front and back and a letterhead, as print PDFs',
  'A one-page brand guide with colours (HEX, RGB, CMYK), fonts, clear space and minimum size',
  'README and a plain-English licence note. Valid 7 days for this logo',
];
const PRODUCTS = [
  { sku: 'export', price: 0.99, title: 'Download this logo', blurb: 'PNG, SVG and PDF files, 24 hours', formats: ['PNG', 'SVG', 'PDF'],
    includes: ['Transparent PNG, high resolution', 'PNG on white (or with your own background colour)', 'SVG vector with text turned into outlines', 'PDF, sharp at any size', 'Unlimited downloads and edits of this logo for 24 hours'] },
  { sku: 'logokit', price: 3.99, title: 'Logo Kit', blurb: 'The full brand package, valid 7 days', includes: KIT_INCLUDES },
];

async function onExport(sku, api) {
  const base = slugify(api.project().name, 'logo');
  const opts = { defaultSize: '2x', defaultOn: ['pngT', 'pngW', 'svg', 'pdf'] };
  const std = standardFormats(api, ['pngT', 'pngW', 'svg', 'pdf', 'jpg'], opts);
  if (sku === 'logokit') {
    const formats = [{ id: 'kit', label: 'Complete logo kit', desc: 'One ZIP with every logo version, favicons, social images, print files and your brand guide.', ext: 'zip', suffix: '-kit', asIs: true, defaultOn: true,
      run: async (o, progress) => { const kit = await kitModule(); return kit.buildLogoKit(api.project(), { onProgress: (label, done, total) => progress(total ? done / total : 0, label ? `Building the kit: ${label}` : undefined) }); } },
      ...std.formats.map(f => ({ ...f, defaultOn: false }))];
    openDownloadDialog(api, { title: 'Download your logo kit', sku: 'logokit', filename: base, zipName: base + '-files', formats, options: std.options, includes: KIT_INCLUDES, lead: 'Your payment is confirmed. The logo kit is ready to build. You can also tick single files below.' });
    return;
  }
  openDownloadDialog(api, { title: 'Download your logo', sku: 'export', filename: base, zipName: base + '-files', formats: std.formats, options: std.options, includes: PRODUCTS[0].includes });
}

// ---------------------------------------------------------------------------------------------------- config
export function logoConfig() {
  return {
    tool: 'logo', title: 'Logo Maker',
    pages: [PAGE_PRESETS['logo-square'], PAGE_PRESETS['logo-wide']].filter(Boolean),
    defaultPage: 'logo-square', transparentBg: true,
    templates: { cats: LOGO_CATS, items: LOGO_TEMPLATES },
    tabs: ['templates', 'text', 'elements', 'uploads', 'background', 'layers'],
    extraTabs: [{ id: 'brand', label: 'Brand', icon: BRAND_ICON, mount: brandTab }],
    start: startScreen,
    mockups: logoMockups(),
    products: PRODUCTS,
    onExport,
  };
}
export const logoTool = { slug: 'free-logo-maker', config: logoConfig };
export default logoTool;
