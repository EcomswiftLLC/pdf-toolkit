// Incremental hashes for text and files of any size. Self-contained so it can run in a Worker.
export function hashCore() {
  const K256 = new Uint32Array(64), H256 = new Uint32Array(8), K5hi = new Uint32Array(80), K5lo = new Uint32Array(80), H5 = [], H3 = [], T5 = new Int32Array(64);
  // round constants come from the primes, worked out exactly with BigInt
  (function init() {
    const root = (n, k, bits) => { let lo = 0n, hi = 1n << BigInt(bits + 10); const t = n << BigInt(bits * k); while (lo < hi) { const m = (lo + hi + 1n) >> 1n; if (m ** BigInt(k) <= t) lo = m; else hi = m - 1n; } return lo & ((1n << BigInt(bits)) - 1n); };
    const primes = []; for (let p = 2; primes.length < 80; p++) if (primes.every(q => p % q)) primes.push(p);
    primes.forEach((p, i) => { const c = root(BigInt(p), 3, 64); K5hi[i] = Number(c >> 32n); K5lo[i] = Number(c & 0xffffffffn); if (i < 64) K256[i] = K5hi[i]; if (i < 8) { const s = root(BigInt(p), 2, 64); H256[i] = Number(s >> 32n); H5.push(Number(s >> 32n) | 0, Number(s & 0xffffffffn) | 0); } if (i >= 8 && i < 16) { const s = root(BigInt(p), 2, 64); H3.push(Number(s >> 32n) | 0, Number(s & 0xffffffffn) | 0); } });
    for (let i = 0; i < 64; i++) T5[i] = Math.floor(Math.abs(Math.sin(i + 1)) * 4294967296) | 0;
  })();

  // block hash: fills blocks, pads with 0x80, zeros and the bit length
  function md(size, big, start, compress, digest) {
    return () => {
      let st = start(), buf = new Uint8Array(size), used = 0, total = 0;
      return {
        update(d) {
          total += d.length; let p = 0;
          if (used) { const n = Math.min(size - used, d.length); buf.set(d.subarray(0, n), used); used += n; p = n; if (used < size) return this; compress(st, buf, 0); used = 0; }
          for (; p + size <= d.length; p += size) compress(st, d, p);
          if (p < d.length) { buf.set(d.subarray(p), 0); used = d.length - p; } return this;
        },
        digest() {
          const lenBytes = size === 128 ? 16 : 8, pad = new Uint8Array(((used + 1 + lenBytes + size - 1) / size | 0) * size); pad.set(buf.subarray(0, used)); pad[used] = 0x80;
          const v = new DataView(pad.buffer), hi = Math.floor(total / 536870912), lo = (total << 3) >>> 0;
          if (big) { v.setUint32(pad.length - 8, hi); v.setUint32(pad.length - 4, lo); } else { v.setUint32(pad.length - 8, lo, true); v.setUint32(pad.length - 4, hi, true); }
          for (let p = 0; p < pad.length; p += size) compress(st, pad, p);
          return digest(st);
        },
      };
    };
  }
  const outBE = n => st => { const o = new Uint8Array(n), v = new DataView(new ArrayBuffer(n + 8)); for (let i = 0; i * 4 < n; i++) v.setUint32(i * 4, st[i]); o.set(new Uint8Array(v.buffer, 0, n)); return o; };
  const M = new Int32Array(16), S5 = [7, 12, 17, 22, 5, 9, 14, 20, 4, 11, 16, 23, 6, 10, 15, 21];
  const md5 = md(64, false, () => new Int32Array([0x67452301, 0xefcdab89, 0x98badcfe, 0x10325476]), (st, b, p) => {
    for (let i = 0; i < 16; i++, p += 4) M[i] = b[p] | b[p + 1] << 8 | b[p + 2] << 16 | b[p + 3] << 24;
    let a = st[0], c = st[2], d = st[3], x = st[1];
    for (let i = 0; i < 64; i++) {
      let f, g; if (i < 16) { f = (x & c) | (~x & d); g = i; } else if (i < 32) { f = (d & x) | (~d & c); g = (5 * i + 1) & 15; } else if (i < 48) { f = x ^ c ^ d; g = (3 * i + 5) & 15; } else { f = c ^ (x | ~d); g = (7 * i) & 15; }
      f = (f + a + T5[i] + M[g]) | 0; a = d; d = c; c = x; const r = S5[(i >> 4) * 4 + (i & 3)]; x = (x + (f << r | f >>> (32 - r))) | 0;
    }
    st[0] += a; st[1] += x; st[2] += c; st[3] += d;
  }, st => { const o = new Uint8Array(16), v = new DataView(o.buffer); st.forEach((x, i) => v.setInt32(i * 4, x, true)); return o; });
  const W = new Int32Array(80);
  const sha1 = md(64, true, () => new Int32Array([0x67452301, 0xefcdab89, 0x98badcfe, 0x10325476, 0xc3d2e1f0]), (st, b, p) => {
    for (let i = 0; i < 16; i++, p += 4) W[i] = b[p] << 24 | b[p + 1] << 16 | b[p + 2] << 8 | b[p + 3];
    for (let i = 16; i < 80; i++) { const t = W[i - 3] ^ W[i - 8] ^ W[i - 14] ^ W[i - 16]; W[i] = t << 1 | t >>> 31; }
    let a = st[0], x = st[1], c = st[2], d = st[3], e = st[4];
    for (let i = 0; i < 80; i++) { const f = i < 20 ? ((x & c) | (~x & d)) + 0x5a827999 : i < 40 ? (x ^ c ^ d) + 0x6ed9eba1 : i < 60 ? ((x & c) | (x & d) | (c & d)) + 0x8f1bbcdc : (x ^ c ^ d) + 0xca62c1d6; const t = ((a << 5 | a >>> 27) + f + e + W[i]) | 0; e = d; d = c; c = x << 30 | x >>> 2; x = a; a = t; }
    st[0] += a; st[1] += x; st[2] += c; st[3] += d; st[4] += e;
  }, outBE(20));
  const sha256 = md(64, true, () => new Int32Array(H256), (st, b, p) => {
    for (let i = 0; i < 16; i++, p += 4) W[i] = b[p] << 24 | b[p + 1] << 16 | b[p + 2] << 8 | b[p + 3];
    for (let i = 16; i < 64; i++) { const x = W[i - 15], y = W[i - 2]; W[i] = (W[i - 16] + W[i - 7] + ((x >>> 7 | x << 25) ^ (x >>> 18 | x << 14) ^ x >>> 3) + ((y >>> 17 | y << 15) ^ (y >>> 19 | y << 13) ^ y >>> 10)) | 0; }
    let a = st[0], x = st[1], c = st[2], d = st[3], e = st[4], f = st[5], g = st[6], h = st[7];
    for (let i = 0; i < 64; i++) {
      const t1 = (h + ((e >>> 6 | e << 26) ^ (e >>> 11 | e << 21) ^ (e >>> 25 | e << 7)) + ((e & f) ^ (~e & g)) + K256[i] + W[i]) | 0, t2 = (((a >>> 2 | a << 30) ^ (a >>> 13 | a << 19) ^ (a >>> 22 | a << 10)) + ((a & x) ^ (a & c) ^ (x & c))) | 0;
      h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = x; x = a; a = (t1 + t2) | 0;
    }
    st[0] += a; st[1] += x; st[2] += c; st[3] += d; st[4] += e; st[5] += f; st[6] += g; st[7] += h;
  }, outBE(32));
  const Wh = new Int32Array(80), Wl = new Int32Array(80);
  function comp512(st, b, p) {
    for (let i = 0; i < 16; i++, p += 8) { Wh[i] = b[p] << 24 | b[p + 1] << 16 | b[p + 2] << 8 | b[p + 3]; Wl[i] = b[p + 4] << 24 | b[p + 5] << 16 | b[p + 6] << 8 | b[p + 7]; }
    for (let i = 16; i < 80; i++) {
      const ah = Wh[i - 15], al = Wl[i - 15], bh = Wh[i - 2], bl = Wl[i - 2];
      const s0h = (ah >>> 1 | al << 31) ^ (ah >>> 8 | al << 24) ^ ah >>> 7, s0l = (al >>> 1 | ah << 31) ^ (al >>> 8 | ah << 24) ^ (al >>> 7 | ah << 25);
      const s1h = (bh >>> 19 | bl << 13) ^ (bl >>> 29 | bh << 3) ^ bh >>> 6, s1l = (bl >>> 19 | bh << 13) ^ (bh >>> 29 | bl << 3) ^ (bl >>> 6 | bh << 26);
      const lo = (Wl[i - 16] >>> 0) + (s0l >>> 0) + (Wl[i - 7] >>> 0) + (s1l >>> 0); Wl[i] = lo | 0; Wh[i] = (Wh[i - 16] + s0h + Wh[i - 7] + s1h + (lo / 4294967296 | 0)) | 0;
    }
    let ah = st[0], al = st[1], bh = st[2], bl = st[3], ch = st[4], cl = st[5], dh = st[6], dl = st[7], eh = st[8], el = st[9], fh = st[10], fl = st[11], gh = st[12], gl = st[13], hh = st[14], hl = st[15];
    for (let i = 0; i < 80; i++) {
      const S1h = (eh >>> 14 | el << 18) ^ (eh >>> 18 | el << 14) ^ (el >>> 9 | eh << 23), S1l = (el >>> 14 | eh << 18) ^ (el >>> 18 | eh << 14) ^ (eh >>> 9 | el << 23);
      const t1 = (hl >>> 0) + (S1l >>> 0) + (((el & fl) ^ (~el & gl)) >>> 0) + K5lo[i] + (Wl[i] >>> 0), t1h = (hh + S1h + ((eh & fh) ^ (~eh & gh)) + K5hi[i] + Wh[i] + (t1 / 4294967296 | 0)) | 0, t1l = t1 | 0;
      const S0h = (ah >>> 28 | al << 4) ^ (al >>> 2 | ah << 30) ^ (al >>> 7 | ah << 25), S0l = (al >>> 28 | ah << 4) ^ (ah >>> 2 | al << 30) ^ (ah >>> 7 | al << 25);
      const t2 = (S0l >>> 0) + (((al & bl) ^ (al & cl) ^ (bl & cl)) >>> 0), t2h = (S0h + ((ah & bh) ^ (ah & ch) ^ (bh & ch)) + (t2 / 4294967296 | 0)) | 0;
      hh = gh; hl = gl; gh = fh; gl = fl; fh = eh; fl = el; let s = (dl >>> 0) + (t1l >>> 0); el = s | 0; eh = (dh + t1h + (s / 4294967296 | 0)) | 0;
      dh = ch; dl = cl; ch = bh; cl = bl; bh = ah; bl = al; s = (t1l >>> 0) + ((t2 | 0) >>> 0); al = s | 0; ah = (t1h + t2h + (s / 4294967296 | 0)) | 0;
    }
    const n = [ah, al, bh, bl, ch, cl, dh, dl, eh, el, fh, fl, gh, gl, hh, hl];
    for (let i = 0; i < 16; i += 2) { const s = (st[i + 1] >>> 0) + (n[i + 1] >>> 0); st[i + 1] = s | 0; st[i] = (st[i] + n[i] + (s / 4294967296 | 0)) | 0; }
  }
  const sha512 = md(128, true, () => new Int32Array(H5), comp512, outBE(64));
  const sha384 = md(128, true, () => new Int32Array(H3), comp512, outBE(48));
  // SHA3-256 on 32-bit halves
  const RH = new Int32Array(24), RL = new Int32Array(24), ROT = [], PI = [];
  (function () { let r = 1; for (let i = 0; i < 24; i++) for (let j = 0; j < 7; j++) { if (r & 1) { const b = (1 << j) - 1; if (b < 32) RL[i] ^= 1 << b; else RH[i] ^= 1 << (b - 32); } r = r & 0x80 ? (r << 1) ^ 0x171 : r << 1; } let x = 1, y = 0; for (let t = 0; t < 24; t++) { PI.push(y * 5 + x); ROT.push(((t + 1) * (t + 2) / 2) % 64); const n = (2 * x + 3 * y) % 5; x = y; y = n; } })();
  function keccak(s) {
    const c = new Int32Array(10), t = new Int32Array(10);
    for (let r = 0; r < 24; r++) {
      for (let x = 0; x < 10; x++) c[x] = s[x] ^ s[x + 10] ^ s[x + 20] ^ s[x + 30] ^ s[x + 40];
      for (let x = 0; x < 5; x++) { const a = ((x + 4) % 5) * 2, b = ((x + 1) % 5) * 2, dl = c[a] ^ (c[b] << 1 | c[b + 1] >>> 31), dh = c[a + 1] ^ (c[b + 1] << 1 | c[b] >>> 31); for (let y = 0; y < 50; y += 10) { s[y + x * 2] ^= dl; s[y + x * 2 + 1] ^= dh; } }
      let pl = s[2], ph = s[3];
      // PI[i] is the lane being rotated; it lands on the next lane of the cycle
      for (let i = 0; i < 24; i++) { const to = PI[(i + 1) % 24] * 2, ql = s[to], qh = s[to + 1], n = ROT[i]; if (n < 32) { s[to] = pl << n | (n ? ph >>> (32 - n) : 0); s[to + 1] = ph << n | (n ? pl >>> (32 - n) : 0); } else if (n === 32) { s[to] = ph; s[to + 1] = pl; } else { const m = n - 32; s[to] = ph << m | pl >>> (32 - m); s[to + 1] = pl << m | ph >>> (32 - m); } pl = ql; ph = qh; }
      for (let y = 0; y < 50; y += 10) { for (let x = 0; x < 10; x++) t[x] = s[y + x]; for (let x = 0; x < 10; x++) s[y + x] = t[x] ^ (~t[(x + 2) % 10] & t[(x + 4) % 10]); }
      s[0] ^= RL[r]; s[1] ^= RH[r];
    }
  }
  const sha3 = () => {
    const s = new Int32Array(50), R = 136, buf = new Uint8Array(R); let used = 0;
    const absorb = (b, p) => { for (let i = 0; i < R / 4; i++, p += 4) s[i] ^= b[p] | b[p + 1] << 8 | b[p + 2] << 16 | b[p + 3] << 24; keccak(s); };
    return {
      update(d) { let p = 0; if (used) { const n = Math.min(R - used, d.length); buf.set(d.subarray(0, n), used); used += n; p = n; if (used < R) return this; absorb(buf, 0); used = 0; } for (; p + R <= d.length; p += R) absorb(d, p); if (p < d.length) { buf.set(d.subarray(p), 0); used = d.length - p; } return this; },
      digest() { buf.fill(0, used); buf[used] ^= 6; buf[R - 1] ^= 0x80; absorb(buf, 0); const o = new Uint8Array(32), v = new DataView(o.buffer); for (let i = 0; i < 8; i++) v.setInt32(i * 4, s[i], true); return o; },
    };
  };
  const CT = []; for (let k = 0; k < 8; k++) CT.push(new Int32Array(256)); for (let i = 0; i < 256; i++) { let c = i; for (let k = 0; k < 8; k++) c = c & 1 ? c >>> 1 ^ 0xedb88320 : c >>> 1; CT[0][i] = c; } for (let i = 0; i < 256; i++) for (let k = 1; k < 8; k++) CT[k][i] = CT[k - 1][i] >>> 8 ^ CT[0][CT[k - 1][i] & 255];
  const crc32 = () => { let c = -1; return {
    update(d) { let i = 0; const n = d.length - 7; for (; i < n; i += 8) { const a = c ^ (d[i] | d[i + 1] << 8 | d[i + 2] << 16 | d[i + 3] << 24); c = CT[7][a & 255] ^ CT[6][a >>> 8 & 255] ^ CT[5][a >>> 16 & 255] ^ CT[4][a >>> 24] ^ CT[3][d[i + 4]] ^ CT[2][d[i + 5]] ^ CT[1][d[i + 6]] ^ CT[0][d[i + 7]]; } for (; i < d.length; i++) c = c >>> 8 ^ CT[0][(c ^ d[i]) & 255]; return this; },
    digest() { const o = new Uint8Array(4); new DataView(o.buffer).setInt32(0, ~c); return o; } }; };
  const ALG = { crc32: [crc32, 0], md5: [md5, 64], sha1: [sha1, 64], sha256: [sha256, 64], sha384: [sha384, 128], sha512: [sha512, 128], 'sha3-256': [sha3, 136] };

  function make(name, key) {
    const [f, block] = ALG[name]; if (!key || !block) return f();
    let k = key.length > block ? f().update(key).digest() : key; const pad = new Uint8Array(block); pad.set(k);
    const inner = f().update(pad.map(x => x ^ 0x36)); return { update(d) { inner.update(d); return this; }, digest() { return f().update(pad.map(x => x ^ 0x5c)).update(inner.digest()).digest(); } };
  }
  const names = (algs, key) => algs.filter(a => !(key && !ALG[a][1]));
  function bytes(data, algs, key) { const o = {}; for (const a of names(algs, key)) o[a] = make(a, key).update(data).digest(); return o; }
  // streams a File in slices; progress(done, total)
  async function file(f, algs, key, progress) {
    const list = names(algs, key).map(a => [a, make(a, key)]), CH = 4 * 1024 * 1024; let last = 0;
    for (let p = 0; p < f.size; p += CH) {
      const b = new Uint8Array(await f.slice(p, Math.min(f.size, p + CH)).arrayBuffer()); if (b.length !== Math.min(CH, f.size - p)) throw new Error('short read');
      for (const [, m] of list) m.update(b); const now = Date.now(); if (progress && now - last > 80) { last = now; progress(p + b.length, f.size); }
    }
    const o = {}; for (const [a, m] of list) o[a] = m.digest(); return o;
  }
  return { bytes, file, make };
}
// ---- plain helpers used by the page (not by the Worker) ----
export const hex = b => { let s = ''; for (const x of b) s += (x < 16 ? '0' : '') + x.toString(16); return s; };
export const b64 = b => btoa(String.fromCharCode(...b));
// "expected" text -> [{ hash (lower hex), name }]. Reads a bare hash, "hash  file", "SHA256 (file) = hash", Base64, or a whole checksum file
export function readExpected(text) {
  const out = [];
  for (const raw of String(text || '').split(/\r?\n/)) {
    const l = raw.trim().replace(/^\\(?=[0-9a-f])/i, ''); if (!l || /^[#;]/.test(l)) continue; let m;
    if ((m = /^[\w/-]+ ?\((.+)\) ?= ?([0-9a-f]{8,128})$/i.exec(l))) out.push({ hash: m[2].toLowerCase(), name: m[1] });
    else if ((m = /^([0-9a-f]{8,128})(?:\s+\*?(.+))?$/i.exec(l)) && m[1].length % 2 === 0) out.push({ hash: m[1].toLowerCase(), name: m[2] || '' });
    else if (/^(?:[0-9a-f]{2}[\s:-]){3,}[0-9a-f]{2}$/i.test(l)) out.push({ hash: l.replace(/[^0-9a-f]/gi, '').toLowerCase(), name: '' });
    else if ((m = /^(?:sha(?:256|384|512)-)?([A-Za-z0-9+/_-]{6,88}={0,2})$/.exec(l))) { try { const b = atob(m[1].replace(/-/g, '+').replace(/_/g, '/')); if ([4, 16, 20, 32, 48, 64].includes(b.length)) out.push({ hash: hex(Uint8Array.from(b, c => c.charCodeAt(0))), name: '' }); else out.push({ bad: l }); } catch (e) { out.push({ bad: l }); } }
    else out.push({ bad: l });
  }
  return out;
}
