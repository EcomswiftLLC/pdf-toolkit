// Chargeback evidence builder: guided checklist, details, files and letter, exported as one PDF.
import { h, icon, announce, store, exporter, userError, field, textarea, select, check, panel, previewOf, debounce, pdfLib, canvasOf, toBlob, CURRENCIES, fileDrop } from './lib.js';
import { PROCESSORS, REASONS, AVS, CVV, THREEDS, LIMITS, ITEMS, NEEDS, REASON_FIELDS, ID_FIELDS, checklist, strength, warnings, daysLeft, niceDate, draftLetter, summaryText, exhibits, scrubCards } from './chargeback-evidence-builder-data.js';
import { buildPack, coverPreview, openPdf, renderPage, pdfText, MAX_PDF_PAGES } from './chargeback-evidence-builder-pack.js';
import { idbGet, idbSet, idbDel } from './profit-report-generator-idb.js';

const BLANK = () => ({
  processor: 'shopify', reason: 'fraud', caseId: '', amount: '', currency: 'USD', opened: '', deadline: '',
  bizName: '', bizEmail: '', bizSite: '', orderNo: '', orderDate: '', items: '', custName: '', custEmail: '', custPhone: '', billing: '', shipping: '',
  method: '', last4: '', payDate: '', txn: '', authCode: '', avs: '', cvv: '', threeds: '', ip: '', ipPlace: '', device: '',
  carrier: '', tracking: '', shipped: '', delivered: '', signedBy: '', addressMatch: false,
  priorOrders: '', usage: '', listing: '', resolution: '', returnStatus: '', otherTxn: '', difference: '', refundDate: '', refundRef: '', noCredit: '', signup: '', cancelRecord: '', notices: '',
  events: [], messages: [{ date: '', from: 'customer', channel: 'Email', text: '' }], refundPolicy: '', cancelTerms: '', policyShown: '',
  letter: '', letterEdited: false, letterRefs: '', limit: 1000, paper: 'letter', compact: false,
});
const CARD_MSG = 'That looks like a full card number, so it was removed. Enter only the last 4 digits.';
const iso = offset => new Date(Date.now() + offset * 864e5).toLocaleDateString('en-CA');

export function mountChargeback(container, { slug, gate }) {
  const s = store.load(slug, BLANK());
  let files = [], version = 0;
  const key = slug + ':files';
  const persistFiles = () => idbSet(key, files);
  const listKey = () => exhibits(s, files).map(e => e.n + e.key).join('|');

  const guard = h('p', { class: 'alert err prc-guard', role: 'alert', hidden: true });
  const warnCard = msg => { guard.textContent = msg; guard.hidden = false; announce(msg); };

  // ---- inputs ----
  const ctl = {}, anchors = {};
  function watch(input, set, { ids = false } = {}) {
    const run = final => {
      let v = input.value;
      if (final || /(\d[ .-]?){15}/.test(v)) { const clean = scrubCards(v, ids); if (clean !== v) { input.value = v = clean; warnCard(CARD_MSG); } }
      // a number still being typed is not saved until it has been checked
      if (final || !/(\d[ .-]?){13}/.test(v)) set(v);
      changed();
    };
    input.addEventListener('input', () => run(false));
    input.addEventListener('change', () => run(true));
  }
  const T = (k, label, o = {}) => { const f = field({ label, value: s[k], ...o }); watch(f.input, v => { s[k] = v; }, { ids: ID_FIELDS.has(k) }); ctl[k] = f; return f.el; };
  const A = (k, label, o = {}) => { const f = textarea({ label, value: s[k], rows: 3, ...o }); watch(f.input, v => { s[k] = v; }, { ids: ID_FIELDS.has(k) }); ctl[k] = f; return f.el; };
  const S = (k, label, choices, onInput) => { const f = select({ label, value: String(s[k]), choices: choices.map(c => (Array.isArray(c) ? { v: c[0], t: c[1] } : c)) }); f.input.addEventListener('change', () => { s[k] = k === 'limit' ? Number(f.get()) : f.get(); if (onInput) onInput(); changed(); }); ctl[k] = f; return f.el; };

  const reasonBox = h('div', { class: 'prc-stack' });
  function drawReason() {
    reasonBox.replaceChildren(...REASON_FIELDS[s.reason].map(([k, label, hint, type]) => (type === 'date' ? T(k, label, { type: 'date' }) : A(k, label, { placeholder: hint, rows: 2 }))));
  }

  // ---- repeating rows ----
  function rowsEditor(k, blank, label, make, addText, cls) {
    const box = h('div', { class: 'prc-stack' });
    const draw = () => box.replaceChildren(...s[k].map((r, n) => h('div', { class: cls, role: 'group', 'aria-label': `${label} ${n + 1}` }, ...make(r),
      h('button', { class: 'iconbtn prc-x', type: 'button', 'aria-label': `Remove ${label.toLowerCase()} ${n + 1}`, onclick: () => { s[k].splice(n, 1); draw(); changed(); } }, icon('trash', 'sm')))),
      h('button', { class: 'btn btn-quiet btn-sm prc-tap', type: 'button', onclick: () => { if (s[k].length >= 60) return; s[k].push(blank()); draw(); box.querySelectorAll('.' + cls)[s[k].length - 1].querySelector('input,textarea').focus(); changed(); } }, addText));
    draw();
    return { box, draw };
  }
  const R = (row, k, f) => { watch(f.input, v => { row[k] = v; }); return f.el; };
  const messages = rowsEditor('messages', () => ({ date: '', from: 'customer', channel: 'Email', text: '' }), 'Message', m => [
    R(m, 'date', field({ label: 'Date', value: m.date, type: 'date' })),
    R(m, 'from', select({ label: 'From', value: m.from, choices: [{ v: 'customer', t: 'Customer' }, { v: 'us', t: 'You' }] })),
    R(m, 'channel', field({ label: 'Channel', value: m.channel })),
    R(m, 'text', textarea({ label: 'What was said', value: m.text, rows: 2, class: 'prc-wide' })),
  ], '+ Add message', 'prc-msg');
  const events = rowsEditor('events', () => ({ date: '', text: '' }), 'Event', e => [
    R(e, 'date', field({ label: 'Date', value: e.date, type: 'date' })),
    R(e, 'text', field({ label: 'What happened', value: e.text, placeholder: 'Customer confirmed the address' })),
  ], '+ Add timeline event', 'prc-event');

  // ---- files ----
  const fileMsg = h('p', { class: 'err-t', role: 'alert' }), fileList = h('div', { class: 'prc-atts' });
  const picker = h('input', { type: 'file', class: 'sr', accept: 'image/png,image/jpeg,image/webp,application/pdf', multiple: true, tabindex: '-1', 'aria-hidden': 'true' });
  let pickCat = '';
  picker.addEventListener('change', () => { const l = [...picker.files]; picker.value = ''; if (l.length) addFiles(l, pickCat); });
  const drop = fileDrop({ title: 'Drop screenshots and PDFs', hint: 'PNG, JPG, WebP or PDF. Cover card numbers and other private details before you add an image.', accept: 'image/png,image/jpeg,image/webp,application/pdf', multiple: true, onFiles: l => addFiles(l, ''), button: 'Choose files' });

  async function addFiles(list, cat) {
    const problems = [];
    for (const file of list) {
      try {
        if (files.length >= 20) throw userError('A pack holds up to 20 files.');
        if (scrubCards(file.name) !== file.name) throw userError('A file name looks like it holds a card number. Rename it and add it again.');
        if (file.size > 25 * 1024 * 1024) throw userError(`${file.name} is larger than 25 MB.`);
        const isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
        if (!isPdf && !/^image\/(png|jpe?g|webp)$/.test(file.type)) throw userError(`${file.name} is not a PNG, JPG, WebP or PDF. Save it in one of those formats.`);
        const att = { id: Math.random().toString(36).slice(2), name: file.name, type: isPdf ? 'pdf' : 'image', blob: file, cat, caption: '', pages: 1, size: file.size };
        if (isPdf) {
          let doc; try { doc = await openPdf(file); } catch (e) { throw userError(`${file.name} could not be opened. If it has a password, save an unlocked copy.`); }
          att.pages = doc.numPages;
          if (files.reduce((a, f) => a + (f.type === 'pdf' ? f.pages : 0), 0) + doc.numPages > MAX_PDF_PAGES) throw userError(`Attached PDFs are limited to ${MAX_PDF_PAGES} pages in total. Add only the pages that matter.`);
          const text = await pdfText(doc);
          if (scrubCards(text) !== text) throw userError(`${file.name} seems to contain a full card number, so it was not added. Redact it first.`);
          att.thumb = (await renderPage(doc, 1, 120)).toDataURL('image/jpeg', .7);
          await doc.loadingTask.destroy();
        } else {
          let bm; try { bm = await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch (e) { throw userError(`${file.name} could not be opened as an image.`); }
          const k = 120 / bm.width, c = canvasOf(120, Math.min(200, bm.height * k)); c.getContext('2d').drawImage(bm, 0, 0, 120, bm.height * k); bm.close();
          att.thumb = c.toDataURL('image/jpeg', .7);
        }
        files.push(att);
      } catch (e) { problems.push(e.user ? e.message : `${file.name} could not be added.`); }
    }
    fileMsg.textContent = problems.join(' ');
    version++; drawFiles(); changed(); persistFiles();
    announce(problems[0] || `${files.length} file${files.length === 1 ? '' : 's'} attached.`);
  }

  const catChoices = () => [{ v: '', t: 'Choose evidence type' }, ...NEEDS[s.reason].map(([id]) => ({ v: id, t: ITEMS[id].label }))];
  function drawFiles() {
    fileList.replaceChildren(...files.map((f, i) => {
      if (f.cat && !NEEDS[s.reason].some(([id]) => id === f.cat)) f.cat = '';
      const cat = select({ label: 'Evidence type', value: f.cat, choices: catChoices() });
      cat.input.addEventListener('change', () => { f.cat = cat.get(); version++; changed(); persistFiles(); });
      const cap = field({ label: 'Caption', value: f.caption, placeholder: 'Carrier page showing delivery' });
      watch(cap.input, v => { f.caption = v; version++; persistFiles(); });
      const move = d => { [files[i], files[i + d]] = [files[i + d], files[i]]; version++; drawFiles(); changed(); persistFiles(); };
      const btn = (name, label, fn, disabled) => h('button', { class: 'iconbtn prc-x', type: 'button', 'aria-label': `${label} ${f.name}`, disabled, onclick: fn }, icon(name, 'sm'));
      return h('div', { class: 'prc-att' },
        h('img', { src: f.thumb, alt: '' }),
        h('div', { class: 'prc-att-n' }, h('strong', {}, f.name), h('span', {}, f.type === 'pdf' ? `PDF, ${f.pages} page${f.pages === 1 ? '' : 's'}` : 'Image')),
        h('div', { class: 'prc-att-b' }, btn('up', 'Move up', () => move(-1), i === 0), btn('down', 'Move down', () => move(1), i === files.length - 1), btn('trash', 'Remove', () => { files.splice(i, 1); version++; drawFiles(); changed(); persistFiles(); announce('File removed.'); })),
        h('div', { class: 'bz-2 prc-att-f' }, cat.el, cap.el));
    }));
  }

  // ---- checklist, strength, deadline ----
  const tally = h('p', { class: 'prc-tally' }), list = h('ul', { class: 'prc-check' }), meter = h('div', { class: 'prc-meter' }), due = h('div', { class: 'prc-due' }), warnBox = h('div', {}), stage = h('div', { class: 'bz-stage prc-stage' });
  const meterSay = h('p', { class: 'sr', role: 'status' });
  const jump = at => { const el = anchors[at]; if (!el) return; el.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' }); const i = el.querySelector('input:not([type=file]),select,textarea,button'); if (i) i.focus({ preventScroll: true }); };
  let said = '';
  function drawState() {
    const items = checklist(s, files), st = strength(items);
    list.replaceChildren(...items.map(it => h('li', { class: it.done ? 'prc-ok' : '' },
      h('span', { class: 'prc-tick' }, it.done ? icon('check', 'sm') : null),
      h('div', {}, h('strong', {}, it.label), it.weight === 3 ? h('em', {}, 'Key') : null, h('p', {}, it.why), h('span', { class: 'sr' }, it.done ? 'Included' : 'Missing')),
      h('div', { class: 'prc-do' },
        it.at !== 'files' ? h('button', { class: 'btn btn-quiet btn-sm', type: 'button', 'aria-label': 'Fill in: ' + it.label, onclick: () => jump(it.at) }, it.done ? 'Edit' : 'Fill in') : null,
        h('button', { class: 'btn btn-quiet btn-sm', type: 'button', 'aria-label': 'Attach a file for: ' + it.label, onclick: () => { pickCat = it.id; picker.click(); } }, it.files ? `Attach (${it.files})` : 'Attach')))));
    tally.textContent = `${items.filter(i => i.done).length} of ${items.length} items in your pack, ${st.pct}% complete.`;
    meter.replaceChildren(
      h('p', { class: 'ans-l' }, 'Evidence completeness'), h('p', { class: 'prc-score' }, h('b', {}, st.pct + '%'), h('span', {}, st.label)),
      h('div', { class: 'prc-bar', role: 'meter', 'aria-label': 'Evidence completeness', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(st.pct) }, h('i', { style: `width:${st.pct}%` })),
      h('p', { class: 'prc-small muted' }, st.keyMissing.length ? 'Key items still missing: ' + st.keyMissing.map(i => i.label.toLowerCase()).join(', ') + '.' : 'All key items are in.'),
      h('p', { class: 'prc-small muted' }, 'This measures what is in the pack. It does not predict or decide the outcome; the card issuer and processor do that.'));
    const text = `${st.pct}% complete`; if (text !== said) { said = text; meterSay.textContent = text; }
    const d = daysLeft(s.deadline);
    due.className = 'prc-due' + (d != null && d <= 3 ? ' urgent' : '');
    due.replaceChildren(...(d == null
      ? [h('p', {}, 'Add the response deadline from your dispute notice to see the days left.')]
      : [h('b', {}, String(Math.abs(d))), h('p', {}, d < 0 ? `day${d === -1 ? '' : 's'} past the deadline of ${niceDate(s.deadline)}. Check with your processor whether it still accepts a response.` : d === 0 ? `days left. Due today, ${niceDate(s.deadline)}.` : `day${d === 1 ? '' : 's'} left to respond, by ${niceDate(s.deadline)}. Check the exact time with your processor.`)]));
    const w = warnings(s, files);
    warnBox.replaceChildren(...(w.length ? [h('div', { class: 'alert warn' }, h('ul', {}, w.map(x => h('li', {}, x))))] : []));
  }

  // ---- letter and summary ----
  const letter = textarea({ label: 'Rebuttal letter', value: '', rows: 18 });
  const letterNote = h('p', { class: 'prc-small muted', role: 'status' });
  watch(letter.input, v => { s.letter = v; s.letterEdited = true; });
  letter.input.addEventListener('input', () => { s.letterEdited = true; s.letterRefs = s.letterRefs || listKey(); });
  const redraft = h('button', { class: 'btn btn-quiet btn-sm prc-tap', type: 'button', onclick: () => { s.letterEdited = false; s.letterRefs = ''; changed(); announce('Letter drafted again from your details.'); } }, 'Draft again from my details');
  const sumBox = h('p', { class: 'prc-sum' }), sumCount = h('p', { class: 'prc-small muted' });
  function drawLetter() {
    if (!s.letterEdited) { s.letter = draftLetter(s, files); s.letterRefs = listKey(); letter.set(s.letter); }
    else if (letter.get() !== s.letter && letter.input !== container.getRootNode().activeElement) letter.set(s.letter);
    redraft.hidden = !s.letterEdited;
    letterNote.textContent = !s.letterEdited ? 'Drafted from your details and updated as you type. Edit it freely.' : s.letterRefs !== listKey() ? 'You edited this letter and the exhibits have changed since. Check the exhibit numbers, or draft again.' : 'Your edited letter will be used.';
    const text = summaryText(s, files, s.limit);
    sumBox.textContent = text.length > 180 ? text.slice(0, 180).replace(/\s\S*$/, '') + ' …' : text;
    sumCount.textContent = `${text.length.toLocaleString('en-US')} of ${s.limit.toLocaleString('en-US')} characters. The full text is in the PDF, ready to select and copy.`;
  }
  const preview = debounce(() => {
    const c = previewOf(coverPreview(s, files), 700);
    c.setAttribute('aria-label', 'Reduced preview of the cover and contents page'); stage.replaceChildren(c);
  }, 400);
  const redraw = debounce(() => { store.save(slug, s); drawState(); drawLetter(); preview(); }, 120);
  const changed = () => redraw();

  const last4 = field({ label: 'Card last 4 digits', value: s.last4, inputmode: 'numeric' });
  last4.input.addEventListener('input', () => { const d = last4.get().replace(/\D/g, ''); if (d.length > 4) warnCard('Only the last 4 digits belong here. The rest was removed.'); last4.set(d.slice(-4)); s.last4 = last4.get(); changed(); });
  ctl.last4 = last4;
  const match = check({ label: 'Delivery address is the one the customer gave at checkout', value: s.addressMatch, onInput: v => { s.addressMatch = v; changed(); } });
  const compact = check({ label: 'Smaller file', value: s.compact, help: 'Use this if your processor rejects the file for size. Check its current upload limit.', onInput: v => { s.compact = v; changed(); } });

  const sizeNote = h('p', { class: 'prc-small muted', role: 'status' });
  const exp = exporter(gate, {
    label: 'Export evidence pack',
    sig: () => JSON.stringify([s, version, files.map(f => [f.id, f.size, f.cat, f.caption])]),
    build: async () => {
      if (!s.orderNo.trim() && !s.txn.trim()) throw userError('Enter an order number or transaction ID before you export.');
      if (!s.bizName.trim()) throw userError('Enter your business name before you export.');
      for (const v of Object.values(s)) if (typeof v === 'string' && scrubCards(v, true) !== v) throw userError('A field looks like it holds a full card number. Remove it, then export.');
      if (scrubCards(s.letter) !== s.letter) throw userError('The letter looks like it holds a full card number. Remove it, then export.');
      const pack = await buildPack(s, files);
      sizeNote.textContent = `Pack ready: ${pack.pages} pages, ${(pack.blob.size / 1048576).toFixed(1)} MB.`;
      const name = String(s.caseId || s.orderNo || s.txn).replace(/[^\p{L}\p{N}_-]+/gu, '-').replace(/^-+|-+$/g, '').slice(0, 40);
      return { files: [{ name: `evidence-pack-${name || 'dispute'}.pdf`, blob: pack.blob }] };
    },
  });

  const reload = () => { container.replaceChildren(); mountChargeback(container, { slug, gate }); };
  const clear = h('button', { class: 'btn btn-text', type: 'button', onclick: async () => { if (!confirm('Remove every field and file for this dispute from this device?')) return; try { localStorage.removeItem('es-biz:' + slug); } catch (e) { /* ignore */ } await idbDel(key); reload(); } }, 'Clear everything');
  const sample = h('button', { class: 'btn btn-quiet', type: 'button', onclick: loadSample }, 'Load sample data');

  async function loadSample() {
    Object.assign(s, BLANK(), {
      reason: 'notreceived', processor: 'shopify', caseId: 'CB-48213', amount: '89.00', opened: iso(-4), deadline: iso(6),
      bizName: 'Sample Home Goods', bizSite: 'samplehomegoods.example', orderNo: '#1042', orderDate: iso(-24), items: '1 x Walnut serving board\n1 x Linen apron',
      custName: 'Alex Morgan', billing: '14 Example Street, Springfield 00000', shipping: '14 Example Street, Springfield 00000',
      method: 'Visa', last4: '4242', payDate: iso(-24), txn: 'ch_sample_7731', avs: 'full', cvv: 'match', ip: '203.0.113.24', ipPlace: 'Springfield',
      carrier: 'UPS', tracking: '1Z999AA10123456784', shipped: iso(-23), delivered: iso(-20), signedBy: 'A. Morgan', addressMatch: true,
      usage: 'The customer asked how to oil the board two days after delivery.',
      messages: [{ date: iso(-18), from: 'customer', channel: 'Email', text: 'The board arrived, thank you. How should I oil it?' }, { date: iso(-18), from: 'us', channel: 'Email', text: 'Glad it arrived. Use food safe mineral oil once a month.' }],
      refundPolicy: 'Unused items can be returned within 30 days of delivery for a full refund. Contact us first for a return label.', policyShown: 'Linked above the pay button, with a required checkbox at checkout',
    });
    files = [];
    const shot = (title, lines) => {
      const c = canvasOf(1000, 640), g = c.getContext('2d');
      g.fillStyle = '#fff'; g.fillRect(0, 0, 1000, 640); g.fillStyle = '#1B2342'; g.fillRect(0, 0, 1000, 92);
      g.fillStyle = '#fff'; g.font = '700 34px system-ui'; g.fillText(title, 40, 58);
      lines.forEach((l, i) => { g.fillStyle = i ? '#3A415C' : '#0F766E'; g.font = `${i ? 400 : 700} ${i ? 28 : 44}px system-ui`; g.fillText(l, 40, 180 + i * 66); });
      return c;
    };
    const png = async (name, c) => new File([await toBlob(c)], name, { type: 'image/png' });
    await addFiles([await png('carrier-delivered.png', shot('Sample carrier tracking page', ['Delivered', 'Tracking 1Z999AA10123456784', `Delivered on ${niceDate(s.delivered)}`, 'Left with: A. Morgan (signature)', 'Springfield 00000']))], 'signature');
    const { PDFDocument, StandardFonts } = await pdfLib();
    const doc = await PDFDocument.create(), font = await doc.embedFont(StandardFonts.Helvetica), bold = await doc.embedFont(StandardFonts.HelveticaBold), p = doc.addPage([612, 792]);
    p.drawText('Order confirmation (sample)', { x: 56, y: 710, size: 22, font: bold });
    ['Order #1042', 'Walnut serving board   59.00', 'Linen apron            30.00', 'Total                  89.00 USD', 'Ship to: Alex Morgan, 14 Example Street, Springfield'].forEach((l, i) => p.drawText(l, { x: 56, y: 660 - i * 30, size: 13, font }));
    await addFiles([new File([await doc.save()], 'order-confirmation.pdf', { type: 'application/pdf' })], 'receipt');
    files[0].caption = 'Carrier page showing delivery and signature'; files[1].caption = 'Order confirmation sent to the customer';
    await persistFiles(); store.save(slug, s);
    sync(); announce('Sample data loaded.');
  }

  function sync() {
    for (const [k, f] of Object.entries(ctl)) f.set(String(s[k] ?? ''));
    match.set(s.addressMatch); compact.set(s.compact);
    drawReason(); messages.draw(); events.draw(); drawFiles(); changed();
  }

  const P = (id, title, ...kids) => { const el = panel(title, ...kids); anchors[id] = el; return el; };
  const two = (...k) => h('div', { class: 'bz-2' }, ...k), three = (...k) => h('div', { class: 'bz-3' }, ...k);
  drawReason();

  container.replaceChildren(h('div', { class: 'bz-grid prc prc-cb' },
    h('div', { class: 'bz-form' },
      P('dispute', 'The dispute',
        h('div', { class: 'prc-row' }, sample),
        two(S('processor', 'Processor', PROCESSORS), S('reason', 'Dispute reason', REASONS, () => { drawReason(); drawFiles(); version++; })),
        three(T('amount', 'Amount disputed', { inputmode: 'decimal' }), S('currency', 'Currency', CURRENCIES.map(c => [c, c])), T('caseId', 'Case or dispute ID')),
        two(T('opened', 'Date opened', { type: 'date' }), T('deadline', 'Response deadline', { type: 'date' }))),
      P('checklist', 'Evidence that matters for this reason', picker, tally, list),
      P('order', 'Order and customer',
        two(T('orderNo', 'Order number'), T('orderDate', 'Order date', { type: 'date' })), A('items', 'What was bought', { rows: 2 }),
        two(T('custName', 'Customer name'), T('custEmail', 'Customer email', { type: 'email' })), T('custPhone', 'Customer phone'),
        two(A('billing', 'Billing address', { rows: 2 }), A('shipping', 'Shipping address', { rows: 2 }))),
      P('pay', 'Payment and verification',
        h('p', { class: 'prc-small muted' }, 'Never enter a full card number or security code.'),
        three(T('method', 'Card brand or method'), last4.el, T('payDate', 'Payment date', { type: 'date' })),
        two(T('txn', 'Transaction ID'), T('authCode', 'Authorisation code')),
        S('avs', 'Address check (AVS)', AVS),
        two(S('cvv', 'Security code (CVV)', CVV), S('threeds', '3-D Secure', THREEDS)),
        three(T('ip', 'Customer IP address'), T('ipPlace', 'IP location'), T('device', 'Device or browser'))),
      P('ship', 'Delivery and timeline',
        two(T('carrier', 'Carrier'), T('tracking', 'Tracking number')),
        three(T('shipped', 'Dispatched', { type: 'date' }), T('delivered', 'Delivered', { type: 'date' }), T('signedBy', 'Signed by')),
        match.el, events.box),
      P('reason', 'Facts for this reason', reasonBox),
      P('messages', 'Message log', messages.box),
      P('policy', 'Policies', A('refundPolicy', 'Refund and return policy', { rows: 4 }), A('cancelTerms', 'Cancellation terms', { rows: 2 }), T('policyShown', 'Where the customer saw and accepted it')),
      P('files', 'Screenshots and PDFs', drop, fileMsg, fileList),
      P('business', 'Your business', two(T('bizName', 'Business name'), T('bizEmail', 'Contact email')), T('bizSite', 'Website')),
      P('letter', 'Letter and summary', letter.el, letterNote, redraft, S('limit', 'Summary length limit', LIMITS.map(n => [String(n), n.toLocaleString('en-US') + ' characters'])), h('p', { class: 'prc-small muted' }, 'Limits differ by processor and form. Use the one your dispute page shows.'), sumBox, sumCount),
      h('div', {}, clear)),
    h('div', { class: 'bz-side' }, h('section', { class: 'card panel bz-preview', 'aria-label': 'Your evidence pack' },
      h('h2', {}, 'Your pack'), meterSay, meter, due, guard, warnBox, stage,
      S('paper', 'Paper', [['letter', 'US Letter'], ['a4', 'A4']]), compact.el, exp, sizeNote))));

  drawFiles(); drawState(); drawLetter(); preview();
  idbGet(key).then(saved => { if (saved && saved.length && !files.length) { files = saved; version++; drawFiles(); changed(); } });
  if (document.fonts) document.fonts.load('700 32px "Schibsted Grotesk"').then(preview, preview);
}
