// "Use a link" for every upload box. The visitor's own browser opens the link, so the file goes from that site
// straight to this tab. There is no server in between, which also means a site that blocks other websites cannot be read.
import { h, icon, sniff, announce, fmtBytes } from './core.js';

const MAX_LINKS = 50, MAX_BYTES = 200 * 1024 * 1024, STALL = 25000;
const MIME = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif', bmp: 'image/bmp', svg: 'image/svg+xml', heic: 'image/heic', pdf: 'application/pdf', csv: 'text/csv', tsv: 'text/tab-separated-values', txt: 'text/plain', sql: 'text/plain', json: 'application/json', srt: 'text/plain', vtt: 'text/vtt', mp4: 'video/mp4', webm: 'video/webm', mov: 'video/quicktime', mp3: 'audio/mpeg', wav: 'audio/wav', ogg: 'audio/ogg', m4a: 'audio/mp4', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' };
const EXT = Object.fromEntries(Object.entries(MIME).reverse().map(([e, m]) => [m, e]));
EXT['image/jpeg'] = 'jpg'; EXT['text/plain'] = 'txt'; EXT['audio/x-wav'] = 'wav';
const extOf = n => (/\.([a-z0-9]{2,5})$/i.exec(n) || [])[1]?.toLowerCase() || '';
class LinkError extends Error {}

// Turns share links into the address of the file itself.
export function directUrl(raw) {
  let s = String(raw || '').trim().replace(/^<|>$/g, '');
  if (!s) throw new LinkError('Paste a link first.');
  if (/^(data|blob|file|javascript):/i.test(s) || /^[a-z]:\\/i.test(s)) throw new LinkError('That is not a web link. Paste an address that starts with https://, or choose the file from your device.');
  if (s.startsWith('//')) s = 'https:' + s;
  if (!/^https?:\/\//i.test(s)) s = 'https://' + s;
  let u; try { u = new URL(s); } catch (e) { throw new LinkError('That link is not complete. Copy the whole address and paste it again.'); }
  if (!u.hostname.includes('.')) throw new LinkError('That link is not complete. Copy the whole address and paste it again.');
  u.protocol = 'https:'; u.hash = u.hostname === 'docs.google.com' ? u.hash : '';
  const host = u.hostname.replace(/^www\./, '');
  if (host === 'docs.google.com' && u.pathname.startsWith('/spreadsheets/')) {
    const gid = (/gid=(\d+)/.exec(u.search + u.hash) || [])[1];
    const pub = /\/spreadsheets\/d\/e\/([\w-]+)/.exec(u.pathname), own = /\/spreadsheets\/(?:u\/\d+\/)?d\/([\w-]+)/.exec(u.pathname);
    if (pub) return { url: `https://docs.google.com/spreadsheets/d/e/${pub[1]}/pub?output=csv${gid ? `&single=true&gid=${gid}` : ''}`, name: 'google-sheet.csv', sheet: true };
    if (own) return { url: `https://docs.google.com/spreadsheets/d/${own[1]}/export?format=csv${gid ? `&gid=${gid}` : ''}`, name: 'google-sheet.csv', sheet: true };
  }
  if (host === 'drive.google.com' || host === 'photos.google.com' || host === 'photos.app.goo.gl') throw new LinkError('Google Drive and Google Photos do not let other websites open their files. Download the file, then drop it here.');
  if (host === 'onedrive.live.com' || host === '1drv.ms' || host === 'icloud.com' || host === 'share.icloud.com') throw new LinkError('OneDrive and iCloud links open a page, not the file. Download the file, then drop it here.');
  if (host === 'dropbox.com') { u.hostname = 'dl.dropboxusercontent.com'; u.searchParams.delete('dl'); u.searchParams.set('raw', '1'); }
  if (host === 'github.com') { const m = /^\/([^/]+)\/([^/]+)\/(?:blob|raw)\/(.+)$/.exec(u.pathname); if (m) return named(new URL(`https://raw.githubusercontent.com/${m[1]}/${m[2]}/${m[3]}`)); }
  return named(u);
}
function named(u) {
  let n = u.pathname.split('/').filter(Boolean).pop() || '';
  try { n = decodeURIComponent(n); } catch (e) { /* keep it as it is */ }
  return { url: u.href, name: n.replace(/[\\/:*?"<>|\u0000-\u001f]/g, '-').slice(-120) };
}

const fits = (accept, name, type) => {
  const list = String(accept || '').toLowerCase().split(',').map(x => x.trim()).filter(Boolean);
  if (!list.length) return true;
  const e = '.' + extOf(name), t = type.toLowerCase();
  return list.some(a => (a.startsWith('.') ? a === e : a.endsWith('/*') ? t.startsWith(a.slice(0, -1)) : a === t));
};
const wants = accept => {
  const a = String(accept || '').toLowerCase(), out = [];
  if (/pdf/.test(a)) out.push('a PDF'); if (/image|png|jpe?g/.test(a)) out.push('an image'); if (/csv/.test(a)) out.push('a CSV file');
  if (/video/.test(a)) out.push('a video'); if (/audio/.test(a)) out.push('an audio file');
  return out.length ? out.join(' or ') : 'a different kind of file';
};

export async function fetchLink(raw, { accept = '', signal } = {}) {
  const t = directUrl(raw), ctl = new AbortController();
  let stalled = false, timer; const alive = () => { clearTimeout(timer); timer = setTimeout(() => { stalled = true; ctl.abort(); }, STALL); };
  const stop = () => ctl.abort(); if (signal) { if (signal.aborted) stop(); signal.addEventListener('abort', stop); }
  try {
    alive();
    let r;
    try { r = await fetch(t.url, { mode: 'cors', credentials: 'omit', referrerPolicy: 'no-referrer', signal: ctl.signal }); }
    catch (e) {
      if (ctl.signal.aborted) throw e;
      throw new LinkError(t.sheet ? 'That Google Sheet could not be opened. Set sharing to "Anyone with the link", then try again.' : 'That link could not be opened. The address may be wrong, or the site does not let other websites read its files. Download the file, then drop it here.');
    }
    if (!r.ok) throw new LinkError(r.status === 404 || r.status === 410 ? 'There is no file at that link. Check the address and try again.' : r.status === 401 || r.status === 403 ? 'That file is private or blocked by its site. Download it, then drop it here.' : `The site answered with an error (${r.status}). Try again, or download the file and drop it here.`);
    const big = () => new LinkError(`That file is over ${fmtBytes(MAX_BYTES)}, which is the limit for links.`);
    if (Number(r.headers.get('content-length')) > MAX_BYTES) { ctl.abort(); throw big(); }
    const parts = []; let size = 0;
    if (r.body && r.body.getReader) {
      const rd = r.body.getReader();
      for (;;) { const { done, value } = await rd.read(); if (done) break; alive(); size += value.length; if (size > MAX_BYTES) { ctl.abort(); throw big(); } parts.push(value); }
    } else parts.push(await r.arrayBuffer());
    const blob = new Blob(parts);
    if (!blob.size) throw new LinkError('The file at that link is empty.');
    let type = (r.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
    const kind = await sniff(blob), head = await blob.slice(0, 600).text();
    let ext = extOf(t.name);
    if (kind && MIME[kind]) { type = MIME[kind]; if (MIME[ext] !== type) ext = EXT[type]; }
    else if (/^\s*(<!doctype html|<html[\s>])/i.test(head) || type === 'text/html') throw new LinkError('That link opens a web page, not a file. For a picture, right-click it, choose "Copy image address", and paste that.');
    else if (MIME[ext]) type = MIME[ext];
    else ext = EXT[type] || ext;
    if (!kind && ['', 'txt'].includes(ext) && /\.csv/i.test(accept) && !/\.txt/i.test(accept) && /^(text\/|application\/octet-stream)/.test(type)) { ext = 'csv'; type = MIME.csv; } // plain text where a spreadsheet is expected
    const base = (t.name || 'linked-file').replace(/\.[a-z0-9]{2,5}$/i, '') || 'linked-file';
    const name = ext ? `${base}.${ext}` : base;
    if (!fits(accept, name, type)) throw new LinkError(`That link does not work with this tool. It needs ${wants(accept)}.`);
    return new File([blob], name, { type });
  } catch (e) {
    if (stalled) throw new LinkError('The site took too long to answer. Try again, or download the file and drop it here.');
    throw e;
  } finally { clearTimeout(timer); if (signal) signal.removeEventListener('abort', stop); }
}

// the address carried by a picture or link that is dragged over from another tab
export const draggedLink = e => (e.dataTransfer ? e.dataTransfer.getData('text/uri-list') : '').split(/\r?\n/).find(x => /^https?:/i.test(x)) || '';

let n = 0;
// Adds the option to an upload box. o: { accept, multiple, onFiles(files), drop: element that also takes links dragged from another tab }
export function linkOption({ accept = '', multiple, onFiles, drop, label = 'Use a link' }) {
  const id = 'lk' + (++n), csv = /csv/i.test(accept) && !/image/i.test(accept);
  let ctl = null;
  const box = h(multiple ? 'textarea' : 'input', { id, class: 'lk-in', placeholder: 'https://', spellcheck: 'false', autocomplete: 'off', autocapitalize: 'off', 'aria-describedby': `${id}h ${id}e`, ...(multiple ? { rows: 2 } : { type: 'text', inputmode: 'url' }) });
  const go = h('button', { class: 'lk-go', type: 'button' }, 'Open link');
  const err = h('p', { class: 'lk-e', id: id + 'e', role: 'alert' });
  const form = h('div', { class: 'lk-f', id: id + 'f', hidden: true },
    h('label', { class: 'lk-l', for: id }, multiple ? 'File links, one per line' : 'Link to the file'),
    h('div', { class: 'lk-r' }, box, go),
    h('p', { class: 'lk-h', id: id + 'h' }, csv ? 'A public file link or a shared Google Sheet. Your browser opens it directly.' : 'A public link that opens the file itself. Your browser opens it directly.'), err);
  const tog = h('button', { class: 'lk-t', type: 'button', 'aria-expanded': 'false', 'aria-controls': id + 'f' }, icon('link', 'sm'), label);
  const el = h('div', { class: 'lk' }, tog, form);
  const open = on => { form.hidden = !on; tog.setAttribute('aria-expanded', String(on)); el.classList.toggle('open', on); };
  const fail = m => { err.textContent = m || ''; if (m) box.setAttribute('aria-invalid', 'true'); else box.removeAttribute('aria-invalid'); };
  tog.addEventListener('click', () => { open(form.hidden); if (!form.hidden) box.focus(); });
  async function run() {
    if (ctl) { ctl.abort(); return; }
    let links = box.value.split(multiple ? /\s+/ : /\n/).map(x => x.trim()).filter(Boolean);
    fail('');
    if (!links.length) { fail('Paste a link first.'); box.focus(); return; }
    if (links.length > MAX_LINKS) { fail(`Add up to ${MAX_LINKS} links at a time.`); return; }
    const my = ctl = new AbortController(), files = new Array(links.length), bad = [];
    go.textContent = 'Cancel'; el.classList.add('busy'); announce('Opening the link.');
    let i = 0;
    const worker = async () => { while (i < links.length && !my.signal.aborted) { const k = i++; try { files[k] = await fetchLink(links[k], { accept, signal: my.signal }); } catch (e) { if (!my.signal.aborted) bad.push([k, e instanceof LinkError ? e.message : 'That link could not be opened.']); } } };
    await Promise.all(Array.from({ length: Math.min(3, links.length) }, worker));
    ctl = null; go.textContent = 'Open link'; el.classList.remove('busy');
    if (my.signal.aborted) { announce('Cancelled.'); return; }
    const ok = files.filter(Boolean);
    bad.sort((a, b) => a[0] - b[0]);
    box.value = bad.map(b => links[b[0]]).join('\n');
    if (bad.length) fail(links.length === 1 ? bad[0][1] : `${bad.length} of ${links.length} links did not open and are still in the box. ${bad[0][1]}`);
    else open(false);
    if (ok.length) onFiles(ok);
    else box.focus();
  }
  go.addEventListener('click', run);
  box.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing && (!multiple || e.ctrlKey || e.metaKey)) { e.preventDefault(); if (!ctl) run(); } });
  // a picture or link dragged over from another tab carries an address instead of a file
  if (drop) drop.addEventListener('drop', e => {
    const d = e.dataTransfer; if (!d || d.files.length || ctl) return;
    const u = draggedLink(e); if (!u) return;
    e.preventDefault(); open(true); box.value = u; run();
  });
  return el;
}

// For the small upload buttons (logo, extra spreadsheet): drop on `host`, or use a link. The input's own change handler does the rest.
export function dropAndLink(input, host, label) {
  const give = files => { const dt = new DataTransfer(); (input.multiple ? files : files.slice(0, 1)).forEach(f => dt.items.add(f)); input.files = dt.files; input.dispatchEvent(new Event('change', { bubbles: true })); };
  host.classList.add('lk-host');
  for (const t of ['dragenter', 'dragover']) host.addEventListener(t, e => { e.preventDefault(); host.classList.add('lk-over'); });
  host.addEventListener('dragleave', e => { if (!host.contains(e.relatedTarget)) host.classList.remove('lk-over'); });
  host.addEventListener('drop', e => { e.preventDefault(); host.classList.remove('lk-over'); const f = [...(e.dataTransfer?.files || [])]; if (f.length) { e.stopPropagation(); give(f); } });
  host.append(linkOption({ accept: input.accept, multiple: input.multiple, onFiles: give, drop: host, label: label || 'Drop a file here, or use a link' }));
  return host;
}
