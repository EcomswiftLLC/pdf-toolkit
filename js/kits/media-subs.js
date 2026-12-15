// Subtitle Extractor: lists the subtitle tracks inside MKV, WebM, MP4 and MOV videos (and plain SRT, VTT, ASS files)
// and saves the chosen tracks as SRT, WebVTT, ASS or a plain-text transcript. Reads the file in slices; nothing is uploaded.
import { AppError, fmtBytes, plural, baseName, h } from '../core.js';
import { readSubtitleTracks, formatSubtitles, describeTrack, SUB_EXT, SUB_MIME } from './media-subs-lib.js';
import { fmtTime } from './media-lib.js';
import { SEO } from './media-seo.js';

const PICK = 'video/*,.mkv,.mp4,.m4v,.mov,.webm,.srt,.vtt,.ass,.ssa,text/vtt';
const textTracks = f => (f.tracks || []).filter(t => t.kind === 'text' && t.cues && t.cues.length);

async function admit(file) {
  if (file.size > 20 * 1024 ** 3) throw new AppError('size', `is ${fmtBytes(file.size)}. The limit is 20 GB.`);
  let r;
  try { r = await readSubtitleTracks(file); }
  catch (e) {
    if (e && e.code === 'subs') throw new AppError('subs', `could not be read: ${e.message}`);
    throw new AppError('subs', 'is not a video or subtitle file we can read. Use MKV, MP4, MOV, WebM, SRT, VTT or ASS.');
  }
  const usable = r.tracks.filter(t => t.kind === 'text' && t.cues && t.cues.length);
  if (!r.tracks.length) throw new AppError('none', 'has no subtitle tracks. If you can see subtitles while it plays but they cannot be switched off, they are burned into the picture and cannot be extracted as text.');
  if (!usable.length) {
    const why = r.tracks.some(t => t.kind === 'image') ? 'Its subtitles are stored as pictures (like DVD and Blu-ray subtitles), which cannot be turned into text here.' : (r.tracks[0].note || 'Its subtitle tracks are empty.');
    throw new AppError('none', `has subtitle tracks, but none can be saved as text. ${why}`);
  }
  const ext = (String(file.name).split('.').pop() || '').toUpperCase();
  return {
    file, tracks: r.tracks, container: r.container, duration: r.duration || 0, badge: ext.length <= 4 ? ext : 'SUBS',
    metaText: `${plural(r.tracks.length, 'subtitle track')} · ${fmtBytes(file.size)}`,
  };
}

// Track picker with a short preview of the first lines of the focused track.
function trackPanel(api) {
  const { S } = api, f = S.files[0], st = S.ext;
  if (st.fileId !== f.id) { st.fileId = f.id; const usable = textTracks(f); st.sel = new Set(usable.length ? [f.tracks.indexOf(usable.find(t => t.default) || usable[0])] : []); st.view = [...st.sel][0]; }
  const el = h('section', { class: 'card panel media-subs', 'aria-label': 'Subtitle tracks' }, h('h2', {}, 'Choose the tracks to save'));
  const pre = h('div', { class: 'media-subs-pre', 'aria-live': 'polite' });
  const list = h('ul', { class: 'media-subs-list' }, f.tracks.map((t, i) => {
    const ok = t.kind === 'text' && t.cues && t.cues.length;
    const box = h('input', { type: 'checkbox', checked: st.sel.has(i), disabled: !ok, onchange: e => { if (e.target.checked) st.sel.add(i); else st.sel.delete(i); st.view = i; show(); api.refresh(); } });
    const tag = t.default ? h('span', { class: 'chip good' }, 'default') : null;
    return h('li', { class: ok ? '' : 'off' }, h('label', {}, box, h('span', { class: 'media-subs-name' }, describeTrack(t), tag)),
      ok ? h('button', { class: 'btn btn-quiet btn-sm', type: 'button', onclick: () => { st.view = i; show(); } }, 'Preview') : null);
  }));
  const show = () => {
    const t = f.tracks[st.view];
    if (!t || !t.cues || !t.cues.length) { pre.replaceChildren(); pre.hidden = true; return; }
    pre.hidden = false;
    pre.replaceChildren(h('p', { class: 'media-subs-h' }, `First lines of ${describeTrack(t).split(' · ')[0]}`),
      h('ol', {}, t.cues.slice(0, 8).map(c => h('li', {}, h('time', {}, fmtTime(c.start, true)), h('span', {}, c.text.replace(/\{[^}]*\}/g, '').replace(/<[^>]+>/g, ''))))));
  };
  el.append(list, pre); show();
  return { el, update() {} };
}

const SUBS = {
  id: 'subtitle-extractor', slug: 'subtitle-extractor', name: 'Subtitle Extractor',
  blurb: 'Pull the subtitles out of MKV, MP4 and WebM videos as SRT, VTT, ASS or text, and clean them up.', keywords: 'subtitle extractor extract subtitles from mkv mkv to srt extract srt from mp4 embedded subtitles vtt ass captions rip subtitles remove sdh transcript', icon: 'vSubs',
  accept: 'media', pickAccept: PICK, hint: 'MKV, MP4, MOV or WebM videos, or SRT, VTT and ASS files', noun: 'file', nouns: 'files', nounOne: 'file',
  maxBytes: 20 * 1024 ** 3, maxTotal: 20 * 1024 ** 3, multi: false, view: 'single', reorder: false, admit,
  panel: trackPanel,
  cta: s => { const n = s.ext.sel ? s.ext.sel.size : 0; return n > 1 ? `Save ${n} subtitle files` : 'Save subtitles'; }, ctaIcon: 'vSubs', working: 'Saving your subtitles…', downloadLabel: 'Download subtitles',
  status: s => (s.files.length && s.ext.sel ? `${plural(s.ext.sel.size, 'track')} selected` : ''),
  options: [
    { key: 'fmt', type: 'seg', label: 'Save as', value: 'srt', choices: [
      { v: 'srt', t: 'SRT', d: 'The most common subtitle file. Works in VLC, YouTube, Premiere, DaVinci Resolve and almost every player.' },
      { v: 'vtt', t: 'VTT', d: 'WebVTT, the subtitle format for websites and HTML5 video.' },
      { v: 'ass', t: 'ASS', d: 'Keeps fonts, colours and positions when the original has them. For Aegisub and anime fansubs.' },
      { v: 'txt', t: 'Text', d: 'Just the words, as a plain transcript. Good for reading, quoting or translating.' },
    ] },
    { key: 'shift', type: 'number', label: 'Shift timing (optional)', value: '', min: -3600, max: 3600, step: 0.1, suffix: 'seconds', placeholder: '0', help: 'Fix subtitles that show too early or too late. Use a positive number to show them later, a negative number to show them earlier.' },
    { key: 'strip', type: 'check', label: 'Remove styling', value: false, showIf: o => o.fmt !== 'ass', help: 'Removes italics, colours and position tags, leaving plain text.' },
    { key: 'sdh', type: 'check', label: 'Remove hearing-impaired notes', value: false, help: 'Takes out [music], (laughs), ♪ lyrics ♪ and speaker names like JOHN: so only the spoken words stay.' },
    { key: 'caps', type: 'check', label: 'Fix ALL-CAPS lines', value: false, help: 'Turns lines written in capitals into normal sentence case.' },
    { key: 'stamps', type: 'check', label: 'Include times', value: false, showIf: o => o.fmt === 'txt', help: 'Puts the start time in front of each line.' },
    { key: 'merge', type: 'check', label: 'Join lines into paragraphs', value: true, showIf: o => o.fmt === 'txt' },
  ],
  validate: s => {
    if (!s.ext.sel || !s.ext.sel.size) return 'Tick at least one subtitle track to save.';
    const v = s.opts.shift; if (v !== '' && v != null && !(Math.abs(Number(v)) <= 3600)) return { key: 'shift', msg: 'Enter a number of seconds from -3,600 to 3,600.' };
    return null;
  },
  async run({ files, opts: o, ext }) {
    const f = files[0], base = baseName(f.name), used = new Set(), outputs = [];
    for (const i of [...ext.sel].sort((a, b) => a - b)) {
      const t = f.tracks[i];
      const text = formatSubtitles(t, o.fmt, { shift: Number(o.shift) || 0, stripTags: o.fmt !== 'ass' && !!o.strip, mergeLines: o.fmt === 'txt' && !!o.merge, timestamps: o.fmt === 'txt' && !!o.stamps, sdh: !!o.sdh, caps: !!o.caps });
      let tag = (t.language && t.language !== 'und' ? t.language : '') || (ext.sel.size > 1 ? `track${i + 1}` : '');
      if (t.forced) tag += (tag ? '.' : '') + 'forced';
      let name = `${base}${tag ? '.' + tag : ''}.${SUB_EXT[o.fmt]}`, k = 1;
      while (used.has(name)) name = `${base}.${tag || 'track'}-${++k}.${SUB_EXT[o.fmt]}`;
      used.add(name);
      const blob = new Blob([o.fmt === 'srt' ? '﻿' + text : text], { type: SUB_MIME[o.fmt] + ';charset=utf-8' });
      outputs.push({ name, blob, meta: `${describeTrack(t)} · ${fmtBytes(blob.size)}` });
    }
    return {
      title: outputs.length > 1 ? `${outputs.length} subtitle files are ready` : 'Your subtitles are ready', outputs, zipName: base + '-subtitles',
      notes: f.tracks.some(t => t.kind === 'image') ? ['Some tracks are stored as pictures (like DVD and Blu-ray subtitles). Those cannot be turned into text here, so they were left out.'] : [],
    };
  },
  seo: SEO['subtitle-extractor'],
};

export const SUB_TOOLS = [SUBS];
