// Section schema: setting types, checks, reading existing code, and the full .liquid file. Rules follow shopify.dev (section schema,
// input settings, theme blocks, Theme Check: ValidRangeStepCount, ValidRangeDefault, ValidVisibleIf, ValidSchemaName).
import { esc, liqText, liqStr, slugify, indent, readJson, lineOf } from './xh-lib.js';

// g: group, d: kind of default ('' = the type has none), v: may use visible_if, dyn: metafield types it can connect to
const T = (n, g, d, v, x = {}) => ({ n, g, d, v, ...x });
export const TYPES = {
  text: T('Text', 'Basic', 'text', 1), textarea: T('Long text', 'Basic', 'long', 1), checkbox: T('Checkbox', 'Basic', 'bool', 1), number: T('Number', 'Basic', 'num', 1),
  range: T('Slider (range)', 'Basic', 'num', 1, { req: 1 }), select: T('Select', 'Basic', 'opt', 1), radio: T('Radio buttons', 'Basic', 'opt', 1),
  inline_richtext: T('Inline rich text', 'Text and code', 'text', 1), richtext: T('Rich text', 'Text and code', 'rich', 1), html: T('HTML', 'Text and code', 'long', 1), liquid: T('Custom Liquid', 'Text and code', 'long', 1),
  image_picker: T('Image', 'Media and links', '', 1), video: T('Video file', 'Media and links', '', 1), video_url: T('YouTube or Vimeo link', 'Media and links', 'text', 1), url: T('Link', 'Media and links', 'url', 1), link_list: T('Menu', 'Media and links', 'menu', 1),
  color: T('Color', 'Style', 'color', 1), color_background: T('Background (CSS gradient)', 'Style', 'text', 1), color_scheme: T('Color scheme', 'Style', 'text', 1), font_picker: T('Font', 'Style', 'text', 1, { req: 1 }), text_alignment: T('Text alignment', 'Style', 'align', 1),
  product: T('Product', 'Store content', '', 0), product_list: T('Product list', 'Store content', '', 0, { list: 1 }), collection: T('Collection', 'Store content', '', 0), collection_list: T('Collection list', 'Store content', '', 0, { list: 1 }),
  page: T('Page', 'Store content', '', 0), blog: T('Blog', 'Store content', '', 0), article: T('Blog post', 'Store content', '', 0), article_list: T('Blog post list', 'Store content', '', 0, { list: 1 }), metaobject: T('Metaobject', 'Store content', '', 0, { mo: 1 }), metaobject_list: T('Metaobject list', 'Store content', '', 0, { mo: 1, list: 1 }),
  header: T('Heading in the panel', 'Panel layout', '', 1, { side: 1 }), paragraph: T('Note in the panel', 'Panel layout', '', 1, { side: 1 }),
};
export const THEME_ONLY = ['color_palette', 'color_scheme_group'];
export const TAGS = ['article', 'aside', 'div', 'footer', 'header', 'section'];
export const TEMPLATES = ['index', 'product', 'collection', 'list-collections', 'page', 'blog', 'article', 'cart', 'search', '404', 'password', 'metaobject', 'gift_card', 'policy', 'captcha', 'customers/account', 'customers/login', 'customers/order', 'customers/register', 'customers/addresses', 'customers/activate_account', 'customers/reset_password'];
export const GROUPS = ['header', 'footer', 'aside'];
const TOP = ['name', 'tag', 'class', 'limit', 'settings', 'blocks', 'max_blocks', 'presets', 'default', 'locales', 'enabled_on', 'disabled_on'];
const ORDER = ['type', 'id', 'name', 'label', 'content', 'info', 'metaobject_type', 'accept', 'options', 'min', 'max', 'step', 'unit', 'limit', 'placeholder', 'default', 'visible_if', 'settings', 'blocks'];
const isObj = v => v && typeof v === 'object' && !Array.isArray(v), num = v => typeof v === 'number' && Number.isFinite(v);

export function newSetting(type, taken = []) {
  const t = TYPES[type]; if (t.side) return type === 'header' ? { type, content: 'New heading' } : { type, content: 'Explain the settings below.' };
  const base = { text: 'text', textarea: 'text', inline_richtext: 'text', richtext: 'text', image_picker: 'image', url: 'link', checkbox: 'show_item', color: 'color', font_picker: 'font', text_alignment: 'alignment', range: 'size', color_scheme: 'color_scheme', link_list: 'menu', product_list: 'products', collection_list: 'collections', article_list: 'articles' }[type] || type;
  let id = base, k = 2; while (taken.includes(id)) id = `${base}_${k++}`;
  const s = { type, id, label: t.n === 'Slider (range)' ? 'Size' : t.n };
  if (type === 'range') Object.assign(s, { min: 0, max: 100, step: 4, unit: 'px', default: 40 });
  if (type === 'select' || type === 'radio') Object.assign(s, { options: [{ value: 'left', label: 'Left' }, { value: 'right', label: 'Right' }], default: 'left' });
  if (type === 'video_url') s.accept = ['youtube', 'vimeo'];
  if (type === 'font_picker') s.default = 'assistant_n4';
  if (type === 'text_alignment') s.default = 'left';
  if (t.mo) s.metaobject_type = 'author';
  return s;
}
// ---- writing JSON in a steady order, without empty values
const tidyObj = (o, order) => { const r = {}; for (const k of [...order.filter(k => k in o), ...Object.keys(o).filter(k => !order.includes(k))]) { const v = o[k]; if (v === undefined || v === '' || v === null) continue; r[k] = v; } return r; };
const tidySetting = s => { const r = tidyObj(s, ORDER); if (Array.isArray(r.options)) r.options = r.options.map(o => tidyObj(isObj(o) ? { ...o, value: String(o.value ?? ''), label: String(o.label ?? '') } : { value: String(o), label: String(o) }, ['value', 'label', 'group'])); return r; };
export function tidy(sc) {
  const r = tidyObj(sc, TOP); for (const k of ['settings', 'blocks', 'presets']) if (Array.isArray(r[k]) && !r[k].length) delete r[k];
  if (r.settings && Array.isArray(r.settings)) r.settings = r.settings.map(s => (isObj(s) ? tidySetting(s) : s));
  if (Array.isArray(r.blocks)) r.blocks = r.blocks.map(b => { if (!isObj(b)) return b; const x = tidyObj(b, ['type', 'name', 'limit', 'settings']); if (Array.isArray(x.settings)) { x.settings = x.settings.map(s => (isObj(s) ? tidySetting(s) : s)); if (!x.settings.length) delete x.settings; } return x; });
  for (const k of ['enabled_on', 'disabled_on', 'locales']) if (isObj(r[k])) { const x = {}; for (const j in r[k]) { const v = r[k][j]; if (Array.isArray(v) ? v.length : isObj(v) ? Object.keys(v).length : v) x[j] = v; } if (Object.keys(x).length) r[k] = x; else delete r[k]; }
  return r;
}
// "{%" inside a value would be read as a Liquid tag, so it is written as a JSON escape
export const schemaJson = sc => JSON.stringify(tidy(sc), null, 2).replace(/\{%/g, '{\\u0025').replace(/%\}/g, '\\u0025}');

// ---- pasted code -> { ok, schema, before, after, kind } | { ok: false, msg, line }
export function readSection(text) {
  const src = String(text || ''); if (!src.trim()) return { ok: false, msg: 'Paste the code of a section file, or the JSON of a schema.' };
  const all = [...src.matchAll(/\{%-?\s*schema\s*-?%\}([\s\S]*?)\{%-?\s*endschema\s*-?%\}/g)];
  if (all.length > 1) return { ok: false, line: lineOf(src, all[1].index), msg: 'There are two schema tags. A section file can have only one, so keep one of them.' };
  if (!all.length && /\{%-?\s*schema\s*-?%\}/.test(src)) return { ok: false, line: lineOf(src, src.search(/\{%-?\s*schema/)), msg: 'The schema tag is never closed. Add {% endschema %} at the end.' };
  if (!all.length && /\{%|<\w/.test(src) && !/^\s*[{[]\s*"/.test(src)) return { ok: false, msg: 'There is no {% schema %} tag in this code. Paste the whole section file, or start from a template.' };
  const m = all[0], json = m ? m[1] : src, off = m ? m.index + m[0].indexOf(m[1], m[0].indexOf('%}')) : 0, r = readJson(json);
  if (!r.ok) return { ok: false, line: lineOf(src, off) + r.line - 1, msg: r.msg };
  if (!isObj(r.value)) return { ok: false, msg: 'A section schema is one JSON object that starts with { and ends with }.' };
  return { ok: true, schema: r.value, kind: m ? 'section' : 'json', before: m ? src.slice(0, m.index) : '', after: m ? src.slice(m.index + m[0].length) : '' };
}

// ---- visible_if: enough of Liquid conditions to preview the panel
const TOKENS = /\s*("[^"]*"|'[^']*'|==|!=|<>|>=|<=|>|<|[\w.[\]-]+)/y;
export function parseVisible(expr) {
  const m = /^\s*\{\{-?([\s\S]*?)-?\}\}\s*$/.exec(String(expr)); if (!m) return { ok: false, msg: 'The condition must sit inside {{ and }}, for example {{ section.settings.show_button }}.' };
  const t = []; TOKENS.lastIndex = 0; const s = m[1].trim(); let k; while (TOKENS.lastIndex < s.length) { const at = TOKENS.lastIndex; k = TOKENS.exec(s); if (!k) return { ok: false, msg: `The condition cannot be read near "${s.slice(at, at + 14).trim()}". Use ==, !=, >, <, and, or, contains.` }; t.push(k[1]); }
  const parts = [], refs = []; let i = 0; const isOp = x => /^(==|!=|<>|>=|<=|>|<|contains)$/.test(x || '');
  while (i < t.length) { const p = { a: t[i++] }; if (!p.a || isOp(p.a) || p.a === 'and' || p.a === 'or') return { ok: false, msg: 'A setting name is missing in the condition.' }; if (isOp(t[i])) { p.op = t[i++]; p.b = t[i++]; if (p.b === undefined) return { ok: false, msg: `Something must follow ${p.op} in the condition.` }; } parts.push(p); for (const x of [p.a, p.b]) if (x && /^[a-z_][\w-]*[.[]/i.test(x)) refs.push(x); if (i < t.length) { if (t[i] !== 'and' && t[i] !== 'or') return { ok: false, msg: `Write "and" or "or" before "${t[i]}".` }; p.join = t[i++]; if (i >= t.length) return { ok: false, msg: `Something must follow "${p.join}".` }; } }
  if (!parts.length) return { ok: false, msg: 'The condition is empty.' };
  if (!refs.length && !/^(true|false)$/.test(s)) return { ok: false, msg: 'The condition does not name any setting.' };
  return { ok: true, parts, refs };
}
export function isVisible(expr, get) {
  if (!expr) return true; const p = parseVisible(expr); if (!p.ok) return true;
  const val = x => (/^["']/.test(x) ? x.slice(1, -1) : x === 'true' ? true : x === 'false' ? false : x === 'blank' || x === 'nil' || x === 'empty' ? null : /^-?\d/.test(x) ? Number(x) : get(x));
  const one = q => { const a = val(q.a); if (!q.op) return a !== false && a !== null && a !== undefined; const b = val(q.b), e = b === null ? a === '' || a === null || a === undefined || a === false : a === b; return q.op === '==' ? e : q.op === '!=' || q.op === '<>' ? !e : q.op === 'contains' ? String(a ?? '').includes(String(b)) : q.op === '>' ? a > b : q.op === '<' ? a < b : q.op === '>=' ? a >= b : a <= b; };
  const run = i => { const q = p.parts[i], v = one(q); return !q.join ? v : q.join === 'and' ? v && run(i + 1) : v || run(i + 1); }; return run(0); // Liquid reads and/or from the right
}

// ---- checks. Each: { level, where, msg, fix, path }
export const blockMode = sc => { const b = (sc.blocks || []).filter(isObj); if (!b.length) return 'none'; const theme = b.some(x => x.type === '@theme'), local = b.some(x => x.type && x.type[0] !== '@' && (x.name || x.settings)), file = b.some(x => x.type && x.type[0] !== '@' && !x.name && !x.settings); return theme || (file && !local) ? 'theme' : local ? 'local' : 'app'; };
export function validate(sc) {
  const out = [], add = (level, path, where, msg, fix = '') => out.push({ level, path, where, msg, fix });
  if (!isObj(sc)) return [{ level: 'error', path: '', where: 'Schema', msg: 'The schema must be one JSON object.', fix: '' }];
  const S = 'Section';
  if (typeof sc.name !== 'string' || !sc.name.trim()) add('error', '/name', S, 'The section has no name.', 'Merchants see it in the theme editor.');
  else if (/^t:/.test(sc.name)) add('info', '/name', S, 'The name is a translation key.', 'Its text in the default schema locale file can have up to 25 characters.');
  else if ([...sc.name].length > 25) add('error', '/name', S, `The name has ${[...sc.name].length} characters.`, 'Shopify allows up to 25.');
  if (sc.tag !== undefined && sc.tag !== '' && !TAGS.includes(sc.tag)) add('error', '/tag', S, `"${sc.tag}" is not an allowed wrapper tag.`, `Use ${TAGS.join(', ')}.`);
  if (sc.class !== undefined && typeof sc.class !== 'string') add('error', '/class', S, 'The class must be text.');
  if (sc.limit !== undefined && sc.limit !== '' && ![1, 2].includes(sc.limit)) add('error', '/limit', S, 'The section limit can be 1 or 2.', 'Leave it out for no limit.');
  for (const k of Object.keys(sc)) if (!TOP.includes(k)) add('warn', '/' + k, S, k === 'templates' ? 'The old "templates" attribute was replaced.' : `"${k}" is not a section schema attribute.`, k === 'templates' ? 'Use enabled_on or disabled_on.' : 'Check the spelling or remove it.');
  if (sc.settings !== undefined && !Array.isArray(sc.settings)) add('error', '/settings', S, 'Settings must be a list in square brackets.');
  const ids = scope => new Map((Array.isArray(scope) ? scope : []).filter(s => isObj(s) && s.id).map(s => [s.id, s])), top = ids(sc.settings);
  const settings = (list, path, name, own, inBlock) => {
    const seen = new Set();
    (Array.isArray(list) ? list : []).forEach((s, i) => {
      const p = `${path}/${i}`; if (!isObj(s)) { add('error', p, name, `Item ${i + 1} is not a setting.`); return; }
      const t = TYPES[s.type], w = `${name}, ${s.label || s.content && String(s.content).slice(0, 30) || s.id || 'setting ' + (i + 1)}`, E = (m, f, k = '') => add('error', p + k, w, m, f), W = (m, f, k = '') => add('warn', p + k, w, m, f);
      if (!s.type) { E('The setting has no type.'); return; }
      if (THEME_ONLY.includes(s.type)) { E(`"${s.type}" works only in config/settings_schema.json.`, 'Remove it from the section.', '/type'); return; }
      if (!t) { E(`"${s.type}" is not a Shopify setting type.`, 'Pick a type from the list.', '/type'); return; }
      if (s.visible_if !== undefined && s.visible_if !== '') {
        if (!t.v) W(`${t.n} settings are not on Shopify's list for visible_if.`, 'Remove the condition, or put it on a different setting.', '/visible_if');
        const v = parseVisible(s.visible_if); if (!v.ok) E(v.msg, '', '/visible_if');
        else for (const r of v.refs) { const m = /^(section|block)\.settings\.([\w-]+)$/.exec(r) || /^(section|block)\.settings\[['"]?([\w-]+)['"]?\]$/.exec(r); if (!m) { if (!/^settings\.[\w-]+$/.test(r)) E(`The condition names "${r}".`, 'It can use section.settings, block.settings inside a block, or settings from the theme.', '/visible_if'); continue; } if (m[1] === 'block' && !inBlock) E('A section setting cannot depend on a block setting.', 'Use section.settings instead.', '/visible_if'); else if (!(m[1] === 'block' ? own : top).has(m[2])) E(`The condition uses "${m[2]}", and there is no setting with that ID.`, 'Check the ID.', '/visible_if'); else if (m[2] === s.id && (m[1] === 'block') === !!inBlock) W('The setting hides itself.', 'Point the condition at another setting.', '/visible_if'); }
      }
      if (t.side) { if (!s.content) E(`The ${s.type} has no content.`, 'Write the text to show.', '/content'); return; }
      if (!s.id) E('The setting has no ID.', 'Liquid needs the ID to read the value.', '/id');
      else { if (seen.has(s.id)) E(`The ID "${s.id}" is used twice.`, 'Every ID must be different here.', '/id'); seen.add(s.id); if (!/^[A-Za-z_][\w]*$/.test(s.id)) (/^[\w-]+$/.test(s.id) ? W : E)(`The ID "${s.id}" has characters that are awkward in Liquid.`, 'Use letters, numbers and underscores, and start with a letter.', '/id'); }
      if (!s.label) E('The setting has no label.', 'Merchants see the label.', '/label');
      if (s.placeholder && ['text', 'textarea', 'number'].includes(s.type)) add('info', p + '/placeholder', w, 'Placeholders of this type do not show in a section.', 'Shopify shows them only for theme settings. Use info or a default.');
      const d = s.default, has = d !== undefined && d !== '';
      if (t.req && !has) E(`A ${s.type} setting must have a default.`, '', '/default');
      if (has && t.d === '') (['image_picker', 'video', 'product', 'collection', 'page', 'blog', 'article'].includes(s.type) ? E : W)(`${t.n} settings do not support a default.`, 'Remove it. The merchant picks the content.', '/default');
      if (d === '' ) W('The default is empty.', 'Leave it out instead.', '/default');
      if (s.type === 'checkbox' && has && typeof d !== 'boolean') E('The default must be true or false, without quotes.', '', '/default');
      if (s.type === 'number' && has && !num(d)) E('The default must be a number without quotes.', '', '/default');
      if (s.type === 'range') {
        const { min, max } = s, step = s.step === undefined ? 1 : s.step; if (![min, max, step].every(num)) E('Minimum, maximum and step must be numbers without quotes.', '', '/min');
        else if (max <= min) E('The maximum must be larger than the minimum.', '', '/max'); else if (step <= 0) E('The step must be larger than 0.', '', '/step');
        else { const n = Math.floor((max - min) / step + 1e-9) + 1; if (n > 101) { let g = step; const nice = [1, 2, 4, 5, 8, 10, 20, 25, 50, 100, 200, 250, 500, 1000]; g = nice.find(x => x > step && (max - min) / x + 1 <= 101) || Math.ceil((max - min) / 100); E(`The slider has ${n} steps and Shopify allows up to 101.`, `Use a step of ${g}, or a smaller range.`, '/step'); } if (has) { if (!num(d)) E('The default must be a number without quotes.', '', '/default'); else if (d < min || d > max) E(`The default ${d} is outside ${min} to ${max}.`, '', '/default'); else { const k = (d - min) / step; if (Math.abs(k - Math.round(k)) > 1e-6) E(`The default ${d} is not on a step.`, `The nearest one is ${+(min + Math.round(k) * step).toFixed(6)}.`, '/default'); } } }
        if (s.unit && [...String(s.unit)].length > 3) W(`The unit "${s.unit}" is long.`, 'Short units such as px, %, em or s fit the field.', '/unit');
      }
      if (s.type === 'select' || s.type === 'radio') {
        const o = s.options; if (!Array.isArray(o) || !o.length) E('There are no options to choose from.', 'Add at least one.', '/options');
        else { const vs = o.map(x => (isObj(x) ? x.value : undefined)); o.forEach((x, k) => { if (!isObj(x) || x.value === undefined || x.label === undefined || x.label === '') E(`Option ${k + 1} needs a value and a label.`, '', `/options/${k}`); }); const dup = vs.find((x, k) => x !== undefined && vs.indexOf(x) !== k); if (dup !== undefined) E(`The value "${dup}" is used twice.`, 'Each option needs its own value.', '/options'); if (has && !vs.includes(d)) E(`The default "${d}" is not one of the options.`, `Use one of: ${vs.filter(x => x !== undefined).join(', ')}.`, '/default'); }
      }
      if (s.type === 'richtext' && has && !/^\s*(<(p|ul)\b[\s\S]*<\/\2>\s*)+$/i.test(d)) E('The default must be wrapped in <p> or <ul> tags.', 'For example <p>Your text</p>.', '/default');
      if (s.type === 'url' && has && !['/', '/collections', '/collections/all'].includes(d)) E(`"${d}" cannot be the default of a link.`, 'Shopify accepts /, /collections and /collections/all.', '/default');
      if (s.type === 'link_list' && has && !['main-menu', 'footer'].includes(d)) E(`"${d}" cannot be the default of a menu.`, 'Shopify accepts main-menu and footer.', '/default');
      if (s.type === 'text_alignment' && has && !['left', 'center', 'right'].includes(d)) E('The default can be left, center or right.', '', '/default');
      if (s.type === 'color' && has && typeof d === 'string' && !/^#([\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/i.test(d) && !/^\{\{/.test(d) && !/^(rgb|hsl)a?\(/i.test(d)) W(`"${d}" does not look like a color.`, 'Use a hex value such as #1A1A1A.', '/default');
      if (s.type === 'video_url' && (!Array.isArray(s.accept) || !s.accept.length || s.accept.some(x => !['youtube', 'vimeo'].includes(x)))) E('Choose which sites are accepted.', 'accept takes "youtube", "vimeo" or both.', '/accept');
      if (t.mo && !s.metaobject_type) E('The metaobject type is missing.', 'Enter the type of the definition, for example author.', '/metaobject_type');
      if (t.list && s.limit !== undefined && s.limit !== '' && !(Number.isInteger(s.limit) && s.limit >= 1 && s.limit <= 50)) E('The list limit can be 1 to 50.', '', '/limit');
      if (typeof d === 'string' && /\{%/.test(d) && s.type !== 'liquid') W('The default contains a Liquid tag.', 'Only the Custom Liquid type can hold Liquid.', '/default');
      if (typeof d === 'string' && /\{\{/.test(d) && !['color', 'color_background'].includes(s.type)) add('info', p + '/default', w, 'The default is a dynamic source.', 'It works only where that object exists, for example product on a product page.');
    });
  };
  settings(sc.settings, '/settings', 'Settings', top, false);
  if (sc.blocks !== undefined && !Array.isArray(sc.blocks)) add('error', '/blocks', 'Blocks', 'Blocks must be a list in square brackets.');
  const blocks = (Array.isArray(sc.blocks) ? sc.blocks : []).filter(isObj), types = new Map(), names = new Set();
  blocks.forEach((b, i) => {
    const p = `/blocks/${i}`, w = `Block ${b.name || b.type || i + 1}`; if (!b.type) { add('error', p, w, 'The block has no type.'); return; }
    if (types.has(b.type)) add('error', p + '/type', w, `The type "${b.type}" is used twice.`, 'Each block needs its own type.'); types.set(b.type, b);
    if (b.type[0] === '@') { if (b.type !== '@app' && b.type !== '@theme') add('error', p + '/type', w, `"${b.type}" is not a block type.`, 'Only @app and @theme start with @.'); if (b.limit !== undefined && b.limit !== '') add('error', p + '/limit', w, `${b.type} blocks do not accept a limit.`, 'Remove it.'); return; }
    if (b.name) { if (names.has(b.name)) add('error', p + '/name', w, `The name "${b.name}" is used twice.`, 'Block names must be different.'); names.add(b.name); }
    else if (b.settings) add('error', p + '/name', w, 'The block has no name.', 'Merchants see it when they add a block.');
    if (b.limit !== undefined && b.limit !== '' && !(Number.isInteger(b.limit) && b.limit > 0)) add('error', p + '/limit', w, 'The block limit must be a whole number above 0.');
    settings(b.settings, p + '/settings', w, ids(b.settings), true);
  });
  const mode = blockMode(sc); if (blocks.some(b => b.type && b.type[0] !== '@' && (b.name || b.settings)) && (types.has('@theme') || blocks.some(b => b.type && b.type[0] !== '@' && !b.name && !b.settings))) add('error', '/blocks', 'Blocks', 'Blocks written inside the section cannot be mixed with theme blocks.', 'Move your blocks to files in the blocks folder, or remove the theme blocks.');
  if (sc.max_blocks !== undefined && sc.max_blocks !== '' && !(Number.isInteger(sc.max_blocks) && sc.max_blocks >= 1 && sc.max_blocks <= 50)) add('error', '/max_blocks', 'Blocks', 'The block maximum can be 1 to 50.', 'Shopify allows up to 50 blocks in a section.');
  const cfg = (q, p, w) => {
    if (q.settings !== undefined && !isObj(q.settings)) { add('error', p + '/settings', w, 'Preset settings must be an object of IDs and values.'); return; }
    const chk = (vals, map, pp, ww) => { for (const [k, v] of Object.entries(vals || {})) { const s = map.get(k); if (!s) { add('error', `${pp}/${k}`, ww, `It sets "${k}", and there is no setting with that ID.`, 'Remove it or fix the ID.'); continue; } if (s.type === 'range' && num(s.min) && (!num(v) || v < s.min || v > s.max || Math.abs((v - s.min) / (s.step || 1) - Math.round((v - s.min) / (s.step || 1))) > 1e-6)) add('error', `${pp}/${k}`, ww, `${JSON.stringify(v)} is not a step of "${k}".`); if ((s.type === 'select' || s.type === 'radio') && Array.isArray(s.options) && !s.options.some(o => o && o.value === v)) add('error', `${pp}/${k}`, ww, `"${v}" is not an option of "${k}".`); } };
    chk(q.settings, top, p + '/settings', w);
    const bl = Array.isArray(q.blocks) ? q.blocks : isObj(q.blocks) ? Object.values(q.blocks) : []; bl.forEach((b, i) => { if (!isObj(b) || !b.type) { add('error', `${p}/blocks/${i}`, w, `Block ${i + 1} of the preset has no type.`); return; } if (mode === 'theme' || b.type === '@app') return; const def = types.get(b.type); if (!def) add('error', `${p}/blocks/${i}`, w, `It adds a "${b.type}" block that the section does not have.`); else chk(b.settings, ids(def.settings), `${p}/blocks/${i}/settings`, w); });
    const max = num(sc.max_blocks) ? sc.max_blocks : 50; if (bl.length > max) add('error', p + '/blocks', w, `It adds ${bl.length} blocks and the maximum is ${max}.`);
    for (const [t, b] of types) if (num(b.limit) && bl.filter(x => x && x.type === t).length > b.limit) add('error', p + '/blocks', w, `It adds more "${t}" blocks than the limit of ${b.limit}.`);
  };
  if (sc.presets !== undefined && !Array.isArray(sc.presets)) add('error', '/presets', 'Presets', 'Presets must be a list in square brackets.');
  (Array.isArray(sc.presets) ? sc.presets : []).forEach((q, i) => { const w = `Preset ${q && q.name || i + 1}`; if (!isObj(q)) return; if (!q.name) add('error', `/presets/${i}/name`, w, 'The preset has no name.', 'It shows in the Add section list.'); cfg(q, `/presets/${i}`, w); });
  if (isObj(sc.default)) cfg(sc.default, '/default', 'Default');
  if (!(sc.presets || []).length) add('info', '/presets', 'Presets', 'Without a preset, merchants cannot add this section in the theme editor.', 'Leave presets out only if you place the section in code.');
  if (sc.enabled_on && sc.disabled_on) add('error', '/disabled_on', 'Where it can be used', 'enabled_on and disabled_on cannot be used together.', 'Keep one of them.');
  for (const k of ['enabled_on', 'disabled_on']) if (sc[k] !== undefined) { const o = sc[k], w = 'Where it can be used'; if (!isObj(o) || (!o.templates && !o.groups)) { add('error', '/' + k, w, `${k} needs templates, groups or both.`); continue; } for (const x of o.templates || []) if (x !== '*' && !TEMPLATES.includes(x)) add('warn', `/${k}/templates`, w, `"${x}" is not a page type we know.`, 'Check the spelling.'); for (const x of o.groups || []) if (x !== '*' && !GROUPS.includes(x) && !/^custom\..+/.test(x)) add('error', `/${k}/groups`, w, `"${x}" is not a section group.`, 'Use header, footer, aside or custom.name.'); }
  if (sc.locales !== undefined) { if (!isObj(sc.locales)) add('error', '/locales', 'Translations', 'Locales must be an object of languages.'); else for (const [l, v] of Object.entries(sc.locales)) { if (!/^[a-z]{2,3}(-[A-Za-z]{2,4})?$/.test(l)) add('warn', '/locales/' + l, 'Translations', `"${l}" does not look like a language code.`, 'Use codes such as en, fr or pt-BR.'); if (!isObj(v)) add('error', '/locales/' + l, 'Translations', `The texts for "${l}" must be an object of keys and texts.`); } }
  const R = { error: 0, warn: 1, info: 2 }; return out.map((x, i) => [x, i]).sort((a, b) => R[a[0].level] - R[b[0].level] || a[1] - b[1]).map(x => x[0]);
}

// ================================================================ the full section file
const CONFIG = ['checkbox', 'number', 'range', 'select', 'radio', 'color', 'color_background', 'color_scheme', 'font_picker', 'text_alignment'];
const css = id => slugify(id);
const ref = (own, id) => (/^[A-Za-z_][\w-]*$/.test(id) ? `${own}.settings.${id}` : `${own}.settings[${liqStr(id)}]`);
function split(list) { // which settings are content, which are style
  const all = (list || []).filter(s => isObj(s) && s.id && TYPES[s.type] && !TYPES[s.type].side), urls = all.filter(s => s.type === 'url'), used = new Set(), pair = new Map();
  for (const u of urls) { const stem = u.id.replace(/_?(link|url|href)$/i, ''); const t = all.find(s => ['text', 'inline_richtext'].includes(s.type) && !used.has(s.id) && !/^(heading|title)$/.test(s.id) && (s.id === stem || (stem && s.id.startsWith(stem + '_') && /label|text|button|cta/.test(s.id)) || (!stem && /button|label|cta/.test(s.id)))); if (t) { used.add(t.id); pair.set(t.id, u); used.add(u.id); } }
  return { all, config: all.filter(s => CONFIG.includes(s.type)), content: all.filter(s => !CONFIG.includes(s.type) && !(s.type === 'url' && used.has(s.id))), pair };
}
const cond = (r, body, lead = '') => `{%- if ${r} != blank -%}\n${lead}${indent(body, 2)}\n{%- endif -%}`;
const card = (v, c) => `<a class="${c}__card" href="{{ ${v}.url }}">\n  {%- if ${v}.featured_image != blank -%}\n    {{ ${v}.featured_image | image_url: width: 800 | image_tag: loading: 'lazy', widths: '200, 400, 600, 800', sizes: '(min-width: 750px) 25vw, 50vw' }}\n  {%- endif -%}\n  <span>{{ ${v}.title | escape }}</span>`;
function piece(s, own, c, pair, h) {
  const r = ref(own, s.id), k = `${c}__${css(s.id)}`, isH = /^(heading|title|headline)$/.test(s.id);
  switch (s.type) {
    case 'text': { const u = pair.get(s.id); if (u) { const l = ref(own, u.id); return `{%- if ${l} != blank and ${r} != blank -%}\n  <a class="${c}__link" href="{{ ${l} }}">{{ ${r} | escape }}</a>\n{%- endif -%}`; } return cond(r, isH ? `<${h} class="${k}">{{ ${r} | escape }}</${h}>` : `<p class="${k}">{{ ${r} | escape }}</p>`); }
    case 'inline_richtext': { const u = pair.get(s.id); if (u) { const l = ref(own, u.id); return `{%- if ${l} != blank and ${r} != blank -%}\n  <a class="${c}__link" href="{{ ${l} }}">{{ ${r} }}</a>\n{%- endif -%}`; } return cond(r, `<${isH ? h : 'p'} class="${k}">{{ ${r} }}</${isH ? h : 'p'}>`); }
    case 'textarea': return cond(r, `<p class="${k}">{{ ${r} | escape | newline_to_br }}</p>`);
    case 'richtext': case 'html': case 'liquid': return cond(r, `<div class="${k}">{{ ${r} }}</div>`);
    case 'image_picker': return `{%- if ${r} != blank -%}\n  {{ ${r} | image_url: width: 1600 | image_tag: class: '${k}', widths: '375, 550, 750, 1100, 1600', sizes: '(min-width: 750px) 50vw, 100vw' }}\n{%- else -%}\n  {{ 'image' | placeholder_svg_tag: '${k} ${c}__placeholder' }}\n{%- endif -%}`;
    case 'video': return cond(r, `{{ ${r} | video_tag: class: '${k}', controls: true, image_size: '1100x' }}`);
    case 'video_url': return cond(r, `<div class="${k} ${c}__video">\n  {%- if ${r}.type == 'youtube' -%}\n    <iframe src="https://www.youtube-nocookie.com/embed/{{ ${r}.id }}" title={{ ${liqStr(s.label || 'Video')} | json }} loading="lazy" allowfullscreen></iframe>\n  {%- else -%}\n    <iframe src="https://player.vimeo.com/video/{{ ${r}.id }}" title={{ ${liqStr(s.label || 'Video')} | json }} loading="lazy" allowfullscreen></iframe>\n  {%- endif -%}\n</div>`);
    case 'url': return cond(r, `<a class="${k}" href="{{ ${r} }}">${liqText(s.label || 'Read more')}</a>`);
    case 'link_list': return cond(r, `<ul class="${k}">\n  {%- for link in ${r}.links -%}\n    <li>\n      <a href="{{ link.url }}"{% if link.current %} aria-current="page"{% endif %}>{{ link.title | escape }}</a>\n    </li>\n  {%- endfor -%}\n</ul>`);
    case 'product': return cond(r, `${card(r, c)}\n  <span>{{ ${r}.price | money }}</span>\n</a>`);
    case 'collection': return cond(r, `${card(r, c)}\n</a>`);
    case 'product_list': return cond(r, `<ul class="${c}__list">\n  {%- for product in ${r} -%}\n    <li>\n${indent(card('product', c) + '\n  <span>{{ product.price | money }}</span>\n</a>', 6)}\n    </li>\n  {%- endfor -%}\n</ul>`);
    case 'collection_list': return cond(r, `<ul class="${c}__list">\n  {%- for collection in ${r} -%}\n    <li>\n${indent(card('collection', c) + '\n</a>', 6)}\n    </li>\n  {%- endfor -%}\n</ul>`);
    case 'page': return cond(r, `<div class="${k}">{{ ${r}.content }}</div>`);
    case 'blog': return cond(r, `<ul class="${c}__list">\n  {%- for article in ${r}.articles limit: 3 -%}\n    <li><a href="{{ article.url }}">{{ article.title | escape }}</a></li>\n  {%- endfor -%}\n</ul>`);
    case 'article': return cond(r, `<a class="${k}" href="{{ ${r}.url }}">{{ ${r}.title | escape }}</a>`);
    case 'article_list': return cond(r, `<ul class="${c}__list">\n  {%- for article in ${r} -%}\n    <li><a href="{{ article.url }}">{{ article.title | escape }}</a></li>\n  {%- endfor -%}\n</ul>`);
    case 'metaobject': return cond(r, `{%- comment -%} Change "title" to a field key of your metaobject. {%- endcomment -%}\n<p class="${k}">{{ ${r}.title.value | escape }}</p>`);
    case 'metaobject_list': return cond(r, `<ul class="${c}__list">\n  {%- comment -%} Change "title" to a field key of your metaobject. {%- endcomment -%}\n  {%- for entry in ${r} -%}\n    <li>{{ entry.title.value | escape }}</li>\n  {%- endfor -%}\n</ul>`);
  }
  return '';
}
function dress(cfg, own, base) { // classes and CSS variables that carry the style settings
  const cls = [], vars = [], fonts = [];
  for (const s of cfg) {
    const r = ref(own, s.id), v = `--${css(s.id)}`;
    if (s.type === 'range' || s.type === 'number') { const u = s.type === 'range' ? String(s.unit || '').replace(/[^a-z%]/gi, '') : ''; (s.type === 'number' ? vars.push([v, `{{ ${r} | default: 0 }}`]) : vars.push([v, `{{ ${r} }}${/^(px|%|em|rem|vh|vw|s|ms|deg|fr)$/.test(u) ? u : ''}`])); }
    else if (s.type === 'color' || s.type === 'color_background') vars.push([v, `{{ ${r} }}`, r]);
    else if (s.type === 'text_alignment') vars.push([v, `{{ ${r} }}`]);
    else if (s.type === 'font_picker') { fonts.push(r); vars.push([v, `{{ ${r}.family }}, {{ ${r}.fallback_families }}`]); }
    else if (s.type === 'color_scheme') cls.push(` color-{{ ${r} }}`);
    else if (s.type === 'select' || s.type === 'radio') cls.push(` ${base}--${css(s.id)}-{{ ${r} | handleize }}`);
    else if (s.type === 'checkbox') cls.push(`{% if ${r} %} ${base}--${css(s.id)}{% endif %}`);
  }
  return { cls: cls.join(''), vars, fonts };
}
const varLine = v => v.map(([k, x, r]) => (r ? `{% if ${r} != blank %}${k}: ${x};{% endif %}` : `${k}: ${x};`)).join(' ');
export function sectionLiquid(sc, o = {}) {
  const styleTag = o.css === 'style', base = slugify(sc.name && !/^t:/.test(sc.name) ? sc.name : o.file || 'custom-section') || 'custom-section', top = split(sc.settings), mode = blockMode(sc), d = dress(top.config, 'section', base);
  const kids = top.content.map(s => piece(s, 'section', base, top.pair, 'h2')), local = (sc.blocks || []).filter(b => isObj(b) && b.type && b.type[0] !== '@'), rules = [], wantsFont = [...d.fonts], blockVars = [];
  const R = (sel, body) => rules.push([sel, body]); const has = (l, f) => (l || []).some(f), rng = f => top.config.find(s => s.type === 'range' && f.test(s.id));
  const pt = rng(/padding_top|spacing_top/), pb = rng(/padding_bottom|spacing_bottom/), pad = rng(/^(padding|spacing|size)$/), al = top.config.find(s => s.type === 'text_alignment'), bg = top.config.find(s => /^(background|background_color|bg_color|bg)$/.test(s.id) && s.type.startsWith('color')), tc = top.config.find(s => s.type === 'color' && /^(text|text_color|color)$/.test(s.id)), cols = top.config.find(s => (s.type === 'range' || s.type === 'number') && /column/.test(s.id)), gap = rng(/gap/), font = top.config.find(s => s.type === 'font_picker');
  const V = (s, f) => (s ? `var(--${css(s.id)}${f ? ', ' + f : ''})` : f);
  R(`.${base}`, [`padding: ${V(pt || pad, '40px')} 20px ${V(pb || pad, '40px')};`, al && `text-align: ${V(al, 'left')};`, bg && `background: ${V(bg, 'transparent')};`, tc && `color: ${V(tc, 'inherit')};`, font && `font-family: ${V(font)};`].filter(Boolean));
  R(`.${base}__inner`, ['display: grid;', 'gap: 20px;', `max-width: ${V(rng(/width/), '1200px')};`, 'margin: 0 auto;']);
  let blocksHtml = ''; const listy = local.length > 0 && local.every(b => /logo|feature|slide|item|column|card|testimonial|quote|image|step|badge/.test(b.type));
  if (mode === 'theme') blocksHtml = `<div class="${base}__blocks">\n  {% content_for 'blocks' %}\n</div>`;
  else if (mode === 'local' || mode === 'app') {
    const when = (sc.blocks || []).filter(isObj).map(b => {
      if (b.type === '@app') return `{%- when '@app' -%}\n  {%- render block -%}`; if (!b.type) return '';
      const s = split(b.settings), c = `${base}-${css(b.type)}`, q = dress(s.config, 'block', c), st = q.vars.length && !styleTag ? ` style="${varLine(q.vars)}"` : '', id = styleTag && q.vars.length ? ` id="${c}-{{ block.id }}"` : ''; wantsFont.push(...q.fonts); if (q.vars.length) blockVars.push([b.type, c, q.vars]);
      const at = f => s.content.find(f), P = x => piece(x, 'block', c, s.pair, 'h3'); let inner, tag = 'div', open;
      const faq = /faq|question|accordion|collaps/.test(b.type), quote = /testimonial|quote|review/.test(b.type), title = at(x => ['text', 'inline_richtext'].includes(x.type) && /question|heading|title/.test(x.id));
      if (faq && title) { const rest = s.content.filter(x => x !== title), r = ref('block', title.id); inner = `<summary>{{ ${r}${title.type === 'text' ? ' | escape' : ''} }}</summary>\n${rest.map(P).join('\n')}`; tag = 'details'; R(`.${c}`, ['border-bottom: 1px solid rgb(0 0 0 / 15%);', 'text-align: left;']); R(`.${c} summary`, ['padding: 16px 0;', 'font-weight: 600;', 'cursor: pointer;']); R(`.${c} summary:focus-visible`, ['outline: 2px solid currentColor;', 'outline-offset: 2px;']); }
      else if (quote) { const body = at(x => /quote|text|review/.test(x.id) && ['text', 'textarea', 'richtext', 'inline_richtext'].includes(x.type)), who = s.content.filter(x => x !== body && ['text', 'inline_richtext'].includes(x.type) && !s.pair.has(x.id)), rest = s.content.filter(x => x !== body && !who.includes(x)); tag = 'figure'; inner = [rest.map(P).join('\n'), body && `<blockquote>\n${indent(P(body), 2)}\n</blockquote>`, who.length && `<figcaption>\n${indent(who.map(P).join('\n'), 2)}\n</figcaption>`].filter(Boolean).join('\n'); R(`.${c}`, ['margin: 0;']); R(`.${c} blockquote`, ['margin: 0 0 12px;']); }
      else { inner = s.content.map(P).join('\n') || `{%- comment -%} Add the markup of the ${liqText(b.name || b.type)} block here. {%- endcomment -%}`; if (/logo/.test(b.type)) { const im = at(x => x.type === 'image_picker'); if (im) R(`.${c}__${css(im.id)}`, ['width: auto;', 'max-width: 100%;', 'max-height: 64px;', 'object-fit: contain;']); } }
      open = `<${tag} class="${c}${q.cls}"${id}${st} {{ block.shopify_attributes }}>`;
      return `{%- when ${liqStr(b.type)} -%}\n  ${open}\n${indent(inner, 4)}\n  </${tag}>`;
    }).filter(Boolean).join('\n');
    blocksHtml = `{%- if section.blocks.size > 0 -%}\n  <div class="${base}__blocks">\n    {%- for block in section.blocks -%}\n      {%- case block.type -%}\n${indent(when, 8)}\n      {%- endcase -%}\n    {%- endfor -%}\n  </div>\n{%- endif -%}`;
    const small = cols ? `repeat(${cols.type === 'range' && cols.min >= 1 ? V(cols) : `max(1, ${V(cols, 3)})`}, minmax(0, 1fr))` : 'repeat(auto-fit, minmax(min(100%, 220px), 1fr))';
    R(`.${base}__blocks`, ['display: grid;', `gap: ${V(gap, listy ? '24px' : '12px')};`, listy && !cols && `grid-template-columns: ${small};`].filter(Boolean)); if (cols) rules.push(['@media (min-width: 750px)', [[`.${base}__blocks`, [`grid-template-columns: ${small};`]]]]);
  }
  const t = top.content.concat(...local.map(b => split(b.settings).content)); if (has(t, s => s.type === 'image_picker')) R(`.${base} img, .${base} svg`, ['display: block;', 'max-width: 100%;', 'height: auto;']);
  if (has(t, s => s.type === 'video_url')) { R(`.${base} iframe`, ['display: block;', 'width: 100%;', 'aspect-ratio: 16 / 9;', 'border: 0;']); }
  if (has(t, s => /_list$/.test(s.type) && s.type !== 'link_list' || s.type === 'blog')) R(`.${base}__list`, ['display: grid;', 'grid-template-columns: repeat(auto-fit, minmax(min(100%, 200px), 1fr));', 'gap: 20px;', 'margin: 0;', 'padding: 0;', 'list-style: none;']);
  const splitLayout = o.layout !== false && has(top.content, s => s.type === 'image_picker') && !local.length && mode === 'none' && top.content.length > 1; // image beside the text on wide screens
  if (splitLayout) { rules.push(['@media (min-width: 750px)', [[`.${base}__inner`, ['grid-template-columns: repeat(2, minmax(0, 1fr));', 'align-items: center;', 'gap: 40px;']]]]); const pos = top.config.find(s => (s.type === 'select' || s.type === 'radio') && /position|layout|side/.test(s.id) && (s.options || []).some(x => x && x.value === 'right')); if (pos) R(`.${base}--${css(pos.id)}-right .${base}__media`, ['order: 2;']); }
  for (const s of top.config.filter(s => s.type === 'checkbox' && /full/.test(s.id))) R(`.${base}--${css(s.id)} .${base}__inner`, ['max-width: none;']);
  const fmt = (scope, list, n = 0) => list.map(([sel, body]) => (sel[0] === '@' ? `${sel} {\n${indent(fmt(scope, body), 2)}\n}` : `${sel.split(', ').map(x => scope + x).join(',\n')} {\n${body.map(b => '  ' + b).join('\n')}\n}`)).join('\n\n'), order = [...rules.filter(r => r[0][0] !== '@'), ...rules.filter(r => r[0][0] === '@')];
  const head = [], fontFaces = wantsFont.filter(r => r.startsWith('section')).map(r => `  {{ ${r} | font_face: font_display: 'swap' }}`).join('\n'), bf = wantsFont.filter(r => r.startsWith('block'));
  if (styleTag) {
    const bv = blockVars.length ? `\n\n  {%- for block in section.blocks -%}\n    {%- case block.type -%}\n${blockVars.map(([ty, c, v]) => `      {%- when ${liqStr(ty)} -%}\n        #${c}-{{ block.id }} { ${varLine(v)} }`).join('\n')}\n    {%- endcase -%}\n  {%- endfor -%}` : '';
    head.push(`{%- style -%}\n${fontFaces ? fontFaces + '\n\n' : ''}${d.vars.length ? `  #shopify-section-{{ section.id }} { ${varLine(d.vars)} }\n\n` : ''}${indent(fmt('#shopify-section-{{ section.id }} ', order), 2)}${bv}\n{%- endstyle -%}`);
  } else if (fontFaces) head.push(`{%- style -%}\n${fontFaces}\n{%- endstyle -%}`);
  if (bf.length) head.push(`{%- style -%}\n  {%- for block in section.blocks -%}\n${bf.map(r => `    {%- if ${r} != blank -%}{{ ${r} | font_face: font_display: 'swap' }}{%- endif -%}`).join('\n')}\n  {%- endfor -%}\n{%- endstyle -%}`);
  const st = !styleTag && d.vars.length ? ` style="${varLine(d.vars)}"` : '', media = splitLayout ? kids.filter((k, i) => top.content[i].type === 'image_picker') : [], textual = splitLayout ? kids.filter((k, i) => top.content[i].type !== 'image_picker') : kids;
  const inner = [splitLayout ? `<div class="${base}__media">\n${indent(media.join('\n'), 2)}\n</div>\n<div class="${base}__content">\n${indent(textual.join('\n'), 2)}\n</div>` : textual.join('\n'), blocksHtml].filter(Boolean).join('\n\n') || '{%- comment -%} Add settings to build the markup. {%- endcomment -%}';
  const body = `<div class="${base}${d.cls}"${st}>\n  <div class="${base}__inner">\n${indent(inner, 4)}\n  </div>\n</div>`;
  return [...head, body, styleTag ? null : `{% stylesheet %}\n${indent(fmt('', order), 2)}\n{% endstylesheet %}`, `{% schema %}\n${schemaJson(sc)}\n{% endschema %}`].filter(Boolean).join('\n\n') + '\n';
}
export const fileName = sc => (slugify(sc.name && !/^t:/.test(sc.name) ? sc.name : 'custom-section') || 'custom-section') + '.liquid';

// ================================================================ templates
const pads = [{ type: 'header', content: 'Spacing' }, { type: 'range', id: 'padding_top', label: 'Top', min: 0, max: 120, step: 4, unit: 'px', default: 48 }, { type: 'range', id: 'padding_bottom', label: 'Bottom', min: 0, max: 120, step: 4, unit: 'px', default: 48 }];
const H = (d, l = 'Heading') => ({ type: 'text', id: 'heading', label: l, default: d }), clone = x => JSON.parse(JSON.stringify(x));
export const SAMPLES = {
  hero: { t: 'Hero banner', s: { name: 'Hero banner', tag: 'section', settings: [{ type: 'header', content: 'Content' }, H('Tell visitors what you sell'), { type: 'richtext', id: 'text', label: 'Text', default: '<p>One or two sentences that say who it is for and why it is worth a look.</p>' }, { type: 'image_picker', id: 'image', label: 'Image' }, { type: 'select', id: 'image_position', label: 'Image side on desktop', options: [{ value: 'left', label: 'Left' }, { value: 'right', label: 'Right' }], default: 'right' }, { type: 'header', content: 'Button' }, { type: 'text', id: 'button_label', label: 'Button text', default: 'Shop now', info: 'Leave empty to hide the button.' }, { type: 'url', id: 'button_link', label: 'Button link', default: '/collections/all', visible_if: '{{ section.settings.button_label != blank }}' }, { type: 'header', content: 'Style' }, { type: 'text_alignment', id: 'alignment', label: 'Text alignment', default: 'left' }, { type: 'color', id: 'background_color', label: 'Background' }, ...pads], presets: [{ name: 'Hero banner', category: 'Banners' }], disabled_on: { groups: ['header', 'footer'] } } },
  features: { t: 'Feature columns', s: { name: 'Feature columns', tag: 'section', settings: [H('Why people choose us'), { type: 'range', id: 'columns', label: 'Columns on desktop', min: 2, max: 4, step: 1, default: 3 }, ...pads], max_blocks: 8, blocks: [{ type: 'feature', name: 'Feature', settings: [{ type: 'image_picker', id: 'icon', label: 'Icon' }, H('Feature name'), { type: 'richtext', id: 'text', label: 'Text', default: '<p>Describe one benefit in a sentence.</p>' }] }], presets: [{ name: 'Feature columns', blocks: [{ type: 'feature' }, { type: 'feature' }, { type: 'feature' }] }] } },
  faq: { t: 'FAQ', s: { name: 'FAQ', tag: 'section', settings: [H('Questions and answers'), ...pads], max_blocks: 30, blocks: [{ type: 'question', name: 'Question', settings: [{ type: 'text', id: 'heading', label: 'Question', default: 'How long does delivery take?' }, { type: 'richtext', id: 'answer', label: 'Answer', default: '<p>Write the answer here.</p>' }] }, { type: '@app' }], presets: [{ name: 'FAQ', blocks: [{ type: 'question' }, { type: 'question' }, { type: 'question' }] }] } },
  testimonials: { t: 'Testimonials', s: { name: 'Testimonials', tag: 'section', settings: [H('What customers say'), { type: 'paragraph', content: 'Use only real quotes, with permission from the customer.' }, ...pads], max_blocks: 12, blocks: [{ type: 'testimonial', name: 'Testimonial', settings: [{ type: 'textarea', id: 'quote', label: 'Quote', info: 'Paste the customer\u2019s own words.' }, { type: 'text', id: 'author', label: 'Customer name' }, { type: 'image_picker', id: 'photo', label: 'Photo' }] }], presets: [{ name: 'Testimonials', blocks: [{ type: 'testimonial' }, { type: 'testimonial' }] }] } },
  image: { t: 'Image with text', s: { name: 'Image with text', tag: 'section', settings: [{ type: 'image_picker', id: 'image', label: 'Image' }, { type: 'radio', id: 'layout', label: 'Image side', options: [{ value: 'left', label: 'Left' }, { value: 'right', label: 'Right' }], default: 'left' }, H('A heading for this image'), { type: 'richtext', id: 'text', label: 'Text', default: '<p>Say what the image shows and why it matters.</p>' }, { type: 'text', id: 'link_label', label: 'Link text' }, { type: 'url', id: 'link', label: 'Link' }, { type: 'color_scheme', id: 'color_scheme', label: 'Color scheme', info: 'Needs a theme with color schemes.' }, ...pads], presets: [{ name: 'Image with text' }] } },
  logos: { t: 'Logo list', s: { name: 'Logo list', tag: 'section', settings: [H('Brands we carry'), { type: 'range', id: 'columns', label: 'Logos in a row on desktop', min: 3, max: 8, step: 1, default: 5 }, { type: 'range', id: 'gap', label: 'Space between logos', min: 8, max: 80, step: 4, unit: 'px', default: 32 }, ...pads], max_blocks: 24, blocks: [{ type: 'logo', name: 'Logo', settings: [{ type: 'image_picker', id: 'image', label: 'Logo', info: 'Add alt text with the brand name.' }] }], presets: [{ name: 'Logo list', blocks: Array.from({ length: 5 }, () => ({ type: 'logo' })) }] } },
  theme: { t: 'Theme blocks wrapper', s: { name: 'Content group', tag: 'section', settings: [{ type: 'range', id: 'width', label: 'Content width', min: 400, max: 1600, step: 50, unit: 'px', default: 1200 }, ...pads], blocks: [{ type: '@theme' }, { type: '@app' }], presets: [{ name: 'Content group' }] } },
  blank: { t: 'Empty section', s: { name: 'New section', tag: 'section', settings: [], presets: [{ name: 'New section' }] } },
};
export const sample = k => clone((SAMPLES[k] || SAMPLES.hero).s);
