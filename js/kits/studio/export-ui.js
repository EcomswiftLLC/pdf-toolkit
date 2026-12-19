// Design Studio: the post-payment download dialog shared by every tool (logo, flyer, poster, sticker).
// Designing is free; this dialog only opens from a tool's onExport, i.e. after the gate confirmed a pass.
//
// ======================================================= API =======================================================
//   import { openDownloadDialog, standardFormats, slugify, fileSize } from './export-ui.js';
//
//   const dlg = openDownloadDialog(studioApi, {
//     title: 'Download your logo',            // dialog title (default 'Download your design')
//     lead:  'Pick the files you need.',      // optional sentence under the title
//     sku: 'export' | 'logokit',              // decides the validity text (24 hours / 7 days), default 'export'
//     filename: 'lumen-oak',                  // base file name, default slugify(project.name)
//     zipName: 'lumen-oak-files',             // base name of the combined ZIP, default = filename
//     includes: ['PNG', 'SVG', 'PDF'],        // "Included with your pass" list, default = format labels
//     formats: [{
//       id: 'png',                            // unique
//       label: 'PNG image',  desc: 'Sharp raster picture for web and screens.',
//       ext: 'png',                           // extension for a run() that returns one Blob
//       suffix: '-white',                     // appended to the base name for a single Blob result (default '')
//       defaultOn: true,                      // initially ticked (default true)
//       asIs: false,                          // true = never packed into the combined ZIP (e.g. a kit that already is a ZIP)
//       run: async (opts, progress) => Blob | { 'file-name.ext': Blob, ... },
//                                             // opts = { [optionId]: value } of ALL options, progress(fraction 0..1, 'text'?)
//     }],
//     options: [{                             // shown in an "Options" block, only while one of `for` is ticked
//       id: 'size', type: 'select' | 'toggle', label: 'Image size', desc: '(toggle only) helper text',
//       default: 'd300' (select value) | true (toggle),
//       choices: [{ v: 'd300', t: 'Print 300 dpi (2550 x 3300 px)' }],  // select only
//       for: ['png', 'jpg'],                  // omit = always shown
//     }],
//   });
//   dlg.close();  dlg.done  // Promise: resolves with the saved file names (array, maybe empty) when the dialog closes
//
// Behaviour: tick formats -> Download. One file saves directly; several offer "Download all as ZIP" (default) or
// "Download files separately". A progress bar with a live status line shows each file being built. The success state lists
// every saved file (with a Save again button) and says the design stays editable and can be downloaded again until the pass ends.
// Errors never lose the choice: failed files can be retried, and the text says what to do. Blobs carrying `.warnings`
// (export.js) are shown as a plain-English "Heads up" note.
//
// standardFormats(studioApi, ids, o) -> { formats, options }  builds the common formats of export.js for you:
//   ids from: 'png' | 'pngT' (transparent PNG) | 'pngW' (PNG on white, or with the design's own background) | 'jpg' | 'svg' | 'pdf'
//   o = { defaultSize: 'd300', defaultOn: ['png', ...], pdfLabel, bleed: true, cropMarks: false }
//   Image sizes come from export.exportSizes() so every pixel size is honest; sizes the browser has to reduce say so in the label.
import { h, saveBlob } from '../../core.js';
import { ic, sizeLabel } from './editor-util.js';
import { selectBox, switchRow } from './editor-ui.js';
import { zip, toPNG, toJPG, toSVG, toPDF, exportSizes } from './export.js';

const SUPPORT = 'support@ecomswiftllc.com';
const sleep = ms => new Promise(r => setTimeout(r, ms));
let seq = 0;

export const slugify = (s, fb = 'design') => String(s == null ? '' : s).normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48).replace(/-+$/, '') || fb;
export function fileSize(n) { n = +n || 0; return n < 1024 ? n + ' B' : n < 1048576 ? (n / 1024).toFixed(n < 10240 ? 1 : 0) + ' KB' : (n / 1048576).toFixed(n < 10485760 ? 1 : 0) + ' MB'; }
const extOf = b => ({ 'image/png': 'png', 'image/jpeg': 'jpg', 'image/svg+xml': 'svg', 'application/pdf': 'pdf', 'application/zip': 'zip' }[b && b.type] || 'bin');

function friendly(e) {
  const m = String((e && e.message) || e || '').replace(/^Error:\s*/, '');
  return m && m.length < 220 ? m : 'Something went wrong while building this file.';
}
function uniqueNames(list) {
  const seen = new Map();
  return list.map(x => { const n = seen.get(x.name) || 0; seen.set(x.name, n + 1); if (!n) return x; const i = x.name.lastIndexOf('.'); return { ...x, name: i > 0 ? x.name.slice(0, i) + '-' + (n + 1) + x.name.slice(i) : x.name + '-' + (n + 1) }; });
}

export function openDownloadDialog(api, spec = {}) {
  const project = api.project();
  const base = slugify(spec.filename || project.name);
  const zipBase = slugify(spec.zipName || base);
  const sku = spec.sku || 'export';
  const formats = (spec.formats || []).filter(Boolean);
  const options = (spec.options || []).filter(Boolean);
  const validity = spec.validity || (sku === 'logokit' ? '7 days' : '24 hours');
  const sel = new Map(formats.map(f => [f.id, f.defaultOn !== false]));
  const val = {}; for (const o of options) val[o.id] = o.default;
  const pass = api.pass && api.pass();
  const until = pass && pass.expires ? new Date(pass.expires).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : '';
  const uid = 'stx' + (++seq);
  let results = [], savedAll = [], aborted = false, busy = false, thumbUrl = '', closed = false, mode = 'zip';
  let resolveDone; const done = new Promise(r => { resolveDone = r; });

  const root = h('div', { class: 'st-x' });
  const live = h('div', { class: 'st-sr', role: 'status', 'aria-live': 'polite' });
  const stage = h('div', { class: 'st-x-stage' });
  root.append(live, stage);
  const say = m => { live.textContent = ''; setTimeout(() => { live.textContent = m; }, 30); };

  const dlg = api.dialog({ title: spec.title || 'Download your design', cls: 'st-dlg-export', persistent: true, body: root, onClose: () => { closed = true; aborted = true; if (thumbUrl) URL.revokeObjectURL(thumbUrl); resolveDone(savedAll.map(s => s.name)); } });
  const titleEl = dlg.el.querySelector('.st-dlg-title');
  const setTitle = t => { if (titleEl) titleEl.textContent = t; };
  const focusHead = el => { if (el) { el.setAttribute('tabindex', '-1'); setTimeout(() => el.focus({ preventScroll: true }), 30); } };

  // ---------- left column: the design and what the pass includes ----------
  const thumbBox = h('div', { class: 'st-pw-thumb', style: `aspect-ratio:${project.page.w} / ${project.page.h}` });
  (async () => {
    try { const out = await api.render({ forThumb: true }); if (closed) return; thumbUrl = URL.createObjectURL(new Blob([out.svg], { type: 'image/svg+xml' })); thumbBox.replaceChildren(h('img', { src: thumbUrl, alt: 'Preview of your design', class: 'st-pw-img' })); } catch (e) { /* the preview is optional */ }
  })();
  const includes = (spec.includes && spec.includes.length ? spec.includes : formats.map(f => f.label));
  const side = () => h('div', { class: 'st-x-side' },
    h('div', { class: 'st-pw-design' }, thumbBox, h('div', { class: 'st-pw-dname' }, project.name || 'Untitled design'), h('div', { class: 'st-pw-dsize' }, sizeLabel(project.page))),
    includes.length ? h('div', { class: 'st-x-inc' }, h('div', { class: 'st-lab' }, 'Included with your pass'), h('ul', { class: 'st-pw-list' }, includes.map(t => h('li', {}, ic('check'), t)))) : null);
  const layout = main => h('div', { class: 'st-pw st-x-grid' }, side(), h('div', { class: 'st-pw-main' }, main));
  const keepEditing = until
    ? `Your design stays editable and you can download again until ${until}.`
    : `Your design stays editable and you can download it again for ${validity} after payment.`;

  // ---------- choose ----------
  function viewChoose() {
    state = 'choose'; setTitle(spec.title || 'Download your design');
    const lead = h('p', { class: 'st-pw-lead', id: uid + '-lead' }, spec.lead || 'Payment received. Choose the files you want, then download. ' + keepEditing);
    const cards = h('div', { class: 'st-x-cards', role: 'group', 'aria-labelledby': uid + '-lead' }, formats.map((f, i) => {
      const id = `${uid}-f${i}`, on = sel.get(f.id);
      const cb = h('input', { type: 'checkbox', id, class: 'st-x-cb', checked: on });
      const card = h('div', { class: 'st-x-card' + (on ? ' on' : '') },
        h('label', { class: 'st-x-lab', for: id }, cb, h('span', { class: 'st-x-box', 'aria-hidden': 'true' }, ic('check')), h('span', { class: 'st-x-t' }, h('strong', {}, f.label), h('small', {}, f.desc || '')), f.ext ? h('span', { class: 'st-x-ext', 'aria-hidden': 'true' }, String(f.ext).toUpperCase()) : null));
      cb.addEventListener('change', () => { sel.set(f.id, cb.checked); card.classList.toggle('on', cb.checked); paintOptions(); paintCta(); });
      return card;
    }));
    const optBox = h('div', { class: 'st-x-opts' });
    const optEls = options.map(o => {
      let ctl;
      if (o.type === 'toggle') { ctl = switchRow({ label: o.label, value: !!val[o.id], onChange: v => { val[o.id] = v; } }); if (o.desc) ctl.el.append(h('span', { class: 'st-x-optd' }, o.desc)); }
      else ctl = selectBox({ label: o.label, value: val[o.id], options: (o.choices || []).map(c => ({ v: c.v, t: c.t })), onChange: v => { val[o.id] = v; if (o.note) paintOptions(); } });
      const wrap = h('div', { class: 'st-x-opt' + (o.type === 'toggle' ? ' st-x-opt-t' : '') }, ctl.el);
      return { o, wrap };
    });
    const notes = h('p', { class: 'st-hint st-x-note', hidden: true });
    function paintOptions() {
      let any = false;
      for (const { o, wrap } of optEls) { const show = !o.for || o.for.some(id => sel.get(id)); wrap.hidden = !show; if (show) any = true; }
      optBox.hidden = !any;
      const n = options.map(o => (o.note && (!o.for || o.for.some(id => sel.get(id))) ? o.note(val[o.id]) : '')).filter(Boolean);
      notes.textContent = n.join(' '); notes.hidden = !n.length;
    }
    optBox.append(h('div', { class: 'st-lab' }, 'Options'), ...optEls.map(x => x.wrap), notes);
    const primary = h('button', { type: 'button', class: 'st-cta st-cta-primary st-x-go' });
    const second = h('button', { type: 'button', class: 'st-cta st-cta-quiet st-x-go2' }, ic('download'), 'Download files separately');
    const cancel = h('button', { type: 'button', class: 'st-link' }, 'Back to the editor');
    function paintCta() {
      const chosen = formats.filter(f => sel.get(f.id)), n = chosen.length, packable = chosen.filter(f => !f.asIs).length;
      primary.disabled = n === 0; primary.replaceChildren(ic('download'), h('span', {}, n === 0 ? 'Choose at least one file' : n === 1 || packable < 2 ? (n === 1 ? `Download ${chosen[0].label}` : `Download ${n} files`) : `Download all as ZIP (${n} files)`));
      second.hidden = packable < 2;
    }
    primary.addEventListener('click', () => start(formats.filter(f => sel.get(f.id)), 'zip'));
    second.addEventListener('click', () => start(formats.filter(f => sel.get(f.id)), 'files'));
    cancel.addEventListener('click', () => dlg.close());
    paintOptions(); paintCta();
    stage.replaceChildren(layout(h('div', { class: 'st-x-choose' }, lead, cards, optBox, h('div', { class: 'st-x-actions' }, primary, second), h('div', { class: 'st-pw-foot' }, cancel, h('span', { class: 'st-pw-help' }, 'Need help? ', h('a', { href: 'mailto:' + SUPPORT }, SUPPORT))))));
    setTimeout(() => { const first = cards.querySelector('input'); if (first && !closed) first.focus({ preventScroll: true }); }, 30);
  }

  // ---------- working ----------
  let state = 'choose';
  function viewWork(items) {
    state = 'work'; setTitle('Creating your files');
    const bar = h('div', { class: 'st-x-bar', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': '0', 'aria-label': 'Preparing your files' }, h('span', {}));
    const msg = h('p', { class: 'st-x-msg' }, 'Starting...');
    const list = h('ul', { class: 'st-x-list' });
    const head = h('h3', { class: 'st-x-h' }, 'Creating your files');
    const rows = new Map();
    for (const r of items) { const st = h('span', { class: 'st-x-st', 'aria-hidden': 'true' }); const li = h('li', { class: 'st-x-row' }, st, h('span', { class: 'st-x-rn' }, r.f.label), h('span', { class: 'st-x-rs' })); rows.set(r, { li, st, rs: li.querySelector('.st-x-rs') }); list.append(li); }
    stage.replaceChildren(layout(h('div', { class: 'st-x-work' }, head, bar, msg, list, h('p', { class: 'st-hint' }, 'Large designs can take a few seconds. Keep this window open until the files are saved.'))));
    focusHead(head);
    return {
      paint(frac, text) { const p = Math.round(Math.max(0, Math.min(1, frac)) * 100); bar.firstChild.style.width = p + '%'; bar.setAttribute('aria-valuenow', String(p)); if (text) msg.textContent = text; },
      row(r, status, note) { const x = rows.get(r); if (!x) return; x.li.dataset.s = status; x.rs.textContent = note || ({ wait: 'Waiting', run: 'Working...', ok: 'Ready', err: 'Failed' }[status] || ''); x.st.replaceChildren(status === 'ok' ? ic('check') : status === 'err' ? ic('alert') : status === 'run' ? h('i', { class: 'st-x-dot' }) : null); },
    };
  }

  // ---------- run + save ----------
  const optsFor = () => ({ ...val });
  const toFiles = (f, out) => {
    if (out instanceof Blob) return [{ name: `${base}${f.suffix || ''}.${f.ext || extOf(out)}`, blob: out, asIs: !!f.asIs }];
    if (out && typeof out === 'object') return Object.entries(out).filter(([, b]) => b instanceof Blob).map(([name, blob]) => ({ name, blob, asIs: !!f.asIs }));
    throw new Error('This file could not be created.');
  };
  async function start(chosen, how) {
    if (busy || !chosen.length) return; busy = true; mode = how;
    const todo = chosen.map(f => results.find(r => r.f === f && r.status === 'err') || { f, status: 'wait', files: [], err: '', warnings: [] });
    for (const r of todo) { r.status = 'wait'; r.err = ''; }
    results = [...results.filter(r => !todo.includes(r) && r.status === 'ok' && !chosen.includes(r.f)), ...todo];
    const runList = todo, view = viewWork(runList); say(`Creating ${runList.length === 1 ? runList[0].f.label : runList.length + ' files'}.`);
    runList.forEach(r => view.row(r, 'wait'));
    for (let i = 0; i < runList.length; i++) {
      const r = runList[i]; if (aborted) { busy = false; return; }
      r.status = 'run'; view.row(r, 'run'); view.paint(i / (runList.length + 0.6), `Creating ${r.f.label} (${i + 1} of ${runList.length})`); say(`Creating ${r.f.label}, ${i + 1} of ${runList.length}.`);
      await sleep(30);
      try {
        const out = await r.f.run(optsFor(), (fr, text) => { if (!aborted) view.paint((i + Math.max(0, Math.min(1, fr || 0))) / (runList.length + 0.6), text || `Creating ${r.f.label} (${i + 1} of ${runList.length})`); });
        r.files = toFiles(r.f, out); r.warnings = (out && out.warnings) || []; r.status = 'ok'; view.row(r, 'ok', r.files.length === 1 ? fileSize(r.files[0].blob.size) : `${r.files.length} files`);
      } catch (e) { console.error(e); r.status = 'err'; r.err = friendly(e); view.row(r, 'err', r.err); }
    }
    if (aborted) { busy = false; return; }
    const okNow = runList.filter(r => r.status === 'ok');
    if (!okNow.length) { busy = false; viewError(); return; }
    view.paint(runList.length / (runList.length + 0.6), 'Saving to your device...'); say('Saving your files.');
    const files = uniqueNames(okNow.flatMap(r => r.files)), loose = files.filter(x => !x.asIs), solo = files.filter(x => x.asIs);
    const saved = [];
    try {
      if (how === 'zip' && loose.length > 1) { const z = await zip(Object.fromEntries(loose.map(x => [x.name, x.blob]))); saved.push({ name: `${zipBase}.zip`, blob: z, inside: loose.map(x => x.name) }); }
      else saved.push(...loose);
      saved.push(...solo);
      for (const s of saved) { if (aborted) break; const url = saveBlob(s.blob, s.name); setTimeout(() => { try { URL.revokeObjectURL(url); } catch (e) { /* ignore */ } }, 120000); await sleep(saved.length > 1 ? 380 : 60); }
    } catch (e) { console.error(e); busy = false; okNow.forEach(r => { r.status = 'err'; r.err = 'The files were built but your browser would not save them: ' + friendly(e); }); viewError(); return; }
    savedAll.push(...saved); busy = false; if (!aborted) viewDone();
  }

  // ---------- success ----------
  function viewDone() {
    state = 'done'; setTitle('Your download is ready');
    const failed = results.filter(r => r.status === 'err');
    const warn = [...new Set(results.flatMap(r => r.warnings || []))];
    const head = h('h3', { class: 'st-x-h st-x-ok' }, h('span', { class: 'st-x-badge', 'aria-hidden': 'true' }, ic('check')), savedAll.length === 1 ? (savedAll[0].inside ? `Your ZIP with ${savedAll[0].inside.length} files was saved` : 'Your file was saved') : `${savedAll.length} files were saved`);
    const list = h('ul', { class: 'st-x-files' }, savedAll.map(s => {
      const again = h('button', { type: 'button', class: 'st-link st-x-again', 'aria-label': `Save ${s.name} again` }, 'Save again');
      again.addEventListener('click', () => { const u = saveBlob(s.blob, s.name); setTimeout(() => { try { URL.revokeObjectURL(u); } catch (e) { /* ignore */ } }, 120000); say(`${s.name} saved again.`); });
      return h('li', { class: 'st-x-file' }, h('span', { class: 'st-x-fi' }, ic('file')), h('span', { class: 'st-x-fn' }, h('strong', {}, s.name), h('small', {}, fileSize(s.blob.size) + (s.inside ? ` - ${s.inside.length} files inside: ${s.inside.join(', ')}` : ''))), again);
    }));
    const failBox = failed.length ? h('div', { class: 'st-pw-err', role: 'alert' }, `${failed.length === 1 ? 'One file' : failed.length + ' files'} could not be created: ${failed.map(r => `${r.f.label} (${r.err})`).join('; ')}`) : null;
    const retry = failed.length ? h('button', { type: 'button', class: 'st-cta st-cta-quiet' }, ic('rotate'), 'Try the failed files again') : null;
    if (retry) retry.addEventListener('click', () => start(failed.map(r => r.f), mode));
    const more = h('button', { type: 'button', class: 'st-cta st-cta-quiet' }, ic('download'), 'Choose other files');
    more.addEventListener('click', () => { viewChoose(); });
    const fin = h('button', { type: 'button', class: 'st-cta st-cta-primary' }, 'Back to the editor');
    fin.addEventListener('click', () => dlg.close());
    stage.replaceChildren(layout(h('div', { class: 'st-x-done' }, head,
      h('p', { class: 'st-pw-lead' }, 'Look in your Downloads folder (your browser may ask to allow several downloads). ' + keepEditing),
      list, warn.length ? h('div', { class: 'st-x-warn' }, ic('info'), h('span', {}, h('strong', {}, 'Heads up: '), warn.join(' '))) : null, failBox,
      h('div', { class: 'st-x-actions' }, fin, retry, more),
      h('div', { class: 'st-pw-foot' }, h('span', { class: 'st-pw-help' }, 'Problem with a file? ', h('a', { href: 'mailto:' + SUPPORT }, SUPPORT))))));
    focusHead(head); say(savedAll.length === 1 ? 'Your file was saved.' : `${savedAll.length} files were saved.`);
  }

  // ---------- error ----------
  function viewError() {
    state = 'error'; setTitle('We could not create your files');
    const failed = results.filter(r => r.status === 'err');
    const big = failed.some(r => /large|memory|too big|pixel|size/i.test(r.err));
    const head = h('h3', { class: 'st-x-h st-x-bad' }, h('span', { class: 'st-x-badge st-x-badge-bad', 'aria-hidden': 'true' }, ic('alert')), 'Something went wrong');
    const retry = h('button', { type: 'button', class: 'st-cta st-cta-primary' }, ic('rotate'), 'Try again');
    retry.addEventListener('click', () => start(failed.map(r => r.f), mode));
    const back = h('button', { type: 'button', class: 'st-cta st-cta-quiet' }, 'Choose different files');
    back.addEventListener('click', () => { results = results.filter(r => r.status === 'ok'); viewChoose(); });
    stage.replaceChildren(layout(h('div', { class: 'st-x-done' }, head,
      h('div', { class: 'st-pw-err', role: 'alert' }, failed.map(r => h('div', {}, h('strong', {}, r.f.label + ': '), r.err))),
      h('p', { class: 'st-pw-lead' }, 'Your payment and your design are safe. Nothing was lost.'),
      h('ul', { class: 'st-pw-list st-x-todo' }, [
        big ? h('li', {}, ic('check'), 'Pick a smaller image size, or download the SVG or PDF, which stay sharp at any size.') : null,
        h('li', {}, ic('check'), 'Press Try again. If it keeps failing, reload this page: your design is saved on this device and your pass stays active.'),
        h('li', {}, ic('check'), h('span', {}, 'Still stuck? Email ', h('a', { href: 'mailto:' + SUPPORT }, SUPPORT), ' with the message above and we will sort it out.')),
      ]),
      h('div', { class: 'st-x-actions' }, retry, back))));
    focusHead(head); say('We could not create your files. ' + (failed[0] ? failed[0].err : ''));
  }

  viewChoose();
  return { close: () => dlg.close(), el: dlg.el, done };
}

// ============================================================ standard formats ============================================================
const SIZE_PREF = ['d300', 'd150', '2x', '1x', 'screen'];
export function standardFormats(api, ids, o = {}) {
  const project = api.project(), page = project.page, print = page.unit !== 'px';
  const sizes = exportSizes(project);
  const pick = () => (sizes.find(s => s.id === o.defaultSize) || SIZE_PREF.map(id => sizes.find(s => s.id === id)).find(Boolean) || sizes[0] || { id: '1x', scale: 1 });
  const sizeBy = id => sizes.find(s => s.id === id) || pick();
  const hasBg = !!project.bg;
  const rasterIds = ['png', 'pngT', 'pngW', 'jpg'].filter(x => ids.includes(x));
  const on = o.defaultOn || ids.filter(i => i !== 'jpg');
  const withSize = (opts, fn) => fn(sizeBy(opts.size));
  const defs = {
    png: { label: 'PNG image', desc: 'Sharp picture for websites, social media and screens.', ext: 'png', run: (opts, p) => withSize(opts, s => toPNG(project, { scale: s.scale })) },
    pngT: { label: 'PNG, transparent background', desc: 'No background, so it sits cleanly on any colour or photo.', ext: 'png', suffix: '-transparent', run: (opts, p) => withSize(opts, s => toPNG(project, { scale: s.scale, transparent: true })) },
    pngW: hasBg
      ? { label: 'PNG with background', desc: 'Exactly as you see it, with your background colour.', ext: 'png', suffix: '-background', run: (opts, p) => withSize(opts, s => toPNG(project, { scale: s.scale })) }
      : { label: 'PNG on white', desc: 'Your logo on a plain white background, ready to print or share.', ext: 'png', suffix: '-white', run: (opts, p) => withSize(opts, s => toPNG({ ...project, bg: '#ffffff' }, { scale: s.scale })) },
    jpg: { label: 'JPG image', desc: 'Smaller file with a white background, good for email and documents.', ext: 'jpg', run: (opts, p) => withSize(opts, s => toJPG(project, { scale: s.scale, quality: .92 })) },
    svg: { label: 'SVG vector', desc: 'Scales to any size with no loss. Text is outlined, so it needs no fonts.', ext: 'svg', run: () => toSVG(project) },
    pdf: print
      ? { label: o.pdfLabel || 'Print-ready PDF', desc: 'Vector PDF at the exact trim size, ready for a print shop or your own printer.', ext: 'pdf', suffix: '-print', run: opts => toPDF(project, { bleed: !!opts.bleed, cropMarks: !!opts.cropMarks }) }
      : { label: o.pdfLabel || 'PDF', desc: 'Vector PDF with sharp edges at any zoom.', ext: 'pdf', run: () => toPDF(project, {}) },
  };
  const formats = ids.filter(id => defs[id]).map(id => ({ id, defaultOn: on.includes(id), ...defs[id] }));
  const options = [];
  if (rasterIds.length && sizes.length) {
    const cur = pick();
    options.push({ id: 'size', type: 'select', label: 'Image size (PNG and JPG)', default: cur.id, choices: sizes.map(s => ({ v: s.id, t: s.label })), for: rasterIds,
      note: v => { const s = sizeBy(v); return s && s.capped ? `Your browser can safely draw about 64 megapixels, so this size is reduced to ${s.dpi} dpi. The PDF and SVG files stay full quality at any print size.` : ''; } });
  }
  if (ids.includes('pdf') && print) {
    options.push({ id: 'bleed', type: 'toggle', label: 'Add bleed (0.125 in)', desc: 'Extends the colour past the trim line so there is no white edge after cutting.', default: o.bleed !== false, for: ['pdf'] });
    options.push({ id: 'cropMarks', type: 'toggle', label: 'Add crop marks', desc: 'Small lines that show the printer where to trim.', default: !!o.cropMarks, for: ['pdf'] });
  }
  return { formats, options };
}

// ============================================================ shared helpers for the tools' Preview mockups ============================================================
export const dataUrl = svg => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
export const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// A vector scene shown inline in the Preview dialog: sceneEl({ w, h, label, body }) -> element (role img). `body` is SVG markup.
export function sceneEl({ w, h: hh, label, body }) {
  const wrap = h('div', { class: 'st-scene', role: 'img', 'aria-label': label });
  wrap.innerHTML = `<svg viewBox="0 0 ${w} ${hh}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false" preserveAspectRatio="xMidYMid meet">${body}</svg>`;
  return wrap;
}
