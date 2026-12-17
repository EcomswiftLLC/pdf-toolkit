// Shopify tools kit (owner order 12-17): 12 free tools. Export SHOPIFY_TOOLS (order = order on the hub).
// The checkers read a store's public pages through audit.ecomswiftllc.com; the calculators run in the browser.
import { SHOPIFY_DETECT_TOOLS } from './shopify-detect.js';
import { SHOPIFY_AUDIT_TOOLS } from './shopify-audit.js';
import { SHOPIFY_CALC_TOOLS } from './shopify-calc.js';

const by = Object.fromEntries([...SHOPIFY_DETECT_TOOLS, ...SHOPIFY_AUDIT_TOOLS, ...SHOPIFY_CALC_TOOLS].map(t => [t.slug, t]));
const ORDER = ['shopify-theme-detector', 'shopify-app-detector', 'website-cms-detector', 'shopify-store-product-viewer', 'shopify-store-info-checker', 'shopify-speed-checker', 'shopify-seo-checker', 'shopify-profit-calculator', 'shopify-csv-validator', 'shopify-policy-generator', 'shopify-store-status-checker', 'shopify-redirect-mapper'];
export const SHOPIFY_TOOLS = ORDER.map(s => { if (!by[s]) throw new Error('Missing Shopify tool ' + s); return by[s]; });

// scope the kit's layout rules to its own tools
for (const t of SHOPIFY_TOOLS) { const m = t.mount; t.mount = (c, ctx) => { c.classList.add('shopify-tool'); return m(c, ctx); }; }
