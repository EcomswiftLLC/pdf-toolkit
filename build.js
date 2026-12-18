// Builds two single-file modules for the Wix custom element. Run: node build.js
//  js/element.bundle.js      PDF tools only (small; used by /pdf-tools pages)
//  js/element.all.bundle.js  PDF + image, QR, text and calculator kits (used by /online-tools pages)
const esbuild = require('esbuild'), path = require('path');
const common = { entryPoints: ['js/element.js'], bundle: true, minify: true, format: 'esm', target: 'es2020', loader: { '.css': 'text' }, legalComments: 'none', logLevel: 'info' };
// In the PDF-only build the kit registry and the kit stylesheets are replaced by empty stand-ins.
const noKits = { name: 'no-kits', setup(b) {
  b.onResolve({ filter: /\/registry\.js$/ }, () => ({ path: 'registry-stub', namespace: 'stub' }));
  b.onResolve({ filter: /kit-[a-z-]+\.css$/ }, a => ({ path: a.path, namespace: 'stubcss' }));
  b.onLoad({ filter: /.*/, namespace: 'stub' }, () => ({ contents: 'export const KITS = [], KIT_TOOLS = [];', loader: 'js' }));
  b.onLoad({ filter: /.*/, namespace: 'stubcss' }, () => ({ contents: '', loader: 'text' }));
} };
// Website and store tools only (js/element.shop.bundle.js): the lighter file the tool pages of that kit load, so they open fast.
const shopOnly = { name: 'shop-only', setup(b) {
  b.onResolve({ filter: /\/registry\.js$/ }, () => ({ path: 'registry-shop', namespace: 'shopreg' }));
  b.onResolve({ filter: /kit-(image|text|calc|qr|media)\.css$/ }, a => ({ path: a.path, namespace: 'stubcss' }));
  b.onLoad({ filter: /.*/, namespace: 'shopreg' }, () => ({ contents: `import { SHOPIFY_TOOLS, WEBSITE_TOOLS } from ${JSON.stringify(path.resolve('js/kits/shopify.js').replace(/\\/g, '/'))};
import { WORDPRESS_TOOLS } from ${JSON.stringify(path.resolve('js/kits/wordpress.js').replace(/\\/g, '/'))};
export const KITS = [{ id: 'website', label: 'Website', title: 'Website tools', tools: WEBSITE_TOOLS }, { id: 'shopify', label: 'Shopify', title: 'Shopify tools', tools: SHOPIFY_TOOLS }, { id: 'wordpress', label: 'WordPress', title: 'WordPress tools', tools: WORDPRESS_TOOLS }];
for (const k of KITS) for (const t of k.tools) { t.kit = k.id; t.category = k.label; }
export const KIT_TOOLS = KITS.flatMap(k => k.tools);`, loader: 'js', resolveDir: path.resolve('js') }));
  b.onLoad({ filter: /.*/, namespace: 'stubcss' }, () => ({ contents: '', loader: 'text' }));
} };
Promise.all([
  esbuild.build({ ...common, outfile: 'js/element.bundle.js', plugins: [noKits] }),
  esbuild.build({ ...common, outfile: 'js/element.all.bundle.js' }),
  esbuild.build({ ...common, outfile: 'js/element.shop.bundle.js', plugins: [shopOnly] }),
]).catch(() => process.exit(1));
