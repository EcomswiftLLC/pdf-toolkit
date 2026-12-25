// Design Studio: story templates (1080 x 1920). All text sits between 14% and 80% of the height, so the app's own bars never cover it; color and art run full height.
// Built with the layout kit in pages-print.js. Sample copy is fictional; testimonial layouts carry instructions instead of invented praise.
import { defineTemplate, mix, alpha, STORY_PAGES } from './pages-print.js';
import { shape, poly, seg, big, rnd, dashes, tidy } from './templates-post.js';

export const STORY_CATS = [
  { id: 'sale', label: 'Sale and offers' },
  { id: 'product', label: 'Products' },
  { id: 'event', label: 'Events' },
  { id: 'interact', label: 'Ask and engage' },
  { id: 'quote', label: 'Quotes' },
  { id: 'testimonial', label: 'Testimonials' },
  { id: 'business', label: 'Business news' },
  { id: 'giveaway', label: 'Giveaways' },
  { id: 'food', label: 'Food and drink' },
  { id: 'fitness', label: 'Fitness' },
  { id: 'realestate', label: 'Real estate' },
  { id: 'beauty', label: 'Beauty and booking' },
  { id: 'travel', label: 'Travel' },
  { id: 'holiday', label: 'Holidays' },
  { id: 'media', label: 'Music and podcast' },
];
const D = [], cut = s => String(s).split('|');
const T = def => D.push(defineTemplate({ page: 'story', ...def, layout(B, C, K, F) {
  B.s = B.W / 1080; B.m = B.W * .083; B.x0 = B.m; B.x1 = B.W - B.m; B.cw = B.x1 - B.x0; B.y0 = B.H * .15; B.y1 = B.H * .79; B.ch = B.y1 - B.y0; def.layout(B, C, K, F); tidy(B);
} }, 'story', STORY_PAGES));

// ---------------------------------------------------------------- SALE
T({
  id: 'letter-blocks', name: 'Letter Blocks', cat: 'sale', tags: ['sale', 'discount', 'type', 'blocks', 'shop', 'bold'],
  colors: { bg: '#FFF1D6', fg: '#14213D', accent: '#1F4FD8', muted: '#14213D', soft: '#FFB3C7' },
  fonts: { head: { font: 'anton', weight: 400, lh: 1 }, body: { font: 'league-spartan', weight: 600, lh: 1.1 } },
  content: { headline: 'Half off the summer racks', subline: 'In store and online until Sunday night', tag: 'SALE' },
  layout(B, C, K) {
    B.setBg(C.bg); const hw = B.W / 2, r1 = B.H * .4, r2 = B.H * .245, L = [...String(K.tag)].slice(0, 4), bl = [[0, 0, r1, C.accent, '#FFF1D6'], [hw, 0, r1, C.soft, '#8E1238'], [0, r1, r2, '#F2542D', '#2A0A04'], [hw, r1, r2, '#0F6B5C', '#FFD23F']];
    bl.forEach(([x, y, h, bg, ink], i) => { B.rect(x, y, hw, h, bg, { name: 'Block' }); const t = Math.max(y, B.H * .145); big(B, { x: x + B.u(20), y: t + B.u(14), w: hw - B.u(40), h: y + h - t - B.u(20) }, L[i] || '', { fill: ink, align: 'center', grow: 4 }); });
    ['#F2542D', C.accent, '#0F6B5C', C.soft].forEach((c, i) => B.rect(B.W / 4 * i, B.H * .87, B.W / 4 + 1, B.H * .13, c, { name: 'Block' }));
    const ty = r1 + r2 + B.u(44); B.stack({ x: B.x0, y: ty, w: B.cw, h: B.y1 - ty + B.u(10) }, [{ t: K.headline, role: 'body', size: 104, weight: 800, fill: C.fg, maxLines: 2, lh: .98, ls: -25 }, { t: K.subline, size: 44, fill: C.fg, mt: 20, maxLines: 1 }], { grow: 1.1 });
  },
});

// ---------------------------------------------------------------- ENGAGE
T({
  id: 'this-or-that', name: 'This or That', cat: 'interact', tags: ['poll', 'vote', 'question', 'versus', 'product', 'photo'],
  colors: { bg: '#1D3B2A', fg: '#FFFFFF', accent: '#FF9FB2', muted: '#DCEBE1', soft: '#BFD8C5' },
  fonts: { head: { font: 'lilita-one', weight: 400, lh: 1 }, body: { font: 'outfit', weight: 600, lh: 1.2 } },
  content: { headline: 'Which one should we restock?', details: ['The ribbed mug', 'The tall tumbler'], tag: 'or' },
  layout(B, C, K) {
    B.setBg(C.bg); const bh = B.u(330), by = B.H * .47 - bh / 2, tab = B.u(104);
    B.photo(0, 0, B.W, by, { c1: '#F9D7A9', c2: '#E58F4B', ink: '#5A2A06' }); B.photo(0, by + bh, B.W, B.H - by - bh, { c1: '#CBE3F5', c2: '#6FA6D6', ink: '#123A5C' });
    B.stack({ x: B.x0, y: by + B.u(56), w: B.cw, h: bh - B.u(112) }, [{ t: K.headline, role: 'head', size: 100, fill: C.fg, maxLines: 2 }], { valign: 'middle', align: 'center', grow: 1.1 });
    const w = B.W * .62; B.rect(0, by - tab, w, tab + 2, C.bg, { name: 'Label tab', bleed: false }); B.rect(B.W - w, by + bh - 2, w, tab + 2, C.bg, { name: 'Label tab', bleed: false });
    B.txt(K.details[0] || '', B.x0, by - tab + B.u(28), w - B.x0 - B.u(30), { size: B.u(56), fill: C.accent, maxLines: 1 }); B.txt(K.details[1] || '', B.W - w + B.u(30), by + bh + B.u(12), w - B.x0 - B.u(30), { size: B.u(56), fill: C.accent, align: 'right', maxLines: 1 });
  },
});

T({
  id: 'fresh-on-the-feed', name: 'Fresh on the Feed', cat: 'interact', tags: ['new post', 'polaroid', 'announcement', 'photo', 'tape'],
  colors: { bg: '#F2C230', fg: '#1B1B3A', accent: '#D7263D', muted: '#1B1B3A', soft: '#FFFFFF' },
  fonts: { head: { font: 'permanent-marker', weight: 400, lh: 1.05 }, body: { font: 'work-sans', weight: 600, lh: 1.25 } },
  content: { headline: 'New post is up', subline: 'How we dye wool in a kitchen sink. Four photos and one mistake.' },
  layout(B, C, K) {
    B.setBg(C.bg); B.pattern('grid', 0, 0, B.W, B.H, { colors: { bg: C.bg, fg: '#E3B220', accent: '#E3B220' }, k: 2.4 });
    const pw = B.u(720), ph = B.u(800), px = (B.W - pw) / 2 + B.u(20), py = B.H * .285, e0 = B.els.length;
    B.rect(px, py, pw, ph, '#FFFFFF', { name: 'Photo card', bleed: false, shadow: { x: 0, y: B.u(18), blur: B.u(36), color: '#3A2A0040' } }); B.photo(px + B.u(38), py + B.u(38), pw - B.u(76), ph - B.u(190), { c1: '#F6B0A2', c2: '#C2475C', ink: '#FFFFFF', bleed: false });
    B.rect(px + pw * .33, py - B.u(42), pw * .34, B.u(84), '#D8E9F2E6', { name: 'Tape', bleed: false, rot: 2 }); B.rotateAbout(B.els.slice(e0), px + pw / 2, py + ph / 2, -5);
    B.stack({ x: B.x0, y: B.y0, w: B.cw, h: py - B.y0 - B.u(70) }, [{ t: K.headline, role: 'head', size: 124, fill: C.fg, maxLines: 1 }], { valign: 'middle', align: 'center', grow: 1.1 });
    const ay = py + ph - B.u(60); shape(B, `M${B.W * .2} ${ay + B.u(250)}C${B.W * .1} ${ay + B.u(180)} ${B.W * .09} ${ay + B.u(110)} ${B.W * .13} ${ay + B.u(60)}`, null, { name: 'Arrow', stroke: { color: C.accent, w: B.u(12) } });
    poly(B, [[B.W * .165, ay + B.u(4)], [B.W * .155, ay + B.u(84)], [B.W * .1, ay + B.u(50)]], C.accent, { name: 'Arrow head' });
    const ty = py + ph + B.u(70); B.stack({ x: B.W * .24, y: ty, w: B.x1 - B.W * .24, h: B.y1 - ty }, [{ t: K.subline, size: 50, fill: C.fg, maxLines: 3 }], { valign: 'middle', grow: 1.05 });
  },
});

// ---------------------------------------------------------------- EVENTS
T({
  id: 'days-to-go', name: 'Days to Go', cat: 'event', tags: ['countdown', 'launch', 'opening', 'reminder', 'days'],
  colors: { bg: '#F0472E', fg: '#FFF4EC', accent: '#2B0B05', muted: '#2B0B05', soft: '#FF7F66' },
  fonts: { head: { font: 'alfa-slab-one', weight: 400, ls: -10, lh: 1 }, body: { font: 'work-sans', weight: 600, lh: 1.25 } },
  content: { headline: 'days until the new studio opens', subline: 'Friday at 5pm, 18 Dock Road. Bring a friend.', tag: '5' },
  layout(B, C, K) {
    B.setBg(C.bg); const cx = B.W / 2, cy = B.H * .37, n = 5;
    for (let i = n; i > 0; i--) { const r = B.u(250) + B.u(118) * i; B.ellipse(cx - r, cy - r, r * 2, r * 2, i % 2 ? '#FF7F66' : '#F0472E', { name: 'Ring' }); }
    const r = B.u(286); B.ellipse(cx - r, cy - r, r * 2, r * 2, '#FFF4EC', { name: 'Center' });
    big(B, { x: cx - r * .8, y: cy - r * .82, w: r * 1.6, h: r * 1.6 }, K.tag, { fill: C.accent, align: 'center', grow: 6 });
    const by = B.H * .575; B.rect(0, by, B.W, B.H - by, C.accent, { name: 'Panel' });
    B.stack({ x: B.x0, y: by + B.u(64), w: B.cw, h: B.y1 - by - B.u(64) }, [{ t: K.headline, role: 'head', size: 92, fill: '#FFF4EC', maxLines: 2 }, { t: K.subline, size: 45, fill: '#FFB8A8', mt: 34, maxLines: 2 }], { grow: 1.15 });
  },
});

// ---------------------------------------------------------------- PRODUCT
T({
  id: 'film-strip-day', name: 'A Day on Film', cat: 'product', tags: ['behind the scenes', 'process', 'film', 'photos', 'making of'],
  colors: { bg: '#DDE7D6', fg: '#1F2A1C', accent: '#C2410C', muted: '#44523F', soft: '#FFFFFF' },
  fonts: { head: { font: 'fraunces', weight: 700, ls: -20, lh: 1 }, body: { font: 'manrope', weight: 600, lh: 1.25 } },
  content: { headline: 'One table, start to finish', details: ['7:10am|Boards glued and clamped', '11:30am|Legs turned on the lathe', '4:45pm|Second coat of oil'] },
  layout(B, C, K) {
    B.setBg(C.bg); const sw = B.u(500), sx = B.u(60), top = B.y0 + B.u(250), fh = (B.y1 - top) / 3;
    B.rect(sx, 0, sw, B.H, '#23281F', { name: 'Film' });
    for (let y = B.u(18); y < B.H; y += B.u(64)) { B.rect(sx + B.u(16), y, B.u(32), B.u(38), C.bg, { name: 'Sprocket hole', radius: B.u(7), bleed: false }); B.rect(sx + sw - B.u(48), y, B.u(32), B.u(38), C.bg, { name: 'Sprocket hole', radius: B.u(7), bleed: false }); }
    const cs = [['#F4CFA3', '#B8733A'], ['#C9D8E8', '#5C86AE'], ['#EAD9B5', '#9C7B3C']]; for (let i = -2; i < 5; i++) { const c = cs[(i + 6) % 3]; B.photo(sx + B.u(66), top + fh * i + B.u(10), sw - B.u(132), fh - B.u(20), { c1: c[0], c2: c[1], ink: '#FFFFFF', bleed: false, radius: B.u(8) }); }
    const tx = sx + sw + B.u(48), tw = B.W - tx - B.u(50);
    B.stack({ x: tx, y: B.y0, w: tw, h: B.u(300) }, [{ t: K.headline, role: 'head', size: 74, fill: C.fg, maxLines: 4 }], { grow: 1.02 });
    K.details.slice(0, 3).forEach((s, i) => { const [a, b] = cut(s), y = top + fh * i; B.stack({ x: tx, y: y + B.u(i ? 0 : 70), w: tw, h: fh - B.u(i ? 0 : 70) }, [{ t: a, role: 'head', size: 60, fill: C.accent, maxLines: 1 }, { t: b, size: 45, fill: C.fg, mt: 8, maxLines: 4 }], { valign: 'middle', grow: 1 }); });
  },
});

// ---------------------------------------------------------------- FOOD
T({
  id: 'recipe-page', name: 'Recipe Page', cat: 'food', tags: ['recipe', 'ingredients', 'notebook', 'cooking', 'list', 'handwritten'],
  colors: { bg: '#C5443B', fg: '#243B6B', accent: '#C5443B', muted: '#243B6B', soft: '#FDFDF8' },
  fonts: { head: { font: 'caveat', weight: 700, lh: 1 }, body: { font: 'caveat', weight: 600, lh: 1 } },
  content: { headline: 'Weeknight noodles', details: ['250 g flat noodles', '2 spoons peanut butter', '1 spoon soy sauce', 'Half a lime', 'Chili oil, if you dare'], subline: 'Boil, toss, eat. 12 minutes.' },
  layout(B, C, K) {
    B.setBg(C.bg); for (const v of [1, 0]) { let d = ''; const q = B.W / 9; for (let i = 0; i < (v ? 9 : 16); i += 2) d += v ? `M${q * i} 0L${q * (i + 1)} 0L${q * (i + 1)} ${B.H}L${q * i} ${B.H}Z` : `M0 ${q * i}L${B.W} ${q * i}L${B.W} ${q * (i + 1)}L0 ${q * (i + 1)}Z`; shape(B, d, '#E88F86', { name: 'Gingham', opacity: .5 }); }
    const px = B.u(66), pw = B.W - B.u(112), py = B.H * .13, lh = B.u(112), first = py + B.u(250), ph = B.u(250) + lh * 8.6;
    B.rect(px, py, pw, ph, C.soft, { name: 'Page', bleed: false, radius: B.u(10), shadow: { x: B.u(6), y: B.u(18), blur: B.u(40), color: '#00000055' } });
    for (let y = first; y < py + ph - B.u(30); y += lh) B.rect(px, y, pw, B.u(3), '#BFD3EC', { name: 'Line', bleed: false });
    const mx = px + B.u(170); B.rect(mx, py, B.u(4), ph, '#EFA39C', { name: 'Margin', bleed: false });
    for (let i = 0; i < 9; i++) B.ellipse(px + B.u(44), py + ph * (.05 + i * .108), B.u(46), B.u(46), '#A8352D', { name: 'Hole' });
    B.txt(K.headline, mx + B.u(34), first - B.u(142), px + pw - mx - B.u(64), { role: 'head', size: B.u(134), fill: C.accent, maxLines: 1 });
    K.details.slice(0, 5).forEach((t, i) => { const y = first + lh * (i + 1); B.rect(mx + B.u(36), y - B.u(60), B.u(40), B.u(40), null, { name: 'Tick box', bleed: false, stroke: { color: C.fg, w: B.u(5) }, radius: B.u(6) }); B.txt(t, mx + B.u(104), y - B.u(74), px + pw - mx - B.u(130), { size: B.u(76), fill: C.fg, maxLines: 1 }); });
    B.txt(K.subline, mx + B.u(34), first + lh * 7 - B.u(78), px + pw - mx - B.u(60), { size: B.u(80), weight: 700, fill: C.accent, maxLines: 1 });
    shape(B, `M${mx + B.u(36)} ${first + lh * 7 + B.u(16)}Q${mx + B.u(260)} ${first + lh * 7 + B.u(34)} ${mx + B.u(560)} ${first + lh * 7 + B.u(12)}`, null, { name: 'Underline', stroke: { color: C.accent, w: B.u(7) } });
  },
});

T({
  id: 'under-the-awning', name: 'Under the Awning', cat: 'food', tags: ['lunch', 'menu', 'cafe', 'deli', 'today', 'awning'],
  colors: { bg: '#143D37', fg: '#FFFFFF', accent: '#E2483D', muted: '#CDE5DC', soft: '#FFF7EA' },
  fonts: { head: { font: 'righteous', weight: 400, lh: 1 }, body: { font: 'jost', weight: 600, lh: 1.2 } },
  content: { headline: 'Lunch is ready', details: ['Tomato soup and toast|$7', 'Chicken pie, one slice|$9', 'Big green salad|$8'], subline: 'From 11 until the pots are empty' },
  layout(B, C, K) {
    B.setBg(C.bg); const n = 8, w = B.W / n, ah = B.H * .15, r = w / 2;
    for (let i = 0; i < n; i++) { const c = i % 2 ? C.soft : C.accent, x = w * i; shape(B, `M${x} 0L${x + w} 0L${x + w} ${ah}C${x + w} ${ah + r * 1.34} ${x} ${ah + r * 1.34} ${x} ${ah}Z`, c, { name: 'Awning stripe', shadow: { x: 0, y: B.u(10), blur: B.u(16), color: '#00000033' } }); }
    B.rect(0, 0, B.W, B.u(70), alpha('#000000', .16), { name: 'Awning shade' });
    const ty = ah + r + B.u(80); const h = B.stack({ x: B.x0, y: ty, w: B.cw, h: B.u(250) }, [{ t: K.headline, role: 'head', size: 134, fill: C.soft, maxLines: 1 }, { t: K.subline, size: 48, fill: C.muted, mt: 16, maxLines: 1 }], { grow: 1.05 });
    const y0 = Math.max(h.bottom, ty) + B.u(56), rh = (B.y1 - y0) / 3;
    K.details.slice(0, 3).forEach((s, i) => { const [a, p] = cut(s), y = y0 + rh * i; B.rect(B.x0, y, B.cw, B.u(4), alpha('#FFFFFF', .35), { name: 'Rule', bleed: false }); B.stack({ x: B.x0, y: y + B.u(10), w: B.cw * .68, h: rh - B.u(20) }, [{ t: a, size: 60, fill: '#FFFFFF', maxLines: 2, lh: 1.1 }], { valign: 'middle', grow: 1 }); B.stack({ x: B.x0 + B.cw * .7, y: y + B.u(10), w: B.cw * .3, h: rh - B.u(20) }, [{ t: p, role: 'head', size: 92, fill: '#FFC94A', maxLines: 1 }], { valign: 'middle', align: 'right', grow: 1 }); });
    B.rect(0, B.H * .86, B.W, B.H * .14, C.accent, { name: 'Counter' }); B.rect(0, B.H * .86, B.W, B.u(22), C.soft, { name: 'Counter edge' });
  },
});

// ---------------------------------------------------------------- FITNESS
T({
  id: 'rep-ladder', name: 'Rep Ladder', cat: 'fitness', tags: ['workout', 'reps', 'exercise', 'gym', 'trainer', 'routine'],
  colors: { bg: '#EAF0F6', fg: '#101F3C', accent: '#0B5FFF', muted: '#3E4F70', soft: '#FFFFFF' },
  fonts: { head: { font: 'big-shoulders-display', weight: 900, lh: .95, ls: -5 }, body: { font: 'red-hat-display', weight: 700, lh: 1.2 } },
  content: { headline: 'No gear needed', details: ['10|Squats', '20|Lunges', '30|Mountain climbers', '40|Seconds of plank'], subline: 'Three rounds. Rest one minute between them.' },
  layout(B, C, K) {
    B.setBg(C.bg); const hd = B.stack({ x: B.x0, y: B.y0, w: B.cw, h: B.u(210) }, [{ t: K.headline, role: 'head', size: 140, fill: C.fg, maxLines: 1 }], { grow: 1.1 });
    const y0 = hd.bottom + B.u(36), y1 = B.y1 - B.u(110), n = Math.min(4, K.details.length), rh = (y1 - y0) / n, cols = ['#7FB2FF', '#3D86FF', '#0B5FFF', '#0A3FA8'];
    K.details.slice(0, 4).forEach((s, i) => { const [a, b] = cut(s), y = y0 + rh * i, w = B.W * (.55 + .15 * i), ink = i < 1 ? C.fg : '#FFFFFF'; B.rect(0, y, w, rh - B.u(12), i === 1 ? '#2A6FE8' : cols[i], { name: 'Bar', bleed: false });
      B.stack({ x: B.x0, y, w: B.u(200), h: rh - B.u(12) }, [{ t: a, role: 'head', size: 190, fill: ink, maxLines: 1 }], { valign: 'middle', grow: 1 }); B.stack({ x: B.x0 + B.u(205), y, w: w - B.x0 - B.u(225), h: rh - B.u(12) }, [{ t: b, size: 52, fill: ink, maxLines: 2, lh: 1.05 }], { valign: 'middle', grow: 1 }); });
    B.stack({ x: B.x0, y: y1 + B.u(12), w: B.cw, h: B.y1 - y1 }, [{ t: K.subline, size: 42, fill: C.fg, maxLines: 1 }], { valign: 'middle', grow: 1 });
  },
});

// ---------------------------------------------------------------- QUOTE
T({
  id: 'striped-sun', name: 'Striped Sun', cat: 'quote', tags: ['quote', 'sunset', 'retro', 'motivation', 'calm'],
  colors: { bg: '#12454F', fg: '#FFF3D9', accent: '#FFB52E', muted: '#FFF3D9', soft: '#F2603C' },
  fonts: { head: { font: 'righteous', weight: 400, lh: 1.05 }, body: { font: 'outfit', weight: 500, lh: 1.25 } },
  content: { headline: 'Rest is part of the work', subline: 'Shop closed Monday. Back Tuesday at nine.' },
  layout(B, C, K) {
    B.setBg(C.bg); const cx = B.W / 2, R = B.u(430), cy = B.H * .42, cols = ['#FFC93C', '#FFB52E', '#FF9A2E', '#FB7D35', '#F2603C', '#DF4A3E', '#C93B45'];
    let y = -R; cols.forEach((c, i) => { const h = (R * 2) / 7 * (i < 1 ? 2 : 1.12 - i * .11), g = B.u(10 + i * 3.5), a = y, b = Math.min(R, y + h); if (b - a < 4) return; const f = v => Math.sqrt(Math.max(0, R * R - v * v)), N = 22, q = Math.asin(a / R), z = Math.asin(b / R), pts = []; for (let k = 0; k <= N; k++) { const v = R * Math.sin(q + (z - q) * k / N); pts.push([cx + f(v), cy + v]); } for (let k = N; k >= 0; k--) { const v = R * Math.sin(q + (z - q) * k / N); pts.push([cx - f(v), cy + v]); } poly(B, pts, c, { name: 'Sun stripe' }); y = b + g; });
    const wy = B.H * .6; [['#1C5E68', 0], ['#0C333B', 46]].forEach(([c, o], i) => { let d = `M0 ${wy + B.u(o)}`; for (let k = 0; k < 6; k++) d += `Q${B.W / 6 * (k + .5)} ${wy + B.u(o) + (k % 2 === i ? -1 : 1) * B.u(34)} ${B.W / 6 * (k + 1)} ${wy + B.u(o)}`; shape(B, d + `L${B.W} ${B.H}L0 ${B.H}Z`, c, { name: 'Water' }); });
    const ty = wy + B.u(110); B.stack({ x: B.x0, y: ty, w: B.cw, h: B.y1 - ty }, [{ t: K.headline, role: 'head', size: 96, fill: C.fg, maxLines: 2 }, { t: K.subline, size: 44, fill: '#FFD9A0', mt: 22, maxLines: 1 }], { align: 'center', valign: 'middle', grow: 1.05 });
  },
});

// ---------------------------------------------------------------- REAL ESTATE
T({
  id: 'front-door', name: 'Front Door', cat: 'realestate', tags: ['open house', 'realtor', 'home', 'door', 'viewing'],
  colors: { bg: '#F3D27A', fg: '#17382C', accent: '#17382C', muted: '#17382C', soft: '#FFFFFF' },
  fonts: { head: { font: 'dm-serif-display', weight: 400, ls: -10, lh: 1 }, body: { font: 'jost', weight: 600, lh: 1.2 } },
  content: { headline: 'Open house', details: ['Sunday, 1 to 4pm', '27 Maple Street'], subline: 'Shoes off, coffee on', tag: '27' },
  layout(B, C, K) {
    B.setBg(C.bg); const top = B.H * .3, dw = B.u(400), dh = B.H * .37, dx = (B.W - dw) / 2, gy = top + dh, r = dw / 2;
    for (let i = 0; i < 22; i++) B.rect(0, B.H / 22 * i, B.W, B.u(3), alpha('#B98A1E', .35), { name: 'Siding' });
    B.stack({ x: B.x0, y: B.y0, w: B.cw, h: top - B.y0 - B.u(40) }, [{ t: K.headline, role: 'head', size: 190, fill: C.fg, maxLines: 1 }], { align: 'center', valign: 'middle', grow: 1.2 });
    const arch = (p, c, n) => shape(B, `M${dx - p} ${gy}L${dx - p} ${top + r}C${dx - p} ${top + r - (r + p) * 1.333} ${dx + dw + p} ${top + r - (r + p) * 1.333} ${dx + dw + p} ${top + r}L${dx + dw + p} ${gy}Z`, c, { name: n }); arch(B.u(42), '#FFFFFF', 'Door frame'); arch(0, '#17614A', 'Door');
    shape(B, `M${dx + B.u(50)} ${top + r}C${dx + B.u(50)} ${top + r - (r - B.u(50)) * 1.333} ${dx + dw - B.u(50)} ${top + r - (r - B.u(50)) * 1.333} ${dx + dw - B.u(50)} ${top + r}Z`, '#CFE8F2', { name: 'Fanlight' }); [-1, 0, 1].forEach(k => seg(B, B.W / 2, top + r, B.W / 2 + k * r * .56, top + r - r * (k ? .56 : .76), '#17614A', B.u(10), { name: 'Glazing bar' }));
    const pw = dw * .36, ph = dh * .24; [[0, 0], [1, 0], [0, 1], [1, 1]].forEach(([a, b]) => B.rect(dx + B.u(46) + a * (dw - B.u(92) - pw), top + r + B.u(130) + b * (ph + B.u(34)), pw, ph, null, { name: 'Panel', bleed: false, radius: B.u(4), stroke: { color: '#0F4634', w: B.u(8) } }));
    B.txt(K.tag, dx + dw * .3, top + r + B.u(34), dw * .4, { role: 'head', size: B.u(78), fill: '#F3D27A', align: 'center', maxLines: 1 }); B.ellipse(dx + dw - B.u(62), top + dh * .72, B.u(36), B.u(36), '#F3D27A', { name: 'Door knob' });
    [[dx - B.u(250), 0], [dx + dw + B.u(76), 1]].forEach(([x]) => { const bx = x + B.u(87); for (let k = -3; k <= 3; k++) seg(B, bx, gy - B.u(120), bx + k * B.u(34), gy - B.u(330) + Math.abs(k) * B.u(34), '#2F7D4F', B.u(20), { name: 'Leaf', radius: B.u(10) }); poly(B, [[bx - B.u(76), gy - B.u(140)], [bx + B.u(76), gy - B.u(140)], [bx + B.u(54), gy], [bx - B.u(54), gy]], '#C4502E', { name: 'Pot' }); });
    B.rect(0, gy, B.W, B.H - gy, C.accent, { name: 'Step' }); B.rect(0, gy, B.W, B.u(16), '#0E261D', { name: 'Step edge' });
    B.rect(dx - B.u(20), gy + B.u(16), dw + B.u(40), B.u(34), '#C4502E', { name: 'Doormat', bleed: false });
    B.stack({ x: B.x0, y: gy + B.u(70), w: B.cw, h: B.H * .8 - gy - B.u(70) }, [{ t: K.details[0] || '', role: 'head', size: 78, fill: '#FFFFFF', maxLines: 1 }, { t: [K.details[1], K.subline].filter(Boolean).join('. '), size: 44, fill: '#F3D27A', mt: 14, maxLines: 1 }], { align: 'center', valign: 'middle', grow: 1 });
  },
});

// ---------------------------------------------------------------- BOOKING
T({
  id: 'open-slots', name: 'Open Slots', cat: 'beauty', tags: ['booking', 'appointments', 'salon', 'availability', 'this week', 'schedule'],
  colors: { bg: '#DCD3F0', fg: '#2B1A47', accent: '#E0432B', muted: '#5A4A78', soft: '#FFFFFF' },
  fonts: { head: { font: 'gilda-display', weight: 400, ls: -15, lh: 1.02 }, body: { font: 'figtree', weight: 600, lh: 1.2 } },
  content: { headline: 'Three chairs left this week', details: ['Tuesday|2:00pm', 'Wednesday|taken', 'Thursday|4:30pm', 'Friday|1:15pm'], subline: 'Send a message to book yours' },
  layout(B, C, K) {
    B.setBg(C.bg); const hd = B.stack({ x: B.x0, y: B.y0, w: B.cw, h: B.u(300) }, [{ t: K.headline, role: 'head', size: 124, fill: C.fg, maxLines: 2 }], { grow: 1.1 });
    const y0 = hd.bottom + B.u(60), fh = B.u(130), rh = (B.y1 - fh - y0) / 4;
    K.details.slice(0, 4).forEach((s, i) => { const [a, b] = cut(s), y = y0 + rh * i, off = /taken|full|closed/i.test(b || ''), h = rh - B.u(22); B.rect(B.x0, y, B.cw, h, off ? null : '#FFFFFF', { name: 'Slot', bleed: false, radius: h / 2, stroke: off ? { color: '#8F7FB0', w: B.u(4), dash: [B.u(14), B.u(12)] } : null });
      B.stack({ x: B.x0 + h * .5, y, w: B.cw * .5, h }, [{ t: a, size: 56, fill: off ? C.muted : C.fg, maxLines: 1 }], { valign: 'middle', grow: 1 }); B.stack({ x: B.x0 + B.cw * .55, y, w: B.cw * .45 - h * .5, h }, [{ t: off ? b[0].toUpperCase() + b.slice(1) : b, role: 'head', size: 66, fill: off ? C.muted : '#B52D18', maxLines: 1 }], { valign: 'middle', align: 'right', grow: 1 }); });
    B.stack({ x: B.x0, y: B.y1 - fh, w: B.cw, h: fh }, [{ t: K.subline, size: 50, fill: C.fg, maxLines: 1 }], { valign: 'middle', align: 'center', grow: 1 });
    const cw = B.u(150); for (let i = 0; i < 8; i++) { B.ellipse(B.W / 7 * i - cw / 2, -cw * .5 + B.u(20), cw, cw, C.accent, { name: 'Scallop' }); B.ellipse(B.W / 7 * i - cw / 2, B.H - cw * .5 - B.u(20), cw, cw, C.accent, { name: 'Scallop' }); }
  },
});

// ---------------------------------------------------------------- TRAVEL
T({
  id: 'three-stops', name: 'Three Stops', cat: 'travel', tags: ['map', 'route', 'city guide', 'itinerary', 'walk', 'places'],
  colors: { bg: '#E9E4D4', fg: '#1D2B3A', accent: '#D62F2F', muted: '#4A5666', soft: '#A9D3E3' },
  fonts: { head: { font: 'baloo-2', weight: 800, ls: -15, lh: 1 }, body: { font: 'baloo-2', weight: 700, lh: 1.15 } },
  content: { headline: 'Three stops before lunch', details: ['Bakery on the hill', 'The old ferry steps', 'Market, gate four'], subline: 'About 40 minutes on foot' },
  layout(B, C, K) {
    B.setBg('#DDE8CC'); const W = B.W, H = B.H, u = v => B.u(v);
    shape(B, `M${W} ${H * .3}C${W * .7} ${H * .38} ${W * .86} ${H * .5} ${W * .55} ${H * .56}C${W * .25} ${H * .62} ${W * .3} ${H * .74} 0 ${H * .8}L0 ${H * .92}C${W * .4} ${H * .86} ${W * .42} ${H * .7} ${W * .7} ${H * .64}C${W * .95} ${H * .58} ${W * .9} ${H * .46} ${W} ${H * .42}Z`, C.soft, { name: 'River' });
    [[-.1, .42, 1.1, .3], [-.1, .62, .7, .28], [.15, -.05, .4, 1.05], [.55, .25, 1.1, .98], [-.1, .97, 1.1, .74]].forEach(p => seg(B, W * p[0], H * p[1], W * p[2], H * p[3], '#FFFFFF', u(26), { name: 'Road' }));
    [[.62, .82, .2, .06], [.05, .5, .14, .05], [.78, .72, .16, .05], [.44, .36, .12, .04]].forEach(p => B.rect(W * p[0], H * p[1], W * p[2], H * p[3], '#B7D59A', { name: 'Park', bleed: false, radius: u(24), rot: -12 }));
    B.rect(0, 0, W, B.y0 + u(270), C.fg, { name: 'Header' }); B.stack({ x: B.x0, y: B.y0, w: B.cw, h: u(236) }, [{ t: K.headline, role: 'head', size: 104, fill: '#FFFFFF', maxLines: 2 }], { valign: 'middle', grow: 1.05 });
    const P = [[.2, .39], [.62, .51], [.3, .64]]; for (let i = 0; i < 2; i++) { const a = P[i], b = P[i + 1], n = 11; for (let k = 1; k < n; k++) { const t = k / n, bend = Math.sin(t * Math.PI) * u(60) * (i ? 1 : -1); B.ellipse(W * (a[0] + (b[0] - a[0]) * t) + bend - u(9), H * (a[1] + (b[1] - a[1]) * t) - u(9), u(18), u(18), C.accent, { name: 'Route dot' }); } }
    P.forEach(([fx, fy], i) => { const x = W * fx, y = H * fy, r = u(58); shape(B, `M${x} ${y + r * 1.75}C${x - r * .5} ${y + r * .9} ${x - r * 1.15} ${y + r * .4} ${x - r * 1.15} ${y - r * .1}C${x - r * 1.15} ${y - r * 1.6} ${x + r * 1.15} ${y - r * 1.6} ${x + r * 1.15} ${y - r * .1}C${x + r * 1.15} ${y + r * .4} ${x + r * .5} ${y + r * .9} ${x} ${y + r * 1.75}Z`, C.accent, { name: 'Pin', shadow: { x: 0, y: u(8), blur: u(14), color: '#00000040' } });
      B.txt(String(i + 1), x - r, y - r * .92, r * 2, { role: 'head', size: u(74), fill: '#FFFFFF', align: 'center', maxLines: 1, lh: 1.1 });
      const lw = u(i === 1 ? 470 : 450), lx = i === 1 ? x - lw - r * 1.4 : x + r * 1.4; B.rect(lx, y - u(62), lw, u(104), '#FFFFFF', { name: 'Label', bleed: false, radius: u(12), shadow: { x: 0, y: u(6), blur: u(14), color: '#00000030' } }); B.stack({ x: lx + u(24), y: y - u(58), w: lw - u(48), h: u(98) }, [{ t: K.details[i] || '', size: 48, fill: C.fg, maxLines: 1, lh: 1.1 }], { valign: 'middle', grow: 1 }); });
    B.rect(B.x0, B.H * .81 - u(112), u(560), u(92), C.fg, { name: 'Note', bleed: false, radius: u(46) }); B.stack({ x: B.x0 + u(36), y: B.H * .81 - u(112), w: u(490), h: u(92) }, [{ t: K.subline, size: 42, fill: '#FFFFFF', maxLines: 1, lh: 1.1 }], { valign: 'middle', grow: 1 });
  },
});

// ---------------------------------------------------------------- MEDIA
T({
  id: 'side-a', name: 'Side A', cat: 'media', tags: ['podcast', 'episode', 'cassette', 'music', 'mixtape', 'audio'],
  colors: { bg: '#2FA39A', fg: '#13201F', accent: '#F4C63D', muted: '#13201F', soft: '#FFF8E7' },
  fonts: { head: { font: 'archivo-black', weight: 400, ls: -25, lh: 1 }, body: { font: 'work-sans', weight: 700, lh: 1.2 } },
  content: { headline: 'How to name your first product', subline: 'Small Talk, episode 9. 41 minutes.', tag: 'New today' },
  layout(B, C, K) {
    B.setBg(C.bg); const w = B.u(900), h = B.u(570), x = (B.W - w) / 2, y = B.y0 + B.u(20), u = v => B.u(v), e0 = B.els.length;
    B.rect(x, y, w, h, '#1C2B2A', { name: 'Cassette', bleed: false, radius: u(34), shadow: { x: 0, y: u(24), blur: u(44), color: '#00000050' } }); B.rect(x + u(44), y + u(44), w - u(88), u(350), C.soft, { name: 'Label', bleed: false, radius: u(16) });
    ['#E2483D', '#F08A2C', '#F4C63D'].forEach((c, i) => B.rect(x + u(44), y + u(250 + i * 34), w - u(88), u(34), c, { name: 'Label stripe', bleed: false }));
    B.txt(K.tag, x + u(80), y + u(66), w - u(160), { font: 'permanent-marker', weight: 400, size: u(80), fill: '#13201F', maxLines: 1, lh: 1.1 });
    B.rect(x + w * .23, y + u(184), w * .54, u(170), '#1C2B2A', { name: 'Window', bleed: false, radius: u(85) });
    [.325, .675].forEach(f => { const cx = x + w * f, cy = y + u(269), r = u(62); B.ellipse(cx - r, cy - r, r * 2, r * 2, '#FFFFFF', { name: 'Reel' }); B.ellipse(cx - r * .55, cy - r * .55, r * 1.1, r * 1.1, '#1C2B2A', { name: 'Hub' }); for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; B.rect(cx + Math.cos(a) * r * .62 - u(8), cy + Math.sin(a) * r * .62 - u(12), u(16), u(24), '#1C2B2A', { name: 'Tooth', bleed: false, rot: k * 60 + 90 }); } });
    poly(B, [[x + w * .2, y + h], [x + w * .25, y + h - u(118)], [x + w * .75, y + h - u(118)], [x + w * .8, y + h]], '#2C403E', { name: 'Base' }); [.3, .42, .58, .7].forEach(f => B.ellipse(x + w * f - u(15), y + h - u(68), u(30), u(30), C.bg, { name: 'Hole' }));
    B.rotateAbout(B.els.slice(e0), B.W / 2, y + h / 2, -4);
    const ty = y + h + u(90); B.stack({ x: B.x0, y: ty, w: B.cw, h: B.y1 - ty }, [{ t: K.headline, role: 'head', size: 116, fill: C.fg, maxLines: 3 }, { t: K.subline, size: 48, fill: C.fg, mt: 34, maxLines: 2 }], { valign: 'middle', grow: 1.1 });
  },
});

T({
  id: 'out-now-tower', name: 'Out Now Tower', cat: 'media', tags: ['release', 'music', 'single', 'book', 'launch', 'cover art'],
  colors: { bg: '#FF6B4A', fg: '#22083A', accent: '#22083A', muted: '#22083A', soft: '#FFD9CC' },
  fonts: { head: { font: 'unbounded', weight: 800, ls: -50, lh: 1 }, body: { font: 'unbounded', weight: 500, lh: 1.3, ls: -15 } },
  content: { headline: 'Slow Weather', subline: 'New single by Marlowe Quay', tag: 'Out now' },
  layout(B, C, K) {
    B.setBg(C.bg); const col = B.W * .33; B.rect(0, 0, col, B.H, C.accent, { name: 'Column' });
    const e = B.vtxt(K.tag, col / 2, (B.y0 + B.y1) / 2, B.ch * .97, { role: 'head', size: B.u(240), fill: C.bg, align: 'center', lh: 1, name: 'Tower word', maxLines: 1 }); e.h = Math.round(e.size); e.y = Math.round((B.y0 + B.y1) / 2 - e.h / 2);
    const x = col + B.u(56), w = B.W - x - B.u(56); B.photo(x, B.y0, w, w * 1.05, { c1: '#9ED8D2', c2: '#1E7F86', ink: '#FFFFFF', bleed: false }); const ty = B.y0 + w * 1.05 + B.u(56);
    B.stack({ x, y: ty, w, h: B.y1 - ty }, [{ t: K.headline, role: 'head', size: 100, fill: C.fg, maxLines: 2 }, { t: K.subline, size: 44, fill: C.fg, mt: 30, maxLines: 3 }], { valign: 'top', grow: 1.05 });
    [0, 1, 2].forEach(i => B.rect(x, B.y1 - B.u(26) + i * B.u(34) - B.u(70), w * (1 - i * .28), B.u(14), C.fg, { name: 'Bar', bleed: false }));
  },
});

// ---------------------------------------------------------------- GIVEAWAY
T({
  id: 'scratch-to-see', name: 'Scratch to See', cat: 'giveaway', tags: ['giveaway', 'win', 'scratch card', 'prize', 'competition'],
  colors: { bg: '#0B6E99', fg: '#FFFFFF', accent: '#FFCF33', muted: '#E3F3FA', soft: '#FFFFFF' },
  fonts: { head: { font: 'bungee', weight: 400, lh: 1.02 }, body: { font: 'poppins', weight: 600, lh: 1.3 } },
  content: { headline: 'You could win', tag: 'Brunch for two', details: ['Reply with your usual order', 'Share this story'], subline: 'We pick one name on Thursday' },
  layout(B, C, K) {
    B.setBg(C.bg); B.solid('sunburst', B.W / 2 - B.H * .62, B.H * .45 - B.H * .62, B.H * 1.24, B.H * 1.24, '#0F7FAF', { name: 'Rays' });
    const cx = B.x0, cw = B.cw, cy = B.y0 + B.u(150), ch = B.u(640), u = v => B.u(v);
    B.stack({ x: B.x0, y: B.y0 - u(10), w: B.cw, h: u(140) }, [{ t: K.headline, role: 'head', size: 104, fill: C.accent, maxLines: 1 }], { align: 'center', valign: 'middle', grow: 1.1 });
    B.rect(cx, cy, cw, ch, '#FFFFFF', { name: 'Card', bleed: false, radius: u(28), shadow: { x: 0, y: u(20), blur: u(40), color: '#00000045' } }); B.rect(cx + u(40), cy + u(40), cw - u(80), ch - u(80), '#A9B4BC', { name: 'Scratch layer', bleed: false, radius: u(14) });
    const r = rnd(12); for (let i = 0; i < 26; i++) { const s = u(8); B.ellipse(cx + u(60) + r() * (cw - u(130)), cy + u(60) + r() * (ch - u(130)), s, s, '#C6CFD5', { name: 'Speck' }); }
    [[.06, .07, .88, .4, 0], [.05, .27, .9, .44, 1], [.07, .54, .86, .4, 0]].forEach(([a, b, c, d, f]) => B.solid(f ? 'brush-2' : 'brush-1', cx + cw * a, cy + ch * b, cw * c, ch * d, '#FFF4C7', { name: 'Scratched area', flipX: !!f }));
    B.stack({ x: cx + cw * .15, y: cy + ch * .16, w: cw * .7, h: ch * .68 }, [{ t: K.tag, role: 'head', size: 122, fill: '#0A3E57', maxLines: 3 }], { align: 'center', valign: 'middle', grow: 1.1 });
    const ty = cy + ch + u(56); B.stack({ x: B.x0, y: ty, w: B.cw, h: B.y1 - ty }, [...K.details.slice(0, 2).map((t, i) => ({ t, size: 48, fill: '#FFFFFF', icon: ['message-circle', 'send'][i], iconColor: C.accent, sw: 2.2, mt: i ? 20 : 0, maxLines: 1 })), { t: K.subline, size: 44, weight: 500, fill: C.muted, mt: 34, maxLines: 1 }], { valign: 'middle', grow: 1.05 });
  },
});

// ---------------------------------------------------------------- HOLIDAY
T({
  id: 'midnight-bursts', name: 'Midnight Bursts', cat: 'holiday', tags: ['new year', 'fireworks', 'thank you', 'closing dates', 'celebration'],
  colors: { bg: '#10245C', fg: '#FFFFFF', accent: '#FFC845', muted: '#D5DEFA', soft: '#FF7A6B' },
  fonts: { head: { font: 'playfair-display', weight: 800, ls: -15, lh: 1 }, body: { font: 'figtree', weight: 600, lh: 1.3 } },
  content: { headline: 'Thank you for a good year', subline: 'We are back in the shop on January 5' },
  layout(B, C, K) {
    B.setBg(C.bg); const u = v => B.u(v), burst = (x, y, R, n, c, w, off = 0) => { for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + off, r0 = R * (i % 2 ? .34 : .22), r1 = R * (i % 2 ? .74 : 1); seg(B, x + Math.cos(a) * r0, y + Math.sin(a) * r0, x + Math.cos(a) * r1, y + Math.sin(a) * r1, c, w, { name: 'Spark', radius: w / 2 }); B.ellipse(x + Math.cos(a) * (r1 + w * 2.4) - w, y + Math.sin(a) * (r1 + w * 2.4) - w, w * 2, w * 2, c, { name: 'Spark tip' }); } };
    burst(B.W * .62, B.H * .27, u(330), 28, C.accent, u(9)); burst(B.W * .16, B.H * .15, u(190), 20, '#7FE0C3', u(7), .1); burst(B.W * .2, B.H * .42, u(170), 18, C.soft, u(7), .2); burst(B.W * .95, B.H * .5, u(150), 16, '#7FE0C3', u(6), .15);
    const gy = B.H * .82; [[0, .1, .05], [.1, .08, .085], [.18, .12, .04], [.3, .07, .1], [.37, .13, .06], [.5, .09, .035], [.59, .1, .09], [.69, .13, .05], [.82, .07, .11], [.89, .11, .06]].forEach(([x, w, h]) => B.rect(B.W * x, gy - B.H * h + B.H * .09, B.W * w + 1, B.H * (.1 + h), '#0A173F', { name: 'Rooftop', bleed: false })); const r = rnd(5); for (let i = 0; i < 22; i++) B.rect(B.W * r(), B.H * (.9 + r() * .08), u(12), u(18), '#FFC845', { name: 'Lit window', bleed: false, opacity: .85 });
    const ty = B.H * .54; B.stack({ x: B.x0, y: ty, w: B.cw, h: B.y1 - ty }, [{ t: K.headline, role: 'head', size: 138, fill: C.fg, maxLines: 2 }, { t: K.subline, size: 48, fill: C.muted, mt: 30, maxLines: 2 }], { valign: 'middle', grow: 1.05 });
  },
});

// ---------------------------------------------------------------- BUSINESS
T({
  id: 'tear-a-tab', name: 'Tear a Tab', cat: 'business', tags: ['hiring', 'job', 'notice', 'help wanted', 'tear off', 'team'],
  colors: { bg: '#7C3F2C', fg: '#16301F', accent: '#1E7A46', muted: '#3B5244', soft: '#F7FBEF' },
  fonts: { head: { font: 'passion-one', weight: 700, lh: .92 }, body: { font: 'work-sans', weight: 600, lh: 1.25 } },
  content: { headline: 'Florist\'s helper wanted', details: ['Tuesday to Saturday, 7am start', 'No experience, steady hands', '$19 an hour and leftover peonies'], cta: 'jobs@example.com' },
  layout(B, C, K) {
    B.setBg(C.bg); { let d = ''; const rows = 20, bh = B.H / rows, bw = B.W / 4, g = B.u(5), box = (x, y, w, h) => { d += `M${x.toFixed(1)} ${y.toFixed(1)}L${(x + w).toFixed(1)} ${y.toFixed(1)}L${(x + w).toFixed(1)} ${(y + h).toFixed(1)}L${x.toFixed(1)} ${(y + h).toFixed(1)}Z`; }; for (let r = 0; r <= rows; r++) box(0, bh * r - (r === rows ? g : 0), B.W, g); for (let r = 0; r < rows; r++) for (let c = 0; c < 5; c++) { const x = bw * (c + (r % 2 ? .5 : 0)); if (x < B.W - g) box(x, bh * r, g, bh); } shape(B, d, '#5E2D1F', { name: 'Mortar' }); }
    const u = v => B.u(v), px = u(100), pw = B.W - u(200), py = B.H * .125, tabH = u(330), n = 7, pb = B.y1 - tabH + u(26), sh = { x: 0, y: u(14), blur: u(26), color: '#00000050' };
    B.rect(px, py, pw, pb - py, C.soft, { name: 'Notice', bleed: false, shadow: sh }); const tw = pw / n; for (let i = 0; i < n; i++) { if (i === 4) continue; B.rect(px + tw * i + u(3), pb - 2, tw - u(6), tabH, C.soft, { name: 'Tab', bleed: false, rot: [0, 1, -1, 0, 0, -2, 1][i] }); B.vtxt(K.cta, px + tw * (i + .5), pb + tabH / 2, tabH - u(20), { size: u(35), fill: C.accent, align: 'center', maxLines: 1, name: 'Tab text', weight: 700 }); }
    poly(B, [[px + tw * 4 + u(4), pb - 2], [px + tw * 5 - u(4), pb - 2], [px + tw * 5 - u(4), pb + u(16)], [px + tw * 4.7, pb + u(6)], [px + tw * 4.45, pb + u(24)], [px + tw * 4.2, pb + u(8)], [px + tw * 4 + u(4), pb + u(20)]], C.soft, { name: 'Torn edge' });
    B.ellipse(B.W / 2 - u(26), py + u(24), u(52), u(52), '#D7332B', { name: 'Pin', shadow: { x: u(4), y: u(8), blur: u(10), color: '#00000060' } });
    const ty = B.y0 + u(10); B.stack({ x: px + u(56), y: ty, w: pw - u(112), h: pb - ty - u(36) }, [{ t: K.headline, role: 'head', size: 196, fill: C.accent, maxLines: 3 }, ...K.details.map((t, i) => ({ t, size: 48, fill: C.fg, mt: i ? 18 : 40, maxLines: 2 }))], { valign: 'middle', grow: 1.1 });
  },
});

T({
  id: 'back-at-nine', name: 'Back at Nine', cat: 'business', tags: ['closed', 'notice', 'minimal', 'hours', 'type', 'announcement'],
  colors: { bg: '#F7F7F5', fg: '#12355B', accent: '#12355B', muted: '#12355B', soft: '#F6A6B2' },
  fonts: { head: { font: 'bebas-neue', weight: 400, lh: .9 }, body: { font: 'space-grotesk', weight: 600, lh: 1.25 } },
  content: { headline: 'Closed|today,|open|again|at nine', subline: 'The oven needs a day off. So do we.' },
  layout(B, C, K) {
    B.setBg(C.soft); const L = cut(K.headline), y0 = B.y0, y1 = B.y1 - B.u(130), rh = (y1 - y0) / L.length;
    L.forEach((t, i) => { const w = B.cw; big(B, { x: B.x0, y: y0 + rh * i, w, h: rh }, t, { fill: C.fg, align: i % 2 ? 'right' : 'left', grow: 3, lh: .9 }); });
    B.rect(B.x0, y1 + B.u(26), B.cw, B.u(8), C.fg, { name: 'Rule', bleed: false }); B.txt(K.subline, B.x0, y1 + B.u(62), B.cw, { size: B.u(48), fill: C.fg, maxLines: 1 });
  },
});

// ---------------------------------------------------------------- TESTIMONIAL
T({
  id: 'message-received', name: 'Message Received', cat: 'testimonial', tags: ['testimonial', 'review', 'chat', 'message', 'customer', 'feedback'],
  colors: { bg: '#FFE8A3', fg: '#1F1B2E', accent: '#1B6B5F', muted: '#1F1B2E', soft: '#FFFFFF' },
  fonts: { head: { font: 'fredoka', weight: 600, lh: 1.02, ls: -10 }, body: { font: 'figtree', weight: 600, lh: 1.25 } },
  content: { headline: 'In their words', details: ['How did everything arrive?', 'Paste your customer\'s message here, exactly as they wrote it.', 'Add a second line if they sent one.'], subline: 'First name, shared with permission' },
  layout(B, C, K) {
    B.setBg(C.bg); const u = v => B.u(v), hd = B.stack({ x: B.x0, y: B.y0, w: B.cw, h: u(170) }, [{ t: K.headline, role: 'head', size: 124, fill: C.fg, maxLines: 1 }], { grow: 1.05 });
    const y0 = hd.bottom + u(50), H = B.y1 - u(120) - y0, hs = [.19, .47, .24], bub = (x, y, w, h, bg, ink, t, right, sz) => { const r = u(54); B.rect(x, y, w, h, bg, { name: 'Bubble', bleed: false, radius: r }); const tx = right ? x + w - u(70) : x + u(70), d = right ? 1 : -1; shape(B, `M${tx} ${y + h - u(60)}Q${tx + d * u(30)} ${y + h} ${tx + d * u(94)} ${y + h + u(14)}Q${tx} ${y + h + u(26)} ${tx - d * u(60)} ${y + h - u(10)}Z`, bg, { name: 'Bubble tail' }); B.stack({ x: x + u(50), y: y + u(26), w: w - u(100), h: h - u(52) }, [{ t, size: sz, fill: ink, maxLines: 6 }], { valign: 'middle', grow: 1.05 }); };
    let y = y0; const g = H * .05; bub(B.W - B.x0 - u(660), y, u(660), H * hs[0], C.accent, '#FFFFFF', K.details[0] || '', true, 48); y += H * hs[0] + g; bub(B.x0, y, u(800), H * hs[1], '#FFFFFF', C.fg, K.details[1] || '', false, 70); y += H * hs[1] + g; bub(B.x0, y, u(640), H * hs[2], '#FFFFFF', C.fg, K.details[2] || '', false, 52);
    const ay = B.y1 - u(76); B.photo(B.x0, ay - u(10), u(96), u(96), { mask: 'circle', c1: '#F3A98F', c2: '#C2553B', ink: '#FFFFFF', bleed: false }); B.txt(K.subline, B.x0 + u(124), ay + u(12), B.cw - u(124), { size: u(42), fill: C.fg, maxLines: 1 });
  },
});

export const STORY_TEMPLATES = D;
