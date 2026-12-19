// Design Studio editor: the left-hand panels (Templates, Text, Elements, Uploads, Background, Layers).
import { renderSVG } from './render.js';
import { newEl } from './model.js';
import { fontInfo, fontCss, previewFont } from './fonts.js';
import { h, ic, clamp, debounce, esc, paintCss, isGrad, fingerprint, deepClone, GRADIENT_PRESETS, QUICK_COLORS } from './editor-util.js';
import { btn, segmented, slider, switchRow, textInput } from './editor-ui.js';
import { swatchBtn } from './editor-colors.js';
import { describeEl } from './editor-canvas.js';

const safe = f => f().catch(() => null);
const SHAPES = [
  ['rect', 'Square', 'M12 16h76v68H12z'], ['rect-round', 'Rounded square', 'M28 16h44a16 16 0 0 1 16 16v36a16 16 0 0 1-16 16H28a16 16 0 0 1-16-16V32a16 16 0 0 1 16-16z'], ['ellipse', 'Circle', 'M50 10a40 40 0 1 0 .01 0z'],
  ['triangle', 'Triangle', 'M50 12 92 86H8z'], ['star', 'Star', 'm50 8 12.4 28 30.6 3-23 20.4 6.8 30L50 74.6 23.2 89.4l6.8-30-23-20.4 30.6-3z'], ['polygon', 'Hexagon', 'M50 8l36 21v42L50 92 14 71V29z'],
  ['heart', 'Heart', 'M50 88C20 66 10 48 10 34a21 21 0 0 1 40-9 21 21 0 0 1 40 9c0 14-10 32-40 54z'], ['arrow', 'Arrow', 'M8 38h50V16l34 34-34 34V62H8z'], ['ring', 'Ring', 'M50 8a42 42 0 1 0 .01 0zM50 28a22 22 0 1 1-.01 0z'], ['line', 'Line', 'M8 50h84'],
];
const TEXT_STYLES = [
  { id: 'soft', name: 'Soft shadow', css: 'color:#1B2342;text-shadow:0 5px 12px rgba(27,35,66,.35)', props: s => ({ fill: '#1B2342', shadow: { x: 0, y: 8 * s, blur: 18 * s, color: '#1B234266' } }) },
  { id: 'hard', name: 'Offset', css: 'color:#fff;text-shadow:3px 3px 0 #1B2342', props: s => ({ fill: '#FFFFFF', shadow: { x: 6 * s, y: 6 * s, blur: 0, color: '#1B2342' } }) },
  { id: 'outline', name: 'Outline', css: 'color:#fff;-webkit-text-stroke:1.5px #1B2342', props: s => ({ fill: '#FFFFFF', stroke: { color: '#1B2342', w: 3 * s } }) },
  { id: 'mark', name: 'Highlight', css: 'color:#1B2342;background:#FFE08A;padding:0 6px;border-radius:5px', props: s => ({ fill: '#1B2342', bg: { color: '#FFE08A', padX: 22 * s, padY: 10 * s, radius: 14 * s } }) },
  { id: 'arch', name: 'Arch', css: 'color:#1B2342', icon: 'curve', props: () => ({ curve: 55, align: 'center' }) },
  { id: 'dip', name: 'Dip', css: 'color:#1B2342', icon: 'curve', flip: true, props: () => ({ curve: -55, align: 'center' }) },
  { id: 'gold', name: 'Gold', css: 'background:linear-gradient(135deg,#F3E3B8,#B8924A);-webkit-background-clip:text;background-clip:text;color:transparent', props: () => ({ fill: { type: 'linear', angle: 135, stops: [[0, '#F3E3B8'], [1, '#B8924A']] } }) },
  { id: 'spaced', name: 'Spaced caps', css: 'color:#1B2342;letter-spacing:.14em;text-transform:uppercase;font-size:.8em', props: s => ({ upper: true, ls: 220, weight: 500, size: 34 * s }) },
  { id: 'neon', name: 'Glow', css: 'color:#fff;text-shadow:0 0 6px #22D3EE,0 0 16px #22D3EE;background:#141A33;padding:0 8px;border-radius:6px', props: s => ({ fill: '#FFFFFF', shadow: { x: 0, y: 0, blur: 22 * s, color: '#22D3EE' } }) },
];
const PAIRS_FALLBACK = [
  { name: 'Quiet luxury', head: 'cormorant-garamond', body: 'jost' }, { name: 'Modern editorial', head: 'playfair-display', body: 'inter' }, { name: 'Clean and bold', head: 'montserrat', body: 'inter' },
  { name: 'Soft boutique', head: 'dm-serif-display', body: 'manrope' }, { name: 'Poster impact', head: 'bebas-neue', body: 'work-sans' }, { name: 'Friendly studio', head: 'fredoka', body: 'dm-sans' },
];

function iconSvg(id, ICONS, cls = 'st-gicon') { return `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[id] || ''}</svg>`; }

export function createPanels({ store, actions, canvas, overlays, colors, cfg, openPageSize, pickImageFile, api }) {
  const P = () => store.project;
  const mk = (id, title, ...kids) => h('div', { class: 'st-panel', id: 'st-panel-' + id, role: 'tabpanel', hidden: true }, h('div', { class: 'st-panel-h' }, h('h2', { class: 'st-panel-t' }, title)), h('div', { class: 'st-panel-b' }, ...kids));
  const hooks = {}; // id -> () => void, called when the panel is shown or its data changes
  const P_ = {};
  let dataIcons = null, dataSolids = null, dataPal = null, dataPairs = null, dataPat = null, dataSt = null;
  const loadData = async () => {
    if (!dataIcons) dataIcons = await safe(() => import('./data/icons.js')) || {};
    if (!dataSolids) dataSolids = await safe(() => import('./data/shapes.js')) || {};
    if (!dataPal) dataPal = await safe(() => import('./data/palettes.js')) || {};
    if (!dataPairs) dataPairs = await safe(() => import('./data/pairings.js')) || {};
    if (!dataPat) dataPat = await safe(() => import('./data/patterns.js')) || {};
    if (!dataSt) dataSt = await safe(() => import('./data/stickers.js')) || {};
  };
  const palSets = () => {
    const src = (dataPal && dataPal.PALETTES) || {};
    return Object.values(src).map(p => ({ name: p.name, cat: p.cat, colors: [p.colors.bg, p.colors.fg, p.colors.accent, p.colors.muted, p.colors.soft].filter(Boolean) })).filter(p => p.colors.length);
  };
  const pairList = () => {
    const arr = ((dataPairs && dataPairs.PAIRINGS) || []).filter(p => p.head && p.body && fontInfo(p.head) && fontInfo(p.body));
    return arr.length ? arr : PAIRS_FALLBACK;
  };
  P_.palSets = palSets;
  P_.swatchGrid = () => (dataPal && dataPal.SWATCHES) || null;

  // ======================= Templates =======================
  {
    const items = (cfg.templates && cfg.templates.items) || [], cats = (cfg.templates && cfg.templates.cats) || [];
    let cat = 'all', term = '', keep = false;
    const search = h('input', { class: 'st-input', type: 'search', placeholder: 'Search templates', 'aria-label': 'Search templates', autocomplete: 'off' });
    const chips = h('div', { class: 'st-chips', role: 'group', 'aria-label': 'Template categories' });
    const grid = h('div', { class: 'st-tgrid' });
    const keepSw = switchRow({ label: 'Keep my text when I switch', value: false, onChange: v => { keep = v; } });
    const cache = new Map(); let brandFp = '', queue = Promise.resolve(); let io = null; const urls = new Set();
    const thumb = async t => {
      const key = t.id + '|' + brandFp; if (cache.has(key)) return cache.get(key);
      const pr = (async () => {
        const built = actions.buildTemplate(t); const pg = actions.templatePage(t.page) || P().page;
        const proj = { v: 1, id: 'thumb', tool: cfg.tool, name: t.name, page: { w: pg.w, h: pg.h, bleed: 0, unit: pg.unit || 'px', presetId: pg.presetId || 'custom' }, bg: built.bg, els: built.els, meta: {} };
        const out = await renderSVG(proj, { forThumb: true }); const u = URL.createObjectURL(new Blob([out.svg], { type: 'image/svg+xml' })); urls.add(u); return { u, w: pg.w, h: pg.h };
      })(); cache.set(key, pr); return pr;
    };
    const visibleItems = () => items.filter(t => (cat === 'all' || t.cat === cat) && (!term || (t.name + ' ' + (t.tags || []).join(' ') + ' ' + t.cat).toLowerCase().includes(term)));
    function draw() {
      if (io) io.disconnect(); brandFp = fingerprint(P().meta && P().meta.brand || {});
      io = new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) { io.unobserve(e.target); const t = items.find(x => x.id === e.target.dataset.id); if (t) queue = queue.then(() => thumb(t).then(r => { const box = e.target.querySelector('.st-tthumb'); if (!box.isConnected) return; box.style.aspectRatio = `${r.w} / ${r.h}`; box.replaceChildren(h('img', { src: r.u, alt: '', draggable: 'false', loading: 'lazy' })); box.classList.add('ready'); }).catch(() => { e.target.querySelector('.st-tthumb').classList.add('fail'); })); } }, { root: null, rootMargin: '200px' });
      const list = visibleItems();
      grid.replaceChildren(...(list.length ? list.map(t => {
        const pg = actions.templatePage(t.page) || P().page;
        const c = h('button', { type: 'button', class: 'st-tcard', 'data-id': t.id, 'aria-label': `Use template ${t.name}` }, h('div', { class: 'st-tthumb', style: `aspect-ratio:${pg.w} / ${pg.h}` }), h('span', { class: 'st-tname' }, t.name));
        c.addEventListener('click', () => { actions.applyTemplate(t, { keepText: keep }); overlays.toast(`Applied "${t.name}"`); store.emit('template-applied', t.id); });
        io.observe(c); return c;
      }) : [h('p', { class: 'st-empty' }, items.length ? `No templates match "${term}". Try another word or choose All.` : 'No templates yet.')]));
    }
    [{ id: 'all', label: 'All' }, ...cats].forEach(c => { const b = h('button', { type: 'button', class: 'st-chip', 'aria-pressed': String(c.id === cat) }, c.label); b.addEventListener('click', () => { cat = c.id; chips.querySelectorAll('.st-chip').forEach(x => x.setAttribute('aria-pressed', String(x === b))); draw(); }); chips.append(b); });
    search.addEventListener('input', debounce(() => { term = search.value.trim().toLowerCase(); draw(); }, 150));
    const el = mk('templates', 'Templates', h('div', { class: 'st-search' }, ic('search'), search), chips, keepSw.el, grid);
    let lastBrand = null;
    hooks.templates = () => { const bf = fingerprint(P().meta && P().meta.brand || {}); if (!grid.children.length || bf !== lastBrand) { lastBrand = bf; draw(); } };
    store.on('change', d => { if (d && d.kind === 'edit' && el.hidden === false) { const bf = fingerprint(P().meta && P().meta.brand || {}); if (bf !== lastBrand) { lastBrand = bf; draw(); } } });
    P_.templates = { el, destroy() { if (io) io.disconnect(); urls.forEach(u => URL.revokeObjectURL(u)); } };
  }

  // ======================= Text =======================
  {
    const mkBtn = (label, cls, fn, sub) => { const b = h('button', { type: 'button', class: 'st-addtext ' + cls }, h('span', {}, label), sub ? h('small', {}, sub) : null); b.addEventListener('click', fn); return b; };
    const pairs = h('div', { class: 'st-pairs' });
    const styles = h('div', { class: 'st-styles' });
    const pairChips = h('div', { class: 'st-chips', role: 'group', 'aria-label': 'Pairing styles' }); let pcat = 'all';
    const drawPairs = () => {
      const cats = (dataPairs && dataPairs.PAIRING_CATS) || {};
      pairChips.replaceChildren(...[['all', 'All'], ...Object.entries(cats)].map(([id, l]) => { const b = h('button', { type: 'button', class: 'st-chip', 'aria-pressed': String(id === pcat) }, l); b.addEventListener('click', () => { pcat = id; drawPairs(); }); return b; }));
      pairs.replaceChildren(...pairList().filter(p => pcat === 'all' || p.cat === pcat).slice(0, 14).map(p => {
        const hi = fontInfo(p.head), bi = fontInfo(p.body), wh = p.weightHead || (hi.weights.includes(700) ? 700 : 400), wb = p.weightBody || 400;
        const b = h('button', { type: 'button', class: 'st-pair', 'aria-label': `Add font pairing ${p.name}: ${hi.name} with ${bi.name}` }, h('span', { class: 'st-pair-h', style: `font-family:${fontCss(p.head)};font-weight:${wh};letter-spacing:${(p.tracking || 0) / 1000}em;${p.upper ? 'text-transform:uppercase;font-size:18px' : ''}` }, p.upper ? 'Make it memorable' : 'Make it memorable'), h('span', { class: 'st-pair-b', style: `font-family:${fontCss(p.body)};font-weight:${wb}` }, `${p.name}: ${hi.name} with ${bi.name}`));
        previewFont(p.head, wh); previewFont(p.body, wb);
        b.addEventListener('click', () => {
          const sc = actions.scale();
          const a = actions.addText('heading', { text: 'Make it memorable', font: p.head, weight: wh, ls: p.tracking || 0, upper: !!p.upper, size: (p.upper ? 60 : 76) * sc });
          const c = actions.addText('body', { text: 'A line of supporting text goes here', font: p.body, weight: wb, size: 26 * sc, w: a.w });
          store.update(pr => { const hh = pr.els.find(e => e.id === c.id); hh.y = a.y + a.h + 18 * sc; hh.x = a.x; }); store.select([a.id, c.id]);
        });
        return b;
      }));
    };
    TEXT_STYLES.forEach(s => {
      const b = h('button', { type: 'button', class: 'st-style', 'aria-label': `Text style ${s.name}` }, h('span', { class: 'st-style-s', style: s.css + ';font-family:' + fontCss('montserrat') + ';font-weight:700' }, s.icon ? (s.flip ? 'Lumen' : 'Lumen') : 'Lumen'), h('small', {}, s.name));
      b.addEventListener('click', () => { const sel = store.selected(); const sc = actions.scale(); if (sel.length === 1 && sel[0].type === 'text') { actions.updateSel(el => { Object.assign(el, { stroke: null, shadow: null, bg: null, curve: 0, upper: false, ls: 0 }); Object.assign(el, deepClone(s.props(sc))); }); } else { const el = actions.addText('heading', { text: 'Lumen & Oak', w: Math.min(P().page.w * .8, 900 * sc), ...s.props(sc) }); } });
      styles.append(b);
    });
    const el = mk('text', 'Text',
      h('div', { class: 'st-addtexts' }, mkBtn('Add a heading', 'st-at-h', () => actions.addText('heading')), mkBtn('Add a subheading', 'st-at-s', () => actions.addText('sub')), mkBtn('Add body text', 'st-at-b', () => actions.addText('body'))),
      h('h3', { class: 'st-sec-h' }, 'Font pairings'), pairChips, pairs, h('h3', { class: 'st-sec-h' }, 'Text styles'), h('p', { class: 'st-hint' }, 'Select text first to restyle it, or tap a style to add new text.'), styles);
    hooks.text = async () => { await loadData(); drawPairs(); };
    P_.text = { el };
  }

  // ======================= Elements =======================
  {
    let term = '', icat = 'all', gcat = 'all', iconLimit = 90;
    const search = h('input', { class: 'st-input', type: 'search', placeholder: 'Search shapes, icons and graphics', 'aria-label': 'Search shapes, icons and graphics', autocomplete: 'off' });
    const body = h('div', { class: 'st-el-body' });
    const shapeGrid = () => h('div', { class: 'st-shapegrid' }, SHAPES.map(([k, label, d]) => { const line = k === 'line'; const b = h('button', { type: 'button', class: 'st-shape', 'aria-label': 'Add ' + label.toLowerCase(), title: label, html: `<svg viewBox="0 0 100 100" aria-hidden="true">${line ? `<path d="${d}" fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round"/>` : `<path d="${d}" fill="currentColor" fill-rule="evenodd"/>`}</svg>` }); b.addEventListener('click', () => { actions.addShape(k); }); return b; }));
    const qrBox = () => { const t = textInput({ label: 'QR code content', value: 'https://', placeholder: 'Web address, email or text', hideLabel: true }); const add = btn({ icon: 'qr', label: 'Add QR code', text: 'Add QR code', cls: 'st-btn-bordered st-btn-wide', onClick: () => { const v = t.input.value.trim(); if (!v || v === 'https://') { overlays.toast('Type the address or text the QR code should open.'); t.input.focus(); return; } actions.addQR(v); } }); return h('div', { class: 'st-qrbox' }, t.el, add); };
    const solidList = () => { const S = (dataSolids && dataSolids.SOLIDS) || {}; return Object.entries(S).map(([id, v]) => ({ id, ...v })); };
    const addSolid = s => { const side = Math.min(P().page.w, P().page.h) * 0.3, r = (s.vb[3] / s.vb[2]) || 1, fr = s.cat === 'frame'; const w = fr ? Math.min(P().page.w, P().page.h) * 0.7 : (r > 1 ? side / r : side), hh = w * r; actions.add(newEl('icon', { icon: 'solid:' + s.id, w, h: hh, fill: fr ? '#1B2342' : (actions.brand().palette.accent || '#4558E8'), stroke: null, name: s.name })); };
    let scat = 'all';
    const stickerList = () => Object.entries((dataSt && dataSt.STICKER_ART) || {}).map(([id, v]) => ({ id, ...v }));
    const stickerUrl = s => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${s.vb.join(' ')}" width="${s.vb[2] * 4}" height="${s.vb[3] * 4}">${s.svg}</svg>`);
    const addSticker = s => { const side = Math.min(P().page.w, P().page.h) * 0.3; actions.add(newEl('image', { src: stickerUrl(s), w: side, h: side * s.vb[3] / s.vb[2], fit: 'contain', name: s.name })); };
    const stickerBtn = s => { const b = h('button', { type: 'button', class: 'st-gbtn st-gart', 'aria-label': 'Add sticker ' + s.name, title: s.name, html: `<svg viewBox="${s.vb.join(' ')}" class="st-gicon" aria-hidden="true">${s.svg}</svg>` }); b.addEventListener('click', () => addSticker(s)); return b; };
    function draw() {
      const ICONS = (dataIcons && dataIcons.ICONS) || {}, META = (dataIcons && dataIcons.ICON_META) || {}, ICATS = (dataIcons && dataIcons.ICON_CATS) || {}, GCATS = (dataSolids && dataSolids.SOLID_CATS) || {};
      const q = term.trim().toLowerCase(); const frag = [];
      const iconBtn = id => { const b = h('button', { type: 'button', class: 'st-gbtn', 'aria-label': 'Add icon ' + id.replace(/-/g, ' '), title: id.replace(/-/g, ' '), html: iconSvg(id, ICONS) }); b.addEventListener('click', () => actions.addIcon(id)); return b; };
      const solidBtn = s => { const b = h('button', { type: 'button', class: 'st-gbtn st-gsolid', 'aria-label': 'Add graphic ' + s.name, title: s.name, html: `<svg viewBox="${s.vb.join(' ')}" class="st-gicon" aria-hidden="true"><path d="${s.d}" fill="currentColor" fill-rule="evenodd"/></svg>` }); b.addEventListener('click', () => addSolid(s)); return b; };
      const chipRow = (cats, cur, onPick, label) => { const row = h('div', { class: 'st-chips', role: 'group', 'aria-label': label }); [['all', 'All'], ...Object.entries(cats)].forEach(([id, l]) => { const b = h('button', { type: 'button', class: 'st-chip', 'aria-pressed': String(id === cur) }, l); b.addEventListener('click', () => onPick(id)); row.append(b); }); return row; };
      if (q) {
        const sh = SHAPES.filter(s => s[1].toLowerCase().includes(q)); if (sh.length) frag.push(h('h3', { class: 'st-sec-h' }, 'Shapes'), h('div', { class: 'st-shapegrid' }, sh.map(([k, label, d]) => { const b = h('button', { type: 'button', class: 'st-shape', 'aria-label': 'Add ' + label.toLowerCase(), title: label, html: `<svg viewBox="0 0 100 100" aria-hidden="true"><path d="${d}" ${k === 'line' ? 'fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round"' : 'fill="currentColor" fill-rule="evenodd"'}/></svg>` }); b.addEventListener('click', () => actions.addShape(k)); return b; })));
        const ic2 = Object.keys(ICONS).filter(id => id.replace(/-/g, ' ').includes(q) || ((ICATS[(META[id] || {}).cat] || '').toLowerCase().includes(q))).slice(0, 120);
        const gs = solidList().filter(s => (s.name + ' ' + (s.tags || []).join(' ') + ' ' + (GCATS[s.cat] || '')).toLowerCase().includes(q)).slice(0, 80);
        if (gs.length) frag.push(h('h3', { class: 'st-sec-h' }, 'Graphics'), h('div', { class: 'st-gridbtns' }, gs.map(solidBtn)));
        const sts = stickerList().filter(s => (s.name + ' ' + (s.tags || []).join(' ')).toLowerCase().includes(q)).slice(0, 40);
        if (sts.length) frag.push(h('h3', { class: 'st-sec-h' }, 'Stickers'), h('div', { class: 'st-gridbtns' }, sts.map(stickerBtn)));
        if (ic2.length) frag.push(h('h3', { class: 'st-sec-h' }, 'Icons'), h('div', { class: 'st-gridbtns' }, ic2.map(iconBtn)));
        if (!sh.length && !ic2.length && !gs.length && !sts.length) frag.push(h('p', { class: 'st-empty' }, `Nothing matches "${term}". Try a simple word such as leaf, coffee, arrow or frame.`));
      } else {
        frag.push(h('h3', { class: 'st-sec-h' }, 'Shapes and lines'), shapeGrid());
        const sol = solidList(), frames = sol.filter(s => s.cat === 'frame' || s.cat === 'ornament' || s.cat === 'divider');
        if (frames.length) frag.push(h('h3', { class: 'st-sec-h' }, 'Frames, corners and dividers'), h('div', { class: 'st-gridbtns st-gridwide' }, frames.map(solidBtn)));
        const others = sol.filter(s => !['frame', 'ornament', 'divider'].includes(s.cat));
        if (others.length) { const gc = Object.fromEntries(Object.entries(GCATS).filter(([k]) => !['frame', 'ornament', 'divider'].includes(k))); const list = others.filter(s => gcat === 'all' || s.cat === gcat); frag.push(h('h3', { class: 'st-sec-h' }, 'Graphics'), chipRow(gc, gcat, id => { gcat = id; draw(); }, 'Graphic categories'), h('div', { class: 'st-gridbtns' }, list.map(solidBtn))); }
        const stl = stickerList(); if (stl.length) frag.push(h('h3', { class: 'st-sec-h' }, 'Stickers'), chipRow((dataSt && dataSt.STICKER_CATS) || {}, scat, id => { scat = id; draw(); }, 'Sticker categories'), h('div', { class: 'st-gridbtns' }, stl.filter(s => scat === 'all' || s.cat === scat).map(stickerBtn)));
        const ids = Object.keys(ICONS).filter(id => icat === 'all' || (META[id] || {}).cat === icat);
        if (ids.length) { frag.push(h('h3', { class: 'st-sec-h' }, 'Icons'), chipRow(ICATS, icat, id => { icat = id; iconLimit = 90; draw(); }, 'Icon categories'), h('div', { class: 'st-gridbtns' }, ids.slice(0, iconLimit).map(iconBtn)));
          if (ids.length > iconLimit) { const more = btn({ label: 'Show more icons', text: `Show more icons (${ids.length - iconLimit} left)`, cls: 'st-btn-bordered st-btn-wide', onClick: () => { iconLimit += 120; draw(); } }); frag.push(more); } }
        frag.push(h('h3', { class: 'st-sec-h' }, 'QR code'), qrBox());
      }
      const keepScroll = body.parentNode ? body.parentNode.scrollTop : 0;
      body.replaceChildren(...frag.filter(Boolean)); if (body.parentNode) body.parentNode.scrollTop = keepScroll;
    }
    search.addEventListener('input', debounce(() => { term = search.value; draw(); }, 140));
    const el = mk('elements', 'Elements', h('div', { class: 'st-search' }, ic('search'), search), body);
    hooks.elements = async () => { await loadData(); draw(); };
    P_.elements = { el };
  }

  // ======================= Uploads =======================
  {
    const grid = h('div', { class: 'st-upgrid' });
    const input = h('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp,image/svg+xml,image/gif', multiple: true, class: 'st-file', 'aria-label': 'Choose images to upload', tabindex: '-1' });
    const drop = h('button', { type: 'button', class: 'st-drop' }, ic('upload'), h('strong', {}, 'Upload images'), h('span', {}, 'Choose files, drag them onto the page, or paste with Ctrl+V'));
    drop.addEventListener('click', () => input.click());
    input.addEventListener('change', async () => { await actions.addFiles(input.files); input.value = ''; draw(); });
    ['dragenter', 'dragover'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.add('over'); }));
    ['dragleave', 'drop'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.remove('over'); }));
    drop.addEventListener('drop', async e => { if (e.dataTransfer && e.dataTransfer.files.length) { await actions.addFiles(e.dataTransfer.files); draw(); } });
    function draw() {
      grid.replaceChildren(...(actions.uploads.length ? actions.uploads.map(u => { const b = h('button', { type: 'button', class: 'st-up', 'aria-label': `Add ${u.name} to the page`, title: u.name }, h('img', { src: u.src, alt: '', draggable: 'false' })); b.addEventListener('click', () => actions.addImage(u.src, u.w, u.h, { name: u.name.replace(/\.[^.]+$/, '').slice(0, 30) })); return b; }) : [h('p', { class: 'st-empty' }, 'Images you upload in this session appear here so you can reuse them.')]));
    }
    const el = mk('images', 'Uploads', drop, input, h('p', { class: 'st-hint' }, 'PNG, JPG, WebP and SVG up to 15 MB. Your images stay in your browser and are not uploaded to a server.'), h('h3', { class: 'st-sec-h' }, 'This session'), grid);
    hooks.images = draw; P_.images = { el, refresh: draw };
  }

  // ======================= Background =======================
  {
    const body = h('div', { class: 'st-bg-body' });
    const input = h('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp,image/svg+xml', class: 'st-file', 'aria-label': 'Choose a background image', tabindex: '-1' });
    input.addEventListener('change', async () => { const f = input.files[0]; input.value = ''; if (!f) return; const r = await actions.readImage(f); if (r) { actions.setBackground({ image: r.src, fit: 'cover', dim: 0 }); draw(); } });
    const bgIs = () => P().bg;
    let gcatBg = 'all', pcatBg = 'all';
    const patternSvg = (id, w, hh) => {
      const m = dataPat; if (!m || !m.PATTERNS || !m.PATTERNS[id]) return null; const p = m.PATTERNS[id], c = Object.assign({}, p.defaultColors), k = Math.max(1, Math.min(w, hh) / 700);
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${hh}" width="${w}" height="${hh}"><defs><pattern id="p" width="${p.tile.w}" height="${p.tile.h}" patternUnits="userSpaceOnUse" patternTransform="scale(${k})">${m.patternInner(id, c)}</pattern></defs><rect width="${w}" height="${hh}" fill="${c.bg}"/><rect width="${w}" height="${hh}" fill="url(#p)"/></svg>`;
    };
    const applyPattern = id => { const pg = P().page, s = patternSvg(id, pg.w, pg.h); if (!s) return; actions.setBackground({ image: 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s), fit: 'cover', dim: 0, pattern: id }); };
    const chipsRow = (cats, cur, pick, label) => h('div', { class: 'st-chips', role: 'group', 'aria-label': label }, [['all', 'All'], ...Object.entries(cats)].map(([id, l]) => { const b = h('button', { type: 'button', class: 'st-chip', 'aria-pressed': String(id === cur) }, l); b.addEventListener('click', () => pick(id)); return b; }));
    function draw() {
      if (body.contains(body.getRootNode().activeElement) && body.getRootNode().activeElement.type === 'range') return;
      const bg = bgIs(); const frag = [];
      const cur = typeof bg === 'string' ? bg : null;
      const custom = btn({ icon: 'droplet', label: 'Custom color', text: 'Custom color', cls: 'st-btn-bordered st-btn-wide', onClick: (e, b) => colors.open(b, { value: typeof bg === 'string' || isGrad(bg) ? bg : '#ffffff', gradient: true, none: cfg.tool === 'logo' || cfg.tool === 'sticker' || !!cfg.transparentBg, label: 'Page background', onLive: v => store.live(p => { p.bg = deepClone(v); }), onCommit: v => { store.live(p => { p.bg = deepClone(v); }); store.commit(); setTimeout(draw, 0); } }) });
      frag.push(h('h3', { class: 'st-sec-h' }, 'Solid color'), h('div', { class: 'st-swgrid st-swbig' }, [...new Set([...actions.brandColors(), ...QUICK_COLORS])].map(c => swatchBtn(c, v => { actions.setBackground(v); draw(); }, cur))), custom);
      const sets = P_.palSets(); if (sets.length) { frag.push(h('h3', { class: 'st-sec-h' }, 'Palettes')); for (const s of sets.slice(0, 12)) frag.push(h('div', { class: 'st-palrow' }, h('span', { class: 'st-lab' }, s.name), h('div', { class: 'st-swgrid' }, s.colors.map(c => swatchBtn(c, v => { actions.setBackground(v); draw(); }, cur))))); }
      const GR = (dataPal && dataPal.GRADIENTS) ? Object.values(dataPal.GRADIENTS) : GRADIENT_PRESETS.map((g, i) => ({ id: 'g' + i, name: 'Gradient ' + (i + 1), cat: 'all', paint: g }));
      const GC = (dataPal && dataPal.GRADIENT_CATS) || {};
      frag.push(h('h3', { class: 'st-sec-h' }, 'Gradients'), Object.keys(GC).length ? chipsRow(GC, gcatBg, id => { gcatBg = id; draw(); }, 'Gradient styles') : null,
        h('div', { class: 'st-gpresets st-gbig' }, GR.filter(g => gcatBg === 'all' || g.cat === gcatBg).map(g => { const b = h('button', { type: 'button', class: 'st-gp', 'aria-label': `${g.name} gradient background`, title: g.name, style: `background:${paintCss(g.paint)}` }); b.addEventListener('click', () => { actions.setBackground(deepClone(g.paint)); draw(); }); return b; })));
      const PT = (dataPat && dataPat.PATTERNS) || {};
      if (Object.keys(PT).length) {
        const PC = dataPat.PATTERN_CATS || {};
        frag.push(h('h3', { class: 'st-sec-h' }, 'Patterns'), chipsRow(PC, pcatBg, id => { pcatBg = id; draw(); }, 'Pattern styles'),
          h('div', { class: 'st-patgrid' }, Object.entries(PT).filter(([, p]) => pcatBg === 'all' || p.cat === pcatBg).map(([id, p]) => {
            const c = p.defaultColors, b = h('button', { type: 'button', class: 'st-pat', 'aria-label': `${p.name} pattern background`, title: p.name, html: `<svg viewBox="0 0 64 64" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><pattern id="pp" width="${p.tile.w}" height="${p.tile.h}" patternUnits="userSpaceOnUse" patternTransform="scale(${Math.max(.6, 40 / Math.max(p.tile.w, p.tile.h) / 1.6)})">${dataPat.patternInner(id, c)}</pattern></defs><rect width="64" height="64" fill="${c.bg}"/><rect width="64" height="64" fill="url(#pp)"/></svg>` });
            b.addEventListener('click', () => { applyPattern(id); draw(); }); return b; })));
      }
      frag.push(h('h3', { class: 'st-sec-h' }, 'Image'), btn({ icon: 'image', label: 'Upload a background image', text: 'Upload an image', cls: 'st-btn-bordered st-btn-wide', onClick: () => input.click() }));
      if (bg && bg.image) {
        const dim = slider({ label: 'Darken for readability', min: 0, max: 0.85, step: 0.01, value: bg.dim || 0, onInput: v => store.update(p => { p.bg = { ...p.bg, dim: v }; }, { coalesce: 'bgdim' }), fmt: v => Math.round(v * 100) + '%' });
        frag.push(dim.el, btn({ icon: 'trash', label: bg.pattern ? 'Remove pattern' : 'Remove background image', text: bg.pattern ? 'Remove pattern' : 'Remove image', cls: 'st-btn-bordered st-btn-wide', onClick: () => { actions.setBackground('#ffffff'); draw(); } }));
      }
      if (cfg.tool === 'logo' || cfg.tool === 'sticker' || cfg.transparentBg) frag.push(h('h3', { class: 'st-sec-h' }, 'Transparent'), btn({ icon: 'box', label: 'Make the page background transparent', text: 'No background', cls: 'st-btn-bordered st-btn-wide', pressed: bg === null, onClick: () => { actions.setBackground(null); draw(); } }), h('p', { class: 'st-hint' }, 'Transparent backgrounds download as PNG with see-through edges.'));
      body.replaceChildren(...frag.filter(Boolean));
    }
    const el = mk('background', 'Background', body, input);
    hooks.background = async () => { await loadData(); draw(); }; store.on('change', d => { if (!el.hidden && d && d.kind !== 'live') draw(); });
    P_.background = { el };
  }

  // ======================= Layers =======================
  {
    const list = h('ul', { class: 'st-layerlist', 'aria-label': 'Layers, top layer first' });
    const empty = h('p', { class: 'st-empty' }, 'No layers yet. Add text, shapes or images and they appear here, top layer first.');
    const TYPEICON = { text: 'text', shape: 'elements', icon: 'star', image: 'image', qr: 'qr', group: 'layers' };
    let dragId = null;
    function draw() {
      if (list.contains(list.getRootNode().activeElement) && list.getRootNode().activeElement.matches('input')) return;
      const els = P().els; const sel = new Set(store.selection());
      const rows = [...els].reverse().map((e, vi) => {
        const row = h('li', { class: 'st-layer-row' + (sel.has(e.id) ? ' on' : '') + (e.hidden ? ' dim' : ''), draggable: 'true', 'data-id': e.id });
        const name = h('button', { type: 'button', class: 'st-layer-name', 'aria-pressed': String(sel.has(e.id)), 'aria-label': `${e.name || describeEl(e)}, layer ${els.length - vi} of ${els.length}${e.locked ? ', locked' : ''}${e.hidden ? ', hidden' : ''}` }, h('span', { class: 'st-layer-ic' }, ic(TYPEICON[e.type] || 'box')), h('span', { class: 'st-layer-t' }, e.type === 'text' ? (e.text || e.name || 'Text').replace(/\s+/g, ' ').slice(0, 40) : (e.name || describeEl(e))));
        name.addEventListener('click', ev => { if (ev.shiftKey || ev.ctrlKey || ev.metaKey) store.toggle(e.id); else store.select([e.id]); });
        name.addEventListener('dblclick', () => { const inp = h('input', { class: 'st-input st-layer-edit', value: e.name || '', 'aria-label': 'Layer name' }); name.replaceWith(inp); inp.focus(); inp.select(); const fin = ok => { if (ok && inp.value.trim()) actions.rename(e.id, inp.value.trim()); draw(); }; inp.addEventListener('blur', () => fin(true)); inp.addEventListener('keydown', k => { k.stopPropagation(); if (k.key === 'Enter') fin(true); if (k.key === 'Escape') fin(false); }); });
        name.addEventListener('keydown', k => { if (k.altKey && (k.key === 'ArrowUp' || k.key === 'ArrowDown')) { k.preventDefault(); const idx = P().els.findIndex(x => x.id === e.id); actions.moveTo(e.id, idx + (k.key === 'ArrowUp' ? 1 : -1)); setTimeout(() => { const n = list.querySelector(`[data-id="${e.id}"] .st-layer-name`); if (n) n.focus(); }, 30); } });
        const mv = (dir, label, icn) => { const b = btn({ icon: icn, label: `${label}: ${e.name || describeEl(e)}`, title: label, cls: 'st-btn-quiet st-layer-mv', onClick: () => { const idx = P().els.findIndex(x => x.id === e.id); actions.moveTo(e.id, idx + dir); } }); return b; };
        row.append(h('span', { class: 'st-grip', 'aria-hidden': 'true' }, ic('grip')), name, mv(1, 'Move up', 'chevU'), mv(-1, 'Move down', 'chevD'),
          btn({ icon: e.hidden ? 'eyeoff' : 'eye', label: (e.hidden ? 'Show ' : 'Hide ') + (e.name || describeEl(e)), title: e.hidden ? 'Show' : 'Hide', cls: 'st-btn-quiet', onClick: () => actions.toggleHide([e.id]) }),
          btn({ icon: e.locked ? 'lock' : 'unlock', label: (e.locked ? 'Unlock ' : 'Lock ') + (e.name || describeEl(e)), title: e.locked ? 'Unlock' : 'Lock', cls: 'st-btn-quiet' + (e.locked ? ' st-on' : ''), onClick: () => actions.toggleLock([e.id]) }));
        row.addEventListener('dragstart', ev => { dragId = e.id; ev.dataTransfer.effectAllowed = 'move'; try { ev.dataTransfer.setData('text/plain', e.id); } catch (er) { /* ignore */ } row.classList.add('drag'); });
        row.addEventListener('dragend', () => { dragId = null; row.classList.remove('drag'); list.querySelectorAll('.over-t,.over-b').forEach(x => x.classList.remove('over-t', 'over-b')); });
        row.addEventListener('dragover', ev => { if (!dragId || dragId === e.id) return; ev.preventDefault(); const r = row.getBoundingClientRect(), top = ev.clientY < r.top + r.height / 2; list.querySelectorAll('.over-t,.over-b').forEach(x => x.classList.remove('over-t', 'over-b')); row.classList.add(top ? 'over-t' : 'over-b'); });
        row.addEventListener('drop', ev => { ev.preventDefault(); if (!dragId || dragId === e.id) return; const r = row.getBoundingClientRect(), top = ev.clientY < r.top + r.height / 2; const cur = P().els, ti = cur.findIndex(x => x.id === e.id), fi = cur.findIndex(x => x.id === dragId); let to = top ? ti + 1 : ti; if (fi < to) to--; actions.moveTo(dragId, to); dragId = null; });
        return row;
      });
      list.replaceChildren(...rows); empty.hidden = rows.length > 0;
    }
    const el = mk('layers', 'Layers', empty, list);
    const rd = (() => { let q = false; return () => { if (q || el.hidden) return; q = true; requestAnimationFrame(() => { q = false; draw(); }); }; })();
    store.on('change', d => { if (!d || d.kind !== 'live') rd(); }); store.on('selection', rd);
    hooks.layers = draw; P_.layers = { el };
  }

  const defs = { templates: ['Templates', 'templates'], text: ['Text', 'text'], elements: ['Elements', 'elements'], images: ['Uploads', 'upload'], background: ['Background', 'background'], layers: ['Layers', 'layers'] };
  return { panels: P_, hooks, defs, loadData };
}
