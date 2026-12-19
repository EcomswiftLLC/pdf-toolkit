// Design Studio editor: reusable UI parts (buttons, sliders, popovers, dialogs, toasts). All classes are st-* under .studio.
import { h, ic, clamp, num } from './editor-util.js';
import { announce } from '../../core.js';

let uidN = 0;
export const uidl = p => (p || 'st') + (++uidN);

export function btn(o = {}) {
  const b = h('button', { type: 'button', class: 'st-btn' + (o.cls ? ' ' + o.cls : ''), 'aria-label': o.label || o.title || false, title: o.title || o.label || false, 'aria-pressed': o.pressed == null ? false : String(!!o.pressed), disabled: !!o.disabled },
    o.icon ? ic(o.icon) : null, o.text != null ? h('span', { class: 'st-btn-t' }, o.text) : null);
  if (o.onClick) b.addEventListener('click', e => o.onClick(e, b));
  return b;
}
export const setPressed = (b, v) => b.setAttribute('aria-pressed', String(!!v));

export function section(title, ...kids) {
  return h('section', { class: 'st-sec' }, title ? h('h3', { class: 'st-sec-h' }, title) : null, ...kids);
}

export function segmented(o) {
  let cur = o.value;
  const el = h('div', { class: 'st-seg' + (o.cls ? ' ' + o.cls : ''), role: 'group', 'aria-label': o.label || false });
  const bs = o.options.map(op => {
    const b = h('button', { type: 'button', class: 'st-seg-b', 'aria-pressed': String(op.v === cur), 'aria-label': op.label || false, title: op.title || op.label || false }, op.icon ? ic(op.icon) : null, op.text != null ? h('span', {}, op.text) : null);
    b.addEventListener('click', () => { cur = op.v; sync(); o.onChange && o.onChange(op.v); });
    el.append(b); return [op, b];
  });
  const sync = () => bs.forEach(([op, b]) => b.setAttribute('aria-pressed', String(op.v === cur)));
  return { el, set(v) { cur = v; sync(); }, get: () => cur };
}

export function switchRow(o) {
  const id = uidl('sw');
  const input = h('input', { type: 'checkbox', role: 'switch', id, checked: !!o.value });
  const el = h('label', { class: 'st-switch', for: id }, h('span', { class: 'st-switch-t' }, o.label), input, h('span', { class: 'st-switch-k', 'aria-hidden': 'true' }));
  input.addEventListener('change', () => o.onChange && o.onChange(input.checked));
  return { el, input, set(v) { input.checked = !!v; }, get: () => input.checked };
}

// Slider with a numeric box. onInput fires on every move (callers coalesce history), set() updates without firing.
export function slider(o) {
  const id = uidl('rg'), fmt = o.fmt || (v => String(Math.round(v * 100) / 100));
  const min = o.min, max = o.max, step = o.step || 1;
  const rng = h('input', { type: 'range', class: 'st-range', id, min, max, step, value: o.value ?? min, 'aria-label': o.label });
  const out = h('input', { type: 'text', class: 'st-num', value: fmt(o.value ?? min), 'aria-label': o.label + ' value', inputmode: 'decimal', autocomplete: 'off' });
  const paint = () => { const p = (rng.value - min) / (max - min) * 100; rng.style.setProperty('--p', clamp(p, 0, 100) + '%'); };
  rng.addEventListener('input', () => { out.value = fmt(+rng.value); paint(); o.onInput && o.onInput(+rng.value); });
  rng.addEventListener('change', () => o.onChange && o.onChange(+rng.value));
  out.addEventListener('input', () => { const v = parseFloat(out.value); if (!Number.isFinite(v)) return; const c = clamp(v, o.nmin ?? min, o.nmax ?? max); rng.value = c; paint(); o.onInput && o.onInput(c); });
  out.addEventListener('change', () => { const pv = parseFloat(out.value); const v = clamp(Number.isFinite(pv) ? pv : +rng.value, o.nmin ?? min, o.nmax ?? max); out.value = fmt(v); rng.value = v; paint(); o.onChange && o.onChange(v); });
  const el = h('div', { class: 'st-slider' + (o.cls ? ' ' + o.cls : '') }, h('label', { class: 'st-lab', for: id }, o.label), out, rng);
  paint();
  return { el, rng, set(v) { if (el.contains(el.getRootNode().activeElement)) return; rng.value = v; out.value = fmt(+v); paint(); } };
}

export function numField(o) {
  const id = uidl('nf');
  const input = h('input', { type: 'number', class: 'st-num st-num-lg', id, min: o.min, max: o.max, step: o.step || 1, value: o.value ?? '', 'aria-label': o.label, inputmode: 'decimal' });
  input.addEventListener('input', () => { const v = parseFloat(input.value); if (Number.isFinite(v)) o.onInput && o.onInput(o.min != null ? Math.max(o.min, o.max != null ? Math.min(o.max, v) : v) : v); });
  const el = h('div', { class: 'st-nf' }, h('label', { class: 'st-lab', for: id }, o.label), input, o.suffix ? h('span', { class: 'st-suf', 'aria-hidden': 'true' }, o.suffix) : null);
  return { el, input, set(v) { if (input.getRootNode().activeElement === input) return; input.value = v == null ? '' : String(Math.round(v * 10) / 10); } };
}

export function selectBox(o) {
  const id = uidl('sb');
  const sel = h('select', { class: 'st-select', id, 'aria-label': o.label }, o.options.map(op => h('option', { value: op.v, selected: op.v === o.value }, op.t)));
  sel.addEventListener('change', () => o.onChange && o.onChange(sel.value));
  return { el: o.hideLabel ? sel : h('div', { class: 'st-nf st-nf-wide' }, h('label', { class: 'st-lab', for: id }, o.label), sel), sel, set(v) { sel.value = v; } };
}

export function textInput(o) {
  const id = uidl('ti');
  const input = h(o.multiline ? 'textarea' : 'input', { class: 'st-input', id, type: o.multiline ? false : (o.type || 'text'), rows: o.multiline ? (o.rows || 3) : false, placeholder: o.placeholder || false, 'aria-label': o.label, maxlength: o.maxlength || false, autocomplete: 'off', spellcheck: o.spellcheck === false ? 'false' : false });
  input.value = o.value ?? '';
  input.addEventListener('input', () => o.onInput && o.onInput(input.value));
  return { el: o.hideLabel ? input : h('div', { class: 'st-nf st-nf-wide' }, h('label', { class: 'st-lab', for: id }, o.label), input), input, set(v) { if (input.getRootNode().activeElement === input) return; input.value = v ?? ''; } };
}

// ---- overlays: one popover at a time, modal dialogs, toasts ----
export function createOverlays(root) {
  let cur = null;
  const toasts = h('div', { class: 'st-toasts' });
  const sr = h('div', { class: 'st-sr', role: 'status', 'aria-live': 'polite' });
  root.append(toasts, sr);
  const say = msg => { sr.textContent = ''; setTimeout(() => { sr.textContent = msg; }, 30); };
  const mobile = () => root.clientWidth <= 700;

  function closePop(restore = false) {
    if (!cur) return; const c = cur; cur = null;
    c.el.remove(); c.back && c.back.remove();
    root.removeEventListener('pointerdown', c.onDown, true); root.removeEventListener('keydown', c.onKey, true); window.removeEventListener('resize', c.onResize);
    c.o.onClose && c.o.onClose();
    if (restore && c.anchor && c.anchor.isConnected) c.anchor.focus({ preventScroll: true });
  }
  function pop(anchor, content, o = {}) {
    closePop();
    const sheet = mobile() && !o.noSheet;
    const el = h('div', { class: 'st-pop' + (sheet ? ' st-pop-sheet' : '') + (o.cls ? ' ' + o.cls : ''), role: 'dialog', 'aria-label': o.label || false, tabindex: '-1' },
      sheet ? h('div', { class: 'st-sheet-h' }, h('span', { class: 'st-sheet-t' }, o.label || ''), btn({ icon: 'x', label: 'Close', cls: 'st-btn-quiet', onClick: () => closePop(true) })) : null, content);
    const back = sheet ? h('div', { class: 'st-pop-back' }) : null;
    if (back) { root.append(back); back.addEventListener('pointerdown', () => closePop()); }
    el.style.visibility = 'hidden'; root.append(el);
    const place = () => {
      if (sheet) { el.style.visibility = ''; return; }
      const rr = root.getBoundingClientRect(), ar = anchor.getBoundingClientRect(), w = el.offsetWidth, hh = el.offsetHeight;
      let left = (o.align === 'end' ? ar.right - w : ar.left) - rr.left, top = ar.bottom - rr.top + 8;
      if (o.side === 'right') { left = ar.right - rr.left + 10; top = ar.top - rr.top; }
      if (top + hh > rr.height - 8) top = o.side === 'right' ? rr.height - hh - 8 : Math.max(8, ar.top - rr.top - hh - 8);
      left = clamp(left, 8, Math.max(8, rr.width - w - 8)); top = clamp(top, 8, Math.max(8, rr.height - hh - 8));
      el.style.left = left + 'px'; el.style.top = top + 'px'; el.style.visibility = '';
    };
    place();
    const onDown = e => { const t = e.composedPath ? e.composedPath()[0] : e.target; if (el.contains(t) || (anchor && anchor.contains(t)) || (t.closest && t.closest('.st-pop'))) return; closePop(); };
    const onKey = e => { if (e.key === 'Escape') { e.stopPropagation(); closePop(true); } };
    const onResize = () => place();
    root.addEventListener('pointerdown', onDown, true); root.addEventListener('keydown', onKey, true); window.addEventListener('resize', onResize);
    cur = { el, back, anchor, o, onDown, onKey, onResize, place };
    if (o.focus !== false) el.focus({ preventScroll: true });
    return { el, close: () => closePop(), place };
  }

  // modal dialog (paywall, shortcuts, preview, page size ...)
  function dialog(o = {}) {
    closePop(); toasts.replaceChildren();
    const prev = root.getRootNode().activeElement;
    const titleId = uidl('dlg');
    const closeBtn = btn({ icon: 'x', label: 'Close', cls: 'st-btn-quiet st-dlg-x', onClick: () => close() });
    const body = h('div', { class: 'st-dlg-body' }, o.body);
    const foot = o.actions && o.actions.length ? h('div', { class: 'st-dlg-foot' }, o.actions.map(a => {
      const b = h('button', { type: 'button', class: 'st-cta ' + (a.primary ? 'st-cta-primary' : 'st-cta-quiet') + (a.cls ? ' ' + a.cls : '') }, a.icon ? ic(a.icon) : null, a.label);
      b.addEventListener('click', () => { if (a.onClick) a.onClick(close, b); else close(); }); return b;
    })) : null;
    const box = h('div', { class: 'st-dlg ' + (o.cls || ''), role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': titleId, tabindex: '-1' },
      h('div', { class: 'st-dlg-head' }, h('h2', { id: titleId, class: 'st-dlg-title' }, o.title || ''), closeBtn), body, foot);
    const wrap = h('div', { class: 'st-dlg-wrap' }, box);
    const trap = e => {
      if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); close(); return; }
      if (e.key !== 'Tab') return;
      const f = [...box.querySelectorAll('button:not([disabled]),input:not([disabled]),select,textarea,a[href],[tabindex]:not([tabindex="-1"])')].filter(n => n.offsetParent !== null);
      if (!f.length) return; const first = f[0], last = f[f.length - 1], act = root.getRootNode().activeElement;
      if (e.shiftKey && (act === first || act === box)) { e.preventDefault(); last.focus(); } else if (!e.shiftKey && act === last) { e.preventDefault(); first.focus(); }
    };
    let closed = false;
    function close() { if (closed) return; closed = true; wrap.removeEventListener('keydown', trap); wrap.remove(); root.classList.remove('st-modal'); o.onClose && o.onClose(); if (prev && prev.isConnected) prev.focus({ preventScroll: true }); }
    wrap.addEventListener('keydown', trap);
    wrap.addEventListener('pointerdown', e => { if (e.target === wrap && !o.persistent) close(); });
    root.append(wrap); root.classList.add('st-modal');
    (o.focus ? box.querySelector(o.focus) : null)?.focus?.() || box.focus({ preventScroll: true });
    return { el: box, body, close };
  }

  function toast(msg, o = {}) {
    const host = root.getRootNode && root.getRootNode().querySelector ? root.getRootNode().querySelector('#live') : null;
    if (host) { try { announce(msg); } catch (e) { /* ignore */ } } else say(msg);
    const t = h('div', { class: 'st-toast' + (o.kind ? ' st-toast-' + o.kind : '') }, h('span', {}, msg));
    if (o.action) { const b = h('button', { type: 'button', class: 'st-toast-a' }, o.action.label); b.addEventListener('click', () => { o.action.onClick(); t.remove(); }); t.append(b); }
    toasts.append(t);
    while (toasts.children.length > 3) toasts.firstChild.remove();
    setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 250); }, o.ms || 3200);
  }
  return { pop, closePop, dialog, toast, say, get open() { return !!cur; }, destroy() { closePop(); toasts.remove(); sr.remove(); } };
}
