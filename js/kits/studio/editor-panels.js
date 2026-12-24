// Design Studio editor: the left-hand panels (Templates, Text, Elements, Uploads, Background, Layers).
import { linkOption } from '../../linkload.js';
import { renderSVG } from './render.js';
import { newEl } from './model.js';
import { fontInfo, fontCss, previewFont } from './fonts.js';
import { h, ic, clamp, debounce, esc, paintCss, isGrad, fingerprint, deepClone, GRADIENT_PRESETS, QUICK_COLORS } from './editor-util.js';
import { btn, segmented, slider, switchRow, textInput } from './editor-ui.js';
import { swatchBtn } from './editor-colors.js';
import { describeEl } from './editor-canvas.js';
import { stylesFor, STYLE_GROUPS, applyStyle, previewEl, TEXT_LAYOUT_STYLES } from './editor-styles.js';

const safe = f => f().catch(() => null);
const SHAPES = [
  ['rect', 'Square', 'M12 16h76v68H12z'], ['rect-round', 'Rounded square', 'M28 16h44a16 16 0 0 1 16 16v36a16 16 0 0 1-16 16H28a16 16 0 0 1-16-16V32a16 16 0 0 1 16-16z'], ['ellipse', 'Circle', 'M50 10a40 40 0 1 0 .01 0z'],
  ['triangle', 'Triangle', 'M50 12 92 86H8z'], ['star', 'Star', 'm50 8 12.4 28 30.6 3-23 20.4 6.8 30L50 74.6 23.2 89.4l6.8-30-23-20.4 30.6-3z'], ['polygon', 'Hexagon', 'M50 8l36 21v42L50 92 14 71V29z'],
  ['heart', 'Heart', 'M50 88C20 66 10 48 10 34a21 21 0 0 1 40-9 21 21 0 0 1 40 9c0 14-10 32-40 54z'], ['arrow', 'Arrow', 'M8 38h50V16l34 34-34 34V62H8z'], ['ring', 'Ring', 'M50 8a42 42 0 1 0 .01 0zM50 28a22 22 0 1 1-.01 0z'], ['line', 'Line', 'M8 50h84'],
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
    if (!dataSolids) dataSolids = await safe(() => import('./data/shapes-all.js')) || {};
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
    const styles = h('div', { class: 'st-styles-wrap' });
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
    const styleCard = (p, face, onPick) => { face.setAttribute('aria-hidden', 'true'); const b = h('button', { type: 'button', class: 'st-style', 'aria-label': 'Text style ' + p.name }, face, h('small', {}, p.name)); b.addEventListener('click', onPick); return b; };
    const pickTextStyle = fn => { const sel = store.selected(), sc = actions.scale(); if (sel.length === 1 && sel[0].type === 'text') actions.updateSel(el => fn(el, sc)); else { actions.addText('heading', { text: 'Lumen & Oak', w: Math.min(P().page.w * .8, 900 * sc) }); actions.updateSel(el => fn(el, sc)); } };
    for (const g of STYLE_GROUPS) {
      const items = stylesFor('text').filter(p => p.group === g); if (!items.length) continue;
      styles.append(h('h4', { class: 'st-sty-gh' }, g), h('div', { class: 'st-styles st-styles-grid' }, items.map(p => styleCard(p, previewEl(p, 'text'), () => pickTextStyle(el => applyStyle(el, p, actions.scale()))))));
    }
    styles.append(h('h4', { class: 'st-sty-gh' }, 'Shape of the text'), h('div', { class: 'st-styles st-styles-grid' }, TEXT_LAYOUT_STYLES.map(p => styleCard(p, h('span', { class: 'st-sty-face st-sty-text is-light' }, h('span', { class: 'st-sty-t', style: p.css + ';font-family:' + fontCss('montserrat') + ';font-weight:700' }, 'Lumen')), () => pickTextStyle((el, sc) => { Object.assign(el, { stroke: null, shadow: null, bg: null, curve: 0, upper: false, ls: 0 }); Object.assign(el, deepClone(p.props(sc))); })))));
    const el = mk('text', 'Text',
      h('div', { class: 'st-addtexts' }, mkBtn('Add a heading', 'st-at-h', () => actions.addText('heading')), mkBtn('Add a subheading', 'st-at-s', () => actions.addText('sub')), mkBtn('Add body text', 'st-at-b', () => actions.addText('body'))),
      h('h3', { class: 'st-sec-h' }, 'Font pairings'), pairChips, pairs, h('h3', { class: 'st-sec-h' }, 'Text styles'), h('p', { class: 'st-hint' }, 'Select text first to restyle it, or tap a style to add new text.'), styles);
    hooks.text = async () => { await loadData(); drawPairs(); };
    P_.text = { el };
  }

  // ======================= Elements =======================
  {
    const GROUPS = [['all', 'All'], ['shapes', 'Shapes'], ['frames', 'Frames'], ['badges', 'Badges and ribbons'], ['arrows', 'Arrows'], ['dividers', 'Dividers and corners'], ['graphics', 'Graphics'], ['stickers', 'Stickers'], ['icons', 'Icons'], ['qr', 'QR code']];
    const SOLID_GROUP = { frame: 'frames', burst: 'badges', banner: 'badges', arrow: 'arrows', ornament: 'dividers', divider: 'dividers' };
    const ISKEY = 'es-studio:icon-style';
    const loadIS = () => { try { const v = JSON.parse(localStorage.getItem(ISKEY) || '{}'); return { w: clamp(+v.w || 2, 0.75, 3.5), color: typeof v.color === 'string' ? v.color : null, mode: ['line', 'soft', 'solid'].includes(v.mode) ? v.mode : 'line' }; } catch (e) { return { w: 2, color: null, mode: 'line' }; } };
    const saveIS = () => { try { localStorage.setItem(ISKEY, JSON.stringify(IS)); } catch (e) { /* storage may be blocked */ } };
    const IS = loadIS();
    let term = '', group = 'all', icat = 'all', gcat = 'all', scat = 'all';
    const search = h('input', { class: 'st-input', type: 'search', placeholder: 'Search icons and shapes', 'aria-label': 'Search shapes, icons and graphics', autocomplete: 'off' });
    const groupChips = h('div', { class: 'st-chips st-chips-scroll', role: 'group', 'aria-label': 'Element groups' });
    const body = h('div', { class: 'st-el-body' });
    let io = null;

    // ---- small builders ----
    const vb = (inner, cls = 'st-gicon') => `<svg viewBox="0 0 100 100" class="${cls}" aria-hidden="true">${inner}</svg>`;
    const seeAll = (id, label) => h('div', { class: 'st-sec-row' }, h('h3', { class: 'st-sec-h' }, label), btn({ text: 'See all', label: 'See all ' + label.toLowerCase(), cls: 'st-btn-link', onClick: () => setGroup(id) }));
    const secHead = (label, n) => h('h3', { class: 'st-sec-h' }, label, n != null ? h('span', { class: 'st-sec-n' }, n.toLocaleString('en-US')) : null);
    const chipRow = (cats, cur, onPick, label) => { const row = h('div', { class: 'st-chips st-chips-scroll', role: 'group', 'aria-label': label }); [['all', 'All'], ...Object.entries(cats)].forEach(([id, l]) => { const b = h('button', { type: 'button', class: 'st-chip', 'aria-pressed': String(id === cur) }, l); b.addEventListener('click', () => onPick(id)); row.append(b); }); return row; };

    // ---- plain shapes and lines ----
    const shapeBtn = ([k, label, d]) => { const line = k === 'line'; const b = h('button', { type: 'button', class: 'st-shape', 'aria-label': 'Add ' + label.toLowerCase(), title: label, html: vb(`<path d="${d}" ${line ? 'fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round"' : 'fill="currentColor" fill-rule="evenodd"'}/>`, '') }); b.addEventListener('click', () => actions.addShape(k)); return b; };
    const shapeGrid = list => h('div', { class: 'st-shapegrid' }, list.map(shapeBtn));
    const lineKinds = [
      ['Thin line', '<path d="M10 50h80" stroke-width="3"/>', 'thin'], ['Bold line', '<path d="M10 50h80" stroke-width="10"/>', 'bold'], ['Dashed line', '<path d="M8 50h84" stroke-width="6" stroke-dasharray="14 10"/>', 'dash'],
      ['Dotted line', '<path d="M10 50h80" stroke-width="8" stroke-dasharray="0.1 14"/>', 'dot'], ['Double rule', '<path d="M10 42h80M10 58h80" stroke-width="3"/>', 'double'],
    ];
    const addLine = kind => {
      const pg = P().page, sc = actions.scale(), m = Math.min(pg.w, pg.h), col = actions.inkColor(), w0 = (kind === 'bold' ? 10 : kind === 'thin' ? 2.5 : 5) * sc;
      const mk = (y, w) => newEl('shape', { kind: 'line', w: m * .45, h: Math.max(10, 8 * sc), fill: null, stroke: { color: col, w, dash: kind === 'dash' ? [w * 3, w * 2] : kind === 'dot' ? [0.01, w * 2.2] : [], cap: kind === 'dot' ? 'round' : (kind === 'dash' ? 'butt' : 'round'), join: 'round' }, x: pg.w / 2 - m * .225, y });
      const els = kind === 'double' ? [mk(pg.h / 2 - 6 * sc - 4 * sc, 2.5 * sc), mk(pg.h / 2 + 6 * sc - 4 * sc, 2.5 * sc)] : [mk(pg.h / 2 - 4 * sc, w0)];
      actions.add(els, { keepPos: true });
    };
    const lineGrid = () => h('div', { class: 'st-linegrid' }, lineKinds.map(([label, d, k]) => { const b = h('button', { type: 'button', class: 'st-shape st-linebtn', 'aria-label': 'Add ' + label.toLowerCase(), title: label, html: vb(`<g fill="none" stroke="currentColor" stroke-linecap="round">${d}</g>`, '') }); b.addEventListener('click', () => addLine(k)); return b; }));

    // ---- frames built from plain shapes (colour, outline, corners and dashes stay editable) ----
    const frameKinds = [
      ['Square frame', '<rect x="14" y="14" width="72" height="72"/>', { kind: 'rect', radius: 0 }],
      ['Rounded frame', '<rect x="14" y="14" width="72" height="72" rx="14"/>', { kind: 'rect', rr: .06 }],
      ['Circle frame', '<circle cx="50" cy="50" r="38"/>', { kind: 'ellipse', circle: true }],
      ['Hexagon frame', '<path d="M50 11l33 19v40L50 89 17 70V30z"/>', { kind: 'polygon', sides: 6, circle: true }],
      ['Dashed frame', '<rect x="14" y="14" width="72" height="72" rx="8" stroke-dasharray="9 6"/>', { kind: 'rect', rr: .03, dash: true }],
      ['Double frame', '<rect x="12" y="12" width="76" height="76"/><rect x="22" y="22" width="56" height="56" stroke-width="2.5"/>', { kind: 'rect', radius: 0, double: true }],
    ];
    const addFrame = d => {
      const pg = P().page, sc = actions.scale(), m = Math.min(pg.w, pg.h), col = actions.inkColor(), w = 6 * sc;
      const side = d.circle ? m * .8 : null, fw = side || pg.w * .88, fh = side || pg.h * .88;
      const base = { kind: d.kind, fill: null, w: fw, h: fh, x: pg.w / 2 - fw / 2, y: pg.h / 2 - fh / 2, radius: d.rr ? m * d.rr : (d.radius || 0), sides: d.sides || 5, stroke: { color: col, w, dash: d.dash ? [w * 2.2, w * 1.6] : [], cap: 'round', join: 'round' } };
      const els = [newEl('shape', base)];
      if (d.double) { const k = Math.min(pg.w, pg.h) * .035; els.push(newEl('shape', { ...base, x: base.x + k, y: base.y + k, w: fw - 2 * k, h: fh - 2 * k, stroke: { ...base.stroke, w: w * .4 } })); }
      actions.add(els, { keepPos: true });
    };
    const frameGrid = () => h('div', { class: 'st-gridbtns st-gridwide' }, frameKinds.map(([label, inner, d]) => { const b = h('button', { type: 'button', class: 'st-gbtn st-frame', 'aria-label': 'Add ' + label.toLowerCase(), title: label, html: vb(`<g fill="none" stroke="currentColor" stroke-width="6" stroke-linejoin="round">${inner}</g>`) }); b.addEventListener('click', () => addFrame(d)); return b; }));

    // ---- filled graphics ----
    const solidList = () => { const S = (dataSolids && dataSolids.SOLIDS) || {}; return Object.entries(S).map(([id, v]) => ({ id, ...v, grp: SOLID_GROUP[v.cat] || 'graphics' })); };
    const addSolid = s => { const side = Math.min(P().page.w, P().page.h) * 0.3, r = (s.vb[3] / s.vb[2]) || 1, fr = s.cat === 'frame'; const w = fr ? Math.min(P().page.w, P().page.h) * 0.7 : (r > 1 ? side / r : side), hh = w * r; actions.add(newEl('icon', { icon: 'solid:' + s.id, w, h: hh, fill: fr ? '#1B2342' : (actions.brand().palette.accent || '#4558E8'), stroke: null, name: s.name })); };
    const solidBtn = s => { const b = h('button', { type: 'button', class: 'st-gbtn st-gsolid', 'aria-label': 'Add ' + s.name.toLowerCase(), title: s.name, html: `<svg viewBox="${s.vb.join(' ')}" class="st-gicon" aria-hidden="true"><path d="${s.d}" fill="currentColor" fill-rule="evenodd"/></svg>` }); b.addEventListener('click', () => addSolid(s)); return b; };
    const solidGrid = (list, wide) => h('div', { class: 'st-gridbtns' + (wide ? ' st-gridwide' : '') }, list.map(solidBtn));

    // ---- stickers ----
    const stickerList = () => Object.entries((dataSt && dataSt.STICKER_ART) || {}).map(([id, v]) => ({ id, ...v }));
    const stickerUrl = s => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${s.vb.join(' ')}" width="${s.vb[2] * 4}" height="${s.vb[3] * 4}">${s.svg}</svg>`);
    const addSticker = s => { const side = Math.min(P().page.w, P().page.h) * 0.3; actions.add(newEl('image', { src: stickerUrl(s), w: side, h: side * s.vb[3] / s.vb[2], fit: 'contain', name: s.name })); };
    const stickerBtn = s => { const b = h('button', { type: 'button', class: 'st-gbtn st-gart', 'aria-label': 'Add sticker ' + s.name, title: s.name, html: `<svg viewBox="${s.vb.join(' ')}" class="st-gicon" aria-hidden="true">${s.svg}</svg>` }); b.addEventListener('click', () => addSticker(s)); return b; };

    // ---- QR ----
    const qrBox = () => { const t = textInput({ label: 'QR code content', value: 'https://', placeholder: 'Web address, email or text', hideLabel: true }); const add = btn({ icon: 'qr', label: 'Add QR code', text: 'Add QR code', cls: 'st-btn-bordered st-btn-wide', onClick: () => { const v = t.input.value.trim(); if (!v || v === 'https://') { overlays.toast('Type the address or text the QR code should open.'); t.input.focus(); return; } actions.addQR(v); } }); return h('div', { class: 'st-qrbox' }, t.el, add); };

    // ---- icons: search, categories, a style bar, and a grid that renders in chunks ----
    const ICONS = () => (dataIcons && dataIcons.ICONS) || {}, META = () => (dataIcons && dataIcons.ICON_META) || {}, ICATS = () => (dataIcons && dataIcons.ICON_CATS) || {};
    const iconLabel = id => id.replace(/-/g, ' ');
    const addIconStyled = id => {
      const col = IS.color || actions.iconColor(), stroke = { color: col, w: IS.w, cap: 'round', join: 'round' };
      actions.addIcon(id, { stroke, fill: IS.mode === 'line' ? null : (IS.mode === 'soft' ? col.slice(0, 7) + '33' : col.slice(0, 7)) });
    };
    const iconBtn = id => h('button', { type: 'button', class: 'st-gbtn st-gicon-b', 'aria-label': 'Add icon ' + iconLabel(id), title: iconLabel(id), 'data-icon': id, tabindex: '-1', html: `<svg class="st-gicon st-ico" viewBox="0 0 24 24" aria-hidden="true">${ICONS()[id] || ''}</svg>` });
    function searchIcons(q) {
      const I = ICONS(), M = META(), C = ICATS(), words = q.split(/\s+/).filter(Boolean), out = [];
      for (const id of Object.keys(I)) {
        const name = iconLabel(id), m = M[id] || {}, tags = (m.tags || []).join(' ').toLowerCase(), cat = (C[m.cat] || '').toLowerCase(); let score = 0, ok = true;
        for (const w of words) { let s = 0; if (name === w) s = 100; else if (name.startsWith(w)) s = 60; else if (name.split(' ').some(x => x.startsWith(w))) s = 45; else if (name.includes(w)) s = 25; else if ((m.tags || []).some(t => t.toLowerCase() === w)) s = 20; else if (tags.includes(w)) s = 10; else if (cat.includes(w)) s = 4; if (!s) { ok = false; break; } score += s; }
        if (ok) out.push([score, id]);
      }
      return out.sort((a, b) => b[0] - a[0] || a[1].localeCompare(b[1])).map(x => x[1]);
    }
    function iconList() {
      const I = ICONS(), M = META(), ids = Object.keys(I); if (icat !== 'all') return ids.filter(id => (M[id] || {}).cat === icat);
      const order = Object.keys(ICATS()); const rank = id => { const i = order.indexOf((M[id] || {}).cat); return i < 0 ? 99 : i; }; // the library opens on luxury, fashion and wellness, not on the alphabet
      return ids.map((id, i) => [rank(id), i, id]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(x => x[2]);
    }
    // grid that appends more buttons as the sentinel scrolls into view
    function chunkedGrid(ids, chunk = 96) {
      const grid = h('div', { class: 'st-gridbtns st-icongrid', role: 'group', 'aria-label': 'Icons' }); let n = 0;
      const sentinel = h('div', { class: 'st-sentinel', 'aria-hidden': 'true' });
      const more = () => { const frag = document.createDocumentFragment(); for (const id of ids.slice(n, n + chunk)) frag.append(iconBtn(id)); n += chunk; grid.append(frag); if (n >= ids.length) { sentinel.remove(); if (io) io.disconnect(); } if (!grid.querySelector('[tabindex="0"]')) { const f = grid.firstElementChild; if (f) f.tabIndex = 0; } };
      more();
      grid.addEventListener('click', e => { const b = e.target.closest('.st-gicon-b'); if (b) addIconStyled(b.dataset.icon); });
      grid.addEventListener('keydown', e => {
        if (!/^(Arrow(Left|Right|Up|Down)|Home|End)$/.test(e.key)) return; const btns = [...grid.querySelectorAll('.st-gicon-b')], i = btns.indexOf(grid.getRootNode().activeElement); if (i < 0) return;
        e.preventDefault(); const cols = getComputedStyle(grid).gridTemplateColumns.split(' ').length || 4; let t = i;
        if (e.key === 'ArrowLeft') t = i - 1; else if (e.key === 'ArrowRight') t = i + 1; else if (e.key === 'ArrowUp') t = i - cols; else if (e.key === 'ArrowDown') t = i + cols; else if (e.key === 'Home') t = 0; else t = btns.length - 1;
        while (t >= btns.length && n < ids.length) { more(); btns.push(...[...grid.querySelectorAll('.st-gicon-b')].slice(btns.length)); }
        t = clamp(t, 0, btns.length - 1); btns.forEach(b => { b.tabIndex = -1; }); btns[t].tabIndex = 0; btns[t].focus();
      });
      if (n < ids.length) { if (io) io.disconnect(); io = new IntersectionObserver(es => { if (es.some(x => x.isIntersecting)) more(); }, { root: null, rootMargin: '400px' }); io.observe(sentinel); }
      return h('div', { class: 'st-icongrid-wrap' }, grid, ids.length > n ? sentinel : null);
    }
    function styleBar() {
      const wrap = h('div', { class: 'st-iconstyle', role: 'group', 'aria-label': 'Icon style for new icons' });
      const col = h('button', { type: 'button', class: 'st-swbtn', 'aria-label': 'Icon color for new icons', title: 'Icon color', 'aria-haspopup': 'dialog' }, h('span', { class: 'st-swbtn-c' }), h('span', { class: 'st-swbtn-t' }, 'Color'));
      const paint = () => { const c = col.firstChild; c.style.background = IS.color || ''; c.classList.toggle('none', !IS.color); col.lastChild.textContent = IS.color ? 'Color' : 'Auto'; };
      col.addEventListener('click', () => colors.open(col, { value: IS.color || actions.iconColor(), label: 'Icon color', onLive: v => { IS.color = typeof v === 'string' ? v : IS.color; paint(); applyVars(); showReset(); }, onCommit: v => { IS.color = typeof v === 'string' ? v : IS.color; saveIS(); paint(); applyVars(); showReset(); } }));
      const w = slider({ label: 'Line weight', min: 0.75, max: 3.5, step: 0.25, value: IS.w, fmt: v => String(Math.round(v * 100) / 100), onInput: v => { IS.w = v; applyVars(); showReset(); }, onChange: () => saveIS() });
      const mode = segmented({ label: 'Icon style', value: IS.mode, options: [{ v: 'line', text: 'Line', label: 'Line only' }, { v: 'soft', text: 'Soft', label: 'Soft fill' }, { v: 'solid', text: 'Solid', label: 'Solid fill' }], onChange: v => { IS.mode = v; saveIS(); applyVars(); showReset(); } });
      const showReset = () => { auto.hidden = IS.w === 2 && !IS.color && IS.mode === 'line'; };
      const auto = btn({ text: 'Reset icon style', label: 'Reset icon style', cls: 'st-btn-link st-is-reset', onClick: () => { IS.w = 2; IS.color = null; IS.mode = 'line'; saveIS(); paint(); w.set(2); mode.set('line'); applyVars(); showReset(); } });
      wrap.append(h('div', { class: 'st-is-row' }, mode.el, col), w.el, auto);
      wrap.title = 'Applies to icons you add next. Select an icon on the page to change it.';
      paint(); showReset(); return wrap;
    }
    // live preview: the grid takes the chosen weight, colour and fill
    function applyVars() {
      const host = body.querySelector('.st-iconsec') || body; if (!host) return;
      const col = IS.color || '', fill = IS.mode === 'line' ? 'none' : IS.mode === 'soft' ? (IS.color || '#4558E8').slice(0, 7) + '33' : (IS.color || 'currentColor');
      host.style.setProperty('--iw', IS.w); if (col) host.style.setProperty('--ic', col); else host.style.removeProperty('--ic'); host.style.setProperty('--ifill', fill);
    }
    function iconsSection(full) {
      const sec = h('div', { class: 'st-iconsec' }); const I = ICONS(), total = Object.keys(I).length;
      if (!total) return h('p', { class: 'st-empty' }, 'Icons are loading.');
      const ids = iconList();
      sec.append(secHead('Icons', ids.length), chipRow(ICATS(), icat, id => { icat = id; draw(); }, 'Icon categories'), styleBar(), chunkedGrid(full ? ids : ids.slice(0, 24)));
      return sec;
    }

    function draw() {
      if (io) io.disconnect(); const q = term.trim().toLowerCase(); const frag = [];
      groupChips.querySelectorAll('.st-chip').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.g === group)));
      const S = solidList(), I = ICONS();
      if (q) {
        const sh = SHAPES.filter(s => s[1].toLowerCase().includes(q)); if (sh.length) frag.push(secHead('Shapes'), shapeGrid(sh));
        if (/frame|border|square|circle|hex|dash|double|round/.test(q)) frag.push(secHead('Frames'), frameGrid());
        const gs = S.filter(s => (s.name + ' ' + (s.tags || []).join(' ') + ' ' + ((dataSolids && dataSolids.SOLID_CATS || {})[s.cat] || '')).toLowerCase().includes(q)).slice(0, 80); if (gs.length) frag.push(secHead('Graphics', gs.length), solidGrid(gs));
        const sts = stickerList().filter(s => (s.name + ' ' + (s.tags || []).join(' ')).toLowerCase().includes(q)).slice(0, 40); if (sts.length) frag.push(secHead('Stickers'), h('div', { class: 'st-gridbtns' }, sts.map(stickerBtn)));
        const ids = searchIcons(q); if (ids.length) frag.push(h('div', { class: 'st-iconsec' }, secHead('Icons', ids.length), chunkedGrid(ids)));
        if (!frag.length) frag.push(h('p', { class: 'st-empty' }, `Nothing matches "${term}". Try a simple word such as leaf, coffee, arrow or frame.`));
      } else if (group === 'all') {
        frag.push(h('h3', { class: 'st-sec-h' }, 'Shapes and lines'), shapeGrid(SHAPES), lineGrid());
        const fr = S.filter(s => s.grp === 'frames').slice(0, 6); frag.push(seeAll('frames', 'Frames'), frameGrid(), fr.length ? solidGrid(fr, true) : null);
        for (const [g, label, n, wide] of [['badges', 'Badges and ribbons', 8, false], ['arrows', 'Arrows', 8, false], ['dividers', 'Dividers and corners', 6, true]]) { const l = S.filter(s => s.grp === g).slice(0, n); if (l.length) frag.push(seeAll(g, label), solidGrid(l, wide)); }
        if (Object.keys(I).length) frag.push(seeAll('icons', 'Icons'), chunkedGrid(featuredIcons().length ? featuredIcons() : Object.keys(I).slice(0, 24)));
        const stl = stickerList(); if (stl.length) frag.push(seeAll('stickers', 'Stickers'), h('div', { class: 'st-gridbtns' }, stl.slice(0, 8).map(stickerBtn)));
      } else if (group === 'shapes') {
        frag.push(h('h3', { class: 'st-sec-h' }, 'Shapes'), shapeGrid(SHAPES), h('h3', { class: 'st-sec-h' }, 'Lines'), lineGrid());
        const l = S.filter(s => s.grp === 'graphics' && s.cat === 'geometric'); if (l.length) frag.push(h('h3', { class: 'st-sec-h' }, 'Geometric marks'), solidGrid(l));
      } else if (group === 'frames') {
        frag.push(secHead('Frames from shapes'), h('p', { class: 'st-hint st-hint-top' }, 'Plain outlines you can recolor, thicken, round or dash.'), frameGrid(), secHead('Decorative frames', S.filter(s => s.grp === 'frames').length), solidGrid(S.filter(s => s.grp === 'frames'), true));
      } else if (['badges', 'arrows', 'dividers'].includes(group)) {
        const l = S.filter(s => s.grp === group); const lab = GROUPS.find(g => g[0] === group)[1];
        if (group === 'dividers') { frag.push(secHead('Dividers', l.filter(s => s.cat === 'divider').length), solidGrid(l.filter(s => s.cat === 'divider'), true), secHead('Corner ornaments', l.filter(s => s.cat === 'ornament').length), solidGrid(l.filter(s => s.cat === 'ornament'))); }
        else frag.push(secHead(lab, l.length), solidGrid(l, false));
      } else if (group === 'graphics') {
        const gc = Object.fromEntries(Object.entries((dataSolids && dataSolids.SOLID_CATS) || {}).filter(([k]) => !SOLID_GROUP[k])); const l = S.filter(s => s.grp === 'graphics' && (gcat === 'all' || s.cat === gcat));
        frag.push(secHead('Graphics', l.length), chipRow(gc, gcat, id => { gcat = id; draw(); }, 'Graphic categories'), solidGrid(l));
      } else if (group === 'stickers') {
        frag.push(secHead('Stickers'), chipRow((dataSt && dataSt.STICKER_CATS) || {}, scat, id => { scat = id; draw(); }, 'Sticker categories'), h('div', { class: 'st-gridbtns' }, stickerList().filter(s => scat === 'all' || s.cat === scat).map(stickerBtn)));
      } else if (group === 'icons') {
        frag.push(iconsSection(true));
      } else if (group === 'qr') {
        frag.push(secHead('QR code'), qrBox());
      }
      const scroller = body.parentNode, keep = scroller ? scroller.scrollTop : 0;
      body.replaceChildren(...frag.filter(Boolean)); if (scroller) scroller.scrollTop = keep; applyVars();
    }
    // a hand-picked first look for the overview (luxury, retail, food, wellness, home, tech)
    const FEATURED = 'gem crown sparkles key-round flower-2 wine coffee scissors camera house shopping-bag heart star leaf feather award gift utensils sprout rocket palette watch sun moon'.split(' ');
    const featuredIcons = () => FEATURED.filter(id => ICONS()[id]);
    function setGroup(id) { group = id; term = ''; search.value = ''; draw(); const sc = body.parentNode; if (sc) sc.scrollTop = 0; }
    GROUPS.forEach(([id, label]) => { const b = h('button', { type: 'button', class: 'st-chip', 'data-g': id, 'aria-pressed': String(id === group) }, label); b.addEventListener('click', () => setGroup(id)); groupChips.append(b); });
    search.addEventListener('input', debounce(() => { term = search.value; draw(); }, 140));
    const el = mk('elements', 'Elements', h('div', { class: 'st-search' }, ic('search'), search), groupChips, body);
    hooks.elements = async () => { await loadData(); draw(); };
    P_.elements = { el, setGroup };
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
    const fromLink = linkOption({ accept: input.accept, multiple: true, onFiles: async f => { await actions.addFiles(f); draw(); }, drop });
    function draw() {
      grid.replaceChildren(...(actions.uploads.length ? actions.uploads.map(u => { const b = h('button', { type: 'button', class: 'st-up', 'aria-label': `Add ${u.name} to the page`, title: u.name }, h('img', { src: u.src, alt: '', draggable: 'false' })); b.addEventListener('click', () => actions.addImage(u.src, u.w, u.h, { name: u.name.replace(/\.[^.]+$/, '').slice(0, 30) })); return b; }) : [h('p', { class: 'st-empty' }, 'Images you upload in this session appear here so you can reuse them.')]));
    }
    const el = mk('images', 'Uploads', drop, fromLink, input, h('p', { class: 'st-hint' }, 'PNG, JPG, WebP and SVG up to 15 MB. Your images stay in your browser and are not uploaded to a server.'), h('h3', { class: 'st-sec-h' }, 'This session'), grid);
    hooks.images = draw; P_.images = { el, refresh: draw };
  }

  // ======================= Background =======================
  {
    const body = h('div', { class: 'st-bg-body' });
    const input = h('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp,image/svg+xml', class: 'st-file', 'aria-label': 'Choose a background image', tabindex: '-1' });
    const useFile = async f => { if (!f) return; const r = await actions.readImage(f); if (r) { actions.setBackground({ image: r.src, fit: 'cover', dim: 0 }); draw(); } };
    input.addEventListener('change', () => { const f = input.files[0]; input.value = ''; useFile(f); });
    const bgLink = linkOption({ accept: input.accept, onFiles: f => useFile(f[0]), label: 'Use an image link' }); // kept outside draw() so a half-typed link is not lost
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
      frag.push(h('h3', { class: 'st-sec-h' }, 'Image'), btn({ icon: 'image', label: 'Upload a background image', text: 'Upload an image', cls: 'st-btn-bordered st-btn-wide', onClick: () => input.click() }), bgLink);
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
