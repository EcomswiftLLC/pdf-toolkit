// Business card maker: a two-sided card from one form. Text is drawn as outlines, so the print files need no fonts.
import { h, icon, announce, panel, field, select, seg, check, range, debounce, store, exporter, userError, fileSafe, readImage, canvasOf, zipBlob } from './lib.js';
import { dropAndLink } from '../../linkload.js';
import { foldLine, normaliseUrl, isEmail, cleanPhone, luminance } from '../qr-core.js';
import { loadFaces, faces, line, bounds, needsFallback, FALLBACK } from './business-card-maker-type.js';
import { BLEED, SAFE, paintScene, sceneSvg, printPdf, sheetPdf, sheetPlan, pngAt, pathD, roundCmds } from './business-card-maker-draw.js';
import { DESIGNS, FONTS, SIZES, THEMES, buildCard, contrast, designOf, filesFor, initialsOf, roleNames } from './business-card-maker-designs.js';

const DETAILS = { name: '', title: '', company: '', phone: '', email: '', web: '', address: '', x1: '', x2: '', initials: '' };
const SAMPLE = { name: 'Elena Marlowe', title: 'Principal architect', company: 'Marlowe & Finch', phone: '(312) 555-0142', email: 'elena@example.com', web: 'www.example.com', address: '418 Alder Street, Chicago, IL 60607' };
const LOOK = { design: 'split', size: 'us', orient: '', theme: '', custom: null, font: '', align: 'auto', nameSize: 100, textSize: 100, qr: 'contact' };
const BLANK = () => ({ ...DETAILS, ...LOOK, logo: '', logoClean: true, logoTint: 'original', photo: '', zoom: 100, px: 50, py: 35, view: 'both', guides: false, round: false, marks: true });
const KEEP = ['view', 'guides', 'round'];

// ---- contact file. short: the version inside the QR code, without address and notes so the code stays easy to scan
export function vcard(s, short) {
  const g = k => (s[k] || '').trim().replace(/\s+/g, ' '), e = t => t.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,'), w = g('name').split(' ').filter(Boolean), last = w.length > 1 ? w.pop() : '', first = w.join(' ');
  if (!g('name') && !g('company')) return '';
  const site = g('web') && normaliseUrl(g('web')), L = ['BEGIN:VCARD', 'VERSION:3.0', `N:${e(last)};${e(first)};;;`, `FN:${e(g('name') || g('company'))}`];
  if (g('company')) L.push(`ORG:${e(g('company'))}`); if (g('title')) L.push(`TITLE:${e(g('title'))}`);
  if (g('phone')) L.push(`${short ? 'TEL' : 'TEL;TYPE=WORK,VOICE'}:${e(g('phone'))}`); if (g('email')) L.push(`${short ? 'EMAIL' : 'EMAIL;TYPE=INTERNET'}:${e(g('email'))}`);
  if (site) L.push(`URL:${site.error ? g('web') : site.text}`);
  if (!short) { if (g('address')) L.push(`ADR;TYPE=WORK:;;${e(g('address'))};;;;`); const n = [g('x1'), g('x2')].filter(Boolean); if (n.length) L.push(`NOTE:${n.map(e).join('\\n')}`); }
  return [...L, 'END:VCARD'].map(foldLine).join('\r\n') + (short ? '' : '\r\n');
}

const dataCanvas = url => new Promise(res => { if (!url) return res(null); const im = new Image(); im.onload = () => { const c = canvasOf(im.width, im.height); c.getContext('2d').drawImage(im, 0, 0); res(c); }; im.onerror = () => res(null); im.src = url; });
async function readPicture(file, side) { // also accepts SVG, drawn large
  if (!/svg/.test(file.type) && !/\.svg$/i.test(file.name)) return readImage(file, side);
  if (file.size > 4e6) throw userError('That SVG is larger than 4 MB. Export a simpler one, or use a PNG.');
  let t = await file.text(); const doc = new DOMParser().parseFromString(t, 'image/svg+xml'), el = doc.documentElement; if (el.nodeName !== 'svg') throw userError('That SVG could not be opened. Try a PNG of the logo.');
  const vb = (el.getAttribute('viewBox') || '').split(/[\s,]+/).map(Number), w = vb.length === 4 ? vb[2] : parseFloat(el.getAttribute('width')) || 300, hh = vb.length === 4 ? vb[3] : parseFloat(el.getAttribute('height')) || 300, k = side / Math.max(w, hh);
  if (vb.length !== 4) el.setAttribute('viewBox', `0 0 ${w} ${hh}`); el.setAttribute('width', w * k); el.setAttribute('height', hh * k); t = new XMLSerializer().serializeToString(doc);
  const c = await dataCanvas(URL.createObjectURL(new Blob([t], { type: 'image/svg+xml' }))); if (!c) throw userError('That SVG could not be opened. Try a PNG of the logo.');
  try { c.getContext('2d').getImageData(0, 0, 1, 1); } catch (e) { throw userError('That SVG uses outside files, so the browser will not read it. Try a PNG of the logo.'); }
  return c;
}
// White background away (only the white that touches the edge), then cut to the artwork.
function prepLogo(src, clean) {
  const w = src.width, hh = src.height, c = canvasOf(w, hh), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(src, 0, 0); const im = g.getImageData(0, 0, w, hh), d = im.data, low = i => Math.min(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]);
  let solid = true; for (const i of [0, w - 1, (hh - 1) * w, hh * w - 1]) if (d[i * 4 + 3] < 250) solid = false;
  if (clean && solid) {
    const seen = new Uint8Array(w * hh), st = []; const push = i => { if (!seen[i] && low(i) > 200) { seen[i] = 1; st.push(i); } };
    for (let x = 0; x < w; x++) { push(x); push((hh - 1) * w + x); } for (let y = 0; y < hh; y++) { push(y * w); push(y * w + w - 1); }
    while (st.length) { const i = st.pop(), x = i % w; if (low(i) < 245) { const a = (255 - low(i)) / 55; d[i * 4 + 3] = Math.min(255, a * 255); continue; } d[i * 4 + 3] = 0; if (x) push(i - 1); if (x < w - 1) push(i + 1); if (i >= w) push(i - w); if (i < w * (hh - 1)) push(i + w); }
  }
  let x0 = w, y0 = hh, x1 = -1, y1 = -1, ink = 0, r = 0, gr = 0, b = 0;
  for (let i = 0; i < w * hh; i++) if (d[i * 4 + 3] > 12) { const x = i % w, y = (i / w) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (d[i * 4 + 3] > 128) { ink++; r += d[i * 4]; gr += d[i * 4 + 1]; b += d[i * 4 + 2]; } }
  if (x1 < x0) return null; g.putImageData(im, 0, 0); const o = canvasOf(x1 - x0 + 1, y1 - y0 + 1); o.getContext('2d').drawImage(c, -x0, -y0);
  o.solid = ink / (o.width * o.height) > 0.97; o.avg = '#' + [r, gr, b].map(v => Math.round(v / Math.max(1, ink)).toString(16).padStart(2, '0')).join(''); return o;
}

export function mountCard(container, { slug, gate }) {
  const first = !localStorage.getItem('es-biz:' + slug);
  let s = store.load(slug, BLANK()); if (first) Object.assign(s, SAMPLE); if (!DESIGNS.some(d => d.id === s.design)) s.design = 'split';
  const assets = {}; let raw = { logo: null, photo: null }, picMsg = '', ready = false, failed = false, hist = [], fieldsBy = {};
  const form = h('div', { class: 'bz-form' }), stage = h('div', { class: 'prK-stage' }), legend = h('div', { class: 'prK-legend' }), warn = h('div', { class: 'prK-warn', role: 'status' }), mini = h('div', { class: 'prK-mini', 'aria-hidden': 'true' });
  const grid = h('div', { class: 'prK-designs', role: 'group', 'aria-label': 'Card designs' }), fontBox = h('div', { class: 'prK-fonts', role: 'group', 'aria-label': 'Fonts' }), themeBox = h('div', { class: 'prK-themes' }), photoBox = h('div', { class: 'prK-pic' }), logoBox = h('div', { class: 'prK-pic' }), look = h('p', { class: 'help prK-status', role: 'status' });

  // ---- settings with the design's own choices filled in
  const settings = (d = designOf(s.design)) => { const th = THEMES.find(t => t.id === (s.theme || d.theme)) || THEMES[0]; return { ...s, font: s.font || d.font, orient: s.orient || d.orient || 'landscape', colors: s.custom || { paper: th.paper, ink: th.ink, accent: th.accent, deep: th.deep } }; };
  const qrText = () => { if (s.qr === 'contact') return vcard(s, true); if (s.qr === 'web') { const u = normaliseUrl(s.web || ''); return s.web.trim() && !u.error ? u.text : ''; } return ''; };
  const scenes = (d = designOf(s.design)) => { const st = settings(d), q = qrText(); return ['front', 'back'].map(side => buildCard(d.id, side, st, assets, q)); };
  assets.tint = color => { const key = 'logo_' + color.slice(1); if (!assets[key] && assets.logo) { const c = canvasOf(assets.logo.width, assets.logo.height), g = c.getContext('2d'); g.drawImage(assets.logo, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = color; g.fillRect(0, 0, c.width, c.height); assets[key] = c; } return key; };
  const setLogo = () => { for (const k of Object.keys(assets)) if (k.startsWith('logo')) delete assets[k]; if (raw.logo) { const l = prepLogo(raw.logo, s.logoClean); if (l) assets.logo = l; } };

  // ---- preview
  function guides(c, sc, k) { // cut line solid, safe area dashed, both with a light edge so they show on any color
    const g = c.getContext('2d'), p = BLEED; for (const [m, dash] of [[p, []], [p + SAFE, [9, 7]]]) for (const [col, lw] of [['#ffffff', 4], [m === p ? '#c2185b' : '#0b6bcb', 2]]) { g.strokeStyle = col; g.lineWidth = lw; g.setLineDash(dash); g.strokeRect(m * k, m * k, (sc.W + 2 * p - 2 * m) * k, (sc.H + 2 * p - 2 * m) * k); }
  }
  const shotOf = (sc, side, px) => { const pad = s.guides ? BLEED : 0, k = px / Math.max(sc.W + 2 * pad, sc.H + 2 * pad), c = paintScene(sc, assets, k, { pad }); if (s.guides) guides(c, sc, k); c.className = 'prK-card'; c.setAttribute('role', 'img'); c.setAttribute('aria-label', `${side} of the card`); if (s.round && !s.guides) c.style.borderRadius = `${9 / sc.W * 100}% / ${9 / sc.H * 100}%`; return c; };
  function show() {
    store.save(slug, s); if (!ready) return;
    const [a, b] = scenes(), sides = s.view === 'front' ? [[a, 'Front']] : s.view === 'back' ? [[b, 'Back']] : [[a, 'Front'], [b, 'Back']];
    stage.className = `prK-stage is-${a.H > a.W * 1.1 ? 'tall' : 'wide'} n${sides.length}`; stage.replaceChildren(...sides.map(([sc, t]) => h('figure', {}, shotOf(sc, t, 760), h('figcaption', {}, t))));
    legend.hidden = !s.guides; if (s.guides) legend.replaceChildren(h('span', { class: 'k1' }, 'Cut line'), h('span', { class: 'k2' }, 'Safe area for text'), h('span', { class: 'k3' }, 'Outside the cut line: bleed, trimmed off'));
    mini.replaceChildren(...[a, b].map(sc => paintScene(sc, assets, 260 / Math.max(sc.W, sc.H)))); warnings(a, b);
  }
  const size = () => SIZES.find(x => x.v === s.size) || SIZES[0];
  function problems(a, b) {
    const out = [], st = settings(), low = [...new Set([...a.low, ...b.low])], bad = [...new Set([...a.bad, ...b.bad])], list = l => l.length > 1 ? l.slice(0, -1).join(', ') + ' and ' + l[l.length - 1] : l[0], miss = [];
    if (bad.length) out.push(`These characters cannot be drawn: ${bad.slice(0, 8).join(' ')}. The card covers Latin, Greek and Cyrillic letters. Change the text before you export.`);
    if (!s.name.trim() && !s.company.trim()) miss.push('a name or company'); if (!['phone', 'email', 'web'].some(k => s[k].trim())) miss.push('a phone number, email or website');
    if (miss.length) out.push(`The card is missing ${list(miss)}.`);
    if (low.length) out.push(`${list(low.map((r, i) => (i ? roleNames[r].toLowerCase() : roleNames[r])))} ${low.length > 1 ? 'are' : 'is'} under 6 pt, which is hard to read in print. Shorten the text, remove a line, or raise the details size.`);
    if (contrast(st.colors.ink, st.colors.paper) < 4.5) out.push('The text color is close to the card color. Choose a darker or lighter text color.');
    if (assets.photo && !a.used.photo && !b.used.photo) out.push('This design has no place for a photo. Choose Side photo or Round photo to show it.');
    if (assets.photo && a.photoDpi && a.photoDpi < 200) out.push(`The photo prints at about ${Math.round(a.photoDpi)} dpi here and may look soft. Use a larger photo or less zoom.`);
    const ld = Math.min(a.logoDpi || 1e9, b.logoDpi || 1e9); if (assets.logo && ld < 200) out.push(`The logo prints at about ${Math.round(ld)} dpi and may look soft. Use a larger file or an SVG.`);
    if (assets.logo && s.logoTint === 'original' && [...a.logoOn, ...b.logoOn].some(c => contrast(assets.logo.avg, c) < 1.7)) out.push('The logo is hard to see on one of the backgrounds. Set the logo color to One color, or change the card colors.');
    if (assets.logo && s.logoTint === 'one' && assets.logo.solid) out.push('This logo has a solid background, so One color fills the whole shape. Use a logo with a transparent background, or choose Original.');
    const cell = Math.min(a.cell || 9, b.cell || 9) / 72 * 25.4; if (cell < 0.33) out.push('The QR code squares are very small. Shorten the details, or use the website link instead.');
    if (s.qr === 'web' && !qrText()) out.push('Add your website so the QR code has a link to open.');
    if (s.qr !== 'none' && qrText() && !a.used.qr && !b.used.qr) out.push('There is too much text for a QR code. Shorten the details.');
    return out;
  }
  function warnings(a, b) {
    const m = [...(failed ? ['Some fonts did not load. Check your connection and reload the page.'] : []), ...(picMsg ? [picMsg] : []), ...problems(a, b)];
    const key = m.join('|'); if (warn.dataset.k === key) return; warn.dataset.k = key;
    warn.replaceChildren(...(m.length ? [h('div', { class: 'alert warn' }, icon('alert'), h('div', {}, m.map(t => h('p', {}, t))))] : []));
  }

  // ---- change, undo
  const snap = () => ({ ...s, custom: s.custom && { ...s.custom } }), same = (a, b) => Object.keys(a).every(k => KEEP.includes(k) || (k === 'custom' ? JSON.stringify(a[k]) === JSON.stringify(b[k]) : a[k] === b[k]));
  const undoBtn = h('button', { class: 'btn btn-quiet btn-sm', type: 'button', disabled: true, onclick: () => undo() }, icon('rotl', 'sm'), 'Undo');
  const keep = () => { if (!hist.length || !same(hist[hist.length - 1], s)) { hist.push(snap()); if (hist.length > 60) hist.shift(); } undoBtn.disabled = hist.length < 2; }, record = debounce(keep, 450);
  async function undo() { keep(); if (hist.length < 2) return; hist.pop(); const p = hist[hist.length - 1], v = Object.fromEntries(KEEP.map(k => [k, s[k]])), pics = p.logo !== s.logo || p.photo !== s.photo || p.logoClean !== s.logoClean; s = { ...p, custom: p.custom && { ...p.custom }, ...v }; if (pics) await loadPics(); buildForm(); redraw(); undoBtn.disabled = hist.length < 2; if (undoBtn.disabled) form.querySelector('input').focus(); announce('Last change undone.'); }
  const update = debounce(show, 40), thumbs = debounce(() => drawThumbs(), 260);
  const touch = (thumbsToo = true) => { const m = container.querySelector('.bz-exportbox .err-t'); if (m) m.textContent = ''; undoBtn.disabled = false; update(); if (thumbsToo) thumbs(); record(); };
  const redraw = () => { show(); thumbs(); };
  const need = async text => { if (needsFallback(text) && !faces[FALLBACK]) { try { await loadFaces([FALLBACK]); redraw(); } catch (e) { /* reported as characters that cannot be drawn */ } } };

  // ---- design cards: front and back of each, with the visitor's own details
  let turn = 0; const cells = new Map();
  function buildDesigns() {
    grid.replaceChildren(...DESIGNS.map(d => { const box = h('span', { class: 'prK-pair', 'aria-hidden': 'true' }), b = h('button', { type: 'button', class: 'prK-design', 'aria-pressed': String(d.id === s.design), onclick: () => pick(d) }, box, h('span', { class: 'prK-dn' }, d.name, d.photo ? h('small', {}, 'with photo') : null)); cells.set(d.id, { b, box }); return b; }));
  }
  function drawThumbs() {
    if (!ready) return; const my = ++turn, list = [designOf(s.design), ...DESIGNS.filter(d => d.id !== s.design)];
    const step = () => { if (my !== turn) return; const t0 = performance.now(); while (list.length && performance.now() - t0 < 14) { const d = list.shift(), files = filesFor(d, s.font || d.font); if (!files.every(f => faces[f])) continue; const cs = scenes(d).map(sc => paintScene(sc, assets, 250 / Math.max(sc.W, sc.H))); const { box } = cells.get(d.id); box.classList.toggle('tall', cs[0].height > cs[0].width * 1.1); box.replaceChildren(...cs); } if (list.length) setTimeout(step, 0); }; step();
  }
  function pick(d) { s.design = d.id; cells.forEach(({ b }, id) => b.setAttribute('aria-pressed', String(id === d.id))); drawThemes(); drawFonts(); orient.set(settings().orient); announce(`${d.name} selected.`); touch(false); }
  let orient = null;

  // ---- colors
  function drawThemes(focus) {
    const st = settings(), cur = s.custom ? '' : s.theme || designOf(s.design).theme, names = { paper: 'Card', ink: 'Text', accent: 'Accent', deep: 'Dark panel' };
    themeBox.replaceChildren(h('div', { class: 'prK-swatches', role: 'group', 'aria-label': 'Color themes' }, THEMES.map(t => h('button', { type: 'button', class: 'prK-theme', 'data-t': t.id, 'aria-pressed': String(t.id === cur), 'aria-label': t.name, title: t.name, onclick: () => { s.theme = t.id; s.custom = null; drawThemes(t.id); announce(`${t.name} colors.`); touch(); } }, [t.deep, t.accent, t.paper].map(c => h('i', { style: `background:${c}` }))))),
      h('div', { class: 'prK-own is-4' }, Object.entries(names).map(([k, t]) => h('label', {}, h('input', { type: 'color', value: st.colors[k], oninput: e => { s.custom = { ...settings().colors, [k]: e.target.value }; themeBox.querySelectorAll('.prK-theme').forEach(b => b.setAttribute('aria-pressed', 'false')); touch(); } }), h('span', {}, t)))));
    if (focus) themeBox.querySelector(`[data-t="${focus}"]`)?.focus();
  }
  function drawFonts() {
    const cur = settings().font, t = (s.name.trim() || 'Your name').slice(0, 22);
    fontBox.replaceChildren(...FONTS.map(f => {
      const c = canvasOf(300, 60); if (faces[f.d]) { const g = c.getContext('2d'), l = line(f.d, t), b = bounds([{ cmds: l.cmds() }]); if (b) { const k = Math.min(284 / b.w, 40, 40 / b.h); g.translate(2 - b.x * k, 30 - (b.y + b.h / 2) * k); g.scale(k, k); g.fillStyle = '#1b2342'; const p = new Path2D(l.cmds().map(q => q[0] + q.slice(1).map(v => v.toFixed(5)).join(' ')).join('')); g.fill(p); } } c.setAttribute('aria-hidden', 'true');
      return h('button', { type: 'button', class: 'prK-font', 'aria-pressed': String(f.id === cur), onclick: () => { s.font = f.id; fontBox.querySelectorAll('button').forEach((b, i) => b.setAttribute('aria-pressed', String(FONTS[i].id === f.id))); announce(`${f.name} selected.`); touch(); } }, c, h('span', {}, f.name));
    }));
  }
  const fontsSoon = debounce(drawFonts, 300);

  // ---- pictures
  const loadPics = async () => { [raw.logo, raw.photo] = await Promise.all([dataCanvas(s.logo), dataCanvas(s.photo)]); setLogo(); if (raw.photo) assets.photo = raw.photo; else delete assets.photo; };
  function picker(kind, box) {
    const isLogo = kind === 'logo', name = isLogo ? 'logo' : 'photo', input = h('input', { type: 'file', class: 'sr', accept: isLogo ? 'image/png,image/jpeg,image/webp,image/svg+xml,.svg' : 'image/png,image/jpeg,image/webp', tabindex: '-1', 'aria-hidden': 'true' });
    input.addEventListener('change', async () => {
      const f = input.files[0]; if (!f) return; picMsg = '';
      try { const c = await readPicture(f, isLogo ? 1400 : 1600); s[kind] = isLogo ? c.toDataURL('image/png') : flat(c).toDataURL('image/jpeg', 0.9); if (isLogo && s.logo.length > 2.5e6) s.logo = c.toDataURL('image/webp', 0.95); await loadPics(); if (isLogo && raw.logo && !assets.logo) { picMsg = 'That logo is blank or all white. Turn off "Remove white background", or choose another file.'; } if (!isLogo) { Object.assign(s, { zoom: 100, px: 50, py: 35 }); if (!designOf(s.design).photo) { pick(designOf('headshot')); announce('Photo added. The design changed to Round photo.'); } } draw(true); touch(); }
      catch (e) { picMsg = e.user ? e.message : 'That picture could not be opened. Use a JPG, PNG or WebP file.'; announce(picMsg); show(); }
      input.value = '';
    });
    const draw = focus => {
      const has = !!s[kind], btn = h('button', { class: 'btn btn-quiet btn-sm', type: 'button', onclick: () => input.click() }, icon('upload', 'sm'), has ? `Change ${name}` : `Add ${name}`), row = h('div', { class: 'prK-row' }, btn, has ? h('button', { class: 'btn btn-text', type: 'button', onclick: async () => { s[kind] = ''; picMsg = ''; await loadPics(); draw(true); touch(); announce(`${isLogo ? 'Logo' : 'Photo'} removed.`); } }, `Remove ${name}`) : null), kids = [row, input];
      if (has && isLogo) kids.push(check({ label: 'Remove white background', value: s.logoClean, onInput: v => { s.logoClean = v; setLogo(); touch(); } }).el, seg({ label: 'Logo color', value: s.logoTint, choices: [{ v: 'original', t: 'Original' }, { v: 'one', t: 'One color' }], help: 'One color prints the logo in the text color of the card.', onInput: v => { s.logoTint = v; touch(); } }).el);
      if (has && !isLogo) kids.push(h('div', { class: 'prK-3' }, [['zoom', 'Zoom', 100, 300], ['px', 'Left to right', 0, 100], ['py', 'Top to bottom', 0, 100]].map(([k, t, a, b]) => range({ label: t, min: a, max: b, value: s[k], format: v => v + '%', onInput: v => { s[k] = v; touch(); } }).el)));
      const host = h('div', {}, h('p', { class: 'prK-lbl' }, isLogo ? 'Logo' : 'Photo'), ...kids); dropAndLink(input, host, 'Drop a file or use a link'); box.replaceChildren(host); if (focus) btn.focus();
    };
    draw();
  }
  const flat = c => { const o = canvasOf(c.width, c.height), g = o.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, o.width, o.height); g.drawImage(c, 0, 0); return o; };

  // ---- form
  const checkField = { email: v => (v && !isEmail(v) ? 'Check the email address, for example name@example.com.' : ''), web: v => { const u = v && normaliseUrl(v); return u && (u.error || !/\.[^.\s]{2,}/.test(v)) ? 'Check the web address, for example www.example.com.' : ''; }, phone: v => (v && !cleanPhone(v.replace(/\b(ext|x)\b.*/i, '')).ok ? 'This does not look like a phone number. It prints as typed.' : '') };
  function buildForm() {
    const f = (k, label, o = {}) => { const x = field({ label, value: s[k], maxlength: 80, ...o, onInput: v => { s[k] = v; if (!checkField[k]?.(v.trim())) x.error(''); if (k === 'name') fontsSoon(); if (k === 'company' || k === 'name') ini.input.placeholder = initialsOf({ ...s, initials: '' }); need(v); touch(); } }); if (checkField[k]) { x.input.addEventListener('blur', () => x.error(checkField[k](s[k].trim()))); } fieldsBy[k] = x; return x.el; };
    const ini = field({ label: 'Initials', value: s.initials, maxlength: 3, placeholder: initialsOf({ ...s, initials: '' }), help: 'Used by the monogram designs. Leave empty to take them from the company or name.', onInput: v => { s.initials = v; need(v); touch(); } });
    const r = (k, label) => range({ label, min: 75, max: 140, step: 5, value: s[k], format: v => v + '%', onInput: v => { s[k] = v; touch(); } }).el;
    orient = seg({ label: 'Direction', value: settings().orient, choices: [{ v: 'landscape', t: 'Landscape' }, { v: 'portrait', t: 'Portrait' }], onInput: v => { s.orient = v; touch(); } }); orient.el.hidden = s.size === 'sq';
    picker('logo', logoBox); picker('photo', photoBox); buildDesigns(); drawThemes(); drawFonts();
    form.replaceChildren(h('div', { class: 'prK-top is-card' }, undoBtn,
        h('span', {}, h('button', { class: 'btn btn-quiet btn-sm', type: 'button', onclick: () => { keep(); Object.assign(s, DETAILS, SAMPLE); buildForm(); touch(); announce('Sample details loaded. Undo brings yours back.'); } }, icon('file', 'sm'), 'Load sample'), h('button', { class: 'btn btn-text', type: 'button', onclick: async () => { keep(); const v = Object.fromEntries(KEEP.map(k => [k, s[k]])); s = { ...BLANK(), ...v }; picMsg = ''; await loadPics(); buildForm(); touch(); announce('Card cleared. Undo brings it back.'); } }, 'Start again'))), mini,
      panel('Your details', h('div', { class: 'bz-2' }, f('name', 'Name', { maxlength: 60 }), f('title', 'Job title')), f('company', 'Company', { maxlength: 60 }), h('div', { class: 'bz-2' }, f('phone', 'Phone', { type: 'tel' }), f('email', 'Email', { type: 'email' })), h('div', { class: 'bz-2' }, f('web', 'Website', { type: 'url' }), f('address', 'Address', { maxlength: 120 })), h('div', { class: 'bz-2' }, f('x1', 'Extra line 1'), f('x2', 'Extra line 2'))),
      panel('Design', grid),
      panel('Logo, photo and QR code', h('div', { class: 'bz-2' }, logoBox, photoBox), ini.el, seg({ label: 'QR code', value: s.qr, choices: [{ v: 'contact', t: 'Save my contact' }, { v: 'web', t: 'Open my website' }, { v: 'none', t: 'No code' }], help: 'The contact code holds your name, job title, company, phone, email and website.', onInput: v => { s.qr = v; touch(); } }).el),
      panel('Colors', themeBox),
      panel('Text', fontBox, h('div', { class: 'bz-2' }, r('nameSize', 'Name size'), r('textSize', 'Details size')), seg({ label: 'Alignment', value: s.align, choices: [{ v: 'auto', t: 'As designed' }, { v: 'left', t: 'Left' }, { v: 'center', t: 'Center' }, { v: 'right', t: 'Right' }], onInput: v => { s.align = v; touch(); } }).el),
      panel('Size', seg({ label: 'Card size', value: s.size, choices: SIZES.map(x => ({ v: x.v, t: x.t })), onInput: v => { s.size = v; orient.el.hidden = v === 'sq'; plan(); touch(); } }).el, orient.el)); plan();
  }

  // ---- export
  const sheetText = () => { const st = settings(), z = size(), [W, H] = st.orient === 'portrait' ? [z.h, z.w] : [z.w, z.h]; return ['letter', 'a4'].map(p => sheetPlan(W, H, p)); };
  const planBox = h('ul', { class: 'prK-files' });
  const plan = () => { const [l, a] = sheetText(); planBox.replaceChildren(...['Print shop PDF, front and back, with bleed', `Home printing PDFs: ${l.n} cards on Letter, ${a.n} on A4`, 'PNG at 600 dpi and SVG of each side', 'Contact file (.vcf)'].map(t => h('li', {}, icon('check', 'sm'), t))); };
  const exp = exporter(gate, { label: 'Export card files', sig: () => JSON.stringify({ ...s, view: 0, guides: 0, round: 0, logo: s.logo.length + s.logo.slice(-80), photo: s.photo.length + s.photo.slice(-80) }),
    build: async () => {
      if (!ready) throw userError('The fonts are still loading. Try again in a moment.');
      const cards = scenes(), bad = [...new Set(cards.flatMap(c => [...c.bad]))];
      if (!s.name.trim() && !s.company.trim()) throw userError('Type a name or a company first.');
      if (bad.length) throw userError(`These characters cannot be drawn: ${bad.slice(0, 8).join(' ')}. Change the text, then export again.`);
      const base = fileSafe((s.name || s.company).trim().toLowerCase()) || 'business', title = `${s.name.trim() || s.company.trim()} business card`, urls = {}, [l, a] = sheetText(), z = size();
      for (const k of new Set(cards.flatMap(c => c.ops.filter(o => o.key).map(o => o.key)))) urls[k] = assets[k].toDataURL(k === 'photo' ? 'image/jpeg' : 'image/png', 0.92);
      const files = [{ name: `${base}-print-shop.pdf`, blob: await printPdf(cards, assets, { marks: s.marks, title }) }, { name: `${base}-home-letter.pdf`, blob: await sheetPdf(cards, assets, 'letter', { title }) }, { name: `${base}-home-a4.pdf`, blob: await sheetPdf(cards, assets, 'a4', { title }) }];
      for (const [i, side] of ['front', 'back'].entries()) { files.push({ name: `${base}-${side}-600dpi.png`, blob: await pngAt(paintScene(cards[i], assets, 600 / 72), 600) }, { name: `${base}-${side}.svg`, blob: new Blob([sceneSvg(cards[i], assets, `${title}, ${side}`, urls)], { type: 'image/svg+xml' }) }); }
      files.push({ name: `${base}.vcf`, blob: new Blob([vcard(s)], { type: 'text/vcard;charset=utf-8' }) }, { name: 'READ-ME-FIRST.txt', blob: new Blob([readme(base, z, l, a, s.marks)], { type: 'text/plain;charset=utf-8' }) });
      look.textContent = 'Card files ready.'; return { files: [{ name: `${base}-business-card.zip`, blob: await zipBlob(files) }] };
    } });
  const side = h('div', { class: 'bz-side' }, h('section', { class: 'card panel bz-preview', 'aria-label': 'Card preview' }, h('h2', {}, 'Your card'), stage, legend,
    seg({ label: 'Show', value: s.view, choices: [{ v: 'both', t: 'Both sides' }, { v: 'front', t: 'Front' }, { v: 'back', t: 'Back' }], onInput: v => { s.view = v; show(); } }).el,
    h('div', { class: 'prK-checks' }, check({ label: 'Print guides', value: s.guides, onInput: v => { s.guides = v; show(); } }).el, check({ label: 'Rounded corners (preview only)', value: s.round, onInput: v => { s.round = v; show(); } }).el, check({ label: 'Crop marks in the print shop PDF', value: s.marks, onInput: v => { s.marks = v; touch(false); } }).el),
    warn, h('div', {}, h('p', { class: 'prK-lbl' }, 'In the ZIP'), planBox), look, exp,
    h('p', { class: 'help' }, 'Colors are RGB. The print shop converts them to CMYK, so very bright colors can print a little duller. Your card stays in this browser until you choose Start again.')));
  container.replaceChildren(h('div', { class: 'bz-grid prK prK-cardtool' }, form, side));
  buildForm(); stage.replaceChildren(h('p', { class: 'prK-wait' }, 'Loading your card…'));
  (async () => {
    await loadPics(); const d = designOf(s.design);
    try { await loadFaces([...filesFor(d, s.font || d.font), ...(needsFallback(Object.keys(DETAILS).map(k => s[k]).join('')) ? [FALLBACK] : [])]); } catch (e) { failed = true; stage.replaceChildren(h('p', { class: 'prK-wait' }, 'The fonts did not load. Check your connection and reload the page.')); return; }
    ready = true; keep(); redraw();
    const rest = [...new Set([...DESIGNS.flatMap(x => filesFor(x, x.font)), ...FONTS.flatMap(x => [x.d, x.b, x.m])])]; await Promise.allSettled(rest.map(f => loadFaces([f]))).then(r => { failed = r.some(x => x.status === 'rejected'); }); drawFonts(); redraw();
  })();
}
function readme(base, z, l, a, marks) {
  const turn = p => (p.flip === 'long' ? 'flip on long edge' : 'flip on short edge');
  return ['BUSINESS CARD FILES', '', `Finished size: ${z.t}`, '', `${base}-print-shop.pdf`, `  Send this one to a print shop. Page 1 is the front, page 2 is the back. It has 0.125 in (3.2 mm) of bleed on every side${marks ? ' and crop marks' : ''}.`, '  Text is outlines, so no fonts are needed. Colors are RGB; the print shop converts them to CMYK.', '', `${base}-home-letter.pdf  (${l.n} cards)`, `${base}-home-a4.pdf  (${a.n} cards)`, '  For your own printer. Print at 100% or Actual size, never Fit to page.', `  Two-sided printing: Letter, ${turn(l)}; A4, ${turn(a)}. Print one test sheet on plain paper first and hold it up to the light.`, '  Cut along the small lines in the margins.', '', `${base}-front-600dpi.png and ${base}-back-600dpi.png`, `${base}-front.svg and ${base}-back.svg`, '  The finished card without bleed, for email, a website or a design app.', '', `${base}.vcf`, '  Your contact details. Attach it to an email, or open it on a phone to save the contact.', ''].join('\r\n');
}
