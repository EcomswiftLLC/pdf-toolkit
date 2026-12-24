// Post type and taxonomy code from one settings object, and back again from existing code.
import { q, arr, raw, tr, trx, cmt, slugify, ident, php, indent, calls, get, str, Arr, Fn, Raw, shq, lcf, pluralOf, lineOf } from './xw-php.js';

export const RESERVED = 'post page attachment revision nav_menu_item custom_css customize_changeset oembed_cache user_request wp_block wp_global_styles wp_navigation wp_template wp_template_part wp_font_family wp_font_face'.split(' ');
export const RISKY = ['action', 'author', 'order', 'theme'];
export const RESERVED_TERMS = 'attachment attachment_id author author_name calendar cat category category__and category__in category__not_in category_name comments_per_page comments_popup custom customize_messenger_channel customized cpage day debug embed error exact feed fields hour link_category m minute monthnum more name nav_menu nonce nopaging offset order orderby p page page_id paged pagename pb perm post post__in post__not_in post_format post_mime_type post_status post_tag post_type posts posts_per_archive_page posts_per_page preview robots s search second sentence showposts static status subpost subpost_id tag tag__and tag__in tag__not_in tag_id tag_slug__and tag_slug__in taxonomy tb term terms theme title type types w withcomments withoutcomments year'.split(' ');
export const SUPPORTS = [['title', 'Title'], ['editor', 'Editor'], ['excerpt', 'Excerpt'], ['thumbnail', 'Featured image'], ['author', 'Author'], ['comments', 'Comments'], ['revisions', 'Revisions'], ['custom-fields', 'Custom fields'], ['page-attributes', 'Order and parent'], ['trackbacks', 'Trackbacks'], ['post-formats', 'Post formats']];
export const DASHICONS = 'admin-appearance admin-collapse admin-comments admin-customizer admin-generic admin-home admin-links admin-media admin-multisite admin-network admin-page admin-plugins admin-post admin-settings admin-site admin-site-alt admin-site-alt2 admin-site-alt3 admin-tools admin-users airplane album align-center align-left align-right align-wide analytics archive art awards backup bank beer bell block-default book book-alt buddicons-activity buddicons-community buddicons-forums buddicons-friends buddicons-groups buddicons-pm buddicons-replies buddicons-topics buddicons-tracking building businessman businessperson businesswoman button calculator calendar calendar-alt camera camera-alt car carrot cart category chart-area chart-bar chart-line chart-pie clipboard clock cloud cloud-saved cloud-upload code-standards coffee color-picker columns controls-play controls-volumeon cover-image dashboard database database-add database-export database-import database-view desktop download drumstick edit edit-large edit-page editor-code editor-help editor-ol editor-paragraph editor-quote editor-spellcheck editor-table editor-ul editor-video email email-alt embed-audio embed-generic embed-photo embed-post embed-video excerpt-view external feedback filter flag food format-aside format-audio format-chat format-gallery format-image format-quote format-status format-video forms games grid-view groups hammer heading heart hourglass html id id-alt images-alt images-alt2 index-card info insert laptop layout lightbulb list-view location location-alt lock marker media-archive media-audio media-code media-default media-document media-interactive media-spreadsheet media-text media-video megaphone menu microphone migrate money money-alt move nametag networking open-folder palmtree paperclip pdf performance pets phone playlist-audio playlist-video plugins-checked portfolio post-status printer privacy products randomize rest-api rss saved schedule screenoptions search share share-alt shield shield-alt shortcode slides smartphone smiley sort sos star-empty star-filled star-half sticky store superhero superhero-alt tablet tag tagcloud testimonial text text-page thumbs-down thumbs-up tickets tickets-alt translation unlock universal-access update vault video-alt video-alt2 video-alt3 visibility warning welcome-learn-more welcome-widgets-menus welcome-write-blog wordpress yes'.split(' ');

export const newTax = (o = {}) => ({ key: 'genre', singular: 'Genre', plural: 'Genres', hierarchical: true, public: true, rest: true, restBase: '', adminColumn: true, quickEdit: true, tagcloud: true, navMenus: true, slug: '', withFront: true, deep: false, rewrite: true, queryVar: '', also: '', defaultTerm: '', caps: false, sort: false, description: '', labels: {}, extra: [], ...o });
export const defaults = () => ({ key: 'book', singular: 'Book', plural: 'Books', description: '', td: 'my-books', prefix: 'mybooks', hierarchical: false, public: true, publiclyQueryable: 'auto', excludeSearch: 'auto', showUi: true, menu: 'top', menuParent: 'edit.php', navMenus: 'auto', adminBar: 'auto', rest: true, restBase: '', blockEditor: true, supports: ['title', 'editor', 'excerpt', 'thumbnail', 'revisions'], icon: 'book', position: '20', archive: true, archiveSlug: '', rewrite: true, slug: 'books', withFront: true, feeds: 'auto', pages: true, queryVar: true, queryVarName: '', canExport: true, deleteWithUser: 'auto', caps: 'post', capS: '', capP: '', template: '', templateLock: '', core: [], labels: {}, extra: [], taxes: [newTax()], full: false, pluginName: 'My Books', version: '1.0.0' });
const S = s => s.singular.trim() || 'Item', P = s => s.plural.trim() || pluralOf(S(s));

export function ptLabels(s) {
  const a = S(s), b = P(s), x = lcf(a), y = lcf(b), an = /^[aeiou]/i.test(x) ? 'an' : 'a';
  return [['name', b], ['singular_name', a], ['menu_name', b], ['name_admin_bar', a], ['add_new', `Add ${a}`], ['add_new_item', `Add ${a}`], ['edit_item', `Edit ${a}`], ['new_item', `New ${a}`], ['view_item', `View ${a}`], ['view_items', `View ${b}`], ['search_items', `Search ${b}`], ['not_found', `No ${y} found.`], ['not_found_in_trash', `No ${y} found in Trash.`], ...(s.hierarchical ? [['parent_item_colon', `Parent ${a}:`]] : []), ['all_items', `All ${b}`], ['archives', `${a} Archives`], ['attributes', `${a} Attributes`], ['insert_into_item', `Insert into ${x}`], ['uploaded_to_this_item', `Uploaded to this ${x}`], ...(s.supports.includes('thumbnail') ? [['featured_image', 'Featured image'], ['set_featured_image', 'Set featured image'], ['remove_featured_image', 'Remove featured image'], ['use_featured_image', 'Use as featured image']] : []),
    ['filter_items_list', `Filter ${y} list`], ['filter_by_date', 'Filter by date'], ['items_list_navigation', `${b} list navigation`], ['items_list', `${b} list`], ['item_published', `${a} published.`], ['item_published_privately', `${a} published privately.`], ['item_reverted_to_draft', `${a} reverted to draft.`], ['item_trashed', `${a} trashed.`], ['item_scheduled', `${a} scheduled.`], ['item_updated', `${a} updated.`], ['item_link', `${a} Link`], ['item_link_description', `A link to ${an} ${x}.`]];
}
export function taxLabels(t) {
  const a = S(t), b = P(t), x = lcf(a), y = lcf(b), an = /^[aeiou]/i.test(x) ? 'an' : 'a';
  return [['name', b], ['singular_name', a], ['menu_name', b], ['search_items', `Search ${b}`], ['all_items', `All ${b}`], ...(t.hierarchical ? [['parent_item', `Parent ${a}`], ['parent_item_colon', `Parent ${a}:`], ['filter_by_item', `Filter by ${x}`]] : [['popular_items', `Popular ${b}`], ['separate_items_with_commas', `Separate ${y} with commas`], ['add_or_remove_items', `Add or remove ${y}`], ['choose_from_most_used', `Choose from the most used ${y}`]]),
    ['edit_item', `Edit ${a}`], ['view_item', `View ${a}`], ['update_item', `Update ${a}`], ['add_new_item', `Add ${a}`], ['new_item_name', `New ${a} Name`], ['not_found', `No ${y} found.`], ['no_terms', `No ${y}`], ['items_list_navigation', `${b} list navigation`], ['items_list', `${b} list`], ['back_to_items', `\u2190 Go to ${b}`], ['item_link', `${a} Link`], ['item_link_description', `A link to ${an} ${x}.`]];
}
const labelArr = (list, over, td, ctx) => arr(list.map(([k, v]) => { const t = over[k] || v; return [k, k === 'name' ? trx(t, `${ctx} general name`, td) : k === 'singular_name' ? trx(t, `${ctx} singular name`, td) : tr(t, td)]; }));

// one block per line: core/heading {"level":2}
export function parseTemplate(text) {
  const out = [], errors = [];
  String(text).split('\n').forEach((l, i) => { const t = l.trim(); if (!t) return; const m = /^([a-z][a-z0-9-]*\/[a-z][a-z0-9-]*|[a-z][a-z0-9-]*)\s*(\{.*\})?$/.exec(t); if (!m) { errors.push(`Line ${i + 1}: write a block name such as core/paragraph, then optional settings in { }.`); return; } let a = null; if (m[2]) try { a = JSON.parse(m[2]); } catch (e) { errors.push(`Line ${i + 1}: the part in { } is not valid JSON.`); return; } out.push([m[1].includes('/') ? m[1] : 'core/' + m[1], a]); });
  return { list: out, errors };
}
const toPhp = v => (Array.isArray(v) ? v.map(toPhp) : v && typeof v === 'object' ? arr(Object.entries(v).map(([k, x]) => [k, toPhp(x)])) : v);
const capsOf = s => { const a = s.capS.trim() || slugify(S(s), '_') || s.key, b = s.capP.trim() || slugify(P(s), '_') || a + 's'; return [a, a === b ? b + 's' : b]; };
export const primitiveCaps = s => { const b = capsOf(s)[1]; return ['edit', 'edit_others', 'publish', 'read_private', 'delete', 'delete_private', 'delete_published', 'delete_others', 'edit_private', 'edit_published'].map(x => `${x}_${b}`); };
const taxCaps = t => { const p = slugify(P(t), '_') || t.key; return [['manage_terms', `manage_${p}`], ['edit_terms', `edit_${p}`], ['delete_terms', `delete_${p}`], ['assign_terms', `assign_${p}`]]; };
export const allCaps = s => [...(s.caps === 'custom' ? primitiveCaps(s) : []), ...s.taxes.filter(t => t.caps).flatMap(t => taxCaps(t).map(c => c[1]))];

export function ptArgs(s) {
  const o = [], add = (k, v, def) => { if (s.full || v !== def) o.push([k, v]); }, tri = (v, d) => (v === 'auto' || v === '' ? d : v === true || v === 'true');
  o.push(['labels', raw('$labels')]); if (s.description.trim()) o.push(['description', tr(s.description.trim(), s.td)]);
  o.push(['public', s.public]); o.push(['hierarchical', s.hierarchical]);
  add('exclude_from_search', tri(s.excludeSearch, !s.public), !s.public); add('publicly_queryable', tri(s.publiclyQueryable, s.public), s.public);
  add('show_ui', s.showUi, s.public); const menu = !s.showUi || s.menu === 'none' ? false : s.menu === 'sub' ? s.menuParent.trim() || 'edit.php' : true; add('show_in_menu', menu, s.showUi);
  add('show_in_nav_menus', tri(s.navMenus, s.public), s.public); add('show_in_admin_bar', tri(s.adminBar, !!menu), !!menu);
  o.push(['show_in_rest', s.rest]); if (s.rest && s.restBase.trim()) o.push(['rest_base', s.restBase.trim()]);
  if (menu === true) { if (String(s.position).trim() !== '') o.push(['menu_position', Number(s.position)]); if (s.icon) o.push(['menu_icon', /^(data:|https?:|none$)/.test(s.icon) ? s.icon : 'dashicons-' + s.icon.replace(/^dashicons-/, '')]); }
  if (s.caps === 'custom') { o.push(['capability_type', capsOf(s)], ['map_meta_cap', true]); } else { add('capability_type', s.caps, 'post'); }
  o.push(['supports', s.supports.length ? s.supports : false]); const tx = [...s.core, ...s.taxes.filter(t => t.key).map(t => t.key)]; if (tx.length) o.push(['taxonomies', tx]);
  o.push(['has_archive', s.archive ? s.archiveSlug.trim() || true : false]);
  if (!s.rewrite) o.push(['rewrite', false]); else { const r = [['slug', s.slug.trim() || s.key]]; if (s.full || !s.withFront) r.push(['with_front', s.withFront]); if (s.feeds !== 'auto') r.push(['feeds', tri(s.feeds)]); if (s.full || !s.pages) r.push(['pages', s.pages]); o.push(['rewrite', arr(r)]); }
  add('query_var', s.queryVar ? s.queryVarName.trim() || true : false, true); add('can_export', s.canExport, true); if (s.deleteWithUser !== 'auto') o.push(['delete_with_user', tri(s.deleteWithUser)]);
  const tp = parseTemplate(s.template).list; if (tp.length) { o.push(['template', tp.map(([n, a]) => (a ? [n, toPhp(a)] : [n]))]); if (s.templateLock) o.push(['template_lock', s.templateLock]); }
  return arr([...o, ...s.extra]);
}
export function taxArgs(t, s) {
  const o = [['labels', raw('$labels')]], add = (k, v, d) => { if (s.full || v !== d) o.push([k, v]); };
  if (t.description.trim()) o.push(['description', tr(t.description.trim(), s.td)]);
  o.push(['public', t.public], ['hierarchical', t.hierarchical], ['show_in_rest', t.rest]); if (t.rest && t.restBase.trim()) o.push(['rest_base', t.restBase.trim()]);
  add('show_admin_column', t.adminColumn, false); add('show_in_quick_edit', t.quickEdit, t.public); add('show_tagcloud', t.tagcloud, t.public); add('show_in_nav_menus', t.navMenus, t.public);
  if (!t.rewrite) o.push(['rewrite', false]); else { const r = [['slug', t.slug.trim() || t.key.replace(/_/g, '-')]]; if (s.full || !t.withFront) r.push(['with_front', t.withFront]); if (s.full || t.deep) r.push(['hierarchical', t.deep]); o.push(['rewrite', arr(r)]); }
  if (t.queryVar.trim()) o.push(['query_var', t.queryVar.trim()]); if (t.sort) o.push(['sort', true]); if (t.defaultTerm.trim()) o.push(['default_term', arr([['name', t.defaultTerm.trim()], ['slug', slugify(t.defaultTerm) || 'default']])]);
  if (t.caps) o.push(['capabilities', arr(taxCaps(t))]);
  return arr([...o, ...t.extra]);
}
const doc = (t, extra = []) => `/**\n * ${t}\n${extra.map(x => ` * ${x}`.trimEnd()).join('\n')}${extra.length ? '\n' : ''} */\n`;
const objs = (t, s) => { const l = [s.key, ...t.also.split(/[\s,]+/).filter(Boolean)]; return [...new Set(l)]; };
const ptBody = s => `\t$labels = ${php(labelArr(ptLabels(s), s.labels, s.td, 'Post type'), 1)};\n\n\t$args = ${php(ptArgs(s), 1)};\n\n\tregister_post_type( ${q(s.key)}, $args );\n`;
const taxBody = (t, s) => `\t$labels = ${php(labelArr(taxLabels(t), t.labels, s.td, 'Taxonomy'), 1)};\n\n\t$args = ${php(taxArgs(t, s), 1)};\n\n\tregister_taxonomy( ${q(t.key)}, ${php(objs(t, s))}, $args );\n`;
const classicBody = s => `\treturn ${q(s.key)} === $post_type ? false : $use_block_editor;\n`;
const classic = s => s.rest && !s.blockEditor && s.supports.includes('editor');
const fnName = k => k.replace(/[^a-z0-9_]/g, '_');

export function snippet(s, cb = true) {
  const p = ident(s.prefix, 'my'), out = [];
  s.taxes.forEach(t => out.push(`${doc(`Registers the ${cmt(S(t))} taxonomy.`)}function ${p}_register_${fnName(t.key)}_taxonomy() {\n${taxBody(t, s)}}\nadd_action( 'init', '${p}_register_${fnName(t.key)}_taxonomy' );\n`));
  out.push(`${doc(`Registers the ${cmt(S(s))} post type.`)}function ${p}_register_${fnName(s.key)}_post_type() {\n${ptBody(s)}}\nadd_action( 'init', '${p}_register_${fnName(s.key)}_post_type' );\n`);
  if (classic(s)) out.push(`${doc(`Keeps the classic editor for ${cmt(P(s))}.`, ['', '@param bool   $use_block_editor Whether the block editor is used.', '@param string $post_type        Post type key.', '@return bool'])}function ${p}_${fnName(s.key)}_classic_editor( $use_block_editor, $post_type ) {\n${classicBody(s)}}\nadd_filter( 'use_block_editor_for_post_type', '${p}_${fnName(s.key)}_classic_editor', 10, 2 );\n`);
  return cb ? out.join('\n') : out;
}
export function classCode(s) {
  const name = (ident(s.prefix, 'my') + '_' + fnName(s.key)).split('_').filter(Boolean).map(w => w[0].toUpperCase() + w.slice(1)).join('_') + '_Post_Type';
  const m = (d, n, b, args = '', ex = []) => indent(`${doc(d, ex)}public function ${n}(${args ? ` ${args} ` : ''}) {\n${b}}\n`, 1);
  const cl = classic(s), all = [m('Adds the hooks.', 'register', `${s.taxes.length ? "\tadd_action( 'init', array( $this, 'register_taxonomies' ) );\n" : ''}\tadd_action( 'init', array( $this, 'register_post_type' ) );\n${cl ? "\tadd_filter( 'use_block_editor_for_post_type', array( $this, 'use_classic_editor' ), 10, 2 );\n" : ''}`)];
  if (s.taxes.length) all.push(m('Registers the taxonomies.', 'register_taxonomies', s.taxes.map(t => `\t$this->register_${fnName(t.key)}_taxonomy();\n`).join('')));
  all.push(m(`Registers the ${cmt(S(s))} post type.`, 'register_post_type', ptBody(s)));
  if (cl) all.push(m(`Keeps the classic editor for ${cmt(P(s))}.`, 'use_classic_editor', classicBody(s), '$use_block_editor, $post_type', ['', '@param bool   $use_block_editor Whether the block editor is used.', '@param string $post_type        Post type key.', '@return bool']));
  s.taxes.forEach(t => all.push(m(`Registers the ${cmt(S(t))} taxonomy.`, `register_${fnName(t.key)}_taxonomy`, taxBody(t, s)).replace('public function', 'private function')));
  return { name, text: `${doc(`Registers the ${cmt(S(s))} post type and its taxonomies.`)}class ${name} {\n\n${all.join('\n')}}\n\n( new ${name}() )->register();\n` };
}
const HEAD = (s, title) => `<?php\n${doc(title, ['', `@package ${ident(s.prefix, 'my')}`])}\nif ( ! defined( 'ABSPATH' ) ) {\n\texit;\n}\n\n`;
export const pluginSlug = s => slugify(s.pluginName) || slugify(P(s)) || 'custom-post-type';
export function plugin(s) {
  const p = ident(s.prefix, 'my'), k = fnName(s.key), caps = allCaps(s), reg = [...s.taxes.map(t => `\t${p}_register_${fnName(t.key)}_taxonomy();\n`), `\t${p}_register_${k}_post_type();\n`].join('');
  let o = `<?php\n/**\n * Plugin Name:       ${cmt(s.pluginName) || 'Custom Post Type'}\n * Description:       Adds the ${cmt(S(s))} post type${s.taxes.length ? ' and its taxonomies' : ''}.\n * Version:           ${cmt(s.version) || '1.0.0'}\n * Requires at least: 6.3\n * Requires PHP:      7.4\n * License:           GPL-2.0-or-later\n * License URI:       https://www.gnu.org/licenses/gpl-2.0.html\n${s.td ? ` * Text Domain:       ${cmt(s.td)}\n` : ''} *\n * @package ${p}\n */\n\nif ( ! defined( 'ABSPATH' ) ) {\n\texit;\n}\n\n${snippet(s)}\n`;
  if (caps.length) o += `${doc('Lists the capabilities used by this plugin.', ['', '@return string[]'])}function ${p}_capabilities() {\n\treturn ${php(arr(caps.map(c => [null, c])), 1)};\n}\n\n`;
  o += `${doc(`Registers everything once, then updates the permalink rules${caps.length ? ' and gives administrators access' : ''}.`)}function ${p}_activate() {\n${reg}${caps.length ? `\n\t$role = get_role( 'administrator' );\n\n\tif ( $role ) {\n\t\tforeach ( ${p}_capabilities() as $capability ) {\n\t\t\t$role->add_cap( $capability );\n\t\t}\n\t}\n\n` : ''}\tflush_rewrite_rules();\n}\nregister_activation_hook( __FILE__, '${p}_activate' );\n\n${doc('Removes the permalink rules. Content stays in the database.')}function ${p}_deactivate() {\n\tunregister_post_type( ${q(s.key)} );\n${caps.length ? `\n\t$role = get_role( 'administrator' );\n\n\tif ( $role ) {\n\t\tforeach ( ${p}_capabilities() as $capability ) {\n\t\t\t$role->remove_cap( $capability );\n\t\t}\n\t}\n\n` : ''}\tflush_rewrite_rules();\n}\nregister_deactivation_hook( __FILE__, '${p}_deactivate' );\n`;
  return o;
}
export const snippetFile = s => HEAD(s, `${cmt(S(s))} post type`) + snippet(s);
export const classFile = s => HEAD(s, `${cmt(S(s))} post type`) + classCode(s).text;
export function cli(s) {
  const t = s.td ? ` --textdomain=${shq(s.td)}` : ''; const l = [`# Writes starter files into the active theme`, `wp scaffold post-type ${shq(s.key)} --label=${shq(S(s))}${t}${s.icon && !/^(data|http|none)/.test(s.icon) ? ` --dashicon=${shq(s.icon.replace(/^dashicons-/, ''))}` : ''} --theme`];
  s.taxes.forEach(x => l.push(`wp scaffold taxonomy ${shq(x.key)} --post_types=${shq(objs(x, s).join(','))} --label=${shq(S(x))}${t} --theme`)); l.push('', '# Updates the permalink rules', 'wp rewrite flush');
  const c = allCaps(s); if (c.length) l.push('', '# Gives administrators the capabilities', `wp cap add administrator ${c.map(shq).join(' ')}`); return l.join('\n') + '\n';
}

export function check(s) {
  const o = [], add = (k, t, d) => o.push({ k, t, d });
  if (!s.key) add('err', 'Enter a post type key.'); else if (!/^[a-z0-9_-]+$/.test(s.key)) add('err', 'The post type key may hold only lowercase letters, numbers, dashes and underscores.', `Try "${slugify(s.key, '_').slice(0, 20)}".`);
  if (s.key.length > 20) add('err', `The post type key has ${s.key.length} characters. The limit is 20.`, 'WordPress refuses to register a longer key.');
  if (RESERVED.includes(s.key)) add('err', `"${s.key}" belongs to WordPress.`, `Add a prefix, for example ${ident(s.prefix, 'my').slice(0, 12)}_${s.key}.`.slice(0, 80)); else if (RISKY.includes(s.key)) add('err', `"${s.key}" clashes with a word WordPress uses in addresses.`, 'Choose another key.');
  if (['product', 'event', 'events', 'portfolio', 'testimonial', 'course'].includes(s.key)) add('warn', `Popular plugins also use "${s.key}".`, 'A short prefix avoids a clash. The address people see comes from the URL slug, not from the key.');
  if (!s.singular.trim() || !s.plural.trim()) add('err', 'Enter both names, one item and many.');
  if (!ident(s.prefix, '')) add('err', 'Enter a function prefix.');
  if (s.position !== '' && !/^\d+$/.test(String(s.position))) add('err', 'Menu position must be a whole number, such as 5 or 20.');
  if (s.blockEditor && s.supports.includes('editor') && !s.rest) add('warn', 'Without the REST API this type opens in the classic editor.', 'The block editor needs show_in_rest.');
  if (!s.supports.length) add('info', 'Nothing is supported, so the edit screen will be nearly empty.', 'This is right only when a plugin adds its own fields.');
  if (s.hierarchical && !s.supports.includes('page-attributes')) add('warn', 'Items can have a parent, but the parent box is hidden.', 'Tick "Order and parent".'); 
  if (s.archive && !s.public) add('warn', 'An archive on a type that is not public cannot be visited.');
  const T = parseTemplate(s.template); T.errors.forEach(e => add('err', 'Block template. ' + e)); if (T.list.length && !(s.rest && s.blockEditor && s.supports.includes('editor'))) add('warn', 'The block template is ignored without the block editor.'); if (s.templateLock && !T.list.length) add('info', 'Template lock does nothing without a block template.');
  if (s.caps === 'custom') { const [a, b] = capsOf(s); add('info', `Own capabilities: ${a} and ${b}.`, 'Nobody has them at first, not even administrators. The plugin adds them for administrators when you activate it. With the snippet or class, run the wp cap add line on the WP-CLI tab.'); }
  const seen = new Set();
  s.taxes.forEach((t, i) => { const n = `Taxonomy "${t.key || i + 1}"`; if (!t.key) add('err', `Taxonomy ${i + 1} needs a key.`); else if (!/^[a-z0-9_-]+$/.test(t.key)) add('err', `${n}: use only lowercase letters, numbers, dashes and underscores.`); if (t.key.length > 32) add('err', `${n} has ${t.key.length} characters. The limit is 32.`); if (RESERVED_TERMS.includes(t.key)) add('err', `${n} is a reserved word in WordPress.`, `Add a prefix, for example ${s.key}_${t.key}.`); if (seen.has(t.key)) add('err', `${n} is there twice.`); seen.add(t.key); if (t.key && t.key === s.key) add('err', `${n} has the same key as the post type.`, 'Both would answer to the same address variable.'); if (!t.singular.trim() || !t.plural.trim()) add('err', `${n} needs both names.`); if (t.rewrite && s.rewrite && (t.slug.trim() || t.key) === (s.slug.trim() || s.key)) add('warn', `${n} and the post type use the same URL slug.`, 'One of them will show "not found". Give them different slugs.'); if (!t.rest && s.rest && s.blockEditor) add('warn', `${n} will not show in the block editor.`, 'Turn on the REST API for it.'); });
  if (s.rewrite && /^(page|category|tag|author|search|feed|wp-admin|wp-content|wp-json)$/.test(s.slug.trim())) add('warn', `The URL slug "${s.slug}" clashes with WordPress addresses.`);
  return o;
}

// ---- existing code -> settings ----
const PT_KEYS = ['label', 'labels', 'description', 'public', 'hierarchical', 'exclude_from_search', 'publicly_queryable', 'show_ui', 'show_in_menu', 'show_in_nav_menus', 'show_in_admin_bar', 'show_in_rest', 'rest_base', 'menu_position', 'menu_icon', 'capability_type', 'map_meta_cap', 'supports', 'taxonomies', 'has_archive', 'rewrite', 'query_var', 'can_export', 'delete_with_user', 'template', 'template_lock'];
const TX_KEYS = ['label', 'labels', 'description', 'public', 'hierarchical', 'show_in_rest', 'rest_base', 'show_admin_column', 'show_in_quick_edit', 'show_tagcloud', 'show_in_nav_menus', 'rewrite', 'query_var', 'sort', 'default_term'];
const list = v => (v instanceof Arr ? v.p.map(x => str(x[1])).filter(Boolean) : typeof v === 'string' ? [v] : []);
const bool = (v, d) => (typeof v === 'boolean' ? v : typeof v === 'number' ? !!v : v === undefined || v === null ? d : typeof v === 'string' ? v !== '' : d);
const js = v => (v instanceof Arr ? (v.p.every(x => x[0] === null) ? v.p.map(x => js(x[1])) : Object.fromEntries(v.p.map(([k, x]) => [k, js(x)]))) : v instanceof Fn ? str(v) : v instanceof Raw ? null : v);
const over = (gen, L) => { const o = {}; if (L instanceof Arr) for (const [k, v] of L.p) { const t = str(v), g = gen.find(x => x[0] === k); if (t && (!g || g[1] !== t)) o[k] = t; } return o; };
export function importCode(src) {
  let r; try { r = calls(src, ['register_post_type', 'register_taxonomy']); } catch (e) { throw new Error(`Line ${lineOf(src, e.pos || 0)}: ${e.message}`); }
  const pt = r.found.find(f => f.name === 'register_post_type'); if (!pt) throw new Error('No register_post_type() call was found. Paste the whole function, including the $args and $labels arrays.');
  const [key, a] = pt.args; if (typeof key !== 'string') throw new Error(`Line ${lineOf(src, pt.pos)}: the post type key is not plain text, so it cannot be read. Replace the variable or constant with the key.`);
  if (a !== undefined && !(a instanceof Arr)) throw new Error(`Line ${lineOf(src, pt.pos)}: the settings array could not be found. Paste the code that builds it too.`);
  const s = { ...defaults(), taxes: [], description: '', template: '', key }, G = k => get(a, k), L = G('labels'), notes = [], tri = k => (typeof G(k) === 'boolean' ? String(G(k)) : 'auto');
  s.plural = str(get(L, 'name')) || str(G('label')) || key; s.singular = str(get(L, 'singular_name')) || (s.plural.endsWith('s') ? s.plural.slice(0, -1) : s.plural);
  const t0 = L instanceof Arr && L.p.map(x => x[1]).find(v => v instanceof Fn && v.td); s.td = t0 ? t0.td : G('labels') || G('label') ? '' : s.td; if (!t0 && src.includes('__(')) s.td = '';
  s.public = bool(G('public'), false); s.hierarchical = bool(G('hierarchical'), false); s.description = str(G('description')); s.excludeSearch = tri('exclude_from_search'); s.publiclyQueryable = tri('publicly_queryable'); s.navMenus = tri('show_in_nav_menus'); s.adminBar = tri('show_in_admin_bar'); s.deleteWithUser = tri('delete_with_user');
  s.showUi = bool(G('show_ui'), s.public); const m = G('show_in_menu'); if (typeof m === 'string') { s.menu = 'sub'; s.menuParent = m; } else s.menu = m === false ? 'none' : 'top';
  s.rest = bool(G('show_in_rest'), false); s.blockEditor = s.rest; s.restBase = str(G('rest_base')); s.position = str(G('menu_position')); s.icon = str(G('menu_icon')).replace(/^dashicons-/, '') || (G('menu_icon') instanceof Raw ? '' : 'admin-post');
  const ct = G('capability_type'); s.caps = ct === undefined || ct === 'post' ? 'post' : ct === 'page' ? 'page' : 'custom'; if (s.caps === 'custom') { const l = list(ct); s.capS = l[0] || key; s.capP = l[1] || s.capS + 's'; }
  const sup = G('supports'); if (sup === undefined) s.supports = ['title', 'editor']; else if (sup === false) s.supports = []; else { s.supports = list(sup); if (sup instanceof Arr && sup.p.some(x => x[0] !== null)) notes.push('Settings inside "supports" (such as post formats) were not kept.'); }
  s.core = list(G('taxonomies')); const ha = G('has_archive'); s.archive = bool(ha, false); s.archiveSlug = typeof ha === 'string' ? ha : '';
  const rw = G('rewrite'); s.rewrite = rw !== false; s.slug = str(get(rw, 'slug')) || key; s.withFront = bool(get(rw, 'with_front'), true); s.pages = bool(get(rw, 'pages'), true); s.feeds = typeof get(rw, 'feeds') === 'boolean' ? String(get(rw, 'feeds')) : 'auto';
  const qv = G('query_var'); s.queryVar = bool(qv, true); s.queryVarName = typeof qv === 'string' ? qv : ''; s.canExport = bool(G('can_export'), true);
  const tp = G('template'); if (tp instanceof Arr) s.template = tp.p.map(([, b]) => { const x = js(b); if (!Array.isArray(x) || typeof x[0] !== 'string') return ''; if (x[2]) notes.push('Blocks inside other blocks in the template were not kept.'); return x[0] + (x[1] && Object.keys(x[1]).length ? ' ' + JSON.stringify(x[1]) : ''); }).filter(Boolean).join('\n'); s.templateLock = str(G('template_lock'));
  if (a instanceof Arr) { s.extra = a.p.filter(x => !PT_KEYS.includes(x[0]) && x[0] !== null); if (s.extra.length) notes.push(`Kept as written: ${s.extra.map(x => x[0]).join(', ')}.`); }
  s.labels = over(ptLabels(s), L); const pre = /function\s+([a-z_]\w*?)_(?:register|cpt|create|init|custom)/i.exec(src); if (pre) s.prefix = pre[1]; s.pluginName = s.plural;
  for (const f of r.found.filter(x => x.name === 'register_taxonomy')) {
    const [k, ob, ta] = f.args, on = list(ob); if (typeof k !== 'string') { notes.push(`The taxonomy on line ${lineOf(src, f.pos)} has a key that is not plain text and was skipped.`); continue; } if (!on.includes(key)) { if (!s.core.includes(k)) { notes.push(`The taxonomy "${k}" belongs to another post type and was skipped.`); continue; } }
    const g = x => get(ta, x), l = g('labels'), r2 = g('rewrite'), n = newTax({ key: k, plural: str(get(l, 'name')) || str(g('label')) || k, hierarchical: bool(g('hierarchical'), false), public: bool(g('public'), true), rest: bool(g('show_in_rest'), false), restBase: str(g('rest_base')), adminColumn: bool(g('show_admin_column'), false), description: str(g('description')), also: on.filter(x => x !== key).join(', '), rewrite: r2 !== false, slug: str(get(r2, 'slug')) || k, withFront: bool(get(r2, 'with_front'), true), deep: bool(get(r2, 'hierarchical'), false), queryVar: typeof g('query_var') === 'string' ? g('query_var') : '', sort: bool(g('sort'), false), defaultTerm: str(g('default_term')) || str(get(g('default_term'), 'name')) });
    n.singular = str(get(l, 'singular_name')) || (n.plural.endsWith('s') ? n.plural.slice(0, -1) : n.plural); for (const [p, q1] of [['quickEdit', 'show_in_quick_edit'], ['tagcloud', 'show_tagcloud'], ['navMenus', 'show_in_nav_menus']]) n[p] = bool(g(q1), n.public);
    n.labels = over(taxLabels(n), l); if (ta instanceof Arr) n.extra = ta.p.filter(x => !TX_KEYS.includes(x[0]) && x[0] !== null); s.taxes.push(n);
  }
  s.core = s.core.filter(k => !s.taxes.some(t => t.key === k)); const more = r.found.filter(f => f.name === 'register_post_type').length; if (more > 1) notes.push(`The code registers ${more} post types. The first was loaded.`);
  return { s, notes };
}

// The admin menu as WordPress orders it: [[position, label, icon]]
export function adminMenu(s) {
  const base = [[2, 'Dashboard', 'dashboard'], [4, '-'], [5, 'Posts', 'post'], [10, 'Media', 'media'], [20, 'Pages', 'page'], [25, 'Comments', 'comments'], [59, '-'], [60, 'Appearance', 'look'], [65, 'Plugins', 'plugin'], [70, 'Users', 'users'], [75, 'Tools', 'tools'], [80, 'Settings', 'gear']];
  const L = k => s.labels[k] || (ptLabels(s).find(x => x[0] === k) || [])[1], sub = s.showUi ? [L('all_items'), L('add_new'), ...s.taxes.filter(t => t.public).map(t => t.labels.menu_name || P(t)), ...(s.core.includes('category') ? ['Categories'] : []), ...(s.core.includes('post_tag') ? ['Tags'] : [])] : [];
  if (!s.showUi || s.menu === 'none') return { items: base, note: 'This type has no menu item.' };
  if (s.menu === 'sub') { const m = { 'edit.php': 'Posts', 'edit.php?post_type=page': 'Pages', 'upload.php': 'Media', 'tools.php': 'Tools', 'themes.php': 'Appearance', 'options-general.php': 'Settings', 'users.php': 'Users' }[s.menuParent.trim()]; return { items: base.map(x => (m && x[1] === m ? [...x, [L('all_items')], true] : x)), note: m ? `Shown under ${m}. Taxonomy screens do not get a link there.` : `Shown under the menu "${s.menuParent}", if it exists.` }; }
  const pos = String(s.position).trim() === '' ? 26 : Number(s.position), it = [pos, L('menu_name'), 'own', sub, true], i = base.findIndex(x => x[0] > pos), out = [...base]; out.splice(i < 0 ? base.length : i, 0, it); return { items: out, note: '' };
}
