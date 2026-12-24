// Design tools that work without the Design Studio editor. They load with the all-tools bundle.
import { registerIcons } from '../core.js';
import { mountCard } from './pro/business-card-maker.js';
import { mountFavicon } from './pro/favicon-generator.js';
import { mountCollage } from './pro/collage-maker.js';
import { mountWordCloud } from './pro/word-cloud-generator.js';
import { mountFonts } from './pro/font-generator.js';
import { mountPalette } from './pro/color-palette-generator.js';

registerIcons({
  bizcard: '<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M7 10h5M7 14h3"/><circle cx="16.500" cy="12" r="2"/>',
  favicon: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18"/><path d="M6 6.500h.01M9 6.500h.01"/><path d="m12 11.500 1 2 2.200.3-1.600 1.500.4 2.200-2-1-2 1 .4-2.200-1.600-1.500 2.200-.3z"/>',
  collage: '<rect x="3" y="3" width="10" height="8" rx="1.500"/><rect x="15" y="3" width="6" height="12" rx="1.500"/><rect x="3" y="13" width="10" height="8" rx="1.500"/><rect x="15" y="17" width="6" height="4" rx="1.500"/>',
  wordcloud: '<path d="M7 18a4 4 0 0 1-.500-8A5.500 5.500 0 0 1 17 8.500 4.800 4.800 0 0 1 17 18z"/><path d="M8.500 12h7M10 15h4"/>',
  fancyfont: '<path d="M4 19 9.500 5h1L16 19M6 14h8"/><path d="M19 4v4M17 6h4M19.500 13v3M18 14.500h3"/>',
  palette: '<path d="M12 3a9 9 0 1 0 0 18c1.500 0 2-1 1.600-2.100-.6-1.600.4-2.900 2-2.900H18a3 3 0 0 0 3-3c0-5.500-4-10-9-10z"/><path d="M7.500 11h.01M10 7.500h.01M14.500 7.500h.01M17 11h.01"/>',
});

const tool = (slug, name, blurb, keywords, icon, mount) => ({ id: slug, slug, name, blurb, keywords, icon, kind: 'live', mount(container, ctx) { return mount(container, { slug, gate: ctx && ctx.gate }); } });

export const DESIGN_MORE = [
  tool('business-card-maker', 'Business Card Maker', 'Design a two-sided business card and get a print-ready PDF.', 'business card maker creator template print pdf qr code visiting card', 'bizcard', mountCard),
  tool('collage-maker', 'Photo Collage Maker', 'Arrange photos in grids and shapes for print or social posts.', 'photo collage maker picture grid instagram story print', 'collage', mountCollage),
  tool('font-generator', 'Font Generator', 'Copy fancy text styles, or turn your words into styled artwork.', 'font generator fancy text cool fonts copy paste cursive bold instagram bio text effect', 'fancyfont', mountFonts),
  tool('color-palette-generator', 'Color Palette Generator', 'Build palettes, pick colors from a photo and check contrast.', 'color palette generator color picker from image hex code color wheel contrast checker', 'palette', mountPalette),
  tool('word-cloud-generator', 'Word Cloud Generator', 'Turn any text or list into a word cloud in the shape you choose.', 'word cloud generator wordcloud word art maker tag cloud shape', 'wordcloud', mountWordCloud),
  tool('favicon-generator', 'Favicon Generator', 'Make a favicon from an image, letters or an emoji, with every size.', 'favicon generator ico maker apple touch icon png to ico manifest', 'favicon', mountFavicon),
];
