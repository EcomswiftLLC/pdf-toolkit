// Design Studio editor: the context toolbar above the stage (changes with the selection) and the details drawer on the right.
import { FONTS, FONT_CATS, fontInfo, fontCss, previewFont } from './fonts.js';
import { PAGE_PRESETS, MASKS } from './model.js';
import { h, ic, clamp, num, round, deepClone, paintCss, paintBase, isGrad, debounce, esc } from './editor-util.js';
import { btn, segmented, switchRow, slider, numField, selectBox, textInput, section, uidl } from './editor-ui.js';
import { swatchBtn } from './editor-colors.js';
import { stylesFor, STYLE_GROUPS, applyStyle, previewEl } from './editor-styles.js';

const WEIGHT_NAMES = { 100: 'Thin', 200: 'Extra light', 300: 'Light', 400: 'Regular', 500: 'Medium', 600: 'Semibold', 700: 'Bold', 800: 'Extra bold', 900: 'Black' };
const MASK_LABEL = { none: 'None', circle: 'Circle', rounded: 'Rounded', squircle: 'Squircle', star: 'Star', heart: 'Heart', hex: 'Hexagon', triangle: 'Triangle', diamond: 'Diamond', pentagon: 'Pentagon', octagon: 'Octagon', arch: 'Arch', blob: 'Blob', leaf: 'Leaf', cross: 'Cross', seal: 'Seal' };
const MASK_PATH = { none: 'M10 14h80v72H10z', circle: 'M50 12a38 38 0 1 0 .01 0z', rounded: 'M26 14h48a14 14 0 0 1 14 14v44a14 14 0 0 1-14 14H26a14 14 0 0 1-14-14V28a14 14 0 0 1 14-14z', squircle: 'M50 12C80 12 88 20 88 50S80 88 50 88 12 80 12 50 20 12 50 12z', star: 'm50 10 12 27 29 3-22 20 7 29-26-15-26 15 7-29-22-20 29-3z', heart: 'M50 88C20 66 12 48 12 34a20 20 0 0 1 38-8 20 20 0 0 1 38 8c0 14-8 32-38 54z', hex: 'M50 10l34 20v40L50 90 16 70V30z', triangle: 'M50 12 90 86H10z', diamond: 'M50 8 92 50 50 92 8 50z', pentagon: 'M50 9 90 38 75 86H25L10 38z', octagon: 'M33 10h34l23 23v34L67 90H33L10 67V33z', arch: 'M14 90V50a36 36 0 0 1 72 0v40z', blob: 'M50 8C70 7 92 18 94 40c3 22-8 40-30 50-18 8-44 0-54-20C0 50 6 24 24 14c8-4 16-6 26-6z', leaf: 'M12 88C12 44 44 12 88 12c0 44-32 76-76 76z', cross: 'M36 10h28v26h26v28H64v26H36V64H10V36h26z', seal: 'M50 6l8 7 10-3 6 9 11 1 2 11 9 6-4 10 4 10-9 6-2 11-11 1-6 9-10-3-8 7-8-7-10 3-6-9-11-1-2-11-9-6 4-10-4-10 9-6 2-11 11-1 6-9 10 3z' };
const DUO_PAIRS = [['Midnight and gold', '#1b2342', '#f3e3b8'], ['Plum and blush', '#3b1f4a', '#f7c6d0'], ['Forest and cream', '#12372a', '#f4efd8'], ['Ink and sky', '#0b1b3f', '#9fd6ff'], ['Wine and peach', '#5a1224', '#ffd9b8'], ['Charcoal and silver', '#15171c', '#d8dce4']];
const ALIGN_NEXT = { left: 'center', center: 'right', right: 'justify', justify: 'left' };
const ALIGN_ICON = { left: 'alignL', center: 'alignC', right: 'alignR', justify: 'alignJ' };
const FILTER_DEFS = [['brightness', 'Brightness', 0.4, 1.8, 0.01, 1], ['contrast', 'Contrast', 0.4, 1.8, 0.01, 1], ['saturate', 'Saturation', 0, 2, 0.01, 1], ['blur', 'Blur', 0, 20, 0.5, 0], ['gray', 'Greyscale', 0, 1, 0.01, 0], ['sepia', 'Sepia', 0, 1, 0.01, 0]];

export function createInspector({ store, actions, canvas, overlays, colors, cfg, openPageSize, openBackground, pickImageFile }) {
  const bar = h('div', { class: 'st-ctx', role: 'toolbar', 'aria-label': 'Selection tools' });
  const drawer = h('aside', { class: 'st-drawer', 'aria-label': 'Details', hidden: true });
  let drawerOpen = false, drawerFocus = '', sigBar = '', sigDraw = '';
  let barSyncs = [], drawSyncs = [];
  const P = () => store.project, sel = () => store.selected(), first = () => sel()[0] || null;
  const scale = () => actions.scale();

  // -------- helpers --------
  const upd = (patch, key) => actions.updateSel(patch, { coalesce: key });
  // a live, undo-coalesced edit of the selected elements (color pickers, sliders)
  const liveSet = fn => { const ids = new Set(store.selection()); store.live(p => { for (const el of p.els) if (ids.has(el.id)) fn(el); }, { ids: [...ids] }); };
  const reg = (list, ctrl, get) => { list.push(() => ctrl.set(get())); return ctrl.el || ctrl; };
  const mixed = (get) => { const s = sel(); if (!s.length) return undefined; return get(s[0]); };

  function colorButton(list, o) {
    const b = h('button', { type: 'button', class: 'st-swbtn', 'aria-label': o.label, title: o.label, 'aria-haspopup': 'dialog' }, h('span', { class: 'st-swbtn-c' }), o.text ? h('span', { class: 'st-swbtn-t' }, o.text) : null);
    const paint = () => { const v = o.get(); const c = b.firstChild; c.style.background = v ? paintCss(v) : ''; c.classList.toggle('none', !v); };
    b.addEventListener('click', () => colors.open(b, { value: o.get(), gradient: o.gradient, none: o.none, label: o.label, onLive: v => liveSet(el => o.set(el, v)), onCommit: v => { liveSet(el => o.set(el, v)); store.commit(); } }));
    list.push(paint); paint(); return b;
  }
  // changing an icon's colour also recolours its fill (soft or solid) so the two never drift apart
  const recolorIcon = (el, v) => {
    const col = v || '#111111';
    if (el.icon.startsWith('solid:')) { el.fill = col; return; }
    el.stroke = { w: 2, cap: 'round', join: 'round', ...(el.stroke || {}), color: col };
    if (typeof el.fill === 'string' && el.fill) { const a = el.fill.length === 9 ? el.fill.slice(7) : ''; el.fill = col.slice(0, 7) + a; }
  };
  const group = (...k) => h('div', { class: 'st-tg' }, ...k.filter(Boolean));
  const sep = () => h('span', { class: 'st-tsep', role: 'separator', 'aria-orientation': 'vertical' });
  const tbtn = (list, o) => { const b = btn({ icon: o.icon, text: o.text, label: o.label, cls: 'st-tb ' + (o.cls || ''), pressed: o.pressed ? o.pressed() : undefined, onClick: (e, bb) => o.onClick(e, bb), disabled: false }); if (o.pressed) list.push(() => b.setAttribute('aria-pressed', String(!!o.pressed()))); if (o.disabled) list.push(() => { b.disabled = !!o.disabled(); }); return b; };

  // -------- font picker --------
  function openFontPicker(anchor, o) {
    let cat = 'all', term = ''; const cur = o.value;
    const search = h('input', { class: 'st-input', type: 'search', placeholder: 'Search fonts', 'aria-label': 'Search fonts', autocomplete: 'off' });
    const chips = h('div', { class: 'st-chips', role: 'group', 'aria-label': 'Font style' });
    const list = h('div', { class: 'st-fontlist', role: 'listbox', 'aria-label': 'Fonts' });
    const io = new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) { io.unobserve(e.target); const id = e.target.dataset.id, w = fontInfo(id) ? (fontInfo(id).weights.includes(400) ? 400 : fontInfo(id).weights[0]) : 400; previewFont(id, w, false).then(ok => { if (ok) e.target.classList.add('ready'); }); } }, { root: list, rootMargin: '120px' });
    const cats = [{ id: 'all', label: 'All' }, ...FONT_CATS];
    cats.forEach(c => { const b = h('button', { type: 'button', class: 'st-chip', 'aria-pressed': String(c.id === cat) }, c.label); b.addEventListener('click', () => { cat = c.id; chips.querySelectorAll('.st-chip').forEach(x => x.setAttribute('aria-pressed', String(x === b))); draw(); }); chips.append(b); });
    function draw() {
      io.disconnect(); const q = term.trim().toLowerCase();
      const rows = FONTS.filter(f => (cat === 'all' || f.cat === cat) && (!q || (f.name + ' ' + f.cat + ' ' + (f.tags || []).join(' ')).toLowerCase().includes(q)));
      list.replaceChildren(...(rows.length ? rows.map(f => {
        const w = f.weights.includes(400) ? 400 : f.weights[0];
        const b = h('button', { type: 'button', class: 'st-fontrow' + (f.id === cur ? ' on' : ''), role: 'option', 'aria-selected': String(f.id === cur), tabindex: '-1', 'data-id': f.id },
          h('span', { class: 'st-fontname', style: `font-family:${fontCss(f.id)};font-weight:${w}` }, f.name), h('span', { class: 'st-fontcat' }, (FONT_CATS.find(c => c.id === f.cat) || {}).label || f.cat), f.id === cur ? ic('check') : null);
        b.addEventListener('click', () => { o.onPick(f.id); p.close(); });
        io.observe(b); return b;
      }) : [h('p', { class: 'st-empty' }, `No fonts match "${term}". Try a style such as serif, script or bold.`)]));
      const act = list.querySelector('.on') || list.firstChild; if (act && act.tabIndex !== undefined) act.tabIndex = 0;
    }
    search.addEventListener('input', () => { term = search.value; draw(); });
    list.addEventListener('keydown', e => {
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return; e.preventDefault();
      const rows = [...list.querySelectorAll('.st-fontrow')], i = rows.indexOf(e.target.closest('.st-fontrow')), n = rows[clamp(i + (e.key === 'ArrowDown' ? 1 : -1), 0, rows.length - 1)];
      if (n) { rows.forEach(r => { r.tabIndex = -1; }); n.tabIndex = 0; n.focus(); }
    });
    search.addEventListener('keydown', e => { if (e.key === 'ArrowDown') { e.preventDefault(); const r = list.querySelector('.st-fontrow'); if (r) { r.tabIndex = 0; r.focus(); } } });
    const p = overlays.pop(anchor, h('div', { class: 'st-fontpick' }, search, chips, list), { label: 'Choose a font', cls: 'st-pop-font', focus: false, onClose: () => io.disconnect() });
    draw(); search.focus(); const on = list.querySelector('.on'); if (on) on.scrollIntoView({ block: 'center' });
    return p;
  }

  // -------- arrange popover (order, align, flip, group) --------
  function openArrange(anchor) {
    const s = sel(), multi = s.length > 1; const body = h('div', { class: 'st-arr' });
    const row = (title, ...items) => h('div', { class: 'st-arr-row' }, h('div', { class: 'st-lab' }, title), h('div', { class: 'st-arr-btns' }, ...items));
    const act = (icon, label, fn) => btn({ icon, label, text: label, cls: 'st-btn-bordered st-btn-wide', onClick: () => { fn(); } });
    body.append(row('Layer order', act('toFront', 'Bring to front', () => actions.order('front')), act('up', 'Forward', () => actions.order('forward')), act('down', 'Backward', () => actions.order('backward')), act('toBack', 'Send to back', () => actions.order('back'))));
    const al = [['left', 'aLeft', 'Left'], ['center', 'aHCenter', 'Centre'], ['right', 'aRight', 'Right'], ['top', 'aTop', 'Top'], ['middle', 'aVCenter', 'Middle'], ['bottom', 'aBottom', 'Bottom']];
    body.append(row(multi ? 'Align to each other' : 'Align to page', ...al.map(([m, i, l]) => btn({ icon: i, label: `Align ${l.toLowerCase()}`, title: `Align ${l.toLowerCase()}`, cls: 'st-btn-bordered', onClick: () => actions.align(m, false) }))));
    if (multi) { body.append(row('Align to page', ...al.map(([m, i, l]) => btn({ icon: i, label: `Align ${l.toLowerCase()} on page`, title: `Align ${l.toLowerCase()} on page`, cls: 'st-btn-bordered', onClick: () => actions.align(m, true) })))); }
    if (multi) body.append(row('Space evenly', btn({ icon: 'distH', label: 'Space evenly across', title: 'Space evenly across', text: 'Across', cls: 'st-btn-bordered st-btn-wide', onClick: () => actions.distribute('h') }), btn({ icon: 'distV', label: 'Space evenly down', title: 'Space evenly down', text: 'Down', cls: 'st-btn-bordered st-btn-wide', onClick: () => actions.distribute('v') })));
    body.append(row('Rotate', btn({ icon: 'rotate', label: 'Rotate left 90 degrees', text: 'Left 90°', cls: 'st-btn-bordered st-btn-wide st-flipx', onClick: () => actions.rotate90(-1) }), btn({ icon: 'rotate', label: 'Rotate right 90 degrees', text: 'Right 90°', cls: 'st-btn-bordered st-btn-wide', onClick: () => actions.rotate90(1) })));
    body.append(row('Flip and group', btn({ icon: 'flipH', label: 'Flip horizontal', text: 'Flip', cls: 'st-btn-bordered st-btn-wide', onClick: () => actions.flip('x') }), btn({ icon: 'flipV', label: 'Flip vertical', text: 'Mirror', cls: 'st-btn-bordered st-btn-wide', onClick: () => actions.flip('y') }),
      multi ? btn({ icon: 'layers', label: 'Group', text: 'Group', cls: 'st-btn-bordered st-btn-wide', onClick: () => { actions.group(); } }) : null, s.some(e => e.type === 'group') ? btn({ icon: 'layers', label: 'Ungroup', text: 'Ungroup', cls: 'st-btn-bordered st-btn-wide', onClick: () => { actions.ungroup(); } }) : null));
    overlays.pop(anchor, body, { label: 'Arrange', cls: 'st-pop-arrange' });
  }

  // -------- toolbar --------
  function toolbarFor(kind, list) {
    const e0 = first(); const out = [];
    const common = () => group(
      tbtn(list, { icon: 'toFront', label: 'Arrange', text: 'Arrange', cls: 'st-tb-text', onClick: (ev, b) => openArrange(b) }),
      tbtn(list, { icon: 'copy', label: 'Duplicate', onClick: () => actions.duplicate() }),
      tbtn(list, { icon: 'trash', label: 'Delete', onClick: () => actions.remove() }),
      tbtn(list, { icon: 'lock', label: 'Lock position', pressed: () => !!(first() && first().locked), onClick: () => actions.toggleLock() }),
      tbtn(list, { icon: 'drawer', label: 'More options', text: 'Details', cls: 'st-tb-text st-tb-details', pressed: () => drawerOpen, onClick: () => setDrawer(!drawerOpen) }));
    if (kind === 'text') {
      const font = h('button', { type: 'button', class: 'st-fontbtn', 'aria-label': 'Font', 'aria-haspopup': 'dialog' }, h('span', { class: 'st-fontbtn-n' }), ic('chevD'));
      list.push(() => { const e = first(); if (!e) return; const n = font.firstChild; const f = fontInfo(e.font); n.textContent = f ? f.name : e.font; n.style.fontFamily = fontCss(e.font); });
      font.addEventListener('click', () => openFontPicker(font, { value: first() && first().font, onPick: id => setFont(id) }));
      const size = numField({ label: 'Font size', min: 4, max: 1500, step: 1, value: Math.round(e0.size * 10) / 10, onInput: v => { upd({ size: v }, 'size'); } });
      list.push(() => size.set(first() && first().size));
      const step = d => { const e = first(); if (!e) return; const st = Math.max(1, Math.round(e.size / 16)); upd({ size: clamp(Math.round(e.size + d * st), 4, 1500) }, 'size'); };
      out.push(group(font), group(tbtn(list, { icon: 'minus', label: 'Smaller text', onClick: () => step(-1) }), h('div', { class: 'st-sizebox' }, size.el), tbtn(list, { icon: 'plus', label: 'Larger text', onClick: () => step(1) })), sep(),
        group(colorButton(list, { label: 'Text color', get: () => first() && first().fill, set: (el, v) => { el.fill = v || '#000000'; }, gradient: true }),
          tbtn(list, { icon: 'bold', label: 'Bold', pressed: () => !!first() && first().weight >= 600, onClick: () => toggleBold() }),
          tbtn(list, { icon: 'italic', label: 'Italic', pressed: () => !!first() && first().italic, onClick: () => upd(e => { e.italic = !e.italic; }) }),
          tbtn(list, { icon: 'caseIc', label: 'Uppercase', pressed: () => !!first() && first().upper, onClick: () => upd(e => { e.upper = !e.upper; }) })), sep(),
        group(tbtn(list, { icon: ALIGN_ICON[e0.align] || 'alignL', label: 'Text alignment', onClick: () => { const e = first(); if (e) upd({ align: ALIGN_NEXT[e.align] || 'left' }); } }),
          tbtn(list, { icon: 'sliders', label: 'Spacing', text: 'Spacing', cls: 'st-tb-text', onClick: (ev, b) => openSpacing(b) }),
          tbtn(list, { icon: 'sparkle', label: 'Text effects', text: 'Effects', cls: 'st-tb-text', onClick: () => setDrawer(true, 'effects') })));
      const alignBtn = out[out.length - 1].querySelector('button'); list.push(() => { const e = first(); if (!e) return; const b = out[out.length - 1].firstChild; b.replaceChildren(ic(ALIGN_ICON[e.align] || 'alignL')); b.title = b.ariaLabel = 'Text alignment: ' + e.align; });
    } else if (kind === 'shape') {
      const e = e0; const line = e.kind === 'line';
      out.push(group(!line ? colorButton(list, { label: 'Fill color', text: 'Fill', get: () => first() && first().fill, set: (el, v) => { el.fill = v; }, gradient: true, none: true }) : null,
        colorButton(list, { label: line ? 'Line color' : 'Outline color', text: line ? 'Color' : 'Outline', get: () => first() && first().stroke && first().stroke.color, set: (el, v) => { if (!v) el.stroke = null; else el.stroke = { color: v, w: 4 * scale(), dash: [], cap: 'round', join: 'round', ...(el.stroke || {}), color: v }; }, none: !line })),
        sep(), group(slider2(list, 'Weight', 0, 60 * scale(), 0.5, () => first() && first().stroke ? first().stroke.w : 0, v => upd(el => { el.stroke = { color: '#111111', dash: [], cap: 'round', join: 'round', ...(el.stroke || {}), w: v }; if (v <= 0) el.stroke = null; }, 'strokew'), 'st-slider-inline')),
        ['rect', 'triangle'].includes(e.kind) ? group(slider2(list, 'Corners', 0, Math.round(Math.min(e.w, e.h) / 2), 1, () => first() && first().radius, v => upd({ radius: v }, 'radius'), 'st-slider-inline')) : null,
        sep(), group(tbtn(list, { icon: 'sparkle', label: 'Styles and effects', text: 'Styles', cls: 'st-tb-text', onClick: () => setDrawer(true, 'styles') })));
    } else if (kind === 'icon') {
      const solid = String(e0.icon).startsWith('solid:');
      out.push(group(colorButton(list, { label: 'Icon color', text: 'Color', get: () => { const e = first(); if (!e) return null; return solid ? e.fill : (e.stroke && e.stroke.color); }, set: (el, v) => recolorIcon(el, v), gradient: solid })),
        !solid ? group(slider2(list, 'Line weight', 0.5, 4, 0.1, () => first() && first().stroke ? first().stroke.w : 2, v => upd(el => { el.stroke = { color: '#111111', cap: 'round', join: 'round', ...(el.stroke || {}), w: v }; }, 'iconw'), 'st-slider-inline')) : null,
        group(tbtn(list, { icon: 'flipH', label: 'Flip horizontal', onClick: () => actions.flip('x') }), tbtn(list, { icon: 'sparkle', label: 'Styles and effects', text: 'Styles', cls: 'st-tb-text', onClick: () => setDrawer(true, 'styles') })));
    } else if (kind === 'image') {
      const crop = canvas.cropId === e0.id;
      if (crop) {
        out.push(group(h('span', { class: 'st-ctx-note' }, 'Drag the image to reposition it')),
          group(slider2(list, 'Zoom', 1, 4, 0.01, () => first() && first().fx ? first().fx.zoom : 1, v => upd(el => { el.fx = { x: 0, y: 0, ...(el.fx || {}), zoom: v }; }, 'fxzoom'), 'st-slider-inline', v => Math.round(v * 100) + '%')),
          group(tbtn(list, { icon: 'rotate', label: 'Reset crop', text: 'Reset', cls: 'st-tb-text', onClick: () => upd({ fx: { x: 0, y: 0, zoom: 1 } }) }), tbtn(list, { icon: 'check', label: 'Done cropping', text: 'Done', cls: 'st-tb-text st-tb-accent', onClick: () => canvas.setCrop(null) })));
      } else {
        out.push(group(tbtn(list, { icon: 'image', label: 'Replace image', text: 'Replace', cls: 'st-tb-text', onClick: () => replaceImage() }), tbtn(list, { icon: 'crop', label: 'Crop and reposition', text: 'Crop', cls: 'st-tb-text', onClick: () => canvas.setCrop(first().id) })), sep(),
          group(tbtn(list, { icon: 'mask', label: 'Mask shape', text: 'Mask', cls: 'st-tb-text', onClick: (ev, b) => openMask(b) }),
            segmented({ label: 'Image fit', value: e0.fit, options: [{ v: 'cover', text: 'Fill', title: 'Fill the frame' }, { v: 'contain', text: 'Fit', title: 'Fit inside the frame' }], onChange: v => upd({ fit: v }) }).el,
            tbtn(list, { icon: 'flipH', label: 'Flip horizontal', onClick: () => actions.flip('x') })), sep(),
          group(tbtn(list, { icon: 'sliders', label: 'Image adjustments', text: 'Adjust', cls: 'st-tb-text', onClick: () => setDrawer(true, 'adjust') })));
        const seg = out[out.length - 2].querySelector('.st-seg'); // keep the fit buttons in sync
        if (seg) list.push(() => { const e = first(); if (e) [...seg.children].forEach((b, i) => b.setAttribute('aria-pressed', String((i === 0 ? 'cover' : 'contain') === e.fit))); });
      }
    } else if (kind === 'qr') {
      const data = textInput({ label: 'QR code content', hideLabel: true, value: e0.data, placeholder: 'Web address or text', onInput: v => upd({ data: v }, 'qrdata') });
      list.push(() => data.set(first() && first().data));
      out.push(group(h('div', { class: 'st-qrdata' }, data.el)), group(colorButton(list, { label: 'QR color', text: 'Code', get: () => first() && first().fg, set: (el, v) => { el.fg = v || '#111111'; } }), colorButton(list, { label: 'QR background', text: 'Back', get: () => first() && first().bg, set: (el, v) => { el.bg = v || '#ffffff'; } })));
    } else if (kind === 'group') {
      out.push(group(tbtn(list, { icon: 'layers', label: 'Ungroup', text: 'Ungroup', cls: 'st-tb-text', onClick: () => actions.ungroup() })));
    } else if (kind === 'multi') {
      const al = [['left', 'aLeft', 'Left'], ['center', 'aHCenter', 'Centre'], ['right', 'aRight', 'Right'], ['top', 'aTop', 'Top'], ['middle', 'aVCenter', 'Middle'], ['bottom', 'aBottom', 'Bottom']];
      out.push(group(h('span', { class: 'st-ctx-note' }, `${sel().length} selected`)), group(...al.map(([m, i, l]) => tbtn(list, { icon: i, label: `Align ${l.toLowerCase()}`, onClick: () => actions.align(m, false) }))), sep(),
        group(tbtn(list, { icon: 'distH', label: 'Space evenly across', onClick: () => actions.distribute('h') }), tbtn(list, { icon: 'distV', label: 'Space evenly down', onClick: () => actions.distribute('v') }), tbtn(list, { icon: 'layers', label: 'Group', text: 'Group', cls: 'st-tb-text', onClick: () => actions.group() })));
    }
    out.push(h('span', { class: 'st-tgrow' }), common());
    return out;
  }
  // a compact inline slider for the toolbar
  function slider2(list, label, min, max, step, get, set, cls, fmt) {
    const s = slider({ label, min, max, step, value: get() ?? min, onInput: set, cls, fmt: fmt || (v => String(round(v, 1))) });
    list.push(() => { const v = get(); if (v != null) s.set(v); }); return s.el;
  }
  function openSpacing(anchor) {
    const body = h('div', { class: 'st-spacing' });
    const ls = slider({ label: 'Letter spacing', min: -50, max: 400, step: 1, value: first().ls || 0, onInput: v => upd({ ls: v }, 'ls'), fmt: v => String(Math.round(v)) });
    const lh = slider({ label: 'Line spacing', min: 0.7, max: 2.6, step: 0.01, value: first().lh || 1.15, onInput: v => upd({ lh: v }, 'lh'), fmt: v => v.toFixed(2) });
    body.append(ls.el, lh.el); overlays.pop(anchor, body, { label: 'Spacing', cls: 'st-pop-narrow' });
  }
  function openMask(anchor) {
    const e = first(); const body = h('div', { class: 'st-masks' });
    const grid = h('div', { class: 'st-maskgrid', role: 'group', 'aria-label': 'Mask shape' });
    MASKS.forEach(m => { const b = h('button', { type: 'button', class: 'st-mask', 'aria-pressed': String((first().mask || 'none') === m), 'aria-label': MASK_LABEL[m] || m, title: MASK_LABEL[m] || m, html: `<svg viewBox="0 0 100 100" aria-hidden="true"><path d="${MASK_PATH[m]}"/></svg><span>${MASK_LABEL[m] || m}</span>` }); b.addEventListener('click', () => { upd({ mask: m }); grid.querySelectorAll('.st-mask').forEach(x => x.setAttribute('aria-pressed', String(x === b))); }); grid.append(b); });
    const rad = slider({ label: 'Corner roundness', min: 0, max: 50, step: 1, value: e.radius || 0, onInput: v => upd({ radius: v, mask: first().mask === 'none' ? 'rounded' : first().mask }, 'radius'), fmt: v => String(Math.round(v)) });
    body.append(grid, rad.el); overlays.pop(anchor, body, { label: 'Mask', cls: 'st-pop-narrow' });
  }
  async function replaceImage() {
    const f = await pickImageFile(); if (!f) return; const r = await actions.readImage(f); if (!r) return;
    upd(el => { el.src = r.src; el.fx = { x: 0, y: 0, zoom: 1 }; }); store.emit('toast', 'Image replaced');
  }
  function setFont(id) {
    const f = fontInfo(id); if (!f) return;
    upd(el => { el.font = id; const ws = f.weights; el.weight = ws.reduce((b, c) => Math.abs(c - el.weight) < Math.abs(b - el.weight) ? c : b, ws[0]); if (el.italic && !(f.italics && f.italics.length)) el.italic = false; });
  }
  function toggleBold() { const e = first(); if (!e) return; const f = fontInfo(e.font), ws = f ? f.weights : [400, 700]; const bold = ws.filter(w => w >= 700).sort((a, b) => a - b)[0] || ws[ws.length - 1], reg2 = ws.includes(400) ? 400 : ws[0]; upd({ weight: e.weight >= 600 ? reg2 : bold }); }

  // -------- drawer --------
  function drawerFor(kind, list) {
    const e0 = first(); const out = []; const sc = scale();
    const swRow = (label, get, set, o = {}) => h('div', { class: 'st-field-row' }, h('span', { class: 'st-lab' }, label), colorButton(list, { label, get, set, gradient: o.gradient, none: o.none }));
    const sl = (label, min, max, step, get, set, key, fmt) => slider2(list, label, min, max, step, get, v => upd(set(v), key), '', fmt);
    const shadowSec = () => {
      const on = switchRow({ label: 'Shadow', value: !!e0.shadow, onChange: v => upd(el => { el.shadow = v ? { x: 4 * sc, y: 6 * sc, blur: 12 * sc, color: '#00000066' } : null; }) });
      list.push(() => on.set(!!(first() && first().shadow)));
      const body = h('div', { class: 'st-subsec' }, swRow('Shadow color', () => first() && first().shadow && first().shadow.color, (el, v) => { el.shadow = { x: 4, y: 6, blur: 12, ...(el.shadow || {}), color: v || '#00000066' }; }),
        ...[['Distance across', 'x', -60, 60], ['Distance down', 'y', -60, 60], ['Blur', 'blur', 0, 80]].map(([l, k, a, b]) => sl(l, a * sc, b * sc, 0.5, () => first() && first().shadow ? first().shadow[k] : 0, v => ({ shadow: { x: 0, y: 0, blur: 0, color: '#00000066', ...(first().shadow || {}), [k]: v } }), 'shadow' + k)));
      list.push(() => { body.hidden = !(first() && first().shadow); });
      return section(null, on.el, body);
    };
    const opacitySec = () => section('Appearance', sl('Opacity', 0, 100, 1, () => first() && Math.round(num(first().opacity, 1) * 100), v => ({ opacity: v / 100 }), 'opacity', v => Math.round(v) + '%'),
      (() => { const b = selectBox({ label: 'Blend mode', value: e0.blend || 'normal', options: [['normal', 'Normal'], ['multiply', 'Multiply'], ['screen', 'Screen'], ['overlay', 'Overlay'], ['darken', 'Darken'], ['lighten', 'Lighten'], ['color-dodge', 'Color dodge'], ['color-burn', 'Color burn'], ['hard-light', 'Hard light'], ['soft-light', 'Soft light'], ['difference', 'Difference'], ['exclusion', 'Exclusion']].map(([v, t]) => ({ v, t })), onChange: v => upd({ blend: v }) }); list.push(() => b.set(first() ? first().blend || 'normal' : 'normal')); return b.el; })());
    const stylesSection = () => {
      const wrap = h('div', { class: 'st-sty-wrap' });
      for (const g of STYLE_GROUPS) {
        const items = stylesFor(kind).filter(p => p.group === g); if (!items.length) continue;
        wrap.append(h('h4', { class: 'st-sty-gh' }, g), h('div', { class: 'st-sty-grid' }, items.map(p => {
          const face = previewEl(p, kind); face.setAttribute('aria-hidden', 'true');
          const b = h('button', { type: 'button', class: 'st-sty', 'aria-label': 'Apply style ' + p.name, title: p.name }, face, h('span', { class: 'st-sty-n' }, p.name));
          b.addEventListener('click', () => { upd(el => { applyStyle(el, p, sc); }); store.emit('toast', p.name + ' style applied'); overlays.say(p.name + ' style applied'); }); return b;
        })));
      }
      return section('Styles', h('p', { class: 'st-hint st-hint-top' }, 'One tap sets the look. You can fine tune it below.'), wrap);
    };
    const iconExtra = () => {
      const e = first(); if (!e) return null; const solid = e.icon.startsWith('solid:');
      if (solid) {
        const so = switchRow({ label: 'Outline', value: !!e.stroke, onChange: v => upd(el => { el.stroke = v ? { color: '#111111', w: 3 * sc, dash: [], cap: 'round', join: 'round' } : null; }) }); list.push(() => so.set(!!(first() && first().stroke)));
        const body = h('div', { class: 'st-subsec' }, swRow('Outline color', () => first() && first().stroke && first().stroke.color, (el, v) => { el.stroke = { w: 3 * sc, dash: [], cap: 'round', join: 'round', ...(el.stroke || {}), color: v || '#111111' }; }), sl('Outline thickness', 0.5, 24 * sc, 0.5, () => first() && first().stroke ? first().stroke.w : 0, v => ({ stroke: { color: '#111111', dash: [], cap: 'round', join: 'round', ...(first().stroke || {}), w: v } }), 'strokew'));
        list.push(() => { body.hidden = !(first() && first().stroke); });
        return section(null, so.el, body);
      }
      const modeOf = el => !el.fill ? 'line' : (typeof el.fill === 'string' && el.fill.length === 9 ? 'soft' : 'solid');
      const sg = segmented({ label: 'Icon style', value: modeOf(e), options: [{ v: 'line', text: 'Line' }, { v: 'soft', text: 'Soft fill' }, { v: 'solid', text: 'Solid' }], onChange: v => upd(el => { const col = (el.stroke && el.stroke.color || '#111111').slice(0, 7); el.fill = v === 'line' ? null : v === 'soft' ? col + '33' : col; }) });
      list.push(() => { const f = first(); if (f) sg.set(modeOf(f)); });
      return section('Icon style', sg.el, sl('Line weight', 0.5, 4, 0.1, () => first() && first().stroke ? first().stroke.w : 2, v => ({ stroke: { color: '#111111', cap: 'round', join: 'round', ...(first().stroke || {}), w: v } }), 'iconw'));
    };
    const posSec = () => {
      const f = (label, key, min, max) => { const n = numField({ label, min, max, step: 1, value: e0[key], onInput: v => upd(el => { el[key] = v; }, 'pos' + key) }); list.push(() => n.set(first() && first()[key])); return n.el; };
      return section('Position and size', h('div', { class: 'st-grid2' }, f('X', 'x', -9999, 9999), f('Y', 'y', -9999, 9999), f('Width', 'w', 2, 9999), f('Height', 'h', 2, 9999)), h('div', { class: 'st-grid2' }, (() => { const n = numField({ label: 'Rotation', min: -360, max: 360, step: 1, value: e0.rot || 0, suffix: '°', onInput: v => upd({ rot: ((v + 180) % 360 + 360) % 360 - 180 }, 'rot') }); list.push(() => n.set(first() && first().rot || 0)); return n.el; })(), h('div', { class: 'st-flipbtns' }, btn({ icon: 'flipH', label: 'Flip horizontal', cls: 'st-btn-bordered', onClick: () => actions.flip('x') }), btn({ icon: 'flipV', label: 'Flip vertical', cls: 'st-btn-bordered', onClick: () => actions.flip('y') }))),
        h('div', { class: 'st-field-row' }, h('span', { class: 'st-lab' }, 'Quick rotate'), h('div', { class: 'st-flipbtns' }, btn({ icon: 'rotate', label: 'Rotate left 90 degrees', title: 'Rotate left 90 degrees', cls: 'st-btn-bordered st-flipx', onClick: () => actions.rotate90(-1) }), btn({ icon: 'rotate', label: 'Rotate right 90 degrees', title: 'Rotate right 90 degrees', cls: 'st-btn-bordered', onClick: () => actions.rotate90(1) }))));
    };
    const CASE_FNS = {
      title: t => t.toLowerCase().replace(/(^|[\s(\-\u2013\u2014"\u201c])(\p{L})/gu, (m, a, b) => a + b.toUpperCase()),
      lower: t => t.toLowerCase(),
      sentence: t => t.toLowerCase().replace(/(^|[.!?]\s+|\n)(\p{L})/gu, (m, a, b) => a + b.toUpperCase()),
    };
    const caseRow = () => h('div', { class: 'st-case' }, h('span', { class: 'st-lab' }, 'Change case'), h('div', { class: 'st-case-b' }, [['title', 'Title Case', 'Capitalise each word'], ['sentence', 'Sentence', 'Capitalise the first word of each sentence'], ['lower', 'lowercase', 'Make all letters lowercase']].map(([k, t, tt]) => btn({ label: tt, title: tt, text: t, cls: 'st-btn-bordered', onClick: () => upd(el => { el.text = CASE_FNS[k](el.text || ''); el.upper = false; }) }))));
    if (kind === 'text') {
      const wt = selectBox({ label: 'Weight', value: String(e0.weight), options: weightOptions(e0), onChange: v => upd({ weight: +v }) });
      list.push(() => { const e = first(); if (!e) return; wt.sel.replaceChildren(...weightOptions(e).map(o => h('option', { value: o.v, selected: o.v === String(e.weight) }, o.t))); wt.set(String(e.weight)); });
      out.push(stylesSection());
      out.push(section('Type', wt.el, sl('Letter spacing', -50, 400, 1, () => first() && first().ls, v => ({ ls: v }), 'ls', v => String(Math.round(v))), sl('Line spacing', 0.7, 2.6, 0.01, () => first() && first().lh, v => ({ lh: v }), 'lh', v => v.toFixed(2)),
        (() => { const sg = segmented({ label: 'Alignment', value: e0.align, options: [{ v: 'left', icon: 'alignL', label: 'Align left' }, { v: 'center', icon: 'alignC', label: 'Align centre' }, { v: 'right', icon: 'alignR', label: 'Align right' }, { v: 'justify', icon: 'alignJ', label: 'Justify' }], onChange: v => upd({ align: v }) }); list.push(() => sg.set(first() && first().align)); return sg.el; })(),
        caseRow(),
        (() => { const s = switchRow({ label: 'Shrink to fit on one line', value: e0.fit === 'shrink', onChange: v => upd({ fit: v ? 'shrink' : 'none' }) }); list.push(() => s.set(first() && first().fit === 'shrink')); return s.el; })()));
      out.push(section('Curve', sl('Curve amount', -100, 100, 1, () => first() && first().curve, v => ({ curve: v }), 'curve', v => Math.round(v) + '%'), h('p', { class: 'st-hint' }, 'Positive arches up, negative dips down.')));
      const so = switchRow({ label: 'Outline', value: !!e0.stroke, onChange: v => upd(el => { el.stroke = v ? { color: '#111111', w: 3 * sc } : null; }) }); list.push(() => so.set(!!(first() && first().stroke)));
      const sob = h('div', { class: 'st-subsec' }, swRow('Outline color', () => first() && first().stroke && first().stroke.color, (el, v) => { el.stroke = { w: 3, ...(el.stroke || {}), color: v || '#111111' }; }), sl('Outline thickness', 0.5 * sc, 20 * sc, 0.5, () => first() && first().stroke ? first().stroke.w : 0, v => ({ stroke: { color: '#111111', ...(first().stroke || {}), w: v } }), 'strokew'));
      list.push(() => { sob.hidden = !(first() && first().stroke); });
      out.push(section(null, so.el, sob));
      out.push(shadowSec());
      const pill = switchRow({ label: 'Highlight behind text', value: !!e0.bg, onChange: v => upd(el => { el.bg = v ? { color: '#FFE08A', padX: 24 * sc, padY: 12 * sc, radius: 14 * sc } : null; }) }); list.push(() => pill.set(!!(first() && first().bg)));
      const pb = h('div', { class: 'st-subsec' }, swRow('Highlight color', () => first() && first().bg && first().bg.color, (el, v) => { el.bg = { padX: 24, padY: 12, radius: 14, ...(el.bg || {}), color: v || '#FFE08A' }; }),
        ...[['Side padding', 'padX', 80], ['Top padding', 'padY', 60], ['Corner radius', 'radius', 80]].map(([l, k, mx]) => sl(l, 0, mx * sc, 0.5, () => first() && first().bg ? first().bg[k] : 0, v => ({ bg: { color: '#FFE08A', padX: 0, padY: 0, radius: 0, ...(first().bg || {}), [k]: v } }), 'bg' + k)));
      list.push(() => { pb.hidden = !(first() && first().bg); });
      out.push(section(null, pill.el, pb));
    } else if (kind === 'shape') {
      const e = e0, line = e.kind === 'line';
      out.push(stylesSection());
      if (!line) out.push(section('Fill', swRow('Fill color', () => first() && first().fill, (el, v) => { el.fill = v; }, { gradient: true, none: true })));
      out.push(section(line ? 'Line' : 'Outline', swRow('Color', () => first() && first().stroke && first().stroke.color, (el, v) => { if (!v) el.stroke = null; else el.stroke = { w: 4, dash: [], cap: 'round', join: 'round', ...(el.stroke || {}), color: v }; }, { none: !line }),
        sl('Thickness', 0, 60 * sc, 0.5, () => first() && first().stroke ? first().stroke.w : 0, v => { return el0 => { el0.stroke = v > 0 ? { color: '#111111', dash: [], cap: 'round', join: 'round', ...(el0.stroke || {}), w: v } : null; }; }, 'strokew'),
        (() => { const sg = segmented({ label: 'Line style', value: 'solid', options: [{ v: 'solid', text: 'Solid' }, { v: 'dash', text: 'Dashed' }, { v: 'dot', text: 'Dotted' }], onChange: v => upd(el => { if (!el.stroke) return; const w = Math.max(2, el.stroke.w); el.stroke.dash = v === 'dash' ? [w * 3, w * 2] : v === 'dot' ? [0.01, w * 2] : []; if (v === 'dot') el.stroke.cap = 'round'; }) }); list.push(() => { const d = first() && first().stroke && first().stroke.dash; sg.set(!d || !d.length ? 'solid' : d[0] < 1 ? 'dot' : 'dash'); }); return sg.el; })()));
      const shp = [];
      if (['rect', 'triangle', 'star', 'polygon'].includes(e.kind)) shp.push(sl('Corner roundness', 0, Math.round(Math.min(e.w, e.h) / 2), 1, () => first() && first().radius, v => ({ radius: v }), 'radius'));
      if (['polygon', 'star'].includes(e.kind)) shp.push(sl('Points', 3, 12, 1, () => first() && first().sides, v => ({ sides: v }), 'sides'));
      if (['star', 'ring'].includes(e.kind)) shp.push(sl(e.kind === 'ring' ? 'Ring thickness' : 'Point depth', 0.1, 0.9, 0.01, () => first() && first().inner, v => ({ inner: v }), 'inner', v => v.toFixed(2)));
      if (shp.length) out.push(section('Shape', ...shp));
      out.push(shadowSec());
    } else if (kind === 'image') {
      const fl = FILTER_DEFS.map(([k, label, a, b, st, def]) => sl(label, a, b, st, () => first() && first().filter ? first().filter[k] : def, v => ({ filter: { brightness: 1, contrast: 1, saturate: 1, blur: 0, gray: 0, sepia: 0, ...(first().filter || {}), [k]: v } }), 'f' + k, k === 'blur' ? undefined : v => Math.round(v * 100) + '%'));
      out.push(section('Adjust', ...fl, btn({ icon: 'rotate', label: 'Reset adjustments', text: 'Reset adjustments', cls: 'st-btn-bordered st-btn-wide', onClick: () => upd({ filter: { brightness: 1, contrast: 1, saturate: 1, blur: 0, gray: 0, sepia: 0 } }) })));
      const duoOn = switchRow({ label: 'Duotone', value: !!(e0.filter && e0.filter.duo), onChange: v => upd(el => { const f = { brightness: 1, contrast: 1, saturate: 1, blur: 0, gray: 0, sepia: 0, ...(el.filter || {}) }; if (v) f.duo = { a: '#1b2342', b: '#f3e3b8' }; else delete f.duo; el.filter = f; }) }); list.push(() => duoOn.set(!!(first() && first().filter && first().filter.duo)));
      const duoBody = h('div', { class: 'st-subsec' }, swRow('Shadow color', () => first() && first().filter && first().filter.duo && first().filter.duo.a, (el, v) => { el.filter = { ...(el.filter || {}), duo: { b: '#f3e3b8', ...((el.filter || {}).duo || {}), a: (v || '#1b2342').slice(0, 7).toLowerCase() } }; }), swRow('Highlight color', () => first() && first().filter && first().filter.duo && first().filter.duo.b, (el, v) => { el.filter = { ...(el.filter || {}), duo: { a: '#1b2342', ...((el.filter || {}).duo || {}), b: (v || '#f3e3b8').slice(0, 7).toLowerCase() } }; }),
        h('div', { class: 'st-duos', role: 'group', 'aria-label': 'Duotone pairs' }, DUO_PAIRS.map(([n, a, b]) => { const bt = h('button', { type: 'button', class: 'st-duo', title: n, 'aria-label': 'Duotone ' + n, style: `background:linear-gradient(135deg,${a},${b})` }); bt.addEventListener('click', () => upd(el => { el.filter = { brightness: 1, contrast: 1, saturate: 1, blur: 0, gray: 0, sepia: 0, ...(el.filter || {}), duo: { a, b } }; })); return bt; })));
      list.push(() => { duoBody.hidden = !(first() && first().filter && first().filter.duo); });
      out.push(section('Duotone', duoOn.el, duoBody));
      const mk = (() => { const sg = selectBox({ label: 'Mask shape', value: e0.mask || 'none', options: MASKS.map(m => ({ v: m, t: MASK_LABEL[m] || m })), onChange: v => upd({ mask: v }) }); list.push(() => sg.set(first() && first().mask || 'none')); return sg.el; })();
      out.push(section('Shape', mk, sl('Corner roundness', 0, 50, 1, () => first() && first().radius, v => ({ radius: v }), 'radius')));
      const so = switchRow({ label: 'Border', value: !!e0.stroke, onChange: v => upd(el => { el.stroke = v ? { color: '#FFFFFF', w: 8 * sc } : null; }) }); list.push(() => so.set(!!(first() && first().stroke)));
      const sb = h('div', { class: 'st-subsec' }, swRow('Border color', () => first() && first().stroke && first().stroke.color, (el, v) => { el.stroke = { w: 8, ...(el.stroke || {}), color: v || '#FFFFFF' }; }), sl('Border width', 0.5, 40 * sc, 0.5, () => first() && first().stroke ? first().stroke.w : 0, v => ({ stroke: { color: '#FFFFFF', ...(first().stroke || {}), w: v } }), 'strokew'));
      list.push(() => { sb.hidden = !(first() && first().stroke); });
      out.push(section(null, so.el, sb), shadowSec());
    } else if (kind === 'icon') {
      const solid = String(e0.icon).startsWith('solid:');
      out.push(stylesSection());
      out.push(section('Color', swRow('Color', () => { const e = first(); return e ? (solid ? e.fill : e.stroke && e.stroke.color) : null; }, (el, v) => recolorIcon(el, v), { gradient: solid })), iconExtra(), shadowSec());
    } else if (kind === 'qr') {
      const d = textInput({ label: 'Content', multiline: true, rows: 3, value: e0.data, placeholder: 'https://example.com', onInput: v => upd({ data: v }, 'qrdata') }); list.push(() => d.set(first() && first().data));
      const ec = selectBox({ label: 'Error correction', value: e0.ecc || 'M', options: [{ v: 'L', t: 'Low (smallest code)' }, { v: 'M', t: 'Medium' }, { v: 'Q', t: 'High' }, { v: 'H', t: 'Highest (survives logos and wear)' }], onChange: v => upd({ ecc: v }) }); list.push(() => ec.set(first() && first().ecc || 'M'));
      out.push(section('QR code', d.el, ec.el, swRow('Code color', () => first() && first().fg, (el, v) => { el.fg = v || '#111111'; }), swRow('Background', () => first() && first().bg, (el, v) => { el.bg = v || '#ffffff'; }), sl('Rounded corners', 0, 50, 1, () => first() && first().radius, v => ({ radius: v }), 'radius'), h('p', { class: 'st-hint' }, 'Test the finished code with your phone camera before printing.')));
    }
    out.push(opacitySec(), posSec());
    return out;
  }
  const weightOptions = e => { const f = fontInfo(e.font), ws = f ? f.weights : [400, 700]; return ws.map(w => ({ v: String(w), t: WEIGHT_NAMES[w] || String(w) })); };

  function pageDrawer(list) {
    const p = P(); const out = [];
    out.push(section('Page', h('div', { class: 'st-field-row' }, h('span', { class: 'st-lab' }, 'Size'), btn({ icon: 'resize', label: 'Change page size', text: 'Change size', cls: 'st-btn-bordered', onClick: (e, b) => openPageSize(b) })),
      h('div', { class: 'st-field-row' }, h('span', { class: 'st-lab' }, 'Background'), btn({ icon: 'background', label: 'Open background options', text: 'Background', cls: 'st-btn-bordered', onClick: () => openBackground() }))));
    if (p.page.unit !== 'px') {
      const bl = switchRow({ label: 'Print bleed included in PDF', value: p.page.bleed > 0, onChange: v => store.update(pr => { pr.page.bleed = v ? (PAGE_PRESETS[pr.page.presetId] ? PAGE_PRESETS[pr.page.presetId].bleed : 12.5) : 0; }) }); list.push(() => bl.set(P().page.bleed > 0));
      out.push(section('Print', bl.el, h('p', { class: 'st-hint' }, 'Bleed adds 0.125 in around the page so color runs to the trimmed edge. Crop marks come with the print PDF.')));
    }
    out.push(section('Select something', h('p', { class: 'st-hint' }, 'Click an element on the page to see its colors, effects and exact position here.')));
    return out;
  }

  // -------- selection kind + rebuild --------
  const kindOf = () => { const s = sel(); if (!s.length) return 'none'; if (s.length > 1) return 'multi'; return s[0].type; };
  function sigOf(kind) { const e = first(); return kind + '|' + store.selection().join(',') + '|' + (kind === 'image' ? canvas.cropId === (e && e.id) : '') + '|' + (kind === 'shape' ? e.kind : '') + '|' + (kind === 'icon' ? String(e.icon).startsWith('solid:') : ''); }
  function rebuildBar() {
    const kind = kindOf(), sig = sigOf(kind); if (sig === sigBar) return; sigBar = sig;
    barSyncs = []; const list = barSyncs;
    if (kind === 'none') {
      bar.replaceChildren(group(h('span', { class: 'st-ctx-note' }, [h('span', { class: 'st-hide-m' }, 'Nothing selected. Click an element to edit it, or add one from the left.'), h('span', { class: 'st-show-m' }, 'Tap an element to edit it, or add one from the tabs below.')])),
        h('span', { class: 'st-tgrow' }),
        group(colorButton(list, { label: 'Page background color', text: 'Page color', get: () => P().bg && !P().bg.image ? P().bg : null, set: (el, v) => { /* handled below */ }, gradient: true })));
      // page color edits the document background, not an element
      const pb = bar.querySelector('.st-swbtn'); const clone = pb.cloneNode(true); pb.replaceWith(clone); barSyncs.pop(); barSyncs.push(() => { const v = P().bg && !P().bg.image ? P().bg : null; clone.firstChild.style.background = v ? paintCss(v) : ''; clone.firstChild.classList.toggle('none', !v); });
      clone.addEventListener('click', () => colors.open(clone, { value: P().bg && !P().bg.image ? P().bg : '#ffffff', gradient: true, none: true, label: 'Page background color', onLive: v => store.live(p => { p.bg = deepClone(v); }), onCommit: v => { store.live(p => { p.bg = deepClone(v); }); store.commit(); } }));
      barSyncs.forEach(f => f());
      bar.append(group(tbtn(barSyncs, { icon: 'drawer', label: 'Page options', text: 'Details', cls: 'st-tb-text st-tb-details', pressed: () => drawerOpen, onClick: () => setDrawer(!drawerOpen) })));
    } else bar.replaceChildren(...toolbarFor(kind, list).filter(Boolean));
    barSyncs.forEach(f => f());
  }
  function rebuildDrawer() {
    if (!drawerOpen) { sigDraw = ''; return; }
    const kind = kindOf(), sig = sigOf(kind) + '|' + drawerFocus; if (sig === sigDraw) return; sigDraw = sig;
    drawSyncs = []; const list = drawSyncs; const e = first();
    const titles = { text: 'Text', shape: e && e.kind === 'line' ? 'Line' : 'Shape', image: 'Image', icon: 'Icon', qr: 'QR code', group: 'Group', multi: `${sel().length} elements`, none: 'Page' };
    const body = kind === 'none' ? pageDrawer(list) : kind === 'multi' || kind === 'group' ? [section('Appearance', slider2(list, 'Opacity', 0, 100, 1, () => first() && Math.round(num(first().opacity, 1) * 100), v => upd({ opacity: v / 100 }, 'opacity'), '', v => Math.round(v) + '%'))] : drawerFor(kind, list);
    drawer.replaceChildren(h('div', { class: 'st-drawer-h' }, h('h2', { class: 'st-drawer-t' }, titles[kind] || 'Details'), btn({ icon: 'x', label: 'Close details', cls: 'st-btn-quiet', onClick: () => setDrawer(false) })), h('div', { class: 'st-drawer-b' }, ...body));
    drawSyncs.forEach(f => f());
    if (drawerFocus) { const t = [...drawer.querySelectorAll('.st-sec-h')].find(x => new RegExp(drawerFocus === 'effects' || drawerFocus === 'styles' ? 'Styles' : 'Adjust', 'i').test(x.textContent)); if (t) t.scrollIntoView({ block: 'start' }); drawerFocus = ''; }
  }
  function setDrawer(open, focus) {
    drawerOpen = open; drawerFocus = focus || ''; drawer.hidden = !open; sigDraw = ''; sigBar = sigBar + '~'; rebuild(); store.emit('drawer', open);
  }
  const syncAll = () => { barSyncs.forEach(f => f()); drawSyncs.forEach(f => f()); };
  function rebuild() { rebuildBar(); rebuildDrawer(); }
  const syncThrottled = (() => { let q = false; return () => { if (q) return; q = true; requestAnimationFrame(() => { q = false; rebuild(); syncAll(); }); }; })();
  store.on('selection', syncThrottled); store.on('change', syncThrottled); canvas.on('crop', () => { sigBar += '~'; syncThrottled(); });
  rebuild();
  return { bar, drawer, setDrawer, get drawerOpen() { return drawerOpen; }, rebuild: syncThrottled, openFontPicker };
}
