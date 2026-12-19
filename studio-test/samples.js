// Hand-built sample projects for the engine tests. Runs in the browser (needs canvas to make the test pictures).
import { newProject, newEl } from '../js/kits/studio/model.js';

// A generated "photo": diagonal gradient, soft discs and a horizon, as PNG and JPEG data URLs (no files, no network).
function makePicture(type) {
  const c = document.createElement('canvas'); c.width = 900; c.height = 600;
  const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 900, 600); g.addColorStop(0, '#f6d365'); g.addColorStop(.55, '#fda085'); g.addColorStop(1, '#5b6ee1');
  x.fillStyle = g; x.fillRect(0, 0, 900, 600);
  x.fillStyle = 'rgba(255,255,255,.35)'; x.beginPath(); x.arc(650, 170, 110, 0, 7); x.fill();
  x.fillStyle = '#1b2a49'; x.beginPath(); x.moveTo(0, 600); x.lineTo(0, 420); x.lineTo(180, 330); x.lineTo(330, 410); x.lineTo(520, 280); x.lineTo(760, 400); x.lineTo(900, 340); x.lineTo(900, 600); x.fill();
  x.strokeStyle = '#ffffff'; x.lineWidth = 6; x.strokeRect(40, 40, 820, 520);
  return c.toDataURL(type, .9);
}
const SVG_PIC = 'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 100"><rect width="200" height="100" fill="#0f766e"/><circle cx="60" cy="50" r="30" fill="#fde68a"/><path d="M0 100L90 40L140 80L200 30V100Z" fill="#134e4a"/></svg>');

const P = (tool, page, name, els, extra = {}) => { const p = newProject(tool, page); p.name = name; p.els = els; Object.assign(p, extra); return p; };
const T = (text, props = {}) => newEl('text', { text, ...props });

export function buildSamples() {
  const PNG = makePicture('image/png'), JPG = makePicture('image/jpeg');
  const out = [];
  const add = (name, project, note = '') => out.push({ name, project, note });

  // 1 logo with wordmark, tagline, icon and monogram
  add('01-logo-wordmark', P('logo', { presetId: 'logo-square' }, 'Logo', [
    newEl('icon', { icon: 'lucide:leaf', x: 400, y: 220, w: 200, h: 200, stroke: { color: '#8a6d3b', w: 1.2, cap: 'round', join: 'round' } }),
    T('Lumen & Oak', { font: 'cormorant-garamond', weight: 600, size: 130, x: 60, y: 450, w: 880, align: 'center', fill: '#1f2a44', fit: 'shrink', ls: 20 }),
    T('SLOW FURNITURE STUDIO', { font: 'jost', weight: 400, size: 34, ls: 340, x: 60, y: 620, w: 880, align: 'center', fill: '#8a6d3b' }),
    newEl('shape', { kind: 'line', x: 440, y: 700, w: 120, h: 2, fill: '#8a6d3b' }),
  ], { bg: '#faf7f2' }));

  // 2 text edge cases
  add('02-text-edge', P('poster', { presetId: '8x10' }, 'Edge', [
    T('Dr. Maximilian Alexander Konstantinopolous-Featherstonehaugh III', { font: 'montserrat', weight: 700, size: 80, x: 40, y: 40, w: 720, fit: 'shrink', fill: '#111827' }),
    T('', { x: 40, y: 150, w: 300 }),
    T('Supercalifragilisticexpialidocious_and_unbreakable_wordwithoutspaces', { font: 'inter', size: 60, x: 40, y: 200, w: 300, fill: '#be123c' }),
    T('HUGE', { font: 'anton', size: 1200, x: 400, y: 150, w: 360, h: 300, autoH: false, fill: '#2563eb33' }),
    T('Zero size box', { x: 100, y: 500, w: 0, h: 0, size: 40, fill: '#047857' }),
    newEl('shape', { kind: 'rect', x: 100, y: 600, w: 0, h: 0, fill: '#000' }),
    T('Line one\nLine two\n\nLine four after a blank line', { font: 'lora', size: 36, x: 40, y: 600, w: 700, fill: '#111827', lh: 1.4 }),
    T('Justified text wraps across the full width of the box and every full line is stretched to touch both edges, while the last line stays ragged.', { font: 'libre-baskerville', size: 30, x: 40, y: 800, w: 720, align: 'justify', lh: 1.35, fill: '#1f2937' }),
    T('Right aligned\nsecond line', { font: 'dm-sans', weight: 500, size: 40, x: 40, y: 480, w: 720, align: 'right', fill: '#6d28d9' }),
  ], { bg: '#ffffff' }));

  // 3 curved text
  add('03-curved-text', P('logo', { presetId: 'logo-square' }, 'Curves', [
    T('NORTHERN LIGHT COFFEE', { font: 'montserrat', weight: 700, size: 70, x: 100, y: 120, w: 800, align: 'center', curve: 60, fill: '#0f172a', ls: 80 }),
    T('ROASTED SLOWLY SINCE 1998', { font: 'jost', weight: 500, size: 52, x: 100, y: 640, w: 800, align: 'center', curve: -70, fill: '#b45309', ls: 120 }),
    T('MARK', { font: 'bebas-neue', size: 240, x: 300, y: 380, w: 400, align: 'center', curve: 100, fill: '#dc2626' }),
    T('flip', { font: 'pacifico', size: 90, x: 100, y: 330, w: 300, align: 'left', curve: -100, fill: '#2563eb', stroke: { color: '#ffffff', w: 4 } }),
    newEl('shape', { kind: 'ring', x: 340, y: 340, w: 320, h: 320, inner: .96, fill: '#e5e7eb' }),
  ], { bg: '#f8fafc' }));

  // 4 text styling: gradient, stroke, pill, shadow, spacing
  add('04-text-styles', P('poster', { presetId: '8x10' }, 'Styles', [
    T('Gradient', { font: 'playfair-display', weight: 900, size: 170, x: 30, y: 30, w: 740, fill: { type: 'linear', angle: 90, stops: [[0, '#f97316'], [1, '#db2777']] } }),
    T('OUTLINE', { font: 'archivo-black', size: 118, x: 30, y: 230, w: 740, fill: '#ffffff', stroke: { color: '#111827', w: 6 } }),
    T('New arrivals', { font: 'poppins', weight: 600, size: 54, x: 60, y: 410, w: 400, fill: '#ffffff', align: 'center', bg: { color: '#111827', padX: 34, padY: 18, radius: 40 } }),
    T('Soft shadow', { font: 'dm-serif-display', size: 100, x: 30, y: 520, w: 740, fill: '#ffffff', shadow: { x: 8, y: 12, blur: 16, color: '#00000088' } }),
    T('wide spacing', { font: 'raleway', weight: 300, size: 60, ls: 400, x: 30, y: 660, w: 740, upper: true, fill: '#cbd5e1' }),
    T('Tight  -60', { font: 'oswald', weight: 700, size: 90, ls: -60, x: 30, y: 750, w: 740, fill: '#0f766e', italic: false }),
    T('Radial Fill', { font: 'bangers', size: 120, x: 30, y: 860, w: 740, fill: { type: 'radial', cx: .5, cy: .5, stops: [[0, '#fde047'], [1, '#dc2626']] } }),
  ], { bg: { type: 'linear', angle: 160, stops: [[0, '#1e293b'], [1, '#475569']] } }));

  // 5 non-Latin fallback, italic synthesis
  add('05-nonlatin', P('flyer', { presetId: 'a5' }, 'Fallback', [
    T('Latin text in Montserrat', { font: 'montserrat', size: 44, x: 40, y: 40, w: 500 }),
    T('日本語のテキスト', { font: 'montserrat', size: 60, x: 40, y: 180, w: 500, fill: '#be123c' }),
    T('Привет, мир', { font: 'poppins', size: 60, x: 40, y: 300, w: 500, fill: '#0369a1' }),
    T('مرحبا بالعالم', { font: 'inter', size: 60, x: 40, y: 420, w: 500, fill: '#15803d', align: 'right' }),
    T('Café ñandú – “quotes” € 5', { font: 'lora', size: 40, x: 40, y: 540, w: 500, fill: '#111827' }),
    T('Faux italic', { font: 'montserrat', size: 56, italic: true, x: 40, y: 640, w: 500, fill: '#7c3aed' }),
    T('Real italic', { font: 'playfair-display', size: 56, italic: true, x: 40, y: 740, w: 500, fill: '#7c3aed' }),
  ], { bg: '#ffffff' }));

  // 6 shapes
  const kinds = ['rect', 'ellipse', 'triangle', 'star', 'polygon', 'ring', 'heart', 'arrow', 'blob', 'path', 'line'];
  const shapeEls = kinds.map((k, i) => newEl('shape', {
    kind: k, x: 40 + (i % 4) * 200, y: 40 + Math.floor(i / 4) * 200, w: 160, h: k === 'line' ? 6 : 140, radius: k === 'rect' ? 30 : k === 'star' ? 6 : 0, sides: k === 'polygon' ? 6 : 5, inner: k === 'ring' ? .6 : .45,
    d: k === 'path' ? 'M10 80 C10 10 50 10 50 50 S90 90 90 20 L90 90 H10 Z' : '',
    fill: i % 3 === 0 ? { type: 'linear', angle: 45, stops: [[0, '#6366f1'], [1, '#ec4899']] } : ['#0ea5e9', '#f59e0b', '#10b981', '#ef4444'][i % 4],
    stroke: i % 2 ? { color: '#111827', w: 5, dash: [14, 8], cap: 'round', join: 'round' } : null,
    rot: i === 2 ? 15 : 0, flipX: i === 7,
  }));
  shapeEls.push(newEl('shape', { kind: 'rect', x: 140, y: 560, w: 200, h: 120, fill: '#2563eb', rot: 20, opacity: .85, shadow: { x: 10, y: 14, blur: 18, color: '#0f172a66' } }));
  shapeEls.push(newEl('shape', { kind: 'ellipse', x: 260, y: 580, w: 200, h: 120, fill: '#fde047', blend: 'multiply' }));
  shapeEls.push(newEl('shape', { kind: 'star', x: 520, y: 560, w: 180, h: 180, fill: '#fb923c', rot: -20, flipY: true, sides: 7, inner: .4 }));
  add('06-shapes', P('poster', { presetId: '8x10' }, 'Shapes', shapeEls, { bg: '#f1f5f9' }));

  // 7 images, masks, filters
  const masks = ['none', 'circle', 'rounded', 'squircle', 'star', 'heart', 'hex'];
  const imgEls = masks.map((m, i) => newEl('image', { src: i % 3 === 0 ? PNG : i % 3 === 1 ? JPG : SVG_PIC, mask: m, x: 30 + (i % 4) * 190, y: 30 + Math.floor(i / 4) * 190, w: 170, h: 170, radius: 24, stroke: i === 1 ? { color: '#ffffff', w: 6 } : null }));
  imgEls.push(newEl('image', { src: PNG, x: 30, y: 420, w: 360, h: 160, fx: { x: .1, y: 0, zoom: 1.6 }, filter: { brightness: 1.1, contrast: 1.2, saturate: 1.4, blur: 0, gray: 0, sepia: 0 } }));
  imgEls.push(newEl('image', { src: PNG, x: 410, y: 420, w: 170, h: 160, filter: { brightness: 1, contrast: 1, saturate: 1, blur: 0, gray: 1, sepia: 0 } }));
  imgEls.push(newEl('image', { src: PNG, x: 600, y: 420, w: 170, h: 160, filter: { brightness: 1, contrast: 1, saturate: 1, blur: 0, gray: 0, sepia: 1 } }));
  imgEls.push(newEl('image', { src: JPG, x: 30, y: 600, w: 250, h: 160, fit: 'contain', filter: { brightness: 1, contrast: 1, saturate: 1, blur: 6, gray: 0, sepia: 0 } }));
  imgEls.push(newEl('image', { src: 'data:image/png;base64,AAAA', x: 300, y: 600, w: 120, h: 120 }));
  add('07-images-masks', P('poster', { presetId: '8x10' }, 'Images', imgEls, { bg: '#e2e8f0' }), 'last image is deliberately broken (warning expected)');

  // 8 icons and solid shapes
  const iconNames = ['leaf', 'star', 'heart', 'coffee', 'camera', 'rocket', 'anchor', 'sun'];
  const iconEls = iconNames.map((n, i) => newEl('icon', { icon: 'lucide:' + n, x: 30 + (i % 3) * 170, y: 30 + Math.floor(i / 3) * 160, w: 140, h: 140, stroke: { color: ['#0f172a', '#be123c', '#0f766e', '#7c3aed'][i % 4], w: i % 2 ? 1.5 : 2.5, cap: 'round', join: 'round' } }));
  ['disc', 'ring', 'diamond', 'hexagon'].forEach((n, i) => iconEls.push(newEl('icon', { icon: 'solid:' + n, x: 30 + (i % 3) * 170, y: 530 + Math.floor(i / 3) * 160, w: 140, h: 140, fill: ['#f97316', '#0ea5e9', '#16a34a', '#a855f7'][i], stroke: null })));
  iconEls.push(newEl('icon', { icon: 'lucide:does-not-exist', x: 400, y: 720, w: 100, h: 100 }));
  add('08-icons', P('flyer', { presetId: 'half-letter' }, 'Icons', iconEls, { bg: '#ffffff' }), 'last icon missing on purpose (warning expected)');

  // 9 QR, groups, nested rotation
  const g1 = newEl('group', { x: 300, y: 120, w: 300, h: 200, iw: 300, ih: 200, rot: 12, els: [
    newEl('shape', { kind: 'rect', x: 0, y: 0, w: 300, h: 200, radius: 20, fill: '#0f172a' }),
    T('Group text', { font: 'sora', weight: 700, size: 44, x: 20, y: 60, w: 260, fill: '#f8fafc', align: 'center' }),
    newEl('group', { x: 20, y: 130, w: 100, h: 50, iw: 100, ih: 50, rot: -8, els: [newEl('shape', { kind: 'ellipse', x: 0, y: 0, w: 100, h: 50, fill: '#38bdf8' })] }),
  ], shadow: { x: 6, y: 10, blur: 14, color: '#00000055' } });
  const g2 = JSON.parse(JSON.stringify(g1)); g2.id = 'scaled'; g2.x = 100; g2.y = 420; g2.w = 450; g2.h = 200; g2.rot = -6; g2.els.forEach((e, i) => { e.id = 'sc' + i; if (e.els) e.els.forEach((c, j) => { c.id = 'scc' + j; }); });
  add('09-qr-groups', P('flyer', { presetId: 'a6' }, 'QR', [
    newEl('qr', { data: 'https://ecomswiftllc.com/free-logo-maker', x: 40, y: 40, w: 220, h: 220, fg: '#0f172a', bg: '#ffffff', quiet: 2, radius: 12 }),
    newEl('qr', { data: 'WIFI:T:WPA;S:Studio;P:correct horse battery;;', x: 40, y: 300, w: 200, h: 200, fg: '#ffffff', bg: null, quiet: 0 }),
    g1, g2,
  ], { bg: '#cbd5e1' }));

  // 10 big poster for timing: 24x36 with many elements and a gradient background
  const bigEls = [];
  for (let i = 0; i < 40; i++) bigEls.push(newEl('shape', { kind: ['ellipse', 'rect', 'star', 'heart'][i % 4], x: (i * 211) % 2200, y: (i * 337) % 3300, w: 160 + (i % 7) * 40, h: 160 + (i % 5) * 50, rot: i * 13, fill: ['#6366f1', '#ec4899', '#f59e0b', '#10b981'][i % 4] + '55', shadow: i % 6 === 0 ? { x: 6, y: 8, blur: 12, color: '#00000044' } : null }));
  bigEls.push(T('THE GRAND\nOPENING', { font: 'bebas-neue', size: 560, x: 100, y: 500, w: 2200, align: 'center', fill: '#ffffff', lh: .92 }));
  bigEls.push(T('Saturday 14 March · Doors at 7pm · Free entry · Live music, street food and a night market under the stars', { font: 'jost', weight: 500, size: 90, x: 300, y: 2400, w: 1800, align: 'center', fill: '#f8fafc', lh: 1.3 }));
  bigEls.push(newEl('image', { src: PNG, x: 400, y: 2800, w: 1600, h: 600, mask: 'rounded', radius: 60 }));
  add('10-poster-24x36', P('poster', { presetId: '24x36' }, 'Big', bigEls, { bg: { type: 'linear', angle: 200, stops: [[0, '#1e1b4b'], [.6, '#7c3aed'], [1, '#f472b6']] } }));

  // 11 flyer with bleed + crop marks
  const fl = P('flyer', { presetId: 'letter' }, 'Flyer', [
    newEl('shape', { kind: 'rect', x: 0, y: 0, w: 850, h: 520, fill: '#0f766e' }),
    newEl('image', { src: PNG, x: -20, y: -20, w: 890, h: 560, opacity: .35 }),
    T('Spring Market', { font: 'playfair-display', weight: 800, size: 130, x: 60, y: 150, w: 730, fill: '#ffffff', lh: 1 }),
    T('Fresh flowers, bread and honey from 40 local growers', { font: 'jost', size: 40, x: 60, y: 420, w: 600, fill: '#ccfbf1' }),
    T('Every Saturday\n8am to 2pm', { font: 'montserrat', weight: 700, size: 56, x: 60, y: 600, w: 730, fill: '#134e4a' }),
    newEl('qr', { data: 'https://ecomswiftllc.com', x: 560, y: 820, w: 220, h: 220, fg: '#134e4a', bg: '#ffffff' }),
  ], { bg: '#f0fdfa' });
  fl.page.bleed = 12.5;
  add('11-flyer-bleed', fl, 'render with bleed + cropMarks in the test');

  // 12 sticker (transparent) with outline text and shadow close to the edge
  add('12-sticker', P('sticker', { presetId: 'sticker' }, 'Sticker', [
    T('NO WAY', { font: 'luckiest-guy', size: 150, x: 16, y: 150, w: 480, align: 'center', fill: '#fde047', stroke: { color: '#111827', w: 12 }, shadow: { x: 4, y: 8, blur: 8, color: '#00000066' }, rot: -6 }),
    newEl('shape', { kind: 'star', x: 190, y: 20, w: 132, h: 132, fill: '#ef4444', stroke: { color: '#ffffff', w: 8, join: 'round' }, sides: 5, inner: .5, radius: 8 }),
    T('(for real)', { font: 'permanent-marker', size: 64, x: 16, y: 340, w: 480, align: 'center', fill: '#ffffff', stroke: { color: '#111827', w: 6 } }),
  ], { bg: null }), 'transparent background');

  // 13 bad data
  add('13-bad-data', { v: 1, tool: 'flyer', name: 12, page: { w: 'x', h: -5 }, bg: 'rebeccapurple', els: [
    { type: 'text', text: 'Still renders', x: 'a', y: NaN, w: Infinity, size: -4, font: 'does-not-exist' },
    { type: 'nope' }, null, 7, { type: 'shape', kind: 'blorp', w: 100, h: 100, fill: 'not-a-colour' },
    { type: 'text', text: 'Dup', id: 'x', x: 20, y: 300, w: 300 }, { type: 'text', text: 'Dup2', id: 'x', x: 20, y: 400, w: 300 },
    { type: 'image', src: 12345, w: 100, h: 100 }, { type: 'image', src: 'data:image/png;base64,AAAA"onload="alert(1)', w: 100, h: 100 }, { type: 'group', els: [{ type: 'shape' }, 5] },
  ] }, 'must not throw');

  // 14 background image with dim and text on top
  add('14-bg-image', P('poster', { presetId: '8x10' }, 'BgImg', [
    T('Dimmed picture background', { font: 'cinzel', weight: 700, size: 70, x: 40, y: 380, w: 720, align: 'center', fill: '#ffffff', shadow: { x: 0, y: 4, blur: 10, color: '#000000aa' } }),
  ], { bg: { image: JPG, fit: 'cover', dim: .45 } }));

  // 15 luxury minimal lockup: monogram + stacked text (look check for kerning and spacing)
  add('15-lockup', P('logo', { presetId: 'logo-wide' }, 'Lockup', [
    T('L&O', { font: 'bodoni-moda', weight: 500, size: 300, x: 120, y: 190, w: 420, align: 'center', fill: '#111111', ls: -20, fit: 'shrink' }),
    newEl('shape', { kind: 'rect', x: 580, y: 230, w: 2, h: 340, fill: '#b08d57' }),
    T('LUMEN\n& OAK', { font: 'tenor-sans', size: 118, x: 640, y: 250, w: 860, fill: '#111111', ls: 120, lh: 1.1 }),
    T('Furniture atelier · Est. 2011', { font: 'jost', weight: 300, size: 36, x: 640, y: 520, w: 860, fill: '#6b7280', ls: 160 }),
  ], { bg: '#ffffff' }));
  return out;
}
