// Dieline geometry, all in millimetres. Flat coordinates: x right, y down, printed (outside) face towards the viewer.
// A panel is a polygon joined to its parent along one fold segment. Cut lines are every polygon edge that is not a fold,
// so the outline, the slits and the folds can never disagree. The same tree drives the 3D folding preview.

export const STYLES = {
  ste: { t: 'Straight tuck end', d: 'Both lids hinge on the back panel. A common retail carton.' },
  rte: { t: 'Reverse tuck end', d: 'Top lid on the back, bottom lid on the front.' },
  mailer: { t: 'Mailer box', d: 'Self-locking shipping box with a hinged lid, double side walls and base slots.' },
  sleeve: { t: 'Sleeve', d: 'Open-ended band that slides over a tray or product.' },
  tray: { t: 'Tray with lid', d: 'Two pieces: an open tray and a shallower lid that fits over it.' },
};

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const arc = (cx, cy, r, a0, a1, n = 8) => Array.from({ length: n + 1 }, (_, i) => { const a = (a0 + (a1 - a0) * i / n) * Math.PI / 180; return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; });
const P = (id, pts, o = {}) => ({ id, pts, ang: 90, stage: [0, 1], ...o });
const join = (p, parent, hinge, stage) => Object.assign(p, { parent, hinge, stage });

// glue tab + four walls side by side; returns panels and the x position of every wall
function tube(widths, height, names) {
  const panels = [], xs = [0];
  widths.forEach((w, i) => xs.push(xs[i] + w));
  widths.forEach((w, i) => {
    const p = P('p' + i, rect(xs[i], 0, xs[i + 1], height), { name: names[i], main: [xs[i], 0, xs[i + 1], height] });
    if (i) join(p, 'p' + (i - 1), [[xs[i], 0], [xs[i], height]], [0, 0.5]);
    panels.push(p);
  });
  const g = clamp(Math.min(...widths) * 0.45, 6, 18), c = Math.min(g * 0.27, height * 0.1);
  panels.push(join(P('glue', [[0, 0], [0, height], [-g, height - c], [-g, c]], { name: 'Glue tab' }), 'p0', [[0, 0], [0, height]], [0, 0.5]));
  return { panels, xs, glue: g };
}

function tuckCarton({ L, W, H, T }, reverse) {
  const A = L + T, B = W + T, C = H + T;
  const { panels, xs, glue } = tube([A, B, A, B], C, ['Front', 'Side', 'Back', 'Side']);
  const tuck = clamp(B * 0.55, Math.min(8, B), Math.min(22, C * 0.45));
  const dust = Math.max(4, Math.min(A / 2 - T - 0.5, B * 0.8, C * 0.45));
  const lidOn = { top: 2, bottom: reverse ? 0 : 2 };
  for (const end of ['top', 'bottom']) {
    const flip = end === 'bottom', Y = y => (flip ? C - y : y), at = lidOn[end];
    const x0 = xs[at], x1 = xs[at + 1], slit = Math.min(4, A * 0.08), inset = Math.min(T, A * 0.04), r = Math.min(tuck * 0.75, A * 0.2);
    const lid = P('lid-' + end, [[x0, Y(0)], [x1, Y(0)], [x1, Y(-B)], [x0, Y(-B)]], { name: end === 'top' ? 'Top lid' : 'Bottom lid', main: flip ? [x0, C, x1, C + B] : [x0, -B, x1, 0] });
    panels.push(join(lid, 'p' + at, [[x0, Y(0)], [x1, Y(0)]], [0.75, 1]));
    const a = x0 + inset, b = x1 - inset, far = -B - tuck;
    const pts = [[a, -B], ...arc(a + r, far + r, r, 180, 270), ...arc(b - r, far + r, r, 270, 360), [b, -B]].map(([x, y]) => [x, Y(y)]);
    panels.push(join(P('tuck-' + end, pts, { name: 'Tuck' }), lid.id, [[a + slit, Y(-B)], [b - slit, Y(-B)]], [0.6, 0.75]));
    for (const i of [1, 3]) {
      const s0 = xs[i], s1 = xs[i + 1], lidLeft = at === i - 1, lidRight = at === (i + 1) % 4 && i + 1 < 4;
      const h0 = s0 + (lidLeft ? T : 0), h1 = s1 - (lidRight ? T : 0), w = h1 - h0;
      const step = Math.min(dust * 0.35, 2 * T + 2);
      const left = lidLeft ? [[h0, -step], [h0 + w * 0.2, -dust]] : [[h0 + w * 0.1, -dust]];
      const right = lidRight ? [[h1 - w * 0.2, -dust], [h1, -step]] : [[h1 - w * 0.1, -dust]];
      const poly = [[h0, 0], ...left, ...right, [h1, 0]].map(([x, y]) => [x, Y(y)]);
      panels.push(join(P(`dust-${end}-${i}`, poly, { name: 'Dust flap' }), 'p' + i, [[h0, Y(0)], [h1, Y(0)]], [0.5, 0.65]));
    }
  }
  return {
    pieces: [{ name: 'Carton', panels, slots: [], view: { r: [1, 0, 0], u: [0, -1, 0], f: [0, 0, 1] } }],
    spec: [['Front and back panels', A, C], ['Side panels', B, C], ['Lids', A, B], ['Tuck depth', tuck], ['Dust flap depth', dust], ['Glue tab width', glue]],
  };
}

function sleeve({ L, W, H, T, thumb }) {
  const A = W + T, B = H + T;
  const { panels, glue } = tube([A, B, A, B], L, ['Top', 'Side', 'Bottom', 'Side']);
  const r = Math.min(12, A * 0.18, L * 0.15);
  if (thumb) panels[0].pts = [[0, 0], ...arc(A / 2, 0, r, 180, 0, 16), [A, 0], [A, L], ...arc(A / 2, L, r, 0, -180, 16), [0, L]];
  return {
    pieces: [{ name: 'Sleeve', panels, slots: [], view: { r: [1, 0, 0], u: [0, 0, 1], f: [0, 1, 0] } }],
    spec: [['Top and bottom panels', A, L], ['Side panels', B, L], ['Glue tab width', glue], ...(thumb ? [['Thumb cut radius', r]] : [])],
  };
}

function mailer({ L, W, H, T }) {
  const Bx = L + 6 * T, By = W + 2 * T, Hh = H + T, roll = 1.5 * T, x = Bx / 2, y = By / 2;
  const Lw = L + T, Ld = W + T, Th = Math.max(8, H - T * 0.5);
  const tabLen = Math.min(25, By * 0.18), tabAt = By * 0.22, tabDeep = T + 1;
  const panels = [P('base', rect(-x, -y, x, y), { name: 'Base', main: [-x, -y, x, y] })];
  const back = -y - Hh, far = back - Ld;
  panels.push(join(P('back', rect(-x, back, x, -y), { name: 'Back wall', main: [-x, back, x, -y] }), 'base', [[-x, -y], [x, -y]], [0, 0.18]));
  panels.push(join(P('front', rect(-x, y, x, y + Hh), { name: 'Front wall', main: [-x, y, x, y + Hh] }), 'base', [[-x, y], [x, y]], [0, 0.18]));
  panels.push(join(P('lid', rect(-Lw / 2, far, Lw / 2, back), { name: 'Lid', main: [-Lw / 2, far, Lw / 2, back] }), 'back', [[-Lw / 2, back], [Lw / 2, back]], [0.8, 1]));
  const tw = Lw / 2 - T, r = Math.min(Th * 0.45, 12, tw * 0.4), tip = far - Th;
  panels.push(join(P('lock', [[-tw, far], ...arc(-tw + r, tip + r, r, 180, 270), ...arc(tw - r, tip + r, r, 270, 360), [tw, far]], { name: 'Front lock flap', main: [-tw, tip, tw, far] }), 'lid', [[-tw, far], [tw, far]], [0.7, 0.82]));
  const drop = Math.max(6, (Hh - T) * 0.9), cabin = Ld - 3 * T;
  const ct = Math.max(6, Math.min(By / 2 - T, Hh * 1.3, By * 0.45)), cc = Math.min(ct * 0.18, Hh * 0.15);
  const slots = [], iy = y - 1.2 * T;
  for (const s of [-1, 1]) {
    const side = s < 0 ? 'l' : 'r', X = v => s * v;
    // dust flaps on the lid
    const ex = Lw / 2, ya = far + T, yb = back - 2 * T, lead = Math.min(drop * 0.35, cabin * 0.25), tail = Math.min(drop * 0.15, cabin * 0.15);
    panels.push(join(P('lidflap-' + side, [[X(ex), ya], [X(ex + drop), ya + lead], [X(ex + drop), yb - tail], [X(ex), yb]], { name: 'Lid flap' }), 'lid', [[X(ex), ya], [X(ex), yb]], [0.66, 0.76]));
    // corner tabs that hide inside the double side walls
    for (const [wall, y0, y1] of [['back', back + T, -y - T / 2], ['front', y + T / 2, y + Hh - T]]) {
      panels.push(join(P(`corner-${wall}-${side}`, [[X(x), y0], [X(x + ct), y0 + cc], [X(x + ct), y1 - cc], [X(x), y1]], { name: 'Corner tab' }), wall, [[X(x), y0], [X(x), y1]], [0.18, 0.3]));
    }
    const o1 = x + Hh, r1 = o1 + roll, i1 = r1 + Hh - T, ry = y - T;
    panels.push(join(P('outer-' + side, [[X(x), -y], [X(o1), -y], [X(o1), y], [X(x), y]], { name: 'Side wall', main: [Math.min(X(x), X(o1)), -y, Math.max(X(x), X(o1)), y] }), 'base', [[X(x), -y], [X(x), y]], [0.3, 0.45]));
    panels.push(join(P('roll-' + side, [[X(o1), -ry], [X(r1), -ry], [X(r1), ry], [X(o1), ry]], { name: 'Roll top' }), 'outer-' + side, [[X(o1), -ry], [X(o1), ry]], [0.45, 0.55]));
    const tabs = [-tabAt, tabAt].flatMap(c => [[X(i1), c - tabLen / 2], [X(i1 + tabDeep), c - tabLen / 2 + 1], [X(i1 + tabDeep), c + tabLen / 2 - 1], [X(i1), c + tabLen / 2]]);
    panels.push(join(P('inner-' + side, [[X(r1), -iy], [X(i1), -iy], ...tabs, [X(i1), iy], [X(r1), iy]], { name: 'Inner wall', main: [Math.min(X(r1), X(i1)), -iy, Math.max(X(r1), X(i1)), iy] }), 'roll-' + side, [[X(r1), -iy], [X(r1), iy]], [0.55, 0.66]));
    const sx = x - roll, sw = Math.max(1, T * 1.15);
    for (const c of [-tabAt, tabAt]) slots.push(rect(X(sx) - sw / 2, c - tabLen / 2, X(sx) + sw / 2, c + tabLen / 2));
  }
  return {
    pieces: [{ name: 'Mailer box', panels, slots, view: { r: [-1, 0, 0], u: [0, 0, -1], f: [0, 1, 0] } }],
    spec: [['Base', Bx, By], ['Lid', Lw, Ld], ['Front and back walls', Bx, Hh], ['Side walls (outer)', By, Hh], ['Side walls (inner)', 2 * iy, Hh - T], ['Front lock flap', 2 * tw, Th], ['Lid flaps depth', drop], ['Base slots', tabLen, Math.max(1, T * 1.15)]],
  };
}

function trayPiece(name, Bx, By, Hh, T) {
  const x = Bx / 2, y = By / 2, cf = Math.max(6, Math.min(Hh * 0.95, By * 0.45)), cc = Math.min(cf * 0.2, Hh * 0.2);
  const panels = [P('base', rect(-x, -y, x, y), { name: name + ' base', main: [-x, -y, x, y] })];
  panels.push(join(P('back', rect(-x, -y - Hh, x, -y), { name: 'End wall', main: [-x, -y - Hh, x, -y] }), 'base', [[-x, -y], [x, -y]], [0, 0.35]));
  panels.push(join(P('front', rect(-x, y, x, y + Hh), { name: 'End wall', main: [-x, y, x, y + Hh] }), 'base', [[-x, y], [x, y]], [0, 0.35]));
  for (const s of [-1, 1]) {
    const side = s < 0 ? 'l' : 'r', X = v => s * v;
    for (const [wall, y0, y1] of [['back', -y - Hh + T, -y], ['front', y, y + Hh - T]]) {
      const inner = wall === 'back' ? [[X(x + cf), y0 + cc], [X(x + cf), y1 - 0.5]] : [[X(x + cf), y0 + 0.5], [X(x + cf), y1 - cc]];
      panels.push(join(P(`glue-${wall}-${side}`, [[X(x), y0], ...inner, [X(x), y1]], { name: 'Glue flap' }), wall, [[X(x), y0], [X(x), y1]], [0.35, 0.65]));
    }
    panels.push(join(P('wall-' + side, [[X(x), -y], [X(x + Hh), -y], [X(x + Hh), y], [X(x), y]], { name: 'Side wall', main: [Math.min(X(x), X(x + Hh)), -y, Math.max(X(x), X(x + Hh)), y] }), 'base', [[X(x), -y], [X(x), y]], [0.65, 1]));
  }
  return { name, panels, slots: [], view: { r: [-1, 0, 0], u: [0, 0, -1], f: [0, 1, 0] } };
}

function tray({ L, W, H, T, lidH }) {
  const Bx = L + T, By = W + T, Hh = H + T / 2;
  const Lx = Bx + 2 * T + 1, Ly = By + 2 * T + 1, Lh = Math.min(lidH, H) + T / 2;
  return {
    pieces: [trayPiece('Tray', Bx, By, Hh, T), trayPiece('Lid', Lx, Ly, Lh, T)],
    spec: [['Tray base', Bx, By], ['Tray wall height', Hh], ['Lid top', Lx, Ly], ['Lid wall height', Lh]],
  };
}

export function buildBox(p) {
  if (p.style === 'mailer') return mailer(p);
  if (p.style === 'sleeve') return sleeve(p);
  if (p.style === 'tray') return tray(p);
  return tuckCarton(p, p.style === 'rte');
}

// ---------- lines
const K = v => Math.round(v * 1000) / 1000;
function lineOf([a, b]) {
  let dx = b[0] - a[0], dy = b[1] - a[1]; const len = Math.hypot(dx, dy);
  if (len < 1e-4) return null;
  dx /= len; dy /= len; if (dx < -1e-7 || (Math.abs(dx) <= 1e-7 && dy < 0)) { dx = -dx; dy = -dy; }
  const off = -dy * a[0] + dx * a[1], t0 = dx * a[0] + dy * a[1], t1 = dx * b[0] + dy * b[1];
  return { key: `${K(dx)}|${K(dy)}|${K(off)}`, dx, dy, off, i: [Math.min(t0, t1), Math.max(t0, t1)] };
}
const merge = list => { const out = []; for (const [a, b] of [...list].sort((x, y) => x[0] - y[0])) { const l = out[out.length - 1]; if (l && a <= l[1] + 1e-3) l[1] = Math.max(l[1], b); else out.push([a, b]); } return out; };
const edges = poly => poly.map((p, i) => [p, poly[(i + 1) % poly.length]]);

// -> { folds: [[a,b]], cuts: [polyline] }
export function linesOf(piece) {
  const folds = piece.panels.filter(p => p.hinge).map(p => p.hinge);
  const byKey = new Map();
  for (const seg of [...piece.panels.flatMap(p => edges(p.pts)), ...piece.slots.flatMap(edges)]) {
    const l = lineOf(seg); if (!l) continue;
    if (!byKey.has(l.key)) byKey.set(l.key, { ...l, all: [], fold: [] });
    byKey.get(l.key).all.push(l.i);
  }
  for (const f of folds) { const l = lineOf(f); if (l && byKey.has(l.key)) byKey.get(l.key).fold.push(l.i); }
  const segs = [];
  for (const l of byKey.values()) {
    const fold = merge(l.fold);
    const at = t => [l.dx * t - l.dy * l.off, l.dy * t + l.dx * l.off];
    for (let [a, b] of merge(l.all)) {
      for (const [c, d] of fold) {
        if (d <= a || c >= b) continue;
        if (c > a + 1e-3) segs.push([at(a), at(c)]);
        a = d;
      }
      if (b > a + 1e-3) segs.push([at(a), at(b)]);
    }
  }
  return { folds, cuts: chain(segs) };
}
// join segments end to end so a cutter follows continuous paths
function chain(segs) {
  const key = p => `${Math.round(p[0] * 100)},${Math.round(p[1] * 100)}`, ends = new Map(), used = new Array(segs.length).fill(false);
  segs.forEach((s, i) => s.forEach(p => { const k = key(p); (ends.get(k) || ends.set(k, []).get(k)).push(i); }));
  const out = [];
  for (let i = 0; i < segs.length; i++) {
    if (used[i]) continue;
    used[i] = true;
    const path = [...segs[i]];
    for (const atEnd of [true, false]) {
      for (;;) {
        const tip = atEnd ? path[path.length - 1] : path[0], k = key(tip), n = (ends.get(k) || []).find(j => !used[j]);
        if (n === undefined) break;
        used[n] = true;
        const next = key(segs[n][0]) === k ? segs[n][1] : segs[n][0];
        if (atEnd) path.push(next); else path.unshift(next);
      }
    }
    out.push(path);
  }
  return out;
}

export function boundsOf(piece) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of piece.panels) for (const [x, y] of p.pts) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  return { x0, y0, x1, y1, w: x1 - x0, h: y1 - y0 };
}

export const SHEETS = { a4: { t: 'A4', w: 210, h: 297 }, letter: { t: 'Letter', w: 215.9, h: 279.4 }, a3: { t: 'A3', w: 297, h: 420 }, tabloid: { t: 'Tabloid', w: 279.4, h: 431.8 } };
export const PRINT_MARGIN = { side: 7, top: 7, bottom: 13, overlap: 10 };
export const fitsSheet = (w, h, s) => { const g = tiling(w, h, s); return g.cols * g.rows === 1; };
// how a piece of w x h is printed on paper: one page, or a grid of overlapping pages
export function tiling(w, h, s) {
  const m = PRINT_MARGIN;
  const tryAt = (pw, ph) => {
    const cw = pw - 2 * m.side, ch = ph - m.top - m.bottom;
    const n = (len, room) => (len <= room ? 1 : Math.ceil((len - m.overlap) / (room - m.overlap)));
    return { pw, ph, cw, ch, cols: n(w, cw), rows: n(h, ch) };
  };
  const a = tryAt(s.w, s.h), b = tryAt(s.h, s.w);
  return b.cols * b.rows < a.cols * a.rows ? b : a;
}
