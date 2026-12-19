// Builds a private copy of the design bundle (js/element.design.sticker-test.bundle.js, delete after the test) so the real element can be tested
// with the current sticker sources without touching the shared js/element.design.bundle.js.
const esbuild = require('C:/Users/Pc/Downloads/shopify-tools-work/pw/node_modules/esbuild'), path = require('path');
const root = path.resolve(__dirname, '../..');
const designOnly = { name: 'design-only', setup(b) {
  b.onResolve({ filter: /\/registry\.js$/ }, () => ({ path: 'registry-design', namespace: 'designreg' }));
  b.onResolve({ filter: /kit-[a-z-]+\.css$/ }, a => (/kit-studio\.css$/.test(a.path) ? undefined : { path: a.path, namespace: 'stubcss' }));
  b.onLoad({ filter: /.*/, namespace: 'designreg' }, () => ({ contents: `import { DESIGN_TOOLS } from ${JSON.stringify(path.join(root, 'js/kits/studio/index.js').replace(/\\/g, '/'))};
export const KITS = [{ id: 'design', label: 'Design', title: 'Design tools', tools: DESIGN_TOOLS }];
for (const k of KITS) for (const t of k.tools) { t.kit = k.id; t.category = k.label; }
export const KIT_TOOLS = KITS.flatMap(k => k.tools);`, loader: 'js', resolveDir: path.join(root, 'js') }));
  b.onLoad({ filter: /.*/, namespace: 'stubcss' }, () => ({ contents: '', loader: 'text' }));
} };
esbuild.build({ entryPoints: [path.join(root, 'js/element.js')], bundle: true, minify: true, format: 'esm', target: 'es2020', loader: { '.css': 'text' }, legalComments: 'none', logLevel: 'info', outfile: path.join(root, 'js/element.design.sticker-test.bundle.js'), plugins: [designOnly] }).catch(e => { console.error("BUILD FAIL", e.message); process.exit(1); });
