// Free seller calculators and SEO tools. Everything runs in the browser.
import { registerIcons } from '../core.js';
import { mountShopifyFee } from './growth/shopify-fee-calculator.js';
import { mountEtsyFee } from './growth/etsy-fee-calculator.js';
import { mountEbayFee } from './growth/ebay-fee-calculator.js';
import { mountFbaFee } from './growth/amazon-fba-fee-calculator.js';
import { mountDimWeight } from './pro/dimensional-weight-calculator.js';
import { mountRoas } from './growth/break-even-roas-calculator.js';
import { mountBundle } from './growth/bundle-profit-calculator.js';
import { mountSerp } from './growth/google-serp-preview.js';
import { mountSchema } from './growth/schema-markup-generator.js';
import { mountUtm } from './growth/utm-link-builder.js';

registerIcons({
  gDim: '<path d="m12 3 8 4v10l-8 4-8-4V7z"/><path d="m4 7 8 4 8-4M12 11v10"/><path d="M15 14.5l2.5-1.2"/>',
  gShop: '<path d="M5 8h14l-1 12H6z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/><path d="M10 15h4"/>',
  gEtsy: '<path d="M4 4h8l8 8-8 8-8-8z"/><circle cx="8.5" cy="8.5" r="1.2"/>',
  gEbay: '<path d="m14 5 5 5-4 4-5-5z"/><path d="m12 12-7 7M4 21h10"/>',
  gFba: '<path d="m12 3 8 4v10l-8 4-8-4V7z"/><path d="m4 7 8 4 8-4M12 11v10"/>',
  gRoas: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><path d="M12 12l8-8"/>',
  gBundle: '<rect x="4" y="11" width="7" height="9"/><rect x="13" y="11" width="7" height="9"/><rect x="8.5" y="3" width="7" height="8"/>',
  gSerp: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/><path d="M8 9.5h6M8 12.5h4"/>',
  gSchema: '<path d="M8 4H7a2 2 0 0 0-2 2v4a2 2 0 0 1-2 2 2 2 0 0 1 2 2v4a2 2 0 0 0 2 2h1M16 4h1a2 2 0 0 1 2 2v4a2 2 0 0 0 2 2 2 2 0 0 0-2 2v4a2 2 0 0 1-2 2h-1"/>',
  gUtm: '<path d="M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1"/><path d="M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1"/>',
});

const tool = (slug, name, blurb, keywords, icon, mount) => ({ id: slug, slug, name, blurb, keywords, icon, kind: 'live', mount(container, ctx) { return mount(container, { slug, gate: ctx && ctx.gate }); } });

export const FEE_TOOLS = [
  tool('shopify-fee-calculator', 'Shopify Fee Calculator', 'Card and third-party fees, profit and the price you need.', 'shopify fee calculator payments transaction fees profit margin plan', 'gShop', mountShopifyFee),
  tool('etsy-fee-calculator', 'Etsy Fee Calculator', 'Listing, transaction, payment and ad fees per sale.', 'etsy fee calculator transaction listing offsite ads profit', 'gEtsy', mountEtsyFee),
  tool('ebay-fee-calculator', 'eBay Fee Calculator', 'Final value fees by category, ads and profit per sale.', 'ebay fee calculator final value fee store promoted listings profit', 'gEbay', mountEbayFee),
  tool('amazon-fba-fee-calculator', 'Amazon FBA Fee Calculator', 'Referral fees, FBA costs and profit per unit.', 'amazon fba fee calculator referral fulfillment storage profit seller', 'gFba', mountFbaFee),
  tool('dimensional-weight-calculator', 'Dimensional Weight Calculator', 'Billable parcel weight, and the box cut that lowers it.', 'dimensional weight calculator volumetric billable dim divisor parcel shipping', 'gDim', mountDimWeight),
  tool('break-even-roas-calculator', 'Break-Even ROAS Calculator', 'The ad return you need before an order makes money.', 'break even roas calculator ad spend cpa target return', 'gRoas', mountRoas),
  tool('bundle-profit-calculator', 'Bundle Profit Calculator', 'Check profit on bundles and quantity discounts.', 'bundle profit calculator quantity discount tiers margin', 'gBundle', mountBundle),
];

export const SEO_TOOLS = [
  tool('google-serp-preview', 'Google SERP Preview', 'Preview titles and descriptions and copy the meta tags.', 'google serp preview meta tag generator title description snippet open graph', 'gSerp', mountSerp),
  tool('schema-markup-generator', 'Schema Markup Generator', 'JSON-LD for products, FAQs, local businesses and more.', 'schema markup generator json-ld structured data product faq local business', 'gSchema', mountSchema),
  tool('utm-link-builder', 'UTM Link Builder', 'Tagged campaign links in bulk, with QR codes.', 'utm link builder campaign url tracking ga4 qr', 'gUtm', mountUtm),
];
