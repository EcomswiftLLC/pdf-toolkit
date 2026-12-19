// Design Studio editor: one-click style presets (metals, depth, outline, glow) for text, shapes and icons, plus the metallic gradient list
// used by the colour picker. Everything here only writes fields the model already has (fill, stroke, shadow, bg), so exports are identical to the canvas.
import { h } from './editor-util.js';
import { deepClone, lum, paintBase, paintCss, mixHex, parseColor, stopsOf, isGrad, toHex } from './editor-util.js';

// -------- metallic and luxury gradients (also offered in the gradient editor) --------
const G = (angle, stops) => ({ type: 'linear', angle, stops });
export const METALLICS = [
  { id: 'gold', name: 'Gold foil', mid: '#C9A24A', paint: G(160, [[0, '#8C6A16'], [0.28, '#F6E08A'], [0.52, '#BF9230'], [0.76, '#FBEBB0'], [1, '#A27A1E']]) },
  { id: 'rose', name: 'Rose gold', mid: '#CC8E88', paint: G(160, [[0, '#9C5A63'], [0.28, '#F4C9C0'], [0.52, '#C98A86'], [0.76, '#FBE3DB'], [1, '#A8666F']]) },
  { id: 'silver', name: 'Silver', mid: '#AEB4BE', paint: G(160, [[0, '#8E949E'], [0.28, '#F5F7FA'], [0.52, '#B6BCC6'], [0.76, '#FFFFFF'], [1, '#8B919B']]) },
  { id: 'platinum', name: 'Platinum', mid: '#C5CCD6', paint: G(135, [[0, '#A3AAB5'], [0.3, '#EEF1F5'], [0.55, '#C4CBD4'], [0.8, '#F9FAFC'], [1, '#AEB5C0']]) },
  { id: 'bronze', name: 'Bronze', mid: '#A9622E', paint: G(160, [[0, '#5E3418'], [0.28, '#E0A06A'], [0.52, '#A9622E'], [0.78, '#F2C08C'], [1, '#7B4220']]) },
  { id: 'champagne', name: 'Champagne', mid: '#D5BE92', paint: G(150, [[0, '#B09A6E'], [0.35, '#F7EBD0'], [0.62, '#D5BE92'], [1, '#A58F66']]) },
  { id: 'chrome', name: 'Chrome', mid: '#8CA0B8', paint: G(180, [[0, '#FFFFFF'], [0.46, '#8CA0B8'], [0.5, '#2B3A52'], [0.58, '#A9B8CC'], [1, '#F4F7FB']]) },
  { id: 'holo', name: 'Holographic', mid: '#9AD7FF', paint: G(120, [[0, '#FF9ACB'], [0.33, '#9AD7FF'], [0.66, '#B9FFC9'], [1, '#FFE29A']]) },
];
const METAL = Object.fromEntries(METALLICS.map(m => [m.id, m]));
const SOFT = (r, k = 0.045) => ({ x: 0, y: r * k * 0.8, blur: r * k * 1.6, color: '#00000040' });

// -------- helpers --------
const baseColor = el => { const f = el.type === 'icon' && !String(el.icon).startsWith('solid:') ? (el.stroke && el.stroke.color) : el.fill; return paintBase(f || (el.stroke && el.stroke.color) || '#111111'); };
const metric = el => el.type === 'text' ? el.size : Math.min(el.w || 100, el.h || 100);
const ink = bg => (lum(bg) < 0.4 ? '#FFFFFF' : '#111111');
const alphaHex = (hex, a) => { const p = parseColor(hex); return p ? toHex({ r: p.r, g: p.g, b: p.b, a }) : hex; };
const strokeOf = (el, color, w, extra = {}) => ({ color, w, ...(el.type === 'shape' || el.type === 'icon' ? { dash: [], cap: 'round', join: 'round' } : {}), ...extra });
const isLine = el => el.type === 'shape' && el.kind === 'line';
const lucideIcon = el => el.type === 'icon' && !String(el.icon).startsWith('solid:');

// Clears the decoration a preset is about to replace. The fill (colour) is kept unless the preset sets it.
function clearLook(el) {
  el.shadow = null;
  if (el.type === 'text') { el.stroke = null; el.bg = null; }
  else if (el.type === 'shape' && !isLine(el)) el.stroke = null;
}
// set the colour of an element in the way its type draws it
// (line icons are drawn with a stroke colour only, so a gradient paint falls back to `mid`)
function setColor(el, paint, mid) {
  if (el.type === 'icon' && lucideIcon(el)) { el.stroke = { w: 2, cap: 'round', join: 'round', ...(el.stroke || {}), color: isGrad(paint) ? (mid || paintBase(paint)) : paint }; }
  else if (isLine(el)) el.stroke = strokeOf(el, isGrad(paint) ? paintBase(paint) : paint, el.stroke ? el.stroke.w : 4);
  else el.fill = paint;
}

// -------- the presets --------
// apply(el, k) mutates el. k = { r: size reference, sc: page scale }. dark: preview on a dark backdrop. kinds: which element types it suits.
const ALL = ['text', 'shape', 'icon'];
function metalPreset(id) {
  const m = METAL[id];
  return {
    id: 'metal-' + id, name: m.name, group: 'Metal', kinds: ALL, dark: id === 'silver' || id === 'platinum' || id === 'chrome' || id === 'holo',
    apply(el, k) { clearLook(el); setColor(el, deepClone(m.paint), m.mid); el.shadow = SOFT(k.r, 0.05); },
    preview: { fill: m.paint, mid: m.mid, shadow: 'soft' },
  };
}
export const STYLE_PRESETS = [
  ...['gold', 'rose', 'silver', 'platinum', 'bronze', 'champagne', 'chrome', 'holo'].map(metalPreset),
  { id: 'soft-shadow', name: 'Soft shadow', group: 'Depth', kinds: ALL, apply(el, k) { clearLook(el); el.shadow = { x: 0, y: k.r * 0.09, blur: k.r * 0.22, color: '#00000059' }; }, preview: { shadow: 'soft' } },
  { id: 'offset', name: '3D block', group: 'Depth', kinds: ALL, apply(el, k) { clearLook(el); const b = baseColor(el); el.shadow = { x: k.r * 0.06, y: k.r * 0.06, blur: 0, color: lum(b) > 0.5 ? '#1B2342' : mixHex(b, '#000000', 0.55) }; }, preview: { shadow: 'block' } },
  { id: 'emboss', name: 'Emboss', group: 'Depth', kinds: ['text', 'shape'], dark: false,
    apply(el, k) { clearLook(el); const b = baseColor(el), c = lum(b) > 0.6 ? b : mixHex(b, '#FFFFFF', 0.35); setColor(el, c); el.stroke = strokeOf(el, alphaHex('#FFFFFF', 0.85), Math.max(0.6, k.r * 0.012)); el.shadow = { x: k.r * 0.025, y: k.r * 0.04, blur: k.r * 0.03, color: '#00000066' }; }, preview: { fill: '#D9D3C7', stroke: '#FFFFFF', shadow: 'emboss' } },
  { id: 'letterpress', name: 'Letterpress', group: 'Depth', kinds: ['text', 'icon'], dark: false,
    apply(el, k) { clearLook(el); const b = baseColor(el); setColor(el, lum(b) > 0.5 ? '#6B7490' : b); el.shadow = { x: 0, y: Math.max(0.6, k.r * 0.022), blur: 0, color: '#FFFFFFD9' }; }, preview: { fill: '#6B7490', shadow: 'press' } },
  { id: 'hollow', name: 'Hollow outline', group: 'Outline', kinds: ['text', 'shape'],
    apply(el, k) { clearLook(el); const b = baseColor(el), col = lum(b) > 0.92 ? '#111111' : b; if (el.type === 'text') { el.fill = '#00000000'; el.stroke = { color: col, w: Math.max(1.5, k.r * 0.03) }; } else { el.fill = null; el.stroke = strokeOf(el, col, Math.max(2, k.r * 0.03)); } }, preview: { fill: null, stroke: '#1B2342' } },
  { id: 'outline', name: 'Outlined', group: 'Outline', kinds: ['text', 'shape'],
    apply(el, k) { clearLook(el); const b = baseColor(el), c = lum(b) > 0.5 ? '#111111' : '#FFFFFF'; el.stroke = strokeOf(el, c, Math.max(1.5, k.r * 0.035)); }, preview: { fill: '#FFD27A', stroke: '#1B2342' } },
  { id: 'sticker', name: 'Sticker edge', group: 'Outline', kinds: ['text'],
    apply(el, k) { clearLook(el); const b = baseColor(el); if (lum(b) > 0.85) el.fill = '#1B2342'; el.stroke = { color: '#FFFFFF', w: Math.max(3, k.r * 0.07) }; el.shadow = { x: 0, y: k.r * 0.05, blur: k.r * 0.1, color: '#00000066' }; }, preview: { fill: '#1B2342', stroke: '#FFFFFF', shadow: 'soft' }, dark: true },
  { id: 'retro', name: 'Retro pop', group: 'Outline', kinds: ['text'],
    apply(el, k) { clearLook(el); el.fill = '#FFF4D6'; el.stroke = { color: '#1B2342', w: Math.max(2, k.r * 0.035) }; el.shadow = { x: k.r * 0.06, y: k.r * 0.06, blur: 0, color: '#E0457B' }; }, preview: { fill: '#FFF4D6', stroke: '#1B2342', shadow: 'retro' } },
  { id: 'neon-cyan', name: 'Neon cyan', group: 'Glow', kinds: ALL, dark: true,
    apply(el, k) { clearLook(el); if (el.type === 'shape' && !isLine(el)) { el.fill = null; el.stroke = strokeOf(el, '#7FF3FF', Math.max(2, k.r * 0.025)); } else setColor(el, el.type === 'text' ? '#FFFFFF' : '#7FF3FF'); el.shadow = { x: 0, y: 0, blur: k.r * 0.18, color: '#22D3EE' }; }, preview: { fill: '#FFFFFF', shadow: 'glow:#22D3EE' } },
  { id: 'neon-pink', name: 'Neon pink', group: 'Glow', kinds: ALL, dark: true,
    apply(el, k) { clearLook(el); if (el.type === 'shape' && !isLine(el)) { el.fill = null; el.stroke = strokeOf(el, '#FFB3E6', Math.max(2, k.r * 0.025)); } else setColor(el, el.type === 'text' ? '#FFFFFF' : '#FFB3E6'); el.shadow = { x: 0, y: 0, blur: k.r * 0.18, color: '#FF3DB8' }; }, preview: { fill: '#FFFFFF', shadow: 'glow:#FF3DB8' } },
  { id: 'glow', name: 'Soft glow', group: 'Glow', kinds: ALL,
    apply(el, k) { clearLook(el); const b = baseColor(el); el.shadow = { x: 0, y: 0, blur: k.r * 0.2, color: alphaHex(b, 0.7) }; }, preview: { shadow: 'glow:own' } },
  { id: 'highlight', name: 'Marker', group: 'Label', kinds: ['text'],
    apply(el, k) { clearLook(el); el.fill = '#1B2342'; el.bg = { color: '#FFE08A', padX: k.r * 0.3, padY: k.r * 0.13, radius: k.r * 0.18 }; }, preview: { fill: '#1B2342', bg: '#FFE08A' } },
  { id: 'pill', name: 'Pill label', group: 'Label', kinds: ['text'],
    apply(el, k) { clearLook(el); el.fill = '#FFFFFF'; el.bg = { color: '#1B2342', padX: k.r * 0.5, padY: k.r * 0.2, radius: k.r * 0.6 }; }, preview: { fill: '#FFFFFF', bg: '#1B2342', pill: true } },
  { id: 'clear', name: 'Plain', group: 'Reset', kinds: ALL, apply(el) { clearLook(el); if (el.type === 'text' && isGrad(el.fill)) el.fill = paintBase(el.fill); if (lucideIcon(el)) el.fill = null; }, preview: {} },
];
export const STYLE_GROUPS = ['Metal', 'Depth', 'Outline', 'Glow', 'Label', 'Reset'];
export const stylesFor = kind => STYLE_PRESETS.filter(p => p.kinds.includes(kind));

// Old text styles that also change layout fields (kept exactly as the Text panel had them).
export const TEXT_LAYOUT_STYLES = [
  { id: 'arch', name: 'Arch', props: () => ({ curve: 55, align: 'center' }), css: 'color:#1B2342' },
  { id: 'dip', name: 'Dip', props: () => ({ curve: -55, align: 'center' }), css: 'color:#1B2342' },
  { id: 'spaced', name: 'Spaced caps', props: sc => ({ upper: true, ls: 220, weight: 500, size: 34 * sc }), css: 'color:#1B2342;letter-spacing:.14em;text-transform:uppercase;font-size:.8em' },
];

// Apply a preset to one element (mutates). `sc` is the page scale; sizes inside presets follow the element itself.
export function applyStyle(el, preset, sc = 1) {
  if (!preset.kinds.includes(el.type)) return false;
  preset.apply(el, { r: metric(el), sc });
  return true;
}

// -------- previews --------
let gid = 0;
// A small button face for a preset: text gets a live CSS sample, shapes and icons a mini SVG.
export function previewEl(preset, kind) {
  const P = preset.preview || {}, back = preset.dark ? 'is-dark' : 'is-light';
  if (kind === 'text') {
    const sh = P.shadow, parts = [];
    const fill = P.fill === undefined ? '#1B2342' : P.fill;
    let css = '';
    if (fill && typeof fill === 'object') css += `background:${paintCss(fill)};-webkit-background-clip:text;background-clip:text;color:transparent;`;
    else css += `color:${fill || 'transparent'};`;
    if (P.stroke) css += `-webkit-text-stroke:1.4px ${P.stroke};paint-order:stroke fill;`;
    if (sh === 'soft') parts.push('0 3px 6px rgba(0,0,0,.35)');
    else if (sh === 'block') parts.push('3px 3px 0 #1B2342');
    else if (sh === 'emboss') parts.push('1px 2px 1px rgba(0,0,0,.4)');
    else if (sh === 'press') parts.push('0 1px 0 rgba(255,255,255,.9)');
    else if (sh === 'retro') parts.push('3px 3px 0 #E0457B');
    else if (sh && sh.startsWith('glow:')) { const c = sh.slice(5) === 'own' ? '#7B8CFF' : sh.slice(5); parts.push(`0 0 6px ${c}`, `0 0 14px ${c}`); }
    if (parts.length) css += `text-shadow:${parts.join(',')};`;
    if (P.bg) css += `background:${P.bg};padding:0 8px;border-radius:${P.pill ? '99px' : '5px'};`;
    return h('span', { class: 'st-sty-face st-sty-text ' + back }, h('span', { class: 'st-sty-t', style: css }, 'Aa'));
  }
  // shapes and icons: mini svg
  const id = 'sty' + (++gid), fill = P.fill === undefined ? '#4558E8' : P.fill;
  let defs = '', fillAttr;
  if (fill && typeof fill === 'object') {
    const a = ((fill.angle ?? 90) - 90) * Math.PI / 180, x1 = 50 - Math.cos(a) * 50, y1 = 50 - Math.sin(a) * 50, x2 = 50 + Math.cos(a) * 50, y2 = 50 + Math.sin(a) * 50;
    defs = `<defs><linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">${stopsOf(fill).map(s => `<stop offset="${s[0]}" stop-color="${s[1]}"/>`).join('')}</linearGradient></defs>`; fillAttr = `url(#${id})`;
  } else fillAttr = fill || 'none';
  const shadow = P.shadow === 'soft' ? 'drop-shadow(0 3px 3px rgba(0,0,0,.4))' : P.shadow === 'block' ? 'drop-shadow(4px 4px 0 #1B2342)' : P.shadow === 'emboss' ? 'drop-shadow(1px 2px 1px rgba(0,0,0,.45))' : P.shadow === 'press' ? 'drop-shadow(0 1px 0 rgba(255,255,255,.9))' : P.shadow === 'retro' ? 'drop-shadow(4px 4px 0 #E0457B)' : (P.shadow && P.shadow.startsWith('glow:')) ? `drop-shadow(0 0 4px ${P.shadow.slice(5) === 'own' ? '#7B8CFF' : P.shadow.slice(5)}) drop-shadow(0 0 8px ${P.shadow.slice(5) === 'own' ? '#7B8CFF' : P.shadow.slice(5)})` : '';
  const body = kind === 'icon'
    ? `<path d="M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z" fill="none" stroke="${P.stroke || (fill && typeof fill === 'object' ? (P.mid || '#B8924A') : (fill || '#1B2342'))}" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"/>`
    : `<rect x="14" y="14" width="72" height="72" rx="14" fill="${fillAttr}" ${P.stroke ? `stroke="${P.stroke}" stroke-width="5"` : ''}/>`;
  const vb = kind === 'icon' ? '0 0 24 24' : '0 0 100 100';
  return h('span', { class: 'st-sty-face st-sty-shape ' + back, html: `<svg viewBox="${vb}" aria-hidden="true" style="${shadow ? 'filter:' + shadow : ''}">${defs}${body}</svg>` });
}
