// Hash Generator: text and files, HMAC, comparison and checksum files. The engine is hash-generator-core.js.
import { h, root, bench, card, textIn, engine, settings, btn, seg, check, select, field, debounce, plural, secretNote, fmtBytes, status, pane, opener, copyBtn, copyOf, saveBtn, icon, announce, link, PROGRESS } from './shared-ui.js';
import { hashCore, hex, b64, readExpected } from './hash-generator-core.js';
import { base64Core } from './base64-encoder-decoder-core.js';

const ALGS = [['md5', 'MD5', 'MD5SUMS'], ['sha1', 'SHA-1', 'SHA1SUMS'], ['sha256', 'SHA-256', 'SHA256SUMS'], ['sha384', 'SHA-384', 'SHA384SUMS'], ['sha512', 'SHA-512', 'SHA512SUMS'], ['sha3-256', 'SHA3-256', 'SHA3-256SUMS'], ['crc32', 'CRC32', 'CRC32SUMS']], NAME = Object.fromEntries(ALGS);
const SAMPLE = 'The quick brown fox jumps over the lazy dog';
export function mountHash(container, { slug }) {
  const set = settings(slug, { src: 'text', algs: ['md5', 'sha1', 'sha256', 'sha512'], fmt: 'hex', keyFmt: 'text', crlf: false, sum: 'sha256' }), eng = engine([hashCore]);
  let useKey = false, files = [], textRes = null, running = null, ver = 0;
  const asText = b => (set.fmt === 'b64' ? b64(b) : set.fmt === 'HEX' ? hex(b).toUpperCase() : hex(b)), isText = () => set.src === 'text';
  const algs = () => ALGS.map(a => a[0]).filter(a => set.algs.includes(a) && !(useKey && a === 'crc32'));
  // key
  const keyIn = field({ label: 'Secret key', spellcheck: false, onInput: debounce(() => changed(), 200) }), keyFmt = select({ label: 'Key is written as', value: set.keyFmt, choices: [{ v: 'text', t: 'Text' }, { v: 'hex', t: 'Hexadecimal' }, { v: 'base64', t: 'Base64' }], onInput: v => { set.save({ keyFmt: v }); changed(); } }); keyIn.input.classList.add('mono');
  const keyBox = h('div', { class: 'dv-keybox', hidden: true }, keyIn.el, keyFmt.el, h('p', { class: 'dv-help' }, 'The key is never saved. HMAC proves that a message came from someone who has the key.'));
  function key() { // Uint8Array | null (off) | false (not usable yet)
    if (!useKey) return null; const t = keyIn.get(); keyIn.error(''); if (!t) { keyIn.error('Enter a key.'); return false; } if (set.keyFmt === 'text') return new TextEncoder().encode(t);
    if (set.keyFmt === 'hex') { const c = t.replace(/[\s:]/g, ''); if (!/^([0-9a-f]{2})+$/i.test(c)) { keyIn.error('Use pairs of 0 to 9 and a to f.'); return false; } return Uint8Array.from(c.match(/../g), x => parseInt(x, 16)); }
    const r = base64Core().decode(t); if (!r.ok) { keyIn.error(r.msg); return false; } return r.bytes;
  }
  // text
  const input = textIn({ title: 'Text', wrap: true, maxMb: 40, sample: SAMPLE, placeholder: 'Type or paste text', onChange: () => soon(), onFile: f => { setSrc('files'); add([f]); return true; } });
  // files
  const list = h('ul', { class: 'dv-files' }), fst = status(), op = opener({ multiple: true, label: 'Choose files', onFiles: f => add(f) });
  const fpane = pane({ title: 'Files', actions: [op.btn, btn('Clear', () => { stop(); files = []; paintFiles(); paint(); }, null, 'dv-b dv-flat')], body: [h('div', { class: 'dv-dropz' }, icon('upload'), h('p', {}, 'Drop files here. Any type and any size.'), h('p', { class: 'dv-help' }, 'Large files are read in pieces, so they do not fill the memory.')), list], foot: [fst.el, op.link], cls: 'dv-in' });
  { let n = 0; fpane.addEventListener('dragenter', e => { e.preventDefault(); n++; fpane.classList.add('over'); }); fpane.addEventListener('dragover', e => e.preventDefault()); fpane.addEventListener('dragleave', () => { if (--n <= 0) { n = 0; fpane.classList.remove('over'); } }); fpane.addEventListener('drop', e => { n = 0; fpane.classList.remove('over'); const f = [...(e.dataTransfer?.files || [])]; if (f.length) { e.preventDefault(); e.stopPropagation(); add(f); } }); }
  // results
  const res = h('div', { class: 'dv-hashes' }), rst = status(), sumSel = select({ label: 'Checksum file', value: set.sum, choices: ALGS.map(a => ({ v: a[0], t: a[1] })), onInput: v => set.save({ sum: v }) });
  const sumText = () => { const a = sumSel.get(); return files.filter(f => f.res[a]).map(f => { const n = f.file.name, esc = /[\\\n\r]/.test(n); return `${esc ? '\\' : ''}${hex(f.res[a])}  ${esc ? n.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/\r/g, '\\r') : n}\n`; }).join(''); };
  const sumBar = h('div', { class: 'dv-sum', hidden: true }, sumSel.el, saveBtn(sumText, () => ALGS.find(a => a[0] === sumSel.get())[2] + '.txt', 'Download')), rpane = pane({ title: 'Hashes', actions: [copyBtn(() => allText(), 'Copy all')], body: [res, sumBar], foot: rst.el, cls: 'dv-res' });
  const allText = () => (isText() ? algs().filter(a => textRes && textRes[a]).map(a => `${NAME[a]}: ${asText(textRes[a])}`).join('\n') : files.map(f => f.file.name + '\n' + algs().filter(a => f.res[a]).map(a => `${NAME[a]}: ${asText(f.res[a])}`).join('\n')).join('\n\n'));
  const rowsOf = r => algs().map(a => h('div', { class: 'dv-hash' }, h('span', { class: 'dv-hn' }, (useKey ? 'HMAC ' : '') + NAME[a]), h('code', {}, r && r[a] ? asText(r[a]) : '\u2026'), copyOf(() => (r && r[a] ? asText(r[a]) : ''), NAME[a])));
  // compare
  const cmpIn = textIn({ title: 'Expected checksum', wrap: true, short: true, rows: 3, placeholder: 'Paste the checksum from the download page, or open its SHA256SUMS file', onChange: () => compare(), maxMb: 2 }), cmp = h('div', { class: 'dv-cmp', role: 'status' });
  function compare() {
    const t = cmpIn.get(); cmpIn.status.set('info', 'The type is recognized by itself.'); cmp.replaceChildren(); if (!t.trim()) { cmp.append(h('p', { class: 'dv-help' }, 'Nothing to compare yet.')); return; }
    const want = readExpected(t), bad = want.filter(x => x.bad), good = want.filter(x => x.hash); if (!good.length) { cmpIn.status.set('err', 'This does not look like a checksum. It should be a run of letters and digits, such as 9e107d9d...'); return; }
    if (bad.length) cmpIn.status.set('warn', `${plural(bad.length, 'line')} could not be read.`); const BYTES = { crc32: 4, md5: 16, sha1: 20, sha256: 32, 'sha3-256': 32, sha384: 48, sha512: 64 };
    const src = isText() ? [{ name: 'Text', res: textRes || {} }] : files.map(f => ({ name: f.file.name, res: f.res })), out = [];
    for (const s of src) { const base = s.name.split(/[\\/]/).pop(), mine = good.filter(g => g.name && g.name.split(/[\\/]/).pop() === base), use = mine.length ? mine : good.filter(g => !g.name || src.length === 1 && good.length === 1); if (!use.length) { out.push(['info', s.name, 'is not in the list you pasted.']); continue; }
      let hit = null; const fit = []; for (const g of use) for (const a of Object.keys(BYTES)) { if (BYTES[a] * 2 === g.hash.length) { if (!fit.includes(a)) fit.push(a); if (s.res[a] && hex(s.res[a]) === g.hash) hit = a; } } if (hit) out.push(['ok', s.name, `matches (${NAME[hit]}).`]); else { const miss = fit.filter(a => !s.res[a]); out.push(!fit.length ? ['warn', s.name, `No hash here has ${use[0].hash.length} characters.`] : miss.length === fit.length ? ['info', s.name, `Turn on ${miss.map(a => NAME[a]).join(' or ')} to compare.`, miss] : ['err', s.name, `does not match. The ${isText() ? 'text' : 'file'} is different, damaged or of another version.`]); } }
    if (!src.length) out.push(['info', 'No files yet.', '']); const bads = out.filter(o => o[0] === 'err').length;
    cmp.append(h('ul', { class: 'dv-verdicts' }, out.map(([k, n, m, miss]) => h('li', { 'data-kind': k }, icon(k === 'ok' ? 'check' : k === 'err' ? 'x' : 'info', 'sm'), h('span', {}, h('strong', {}, n), ' ', m), miss ? btn('Turn on', () => { set.save({ algs: [...new Set([...set.algs, ...miss])] }); syncAlgs(); changed(); }) : null)))); if (bads) announce(`${plural(bads, 'mismatch', 'mismatches')}.`);
  }
  function paint() {
    if (isText()) { res.replaceChildren(...rowsOf(textRes)); sumBar.hidden = true; if (!algs().length) rst.set('info', 'Choose at least one hash type.'); }
    else { res.replaceChildren(...(files.length ? files.map(f => h('section', { class: 'dv-fres', 'aria-label': f.file.name }, h('h3', {}, f.file.name), f.err ? h('p', { class: 'dv-warnt' }, f.err) : rowsOf(f.res))) : [h('p', { class: 'dv-help dv-pad' }, 'Hashes appear here when you add files.')])); sumBar.hidden = !files.some(f => algs().some(a => f.res[a])) || useKey; }
    const weak = algs().filter(a => a === 'md5' || a === 'sha1').map(a => NAME[a]); if (algs().length) rst.set(weak.length && !useKey ? 'warn' : 'plain', weak.length && !useKey ? `${weak.join(' and ')} ${weak.length > 1 ? 'are' : 'is'} not safe for security.` : useKey ? 'HMAC with your key.' : plural(algs().length, 'hash', 'hashes')); compare();
  }
  async function runText() {
    const my = ++ver, k = key(); let t = input.get(); if (set.crlf) t = t.replace(/\r\n|\r|\n/g, '\r\n'); const b = new TextEncoder().encode(t); if (k === false) { textRes = null; paint(); return; }
    input.status.set('plain', `${plural(b.length, 'byte')} as UTF-8${b.length === 0 ? '. An empty text has a hash too.' : /\s$/.test(t) ? '. There is a space or line break at the end, and it counts.' : ''}`);
    try { const r = await eng.run('bytes', [b, algs(), k], { size: b.length * 2 }); if (my === ver) { textRes = r; paint(); } } catch (e) { if (!e.stopped) rst.set('err', 'The hash could not be worked out.'); }
  }
  const soon = debounce(() => isText() && runText(), 120), stop = () => { ver++; eng.stop(); running = null; };
  function paintFiles() {
    list.replaceChildren(...files.map((f, i) => { const bar = h('i'); f.bar = bar; f.lab = h('span', { class: 'dv-help' }); const li = h('li', {}, h('div', {}, h('strong', {}, f.file.name), f.lab), h('button', { class: 'iconbtn', type: 'button', 'aria-label': `Remove ${f.file.name}`, onclick: () => { const was = running === f; if (was) stop(); files.splice(i, 1); paintFiles(); paint(); if (was) next(); } }, icon('x', 'sm')), h('div', { class: 'bar', hidden: true }, bar)); f.li = li; label(f); return li; })); fst.set(files.length ? 'plain' : 'info', files.length ? `${plural(files.length, 'file')}, ${fmtBytes(files.reduce((a, f) => a + f.file.size, 0))}` : 'No files yet.');
  }
  const label = f => { const done = algs().every(a => f.res[a]); f.lab.textContent = fmtBytes(f.file.size) + (f.err ? ', could not be read' : running === f ? ', reading' : f.stop ? ', stopped' : done ? ', done' : ', waiting'); f.li.querySelector('.bar').hidden = running !== f; };
  function add(fs) { for (const file of fs) files.push({ file, res: {} }); paintFiles(); paint(); next(); }
  async function next() {
    if (running || isText()) return; const k = key(); if (k === false) return; const f = files.find(x => !x.err && !x.stop && algs().some(a => !x.res[a])); if (!f) return; running = f; label(f); const my = ver, need = algs().filter(a => !f.res[a]);
    const cancel = btn('Cancel', () => { stop(); f.stop = true; label(f); fst.set('info', 'Stopped.', ' ', link('Start again', () => { files.forEach(x => { x.stop = false; }); paintFiles(); next(); })); }); let t0 = Date.now(); if (f.file.size > 20e6) f.li.append(cancel);
    try { const r = await eng.run('file', [f.file, need, k, PROGRESS], { size: f.file.size, force: true, progress: (d, t) => { f.bar.style.width = (d / t * 100) + '%'; if (Date.now() - t0 > 3000) { t0 = Date.now(); announce(`${f.file.name}, ${Math.round(d / t * 100)} percent.`); } } }); if (my !== ver) return; Object.assign(f.res, r); } catch (e) { if (e.stopped || my !== ver) { cancel.remove(); return; } f.err = 'This file could not be read. It may have been moved or changed. Add it again.'; }
    cancel.remove(); running = null; label(f); paint(); if (!files.some(x => !x.err && !x.stop && algs().some(a => !x.res[a]))) announce('All hashes are ready.'); next();
  }
  function changed(keyChanged = true) { if (isText()) { runText(); return; } if (keyChanged) { stop(); files.forEach(f => { f.res = {}; f.err = ''; }); } paintFiles(); paint(); next(); }
  // controls
  const boxes = h('fieldset', { class: 'dv-algs' }, h('legend', {}, 'Hash types')), syncAlgs = () => boxes.replaceChildren(boxes.firstElementChild, ...ALGS.map(([a, n]) => h('label', {}, h('input', { type: 'checkbox', checked: set.algs.includes(a), disabled: useKey && a === 'crc32', onchange: e => { set.save({ algs: e.target.checked ? [...set.algs, a] : set.algs.filter(x => x !== a) }); changed(false); } }), n))); syncAlgs();
  const src = seg({ label: 'Hash', value: set.src, choices: [{ v: 'text', t: 'Text' }, { v: 'files', t: 'Files' }], onInput: v => setSrc(v) }), fmt = seg({ label: 'Write as', value: set.fmt, choices: [{ v: 'hex', t: 'hex' }, { v: 'HEX', t: 'HEX' }, { v: 'b64', t: 'Base64' }], onInput: v => { set.save({ fmt: v }); paint(); } });
  const hm = check({ label: 'Use a secret key (HMAC)', onInput: v => { useKey = v; keyBox.hidden = !v; syncAlgs(); changed(); if (v) keyIn.input.focus(); } }), crlf = check({ label: 'Windows line endings', value: set.crlf, onInput: v => { set.save({ crlf: v }); changed(); } });
  function setSrc(v) { if (v === 'text') stop(); set.save({ src: v }); src.set(v); input.el.hidden = v !== 'text'; fpane.hidden = v === 'text'; crlf.el.hidden = v !== 'text'; if (v === 'text') runText(); else { ver++; paintFiles(); paint(); next(); } }
  root(container, bench([src, fmt, hm, crlf, boxes, keyBox], input.el, fpane, rpane), h('p', { class: 'dv-help' }, 'MD5, SHA-1 and CRC32 are fine for spotting a damaged copy, not for security. No plain hash is safe for storing passwords: use Argon2, scrypt or bcrypt.'), h('div', { class: 'dv-bench mini' }, h('div', { class: 'dv-panes' }, cmpIn.el, pane({ title: 'Comparison', body: cmp, cls: 'dv-res' }))), secretNote('Text, files and keys stay in this browser. Only your settings are remembered.'));
  input.set(SAMPLE, '', true); setSrc(set.src);
  return () => eng.stop();
}
