// Photo editing tools (free, no sign-in, nothing uploaded). They have their own file, js/element.photo.bundle.js.
import { registerIcons } from '../core.js';
import { mountText } from './pro/add-text-to-photo.js';
import { mountBorder } from './pro/photo-border-maker.js';
import { mountFilters } from './pro/photo-filters.js';
import { mountBlur } from './pro/blur-image.js';
import { mountCircle } from './pro/circle-crop.js';
import { mountResize } from './pro/social-media-image-resizer.js';

registerIcons({
  petext: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7.500 9h9M12 9v7M9.500 16h5"/>',
  peframe: '<rect x="3" y="3" width="18" height="18" rx="2"/><rect x="7" y="7" width="10" height="10" rx="1"/>',
  pefilter: '<circle cx="12" cy="12" r="8.500"/><path d="M12 3.500v17"/><path d="M12 7a5 5 0 0 1 0 10" fill="currentColor" stroke="none"/>',
  peblur: '<circle cx="12" cy="12" r="8.500" stroke-dasharray="2.600 2.400"/><circle cx="12" cy="12" r="3.500"/>',
  pecircle: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="12" cy="12" r="6.500"/>',
  peresize: '<rect x="3" y="5" width="12" height="9" rx="1.500"/><rect x="11" y="11" width="10" height="8" rx="1.500"/><path d="M18 8.500 20.500 6M20.500 6H18M20.500 6v2.500"/>',
});

const tool = (slug, name, blurb, keywords, icon, mount) => ({ id: slug, slug, name, blurb, keywords, icon, kind: 'live', mount(container, ctx) { return mount(container, { slug, gate: ctx && ctx.gate }); } });

export const DESIGN_PHOTO = [
  tool('add-text-to-photo', 'Add Text to Photo', 'Add captions, quotes and headings to a picture, with outlines, shadows and premium fonts.', 'add text to photo caption maker quote on image text over picture meme watermark headline', 'petext', mountText),
  tool('photo-filters', 'Photo Filters and Editor', 'Adjust light and color and apply film-style filters to your photos in the browser.', 'photo filters editor online brightness contrast saturation vintage black and white sepia photo effects', 'pefilter', mountFilters),
  tool('circle-crop', 'Circle Crop and Profile Picture', 'Crop a photo into a circle or rounded square and size it for any profile.', 'circle crop image round profile picture maker avatar rounded corners transparent png', 'pecircle', mountCircle),
  tool('blur-image', 'Blur Image', 'Blur a whole photo or its background, or cover parts of it with blur or large pixels.', 'blur image online blur background pixelate censor face hide private details', 'peblur', mountBlur),
  tool('social-media-image-resizer', 'Social Media Image Resizer', 'Resize one photo for Instagram, Facebook, YouTube and more, one at a time or all at once.', 'social media image resizer instagram facebook youtube twitter linkedin pinterest size', 'peresize', mountResize),
  tool('photo-border-maker', 'Photo Border and Frame Maker', 'Add a border, frame, matte or polaroid edge to a photo for print or posts.', 'photo border maker add frame to picture polaroid rounded corners matte instagram border', 'peframe', mountBorder),
];
