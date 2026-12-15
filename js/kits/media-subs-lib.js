// Subtitle Extractor engine (no DOM, no dependencies). Finds subtitle tracks in MKV/WebM/MP4/MOV files and in plain
// SRT/WebVTT/ASS files, and writes them back out as SRT, WebVTT, ASS or a plain transcript. Files are read in slices,
// so multi-GB videos never sit in memory at once. Everything runs locally; nothing is sent anywhere.

export const SUB_EXT = { srt: 'srt', vtt: 'vtt', ass: 'ass', txt: 'txt' };
export const SUB_MIME = { srt: 'application/x-subrip', vtt: 'text/vtt', ass: 'text/x-ssa', txt: 'text/plain' };

const CHUNK = 4 << 20;
const MSG_BAD = 'This file could not be read. It may be damaged or still downloading.';
const NOTE_ZLIB = 'This track is compressed in a way this browser cannot open.';
const NOTE_CRYPT = 'This track is encrypted, so its text cannot be read.';
const NOTE_FORMAT = 'Subtitles stored in this format cannot be read yet.';
const utf8 = new TextDecoder('utf-8');
const HAS_INFLATE = typeof DecompressionStream === 'function';

// ---------- small helpers ----------
function subsError(msg = MSG_BAD) { const e = new Error(msg); e.code = 'subs'; return e; }
function checkAbort(signal) {
  if (signal?.aborted) { const e = new Error('Cancelled.'); e.code = 'cancelled'; throw e; }
}
const u16 = (u, p) => (u[p] << 8) | u[p + 1];
const u32 = (u, p) => ((u[p] << 24) >>> 0) + ((u[p + 1] << 16) | (u[p + 2] << 8) | u[p + 3]);
const i32 = (u, p) => u32(u, p) | 0;
const u64 = (u, p) => u32(u, p) * 2 ** 32 + u32(u, p + 4);
const fourcc = (u, p) => String.fromCharCode(u[p], u[p + 1], u[p + 2], u[p + 3]);
const nl = s => s.replace(/\r\n?/g, '\n');

async function inflate(u) {
  const s = new Blob([u]).stream().pipeThrough(new DecompressionStream('deflate'));
  return new Uint8Array(await new Response(s).arrayBuffer());
}

// BOM-aware text decoding; falls back to windows-1252 when the bytes are not valid UTF-8.
function decodeText(u) {
  if (u[0] === 0xEF && u[1] === 0xBB && u[2] === 0xBF) return utf8.decode(u.subarray(3));
  if (u[0] === 0xFF && u[1] === 0xFE) return new TextDecoder('utf-16le').decode(u.subarray(2));
  if (u[0] === 0xFE && u[1] === 0xFF) return new TextDecoder('utf-16be').decode(u.subarray(2));
  try { return new TextDecoder('utf-8', { fatal: true }).decode(u); } catch { return new TextDecoder('windows-1252').decode(u); }
}

// Buffered reader over a Blob: keeps one window (~4 MB) of the file in memory.
class Reader {
  constructor(file, signal, onProgress) {
    Object.assign(this, { file, signal, onProgress, size: file.size, buf: new Uint8Array(0), start: 0, progScale: 1 });
  }
  get end() { return this.start + this.buf.length; }
  // Makes [pos, pos+n) available; returns false if the file ends first.
  async need(pos, n, chunk = CHUNK) {
    if (pos >= this.start && pos + n <= this.end) return true;
    if (pos >= this.size) return false;
    checkAbort(this.signal);
    const stop = Math.min(this.size, pos + Math.max(n, chunk));
    this.buf = new Uint8Array(await this.file.slice(pos, stop).arrayBuffer());
    this.start = pos;
    this.onProgress?.(Math.min(1, this.end / this.size) * this.progScale);
    return pos + n <= this.end;
  }
  view(pos, n) { return this.buf.subarray(pos - this.start, pos - this.start + n); }
  async bytes(pos, n, chunk) { return (await this.need(pos, n, chunk)) ? this.view(pos, n) : null; }
}

function mkTrack(o) {
  return { index: 0, id: 0, codec: '', kind: 'text', language: '', name: '', default: false, forced: false, cues: [], header: '', ...o };
}
const cleanLang = l => (!l || /^und/i.test(l) ? '' : l);

// Sorts cues, fills missing end times (next cue start, or +3 s) and drops empty ones.
function finishCues(cues) {
  cues = cues.filter(c => c && c.text && c.text.trim() && isFinite(c.start));
  cues.sort((a, b) => a.start - b.start || (a.order ?? 0) - (b.order ?? 0));
  for (let i = 0; i < cues.length; i++) {
    const c = cues[i];
    if (c.end == null || !(c.end > c.start)) {
      let j = i + 1;
      while (j < cues.length && cues[j].start <= c.start) j++;
      c.end = c.end == null && j < cues.length ? cues[j].start : c.start + 3;
    }
    delete c.order;
  }
  return cues;
}

// ---------- entry point ----------
export async function readSubtitleTracks(file, { signal, onProgress } = {}) {
  checkAbort(signal);
  const r = new Reader(file, signal, onProgress);
  const type = await sniff(r);
  let out;
  try {
    if (type === 'mkv' || type === 'webm') out = await readMatroska(r, type);
    else if (type === 'mp4' || type === 'mov') out = await readMp4(r, type);
    else if (type === 'srt' || type === 'vtt' || type === 'ass') out = await readTextFile(file, type);
    else out = { container: 'unknown', duration: 0, tracks: [] };
  } catch (e) {
    if (e.code === 'cancelled' || e.code === 'subs') throw e;
    throw subsError();
  }
  onProgress?.(1);
  return out;
}

async function sniff(r) {
  if (r.size < 4 || !(await r.need(0, Math.min(r.size, 64), 1 << 16))) return 'unknown';
  const u = r.view(0, Math.min(r.size, r.buf.length));
  if (u32(u, 0) === 0x1A45DFA3) {
    const h = ebmlHeader(u, 0, u.length);
    for (const c of h ? elems(u, h.d, Math.min(u.length, h.d + h.size)) : []) {
      if (c.id === 0x4282) return ebStr(u, c.d, c.e) === 'webm' ? 'webm' : 'mkv';
    }
    return 'mkv';
  }
  if (u.length >= 12) {
    const box = fourcc(u, 4);
    if (box === 'ftyp') return fourcc(u, 8) === 'qt  ' ? 'mov' : 'mp4';
    if (['moov', 'mdat', 'free', 'wide', 'skip', 'pnot'].includes(box)) return 'mov';
  }
  const utf16 = (u[0] === 0xFF && u[1] === 0xFE) || (u[0] === 0xFE && u[1] === 0xFF);
  if (!utf16 && u.subarray(0, 4096).includes(0)) return 'unknown';
  const t = new TextDecoder(utf16 ? (u[0] === 0xFF ? 'utf-16le' : 'utf-16be') : 'utf-8').decode(u).replace(/^﻿/, '').trimStart();
  if (/^WEBVTT(?=$|[\s])/.test(t)) return 'vtt';
  if (/^\[Script Info\]/i.test(t) || /^(;.*\r?\n\s*)*\[Script Info\]/i.test(t)) return 'ass';
  if (/^(\d+\s*\r?\n)?\s*\d+:\d{1,2}:\d{1,2}[,.:]\d{1,3}\s*-->\s*\d+:\d{1,2}:\d{1,2}[,.:]\d{1,3}/.test(t)) return 'srt';
  return 'unknown';
}

// ---------- Matroska / WebM ----------
const MKV = {
  EBML: 0x1A45DFA3, SEGMENT: 0x18538067, INFO: 0x1549A966, TRACKS: 0x1654AE6B, CLUSTER: 0x1F43B675,
  TIMESTAMP: 0xE7, SIMPLEBLOCK: 0xA3, BLOCKGROUP: 0xA0, BLOCK: 0xA1, BLOCKDURATION: 0x9B,
};
const MKV_CODECS = {
  'S_TEXT/UTF8': 'srt', 'S_TEXT/ASCII': 'srt', 'S_TEXT/ASS': 'ass', 'S_TEXT/SSA': 'ssa', 'S_ASS': 'ass', 'S_SSA': 'ssa',
  'S_TEXT/WEBVTT': 'webvtt', 'S_HDMV/PGS': 'pgs', 'S_VOBSUB': 'vobsub', 'S_DVBSUB': 'dvb', 'S_HDMV/TEXTST': 'textst',
  'S_TEXT/USF': 'usf', 'S_KATE': 'kate', 'S_ARIBSUB': 'arib',
};
const IMAGE_CODECS = new Set(['pgs', 'vobsub', 'dvb']);
const TEXT_CODECS = new Set(['srt', 'ass', 'ssa', 'webvtt']);

// EBML variable-size integers: IDs keep their marker bits, sizes drop them (all ones = unknown size, -1).
function vint(u, p, lim, keepMarker) {
  const b = u[p];
  if (!b || p >= lim) return null;
  const len = Math.clz32(b) - 23;
  if (len > 8 || p + len > lim) return null;
  let v = keepMarker ? b : b & (0xFF >> len), ones = v === (0xFF >> len);
  for (let i = 1; i < len; i++) { v = v * 256 + u[p + i]; if (u[p + i] !== 255) ones = false; }
  return { v: ones && !keepMarker ? -1 : v, len };
}
function ebmlHeader(u, p, lim) {
  const id = vint(u, p, lim, true);
  if (!id || id.len > 4) return null;
  const sz = vint(u, p + id.len, lim, false);
  if (!sz) return null;
  return { id: id.v, size: sz.v, d: p + id.len + sz.len };
}
function* elems(u, p, end) {
  while (p < end) {
    const h = ebmlHeader(u, p, end);
    if (!h) return;
    const e = h.size < 0 ? end : Math.min(end, h.d + h.size);
    yield { id: h.id, d: h.d, e };
    p = e;
  }
}
const ebUint = (u, d, e) => { let v = 0; for (let i = d; i < e; i++) v = v * 256 + u[i]; return v; };
const ebStr = (u, d, e) => utf8.decode(u.subarray(d, e)).replace(/\0+$/, '');
const ebFloat = (u, d, e) => (e - d === 4 || e - d === 8
  ? new DataView(u.buffer, u.byteOffset + d, e - d)[e - d === 4 ? 'getFloat32' : 'getFloat64'](0) : 0);

async function readHeaderAt(r, pos) {
  const n = Math.min(12, r.size - pos);
  if (n < 2 || !(await r.need(pos, n))) return null;
  const h = ebmlHeader(r.view(pos, n), 0, n);
  return h && { ...h, d: pos + h.d };
}

function parseTrackEntry(u, d, e) {
  const t = { number: 0, type: 0, codecId: '', priv: null, lang: 'eng', bcp: '', name: '', def: true, forced: false, enc: [] };
  for (const c of elems(u, d, e)) {
    switch (c.id) {
      case 0xD7: t.number = ebUint(u, c.d, c.e); break;
      case 0x83: t.type = ebUint(u, c.d, c.e); break;
      case 0x86: t.codecId = ebStr(u, c.d, c.e); break;
      case 0x63A2: t.priv = u.slice(c.d, c.e); break;
      case 0x22B59C: t.lang = ebStr(u, c.d, c.e); break;
      case 0x22B59D: t.bcp = ebStr(u, c.d, c.e); break;
      case 0x536E: t.name = ebStr(u, c.d, c.e); break;
      case 0x88: t.def = ebUint(u, c.d, c.e) !== 0; break;
      case 0x55AA: t.forced = ebUint(u, c.d, c.e) !== 0; break;
      case 0x6D80: // ContentEncodings > ContentEncoding
        for (const ce of elems(u, c.d, c.e)) {
          if (ce.id !== 0x6240) continue;
          const enc = { scope: 1, type: 0, algo: 0, settings: null };
          for (const x of elems(u, ce.d, ce.e)) {
            if (x.id === 0x5032) enc.scope = ebUint(u, x.d, x.e);
            else if (x.id === 0x5033) enc.type = ebUint(u, x.d, x.e);
            else if (x.id === 0x5035) enc.type = 1;
            else if (x.id === 0x5034) {
              for (const y of elems(u, x.d, x.e)) {
                if (y.id === 0x4254) enc.algo = ebUint(u, y.d, y.e);
                else if (y.id === 0x4255) enc.settings = u.slice(y.d, y.e);
              }
            }
          }
          t.enc.push(enc);
        }
        break;
    }
  }
  return t;
}

// Undoes header stripping / zlib for one frame; returns null when it cannot be decoded here.
async function decodeFrame(t, data) {
  for (const enc of t.enc.slice().reverse()) {
    if (!(enc.scope & 1)) continue;
    if (enc.type !== 0) return null;
    if (enc.algo === 3) {
      const s = enc.settings || new Uint8Array(0), out = new Uint8Array(s.length + data.length);
      out.set(s); out.set(data, s.length); data = out;
    } else if (enc.algo === 0) {
      if (!HAS_INFLATE) return null;
      data = await inflate(data);
    } else return null;
  }
  return data;
}

function unlace(u, p, flags) {
  const lacing = (flags >> 1) & 3;
  if (!lacing) return [u.subarray(p)];
  const n = u[p++] + 1, sizes = [];
  if (lacing === 1) { // Xiph
    for (let i = 0; i < n - 1; i++) { let s = 0, b; do { b = u[p++]; s += b; } while (b === 255); sizes.push(s); }
  } else if (lacing === 3) { // EBML
    let x = vint(u, p, u.length, false), s = x.v;
    p += x.len; sizes.push(s);
    for (let i = 1; i < n - 1; i++) {
      x = vint(u, p, u.length, false); p += x.len;
      s += x.v - (2 ** (7 * x.len - 1) - 1); sizes.push(s);
    }
  } else { // fixed
    for (let i = 0; i < n - 1; i++) sizes.push((u.length - p) / n);
  }
  const frames = [];
  for (const s of sizes) { frames.push(u.subarray(p, p + s)); p += s; }
  frames.push(u.subarray(p));
  return frames;
}

async function readMatroska(r, container) {
  const res = { container, duration: 0, tracks: [] };
  let h = await readHeaderAt(r, 0);
  if (!h || h.id !== MKV.EBML || h.size < 0) throw subsError();
  let pos = h.d + h.size;
  while ((h = await readHeaderAt(r, pos)) && h.id !== MKV.SEGMENT) {
    if (h.size < 0) break;
    pos = h.d + h.size;
  }
  if (!h || h.id !== MKV.SEGMENT) throw subsError();
  const segEnd = h.size < 0 ? r.size : Math.min(r.size, h.d + h.size);
  let scale = 1e6, dur = 0, clusterTs = 0, count = 0;
  const subs = new Map();
  pos = h.d;
  while (pos < segEnd) {
    if ((++count & 1023) === 0) checkAbort(r.signal);
    h = await readHeaderAt(r, pos);
    if (!h) break;
    const end = h.size < 0 ? -1 : h.d + h.size;
    if (h.id === MKV.CLUSTER) { pos = h.d; continue; } // walk cluster children in this same loop (works for unknown sizes)
    if (end < 0 || end > r.size) break; // truncated file or an unknown-size element we cannot skip: keep what we have
    if (h.id === MKV.TIMESTAMP) {
      clusterTs = ebUint(await r.bytes(h.d, h.size), 0, h.size);
    } else if (h.id === MKV.INFO) {
      const u = await r.bytes(h.d, h.size);
      for (const c of elems(u, 0, u.length)) {
        if (c.id === 0x2AD7B1) scale = ebUint(u, c.d, c.e) || 1e6;
        else if (c.id === 0x4489) dur = ebFloat(u, c.d, c.e);
      }
    } else if (h.id === MKV.TRACKS) {
      const u = await r.bytes(h.d, h.size);
      for (const c of elems(u, 0, u.length)) {
        if (c.id !== 0xAE) continue;
        const t = parseTrackEntry(u, c.d, c.e);
        if (t.type === 0x11 || (t.type === 0 && /^[SD]_/.test(t.codecId))) { t.raw = []; subs.set(t.number, t); }
      }
    } else if ((h.id === MKV.SIMPLEBLOCK || h.id === MKV.BLOCKGROUP) && subs.size) {
      const b = await readBlock(r, h, subs);
      if (b) b.t.raw.push({ ...b, ts: clusterTs });
    }
    pos = end;
  }
  res.duration = dur * scale / 1e9;
  let index = 0;
  for (const t of subs.values()) res.tracks.push(await buildMkvTrack(t, index++, scale));
  return res;
}

// Reads a SimpleBlock or BlockGroup only if it belongs to a subtitle track.
async function readBlock(r, h, subs) {
  let blockPos = h.d, blockSize = h.size, durTicks = null;
  if (h.id === MKV.BLOCKGROUP) {
    const first = await readHeaderAt(r, h.d);
    if (!first) return null;
    if (first.id === MKV.BLOCK) { blockPos = first.d; blockSize = first.size; } else if (h.size > 65536) return null;
  }
  const head = await r.bytes(blockPos, Math.min(blockSize, 8));
  const tn = head && vint(head, 0, head.length, false);
  const t = tn && subs.get(tn.v);
  if (!t) return null;
  if (h.id === MKV.BLOCKGROUP) {
    const g = (await r.bytes(h.d, h.size)).slice();
    let block = null;
    for (const c of elems(g, 0, g.length)) {
      if (c.id === MKV.BLOCK) block = g.subarray(c.d, c.e);
      else if (c.id === MKV.BLOCKDURATION) durTicks = ebUint(g, c.d, c.e);
    }
    return block && { t, block, durTicks };
  }
  return { t, block: (await r.bytes(h.d, h.size)).slice(), durTicks };
}

async function buildMkvTrack(t, index, scale) {
  const codec = MKV_CODECS[t.codecId] || (/^D_WEBVTT/.test(t.codecId) ? 'webvtt' : t.codecId.replace(/^S_(TEXT\/)?/, '').toLowerCase());
  const track = mkTrack({
    index, id: t.number, codec, kind: IMAGE_CODECS.has(codec) ? 'image' : 'text',
    language: cleanLang(t.bcp || t.lang), name: t.name, default: t.def, forced: t.forced,
  });
  if (track.kind === 'image') return track;
  if (!TEXT_CODECS.has(codec)) { track.note = NOTE_FORMAT; return track; }
  if (t.enc.some(e => e.type !== 0)) { track.note = NOTE_CRYPT; return track; }
  let priv = t.priv;
  if (priv && t.enc.some(e => e.scope & 2 && e.algo === 0)) priv = HAS_INFLATE ? await inflate(priv).catch(() => null) : null;
  if (priv) {
    const text = nl(decodeText(priv));
    track.header = codec === 'webvtt' ? text.trim() : text.split(/^\[Events\]/im)[0].trim();
  }
  const cues = [];
  let skipped = 0;
  for (const f of t.raw) {
    try {
      const b = f.block, tn = vint(b, 0, b.length, false);
      const rel = (u16(b, tn.len) << 16) >> 16, flags = b[tn.len + 2];
      const start = (f.ts + rel) * scale / 1e9;
      const end = f.durTicks != null ? start + f.durTicks * scale / 1e9 : null;
      for (const frame of unlace(b, tn.len + 3, flags)) {
        const data = await decodeFrame(t, frame);
        if (!data) { skipped++; continue; }
        const s = nl(decodeText(data));
        if (codec === 'ass' || codec === 'ssa') {
          const f9 = splitN(s, ',', 9);
          if (f9.length < 9) { cues.push({ start, end, text: s }); continue; }
          const ass = { layer: f9[1], style: f9[2], name: f9[3], marginL: f9[4], marginR: f9[5], marginV: f9[6], effect: f9[7], text: f9[8] };
          cues.push({ start, end, text: assToText(ass.text), ass, order: +f9[0] || 0 });
        } else if (codec === 'webvtt') cues.push({ start, end, text: vttToText(s) });
        else cues.push({ start, end, text: s.trim() });
      }
    } catch { skipped++; } // a bad cue is skipped, never fatal
  }
  if (skipped && t.enc.length) track.note = NOTE_ZLIB;
  track.cues = finishCues(cues);
  return track;
}

function splitN(s, sep, n) {
  const out = [];
  let p = 0;
  for (let i = 0; i < n - 1; i++) {
    const q = s.indexOf(sep, p);
    if (q < 0) break;
    out.push(s.slice(p, q)); p = q + 1;
  }
  out.push(s.slice(p));
  return out;
}

// ---------- MP4 / MOV ----------
const MP4_HANDLERS = new Set(['sbtl', 'text', 'subt', 'clcp', 'subp']);
const MP4_CODECS = { tx3g: 'tx3g', text: 'text', wvtt: 'wvtt', stpp: 'ttml', c608: 'cea608', c708: 'cea708', mp4s: 'vobsub' };
const MAC_LANGS = ['eng', 'fre', 'ger', 'ita', 'dut', 'swe', 'spa', 'dan', 'por', 'nor', 'heb', 'jpn', 'ara', 'fin', 'gre', 'ice', 'mlt', 'tur', 'hrv', 'chi', 'urd', 'hin', 'tha', 'kor'];

function* boxes(u, s, e) {
  while (s + 8 <= e) {
    let size = u32(u, s), hl = 8;
    if (size === 1) { size = u64(u, s + 8); hl = 16; } else if (size === 0) size = e - s;
    if (size < hl || s + size > e) return;
    yield { type: fourcc(u, s + 4), d: s + hl, e: s + size };
    s += size;
  }
}
const kid = (u, b, type) => { for (const c of boxes(u, b.d, b.e)) if (c.type === type) return c; return null; };
const kids = (u, b, type) => [...boxes(u, b.d, b.e)].filter(c => c.type === type);
const path = (u, b, ...types) => types.reduce((x, t) => x && kid(u, x, t), b);

async function readMp4(r, container) {
  const res = { container, duration: 0, tracks: [] };
  const pending = [];
  let pos = 0, moov = null;
  r.progScale = 0.5;
  while (pos + 8 <= r.size) {
    if (!(await r.need(pos, Math.min(16, r.size - pos), 1 << 16))) break;
    const b = r.view(pos, Math.min(16, r.size - pos));
    let size = u32(b, 0), hl = 8;
    if (size === 1) { size = b.length >= 16 ? u64(b, 8) : 0; hl = 16; } else if (size === 0) size = r.size - pos;
    if (size < hl) break;
    const type = fourcc(b, 4);
    if (type === 'moov' || type === 'moof') {
      const body = await r.bytes(pos, size, 1 << 16);
      if (!body) break;
      const box = { type, d: hl, e: size, u: body.slice(), pos };
      if (type === 'moov') { moov = parseMoov(box.u, box, res); pending.splice(0).forEach(m => addMoof(moov, m)); }
      else if (moov) addMoof(moov, box); else pending.push(box);
    }
    pos += size;
  }
  if (!moov) throw subsError();
  r.progScale = 1;
  const tracks = moov.tracks;
  const total = tracks.reduce((n, t) => n + t.samples.length, 0) || 1;
  let done = 0;
  for (const t of tracks) {
    if (t.decode) {
      const datas = await readSamples(r, t.samples, n => r.onProgress?.(0.5 + 0.5 * (done + n) / total));
      const cues = [];
      t.samples.forEach((s, i) => {
        if (!datas[i]) return;
        try { cues.push(...t.decode(datas[i], s.start, s.end)); } catch { /* skip a bad sample */ }
      });
      t.track.cues = finishCues(cues);
    }
    done += t.samples.length;
    res.tracks.push(t.track);
  }
  return res;
}

function parseMoov(u, moovBox, res) {
  const mvhd = kid(u, moovBox, 'mvhd');
  let movieTs = 1000;
  if (mvhd) {
    const v = u[mvhd.d];
    movieTs = u32(u, mvhd.d + (v ? 20 : 12)) || 1000;
    res.duration = (v ? u64(u, mvhd.d + 24) : u32(u, mvhd.d + 16)) / movieTs;
  }
  const trex = new Map();
  for (const x of kids(u, path(u, moovBox, 'mvex') || { d: 0, e: 0 }, 'trex')) {
    trex.set(u32(u, x.d + 4), { dur: u32(u, x.d + 12), size: u32(u, x.d + 16) });
  }
  const traks = kids(u, moovBox, 'trak'), chapters = new Set();
  for (const tk of traks) {
    const chap = path(u, tk, 'tref', 'chap');
    for (let p = chap?.d; chap && p + 4 <= chap.e; p += 4) chapters.add(u32(u, p));
  }
  const tracks = [], byId = new Map();
  for (const tk of traks) {
    const t = parseTrak(u, tk, movieTs);
    if (!t || chapters.has(t.track.id)) continue;
    t.track.index = tracks.length;
    t.defaults = trex.get(t.track.id) || { dur: 0, size: 0 };
    tracks.push(t); byId.set(t.track.id, t);
  }
  return { tracks, byId, trex };
}

function parseTrak(u, tk, movieTs) {
  const tkhd = kid(u, tk, 'tkhd'), mdhd = path(u, tk, 'mdia', 'mdhd'), hdlr = path(u, tk, 'mdia', 'hdlr');
  const stbl = path(u, tk, 'mdia', 'minf', 'stbl');
  if (!tkhd || !mdhd || !hdlr || !stbl) return null;
  const handler = fourcc(u, hdlr.d + 8);
  if (!MP4_HANDLERS.has(handler)) return null;
  const mv = u[mdhd.d], ts = u32(u, mdhd.d + (mv ? 20 : 12)) || 1000, lang = u16(u, mdhd.d + (mv ? 32 : 20));
  let language = lang >= 0x400
    ? String.fromCharCode(((lang >> 10) & 31) + 0x60, ((lang >> 5) & 31) + 0x60, (lang & 31) + 0x60)
    : MAC_LANGS[lang] || '';
  if (!/^[a-z]{3}$/.test(language)) language = ''; // 0x7FFF = unspecified
  const stsd = kid(u, stbl, 'stsd'), entry = stsd && [...boxes(u, stsd.d + 8, stsd.e)][0];
  const etype = entry ? fourcc(u, entry.d - 4) : '';
  const codec = handler === 'subp' ? 'vobsub' : MP4_CODECS[etype] || etype.trim() || handler;
  const track = mkTrack({
    id: u32(u, tkhd.d + (u[tkhd.d] ? 20 : 12)), codec, kind: codec === 'vobsub' ? 'image' : 'text',
    language: cleanLang(language), default: (u[tkhd.d + 3] & 1) === 1, name: trackName(u, tk),
  });
  if (entry && (etype === 'tx3g' || etype === 'text') && entry.e - entry.d >= 12) track.forced = (u32(u, entry.d + 8) & 0x80000000) !== 0;
  if (entry && etype === 'wvtt') {
    const cfg = kid(u, { d: entry.d + 8, e: entry.e }, 'vttC');
    if (cfg) track.header = nl(utf8.decode(u.subarray(cfg.d, cfg.e))).trim();
  }
  // Edit list: an empty first edit delays the track; a media_time skips into it.
  let shift = 0;
  const elst = path(u, tk, 'edts', 'elst');
  if (elst) {
    const v = u[elst.d], n = u32(u, elst.d + 4), w = v ? 20 : 12;
    for (let i = 0, p = elst.d + 8; i < n; i++, p += w) {
      const segDur = v ? u64(u, p) : u32(u, p), mt = v ? i32(u, p + 8) * 2 ** 32 + u32(u, p + 12) : i32(u, p + 4);
      if (mt === -1) shift += segDur / movieTs;
      else { shift -= mt / ts; break; }
    }
  }
  const t = { track, ts, shift, samples: [], nextDts: 0, decode: null };
  if (track.kind === 'image') return t;
  if (codec === 'tx3g' || codec === 'text') t.decode = (d, s, e) => [{ start: s, end: e, text: decodeTx3g(d) }];
  else if (codec === 'wvtt') t.decode = (d, s, e) => decodeWvtt(d).map(c => ({ start: s, end: e, ...c }));
  else if (codec === 'ttml') t.decode = (d, s, e) => decodeTtml(decodeText(d), s, e);
  else track.note = codec === 'cea608' || codec === 'cea708' ? 'Closed captions stored in this format cannot be read yet.' : NOTE_FORMAT;
  for (const s of sampleTable(u, stbl)) t.samples.push(toSample(t, s));
  return t;
}

function toSample(t, s) {
  const start = (s.dts + s.cto) / t.ts + t.shift;
  return { off: s.off, size: s.size, start, end: s.dur ? start + s.dur / t.ts : null };
}

function trackName(u, tk) {
  const udta = kid(u, tk, 'udta');
  if (!udta) return '';
  for (const b of boxes(u, udta.d, udta.e)) {
    if (b.type === '©nam' && b.e - b.d > 4) return utf8.decode(u.subarray(b.d + 4, b.d + 4 + u16(u, b.d))).trim();
    if (b.type === 'name') {
      const off = b.e - b.d >= 16 && fourcc(u, b.d + 4) === 'data' ? 16 : 0;
      return utf8.decode(u.subarray(b.d + off, b.e)).replace(/[\0-\x1f]/g, '').trim();
    }
  }
  return '';
}

function sampleTable(u, stbl) {
  const stts = kid(u, stbl, 'stts'), ctts = kid(u, stbl, 'ctts'), stsc = kid(u, stbl, 'stsc');
  const stsz = kid(u, stbl, 'stsz'), stz2 = kid(u, stbl, 'stz2'), stco = kid(u, stbl, 'stco'), co64 = kid(u, stbl, 'co64');
  if (!stts || !stsc || !(stsz || stz2) || !(stco || co64)) return [];
  const dts = [], dur = [];
  for (let i = 0, n = u32(u, stts.d + 4), p = stts.d + 8, t = 0; i < n; i++, p += 8) {
    for (let j = 0, c = u32(u, p), d = u32(u, p + 4); j < c && dts.length < 5e6; j++) { dts.push(t); dur.push(d); t += d; }
  }
  const cto = [];
  if (ctts) {
    for (let i = 0, n = u32(u, ctts.d + 4), p = ctts.d + 8; i < n; i++, p += 8) {
      for (let j = 0, c = u32(u, p), o = i32(u, p + 4); j < c && cto.length < dts.length; j++) cto.push(o);
    }
  }
  const sizes = [];
  if (stsz) {
    const fixed = u32(u, stsz.d + 4), n = u32(u, stsz.d + 8);
    for (let i = 0; i < n; i++) sizes.push(fixed || u32(u, stsz.d + 12 + i * 4));
  } else {
    const bits = u[stz2.d + 7], n = u32(u, stz2.d + 8), p = stz2.d + 12;
    for (let i = 0; i < n; i++) {
      sizes.push(bits === 16 ? u16(u, p + i * 2) : bits === 8 ? u[p + i] : (u[p + (i >> 1)] >> (i & 1 ? 0 : 4)) & 15);
    }
  }
  const chunks = [];
  if (stco) for (let i = 0, n = u32(u, stco.d + 4); i < n; i++) chunks.push(u32(u, stco.d + 8 + i * 4));
  else for (let i = 0, n = u32(u, co64.d + 4); i < n; i++) chunks.push(u64(u, co64.d + 8 + i * 8));
  const sc = [];
  for (let i = 0, n = u32(u, stsc.d + 4); i < n; i++) sc.push([u32(u, stsc.d + 8 + i * 12), u32(u, stsc.d + 12 + i * 12)]);
  const count = Math.min(sizes.length, dts.length), out = [];
  for (let c = 0, k = 0, idx = 0; c < chunks.length && idx < count; c++) {
    while (k + 1 < sc.length && sc[k + 1][0] <= c + 1) k++;
    let off = chunks[c];
    for (let j = 0; j < (sc[k]?.[1] || 0) && idx < count; j++, idx++) {
      out.push({ off, size: sizes[idx], dts: dts[idx], dur: dur[idx], cto: cto[idx] || 0 });
      off += sizes[idx];
    }
  }
  return out;
}

// Fragmented MP4: samples of our tracks from moof > traf > (tfhd, tfdt, trun).
function addMoof(moov, box) {
  const u = box.u;
  let prevEnd = box.pos, first = true;
  for (const traf of kids(u, box, 'traf')) {
    const tfhd = kid(u, traf, 'tfhd');
    if (!tfhd) continue;
    const fl = u32(u, tfhd.d) & 0xFFFFFF, tid = u32(u, tfhd.d + 4), t = moov.byId.get(tid);
    const def = t?.defaults || moov.trex.get(tid) || { dur: 0, size: 0 };
    let p = tfhd.d + 8, base = fl & 0x20000 || first ? box.pos : prevEnd;
    if (fl & 1) { base = u64(u, p); p += 8; }
    if (fl & 2) p += 4;
    const defDur = fl & 8 ? u32(u, p) : def.dur;
    if (fl & 8) p += 4;
    const defSize = fl & 0x10 ? u32(u, p) : def.size;
    const tfdt = kid(u, traf, 'tfdt');
    if (t && tfdt) t.nextDts = u[tfdt.d] ? u64(u, tfdt.d + 4) : u32(u, tfdt.d + 4);
    let dataEnd = base;
    for (const trun of kids(u, traf, 'trun')) {
      const tf = u32(u, trun.d) & 0xFFFFFF, n = u32(u, trun.d + 4);
      let q = trun.d + 8, off = dataEnd;
      if (tf & 1) { off = base + i32(u, q); q += 4; }
      if (tf & 4) q += 4;
      for (let i = 0; i < n; i++) {
        const dur = tf & 0x100 ? u32(u, q) : defDur; if (tf & 0x100) q += 4;
        const size = tf & 0x200 ? u32(u, q) : defSize; if (tf & 0x200) q += 4;
        if (tf & 0x400) q += 4;
        const cto = tf & 0x800 ? i32(u, q) : 0; if (tf & 0x800) q += 4;
        if (t) { t.samples.push(toSample(t, { off, size, dts: t.nextDts, dur, cto })); t.nextDts += dur; }
        off += size;
      }
      dataEnd = off;
    }
    prevEnd = dataEnd; first = false;
  }
}

// Reads sample bytes with as few slices as possible (neighbouring samples are read together).
async function readSamples(r, samples, progress) {
  const out = new Array(samples.length).fill(null);
  const order = samples.map((s, i) => i).filter(i => samples[i].size > 0 && samples[i].off + samples[i].size <= r.size);
  order.sort((a, b) => samples[a].off - samples[b].off);
  for (let i = 0; i < order.length;) {
    checkAbort(r.signal);
    const s0 = samples[order[i]];
    let j = i + 1, end = s0.off + s0.size;
    while (j < order.length) {
      const s = samples[order[j]];
      if (s.off < s0.off || s.off - end > 65536 || s.off + s.size - s0.off > CHUNK) break;
      end = Math.max(end, s.off + s.size); j++;
    }
    const buf = new Uint8Array(await r.file.slice(s0.off, end).arrayBuffer());
    for (let k = i; k < j; k++) { const s = samples[order[k]]; out[order[k]] = buf.subarray(s.off - s0.off, s.off - s0.off + s.size); }
    i = j;
    progress(i);
  }
  return out;
}

// 3GPP timed text: 16-bit length + text, then optional boxes ('styl' gives bold/italic/underline runs).
function decodeTx3g(u) {
  if (u.length < 2) return '';
  const n = u16(u, 0);
  if (!n) return '';
  const tb = u.subarray(2, 2 + n);
  let text = tb[0] === 0xFE && tb[1] === 0xFF ? new TextDecoder('utf-16be').decode(tb.subarray(2)) : utf8.decode(tb);
  const styles = [];
  for (const b of boxes(u, 2 + n, u.length)) {
    if (b.type !== 'styl') continue;
    for (let i = 0, c = u16(u, b.d); i < c && b.d + 2 + i * 12 + 12 <= b.e; i++) {
      const p = b.d + 2 + i * 12;
      styles.push([u16(u, p), u16(u, p + 2), u[p + 6]]);
    }
  }
  if (styles.length) {
    const ch = Array.from(text), open = Array(ch.length + 1).fill(''), close = Array(ch.length + 1).fill('');
    for (const [s, e, face] of styles) {
      const ee = Math.min(e, ch.length), tags = ['b', 'i', 'u'].filter((_, k) => face & (1 << k));
      if (s >= ee || !tags.length) continue;
      open[s] += tags.map(t => `<${t}>`).join('');
      close[ee] = tags.reverse().map(t => `</${t}>`).join('') + close[ee];
    }
    text = ch.map((c, i) => close[i] + open[i] + c).join('') + close[ch.length];
  }
  return nl(text).trim();
}

function decodeWvtt(u) {
  const cues = [];
  for (const b of boxes(u, 0, u.length)) {
    if (b.type !== 'vttc') continue;
    const c = { text: '', settings: '' };
    for (const x of boxes(u, b.d, b.e)) {
      if (x.type === 'payl') c.text = vttToText(nl(utf8.decode(u.subarray(x.d, x.e))));
      else if (x.type === 'sttg') c.settings = utf8.decode(u.subarray(x.d, x.e)).trim();
    }
    cues.push(c);
  }
  return cues;
}

// TTML (stpp): a small regex reader for <p begin end> paragraphs.
function decodeTtml(xml, t0, t1) {
  const tick = +(xml.match(/tickRate="(\d+)"/) || [])[1] || 1e7, fps = +(xml.match(/frameRate="(\d+)"/) || [])[1] || 30;
  const time = s => {
    if (!s) return null;
    let m = s.match(/^(\d+):(\d+):(\d+(?:\.\d+)?)(?::(\d+(?:\.\d+)?))?$/);
    if (m) return m[1] * 3600 + m[2] * 60 + +m[3] + (m[4] ? m[4] / fps : 0);
    m = s.match(/^([\d.]+)(h|ms|m|s|f|t)$/);
    return m ? m[1] * { h: 3600, m: 60, s: 1, ms: 0.001, f: 1 / fps, t: 1 / tick }[m[2]] : null;
  };
  const attr = (a, n) => (a.match(new RegExp(`\\b${n}="([^"]*)"`)) || [])[1];
  const cues = [];
  for (const m of xml.matchAll(/<(?:\w+:)?p\b([^>]*)>([\s\S]*?)<\/(?:\w+:)?p>/g)) {
    let b = time(attr(m[1], 'begin')), e = time(attr(m[1], 'end'));
    const d = time(attr(m[1], 'dur'));
    if (b == null) b = 0;
    if (e == null) e = d != null ? b + d : null;
    if (b < t0 - 0.5 && t1 != null && b + t0 <= t1 + 0.5) { b += t0; if (e != null) e += t0; } // offsets within the sample
    const text = unescapeXml(m[2].replace(/\s+/g, ' ').replace(/<(?:\w+:)?br\s*\/?>/g, '\n').replace(/<[^>]+>/g, ''));
    cues.push({ start: b, end: e, text: text.split('\n').map(l => l.trim()).join('\n').trim() });
  }
  return cues;
}

const unescapeXml = s => s.replace(/&(lt|gt|amp|quot|apos|nbsp|#\d+|#x[\da-f]+);/gi, (m, e) => {
  const k = e.toLowerCase();
  if (k[0] === '#') return String.fromCodePoint(k[1] === 'x' ? parseInt(k.slice(2), 16) : +k.slice(1));
  return { lt: '<', gt: '>', amp: '&', quot: '"', apos: "'", nbsp: ' ' }[k];
});

// ---------- plain subtitle files ----------
async function readTextFile(file, type) {
  if (file.size > 100 * 1024 * 1024) throw subsError('This subtitle file is too large to open.');
  const text = nl(decodeText(new Uint8Array(await file.arrayBuffer()))).replace(/^﻿/, '');
  let track;
  if (type === 'srt') track = mkTrack({ codec: 'srt', cues: parseSrt(text) });
  else if (type === 'vtt') track = mkTrack({ codec: 'webvtt', ...parseVtt(text) });
  else track = mkTrack(parseAss(text));
  track.id = 1; track.default = true;
  const last = track.cues[track.cues.length - 1];
  return { container: type, duration: last ? last.end : 0, tracks: [track] };
}

const SRT_TIME = /^\s*(\d+):(\d{1,2}):(\d{1,2})[,.:](\d{1,3})\s*-->\s*(\d+):(\d{1,2}):(\d{1,2})[,.:](\d{1,3})/;
function parseSrt(text) {
  const cues = [];
  let cur = null;
  const close = () => {
    if (!cur) return;
    const l = cur.lines;
    while (l.length && !l[l.length - 1].trim()) l.pop();
    if (l.length > 1 && /^\s*\d+\s*$/.test(l[l.length - 1]) && !l[l.length - 2].trim()) l.pop(); // next cue's number
    cues.push({ start: cur.start, end: cur.end, text: l.join('\n').trim() });
  };
  for (const line of text.split('\n')) {
    const m = line.match(SRT_TIME);
    if (m) {
      close();
      const t = (h, mi, s, f) => h * 3600 + mi * 60 + +s + +('0.' + f);
      cur = { start: t(m[1], m[2], m[3], m[4]), end: t(m[5], m[6], m[7], m[8]), lines: [] };
    } else if (cur) cur.lines.push(line);
  }
  close();
  return finishCues(cues.map(c => ({ ...c, text: c.text.split('\n').filter(l => l.trim()).join('\n') })));
}

const vttTime = s => s.split(':').reduce((a, x) => a * 60 + +x, 0);
function parseVtt(text) {
  const blocks = text.split(/\n[ \t]*\n/), header = [blocks.shift().trim()], cues = [];
  for (const block of blocks) {
    const b = block.replace(/^\n+/, '');
    if (/^(STYLE|REGION)\b/.test(b)) { header.push(b.trim()); continue; }
    if (/^NOTE\b/.test(b)) continue;
    const lines = b.split('\n'), i = lines.findIndex(l => l.includes('-->'));
    if (i < 0 || i > 1) continue;
    const m = lines[i].match(/^\s*((?:\d+:)?\d{1,2}:\d{1,2}\.\d{1,3})\s*-->\s*((?:\d+:)?\d{1,2}:\d{1,2}\.\d{1,3})(.*)$/);
    if (!m) continue;
    cues.push({ start: vttTime(m[1]), end: vttTime(m[2]), text: vttToText(lines.slice(i + 1).join('\n')), settings: m[3].trim() });
  }
  return { header: header.join('\n\n'), cues: finishCues(cues) };
}

const assTime = s => { const m = String(s).match(/(\d+):(\d+):(\d+(?:\.\d+)?)/); return m ? m[1] * 3600 + m[2] * 60 + +m[3] : NaN; };
function parseAss(text) {
  const head = [], cues = [];
  let section = '', fmt = ['layer', 'start', 'end', 'style', 'name', 'marginl', 'marginr', 'marginv', 'effect', 'text'];
  for (const line of text.split('\n')) {
    const sec = line.match(/^\s*\[([^\]]+)\]\s*$/);
    if (sec) section = sec[1].toLowerCase();
    if (section !== 'events') { head.push(line); continue; }
    const m = line.match(/^(Format|Dialogue):\s*(.*)$/i);
    if (!m) continue;
    if (/^format$/i.test(m[1])) { fmt = m[2].split(',').map(s => s.trim().toLowerCase()); continue; }
    const f = splitN(m[2], ',', fmt.length), o = {};
    fmt.forEach((k, i) => { o[k] = f[i] ?? ''; });
    const ass = {
      layer: o.layer ?? o.marked ?? '0', style: o.style ?? 'Default', name: o.name ?? '', marginL: o.marginl ?? '0',
      marginR: o.marginr ?? '0', marginV: o.marginv ?? '0', effect: o.effect ?? '', text: o.text ?? '',
    };
    cues.push({ start: assTime(o.start), end: assTime(o.end), text: assToText(ass.text), ass });
  }
  const header = head.join('\n').trim();
  const ssa = /\[V4 Styles\]/i.test(header) || /^ScriptType:\s*v4\.00\s*$/im.test(header);
  return { codec: ssa ? 'ssa' : 'ass', header, cues: finishCues(cues) };
}

// ---------- text conversions ----------
// ASS override text -> simple tagged text: {\i1}..{\i0} -> <i>..</i>, \N -> line break; other blocks and drawings dropped.
function assToText(s) {
  const open = { i: false, b: false, u: false };
  let out = '', drawing = false, p = 0;
  const closeAll = () => ['u', 'b', 'i'].map(t => (open[t] ? ((open[t] = false), `</${t}>`) : '')).join('');
  s = s.replace(/\\[Nn]/g, '\n').replace(/\\h/g, ' ');
  for (const m of s.matchAll(/\{([^}]*)\}/g)) {
    if (!drawing) out += s.slice(p, m.index);
    p = m.index + m[0].length;
    for (const o of m[1].matchAll(/\\(i|b|u|p|r)(\d*)(?![a-z])/g)) {
      const [, tag, num] = o;
      if (tag === 'p') drawing = +num > 0;
      else if (tag === 'r') out += closeAll();
      else if (num !== '') {
        const on = +num > 0;
        if (on !== open[tag]) { out += on ? `<${tag}>` : `</${tag}>`; open[tag] = on; }
      }
    }
  }
  if (!drawing) out += s.slice(p);
  return (out + closeAll()).replace(/<(i|b|u)><\/\1>/g, '');
}

// WebVTT cue text -> simple tagged text (keeps <i>/<b>/<u>, drops voice/class/timestamp tags, decodes entities).
const vttToText = s => unescapeXml(s.replace(/<(\/?)([a-z]+|\d[\d:.]*)(?:[.\s][^>]*)?>/gi,
  (m, sl, tag) => (/^[ibu]$/i.test(tag) ? `<${sl}${tag.toLowerCase()}>` : ''))).trim();

// Hearing-impaired (SDH) notes: [music], (laughs), ♪ lyrics ♪ and SPEAKER: labels at the start of a line.
export function removeSdh(line) {
  let t = line.replace(/\[[^\]]*\]/g, '').replace(/\([^)]*\)/g, '').replace(/♪[^♪]*♪/g, '').replace(/[♪♫#]+/g, '');
  t = t.replace(/^(\s*(?:<[ibu]>)?\s*-?\s*)[A-Z][A-Z0-9 .'&-]{0,30}:\s*/, '$1');
  t = t.replace(/\s{2,}/g, ' ').replace(/\s+([,.!?…])/g, '$1').trim();
  return /^(?:<\/?[ibu]>|[-–—\s.,…])*$/i.test(t) ? '' : t;
}
// SHOUTED CAPS LINES become sentence case; lines with any lower-case letters are left alone.
export function fixCaps(line) {
  const plain = line.replace(/<[^>]*>/g, '');
  if (!/[A-Z]{2}/.test(plain) || /[a-z]/.test(plain)) return line;
  return line.replace(/(<[^>]*>)|([^<]+)/g, (m, tag, txt) => tag || txt.toLowerCase())
    .replace(/(^|[.!?…]\s+|^-\s*|^<[ibu]>\s*)([a-z])/g, (m, a, b) => a + b.toUpperCase())
    .replace(/\bi\b/g, 'I').replace(/\bi'(m|ll|ve|d)\b/g, "I'$1");
}
function cleanText(text, strip, merge, sdh = false, caps = false) {
  let t = assToText(text || '');
  if (strip) t = t.replace(/<\/?[a-z][^>]*>/gi, '');
  let lines = t.split('\n').map(l => l.trim());
  if (sdh) lines = lines.map(removeSdh);
  if (caps) lines = lines.map(fixCaps);
  lines = lines.filter(Boolean);
  return merge ? lines.join(' ').replace(/\s+/g, ' ') : lines.join('\n');
}

const pad = (n, w = 2) => String(n).padStart(w, '0');
function clock(t, msDigits) {
  const unit = msDigits === 3 ? 1000 : 100, total = Math.round(t * unit);
  const f = total % unit, s = Math.floor(total / unit);
  return { h: Math.floor(s / 3600), m: pad(Math.floor(s / 60) % 60), s: pad(s % 60), f: pad(f, msDigits) };
}
const msTime = (t, sep) => { const c = clock(t, 3); return `${pad(c.h)}:${c.m}:${c.s}${sep}${c.f}`; };
const assTimeOut = t => { const c = clock(t, 2); return `${c.h}:${c.m}:${c.s}.${c.f}`; };

function vttEscape(text) {
  const t = text.replace(/<(\/?)([a-z]+)\b[^>]*>/gi, (m, sl, tag) => (/^[ibu]$/i.test(tag) ? `<${sl}${tag.toLowerCase()}>` : ''));
  return t.split(/(<\/?[ibu]>)/).map((x, i) => (i % 2 ? x : x.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'))).join('');
}

function textToAss(text) {
  return text.replace(/<(\/?)([ibu])>/gi, (m, sl, t) => `{\\${t.toLowerCase()}${sl ? 0 : 1}}`)
    .replace(/<\/?[a-z][^>]*>/gi, '').replace(/\n/g, '\\N');
}

const ASS_DEFAULT_HEADER = [
  '[Script Info]', 'ScriptType: v4.00+', 'PlayResX: 1920', 'PlayResY: 1080', 'WrapStyle: 0', 'ScaledBorderAndShadow: yes', '',
  '[V4+ Styles]',
  'Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding',
  'Style: Default,Arial,72,&H00FFFFFF,&H000000FF,&H00000000,&H80000000,0,0,0,0,100,100,0,0,1,3,0,2,60,60,50,1',
].join('\n');

// ---------- writer ----------
export function formatSubtitles(track, format, opts = {}) {
  const { shift = 0, stripTags = false, mergeLines = false, timeScale = 1, timestamps = false, sdh = false, caps = false } = opts;
  const cues = [];
  for (const c of track?.cues || []) {
    let start = c.start * timeScale + shift, end = (c.end ?? c.start + 3) * timeScale + shift;
    if (!(end > 0) || !isFinite(start)) continue;
    start = Math.max(0, start);
    const text = cleanText(c.text, stripTags, mergeLines, sdh, caps);
    if (!text) continue;
    cues.push({ start, end: Math.max(end, start + 0.01), text, ass: c.ass, settings: c.settings });
  }
  cues.sort((a, b) => a.start - b.start);

  if (format === 'srt') {
    return cues.map((c, i) => `${i + 1}\r\n${msTime(c.start, ',')} --> ${msTime(c.end, ',')}\r\n${c.text.replace(/\n/g, '\r\n')}\r\n`).join('\r\n');
  }
  if (format === 'vtt') {
    // STYLE/REGION blocks are left out on purpose: many players and older tools stop reading at them.
    const set = c => (c.settings || '').replace(/(^|\s)region:\S+/g, '').trim();
    return 'WEBVTT\n\n' + cues.map(c => `${msTime(c.start, '.')} --> ${msTime(c.end, '.')}${set(c) ? ' ' + set(c) : ''}\n${vttEscape(c.text)}\n`).join('\n');
  }
  if (format === 'ass') {
    const own = (track.codec === 'ass' || track.codec === 'ssa') && /\[V4\+? Styles\]/i.test(track.header || '');
    const header = own ? track.header.split(/^\[Events\]/im)[0].trim() : ASS_DEFAULT_HEADER;
    const first = /\[V4 Styles\]/i.test(header) ? 'Marked' : 'Layer';
    const lines = cues.map(c => {
      let f;
      if (own && c.ass && !sdh && !caps) {
        let t = c.ass.text;
        if (stripTags) t = t.replace(/\{[^}]*\}/g, '');
        if (mergeLines) t = t.replace(/\s*\\[Nn]\s*/g, ' ');
        const a = c.ass;
        f = [a.layer, assTimeOut(c.start), assTimeOut(c.end), a.style, a.name, a.marginL, a.marginR, a.marginV, a.effect, t];
      } else {
        f = ['0', assTimeOut(c.start), assTimeOut(c.end), 'Default', '', '0', '0', '0', '', textToAss(c.text)];
      }
      return 'Dialogue: ' + f.join(',');
    });
    return [header, '', '[Events]', `Format: ${first}, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text`, ...lines, ''].join('\n');
  }
  if (format === 'txt') {
    const out = [];
    let prev = null;
    for (const c of cues) {
      const line = cleanText(c.text, true, true, sdh, caps);
      if (!line || line === prev) continue;
      prev = line;
      const s = Math.floor(c.start);
      out.push(timestamps ? `[${pad(Math.floor(s / 60))}:${pad(s % 60)}] ${line}` : line);
    }
    return out.join('\n') + (out.length ? '\n' : '');
  }
  throw subsError('This subtitle format is not supported.');
}

// ---------- labels ----------
const LANGS = {
  eng: 'English', en: 'English', spa: 'Spanish', es: 'Spanish', fre: 'French', fra: 'French', fr: 'French',
  ger: 'German', deu: 'German', de: 'German', ita: 'Italian', it: 'Italian', por: 'Portuguese', pt: 'Portuguese',
  rus: 'Russian', ru: 'Russian', jpn: 'Japanese', ja: 'Japanese', kor: 'Korean', ko: 'Korean', chi: 'Chinese',
  zho: 'Chinese', zh: 'Chinese', ara: 'Arabic', ar: 'Arabic', hin: 'Hindi', hi: 'Hindi', urd: 'Urdu', ur: 'Urdu',
  tur: 'Turkish', tr: 'Turkish', nld: 'Dutch', dut: 'Dutch', nl: 'Dutch', pol: 'Polish', pl: 'Polish',
  swe: 'Swedish', sv: 'Swedish', und: '',
};
const CODEC_NAMES = {
  srt: 'SRT', ass: 'ASS', ssa: 'SSA', webvtt: 'WebVTT', wvtt: 'WebVTT', tx3g: 'MP4 text', text: 'QuickTime text',
  ttml: 'TTML', pgs: 'PGS', vobsub: 'VobSub', dvb: 'DVB', cea608: 'CEA-608', cea708: 'CEA-708',
};

export function describeTrack(track) {
  const code = String(track.language || '').toLowerCase(), base = code.split(/[-_]/)[0];
  let label = base in LANGS ? LANGS[base] : code.toUpperCase();
  if (!label) label = `Track ${(track.index ?? 0) + 1}`;
  if (track.forced) label += ' (forced)';
  const parts = [label];
  if (track.name && track.name.toLowerCase() !== label.toLowerCase()) parts.push(track.name);
  const codec = CODEC_NAMES[track.codec] || String(track.codec || 'unknown').toUpperCase();
  const n = track.cues?.length || 0;
  if (track.kind === 'image') parts.push(`${codec} pictures, cannot be turned into text`);
  else if (!n && track.note) parts.push(codec, track.note.replace(/\.$/, ''));
  else parts.push(codec, `${n} ${n === 1 ? 'line' : 'lines'}`);
  return parts.join(' · ');
}
