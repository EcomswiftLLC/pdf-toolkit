// Email signature generator. Export = an HTML file holding the signature, a copy button and setup steps for Gmail, Outlook and Apple Mail.
import { h, panel, field, seg, announce, debounce } from '../ui.js';
import { store, exporter, fileSafe, userError, canvasOf, previewOf } from './office-lib.js';

const ACCENTS = [['#3748CF', 'Blue'], ['#0F766E', 'Teal'], ['#7A5A12', 'Gold'], ['#9F1239', 'Wine'], ['#1B2342', 'Navy'], ['#111111', 'Black']];
const BLANK = () => ({ name: '', title: '', company: '', email: '', phone: '', website: '', address: '', photo: '', linkedin: '', instagram: '', facebook: '', x: '', youtube: '', cta: '', ctaUrl: '', accent: ACCENTS[0][0], layout: 'side' });
const esc = v => String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export function safeUrl(v) {
  let t = String(v || '').trim(); if (!t) return '';
  if (!/^https?:\/\//i.test(t)) t = 'https://' + t;
  try { const u = new URL(t); return /^https?:$/.test(u.protocol) && u.hostname.includes('.') ? u.href : ''; } catch (e) { return ''; }
}

// Table layout with inline styles: the form email programs keep.
export function signatureHtml(s) {
  const a = s.accent, F = "font-family:Arial,Helvetica,sans-serif;";
  const link = (href, label, color = '#3A415C') => `<a href="${esc(href)}" style="color:${color};text-decoration:none">${esc(label)}</a>`;
  const line = (k, v) => `<div style="${F}font-size:13px;line-height:20px;color:#3A415C"><span style="color:${a};font-weight:bold">${k}</span>&nbsp; ${v}</div>`;
  const socials = [['LinkedIn', s.linkedin], ['Instagram', s.instagram], ['Facebook', s.facebook], ['X', s.x], ['YouTube', s.youtube]]
    .map(([t, u]) => [t, safeUrl(u)]).filter(x => x[1]).map(([t, u]) => link(u, t, a)).join('<span style="color:#B7BDD1">&nbsp;&nbsp;|&nbsp;&nbsp;</span>');
  const web = safeUrl(s.website), photo = safeUrl(s.photo), cta = safeUrl(s.ctaUrl);
  const who = `<div style="${F}font-size:18px;line-height:24px;font-weight:bold;color:#171B2E">${esc(s.name || 'Your Name')}</div>` +
    `<div style="${F}font-size:13px;line-height:19px;color:#5C647F">${esc([s.title || 'Job title', s.company || 'Company'].join(', '))}</div>`;
  const contact = [s.phone ? line('T', link('tel:' + s.phone.replace(/[^+\d]/g, ''), s.phone)) : '', s.email ? line('E', link('mailto:' + s.email.trim(), s.email.trim())) : '',
    web ? line('W', link(web, web.replace(/^https?:\/\//, '').replace(/\/$/, ''))) : '', s.address ? line('A', esc(s.address)) : ''].join('');
  const extra = (socials ? `<div style="${F}font-size:12px;line-height:18px;font-weight:bold;padding-top:8px">${socials}</div>` : '') +
    (s.cta && cta ? `<div style="padding-top:12px"><a href="${esc(cta)}" style="${F}font-size:13px;font-weight:bold;color:#ffffff;background:${a};text-decoration:none;padding:8px 14px;border-radius:4px;display:inline-block">${esc(s.cta)}</a></div>` : '');
  const img = photo ? `<img src="${esc(photo)}" width="88" alt="${esc(s.name || s.company)}" style="display:block;width:88px;height:auto;border-radius:6px">` : '';
  if (s.layout === 'stack') return `<table cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse"><tr><td style="padding:0">${img ? img + '<div style="height:10px;line-height:10px">&nbsp;</div>' : ''}${who}<div style="width:44px;height:3px;background:${a};margin:10px 0;font-size:0;line-height:0">&nbsp;</div>${contact}${extra}</td></tr></table>`;
  return `<table cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse"><tr>${img ? `<td valign="top" style="padding:2px 16px 0 0">${img}</td>` : ''}<td valign="top" style="padding:0 0 0 16px;border-left:3px solid ${a}">${who}<div style="height:8px;line-height:8px">&nbsp;</div>${contact}${extra}</td></tr></table>`;
}

export function signaturePage(s) {
  const sig = signatureHtml(s);
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Email signature for ${esc(s.name)}</title>
<style>body{margin:0;padding:32px 20px;background:#F5F7FF;color:#171B2E;font:16px/1.6 Arial,Helvetica,sans-serif}main{max-width:720px;margin:0 auto}.box{background:#fff;border:1px solid #E3E8F4;border-radius:14px;padding:24px;overflow-x:auto}button{margin:16px 0;min-height:44px;padding:0 22px;border:0;border-radius:10px;background:#1B2342;color:#fff;font:bold 15px Arial;cursor:pointer}h1{font-size:24px}h2{font-size:18px;margin:28px 0 6px}li{margin:4px 0}</style></head>
<body><main><h1>Your email signature</h1><div class="box" id="sig">${sig}</div>
<button type="button" id="copy">Copy signature</button> <span id="done" role="status"></span>
<h2>Gmail</h2><ol><li>Press Copy signature.</li><li>Open Settings, See all settings, General, Signature.</li><li>Create new, click in the box, paste, then Save changes.</li></ol>
<h2>Outlook</h2><ol><li>Press Copy signature.</li><li>Open Settings, search for Signature.</li><li>Paste into the signature box and save.</li></ol>
<h2>Apple Mail</h2><ol><li>Press Copy signature.</li><li>Open Mail, Settings, Signatures.</li><li>Add a signature, untick "Always match my default message font", then paste.</li></ol></main>
<script>document.getElementById('copy').onclick=function(){var el=document.getElementById('sig'),r=document.createRange();r.selectNodeContents(el);var s=getSelection();s.removeAllRanges();s.addRange(r);var ok=document.execCommand('copy');s.removeAllRanges();document.getElementById('done').textContent=ok?'Copied. Now paste it into your email settings.':'Select the signature above and copy it.';};<\/script></body></html>`;
}

export function mountSignature(container, { slug, gate }) {
  const s = store.load(slug, BLANK());
  const stage = h('div', { class: 'bz-mail' });
  const draw = debounce(() => {
    store.save(slug, s);
    // drawn inside its own shadow root, not selectable, with a stamp across it
    const holder = h('div', { class: 'bz-sigholder', role: 'img', 'aria-label': `Preview of the signature for ${s.name || 'your name'}` });
    const root = holder.attachShadow({ mode: 'closed' });
    root.innerHTML = '<style>:host{display:block;user-select:none;-webkit-user-select:none;pointer-events:none;overflow:hidden}</style>' + signatureHtml(s);
    stage.replaceChildren(h('div', { class: 'bz-mail-h', 'aria-hidden': 'true' }, h('span', {}, 'To: customer@example.com'), h('span', {}, 'Subject: Your order')),
      h('p', { class: 'bz-mail-b', 'aria-hidden': 'true' }, 'Hi Sam, thanks for your order. Speak soon.'), holder, h('div', { class: 'bz-stamp', 'aria-hidden': 'true' }, 'PREVIEW'));
  }, 120);
  const F = (key, label, o = {}) => { const f = field({ label, value: s[key], ...o }); f.input.addEventListener('input', () => { s[key] = f.get(); draw(); }); return f.el; };
  const swatches = h('div', { class: 'bz-swatches', role: 'group', 'aria-label': 'Accent color' }, ACCENTS.map(([c, name]) => {
    const b = h('button', { class: 'bz-sw', type: 'button', style: `--c:${c}`, 'aria-label': name, 'aria-pressed': String(s.accent === c), onclick: () => { s.accent = c; swatches.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(x === b))); draw(); } });
    return b;
  }));
  const layout = seg({ label: 'Layout', value: s.layout, choices: [{ v: 'side', t: 'Side by side' }, { v: 'stack', t: 'Stacked' }], onInput: v => { s.layout = v; draw(); } });
  const exp = exporter(gate, { label: 'Export signature', sig: () => JSON.stringify(s),
    build: async () => {
      if (!s.name.trim()) throw userError('Enter your name before you export.');
      if (s.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(s.email.trim())) throw userError('That email address does not look right.');
      return { files: [{ name: 'email-signature-' + (fileSafe(s.name) || 'me') + '.html', blob: new Blob([signaturePage(s)], { type: 'text/html' }) }] };
    } });
  container.replaceChildren(h('div', { class: 'bz-grid' },
    h('div', { class: 'bz-form' },
      panel('Your details', h('div', { class: 'bz-2' }, F('name', 'Full name', { autocomplete: 'name' }), F('title', 'Job title'), F('company', 'Company'), F('email', 'Email', { type: 'email' }), F('phone', 'Phone', { type: 'tel' }), F('website', 'Website')), F('address', 'Address (optional)'),
        F('photo', 'Logo or photo web address (optional)', { placeholder: 'https://yourstore.com/logo.png', help: 'Email programs need an image that is already online. Upload it to your website, then paste its address.' })),
      panel('Social links', h('div', { class: 'bz-2' }, F('linkedin', 'LinkedIn'), F('instagram', 'Instagram'), F('facebook', 'Facebook'), F('x', 'X'), F('youtube', 'YouTube'))),
      panel('Style', layout.el, h('div', { class: 'opt lt-field' }, h('span', { class: 't' }, 'Accent color'), swatches), h('div', { class: 'bz-2' }, F('cta', 'Button text (optional)', { placeholder: 'Shop new arrivals' }), F('ctaUrl', 'Button link')))),
    h('div', { class: 'bz-side' }, h('section', { class: 'card panel bz-preview', 'aria-label': 'Preview' }, h('h2', {}, 'Preview'), stage, exp))));
  draw();
}
