// Mounts the editor with a small fake template set. ?tool=logo|flyer  ?seed=1 loads a busy design  ?nostart
import { mountStudio } from '../../js/kits/studio/editor.js';
import { newEl, PAGE_PRESETS } from '../../js/kits/studio/model.js';
import { setRoot } from '../../js/core.js';

const q = new URLSearchParams(location.search), tool = q.get('tool') || 'logo';
setRoot(document, window);
const T = (id, name, cat, page, build) => ({ id, name, cat, tags: [cat], page, build });
const txt = (o) => newEl('text', o);
const logoT = [
  T('t-word', 'Wordmark', 'minimalist', 'logo-square', b => ({ bg: b.palette.bg, els: [txt({ text: b.name, font: b.fonts.head, weight: 600, size: 110, fit: 'shrink', x: 100, y: 440, w: 800, align: 'center', fill: b.palette.fg, ls: 20 }), txt({ text: b.tagline, font: b.fonts.body, weight: 400, size: 30, x: 100, y: 580, w: 800, align: 'center', fill: b.palette.muted, upper: true, ls: 260 })] })),
  T('t-mono', 'Monogram', 'minimalist', 'logo-square', b => ({ bg: b.palette.bg, els: [newEl('shape', { kind: 'ring', x: 300, y: 250, w: 400, h: 400, fill: b.palette.accent, inner: .93 }), txt({ text: b.initials, font: b.fonts.head, weight: 600, size: 150, x: 300, y: 365, w: 400, align: 'center', fill: b.palette.fg }), txt({ text: b.name, font: b.fonts.body, weight: 500, size: 44, x: 100, y: 720, w: 800, align: 'center', fill: b.palette.fg, upper: true, ls: 300, fit: 'shrink' })] })),
  T('t-stack', 'Stacked', 'bold', 'logo-square', b => ({ bg: b.palette.fg, els: [newEl('icon', { icon: 'lucide:leaf', x: 410, y: 250, w: 180, h: 180, stroke: { color: b.palette.accent, w: 1.6, cap: 'round', join: 'round' } }), txt({ text: b.name, font: b.fonts.head, weight: 700, size: 100, x: 80, y: 470, w: 840, align: 'center', fill: b.palette.bg, fit: 'shrink' })] })),
  T('t-wide', 'Wide lockup', 'bold', 'logo-wide', b => ({ bg: b.palette.bg, els: [newEl('icon', { icon: 'lucide:mountain', x: 300, y: 300, w: 200, h: 200, stroke: { color: b.palette.accent, w: 1.6, cap: 'round', join: 'round' } }), txt({ text: b.name, font: b.fonts.head, weight: 600, size: 120, x: 540, y: 330, w: 920, align: 'left', fill: b.palette.fg, fit: 'shrink' })] })),
  T('t-curve', 'Curved', 'badge', 'logo-square', b => ({ bg: b.palette.bg, els: [txt({ text: b.name, font: b.fonts.head, weight: 700, size: 90, x: 150, y: 300, w: 700, curve: 70, align: 'center', fill: b.palette.fg }), newEl('shape', { kind: 'ellipse', x: 400, y: 460, w: 200, h: 200, fill: b.palette.accent })] })),
  T('t-block', 'Block', 'badge', 'logo-square', b => ({ bg: { type: 'linear', angle: 135, stops: [[0, b.palette.fg], [1, b.palette.accent]] }, els: [txt({ text: b.initials, font: 'anton', weight: 400, size: 360, x: 200, y: 230, w: 600, align: 'center', fill: '#FFFFFF' })] })),
];
const flyerT = [
  T('f-sale', 'Open house', 'event', 'letter', b => ({ bg: '#F7F5F0', els: [newEl('shape', { kind: 'rect', x: 0, y: 0, w: 850, h: 420, fill: '#1B2342' }), txt({ text: 'OPEN HOUSE', font: 'bebas-neue', weight: 400, size: 150, x: 60, y: 120, w: 730, fill: '#FFFFFF', ls: 40 }), txt({ text: 'Saturday 14 March, 11am to 3pm', font: 'jost', weight: 500, size: 36, x: 60, y: 300, w: 730, fill: '#EBD093' }), txt({ text: '24 Linden Road, Brighton', font: 'cormorant-garamond', weight: 600, size: 64, x: 60, y: 520, w: 730, fill: '#1B2342' })] })),
  T('f-cafe', 'Cafe launch', 'business', 'letter', b => ({ bg: '#FFFFFF', els: [txt({ text: 'Now pouring', font: 'playfair-display', weight: 700, size: 120, x: 60, y: 200, w: 730, fill: '#1B2342' })] })),
];
const cats = tool === 'logo' ? [{ id: 'minimalist', label: 'Minimalist' }, { id: 'bold', label: 'Bold' }, { id: 'badge', label: 'Badge' }] : [{ id: 'event', label: 'Event' }, { id: 'business', label: 'Business' }];
const pages = Object.values(PAGE_PRESETS).filter(p => (tool === 'logo' ? ['Logo'] : ['Flyer', 'Screen']).includes(p.group));
const products = tool === 'logo'
  ? [{ sku: 'export', price: 0.99, title: 'Download this logo', formats: ['PNG', 'JPG', 'SVG', 'PDF'] }, { sku: 'logokit', price: 3.99, title: 'Logo Kit', blurb: 'The full brand package, valid 7 days' }]
  : [{ sku: 'export', price: 0.99, title: 'Download this design', formats: ['PNG', 'JPG', 'SVG', 'PDF'] }];
const log = [];
const cfg = {
  tool, title: 'Design Studio', pages, templates: { cats, items: tool === 'logo' ? logoT : flyerT }, products,
  extraTabs: tool === 'logo' ? [{ id: 'brand', label: 'Brand', icon: 'sparkle', mount(el, api) { el.append(Object.assign(document.createElement('p'), { textContent: 'Brand kit tab (tool specific).' })); } }] : [],
  onExport: async (sku, api, pass) => { log.push({ sku, pass: !!pass }); api.toast('Export ran: ' + sku); },
  transparentBg: tool === 'logo',
};
if (q.get('seed')) {
  const els = [];
  els.push(newEl('shape', { kind: 'rect', x: 0, y: 0, w: 850, h: 300, fill: '#1B2342', name: 'Header band' }));
  for (let i = 0; i < 56; i++) els.push(newEl(i % 3 === 0 ? 'text' : i % 3 === 1 ? 'shape' : 'icon', { x: 30 + (i % 8) * 100, y: 330 + Math.floor(i / 8) * 90, w: i % 3 === 0 ? 90 : 70, h: i % 3 === 0 ? 30 : 70, text: 'Item ' + i, size: 22, font: 'montserrat', kind: i % 2 ? 'ellipse' : 'rect', fill: ['#4558E8', '#B8924A', '#0F766E', '#E0457B'][i % 4], icon: 'lucide:star', stroke: i % 3 === 2 ? { color: '#1B2342', w: 2, cap: 'round', join: 'round' } : null }));
  cfg.seed = { v: 1, id: 'p_seed', tool, name: 'Busy design', page: { w: 850, h: 1100, unit: 'in', presetId: 'letter', bleed: 0, dpi: 300 }, bg: '#ffffff', els, meta: {} };
}
if (q.get('fresh') !== null) { try { Object.keys(localStorage).filter(k => k.startsWith('es-studio')).forEach(k => localStorage.removeItem(k)); } catch (e) { /* ignore */ } }
const m = mountStudio(document.getElementById('app'), cfg);
window.__studio = m; window.__log = log; window.__ready = true;
