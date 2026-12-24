// Child theme files from one settings object. Pure text; the screenshot is drawn by the screen module.
import { q, cmt, slugify, ident } from './xw-php.js';

// css: what the parent theme does with stylesheets. own = only its own files, active = get_stylesheet_uri(), both = its own and the child's, none = nothing
export const PARENTS = [
  ['twentytwentyfive', 'Twenty Twenty-Five', 'own', 1], ['twentytwentyfour', 'Twenty Twenty-Four', 'none', 1], ['twentytwentythree', 'Twenty Twenty-Three', 'none', 1], ['twentytwentytwo', 'Twenty Twenty-Two', 'own', 1],
  ['twentytwentyone', 'Twenty Twenty-One', 'own', 0], ['twentytwenty', 'Twenty Twenty', 'active', 0], ['twentynineteen', 'Twenty Nineteen', 'active', 0], ['twentyseventeen', 'Twenty Seventeen', 'active', 0],
  ['astra', 'Astra', 'own', 0], ['hello-elementor', 'Hello Elementor', 'own', 0], ['kadence', 'Kadence', 'own', 0], ['generatepress', 'GeneratePress', 'both', 0], ['oceanwp', 'OceanWP', 'own', 0], ['blocksy', 'Blocksy', 'own', 0], ['neve', 'Neve', 'own', 0], ['storefront', 'Storefront', 'both', 0], ['Divi', 'Divi', 'active', 0],
];
export const CSS_MODES = [
  ['own', 'Only its own CSS', 'The parent uses get_template_directory_uri() or files of its own. Your style.css is never loaded, so functions.php adds it after the parent.'],
  ['active', 'The active theme\u2019s style.css', 'The parent uses get_stylesheet_uri(), which now points to your child theme. Your CSS loads by itself, but the parent\u2019s style.css no longer does, so functions.php adds that one.'],
  ['both', 'Its own and the child\u2019s', 'The parent already loads both files. Adding either again would load it twice, so functions.php adds neither.'],
  ['none', 'No stylesheet at all', 'Common in block themes, where the design comes from theme.json. functions.php loads your style.css so CSS you write there works.'],
];
export const TEMPLATES = ['header.php', 'footer.php', 'single.php', 'page.php', 'archive.php', 'search.php', '404.php', 'sidebar.php', 'front-page.php', 'index.php'];
export const BLOCK_TEMPLATES = [['templates/page.html', 'Page'], ['templates/single.html', 'Single post'], ['templates/archive.html', 'Archive'], ['templates/404.html', 'Not found'], ['templates/index.html', 'Index']];
export const PARTS = [['parts/header.html', 'Header'], ['parts/footer.html', 'Footer']];

export const defaults = () => ({ pick: 'twentytwentyfive', parent: 'twentytwentyfive', parentName: 'Twenty Twenty-Five', css: 'own', block: true, name: 'Twenty Twenty-Five Child', folder: '', author: '', authorUri: '', uri: '', version: '1.0.0', description: 'A child theme of Twenty Twenty-Five.', td: '', minWp: '6.5', minPhp: '7.4', accent: '#2F4A3C', style: 'arcs',
  customCss: false, customJs: false, editor: false, langs: false, woo: false, login: false, templates: [], blockTemplates: [], parts: [], logoName: '' });
export const folderOf = s => (s.folder.trim() ? s.folder.trim() : slugify(s.name) || 'child-theme');
export const tdOf = s => slugify(s.td) || slugify(folderOf(s)) || 'child-theme';

// Reads the parent's functions.php and says how it loads CSS
export function detect(src) {
  const t = src.replace(/\/\*[\s\S]*?\*\/|(^|[^:'"])\/\/[^\n]*/g, '$1');
  const active = /get_stylesheet_uri\s*\(|get_stylesheet_directory_uri\s*\(\s*\)\s*\.\s*['"]\/style(\.min)?\.css|get_theme_file_uri\s*\(\s*['"]\/?style(\.min)?\.css/.test(t);
  const own = /(get_template_directory_uri\s*\(\s*\)\s*\.\s*['"]\/[^'"]*\.css|get_parent_theme_file_uri\s*\(\s*['"][^'"]*\.css)/.test(t);
  const child = /is_child_theme\s*\(/.test(t);
  return active && (own || child) ? 'both' : active ? 'active' : own ? 'own' : /wp_enqueue_style/.test(t) ? 'own' : 'none';
}

export function check(s) {
  const o = [], f = folderOf(s), add = (k, t, d) => o.push({ k, t, d });
  if (!s.name.trim()) add('err', 'Give the theme a name.');
  if (!s.parent.trim()) add('err', 'Enter the folder name of the parent theme.', 'It is the name of its folder in wp-content/themes.');
  else if (!/^[\w.-]+(\/[\w.-]+)?$/.test(s.parent.trim())) add('err', 'The parent folder name has characters that do not belong there.', 'Copy it from wp-content/themes, for example twentytwentyfive. It is not the display name.');
  if (!/^[A-Za-z0-9][\w.-]*$/.test(f)) add('err', 'The folder name may hold letters, numbers, hyphens and underscores.');
  if (f.toLowerCase() === s.parent.trim().toLowerCase()) add('err', 'The child theme needs its own folder name.', 'With the same name it would overwrite the parent theme.');
  if (!/^\d+(\.\d+){0,3}([-.]?[\w.]+)?$/.test(s.version.trim())) add('err', 'Use a version such as 1.0.0.', 'WordPress adds it to the CSS address, so browsers fetch the new file when it changes.');
  for (const [k, l] of [['uri', 'theme'], ['authorUri', 'author']]) if (s[k].trim() && !/^https?:\/\/\S+$/i.test(s[k].trim())) add('warn', `The ${l} link should start with https://.`);
  const p = PARENTS.find(x => x[0].toLowerCase() === s.parent.trim().toLowerCase());
  if (p && p[0] !== s.parent.trim()) add('err', `The folder is written "${p[0]}".`, 'Capital letters count on most servers.');
  if (p && !!p[3] !== s.block) add('warn', p[3] ? `${p[1]} is a block theme.` : `${p[1]} is a classic theme.`, p[3] ? 'Switch the theme kind to Block theme, or your PHP templates will not be used.' : 'HTML templates in a child theme would switch the site to the Site Editor and hide the parent\u2019s PHP templates.');
  if (s.parent === 'Divi') add('info', 'Divi has changed how it loads CSS between versions.', 'After activating, view the page source and look for two style.css files. If one shows up twice, choose "Its own and the child\u2019s".');
  if (s.block && s.woo) add('info', 'Block themes use block templates for WooCommerce.', 'PHP files in the woocommerce folder still work for emails and classic templates only.');
  if (s.login && !s.logoName) add('info', 'The login logo is a drawing with the theme\u2019s initials.', 'Choose your own image to replace it.');
  return o;
}

const doc = (title, lines = []) => `/**\n * ${title}\n${lines.length ? ' *\n' + lines.map(l => ` * ${l}`).join('\n') + '\n' : ''} */\n`;
export function styleCss(s) {
  const rows = [['Theme Name', s.name], ['Theme URI', s.uri], ['Description', s.description], ['Author', s.author], ['Author URI', s.authorUri], ['Template', s.parent.trim()], ['Version', s.version], ['Requires at least', s.minWp], ['Requires PHP', s.minPhp], ['License', 'GNU General Public License v2 or later'], ['License URI', 'https://www.gnu.org/licenses/gpl-2.0.html'], ['Text Domain', tdOf(s)]].filter(r => cmt(r[1]));
  return `/*\n${rows.map(([k, v]) => `${k}: ${cmt(v)}`).join('\n')}\n*/\n\n/* Your CSS goes below this line. */\n`;
}
export function functionsPhp(s) {
  const p = ident(folderOf(s), 'theme'), td = tdOf(s), own = s.css === 'own' || s.css === 'none', par = s.css === 'active';
  let o = `<?php\n${doc(`Functions of ${cmt(s.name) || 'the child theme'}`, ['WordPress loads this file before the functions.php of the parent theme.', '', `@package ${cmt(folderOf(s))}`])}\nif ( ! defined( 'ABSPATH' ) ) {\n\texit;\n}\n`;
  const fn = (name, d, hook, body, pr) => { o += `\n${doc(d)}function ${p}_${name}() {\n${body}}\nadd_action( '${hook}', '${p}_${name}'${pr ? `, ${pr}` : ''} );\n`; };
  const setup = (s.langs ? `\tload_child_theme_textdomain( ${q(td)}, get_stylesheet_directory() . '/languages' );\n` : '') + (s.editor ? `${s.block ? '' : "\tadd_theme_support( 'editor-styles' );\n"}\tadd_editor_style( 'assets/css/editor.css' );\n` : '');
  if (setup) fn('setup', s.langs && s.editor ? 'Loads translations and editor styles.' : s.langs ? 'Loads translations.' : 'Loads styles inside the editor.', 'after_setup_theme', setup, 11);
  const ver = `\t$version = wp_get_theme()->get( 'Version' );\n`;
  if (par) fn('parent_styles', 'Loads the stylesheet of the parent theme before the child stylesheet.', 'wp_enqueue_scripts', `\twp_enqueue_style(\n\t\t'${p}-parent',\n\t\tget_parent_theme_file_uri( 'style.css' ),\n\t\tarray(),\n\t\twp_get_theme( get_template() )->get( 'Version' )\n\t);\n`, 5);
  if (own || s.customCss || s.customJs) {
    const st = (h, f) => `\twp_enqueue_style( '${p}-${h}', ${f}, array(), $version );\n`;
    fn('assets', 'Loads the files of the child theme after those of the parent theme.', 'wp_enqueue_scripts', ver + '\n' + (own ? st('style', 'get_stylesheet_uri()') : '') + (s.customCss ? st('custom', "get_theme_file_uri( 'assets/css/custom.css' )") : '') + (s.customJs ? `\twp_enqueue_script(\n\t\t'${p}-custom',\n\t\tget_theme_file_uri( 'assets/js/custom.js' ),\n\t\tarray(),\n\t\t$version,\n\t\tarray(\n\t\t\t'in_footer' => true,\n\t\t\t'strategy'  => 'defer',\n\t\t)\n\t);\n` : ''), 20);
  }
  if (s.login) {
    fn('login_logo', 'Shows your own logo on the login page.', 'login_enqueue_scripts', `\t$logo = get_theme_file_uri( 'assets/images/login-logo.png' );\n\t$css  = sprintf(\n\t\t'.login h1 a { width: 100%%; height: 96px; background: url("%s") center / contain no-repeat; }',\n\t\tesc_url( $logo )\n\t);\n\n\twp_add_inline_style( 'login', $css );\n`);
    o += `\n${doc('Links the login logo to your site instead of WordPress.org.', ['@return string Address of the home page.'])}function ${p}_login_url() {\n\treturn home_url( '/' );\n}\nadd_filter( 'login_headerurl', '${p}_login_url' );\n\n${doc('Uses the site name as the text of the login logo.', ['@return string Site name.'])}function ${p}_login_text() {\n\treturn get_bloginfo( 'name' );\n}\nadd_filter( 'login_headertext', '${p}_login_text' );\n`;
  }
  if (!setup && !par && !own && !s.customCss && !s.customJs && !s.login) o += '\n// The parent theme already loads your style.css. Add your own functions below.\n';
  return o;
}
const overridePhp = (s, f) => { const part = ['header.php', 'footer.php', 'sidebar.php'].includes(f); return `<?php\n${doc(`Template override: ${f}`, ['For now this shows the version of the parent theme, so nothing changes.', `To edit it, copy the code of wp-content/themes/${cmt(s.parent)}/${f} over this file.`, '', `@package ${cmt(folderOf(s))}`])}\nif ( ! defined( 'ABSPATH' ) ) {\n\texit;\n}\n\n$${ident(folderOf(s), 'theme')}_template = get_parent_theme_file_path( '${f}' );\n\nif ( file_exists( $${ident(folderOf(s), 'theme')}_template ) ) {\n\trequire $${ident(folderOf(s), 'theme')}_template;\n}${part || f === 'index.php' ? '' : ` else {\n\trequire get_parent_theme_file_path( 'index.php' );\n}`}\n`; };
const wrapT = inner => `<!-- wp:template-part {"slug":"header","tagName":"header"} /-->\n\n<!-- wp:group {"tagName":"main","layout":{"type":"constrained"}} -->\n<main class="wp-block-group">\n${inner}\n</main>\n<!-- /wp:group -->\n\n<!-- wp:template-part {"slug":"footer","tagName":"footer"} /-->\n`;
const QUERY = '<!-- wp:query {"query":{"perPage":10,"pages":0,"offset":0,"postType":"post","order":"desc","orderBy":"date","inherit":true}} -->\n<div class="wp-block-query"><!-- wp:post-template -->\n<!-- wp:post-title {"isLink":true} /-->\n\n<!-- wp:post-excerpt /-->\n<!-- /wp:post-template -->\n\n<!-- wp:query-pagination -->\n<!-- wp:query-pagination-previous /-->\n\n<!-- wp:query-pagination-numbers /-->\n\n<!-- wp:query-pagination-next /-->\n<!-- /wp:query-pagination --></div>\n<!-- /wp:query -->';
const BLOCK = {
  'templates/page.html': wrapT('<!-- wp:post-title {"level":1} /-->\n\n<!-- wp:post-content {"layout":{"type":"constrained"}} /-->'),
  'templates/single.html': wrapT('<!-- wp:post-title {"level":1} /-->\n\n<!-- wp:post-date /-->\n\n<!-- wp:post-featured-image /-->\n\n<!-- wp:post-content {"layout":{"type":"constrained"}} /-->'),
  'templates/archive.html': wrapT('<!-- wp:query-title {"type":"archive"} /-->\n\n' + QUERY), 'templates/index.html': wrapT(QUERY),
  'templates/404.html': wrapT('<!-- wp:heading {"level":1} -->\n<h1 class="wp-block-heading">Page not found</h1>\n<!-- /wp:heading -->\n\n<!-- wp:search {"label":"Search","buttonText":"Search"} /-->'),
  'parts/header.html': '<!-- wp:group {"layout":{"type":"flex","justifyContent":"space-between"}} -->\n<div class="wp-block-group"><!-- wp:site-title {"level":0} /-->\n\n<!-- wp:navigation /--></div>\n<!-- /wp:group -->\n',
  'parts/footer.html': '<!-- wp:group {"layout":{"type":"constrained"}} -->\n<div class="wp-block-group"><!-- wp:site-title {"level":0} /-->\n\n<!-- wp:site-tagline /--></div>\n<!-- /wp:group -->\n',
};
// -> [{ path, text }] without the pictures
export function build(s) {
  const f = [{ path: 'style.css', text: styleCss(s) }, { path: 'functions.php', text: functionsPhp(s) }];
  if (s.customCss) f.push({ path: 'assets/css/custom.css', text: '/* Loaded after style.css, on the site only. */\n' });
  if (s.customJs) f.push({ path: 'assets/js/custom.js', text: `document.addEventListener( 'DOMContentLoaded', () => {\n\t// Your code goes here.\n} );\n` });
  if (s.editor) f.push({ path: 'assets/css/editor.css', text: '/* Loaded inside the editor, so it looks like the site. */\n' });
  if (s.langs) f.push({ path: 'languages/', text: '' });
  if (s.block) {
    f.push({ path: 'theme.json', text: `{\n\t"$schema": "https://schemas.wp.org/wp/${s.minWp}/theme.json",\n\t"version": ${Number(s.minWp) >= 6.6 ? 3 : 2},\n\t"settings": {},\n\t"styles": {}\n}\n` });
    f.push({ path: 'templates/', text: '' }, { path: 'parts/', text: '' });
    for (const p of [...s.blockTemplates, ...s.parts]) if (BLOCK[p]) f.push({ path: p, text: BLOCK[p] });
  } else for (const t of s.templates) f.push({ path: t, text: overridePhp(s, t) });
  if (s.woo) f.push({ path: 'woocommerce/README.txt', text: 'Put changed WooCommerce templates in this folder.\n\n1. Find the file in wp-content/plugins/woocommerce/templates.\n2. Copy it here with the same folders, without the word "templates".\n   Example: templates/single-product/price.php becomes woocommerce/single-product/price.php\n3. Edit the copy and leave the @version line in it.\n\nWooCommerce > Status lists copies that are older than the plugin. Update those after WooCommerce updates.\n' });
  return f.filter(x => !x.path.endsWith('/') || !f.some(y => y !== x && y.path.startsWith(x.path)));
}
