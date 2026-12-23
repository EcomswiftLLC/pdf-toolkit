// Pro seller tools kit: the higher-value tools. Everything runs in the browser; exporting is paid.
import { registerIcons } from '../core.js';
import { mountLabels } from './pro/shipping-label-converter.js';
import { mountBoxes } from './pro/packaging-box-template-maker.js';
import { mountImageCheck } from './pro/amazon-main-image-checker.js';
import { mountGpsr } from './pro/gpsr-label-generator.js';
import { mountProfit } from './pro/profit-report-generator.js';
import { mountChargeback } from './pro/chargeback-evidence-builder.js';
import { mountMigrate } from './pro/store-migration-converter.js';
import { mountCatalog } from './pro/product-catalog-maker.js';
import { mountKeywords } from './pro/negative-keyword-finder.js';
import { mountBulkPhotos } from './pro/bulk-product-photo-resizer.js';

registerIcons({
  negkw: '<path d="M4 5h16l-6 7v6l-4 2v-8z"/><path d="M16 18h5"/>',
  bulkimg: '<rect x="3" y="8" width="13" height="12" rx="2"/><path d="M7 8V6a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-3"/><path d="m5 18 3.5-4 2.5 2.5 2-2 3 3"/>',
  label4x6: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 7h8M8 10h5"/><path d="M8 14v4M10.5 14v4M13 14v4M16 14v4"/>',
  box: '<path d="M9 3h6v5h6v8h-6v5H9v-5H3V8h6z"/><path d="M9 8h6v8H9z"/>',
  imgcheck: '<rect x="3" y="4" width="18" height="14" rx="2"/><path d="m7 12 3 3 6-6"/><path d="M8 21h8"/>',
  safety: '<path d="M12 3 2.5 20h19z"/><path d="M12 9.5v5"/><path d="M12 17.5h.01"/>',
  profit: '<path d="M4 20V4"/><path d="M4 20h16"/><path d="m7 15 4-4 3 3 5-6"/><path d="M15 8h4v4"/>',
  dispute: '<path d="M12 3 5 6v5c0 4.5 3 8 7 10 4-2 7-5.5 7-10V6z"/><path d="M9 9h6M9 12.5h6M9 16h3"/>',
  migrate: '<rect x="3" y="4" width="8" height="7" rx="1.5"/><rect x="13" y="13" width="8" height="7" rx="1.5"/><path d="M15 6h4v4"/><path d="m19 6-5 5"/><path d="M9 18H5v-4"/>',
  catalog: '<path d="M12 6c-2-1.5-5-2-8-1.5v14c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.5v-14c-3-.5-6 0-8 1.5z"/><path d="M12 6v14"/>',
});

const tool = (slug, name, blurb, keywords, icon, mount) => ({ id: slug, slug, name, blurb, keywords, icon, kind: 'live', mount(container, ctx) { return mount(container, { slug, gate: ctx && ctx.gate }); } });

export const PRO_TOOLS = [
  tool('bulk-product-photo-resizer', 'Bulk Product Photo Resizer', 'Resize, rename and compress hundreds of photos at once.', 'bulk image resizer product photos batch resize rename compress shopify amazon etsy', 'bulkimg', mountBulkPhotos),
  tool('negative-keyword-finder', 'Negative Keyword Finder', 'Find wasted ad spend in Amazon and Google search terms.', 'negative keyword finder search term report amazon ppc google ads wasted spend', 'negkw', mountKeywords),
  tool('shipping-label-converter', 'Shipping Label Converter', 'Turn A4 and Letter labels into 4x6 thermal labels in bulk.', 'shipping label converter 4x6 thermal a4 letter crop amazon ebay etsy', 'label4x6', mountLabels),
  tool('profit-report-generator', 'True Profit Report', 'Real profit by product from your store and payout exports.', 'profit calculator report shopify paypal etsy amazon payout fees margin', 'profit', mountProfit),
  tool('store-migration-converter', 'Store Migration Converter', 'WooCommerce, Etsy and more into Shopify import files.', 'migrate to shopify csv converter woocommerce etsy bigcommerce wix redirects', 'migrate', mountMigrate),
  tool('product-catalog-maker', 'Catalog and Line Sheet Maker', 'Wholesale line sheets and catalogs from a product CSV.', 'product catalog maker line sheet wholesale pdf lookbook', 'catalog', mountCatalog),
  tool('chargeback-evidence-builder', 'Chargeback Evidence Builder', 'A dispute-ready evidence pack with a rebuttal letter.', 'chargeback dispute evidence paypal shopify stripe rebuttal letter', 'dispute', mountChargeback),
  tool('amazon-main-image-checker', 'Amazon Main Image Checker', 'Check and fix white background, fill and size.', 'amazon main image checker fixer white background product photo', 'imgcheck', mountImageCheck),
  tool('packaging-box-template-maker', 'Box Template Maker', 'Custom packaging dielines in PDF, SVG and DXF.', 'box template generator dieline packaging mailer tuck box svg dxf', 'box', mountBoxes),
  tool('gpsr-label-generator', 'GPSR Label Maker', 'EU product safety labels in seven languages.', 'gpsr label eu product safety regulation responsible person label maker', 'safety', mountGpsr),
];
