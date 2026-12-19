// Design Studio: flyer templates. Every template is built with the layout kit in pages-print.js, so it re-flows to any page size
// (Letter, A4, A5, DL, square post, story, custom) in portrait, square and landscape.
// Sample copy is fictional (no real businesses); every text, QR address and photo slot is editable in the editor.
import { defineTemplate, mix, alpha, onColor, chips, chipsH, features, cards } from './pages-print.js';

export const FLYER_CATS = [
  { id: 'event', label: 'Event' },
  { id: 'sale', label: 'Sale' },
  { id: 'restaurant', label: 'Restaurant and food' },
  { id: 'realestate', label: 'Real estate' },
  { id: 'fitness', label: 'Fitness and wellness' },
  { id: 'beauty', label: 'Beauty and salon' },
  { id: 'church', label: 'Church and community' },
  { id: 'school', label: 'School and class' },
  { id: 'hiring', label: 'Hiring' },
  { id: 'launch', label: 'Product launch' },
  { id: 'music', label: 'Music and party' },
  { id: 'business', label: 'Business promo' },
  { id: 'minimal', label: 'Minimal typographic' },
];


const D = [];
const T = def => D.push(defineTemplate(def, 'flyer'));

// ---------------------------------------------------------------- EVENT
T({
  id: 'harvest-moon-market', name: 'Harvest Moon Market', cat: 'event', tags: ['market', 'farmers', 'seasonal', 'outdoor', 'community'],
  page: 'letter', pal: 'sand-olive', pair: 'bloom',
  content: { headline: 'Harvest Moon Market', subline: 'Seasonal produce, fresh bread, cut flowers and live folk music.', details: ['Saturday 14 June', '10am to 4pm', 'Elm Street Green, Fairview'], cta: 'Scan for the stall list' },
  layout(B, C, K) {
    B.setBg(C.bg);
    const { art, txt } = B.split(.36, { lfrac: .42 });
    const D0 = Math.min(art.w, art.h) * 1.3;
    const cx = art.x + art.w * (B.mode === 'l' ? .5 : .66), cy = art.y + art.h * (B.mode === 'l' ? .46 : .42);
    B.ring(cx - D0 * .56, cy - D0 * .56, D0 * 1.12, D0 * 1.12, C.accent, 2, { opacity: .45, name: 'Moon ring' });
    B.ellipse(cx - D0 / 2, cy - D0 / 2, D0, D0, C.accent, { name: 'Moon' });
    B.ellipse(cx - D0 * .4, cy - D0 * .4, D0 * .8, D0 * .8, mix(C.accent, '#ffffff', .1), { name: 'Moon inner' });
    B.icon('wheat', cx - D0 * .2, cy - D0 * .2, D0 * .4, C.bg, { sw: 1.2, name: 'Wheat' });
    const q = B.qrFoot(txt, { fg: C.fg, plate: C.soft, qrbg: C.soft, capFill: C.fg, caption: K.cta });
    B.txt('Free entry. Dogs welcome. Rain or shine.', txt.x, q.card.y + q.card.h - B.u(30), q.card.x - txt.x - B.m * .4, { size: B.u(17), fill: C.muted, maxLines: 2, name: 'Note' });
    B.stack(q.rect, [
      { t: K.headline, role: 'head', size: 92, maxLines: 3, fill: C.fg, lh: 1 },
      { t: K.subline, size: 26, fill: C.muted, mt: 22, maxLines: 4 },
      { t: K.details[0], size: 31, weight: 600, fill: C.fg, icon: 'calendar-check', mt: 34 },
      { t: K.details[1], size: 31, weight: 600, fill: C.fg, icon: 'clock', mt: 12 },
      { t: K.details[2], size: 31, weight: 600, fill: C.fg, icon: 'map-pin', mt: 12, maxLines: 2 },
    ], { gap: 12, spread: true, spreadMax: 1.5 });
  },
});

T({
  id: 'midsummer-garden-gala', name: 'Midsummer Garden Gala', cat: 'event', tags: ['gala', 'formal', 'charity', 'dinner', 'invitation'],
  page: 'letter', pal: 'emerald', pair: 'maison',
  fonts: { head: { weight: 400 }, script: { font: 'cormorant-garamond', weight: 400, italic: true, ls: 0, upper: false } },
  content: { headline: 'Midsummer Garden Gala', subline: 'An evening of dinner, dancing and a silent auction in aid of the community greenhouse.', details: ['Friday 20 June, 7 pm', 'Lakeside Pavilion, Fairview', 'Black tie optional'], cta: 'Scan to RSVP', kicker: 'The Fairview Garden Trust invites you to' },
  layout(B, C, K) {
    B.setBg(C.bg);
    const i1 = B.m * .5, i2 = B.m * .5 + B.u(9);
    B.rect(i1, i1, B.W - i1 * 2, B.H - i1 * 2, null, { stroke: { color: C.accent, w: 2 }, bleed: false, name: 'Frame' });
    B.rect(i2, i2, B.W - i2 * 2, B.H - i2 * 2, null, { stroke: { color: alpha(C.accent, .5), w: 1 }, bleed: false, name: 'Inner frame' });
    const cs = B.u(64), co = i2 + B.u(6);
    [[co, co, false, false], [B.W - co - cs, co, true, false], [co, B.H - co - cs, false, true], [B.W - co - cs, B.H - co - cs, true, true]].forEach(([x, y, fx, fy]) => B.solid('corner-curl', x, y, cs, cs, C.accent, { flipX: fx, flipY: fy, name: 'Corner' }));
    const pad = B.m * 1.2;
    const rect = { x: pad, y: B.y0 + B.m * .8, w: B.W - pad * 2, h: B.y1 - B.y0 - B.m * 1.1 };
    const q = B.qrFoot(rect, { side: 'center', size: B.u(96), fg: C.bg, plate: C.fg, qrbg: C.fg, capFill: C.bg, caption: K.cta });
    B.stack(q.rect, [
      { t: K.kicker, role: 'script', size: 25, fill: C.muted, maxLines: 2 },
      { t: K.headline, role: 'head', size: 78, fill: C.fg, maxLines: 3, mt: 22 },
      { h: 26, mt: 22, draw: g => B.solid('div-diamond', g.x + g.w / 2 - g.h * 4.4, g.y, g.h * 8.8, g.h, C.accent, { name: 'Divider' }) },
      { t: K.subline, size: 22, fill: C.fg, maxLines: 4, mt: 22, w: .86, ax: 'center' },
      { t: K.details[0], role: 'head', size: 31, fill: C.accent, mt: 28, weight: 500 },
      { t: K.details[1], size: 22, fill: C.fg, mt: 8, upper: true, ls: 120 },
      { t: K.details[2], size: 19, fill: C.muted, mt: 6, upper: true, ls: 140 },
    ], { align: 'center', valign: 'middle', gap: 12, spread: true, spreadMax: 1.6 });
  },
});

// ---------------------------------------------------------------- SALE
T({
  id: 'summer-clearance-red', name: 'Summer Clearance', cat: 'sale', tags: ['sale', 'discount', 'clearance', 'retail', 'bold'],
  page: 'letter', pal: 'signal', pair: 'impact',
  content: { headline: '40%', subline: 'Off everything in store', details: ['Thursday to Sunday, 5 to 8 July', 'Every department, red tags only', 'Harbor & Pine Home Store, 22 Quay Street'], cta: 'Scan for the sale list', kicker: 'Summer Clearance' },
  layout(B, C, K) {
    B.setBg(C.bg);
    const { art, txt } = B.split(.56, { lfrac: .54 });
    B.rect(art.x, art.y, art.w, art.h, C.accent, { name: 'Sale panel' });
    B.stack({ x: art.x + B.m, y: art.y + B.y0, w: art.w - B.m * 2, h: art.h - B.y0 - B.m }, [
      { t: K.kicker, role: 'body', weight: 700, size: 30, fill: '#ffffff', upper: true, ls: 160, maxLines: 1 },
      { t: K.headline, role: 'head', size: 380, fill: '#ffffff', maxLines: 1, lh: .95, mt: 6, ls: -10 },
      { t: K.subline, role: 'head', size: 66, fill: '#ffffff', maxLines: 2, mt: 0, upper: true },
    ], { valign: 'middle', gap: 0, spread: true, spreadMax: 1.4 });
    const q = B.qrFoot(txt, { fg: '#111111', plate: '#ffffff', stroke: true, caption: K.cta });
    B.rect(q.card.x, q.card.y, q.card.w, q.card.h, null, { stroke: { color: '#111111', w: 3 }, bleed: false, name: 'QR outline' });
    B.stack({ x: txt.x, y: q.rect.y, w: q.card.x - txt.x - B.m * .5, h: q.card.h + (q.rect.h || 0) }, [
      { t: K.details[0], size: 31, weight: 700, fill: C.fg, maxLines: 2, role: 'body' },
      { t: K.details[1], size: 23, fill: C.muted, mt: 12, maxLines: 2 },
      { t: K.details[2], size: 23, fill: C.fg, weight: 600, mt: 8, maxLines: 3 },
    ], { valign: 'middle' });
  },
});

// ---------------------------------------------------------------- RESTAURANT
T({
  id: 'ember-rye-kitchen', name: 'Ember & Rye Kitchen', cat: 'restaurant', tags: ['restaurant', 'dinner', 'menu', 'wood-fired', 'dark'],
  page: 'letter', pal: 'umber-honey', pair: 'heritage',
  content: { headline: 'Ember & Rye', subline: 'Seasonal plates cooked over oak and apple wood.', details: ['Charred leeks, hazelnut, brown butter|14', 'Rye-crust flatbread, smoked ricotta|16', 'Applewood short rib, pickled shallot|28', 'Burnt honey custard, rye crumb|11'], cta: 'Scan to book a table', foot: 'Dinner Wednesday to Sunday from 5 pm. 41 Alder Street.' },
  layout(B, C, K) {
    B.setBg(C.bg);
    const { art, txt } = B.split(.34, { lfrac: .42 });
    B.photo(art.x, art.y, art.w, art.h, { c1: mix(C.bg, C.accent, .25), c2: mix(C.bg, C.accent, .55), name: 'Photo slot' });
    B.rect(art.x, art.y + art.h - 5, art.w, 5, C.accent, { name: 'Accent bar', bleed: false });
    const q = B.qrFoot(txt, { fg: '#2E2218', plate: C.fg, qrbg: C.fg, caption: K.cta });
    B.txt(K.foot, txt.x, q.card.y + q.card.h * .25, q.card.x - txt.x - B.m * .4, { size: B.u(19), fill: C.muted, lh: 1.35, maxLines: 4, name: 'Opening hours' });
    const rows = K.details.map(d => d.split('|'));
    B.stack(q.rect, [
      { t: K.headline, role: 'head', size: 92, fill: C.fg, maxLines: 2, lh: 1 },
      { t: K.subline, size: 24, fill: C.accent, mt: 8, maxLines: 2, italic: true, role: 'body', font: 'lora' },
      ...rows.flatMap((r, i) => [{ h: 46, mt: i ? 4 : 30, draw: g => { B.txt(r[0], g.x, g.y + g.h * .06, g.w * .8, { size: g.s * 26, fill: C.fg, maxLines: 1, name: 'Dish' }); B.txt(r[1], g.x + g.w - g.s * 60, g.y + g.h * .06, g.s * 60, { size: g.s * 26, fill: C.accent, align: 'right', weight: 700, role: 'head', name: 'Price' }); B.hline(g.x, g.y + g.h, g.w, alpha(C.fg, .2), 1, { bleed: false }); } }]),
    ], { gap: 10, spread: true, spreadMax: 1.5 });
  },
});

T({
  id: 'elm-street-block-party', name: 'Block Party', cat: 'event', tags: ['party', 'neighbourhood', 'family', 'street', 'fun'],
  page: 'letter', pal: 'sunbeam', pair: 'comic',
  fonts: { head: { weight: 400, upper: true, ls: 20, lh: .98 } },
  content: { headline: 'Elm Street Block Party', subline: 'Food trucks, a bouncy castle, face painting and a street-wide picnic.', details: ['Sunday 22 June', '12 noon to 6pm', 'Elm Street between 3rd and 5th'], cta: 'Scan to volunteer', badge: ['FREE', 'FOR ALL', 'AGES'] },
  layout(B, C, K) {
    B.setBg(C.bg);
    B.pattern('confetti', 0, 0, B.W, B.H * (B.mode === 'l' ? 1 : .5), { colors: { bg: C.bg, fg: C.accent, accent: '#1A1A1A' }, opacity: .55, k: 1.1 });
    const rect = { x: B.x0, y: B.y0, w: B.cw, h: B.ch };
    const q = B.qrFoot(rect, { fg: '#1A1A1A', plate: '#ffffff', caption: K.cta });
    const bd = Math.min(B.cw * (B.mode === 'l' ? .3 : .44), q.rect.h * .5);
    const left = B.mode === 'l' ? { ...q.rect, w: q.rect.w - bd - B.m * .5 } : q.rect;
    const hl = B.stack(left, [
      { t: K.headline, role: 'head', size: 150, fill: '#1A1A1A', maxLines: 3, lh: .98 },
      { t: K.subline, size: 27, fill: '#1A1A1A', maxLines: 3, mt: 24, w: B.mode === 'l' ? 1 : .5, weight: 500 },
    ], { spread: false, grow: 1.3 });
    const bx = B.mode === 'l' ? B.x1 - bd / 2 : B.x1 - bd * .55, by = B.mode === 'l' ? B.y0 + q.rect.h * .3 : hl.bottom + bd * .06 + (B.mode === 's' ? 0 : 0);
    B.badge(bx, B.mode === 'l' ? by : Math.min(by + bd * .45, q.rect.y + q.rect.h - bd * .55), bd, [
      { t: K.badge[0], role: 'head', size: 100, fill: '#ffffff', maxLines: 1 },
      { t: K.badge[1] + ' ' + K.badge[2], role: 'head', size: 42, fill: '#ffffff', mt: 0, maxLines: 2 },
    ], { fill: C.accent, rot: 10, shape: 'burst-16' });
    const det = { x: B.x0, y: B.mode === 'l' ? hl.bottom + B.m * .3 : Math.max(hl.bottom + B.m * .5, q.card.y), w: (B.mode === 'l' ? left.w : q.card.x - B.x0 - B.m * .3), h: q.card.y + q.card.h - Math.max(hl.bottom + B.m * .5, q.card.y) };
    B.stack({ x: B.x0, y: Math.max(hl.bottom + B.m * .4, q.card.y - B.m * .2), w: q.card.x - B.x0 - B.m * .4, h: Math.max(60, q.card.y + q.card.h - Math.max(hl.bottom + B.m * .4, q.card.y - B.m * .2)) }, [
      { t: K.details[0], role: 'head', size: 44, fill: '#1A1A1A', maxLines: 1, upper: true },
      { t: K.details[1], size: 26, fill: '#1A1A1A', weight: 700, mt: 4, maxLines: 1 },
      { t: K.details[2], size: 24, fill: '#1A1A1A', mt: 4, maxLines: 2, weight: 500 },
    ], { valign: 'bottom', grow: 1.2 });
  },
});

T({
  id: 'winter-edit-private-sale', name: 'The Winter Edit', cat: 'sale', tags: ['luxury', 'private sale', 'fashion', 'gold', 'boutique'],
  page: 'letter', pal: 'midnight-gold', pair: 'atelier',
  content: { headline: '30%', subline: 'off the Winter Edit', details: ['Members private sale', 'Friday 5 to Sunday 7 December', 'Marlowe & Finch, 8 Cathedral Row'], cta: 'Scan to book your slot', kicker: 'Coats, knitwear and boots' },
  layout(B, C, K) {
    B.setBg({ type: 'radial', cx: .5, cy: .3, stops: [[0, '#25252C'], [1, '#0D0D0F']] });
    const f = B.m * .55;
    B.rect(f, f, B.W - f * 2, B.H - f * 2, null, { stroke: { color: alpha(C.accent, .75), w: 1.5 }, bleed: false, name: 'Frame' });
    const rect = { x: B.x0 + B.m * .3, y: B.y0 + B.m * .2, w: B.cw - B.m * .6, h: B.ch - B.m * .4 };
    const q = B.qrFoot(rect, { side: B.mode === 'l' ? 'right' : 'center', size: B.u(92), fg: '#0D0D0F', plate: C.fg, caption: K.cta });
    const R = B.mode === 'l' ? { ...q.rect, w: q.card.x - rect.x - B.m * .6, h: rect.h } : q.rect;
    B.stack(R, [
      { t: K.kicker, role: 'body', size: 21, fill: C.accent, upper: true, ls: 260, maxLines: 1, weight: 500 },
      { t: K.headline, role: 'head', size: 430, fill: { type: 'linear', angle: 160, stops: [[0, '#F5E3A3'], [.4, '#D4AF37'], [.75, '#9C7A1E'], [1, '#E9CF7B']] }, maxLines: 1, lh: .9, mt: 8, weight: 400 },
      { t: K.subline, role: 'head', size: 62, fill: C.fg, maxLines: 2, mt: 0, weight: 400, italic: true },
      { h: 18, mt: 26, draw: g => B.solid('div-star', g.x + g.w / 2 - g.h * 6.5, g.y, g.h * 13, g.h, C.accent, { name: 'Divider' }) },
      { t: K.details[0], size: 25, fill: C.fg, upper: true, ls: 220, weight: 600, mt: 24, maxLines: 1 },
      { t: K.details[1], size: 25, fill: C.muted, mt: 8, maxLines: 2 },
      { t: K.details[2], size: 25, fill: C.muted, mt: 4, maxLines: 2 },
    ], { align: B.mode === 'l' ? 'left' : 'center', valign: 'middle', spread: true, spreadMax: 1.5 });
  },
});

T({
  id: 'flash-sale-magenta', name: 'Flash Sale', cat: 'sale', tags: ['flash sale', 'one day', 'fashion', 'bold', 'retail'],
  page: 'letter', pal: 'magenta-pop', pair: 'marquee',
  content: { headline: 'Flash Sale', subline: '50% off selected styles', details: ['One day only, Saturday 12 July', '9am to 9pm, in store and online', 'Rosewood Lane Fashion, 17 Mill Road'], cta: 'Scan to shop online', kicker: 'Tomorrow only' },
  layout(B, C, K) {
    B.setBg(C.bg);
    const hz = B.mode === 'l';
    const rect = { x: B.x0, y: B.y0, w: B.cw, h: B.ch };
    const q = B.qrFoot(rect, { fg: '#111111', plate: '#ffffff', caption: K.cta });
    const bandH = B.H * (hz ? .3 : .17), cy = hz ? B.H * .3 : B.H * .3;
    const first = B.els.length;
    B.rect(-B.W * .1, cy - bandH / 2, B.W * 1.2, bandH, C.accent, { name: 'Banner', rot: -8, bleed: false });
    const band = { x: B.x0, y: cy - bandH / 2, w: B.cw, h: bandH };
    const t = B.stack(band, [{ t: K.headline, role: 'head', size: 190, fill: '#111111', maxLines: 1, upper: true, lh: 1 }], { align: 'center', valign: 'middle', grow: 1.2 });
    B.rotateAbout(t.rows, B.W / 2, cy, -8);
    B.txt(K.kicker, B.x0, B.y0, B.cw, { size: B.u(34), role: 'body', weight: 700, upper: true, ls: 200, fill: C.fg, maxLines: 1, fit: true, name: 'Kicker' });
    const top = cy + bandH / 2 + B.H * .06;
    B.stack({ x: B.x0, y: top, w: hz ? q.card.x - B.x0 - B.m : B.cw, h: (hz ? q.card.y + q.card.h : q.rect.y + q.rect.h) - top }, [
      { t: K.subline, role: 'head', size: 74, fill: C.fg, maxLines: 2, lh: 1.02 },
      { t: K.details[0], size: 29, weight: 700, fill: C.accent, mt: 26, maxLines: 2 },
      { t: K.details[1], size: 26, fill: C.fg, mt: 8, maxLines: 2 },
      { t: K.details[2], size: 26, fill: C.muted, mt: 8, maxLines: 2 },
    ], { valign: 'top', spread: true, spreadMax: 1.4 });
  },
});

T({
  id: 'sunday-brunch-club', name: 'Sunday Brunch Club', cat: 'restaurant', tags: ['brunch', 'cafe', 'weekend', 'script', 'warm'],
  page: 'letter', pal: 'peach-fuzz', pair: 'cafe',
  fonts: { head: { weight: 400, ls: 0, upper: false, lh: 1 } },
  content: { headline: 'Sunday Brunch Club', subline: 'Fluffy pancakes, eggs your way, fresh juice and bottomless coffee.', details: ['Every Sunday, 9am to 2pm', 'Willow & Wren Cafe, 6 Mill Lane', 'All-you-can-brunch 24'], cta: 'Scan to reserve' },
  layout(B, C, K) {
    B.setBg(C.bg);
    const { art, txt } = B.split(.46, { lfrac: .46, sfrac: .34 });
    const d = Math.min(art.w, art.h) * (B.mode === 'l' ? .82 : .86);
    const cx = art.x + art.w / 2, cy = art.y + art.h / 2 + (B.mode === 'l' ? 0 : B.m * .15);
    B.ellipse(cx - d / 2 - B.u(18), cy - d / 2 + B.u(18), d, d, C.accent, { name: 'Offset disc', opacity: .9 });
    B.photo(cx - d / 2, cy - d / 2, d, d, { mask: 'circle', name: 'Photo slot', c1: mix(C.bg, C.accent, .2), c2: mix(C.bg, C.accent, .6) });
    const q = B.qrFoot(txt, { side: 'right', fg: '#432A22', plate: '#ffffff', caption: K.cta });
    const body = { x: txt.x, y: txt.y, w: txt.w, h: q.rect.h + q.card.h + B.m * .5 };
    B.stack({ x: body.x, y: body.y, w: B.mode === 'l' ? body.w : txt.w, h: q.rect.h }, [
      { t: K.headline, role: 'head', size: 118, fill: C.accent, maxLines: 2, lh: .95 },
      { t: K.subline, size: 25, fill: C.fg, mt: 12, maxLines: 3, w: .94 },
    ], { align: 'left', grow: 1.3 });
    B.stack({ x: txt.x, y: q.card.y, w: q.card.x - txt.x - B.m * .4, h: q.card.h }, [
      { t: K.details[0], size: 27, weight: 700, fill: C.fg, icon: 'clock', maxLines: 1 },
      { t: K.details[1], size: 24, fill: C.fg, icon: 'map-pin', mt: 10, maxLines: 2 },
      { t: K.details[2], size: 24, fill: mix(C.accent, C.fg, .25), weight: 700, icon: 'coffee', mt: 10, maxLines: 1 },
    ], { valign: 'middle', grow: 1.15 });
  },
});

T({
  id: 'taco-tuesday-tangerine', name: 'Taco Tuesday', cat: 'restaurant', tags: ['tacos', 'weekly special', 'bold', 'street food', 'happy hour'],
  page: 'letter', pal: 'tangerine', pair: 'heavyweight',
  fonts: { head: { upper: true, ls: -10, lh: .88 } },
  content: { headline: 'Taco Tuesday', subline: 'Three street tacos and a tonic for the price of one.', details: ['Every Tuesday, 5 to 10pm', 'La Tienda Cantina, 90 Dock Street'], cta: 'Scan for the menu', price: '$12' },
  layout(B, C, K) {
    B.setBg(C.bg);
    const hz = B.mode === 'l', dark = '#140A04', cream = '#FFF3E0';
    const barH = hz ? B.H * .26 : B.H * (B.mode === 's' ? .24 : .2);
    B.rect(0, B.H - barH, B.W, barH, dark, { name: 'Info bar' });
    const aw = hz ? B.W * .12 : B.cw / 4;
    for (let i = 0; i < 3; i++) B.solid('arch', B.x1 - aw * (3 - i) - (hz ? 0 : 0), B.H - barH - aw * .78, aw, aw * .78 + 2, ['#B34510', '#8E3408', '#6B2400'][i], { name: 'Arch' });
    const R = { x: B.x0, y: B.y0, w: hz ? B.cw * .6 : B.cw, h: B.H - barH - B.y0 - aw * .6 - B.m * .3 };
    const st = B.stack(R, [
      { t: 'Taco', role: 'head', size: 330, fill: dark, maxLines: 1 },
      { t: 'Tuesday', role: 'head', size: 330, fill: dark, maxLines: 1, mt: 0 },
      { t: K.subline, size: 28, fill: dark, weight: 700, mt: 22, maxLines: 3, w: hz ? 1 : .58 },
    ], { gap: 0, valign: 'top', grow: 1.2 });
    const bd = Math.min(B.cw * (hz ? .3 : .34), B.ch * .3);
    const h2 = st.rows[1] ? st.rows[1].y + st.rows[1].h : st.top;
    B.badge(hz ? B.x1 - bd * .55 : B.x1 - bd * .5, hz ? B.y0 + bd * .6 : Math.max(h2 + bd * .52, Math.min(st.bottom - bd * .1, B.H - barH - aw * .8 - bd * .5)), bd, [
      { t: K.price, role: 'head', size: 120, fill: dark, maxLines: 1 },
      { t: 'for three', role: 'body', weight: 800, size: 34, fill: dark, mt: -4, maxLines: 1 },
    ], { fill: cream, rot: -8, shape: 'burst-12' });
    const q = B.qrFoot({ x: B.x0, y: B.H - barH + B.m * .35, w: B.cw, h: barH - B.m * .7 }, { size: Math.min(B.u(92), (barH - B.m * .7) * .62), fg: dark, plate: cream, caption: K.cta, cap: true });
    B.stack({ x: B.x0, y: B.H - barH, w: q.card.x - B.x0 - B.m * .4, h: barH }, [
      { t: K.details[0], role: 'head', size: 44, fill: cream, maxLines: 1 },
      { t: K.details[1], size: 23, fill: cream, weight: 600, mt: 6, maxLines: 2 },
    ], { valign: 'middle', grow: 1.1 });
  },
});

// ---------------------------------------------------------------- REAL ESTATE
T({
  id: 'open-house-harbour', name: 'Open House', cat: 'realestate', tags: ['open house', 'listing', 'home', 'agent', 'photo'],
  page: 'letter', pal: 'harbour', pair: 'saas',
  content: { headline: '14 Alder Lane', subline: 'Fairview, a light-filled family home near the park', details: ['Open house Saturday 21 June, 1 to 3pm', '$685,000', 'Priya Nair, Harbour Realty|555 0127'], cta: 'Scan for the floor plan', tag: 'Open House' },
  layout(B, C, K) {
    B.setBg(C.bg);
    const { art, txt } = B.split(.42, { lfrac: .48, sfrac: .34 });
    B.photo(art.x, art.y, art.w, art.h, { name: 'Photo slot', c1: C.soft, c2: mix(C.soft, C.accent, .55) });
    const tw = B.u(250), th = B.u(58), ty = B.mode === 'l' ? art.y + B.m : art.y + art.h - th * .5;
    B.rect(art.x + B.m, ty, tw, th, C.accent, { name: 'Tag plate', bleed: false });
    B.txt(K.tag, art.x + B.m, ty + th * .24, tw, { size: th * .5, role: 'head', weight: 800, fill: '#ffffff', align: 'center', upper: true, ls: 120, maxLines: 1, name: 'Tag' });
    const agent = K.details[2].split('|');
    const q = B.qrFoot({ x: txt.x, y: txt.y + (B.mode === 'l' ? 0 : th * .5), w: txt.w, h: txt.h - (B.mode === 'l' ? 0 : th * .5) }, { size: B.u(104), fg: C.fg, plate: '#ffffff', caption: K.cta });
    B.stack({ x: txt.x, y: q.card.y, w: q.card.x - txt.x - B.m * .4, h: q.card.h }, [
      { t: agent[0], size: 23, weight: 700, fill: C.fg, maxLines: 2 },
      { t: agent[1], role: 'head', size: 36, fill: C.accent, mt: 4, maxLines: 1 },
    ], { valign: 'bottom', grow: 1.2 });
    B.stack(q.rect, [
      { t: K.details[1], role: 'head', size: 84, fill: C.accent, maxLines: 1, lh: 1, ls: -10 },
      { t: K.headline, role: 'head', size: 46, fill: C.fg, mt: 4, maxLines: 1 },
      { t: K.subline, size: 24, fill: C.muted, mt: 8, maxLines: 2 },
      { t: K.details[0], size: 25, weight: 700, fill: C.fg, mt: 22, icon: 'calendar-check', maxLines: 2 },
      { h: 78, mt: 26, draw: g => features(B, g, [['bed-double', '4 bed'], ['bath', '3 bath'], ['car-front', '2 car'], ['ruler', '2,340 sq ft']], { color: C.accent, text: C.fg }) },
    ], { gap: 12, spread: true, spreadMax: 1.4 });
  },
});

T({
  id: 'just-listed-stone', name: 'Just Listed', cat: 'realestate', tags: ['just listed', 'luxury', 'editorial', 'agent', 'property'],
  page: 'letter', pal: 'stone-gold', pair: 'gilded',
  content: { headline: 'Just Listed', subline: 'A restored 1930s townhouse with a walled garden, steps from the river.', details: ['$1,240,000|Guide price', '3|Bedrooms', '2|Bathrooms', 'Walled|Garden', 'Daniel Okafor|Okafor & Lane Property|555 0164'], cta: 'Scan to view the tour', addr: '9 Weaver Row, Riverside' },
  layout(B, C, K) {
    B.setBg(C.bg);
    const hz = B.mode === 'l', band = B.u(hz ? 120 : 150);
    B.rect(0, B.H - band, B.W, band, C.fg, { name: 'Agent band' });
    const ag = K.details[4].split('|');
    const qs = band * .62, qx = B.x1 - qs * 1.2, qy = B.H - band + (band - qs * 1.2) / 2;
    B.qrCard(qx, qy, qs, K.cta, { cap: false, plate: '#ffffff', fg: '#22211F' });
    B.stack({ x: B.x0, y: B.H - band + band * .1, w: qx - B.x0 - B.m * .4, h: band * .66 }, [
      { t: ag[0], role: 'head', size: 30, fill: '#E9E6E0', maxLines: 1 },
      { t: ag[1], size: 21, fill: '#C9C4BA', mt: 2, maxLines: 1 },
      { t: ag[2], size: 24, fill: '#D2B27A', mt: 6, maxLines: 1, weight: 600 },
    ], { valign: 'middle', grow: 1.0 });
    const stat = g => {
      const cols = K.details.slice(0, 4).map(d => d.split('|')), wts = [2.1, 1, 1, 1.1], tot = wts.reduce((a, b) => a + b, 0); let x = g.x;
      cols.forEach((c, i) => { const w = g.w * wts[i] / tot; B.txt(c[0], x, g.y, w - g.s * 8, { size: g.h * .42, role: 'head', fill: C.fg, maxLines: 1, weight: 400, ls: 0, upper: false }); B.txt(c[1], x, g.y + g.h * .56, w - g.s * 8, { size: g.h * .24, fill: C.muted, maxLines: 1, upper: true, ls: 120, weight: 600 }); if (i) B.vline(x - g.s * 8, g.y + g.h * .06, g.h * .8, alpha(C.fg, .2), 1, { bleed: false }); x += w; });
    };
    const lw = hz ? B.W * .4 : B.cw;
    const top = { x: B.x0, y: B.y0, w: lw, h: hz ? B.H - band - B.y0 - B.m : B.H * (B.mode === 's' ? .17 : .19) };
    const sh = B.u(hz ? 70 : 78);
    const ph = hz ? { x: B.W * .46, y: B.m, w: B.W - B.W * .46 - B.m, h: B.H - band - B.m * 1.9 } : { x: B.W * .13, y: top.y + top.h + B.m * .25, w: B.W * .87 - B.m, h: B.H - band - sh - B.m * 1.1 - (top.y + top.h) };
    B.rect(ph.x - B.u(14), ph.y + B.u(14), ph.w, ph.h, null, { stroke: { color: C.accent, w: 1.5 }, bleed: false, name: 'Photo frame' });
    B.photo(ph.x, ph.y, ph.w, ph.h, { c1: mix(C.soft, '#ffffff', .4), c2: mix(C.soft, C.accent, .6), bleed: false });
    B.stack(top, [
      { t: K.headline, role: 'head', size: 118, fill: C.fg, maxLines: 2, lh: .95 },
      { t: K.addr, size: 22, fill: mix(C.accent, C.fg, .35), upper: true, ls: 200, weight: 700, mt: 10, maxLines: 2 },
      ...(hz ? [{ t: K.subline, size: 24, fill: C.muted, mt: 20, maxLines: 5 }] : []),
    ], { grow: 1.1, valign: 'top' });
    if (hz) stat({ x: B.x0, y: B.H - band - B.m * .5 - sh, w: lw, h: sh, s: B.s });
    else stat({ x: B.x0, y: B.H - band - sh - B.m * .3, w: B.cw, h: sh, s: B.s });
  },
});

// ---------------------------------------------------------------- FITNESS AND WELLNESS
T({
  id: 'thirty-day-challenge', name: '30 Day Challenge', cat: 'fitness', tags: ['gym', 'challenge', 'bold', 'training', 'sport'],
  page: 'letter', pal: 'carbon-ember', pair: 'stadium',
  fonts: { head: { weight: 700, upper: true, ls: 10, lh: .95 } },
  content: { headline: '30', subline: 'Day strength challenge', details: ['Starts Monday 2 June', 'Mon, Wed and Fri at 6am and 6pm', 'Iron Tide Fitness, 12 Foundry Road'], cta: 'Scan to join', kicker: 'Iron Tide Fitness' },
  layout(B, C, K) {
    B.setBg(C.bg);
    const hz = B.mode === 'l';
    // stripes
    for (let i = 0; i < 4; i++) B.rect(B.W * (hz ? .8 : .84) + i * B.u(62) - B.u(60), -B.H * .06, B.u(30), B.H * .6, i === 0 ? C.accent : mix(C.bg, C.accent, .78 - i * .2), { rot: 18, name: 'Stripe', bleed: false });
    const rect = { x: B.x0, y: B.y0, w: B.cw, h: B.ch };
    const q = B.qrFoot(rect, { fg: '#151515', plate: '#ffffff', caption: K.cta });
    const R = hz ? { ...rect, w: rect.w * .62 } : q.rect;
    const st = B.stack({ ...R, h: hz ? rect.h * .66 : R.h * .74 }, [
      { t: K.kicker, role: 'body', size: 23, weight: 700, fill: C.accent, upper: true, ls: 260, maxLines: 1 },
      { t: K.headline, role: 'head', size: 520, fill: '#15151500', stroke: { color: C.fg, w: 5 }, maxLines: 1, lh: .85, mt: 10 },
      { t: K.subline, role: 'head', size: 78, fill: C.fg, maxLines: 2, lh: 1, mt: 14 },
    ], { gap: 0, grow: 1.4 });
    B.stack({ x: R.x, y: hz ? Math.max(st.bottom + B.m * .3, B.y1 - B.ch * .3) : st.bottom + B.m * .4, w: hz ? q.card.x - R.x - B.m * .5 : q.card.x - R.x - B.m * .4, h: hz ? B.y1 - Math.max(st.bottom + B.m * .3, B.y1 - B.ch * .3) : q.card.y + q.card.h - st.bottom - B.m * .4 }, [
      { t: K.details[0], role: 'head', size: 40, fill: C.accent, maxLines: 1 },
      { t: K.details[1], size: 24, fill: C.fg, weight: 600, mt: 8, maxLines: 2 },
      { t: K.details[2], size: 23, fill: C.muted, mt: 6, maxLines: 2 },
    ], { valign: 'bottom', grow: 1.15 });
  },
});

T({
  id: 'still-water-yoga', name: 'Still Water Yoga', cat: 'fitness', tags: ['yoga', 'calm', 'wellness', 'schedule', 'studio'],
  page: 'letter', pal: 'lagoon', pair: 'calm',
  fonts: { head: { weight: 400, upper: false, ls: 0, lh: 1 } },
  content: { headline: 'Still Water Yoga', subline: 'Slow classes in a quiet studio above the harbour.', details: ['Mon 7:00 am|Gentle flow', 'Wed 6:30 pm|Yin and restore', 'Sat 9:00 am|Vinyasa for everyone', 'Your first class is free|Studio 2, Harbour Mill, 31 Quay Street'], cta: 'Scan to book' },
  layout(B, C, K) {
    B.setBg(C.bg);
    const hz = B.mode === 'l';
    const cx = hz ? B.W * .24 : B.W / 2, cy = hz ? B.H * .5 : B.H * .26, R0 = hz ? B.H * .42 : Math.min(B.W * .36, B.H * .2);
    [1, .78, .56, .34].forEach((k, i) => B.ellipse(cx - R0 * k, cy - R0 * k, R0 * 2 * k, R0 * 2 * k, i === 3 ? C.accent : mix(C.bg, C.accent, .14 + i * .1), { name: 'Ripple' }));
    B.icon('flower-2', cx - R0 * .17, cy - R0 * .17, R0 * .34, C.bg, { sw: 1.5, name: 'Lotus' });
    const rect = hz ? { x: B.W * .5, y: B.y0, w: B.x1 - B.W * .5, h: B.ch } : { x: B.x0, y: cy + R0 + B.m * .5, w: B.cw, h: B.y1 - cy - R0 - B.m * .5 };
    const q = B.qrFoot(rect, { size: B.u(92), fg: C.fg, plate: '#ffffff', caption: K.cta, side: 'right' });
    const info = K.details[3].split('|'), cls = K.details.slice(0, 3).map(d => d.split('|'));
    B.stack({ x: rect.x, y: q.card.y, w: q.card.x - rect.x - B.m * .3, h: q.card.h }, [
      { t: info[0], role: 'head', size: 34, fill: C.accent, maxLines: 1, weight: 500 },
      { t: info[1], size: 19, fill: C.muted, mt: 4, maxLines: 3 },
    ], { valign: 'middle', grow: 1.1 });
    B.stack(q.rect, [
      { t: K.headline, role: 'head', size: 84, fill: C.fg, maxLines: 2, align: hz ? 'left' : 'center', weight: 400 },
      { t: K.subline, size: 24, fill: C.muted, mt: 10, maxLines: 2, w: .85, ax: hz ? 'left' : 'center' },
      ...cls.map((c, i) => ({ h: 46, mt: i ? 0 : 24, draw: g => { B.txt(c[0], g.x, g.y + g.h * .2, g.w * .4, { size: g.s * 21, fill: C.accent, weight: 700, maxLines: 1 }); B.txt(c[1], g.x + g.w * .42, g.y + g.h * .2, g.w * .58, { size: g.s * 22, fill: C.fg, maxLines: 1, align: 'left' }); B.hline(g.x, g.y + g.h, g.w, alpha(C.fg, .18), 1, { bleed: false }); } })),
    ], { gap: 0, spread: true, spreadMax: 1.4 });
  },
});

// ---------------------------------------------------------------- BEAUTY AND SALON
T({
  id: 'maison-rose-salon', name: 'Maison Rose Salon', cat: 'beauty', tags: ['salon', 'hair', 'price list', 'elegant', 'rose'],
  page: 'letter', pal: 'rosewater', pair: 'couture',
  fonts: { head: { weight: 400, upper: true, ls: 140, lh: 1.05 } },
  content: { headline: 'Maison Rose', subline: 'Hair studio and colour bar', details: ['Cut and finish|65', 'Colour and gloss|120', 'Keratin smoothing|180', 'Bridal trial|90'], cta: 'Scan to book', foot: 'Tuesday to Saturday, 9 to 6. 27 Lantern Walk.' },
  layout(B, C, K) {
    B.setBg(C.bg);
    const hz = B.mode === 'l';
    const pw = hz ? B.W * .3 : Math.min(B.W * .36, B.H * .2), ph = hz ? B.H - B.m * 2 : B.H * (B.mode === 's' ? .66 : .6);
    const px = hz ? B.x1 - pw : B.x1 - pw, py = hz ? B.m : B.m * .8 + (B.mode === 'p' ? 0 : 0);
    B.ellipse(px - pw * .35, py + ph * .5, pw * 1.1, pw * 1.1, C.soft, { name: 'Blush disc' });
    B.photo(px, py, pw, ph, { mask: 'rounded', radius: pw / 2, bleed: false, name: 'Photo slot', c1: mix(C.soft, '#ffffff', .3), c2: mix(C.soft, C.accent, .5) });
    const rect = { x: B.x0, y: hz ? B.y0 : py + B.m * .3, w: px - B.x0 - B.m * .7, h: (hz ? B.ch : B.y1 - py - B.m * .3) };
    const q = B.qrFoot(rect, { size: B.u(96), fg: '#40272A', plate: '#ffffff', caption: K.cta, side: 'left' });
    B.txt(K.foot, q.card.x + q.card.w + B.m * .3, q.card.y + q.card.h * .25, rect.w - q.card.w - B.m * .3, { size: B.u(18), fill: C.muted, lh: 1.4, maxLines: 4, name: 'Hours' });
    const rows = K.details.map(d => d.split('|'));
    B.stack(q.rect, [
      { t: K.headline, role: 'head', size: 84, fill: C.fg, maxLines: 2 },
      { t: K.subline, size: 24, fill: C.accent, italic: true, role: 'body', font: 'cormorant-garamond', weight: 500, mt: 12, maxLines: 2 },
      ...rows.map((r, i) => ({ h: 44, mt: i ? 0 : 34, draw: g => { B.txt(r[0], g.x, g.y + g.h * .18, g.w * .66, { size: g.s * 24, fill: C.fg, maxLines: 1, role: 'body' }); B.txt('$' + r[1], g.x + g.w * .72, g.y + g.h * .18, g.w * .28, { size: g.s * 26, fill: C.accent, align: 'right', maxLines: 1, role: 'head', upper: false, weight: 400, ls: 0 }); B.hline(g.x, g.y + g.h, g.w, alpha(C.fg, .2), 1, { bleed: false }); } })),
    ], { gap: 0, spread: true, spreadMax: 1.5 });
  },
});

T({
  id: 'glow-lab-facials', name: 'Glow Lab Facials', cat: 'beauty', tags: ['facial', 'spa', 'offer', 'skincare', 'dark'],
  page: 'letter', pal: 'onyx-rose', pair: 'salon',
  fonts: { head: { weight: 400, upper: false, ls: 20, lh: 1 } },
  content: { headline: 'Glow Lab Facials', subline: 'Your first signature facial, 60 minutes of deep cleanse, massage and a hydrating mask.', details: ['$59|usually $95', 'Book before 31 July', 'Glow Lab Skin Studio, 4 Orchard Court'], cta: 'Scan to book', kicker: 'New client offer' },
  layout(B, C, K) {
    B.setBg(C.bg);
    const hz = B.mode === 'l', cx = hz ? B.W * .27 : B.W / 2, cy = hz ? B.H / 2 : B.H * .3;
    [1, .8, .6].forEach((k, i) => B.ring(cx - B.H * .26 * k * (hz ? 1.4 : 1.2), cy - B.H * .26 * k * (hz ? 1.4 : 1.2), B.H * .52 * k * (hz ? 1.4 : 1.2), B.H * .52 * k * (hz ? 1.4 : 1.2), C.accent, 1.5, { opacity: .55 - i * .12, name: 'Ring' }));
    const price = K.details[0].split('|');
    B.stack({ x: cx - B.H * .2, y: cy - B.H * .17, w: B.H * .4, h: B.H * .34 }, [
      { t: price[0], role: 'head', size: 190, fill: C.accent, maxLines: 1, lh: 1 },
      { t: price[1], size: 24, fill: C.muted, mt: 0, maxLines: 1, upper: true, ls: 180 },
    ], { align: 'center', valign: 'middle', gap: 0 });
    B.icon('sparkles', cx + B.H * .13, cy - B.H * .22, B.u(54), C.accent, { sw: 1.3, name: 'Sparkle' });
    B.icon('sparkle', cx - B.H * .22, cy + B.H * .12, B.u(30), C.muted, { sw: 1.3, name: 'Sparkle' });
    const rect = hz ? { x: B.W * .52, y: B.y0, w: B.x1 - B.W * .52, h: B.ch } : { x: B.x0, y: cy + B.H * .26, w: B.cw, h: B.y1 - cy - B.H * .26 };
    const q = B.qrFoot(rect, { size: B.u(88), side: hz ? 'right' : 'center', fg: '#111014', plate: C.fg, caption: K.cta });
    B.stack(hz ? { ...q.rect } : q.rect, [
      { t: K.kicker, size: 20, fill: C.accent, upper: true, ls: 280, maxLines: 1, weight: 600 },
      { t: K.headline, role: 'head', size: 80, fill: C.fg, maxLines: 2, mt: 10 },
      { t: K.subline, size: 24, fill: C.muted, mt: 14, maxLines: 4, w: hz ? 1 : .86, ax: hz ? 'left' : 'center' },
      { t: K.details[1], size: 24, fill: C.fg, weight: 700, mt: 22, maxLines: 1 },
      { t: K.details[2], size: 21, fill: C.muted, mt: 4, maxLines: 2 },
    ], { align: hz ? 'left' : 'center', valign: 'middle', spread: true, spreadMax: 1.4 });
  },
});

// ---------------------------------------------------------------- CHURCH AND COMMUNITY
T({
  id: 'sunday-gathering-church', name: 'Sunday Gathering', cat: 'church', tags: ['church', 'service times', 'welcome', 'warm', 'invitation'],
  page: 'letter', pal: 'champagne', pair: 'heritage',
  content: { headline: 'Sunday Gathering', subline: 'Come as you are. There is a seat and a cup of tea waiting for you.', details: ['9:00 am|Traditional service', '11:00 am|Family service and Sunday school', '6:00 pm|Evening reflection'], cta: 'Plan your visit', where: 'Hope Street Community Church, 3 Hope Street' },
  layout(B, C, K) {
    B.setBg(C.bg);
    const hz = B.mode === 'l';
    const aw = hz ? B.W * .3 : Math.min(B.W * .34, B.H * .26), ah = aw * 1.25;
    const ax = hz ? B.m + (B.W * .3 - aw) / 2 : (B.W - aw) / 2, ay = hz ? (B.H - ah) / 2 : B.y0;
    B.solid('arch', ax, ay, aw, ah, C.soft, { name: 'Window' });
    B.solid('arch-frame', ax - aw * .08, ay - aw * .08, aw * 1.16, ah + aw * .08, C.accent, { name: 'Window frame' });
    B.icon('cross', ax + aw * .3, ay + ah * .34, aw * .4, C.accent, { sw: 1.4, name: 'Cross' });
    const rect = hz ? { x: B.W * .38, y: B.y0, w: B.x1 - B.W * .38, h: B.ch } : { x: B.x0, y: ay + ah + B.m * .5, w: B.cw, h: B.y1 - ay - ah - B.m * .5 };
    const q = B.qrFoot(rect, { size: B.u(90), side: hz ? 'right' : 'center', fg: '#2B2620', plate: '#ffffff', caption: K.cta });
    const rows = K.details.map(d => d.split('|'));
    B.stack(q.rect, [
      { t: K.headline, role: 'head', size: 78, fill: C.fg, maxLines: 2 },
      { t: K.subline, size: 24, fill: C.muted, mt: 12, maxLines: 3, w: hz ? 1 : .8, ax: hz ? 'left' : 'center', role: 'body', font: 'lora', italic: true },
      ...rows.map((r, i) => ({ h: 56, mt: i ? 0 : 26, draw: g => { B.txt(r[0], g.x, g.y + g.h * .2, g.w * .27, { size: g.s * 27, fill: C.accent, role: 'head', maxLines: 1, align: hz ? 'left' : 'right' }); B.txt(r[1], g.x + g.w * .31, g.y + g.h * .24, g.w * .69, { size: g.s * 23, fill: C.fg, maxLines: 1, align: 'left' }); B.hline(g.x, g.y + g.h, g.w, alpha(C.fg, .16), 1, { bleed: false }); } })),
      { t: K.where, size: 20, fill: C.muted, mt: 18, maxLines: 2, icon: 'map-pin', w: hz ? 1 : .9, ax: hz ? 'left' : 'center' },
    ], { align: hz ? 'left' : 'center', gap: 0, spread: true, spreadMax: 1.3 });
  },
});

T({
  id: 'community-food-drive', name: 'Community Food Drive', cat: 'church', tags: ['food drive', 'charity', 'donation', 'volunteer', 'community'],
  page: 'letter', pal: 'fern', pair: 'journal',
  content: { headline: 'Fill the basket', subline: 'Help neighbours put dinner on the table this winter. Drop off any of these at the church hall.', details: ['Canned beans and tomatoes', 'Rice, pasta and oats', 'Baby formula and nappies', 'Cooking oil and tea'], cta: 'Scan to volunteer', when: 'Saturdays in November, 10am to 2pm|Hope Street Hall, 3 Hope Street' },
  layout(B, C, K) {
    B.setBg(C.bg);
    const hz = B.mode === 'l';
    const d = hz ? B.H * .5 : B.W * .27;
    B.ellipse(B.x1 - d * .8, B.y0 - d * .2, d, d, C.accent, { name: 'Disc', bleed: false });
    B.icon('shopping-bag', B.x1 - d * .8 + d * .27, B.y0 - d * .2 + d * .27, d * .46, '#ffffff', { sw: 1.5, name: 'Bag' });
    const rect = { x: B.x0, y: B.y0, w: B.cw, h: B.ch };
    const when = K.when.split('|');
    const q = B.qrFoot(rect, { size: B.u(96), fg: C.fg, plate: '#ffffff', caption: K.cta });
    B.stack({ x: B.x0, y: q.card.y, w: q.card.x - B.x0 - B.m * .4, h: q.card.h }, [
      { t: when[0], size: 25, weight: 700, fill: C.fg, icon: 'calendar-check', maxLines: 2 },
      { t: when[1], size: 23, fill: C.muted, icon: 'map-pin', mt: 10, maxLines: 2 },
    ], { valign: 'middle', grow: 1.15 });
    B.stack({ x: B.x0, y: B.y0, w: hz ? B.cw * .7 : B.cw, h: q.rect.h }, [
      { t: K.headline, role: 'head', size: 120, fill: C.fg, maxLines: 2, lh: .95, w: hz ? 1 : .72 },
      { t: K.subline, size: 25, fill: C.muted, mt: 18, maxLines: 4, w: hz ? .8 : .74 },
      { h: hz ? 150 : 210, mt: 32, draw: g => cards(B, g, K.details.map((t, i) => [['cooking-pot', 'wheat', 'baby', 'droplet'][i] || 'circle-star', t]), { cols: hz ? 4 : 2, fill: '#ffffff', icon: C.accent, color: C.fg, size: 22, gap: 12 }) },
    ], { gap: 0, spread: true, spreadMax: 1.3 });
  },
});

// ---------------------------------------------------------------- SCHOOL AND CLASS
T({
  id: 'pottery-for-beginners', name: 'Pottery for Beginners', cat: 'school', tags: ['workshop', 'class', 'craft', 'course', 'studio'],
  page: 'letter', pal: 'sienna', pair: 'handmade',
  fonts: { head: { weight: 600, ls: 0, upper: false, lh: 1 } },
  content: { headline: 'Pottery for Beginners', subline: 'Six Thursday evenings of wheel throwing and glazing. Take home a set of four bowls.', details: ['Thursdays, 6:30 to 9pm, from 4 September', 'All clay, tools and firing included', '$240, small groups of eight', 'Clay & Kiln Studio, 5 Foundry Yard'], cta: 'Scan to reserve' },
  layout(B, C, K) {
    B.setBg(C.bg);
    const { art, txt } = B.split(.24, { lfrac: .3, sfrac: .18 });
    B.pattern('terrazzo', art.x, art.y, art.w, art.h, { colors: { bg: C.soft, fg: C.accent, accent: '#3A2A20' }, k: 1.1 });
    B.hline(art.x, art.y + art.h, art.w, C.fg, 4, { bleed: art.x === 0 && art.w === B.W ? undefined : false });
    const q = B.qrFoot(txt, { size: B.u(100), fg: C.fg, plate: '#ffffff', caption: K.cta });
    B.stack({ x: txt.x, y: q.card.y, w: q.card.x - txt.x - B.m * .3, h: q.card.h }, [
      { t: K.details[3], size: 22, weight: 700, fill: C.fg, icon: 'map-pin', maxLines: 2 },
    ], { valign: 'middle' });
    B.stack(q.rect, [
      { t: K.headline, role: 'head', size: 104, fill: C.fg, maxLines: 2 },
      { t: K.subline, size: 25, fill: C.muted, mt: 14, maxLines: 3 },
      { t: K.details[0], size: 26, weight: 700, fill: C.fg, icon: 'calendar-check', mt: 28, maxLines: 2 },
      { t: K.details[1], size: 26, fill: C.fg, icon: 'hand', mt: 10, maxLines: 2 },
      { t: K.details[2], size: 26, fill: C.accent, weight: 700, icon: 'users', mt: 10, maxLines: 2 },
    ], { gap: 10, spread: true, spreadMax: 1.4 });
  },
});

T({
  id: 'brightpath-tutoring', name: 'Brightpath Tutoring', cat: 'school', tags: ['tutoring', 'kids', 'after school', 'colourful', 'education'],
  page: 'letter', pal: 'electric', pair: 'sunny',
  fonts: { head: { weight: 600, ls: -5, upper: false, lh: 1 } },
  content: { headline: 'Brightpath Tutoring', subline: 'Friendly small-group help for grades 3 to 8, right after school.', details: ['Maths', 'Reading', 'Science', 'Writing'], cta: 'Scan to book a trial', when: 'Monday to Thursday, 3:30 to 6pm|Brightpath Learning Rooms, 18 Maple Court|First session free' },
  layout(B, C, K) {
    B.setBg(C.bg);
    const hz = B.mode === 'l';
    const qd = hz ? B.H * .55 : B.W * .34;
    B.solid('quarter', B.W - qd, -B.m * .05, qd, qd, C.accent, { flipX: true, name: 'Quarter' });
    B.solid('star-4', B.W - qd * .55, qd * .45, qd * .32, qd * .32, C.fg, { name: 'Spark', opacity: .95 });
    B.solid('asterisk', B.x0 - B.m * .3, B.H - B.m - B.u(100), B.u(100), B.u(100), C.soft, { name: 'Asterisk', opacity: .8 });
    const w3 = K.when.split('|');
    const rect = { x: B.x0, y: B.y0, w: B.cw, h: B.ch };
    const q = B.qrFoot(rect, { size: B.u(98), fg: '#2A2AE0', plate: '#ffffff', caption: K.cta });
    B.stack({ x: B.x0, y: q.card.y, w: q.card.x - B.x0 - B.m * .4, h: q.card.h }, [
      { t: w3[0], size: 24, weight: 700, fill: C.fg, icon: 'clock', maxLines: 2 },
      { t: w3[1], size: 21, fill: C.fg, icon: 'map-pin', mt: 8, maxLines: 2 },
      { t: w3[2], size: 24, weight: 700, fill: C.accent, icon: 'sparkles', mt: 8, maxLines: 1 },
    ], { valign: 'middle', grow: 1.1 });
    B.stack({ x: B.x0, y: B.y0, w: hz ? B.cw * .62 : B.cw * .7, h: q.rect.h }, [
      { t: K.headline, role: 'head', size: 118, fill: C.fg, maxLines: 3, lh: .98 },
      { t: K.subline, size: 27, fill: C.fg, mt: 18, maxLines: 3, w: .96 },
      { h: chipsH([K.details.slice(0, 2), K.details.slice(2)], 26), mt: 30, draw: g => chips(B, g, [K.details.slice(0, 2), K.details.slice(2)], { size: 26, gap: 12, fill: C.accent, color: '#14146B', weight: 800 }) },
    ], { gap: 0, spread: true, spreadMax: 1.4 });
  },
});

// ---------------------------------------------------------------- HIRING
T({
  id: 'now-hiring-baristas', name: 'Now Hiring Baristas', cat: 'hiring', tags: ['hiring', 'cafe', 'jobs', 'recruitment', 'team'],
  page: 'letter', pal: 'tide-navy', pair: 'saas',
  fonts: { head: { weight: 800, ls: -15, upper: false, lh: 1 } },
  content: { headline: 'Join the Lantern Coffee crew', subline: 'Friendly team, early shifts and a proper coffee education.', details: ['Paid training from day one', 'Flexible weekday and weekend shifts', 'Free drinks and a staff meal', 'Tips shared every week'], cta: 'Scan to apply', kicker: 'Now hiring', mail: 'jobs@lanterncoffee.example' },
  layout(B, C, K) {
    B.setBg(C.bg);
    const { art, txt } = B.split(.3, { lfrac: .4, sfrac: .24 });
    B.rect(art.x, art.y, art.w, art.h, C.accent, { name: 'Band' });
    const ic = Math.min(art.h, art.w) * .62;
    B.icon('coffee', art.x + art.w - ic - B.m * (B.mode === 'l' ? .8 : .9), art.y + (art.h - ic) / 2 + (B.mode === 'l' ? 0 : B.m * .1), ic, '#14213D', { sw: 1.3, name: 'Cup' });
    B.stack({ x: art.x + B.m, y: art.y + B.y0 * .8, w: art.w - ic - B.m * 2.2, h: art.h - B.y0 * .8 - B.m * .6 }, [
      { t: K.kicker, role: 'head', size: 120, fill: '#14213D', maxLines: 2, lh: .9, upper: true, ls: -20 },
    ], { valign: 'middle', grow: 1.4 });
    const q = B.qrFoot(txt, { size: B.u(100), fg: C.bg, plate: C.fg, caption: K.cta });
    B.stack({ x: txt.x, y: q.card.y, w: q.card.x - txt.x - B.m * .4, h: q.card.h }, [
      { t: 'Apply in two minutes', size: 25, weight: 700, fill: C.accent, maxLines: 1 },
      { t: K.mail, size: 23, fill: C.fg, mt: 6, maxLines: 1 },
    ], { valign: 'middle', grow: 1.1 });
    B.stack(q.rect, [
      { t: K.headline, role: 'head', size: 74, fill: C.fg, maxLines: 3 },
      { t: K.subline, size: 25, fill: C.muted, mt: 14, maxLines: 3 },
      ...K.details.map((d, i) => ({ t: d, size: 26, fill: C.fg, weight: 600, icon: 'badge-check', iconColor: C.accent, mt: i ? 10 : 28, maxLines: 2, sw: 2.4 })),
    ], { gap: 10, spread: true, spreadMax: 1.4 });
  },
});

T({
  id: 'drivers-wanted-hazard', name: 'Drivers Wanted', cat: 'hiring', tags: ['hiring', 'drivers', 'logistics', 'bold', 'warehouse'],
  page: 'letter', colors: { bg: '#111111', fg: '#FFFFFF', accent: '#FFD23F', muted: '#BDBDBD', soft: '#1E1E1E' }, pair: 'gridiron',
  fonts: { head: { weight: 800, upper: true, ls: -10, lh: .92 } },
  content: { headline: 'Drivers wanted', subline: 'Full-time delivery drivers for our Eastside depot. No experience with vans needed, we train you.', details: ['$24 to $29 an hour', 'Weekly pay, health cover and paid holidays', 'Company van, fuel card and uniform provided', 'Start within two weeks'], cta: 'Scan to apply', mail: 'Apply today at Eastside Freight, Depot 4, Harbour Road' },
  layout(B, C, K) {
    B.setBg(C.bg);
    const hz = B.mode === 'l', hazH = B.H * (hz ? .06 : .045);
    B.pattern('diagonals', 0, 0, B.W, hazH, { colors: { bg: C.accent, fg: '#111111', accent: '#111111' }, k: 1.6 });
    B.pattern('diagonals', 0, B.H - hazH, B.W, hazH, { colors: { bg: C.accent, fg: '#111111', accent: '#111111' }, k: 1.6 });
    const rect = { x: B.x0, y: B.y0 + hazH * .6, w: B.cw, h: B.ch - hazH * 1.2 };
    const q = B.qrFoot(rect, { size: B.u(100), fg: '#111111', plate: C.accent, caption: K.cta, capFill: '#111111' });
    B.stack({ x: rect.x, y: q.card.y, w: q.card.x - rect.x - B.m * .4, h: q.card.h }, [
      { t: K.mail, size: 21, fill: C.muted, maxLines: 3, role: 'body' },
    ], { valign: 'middle', grow: 1.1 });
    B.stack({ x: rect.x, y: rect.y, w: hz ? rect.w * .8 : rect.w, h: q.rect.h }, [
      { t: K.headline, role: 'head', size: 190, fill: C.accent, maxLines: 2, lh: .9 },
      { t: K.details[0], role: 'head', size: 66, fill: C.fg, mt: 18, maxLines: 1 },
      { t: K.subline, size: 25, fill: C.muted, mt: 14, maxLines: 3, w: hz ? .8 : .86 },
      ...K.details.slice(1).map((d, i) => ({ t: d, size: 25, fill: C.fg, weight: 600, icon: 'badge-check', iconColor: C.accent, mt: i ? 8 : 26, maxLines: 2, sw: 2.6 })),
    ], { gap: 8, spread: true, spreadMax: 1.4 });
  },
});

// ---------------------------------------------------------------- PRODUCT LAUNCH
T({
  id: 'aurora-one-launch', name: 'Aurora One Launch', cat: 'launch', tags: ['launch', 'tech', 'headphones', 'preorder', 'dark'],
  page: 'letter', pal: 'ink-blue', pair: 'saas',
  fonts: { head: { weight: 800, ls: -20, upper: false, lh: 1 } },
  content: { headline: 'Aurora One', subline: 'Wireless headphones with 60 hours of battery and noise control that listens to your day.', details: ['60-hour battery', 'Adaptive noise control', 'Folds into a pocket'], cta: 'Join the waitlist', when: 'Launching 9 October|Pre-order from $199', kicker: 'Meet the new' },
  layout(B, C, K) {
    B.setBg(C.bg);
    const hz = B.mode === 'l';
    const art = hz ? { x: 0, y: 0, w: B.W * .5, h: B.H } : { x: 0, y: 0, w: B.W, h: B.H * (B.mode === 's' ? .46 : .44) };
    const g = Math.min(art.w, art.h) * 1.25, gx = art.x + art.w / 2, gy = art.y + art.h / 2;
    B.rect(gx - g / 2, gy - g / 2, g, g, { type: 'radial', cx: .5, cy: .5, stops: [[0, alpha(C.accent, .55)], [.55, alpha(C.accent, .16)], [1, alpha(C.accent, 0)]] }, { kind: 'ellipse', name: 'Glow', bleed: false });
    const d = Math.min(art.w, art.h) * .62;
    B.photo(gx - d / 2, gy - d / 2, d, d, { mask: 'circle', c1: '#2A3A7A', c2: '#7C9CFF', ink: '#F2F4FA', name: 'Photo slot', stroke: { color: alpha(C.accent, .6), w: 2 } });
    B.ring(gx - d * .62, gy - d * .62, d * 1.24, d * 1.24, alpha(C.accent, .35), 1.5, { name: 'Orbit' });
    const rect = hz ? { x: B.W * .5, y: B.y0, w: B.x1 - B.W * .5, h: B.ch } : { x: B.x0, y: art.h, w: B.cw, h: B.y1 - art.h };
    const q = B.qrFoot(rect, { size: B.u(94), fg: '#0A1128', plate: C.fg, caption: K.cta });
    const wh = K.when.split('|');
    B.stack({ x: rect.x, y: q.card.y, w: q.card.x - rect.x - B.m * .4, h: q.card.h }, [
      { t: wh[0], size: 27, weight: 700, fill: C.accent, maxLines: 1 },
      { t: wh[1], size: 24, fill: C.fg, mt: 6, maxLines: 1 },
    ], { valign: 'middle', grow: 1.1 });
    B.stack(q.rect, [
      { t: K.kicker, size: 21, fill: C.accent, upper: true, ls: 260, weight: 600, maxLines: 1 },
      { t: K.headline, role: 'head', size: 128, fill: C.fg, maxLines: 2, mt: 6 },
      { t: K.subline, size: 25, fill: C.muted, mt: 14, maxLines: 4 },
      { h: chipsH([K.details.slice(0, 2), K.details.slice(2)], 21, 10), mt: 26, draw: g => chips(B, g, [K.details.slice(0, 2), K.details.slice(2)], { size: 21, gap: 10, fill: C.soft, color: C.fg, stroke: { color: alpha(C.accent, .55), w: 1.2 }, weight: 600 }) },
    ], { gap: 0, spread: true, spreadMax: 1.3 });
  },
});

T({
  id: 'linen-collection-launch', name: 'The Linen Collection', cat: 'launch', tags: ['collection', 'home', 'editorial', 'new arrival', 'boutique'],
  page: 'letter', pal: 'greige-bronze', pair: 'salon',
  fonts: { head: { weight: 400, upper: true, ls: 100, lh: 1.05 } },
  content: { headline: 'The Linen Collection', subline: 'Bed linen, throws and table cloths in stonewashed European flax. Made to soften with every wash.', details: ['Launch weekend', 'Friday 12 to Sunday 14 September', 'Hearth & Loom, 24 Weaver Street'], cta: 'Scan to shop', kicker: 'New' },
  layout(B, C, K) {
    B.setBg(C.bg);
    const vert = B.tall, hz = B.mode === 'l';
    const ph = vert ? { x: 0, y: 0, w: B.W, h: B.H * .44 } : { x: 0, y: 0, w: B.W * (hz ? .42 : .47), h: B.H };
    B.photo(ph.x, ph.y, ph.w, ph.h, { c1: mix(C.soft, '#ffffff', .35), c2: mix(C.soft, C.accent, .55), name: 'Photo slot' });
    if (!vert) B.vtxt(K.kicker + '  2025', ph.x + ph.w + B.m * .55, B.H / 2, B.H * .5, { size: B.u(18), fill: C.accent, upper: true, ls: 400, weight: 600, align: 'center', name: 'Vertical label', maxLines: 1 });
    const rect = vert ? { x: B.x0, y: ph.h + B.m * .8, w: B.cw, h: B.y1 - ph.h - B.m * .8 } : { x: ph.w + B.m * 1.2, y: B.y0, w: B.x1 - ph.w - B.m * 1.2, h: B.ch };
    const q = B.qrFoot(rect, { size: B.u(94), side: 'left', fg: C.fg, plate: '#ffffff', caption: K.cta });
    B.stack({ x: q.card.x + q.card.w + B.m * .4, y: q.card.y, w: rect.x + rect.w - q.card.x - q.card.w - B.m * .4, h: q.card.h }, [
      { t: K.details[0], size: 23, weight: 700, fill: mix(C.accent, C.fg, .4), maxLines: 1, upper: true, ls: 140 },
      { t: K.details[1], size: 22, fill: C.fg, mt: 6, maxLines: 2 },
      { t: K.details[2], size: 20, fill: C.muted, mt: 4, maxLines: 2 },
    ], { valign: 'middle', grow: 1.1 });
    B.stack(q.rect, [
      { t: K.headline, role: 'head', size: 80, fill: C.fg, maxLines: 4 },
      { h: 4, mt: 26, draw: g => B.hline(g.x, g.y + g.h / 2, g.s * 70, C.accent, 3, { bleed: false }) },
      { t: K.subline, size: 24, fill: C.muted, mt: 22, maxLines: 6 },
    ], { gap: 0, valign: 'middle' });
  },
});

// ---------------------------------------------------------------- MUSIC AND PARTY
T({
  id: 'neon-nights-dj', name: 'Neon Nights', cat: 'music', tags: ['club', 'dj', 'night', 'party', 'neon'],
  page: 'letter', pal: 'amethyst', pair: 'nightlife',
  fonts: { head: { weight: 400, upper: false, ls: 0, lh: 1 } },
  content: { headline: 'Neon Nights', subline: 'Three floors, one night. House, disco and breaks until 4am.', details: ['Ada Voss|Main room', 'Kaito & The Keys|Disco floor', 'DJ Marlow|Basement'], cta: 'Scan for tickets', when: 'Saturday 19 July, doors 10pm|The Foundry, 40 Dock Road|18 plus, ID required' },
  layout(B, C, K) {
    B.setBg({ type: 'linear', angle: 165, stops: [[0, '#14082E'], [.55, '#2E1A5C'], [1, '#4B1F8E']] });
    const hz = B.mode === 'l';
    const R = Math.min(B.W, B.H) * .62, cx = B.W * (hz ? .78 : .92), cy = B.H * (hz ? .52 : .72);
    [1, .84, .68, .52, .36].forEach((k, i) => B.ring(cx - R * k, cy - R * k, R * 2 * k, R * 2 * k, i % 2 ? '#FF4D8D' : C.accent, 2.5, { opacity: .55, name: 'Vinyl ring', bleed: false }));
    B.ellipse(cx - R * .12, cy - R * .12, R * .24, R * .24, '#FF4D8D', { name: 'Label' });
    const rect = { x: B.x0, y: B.y0, w: B.cw, h: B.ch };
    const q = B.qrFoot(rect, { size: B.u(98), fg: '#14082E', plate: '#ffffff', caption: K.cta });
    const wh = K.when.split('|');
    B.stack({ x: rect.x, y: q.card.y, w: q.card.x - rect.x - B.m * .4, h: q.card.h }, [
      { t: wh[0], size: 27, weight: 700, fill: C.fg, icon: 'calendar-check', iconColor: '#FF4D8D', maxLines: 2 },
      { t: wh[1], size: 23, fill: C.fg, icon: 'map-pin', iconColor: '#FF4D8D', mt: 8, maxLines: 1 },
      { t: wh[2], size: 21, fill: C.muted, mt: 8, maxLines: 1 },
    ], { valign: 'middle', grow: 1.1 });
    B.stack({ x: rect.x, y: rect.y, w: hz ? rect.w * .66 : rect.w, h: q.rect.h }, [
      { t: K.headline, role: 'head', size: 124, fill: '#FF86B4', maxLines: 2, lh: 1.05 },
      { t: K.subline, size: 25, fill: C.fg, mt: 14, maxLines: 3, w: hz ? 1 : .72 },
      ...K.details.map((d, i) => { const r = d.split('|'); return { t: r[0] + (r[1] ? '   ' + r[1] : ''), size: 27, weight: i === 0 ? 700 : 600, fill: i === 0 ? C.accent : C.fg, mt: i ? 8 : 34, maxLines: 1 }; }),
    ], { gap: 8, spread: true, spreadMax: 1.4 });
  },
});

T({
  id: 'sunset-rooftop-party', name: 'Sunset Rooftop', cat: 'music', tags: ['rooftop', 'summer', 'party', 'retro', 'sunset'],
  page: 'letter', pal: 'canyon-dusk', pair: 'surf',
  fonts: { head: { weight: 400, ls: 0, upper: false, lh: 1.3 } },
  content: { headline: 'Sunset Rooftop Party', subline: 'Live sax, vinyl sets and cocktails above the city.', details: ['Saturday 2 August', 'Gates 6pm, sunset at 8:40', 'Skyline Terrace, 88 Corso Avenue'], cta: 'Scan for tickets' },
  layout(B, C, K) {
    B.setBg(C.bg);
    const hz = B.mode === 'l';
    const hor = hz ? B.H * .8 : B.H * (B.mode === 's' ? .6 : .58), d = Math.min(B.W * (hz ? .36 : .6), B.H * .42), cx = hz ? B.W * .7 : B.W / 2;
    B.ellipse(cx - d / 2, hor - d * .88, d, d, { type: 'linear', angle: 180, stops: [[0, '#FFE2A8'], [.5, '#F6B35E'], [1, '#E0603F']] }, { name: 'Sun' });
    // horizon stripes cut into the sun, then the dark horizon block
    for (let i = 0; i < 5; i++) { const t = (i + 1) / 6; B.rect(cx - d * .6, hor - d * .88 + d * (.55 + t * .4) - d * .015 * (i + 1) / 2, d * 1.2, d * .014 * (i + 1) + 2, C.bg, { name: 'Sun stripe', bleed: false }); }
    B.rect(0, hor, B.W, B.H - hor, '#2A1818', { name: 'Horizon' });
    const q = B.qrFoot({ x: B.x0, y: hor + B.m * .4, w: B.cw, h: B.H - hor - B.m * .8 }, { size: Math.min(B.u(92), (B.H - hor) * .5), fg: '#2A1818', plate: '#F6E7DA', caption: K.cta });
    B.stack({ x: B.x0, y: hor + B.m * .4, w: q.card.x - B.x0 - B.m * .4, h: B.H - hor - B.m * .8 }, [
      { t: K.details[0], role: 'head', size: 46, fill: '#FFC27A', maxLines: 1 },
      { t: K.details[1], size: 23, fill: C.fg, mt: 6, maxLines: 1, weight: 600 },
      { t: K.details[2], size: 21, fill: C.muted, mt: 4, maxLines: 2 },
    ], { valign: 'middle', grow: 1.1 });
    const top = { x: B.x0, y: B.y0, w: hz ? B.cw * .5 : B.cw, h: hz ? hor - B.y0 - B.m : hor - d * .88 - B.y0 - B.m * .2 };
    B.stack(top, [
      { t: K.headline, role: 'head', size: 104, fill: '#FFC27A', maxLines: 3, lh: 1.05, align: hz ? 'left' : 'center' },
      { t: K.subline, size: 24, fill: C.fg, mt: 18, maxLines: 3, w: hz ? 1 : .8, ax: hz ? 'left' : 'center' },
    ], { align: hz ? 'left' : 'center', valign: 'middle', grow: 1.2 });
  },
});

// ---------------------------------------------------------------- BUSINESS PROMO
T({
  id: 'northside-plumbing', name: 'Northside Plumbing', cat: 'business', tags: ['plumber', 'trades', 'services', 'local business', 'phone'],
  page: 'letter', pal: 'sail', pair: 'gridiron',
  fonts: { head: { weight: 800, upper: true, ls: 0, lh: .98 } },
  content: { headline: 'Fast, fair plumbing repairs', subline: 'Northside Plumbing', details: ['Leaks and burst pipes|droplets', 'Water heaters|thermometer', 'Bathrooms and showers|bath', 'Blocked drains|wrench', 'New installations|hammer', 'Free written quotes|shield-check'], cta: 'Scan to book online', phone: '555 0188', note: 'Same-day call-outs. Licensed and insured.' },
  layout(B, C, K) {
    B.setBg(C.bg);
    const { art, txt } = B.split(.34, { lfrac: .44, sfrac: .3 });
    B.rect(art.x, art.y, art.w, art.h, C.fg, { name: 'Header block' });
    B.stack({ x: art.x + B.m, y: art.y + B.y0 * .9, w: art.w - B.m * 2, h: art.h - B.y0 * .9 - B.m * .7 }, [
      { t: K.subline, role: 'body', size: 24, fill: '#9DB7E5', upper: true, ls: 260, weight: 700, maxLines: 1 },
      { t: K.headline, role: 'head', size: 96, fill: '#ffffff', maxLines: 3, mt: 14, w: B.mode === 'l' ? 1 : .8 },
    ], { valign: 'middle', grow: 1.3 });
    B.badge(B.mode === 'l' ? art.x + art.w - B.m * 1.4 : B.x1 - B.u(66), B.mode === 'l' ? art.y + B.m * 2.2 : art.y + art.h - B.u(20), B.u(176), [
      { t: 'Same day', role: 'head', size: 46, fill: '#0A2A52', maxLines: 1 },
      { t: 'call-outs', role: 'head', size: 30, fill: '#0A2A52', mt: 0, maxLines: 1 },
    ], { fill: '#FFD23F', rot: 8, shape: 'burst-16' });
    const rect = { x: txt.x, y: txt.y + B.m * .1, w: txt.w, h: txt.h - B.m * .1 };
    const q = B.qrFoot(rect, { size: B.u(98), fg: C.fg, plate: C.soft, caption: K.cta });
    B.stack({ x: rect.x, y: q.card.y, w: q.card.x - rect.x - B.m * .4, h: q.card.h }, [
      { t: 'Call us now', size: 22, fill: C.muted, weight: 600, maxLines: 1 },
      { t: K.phone, role: 'head', size: 72, fill: C.accent, maxLines: 1, lh: 1 },
      { t: K.note, size: 18, fill: C.muted, mt: 4, maxLines: 2 },
    ], { valign: 'middle', grow: 1.05 });
    B.stack(q.rect, [{ h: 300, draw: g => cards(B, g, K.details.map(d => { const r = d.split('|'); return [r[1], r[0]]; }), { cols: B.mode === 'l' ? 3 : 3, fill: C.soft, icon: C.accent, color: C.fg, size: 22, gap: 12 }) }], { valign: 'middle', grow: 1.5 });
  },
});

T({
  id: 'cedar-co-tax-help', name: 'Cedar & Co. Tax Help', cat: 'business', tags: ['accounting', 'tax', 'consulting', 'professional', 'free consult'],
  page: 'letter', pal: 'navy-mono', pair: 'broadsheet',
  fonts: { head: { weight: 700, upper: false, ls: -10, lh: 1 } },
  content: { headline: 'Taxes, handled.', subline: 'Book a free 30-minute consultation with a Cedar & Co. accountant and know exactly where you stand.', details: ['Self-employed|briefcase|Expenses, invoices and quarterly estimates', 'Small business|store|Bookkeeping, payroll and year-end filing', 'Landlords|house|Rental income and deductions made clear'], cta: 'Scan to book', contact: 'hello@cedarco.example|555 0139|Cedar & Co. Accounting, 7 Birch Square' },
  layout(B, C, K) {
    B.setBg(C.bg);
    const hz = B.mode === 'l';
    B.rect(B.x0 - B.m * .45, B.y0, B.u(8), B.u(130), C.accent, { name: 'Accent bar', bleed: false });
    const rect = { x: B.x0, y: B.y0, w: B.cw, h: B.ch };
    const q = B.qrFoot(rect, { size: B.u(96), fg: C.fg, plate: '#ffffff', caption: K.cta });
    const ct = K.contact.split('|');
    B.stack({ x: rect.x, y: q.card.y, w: q.card.x - rect.x - B.m * .4, h: q.card.h }, [
      { t: ct[0], size: 24, weight: 700, fill: C.fg, icon: 'mail', maxLines: 1 },
      { t: ct[1], size: 24, weight: 700, fill: C.fg, icon: 'phone', mt: 6, maxLines: 1 },
      { t: ct[2], size: 20, fill: C.muted, icon: 'map-pin', mt: 6, maxLines: 2 },
    ], { valign: 'middle', grow: 1.1 });
    B.stack(q.rect, [
      { t: 'Free consultation', size: 22, fill: C.accent, weight: 700, upper: true, ls: 200, maxLines: 1 },
      { t: K.headline, role: 'head', size: 130, fill: C.fg, maxLines: 2, mt: 8, w: hz ? .7 : 1 },
      { t: K.subline, size: 26, fill: C.muted, mt: 18, maxLines: 4, w: hz ? .7 : .8 },
      { h: hz ? 120 : 250, mt: 32, draw: g => {
        const items = K.details.map(d => d.split('|')), cols = hz ? 3 : 1, gap = g.s * 12, cw = (g.w - gap * (cols - 1)) / cols, rh = (g.h - gap * (Math.ceil(items.length / cols) - 1)) / Math.ceil(items.length / cols);
        items.forEach((it, i) => {
          const x = g.x + (i % cols) * (cw + gap), y = g.y + Math.floor(i / cols) * (rh + gap);
          B.rect(x, y, cw, rh, '#ffffff', { radius: g.s * 12, name: 'Card', bleed: false });
          const ic = Math.min(rh * .46, cw * .2); B.icon(it[1], x + cw * .05, y + (rh - ic) / 2, ic, C.accent, { sw: 1.6 });
          const tx = x + cw * .05 + ic + cw * .04;
          B.stack({ x: tx, y: y + rh * .08, w: x + cw - tx - cw * .03, h: rh * .84 }, [{ t: it[0], role: 'head', size: 27, fill: C.fg, maxLines: 1 }, { t: it[2], size: 19, fill: C.muted, mt: 2, maxLines: 2 }], { valign: 'middle', grow: 1.1 });
        });
      } },
    ], { gap: 0, spread: true, spreadMax: 1.3 });
  },
});

// ---------------------------------------------------------------- MINIMAL TYPOGRAPHIC
T({
  id: 'quiet-hours-reading-night', name: 'Quiet Hours', cat: 'minimal', tags: ['swiss', 'type only', 'bookshop', 'reading', 'monochrome'],
  page: 'letter', pal: 'paper-ink', pair: 'swiss',
  fonts: { head: { weight: 700, ls: -35, upper: false, lh: .9 }, label: { font: 'inter', weight: 600, upper: true, ls: 160, lh: 1.2 } },
  content: { headline: 'Quiet Hours', subline: 'A reading night at The Open Book. Bring your own, borrow ours.', details: ['When|Thursday 3 July, 7 to 9pm', 'Where|The Open Book, 18 Harbour Street', 'Entry|Free, tea provided'], cta: 'Scan to save a seat' },
  layout(B, C, K) {
    B.setBg('#ffffff');
    const hz = B.mode === 'l';
    const rect = { x: B.x0, y: B.y0, w: B.cw, h: B.ch };
    const q = B.qrFoot(rect, { size: B.u(84), side: 'right', fg: '#000000', plate: '#ffffff', caption: K.cta, radius: 0 });
    B.rect(q.card.x, q.card.y, q.card.w, q.card.h, null, { stroke: { color: '#000000', w: 2 }, bleed: false, name: 'QR outline' });
    B.hline(rect.x, q.rect.y + q.rect.h - B.m * .1, rect.w, '#000000', 3, { bleed: false });
    B.stack({ x: rect.x, y: rect.y, w: rect.w, h: q.rect.h - B.m * .3 }, [
      { t: K.headline, role: 'head', size: 270, fill: '#000000', maxLines: 2, lh: .88 },
      { t: K.subline, size: 31, fill: '#000000', mt: 26, maxLines: 3, w: hz ? .5 : .72, weight: 500 },
    ], { gap: 0, grow: 1.1 });
    const cols = K.details.map(d => d.split('|'));
    const rw = (rect.w - (q.card.w + B.m * .5)) / cols.length;
    cols.forEach((c, i) => B.stack({ x: rect.x + rw * i, y: q.card.y + q.card.h * .06, w: rw - B.m * .35, h: q.card.h }, [
      { t: c[0], role: 'label', size: 15, fill: '#555555', maxLines: 1 },
      { t: c[1], size: 24, fill: '#000000', weight: 600, mt: 8, maxLines: 3 },
    ], { grow: 1.1 }));
  },
});

T({
  id: 'garage-sale-grey', name: 'Garage Sale', cat: 'minimal', tags: ['garage sale', 'neighbourhood', 'type only', 'notice', 'yard sale'],
  page: 'letter', pal: 'warm-grey', pair: 'heavyweight', colors: { accent: '#B3171B' },
  fonts: { head: { upper: false, ls: -40, lh: .86, weight: 400 }, label: { font: 'manrope', weight: 700, upper: true, ls: 180, lh: 1.2 } },
  content: { headline: 'Garage Sale', subline: 'Everything must go. Furniture, books, records, tools and a very good ladder.', details: ['Date|Saturday 28 June', 'Time|8am to 1pm', 'Where|41 Fernhill Road', 'Payment|Cash, small notes please'], cta: 'Scan for directions' },
  layout(B, C, K) {
    B.setBg(C.bg);
    const hz = B.mode === 'l';
    const rect = { x: B.x0, y: B.y0, w: B.cw, h: B.ch };
    const rows = K.details.map(d => d.split('|'));
    const q = B.qrFoot(rect, { size: B.u(92), fg: C.fg, plate: '#ffffff', caption: K.cta });
    const tblH = B.u(58) * rows.length, tbl = hz ? { x: rect.x + rect.w * .56, y: rect.y + rect.h - tblH - (q.card.h + B.m * .5), w: rect.w * .44, h: tblH } : { x: rect.x, y: q.card.y + q.card.h - tblH, w: q.card.x - rect.x - B.m * .5, h: tblH };
    B.stack({ x: rect.x, y: rect.y, w: hz ? rect.w * .52 : rect.w, h: hz ? rect.h : tbl.y - rect.y - B.m * .5 }, [
      { t: K.headline, role: 'head', size: 290, fill: C.fg, maxLines: 2, lh: .86 },
      { t: K.subline, size: 28, fill: C.fg, mt: 26, maxLines: 3, w: hz ? 1 : .66, weight: 500, font: 'manrope' },
    ], { gap: 0, grow: 1.2 });
    B.stack(tbl, rows.map((r, i) => ({ h: 58, mt: 0, draw: g => { B.hline(g.x, g.y, g.w, i === 0 ? C.accent : C.fg, i === 0 ? 5 : 2, { bleed: false }); B.txt(r[0], g.x, g.y + g.h * .36, g.w * .3, { role: 'label', size: g.s * 15, fill: C.muted, maxLines: 1 }); B.txt(r[1], g.x + g.w * .32, g.y + g.h * .24, g.w * .68, { size: g.s * 27, weight: 700, fill: i === 0 ? C.accent : C.fg, maxLines: 1 }); } })), { valign: 'bottom', gap: 0, grow: 1.1 });
  },
});

T({
  id: 'open-studio-ivory', name: 'Open Studio', cat: 'minimal', tags: ['art', 'studio', 'invitation', 'whitespace', 'refined'],
  page: 'letter', pal: 'ivory-noir', pair: 'airy',
  fonts: { head: { weight: 300, upper: false, ls: 10, lh: 1 }, label: { font: 'jost', weight: 500, upper: true, ls: 300, lh: 1.3 } },
  content: { headline: 'open studio', subline: 'Seven artists, one building, two days of work in progress.', details: ['Saturday 7 and Sunday 8 June', '11am to 6pm', 'Fourth floor, Mill Works, 12 Canal Street'], cta: 'Scan for the map' },
  layout(B, C, K) {
    B.setBg(C.bg);
    const rect = { x: B.x0 + B.m * .6, y: B.y0 + B.m * .4, w: B.cw - B.m * 1.2, h: B.ch - B.m * .8 };
    B.hline(rect.x, rect.y, rect.w, C.fg, 1, { bleed: false }); B.hline(rect.x, rect.y + rect.h, rect.w, C.fg, 1, { bleed: false });
    const q = B.qrFoot({ x: rect.x, y: rect.y + B.m * .4, w: rect.w, h: rect.h - B.m * .8 }, { size: B.u(78), side: 'center', fg: C.fg, plate: false, qrbg: null, caption: K.cta, capFill: C.fg, cap: true });
    B.stack({ x: rect.x, y: rect.y + B.m * .4, w: rect.w, h: q.rect.h - B.m * .2 }, [
      { t: K.headline, role: 'head', size: 150, fill: C.fg, maxLines: 2, lh: 1 },
      { t: K.subline, size: 23, fill: C.muted, mt: 22, maxLines: 3, w: .6, ax: 'center' },
      { h: 2, mt: 34, draw: g => B.hline(g.x + g.w / 2 - g.s * 24, g.y, g.s * 48, C.accent, 2, { bleed: false }) },
      { t: K.details[0], role: 'label', size: 18, fill: C.fg, mt: 34, maxLines: 2 },
      { t: K.details[1], role: 'label', size: 18, fill: C.fg, mt: 8, maxLines: 1 },
      { t: K.details[2], size: 22, fill: C.muted, mt: 18, maxLines: 2, w: .7, ax: 'center' },
    ], { align: 'center', valign: 'middle', gap: 0, spread: true, spreadMax: 1.8 });
  },
});

// @@END
export const FLYER_TEMPLATES = D;
