// Font generator: copy styled Unicode text (free), or turn words into artwork (one paid ZIP). Everything runs on the device.
import { h, icon, announce, panel, textarea, check, debounce, store } from './lib.js';
import { copyText } from '../../ui.js';
import { registerIcons } from '../../core.js';
import { STYLES, GROUPS, LIMITS, inGroup, convert, toPlain } from './font-generator-unicode.js';
import { artStudio } from './font-generator-studio.js';

registerIcons({ star: '<path d="m12 3.5 2.6 5.4 5.9.8-4.300 4.100 1.050 5.900L12 16.900l-5.250 2.800 1.050-5.900L3.500 9.700l5.900-.8z"/>' });
const SAMPLE = 'Make it yours', BLANK = () => ({ mode: 'copy', text: SAMPLE, fav: [], group: 'all', keep: true, last: 'bold-script' });
const styleOf = id => STYLES.find(x => x.id === id) || STYLES[0];

export function mountFonts(container, { slug, gate }) {
  let s = store.load(slug, BLANK()); if (!Array.isArray(s.fav)) s.fav = []; if (!GROUPS.some(g => g[0] === s.group)) s.group = 'all';
  const save = () => store.save(slug, s), copyBox = h('div', { class: 'prM-copy' }), artBox = h('div'); let art = null, before = null;

  // ---- copy and paste
  const list = h('ul', { class: 'prM-styles' }), meters = h('div', { class: 'prM-meters' }), meterName = h('p', { class: 'prM-metername' }), note = h('p', { class: 'help prM-note', role: 'status' }), chips = h('div', { class: 'prM-chips', role: 'group', 'aria-label': 'Filter styles' }), count = h('p', { class: 'help', role: 'status' });
  const shown = () => STYLES.filter(st => (s.group === 'fav' ? s.fav.includes(st.id) : inGroup(st, s.group)));
  const source = () => (s.text.trim() ? s.text : SAMPLE);
  function drawMeters() {
    const st = styleOf(s.last), t = convert(source(), st, { keepLinks: s.keep }).text;
    meterName.textContent = `Length in ${st.name}`;
    meters.replaceChildren(...LIMITS.map(([name, max, fn]) => { const n = s.text.trim() ? fn(t) : 0, over = n > max; return h('div', { class: 'prM-meter' + (over ? ' is-over' : '') }, h('div', { class: 'prM-meter-h' }, h('span', {}, name), h('strong', {}, over ? `${n} of ${max}, ${n - max} too many` : `${n} of ${max}`)), h('div', { class: 'prM-bar', 'aria-hidden': 'true' }, h('i', { style: `width:${Math.min(100, n / max * 100)}%` }))); }));
  }
  function row(st) {
    const { text, missing } = convert(source(), st, { keepLinks: s.keep }), fav = s.fav.includes(st.id);
    const state = h('span', { class: 'prM-state' }, icon('copy', 'sm'), h('span', {}, 'Copy'));
    const main = h('button', { type: 'button', class: 'prM-spec', 'aria-label': `Copy ${st.name}`, onclick: async () => {
      if (!s.text.trim()) { announce('Type your text first.'); note.textContent = 'Type your text first, then copy a style.'; ta.input.focus(); return; }
      const ok = await copyText(text); s.last = st.id; save(); drawMeters();
      state.replaceChildren(icon(ok ? 'check' : 'alert', 'sm'), h('span', {}, ok ? 'Copied' : 'Not copied')); state.classList.toggle('is-ok', ok);
      note.textContent = ok ? `${st.name} copied. Paste it where you need it.` : 'Your browser blocked copying. Select the styled text and copy it yourself.'; if (!ok) announce(note.textContent);
      setTimeout(() => { state.replaceChildren(icon('copy', 'sm'), h('span', {}, 'Copy')); state.classList.remove('is-ok'); }, 1800);
    } }, h('span', { class: 'prM-glyphs', 'aria-hidden': 'true' }, text), h('span', { class: 'prM-meta' }, h('span', { class: 'prM-name' }, st.name), missing.length ? h('span', { class: 'prM-miss' }, `Stays plain: ${missing.slice(0, 8).join(' ')}${missing.length > 8 ? ' and more' : ''}`) : null), state);
    const star = h('button', { type: 'button', class: 'prM-fav', 'aria-label': `Favorite: ${st.name}`, 'aria-pressed': String(fav), onclick: () => {
      const on = !s.fav.includes(st.id); s.fav = on ? [...s.fav, st.id] : s.fav.filter(x => x !== st.id); save(); star.setAttribute('aria-pressed', String(on)); announce(on ? `${st.name} added to favorites.` : `${st.name} removed from favorites.`); drawChips(); if (s.group === 'fav') { drawList(); (list.querySelector('.prM-fav') || chips.querySelector('[aria-pressed=true]')).focus(); }
    } }, icon('star', 'sm'));
    return h('li', { class: 'prM-row' }, main, star);
  }
  function drawList() {
    const l = shown(); list.replaceChildren(...l.map(row)); count.textContent = l.length ? `${l.length} ${l.length === 1 ? 'style' : 'styles'}` : '';
    if (!l.length) list.append(h('li', { class: 'prM-none' }, 'No favorites yet. Tap the star beside a style to keep it here.'));
  }
  function drawChips() { chips.replaceChildren(...GROUPS.map(([v, t]) => h('button', { type: 'button', class: 'bz-chip', 'aria-pressed': String(s.group === v), onclick: e => { s.group = v; save(); chips.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b === e.currentTarget))); drawList(); } }, v === 'fav' ? `${t} (${s.fav.length})` : t))); }
  const redraw = debounce(() => { save(); drawList(); drawMeters(); }, 70);
  const ta = textarea({ label: 'Your text', rows: 2, value: s.text, maxlength: 600, placeholder: 'Type or paste your text', spellcheck: false, onInput: v => { s.text = v; before = null; undo.hidden = true; note.textContent = ''; redraw(); } });
  const setText = v => { s.text = v; ta.set(v); redraw(); };
  const undo = h('button', { class: 'btn btn-text', type: 'button', hidden: true, onclick: () => { setText(before); before = null; undo.hidden = true; note.textContent = 'Your earlier text is back.'; ta.input.focus(); } }, icon('rotl', 'sm'), 'Undo');
  const keep = check({ label: 'Keep @names, #tags and links plain', value: s.keep, onInput: v => { s.keep = v; redraw(); } });
  const plain = h('button', { class: 'btn btn-quiet btn-sm', type: 'button', onclick: () => {
    const p = toPlain(s.text); if (p === s.text) { note.textContent = 'This is already plain text. Paste styled text here to turn it back to normal letters.'; return; }
    before = s.text; setText(p); undo.hidden = false; note.textContent = 'Turned back to plain letters.';
  } }, 'Plain text');
  const again = h('button', { class: 'btn btn-text', type: 'button', onclick: () => { const f = s.fav, a = s; s = { ...BLANK(), fav: f, mode: a.mode }; ta.set(s.text); keep.set(true); before = null; undo.hidden = true; drawChips(); redraw(); note.textContent = 'Started again. Your favorites are kept.'; } }, 'Start again');
  copyBox.append(
    h('section', { class: 'card panel prM-type', 'aria-label': 'Your text' }, h('div', { class: 'prM-typebox' }, ta.el, h('div', { class: 'prM-row2' }, plain, undo, again), note, keep.el), h('div', { class: 'prM-count' }, meterName, meters, h('p', { class: 'help' }, 'Apps can count one styled letter as two characters. Instagram and TikTok show the stricter count.'))),
    h('p', { class: 'prM-honest' }, icon('info', 'sm'), h('span', {}, 'Screen readers read these characters badly and some apps show boxes, so use them for a few words only.')),
    h('div', { class: 'prM-filter' }, chips, count), list);
  drawChips(); drawList(); drawMeters();

  // ---- the two modes
  const tabs = [['copy', 'Copy and paste'], ['art', 'Text as artwork']].map(([v, t]) => h('button', { type: 'button', role: 'tab', id: 'prM-t-' + v, 'aria-controls': 'prM-p-' + v, onclick: () => show(v) }, t));
  const bar = h('div', { class: 'prM-tabs', role: 'tablist', 'aria-label': 'What do you want to make?', onkeydown: e => { if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return; e.preventDefault(); show(s.mode === 'copy' ? 'art' : 'copy'); tabs.find(b => b.getAttribute('aria-selected') === 'true').focus(); } }, tabs);
  [[copyBox, 'copy'], [artBox, 'art']].forEach(([el, v]) => { el.id = 'prM-p-' + v; el.setAttribute('role', 'tabpanel'); el.setAttribute('aria-labelledby', 'prM-t-' + v); });
  function show(v) {
    s.mode = v; save(); tabs.forEach((b, i) => { const on = (i ? 'art' : 'copy') === v; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; });
    copyBox.hidden = v !== 'copy'; artBox.hidden = v !== 'art'; if (v === 'art' && !art) art = artStudio(artBox, { slug, gate });
  }
  container.replaceChildren(h('div', { class: 'prM' }, bar, copyBox, artBox)); show(s.mode === 'art' ? 'art' : 'copy');
}
