// Folded preview: every panel turns around its fold, then a small depth-buffered rasteriser draws the result.

const ident = () => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0];
const apply = (m, [x, y, z]) => [m[0] * x + m[1] * y + m[2] * z + m[3], m[4] * x + m[5] * y + m[6] * z + m[7], m[8] * x + m[9] * y + m[10] * z + m[11]];
function mul(a, b) {
  const o = new Array(12);
  for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) o[r * 4 + c] = a[r * 4] * b[c] + a[r * 4 + 1] * b[4 + c] + a[r * 4 + 2] * b[8 + c] + (c === 3 ? a[r * 4 + 3] : 0);
  return o;
}
// rotation about a flat fold segment so that the child moves away from the viewer (-z)
function hingeTurn(panel, angle) {
  const [a, b] = panel.hinge;
  let ux = b[0] - a[0], uy = b[1] - a[1]; const len = Math.hypot(ux, uy); ux /= len; uy /= len;
  const cx = panel.pts.reduce((s, p) => s + p[0], 0) / panel.pts.length - a[0], cy = panel.pts.reduce((s, p) => s + p[1], 0) / panel.pts.length - a[1];
  let vx = -uy, vy = ux; if (cx * vx + cy * vy < 0) { vx = -vx; vy = -vy; }
  const c = Math.cos(angle), s = Math.sin(angle);
  // columns: images of the x, y, z axes. u stays, v -> c.v - s.z, z -> s.v + c.z
  const img = e => { const du = e[0] * ux + e[1] * uy, dv = e[0] * vx + e[1] * vy, dz = e[2]; return [du * ux + dv * c * vx + dz * s * vx, du * uy + dv * c * vy + dz * s * vy, -dv * s + dz * c]; };
  const X = img([1, 0, 0]), Y = img([0, 1, 0]), Z = img([0, 0, 1]);
  const m = [X[0], Y[0], Z[0], 0, X[1], Y[1], Z[1], 0, X[2], Y[2], Z[2], 0];
  const moved = apply(m, [a[0], a[1], 0]);
  m[3] = a[0] - moved[0]; m[7] = a[1] - moved[1]; m[11] = -moved[2];
  return m;
}

export function foldPanels(piece, t) {
  const byId = new Map(piece.panels.map(p => [p.id, p])), done = new Map();
  const world = p => {
    if (done.has(p.id)) return done.get(p.id);
    let m = ident();
    if (p.parent) {
      const [s0, s1] = p.stage, k = Math.min(1, Math.max(0, (t - s0) / (s1 - s0)));
      m = mul(world(byId.get(p.parent)), hingeTurn(p, k * p.ang * Math.PI / 180));
    }
    done.set(p.id, m);
    return m;
  };
  return piece.panels.map(p => ({ panel: p, pts: p.pts.map(([x, y]) => apply(world(p), [x, y, 0])) }));
}

// ear clipping on the flat polygon -> index triples
export function triangles(pts) {
  const idx = pts.map((_, i) => i).filter(i => { const a = pts[i], b = pts[(i + 1) % pts.length]; return Math.hypot(a[0] - b[0], a[1] - b[1]) > 1e-6; });
  const cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  let area = 0; idx.forEach((i, k) => { const a = pts[i], b = pts[idx[(k + 1) % idx.length]]; area += a[0] * b[1] - b[0] * a[1]; });
  const sign = area > 0 ? 1 : -1, out = [], v = idx.slice();
  let guard = 0;
  while (v.length > 3 && guard++ < 500) {
    let cut = false;
    for (let i = 0; i < v.length; i++) {
      const p = v[(i + v.length - 1) % v.length], q = v[i], r = v[(i + 1) % v.length];
      if (cross(pts[p], pts[q], pts[r]) * sign <= 1e-9) continue;
      if (v.some(j => j !== p && j !== q && j !== r && cross(pts[p], pts[q], pts[j]) * sign >= 0 && cross(pts[q], pts[r], pts[j]) * sign >= 0 && cross(pts[r], pts[p], pts[j]) * sign >= 0)) continue;
      out.push([p, q, r]); v.splice(i, 1); cut = true; break;
    }
    if (!cut) v.splice(0, 1);
  }
  if (v.length === 3) out.push([v[0], v[1], v[2]]);
  return out;
}

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

export function render3d(canvas, pieces, { t, yaw, pitch, outside, inside }) {
  const W = canvas.width * 2, H = canvas.height * 2;
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
  const cam = (view, p) => {
    const r = dot(view.r, p), u = dot(view.u, p), f = dot(view.f, p);
    const x = r * cy + f * sy, z = -r * sy + f * cy;
    return [x, u * cp - z * sp, u * sp + z * cp];
  };
  const faces = [];
  const groups = pieces.map(piece => {
    const list = foldPanels(piece, t).map(f => ({ panel: f.panel, pts: f.pts.map(p => cam(piece.view, p)) }));
    const all = list.flatMap(f => f.pts), lo = [0, 1, 2].map(i => Math.min(...all.map(p => p[i]))), hi = [0, 1, 2].map(i => Math.max(...all.map(p => p[i])));
    return { list, lo, hi };
  });
  // pieces stand side by side
  const gap = Math.max(...groups.map(g => g.hi[0] - g.lo[0])) * 0.12;
  let cursor = 0;
  for (const g of groups) {
    const dx = cursor - g.lo[0], dy = -(g.lo[1] + g.hi[1]) / 2;
    for (const f of g.list) faces.push({ panel: f.panel, pts: f.pts.map(p => [p[0] + dx, p[1] + dy, p[2]]) });
    cursor += g.hi[0] - g.lo[0] + gap;
  }
  const all = faces.flatMap(f => f.pts), minX = Math.min(...all.map(p => p[0])), maxX = Math.max(...all.map(p => p[0])), minY = Math.min(...all.map(p => p[1])), maxY = Math.max(...all.map(p => p[1]));
  const k = Math.min(W * 0.88 / Math.max(1, maxX - minX), H * 0.86 / Math.max(1, maxY - minY));
  const ox = W / 2 - (minX + maxX) / 2 * k, oy = H / 2 + (minY + maxY) / 2 * k;

  const off = document.createElement('canvas'); off.width = W; off.height = H;
  const g = off.getContext('2d'), img = g.createImageData(W, H), data = img.data, depth = new Float32Array(W * H).fill(-Infinity);
  const light = [-0.35, 0.65, 0.68];
  const bias = 1.2 / k;
  for (const f of faces) {
    // flaps that end up behind another board lose the tie, so they do not show through it
    const under = /Corner tab|Glue|Tuck|Dust|Lid flap|lock flap/i.test(f.panel.name) ? 2 / k : 0;
    const s = f.pts.map(p => [p[0] * k + ox, oy - p[1] * k, p[2] - under]);
    // normal of the printed face (flat +z) from the flat winding
    let flat = 0; f.panel.pts.forEach((a, i) => { const b = f.panel.pts[(i + 1) % f.panel.pts.length]; flat += a[0] * b[1] - b[0] * a[1]; });
    let screen = 0; s.forEach((a, i) => { const b = s[(i + 1) % s.length]; screen += a[0] * b[1] - b[0] * a[1]; });
    const tris = triangles(f.panel.pts);
    let n = [0, 0, 1];
    for (const [i, j, m] of tris) {
      const a = f.pts[i], b = f.pts[j], c = f.pts[m], u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      const x = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...x);
      if (l > 1e-6) { n = x.map(q => q / l); break; }
    }
    if (n[2] < 0) n = n.map(q => -q);
    // the printed face shows when the outline keeps its flat turning direction on screen
    const printed = flat * screen > 0;
    const base = printed ? outside : inside, shade = 0.58 + 0.45 * Math.max(0, dot(n, light));
    const col = base.map(v => Math.min(255, v * shade));
    for (const tri of tris) {
      const [a, b, c] = tri.map(i => s[i]);
      const den = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1]);
      if (Math.abs(den) < 1e-9) continue;
      const x0 = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0]))), x1 = Math.min(W - 1, Math.ceil(Math.max(a[0], b[0], c[0])));
      const y0 = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1]))), y1 = Math.min(H - 1, Math.ceil(Math.max(a[1], b[1], c[1])));
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const l1 = ((b[1] - c[1]) * (x - c[0]) + (c[0] - b[0]) * (y - c[1])) / den;
        const l2 = ((c[1] - a[1]) * (x - c[0]) + (a[0] - c[0]) * (y - c[1])) / den;
        const l3 = 1 - l1 - l2;
        if (l1 < -0.001 || l2 < -0.001 || l3 < -0.001) continue;
        const z = l1 * a[2] + l2 * b[2] + l3 * c[2], at = y * W + x;
        if (z <= depth[at]) continue;
        depth[at] = z; data[at * 4] = col[0]; data[at * 4 + 1] = col[1]; data[at * 4 + 2] = col[2]; data[at * 4 + 3] = 255;
      }
    }
    f.screen = s;
  }
  for (const f of faces) {
    f.screen.forEach((a, i) => {
      const b = f.screen[(i + 1) % f.screen.length], n = Math.ceil(Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]))) || 1;
      for (let s = 0; s <= n; s++) {
        const q = s / n, x = Math.round(a[0] + (b[0] - a[0]) * q), y = Math.round(a[1] + (b[1] - a[1]) * q), z = a[2] + (b[2] - a[2]) * q;
        for (const [px, py] of [[x, y], [x + 1, y], [x, y + 1]]) {
          if (px < 0 || py < 0 || px >= W || py >= H) continue;
          const at = py * W + px;
          if (z < depth[at] - bias) continue;
          data[at * 4] = 74; data[at * 4 + 1] = 58; data[at * 4 + 2] = 40; data[at * 4 + 3] = 255;
        }
      }
    });
  }
  g.putImageData(img, 0, 0);
  const out = canvas.getContext('2d');
  out.clearRect(0, 0, canvas.width, canvas.height);
  out.imageSmoothingQuality = 'high';
  out.drawImage(off, 0, 0, canvas.width, canvas.height);
}
