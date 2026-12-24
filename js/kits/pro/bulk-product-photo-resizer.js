// Bulk Product Photo Resizer: hundreds of photos in, one ZIP of marketplace-sized files out. Photos are never uploaded.
import { dropAndLink } from '../../linkload.js';
import { h, icon, announce, store, exporter, userError, previewOf, csvBlob, fileDrop, panel, field, textarea, select, seg, check, range, debounce } from './lib.js';
import { fmtBytes, registerIcons } from '../../core.js';
import { PRESETS, MAX_FILES, decode, inspect, trimBox, render, release, planNames, readMap, zipWriter, sampleFiles, SAMPLE_CSV, yieldUI } from './bulk-product-photo-resizer-core.js';

registerIcons({ 'prF-photos': '<rect x="7" y="3" width="14" height="14" rx="2"/><path d="M3 8v11a2 2 0 0 0 2 2h11"/><path d="m7 14 4-4 6 6"/>' });
const DEFAULTS = {
  picks: ['shopify'], cw: 1200, ch: 1200, mode: 'fit', anchor: 'center', bg: '#ffffff', color: '#eef0f4',
  trim: true, tol: 12, margin: 6, noUpscale: false, sharpen: 'light',
  pattern: '{name}', tidy: false, start: 1, count: 'batch', csv: '',
  type: 'jpg', quality: 86, maxKb: 0, shrink: false,
};
const SHOWN = 4;
const plural = (n, w) => `${n.toLocaleString('en-US')} ${w}${n === 1 ? '' : 's'}`;

export function mountBulkPhotos(container, { slug, gate }) {
  const s = store.load(slug, DEFAULTS);
  let items = [];              // { file, name, size, key, bad }
  let ver = 0, sample = false, beforeSample = null, view = 'after', shownId = '', busy = false, cancel = false, adding = false;
  let results = [], renderRun = 0, done = null;

  const save = () => store.save(slug, sample ? { ...s, ...beforeSample } : s);
  const presets = () => PRESETS.filter(p => s.picks.includes(p.id)).map(p => (p.id === 'custom' ? { ...p, w: s.cw, h: s.ch } : p));
  const good = () => items.filter(x => !x.bad);
  const sizeOk = () => s.cw >= 50 && s.cw <= 4096 && s.ch >= 50 && s.ch <= 4096;

  // ---------------------------------------------------------------- right side
  const summary = h('dl', { class: 'stats prF-stats' });
  const sheet = h('div', { class: 'prF-sheet' });
  const sizes = h('div', { class: 'bz-pager', role: 'group', 'aria-label': 'Preview size' });
  const flip = h('button', { class: 'bz-chip', type: 'button', 'aria-pressed': 'false', onclick: () => { view = view === 'after' ? 'before' : 'after'; flip.setAttribute('aria-pressed', String(view === 'before')); drawSheet(); } }, 'Show originals');
  const status = h('p', { class: 'bz-sum', role: 'status' });
  const notes = h('div', { class: 'prF-notes' });
  const bar = h('progress', { class: 'prF-bar', max: 1, value: 0, 'aria-label': 'Export progress' });
  const barText = h('span', {});
  const stop = h('button', { class: 'btn btn-quiet btn-sm', type: 'button', onclick: () => { cancel = true; barText.textContent = 'Stopping…'; } }, 'Cancel export');
  const progress = h('div', { class: 'prF-progress', hidden: true }, bar, h('div', { class: 'prF-progress-row' }, barText, stop));
  const say = t => { status.textContent = t; };
  const clearError = () => { const e = exp.querySelector('.err-t'); if (e) e.textContent = ''; };

  function drawSummary() {
    const g = good(), list = presets(), total = g.reduce((a, x) => a + x.size, 0);
    let est = '–', hint = '';
    const ok = results.filter(r => r.out);
    if (done && done.ver === key()) { est = fmtBytes(done.bytes); hint = 'last export'; }
    else if (ok.length && g.length) {
      const shown = list.find(p => p.id === shownId) || list[0];
      const avg = ok.reduce((a, r) => a + r.out.size, 0) / ok.length;
      const bytes = avg * g.length * list.reduce((a, p) => a + (p.w * p.h) / (shown.w * shown.h), 0);
      est = fmtBytes(Math.round(bytes)); hint = 'estimate';
    }
    summary.replaceChildren(...[
      ['Photos', g.length.toLocaleString('en-US'), items.length > g.length ? `${items.length - g.length} skipped` : ''],
      ['Files in the ZIP', (g.length * list.length).toLocaleString('en-US'), list.length > 1 ? `${list.length} folders` : ''],
      ['Originals', total ? fmtBytes(total) : '–', ''],
      ['After resizing', est, hint],
    ].map(([t, v, sh]) => h('div', { class: 'stat' }, h('dt', {}, t), h('dd', {}, v, sh ? h('span', { class: 'sh' }, sh) : null))));
  }

  function drawSheet() {
    if (!good().length) {
      sheet.className = 'prF-sheet prF-none';
      sheet.replaceChildren(h('div', { class: 'prF-empty' }, icon('prF-photos'), h('p', {}, items.length ? 'None of these files could be read. Add JPG, PNG or WebP photos.' : 'Add photos to see the first few resized here.'),
        items.length ? null : h('button', { class: 'btn btn-quiet', type: 'button', onclick: loadSample }, 'Load sample data')));
      return;
    }
    sheet.className = 'prF-sheet';
    sheet.replaceChildren(...results.map(r => {
      const pic = view === 'before' ? r.before : r.after;
      return h('figure', { class: 'prF-frame' }, h('div', { class: 'prF-mat' }, pic || h('span', { class: 'prF-wait' }, 'Resizing…')),
        h('figcaption', {}, h('strong', {}, view === 'before' ? r.item.name : r.name), h('span', {}, r.out ? (view === 'before' ? `${r.sw} × ${r.sh}, ${fmtBytes(r.item.size)}` : `${r.out.w} × ${r.out.h}, ${fmtBytes(r.out.size)}`) : ' ')));
    }));
    if (good().length > results.length) sheet.append(h('p', { class: 'prF-more' }, `Showing ${results.length} of ${good().length.toLocaleString('en-US')} photos. The ZIP includes all of them.`));
  }

  function drawNotes() {
    const out = [], g = good(), bad = items.filter(x => x.bad), list = presets();
    if (bad.length) out.push(h('details', { class: 'prF-skipped', open: bad.length <= 3 }, h('summary', {}, `${plural(bad.length, 'file')} skipped`),
      h('ul', {}, bad.slice(0, 100).map(x => h('li', {}, h('strong', {}, x.name), ' ', x.bad)))));
    const warn = t => out.push(h('div', { class: 'alert warn' }, icon('alert'), h('div', {}, t)));
    if (!list.length) warn('Pick at least one marketplace size.');
    if (s.picks.includes('custom') && !sizeOk()) warn('Custom width and height must each be 50 to 4096 pixels.');
    const small = results.filter(r => r.enlarged).length;
    if (small) warn(`${small === 1 ? 'One of these photos is' : small + ' of these photos are'} being enlarged and may look soft. Use larger originals, or turn on "Do not enlarge small photos".`);
    if (results.some(r => r.out && r.out.over)) warn('Some files stay above your largest file size. Allow smaller pixel sizes, lower the size, or choose JPG or WebP.');
    if (s.csv.trim() && g.length) {
      const map = readMap(s.csv), hit = g.filter(x => map.has(x.name.toLowerCase()) || map.has(x.name.replace(/\.[^.]+$/, '').toLowerCase())).length;
      if (hit < g.length) warn(`SKU list: ${hit} of ${g.length} photos matched. The others use their file name as the SKU.`);
    }
    notes.replaceChildren(...out);
  }

  // Runs the real pipeline on the first few photos only.
  const preview = debounce(async () => {
    const run = ++renderRun;
    const list = presets();
    if (!list.some(p => p.id === shownId)) shownId = list[0] ? list[0].id : '';
    sizes.replaceChildren(...(list.length > 1 ? list.map(p => h('button', { class: 'bz-chip', type: 'button', 'aria-pressed': String(p.id === shownId), onclick: () => { shownId = p.id; preview(); } }, p.t)) : []));
    const p = list.find(x => x.id === shownId), all = good();
    flip.hidden = !all.length;
    if (!p || !all.length || !sizeOk()) { results = []; drawSheet(); drawSummary(); drawNotes(); drawNames(); return; }
    const plan = planNames(all, list, s), cfg = { ...s };
    const old = results;
    results = all.slice(0, SHOWN).map((item, i) => { const prev = old.find(r => r.item === item); return { item, name: plan[i].names[p.id], before: prev?.before, after: prev?.after, out: prev?.out, sw: prev?.sw, sh: prev?.sh }; });
    drawSheet(); drawNotes(); drawNames();
    for (const r of results) {
      let src;
      try {
        src = await decode(r.item.file);
        const box = cfg.trim ? trimBox(src, cfg.tol) : { x: 0, y: 0, w: src.width, h: src.height };
        const out = await render(src, box, p, cfg);
        if (run !== renderRun) { release(out.canvas); release(src); return; }
        r.after = previewOf(out.canvas, 360); r.after.setAttribute('aria-label', 'Resized ' + r.item.name);
        r.before = previewOf(src, 360); r.before.setAttribute('aria-label', 'Original ' + r.item.name);
        r.out = { w: out.w, h: out.h, size: out.blob.size, over: out.over }; r.sw = src.width; r.sh = src.height;
        r.enlarged = (cfg.mode !== 'keep' && !cfg.noUpscale) && (cfg.mode === 'fill' ? Math.max(p.w / box.w, p.h / box.h) : Math.min(p.w / box.w, p.h / box.h)) > 1.35;
        release(out.canvas); release(src);
      } catch (e) {
        if (src) release(src);
        if (run !== renderRun) return;
        if (e.user && /WebP/.test(e.message)) { say(e.message); return; }
        r.item.bad = e.user ? e.message : 'This photo could not be processed.'; ver++; preview(); return;
      }
      drawSheet(); drawSummary(); drawNotes();
      await yieldUI();
    }
    drawSummary();
  }, 250);

  // ---------------------------------------------------------------- files
  async function add(files) {
    if (busy || !files.length) return;
    if (adding) { say('Still checking the last photos. Add these again in a moment.'); return; }
    adding = true; clearError();
    const csv = files.find(f => /\.(csv|txt|tsv)$/i.test(f.name));
    if (csv && csv.size < 2e6) await useCsv(csv);
    const have = new Set(items.map(x => x.key));
    let over = 0, dup = 0, i = 0;
    const list = files.filter(f => f !== csv && !/^\./.test(f.name) && !/^(thumbs\.db|desktop\.ini)$/i.test(f.name));
    list.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
    for (const f of list) {
      const k = `${f.webkitRelativePath || f.name}|${f.size}|${f.lastModified}`;
      if (have.has(k)) { dup++; continue; }
      if (items.length >= MAX_FILES) { over++; continue; }
      have.add(k);
      let bad = '';
      try { bad = await inspect(f); } catch (e) { bad = 'The file could not be read.'; }
      items.push({ file: f, name: f.name, size: f.size, key: k, bad });
      if (++i % 40 === 0) { say(`Checking photo ${i} of ${list.length}…`); await yieldUI(); }
    }
    adding = false; ver++;
    const msg = [`${plural(good().length, 'photo')} ready.`, items.some(x => x.bad) ? `${items.filter(x => x.bad).length} skipped.` : '', dup ? `${dup} already added.` : '', over ? `The limit is ${MAX_FILES} per batch, so ${over} were left out.` : ''].filter(Boolean).join(' ');
    if (list.length) { say(msg); announce(msg); }
    syncFiles(); preview();
  }
  function clear() {
    if (busy) return;
    items = []; results = []; done = null; ver++;
    if (sample) { Object.assign(s, beforeSample); sample = false; syncControls(); }
    say(''); syncFiles(); preview();
  }
  async function loadSample() {
    if (busy || adding) return;
    say('Drawing sample photos…');
    const files = await sampleFiles();
    if (sample) return;
    items = []; results = [];
    beforeSample = { csv: s.csv, pattern: s.pattern, count: s.count }; sample = true;
    s.csv = SAMPLE_CSV; s.pattern = '{sku}-{n}'; s.count = 'sku'; syncControls();
    await add(files);
  }
  async function useCsv(file) {
    if (file.size > 2e6) { say('That SKU list is larger than 2 MB. Keep only the two columns.'); return; }
    s.csv = (await file.text()).slice(0, 300000); ver++;
    csvBox.set(s.csv); csvWrap.open = true; save();
    say(`SKU list loaded with ${plural(readMap(s.csv).size, 'row')}.`);
    preview();
  }

  // ---------------------------------------------------------------- form
  const drop = fileDrop({ title: 'Drop product photos here', hint: `JPG, PNG or WebP, up to ${MAX_FILES.toLocaleString('en-US')} per batch. They stay on your device.`, accept: 'image/*,.heic,.heif,.csv', multiple: true, onFiles: add, button: 'Choose photos' });
  const folder = h('input', { type: 'file', class: 'sr', multiple: true, webkitdirectory: true, tabindex: '-1', 'aria-hidden': 'true' });
  folder.addEventListener('change', () => { if (folder.files.length) add([...folder.files].filter(f => !/\.(csv|txt|tsv|json|xml|pdf|docx?|xlsx?)$/i.test(f.name))); folder.value = ''; });
  const removeAll = h('button', { class: 'btn btn-text', type: 'button', onclick: clear, hidden: true }, 'Remove all photos');
  const fileBar = h('div', { class: 'prF-filebar' },
    h('button', { class: 'btn btn-quiet btn-sm', type: 'button', onclick: () => folder.click() }, 'Choose a folder'),
    h('button', { class: 'btn btn-quiet btn-sm', type: 'button', onclick: loadSample }, 'Load sample data'), removeAll, folder);

  const jump = h('button', { class: 'btn btn-quiet btn-sm prF-jump', type: 'button', hidden: true, onclick: () => { side.scrollIntoView({ block: 'start', behavior: 'smooth' }); side.focus({ preventScroll: true }); } }, 'See preview and export');
  const change = () => { ver++; say(''); clearError(); save(); preview(); };
  const set = k => v => { s[k] = v; change(); };

  const marks = h('div', { class: 'prF-presets', role: 'group', 'aria-label': 'Marketplace sizes' }, PRESETS.map(p => {
    const dim = h('span', {}, p.id === 'custom' ? 'Your size' : `${p.w} × ${p.h}`);
    const b = h('button', { class: 'bz-preset', type: 'button', 'data-id': p.id, 'aria-pressed': String(s.picks.includes(p.id)), onclick: () => {
      const on = !s.picks.includes(p.id);
      s.picks = on ? [...s.picks, p.id] : s.picks.filter(x => x !== p.id);
      if (on) shownId = p.id;
      syncControls(); change();
    } }, h('strong', {}, p.t), dim);
    return b;
  }));
  const num = (label, k, min, max, suffix) => field({ label, type: 'number', value: s[k], min, max, step: 1, inputmode: 'numeric', suffix, onInput: v => { s[k] = Math.max(0, Math.round(Number(v) || 0)); change(); } });
  const cw = num('Custom width', 'cw', 50, 4096, 'px'), chh = num('Custom height', 'ch', 50, 4096, 'px');
  const custom = h('div', { class: 'bz-2' }, cw.el, chh.el);

  const mode = seg({ label: 'How the photo fits', value: s.mode, choices: [
    { v: 'fit', t: 'Fit and pad', d: 'The whole photo, centered on the background color.' },
    { v: 'fill', t: 'Crop to fill', d: 'Fills the frame. The edges may be cut off.' },
    { v: 'keep', t: 'Keep shape', d: 'No added canvas. The longest side matches the size you picked.' }], onInput: v => { s.mode = v; syncControls(); change(); } });
  const anchor = select({ label: 'Keep which part when cropping', value: s.anchor, choices: [{ v: 'center', t: 'Center' }, { v: 'top', t: 'Top' }, { v: 'bottom', t: 'Bottom' }], onInput: set('anchor') });
  const color = h('input', { type: 'color', class: 'prF-color', value: s.color, 'aria-label': 'Custom background color', oninput: e => { s.color = e.target.value; change(); } });
  const bg = seg({ label: 'Background', value: s.bg, choices: [{ v: '#ffffff', t: 'White' }, { v: '#f4f4f4', t: 'Light gray' }, { v: 'custom', t: 'Custom' }, { v: 'transparent', t: 'Transparent' }], onInput: v => { s.bg = v; syncControls(); change(); } });
  const trim = check({ label: 'Trim plain white borders first', value: s.trim, help: 'Finds the product on a plain white photo and re-centers it, so every picture gets the same border.', onInput: v => { s.trim = v; syncControls(); change(); } });
  const tol = range({ label: 'How close to white counts as border', min: 2, max: 40, value: s.tol, format: v => String(v), onInput: set('tol') });
  const margin = range({ label: 'Margin around the product', min: 0, max: 25, value: s.margin, format: v => v + '%', onInput: set('margin') });
  const noUp = check({ label: 'Do not enlarge small photos', value: s.noUpscale, onInput: set('noUpscale') });
  const sharp = seg({ label: 'Sharpening', value: s.sharpen, choices: [{ v: 'off', t: 'Off' }, { v: 'light', t: 'Light' }, { v: 'strong', t: 'Strong' }], onInput: set('sharpen') });

  const pattern = field({ label: 'File name pattern', value: s.pattern, maxlength: 120, spellcheck: false, help: 'Use {name}, {sku} and {n}. {n:3} gives 001.', onInput: set('pattern') });
  const tokens = h('div', { class: 'prF-tokens', role: 'group', 'aria-label': 'Add to the pattern' }, ['{name}', '{sku}', '{n}', '{marketplace}'].map(t => h('button', { class: 'bz-chip', type: 'button', 'aria-label': 'Add ' + t + ' to the pattern', onclick: () => {
    const cur = pattern.get(); s.pattern = (cur && !/[-_ ]$/.test(cur) ? cur + '-' : cur) + t; pattern.set(s.pattern); change();
  } }, t)));
  const start = num('Start numbering at', 'start', 0, 99999);
  const count = select({ label: 'How {n} counts', value: s.count, choices: [{ v: 'batch', t: 'Across the batch' }, { v: 'sku', t: 'Again for each SKU' }], onInput: set('count') });
  const tidy = check({ label: 'Lowercase names, hyphens for spaces', value: s.tidy, onInput: set('tidy') });
  const csvInput = h('input', { type: 'file', class: 'sr', accept: '.csv,.tsv,.txt,text/csv', tabindex: '-1', 'aria-hidden': 'true' });
  csvInput.addEventListener('change', () => { if (csvInput.files[0]) useCsv(csvInput.files[0]); csvInput.value = ''; });
  const csvBox = textarea({ label: 'Old file name, SKU (one per line)', rows: 5, mono: true, nowrap: true, value: s.csv, placeholder: 'IMG_0012.jpg,MUG-NAVY', spellcheck: false, onInput: v => { s.csv = v.slice(0, 300000); change(); } });
  const csvWrap = h('details', { class: 'prF-more-box', open: !!s.csv }, h('summary', {}, 'Rename from a SKU list (CSV)'),
    h('div', { class: 'prF-inner' }, dropAndLink(csvInput, h('div', {}, h('button', { class: 'btn btn-quiet btn-sm', type: 'button', onclick: () => csvInput.click() }, 'Choose CSV file'), csvInput)), csvBox.el));
  const nameList = h('div', { class: 'tbl-wrap prF-names' });
  const namesWrap = h('details', { class: 'prF-more-box', hidden: true }, h('summary', {}, 'Check every new name'), h('div', { class: 'prF-inner' }, nameList));
  namesWrap.addEventListener('toggle', () => drawNames());
  function drawNames() {
    const all = good(), list = presets();
    namesWrap.hidden = !items.length || !list.length;
    if (!namesWrap.open || namesWrap.hidden) return;
    const plan = planNames(all, list, s), p = list.find(x => x.id === shownId) || list[0];
    nameList.replaceChildren(h('table', { class: 'dt' }, h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, 'Photo'), h('th', { scope: 'col' }, 'New name'), h('th', { scope: 'col' }, h('span', { class: 'sr' }, 'Remove')))),
      h('tbody', {}, all.map((it, i) => h('tr', {}, h('td', {}, it.name), h('td', {}, plan[i].names[p.id]),
        h('td', {}, h('button', { class: 'iconbtn prF-x', type: 'button', 'aria-label': 'Remove ' + it.name, onclick: () => { if (busy) return; items = items.filter(x => x !== it); ver++; syncFiles(); drawNames(); const next = nameList.querySelectorAll('.prF-x'); (next[Math.min(i, next.length - 1)] || namesWrap.querySelector('summary')).focus(); announce(it.name + ' removed.'); preview(); } }, icon('x', 'sm'))))))));
  }

  const type = seg({ label: 'File type', value: s.type, choices: [{ v: 'jpg', t: 'JPG' }, { v: 'png', t: 'PNG' }, { v: 'webp', t: 'WebP' }], onInput: v => { s.type = v; syncControls(); change(); } });
  const quality = range({ label: 'Quality', min: 50, max: 100, value: s.quality, format: v => v + '%', onInput: set('quality') });
  const maxKb = field({ label: 'Largest file size', type: 'number', min: 0, step: 50, value: s.maxKb || '', placeholder: 'No limit', inputmode: 'numeric', suffix: 'KB', help: 'Quality is lowered only as far as needed to get under this.', onInput: v => { s.maxKb = Math.max(0, Math.round(Number(v) || 0)); syncControls(); change(); } });
  const shrink = check({ label: 'If still too large, use fewer pixels', value: s.shrink, onInput: set('shrink') });

  function syncControls() {
    marks.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(s.picks.includes(b.dataset.id))));
    custom.hidden = !s.picks.includes('custom');
    anchor.el.hidden = s.mode !== 'fill';
    color.parentElement && (color.parentElement.hidden = s.bg !== 'custom');
    noUp.el.hidden = s.mode === 'fill';
    tol.el.hidden = !s.trim;
    quality.el.hidden = s.type === 'png';
    shrink.el.hidden = !(s.maxKb > 0);
    pattern.set(s.pattern); count.set(s.count); csvBox.set(s.csv); if (s.csv) csvWrap.open = true;
  }
  function syncFiles() { jump.hidden = removeAll.hidden = !items.length; drop.classList.toggle('prF-small', !!items.length); }

  // ---------------------------------------------------------------- export
  const key = () => JSON.stringify([ver, s]);
  async function build() {
    const all = good(), list = presets();
    if (adding) throw userError('Wait until the photos have finished loading.');
    if (!all.length) throw userError('Add a photo first, or load the sample data.');
    if (!list.length) throw userError('Pick at least one marketplace size.');
    if (s.picks.includes('custom') && !sizeOk()) throw userError('Custom width and height must each be 50 to 4096 pixels.');
    busy = true; cancel = false; form.inert = true; progress.hidden = false; bar.max = all.length; bar.value = 0; done = null;
    say(''); announce(`Resizing ${plural(all.length, 'photo')}.`);
    const cfg = { ...s }, plan = planNames(all, list, cfg);
    const report = [['original_file', 'sku', 'folder', 'new_file', 'width', 'height', 'original_kb', 'new_kb', 'note']];
    let made = 0, failed = 0, inBytes = 0, outBytes = 0, over = 0;
    try {
      const zip = await zipWriter();
      for (let i = 0; i < all.length; i++) {
        if (cancel) throw userError('Export cancelled. No file was made.');
        const it = all[i]; barText.textContent = `Photo ${i + 1} of ${all.length}`;
        let src = null;
        try {
          src = await decode(it.file);
          const box = cfg.trim ? trimBox(src, cfg.tol) : { x: 0, y: 0, w: src.width, h: src.height };
          for (const p of list) {
            const r = await render(src, box, p, cfg); release(r.canvas);
            const folderName = list.length > 1 ? `${p.id}-${p.w}x${p.h}` : '';
            await zip.add((folderName ? folderName + '/' : '') + plan[i].names[p.id], r.blob);
            made++; outBytes += r.blob.size; if (r.over) over++;
            report.push([it.name, plan[i].sku, folderName, plan[i].names[p.id], r.w, r.h, (it.size / 1024).toFixed(1), (r.blob.size / 1024).toFixed(1),
              [r.over ? 'above the size limit' : '', box.trimmed ? 'white border trimmed' : '', box.blank ? 'photo looks blank' : ''].filter(Boolean).join('; ')]);
          }
          inBytes += it.size;
        } catch (e) {
          if (e.user && /WebP|3\.5 GB/.test(e.message)) throw e;
          failed++; report.push([it.name, plan[i].sku, '', '', '', '', (it.size / 1024).toFixed(1), '', 'skipped: ' + (e.user ? e.message : 'could not be processed')]);
        } finally { if (src) release(src); }
        bar.value = i + 1;
        await yieldUI();
      }
      if (cancel) throw userError('Export cancelled. No file was made.');
      if (!made) throw userError('None of the photos could be processed. Add JPG, PNG or WebP files.');
      for (const x of items.filter(x => x.bad)) { failed++; report.push([x.name, '', '', '', '', '', (x.size / 1024).toFixed(1), '', 'skipped: ' + x.bad]); }
      await zip.add('resize-report.csv', csvBlob(report));
      const blob = zip.finish();
      done = { ver: key(), bytes: blob.size };
      const msg = `ZIP ready: ${plural(made, 'file')}, ${fmtBytes(inBytes)} of originals to ${fmtBytes(outBytes)}.${failed ? ` ${failed} skipped, listed in resize-report.csv.` : ''}${over ? ` ${over} above your size limit.` : ''}`;
      say(msg); announce(msg); drawSummary();
      return { files: [{ name: `product-photos-${made}-files.zip`, blob }], zip: 'product-photos' };
    } finally { busy = false; form.inert = false; progress.hidden = true; }
  }
  const exp = exporter(gate, { label: 'Export ZIP', sig: key, build });

  const form = h('div', { class: 'bz-form' }, drop, fileBar,
    panel('Marketplace sizes', marks, custom, h('p', { class: 'help' }, 'Pick one or more. These are common sizes, not rules: check the current image rule of each marketplace for your category.')),
    panel('Framing', mode.el, anchor.el, bg.el, h('div', { class: 'opt lt-field prF-colorrow' }, h('span', { class: 't' }, 'Custom color'), color), trim.el, tol.el, margin.el, noUp.el, sharp.el),
    panel('File names', pattern.el, tokens, h('div', { class: 'bz-2' }, start.el, count.el), tidy.el, csvWrap, namesWrap),
    panel('Output', type.el, quality.el, maxKb.el, shrink.el));
  const side = h('div', { class: 'bz-side', tabindex: '-1' }, h('section', { class: 'card panel bz-preview prF-preview', 'aria-label': 'Preview and export' },
    h('div', { class: 'prF-head' }, h('h2', {}, 'Preview'), flip), summary, h('div', { class: 'prF-action' }, exp, progress, status), sheet, sizes, notes));
  form.insertBefore(jump, fileBar.nextSibling);
  container.replaceChildren(h('div', { class: 'bz-grid prF-grid' }, form, side));
  syncControls(); syncFiles(); preview();
}
