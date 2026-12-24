// Color math: sRGB, OKLCH, HSL, CMYK, contrast, color-blindness, harmonies, shade scales and photo clustering. No DOM, tested in Node.
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), { cbrt, hypot, atan2, cos, sin, round, abs, PI } = Math;
export const mod = (a, n = 360) => ((a % n) + n) % n;
export const hexToRgb = hex => { const n = parseInt(hex.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
export const rgbToHex = rgb => '#' + rgb.map(v => clamp(round(v), 0, 255).toString(16).padStart(2, '0')).join('').toUpperCase();
// accepts #abc, abc, #aabbcc, rgb(1, 2, 3), hsl(…), oklch(…) and CSS names -> '#AABBCC' or null
export function parseColor(text) {
  const t = String(text).trim().toLowerCase(); let m;
  if ((m = t.match(/^#?([0-9a-f]{3})$/))) return '#' + [...m[1]].map(c => c + c).join('').toUpperCase();
  if ((m = t.match(/^#?([0-9a-f]{6})(?:[0-9a-f]{2})?$/))) return '#' + m[1].toUpperCase();
  const num = s => s.split(/[\s,/]+/).filter(Boolean), pc = (s, k) => (s.endsWith('%') ? parseFloat(s) / 100 * k : parseFloat(s));
  if ((m = t.match(/^rgba?\(([^)]+)\)$/))) { const v = num(m[1]).slice(0, 3).map(x => pc(x, 255)); return v.length === 3 && v.every(Number.isFinite) ? rgbToHex(v) : null; }
  if ((m = t.match(/^hsla?\(([^)]+)\)$/))) { const v = num(m[1]); return v.length >= 3 && v.slice(0, 3).every(x => Number.isFinite(parseFloat(x))) ? rgbToHex(hslToRgb([parseFloat(v[0]), parseFloat(v[1]), parseFloat(v[2])])) : null; }
  if ((m = t.match(/^oklch\(([^)]+)\)$/))) { const v = num(m[1]); return v.length >= 3 && v.slice(0, 3).every(x => Number.isFinite(parseFloat(x))) ? lchToHex([pc(v[0], 1), pc(v[1], 0.4), parseFloat(v[2])]) : null; }
  return CSS_NAMES.get(t) || null;
}
// every hex code in a piece of text (a share code, CSS, a list)
export const findColors = text => { const s = String(text), a = s.match(/#[0-9a-f]{6}\b|#[0-9a-f]{3}\b/gi) || s.match(/(?<![0-9a-z])[0-9a-f]{6}(?![0-9a-z])/gi) || []; return [...new Set(a.map(parseColor).filter(Boolean))]; };

// ---- sRGB <-> OKLab / OKLCH (Björn Ottosson's matrices)
export const toLinear = v => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
export const fromLinear = v => 255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055);
export function linToLab(r, g, b) {
  const l = cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}
export const rgbToLab = ([r, g, b]) => linToLab(toLinear(r), toLinear(g), toLinear(b));
export function labToLin([L, a, b]) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
}
export const labToRgb = lab => labToLin(lab).map(v => fromLinear(clamp(v)));
export const labToLch = ([L, a, b]) => { const c = hypot(a, b); return [L, c, c < 0.0005 ? 0 : mod(atan2(b, a) * 180 / PI)]; };
export const lchToLab = ([L, c, h]) => [L, c * cos(h * PI / 180), c * sin(h * PI / 180)];
export const hexToLch = hex => labToLch(rgbToLab(hexToRgb(hex)));
export const inGamut = lch => labToLin(lchToLab(lch)).every(v => v > -0.0005 && v < 1.0005);
// colors outside the screen range keep their hue and lightness and lose only chroma
export function fit([L, c, h]) { L = clamp(L); if (L >= 0.9999) return [1, 0, h]; if (L <= 0.0001) return [0, 0, h]; if (inGamut([L, c, h])) return [L, c, h]; let a = 0, b = c; for (let i = 0; i < 18; i++) { const m = (a + b) / 2; if (inGamut([L, m, h])) a = m; else b = m; } return [L, a, h]; }
export const lchToHex = lch => rgbToHex(labToRgb(lchToLab(fit(lch))));
export const distance = (a, b) => { const x = rgbToLab(hexToRgb(a)), y = rgbToLab(hexToRgb(b)); return hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]); };

// ---- HSL, HSV, CMYK
export function rgbToHsl([r, g, b]) { r /= 255; g /= 255; b /= 255; const x = Math.max(r, g, b), n = Math.min(r, g, b), d = x - n, l = (x + n) / 2; if (!d) return [0, 0, l * 100]; const s = d / (1 - abs(2 * l - 1)), h = x === r ? (g - b) / d : x === g ? (b - r) / d + 2 : (r - g) / d + 4; return [mod(h * 60), s * 100, l * 100]; }
export function hslToRgb([h, s, l]) { s = clamp(s / 100); l = clamp(l / 100); const f = n => { const k = mod(n + h / 30, 12); return 255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1))); }; return [f(0), f(8), f(4)]; }
export function rgbToHsv([r, g, b]) { r /= 255; g /= 255; b /= 255; const x = Math.max(r, g, b), d = x - Math.min(r, g, b); const h = !d ? 0 : x === r ? (g - b) / d : x === g ? (b - r) / d + 2 : (r - g) / d + 4; return [mod(h * 60), x ? d / x : 0, x]; }
export function hsvToRgb([h, s, v]) { const f = n => { const k = mod(n + h / 60, 6); return 255 * (v - v * s * Math.max(0, Math.min(k, 4 - k, 1))); }; return [f(5), f(3), f(1)]; }
export function rgbToCmyk([r, g, b]) { const k = 1 - Math.max(r, g, b) / 255; return k === 1 ? [0, 0, 0, 100] : [r, g, b].map(v => 100 * (1 - v / 255 - k) / (1 - k)).concat(100 * k); }

// ---- names
const RAW = 'aliceblue:f0f8ff,antiquewhite:faebd7,aquamarine:7fffd4,azure:f0ffff,beige:f5f5dc,bisque:ffe4c4,black:000000,blanchedalmond:ffebcd,blue:0000ff,blueviolet:8a2be2,brown:a52a2a,burlywood:deb887,cadetblue:5f9ea0,chartreuse:7fff00,chocolate:d2691e,coral:ff7f50,cornflowerblue:6495ed,cornsilk:fff8dc,crimson:dc143c,cyan:00ffff,darkblue:00008b,darkcyan:008b8b,darkgoldenrod:b8860b,darkgray:a9a9a9,darkgreen:006400,darkkhaki:bdb76b,darkmagenta:8b008b,darkolivegreen:556b2f,darkorange:ff8c00,darkorchid:9932cc,darkred:8b0000,darksalmon:e9967a,darkseagreen:8fbc8f,darkslateblue:483d8b,darkslategray:2f4f4f,darkturquoise:00ced1,darkviolet:9400d3,deeppink:ff1493,deepskyblue:00bfff,dimgray:696969,dodgerblue:1e90ff,firebrick:b22222,floralwhite:fffaf0,forestgreen:228b22,gainsboro:dcdcdc,ghostwhite:f8f8ff,gold:ffd700,goldenrod:daa520,gray:808080,green:008000,greenyellow:adff2f,honeydew:f0fff0,hotpink:ff69b4,indianred:cd5c5c,indigo:4b0082,ivory:fffff0,khaki:f0e68c,lavender:e6e6fa,lavenderblush:fff0f5,lawngreen:7cfc00,lemonchiffon:fffacd,lightblue:add8e6,lightcoral:f08080,lightcyan:e0ffff,lightgoldenrodyellow:fafad2,lightgreen:90ee90,lightgray:d3d3d3,lightpink:ffb6c1,lightsalmon:ffa07a,lightseagreen:20b2aa,lightskyblue:87cefa,lightslategray:778899,lightsteelblue:b0c4de,lightyellow:ffffe0,lime:00ff00,limegreen:32cd32,linen:faf0e6,magenta:ff00ff,maroon:800000,mediumaquamarine:66cdaa,mediumblue:0000cd,mediumorchid:ba55d3,mediumpurple:9370db,mediumseagreen:3cb371,mediumslateblue:7b68ee,mediumspringgreen:00fa9a,mediumturquoise:48d1cc,mediumvioletred:c71585,midnightblue:191970,mintcream:f5fffa,mistyrose:ffe4e1,moccasin:ffe4b5,navajowhite:ffdead,navy:000080,oldlace:fdf5e6,olive:808000,olivedrab:6b8e23,orange:ffa500,orangered:ff4500,orchid:da70d6,palegoldenrod:eee8aa,palegreen:98fb98,paleturquoise:afeeee,palevioletred:db7093,papayawhip:ffefd5,peachpuff:ffdab9,peru:cd853f,pink:ffc0cb,plum:dda0dd,powderblue:b0e0e6,purple:800080,rebeccapurple:663399,red:ff0000,rosybrown:bc8f8f,royalblue:4169e1,saddlebrown:8b4513,salmon:fa8072,sandybrown:f4a460,seagreen:2e8b57,seashell:fff5ee,sienna:a0522d,silver:c0c0c0,skyblue:87ceeb,slateblue:6a5acd,slategray:708090,snow:fffafa,springgreen:00ff7f,steelblue:4682b4,tan:d2b48c,teal:008080,thistle:d8bfd8,tomato:ff6347,turquoise:40e0d0,violet:ee82ee,wheat:f5deb3,white:ffffff,whitesmoke:f5f5f5,yellow:ffff00,yellowgreen:9acd32';
export const CSS_NAMES = new Map(RAW.split(',').map(x => { const [n, v] = x.split(':'); return [n, '#' + v.toUpperCase()]; }));
const NAMED = [...CSS_NAMES].map(([n, v]) => [n, rgbToLab(hexToRgb(v)), v]);
export function nearestName(hex) { const l = rgbToLab(hexToRgb(hex)); let best = null, d = 9; for (const [n, x] of NAMED) { const e = hypot(l[0] - x[0], l[1] - x[1], l[2] - x[2]); if (e < d) { d = e; best = n; } } return { name: best, exact: d < 0.0005 }; }

export function formats(hex) {
  const rgb = hexToRgb(hex), [h, s, l] = rgbToHsl(rgb), lch = hexToLch(hex), r = round;
  return { HEX: hex, RGB: `rgb(${rgb.join(', ')})`, HSL: `hsl(${r(h) % 360}, ${r(s)}%, ${r(l)}%)`, OKLCH: `oklch(${(lch[0] * 100).toFixed(1)}% ${lch[1].toFixed(3)} ${lch[2].toFixed(1)})`, CMYK: rgbToCmyk(rgb).map(v => r(v) + '%').join(' ') };
}

// ---- contrast (WCAG 2)
export const luminance = hex => { const [r, g, b] = hexToRgb(hex).map(toLinear); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
export const contrast = (a, b) => { const x = luminance(a), y = luminance(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
export const inkOn = hex => (contrast(hex, '#FFFFFF') >= contrast(hex, '#14171F') ? '#FFFFFF' : '#14171F');
// the closest lightness of the same color that reaches the target; black or white when the hue cannot
export function fixContrast(text, bg, target = 4.5) {
  if (contrast(text, bg) >= target) return text; const [L, c, h] = hexToLch(text);
  for (let i = 1; i <= 200; i++) { const d = i / 200, opts = [L - d, L + d].filter(x => x >= 0 && x <= 1).map(x => lchToHex([x, c, h])).filter(x => contrast(x, bg) >= target); if (opts.length) return opts[0]; }
  return contrast('#000000', bg) >= contrast('#FFFFFF', bg) ? '#000000' : '#FFFFFF';
}

// ---- color-blindness: Machado, Oliveira and Fernandes 2009, full severity, applied to linear light
const CVD = { protan: [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]], deutan: [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.01182, 0.04294, 0.968881]], tritan: [[1.255528, -0.076749, -0.178779], [-0.078411, 0.930809, 0.147602], [0.004733, 0.691367, 0.3039]] };
export const simulate = (hex, kind) => { const v = hexToRgb(hex).map(toLinear); return rgbToHex(CVD[kind].map(r => fromLinear(clamp(r[0] * v[0] + r[1] * v[1] + r[2] * v[2])))); };
export function lookAlikes(colors, kind) { const s = colors.map(c => simulate(c, kind)), out = []; for (let i = 0; i < s.length; i++) for (let j = i + 1; j < s.length; j++) if (distance(s[i], s[j]) < 0.055) out.push([i, j]); return out; }

// ---- harmonies, as steps around the OKLCH hue circle
export const RULES = [['free', 'Free', null], ['complementary', 'Complementary', [0, 180]], ['analogous', 'Analogous', [0, 28, -28, 56, -56]], ['triadic', 'Triadic', [0, 120, 240]], ['tetradic', 'Tetradic', [0, 90, 180, 270]], ['split', 'Split complementary', [0, 150, 210]], ['mono', 'Monochrome', [0]]];
export const ruleHue = (rule, base, i) => { const r = RULES.find(x => x[0] === rule); return r && r[2] ? mod(base + r[2][i % r[2].length]) : null; };
export const MOODS = { balanced: ['Balanced', [0.3, 0.93], [0.07, 0.16]], vivid: ['Vivid', [0.42, 0.86], [0.17, 0.27]], pastel: ['Pastel', [0.8, 0.95], [0.035, 0.085]], muted: ['Muted', [0.38, 0.87], [0.025, 0.065]], dark: ['Deep', [0.17, 0.52], [0.05, 0.13]], warm: ['Warm', [0.34, 0.93], [0.08, 0.18], [5, 100]], cool: ['Cool', [0.3, 0.93], [0.06, 0.15], [165, 300]] };
// colors: current list, locked: booleans. Locked colors stay; the others are placed on even steps of lightness around them.
export function generate({ count, rule = 'free', mood = 'balanced', locked = [], colors = [], rand = Math.random }) {
  const [, [lo, hi], [c0, c1], hues] = MOODS[mood] || MOODS.balanced, held = colors.map((c, i) => (locked[i] ? c : null)).slice(0, count), first = held.findIndex(Boolean);
  const pickRule = rule === 'free' ? ['complementary', 'analogous', 'triadic', 'split', 'analogous', 'tetradic'][Math.floor(rand() * 6)] : rule;
  let base = first >= 0 ? hexToLch(held[first])[2] : hues ? mod(hues[0] + rand() * (hues[1] - hues[0])) : rand() * 360;
  if (first > 0) { const back = RULES.find(x => x[0] === pickRule)[2]; base = mod(base - back[first % back.length]); }
  // even lightness steps, shuffled into a pleasing dark to light run; steps already covered by a locked color are used up first
  const slots = Array.from({ length: count }, (_, i) => (count === 1 ? 0.6 : lo + (hi - lo) * i / (count - 1)));
  held.forEach(c => { if (c) { const L = hexToLch(c)[0]; slots.splice(slots.reduce((b, v, k) => (abs(v - L) < abs(slots[b] - L) ? k : b), 0), 1); } });
  if (rand() < 0.3) slots.reverse(); const step = (hi - lo) / Math.max(1, count - 1), out = [];
  for (let i = 0; i < count; i++) {
    if (held[i]) { out.push(held[i]); continue; }
    const L = clamp(slots.shift() + (rand() - 0.5) * step * 0.35, lo - 0.02, hi + 0.02); let h = ruleHue(pickRule, base, i) + (rand() - 0.5) * (rule === 'free' ? 22 : 6);
    if (hues && first < 0) { const span = hues[1] - hues[0]; h = hues[0] + mod(h - hues[0]) * span / 360; }
    const peak = 1 - Math.pow(abs(L - 0.64) / 0.5, 2) * 0.55; // very light and very dark colors carry less chroma, so none of them shouts
    out.push(lchToHex([L, (c0 + rand() * (c1 - c0)) * (rule === 'mono' ? 0.8 : 1) * clamp(peak, 0.3, 1), mod(h)]));
  }
  return out;
}
// put an existing palette on a rule: hue changes, lightness and chroma stay
export const applyRule = (colors, rule, base, locked = []) => colors.map((c, i) => { const h = ruleHue(rule, base, i); if (h == null || locked[i]) return c; const [L, ch] = hexToLch(c); return lchToHex([L, ch, h]); });

// ---- shades 50 to 950: the color itself sits on its nearest step, the rest follow in even lightness
export const STEPS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950];
const TL = [0.975, 0.945, 0.893, 0.825, 0.74, 0.655, 0.57, 0.485, 0.405, 0.335, 0.245], TC = [0.18, 0.32, 0.55, 0.78, 0.95, 1, 0.97, 0.88, 0.75, 0.62, 0.48];
export function shades(hex) {
  const [L, c, h] = hexToLch(hex), k = TL.reduce((b, v, i) => (abs(v - L) < abs(TL[b] - L) ? i : b), 0), n = TL.length - 1, top = Math.max(TL[0], L), bot = Math.min(TL[n], L);
  return STEPS.map((s, i) => { if (i === k) return { step: s, hex, own: true }; const l = i < k ? L + (top - L) * (TL[i] - TL[k]) / (TL[0] - TL[k]) : L - (L - bot) * (TL[k] - TL[i]) / (TL[k] - TL[n]); return { step: s, hex: lchToHex([l, c * Math.min(1.35, TC[i] / TC[k]), h]) }; });
}

// ---- main colors of a picture. data: RGBA bytes. -> [{ hex, share }], most used first
export function extract(data, k) {
  const bins = new Map(); let total = 0;
  for (let i = 0; i < data.length; i += 4) { if (data[i + 3] < 128) continue; total++; const r = data[i], g = data[i + 1], b = data[i + 2], key = (r >> 3) << 10 | (g >> 3) << 5 | b >> 3, e = bins.get(key); if (e) { e[0]++; e[1] += r; e[2] += g; e[3] += b; } else bins.set(key, [1, r, g, b]); }
  if (!total) return [];
  const pts = [...bins.values()].map(([n, r, g, b]) => { const p = rgbToLab([r / n, g / n, b / n]); return { p, n, w: n * (0.35 + Math.min(1, hypot(p[1], p[2]) / 0.12)) }; }), d2 = (a, b) => (a[0] - b[0]) ** 2 + 2.2 * ((a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2);
  k = Math.min(k, pts.length); // start with the most common color, then always the color that is common and far from those already taken
  const seeds = [pts.reduce((a, b) => (b.w > a.w ? b : a)).p], near = pts.map(q => d2(q.p, seeds[0]));
  while (seeds.length < k) { let bi = 0, bv = -1; pts.forEach((q, i) => { const v = near[i] * q.w ** 0.42; if (v > bv) { bv = v; bi = i; } }); if (near[bi] < 1e-9) break; seeds.push(pts[bi].p); pts.forEach((q, i) => { near[i] = Math.min(near[i], d2(q.p, seeds[seeds.length - 1])); }); }
  let cs = seeds, cl = [];
  for (let it = 0; it < 24; it++) { cl = cs.map(() => [0, 0, 0, 0, 0]); for (const q of pts) { let b = 0, bd = 1e9; cs.forEach((c, i) => { const d = d2(q.p, c); if (d < bd) { bd = d; b = i; } }); const e = cl[b]; e[0] += q.w; e[1] += q.p[0] * q.w; e[2] += q.p[1] * q.w; e[3] += q.p[2] * q.w; e[4] += q.n; } const next = cl.map((e, i) => (e[0] ? [e[1] / e[0], e[2] / e[0], e[3] / e[0]] : cs[i])); const moved = Math.max(...next.map((c, i) => d2(c, cs[i]))); cs = next; if (moved < 1e-7) break; }
  // averages look duller than the picture, so each cluster is shown by the common real color nearest to its middle
  const out = cs.map((c, i) => { let best = null, bv = -1; for (const q of pts) { const d = d2(q.p, c); if (d > 0.012) continue; const v = q.n / (1 + d * 900); if (v > bv) { bv = v; best = q.p; } } return { hex: rgbToHex(labToRgb(best || c)), share: cl[i][4] / total }; });
  const seen = new Set(); return out.filter(o => o.share > 0 && !seen.has(o.hex) && seen.add(o.hex)).sort((a, b) => b.share - a.share);
}
