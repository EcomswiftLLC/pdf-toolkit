// Print and post makers. They have their own file, js/element.make.bundle.js.
import { registerIcons } from '../core.js';
import { mountCalendar } from './pro/calendar-maker.js';
import { mountSketch } from './pro/photo-to-sketch.js';
import { mountInvitation } from './pro/invitation-maker.js';
import { mountCertificate } from './pro/certificate-maker.js';
import { mountThumbnail } from './pro/youtube-thumbnail-maker.js';

registerIcons({
  calmaker: '<rect x="3" y="4.500" width="18" height="16" rx="2"/><path d="M3 9.500h18M8 2.500v4M16 2.500v4"/><path d="M7.500 13h2M11 13h2M14.500 13h2M7.500 16.500h2M11 16.500h2"/>',
  sketch: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="m7 17 1-3.500L15 6.500l2.500 2.500-7 7z"/><path d="M13 17h4"/>',
  invite: '<path d="M4 10v9a1.500 1.500 0 0 0 1.500 1.500h13A1.500 1.500 0 0 0 20 19v-9"/><path d="M6.500 12V4.500h11V12"/><path d="m4 10 8 6 8-6"/><path d="M9.500 8h5"/>',
  certificate: '<path d="M12 17H4.500A1.500 1.500 0 0 1 3 15.500v-10A1.500 1.500 0 0 1 4.500 4h15A1.500 1.500 0 0 1 21 5.500V10"/><path d="M7 8.500h8M7 12h4"/><circle cx="17" cy="14.500" r="2.500"/><path d="M15.500 16.500V21l1.500-1 1.500 1v-4.500"/>',
  thumbnail: '<rect x="2.500" y="5" width="19" height="14" rx="3"/><path d="m10 9 5 3-5 3z"/>',
});

const tool = (slug, name, blurb, keywords, icon, mount) => ({ id: slug, slug, name, blurb, keywords, icon, kind: 'live', mount(container, ctx) { return mount(container, { slug, gate: ctx && ctx.gate }); } });

export const DESIGN_MAKE = [
  tool('calendar-maker', 'Calendar Maker', 'Make a printable calendar with your photos, holidays and own dates.', 'calendar maker 2027 printable photo calendar monthly yearly planner print pdf', 'calmaker', mountCalendar),
  tool('invitation-maker', 'Invitation Maker', 'Design birthday, wedding and event invitations to print or send.', 'invitation maker birthday wedding baby shower party invite card printable digital', 'invite', mountInvitation),
  tool('certificate-maker', 'Certificate Maker', 'Create certificates and awards, one at a time or from a list of names.', 'certificate maker generator award course completion printable template bulk names', 'certificate', mountCertificate),
  tool('photo-to-sketch', 'Photo to Sketch Converter', 'Turn a photo into a pencil sketch, line art or a coloring page.', 'photo to sketch pencil drawing line art coloring page generator from photo printable', 'sketch', mountSketch),
  tool('youtube-thumbnail-maker', 'YouTube Thumbnail Maker', 'Make video thumbnails, channel banners and social covers.', 'youtube thumbnail maker banner maker channel art social media cover twitch facebook linkedin', 'thumbnail', mountThumbnail),
];
