// Design Studio: poster templates (18 x 24 in design size, re-flow to every poster size, square and story).
// Built with the layout kit in pages-print.js. Sample copy is fictional; every text, QR address and photo slot is editable.
import { defineTemplate, mix, alpha, chips, chipsH, features, cards } from './pages-print.js';

export const POSTER_CATS = [
  { id: 'typographic', label: 'Typographic minimal' },
  { id: 'event', label: 'Event and concert' },
  { id: 'movie', label: 'Movie style' },
  { id: 'quote', label: 'Quote and motivational' },
  { id: 'sale', label: 'Sale and promo' },
  { id: 'travel', label: 'Travel and art print' },
  { id: 'swiss', label: 'Swiss grid' },
  { id: 'retro', label: 'Retro' },
  { id: 'education', label: 'Education and infographic' },
  { id: 'realestate', label: 'Real estate' },
  { id: 'band', label: 'Band and gig' },
  { id: 'cafe', label: 'Cafe and menu' },
];

const D = [];
const T = def => D.push(defineTemplate(def, 'poster'));

// ---------------------------------------------------------------- TYPOGRAPHIC MINIMAL
T({
  id: 'make-room-type', name: 'Make Room', cat: 'typographic', tags: ['type only', 'minimal', 'manifesto', 'grey', 'swiss'],
  page: '18x24', pal: 'warm-grey', pair: 'swiss', colors: { accent: '#C8141A' },
  fonts: { head: { weight: 700, ls: -45, lh: .84, upper: false } },
  content: { headline: 'Make\nroom.', subline: 'A small manifesto for a calmer desk, a clearer head and a Saturday with nothing in it.', details: ['Print 04', 'Studio Hollis'] },
  layout(B, C, K) {
    B.setBg(C.bg);
    const hz = B.mode === 'l';
    B.rect(B.x0, B.y0, B.u(70), B.u(70), C.accent, { kind: 'ellipse', name: 'Dot', bleed: false });
    B.txt(K.details[0], B.x1 - B.u(300), B.y0 + B.u(8), B.u(300), { size: B.u(48), weight: 600, align: 'right', fill: C.fg, maxLines: 1, name: 'Edition' });
    B.stack({ x: B.x0, y: B.y0 + B.u(160), w: hz ? B.cw * .5 : B.cw * .62, h: B.ch * .22 }, [{ t: K.subline, size: 56, fill: C.fg, weight: 500, maxLines: 6 }], { grow: 1.1 });
    B.stack({ x: B.x0, y: B.y0 + B.ch * .3, w: B.cw, h: B.ch * .7 }, [
      { t: K.headline, role: 'head', size: 900, fill: C.fg, maxLines: 2, lh: .84 },
      { t: K.details[1], size: 48, weight: 600, fill: C.muted, mt: 40, maxLines: 1 },
    ], { valign: 'bottom', gap: 0, grow: 1.2 });
  },
});

T({
  id: 'specimen-glyph-a', name: 'Type Specimen', cat: 'typographic', tags: ['specimen', 'glyph', 'giant letter', 'font', 'editorial'],
  page: '18x24', pal: 'paper-ink', pair: 'swiss', colors: { accent: '#E5322D', bg: '#F7F4EE', fg: '#111111', muted: '#555555' },
  fonts: { head: { weight: 700, ls: -20, lh: .9, upper: false } },
  content: { headline: 'Atelier Grotesk', subline: 'A typeface in nine weights, drawn for posters and small print.', details: ['Aa Bb Cc Dd Ee Ff Gg', 'Light, Regular, Medium, Bold, Black'], glyph: 'A' },
  layout(B, C, K) {
    B.setBg(C.bg);
    const hz = B.mode === 'l', gs = Math.min(B.W * (hz ? .55 : 1.5), B.H * (hz ? 1.35 : .66));
    const g = B.txt(K.glyph, B.W - gs * .8, B.H - gs * .93, gs, { size: gs, role: 'head', weight: 700, fill: C.accent, align: 'left', maxLines: 1, name: 'Art: giant glyph', lh: 1 });
    g.fit = 'none'; g.h = gs; g.ls = 0;
    B.stack({ x: B.x0, y: B.y0, w: B.cw * (hz ? .45 : .8), h: B.ch * (hz ? .8 : .5) }, [
      { t: K.headline, role: 'head', size: 190, fill: C.fg, maxLines: 2 },
      { t: K.subline, size: 58, fill: C.fg, mt: 34, maxLines: 4, weight: 500, w: .8 },
      { t: K.details[0], size: 72, weight: 700, fill: C.fg, maxLines: 1, mt: 70 },
      { t: K.details[1], size: 46, fill: C.fg, weight: 500, mt: 14, maxLines: 2 },
    ], { gap: 0, grow: 1.1 });
  },
});

T({
  id: 'slow-down-circle', name: 'Slow Down', cat: 'typographic', tags: ['circle', 'curved text', 'calm', 'sage', 'wellbeing'],
  page: '18x24', colors: { bg: '#E6EEDF', fg: '#1E3320', accent: '#3F7A3B', muted: '#4D6049', soft: '#CFDDC5' }, pair: 'sage',
  fonts: { head: { weight: 400, ls: 160, upper: true, lh: 1 } },
  content: { headline: 'Slow down', subline: 'Look around', details: ['Breathe in. Breathe out.', 'Nothing here needs you yet.'] },
  layout(B, C, K) {
    B.setBg({ type: 'linear', angle: 180, stops: [[0, '#EEF3E8'], [1, '#C9D9BE']] });
    const hz = B.mode === 'l', R = Math.min(B.W * .36, B.H * (hz ? .27 : .24)), cx = B.W / 2, cy = hz ? B.H * .4 : B.H * .44;
    B.ring(cx - R * 1.28, cy - R * 1.28, R * 2.56, R * 2.56, C.fg, 3, { name: 'Outer ring' });
    B.ring(cx - R * 1.2, cy - R * 1.2, R * 2.4, R * 2.4, alpha(C.fg, .35), 1.5, { name: 'Inner ring' });
    const arcW = R * 2.1;
    const top = B.txt(K.headline, cx - arcW / 2, cy - R * 1.18, arcW, { size: R * .3, role: 'head', fill: C.fg, align: 'center', curve: 100, fit: true, name: 'Arc top' });
    const bot = B.txt(K.subline, cx - arcW / 2, cy + R * .14, arcW, { size: R * .3, role: 'head', fill: C.fg, align: 'center', curve: -100, fit: true, name: 'Arc bottom' });
    B.icon('sun', cx - R * .33, cy - R * .33, R * .66, C.accent, { sw: 1.1, name: 'Sun' });
    B.stack({ x: B.x0, y: cy + R * 1.5, w: B.cw, h: B.y1 - cy - R * 1.5 }, [
      { t: K.details[0], role: 'body', size: 64, fill: C.fg, weight: 500, maxLines: 2, upper: false, ls: 0 },
      { t: K.details[1], role: 'body', size: 48, fill: C.muted, mt: 14, maxLines: 2, upper: false, ls: 0 },
    ], { align: 'center', valign: 'middle', grow: 1.1 });
  },
});

// ---------------------------------------------------------------- EVENT AND CONCERT
T({
  id: 'riverlight-jazz', name: 'Riverlight Jazz', cat: 'event', tags: ['jazz', 'festival', 'concert', 'summer', 'night'],
  page: '18x24', colors: { bg: '#0B1B33', fg: '#F6EEDD', accent: '#F2B84B', muted: '#B5C2D6', soft: '#13294A' }, pair: 'atelier',
  fonts: { head: { weight: 400, ls: 0, upper: false, lh: .95 }, label: { font: 'jost', weight: 500, upper: true, ls: 260, lh: 1.2 } },
  content: { headline: 'Riverlight\nJazz Festival', subline: 'Three nights of music on the water.', details: ['Nova Quartet', 'Marisol Vega', 'The Tidewater Six', 'Ines & Oak'], cta: 'Scan for the schedule', when: 'Friday 8 to Sunday 10 August|Pier Park, Fairview|Free entry before 7pm' },
  layout(B, C, K) {
    B.setBg({ type: 'linear', angle: 180, stops: [[0, '#0B1B33'], [.6, '#16315A'], [1, '#2B4C7E']] });
    const hz = B.mode === 'l', sd = Math.min(B.W * (hz ? .3 : .46), B.H * (hz ? .3 : .27)), sx = B.W * (hz ? .74 : .5), sy = B.H * (hz ? .44 : .42);
    B.ellipse(sx - sd / 2, sy - sd / 2, sd, sd, { type: 'linear', angle: 180, stops: [[0, '#FFE29A'], [1, '#F2B84B']] }, { name: 'Sun' });
    const wy = sy + sd * .1, wh = B.H - wy;
    for (let i = 0; i < 4; i++) B.solid('waves', -B.W * .05, wy + wh * (.05 + i * .2), B.W * 1.1, wh * .5, mix('#16315A', '#0B1B33', i * .28), { name: 'Water', opacity: 1 });
    const rect = { x: B.x0, y: B.y0, w: B.cw, h: B.ch };
    const q = B.qrFoot(rect, { size: B.u(210), fg: '#0B1B33', plate: C.fg, caption: K.cta });
    const w3 = K.when.split('|');
    B.stack({ x: rect.x, y: q.card.y, w: q.card.x - rect.x - B.m * .4, h: q.card.h }, [
      { t: w3[0], role: 'head', size: 78, fill: C.accent, maxLines: 2 },
      { t: w3[1], size: 52, fill: C.fg, mt: 12, maxLines: 1, weight: 500 },
      { t: w3[2], size: 44, fill: C.muted, mt: 8, maxLines: 1 },
    ], { valign: 'bottom', grow: 1.1 });
    B.stack({ x: rect.x, y: rect.y, w: hz ? rect.w * .5 : rect.w, h: hz ? q.rect.h : q.rect.h * .36 }, [
      { t: K.headline, role: 'head', size: 330, fill: C.fg, maxLines: 3, align: hz ? 'left' : 'center' },
      { t: K.subline, size: 66, fill: C.accent, mt: 24, maxLines: 2, align: hz ? 'left' : 'center', italic: true, font: 'cormorant-garamond' },
    ], { gap: 0, grow: 1.1, valign: 'top', align: hz ? 'left' : 'center' });
    const lu = { x: hz ? rect.x : rect.x, y: hz ? rect.y + q.rect.h * .62 : sy + sd * .62, w: hz ? rect.w * .5 : rect.w, h: hz ? q.rect.h * .38 : q.rect.y + q.rect.h - sy - sd * .62 };
    B.stack(lu, K.details.map((d, i) => ({ t: d, role: 'head', size: 96, fill: C.fg, mt: i ? 14 : 0, maxLines: 1, align: hz ? 'left' : 'center' })), { align: hz ? 'left' : 'center', valign: 'middle', grow: 1.2 });
  },
});

T({
  id: 'lantern-night-market', name: 'Lantern Night Market', cat: 'event', tags: ['market', 'night', 'festival', 'lanterns', 'food'],
  page: '18x24', colors: { bg: '#170C16', fg: '#FFF1D6', accent: '#FF8A3D', muted: '#D8B8A0', soft: '#2A1626' }, pair: 'urban',
  fonts: { head: { weight: 400, upper: true, ls: 0, lh: .95 } },
  content: { headline: 'Lantern Night Market', subline: 'Street food, makers, music and a thousand small lights.', details: ['Every Friday in September, 6 to 11pm', 'Canal Street, Old Quarter'], cta: 'Scan for stall list' },
  layout(B, C, K) {
    B.setBg({ type: 'linear', angle: 180, stops: [[0, '#2A1030'], [1, '#170C16']] });
    const n = B.mode === 'l' ? 7 : 5, span = B.W - B.m * 2, sp = span / n;
    for (let i = 0; i < n; i++) {
      const cx = B.m + sp * (i + .5), drop = B.H * (B.mode === 'l' ? .06 : .045) + (i % 2 ? B.H * .035 : 0) + (i % 3 === 0 ? B.H * .02 : 0), lw = Math.min(sp * .62, B.H * .09), lh = lw * 1.25;
      B.vline(cx, -20, drop + 20, alpha(C.fg, .5), 3, { bleed: false });
      B.rect(cx - lw * .28, drop, lw * .56, lw * .1, '#B2832F', { radius: 4, name: 'Cap', bleed: false });
      B.ellipse(cx - lw / 2, drop + lw * .08, lw, lh, { type: 'radial', cx: .5, cy: .45, stops: [[0, '#FFD08A'], [.55, '#FF8A3D'], [1, '#D6342B']] }, { name: 'Lantern' });
      B.rect(cx - lw * .28, drop + lw * .08 + lh - lw * .02, lw * .56, lw * .1, '#B2832F', { radius: 4, name: 'Cap', bleed: false });
      B.vline(cx, drop + lw * .16 + lh, lw * .35, '#FF8A3D', 4, { bleed: false });
    }
    const rect = { x: B.x0, y: B.H * (B.mode === 'l' ? .3 : .26), w: B.cw, h: B.y1 - B.H * (B.mode === 'l' ? .3 : .26) };
    const q = B.qrFoot(rect, { size: B.u(200), fg: '#170C16', plate: C.fg, caption: K.cta });
    B.stack({ x: rect.x, y: q.card.y, w: q.card.x - rect.x - B.m * .4, h: q.card.h }, [
      { t: K.details[0], size: 72, weight: 700, fill: C.accent, maxLines: 2, role: 'body' },
      { t: K.details[1], size: 60, fill: C.fg, mt: 12, maxLines: 2, icon: 'map-pin', iconColor: C.accent },
    ], { valign: 'bottom', grow: 1.1 });
    B.stack(q.rect, [
      { t: K.headline, role: 'head', size: 420, fill: C.fg, maxLines: 3, lh: .95 },
      { t: K.subline, size: 66, fill: C.muted, mt: 40, maxLines: 3, w: B.mode === 'l' ? .7 : .86 },
    ], { gap: 0, valign: 'top', grow: 1.2 });
  },
});

T({
  id: 'yoga-in-the-park', name: 'Yoga in the Park', cat: 'event', tags: ['yoga', 'outdoor', 'wellness', 'community', 'summer'],
  page: '18x24', colors: { bg: '#FFF1E4', fg: '#2B3A2A', accent: '#3E7A52', muted: '#4F6350', soft: '#FFD9BE' }, pair: 'bloom',
  fonts: { head: { weight: 400, upper: false, ls: -10, lh: .98 } },
  content: { headline: 'Yoga in the Park', subline: 'A free sunrise session for every level. Bring a mat and a friend.', details: ['Saturdays in June, 7am', 'Fairview Park, by the bandstand'], cta: 'Scan to join' },
  layout(B, C, K) {
    B.setBg({ type: 'linear', angle: 180, stops: [[0, '#FFF1E4'], [.7, '#FFD9BE'], [1, '#F6AE8C']] });
    const hz = B.mode === 'l', hor = B.H * (hz ? .86 : .66), sd = Math.min(B.W * .42, B.H * .28), sx = B.W * (hz ? .72 : .5);
    B.ellipse(sx - sd / 2, hor - sd * .82, sd, sd, { type: 'linear', angle: 180, stops: [[0, '#FFE3B0'], [1, '#FF9A5A']] }, { name: 'Sun' });
    B.ellipse(-B.W * .2, hor - B.H * .035, B.W * .9, B.H * .22, '#7EB28A', { name: 'Hill', bleed: false });
    B.ellipse(B.W * .3, hor - B.H * .02, B.W * .95, B.H * .2, '#5E9C6B', { name: 'Hill', bleed: false });
    B.rect(0, hor + B.H * .04, B.W, B.H - hor - B.H * .04, '#3E7A52', { name: 'Ground' });
    const q = B.qrFoot({ x: B.x0, y: hor + B.H * .05, w: B.cw, h: B.H - hor - B.H * .05 - B.m * .6 }, { size: Math.min(B.u(180), (B.H - hor) * .55), fg: '#2B3A2A', plate: '#FFF1E4', caption: K.cta });
    B.stack({ x: B.x0, y: hor + B.H * .05, w: q.card.x - B.x0 - B.m * .4, h: B.H - hor - B.H * .05 - B.m * .6 }, [
      { t: K.details[0], role: 'head', size: 84, fill: '#FFF1E4', maxLines: 1 },
      { t: K.details[1], size: 52, fill: '#FFF1E4', mt: 12, maxLines: 2, weight: 500 },
    ], { valign: 'middle', grow: 1.1 });
    B.stack({ x: B.x0, y: B.y0, w: hz ? B.cw * .5 : B.cw, h: hz ? hor - B.y0 - B.m : hor - sd * .82 - B.y0 - B.m * .3 }, [
      { t: K.headline, role: 'head', size: 380, fill: C.fg, maxLines: 3 },
      { t: K.subline, size: 62, fill: '#2B3A2A', mt: 32, maxLines: 3, w: hz ? 1 : .8 },
    ], { gap: 0, valign: 'middle', grow: 1.1 });
  },
});

// ---------------------------------------------------------------- MOVIE STYLE
T({
  id: 'the-last-lighthouse', name: 'The Last Lighthouse', cat: 'movie', tags: ['film', 'cinema', 'drama', 'night', 'cinematic'],
  page: '18x24', colors: { bg: '#060A14', fg: '#F2EBD8', accent: '#F2C14E', muted: '#AEB8CC', soft: '#101A30' }, pair: 'poster',
  fonts: { head: { font: 'bebas-neue', weight: 400, upper: true, ls: 140, lh: .95 }, label: { font: 'montserrat', weight: 500, upper: true, ls: 200, lh: 1.3 } },
  content: { headline: 'The Last Lighthouse', subline: 'Some lights are meant to be left on.', details: ['A film by Marta Quill', 'Starring Elias Brandt and June Okafor', 'Written by Tomas Reyes and Marta Quill', 'Music by Halden Cole'], when: 'In cinemas 14 November' },
  layout(B, C, K) {
    B.setBg({ type: 'radial', cx: .5, cy: .42, stops: [[0, '#2A3E66'], [.5, '#0F1A33'], [1, '#050810']] });
    const hz = B.mode === 'l';
    const hor = B.H * (hz ? .66 : .63), lx = B.W * (hz ? .3 : .5), lh = B.H * (hz ? .5 : .36), lw = lh * .32, ly = hor - lh;
    // beam
    const L = B.W * .75, spread = B.H * .26;
    B.rect(lx + L / 2 - spread / 2 + lw * .1, ly + lh * .1 - L / 2, spread, L, { type: 'linear', angle: 0, stops: [[0, '#FFF2C4c0'], [1, '#FFF2C400']] }, { kind: 'triangle', rot: 90, name: 'Beam', bleed: false });
    B.rect(lx - lw / 2, ly, lw, lh, '#04070D', { kind: 'path', d: 'M30 100 L39 34 L61 34 L70 100 Z M32 34 H68 V27 H32 Z M40 27 V12 H60 V27 Z M38 12 L50 0 L62 12 Z', name: 'Lighthouse', bleed: false });
    B.rect(lx - lw * .06, ly + lh * .15, lw * .12, lh * .06, '#FFE7A0', { name: 'Lamp', bleed: false, radius: 3 });
    B.rect(0, hor, B.W, B.H - hor, '#03050B', { name: 'Sea' });
    for (let i = 0; i < 4; i++) B.hline(0, hor + B.H * (.012 + i * .02), B.W, alpha(C.muted, .22 - i * .04), 3, { bleed: false });
    B.txt(K.subline, B.x0, B.y0, B.cw, { size: B.u(60), role: 'label', upper: false, ls: 40, weight: 400, fill: C.muted, align: 'center', italic: true, maxLines: 2, name: 'Tagline' });
    const title = { x: B.x0, y: hor + B.H * .045, w: B.cw, h: B.H * (hz ? .12 : .12) };
    B.stack(title, [{ t: K.headline, role: 'head', size: 360, fill: C.fg, maxLines: 1, align: 'center' }], { align: 'center', valign: 'top', grow: 1.2, gap: 0 });
    const cred = { x: B.x0, y: title.y + title.h + B.m * .3, w: B.cw, h: B.y1 - title.y - title.h - B.m * .3 };
    B.stack(cred, [
      { t: K.details[1], role: 'label', size: 42, fill: C.fg, maxLines: 1, weight: 600 },
      { t: K.details[0] + '   ' + K.details[3], role: 'label', size: 36, fill: C.muted, mt: 14, maxLines: 1 },
      { t: K.when, role: 'head', size: 120, fill: C.accent, mt: 34, maxLines: 1 },
    ], { align: 'center', valign: 'top', grow: 1.1, gap: 0 });
  },
});

T({
  id: 'paper-moons-film', name: 'Paper Moons', cat: 'movie', tags: ['film', 'romance', 'illustrated', 'teal', 'paper cut'],
  page: '18x24', colors: { bg: '#0E4D5C', fg: '#FFF1D6', accent: '#FB8B24', muted: '#BFE0DC', soft: '#0B3C48' }, pair: 'marquee',
  fonts: { head: { weight: 400, upper: false, ls: -10, lh: .95 }, label: { font: 'poppins', weight: 500, upper: true, ls: 220, lh: 1.3 } },
  content: { headline: 'Paper Moons', subline: 'A love story told in the dark.', details: ['A film by Ada Lindqvist', 'Opens 6 March'] },
  layout(B, C, K) {
    B.setBg('#0E4D5C');
    const hz = B.mode === 'l', d = Math.min(B.W * (hz ? .4 : .78), B.H * .5), cx = B.W * (hz ? .72 : .5), cy = B.H * (hz ? .44 : .4);
    B.ellipse(cx - d * .56, cy - d * .56, d * 1.12, d * 1.12, '#126A7A', { name: 'Moon halo' });
    B.ellipse(cx - d / 2, cy - d / 2, d, d, '#FFF1D6', { name: 'Moon' });
    B.ellipse(cx - d * .1, cy - d * .5, d * .6, d * .6, '#FB8B24', { name: 'Moon shadow', opacity: .0 });
    B.ellipse(cx - d * .26, cy - d * .12, d * .22, d * .22, '#F2DDB8', { name: 'Crater' }); B.ellipse(cx + d * .1, cy + d * .18, d * .15, d * .15, '#F2DDB8', { name: 'Crater' }); B.ellipse(cx + d * .14, cy - d * .24, d * .1, d * .1, '#F2DDB8', { name: 'Crater' });
    const hy = B.H * (hz ? .66 : .6);
    B.solid('peaks-bands', -B.W * .1, hy - B.H * .12, B.W * 1.2, B.H * .3, '#0B3C48', { name: 'Hills far' });
    B.solid('peaks', -B.W * .2, hy - B.H * .03, B.W * 1.1, B.H * .26, '#082C36', { name: 'Hills near' });
    B.rect(0, hy + B.H * .1, B.W, B.H - hy - B.H * .1, '#06222B', { name: 'Ground' });
    B.stack({ x: B.x0, y: hy + B.H * .1 + B.m * .3, w: B.cw, h: B.y1 - hy - B.H * .1 - B.m * .3 }, [
      { t: K.headline, role: 'head', size: 380, fill: C.fg, maxLines: 1, align: 'center' },
      { t: K.subline, size: 64, fill: C.muted, mt: 14, maxLines: 1, italic: true, font: 'lora', align: 'center' },
      { t: K.details[0], role: 'label', size: 40, fill: C.fg, mt: 40, maxLines: 1, align: 'center' },
      { t: K.details[1], role: 'head', size: 90, fill: C.accent, mt: 16, maxLines: 1, align: 'center' },
    ], { align: 'center', valign: 'middle', gap: 0, grow: 1.1 });
  },
});

// ---------------------------------------------------------------- QUOTE AND MOTIVATIONAL
T({
  id: 'start-before-ready', name: 'Start Before You Are Ready', cat: 'quote', tags: ['quote', 'motivation', 'plum', 'serif', 'office'],
  page: '18x24', colors: { bg: '#2B1230', fg: '#FFFFFF', accent: '#F5A3C7', muted: '#E6C3DA', soft: '#4B1A47' }, pair: 'journal',
  fonts: { head: { weight: 400, upper: false, ls: -15, lh: .98 } },
  content: { headline: 'Start before\nyou\'re ready.', subline: 'A reminder for Monday mornings, big launches and first drafts.', details: ['Good work is rarely finished.', 'It is only handed in.'] },
  layout(B, C, K) {
    B.setBg({ type: 'linear', angle: 150, stops: [[0, '#7A2E5E'], [.5, '#4B1A47'], [1, '#1E0B2B']] });
    const hz = B.mode === 'l', R = Math.min(B.W, B.H) * .62;
    B.ring(B.W - R * .62, -R * .38, R, R, alpha(C.accent, .55), 3, { name: 'Ring', bleed: false });
    B.ring(B.W - R * .52, -R * .28, R * .8, R * .8, alpha(C.accent, .3), 2, { name: 'Ring', bleed: false });
    const q = B.txt('“', B.x0 - B.u(20), B.y0 - B.u(120), B.u(700), { size: B.u(900), role: 'head', fill: C.accent, maxLines: 1, name: 'Art: quote mark', lh: 1 }); q.fit = 'none'; q.h = B.u(900);
    B.stack({ x: B.x0, y: B.y0 + B.ch * (hz ? .2 : .26), w: B.cw, h: B.ch * (hz ? .8 : .74) }, [
      { t: K.headline, role: 'head', size: 460, fill: C.fg, maxLines: 3, lh: .98 },
      { h: 40, mt: 60, draw: g => B.solid('div-wave', g.x, g.y, g.h * 10, g.h, C.accent, { name: 'Wave' }) },
      { t: K.subline, size: 64, fill: C.muted, mt: 40, maxLines: 3, w: hz ? .6 : .8, role: 'body' },
      { t: K.details[0] + ' ' + K.details[1], size: 52, fill: C.accent, mt: 24, maxLines: 2, w: .8, role: 'body', italic: true, font: 'dm-serif-display' },
    ], { gap: 0, valign: 'bottom', grow: 1.2 });
  },
});

T({
  id: 'small-steps-oceans', name: 'Small Steps', cat: 'quote', tags: ['quote', 'script', 'sailing', 'warm', 'inspiration'],
  page: '18x24', colors: { bg: '#F6EAD7', fg: '#2A1E10', accent: '#8A5A2B', muted: '#5C4630', soft: '#E2C79A' }, pair: 'cafe',
  fonts: { head: { weight: 400, ls: 0, upper: false, lh: 1.1 } },
  content: { headline: 'Small steps', subline: 'still cross oceans.', details: ['Keep going, one tide at a time.'] },
  layout(B, C, K) {
    B.setBg({ type: 'linear', angle: 180, stops: [[0, '#F9F0E0'], [.6, '#EBD3A8'], [1, '#D3AB72']] });
    const hz = B.mode === 'l', d = Math.min(B.W * .5, B.H * .34), cx = hz ? B.W * .72 : B.W / 2, cy = hz ? B.H * .4 : B.H * .3;
    B.ellipse(cx - d / 2, cy - d / 2, d, d, alpha('#F2B66B', .55), { name: 'Sun' });
    B.icon('sailboat', cx - d * .3, cy - d * .3, d * .6, C.fg, { sw: 1.05, name: 'Boat' });
    const wy = B.H * (hz ? .8 : .74);
    for (let i = 0; i < 3; i++) B.solid('waves', -B.W * .05, wy + i * B.H * .06, B.W * 1.1, B.H * .24, mix('#8A5A2B', '#2A1E10', i * .35), { name: 'Waves', opacity: .9 - i * .1 });
    B.stack({ x: B.x0, y: hz ? B.y0 : cy + d * .55, w: hz ? B.cw * .5 : B.cw, h: hz ? B.ch : wy - cy - d * .55 - B.m * .2 }, [
      { t: K.headline, role: 'head', size: 420, fill: C.fg, maxLines: 2, align: hz ? 'left' : 'center' },
      { t: K.subline, role: 'body', font: 'lora', italic: true, size: 160, fill: '#5A3A18', mt: 4, maxLines: 2, align: hz ? 'left' : 'center' },
      { t: K.details[0], role: 'body', size: 60, fill: '#5A3A18', mt: 40, maxLines: 2, weight: 500, align: hz ? 'left' : 'center' },
    ], { align: hz ? 'left' : 'center', valign: 'middle', gap: 0, grow: 1.1 });
  },
});

// ---------------------------------------------------------------- SALE AND PROMO
T({
  id: 'grand-opening-confetti', name: 'Grand Opening', cat: 'sale', tags: ['grand opening', 'new shop', 'celebration', 'confetti', 'launch'],
  page: '18x24', colors: { bg: '#2A2AE0', fg: '#FFFFFF', accent: '#FFD93D', muted: '#D6D6FF', soft: '#3A3AF0' }, pair: 'marquee',
  fonts: { head: { weight: 400, upper: false, ls: -10, lh: .92 } },
  content: { headline: 'Grand\nOpening', subline: 'Greenleaf Home & Garden', details: ['This Saturday', 'Doors open at 10am, 24 Mill Road', 'Free gift for the first 100 guests'], cta: 'Scan for the day\'s programme' },
  layout(B, C, K) {
    B.setBg(C.bg);
    B.pattern('confetti', 0, 0, B.W, B.H, { colors: { bg: C.bg, fg: '#FFD93D', accent: '#FF5C8A' }, opacity: .5, k: 1.6 });
    const hz = B.mode === 'l';
    const rect = { x: B.x0, y: B.y0, w: B.cw, h: B.ch };
    const q = B.qrFoot(rect, { size: B.u(210), fg: '#2A2AE0', plate: '#ffffff', caption: K.cta });
    const bd = Math.min(B.W * (hz ? .2 : .34), B.H * .24), R = q.rect;
    const rw = Math.min(B.cw * (hz ? .46 : .66), B.u(1100)), rh = rw * .34, ry = hz ? R.y + R.h * .72 : R.y + R.h * .6;
    B.stack({ x: B.x0, y: R.y, w: hz ? B.cw * .66 : B.cw, h: (hz ? R.h * .7 : R.h * .56) }, [
      { t: K.subline, role: 'body', weight: 700, size: 60, fill: C.accent, maxLines: 1, upper: true, ls: 160 },
      { t: K.headline, role: 'head', size: 560, fill: C.fg, maxLines: 2, mt: 14, lh: .9 },
    ], { gap: 0, grow: 1.2, valign: 'top' });
    B.solid('ribbon', B.x0, ry, rw, rh, C.accent, { name: 'Ribbon' });
    B.stack({ x: B.x0 + rw * .2, y: ry + rh * .14, w: rw * .6, h: rh * .62 }, [{ t: K.details[0], role: 'head', size: 120, fill: '#2A2AE0', maxLines: 1, align: 'center' }], { align: 'center', valign: 'middle', grow: 1.0, gap: 0 });
    B.badge(B.x1 - bd * .55, hz ? B.y0 + bd * .62 : Math.min(ry + rh * .5, q.card.y - bd * .55), bd, [
      { t: 'FREE', role: 'head', size: 190, fill: '#2A2AE0', maxLines: 1 },
      { t: 'gift for the first 100', role: 'body', weight: 700, size: 50, fill: '#2A2AE0', mt: 0, maxLines: 2 },
    ], { fill: C.accent, rot: 9, shape: 'burst-16' });
    B.stack({ x: rect.x, y: q.card.y, w: q.card.x - rect.x - B.m * .4, h: q.card.h }, [
      { t: K.details[1], size: 60, weight: 700, fill: C.fg, maxLines: 2 },
      { t: K.details[2], size: 52, fill: C.muted, mt: 10, maxLines: 2 },
    ], { valign: 'bottom', grow: 1.1 });
  },
});

T({
  id: 'sidewalk-sale-tag', name: 'Sidewalk Sale', cat: 'sale', tags: ['sale', 'vintage', 'shop', 'handmade', 'tag'],
  page: '18x24', pal: 'sienna', pair: 'marker', colors: { accent: '#A24E1C', soft: '#E6D7C3' },
  fonts: { head: { font: 'permanent-marker', weight: 400, upper: false, ls: 0, lh: 1.05 } },
  content: { headline: 'Sidewalk Sale', subline: 'Everything outside, everything priced to move.', details: ['Books, 2 for $5', 'Plants from $3', 'Frames $10 and under', 'Vinyl records $4'], cta: 'Scan for the map', when: 'Saturday 12 July, 9am to 3pm|Corner Shelf, 5 Weaver Street', tag: '50%' },
  layout(B, C, K) {
    B.setBg(C.bg);
    B.pattern('stipple', 0, 0, B.W, B.H, { colors: { bg: C.bg, fg: '#C9B79A', accent: '#C9B79A' }, opacity: .5, k: 1.5 });
    const hz = B.mode === 'l';
    const rect = { x: B.x0, y: B.y0, w: B.cw, h: B.ch };
    const q = B.qrFoot(rect, { size: B.u(200), fg: C.fg, plate: '#ffffff', caption: K.cta });
    const w2 = K.when.split('|');
    B.stack({ x: rect.x, y: q.card.y, w: q.card.x - rect.x - B.m * .4, h: q.card.h }, [
      { t: w2[0], size: 66, weight: 700, fill: C.fg, maxLines: 2, role: 'body', font: 'lora' },
      { t: w2[1], size: 52, fill: C.muted, mt: 10, maxLines: 2, role: 'body', font: 'lora' },
    ], { valign: 'bottom', grow: 1.1 });
    const td = Math.min(B.W * (hz ? .22 : .48), B.H * .34);
    B.solid('tag', B.x1 - td * .98, q.rect.y + q.rect.h * (hz ? .04 : .3), td, td, C.accent, { rot: 12, name: 'Price tag' });
    B.stack({ x: B.x1 - td * .98 + td * .12, y: q.rect.y + q.rect.h * (hz ? .04 : .3) + td * .3, w: td * .76, h: td * .5 }, [
      { t: K.tag, role: 'head', size: 240, fill: '#FFF3E0', maxLines: 1, align: 'center' },
      { t: 'off', role: 'body', font: 'lora', italic: true, size: 80, fill: '#FFF3E0', mt: -10, maxLines: 1, align: 'center' },
    ], { align: 'center', valign: 'middle', gap: 0, grow: 1.1 });
    const left = B.mode === 'l' ? { x: rect.x, y: rect.y, w: rect.w * .62, h: q.rect.h } : { x: rect.x, y: rect.y, w: rect.w, h: q.rect.h };
    B.stack(left, [
      { t: K.headline, role: 'head', size: 400, fill: C.fg, maxLines: 2, lh: 1 },
      { t: K.subline, size: 64, fill: C.muted, mt: 26, maxLines: 2, w: hz ? 1 : .5, role: 'body', font: 'lora', italic: true },
      ...K.details.map((d, i) => ({ h: 96, mt: i ? 0 : 40, draw: g => { B.txt(d, g.x, g.y + g.h * .12, g.w * (hz ? .9 : .5), { size: g.s * 56, role: 'body', font: 'lora', weight: 700, fill: C.fg, maxLines: 1, name: d }); B.hline(g.x, g.y + g.h, g.w * (hz ? .9 : .5), alpha(C.fg, .3), 2, { bleed: false }); } })),
    ], { gap: 0, grow: 1.1 });
  },
});

// ---------------------------------------------------------------- TRAVEL AND ART PRINT
T({
  id: 'lisbon-sun-print', name: 'Lisbon Print', cat: 'travel', tags: ['travel', 'city print', 'sun', 'wall art', 'geometric'],
  page: '18x24', colors: { bg: '#F9E4A6', fg: '#0F3B52', accent: '#F26B3A', muted: '#2D5A70', soft: '#F4D27A' }, pair: 'poster',
  fonts: { head: { font: 'bebas-neue', weight: 400, upper: true, ls: 180, lh: 1 } },
  content: { headline: 'Lisbon', subline: 'Portugal', details: ['38.7223 N, 9.1393 W'] },
  layout(B, C, K) {
    B.setBg({ type: 'linear', angle: 180, stops: [[0, '#FBEFC4'], [1, '#F6D984']] });
    const hz = B.mode === 'l', d = Math.min(B.W * (hz ? .36 : .58), B.H * .36), cx = hz ? B.W * .7 : B.W / 2, cy = hz ? B.H * .42 : B.H * .47;
    B.ellipse(cx - d / 2, cy - d / 2, d, d, C.accent, { name: 'Sun' });
    const by = B.H * (hz ? .62 : .55);
    B.solid('peaks-bands', -B.W * .1, by - B.H * .05, B.W * 1.2, B.H * .45, '#2D7A8C', { name: 'Hills' });
    B.solid('arches', -B.W * .02, B.H - B.W * 1.04 * .4 - B.m * .5, B.W * 1.04, B.W * 1.04 * .4, C.fg, { name: 'Arcade' });
    B.solid('arches', B.W * .18, B.H - B.W * .6 * .4 - B.m * .3, B.W * .6, B.W * .6 * .4, mix(C.fg, '#ffffff', .12), { name: 'Arcade', opacity: .0 });
    B.rect(0, B.H - B.m * .5, B.W, B.m * .5 + 20, C.fg, { name: 'Ground' });
    B.stack({ x: B.x0, y: B.y0, w: hz ? B.cw * .5 : B.cw, h: hz ? B.ch : cy - d / 2 - B.y0 - B.m * .3 }, [
      { t: K.headline, role: 'head', size: 640, fill: C.fg, maxLines: 1, align: hz ? 'left' : 'center' },
      { t: K.subline + '   ' + K.details[0], role: 'body', weight: 600, size: 56, fill: C.muted, mt: 14, maxLines: 1, upper: true, ls: 220, align: hz ? 'left' : 'center' },
    ], { align: hz ? 'left' : 'center', valign: 'top', gap: 0, grow: 1.1 });
  },
});

T({
  id: 'dolomites-peaks-print', name: 'Dolomites Print', cat: 'travel', tags: ['mountains', 'alpine', 'wall art', 'layers', 'dusk'],
  page: '18x24', colors: { bg: '#1B2A4A', fg: '#FFF4E4', accent: '#FFB070', muted: '#C9D3E8', soft: '#2A3F6B' }, pair: 'maison',
  fonts: { head: { weight: 400, upper: true, ls: 260, lh: 1 }, label: { font: 'jost', weight: 500, upper: true, ls: 300, lh: 1.3 } },
  content: { headline: 'Dolomites', subline: 'Italy', details: ['Marmolada, 3,343 m', 'Northern Italian Alps'] },
  layout(B, C, K) {
    B.setBg({ type: 'linear', angle: 180, stops: [[0, '#1B2A4A'], [.5, '#6A5A86'], [.8, '#F29B7D'], [1, '#FFD2A0']] });
    const hz = B.mode === 'l', d = Math.min(B.W * .3, B.H * .24);
    B.ellipse(B.W * (hz ? .66 : .62) - d / 2, B.H * (hz ? .36 : .34) - d / 2, d, d, '#FFF1D2', { name: 'Moon', opacity: .95 });
    const layers = [['peaks-sun', .46, '#9A7AA0', .18], ['peaks', .38, '#5A4E86', .28], ['peaks-bands', .3, '#2D2B5C', .38], ['peaks', .26, '#161C3A', .5]];
    layers.forEach(([id, h, col, off], i) => B.solid(id, -B.W * .1 + i * B.W * .03, B.H * (hz ? .82 : .72) - B.H * h + B.H * off * .08, B.W * 1.2, B.H * h, col, { name: 'Peaks', flipX: i % 2 === 1 }));
    B.rect(0, B.H * (hz ? .84 : .76), B.W, B.H, '#161C3A', { name: 'Foreground' });
    B.stack({ x: B.x0, y: B.H * (hz ? .86 : .78), w: B.cw, h: B.y1 - B.H * (hz ? .86 : .78) }, [
      { t: K.headline, role: 'head', size: 300, fill: C.fg, maxLines: 1, align: 'center' },
      { t: K.details[0] + '   ' + K.subline, role: 'label', size: 46, fill: C.accent, mt: 16, maxLines: 1, align: 'center' },
    ], { align: 'center', valign: 'middle', gap: 0, grow: 1.1 });
    B.txt(K.details[1], B.x0, B.y0, B.cw, { size: B.u(48), role: 'label', fill: C.fg, align: 'center', maxLines: 1, name: 'Top label', opacity: .9 });
  },
});

// ---------------------------------------------------------------- SWISS GRID
T({
  id: 'type-and-form-exhibition', name: 'Type and Form', cat: 'swiss', tags: ['swiss', 'grid', 'exhibition', 'red', 'museum'],
  page: '18x24', pal: 'paper-ink', pair: 'swiss', colors: { accent: '#E2231A', muted: '#444444', bg: '#FFFFFF', fg: '#000000' },
  fonts: { head: { weight: 700, ls: -40, lh: .88, upper: false }, label: { font: 'inter', weight: 600, upper: false, ls: 0, lh: 1.25 } },
  content: { headline: 'Type\n& Form', subline: 'An exhibition of grids, letters and negative space in Swiss-influenced graphic design.', details: ['Museum of Applied Arts', '12 September to 30 November', 'Tuesday to Sunday, 10 to 6', 'Free admission on Thursdays'], cta: 'Scan for programme' },
  layout(B, C, K) {
    B.setBg(C.bg);
    const hz = B.mode === 'l', cols = hz ? 8 : 6, cw = B.cw / cols;
    for (let i = 0; i <= cols; i++) B.vline(B.x0 + cw * i, B.y0, B.ch, alpha('#000000', .1), 2, { bleed: false, name: 'Grid line' });
    const rd = cw * 3;
    B.ellipse(B.x1 - rd, B.y0, rd, rd, C.accent, { name: 'Red disc' });
    const q = B.qrFoot({ x: B.x0 + cw * (hz ? 5 : 3), y: B.y0, w: cw * (hz ? 3 : 3), h: B.ch }, { size: B.u(180), fg: '#000000', plate: '#ffffff', caption: K.cta, side: 'right', radius: 0 });
    B.rect(q.card.x, q.card.y, q.card.w, q.card.h, null, { stroke: { color: '#000000', w: 3 }, bleed: false, name: 'QR outline' });
    B.stack({ x: B.x0, y: B.y0, w: cw * (hz ? 3.6 : 2.7), h: B.ch * .35 }, [
      { t: K.details[0], role: 'label', size: 54, weight: 700, fill: '#000000', maxLines: 2 },
      { t: K.details[1], role: 'label', size: 54, fill: '#000000', mt: 10, maxLines: 2 },
      { t: K.details[2], role: 'label', size: 44, fill: C.muted, mt: 36, maxLines: 2 },
      { t: K.details[3], role: 'label', size: 44, fill: C.muted, mt: 6, maxLines: 2 },
    ], { gap: 0, grow: 1.1 });
    B.stack({ x: B.x0, y: B.y0 + B.ch * (hz ? .38 : .44), w: B.cw, h: B.ch * (hz ? .62 : .56) }, [
      { t: K.headline, role: 'head', size: 900, fill: '#000000', maxLines: 2, lh: .88 },
      { t: K.subline, role: 'label', size: 56, fill: '#000000', mt: 40, maxLines: 4, w: hz ? .4 : .5 },
    ], { gap: 0, valign: 'bottom', grow: 1.15 });
  },
});

T({
  id: 'space-in-motion-lectures', name: 'Space in Motion', cat: 'swiss', tags: ['swiss', 'modular', 'lecture series', 'architecture', 'blue'],
  page: '18x24', pal: 'paper-ink', pair: 'swiss', colors: { accent: '#1F4FD8', bg: '#F4F2EE', fg: '#0A0A0A', muted: '#4A4A4A', soft: '#E4E1DA' },
  fonts: { head: { weight: 700, ls: -30, lh: .92, upper: false }, label: { font: 'inter', weight: 600, upper: false, ls: 0, lh: 1.2 } },
  content: { headline: 'Space in\nMotion', subline: 'Architecture lecture series', details: ['4 Mar|Light and mass', '11 Mar|Cities on foot', '18 Mar|Rooms for rain', '25 Mar|Building with timber', '1 Apr|The quiet stair', '8 Apr|Open studio night'], cta: 'Scan to reserve', where: 'Tuesdays, 7pm, Hall B, School of Design' },
  layout(B, C, K) {
    B.setBg(C.bg);
    const hz = B.mode === 'l', cols = hz ? 6 : 3, n = 6, rows = Math.ceil(n / cols);
    const gx = B.x0, gw = B.cw, top = B.y0 + B.ch * (hz ? .42 : .36), gh = B.y1 - top - B.ch * .07, cw = gw / cols, ch = gh / rows;
    const tiles = [[C.accent, '#ffffff'], ['#0A0A0A', '#ffffff'], [C.soft, '#0A0A0A'], ['#F2C230', '#0A0A0A'], [C.soft, '#0A0A0A'], [C.accent, '#ffffff']];
    K.details.slice(0, n).forEach((d, i) => {
      const r = d.split('|'), x = gx + (i % cols) * cw, y = top + Math.floor(i / cols) * ch, [bgc, fg] = tiles[i];
      B.rect(x, y, cw, ch, bgc, { name: 'Tile', bleed: false });
      B.stack({ x: x + cw * .08, y: y + ch * .08, w: cw * .84, h: ch * .84 }, [
        { t: r[0], role: 'head', size: 150, fill: fg, maxLines: 1 },
        { t: r[1], role: 'label', size: 56, fill: fg, mt: 12, maxLines: 3 },
      ], { gap: 0, grow: 1.1, valign: 'bottom' });
    });
    B.stack({ x: B.x0, y: B.y0, w: B.cw * (hz ? .7 : 1), h: top - B.y0 - B.m * .3 }, [
      { t: K.headline, role: 'head', size: 620, fill: C.fg, maxLines: 2, lh: .9 },
    ], { gap: 0, valign: 'top', grow: 1.2 });
    const qq = B.u(150);
    B.stack({ x: B.x0, y: B.y1 - B.ch * .05, w: B.cw, h: B.ch * .05 }, [{ t: K.where + '   ' + K.subline, role: 'label', size: 46, fill: C.muted, maxLines: 1 }], { valign: 'bottom', grow: 1.2 });
  },
});

// ---------------------------------------------------------------- RETRO
T({
  id: 'roller-disco-seventies', name: 'Roller Disco', cat: 'retro', tags: ['70s', 'disco', 'retro', 'rainbow', 'party'],
  page: '18x24', colors: { bg: '#FFF1D6', fg: '#3B1F14', accent: '#E94F37', muted: '#6B4636', soft: '#F7D8A0' }, pair: 'jukebox',
  fonts: { head: { weight: 400, upper: true, ls: 0, lh: .9 } },
  content: { headline: 'Roller\nDisco', subline: 'Saturday nights at the Starlight Rink', details: ['Skates for hire, lights down at 8pm', 'Every Saturday, 8pm to midnight', '77 Starlight Parade'], cta: 'Scan for tickets' },
  layout(B, C, K) {
    B.setBg(C.bg);
    const hz = B.mode === 'l', hor = B.H * (hz ? .8 : .72), cx = hz ? B.W * .72 : B.W / 2, R = Math.min(B.W * (hz ? .3 : .62), B.H * .36);
    ['#E94F37', '#F6A02D', '#F7D154', '#3BB273', '#2F7EC4'].forEach((col, i) => { const r = R * (1 - i * .17); B.ellipse(cx - r, hor - r, r * 2, r * 2, col, { name: 'Arc', bleed: false }); });
    B.ellipse(cx - R * .12, hor - R * .12, R * .24, R * .24, C.bg, { name: 'Arc centre' });
    B.rect(0, hor, B.W, B.H - hor, C.fg, { name: 'Floor' });
    const q = B.qrFoot({ x: B.x0, y: hor + B.m * .3, w: B.cw, h: B.H - hor - B.m * .6 }, { size: Math.min(B.u(190), (B.H - hor) * .52), fg: C.fg, plate: C.bg, caption: K.cta });
    B.stack({ x: B.x0, y: hor + B.m * .3, w: q.card.x - B.x0 - B.m * .4, h: B.H - hor - B.m * .6 }, [
      { t: K.details[1], role: 'head', size: 76, fill: '#F7D154', maxLines: 1, upper: false },
      { t: K.details[0], size: 50, fill: C.bg, mt: 8, maxLines: 2, role: 'body', weight: 500, font: 'dm-sans' },
      { t: K.details[2], size: 46, fill: '#F6A02D', mt: 6, maxLines: 1, role: 'body', font: 'dm-sans' },
    ], { valign: 'middle', grow: 1.1 });
    B.stack({ x: B.x0, y: B.y0, w: hz ? B.cw * .5 : B.cw, h: hz ? hor - B.y0 - B.m : hor - R - B.y0 - B.m * .2 }, [
      { t: K.headline, role: 'head', size: 560, fill: C.accent, maxLines: 2, lh: .9, align: hz ? 'left' : 'center' },
      { t: K.subline, size: 62, fill: C.fg, mt: 24, maxLines: 2, role: 'body', font: 'dm-sans', weight: 600, align: hz ? 'left' : 'center' },
    ], { align: hz ? 'left' : 'center', valign: 'top', gap: 0, grow: 1.1 });
  },
});

T({
  id: 'cosmic-bowling-atomic', name: 'Cosmic Bowling', cat: 'retro', tags: ['50s', 'atomic', 'bowling', 'retro', 'teal'],
  page: '18x24', colors: { bg: '#0F4C5C', fg: '#FFF1D6', accent: '#FB8B24', muted: '#BFE0DC', soft: '#16606F' }, pair: 'slab',
  fonts: { head: { weight: 400, upper: true, ls: 10, lh: .95 } },
  content: { headline: 'Cosmic Bowl', subline: 'Glow lanes, shared pizza and a very loud jukebox.', details: ['Fridays, 8pm to midnight', 'Starlite Lanes, 15 Orbit Road'], cta: 'Scan to book a lane' },
  layout(B, C, K) {
    B.setBg(C.bg);
    const hz = B.mode === 'l', cx = hz ? B.W * .74 : B.W * .5, cy = hz ? B.H * .45 : B.H * .3, R = Math.min(B.W * (hz ? .28 : .4), B.H * .22);
    B.solid('burst-24', cx - R * 1.3, cy - R * 1.3, R * 2.6, R * 2.6, C.soft, { name: 'Starburst' });
    for (let i = 0; i < 3; i++) B.rect(cx - R, cy - R * .36, R * 2, R * .72, null, { kind: 'ellipse', rot: i * 60, stroke: { color: C.fg, w: R * .035 }, bleed: false, name: 'Orbit' });
    B.ellipse(cx - R * .17, cy - R * .17, R * .34, R * .34, C.accent, { name: 'Nucleus' });
    [[-.95, -.7, .16], [.9, -.6, .12], [-.8, .9, .14], [.75, .85, .2]].forEach(([dx, dy, k]) => B.solid('star-4', cx + dx * R - R * k, cy + dy * R - R * k, R * k * 2, R * k * 2, C.accent, { name: 'Sparkle' }));
    const rect = { x: B.x0, y: hz ? B.y0 : cy + R * 1.35, w: hz ? B.cw * .52 : B.cw, h: hz ? B.ch : B.y1 - cy - R * 1.35 };
    const q = B.qrFoot(rect, { size: B.u(190), fg: C.bg, plate: C.fg, caption: K.cta });
    B.stack({ x: rect.x, y: q.card.y, w: q.card.x - rect.x - B.m * .4, h: q.card.h }, [
      { t: K.details[0], role: 'head', size: 70, fill: C.accent, maxLines: 2, upper: false },
      { t: K.details[1], role: 'body', font: 'dm-sans', size: 50, fill: C.fg, mt: 10, maxLines: 2, weight: 500 },
    ], { valign: 'bottom', grow: 1.1 });
    B.stack(q.rect, [
      { t: K.headline, role: 'head', size: 380, fill: C.fg, maxLines: 2, align: hz ? 'left' : 'center' },
      { t: K.subline, role: 'body', font: 'dm-sans', size: 62, fill: C.muted, mt: 26, maxLines: 3, w: hz ? 1 : .8, ax: hz ? 'left' : 'center', align: hz ? 'left' : 'center' },
    ], { align: hz ? 'left' : 'center', valign: 'middle', gap: 0, grow: 1.1 });
  },
});

// ---------------------------------------------------------------- EDUCATION AND INFOGRAPHIC
T({
  id: 'seed-to-cup-infographic', name: 'Seed to Cup', cat: 'education', tags: ['infographic', 'steps', 'process', 'coffee', 'timeline'],
  page: '18x24', pal: 'sorbet', pair: 'journal', colors: { accent: '#B25A0C', bg: '#FFF6E5' },
  fonts: { head: { weight: 400, upper: false, ls: -10, lh: 1 } },
  content: { headline: 'From seed to cup in five steps', subline: 'How a coffee bean travels before it reaches your morning.', details: ['Grow|sprout|Cherries ripen on shaded hillsides for seven to nine months.', 'Pick|cherry|Pickers choose only the ripe cherries, by hand, branch by branch.', 'Process|droplets|Beans are washed, sun-dried and rested for six weeks.', 'Roast|flame|Small batches are roasted until the sweetness peaks.', 'Brew|coffee|Ground fresh and brewed within two weeks of roasting.'] },
  layout(B, C, K) {
    B.setBg(C.bg);
    const hz = B.mode === 'l', steps = K.details.map(d => d.split('|'));
    const head = { x: B.x0, y: B.y0, w: hz ? B.cw * .3 : B.cw * .85, h: hz ? B.ch : B.ch * .24 };
    B.stack(head, [
      { t: K.headline, role: 'head', size: 250, fill: C.fg, maxLines: hz ? 5 : 2, w: hz ? 1 : .8 },
      { t: K.subline, size: 62, fill: C.muted, mt: 26, maxLines: 3, w: hz ? 1 : .7 },
    ], { gap: 0, grow: 1.1, valign: hz ? 'middle' : 'top' });
    const body = hz ? { x: B.x0 + B.cw * .34, y: B.y0 + B.ch * .12, w: B.cw * .66, h: B.ch * .76 } : { x: B.x0, y: B.y0 + B.ch * .28, w: B.cw, h: B.ch * .72 };
    if (hz) {
      const cw = body.w / 5, r = Math.min(cw * .5, body.h * .2);
      B.hline(body.x + cw / 2, body.y + r, body.w - cw, alpha(C.accent, .5), 4, { bleed: false, name: 'Path' });
      steps.forEach((st, i) => {
        const x = body.x + cw * i, cx = x + cw / 2;
        B.ellipse(cx - r, body.y, r * 2, r * 2, C.accent, { name: 'Step ' + (i + 1) }); B.icon(st[1], cx - r * .5, body.y + r * .5, r, '#FFF6E5', { sw: 1.6 });
        B.stack({ x: x + cw * .06, y: body.y + r * 2 + B.m * .3, w: cw * .88, h: body.h - r * 2 - B.m * .3 }, [
          { t: (i + 1) + '. ' + st[0], role: 'head', size: 80, fill: C.fg, maxLines: 1, align: 'center' },
          { t: st[2], size: 42, fill: C.muted, mt: 14, maxLines: 8, align: 'center' },
        ], { align: 'center', gap: 0, grow: 1.05 });
      });
    } else {
      const rh = body.h / 5, r = Math.min(rh * .36, B.u(110)), lx = body.x + r;
      B.vline(lx, body.y + r, rh * 4, alpha(C.accent, .5), 5, { bleed: false, name: 'Path' });
      steps.forEach((st, i) => {
        const y = body.y + rh * i;
        B.ellipse(lx - r, y + (rh - r * 2) / 2 - rh * .06, r * 2, r * 2, C.accent, { name: 'Step ' + (i + 1) }); B.icon(st[1], lx - r * .5, y + (rh - r * 2) / 2 - rh * .06 + r * .5, r, '#FFF6E5', { sw: 1.6 });
        B.stack({ x: lx + r + B.m * .4, y: y + rh * .02, w: body.x + body.w - lx - r - B.m * .4, h: rh * .86 }, [
          { t: (i + 1) + '. ' + st[0], role: 'head', size: 110, fill: C.fg, maxLines: 1 },
          { t: st[2], size: 62, fill: C.muted, mt: 6, maxLines: 3 },
        ], { gap: 0, grow: 1.3, valign: 'middle' });
      });
    }
  },
});

T({
  id: 'study-habits-cards', name: 'Study Habits', cat: 'education', tags: ['infographic', 'classroom', 'tips', 'cards', 'students'],
  page: '18x24', pal: 'lilac', pair: 'saas', colors: { bg: '#F1EBFA', fg: '#2E2447', accent: '#6B46C1', muted: '#5A4E78', soft: '#E3D8F5' },
  fonts: { head: { weight: 800, upper: false, ls: -25, lh: 1 } },
  content: { headline: 'Four habits that make revision stick', subline: 'Small routines beat long nights. Pin this above your desk.', details: ['Space it out|calendar-check|Short sessions across the week beat one long night.', 'Test yourself|circle-star|Quiz first, check after. Recall builds memory.', 'Explain it aloud|message-circle|If you can teach it, you know it.', 'Sleep on it|moon|Sleep is when new facts get filed away.'] },
  layout(B, C, K) {
    B.setBg(C.bg);
    const hz = B.mode === 'l';
    B.ellipse(B.x1 - B.u(260), B.y0 - B.u(120), B.u(420), B.u(420), C.soft, { name: 'Blob', bleed: false });
    const head = { x: B.x0, y: B.y0, w: hz ? B.cw * .38 : B.cw * .8, h: hz ? B.ch : B.ch * .3 };
    B.stack(head, [
      { t: K.headline, role: 'head', size: 270, fill: C.fg, maxLines: hz ? 6 : 3 },
      { t: K.subline, size: 62, fill: C.muted, mt: 26, maxLines: 3 },
    ], { gap: 0, grow: 1.1, valign: hz ? 'middle' : 'top' });
    const body = hz ? { x: B.x0 + B.cw * .43, y: B.y0, w: B.cw * .57, h: B.ch } : { x: B.x0, y: B.y0 + B.ch * .34, w: B.cw, h: B.ch * .66 };
    const items = K.details.map(d => d.split('|')), gap = B.u(36), cw = (body.w - gap) / 2, chh = (body.h - gap) / 2;
    items.forEach((it, i) => {
      const x = body.x + (i % 2) * (cw + gap), y = body.y + Math.floor(i / 2) * (chh + gap);
      B.rect(x, y, cw, chh, '#ffffff', { radius: B.u(40), name: 'Card', bleed: false, stroke: { color: alpha(C.accent, .25), w: 2 } });
      const ic = Math.min(chh * .26, cw * .3); B.ellipse(x + cw * .08, y + chh * .08, ic * 1.5, ic * 1.5, C.soft, { name: 'Icon disc' }); B.icon(it[1], x + cw * .08 + ic * .25, y + chh * .08 + ic * .25, ic, C.accent, { sw: 1.6 });
      B.stack({ x: x + cw * .08, y: y + chh * .08 + ic * 1.5 + chh * .05, w: cw * .84, h: chh * .8 - ic * 1.5 }, [
        { t: it[0], role: 'head', size: 100, fill: C.fg, maxLines: 2 },
        { t: it[2], size: 60, fill: C.muted, mt: 16, maxLines: 5 },
      ], { gap: 0, grow: 1.3 });
    });
  },
});

T({
  id: 'spring-book-fair', name: 'Spring Book Fair', cat: 'education', tags: ['school', 'library', 'fundraiser', 'books', 'community'],
  page: '18x24', pal: 'mint-cream', pair: 'broadsheet', colors: { bg: '#EAF6EE', fg: '#173B2C', accent: '#2E8F66', muted: '#3F6652', soft: '#D3EFE2' },
  fonts: { head: { weight: 700, upper: false, ls: -25, lh: .95 } },
  content: { headline: 'Spring Book Fair', subline: 'Ten thousand books, from 50 cents to 5 dollars. All proceeds fund the Maple Court school library.', details: ['Friday 18 to Sunday 20 April', 'Maple Court School Hall, 10am to 5pm'], cta: 'Scan for events' },
  layout(B, C, K) {
    B.setBg(C.bg);
    const hz = B.mode === 'l', shelfY = B.H * (hz ? .9 : .66), cols = ['#2E8F66', '#E8A33D', '#C4687B', '#3B5B8C', '#7A58C2', '#E8624A', '#173B2C', '#4FA3A5'];
    let x = hz ? B.W * .5 : B.x0 - B.m * .3; const end = B.W + 20; let i = 0;
    while (x < end) {
      const bw = B.u(110 + (i * 37) % 70), bh = B.H * (hz ? .28 : .17) * (.75 + ((i * 53) % 40) / 100), col = cols[i % cols.length], tilt = i === 5 && !hz ? -12 : 0;
      B.rect(x, shelfY - bh, bw, bh, col, { radius: 8, name: 'Book', rot: tilt, bleed: false });
      B.hline(x + bw * .14, shelfY - bh * .78, bw * .72, alpha('#ffffff', .6), 4, { bleed: false }); B.hline(x + bw * .14, shelfY - bh * .22, bw * .72, alpha('#ffffff', .6), 4, { bleed: false });
      x += bw + B.u(8) + (tilt ? B.u(70) : 0); i++;
    }
    B.rect(hz ? B.W * .46 : 0, shelfY, B.W, B.u(26), C.fg, { name: 'Shelf', bleed: false });
    const rect = { x: B.x0, y: B.y0, w: hz ? B.cw * .5 : B.cw, h: hz ? B.ch : shelfY - B.y0 - B.H * .24 };
    B.stack(rect, [
      { t: K.headline, role: 'head', size: 420, fill: C.fg, maxLines: 2 },
      { t: K.subline, size: 62, fill: C.muted, mt: 30, maxLines: 4, w: hz ? 1 : .82 },
    ], { gap: 0, grow: 1.15, valign: hz ? 'middle' : 'top' });
    const info = hz ? { x: B.W * .5, y: B.y0, w: B.x1 - B.W * .5, h: shelfY - B.y0 - B.H * .32 } : { x: B.x0, y: shelfY + B.u(60), w: B.cw, h: B.y1 - shelfY - B.u(60) };
    const q = B.qrFoot(info, { size: B.u(190), fg: C.fg, plate: '#ffffff', caption: K.cta });
    B.stack({ x: info.x, y: q.card.y, w: q.card.x - info.x - B.m * .4, h: q.card.h }, [
      { t: K.details[0], role: 'head', size: 82, fill: C.accent, maxLines: 2 },
      { t: K.details[1], size: 52, fill: C.fg, mt: 12, maxLines: 2, weight: 500 },
    ], { valign: 'middle', grow: 1.1 });
  },
});

// ---------------------------------------------------------------- REAL ESTATE
T({
  id: 'for-sale-willow-house', name: 'Willow House', cat: 'realestate', tags: ['for sale', 'house', 'photo', 'agent', 'listing'],
  page: '18x24', pal: 'forest-gold', pair: 'heritage',
  content: { headline: 'Willow House', subline: 'A sunlit five-bedroom family home with a mature garden and a studio at the end of it.', details: ['5|Bedrooms', '3|Bathrooms', '2|Garages', '0.4|Acre', '$1,150,000', 'Open viewings Saturday 21 June, 11am to 2pm', 'Marta Lindqvist, Greenfield Estates|555 0112'], cta: 'Scan for photos and plans', addr: '2 Orchard Lane, Fairview' },
  layout(B, C, K) {
    B.setBg(C.bg);
    const { art, txt } = B.split(.42, { lfrac: .5, sfrac: .32 });
    B.photo(art.x, art.y, art.w, art.h, { c1: '#2B5C3C', c2: '#7BA27F', ink: '#EEF3E6', name: 'Photo slot' });
    B.rect(art.x, art.y + art.h - 8, art.w, 8, C.accent, { name: 'Gold edge', bleed: false });
    const pw = B.u(560), ph = B.u(150);
    B.rect(art.x + B.m, art.y + B.m, pw, ph, C.accent, { name: 'For sale plate', bleed: false });
    B.txt('For sale', art.x + B.m, art.y + B.m + ph * .2, pw, { size: ph * .55, role: 'head', fill: '#16301F', align: 'center', maxLines: 1, name: 'For sale' });
    const q = B.qrFoot(txt, { size: B.u(200), fg: '#16301F', plate: C.fg, caption: K.cta });
    const ag = K.details[6].split('|');
    B.stack({ x: txt.x, y: q.card.y, w: q.card.x - txt.x - B.m * .4, h: q.card.h }, [
      { t: K.details[5], size: 52, weight: 700, fill: C.fg, maxLines: 2, icon: 'calendar-check', iconColor: C.accent },
      { t: ag[0], size: 46, fill: C.muted, mt: 12, maxLines: 2 },
      { t: ag[1], role: 'head', size: 74, fill: C.accent, mt: 6, maxLines: 1 },
    ], { valign: 'bottom', grow: 1.1 });
    const specs = K.details.slice(0, 4).map(d => d.split('|'));
    B.stack(q.rect, [
      { t: K.details[4], role: 'head', size: 190, fill: C.accent, maxLines: 1 },
      { t: K.headline, role: 'head', size: 160, fill: C.fg, mt: 8, maxLines: 1 },
      { t: K.addr, size: 56, fill: C.muted, mt: 8, maxLines: 1, upper: true, ls: 160, weight: 600 },
      { t: K.subline, size: 56, fill: C.fg, mt: 30, maxLines: 4, w: .92 },
      { h: 120, mt: 36, draw: g => { const cw = g.w / 4; specs.forEach((sp, i) => { const x = g.x + cw * i; if (i) B.vline(x - g.s * 12, g.y + g.h * .1, g.h * .8, alpha(C.accent, .5), 2, { bleed: false }); B.txt(sp[0], x, g.y, cw - g.s * 24, { size: g.h * .6, role: 'head', fill: C.fg, maxLines: 1, name: sp[1] }); B.txt(sp[1], x, g.y + g.h * .66, cw - g.s * 24, { size: g.h * .26, fill: C.muted, maxLines: 1, upper: true, ls: 120, weight: 600 }); }); } },
    ], { gap: 0, spread: true, spreadMax: 1.3 });
  },
});

T({
  id: 'alder-residences-development', name: 'The Alder Residences', cat: 'realestate', tags: ['development', 'apartments', 'new build', 'amenities', 'modern'],
  page: '18x24', pal: 'pearl-graphite', pair: 'saas', colors: { accent: '#3E6E8E' },
  fonts: { head: { weight: 800, ls: -25, upper: false, lh: .98 } },
  content: { headline: 'The Alder Residences', subline: 'Thirty-six new homes by the river, from studios to three-bedroom apartments.', details: ['Rooftop garden and gym|dumbbell', 'Secure parking and bike store|car-front', 'Five minutes to Riverside station|route', 'Homes ready in spring 2027|house'], cta: 'Scan to register your interest', tag: 'Now selling', contact: 'alder-residences.example|555 0150' },
  layout(B, C, K) {
    B.setBg(C.bg);
    const hz = B.mode === 'l';
    const ph = hz ? { x: B.W * .52, y: B.m, w: B.W * .48 - B.m, h: B.H - B.m * 2 } : { x: B.x0, y: B.y0 + B.ch * .27, w: B.cw, h: B.ch * .34 };
    B.photo(ph.x, ph.y, ph.w, ph.h, { mask: 'rounded', radius: B.u(60), c1: '#C9D2DC', c2: '#6F8FA8', name: 'Photo slot', bleed: false });
    B.rect(ph.x + B.u(40), ph.y + B.u(40), B.u(420), B.u(110), C.fg, { radius: B.u(55), name: 'Tag', bleed: false });
    B.txt(K.tag, ph.x + B.u(40), ph.y + B.u(40) + B.u(26), B.u(420), { size: B.u(54), weight: 700, fill: '#ffffff', align: 'center', maxLines: 1, name: 'Now selling' });
    const top = { x: B.x0, y: B.y0, w: hz ? B.W * .46 - B.x0 : B.cw, h: hz ? B.ch * .44 : B.ch * .24 };
    B.stack(top, [
      { t: K.headline, role: 'head', size: 280, fill: C.fg, maxLines: 3 },
      { t: K.subline, size: 54, fill: C.muted, mt: 24, maxLines: 3, w: hz ? 1 : .8 },
    ], { gap: 0, grow: 1.1, valign: 'top' });
    const rest = hz ? { x: B.x0, y: B.y0 + B.ch * .46, w: B.W * .46 - B.x0, h: B.ch * .54 } : { x: B.x0, y: ph.y + ph.h + B.m * .4, w: B.cw, h: B.y1 - ph.y - ph.h - B.m * .4 };
    const q = B.qrFoot(rest, { size: B.u(190), fg: C.fg, plate: '#ffffff', caption: K.cta });
    const ct = K.contact.split('|');
    B.stack({ x: rest.x, y: q.card.y, w: q.card.x - rest.x - B.m * .4, h: q.card.h }, [
      { t: ct[0], size: 56, weight: 700, fill: C.fg, maxLines: 2, icon: 'globe', iconColor: C.accent },
      { t: ct[1], role: 'head', size: 90, fill: C.accent, mt: 10, maxLines: 1 },
    ], { valign: 'bottom', grow: 1.1 });
    B.stack(q.rect, K.details.map((d, i) => { const r = d.split('|'); return { t: r[0], size: 64, weight: 600, fill: C.fg, icon: r[1], iconColor: C.accent, mt: i ? 24 : 0, maxLines: 2, sw: 1.8 }; }), { gap: 12, valign: 'middle', grow: 1.5 });
  },
});

// ---------------------------------------------------------------- BAND AND GIG
T({
  id: 'velvet-static-tour', name: 'The Velvet Static Live', cat: 'band', tags: ['gig', 'tour', 'band', 'rock', 'halftone'],
  page: '18x24', colors: { bg: '#FFD23F', fg: '#111111', accent: '#E8262B', muted: '#3C3410', soft: '#FFE07A' }, pair: 'impact',
  fonts: { head: { font: 'anton', weight: 400, upper: true, ls: 10, lh: .92 } },
  content: { headline: 'The Velvet Static', subline: 'Autumn tour with special guests Pale Harbour', details: ['Sat 6 Sep|Hollow Room, Leeds', 'Fri 12 Sep|The Foundry, Bristol', 'Sat 13 Sep|Underline, Cardiff', 'Fri 19 Sep|Palace Yard, Glasgow', 'Sat 20 Sep|The Depot, Manchester'], cta: 'Scan for tickets', kicker: 'Live in concert' },
  layout(B, C, K) {
    B.setBg(C.bg);
    const hz = B.mode === 'l';
    const art = hz ? { x: 0, y: 0, w: B.W * .5, h: B.H } : { x: 0, y: 0, w: B.W, h: B.H * .32 };
    B.pattern('dots', art.x, art.y, art.w, art.h, { colors: { bg: C.bg, fg: '#111111', accent: '#111111' }, k: 2.6 });
    const bd = Math.min(art.w, art.h) * .62; B.ellipse(art.x + art.w / 2 - bd / 2, art.y + art.h / 2 - bd / 2, bd, bd, C.accent, { name: 'Red disc' });
    B.icon('mic-vocal', art.x + art.w / 2 - bd * .26, art.y + art.h / 2 - bd * .26, bd * .52, C.bg, { sw: 1.4, name: 'Mic' });
    const plate = hz ? { x: B.W * .5, y: B.y0 - B.m * .3, w: B.W * .5, h: B.H * .26 } : { x: 0, y: B.H * .32, w: B.W, h: B.H * .2 };
    B.rect(plate.x, plate.y, plate.w, plate.h, '#111111', { name: 'Title plate' });
    B.stack({ x: plate.x + B.m, y: plate.y + plate.h * .08, w: plate.w - B.m * 2, h: plate.h * .84 }, [
      { t: K.kicker, role: 'body', size: 50, weight: 700, fill: C.bg, upper: true, ls: 280, maxLines: 1, font: 'montserrat' },
      { t: K.headline, role: 'head', size: 330, fill: C.bg, maxLines: 1, mt: 6 },
    ], { valign: 'middle', gap: 0, grow: 1.2 });
    const rest = hz ? { x: B.W * .5 + B.m, y: plate.y + plate.h + B.m * .4, w: B.W * .5 - B.m * 2, h: B.y1 - plate.y - plate.h - B.m * .4 } : { x: B.x0, y: plate.y + plate.h + B.m * .5, w: B.cw, h: B.y1 - plate.y - plate.h - B.m * .5 };
    const q = B.qrFoot(rest, { size: B.u(170), fg: '#111111', plate: '#ffffff', caption: K.cta });
    B.stack({ x: rest.x, y: q.card.y, w: q.card.x - rest.x - B.m * .4, h: q.card.h }, [{ t: K.subline, size: 56, weight: 700, fill: C.fg, maxLines: 3, role: 'body', font: 'montserrat' }], { valign: 'bottom', grow: 1.1 });
    B.stack(q.rect, K.details.map(d => { const r = d.split('|'); return { h: 92, mt: 0, draw: g => { B.hline(g.x, g.y, g.w, '#111111', 3, { bleed: false }); B.txt(r[0], g.x, g.y + g.h * .2, g.w * .3, { size: g.s * 56, role: 'head', fill: '#B3151A', maxLines: 1, name: r[0], upper: true, ls: 0 }); B.txt(r[1], g.x + g.w * .32, g.y + g.h * .27, g.w * .68, { size: g.s * 50, weight: 700, fill: C.fg, role: 'body', font: 'montserrat', maxLines: 1, name: r[1] }); } }; }), { gap: 0, valign: 'middle', grow: 1.1 });
  },
});

T({
  id: 'open-mic-friday', name: 'Open Mic Friday', cat: 'band', tags: ['open mic', 'live music', 'poetry', 'pub', 'friendly'],
  page: '18x24', pal: 'lilac', pair: 'marker', colors: { bg: '#F1EBFA', fg: '#2E2447', accent: '#6B46C1', muted: '#5A4E78', soft: '#E3D8F5' },
  fonts: { head: { font: 'permanent-marker', weight: 400, upper: false, ls: 0, lh: 1.05 } },
  content: { headline: 'Open Mic Friday', subline: 'Songs, poems, stand-up and anything in between. Five minutes each, all welcome.', details: ['Sign-up from 7pm', 'Free entry'], cta: 'Scan to reserve a slot', when: 'Every Friday, 8pm|The Blue Door, 9 Wharf Lane' },
  layout(B, C, K) {
    B.setBg(C.bg);
    const hz = B.mode === 'l', d = Math.min(B.W * (hz ? .3 : .56), B.H * .34), cx = hz ? B.W * .78 : B.W * .5, cy = hz ? B.H * .42 : B.H * .3;
    B.ellipse(cx - d / 2, cy - d / 2, d, d, C.accent, { name: 'Disc' });
    B.icon('mic-vocal', cx - d * .3, cy - d * .3, d * .6, '#ffffff', { sw: 1.15, name: 'Mic' });
    const b1x = Math.max(B.x0 * .5, cx - d * .95);
    B.solid('bubble', b1x, cy - d * .62, d * .52, d * .52, '#FFD93D', { name: 'Bubble' });
    B.stack({ x: b1x + d * .02, y: cy - d * .56, w: d * .48, h: d * .36 }, [{ t: K.details[0], role: 'body', font: 'poppins', weight: 700, size: 52, fill: '#2E2447', maxLines: 3, align: 'center' }], { align: 'center', valign: 'middle', gap: 0, grow: 1.2 });
    const b2x = Math.min(B.W - B.x0 * .5 - d * .5, cx + d * .42);
    B.solid('bubble-round', b2x, cy + d * .2, d * .5, d * .5, '#F59BC0', { name: 'Bubble' });
    B.stack({ x: b2x + d * .03, y: cy + d * .26, w: d * .44, h: d * .34 }, [{ t: K.details[1], role: 'body', font: 'poppins', weight: 700, size: 56, fill: '#2E2447', maxLines: 2, align: 'center' }], { align: 'center', valign: 'middle', gap: 0, grow: 1.2 });
    const rect = { x: B.x0, y: hz ? B.y0 : cy + d * .75, w: hz ? B.cw * .5 : B.cw, h: hz ? B.ch : B.y1 - cy - d * .75 };
    const q = B.qrFoot(rect, { size: B.u(190), fg: C.fg, plate: '#ffffff', caption: K.cta });
    const w2 = K.when.split('|');
    B.stack({ x: rect.x, y: q.card.y, w: q.card.x - rect.x - B.m * .4, h: q.card.h }, [
      { t: w2[0], role: 'head', size: 84, fill: C.accent, maxLines: 1 },
      { t: w2[1], role: 'body', font: 'poppins', size: 50, fill: C.fg, mt: 8, maxLines: 2, weight: 600 },
    ], { valign: 'bottom', grow: 1.1 });
    B.stack(q.rect, [
      { t: K.headline, role: 'head', size: 380, fill: C.fg, maxLines: 3, align: hz ? 'left' : 'center' },
      { t: K.subline, role: 'body', font: 'poppins', size: 58, fill: C.muted, mt: 26, maxLines: 4, w: hz ? 1 : .8, ax: hz ? 'left' : 'center', align: hz ? 'left' : 'center' },
    ], { align: hz ? 'left' : 'center', valign: 'middle', gap: 0, grow: 1.1 });
  },
});

// ---------------------------------------------------------------- CAFE AND MENU
function menu(B, rect, sections, o) {
  const items = [];
  sections.forEach((sec, si) => {
    items.push({ t: sec.title, role: 'head', size: o.hSize || 100, fill: o.accent, mt: si ? o.secGap || 60 : 0, maxLines: 1, font: o.hFont, italic: o.hItalic, weight: o.hWeight, upper: o.hUpper, ls: o.hLs });
    sec.items.forEach((it, i) => items.push({
      h: it[2] ? 132 : 84, mt: i ? 0 : 10,
      draw: g => {
        B.txt(it[0], g.x, g.y + g.h * (it[2] ? .04 : .16), g.w * .74, { size: g.s * (o.size || 54), role: 'body', weight: 700, fill: o.fg, maxLines: 1, name: it[0] });
        B.txt(it[1], g.x + g.w * .78, g.y + g.h * (it[2] ? .04 : .16), g.w * .22, { size: g.s * (o.size || 54), role: 'body', weight: 700, fill: o.accent, align: 'right', maxLines: 1, name: it[1] });
        if (it[2]) B.txt(it[2], g.x, g.y + g.h * .5, g.w * .84, { size: g.s * ((o.size || 54) * .74), role: 'body', weight: 400, fill: o.muted, maxLines: 1, name: it[2] });
        B.hline(g.x, g.y + g.h - 2, g.w, alpha(o.fg, .2), 2, { bleed: false });
      },
    }));
  });
  return B.stack(rect, items, { gap: 0, grow: o.grow || 1.15, valign: 'top' });
}

T({
  id: 'daily-grind-coffee-menu', name: 'Daily Grind Menu', cat: 'cafe', tags: ['coffee', 'menu', 'prices', 'dark', 'script'],
  page: '18x24', pal: 'umber-honey', pair: 'cafe',
  fonts: { head: { weight: 400, ls: 0, upper: false, lh: 1.1 }, body: { font: 'lora', weight: 400 } },
  content: { headline: 'Daily Grind', subline: 'Coffee, brewed slowly since 2015', details: ['Hot|Espresso,3.00|Americano,3.50|Flat white,4.20|Cappuccino,4.20|Latte,4.50|Mocha,4.80', 'Cold|Iced latte,4.80|Cold brew,4.50|Affogato,5.50', 'Something sweet|Almond croissant,4.00|Cardamom bun,3.80|Brownie,3.50'], note: 'Oat, almond or whole milk. Extra shot 0.80. Ask about today\'s single-origin.', cta: 'Scan to order ahead', where: '14 Mill Lane, open daily from 7am' },
  layout(B, C, K) {
    B.setBg(C.bg);
    const hz = B.mode === 'l';
    B.rect(B.x0, B.y0, B.cw, B.ch, null, { stroke: { color: alpha(C.accent, .5), w: 3 }, bleed: false, name: 'Frame', radius: B.u(20) });
    const inset = B.m * .55, rect = { x: B.x0 + inset, y: B.y0 + inset, w: B.cw - inset * 2, h: B.ch - inset * 2 };
    const secs = K.details.map(d => { const p = d.split('|'); return { title: p[0], items: p.slice(1).map(x => { const a = x.split(','); return [a[0], '$' + a[1]]; }) }; });
    const q = B.qrFoot(rect, { size: B.u(170), fg: C.bg, plate: C.fg, caption: K.cta, side: 'right' });
    B.stack({ x: rect.x, y: q.card.y, w: q.card.x - rect.x - B.m * .3, h: q.card.h }, [
      { t: K.note, size: 44, fill: C.muted, maxLines: 4, role: 'body' },
      { t: K.where, size: 46, fill: C.fg, mt: 14, maxLines: 2, weight: 600, role: 'body', icon: 'map-pin' },
    ], { valign: 'bottom', grow: 1.05 });
    const head = { x: rect.x, y: rect.y, w: rect.w, h: B.ch * (hz ? .2 : .17) };
    B.stack(head, [
      { t: K.headline, role: 'head', size: 380, fill: C.accent, maxLines: 1, align: 'center' },
      { t: K.subline, role: 'body', size: 56, fill: C.fg, mt: 4, maxLines: 1, align: 'center', italic: true },
    ], { align: 'center', valign: 'middle', gap: 0, grow: 1.1 });
    const body = { x: rect.x, y: head.y + head.h + B.m * .3, w: rect.w, h: q.rect.y + q.rect.h - head.y - head.h - B.m * .3 };
    const opt = { accent: C.accent, fg: C.fg, muted: C.muted, size: 54, hSize: 100, hFont: 'cormorant-garamond', hItalic: true, hWeight: 500 };
    if (hz) { const cw = (body.w - B.m) / 2; menu(B, { x: body.x, y: body.y, w: cw, h: body.h }, [secs[0]], opt); menu(B, { x: body.x + cw + B.m, y: body.y, w: cw, h: body.h }, [secs[1], secs[2]], opt); }
    else menu(B, body, secs, opt);
  },
});

T({
  id: 'bao-and-bowl-menu', name: 'Bao and Bowl Menu', cat: 'cafe', tags: ['menu', 'asian', 'casual', 'green', 'takeaway'],
  page: '18x24', pal: 'matcha', pair: 'bloom', colors: { accent: '#4B6013' },
  fonts: { head: { weight: 700, ls: -20, upper: false, lh: 1 } },
  content: { headline: 'Bao & Bowl', subline: 'Steamed buns and big bowls, made fresh all day', details: ['Bao|Crispy pork belly,6.50,pickled cucumber, hoisin|Five-spice mushroom,6.00,sesame, scallion|Karaage chicken,6.50,kewpie slaw, chilli', 'Bowls|Miso ginger salmon,15.50,rice, edamame, avocado|Tofu katsu,14.00,rice, cabbage, curry sauce|Spicy beef noodle,15.00,egg, greens, chilli oil', 'Sides and drinks|Cucumber smash,5.00|Matcha latte,4.80|Jasmine iced tea,3.50'], cta: 'Scan to order', where: 'Open Tuesday to Sunday, 11am to 9pm|Pier Market, Stall 12' },
  layout(B, C, K) {
    B.setBg(C.bg);
    const hz = B.mode === 'l';
    B.rect(0, 0, B.W, B.H * (hz ? .2 : .17), C.accent, { name: 'Header band' });
    B.stack({ x: B.x0, y: B.y0 * .6, w: B.cw, h: B.H * (hz ? .2 : .17) - B.y0 * .6 - B.m * .2 }, [
      { t: K.headline, role: 'head', size: 380, fill: '#EEF2DD', maxLines: 1 },
      { t: K.subline, size: 54, fill: '#EEF2DD', mt: 6, maxLines: 1, weight: 500 },
    ], { valign: 'middle', gap: 0, grow: 1.1 });
    const rect = { x: B.x0, y: B.H * (hz ? .2 : .17) + B.m * .5, w: B.cw, h: B.y1 - B.H * (hz ? .2 : .17) - B.m * .5 };
    const q = B.qrFoot(rect, { size: B.u(170), fg: C.fg, plate: '#ffffff', caption: K.cta });
    const wh = K.where.split('|');
    B.stack({ x: rect.x, y: q.card.y, w: q.card.x - rect.x - B.m * .3, h: q.card.h }, [
      { t: wh[0], size: 52, weight: 700, fill: C.fg, icon: 'clock', iconColor: C.accent, maxLines: 2 },
      { t: wh[1], size: 48, fill: C.muted, mt: 10, maxLines: 1, icon: 'map-pin', iconColor: C.accent },
    ], { valign: 'bottom', grow: 1.1 });
    const secs = K.details.map(d => { const p = d.split('|'); return { title: p[0], items: p.slice(1).map(x => { const a = x.split(','); return a.length > 2 ? [a[0], '$' + a[1], a.slice(2).join(',').trim()] : [a[0], '$' + a[1]]; }) }; });
    const opt = { accent: C.accent, fg: C.fg, muted: C.muted, size: 52, hSize: 96, hWeight: 700 };
    if (hz) { const cw = (q.rect.w - B.m) / 2; menu(B, { x: q.rect.x, y: q.rect.y, w: cw, h: q.rect.h }, [secs[0], secs[2]], opt); menu(B, { x: q.rect.x + cw + B.m, y: q.rect.y, w: cw, h: q.rect.h }, [secs[1]], opt); }
    else menu(B, q.rect, secs, opt);
  },
});

// @@END
export const POSTER_TEMPLATES = D;
