// Video and audio tools kit (browser only, nothing is uploaded). Exports MEDIA_TOOLS; see KITS.md for the tool shape.
// Engine: Mediabunny (WebCodecs) loaded on first use from vendor/media/. Pieces: media-lib (probe, convert, PCM pipeline),
// media-dsp (resample, time-stretch, loudness, limiter, FLAC), media-subs-lib (subtitle reader), media-ui (player + timeline).
import { registerIcons } from '../core.js';
import { VIDEO_TOOLS } from './media-video.js';
import { AUDIO_TOOLS } from './media-audio.js';
import { SUB_TOOLS } from './media-subs.js';

export const MEDIA_ICONS = {
  vCompress: '<rect x="2.5" y="5" width="14" height="14" rx="3"/><path d="m16.5 10 5-3v10l-5-3"/><path d="M7 9.5 9.5 12 7 14.5"/><path d="M12 9.5 9.5 12"/>',
  vToMp3: '<rect x="2.5" y="4" width="11" height="9" rx="2"/><path d="m13.5 7 3-2v7l-3-2"/><path d="M18 13v6"/><circle cx="16" cy="19" r="2"/><path d="M18 13l3 1"/>',
  vGif: '<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M10 10H8.2A1.2 1.2 0 0 0 7 11.2v1.6A1.2 1.2 0 0 0 8.2 14H10v-2H9"/><path d="M12.5 10v4"/><path d="M15.5 14v-4h2.5M15.5 12h2"/>',
  vTrim: '<circle cx="6" cy="6" r="2.5"/><circle cx="6" cy="18" r="2.5"/><path d="M8 7.5 20 16"/><path d="M8 16.5 20 8"/>',
  vThumb: '<rect x="3" y="4" width="18" height="13" rx="2.5"/><path d="m3 14 5-5 4 4 3-3 6 6"/><path d="M8 21h8"/>',
  vRes: '<rect x="3" y="6" width="13" height="10" rx="2"/><path d="M14 3h7v7"/><path d="m21 3-6 6"/><path d="M8 21h5"/>',
  vSubs: '<rect x="2.5" y="4.5" width="19" height="15" rx="3"/><path d="M6 14h4M12 14h6M6 10.5h7M15 10.5h3"/>',
  aTrim: '<path d="M3 12h1M6 8v8M9 5v14M12 9v6"/><path d="M15.5 4v16" stroke-dasharray="2 2.5"/><path d="M18.5 9v6M21 11v2"/>',
  aConvert: '<path d="M9 17V5l10-2v12"/><circle cx="6.5" cy="17" r="2.5"/><circle cx="16.5" cy="15" r="2.5"/><path d="M3 9h3"/><path d="m4.5 7.5 1.5 1.5-1.5 1.5"/>',
  aSpeed: '<path d="M4.5 17a8 8 0 1 1 15 0"/><path d="m12 13 4-5"/><circle cx="12" cy="13.5" r="1.3"/><path d="M8 20h8"/>',
  aBoost: '<path d="M4 9.5h3l5-4v13l-5-4H4z"/><path d="M15.5 9a4 4 0 0 1 0 6"/><path d="M18 6.5a7.5 7.5 0 0 1 0 11"/>',
  mStart: '<path d="M6 4v16"/><path d="m18 6-8 6 8 6z"/>',
  mEnd: '<path d="M18 4v16"/><path d="m6 6 8 6-8 6z"/>',
  mCapture: '<path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2"/><circle cx="12" cy="12" r="3"/>',
};
registerIcons(MEDIA_ICONS);

// Order on the hub: video first (most searched), then audio, then subtitles.
export const MEDIA_TOOLS = [...VIDEO_TOOLS, ...AUDIO_TOOLS, ...SUB_TOOLS];
