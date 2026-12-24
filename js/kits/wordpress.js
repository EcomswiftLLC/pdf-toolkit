// WordPress tools: theme detector, plugin detector, version checker (they read a site's public pages through audit.ecomswiftllc.com)
// and the salt generator (runs fully in the browser). Export WORDPRESS_TOOLS.
import { dropAndLink } from '../linkload.js';
import { registerIcons } from '../core.js';
import { select, seg, textarea, check, field, copyButton, downloadButton } from '../ui.js';
import { ring } from './shopify-audit.js';
import { WP_SEO } from './wordpress-seo.js';
import * as WL from './wordpress-lib.js';
import { h, icon, note, panel, api, addressForm, spinner, placeholderBox, pill, kv, resultHead, tableOf, ext, ctaStack, platformCards, ctaServices, CHECKER_TRUST } from './shopify-lib.js';

registerIcons({
  wptheme: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18"/><path d="M9 9v11"/>',
  wpplug: '<path d="M9 3v5M15 3v5"/><path d="M6 8h12v3a6 6 0 0 1-12 0z"/><path d="M12 17v4"/>',
  wpver: '<circle cx="12" cy="12" r="9"/><path d="M8 9l2.5 7L12 12l1.5 4L16 9"/>',
  wpshield: '<path d="M12 3 5 6v5c0 4.5 3 8 7 10 4-2 7-5.5 7-10V6z"/><path d="m9 12 2 2 4-4"/>',
  wpcfg: '<path d="M8 4 4 8l4 4M16 4l4 4-4 4"/><path d="M14 3 10 21"/>',
  wphta: '<path d="M4 5h16M4 12h16M4 19h10"/><circle cx="18" cy="19" r="2"/>',
  wprob: '<rect x="5" y="8" width="14" height="11" rx="2"/><path d="M12 4v4M9 13h.01M15 13h.01M9 16h6"/>',
  wpswap: '<path d="M4 8h13l-3-3M20 16H7l3 3"/>',
  wpkey: '<circle cx="8" cy="15" r="4"/><path d="m11 12 8-8M16 7l3 3M14 9l2 2"/>',
});

const TOOL_BASE = 'https://www.ecomswiftllc.com/online-tools/';
const toolLink = (slug, text) => h('a', { href: TOOL_BASE + slug, target: '_top' }, text);
const hostOf = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return u; } };
const num = n => (n == null ? '' : Number(n).toLocaleString('en-US'));
const installs = n => (n == null ? '' : n >= 1e6 ? Math.floor(n / 1e6) + ' million+' : n >= 1000 ? Math.floor(n / 1000) + ',000+' : String(n));
const stars = r => (r == null ? '' : `${r.toFixed(1)} out of 5`);

// A checker: address form, then run(data) builds the result. Not-WordPress sites get a short explanation and the cards for their platform.
function wpChecker(c, { label, button, intro, run, empty, endpoint }) {
  const out = h('div', { class: 'sh-results', 'aria-live': 'polite' });
  const form = addressForm({
    out, label: label || 'Website address', button,
    onRun: async v => {
      out.replaceChildren(spinner('Reading the site…'));
      const d = await api(endpoint || 'wp', { url: v }, { timeout: 60000 });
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

// ================================================================= security checker
function mountSecurity(c) {
  wpChecker(c, {
    endpoint: 'wpsec', button: 'Check security', intro: 'Type any WordPress website address for a quick check of its public security basics. It only reads public pages and changes nothing.',
    run(d) {
      const host = hostOf(d.url), order = { fail: 0, warn: 1, pass: 2 }, label = { pass: 'Good', warn: 'Could be better', fail: 'Needs fixing' }, kind = { pass: 'good', warn: 'warn', fail: 'bad' };
      const sorted = [...d.checks].sort((a, b) => order[a.level] - order[b.level]);
      const fails = d.checks.filter(x => x.level === 'fail').length, warns = d.checks.filter(x => x.level === 'warn').length;
      return h('div', {},
        h('div', { class: 'sh-head sh-head-ring' }, ring(d.score), h('div', {}, h('h2', { tabindex: '-1' }, `Security check for ${host}`), h('p', { class: 'sh-sub' }, `${d.passed} of ${d.total} checks passed${fails ? `, ${fails} ${fails === 1 ? 'needs' : 'need'} fixing` : ''}${warns ? `, ${warns} could be better` : ''}.`), h('p', { class: 'sh-sub' }, 'This looks at what any visitor can see. It is a first check, not a full security audit or a malware scan.'))),
        panel('Checks', h('ul', { class: 'sh-checks' }, sorted.map(x => h('li', { class: 'sh-check-' + x.level }, h('div', { class: 'sh-check-h' }, h('span', { class: 'sh-check-t' }, x.label), pill(label[x.level], kind[x.level])), h('p', {}, x.detail), x.fix ? h('p', { class: 'sh-fix' }, h('b', {}, 'Fix: '), x.fix) : null)))),
        ctaStack(ctaServices('We clean up hacked sites, harden WordPress and set up backups and updates. Send us the address and we will quote it.', 'wordpress', 'Want these fixed for you?')));
    },
  });
}

// ================================================================= generators (run in the browser)
// A read-only code box with copy and download buttons.
function codeOut(label, filename, rows) {
  const ta = textarea({ label, rows: rows || 14, readonly: true, mono: true, nowrap: true });
  const bar = h('div', { class: 'lt-bar' }, copyButton(() => ta.get(), 'Copy'), downloadButton(() => ta.get(), filename, 'Download'));
  return { ta, el: h('div', { class: 'lt-out' }, ta.el, bar) };
}
const wpHelp = text => ctaStack(ctaServices(text, 'wordpress', 'Need help with your WordPress site?'));
const grid = (...k) => h('div', { class: 'row2', style: 'margin-bottom:14px' }, ...k.map(x => x.el || x));
const pn = (title, ...kids) => panel(title, ...kids.map(k => (k && k.el) || k));

function mountWpConfig(c) {
  c.classList.add('shc-tool');
  const fill = a => crypto.getRandomValues(a);
  let salts = WL.makeSalts(fill, 64);
  const dbName = field({ label: 'Database name', placeholder: 'wordpress_db', onInput: () => render() });
  const dbUser = field({ label: 'Database user', placeholder: 'db_user', onInput: () => render() });
  const dbPass = field({ label: 'Database password', placeholder: 'Typed here, never sent', onInput: () => render() });
  const dbHost = field({ label: 'Database host', value: 'localhost', help: 'Usually localhost. Some hosts give you an address.', onInput: () => render() });
  const prefix = field({ label: 'Table prefix', value: 'wp_', help: 'Letters, numbers and underscores, ending in an underscore. A custom prefix such as site7_ adds a little protection.', onInput: () => render() });
  const charset = select({ label: 'Database character set', value: 'utf8mb4', choices: [{ v: 'utf8mb4', t: 'utf8mb4 (recommended)' }, { v: 'utf8', t: 'utf8' }], onInput: () => render() });
  const siteUrl = field({ label: 'Site address (optional)', placeholder: 'https://example.com', help: 'Sets WP_HOME and WP_SITEURL. Leave empty to use the settings in the database.', onInput: () => render() });
  const memory = select({ label: 'PHP memory for the site', value: '', choices: [{ v: '', t: 'Host default' }, { v: '128M', t: '128 MB' }, { v: '256M', t: '256 MB' }, { v: '512M', t: '512 MB' }], onInput: () => render() });
  const rev = select({ label: 'Post revisions kept', value: '', choices: [{ v: '', t: 'WordPress default (unlimited)' }, { v: '3', t: '3' }, { v: '5', t: '5' }, { v: '10', t: '10' }, { v: 'off', t: 'None' }], onInput: () => render() });
  const upd = select({ label: 'Automatic WordPress updates', value: 'default', choices: [{ v: 'default', t: 'WordPress default (security releases)' }, { v: 'all', t: 'All releases' }, { v: 'off', t: 'Off' }], onInput: () => render() });
  const mk = (label, help, v) => check({ label, help, value: v, onInput: () => render() });
  const dbg = mk('Turn on debugging', 'Shows or logs PHP problems. Keep it off on a live site.', false);
  const dbgLog = mk('Write errors to wp-content/debug.log', '', true), dbgShow = mk('Show errors on the page', 'Visitors can see them, so use on a test site only.', false);
  const edit = mk('Turn off the theme and plugin file editor', 'Stops anyone with admin access from editing code in the dashboard. Recommended.', true);
  const ssl = mk('Force HTTPS for login and admin', '', false), cron = mk('Turn off the built-in scheduler', 'Only if your host runs wp-cron.php on a real schedule.', false);
  const regen = h('button', { class: 'btn btn-quiet btn-sm', type: 'button', onclick: () => { salts = WL.makeSalts(fill, 64); render(); } }, 'New keys and salts');
  const out = codeOut('Your wp-config.php', 'wp-config.php', 22);
  const render = () => {
    const p = prefix.get().trim() || 'wp_', okp = WL.validPrefix(p);
    prefix.error(okp ? '' : 'Use letters, numbers and underscores, start with a letter and end with an underscore.');
    const u = siteUrl.get().trim(); let okU = true; if (u) { try { okU = /^https?:$/.test(new URL(u).protocol); } catch (e) { okU = false; } }
    siteUrl.error(okU ? '' : 'Enter a full address such as https://example.com.');
    out.ta.set(WL.buildWpConfig({ dbName: dbName.get().trim(), dbUser: dbUser.get().trim(), dbPass: dbPass.get(), dbHost: dbHost.get().trim(), charset: charset.get(), prefix: okp ? p : 'wp_', salts, siteUrl: okU ? u : '', memory: memory.get(), revisions: rev.get(), autoUpdate: upd.get(),
      debug: dbg.get(), debugLog: dbgLog.get(), debugDisplay: dbgShow.get(), disallowEdit: edit.get(), forceSsl: ssl.get(), disableCron: cron.get() }));
  };
  render();
  c.append(pn(null, h('p', { class: 'sh-intro' }, 'Fill in your database details and options. The file updates as you type and is made in your browser, so your password is never sent anywhere.'),
    grid(dbName, dbUser), grid(dbPass, dbHost), grid(prefix, charset), siteUrl, grid(memory, rev), upd, edit, ssl, cron, dbg, dbgLog, dbgShow, h('div', {}, regen)),
    pn(null, out.el, note('Upload the file to the root folder of your site, next to wp-content. Keep a copy somewhere safe, because it holds your database password.', 'info')), wpHelp('We move, rebuild and secure WordPress sites. Tell us what you need and we will quote it.'));
}

function mountHtaccess(c) {
  c.classList.add('shc-tool');
  const domain = field({ label: 'Your domain (optional)', placeholder: 'example.com', help: 'Needed for the www redirect and for image hotlink protection.', onInput: () => render() });
  const www = select({ label: 'Which address should win?', value: 'none', choices: [{ v: 'none', t: 'Leave as it is' }, { v: 'www', t: 'Always use www.example.com' }, { v: 'bare', t: 'Always use example.com (no www)' }], onInput: () => render() });
  const mk = (label, help, v) => check({ label, help, value: v, onInput: () => render() });
  const https = mk('Redirect all pages to HTTPS', 'Only turn this on once your SSL certificate works.', true);
  const protect = mk('Protect wp-config.php and other private files', '', true), idx = mk('Turn off folder listings', '', true), php = mk('Do not run PHP files inside uploads', 'Stops an uploaded script from running.', true);
  const xml = mk('Block XML-RPC', 'Turn off if you use Jetpack or the WordPress mobile app.', false), auth = mk('Block author name scans (?author=1)', '', false);
  const hdr = mk('Add security headers', '', true), gz = mk('Compress text files (faster pages)', '', true), cache = mk('Let browsers keep images, fonts and files', '', true), hot = mk('Stop other sites hotlinking your images', 'Needs your domain above.', false);
  const out = codeOut('Your .htaccess file', '.htaccess', 22);
  const render = () => {
    const d = domain.get().trim().replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/.*$/, ''), okd = !d || WL.validHost(d);
    domain.error(okd ? '' : 'Enter a domain such as example.com.');
    out.ta.set(WL.buildHtaccess({ https: https.get(), www: www.get(), domain: okd ? d : '', protectFiles: protect.get(), noIndexes: idx.get(), noPhpUploads: php.get(), blockXmlrpc: xml.get(), blockAuthor: auth.get(), headers: hdr.get(), gzip: gz.get(), cache: cache.get(), hotlink: hot.get() }));
  };
  render();
  c.append(pn(null, h('p', { class: 'sh-intro' }, 'Pick what you want. The file updates as you click and is made in your browser. It works on Apache and LiteSpeed servers.'), grid(domain, www), https, protect, idx, php, xml, auth, hdr, gz, cache, hot),
    pn(null, out.el, note('Back up your current .htaccess first. Paste these rules into the file in your site root. If the site shows an error afterwards, restore the old file.', 'warn')), wpHelp('We tune WordPress speed and security. Tell us what you need and we will quote it.'));
}

function mountRobots(c) {
  c.classList.add('shc-tool');
  const mode = seg({ label: 'What kind of site is it?', value: 'standard', choices: [{ v: 'standard', t: 'Blog or business site' }, { v: 'woocommerce', t: 'WooCommerce store' }, { v: 'block-all', t: 'Not ready, block everything' }], onInput: () => render() });
  const sitemap = field({ label: 'Sitemap address', value: 'https://example.com/wp-sitemap.xml', help: 'WordPress makes /wp-sitemap.xml itself. Yoast and Rank Math use /sitemap_index.xml.', onInput: () => render() });
  const mk = (label, help, v) => check({ label, help, value: v, onInput: () => render() });
  const ajax = mk('Allow admin-ajax.php', 'Many themes and plugins need it to work. Recommended.', true), search = mk('Block internal search pages', 'Keeps thin search results out of Google.', true), feeds = mk('Block feeds', '', false);
  const ai = mk('Block AI training crawlers', 'Asks GPTBot, ClaudeBot, CCBot, Google-Extended and similar bots not to crawl the site. Well-behaved bots follow it. Normal Google search is not affected.', false);
  const out = codeOut('Your robots.txt', 'robots.txt', 14);
  const render = () => {
    const sm = sitemap.get().trim(), ok = !sm || WL.validSitemapUrl(sm);
    sitemap.error(ok ? '' : 'Enter the full sitemap address, starting with https:// and ending in .xml.');
    out.ta.set(WL.buildRobots({ mode: mode.get(), ajax: ajax.get(), search: search.get(), feeds: feeds.get(), ai: ai.get(), sitemap: ok ? sm : '' }));
    [ajax, search, feeds, ai, sitemap].forEach(x => { (x.el || x).style.display = mode.get() === 'block-all' ? 'none' : ''; });
  };
  render();
  c.append(pn(null, h('p', { class: 'sh-intro' }, 'Choose your options. The robots.txt file updates as you click and is made in your browser.'), mode, sitemap, ajax, search, feeds, ai),
    pn(null, out.el, note('Save this as robots.txt in the root folder of your site, so it opens at yourdomain.com/robots.txt. Blocking a page here does not remove it from Google. Use a noindex tag for that.', 'info')), wpHelp('We fix WordPress SEO problems, from indexing to speed. Tell us what you need.'));
}

function mountReplace(c) {
  c.classList.add('shc-tool');
  const input = textarea({ label: 'Paste your text or SQL dump', rows: 10, mono: true, nowrap: true, help: 'Or open a .sql or .txt file below. Large files can take a few seconds.' });
  const pairs = textarea({ label: 'What to replace, one per line', rows: 3, mono: true, nowrap: true, value: 'http://old-site.com => https://new-site.com', help: 'Write the old text, then =>, then the new text.' });
  const esc = check({ label: 'Also replace addresses with escaped slashes (http:\\/\\/old-site.com)', help: 'Page builders such as Elementor store addresses this way.', value: true });
  const ci = check({ label: 'Ignore upper and lower case', value: false });
  const file = h('input', { type: 'file', accept: '.sql,.txt,.json,.csv,text/plain', class: 'field', 'aria-label': 'Open a file' });
  const status = h('p', { class: 'help', role: 'status' });
  const out = codeOut('Result', 'replaced.sql', 10);
  file.addEventListener('change', async () => { const f = file.files && file.files[0]; if (!f) return; if (f.size > 60 * 1048576) { status.textContent = 'That file is over 60 MB. Use a command line tool such as WP-CLI for files this large.'; return; } input.set(await f.text()); status.textContent = `Loaded ${f.name}.`; });
  const run = h('button', { class: 'btn btn-primary', type: 'button', onclick: () => {
    const rows = WL.parsePairs(pairs.get());
    if (!input.get()) { status.textContent = 'Paste some text or open a file first.'; return; }
    if (!rows.length || rows.some(r => !r || !r[0])) { pairs.error('Write each line as old text => new text.'); return; }
    pairs.error('');
    const list = esc.get() ? WL.withJsonEscaped(rows) : rows;
    const r = WL.replaceSerialized(input.get(), list, { caseInsensitive: ci.get() });
    out.ta.set(r.text);
    status.textContent = r.count ? `Replaced ${r.count.toLocaleString('en-US')} ${r.count === 1 ? 'match' : 'matches'}. ${r.fixed ? r.fixed.toLocaleString('en-US') + ' stored text lengths were recalculated so WordPress can still read them.' : 'No stored text lengths needed fixing.'}` : 'No matches found. Check the old text and the upper and lower case setting.';
  } }, 'Replace');
  c.append(pn(null, h('p', { class: 'sh-intro' }, 'Replace addresses or text in a database export without breaking WordPress. Normal find and replace corrupts the stored lengths of serialized data. This tool fixes them. Everything runs in your browser.'), input, dropAndLink(file, h('div', { class: 'opt lt-field' }, h('span', { class: 't' }, 'Or open a file'), file)), pairs, esc, ci, h('div', { class: 'lt-bar' }, run), status),
    pn(null, out.el, note('Always keep a backup of the original export. Import the result into a copy of the database first and check the site before you use it live.', 'warn')), wpHelp('We move WordPress sites without downtime or broken links. Tell us about your move.'));
}

const T = (slug, name, blurb, keywords, ico, mount, trust) => ({ id: slug, slug, name, blurb, keywords, icon: ico, kind: 'live', trust, mount, seo: WP_SEO[slug] });
const WP_TOOLS_RAW = [
  T('wordpress-theme-detector', 'WordPress Theme Detector', 'See which theme any WordPress site uses, its version, author and parent theme.', 'wordpress theme detector what wordpress theme is this site using astra divi generatepress', 'wptheme', mountTheme, CHECKER_TRUST),
  T('wordpress-plugin-detector', 'WordPress Plugin Detector', 'List the plugins a WordPress site loads, with versions, installs and update status.', 'wordpress plugin detector what plugins does this site use elementor woocommerce yoast', 'wpplug', mountPlugins, CHECKER_TRUST),
  T('wordpress-version-checker', 'WordPress Version Checker', 'Find out if a site runs WordPress, which version and whether it is up to date.', 'wordpress version checker is this site wordpress what version of wordpress', 'wpver', mountVersion, CHECKER_TRUST),
  T('wordpress-security-checker', 'WordPress Security Checker', 'Check a WordPress site\u2019s public security basics and get a plain fix for each problem.', 'wordpress security checker scan wordpress vulnerabilities xmlrpc user enumeration outdated plugins', 'wpshield', mountSecurity, CHECKER_TRUST),
  T('wp-config-generator', 'wp-config.php Generator', 'Build a clean wp-config.php with fresh salts, a custom table prefix and safe settings.', 'wp-config generator wp-config.php wordpress configuration file database salts debug', 'wpcfg', mountWpConfig, 'Runs in your browser, nothing is uploaded'),
  T('wordpress-htaccess-generator', 'WordPress .htaccess Generator', 'Create a .htaccess file with HTTPS, www, caching, compression and security rules.', 'wordpress htaccess generator htaccess redirect https www gzip cache security headers', 'wphta', mountHtaccess, 'Runs in your browser, nothing is uploaded'),
  T('wordpress-robots-txt-generator', 'WordPress robots.txt Generator', 'Make a robots.txt for WordPress or WooCommerce, with sitemap and optional AI crawler rules.', 'wordpress robots txt generator robots.txt woocommerce sitemap block ai crawlers', 'wprob', mountRobots, 'Runs in your browser, nothing is uploaded'),
  T('wordpress-search-and-replace', 'WordPress Search and Replace', 'Replace URLs in a WordPress database export without breaking serialized data.', 'wordpress search and replace serialized data migration sql dump change domain url', 'wpswap', mountReplace, 'Runs in your browser, nothing is uploaded'),
  T('wordpress-salt-generator', 'WordPress Salt Generator', 'Create fresh random keys and salts for wp-config.php. Made in your browser.', 'wordpress salt generator wp-config keys salts authentication keys secret key', 'wpkey', mountSalts, 'Runs in your browser, nothing is uploaded'),
];
export const WORDPRESS_TOOLS = WP_TOOLS_RAW;
for (const t of WORDPRESS_TOOLS) { const m = t.mount; t.mount = (c, ctx) => { c.classList.add('shopify-tool'); const r = c.closest('.root'); if (r) r.classList.add('sh-root'); return m(c, ctx); }; }
