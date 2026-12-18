// Shopify tools, part 1: the checkers that read a store's public pages through our checker service.
// Theme detector, app detector, website platform (CMS) detector, store info, store status and product viewer.
import { registerIcons } from '../core.js';
import { seg } from '../ui.js';
import { SEO } from './shopify-seo.js';
import { h, icon, field, note, panel, api, addressForm, spinner, placeholderBox, pill, kv, resultHead, tableOf, aff, ext, affUrl, money, dateText, ctaStack, ctaShopify, ctaServices, sleekFor, platformCards, CHECKER_TRUST } from './shopify-lib.js';
import { copyButton, downloadButton } from '../ui.js';

registerIcons({
  shtheme: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18"/><path d="M8 9v11"/><circle cx="5.7" cy="6.5" r=".6"/>',
  shapps: '<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><path d="M16.5 13v7M13 16.5h7"/>',
  shcms: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18"/><path d="M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3z"/>',
  shstore: '<path d="M4 9.5 5.5 4h13L20 9.5"/><path d="M4 9.5a2.7 2.7 0 0 0 5.3 0 2.7 2.7 0 0 0 5.4 0 2.7 2.7 0 0 0 5.3 0"/><path d="M5.5 12.5V20h13v-7.5"/><path d="M10 20v-4.5h4V20"/>',
  shstatus: '<path d="M3 12h4l2.5-6 4 12 2.5-6H21"/>',
  shbag: '<path d="M5 8h14l-1 12H6z"/><path d="M9 8V7a3 3 0 0 1 6 0v1"/>',
  shspeed: '<path d="M4.5 17a8.5 8.5 0 1 1 15 0"/><path d="m12 13 4-4"/><circle cx="12" cy="13.5" r="1.2"/>',
  shseo: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m20 20-4.9-4.9"/><path d="m8 10.5 2 2 3.5-4"/>',
});

const TOOL_BASE = 'https://www.ecomswiftllc.com/online-tools/';
const toolLink = (slug, text) => h('a', { href: TOOL_BASE + slug, target: '_top' }, text);

const platformKind = p => (p.isShopify ? 'good' : p.id === 'unknown' ? 'neutral' : 'info');

// ---- common scaffold: address form + results area ----
function checker(container, { label, button, intro, run }) {
  const out = h('div', { class: 'sh-results', 'aria-live': 'polite' });
  const form = addressForm({
    out, label, button,
    onRun: async v => {
      out.replaceChildren(spinner('Reading the site…'));
      const data = await api('scan', { url: v });
      if (data.ok === false) { out.replaceChildren(note(data.message || 'We could not read that site.', 'warn')); return; }
      out.replaceChildren(run(data, v));
      const first = out.querySelector('h2'); if (first) { first.setAttribute('tabindex', '-1'); first.focus({ preventScroll: false }); }
    },
  });
  container.append(panel(null, h('p', { class: 'sh-intro' }, intro), form.el), out);
  out.append(placeholderBox('Enter a store address above to see the result here.'));
}

// A result for a site that is not on Shopify: say what it is, point at the checks that do work on any site, and show what fits that platform.
function notShopify(d, what) {
  const p = d.platform;
  return h('div', {},
    resultHead(`${hostOf(d.url)} does not look like a Shopify store`, `It appears to run on ${p.name}${p.id === 'unknown' ? '. We could not identify the platform from the public page' : ''}. ${what}`, pill(p.name, 'info')),
    p.evidence.length ? panel('What we saw', h('ul', { class: 'sh-list' }, p.evidence.map(e => h('li', {}, e)))) : null,
    h('p', { class: 'sh-more' }, 'These work on any website: ', toolLink('website-speed-checker', 'speed checker'), ', ', toolLink('website-seo-checker', 'SEO checker'), ' and ', toolLink('website-cms-detector', 'platform detector'), '.'),
    ctaStack(...platformCards(p)));
}
const hostOf = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return u; } };
const siteStatus = d => (d.status === 'password' ? 'password' : d.httpStatus >= 400 ? 'error' : 'live');
const statusPill = d => { const k = siteStatus(d); return k === 'live' ? pill('Live', 'good') : k === 'password' ? pill('Password protected', 'warn') : pill(d.httpStatus >= 500 ? 'Server error' : 'Not found or blocked', 'bad'); };

// ======================================================= 1. theme detector
function mountTheme(c) {
  checker(c, {
    label: 'Store web address', button: 'Detect theme',
    intro: 'Type any store address to see which Shopify theme it runs, its version and whether it comes from the Theme Store.',
    run(d) {
      if (!d.platform.isShopify) return notShopify(d, 'The theme detector only works on Shopify stores.');
      const t = d.theme, host = hostOf(d.url);
      if (!t || !t.found) {
        return h('div', {}, resultHead(`${host} is on Shopify`, t ? t.note : 'No theme details are published on this page.', pill(d.platform.headless ? 'Headless storefront' : 'Shopify', 'info')),
          t && t.themeId ? panel('What we found', kv([['Theme ID', String(t.themeId)]])) : null,
          ctaStack(sleekFor(d.apps), ctaServices('We design and build Shopify themes and custom storefronts that look and sell like this one. Contact us for a quote.', 'shopify', 'Want a similar design for your store?')));
      }
      const title = t.storeTheme ? t.storeTheme.name : (t.schemaName || t.themeName);
      const head = resultHead(`${host} uses ${title}`, t.note, t.storeTheme ? pill(t.storeTheme.free ? 'Free Theme Store theme' : 'Paid Theme Store theme', 'good') : pill(t.fromThemeStore ? 'Theme Store theme' : 'Custom or unlisted theme', 'info'));
      const rows = kv([
        ['Theme', t.schemaName || title], ['Version', t.schemaVersion], ['Name inside the store admin', t.themeName],
        ['Theme ID', t.themeId != null ? String(t.themeId) : ''], ['Theme Store ID', t.themeStoreId ? String(t.themeStoreId) : ''],
        ['Status of this theme', t.role === 'main' ? 'Live (published)' : t.role ? `${t.role} (a preview or unpublished copy)` : ''],
      ]);
      const links = t.storeTheme ? h('p', { class: 'sh-actions' }, aff(affUrl(t.storeTheme.url), ['See ', t.storeTheme.name, ' in the Shopify Theme Store', icon('right', 'sm')], 'btn btn-quiet')) : null;
      return h('div', {}, head, panel('Theme details', rows, links),
        h('p', { class: 'sh-more' }, 'Next: ', toolLink('shopify-app-detector', 'see which apps this store uses'), ' or ', toolLink('website-speed-checker', 'test how fast it loads'), '.'),
        ctaStack(sleekFor(d.apps), ctaShopify('own'), ctaServices('We customize and build Shopify themes, whether you want one like this or a faster one. Contact us for a quote.', 'shopify', 'Want a similar design for your store?')));
    },
  });
}

// ======================================================= 2. app detector
function groupBy(list, key) { const m = new Map(); for (const x of list) { if (!m.has(x[key])) m.set(x[key], []); m.get(x[key]).push(x); } return m; }
function mountApps(c) {
  checker(c, {
    label: 'Store web address', button: 'Find apps',
    intro: 'Type any store address to see the apps, widgets and tracking tools its storefront loads.',
    run(d) {
      if (!d.platform.isShopify) return notShopify(d, 'The app detector is built for Shopify stores.');
      const host = hostOf(d.url), apps = d.apps, embeds = d.appEmbeds || [], trk = d.tracking || [];
      const known = new Set(apps.map(a => a.name.toLowerCase()));
      const extra = embeds.filter(e => !apps.some(a => e.handle.includes(a.id.replace(/-.*/, '')) || e.name.toLowerCase().includes(a.name.toLowerCase().split(' ')[0])));
      const total = apps.length + extra.length;
      const head = resultHead(total ? `${host} loads ${total} ${total === 1 ? 'app' : 'apps'} we could name` : `No apps detected on ${host}`,
        total ? 'These are apps whose code appears on the public page. Apps that only work in the store admin, such as most inventory and order tools, cannot be seen from outside.' : 'The page does not load any app we recognise. The store may still use apps that work behind the scenes, or it may be a headless storefront.',
        trk.length ? pill(`${trk.length} tracking ${trk.length === 1 ? 'tool' : 'tools'} also found`, 'info') : null);
      const groups = [...groupBy(apps, 'category')].map(([cat, list]) => h('section', { class: 'sh-group' }, h('h3', {}, cat),
        h('ul', { class: 'sh-apps' }, list.map(a => h('li', {}, h('span', { class: 'sh-app-n' }, a.name), h('span', { class: 'sh-app-e' }, 'Found: ', a.evidence))))));
      const embedBox = extra.length ? panel('Other app blocks and embeds in the theme', h('p', { class: 'help' }, 'These names come from the theme\'s own app references. Open the search to find the matching app.'),
        h('ul', { class: 'sh-apps' }, extra.map(e => h('li', {}, h('span', { class: 'sh-app-n' }, e.name), aff(affUrl(e.searchUrl), ['Search the App Store', icon('right', 'sm')], 'sh-app-l'))))) : null;
      const trackBox = trk.length ? panel('Analytics, ads and tracking tools', h('ul', { class: 'sh-chiplist' }, trk.map(a => h('li', {}, a.name)))) : null;
      return h('div', {}, head, groups.length ? panel('Apps by type', groups) : null, embedBox, trackBox,
        h('p', { class: 'sh-more' }, 'Next: ', toolLink('shopify-theme-detector', 'find this store\'s theme'), ' or ', toolLink('website-speed-checker', 'check how much the apps slow it down'), '.'),
        ctaStack(sleekFor(apps), ctaShopify('own'), ctaServices('Too many apps slowing your store? We audit apps, remove what you do not need and speed up the rest.', 'shopify')));
    },
  });
}

// ======================================================= 3. platform / CMS detector
function mountPlatform(c) {
  checker(c, {
    label: 'Website address', button: 'Detect platform',
    intro: 'Type any website address to see which platform or CMS it is built on, such as Shopify, WooCommerce, Wix, Squarespace or BigCommerce.',
    run(d) {
      const p = d.platform, host = hostOf(d.url);
      const head = resultHead(p.id === 'unknown' ? `We could not identify the platform of ${host}` : `${host} runs on ${p.name}`,
        p.id === 'unknown' ? 'The page does not show a clear fingerprint. It may be a custom-built site, or it may hide its platform.' : `Confidence: ${p.confidence}. ${p.confidence === 'high' ? 'Several independent signs agree.' : 'One or two signs point to this platform.'}`,
        pill(p.name, platformKind(p)));
      const ev = p.evidence.length ? panel('What we saw', h('ul', { class: 'sh-list' }, p.evidence.map(e => h('li', {}, e)))) : null;
      const shop = p.isShopify ? panel('This is a Shopify store', h('p', {}, p.headless ? 'It uses a headless or custom storefront on top of Shopify.' : 'Use the other checkers to look closer.'),
        h('ul', { class: 'sh-list' }, [['shopify-theme-detector', 'Find its theme'], ['shopify-app-detector', 'See its apps'], ['shopify-store-info-checker', 'Read its store details'], ['shopify-store-product-viewer', 'Browse its products']].map(([s, t]) => h('li', {}, toolLink(s, t))))) : null;
      const cards = p.isShopify ? [sleekFor(d.apps), ctaServices()] : platformCards(p);
      return h('div', {}, head, ev, shop, ctaStack(...cards));
    },
  });
}

// ======================================================= 4. store info
function mountInfo(c) {
  checker(c, {
    label: 'Store web address', button: 'Get store info',
    intro: 'Type any Shopify store address to see its public details: name, location, currency, products and where it ships.',
    run(d) {
      if (!d.platform.isShopify) return notShopify(d, 'Store details come from Shopify\'s public store information.');
      const m = d.meta, host = hostOf(d.url);
      if (!m) return h('div', {}, resultHead(`${host} is on Shopify`, 'This store does not share its public store details. Some stores switch this off.', statusPill(d)), ctaStack(sleekFor(d.apps), ctaServices()));
      const place = [m.city, m.province, m.country].filter(Boolean).join(', ');
      const head = resultHead(m.name || host, m.description || 'Public details for this Shopify store.', statusPill(d));
      const rows = kv([
        ['Store name', m.name], ['Location', place], ['Store currency', m.currency], ['Domain', m.domain],
        ['Shopify address', m.myshopifyDomain], ['Published products', m.productCount != null ? Number(m.productCount).toLocaleString('en-US') : ''], ['Collections', m.collectionCount != null ? Number(m.collectionCount).toLocaleString('en-US') : ''],
        ['Ships to', m.shipsToCount ? `${m.shipsToCount} countries and regions` : ''], ['Theme', d.theme && d.theme.found ? `${(d.theme.storeTheme && d.theme.storeTheme.name) || d.theme.schemaName}${d.theme.schemaVersion ? ' ' + d.theme.schemaVersion : ''}` : ''],
        ['Apps detected', String(d.apps.length)],
      ]);
      return h('div', {}, head, panel('Store details', rows),
        h('p', { class: 'sh-more' }, 'Next: ', toolLink('shopify-store-product-viewer', 'browse this store\'s products'), ', ', toolLink('shopify-theme-detector', 'see its theme'), ' or ', toolLink('website-seo-checker', 'check its SEO'), '.'),
        ctaStack(sleekFor(d.apps), ctaShopify('own'), ctaServices(undefined, 'shopify', 'Want a similar design for your store?')));
    },
  });
}

// ======================================================= 5. store status
function mountStatus(c) {
  checker(c, {
    label: 'Website address', button: 'Check status',
    intro: 'Check whether a website or store is up, behind a password page or not answering.',
    run(d) {
      const host = hostOf(d.url), st = siteStatus(d), p = d.platform;
      const msg = {
        live: ['Up and answering', 'The site loads normally for visitors.'],
        password: ['Behind a password page', 'Visitors see a password page, so the store is either not launched yet or paused. It is common for a new store or one that is being rebuilt. We do not try to get past the password.'],
        error: [d.httpStatus >= 500 ? 'Not answering properly' : 'Page not available', d.httpStatus >= 500 ? `The server answered with an error (HTTP ${d.httpStatus}). That can be a short outage or a problem with the site.` : `The site answered with HTTP ${d.httpStatus}. The page may have moved, or the site may block automated checks.`],
      }[st];
      const rows = kv([['Status', msg[0]], ['HTTP status', String(d.httpStatus)], ['Answer time', `${d.responseMs} ms`], ['Checked address', d.url], ['Redirected from', d.redirected ? d.requestedUrl : ''], ['Platform', p.id === 'unknown' ? 'Not identified' : p.name], ['Time checked', new Date(d.scannedAt).toLocaleString('en-US')]]);
      const what = st === 'password' ? 'Ready to launch? We can finish the store, test it and take the password off.' : st === 'error' ? 'Site problems cost sales. We can find the cause and fix it.' : undefined;
      return h('div', {}, resultHead(`${host}: ${msg[0].toLowerCase()}`, msg[1], statusPill(d)), panel('Details', rows),
        h('p', { class: 'sh-more' }, 'Next: ', toolLink('website-speed-checker', 'test how fast it loads'), ' or ', toolLink('website-seo-checker', 'check its on-page SEO'), '.'),
        ctaStack(...platformCards(p, what)));
    },
  });
}

// ======================================================= 6. product viewer
function mountProducts(c) {
  const out = h('div', { class: 'sh-results', 'aria-live': 'polite' });
  let state = null;
  const sortSel = h('select', { id: 'pv-sort', class: 'field', 'aria-label': 'Sort products' }, [['new', 'Newest first'], ['old', 'Oldest first'], ['upd', 'Recently updated'], ['pl', 'Price: low to high'], ['ph', 'Price: high to low'], ['az', 'Title A to Z']].map(([v, t]) => h('option', { value: v }, t)));
  const q = h('input', { id: 'pv-q', class: 'field', type: 'search', placeholder: 'Search by title, vendor or type', 'aria-label': 'Search products', autocomplete: 'off' });
  const sale = h('input', { id: 'pv-sale', type: 'checkbox' });
  const stock = h('input', { id: 'pv-stock', type: 'checkbox' });
  const tools = h('div', { class: 'sh-tools', hidden: true }, h('div', { class: 'opt' }, h('label', { class: 't', for: 'pv-q' }, 'Search'), q), h('div', { class: 'opt' }, h('label', { class: 't', for: 'pv-sort' }, 'Sort'), sortSel),
    h('label', { class: 'sh-check' }, sale, 'On sale only'), h('label', { class: 'sh-check' }, stock, 'In stock only'));
  const list = h('div', {}), meta = h('div', {});
  let shown = 40;
  const cmp = { new: (a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''), old: (a, b) => (a.createdAt || '').localeCompare(b.createdAt || ''), upd: (a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''), pl: (a, b) => (a.priceMin ?? 1e12) - (b.priceMin ?? 1e12), ph: (a, b) => (b.priceMax ?? -1) - (a.priceMax ?? -1), az: (a, b) => a.title.localeCompare(b.title) };
  const visible = () => {
    const term = q.value.trim().toLowerCase();
    return state.products.filter(p => (!term || (p.title + ' ' + p.vendor + ' ' + p.type).toLowerCase().includes(term)) && (!sale.checked || p.onSale) && (!stock.checked || p.available)).sort(cmp[sortSel.value]);
  };
  const csv = rows => ['Title,Vendor,Type,Price from,Price to,On sale,In stock,Added,Updated,URL'].concat(rows.map(p => [p.title, p.vendor, p.type, p.priceMin ?? '', p.priceMax ?? '', p.onSale ? 'yes' : 'no', p.available ? 'yes' : 'no', p.createdAt || '', p.updatedAt || '', `${state.url}/products/${p.handle}`].map(v => `"${String(v).replace(/"/g, '""')}"`).join(','))).join('\n');
  const draw = () => {
    const rows = visible();
    const cur = (state.meta && state.meta.currency) || 'USD';
    const priceText = p => p.priceMin == null ? '' : p.priceMin === p.priceMax ? money(p.priceMin, cur) : `${money(p.priceMin, cur)} to ${money(p.priceMax, cur)}`;
    list.replaceChildren(
      h('div', { class: 'sh-bar' }, h('p', { class: 'sh-count', role: 'status' }, `${rows.length} of ${state.products.length} products shown`), h('div', { class: 'lt-bar' }, copyButton(() => csv(rows), 'Copy as CSV'), downloadButton(() => csv(rows), 'store-products.csv', 'Download CSV', 'text/csv;charset=utf-8'))),
      tableOf(['Product', 'Price', 'Type', 'Added', 'Stock'], rows.slice(0, shown).map(p => [
        h('span', { class: 'sh-prod' }, p.image ? h('img', { src: p.image.replace(/\.(jpg|jpeg|png|webp)(\?|$)/i, '_80x80.$1$2'), alt: '', width: 40, height: 40, loading: 'lazy' }) : null, h('span', {}, ext(`${state.url}/products/${p.handle}`, p.title), p.vendor ? h('small', {}, p.vendor) : null)),
        h('span', {}, priceText(p), p.onSale ? pill('Sale', 'warn') : null), p.type || 'No type', dateText(p.createdAt) || 'Unknown', p.available ? 'In stock' : 'Sold out']), 'Products'),
      rows.length > shown ? h('button', { class: 'btn btn-quiet', type: 'button', onclick: () => { shown += 60; draw(); } }, `Show more (${rows.length - shown} left)`) : null);
  };
  const form = addressForm({
    out, label: 'Store web address', button: 'Show products',
    onRun: async v => {
      out.replaceChildren(spinner('Reading the product list…'));
      const d = await api('products', { url: v });
      if (!d.ok) { out.replaceChildren(note(d.message, 'warn')); tools.hidden = true; return; }
      state = d; shown = 40;
      const pr = d.products.map(p => p.priceMin).filter(x => x != null).sort((a, b) => a - b), cur = (d.meta && d.meta.currency) || 'USD';
      const med = pr.length ? pr[Math.floor(pr.length / 2)] : null;
      const newest = d.products.map(p => p.createdAt).filter(Boolean).sort().pop();
      meta.replaceChildren(resultHead(`${(d.meta && d.meta.name) || hostOf(d.url)}: ${d.meta && d.meta.productCount != null ? Number(d.meta.productCount).toLocaleString('en-US') + ' published products' : d.shown + ' products read'}`,
        d.meta && d.meta.productCount > d.shown ? `Showing the first ${d.shown} products the store shares publicly.` : 'Public product list shared by the store.', pill('Public data', 'info')),
        h('dl', { class: 'stats sh-stats' }, ...[['Cheapest', pr.length ? money(pr[0], cur) : 'None'], ['Median price', med != null ? money(med, cur) : 'None'], ['Highest', pr.length ? money(pr[pr.length - 1], cur) : 'None'], ['Vendors', String(new Set(d.products.map(p => p.vendor).filter(Boolean)).size)], ['On sale', String(d.products.filter(p => p.onSale).length)], ['Newest product', newest ? dateText(newest) : 'Unknown']].map(([k, vv]) => h('div', { class: 'stat' }, h('dt', {}, k), h('dd', {}, vv)))),
        d.collections.length ? h('details', { class: 'sh-details' }, h('summary', {}, `${d.collections.length} collections`), h('ul', { class: 'sh-chiplist' }, d.collections.slice(0, 80).map(x => h('li', {}, x.title)))) : null);
      tools.hidden = false; draw();
      out.replaceChildren(meta, panel('Products', tools, list), h('p', { class: 'sh-more' }, 'Next: ', toolLink('shopify-store-info-checker', 'read this store\'s details'), ' or ', toolLink('shopify-theme-detector', 'find its theme'), '.'),
        ctaStack(ctaShopify('own'), ctaServices('We build Shopify stores from scratch and help you research a niche first.', 'shopify')));
    },
  });
  [q, sortSel, sale, stock].forEach(el => el.addEventListener(el === q ? 'input' : 'change', () => { shown = 40; if (state) draw(); }));
  c.append(panel(null, h('p', { class: 'sh-intro' }, 'Type any Shopify store address to browse the products it shares publicly: prices, vendors, types and when each was added.'), form.el), out);
  out.append(placeholderBox('Enter a store address above to see its products here.'));
}

const T = (id, slug, name, blurb, keywords, ico, mount) => ({ id: slug, slug, name, blurb, keywords, icon: ico, kind: 'live', trust: CHECKER_TRUST, mount, seo: SEO[slug] });
export const SHOPIFY_DETECT_TOOLS = [
  T('theme', 'shopify-theme-detector', 'Shopify Theme Detector', 'See which theme any Shopify store uses, its version and where to get it.', 'shopify theme detector what theme is this store using dawn prestige impulse', 'shtheme', mountTheme),
  T('apps', 'shopify-app-detector', 'Shopify App Detector', 'Find the apps, widgets and tracking tools a Shopify store loads.', 'shopify app detector what apps does this store use klaviyo judge.me recharge', 'shapps', mountApps),
  T('cms', 'website-cms-detector', 'Website Platform and CMS Detector', 'Find out if a site runs on Shopify, WooCommerce, Wix, Squarespace, BigCommerce or something else.', 'cms detector what platform is this website built with shopify woocommerce wix squarespace bigcommerce', 'shcms', mountPlatform),
  T('info', 'shopify-store-info-checker', 'Shopify Store Info Checker', 'Read a store\'s public details: name, location, currency, product count and shipping reach.', 'shopify store info checker store name country currency products myshopify domain', 'shstore', mountInfo),
  T('status', 'website-status-checker', 'Website Status Checker', 'Check if a website or store is up, behind a password page or not answering.', 'website status checker is website down is store open password protected uptime shopify wix wordpress', 'shstatus', mountStatus),
  T('products', 'shopify-store-product-viewer', 'Shopify Store Product Viewer', 'Browse any store\'s public products with prices, vendors and the date each was added.', 'shopify product viewer products.json competitor products prices newest', 'shbag', mountProducts),
];
