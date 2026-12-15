// Video tools: compressor, video to MP3, MP4 to GIF, trimmer, thumbnail extractor and resolution converter.
// Everything runs in the browser through media-lib.js (WebCodecs). Files are never uploaded.
import { AppError, Cancelled, fmtBytes, plural, baseName } from '../core.js';
import { h } from '../core.js';
import {
  mb, gifenc, openInput, probe, admitMedia, convert, audioJob, ensureMp3, checkAudioFormat, audioSupport, AUDIO_OUT, VIDEO_OUT, sameContainer,
  fmtTime, durLabel, outName, dims, even, videoBitrate, pickVideoCodec, canvasBlob, mapError, vcodecLabel, acodecLabel, AAC_MISSING, OPUS_MISSING,
} from './media-lib.js';
import { mediaPanel } from './media-ui.js';
import { Fader } from './media-dsp.js';
import { SEO } from './media-seo.js';

export const MAX_VIDEO = 2 * 1024 ** 3;
const VIDEO_PICK = 'video/*,.mp4,.m4v,.mov,.webm,.mkv,.ts,.mts,.m2ts,.3gp';
const chk = s => { if (s && s.aborted) throw new Cancelled(); };
const sumSize = fs => fs.reduce((n, f) => n + f.size, 0);
const sumDur = fs => fs.reduce((n, f) => n + (f.duration || 0), 0);
const vstatus = s => (s.files.length ? `${plural(s.files.length, 'video')} · ${durLabel(sumDur(s.files))} · ${fmtBytes(sumSize(s.files))}` : '');
const pct = (a, b) => Math.round((1 - b / a) * 100);
// Fields every video tool shares
const videoTool = o => ({
  accept: 'media', pickAccept: VIDEO_PICK, hint: 'MP4, MOV, WebM or MKV', noun: 'video', nouns: 'videos', nounOne: 'video',
  maxBytes: MAX_VIDEO, maxTotal: 4 * 1024 ** 3, reorder: false, admit: admitMedia({ kinds: ['video'] }), status: vstatus, ...o,
});

// Runs fn on each file; one bad file does not stop the rest. fn(f, i, onProgress(0..1)).
export async function eachMedia(files, progress, signal, verb, fn) {
  const ok = [], notes = []; let first = null;
  for (let i = 0; i < files.length; i++) {
    chk(signal);
    const label = files.length > 1 ? `${verb} ${files[i].name} (${i + 1} of ${files.length})` : `${verb} ${files[i].name}`;
    progress(i / files.length, label);
    try { ok.push(await fn(files[i], i, p => progress((i + Math.max(0, Math.min(1, p))) / files.length, `${label}… ${Math.round(p * 100)}%`))); }
    catch (e) {
      if (e instanceof Cancelled || (signal && signal.aborted)) throw new Cancelled();
      const err = mapError(e, signal);
      if (!first) first = err;
      if (files.length > 1) notes.push(`"${files[i].name}" was skipped: ${err.message}`);
    }
  }
  if (!ok.length) throw first || new AppError('media', 'These files could not be processed.');
  return { ok, notes };
}
const sizeStats = (before, after) => [
  { label: 'Original', value: fmtBytes(before) }, { label: 'Now', value: fmtBytes(after) },
  after <= before ? { label: 'Saved', value: (before ? pct(before, after) : 0) + '%', hint: fmtBytes(before - after) + ' less' }
    : { label: 'Change', value: '+' + Math.round((after / before - 1) * 100) + '%', hint: fmtBytes(after - before) + ' more' },
];
const videoLead = f => (f.thumb ? h('img', { class: 'thumb', src: f.thumb, alt: '' }) : null);
// Resolution choices as the shorter side, so 1080 means 1080p for wide and tall videos alike
const RES = [
  { v: '2160', t: '4K (2160p)' }, { v: '1440', t: '1440p (2K)' }, { v: '1080', t: '1080p (Full HD)' }, { v: '720', t: '720p (HD)' },
  { v: '480', t: '480p' }, { v: '360', t: '360p' }, { v: '240', t: '240p' },
];
function scaleShort(w, hh, short, up = false) {
  const s = Math.min(w, hh); if (!up && short >= s) return { w: even(w), h: even(hh), scaled: false };
  const k = short / s; return { w: even(w * k), h: even(hh * k), scaled: true };
}
async function needCodec(M, fmt, w, hh) {
  const prefer = fmt === 'webm' ? 'vp9' : 'avc';
  const c = await pickVideoCodec(M, fmt, w, hh, prefer);
  if (!c) throw new AppError('codec', `This browser cannot create ${VIDEO_OUT[fmt].label} video at ${dims(w, hh)}. Try a smaller size${fmt === 'webm' ? ' or MP4' : ''}.`);
  return c;
}
const Q = (M, bitrate) => new M.Quality({ bitrate: Math.round(bitrate) });
// MP4 and MOV outputs: sound that is not AAC or MP3 (Opus or Vorbis from WebM, PCM from MOV) is re-encoded to AAC where the
// browser can, so the file plays in Apple apps, Windows Media Player and editors. Returns { audio, note }.
export async function audioFor(info, fmt, base) {
  if (base.discard || !info.hasAudio || !['mp4', 'mov'].includes(fmt)) return { audio: base, note: null };
  const reencode = !!base.forceTranscode || !['aac', 'mp3'].includes(info.acodec);
  if (!reencode) return { audio: base, note: null };
  if ((await audioSupport()).aac) return { audio: { ...base, codec: 'aac', forceTranscode: true, quality: base.quality || new (await mb()).Quality({ bitrate: 160000 }) }, note: null };
  const kept = base.forceTranscode ? 'Opus' : acodecLabel(info.acodec);
  return { audio: base, note: `This browser cannot create AAC audio, so the sound is stored as ${kept}. Some Apple apps may play the video without sound; Chrome or Edge on a computer avoids this.` };
}

// ---------------------------------------------------------------------------------------------- compressor
const LEVELS = {
  balanced: { k: 0.5, cap: 0.75 }, small: { k: 0.3, cap: 0.45 }, high: { k: 0.8, cap: 1.25 },
};
async function compressOne(f, o, signal, onP) {
  const M = await mb(); const info = f.info; const notes = [];
  let { w, h: hh, scaled } = o.res === 'keep' ? { w: even(info.w), h: even(info.h), scaled: false } : scaleShort(info.w, info.h, +o.res);
  const fps = info.fps || 30, outFps = o.fps !== 'keep' && fps > +o.fps + 0.5 ? +o.fps : 0, eff = outFps || fps;
  const dur = Math.max(0.5, f.duration || 1);
  const keepAudio = info.hasAudio && o.audio !== 'remove';
  const akbps = !keepAudio ? 0 : o.audio === 'low' ? 64 : 128;
  let vb;
  if (o.level === 'target') {
    const bytes = Number(o.targetMB) * 1024 * 1024 * 0.94;
    vb = (bytes * 8) / dur - akbps * 1000 - 8000;
    const min = 60e3;
    if (vb < min) {
      const need = Math.ceil(((min + akbps * 1000 + 8000) * dur / 8) / (1024 * 1024) / 0.94);
      throw new AppError('target', `${o.targetMB} MB is too small for a ${durLabel(dur)} video. Try at least ${need} MB, or remove the sound.`);
    }
    // Already under the target: never grow the file to fill it; compress at high quality instead.
    const L = LEVELS.high, area = (w * hh) / (info.w * info.h), rec = videoBitrate(w, hh, eff, 1);
    const hq = info.vbitrate ? Math.min(info.vbitrate * area * L.k, rec * L.cap) : rec * L.cap * 0.8;
    if (vb > hq) { vb = hq; if (f.file.size <= Number(o.targetMB) * 1024 * 1024) notes.push(`This video was already under ${o.targetMB} MB, so it was compressed at high quality instead of being made bigger.`); }
    let shrunk = false;
    while (vb < videoBitrate(w, hh, eff, 0.32) && Math.min(w, hh) > 240) { w = even(w * 0.8); hh = even(hh * 0.8); shrunk = true; }
    if (shrunk) { scaled = true; notes.push(`To reach ${o.targetMB} MB with good picture quality, it was also made smaller: ${dims(w, hh)}.`); }
  } else {
    const L = LEVELS[o.level], area = (w * hh) / (info.w * info.h), rec = videoBitrate(w, hh, eff, 1);
    vb = info.vbitrate ? Math.min(info.vbitrate * area * L.k, rec * L.cap) : rec * L.cap * 0.8;
    vb = Math.max(vb, videoBitrate(w, hh, eff, 0.1));
  }
  const fmt = o.fmt, codec = await needCodec(M, fmt, w, hh);
  // Low sound and target sizes re-encode at a known bitrate (so the size is predictable); otherwise the sound is copied.
  const aCodec = fmt === 'webm' ? 'opus' : (await audioSupport()).aac ? 'aac' : 'opus';
  const audio = !keepAudio ? { discard: true }
    : o.audio === 'low' ? { codec: aCodec, quality: Q(M, 64000), numberOfChannels: 1, forceTranscode: true }
    : o.level === 'target' ? { codec: aCodec, quality: Q(M, 128000), forceTranscode: true }
    : {};
  const af = await audioFor(info, fmt, audio); if (af.note) notes.push(af.note);
  const r = await convert({
    file: f.file, out: VIDEO_OUT[fmt].make, mime: VIDEO_OUT[fmt].mime, signal, onProgress: onP,
    video: { width: w, height: hh, fit: 'fill', frameRate: outFps || undefined, codec, quality: Q(M, vb), forceTranscode: true },
    audio: af.audio,
  });
  notes.push(...r.notes);
  return { f, blob: r.blob, w, hh, scaled, notes, fmt };
}
const targetOf = o => (o.tsize && o.tsize !== 'custom' ? Number(o.tsize) : Number(o.targetMB));
// Rough size of the result for the presets (the encoder often lands a little under), shown before compressing.
function estimateBytes(f, o) {
  const info = f.info; if (!info || !info.w) return 0;
  const dur = Math.max(0.5, f.duration || 1);
  if (o.level === 'target' && f.size > targetOf(o) * 1024 * 1024) return targetOf(o) * 1024 * 1024 * 0.94;
  const { w, h: hh } = o.res === 'keep' ? { w: info.w, h: info.h } : scaleShort(info.w, info.h, +o.res);
  const fps = info.fps || 30, eff = o.fps !== 'keep' && fps > +o.fps + 0.5 ? +o.fps : fps;
  const L = LEVELS[o.level === 'target' ? 'high' : o.level] || LEVELS.balanced, area = (w * hh) / (info.w * info.h), rec = videoBitrate(w, hh, eff, 1);
  let vb = info.vbitrate ? Math.min(info.vbitrate * area * L.k, rec * L.cap) : rec * L.cap * 0.8;
  vb = Math.max(vb, videoBitrate(w, hh, eff, 0.1));
  const ab = !info.hasAudio || o.audio === 'remove' ? 0 : o.audio === 'low' ? 64000 : (info.abitrate || 128000);
  return (vb + ab) * dur / 8;
}
const COMPRESS = videoTool({
  id: 'video-compressor', slug: 'video-compressor', name: 'Video Compressor',
  blurb: 'Make MP4, MOV, WebM and MKV videos smaller. Pick a quality or an exact size, like 20 MB for Discord.', keywords: 'compress video reduce video file size smaller mp4 mov webm mkv shrink compress video for discord compress video to 10mb 20mb 25mb email without losing quality', icon: 'vCompress',
  multi: true, maxFiles: 10, view: 'list', listNote: 'Each video is compressed separately. Your original files are never changed.',
  status: s => {
    const base = vstatus(s); if (!s.files.length) return base;
    const est = s.files.reduce((n, f) => n + estimateBytes(f, s.opts), 0);
    return est ? `${base} · expected result about ${fmtBytes(est)}` : base;
  },
  cta: s => `Compress ${plural(s.files.length, 'video')}`, ctaIcon: 'vCompress', working: 'Compressing your videos…', downloadLabel: 'Download video',
  options: [
    { key: 'level', type: 'seg', label: 'Compression', value: 'balanced', choices: [
      { v: 'balanced', t: 'Balanced', d: 'Much smaller, and still looks good on phones and laptops. The best choice for most videos.' },
      { v: 'small', t: 'Smallest file', d: 'As small as possible while staying watchable. Good for email and chat apps.' },
      { v: 'high', t: 'High quality', d: 'A gentle squeeze that keeps nearly all the detail.' },
      { v: 'target', t: 'Target size', d: 'Pick the size you need, for example 20 MB for Discord or 25 MB for email, and we aim just under it.' },
    ] },
    { key: 'tsize', type: 'seg', label: 'Target size per video', value: '20', showIf: o => o.level === 'target', choices: [
      { v: '10', t: '10 MB' }, { v: '20', t: '20 MB', d: 'The free upload limit on Discord.' }, { v: '25', t: '25 MB', d: 'The attachment limit in Gmail and many other email services.' },
      { v: '50', t: '50 MB' }, { v: '100', t: '100 MB' }, { v: 'custom', t: 'Other size' },
    ] },
    { key: 'targetMB', type: 'number', label: 'Your target size', value: 15, min: 1, max: 4000, step: 1, suffix: 'MB', showIf: o => o.level === 'target' && o.tsize === 'custom', help: 'We aim a little under this. Very small targets for long videos also lower the resolution.' },
    { key: 'res', type: 'select', label: 'Maximum resolution', value: 'keep', choices: [{ v: 'keep', t: 'Keep the original resolution' }, ...RES.slice(1, 6)], help: 'Lowering the resolution is the strongest way to save space. 720p is plenty for phones and social media.' },
    { key: 'fmt', type: 'seg', label: 'Format', value: 'mp4', choices: [
      { v: 'mp4', t: 'MP4', d: 'H.264 MP4 plays on every phone, computer, TV and website.' },
      { v: 'webm', t: 'WebM', d: 'VP9 WebM is often smaller at the same quality and is great for websites, but takes longer to make and does not play in every app.' },
    ] },
    { key: 'audio', type: 'seg', label: 'Sound', value: 'keep', choices: [
      { v: 'keep', t: 'Keep', d: 'Keeps the sound at good quality.' }, { v: 'low', t: 'Smaller sound', d: 'Mono at 64 kbps. Fine for speech, saves a little more.' }, { v: 'remove', t: 'Remove sound', d: 'The video will be silent.' },
    ] },
    { key: 'fps', type: 'select', label: 'Frame rate', value: 'keep', choices: [{ v: 'keep', t: 'Keep the original' }, { v: '30', t: 'Up to 30 fps' }, { v: '24', t: 'Up to 24 fps' }], help: 'Lowering 60 fps to 30 fps saves space and looks the same for most videos.' },
  ],
  validate: s => {
    const o = s.opts;
    if (o.level === 'target' && o.tsize === 'custom' && !(Number(o.targetMB) >= 1 && Number(o.targetMB) <= 4000)) return { key: 'targetMB', msg: 'Enter a size from 1 to 4,000 MB.' };
    return null;
  },
  async run({ files, opts, progress, signal }) {
    const o = { ...opts, targetMB: targetOf(opts) };
    const { ok, notes } = await eachMedia(files, progress, signal, 'Compressing', (f, i, p) => compressOne(f, o, signal, p));
    const outputs = []; let before = 0, after = 0;
    for (const r of ok) {
      const f = r.f; notes.push(...r.notes.map(n => (ok.length > 1 ? `${f.name}: ${n}` : n)));
      const name = outName(f.name, 'compressed', VIDEO_OUT[r.fmt].ext);
      if (r.blob.size >= f.size && o.level !== 'target' && !r.scaled) {
        notes.push(`${f.name} was already well compressed, so the new version is not smaller. Keep your original, or try a lower resolution or Smallest file.`);
      }
      if (o.level === 'target' && r.blob.size > Number(o.targetMB) * 1024 * 1024 * 1.03) notes.push(`${f.name} came out at ${fmtBytes(r.blob.size)}, a little over ${o.targetMB} MB. Try a slightly lower target or a lower resolution.`);
      before += f.size; after += r.blob.size;
      const smaller = r.blob.size < f.size;
      outputs.push({ name, blob: r.blob, lead: videoLead(f), meta: `${fmtBytes(f.size)} → ${fmtBytes(r.blob.size)} · ${dims(r.w, r.hh)}`, chip: smaller ? `${pct(f.size, r.blob.size)}% smaller` : 'not smaller', chipKind: smaller ? 'good' : 'warn' });
    }
    return {
      title: outputs.length > 1 ? `${outputs.length} videos compressed` : 'Your video is compressed', stats: sizeStats(before, after),
      outputs, notes, zipName: 'compressed-videos',
    };
  },
  seo: SEO['video-compressor'],
});

// ---------------------------------------------------------------------------------------------- video to MP3
// Containers that can hold each source codec unchanged (for "Original audio, no re-encoding").
const COPY_OUT = {
  aac: { ext: 'm4a', mime: 'audio/mp4', make: M => new M.Mp4OutputFormat({ fastStart: 'in-memory' }) },
  mp3: { ext: 'mp3', mime: 'audio/mpeg', make: M => new M.Mp3OutputFormat() },
  opus: { ext: 'ogg', mime: 'audio/ogg', make: M => new M.OggOutputFormat() },
  vorbis: { ext: 'ogg', mime: 'audio/ogg', make: M => new M.OggOutputFormat() },
  flac: { ext: 'flac', mime: 'audio/flac', make: M => new M.FlacOutputFormat() },
};
const copyOutFor = c => COPY_OUT[c] || (c && c.startsWith('pcm') ? { ext: 'wav', mime: 'audio/wav', make: M => new M.WavOutputFormat() } : { ext: 'mka', mime: 'audio/x-matroska', make: M => new M.MkvOutputFormat() });

export const AUDIO_FMT_CHOICES = [
  { v: 'mp3', t: 'MP3', d: 'Plays everywhere: phones, cars, every app.' },
  { v: 'm4a', t: 'M4A', d: 'AAC audio. Great quality for its size, the standard on iPhone and in iTunes.' },
  { v: 'wav', t: 'WAV', d: 'Uncompressed and lossless. Large files, perfect for editing.' },
  { v: 'flac', t: 'FLAC', d: 'Lossless and about half the size of WAV.' },
  { v: 'ogg', t: 'OGG', d: 'Opus audio. Very small files with excellent quality, for web and Android.' },
];
export const BITRATES = [{ v: '96', t: '96 kbps' }, { v: '128', t: '128 kbps' }, { v: '192', t: '192 kbps (recommended)' }, { v: '256', t: '256 kbps' }, { v: '320', t: '320 kbps (best)' }];
export const lossy = fmt => ['mp3', 'm4a', 'ogg', 'aac', 'm4r', 'opus'].includes(fmt);
export const fmtSupported = async fmt => { const s = await audioSupport(); return !((['m4a', 'm4r', 'aac'].includes(fmt) && !s.aac) || (['ogg', 'opus'].includes(fmt) && !s.opus)); };

const TO_MP3 = videoTool({
  id: 'video-to-mp3', slug: 'video-to-mp3', name: 'Video to MP3',
  blurb: 'Take the sound out of any video and save it as MP3, M4A, WAV, FLAC or OGG, with fades and song details.', keywords: 'video to mp3 extract audio from video mp4 to mp3 mov to mp3 webm to mp3 mkv to mp3 mp4 to wav convert video to audio sound music', icon: 'vToMp3',
  admit: admitMedia({ kinds: ['video'], needVideoDecode: false, needAudio: true }),
  multi: true, maxFiles: 20, view: 'list', listNote: 'Each video becomes its own audio file.',
  cta: s => (s.files.length > 1 ? `Extract audio from ${plural(s.files.length, 'video')}` : 'Extract audio'), ctaIcon: 'vToMp3', working: 'Extracting the audio…', downloadLabel: 'Download audio',
  options: [
    { key: 'fmt', type: 'seg', label: 'Audio format', value: 'mp3', choices: [...AUDIO_FMT_CHOICES, { v: 'copy', t: 'Original', d: 'Copies the sound exactly as it is in the video, with no re-encoding. Fastest and lossless. The file type depends on the video (usually M4A).' }] },
    { key: 'bitrate', type: 'select', label: 'Quality', value: '192', choices: BITRATES, showIf: o => lossy(o.fmt), help: 'Higher numbers sound better and make bigger files. 192 kbps is great for music; 128 kbps is plenty for speech.' },
    { key: 'channels', type: 'seg', label: 'Channels', value: 'keep', showIf: o => o.fmt !== 'copy', choices: [{ v: 'keep', t: 'Same as video' }, { v: '2', t: 'Stereo' }, { v: '1', t: 'Mono', d: 'One channel. Half the size, good for podcasts and voice.' }] },
    { key: 'rate', type: 'select', label: 'Sample rate', value: 'keep', showIf: o => o.fmt !== 'copy' && o.fmt !== 'ogg', choices: [{ v: 'keep', t: 'Same as video' }, { v: '44100', t: '44.1 kHz (CD)' }, { v: '48000', t: '48 kHz (video)' }, { v: '22050', t: '22.05 kHz (small)' }] },
    { key: 'fadeIn', type: 'range', label: 'Fade in', value: 0, min: 0, max: 10, step: 0.5, showIf: o => o.fmt !== 'copy', format: v => (v ? v + ' s' : 'Off') },
    { key: 'fadeOut', type: 'range', label: 'Fade out', value: 0, min: 0, max: 10, step: 0.5, showIf: o => o.fmt !== 'copy', format: v => (v ? v + ' s' : 'Off') },
    { key: 'tags', type: 'check', label: 'Add song details (artist and album)', value: false, showIf: o => o.fmt !== 'copy' && o.fmt !== 'wav', help: 'Music apps and car stereos show these. The title is the file name.' },
    { key: 'artist', type: 'text', label: 'Artist', value: '', maxlength: 120, placeholder: 'Optional', showIf: o => o.tags && o.fmt !== 'copy' && o.fmt !== 'wav' },
    { key: 'album', type: 'text', label: 'Album', value: '', maxlength: 120, placeholder: 'Optional', showIf: o => o.tags && o.fmt !== 'copy' && o.fmt !== 'wav' },
  ],
  async run({ files, opts: o, progress, signal }) {
    if (o.fmt === 'mp3') await ensureMp3(); else if (o.fmt !== 'copy') await checkAudioFormat(o.fmt);
    const { ok, notes } = await eachMedia(files, progress, signal, 'Extracting audio from', async (f, i, p) => {
      const title = baseName(f.name);
      if (o.fmt === 'copy') {
        const c = copyOutFor(f.info.acodec);
        const r = await convert({ file: f.file, out: c.make, mime: c.mime, video: { discard: true }, audio: {}, copy: { mode: 'forced' }, signal, onProgress: p });
        return { f, blob: r.blob, ext: c.ext, dur: f.duration, note: `Original ${acodecLabel(f.info.acodec)} audio, not re-encoded` };
      }
      const tags = { title }; if (o.tags) { if (String(o.artist || '').trim()) tags.artist = String(o.artist).trim(); if (String(o.album || '').trim()) tags.album = String(o.album).trim(); }
      const fi = Number(o.fadeIn) || 0, fo = Number(o.fadeOut) || 0;
      const r = await audioJob({ file: f.file, fmt: o.fmt, bitrate: Number(o.bitrate) * 1000, channels: o.channels === 'keep' ? 0 : Number(o.channels), sampleRate: o.rate === 'keep' ? 0 : Number(o.rate), signal, onProgress: p, total: f.duration, tags,
        stages: fi || fo ? (sr, ch) => [new Fader({ sampleRate: sr, channels: ch, totalFrames: Math.round((f.duration || 0) * sr), fadeIn: fi, fadeOut: fo, curve: 'equal-power' })] : null });
      return { f, blob: r.blob, ext: AUDIO_OUT[o.fmt].ext, dur: r.duration };
    });
    const outputs = ok.map(r => ({ name: outName(r.f.name, '', r.ext), blob: r.blob, lead: videoLead(r.f), meta: `${durLabel(r.dur)} · ${fmtBytes(r.blob.size)}`, chip: r.ext.toUpperCase(), note: r.note }));
    return { title: outputs.length > 1 ? `Audio from ${outputs.length} videos is ready` : 'Your audio is ready', outputs, notes, zipName: 'audio' };
  },
  seo: SEO['video-to-mp3'],
});

// ---------------------------------------------------------------------------------------------- MP4 to GIF
const GIF_MAX_LEN = 30;
// Floyd-Steinberg dithering to a fixed palette. cache: Int16Array(32768) filled with -1, reused across frames.
function ditherFS(G, data, w, hh, palette, cache) {
  const out = new Uint8Array(w * hh);
  let e0 = new Float32Array((w + 2) * 3), e1 = new Float32Array((w + 2) * 3);
  for (let y = 0; y < hh; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4, k = (x + 1) * 3;
      const r = Math.max(0, Math.min(255, data[i] + e0[k])), g = Math.max(0, Math.min(255, data[i + 1] + e0[k + 1])), b = Math.max(0, Math.min(255, data[i + 2] + e0[k + 2]));
      const key = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);
      let idx = cache[key]; if (idx < 0) idx = cache[key] = G.nearestColorIndex(palette, [r, g, b]);
      out[y * w + x] = idx;
      const p = palette[idx], er = r - p[0], eg = g - p[1], eb = b - p[2];
      e0[k + 3] += er * 7 / 16; e0[k + 4] += eg * 7 / 16; e0[k + 5] += eb * 7 / 16;
      e1[k - 3] += er * 3 / 16; e1[k - 2] += eg * 3 / 16; e1[k - 1] += eb * 3 / 16;
      e1[k] += er * 5 / 16; e1[k + 1] += eg * 5 / 16; e1[k + 2] += eb * 5 / 16;
      e1[k + 3] += er / 16; e1[k + 4] += eg / 16; e1[k + 5] += eb / 16;
    }
    const t = e0; e0 = e1; e1 = t; e1.fill(0);
  }
  return out;
}
const same = (a, b) => { if (!a || !b || a.length !== b.length) return false; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false; return true; };

// The centred crop of a w × h frame for a shape ('orig', '1:1', '16:9', '9:16', '4:5')
function cropRect(w, hh, shape) {
  const r = { '1:1': 1, '16:9': 16 / 9, '9:16': 9 / 16, '4:5': 4 / 5 }[shape];
  if (!r) return { x: 0, y: 0, w, h: hh };
  let cw = w, ch = Math.round(w / r); if (ch > hh) { ch = hh; cw = Math.round(hh * r); }
  return { x: Math.round((w - cw) / 2), y: Math.round((hh - ch) / 2), w: cw, h: ch };
}
function OffscreenCanvasOr(w, hh) { if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, hh); const c = document.createElement('canvas'); c.width = w; c.height = hh; return c; }
// Meme-style caption: bold white text with a dark outline, wrapped to at most 3 lines
function drawCaption(c, text, w, hh, pos) {
  let size = Math.max(12, Math.round(Math.min(w, hh * 1.6) / 11));
  const lines = () => {
    c.font = `800 ${size}px Manrope, "Segoe UI", Arial, sans-serif`;
    const words = text.split(/\s+/), out = []; let line = '';
    for (const wd of words) { const t = line ? line + ' ' + wd : wd; if (c.measureText(t).width > w * 0.92 && line) { out.push(line); line = wd; } else line = t; }
    if (line) out.push(line); return out;
  };
  let L = lines(); while ((L.length > 3 || L.some(l => c.measureText(l).width > w * 0.94)) && size > 10) { size -= 2; L = lines(); }
  const lh = Math.round(size * 1.15), pad = Math.round(size * 0.45);
  const top = pos === 'top' ? pad : hh - pad - lh * L.length;
  c.textAlign = 'center'; c.textBaseline = 'top'; c.lineJoin = 'round';
  c.lineWidth = Math.max(2, size / 7); c.strokeStyle = '#000'; c.fillStyle = '#fff';
  L.forEach((l, i) => { const y = top + i * lh; c.strokeText(l, w / 2, y); c.fillText(l, w / 2, y); });
}
async function makeGif(f, o, range, signal, progress) {
  const M = await mb(); const G = await gifenc();
  const { start, end } = range, len = end - start, fps = Number(o.fps), speed = Number(o.speed);
  const n = Math.max(1, Math.round(len / speed * fps));
  // crop to a shape (centred), then scale to the chosen width
  const cr = cropRect(f.w, f.h, o.crop);
  const tw = o.width === 'orig' ? Math.min(cr.w, 1200) : Math.min(Number(o.width), cr.w);
  const w = Math.max(16, Math.round(tw)), hh = Math.max(16, Math.round(cr.h * w / cr.w));
  const k = w / cr.w, fullW = Math.max(16, Math.round(f.w * k)), fullH = Math.max(16, Math.round(f.h * k));
  const sx = Math.round(cr.x * k), sy = Math.round(cr.y * k);
  const caption = String(o.caption || '').trim().slice(0, 100);
  const needCanvas = !!caption || o.crop !== 'orig';
  const oc = needCanvas ? new OffscreenCanvasOr(w, hh) : null, octx = oc ? oc.getContext('2d', { willReadFrequently: true }) : null;
  const paint = wc => {
    if (!oc) return wc.canvas.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, w, hh).data;
    octx.drawImage(wc.canvas, sx, sy, w, hh, 0, 0, w, hh);
    if (caption) drawCaption(octx, caption, w, hh, o.capPos || 'bottom');
    return octx.getImageData(0, 0, w, hh).data;
  };
  const stored = o.dir !== 'forward';
  if (stored && n * w * hh > 160e6) throw new AppError('size', `Reverse and boomerang keep every frame in memory, and ${n} frames at ${dims(w, hh)} is too much. Choose a shorter part, a smaller width or fewer frames per second.`);
  const colors = Number(o.colors);
  const input = openInput(M, f.file);
  try {
    const v = await input.getPrimaryVideoTrack(); const first = await v.getFirstTimestamp();
    const sink = new M.CanvasSink(v, { width: oc ? fullW : w, height: oc ? fullH : hh, fit: 'fill', poolSize: 2 });
    const ts = Array.from({ length: n }, (_, i) => first + start + i * speed / fps);
    const read = paint;
    // one palette for the whole GIF from up to 12 frames: steadier colours, no flicker, smaller file
    let palette = null;
    if (o.palette === 'global') {
      progress(0.02, 'Choosing the colours…');
      const k = Math.min(12, n), pick = Array.from({ length: k }, (_, i) => ts[Math.floor((i + 0.5) * n / k)]);
      const step = Math.max(1, Math.round(Math.sqrt(w * hh * k / 400000)));
      const parts = [];
      for await (const wc of sink.canvasesAtTimestamps(pick)) {
        chk(signal); if (!wc) continue; const d = read(wc);
        const sub = new Uint8Array(Math.ceil(d.length / 4 / step) * 4);
        for (let i = 0, j = 0; i < d.length; i += 4 * step, j += 4) { sub[j] = d[i]; sub[j + 1] = d[i + 1]; sub[j + 2] = d[i + 2]; sub[j + 3] = 255; }
        parts.push(sub);
      }
      const all = new Uint8Array(parts.reduce((a, p) => a + p.length, 0)); let off = 0; for (const p of parts) { all.set(p, off); off += p.length; }
      palette = G.quantize(all, colors);
    }
    const enc = G.GIFEncoder();
    const repeat = o.loop === 'once' ? -1 : 0;
    const frameMs = i => Math.round((i + 1) * 100 / fps) * 10 - Math.round(i * 100 / fps) * 10; // whole hundredths, no drift
    let pending = null, written = 0, firstDone = false;
    const write = fr => { enc.writeFrame(fr.idx, w, hh, { palette: fr.pal, delay: fr.delay, repeat, first: !firstDone }); firstDone = true; written++; };
    // merges identical frames into one longer frame (saves space on still shots)
    const push = fr => {
      if (pending && pending.pal === fr.pal && same(pending.idx, fr.idx)) { pending.delay += fr.delay; return; }
      if (pending) write(pending); pending = fr;
    };
    const cache = palette ? new Int16Array(32768).fill(-1) : null;
    const frames = stored ? [] : null; let i = 0;
    for await (const wc of sink.canvasesAtTimestamps(ts)) {
      chk(signal);
      if (!wc) { i++; continue; }
      const d = read(wc);
      const pal = palette || G.quantize(d, colors);
      const idx = o.dither ? ditherFS(G, d, w, hh, pal, palette ? cache : new Int16Array(32768).fill(-1)) : G.applyPalette(d, pal);
      const fr = { idx, pal, delay: frameMs(i) };
      if (stored) frames.push(fr); else push(fr);
      i++;
      progress(0.05 + 0.9 * i / n, `Making frame ${i} of ${n}…`);
      if (i % 4 === 0) await new Promise(r => setTimeout(r, 0));
    }
    if (stored) {
      const seq = o.dir === 'reverse' ? frames.slice().reverse() : [...frames, ...frames.slice(1, -1).reverse()];
      seq.forEach((fr, k) => push({ ...fr, delay: frameMs(k) }));
    }
    if (pending) write(pending);
    if (!written) throw new AppError('decode', 'No frames could be read from this part of the video.');
    enc.finish();
    const total = stored && o.dir === 'boomerang' ? Math.max(1, 2 * n - 2) : n;
    return { blob: new Blob([enc.bytesView()], { type: 'image/gif' }), w, hh, frames: total, written, secs: total / fps };
  } finally { input.dispose(); }
}
const GIF = videoTool({
  id: 'mp4-to-gif', slug: 'mp4-to-gif', name: 'MP4 to GIF',
  blurb: 'Turn a part of any video into a smooth, looping GIF. Crop it, add a caption, and set the size and speed.', keywords: 'mp4 to gif video to gif convert gif maker animated gif from video mov webm caption text crop square meme', icon: 'vGif',
  multi: false, view: 'single',
  panel: api => mediaPanel(api, { title: 'Choose the part to turn into a GIF', range: true, maxLen: GIF_MAX_LEN, defaultLen: 5, help: `Drag the handles or type the start and end. A GIF can be up to ${GIF_MAX_LEN} seconds; 2 to 6 seconds works best.` }),
  cta: () => 'Make GIF', ctaIcon: 'vGif', working: 'Making your GIF…', downloadLabel: 'Download GIF',
  status: s => (s.files.length && s.ext.end ? `Part: ${fmtTime(s.ext.start, true)} to ${fmtTime(s.ext.end, true)} (${durLabel(s.ext.end - s.ext.start)})` : ''),
  options: [
    { key: 'crop', type: 'seg', label: 'Shape', value: 'orig', choices: [{ v: 'orig', t: 'Original' }, { v: '1:1', t: 'Square' }, { v: '16:9', t: 'Wide 16:9' }, { v: '9:16', t: 'Tall 9:16' }, { v: '4:5', t: 'Portrait 4:5' }], help: 'Crops from the centre of the picture.' },
    { key: 'caption', type: 'text', label: 'Caption (optional)', value: '', maxlength: 100, placeholder: 'Add text on the GIF', help: 'Bold white text with an outline, like a meme. Leave empty for no text.' },
    { key: 'capPos', type: 'seg', label: 'Caption position', value: 'bottom', showIf: o => String(o.caption || '').trim(), choices: [{ v: 'top', t: 'Top' }, { v: 'bottom', t: 'Bottom' }] },
    { key: 'width', type: 'select', label: 'Width', value: '480', choices: [{ v: '320', t: '320 px (small, chat apps)' }, { v: '480', t: '480 px (recommended)' }, { v: '640', t: '640 px' }, { v: '800', t: '800 px' }, { v: 'orig', t: 'Original width (up to 1200 px)' }], help: 'Height follows the video. Smaller GIFs load much faster.' },
    { key: 'fps', type: 'seg', label: 'Frames per second', value: '15', choices: [{ v: '10', t: '10' }, { v: '12', t: '12' }, { v: '15', t: '15', d: 'Smooth and compact. Best for most GIFs.' }, { v: '20', t: '20' }, { v: '25', t: '25', d: 'Smoothest, but the file is bigger.' }] },
    { key: 'speed', type: 'seg', label: 'Speed', value: '1', choices: [{ v: '0.5', t: '0.5×' }, { v: '1', t: 'Normal' }, { v: '1.5', t: '1.5×' }, { v: '2', t: '2×' }, { v: '3', t: '3×' }] },
    { key: 'dir', type: 'seg', label: 'Direction', value: 'forward', choices: [{ v: 'forward', t: 'Forward' }, { v: 'reverse', t: 'Reverse' }, { v: 'boomerang', t: 'Boomerang', d: 'Plays forward, then backward, for a seamless loop.' }] },
    { key: 'colors', type: 'seg', label: 'Colours', value: '256', choices: [{ v: '256', t: '256 (best)' }, { v: '128', t: '128' }, { v: '64', t: '64 (smaller)' }, { v: '32', t: '32 (smallest)' }] },
    { key: 'palette', type: 'seg', label: 'Colour palette', value: 'global', choices: [{ v: 'global', t: 'One palette', d: 'The same colours on every frame: no flicker and a smaller file. Best for most videos.' }, { v: 'frame', t: 'Per frame', d: 'Fresh colours for each frame. Better for videos whose colours change a lot.' }] },
    { key: 'dither', type: 'check', label: 'Smooth gradients (dithering)', value: true, help: 'Mixes dots of colour so skies and skin look smooth. Turn it off for flat graphics and a smaller file.' },
    { key: 'loop', type: 'seg', label: 'Loop', value: 'forever', choices: [{ v: 'forever', t: 'Forever' }, { v: 'once', t: 'Play once' }] },
  ],
  validate: s => { const st = s.ext; if (!(st.end > st.start)) return 'Choose the part of the video to use.'; if (st.end - st.start > GIF_MAX_LEN + 0.01) return `Choose a part of ${GIF_MAX_LEN} seconds or less.`; return null; },
  async run({ files, opts: o, ext, progress, signal }) {
    const f = files[0];
    try {
      const r = await makeGif(f, o, ext, signal, progress);
      const notes = [];
      if (r.blob.size > 15 * 1024 * 1024) notes.push(`This GIF is ${fmtBytes(r.blob.size)}. Many sites limit GIFs to 10 or 15 MB. For a smaller file, choose a smaller width, fewer frames per second, fewer colours or a shorter part.`);
      const view = h('div', { class: 'media-gif' }, h('img', { src: URL.createObjectURL(r.blob), alt: 'Your GIF' }));
      return {
        title: 'Your GIF is ready', panel: view, cleanup: () => URL.revokeObjectURL(view.firstChild.src),
        stats: [{ label: 'Size', value: fmtBytes(r.blob.size) }, { label: 'Dimensions', value: dims(r.w, r.hh) }, { label: 'Length', value: durLabel(r.secs), hint: `${r.frames} frames` }],
        outputs: [{ name: outName(f.name, '', 'gif'), blob: r.blob, preview: true, meta: `${dims(r.w, r.hh)} · ${fmtBytes(r.blob.size)}` }], notes,
      };
    } catch (e) { throw mapError(e, signal); }
  },
  seo: SEO['mp4-to-gif'],
});

// ---------------------------------------------------------------------------------------------- trimmer
const TRIM = videoTool({
  id: 'video-trimmer', slug: 'video-trimmer', name: 'Video Trimmer',
  blurb: 'Cut the start and end off a video and keep just the part you want, with no loss of quality.', keywords: 'trim video cut video online video cutter clip shorten trim mp4 mov webm frame by frame without losing quality start end', icon: 'vTrim',
  multi: false, view: 'single',
  panel: api => mediaPanel(api, { title: 'Choose the part to keep', range: true }),
  cta: () => 'Trim video', ctaIcon: 'vTrim', working: 'Trimming your video…', downloadLabel: 'Download video',
  status: s => (s.files.length && s.ext.end ? `Keeping ${fmtTime(s.ext.start, true)} to ${fmtTime(s.ext.end, true)} (${durLabel(s.ext.end - s.ext.start)})` : ''),
  options: [
    { key: 'mode', type: 'seg', label: 'Trim mode', value: 'fast', choices: [
      { v: 'fast', t: 'Fast, no quality loss', d: 'Copies the video as it is, so it takes seconds and keeps the original quality. The cut snaps to the nearest key frame, so it may start up to a few seconds early.' },
      { v: 'exact', t: 'Frame-exact', d: 'Starts and ends on exactly the frames you chose. The video is re-encoded, which takes longer.' },
    ] },
    { key: 'fmt', type: 'seg', label: 'Format', value: 'same', choices: [{ v: 'same', t: 'Same as original' }, { v: 'mp4', t: 'MP4' }, { v: 'webm', t: 'WebM' }] },
    { key: 'mute', type: 'check', label: 'Remove the sound', value: false },
  ],
  validate: s => (s.ext.end > s.ext.start + 0.05 ? null : 'Choose the part of the video to keep.'),
  async run({ files, opts: o, ext, progress, signal }) {
    const f = files[0], M = await mb(), info = f.info;
    const fmt = o.fmt === 'same' ? sameContainer(info) : o.fmt; const F = VIDEO_OUT[fmt];
    const af = await audioFor(info, fmt, o.mute || !info.hasAudio ? { discard: true } : {}), audio = af.audio;
    const onProgress = p => progress(p, `Trimming… ${Math.round(p * 100)}%`);
    let r, notes = [];
    if (o.mode === 'fast') {
      r = await convert({ file: f.file, out: F.make, mime: F.mime, trim: { start: ext.start, end: ext.end }, video: {}, audio, copy: { shiftTolerance: Infinity, boundaryPolicy: 'expand' }, signal, onProgress });
    } else {
      const codec = await needCodec(M, fmt, even(info.w), even(info.h));
      const vb = Math.max(info.vbitrate || 0, videoBitrate(info.w, info.h, info.fps || 30, 1));
      r = await convert({ file: f.file, out: F.make, mime: F.mime, trim: { start: ext.start, end: ext.end }, video: { codec, quality: Q(M, vb), forceTranscode: true }, audio, signal, onProgress });
    }
    notes.push(...r.notes); if (af.note) notes.push(af.note);
    let got = 0; try { got = (await probe(new File([r.blob], 'x.' + F.ext, { type: F.mime }))).duration; } catch (e) { /* ignore */ }
    const want = ext.end - ext.start;
    if (o.mode === 'fast' && got > want + 0.4) notes.push(`Fast mode starts at the nearest key frame, so the clip is ${durLabel(got)} instead of ${durLabel(want)}. Choose Frame-exact if the start has to be precise.`);
    return {
      title: 'Your video is trimmed',
      stats: [{ label: 'Length', value: durLabel(got || want), hint: `was ${durLabel(f.duration)}` }, { label: 'Size', value: fmtBytes(r.blob.size), hint: `was ${fmtBytes(f.size)}` }],
      outputs: [{ name: outName(f.name, 'trimmed', F.ext), blob: r.blob, lead: videoLead(f), meta: `${fmtTime(ext.start, true)} to ${fmtTime(ext.end, true)} · ${fmtBytes(r.blob.size)}` }], notes,
    };
  },
  seo: SEO['video-trimmer'],
});

// ---------------------------------------------------------------------------------------------- thumbnail extractor
const THUMB_SIZES = {
  orig: { t: 'Original size' }, hd: { t: '1920 × 1080 (Full HD)', w: 1920, h: 1080 }, yt: { t: '1280 × 720 (YouTube thumbnail)', w: 1280, h: 720 },
  w640: { t: '640 px wide', w: 640 }, w320: { t: '320 px wide', w: 320 }, sq: { t: '1080 × 1080 (square, Instagram)', w: 1080, h: 1080 },
};
const IMG_FMT = { jpg: { mime: 'image/jpeg', ext: 'jpg' }, png: { mime: 'image/png', ext: 'png' }, webp: { mime: 'image/webp', ext: 'webp' } };
const tName = t => { const m = Math.floor(t / 60), s = t - m * 60; return `${m}m${s.toFixed(s % 1 ? 1 : 0).replace('.', '_')}s`; };
function luma(canvas) {
  const c = canvas.getContext('2d', { willReadFrequently: true }), W = canvas.width, H = canvas.height;
  const d = c.getImageData(0, 0, W, H).data; let s = 0, n = 0;
  for (let i = 0; i < d.length; i += 4 * 97) { s += 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]; n++; }
  return n ? s / n : 0;
}
async function contactSheet(shots, w0, h0) {
  const cols = shots.length <= 4 ? 2 : shots.length <= 9 ? 3 : 4, rows = Math.ceil(shots.length / cols);
  const cw = 480, ch = Math.round(cw * h0 / w0), gap = 12, pad = 24, lab = 28;
  const W = pad * 2 + cols * cw + (cols - 1) * gap, H = pad * 2 + rows * (ch + lab) + (rows - 1) * gap;
  const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
  x.fillStyle = '#ffffff'; x.fillRect(0, 0, W, H); x.font = '600 16px system-ui, sans-serif'; x.fillStyle = '#1B2342'; x.textBaseline = 'middle';
  shots.forEach((s, i) => {
    const cx = pad + (i % cols) * (cw + gap), cy = pad + Math.floor(i / cols) * (ch + lab + gap);
    x.drawImage(s.canvas, cx, cy, cw, ch); x.fillText(fmtTime(s.t, true), cx, cy + ch + lab / 2);
  });
  return canvasBlob(c, 'image/jpeg', 0.9);
}
const THUMBS = videoTool({
  id: 'video-thumbnail-extractor', slug: 'video-thumbnail-extractor', name: 'Video Thumbnail Extractor',
  blurb: 'Save sharp still images from any video: pick exact frames, or grab evenly spaced shots in one go.', keywords: 'video thumbnail extractor extract frames from video video to jpg video to png frame grabber screenshot from video still image youtube thumbnail frame by frame', icon: 'vThumb',
  multi: false, view: 'single',
  panel: api => mediaPanel(api, { title: 'Pick frames (optional)', capture: true, maxCaptures: 50 }),
  cta: s => { const n = thumbTimes(s).length; return n ? `Save ${plural(n, 'image')}` : 'Save images'; }, ctaIcon: 'vThumb', working: 'Saving your images…', downloadLabel: 'Download image',
  status: s => { const n = thumbTimes(s).length; return s.files.length ? `${plural(n, 'image')} will be saved` : ''; },
  options: [
    { key: 'auto', type: 'seg', label: 'Automatic frames', value: 'even', choices: [
      { v: 'even', t: 'Evenly spaced', d: 'Spreads the shots across the whole video, skipping the very start and end.' },
      { v: 'every', t: 'Every few seconds' }, { v: 'none', t: 'Only my picks', d: 'Saves only the frames you picked above.' },
    ] },
    { key: 'count', type: 'number', label: 'How many', value: 6, min: 1, max: 60, step: 1, showIf: o => o.auto === 'even' },
    { key: 'every', type: 'number', label: 'Every', value: 10, min: 0.5, max: 3600, step: 0.5, suffix: 'seconds', showIf: o => o.auto === 'every' },
    { key: 'size', type: 'select', label: 'Image size', value: 'orig', choices: Object.entries(THUMB_SIZES).map(([v, x]) => ({ v, t: x.t })), help: 'Fixed sizes fill the whole frame and trim the edges if the shape differs.' },
    { key: 'fmt', type: 'seg', label: 'Image format', value: 'jpg', choices: [{ v: 'jpg', t: 'JPG', d: 'Small files, best for photos and YouTube thumbnails.' }, { v: 'png', t: 'PNG', d: 'Lossless. Larger files.' }, { v: 'webp', t: 'WebP', d: 'Small files for websites.' }] },
    { key: 'quality', type: 'range', label: 'Quality', value: 92, min: 50, max: 100, step: 1, format: v => v + '%', showIf: o => o.fmt !== 'png' },
    { key: 'skipDark', type: 'check', label: 'Skip black frames', value: true, help: 'Automatic shots that land on a black frame, like a fade, move forward a little to find a picture.' },
    { key: 'sheet', type: 'check', label: 'Also make a contact sheet', value: false, help: 'One extra image with all the shots in a grid and their times, handy for reviewing a video at a glance.' },
  ],
  validate: s => {
    const o = s.opts;
    if (o.auto === 'even' && !(Number.isInteger(Number(o.count)) && o.count >= 1 && o.count <= 60)) return { key: 'count', msg: 'Enter a whole number from 1 to 60.' };
    if (o.auto === 'every' && !(Number(o.every) >= 0.5)) return { key: 'every', msg: 'Enter 0.5 seconds or more.' };
    const n = thumbTimes(s).length;
    if (!n) return 'Pick at least one frame, or choose automatic frames.';
    if (n > 200) return `That would make ${n} images. The limit is 200, so choose a longer gap or fewer shots.`;
    return null;
  },
  async run({ files, opts: o, ext, progress, signal }) {
    const f = files[0], M = await mb(), fm = IMG_FMT[o.fmt], sz = THUMB_SIZES[o.size];
    const picks = new Set(ext.captures || []), times = thumbTimes({ files, opts: o, ext });
    const input = openInput(M, f.file); const outputs = [], shots = [], notes = [];
    try {
      const v = await input.getPrimaryVideoTrack(), first = await v.getFirstTimestamp();
      const sink = new M.CanvasSink(v, sz.w && sz.h ? { width: sz.w, height: sz.h, fit: 'cover', poolSize: 0 } : sz.w ? { width: Math.min(sz.w, f.w), poolSize: 0 } : { poolSize: 0 });
      let i = 0, webpFell = false;
      for (let t of times) {
        chk(signal); progress(i / times.length, `Saving image ${i + 1} of ${times.length}…`);
        let wc = await sink.getCanvas(first + t);
        if (wc && o.skipDark && !picks.has(t)) {
          for (let k = 0; k < 6 && luma(wc.canvas) < 14 && t + 0.5 < f.duration; k++) { t = Math.round((t + 0.5) * 10) / 10; wc = await sink.getCanvas(first + t) || wc; }
        }
        if (!wc) { i++; continue; }
        let blob = await canvasBlob(wc.canvas, fm.mime, o.fmt === 'png' ? undefined : Number(o.quality) / 100);
        let e2 = fm.ext; if (o.fmt === 'webp' && blob.type !== 'image/webp') { webpFell = true; e2 = 'png'; }
        outputs.push({ name: `${baseName(f.name)}-${tName(t)}.${e2}`, blob, preview: true, meta: `${fmtTime(t, true)} · ${dims(wc.canvas.width, wc.canvas.height)} · ${fmtBytes(blob.size)}`, chip: picks.has(t) ? 'your pick' : null, chipKind: 'good' });
        if (o.sheet) { const c = document.createElement('canvas'); c.width = Math.min(480, wc.canvas.width); c.height = Math.round(c.width * wc.canvas.height / wc.canvas.width); c.getContext('2d').drawImage(wc.canvas, 0, 0, c.width, c.height); shots.push({ t, canvas: c }); }
        i++;
      }
      if (!outputs.length) throw new AppError('decode', 'No frames could be read from this video.');
      if (webpFell) notes.push('This browser cannot save WebP, so the images were saved as PNG.');
      if (o.sheet && shots.length) { const b = await contactSheet(shots, shots[0].canvas.width, shots[0].canvas.height); outputs.push({ name: `${baseName(f.name)}-contact-sheet.jpg`, blob: b, preview: true, meta: `${shots.length} shots · ${fmtBytes(b.size)}`, chip: 'contact sheet' }); }
    } catch (e) { throw mapError(e, signal); }
    finally { input.dispose(); }
    return { title: outputs.length > 1 ? `${outputs.length} images saved from your video` : 'Your image is ready', outputs, notes, zipName: baseName(f.name) + '-frames' };
  },
  seo: SEO['video-thumbnail-extractor'],
});
function thumbTimes(s) {
  const f = s.files[0]; if (!f) return [];
  const D = f.duration || 0, o = s.opts, out = new Set((s.ext && s.ext.captures) || []);
  if (o.auto === 'even') { const n = Math.min(60, Math.max(1, Math.round(Number(o.count) || 1))); for (let i = 0; i < n; i++) out.add(Math.round(D * (i + 0.5) / n * 10) / 10); }
  if (o.auto === 'every') { const step = Number(o.every); if (step >= 0.5) for (let t = 0; t < D - 0.05 && out.size <= 201; t += step) out.add(Math.round(t * 10) / 10); }
  return [...out].filter(t => t >= 0 && t <= D).sort((a, b) => a - b);
}

// ---------------------------------------------------------------------------------------------- resolution converter
const SHAPES = { keep: 0, '16:9': 16 / 9, '9:16': 9 / 16, '1:1': 1, '4:5': 4 / 5 };
export function targetSize(info, o) {
  const r = SHAPES[o.shape] || 0;
  if (o.res === 'custom') return { w: even(Number(o.cw)), h: even(Number(o.ch)) };
  const short = Number(o.res);
  if (!r) return scaleShort(info.w, info.h, short, o.up);
  const w = r >= 1 ? short * r : short, hh = r >= 1 ? short : short / r;
  if (!o.up && Math.min(w, hh) > Math.min(info.w, info.h)) { const k = Math.min(info.w, info.h) / Math.min(w, hh); return { w: even(w * k), h: even(hh * k) }; }
  return { w: even(w), h: even(hh) };
}
const RESIZE = videoTool({
  id: 'video-resolution-converter', slug: 'video-resolution-converter', name: 'Video Resolution Converter',
  blurb: 'Change a video to 4K, 1080p, 720p, 480p or any size, or reshape it for TikTok, Reels and YouTube Shorts.', keywords: 'video resolution converter change video resolution resize video 1080p 720p 4k 480p 4k to 1080p 1080p to 720p scale aspect ratio 9:16 16:9 1:1 4:5 tiktok reels shorts instagram frame rate fps', icon: 'vRes',
  multi: true, maxFiles: 5, view: 'list', listNote: 'Every video gets the same size and settings.',
  cta: s => `Convert ${plural(s.files.length, 'video')}`, ctaIcon: 'vRes', working: 'Converting your videos…', downloadLabel: 'Download video',
  status: s => { if (!s.files.length) return ''; const t = s.opts.res === 'custom' && !(s.opts.cw > 0 && s.opts.ch > 0) ? null : targetSize(s.files[0].info, s.opts); return t ? `New size: ${dims(t.w, t.h)}` + (s.files.length > 1 ? ' (for the first video)' : '') : ''; },
  options: [
    { key: 'res', type: 'select', label: 'Resolution', value: '1080', choices: [...RES, { v: 'custom', t: 'Custom size' }], help: 'For wide and tall videos alike, 1080p means the shorter side becomes 1080 pixels.' },
    { key: 'cw', type: 'number', label: 'Width', value: 1280, min: 64, max: 7680, step: 2, suffix: 'px', showIf: o => o.res === 'custom' },
    { key: 'ch', type: 'number', label: 'Height', value: 720, min: 64, max: 4320, step: 2, suffix: 'px', showIf: o => o.res === 'custom' },
    { key: 'shape', type: 'seg', label: 'Shape', value: 'keep', showIf: o => o.res !== 'custom', choices: [
      { v: 'keep', t: 'Keep original' }, { v: '16:9', t: '16:9 YouTube', d: 'Widescreen, for YouTube and TVs.' }, { v: '9:16', t: '9:16 TikTok / Reels', d: 'Tall, for TikTok, Instagram Reels and YouTube Shorts.' },
      { v: '1:1', t: '1:1 Square', d: 'Square, for Instagram and Facebook feeds.' }, { v: '4:5', t: '4:5 Instagram post', d: 'Portrait, for Instagram feed posts.' },
    ] },
    { key: 'fit', type: 'seg', label: 'When the shape changes', value: 'contain', showIf: o => o.res === 'custom' || o.shape !== 'keep', choices: [
      { v: 'contain', t: 'Fit with bars', d: 'Shows the whole picture and adds black bars where it does not fill the frame.' },
      { v: 'cover', t: 'Fill and crop', d: 'Fills the whole frame and trims the edges that do not fit.' },
      { v: 'fill', t: 'Stretch', d: 'Fills the frame by stretching the picture. People and logos may look squashed.' },
    ] },
    { key: 'up', type: 'check', label: 'Allow making videos larger', value: false, help: 'Off: videos already smaller than the target keep their size, because upscaling adds file size without adding detail.' },
    { key: 'rfps', type: 'select', label: 'Frame rate', value: 'keep', choices: [{ v: 'keep', t: 'Keep the original' }, { v: '60', t: 'Up to 60 fps' }, { v: '30', t: 'Up to 30 fps' }, { v: '25', t: 'Up to 25 fps' }, { v: '24', t: 'Up to 24 fps (film look)' }], help: 'Only lowers the frame rate. 30 fps suits most social posts and makes smaller files.' },
    { key: 'fmt', type: 'seg', label: 'Format', value: 'mp4', choices: [{ v: 'mp4', t: 'MP4' }, { v: 'webm', t: 'WebM' }] },
    { key: 'quality', type: 'seg', label: 'Quality', value: 'high', choices: [{ v: 'high', t: 'High', d: 'Looks as good as the original at the new size.' }, { v: 'standard', t: 'Standard', d: 'A smaller file with good quality.' }] },
  ],
  validate: s => {
    const o = s.opts;
    if (o.res === 'custom') {
      if (!(Number(o.cw) >= 64 && Number(o.cw) <= 7680)) return { key: 'cw', msg: 'Enter a width from 64 to 7,680 pixels.' };
      if (!(Number(o.ch) >= 64 && Number(o.ch) <= 4320)) return { key: 'ch', msg: 'Enter a height from 64 to 4,320 pixels.' };
    }
    return null;
  },
  async run({ files, opts: o, progress, signal }) {
    const M = await mb();
    const custom = o.res === 'custom', fit = custom || o.shape !== 'keep' ? o.fit : 'fill';
    const { ok, notes } = await eachMedia(files, progress, signal, 'Converting', async (f, i, p) => {
      const t = targetSize(f.info, o), codec = await needCodec(M, o.fmt, t.w, t.h);
      const fps = f.info.fps || 30, outFps = o.rfps && o.rfps !== 'keep' && fps > +o.rfps + 0.5 ? +o.rfps : 0;
      const vb = videoBitrate(t.w, t.h, outFps || fps, o.quality === 'high' ? 1.1 : 0.65);
      const af = await audioFor(f.info, o.fmt, {});
      const r = await convert({ file: f.file, out: VIDEO_OUT[o.fmt].make, mime: VIDEO_OUT[o.fmt].mime, video: { width: t.w, height: t.h, fit, frameRate: outFps || undefined, codec, quality: Q(M, vb), forceTranscode: true }, audio: af.audio, signal, onProgress: p });
      if (af.note) r.notes.push(af.note);
      const kept = !o.up && t.w === even(f.info.w) && t.h === even(f.info.h) && o.shape === 'keep' && !custom;
      return { f, blob: r.blob, t, notes: r.notes, kept };
    });
    const outputs = ok.map(r => {
      if (r.kept) notes.push(Math.min(r.f.info.w, r.f.info.h) >= Number(o.res) ? `${r.f.name} is already ${dims(r.f.info.w, r.f.info.h)}, so its size did not change. It was still re-encoded with the quality you chose.` : `${r.f.name} is ${dims(r.f.info.w, r.f.info.h)}, smaller than ${o.res}p, so it kept its size. Turn on Allow making videos larger to upscale it.`);
      notes.push(...r.notes);
      return { name: outName(r.f.name, `${r.t.w}x${r.t.h}`, VIDEO_OUT[o.fmt].ext), blob: r.blob, lead: videoLead(r.f), meta: `${dims(r.f.info.w, r.f.info.h)} → ${dims(r.t.w, r.t.h)} · ${fmtBytes(r.blob.size)}` };
    });
    return { title: outputs.length > 1 ? `${outputs.length} videos converted` : 'Your video is converted', outputs, notes, zipName: 'resized-videos' };
  },
  seo: SEO['video-resolution-converter'],
});

export const VIDEO_TOOLS = [COMPRESS, TO_MP3, GIF, TRIM, THUMBS, RESIZE];
export { vstatus, videoLead, Q };
