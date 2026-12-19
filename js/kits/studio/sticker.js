// Design Studio tool: Meme and Sticker Maker (slug meme-sticker-maker).
// Start screen: upload a photo (meme or die-cut sticker), start from a template, or a blank sticker canvas.
// Editor extras: Photo (remove background, crop to shape, fit), Die-cut (outline, vector sticker edge), Meme text, Emoji art, Pack.
// Paid download: export $0.99 (WhatsApp WebP, transparent PNG, meme JPG and PNG, SVG for vector-only designs, and the sticker pack ZIP).
import { h } from '../../core.js';
import { ic, deepClone } from './editor-util.js';
import { mountStudio } from './editor.js';
import { PRICES } from './gate.js';
import { DESIGN_META } from './meta.js';
import { newProject, newEl, uid } from './model.js';
import { MEME_FORMATS } from './data/stickers.js';
import { STICKER_TEMPLATES, STICKER_CATS } from './templates-sticker.js';
import { toWhatsAppSticker, buildStickerPack } from './sticker-export.js';
import { openDownloadDialog, standardFormats, slugify } from './export-ui.js';
import { readPhotoFile, createPhotoEngine, baselineSk, canvasToDataUrl, PhotoError } from './sticker-photo.js';
import { photoPanel, diecutPanel, createEdgeController, WAND } from './sticker-panels.js';
import { memeTextPanel, emojiPanel, packPanel, createPack, captionEl } from './sticker-panels2.js';
import { STICKER_CSS } from './sticker-css.js';

const META = DESIGN_META.find(m => m.slug === 'meme-sticker-maker') || {};
const INTENT_KEY = 'es-studio:sticker-intent';
const MEME_PICKS = ['meme-square', 'meme-portrait', 'meme-story', 'meme-wide', 'meme-classic'];
const fmtOf = id => MEME_FORMATS.find(f => f.id === id) || MEME_FORMATS[0];
const PAGES = MEME_FORMATS.map(f => ({ id: f.id, label: f.label, w: f.w, h: f.h, unit: f.unit || 'px', dpi: f.dpi, bleed: 0, group: f.group }));

// ------------------------------------------------------------------ icons
const I = {
  photo: '<rect x="3" y="4" width="18" height="16" rx="2.500"/><circle cx="8.500" cy="9.500" r="1.600"/><path d="m3 17 5-5 4 4 3-3 6 6"/>',
  diecut: '<path d="M5 8a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v6l-5 5H8a3 3 0 0 1-3-3z"/><path d="M14 19v-3a2 2 0 0 1 2-2h3"/>',
  meme: '<rect x="3" y="4" width="18" height="16" rx="2.500"/><path d="M7 8h10M9 16h6"/>',
  emoji: '<circle cx="12" cy="12" r="9"/><path d="M9 10h.01M15 10h.01M8.500 14.500c1 1.500 2.200 2.200 3.500 2.200s2.500-.7 3.500-2.200"/>',
  pack: '<path d="M8 4h9a3 3 0 0 1 3 3v9"/><rect x="3.500" y="8" width="13" height="13" rx="3"/><path d="M10 12.500v4M8 14.500h4"/>',
};

// ------------------------------------------------------------------ start screen
const ART = {
  photo: `<svg viewBox="0 0 320 180" aria-hidden="true" focusable="false"><rect width="320" height="180" fill="#EEF1FF"/><rect x="34" y="30" width="116" height="120" rx="12" fill="#fff" stroke="#BCC8F5" stroke-width="2"/><circle cx="62" cy="62" r="11" fill="#FFD23F"/><path d="M34 128l34-36 26 26 18-18 38 38v12a12 12 0 0 1-12 12H46a12 12 0 0 1-12-12z" fill="#4558E8" opacity=".85"/><path d="M164 90h24m0 0-9-9m9 9-9 9" fill="none" stroke="#1B2342" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><g transform="translate(250 90)"><circle r="52" fill="#fff" stroke="#fff" stroke-width="2" style="filter:drop-shadow(0 6px 8px rgba(27,35,66,.25))"/><circle r="41" fill="#4558E8"/><circle cy="-8" r="14" fill="#EBD093"/><path d="M-24 30a24 22 0 0 1 48 0z" fill="#EBD093"/></g></svg>`,
  tpl: `<svg viewBox="0 0 320 180" aria-hidden="true" focusable="false"><rect width="320" height="180" fill="#EEF1FF"/><rect x="28" y="26" width="78" height="128" rx="10" fill="#1B2342"/><rect x="38" y="36" width="58" height="12" rx="3" fill="#fff"/><rect x="38" y="132" width="58" height="12" rx="3" fill="#fff"/><rect x="121" y="26" width="78" height="128" rx="10" fill="#fff" stroke="#BCC8F5" stroke-width="2"/><rect x="131" y="38" width="58" height="52" rx="7" fill="#EEF1FF"/><rect x="131" y="100" width="58" height="8" rx="3" fill="#1B2342"/><rect x="131" y="116" width="40" height="8" rx="3" fill="#9AA3B8"/><rect x="214" y="26" width="78" height="128" rx="10" fill="#4558E8"/><circle cx="253" cy="76" r="26" fill="#FFD23F"/><rect x="226" y="116" width="54" height="14" rx="7" fill="#fff"/></svg>`,
  blank: `<svg viewBox="0 0 320 180" aria-hidden="true" focusable="false"><rect width="320" height="180" fill="#EEF1FF"/><circle cx="160" cy="90" r="58" fill="#fff" stroke="#4558E8" stroke-width="3" stroke-dasharray="8 9" stroke-linecap="round"/><path d="M160 66v48M136 90h48" stroke="#4558E8" stroke-width="5" stroke-linecap="round"/></svg>`,
};

function startScreen(ctx) {
  return function start(el, api) {
    el.replaceChildren(); el.hidden = false;
    const root = h('div', { class: 'sk-start' }); const inner = h('div', { class: 'sk-start-in' }); root.append(inner); el.append(root);
    let busy = false, meme = fmtOf(MEME_PICKS[0]).id;
    const isOpen = () => !el.hidden && el.isConnected;
    const close = () => { api.closeStart(); };
    const errBox = h('div', { class: 'sk-err', role: 'alert', hidden: true }, ic('alert'), h('span', {}));
    const showErr = m => { errBox.hidden = !m; if (m) errBox.lastChild.textContent = m; };

    // ---------- home
    let offChoose = null, focusOn = false;
    function home() {
      if (offChoose) { offChoose(); offChoose = null; }
      showErr('');
      const mkPath = (art, title, desc, onClick) => { const b = h('button', { type: 'button', class: 'sk-path' }, h('span', { class: 'sk-path-art', html: art }), h('span', {}, h('span', { class: 'sk-path-t' }, title), h('span', { class: 'sk-path-d' }, desc))); b.addEventListener('click', onClick); return b; };
      const pPhoto = mkPath(ART.photo, 'Upload a photo', 'Make a meme with captions, or cut it out as a die-cut sticker. You can also drop a file on this card.', () => ctx.chooseFile().then(f => f && gotFile(f)));
      const pTpl = mkPath(ART.tpl, 'Start from a template', `${STICKER_TEMPLATES.length} meme and sticker layouts: classic captions, reactions, badges, labels and WhatsApp starters.`, () => { close(); api.openPanel('templates'); });
      const pBlank = mkPath(ART.blank, 'Blank sticker canvas', 'A 512 by 512 transparent canvas for text, emoji art and shapes, ready for WhatsApp.', () => { api.set(newProject('sticker', { presetId: 'sticker-whatsapp', w: 512, h: 512, unit: 'px', dpi: 100 })); close(); api.openPanel('emoji'); });
      for (const p of [pPhoto, pTpl, pBlank]) { p.addEventListener('dragover', e => { if ([...(e.dataTransfer ? e.dataTransfer.types : [])].includes('Files')) { e.preventDefault(); pPhoto.classList.add('over'); } }); }
      pPhoto.addEventListener('dragleave', () => pPhoto.classList.remove('over'));
      const skip = h('button', { type: 'button', class: 'st-link sk-skip' }, 'Skip and open the editor'); skip.addEventListener('click', () => close());
      inner.replaceChildren(
        h('div', {}, h('h2', { class: 'sk-h1', tabindex: '-1' }, 'Make a meme or a die-cut sticker'), h('p', { class: 'sk-lead' }, 'Add a photo, pick a template or start blank. Designing is free, and a download is $0.99 per design.')),
        h('div', { class: 'sk-paths' }, pPhoto, pTpl, pBlank), errBox,
        h('div', { class: 'sk-start-foot' }, h('span', {}, 'You can also drag a picture anywhere on this screen or press ', h('kbd', {}, 'Ctrl'), ' + ', h('kbd', {}, 'V'), ' to paste one.'), skip));
      if (focusOn) setTimeout(() => { const f = inner.querySelector('.sk-path'); if (f && isOpen()) f.focus({ preventScroll: true }); }, 60);
    }

    // ---------- choose
    async function gotFile(file) {
      if (busy) return; showErr('');
      const note = h('p', { class: 'sk-lead', role: 'status' }, 'Opening your photo...'); inner.replaceChildren(note);
      let photo;
      try { photo = await readPhotoFile(file); }
      catch (e) { home(); showErr(e && e.userMessage ? e.userMessage : 'That file could not be opened. Try a PNG or JPG picture.'); if (!(e instanceof PhotoError)) console.error(e); return; }
      choose(photo);
    }
    function choose(photo) {
      const pic = h('div', { class: 'sk-choose-pic' }); const c = document.createElement('canvas'); c.width = photo.canvas.width; c.height = photo.canvas.height; c.getContext('2d').drawImage(photo.canvas, 0, 0); c.setAttribute('role', 'img'); c.setAttribute('aria-label', 'Your photo'); pic.append(c);
      const chips = h('div', { class: 'sk-formatrow', role: 'group', 'aria-label': 'Meme shape' }, MEME_PICKS.map(id => { const f = fmtOf(id), b = h('button', { type: 'button', class: 'st-chip', 'aria-pressed': String(id === meme) }, f.label.replace(/ \d+:\d+$/, '') + ' ' + (f.label.match(/\d+:\d+$/) || [''])[0]); b.addEventListener('click', () => { meme = id; chips.querySelectorAll('.st-chip').forEach(x => x.setAttribute('aria-pressed', String(x === b))); }); return b; }));
      const mkOpt = (icon, t, d, fn) => { const b = h('button', { type: 'button', class: 'sk-opt' }, ic(icon), h('strong', {}, t), h('small', {}, d)); b.addEventListener('click', fn); return b; };
      const bMeme = mkOpt(I.meme, 'Make a meme', 'Your photo fills the page with top and bottom captions you can edit.', async () => { await run(() => buildMeme(api, photo, fmtOf(meme))); });
      const bSticker = mkOpt(WAND, 'Make a sticker', 'Removes a plain background, adds a white die-cut outline and fits it to 512 by 512 for WhatsApp.', async () => { await run(() => buildSticker(api, ctx, photo, el, showErr, close, () => { retry.hidden = false; })); });
      const retry = h('button', { type: 'button', class: 'st-cta st-cta-quiet st-cta-sm', hidden: true }, 'Make the sticker without removing the background');
      retry.addEventListener('click', async () => { retry.hidden = true; showErr(''); await run(() => buildSticker(api, ctx, photo, el, showErr, close, () => {}, { noCut: true })); });
      const again = h('button', { type: 'button', class: 'st-link' }, 'Choose a different photo'); again.addEventListener('click', () => { home(); });
      const stat = h('div', { class: 'sk-busy', role: 'status', hidden: true }, h('span', { class: 'sk-spin', 'aria-hidden': 'true' }), h('span', { class: 'sk-grow' }, 'Working on your picture...'));
      const cancel = h('button', { type: 'button', class: 'st-btn st-btn-bordered' }, h('span', { class: 'st-btn-t' }, 'Open the editor instead')); stat.append(cancel); cancel.addEventListener('click', () => { ctx.engine.cancel(); close(); });
      const off = ctx.engine.on((s, m) => { if (s === 'busy') { stat.hidden = false; stat.querySelector('.sk-grow').textContent = m; } else stat.hidden = true; });
      async function run(fn) { if (busy) return; busy = true; showErr(''); for (const b of [bMeme, bSticker, retry]) b.disabled = true; stat.hidden = false; try { await fn(); } catch (e) { console.error(e); showErr(e && e.userMessage ? e.userMessage : 'Something went wrong while preparing your picture. Try again, or open the editor.'); } finally { busy = false; for (const b of [bMeme, bSticker, retry]) b.disabled = false; stat.hidden = true; } }
      inner.replaceChildren(h('div', { class: 'sk-choose' }, pic, h('div', { class: 'sk-choose-main' },
        h('div', {}, h('h2', { class: 'sk-h1', tabindex: '-1' }, 'What are you making?'), h('p', { class: 'sk-lead' }, `${photo.name}, ${photo.w} by ${photo.h} pixels. It stays on your device.`)),
        bMeme, h('div', {}, h('div', { class: 'st-lab', style: 'margin-bottom:6px' }, 'Meme shape'), chips), bSticker, stat, errBox, retry, h('div', {}, again))));
      offChoose = off; setTimeout(() => { const f = inner.querySelector('.sk-h1'); if (f) f.focus({ preventScroll: true }); }, 60);
    }

    // while the start screen covers the editor, the editor behind it must not take keyboard focus
    const behind = [...(el.parentElement ? el.parentElement.children : [])].filter(n => n !== el);
    const setInert = on => { for (const n of behind) { if (on) n.setAttribute('inert', ''); else n.removeAttribute('inert'); } };
    if (el._skMo) el._skMo.disconnect();
    const mo = new MutationObserver(() => setInert(!el.hidden)); el._skMo = mo; mo.observe(el, { attributes: true, attributeFilter: ['hidden'] }); setInert(true);
    ctx.cleanups.push(() => { mo.disconnect(); setInert(false); });
    // drop and paste anywhere on the start screen
    const hasFiles = e => e.dataTransfer && [...e.dataTransfer.types].includes('Files');
    el.addEventListener('dragover', e => { if (hasFiles(e)) e.preventDefault(); });
    el.addEventListener('drop', e => { if (!hasFiles(e)) return; e.preventDefault(); e.stopPropagation(); const f = e.dataTransfer.files[0]; if (f) gotFile(f); });
    const onPaste = e => { if (!isOpen()) return; const f = [...(e.clipboardData ? e.clipboardData.files : [])][0]; if (!f) return; e.preventDefault(); e.stopPropagation(); gotFile(f); };
    api.container.addEventListener('paste', onPaste, true);
    ctx.cleanups.push(() => api.container.removeEventListener('paste', onPaste, true));
    home(); focusOn = true;
  };
}

// ------------------------------------------------------------------ building a meme or a sticker from an uploaded photo
async function buildMeme(api, photo, f) {
  const pr = newProject('sticker', { presetId: f.id, w: f.w, h: f.h, unit: 'px', dpi: f.dpi });
  pr.bg = '#000000'; pr.name = 'My meme';
  api.set(pr);
  const enc = await canvasToDataUrl(photo.canvas);
  const el = newEl('image', { name: photo.name, src: enc.dataUrl, fit: 'cover', x: 0, y: 0, w: f.w, h: f.h });
  el.sk = baselineSk(photo.canvas, el);
  api.add([el], { keepPos: true, select: false });
  const top = captionEl(api.project().page, 'top', 'classic-impact'), bottom = captionEl(api.project().page, 'bottom', 'classic-impact');
  api.add([top, bottom], { keepPos: true, select: false }); api.select([top.id]);
  api.closeStart(); api.openPanel('memetext'); api.fit();
}

async function buildSticker(api, ctx, photo, startEl, showErr, close, onFail, o = {}) {
  const pr = newProject('sticker', { presetId: 'sticker-whatsapp', w: 512, h: 512, unit: 'px', dpi: 100 }); pr.name = 'My sticker';
  api.set(pr); startEl.hidden = false; // keep the start screen up while the picture is processed
  const enc = await canvasToDataUrl(photo.canvas);
  const k = Math.min(1, 360 / Math.max(photo.canvas.width, photo.canvas.height)) * 1, w = Math.round(photo.canvas.width * k), hh = Math.round(photo.canvas.height * k);
  const el = newEl('image', { name: photo.name, src: enc.dataUrl, fit: 'contain', w, h: hh, x: (512 - w) / 2, y: (512 - hh) / 2 });
  el.sk = baselineSk(photo.canvas, el);
  api.add([el], { keepPos: true, select: false });
  const sk = await ctx.engine.apply(el.id, s => { s.cut.on = !o.noCut; s.out.on = true; s.out.width = 14; }, { fit: true, label: o.noCut ? 'Drawing the outline...' : 'Removing the background and drawing the outline...' });
  api.select([el.id]);
  if (!sk) { // the engine already told the user why; the photo is on the page, uncut
    onFail(); startEl.hidden = false; showErr('We could not cut this photo out automatically. You can open the editor and use Pick a colour, or make the sticker without removing the background.');
    return;
  }
  close(); api.openPanel('diecut'); api.fit();
}

// ------------------------------------------------------------------ export
const FORMAT_LABELS = ['WhatsApp sticker (WebP, 512 px)', 'Transparent PNG', 'Meme JPG and PNG', 'SVG for vector-only designs', 'Sticker pack ZIP (up to 12 stickers)'];
const PRODUCTS = [{
  sku: 'export', price: PRICES.export, title: 'Download this design', blurb: 'WebP, PNG and JPG files, 24 hours', formats: ['WebP', 'PNG', 'JPG', 'SVG'],
  includes: ['WhatsApp sticker: 512 x 512 WebP under 100 KB', 'Transparent PNG, or PNG and JPG for memes', 'SVG when the design is all vector', 'Your sticker pack as one ZIP, if you have saved stickers to the tray', 'Unlimited downloads and edits of this design for 24 hours'],
}];

function readIntent() { try { const v = JSON.parse(localStorage.getItem(INTENT_KEY) || 'null'); localStorage.removeItem(INTENT_KEY); return !!(v && v.pack && Date.now() - v.t < 6 * 3600 * 1000); } catch (e) { return false; } }

function makeOnExport(ctx) {
  return async function onExport(sku, api) {
    await ctx.pack.ready.catch(() => {});
    const wantPack = readIntent();
    const project = api.project(), base = slugify(project.name, 'sticker');
    const sticker = !project.bg || (project.page.w === project.page.h && project.page.w <= 1024);
    const vectorOnly = !project.els.some(e => e.type === 'image' && !e.hidden);
    const ids = sticker ? ['pngT', 'pngW', 'jpg'] : ['png', 'jpg'];
    if (vectorOnly) ids.push('svg');
    const std = standardFormats(api, ids, { defaultSize: sticker ? '1x' : '1x', defaultOn: wantPack ? [] : (sticker ? ['pngT'] : ['png', 'jpg']) });
    const wa = { id: 'wa', label: 'WhatsApp sticker', desc: '512 x 512 px WebP with a transparent background, under the 100 KB limit.', ext: 'webp', suffix: '-whatsapp', defaultOn: sticker && !wantPack,
      run: async (o, progress) => {
        progress(0.15, 'Fitting to the 100 KB WhatsApp limit');
        const b = await toWhatsAppSticker(api.project());
        const w = [...(b.warnings || [])];
        if (b.format === 'webp' && ((b.detail || 1) < 1 || (b.quality || 1) < 0.6)) w.unshift(`The picture was softened a little so the WebP fits WhatsApp's 100 KB limit (${(b.size / 1024).toFixed(1)} KB).`);
        b.warnings = w;
        return { [`${base}-whatsapp.${b.format === 'webp' ? 'webp' : 'png'}`]: b };
      } };
    const n = ctx.pack.st.items.length;
    const formats = [wa, ...std.formats.map(f => ({ ...f, defaultOn: wantPack ? false : f.defaultOn }))];
    if (n) formats.push({ id: 'pack', label: `Sticker pack (${n} sticker${n === 1 ? '' : 's'})`, desc: 'One ZIP with numbered 512 px WebP files, a tray icon and how to add them to WhatsApp.', ext: 'zip', suffix: '-sticker-pack', asIs: true, defaultOn: wantPack,
      run: async (o, progress) => { progress(0.2, 'Building your sticker pack'); const b = await buildStickerPack(ctx.pack.projects(), { name: ctx.pack.st.name, author: ctx.pack.st.author || 'Me' }); progress(0.95); return b; } });
    openDownloadDialog(api, { title: sticker ? 'Download your sticker' : 'Download your meme', lead: wantPack ? 'Payment received. Your sticker pack is ticked below, with this design as extra files if you want them.' : undefined, sku: 'export', filename: base, zipName: base + '-files', formats, options: std.options, includes: PRODUCTS[0].includes });
  };
}

// ------------------------------------------------------------------ preview mockup: a chat bubble
function chatMock(svg, p) {
  const url = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  const bubble = (txt, mine) => h('div', { style: `align-self:${mine ? 'flex-end' : 'flex-start'};max-width:70%;padding:9px 13px;border-radius:14px;background:${mine ? '#DDF1E4' : '#fff'};font:500 14px/1.35 var(--st-font);color:#1B2342;box-shadow:0 1px 2px rgba(20,26,51,.15)` }, txt);
  const side = Math.min(240, Math.max(120, Math.round(240 * Math.min(1, p.page.w / p.page.h))));
  return h('div', { style: 'display:flex;flex-direction:column;gap:10px;padding:18px;border-radius:18px;background:#E8ECF3;max-width:420px;margin:0 auto', role: 'img', 'aria-label': 'Your design shown inside a chat conversation' },
    bubble('Did you make this?', false), h('img', { src: url, alt: '', style: `align-self:flex-end;width:${side}px;height:auto;max-height:300px;object-fit:contain;display:block` }), bubble('Just now. Sending it to the group.', true));
}

// ------------------------------------------------------------------ config + tool
export function stickerConfig() {
  const ctx = { engine: null, pack: null, edge: null, cleanups: [], chooseFile: null, pickPhoto: null, downloadPack: null, addPhrase: null, openItem: null };
  const shell = {
    tool: 'sticker', title: 'Meme and Sticker Maker',
    pages: PAGES, defaultPage: 'sticker-whatsapp', transparentBg: true,
    templates: { cats: STICKER_CATS, items: STICKER_TEMPLATES },
    tabs: ['templates', 'photo', 'diecut', 'memetext', 'emoji', 'pack', 'text', 'elements', 'background', 'layers'],
    products: PRODUCTS, mockups: [{ id: 'chat', label: 'In a chat', render: chatMock }],
    extraTabs: [], start: null, onExport: null,
  };
  const wire = api => {
    ctx.engine = createPhotoEngine(api); ctx.pack = createPack(api); ctx.edge = createEdgeController(api, m => api.toast(m, { kind: 'err' }));
    ctx.cleanups.push(() => { ctx.engine.cancel(); ctx.edge.destroy(); });
    const css = document.createElement('style'); css.setAttribute('data-es-sticker', ''); css.textContent = STICKER_CSS; api.container.append(css);
    const hidden = document.createElement('input'); hidden.type = 'file'; hidden.accept = 'image/png,image/jpeg,image/webp,image/gif,image/bmp,image/avif,image/svg+xml,.heic,.heif'; hidden.className = 'st-file'; hidden.tabIndex = -1; hidden.setAttribute('aria-hidden', 'true');
    api.container.append(hidden); ctx.cleanups.push(() => hidden.remove());
    ctx.chooseFile = () => new Promise(res => { const ok = () => { hidden.removeEventListener('change', ok); hidden.removeEventListener('cancel', no); const f = hidden.files[0]; hidden.value = ''; res(f || null); }; const no = () => { hidden.removeEventListener('change', ok); hidden.removeEventListener('cancel', no); res(null); }; hidden.addEventListener('change', ok); hidden.addEventListener('cancel', no); hidden.click(); });
    // add a photo, or replace the selected one (keeps its place, size and crop)
    ctx.pickPhoto = async () => {
      const f = await ctx.chooseFile(); if (!f) return;
      let photo; try { photo = await readPhotoFile(f); } catch (e) { api.toast(e && e.userMessage ? e.userMessage : 'That file could not be opened.', { kind: 'err', ms: 6000 }); if (!(e instanceof PhotoError)) console.error(e); return; }
      const enc = await canvasToDataUrl(photo.canvas);
      const sel = api.store.selected().filter(e => e.type === 'image' && !(e.sk && e.sk.edge)), pg = api.project().page;
      const target = sel.length === 1 ? sel[0] : (!sel.length && api.project().els.filter(e => e.type === 'image' && !e.hidden && !(e.sk && e.sk.edge)).length === 1 ? api.project().els.find(e => e.type === 'image' && !e.hidden && !(e.sk && e.sk.edge)) : null);
      if (target) {
        const probe = { ...target, fit: target.fit };
        const sk = baselineSk(photo.canvas, probe);
        api.update(p => { const e = p.els.find(x => x.id === target.id); if (!e) return false; e.src = enc.dataUrl; e.sk = sk; e.name = photo.name; e.fx = { x: 0, y: 0, zoom: 1 }; }, { ids: [target.id] });
        api.toast('Photo replaced');
      } else {
        const k = Math.min(1, (Math.min(pg.w, pg.h) * 0.7) / Math.max(photo.canvas.width, photo.canvas.height)) || 1, w = Math.round(photo.canvas.width * k), hh = Math.round(photo.canvas.height * k);
        const el = newEl('image', { name: photo.name, src: enc.dataUrl, fit: 'contain', w, h: hh, x: Math.round((pg.w - w) / 2), y: Math.round((pg.h - hh) / 2) }); el.sk = baselineSk(photo.canvas, el);
        api.add([el], { keepPos: true }); api.toast('Photo added. Use Remove background to cut it out.');
      }
    };
    ctx.downloadPack = () => {
      if (!ctx.pack.st.items.length) { api.toast('Save at least one sticker to your pack first.', { kind: 'err' }); return; }
      try { localStorage.setItem(INTENT_KEY, JSON.stringify({ pack: true, t: Date.now() })); } catch (e) { /* the dialog still lists the pack */ }
      api.openExport();
    };
    ctx.addPhrase = text => { const el = captionEl(api.project().page, 'free', 'sticker-cut', text); el.fit = 'shrink'; api.add(el, { keepPos: true }); };
    ctx.openItem = item => {
      api.dialog({ title: 'Open this sticker?', body: h('p', { class: 'st-pw-lead' }, 'It opens in the editor and replaces the design you are working on. Save the current design to your pack first if you want to keep it.'), actions: [{ label: 'Keep my design', onClick: c => c() }, { label: 'Open sticker', primary: true, onClick: c => { const p = deepClone(item.project); p.id = uid('p'); api.set(p); c(); } }] });
    };
  };
  const lazy = fn => (root, api) => { if (!ctx.engine) wire(api); return fn(api, ctx)(root); };
  shell.extraTabs = [
    { id: 'photo', label: 'Photo', icon: I.photo, mount: lazy(photoPanel) },
    { id: 'diecut', label: 'Die-cut', icon: I.diecut, mount: lazy(diecutPanel) },
    { id: 'memetext', label: 'Meme text', icon: I.meme, mount: lazy((api) => memeTextPanel(api)) },
    { id: 'emoji', label: 'Emoji art', icon: I.emoji, mount: lazy((api) => emojiPanel(api)) },
    { id: 'pack', label: 'Pack', icon: I.pack, mount: lazy(packPanel) },
  ];
  shell.start = (el, api) => { if (!ctx.engine) wire(api); return startScreen(ctx)(el, api); };
  shell.onExport = (sku, api, pass) => { if (!ctx.engine) wire(api); return makeOnExport(ctx)(sku, api, pass); };
  shell._ctx = ctx;
  return shell;
}

export const stickerTool = {
  id: 'meme-sticker-maker', slug: 'meme-sticker-maker',
  name: META.name || 'Meme and Sticker Maker', blurb: META.blurb || '', keywords: META.keywords || '', icon: META.icon || 'dssticker', kind: 'live',
  config: stickerConfig,
  mount(container, ctx) {
    container.classList.add('studio-host'); // the editor draws its own .studio frame inside
    const rootEl = container.closest ? container.closest('.root') : null; if (rootEl) rootEl.classList.add('studio-root');
    // Coming back from checkout (?tp=): mountStudio runs redeemReturn() itself, restores the design and calls onExport.
    const cfg = stickerConfig();
    const studio = mountStudio(container, cfg);
    return function cleanup() {
      try { for (const f of cfg._ctx.cleanups) f(); } catch (e) { console.error(e); }
      try { studio.destroy(); } catch (e) { console.error(e); }
      container.classList.remove('studio-host'); if (rootEl) rootEl.classList.remove('studio-root');
    };
  },
};
export default stickerTool;
