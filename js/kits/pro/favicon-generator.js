// Favicon generator: letters, an icon, an emoji or a picture become a complete favicon set.
import { h, icon, announce, panel, field, select, seg, check, range, debounce, store, exporter, userError, readImage, canvasOf, zipBlob, fileDrop } from './lib.js';
import { copyButton } from '../../ui.js';
import { contrastRatio } from '../qr-core.js';
import { loadFaces, faces, needsFallback, FALLBACK } from './business-card-maker-type.js';
import { EMOJI, FONTS, ICONS, WEIGHTS, avgColor, colorsOf, detailLoss, emojiSymbol, faviconFiles, firstEmoji, fontFile, hiddenShare, iconSymbol, inkBox, letterSymbol, readSvg, render, shortName, snippet } from './favicon-generator-core.js';

const BLANK = () => ({ src: 'text', text: 'M', font: 'fraunces', weight: 900, emoji: '🌿', icon: 'leaf', image: '', svg: '', fit: 'contain', shape: 'rounded', radius: 24, gap: 0, scale: 100, dy: 0, fill: 'solid', c1: '#1f4d3f', c2: '#3f8f6d', angle: 135, fg: '#f6e7b8', dark: false, dc1: '#bfe3cf', dc2: '#f6e7b8', dfg: '#173a30', back: '#ffffff', site: '', short: '', theme: '#1f4d3f', phone: 'circle' });
// [name, background, symbol, second gradient color]
const COLORS = [['Forest', '#1f4d3f', '#f6e7b8', '#3f8f6d'], ['Ink', '#16181d', '#ffffff', '#4a5264'], ['Cobalt', '#2447d8', '#ffffff', '#6d3fe0'], ['Tomato', '#d8402b', '#fff4e6', '#f08a3c'], ['Marigold', '#f3b52a', '#2b2110', '#f07f2e'], ['Plum', '#5a2a6e', '#ffd9ec', '#b8437f'], ['Lagoon', '#0d6e78', '#ffffff', '#2fb39a'], ['Blush', '#f8d9d6', '#7a1f36', '#f3b7a8'], ['Sky', '#d7ebfb', '#12406b', '#a6cdf4'], ['Paper', '#f4f3ef', '#1f2430', '#dcd8cc']];

export function mountFavicon(container, { slug, gate }) {
  let s = store.load(slug, BLANK()), sym = null, picture = null, bad = [], msg = '', failed = false, hist = [], blankEmoji = false;
  const form = h('div', { class: 'bz-form' }), body = h('div', { class: 'prK-src' }), sizes = h('div', { class: 'prK-sizes' }), scenes = h('div', { class: 'prK-scenes' }), warn = h('div', { class: 'prK-warn', role: 'status' }), mini = h('div', { class: 'prK-mini prK-fmini', 'aria-hidden': 'true' }), code = h('pre', { class: 'prK-code', tabindex: '0', 'aria-label': 'HTML code' }), done = h('p', { class: 'help prK-status', role: 'status' }), colorBox = h('div', { class: 'prK-fcolors' }), files = h('p', { class: 'help' });

  // ---- the symbol for the current source
  async function build() {
    bad = []; blankEmoji = false; const src = s.src;
    if (src === 'text') { const f = fontFile(s), t = s.text.trim(), need = [f, ...(needsFallback(t) ? [FALLBACK] : [])]; if (!need.every(x => faces[x])) { try { await loadFaces(need); failed = false; } catch (e) { failed = true; sym = null; return; } if (s.src !== src || fontFile(s) !== f) return build(); } const r = t ? letterSymbol(f, s.text.trim()) : { bad: [], sym: null }; bad = r.bad; sym = r.sym; }
    else if (src === 'icon') sym = iconSymbol(s.icon);
    else if (src === 'emoji') { const e = firstEmoji(s.emoji); sym = emojiSymbol(e); blankEmoji = !!e && !sym; }
    else sym = picture;
  }
  const hasSvg = () => !!(sym && (sym.d || sym.svg)), canDark = () => s.src === 'text' || s.src === 'icon' || (s.src === 'image' && !!s.svg);

  // ---- previews
  const shot = (n, o, css = n) => { const c = render(n, s, sym, o); c.style.width = c.style.height = css + 'px'; c.setAttribute('aria-hidden', 'true'); return c; };
  const dpr = () => Math.min(3, Math.max(1, Math.round(window.devicePixelRatio || 1)));
  const tab = dark => h('div', { class: 'prK-tabs' + (dark ? ' is-dark' : '') }, h('div', { class: 'prK-tab on' }, shot(16 * dpr(), { dark }, 16), h('span', {}, s.site.trim() || 'Your site name'), h('i', {}, '×')), h('div', { class: 'prK-tab' }, h('b', {}), h('span', {}, 'New tab')));
  function show() {
    store.save(slug, s); const site = s.site.trim() || 'Your site name', short = shortName(s) || 'Your site';
    if (!sym) { sizes.replaceChildren(h('p', { class: 'prK-wait' }, failed ? 'The font did not load. Check your connection and reload the page.' : s.src === 'image' ? 'Add a picture and your favicon appears here.' : 'Type a letter or choose a symbol, and your favicon appears here.')); scenes.replaceChildren(); mini.replaceChildren(); }
    else {
      const big = shot(16, {}, 96); big.className = 'prK-px';
      sizes.replaceChildren(...[16, 32, 48].map(n => h('figure', {}, h('div', {}, shot(n)), h('figcaption', {}, `${n} px`))), h('figure', {}, h('div', {}, big), h('figcaption', {}, '16 px, enlarged')));
      const host = 'www.example.com', apple = shot(60 * dpr(), { mode: 'apple' }, 60), mask = shot(72 * dpr(), { mode: 'mask' }, 72), safe = shot(72 * dpr(), { mode: 'mask' }, 72); mask.className = 'mask-' + s.phone;
      const scene = (t, ...k) => h('figure', { class: 'prK-scene' }, h('figcaption', {}, t), ...k), ghost = () => h('div', { class: 'app' }, h('b', {}), h('span', {}, '\u00a0'));
      scenes.replaceChildren(scene('Browser tab', tab(false), tab(true)),
        scene('Google result', h('div', { class: 'prK-serp' }, h('div', { class: 'who' }, h('span', { class: 'dot' }, shot(18 * dpr(), {}, 18)), h('div', {}, h('p', {}, site), h('p', { class: 'u' }, `https://${host}`))), h('p', { class: 't' }, `${site}: home page`), h('p', { class: 'd' }, 'Your page description appears here, next to the favicon and the site name.'))),
        h('div', { class: 'prK-phones' }, scene('iPhone home screen', h('div', { class: 'prK-ios' }, ghost(), h('div', { class: 'app' }, apple, h('span', {}, short)), ghost())),
          scene('Android', h('div', { class: 'prK-android' }, h('div', { class: 'app' }, mask, h('span', {}, short)), h('div', { class: 'app' }, h('div', { class: 'safe' }, safe, h('i', {})), h('span', {}, 'Safe zone'))))));
      mini.replaceChildren(shot(48), shot(32), shot(16), tab(false));
    }
    code.textContent = snippet(s, hasSvg()); files.textContent = `The ZIP holds favicon.ico, PNG icons from 16 to 512 px, an iPhone icon, an Android maskable icon, ${hasSvg() ? 'favicon.svg, ' : ''}site.webmanifest and a guide for HTML, WordPress, Shopify and Wix.${hasSvg() ? '' : ' There is no SVG for photos and emoji, because they are made of pixels.'}`;
    check16();
  }
  const check16 = debounce(() => {
    const m = [...(msg ? [msg] : [])];
    if (failed) m.push('The font did not load. Check your connection and try another font.');
    if (bad.length) m.push(`This tool cannot draw ${bad.join(' ')} as letters. Use Latin, Greek or Cyrillic letters, or upload a picture.`);
    if (blankEmoji) m.push('Your device has no picture for that emoji. Choose another one.');
    if (sym) {
      const col = colorsOf(s), own = sym.img ? avgColor(sym) : col.fg, low = s.shape === 'none' ? 9 : Math.min(contrastRatio(own, col.c1), contrastRatio(own, col.c2)), photoFill = s.src === 'image' && s.fit === 'cover';
      if (sym.img ? s.shape !== 'none' && !photoFill && Math.max(hiddenShare(sym, col.c1), hiddenShare(sym, col.c2)) > 0.6 : low < 3) m.push(sym.img ? 'Much of the picture is close in color to the background. Choose a lighter or darker background.' : `The symbol and the background are close in color (${low.toFixed(1)}:1). Make one lighter or darker so the icon reads at small sizes.`);
      if (s.dark && canDark() && s.shape !== 'none' && !sym.img) { const d = colorsOf(s, true), l = Math.min(contrastRatio(d.fg, d.c1), contrastRatio(d.fg, d.c2)); if (l < 3) m.push(`The dark mode colors are close to each other (${l.toFixed(1)}:1). Make one lighter or darker.`); }
      const on = s.shape === 'none' ? own : col.c1; if (!(s.dark && hasSvg() && s.shape === 'none')) { if (contrastRatio(on, '#202124') < 1.35) m.push(`The icon almost disappears on dark browser tabs. ${hasSvg() ? 'Turn on the dark mode colors, or use' : 'Use'} a lighter color.`); } if (contrastRatio(on, '#ffffff') < 1.25 && (s.shape === 'none' || low < 3)) m.push('The icon almost disappears on light browser tabs. Use a darker color or add a background shape.');
      const loss = detailLoss(s, sym); container.dataset.loss = loss.toFixed(3); if (s.src === 'text' && [...s.text.trim()].length > 2) m.push('Three letters are hard to read at 16 px. One or two work better.'); else if (loss > 0.3) m.push(s.src === 'image' ? 'Small details are lost at 16 px. Use a simpler picture, such as only the symbol from your logo, or choose Fill the shape.' : 'Fine details are lost at 16 px. Make the symbol larger, or choose a heavier or simpler one.');
    }
    const key = m.join('|'); if (warn.dataset.k === key) return; warn.dataset.k = key; warn.replaceChildren(...(m.length ? [h('div', { class: 'alert warn' }, icon('alert'), h('div', {}, m.map(t => h('p', {}, t))))] : []));
  }, 180);

  // ---- change, undo
  const same = (a, b) => Object.keys(b).every(k => k === 'phone' || a[k] === b[k]), keep = () => { if (!hist.length || !same(hist[hist.length - 1], s)) { hist.push({ ...s }); if (hist.length > 60) hist.shift(); } undoBtn.disabled = hist.length < 2; }, record = debounce(keep, 450);
  const undoBtn = h('button', { class: 'btn btn-quiet btn-sm', type: 'button', disabled: true, onclick: async () => { keep(); if (hist.length < 2) return; hist.pop(); const p = hist[hist.length - 1], pic = p.image !== s.image || p.svg !== s.svg; s = { ...p, phone: s.phone }; if (pic) await loadPicture(); buildForm(); await run(); undoBtn.disabled = hist.length < 2; if (undoBtn.disabled) form.querySelector('input').focus(); announce('Last change undone.'); } }, icon('rotl', 'sm'), 'Undo');
  let turn = 0; const run = async () => { const my = ++turn; await build(); if (my === turn) show(); }, soon = debounce(run, 40);
  const touch = () => { const m = container.querySelector('.bz-exportbox .err-t'); if (m) m.textContent = ''; undoBtn.disabled = false; soon(); record(); };

  // ---- pictures
  async function loadPicture() {
    picture = null; try { if (s.svg) picture = await readSvg(s.svg); else if (s.image) { const im = new Image(); await new Promise((a, b) => { im.onload = a; im.onerror = b; im.src = s.image; }); const c = canvasOf(im.width, im.height); c.getContext('2d').drawImage(im, 0, 0); const b = inkBox(c); picture = b && { img: c, ...b }; } } catch (e) { picture = null; }
  }
  async function takeFile(list) {
    const f = list[0]; msg = '';
    try {
      if (/svg/.test(f.type) || /\.svg$/i.test(f.name)) { const t = await f.text(); await readSvg(t); s.svg = t; s.image = ''; }
      else { const c = await readImage(f, 1024), b = inkBox(c); if (!b) throw userError('That picture is fully transparent. Choose another one.'); if (Math.min(b.w, b.h) < 180) msg = `This picture is only ${b.w} x ${b.h} px, so the large icons will look soft. Use one of at least 512 px if you can.`; s.image = c.toDataURL('image/png'); if (s.image.length > 2.5e6) s.image = c.toDataURL('image/webp', 0.95); s.svg = ''; }
      await loadPicture(); if (!picture) throw userError('That picture could not be opened. Use a PNG, JPG, WebP or SVG file.'); drawSource(); touch(); announce('Picture added.');
    } catch (e) { msg = e.user ? e.message : 'That picture could not be opened. Use a PNG, JPG, WebP or SVG file.'; announce(msg); check16(); }
  }

  // ---- form parts
  function tiles(list, cur, cls, draw, set) { const box = h('div', { class: cls, role: 'group' }); box.replaceChildren(...list.map(([v, name]) => h('button', { type: 'button', 'aria-label': name, title: name, 'aria-pressed': String(v === cur()), onclick: () => { set(v); box.querySelectorAll('button').forEach((b, i) => b.setAttribute('aria-pressed', String(list[i][0] === v))); touch(); } }, draw(v)))); return box; }
  function drawSource() {
    if (s.src === 'text') {
      const f = FONTS.find(x => x.id === s.font) || FONTS[0], wt = select({ label: 'Weight', value: String(f.weights.includes(+s.weight) ? s.weight : f.d), choices: f.weights.map(w => ({ v: String(w), t: WEIGHTS[w] })), onInput: v => { s.weight = +v; touch(); } }); wt.input.disabled = f.weights.length < 2;
      const t = field({ label: 'Letters', value: s.text, maxlength: 12, help: 'One to three. One letter is the clearest.', onInput: v => { const c = [...v.normalize('NFC')].slice(0, 3).join(''); if (c !== v) t.set(c); s.text = c; touch(); } });
      body.replaceChildren(t.el, h('div', { class: 'bz-2' }, select({ label: 'Font', value: f.id, choices: FONTS.map(x => ({ v: x.id, t: x.name })), onInput: v => { s.font = v; s.weight = FONTS.find(x => x.id === v).d; drawSource(); body.querySelector('select').focus(); touch(); } }).el, wt.el));
    } else if (s.src === 'icon') { const b = tiles(ICONS.map(i => [i[0], i[1]]), () => s.icon, 'prK-icons', v => { const e = h('span', { html: `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="${ICONS.find(i => i[0] === v)[2]}"/></svg>` }); return e.firstChild; }, v => { s.icon = v; }); b.setAttribute('aria-label', 'Icons'); body.replaceChildren(b); }
    else if (s.src === 'emoji') { const own = field({ label: 'Your own emoji', value: s.emoji, maxlength: 20, help: 'Paste any emoji. The picture comes from your device and its maker owns the artwork, so use letters or an icon for a brand mark.', onInput: v => { s.emoji = v; touch(); } }), b = tiles(EMOJI.map(e => [e, `Emoji ${e}`]), () => s.emoji, 'prK-icons is-emoji', v => v, v => { s.emoji = v; own.set(v); }); b.setAttribute('aria-label', 'Emoji'); body.replaceChildren(b, own.el); }
    else {
      const has = !!picture, drop = fileDrop({ title: has ? 'Use another picture' : 'Add your logo or picture', hint: 'PNG, JPG, WebP or SVG. A square symbol of 512 px or more works best.', accept: 'image/png,image/jpeg,image/webp,image/svg+xml,.svg', button: 'Choose picture', onFiles: takeFile }); drop.classList.toggle('is-small', has);
      body.replaceChildren(drop, ...(has ? [seg({ label: 'Fit', value: s.fit, choices: [{ v: 'contain', t: 'Show all' }, { v: 'cover', t: 'Fill the shape' }], onInput: v => { s.fit = v; touch(); } }).el] : []));
    }
    darkBox.hidden = !canDark(); drawColors();
  }
  const swatch = (k, label) => h('label', { class: 'prK-c' }, h('input', { type: 'color', value: s[k], oninput: e => { const link = k === 'c1' && s.theme === s.c1; s[k] = e.target.value; if (link) { s.theme = s.c1; const t = form.querySelector('[data-k=theme]'); if (t) t.value = s.c1; } colorBox.querySelectorAll('.prK-duo').forEach(b => b.setAttribute('aria-pressed', 'false')); touch(); }, 'data-k': k }), h('span', {}, label));
  function drawColors(focus) {
    const none = s.shape === 'none', art = s.src === 'text' || s.src === 'icon', duo = h('div', { class: 'prK-duos', role: 'group', 'aria-label': 'Color pairs' }, COLORS.map(([n, a, b, c]) => h('button', { type: 'button', class: 'prK-duo', 'data-n': n, 'aria-label': n, title: n, 'aria-pressed': String(s.c1 === a && s.fg === b), onclick: () => { if (s.theme === s.c1) s.theme = a; Object.assign(s, { c1: a, fg: b, c2: c }); const t = form.querySelector('[data-k=theme]'); if (t) t.value = s.theme; drawColors(n); touch(); } }, h('i', { style: `background:${s.fill === 'gradient' ? `linear-gradient(135deg,${a},${c})` : a}` }, art ? h('b', { style: `background:${b}` }) : null))));
    colorBox.replaceChildren(...[none && !art ? h('p', { class: 'help' }, 'Choose a background shape to set its color.') : duo, none ? null : seg({ label: 'Background fill', value: s.fill, choices: [{ v: 'solid', t: 'One color' }, { v: 'gradient', t: 'Gradient' }], onInput: v => { s.fill = v; drawColors(); colorBox.querySelector('.seg input:checked').focus(); touch(); } }).el, h('div', { class: 'prK-own' }, none ? null : swatch('c1', s.fill === 'gradient' ? 'Start' : 'Background'), !none && s.fill === 'gradient' ? swatch('c2', 'End') : null, art ? swatch('fg', 'Symbol') : null), !none && s.fill === 'gradient' ? range({ label: 'Gradient direction', min: 0, max: 360, step: 15, value: s.angle, format: v => v + '°', onInput: v => { s.angle = v; touch(); } }).el : null].filter(Boolean));
    if (focus) colorBox.querySelector(`[data-n="${focus}"]`)?.focus();
    const dg = !none && s.fill === 'gradient'; darkCols.replaceChildren(...[none ? null : swatch('dc1', dg ? 'Dark start' : 'Dark background'), dg ? swatch('dc2', 'Dark end') : null, art ? swatch('dfg', 'Dark symbol') : null].filter(Boolean)); darkCols.hidden = !s.dark;
  }
  const darkCols = h('div', { class: 'prK-own' }), darkBox = h('div', { class: 'prK-darkbox' });
  function buildForm() {
    const r = (k, label, min, max, format, help) => range({ label, min, max, value: s[k], format, help, onInput: v => { s[k] = v; touch(); } }), pct = v => v + '%', radius = r('radius', 'Corner radius', 0, 50, pct), gap = r('gap', 'Space around the shape', 0, 20, pct), shapeCtl = () => { radius.el.hidden = s.shape !== 'rounded'; gap.el.hidden = s.shape === 'none'; back.hidden = s.shape !== 'none'; };
    const back = h('div', {}, h('div', { class: 'prK-own' }, swatch('back', 'Phone icon background')), h('p', { class: 'help' }, 'iPhone and Android icons cannot be transparent, so they use this color.'));
    darkBox.replaceChildren(check({ label: 'Different colors in dark mode', value: s.dark, help: 'Used by favicon.svg in browsers that support it. Other files keep the main colors.', onInput: v => { s.dark = v; darkCols.hidden = !v; touch(); } }).el, darkCols);
    form.replaceChildren(h('div', { class: 'prK-top' }, undoBtn, h('button', { class: 'btn btn-text', type: 'button', onclick: async () => { keep(); s = BLANK(); msg = ''; picture = null; buildForm(); touch(); announce('Back to the starting icon. Undo brings yours back.'); } }, 'Start again')), mini,
      panel('Symbol', seg({ label: 'Make it from', value: s.src, choices: [{ v: 'text', t: 'Letters' }, { v: 'image', t: 'Picture or logo' }, { v: 'icon', t: 'Icon' }, { v: 'emoji', t: 'Emoji' }], onInput: v => { s.src = v; msg = ''; drawSource(); touch(); } }).el, body),
      panel('Shape', seg({ label: 'Background', value: s.shape, choices: [{ v: 'rounded', t: 'Rounded' }, { v: 'square', t: 'Square' }, { v: 'circle', t: 'Circle' }, { v: 'none', t: 'None' }], onInput: v => { s.shape = v; shapeCtl(); drawColors(); touch(); } }).el, h('div', { class: 'bz-2' }, r('scale', 'Symbol size', 40, 160, pct).el, r('dy', 'Move up or down', -25, 25, v => (v > 0 ? '+' : '') + v).el, radius.el, gap.el), back),
      panel('Colors', colorBox, darkBox),
      panel('Site details', h('div', { class: 'bz-2' }, field({ label: 'Site name', value: s.site, maxlength: 60, placeholder: 'Your site name', help: 'Phones read it from the files.', onInput: v => { s.site = v; touch(); } }).el, field({ label: 'Short name for phones', value: s.short, maxlength: 20, placeholder: 'Taken from the site name', help: 'About 12 letters fit under an icon.', onInput: v => { s.short = v; touch(); } }).el), h('div', { class: 'prK-own' }, swatch('theme', 'Theme color')), h('p', { class: 'help' }, 'Android and some browsers use the theme color around your page.')));
    drawSource(); shapeCtl();
  }

  const exp = exporter(gate, { label: 'Export favicon files', sig: () => JSON.stringify({ ...s, phone: 0, image: s.image.length + s.image.slice(-80), svg: s.svg.length + s.svg.slice(-200) }),
    build: async () => {
      await build(); if (bad.length) throw userError(`This tool cannot draw ${bad.join(' ')} as letters. Change the letters, then export again.`);
      if (!sym) throw userError(failed ? 'The font did not load. Check your connection and try again.' : s.src === 'image' ? 'Add a picture first.' : s.src === 'emoji' ? 'Choose an emoji first.' : 'Type a letter first.');
      const zip = await zipBlob(await faviconFiles(s, sym)); done.textContent = s.site.trim() ? 'Favicon files ready.' : 'Favicon files ready. The site name was empty, so the files say "My website".'; return { files: [{ name: 'favicon-files.zip', blob: zip }] };
    } });
  const side = h('div', { class: 'bz-side' }, h('section', { class: 'card panel bz-preview', 'aria-label': 'Favicon preview' }, h('h2', {}, 'Your favicon'), sizes, warn, scenes, seg({ label: 'Android icon shape', value: s.phone, choices: [{ v: 'circle', t: 'Circle' }, { v: 'squircle', t: 'Rounded' }, { v: 'square', t: 'Square' }], onInput: v => { s.phone = v; show(); } }).el, files, done, exp)), html =
    h('section', { class: 'card panel bz-preview prK-html', 'aria-label': 'HTML code' }, h('h2', {}, 'HTML code'), h('p', { class: 'help' }, 'Paste between <head> and </head> after you upload the files to the top folder of your site.'), code, copyButton(() => code.textContent, 'Copy code'));
  container.replaceChildren(h('div', { class: 'bz-grid prK prK-favtool' }, form, side, html)); buildForm();
  (async () => { await loadPicture(); if (s.src === 'image') drawSource(); await run(); keep(); })();
}
