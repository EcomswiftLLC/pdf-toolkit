// SHOPIFY_MORE: tools listed in the hub from here; their code lives in js/kits/shx/ and loads from its own bundle.
import { registerIcons } from '../core.js';
import { mount as m0 } from './shx/shopify-section-schema-generator.js';
import { mount as m1 } from './shx/shopify-size-chart-generator.js';
import { mount as m2 } from './shx/shopify-discount-calculator.js';
import { mount as m3 } from './shx/shopify-variant-generator.js';
import { mount as m4 } from './shx/shopify-metafield-code-generator.js';
import { mount as m5 } from './shx/shopify-robots-txt-generator.js';

registerIcons({
  'x-shopify-section-schema-generator': '<rect x="3" y="4" width="18" height="5" rx="1.500"/><rect x="3" y="12" width="8" height="8" rx="1.500"/><path d="M15 13h6M15 16.500h6M15 20h4"/>',
  'x-shopify-size-chart-generator': '<rect x="2.500" y="8" width="19" height="8" rx="1.500"/><path d="M6.500 8v3M10.500 8v4M14.500 8v3M18.500 8v4"/>',
  'x-shopify-discount-calculator': '<circle cx="7.500" cy="7.500" r="2.500"/><circle cx="16.500" cy="16.500" r="2.500"/><path d="M19 5 5 19"/>',
  'x-shopify-variant-generator': '<rect x="3" y="3" width="7" height="7" rx="1.500"/><rect x="14" y="3" width="7" height="7" rx="1.500"/><rect x="3" y="14" width="7" height="7" rx="1.500"/><path d="M17.500 14v7M14 17.500h7"/>',
  'x-shopify-metafield-code-generator': '<path d="M8 5 3 12l5 7M16 5l5 7-5 7M13.500 5l-3 14"/>',
  'x-shopify-robots-txt-generator': '<rect x="4" y="8" width="16" height="12" rx="3"/><path d="M12 8V4M9 13h.01M15 13h.01M9 17h6"/>',
});

const tool = (slug, name, blurb, keywords, mount) => ({ id: slug, slug, name, blurb, keywords, icon: 'x-' + slug, kind: 'live', mount(container, ctx) { return mount(container, { slug, gate: ctx && ctx.gate }); } });
export const SHOPIFY_MORE = [
  tool('shopify-section-schema-generator', 'Shopify Section Schema Generator', 'Design section settings and blocks and copy the Liquid.', 'shopify section schema generator liquid settings blocks presets theme', m0),
  tool('shopify-size-chart-generator', 'Shopify Size Chart Generator', 'Make a size chart with inches and centimeters for any product.', 'shopify size chart generator clothing shoes ring table html liquid inches cm', m1),
  tool('shopify-discount-calculator', 'Shopify Discount Calculator', 'See what a sale does to price, profit and break-even volume.', 'shopify discount calculator sale price profit margin compare at price bogo bulk csv', m2),
  tool('shopify-variant-generator', 'Shopify Variant Generator', 'Create every size and color combination as an import CSV.', 'shopify variant generator bulk variants sku barcode csv import options', m3),
  tool('shopify-metafield-code-generator', 'Shopify Metafield Code Generator', 'Get the right Liquid for any metafield or metaobject.', 'shopify metafields liquid code generator metaobject namespace key display', m4),
  tool('shopify-robots-txt-generator', 'Shopify robots.txt Generator', 'Create a robots.txt.liquid file with your own crawl rules.', 'shopify robots.txt liquid generator disallow block ai crawlers', m5),
];
