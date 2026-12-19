// Design Studio editor: color picker (solid + gradient), swatches, recent colors, EyeDropper when the browser has it.
import { h, ic, clamp, num, parseColor, toHex, rgb2hsv, hsv2rgb, isGrad, stopsOf, paintCss, paintBase, mixHex, QUICK_COLORS, GRADIENT_PRESETS, deepClone } from './editor-util.js';
import { btn, segmented, slider, uidl } from './editor-ui.js';
import { METALLICS } from './editor-styles.js';

const RK = 'es-studio:recent-colors';
const MAX_STOPS = 5;
const getRecent = () => { try { const a = JSON.parse(localStorage.getItem(RK) || '[]'); return Array.isArray(a) ? a.filter(x => typeof x === 'string').slice(0, 14) : []; } catch (e) { return []; } };
export function addRecent(c) {
  if (typeof c !== 'string') return;
  try { const a = [c.toLowerCase(), ...getRecent().filter(x => x.toLowerCase() !== c.toLowerCase())].slice(0, 14); localStorage.setItem(RK, JSON.stringify(a)); } catch (e) { /* storage may be blocked */ }
}

export function swatchBtn(color, onPick, current, label) {
  const on = typeof current === 'string' && current.toLowerCase() === String(color).toLowerCase();
  const b = h('button', { type: 'button', class: 'st-sw' + (on ? ' on' : ''), 'aria-label': label || String(color), title: label || String(color), style: `--c:${color}` });
  b.addEventListener('click', () => onPick(color));
  return b;
}
function swatchRow(title, list, onPick, current) {
  if (!list || !list.length) return null;
  return h('div', { class: 'st-swrow' }, h('div', { class: 'st-lab' }, title), h('div', { class: 'st-swgrid' }, list.map(c => swatchBtn(c, onPick, current))));
}

// The solid color editor: saturation/brightness square, hue, opacity, hex box, eyedropper.
function solidEditor({ value, alpha = true, onLive, onCommit, pick }) {
  let hsv = { h: 220, s: 0, v: 0 }, a = 1;
  const load = c => {
    const p = parseColor(c) || { r: 0, g: 0, b: 0, a: 1 }; const n = rgb2hsv(p);
    hsv = { h: n.s > 0.001 && n.v > 0.001 ? n.h : hsv.h, s: n.s, v: n.v }; a = p.a;
  };
  load(value);
  const cur = () => toHex({ ...hsv2rgb(hsv), a: alpha ? a : 1 });
  const sv = h('div', { class: 'st-sv', role: 'slider', tabindex: '0', 'aria-label': 'Color: saturation and brightness', 'aria-valuetext': '' }, h('div', { class: 'st-sv-thumb' }));
  const hue = h('input', { type: 'range', class: 'st-range st-hue', min: 0, max: 360, step: 1, 'aria-label': 'Hue' });
  const al = h('input', { type: 'range', class: 'st-range st-alpha', min: 0, max: 100, step: 1, 'aria-label': 'Opacity' });
  const hex = h('input', { class: 'st-input st-hex', type: 'text', 'aria-label': 'Hex color', maxlength: 9, spellcheck: 'false', autocomplete: 'off' });
  const eye = pick || window.EyeDropper ? btn({ icon: 'pipette', label: pick ? 'Pick a color from your design' : 'Pick a color from the screen', text: pick ? 'Pick from design' : undefined, cls: 'st-btn-bordered st-pickbtn' }) : null;
  const paintUi = () => {
    sv.style.setProperty('--hue', hsv.h); sv.firstChild.style.left = hsv.s * 100 + '%'; sv.firstChild.style.top = (1 - hsv.v) * 100 + '%';
    hue.value = hsv.h; al.value = Math.round(a * 100);
    const solid = toHex({ ...hsv2rgb(hsv), a: 1 });
    al.style.setProperty('--c', solid); sv.firstChild.style.background = solid;
    sv.setAttribute('aria-valuetext', `Saturation ${Math.round(hsv.s * 100)} percent, brightness ${Math.round(hsv.v * 100)} percent`);
    if (hex.getRootNode().activeElement !== hex) hex.value = cur().toUpperCase();
  };
  const fire = final => { paintUi(); const c = cur(); onLive && onLive(c); if (final) onCommit && onCommit(c); };
  const fromPointer = e => {
    const r = sv.getBoundingClientRect();
    hsv.s = clamp((e.clientX - r.left) / r.width, 0, 1); hsv.v = 1 - clamp((e.clientY - r.top) / r.height, 0, 1); fire(false);
  };
  sv.addEventListener('pointerdown', e => { sv.setPointerCapture(e.pointerId); fromPointer(e); const mv = ev => fromPointer(ev); const up = () => { sv.removeEventListener('pointermove', mv); sv.removeEventListener('pointerup', up); sv.removeEventListener('pointercancel', up); fire(true); }; sv.addEventListener('pointermove', mv); sv.addEventListener('pointerup', up); sv.addEventListener('pointercancel', up); });
  sv.addEventListener('keydown', e => {
    const st = e.shiftKey ? .1 : .01; let used = true;
    if (e.key === 'ArrowLeft') hsv.s = clamp(hsv.s - st, 0, 1); else if (e.key === 'ArrowRight') hsv.s = clamp(hsv.s + st, 0, 1);
    else if (e.key === 'ArrowUp') hsv.v = clamp(hsv.v + st, 0, 1); else if (e.key === 'ArrowDown') hsv.v = clamp(hsv.v - st, 0, 1); else used = false;
    if (used) { e.preventDefault(); fire(true); }
  });
  hue.addEventListener('input', () => { hsv.h = +hue.value; fire(false); }); hue.addEventListener('change', () => fire(true));
  al.addEventListener('input', () => { a = +al.value / 100; fire(false); }); al.addEventListener('change', () => fire(true));
  hex.addEventListener('input', () => { let v = hex.value.trim(); if (!v.startsWith('#')) v = '#' + v; const p = /^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(v) ? parseColor(v) : null; if (!p) return; load(v); a = alpha ? p.a : 1; const c = cur(); paintUi(); hex.value = hex.value; onLive && onLive(c); });
  hex.addEventListener('change', () => { fire(true); });
  if (eye && pick) eye.addEventListener('click', () => pick(hex => { load(hex); a = 1; fire(true); }));
  else if (eye) eye.addEventListener('click', async () => { try { const r = await new window.EyeDropper().open(); load(r.sRGBHex); a = 1; fire(true); } catch (e) { /* cancelled */ } });
  const el = h('div', { class: 'st-solid' }, sv, h('div', { class: 'st-sliders' }, hue, alpha ? al : null), h('div', { class: 'st-hexrow' }, eye, hex));
  paintUi();
  return { el, set(c) { load(c); paintUi(); } };
}

export function createColors({ overlays, getSwatches, pickFromDesign }) {
  // open(anchor, { value, gradient, none, label, onLive(v), onCommit(v) })
  function open(anchor, o) {
    let value = o.value === undefined ? null : deepClone(o.value);
    let dirty = false, mode = isGrad(value) ? 'gradient' : 'solid', selStop = 0;
    const sw = getSwatches ? getSwatches() : { doc: [], brand: [], sets: [] };
    const body = h('div', { class: 'st-cp-body' });
    const live = v => { value = v; dirty = true; o.onLive && o.onLive(deepClone(v)); };
    const commit = v => { if (v !== undefined) value = v; dirty = false; o.onCommit && o.onCommit(deepClone(value)); if (typeof value === 'string') addRecent(value); };
    const tabs = o.gradient ? segmented({ label: 'Color type', value: mode, options: [{ v: 'solid', text: 'Solid' }, { v: 'gradient', text: 'Gradient' }], onChange: m => {
      mode = m;
      if (m === 'gradient' && !isGrad(value)) { const c = typeof value === 'string' ? value : '#4558E8'; live({ type: 'linear', angle: 135, stops: [[0, c], [1, mixHex(c, '#000000', .45)]] }); commit(); selStop = 0; }
      if (m === 'solid' && isGrad(value)) { live(paintBase(value)); commit(); }
      render();
    } }) : null;

    function swatches(onPick, cur) {
      const frag = h('div', { class: 'st-swatches' });
      const rc = getRecent();
      const add = (t, l) => { const r = swatchRow(t, l, onPick, cur); if (r) frag.append(r); };
      add('Recent', rc); add('This design', sw.doc); add('Brand', sw.brand);
      for (const s of (sw.sets || []).slice(0, 3)) add(s.name, s.colors.slice(0, 12));
      if (sw.grid && sw.grid.length) frag.append(h('div', { class: 'st-swrow' }, h('div', { class: 'st-lab' }, 'Colors'), h('div', { class: 'st-swmatrix' }, sw.grid.flat().map(c => swatchBtn(c, onPick, cur)))));
      else add('Basics', QUICK_COLORS);
      return frag;
    }

    function renderSolid() {
      const ed = solidEditor({ value: typeof value === 'string' ? value : '#4558E8', onLive: c => live(c), onCommit: c => commit(c), pick: pickFromDesign && (cb => { p.close(); pickFromDesign(cb); }) });
      const pick = c => { ed.set(c); live(c); commit(c); };
      body.replaceChildren(...[ed.el, swatches(pick, value), o.none ? h('button', { type: 'button', class: 'st-cta st-cta-quiet st-cp-none', onclick: () => { value = null; commit(null); render(); } }, 'No color') : null].filter(Boolean));
    }

    function renderGradient() {
      if (!isGrad(value)) return renderSolid();
      const g = value; const stops = () => stopsOf(g);
      selStop = clamp(selStop, 0, stops().length - 1);
      const bar = h('div', { class: 'st-gbar', role: 'group', 'aria-label': 'Gradient stops' });
      const barBg = h('div', { class: 'st-gbar-bg' }); bar.append(barBg);
      const stopBtns = [];
      const stopEd = h('div', { class: 'st-gstop' });
      let edSolid = null;
      const paintBar = () => { barBg.style.background = `linear-gradient(90deg,${stops().map(s => `${s[1]} ${s[0] * 100}%`).join(',')})`; };
      const setStops = (arr, final) => { g.stops = arr.sort((a, b) => a[0] - b[0]); live({ ...g, stops: g.stops.map(s => [s[0], s[1]]) }); paintBar(); if (final) commit(); };
      const drawStops = () => {
        stopBtns.forEach(b => b.remove()); stopBtns.length = 0;
        stops().forEach((s, i) => {
          const b = h('button', { type: 'button', class: 'st-gs' + (i === selStop ? ' on' : ''), style: `left:${s[0] * 100}%;--c:${s[1]}`, 'aria-label': `Color stop ${i + 1} of ${stops().length}, at ${Math.round(s[0] * 100)} percent`, 'aria-pressed': String(i === selStop) });
          b.addEventListener('pointerdown', e => {
            e.preventDefault(); e.stopPropagation(); selectStop(i); b.setPointerCapture(e.pointerId);
            const r = bar.getBoundingClientRect();
            const mv = ev => { const arr = stops(); arr[i] = [clamp((ev.clientX - r.left) / r.width, 0, 1), arr[i][1]]; g.stops = arr; live({ ...g, stops: arr.map(x => [x[0], x[1]]) }); paintBar(); b.style.left = arr[i][0] * 100 + '%'; };
            const up = () => { b.removeEventListener('pointermove', mv); b.removeEventListener('pointerup', up); b.removeEventListener('pointercancel', up); commit(); drawStops(); };
            b.addEventListener('pointermove', mv); b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up);
          });
          b.addEventListener('keydown', e => {
            const arr = stops();
            if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); arr[i] = [clamp(arr[i][0] + (e.key === 'ArrowLeft' ? -1 : 1) * (e.shiftKey ? .1 : .01), 0, 1), arr[i][1]]; setStops(arr, true); drawStops(); stopBtns[i] && stopBtns[i].focus(); }
            else if ((e.key === 'Delete' || e.key === 'Backspace') && arr.length > 2) { e.preventDefault(); arr.splice(i, 1); selStop = 0; setStops(arr, true); drawStops(); renderStopEd(); }
          });
          b.addEventListener('click', () => selectStop(i));
          bar.append(b); stopBtns.push(b);
        });
      };
      const selectStop = i => { selStop = i; stopBtns.forEach((b, k) => { b.classList.toggle('on', k === i); b.setAttribute('aria-pressed', String(k === i)); }); renderStopEd(); };
      bar.addEventListener('pointerdown', e => {
        if (e.target !== bar && e.target !== barBg) return;
        const r = bar.getBoundingClientRect(), t = clamp((e.clientX - r.left) / r.width, 0, 1), arr = stops();
        if (arr.length >= MAX_STOPS) return;
        let lo = arr[0], hi = arr[arr.length - 1];
        for (let k = 0; k < arr.length - 1; k++) if (t >= arr[k][0] && t <= arr[k + 1][0]) { lo = arr[k]; hi = arr[k + 1]; }
        const f = hi[0] === lo[0] ? 0 : clamp((t - lo[0]) / (hi[0] - lo[0]), 0, 1);
        arr.push([t, mixHex(lo[1], hi[1], f)]); const sorted = arr.sort((a, b) => a[0] - b[0]);
        selStop = sorted.findIndex(s => s[0] === t); setStops(sorted, true); drawStops(); renderStopEd();
      });
      function renderStopEd() {
        const s = stops()[selStop]; if (!s) return;
        edSolid = solidEditor({ value: s[1], alpha: true, pick: pickFromDesign && (cb => { p.close(); pickFromDesign(cb); }), onLive: c => { const arr = stops(); arr[selStop] = [arr[selStop][0], c]; setStops(arr, false); if (stopBtns[selStop]) stopBtns[selStop].style.setProperty('--c', c); }, onCommit: () => commit() });
        const del = stops().length > 2 ? btn({ icon: 'trash', label: 'Remove this color stop', cls: 'st-btn-bordered', onClick: () => { const arr = stops(); arr.splice(selStop, 1); selStop = 0; setStops(arr, true); drawStops(); renderStopEd(); } }) : null;
        const pick = c => { const arr = stops(); arr[selStop] = [arr[selStop][0], c]; setStops(arr, true); drawStops(); edSolid.set(c); };
        stopEd.replaceChildren(h('div', { class: 'st-gstop-h' }, h('span', { class: 'st-lab' }, `Stop ${selStop + 1} color`), del), edSolid.el, swatches(pick, s[1]));
      }
      const type = segmented({ label: 'Gradient style', value: g.type, options: [{ v: 'linear', text: 'Linear' }, { v: 'radial', text: 'Radial' }], onChange: t => { const n = { ...g, type: t }; if (t === 'linear' && n.angle == null) n.angle = 135; if (t === 'radial') { n.cx = n.cx ?? .5; n.cy = n.cy ?? .5; } commit(n); render(); } });
      const reverse = () => { g.stops = stops().map(s => [1 - s[0], s[1]]).sort((a, b) => a[0] - b[0]); live({ ...g, stops: g.stops.map(s => [s[0], s[1]]) }); commit(); selStop = clamp(stops().length - 1 - selStop, 0, stops().length - 1); paintBar(); drawStops(); renderStopEd(); };
      const addStop = () => { const arr = stops(); if (arr.length >= MAX_STOPS) return; let gi = 0, gap = -1; for (let k = 0; k < arr.length - 1; k++) if (arr[k + 1][0] - arr[k][0] > gap) { gap = arr[k + 1][0] - arr[k][0]; gi = k; } const t = (arr[gi][0] + arr[gi + 1][0]) / 2; arr.push([t, mixHex(arr[gi][1], arr[gi + 1][1], .5)]); const sorted = arr.sort((a, b) => a[0] - b[0]); selStop = sorted.findIndex(x => x[0] === t); setStops(sorted, true); drawStops(); renderStopEd(); addBtn.disabled = stops().length >= MAX_STOPS; };
      const addBtn = btn({ icon: 'plus', label: 'Add a color stop', text: 'Add stop', cls: 'st-btn-bordered', onClick: addStop, disabled: stops().length >= MAX_STOPS });
      const ctl = h('div', { class: 'st-gctl' }, addBtn, btn({ icon: 'flipH', label: 'Reverse the gradient colors', text: 'Reverse', cls: 'st-btn-bordered', onClick: reverse }));
      const ang = g.type === 'linear' ? slider({ label: 'Angle', min: 0, max: 360, step: 1, value: num(g.angle, 135), fmt: v => Math.round(v) + '°', onInput: v => { g.angle = v; live({ ...g }); }, onChange: () => commit() }) : null;
      const quick = g.type === 'linear' ? h('div', { class: 'st-gquick', role: 'group', 'aria-label': 'Gradient direction' }, [[0, 'up'], [45, 'up and right'], [90, 'right'], [135, 'down and right'], [180, 'down'], [225, 'down and left'], [270, 'left'], [315, 'up and left']].map(([a, l]) => { const b = h('button', { type: 'button', class: 'st-gq', 'aria-label': 'Direction ' + l, title: l, 'aria-pressed': String(Math.round(num(g.angle, 135)) === a) }, h('span', { class: 'st-gq-i', style: 'transform:rotate(' + a + 'deg)' }, ic('up'))); b.addEventListener('click', () => { g.angle = a; live({ ...g }); commit(); render(); }); return b; })) : null;
      const centre = g.type === 'radial' ? h('div', { class: 'st-gcentre' }, slider({ label: 'Centre across', min: 0, max: 100, step: 1, value: Math.round(num(g.cx, .5) * 100), fmt: v => Math.round(v) + '%', onInput: v => { g.cx = v / 100; live({ ...g }); }, onChange: () => commit() }).el, slider({ label: 'Centre down', min: 0, max: 100, step: 1, value: Math.round(num(g.cy, .5) * 100), fmt: v => Math.round(v) + '%', onInput: v => { g.cy = v / 100; live({ ...g }); }, onChange: () => commit() }).el) : null;
      const metals = h('div', { class: 'st-gmetals' }, METALLICS.map(m => { const b = h('button', { type: 'button', class: 'st-gm', 'aria-label': m.name + ' gradient', title: m.name }, h('span', { class: 'st-gm-s', style: 'background:' + paintCss(m.paint) }), h('span', { class: 'st-gm-n' }, m.name)); b.addEventListener('click', () => { commit(deepClone(m.paint)); selStop = 0; render(); }); return b; }));
      const presets = h('div', { class: 'st-gpresets' }, GRADIENT_PRESETS.map((p, i) => { const b = h('button', { type: 'button', class: 'st-gp', 'aria-label': `Gradient preset ${i + 1}`, style: `background:${paintCss(p)}` }); b.addEventListener('click', () => { commit(deepClone(p)); selStop = 0; render(); }); return b; }));
      paintBar(); drawStops(); renderStopEd();
      body.replaceChildren(...[h('div', { class: 'st-gtop' }, type.el), h('div', { class: 'st-lab' }, 'Click the bar to add a color stop (up to ' + MAX_STOPS + ')'), bar, ctl, ang ? ang.el : null, quick, centre, stopEd, h('div', { class: 'st-lab' }, 'Metallic'), metals, h('div', { class: 'st-lab' }, 'Presets'), presets].filter(Boolean));
    }

    function render() { (mode === 'gradient' ? renderGradient : renderSolid)(); p.place && p.place(); }
    const p = overlays.pop(anchor, h('div', { class: 'st-cp' }, tabs ? tabs.el : null, body), { label: o.label || 'Color', cls: 'st-pop-color', onClose: () => { if (dirty) commit(); } });
    render();
    return p;
  }
  return { open };
}
