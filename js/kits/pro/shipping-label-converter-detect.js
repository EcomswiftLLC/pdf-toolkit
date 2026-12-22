// Label finder for the shipping label converter: works on a rendered page bitmap, nothing leaves the device.
// Steps: ink mask -> drop dashed cut lines -> split the page at wide white gutters -> keep the blocks that carry a barcode.

export function maskOf(canvas) {
  const { width: W, height: H } = canvas;
  const d = canvas.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, W, H).data;
  const ink = new Uint8Array(W * H), dark = new Uint8Array(W * H);
  for (let i = 0, p = 0; i < ink.length; i++, p += 4) {
    const a = d[p + 3] / 255, l = (d[p] * 299 + d[p + 1] * 587 + d[p + 2] * 114) / 1000 * a + 255 * (1 - a);
    if (l < 215) ink[i] = 1;
    if (l < 150) dark[i] = 1;
  }
  return { W, H, ink, dark };
}

// a thin, long, evenly dashed line with white around it is a cutting guide, not part of a label
function dropDashed({ W, H, ink }) {
  const pass = (len, cross, at) => {
    const count = k => { let n = 0; for (let i = 0; i < len; i++) n += ink[at(i, k)]; return n; };
    const counts = Array.from({ length: cross }, (_, k) => count(k));
    const kill = [];
    for (let k = 6; k < cross - 6; k++) {
      if (counts[k] < len * 0.2 || counts[k] > len * 0.85) continue;
      let runs = 0, run = 0, max = 0, first = -1, last = 0;
      for (let i = 0; i < len; i++) {
        if (ink[at(i, k)]) { if (!run) runs++; run++; if (first < 0) first = i; last = i; if (run > max) max = run; } else run = 0;
      }
      if (runs < 16 || max > len * 0.035 || last - first < len * 0.6) continue;
      if (counts[k - 6] > len * 0.02 || counts[k + 6] > len * 0.02) continue;
      kill.push(k);
    }
    for (const k of kill) for (let o = -2; o <= 2; o++) for (let i = 0; i < len; i++) ink[at(i, k + o)] = 0;
  };
  pass(W, H, (i, k) => k * W + i);
  pass(H, W, (i, k) => i * W + k);
}

const profile = (m, r, horiz) => {
  const [x0, y0, x1, y1] = r, out = new Int32Array(horiz ? y1 - y0 : x1 - x0);
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (m.ink[y * m.W + x]) out[horiz ? y - y0 : x - x0]++;
  return out;
};
export function trim(m, r) {
  const rows = profile(m, r, true); let a = 0, b = rows.length - 1;
  while (a <= b && rows[a] < 2) a++;
  while (b >= a && rows[b] < 2) b--;
  if (a > b) return null;
  const r2 = [r[0], r[1] + a, r[2], r[1] + b + 1];
  const cols = profile(m, r2, false); let c = 0, d = cols.length - 1;
  while (c <= d && cols[c] < 2) c++;
  while (d >= c && cols[d] < 2) d--;
  return c > d ? null : [r[0] + c, r2[1], r[0] + d + 1, r2[3]];
}

// labels printed 2-up or 4-up often sit only a few millimetres apart: split there when both halves are
// the same size and each carries its own barcode
function twins(m, a, b) {
  const t = trim(m, a), u = trim(m, b); if (!t || !u) return false;
  const short = Math.min(m.W, m.H), w = r => r[2] - r[0], h = r => r[3] - r[1];
  const like = (x, y) => Math.abs(x - y) <= Math.max(x, y) * 0.12;
  return Math.min(w(t), h(t), w(u), h(u)) >= short * 0.27 && like(w(t), w(u)) && like(h(t), h(u)) && hasBarcode(m, t) && hasBarcode(m, u);
}

function split(m, r, depth, out, sheet) {
  const short = Math.min(m.W, m.H), G = short * 0.045, big = short * 0.2, small = short * 0.015, narrow = short * 0.018;
  let best = null, pair = null;
  const parts = c => (c.horiz ? [[r[0], r[1], r[2], r[1] + c.i], [r[0], r[1] + c.j, r[2], r[3]]] : [[r[0], r[1], r[0] + c.i, r[3]], [r[0] + c.j, r[1], r[2], r[3]]]);
  for (const horiz of [true, false]) {
    const p = profile(m, r, horiz), size = p.length;
    for (let i = 0; i < size;) {
      if (p[i] > 1) { i++; continue; }
      let j = i; while (j < size && p[j] <= 1) j++;
      const gap = j - i, a = i, b = size - j;
      const c = { gap, horiz, i, j };
      if (gap >= G && Math.max(a, b) >= big && Math.min(a, b) >= small && (!best || gap > best.gap)) best = c;
      if (sheet && gap >= narrow && Math.min(a, b) >= big && (!pair || gap > pair.gap) && twins(m, ...parts(c))) pair = c;
      i = j;
    }
  }
  const cut = pair || best;
  if (!cut || depth >= 5) { out.push(r); return; }
  for (const p of parts(cut)) { const t = trim(m, p); if (t) split(m, t, depth + 1, out, sheet); }
}

// true when the region holds a 1D barcode: many narrow runs that repeat identically for several millimetres
export function hasBarcode(m, r) {
  const [x0, y0, x1, y1] = r, long = Math.max(m.W, m.H), maxRun = Math.max(4, long * 0.011), need = Math.max(10, long * 0.009);
  const scan = (len, cross, at) => {
    let prev = [], streaks = 0;
    for (let k = 0; k < cross; k++) {
      const segs = [];
      let start = 0, runs = 0, run = 0, val = at(0, k), from = 0;
      const close = end => { if (runs >= 22 && end - from >= long * 0.05) segs.push([from, end]); };
      for (let i = 1; i <= len; i++) {
        const v = i < len ? at(i, k) : 2;
        if (v === val) continue;
        run = i - start;
        if (run <= maxRun) { if (!runs) from = start; runs++; } else { close(start); runs = 0; }
        start = i; val = v;
      }
      close(len);
      const next = segs.map(([a, b]) => {
        let n = 1;
        for (const p of prev) {
          const lo = Math.max(a, p.a), hi = Math.min(b, p.b);
          if (hi - lo < (b - a) * 0.7) continue;
          let same = 0; for (let i = lo; i < hi; i++) if (at(i, k) === at(i, k - 1)) same++;
          if (same >= (hi - lo) * 0.9) { n = p.n + 1; break; }
        }
        if (n === Math.ceil(need)) streaks++;
        return { a, b, n };
      });
      prev = next;
    }
    return streaks > 0;
  };
  return scan(x1 - x0, y1 - y0, (i, k) => m.dark[(y0 + k) * m.W + x0 + i])
    || scan(y1 - y0, x1 - x0, (i, k) => m.dark[(y0 + i) * m.W + x0 + k]);
}

const area = r => (r[2] - r[0]) * (r[3] - r[1]);
const union = (a, b) => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])];

export const LAYOUTS = {
  auto: { t: 'Find labels automatically' },
  full: { t: 'Whole page is the label', cells: [[0, 0, 1, 1]] },
  top: { t: 'Top half only', cells: [[0, 0, 1, 0.5]] },
  h2: { t: '2 labels: top and bottom', cells: [[0, 0, 1, 0.5], [0, 0.5, 1, 1]] },
  v2: { t: '2 labels: side by side', cells: [[0, 0, 0.5, 1], [0.5, 0, 1, 1]] },
  g4: { t: '4 labels: 2 by 2', cells: [[0, 0, 0.5, 0.5], [0.5, 0, 1, 0.5], [0, 0.5, 0.5, 1], [0.5, 0.5, 1, 1]] },
  q1: { t: 'Top left quarter only', cells: [[0, 0, 0.5, 0.5]] },
};

// -> [{ box:[x,y,w,h] as fractions of the page, barcode }]
// sheet: the page is bigger than a single label (A4, Letter, or a picture of one)
export function findLabels(canvas, layout = 'auto', sheet = true) {
  const m = maskOf(canvas);
  dropDashed(m);
  const pad = Math.round(Math.min(m.W, m.H) * 0.008);
  const out = r => {
    const x0 = Math.max(0, r[0] - pad), y0 = Math.max(0, r[1] - pad), x1 = Math.min(m.W, r[2] + pad), y1 = Math.min(m.H, r[3] + pad);
    return { box: [x0 / m.W, y0 / m.H, (x1 - x0) / m.W, (y1 - y0) / m.H], barcode: hasBarcode(m, r) };
  };
  if (LAYOUTS[layout]?.cells) {
    return LAYOUTS[layout].cells.map(c => trim(m, [Math.round(c[0] * m.W), Math.round(c[1] * m.H), Math.round(c[2] * m.W), Math.round(c[3] * m.H)])).filter(Boolean).map(out);
  }
  const all = trim(m, [0, 0, m.W, m.H]);
  if (!all) return [];
  const leaves = []; split(m, all, 0, leaves, sheet);
  const coded = leaves.filter(r => hasBarcode(m, r));
  if (!coded.length) return [{ ...out(all), barcode: false }];
  const short = Math.min(m.W, m.H), near = short * 0.075;
  // a small block close to a label (a heading, a reference line) belongs to it
  for (const r of leaves) {
    if (coded.includes(r)) continue;
    for (let i = 0; i < coded.length; i++) {
      const c = coded[i];
      const gx = Math.max(0, c[0] - r[2], r[0] - c[2]), gy = Math.max(0, c[1] - r[3], r[1] - c[3]);
      const inX = r[0] >= c[0] - near && r[2] <= c[2] + near, inY = r[1] >= c[1] - near && r[3] <= c[3] + near;
      if (area(r) < area(c) * 0.2 && ((inX && gy <= near) || (inY && gx <= near))) { coded[i] = union(c, r); break; }
    }
  }
  // two barcode blocks that are both strips (too thin to be a label) are one label cut in two
  for (let i = 0; i < coded.length; i++) for (let j = i + 1; j < coded.length; j++) {
    const a = coded[i], b = coded[j], thin = r => Math.min(r[2] - r[0], r[3] - r[1]) < short * 0.22;
    if (!thin(a) && !thin(b)) continue;
    const u = union(a, b), ratio = Math.max(u[2] - u[0], u[3] - u[1]) / Math.min(u[2] - u[0], u[3] - u[1]);
    if (ratio <= 1.8) { coded[i] = u; coded.splice(j--, 1); }
  }
  const band = short * 0.1;
  return coded.sort((a, b) => (Math.abs(a[1] - b[1]) > band ? a[1] - b[1] : a[0] - b[0])).map(r => ({ ...out(r), barcode: true }));
}
