// Chargeback evidence: builds the single PDF (cover and contents, summary, letter, numbered exhibits).
import { report, wrapLines, FONT, pdfLib, toBlob, canvasOf, userError, VENDOR } from './lib.js';
import { ITEMS, PROCESSORS, REASONS, AVS, CVV, THREEDS, exhibits, reasonFacts, niceDate, amountText, summaryText, draftLetter } from './chargeback-evidence-builder-data.js';

export const MAX_PDF_PAGES = 40;
const NAVY = '#1B2342';

let pdfjsP;
export function pdfjs() {
  if (!pdfjsP) pdfjsP = import(VENDOR() + 'pdfjs/pdf.min.mjs').then(m => { m.GlobalWorkerOptions.workerSrc = VENDOR() + 'pdfjs/pdf.worker.min.mjs'; return m; });
  return pdfjsP;
}
export async function openPdf(blob) {
  const lib = await pdfjs();
  return lib.getDocument({ data: new Uint8Array(await blob.arrayBuffer()), cMapUrl: VENDOR() + 'pdfjs/cmaps/', cMapPacked: true, standardFontDataUrl: VENDOR() + 'pdfjs/standard_fonts/', wasmUrl: VENDOR() + 'pdfjs/wasm/', iccUrl: VENDOR() + 'pdfjs/iccs/' }).promise;
}
export async function renderPage(doc, n, width) {
  const page = await doc.getPage(n), base = page.getViewport({ scale: 1 });
  const vp = page.getViewport({ scale: Math.min(width / base.width, 4) });
  const c = canvasOf(vp.width, vp.height), g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
  await page.render({ canvasContext: g, canvas: c, viewport: vp }).promise;
  return c;
}
export async function pdfText(doc) {
  let out = '';
  for (let i = 1; i <= Math.min(doc.numPages, MAX_PDF_PAGES); i++) out += (await (await doc.getPage(i)).getTextContent()).items.map(x => x.str).join(' ') + '\n';
  return out;
}

// text page with a copy of each line kept, so it can be selected and copied from the PDF
function textPage(R, layer, body, size = 27) {
  R.g.font = FONT(size);
  for (const line of wrapLines(R.g, body, R.W - 2 * R.M)) {
    R.need(size * 1.5);
    if (line) { R.draw(line, R.M, R.y + size, size, 400, R.INK); layer.push({ page: R.pages.length - 1, line, x: R.M, y: R.y + size, size }); }
    R.y += line ? size * 1.45 : size * .8;
  }
}
const head = (R, ex) => { R.title(`Exhibit ${ex.n}`, ex.title); };
const label = (list, v) => (list.find(x => x[0] === v) || [])[1] || '';
const rows = list => list.filter(([, v]) => String(v ?? '').trim() !== '');

function textExhibit(R, ex, s) {
  head(R, ex);
  if (ex.key === 'order') {
    R.heading('Order');
    R.pairs(rows([['Order number', s.orderNo], ['Order date', niceDate(s.orderDate)], ['Amount disputed', amountText(s)], ['What was bought', s.items]]));
    R.heading('Customer');
    R.pairs(rows([['Name', s.custName], ['Email', s.custEmail], ['Phone', s.custPhone], ['Billing address', s.billing], ['Shipping address', s.shipping]]));
  } else if (ex.key === 'pay') {
    R.heading('Payment');
    R.pairs(rows([['Method', s.method], ['Card ending', s.last4 && '•••• ' + s.last4], ['Payment date', niceDate(s.payDate)], ['Transaction ID', s.txn], ['Authorisation code', s.authCode]]));
    R.heading('Verification');
    R.pairs(rows([['Address check (AVS)', s.avs && label(AVS, s.avs)], ['Security code (CVV)', s.cvv && label(CVV, s.cvv)], ['3-D Secure', s.threeds && label(THREEDS, s.threeds)], ['IP address', s.ip], ['IP location', s.ipPlace], ['Device or browser', s.device]]));
  } else if (ex.key === 'ship') {
    R.pairs(rows([['Carrier', s.carrier], ['Tracking number', s.tracking], ['Dispatched', niceDate(s.shipped)], ['Delivered', niceDate(s.delivered)], ['Signed by', s.signedBy], ['Delivery address', s.shipping], ['Address match', s.addressMatch && s.shipping ? 'Same as given at checkout' : '']]));
    const events = [[s.orderDate, 'Order placed'], [s.payDate, 'Payment taken'], [s.shipped, 'Order dispatched'], [s.delivered, 'Delivered according to the carrier'], [s.opened, 'Dispute opened'], ...s.events.map(e => [e.date, e.text])]
      .filter(([d, t]) => d && t).sort((a, b) => a[0].localeCompare(b[0]));
    if (events.length) { R.heading('Timeline'); R.table([{ t: 'Date', w: 1 }, { t: 'Event', w: 3.6 }], events.map(([d, t]) => [niceDate(d), t])); }
  } else if (ex.key === 'reason') {
    for (const [k, v] of reasonFacts(s)) { R.heading(k); R.text(v); }
  } else if (ex.key === 'messages') {
    const list = s.messages.filter(m => m.text.trim()).slice().sort((a, b) => (a.date || '').localeCompare(b.date || ''));
    R.table([{ t: 'Date', w: 1 }, { t: 'From', w: .9 }, { t: 'Channel', w: .8 }, { t: 'Message', w: 3.4 }], list.map(m => [niceDate(m.date), m.from === 'us' ? (s.bizName || 'Seller') : 'Customer', m.channel, m.text.slice(0, 1500)]), { size: 23 });
  } else if (ex.key === 'policy') {
    if (s.policyShown.trim()) { R.heading('How the customer saw and accepted it'); R.text(s.policyShown); }
    if (s.refundPolicy.trim()) { R.heading('Refund and return policy'); R.text(s.refundPolicy, { size: 25 }); }
    if (s.cancelTerms.trim()) { R.heading('Cancellation terms'); R.text(s.cancelTerms, { size: 25 }); }
  }
}

// an uploaded image or PDF page: fitted to the page, very tall screenshots continued on further pages
function placeImage(R, ex, src, note) {
  const boxW = R.W - 2 * R.M, k = Math.min(boxW / src.width, 1.8);
  const boxH = R.H - R.M - R.y - 40;
  let fit = Math.min(k, boxH / src.height);
  const slices = fit < k * .6 && src.height / src.width > 2.2 ? Math.min(6, Math.ceil(src.height * k / boxH)) : 1;
  if (slices > 1) fit = k;
  const srcStep = slices > 1 ? Math.ceil(Math.min(boxH / fit, src.height)) : src.height;
  let sy = 0, part = 1;
  while (sy < src.height - 2 && part <= 6) {
    if (part > 1) { R.page(); R.title(`Exhibit ${ex.n}, continued`, ex.title); }
    const sh = Math.min(srcStep, src.height - sy), w = src.width * fit, hh = sh * fit, x = R.M + (boxW - w) / 2;
    R.g.drawImage(src, 0, sy, src.width, sh, x, R.y, w, hh);
    R.g.strokeStyle = R.LINE; R.g.lineWidth = 2; R.g.strokeRect(x, R.y, w, hh);
    if (note) R.draw(note, R.M, R.H - 90, 22, 400, R.MUTED);
    sy += sh; part++;
  }
}

async function attachmentPages(s, ex) {
  const f = ex.file, pages = [];
  const sub = `${ex.title}${f.cat ? '. Evidence type: ' + ITEMS[f.cat].label : ''}`;
  const fresh = () => { const R = report({ paper: s.paper, accent: NAVY }); R.title(`Exhibit ${ex.n}`, sub); return R; };
  if (f.type === 'pdf') {
    const doc = await openPdf(f.blob);
    for (let i = 1; i <= doc.numPages; i++) {
      const R = fresh();
      placeImage(R, ex, await renderPage(doc, i, R.W - 2 * R.M), doc.numPages > 1 ? `${f.name}, page ${i} of ${doc.numPages}` : f.name);
      pages.push(...R.pages);
    }
    await doc.loadingTask.destroy();
  } else {
    let bm; try { bm = await createImageBitmap(f.blob, { imageOrientation: 'from-image' }); } catch (e) { throw userError(`${f.name} could not be opened. Remove it and add a PNG or JPG copy.`); }
    const R = fresh(); placeImage(R, ex, bm, f.name); bm.close(); pages.push(...R.pages);
  }
  return pages;
}

export async function buildPack(s, files) {
  const ex = exhibits(s, files);
  const layer = []; // selectable text, page numbers filled in once the order is known
  const section = fn => { const R = report({ paper: s.paper, accent: NAVY }); const own = []; fn(R, own); return { pages: R.pages, layer: own }; };

  const letter = section((R, own) => { R.title('Response to dispute', s.bizName || ''); textPage(R, own, (s.letterEdited ? s.letter : draftLetter(s, files)) || ''); });
  const summary = section((R, own) => { R.title('Short summary', `Up to ${s.limit.toLocaleString('en-US')} characters. Select the text to paste it into the dispute form.`); textPage(R, own, summaryText(s, files, s.limit), 28); });
  const parts = [];
  for (const e of ex) parts.push({ ex: e, ...(e.file ? { pages: await attachmentPages(s, e), layer: [], photo: true } : section(R => textExhibit(R, e, s))) });

  const reason = REASONS.find(r => r.v === s.reason).t, proc = PROCESSORS.find(p => p.v === s.processor).t;
  const cover = starts => section(R => {
    R.title('Chargeback evidence pack', `${reason}. ${proc}.`);
    R.pairs(rows([['Seller', s.bizName], ['Case ID', s.caseId], ['Transaction ID', s.txn], ['Amount disputed', amountText(s)], ['Customer', s.custName], ['Order', s.orderNo], ['Dispute opened', niceDate(s.opened)], ['Response due', niceDate(s.deadline)]]));
    R.heading('Contents');
    R.table([{ t: 'Exhibit', w: .8 }, { t: 'Title', w: 4 }, { t: 'Page', w: .6, a: 'right' }], [['', 'Response letter', String(starts[0])], ['', 'Short summary', String(starts[1])], ...ex.map((e, i) => [String(e.n), e.title, String(starts[i + 2])])]);
  });
  const body = [letter, summary, ...parts];
  let count = cover(body.map(() => 0)).pages.length, starts, front;
  for (let i = 0; i < 2; i++) {
    let at = count + 1; starts = body.map(b => { const x = at; at += b.pages.length; return x; });
    front = cover(starts); count = front.pages.length;
  }
  const all = [front, ...body];
  const pages = all.flatMap(b => b.pages.map(c => ({ c, photo: b.photo })));
  let offset = 0;
  for (const b of all) { for (const t of b.layer) layer.push({ ...t, page: t.page + offset }); offset += b.pages.length; }

  const foot = [s.caseId && 'Case ' + s.caseId, s.orderNo && 'Order ' + s.orderNo].filter(Boolean).join(', ') || 'Chargeback evidence';
  const { PDFDocument, StandardFonts } = await pdfLib();
  const doc = await PDFDocument.create(), font = await doc.embedFont(StandardFonts.Helvetica);
  const [wPt, hPt] = s.paper === 'a4' ? [595.28, 841.89] : [612, 792];
  for (let i = 0; i < pages.length; i++) {
    const { c, photo } = pages[i], g = c.getContext('2d');
    g.font = FONT(20); g.fillStyle = '#5C647F'; g.textBaseline = 'alphabetic';
    g.textAlign = 'left'; g.fillText(foot, 110, c.height - 48);
    g.textAlign = 'right'; g.fillText(`Page ${i + 1} of ${pages.length}`, c.width - 110, c.height - 48);
    let out = c;
    if (s.compact) { out = canvasOf(c.width * .66, c.height * .66); const o = out.getContext('2d'); o.imageSmoothingQuality = 'high'; o.drawImage(c, 0, 0, out.width, out.height); }
    const jpg = photo || s.compact;
    const bytes = await (await toBlob(out, jpg ? 'image/jpeg' : 'image/png', s.compact ? .72 : .9)).arrayBuffer();
    const img = jpg ? await doc.embedJpg(bytes) : await doc.embedPng(bytes);
    const page = doc.addPage([wPt, hPt]); page.drawImage(img, { x: 0, y: 0, width: wPt, height: hPt });
    const k = wPt / c.width;
    for (const t of layer) if (t.page === i) {
      // the built-in font covers Western text; other characters stay visible in the page image only
      const safe = [...t.line].map(ch => { try { font.encodeText(ch); return ch; } catch (e) { return ' '; } }).join('');
      page.drawText(safe, { x: t.x * k, y: hPt - t.y * k, size: t.size * k * .95, font, opacity: 0 });
    }
  }
  doc.setTitle(`Chargeback evidence ${s.caseId || s.orderNo}`.trim());
  return { blob: new Blob([await doc.save()], { type: 'application/pdf' }), pages: pages.length, cover: front.pages[0], exhibits: ex.length };
}

// the first page only, for the on-screen preview
export function coverPreview(s, files) {
  const ex = exhibits(s, files);
  const R = report({ paper: s.paper, accent: NAVY });
  R.title('Chargeback evidence pack', `${REASONS.find(r => r.v === s.reason).t}. ${PROCESSORS.find(p => p.v === s.processor).t}.`);
  R.pairs(rows([['Seller', s.bizName], ['Case ID', s.caseId], ['Amount disputed', amountText(s)], ['Customer', s.custName], ['Order', s.orderNo], ['Response due', niceDate(s.deadline)]]));
  R.heading('Contents');
  R.table([{ t: 'Exhibit', w: .8 }, { t: 'Title', w: 4.6 }], [['', 'Response letter'], ['', 'Short summary'], ...ex.slice(0, 22).map(e => [String(e.n), e.title])]);
  return R.pages[0];
}
