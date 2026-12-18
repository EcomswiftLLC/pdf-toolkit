// WordPress tools: theme detector, plugin detector, version checker (they read a site's public pages through audit.ecomswiftllc.com)
// and the salt generator (runs fully in the browser). Export WORDPRESS_TOOLS.
import { registerIcons } from '../core.js';
import { select, seg, textarea, copyButton, downloadButton } from '../ui.js';
import { WP_SEO } from './wordpress-seo.js';
import * as WL from './wordpress-lib.js';
import { h, icon, note, panel, api, addressForm, spinner, placeholderBox, pill, kv, resultHead, tableOf, ext, ctaStack, platformCards, ctaServices, CHECKER_TRUST } from './shopify-lib.js';

registerIcons({
  wptheme: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18"/><path d="M9 9v11"/>',
  wpplug: '<path d="M9 3v5M15 3v5"/><path d="M6 8h12v3a6 6 0 0 1-12 0z"/><path d="M12 17v4"/>',
  wpver: '<circle cx="12" cy="12" r="9"/><path d="M8 9l2.5 7L12 12l1.5 4L16 9"/>',
  wpkey: '<circle cx="8" cy="15" r="4"/><path d="m11 12 8-8M16 7l3 3M14 9l2 2"/>',
});

const TOOL_BASE = 'https://www.ecomswiftllc.com/online-tools/';
const toolLink = (slug, text) => h('a', { href: TOOL_BASE + slug, target: '_top' }, text);
const hostOf = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return u; } };
const num = n => (n == null ? '' : Number(n).toLocaleString('en-US'));
const installs = n => (n == null ? '' : n >= 1e6 ? Math.floor(n / 1e6) + ' million+' : n >= 1000 ? Math.floor(n / 1000) + ',000+' : String(n));
const stars = r => (r == null ? '' : `${r.toFixed(1)} out of 5`);

// A checker: address form, then run(data) builds the result. Not-WordPress sites get a short explanation and the cards for their platform.
function wpChecker(c, { label, button, intro, run, empty }) {
  const out = h('div', { class: 'sh-results', 'aria-live': 'polite' });
  const form = addressForm({
    out, label: label || 'Website address', button,
    onRun: async v => {
      out.replaceChildren(spinner('Reading the site…'));
      const d = await api('wp', { url: v }, { timeout: 40000 });
      if (d.ok === false) { out.replaceChildren(note(d.message || 'We could not read that site.', 'warn')); return; }
      out.replaceChildren(d.isWordPress ? run(d, v) : notWordPress(d));
      const first = out.querySelector('h2'); if (first) { first.setAttribute('tabindex', '-1'); first.focus({ preventScroll: false }); }
    },
  });
  c.append(panel(null, h('p', { class: 'sh-intro' }, intro), form.el), out);
  out.append(placeholderBox(empty || 'Enter a website address above to see the result here.'));
}
function notWordPress(d) {
  const p = d.platform, host = hostOf(d.url);
  return h('div', {},
    resultHead(`${host} does not look like a WordPress site`, p && p.id !== 'unknown' ? `It appears to run on ${p.name}.` : 'We could not find WordPress files on the public page. The site may use another platform, or hide its files.', pill(p && p.id !== 'unknown' ? p.name : 'Not WordPress', 'info')),
    h('p', { class: 'sh-more' }, 'To find out what it runs on, use the ', toolLink('website-cms-detector', 'platform detector'), '.'),
    ctaStack(...platformCards(p)));
}
const wpCards = d => [platformCards({ id: 'wordpress', name: 'WordPress', isShopify: false })[0], ctaServices('We build, speed up and maintain WordPress and WooCommerce sites. Tell us what you need and we will quote it.', 'wordpress')].filter(Boolean);
const wpOrgLink = (href, text) => ext(href, [text, icon('right', 'sm')], 'sh-app-l');

// ================================================================= theme detector
function mountTheme(c) {
  wpChecker(c, {
    button: 'Detect theme', intro: 'Type any website address to see which WordPress theme it runs, its version and whether it is free.',
    run(d) {
      const host = hostOf(d.url), t = d.theme;
      if (!t) return h('div', {}, resultHead(`We could not find a theme on ${host}`, 'The site runs WordPress, but its theme files are not visible on the public page. They may be served from another address or hidden by a security or caching plugin.', pill('WordPress', 'info')), ctaStack(...wpCards(d)));
      const org = t.org, parentLine = t.isChild && t.parent ? `Child theme of ${t.parent}` : '';
      const upd = org && t.version && org.version && !t.isChild && t.version !== org.version;
      const rows = kv([['Theme', t.name], ['Version', t.version || 'Not published'], ['Latest version', org ? org.version + (upd ? ' (newer than the one in use)' : '') : ''], ['Author', t.author], ['Parent theme', t.isChild ? t.parent : ''], ['Folder name', t.slug],
        ['Active installs', org ? installs(org.installs) : ''], ['Rating', org ? stars(org.rating) : '']]);
      const links = [org ? wpOrgLink(org.url, 'View on WordPress.org') : null, t.uri ? ext(t.uri, ['Theme website', icon('right', 'sm')], 'sh-app-l') : null].filter(Boolean);
      return h('div', {},
        resultHead(`${host} uses the ${t.name} theme`, parentLine || (org ? 'A free theme from WordPress.org.' : 'Not listed on WordPress.org, so it is most likely a premium, custom or heavily changed theme.'), pill(t.isChild ? 'Child theme' : org ? 'On WordPress.org' : 'Premium or custom', org ? 'good' : 'info')),
        panel('Theme details', rows, links.length ? h('div', { class: 'sh-actions' }, ...links) : null),
        ctaStack(...wpCards(d)));
    },
  });
}

// ================================================================= plugin detector
function mountPlugins(c) {
  wpChecker(c, {
    button: 'Find plugins', intro: 'Type any website address to list the WordPress plugins it loads, with versions and update status.',
    run(d) {
      const host = hostOf(d.url), list = d.plugins || [];
      if (!list.length) return h('div', {}, resultHead(`No plugins found on ${host}`, 'The site runs WordPress, but no plugin files load on this page. Plugins can work behind the scenes without leaving a trace, or the site may hide them.', pill('WordPress', 'info')), ctaStack(...wpCards(d)));
      const outdated = list.filter(p => p.outdated).length;
      const rows = list.map(p => [
        p.url ? ext(p.url, p.name) : p.name,
        p.version || 'Not shown', p.latest || (p.listed ? '' : 'Not listed'), p.installs != null ? installs(p.installs) : '',
        p.outdated ? pill('Update available', 'warn') : p.listed ? pill('Current', 'good') : pill('Custom or premium', 'neutral'),
      ]);
      return h('div', {},
        resultHead(`${host} uses ${d.pluginsFound} plugin${d.pluginsFound === 1 ? '' : 's'}`, `${outdated ? `${outdated} ${outdated === 1 ? 'is' : 'are'} behind the latest release. ` : 'None are behind the latest release. '}Only plugins that load files on this page can be seen, so the real number may be higher.`, outdated ? pill(`${outdated} to update`, 'warn') : pill('All current', 'good')),
        panel('Plugins found', tableOf(['Plugin', 'Version in use', 'Latest version', 'Active installs', 'Status'], rows, 'Plugins found on the page'), d.pluginsFound > d.pluginsShown ? h('p', { class: 'help' }, `Showing the first ${d.pluginsShown} of ${d.pluginsFound}.`) : null),
        ctaStack(...wpCards(d)));
    },
  });
}

// ================================================================= version checker
function mountVersion(c) {
  wpChecker(c, {
    button: 'Check site', intro: 'Type any website address to see whether it runs WordPress, which version and whether it is current.',
    run(d) {
      const host = hostOf(d.url), v = d.version, latest = d.latestVersion;
      const behind = v && latest && cmp(v, latest) < 0;
      const rows = kv([['Platform', d.woocommerce ? 'WordPress with WooCommerce' : 'WordPress'], ['WordPress version', v || 'Hidden by the site'], ['Current release', latest || ''], ['Theme', d.theme ? d.theme.name + (d.theme.version ? ' ' + d.theme.version : '') : 'Not visible'],
        ['Plugins seen', String(d.pluginsFound)], ['REST API', d.restApi ? 'Public link found' : 'Not found']]);
      return h('div', {},
        resultHead(v ? `${host} runs WordPress ${v}` : `${host} runs WordPress`, v ? (behind ? `The current release is ${latest}. Keeping WordPress up to date keeps security fixes in place.` : latest ? 'This is the current release or newer.' : 'We could not check the current release right now.') : 'The version is hidden, which many sites do on purpose. Other signs confirm it is WordPress.', behind ? pill('Update available', 'warn') : v ? pill('Up to date', 'good') : pill('Version hidden', 'neutral')),
        panel('Details', rows),
        h('p', { class: 'sh-more' }, 'For more detail see its ', toolLink('wordpress-theme-detector', 'theme'), ' and ', toolLink('wordpress-plugin-detector', 'plugins'), '.'),
        ctaStack(...wpCards(d)));
    },
  });
}
const cmp = (a, b) => { const x = a.split('.').map(Number), y = b.split('.').map(Number); for (let i = 0; i < Math.max(x.length, y.length); i++) { const d = (x[i] || 0) - (y[i] || 0); if (d) return d < 0 ? -1 : 1; } return 0; };

// ================================================================= salt generator
function mountSalts(c) {
  c.classList.add('shc-tool');
  const fill = a => crypto.getRandomValues(a);
  const len = select({ label: 'Length of each value', choices: [{ v: '64', t: '64 characters (WordPress default)' }, { v: '96', t: '96 characters' }, { v: '128', t: '128 characters' }, { v: '32', t: '32 characters' }], value: '64', onInput: () => gen() });
  const fmt = seg({ label: 'Format', value: 'php', choices: [{ v: 'php', t: 'wp-config.php' }, { v: 'env', t: '.env file' }], onInput: () => render() });
  const ta = textarea({ label: 'Your keys and salts', rows: 9, readonly: true, mono: true, nowrap: true, help: 'Made in your browser with secure random numbers. Nothing is sent or saved.' });
  let list = [];
  const render = () => ta.set(WL.formatSalts(list, fmt.get()));
  const gen = () => { list = WL.makeSalts(fill, Number(len.get())); render(); };
  const again = h('button', { class: 'btn btn-primary', type: 'button', onclick: gen }, 'Generate again');
  const bar = h('div', { class: 'lt-bar' }, again, copyButton(() => ta.get(), 'Copy all'), downloadButton(() => ta.get(), 'wp-salts.txt', 'Download .txt'));
  gen();
  c.append(panel(null, h('div', { class: 'row2' }, len.el, fmt.el), ta.el, bar,
    note('Replace all eight lines in wp-config.php at once. Everyone who is logged in, including you, will be signed out and will need to log in again.', 'info')),
    ctaStack(ctaServices('We build, speed up and look after WordPress sites, including security clean-ups. Tell us what you need.', 'wordpress', 'Need help with your WordPress site?')));
}

const T = (slug, name, blurb, keywords, ico, mount, trust) => ({ id: slug, slug, name, blurb, keywords, icon: ico, kind: 'live', trust, mount, seo: WP_SEO[slug] });
const WP_TOOLS_RAW = [
  T('wordpress-theme-detector', 'WordPress Theme Detector', 'See which theme any WordPress site uses, its version, author and parent theme.', 'wordpress theme detector what wordpress theme is this site using astra divi generatepress', 'wptheme', mountTheme, CHECKER_TRUST),
  T('wordpress-plugin-detector', 'WordPress Plugin Detector', 'List the plugins a WordPress site loads, with versions, installs and update status.', 'wordpress plugin detector what plugins does this site use elementor woocommerce yoast', 'wpplug', mountPlugins, CHECKER_TRUST),
  T('wordpress-version-checker', 'WordPress Version Checker', 'Find out if a site runs WordPress, which version and whether it is up to date.', 'wordpress version checker is this site wordpress what version of wordpress', 'wpver', mountVersion, CHECKER_TRUST),
  T('wordpress-salt-generator', 'WordPress Salt Generator', 'Create fresh random keys and salts for wp-config.php. Made in your browser.', 'wordpress salt generator wp-config keys salts authentication keys secret key', 'wpkey', mountSalts, 'Runs in your browser, nothing is uploaded'),
];
export const WORDPRESS_TOOLS = WP_TOOLS_RAW;
for (const t of WORDPRESS_TOOLS) { const m = t.mount; t.mount = (c, ctx) => { c.classList.add('shopify-tool'); const r = c.closest('.root'); if (r) r.classList.add('sh-root'); return m(c, ctx); }; }
