// Base64 Encoder and Decoder for text and files.
import { h, root, bench, card, textIn, textOut, engine, latest, settings, btn, seg, check, select, debounce, plural, secretNote, fmtBytes, status, pane, opener, saveBtn, link, FLAT, announce } from './shared-ui.js';
import { base64Core, CHARSETS } from './base64-encoder-decoder-core.js';

const T = 'Grüße aus Köln! 5 × 3 = 15 ✓', B = 'R3LDvMOfZSBhdXMgS8O2bG4hIDUgw5cgMyA9IDE1IOKckw==', MAX = 25 * 1048576;
export function mountBase64(container, { slug }) {
  const set = settings(slug, { dir: 'encode', charset: 'utf-8', url: false, pad: true, wrap: '0', uri: false }), eng = engine([base64Core], { big: 300000 }); let file = null, dec = null, imgUrl = '';
  const enc = () => set.dir === 'encode';
  const input = textIn({ title: 'Text or file', wrap: true, short: true, maxMb: 40, placeholder: 'Type or paste here, or drop a file', sample: () => (enc() ? T : B), onChange: () => { file = null; fileBox.hidden = true; hideText(false); soon(); }, onFile: f => { if (!enc()) return false; if (f.size > MAX) { input.status.set('err', `${f.name} is ${fmtBytes(f.size)}. The limit for encoding is 25 MB, because Base64 is a third larger than the file.`); return true; } input.set('', '', true); file = f; fileBox.hidden = false; fileName.textContent = f.name; fileInfo.textContent = `${fmtBytes(f.size)}${f.type ? ', ' + f.type : ''}`; hideText(true); run(); return true; } });
  const fileName = h('strong'), fileInfo = h('span'), fileBox = h('div', { class: 'dv-held', hidden: true }, h('p', {}, fileName, fileInfo), h('div', { class: 'dv-acts' }, btn('Remove file', () => { input.set(''); input.ta.focus(); }, 'x'))); input.el.querySelector('.dv-pb').append(fileBox);
  const hideText = on => { input.el.querySelector('.dv-tbox').hidden = on; };
  const out = textOut({ title: 'Base64', wrap: true, name: () => (enc() ? (file ? file.name : 'encoded') + '.b64.txt' : 'decoded.txt'), empty: 'The result appears here.', actions: [btn('Swap', () => { if (dec && dec.binary && !enc()) { announce('A file cannot be moved to the text box.'); return; } const t = out.get(); setDir(enc() ? 'decode' : 'encode'); input.set(t); }, 'reorder')] });
  const extra = h('div', { class: 'dv-filebox', hidden: true }); out.pre.after(extra); const [, copyB, saveB] = out.el.querySelector('.dv-pa').children;
  const dir = seg({ label: 'Action', value: set.dir, choices: [{ v: 'encode', t: 'Encode' }, { v: 'decode', t: 'Decode' }], onInput: v => { const s = [T, B].includes(input.get().trim()); setDir(v); if (s || file) input.set(v === 'encode' ? T : B); else run(); } });
  const setDir = v => { set.save({ dir: v }); dir.set(v); draw(); };
  const ck = (key, label) => check({ label, value: set[key], onInput: v => { set.save({ [key]: v }); run(); } });
  const charset = select({ label: 'Text encoding', value: set.charset, choices: CHARSETS.map(([v, t]) => ({ v, t })), onInput: v => { set.save({ charset: v }); run(); } }), wrap = select({ label: 'Line length', value: set.wrap, choices: [{ v: '0', t: 'One line' }, { v: '64', t: '64 (PEM)' }, { v: '76', t: '76 (email)' }], onInput: v => { set.save({ wrap: v }); run(); } }), url = ck('url', 'URL-safe'), pad = ck('pad', 'Add = at the end'), uri = ck('uri', 'Data URI');
  const opts = h('div', { class: 'dv-barin' }), notes = h('div', { class: 'dv-stack' });
  function draw() { opts.replaceChildren(...(enc() ? [charset, wrap, url, pad, uri] : [charset]).map(x => x.el)); out.el.querySelector('.dv-pt').textContent = enc() ? 'Base64' : 'Decoded'; input.el.querySelector('.dv-pt').textContent = enc() ? 'Text or file' : 'Base64'; }
  const go = latest(input.status);
  const clearImg = () => { if (imgUrl) URL.revokeObjectURL(imgUrl); imgUrl = ''; };
  async function run() {
    const t = input.get(); notes.replaceChildren(); extra.hidden = true; out.pre.hidden = false; copyB.hidden = saveB.hidden = false; dec = null;
    if (!t && !file) { out.set(''); out.status.set(''); input.status.set('info', enc() ? 'Type text or open a file to encode.' : 'Paste Base64 to decode.'); return; }
    if (enc()) {
      const o = { charset: set.charset, url: set.uri ? false : set.url, pad: set.uri ? true : set.pad, wrap: set.uri ? 0 : Number(set.wrap), dataUri: set.uri, mime: file && file.type }, f = file;
      go(f ? f.size : t.length, async () => { const x = f ? new Uint8Array(await f.arrayBuffer()) : t; return eng.run('encodeJob', [x, o], { size: f ? f.size : t.length }); }, r => {
        if (!r.ok) { out.set(''); out.status.set(''); input.status.set('err', `Character ${r.pos + 1}${r.line > 1 ? ` (line ${r.line})` : ''}: ${r.msg} ${r.hint}`); return; }
        out.set(r.out); input.status.set(r.note ? 'warn' : 'plain', f ? `${fmtBytes(f.size)}${r.kind ? ', ' + r.kind[0] : ''}` : `${plural([...t].length, 'character')}, ${plural(r.size, 'byte')}. ${r.note}`); out.status.set('ok', `${plural(r.out.length, 'character')}${r.size ? `, ${Math.round((r.out.length / r.size - 1) * 100)}% larger` : ''}`);
        if (!f && t.length > 15 && t.length % 4 === 0 && /^[A-Za-z0-9+/\s_-]+={0,2}\s*$/.test(t) && /[0-9A-Z]/.test(t) && /[=0-9]/.test(t)) notes.append(h('p', { class: 'dv-help' }, 'This text already looks like Base64. ', link('Decode it instead', () => { setDir('decode'); run(); })));
      }); return;
    }
    go(t.length, () => eng.run('decodeJob', [t, set.charset], { size: t.length }), r => {
      if (!r.ok) { out.set(''); out.status.set(''); input.status.set('err', `${r.line > 1 ? `Line ${r.line}, column ${r.col}` : `Character ${r.pos + 1}`}: ${r.msg} ${r.hint} `, link('Go to it', () => input.select(r.pos, r.pos + 1))); return; }
      dec = r; input.status.set(r.notes.length ? 'warn' : 'ok', r.notes.join(' ') || 'Valid Base64.'); const kind = r.kind, bin = r.binary;
      out.status.set(bin ? 'info' : 'ok', `${plural(r.bytes.length, 'byte')}${kind ? ', ' + kind[0] : bin ? ', not readable text' : ''}`);
      if (!bin) out.set(r.text);
      if (bin || kind) {
        clearImg(); const ext = kind ? kind[1] : 'bin', mime = kind ? kind[2] : r.mime || 'application/octet-stream', blob = new Blob([r.bytes], { type: mime }), pic = kind && kind[2].startsWith('image/');
        if (bin) { out.set(''); out.pre.hidden = true; copyB.hidden = saveB.hidden = true; } extra.hidden = false; let hexv = ''; for (let i = 0; i < Math.min(r.bytes.length, 160); i += 16) { const row = [...r.bytes.subarray(i, Math.min(i + 16, 160))]; hexv += i.toString(16).padStart(4, '0') + '  ' + row.map(x => x.toString(16).padStart(2, '0')).join(' ').padEnd(48) + ' ' + row.map(x => (x > 31 && x < 127 ? String.fromCharCode(x) : '.')).join('') + '\n'; }
        const img = pic ? h('img', { alt: 'The decoded picture', src: (imgUrl = URL.createObjectURL(blob)), onload: e => { dims.textContent = e.target.naturalWidth ? `${e.target.naturalWidth} by ${e.target.naturalHeight} pixels` : ''; }, onerror: e => { e.target.replaceWith(h('p', { class: 'dv-help' }, 'The picture cannot be shown. The data may be cut off.')); } }) : null, dims = h('span', { class: 'dv-help' });
        extra.replaceChildren(h('div', { class: 'dv-head' }, h('p', {}, h('strong', {}, kind ? kind[0] : 'Unknown file type'), ' ', dims), saveBtn(() => blob, `decoded.${ext}`, 'Download file')), img ? h('div', { class: 'dv-img' }, img) : '', bin ? h('details', { class: 'dv-hex', open: !pic }, h('summary', {}, 'First bytes'), h('pre', { class: 'dv-pre', tabindex: '0', 'aria-label': 'First bytes in hexadecimal' }, hexv)) : '', !kind && r.badText ? h('p', { class: 'dv-help' }, `These bytes are not valid ${CHARSETS.find(c => c[0] === set.charset)[1].split(' (')[0]} text. If you expect text, try another text encoding.`) : '');
      }
    });
  }
  const soon = debounce(run, 150); draw();
  root(container, bench([dir, opts], input.el, out.el), notes, secretNote('Text and files stay in this browser. Only your settings are remembered. Base64 is not encryption: anyone can decode it.'));
  input.set(enc() ? T : B, '', true); run();
  return () => { eng.stop(); clearImg(); };
}
