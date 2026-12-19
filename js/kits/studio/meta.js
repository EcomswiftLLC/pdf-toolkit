// Light metadata for the four Design Studio tools. The hub (all-kits bundle) imports only this file;
// the heavy editor code lives in index.js and loads in the design bundle on the tool pages.
import { registerIcons } from '../../core.js';

registerIcons({
  dslogo: '<path d="M12 3 20 8v8l-8 5-8-5V8z"/><path d="M9 15V9l3 3 3-3v6"/>',
  dsflyer: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h4"/>',
  dsposter: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="m4 16 5-5 4 4 3-3 4 4"/><circle cx="15.5" cy="8" r="1.5"/>',
  dssticker: '<path d="M4 6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v8l-6 6H6a2 2 0 0 1-2-2z"/><path d="M14 20v-4a2 2 0 0 1 2-2h4"/><path d="M9 10h.01M13 10h.01M9 13.5c1.2 1 2.8 1 4 0"/>',
});

export const DESIGN_META = [
  { id: 'free-logo-maker', slug: 'free-logo-maker', name: 'Free Logo Maker', icon: 'dslogo',
    blurb: 'Design a logo online from luxury and minimalist samples, with premium fonts and icons. Edit freely, export when it is ready.',
    keywords: 'logo maker free logo generator luxury logo minimalist logo brand kit favicon business card' },
  { id: 'free-flyer-maker', slug: 'free-flyer-maker', name: 'Free Flyer Maker', icon: 'dsflyer',
    blurb: 'Make a flyer in minutes from premium templates, with QR codes and a print-ready PDF. Edit freely, export when it is ready.',
    keywords: 'flyer maker free flyer creator event flyer sale flyer print pdf template' },
  { id: 'free-poster-maker', slug: 'free-poster-maker', name: 'Free Poster Maker', icon: 'dsposter',
    blurb: 'Create posters in any size, up to 24 by 36 inches, from designer templates. Edit freely, export when it is ready.',
    keywords: 'poster maker free poster creator event poster print poster template large format' },
  { id: 'meme-sticker-maker', slug: 'meme-sticker-maker', name: 'Meme and Sticker Maker', icon: 'dssticker',
    blurb: 'Make memes and die-cut stickers with bold captions, emoji art and outlines. Edit freely, export when it is ready.',
    keywords: 'meme maker sticker maker whatsapp stickers die cut sticker meme generator' },
];
