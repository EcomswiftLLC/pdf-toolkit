// Design Studio: Meme and Sticker Maker, editor side panels (part 2: Meme text, Emoji art, Pack).
import { h, ic, debounce, clamp, fingerprint } from './editor-util.js';
import { btn, switchRow, slider } from './editor-ui.js';
import { newEl, newProject, uid } from './model.js';
import { renderSVG } from './render.js';
import { MEME_STYLES, STICKER_ART, STICKER_CATS as ART_CATS } from './data/stickers.js';
import { STICKER_PACK_IDEAS } from './templates-sticker.js';
import { sec, cta, rafOnce, colorChoices, isEdge } from './sticker-panels.js';

const deep = o => JSON.parse(JSON.stringify(o));
const r1 = v => Math.round(v * 100) / 100;
export const PACK_MAX = 12;

// ------------------------------------------------------------------ MEME TEXT
function scaledStyle(style, size) {
  const k = size / style.props.size, p = deep(style.props);
  if (p.stroke) p.stroke.w = r1(p.stroke.w * k);
  if (p.bg) { p.bg.padX = r1(p.bg.padX * k); p.bg.padY = r1(p.bg.padY * k); p.bg.radius = r1(p.bg.radius * k); }
  if (p.shadow) { p.shadow.x = r1(p.shadow.x * k); p.shadow.y = r1(p.shadow.y * k); p.shadow.blur = r1(p.shadow.blur * k); }
  p.size = size;
  return p;
}
const pageUnit = pg => Math.max(0.35, Math.min(pg.w, pg.h) / 1080);
const thumbCache = new Map();
async function styleThumb(style) {
  if (thumbCache.has(style.id)) return thumbCache.get(style.id);
  const P = style.props, light = typeof P.fill === 'string' && /^#(?:[0-9a-f]{6})/i.test(P.fill) && parseInt(P.fill.slice(1, 3), 16) * 0.3 + parseInt(P.fill.slice(3, 5), 16) * 0.59 + parseInt(P.fill.slice(5, 7), 16) * 0.11 < 110;
  const pr = newProject('sticker', { w: 420, h: 120, presetId: 'custom' });
  pr.bg = light ? '#E9ECF5' : '#2B3050';
  const sz = Math.min(P.size, 56), pp = scaledStyle(style, sz);
  pr.els.push(newEl('text', { ...pp, text: style.sample, x: 14, y: 0, w: 392, h: 120, fit: 'shrink', autoH: false, valign: 'middle', align: 'center', name: 'Sample' }));
  const out = await renderSVG(pr, { forThumb: true });
  const url = URL.createObjectURL(new Blob([out.svg], { type: 'image/svg+xml' }));
  thumbCache.set(style.id, url); return url;
}

// A new caption element placed for the page: kind 'top' | 'bottom' | 'free'.
export function captionEl(pg, kind, styleId = 'classic-impact', text) {
  const u = pageUnit(pg), st = MEME_STYLES.find(s => s.id === styleId) || MEME_STYLES[0];
  const size = Math.round(Math.max(20, st.props.size * u)), hh = Math.round(size * 1.6), w = Math.round(pg.w * 0.92), m = Math.round(Math.min(pg.w, pg.h) * 0.04);
  const y = kind === 'top' ? m : kind === 'bottom' ? pg.h - m - hh : Math.round((pg.h - hh) / 2);
  const def = kind === 'top' ? 'TOP TEXT' : kind === 'bottom' ? 'BOTTOM TEXT' : 'Your caption';
  return newEl('text', { ...scaledStyle(st, size), text: text || def, name: kind === 'top' ? 'Caption top' : kind === 'bottom' ? 'Caption bottom' : 'Caption', x: Math.round((pg.w - w) / 2), y, w, h: hh, fit: 'shrink', autoH: false, valign: kind === 'top' ? 'top' : kind === 'bottom' ? 'bottom' : 'middle' });
}

export function memeTextPanel(api) {
  return function mount(root) {
    const texts = () => api.store.selected().filter(e => e.type === 'text');
    const one = () => texts()[0] || null;
    const upd = (fn, coalesce) => { const ids = texts().map(e => e.id); if (!ids.length) return; api.update(p => { for (const e of p.els) if (ids.includes(e.id)) fn(e, p); }, { ids, coalesce: coalesce ? 'mt' + ids.join('') : undefined }); };

    const addCaption = (kind, styleId) => {
      const el = captionEl(api.project().page, kind, styleId || lastStyle);
      api.add(el, { keepPos: true }); api.select([el.id]); setTimeout(() => ta.focus(), 50);
    };
    let lastStyle = 'classic-impact';
    const ta = h('textarea', { class: 'sk-cap', 'aria-label': 'Caption text', rows: 3, placeholder: 'Type your caption', maxlength: 300 });
    ta.addEventListener('input', () => upd(e => { e.text = ta.value; }, true));
    ta.addEventListener('keydown', e => e.stopPropagation());
    const up = switchRow({ label: 'Capital letters', value: false, onChange: v => upd(e => { e.upper = v; }) });
    const fit = switchRow({ label: 'Auto-fit to one line', value: true, onChange: v => upd((e, p) => { if (v) { e.fit = 'shrink'; e.autoH = false; e.h = Math.max(e.h, e.size * 1.5); e.valign = e.valign || 'middle'; } else { e.fit = 'none'; e.autoH = true; } }) });
    const size = slider({ label: 'Text size', min: 12, max: 320, step: 1, value: 72, fmt: v => String(Math.round(v)), onInput: v => upd(e => { const k = v / e.size; e.size = v; if (e.stroke) e.stroke.w = r1(e.stroke.w * k); if (e.bg) { e.bg.padX *= k; e.bg.padY *= k; e.bg.radius *= k; } if (e.shadow) { e.shadow.x *= k; e.shadow.y *= k; e.shadow.blur *= k; } if (!e.autoH) e.h = Math.max(e.h, v * 1.4); }, true) });
    const stroke = slider({ label: 'Outline thickness', min: 0, max: 40, step: 0.5, value: 6, fmt: v => String(Math.round(v * 10) / 10), onInput: v => upd(e => { e.stroke = v > 0 ? { color: (e.stroke && e.stroke.color) || '#000000', w: v } : null; }, true) });
    const shadowS = slider({ label: 'Shadow softness', min: 0, max: 40, step: 1, value: 0, fmt: v => v ? String(Math.round(v)) : 'Off', onInput: v => upd(e => { e.shadow = v > 0 ? { x: 0, y: Math.round(v * 0.35), blur: v, color: (e.shadow && e.shadow.color) || '#00000099' } : null; }, true) });
    const txtCol = colorChoices(api, { label: 'Text colour', value: () => { const e = one(); return e && typeof e.fill === 'string' ? e.fill : '#FFFFFF'; }, presets: [['#FFFFFF', 'White'], ['#111111', 'Black'], ['#FFD23F', 'Yellow'], ['#FF4D8D', 'Pink'], ['#7DD3FC', 'Sky']], onPick: (c, live) => upd(e => { e.fill = c; }, !!live) });
    const olCol = colorChoices(api, { label: 'Outline colour', value: () => { const e = one(); return e && e.stroke ? e.stroke.color : '#000000'; }, presets: [['#000000', 'Black'], ['#FFFFFF', 'White'], ['#E8262B', 'Red'], ['#1B2342', 'Navy']], onPick: (c, live) => upd(e => { e.stroke = { color: c, w: (e.stroke && e.stroke.w) || 6 }; }, !!live) });
    const none = h('p', { class: 'sk-note' }, 'Select a caption on the page to edit it, or add one below.');
    const edit = h('div', {}, h('div', { class: 'st-lab', style: 'margin-bottom:5px' }, 'Caption'), ta, up.el, fit.el, size.el, h('div', { class: 'st-lab', style: 'margin-top:12px' }, 'Text colour'), txtCol.el, stroke.el, h('div', { class: 'st-lab', style: 'margin-top:12px' }, 'Outline colour'), olCol.el, shadowS.el);

    const styleList = h('div', { class: 'sk-styles', role: 'list', 'aria-label': 'Caption styles' });
    const cats = [...new Set(MEME_STYLES.map(s => s.cat))];
    const label = { classic: 'Classic', label: 'Labels', sticker: 'Sticker', stylised: 'Stylised', minimal: 'Minimal' };
    let filter = 'all';
    const chips = h('div', { class: 'st-chips', role: 'group', 'aria-label': 'Style groups' }, ['all', ...cats].map(c => { const b = h('button', { type: 'button', class: 'st-chip', 'aria-pressed': String(c === 'all') }, c === 'all' ? 'All' : (label[c] || c)); b.addEventListener('click', () => { filter = c; chips.querySelectorAll('.st-chip').forEach(x => x.setAttribute('aria-pressed', String(x === b))); paintStyles(); }); return b; }));
    function paintStyles() {
      styleList.replaceChildren(...MEME_STYLES.filter(s => filter === 'all' || s.cat === filter).map(s => {
        const img = h('img', { alt: '', width: 420, height: 120 }); styleThumb(s).then(u => { img.src = u; }).catch(() => {});
        const b = h('button', { type: 'button', class: 'sk-style', role: 'listitem', 'aria-label': 'Apply style ' + s.name }, img, h('small', {}, s.name));
        b.addEventListener('click', () => { lastStyle = s.id; if (texts().length) upd(e => { Object.assign(e, { stroke: null, shadow: null, bg: null }, scaledStyle(s, e.size)); }); else addCaption('free', s.id); });
        return b;
      }));
    }
    paintStyles();

    root.append(
      sec('Captions', 'Add the classic top and bottom text, or a free caption you can drag anywhere.', h('div', { class: 'sk-row' }, cta('Top', 'plus', 'st-cta-quiet', () => addCaption('top')), cta('Bottom', 'plus', 'st-cta-quiet', () => addCaption('bottom')), cta('Free caption', 'plus', 'st-cta-quiet', () => addCaption('free')))),
      sec('Edit caption', null, none, edit),
      sec('Styles', 'Pick one to restyle the selected caption, or to add a new one.', chips, styleList));
    const sync = rafOnce(() => {
      const e = one(); none.hidden = !!e; edit.hidden = !e; if (!e) return;
      if (ta.getRootNode().activeElement !== ta) ta.value = e.text;
      up.set(!!e.upper); fit.set(e.fit === 'shrink'); size.set(e.size); stroke.set(e.stroke ? e.stroke.w : 0); shadowS.set(e.shadow ? e.shadow.blur : 0);
      txtCol.set(typeof e.fill === 'string' ? e.fill : ''); olCol.set(e.stroke ? e.stroke.color : '');
    });
    api.on('selection', sync); api.on('change', sync); sync();
  };
}

// ------------------------------------------------------------------ EMOJI ART
const svgUrl = s => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s);
// art + shared white die-cut border (same construction as the templates: a fat white stroke behind the colours)
export function artDataUrl(id, size, cut) {
  const art = STICKER_ART[id]; if (!art) return null;
  const m = cut > 0 ? Math.ceil(cut + 4) : 0, S = size + 2 * m, k = size / 100, tf = `translate(${S / 2} ${S / 2}) scale(${k}) translate(-50 -50)`, f = (2 * cut) / k;
  const css = cut > 0 ? `<style>.w path,.w circle,.w ellipse,.w rect,.w polygon{fill:#fff!important;stroke:#fff!important;stroke-width:${r1(f + 3)}px!important;stroke-linejoin:round!important;stroke-linecap:round!important;opacity:1!important}.w [fill="none"]{stroke-width:${r1(f + 7)}px!important}</style>` : '';
  return { url: svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${S} ${S}" width="${S}" height="${S}">${css}${cut > 0 ? `<g class="w" transform="${tf}">${art.svg}</g>` : ''}<g transform="${tf}">${art.svg}</g></svg>`), S };
}

export function emojiPanel(api) {
  return function mount(root) {
    let q = '', cat = 'all', border = true;
    const search = h('input', { class: 'st-input', type: 'search', 'aria-label': 'Search emoji art', placeholder: 'Search, for example heart, cat or pizza', autocomplete: 'off' });
    const wrap = h('div', { class: 'st-search' }, ic('search'), search);
    const grid = h('div', { class: 'sk-art', role: 'list' });
    const chips = h('div', { class: 'st-chips', role: 'group', 'aria-label': 'Art groups' }, [['all', 'All'], ...Object.entries(ART_CATS)].map(([id, name]) => { const b = h('button', { type: 'button', class: 'st-chip', 'aria-pressed': String(id === 'all') }, name); b.addEventListener('click', () => { cat = id; chips.querySelectorAll('.st-chip').forEach(x => x.setAttribute('aria-pressed', String(x === b))); paint(); }); return b; }));
    const sw = switchRow({ label: 'White die-cut border', value: true, onChange: v => { border = v; } });
    const empty = h('p', { class: 'st-empty', hidden: true }, 'Nothing matches that. Try a simpler word, such as face, food or star.');
    function add(id) {
      const pg = api.project().page, size = Math.round(Math.min(pg.w, pg.h) * 0.42), cut = border ? Math.round(size * 0.06) : 0, a = artDataUrl(id, size, cut);
      if (!a) return; const el = newEl('image', { name: STICKER_ART[id].name, src: a.url, fit: 'contain', w: a.S, h: a.S, x: 0, y: 0, shadow: cut ? { x: 0, y: Math.round(size * 0.012), blur: Math.round(size * 0.02), color: '#0E13304D' } : null });
      api.add(el); api.toast(STICKER_ART[id].name + ' added');
    }
    const items = Object.entries(STICKER_ART);
    const btns = items.map(([id, art]) => {
      const b = h('button', { type: 'button', class: 'sk-art-b', role: 'listitem', 'aria-label': 'Add ' + art.name, title: art.name }, h('span', { 'aria-hidden': 'true', style: 'display:block;width:100%;height:100%' }));
      b.firstChild.innerHTML = `<svg viewBox="0 0 100 100" focusable="false">${art.svg}</svg>`; b.addEventListener('click', () => add(id)); return [id, art, b];
    });
    function paint() {
      const f = q.trim().toLowerCase(); let n = 0;
      for (const [id, art, b] of btns) { const ok = (cat === 'all' || art.cat === cat) && (!f || art.name.toLowerCase().includes(f) || art.tags.some(t => t.includes(f))); b.hidden = !ok; if (ok) n++; }
      empty.hidden = n > 0;
    }
    grid.append(...btns.map(x => x[2]));
    search.addEventListener('input', () => { q = search.value; paint(); }); search.addEventListener('keydown', e => e.stopPropagation());
    root.append(sec(null, 'Original flat vector art. Tap one to add it, then move, resize or recolour around it.', wrap, chips, sw.el, grid, empty));
  };
}

// ------------------------------------------------------------------ PACK store (IndexedDB, with an in-memory fallback)
const DB = 'es-studio-sticker', STORE = 'kv', KEY = 'pack';
function idb() { return new Promise((res, rej) => { try { const r = indexedDB.open(DB, 1); r.onupgradeneeded = () => r.result.createObjectStore(STORE); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); } catch (e) { rej(e); } }); }
export function createPackStore() {
  let mem = null;
  return {
    async load() { try { const db = await idb(); return await new Promise((res, rej) => { const q = db.transaction(STORE).objectStore(STORE).get(KEY); q.onsuccess = () => { db.close(); res(q.result || null); }; q.onerror = () => rej(q.error); }); } catch (e) { return mem; } },
    async save(v) { mem = v; try { const db = await idb(); await new Promise((res, rej) => { const t = db.transaction(STORE, 'readwrite'); t.objectStore(STORE).put(v, KEY); t.oncomplete = () => { db.close(); res(); }; t.onerror = () => rej(t.error); }); return true; } catch (e) { return false; } },
  };
}

async function thumbOf(project) {
  const out = await renderSVG(project, { forThumb: true, transparent: true });
  const url = URL.createObjectURL(new Blob([out.svg], { type: 'image/svg+xml' }));
  try {
    const img = new Image(); await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = url; });
    const S = 112, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high';
    const k = Math.min(S / img.naturalWidth, S / img.naturalHeight), w = img.naturalWidth * k, hh = img.naturalHeight * k; x.drawImage(img, (S - w) / 2, (S - hh) / 2, w, hh);
    return c.toDataURL('image/png');
  } finally { URL.revokeObjectURL(url); }
}

export function createPack(api) {
  const store = createPackStore();
  const st = { name: 'My sticker pack', author: '', items: [], ready: false }; const L = new Set();
  const emit = () => L.forEach(f => f());
  const persist = async () => { const ok = await store.save({ v: 1, name: st.name, author: st.author, items: st.items }); if (!ok) api.toast('Your browser would not keep the pack between visits. Download it before you close this page.', { kind: 'err', ms: 6000 }); };
  const ready = store.load().then(d => { if (d && Array.isArray(d.items)) { st.items = d.items.slice(0, PACK_MAX); st.name = d.name || st.name; st.author = d.author || ''; } st.ready = true; emit(); });
  return {
    st, ready, on: f => { L.add(f); return () => L.delete(f); },
    async addCurrent() {
      if (st.items.length >= PACK_MAX) { api.toast(`A pack holds up to ${PACK_MAX} stickers here. Remove one to add another.`, { kind: 'err' }); return false; }
      const p = deep(api.project());
      if (!p.els.some(e => !e.hidden)) { api.toast('Your design is empty. Add something to the page first.', { kind: 'err' }); return false; }
      const item = { id: uid('k'), name: p.name || 'Sticker', thumb: await thumbOf(p), project: p };
      st.items.push(item); await persist(); emit(); api.toast(`Saved to your pack (${st.items.length} of ${PACK_MAX})`); return true;
    },
    async remove(id) { const i = st.items.findIndex(x => x.id === id); if (i < 0) return; const [it] = st.items.splice(i, 1); await persist(); emit(); api.toast('Removed from your pack', { action: { label: 'Undo', onClick: async () => { st.items.splice(Math.min(i, st.items.length), 0, it); await persist(); emit(); } } }); },
    async move(id, d) { const i = st.items.findIndex(x => x.id === id), j = i + d; if (i < 0 || j < 0 || j >= st.items.length) return; [st.items[i], st.items[j]] = [st.items[j], st.items[i]]; await persist(); emit(); },
    async meta(name, author) { st.name = name; st.author = author; await persist(); },
    projects: () => st.items.map(i => i.project),
  };
}

export function packPanel(api, ctx) {
  return function mount(root) {
    const pack = ctx.pack, st = pack.st;
    const meter = h('div', { class: 'sk-meter' }), tray = h('div', { class: 'sk-tray', role: 'list', 'aria-label': 'Stickers in your pack' });
    const nameIn = h('input', { class: 'st-input', type: 'text', 'aria-label': 'Pack name', maxlength: 40, autocomplete: 'off' });
    const authIn = h('input', { class: 'st-input', type: 'text', 'aria-label': 'Pack author', maxlength: 40, placeholder: 'Your name or shop', autocomplete: 'off' });
    const savMeta = debounce(() => pack.meta(nameIn.value.trim() || 'My sticker pack', authIn.value.trim()), 400);
    for (const i of [nameIn, authIn]) { i.addEventListener('input', savMeta); i.addEventListener('keydown', e => e.stopPropagation()); }
    const saveBtn = cta('Save this sticker to the pack', 'plus', 'st-cta-primary', async () => { saveBtn.disabled = true; try { await pack.addCurrent(); } catch (e) { console.error(e); api.toast('That sticker could not be saved. Try again.', { kind: 'err' }); } saveBtn.disabled = false; paint(); });
    const dlBtn = cta('Export the pack', 'download', 'st-cta-gold', () => ctx.downloadPack());
    const price = h('div', { class: 'sk-price' }, ic('shield'), h('div', {}, h('strong', {}, 'One export covers the whole pack'), h('br'), 'It is one export for all the stickers in your tray, not one per sticker. It comes with the same export pass as the design you have open, and that pass lasts 24 hours. You see the price before you pay.'));
    const ideaSel = h('select', { class: 'st-select', 'aria-label': 'Pack idea' }, STICKER_PACK_IDEAS.map(i => h('option', { value: i.id }, i.name)));
    const ideaBlurb = h('p', { class: 'sk-note' }), ideaChips = h('div', { class: 'sk-idea' });
    function paintIdea() {
      const idea = STICKER_PACK_IDEAS.find(i => i.id === ideaSel.value) || STICKER_PACK_IDEAS[0]; ideaBlurb.textContent = idea.blurb + ' Tap a phrase to add it as a die-cut caption.';
      ideaChips.replaceChildren(...idea.captions.map(c => { const b = h('button', { type: 'button', class: 'st-chip' }, c); b.addEventListener('click', () => ctx.addPhrase(c)); return b; }));
    }
    ideaSel.addEventListener('change', paintIdea);
    function paint() {
      const n = st.items.length;
      meter.replaceChildren(h('span', {}, `${n} of ${PACK_MAX} stickers`), h('span', { class: 'sk-meter-bar', 'aria-hidden': 'true' }, h('i', { style: `width:${n / PACK_MAX * 100}%` })));
      saveBtn.disabled = n >= PACK_MAX; dlBtn.disabled = n < 1;
      if (nameIn.getRootNode().activeElement !== nameIn) nameIn.value = st.name; if (authIn.getRootNode().activeElement !== authIn) authIn.value = st.author || '';
      tray.replaceChildren(...(n ? st.items.map((it, i) => {
        const mv = (icn, label, d) => { const b = btn({ icon: icn, label, cls: 'st-btn-quiet', onClick: () => pack.move(it.id, d) }); b.disabled = i + d < 0 || i + d >= n; return b; };
        return h('div', { class: 'sk-tray-i', role: 'listitem' }, h('img', { src: it.thumb, alt: '' }), h('div', { class: 'sk-tray-n' }, `${i + 1}. ${it.name}`),
          h('div', { class: 'sk-tray-a' }, mv('chevU', `Move ${it.name} earlier`, -1), mv('chevD', `Move ${it.name} later`, 1), btn({ icon: 'copy', label: `Open ${it.name} in the editor`, title: 'Open in the editor', cls: 'st-btn-quiet', onClick: () => ctx.openItem(it) }), btn({ icon: 'trash', label: `Remove ${it.name}`, cls: 'st-btn-quiet', onClick: () => pack.remove(it.id) })));
      }) : [h('p', { class: 'st-empty' }, 'Your pack is empty. Design a sticker, then save it here.')]));
      dlBtn.lastChild.textContent = 'Export the whole pack';
    }
    root.append(
      sec('Your sticker pack', 'Collect up to 12 stickers, then download them as WhatsApp-ready files with a tray icon. The tray is kept on this device.', meter, tray, h('div', { class: 'sk-row' }, saveBtn), h('p', { class: 'sk-note' }, 'WhatsApp needs at least 3 stickers in a pack.')),
      sec('Export', null, h('div', { class: 'st-lab' }, 'Pack name'), nameIn, h('div', { class: 'st-lab', style: 'margin-top:10px' }, 'Author'), authIn, h('div', { class: 'sk-row' }, dlBtn), price),
      sec('Need ideas?', 'Starter phrases for eight stickers in a pack.', ideaSel, ideaBlurb, ideaChips));
    paintIdea(); paint(); pack.on(paint); pack.ready.then(paint);
  };
}
