// Design Studio tool: Free Flyer Maker (slug free-flyer-maker). Also holds printConfig(), the shared recipe poster.js uses
// (print guide tab, desk and wall mockups, the paid export with print-ready PDF, PNG, JPG and SVG).
import { h } from '../../core.js';
import { ic } from './editor-util.js';
import { exportSizes } from './export.js';
import { FLYER_TEMPLATES, FLYER_CATS } from './templates-flyer.js';
import { FLYER_PAGES } from './pages-print.js';
import { openDownloadDialog, standardFormats, slugify, sceneEl, dataUrl } from './export-ui.js';
import { printStart } from './start-print.js';

// a w x h box scaled to sit inside maxW x maxH
const fitBox = (w, hh, maxW, maxH) => { const k = Math.min(maxW / w, maxH / hh); return { w: w * k, h: hh * k }; };
const GUIDE_ICON = '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/><path d="M9 13h6M9 17h4"/>';

// ---------------------------------------------------------------------------------------------------- mockups
export function printMockups(kind) {
  const desk = (svg, p) => {
    const u = dataUrl(svg), b = fitBox(p.page.w, p.page.h, 400, 520), x = 500 - b.w / 2, y = 350 - b.h / 2;
    return sceneEl({ w: 1000, h: 700, label: `${kind === 'poster' ? 'Poster' : 'Flyer'} printed and lying on a desk`, body: `
      <defs><linearGradient id="dk" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#C9D1E8"/><stop offset="1" stop-color="#9CA9CF"/></linearGradient>
        <filter id="ps" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="0" dy="18" stdDeviation="16" flood-color="#141A33" flood-opacity=".38"/></filter>
        <filter id="ps2" x="-10%" y="-10%" width="120%" height="120%"><feDropShadow dx="0" dy="5" stdDeviation="5" flood-color="#141A33" flood-opacity=".3"/></filter></defs>
      <rect width="1000" height="700" fill="url(#dk)"/>
      <g opacity=".5"><rect x="0" y="560" width="1000" height="2" fill="#fff"/><rect x="0" y="120" width="1000" height="2" fill="#fff" opacity=".4"/></g>
      <g transform="rotate(4 ${500} ${350})" filter="url(#ps2)"><rect x="${x + 22}" y="${y + 14}" width="${b.w}" height="${b.h}" fill="#F7F8FC"/></g>
      <g transform="rotate(-3 ${500} ${350})" filter="url(#ps)"><rect x="${x}" y="${y}" width="${b.w}" height="${b.h}" fill="#ffffff"/><image href="${u}" x="${x}" y="${y}" width="${b.w}" height="${b.h}" preserveAspectRatio="xMidYMid meet"/></g>
      <g filter="url(#ps2)"><rect x="770" y="120" width="190" height="16" rx="8" fill="#1B2342" transform="rotate(-24 865 128)"/><rect x="770" y="120" width="36" height="16" rx="8" fill="#C9A25B" transform="rotate(-24 865 128)"/></g>
      <g filter="url(#ps2)"><circle cx="150" cy="570" r="62" fill="#F1F3FA"/><circle cx="150" cy="570" r="48" fill="#3A4470"/><circle cx="150" cy="570" r="40" fill="#252C4F"/><path d="M208 570h30a14 14 0 0 1 0 28h-34" fill="none" stroke="#F1F3FA" stroke-width="10" stroke-linecap="round"/></g>` });
  };
  const wall = (svg, p) => {
    const u = dataUrl(svg), b = fitBox(p.page.w, p.page.h, 330, 440), x = 500 - b.w / 2 - 14, y = 300 - b.h / 2 - 14, fw = b.w + 28, fh = b.h + 28;
    return sceneEl({ w: 1000, h: 700, label: `${kind === 'poster' ? 'Poster' : 'Flyer'} in a frame on a wall`, body: `
      <defs><linearGradient id="wl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#E7EAF4"/><stop offset="1" stop-color="#D5DAEA"/></linearGradient>
        <filter id="fs" x="-20%" y="-10%" width="140%" height="140%"><feDropShadow dx="0" dy="16" stdDeviation="14" flood-color="#141A33" flood-opacity=".3"/></filter></defs>
      <rect width="1000" height="700" fill="url(#wl)"/><rect y="560" width="1000" height="140" fill="#B9C1DA"/><rect y="556" width="1000" height="8" fill="#CBD1E6"/>
      <g filter="url(#fs)"><rect x="${x}" y="${y}" width="${fw}" height="${fh}" fill="#1B2342"/><rect x="${x + 10}" y="${y + 10}" width="${fw - 20}" height="${fh - 20}" fill="#F7F8FC"/>
        <image href="${u}" x="${x + 14}" y="${y + 14}" width="${b.w}" height="${b.h}" preserveAspectRatio="xMidYMid meet"/></g>
      <g><rect x="330" y="540" width="340" height="26" rx="6" fill="#2C3566"/><rect x="350" y="566" width="14" height="90" fill="#2C3566"/><rect x="636" y="566" width="14" height="90" fill="#2C3566"/>
        <rect x="395" y="486" width="46" height="54" rx="8" fill="#F1F3FA"/><path d="M418 486c-10-34 8-58 28-70-4 28 6 44-6 70z" fill="#5A6DE8"/><path d="M418 486c-4-26-24-40-40-44 4 24 18 36 30 44z" fill="#3748CF"/>
        <rect x="560" y="506" width="70" height="34" rx="4" fill="#C9A25B"/><rect x="566" y="494" width="58" height="12" rx="3" fill="#EBD093"/></g>` });
  };
  const stack = (svg, p) => {
    const u = dataUrl(svg), b = fitBox(p.page.w, p.page.h, 300, 400);
    const sheet = (cx, cy, rot, op) => `<g transform="rotate(${rot} ${cx} ${cy})" filter="url(#ps3)" opacity="${op}"><rect x="${cx - b.w / 2}" y="${cy - b.h / 2}" width="${b.w}" height="${b.h}" fill="#fff"/><image href="${u}" x="${cx - b.w / 2}" y="${cy - b.h / 2}" width="${b.w}" height="${b.h}" preserveAspectRatio="xMidYMid meet"/></g>`;
    return sceneEl({ w: 1000, h: 640, label: 'Three printed copies fanned out on a table', body: `
      <defs><linearGradient id="tb" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2A3358"/><stop offset="1" stop-color="#141A33"/></linearGradient>
        <filter id="ps3" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="0" dy="14" stdDeviation="12" flood-color="#000" flood-opacity=".5"/></filter></defs>
      <rect width="1000" height="640" fill="url(#tb)"/>${sheet(330, 330, -9, 1)}${sheet(680, 330, 9, 1)}${sheet(505, 310, 0, 1)}` });
  };
  return kind === 'poster'
    ? [{ id: 'wall', label: 'On a wall', render: wall }, { id: 'desk', label: 'On a desk', render: desk }]
    : [{ id: 'desk', label: 'On a desk', render: desk }, { id: 'stack', label: 'Handouts', render: stack }, { id: 'wall', label: 'In a frame', render: wall }];
}

// ---------------------------------------------------------------------------------------------------- print guide tab
function guideTab(kind) {
  return (panel, api) => {
    const sizeBox = h('div', { class: 'st-pg-sizes' });
    const sec = (title, ...kids) => h('section', { class: 'st-sec' }, h('h3', { class: 'st-sec-h' }, title), ...kids);
    const paint = () => {
      const p = api.project(), sizes = exportSizes(p), inch = p.page.unit !== 'px';
      sizeBox.replaceChildren(h('p', { class: 'st-hint' }, inch ? `Your page is ${(p.page.w / 100).toFixed(2).replace(/\.?0+$/, '')} x ${(p.page.h / 100).toFixed(2).replace(/\.?0+$/, '')} inches. These are the picture sizes you can download:` : `Your page is ${Math.round(p.page.w)} x ${Math.round(p.page.h)} pixels, made for screens and social media. These are the picture sizes you can download:`),
        h('ul', { class: 'st-pg-list' }, sizes.map(s => h('li', {}, h('strong', {}, s.base), h('span', {}, `${s.pxW} x ${s.pxH} px` + (inch ? `, ${s.dpi} dpi` : '') + (s.capped ? ' (reduced to fit your browser)' : ''))))));
    };
    const safe = h('button', { type: 'button', class: 'st-cta st-cta-quiet st-cta-sm' }, ic('focus'), 'Show or hide safe margins');
    safe.addEventListener('click', () => { const on = !api.canvas.settings.safe; api.canvas.setSetting('safe', on); api.store.emit('view'); api.toast(on ? 'Safe margins shown. Keep text and logos inside them.' : 'Safe margins hidden'); });
    panel.append(
      sec('Your sizes', sizeBox, h('p', { class: 'st-hint' }, 'The PDF and SVG downloads are vector, so they stay sharp at any print size.')),
      sec('Bleed and trim', h('p', { class: 'st-hint' }, 'Printers cut the paper slightly off-target. Bleed adds 0.125 in of background past the edge so no white line shows. The PDF download can include it.'), h('p', { class: 'st-hint' }, 'Keep important text and logos at least 0.25 in inside the edge, the safe margin.'), safe),
      sec('Crop marks', h('p', { class: 'st-hint' }, 'Small corner lines that show a print shop where to trim. Turn them on in the PDF options when you download. Leave them off for home printing.')),
      sec(kind === 'poster' ? 'Large prints' : 'Home and office printing', h('p', { class: 'st-hint' }, kind === 'poster'
        ? 'Send the PDF to the printer: it is vector, so text and shapes stay crisp at 24 x 36 inches. A picture you add should be at least 150 dpi at its printed size.'
        : 'Print the PDF at 100% (actual size) and turn off "fit to page". Choose a heavier paper for flyers, around 90 to 120 gsm.')),
      sec('QR codes', h('p', { class: 'st-hint' }, 'Use dark code on a light background and keep it at least 0.8 in wide on a flyer, 2 in on a poster. Scan it with your phone before you print.')));
    paint(); api.on('change', d => { if (d && d.kind !== 'live') paint(); });
  };
}

// ---------------------------------------------------------------------------------------------------- shared config
export function printConfig(o) {
  const kind = o.kind, what = kind === 'poster' ? 'poster' : 'flyer';
  const includes = [`Print-ready PDF at the exact size, with bleed and crop marks if you want them`, 'PNG and JPG pictures at the size you choose, with honest pixel sizes', 'SVG vector file', 'Unlimited downloads and edits of this ' + what + ' for 24 hours'];
  return {
    tool: kind, title: o.title, pages: o.pages.filter(p => !p.custom), defaultPage: o.defaultPage,
    templates: { cats: o.cats, items: o.items },
    start: printStart({ kind, cats: o.cats, items: o.items, pages: o.pages.filter(p => !p.custom), defaultPage: o.defaultPage, featured: o.featured }),
    tabs: ['templates', 'text', 'elements', 'uploads', 'background', 'layers'],
    extraTabs: [{ id: 'guide', label: 'Print guide', icon: GUIDE_ICON, mount: guideTab(kind) }],
    mockups: printMockups(kind),
    products: [{ sku: 'export', price: 0.99, title: `Download this ${what}`, blurb: 'PDF, PNG, JPG and SVG, 24 hours', formats: ['PDF', 'PNG', 'JPG', 'SVG'], includes }],
    async onExport(sku, api) {
      const base = slugify(api.project().name, what);
      const std = standardFormats(api, ['pdf', 'png', 'jpg', 'svg'], { defaultSize: o.defaultSize, defaultOn: ['pdf', 'png', 'svg'], bleed: true, cropMarks: false });
      openDownloadDialog(api, { title: `Download your ${what}`, sku: 'export', filename: base, zipName: base + '-files', formats: std.formats, options: std.options, includes });
    },
  };
}

export function flyerConfig() {
  return printConfig({ kind: 'flyer', title: 'Flyer Maker', pages: FLYER_PAGES, defaultPage: 'letter', cats: FLYER_CATS, items: FLYER_TEMPLATES, defaultSize: 'd300', featured: 'winter-edit-private-sale' });
}
export const flyerTool = { slug: 'free-flyer-maker', config: flyerConfig };
export default flyerTool;
