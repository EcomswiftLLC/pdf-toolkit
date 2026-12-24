// Canvas sizes, starting layouts, and moving a design from one size to another.
// Every layout places its parts for four canvas shapes: L landscape, W very wide, P tall, S square. Boxes are % of the usable area: [left, top, width, height].
import { isCut } from './youtube-thumbnail-maker-draw.js';

export const SIZES = [
  { id: 'yt', t: 'YouTube thumbnail', w: 1280, h: 720, file: 'thumbnail' },
  { id: 'short', t: 'Shorts, Reels or TikTok cover', w: 1080, h: 1920, file: 'video-cover' },
  { id: 'ytb', t: 'YouTube channel banner', w: 2560, h: 1440, safe: [1546, 423], file: 'channel-banner' },
  { id: 'twb', t: 'Twitch profile banner', w: 1200, h: 480, file: 'twitch-banner' },
  { id: 'two', t: 'Twitch offline screen', w: 1920, h: 1080, file: 'twitch-offline' },
  { id: 'fb', t: 'Facebook page cover', w: 1640, h: 624, file: 'facebook-cover' },
  { id: 'li', t: 'LinkedIn profile banner', w: 1584, h: 396, file: 'linkedin-banner' },
  { id: 'x', t: 'X profile header', w: 1500, h: 500, file: 'x-header' },
  { id: 'ig', t: 'Instagram post, square', w: 1080, h: 1080, file: 'square-post' },
  { id: 'ig45', t: 'Instagram post, portrait', w: 1080, h: 1350, file: 'portrait-post' },
  { id: 'pod', t: 'Podcast cover', w: 3000, h: 3000, file: 'podcast-cover' },
  { id: 'custom', t: 'Custom size', w: 1280, h: 720, file: 'design' },
];
export const sizeOf = (id, custom) => { const s = SIZES.find(x => x.id === id) || SIZES[0]; return s.id === 'custom' ? { ...s, w: custom.w, h: custom.h } : s; };
export const regionOf = z => (z.safe ? { x: (z.w - z.safe[0]) / 2, y: (z.h - z.safe[1]) / 2, w: z.safe[0], h: z.safe[1] } : { x: 0, y: 0, w: z.w, h: z.h });
export const unitOf = z => { const r = regionOf(z); return Math.sqrt(r.w * r.h) / 960; };

let seq = 0; const base36 = Date.now().toString(36);
export const newId = () => 'l' + base36 + (++seq).toString(36);
const f = n => n + '-normal.woff';
const AN = f('anton-400'), AR = f('archivo-black-400'), LS = f('league-spartan-900'), BS = f('big-shoulders-display-900'), OS = f('oswald-700'), AL = f('alfa-slab-one-400'), BA = f('bangers-400'), LG = f('luckiest-guy-400'), TI = f('titan-one-400'), RI = f('righteous-400'), PM = f('permanent-marker-400'), YE = f('yellowtail-400'), AB = f('abril-fatface-400'), DM = f('dm-serif-display-400'), PO = f('poppins-800'), UN = f('unbounded-800'), PS = f('passion-one-700'), KA = f('kaushan-script-400'), FR = f('fredoka-700');

// the drawing board handed to each layout
function board(z) {
  const R = regionOf(z), u = unitOf(z), q = R.w / R.h, cls = q > 2.1 ? 'W' : q > 1.2 ? 'L' : q > 0.85 ? 'S' : 'P', layers = [], safe = !!z.safe;
  const pick = b => (Array.isArray(b) ? b : b[cls] || (cls === 'S' ? b.P || b.L : cls === 'W' ? b.L : b.L));
  const px = o => { for (const k of ['ow', 'sd', 'sb', 'lw', 'fs']) if (o[k]) o[k] = +(o[k] * u).toFixed(2); return o; };
  const add = (type, r, box, o, full) => { const [x, y, w, h, rot] = pick(box), B = full ? { x: 0, y: 0, w: z.w, h: z.h } : R; const l = { id: newId(), type, r, x: B.x + (x + w / 2) / 100 * B.w, y: B.y + (y + h / 2) / 100 * B.h, w: w / 100 * B.w, h: h / 100 * B.h, rot: rot || 0, op: 100, ...px({ ...o }) }; for (const k of Object.keys(l)) if (k.endsWith('_')) { const v = l[k]; delete l[k]; if (v[cls] !== undefined) l[k.slice(0, -1)] = v[cls]; } layers.push(l); return l; };
  return {
    z, R, u, cls, safe, layers, pick, bg: { type: 'color', c1: '#ffffff', pat: 'none', po: 20, ps: 100 },
    text: (r, t, font, box, o) => add('text', r, box, { t, font, auto: true, fill: '#ffffff', ow: 0, oc: '#000000', lh: 1, ls: 0, al: 'left', va: 'middle', curve: 0, box: false, boxc: '#000000', boxr: 12, up: false, grad: false, ...o }),
    photo: (r, art, box, o = {}, full) => add('photo', r, box, { src: 'art:' + art, fit: isCut('art:' + art) && !full ? 'contain' : 'cover', zoom: 1, px: 0, py: 0, mask: 'none', rad: 20, ow: 0, oc: '#ffffff', ...o }, full),
    // a person stands on the lower edge of the canvas, also when only the middle strip of a banner is safe
    person(r, art, box, o = {}) { const l = this.photo(r, art, box, o); if (safe && o.mask !== 'circle') { const top = R.y - R.h * 0.12, h = z.h - top, mid = (l.x - R.x) / R.w - 0.5, cx = l.x + (Math.abs(mid) > 0.1 ? Math.sign(mid) * R.w * 0.055 : 0); l.h = h; l.w = h * 0.94; l.x = cx; l.y = top + h / 2; } return l; },
    thing(r, art, box, o = {}) { return this.photo(r, art, box, { py: -0.5, ...o }); },
    shape: (r, kind, box, fill, o, full) => add('shape', r, box, { kind, fill, ow: 0, oc: '#ffffff', rad: 30, ...o }, full),
    mark: (r, kind, box, fill, o) => add('mark', r, box, { kind, fill, lw: 20, ow: 0, oc: '#ffffff', ...o }),
    badge: (r, kind, t, box, fill, tc, o) => add('badge', r, box, { kind, t, fill, tc, font: AR, ow: 0, oc: '#ffffff', ...o }),
    icon: (r, kind, box, fill, o) => add('icon', r, box, { kind, fill, ow: 0, oc: '#ffffff', ...o }),
  };
}
const LAYOUTS = [
  ['face', 'Big face, two words', b => {
    b.bg = { type: 'grad', c1: '#FFE04A', c2: '#FF9A0A', round: true, cx: b.cls === 'P' ? 0.5 : 0.72, cy: b.cls === 'P' ? 0.7 : 0.5, pat: 'rays', pc: '#FFF3B0', po: 55, ps: 100 };
    b.person('face', 'gasp', { L: [44, 1, 62, 99], W: [62, 2, 36, 98], P: [-6, 40, 112, 60], S: [22, 30, 84, 70] }, { ow: 11, sk: 'soft', sc: '#7A3300', sd: 8, sb: 34 });
    b.text('head', 'WAIT,', AN, { L: [4, 9, 46, 39], W: [4, 14, 28, 72], P: [7, 6, 86, 18], S: [6, 5, 66, 26] }, { ow: 13, oc: '#17131F', sk: 'hard', sc: '#17131F', sd: 12 });
    b.text('sub', 'WHAT?', AN, { L: [4, 52, 44, 37], W: [34, 14, 32, 72], P: [7, 25, 86, 17], S: [6, 34, 46, 24] }, { box: true, boxc: '#E3172D', boxr: 8 });
  }],
  ['split', 'Before and after', b => {
    const p = b.cls === 'P' || b.cls === 'S'; b.bg.c1 = '#ffffff';
    b.photo('after', 'desk', { L: [40, 0, 60, 100], W: [40, 0, 60, 100], P: [0, 50, 100, 50] }, { sat: 12, px_: { P: 0.1 } }, true); b.photo('before', 'mess', { L: [0, 0, 57, 100], W: [0, 0, 56, 100], P: [0, 0, 100, 50] }, { mask: p ? 'none' : 'slantL', ow: 10, sat: -20 }, true);
    b.badge('t1', 'slant', 'BEFORE', { L: [3, 6, 30, 16], W: [3, 10, 18, 24], P: [5, 6, 42, 7], S: [4, 5, 36, 11] }, '#17131F', '#FFFFFF'); b.badge('t2', 'slant', 'AFTER', { L: [69, 6, 28, 16], W: [80, 10, 17, 24], P: [53, 54, 42, 7], S: [60, 61, 36, 11] }, '#12A150', '#FFFFFF');
    b.text('head', 'THE 1 HOUR RESET', AN, { L: [3, 71, 75, 24], W: [16, 50, 68, 44], P: [6, 42.5, 88, 11], S: [6, 41, 88, 17] }, { ow: 11, oc: '#17131F', al_: { P: 'center', S: 'center', W: 'center' }, sk: 'hard', sc: '#17131F', sd: 8 });
  }],
  ['list', 'Number list', b => {
    b.bg = { type: 'grad', c1: '#0E5A43', c2: '#06382B', ang: 90, pat: 'grid', pc: '#7FE0B5', po: 12, ps: 130 };
    b.text('num', '7', AL, { L: [2, 6, 30, 88], W: [3, 6, 18, 88], P: [18, 3, 64, 33], S: [3, 5, 34, 50] }, { fill: '#FFD23F', al: 'center', sk: 'hard', sc: '#03241B', sd: 16 });
    b.text('head', 'DESK HABITS', AN, { L: [34, 7, 62, 30], W: [24, 8, 40, 48], P: [7, 38, 86, 16], S: [40, 6, 56, 26] }, {}); b.text('sub', 'that save hours', PO, { L: [34, 40, 60, 15], W: [24, 64, 38, 26], P: [7, 55, 86, 8], S: [40, 36, 55, 16] }, { fill: '#8FF0C4' });
    const cells = { L: [[34, 60, 16, 34], [52, 60, 16, 34], [70, 60, 16, 34]], W: [[66, 12, 10, 76], [77, 12, 10, 76], [88, 12, 10, 76]], P: [[7, 68, 27, 20], [36.5, 68, 27, 20], [66, 68, 27, 20]], S: [[4, 62, 29, 32], [35.5, 62, 29, 32], [67, 62, 29, 32]] };
    ['headset', 'phone', 'plant'].forEach((a, i) => { const at = Object.fromEntries(Object.entries(cells).map(([k, v]) => [k, v[i]])), inn = Object.fromEntries(Object.entries(at).map(([k, [x, y, w, h]]) => [k, [x + w * 0.12, y + h * 0.12, w * 0.76, h * 0.76]])); b.shape('card' + i, 'round', at, ['#FF7A4F', '#FFD23F', '#F4F7F2'][i], { rad: 24 }); b.thing('pic' + i, a, inn); });
  }],
  ['versus', 'Versus', b => {
    b.bg = { type: 'grad', c1: '#2B63FF', c2: '#1230A8', ang: 0, pat: 'halftone', pc: '#7FB0FF', po: 45, ps: 110 }; const p = b.cls === 'P';
    b.shape('half', p ? 'rect' : 'slant', p ? [0, 0, 100, 50] : { L: [-22, 0, 77, 100], W: [-20, 0, 73, 100], S: [-32, 0, 90, 100] }, '#F0283F', { grad: true, fill2: '#A60E27', ow: 9 }, true);
    b.person('face', 'cap', { L: [-3, 10, 50, 90], W: [3, 4, 26, 96], P: [8, 4, 84, 46], S: [-14, 20, 66, 80] }, { ow: 9 }); b.person('face2', 'coach', { L: [53, 10, 50, 90], W: [71, 4, 26, 96], P: [8, 56, 84, 44], S: [48, 20, 66, 80] }, { ow: 9, fx: true });
    b.text('head', 'VS', BA, { L: [37, 26, 26, 46, -6], W: [41, 8, 18, 84, -6], P: [30, 40, 40, 19, -6], S: [34, 28, 32, 34, -6] }, { al: 'center', fill: '#FFF06A', fill2: '#FFA51F', grad: true, ow: 13, oc: '#17131F', sk: 'hard', sc: '#17131F', sd: 11 });
    b.badge('t1', 'box', 'ROOKIE', { L: [5, 80, 27, 15], W: [26, 62, 14, 26], P: [5, 42, 30, 5.5], S: [4, 85, 32, 11] }, '#17131F', '#FFFFFF', { font: AN }); b.badge('t2', 'box', 'PRO', { L: [57, 80, 22, 15], W: [60, 62, 12, 26], P: [70, 58, 25, 5.5], S: [66, 85, 26, 11] }, '#17131F', '#FFFFFF', { font: AN });
  }],
  ['travel', 'Word behind the mountain', b => {
    const py = b.safe ? 1 : b.cls === 'W' ? 0.55 : 0, zoom = b.safe ? 1.4 : 1; b.bg = { type: 'photo', c1: '#FFC98B', src: 'art:fjord', zoom, px: 0, py, blur: 0, dim: 0, dimc: '#000000', pat: 'none' };
    b.text('head', 'NORWAY', AN, { L: [25, 15, 70, 35], W: [20, 4, 60, 62], P: [5, 16, 90, 24], S: [5, 14, 90, 30] }, { al: 'center', va: 'top', fill: '#8E2F1C' });
    b.photo('front', 'ridge', [0, 0, 100, 100], { py, zoom, name: 'Front of the scene' }, true);
    b.text('sub', '3 days in', YE, { L: [5, 1, 30, 13], W: [4, 8, 16, 34], P: [8, 7, 60, 9], S: [6, 3, 46, 13] }, { fill: '#8E2F1C' });
    b.badge('t1', 'pill', 'UNDER $300', { L: [4, 79, 34, 15], W: [80, 60, 17, 28], P: [22, 84, 56, 7], S: [27, 83, 46, 11] }, '#FFD23F', '#17131F');
  }],
  ['react', 'What is that?', b => {
    const w = b.cls === 'W', p = b.cls === 'P', s = b.cls === 'S'; b.bg = { type: 'photo', c1: '#0E2B3E', src: 'art:forest', zoom: b.safe ? 1.5 : 1, px: b.safe ? -0.55 : p ? -0.62 : s ? -0.6 : 0, py: b.safe ? -1 : w ? -0.8 : 0, blur: 0, dim: 0, dimc: '#000000', pat: 'none', vig: 45, bri: 8 };
    b.person('face', 'point', { L: [-4, 34, 44, 66], W: [1, 4, 22, 96], P: [-12, 68, 66, 32], S: [-10, 52, 54, 48] }, { ow: 10, fx: true });
    b.mark('ring', 'ring', b.safe ? [64, 4, 26, 92] : { L: [58, 56, 23, 41], W: [60, 8, 18, 86], P: [28, 54, 48, 27], S: [48, 54, 34, 42] }, '#FF2B3D', { lw: 15 });
    b.mark('arrow', 'curve', { L: [43, 41, 19, 26], W: b.safe ? [53, 4, 14, 50] : [47, 8, 14, 46], P: [16, 38, 30, 17], S: [32, 36, 24, 22] }, '#FFE22E', { lw: 19, ow: 7, oc: '#17131F' });
    b.text('head', 'WHAT IS THAT?', LG, { L: [4, 5, 88, 29], W: b.safe ? [28, 12, 24, 76] : [24, 14, 26, 74], P: [7, 6, 86, 27], S: [5, 4, 90, 29] }, { ow: 12, oc: '#17131F', sk: 'hard', sc: '#17131F', sd: 8 });
  }],
  ['review', 'Product review', b => {
    b.bg = { type: 'color', c1: '#E6DEFF', pat: 'none' }; b.shape('disc', 'ellipse', { L: [2, 2, 54, 96], W: [4, -30, 40, 160], P: [4, 42, 92, 52], S: [44, 34, 70, 70] }, '#7B4DFF', { grad: true, fill2: '#4A1FD0' });
    b.thing('pic', 'phone', { L: [9, 3, 40, 94, -7], W: [13, 2, 22, 96, -7], P: [16, 42, 68, 52, -7], S: [54, 34, 42, 62, -7] }, { sk: 'soft', sc: '#1B0A5C', sd: 18, sb: 40 });
    b.text('head', 'WORTH IT?', UN, { L: [58, 7, 38, 42], W: [47, 8, 30, 80], P: [7, 5, 86, 18], S: [5, 5, 90, 17] }, { fill: '#1B0A4A', lh: 1.02 });
    b.icon('ok', 'check', { L: [58, 52, 8.5, 14], W: [80, 14, 6, 30], P: [9, 25, 11, 6.2], S: [5, 32, 10, 10] }, '#0E8F4D'); b.text('s1', 'Camera', PO, { L: [68, 52, 28, 14], W: [87, 14, 10, 30], P: [23, 25, 36, 6.2], S: [17, 32, 24, 10] }, { fill: '#1B0A4A' });
    b.icon('no', 'no', { L: [58, 69.5, 8.5, 14], W: [80, 56, 6, 30], P: [9, 32, 11, 6.2], S: [5, 46, 10, 10] }, '#D81E3F'); b.text('s2', 'Price', PO, { L: [68, 69.5, 18.5, 14], W: [87, 56, 10, 30], P: [23, 32, 36, 6.2], S: [17, 46, 24, 10] }, { fill: '#1B0A4A' });
  }],
  ['game', 'Gaming', b => {
    b.bg = { type: 'grad', c1: '#5A14D8', c2: '#12042E', round: true, cx: 0.7, cy: 0.5, pat: 'grid', pc: '#22E6D0', po: 24, ps: 110 };
    b.person('face', 'gamer', { L: [47, 3, 56, 97], W: [70, 2, 28, 98], P: [-4, 34, 108, 66], S: [26, 24, 82, 76] }, { sk: 'glow', sc: '#22E6D0', sb: 46 });
    b.text('head', 'LEVEL 99', BA, { L: [3, 6, 52, 58, -5], W: [24, 12, 44, 76, -3], P: [6, 5, 88, 30, -4], S: [4, 5, 72, 40, -5] }, { fill: '#FFF36B', fill2: '#FF7A1A', grad: true, ow: 14, oc: '#1A0838', sk: 'hard', sc: '#FF2E93', sd: 14 });
    b.thing('pic', 'pad', { L: [2, 63, 36, 38, -12], W: [3, 14, 19, 72, -12], P: [4, 78, 56, 20, -12], S: [1, 62, 48, 36, -12] }, { ow: 7, sk: 'soft', sc: '#000000', sd: 10, sb: 24 });
  }],
  ['cook', 'Recipe from above', b => {
    b.bg = { type: 'grad', c1: '#E4462D', c2: '#B52815', ang: 45, pat: 'waves', pc: '#FFB199', po: 16, ps: 120 };
    b.thing('pic', 'ramen', { L: [48, -10, 66, 118], W: [62, -45, 46, 190], P: [2, 38, 112, 62], S: [28, 30, 88, 88] }, { sk: 'soft', sc: '#4A0D04', sd: 14, sb: 44 });
    b.text('sub', '15 minute', YE, { L: [5, 7, 42, 25, -4], W: [5, 8, 24, 40, -3], P: [8, 5, 70, 12, -4], S: [6, 4, 60, 17, -4] }, { fill: '#FFE3A3' }); b.text('head', 'RAMEN', AL, { L: [5, 34, 44, 30], W: [5, 44, 36, 46], P: [7, 17, 86, 19], S: [6, 21, 70, 22] }, { fill: '#FFFFFF', sk: 'hard', sc: '#6E1206', sd: 11 });
    b.badge('t1', 'burst', '1 POT', { L: [5, 66, 17, 30, -8], W: [46, 22, 12, 50, -8], P: [5, 80, 32, 18, -8], S: [4, 70, 26, 26, -8] }, '#FFD23F', '#6E1206', { font: AL });
  }],
  ['sandwich', 'Person between two words', b => {
    b.bg = { type: 'color', c1: '#FF3B6B', pat: 'rays', pc: '#FFFFFF', po: 14, ps: 70, cx: 0.5, cy: 0.5 };
    b.text('head', 'STOP', AN, { L: [3, 4, 94, 62], W: [3, 6, 38, 88], P: [4, 6, 92, 32], S: [4, 4, 92, 48] }, { al: 'center', va: 'top', ls: 9 });
    b.person('face', 'coach', { L: [23, 14, 54, 86], W: [40, 2, 26, 98], P: [-6, 24, 112, 76], S: [8, 18, 84, 82] }, { ow: 10, sk: 'soft', sc: '#7A0C2B', sd: 6, sb: 36 });
    b.text('sub', 'DOING THIS', AN, { L: [4, 68, 80, 28, -3], W: [62, 20, 35, 60, -3], P: [5, 76, 90, 15, -3], S: [5, 74, 90, 21, -3] }, { al: 'center', box: true, boxc: '#17131F', boxr: 6, fill: '#FFE22E' });
  }],
  ['steps', 'Three steps', b => {
    b.bg = { type: 'color', c1: '#CFF3E1', pat: 'dots', pc: '#8FDDB9', po: 45, ps: 90 };
    b.text('head', 'SAVE YOUR PLANT', AR, { L: [4, 6, 92, 24], W: [4, 14, 34, 72], P: [7, 5, 86, 17], S: [5, 5, 90, 19] }, { fill: '#0B4A33', al_: { L: 'center', S: 'center', P: 'center' } });
    const at = { L: [[4, 37, 28, 48], [36, 37, 28, 48], [68, 37, 28, 48]], W: [[42, 10, 17, 80], [61, 10, 17, 80], [80, 10, 17, 80]], P: [[8, 24, 52, 23], [40, 48, 52, 23], [8, 72, 52, 23]], S: [[4, 38, 29, 40], [35.5, 38, 29, 40], [67, 38, 29, 40]] };
    [['wilt', '#FFFFFF'], ['bulb', '#FFD23F'], ['plant', '#FFFFFF']].forEach(([a, c], i) => { const s = Object.fromEntries(Object.entries(at).map(([k, v]) => [k, v[i]])), inn = Object.fromEntries(Object.entries(s).map(([k, [x, y, w, h]]) => [k, [x + w * 0.16, y + h * 0.1, w * 0.68, h * 0.82]])), nr = b.pick(s), d = b.R.w * nr[2] / 100 * (b.cls === 'P' ? 0.26 : 0.36); b.shape('card' + i, 'round', s, c, { rad: 18, ow: 0, sk: 'hard', sc: '#0B4A33', sd: 9 }); if (i === 1) b.icon('pic1', 'bulb', inn, '#0B4A33'); else b.thing('pic' + i, a, inn); const n = b.badge('n' + i, 'disc', String(i + 1), [0, 0, 10, 10], '#E3372B', '#FFFFFF', { font: AN, ow: 6 }); n.w = n.h = d; n.x = b.R.x + (nr[0] + nr[2] * 0.06) / 100 * b.R.w + d * 0.3; n.y = b.R.y + nr[1] / 100 * b.R.h + d * 0.2; });
  }],
  ['guest', 'Podcast guest', b => {
    b.bg = { type: 'color', c1: '#1F1235', pat: 'none' }; b.shape('disc', 'ellipse', { L: [50, 10, 54, 96], W: [68, 0, 28, 125], P: [2, 44, 96, 54], S: [40, 40, 72, 72] }, '#FFB12B', {});
    b.person('face', 'host', { L: [48, 2, 56, 98], W: [68, 2, 28, 98], P: [0, 44, 100, 56], S: [34, 28, 78, 72] }, {});
    b.badge('t1', 'pill', 'EP 24', { L: [5, 8, 20, 14], W: [4, 14, 12, 28], P: [8, 5, 32, 6], S: [6, 6, 26, 11] }, '#FF5A3C', '#FFFFFF');
    b.text('head', 'How I quit my 9 to 5', PO, { L: [5, 27, 44, 50], W: [19, 10, 47, 54], P: [8, 13, 84, 24], S: [6, 20, 50, 34] }, { lh: 1.02 }); b.text('sub', 'with Maya Cole', YE, { L: [5, 80, 38, 14], W: [19, 68, 30, 26], P: [8, 38, 62, 7], S: [6, 56, 31, 9] }, { fill: '#FFC861' });
    b.thing('pic', 'mic', { L: [44, 50, 14, 54, 0], W: [5, 48, 9, 62, 0], P: [4, 68, 26, 36, 0], S: [18, 62, 20, 44] }, { hide_: { W: true } });
  }],
  ['bold', 'Words only', b => {
    b.bg = { type: 'color', c1: '#1E3DFF', pat: 'none' }; b.text('head', 'I deleted everything', LS, { L: [6, 9, 88, 68], W: [6, 12, 88, 62], P: [8, 28, 84, 30], S: [7, 20, 86, 42] }, { lh: 0.95, ls: -3 }); b.mark('line', 'under', { L: [6, 79, 60, 14], W: [6, 76, 60, 18], P: [8, 60, 78, 7], S: [7, 66, 74, 13] }, '#FFE22E', { lw: 15 });
  }],
  ['news', 'News report', b => {
    b.bg = { type: 'photo', c1: '#2A3350', src: 'art:storm', zoom: 1, px: 0, py: 0, blur: 0, dim: 0, dimc: '#000000', pat: 'none' };
    b.person('face', 'elder', { L: [57, -14, 44, 90], W: [74, 2, 24, 98], P: [-4, 14, 108, 62], S: [38, 6, 68, 68] }, {});
    b.shape('band', 'rect', { L: [0, 66, 100, 34], W: [0, 52, 72, 48], P: [0, 74, 100, 26], S: [0, 72, 100, 28] }, '#0D1530', { op: 100 }); b.shape('rule', 'rect', { L: [0, 64.500, 100, 1.800], W: [0, 50, 72, 2.500], P: [0, 73.500, 100, 0.700], S: [0, 71, 100, 1.300] }, '#FFC531');
    b.badge('t1', 'box', 'LIVE UPDATE', { L: [4, 51, 34, 12], W: [4, 14, 26, 26], P: [7, 67, 52, 5.5], S: [5, 59, 44, 10] }, '#DE1F33', '#FFFFFF', { font: OS }); b.text('head', 'STORM HITS THE COAST', OS, { L: [4, 71, 75, 23], W: [4, 58, 64, 34], P: [7, 77, 86, 18], S: [5, 76, 90, 20] }, { lh: 1.04 });
  }],
  ['price', 'Cheap or expensive', b => {
    b.bg = { type: 'color', c1: '#FFB3CF', pat: 'dots', pc: '#FF7FAE', po: 40, ps: 80 };
    b.text('head', 'CAN YOU TELL?', TI, { L: [4, 4, 92, 21], W: [4, 14, 32, 72], P: [6, 5, 88, 11], S: [5, 4, 90, 15] }, { al: 'center', fill: '#3B0A2A' });
    const c = { L: [[5, 31, 42, 63, -3], [53, 31, 42, 58, 3]], W: [[39, 9, 28, 82, -3], [69, 9, 28, 82, 3]], P: [[10, 19, 72, 36, -3], [18, 59, 72, 36, 3]], S: [[4, 27, 44, 62, -3], [52, 27, 44, 62, 3]] };
    [0, 1].forEach(i => { const at = Object.fromEntries(Object.entries(c).map(([k, v]) => [k, v[i]])), inn = Object.fromEntries(Object.entries(at).map(([k, [x, y, w, h, r]]) => [k, [x + w * 0.14, y + h * 0.1, w * 0.62, h * 0.8, r]])), tag = Object.fromEntries(Object.entries(at).map(([k, [x, y, w, h]]) => [k, [x + w * 0.53, y + h * (k === 'L' ? 0.59 : 0.66), w * 0.45, h * (k === 'P' ? 0.26 : k === 'S' ? 0.17 : 0.28), i ? 6 : -6]])); b.shape('card' + i, 'round', at, '#FFFFFF', { rad: 14, sk: 'hard', sc: '#3B0A2A', sd: 10 }); b.thing('pic' + i, 'headset', inn, i ? { sat: 25 } : { sat: -70, bri: 10 }); b.badge('tag' + i, 'tag', i ? '$300' : '$15', tag, i ? '#FFD23F' : '#3B0A2A', i ? '#3B0A2A' : '#FFFFFF', { font: AN }); });
  }],
  ['days', '30 day challenge', b => {
    b.bg = { type: 'grad', c1: '#12B5A5', c2: '#07776F', ang: 90, pat: 'none' };
    b.person('face', 'cook', { L: [50, 2, 54, 98], W: [72, 2, 26, 98], P: [-2, 52, 104, 48], S: [38, 34, 72, 66] }, { ow: 10 });
    b.text('head', 'NO SUGAR', BS, { L: [4, 5, 52, 32], W: [4, 12, 38, 76], P: [7, 5, 86, 15], S: [5, 5, 90, 22] }, { fill: '#FFF06A', sk: 'hard', sc: '#044640', sd: 8 }); b.shape('grid', 'days', { L: [4, 42, 44, 53], W: [45, 9, 25, 82], P: [7, 22, 60, 26], S: [5, 32, 44, 46] }, '#FFFFFF', { done: 17, fill2: '#E3372B' });
  }],
  ['grow', 'Growth chart', b => {
    b.bg = { type: 'grad', c1: '#0A2C22', c2: '#041511', ang: 90, pat: 'grid', pc: '#4DF0A0', po: 13, ps: 110 };
    b.shape('chart', 'bars', { L: [45, 22, 51, 78], W: [62, 10, 34, 90], P: [8, 50, 84, 50], S: [22, 42, 74, 58] }, '#4DF08E', { grad: true, fill2: '#0C8F54' }); b.mark('arrow', 'line', { L: [47, 13, 43, 20, -22], W: [58, 6, 32, 44, -14], P: [6, 48, 74, 9, -28], S: [46, 38, 42, 14, -24] }, '#FFE22E', { lw: 22, ow: 8, oc: '#041511' });
    b.text('head', '0 to 10K', AN, { L: [4, 14, 42, 46], W: [4, 10, 32, 80], P: [8, 6, 84, 22], S: [5, 5, 72, 32] }, { up: true }); b.badge('t1', 'box', 'IN 90 DAYS', { L: [4, 68, 35, 18], W: [38, 34, 18, 32], P: [8, 30, 54, 7.5], S: [5, 41, 36, 9] }, '#FFE22E', '#041511', { font: AN });
  }],
  ['prints', 'Travel diary', b => {
    b.bg = { type: 'grad', c1: '#A8DDF5', c2: '#E3F6FF', ang: 90, pat: 'none' }; const o = { ow: 15, sk: 'soft', sc: '#1E4B63', sd: 9, sb: 26 };
    b.photo('pic2', 'forest', { L: [35, 52, 32, 41, -8], W: [38, 16, 19, 66, -5], P: [6, 72, 58, 18, -6], S: [4, 60, 44, 32, -6] }, { ...o, px: -0.6 }); b.photo('pic1', 'desk', { L: [64, 50, 32, 43, 6], W: [79, 14, 18, 66, 5], P: [42, 56, 52, 17, 7], S: [54, 58, 42, 32, 6] }, o); b.photo('pic0', 'fjord', { L: [47, 5, 41, 50, 3], W: [57, 10, 23, 76, 1], P: [8, 32, 74, 24, -3], S: [42, 26, 54, 38, 3] }, o);
    b.text('head', 'My week off grid', PM, { L: [4, 5, 31, 58, -3], W: [4, 12, 30, 76, -3], P: [8, 5, 84, 24, -3], S: [4, 4, 80, 20, -3] }, { fill: '#123A52', lh: 1.1 }); b.mark('arrow', 'loop', { L: [8, 70, 24, 24, 0], W: [30, 66, 8, 28], P: [62, 26, 24, 7, 20], S: [12, 44, 24, 14] }, '#E8452F', { lw: 11, hide_: { P: true, S: true, W: true } });
  }],
  ['zoom', 'Look closer', b => {
    b.bg = { type: 'photo', c1: '#6A665E', src: 'art:mess', zoom: 1, px: 0, py: 0, blur: 0, dim: 38, dimc: '#0D1020', pat: 'none' };
    b.mark('box', 'frame', { L: [36, 32, 18, 22], W: [33, 26, 12, 50], P: [6, 36, 60, 13], S: [22, 38, 34, 20] }, '#FFE22E', { lw: 9 }); b.photo('pic', 'mess', { L: [57, 6, 41, 73], W: [66, -14, 32, 128], P: [22, 50, 72, 40.500], S: [48, 38, 50, 50] }, { mask: 'circle', zoom: 2.6, px: 0, py: -0.1, ow: 12, oc: '#FFE22E', sk: 'soft', sc: '#000000', sd: 8, sb: 40, bri: 8, con: 14 });
    b.mark('arrow', 'curve', { L: [44, 14, 18, 22], W: [44, 4, 20, 30], P: [66, 37, 18, 13], S: [56, 24, 20, 16] }, '#FFFFFF', { lw: 14, ow: 6, oc: '#17131F' }); b.text('head', 'SPOT THE MISTAKE', AN, { L: [4, 60, 52, 35], W: [3, 12, 28, 76], P: [7, 7, 86, 22], S: [4, 5, 60, 30] }, { ow: 11, oc: '#17131F' });
  }],
  ['ban', 'Do not do this', b => {
    b.bg = { type: 'color', c1: '#D9F23D', pat: 'stripes', pc: '#FFFFFF', po: 26, ps: 100 };
    b.thing('pic', 'burger', { L: [3, 7, 50, 86], W: [4, 6, 27, 88], P: [8, 40, 84, 46], S: [18, 40, 64, 58] }, { sk: 'soft', sc: '#3E4A00', sd: 8, sb: 26 }); b.mark('x', 'cross', { L: [9, 13, 38, 72], W: [8, 10, 19, 80], P: [16, 43, 68, 38], S: [26, 44, 48, 50] }, '#E8112D', { lw: 46, ow: 10 });
    b.text('head', 'NEVER ORDER THIS', PS, { L: [56, 7, 40, 76], W: [35, 12, 61, 76], P: [7, 6, 86, 30], S: [5, 4, 90, 32] }, { fill: '#17131F', lh: 1.02 });
  }],
  ['mix', 'Music mix', b => {
    b.bg = { type: 'grad', c1: '#35145E', c2: '#FF6A6A', ang: 20, pat: 'none' }; b.thing('pic', 'vinyl', { L: [-20, -9, 66, 118], W: [-4, -50, 40, 200], P: [-22, 44, 118, 66], S: [-24, 28, 98, 98] }, { sk: 'soft', sc: '#12041F', sd: 6, sb: 50 });
    b.text('head', 'Late night mix', RI, { L: [50, 12, 45, 62], W: [38, 12, 42, 76], P: [8, 7, 84, 30], S: [22, 6, 73, 34] }, { al: 'left', al_: { S: 'right' }, fill: '#FFE9C7' }); b.badge('t1', 'pill', '1 HOUR', { L: [50.5, 78, 24, 14], W: [82, 34, 14, 30], P: [8, 38.500, 34, 6], S: [68, 42, 27, 10] }, '#FFD36B', '#35145E');
  }],
  ['gym', 'Stacked lines', b => {
    b.bg = { type: 'photo', c1: '#1A2130', src: 'art:gym', zoom: 1, px: 0, py: 0, blur: 6, dim: 20, dimc: '#0B0E16', pat: 'none', vig: 40 }; b.shape('slash', 'slant', { L: [56, -4, 40, 108], W: b.safe ? [60, -4, 30, 108] : [72, -4, 22, 108], P: [-10, 50, 120, 60], S: [46, -4, 56, 108] }, '#F0386B', {}, b.safe);
    b.person('face', 'coach', { L: [50, 3, 54, 97], W: [71, 2, 26, 98], P: [0, 42, 100, 58], S: [36, 28, 74, 72] }, { ow: 9 });
    b.text('head', '10 MIN\nNO GYM\nFULL BODY', AN, { L: [4, 6, 50, 88], W: [4, 6, 34, 88], P: [7, 6, 80, 36], S: [5, 5, 56, 60] }, { box: true, boxc: '#FFFFFF', boxr: 4, fill: '#12151F', lh: 1.32 });
  }],
  ['quote', 'Quote', b => {
    b.bg = { type: 'color', c1: '#F7C5B5', pat: 'none' }; b.shape('disc', 'ellipse', { L: [58, 8, 40, 71], W: [76, 6, 21, 88], P: [16, 56, 68, 38], S: [50, 48, 46, 46] }, '#C2361F', { ow: 9 }); b.person('face', 'think', { L: [58, 8, 40, 71], W: [76, 6, 21, 88], P: [16, 56, 68, 38], S: [50, 48, 46, 46] }, { mask: 'circle', zoom: 1.02 });
    b.text('mark', '“', AB, { L: [5, 7, 20, 44], W: [3, 14, 8, 70], P: [8, 5, 30, 16], S: [5, 5, 22, 26] }, { fill: '#C2361F' }); b.text('head', 'Start before you feel ready.', DM, { L: [5, 28, 51, 52], W: [12, 10, 60, 56], P: [8, 15, 84, 32], S: [5, 19, 86, 28] }, { fill: '#3A120B', lh: 1.02 }); b.text('sub', 'Sam Rivera', PO, { L: [5, 84, 34, 10], W: [12, 72, 24, 18], P: [8, 49, 50, 4.500], S: [5, 80, 38, 8] }, { fill: '#8E2413' });
  }],
  ['header', 'Name and schedule', b => {
    b.bg = { type: 'color', c1: '#FF7A5C', pat: 'waves', pc: '#FFFFFF', po: 16, ps: 120 };
    b.thing('pic0', 'plant', { L: [0, 32, 24, 72, 0], W: [1, 4, 18, 98], P: [-4, 66, 46, 36], S: [-2, 56, 36, 48] }); b.thing('pic1', 'headset', { L: [77.5, 27, 21, 52, 10], W: [81, 12, 17, 78, 10], P: [54, 66, 44, 26, 10], S: [66, 58, 32, 36, 10] });
    b.text('head', 'Slow Desk Club', TI, { L: [17, 12, 58, 50], W: [20, 10, 60, 50], P: [8, 14, 84, 34], S: [8, 10, 84, 40] }, { al: 'center', sk: 'hard', sc: '#7A1E0E', sd: 9 }); b.badge('t1', 'pill', 'NEW EVERY TUESDAY', { L: [18, 65, 56, 18], W: [27, 68, 46, 25], P: [10, 52, 80, 7], S: [16, 53, 68, 11] }, '#35110A', '#FFFFFF', { font: AN });
  }],
  ['cover', 'Show cover', b => {
    b.bg = { type: 'color', c1: '#FFC72E', pat: 'rays', pc: '#FFFFFF', po: 34, ps: 80, cx: 0.5, cy: 0.62 }; b.shape('disc', 'ellipse', { L: [30.500, 25, 39, 70], W: [6, 6, 22, 88], P: [12, 30, 76, 43], S: [21, 28, 58, 58] }, '#EF4623', {}); b.thing('pic', 'mic', { L: [39, 27, 22, 76], W: [11, 10, 12, 92], P: [28, 31, 44, 44], S: [32, 28, 36, 64] }, { ow: 7 });
    b.text('head', 'THE MORNING SHIFT', LS, { L: [12, 4, 76, 52], W: [32, 12, 64, 50], P: [6, 6, 88, 34], S: [5, 5, 90, 50] }, { al: 'center', va: 'top', one: true, one_: { W: false }, curve: 60, curve_: { W: 0, L: 46 }, al_: { W: 'left' }, fill: '#1D1230' }); b.badge('t1', 'ribbon', 'NEW EVERY MONDAY', { L: [25, 77, 50, 17], W: [32, 68, 46, 25], P: [8, 78, 84, 8], S: [12, 80, 76, 13] }, '#1D1230', '#FFFFFF');
  }],
];
export const LAYOUT_LIST = LAYOUTS.map(([id, t]) => ({ id, t }));
export function build(id, z) { const d = LAYOUTS.find(l => l[0] === id); const b = board(z); if (!d) return { bg: { type: 'color', c1: '#ffffff', pat: 'none' }, layers: [] }; d[2](b); b.bg.po ??= 20; b.bg.ps ??= 100; return { bg: b.bg, layers: b.layers }; }

// Moves a design to another canvas size: parts of the layout go to their place for the new shape and keep every change, added parts keep their relative place and proportions.
export function relay(ver, from, to) {
  const A = build(ver.layout, from), B = build(ver.layout, to), ra = regionOf(from), rb = regionOf(to), sc = unitOf(to) / unitOf(from), old = {}, neu = {}; for (const l of A.layers) old[l.r] = l; for (const l of B.layers) neu[l.r] = l;
  for (const l of ver.layers) {
    for (const k of ['ow', 'sd', 'sb', 'lw', 'fs', 'blur']) if (l[k]) l[k] = +(l[k] * sc).toFixed(2);
    const a = l.r && old[l.r], b = l.r && neu[l.r];
    if (a && b) {
      l.x = b.x + (l.x - a.x) / a.w * b.w; l.y = b.y + (l.y - a.y) / a.h * b.h; const rx = l.w / a.w, ry = l.h / a.h, same = Math.abs(rx / ry - 1) < 0.02; if (same) { l.w = b.w * rx; l.h = b.h * ry; } else { l.w = b.w * rx; l.h = b.h * ry; }
      l.rot = b.rot + (l.rot || 0) - a.rot; for (const k of ['px', 'py', 'zoom', 'mask', 'al', 'curve', 'kind', 'hide']) if (l[k] === a[k]) { if (b[k] === undefined) delete l[k]; else l[k] = b[k]; }
    } else {
      const full = l.w >= from.w * 0.94 && l.h >= from.h * 0.94 && l.type !== 'text'; if (full) { l.x = to.w / 2; l.y = to.h / 2; l.w *= to.w / from.w; l.h *= to.h / from.h; continue; }
      const s = Math.min(sc, rb.w * 0.94 / l.w, rb.h * 0.94 / l.h); l.x = rb.x + (l.x - ra.x) / ra.w * rb.w; l.y = rb.y + (l.y - ra.y) / ra.h * rb.h; l.w *= s; l.h *= s; if (l.fs) l.fs *= s / sc;
      const hw = Math.min(l.w, rb.w) / 2, hh = Math.min(l.h, rb.h) / 2; if (l.x + hw > rb.x + rb.w && l.x < rb.x + rb.w) l.x = rb.x + rb.w - hw; if (l.x - hw < rb.x && l.x > rb.x) l.x = rb.x + hw; if (l.y + hh > rb.y + rb.h && l.y < rb.y + rb.h) l.y = rb.y + rb.h - hh; if (l.y - hh < rb.y && l.y > rb.y) l.y = rb.y + hh;
    }
  }
  for (const k of ['px', 'py', 'zoom', 'cx', 'cy']) if (ver.bg[k] === A.bg[k] && B.bg[k] !== undefined) ver.bg[k] = B.bg[k]; if (ver.bg.blur) ver.bg.blur = +(ver.bg.blur * sc).toFixed(2); return ver;
}
// Swaps the layout and carries over words and photos the visitor already changed.
export function switchLayout(ver, id, z) {
  const before = build(ver.layout, z), sample = {}, next = build(id, z); for (const l of before.layers) sample[l.r] = l;
  const words = ver.layers.filter(l => l.type === 'text' && (!l.r || !sample[l.r] || sample[l.r].t !== l.t)), pics = ver.layers.filter(l => l.type === 'photo' && l.src && !l.src.startsWith('art:'));
  const slots = next.layers.filter(l => l.type === 'text' && l.r !== 'num' && l.r !== 'mark'), used = new Set(), order = ['head', 'sub', 's1', 's2']; slots.sort((a, b) => order.indexOf(a.r) - order.indexOf(b.r));
  for (const w of words) { const s = slots.find(x => !used.has(x) && x.r === w.r) || slots.find(x => !used.has(x)); if (s) { used.add(s); s.t = w.t; } }
  const holes = next.layers.filter(l => l.type === 'photo' && l.r !== 'front'), taken = new Set(); for (const p of pics) { const s = holes.find(x => !taken.has(x) && x.r === p.r) || holes.find(x => !taken.has(x)); if (!s) break; taken.add(s); for (const k of ['src', 'cut', 'raw', 'name', 'fx', 'fy', 'bri', 'con', 'sat']) if (p[k] !== undefined) s[k] = p[k]; else delete s[k]; s.fit = p.cut ? 'contain' : 'cover'; s.px = s.py = 0; s.zoom = 1; if (!p.cut && s.mask === 'none') s.mask = 'round'; }
  if (ver.bg.type === 'photo' && ver.bg.src && !ver.bg.src.startsWith('art:') && next.bg.type === 'photo') { next.bg.src = ver.bg.src; next.bg.px = next.bg.py = 0; next.bg.zoom = 1; next.layers = next.layers.filter(l => l.r !== 'front'); }
  ver.layout = id; ver.bg = next.bg; ver.layers = next.layers; return ver;
}
