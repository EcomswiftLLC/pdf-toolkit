// Shipping label converter: A4 / Letter label PDFs and images -> 4x6 thermal labels. PDF pages are cropped as vectors (pdf-lib embedPage).
import { h, icon, announce, panel, select, seg, check, range, textarea, field, debounce, store, pdfLib, exporter, userError, fileSafe, canvasOf, fileDrop, tiles } from './lib.js';
import { openRender } from '../../pdfx.js';
import { findLabels, LAYOUTS } from './shipping-label-converter-detect.js';

const MM = 72 / 25.4;
export const SIZES = {
  '4x6': { t: '4 x 6 in', w: 288, h: 432 },
  '4x4': { t: '4 x 4 in', w: 288, h: 288 },
  '100x150': { t: '100 x 150 mm', w: 100 * MM, h: 150 * MM },
  a6: { t: 'A6', w: 105 * MM, h: 148 * MM },
};
const MAX_FILES = 40, MAX_PAGES = 400, DETECT_SIDE = 1600;
// characters the built-in PDF font can write; anything else is drawn as a picture
const WIN_ANSI = /^[\x20-\x7e\xa0-\xff\u20ac\u201a\u0192\u201e\u2026\u2020\u2021\u02c6\u2030\u0160\u2039\u0152\u017d\u2018\u2019\u201c\u201d\u2022\u2013\u2014\u02dc\u2122\u0161\u203a\u0153\u017e\u0178]*$/;
const SKIP_WORDS = /packing\s*(slip|list)|tax invoice|commercial invoice|instructions|how to (use|post|send|return|attach)|return (form|slip)|do not attach/i;
const LABEL_WORDS = /tracking|ship\s*to|deliver\s*to|priority|recipient|consignee/i;
const ORDER = [/\b\d{3}-\d{7}-\d{7}\b/, /\b\d{2}-\d{5}-\d{5}\b/, /order\s*(?:no\.?|number|id|ref\.?|#)?\s*[:#]?\s*#?((?=[A-Z-]*\d)[A-Z0-9][A-Z0-9-]{3,24})/i, /#\d{4,12}\b/];
const orderIn = t => { for (const re of ORDER) { const m = re.exec(t); if (m) return m[1] || m[0]; } return ''; };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const norm = r => ((r % 360) + 360) % 360;

// ------------------------------------------------------------------ sample file (drawn with pdf-lib, fictional data)
export async function samplePdf() {
  const { PDFDocument, StandardFonts, rgb } = await pdfLib();
  const doc = await PDFDocument.create();
  const reg = await doc.embedFont(StandardFonts.Helvetica), bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const K = rgb(0, 0, 0);
  const text = (p, t, x, y, s, f = reg) => p.drawText(t, { x: x * MM, y: y * MM, size: s, font: f, color: K });
  const line = (p, x1, y1, x2, y2, th = 1, dash) => p.drawLine({ start: { x: x1 * MM, y: y1 * MM }, end: { x: x2 * MM, y: y2 * MM }, thickness: th, color: K, dashArray: dash });
  const bars = (p, x, y, w, ht, seed) => {
    let at = 0, v = seed * 2654435761 >>> 0;
    while (at < w) {
      v = (v * 1103515245 + 12345) >>> 0;
      const bw = 0.34 * (1 + (v >>> 16) % 3), gap = 0.34 * (1 + (v >>> 20) % 3);
      p.drawRectangle({ x: (x + at) * MM, y: y * MM, width: Math.min(bw, w - at) * MM, height: ht * MM, color: K });
      at += bw + gap;
    }
  };
  const label = (p, x, y, w, ht, o) => {
    p.drawRectangle({ x: x * MM, y: y * MM, width: w * MM, height: ht * MM, borderColor: K, borderWidth: 1.4 });
    const top = y + ht;
    text(p, o.service, x + 5, top - 11, 17, bold);
    text(p, 'SAMPLE CARRIER', x + 5, top - 17, 8);
    line(p, x, top - 21, x + w, top - 21, 1.2);
    text(p, 'FROM  Northfield Supply Co, 12 Dock Lane, Leeds LS1 4AB', x + 5, top - 26, 7.5);
    text(p, 'SHIP TO', x + 5, top - 34, 8, bold);
    o.to.forEach((t, i) => text(p, t, x + 5, top - 41 - i * 6, 13, i ? reg : bold));
    line(p, x, top - 62, x + w, top - 62, 1.2);
    text(p, 'Order ' + o.order, x + 5, top - 68, 9);
    text(p, 'TRACKING', x + 5, y + 27, 7, bold);
    bars(p, x + 6, y + 9, w - 12, 16, o.seed);
    text(p, 'ZZ ' + (100000000 + o.seed * 7919) + ' SAMPLE', x + 5, y + 3.5, 8);
  };
  const a4 = [595.28, 841.89];
  const p1 = doc.addPage(a4);
  label(p1, 29, 168, 152, 112, { service: 'TRACKED 48', to: ['Jordan Ellis', '7 Marsh Row', 'BRISTOL BS2 0QD'], order: '#10482', seed: 3 });
  line(p1, 4, 148.5, 206, 148.5, 0.7, [5, 4]);
  label(p1, 29, 18, 152, 112, { service: 'TRACKED 24', to: ['Priya Raman', 'Flat 3, 40 Elm Street', 'CARDIFF CF10 1AA'], order: '#10483', seed: 11 });
  const p2 = doc.addPage(a4);
  label(p2, 10, 137, 102, 150, { service: 'NEXT DAY', to: ['Sam Okafor', '88 Harbour View', 'PLYMOUTH PL4 0DW'], order: '#10484', seed: 23 });
  ['Instructions', '1. Cut along the edge of the label.', '2. Tape it flat on the largest side of the parcel.', '3. Do not cover the barcode with tape that reflects.', '4. Keep your proof of posting.'].forEach((t, i) => text(p2, t, 14, 90 - i * 8, i ? 11 : 15, i ? reg : bold));
  const p3 = doc.addPage(a4);
  text(p3, 'PACKING SLIP', 20, 270, 22, bold);
  text(p3, 'Order #10484', 20, 260, 12);
  [['Ceramic pour-over set', '1'], ['Paper filters, 100 pack', '2'], ['Linen tea towel', '1']].forEach(([n, q], i) => { text(p3, n, 20, 240 - i * 10, 12); text(p3, q, 180, 240 - i * 10, 12); line(p3, 20, 236 - i * 10, 190, 236 - i * 10, 0.5); });
  return new File([await doc.save()], 'sample-labels-a4.pdf', { type: 'application/pdf' });
}

export function mountLabels(container, { slug = 'shipping-label-converter', gate } = {}) {
  const s = store.load(slug, { layout: 'auto', size: '4x6', margin: 2, turn: true, skip: true, stamp: 'none', list: '', custom: 'Order {order}' });
  if (!SIZES[s.size]) s.size = '4x6';
  if (!LAYOUTS[s.layout]) s.layout = 'auto';
  const sources = []; // {id,name,kind,bytes,doc,pages:[page]}
  let items = []; // {id,page,box,rot,on,note,order,text,thumb}
  let sel = null, busy = false, seq = 0, ver = 0;

  // ---------- page rendering (only a few bitmaps are kept)
  const cache = new Map();
  async function bitmap(pg) {
    if (cache.has(pg)) { const c = cache.get(pg); cache.delete(pg); cache.set(pg, c); return c; }
    let c;
    if (pg.src.kind === 'img') c = pg.src.image;
    else {
      const page = await pg.src.doc.getPage(pg.n + 1);
      const vp = page.getViewport({ scale: DETECT_SIDE / Math.max(pg.w, pg.h) });
      c = canvasOf(vp.width, vp.height);
      const g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
      await page.render({ canvas: c, canvasContext: g, viewport: vp }).promise;
      page.cleanup();
    }
    cache.set(pg, c);
    while (cache.size > 4) cache.delete(cache.keys().next().value);
    return c;
  }

  // ---------- label rows
  const rotFor = (it) => {
    const size = SIZES[s.size], pg = it.page;
    let r = it.rot;
    if (s.turn && size.w !== size.h) {
      let w = it.box[2] * pg.w, ht = it.box[3] * pg.h;
      if (norm(r) % 180) [w, ht] = [ht, w];
      if (Math.abs(w - ht) > Math.max(w, ht) * 0.04 && (w > ht) !== (size.w > size.h)) r += 90;
    }
    return norm(r);
  };
  // the cropped region turned as it will print, at a small size
  function cropCanvas(bm, it, maxSide) {
    const [x, y, w, ht] = it.box, r = rotFor(it);
    const sw = Math.max(1, w * bm.width), sh = Math.max(1, ht * bm.height), side = r % 180;
    const k = Math.min(1, maxSide / Math.max(sw, sh));
    const c = canvasOf(Math.max(1, (side ? sh : sw) * k), Math.max(1, (side ? sw : sh) * k)), g = c.getContext('2d');
    g.imageSmoothingQuality = 'high'; g.translate(c.width / 2, c.height / 2); g.rotate(r * Math.PI / 180);
    g.drawImage(bm, x * bm.width, y * bm.height, sw, sh, -sw * k / 2, -sh * k / 2, sw * k, sh * k);
    return c;
  }
  const thumb = async it => { it.thumb = cropCanvas(await bitmap(it.page), it, 96); };

  const textIn = (pg, box) => pg.text.filter(t => t.x >= box[0] - 0.02 && t.x <= box[0] + box[2] + 0.02 && t.y >= box[1] - 0.02 && t.y <= box[1] + box[3] + 0.02).map(t => t.s).join(' ');
  function makeItem(pg, found) {
    const inside = textIn(pg, found.box), all = pg.text.map(t => t.s).join(' ');
    let note = '', on = true;
    if (!found.barcode) {
      const wordy = all.split(/\s+/).length > 25;
      note = 'No barcode found, check this one';
      if (s.skip && (SKIP_WORDS.test(inside) || (wordy && !LABEL_WORDS.test(inside)))) { on = false; note = /packing|invoice/i.test(inside) ? 'Skipped: looks like a packing slip or invoice' : 'Skipped: no barcode, looks like instructions'; }
    }
    return { id: ++seq, page: pg, box: found.box, rot: 0, on, note, order: orderIn(inside) || orderIn(all), text: '' };
  }
  async function detect(pg) {
    const bm = await bitmap(pg);
    const found = findLabels(bm, s.layout, pg.src.kind === 'img' || Math.min(pg.w, pg.h) > 450);
    const list = found.map(f => makeItem(pg, f));
    for (const it of list) await thumb(it);
    return list;
  }

  // ---------- add files
  const status = h('p', { class: 'bz-sum', role: 'status' }), errors = h('div', { class: 'alerts' });
  const say = t => { status.textContent = t; };
  const warn = t => { errors.append(h('div', { class: 'alert warn', role: 'alert' }, icon('alert'), h('div', { style: 'min-width:0' }, t))); };
  const totalPages = () => sources.reduce((a, x) => a + x.pages.length, 0);

  async function readSource(file) {
    const head = new TextDecoder('latin1').decode(new Uint8Array(await file.slice(0, 1024).arrayBuffer()));
    const isPdf = head.includes('%PDF-');
    if (file.size > (isPdf ? 80 : 25) * 1048576) throw userError(`is larger than ${isPdf ? 80 : 25} MB. Split it and add the parts.`);
    const src = { id: ++seq, name: file.name, pages: [] };
    if (isPdf) {
      const bytes = new Uint8Array(await file.arrayBuffer());
      let doc;
      try { doc = await openRender(bytes); } catch (e) { throw userError(e.code === 'encrypted' ? 'is password protected. Open it, print it to a new PDF, and add that copy.' : 'could not be read. Download the label again and retry.'); }
      const { PDFDocument } = await pdfLib();
      let lib;
      try { lib = await PDFDocument.load(bytes, { updateMetadata: false, throwOnInvalidObject: false }); } catch (e) { throw userError('is protected or damaged. Open it, print it to a new PDF, and add that copy.'); }
      Object.assign(src, { kind: 'pdf', bytes, doc, lib });
      if (totalPages() + doc.numPages > MAX_PAGES) throw userError(`would take the batch past ${MAX_PAGES} pages. Export this batch first.`);
      for (let n = 0; n < doc.numPages; n++) {
        const page = await doc.getPage(n + 1), vp = page.getViewport({ scale: 1 });
        const tc = await page.getTextContent();
        const text = tc.items.filter(t => t.str && t.str.trim()).map(t => { const [x, y] = vp.convertToViewportPoint(t.transform[4] + (t.width || 0) / 2, t.transform[5]); return { s: t.str, x: x / vp.width, y: y / vp.height }; });
        src.pages.push({ src, n, w: vp.width, h: vp.height, vp, rotate: page.rotate, text });
      }
    } else {
      let bm;
      try { bm = await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch (e) { throw userError('is not a PDF or a JPG, PNG or WebP image.'); }
      const k = Math.min(1, 4000 / Math.max(bm.width, bm.height));
      const image = canvasOf(bm.width * k, bm.height * k), g = image.getContext('2d', { willReadFrequently: true });
      g.fillStyle = '#fff'; g.fillRect(0, 0, image.width, image.height); g.drawImage(bm, 0, 0, image.width, image.height); bm.close();
      Object.assign(src, { kind: 'img', image });
      src.pages.push({ src, n: 0, w: image.width, h: image.height, rotate: 0, text: [] });
    }
    return src;
  }

  const foundText = () => { const n = items.filter(x => x.on).length, out = items.length - n; return `${n} ${n === 1 ? 'label' : 'labels'} ready to print${out ? `, ${out} left out` : ''}.`; };

  async function add(files, sample = false) {
    if (busy) return; busy = true; errors.replaceChildren(); refresh();
    let added = 0;
    for (const f of files) {
      if (sources.length >= MAX_FILES) { warn(`Only ${MAX_FILES} files fit in one batch. Export this batch, then add the rest.`); break; }
      try {
        say(`Reading ${f.name}…`);
        const src = await readSource(f);
        src.sample = sample;
        const list = [];
        for (let i = 0; i < src.pages.length; i++) {
          say(`${f.name}: finding labels on page ${i + 1} of ${src.pages.length}…`);
          list.push(...await detect(src.pages[i]));
          await new Promise(r => setTimeout(r, 0));
        }
        sources.push(src); items.push(...list); added += list.length; ver++;
        if (!list.length) warn(`${f.name}: every page is blank, so there is nothing to crop.`);
        if (!sel && list.length) sel = (list.find(x => x.on) || list[0]).id;
      } catch (e) { warn(`${f.name} ${e.user ? e.message : 'could not be processed. Try saving it as a new PDF.'}`); }
    }
    busy = false;
    say(added ? `${foundText()} Check the crop, then export.` : '');
    if (added) announce(status.textContent);
    refresh();
  }

  async function redetect() {
    if (busy || !sources.length) return;
    busy = true; ver++; refresh();
    const list = [];
    let i = 0;
    for (const src of sources) for (const pg of src.pages) { say(`Finding labels: page ${++i} of ${totalPages()}…`); list.push(...await detect(pg)); await new Promise(r => setTimeout(r, 0)); }
    items = list; sel = (items.find(x => x.on) || items[0] || {}).id || null; busy = false;
    say(foundText()); refresh();
  }

  // ---------- stamp text
  const included = () => items.filter(x => x.on);
  function stampFor(it, i, total) {
    if (s.stamp === 'none') return '';
    const file = it.page.src.name.replace(/\.[^.]+$/, '');
    if (it.text) return it.text;
    if (s.stamp === 'order') return it.order ? 'Order ' + it.order : '';
    if (s.stamp === 'list') return (s.list.split(/\r?\n/).map(x => x.trim())[i] || '');
    if (s.stamp === 'count') return `${i + 1} of ${total}`;
    return s.custom.replace(/\{order\}/g, it.order).replace(/\{file\}/g, file).replace(/\{n\}/g, i + 1).replace(/\{total\}/g, total).trim();
  }

  // ---------- controls
  const drop = fileDrop({ title: 'Drop shipping labels here', hint: 'PDF, JPG, PNG or WebP, many files at once. A4 or Letter, one or several labels per page. Files stay on your device.', accept: '.pdf,application/pdf,image/png,image/jpeg,image/webp', multiple: true, onFiles: f => add(f), button: 'Choose files' });
  const sampleBtn = h('button', { class: 'btn btn-quiet', type: 'button', onclick: async () => {
    if (busy || sources.some(x => x.sample)) return;
    try { await add([await samplePdf()], true); } catch (e) { warn('The sample could not be made. Refresh the page and try again.'); }
  } }, icon('file', 'sm'), 'Load sample data');
  const reset = h('button', { class: 'btn btn-text', type: 'button', onclick: () => { if (busy) return; sources.length = 0; items = []; sel = null; cache.clear(); ver++; errors.replaceChildren(); say(''); refresh(); } }, 'Clear all files');

  const layout = select({ label: 'Label layout on each page', value: s.layout, choices: Object.entries(LAYOUTS).map(([v, o]) => ({ v, t: o.t })), onInput: v => { s.layout = v; save(); redetect(); } });
  const skip = check({ label: 'Leave out packing slips and instruction pages', value: s.skip, onInput: v => { s.skip = v; save(); redetect(); } });
  const turn = check({ label: 'Turn wide labels to fit the roll', value: s.turn, onInput: v => { s.turn = v; save(); rethumb(); } });
  const size = seg({ label: 'Label size', value: s.size, choices: Object.entries(SIZES).map(([v, o]) => ({ v, t: o.t })), onInput: v => { s.size = v; save(); rethumb(); } });
  const margin = range({ label: 'Margin around the label', min: 0, max: 6, step: 0.5, value: s.margin, format: v => v + ' mm', onInput: v => { s.margin = v; save(); drawOutput(); } });
  const stampSel = select({ label: 'Text printed under each label', value: s.stamp, choices: [{ v: 'none', t: 'Nothing' }, { v: 'order', t: 'Order number read from the file' }, { v: 'list', t: 'My list, in print order' }, { v: 'custom', t: 'My own pattern' }, { v: 'count', t: 'Label count (1 of 12)' }], onInput: v => { s.stamp = v; save(); stampUi(); drawOutput(); } });
  const listBox = textarea({ label: 'One line per label, in print order', rows: 4, value: s.list, placeholder: '#10482\n#10483', onInput: v => { s.list = v; save(); drawOutput(); } });
  const custom = field({ label: 'Pattern', value: s.custom, maxlength: 80, help: 'Use {order}, {file}, {n} and {total}.', onInput: v => { s.custom = v; save(); drawOutput(); } });
  const own = field({ label: 'Text for the selected label only', maxlength: 80, help: 'Leave empty to follow the choice above.', onInput: v => { const it = cur(); if (it) { it.text = v.trim(); ver++; drawOutput(); } } });
  const stampUi = () => { listBox.el.hidden = s.stamp !== 'list'; custom.el.hidden = s.stamp !== 'custom'; own.el.hidden = s.stamp === 'none'; };
  const save = () => { store.save(slug, s); ver++; };

  async function rethumb() { for (const it of items) await thumb(it); refresh(); }

  // ---------- crop editor
  const cur = () => items.find(x => x.id === sel);
  const sheet = h('div', { class: 'pra-sheet' });
  const stage = h('div', { class: 'pra-bench' }, sheet);
  const pageNote = h('p', { class: 'pra-pageof' });
  const nums = ['Left', 'Top', 'Width', 'Height'].map((t, i) => field({ label: t, type: 'number', min: 0, step: 1, onInput: () => setFromFields(i) }));
  const unit = pg => (pg.src.kind === 'pdf' ? { w: pg.w / MM, h: pg.h / MM, n: 'mm' } : { w: pg.w, h: pg.h, n: 'px' });
  function setFromFields(i) {
    const it = cur(); if (!it) return;
    const u = unit(it.page), v = nums[i].num(); if (!Number.isFinite(v)) return;
    const f = v / (i % 2 ? u.h : u.w), b = it.box.slice();
    if (i < 2) b[i] = clamp(f, 0, 1 - b[i + 2]); else b[i] = clamp(f, 0.02, 1 - b[i - 2]);
    it.box = b; ver++; placeBoxes(false); changed(it);
  }
  function fillFields(it) {
    const u = unit(it.page);
    nums.forEach((f, i) => { f.set(Math.round(it.box[i] * (i % 2 ? u.h : u.w) * 10) / 10); f.el.querySelector('label').textContent = `${['Left', 'Top', 'Width', 'Height'][i]} (${u.n})`; });
  }
  const changed = debounce(async it => { await thumb(it); drawList(); drawOutput(); }, 120);

  function placeBoxes(fill = true) {
    const it = cur(); if (!it) return;
    for (const el of sheet.querySelectorAll('.pra-box')) {
      const x = items.find(v => v.id === Number(el.dataset.id)); if (!x) continue;
      Object.assign(el.style, { left: x.box[0] * 100 + '%', top: x.box[1] * 100 + '%', width: x.box[2] * 100 + '%', height: x.box[3] * 100 + '%' });
    }
    if (fill) fillFields(it);
  }
  let drawn = 0;
  async function drawEditor() {
    const it = cur(), token = ++drawn;
    editor.hidden = !it;
    if (!it) { sheet.replaceChildren(); return; }
    const bm = await bitmap(it.page);
    if (token !== drawn) return;
    const k = Math.min(1, 900 / Math.max(bm.width, bm.height));
    const view = canvasOf(bm.width * k, bm.height * k); view.getContext('2d').drawImage(bm, 0, 0, view.width, view.height);
    view.setAttribute('role', 'img'); view.setAttribute('aria-label', 'Source page with crop boxes');
    sheet.style.aspectRatio = `${bm.width} / ${bm.height}`;
    sheet.style.maxWidth = Math.round(520 * Math.min(1, bm.width / bm.height)) + 'px';
    const same = items.filter(x => x.page === it.page);
    const boxes = same.map((x, i) => {
      const on = x.id === sel;
      const el = h('div', { class: 'pra-box' + (on ? ' on' : '') + (x.on ? '' : ' off'), 'data-id': x.id, tabindex: '0', role: 'group', 'aria-label': `Crop box ${i + 1}${on ? ', selected. Arrow keys move it, Shift with arrow keys resizes it.' : ''}` },
        h('span', { class: 'pra-tag' }, String(i + 1)),
        on ? ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'].map(d => h('span', { class: 'pra-h pra-' + d, 'data-h': d, 'aria-hidden': 'true' })) : null);
      el.addEventListener('keydown', e => key(e, x));
      el.addEventListener('focus', () => { if (sel !== x.id) select_(x.id, true); });
      return el;
    });
    sheet.replaceChildren(view, ...boxes);
    placeBoxes();
    own.set(it.text);
    const pi = sources.flatMap(x => x.pages);
    pageNote.textContent = `Page ${pi.indexOf(it.page) + 1} of ${pi.length}, ${it.page.src.name}`;
  }
  function key(e, it) {
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!d) return;
    e.preventDefault();
    const st = 0.005, b = it.box.slice();
    if (e.shiftKey) { b[2] = clamp(b[2] + d[0] * st, 0.02, 1 - b[0]); b[3] = clamp(b[3] + d[1] * st, 0.02, 1 - b[1]); }
    else { b[0] = clamp(b[0] + d[0] * st, 0, 1 - b[2]); b[1] = clamp(b[1] + d[1] * st, 0, 1 - b[3]); }
    it.box = b; ver++; placeBoxes(); changed(it);
  }
  sheet.addEventListener('pointerdown', e => {
    const rect = sheet.getBoundingClientRect(), at = ev => [clamp((ev.clientX - rect.left) / rect.width, 0, 1), clamp((ev.clientY - rect.top) / rect.height, 0, 1)];
    const boxEl = e.target.closest('.pra-box'), handle = e.target.dataset?.h;
    let it = boxEl ? items.find(x => x.id === Number(boxEl.dataset.id)) : cur();
    if (!it) return;
    if (!boxEl && e.pointerType === 'touch') return; // a swipe on the page still scrolls
    if (boxEl && it.id !== sel) { select_(it.id); return; }
    e.preventDefault();
    const start = at(e), b0 = it.box.slice();
    let moved = false;
    const move = ev => {
      const p = at(ev), dx = p[0] - start[0], dy = p[1] - start[1];
      if (!moved && Math.hypot(dx * rect.width, dy * rect.height) < 4) return;
      moved = true;
      let [x0, y0, x1, y1] = [b0[0], b0[1], b0[0] + b0[2], b0[1] + b0[3]];
      if (handle) {
        if (handle.includes('w')) x0 = clamp(x0 + dx, 0, x1 - 0.02);
        if (handle.includes('e')) x1 = clamp(x1 + dx, x0 + 0.02, 1);
        if (handle.includes('n')) y0 = clamp(y0 + dy, 0, y1 - 0.02);
        if (handle.includes('s')) y1 = clamp(y1 + dy, y0 + 0.02, 1);
      } else if (boxEl) {
        const w = x1 - x0, ht = y1 - y0; x0 = clamp(x0 + dx, 0, 1 - w); y0 = clamp(y0 + dy, 0, 1 - ht); x1 = x0 + w; y1 = y0 + ht;
      } else { x0 = Math.min(start[0], p[0]); x1 = Math.max(start[0], p[0]); y0 = Math.min(start[1], p[1]); y1 = Math.max(start[1], p[1]); }
      it.box = [x0, y0, Math.max(0.02, x1 - x0), Math.max(0.02, y1 - y0)]; ver++; placeBoxes();
    };
    const up = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up); if (moved) changed(it); };
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
  });
  const select_ = (id, keepFocus) => { sel = id; drawEditor().then(() => { if (keepFocus) sheet.querySelector('.pra-box.on')?.focus({ preventScroll: true }); }); drawList(); drawOutput(); };

  const btn = (t, ic, fn, cls = 'btn btn-quiet btn-sm pra-tool') => h('button', { class: cls, type: 'button', onclick: fn }, ic ? icon(ic, 'sm') : null, t);
  async function applyAll() {
    const it = cur(); if (!it) return;
    const same = items.filter(x => x.page === it.page);
    const others = sources.flatMap(x => x.pages).filter(p => p !== it.page && Math.abs(p.w / p.h - it.page.w / it.page.h) < 0.02);
    if (!others.length) { say('There is no other page of this shape to copy the crop to.'); return; }
    busy = true; refresh();
    let i = 0;
    for (const pg of others) {
      say(`Copying the crop: page ${++i} of ${others.length}…`);
      const old = items.filter(x => x.page === pg);
      const at = old.length ? items.indexOf(old[0]) : items.length;
      // pages that were skipped stay skipped
      const skipped = old.length > 0 && old.every(x => !x.on);
      const next = same.map((src, k) => ({ id: ++seq, page: pg, box: src.box.slice(), rot: src.rot, on: !skipped && src.on, note: skipped ? old[0].note : '', order: orderIn(textIn(pg, src.box)) || old[k]?.order || '', text: old[k]?.text || '' }));
      for (const x of next) await thumb(x);
      items = items.filter(x => x.page !== pg); items.splice(at, 0, ...next);
    }
    busy = false; ver++; say(`Crop copied to ${others.length} more ${others.length === 1 ? 'page' : 'pages'}.`); announce(status.textContent); refresh();
  }
  async function addBox() {
    const it = cur(); if (!it) return;
    const x = { id: ++seq, page: it.page, box: [0.25, 0.25, 0.5, 0.3], rot: 0, on: true, note: '', order: it.order, text: '' };
    await thumb(x); items.splice(items.lastIndexOf(items.filter(v => v.page === it.page).pop()) + 1, 0, x); ver++; sel = x.id; refresh();
  }
  function removeBox() {
    const it = cur(); if (!it) return;
    const i = items.indexOf(it); items.splice(i, 1); ver++; sel = (items[Math.min(i, items.length - 1)] || {}).id || null; refresh();
  }
  const step = d => {
    const pages = sources.flatMap(x => x.pages).filter(p => items.some(v => v.page === p)), it = cur(); if (!it) return;
    const pg = pages[clamp(pages.indexOf(it.page) + d, 0, pages.length - 1)];
    select_(items.find(v => v.page === pg).id);
  };
  const editor = panel('Adjust the crop',
    h('p', { class: 'help' }, 'Drag a box or its handles. With a mouse you can also draw a new area on the page.'),
    stage,
    h('div', { class: 'pra-nav' }, h('button', { class: 'btn btn-quiet pra-ic', type: 'button', 'aria-label': 'Previous page', onclick: () => step(-1) }, icon('left')), pageNote, h('button', { class: 'btn btn-quiet pra-ic', type: 'button', 'aria-label': 'Next page', onclick: () => step(1) }, icon('right'))),
    h('div', { class: 'pra-tools' }, btn('Use this crop on every page', 'copy', applyAll, 'btn btn-primary btn-sm pra-tool'), btn('Add a box', 'extract', addBox), btn('Remove box', 'trash', removeBox), btn('Find again', 'search', async () => {
      const it = cur(); if (!it) return;
      const next = await detect(it.page), at = items.indexOf(items.find(v => v.page === it.page));
      items = items.filter(v => v.page !== it.page); items.splice(at, 0, ...next); ver++; sel = next[0]?.id || (items[0] || {}).id || null; refresh();
    })),
    h('details', { class: 'pra-exact' }, h('summary', {}, 'Type exact crop measurements'), h('div', { class: 'pra-four' }, nums.map(f => f.el))));

  // ---------- print order list
  const list = h('ol', { class: 'pra-list' });
  const listPanel = panel('Print order', h('div', { class: 'pra-bulk' },
    btn('Select all', null, () => { items.forEach(x => { x.on = true; }); ver++; refresh(); }),
    btn('Select none', null, () => { items.forEach(x => { x.on = false; }); ver++; refresh(); }),
    btn('Reverse order', null, () => { items.reverse(); ver++; refresh(); }),
    btn('Sort by order number', null, () => { items.sort((a, b) => (a.order || '\uffff').localeCompare(b.order || '\uffff', undefined, { numeric: true })); ver++; refresh(); })), list);
  let dragId = null;
  const move = (id, to) => {
    const i = items.findIndex(x => x.id === id); if (i < 0 || to < 0 || to >= items.length) return;
    const [x] = items.splice(i, 1); items.splice(to, 0, x); ver++; drawList(); drawOutput();
  };
  function drawList() {
    const top = list.scrollTop, focused = list.getRootNode().activeElement?.getAttribute('data-k');
    list.replaceChildren(...items.map((it, i) => {
      const pn = it.page.src.kind === 'pdf' ? `page ${it.page.n + 1}` : 'image';
      const name = `${it.page.src.name}, ${pn}`;
      const th = canvasOf(it.thumb.width, it.thumb.height); th.getContext('2d').drawImage(it.thumb, 0, 0);
      const box = h('input', { type: 'checkbox', checked: it.on, 'aria-label': `Include label ${i + 1}, ${name}`, 'data-k': 'c' + it.id });
      box.addEventListener('change', () => { it.on = box.checked; ver++; refresh(); });
      const b = (ic, label, fn, k, off) => h('button', { class: 'pra-ic btn btn-quiet', type: 'button', 'aria-label': `${label} label ${i + 1}`, title: label, 'data-k': k + it.id, disabled: off, onclick: fn }, icon(ic, 'sm'));
      const li = h('li', { class: 'pra-row' + (it.id === sel ? ' on' : '') + (it.on ? '' : ' off'), draggable: 'true' },
        h('label', { class: 'pra-ck' }, box),
        h('button', { class: 'pra-th', type: 'button', 'aria-label': `Show label ${i + 1} in the editor`, 'aria-current': it.id === sel ? 'true' : false, 'data-k': 's' + it.id, onclick: () => select_(it.id) }, th),
        h('div', { class: 'pra-meta' }, h('strong', {}, it.order ? 'Order ' + it.order : 'Label ' + (i + 1)), h('span', {}, name), it.note ? h('span', { class: 'pra-note' }, it.note) : null),
        h('div', { class: 'pra-acts' },
          b('up', 'Move up', () => move(it.id, i - 1), 'u', i === 0),
          b('down', 'Move down', () => move(it.id, i + 1), 'd', i === items.length - 1),
          b('rotr', 'Rotate', async () => { it.rot = norm(it.rot + 90); ver++; await thumb(it); drawList(); drawOutput(); }, 'r')));
      li.addEventListener('dragstart', e => { dragId = it.id; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', String(it.id)); });
      li.addEventListener('dragover', e => { if (dragId != null) e.preventDefault(); });
      li.addEventListener('drop', e => { if (dragId == null) return; e.preventDefault(); e.stopPropagation(); move(dragId, i); dragId = null; });
      li.addEventListener('dragend', () => { dragId = null; });
      return li;
    }));
    list.scrollTop = top;
    if (focused) list.querySelector(`[data-k="${focused}"]`)?.focus({ preventScroll: true });
  }

  // ---------- output preview (small on purpose) and summary
  const out = h('div', { class: 'bz-stage pra-roll' });
  const caption = h('p', { class: 'bz-sum' }), sum = h('div', {});
  let drawnOut = 0;
  const drawOutput = debounce(async () => {
    const it = cur(), token = ++drawnOut, size_ = SIZES[s.size];
    if (!it) { out.replaceChildren(h('div', { class: 'bz-holder' }, icon('file'), h('p', {}, 'Your thermal label appears here.'))); caption.textContent = ''; return; }
    const bm = await bitmap(it.page);
    if (token !== drawnOut) return;
    const k = 360 / Math.max(size_.w, size_.h), c = canvasOf(size_.w * k, size_.h * k), g = c.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
    const inc = included(), at = Math.max(0, inc.indexOf(it));
    const text = stampFor(it, at, inc.length), strip = text ? 16 * k : 0, m = s.margin * MM * k;
    const crop = cropCanvas(bm, it, 700), aw = c.width - 2 * m, ah = c.height - 2 * m - strip, f = Math.min(aw / crop.width, ah / crop.height);
    g.imageSmoothingQuality = 'high'; g.drawImage(crop, m + (aw - crop.width * f) / 2, m + (ah - crop.height * f) / 2, crop.width * f, crop.height * f);
    if (text) { g.fillStyle = '#000'; g.textAlign = 'center'; let fs = 9 * k; g.font = `700 ${fs}px Arial, sans-serif`; while (fs > 4 && g.measureText(text).width > aw) g.font = `700 ${--fs}px Arial, sans-serif`; g.fillText(text, c.width / 2, c.height - m - 4 * k); }
    c.className = 'bz-canvas pra-label'; c.setAttribute('role', 'img'); c.setAttribute('aria-label', 'Preview of the selected label at ' + size_.t);
    out.replaceChildren(c);
    caption.textContent = (it.on ? `Label ${at + 1} of ${inc.length}` : 'This one is left out') + `, ${size_.t}`;
  }, 60);

  function drawSummary() {
    const inc = included().length;
    sum.replaceChildren(sources.length ? tiles([
      { label: 'Labels to print', value: inc }, { label: 'Pages read', value: totalPages() }, { label: 'Left out', value: items.length - inc }, { label: 'Files', value: sources.length },
    ]) : h('p', { class: 'help' }, 'Add files or load the sample to see how many labels you get.'));
  }

  const exp = exporter(gate, {
    label: 'Export label PDF', sig: () => JSON.stringify([ver, s]),
    build: async () => {
      if (busy) throw userError('Wait until the files have finished loading.');
      if (!sources.length) throw userError('Add a label file first, or load the sample.');
      const inc = included(); if (!inc.length) throw userError('Every label is left out. Tick at least one in the print order list.');
      const blob = await buildPdf(inc);
      const date = new Date().toISOString().slice(0, 10);
      const base = sources.length === 1 ? fileSafe(sources[0].name.replace(/\.[^.]+$/, '')) || 'labels' : 'labels';
      return { files: [{ name: `${base}-${s.size}-${inc.length}-labels-${date}.pdf`, blob }] };
    },
  });

  async function buildPdf(inc) {
    const { PDFDocument, StandardFonts, degrees, rgb } = await pdfLib();
    const doc = await PDFDocument.create(), font = await doc.embedFont(StandardFonts.HelveticaBold);
    const size_ = SIZES[s.size];
    // one embed call per source file so fonts and images are stored once
    const forms = new Map();
    for (const src of sources) {
      if (src.kind !== 'pdf') continue;
      const mine = inc.filter(x => x.page.src === src && src.lib.getPage(x.page.n).node.Contents());
      if (!mine.length) continue;
      const boxes = mine.map(x => {
        const [bx, by, bw, bh] = x.box, vp = x.page.vp;
        const a = vp.convertToPdfPoint(bx * vp.width, by * vp.height), b = vp.convertToPdfPoint((bx + bw) * vp.width, (by + bh) * vp.height);
        return { left: Math.min(a[0], b[0]), right: Math.max(a[0], b[0]), bottom: Math.min(a[1], b[1]), top: Math.max(a[1], b[1]) };
      });
      const embedded = await doc.embedPages(mine.map(x => src.lib.getPage(x.page.n)), boxes);
      mine.forEach((x, i) => forms.set(x.id, embedded[i]));
    }
    for (let i = 0; i < inc.length; i++) {
      const it = inc[i], page = doc.addPage([size_.w, size_.h]);
      const text = stampFor(it, i, inc.length), strip = text ? 16 : 0, m = s.margin * MM;
      const ax = m, ay = m + strip, aw = size_.w - 2 * m, ah = size_.h - 2 * m - strip;
      let form = forms.get(it.id), img = null, w, ht;
      const rot = norm(rotFor(it) + (it.page.src.kind === 'pdf' ? it.page.rotate : 0));
      if (form) { w = form.width; ht = form.height; }
      else if (it.page.src.kind === 'img') {
        const bm = it.page.src.image, [bx, by, bw, bh] = it.box;
        const c = canvasOf(Math.max(1, bw * bm.width), Math.max(1, bh * bm.height));
        c.getContext('2d').drawImage(bm, bx * bm.width, by * bm.height, bw * bm.width, bh * bm.height, 0, 0, c.width, c.height);
        img = await doc.embedPng(await new Promise(r => c.toBlob(r, 'image/png')).then(b => b.arrayBuffer()));
        w = c.width; ht = c.height;
      }
      if (form || img) {
        const side = rot % 180, k = Math.min(aw / (side ? ht : w), ah / (side ? w : ht));
        const sw = w * k, sh = ht * k, dw = side ? sh : sw, dh = side ? sw : sh;
        const X = ax + (aw - dw) / 2, Y = ay + (ah - dh) / 2;
        // rot is clockwise; pdf-lib turns counter-clockwise around the drawing origin
        const [ox, oy] = rot === 90 ? [X, Y + sw] : rot === 180 ? [X + sw, Y + sh] : rot === 270 ? [X + sh, Y] : [X, Y];
        const opts = { x: ox, y: oy, width: sw, height: sh, rotate: degrees(-rot) };
        if (form) page.drawPage(form, opts); else page.drawImage(img, opts);
      }
      if (text) { if (WIN_ANSI.test(text)) drawStamp(page, text, font, size_, m, rgb(0, 0, 0)); else await imageStamp(doc, page, text, size_, m); }
    }
    doc.setTitle(`Shipping labels ${size_.t}`);
    return new Blob([await doc.save()], { type: 'application/pdf' });
  }
  function drawStamp(page, text, font, size_, m, color) {
    let fs = 9; const max = size_.w - 2 * m - 8;
    while (fs > 4 && font.widthOfTextAtSize(text, fs) > max) fs -= 0.5;
    page.drawText(text, { x: (size_.w - font.widthOfTextAtSize(text, fs)) / 2, y: m + 4, size: fs, font, color });
  }
  // names in other alphabets: draw the line as a picture at print resolution
  async function imageStamp(doc, page, text, size_, m) {
    const k = 300 / 72, c = canvasOf((size_.w - 2 * m) * k, 14 * k), g = c.getContext('2d');
    g.fillStyle = '#000'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 ${9 * k}px "Segoe UI", system-ui, sans-serif`;
    g.fillText(text, c.width / 2, c.height / 2, c.width);
    const img = await doc.embedPng(await new Promise(r => c.toBlob(r, 'image/png')).then(b => b.arrayBuffer()));
    page.drawImage(img, { x: m, y: m + 1, width: size_.w - 2 * m, height: 14 });
  }

  function refresh() {
    drawSummary(); drawList(); drawOutput(); drawEditor();
    editor.hidden = !cur(); listPanel.hidden = !items.length; reset.hidden = !sources.length;
    sampleBtn.disabled = busy;
  }

  container.replaceChildren(h('div', { class: 'bz-grid pra-labels' },
    h('div', { class: 'bz-form' },
      drop, h('div', { class: 'pra-start' }, sampleBtn, reset), status, errors,
      editor, listPanel,
      panel('Find labels', layout.el, skip.el, turn.el),
      panel('Printed label', size.el, margin.el, stampSel.el, custom.el, listBox.el, own.el)),
    h('div', { class: 'bz-side' }, h('section', { class: 'card panel bz-preview', 'aria-label': 'Result' }, h('h2', {}, 'Result'), out, caption, sum, exp,
      h('p', { class: 'help' }, 'Print at actual size (100%) with the paper set to your label size. Carrier rules differ, so check that your carrier accepts a resized label.')))));
  stampUi(); refresh();
}
