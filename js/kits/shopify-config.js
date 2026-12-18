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

// Our own pages and listings per platform. Used to recommend the right thing for the platform a scanned site runs on.
export const PLATFORM_PAGES = {
  shopify: { name: 'Shopify', service: SERVICE_LINKS.build },
  wix: { name: 'Wix', service: SITE + '/wix' },
  squarespace: { name: 'Squarespace', service: SITE + '/squarespace' },
  woocommerce: { name: 'WooCommerce', service: SITE + '/woocommerce', products: { title: 'WooCommerce plugins and themes', body: 'Plugins and themes built by Ecom Swift LLC for WooCommerce stores.', links: [['See WooCommerce plugins', SITE + '/woocommerce-plugins'], ['Themes', SITE + '/woocommerce-themes']] } },
  wordpress: { name: 'WordPress', service: SITE + '/wordpress', products: { title: 'WordPress themes', body: 'Themes built by Ecom Swift LLC for WordPress sites and blogs.', links: [['See WordPress themes', SITE + '/wordpress-themes']] } },
  bigcommerce: { name: 'BigCommerce', service: SITE + '/bigcommerce' },
};
// Our Wix App Market listings (the same ones our Wix apps promote).
const WIX_MARKET = 'https://www.wix.com/app-market/ecom-swift-llc-';
export const WIX_APPS = [
  { name: 'Products Bundles & Upsells', blurb: 'Bundles, quantity breaks and upsells for Wix Stores', url: WIX_MARKET + 'bundle-boost' },
  { name: 'Reviewly: Photo, UGC Reviews', blurb: 'Product reviews with photos from your customers', url: WIX_MARKET + 'reviewly-photo-ugc-reviews' },
  { name: 'SEO AUDIT: Rank in AEO, GEO', blurb: 'Find and fix SEO gaps for search and AI answers', url: WIX_MARKET + 'seo-checker' },
];
