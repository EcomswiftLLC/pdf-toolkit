// Font generator, second mode: words as artwork with fonts, effects, bends and a paid ZIP (PNG, JPG, SVG).
import { h, icon, announce, panel, field, textarea, select, seg, check, range, debounce, store, exporter, userError, fileSafe, zipBlob, canvasOf } from './lib.js';
import { toBlob } from '../office-lib.js';
import { loadFace, shape, glyphCmds } from './signature-generator-type.js';
import { FONTS, MOODS, SHAPES, METALS, EFFECTS, BACKUP, fontOf, fileOf, heaviest, effectOf, layout, scene, draw, toSvg, pathD, lum, usesMasks, boxOf } from './font-generator-art.js';

const L = (name, o) => ({ name, o: { weight: 400, shape: 'none', amount: 40, spacing: 0, leading: 45, depth: 40, thick: 35, angle: 60, metal: 'gold', bg: null, caps: false, same: false, align: 'center', ...o } });
export const LOOKS = [
  L('Diner sign', { font: 'lilita-one', effect: 'block', a: '#FFC83D', c2: '#D1352B', c3: '#3A1220', bg: '#A9DCD3', shape: 'arch', amount: 38, depth: 38, thick: 30, angle: 75, leading: 42 }),
  L('Gold foil', { font: 'playfair-display', weight: 900, effect: 'foil', a: '#E9BE55', c2: '#A8701B', c3: '#6B3F0C', depth: 25, angle: 70 }),
  L('Night light', { font: 'pacifico', effect: 'neon', a: '#FF4FA3', c2: '#3DE0FF', c3: '#1A1446', bg: '#130E26', depth: 35, thick: 22 }),
  L('Road trip', { font: 'yellowtail', effect: 'layers', a: '#D8442F', c2: '#F2A33C', c3: '#24586B', shape: 'rise', amount: 28, depth: 22, angle: 65 }),
  L('Sticker', { font: 'baloo-2', weight: 800, effect: 'sticker', a: '#3F4FD9', c2: '#FFFFFF', c3: '#FFC83D', depth: 40, thick: 35, leading: 34, shape: 'wave', amount: 35 }),
  L('Comic dots', { font: 'bangers', effect: 'halftone', a: '#FFD23F', c2: '#F0592A', c3: '#1C2350', depth: 45, angle: 50, spacing: 3 }),
  L('Poster shadow', { font: 'archivo-black', effect: 'long', a: '#FFFFFF', c2: '#B93A2B', c3: '#3A1220', bg: '#F0654A', angle: 45, depth: 55, caps: true, same: true, leading: 32 }),
  L('Sundown', { font: 'righteous', effect: 'slices', a: '#FFB23E', c2: '#E0357C', c3: '#4A1C6B', depth: 40, caps: true }),
  L('Fine print', { font: 'cinzel', weight: 500, effect: 'clean', a: '#1F3D36', c2: '#B08A4A', c3: '#EADFC8', spacing: 14, caps: true, leading: 70 }),
];
const SETS = [['Mustard and brick', '#FFC83D', '#D1352B', '#3A1220'], ['Coral and ink', '#FF6257', '#1E2A4A', '#FFD7A8'], ['Cobalt and sky', '#2F5BFF', '#9FD3FF', '#0E1B4D'], ['Fern and honey', '#0F7A62', '#F5C945', '#0B2E2B'], ['Pink and violet', '#FF6FB1', '#6C3BFF', '#1C0E4B'], ['Violet and mint', '#7A3FF2', '#1FC9B7', '#2B0F5C'], ['Ink and blush', '#1B2342', '#F0836E', '#F9D5C9'], ['White and black', '#FFFFFF', '#111827', '#8B94A7'], ['Aqua and rose', '#24C6E8', '#FF4FA3', '#1A1446'], ['Clay and teal', '#C9563C', '#1E7F86', '#F3C98B']];
const DARK = '#101322', WORDS = 'Golden\nHour';
const BLANK = () => ({ text: WORDS, look: 0, ...LOOKS[0].o });
const cased = s => (s.caps ? s.text.toLocaleUpperCase() : s.text).split(/\r?\n/).map(x => x.trim()).filter(Boolean);
const hex6 = v => /^#[0-9a-f]{6}$/i.test(v);

export function artStudio(container, { slug, gate }) {
  const key = slug + ':art'; let s = { ...BLANK(), ...store.load(key, BLANK()) };
  const sane = () => { if (!FONTS.some(f => f.id === s.font)) s.font = 'lilita-one'; if (!EFFECTS.some(e => e.id === s.effect)) s.effect = 'clean'; for (const k of ['a', 'c2', 'c3']) if (!hex6(s[k])) s[k] = '#1B2342'; if (s.bg && !hex6(s.bg)) s.bg = null; }; sane();
  let faces = {}, sc = null, lay = null, seq = 0, hist = [JSON.stringify(s)], fut = [], failed = false;
  const form = h('div', { class: 'bz-form' }), stage = h('div', { class: 'prM-stage' }), mini = h('div', { class: 'prM-mini', 'aria-hidden': 'true' }), warn = h('div', { role: 'status', class: 'prM-warn' }), looks = h('div', { class: 'prM-looks', role: 'group', 'aria-label': 'Ready-made looks' }), fx = h('div', { class: 'prM-fx', role: 'group', 'aria-label': 'Effects' });
  const face = async (id, weight) => { const f = fileOf(fontOf(id), weight); return (faces[f] ||= await loadFace(f)); };
  const backup = async lines => { const f = faces[fileOf(fontOf(s.font), s.weight)]; return f && lines.some(l => [...l].some(c => !/\s/.test(c) && f.ot.charToGlyphIndex(c) === 0)) ? (faces.backup ||= await loadFace(BACKUP)) : null; };

  // ---- preview
  // light letters need a dark board, unless the effect already surrounds them with a darker color
  const around = { block: 'c2', double: 'c2', shadow: 'c2', gap: 'c2', layers: 'c2', long: 'c2', halftone: 'c3' };
  const needsDark = (e, o) => e === 'neon' || (!['foil', 'chrome', 'sticker'].includes(e) && lum(o.a) > 0.6 && !(around[e] && lum(o[around[e]]) < 0.45)), isDark = () => !s.bg && needsDark(s.effect, s);
  async function show() {
    const my = ++seq; store.save(key, s); const lines = cased(s), msgs = [];
    if (!lines.length) { sc = lay = null; stage.className = 'prM-stage'; stage.replaceChildren(h('p', { class: 'prM-empty' }, 'Type a word or two to see your artwork here.')); mini.hidden = true; warn.replaceChildren(); return; }
    let f, b; try { f = await face(s.font, s.weight); b = await backup(lines); failed = false; } catch (e) { failed = true; }
    if (my !== seq) return;
    if (failed) { sc = null; warn.replaceChildren(h('div', { class: 'alert warn' }, icon('alert'), h('p', {}, 'This font did not load. Check your connection, then choose the font again.'))); return; }
    lay = layout(lines.slice(0, 4), f, b, s); sc = scene(lay, s);
    if (lines.length > 4) msgs.push('Only the first four lines are used.');
    if (lay.swapped.length) msgs.push(`${fontOf(s.font).name} has no ${lay.swapped.slice(0, 8).join(' ')}, so a plain bold font draws ${lay.swapped.length === 1 ? 'that letter' : 'those letters'}.`);
    if (lay.missing.length) msgs.push(`These characters cannot be drawn and are left out: ${lay.missing.slice(0, 8).join(' ')}. The artwork fonts cover Latin letters; Greek and Cyrillic use a plain bold font. Emoji and other scripts are not supported.`);
    if (!s.bg && isDark()) msgs.push('These letters are light, so the JPG gets a dark background. The PNG and SVG stay transparent.');
    if (sc) {
      const c = draw(sc, Math.min(1000, Math.round(700 * sc.box.w / sc.box.h))); c.className = 'prM-art'; c.setAttribute('role', 'img'); c.setAttribute('aria-label', `Preview: ${lines.join(' ')} in ${fontOf(s.font).name} with the ${effectOf(s.effect).name} effect`);
      const m = canvasOf(360, 360 * c.height / c.width), g = m.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, m.width, m.height); mini.replaceChildren(m); mini.hidden = false;
      stage.replaceChildren(c);
    } else { mini.hidden = true; stage.replaceChildren(h('p', { class: 'prM-empty' }, 'Nothing to draw yet. Use letters or numbers.')); }
    for (const el of [stage, mini]) { el.classList.toggle('is-clear', !s.bg); el.classList.toggle('is-dark', isDark()); el.style.background = s.bg || ''; }
    warn.replaceChildren(...(msgs.length ? [h('div', { class: 'alert info' }, icon('info'), h('div', {}, msgs.map(t => h('p', {}, t))))] : []));
  }
  const thumbText = () => { const l = cased(s)[0] || 'Text'; return [[...(l.split(' ').sort((a, b) => b.length - a.length)[0] || 'Text')].slice(0, 7).join('')]; };
  async function thumb(box, o, words, wdt = 300, ratio = 0.52) {
    try {
      const f = await face(o.font, o.weight), l = layout(words, f, null, o), sn = l.cmds.length ? scene(l, o) : null, c = canvasOf(wdt, wdt * ratio), g = c.getContext('2d'); if (o.bg) { g.fillStyle = o.bg; g.fillRect(0, 0, c.width, c.height); }
      if (sn) { const k = Math.min(c.width / sn.box.w, c.height / sn.box.h) * (o.bg ? 1 : 0.94), t = draw(sn, sn.box.w * k, { bg: null }); g.drawImage(t, (c.width - t.width) / 2, (c.height - t.height) / 2); }
      box.replaceChildren(c);
    } catch (e) { box.replaceChildren(h('span', { class: 'help' }, 'Not loaded')); }
  }
  const fxThumbs = debounce(async () => { const my = seq; for (const b of fx.querySelectorAll('button')) { const o = { ...s, effect: b.dataset.v, shape: 'none', same: false, spacing: Math.min(s.spacing, 8), bg: b.dataset.v === 'neon' ? s.bg || DARK : null }, dark = b.dataset.v !== 'neon' && needsDark(b.dataset.v, s); await thumb(b.firstChild, o, thumbText(), 240); b.firstChild.classList.toggle('is-dark', dark); await new Promise(r => setTimeout(r)); if (my !== seq && seq - my > 3) return; } }, 260);
  const lookThumbs = debounce(async () => { for (const [i, b] of [...looks.querySelectorAll('button')].entries()) await thumb(b.firstChild, { ...LOOKS[i].o, same: false }, thumbText(), 300, 0.56); }, 300);

  // ---- history
  const mark = debounce(() => { const j = JSON.stringify(s); if (j !== hist[hist.length - 1]) { hist.push(j); if (hist.length > 60) hist.shift(); fut = []; } sync(); }, 350);
  const step = (from, to) => { const cur = JSON.stringify(s); if (from === hist) { if (hist[hist.length - 1] === cur) hist.pop(); if (!hist.length) { hist.push(cur); return; } to.push(cur); s = JSON.parse(hist[hist.length - 1]); } else { if (!from.length) return; s = JSON.parse(from.pop()); hist.push(JSON.stringify(s)); } build(); touch(false); sync(); };
  const undo = h('button', { class: 'btn btn-quiet btn-sm', type: 'button', onclick: () => { step(hist, fut); announce('Undone.'); } }, icon('rotl', 'sm'), 'Undo'), redo = h('button', { class: 'btn btn-quiet btn-sm', type: 'button', onclick: () => { step(fut, hist); announce('Redone.'); } }, icon('rotr', 'sm'), 'Redo');
  const sync = () => { undo.disabled = hist.length < 2; redo.disabled = !fut.length; };
  const showSoon = debounce(show, 45);
  const touch = (rec = true) => { const m = container.querySelector('.bz-exportbox .err-t'); if (m) m.textContent = ''; showSoon(); if (rec) mark(); };

  // ---- fonts
  let mood = 'all', query = '', watch = null;
  const fontList = h('div', { class: 'prM-fonts', role: 'group', 'aria-label': 'Fonts' }), fontNone = h('p', { class: 'help', role: 'status' }), weightBox = h('div');
  async function nameArt(btn, f) {
    try {
      const fc = await loadFace(fileOf(f, f.weights.some(x => x[0] === 600) ? 600 : f.weights.length > 1 ? heaviest(f) : 400)), { glyphs } = shape(fc, f.name, { liga: true }), k = 1000 / fc.em, cmds = [];
      for (const g of glyphs) for (const c of glyphCmds(fc, g.g)) { const n = [c[0]]; for (let j = 1; j < c.length; j += 2) n.push((c[j] + g.x) * k, c[j + 1] * k); cmds.push(n); }
      const b = boxOf(cmds), top = Math.min(-820, b.y), H = Math.max(260, b.y + b.h) - top, el = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); el.setAttribute('viewBox', `${b.x} ${top} ${Math.max(b.w, H * 3.6)} ${H}`); el.setAttribute('preserveAspectRatio', 'xMinYMid meet'); el.setAttribute('aria-hidden', 'true');
      const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', pathD(cmds)); el.append(p); btn.firstChild.replaceChildren(el);
    } catch (e) { btn.firstChild.textContent = f.name; }
  }
  function drawFonts() {
    const q = query.trim().toLowerCase(), moodNames = f => MOODS.filter(m => f.moods.split(' ').includes(m[0])).map(m => m[1]).join(' ').toLowerCase();
    const l = FONTS.filter(f => (mood === 'all' || f.moods.split(' ').includes(mood)) && (!q || f.name.toLowerCase().includes(q) || moodNames(f).includes(q)));
    if (watch) watch.disconnect(); watch = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { watch.unobserve(e.target); nameArt(e.target, fontOf(e.target.dataset.v)); } }), { root: fontList, rootMargin: '160px' });
    fontList.replaceChildren(...l.map(f => { const b = h('button', { type: 'button', class: 'prM-font', 'data-v': f.id, 'aria-label': f.name, 'aria-pressed': String(f.id === s.font), onclick: () => { s.font = f.id; if (!f.weights.some(x => x[0] === +s.weight)) s.weight = heaviest(f); s.look = -1; fontList.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(x === b))); drawWeights(); markLooks(); touch(); fxThumbs(); announce(`${f.name} selected.`); } }, h('span', { class: 'prM-fontart' }), h('span', { class: 'prM-fontname' }, f.name)); watch.observe(b); return b; }));
    fontNone.textContent = l.length ? `${l.length} ${l.length === 1 ? 'font' : 'fonts'}` : 'No font matches. Try a shorter word, or choose All.';
  }
  function drawWeights() { const f = fontOf(s.font); weightBox.hidden = f.weights.length < 2; weightBox.replaceChildren(f.weights.length < 2 ? '' : select({ label: 'Weight', value: String(s.weight), choices: f.weights.map(([v, t]) => ({ v: String(v), t })), onInput: v => { s.weight = +v; touch(); fxThumbs(); } }).el); }
  const markLooks = () => looks.querySelectorAll('button').forEach((b, i) => b.setAttribute('aria-pressed', String(i === s.look)));

  // ---- controls that depend on the effect
  const tune = h('div', { class: 'bz-2' }), colors = h('div', { class: 'prM-colors' });
  function drawTune() {
    const e = effectOf(s.effect), c = e.ctl, lab = { gradient: ['', ''], outline: ['', 'Line thickness'], double: ['Gap', 'Outer line'], inline: ['Distance from edge', 'Line thickness'], gap: ['Shadow distance', 'Gap'], neon: ['Glow', 'Tube thickness'], stripes: ['Number of stripes', ''], slices: ['Number of slices', ''], halftone: ['Dot fineness', ''], sticker: ['Lift', 'Border'], chrome: ['', 'Edge'], block: ['Depth', 'Edge line'] }[s.effect] || ['Depth', 'Thickness'], r = (k, t, o) => range({ label: t, min: 0, max: 100, value: s[k], onInput: v => { s[k] = v; touch(); }, ...o }).el;
    tune.replaceChildren(...[c.includes('metal') && select({ label: 'Metal', value: s.metal, choices: Object.entries(METALS).map(([v, m]) => ({ v, t: m[0] })), onInput: v => { s.metal = v; touch(); fxThumbs(); } }).el, c.includes('depth') && r('depth', lab[0]), c.includes('thick') && r('thick', lab[1]), c.includes('angle') && r('angle', 'Direction', { max: 360, step: 5, format: v => v + '°' })].filter(Boolean)); tune.hidden = !c.length;
  }
  const pick = (k, label) => { const v = h('span', { class: 'prM-hex' }, s[k].toUpperCase()); return h('label', { class: 'prM-color' }, h('input', { type: 'color', value: s[k], oninput: e => { s[k] = e.target.value; v.textContent = s[k].toUpperCase(); touch(); fxSoon(); } }), h('span', {}, h('b', {}, label), v)); };
  const fxSoon = debounce(fxThumbs, 200);
  function drawColors() {
    const e = effectOf(s.effect), ks = ['a', 'c2', 'c3'];
    const sets = h('div', { class: 'prM-sets', role: 'group', 'aria-label': 'Color sets' }, SETS.map(([n, a, b, c]) => h('button', { type: 'button', class: 'prM-set', 'aria-label': n, title: n, 'aria-pressed': String(a === s.a && b === s.c2 && c === s.c3), onclick: ev => { Object.assign(s, { a, c2: b, c3: c }); const i = SETS.findIndex(x => x[0] === n); drawColors(); colors.querySelectorAll('.prM-set')[i].focus(); touch(); fxThumbs(); } }, [a, b, c].map(x => h('i', { style: 'background:' + x })))));
    const bgOn = check({ label: 'Transparent background', value: !s.bg, onInput: v => { s.bg = v ? null : (s.lastBg || '#E6ECF7'); s.autoBg = false; drawColors(); colors.querySelector('input[type=checkbox]').focus(); touch(); } });
    colors.replaceChildren(...[e.cols.length ? sets : h('p', { class: 'help' }, 'The metal sets the colors of this effect.'), e.cols.length ? h('div', { class: 'prM-picks' }, e.cols.map((t, i) => pick(ks[i], t)), s.bg ? pick('bg', 'Background') : null) : s.bg ? h('div', { class: 'prM-picks' }, pick('bg', 'Background')) : null, bgOn.el].filter(Boolean)); if (s.bg && !s.autoBg) s.lastBg = s.bg;
  }

  // ---- form
  function build() {
    const applyLook = i => { const keep = s.text; s = { ...LOOKS[i].o, text: keep, look: i }; build(); looks.querySelectorAll('button')[i].focus({ preventScroll: true }); touch(); announce(`${LOOKS[i].name} look applied.`); };
    looks.replaceChildren(...LOOKS.map((l, i) => h('button', { type: 'button', class: 'prM-look', 'aria-pressed': String(i === s.look), onclick: () => applyLook(i) }, h('span', { class: 'prM-thumb', 'aria-hidden': 'true' }), h('span', {}, l.name))));
    const words = textarea({ label: 'Your words', rows: 2, maxlength: 160, value: s.text, placeholder: 'Up to four lines', help: 'Press Enter for a new line. Up to four lines.', spellcheck: false, onInput: v => { s.text = v; touch(); lookThumbs(); fxThumbs(); } });
    fx.replaceChildren(...EFFECTS.map(e => h('button', { type: 'button', class: 'prM-effect', 'data-v': e.id, 'aria-pressed': String(e.id === s.effect), onclick: ev => { s.effect = e.id; s.look = -1; if (e.id === 'neon' && !s.bg) { s.bg = DARK; s.autoBg = true; } else if (e.id !== 'neon' && s.autoBg) { s.bg = null; s.autoBg = false; } fx.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(x === ev.currentTarget))); drawTune(); drawColors(); markLooks(); touch(); } }, h('span', { class: 'prM-thumb', 'aria-hidden': 'true' }), h('span', {}, e.name))));
    const search = field({ label: 'Find a font', type: 'search', value: query, placeholder: 'Name or mood, such as retro', onInput: v => { query = v; drawFonts(); } });
    const moods = h('div', { class: 'prM-chips', role: 'group', 'aria-label': 'Font mood' }, MOODS.map(([v, t]) => h('button', { type: 'button', class: 'bz-chip', 'aria-pressed': String(v === mood), onclick: e => { mood = v; moods.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b === e.currentTarget))); drawFonts(); } }, t)));
    const amount = range({ label: 'Amount', min: -100, max: 100, value: s.amount, format: v => (v > 0 ? '+' : '') + v, help: 'Negative values bend the other way.', onInput: v => { s.amount = v; touch(); } }); amount.el.hidden = s.shape === 'none';
    form.replaceChildren(
      h('div', { class: 'prM-row2' }, undo, redo, h('button', { class: 'btn btn-text', type: 'button', onclick: () => { s = BLANK(); mood = 'all'; query = ''; build(); touch(); announce('Started again. Undo brings your work back.'); } }, 'Start again')), mini,
      panel('', words.el, h('div', { class: 'bz-2' }, check({ label: 'All capitals', value: s.caps, onInput: v => { s.caps = v; touch(); lookThumbs(); fxThumbs(); } }).el, check({ label: 'Make every line the same width', value: s.same, onInput: v => { s.same = v; touch(); } }).el)),
      panel('Start from a look', looks),
      panel('Font', search.el, moods, fontList, fontNone, weightBox),
      panel('Effect', fx, tune),
      panel('Colors', colors),
      panel('Shape and spacing', seg({ label: 'Text shape', value: s.shape, choices: SHAPES.map(([v, t]) => ({ v, t })), onInput: v => { s.shape = v; amount.el.hidden = v === 'none'; touch(); } }).el, amount.el,
        h('div', { class: 'bz-2' }, range({ label: 'Letter spacing', min: -10, max: 50, value: s.spacing, onInput: v => { s.spacing = v; touch(); } }).el, range({ label: 'Line spacing', min: 5, max: 140, value: s.leading, onInput: v => { s.leading = v; touch(); } }).el),
        seg({ label: 'Line up', value: s.align, choices: [{ v: 'left', t: 'Left' }, { v: 'center', t: 'Center' }, { v: 'right', t: 'Right' }], onInput: v => { s.align = v; touch(); } }).el));
    drawFonts(); drawWeights(); drawTune(); drawColors(); lookThumbs(); fxThumbs(); sync();
    requestAnimationFrame(() => { const on = fontList.querySelector('[aria-pressed=true]'); if (on) fontList.scrollTop = on.offsetTop - fontList.offsetTop - 60; });
  }

  const exp = exporter(gate, { label: 'Export artwork files', sig: () => JSON.stringify({ ...s, look: 0, lastBg: 0 }), build: async () => {
    await show(); if (failed) throw userError('The font did not load. Check your connection and try again.'); if (!sc) throw userError('Type your words first.');
    const light = isDark(), jpgBg = s.bg || (light ? DARK : '#FFFFFF'), title = cased(s).slice(0, 4).join(' '), base = fileSafe(title.toLowerCase()) || 'text-art', wide = { ...sc };
    const png = await toBlob(draw(sc, 3000)), jpg = await toBlob(draw(wide, 3000, { bg: jpgBg }), 'image/jpeg', 0.94), svg = new Blob([toSvg(sc, title)], { type: 'image/svg+xml' });
    return { files: [{ name: `${base}-artwork.zip`, blob: await zipBlob([{ name: `${base}${s.bg ? '' : '-transparent'}.png`, blob: png }, { name: `${base}.jpg`, blob: jpg }, { name: `${base}.svg`, blob: svg }]) }] };
  } });
  container.replaceChildren(h('div', { class: 'bz-grid prM-studio' }, form, h('div', { class: 'bz-side' }, h('section', { class: 'card panel bz-preview', 'aria-label': 'Artwork preview' }, h('h2', {}, 'Your artwork'), stage, warn, exp, h('p', { class: 'help' }, 'One ZIP with a PNG 3000 pixels wide, a JPG, and an SVG. The SVG is made of outlines with no font needed and no blur filters. Effects with a line, stripes or dots inside the letters use clipping masks, so check those in your cutting software.')))));
  build(); show();
  return { usesMasks };
}
