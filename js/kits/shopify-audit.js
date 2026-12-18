// Shopify tools, part 2: the speed checker (Google PageSpeed Insights) and the on-page SEO checker.
import { seg } from '../ui.js';
import { SEO } from './shopify-seo.js';
import { h, icon, note, panel, api, addressForm, spinner, placeholderBox, pill, kv, resultHead, tableOf, ext, ctaStack, platformCards } from './shopify-lib.js';

const TOOL_BASE = 'https://www.ecomswiftllc.com/online-tools/';
const toolLink = (slug, text) => h('a', { href: TOOL_BASE + slug, target: '_top' }, text);
const hostOf = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return u; } };
const sec = ms => (ms == null ? 'No data' : ms >= 1000 ? (ms / 1000).toFixed(1) + ' s' : ms + ' ms');

// Google's published thresholds: [good up to, needs improvement up to]
const RATE = { fcp: [1800, 3000], lcp: [2500, 4000], tbt: [200, 600], cls: [0.1, 0.25], si: [3400, 5800], ttfb: [800, 1800] };
function rate(key, v) { if (v == null) return ['neutral', 'No data']; const [g, n] = RATE[key]; return v <= g ? ['good', 'Good'] : v <= n ? ['warn', 'Needs work'] : ['bad', 'Poor']; }

function ring(score) {
  const s = score ?? 0, kind = s >= 90 ? 'good' : s >= 50 ? 'warn' : 'bad', C = 2 * Math.PI * 52;
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 120 120'); svg.setAttribute('class', 'sh-ring-svg'); svg.setAttribute('aria-hidden', 'true');
  svg.innerHTML = `<circle cx="60" cy="60" r="52" class="sh-ring-bg"/><circle cx="60" cy="60" r="52" class="sh-ring-fg sh-${kind}" stroke-dasharray="${(C * s / 100).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 60 60)"/>`;
  return h('div', { class: 'sh-ring', role: 'img', 'aria-label': `Score ${score ?? 'unknown'} out of 100` }, svg, h('span', { class: 'sh-ring-n' }, score == null ? '-' : String(score)));
}

// ======================================================= speed checker
function mountSpeed(c) {
  const out = h('div', { class: 'sh-results', 'aria-live': 'polite' });
  const dev = seg({ label: 'Test as', value: 'mobile', choices: [{ v: 'mobile', t: 'Phone' }, { v: 'desktop', t: 'Computer' }] });
  const form = addressForm({
    out, label: 'Website address', button: 'Test speed', help: 'Use a full page address, such as your home page or a product page.',
    onRun: async v => {
      out.replaceChildren(spinner('Running Google\'s speed test. This usually takes 20 to 60 seconds…'));
      const d = await api('speed', { url: v, strategy: dev.get() }, { timeout: 95000 });
      if (!d.ok) { out.replaceChildren(note(d.message || 'The speed test could not run.', 'warn')); return; }
      const m = d.metrics, host = hostOf(d.url);
      const verdict = d.score == null ? 'No score was returned.' : d.score >= 90 ? 'A fast page. Keep an eye on new apps and large images.' : d.score >= 50 ? 'Room to improve. The fixes below are the best place to start.' : 'Slow. Visitors on this kind of connection may leave before the page is usable.';
      const tiles = [['Largest content shown', m.lcpMs, 'lcp', sec], ['First content shown', m.fcpMs, 'fcp', sec], ['Blocked while loading', m.tbtMs, 'tbt', sec], ['Layout shift', m.cls, 'cls', v => v == null ? '-' : String(v)], ['Speed index', m.speedIndexMs, 'si', sec], ['Server answer time', m.ttfbMs, 'ttfb', sec]]
        .map(([k, v, key, f]) => { const [kind, word] = rate(key, v); return h('div', { class: 'stat sh-metric' }, h('dt', {}, k), h('dd', {}, f(v), pill(word, kind))); });
      out.replaceChildren(
        h('div', { class: 'sh-head sh-head-ring' }, ring(d.score), h('div', {}, h('h2', { tabindex: '-1' }, `${host} on ${d.strategy === 'mobile' ? 'a phone' : 'a computer'}`), h('p', { class: 'sh-sub' }, verdict), h('p', { class: 'sh-sub' }, `Page weight ${m.totalKb != null ? (m.totalKb / 1024).toFixed(1) + ' MB' : '-'} in ${m.requests ?? '-'} requests.`))),
        panel('Key measurements', h('dl', { class: 'stats sh-stats' }, tiles), h('p', { class: 'help' }, 'Good means the result is inside Google\'s recommended range. Results vary a little each time you test.')),
        d.opportunities.length ? panel('Biggest fixes', h('ul', { class: 'sh-fixes' }, d.opportunities.map(o => h('li', {}, h('span', {}, o.title), h('b', {}, `about ${sec(o.savingsMs)} faster`))))) : null,
        d.thirdParty.length ? panel('Scripts that slow the page the most', h('p', { class: 'help' }, 'Plugins, apps and tracking tools often show up here. Removing ones you no longer use is one of the quickest wins.'), tableOf(['Source', 'Time blocking the page', 'Size'], d.thirdParty.map(t => [t.name, sec(t.blockingMs), t.kb + ' KB']), 'Third-party scripts')) : null,
        h('p', { class: 'sh-more' }, 'Next: ', toolLink('website-seo-checker', 'check this page\'s on-page SEO'), ' or ', toolLink('website-cms-detector', 'see what platform it runs on'), '.'),
        ctaStack(...platformCards(d.platform, 'We remove slow scripts and apps, compress images and tune the theme. Send us the address.')));
    },
  });
  form.el.prepend(dev.el); // the phone / computer choice sits inside the dark console
  c.append(panel(null, h('p', { class: 'sh-intro' }, 'Test how fast any website or store page loads with Google\'s PageSpeed Insights, and see what to fix first.'), form.el), out);
  out.append(placeholderBox('Enter a page address above to see the result here.'));
}

// ======================================================= SEO checker
function mountSeo(c) {
  const out = h('div', { class: 'sh-results', 'aria-live': 'polite' });
  const form = addressForm({
    out, label: 'Website address', button: 'Check SEO', help: 'Works for any page: a home page, product page, collection or blog post.',
    onRun: async v => {
      out.replaceChildren(spinner('Reading the page…'));
      const d = await api('seo', { url: v });
      if (!d.ok) { out.replaceChildren(note(d.message || 'We could not read that page.', 'warn')); return; }
      const order = { fail: 0, warn: 1, pass: 2 }, label = { pass: 'Good', warn: 'Could be better', fail: 'Needs fixing' }, kind = { pass: 'good', warn: 'warn', fail: 'bad' };
      const sorted = [...d.checks].sort((a, b) => order[a.level] - order[b.level]);
      const fails = d.checks.filter(x => x.level === 'fail').length, warns = d.checks.filter(x => x.level === 'warn').length;
      out.replaceChildren(
        h('div', { class: 'sh-head sh-head-ring' }, ring(d.score), h('div', {}, h('h2', { tabindex: '-1' }, `SEO checklist for ${hostOf(d.url)}`), h('p', { class: 'sh-sub' }, `${d.passed} of ${d.total} checks passed${fails ? `, ${fails} ${fails === 1 ? 'needs' : 'need'} fixing` : ''}${warns ? `, ${warns} could be better` : ''}.`), h('p', { class: 'sh-sub' }, 'This reads the page the way a search engine first sees it. It does not measure rankings.'))),
        panel('Checks', h('ul', { class: 'sh-checks' }, sorted.map(x => h('li', { class: 'sh-check-' + x.level }, h('div', { class: 'sh-check-h' }, h('span', { class: 'sh-check-t' }, x.label), pill(label[x.level], kind[x.level])), h('p', {}, x.detail), x.fix ? h('p', { class: 'sh-fix' }, h('b', {}, 'Fix: '), x.fix) : null)))),
        h('p', { class: 'sh-more' }, 'Next: ', toolLink('website-speed-checker', 'test the page speed'), ' or ', toolLink('website-cms-detector', 'see what platform it runs on'), '.'),
        ctaStack(...platformCards(d.platform, 'We handle titles, descriptions, structured data and speed. Send us the address.')));
    },
  });
  c.append(panel(null, h('p', { class: 'sh-intro' }, 'Check any page\'s title, description, headings, images, structured data and more, with a plain fix for each problem.'), form.el), out);
  out.append(placeholderBox('Enter a page address above to see the result here.'));
}

const T = (slug, name, blurb, keywords, ico, mount, trust) => ({ id: slug, slug, name, blurb, keywords, icon: ico, kind: 'live', trust, mount, seo: SEO[slug] });
export const SHOPIFY_AUDIT_TOOLS = [
  T('website-speed-checker', 'Website Speed Checker', 'Test how fast any page loads on phone or computer and see the fixes that matter most.', 'website speed checker speed test page speed insights core web vitals lcp load time shopify wix wordpress woocommerce', 'shspeed', mountSpeed, 'The web address you type is sent to our checker and to Google PageSpeed Insights. Nothing is saved.'),
  T('website-seo-checker', 'Website SEO Checker', 'Check any page\'s title, description, headings, images and structured data, with a fix for each problem.', 'website seo checker on-page seo title meta description h1 alt text schema sitemap shopify wix wordpress', 'shseo', mountSeo, 'Only the web address you type is sent to our checker. Nothing is saved.'),
];
