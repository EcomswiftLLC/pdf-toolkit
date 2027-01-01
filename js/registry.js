// All non-PDF tool kits. The PDF toolkit keeps its own list in tools.js (and its own Wix pages).
import { IMAGE_TOOLS } from './kits/image.js';
import { TEXT_TOOLS } from './kits/text.js';
import { CALC_TOOLS } from './kits/calc.js';
import { QR_TOOLS } from './kits/qr.js';
import { MEDIA_TOOLS } from './kits/media.js';
import { SHOPIFY_TOOLS, WEBSITE_TOOLS } from './kits/shopify.js';
import { WORDPRESS_TOOLS } from './kits/wordpress.js';
import { DESIGN_META } from './kits/studio/meta.js';
import { DESIGN_MORE } from './kits/design-more.js';
import { DESIGN_MAKE } from './kits/design-make.js';
import { DESIGN_PHOTO } from './kits/design-photo.js';
import { WRITE_TOOLS, WRITE_SELLER } from './kits/write.js';
import { OFFICE_TOOLS } from './kits/office.js';
import { PRO_TOOLS } from './kits/pro.js';
import { DEV_TOOLS } from './kits/dev.js';
import { DEV_MORE } from './kits/dev-more.js';
import { SEO_MORE } from './kits/seo-more.js';
import { WP_MORE } from './kits/wp-more.js';
import { SHOPIFY_MORE } from './kits/shopify-more.js';
import { FEE_TOOLS, SEO_TOOLS } from './kits/growth.js';
import { SOCIAL_TOOLS } from './kits/social.js';

// label = the category chip and the data-cat value on cards
export const KITS = [
  { id: 'social', label: 'Social media', title: 'Social media tools', tools: SOCIAL_TOOLS },
  { id: 'pro', label: 'Pro', title: 'Pro seller tools', tools: [...PRO_TOOLS, ...WRITE_SELLER] },
  { id: 'fees', label: 'Fees', title: 'Seller calculators', tools: FEE_TOOLS },
  { id: 'seo', label: 'SEO', title: 'SEO and marketing tools', tools: [...SEO_TOOLS, ...SEO_MORE] },
  { id: 'business', label: 'Business', title: 'Business tools', tools: OFFICE_TOOLS },
  { id: 'website', label: 'Website', title: 'Website tools', tools: WEBSITE_TOOLS },
  { id: 'dev', label: 'Developer', title: 'Developer tools', tools: [...DEV_TOOLS, ...DEV_MORE] },
  { id: 'shopify', label: 'Shopify', title: 'Shopify tools', tools: [...SHOPIFY_TOOLS, ...SHOPIFY_MORE] },
  { id: 'wordpress', label: 'WordPress', title: 'WordPress tools', tools: [...WORDPRESS_TOOLS, ...WP_MORE] },
  { id: 'design', label: 'Design', title: 'Design tools', tools: [...DESIGN_META, ...DESIGN_MORE, ...DESIGN_MAKE] },
  { id: 'image', label: 'Images', title: 'Image tools', tools: [...DESIGN_PHOTO, ...IMAGE_TOOLS] },
  { id: 'qr', label: 'QR codes', title: 'QR code tools', tools: QR_TOOLS },
  { id: 'media', label: 'Video & audio', title: 'Video and audio tools', tools: MEDIA_TOOLS },
  { id: 'text', label: 'Writing', title: 'Writing and text tools', tools: [...WRITE_TOOLS, ...TEXT_TOOLS] },
  { id: 'calc', label: 'Calculators', title: 'Calculators', tools: CALC_TOOLS },
];
for (const k of KITS) for (const t of k.tools) { t.kit = k.id; t.category = k.label; }
export const KIT_TOOLS = KITS.flatMap(k => k.tools);
