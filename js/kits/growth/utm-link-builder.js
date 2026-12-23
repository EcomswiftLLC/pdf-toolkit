// Campaign URL builder: channel presets, clean-up, bulk links, saved history, QR code and CSV. Everything stays in the browser.
import { h, icon, announce, saveBlob, store, clean, lines, card, btn, binder, checklist, liveLine, sampleBar, codeBox, copyButton } from './b-lib.js';
import { csvBlob } from '../pro/lib.js';
import qrcode from '../../../vendor/qr/qrcode.js';

const enc8 = new TextEncoder();
qrcode.stringToBytes = t => Array.from(enc8.encode(t));

export const PRESETS = [
  ['google-ads', 'Google Ads', 'google', 'cpc'], ['microsoft-ads', 'Microsoft Ads', 'bing', 'cpc'], ['meta-ads', 'Meta ads', 'facebook', 'paid_social'], ['tiktok-ads', 'TikTok ads', 'tiktok', 'paid_social'],
  ['instagram', 'Instagram bio', 'instagram', 'social'], ['facebook', 'Facebook post', 'facebook', 'social'], ['linkedin', 'LinkedIn post', 'linkedin', 'social'], ['x', 'X post', 'x', 'social'], ['pinterest', 'Pinterest', 'pinterest', 'social'], ['youtube', 'YouTube', 'youtube', 'video'],
  ['email', 'Email newsletter', 'newsletter', 'email'], ['sms', 'SMS', 'sms', 'sms'], ['affiliate', 'Affiliate', 'partner_name', 'affiliate'], ['qr', 'Print or QR', 'flyer', 'qr'],
];
export const KEYS = [['source', 'utm_source'], ['medium', 'utm_medium'], ['campaign', 'utm_campaign'], ['id', 'utm_id'], ['term', 'utm_term'], ['content', 'utm_content']];

export function tidy(v, o) {
  let t = String(v ?? '').trim();
  if (!t) return '';
  if (o.lower) t = t.replace(/\{\{[^}]*\}\}|\{[^}]*\}|[^{}]+|[{}]/g, m => (m.startsWith('{') ? m : m.toLowerCase()));
  if (o.space !== 'keep') t = t.replace(/\s+/g, o.space);
  return t;
}
// keeps {campaign} and {{ad.name}} macros readable for ad platforms
const encode = v => encodeURIComponent(v).replace(/%7B/g, '{').replace(/%7D/g, '}');

// -> { url, parts: [[name, value]], base, error }
export function buildUrl(baseUrl, values, o) {
  let raw = String(baseUrl ?? '').trim();
  if (!raw) return { error: 'Enter the page address you want to send people to.' };
  if (!/^[a-z][a-z0-9+.-]*:/i.test(raw)) raw = 'https://' + raw;
  if (!/^https?:\/\/[^\s/?#]+\.[^\s]+$/i.test(raw)) return { error: 'That is not a web address. Use one like https://www.example.com/sale, without spaces.' };
  const hashAt = raw.indexOf('#'), hash = hashAt < 0 ? '' : raw.slice(hashAt);
  const noHash = hashAt < 0 ? raw : raw.slice(0, hashAt), qAt = noHash.indexOf('?');
  let base = qAt < 0 ? noHash : noHash.slice(0, qAt);
  if (!/^https?:\/\/[^/]+\//i.test(base)) base += '/';
  const parts = KEYS.map(([k, p]) => [p, tidy(values[k], o)]).filter(x => x[1]);
  const names = new Set(parts.map(x => x[0]));
  const kept = qAt < 0 ? [] : noHash.slice(qAt + 1).split('&').filter(q => q && !names.has(q.split('=')[0]));
  const q = [...kept, ...parts.map(([k, v]) => `${k}=${encode(v)}`)].join('&');
  return { base, parts, kept: kept.join('&'), hash, url: base + (q ? '?' + q : '') + hash };
}

// A short version of GA4's default channel group rules. A likely answer, not the full site lists.
export function channel(source, medium, campaign = '') {
  const s = source.toLowerCase(), m = medium.toLowerCase(), c = campaign.toLowerCase();
  if (!s && !m) return '';
  const search = /^(google|bing|yahoo|duckduckgo|baidu|yandex|ecosia)$/.test(s), social = /^(facebook|fb|instagram|ig|linkedin|x|twitter|t\.co|pinterest|tiktok|reddit|snapchat|threads|whatsapp)$/.test(s), video = /^(youtube|youtube\.com|vimeo|twitch)$/.test(s), shop = /^(amazon|ebay|etsy|shopify|walmart|alibaba)$/.test(s);
  const paid = /^(.*cp.*|ppc|retargeting|paid.*)$/.test(m);
  if (c.includes('cross-network')) return 'Cross-network';
  if (paid && (shop || /^(.*(([^a-df-z]|^)shop|shopping).*)$/.test(c))) return 'Paid Shopping';
  if (paid && search) return 'Paid Search';
  if (paid && social) return 'Paid Social';
  if (paid && video) return 'Paid Video';
  if (['display', 'banner', 'expandable', 'interstitial', 'cpm'].includes(m)) return 'Display';
  if (paid) return 'Paid Other';
  if (shop || /^(.*(([^a-df-z]|^)shop|shopping).*)$/.test(c)) return 'Organic Shopping';
  if (social || ['social', 'social-network', 'social-media', 'sm', 'social network', 'social media'].includes(m)) return 'Organic Social';
  if (video || /^(.*video.*)$/.test(m)) return 'Organic Video';
  if (search || m === 'organic') return 'Organic Search';
  if (['email', 'e-mail', 'e_mail', 'e mail'].includes(m) || ['email', 'e-mail', 'e_mail', 'e mail'].includes(s)) return 'Email';
  if (m === 'affiliate') return 'Affiliates';
  if (m === 'referral' || m === 'app' || m === 'link') return 'Referral';
  if (m === 'audio') return 'Audio';
  if (m === 'sms' || s === 'sms') return 'SMS';
  return 'Unassigned';
}

export function qrMatrix(text) { const q = qrcode(0, 'M'); q.addData(text, 'Byte'); q.make(); const n = q.getModuleCount(); return { n, dark: (r, c) => q.isDark(r, c) }; }
function qrCanvas(text, px) {
  const { n, dark } = qrMatrix(text), size = n + 8, k = Math.max(1, Math.floor(px / size)), c = document.createElement('canvas');
  c.width = c.height = size * k; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = '#000';
  for (let r = 0; r < n; r++) for (let x = 0; x < n; x++) if (dark(r, x)) g.fillRect((x + 4) * k, (r + 4) * k, k, k);
  return c;
}
export function qrSvg(text) {
  const { n, dark } = qrMatrix(text); let d = '';
  for (let r = 0; r < n; r++) for (let x = 0; x < n; x++) if (dark(r, x)) d += `M${x + 4} ${r + 4}h1v1h-1z`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n + 8} ${n + 8}" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;
}

const BLANK = () => ({ url: '', source: '', medium: '', campaign: '', id: '', term: '', content: '', preset: '', lower: true, space: '_', picked: 'google-ads,meta-ads,instagram,email', custom: '', history: [] });
const SAMPLE = { url: 'https://www.example.com/collections/linen', source: 'newsletter', medium: 'email', campaign: 'Spring Sale 2027', content: 'hero button', id: '', term: '', preset: 'email', custom: 'creator_maya, influencer\npodcast, audio' };
const CSV_HEAD = ['Name', 'URL', 'utm_source', 'utm_medium', 'utm_campaign', 'utm_id', 'utm_term', 'utm_content'];
const csvRow = (name, r) => { const p = Object.fromEntries(r.parts); return [name, r.url, ...KEYS.map(([, k]) => p[k] || '')]; };

export function mountUtm(container, { slug }) {
  const s = store.load(slug, BLANK());
  if (!Array.isArray(s.history)) s.history = [];
  let now = {}, bulk = [], bulkTimer, qrFor = null;
  const redraw = () => { container.replaceChildren(); mountUtm(container, { slug }); container.querySelector('.grb-top button')?.focus(); };
  const opts = () => ({ lower: s.lower, space: s.space });

  const out = h('div', { class: 'grb-url', tabindex: '0', role: 'region', 'aria-label': 'Your campaign link' }), status = liveLine(), ul = h('ul', { class: 'grb-checks' }), ga = h('p', { class: 'grb-ga' });
  out.addEventListener('copy', e => { if (now.url) { e.clipboardData.setData('text/plain', now.url); e.preventDefault(); } });
  const qrBox = h('div', { class: 'grb-qr' });
  const actions = [];
  const draw = () => {
    const r = buildUrl(s.url, s, opts()); now = r;
    const need = ['source', 'medium', 'campaign'].filter(k => !clean(s[k]));
    const ready = !r.error && !need.length;
    actions.forEach(b => b.setAttribute('aria-disabled', String(!ready)));
    if (r.error) { out.replaceChildren(h('span', { class: 'grb-ph' }, 'Your link appears here.')); status.set(s.url ? r.error : 'Start with the page address.', s.url ? 'err' : ''); }
    else {
      out.replaceChildren(h('span', {}, r.base), ...(r.kept ? [h('span', {}, '?' + r.kept)] : []), ...r.parts.map(([k, v], i) => h('span', { class: 'grb-p ' + k }, (i || r.kept ? '&' : '?') + k + '=', h('b', {}, encode(v)))), r.hash ? h('span', {}, r.hash) : '');
      status.set(need.length ? `Add ${need.map(k => 'campaign ' + (k === 'campaign' ? 'name' : k)).join(', ')} to finish the link.` : `Link ready, ${r.url.length} characters.`, need.length ? 'warn' : 'ok');
    }
    const src = tidy(s.source, opts()), med = tidy(s.medium, opts()), ch = channel(src, med, tidy(s.campaign, opts()));
    ga.replaceChildren(...(ch ? ['Likely GA4 channel: ', h('b', {}, ch)] : []));
    const notes = [];
    if (ch === 'Unassigned') notes.push({ s: 'warn', t: 'GA4 may not group this medium. Common values are cpc, paid_social, social, email, affiliate, referral and sms.' });
    if (!s.lower && [s.source, s.medium, s.campaign].some(v => /[A-Z]/.test(v))) notes.push({ s: 'warn', t: 'GA4 is case sensitive: Email and email are counted separately.' });
    if (/[^\s/]+@[^\s/]+\.[a-z]{2,}/i.test([s.source, s.campaign, s.content, s.term, s.url].join(' '))) notes.push({ s: 'err', t: 'There seems to be an email address in the link. Do not put personal data in URLs.' });
    if (s.source === 'partner_name') notes.push({ s: 'warn', t: 'Replace partner_name with the name of your partner.' });
    if (src === 'google' && med === 'cpc') notes.push({ s: 'info', t: 'If Google Ads auto-tagging is on and the account is linked to GA4, you may not need manual tags.' });
    if (r.url && r.url.length > 2000) notes.push({ s: 'warn', t: 'Very long links can break in some apps. Shorten the values.' });
    checklist(ul, notes);
    drawQr(ready ? r.url : '');
  };
  function drawQr(url) {
    if (url === qrFor) return; qrFor = url;
    if (!url) { qrBox.replaceChildren(h('p', { class: 'help' }, 'The QR code appears once the link is complete.')); return; }
    try {
      const c = qrCanvas(url, 360); c.setAttribute('role', 'img'); c.setAttribute('aria-label', 'QR code for your campaign link');
      qrBox.replaceChildren(c, h('div', { class: 'grb-bar' },
        btn('QR as PNG', () => qrCanvas(url, 1200).toBlob(b => saveBlob(b, 'campaign-qr.png')), { ic: 'download' }),
        btn('QR as SVG', () => saveBlob(new Blob([qrSvg(url)], { type: 'image/svg+xml' }), 'campaign-qr.svg'), { ic: 'download' })),
        h('p', { class: 'help' }, 'Scan it with a phone before you print it.'));
    } catch (e) { qrBox.replaceChildren(h('p', { class: 'err-t' }, 'This link is too long for a QR code. Shorten the values.')); }
  }
  const linkNow = () => (now.url && ['source', 'medium', 'campaign'].every(k => clean(s[k])) ? now.url : '');

  // ---- history ----
  const hist = h('ol', { class: 'grb-rows' }), hsum = liveLine();
  const drawHist = () => {
    histBar.hidden = !s.history.length;
    hsum.set(s.history.length ? `${s.history.length} saved link${s.history.length === 1 ? '' : 's'}` : 'No saved links yet. Save or copy a link and it is kept on this device.', '');
    hist.replaceChildren(...s.history.map((x, i) => h('li', {}, h('div', { class: 'grb-row-h' }, h('b', {}, `${x.f.campaign || 'No campaign'} (${x.f.source} / ${x.f.medium})`)), h('span', { class: 'grb-row-u' }, x.url), h('span', { class: 'grb-row-m' }, x.at),
      h('div', { class: 'grb-bar' }, copyButton(x.url, 'Copy'), btn('Use again', () => { Object.assign(s, x.f); store.save(slug, s); redraw(); announce('Link loaded into the form.'); }, { 'aria-label': 'Use again: ' + x.f.campaign }), btn('Delete', () => { s.history.splice(i, 1); store.save(slug, s); drawHist(); announce('Link deleted.'); }, { ic: 'trash', 'aria-label': 'Delete ' + x.f.campaign })))));
  };
  const histBar = h('div', { class: 'grb-bar' });
  const remember = () => {
    const url = linkNow(); if (!url) return false;
    s.history = [{ url, at: new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' }), f: Object.fromEntries(['url', 'preset', ...KEYS.map(k => k[0])].map(k => [k, s[k]])) }, ...s.history.filter(x => x.url !== url)].slice(0, 100);
    store.save(slug, s); drawHist(); return true;
  };

  // ---- bulk ----
  const blist = h('ol', { class: 'grb-rows' }), bsum = liveLine();
  const bulkBar = h('div', { class: 'grb-bar' });
  const drawBulk = () => {
    const picked = new Set(s.picked.split(',').filter(Boolean));
    const chosen = [...PRESETS.filter(p => picked.has(p[0])).map(p => ({ name: p[1], source: p[2], medium: p[3], content: s.content })),
      ...lines(s.custom).slice(0, 100).map(l => { const [a, b, c] = l.split(/[,\t]/).map(x => x.trim()); return { name: l, source: a, medium: b, content: c || s.content }; }).filter(x => x.source && x.medium)];
    const skipped = lines(s.custom).filter(l => { const [a, b] = l.split(/[,\t]/).map(x => x.trim()); return !a || !b; }).length;
    const err = buildUrl(s.url, {}, opts()).error;
    bulk = err || !clean(s.campaign) ? [] : chosen.map(c => ({ name: c.name, r: buildUrl(s.url, { ...s, source: c.source, medium: c.medium, content: c.content }, opts()) }));
    bsum.set(err || !clean(s.campaign) ? 'Enter the page address and campaign name above to build the set.' : `${bulk.length} link${bulk.length === 1 ? '' : 's'} built${skipped ? `. ${skipped} custom line${skipped === 1 ? '' : 's'} skipped: write source, medium.` : ''}`, skipped ? 'warn' : '');
    bulkBar.hidden = !bulk.length;
    blist.replaceChildren(...bulk.map(x => h('li', {}, h('div', { class: 'grb-row-h' }, h('b', {}, x.name), copyButton(x.r.url, 'Copy')), h('span', { class: 'grb-row-u' }, x.r.url))));
  };
  const picks = h('div', { class: 'grb-chips', role: 'group', 'aria-label': 'Channels in the set' }, PRESETS.filter(p => p[0] !== 'affiliate').map(([id, name]) => h('button', { class: 'bz-chip', type: 'button', 'aria-pressed': String(s.picked.split(',').includes(id)), onclick: e => { const set = new Set(s.picked.split(',').filter(Boolean)); set.has(id) ? set.delete(id) : set.add(id); s.picked = [...set].join(','); e.currentTarget.setAttribute('aria-pressed', String(set.has(id))); store.save(slug, s); drawBulk(); } }, name)));

  const update = key => {
    if (key === 'source' || key === 'medium') { s.preset = ''; presets.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', 'false')); }
    store.save(slug, s); draw(); clearTimeout(bulkTimer); bulkTimer = setTimeout(drawBulk, 150);
  };
  const B = binder(s, update);
  const srcEl = B.text('source', 'Campaign source', { placeholder: 'google, newsletter', help: 'Where the visitor comes from.' });
  const medEl = B.text('medium', 'Campaign medium', { placeholder: 'cpc, email, social', help: 'The type of traffic.' });
  const presets = h('div', { class: 'grb-chips', role: 'group', 'aria-label': 'Channel presets' }, PRESETS.map(([id, name, source, medium]) => h('button', { class: 'bz-chip', type: 'button', 'aria-pressed': String(s.preset === id), onclick: () => {
    s.preset = id; s.source = source; s.medium = medium; srcEl.querySelector('input').value = source; medEl.querySelector('input').value = medium;
    presets.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.textContent === name))); update();
  } }, name)));

  const copy = copyButton(() => { const u = linkNow(); if (u) remember(); else status.set(now.error || 'Fill in the page address, source, medium and campaign name first.', 'err'); return u; }, 'Copy link', 'btn btn-primary');
  const saveBtn = btn('Save to history', () => { if (remember()) announce('Link saved.'); else status.set(now.error || 'Fill in the page address, source, medium and campaign name first.', 'err'); }, { ic: 'check' });
  actions.push(copy, saveBtn);

  container.replaceChildren(h('div', { class: 'grb' },
    sampleBar(() => { Object.assign(s, SAMPLE); store.save(slug, s); redraw(); announce('Sample data loaded.'); }, () => { store.save(slug, { ...BLANK(), history: s.history }); redraw(); }),
    h('div', { class: 'bz-grid' },
      h('div', { class: 'bz-form' },
        card('Page and channel', B.text('url', 'Page address', { type: 'url', placeholder: 'https://www.example.com/sale' }), h('div', {}, h('p', { class: 'grb-t' }, 'Channel presets'), presets), h('div', { class: 'bz-2' }, srcEl, medEl)),
        card('Campaign', B.text('campaign', 'Campaign name', { placeholder: 'spring_sale' }),
          h('div', { class: 'bz-2' }, B.text('content', 'Content (optional)', { help: 'Tells two ads or buttons apart.' }), B.text('term', 'Term (optional)', { help: 'Paid keyword.' })),
          B.text('id', 'Campaign ID (optional)'),
          h('div', { class: 'bz-2' }, B.tick('lower', 'Make values lowercase'), B.pick('space', 'Replace spaces with', [['_', 'Underscore _'], ['-', 'Hyphen -'], ['keep', 'Keep spaces (encoded)']])))),
      h('div', { class: 'bz-side grb-flow' },
        card('Your link', out, status, ga, h('div', { class: 'grb-bar' }, copy, saveBtn), ul),
        card('QR code', qrBox))),
    card('Bulk links for several channels', h('p', { class: 'help' }, 'Uses the page address and campaign above with each channel you pick.'), picks,
      B.area('custom', 'Extra channels, one per line: source, medium, content (optional)', { rows: 3, placeholder: 'creator_maya, influencer', spellcheck: false }), bsum,
      (bulkBar.append(copyButton(() => bulk.map(x => x.r.url).join('\n'), 'Copy all links'), btn('Download CSV', () => { if (!bulk.length) { bsum.set('Nothing to download yet. Enter the page address and campaign name.', 'err'); return; } saveBlob(csvBlob([CSV_HEAD, ...bulk.map(x => csvRow(x.name, x.r))]), 'utm-links.csv'); }, { ic: 'download' })), bulkBar), blist),
    card('Saved links', hsum, (histBar.append(
      btn('Download history CSV', () => { if (!s.history.length) { hsum.set('Nothing to download yet. Save a link first.', 'err'); return; } saveBlob(csvBlob([CSV_HEAD, ...s.history.map(x => { const q = new URL(x.url).searchParams; return [x.f.campaign, x.url, ...KEYS.map(([, k]) => q.get(k) || '')]; })]), 'utm-history.csv'); }, { ic: 'download' }),
      btn('Delete all', () => { if (s.history.length && confirm('Delete every saved link?')) { s.history = []; store.save(slug, s); drawHist(); } }, { ic: 'trash' })), histBar), hist)));
  draw(); drawBulk(); drawHist();
}
