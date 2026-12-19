// Design Studio editor: pick a colour from the design itself. The page is rendered once (the same renderer the exports use, selection handles
// and rulers left out), then the pointer samples that picture. Works in every browser; the screen eyedropper only exists in Chromium.
import { renderSVG } from './render.js';
import { h, toHex } from './editor-util.js';

export function createPicker({ root, canvas, store, overlays }) {
  let active = null;
  async function sample() {
    const p = store.project, sc = Math.min(4, Math.max(0.1, 1200 / Math.max(p.page.w, p.page.h)));
    const out = await renderSVG(p, { scale: sc });
    const url = URL.createObjectURL(new Blob([out.svg], { type: 'image/svg+xml' }));
    try {
      const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('render')); i.src = url; });
      const c = document.createElement('canvas'); c.width = Math.round(out.width); c.height = Math.round(out.height);
      const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, c.width, c.height); return { c, x };
    } finally { URL.revokeObjectURL(url); }
  }
  // done(hex) runs once with the clicked colour. Escape or a click outside the page cancels.
  return async function pickFromDesign(done) {
    if (active) active.stop();
    let s; try { s = await sample(); } catch (e) { overlays.toast('The design could not be read. Try again in a moment.', { kind: 'err' }); return; }
    const stage = canvas.el, box = stage.querySelector('.st-pagebox'); if (!box) return;
    const tip = h('div', { class: 'st-pick-tip', role: 'status' }, h('span', { class: 'st-pick-sw' }), h('span', { class: 'st-pick-hex' }, '#------'));
    const veil = h('div', { class: 'st-pick', tabindex: '-1', 'aria-label': 'Click a color in your design. Press Escape to cancel.' }, tip);
    const at = e => { const r = box.getBoundingClientRect(); const fx = (e.clientX - r.left) / r.width, fy = (e.clientY - r.top) / r.height; if (fx < 0 || fy < 0 || fx > 1 || fy > 1) return null; const px = s.x.getImageData(Math.min(s.c.width - 1, Math.floor(fx * s.c.width)), Math.min(s.c.height - 1, Math.floor(fy * s.c.height)), 1, 1).data; return px[3] < 8 ? null : toHex({ r: px[0], g: px[1], b: px[2], a: 1 }); };
    const stop = () => { veil.remove(); document.removeEventListener('keydown', onKey, true); active = null; };
    const onKey = e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); stop(); overlays.say('Color picking cancelled.'); } };
    veil.addEventListener('pointermove', e => { const hex = at(e), r = stage.getBoundingClientRect(); tip.hidden = !hex; if (!hex) return; tip.style.left = Math.min(r.width - 96, e.clientX - r.left + 16) + 'px'; tip.style.top = Math.max(4, e.clientY - r.top - 34) + 'px'; tip.firstChild.style.background = hex; tip.lastChild.textContent = hex.toUpperCase(); });
    veil.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); const hex = at(e); stop(); if (hex) done(hex); else overlays.toast('Click on a colored part of the page.'); });
    veil.addEventListener('contextmenu', e => { e.preventDefault(); stop(); });
    stage.append(veil); document.addEventListener('keydown', onKey, true); veil.focus({ preventScroll: true });
    overlays.toast('Click a color in your design. Esc cancels.', { ms: 2600 });
    active = { stop };
  };
}
