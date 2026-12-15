// Audio tools: trimmer, converter, speed changer and volume booster. Runs in the browser (media-lib.js + media-dsp.js).
import { AppError, fmtBytes, plural, baseName, h } from '../core.js';
import {
  mb, admitMedia, convert, audioJob, scanAudio, ensureMp3, checkAudioFormat, AUDIO_OUT, VIDEO_OUT, sameContainer, sampleProcessor,
  fmtTime, durLabel, outName, acodecLabel, mapError,
} from './media-lib.js';
import { Gain, Limiter, Fader, TimeStretcher, Resampler, LoudnessMeter, dbToGain } from './media-dsp.js';
import { mediaPanel } from './media-ui.js';
import { eachMedia, AUDIO_FMT_CHOICES, BITRATES, lossy, videoLead, Q, audioFor } from './media-video.js';
import { SEO } from './media-seo.js';

const AUDIO_PICK = 'audio/*,.mp3,.m4a,.aac,.wav,.flac,.ogg,.oga,.opus,.weba,.aif,.aiff,.caf';
const MAX_AUDIO = 1024 ** 3;
const VIDEO_ALSO = 'video/*,.mp4,.m4v,.mov,.webm,.mkv';
const sum = (fs, k) => fs.reduce((n, f) => n + (f[k] || 0), 0);
const astatus = s => (s.files.length ? `${plural(s.files.length, 'audio file')} · ${durLabel(sum(s.files, 'duration'))} · ${fmtBytes(sum(s.files, 'size'))}` : '');
const audioTool = o => ({
  accept: 'media', pickAccept: AUDIO_PICK, hint: 'MP3, WAV, M4A, AAC, FLAC or OGG', noun: 'audio file', nouns: 'audio files', nounOne: 'audio file',
  maxBytes: MAX_AUDIO, maxTotal: 2 * 1024 ** 3, reorder: false, admit: admitMedia({ kinds: ['audio'] }), status: astatus, ...o,
});
// The format a file keeps when the tool leaves the format alone
const SAME = { mp3: 'mp3', aac: 'm4a', opus: 'ogg', vorbis: 'ogg', flac: 'flac' };
const sameFmt = info => SAME[info.acodec] || (String(info.acodec || '').startsWith('pcm') ? 'wav' : 'mp3');
// Sound taken from a video comes out as MP3 when the format is left on Same as original, since that plays everywhere.
const resolveFmt = (o, f) => (o.fmt !== 'same' ? o.fmt : f.kind === 'video' ? 'mp3' : sameFmt(f.info));
const SAME_CHOICE = { v: 'same', t: 'Same as original', d: 'MP3 stays MP3, M4A stays M4A, WAV stays WAV, FLAC stays FLAC. Other formats become MP3.' };
const fmtOpt = (extra = []) => ({ key: 'fmt', type: 'seg', label: 'Format', value: 'same', choices: [SAME_CHOICE, ...AUDIO_FMT_CHOICES, ...extra] });
const brOpt = { key: 'bitrate', type: 'select', label: 'Quality', value: '192', choices: BITRATES, showIf: o => o.fmt === 'same' || lossy(o.fmt), help: 'Applies to MP3, M4A and OGG. 192 kbps sounds great for music; 128 kbps is plenty for speech.' };
// Song details for formats that store them (not WAV). The title is each file's name.
const TAG_OPTS = [
  { key: 'tags', type: 'check', label: 'Add song details (artist and album)', value: false, showIf: o => o.fmt !== 'wav', help: 'Music apps and car stereos show these. The title is the file name.' },
  { key: 'artist', type: 'text', label: 'Artist', value: '', maxlength: 120, placeholder: 'Optional', showIf: o => o.tags && o.fmt !== 'wav' },
  { key: 'album', type: 'text', label: 'Album', value: '', maxlength: 120, placeholder: 'Optional', showIf: o => o.tags && o.fmt !== 'wav' },
];
function tagsFor(o, f) {
  const t = { title: baseName(f.name) };
  if (o.tags) { const a = String(o.artist || '').trim(), b = String(o.album || '').trim(); if (a) t.artist = a; if (b) t.album = b; }
  return t;
}
async function prepFmt(fmt) { if (fmt === 'mp3') await ensureMp3(); else if (AUDIO_OUT[fmt]) await checkAudioFormat(fmt); }
const extOf = fmt => (fmt === 'm4r' ? 'm4r' : AUDIO_OUT[fmt].ext);
const audioLead = f => (f.kind === 'video' ? videoLead(f) : null);

// ---------------------------------------------------------------------------------------------- trimmer
AUDIO_OUT.m4r = { ...AUDIO_OUT.m4a, label: 'iPhone ringtone', ext: 'm4r', mime: 'audio/mp4' };
const COPY_FMT = { mp3: 'mp3', aac: 'm4a', flac: 'flac' };
const TRIM = audioTool({
  id: 'audio-trimmer', slug: 'audio-trimmer', name: 'Audio Trimmer',
  blurb: 'Cut a song, podcast or the sound of a video. Keep a part or cut one out, add fades, make ringtones.', keywords: 'audio trimmer cut mp3 online mp3 cutter trim audio audio cutter ringtone maker m4r song cutter remove part of audio cut audio from video fade in fade out wav m4a', icon: 'aTrim',
  multi: false, view: 'single',
  pickAccept: AUDIO_PICK + ',' + VIDEO_ALSO, hint: 'MP3, WAV, M4A, FLAC, OGG, or the sound from a video',
  admit: admitMedia({ kinds: ['audio', 'video'], needVideoDecode: false, needAudio: true }),
  panel: api => mediaPanel(api, { title: 'Choose a part of the audio', range: true, help: 'Drag the handles on the waveform, type exact times, or play the audio and use Set start here and Set end here. With a handle focused, arrow keys move it by 0.1 seconds and Shift plus arrow keys by 1 second.' }),
  cta: s => (s.opts.mode === 'remove' ? 'Cut out the part' : 'Trim audio'), ctaIcon: 'aTrim', working: 'Trimming your audio…', downloadLabel: 'Download audio',
  status: s => {
    if (!s.files.length || !s.ext.end) return '';
    const D = s.files[0].duration || 0, a = s.ext.start, b = s.ext.end;
    return s.opts.mode === 'remove' ? `Removing ${fmtTime(a, true)} to ${fmtTime(b, true)}, keeping ${durLabel(D - (b - a))}` : `Keeping ${fmtTime(a, true)} to ${fmtTime(b, true)} (${durLabel(b - a)})`;
  },
  options: [
    { key: 'mode', type: 'seg', label: 'What to do with the selected part', value: 'keep', choices: [
      { v: 'keep', t: 'Keep it', d: 'Saves only the selected part.' },
      { v: 'remove', t: 'Remove it', d: 'Cuts the selected part out and joins the rest smoothly, for example to drop an ad, a cough or a mistake from the middle.' },
    ] },
    { key: 'fadeIn', type: 'range', label: 'Fade in', value: 0, min: 0, max: 10, step: 0.5, format: v => (v ? v + ' s' : 'Off') },
    { key: 'fadeOut', type: 'range', label: 'Fade out', value: 0, min: 0, max: 10, step: 0.5, format: v => (v ? v + ' s' : 'Off') },
    fmtOpt([{ v: 'm4r', t: 'iPhone ringtone', d: 'An M4R file of up to 40 seconds. Add it to your iPhone with Finder or iTunes, or with GarageBand on the phone.' }]),
    brOpt,
  ],
  validate: s => {
    const st = s.ext;
    if (!(st.end > st.start + 0.05)) return 'Choose a part of the audio.';
    const D = s.files[0] ? s.files[0].duration || 0 : 0, keep = s.opts.mode === 'remove' ? D - (st.end - st.start) : st.end - st.start;
    if (s.opts.mode === 'remove' && keep < 0.1) return 'That would remove the whole file. Choose a smaller part to cut out.';
    if (s.opts.fmt === 'm4r' && keep > 40.05) return `iPhone ringtones can be up to 40 seconds, and this would be ${durLabel(keep)}. Choose a shorter part.`;
    return null;
  },
  async run({ files, opts: o, ext, progress, signal }) {
    const f = files[0], fmt = resolveFmt(o, f);
    await prepFmt(fmt === 'm4r' ? 'm4a' : fmt);
    const remove = o.mode === 'remove', D = f.duration || 0;
    const len = remove ? D - (ext.end - ext.start) : ext.end - ext.start, fades = Number(o.fadeIn) > 0 || Number(o.fadeOut) > 0;
    const ranges = remove ? [[0, ext.start], [ext.end, D + 1]].filter(([a, b]) => b - a > 0.01) : null;
    const copyOk = o.fmt === 'same' && !fades && !remove && f.kind !== 'video' && COPY_FMT[f.info.acodec];
    const onProgress = p => progress(p, `Trimming… ${Math.round(p * 100)}%`);
    let blob, how = '';
    // Same format with no fades: copy the audio as it is, so the quality stays exactly the same.
    if (copyOk) {
      const F = AUDIO_OUT[COPY_FMT[f.info.acodec]];
      const r = await convert({ file: f.file, out: F.make, mime: F.mime, trim: { start: ext.start, end: ext.end }, audio: {}, video: { discard: true }, copy: { shiftTolerance: Infinity }, signal, onProgress });
      blob = r.blob; how = 'Copied without re-encoding, so the quality is unchanged.';
    } else {
      const out = fmt === 'm4r' ? 'm4a' : fmt;
      const r = await audioJob({
        file: f.file, start: ext.start, end: ext.end, ranges, fmt: out, bitrate: Number(o.bitrate) * 1000, signal, onProgress, total: len, tags: { title: baseName(f.name) },
        stages: fades ? (sr, ch) => [new Fader({ sampleRate: sr, channels: ch, totalFrames: Math.round(len * sr), fadeIn: Number(o.fadeIn), fadeOut: Number(o.fadeOut), curve: 'equal-power' })] : null,
      });
      blob = fmt === 'm4r' ? new Blob([r.blob], { type: 'audio/mp4' }) : r.blob;
    }
    const e2 = copyOk ? AUDIO_OUT[COPY_FMT[f.info.acodec]].ext : extOf(fmt);
    return {
      title: 'Your audio is trimmed',
      stats: [{ label: 'Length', value: durLabel(len), hint: `was ${durLabel(f.duration)}` }, { label: 'Size', value: fmtBytes(blob.size), hint: `was ${fmtBytes(f.size)}` }],
      outputs: [{ name: outName(f.name, fmt === 'm4r' ? '' : remove ? 'cut' : 'trimmed', e2), blob, meta: `${remove ? 'Without ' : ''}${fmtTime(ext.start, true)} to ${fmtTime(ext.end, true)} · ${fmtBytes(blob.size)}`, note: how || null }],
      notes: fmt === 'm4r' ? ['To use the ringtone on an iPhone, connect it to a computer and drag the file onto the phone in Finder or iTunes, or open it in GarageBand on the phone and share it as a ringtone.'] : [],
    };
  },
  seo: SEO['audio-trimmer'],
});

// ---------------------------------------------------------------------------------------------- loudness helpers (converter + booster)
const TARGETS = [
  { v: '-14', t: '-14 LUFS (Spotify, YouTube, Apple Music)' }, { v: '-16', t: '-16 LUFS (podcasts, Apple Podcasts)' },
  { v: '-11', t: '-11 LUFS (loud: club, TikTok, Reels)' }, { v: '-19', t: '-19 LUFS (audiobooks, quiet speech)' }, { v: '-23', t: '-23 LUFS (TV and broadcast, EBU R128)' },
];
async function measure(f, signal, onP) {
  const r = await scanAudio({ file: f.file, signal, onProgress: onP, total: f.duration, meters: (sr, ch) => [new LoudnessMeter({ sampleRate: sr, channels: ch })] });
  return r.meters[0].result();
}
const fmtLufs = v => (isFinite(v) ? `${v.toFixed(1)} LUFS` : 'silent');
const fmtDb = v => (isFinite(v) ? `${v > 0 ? '+' : ''}${v.toFixed(1)} dB` : '–');

// ---------------------------------------------------------------------------------------------- converter
const CONVERT = audioTool({
  id: 'audio-converter', slug: 'audio-converter', name: 'Audio Converter',
  blurb: 'Convert audio between MP3, M4A, WAV, FLAC and OGG. Many files at once, with quality and loudness controls.', keywords: 'audio converter convert mp3 wav to mp3 m4a to mp3 flac to mp3 mp3 to wav ogg aac opus aiff batch convert audio files', icon: 'aConvert',
  multi: true, maxFiles: 20, view: 'list', listNote: 'Every file is converted with the same settings.',
  cta: s => `Convert ${plural(s.files.length, 'file')}`, ctaIcon: 'aConvert', working: 'Converting your audio…', downloadLabel: 'Download audio',
  options: [
    { key: 'fmt', type: 'seg', label: 'Convert to', value: 'mp3', choices: AUDIO_FMT_CHOICES },
    { ...brOpt, showIf: o => lossy(o.fmt) },
    { key: 'channels', type: 'seg', label: 'Channels', value: 'keep', choices: [{ v: 'keep', t: 'Same as original' }, { v: '2', t: 'Stereo' }, { v: '1', t: 'Mono', d: 'One channel. Half the size, good for speech.' }] },
    { key: 'rate', type: 'select', label: 'Sample rate', value: 'keep', showIf: o => o.fmt !== 'ogg', choices: [{ v: 'keep', t: 'Same as original' }, { v: '44100', t: '44.1 kHz (CD, music)' }, { v: '48000', t: '48 kHz (video)' }, { v: '32000', t: '32 kHz' }, { v: '22050', t: '22.05 kHz (small, speech)' }] },
    { key: 'norm', type: 'check', label: 'Even out loudness', value: false, help: 'Brings every file to the same loudness, so a playlist or a set of recordings plays at one level. Uses a limiter, so nothing distorts.' },
    { key: 'target', type: 'select', label: 'Loudness target', value: '-14', choices: TARGETS, showIf: o => o.norm },
    ...TAG_OPTS,
  ],
  async run({ files, opts: o, progress, signal }) {
    await prepFmt(o.fmt);
    const { ok, notes } = await eachMedia(files, progress, signal, 'Converting', async (f, i, p) => {
      let gainDb = 0;
      if (o.norm) { const L = await measure(f, signal, x => p(x * 0.3)); if (isFinite(L.integrated)) gainDb = Math.max(-30, Math.min(30, Number(o.target) - L.integrated)); }
      const r = await audioJob({
        file: f.file, fmt: o.fmt, bitrate: Number(o.bitrate) * 1000, channels: o.channels === 'keep' ? 0 : Number(o.channels), sampleRate: o.rate === 'keep' ? 0 : Number(o.rate),
        signal, onProgress: x => p(o.norm ? 0.3 + x * 0.7 : x), total: f.duration, tags: tagsFor(o, f),
        stages: o.norm ? (sr, ch) => [new Gain({ channels: ch, db: gainDb, inPlace: true }), new Limiter({ sampleRate: sr, channels: ch, ceilingDb: -1 })] : null,
      });
      return { f, blob: r.blob, r, gainDb };
    });
    const outputs = ok.map(x => ({
      name: outName(x.f.name, '', AUDIO_OUT[o.fmt].ext), blob: x.blob, meta: `${acodecLabel(x.f.info.acodec)} → ${AUDIO_OUT[o.fmt].label} · ${durLabel(x.r.duration)} · ${fmtBytes(x.blob.size)}`,
      chip: o.norm ? fmtDb(x.gainDb) : null,
    }));
    return { title: outputs.length > 1 ? `${outputs.length} files converted` : 'Your audio is converted', outputs, notes, zipName: 'converted-audio' };
  },
  seo: SEO['audio-converter'],
});

// ---------------------------------------------------------------------------------------------- speed changer
const semis = v => (v > 0 ? `+${v}` : String(v));
const SPEED = audioTool({
  id: 'audio-speed-changer', slug: 'audio-speed-changer', name: 'Audio Speed Changer',
  blurb: 'Speed up or slow down any audio from 0.25× to 4×, keep the natural pitch, or shift the pitch on its own.', keywords: 'audio speed changer speed up audio slow down audio slow down song change speed without changing pitch tempo changer pitch shifter sped up slowed playback speed', icon: 'aSpeed',
  multi: false, view: 'single',
  panel: api => mediaPanel(api, {
    title: 'Preview', preview: (media, S, el) => {
      el.append(h('p', { class: 'help' }, 'Press play to hear the new speed. The pitch change is applied when you save.'));
      const sync = S2 => { const o = S2.opts; try { media.playbackRate = Number(o.speed); media.preservesPitch = !!o.keep; media.webkitPreservesPitch = !!o.keep; } catch (e) { /* ignore */ } };
      sync(S); media.addEventListener('play', () => sync(api.S));
    }, previewUpdate: (media, S) => { try { media.playbackRate = Number(S.opts.speed); media.preservesPitch = !!S.opts.keep; } catch (e) { /* ignore */ } },
  }),
  cta: () => 'Change speed', ctaIcon: 'aSpeed', working: 'Changing the speed…', downloadLabel: 'Download audio',
  status: s => { const f = s.files[0]; return f ? `New length: ${durLabel(f.duration / Number(s.opts.speed))} (was ${durLabel(f.duration)})` : ''; },
  options: [
    { key: 'speed', type: 'range', label: 'Speed', value: 1.25, min: 0.25, max: 4, step: 0.05, format: v => `${Number(v).toFixed(2).replace(/0$/, '')}×`, help: 'Below 1× slows it down, above 1× speeds it up. 1.25× to 1.5× is popular for podcasts and lectures.' },
    { key: 'keep', type: 'check', label: 'Keep the original pitch', value: true, help: 'On: voices sound natural at any speed. Off: like a record player, faster sounds higher and slower sounds deeper (nightcore and slowed effects).' },
    { key: 'pitch', type: 'range', label: 'Pitch shift', value: 0, min: -12, max: 12, step: 1, showIf: o => o.keep, format: v => (Number(v) ? `${semis(Number(v))} semitones` : 'None'), help: 'Moves the pitch up or down without changing the speed. 12 semitones is one octave.' },
    fmtOpt(), brOpt,
  ],
  validate: s => (Number(s.opts.speed) === 1 && (!s.opts.keep || !Number(s.opts.pitch)) ? { key: 'speed', msg: 'Choose a speed other than 1×, or add a pitch shift.' } : null),
  async run({ files, opts: o, progress, signal }) {
    const f = files[0], fmt = resolveFmt(o, f), sp = Number(o.speed), semi = o.keep ? Number(o.pitch) : 0;
    await prepFmt(fmt);
    const r = await audioJob({
      file: f.file, fmt, bitrate: Number(o.bitrate) * 1000, signal, total: f.duration, tags: { title: baseName(f.name) },
      onProgress: p => progress(p, `Processing… ${Math.round(p * 100)}%`),
      stages: (sr, ch) => [o.keep ? new TimeStretcher({ sampleRate: sr, channels: ch, tempo: sp, pitch: Math.pow(2, semi / 12) }) : new Resampler({ channels: ch, ratio: 1 / sp })],
    }).catch(e => { throw mapError(e, signal); });
    const tag = `${String(sp).replace('.', '_')}x` + (semi ? `-${semis(semi).replace('+', 'up').replace('-', 'down')}` : '');
    return {
      title: 'Your audio is ready',
      stats: [{ label: 'Speed', value: `${sp}×`, hint: o.keep ? (semi ? `pitch ${semis(semi)} semitones` : 'pitch kept') : 'pitch follows speed' }, { label: 'Length', value: durLabel(r.duration), hint: `was ${durLabel(f.duration)}` }],
      outputs: [{ name: outName(f.name, tag, extOf(fmt)), blob: r.blob, meta: `${durLabel(r.duration)} · ${fmtBytes(r.blob.size)}` }],
    };
  },
  seo: SEO['audio-speed-changer'],
});

// ---------------------------------------------------------------------------------------------- volume booster
const BOOST = audioTool({
  id: 'audio-volume-booster', slug: 'audio-volume-booster', name: 'Audio Volume Booster',
  blurb: 'Make quiet audio and videos louder without distortion, normalize them for Spotify, YouTube and podcasts, or turn them down.', keywords: 'audio volume booster increase mp3 volume make audio louder increase video volume amplify audio normalize audio loudness lufs make quieter', icon: 'aBoost',
  hint: 'MP3, WAV, M4A, FLAC, OGG, or an MP4, MOV or WebM video', pickAccept: AUDIO_PICK + ',video/*,.mp4,.mov,.webm,.mkv,.m4v', noun: 'file', nouns: 'files', nounOne: 'file',
  maxBytes: 2 * 1024 ** 3, maxTotal: 4 * 1024 ** 3,
  admit: admitMedia({ kinds: ['audio', 'video'], needVideoDecode: false, needAudio: true }),
  status: s => (s.files.length ? `${plural(s.files.length, 'file')} · ${durLabel(sum(s.files, 'duration'))} · ${fmtBytes(sum(s.files, 'size'))}` : ''),
  multi: true, maxFiles: 10, view: 'list', listNote: 'Videos keep their picture exactly as it is; only the sound changes.',
  cta: s => (s.opts.mode === 'quiet' ? 'Lower the volume' : s.files.length > 1 ? `Boost ${plural(s.files.length, 'file')}` : 'Boost volume'), ctaIcon: 'aBoost', working: 'Adjusting the volume…', downloadLabel: 'Download',
  options: [
    { key: 'mode', type: 'seg', label: 'How', value: 'boost', choices: [
      { v: 'boost', t: 'Make louder', d: 'Raises the volume by the amount you choose. Every 6 dB sounds roughly twice as loud.' },
      { v: 'norm', t: 'Loudness target', d: 'Measures how loud the file is and sets it to a standard level, the way streaming services do.' },
      { v: 'peak', t: 'Maximize', d: 'Raises the volume until the loudest moment just touches the top, with no squashing at all.' },
      { v: 'quiet', t: 'Make quieter', d: 'Turns the volume down by the amount you choose, for files that are too loud.' },
    ] },
    { key: 'db', type: 'range', label: 'Boost', value: 6, min: 1, max: 30, step: 1, format: v => `+${v} dB${Number(v) >= 12 ? ' (much louder)' : Number(v) >= 6 ? ' (about twice as loud)' : ''}`, showIf: o => o.mode === 'boost' },
    { key: 'dbq', type: 'range', label: 'Turn down by', value: 6, min: 1, max: 30, step: 1, format: v => `-${v} dB${Number(v) >= 6 && Number(v) < 12 ? ' (about half as loud)' : ''}`, showIf: o => o.mode === 'quiet' },
    { key: 'target', type: 'select', label: 'Loudness target', value: '-14', choices: TARGETS, showIf: o => o.mode === 'norm' },
    { key: 'limit', type: 'check', label: 'Prevent distortion (limiter)', value: true, showIf: o => o.mode !== 'peak' && o.mode !== 'quiet', help: 'Gently holds back the loudest peaks so the boosted sound never crackles. Leave this on unless you are sure.' },
    { ...fmtOpt(), label: 'Audio format', help: 'Applies to audio files. Videos keep their format.' },
    { ...brOpt },
  ],
  async run({ files, opts: o, progress, signal }) {
    const M = await mb();
    const { ok, notes } = await eachMedia(files, progress, signal, 'Boosting', async (f, i, p) => {
      const before = await measure(f, signal, x => p(x * 0.35));
      if (!isFinite(before.integrated) && !isFinite(before.truePeak)) throw new AppError('silent', `"${f.name}" is silent, so there is nothing to boost.`);
      let gainDb = o.mode === 'boost' ? Number(o.db) : o.mode === 'quiet' ? -Number(o.dbq) : o.mode === 'norm' ? Number(o.target) - before.integrated : -1 - before.truePeak;
      gainDb = Math.max(-30, Math.min(40, gainDb));
      const useLim = o.mode !== 'peak' && o.mode !== 'quiet' && o.limit;
      let lim = null;
      const P = x => p(0.35 + x * 0.65);
      if (f.kind === 'video') {
        const fmt = sameContainer(f.info), F = VIDEO_OUT[fmt];
        let gain = null;
        const fx = chans => {
          if (!gain) { gain = new Gain({ channels: chans.length, db: gainDb, inPlace: true }); if (useLim) lim = new Limiter({ sampleRate: f.info.sampleRate || 48000, channels: chans.length, ceilingDb: -1 }); }
          const g = gain.push(chans); return lim ? lim.push(g) : g;
        };
        const af = await audioFor(f.info, fmt, { process: sampleProcessor(M, fx), forceTranscode: true, quality: Q(M, 192000) });
        const r = await convert({ file: f.file, out: F.make, mime: F.mime, video: {}, audio: af.audio, signal, onProgress: P });
        return { f, blob: r.blob, ext: F.ext, gainDb, before, lim, notes: af.note ? [...r.notes, af.note] : r.notes };
      }
      const fmt = resolveFmt(o, f); await prepFmt(fmt);
      const r = await audioJob({
        file: f.file, fmt, bitrate: Number(o.bitrate) * 1000, signal, onProgress: P, total: f.duration, tags: { title: baseName(f.name) },
        stages: (sr, ch) => { const st = [new Gain({ channels: ch, db: gainDb, inPlace: true })]; if (useLim) { lim = new Limiter({ sampleRate: sr, channels: ch, ceilingDb: -1 }); st.push(lim); } return st; },
      });
      return { f, blob: r.blob, ext: extOf(fmt), gainDb, before, lim, notes: [] };
    });
    const outputs = [];
    for (const x of ok) {
      notes.push(...x.notes.map(n => (ok.length > 1 ? `${x.f.name}: ${n}` : n)));
      const red = x.lim ? x.lim.stats().maxReductionDb : 0;
      const after = isFinite(x.before.integrated) ? x.before.integrated + x.gainDb - (red > 3 ? red * 0.3 : 0) : -Infinity;
      if (x.gainDb < 0 && o.mode !== 'boost' && o.mode !== 'quiet') notes.push(`${x.f.name} was already louder than the target, so it was turned down by ${Math.abs(x.gainDb).toFixed(1)} dB.`);
      if (red > 8) notes.push(`${x.f.name}: the limiter held back the loudest moments by up to ${red.toFixed(0)} dB. If it sounds squashed, try a smaller boost.`);
      if (o.mode !== 'peak' && o.mode !== 'quiet' && !o.limit && x.before.truePeak + x.gainDb > 0) notes.push(`${x.f.name} will clip (crackle) at its loudest moments. Turn on Prevent distortion to avoid that.`);
      outputs.push({ name: outName(x.f.name, x.gainDb < 0 ? 'quieter' : 'louder', x.ext), blob: x.blob, lead: audioLead(x.f), meta: `${fmtLufs(x.before.integrated)} → about ${fmtLufs(after)} · ${fmtBytes(x.blob.size)}`, chip: fmtDb(x.gainDb), chipKind: x.gainDb >= 0 ? 'good' : 'muted' });
    }
    const one = ok.length === 1 ? ok[0] : null;
    return {
      title: outputs.length > 1 ? `${outputs.length} files adjusted` : one && one.gainDb < 0 ? 'Your file is quieter' : 'Your file is louder',
      stats: one ? [{ label: 'Change', value: fmtDb(one.gainDb) }, { label: 'Loudness before', value: fmtLufs(one.before.integrated) }, { label: 'Peak before', value: fmtDb(one.before.truePeak), hint: 'true peak' }] : null,
      outputs, notes, zipName: 'louder',
    };
  },
  seo: SEO['audio-volume-booster'],
});

export const AUDIO_TOOLS = [TRIM, CONVERT, SPEED, BOOST];
export { dbToGain };
