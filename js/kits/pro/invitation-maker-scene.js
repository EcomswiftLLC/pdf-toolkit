// Page scenes for the invitation and certificate makers: shapes, lettering that fits itself, QR codes, canvas painting.
// Units are points (1/72 inch), y down, 0,0 at the top left corner of the finished page. Lettering is drawn as outlines.
import { encode, contrastRatio, luminance } from '../qr-core.js';
import { canvasOf } from './lib.js';
import { line, capOf, bounds, mapCmds } from './business-card-maker-type.js';

export const BLEED = 9; // 0.125 in
export const contrast = contrastRatio;
export { luminance };
const TAU = Math.PI * 2;
const hx = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
export const mix = (a, b, t) => { const p = hx(a), q = hx(b); return '#' + p.map((v, i) => Math.round(v + (q[i] - v) * t).toString(16).padStart(2, '0')).join(''); };

// ---------------------------------------------------------------- shapes
export const rectC = (x, y, w, h) => [['M', x, y], ['L', x + w, y], ['L', x + w, y + h], ['L', x, y + h], ['Z']];
export function roundC(x, y, w, h, r) { r = Math.min(r, w / 2, h / 2); const k = r * 0.4477, X = x + w, Y = y + h; return [['M', x + r, y], ['L', X - r, y], ['C', X - k, y, X, y + k, X, y + r], ['L', X, Y - r], ['C', X, Y - k, X - k, Y, X - r, Y], ['L', x + r, Y], ['C', x + k, Y, x, Y - k, x, Y - r], ['L', x, y + r], ['C', x, y + k, x + k, y, x + r, y], ['Z']]; }
export const circC = (cx, cy, r) => roundC(cx - r, cy - r, 2 * r, 2 * r, r);
export const polyC = (pts, open) => [...pts.map((p, i) => [i ? 'L' : 'M', p[0], p[1]]), ...(open ? [] : [['Z']])];
// arc from angle a to b (radians, y down) as curves; move: start a new path
export function arcC(cx, cy, r, a, b, move = true, ry = r) {
  const n = Math.max(1, Math.ceil(Math.abs(b - a) / (Math.PI / 2))), d = (b - a) / n, k = 4 / 3 * Math.tan(d / 4), out = []; const P = t => [cx + r * Math.cos(t), cy + ry * Math.sin(t)];
  out.push([move ? 'M' : 'L', ...P(a)]);
  for (let i = 0; i < n; i++) { const s = a + d * i, e = s + d, p = P(s), q = P(e); out.push(['C', p[0] - k * r * Math.sin(s), p[1] + k * ry * Math.cos(s), q[0] + k * r * Math.sin(e), q[1] - k * ry * Math.cos(e), q[0], q[1]]); }
  return out;
}
// an arch: straight sides, round top
export const archC = (x, y, w, h) => { const r = w / 2; return [['M', x, y + h], ['L', x, y + r], ...arcC(x + r, y + r, r, Math.PI, TAU, false).slice(1), ['L', x + w, y + h], ['Z']]; };
// smooth curve through points
export function curveC(pts, closed) {
  const n = pts.length, at = i => (closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]), out = [['M', ...pts[0]]];
  for (let i = 0; i < (closed ? n : n - 1); i++) { const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2); out.push(['C', b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6, c[0] - (d[0] - b[0]) / 6, c[1] - (d[1] - b[1]) / 6, c[0], c[1]]); }
  if (closed) out.push(['Z']); return out;
}
export const reverse = cmds => { // one closed polygon or curve path, drawn the other way round (cuts a hole)
  const pts = []; for (const c of cmds) if (c[0] !== 'Z') pts.push(c); const e = c => c.slice(-2), out = [['M', ...e(pts[pts.length - 1])]];
  for (let i = pts.length - 1; i > 0; i--) { const c = pts[i], to = e(pts[i - 1]); out.push(c[0] === 'C' ? ['C', c[3], c[4], c[1], c[2], ...to] : c[0] === 'Q' ? ['Q', c[1], c[2], ...to] : ['L', ...to]); }
  out.push(['Z']); return out;
};
export const spin = (cmds, a, cx = 0, cy = 0) => { const c = Math.cos(a), s = Math.sin(a); return mapCmds(cmds, (x, y) => [cx + (x - cx) * c - (y - cy) * s, cy + (x - cx) * s + (y - cy) * c]); };
export const move = (cmds, dx, dy, k = 1) => mapCmds(cmds, (x, y) => [x * k + dx, y * k + dy]);
export { mapCmds, bounds, line, capOf };

// ---------------------------------------------------------------- measuring and breaking text (sizes in em, so a result fits any size)
const mcache = new Map(), icache = new Map();
function measure(file, text, track) {
  const key = file + '|' + track + '|' + text; let m = mcache.get(key); if (m) return m;
  const sp = line(file, 'n n', track).w - 2 * line(file, 'n', track).w;
  m = { sp, paras: text.split('\n').map(p => p.trim().split(/\s+/).filter(Boolean).map(t => ({ t, w: line(file, t, track).w }))) };
  if (mcache.size > 3000) mcache.clear(); mcache.set(key, m); return m;
}
const joinW = (ws, sp) => ws.reduce((a, x) => a + x.w, 0) + sp * (ws.length - 1);
const LINKY = /[@/]|\.\w{2,}/;
function greedy(m, w) { const out = []; for (const p of m.paras) { let cur = []; for (const x of p) { if (cur.length && joinW([...cur, x], m.sp) > w + 1e-6) { out.push(cur); cur = [x]; } else cur.push(x); } if (cur.length || m.paras.length > 1) out.push(cur); } return out; }
// even line lengths, never ending a line on a small joining word when it can be avoided
function breakText(m, w) {
  const base = greedy(m, w); if (base.length < 2 || m.paras.length > 1) return base;
  let lo = Math.max(...m.paras[0].map(x => x.w)), hi = w, best = base; if (lo > w) return base;
  for (let i = 0; i < 9; i++) { const mid = (lo + hi) / 2, t = greedy(m, mid); if (t.length <= base.length) { best = t; hi = mid; } else lo = mid; }
  for (let i = 0; i < best.length - 1; i++) { const l = best[i], x = l[l.length - 1]; if (l.length > 1 && /^(&|and|of|the|de|at|in|for|a|to)$/i.test(x.t) && joinW([x, ...best[i + 1]], m.sp) <= w) { best = best.map(q => [...q]); best[i].pop(); best[i + 1].unshift(x); } }
  return best;
}
const inkOf = (file, t) => { const key = file + '|' + t; let v = icache.get(key); if (!v) { const b = bounds([{ cmds: line(file, t, 0).cmds() }]); v = b ? { up: -b.y, down: b.y + b.h } : { up: 0.7, down: 0 }; if (icache.size > 3000) icache.clear(); icache.set(key, v); } return v; };

// ---------------------------------------------------------------- drawing context
// o: { W, H, u, colors: {P,I,A,B,K}, big, small, space, minPt }
export function context(o) {
  const { W, H, u, colors } = o, C = { W, H, u, ...colors, ops: [], bad: new Set(), small: new Set(), cut: new Set(), faint: new Set(), used: {}, texts: [], bgc: colors.P, wide: W / H > 1.15, tall: H / W > 1.55, qrCell: null };
  const add = (op, a) => { if (a !== undefined && a < 1) op.a = a; C.ops.push(op); return op; };
  C.fill = (cmds, color, a) => add({ cmds, fill: color }, a);
  C.line = (cmds, color, lw = 1, a, dash) => add({ cmds, stroke: color, lw, ...(dash ? { dash } : {}) }, a);
  C.pic = (key, x, y, w, h, clip) => { C.used[key.split('|')[0]] = true; return add({ key, x, y, w, h, cmds: clip || rectC(x, y, w, h) }); };
  // rectangles that touch the cut line continue into the bleed
  C.rect = (x, y, w, h, color, a) => { const e = 0.01, x0 = x <= e ? -BLEED : x, y0 = y <= e ? -BLEED : y, x1 = x + w >= W - e ? W + BLEED : x + w, y1 = y + h >= H - e ? H + BLEED : y + h; return C.fill(rectC(x0, y0, x1 - x0, y1 - y0), color, a); };
  C.bg = c => { C.bgc = c; C.rect(0, 0, W, H, c); };
  C.on = (fn, c) => { const was = C.bgc; C.bgc = c; fn(); C.bgc = was; };
  // ---- colors that stay readable on the current background
  C.ink = (b = C.bgc) => (contrast(C.I, b) >= contrast(C.P, b) ? C.I : C.P);
  C.tint = (c, b = C.bgc, min = 4.5) => (contrast(c, b) >= min ? c : C.ink(b));
  C.soft = (b = C.bgc, t = 0.22) => { const c = C.ink(b), m = mix(c, b, t); return contrast(m, b) >= 5.2 ? m : c; };
  // ---- one line. x is the left, middle or right of the line depending on align
  C.put = (file, text, z, x, y, { color = C.ink(), align = 'left', track = 0, role = '', rot = 0, max = 0, art = false } = {}) => {
    const l = line(file, text, track); l.bad.forEach(c => C.bad.add(c)); if (!l.w) return { w: 0, z };
    if (max && l.w * z > max) z = max / l.w;
    const w = l.w * z, x0 = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x; let cmds = mapCmds(l.cmds(), (p, q) => [x0 + p * z, y + q * z]); if (rot) cmds = spin(cmds, rot, x, y);
    add({ cmds, fill: color, ...(art ? {} : { t: role || 'text', ...(o.fixed && o.fixed.has(role) ? { s: 1 } : {}) }) });
    if (role && !art) { C.texts.push({ role, pt: z }); if (z < o.minPt - 0.02) C.small.add(role); if (contrast(color, C.bgc) < (z >= 14 ? 3 : 4.5)) C.faint.add(role); }
    return { w, z };
  };
  // text on a circle, centered on angle `mid`; inside: reads along the lower edge
  C.arc = (file, text, z, cx, cy, r, mid, { color, track = 0.08, inside = false, maxAngle = 2.6, role = '' } = {}) => {
    const l = line(file, text, track); l.bad.forEach(c => C.bad.add(c)); if (!l.w) return z; if (l.w * z / r > maxAngle) z = maxAngle * r / l.w;
    const chars = [...text]; let pre = '', cmds = []; const total = l.w * z;
    for (const ch of chars) { const w1 = line(file, ch, 0).w, x = Math.max(0, line(file, pre + ch, track).w - w1); pre += ch; if (ch === ' ') continue; const m = (x + w1 / 2) * z - total / 2, a = inside ? mid - m / r : mid + m / r, g = mapCmds(line(file, ch, 0).cmds(), (p, q) => [(p - w1 / 2) * z, q * z]); cmds = cmds.concat(move(spin(g, inside ? a - Math.PI / 2 : a + Math.PI / 2), cx + r * Math.cos(a), cy + r * Math.sin(a))); }
    add({ cmds, fill: color, t: role || 'seal', s: 1 }); if (role) { C.texts.push({ role, pt: z }); if (z < Math.min(o.minPt, 4.6)) C.small.add(role); } return z;
  };
  // ---- QR code, always dark on light with a 4-square quiet zone
  C.qr = (text, x, y, size, b = C.bgc) => {
    const q = text && encode(text, 'M'); if (!q || !q.ok) return false; const dark = luminance(b) < 0.4 || contrast(C.I, b) < 7 || luminance(C.I) > luminance(b), fg = dark ? '#111111' : C.I, plate = dark ? '#ffffff' : b, c = size / (q.n + 8), d = [];
    C.fill(roundC(x, y, size, size, dark ? c * 1.5 : 0), plate);
    for (let r = 0; r < q.n; r++) for (let i = 0; i < q.n;) { if (!q.mat[r][i]) { i++; continue; } let e = i; while (e < q.n && q.mat[r][e]) e++; d.push(...rectC(x + (i + 4) * c, y + (r + 4) * c - 0.004, (e - i) * c, c + 0.008)); i = e; }
    C.fill(d, fg); C.qrCell = Math.min(C.qrCell || 99, c); C.used.qr = true; return true;
  };
  // ---- stacked text. items: { role, t, f, z, track, up, color, lines, gap, lh, big, script } or { h, gap, draw(x, y, w, k), w }
  // The block shrinks until it fits: large lettering first, reading text more slowly.
  C.stack = (items, box, { align = 'center', valign = 'middle' } = {}) => {
    items = items.flat(3).filter(i => i && (i.draw || (i.t && i.t.trim()))); if (!items.length) return { y: box.y, b: box.y, h: 0 };
    let rows, total, k = 1, ok = false, caps = {}, again = false, grow = 1, bigLines = 0, before = null; const slack = o.fillTo || 0.64;
    for (let step = 0; step < 46 && !ok; step++, k *= again || grow > 1 ? 1 : 0.955) {
      rows = []; total = 0; if (!again) caps = {}; again = false; const ks = Math.max(0.5, Math.pow(k, 0.55)), dk = it => Math.max(it.min || 0, Math.pow(k, 0.7)) * (1 + (grow - 1) * 0.3);
      items.forEach((it, i) => {
        const gap = i ? (it.gap ?? 10) * u * o.space * (it.big ? k : Math.pow(k, 0.8)) * (1 + (grow - 1) * 0.5) : 0;
        if (it.draw) { const hh = it.fixed ? it.h : it.h * u * dk(it); rows.push({ it, gap, h: hh, k: it.fixed ? 1 : u * dk(it) }); total += gap + hh; return; }
        const track = it.track || 0, t = it.up ? it.t.toLocaleUpperCase() : it.t, w = Math.min(box.w, (it.w || 1) * box.w); let z = it.z * (it.big ? u * o.big * k * grow : Math.max(u, 0.9) * o.small * ks * (1 + (grow - 1) * 0.3));
        let m = measure(it.f, t, track), ls;
        const longest = Math.max(...m.paras.flat().map(x => x.w)); if (longest * z > w && !it.big && LINKY.test(t)) { const pieces = t.split(/\s+/).length > 1 ? null : t.split(/(?=@)|(?<=[./_-])/); if (pieces) m = { sp: track, paras: [pieces.map(q => ({ t: q, w: line(it.f, q, track).w }))], glue: true }; }
        const max = it.lines || (it.big ? 3 : 12); if (it.grp && caps[it.grp]) z = Math.min(z, caps[it.grp]);
        for (let g = 0; g < 60; g++) { ls = breakText(m, w / z); if (ls.length <= max && ls.every(l => joinW(l, m.sp) * z <= w + 0.01)) break; z *= 0.965; }
        if (it.grp) { if (caps[it.grp] && z < caps[it.grp] - 0.01) again = true; caps[it.grp] = z; }
        const lh = (it.lh || (it.big ? 1.06 : 1.42)) * (it.big ? 1 : 0.6 + 0.4 * o.space), str = ls.map(l => l.map(x => x.t).join(m.glue ? '' : ' ')), ink = it.script || it.big, up = ink && str[0] ? inkOf(it.f, str[0]).up : capOf(it.f), down = it.up ? 0.02 : ink && str.length ? Math.max(0.04, inkOf(it.f, str[str.length - 1] || 'n').down) : 0.2;
        const hh = (up + (str.length - 1) * lh + down) * z; rows.push({ it, gap, h: hh, z, str, lh, up, track, w }); total += gap + hh;
      });
      ok = !again && total <= box.h + 0.5; if (again) continue;
      // short wording: let the large lettering grow into the free space while it keeps its line breaks
      const nl = rows.reduce((a, r) => a + (r.it.big && r.str ? r.str.length : 0), 0); if (step === 0 && ok) bigLines = nl;
      if (grow > 1 && (!ok || nl > bigLines || total > box.h * slack)) { rows = before.rows; total = before.total; ok = true; }
      else if (ok && k === 1 && nl && total < box.h * slack && grow < 1.75) { before = { rows, total }; grow *= 1.06; caps = {}; ok = false; }
    }
    if (!ok && before) { rows = before.rows; total = before.total; ok = true; }
    if (!ok) items.forEach(it => it.role && C.cut.add(it.role));
    let y = valign === 'top' ? box.y : valign === 'bottom' ? box.y + box.h - total : box.y + (box.h - total) / 2; const top = y;
    for (const r of rows) {
      y += r.gap; const { it } = r, al = it.align || align;
      if (it.draw) it.draw(al === 'left' ? box.x : al === 'right' ? box.x + box.w : box.x + box.w / 2, y, box.w, r.k, al);
      else r.str.forEach((t, i) => t && C.put(it.f, t, r.z, al === 'left' ? box.x : al === 'right' ? box.x + box.w : box.x + box.w / 2, y + (r.up + i * r.lh) * r.z, { color: it.color || C.ink(), align: al, track: r.track, role: it.role }));
      y += r.h;
    }
    return { y: top, b: y, h: total };
  };
  return C;
}

// ---------------------------------------------------------------- canvas
export const pathD = cmds => { let s = ''; for (const c of cmds) { s += c[0]; for (let i = 1; i < c.length; i++) s += (i > 1 ? ' ' : '') + Math.round(c[i] * 1000) / 1000; } return s; };
// pad: how much of the bleed to show (points). inset: white margin for home printers, the page is scaled into it
export function paint(scene, assets, k, { pad = 0, inset = 0, canvas } = {}) {
  const c = canvas || canvasOf(Math.max(1, (scene.W + 2 * pad) * k), Math.max(1, (scene.H + 2 * pad) * k)), g = c.getContext('2d'), kx = c.width / (scene.W + 2 * pad), ky = c.height / (scene.H + 2 * pad);
  g.imageSmoothingQuality = 'high'; g.lineJoin = g.lineCap = 'round';
  if (inset) { const s = 1 - 2 * inset / Math.min(scene.W, scene.H); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.setTransform(kx * s, 0, 0, ky * s, kx * scene.W * (1 - s) / 2, ky * scene.H * (1 - s) / 2); g.beginPath(); g.rect(0, 0, scene.W, scene.H); g.clip(); }
  else g.setTransform(kx, 0, 0, ky, pad * kx, pad * ky);
  for (const o of scene.ops) {
    const p = new Path2D(pathD(o.cmds)); g.globalAlpha = o.a ?? 1;
    if (o.fill) { g.fillStyle = o.fill; g.fill(p, 'nonzero'); }
    else if (o.stroke) { g.strokeStyle = o.stroke; g.lineWidth = o.lw; g.setLineDash(o.dash || []); g.stroke(p); }
    else if (assets[o.key]) { g.save(); g.clip(p); g.drawImage(assets[o.key], o.x, o.y, o.w, o.h); g.restore(); }
  }
  g.globalAlpha = 1; g.setTransform(1, 0, 0, 1, 0, 0); return c;
}
export function rng(seed) { let a = (seed >>> 0) || 1; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
