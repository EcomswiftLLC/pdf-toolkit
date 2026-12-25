// Design Studio: banner templates (YouTube channel art, Facebook, X and LinkedIn covers, Twitch banner, website banner).
// Every text and the main art sit inside bannerZone(page): the middle strip on YouTube, right of the profile picture on covers. Backgrounds always run to the page edge.
// Sample copy is fictional. Every text and photo slot is editable.
import { defineTemplate, mix, alpha, BANNER_PAGES } from './pages-print.js';
import { shape, poly, seg, big, rnd, tidy } from './templates-post.js';

export const BANNER_CATS = [
  { id: 'creator', label: 'Channels and streams' },
  { id: 'business', label: 'Business' },
  { id: 'shop', label: 'Shops and offers' },
  { id: 'portfolio', label: 'Portfolio' },
  { id: 'food', label: 'Food' },
  { id: 'fitness', label: 'Fitness' },
  { id: 'realestate', label: 'Real estate' },
  { id: 'beauty', label: 'Beauty' },
  { id: 'travel', label: 'Travel' },
  { id: 'community', label: 'Community and classes' },
  { id: 'music', label: 'Music and podcast' },
  { id: 'holiday', label: 'Holidays' },
];
// Where text may sit, in px of the page. Keep in step with the safe-area drawing in social.js, which reads it from here.
const ZONES = { 'yt-banner': [662, 551, 1236, 338], 'fb-cover': [300, 62, 1102, 480], 'x-header': [420, 52, 1010, 384], 'li-cover': [480, 38, 1050, 320], 'twitch-banner': [330, 46, 820, 388], 'web-banner': [110, 62, 1700, 476] };
export function bannerZone(p) {
  const z = ZONES[p.id || p.presetId]; if (z) return { x: z[0], y: z[1], w: z[2], h: z[3] };
  return { x: p.w * .1, y: p.h * .12, w: p.w * .8, h: p.h * .76 };
}
const D = [], cut = s => String(s).split('|');
const T = def => D.push(defineTemplate({ page: 'yt-banner', ...def, layout(B, C, K, F) {
  const Z = bannerZone(B.page); B.Z = Z; B.s = Math.min(Z.w / 1050, Z.h / 380); B.tight = Z.w / Z.h < 2.9; B.x0 = Z.x; B.x1 = Z.x + Z.w; B.y0 = Z.y; B.y1 = Z.y + Z.h; B.cw = Z.w; B.ch = Z.h; def.layout(B, C, K, F); tidy(B);
} }, 'banner', BANNER_PAGES));
// Headline and one supporting line, centered on the height of a rectangle.
const say = (B, r, K, C, o = {}) => B.stack(r, [{ t: K.headline, role: 'head', size: o.hs || 100, fill: o.hf || C.fg, maxLines: o.hl || 2, min: 44 }, { t: K.subline, size: o.ss || 40, fill: o.sf || C.muted, mt: o.mt === undefined ? 18 : o.mt, maxLines: o.sl || 2, min: 35, weight: o.sw }], { valign: 'middle', grow: 1.45, minK: .45, ...o.st });

// ---------------------------------------------------------------- CHANNELS
T({
  id: 'big-arcs', name: 'Big Arcs', cat: 'creator', tags: ['youtube', 'channel', 'rainbow', 'arcs', 'creator', 'colorful'],
  colors: { bg: '#FFE9C9', fg: '#26215F', accent: '#E8453C', muted: '#26215F', soft: '#26215F' },
  fonts: { head: { font: 'fredoka', weight: 700, ls: -15, lh: .98 }, body: { font: 'figtree', weight: 600, lh: 1.25 } },
  content: { headline: 'Make it by Friday', subline: 'One small craft project every week' },
  layout(B, C, K) {
    B.setBg(C.bg); const { x, y, w, h } = B.Z, base = y + h, R = Math.min(h * .98, w * .3), cx = x + w - R * .78, k = B.W > 2000 ? 1.62 : 1.18;
    [[k * 1.22, '#FBD38E'], [k, '#26215F'], [k * .85, '#E8453C'], [k * .7, '#F59A23'], [k * .55, '#2E9E8F'], [k * .4, '#FFE9C9'], [k * .24, '#E8453C']].forEach(([f, c]) => { const r = R * f / 1.18; B.ellipse(cx - r, base - r, r * 2, r * 2, c, { name: 'Arc' }); });
    B.rect(0, base, B.W, B.H - base, C.soft, { name: 'Ground' });
    if (B.H > 1000) ['#322C75', '#3D368A', '#322C75', '#3D368A', '#322C75'].forEach((c, i) => { const r = R * k * (1.22 - i * .22) / 1.18 * .98; shape(B, `M${cx - r} ${base}C${cx - r} ${base + r * 1.333} ${cx + r} ${base + r * 1.333} ${cx + r} ${base}Z`, c, { name: 'Reflection' }); });
    say(B, { x, y, w: cx - R * (B.W > 2000 ? 1.4 : 1.02) - x - B.u(20), h: h * .97 }, K, C, { hl: 3, hs: 104 });
  },
});

T({
  id: 'spice-tiles', name: 'Spice Tiles', cat: 'food', tags: ['cooking', 'channel', 'kitchen', 'tiles', 'icons', 'recipes'],
  colors: { bg: '#0B4348', fg: '#FFFFFF', accent: '#FFC266', muted: '#D8EFEF', soft: '#F6E8D5' },
  fonts: { head: { font: 'lilita-one', weight: 400, lh: 1 }, body: { font: 'outfit', weight: 500, lh: 1.25 } },
  content: { headline: 'Dinner in one pan', subline: 'New recipe every Sunday' },
  layout(B, C, K) {
    B.setBg(C.bg); const { x, y, w, h } = B.Z, yt = B.H > 1000, q = h / 2, pw = B.tight ? w * .56 : w * .58, ox = x + pw, cols = ['#F2A541', '#E4572E', '#F6E8D5', '#2A8C82', '#A7324A'], paths = cols.map(() => ''), icons = ['egg-fried', 'carrot', 'soup', 'wheat', 'fish', 'cherry', 'cooking-pot', 'leaf', 'flame', 'citrus', 'salad', 'chef-hat'];
    const c0 = -Math.ceil(ox / q), c1 = Math.ceil((B.W - ox) / q), r0 = -Math.ceil(y / q), r1 = Math.ceil((B.H - y) / q), spots = [];
    for (let r = r0; r < r1; r++) for (let c = c0; c < c1; c++) { const band = r >= 0 && r < 2; if (c < 0 && (band || !yt)) continue; const a = Math.max(0, ox + c * q), b = Math.min(B.W, ox + (c + 1) * q), t = Math.max(0, y + r * q), m = Math.min(B.H, y + (r + 1) * q); if (b - a < 1 || m - t < 1) continue; const i = ((c * 2 + r * 3) % 5 + 5) % 5; paths[i] += `M${a.toFixed(1)} ${t.toFixed(1)}L${b.toFixed(1)} ${t.toFixed(1)}L${b.toFixed(1)} ${m.toFixed(1)}L${a.toFixed(1)} ${m.toFixed(1)}Z`; if (band && ox + (c + 1) * q <= B.W + q * .2) spots.push([ox + c * q, y + r * q, i, c * 2 + r]); }
    paths.forEach((d, i) => d && shape(B, d, cols[i], { name: 'Tiles' }));
    spots.forEach(([a, b, i, n]) => B.icon(icons[((n % 12) + 12) % 12], a + q * .22, b + q * .22, q * .56, i === 2 || i === 0 ? '#3A1420' : '#FFF6E8', { sw: 1.5 }));
    say(B, { x, y, w: pw - B.u(40), h }, K, C, { hs: 116, sf: C.accent });
  },
});

T({
  id: 'pixel-hills', name: 'Pixel Hills', cat: 'creator', tags: ['gaming', 'stream', 'pixel', 'twitch', 'retro', 'schedule'],
  colors: { bg: '#8FD8F2', fg: '#14213D', accent: '#E8453C', muted: '#14213D', soft: '#FFFFFF' },
  fonts: { head: { font: 'bungee', weight: 400, lh: 1 }, body: { font: 'jetbrains-mono', weight: 700, lh: 1.25 } },
  content: { headline: 'Cozy builds, live', subline: 'Tue, Thu and Sat at 8pm' },
  layout(B, C, K) {
    B.setBg(C.bg); const { x, y, w, h } = B.Z, q = Math.round(h / 15), base = y + h, n = Math.ceil(B.W / q) + 1, x9 = x + w;
    const land = (f, c, name) => { let d = `M0 ${B.H}`; for (let i = 0; i < n; i++) { const t = Math.round(base - Math.round(f(i * q)) * q); d += `L${i * q} ${t}L${(i + 1) * q} ${t}`; } shape(B, d + `L${n * q} ${B.H}Z`, c, { name }); };
    const sx = x9 - q * 4.5, sy = y + q * 1; [[1, 0, 3, 5], [0, 1, 5, 3]].forEach(([a, b, ww, hh]) => B.rect(sx + a * q, sy + b * q, ww * q, hh * q, '#FFD23F', { name: 'Sun', bleed: false }));
    const cloud = (a, b, s) => { B.rect(a, b, q * 6 * s, q * 1.2 * s, '#FFFFFF', { name: 'Cloud', bleed: false }); B.rect(a + q * s, b - q * s, q * 3.2 * s, q * 1.1 * s, '#FFFFFF', { name: 'Cloud', bleed: false }); };
    if (!B.tight) cloud(x9 - q * 14, y + q * 2.6, 1); if (B.H > 1000) { let d = ''; const rr = rnd(21); for (let k = 0; k < 70; k++) { const a = Math.floor(rr() * n) * q, b = base + q * (3 + Math.floor(rr() * 20)), ww = q * (1 + Math.floor(rr() * 3)); d += `M${a} ${b}L${a + ww} ${b}L${a + ww} ${b + q}L${a} ${b + q}Z`; } B.ores = d; } if (B.H > 1000) { cloud(B.W * .1, B.H * .2, 2.4); cloud(B.W * .7, B.H * .14, 3); cloud(B.W * .42, B.H * .27, 1.8); cloud(B.W * .85, B.H * .4, 1.5); }
    const r = rnd(3), jag = Array.from({ length: n }, () => r()), rise = v => Math.max(0, Math.min(1, (v - x - w * .52) / (w * .35)));
    land(v => 1.4 + rise(v) * 5 + Math.sin(v / q / 4.2) * 1.4, '#4FB06D', 'Hills'); land(v => rise(v) * 2.6 + Math.sin(v / q / 3 + 2) * .9 + jag[Math.round(v / q)] * .5, '#2C7A4B', 'Grass'); land(v => -1.4 + jag[Math.round(v / q)] * .9, '#6B4226', 'Soil'); if (B.ores) shape(B, B.ores, '#855636', { name: 'Stones' });
    const hx = Math.round((x9 - q * 9) / q) * q, hy = base - q * 3; B.rect(hx, hy - q * 4, q * 5, q * 5, '#F6E3B4', { name: 'House', bleed: false }); [[-1, 4, 7], [0, 5, 5], [1, 6, 3]].forEach(([a, b, c]) => B.rect(hx + a * q, hy - q * (b + 1), c * q, q, C.accent, { name: 'Roof', bleed: false })); B.rect(hx + q, hy - q * 3, q * 1.2, q * 1.2, '#4DA3D9', { name: 'Window', bleed: false }); B.rect(hx + q * 3, hy - q * 2, q * 1.2, q * 3, '#6B4226', { name: 'Door', bleed: false });
    say(B, { x, y, w: w * (B.tight ? .6 : .62), h: h * .8 }, K, C, { hs: 96, ss: 38 });
  },
});

// ---------------------------------------------------------------- TRAVEL
T({
  id: 'far-ridges', name: 'Far Ridges', cat: 'travel', tags: ['travel', 'vlog', 'mountains', 'hiking', 'outdoor', 'trail'],
  colors: { bg: '#FCD9B8', fg: '#1B2E4B', accent: '#E4572E', muted: '#1B2E4B', soft: '#7C93B5' },
  fonts: { head: { font: 'big-shoulders-display', weight: 900, lh: .95, ls: -5 }, body: { font: 'work-sans', weight: 600, lh: 1.25 } },
  content: { headline: 'The long way up', subline: 'A new trail every other Thursday' },
  layout(B, C, K) {
    B.setBg({ type: 'linear', angle: 180, stops: [[0, '#F9C39B'], [1, '#FFEBD6']] }); const { x, y, w, h } = B.Z, base = y + h, yt = B.H > 1000;
    const R = h * .3, sx = x + w * .8; B.ellipse(sx - R, y + h * .02, R * 2, R * 2, C.accent, { name: 'Sun' });
    const peaks = [[-.6, .15], [-.35, .42], [-.18, .2], [.02, .3], [.2, .12], [.42, .22], [.56, .5], [.64, .38], [.78, .86], [.87, .58], [.95, .7], [1.1, .3], [1.24, .62], [1.4, .25], [1.6, .5]];
    const ridge = (dy, k, c, name, off) => { const pts = [[-20, B.H + 5]]; const L = peaks.map(([a, b]) => [x + w * (a + off), base + h * dy - h * b * k]); pts.push([-20, L.find(p => p[0] > -20)[1] + h * .1]); L.filter(p => p[0] > -20 && p[0] < B.W + 20).forEach(p => pts.push(p)); pts.push([B.W + 20, pts[pts.length - 1][1] + h * .08], [B.W + 20, B.H + 5]); poly(B, pts, c, { name }); };
    ridge(.02, .9, '#A9B7CF', 'Far ridge', 0); const p = [x + w * .78, base + h * .02 - h * .86 * .9]; poly(B, [p, [p[0] + w * .032, p[1] + h * .1], [p[0] + w * .014, p[1] + h * .08], [p[0] + w * .002, p[1] + h * .13], [p[0] - w * .018, p[1] + h * .085], [p[0] - w * .04, p[1] + h * .13]], '#FFFFFF', { name: 'Snow cap' });
    ridge(.1, .62, '#5F7A9E', 'Middle ridge', .06); ridge(.14, .36, '#2B4568', 'Near ridge', -.05); if (yt) { ridge(.7, .5, '#1B2E4B', 'Front ridge', .03); ridge(1.35, .45, '#122037', 'Foreground', -.08); }
    say(B, { x, y, w: w * .57, h: h * .68 }, K, C, { hs: 128, hl: 1, st: { valign: 'top' } });
  },
});

// ---------------------------------------------------------------- FITNESS
T({
  id: 'lane-lines', name: 'Lane Lines', cat: 'fitness', tags: ['running', 'track', 'club', 'fitness', 'coach', 'lanes'],
  colors: { bg: '#C8452F', fg: '#FFFFFF', accent: '#FFE066', muted: '#FFFFFF', soft: '#B23A26' },
  fonts: { head: { font: 'anton', weight: 400, lh: 1 }, body: { font: 'anton', weight: 400, lh: 1, ls: 5 } },
  content: { headline: 'Run your\nfirst mile\nwith us', subline: 'Saturdays at 8am, Miller Park track' },
  layout(B, C, K) {
    B.setBg(C.bg); const { x, y, w, h } = B.Z, L = String(K.headline).split('\n').slice(0, 3), rh = h / 4, th = B.u(6), i0 = -Math.ceil(y / rh), i1 = Math.ceil((B.H - y) / rh);
    for (let i = i0; i < i1; i++) if (i % 2) B.rect(0, y + rh * i, B.W, Math.min(rh, B.H - y - rh * i), C.soft, { name: 'Lane' });
    for (let i = i0 + 1; i < i1; i++) B.rect(0, y + rh * i - th / 2, B.W, th, '#FFFFFF', { name: 'Lane line' });
    const nx = x + w - rh * .95, nw = rh; B.rect(nx - rh * .5, 0, th * 1.6, B.H, '#FFFFFF', { name: 'Start line' });
    for (let i = i0; i < i1; i++) { const n = ((i + 1 - 1) % 8 + 8) % 8 + 1; const e = B.txt(String(n), nx, y + rh * i + rh * .12, nw, { size: rh * .76, fill: '#FFFFFF', align: 'center', lh: 1, maxLines: 1, name: i >= 0 && i < 4 ? 'Lane number' : 'Art: lane number' }); e.opacity = 1; }
    L.forEach((t, i) => { const st = w * .055 * i; big(B, { x: x + st, y: y + rh * i + rh * .07, w: w * .8 - st, h: rh * .9 }, t, { fill: C.fg, grow: 3 }); });
    B.stack({ x: x, y: y + rh * 3, w: nx - rh * .8 - x, h: rh }, [{ t: K.subline, size: 46, fill: C.accent, maxLines: 1, min: 34 }], { valign: 'middle', grow: 1.2 });
  },
});

// ---------------------------------------------------------------- REAL ESTATE
T({
  id: 'rooftop-line', name: 'Rooftop Line', cat: 'realestate', tags: ['realtor', 'homes', 'houses', 'street', 'agent', 'line drawing'],
  colors: { bg: '#EAF2F4', fg: '#14342B', accent: '#EF6C4D', muted: '#2F5148', soft: '#FFFFFF' },
  fonts: { head: { font: 'dm-serif-display', weight: 400, ls: -10, lh: 1 }, body: { font: 'jost', weight: 500, lh: 1.25 } },
  content: { headline: 'Homes on quiet streets', subline: 'Buying, selling and the paperwork in between' },
  layout(B, C, K) {
    B.setBg(C.bg); const { x, y, w, h } = B.Z, g = y + h * .97, u = h * .36, lw = B.u(7), hs = [[1, .72, .5, 0], [.8, 1.05, .42, 1], [1.2, .6, .55, 0], [.7, .95, .4, 0], [1.05, .75, .48, 2], [.9, 1.1, .36, 0]]; let cx = x + w * .5 - u * 12, i = 0;
    while (cx < B.W + u) { const [a, b, c, k] = hs[i % 6], ww = u * a, bh = u * b * .8, rf = u * c * .72, hot = Math.abs(cx + ww / 2 - (x + w * (B.tight ? .78 : .74))) < u * .55 && !B.hot; if (hot) B.hot = 1; if (cx + ww > 0) {
      const st = { color: hot ? C.accent : C.fg, w: lw }; shape(B, `M${cx} ${g}L${cx} ${g - bh}L${cx + ww / 2} ${g - bh - rf}L${cx + ww} ${g - bh}L${cx + ww} ${g}Z`, hot ? C.accent : C.soft, { name: 'House', stroke: st }); const ink = hot ? '#FFFFFF' : C.fg;
      B.rect(cx + ww * .4, g - u * .3, ww * .2, u * .3, hot ? '#FFFFFF' : null, { name: 'Door', bleed: false, stroke: { color: ink, w: lw * .7 } }); if (bh > u * .55) [.18, .64].forEach(f => B.rect(cx + ww * f, g - bh + u * .1, ww * .18, u * .18, hot ? '#FFFFFF' : null, { name: 'Window', bleed: false, stroke: { color: ink, w: lw * .7 } }));
      if (k === 1) B.rect(cx + ww * .72, g - bh - rf * .92, ww * .12, rf * .5, C.soft, { name: 'Chimney', bleed: false, stroke: { color: C.fg, w: lw * .7 } }); if (k === 2) { const tx = cx + ww + u * .2; seg(B, tx, g, tx, g - u * .4, C.fg, lw * .8); B.ellipse(tx - u * .15, g - u * .72, u * .3, u * .38, '#9CC7A8', { name: 'Tree', stroke: { color: C.fg, w: lw * .7 } }); } }
      cx += ww + (k === 2 ? u * .42 : u * .1); i++; }
    B.rect(0, g, B.W, B.H - g, C.fg, { name: 'Street' }); if (B.H > 1000) { for (let k = 0; k < 11; k++) B.rect(B.W / 10.5 * k, g + (B.H - g) * .45, B.W / 21, B.u(14), '#F3D27A', { name: 'Road mark', bleed: false }); }
    say(B, { x, y, w: w * .98, h: h * .5 }, K, C, { hs: 92, hl: 1, ss: 40, sl: 1, mt: 8, st: { valign: 'top', grow: 1.2 } });
  },
});

// ---------------------------------------------------------------- BUSINESS
T({
  id: 'graph-paper', name: 'Graph Paper', cat: 'business', tags: ['consultant', 'finance', 'bookkeeper', 'chart', 'growth', 'linkedin'],
  colors: { bg: '#F4F8FB', fg: '#0B2A4A', accent: '#E2483D', muted: '#38536F', soft: '#C9DDEB' },
  fonts: { head: { font: 'manrope', weight: 800, ls: -35, lh: 1.04 }, body: { font: 'manrope', weight: 600, lh: 1.25 } },
  content: { headline: 'Plain numbers for small firms', subline: 'Cash flow, pricing and forecasts' },
  layout(B, C, K) {
    B.setBg(C.bg); const { x, y, w, h } = B.Z, q = h / 8; for (const [k, c, t] of [[1, '#DCE9F2', 2], [4, '#BCD3E4', 3]]) { let d = ''; const s = q * k; for (let a = ((x % s) + s) % s; a < B.W; a += s) d += `M${a.toFixed(1)} 0L${(a + t).toFixed(1)} 0L${(a + t).toFixed(1)} ${B.H}L${a.toFixed(1)} ${B.H}Z`; for (let a = ((y % s) + s) % s; a < B.H; a += s) d += `M0 ${a.toFixed(1)}L${B.W} ${a.toFixed(1)}L${B.W} ${(a + t).toFixed(1)}L0 ${(a + t).toFixed(1)}Z`; shape(B, d, c, { name: 'Graph lines' }); }
    const cx = x + w * (B.tight ? .6 : .58), cw = x + w - cx, v = [.18, .3, .24, .46, .55, .78], P = v.map((a, i) => [cx + cw * (i + .3) / 5.6, y + h * (.92 - a * .92)]);
    P.forEach(([a, b], i) => B.rect(a - cw * .045, b + B.u(34), cw * .09, Math.max(4, y + h - b - B.u(34)), i === 5 ? C.fg : '#A9C6DB', { name: 'Bar', bleed: false })); const ex = [B.W + 20, P[5][1] - (B.W - P[5][0]) * .35];
    [...P, ex].slice(1).forEach((p, i) => seg(B, P[i][0], P[i][1], p[0], p[1], C.accent, B.u(9), { name: 'Trend line' })); P.forEach(([a, b]) => B.ellipse(a - B.u(13), b - B.u(13), B.u(26), B.u(26), '#FFFFFF', { name: 'Point', stroke: { color: C.accent, w: B.u(7) } }));
    say(B, { x, y, w: cx - x - B.u(30), h }, K, C, { hs: 90, hl: 3 });
  },
});

T({
  id: 'words-only', name: 'Words Only', cat: 'portfolio', tags: ['minimal', 'type', 'freelancer', 'writer', 'name', 'simple'],
  colors: { bg: '#2B50E0', fg: '#FFFFFF', accent: '#FFFFFF', muted: '#FFFFFF', soft: '#2B50E0' },
  fonts: { head: { font: 'space-grotesk', weight: 700, ls: -45, lh: 1 }, body: { font: 'space-grotesk', weight: 500, lh: 1.25 } },
  content: { headline: 'I write the words on the box', subline: 'Packaging copywriter, booking for March' },
  layout(B, C, K) {
    B.setBg(C.bg); const { x, y, w, h } = B.Z, t = B.u(9), sh = B.u(96), bx = x + B.u(6), bw = w - B.u(12);
    if (B.H > 1000) { let d = ''; const gw = bw + B.u(26), gh = h + B.u(18), l = B.u(6), bar = (a, b, ww, hh) => { const X = Math.max(0, a), Y = Math.max(0, b), X2 = Math.min(B.W, a + ww), Y2 = Math.min(B.H, b + hh); if (X2 > X && Y2 > Y) d += `M${X} ${Y}L${X2} ${Y}L${X2} ${Y2}L${X} ${Y2}Z`; }; for (let r = -2; r < 3; r++) for (let c = -2; c < 3; c++) { if (!r && !c) continue; const X = bx + gw * (c + (r % 2 ? .5 : 0)), Y = y + B.u(4) + gh * r, H = h - B.u(8); bar(X, Y, bw, l); bar(X, Y + H - l, bw, l); bar(X, Y + H - sh, bw, l); bar(X, Y, l, H); bar(X + bw - l, Y, l, H); } shape(B, d, '#4A6BEA', { name: 'Stacked boxes' }); }
    B.rect(bx, y + B.u(4), bw, h - B.u(8), null, { name: 'Box outline', bleed: false, stroke: { color: '#FFFFFF', w: t } }); B.rect(bx, y + h - sh, bw, B.u(6), '#FFFFFF', { name: 'Box line', bleed: false });
    B.stack({ x: bx + B.u(36), y: y + B.u(22), w: bw - B.u(72), h: h - sh - B.u(36) }, [{ t: K.headline, role: 'head', size: 118, fill: C.fg, maxLines: 2 }], { valign: 'middle', grow: 1.4 });
    B.stack({ x: bx + B.u(36), y: y + h - sh + B.u(6), w: bw * (B.tight ? .74 : .66), h: sh - B.u(12) }, [{ t: K.subline, size: 38, fill: C.fg, maxLines: 1 }], { valign: 'middle', grow: 1 });
    ['box', 'arrow-up', 'umbrella'].slice(0, B.tight ? 2 : 3).forEach((n, i) => B.icon(n, bx + bw - B.u(86) - i * B.u(78), y + h - sh + B.u(20), B.u(54), '#FFFFFF', { sw: 1.8 }));
  },
});

T({
  id: 'contact-sheet', name: 'Contact Sheet', cat: 'portfolio', tags: ['photographer', 'photos', 'film', 'gallery', 'portfolio', 'studio'],
  colors: { bg: '#2B2A33', fg: '#FFFFFF', accent: '#FF5A4F', muted: '#D9D6E3', soft: '#3A3944' },
  fonts: { head: { font: 'fraunces', weight: 600, ls: -25, lh: 1 }, body: { font: 'dm-mono', weight: 500, lh: 1.25 } },
  content: { headline: 'Weddings, on film', subline: 'Two dates left this fall' },
  layout(B, C, K) {
    B.setBg(C.bg); const { x, y, w, h } = B.Z, gap = B.u(16), cols = B.tight ? 2 : 3, fh = (h - gap) / 2, aw = w * (B.tight ? .5 : .52), fw = (aw - gap * (cols - 1)) / cols, ax = x + w - aw, cs = [['#F2C9A1', '#B56B3F'], ['#BFD3E6', '#4F789F'], ['#D9D2C0', '#8C7C58'], ['#E9B7B2', '#A8484C'], ['#C8DCC6', '#5B8A62'], ['#D8CBE6', '#7B609F']];
    let d = ''; const r0 = -Math.ceil(y / (fh + gap)), r1 = Math.ceil((B.H - y) / (fh + gap)), c0 = -Math.ceil(ax / (fw + gap)), c1 = Math.ceil((B.W - ax) / (fw + gap));
    for (let r = r0; r < r1; r++) for (let c = c0; c < c1; c++) { const band = r === 0 || r === 1, X = ax + c * (fw + gap), Y = y + r * (fh + gap); if (band && c < cols || (!band && B.H < 1000)) continue; const a = Math.max(0, X), b = Math.min(B.W, X + fw), t = Math.max(0, Y), m = Math.min(B.H, Y + fh); if (b - a > 2 && m - t > 2) d += `M${a.toFixed(1)} ${t.toFixed(1)}L${b.toFixed(1)} ${t.toFixed(1)}L${b.toFixed(1)} ${m.toFixed(1)}L${a.toFixed(1)} ${m.toFixed(1)}Z`; }
    if (d) shape(B, d, C.soft, { name: 'Empty frames' });
    for (let r = 0; r < 2; r++) for (let c = 0; c < cols; c++) { const k = cs[(r * cols + c) % 6]; B.photo(ax + c * (fw + gap), y + r * (fh + gap), fw, fh, { c1: k[0], c2: k[1], ink: '#FFFFFF', bleed: false }); }
    const ex = ax + (fw + gap) - fw * .06, ey = y - fh * .02; B.ellipse(ex, ey, fw * 1.1, fh * 1.04, null, { name: 'Pencil mark', stroke: { color: C.accent, w: B.u(9) }, rot: -4 });
    say(B, { x, y, w: ax - x - B.u(44), h }, K, C, { hs: 100, hl: 3 });
  },
});

// ---------------------------------------------------------------- SHOPS
T({
  id: 'icing-drip', name: 'Icing Drip', cat: 'food', tags: ['bakery', 'cake', 'dessert', 'icing', 'order', 'website banner'],
  colors: { bg: '#F7A9BE', fg: '#4A1026', accent: '#C2255C', muted: '#4A1026', soft: '#FFF3DC' },
  fonts: { head: { font: 'pacifico', weight: 400, lh: 1.25 }, body: { font: 'jost', weight: 600, lh: 1.2 } },
  content: { headline: 'Cake for any Tuesday', subline: 'Order by Thursday for the weekend' },
  layout(B, C, K) {
    B.setBg('#F3C98B'); const { x, y, w, h } = B.Z, dy = y + h * .7, q = h * .17, n = Math.ceil(B.W / q), ln = [.5, 1.25, .3, .85, 1.5, .45, 1, .25, 1.3, .6];
    const band = (a, b, c, name) => B.rect(0, a, B.W, Math.max(2, b - a), c, { name }); let yy = dy + h * .3, i = 0; while (yy < B.H) { const e = Math.min(B.H, yy + h * (i % 2 ? .42 : .1)); band(yy, e, i % 2 ? '#E9B570' : '#FFF3DC', i % 2 ? 'Sponge' : 'Cream'); yy = e; i++; }
    let d = `M0 0L${n * q} 0L${n * q} ${dy}`; for (let k = n - 1; k >= 0; k--) { const a = k * q, l = q * ln[k % 10]; d += `L${a + q * .86} ${dy}L${a + q * .86} ${dy + l}C${a + q * .86} ${dy + l + q * .55} ${a + q * .14} ${dy + l + q * .55} ${a + q * .14} ${dy + l}L${a + q * .14} ${dy}`; } shape(B, d + `L0 ${dy}Z`, C.bg, { name: 'Icing' });
    const r = rnd(8), cs = ['#C2255C', '#FFF3DC', '#2F9C95', '#F6C445', '#7A3FA0'], tx = x + w * (B.tight ? .74 : .7); for (let k = 0; k < 34 + (B.H > 1000 ? 90 : 14); k++) { const px = r() * B.W, py = r() * (dy - B.u(20)); if (px > x - B.u(40) && px < tx && py > y - B.u(20)) continue; B.rect(px, py, B.u(34), B.u(11), cs[k % 5], { name: 'Sprinkle', radius: B.u(6), rot: Math.round(r() * 180), bleed: false }); }
    const cr = h * .17, cx = x + w * .88, cy = y + h * .52; B.ellipse(cx - cr, cy - cr, cr * 2, cr * 2, C.accent, { name: 'Cherry' }); B.ellipse(cx - cr * .5, cy - cr * .55, cr * .42, cr * .3, '#F07FA0', { name: 'Shine', rot: -30 }); shape(B, `M${cx} ${cy - cr * .8}Q${cx + cr * .2} ${cy - cr * 2.2} ${cx + cr * 1.1} ${cy - cr * 2.7}`, null, { name: 'Stem', stroke: { color: '#2F6B3A', w: B.u(9) } });
    say(B, { x, y, w: w * (B.tight ? .72 : .7), h: h * .69 }, K, C, { hs: 88, hl: B.tight ? 2 : 1, ss: 42, sl: 1, mt: 16, st: { grow: 1.25 } });
  },
});

T({
  id: 'thirty-off', name: 'Thirty Off', cat: 'shop', tags: ['sale', 'discount', 'website banner', 'percent', 'coats', 'button'],
  colors: { bg: '#0E4D45', fg: '#FFFFFF', accent: '#FFB3A7', muted: '#D6EEE8', soft: '#0A3B35' },
  fonts: { head: { font: 'plus-jakarta-sans', weight: 800, ls: -35, lh: 1.02 }, body: { font: 'plus-jakarta-sans', weight: 600, lh: 1.25 } },
  content: { headline: 'Winter coats, marked down', subline: 'Ends Sunday at midnight', cta: 'Shop coats', tag: '30%' },
  layout(B, C, K) {
    B.setBg(C.bg); const { x, y, w, h } = B.Z, sx = x + w * (B.tight ? .575 : .56), k = .22, up = y * k, dn = (B.H - y) * k; poly(B, [[sx + up, 0], [B.W + 5, 0], [B.W + 5, B.H], [sx - dn, B.H]], C.accent, { name: 'Panel' });
    for (let i = 1; i < 3; i++) { const g = -B.u(26) * i, t = B.u(9); poly(B, [[sx + up + g, 0], [sx + up + g + t, 0], [sx - dn + g + t, B.H], [sx - dn + g, B.H]], C.accent, { name: 'Stripe' }); }
    const px = sx + B.u(46); big(B, { x: px, y: y + h * (B.tight ? .1 : .04), w: x + w - px, h: h * (B.tight ? .56 : .78) }, K.tag, { fill: '#0A3B35', align: 'center', valign: B.tight ? 'bottom' : 'middle', grow: 6 }); B.stack({ x: px, y: y + h * (B.tight ? .67 : .78), w: x + w - px, h: h * .18 }, [{ t: 'off every coat', role: 'head', size: 52, fill: '#0A3B35', maxLines: 1 }], { align: 'center', valign: 'middle', grow: 1.2 });
    const tw = sx - x - B.u(B.tight ? 128 : 100), bh = B.u(84); const r = B.stack({ x, y, w: tw, h: h - bh - B.u(30) }, [{ t: K.headline, role: 'head', size: B.tight ? 62 : 74, fill: C.fg, maxLines: 2 }, { t: K.subline, size: 36, fill: C.muted, mt: 14, maxLines: 2 }], { valign: 'middle', grow: 1.2 });
    const by = Math.min(y + h - bh, r.bottom + B.u(28)), bw = Math.min(tw, B.u(300)); B.rect(x, by, bw, bh, '#FFFFFF', { name: 'Button', bleed: false, radius: B.u(8) }); B.stack({ x: x + B.u(20), y: by, w: bw - B.u(40), h: bh }, [{ t: K.cta, size: 40, weight: 800, fill: '#0E4D45', maxLines: 1 }], { align: 'center', valign: 'middle', grow: 1 });
  },
});

// ---------------------------------------------------------------- BEAUTY
T({
  id: 'open-petals', name: 'Open Petals', cat: 'beauty', tags: ['spa', 'skincare', 'salon', 'flower', 'studio', 'soft'],
  colors: { bg: '#E3EBDD', fg: '#4B1230', accent: '#B83360', muted: '#5D3046', soft: '#F29CAE' },
  fonts: { head: { font: 'cormorant-garamond', weight: 700, ls: -15, lh: .98 }, body: { font: 'figtree', weight: 600, lh: 1.25 } },
  content: { headline: 'Good skin takes its time', subline: 'Facials and peels, by appointment' },
  layout(B, C, K) {
    B.setBg(C.bg); const { x, y, w, h } = B.Z, yt = B.H > 1000, cx = x + w * (B.tight ? .84 : .83), cy = y + h * .5, R = yt ? h * 1.15 : h * .62;
    const ring = (n, r, wd, c, off, X = cx, Y = cy) => { for (let i = 0; i < n; i++) { const a = i / n * 360 + off, ph = r, pw = r * wd, e = B.rect(X - pw / 2, Y - ph, pw, ph, c, { name: 'Petal', kind: 'path', d: 'M50 100C-14 70 -4 18 50 0C104 18 114 70 50 100Z', bleed: false }); B.rotateAbout([e], X, Y, a); } };
    if (yt) [[B.W * .02, B.H * .98, h * 1.9], [B.W * .99, B.H * .02, h * 1.5], [B.W * .2, B.H * .04, h * .8]].forEach(([a, b, r]) => { ring(10, r, .5, '#D3E0CA', 18, a, b); ring(8, r * .62, .5, '#C3D5B7', 0, a, b); });
    ring(10, R * (yt ? 1 : 1.12), .5, '#F6BFC8', 18); ring(10, R * (yt ? .74 : .86), .48, C.soft, 0); ring(8, R * .56, .5, '#D9607F', 22); ring(6, R * .34, .56, C.accent, 0); B.ellipse(cx - R * .09, cy - R * .09, R * .18, R * .18, '#F6C445', { name: 'Center' });
    const lim = cx - R * (yt ? .98 : 1.1); say(B, { x, y, w: Math.max(w * .5, lim - x - B.u(10)), h }, K, C, { hs: 120, hl: 3 }); void yt;
  },
});

// ---------------------------------------------------------------- PORTFOLIO AND COMMUNITY
T({
  id: 'spine-shelf', name: 'Spine Shelf', cat: 'portfolio', tags: ['author', 'books', 'bookshelf', 'reading', 'library', 'novel'],
  colors: { bg: '#F1C40F', fg: '#1C1C3C', accent: '#C0392B', muted: '#1C1C3C', soft: '#8A4B22' },
  fonts: { head: { font: 'abril-fatface', weight: 400, lh: 1.04 }, body: { font: 'lora', weight: 600, lh: 1.25 } },
  content: { headline: 'Novels with muddy boots', subline: 'The next one is out in May' },
  layout(B, C, K) {
    B.setBg('#F4C531'); const { x, y, w, h } = B.Z, g = y + h * .93, sx = x + w * (B.tight ? .53 : .52), cs = ['#1C1C3C', '#C0392B', '#0E7C66', '#F7EBD3', '#2D6CB5', '#7A2E5D', '#E8743B'], ws = [.13, .17, .1, .15, .12, .19, .11, .14], hs = [.86, .74, .92, .8, .68, .88, .78, .95]; let cx = sx, i = 0;
    const row = (base, from, k) => { let a = from; let j = k; while (a < B.W) { const bw = h * ws[j % 8], bh = h * hs[(j * 3) % 8] * .97, c = cs[j % 7], ink = c === '#F7EBD3' ? '#1C1C3C' : '#F7EBD3'; B.rect(a, base - bh, bw, bh, c, { name: 'Book', bleed: false }); B.rect(a, base - bh * .88, bw, B.u(8), ink, { name: 'Band', bleed: false }); B.rect(a, base - bh * .14, bw, B.u(8), ink, { name: 'Band', bleed: false }); if (j % 3 === 0) B.rect(a + bw * .32, base - bh * .72, bw * .36, bh * .42, ink, { name: 'Title plate', bleed: false }); else if (j % 3 === 1) B.ellipse(a + bw * .28, base - bh * .56, bw * .44, bw * .44, ink, { name: 'Emblem' }); a += bw + B.u(3); j++; if (j % 9 === 5) { a += h * .06; const lb = h * .12, lh = h * .8, e = B.rect(a + h * .1, base - lh - h * .004, lb, lh, cs[(j + 2) % 7], { name: 'Leaning book', bleed: false, rot: -9 }); void e; a += h * .32; } } };
    if (B.H > 1000) { const st = h * 1.16; for (let k = -2; k < 3; k++) { if (!k) continue; const b = g + st * k; if (b - h > B.H) continue; row(b, B.W * (k % 2 ? .02 : .3), Math.abs(k) * 3 + 1); B.rect(0, b, B.W, h * .08, C.soft, { name: 'Shelf' }); } }
    row(g, cx, i); B.rect(0, g, B.W, B.H > 1000 ? h * .08 : B.H - g, C.soft, { name: 'Shelf' });
    say(B, { x, y, w: sx - x - B.u(36), h: h * .9 }, K, C, { hs: 92, hl: 3 });
  },
});

T({
  id: 'garden-beds', name: 'Garden Beds', cat: 'community', tags: ['garden', 'community', 'plants', 'volunteer', 'club', 'farm'],
  colors: { bg: '#2F6B3A', fg: '#FFFFFF', accent: '#FFD84D', muted: '#E4F3DF', soft: '#6B4226' },
  fonts: { head: { font: 'baloo-2', weight: 800, ls: -15, lh: .98 }, body: { font: 'baloo-2', weight: 600, lh: 1.2 } },
  content: { headline: 'Dig in on Saturdays', subline: 'Shared garden, spare gloves, 9 to noon' },
  layout(B, C, K) {
    B.setBg(C.bg); const { x, y, w, h } = B.Z, yt = B.H > 1000, bh = h * .29, st = h * .355, bx = x + w * .54, kinds = [['#8FD06A', '#5FAE45', 'blob-1'], ['#E4572E', '#B93A17', 'blob-2'], ['#C9E26B', '#8DB13A', 'blob-3'], ['#B06AB3', '#7F3F84', 'blob-1'], ['#F3A23A', '#C97A15', 'blob-2']];
    const r0 = yt ? -Math.ceil(y / st) : 0, r1 = yt ? Math.ceil((B.H - y) / st) : 3;
    for (let r = r0; r < r1; r++) { const by = y + st * r, a = r >= 0 && r < 3 ? bx : B.W * (r % 2 ? .04 : .12), k = kinds[((r % 5) + 5) % 5]; B.rect(a, by, B.W - a + B.u(60), bh, C.soft, { name: 'Bed', bleed: false, radius: bh * .22 }); B.rect(a, by + bh * .47, B.W - a, B.u(6), '#51301A', { name: 'Furrow', bleed: false }); const d = bh * .8, n = Math.floor((B.W - a) / (d * 1.16)) + 1; if (yt && (r < -1 || r > 3)) { let p = ''; for (let i = 0; i < n; i++) { const cx = a + bh * .16 + i * d * 1.16, m = by + bh * .1, e = d / 2; p += `M${cx} ${m + e}C${cx} ${m - e * .33} ${cx + d} ${m - e * .33} ${cx + d} ${m + e}C${cx + d} ${m + e * 2.33} ${cx} ${m + e * 2.33} ${cx} ${m + e}Z`; } shape(B, p, k[0], { name: 'Plants' }); continue; }
      for (let i = 0; i < n; i++) { const px = a + bh * .16 + i * d * 1.16; B.solid(k[2], px, by + bh * .1, d, d, k[0], { name: 'Plant', rot: (i * 47) % 360 }); B.solid(k[2], px + d * .24, by + bh * .1 + d * .24, d * .52, d * .52, k[1], { name: 'Plant heart', rot: (i * 47 + 40) % 360 }); } }
    say(B, { x, y, w: bx - x - B.u(40), h }, K, C, { hs: 106, hl: 3, sf: C.accent });
  },
});

T({
  id: 'toy-blocks', name: 'Toy Blocks', cat: 'community', tags: ['kids', 'classes', 'school', 'workshop', 'blocks', 'play'],
  colors: { bg: '#D9F0F7', fg: '#1D3557', accent: '#E63946', muted: '#1D3557', soft: '#FFFFFF' },
  fonts: { head: { font: 'titan-one', weight: 400, lh: 1 }, body: { font: 'baloo-2', weight: 700, lh: 1.2 } },
  content: { headline: 'Saturday makers', subline: 'Craft mornings for ages 4 to 9' },
  layout(B, C, K) {
    B.setBg(C.bg); const { x, y, w, h } = B.Z, g = y + h * .94, q = h * .225, ax = x + w - q * (B.tight ? 5 : 6), c = { r: '#E63946', y: '#FFC93C', b: '#2D7DD2', g: '#2A9D6F', p: '#F2789F', o: '#F3722C' };
    const box = (a, b, ww, hh, f) => B.rect(ax + a * q, g - (b + hh) * q, ww * q, hh * q, f, { name: 'Block', bleed: false }), arch = (a, b, f) => { const X = ax + a * q, Y = g - (b + 1) * q; shape(B, `M${X} ${Y + q}L${X} ${Y}L${X + 2 * q} ${Y}L${X + 2 * q} ${Y + q}L${X + 1.55 * q} ${Y + q}C${X + 1.55 * q} ${Y + q * .27} ${X + .45 * q} ${Y + q * .27} ${X + .45 * q} ${Y + q}Z`, f, { name: 'Arch block' }); }, tri = (a, b, ww, f) => poly(B, [[ax + a * q, g - b * q], [ax + (a + ww / 2) * q, g - (b + .8) * q], [ax + (a + ww) * q, g - b * q]], f, { name: 'Roof block' }), half = (a, b, ww, f) => { const X = ax + a * q, Y = g - b * q, R = ww * q / 2; shape(B, `M${X} ${Y}C${X} ${Y - R * 1.333} ${X + R * 2} ${Y - R * 1.333} ${X + R * 2} ${Y}Z`, f, { name: 'Half round' }); };
    const tower = o => { box(o, 0, 1, 1, c.b); arch(o + 1, 0, c.r); box(o + 3, 0, 1, 2, c.g); box(o, 1, 1, 1, c.y); box(o + 1, 1, 2, 1, c.p); tri(o, 2, 1, c.o); half(o + 1, 2, 2, c.b); tri(o + 3, 2, 1, c.r); B.ellipse(ax + (o + 1.75) * q, g - 1.75 * q, q * .5, q * .5, '#FFFFFF', { name: 'Dot' }); box(o + 4, 0, 1, 1, c.o); B.ellipse(ax + (o + 4.05) * q, g - 1.9 * q, q * .9, q * .9, c.y, { name: 'Ball' }); };
    tower(0); if (!B.tight) { box(5.1, 0, .9, 1.5, c.p); half(5.1, 1.5, .9, c.g); } if (B.W - (x + w) > q * 3) { for (let o = B.tight ? 6 : 7; ax + o * q < B.W; o += 6) tower(o); } if (B.H > 1000) for (let o = -8 - Math.round(w / q); ax + (o + 6) * q > 0; o -= 6) tower(o + Math.round(6)); 
    B.rect(0, g, B.W, B.H - g, '#F3B95F', { name: 'Table' }); B.rect(0, g, B.W, B.u(10), '#D99A3B', { name: 'Table edge' }); if (B.H > 1000) for (let k = 1; k < 4; k++) B.rect(0, g + (B.H - g) * k / 4, B.W, B.u(7), '#E5A94C', { name: 'Table board' });
    if (B.H > 1000) { const n = 16, t = B.W / n, sag = f => B.H * .06 + Math.sin(f * Math.PI) * B.H * .07; for (let i = 0; i < n; i++) { const a = i * t, b = a + t; poly(B, [[a, sag(i / n)], [b, sag((i + 1) / n)], [(a + b) / 2, (sag(i / n) + sag((i + 1) / n)) / 2 + t * .95]], Object.values(c)[i % 6], { name: 'Bunting' }); } }
    say(B, { x, y, w: ax - x - B.u(30), h: h * .92 }, K, C, { hs: 100, hl: 2 });
  },
});

// ---------------------------------------------------------------- MUSIC AND PODCAST
T({
  id: 'late-keys', name: 'Late Keys', cat: 'music', tags: ['musician', 'piano', 'band', 'live music', 'jazz', 'teacher'],
  colors: { bg: '#7A1023', fg: '#FFF3DF', accent: '#FFB84D', muted: '#FFD9A8', soft: '#1B0D10' },
  fonts: { head: { font: 'monoton', weight: 400, lh: 1.1 }, body: { font: 'jost', weight: 600, lh: 1.2 } },
  content: { headline: 'Late set', subline: 'Live piano, Fridays from nine' },
  layout(B, C, K) {
    B.setBg(C.bg); const { x, y, w, h } = B.Z, ky = y + h * .72, kh = B.H - ky, kw = h * .2, n = Math.ceil(B.W / kw); B.rect(0, ky - B.u(16), B.W, B.u(16), C.accent, { name: 'Felt' }); B.rect(0, ky, B.W, kh, '#FFF8EC', { name: 'White keys' });
    let d = ''; for (let i = 1; i < n; i++) d += `M${(i * kw - 2).toFixed(1)} ${ky}L${(i * kw + 2).toFixed(1)} ${ky}L${(i * kw + 2).toFixed(1)} ${B.H}L${(i * kw - 2).toFixed(1)} ${B.H}Z`; shape(B, d, '#C9B9A5', { name: 'Key gaps' }); d = ''; for (let i = 1; i <= n; i++) if (![0, 3].includes(i % 7)) d += `M${(i * kw - kw * .3).toFixed(1)} ${ky}L${(i * kw + kw * .3).toFixed(1)} ${ky}L${(i * kw + kw * .3).toFixed(1)} ${(ky + kh * .6).toFixed(1)}L${(i * kw - kw * .3).toFixed(1)} ${(ky + kh * .6).toFixed(1)}Z`; shape(B, d, C.soft, { name: 'Black keys' });
    d = ''; for (let a = 0; a < B.W; a += kw * .5) d += `M${a.toFixed(1)} 0L${Math.min(B.W, a + kw * .2).toFixed(1)} 0L${Math.min(B.W, a + kw * .2).toFixed(1)} ${ky - B.u(16)}L${a.toFixed(1)} ${ky - B.u(16)}Z`; shape(B, d, '#6B0C1D', { name: 'Curtain folds' });
    say(B, { x, y, w, h: h * .66 }, K, C, { hs: 150, hl: 1, sl: 1, ss: 44, mt: 4, st: { align: 'center', grow: 1.2 } });
  },
});

T({
  id: 'two-hosts', name: 'Two Hosts', cat: 'music', tags: ['podcast', 'hosts', 'show', 'interview', 'photos', 'talk'],
  colors: { bg: '#5B2A86', fg: '#FFFFFF', accent: '#FFD23F', muted: '#FFFFFF', soft: '#F25F5C' },
  fonts: { head: { font: 'archivo-black', weight: 400, ls: -30, lh: 1 }, body: { font: 'figtree', weight: 700, lh: 1.25 } },
  content: { headline: 'We both sell socks', subline: 'A podcast about shops, Wednesdays' },
  layout(B, C, K) {
    B.setBg('#1A6E62'); const { x, y, w, h } = B.Z, yt = B.H > 1000, d = Math.min(h * .84, w * .27), cx = x + w - d * .95; B.rect(cx, 0, B.W - cx, B.H, '#F2B632', { name: 'Second color' });
    const bub = (a, b, ww, hh, c, dir) => { B.rect(a, b, ww, hh, c, { name: 'Speech shape', bleed: false, radius: hh * .28 }); poly(B, [[a + ww * (dir > 0 ? .2 : .62), b + hh - 4], [a + ww * (dir > 0 ? .4 : .82), b + hh - 4], [a + ww * (dir > 0 ? .12 : .9), b + hh * 1.2]], c, { name: 'Speech tail' }); };
    if (yt) { bub(B.W * .06, B.H * .1, B.W * .3, h * .62, '#2A9182', 1); bub(B.W * .78, B.H * .72, B.W * .17, h * .5, '#FFCB57', -1); bub(B.W * .14, B.H * .72, B.W * .26, h * .5, '#2A9182', 1); bub(B.W * .8, B.H * .08, B.W * .15, h * .55, '#FFCB57', -1); }
    B.photo(cx - d * .97, y + h - d, d, d, { mask: 'circle', c1: '#FFE1C2', c2: '#E07A4F', ink: '#FFFFFF', bleed: false, stroke: { color: '#FFFFFF', w: B.u(9) } }); B.photo(cx - d * .06, y, d, d, { mask: 'circle', c1: '#D7E6F7', c2: '#3F6FA8', ink: '#FFFFFF', bleed: false, stroke: { color: '#FFFFFF', w: B.u(9) } });
    say(B, { x, y, w: cx - d - x - B.u(34), h }, K, C, { hs: 92, hl: 3, sf: '#FFFFFF' });
  },
});

// ---------------------------------------------------------------- HOLIDAY
T({
  id: 'string-lights', name: 'String Lights', cat: 'holiday', tags: ['christmas', 'december', 'lights', 'late opening', 'market', 'festive'],
  colors: { bg: '#123B2E', fg: '#FFF6E0', accent: '#FFC845', muted: '#CFE6DA', soft: '#E2483D' },
  fonts: { head: { font: 'playfair-display', weight: 800, ls: -15, lh: 1.02 }, body: { font: 'jost', weight: 600, lh: 1.25 } },
  content: { headline: 'Open late all December', subline: 'Monday to Saturday until 8pm' },
  layout(B, C, K) {
    B.setBg(C.bg); const { x, y, w, h } = B.Z, yt = B.H > 1000, cs = ['#FFC845', '#E2483D', '#7FD1C7', '#FFF6E0', '#F39AA8'], b = B.u(yt ? 30 : 26);
    const wire = (y0, sag, n, off) => { const sw = B.W / n, step = b * 3.1; for (let i = 0; i < n; i++) { const a = sw * i, m = y0 + sag * 2; shape(B, `M${a} ${y0}Q${a + sw / 2} ${m} ${a + sw} ${y0}`, null, { name: 'Wire', stroke: { color: '#4E7A69', w: B.u(5) } }); const k = Math.floor(sw / step); for (let j = 1; j < k; j++) { const t = j / k, px = a + sw * t, py = y0 + 2 * t * (1 - t) * sag * 2; B.rect(px - b * .28, py, b * .56, b * .5, '#2B5747', { name: 'Socket', bleed: false }); B.solid('drop', px - b * .55, py + b * .3, b * 1.1, b * 1.5, cs[(j + i * 2 + off) % 5], { name: 'Bulb', rot: 180 }); } } };
    if (yt) { wire(B.H * .04, B.u(150), 3, 0); wire(B.H * .2, B.u(130), 4, 2); wire(B.H * .68, B.u(120), 3, 1); wire(B.H * .82, B.u(140), 4, 3); } else { wire(-B.u(14), h * .17, 4, 0); wire(B.H - h * .27, h * .12, 3, 2); }
    say(B, yt ? { x, y, w, h: h * .96 } : { x, y: y + h * .2, w, h: h * .5 }, K, C, { hs: 104, hl: yt ? 1 : 2, sf: C.accent, st: { align: 'center', grow: 1.35 } });
  },
});

export const BANNER_TEMPLATES = D;
