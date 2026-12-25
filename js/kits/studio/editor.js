// Design Studio editor: mountStudio(container, cfg). See API-editor.md for the options and the studioApi it returns.
import { fetchLink, draggedLink } from '../../linkload.js';
import { newProject, PAGE_PRESETS, normalise } from './model.js';
import { renderSVG, warmFonts } from './render.js';
import { getPass, hasAccess, redeemReturn, PRICES } from './gate.js';
import { createStore } from './editor-state.js';
import { createOverlays, btn, segmented, switchRow, slider, numField, selectBox, uidl } from './editor-ui.js';
import { createColors } from './editor-colors.js';
import { createPicker } from './editor-pick.js';
import { createCanvas } from './editor-canvas.js';
import { createActions } from './editor-actions.js';
import { createInspector } from './editor-inspector.js';
import { createPanels } from './editor-panels.js';
import { createPaywall } from './editor-paywall.js';
import { h, ic, hasIcon, isTyping, sizeLabel, timeAgo, clamp, num, round, debounce, UNIT_PER_DU } from './editor-util.js';

const DEFAULT_TABS = ['templates', 'text', 'elements', 'images', 'background', 'layers'];
const SHORTCUTS = [
  ['Selecting', [['Click', 'Select an element'], ['Shift + click', 'Add to or remove from selection'], ['Drag on the page', 'Select with a box'], ['Tab / Shift + Tab', 'Next or previous element'], ['Ctrl + A', 'Select everything'], ['Esc', 'Deselect']]],
  ['Moving and sizing', [['Arrow keys', 'Nudge 1 unit (Shift: 10)'], ['Alt + arrow keys', 'Resize width or height'], ['[ and ]', 'Rotate 1 degree (Shift: 15)'], ['Shift + drag a corner', 'Keep proportions'], ['Alt + drag a handle', 'Resize from the centre'], ['Hold Alt while dragging', 'Turn snapping off'], ['Enter or double click', 'Edit text, crop image']]],
  ['Editing', [['Ctrl + Z', 'Undo'], ['Ctrl + Y or Ctrl + Shift + Z', 'Redo'], ['Ctrl + C, X, V', 'Copy, cut, paste'], ['Ctrl + D', 'Duplicate'], ['Delete', 'Delete the selection'], ['Ctrl + G / Ctrl + Shift + G', 'Group or ungroup'], ['Ctrl + ] / Ctrl + [', 'Bring forward or send backward'], ['Ctrl + Shift + ] / [', 'Bring to front or send to back']]],
  ['View', [['+ and -', 'Zoom in and out'], ['0', 'Fit the page on screen'], ['1', 'Zoom to 100%'], ['Space + drag', 'Move around the page'], ['Ctrl + scroll', 'Zoom at the pointer'], ['T', 'Add a heading'], ['?', 'Show this list']]],
];

export function mountStudio(container, cfg = {}) {
  cfg = { tool: 'logo', pages: [], ...cfg };
  const tool = cfg.tool;
  const root = h('div', { class: 'studio', 'data-tool': tool });
  container.append(root);
  // The tool page shell caps the width at 980px; the editor needs the whole column.
  const wrap = container.closest && container.closest('.wrap'); const wrapOld = wrap ? wrap.getAttribute('style') : null;
  if (wrap) wrap.style.cssText += ';max-width:none;padding:0';

  const store = createStore({ tool });
  function newBlank() { const pid = cfg.defaultPage || (cfg.pages[0] && cfg.pages[0].id); return newProject(tool, pid ? { presetId: pid } : {}); }
  const saved = !cfg.seed ? store.readSaved() : null;
  if (cfg.seed) store.set(cfg.seed);
  else if (saved) store.set(saved.project, { noSave: true });
  else store.set(newBlank(), { noSave: true });
  const overlays = createOverlays(root);
  const toast = (m, o) => overlays.toast(m, o);
  const say = overlays.say;
  const canvas = createCanvas({ store, root, say, onTextEdit: v => root.classList.toggle('st-textediting', v) });
  const actions = createActions({ store, canvas, cfg, toast, say });
  let panelsApi;
  const colors = createColors({ overlays, pickFromDesign: createPicker({ root, canvas, store, overlays }), getSwatches: () => ({ doc: actions.docColors(), brand: actions.brandColors(), sets: panelsApi ? panelsApi.panels.palSets() : [], grid: panelsApi ? panelsApi.panels.swatchGrid() : null }) });
  const fileInput = h('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp,image/svg+xml,image/gif', class: 'st-file', tabindex: '-1', 'aria-hidden': 'true' });
  const pickImageFile = () => new Promise(res => { const done = () => { fileInput.removeEventListener('change', onc); fileInput.removeEventListener('cancel', onx); }; const onc = () => { const f = fileInput.files[0]; fileInput.value = ''; done(); res(f || null); }; const onx = () => { done(); res(null); }; fileInput.addEventListener('change', onc); fileInput.addEventListener('cancel', onx); fileInput.click(); });

  // ---------- page size picker ----------
  function openPageSize(anchor) {
    const p = store.project, groups = {};
    (cfg.pages.length ? cfg.pages : Object.values(PAGE_PRESETS)).forEach(pg => { (groups[pg.group || 'Sizes'] ||= []).push(pg); });
    const body = h('div', { class: 'st-pagesize' });
    let unit = p.page.unit === 'px' ? 'px' : (p.page.unit || 'px'), keep = true;
    const conv = { in: v => v * 100, mm: v => v / 25.4 * 100, px: v => v }, back = { in: v => v / 100, mm: v => v * 25.4 / 100, px: v => v };
    const wIn = numField({ label: 'Width', min: 1, max: 9999, step: 0.1, value: round(back[unit](p.page.w), 2) }), hIn = numField({ label: 'Height', min: 1, max: 9999, step: 0.1, value: round(back[unit](p.page.h), 2) });
    const un = selectBox({ label: 'Unit', value: unit, options: [{ v: 'px', t: 'Pixels' }, { v: 'in', t: 'Inches' }, { v: 'mm', t: 'Millimetres' }], onChange: v => { const w = conv[unit](num(wIn.input.value)), hh = conv[unit](num(hIn.input.value)); unit = v; wIn.input.value = round(back[unit](w), 2); hIn.input.value = round(back[unit](hh), 2); } });
    const scale = switchRow({ label: 'Scale my design to fit the new size', value: true, onChange: v => { keep = v; } });
    const apply = h('button', { type: 'button', class: 'st-cta st-cta-primary st-cta-sm' }, 'Apply custom size');
    apply.addEventListener('click', () => { const w = Math.round(conv[unit](num(wIn.input.value))), hh = Math.round(conv[unit](num(hIn.input.value))); if (w < 50 || hh < 50 || w > 9000 || hh > 9000) { toast('Choose a size between 0.5 and 90 inches (or 50 to 9000 pixels) on each side.', { kind: 'err' }); return; } actions.setPage({ w, h: hh, unit, presetId: 'custom' }, { scale: keep }); pop.close(); });
    const list = h('div', { class: 'st-sizelist' }, Object.entries(groups).map(([g, items]) => h('div', { class: 'st-sizegrp' }, h('div', { class: 'st-lab' }, g), items.map(pg => {
      const on = p.page.presetId === pg.id; const b = h('button', { type: 'button', class: 'st-sizeopt' + (on ? ' on' : ''), 'aria-pressed': String(on) }, h('span', {}, pg.label), on ? ic('check') : null);
      b.addEventListener('click', () => { actions.setPage({ w: pg.w, h: pg.h, unit: pg.unit, presetId: pg.id, dpi: pg.dpi }, { scale: keep }); pop.close(); }); return b;
    }))));
    body.append(h('div', { class: 'st-pagesize-scroll' }, list), h('div', { class: 'st-pagesize-custom' }, h('div', { class: 'st-lab' }, 'Custom size'), h('div', { class: 'st-grid3' }, wIn.el, hIn.el, un.el), scale.el, apply));
    const pop = overlays.pop(anchor, body, { label: 'Page size', cls: 'st-pop-pagesize' });
    return pop;
  }
  function openBackground() { selectTab('background'); }

  // ---------- inspector, panels, paywall ----------
  const inspector = createInspector({ store, actions, canvas, overlays, colors, cfg, openPageSize, openBackground, pickImageFile });
  panelsApi = createPanels({ store, actions, canvas, overlays, colors, cfg, openPageSize, pickImageFile });
  let api;
  const runExport = async (sku, pass) => { if (!cfg.onExport) { toast('Downloads are not available in this tool yet.', { kind: 'err' }); return; } await cfg.onExport(sku, api, pass); store.emit('export', { sku }); };
  const paywall = createPaywall({ store, cfg, overlays, getApi: () => api, runExport });

  // ---------- top bar ----------
  const nameIn = h('input', { class: 'st-name', type: 'text', 'aria-label': 'Design name', maxlength: 80, autocomplete: 'off', spellcheck: 'false' });
  nameIn.addEventListener('input', () => actions.setName(nameIn.value)); nameIn.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') nameIn.blur(); });
  nameIn.addEventListener('blur', () => { if (!nameIn.value.trim()) { nameIn.value = store.project.name; } });
  const sizeBtn = h('button', { type: 'button', class: 'st-sizebtn', 'aria-haspopup': 'dialog', 'aria-label': 'Page size' }, ic('resize'), h('span', { class: 'st-sizebtn-t' }), ic('chevD'));
  sizeBtn.addEventListener('click', () => openPageSize(sizeBtn));
  const undoB = btn({ icon: 'undo', label: 'Undo', title: 'Undo (Ctrl+Z)', cls: 'st-btn-top', onClick: () => store.undo() }), redoB = btn({ icon: 'redo', label: 'Redo', title: 'Redo (Ctrl+Y)', cls: 'st-btn-top', onClick: () => store.redo() });
  const previewB = h('button', { type: 'button', class: 'st-cta st-cta-quiet st-cta-top', 'aria-haspopup': 'dialog' }, ic('eye'), h('span', {}, 'Preview'));
  const dlB = h('button', { type: 'button', class: 'st-cta st-cta-gold st-cta-top st-dl', 'aria-haspopup': 'dialog' }, ic('download'), h('span', { class: 'st-dl-t' }, 'Export'), h('span', { class: 'st-dl-p' }));
  dlB.addEventListener('click', () => paywall.open());
  const helpB = btn({ icon: 'keyboard', label: 'Keyboard shortcuts', title: 'Keyboard shortcuts (?)', cls: 'st-btn-top st-hide-m', onClick: () => openShortcuts() });
  const top = h('header', { class: 'st-top' }, h('div', { class: 'st-brand', 'aria-hidden': 'true' }, h('span', { class: 'st-mark' }, ic('sparkle')), h('span', { class: 'st-brand-t' }, cfg.title || 'Design Studio')),
    h('div', { class: 'st-namewrap' }, nameIn), sizeBtn, h('span', { class: 'st-grow' }), undoB, redoB, helpB, previewB, dlB);

  function paintTop() {
    const p = store.project; if (!p) return;
    if (nameIn.getRootNode().activeElement !== nameIn) nameIn.value = p.name || '';
    sizeBtn.querySelector('.st-sizebtn-t').textContent = sizeLabel(p.page);
    undoB.disabled = !store.canUndo(); redoB.disabled = !store.canRedo();
    const prods = (cfg.products && cfg.products.length ? cfg.products : [{ sku: 'export', price: PRICES.export }]);
    const unlocked = prods.some(x => hasAccess(p.id, x.sku));
    dlB.querySelector('.st-dl-p').textContent = unlocked ? 'Unlocked' : '';
    dlB.classList.toggle('st-unlocked', unlocked);
    dlB.setAttribute('aria-label', unlocked ? 'Export and download. Your pass for this design is active.' : 'Export and download');
  }

  // ---------- rail + panels ----------
  const extra = cfg.extraTabs || [];
  const tabIds = (cfg.tabs && cfg.tabs.length ? cfg.tabs : DEFAULT_TABS).map(id => (id === 'uploads' ? 'images' : id)); // the Uploads panel is registered as 'images'
  for (const t of extra) if (!tabIds.includes(t.id)) tabIds.push(t.id);
  const tabDefs = tabIds.map(id => { const x = extra.find(e => e.id === id); if (x) return { id, label: x.label || id, icon: x.icon && (hasIcon(x.icon) || String(x.icon).startsWith('<')) ? x.icon : 'sparkle', extra: x }; const d = panelsApi.defs[id]; return d ? { id, label: d[0], icon: d[1] } : null; }).filter(Boolean);
  const rail = h('nav', { class: 'st-rail', role: 'tablist', 'aria-orientation': 'vertical', 'aria-label': 'Design tools' });
  const panelWrap = h('div', { class: 'st-panelwrap', hidden: true });
  const closeSheet = btn({ icon: 'x', label: 'Close panel', cls: 'st-btn-quiet st-sheet-x', onClick: () => closePanel() });
  panelWrap.append(closeSheet);
  const panelEls = {}, mounted = {}; let activeTab = null; const railBtns = {};
  tabDefs.forEach(t => {
    const b = h('button', { type: 'button', class: 'st-tab', role: 'tab', id: 'st-tab-' + t.id, 'aria-selected': 'false', 'aria-controls': 'st-panel-' + t.id, tabindex: '-1' }, ic(t.icon), h('span', { class: 'st-tab-t' }, t.label));
    b.addEventListener('click', () => { if (activeTab === t.id) closePanel(); else selectTab(t.id); });
    rail.append(b); railBtns[t.id] = b;
    let el = panelsApi.panels[t.id] && panelsApi.panels[t.id].el;
    if (!el) { el = h('div', { class: 'st-panel', id: 'st-panel-' + t.id, role: 'tabpanel', hidden: true }, h('div', { class: 'st-panel-h' }, h('h2', { class: 'st-panel-t' }, t.label)), h('div', { class: 'st-panel-b st-extra', 'data-tab': t.id })); }
    panelEls[t.id] = el; panelWrap.append(el); el.setAttribute('aria-labelledby', 'st-tab-' + t.id);
  });
  rail.addEventListener('keydown', e => {
    if (!/^Arrow(Up|Down|Left|Right)$|^Home$|^End$/.test(e.key)) return; e.preventDefault();
    const ids = tabDefs.map(t => t.id), i = ids.indexOf(document.activeElement && root.getRootNode().activeElement ? root.getRootNode().activeElement.id.replace('st-tab-', '') : ''); let n = i < 0 ? 0 : i;
    if (e.key === 'Home') n = 0; else if (e.key === 'End') n = ids.length - 1; else n = (i + (/Down|Right/.test(e.key) ? 1 : -1) + ids.length) % ids.length;
    railBtns[ids[n]].focus();
  });
  function selectTab(id) {
    if (!panelEls[id]) return; activeTab = id; panelWrap.hidden = false;
    for (const t of tabDefs) { const on = t.id === id; panelEls[t.id].hidden = !on; railBtns[t.id].setAttribute('aria-selected', String(on)); railBtns[t.id].tabIndex = on ? 0 : -1; }
    const ex = tabDefs.find(t => t.id === id).extra;
    if (ex && !mounted[id]) { mounted[id] = true; try { const r = ex.mount(panelEls[id].querySelector('.st-extra'), api); if (r && typeof r.then === 'function') r.catch(e => console.error(e)); } catch (e) { console.error(e); panelEls[id].querySelector('.st-extra').append(h('p', { class: 'st-empty' }, 'This panel could not load. Refresh the page and try again.')); } }
    const hk = panelsApi.hooks[id]; if (hk) Promise.resolve(hk()).catch(e => console.error(e));
    root.classList.add('st-panel-open'); store.emit('panel', id); setTimeout(() => canvas.fitMode && canvas.fit(), 0);
  }
  function closePanel() { activeTab = null; panelWrap.hidden = true; root.classList.remove('st-panel-open'); for (const t of tabDefs) { panelEls[t.id].hidden = true; railBtns[t.id].setAttribute('aria-selected', 'false'); railBtns[t.id].tabIndex = 0; } setTimeout(() => canvas.fitMode && canvas.fit(), 0); }

  // ---------- floating bar: undo, zoom, view ----------
  const zoomTxt = h('button', { type: 'button', class: 'st-zoomtxt', 'aria-haspopup': 'menu', 'aria-label': 'Zoom level' }, '100%');
  const zoomMenu = () => {
    const items = [['Fit to screen', () => canvas.fit()], ['50%', () => canvas.setZoom(.5)], ['100%', () => canvas.setZoom(1)], ['200%', () => canvas.setZoom(2)]];
    overlays.pop(zoomTxt, h('div', { class: 'st-menu', role: 'menu' }, items.map(([l, f]) => { const b = h('button', { type: 'button', role: 'menuitem', class: 'st-menuitem' }, l); b.addEventListener('click', () => { f(); overlays.closePop(); }); return b; })), { label: 'Zoom', cls: 'st-pop-menu', noSheet: true });
  };
  zoomTxt.addEventListener('click', zoomMenu);
  const handB = btn({ icon: 'hand', label: 'Pan tool. Drag to move around the page', title: 'Pan (H)', cls: 'st-btn-float', pressed: false, onClick: () => { canvas.setHand(!canvas.hand); } });
  canvas.on('hand', v => handB.setAttribute('aria-pressed', String(v)));
  const viewB = btn({ icon: 'grid', label: 'View options', title: 'View options', cls: 'st-btn-float', onClick: (e, b) => {
    const s = canvas.settings, body = h('div', { class: 'st-viewmenu' });
    const sw = (label, key) => { const r = switchRow({ label, value: s[key], onChange: v => { canvas.setSetting(key, v); store.emit('view'); } }); return r.el; };
    body.append(sw('Snap to edges and centres', 'snap'), sw('Show rulers', 'rulers'), sw('Show grid', 'grid'), sw('Show safe margins', 'safe'), sw('Dark workspace', 'dark'));
    overlays.pop(b, body, { label: 'View options', cls: 'st-pop-narrow' });
  } });
  const floatBar = h('div', { class: 'st-float', role: 'toolbar', 'aria-label': 'View' },
    btn({ icon: 'undo', label: 'Undo', title: 'Undo', cls: 'st-btn-float st-fl-undo', onClick: () => store.undo() }), btn({ icon: 'redo', label: 'Redo', title: 'Redo', cls: 'st-btn-float st-fl-redo', onClick: () => store.redo() }), h('span', { class: 'st-fsep' }),
    btn({ icon: 'minus', label: 'Zoom out', title: 'Zoom out (-)', cls: 'st-btn-float st-fz', onClick: () => canvas.zoomBy(.8) }), zoomTxt, btn({ icon: 'plus', label: 'Zoom in', title: 'Zoom in (+)', cls: 'st-btn-float st-fz', onClick: () => canvas.zoomBy(1.25) }),
    btn({ icon: 'fit', label: 'Fit page to screen', title: 'Fit (0)', cls: 'st-btn-float st-fz', onClick: () => canvas.fit() }), h('span', { class: 'st-fsep' }), handB, viewB);
  const upd = () => { zoomTxt.textContent = Math.round(canvas.zoom * 100) + '%'; };
  canvas.on('view', upd);
  const undoFl = floatBar.querySelector('.st-fl-undo'), redoFl = floatBar.querySelector('.st-fl-redo');

  // ---------- stage wrap, banner, drop ----------
  const banner = h('div', { class: 'st-banner', role: 'status', hidden: true });
  const dropHint = h('div', { class: 'st-drophint', hidden: true, 'aria-hidden': 'true' }, ic('upload'), h('strong', {}, 'Drop to add your image'));
  const stageWrap = h('div', { class: 'st-stagewrap' }, canvas.el, banner, floatBar, dropHint);
  ['dragenter', 'dragover'].forEach(ev => stageWrap.addEventListener(ev, e => { if (e.dataTransfer && [...e.dataTransfer.types].some(t => t === 'Files' || t === 'text/uri-list')) { e.preventDefault(); dropHint.hidden = false; } }));
  stageWrap.addEventListener('dragleave', e => { if (!stageWrap.contains(e.relatedTarget)) dropHint.hidden = true; });
  stageWrap.addEventListener('drop', async e => { e.preventDefault(); dropHint.hidden = true; if (e.dataTransfer && e.dataTransfer.files.length) { await actions.addFiles(e.dataTransfer.files); if (activeTab === 'images') panelsApi.hooks.images(); return; }
    const link = draggedLink(e); if (!link) return; // a picture dragged over from another web page
    say('Opening the picture.');
    try { await actions.addFiles([await fetchLink(link, { accept: fileInput.accept })]); if (activeTab === 'images') panelsApi.hooks.images(); } catch (err) { toast(err.message, { kind: 'err', ms: 7000 }); }
  });
  const work = h('div', { class: 'st-work' }, inspector.bar, stageWrap);
  const startEl = h('div', { class: 'st-start', hidden: true });
  const main = h('div', { class: 'st-main' }, rail, panelWrap, work, inspector.drawer, startEl);
  root.append(top, main, fileInput);

  // ---------- dialogs ----------
  function openShortcuts() {
    const body = h('div', { class: 'st-keys' }, SHORTCUTS.map(([g, rows]) => h('section', { class: 'st-keys-g' }, h('h3', { class: 'st-sec-h' }, g), h('dl', {}, rows.map(([k, d]) => h('div', { class: 'st-keyrow' }, h('dt', {}, ...k.split(' + ').flatMap((p, i) => i ? [' + ', h('kbd', {}, p)] : [h('kbd', {}, p)])), h('dd', {}, d)))))));
    overlays.dialog({ title: 'Keyboard shortcuts', cls: 'st-dlg-wide', body });
  }
  previewB.addEventListener('click', async () => {
    const p = store.project; let out; try { out = await renderSVG(p, { scale: 1 }); } catch (e) { toast('The preview could not be drawn.', { kind: 'err' }); return; }
    const url = URL.createObjectURL(new Blob([out.svg], { type: 'image/svg+xml' }));
    const stageBox = h('div', { class: 'st-prev-stage' }, h('img', { src: url, alt: `Preview of ${p.name}`, class: 'st-prev-img', style: `aspect-ratio:${p.page.w} / ${p.page.h}` }));
    const mock = (cfg.mockups || []); let body = stageBox;
    if (mock.length) {
      const holder = h('div', { class: 'st-prev-holder' }, stageBox);
      const seg = segmented({ label: 'Preview style', value: 'flat', options: [{ v: 'flat', text: 'Design' }, ...mock.map(m => ({ v: m.id, text: m.label }))], onChange: v => { if (v === 'flat') holder.replaceChildren(stageBox); else { const m = mock.find(x => x.id === v); try { holder.replaceChildren(m.render(out.svg, p, api)); } catch (e) { holder.replaceChildren(h('p', { class: 'st-empty' }, 'That preview could not be built.')); } } } });
      body = h('div', {}, h('div', { class: 'st-prev-seg' }, seg.el), holder);
    }
    const d = overlays.dialog({ title: 'Preview', cls: 'st-dlg-wide st-dlg-preview', body: h('div', { class: 'st-prev' }, body, h('p', { class: 'st-hint' }, mock.length ? 'You download the design on its own, without the mockup. Editing and previewing are free.' : 'This is exactly what you will download. Editing and previewing are free.')), actions: [{ label: 'Keep editing', onClick: c => c() }, { label: 'Download', primary: true, icon: 'download', onClick: c => { c(); paywall.open(); } }], onClose: () => URL.revokeObjectURL(url) });
  });

  // ---------- layout classes (container width, not viewport) ----------
  const ro = new ResizeObserver(() => { const w = root.clientWidth; root.classList.toggle('st-m', w <= 700); root.classList.toggle('st-s', w > 700 && w <= 1100); root.classList.toggle('st-touch', matchMedia('(pointer:coarse)').matches); });
  ro.observe(root);
  const ro2 = new ResizeObserver(() => { root.classList.toggle('st-tight', work.clientWidth < 1060); }); ro2.observe(work);
  store.on('template-applied', () => { if (root.classList.contains('st-m')) closePanel(); });
  const drawerWide = () => { root.classList.toggle('st-drawer-open', inspector.drawerOpen); if (inspector.drawerOpen && root.classList.contains('st-s') && activeTab) closePanel(); };
  store.on('drawer', () => { drawerWide(); setTimeout(() => canvas.fitMode && canvas.fit(), 0); });

  // ---------- keyboard + clipboard ----------
  const ctrl = e => e.ctrlKey || e.metaKey;
  root.addEventListener('keydown', e => {
    if (root.classList.contains('st-modal')) return;
    const t = e.composedPath ? e.composedPath()[0] : e.target;
    if (isTyping(t) || (t.closest && t.closest('.st-te'))) return;
    const k = e.key.toLowerCase();
    if (e.key === '?' || (e.key === '/' && e.shiftKey)) { e.preventDefault(); openShortcuts(); return; }
    if (ctrl(e)) {
      if (k === 'z') { e.preventDefault(); e.shiftKey ? store.redo() : store.undo(); return; }
      if (k === 'y') { e.preventDefault(); store.redo(); return; }
      if (k === 'c') { if (actions.copy()) { e.preventDefault(); toast('Copied'); } return; }
      if (k === 'x') { e.preventDefault(); actions.cut(); return; }
      if (k === 'v') return; // handled by the paste event
      if (k === 'd') { e.preventDefault(); actions.duplicate(); return; }
      if (k === 'a') { e.preventDefault(); actions.selectAll(); return; }
      if (k === 'g') { e.preventDefault(); e.shiftKey ? actions.ungroup() : actions.group(); return; }
      if (k === 's') { e.preventDefault(); store.flushSave(); toast('Saved on this device. Your design is also kept automatically.'); return; }
      if (e.key === ']' || e.key === '[') { e.preventDefault(); actions.order(e.shiftKey ? (e.key === ']' ? 'front' : 'back') : (e.key === ']' ? 'forward' : 'backward')); return; }
      return;
    }
    if (e.key === 'Delete' || e.key === 'Backspace') { if (store.selection().length) { e.preventDefault(); actions.remove(); } return; }
    if (k === 'h' && !e.altKey) { canvas.setHand(!canvas.hand); return; }
    if (k === 'v' && !e.altKey) { canvas.setHand(false); return; }
    if (k === 't' && !e.altKey && !e.shiftKey) { e.preventDefault(); const el = actions.addText('heading'); canvas.startTextEdit(el.id); return; }
    if (t === canvas.el || t === root || t === document.body) { if (canvas.onKey(e)) return; }
  });
  root.addEventListener('keyup', e => canvas.onKeyUp(e));
  root.addEventListener('paste', async e => {
    const t = e.composedPath ? e.composedPath()[0] : e.target; if (isTyping(t)) return;
    const files = [...(e.clipboardData ? e.clipboardData.files : [])].filter(f => f.type.startsWith('image/'));
    if (files.length) { e.preventDefault(); await actions.addFiles(files); if (activeTab === 'images') panelsApi.hooks.images(); return; }
    if (actions.paste()) e.preventDefault();
  });

  // ---------- store events -> chrome ----------
  const paint = (() => { let q = false; return () => { if (q) return; q = true; requestAnimationFrame(() => { q = false; paintTop(); undoFl.disabled = undoB.disabled; redoFl.disabled = redoB.disabled; }); }; })();
  store.on('history', paint); store.on('change', paint); store.on('selection', () => {
    const s = store.selected(); if (s.length === 1) say(`Selected ${s[0].type === 'text' ? 'text ' + s[0].text.slice(0, 30) : s[0].type}.`); else if (s.length > 1) say(`${s.length} elements selected.`);
    if (root.classList.contains('st-m') && s.length && activeTab && activeTab !== 'layers') closePanel();
  });
  store.on('savefail', () => toast('Your browser has no room left to keep this design. Download it before you close the page.', { kind: 'err', ms: 7000 }));
  store.on('change', d => { if (d && d.kind === 'load') { startEl.hidden = true; setTimeout(() => canvas.fit(), 0); warmFonts(store.project).catch(() => {}); } });
  store.on('toast', m => toast(m));

  // ---------- start ----------
  if (saved && saved.project && saved.project.els && saved.project.els.length) {
    const nb = btn({ text: 'Start a new design', label: 'Start a new design', cls: 'st-btn-link', onClick: () => { startNew(); } }), x = btn({ icon: 'x', label: 'Dismiss', cls: 'st-btn-quiet', onClick: () => { banner.hidden = true; } });
    banner.replaceChildren(ic('info'), h('span', {}, `Picked up where you left off, edited ${timeAgo(saved.savedAt)}.`), nb, x); banner.hidden = false; setTimeout(() => { banner.hidden = true; }, 14000);
  }
  function startNew() {
    store.clearSaved(); banner.hidden = true; store.set(newBlank());
    if (cfg.start) { startEl.hidden = false; startEl.replaceChildren(); try { cfg.start(startEl, api); } catch (e) { console.error(e); startEl.hidden = true; } }
  }
  const firstTab = (cfg.templates && cfg.templates.items && cfg.templates.items.length) ? tabDefs.find(t => t.id === 'templates') : tabDefs.find(t => t.id === 'text');
  const narrow = () => root.clientWidth <= 700;
  paintTop(); canvas.schedule(); panelsApi.loadData().then(() => { paintTop(); }).catch(() => {});
  requestAnimationFrame(() => {
    root.classList.toggle('st-m', root.clientWidth <= 700); root.classList.toggle('st-s', root.clientWidth > 700 && root.clientWidth <= 1100);
    if (!cfg.seed && !saved && cfg.start) { startEl.hidden = false; try { cfg.start(startEl, api); } catch (e) { console.error(e); startEl.hidden = true; } }
    else if (firstTab && !narrow() && !(saved && saved.project.els.length)) selectTab(firstTab.id);
    else if (tabDefs[0] && !narrow()) { railBtns[tabDefs[0].id].tabIndex = 0; }
    if (!activeTab && tabDefs[0]) railBtns[tabDefs[0].id].tabIndex = 0;
    canvas.fit(); upd();
  });

  // ---------- coming back from checkout ----------
  (async () => {
    let info = null; try { info = await redeemReturn(); } catch (e) { console.error(e); }
    if (!info) return;
    try { const pend = JSON.parse(localStorage.getItem('es-studio:pending') || 'null'); const pr = pend && (pend.project || pend); if (pr && pr.els && pr.id && store.project.id !== pr.id) store.set(pr); } catch (e) { /* the gate already restored it */ }
    paintTop(); toast('Payment confirmed. Preparing your download...');
    try { await runExport(info.sku, getPass(store.project.id) || info); } catch (e) { console.error(e); toast('Your payment is confirmed. Press Download to get your files.', { kind: 'err', ms: 6000 }); }
  })();

  // ---------- public API ----------
  api = {
    project: () => store.project,
    set: (p, o) => { store.set(p, o); },
    update: (fn, o) => store.update(fn, o),
    add: (el, o) => actions.add(el, o),
    remove: ids => actions.remove(ids),
    select: ids => store.select(ids), selection: () => store.selection(),
    undo: () => store.undo(), redo: () => store.redo(),
    render: opts => renderSVG(store.project, opts),
    toast, openExport: () => paywall.open(),
    on: (evt, fn) => (evt === 'view' || evt === 'zoom' ? canvas.on('view', fn) : store.on(evt, fn)),
    // extras for the tool wrappers
    container: root, cfg, store, actions, canvas, colors, overlays,
    openPanel: id => selectTab(id), closePanel,
    applyTemplate: (t, o) => actions.applyTemplate(t, o),
    setBrand: b => actions.setBrand(b), brand: () => actions.brand(),
    setPage: (spec, o) => actions.setPage(spec, o),
    addText: (kind, o) => actions.addText(kind, o), addShape: (k, o) => actions.addShape(k, o), addIcon: (id, o) => actions.addIcon(id, o), addQR: (d, o) => actions.addQR(d, o),
    addImage: (src, w, hh, o) => actions.addImage(src, w, hh, o), addImageFile: (f, o) => actions.addImageFile(f, o),
    setBackground: bg => actions.setBackground(bg), setName: n => actions.setName(n),
    newProject: () => startNew(),
    pickColor: (anchor, o) => colors.open(anchor, o),
    dialog: o => overlays.dialog(o), popover: (a, c, o) => overlays.pop(a, c, o),
    fit: () => canvas.fit(), zoom: z => (z == null ? canvas.zoom : canvas.setZoom(z)),
    hasAccess: sku => hasAccess(store.project.id, sku), pass: () => getPass(store.project.id),
    closeStart: () => { startEl.hidden = true; },
    settled: () => canvas.settled(),
  };
  try { if (cfg.onReady) cfg.onReady(api); } catch (e) { console.error(e); }
  return {
    destroy() { ro.disconnect(); ro2.disconnect(); canvas.destroy(); overlays.destroy(); store.flushSave(); root.remove(); if (wrap) { if (wrapOld == null) wrap.removeAttribute('style'); else wrap.setAttribute('style', wrapOld); } },
    getProject: () => store.project, setProject: (p, o) => store.set(p, o), api,
  };
}
