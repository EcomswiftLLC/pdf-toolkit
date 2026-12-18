// One place for the links and the service address used by the Shopify tools.
// Affiliate links come from the owner's Impact account (12-17). Change them here and rebuild; nothing else hard-codes them.
export const API_BASE = 'https://audit.ecomswiftllc.com';
export const SHOPIFY_AFFILIATE = 'https://shopify.pxf.io/c/5999471/2784851/13624';
export const SQUARESPACE_AFFILIATE = 'https://squarespacecircleus.pxf.io/c/5999471/1159652/14659';
// Our own free Shopify store audit (a separate site; its design is not touched from here).
export const AUDIT_URL = 'https://audit.ecomswiftllc.com/';
export const SLEEK_BUNDLES = 'https://apps.shopify.com/sleek-bundles-upsell';
export const SITE = 'https://www.ecomswiftllc.com';
export const SERVICE_LINKS = {
  build: SITE + '/service/shopify-store-development',
  cro: SITE + '/service/shopify-cro',
  seo: SITE + '/service/shopify-seo-and-speed',
};
// Example stores shown as one-click chips. Real public Shopify stores, chosen because they answer reliably.
export const EXAMPLES = ['allbirds.com', 'colourpop.com', 'brooklinen.com'];

// Any link to shopify.com or squarespace.com goes through the owner's Impact links as a deep link (?u=<destination>), so every click is tracked.
// Our own Sleek Bundles listing stays a direct App Store link, so installs show up in our Partner dashboard.
export const affUrl = (dest, program = 'shopify') => (program === 'squarespace' ? SQUARESPACE_AFFILIATE : SHOPIFY_AFFILIATE) + '?u=' + encodeURIComponent(dest);
