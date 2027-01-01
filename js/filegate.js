// Pay-per-file paywall for the image, video, audio, subtitle, PDF and QR code tools. Processing stays in the browser and stays open to everyone;
// saving a finished file goes through Wix checkout first (backend route toolCheckout with sku=file, one unit per file).
// Because checkout leaves the page, the finished files are kept in this browser (IndexedDB) and offered again when the
// buyer comes back with ?tp=<token>. Nothing is uploaded: only tool slug, a random batch id and the file count are sent.
import { memberAccess, memberReason, PLANS_URL } from './member.js';
import { h, icon, fmtBytes, saveBlob, announce, emit } from './core.js';

export const PAID_TOOLS = new Set([
  'compress-image', 'resize-image', 'convert-image', 'png-to-jpg', 'jpg-to-png', 'webp-to-jpg', 'jpg-to-webp',
  'crop-image', 'rotate-flip-image', 'image-to-base64', 'remove-image-metadata',
  'video-compressor', 'video-to-mp3', 'mp4-to-gif', 'video-trimmer', 'video-resolution-converter', 'video-thumbnail-extractor',
  'audio-trimmer', 'audio-converter', 'audio-speed-changer', 'audio-volume-booster', 'subtitle-extractor',
  'merge-pdf', 'split-pdf', 'extract-pdf-pages', 'delete-pdf-pages', 'reorder-pdf-pages', 'rotate-pdf', 'jpg-to-pdf', 'pdf-to-jpg', 'compress-pdf', 'add-page-numbers-to-pdf', 'watermark-pdf',
  'qr-code-generator', 'wifi-qr-code-generator', 'vcard-qr-code-generator', 'email-qr-code-generator',
  'invoice-generator', 'packing-slip-generator', 'barcode-generator', 'product-background-remover', 'marketplace-photo-resizer', 'email-signature-generator',
  'shipping-label-converter', 'packaging-box-template-maker', 'amazon-main-image-checker', 'gpsr-label-generator', 'profit-report-generator', 'chargeback-evidence-builder', 'store-migration-converter', 'product-catalog-maker', 'negative-keyword-finder', 'bulk-product-photo-resizer', 'png-to-svg', 'passport-photo-maker', 'signature-generator', 'address-label-maker',
  'business-card-maker', 'collage-maker', 'font-generator', 'word-cloud-generator', 'favicon-generator',
  'calendar-maker', 'photo-to-sketch', 'invitation-maker', 'certificate-maker', 'youtube-thumbnail-maker',
]);
export const isPaidTool = slug => PAID_TOOLS.has(slug);

const SUPPORT = 'support@ecomswiftllc.com';
const LIVE_HOSTS = ['www.ecomswiftllc.com', 'ecomswiftllc.com'];
const TOKEN_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const KEEP_MS = 24 * 3600 * 1000;      // paid files stay downloadable this long; unpaid ones are kept this long too
const ORDERS_KEY = 'es-files:orders';  // [{ token, pid, tool, idx:[file numbers], ts }]
const MAX_UNITS = 500;

const testMode = () => location.hostname === 'localhost' && new URLSearchParams(location.search).get('gate') === 'test';

// ---------------------------------------------------------------- storage
function db() {
  return new Promise((res, rej) => {
    let rq; try { rq = indexedDB.open('es-files', 1); } catch (e) { return rej(e); }
    rq.onupgradeneeded = () => rq.result.createObjectStore('batches', { keyPath: 'pid' });
    rq.onsuccess = () => res(rq.result); rq.onerror = () => rej(rq.error); rq.onblocked = () => rej(new Error('blocked'));
  });
}
async function tx(mode, fn) {
  const d = await db();
  try {
    return await new Promise((res, rej) => {
      const t = d.transaction('batches', mode), rq = fn(t.objectStore('batches'));
      t.oncomplete = () => res(rq && rq.result); t.onabort = t.onerror = () => rej(t.error || new Error('storage'));
    });
  } finally { d.close(); }
}
const putBatch = b => tx('readwrite', s => s.put(b));
const getBatch = pid => tx('readonly', s => s.get(pid));
const allBatches = () => tx('readonly', s => s.getAll());
const delBatch = pid => tx('readwrite', s => s.delete(pid));
const readOrders = () => { try { const v = JSON.parse(localStorage.getItem(ORDERS_KEY) || '[]'); return Array.isArray(v) ? v : []; } catch (e) { return []; } };
const writeOrders = list => { try { localStorage.setItem(ORDERS_KEY, JSON.stringify(list.slice(-30))); return true; } catch (e) { return false; } };

// ---------------------------------------------------------------- server
async function getJson(path) {
  const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 15000);
  try {
    const r = await fetch(location.origin + path, { credentials: 'same-origin', cache: 'no-store', headers: { Accept: 'application/json' }, signal: ctl.signal });
    let body = null; try { body = await r.json(); } catch (e) { /* not JSON */ }
    return { status: r.status, body: body || {} };
  } finally { clearTimeout(timer); }
}
async function newCheckout(tool, pid, units) {
  // One more try after a moment: a slow first answer or a dropped connection should not cost the sale.
  try { return await askCheckout(tool, pid, units); } catch (e) {
    if (e.status >= 400 && e.status < 500) throw e;
    await new Promise(r => setTimeout(r, 1500));
    return askCheckout(tool, pid, units);
  }
}
async function askCheckout(tool, pid, units) {
  const r = await getJson(`/_functions/toolCheckout?sku=file&tool=${encodeURIComponent(tool)}&pid=${pid}&qty=${units}`);
  let url = null; try { url = new URL(String(r.body.url)); } catch (e) { url = null; }
  if (r.status !== 200 || !url || url.protocol !== 'https:' || !LIVE_HOSTS.includes(url.hostname) || !/^\/checkout\/?$/.test(url.pathname) || !TOKEN_RE.test(String(r.body.token))) throw Object.assign(new Error('checkout'), { status: r.status });
  return { url: url.href, token: r.body.token };
}
const checkPaid = async token => (await getJson(`/_functions/toolStatus?tp=${encodeURIComponent(token)}`)).body;

const newId = () => { const a = crypto.getRandomValues(new Uint8Array(12)); return 'f_' + Array.from(a, n => (n % 36).toString(36)).join(''); };

async function zipOf(files) {
  const out = {}, seen = new Set();
  for (const f of files) {
    let n = f.name, k = 1; while (seen.has(n)) n = f.name.replace(/(\.[^.]*)?$/, `-${++k}$1`); seen.add(n);
    out[n] = new Uint8Array(await f.blob.arrayBuffer());
  }
  return new Blob([window.fflate.zipSync(out, { level: 0 })], { type: 'application/zip' });
}

// ---------------------------------------------------------------- the gate
// One gate per mounted tool. box = where the "your files" card and messages are drawn (above the tool).
export function createFileGate(box, tool) {
  const slug = tool.slug || tool.id;
  const note = h('div', { class: 'es-pay-note' });
  const cards = h('div', { class: 'es-pay-cards' });
  box.replaceChildren(note, cards);
  const paidBlobs = new WeakSet(); // results already paid for on this page
  let batch = null, batchKey = null, busy = false;

  function say(kind, text, extra) {
    note.replaceChildren(h('div', { class: 'alert ' + kind, role: kind === 'err' ? 'alert' : 'status' }, icon(kind === 'err' ? 'alert' : 'info'), h('div', { style: 'min-width:0' }, text, extra || null)));
    note.scrollIntoView({ block: 'nearest' });
  }
  const hush = () => note.replaceChildren();

  // Save the files with these numbers from a batch (one file as it is, several as a ZIP).
  async function deliver(files, zipName) {
    if (files.length === 1) return saveBlob(files[0].blob, files[0].name);
    saveBlob(await zipOf(files), (zipName || 'files') + '.zip');
  }

  // all = every finished file of the current result; pick = the numbers the user wants now.
  // bundle = the files are one item in several formats (a QR code as PNG and SVG): one unit unlocks them all.
  async function pay(all, pick, zipName, { bundle = false, single = false } = {}) {
    if (busy) return;
    const wanted = pick.map(i => all[i]);
    if (testMode() || wanted.every(f => paidBlobs.has(f.blob))) return deliver(wanted, zipName);
    if (!LIVE_HOSTS.includes(location.hostname)) return say('err', 'Downloads work on www.ecomswiftllc.com. Open this tool there to save your file.');
    const units = bundle ? 1 : pick.filter(i => !paidBlobs.has(all[i].blob)).length;
    const idx = bundle ? all.map((_, i) => i) : pick;
    if (units > MAX_UNITS) return say('err', `Please download at most ${MAX_UNITS} files at a time.`);
    busy = true;
    // Members save without checkout. The server reads the plan at this moment; a plan with a problem is explained, never charged by surprise.
    if (!single) {
      let m = null; try { m = await memberAccess(); } catch (e) { m = { ok: false, reason: 'network' }; }
      if (m.ok) {
        hush();
        try { wanted.forEach(f => paidBlobs.add(f.blob)); await deliver(wanted, zipName); announce('Your download has started.'); emit('member_download', { tool: slug, count: wanted.length }); } finally { busy = false; }
        return;
      }
      if (m.reason) {
        busy = false;
        return say('err', memberReason(m.reason), h('span', { class: 'es-pay-acts' },
          m.reason === 'network' ? h('button', { type: 'button', class: 'btn btn-primary btn-sm', onclick: () => pay(all, pick, zipName, { bundle }) }, 'Try again') : h('a', { class: 'btn btn-primary btn-sm', href: PLANS_URL, target: '_blank', rel: 'noopener' }, 'See your membership'),
          h('button', { type: 'button', class: 'btn btn-quiet btn-sm', onclick: () => pay(all, pick, zipName, { bundle, single: true }) }, 'Buy this file on its own')));
      }
    }
    say('info', 'Opening checkout…');
    let kept = true;
    try {
      if (batchKey !== all || !batch) { batch = { pid: newId(), tool: slug, zipName, bundle, ts: Date.now(), paid: [], files: all.map(f => ({ name: f.name, blob: f.blob })) }; batchKey = all; }
      try { await putBatch(batch); } catch (e) { kept = false; }
      const { url, token } = await newCheckout(slug, batch.pid, units);
      const order = { token, pid: batch.pid, tool: slug, idx, want: pick, ts: Date.now() };
      if (!writeOrders([...readOrders(), order])) kept = false;
      emit('checkout_start', { tool: slug, count: units });
      if (kept) { location.assign(url); return; }
      payInNewTab(url, token, wanted, idx.map(i => all[i]), zipName);
    } catch (e) {
      say('err', `We could not open checkout. Check your connection and try again, or email ${SUPPORT}.`);
    } finally { busy = false; }
  }

  // Fallback for browsers that cannot keep files (private windows): pay in another tab while this one waits.
  function payInNewTab(url, token, wanted, unlocked, zipName) {
    say('info', 'Your browser cannot keep this file while you leave the page. Pay in a new tab and keep this one open; the download starts here. ',
      h('a', { class: 'btn btn-primary btn-sm', href: url, target: '_blank', rel: 'noopener' }, 'Open checkout in a new tab'));
    const until = Date.now() + 30 * 60 * 1000;
    const poll = async () => {
      if (!box.isConnected || Date.now() > until) return;
      let s = null; try { s = await checkPaid(token); } catch (e) { s = null; }
      if (s && s.paid) { unlocked.forEach(f => paidBlobs.add(f.blob)); await deliver(wanted, zipName); say('info', 'Payment received. Your download has started.'); return; }
      setTimeout(poll, 4000);
    };
    setTimeout(poll, 8000);
  }

  // ---------- coming back ----------
  function card(b) {
    const paid = new Set(b.paid);
    const many = b.files.length > 1;
    const unpaid = b.files.map((_, i) => i).filter(i => !paid.has(i));
    const get = async idx => {
      if (idx.every(i => paid.has(i))) return deliver(idx.map(i => b.files[i]), b.zipName);
      batch = b; const all = b.files; batchKey = all; idx.filter(i => paid.has(i)).forEach(i => paidBlobs.add(all[i].blob));
      pay(all, idx, b.zipName, { bundle: b.bundle });
    };
    const btn = (label, cls, fn) => h('button', { class: cls, type: 'button', onclick: fn }, icon('download', 'sm'), label);
    const paidIdx = [...paid].sort((a, c) => a - c);
    const el = h('section', { class: 'card done es-pay-card' },
      h('h2', {}, paid.size ? 'Payment received. Your files are ready' : 'Your finished files are waiting'),
      h('p', { class: 'muted' }, paid.size ? 'You can download paid files again on this device for 24 hours.' : 'They are kept on this device only.'),
      h('ul', { class: 'outs' }, b.files.slice(0, 60).map((f, i) => h('li', { class: 'out' },
        h('span', { class: 'fn' }, f.name), h('span', { class: 'fm' }, fmtBytes(f.blob.size)),
        many ? btn('Download', 'btn btn-quiet btn-sm', () => get([i])) : null))),
      h('div', { class: 'cta' },
        many && paidIdx.length > 1 ? btn(`Download paid files (${paidIdx.length}, ZIP)`, 'btn btn-primary', () => get(paidIdx)) : null,
        many && unpaid.length > 1 ? btn(b.bundle ? 'Download all formats (ZIP)' : `Download the other ${unpaid.length} files`, paid.size ? 'btn btn-quiet' : 'btn btn-primary', () => get(unpaid)) : null,
        !many ? btn('Download', 'btn btn-primary', () => get([0])) : null,
        h('button', { class: 'btn btn-text', type: 'button', onclick: async () => { el.remove(); try { await delBatch(b.pid); } catch (e) { /* ignore */ } writeOrders(readOrders().filter(o => o.pid !== b.pid)); } }, 'Remove')));
    return el;
  }

  async function comeBack() {
    const url = new URL(location.href);
    const tp = url.searchParams.get('tp');
    if (tp != null) { url.searchParams.delete('tp'); try { history.replaceState(history.state, '', url.pathname + url.search + url.hash); } catch (e) { /* ignore */ } }
    let batches = [];
    try { batches = (await allBatches()) || []; } catch (e) { batches = []; }
    const now = Date.now();
    for (const b of batches.filter(x => now - (x.paidAt || x.ts) > KEEP_MS)) { try { await delBatch(b.pid); } catch (e) { /* ignore */ } }
    batches = batches.filter(x => now - (x.paidAt || x.ts) <= KEEP_MS);
    let orders = readOrders().filter(o => now - o.ts <= KEEP_MS);
    writeOrders(orders);

    // Ask the server about unsettled orders: the one in the address first (retry while payment settles), then any other.
    const token = tp && TOKEN_RE.test(tp) ? tp : null;
    const open = orders.filter(o => o.tool === slug);
    const mine = token ? open.find(o => o.token === token) : null;
    let fresh = null;
    for (const o of mine ? [mine, ...open.filter(x => x !== mine).slice(-2)] : open.slice(-3)) {
      const b = batches.find(x => x.pid === o.pid); if (!b) continue;
      let s = null;
      for (let i = 0; i < (o === mine ? 5 : 1); i++) {
        try { s = await checkPaid(o.token); } catch (e) { s = null; }
        if (s && s.paid) break;
        if (o === mine && i < 4) await new Promise(r => setTimeout(r, 1500));
      }
      if (s && s.paid) {
        b.paid = [...new Set([...b.paid, ...o.idx])]; b.paidAt = now;
        try { await putBatch(b); } catch (e) { /* the card below still works */ }
        writeOrders(readOrders().filter(x => x.token !== o.token));
        if (o === mine) fresh = { b, idx: o.idx, want: o.want || o.idx };
      }
    }

    const show = batches.filter(b => b.tool === slug).sort((a, b) => b.ts - a.ts);
    const list = show.filter(b => b.paid.length).concat(show.filter(b => !b.paid.length).slice(0, 1));
    for (const b of list) { b.files.forEach((f, i) => { if (b.paid.includes(i)) paidBlobs.add(f.blob); }); }
    cards.replaceChildren(...list.map(card));

    if (fresh) {
      announce('Payment received. Your download is starting.'); emit('purchase', { tool: slug, count: fresh.want.length });
      try { await deliver(fresh.want.map(i => fresh.b.files[i]), fresh.b.zipName); } catch (e) { /* the button is on the card */ }
      cards.scrollIntoView({ block: 'nearest' });
    } else if (tp != null) {
      let s = null; if (token) { try { s = await checkPaid(token); } catch (e) { s = null; } }
      if (s && s.paid) say('info', `Payment received. If you paid in a new tab, go back to the tab with your file: the download starts there. Need help? Email ${SUPPORT}.`);
      else say('err', `We could not confirm a payment for this link yet. If you paid, reload this page in a minute or email ${SUPPORT} with your receipt.`);
    }
  }
  comeBack().catch(() => { /* never block the tool */ });
  addEventListener('pageshow', e => { if (e.persisted) { busy = false; hush(); } });

  return { pay, hush, free: blob => paidBlobs.add(blob) };
}

// A small copy of an image result for the result list, so the full paid file is never placed on the page.
export function safeThumb(blob) {
  const img = h('img', { class: 'thumb es-locked', alt: '', draggable: 'false' });
  createImageBitmap(blob).then(bm => {
    const k = Math.min(1, 96 / Math.max(bm.width, bm.height));
    const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(bm.width * k)); c.height = Math.max(1, Math.round(bm.height * k));
    c.getContext('2d').drawImage(bm, 0, 0, c.width, c.height); bm.close();
    img.src = c.toDataURL('image/png');
  }).catch(() => { /* no preview for this format */ });
  return img;
}
