// URL Encoder and Decoder, with an address splitter.
import { h, root, bench, card, textIn, textOut, settings, btn, seg, check, select, field, plural, secretNote, table, icon, announce, copyBtn, status, link } from './shared-ui.js';
import { encodeText, decodeText, layers, splitUrl, joinUrl, setParam, hostForms, isTracking } from './url-encoder-decoder-core.js';

const SAMPLE_E = 'Café & crème, 50% off / size=10"', SAMPLE_D = 'https%3A%2F%2Fexample.com%2Fsearch%3Fq%3Dblue%2520mug%26page%3D2', URL_S = 'https://shop.example.com/search/mugs?q=blue+mug&color=caf%C3%A9&sort=price&utm_source=newsletter&utm_campaign=spring&gclid=Cj0KCQiA#results';
export function mountUrl(container, { slug }) {
  const set = settings(slug, { tab: 'text', dir: 'encode', mode: 'part', plus: false, lines: false });
  const enc = () => set.dir === 'encode';
  const input = textIn({ title: 'Text', wrap: true, short: true, maxMb: 10, placeholder: 'Type or paste here', sample: () => (enc() ? SAMPLE_E : SAMPLE_D), onChange: () => run() });
  const out = textOut({ title: 'Encoded', wrap: true, name: () => (enc() ? 'encoded.txt' : 'decoded.txt'), empty: 'The result appears here.', actions: [btn('Swap', () => { const t = out.get(); set.save({ dir: enc() ? 'decode' : 'encode' }); dir.set(set.dir); draw(); input.set(t); }, 'reorder')] });
  const dir = seg({ label: 'Action', value: set.dir, choices: [{ v: 'encode', t: 'Encode' }, { v: 'decode', t: 'Decode' }], onInput: v => { const sample = [SAMPLE_E, SAMPLE_D].includes(input.get()); set.save({ dir: v }); draw(); if (sample) input.set(v === 'encode' ? SAMPLE_E : SAMPLE_D); else run(); } });
  const mode = select({ label: 'What it is', value: set.mode, choices: [{ v: 'part', t: 'A single value' }, { v: 'strict', t: 'A single value, strict' }, { v: 'url', t: 'A whole address' }, { v: 'form', t: 'A form value (+)' }], onInput: v => { set.save({ mode: v }); run(); } });
  const ABOUT = { part: 'For one value inside an address, such as a search term. Same as encodeURIComponent.', strict: 'Also encodes ! \' ( ) and *, as RFC 3986 asks. Use it for signed requests.', url: 'Keeps : / ? & = and # so the address still works. Same as encodeURI.', form: 'Spaces become +, as in a submitted web form.' };
  const plus = check({ label: 'Read + as a space', value: set.plus, onInput: v => { set.save({ plus: v }); run(); } }), lines = check({ label: 'Each line on its own', value: set.lines, onInput: v => { set.save({ lines: v }); run(); } });
  const opts = h('div', { class: 'dv-barin' }), hint = h('div', { class: 'dv-stack' });
  function draw() { opts.replaceChildren((enc() ? mode : plus).el, lines.el); out.el.querySelector('.dv-pt').textContent = enc() ? 'Encoded' : 'Decoded'; input.el.querySelector('.dv-pt').textContent = enc() ? 'Text' : 'Encoded text'; }
  function run() {
    const t = input.get(); hint.replaceChildren(); if (!t) { out.set(''); out.status.set(''); input.status.set('info', enc() ? 'Type or paste text to encode.' : 'Type or paste text to decode.'); return; }
    const each = f => (set.lines ? t.split('\n').map(l => { const cr = l.endsWith('\r'); return f(cr ? l.slice(0, -1) : l) + (cr ? '\r' : ''); }).join('\n') : f(t));
    if (enc()) {
      out.set(each(x => encodeText(x, set.mode, set.mode === 'url'))); const n = (out.get().match(/%[0-9A-F]{2}/g) || []).length; input.status.set('plain', `${plural([...t].length, 'character')}${set.lines ? `, ${plural(t.split('\n').length, 'line')}` : ''}`); out.status.set('ok', n || out.get() !== t ? 'Encoded as UTF-8.' : 'Nothing needed encoding.'); hint.append(h('p', { class: 'dv-help' }, ABOUT[set.mode]));
      if (/%[0-9a-f]{2}/i.test(t)) hint.append(h('p', { class: 'dv-help' }, set.mode === 'url' ? 'Percent codes that were already in the address stay as they are.' : 'The text already holds percent codes, so they are encoded a second time. Decode it first if that is not what you want.'));
      return;
    }
    let bad = null, count = 0; const res = each(x => { const r = decodeText(x, set.plus); if (r.errors.length) { count += r.errors.length; bad ||= r.errors[0]; if (set.lines && bad && bad.line === undefined) bad.line = 0; } return r.text; });
    out.set(res); const whole = decodeText(t, set.plus).errors[0];
    if (count) { const before = t.slice(0, whole.pos), ln = before.split('\n').length; input.status.set('warn', `Character ${(whole.pos + 1).toLocaleString('en-US')}${ln > 1 ? ` (line ${ln})` : ''}: ${whole.msg}${count > 1 ? ` ${plural(count, 'problem')} in all.` : ''} `, link('Go to it', () => input.select(whole.pos, whole.pos + 1))); out.status.set('warn', 'Decoded, with the broken codes left as they were.'); }
    else { input.status.set('plain', `${plural([...t].length, 'character')}`); out.status.set('ok', res === t ? 'Nothing needed decoding.' : 'Decoded as UTF-8.'); }
    const L = layers(t, set.plus); if (L.count > 1) { const last = L.steps[L.steps.length - 1]; hint.append(h('div', { class: 'dv-note info' }, icon('info', 'sm'), h('div', {}, h('h3', {}, `This text was encoded ${L.count} times`), h('p', {}, 'One pass is shown above. Decoding all the way gives:'), h('pre', { class: 'dv-pre soft dv-inline' }, last.slice(0, 2000)), h('div', { class: 'dv-acts' }, copyBtn(() => last, 'Copy fully decoded'))))); }
  }
  draw();
  const textView = h('div', { class: 'dv-stack' }, bench([dir, opts], input.el, out.el), hint), urlView = splitter();
  const tabs = seg({ label: 'Tool', value: set.tab, choices: [{ v: 'text', t: 'Encode or decode' }, { v: 'url', t: 'Split and edit an address' }], onInput: v => { set.save({ tab: v }); show(); } });
  const show = () => { textView.hidden = set.tab !== 'text'; urlView.hidden = set.tab !== 'url'; };
  root(container, h('div', { class: 'dv-tabs' }, tabs.el), textView, urlView, secretNote('Everything stays in this browser. Only your settings are remembered, not your text or addresses.'));
  input.set(enc() ? SAMPLE_E : SAMPLE_D, '', true); run(); show();
}

function splitter() {
  let u = null, undo = null; const st = status(), res = textOut({ title: 'Edited address', wrap: true }), body = h('div', { class: 'dv-stack' });
  const inp = textIn({ title: 'Address', wrap: true, short: true, files: false, rows: 4, placeholder: 'https://example.com/page?name=value', sample: URL_S, onChange: t => load(t) });
  const F = { scheme: 'Scheme', user: 'User name', pass: 'Password', host: 'Host', port: 'Port', path: 'Path', hash: 'Fragment (after #)' }, parts = {};
  for (const k in F) parts[k] = field({ label: F[k], spellcheck: false, onInput: v => { if (!u) return; if (k === 'scheme') { u.scheme = v.replace(/[:/\s]+$/g, ''); if (u.host != null) u.slashes = true; } else if (k === 'path') u.path = v && !v.startsWith('/') && u.host != null ? '/' + encodeText(v, 'url', true) : encodeText(v, 'url', true); else u[k] = v === '' ? null : k === 'port' ? v.replace(/\D/g, '') : k === 'host' ? v.trim() : encodeText(v, k === 'hash' ? 'url' : 'part', true); if (k === 'host' && u.host) u.slashes = true; paintOut(); } });
  const hostNote = h('p', { class: 'dv-help' }), list = h('ul', { class: 'dv-params' }), acts = h('div', { class: 'dv-acts' });
  body.append(card('Parts', h('div', { class: 'dv-grid dv-parts' }, Object.values(parts).map(p => p.el)), hostNote), card(null, h('div', { class: 'dv-head' }, h('h2', {}, 'Parameters'), acts), h('p', { class: 'dv-help' }, 'Values are shown decoded and are encoded again for you. Uncheck a row to leave it out.'), list));
  function paintOut() {
    const t = joinUrl(u); res.set(t); let warn = ''; if (u.host != null) { const f = hostForms(u.host); if (!f) warn = 'The host is not a valid name. Use something like example.com.'; hostNote.textContent = f && f.unicode !== f.ascii ? `Shown as ${f.unicode}. Browsers send ${f.ascii} (punycode).${f.mixed ? ' It mixes letters from different alphabets, which is a common trick in fake links.' : ''}` : ''; hostNote.classList.toggle('dv-warnt', !!(f && f.mixed)); } else hostNote.textContent = '';
    if (u.port && Number(u.port) > 65535) warn = 'Ports go up to 65535.'; if (u.pass != null) warn ||= 'This address holds a password. Do not share it.'; res.status.set(warn ? 'warn' : 'plain', warn || `${plural(t.length, 'character')}, ${plural(u.params.filter(p => p.on).length, 'parameter')}`);
    const n = u.params.filter(p => p.on && isTracking(p.key)).length; track.disabled = !n; track.lastChild.textContent = n ? `Remove ${plural(n, 'tracking parameter')}` : 'No tracking parameters'; back.hidden = !undo;
  }
  const snap = () => { undo = u.params.map(p => ({ ...p })); };
  const track = btn('No tracking parameters', () => { snap(); const gone = u.params.filter(p => p.on && isTracking(p.key)).map(p => p.key); u.params = u.params.filter(p => !isTracking(p.key)); rows(); announce(`Removed ${gone.join(', ')}.`); }, 'trash'), back = btn('Undo', () => { u.params = undo; undo = null; rows(); }, 'rotl');
  acts.append(track, btn('Add', () => { u.params.push({ on: true, key: '', value: '', rawKey: null, rawValue: undefined }); rows(u.params.length - 1); }), back);
  function rows(focus) {
    list.replaceChildren(...u.params.map((p, i) => { const mv = d => () => { [u.params[i], u.params[i + d]] = [u.params[i + d], u.params[i]]; rows(); list.children[i + d].querySelector(d < 0 ? '.up' : '.dn').focus(); };
      return h('li', { class: p.on ? '' : 'off' }, h('label', { class: 'dv-tick' }, h('input', { type: 'checkbox', checked: p.on, 'aria-label': `Use ${p.key || 'this parameter'}`, onchange: e => { p.on = e.target.checked; e.target.closest('li').classList.toggle('off', !p.on); paintOut(); } })), h('input', { class: 'field mono k', 'aria-label': 'Name', placeholder: 'name', value: p.key, spellcheck: 'false', oninput: e => { setParam(p, 'key', e.target.value); paintOut(); } }), h('input', { class: 'field mono v', 'aria-label': `Value of ${p.key || 'the parameter'}`, placeholder: 'value', value: p.value, spellcheck: 'false', oninput: e => { setParam(p, 'value', e.target.value); paintOut(); } }),
        h('span', { class: 'dv-rowb' }, h('button', { class: 'iconbtn up', type: 'button', 'aria-label': 'Move up', disabled: !i, onclick: mv(-1) }, icon('up', 'sm')), h('button', { class: 'iconbtn dn', type: 'button', 'aria-label': 'Move down', disabled: i === u.params.length - 1, onclick: mv(1) }, icon('down', 'sm')), h('button', { class: 'iconbtn', type: 'button', 'aria-label': `Delete ${p.key || 'parameter'}`, onclick: () => { snap(); u.params.splice(i, 1); rows(); } }, icon('trash', 'sm')))); }));
    if (!u.params.length) list.append(h('li', { class: 'none' }, 'No parameters. Use Add to create one.')); if (focus != null) list.children[focus].querySelector('.k').focus(); paintOut();
  }
  function load(t) {
    undo = null; const s = t.trim(); u = s ? splitUrl(s) : null; body.hidden = !u; if (!u) { res.set(''); res.status.set(''); inp.status.set('info', 'Paste a web address to see its parts.'); return; }
    if (/\s/.test(s)) inp.status.set('warn', 'An address cannot hold spaces or line breaks. Paste one address at a time.'); else inp.status.set(u.scheme || u.host != null ? 'ok' : 'info', u.host != null ? (u.scheme ? 'Read as a full address.' : 'No scheme such as https:// was given.') : u.scheme ? `Read as a ${u.scheme}: address.` : 'Read as a relative address, with no host.');
    parts.scheme.set(u.scheme); parts.user.set(u.user == null ? '' : decodeText(u.user).text); parts.pass.set(u.pass == null ? '' : decodeText(u.pass).text); parts.host.set(u.host || ''); parts.port.set(u.port || ''); parts.path.set(decodeText(u.path).errors.length || /%2f|%3f|%23|%25/i.test(u.path) ? u.path : decodeText(u.path).text); parts.hash.set(u.hash == null ? '' : u.hash); rows();
  }
  const el = h('div', { class: 'dv-stack' }, bench(null, inp.el, res.el), body); inp.set(URL_S, '', true); load(URL_S); return el;
}
