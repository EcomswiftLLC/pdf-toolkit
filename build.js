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
  b.onResolve({ filter: /kit-(image|text|calc|qr|media|studio|studio-tools|office|dev|write|write-b|x-[a-z]|pro-[a-z]|grow-[a-z]|social)\.css$/ }, a => ({ path: a.path, namespace: 'stubcss' }));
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
// Calendar, invitation, certificate, sketch and thumbnail makers: js/element.make.bundle.js.
const MAKE = /\/pro\/(calendar-maker|photo-to-sketch|invitation-maker|certificate-maker|youtube-thumbnail-maker)\.js$/;
const makeOnly = { name: 'make-only', setup(b) {
  b.onResolve({ filter: /\/registry\.js$/ }, () => ({ path: 'registry-make', namespace: 'makereg' }));
  b.onResolve({ filter: /kit-[a-z-]+\.css$/ }, a => (/kit-(office|pro-[lnop])\.css$/.test(a.path) ? undefined : { path: a.path, namespace: 'stubcss' }));
  b.onLoad({ filter: /.*/, namespace: 'makereg' }, () => ({ contents: `import { DESIGN_MAKE } from ${JSON.stringify(path.resolve('js/kits/design-make.js').replace(/\\/g, '/'))};
export const KITS = [{ id: 'design', label: 'Design', title: 'Design tools', tools: DESIGN_MAKE }];
for (const k of KITS) for (const t of k.tools) { t.kit = k.id; t.category = k.label; }
export const KIT_TOOLS = KITS.flatMap(k => k.tools);`, loader: 'js', resolveDir: path.resolve('js') }));
  b.onLoad({ filter: /.*/, namespace: 'stubcss' }, () => ({ contents: '', loader: 'text' }));
} };
// Developer tools: js/element.dev.bundle.js.
const DEV = /\/dev\/(cookie-editor|json-formatter|json-to-csv-converter|jwt-decoder|base64-encoder-decoder|url-encoder-decoder|unix-timestamp-converter|hash-generator)\.js$/;
const devOnly = { name: 'dev-only', setup(b) {
  b.onResolve({ filter: /\/registry\.js$/ }, () => ({ path: 'registry-dev', namespace: 'devreg' }));
  b.onResolve({ filter: /kit-[a-z-]+\.css$/ }, a => (/kit-(office|dev)\.css$/.test(a.path) ? undefined : { path: a.path, namespace: 'stubcss' }));
  b.onLoad({ filter: /.*/, namespace: 'devreg' }, () => ({ contents: `import { DEV_TOOLS } from ${JSON.stringify(path.resolve('js/kits/dev.js').replace(/\\/g, '/'))};
export const KITS = [{ id: 'dev', label: 'Developer', title: 'Developer tools', tools: DEV_TOOLS }];
for (const k of KITS) for (const t of k.tools) { t.kit = k.id; t.category = k.label; }
export const KIT_TOOLS = KITS.flatMap(k => k.tools);`, loader: 'js', resolveDir: path.resolve('js') }));
  b.onLoad({ filter: /.*/, namespace: 'stubcss' }, () => ({ contents: '', loader: 'text' }));
} };
// Photo editing tools (add text, filters, blur, circle crop, resizer, border): js/element.photo.bundle.js.
const PHOTO = /\/pro\/(add-text-to-photo|photo-filters|circle-crop|blur-image|social-media-image-resizer|photo-border-maker)\.js$/;
const photoOnly = { name: 'photo-only', setup(b) {
  b.onResolve({ filter: /\/registry\.js$/ }, () => ({ path: 'registry-photo', namespace: 'photoreg' }));
  b.onResolve({ filter: /kit-[a-z-]+\.css$/ }, a => (/kit-(office|pro-q)\.css$/.test(a.path) ? undefined : { path: a.path, namespace: 'stubcss' }));
  b.onLoad({ filter: /.*/, namespace: 'photoreg' }, () => ({ contents: `import { DESIGN_PHOTO } from ${JSON.stringify(path.resolve('js/kits/design-photo.js').replace(/\\/g, '/'))};
export const KITS = [{ id: 'image', label: 'Images', title: 'Image tools', tools: DESIGN_PHOTO }];
for (const k of KITS) for (const t of k.tools) { t.kit = k.id; t.category = k.label; }
export const KIT_TOOLS = KITS.flatMap(k => k.tools);`, loader: 'js', resolveDir: path.resolve('js') }));
  b.onLoad({ filter: /.*/, namespace: 'stubcss' }, () => ({ contents: '', loader: 'text' }));
} };
// The newer SEO, WordPress + Shopify and developer tools: js/element.seo|wpx|shx|code.bundle.js. They share the developer kit's stylesheet.
const NEWER = /\/(seo|wpx|shx)\/[a-z-]+\.js$|\/dev\/(regex-tester|sql-formatter|html-formatter|cron-expression-generator|markdown-to-html-converter|password-generator)\.js$/;
const newer = (name, css, kits) => ({ name, setup(b) {
  b.onResolve({ filter: /\/registry\.js$/ }, () => ({ path: 'registry-' + name, namespace: name + 'reg' }));
  b.onResolve({ filter: /kit-[a-z-]+\.css$/ }, a => (css.test(a.path) ? undefined : { path: a.path, namespace: 'stubcss' }));
  b.onLoad({ filter: /.*/, namespace: name + 'reg' }, () => ({ contents: kits.map(([id, label, file, x], i) => `import { ${x} as t${i} } from ${JSON.stringify(path.resolve(file).replace(/\\/g, '/'))};`).join('\n') + `
export const KITS = [${kits.map(([id, label], i) => `{ id: '${id}', label: '${label}', title: '${label} tools', tools: t${i} }`).join(', ')}];
for (const k of KITS) for (const t of k.tools) { t.kit = k.id; t.category = k.label; }
export const KIT_TOOLS = KITS.flatMap(k => k.tools);`, loader: 'js', resolveDir: path.resolve('js') }));
  b.onLoad({ filter: /.*/, namespace: 'stubcss' }, () => ({ contents: '', loader: 'text' }));
} });
const seoOnly = newer('seo', /kit-(office|dev|x-[st])\.css$/, [['seo', 'SEO', 'js/kits/seo-more.js', 'SEO_MORE']]);
const wpOnly = newer('wpx', /kit-(office|dev|x-w)\.css$/, [['wordpress', 'WordPress', 'js/kits/wp-more.js', 'WP_MORE']]);
const shxOnly = newer('shx', /kit-(office|dev|x-h)\.css$/, [['shopify', 'Shopify', 'js/kits/shopify-more.js', 'SHOPIFY_MORE']]);
const codeOnly = newer('code', /kit-(office|dev|x-c)\.css$/, [['dev', 'Developer', 'js/kits/dev-more.js', 'DEV_MORE']]);
// Social media downloaders: js/element.social.bundle.js.
const socialOnly = newer('social', /kit-social\.css$/, [['social', 'Social media', 'js/kits/social.js', 'SOCIAL_TOOLS']]);
// Writing tools (spelling, humanizer, paraphrasing, summaries, article, headline, product and email writers): js/element.write.bundle.js.
const WRITE = /\/write\/[a-z-]+\.js$/;
const writeOnly = newer('write', /kit-(office|text|dev|write|write-b)\.css$/, [['text', 'Writing', 'js/kits/write.js', 'WRITE_TOOLS'], ['pro', 'Pro', 'js/kits/write.js', 'WRITE_SELLER']]);
// Hub / other kits: the studio stylesheet is not needed, and the tools of the two files above are only listed there (name, text and icon).
const noStudioCss = { name: 'no-studio-css', setup(b) {
  b.onResolve({ filter: /kit-(studio(-tools)?|dev|write(-b)?|x-[a-z]|pro-[k-q])\.css$/ }, a => ({ path: a.path, namespace: 'stubcss' }));
  b.onResolve({ filter: MORE }, a => ({ path: a.path, namespace: 'morestub' }));
  b.onResolve({ filter: MAKE }, a => ({ path: a.path, namespace: 'morestub' }));
  b.onResolve({ filter: WRITE }, a => ({ path: a.path, namespace: 'morestub' }));
  b.onResolve({ filter: PHOTO }, a => ({ path: a.path, namespace: 'morestub' }));
  b.onResolve({ filter: DEV }, a => ({ path: a.path, namespace: 'morestub' }));
  b.onResolve({ filter: NEWER }, a => ({ path: a.path, namespace: 'morestub' }));
  b.onLoad({ filter: /.*/, namespace: 'morestub' }, () => ({ contents: "const f = () => { throw new Error('This tool is in its own bundle'); }; export { f as mount, f as mountCard, f as mountFavicon, f as mountCollage, f as mountWordCloud, f as mountFonts, f as mountPalette, f as mountCalendar, f as mountSketch, f as mountInvitation, f as mountCertificate, f as mountThumbnail, f as mountCookies, f as mountJson, f as mountJsonCsv, f as mountJwt, f as mountBase64, f as mountUrl, f as mountTimestamp, f as mountHash, f as mountText, f as mountBorder, f as mountFilters, f as mountBlur, f as mountCircle, f as mountResize, f as mountSpell, f as mountHumanize, f as mountParaphrase, f as mountSummarize, f as mountArticle, f as mountHeadline, f as mountProduct, f as mountEmail };", loader: 'js' }));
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
  esbuild.build({ ...common, outfile: 'js/element.make.bundle.js', plugins: [makeOnly] }),
  esbuild.build({ ...common, outfile: 'js/element.photo.bundle.js', plugins: [photoOnly] }),
  esbuild.build({ ...common, outfile: 'js/element.write.bundle.js', plugins: [writeOnly] }),
  esbuild.build({ ...common, outfile: 'js/element.social.bundle.js', plugins: [socialOnly] }),
  esbuild.build({ ...common, outfile: 'js/element.dev.bundle.js', plugins: [devOnly] }),
  esbuild.build({ ...common, outfile: 'js/element.seo.bundle.js', plugins: [seoOnly] }),
  esbuild.build({ ...common, outfile: 'js/element.wpx.bundle.js', plugins: [wpOnly] }),
  esbuild.build({ ...common, outfile: 'js/element.shx.bundle.js', plugins: [shxOnly] }),
  esbuild.build({ ...common, outfile: 'js/element.code.bundle.js', plugins: [codeOnly] }),
]).catch(() => process.exit(1));
