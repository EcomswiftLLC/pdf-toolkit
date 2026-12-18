// Shared pieces for the Shopify tools: service client, address form, result building blocks and the recommendation cards.
import { h, icon } from '../core.js';
import { field, note, panel, announce, stats } from '../ui.js';
import { API_BASE, SHOPIFY_AFFILIATE, SQUARESPACE_AFFILIATE, SLEEK_BUNDLES, SERVICE_LINKS, EXAMPLES, AUDIT_URL, SITE, PLATFORM_PAGES, WIX_APPS, affUrl } from './shopify-config.js';

export { h, icon, field, note, panel, announce, stats, affUrl, AUDIT_URL };

// ---- service client ----
// Resolves with the parsed JSON ({ ok: true, ... }); throws Error(message) with words that are safe to show.
export async function api(path, params, { timeout = 30000 } = {}) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeout);
  try {
    const q = new URLSearchParams(params).toString();
    const res = await fetch(`${API_BASE}/api/tools/${path}?${q}`, { signal: ctl.signal });
    let j = null;
    try { j = await res.json(); } catch (e) { /* not json */ }
    if (!j) throw new Error('The checker is not answering right now. Please try again in a minute.');
    if (j.ok === false && j.message && !j.blocked) { const err = new Error(j.message); err.code = j.code; throw err; }
    return j;
  } catch (e) {
    if (e.name === 'AbortError') throw new Error('That took too long. Try again in a minute.');
    if (e instanceof TypeError) throw new Error('We could not reach the checker. Check your connection and try again.');
    throw e;
  } finally { clearTimeout(timer); }
}

// ---- small helpers ----
export const esc = s => String(s ?? '');
export const money = (v, cur = 'USD') => { try { return Number(v).toLocaleString('en-US', { style: 'currency', currency: cur || 'USD' }); } catch (e) { return String(v); } };
export const dateText = iso => { const d = new Date(iso); return isNaN(d) ? '' : d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' }); };
export const ext = (href, kids, cls) => h('a', { href, target: '_blank', rel: 'noopener', class: cls || false }, ...[].concat(kids));
// Affiliate links always carry rel="sponsored" and open in a new tab.
export const aff = (href, kids, cls) => h('a', { href, target: '_blank', rel: 'sponsored noopener', class: cls || false }, ...[].concat(kids));

// ---- the address form every checker starts with ----
// opts: { label, button, placeholder, help, onRun(value) -> Promise }  returns { el, setValue, run, input }
export function addressForm(opts) {
  const f = field({ label: opts.label || 'Store web address', type: 'text', placeholder: opts.placeholder || 'example.com', help: opts.help || 'Type or paste a web address. Only public pages are read.', inputmode: 'url', spellcheck: false, autocomplete: 'off' });
  const btn = h('button', { class: 'btn btn-primary', type: 'submit' }, opts.button || 'Check store');
  const chips = h('div', { class: 'sh-chips', role: 'group', 'aria-label': 'Try an example' },
    h('span', { class: 'sh-chips-l' }, 'Try'), ...EXAMPLES.map(x => h('button', { class: 'sh-chip', type: 'button', onclick: () => { f.set(x); go(); } }, x)));
  let busy = false;
  const go = async () => {
    if (busy) return;
    const v = f.get().trim();
    if (!v) { f.error('Enter a web address, for example allbirds.com.'); return; }
    f.error(''); busy = true; btn.disabled = true; btn.textContent = 'Checking…'; announce('Checking the site.');
    try { await opts.onRun(v, f); } catch (e) {
      const msg = e.message || 'Something went wrong. Please try again.';
      // A mistyped address belongs at the field; any other problem goes where the result would have been.
      if (e.code === 'bad_url' || !opts.out) { f.error(msg); if (opts.out) opts.out.replaceChildren(placeholderBox('Enter a store address above to see the result here.')); }
      else opts.out.replaceChildren(note(msg, 'warn'));
    }
    finally { busy = false; btn.disabled = false; btn.textContent = opts.button || 'Check store'; }
  };
  const form = h('form', { class: 'sh-form', novalidate: true, onsubmit: e => { e.preventDefault(); go(); } }, h('div', { class: 'sh-form-row' }, f.el, btn), chips);
  const url = new URLSearchParams(location.search).get('url'); // lets a shared link prefill the box
  if (url && url.length < 200) f.set(url);
  return { el: form, input: f.input, field: f, setValue: v => f.set(v), run: go };
}

export const placeholderBox = text => h('div', { class: 'sh-results', 'aria-live': 'polite' }, h('p', { class: 'lt-empty' }, text));
export const spinner = text => h('p', { class: 'sh-loading', role: 'status' }, h('span', { class: 'sh-dot', 'aria-hidden': 'true' }), text);

// ---- result building blocks ----
export const pill = (text, kind = 'neutral') => h('span', { class: 'sh-pill sh-' + kind }, text);
export function kv(rows) {
  return h('dl', { class: 'sh-kv' }, ...rows.filter(r => r && r[1] !== undefined && r[1] !== null && r[1] !== '').map(([k, v]) => h('div', {}, h('dt', {}, k), h('dd', {}, v))));
}
export function resultHead(title, sub, status) {
  return h('div', { class: 'sh-head' }, h('div', {}, h('h2', {}, title), sub ? h('p', { class: 'sh-sub' }, sub) : null), status || null);
}

// ---- recommendation cards (every card with an affiliate link carries the disclosure) ----
export const disclosure = () => h('p', { class: 'sh-disc' }, 'Some links on this page are affiliate links. If you sign up through them we may earn a commission, at no extra cost to you. Ecom Swift LLC is not affiliated with or endorsed by Shopify or Squarespace.');

function cta({ cls, title, body, actions, foot }) {
  return h('div', { class: 'sh-cta ' + (cls || '') }, h('div', { class: 'sh-cta-t' }, h('h2', {}, title), h('p', {}, body)), h('div', { class: 'sh-cta-a' }, ...actions), foot || null);
}
export function ctaShopify(kind = 'start') {
  const copy = {
    start: ['Ready to sell online?', 'Shopify gives you a store, checkout and hosting. Start with a free trial.', 'Start your free Shopify trial'],
    switch: ['Thinking of moving to Shopify?', 'Hosted checkout, thousands of apps and themes. Try it free and we can move your store across.', 'Try Shopify free'],
    own: ['Building a Shopify store?', 'Start a free trial, pick a theme and add your first products. We can set it up for you.', 'Start your free Shopify trial'],
    tools: ['Selling online?', 'Shopify bundles your store, payments and hosting. Try it free before you commit.', 'Try Shopify free'],
  }[kind] || [];
  return cta({ cls: 'sh-cta-shopify', title: copy[0], body: copy[1], actions: [aff(SHOPIFY_AFFILIATE, [copy[2], icon('right', 'sm')], 'btn btn-primary'), ext(SERVICE_LINKS.build, 'Have us build it', 'btn btn-quiet')] });
}
export function ctaSquarespace() {
  return cta({ cls: 'sh-cta-sqsp', title: 'This site runs on Squarespace', body: 'A good fit for portfolios, blogs and simple sites, and free to try. Want to sell products at scale? Shopify is built for it.',
    actions: [aff(SQUARESPACE_AFFILIATE, ['Try Squarespace', icon('right', 'sm')], 'btn btn-primary'), aff(SHOPIFY_AFFILIATE, 'See Shopify for selling', 'btn btn-quiet')] });
}
export function ctaSleek(reason) {
  return cta({ cls: 'sh-cta-sleek', title: 'Raise order value with Sleek Bundles', body: reason || 'Bundles, quantity breaks, upsells and subscriptions on your product pages, with no code. Built by Ecom Swift LLC.',
    actions: [ext(SLEEK_BUNDLES, ['See Sleek Bundles', icon('right', 'sm')], 'btn btn-primary')] });
}
// platform: the detected platform id ('shopify', 'wix', ...) or null. The free audit is for Shopify stores, so other platforms get our service page instead.
export function ctaServices(what, platform, title) {
  const pg = platform && PLATFORM_PAGES[platform];
  const name = pg ? pg.name : null;
  const auditable = !platform || platform === 'shopify';
  const body = what || (name ? `We build, speed up and redesign ${name} sites. Tell us what you need and we will quote it.` : 'We build, speed up and redesign online stores and websites. Tell us what you need and we will quote it.');
  const actions = auditable
    ? [ext(AUDIT_URL, ['Get a free store audit', icon('right', 'sm')], 'btn btn-primary'), ext(SITE_CONTACT, 'Talk to us', 'btn btn-quiet')]
    : [ext(pg && pg.service ? pg.service : SITE_CONTACT, [name ? `See our ${name} services` : 'Talk to us', icon('right', 'sm')], 'btn btn-primary'), ext(SITE_CONTACT, 'Talk to us', 'btn btn-quiet')];
  return cta({ cls: 'sh-cta-svc', title: title || 'Want this fixed for you?', body, actions });
}
const SITE_CONTACT = 'https://www.ecomswiftllc.com/contact';
// Our own Wix apps (App Market listings), shown when the scanned site runs on Wix.
export function ctaWix() {
  return h('div', { class: 'sh-cta sh-cta-wix' }, h('div', { class: 'sh-cta-t' }, h('h2', {}, 'Apps for Wix sites, by Ecom Swift LLC'), h('p', {}, 'Built for Wix stores and sites, free to try from the Wix App Market.')),
    h('ul', { class: 'sh-cta-apps' }, WIX_APPS.map(a => h('li', {}, ext(a.url, [h('b', {}, a.name), h('span', {}, a.blurb)])))),
    h('div', { class: 'sh-cta-a' }, ext(WIX_APPS_PAGE, ['All our Wix apps', icon('right', 'sm')], 'btn btn-quiet')));
}
const WIX_APPS_PAGE = SITE + '/wix-apps';
// Platforms where our own plugins, themes or apps are the better match than a signup.
export function ctaPlatformPages(id) {
  const pg = PLATFORM_PAGES[id];
  if (!pg || !pg.products) return null;
  return cta({ cls: 'sh-cta-sleek', title: pg.products.title, body: pg.products.body, actions: pg.products.links.map(([t, u], i) => ext(u, [t, icon('right', 'sm')], i ? 'btn btn-quiet' : 'btn btn-primary')) });
}
const SWITCH_TO_SHOPIFY = new Set(['magento', 'prestashop', 'opencart', 'salesforce', 'shopware', 'ecwid', 'weebly', 'godaddy']);
// The recommendation cards for a scanned site on any platform. platform = { id, name, isShopify } or null when unknown.
export function platformCards(platform, what) {
  const id = platform ? platform.id : null;
  if (id === 'shopify' || (platform && platform.isShopify)) return [ctaSleek(), ctaServices(what, 'shopify')];
  if (id === 'wix') return [ctaWix(), ctaServices(what, 'wix')];
  if (id === 'squarespace') return [ctaSquarespace(), ctaServices(what, 'squarespace')];
  if (id === 'woocommerce' || id === 'wordpress' || id === 'bigcommerce') return [ctaPlatformPages(id), ctaServices(what, id)];
  if (SWITCH_TO_SHOPIFY.has(id)) return [ctaShopify('switch'), ctaServices(what)];
  return [ctaServices(what)];
}

export const ctaStack = (...cards) => { const k = cards.filter(Boolean); return h('div', { class: 'sh-cta-stack' }, ...k, k.some(c => c.querySelector && c.querySelector('a[rel~="sponsored"]')) ? disclosure() : null); };

export const BUNDLE_APP_IDS = ['sleek-bundles', 'rebuy', 'zipify', 'reconvert', 'aftersell', 'fastbundle', 'kaching', 'bold-bundles', 'upcart', 'carthook'];
export const SUBSCRIPTION_APP_IDS = ['recharge', 'appstle', 'skio', 'seal-subscriptions', 'ordergroove', 'smartrr', 'paywhirl', 'bold-subscriptions'];
// The Sleek Bundles card, worded for what the store already runs.
export function sleekFor(apps) {
  const ids = new Set((apps || []).map(a => a.id));
  if (ids.has('sleek-bundles')) return cta({ cls: 'sh-cta-sleek', title: 'Sleek Bundles is already on this store', body: 'This store loads Sleek Bundles, our bundles, upsells and subscriptions app.', actions: [ext(SLEEK_BUNDLES, 'View on the Shopify App Store', 'btn btn-quiet')] });
  const hasB = BUNDLE_APP_IDS.some(i => ids.has(i)), hasS = SUBSCRIPTION_APP_IDS.some(i => ids.has(i));
  const reason = hasB || hasS
    ? 'This store already uses an upsell or subscription app. Sleek Bundles covers bundles, quantity breaks, upsells and subscription options in one app, so it is worth comparing before you add another.'
    : 'No bundle, upsell or subscription app was detected. Sleek Bundles adds bundles, quantity breaks, cross-sells and subscription options to product pages, with no code. Bundles are one of the quickest ways to raise average order value.';
  return ctaSleek(reason);
}

export function tableOf(columns, rows, label) {
  return h('div', { class: 'tbl-wrap sh-tbl', tabindex: '0', role: 'region', 'aria-label': label + '. Scroll to see more.' },
    h('table', { class: 'dt' }, h('caption', { class: 'sr' }, label), h('thead', {}, h('tr', {}, columns.map(c => h('th', { scope: 'col' }, c)))), h('tbody', {}, rows.map(r => h('tr', {}, r.map(c => h('td', {}, c)))))));
}

// A tool that reads another site shows this where the other tools say "nothing is uploaded".
export const CHECKER_TRUST = 'Only the web address you type is sent to our checker. Nothing is saved.';
