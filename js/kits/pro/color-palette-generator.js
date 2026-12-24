// Color palette generator: palette with lock and shuffle, OKLCH wheel, direct picker, photo colors, contrast, color-blindness, exports. Free.
import { h, icon, announce, panel, field, textarea, select, seg, check, debounce, store, canvasOf } from './lib.js';
import { copyText } from '../../ui.js';
import { registerIcons, saveBlob } from '../../core.js';
import { toBlob } from '../office-lib.js';
import * as C from './color-palette-generator-math.js';
import * as F from './color-palette-generator-files.js';
import { photoPanel } from './color-palette-generator-photo.js';

registerIcons({
  unlock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 7.700-1.500"/>', shuffle: '<path d="M4 7h3.500c5 0 4 10 9 10H20"/><path d="M4 17h3.500c1.800 0 2.800-1.300 3.600-3M13 9.500C13.800 8 14.800 7 16.500 7H20"/><path d="m17.500 4.500 2.500 2.500-2.500 2.500M17.500 14.500 20 17l-2.500 2.500"/>',
  dropper: '<path d="m13.500 6.500 4 4"/><path d="M12 8 5 15v4h4l7-7"/><path d="m14.500 7.500 2-2a2.100 2.100 0 0 1 3 3l-2 2"/>', plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>', heart: '<path d="M12 20s-7.500-4.600-7.500-10A4 4 0 0 1 12 7.500 4 4 0 0 1 19.500 10c0 5.400-7.500 10-7.500 10z"/>',
});
const START = ['#2B1B45', '#B5305F', '#F4845F', '#FFD79A', '#2E9C97'], MAX = 10, WHEEL_C = 0.3, WHEEL_L = 0.76;
const BLANK = () => ({ colors: [...START], locked: START.map(() => false), sel: 1, rule: 'free', mood: 'balanced', mode: 'wheel', saved: [], full: false, txt: 0, bgc: 3, photoN: 5 });
const btn = (t, ic, fn, cls = 'btn btn-quiet btn-sm', o = {}) => h('button', { class: cls, type: 'button', onclick: fn, ...o }, ic ? icon(ic, 'sm') : null, t);

export function mountPalette(container, { slug }) {
  let s = store.load(slug, BLANK());
  if (!Array.isArray(s.colors) || s.colors.length < 2 || !s.colors.every(c => /^#[0-9A-F]{6}$/.test(c))) s = { ...BLANK(), saved: Array.isArray(s.saved) ? s.saved : [] };
  s.locked = s.colors.map((_, i) => !!(s.locked || [])[i]); s.sel = Math.min(Math.max(0, s.sel | 0), s.colors.length - 1);
  let hsv = C.rgbToHsv(C.hexToRgb(s.colors[s.sel])), past = [], future = [], last = '';
  const snap = () => JSON.stringify([s.colors, s.locked]), save = () => store.save(slug, s); last = snap();
  const record = () => { const n = snap(); if (n === last) return; past.push(last); if (past.length > 80) past.shift(); future = []; last = n; undo.disabled = false; redo.disabled = true; }, recordSoon = debounce(record, 400);
  const status = h('p', { class: 'help prM-status', role: 'status' }, 'Lock the colors you like, then shuffle the rest. The space bar shuffles too when the palette is in focus.'), say = t => { status.textContent = t; };
  const copy = async (text, what) => { say((await copyText(text)) ? `${what} copied.` : 'Your browser blocked copying. Select the text and copy it yourself.'); };

  // ---- change the palette, then redraw what depends on it
  function go({ soon = false, keepHsv = false } = {}) { s.sel = Math.min(s.sel, s.colors.length - 1); if (!keepHsv) syncHsv(); (soon ? recordSoon : record)(); save(); drawStrip(); drawPicker(); drawWheel(); drawDetailsSoon(); }
  const syncHsv = () => { const n = C.rgbToHsv(C.hexToRgb(s.colors[s.sel])); if (!n[1] || !n[2]) n[0] = hsv[0]; if (!n[2]) n[1] = hsv[1]; hsv = n; };
  const setSel = (hex, o) => { s.colors[s.sel] = hex; go(o); };
  const setAll = (list, msg) => { record(); s.colors = list.slice(0, MAX); while (s.colors.length < 2) s.colors.push('#FFFFFF'); s.locked = s.colors.map(() => false); go(); if (msg) say(msg); };
  const shuffle = () => { record(); if (s.locked.every(Boolean)) { say('Every color is locked. Unlock one to shuffle.'); return; } s.colors = C.generate({ count: s.colors.length, rule: s.rule, mood: s.mood, locked: s.locked, colors: s.colors }); go(); announce('New palette: ' + s.colors.join(', ')); status.textContent = ''; };
  const add = (hex, at = s.sel + 1) => { if (s.colors.length >= MAX) { say('A palette holds up to 10 colors. Remove one first.'); return; } record(); s.colors.splice(at, 0, hex); s.locked.splice(at, 0, false); s.sel = at; go(); };
  const remove = () => { if (s.colors.length <= 2) { say('A palette needs at least two colors.'); return; } record(); s.colors.splice(s.sel, 1); s.locked.splice(s.sel, 1); s.sel = Math.max(0, s.sel - (s.sel >= s.colors.length ? 1 : 0)); go(); announce('Color removed.'); };
  const moveTo = (from, to) => { if (to < 0 || to >= s.colors.length || to === from) return; for (const l of [s.colors, s.locked]) l.splice(to, 0, l.splice(from, 1)[0]); s.sel = to; };
  const step = (a, b, word) => { if (!a.length) return; b.push(last); last = a.pop(); [s.colors, s.locked] = JSON.parse(last); s.sel = Math.min(s.sel, s.colors.length - 1); syncHsv(); save(); drawStrip(); drawPicker(); drawWheel(); drawDetailsSoon(); undo.disabled = !past.length; redo.disabled = !future.length; say(word); };
  const iconBtn = (t, ic, fn, o = {}) => h('button', { type: 'button', class: 'iconbtn', 'aria-label': t, title: t, onclick: fn, ...o }, icon(ic, 'sm'));
  const undo = iconBtn('Undo', 'rotl', () => { record(); step(past, future, 'Undone.'); }, { disabled: true }), redo = iconBtn('Redo', 'rotr', () => step(future, past, 'Redone.'), { disabled: true });

  // ---- the palette
  const strip = h('div', { class: 'prM-strip', role: 'group', tabindex: '0', 'aria-label': 'Palette. Press the space bar to shuffle.' });
  strip.addEventListener('keydown', e => {
    const at = e.target.closest('.prM-sw'); if (e.key === ' ' && (e.target === strip || at)) { e.preventDefault(); const back = at ? s.sel : -1; shuffle(); (back < 0 ? strip : strip.querySelectorAll('.prM-sw')[back]).focus(); }
    else if (at && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) { e.preventDefault(); const n = s.sel + (e.key === 'ArrowLeft' ? -1 : 1); if (n < 0 || n >= s.colors.length) return; if (e.altKey) { record(); moveTo(s.sel, n); go(); announce(`Moved to place ${s.sel + 1}.`); } else choose(n); strip.querySelectorAll('.prM-sw')[s.sel].focus(); }
  });
  strip.addEventListener('keyup', e => { if (e.key === ' ' && e.target.closest('.prM-sw')) e.preventDefault(); });
  function choose(i) { s.sel = i; syncHsv(); save(); drawStrip(); drawPicker(); drawWheel(); drawDetailsSoon(); }
  let drag = null;
  function drawStrip() {
    const cols = s.colors.map((c, i) => {
      const ink = C.inkOn(c), on = i === s.sel, el = h('div', { class: 'prM-col' + (on ? ' is-sel' : ''), style: `--c:${c};--ink:${ink}` },
        h('button', { type: 'button', class: 'prM-sw', 'aria-pressed': String(on), 'aria-label': `Color ${i + 1}, ${c}, ${C.nearestName(c).name}${s.locked[i] ? ', locked' : ''}`, onclick: () => { if (!drag || !drag.moved) { choose(i); strip.querySelectorAll('.prM-sw')[i].focus({ preventScroll: true }); } } }, h('b', {}, c.slice(1)), h('span', {}, C.nearestName(c).name)),
        h('button', { type: 'button', class: 'prM-lock', 'aria-pressed': String(s.locked[i]), 'aria-label': `Lock color ${i + 1}`, title: s.locked[i] ? 'Unlock' : 'Lock', onclick: () => { s.locked[i] = !s.locked[i]; record(); save(); drawStrip(); drawWheel(); strip.querySelectorAll('.prM-lock')[i].focus(); announce(s.locked[i] ? 'Locked. Shuffle keeps this color.' : 'Unlocked.'); } }, icon(s.locked[i] ? 'lock' : 'unlock', 'sm')));
      return el;
    });
    strip.replaceChildren(...cols); strip.classList.toggle('is-many', s.colors.length > 5); strip.classList.toggle('is-tight', s.colors.length > 7); strip.style.setProperty('--n', s.colors.length); strip.style.setProperty('--half', Math.ceil(s.colors.length / 2));
    selName.textContent = `Color ${s.sel + 1} of ${s.colors.length}`; left.disabled = s.sel === 0; right.disabled = s.sel === s.colors.length - 1; del.disabled = s.colors.length <= 2; less.disabled = s.colors.length <= 2; more.disabled = s.colors.length >= MAX; num.textContent = `${s.colors.length} colors`;
  }
  strip.addEventListener('pointerdown', e => { const b = e.target.closest('.prM-sw'); if (!b || e.button) return; drag = { i: [...strip.querySelectorAll('.prM-sw')].indexOf(b), x: e.clientX, y: e.clientY, moved: false, id: e.pointerId }; });
  strip.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id || !(e.buttons & 1)) return; if (!drag.moved) { if (Math.abs(e.clientX - drag.x) < 10) return; drag.moved = true; record(); strip.classList.add('is-drag'); try { strip.setPointerCapture(e.pointerId); } catch (z) { /* synthetic pointer */ } s.sel = drag.i; }
    const boxes = [...strip.children].map(c => c.getBoundingClientRect()), to = boxes.findIndex(r => e.clientX >= r.left && e.clientX < r.right && e.clientY >= r.top - 40 && e.clientY < r.bottom + 40); if (to >= 0 && to !== drag.i) { moveTo(drag.i, to); drag.i = to; drawStrip(); }
  });
  const drop = () => { if (drag && drag.moved) { strip.classList.remove('is-drag'); go(); announce(`Moved to place ${s.sel + 1}.`); setTimeout(() => { drag = null; }); } else setTimeout(() => { drag = null; }); }; strip.addEventListener('pointerup', drop); strip.addEventListener('pointercancel', drop);
  const selName = h('b', {});
  const left = iconBtn('Move left', 'left', () => { record(); moveTo(s.sel, s.sel - 1); go(); }), right = iconBtn('Move right', 'right', () => { record(); moveTo(s.sel, s.sel + 1); go(); }), del = iconBtn('Remove this color', 'trash', remove);
  const num = h('span', { class: 'prM-num', role: 'status' }), less = iconBtn('One color fewer', 'minus', () => { const i = s.locked.lastIndexOf(false); s.sel = i < 0 ? s.colors.length - 1 : i; remove(); }), more = iconBtn('One color more', 'plus', () => { s.sel = s.colors.length - 1; add(C.generate({ count: s.colors.length + 1, rule: s.rule, mood: s.mood, colors: s.colors, locked: s.colors.map(() => true) }).pop(), s.colors.length); });
  const mood = select({ label: 'Mood', value: s.mood, choices: Object.entries(C.MOODS).map(([v, m]) => ({ v, t: m[0] })), onInput: v => { s.mood = v; shuffle(); } });

  // ---- direct picker: area, hue, hex
  const dot = h('i', { class: 'prM-dot' }), area = h('div', { class: 'prM-area', role: 'slider', tabindex: '0', 'aria-label': 'Saturation and brightness. Left and right change saturation, up and down change brightness.', 'aria-valuemin': '0', 'aria-valuemax': '100' }, dot);
  const hue = h('input', { type: 'range', class: 'prM-hue', min: '0', max: '359', step: '1', 'aria-label': 'Hue', oninput: () => { hsv[0] = +hue.value; fromHsv(); } });
  const fromHsv = () => setSel(C.rgbToHex(C.hsvToRgb(hsv)), { soon: true, keepHsv: true });
  const areaAt = e => { const r = area.getBoundingClientRect(); hsv[1] = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)); hsv[2] = 1 - Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)); fromHsv(); }; let areaOn = false;
  area.addEventListener('pointerdown', e => { if (e.button) return; e.preventDefault(); areaOn = true; area.focus({ preventScroll: true }); try { area.setPointerCapture(e.pointerId); } catch (z) { /* synthetic pointer */ } areaAt(e); }); area.addEventListener('pointermove', e => { if (areaOn) areaAt(e); }); ['pointerup', 'pointercancel'].forEach(t => area.addEventListener(t, () => { areaOn = false; }));
  area.addEventListener('keydown', e => { const n = e.shiftKey ? 0.1 : 0.01, d = { ArrowLeft: [-n, 0], ArrowRight: [n, 0], ArrowUp: [0, n], ArrowDown: [0, -n] }[e.key]; if (!d) return; e.preventDefault(); hsv[1] = Math.min(1, Math.max(0, hsv[1] + d[0])); hsv[2] = Math.min(1, Math.max(0, hsv[2] + d[1])); fromHsv(); });
  const hexF = field({ label: 'HEX, RGB, HSL or a color name', value: '', spellcheck: false, onInput: v => { const c = C.parseColor(v); if (c) { hexF.clear(); s.colors[s.sel] = c; go({ soon: true }); } } });
  hexF.input.addEventListener('blur', () => { if (!C.parseColor(hexF.get())) { hexF.error('Not a color. Try #B5305F, rgb(181, 48, 95) or teal.'); } else { hexF.clear(); hexF.set(s.colors[s.sel]); } });
  const screenB = 'EyeDropper' in window ? btn('Pick from screen', 'dropper', async () => { try { const r = await new window.EyeDropper().open(), c = C.parseColor(r.sRGBHex); if (c) { record(); setSel(c); say(`${c} picked from the screen.`); } } catch (e) { /* closed without picking */ } }) : null;
  const picker = h('section', { class: 'card panel prM-picker', 'aria-label': 'Color picker' }, h('h2', {}, 'Color picker'), area, hue, hexF.el, h('div', { class: 'prM-row2' }, btn('Copy HEX', 'copy', () => copy(s.colors[s.sel], s.colors[s.sel])), screenB));
  function drawPicker() {
    const c = s.colors[s.sel], [a, b, v] = hsv; area.style.setProperty('--h', `hsl(${a} 100% 50%)`); dot.style.cssText = `left:${b * 100}%;top:${(1 - v) * 100}%;background:${c}`; area.setAttribute('aria-valuenow', Math.round(b * 100)); area.setAttribute('aria-valuetext', `${c}, saturation ${Math.round(b * 100)}%, brightness ${Math.round(v * 100)}%`); if (container.getRootNode().activeElement !== hue) hue.value = Math.round(a) % 360; hue.setAttribute('aria-valuetext', `${Math.round(a)} degrees, ${c}`);
    if (container.getRootNode().activeElement !== hexF.input) { hexF.set(c); hexF.clear(); }
  }

  // ---- harmony wheel (OKLCH: angle = hue, distance from the middle = chroma)
  const wheelC = canvasOf(440, 440), dots = h('div', { class: 'prM-dots' }), wheel = h('div', { class: 'prM-wheel' }, wheelC, dots); wheelC.setAttribute('aria-hidden', 'true');
  (function paint() {
    const g = wheelC.getContext('2d'), im = g.createImageData(440, 440), R = 218, max = Array.from({ length: 361 }, (_, a) => C.fit([WHEEL_L, 0.4, a])[1]);
    for (let y = 0; y < 440; y++) for (let x = 0; x < 440; x++) { const dx = x - 219.5, dy = 219.5 - y, r = Math.hypot(dx, dy); if (r > R + 1) continue; const a = C.mod(Math.atan2(dy, dx) * 180 / Math.PI), c = C.labToRgb(C.lchToLab([WHEEL_L, Math.min(r / R * WHEEL_C, max[Math.round(a)]), a])), i = (y * 440 + x) * 4; im.data[i] = c[0]; im.data[i + 1] = c[1]; im.data[i + 2] = c[2]; im.data[i + 3] = 255 * Math.min(1, R + 1 - r); } g.putImageData(im, 0, 0);
  })();
  const turn = (i, dh, dc) => { // with a rule the whole palette turns together; without one only this color moves
    if (s.locked[i]) { say('This color is locked. Unlock it to move it.'); return; }
    const list = s.rule === 'free' ? [i] : s.colors.map((_, k) => k).filter(k => !s.locked[k]); for (const k of list) { const l = lch[k]; l[2] = C.mod(l[2] + dh); if (k === i) l[1] = Math.min(WHEEL_C, Math.max(0, l[1] + dc)); s.colors[k] = C.lchToHex(l); } s.sel = i; keepLch = true; go({ soon: true }); keepLch = false;
  };
  let lch = [], keepLch = false, wDrag = null;
  function drawWheel() {
    if (!keepLch) lch = s.colors.map((c, i) => { const n = C.hexToLch(c); if (n[1] < 0.004 && lch[i]) n[2] = lch[i][2]; return n; });
    if (dots.children.length !== s.colors.length) dots.replaceChildren(...s.colors.map((_, i) => h('span', { role: 'slider', tabindex: '0', class: 'prM-hd', 'aria-valuemin': '0', 'aria-valuemax': '360', onkeydown: e => { const n = e.shiftKey ? 10 : 2, d = { ArrowLeft: [n, 0], ArrowRight: [-n, 0], ArrowUp: [0, 0.01], ArrowDown: [0, -0.01] }[e.key]; if (d) { e.preventDefault(); turn(i, d[0], d[1]); } }, onfocus: () => { if (s.sel !== i) choose(i); } }, h('i'))));
    [...dots.children].forEach((d, i) => { const [, c, a] = lch[i], r = Math.min(1, c / WHEEL_C) * 47.5; d.style.left = 50 + r * Math.cos(a * Math.PI / 180) + '%'; d.style.top = 50 - r * Math.sin(a * Math.PI / 180) + '%'; d.firstChild.style.background = s.colors[i]; d.classList.toggle('is-sel', i === s.sel); d.classList.toggle('is-lock', s.locked[i]); d.setAttribute('aria-label', `Color ${i + 1} on the wheel${s.locked[i] ? ', locked' : ''}`); d.setAttribute('aria-valuenow', Math.round(a)); d.setAttribute('aria-valuetext', `${s.colors[i]}, hue ${Math.round(a)} degrees, chroma ${c.toFixed(2)}`); });
  }
  const polar = e => { const r = wheel.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * 2 - 1, y = 1 - (e.clientY - r.top) / r.height * 2; return [C.mod(Math.atan2(y, x) * 180 / Math.PI), Math.min(1, Math.hypot(x, y) / 0.95) * WHEEL_C, e.clientX, e.clientY]; };
  wheel.addEventListener('pointerdown', e => { if (e.button) return; const all = [...dots.children].map(d => { const r = d.getBoundingClientRect(); return Math.hypot(e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2); }), i = all.indexOf(Math.min(...all)); if (all[i] > 30) return; e.preventDefault(); wDrag = { i, id: e.pointerId }; dots.children[i].focus({ preventScroll: true }); try { wheel.setPointerCapture(e.pointerId); } catch (z) { /* synthetic pointer */ } });
  wheel.addEventListener('pointermove', e => { if (!wDrag || e.pointerId !== wDrag.id) return; const [a, c] = polar(e), l = lch[wDrag.i]; turn(wDrag.i, a - l[2], c - l[1]); }); ['pointerup', 'pointercancel'].forEach(t => wheel.addEventListener(t, () => { wDrag = null; }));
  const TIPS = { free: 'Each color moves on its own.', complementary: 'Two opposite hues. Strong contrast.', analogous: 'Neighboring hues. Calm and close.', triadic: 'Three hues, evenly apart.', tetradic: 'Four hues, a quarter turn apart.', split: 'One hue and the two beside its opposite.', mono: 'One hue in several depths.' };
  const rules = seg({ label: 'Harmony rule', value: s.rule, choices: C.RULES.map(([v, t]) => ({ v, t, d: TIPS[v] })), onInput: v => { record(); s.rule = v; const b = s.locked.indexOf(true), i = b >= 0 ? b : s.sel, r = C.RULES.find(x => x[0] === v)[2]; if (r) { const base = C.mod(C.hexToLch(s.colors[i])[2] - r[i % r.length]); s.colors = C.applyRule(s.colors, v, base, s.locked); } go(); } });
  const wheelPane = h('div', { class: 'prM-wheel2' }, wheel, h('div', { class: 'prM-stack' }, rules.el, h('p', { class: 'help' }, 'Drag a dot around the wheel to change its hue, or in and out to change its strength. With a rule on, the whole palette turns together. Arrow keys work too.')));
  const photoPane = photoPanel({ count: s.photoN, onCount: v => { s.photoN = v; save(); }, setAll: l => setAll(l, `${l.length} ${l.length === 1 ? 'color' : 'colors'} taken from the picture.`), pick: (hex, isNew) => { if (isNew) { if (s.colors.length < MAX) { add(hex); say(`${hex} added.`); } else add(hex); } else { record(); setSel(hex); say(`${hex} is now color ${s.sel + 1}.`); } } });
  const tabs = [['wheel', 'Color wheel'], ['photo', 'From a photo']].map(([v, t]) => h('button', { type: 'button', role: 'tab', id: 'prM-c-' + v, 'aria-controls': 'prM-q-' + v, onclick: () => tab(v) }, t));
  [[wheelPane, 'wheel'], [photoPane, 'photo']].forEach(([el, v]) => { el.id = 'prM-q-' + v; el.setAttribute('role', 'tabpanel'); el.setAttribute('aria-labelledby', 'prM-c-' + v); });
  function tab(v) { s.mode = v; save(); tabs.forEach((b, i) => { const on = (i ? 'photo' : 'wheel') === v; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; }); wheelPane.hidden = v !== 'wheel'; photoPane.hidden = v !== 'photo'; }

  // ---- values and shades of the selected color
  const values = h('dl', { class: 'prM-values' }), scale = h('div', { class: 'prM-scale', role: 'group', 'aria-label': 'Shades. Choose one to copy it.' }), vName = h('p', { class: 'prM-vname' });
  function drawValues() {
    const c = s.colors[s.sel], n = C.nearestName(c), f = C.formats(c); vName.replaceChildren(h('i', { style: 'background:' + c }), h('span', {}, h('b', {}, c), n.exact ? `The CSS color ${n.name}` : `Nearest CSS color: ${n.name}`));
    values.replaceChildren(...Object.entries(f).map(([k, v]) => h('div', {}, h('dt', {}, k === 'CMYK' ? 'CMYK (approximate)' : k), h('dd', {}, v), h('button', { type: 'button', class: 'iconbtn', 'aria-label': `Copy ${k}`, title: `Copy ${k}`, onclick: () => copy(v, k) }, icon('copy', 'sm')))));
    scale.replaceChildren(...C.shades(c).map(x => h('button', { type: 'button', class: x.own ? 'is-own' : '', style: `background:${x.hex};color:${C.inkOn(x.hex)}`, 'aria-label': `Copy shade ${x.step}, ${x.hex}${x.own ? ', your color' : ''}`, title: x.hex, onclick: () => copy(x.hex, `Shade ${x.step}, ${x.hex},`) }, h('b', {}, String(x.step)), h('span', {}, x.hex.slice(1)))));
  }

  // ---- contrast
  const cBox = h('div', { class: 'prM-stack' });
  function drawContrast() {
    s.txt = Math.min(s.txt, s.colors.length - 1); s.bgc = Math.min(s.bgc, s.colors.length - 1); const extra = ['#FFFFFF', '#000000'], pool = [...s.colors, ...extra], val = i => (i < 0 ? extra[-i - 1] : s.colors[i]), t = val(s.txt), b = val(s.bgc), r = C.contrast(t, b), big = Math.floor(r * 100) / 100;
    const row = (label, key) => h('div', {}, h('p', { class: 'prM-lbl' }, label), h('div', { class: 'prM-pickrow', role: 'group', 'aria-label': label }, pool.map((c, i) => { const v = i < s.colors.length ? i : -(i - s.colors.length) - 1; return h('button', { type: 'button', class: 'prM-chipc', style: '--c:' + c, 'aria-label': i < s.colors.length ? `Color ${i + 1}, ${c}` : i === s.colors.length ? 'White' : 'Black', title: c, 'aria-pressed': String(s[key] === v), onclick: () => { s[key] = v; save(); drawContrast(); cBox.querySelectorAll('.prM-pickrow')[key === 'txt' ? 0 : 1].children[i].focus(); } }); })));
    const res = (name, need) => h('li', { class: r >= need ? 'is-ok' : 'is-no' }, icon(r >= need ? 'check' : 'x', 'sm'), h('span', {}, h('b', {}, r >= need ? 'Pass' : 'Fail'), `${name}, needs ${need}:1`));
    const fix = r < 4.5 ? C.fixContrast(t, b, 4.5) : null, best = () => { let m = [0, 0, 1]; for (let i = 0; i < s.colors.length; i++) for (let j = 0; j < s.colors.length; j++) { const q = C.contrast(s.colors[i], s.colors[j]); if (q > m[0]) m = [q, i, j]; } const dark = C.luminance(s.colors[m[1]]) < C.luminance(s.colors[m[2]]); s.txt = dark ? m[1] : m[2]; s.bgc = dark ? m[2] : m[1]; save(); drawContrast(); say(`Strongest pair in this palette: ${m[0].toFixed(1)} to 1.`); };
    cBox.replaceChildren(row('Text', 'txt'), row('Background', 'bgc'),
      h('div', { class: 'prM-sample', style: `background:${b};color:${t}` }, h('strong', {}, 'Large heading text'), h('span', {}, 'Normal text, the size most people read on a page.')),
      h('div', { class: 'prM-ratio', role: 'status' }, h('strong', {}, `${big.toFixed(2)}:1`), h('span', {}, r >= 7 ? 'Strong contrast' : r >= 4.5 ? 'Good for normal text' : r >= 3 ? 'Large text only' : 'Too weak for text')),
      h('ul', { class: 'prM-res' }, res('AA normal text', 4.5), res('AA large text', 3), res('AAA normal text', 7), res('AAA large text', 4.5)),
      fix ? h('div', { class: 'prM-fix' }, h('i', { style: `background:${b};color:${fix}` }, 'Aa'), h('span', {}, `Closest text color that passes AA: `, h('b', {}, fix)), s.txt >= 0 && fix !== '#000000' && fix !== '#FFFFFF' ? btn('Use it', null, () => { record(); s.colors[s.txt] = fix; go(); say(`Color ${s.txt + 1} is now ${fix}.`); }) : btn('Copy', 'copy', () => copy(fix, fix))) : '',
      h('div', { class: 'prM-row2' }, btn('Find the strongest pair', null, best)));
  }

  // ---- color blindness
  const blind = h('div', { class: 'prM-blind' });
  function drawBlind() {
    blind.replaceChildren(...[['normal', 'Typical vision', 'Your palette'], ['protan', 'Protanopia', 'No red cones'], ['deutan', 'Deuteranopia', 'No green cones'], ['tritan', 'Tritanopia', 'No blue cones']].map(([k, t, d]) => { const l = k === 'normal' ? s.colors : s.colors.map(c => C.simulate(c, k)), same = k === 'normal' ? [] : C.lookAlikes(s.colors, k); return h('div', {}, h('p', {}, h('b', {}, t), h('span', {}, d)), h('div', { class: 'prM-mini5', 'aria-hidden': 'true' }, l.map(c => h('i', { style: 'background:' + c }))), same.length ? h('p', { class: 'prM-same' }, icon('alert', 'sm'), h('span', {}, 'Hard to tell apart: ' + same.slice(0, 3).map(([a, b]) => `${a + 1} and ${b + 1}`).join(', '))) : k === 'normal' ? '' : h('p', { class: 'prM-apart' }, icon('check', 'sm'), h('span', {}, 'All colors stay apart'))); }));
  }

  // ---- the palette on a small page, card and chart
  const demo = h('div', { class: 'prM-demo', role: 'img', 'aria-label': 'Your palette on a sample web page with a card and a chart' });
  function drawDemo() {
    const by = [...s.colors].map(c => [c, C.hexToLch(c)]), light = [...by].sort((a, b) => b[1][0] - a[1][0]), bg = light[0][1][0] > 0.9 ? light[0][0] : C.shades(light[0][0])[0].hex, dark = light[light.length - 1][0], ink = C.fixContrast(dark, bg, 7), rest = by.filter(x => x[0] !== dark || by.length < 3).sort((a, b) => b[1][1] - a[1][1]), main = rest[0][0], second = (rest.find(x => x[0] !== main && C.distance(x[0], main) > 0.1) || rest[rest.length - 1])[0], band = light[0][1][0] > 0.9 ? light[Math.min(1, light.length - 1)][0] : light[0][0];
    const bars = Array.from({ length: Math.max(5, s.colors.length) }, (_, i) => ({ c: s.colors[i % s.colors.length], v: [46, 72, 58, 88, 66, 78, 52, 94, 62, 80][i % 10] })), W = 220 / bars.length;
    demo.style.cssText = `background:${bg};color:${ink}`; demo.innerHTML = `<div class="prM-d-nav"><b>Fern &amp; Fable</b><span>Plants</span><span>Pots</span><span>Care</span></div>
<div class="prM-d-hero" style="background:${main};color:${C.inkOn(main)}"><div><strong>Green rooms, easy care</strong><p>House plants that forgive a missed watering.</p><em style="background:${C.inkOn(main) === '#FFFFFF' ? bg : ink};color:${C.inkOn(main) === '#FFFFFF' ? ink : bg}">Shop plants</em></div><i style="background:${second}"></i><i style="background:${band}"></i></div>
<div class="prM-d-row"><div class="prM-d-card" style="background:${band};color:${C.inkOn(band)}"><b>Snake plant</b><p>Low light, water twice a month</p><em style="background:${dark};color:${C.inkOn(dark)}">Add to cart</em></div><div class="prM-d-card prM-d-chart" style="background:#fff;color:#1f2430"><b>Watering this week</b><svg viewBox="0 0 220 96" preserveAspectRatio="none">${bars.map((b, i) => `<rect x="${(i * W + W * 0.14).toFixed(1)}" y="${96 - b.v}" width="${(W * 0.72).toFixed(1)}" height="${b.v}" rx="2" fill="${b.c}"/>`).join('')}</svg></div></div>`;
  }

  // ---- export, code, saved palettes
  const code = field({ label: 'Palette code', value: '' }); code.input.readOnly = true; const toCode = () => s.colors.map(c => c.slice(1)).join('-');
  const paste = field({ label: 'Load a palette', placeholder: 'Paste a palette code, hex codes or CSS', spellcheck: false, onInput: () => paste.clear() });
  const loadCode = () => { const l = C.findColors(paste.get()); if (l.length < 2) { paste.error(l.length ? 'Only one color was found. Paste at least two hex codes.' : 'No colors were found. Paste hex codes such as B5305F-FFD79A.'); return; } setAll(l, l.length > MAX ? `Loaded the first ${MAX} of ${l.length} colors.` : `${l.length} colors loaded.`); paste.set(''); };
  paste.input.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); loadCode(); } });
  const text = { css: ['palette.css', 'text/css'], scss: ['palette.scss', 'text/x-scss'], tailwind: ['tailwind.config.js', 'text/javascript'], json: ['palette.json', 'application/json'], gpl: ['palette.gpl', 'text/plain'] };
  async function out(k, t) {
    try {
      const c = s.colors, blob = k === 'png' ? await toBlob(F.sheet(c)) : k === 'svg' ? new Blob([F.svg(c)], { type: 'image/svg+xml' }) : k === 'ase' ? new Blob([F.ase(c, s.full)], { type: 'application/octet-stream' }) : new Blob([F[k](c, s.full)], { type: text[k][1] + ';charset=utf-8' });
      saveBlob(blob, text[k] ? text[k][0] : 'palette.' + k); say(`${t} downloaded.`);
    } catch (e) { say('That file could not be made. Try another format.'); }
  }
  const savedBox = h('div', { class: 'prM-saved' });
  function drawSaved() {
    savedBox.replaceChildren(...(s.saved.length ? s.saved.map((l, i) => h('div', {}, h('button', { type: 'button', class: 'prM-savedgo', 'aria-label': `Open saved palette ${l.join(', ')}`, onclick: () => setAll(l, 'Saved palette opened.') }, l.map(c => h('i', { style: 'background:' + c }))), h('button', { type: 'button', class: 'iconbtn', 'aria-label': `Delete saved palette ${i + 1}`, title: 'Delete', onclick: () => { const gone = s.saved.splice(i, 1)[0]; save(); drawSaved(); status.replaceChildren('Saved palette deleted. ', h('button', { type: 'button', class: 'prM-link', onclick: () => { s.saved.splice(i, 0, gone); save(); drawSaved(); say('Saved palette is back.'); } }, 'Put it back')); } }, icon('trash', 'sm')))) : [h('p', { class: 'help' }, 'No saved palettes yet. Save one and it stays in this browser.')]));
  }
  const saveNow = () => { if (s.saved.some(l => l.join() === s.colors.join())) { say('This palette is already saved.'); return; } if (s.saved.length >= 40) { say('You have 40 saved palettes. Delete one to make room.'); return; } s.saved.unshift([...s.colors]); save(); drawSaved(); say('Palette saved in this browser.'); };

  const drawDetails = () => { drawValues(); drawContrast(); drawBlind(); drawDemo(); code.set(toCode()); }, drawDetailsSoon = debounce(drawDetails, 30);
  const again = btn('Start again', null, () => { record(); const saved = s.saved, mode = s.mode; s = { ...BLANK(), saved, mode }; mood.set(s.mood); rules.set(s.rule); go(); say('Started again. Your saved palettes are kept, and Undo brings the last palette back.'); }, 'btn btn-text');
  container.replaceChildren(h('div', { class: 'prM prM-palette' },
    h('div', { class: 'prM-top' }, h('section', { class: 'prM-hero', 'aria-label': 'Your palette' }, strip, h('div', { class: 'prM-bar1' }, btn('Shuffle', 'shuffle', shuffle, 'btn btn-primary prM-shuffle'), mood.el, h('div', { class: 'prM-stepper' }, less, num, more), h('div', { class: 'prM-row2 prM-hist' }, undo, redo)), h('div', { class: 'prM-bar2' }, selName, left, right, del, btn('Save palette', 'heart', saveNow), again), status), picker),
    h('section', { class: 'card panel', 'aria-label': 'Build a palette' }, h('div', { class: 'prM-tabs prM-tabs2', role: 'tablist', 'aria-label': 'Build a palette from', onkeydown: e => { if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return; e.preventDefault(); tab(s.mode === 'wheel' ? 'photo' : 'wheel'); tabs[s.mode === 'wheel' ? 0 : 1].focus(); } }, tabs), wheelPane, photoPane),
    h('div', { class: 'prM-pair' },
      panel('Selected color', vName, values, h('div', {}, h('p', { class: 'prM-lbl' }, 'Shades 50 to 950'), scale)),
      panel('Contrast checker', cBox),
      panel('See it in use', demo),
      panel('Color-blind preview', blind),
      panel('Download', check({ label: 'Include the shades of every color', value: s.full, help: 'For code, ASE and GPL files. The PNG sheet always shows them.', onInput: v => { s.full = v; save(); } }).el, h('div', { class: 'prM-outs' }, F.FORMATS.map(([k, t]) => btn(t, 'download', () => out(k, t))))),
      panel('Share and save', h('div', { class: 'prM-codeline' }, code.el, btn('Copy', 'copy', () => copy(toCode(), 'Palette code'), 'btn btn-quiet')), h('div', { class: 'prM-codeline' }, paste.el, btn('Load', null, loadCode, 'btn btn-quiet')), h('div', {}, h('p', { class: 'prM-lbl' }, 'Saved palettes'), savedBox)))));
  tab(s.mode === 'photo' ? 'photo' : 'wheel'); drawStrip(); drawPicker(); drawWheel(); drawDetails(); drawSaved();
}
