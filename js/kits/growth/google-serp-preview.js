// Google search result preview and meta tag generator. Widths are measured on a canvas in the fonts Google's results use.
import { dropAndLink } from '../../linkload.js';
import { h, icon, announce, saveBlob, store, clean, esc, isUrl, card, btn, binder, chips, checklist, liveLine, sampleBar, codeBox, copyButton } from './b-lib.js';
import { parseCSV, csvBlob } from '../pro/lib.js';

// Google publishes no length limit. These are the usual pixel estimates.
export const LIMITS = { title: { desktop: 600, mobile: 620 }, desc: { desktop: 920, mobile: 680 } };
const FONTS = { title: '20px Arial, sans-serif', desc: '14px Arial, sans-serif' };
let ctx;
export function textWidth(text, kind) { ctx ||= document.createElement('canvas').getContext('2d'); ctx.font = FONTS[kind]; return Math.round(ctx.measureText(text).width); }
export function cut(text, kind, max) {
  if (textWidth(text, kind) <= max) return text;
  let lo = 0, hi = text.length;
  while (lo < hi) { const m = Math.ceil((lo + hi) / 2); if (textWidth(text.slice(0, m) + ' ...', kind) <= max) lo = m; else hi = m - 1; }
  let s = text.slice(0, lo);
  if (text[lo] !== ' ' && s.lastIndexOf(' ') > s.length * 0.6) s = s.slice(0, s.lastIndexOf(' '));
  return s.replace(/[\s,;:|\-–—]+$/, '') + ' ...';
}
const words = k => [...new Set(clean(k).toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(w => w.length > 1))];
// -> DOM nodes with the keyword words in <strong>
export function marked(text, keyword) {
  const w = words(keyword); if (!w.length) return [text];
  const re = new RegExp(`(?<![\\p{L}\\p{N}])(${w.sort((a, b) => b.length - a.length).join('|')})(?![\\p{L}\\p{N}])`, 'giu');
  return String(text).split(re).filter(x => x !== '').map(part => (w.includes(part.toLowerCase()) ? h('strong', {}, part) : part));
}
export function keywordState(text, keyword) {
  const k = clean(keyword).toLowerCase(), t = clean(text).toLowerCase(); if (!k) return 'none';
  if (t.includes(k)) return 'phrase';
  const w = words(k), have = new Set(words(t));
  return w.every(x => have.has(x)) ? 'words' : w.some(x => have.has(x)) ? 'some' : 'no';
}

export function crumbs(url) {
  try { const u = new URL(/^https?:\/\//i.test(url) ? url : 'https://' + url); const parts = u.pathname.split('/').filter(Boolean).map(p => { try { return decodeURIComponent(p); } catch (e) { return p; } }); return { host: u.hostname, origin: u.origin, path: parts }; }
  catch (e) { return { host: 'example.com', origin: 'https://example.com', path: [] }; }
}

const BLANK = () => ({ title: '', desc: '', url: '', site: '', keyword: '', date: '', device: '', robots: 'index, follow', ogTitle: '', ogDesc: '', ogImage: '', ogAlt: '', ogType: 'website', twCard: 'summary_large_image', twSite: '', bulk: '' });
const SAMPLE = {
  title: 'Linen Bed Sheets, Stonewashed and Breathable | Harbor & Loom', desc: 'Stonewashed linen bed sheets that stay cool in summer and soften with every wash. Four sizes, nine colors, free returns within 30 days.',
  url: 'https://www.example.com/bedding/linen-bed-sheets', site: 'Harbor & Loom', keyword: 'linen bed sheets', date: '', ogImage: 'https://www.example.com/images/linen-sheets-1200x630.jpg', ogAlt: 'Folded stonewashed linen sheets on a bed', ogType: 'product', twSite: '@harborandloom',
  bulk: 'Title\tDescription\tURL\nLinen Bed Sheets | Harbor & Loom\tStonewashed linen bed sheets that stay cool in summer and soften with every wash.\thttps://www.example.com/bedding/linen-bed-sheets\nHome\t\thttps://www.example.com/\nLinen Duvet Covers in Nine Colors, Stonewashed for Softness, With Hidden Buttons and Corner Ties | Harbor & Loom\tDuvet covers.\thttps://www.example.com/bedding/duvet-covers',
};

export function parseBulk(text) {
  const t = String(text || ''); if (!t.trim()) return [];
  const rows = t.includes('\t') ? t.split(/\r?\n/).filter(l => l.trim()).map(l => l.split('\t')) : parseCSV(t);
  if (rows.length && /^(page |meta |seo )?title$/i.test(clean(rows[0][0]))) rows.shift();
  return rows.slice(0, 500).map(r => ({ title: clean(r[0]), desc: clean(r[1]), url: clean(r[2]) }));
}
export function auditRows(rows) {
  const count = k => rows.reduce((m, r) => (r[k] ? m.set(r[k].toLowerCase(), (m.get(r[k].toLowerCase()) || 0) + 1) : m), new Map());
  const dt = count('title'), dd = count('desc');
  return rows.map(r => {
    const tw = textWidth(r.title, 'title'), dw = textWidth(r.desc, 'desc'), issues = [];
    if (!r.title) issues.push('Title missing'); else { if (tw > LIMITS.title.desktop) issues.push('Title may be cut off'); if (r.title.length < 30) issues.push('Title is short'); if (dt.get(r.title.toLowerCase()) > 1) issues.push('Duplicate title'); }
    if (!r.desc) issues.push('Description missing'); else { if (dw > LIMITS.desc.desktop) issues.push('Description cut on desktop'); else if (dw > LIMITS.desc.mobile) issues.push('Description cut on mobile'); if (r.desc.length < 70) issues.push('Description is short'); if (dd.get(r.desc.toLowerCase()) > 1) issues.push('Duplicate description'); }
    return { ...r, tw, dw, issues };
  });
}

export function metaBlocks(s) {
  const t = clean(s.title), d = clean(s.desc), u = clean(s.url);
  const tag = (attr, name, v) => (v ? `<meta ${attr}="${name}" content="${esc(v)}">` : '');
  const basic = [t && `<title>${esc(t)}</title>`, tag('name', 'description', d), u && `<link rel="canonical" href="${esc(u)}">`, s.robots !== 'index, follow' ? tag('name', 'robots', s.robots) : ''];
  const ot = clean(s.ogTitle) || t, od = clean(s.ogDesc) || d, img = clean(s.ogImage);
  const og = ot || od || img ? [tag('property', 'og:type', s.ogType), tag('property', 'og:title', ot), tag('property', 'og:description', od), tag('property', 'og:url', u), tag('property', 'og:site_name', clean(s.site)), tag('property', 'og:image', img), img ? tag('property', 'og:image:alt', clean(s.ogAlt)) : ''] : [];
  const tw = ot || od || img ? [tag('name', 'twitter:card', s.twCard), tag('name', 'twitter:site', clean(s.twSite) && '@' + clean(s.twSite).replace(/^@/, '')), tag('name', 'twitter:title', ot), tag('name', 'twitter:description', od), tag('name', 'twitter:image', img), img ? tag('name', 'twitter:image:alt', clean(s.ogAlt)) : ''] : [];
  const j = a => a.filter(Boolean).join('\n');
  return { basic: j(basic), og: j(og), twitter: j(tw), all: [j(basic), j(og), j(tw)].filter(Boolean).join('\n\n') };
}

export function mountSerp(container, { slug }) {
  const s = store.load(slug, BLANK());
  let tab = 'all', image = null, rows = [], timer;
  if (!s.device) s.device = (container.clientWidth || 1000) < 600 ? 'mobile' : 'desktop';
  const redraw = (focus = '.grb-top button') => { container.replaceChildren(); mountSerp(container, { slug }); container.querySelector(focus)?.focus(); };

  // ---- result preview ----
  const stage = h('div', { class: 'grb-serp' }), holder = h('div', { class: 'grb-serp-hold' }, stage);
  const fit = () => { const avail = holder.clientWidth - 2, w = s.device === 'desktop' ? 640 : 360; stage.style.width = w + 'px'; stage.style.zoom = avail > 0 ? Math.min(1, avail / w) : 1; };
  if (window.ResizeObserver) new ResizeObserver(fit).observe(holder);
  const device = chips({ label: 'Preview device', choices: [['desktop', 'Desktop'], ['mobile', 'Mobile']], value: s.device, onPick: v => { s.device = v; update(); } });
  const drawSerp = () => {
    const d = s.device, c = crumbs(clean(s.url)), site = clean(s.site) || c.host;
    const title = cut(clean(s.title) || 'Your page title appears here', 'title', LIMITS.title[d]);
    const date = s.date ? new Date(s.date + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) + ' — ' : '';
    const desc = cut(date + (clean(s.desc) || 'Your meta description appears here. Google may write its own snippet from the page text instead.'), 'desc', LIMITS.desc[d]);
    stage.className = 'grb-serp ' + d;
    stage.replaceChildren(
      h('div', { class: 'grb-s-site' }, h('span', { class: 'grb-s-fav', 'aria-hidden': 'true' }, [...site][0].toUpperCase()), h('span', { class: 'grb-s-who' }, h('span', { class: 'grb-s-name' }, site), h('span', { class: 'grb-s-url' }, [c.origin, ...c.path.slice(0, 3)].join(' › ')))),
      h('div', { class: 'grb-s-title' }, title),
      h('div', { class: 'grb-s-desc' }, date ? [h('span', { class: 'grb-s-date' }, date), ...marked(desc.slice(date.length), s.keyword)] : marked(desc, s.keyword)));
    fit();
  };

  // ---- pixel rulers ----
  const ruler = (kind, name) => {
    const el = h('div', { class: 'grb-rulers' });
    el.set = () => {
      const text = clean(s[kind]), prefix = kind === 'desc' && s.date ? 'Mmm 00, 0000 — ' : '', w = text ? textWidth(prefix + text, kind) : 0;
      el.replaceChildren(h('p', { class: 'grb-count' }, `${[...text].length} characters`), ...['desktop', 'mobile'].map(d => {
        const max = LIMITS[kind][d], scale = Math.max(max * 1.2, w), over = w > max, short = !!text && [...text].length < (kind === 'title' ? 30 : 70);
        const state = !text ? '' : over ? 'over' : short ? 'short' : 'ok';
        return h('div', { class: 'grb-ruler ' + state }, h('span', { class: 'grb-r-d' }, d === 'desktop' ? 'Desktop' : 'Mobile'),
          h('span', { class: 'grb-r-track', role: 'img', 'aria-label': `${name} on ${d}: ${w} of about ${max} pixels${over ? ', too long' : ''}` }, h('i', { style: `width:${w / scale * 100}%` }), h('b', { style: `left:${max / scale * 100}%` })),
          h('span', { class: 'grb-r-n' }, `${w} / ${max} px`, over ? h('em', {}, ' cut off') : null));
      }));
    };
    return el;
  };
  const tr = ruler('title', 'Title'), dr = ruler('desc', 'Description');

  // ---- checks ----
  const ul = h('ul', { class: 'grb-checks' }), status = liveLine();
  const checks = () => {
    const t = clean(s.title), d = clean(s.desc), u = clean(s.url), k = clean(s.keyword), out = [];
    const tw = textWidth(t, 'title'), dw = textWidth(d, 'desc');
    if (!t) out.push({ s: 'err', t: 'Add a page title.' });
    else if (tw > LIMITS.title.desktop) out.push({ s: 'warn', t: `The title is about ${tw - LIMITS.title.desktop} px too wide for desktop. Put the important words first.` });
    else if (t.length < 30) out.push({ s: 'warn', t: 'The title is short. There is room to say what makes this page worth opening.' });
    else out.push({ s: 'ok', t: 'The title fits on one desktop line.' });
    if (!d) out.push({ s: 'err', t: 'Add a meta description.' });
    else if (dw > LIMITS.desc.desktop) out.push({ s: 'warn', t: 'The description is likely to be cut off on desktop and mobile.' });
    else if (dw > LIMITS.desc.mobile) out.push({ s: 'warn', t: 'The description fits desktop but is likely to be cut off on mobile.' });
    else if (d.length < 70) out.push({ s: 'warn', t: 'The description is short. Add what the visitor gets on this page.' });
    else out.push({ s: 'ok', t: 'The description fits desktop and mobile.' });
    if (!k) out.push({ s: 'info', t: 'Enter a target keyword to check where it appears.' });
    else {
      const a = keywordState(t, k), b = keywordState(d, k);
      out.push(a === 'phrase' ? (t.toLowerCase().indexOf(k.toLowerCase()) <= 30 ? { s: 'ok', t: 'The keyword is near the start of the title.' } : { s: 'warn', t: 'The keyword is in the title, but late. Move it closer to the start.' }) : a === 'words' ? { s: 'ok', t: 'All keyword words are in the title.' } : { s: 'warn', t: a === 'some' ? 'Only part of the keyword is in the title.' : 'The keyword is not in the title.' });
      out.push(b === 'phrase' || b === 'words' ? { s: 'ok', t: 'The keyword is in the description.' } : { s: 'warn', t: 'The full keyword is not in the description.' });
      const slugText = crumbs(u).path.join(' ').replace(/[-_]+/g, ' ');
      if (u) out.push(['phrase', 'words'].includes(keywordState(slugText, k)) ? { s: 'ok', t: 'The keyword is in the URL.' } : { s: 'info', t: 'The keyword is not in the URL. Only change a live URL if you also redirect the old one.' });
    }
    if (!u) out.push({ s: 'warn', t: 'Add the page URL to get a canonical tag.' });
    else if (!isUrl(u)) out.push({ s: 'err', t: 'Write the full URL, starting with https://.' });
    else if (!/^https:/i.test(u)) out.push({ s: 'warn', t: 'The URL does not use https.' });
    if (s.robots.startsWith('noindex')) out.push({ s: 'warn', t: 'noindex is on. This page is asked to stay out of search results.' });
    checklist(ul, out);
    if (!t && !d) { checklist(ul, []); status.set('Add a title and description to run the checks.', ''); return; }
    const errs = out.filter(x => x.s === 'err').length, warns = out.filter(x => x.s === 'warn').length;
    status.set(errs ? `${errs} to fix, ${warns} to improve` : warns ? `${warns} to improve` : 'All checks passed', errs ? 'err' : warns ? 'warn' : 'ok');
  };

  // ---- tags + social ----
  const code = codeBox('Generated meta tags'), social = h('div', { class: 'grb-social' });
  const drawCode = () => { code.textContent = metaBlocks(s)[tab] || 'Fill in a title or description and the tags appear here.'; };
  const tabs = chips({ label: 'Tags to show', choices: [['all', 'All tags'], ['basic', 'Basic meta'], ['og', 'Open Graph'], ['twitter', 'X (Twitter)']], value: tab, onPick: v => { tab = v; drawCode(); } });
  const drawSocial = () => {
    const c = crumbs(clean(s.url)), t = clean(s.ogTitle) || clean(s.title) || 'Page title', d = clean(s.ogDesc) || clean(s.desc) || 'Page description';
    const pic = () => (image ? h('img', { src: image.url, alt: clean(s.ogAlt) || 'Your chosen share image' }) : h('span', { class: 'grb-noimg' }, icon('img2pdf'), 'Choose an image to see it here'));
    const small = s.twCard === 'summary';
    social.replaceChildren(
      h('figure', {}, h('figcaption', {}, 'Facebook and LinkedIn style'), h('div', { class: 'grb-og' }, h('div', { class: 'grb-og-img' }, pic()), h('div', { class: 'grb-og-t' }, h('span', {}, c.host), h('b', {}, t), h('p', {}, d)))),
      h('figure', {}, h('figcaption', {}, 'X style'), small
        ? h('div', { class: 'grb-x small' }, h('div', { class: 'grb-og-img' }, pic()), h('div', { class: 'grb-og-t' }, h('span', {}, c.host), h('b', {}, t), h('p', {}, d)))
        : h('div', { class: 'grb-x' }, h('div', { class: 'grb-og-img' }, pic(), h('span', { class: 'grb-x-t' }, t)), h('span', { class: 'grb-x-d' }, 'From ' + c.host))));
  };
  const imgInfo = h('p', { class: 'help', role: 'status' }, 'The file is only shown in this preview. Put its public web address in the image URL box.');
  const imgIn = h('input', { type: 'file', class: 'grb-file', accept: 'image/png,image/jpeg,image/webp,image/gif', 'aria-label': 'Preview image from your device' });
  imgIn.addEventListener('change', () => {
    const f = imgIn.files[0]; if (!f) return;
    const url = URL.createObjectURL(f), im = new Image();
    im.onload = () => { if (image) URL.revokeObjectURL(image.url); image = { url }; imgInfo.textContent = `${im.naturalWidth} x ${im.naturalHeight} px. ${im.naturalWidth >= 1200 && Math.abs(im.naturalWidth / im.naturalHeight - 1.91) < 0.06 ? 'A good share image size.' : '1200 x 630 px is the usual size; other shapes are cropped.'}`; drawSocial(); };
    im.onerror = () => { URL.revokeObjectURL(url); imgInfo.textContent = 'That image could not be opened. Choose a JPG, PNG, WebP or GIF.'; };
    im.src = url;
  });

  // ---- bulk ----
  const list = h('ol', { class: 'grb-rows' }), bsum = liveLine();
  const drawBulk = () => {
    rows = auditRows(parseBulk(s.bulk));
    const bad = rows.filter(r => r.issues.length).length;
    bsum.set(rows.length ? `${rows.length} page${rows.length === 1 ? '' : 's'} checked, ${bad} with something to fix` : '', bad ? 'warn' : 'ok');
    list.replaceChildren(...rows.map(r => h('li', {},
      h('div', { class: 'grb-row-h' }, h('b', {}, r.title || 'No title'), btn('Edit', () => { s.title = r.title; s.desc = r.desc; s.url = r.url; store.save(slug, s); redraw('.bz-form input'); announce('Row loaded into the editor.'); }, { 'aria-label': 'Edit ' + (r.title || r.url || 'row') })),
      r.url ? h('span', { class: 'grb-row-u' }, r.url) : null,
      h('span', { class: 'grb-row-m' }, `Title ${r.tw} px, description ${r.dw} px`),
      h('span', { class: 'grb-tags' }, r.issues.length ? r.issues.map(i => h('em', {}, i)) : h('em', { class: 'ok' }, 'No issues')))));
  };
  const csvIn = h('input', { type: 'file', class: 'grb-file', accept: '.csv,.tsv,.txt,text/csv', 'aria-label': 'Upload a CSV of titles and descriptions' });
  const B = binder(s, key => update(key));
  const bulkField = B.area('bulk', 'One page per line: title, description, URL', { rows: 5, spellcheck: false, placeholder: 'Copy three columns from a spreadsheet and paste them here', help: 'Paste from a spreadsheet, or use comma separated values with quotes around text that contains commas.' });
  csvIn.addEventListener('change', async () => { const f = csvIn.files[0]; if (!f) return; if (f.size > 2e6) { bsum.set('That file is larger than 2 MB.', 'err'); return; } s.bulk = await f.text(); bulkField.querySelector('textarea').value = s.bulk; csvIn.value = ''; update('bulk'); });
  const dl = btn('Download report CSV', () => { if (!rows.length) { bsum.set('Paste at least one page first.', 'err'); return; } saveBlob(csvBlob([['Title', 'Description', 'URL', 'Title px', 'Description px', 'Issues'], ...rows.map(r => [r.title, r.desc, r.url, r.tw, r.dw, r.issues.join('; ')])]), 'title-description-check.csv'); }, { ic: 'download' });

  function update(key) {
    dl.hidden = !String(s.bulk).trim();
    clearTimeout(timer);
    store.save(slug, s);
    if (key === 'bulk') { timer = setTimeout(drawBulk, 200); return; }
    drawSerp(); tr.set(); dr.set(); checks(); drawCode(); drawSocial();
  }

  container.replaceChildren(h('div', { class: 'grb' },
    sampleBar(() => { Object.assign(s, SAMPLE); store.save(slug, s); redraw(); announce('Sample data loaded.'); }, () => { store.save(slug, BLANK()); redraw(); }),
    h('section', { class: 'card grb-card grb-stage', 'aria-label': 'Search result preview' }, h('div', { class: 'grb-head' }, h('h2', {}, 'Search result preview'), device), holder,
      h('p', { class: 'help' }, 'An estimate. Google publishes no length limit, cuts text to fit the screen, and can rewrite your title or description.')),
    h('div', { class: 'bz-grid' },
      h('div', { class: 'bz-form' }, card('Your page',
        h('div', {}, B.text('title', 'Page title'), tr), h('div', {}, B.area('desc', 'Meta description'), dr),
        B.text('url', 'Page URL', { type: 'url', placeholder: 'https://www.example.com/page' }),
        h('div', { class: 'bz-2' }, B.text('site', 'Site name', { placeholder: 'Your brand' }), B.text('keyword', 'Target keyword')),
        h('div', { class: 'bz-2' }, B.text('date', 'Date in snippet (optional)', { type: 'date' }), B.pick('robots', 'Search engine indexing', [['index, follow', 'Index, follow'], ['noindex, follow', 'No index, follow'], ['index, nofollow', 'Index, no follow'], ['noindex, nofollow', 'No index, no follow']])))),
      h('div', { class: 'bz-side' }, card('Checks', status, ul))),
    card('Meta tags and social cards',
      h('div', { class: 'bz-2' }, B.text('ogImage', 'Share image URL', { type: 'url', placeholder: 'https://.../image-1200x630.jpg' }), B.text('ogAlt', 'Image description (alt text)')),
      dropAndLink(imgIn, h('div', { class: 'grb-pick' }, h('span', { class: 'grb-t' }, 'Preview an image from your device'), imgIn, imgInfo)),
      h('details', { class: 'grb-more' }, h('summary', {}, 'Social options'),
        h('div', { class: 'bz-2' }, B.text('ogTitle', 'Social title (if different)'), B.text('ogDesc', 'Social description (if different)')),
        h('div', { class: 'bz-3' }, B.pick('ogType', 'Open Graph type', ['website', 'article', 'product', 'profile']), B.pick('twCard', 'X card', [['summary_large_image', 'Large image'], ['summary', 'Small image']]), B.text('twSite', 'X handle', { placeholder: '@brand' }))),
      social,
      h('div', { class: 'grb-head' }, tabs, copyButton(() => metaBlocks(s)[tab], 'Copy tags')), code,
      h('p', { class: 'help' }, 'Paste these inside the <head> of your page. Social previews above are approximations.')),
    card('Bulk check', bulkField, dropAndLink(csvIn, h('div', {}, h('div', { class: 'grb-bar' }, h('label', { class: 'grb-t' }, 'Or upload a CSV ', csvIn), dl))), bsum, list)));
  update(); drawBulk();
}
