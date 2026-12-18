// Website tools and Shopify tools (owner order 12-17). Two kits built from the same checkers:
//   WEBSITE_TOOLS  work on any site or store (platform detector, speed, SEO, status, profit margin, policies)
//   SHOPIFY_TOOLS  are about Shopify stores (themes, apps, products, store info, product CSV, redirects) plus the free store audit card
// The checkers read a site's public pages through audit.ecomswiftllc.com; the calculators run in the browser.
import { AUDIT_URL } from './shopify-config.js';
import { SHOPIFY_DETECT_TOOLS } from './shopify-detect.js';
import { SHOPIFY_AUDIT_TOOLS } from './shopify-audit.js';
import { SHOPIFY_CALC_TOOLS } from './shopify-calc.js';

const by = Object.fromEntries([...SHOPIFY_DETECT_TOOLS, ...SHOPIFY_AUDIT_TOOLS, ...SHOPIFY_CALC_TOOLS].map(t => [t.slug, t]));
const pick = order => order.map(s => { if (!by[s]) throw new Error('Missing tool ' + s); return by[s]; });
export const WEBSITE_TOOLS = pick(['website-cms-detector', 'website-speed-checker', 'website-seo-checker', 'website-status-checker', 'ecommerce-profit-margin-calculator', 'store-policy-generator']);
export const SHOPIFY_TOOLS = pick(['shopify-theme-detector', 'shopify-app-detector', 'shopify-store-product-viewer', 'shopify-store-info-checker', 'shopify-csv-validator', 'shopify-redirect-mapper']);

// scope the kits' layout rules to their own tools
for (const t of [...WEBSITE_TOOLS, ...SHOPIFY_TOOLS]) { const m = t.mount; t.mount = (c, ctx) => { c.classList.add('shopify-tool'); const r = c.closest('.root'); if (r) r.classList.add('sh-root'); return m(c, ctx); }; }

// The free store audit lives on its own site (audit.ecomswiftllc.com). It appears as a card in the Shopify section and opens there.
SHOPIFY_TOOLS.push({ id: 'shopify-store-audit', slug: 'free-shopify-store-audit', name: 'Free Shopify Store Audit', blurb: 'Score a store’s SEO, speed, conversion and AI visibility, and download a free PDF report.',
  keywords: 'store audit seo speed cro conversion ai visibility report', icon: WEBSITE_TOOLS.find(t => t.slug === 'website-seo-checker').icon, kind: 'link', external: AUDIT_URL });
