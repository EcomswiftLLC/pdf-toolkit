// Text as artwork: layout, bending, effects and drawing. Every effect is a list of vector steps, painted on canvas or written as SVG.
import { shape, glyphCmds, hasGlyph } from './signature-generator-type.js';

const F = (name, file, moods, w) => ({ id: file, name, moods, weights: w || [[400, 'Regular']] });
const W = { 100: 'Thin', 300: 'Light', 400: 'Regular', 500: 'Medium', 600: 'Semibold', 700: 'Bold', 800: 'Extra bold', 900: 'Black' };
const w = (...l) => l.map(x => [x, W[x]]);
export const MOODS = [['all', 'All'], ['script', 'Script'], ['bold', 'Bold poster'], ['playful', 'Playful'], ['elegant', 'Elegant'], ['classic', 'Classic serif'], ['modern', 'Clean modern'], ['retro', 'Retro'], ['tech', 'Tech and mono']];
export const FONTS = [
  F('Pacifico', 'pacifico', 'script retro playful'), F('Yellowtail', 'yellowtail', 'script retro'), F('Kaushan Script', 'kaushan-script', 'script bold'), F('Great Vibes', 'great-vibes', 'script elegant'), F('Allura', 'allura', 'script elegant'), F('Alex Brush', 'alex-brush', 'script elegant'), F('Parisienne', 'parisienne', 'script elegant retro'), F('Sacramento', 'sacramento', 'script'), F('Satisfy', 'satisfy', 'script playful'), F('Dancing Script', 'dancing-script', 'script playful', w(400, 500, 600, 700)), F('Caveat', 'caveat', 'script playful', w(400, 500, 600, 700)), F('Permanent Marker', 'permanent-marker', 'script playful bold'),
  F('Lilita One', 'lilita-one', 'bold playful retro'), F('Anton', 'anton', 'bold'), F('Bebas Neue', 'bebas-neue', 'bold modern'), F('Alfa Slab One', 'alfa-slab-one', 'bold retro classic'), F('Archivo Black', 'archivo-black', 'bold modern'), F('Big Shoulders', 'big-shoulders-display', 'bold tech', w(300, 400, 500, 600, 700, 800, 900)), F('Oswald', 'oswald', 'bold modern', w(300, 400, 500, 600, 700)), F('League Spartan', 'league-spartan', 'bold modern', w(300, 400, 500, 600, 700, 800, 900)), F('Passion One', 'passion-one', 'bold playful', w(400, 700, 900)), F('Titan One', 'titan-one', 'bold playful'), F('Luckiest Guy', 'luckiest-guy', 'bold playful'), F('Bungee', 'bungee', 'bold retro'),
  F('Bangers', 'bangers', 'playful bold'), F('Chewy', 'chewy', 'playful'), F('Baloo', 'baloo-2', 'playful', w(400, 500, 600, 700, 800)), F('Fredoka', 'fredoka', 'playful modern', w(300, 400, 500, 600, 700)), F('Londrina Solid', 'londrina-solid', 'playful bold', w(100, 300, 400, 900)), F('Righteous', 'righteous', 'retro playful'), F('Monoton', 'monoton', 'retro'), F('Abril Fatface', 'abril-fatface', 'retro classic elegant bold'),
  F('Playfair Display', 'playfair-display', 'elegant classic', w(400, 500, 600, 700, 800, 900)), F('Bodoni Moda', 'bodoni-moda', 'elegant classic', w(400, 500, 600, 700, 800, 900)), F('Cinzel', 'cinzel', 'elegant classic', w(400, 500, 600, 700, 800, 900)), F('Cormorant', 'cormorant', 'elegant classic', w(300, 400, 500, 600, 700)), F('Cormorant Garamond', 'cormorant-garamond', 'elegant classic', w(300, 400, 500, 600, 700)), F('Italiana', 'italiana', 'elegant'), F('Forum', 'forum', 'elegant classic'), F('Marcellus', 'marcellus', 'elegant classic'), F('Gilda Display', 'gilda-display', 'elegant classic'), F('Prata', 'prata', 'elegant classic'), F('Tenor Sans', 'tenor-sans', 'elegant modern'),
  F('DM Serif Display', 'dm-serif-display', 'classic elegant'), F('Fraunces', 'fraunces', 'classic retro', w(300, 400, 600, 700, 900)), F('Lora', 'lora', 'classic', w(400, 500, 600, 700)), F('Libre Baskerville', 'libre-baskerville', 'classic', w(400, 700)),
  F('Montserrat', 'montserrat', 'modern', w(300, 400, 500, 600, 700, 800)), F('Poppins', 'poppins', 'modern', w(300, 400, 500, 600, 700, 800)), F('Outfit', 'outfit', 'modern', w(300, 400, 500, 600, 700, 800)), F('Raleway', 'raleway', 'modern elegant', w(300, 400, 500, 600, 700, 800)), F('Jost', 'jost', 'modern retro', w(300, 400, 500, 600, 700)), F('Urbanist', 'urbanist', 'modern', w(300, 400, 500, 600, 700, 800)), F('Sora', 'sora', 'modern tech', w(300, 400, 600, 700, 800)), F('Manrope', 'manrope', 'modern', w(300, 400, 500, 600, 700, 800)), F('Figtree', 'figtree', 'modern', w(300, 400, 500, 600, 700, 800)), F('Lexend', 'lexend', 'modern', w(300, 400, 500, 600, 700)), F('DM Sans', 'dm-sans', 'modern', w(300, 400, 500, 700)), F('Inter', 'inter', 'modern', w(300, 400, 500, 600, 700, 800)), F('Work Sans', 'work-sans', 'modern', w(300, 400, 500, 600, 700)), F('Plus Jakarta Sans', 'plus-jakarta-sans', 'modern', w(300, 400, 500, 600, 700, 800)), F('Red Hat Display', 'red-hat-display', 'modern', w(400, 500, 700, 900)),
  F('Unbounded', 'unbounded', 'tech bold modern', w(300, 400, 500, 600, 700, 800, 900)), F('Syne', 'syne', 'tech modern', w(400, 500, 600, 700, 800)), F('Space Grotesk', 'space-grotesk', 'tech modern', w(300, 400, 500, 600, 700)), F('Space Mono', 'space-mono', 'tech retro', w(400, 700)), F('JetBrains Mono', 'jetbrains-mono', 'tech', w(300, 400, 500, 600, 700, 800)), F('DM Mono', 'dm-mono', 'tech', w(300, 400, 500)),
];
export const fontOf = id => FONTS.find(f => f.id === id) || FONTS[0];
export const heaviest = f => f.weights[f.weights.length - 1][0];
export const fileOf = (f, weight) => `${f.id}-${f.weights.some(x => x[0] === +weight) ? weight : heaviest(f)}-normal.woff`;
export const BACKUP = 'pdfjs/standard_fonts/LiberationSans-Bold.ttf';
const JOINED = new Set(['pacifico', 'yellowtail', 'kaushan-script', 'great-vibes', 'allura', 'alex-brush', 'parisienne', 'sacramento', 'satisfy', 'dancing-script']);

// ---- color helpers
const rgb = c => { const n = parseInt(c.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
export const mix = (a, b, t) => { const x = rgb(a), y = rgb(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
export const lum = c => { const f = v => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }, [r, g, b] = rgb(c); return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };

// ---- letters -> path commands, 1000 units to the em. -> { cmds, bands, missing, swapped }
export function layout(lines, face, backup, o) {
  const missing = new Set(), swapped = new Set(), joined = JOINED.has(o.font), rows = [];
  for (const raw of lines) {
    const runs = []; let cur = null;
    for (const ch of raw.normalize('NFC')) {
      const f = hasGlyph(face, ch) ? face : backup && hasGlyph(backup, ch) ? backup : null;
      if (!f) { if (!/\p{M}|\ufe0f|\u200d/u.test(ch)) missing.add(ch); continue; }
      if (f === backup) swapped.add(ch);
      if (cur && cur.f === f) cur.t += ch; else runs.push(cur = { f, t: ch });
    }
    const cmds = []; let x = 0, any = false;
    for (const r of runs) {
      const s = shape(r.f, r.t, { liga: joined && !o.spacing }), k = 1000 / r.f.em;
      s.glyphs.forEach((g, i) => { const dx = x + g.x * k + i * o.spacing * 10; for (const c of glyphCmds(r.f, g.g)) { const n = [c[0]]; for (let j = 1; j < c.length; j += 2) n.push(c[j] * k + dx, c[j + 1] * k); cmds.push(n); if (c[0] !== 'M' && c[0] !== 'Z') any = true; } });
      x += s.w * k + s.glyphs.length * o.spacing * 10;
    }
    if (any) rows.push({ cmds, b: boxOf(cmds) });
  }
  if (!rows.length) return { cmds: [], bands: [], missing: [...missing], swapped: [...swapped] };
  const maxW = Math.max(...rows.map(r => r.b.w)); let y = 0; const out = [], bands = [];
  // the height of a flat capital keeps lines evenly spaced whatever letters they hold
  const cap = 1000 * ((face.ot.tables.os2 && face.ot.tables.os2.sCapHeight) || face.em * 0.7) / face.em;
  rows.forEach((r, i) => {
    const k = o.same && rows.length > 1 ? Math.min(4, maxW / r.b.w) : 1, wid = r.b.w * k, off = (o.align === 'left' ? 0 : o.align === 'right' ? maxW - wid : (maxW - wid) / 2) - r.b.x * k;
    y += cap * k + (i ? 1000 * (o.leading / 100) * (o.same ? 0.5 : 1) : 0);
    for (const c of r.cmds) { const n = [c[0]]; for (let j = 1; j < c.length; j += 2) n.push(c[j] * k + off, c[j + 1] * k + y); out.push(n); }
    bands.push([y + r.b.y * k, y + (r.b.y + r.b.h) * k]);
  });
  for (let i = 1; i < bands.length; i++) if (bands[i - 1][1] > bands[i][0]) bands[i - 1][1] = bands[i][0] = (bands[i - 1][1] + bands[i][0]) / 2;
  return { cmds: out, bands, missing: [...missing], swapped: [...swapped] };
}
export function boxOf(cmds) {
  let a = 1e9, b = 1e9, c = -1e9, d = -1e9, x = 0, y = 0; const add = (px, py) => { if (px < a) a = px; if (px > c) c = px; if (py < b) b = py; if (py > d) d = py; };
  for (const k of cmds) { if (k[0] === 'Z') continue; if (k[0] === 'M' || k[0] === 'L') add(k[1], k[2]); else for (let i = 1; i <= 8; i++) { const p = at(k, x, y, i / 8); add(p[0], p[1]); } x = k[k.length - 2]; y = k[k.length - 1]; }
  return a > c ? { x: 0, y: 0, w: 0, h: 0 } : { x: a, y: b, w: c - a, h: d - b };
}
function at(k, x, y, t) {
  const u = 1 - t;
  if (k[0] === 'L') return [x + (k[1] - x) * t, y + (k[2] - y) * t];
  if (k[0] === 'Q') return [u * u * x + 2 * u * t * k[1] + t * t * k[3], u * u * y + 2 * u * t * k[2] + t * t * k[4]];
  return [u ** 3 * x + 3 * u * u * t * k[1] + 3 * u * t * t * k[3] + t ** 3 * k[5], u ** 3 * y + 3 * u * u * t * k[2] + 3 * u * t * t * k[4] + t ** 3 * k[6]];
}

// ---- bending. amount -100..100
export const SHAPES = [['none', 'Straight'], ['curve', 'Curve'], ['arch', 'Arch'], ['wave', 'Wave'], ['bulge', 'Bulge'], ['rise', 'Rise']];
// -> { cmds, warp(cmds), point(x, y), straight }: stripes and shading go through the same bend as the letters
export function bend(cmds, kind, amount) {
  const v = amount / 100; if (kind === 'none' || !v || !cmds.length) return { cmds, warp: c => c, point: (x, y) => [x, y], straight: true };
  const b = boxOf(cmds), cx = b.x + b.w / 2, cy = b.y + b.h / 2; let f;
  if (kind === 'curve') { let R = b.w / (Math.abs(v) * Math.PI * 1.7); R = Math.max(R, b.h * 0.62) * Math.sign(v); f = (x, y) => { const a = (x - cx) / R, r = R - (y - cy); return [cx + r * Math.sin(a), cy + R - r * Math.cos(a)]; }; }
  else if (kind === 'arch') { const hgt = v * Math.min(b.w * 0.42, b.h * 1.6); f = (x, y) => { const u = (x - cx) / (b.w / 2); return [x, y - hgt * (1 - u * u)]; }; }
  else if (kind === 'wave') { const A = v * Math.min(b.w * 0.14, b.h * 0.6); f = (x, y) => [x, y - A * Math.sin((x - b.x) / b.w * Math.PI * 2)]; }
  else if (kind === 'bulge') f = (x, y) => { const u = (x - cx) / (b.w / 2), s = v > 0 ? 1 + 1.3 * v * (1 - u * u) : 1 - 1.3 * v * u * u; return [x, cy + (y - cy) * s]; };
  else f = (x, y) => [x, y - v * 0.45 * (x - cx)];
  const warp = src => {
  const out = []; let x = 0, y = 0;
  const push = c => { const n = [c[0]]; for (let j = 1; j < c.length; j += 2) n.push(...f(c[j], c[j + 1])); out.push(n); };
  let sx = 0, sy = 0;
  const line = (ex, ey) => { const n = Math.max(1, Math.ceil(Math.hypot(ex - x, ey - y) / 45)); for (let i = 1; i <= n; i++) push(['L', x + (ex - x) * i / n, y + (ey - y) * i / n]); };
  for (const c of src) {
    if (c[0] === 'M') { push(c); sx = c[1]; sy = c[2]; } else if (c[0] === 'Z') { if (Math.hypot(sx - x, sy - y) > 1) line(sx, sy); out.push(['Z']); x = sx; y = sy; continue; } else if (c[0] === 'L') line(c[1], c[2]);
    else { // split curves in halves until short, so that the bend stays smooth
      const go = (px, py, k, depth) => { if (!depth) return push(k); const m = (a, d) => (a + d) / 2;
        if (k[0] === 'Q') { const ax = m(px, k[1]), ay = m(py, k[2]), bx = m(k[1], k[3]), by = m(k[2], k[4]), mx = m(ax, bx), my = m(ay, by); go(px, py, ['Q', ax, ay, mx, my], depth - 1); go(mx, my, ['Q', bx, by, k[3], k[4]], depth - 1); } else { const ax = m(px, k[1]), ay = m(py, k[2]), bx = m(k[1], k[3]), by = m(k[2], k[4]), dx = m(k[3], k[5]), dy = m(k[4], k[6]), ex = m(ax, bx), ey = m(ay, by), gx = m(bx, dx), gy = m(by, dy), mx = m(ex, gx), my = m(ey, gy); go(px, py, ['C', ax, ay, ex, ey, mx, my], depth - 1); go(mx, my, ['C', gx, gy, dx, dy, k[5], k[6]], depth - 1); } };
      const len = Math.hypot(c[c.length - 2] - x, c[c.length - 1] - y); go(x, y, c, len > 160 ? 2 : len > 50 ? 1 : 0);
    }
    x = c[c.length - 2]; y = c[c.length - 1];
  }
  return out;
  };
  return { cmds: warp(cmds), warp, point: f, straight: false };
}
const r1 = v => Math.round(v * 10) / 10;
export const pathD = cmds => cmds.map(c => (c[0] === 'Z' ? 'Z' : c[0] + c.slice(1).map(r1).join(' '))).join('');
function flat(cmds) { // closed outlines as points
  const all = []; let p = [], x = 0, y = 0; const end = () => { if (p.length > 2) all.push(p); p = []; };
  for (const c of cmds) { if (c[0] === 'M') { end(); p = [[c[1], c[2]]]; } else if (c[0] === 'L') p.push([c[1], c[2]]); else if (c[0] === 'Z') { end(); continue; } else { const n = Math.max(3, Math.min(10, Math.ceil(Math.hypot(c[c.length - 2] - x, c[c.length - 1] - y) / 28))); for (let i = 1; i <= n; i++) p.push(at(c, x, y, i / n)); } x = c[c.length - 2]; y = c[c.length - 1]; }
  end(); return all;
}
// every edge swept along (dx,dy), each piece turned the same way round so that the pieces join into one solid
function sweep(cmds, dx, dy) {
  const q = [], L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L;
  for (const p of flat(cmds)) for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length], ex = b[0] - a[0], ey = b[1] - a[1], len = Math.hypot(ex, ey); if (len < 0.4) continue; const cr = ex * dy - ey * dx, s = [a, b, [b[0] + dx, b[1] + dy], [a[0] + dx, a[1] + dy]]; if (Math.abs(cr) < 1) continue; if (cr < 0) s.reverse(); q.push({ s, z: (a[0] + b[0]) / 2 * ux + (a[1] + b[1]) / 2 * uy, n: Math.abs(ey / len) }); }
  return q.sort((a, b) => a.z - b.z);
}
const quadD = s => 'M' + s.map(p => r1(p[0]) + ' ' + r1(p[1])).join('L') + 'Z';

// ---- effects. ctl: which sliders matter; cols: names of the colors in use
const E = (id, name, cols, ctl, run) => ({ id, name, cols, ctl, run });
const dir = (c, len) => { const a = c.angle * Math.PI / 180; return [Math.cos(a) * len, Math.sin(a) * len]; };
const grad = (stops, a = 90) => ({ stops, a });
// shading per line of text: a gradient on straight text, many thin bent strips on bent text (each strip reaches down under the next, so no gaps show)
const perLine = (c, stops) => {
  if (c.bent.straight) return [T({ fill: { stops: c.bands.flatMap(([y0, y1]) => stops.map(([o, col]) => [(y0 + (y1 - y0) * o - c.b.y) / c.b.h, col])), a: 90 } })];
  const tone = t => { let i = 1; while (i < stops.length - 1 && stops[i][0] < t) i++; const [p, a] = stops[i - 1], [q, b] = stops[i]; return mix(a, b, Math.max(0, Math.min(1, (t - p) / (q - p || 1)))); }, n = 44;
  return c.bands.flatMap(([y0, y1], j) => { const top = j ? (c.bands[j - 1][1] + y0) / 2 : y0 - 40, end = j < c.bands.length - 1 ? (y1 + c.bands[j + 1][0]) / 2 : y1 + 40; return steps(n, (_, i) => ({ d: strip(c, i ? y0 + (y1 - y0) * i / n : top, end), fill: tone((i + 0.5) / n), clip: 1 })); });
};
const strip = (c, y0, y1) => pathD(c.bent.warp([['M', c.u.x - 20, y0], ['L', c.u.x + c.u.w + 20, y0], ['L', c.u.x + c.u.w + 20, y1], ['L', c.u.x - 20, y1], ['Z']]));
const steps = (n, f) => Array.from({ length: n }, (_, i) => f(i / (n - 1 || 1), i));
const T = o => ({ d: 'T', ...o });
export const METALS = { gold: ['Gold', '#FFF6CF', '#E9BE55', '#A8701B', '#6B3F0C'], rose: ['Rose gold', '#FFEDE6', '#E3A693', '#A85F50', '#68352D'], silver: ['Silver', '#FFFFFF', '#C6CDD8', '#7F8A9C', '#454E5F'], copper: ['Copper', '#FFE3CC', '#DE8A54', '#96481F', '#562509'] };
export const EFFECTS = [
  E('clean', 'Clean', ['Letters'], [], c => [T({ fill: c.a })]),
  E('gradient', 'Gradient', ['Start', 'End'], ['angle'], c => [T({ fill: grad([[0, c.a], [1, c.c2]], c.angle) })]),
  E('outline', 'Outline', ['Line'], ['thick'], c => [T({ stroke: c.a, sw: 16 + c.thick * 80, cut: {} })]),
  E('double', 'Double outline', ['Letters', 'Outer line'], ['thick', 'depth'], c => { const g = 14 + c.depth * 50, t = 12 + c.thick * 50; return [T({ stroke: c.c2, sw: 2 * (g + t), cut: { sw: 2 * g } }), T({ fill: c.a })]; }),
  E('inline', 'Inline', ['Letters', 'Inner line'], ['thick', 'depth'], c => { const g = 10 + c.depth * 40, t = 6 + c.thick * 26; return [T({ fill: c.a }), T({ stroke: c.c2, sw: 2 * (g + t), clip: 1 }), T({ stroke: c.a, sw: 2 * g, clip: 1 })]; }),
  E('shadow', 'Offset shadow', ['Letters', 'Shadow'], ['depth', 'angle'], c => { const [x, y] = dir(c, 20 + c.depth * 130); return [T({ fill: c.c2, x, y }), T({ fill: c.a })]; }),
  E('gap', 'Gap shadow', ['Letters', 'Shadow'], ['depth', 'thick', 'angle'], c => { const [x, y] = dir(c, 30 + c.depth * 110); return [T({ fill: c.c2, x, y, cut: { sw: 16 + c.thick * 60 } }), T({ fill: c.a })]; }),
  E('layers', 'Stacked layers', ['Letters', 'Near layer', 'Far layer'], ['depth', 'angle'], c => [...steps(4, (t, i) => { const [x, y] = dir(c, (4 - i) * (14 + c.depth * 46)); return T({ fill: mix(c.c3, c.c2, t), x, y }); }), T({ fill: c.a })]),
  E('long', 'Long shadow', ['Letters', 'Shadow'], ['depth', 'angle'], c => { const [x, y] = dir(c, 250 + c.depth * 1300), L = Math.hypot(x, y); return [{ d: sweep(c.cmds, x, y).map(q => quadD(q.s)).join(''), ex: [x * 0.62, y * 0.62], fill: { stops: [[0, c.c2], [0.3, c.c2], [0.8, c.c2, 0]], a: c.angle, len: L + 300 } }, T({ fill: c.a })]; }),
  E('block', '3D block', ['Letters', 'Sides', 'Edge line'], ['depth', 'thick', 'angle'], c => {
    const [x, y] = dir(c, 30 + c.depth * 220), q = sweep(c.cmds, x, y), ln = c.thick * 60, out = [];
    if (ln > 1) out.push({ d: q.map(k => quadD(k.s)).join(''), ex: [x, y], fill: c.c3, stroke: c.c3, sw: ln * 2 }, T({ stroke: c.c3, sw: ln * 2, fill: c.c3 }), T({ stroke: c.c3, sw: ln * 2, x, y }));
    out.push(T({ fill: mix(c.c2, '#000000', 0.35), x, y })); let run = null; // neighbouring pieces with the same shade share one path
    for (const k of q) { const shade = Math.round(k.n * 4) / 4, col = mix(mix(c.c2, '#000000', 0.38), c.c2, shade); if (run && run.fill === col) run.d += quadD(k.s); else out.push(run = { d: quadD(k.s), ex: [x, y], fill: col, stroke: col, sw: 1.6 }); }
    out.push(T({ fill: c.a })); return out; }),
  E('neon', 'Neon', ['Light'], ['thick', 'depth'], c => { const n = 16, big = 90 + c.depth * 330, tube = 12 + c.thick * 34; return [...steps(n, t => T({ stroke: c.a, sw: tube + big * (1 - t) ** 1.6, op: 0.035 + 0.05 * t })), T({ stroke: c.a, sw: tube * 2, cut: {} }), T({ stroke: mix(c.a, '#FFFFFF', 0.85), sw: tube * 1.45, cut: { sw: tube * 0.6 } })]; }),
  E('foil', 'Metal foil', [], ['depth', 'metal', 'angle'], c => { const m = METALS[c.metal] || METALS.gold, [x, y] = dir(c, 8 + c.depth * 60); return [T({ fill: m[4], x, y }), T({ fill: m[3], x: x * 0.5, y: y * 0.5 }), ...perLine(c, [[0, m[1]], [0.22, m[2]], [0.44, m[3]], [0.52, m[1]], [0.68, m[2]], [1, m[3]]]), { d: 'R', fill: '#FFFFFF', op: 0.55, clip: 1, cut: { x: 5, y: 6 } }, { d: 'R', fill: m[4], op: 0.4, clip: 1, cut: { x: -5, y: -6 } }]; }),
  E('chrome', 'Chrome', ['Sky tint', 'Ground tint'], ['thick'], c => { const ln = 14 + c.thick * 50; return [T({ stroke: mix(c.c2, '#000000', 0.55), sw: ln * 2 + 12, fill: c.c2 }), T({ stroke: grad([[0, '#FFFFFF'], [0.5, '#8D99AE'], [1, '#F4F7FB']]), sw: ln * 2 }), ...perLine(c, [[0, mix(c.a, '#FFFFFF', 0.25)], [0.3, mix(c.a, '#FFFFFF', 0.72)], [0.5, '#FFFFFF'], [0.505, mix(c.c2, '#000000', 0.35)], [0.7, c.c2], [1, mix(c.c2, '#FFFFFF', 0.78)]]), { d: 'R', fill: '#FFFFFF', op: 0.6, clip: 1, cut: { x: 4, y: 6 } }]; }),
  E('stripes', 'Retro stripes', ['First', 'Second', 'Third'], ['depth'], c => { const n = Math.round(3 + c.depth * 9), cols = [c.a, c.c2, c.c3]; return c.bands.flatMap(([y0, y1]) => cols.map((col, k) => ({ d: steps(n, (_, i) => (i % 3 === k ? strip(c, y0 + (y1 - y0) * i / n - (i ? 1 : 30), y0 + (y1 - y0) * (i + 1) / n + (i === n - 1 ? 30 : 1)) : '')).join('') || 'M0 0Z', fill: col, clip: 1 }))); }),
  E('slices', 'Sunset slices', ['Top', 'Bottom'], ['depth'], c => { const n = Math.round(5 + c.depth * 6); return c.bands.flatMap(([y0, y1]) => { const H = y1 - y0, m = y0 + H * 0.42, r = (y1 - m) / n; return [{ d: strip(c, y0 - 20, m), fill: c.a, clip: 1 }, ...steps(n, (t, i) => ({ d: strip(c, m + r * i + r * (0.16 + 0.42 * t), m + r * (i + 1) + (i === n - 1 ? 20 : 0)), fill: mix(c.a, c.c2, 0.15 + 0.85 * t), clip: 1 }))]; }); }),
  E('halftone', 'Halftone', ['Letters', 'Dots', 'Shadow'], ['depth', 'angle'], c => { const s = 54 - c.depth * 26, [x, y] = dir(c, 46); let d = ''; c.bands.forEach(([y0, y1]) => { const rows = Math.ceil((y1 - y0 + 40) / (s / 2)); for (let j = 0; j <= rows; j++) { const r = s * 0.6 * Math.max(0, Math.min(1, (j / rows - 0.1) * 1.1)); if (r < 2) continue; for (let u = c.u.x + (j % 2 ? s / 2 : 0); u <= c.u.x + c.u.w + s; u += s) { const [px, py] = c.bent.point(u, y0 + j * s / 2); d += `M${r1(px - r)} ${r1(py)}a${r1(r)} ${r1(r)} 0 1 0 ${r1(2 * r)} 0a${r1(r)} ${r1(r)} 0 1 0 ${r1(-2 * r)} 0Z`; } } }); return [T({ fill: c.c3, x, y }), T({ fill: c.a }), { d: d || 'M0 0Z', fill: c.c2, clip: 1 }]; }),
  E('sticker', 'Sticker', ['Letters', 'Border'], ['thick', 'depth'], c => { const t = 60 + c.thick * 150, s = 20 + c.depth * 60; return [...steps(9, k => T({ stroke: '#0B1020', sw: t + s * 1.6 * (1 - k), op: 0.035, x: s * 0.15, y: s * 0.55 })), T({ stroke: mix(c.c2, '#0B1020', 0.14), sw: t + 7, fill: c.c2 }), T({ stroke: c.c2, sw: t, fill: c.c2 }), T({ fill: c.a })]; }),
  E('emboss', 'Emboss', ['Letters'], ['depth', 'angle'], c => { const s = 2.5 + c.depth * 7, [x, y] = dir(c, s); return [T({ fill: '#0B1020', op: 0.18, x: x * 4, y: y * 4 }), T({ fill: c.a }), ...steps(7, (_, i) => ({ d: 'R', fill: '#FFFFFF', op: 0.17, clip: 1, cut: { x: x * (i + 1), y: y * (i + 1) } })), ...steps(7, (_, i) => ({ d: 'R', fill: mix(c.a, '#000000', 0.75), op: 0.15, clip: 1, cut: { x: -x * (i + 1), y: -y * (i + 1) } }))]; }),
];
const rect = (x, y, ww, hh) => `M${r1(x)} ${r1(y)}h${r1(ww)}v${r1(hh)}h${r1(-ww)}Z`;
export const effectOf = id => EFFECTS.find(e => e.id === id) || EFFECTS[0];

// ---- scene: steps + size. o: effect, colors a c2 c3, depth thick (0..100), angle, metal, bg
export function scene(lay, o) {
  if (!lay.cmds.length) return null; const bent = bend(lay.cmds, o.shape, o.amount), { cmds } = bent, { bands } = lay;
  const b = boxOf(cmds), ops = effectOf(o.effect).run({ cmds, bands, bent, u: boxOf(lay.cmds), b, a: o.a, c2: o.c2, c3: o.c3, depth: o.depth / 100, thick: o.thick / 100, angle: o.angle, metal: o.metal });
  let x0 = b.x, y0 = b.y, x1 = b.x + b.w, y1 = b.y + b.h;
  for (const s of ops) { if (s.clip) continue; const p = (s.sw || 0) / 2, ex = s.ex || [0, 0], dx = s.x || 0, dy = s.y || 0; x0 = Math.min(x0, b.x + dx - p + Math.min(0, ex[0])); x1 = Math.max(x1, b.x + b.w + dx + p + Math.max(0, ex[0])); y0 = Math.min(y0, b.y + dy - p + Math.min(0, ex[1])); y1 = Math.max(y1, b.y + b.h + dy + p + Math.max(0, ex[1])); }
  const pad = Math.max(x1 - x0, y1 - y0) * (o.bg ? 0.09 : 0.03); x0 -= pad; y0 -= pad; let ww = x1 - x0 + pad, hh = y1 - y0 + pad;
  if (hh > ww * 1.5) { x0 -= (hh / 1.5 - ww) / 2; ww = hh / 1.5; } // very tall text gets room at the sides, so the width stays 3000 px
  return { ops, text: pathD(cmds), b, box: { x: x0, y: y0, w: ww, h: hh }, bg: o.bg || null };
}
const line = (g, b) => { const a = (g.a || 0) * Math.PI / 180, cx = b.x + b.w / 2, cy = b.y + b.h / 2, r = (g.len || Math.abs(Math.cos(a)) * b.w + Math.abs(Math.sin(a)) * b.h) / 2, o = g.len ? r * 0.6 : 0; return [cx + Math.cos(a) * (o - r), cy + Math.sin(a) * (o - r), cx + Math.cos(a) * (o + r), cy + Math.sin(a) * (o + r)]; };
const rgba = (c, a = 1) => { const [r, g, b] = rgb(c); return `rgba(${r},${g},${b},${a})`; };

export function draw(sc, width, { bg = sc.bg } = {}) {
  const k = width / sc.box.w, W2 = Math.round(width), H2 = Math.max(1, Math.round(sc.box.h * k)), mk = () => { const c = document.createElement('canvas'); c.width = W2; c.height = H2; return c; }, out = mk(), g = out.getContext('2d'), text = new Path2D(sc.text), paths = new Map([['T', text]]);
  const R = new Path2D(rect(sc.box.x - 50, sc.box.y - 50, sc.box.w + 100, sc.box.h + 100)); paths.set('R', R); let off = null;
  const base = q => q.setTransform(k, 0, 0, k, -sc.box.x * k, -sc.box.y * k);
  const paint = (q, v) => { if (typeof v === 'string') return v; const gr = q.createLinearGradient(...line(v, sc.b)); for (const [o, c, a] of v.stops) gr.addColorStop(Math.min(1, Math.max(0, o)), rgba(c, a)); return gr; };
  if (bg) { g.fillStyle = bg; g.fillRect(0, 0, W2, H2); }
  for (const s of sc.ops) {
    let p = paths.get(s.d); if (!p) p = new Path2D(s.d);
    const q = s.cut || (s.clip && s.sw) ? ((off ||= mk()).getContext('2d')) : g; q.save();
    if (q !== g) { q.setTransform(1, 0, 0, 1, 0, 0); q.globalCompositeOperation = 'source-over'; q.clearRect(0, 0, W2, H2); }
    base(q); q.lineJoin = q.lineCap = 'round'; if (s.clip && q === g) q.clip(text); if (q === g) q.globalAlpha = s.op ?? 1;
    q.save(); q.translate(s.x || 0, s.y || 0);
    if (s.fill) { q.fillStyle = paint(q, s.fill); q.fill(p); } if (s.stroke) { q.strokeStyle = paint(q, s.stroke); q.lineWidth = s.sw; q.stroke(p); } q.restore();
    if (q !== g) {
      if (s.cut) { q.save(); q.globalCompositeOperation = 'destination-out'; q.fillStyle = q.strokeStyle = '#000'; q.translate(s.cut.x || 0, s.cut.y || 0); q.fill(text); if (s.cut.sw) { q.lineWidth = s.cut.sw; q.stroke(text); } q.restore(); }
      if (s.clip) { q.globalCompositeOperation = 'destination-in'; q.fill(text); }
      g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = s.op ?? 1; g.drawImage(off, 0, 0); g.restore();
    }
    q.restore();
  }
  return out;
}

const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export function toSvg(sc, title) {
  const { x, y, w: bw, h: bh } = sc.box, defs = [], uses = sc.ops.filter(s => s.d === 'T' || s.clip || s.cut).length, many = uses > 1, ids = new Map(); let n = 0;
  if (many) defs.push(`<path id="letters" d="${sc.text}"/>`); if (sc.ops.some(s => s.clip)) defs.push(`<clipPath id="inside"><path d="${sc.text}"/></clipPath>`);
  const col = v => { if (typeof v === 'string') return v; const key = JSON.stringify(v); if (!ids.has(key)) { const id = 'g' + ++n; ids.set(key, id); const [a, b, c, d] = line(v, sc.b).map(r1); defs.push(`<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${a}" y1="${b}" x2="${c}" y2="${d}">${v.stops.map(([o, cc, al]) => `<stop offset="${+Math.min(1, Math.max(0, o)).toFixed(4)}" stop-color="${cc}"${al === 0 ? ' stop-opacity="0"' : ''}/>`).join('')}</linearGradient>`); } return `url(#${ids.get(key)})`; };
  const area = `x="${r1(x)}" y="${r1(y)}" width="${r1(bw)}" height="${r1(bh)}"`;
  const mask = c => { const key = 'm' + JSON.stringify(c); if (!ids.has(key)) { const id = 'cut' + ++n; ids.set(key, id); defs.push(`<mask id="${id}" maskUnits="userSpaceOnUse" ${area}><rect ${area} fill="#fff"/><path d="${sc.text}" fill="#000"${c.sw ? ` stroke="#000" stroke-width="${r1(c.sw)}" stroke-linejoin="round"` : ''}${c.x || c.y ? ` transform="translate(${r1(c.x || 0)} ${r1(c.y || 0)})"` : ''}/></mask>`); } return ids.get(key); };
  const body = sc.ops.map(s => {
    const at2 = `fill="${s.fill ? col(s.fill) : 'none'}"${s.stroke ? ` stroke="${col(s.stroke)}" stroke-width="${r1(s.sw)}" stroke-linejoin="round" stroke-linecap="round"` : ''}${s.op != null ? ` opacity="${+s.op.toFixed(3)}"` : ''}${s.x || s.y ? ` transform="translate(${r1(s.x || 0)} ${r1(s.y || 0)})"` : ''}`;
    let el = s.d === 'R' ? `<rect ${area} ${at2}/>` : s.d === 'T' ? (many ? `<use href="#letters" xlink:href="#letters" ${at2}/>` : `<path d="${sc.text}" ${at2}/>`) : `<path d="${s.d}" ${at2}/>`;
    if (s.clip) el = `<g clip-path="url(#inside)">${el}</g>`; if (s.cut) el = `<g mask="url(#${mask(s.cut)})">${el}</g>`; return el;
  }).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="${r1(x)} ${r1(y)} ${r1(bw)} ${r1(bh)}" width="1000" height="${r1(1000 * bh / bw)}" role="img"><title>${esc(title)}</title>\n${defs.length ? `<defs>${defs.join('')}</defs>\n` : ''}${sc.bg ? `<rect ${area} fill="${sc.bg}"/>\n` : ''}${body}\n</svg>\n`;
}
export const usesMasks = sc => sc.ops.some(s => s.cut || s.clip);
