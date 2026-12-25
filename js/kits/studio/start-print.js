// Start screen for the flyer and poster makers: a split hero (headline, one gold "Start designing" button, a featured template shown
// large) and a gallery of every template below it. The screen takes its natural height, so only the page scrolls.
// Used by printConfig() in flyer.js: cfg.start = printStart({ kind, cats, items, pages, defaultPage }).
import { h } from '../../core.js';
import { renderSVG } from './render.js';
import { enter, displayVar, styleTabs, revealEditor } from './start-kit.js';

const COPY = {
  flyer: { what: 'flyer', head: 'Design your flyer', lead: 'Start from a premium template, change every word, photo and color, then export a print-ready PDF. Designing is free, and you see the price before you export.', start: 'Start designing', blank: 'Start from a blank page' },
  poster: { what: 'poster', head: 'Design your poster', lead: 'Pick a designer template in any size up to 24 by 36 inches, change anything, then export print-ready files. Designing is free, and you see the price before you export.', start: 'Start designing', blank: 'Start from a blank page' },
  post: { what: 'post', head: 'Design your post', lead: 'Pick a template, change every word, photo and color, then save it at the right size for Instagram, Facebook, X or Pinterest. Designing is free, and you see the price before you export.', start: 'Start designing', blank: 'Start from a blank post' },
  story: { what: 'story', head: 'Design your story', lead: 'Pick a vertical template for stories, reels or TikTok and make it yours. The layouts leave room at the top and bottom for the app\'s own bars. Designing is free, and you see the price before you export.', start: 'Start designing', blank: 'Start from a blank story' },
  banner: { what: 'banner', head: 'Design your banner', lead: 'Make a cover for YouTube, Facebook, LinkedIn, X or your website, with the important parts kept where every screen shows them. Designing is free, and you see the price before you export.', start: 'Start designing', blank: 'Start from a blank banner' },
  menu: { what: 'menu', head: 'Design your menu', lead: 'Start from a restaurant, cafe or bar menu, type in your dishes and prices, then export a print-ready PDF. Designing is free, and you see the price before you export.', start: 'Start designing', blank: 'Start from a blank menu' },
};

export function printStart(o) {
  const copy = COPY[o.kind] || COPY.flyer, items = o.items || [], cats = o.cats || [];
  return function start(el, api) {
    const uid = 'stp' + Math.random().toString(36).slice(2, 7);
    const st = { cat: 'all', limit: 60 };
    const urls = new Set(), cache = new Map(); let io = null, queue = Promise.resolve();
    const catLabel = id => (cats.find(c => c.id === id) || {}).label || '';
    const pageOf = t => api.actions.templatePage(t.page) || api.project().page;

    const thumb = t => {
      if (cache.has(t.id)) return cache.get(t.id);
      const pr = (async () => {
        const built = api.actions.buildTemplate(t), pg = pageOf(t);
        const proj = { v: 1, id: 'thumb', tool: o.kind, name: t.name, page: { w: pg.w, h: pg.h, bleed: 0, unit: pg.unit || 'px', presetId: pg.presetId || 'custom' }, bg: built.bg, els: built.els, meta: {} };
        const out = await renderSVG(proj, { forThumb: true }); const u = URL.createObjectURL(new Blob([out.svg], { type: 'image/svg+xml' })); urls.add(u); return { u, w: pg.w, h: pg.h };
      })(); cache.set(t.id, pr); return pr;
    };
    const fill = (box, t) => { queue = queue.then(() => thumb(t)).then(r => { if (!box.isConnected) return; box.style.aspectRatio = `${r.w} / ${r.h}`; box.replaceChildren(h('img', { src: r.u, alt: '', draggable: 'false' })); box.classList.add('ready'); }).catch(e => { console.error(e); }); };

    const wide = () => api.container.clientWidth > 700;
    function use(t) {
      api.applyTemplate(t); api.closeStart(); revealEditor(api); api.fit();
      api.toast(`Loaded "${t.name}". Click any text to edit it.`, { ms: 4200 });
      if (wide()) api.openPanel('templates');
    }
    function blank() {
      const pg = (o.pages || []).find(p => p.id === sel.value);
      if (pg && pg.id !== (api.project().page || {}).presetId) api.setPage({ w: pg.w, h: pg.h, unit: pg.unit, presetId: pg.id, dpi: pg.dpi }, { scale: false });
      api.closeStart(); revealEditor(api); api.fit(); if (wide()) api.openPanel('text');
    }

    // ---- hero
    const featured = items.find(t => t.id === o.featured) || items.find(t => /luxury|premium|minimal/.test((t.tags || []).join(' ') + ' ' + t.cat)) || items[0], second = items.find(t => t !== featured && t.cat !== featured.cat) || items[1];
    const goBtn = h('button', { type: 'button', class: 'lx-go' }, copy.start);
    goBtn.addEventListener('click', () => { if (featured) use(featured); else blank(); });
    const sel = h('select', { class: 'lx-in lx-sizesel', id: uid + 's', 'aria-label': 'Page size for a blank page' }, (o.pages || []).map(p => h('option', { value: p.id, selected: p.id === o.defaultPage }, p.label)));
    const blankBtn = h('button', { type: 'button', class: 'lx-link' }, copy.blank); blankBtn.addEventListener('click', blank);
    const show = t => { const box = h('span', { class: 'lx-pg-box' }); fill(box, t); return box; };
    const front = featured ? h('button', { type: 'button', class: 'lx-pg lx-pg-front', 'aria-label': `Start with the template ${featured.name}` }, show(featured)) : null;
    if (front) front.addEventListener('click', () => use(featured));
    const back = second ? h('span', { class: 'lx-pg lx-pg-back', 'aria-hidden': 'true' }, show(second)) : null;
    const hero = h('section', { class: 'lx-hero lx-split', 'aria-labelledby': uid + 'h' },
      h('div', { class: 'lx-copy' },
        h('h2', { class: 'lx-h', id: uid + 'h' }, copy.head),
        h('p', { class: 'lx-lead' }, copy.lead),
        h('div', { class: 'lx-cta-row' }, goBtn),
        h('div', { class: 'lx-quiet lx-quiet-row' }, blankBtn, h('label', { class: 'lx-inline', for: uid + 's' }, h('span', {}, 'Page size'), sel))),
      h('div', { class: 'lx-show' }, back, front));

    // ---- gallery
    const tabs = styleTabs({ label: `${copy.what} categories`, onPick: id => { st.cat = id; drawTabs(); drawGrid(); } });
    const grid = h('ul', { class: 'lx-grid lx-grid-pg' });
    const gh = h('h3', { class: 'lx-gh', id: uid + 'g', tabindex: '-1' }, 'Or choose a template');
    const count = h('p', { class: 'lx-count', role: 'status', 'aria-live': 'polite' });
    const visible = () => items.filter(t => st.cat === 'all' || t.cat === st.cat);
    function drawTabs() {
      const n = id => (id === 'all' ? items.length : items.filter(t => t.cat === id).length);
      tabs.set([{ id: 'all', label: 'All', n: n('all') }, ...cats.filter(c => n(c.id)).map(c => ({ id: c.id, label: c.label, n: n(c.id) }))], st.cat);
    }
    function drawGrid() {
      if (io) io.disconnect();
      io = new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) { io.unobserve(e.target); const t = items.find(x => x.id === e.target.dataset.id); if (t) fill(e.target.querySelector('.lx-pg-box'), t); } }, { rootMargin: '400px' });
      const list = visible();
      grid.replaceChildren(...list.map(t => {
        const b = h('button', { type: 'button', class: 'lx-card lx-card-pg', 'data-id': t.id, 'aria-label': `Use the template ${t.name}, ${catLabel(t.cat)}` },
          h('span', { class: 'lx-stage' }, h('span', { class: 'lx-pg-box' })), h('span', { class: 'lx-cap' }, h('strong', {}, t.name), h('small', {}, catLabel(t.cat))));
        b.addEventListener('click', () => use(t)); io.observe(b); return h('li', {}, b);
      }));
      count.textContent = `${list.length} ${list.length === 1 ? 'template' : 'templates'}`;
    }
    const gal = h('section', { class: 'lx-gal', 'aria-labelledby': uid + 'g' }, h('div', { class: 'lx-gtop' }, h('div', { class: 'lx-gt' }, gh, count)), tabs.el, grid);
    const rootEl = h('div', { class: 'lx lx-print lx-' + o.kind, style: displayVar() }, hero, gal);
    el.replaceChildren(rootEl); enter(rootEl);
    drawTabs(); drawGrid();
  };
}
