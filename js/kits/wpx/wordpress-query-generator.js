// WP_Query: the query in plain words on top, conditions below it, code beside them.
import { h, icon, root, card, bind, grid, help, tabs, codeOut, checksBox, resetBtn, settings, debounce, announce, importer, addBtn, removeBtn, inl, redraw, btn, code } from './xw-ui.js';
import * as C from './wordpress-query-generator-core.js';

const EXAMPLE = `$args = array(
	'post_type'      => 'event',
	'posts_per_page' => 6,
	'meta_key'       => 'event_date',
	'orderby'        => 'meta_value',
	'order'          => 'ASC',
	'meta_query'     => array(
		array( 'key' => 'event_date', 'value' => date( 'Ymd' ), 'compare' => '>=' ),
	),
);`;
export function mount(container, { slug }) {
  const mem = settings(slug, { view: 'loop' }); let s = { ...C.defaults(), ...C.PRESETS[0][3]() };
  const say = h('h2'), li = h('ul'), form = h('div', { class: 'xw-form' }), ck = checksBox('No slow patterns or mistakes found.');
  const out = codeOut({ title: 'Your code', value: mem.view, onView: v => { mem.save({ view: v }); draw(); }, views: [['loop', 'Template loop', 'php', 'query.php'], ['get', 'get_posts', 'php', 'get-posts.php'], ['main', 'Main query', 'php', 'pre-get-posts.php'], ['cli', 'WP-CLI', 'sh', 'posts.sh'], ['rest', 'REST URL', 'text', 'rest-url.txt']], empty: 'Not possible as an address.' });
  function run() {
    const t = C.summary(s), l = C.cli(s), r = C.rest(s), m = C.checkMain(s); say.textContent = t.lead; li.replaceChildren(...t.li.map(x => h('li', {}, x))); li.hidden = !t.li.length; ck.set(C.check(s));
    out.set({ loop: { text: C.loop(s), note: 'For a template file of a child theme or plugin.' }, get: { text: C.getPosts(s), note: ['Good for short lists without page links. get_posts() skips the total and sticky posts by itself.', s.paged && !s.all ? 'Your page links are left out here. Use the template loop for them.' : null].filter(Boolean) }, main: { text: C.preGet(s), note: ['For functions.php of a child theme or for a plugin. It changes the list WordPress already loads, so no second query is needed.', ...m] }, cli: { text: l.text, note: ['Run it in the WordPress folder on the server.', ...l.notes] }, rest: { text: r.url, note: r.url ? ['Replace example.com with your site. Anyone can open it in a browser.', ...r.notes] : [h('p', {}, h('strong', {}, 'This query cannot be written as a REST address:')), h('ul', {}, r.no.map(x => h('li', {}, x)))], empty: 'Not possible as an address. The reasons are above.' } });
  }
  const soon = debounce(run, 90), draw = () => { redraw(form, build); run(); }, act = (list, i, w) => { list.splice(i, 1); draw(); announce(w + ' removed.'); };
  function groupUi(g, make, blank, what, depth = 0) {
    const b = bind(g, draw); return h('div', { class: 'xw-cond' }, g.items.length > 1 ? h('div', { class: 'xw-rel' }, b.seg('rel', depth ? 'In this group' : 'Conditions', [['AND', 'All must match'], ['OR', 'One is enough']])) : null,
      g.items.map((x, i) => (x.k === 'g' ? h('div', { class: 'xw-g' }, h('div', { class: 'xw-rel' }, h('p', {}, 'Group'), removeBtn('group', () => act(g.items, i, 'Group'))), groupUi(x, make, blank, what, depth + 1)) : h('div', { class: 'xw-cl' }, h('div', { class: 'xw-rel' }, h('p', {}, `${what} ${i + 1}`), removeBtn(`${what.toLowerCase()} ${i + 1}`, () => act(g.items, i, what))), make(x)))),
      h('div', { class: 'dv-acts' }, addBtn('Add condition', () => { g.items.push(blank()); draw(); }), depth < 2 ? btn('Add group', () => { g.items.push(C.group([blank(), blank()], g.rel === 'AND' ? 'OR' : 'AND')); draw(); }, null, 'btn btn-quiet dv-b') : null));
  }
  const taxUi = x => { const b = bind(x, k => (k === 'op' ? draw() : soon())), no = /EXISTS/.test(x.op); return [h('div', { class: 'xw-clr' }, b.text('tax', 'Taxonomy', { code: 1, placeholder: 'category' }), b.pick('op', 'Rule', C.TAXOP), no ? null : b.pick('field', 'Terms given as', C.FIELD)), no ? null : b.text('terms', 'Terms, with commas', { placeholder: 'news, guides or {terms}' }), no ? null : b.tick('kids', 'Include child terms')]; };
  const metaUi = x => { const b = bind(x, k => (k === 'compare' ? draw() : soon())), no = /EXISTS/.test(x.compare); return [h('div', { class: 'xw-clr' }, b.text('key', 'Custom field', { code: 1, placeholder: 'price' }), b.pick('compare', 'Rule', C.COMPARE), no ? null : b.text('value', /IN|BETWEEN/.test(x.compare) ? 'Values, with commas' : 'Value')), h('div', { class: 'xw-clr' }, no ? null : b.pick('type', 'Compare as', C.MTYPE), b.text('name', 'Name, for sorting', { code: 1, placeholder: 'optional' }))]; };
  function build() {
    const b = bind(s, k => (['all', 'paged', 'authorMode', 'where', 'sticky', 'show', 'ids_only'].includes(k) ? draw() : soon()));
    form.replaceChildren(
      card('What to load', b.set('types', 'Post types', C.TYPES), b.text('custom', 'Other post types', { code: 1, placeholder: 'event, book' }), b.set('status', 'Status', C.STATUS), s.all ? null : grid(b.num('count', s.paged ? 'Posts per page' : 'Number of posts', { min: 1 }), b.num('offset', 'Skip the first', { min: 0 })), h('div', { class: 'xw-ticks' }, s.all ? null : b.tick('paged', 'Page links'), b.tick('all', 'Load all posts'))),
      card('Terms', help('Categories, tags and other taxonomies. ', code('{terms}'), ' means the terms of the post on screen.'), groupUi(s.tax, taxUi, () => C.newTax(), 'Term condition')),
      card('Custom fields', groupUi(s.meta, metaUi, () => C.newMeta(), 'Field condition'), inl('Values that change by themselves', h('ul', { class: 'xw-rows' }, C.TOKENS.map(t => h('li', {}, code(t[0]), ' ' + t[2]))))),
      card('Dates', s.date.items.length > 1 ? b.seg('date.rel', 'Rules', [['AND', 'All must match'], ['OR', 'One is enough']]) : null, s.date.items.map((x, i) => { const d = bind(x, soon); return h('div', { class: 'xw-cl' }, h('div', { class: 'xw-rel' }, h('p', {}, `Date rule ${i + 1}`), removeBtn(`date rule ${i + 1}`, () => act(s.date.items, i, 'Date rule'))), h('div', { class: 'xw-clr' }, d.text('after', 'From', { placeholder: '2026-01-31' }), d.text('before', 'To', { placeholder: '1 month ago' }), d.pick('col', 'Date of', [['post_date', 'Publishing'], ['post_modified', 'Last change'], ['post_date_gmt', 'Publishing (GMT)'], ['post_modified_gmt', 'Last change (GMT)']])), d.tick('incl', 'Include the first and last day'), inl('Only a year or month', h('div', { class: 'xw-clr' }, d.text('year', 'Year', { placeholder: '2026' }), d.text('month', 'Month (1 to 12)')))); }), h('div', {}, addBtn('Add date rule', () => { s.date.items.push(C.newDate({ after: '1 month ago' })); draw(); }))),
      card('Order', s.order.map((x, i) => { const o = bind(x, k => (k === 'by' ? draw() : soon())), key = /^meta_value|clause/.test(x.by); return h('div', { class: 'xw-order' }, o.pick('by', i ? 'Then by' : 'Sort by', C.ORDER), o.pick('dir', 'Direction', [['ASC', 'Lowest first'], ['DESC', 'Highest first']]), removeBtn(`sort key ${i + 1}`, () => act(s.order, i, 'Sort key')), key ? h('div', { class: 'wide' }, o.text('key', x.by === 'clause' ? 'Name of the condition' : 'Custom field', { code: 1 })) : null); }), h('div', {}, addBtn('Add sort key', () => { s.order.push({ by: s.order.some(x => x.by === 'title') ? 'ID' : 'title', dir: 'ASC', key: '' }); draw(); }))),
      card('Search, authors and single posts', b.text('search', 'Search text'), s.search ? b.set('searchCols', 'Search only in', [['post_title', 'Title'], ['post_excerpt', 'Excerpt'], ['post_content', 'Content']]) : null, grid(b.text('authors', 'Author IDs', { code: 1, placeholder: '3, 7' }), b.pick('authorMode', 'Authors', [['in', 'Only these'], ['not', 'All but these']])), grid(b.text('ids', 'Only these post IDs', { code: 1 }), b.text('notIds', 'Without these IDs', { code: 1, placeholder: '{post_id}' }), b.text('parent', 'Children of ID', { code: 1 })), b.pick('sticky', 'Sticky posts', [['ignore', 'Treat like other posts'], ['default', 'Show first (WordPress default)'], ['only', 'Only sticky posts'], ['without', 'Leave out']])),
      card('Speed', h('div', { class: 'xw-ticks' }, b.tick('noFound', 'Skip counting', 'no_found_rows, for lists without page links'), b.tick('ids_only', 'IDs only', 'fields = ids'), b.tick('noMeta', 'No custom field cache', 'When you read no custom fields'), b.tick('noTerm', 'No term cache', 'When you show no categories'))),
      card('Output', b.set('show', 'Show in the list', [['date', 'Date'], ['thumb', 'Picture'], ['excerpt', 'Excerpt'], ['price', 'Price (WooCommerce)']]), grid(b.pick('where', 'Main query changes', C.WHERE.map(w => [w[0], w[1]]), { help: 'Used in the tab "Main query".' }), b.text('prefix', 'Function prefix', { code: 1 }))),
      h('div', { class: 'dv-acts' }, resetBtn(() => { s = { ...C.defaults(), ...C.PRESETS[0][3]() }; draw(); announce('Form reset.'); })));
  }
  const pre = h('div', { class: 'xw-pre', role: 'group', 'aria-label': 'Start from' }, h('span', { 'aria-hidden': 'true' }, 'Start from'), C.PRESETS.map(p => btn(p[1], () => { s = { ...C.defaults(), ...p[3]() }; draw(); announce(`${p[1]} loaded.`); }, null, 'btn btn-quiet dv-b')));
  root(container, pre, h('section', { class: 'xw-say', 'aria-label': 'The query in plain words' }, say, li), h('div', { class: 'xw-split xw-q' }, form, h('div', { class: 'xw-side' }, out.el, ck.el)),
    importer({ title: 'Edit an args array you already have', intro: 'Paste $args or a whole new WP_Query( ... ). It is read in your browser and never run.', placeholder: "$args = array( 'post_type' => 'post' );", sample: EXAMPLE, onRead: t => { const r = C.importArgs(t); s = r.s; draw(); return ['Loaded into the form.', ...r.notes].join(' '); } }));
  draw();
}
