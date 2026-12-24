// SQL Formatter: lays out SQL for eight databases without changing a token. The engine is sql-formatter-core.js.
import { h, root, bench, card, more, textIn, textOut, engine, latest, settings, btn, seg, check, select, debounce, plural, secretNote, copyBtn, copyOf, fmtBytes, uid } from './shared-ui.js';
import { sqlCore, DIALECTS } from './sql-formatter-core.js';
import { LANGS, literal, paintInto, findings } from './xc-code.js';

const SAMPLE = `with recent as (select customer_id, sum(total) as spent,
count(*) as orders from orders where created_at >= '2026-01-01'
and status <> 'canceled' group by customer_id)
select c.id, c.name, r.spent,
case when r.spent > 1000 then 'gold' when r.spent > 250
then 'silver' else 'new' end as tier,
row_number() over (partition by c.country order by r.spent desc) as place -- best first
from customers c inner join recent r on r.customer_id = c.id
left join regions g on g.code = c.region and g.active = 1
where c.country in ('US','CA','SE') and (c.newsletter = 1 or r.orders > 3)
order by r.spent desc limit 50;

update customers set tier = 'gold', updated_at = current_timestamp
where id in (select customer_id from orders
group by customer_id having sum(total) > 1000);`;
export function mount(container, { slug }) {
  const set = settings(slug, { dialect: 'standard', mode: 'pretty', indent: '2', kwcase: 'upper', comma: 'last', logic: 'start', width: '80', gap: '1', comments: true, lang: 'js' }), eng = engine([sqlCore], { big: 60000 }); let res = null;
  const save = k => v => { set.save({ [k]: v }); run(); };
  const input = textIn({ title: 'Your SQL', sample: SAMPLE, lines: true, maxMb: 8, placeholder: 'Paste a query, or drop a .sql file', onChange: () => soon() });
  const out = textOut({ title: 'Formatted', name: () => (input.name ? input.name.replace(/\.\w+$/, '') + (set.mode === 'min' ? '.min.sql' : '.formatted.sql') : 'query.sql'), mime: 'application/sql', empty: 'The formatted SQL appears here.' }); const run1 = latest(out.status);
  const opt = (k, label, list) => select({ label, value: set[k], choices: list.map(([v, t]) => ({ v, t })), onInput: save(k) }).el;
  const mode = seg({ label: 'Layout', value: set.mode, choices: [{ v: 'pretty', t: 'Easy to read' }, { v: 'min', t: 'One line' }], onInput: v => { set.save({ mode: v }); show(); run(); } });
  const prettyOpts = h('div', { class: 'dv-grid' }, opt('comma', 'Commas', [['last', 'At the end of a line'], ['first', 'At the start of a line']]), opt('logic', 'AND and OR', [['start', 'Start a new line'], ['end', 'End the line']]), opt('width', 'Break lines after', [['60', '60 characters'], ['80', '80 characters'], ['100', '100 characters'], ['120', '120 characters']]), opt('gap', 'Between statements', [['0', 'No empty line'], ['1', '1 empty line'], ['2', '2 empty lines']])), minOpts = check({ label: 'Keep comments', value: set.comments, onInput: save('comments') }), minBox = h('div', {}, minOpts.el, h('p', { class: 'dv-help' }, 'Comments that give the database a hint, such as /*+ ... */ and /*! ... */, always stay.'));
  const indentSel = opt('indent', 'Indent', [['2', '2 spaces'], ['4', '4 spaces'], ['tab', 'Tabs']]);
  const show = () => { prettyOpts.hidden = indentSel.hidden = set.mode !== 'pretty'; minBox.hidden = set.mode === 'pretty'; };
  const bar = [select({ label: 'Database', value: set.dialect, choices: DIALECTS, onInput: save('dialect') }), mode, opt('kwcase', 'Keywords', [['upper', 'UPPERCASE'], ['lower', 'lowercase'], ['keep', 'As written']]), indentSel];
  const probs = findings(p => { if (p.pos != null) input.select(p.pos, p.pos + 1); });
  const tabs = h('ul', { class: 'xc-tables' }), tabCard = card('Tables in this SQL', tabs, h('div', { class: 'dv-acts' }, copyBtn(() => (res && res.tables ? res.tables.map(t => t.name).join('\n') : ''), 'Copy names'))); tabCard.hidden = true;
  const lit = h('pre', { class: 'dv-pre soft dv-inline xc-tall', tabindex: '0', 'aria-label': 'String literal' }); let litText = ''; const paintLit = () => { litText = res && res.ok && res.out.length < 1e6 ? literal(set.lang, res.out) : ''; lit.textContent = litText.length > 50000 ? litText.slice(0, 50000) + '\n\u2026' : litText || 'Add some SQL first.'; };
  const litBox = more('Use it as a string in code', h('div', { class: 'dv-head' }, select({ label: 'Language', value: set.lang, choices: LANGS, onInput: v => { set.save({ lang: v }); paintLit(); } }).el, h('div', { class: 'dv-acts' }, copyBtn(() => litText))), lit, h('p', { class: 'dv-help' }, 'Pass values as parameters in your code. Joining text into a query lets an attacker change it.')); litBox.addEventListener('toggle', () => { if (litBox.open) paintLit(); });
  const USE = { read: 'read', insert: 'insert', update: 'update', delete: 'delete', merge: 'merge', create: 'create', drop: 'drop', alter: 'alter', truncate: 'truncate' };
  function run() {
    const t = input.get(); if (!t.trim()) { eng.stop(); res = null; out.set(''); out.status.set('plain', ''); input.status.set('plain', 'Paste SQL to start.'); probs.set('', []); tabCard.hidden = true; return; } input.status.set('plain', `${fmtBytes(new Blob([t]).size)}, ${plural(t.split('\n').length, 'line')}`);
    run1(t.length, () => eng.run('process', [t, set.dialect, { mode: set.mode, indent: set.indent, kwcase: set.kwcase, comma: set.comma, logic: set.logic, width: Number(set.width), gap: Number(set.gap), comments: set.comments }], { size: t.length }), r => {
      res = r; out.set(r.out || ''); if (r.paint) paintInto(out.pre, r.paint); const P = r.problems || [], hard = P.filter(p => p.fatal); probs.set(hard.length ? 'Fix this first' : 'Worth checking', P);
      if (hard.length || !r.ok) out.status.set('err', `Not formatted. ${plural(Math.max(1, hard.length), 'problem')} listed below.`); else if (r.kept) out.status.set('warn', 'Part of this was left exactly as you wrote it, because laying it out could have changed it.'); else out.status.set(P.length ? 'warn' : 'ok', P.length ? `Formatted, with ${plural(P.length, 'thing')} to check below.` : `${plural(r.stmts, 'statement')}. Checked: every word, value and comment is unchanged${set.kwcase === 'keep' ? '' : ' apart from keyword case'}.`);
      if (set.mode === 'min' && r.ok && !set.comments && !hard.length) out.status.set('ok', `${plural(r.stmts, 'statement')}, ${fmtBytes(new Blob([r.out]).size)}. Comments removed, the rest is unchanged.`);
      const T = r.tables || []; tabCard.hidden = !T.length; tabs.replaceChildren(...T.slice(0, 200).map(x => h('li', {}, h('code', {}, x.name), h('span', {}, [].concat(x.how || []).map(k => USE[k] || k).join(', ') || 'read', x.uses > 1 ? `, ${x.uses} times` : '')))); if (litBox.open) paintLit();
    });
  }
  const soon = debounce(() => run(), 180); show();
  for (const p of [input, out]) p.el.classList.add('xc-tp');
  root(container, bench(bar, input.el, out.el), probs.el, more('Layout options', prettyOpts, minBox), tabCard, litBox, secretNote('Your SQL stays on this page and is never run. Only the settings are remembered on this device.')); input.set(SAMPLE);
}
