// Video and audio engine for the media kit. Everything runs in the browser with WebCodecs (through the vendored
// Mediabunny library), so files are never uploaded. Libraries load on demand, only on video and audio tool pages.
import { AppError, Cancelled, fmtBytes, baseName } from '../core.js';
import { VENDOR } from '../vendor-url.js';
import { FlacEncoder, mixToMono, Resampler } from './media-dsp.js';

// ---------------------------------------------------------------------------------------------- loading
let _mb, _mp3, _gif;
export function mb() {
  _mb ||= import(VENDOR + 'media/mediabunny.min.mjs').catch(() => {
    _mb = null;
    throw new AppError('engine', 'The video engine did not load. Check your connection, refresh the page and try again.');
  });
  return _mb;
}
// MP3 encoding: native where the browser has it, otherwise the bundled LAME-based encoder (loaded once).
export async function ensureMp3() {
  const M = await mb();
  if (await M.canEncodeAudio('mp3')) return;
  _mp3 ||= import(VENDOR + 'media/mp3-encoder.min.mjs').then(m => m.registerMp3Encoder()).catch(() => {
    _mp3 = null; throw new AppError('engine', 'The MP3 encoder did not load. Refresh the page and try again.');
  });
  await _mp3;
}
export const gifenc = () => (_gif ||= import(VENDOR + 'media/gifenc.js'));

const HAS_WEBCODECS = typeof window !== 'undefined' && 'VideoDecoder' in window && 'AudioDecoder' in window;
export const NO_ENGINE = 'This browser cannot process video and audio on the page. Please use a recent version of Chrome, Edge, Safari or Firefox on a computer or phone.';
export function needEngine() { if (!HAS_WEBCODECS) throw new AppError('engine', NO_ENGINE); }

// ---------------------------------------------------------------------------------------------- formatting
const pad = (n, w = 2) => String(n).padStart(w, '0');
// 75.5 -> "1:15.5" (tenths when asked), 3725 -> "1:02:05"
export function fmtTime(sec, tenths = false) {
  if (!isFinite(sec) || sec < 0) sec = 0;
  let s = tenths ? Math.round(sec * 10) / 10 : Math.round(sec);
  const hh = Math.floor(s / 3600); s -= hh * 3600;
  const mm = Math.floor(s / 60); s -= mm * 60;
  const ss = tenths ? s.toFixed(1).padStart(4, '0') : pad(Math.floor(s));
  return hh ? `${hh}:${pad(mm)}:${ss}` : `${mm}:${ss}`;
}
// "1:23.5", "83.5", "1:02:03", "2m 5s" -> seconds, or NaN
export function parseTime(str) {
  const t = String(str || '').trim().replace(',', '.');
  if (!t) return NaN;
  let m = /^(?:(\d+)h)?\s*(?:(\d+)m)?\s*(?:(\d+(?:\.\d+)?)s)?$/i.exec(t);
  if (m && (m[1] || m[2] || m[3])) return (+m[1] || 0) * 3600 + (+m[2] || 0) * 60 + (+m[3] || 0);
  m = /^(?:(\d+):)?(?:(\d+):)?(\d+(?:\.\d+)?)$/.exec(t);
  if (!m) return NaN;
  const parts = t.split(':').map(Number);
  return parts.reduce((a, v) => a * 60 + v, 0);
}
export const durLabel = s => (s >= 1 ? fmtTime(s) : `${Math.max(0, s).toFixed(1)} s`);
export const outName = (name, suffix, ext) => `${baseName(name)}${suffix ? '-' + suffix : ''}.${ext}`;

const VCODEC = { avc: 'H.264', hevc: 'H.265 (HEVC)', vp9: 'VP9', vp8: 'VP8', av1: 'AV1', prores: 'ProRes' };
const ACODEC = { aac: 'AAC', opus: 'Opus', mp3: 'MP3', vorbis: 'Vorbis', flac: 'FLAC', ac3: 'Dolby Digital (AC-3)', eac3: 'Dolby Digital Plus', dts: 'DTS', truehd: 'Dolby TrueHD', ulaw: 'G.711', alaw: 'G.711' };
export const vcodecLabel = c => VCODEC[c] || (c ? c.toUpperCase() : 'unknown');
export const acodecLabel = c => ACODEC[c] || (c && c.startsWith('pcm') ? 'PCM' : c ? c.toUpperCase() : 'unknown');
export const chLabel = n => (n === 1 ? 'mono' : n === 2 ? 'stereo' : n === 6 ? '5.1' : n === 8 ? '7.1' : `${n} channels`);
export const dims = (w, h) => `${w} × ${h}`;

// ---------------------------------------------------------------------------------------------- reading files
// Known formats browsers cannot open; named so the message can say what to do.
async function sniffUnsupported(file) {
  const b = new Uint8Array(await file.slice(0, 16).arrayBuffer());
  const s = (i, str) => [...str].every((c, k) => b[i + k] === c.charCodeAt(0));
  if (s(0, 'RIFF') && s(8, 'AVI ')) return 'AVI';
  if (s(0, 'FLV')) return 'FLV';
  if (b[0] === 0x30 && b[1] === 0x26 && b[2] === 0xB2 && b[3] === 0x75) return 'WMV or WMA';
  if (s(0, '#EXTM3U')) return 'playlist';
  return '';
}
export function openInput(M, file) { return new M.Input({ source: new M.BlobSource(file), formats: M.ALL_FORMATS }); }

// Reads what the file holds. Throws AppError with a sentence that starts with "is ..." so the flow can prefix the name.
export async function probe(file) {
  needEngine();
  const M = await mb();
  const bad = await sniffUnsupported(file);
  if (bad === 'playlist') throw new AppError('type', 'is a playlist, not a media file.');
  if (bad) throw new AppError('type', `is a ${bad} file, which browsers cannot read. Convert it to MP4 with another app first, then try again.`);
  const input = openInput(M, file);
  try {
    let fmt;
    try { fmt = await input.getFormat(); } catch (e) { throw new AppError('type', 'is not a video or audio file we can read. Use MP4, MOV, WebM, MKV, MP3, WAV, M4A, OGG, FLAC or AAC.'); }
    const v = await input.getPrimaryVideoTrack(), a = await input.getPrimaryAudioTrack();
    if (!v && !a) throw new AppError('type', 'has no video or audio in it.');
    let duration = 0;
    try { duration = await input.computeDuration(); } catch (e) { /* unknown */ }
    const info = { container: fmt.name, mime: await input.getMimeType().catch(() => ''), duration, hasVideo: !!v, hasAudio: !!a };
    if (v) {
      info.w = v.displayWidth; info.h = v.displayHeight; info.vcodec = v.codec; info.rotation = v.rotation || 0;
      info.canDecodeVideo = await v.canDecode().catch(() => false);
      try { const st = await v.computePacketStats(60); info.fps = st.averagePacketRate || 0; info.vbitrate = st.averageBitrate || 0; } catch (e) { info.fps = 0; }
    }
    if (a) {
      info.acodec = a.codec; info.channels = a.numberOfChannels; info.sampleRate = a.sampleRate;
      info.canDecodeAudio = await a.canDecode().catch(() => false);
    }
    return info;
  } finally { try { input.dispose(); } catch (e) { /* ignore */ } }
}

// A small still for the file row. Never fails: returns '' if no frame can be drawn.
export async function posterFor(file, at = 0.15, width = 160) {
  try {
    const M = await mb(); const input = openInput(M, file);
    try {
      const v = await input.getPrimaryVideoTrack(); if (!v || !(await v.canDecode())) return '';
      const d = await input.computeDuration().catch(() => 0);
      const sink = new M.CanvasSink(v, { width, poolSize: 1 });
      const fr = await sink.getCanvas(Math.max(await v.getFirstTimestamp(), d * at)) || await sink.getCanvas(await v.getFirstTimestamp());
      return fr ? URL.createObjectURL(await canvasBlob(fr.canvas, 'image/jpeg', 0.8)) : '';
    } finally { input.dispose(); }
  } catch (e) { return ''; }
}
export function canvasBlob(c, type = 'image/png', q) {
  if (c.convertToBlob) return c.convertToBlob({ type, quality: q });
  return new Promise((res, rej) => c.toBlob(b => (b ? res(b) : rej(new Error('encode'))), type, q));
}

// The flow's admit hook for media tools. kinds: which inputs the tool takes ('video', 'audio').
export function admitMedia({ kinds = ['video'], maxBytes = 2 * 1024 ** 3, needVideoDecode = true, needAudio = false, poster = true } = {}) {
  return async f => {
    if (f.size > maxBytes) throw new AppError('size', `is ${fmtBytes(f.size)}. The limit is ${fmtBytes(maxBytes)} per file.`);
    const info = await probe(f);
    const kind = info.hasVideo ? 'video' : 'audio';
    if (!kinds.includes(kind)) throw new AppError('type', kind === 'audio' ? 'is an audio file. This tool needs a video.' : 'is a video. This tool needs an audio file. Use Video to MP3 to take the sound out of a video.');
    if (kind === 'video' && needVideoDecode && !info.canDecodeVideo) throw new AppError('codec', `uses ${vcodecLabel(info.vcodec)} video, which this browser cannot decode. Try Chrome or Edge, or a video saved as H.264 MP4.`);
    if ((kind === 'audio' || needAudio) && !info.hasAudio) throw new AppError('type', 'has no sound track.');
    if ((kind === 'audio' || needAudio) && !info.canDecodeAudio) throw new AppError('codec', `uses ${acodecLabel(info.acodec)} audio, which this browser cannot decode. Try Chrome or Edge.`);
    const rec = { file: f, kind, info, duration: info.duration, w: info.w || 0, h: info.h || 0, badge: badgeFor(f.name, info) };
    rec.metaText = metaLine(f, info);
    if (kind === 'video' && poster) rec.thumb = await posterFor(f);
    return rec;
  };
}
function badgeFor(name, info) {
  const ext = (String(name).split('.').pop() || '').toUpperCase();
  return ext.length <= 4 && /^[A-Z0-9]+$/.test(ext) ? ext : info.hasVideo ? 'VIDEO' : 'AUDIO';
}
export function metaLine(f, info) {
  const p = [];
  if (info.hasVideo) { p.push(dims(info.w, info.h)); if (info.duration) p.push(durLabel(info.duration)); p.push(vcodecLabel(info.vcodec)); if (!info.hasAudio) p.push('no sound'); }
  else { if (info.duration) p.push(durLabel(info.duration)); p.push(acodecLabel(info.acodec)); if (info.sampleRate) p.push(`${(info.sampleRate / 1000).toFixed(info.sampleRate % 1000 ? 1 : 0)} kHz ${chLabel(info.channels)}`); }
  p.push(fmtBytes(f.size));
  return p.join(' · ');
}

// ---------------------------------------------------------------------------------------------- output formats
export const VIDEO_OUT = {
  mp4: { label: 'MP4', ext: 'mp4', mime: 'video/mp4', make: M => new M.Mp4OutputFormat({ fastStart: 'in-memory' }), codecs: ['avc', 'hevc', 'vp9', 'av1'] },
  webm: { label: 'WebM', ext: 'webm', mime: 'video/webm', make: M => new M.WebMOutputFormat(), codecs: ['vp9', 'vp8', 'av1'] },
  mov: { label: 'MOV', ext: 'mov', mime: 'video/quicktime', make: M => new M.MovOutputFormat({ fastStart: 'in-memory' }), codecs: ['avc', 'hevc'] },
  mkv: { label: 'MKV', ext: 'mkv', mime: 'video/x-matroska', make: M => new M.MkvOutputFormat(), codecs: ['avc', 'hevc', 'vp9', 'av1', 'vp8'] },
};
// The container a video keeps when the tool leaves the format alone.
export function sameContainer(info) {
  const n = String(info.container || '').toLowerCase();
  if (n.includes('webm')) return 'webm';
  if (n.includes('matroska') || n.includes('mkv')) return 'mkv';
  if (n.includes('quicktime') || n.includes('mov')) return 'mov';
  return 'mp4';
}
export const AUDIO_OUT = {
  mp3: { label: 'MP3', ext: 'mp3', mime: 'audio/mpeg', codec: 'mp3', make: M => new M.Mp3OutputFormat() },
  m4a: { label: 'M4A (AAC)', ext: 'm4a', mime: 'audio/mp4', codec: 'aac', make: M => new M.Mp4OutputFormat({ fastStart: 'in-memory' }) },
  wav: { label: 'WAV', ext: 'wav', mime: 'audio/wav', codec: 'pcm-s16', make: M => new M.WavOutputFormat(), lossless: true },
  flac: { label: 'FLAC', ext: 'flac', mime: 'audio/flac', codec: 'flac', lossless: true, own: true },
  ogg: { label: 'OGG (Opus)', ext: 'ogg', mime: 'audio/ogg', codec: 'opus', make: M => new M.OggOutputFormat(), rate: 48000 },
  opus: { label: 'Opus', ext: 'opus', mime: 'audio/ogg', codec: 'opus', make: M => new M.OggOutputFormat(), rate: 48000 },
  webm: { label: 'WebM audio', ext: 'webm', mime: 'audio/webm', codec: 'opus', make: M => new M.WebMOutputFormat(), rate: 48000 },
  aac: { label: 'AAC', ext: 'aac', mime: 'audio/aac', codec: 'aac', make: M => new M.AdtsOutputFormat() },
};
// Which audio formats this browser can write. MP3, WAV and FLAC always work; AAC depends on the system.
let _canAudio;
export function audioSupport() {
  _canAudio ||= (async () => {
    const M = await mb(); const ok = { mp3: true, wav: true, flac: true };
    for (const c of ['aac', 'opus']) {
      try { ok[c] = await M.canEncodeAudio(c, { numberOfChannels: 2, sampleRate: 48000, bitrate: 128000 }); } catch (e) { ok[c] = false; }
    }
    return ok;
  })();
  return _canAudio;
}
export const AAC_MISSING = 'This browser cannot create AAC audio (M4A). Chrome and Edge on Windows or Mac, and Safari, can. MP3 works everywhere.';
export const OPUS_MISSING = 'This browser cannot create Opus audio (OGG). Try Chrome, Edge or Firefox. MP3 works everywhere.';
export async function checkAudioFormat(key) {
  const f = AUDIO_OUT[key]; if (!f) return;
  const ok = await audioSupport();
  if (f.codec === 'aac' && !ok.aac) throw new AppError('format', AAC_MISSING);
  if (f.codec === 'opus' && !ok.opus) throw new AppError('format', OPUS_MISSING);
}

// ---------------------------------------------------------------------------------------------- errors
const REASON = {
  undecodable_source_codec: 'this browser cannot decode it',
  unknown_source_codec: 'its format is not recognised',
  no_encodable_target_codec: 'this browser cannot encode it in the chosen format',
  cannot_copy: 'it cannot be copied without re-encoding',
};
function discardNote(list, types = ['video', 'audio']) {
  return list.filter(d => d.reason !== 'discarded_by_user' && types.includes(d.track.type)).map(d => `The ${d.track.type} track was left out because ${REASON[d.reason] || 'it could not be converted'}.`);
}
export function mapError(e, signal) {
  if ((signal && signal.aborted) || (e && (e.name === 'ConversionCanceledError' || e.code === 'cancelled'))) return new Cancelled();
  if (e instanceof AppError || e instanceof Cancelled) return e;
  const m = String(e && e.message || e);
  if (/memory|allocation|RangeError/i.test(m) || e instanceof RangeError) return new AppError('memory', 'The browser ran out of memory. Try a shorter part of the file, a smaller size, or a different browser on a computer.');
  if (/encod/i.test(m)) return new AppError('encode', 'The browser could not encode this file with these settings. Try another output format or a smaller size.');
  if (/decod/i.test(m)) return new AppError('decode', 'The browser could not decode part of this file. It may be damaged, or use a format this browser does not support. Try Chrome or Edge.');
  console.error(e);
  return new AppError('media', 'Something went wrong while processing this file. Try again, or try a different file.');
}
const cancelOn = (signal, fn) => { if (!signal) return () => {}; const h = () => fn(); signal.addEventListener('abort', h); return () => signal.removeEventListener('abort', h); };

// ---------------------------------------------------------------------------------------------- conversion
// One Mediabunny conversion into memory. Returns { blob, notes }.
export async function convert({ file, out, mime, video, audio, trim, copy, signal, onProgress, tags }) {
  const M = await mb();
  const input = openInput(M, file);
  const output = new M.Output({ format: out(M), target: new M.BufferTarget() });
  if (tags) try { output.setMetadataTags(tags); } catch (e) { /* optional */ }
  let conv;
  try {
    conv = await M.Conversion.init({ input, output, video, audio, trim, copy, showWarnings: false });
    if (!conv.isValid) {
      const n = discardNote(conv.discardedTracks);
      throw new AppError('codec', n[0] || 'This file cannot be converted with these settings in this browser.');
    }
    if (onProgress) conv.onProgress = p => onProgress(p);
    const off = cancelOn(signal, () => conv.cancel());
    try { await conv.execute(); } finally { off(); }
    if (signal && signal.aborted) throw new Cancelled();
    const blob = new Blob([output.target.buffer], { type: mime || await output.getMimeType().catch(() => '') });
    return { blob, notes: discardNote(conv.discardedTracks), used: conv.utilizedTracks };
  } catch (e) { throw mapError(e, signal); }
  finally { try { input.dispose(); } catch (e) { /* ignore */ } }
}

// ---------------------------------------------------------------------------------------------- audio pipeline
// Decodes the audio of any media file as planar Float32 chunks: for await (const { chans, sampleRate, t } of pcm(...)).
export async function* pcm({ file, start = 0, end = Infinity, signal }) {
  const M = await mb(); const input = openInput(M, file);
  try {
    const track = await input.getPrimaryAudioTrack();
    if (!track) throw new AppError('type', 'This file has no sound track.');
    const sink = new M.AudioSampleSink(track);
    const first = await track.getFirstTimestamp().catch(() => 0);
    const from = first + Math.max(0, start), to = isFinite(end) ? first + end : undefined;
    for await (const s of sink.samples(from, to)) {
      if (signal && signal.aborted) { s.close(); throw new Cancelled(); }
      const sr = s.sampleRate, ch = s.numberOfChannels, n = s.numberOfFrames;
      // cut the parts of the first and last chunks that fall outside the range
      let a = Math.max(0, Math.round((from - s.timestamp) * sr)), b = n;
      if (to !== undefined) b = Math.min(n, Math.round((to - s.timestamp) * sr));
      if (b <= a) { s.close(); continue; }
      const chans = [];
      for (let c = 0; c < ch; c++) { const d = new Float32Array(b - a); s.copyTo(d, { planeIndex: c, format: 'f32-planar', frameOffset: a, frameCount: b - a }); chans.push(d); }
      const t = s.timestamp + a / sr - first; s.close();
      yield { chans, sampleRate: sr, t };
    }
  } finally { input.dispose(); }
}

// Fits a chunk to the wanted channel count: down-mixes 5.1 properly, duplicates mono, keeps stereo.
// Several parts of one file played back to back (for "remove the middle"). Short fades at each join stop clicks.
// Yields the same chunks as pcm(), with t counting the time kept so far.
export async function* pcmRanges({ file, ranges, signal, fadeMs = 12 }) {
  let kept = 0;
  for (let i = 0; i < ranges.length; i++) {
    const [a, b] = ranges[i]; if (!(b > a)) continue;
    let held = null, head = i > 0, sr = 0;
    for await (const r of pcm({ file, start: a, end: b, signal })) {
      sr = r.sampleRate;
      if (head) { fadeEdge(r.chans, Math.round(sr * fadeMs / 1000), true); head = false; }
      if (held) { yield { ...held, t: kept }; kept += held.chans[0].length / held.sampleRate; }
      held = r;
    }
    if (held) {
      if (i < ranges.length - 1) fadeEdge(held.chans, Math.round(sr * fadeMs / 1000), false);
      yield { ...held, t: kept }; kept += held.chans[0].length / held.sampleRate;
    }
  }
}
function fadeEdge(chans, n, atStart) {
  for (const c of chans) {
    const len = c.length, m = Math.min(n, len);
    for (let k = 0; k < m; k++) { const g = Math.sin((k / m) * Math.PI / 2); c[atStart ? k : len - 1 - k] *= g; }
  }
}
export function remix(chans, want) {
  const n = chans.length;
  if (!want || want === n) return chans;
  if (want === 1) return [mixToMono(chans)];
  if (n === 1) return Array.from({ length: want }, () => chans[0].slice());
  if (want === 2 && n >= 6) {
    const [L, R, C, , Ls, Rs] = chans, k = 0.7071, g = 1 / (1 + 2 * k), len = L.length;
    const l = new Float32Array(len), r = new Float32Array(len);
    for (let i = 0; i < len; i++) { l[i] = (L[i] + k * C[i] + k * Ls[i]) * g; r[i] = (R[i] + k * C[i] + k * Rs[i]) * g; }
    return [l, r];
  }
  if (want === 2) {
    const len = chans[0].length, l = new Float32Array(len), r = new Float32Array(len);
    for (let c = 0; c < n; c++) { const d = chans[c], o = c % 2 ? r : l; for (let i = 0; i < len; i++) o[i] += d[i]; }
    const gl = 1 / Math.ceil(n / 2), gr = 1 / Math.floor(n / 2);
    for (let i = 0; i < len; i++) { l[i] *= gl; r[i] *= gr; }
    return [l, r];
  }
  return chans.slice(0, want);
}

// Writes planar Float32 audio into a file. Returns { add(chans), finish() -> Blob }.
export async function audioWriter({ fmt, sampleRate, channels, bitrate, tags }) {
  const f = AUDIO_OUT[fmt];
  if (f.own) {
    const enc = new FlacEncoder({ sampleRate, channels, bitsPerSample: 16, tags: flacTags(tags) });
    return { add: async chans => { enc.push(chans); }, finish: async () => enc.finish() };
  }
  const M = await mb();
  if (f.codec === 'mp3') await ensureMp3();
  else await checkAudioFormat(fmt);
  const output = new M.Output({ format: f.make(M), target: new M.BufferTarget() });
  const cfg = { codec: f.codec };
  if (!f.lossless) cfg.quality = new M.Quality({ bitrate: bitrate || 192000 });
  const src = new M.AudioSampleSource(cfg);
  output.addAudioTrack(src);
  if (tags) try { output.setMetadataTags(tags); } catch (e) { /* optional */ }
  await output.start();
  let t = 0;
  return {
    add: async chans => {
      const n = chans[0].length; if (!n) return;
      const data = new Float32Array(n * chans.length);
      chans.forEach((d, c) => data.set(d, c * n));
      const s = new M.AudioSample({ data, format: 'f32-planar', numberOfChannels: chans.length, sampleRate, timestamp: t });
      t += n / sampleRate;
      await src.add(s); s.close();
    },
    finish: async () => { await output.finalize(); return new Blob([output.target.buffer], { type: f.mime }); },
    cancel: () => output.cancel().catch(() => {}),
  };
}
const flacTags = tags => {
  if (!tags) return undefined;
  const t = {}; for (const [k, v] of [['TITLE', tags.title], ['ARTIST', tags.artist], ['ALBUM', tags.album], ['DATE', tags.date && String(tags.date.getFullYear ? tags.date.getFullYear() : tags.date)], ['GENRE', tags.genre]]) if (v) t[k] = v;
  return Object.keys(t).length ? t : undefined;
};

// The whole audio job: decode -> remix -> resample -> stages (DSP objects with push/flush) -> encode.
// stages: (sampleRate, channels) => [ { push(chans) -> chans, flush() -> chans } ]
export async function audioJob({ file, start = 0, end = Infinity, ranges, fmt, bitrate, channels, sampleRate, stages, signal, onProgress, total, tags }) {
  try {
    const it = ranges ? pcmRanges({ file, ranges, signal }) : pcm({ file, start, end, signal });
    if (ranges) start = 0;
    let first = await it.next();
    if (first.done) throw new AppError('empty', 'There is no sound in the part you chose.');
    const inRate = first.value.sampleRate, inCh = first.value.chans.length;
    const f = AUDIO_OUT[fmt];
    const outCh = Math.min(channels || inCh, 2) || 1;
    let outRate = sampleRate || inRate;
    if (f.rate) outRate = f.rate;
    if (fmt === 'mp3' && ![8000, 11025, 12000, 16000, 22050, 24000, 32000, 44100, 48000].includes(outRate)) outRate = outRate > 44100 ? 48000 : 44100;
    const rs = outRate !== inRate ? new Resampler({ channels: outCh, ratio: outRate / inRate }) : null;
    const chain = stages ? stages(outRate, outCh) : [];
    const w = await audioWriter({ fmt, sampleRate: outRate, channels: outCh, bitrate, tags });
    const off = cancelOn(signal, () => w.cancel && w.cancel());
    const len = total || (isFinite(end) ? end - start : 0);
    let frames = 0;
    const feed = async (chans, from = 0) => {
      for (let i = from; i < chain.length && chans[0].length; i++) chans = chain[i].push(chans);
      if (chans[0] && chans[0].length) { frames += chans[0].length; await w.add(chans); }
    };
    try {
      for (let r = first; !r.done; r = await it.next()) {
        const { chans, t } = r.value;
        let c = remix(chans, outCh);
        if (rs) c = rs.push(c);
        await feed(c);
        if (onProgress && len) onProgress(Math.min(0.99, (t - start + chans[0].length / inRate) / len));
      }
      if (rs) await feed(rs.flush());
      for (let i = 0; i < chain.length; i++) { const tail = chain[i].flush ? chain[i].flush() : null; if (tail && tail[0] && tail[0].length) await feed(tail, i + 1); }
      const blob = await w.finish();
      return { blob, duration: frames / outRate, sampleRate: outRate, channels: outCh };
    } finally { off(); }
  } catch (e) { throw mapError(e, signal); }
}

// Reads a part of a file once to measure it (peaks, loudness...). meter: { push(chans) }.
export async function scanAudio({ file, start = 0, end = Infinity, meters, signal, onProgress, total }) {
  try {
    const len = total || (isFinite(end) ? end - start : 0);
    let info = null;
    for await (const { chans, sampleRate, t } of pcm({ file, start, end, signal })) {
      if (!info) { info = { sampleRate, channels: chans.length }; meters = meters(sampleRate, chans.length); }
      for (const m of meters) m.push(chans);
      if (onProgress && len) onProgress(Math.min(1, (t - start) / len));
    }
    if (!info) throw new AppError('empty', 'There is no sound in this part of the file.');
    return { ...info, meters };
  } catch (e) { throw mapError(e, signal); }
}

// Min/max peaks for a waveform drawing, decoded progressively. cb(peaks, done) is called as it goes.
export async function waveform(file, buckets, duration, cb, signal) {
  const peaks = new Float32Array(buckets * 2); let last = 0;
  try {
    for await (const { chans, sampleRate, t } of pcm({ file, signal })) {
      const n = chans[0].length, per = duration / buckets;
      for (let i = 0; i < n; i += 4) {
        const b = Math.min(buckets - 1, Math.floor((t + i / sampleRate) / per));
        let v = 0; for (const c of chans) v += c[i]; v /= chans.length;
        if (v < peaks[b * 2]) peaks[b * 2] = v; if (v > peaks[b * 2 + 1]) peaks[b * 2 + 1] = v;
      }
      if (performance.now() - last > 150) { last = performance.now(); cb(peaks, false); }
    }
    cb(peaks, true);
  } catch (e) { if (!(signal && signal.aborted)) cb(peaks, true); }
}

// Audio sample processing inside a video conversion (volume of a video). fx(chans) -> chans of any length (a limiter
// returns its lookahead later); output is stamped on its own running clock so it stays gapless and in sync.
export function sampleProcessor(M, fx) {
  let t = null;
  return s => {
    const ch = s.numberOfChannels, n = s.numberOfFrames, sr = s.sampleRate, chans = [];
    if (t === null) t = s.timestamp;
    for (let c = 0; c < ch; c++) { const d = new Float32Array(n); s.copyTo(d, { planeIndex: c, format: 'f32-planar' }); chans.push(d); }
    const out = fx(chans), m = out[0] ? out[0].length : 0;
    if (!m) return null;
    const data = new Float32Array(m * ch); out.forEach((d, c) => data.set(d, c * m));
    const o = new M.AudioSample({ data, format: 'f32-planar', numberOfChannels: ch, sampleRate: sr, timestamp: t });
    t += m / sr;
    return o;
  };
}

// ---------------------------------------------------------------------------------------------- video helpers
// Even dimensions that fit inside w x h with the source's shape (encoders need even sizes).
export const even = n => Math.max(2, Math.round(n / 2) * 2);
export function fitInside(sw, sh, maxW, maxH) {
  const k = Math.min(1, maxW / sw, maxH / sh);
  return { w: even(sw * k), h: even(sh * k) };
}
// A sensible video bitrate for a size and frame rate (bits per second), scaled by a quality factor.
export function videoBitrate(w, h, fps = 30, q = 1) {
  const px = w * h * Math.min(60, fps || 30);
  return Math.round(Math.max(150e3, Math.min(40e6, px * 0.085 * q)));
}
// Best codec this browser can encode for a container at a size.
export async function pickVideoCodec(M, fmtKey, w, h, prefer) {
  const list = prefer ? [prefer, ...VIDEO_OUT[fmtKey].codecs.filter(c => c !== prefer)] : VIDEO_OUT[fmtKey].codecs;
  for (const c of list) { try { if (await M.canEncodeVideo(c, { width: w, height: h })) return c; } catch (e) { /* next */ } }
  return null;
}
