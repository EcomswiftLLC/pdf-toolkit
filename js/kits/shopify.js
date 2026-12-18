// Shopify tools kit (owner order 12-17): 12 free tools. Export SHOPIFY_TOOLS (order = order on the hub).
// The checkers read a store's public pages through audit.ecomswiftllc.com; the calculators run in the browser.
import { AUDIT_URL } from './shopify-config.js';
import { SHOPIFY_DETECT_TOOLS } from './shopify-detect.js';
import { SHOPIFY_AUDIT_TOOLS } from './shopify-audit.js';
import { SHOPIFY_CALC_TOOLS } from './shopify-calc.js';

const by = Object.fromEntries([...SHOPIFY_DETECT_TOOLS, ...SHOPIFY_AUDIT_TOOLS, ...SHOPIFY_CALC_TOOLS].map(t => [t.slug, t]));
const ORDER = ['shopify-theme-detector', 'shopify-app-detector', 'website-cms-detector', 'shopify-store-product-viewer', 'shopify-store-info-checker', 'shopify-speed-checker', 'shopify-seo-checker', 'shopify-profit-calculator', 'shopify-csv-validator', 'shopify-policy-generator', 'shopify-store-status-checker', 'shopify-redirect-mapper'];
export const SHOPIFY_TOOLS = ORDER.map(s => { if (!by[s]) throw new Error('Missing Shopify tool ' + s); return by[s]; });

// scope the kit's layout rules to its own tools
for (const t of SHOPIFY_TOOLS) { const m = t.mount; t.mount = (c, ctx) => { c.classList.add('shopify-tool'); const r = c.closest('.root'); if (r) r.classList.add('sh-root'); return m(c, ctx); }; }

// The free store audit lives on its own site (audit.ecomswiftllc.com). It appears as a card in the Shopify section and opens there.
SHOPIFY_TOOLS.push({ id: 'shopify-store-audit', slug: 'free-shopify-store-audit', name: 'Free Shopify Store Audit', blurb: 'Score a store\u2019s SEO, speed, conversion and AI visibility, and download a free PDF report.',
  keywords: 'store audit seo speed cro conversion ai visibility report', icon: SHOPIFY_TOOLS.find(t => t.slug === 'shopify-seo-checker').icon, kind: 'link', external: AUDIT_URL });
