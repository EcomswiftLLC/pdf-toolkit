// Audio DSP kit for the free audio tools (speed changer, volume booster, converter): WSOLA time-stretch and pitch
// shift, windowed-sinc resampling, EBU R128 loudness, gain, lookahead limiter, fades and a lossless FLAC encoder.
// Plain ES2020, no DOM, no dependencies. Everything streams: push planar Float32Array chunks of any length, take the
// output each push returns, call flush() (or finish()) at the end. Runs in browsers and in node.

// ---------------------------------------------------------------------------------------------- helpers
export const dbToGain = db => Math.pow(10, db / 20);
export const gainToDb = g => (g > 0 ? 20 * Math.log10(g) : -Infinity);

export function planarFromInterleaved(f32, channels) {
  const n = Math.floor(f32.length / channels);
  const out = [];
  for (let c = 0; c < channels; c++) {
    const ch = new Float32Array(n);
    for (let i = 0, j = c; i < n; i++, j += channels) ch[i] = f32[j];
    out.push(ch);
  }
  return out;
}

export function interleave(channels) {
  const nc = channels.length;
  const n = nc ? channels[0].length : 0;
  const out = new Float32Array(n * nc);
  for (let c = 0; c < nc; c++) {
    const ch = channels[c];
    for (let i = 0, j = c; i < n; i++, j += nc) out[j] = ch[i];
  }
  return out;
}

export function mixToMono(channels) {
  const nc = channels.length;
  const n = nc ? channels[0].length : 0;
  const out = new Float32Array(n);
  for (const ch of channels) for (let i = 0; i < n; i++) out[i] += ch[i];
  if (nc > 1) for (let i = 0; i < n; i++) out[i] /= nc;
  return out;
}

const framesOf = chans => (chans && chans.length ? chans[0].length : 0);
const empty = nc => Array.from({ length: nc }, () => new Float32Array(0));
const copyOf = chans => chans.map(c => c.slice());

function concat(a, b) {
  if (!framesOf(b)) return a;
  if (!framesOf(a)) return b;
  return a.map((x, c) => { const o = new Float32Array(x.length + b[c].length); o.set(x); o.set(b[c], x.length); return o; });
}

function besselI0(x) {
  let sum = 1, term = 1;
  for (let k = 1; k < 50; k++) { term *= (x / (2 * k)) * (x / (2 * k)); sum += term; if (term < sum * 1e-12) break; }
  return sum;
}

// Kaiser-windowed sinc: d in samples, cutoff fc relative to Nyquist, half = support half width in samples.
function sincKernel(d, fc, half, beta) {
  if (Math.abs(d) >= half) return 0;
  const x = Math.PI * fc * d;
  const s = x === 0 ? 1 : Math.sin(x) / x;
  const r = d / half;
  return fc * s * besselI0(beta * Math.sqrt(1 - r * r)) / besselI0(beta);
}

// ---------------------------------------------------------------------------------------------- planar FIFO
// Append at the end, read from `start`, drop what is consumed. Compacts in place, grows only when needed.
class Fifo {
  constructor(channels, cap = 16384) {
    this.ch = Array.from({ length: channels }, () => new Float32Array(cap));
    this.start = 0;
    this.end = 0;
  }
  get length() { return this.end - this.start; }
  reserve(n) {
    const cap = this.ch[0].length;
    if (this.end + n <= cap) return;
    const len = this.length;
    if (len + n > cap / 2) {
      const size = Math.max(cap * 2, (len + n) * 2);
      this.ch = this.ch.map(old => { const a = new Float32Array(size); a.set(old.subarray(this.start, this.end)); return a; });
    } else {
      for (const a of this.ch) a.copyWithin(0, this.start, this.end);
    }
    this.start = 0;
    this.end = len;
  }
  push(src, off = 0, n = framesOf(src) - off) {
    this.reserve(n);
    for (let c = 0; c < this.ch.length; c++) this.ch[c].set(src[c].subarray(off, off + n), this.end);
    this.end += n;
  }
  zeros(n) {
    this.reserve(n);
    for (const a of this.ch) a.fill(0, this.end, this.end + n);
    this.end += n;
  }
  drop(n) {
    this.start += n;
    if (this.start >= this.end) this.start = this.end = 0;
  }
  take(n) {
    const out = this.ch.map(a => a.slice(this.start, this.start + n));
    this.drop(n);
    return out;
  }
}

// ---------------------------------------------------------------------------------------------- resampler
// Polyphase windowed-sinc resampler (Kaiser, 16 zero crossings, 512 phases with linear phase interpolation).
// ratio = outRate / inRate. Lowers the cutoff when downsampling so nothing aliases. Output length = round(in * ratio).
export class Resampler {
  constructor({ channels, ratio, zeros = 16, rolloff = 0.945, beta = 8.6 }) {
    if (!(ratio > 0) || !isFinite(ratio)) throw new RangeError('Resampler: ratio must be > 0');
    this.nc = channels;
    this.ratio = ratio;
    this.bypass = ratio === 1;
    this.inTotal = 0;
    this.outCount = 0;
    if (this.bypass) return;
    const fc = Math.min(1, ratio) * rolloff;
    const half = zeros / fc;
    const T = (this.taps = 2 * Math.ceil(half));
    const P = (this.phases = 512);
    const h = (this.table = new Float32Array((P + 1) * T));
    for (let p = 0; p <= P; p++) {
      let sum = 0;
      for (let k = 0; k < T; k++) sum += h[p * T + k] = sincKernel(p / P + T / 2 - 1 - k, fc, half, beta);
      for (let k = 0; k < T; k++) h[p * T + k] /= sum; // unity gain at DC on every phase
    }
    this.fifo = new Fifo(channels);
    this.fifo.zeros(T / 2); // centre the first output on the first input sample
    this.base = 0; // absolute (padded) index of fifo.start
  }
  push(chans) {
    const n = framesOf(chans);
    this.inTotal += n;
    if (this.bypass) { this.outCount += n; return copyOf(chans); }
    this.fifo.push(chans);
    return this._run(Infinity);
  }
  flush() {
    if (this.bypass) return empty(this.nc);
    this.fifo.zeros(this.taps + 2);
    return this._run(Math.round(this.inTotal * this.ratio));
  }
  _run(limit) {
    const T = this.taps, half = T / 2, P = this.phases, h = this.table, step = 1 / this.ratio;
    const fifo = this.fifo, avail = this.base + fifo.length, nc = this.nc;
    const est = Math.max(0, Math.min(limit - this.outCount, Math.ceil(fifo.length * this.ratio) + 2));
    const out = Array.from({ length: nc }, () => new Float32Array(est));
    let n = this.outCount, m = 0;
    while (n < limit && m < est) {
      const t = n * step + half;
      const i = Math.floor(t);
      if (i + half >= avail) break;
      const ph = (t - i) * P, p0 = ph | 0, a = ph - p0;
      const r0 = p0 * T, r1 = r0 + T;
      const off = i - half + 1 - this.base + fifo.start;
      for (let c = 0; c < nc; c++) {
        const x = fifo.ch[c];
        let s0 = 0, s1 = 0;
        for (let k = 0; k < T; k++) { const v = x[off + k]; s0 += v * h[r0 + k]; s1 += v * h[r1 + k]; }
        out[c][m] = s0 + a * (s1 - s0);
      }
      n++;
      m++;
    }
    this.outCount = n;
    const first = Math.floor(n * step + half) - half + 1; // first tap the next output needs
    const drop = Math.min(first - this.base, fifo.length);
    if (drop > 0) { fifo.drop(drop); this.base += drop; }
    return m === est ? out : out.map(a => a.subarray(0, m));
  }
}

// ---------------------------------------------------------------------------------------------- WSOLA
// Waveform-similarity overlap-add. Frames of W samples, 50 % Hann overlap, output hop Hs, input hop Ha = Hs * stretch.
// Each frame is shifted by up to +-delta so it lines up with the natural continuation of the previous frame. The
// search uses a mono, decimated-by-D signal, then refines at full rate, so all channels share one offset.
class Wsola {
  constructor(sampleRate, channels, stretch, windowMs, searchMs) {
    const D = (this.D = sampleRate >= 32000 ? 4 : sampleRate >= 16000 ? 2 : 1);
    const Hs = (this.Hs = Math.max(8 * D, Math.round((sampleRate * windowMs) / 2000 / D) * D));
    this.W = 2 * Hs;
    this.delta = Math.round((sampleRate * searchMs) / 1000 / D) * D;
    this.stretch = stretch;
    this.Ha = Hs * stretch;
    this.nc = channels;
    this.win = new Float32Array(this.W);
    for (let i = 0; i < this.W; i++) this.win[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / this.W);
    this.tail = Array.from({ length: channels }, () => new Float32Array(Hs));
    this.fifo = new Fifo(channels);
    this.out = new Fifo(channels);
    this.base = 0;
    this.inTotal = 0;
    this.emitted = 0;
    this.k = 0;
    this.prev = 0;
    const M = Hs / D, nj = (2 * this.delta) / D + 1;
    this.tD = new Float64Array(M);
    this.rD = new Float64Array(nj + M);
    this.tF = new Float64Array(Hs);
    this.rF = new Float64Array(Hs + 2 * D);
  }
  push(chans) {
    this.fifo.push(chans);
    this.inTotal += framesOf(chans);
    while (this._frame());
    return this._emit(Math.floor(this.inTotal / this.stretch) - 1); // never pass the final length early
  }
  flush() {
    const target = Math.round(this.inTotal / this.stretch);
    this.fifo.zeros(Math.ceil(this.Ha) + this.delta + this.W + this.Hs + 16);
    while (this.emitted + this.out.length < target && this._frame());
    return this._emit(target);
  }
  _emit(limit) {
    const n = Math.max(0, Math.min(this.out.length, limit - this.emitted));
    this.emitted += n;
    return this.out.take(n);
  }
  _frame() {
    const { Hs, W, delta, fifo, win, nc } = this;
    const avail = this.base + fifo.length;
    let pos = 0;
    if (this.k === 0) {
      if (avail < W) return false;
    } else {
      const nominal = Math.round(this.k * this.Ha);
      if (nominal + delta + W > avail) return false;
      pos = this._search(Math.max(0, nominal - delta), nominal + delta, nominal, this.prev + Hs);
    }
    const off = pos - this.base + fifo.start;
    this.out.reserve(Hs);
    for (let c = 0; c < nc; c++) {
      const x = fifo.ch[c], t = this.tail[c], o = this.out.ch[c], e = this.out.end;
      if (this.k === 0) for (let i = 0; i < Hs; i++) o[e + i] = x[off + i]; // no fade-in on the very first frame
      else for (let i = 0; i < Hs; i++) o[e + i] = t[i] + x[off + i] * win[i];
      for (let i = 0; i < Hs; i++) t[i] = x[off + Hs + i] * win[Hs + i];
    }
    this.out.end += Hs;
    this.prev = pos;
    this.k++;
    const keep = Math.min(Math.round(this.k * this.Ha) - delta, pos + Hs); // earliest sample still needed
    if (keep > this.base) { fifo.drop(keep - this.base); this.base = keep; }
    return true;
  }
  // Best start in [lo, hi] for a frame whose first half should match the template at `tpl` (absolute indices).
  _search(lo, hi, nominal, tpl) {
    const { D, Hs, fifo, nc, tD, rD } = this;
    const M = Hs / D, o = fifo.start - this.base;
    const nj = Math.floor((hi - lo) / D) + 1, L = nj + M - 1;
    const decimate = (dst, from, len) => {
      for (let m = 0; m < len; m++) {
        let s = 0;
        for (let c = 0; c < nc; c++) { const x = fifo.ch[c], b = from + o + m * D; for (let d = 0; d < D; d++) s += x[b + d]; }
        dst[m] = s;
      }
    };
    decimate(tD, tpl, M);
    decimate(rD, lo, L);
    let e = 0;
    for (let m = 0; m < M; m++) e += rD[m] * rD[m];
    const eps = 1e-9;
    let best = Math.min(nj - 1, Math.max(0, Math.round((nominal - lo) / D))), bestScore = -Infinity;
    const scores = (j, energy) => { let s = 0; for (let m = 0; m < M; m++) s += tD[m] * rD[j + m]; return s / Math.sqrt(Math.max(energy, 0) + eps); };
    for (let j = 0; j < nj; j++) {
      if (j > 0) e += rD[j + M - 1] * rD[j + M - 1] - rD[j - 1] * rD[j - 1];
      const s = scores(j, e);
      if (s > bestScore || (s === bestScore && Math.abs(j * D + lo - nominal) < Math.abs(best * D + lo - nominal))) { bestScore = s; best = j; }
    }
    const c0 = lo + best * D;
    if (D === 1) return c0;
    // full-rate refinement around the coarse winner
    const a = Math.max(lo, c0 - D + 1), b = Math.min(hi, c0 + D - 1);
    const { tF, rF } = this;
    const mono = (dst, from, len) => {
      for (let i = 0; i < len; i++) { let s = 0; for (let c = 0; c < nc; c++) s += fifo.ch[c][from + o + i]; dst[i] = s; }
    };
    mono(tF, tpl, Hs);
    mono(rF, a, b - a + Hs);
    let bestPos = c0, bestS = -Infinity;
    for (let p = a; p <= b; p++) {
      let s = 0, en = 0;
      for (let i = 0, j = p - a; i < Hs; i++, j++) { const v = rF[j]; s += tF[i] * v; en += v * v; }
      s /= Math.sqrt(en + eps);
      if (s > bestS) { bestS = s; bestPos = p; }
    }
    return bestPos;
  }
}

// ---------------------------------------------------------------------------------------------- time stretcher
// tempo: output duration = input / tempo (0.25..4). pitch: frequency ratio (0.5..2) at unchanged duration, done as a
// WSOLA stretch by tempo / pitch followed by resampling by 1 / pitch. tempo 1 and pitch 1 pass audio through.
export class TimeStretcher {
  constructor({ sampleRate, channels, tempo = 1, pitch = 1, windowMs = 40, searchMs = 15 }) {
    if (!(tempo > 0) || !(pitch > 0)) throw new RangeError('TimeStretcher: tempo and pitch must be > 0');
    this.tempo = Math.min(4, Math.max(0.25, tempo));
    this.pitch = Math.min(2, Math.max(0.5, pitch));
    this.nc = channels;
    const stretch = this.tempo / this.pitch;
    this.ws = Math.abs(stretch - 1) > 1e-9 ? new Wsola(sampleRate, channels, stretch, windowMs, searchMs) : null;
    this.rs = this.pitch !== 1 ? new Resampler({ channels, ratio: 1 / this.pitch }) : null;
  }
  push(chans) {
    let out = this.ws ? this.ws.push(chans) : copyOf(chans);
    if (this.rs) out = this.rs.push(out);
    return out;
  }
  flush() {
    let out = this.ws ? this.ws.flush() : empty(this.nc);
    if (this.rs) out = concat(this.rs.push(out), this.rs.flush());
    return out;
  }
}

// ---------------------------------------------------------------------------------------------- loudness
// BS.1770-4 K-weighting coefficients for any sample rate (same derivation as libebur128).
function kWeighting(fs) {
  let K = Math.tan((Math.PI * 1681.974450955533) / fs);
  const Vh = Math.pow(10, 3.999843853973347 / 20), Vb = Math.pow(Vh, 0.4996667741545416), Q1 = 0.7071752369554196;
  let a0 = 1 + K / Q1 + K * K;
  const s1 = [(Vh + (Vb * K) / Q1 + K * K) / a0, (2 * (K * K - Vh)) / a0, (Vh - (Vb * K) / Q1 + K * K) / a0, (2 * (K * K - 1)) / a0, (1 - K / Q1 + K * K) / a0];
  K = Math.tan((Math.PI * 38.13547087602444) / fs);
  const Q2 = 0.5003270373238773;
  a0 = 1 + K / Q2 + K * K;
  const s2 = [1, -2, 1, (2 * (K * K - 1)) / a0, (1 - K / Q2 + K * K) / a0];
  return [s1, s2];
}

// Channel weights: 5.0 = L R C Ls Rs, 5.1 = L R C LFE Ls Rs, 7.1 = L R C LFE BL BR SL SR (LFE ignored).
function defaultWeights(nc) {
  if (nc === 5) return [1, 1, 1, 1.41, 1.41];
  if (nc >= 6) return Array.from({ length: nc }, (_, i) => (i === 3 ? 0 : i < 3 ? 1 : 1.41));
  return new Array(nc).fill(1);
}

const TP_TAPS = 32;
const TP_KERNEL = (() => { // 4x oversampling: phases 1..3 between the two middle samples of a 32-sample window
  const h = new Float64Array(3 * TP_TAPS);
  for (let p = 1; p <= 3; p++) for (let k = 0; k < TP_TAPS; k++) h[(p - 1) * TP_TAPS + k] = sincKernel(TP_TAPS / 2 - 1 + p / 4 - k, 1, TP_TAPS / 2, 8);
  return h;
})();
const TP_GAIN = (() => { let g = 1; for (let p = 0; p < 3; p++) { let s = 0; for (let k = 0; k < TP_TAPS; k++) s += Math.abs(TP_KERNEL[p * TP_TAPS + k]); g = Math.max(g, s); } return g; })();

class Grow { // growable Float64 list
  constructor() { this.a = new Float64Array(1024); this.n = 0; }
  add(v) { if (this.n === this.a.length) { const b = new Float64Array(this.n * 2); b.set(this.a); this.a = b; } this.a[this.n++] = v; }
  view() { return this.a.subarray(0, this.n); }
}

export class LoudnessMeter {
  constructor({ sampleRate, channels, weights }) {
    this.nc = channels;
    this.w = weights || defaultWeights(channels);
    [this.k1, this.k2] = kWeighting(sampleRate);
    this.state = new Float64Array(channels * 4);
    this.step = Math.round(sampleRate * 0.1); // 100 ms sub-blocks: 400 ms blocks with 75 % overlap
    this.pos = 0;
    this.acc = new Float64Array(channels);
    this.ring = new Float64Array(30);
    this.nsub = 0;
    this.blocks = new Grow();
    this.short = new Grow();
    this.samplePeak = 0;
    this.truePeak = 0;
    this.hist = Array.from({ length: channels }, () => new Float32Array(TP_TAPS));
    this.tpBuf = new Float32Array(8192 + TP_TAPS);
  }
  push(chans) {
    const n = framesOf(chans);
    let i = 0;
    while (i < n) {
      const take = Math.min(n - i, this.step - this.pos);
      for (let c = 0; c < this.nc; c++) this.acc[c] += this._filter(chans[c], c, i, i + take);
      this.pos += take;
      i += take;
      if (this.pos === this.step) this._subBlock();
    }
    for (let c = 0; c < this.nc; c++) this._peaks(chans[c], c, n);
  }
  _filter(x, c, from, to) {
    const [b0, b1, b2, a1, a2] = this.k1, [, , , c1, c2] = this.k2, st = this.state, o = c * 4;
    let s1 = st[o], s2 = st[o + 1], t1 = st[o + 2], t2 = st[o + 3], sum = 0;
    for (let i = from; i < to; i++) {
      const v = x[i];
      const y = b0 * v + s1;
      s1 = b1 * v - a1 * y + s2;
      s2 = b2 * v - a2 * y;
      const z = y + t1; // stage 2: b = [1, -2, 1]
      t1 = -2 * y - c1 * z + t2;
      t2 = y - c2 * z;
      sum += z * z;
    }
    st[o] = s1; st[o + 1] = s2; st[o + 2] = t1; st[o + 3] = t2;
    return sum;
  }
  _subBlock() {
    let e = 0;
    for (let c = 0; c < this.nc; c++) { e += this.w[c] * this.acc[c]; this.acc[c] = 0; }
    this.ring[this.nsub % 30] = e;
    this.nsub++;
    this.pos = 0;
    const sumLast = k => { let s = 0; for (let j = 1; j <= k; j++) s += this.ring[(this.nsub - j) % 30]; return s / (k * this.step); };
    if (this.nsub >= 4) { const z = sumLast(4); if (z > ABS_GATE) this.blocks.add(z); }
    if (this.nsub >= 30) this.short.add(sumLast(30));
  }
  _peaks(x, c, n) {
    if (this.tpBuf.length < n + TP_TAPS) this.tpBuf = new Float32Array(n + TP_TAPS);
    const buf = this.tpBuf, h = TP_KERNEL, hist = this.hist[c];
    buf.set(hist, 0);
    buf.set(x.subarray(0, n), TP_TAPS);
    let sp = this.samplePeak;
    for (let i = 0; i < n; i++) { const a = Math.abs(x[i]); if (a > sp) sp = a; }
    this.samplePeak = sp;
    let tp = Math.max(this.truePeak, sp);
    for (let b = 0; b < n; b += 64) { // skip stretches that cannot beat the current true peak
      const e = Math.min(n, b + 64);
      let m = 0;
      for (let i = b; i < e + TP_TAPS - 1 && i < n + TP_TAPS; i++) { const a = Math.abs(buf[i]); if (a > m) m = a; }
      if (m * TP_GAIN <= tp) continue;
      for (let i = b; i < e; i++) {
        for (let p = 0; p < 3 * TP_TAPS; p += TP_TAPS) {
          let s = 0;
          for (let k = 0; k < TP_TAPS; k++) s += buf[i + k] * h[p + k];
          if (s > tp) tp = s; else if (-s > tp) tp = -s;
        }
      }
    }
    this.truePeak = tp;
    hist.set(buf.subarray(n, n + TP_TAPS));
  }
  result() {
    const lufs = z => -0.691 + 10 * Math.log10(z);
    const gatedMean = (z, relDb) => {
      if (!z.length) return 0;
      let s = 0;
      for (const v of z) s += v;
      const rel = (s / z.length) * Math.pow(10, relDb / 10);
      let t = 0, k = 0;
      for (const v of z) if (v > rel) { t += v; k++; }
      return k ? t / k : 0;
    };
    const blocks = this.blocks.view();
    const zi = gatedMean(blocks, -10);
    let range = 0;
    const st = Array.from(this.short.view()).filter(v => v > ABS_GATE);
    if (st.length) {
      let s = 0;
      for (const v of st) s += v;
      const rel = (s / st.length) * 0.01; // -20 LU
      const l = st.filter(v => v > rel).map(lufs).sort((a, b) => a - b);
      if (l.length) range = l[Math.round((l.length - 1) * 0.95)] - l[Math.round((l.length - 1) * 0.1)];
    }
    return {
      integrated: zi > 0 ? lufs(zi) : -Infinity,
      truePeak: gainToDb(this.truePeak),
      samplePeak: gainToDb(this.samplePeak),
      range,
    };
  }
}
const ABS_GATE = Math.pow(10, (-70 + 0.691) / 10);

// ---------------------------------------------------------------------------------------------- gain
// Constant gain; with rampMs the gain rises from 0 to the target over that time (also when setDb changes it).
export class Gain {
  constructor({ channels, db = 0, rampMs = 0, sampleRate = 48000, inPlace = false }) {
    this.nc = channels;
    this.inPlace = inPlace;
    this.rampLen = Math.max(0, Math.round((rampMs * sampleRate) / 1000));
    this.target = dbToGain(db);
    this.cur = this.rampLen ? 0 : this.target;
    this.left = this.rampLen;
    this.inc = this.rampLen ? this.target / this.rampLen : 0;
  }
  setDb(db) {
    this.target = dbToGain(db);
    if (this.rampLen) { this.left = this.rampLen; this.inc = (this.target - this.cur) / this.rampLen; } else this.cur = this.target;
  }
  push(chans, opts) {
    const inPlace = opts && opts.inPlace !== undefined ? opts.inPlace : this.inPlace;
    const n = framesOf(chans);
    const out = inPlace ? chans : chans.map(c => new Float32Array(c.length));
    const r = Math.min(n, this.left);
    for (let c = 0; c < chans.length; c++) {
      const x = chans[c], y = out[c];
      let g = this.cur;
      for (let i = 0; i < r; i++) { g += this.inc; y[i] = x[i] * g; }
      const t = this.target;
      for (let i = r; i < n; i++) y[i] = x[i] * t;
    }
    this.left -= r;
    this.cur = this.left ? this.cur + this.inc * r : this.target;
    return out;
  }
}

// ---------------------------------------------------------------------------------------------- limiter
// Lookahead brick-wall limiter, linked across channels. Gain = moving average (over lookahead+1 samples) of a
// release-smoothed sliding minimum of the required gain, so it reaches its value exactly when the peak leaves the
// delay line and can never be above what the peak needs. A final clamp guards float rounding.
// Output stream = input stream, latency `lookahead` frames: push returns n - latency the first time, flush the rest.
export class Limiter {
  constructor({ sampleRate, channels, ceilingDb = -1, lookaheadMs = 5, releaseMs = 80 }) {
    this.nc = channels;
    this.ceil = dbToGain(ceilingDb);
    let cf = Math.fround(this.ceil);
    if (cf > this.ceil) cf = Math.fround(this.ceil * (1 - 1e-7));
    this.clip = cf;
    const L = (this.latency = Math.max(1, Math.round((lookaheadMs * sampleRate) / 1000)));
    const N = (this.N = L + 1);
    this.rel = 1 - Math.exp(-1 / Math.max(1, (releaseMs * sampleRate) / 1000));
    this.delay = Array.from({ length: channels }, () => new Float32Array(L));
    this.di = 0;
    this.qv = new Float64Array(N + 1); // monotonic deque (values, sample indices)
    this.qi = new Float64Array(N + 1);
    this.qh = 0;
    this.qn = 0;
    this.avg = new Float64Array(N).fill(1);
    this.ai = 0;
    this.sum = N;
    this.r = 1;
    this.count = 0;
    this.minGain = 1;
    this.limited = 0;
  }
  push(chans) { return this._run(chans, framesOf(chans)); }
  flush() { return this._run(Array.from({ length: this.nc }, () => new Float32Array(this.latency)), this.latency); }
  stats() { return { maxReductionDb: -gainToDb(this.minGain), samplesLimited: this.limited }; }
  _run(x, n) {
    const { nc, N, ceil, clip, delay, qv, qi, avg, rel } = this;
    const L = this.latency, cap = N + 1;
    const skip = Math.max(0, Math.min(n, L - this.count)); // outputs still owed to the initial silence
    const out = Array.from({ length: nc }, () => new Float32Array(n - skip));
    let { qh, qn, ai, sum, r, di, count, minGain, limited } = this;
    for (let i = 0; i < n; i++) {
      let peak = 0;
      for (let c = 0; c < nc; c++) { const a = Math.abs(x[c][i]); if (a > peak) peak = a; }
      const req = peak > ceil ? ceil / peak : 1;
      while (qn && qv[(qh + qn - 1) % cap] >= req) qn--;
      const tailPos = (qh + qn) % cap;
      qv[tailPos] = req;
      qi[tailPos] = count;
      qn++;
      while (qi[qh] <= count - N) { qh = (qh + 1) % cap; qn--; }
      const m = qv[qh];
      r = m < r ? m : r + (m - r) * rel;
      sum += r - avg[ai];
      avg[ai] = r;
      if (++ai === N) { ai = 0; sum = 0; for (let k = 0; k < N; k++) sum += avg[k]; } // refresh to stop drift
      const g = sum / N;
      const o = i - skip;
      for (let c = 0; c < nc; c++) {
        const d = delay[c];
        let y = d[di] * g;
        d[di] = x[c][i];
        if (y > clip) y = clip; else if (y < -clip) y = -clip;
        if (o >= 0) out[c][o] = y;
      }
      if (++di === L) di = 0;
      if (o >= 0 && g < 0.999999) { limited++; if (g < minGain) minGain = g; }
      count++;
    }
    Object.assign(this, { qh, qn, ai, sum, r, di, count, minGain, limited });
    return out;
  }
}

// ---------------------------------------------------------------------------------------------- fader
const CURVES = {
  linear: t => t,
  'equal-power': t => Math.sin((t * Math.PI) / 2),
  log: t => (t <= 0 ? 0 : (Math.pow(10, 3 * (t - 1)) - 0.001) / 0.999), // -60 dB to 0 dB, linear in dB
};

export class Fader {
  constructor({ sampleRate, channels, totalFrames, fadeIn = 0, fadeOut = 0, curve = 'log' }) {
    this.nc = channels;
    this.total = totalFrames;
    let fi = Math.round(fadeIn * sampleRate), fo = Math.round(fadeOut * sampleRate);
    if (fi + fo > totalFrames && fi + fo > 0) { const k = totalFrames / (fi + fo); fi = Math.floor(fi * k); fo = Math.floor(fo * k); }
    this.fi = fi;
    this.fo = fo;
    this.shape = CURVES[curve] || CURVES.log;
    this.pos = 0;
  }
  push(chans) {
    const n = framesOf(chans), { fi, fo, total, shape } = this, p0 = this.pos;
    const apply = (from, to, gainAt) => {
      for (let p = Math.max(from, p0); p < Math.min(to, p0 + n); p++) {
        const g = gainAt(p);
        for (const ch of chans) ch[p - p0] *= g;
      }
    };
    if (fi > 0) apply(0, fi, p => shape(p / fi));
    if (fo > 0) apply(total - fo, total, p => shape(Math.max(0, total - 1 - p) / fo));
    apply(total, Infinity, () => 0); // past the announced length
    this.pos += n;
    return chans;
  }
}

// ---------------------------------------------------------------------------------------------- MD5
const MD5_K = new Int32Array(64).map((_, i) => Math.floor(Math.abs(Math.sin(i + 1)) * 4294967296) | 0);
const MD5_S = [7, 12, 17, 22, 5, 9, 14, 20, 4, 11, 16, 23, 6, 10, 15, 21];

class Md5 {
  constructor() {
    this.h = new Int32Array([0x67452301, 0xefcdab89 | 0, 0x98badcfe | 0, 0x10325476]);
    this.buf = new Uint8Array(64);
    this.bl = 0;
    this.len = 0;
    this.w = new Int32Array(16);
  }
  update(b) {
    let i = 0;
    const n = b.length;
    this.len += n;
    if (this.bl) {
      while (i < n && this.bl < 64) this.buf[this.bl++] = b[i++];
      if (this.bl < 64) return;
      this._block(this.buf, 0);
      this.bl = 0;
    }
    for (; i + 64 <= n; i += 64) this._block(b, i);
    while (i < n) this.buf[this.bl++] = b[i++];
  }
  digest() {
    const bits = this.len * 8;
    const pad = new Uint8Array((this.bl < 56 ? 56 : 120) - this.bl + 8);
    pad[0] = 0x80;
    const lo = bits % 4294967296, hi = Math.floor(bits / 4294967296);
    for (let i = 0; i < 4; i++) { pad[pad.length - 8 + i] = (lo >>> (8 * i)) & 255; pad[pad.length - 4 + i] = (hi >>> (8 * i)) & 255; }
    this.update(pad);
    const out = new Uint8Array(16);
    for (let i = 0; i < 16; i++) out[i] = (this.h[i >> 2] >>> (8 * (i & 3))) & 255;
    return out;
  }
  _block(b, o) {
    const w = this.w, h = this.h;
    for (let j = 0; j < 16; j++, o += 4) w[j] = b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24);
    let a = h[0], bb = h[1], c = h[2], d = h[3];
    for (let i = 0; i < 64; i++) {
      let f, g;
      if (i < 16) { f = (bb & c) | (~bb & d); g = i; }
      else if (i < 32) { f = (d & bb) | (~d & c); g = (5 * i + 1) & 15; }
      else if (i < 48) { f = bb ^ c ^ d; g = (3 * i + 5) & 15; }
      else { f = c ^ (bb | ~d); g = (7 * i) & 15; }
      const t = d;
      d = c;
      c = bb;
      const x = (a + f + MD5_K[i] + w[g]) | 0, s = MD5_S[((i >> 4) << 2) | (i & 3)];
      bb = (bb + ((x << s) | (x >>> (32 - s)))) | 0;
      a = t;
    }
    h[0] = (h[0] + a) | 0; h[1] = (h[1] + bb) | 0; h[2] = (h[2] + c) | 0; h[3] = (h[3] + d) | 0;
  }
}

// ---------------------------------------------------------------------------------------------- FLAC bits and CRCs
const CRC8 = new Uint8Array(256), CRC16 = new Uint16Array(256);
for (let i = 0; i < 256; i++) {
  let c = i;
  for (let k = 0; k < 8; k++) c = c & 0x80 ? ((c << 1) ^ 0x07) & 0xff : (c << 1) & 0xff;
  CRC8[i] = c;
  let d = i << 8;
  for (let k = 0; k < 8; k++) d = d & 0x8000 ? ((d << 1) ^ 0x8005) & 0xffff : (d << 1) & 0xffff;
  CRC16[i] = d;
}
const crc8 = (b, from, to) => { let c = 0; for (let i = from; i < to; i++) c = CRC8[c ^ b[i]]; return c; };
const crc16 = (b, from, to) => { let c = 0; for (let i = from; i < to; i++) c = ((c << 8) & 0xffff) ^ CRC16[(c >> 8) ^ b[i]]; return c; };

class BitWriter {
  constructor(cap = 1 << 16) { this.buf = new Uint8Array(cap); this.pos = 0; this.acc = 0; this.nb = 0; }
  reset() { this.pos = 0; this.acc = 0; this.nb = 0; }
  ensure(bytes) {
    if (this.pos + bytes <= this.buf.length) return;
    const b = new Uint8Array(Math.max(this.buf.length * 2, this.pos + bytes));
    b.set(this.buf.subarray(0, this.pos));
    this.buf = b;
  }
  bits(v, n) { // n <= 24, v < 2^n
    this.acc = (this.acc << n) | v;
    this.nb += n;
    while (this.nb >= 8) { this.nb -= 8; this.buf[this.pos++] = (this.acc >>> this.nb) & 255; }
  }
  signed(v, n) {
    if (n <= 24) this.bits(v & ((1 << n) - 1), n);
    else { this.bits((v >> 16) & ((1 << (n - 16)) - 1), n - 16); this.bits(v & 0xffff, 16); }
  }
  rice(u, k) { // u >= 0, unary quotient then k low bits
    let q = u >>> k;
    const low = k ? u & ((1 << k) - 1) : 0;
    if (q + 1 + k <= 24) { this.bits((1 << k) | low, q + 1 + k); return; }
    while (q >= 24) { this.bits(0, 24); q -= 24; }
    this.bits(1, q + 1);
    if (k > 24) { this.bits(low >>> 16, k - 16); this.bits(low & 0xffff, 16); } else if (k) this.bits(low, k);
  }
  align() { if (this.nb) this.bits(0, 8 - this.nb); }
}

// ---------------------------------------------------------------------------------------------- FLAC encoder
const SR_CODES = { 88200: 1, 176400: 2, 192000: 3, 8000: 4, 16000: 5, 22050: 6, 24000: 7, 32000: 8, 44100: 9, 48000: 10, 96000: 11 };
const BS_CODES = { 192: 1, 576: 2, 1152: 3, 2304: 4, 4608: 5, 256: 8, 512: 9, 1024: 10, 2048: 11, 4096: 12, 8192: 13, 16384: 14, 32768: 15 };
const tukeyCache = new Map();

function tukey(n) { // Tukey(0.5) window
  let w = tukeyCache.get(n);
  if (w) return w;
  w = new Float64Array(n).fill(1);
  const np = Math.floor((0.5 / 2) * (n - 1));
  for (let i = 0; i <= np && np > 0; i++) { const v = 0.5 - 0.5 * Math.cos((Math.PI * i) / np); w[i] = v; w[n - 1 - i] = v; }
  tukeyCache.set(n, w);
  return w;
}

export class FlacEncoder {
  constructor({ sampleRate, channels, bitsPerSample = 16, blockSize = 4096, compression = 5, tags = null }) {
    if (!(channels >= 1 && channels <= 8)) throw new RangeError('FlacEncoder: 1 to 8 channels');
    if (bitsPerSample !== 16 && bitsPerSample !== 24) throw new RangeError('FlacEncoder: 16 or 24 bits');
    if (!(blockSize >= 16 && blockSize <= 65535)) throw new RangeError('FlacEncoder: blockSize 16..65535');
    if (!(sampleRate > 0 && sampleRate <= 655350)) throw new RangeError('FlacEncoder: bad sample rate');
    Object.assign(this, { sr: sampleRate, nc: channels, bps: bitsPerSample, bs: blockSize, tags });
    this.maxLpc = compression >= 8 ? 12 : compression >= 5 ? 8 : 0;
    this.maxPart = compression >= 3 ? 6 : 4;
    this.scale = Math.pow(2, bitsPerSample - 1);
    this.blk = Array.from({ length: channels }, () => new Int32Array(blockSize));
    this.fill = 0;
    this.frames = [];
    this.frameNo = 0;
    this.total = 0;
    this.minFrame = Infinity;
    this.maxFrame = 0;
    this.md5 = new Md5();
    this.md5buf = new Uint8Array(blockSize * channels * (bitsPerSample >> 3));
    this.bw = new BitWriter();
    this.side = new Int32Array(blockSize);
    this.mid = new Int32Array(blockSize);
    this.resA = Array.from({ length: Math.max(4, channels) }, () => new Int32Array(blockSize));
    this.resB = Array.from({ length: Math.max(4, channels) }, () => new Int32Array(blockSize));
    this.wx = new Float64Array(blockSize);
    this.srCode = SR_CODES[sampleRate] || (sampleRate % 1000 === 0 && sampleRate <= 255000 ? 12 : sampleRate <= 65535 ? 13 : sampleRate % 10 === 0 ? 14 : 0);
    this.bpsCode = bitsPerSample === 16 ? 4 : 6;
  }
  push(chans) {
    const n = framesOf(chans), { nc, bs, scale } = this, hi = scale - 1, lo = -scale;
    let i = 0;
    while (i < n) {
      const take = Math.min(n - i, bs - this.fill);
      for (let c = 0; c < nc; c++) {
        const x = chans[c], d = this.blk[c];
        for (let j = 0; j < take; j++) {
          let v = Math.round(x[i + j] * scale);
          if (!(v <= hi)) v = v > hi ? hi : 0; // NaN -> 0
          else if (v < lo) v = lo;
          d[this.fill + j] = v;
        }
      }
      this.fill += take;
      i += take;
      if (this.fill === bs) this._frame(bs);
    }
  }
  finish() {
    if (this.fill) this._frame(this.fill);
    return new Blob([this._header(), ...this.frames], { type: 'audio/flac' });
  }
  _header() {
    const w = new BitWriter(256), te = new TextEncoder();
    w.bits(0x664c61, 24); w.bits(0x43, 8); // "fLaC"
    w.bits(0, 1); w.bits(0, 7); w.bits(34, 24); // STREAMINFO
    w.bits(this.bs, 16); w.bits(this.bs, 16);
    w.bits(this.frames.length ? this.minFrame : 0, 24); w.bits(this.maxFrame, 24);
    w.bits(this.sr >>> 4, 16); w.bits(this.sr & 15, 4);
    w.bits(this.nc - 1, 3); w.bits(this.bps - 1, 5);
    w.bits(Math.floor(this.total / 16777216) & 0xfff, 12); w.bits(this.total % 16777216, 24);
    for (const b of this.md5.digest()) w.bits(b, 8);
    const entries = [te.encode('Ecom Swift tools')];
    for (const [k, v] of Object.entries(this.tags || {})) if (v != null && v !== '') entries.push(te.encode(`${k}=${v}`));
    const vcLen = 4 + entries[0].length + 4 + entries.slice(1).reduce((s, e) => s + 4 + e.length, 0);
    w.bits(0, 1); w.bits(4, 7); w.bits(vcLen, 24); // VORBIS_COMMENT, lengths little-endian
    const le32 = v => { for (let i = 0; i < 4; i++) w.bits((v >>> (8 * i)) & 255, 8); };
    const bytes = e => { w.ensure(e.length + 8); for (const b of e) w.bits(b, 8); };
    le32(entries[0].length); bytes(entries[0]); le32(entries.length - 1);
    for (const e of entries.slice(1)) { le32(e.length); bytes(e); }
    const pad = 2048;
    w.ensure(pad + 8);
    w.bits(1, 1); w.bits(1, 7); w.bits(pad, 24); // PADDING, last block
    for (let i = 0; i < pad; i++) w.bits(0, 8);
    return w.buf.slice(0, w.pos);
  }
  _md5(n) {
    const { nc, blk, md5buf } = this, B = this.bps >> 3;
    let p = 0;
    for (let i = 0; i < n; i++) {
      for (let c = 0; c < nc; c++) {
        const v = blk[c][i];
        md5buf[p++] = v & 255; md5buf[p++] = (v >> 8) & 255;
        if (B === 3) md5buf[p++] = (v >> 16) & 255;
      }
    }
    this.md5.update(md5buf.subarray(0, p));
  }
  _frame(n) {
    const { nc, bps, bw } = this;
    this._md5(n);
    let assign = nc - 1, subs;
    if (nc === 2) {
      const L = this.blk[0], R = this.blk[1], S = this.side, M = this.mid;
      for (let i = 0; i < n; i++) { S[i] = L[i] - R[i]; M[i] = (L[i] + R[i]) >> 1; }
      const l = this._analyse(L, n, bps, 0), r = this._analyse(R, n, bps, 1);
      const s = this._analyse(S, n, bps + 1, 2), m = this._analyse(M, n, bps, 3);
      const opts = [[1, l, r], [8, l, s], [9, s, r], [10, m, s]];
      let best = opts[0];
      for (const o of opts) if (o[1].bits + o[2].bits < best[1].bits + best[2].bits) best = o;
      assign = best[0];
      subs = [best[1], best[2]];
    } else {
      subs = this.blk.map((x, c) => this._analyse(x, n, bps, c));
    }
    bw.reset();
    bw.ensure(nc * Math.ceil((n * (bps + 3)) / 8) + 256);
    bw.bits(0x3ffe, 14); bw.bits(0, 1); bw.bits(0, 1); // sync, reserved, fixed block size
    const bsCode = n === this.bs && BS_CODES[n] ? BS_CODES[n] : n <= 256 ? 6 : 7;
    bw.bits(bsCode, 4); bw.bits(this.srCode, 4); bw.bits(assign, 4); bw.bits(this.bpsCode, 3); bw.bits(0, 1);
    this._utf8(this.frameNo);
    if (bsCode === 6) bw.bits(n - 1, 8); else if (bsCode === 7) bw.bits(n - 1, 16);
    if (this.srCode === 12) bw.bits(this.sr / 1000, 8);
    else if (this.srCode === 13) bw.bits(this.sr, 16);
    else if (this.srCode === 14) bw.bits(this.sr / 10, 16);
    bw.bits(crc8(bw.buf, 0, bw.pos), 8);
    for (const s of subs) this._writeSub(s);
    bw.align();
    const crc = crc16(bw.buf, 0, bw.pos);
    bw.bits(crc >> 8, 8); bw.bits(crc & 255, 8);
    this.frames.push(bw.buf.slice(0, bw.pos));
    this.minFrame = Math.min(this.minFrame, bw.pos);
    this.maxFrame = Math.max(this.maxFrame, bw.pos);
    this.frameNo++;
    this.total += n;
    this.fill = 0;
  }
  _utf8(v) {
    const bw = this.bw;
    if (v < 0x80) { bw.bits(v, 8); return; }
    let nb = 2;
    while (nb < 6 && v >= Math.pow(2, 5 * nb + 1)) nb++; // payload bits: 11, 16, 21, 26, 31
    bw.bits(((0xff << (8 - nb)) & 0xff) | Math.floor(v / Math.pow(2, 6 * (nb - 1))), 8);
    for (let i = nb - 2; i >= 0; i--) bw.bits(0x80 | (Math.floor(v / Math.pow(2, 6 * i)) & 63), 8);
  }
  // Pick the smallest subframe; returns a descriptor with its estimated size in bits.
  _analyse(x, n, bps, slot) {
    let constant = true;
    for (let i = 1; i < n; i++) if (x[i] !== x[0]) { constant = false; break; }
    if (constant) return { type: 0, bits: 8 + bps, x, n, bps };
    let best = { type: 1, bits: 8 + n * bps, x, n, bps };
    const maxF = Math.min(4, n - 1);
    // FIXED: choose order by sum of absolute residuals, then size it exactly
    const sums = [0, 0, 0, 0, 0];
    if (n > 4) {
      let l0 = x[3], l1 = x[3] - x[2], l2 = l1 - (x[2] - x[1]), l3 = l2 - (x[2] - x[1] - (x[1] - x[0]));
      for (let i = 4; i < n; i++) {
        const e0 = x[i], e1 = e0 - l0, e2 = e1 - l1, e3 = e2 - l2, e4 = e3 - l3;
        sums[0] += Math.abs(e0); sums[1] += Math.abs(e1); sums[2] += Math.abs(e2); sums[3] += Math.abs(e3); sums[4] += Math.abs(e4);
        l0 = e0; l1 = e1; l2 = e2; l3 = e3;
      }
    }
    let fo = 0;
    for (let o = 1; o <= maxF; o++) if (sums[o] < sums[fo]) fo = o;
    const ra = this.resA[slot];
    fixedResidual(x, n, fo, ra);
    const pa = this._partition(ra, n, fo);
    const fbits = 8 + fo * bps + pa.bits;
    if (fbits < best.bits) best = { type: 2, bits: fbits, x, n, bps, order: fo, res: ra, part: pa };
    if (this.maxLpc && n >= 64) {
      const l = this._lpc(x, n, bps, this.resB[slot]);
      if (l) {
        const pl = this._partition(l.res, n, l.order);
        const lbits = 8 + l.order * bps + 9 + l.order * l.prec + pl.bits;
        if (lbits < best.bits) best = { type: 3, bits: lbits, x, n, bps, ...l, part: pl };
      }
    }
    return best;
  }
  _lpc(x, n, bps, res) {
    const maxOrder = Math.min(this.maxLpc, (n >> 2) - 1);
    const w = tukey(n), wx = this.wx;
    let w2 = 0;
    for (let i = 0; i < n; i++) { wx[i] = x[i] * w[i]; w2 += w[i] * w[i]; }
    const r = new Float64Array(maxOrder + 1);
    for (let lag = 0; lag <= maxOrder; lag++) { let s = 0; for (let i = lag; i < n; i++) s += wx[i] * wx[i - lag]; r[lag] = s; }
    if (!(r[0] > 0)) return null;
    r[0] *= 1 + 1e-9; // tiny lag window for numerical safety
    // Levinson-Durbin: coefficient sets and prediction error for every order
    const a = new Float64Array(maxOrder), prev = new Float64Array(maxOrder), sets = [], errs = [];
    let err = r[0];
    for (let i = 0; i < maxOrder; i++) {
      let acc = r[i + 1];
      for (let j = 0; j < i; j++) acc -= a[j] * r[i - j];
      const k = acc / err;
      prev.set(a);
      for (let j = 0; j < i; j++) a[j] = prev[j] - k * prev[i - 1 - j];
      a[i] = k;
      err *= 1 - k * k;
      if (!(err > 0)) break;
      sets.push(a.slice(0, i + 1));
      errs.push(err);
    }
    if (!sets.length) return null;
    const prec = 15; // coefficient precision (bits); decoders use 64-bit sums when needed
    let order = 1, bestEst = Infinity;
    for (let p = 1; p <= sets.length; p++) {
      const v = errs[p - 1] / w2;
      const est = (n - p) * Math.max(1, 0.5 * Math.log2(Math.max(v, 1e-12)) + 1.5) + p * (prec + bps);
      if (est < bestEst) { bestEst = est; order = p; }
    }
    // quantise coefficients (libFLAC style, with error feedback)
    const lp = sets[order - 1];
    let cmax = 0;
    for (const c of lp) cmax = Math.max(cmax, Math.abs(c));
    if (!(cmax > 0)) return null;
    const e = Math.floor(Math.log2(cmax)) + 1;
    let shift = prec - 1 - e;
    if (shift < 0) return null;
    if (shift > 15) shift = 15;
    const qmax = (1 << (prec - 1)) - 1, qmin = -(1 << (prec - 1)), scale = Math.pow(2, shift);
    const q = new Int32Array(order);
    let fb = 0, nz = false;
    for (let i = 0; i < order; i++) {
      fb += lp[i] * scale;
      let v = Math.round(fb);
      v = v > qmax ? qmax : v < qmin ? qmin : v;
      q[i] = v;
      fb -= v;
      if (v) nz = true;
    }
    if (!nz) return null;
    // residual (exact in doubles), give up if it does not fit comfortably in 32 bits
    const inv = 1 / scale, lim = 1 << 30;
    for (let i = order; i < n; i++) {
      let s = 0;
      for (let j = 0; j < order; j++) s += q[j] * x[i - 1 - j];
      const d = x[i] - Math.floor(s * inv);
      if (d >= lim || d <= -lim) return null;
      res[i - order] = d;
    }
    return { order, coefs: q, prec, shift, res };
  }
  // Partitioned Rice: try partition orders, per-partition parameter or escape (raw bits).
  _partition(res, n, order) {
    let P = 0;
    while (P < this.maxPart && n % (1 << (P + 1)) === 0 && n >> (P + 1) > order) P++;
    const parts = 1 << P, ps = n >> P;
    const sum = new Float64Array(parts), mx = new Int32Array(parts), nz = new Uint8Array(parts);
    let idx = 0;
    for (let p = 0; p < parts; p++) {
      const cnt = ps - (p === 0 ? order : 0);
      let s = 0, m = 0, z = 0;
      for (let i = 0; i < cnt; i++, idx++) {
        const r = res[idx];
        if (r >= 0) { s += 2 * r; if (r > m) m = r; } else { s += -2 * r - 1; if (-r - 1 > m) m = -r - 1; }
        z |= r;
      }
      sum[p] = s; mx[p] = m; nz[p] = z !== 0 ? 1 : 0;
    }
    let best = null;
    for (let po = P; po >= 0; po--) {
      const np = 1 << po, merge = 1 << (P - po), size = n >> po;
      const params = new Int8Array(np), raw = new Uint8Array(np);
      let bits = 6, maxK = 0;
      for (let p = 0; p < np; p++) {
        let s = 0, m = 0, z = 0;
        for (let q = p * merge; q < (p + 1) * merge; q++) { s += sum[q]; if (mx[q] > m) m = mx[q]; z |= nz[q]; }
        const cnt = size - (p === 0 ? order : 0);
        const rb = z ? 32 - Math.clz32(m) + 1 : 0;
        const esc = 5 + cnt * rb;
        let k0 = cnt && s > cnt ? Math.floor(Math.log2(s / cnt)) : 0, bk = 0, bc = Infinity;
        for (let k = Math.max(0, k0 - 1); k <= Math.min(30, k0 + 1); k++) {
          const c = cnt * (k + 1) + Math.max(0, s / Math.pow(2, k) - (k ? cnt / 2 : 0));
          if (c < bc) { bc = c; bk = k; }
        }
        if (esc < bc) { params[p] = -1; raw[p] = rb; bits += esc; } else { params[p] = bk; bits += bc; if (bk > maxK) maxK = bk; }
      }
      const method = maxK > 14 ? 1 : 0;
      bits += np * (method ? 5 : 4);
      if (!best || bits < best.bits) best = { bits: Math.ceil(bits), porder: po, params, raw, method };
    }
    return best;
  }
  _writeSub(s) {
    const bw = this.bw, { x, n, bps } = s;
    bw.bits(0, 1);
    if (s.type === 0) { bw.bits(0, 6); bw.bits(0, 1); bw.signed(x[0], bps); return; }
    if (s.type === 1) { bw.bits(1, 6); bw.bits(0, 1); for (let i = 0; i < n; i++) bw.signed(x[i], bps); return; }
    bw.bits(s.type === 2 ? 8 | s.order : 32 | (s.order - 1), 6);
    bw.bits(0, 1);
    for (let i = 0; i < s.order; i++) bw.signed(x[i], bps);
    if (s.type === 3) {
      bw.bits(s.prec - 1, 4);
      bw.signed(s.shift, 5);
      for (let i = 0; i < s.order; i++) bw.signed(s.coefs[i], s.prec);
    }
    const { porder, params, raw, method } = s.part, res = s.res, pb = method ? 5 : 4, escCode = method ? 31 : 15;
    bw.bits(method, 2);
    bw.bits(porder, 4);
    const ps = n >> porder;
    let idx = 0;
    for (let p = 0; p < 1 << porder; p++) {
      const cnt = ps - (p === 0 ? s.order : 0), k = params[p];
      if (k < 0) {
        bw.bits(escCode, pb);
        bw.bits(raw[p], 5);
        if (raw[p]) for (let i = 0; i < cnt; i++) bw.signed(res[idx + i], raw[p]);
      } else {
        bw.bits(k, pb);
        for (let i = 0; i < cnt; i++) { const r = res[idx + i]; bw.rice(r >= 0 ? 2 * r : -2 * r - 1, k); }
      }
      idx += cnt;
    }
  }
}

function fixedResidual(x, n, order, res) {
  for (let i = order, j = 0; i < n; i++, j++) {
    switch (order) {
      case 0: res[j] = x[i]; break;
      case 1: res[j] = x[i] - x[i - 1]; break;
      case 2: res[j] = x[i] - 2 * x[i - 1] + x[i - 2]; break;
      case 3: res[j] = x[i] - 3 * x[i - 1] + 3 * x[i - 2] - x[i - 3]; break;
      default: res[j] = x[i] - 4 * x[i - 1] + 6 * x[i - 2] - 4 * x[i - 3] + x[i - 4];
    }
  }
}
