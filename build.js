// Builds single-file modules for the Wix custom element. Run: node build.js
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
  b.onResolve({ filter: /kit-(image|text|calc|qr|media|studio|studio-tools|office|pro-[a-z]|grow-[a-z])\.css$/ }, a => ({ path: a.path, namespace: 'stubcss' }));
  b.onLoad({ filter: /.*/, namespace: 'shopreg' }, () => ({ contents: `import { SHOPIFY_TOOLS, WEBSITE_TOOLS } from ${JSON.stringify(path.resolve('js/kits/shopify.js').replace(/\\/g, '/'))};
import { WORDPRESS_TOOLS } from ${JSON.stringify(path.resolve('js/kits/wordpress.js').replace(/\\/g, '/'))};
export const KITS = [{ id: 'website', label: 'Website', title: 'Website tools', tools: WEBSITE_TOOLS }, { id: 'shopify', label: 'Shopify', title: 'Shopify tools', tools: SHOPIFY_TOOLS }, { id: 'wordpress', label: 'WordPress', title: 'WordPress tools', tools: WORDPRESS_TOOLS }];
for (const k of KITS) for (const t of k.tools) { t.kit = k.id; t.category = k.label; }
export const KIT_TOOLS = KITS.flatMap(k => k.tools);`, loader: 'js', resolveDir: path.resolve('js') }));
  b.onLoad({ filter: /.*/, namespace: 'stubcss' }, () => ({ contents: '', loader: 'text' }));
} };
// The six design tools outside the Design Studio (cards, collage, fonts, palette, word cloud, favicon) have their own file, js/element.more.bundle.js.
const MORE = /\/pro\/(business-card-maker|collage-maker|font-generator|color-palette-generator|word-cloud-generator|favicon-generator)\.js$/;
const moreOnly = { name: 'more-only', setup(b) {
  b.onResolve({ filter: /\/registry\.js$/ }, () => ({ path: 'registry-more', namespace: 'morereg' }));
  b.onResolve({ filter: /kit-[a-z-]+\.css$/ }, a => (/kit-(office|pro-[klm])\.css$/.test(a.path) ? undefined : { path: a.path, namespace: 'stubcss' }));
  b.onLoad({ filter: /.*/, namespace: 'morereg' }, () => ({ contents: `import { DESIGN_MORE } from ${JSON.stringify(path.resolve('js/kits/design-more.js').replace(/\\/g, '/'))};
export const KITS = [{ id: 'design', label: 'Design', title: 'Design tools', tools: DESIGN_MORE }];
for (const k of KITS) for (const t of k.tools) { t.kit = k.id; t.category = k.label; }
export const KIT_TOOLS = KITS.flatMap(k => k.tools);`, loader: 'js', resolveDir: path.resolve('js') }));
  b.onLoad({ filter: /.*/, namespace: 'stubcss' }, () => ({ contents: '', loader: 'text' }));
} };
// Hub / other kits: the studio stylesheet is not needed, and the six tools above are only listed there (name, text and icon).
const noStudioCss = { name: 'no-studio-css', setup(b) {
  b.onResolve({ filter: /kit-(studio(-tools)?|pro-[klm])\.css$/ }, a => ({ path: a.path, namespace: 'stubcss' }));
  b.onResolve({ filter: MORE }, a => ({ path: a.path, namespace: 'morestub' }));
  b.onLoad({ filter: /.*/, namespace: 'morestub' }, () => ({ contents: "const f = () => { throw new Error('This tool is in element.more.bundle.js'); }; export { f as mountCard, f as mountFavicon, f as mountCollage, f as mountWordCloud, f as mountFonts, f as mountPalette };", loader: 'js' }));
  b.onLoad({ filter: /.*/, namespace: 'stubcss' }, () => ({ contents: '', loader: 'text' }));
} };
// Design Studio tools only (js/element.design.bundle.js): the editor, renderer, fonts logic and templates. Loaded on the four design tool pages.
const designOnly = { name: 'design-only', setup(b) {
  b.onResolve({ filter: /\/registry\.js$/ }, () => ({ path: 'registry-design', namespace: 'designreg' }));
  b.onResolve({ filter: /kit-[a-z-]+\.css$/ }, a => (/kit-studio(-tools)?\.css$/.test(a.path) ? undefined : { path: a.path, namespace: 'stubcss' })); // Go regexps have no lookahead: keep the studio sheet by returning undefined
  b.onLoad({ filter: /.*/, namespace: 'designreg' }, () => ({ contents: `import { DESIGN_TOOLS } from ${JSON.stringify(path.resolve('js/kits/studio/index.js').replace(/\\/g, '/'))};
export const KITS = [{ id: 'design', label: 'Design', title: 'Design tools', tools: DESIGN_TOOLS }];
for (const k of KITS) for (const t of k.tools) { t.kit = k.id; t.category = k.label; }
export const KIT_TOOLS = KITS.flatMap(k => k.tools);`, loader: 'js', resolveDir: path.resolve('js') }));
  b.onLoad({ filter: /.*/, namespace: 'stubcss' }, () => ({ contents: '', loader: 'text' }));
} };
Promise.all([
  esbuild.build({ ...common, outfile: 'js/element.bundle.js', plugins: [noKits] }),
  esbuild.build({ ...common, outfile: 'js/element.all.bundle.js', plugins: [noStudioCss] }),
  esbuild.build({ ...common, outfile: 'js/element.shop.bundle.js', plugins: [shopOnly] }),
  esbuild.build({ ...common, outfile: 'js/element.design.bundle.js', plugins: [designOnly] }),
  esbuild.build({ ...common, outfile: 'js/element.more.bundle.js', plugins: [moreOnly] }),
]).catch(() => process.exit(1));
