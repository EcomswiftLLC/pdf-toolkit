// Light metadata for the four Design Studio tools. The hub (all-kits bundle) imports only this file;
// the heavy editor code lives in index.js and loads in the design bundle on the tool pages.
import { registerIcons } from '../../core.js';

registerIcons({
  dslogo: '<path d="M12 3 20 8v8l-8 5-8-5V8z"/><path d="M9 15V9l3 3 3-3v6"/>',
  dsflyer: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h4"/>',
  dsposter: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="m4 16 5-5 4 4 3-3 4 4"/><circle cx="15.5" cy="8" r="1.5"/>',
  dspost: '<rect x="4" y="3" width="16" height="18" rx="3"/><path d="m4 15 4.500-4 4 3.500 3-2.500 4.500 4"/><circle cx="15" cy="7.500" r="1.500"/>',
  dsstory: '<rect x="6.500" y="2.500" width="11" height="19" rx="2.500"/><path d="M9 5.500h2M13 5.500h2M9.500 17.500h5"/><path d="M12 9v4M10 11h4"/>',
  dsbanner: '<rect x="2.500" y="6" width="19" height="9" rx="2"/><path d="M6 9.500h6M6 12h3.500"/><circle cx="7" cy="17.500" r="2.500"/>',
  dsmenu: '<path d="M12 5.500C10 4 7 3.500 3.500 3.500v15c3.500 0 6.500.5 8.500 2 2-1.500 5-2 8.500-2v-15C17 3.500 14 4 12 5.500z"/><path d="M12 5.500v15M6 8h3.500M6 11.500h3.500M14.500 8H18M14.500 11.500H18"/>',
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
  { id: 'instagram-post-maker', slug: 'instagram-post-maker', name: 'Instagram Post Maker', icon: 'dspost',
    blurb: 'Design posts for Instagram, Facebook, X and Pinterest from editable templates. Edit freely, export when it is ready.',
    keywords: 'instagram post maker social media post creator facebook post template pinterest pin quote sale announcement' },
  { id: 'instagram-story-maker', slug: 'instagram-story-maker', name: 'Instagram Story Maker', icon: 'dsstory',
    blurb: 'Make stories, reel covers and TikTok frames with room kept clear for the app buttons. Export when it is ready.',
    keywords: 'instagram story maker story template reel cover maker tiktok cover vertical 1080x1920' },
  { id: 'social-media-banner-maker', slug: 'social-media-banner-maker', name: 'Social Media Banner Maker', icon: 'dsbanner',
    blurb: 'Create YouTube banners, Facebook covers, LinkedIn covers and X headers at the right size. Export when it is ready.',
    keywords: 'banner maker youtube banner facebook cover maker linkedin banner x header twitter header twitch banner website banner' },
  { id: 'menu-maker', slug: 'menu-maker', name: 'Menu Maker', icon: 'dsmenu',
    blurb: 'Design a restaurant, cafe or bar menu with prices, photos and a QR code. Edit freely, export a print-ready PDF.',
    keywords: 'menu maker restaurant menu template cafe menu bar menu price list qr code menu print pdf' },
];
