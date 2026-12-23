// JSON-LD generator. Required and recommended fields follow Google Search Central's structured data pages (checked December 2026).
import { h, icon, announce, saveBlob, store, clean, isUrl, lines, card, btn, binder, chips, checklist, liveLine, sampleBar, codeBox, copyButton } from './b-lib.js';

const DOC = 'https://developers.google.com/search/docs/appearance/structured-data/';
const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
export const TYPES = [['Product', 'Product'], ['FAQ', 'FAQ'], ['LocalBusiness', 'Local business'], ['Organization', 'Organization'], ['Article', 'Article'], ['Breadcrumb', 'Breadcrumb']];
const BLANK = {
  Product: { merchant: true, name: '', image: '', description: '', brand: '', sku: '', gtin: '', mpn: '', url: '', price: '', currency: 'USD', availability: 'InStock', condition: 'NewCondition', priceValidUntil: '', ratingValue: '', reviewCount: '', revAuthor: '', revRating: '', revBody: '', retCountry: '', retType: '', retDays: '', retFees: '' },
  FAQ: { items: [{ q: '', a: '' }] },
  LocalBusiness: { type: 'LocalBusiness', name: '', street: '', city: '', region: '', postal: '', country: '', telephone: '', url: '', image: '', priceRange: '', lat: '', lng: '', menu: '', cuisine: '', hours: [{ days: DAYS.slice(0, 5).join(','), opens: '', closes: '' }] },
  Organization: { type: 'Organization', name: '', url: '', logo: '', description: '', email: '', telephone: '', street: '', city: '', region: '', postal: '', country: '', sameAs: '' },
  Article: { type: 'BlogPosting', headline: '', url: '', image: '', datePublished: '', dateModified: '', authorType: 'Person', authorName: '', authorUrl: '', publisher: '', logo: '' },
  Breadcrumb: { page: '', items: [{ name: '', url: '' }, { name: '', url: '' }] },
};
const SAMPLE = {
  Product: { name: 'Stonewashed Linen Sheet Set', image: 'https://www.example.com/images/linen-set-1x1.jpg\nhttps://www.example.com/images/linen-set-4x3.jpg', description: 'Breathable stonewashed linen sheets with a deep-pocket fitted sheet.', brand: 'Harbor & Loom', sku: 'HL-LS-QN', url: 'https://www.example.com/products/linen-sheet-set', price: '189.00', currency: 'USD', ratingValue: '4.7', reviewCount: '128', retCountry: 'US', retType: 'MerchantReturnFiniteReturnWindow', retDays: '30', retFees: 'FreeReturn' },
  FAQ: { items: [{ q: 'How long does shipping take?', a: 'Orders leave our warehouse within 2 business days.' }, { q: 'Can I return washed sheets?', a: 'Yes, within 30 days of delivery.' }] },
  LocalBusiness: { type: 'Store', name: 'Harbor & Loom Showroom', street: '14 Wharf Street', city: 'Portland', region: 'ME', postal: '04101', country: 'US', telephone: '+1-207-555-0142', url: 'https://www.example.com/showroom', image: 'https://www.example.com/images/showroom.jpg', priceRange: '$$', lat: '43.65712', lng: '-70.25589', hours: [{ days: DAYS.slice(0, 5).join(','), opens: '10:00', closes: '18:00' }, { days: 'Saturday', opens: '10:00', closes: '16:00' }] },
  Organization: { type: 'OnlineStore', name: 'Harbor & Loom', url: 'https://www.example.com', logo: 'https://www.example.com/images/logo.png', description: 'Linen bedding made in small batches.', telephone: '+1-207-555-0142', sameAs: 'https://www.instagram.com/example\nhttps://www.facebook.com/example' },
  Article: { headline: 'How to Wash Linen Sheets Without Shrinking Them', url: 'https://www.example.com/blog/wash-linen', image: 'https://www.example.com/images/wash-linen-16x9.jpg', datePublished: '2026-10-02', dateModified: '2026-12-01', authorName: 'Sam Rivera', authorUrl: 'https://www.example.com/authors/sam', publisher: 'Harbor & Loom', logo: 'https://www.example.com/images/logo.png' },
  Breadcrumb: { page: '', items: [{ name: 'Home', url: 'https://www.example.com/' }, { name: 'Bedding', url: 'https://www.example.com/bedding' }, { name: 'Linen sheets', url: '' }] },
};
const NOTES = {
  Product: { doc: 'product', t: 'Use ratings and reviews only if shoppers can see the same ones on the page. Invented or copied reviews break Google\u2019s rules.' },
  FAQ: { doc: '', state: 'warn', t: 'Google stopped showing FAQ rich results in Search on May 7, 2026. This markup is still valid schema.org, but do not expect an expandable FAQ under your Google listing.' },
  LocalBusiness: { doc: 'local-business', t: 'Use the details of a real location that match what the page shows. Google does not show review stars for a business that marks up reviews about itself.' },
  Organization: { doc: 'organization', t: 'Google requires no fields here. Put it on your home page or about page. A logo should be at least 112 x 112 px.' },
  Article: { doc: 'article', t: 'Google requires no fields here. Images work best in 16:9, 4:3 and 1:1.' },
  Breadcrumb: { doc: 'breadcrumb', t: 'Google shows breadcrumbs in desktop results only (since January 2025). Mobile results show the domain.' },
};

// drop empty values, and objects that hold nothing but their @type
export function prune(v) {
  if (Array.isArray(v)) { const a = v.map(prune).filter(x => x !== undefined); return a.length ? a : undefined; }
  if (v && typeof v === 'object') { const o = {}; for (const [k, x] of Object.entries(v)) { const y = prune(x); if (y !== undefined) o[k] = y; } return Object.keys(o).some(k => k !== '@type') ? o : undefined; }
  if (typeof v === 'string') return v.trim() || undefined;
  return v === null || v === undefined || Number.isNaN(v) ? undefined : v;
}
const price = v => { const t = String(v).trim().replace(/[$€£\s]/g, '').replace(/,(?=\d{3}(\D|$))/g, '').replace(',', '.'); return /^\d+(\.\d+)?$/.test(t) ? t : ''; };
const many = v => { const a = lines(v); return a.length > 1 ? a : a[0]; };
const address = d => ({ '@type': 'PostalAddress', streetAddress: d.street, addressLocality: d.city, addressRegion: d.region, postalCode: d.postal, addressCountry: clean(d.country).length === 2 ? clean(d.country).toUpperCase() : d.country });
// nothing filled in = no markup at all
const ld = o => { const r = prune(o); return r ? { '@context': 'https://schema.org', ...r } : undefined; };

// -> { data, checks: [{s,t}], missing: required count, errors: other blocking problems }
export function buildSchema(kind, d) {
  const out = []; let missing = 0, errors = 0;
  const req = (ok, t) => { if (ok) out.push({ s: 'ok', t: `Required: ${t}` }); else { missing++; out.push({ s: 'err', t: `Required: ${t} is missing` }); } };
  const rec = (ok, t) => out.push(ok ? { s: 'ok', t: `Recommended: ${t}` } : { s: 'warn', t: `Recommended: add ${t}` });
  const bad = (cond, t) => { if (cond) { errors++; out.push({ s: 'err', t }); } };
  const urls = (v, name) => bad(lines(v).some(u => !isUrl(u)), `${name} must be a full web address starting with https://`);
  let data;
  if (kind === 'Product') {
    const p = price(d.price), rating = clean(d.ratingValue), count = clean(d.reviewCount), hasRating = rating || count, hasReview = clean(d.revAuthor) || clean(d.revRating) || clean(d.revBody);
    req(clean(d.name), 'product name');
    if (d.merchant) { req(lines(d.image).length, 'image'); req(p && Number(p) > 0, 'price above zero'); req(/^[A-Za-z]{3}$/.test(clean(d.currency)), 'three-letter currency code'); }
    else req(p || (rating && count) || (clean(d.revAuthor) && clean(d.revRating)), 'at least one of price, average rating or review');
    bad(clean(d.price) && !p, 'Write the price as a number, for example 189.00');
    bad(!d.merchant && p && !/^[A-Za-z]{3}$/.test(clean(d.currency)), 'A price needs a three-letter currency code');
    bad(hasRating && !(rating && count), 'An average rating needs both the rating and the number of reviews');
    bad(rating && !(Number(rating) >= 0 && Number(rating) <= 5), 'The average rating must be a number from 0 to 5');
    bad(count && !/^[1-9]\d*$/.test(count), 'The number of reviews must be a whole number above zero');
    bad(hasReview && !(clean(d.revAuthor) && clean(d.revRating)), 'A review needs both an author name and a rating');
    bad(clean(d.revRating) && !(Number(d.revRating) >= 0 && Number(d.revRating) <= 5), 'The review rating must be a number from 0 to 5');
    bad(clean(d.gtin) && !/^(\d{8}|\d{12,14})$/.test(clean(d.gtin)), 'A GTIN has 8, 12, 13 or 14 digits');
    urls(d.image, 'Each image'); urls(d.url, 'The product URL');
    const finite = d.retType === 'MerchantReturnFiniteReturnWindow', anyRet = clean(d.retCountry) || d.retType;
    bad(anyRet && !(/^[A-Za-z]{2}$/.test(clean(d.retCountry)) && d.retType), 'A return policy needs a two-letter country code and a policy type');
    bad(finite && !/^\d+$/.test(clean(d.retDays)), 'A limited return window needs the number of days');
    if (!d.merchant) rec(lines(d.image).length, 'an image');
    rec(clean(d.description), 'a description'); rec(clean(d.brand), 'a brand'); rec(clean(d.sku), 'a SKU'); rec(clean(d.gtin) || clean(d.mpn), 'a GTIN or MPN');
    rec(rating && count, 'average rating, if the page shows real ratings');
    if (d.merchant) rec(anyRet, 'a return policy');
    data = ld({ '@type': 'Product', name: d.name, image: many(d.image), description: d.description, sku: d.sku, gtin: clean(d.gtin), mpn: d.mpn, brand: { '@type': 'Brand', name: d.brand },
      offers: p ? { '@type': 'Offer', url: d.url, price: p, priceCurrency: clean(d.currency).toUpperCase(), availability: 'https://schema.org/' + d.availability, itemCondition: 'https://schema.org/' + d.condition, priceValidUntil: d.priceValidUntil,
        hasMerchantReturnPolicy: anyRet ? { '@type': 'MerchantReturnPolicy', applicableCountry: clean(d.retCountry).toUpperCase(), returnPolicyCategory: d.retType && 'https://schema.org/' + d.retType, merchantReturnDays: finite && /^\d+$/.test(clean(d.retDays)) ? Number(d.retDays) : undefined, returnFees: d.retFees && 'https://schema.org/' + d.retFees } : undefined } : undefined,
      aggregateRating: rating && count ? { '@type': 'AggregateRating', ratingValue: rating, reviewCount: count } : undefined,
      review: clean(d.revAuthor) && clean(d.revRating) ? { '@type': 'Review', author: { '@type': 'Person', name: d.revAuthor }, reviewRating: { '@type': 'Rating', ratingValue: clean(d.revRating), bestRating: '5' }, reviewBody: d.revBody } : undefined });
  } else if (kind === 'FAQ') {
    const full = d.items.filter(i => clean(i.q) && clean(i.a));
    req(full.length, 'at least one question with its answer');
    bad(d.items.some(i => !!clean(i.q) !== !!clean(i.a)), 'Every question needs an answer, and every answer a question');
    data = full.length ? ld({ '@type': 'FAQPage', mainEntity: full.map(i => ({ '@type': 'Question', name: clean(i.q), acceptedAnswer: { '@type': 'Answer', text: i.a.trim() } })) }) : undefined;
  } else if (kind === 'LocalBusiness') {
    req(clean(d.name), 'business name'); req(clean(d.street) && clean(d.city) && clean(d.country), 'address (street, city and country)');
    urls(d.url, 'The website'); urls(d.image, 'Each image'); urls(d.menu, 'The menu link');
    const lat = clean(d.lat), lng = clean(d.lng);
    bad((lat || lng) && !(lat && lng && Math.abs(Number(lat)) <= 90 && Math.abs(Number(lng)) <= 180), 'Enter both latitude and longitude as decimal numbers');
    bad(clean(d.priceRange).length >= 100, 'The price range must be under 100 characters');
    const hrs = d.hours.filter(x => x.days && (x.opens || x.closes));
    bad(hrs.some(x => !x.opens || !x.closes), 'Opening hours need both an opening and a closing time');
    rec(clean(d.telephone), 'a telephone number'); rec(clean(d.url), 'the website'); rec(hrs.length, 'opening hours'); rec(lat && lng, 'latitude and longitude'); rec(clean(d.priceRange), 'a price range'); rec(lines(d.image).length, 'an image');
    bad(lat && lng && [lat, lng].some(x => (x.split('.')[1] || '').length < 5), 'Give latitude and longitude at least 5 decimal places');
    const food = /Restaurant|Cafe|Bakery|Bar|Food/.test(d.type);
    data = ld({ '@type': d.type, name: d.name, image: many(d.image), url: d.url, telephone: d.telephone, priceRange: d.priceRange, address: address(d),
      geo: lat && lng ? { '@type': 'GeoCoordinates', latitude: Number(lat), longitude: Number(lng) } : undefined,
      openingHoursSpecification: hrs.filter(x => x.opens && x.closes).map(x => ({ '@type': 'OpeningHoursSpecification', dayOfWeek: x.days.split(','), opens: x.opens, closes: x.closes })),
      menu: food ? d.menu : undefined, servesCuisine: food ? d.cuisine : undefined });
  } else if (kind === 'Organization') {
    urls(d.url, 'The website'); urls(d.logo, 'The logo'); urls(d.sameAs, 'Each profile link');
    bad(clean(d.email) && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean(d.email)), 'Check the email address');
    rec(clean(d.name), 'the organization name'); rec(clean(d.url), 'the website'); rec(clean(d.logo), 'a logo'); rec(lines(d.sameAs).length, 'profile links'); rec(clean(d.description), 'a description'); rec(clean(d.telephone) || clean(d.email), 'a telephone number or email'); rec(clean(d.street) || clean(d.country), 'an address');
    data = ld({ '@type': d.type, name: d.name, url: d.url, logo: d.logo, description: d.description, email: d.email, telephone: d.telephone, address: address(d), sameAs: lines(d.sameAs) });
  } else if (kind === 'Article') {
    urls(d.url, 'The article URL'); urls(d.image, 'Each image'); urls(d.authorUrl, 'The author URL'); urls(d.logo, 'The publisher logo');
    bad(d.datePublished && d.dateModified && d.dateModified < d.datePublished, 'The updated date is earlier than the published date');
    rec(clean(d.headline), 'a headline'); rec(lines(d.image).length, 'an image'); rec(d.datePublished, 'the published date'); rec(d.dateModified, 'the updated date'); rec(clean(d.authorName), 'the author name'); rec(clean(d.authorUrl), 'an author page URL');
    data = ld({ '@type': d.type, headline: d.headline, image: many(d.image), datePublished: d.datePublished, dateModified: d.dateModified, mainEntityOfPage: d.url,
      author: clean(d.authorName) ? { '@type': d.authorType, name: d.authorName, url: d.authorUrl } : undefined,
      publisher: clean(d.publisher) ? { '@type': 'Organization', name: d.publisher, logo: d.logo ? { '@type': 'ImageObject', url: d.logo } : undefined } : undefined });
  } else {
    const items = d.items.filter(i => clean(i.name) || clean(i.url));
    req(items.length >= 2, 'at least two breadcrumb levels');
    bad(items.some(i => !clean(i.name)), 'Every level needs a name');
    bad(items.slice(0, -1).some(i => !clean(i.url)), 'Every level except the last needs a URL');
    bad(items.some(i => clean(i.url) && !isUrl(i.url)), 'Each URL must be a full web address starting with https://');
    data = items.length ? ld({ '@type': 'BreadcrumbList', itemListElement: items.map((i, n) => ({ '@type': 'ListItem', position: n + 1, name: i.name, item: i.url })) }) : undefined;
  }
  return { data, checks: out, missing, errors };
}
// "<" is escaped so text can never close the script tag
export const jsonText = data => JSON.stringify(data, null, 2).replace(/</g, '\\u003c');
export const scriptTag = data => `<script type="application/ld+json">\n${jsonText(data)}\n</script>`;

export function crumbsFromUrl(url) {
  const u = new URL(/^https?:\/\//i.test(url) ? url : 'https://' + url);
  if (!u.hostname.includes('.')) throw new Error('host');
  let at = u.origin;
  const parts = u.pathname.split('/').filter(Boolean);
  return [{ name: 'Home', url: u.origin + '/' }, ...parts.map(p => { at += '/' + p; let n = p; try { n = decodeURIComponent(p); } catch (e) { /* keep */ } n = n.replace(/\.\w{2,5}$/, '').replace(/[-_]+/g, ' '); return { name: n.charAt(0).toUpperCase() + n.slice(1), url: at }; })];
}

export function mountSchema(container, { slug }) {
  const s = store.load(slug, { type: 'Product', d: {} });
  if (!BLANK[s.type]) s.type = 'Product';
  for (const k of Object.keys(BLANK)) s.d[k] = { ...structuredClone(BLANK[k]), ...(s.d[k] || {}) };
  let built;
  const form = h('div', { class: 'grb-fields' }), note = h('div', { class: 'grb-note' }), ul = h('ul', { class: 'grb-checks' }), status = liveLine(), code = codeBox('Generated JSON-LD');
  const output = () => {
    built = buildSchema(s.type, s.d[s.type]);
    checklist(ul, built.checks);
    const n = built.missing, e = built.errors, w = built.checks.filter(c => c.s === 'warn').length;
    if (!built.data) status.set('Fill in the form to build the markup.', '');
    else if (n || e) status.set(`Not ready: ${n + e} thing${n + e === 1 ? '' : 's'} to fix`, 'err');
    else {
      const must = built.checks.some(c => c.t.startsWith('Required'));
      status.set(w ? `${must ? 'Required fields complete' : 'No required fields'}. ${w} recommended field${w === 1 ? '' : 's'} left to add.` : 'All checked fields are complete.', 'ok');
    }
    code.textContent = built.data ? scriptTag(built.data) : 'Your JSON-LD appears here.';
  };
  const save = () => { store.save(slug, s); output(); };

  const tag = (el, level) => { const l = el.querySelector('label'); if (l && level) l.append(h('span', { class: 'grb-lv ' + level }, level === 'req' ? 'required' : 'recommended')); return el; };
  function draw() {
    const kind = s.type, d = s.d[kind];
    const B = binder(d, key => { save(); if (key === 'merchant' || key === 'retType' || (key === 'type' && kind === 'LocalBusiness')) { draw(); form.querySelector(`[data-k="${key}"] input, [data-k="${key}"] select`)?.focus(); } });
    const k = (key, el) => { el.dataset.k = key; return el; };
    const T = (key, label, level, o) => tag(k(key, B.text(key, label, o)), level);
    const A = (key, label, level, o) => tag(k(key, B.area(key, label, o)), level);
    const P = (key, label, choices, level) => tag(k(key, B.pick(key, label, choices)), level);
    const two = (...x) => h('div', { class: 'bz-2' }, ...x), three = (...x) => h('div', { class: 'bz-3' }, ...x);
    const sub = (title, ...x) => h('details', { class: 'grb-more', open: true }, h('summary', {}, title), ...x);
    const url = { type: 'url', placeholder: 'https://' };
    // repeatable rows
    const rows = (arr, make, blank, noun, max = 50) => {
      const box = h('div', { class: 'grb-reps' });
      const add = btn('Add ' + noun, () => { if (arr.length >= max) return; arr.push(blank()); save(); paint(); box.querySelector('.grb-rep:last-of-type input, .grb-rep:last-of-type textarea')?.focus(); });
      const paint = () => box.replaceChildren(...arr.map((it, i) => h('div', { class: 'grb-rep', role: 'group', 'aria-label': `${noun} ${i + 1}` },
        h('div', { class: 'grb-rep-h' }, h('b', {}, `${noun.charAt(0).toUpperCase() + noun.slice(1)} ${i + 1}`), h('button', { class: 'iconbtn', type: 'button', 'aria-label': `Remove ${noun} ${i + 1}`, disabled: arr.length === 1, onclick: () => { arr.splice(i, 1); save(); paint(); add.focus(); announce('Removed.'); } }, icon('trash', 'sm'))),
        make(it, binder(it, save)))), add);
      paint(); return box;
    };
    let body;
    if (kind === 'Product') body = [
      k('merchant', B.tick('merchant', 'Shoppers can buy this on the page', { help: 'On: checked as a merchant listing. Off: checked as a product snippet, such as a review page.' })),
      T('name', 'Product name', 'req'), A('image', 'Image URLs, one per line', d.merchant ? 'req' : 'rec', { rows: 2, placeholder: 'https://' }), A('description', 'Description', 'rec'),
      two(T('brand', 'Brand', 'rec'), T('sku', 'SKU', 'rec')), two(T('gtin', 'GTIN (barcode number)', 'rec'), T('mpn', 'MPN')),
      sub('Price and availability', two(T('price', 'Price', d.merchant ? 'req' : '', { inputmode: 'decimal' }), T('currency', 'Currency code', d.merchant ? 'req' : '', { maxlength: 3 })),
        two(P('availability', 'Availability', [['InStock', 'In stock'], ['OutOfStock', 'Out of stock'], ['PreOrder', 'Pre-order'], ['BackOrder', 'Back order'], ['Discontinued', 'Discontinued']]), P('condition', 'Condition', [['NewCondition', 'New'], ['UsedCondition', 'Used'], ['RefurbishedCondition', 'Refurbished']])),
        two(T('priceValidUntil', 'Price valid until', '', { type: 'date' }), T('url', 'Product URL', '', url))),
      sub('Ratings and reviews (only real ones shown on the page)', two(T('ratingValue', 'Average rating (0 to 5)', '', { inputmode: 'decimal' }), T('reviewCount', 'Number of reviews', '', { inputmode: 'numeric' })),
        two(T('revAuthor', 'One review: author name'), T('revRating', 'One review: rating', '', { inputmode: 'decimal' })), A('revBody', 'One review: text')),
      sub('Return policy', two(T('retCountry', 'Country code', '', { maxlength: 2, placeholder: 'US' }), P('retType', 'Policy', [['', 'Not included'], ['MerchantReturnFiniteReturnWindow', 'Returns within a set time'], ['MerchantReturnUnlimitedWindow', 'Returns at any time'], ['MerchantReturnNotPermitted', 'No returns']])),
        two(d.retType === 'MerchantReturnFiniteReturnWindow' ? T('retDays', 'Days to return', '', { inputmode: 'numeric' }) : null, P('retFees', 'Return fees', [['', 'Not stated'], ['FreeReturn', 'Free returns'], ['ReturnShippingFees', 'Customer pays return shipping']])))];
    else if (kind === 'FAQ') body = [rows(d.items, (it, R) => [tag(R.text('q', 'Question'), 'req'), tag(R.area('a', 'Answer'), 'req')], () => ({ q: '', a: '' }), 'question')];
    else if (kind === 'LocalBusiness') body = [
      P('type', 'Business type', [['LocalBusiness', 'Local business (general)'], ['Store', 'Store'], ['ClothingStore', 'Clothing store'], ['Restaurant', 'Restaurant'], ['CafeOrCoffeeShop', 'Cafe or coffee shop'], ['Bakery', 'Bakery'], ['BeautySalon', 'Beauty salon'], ['Dentist', 'Dentist'], ['MedicalClinic', 'Medical clinic'], ['AutoRepair', 'Auto repair'], ['Plumber', 'Plumber'], ['Electrician', 'Electrician'], ['RealEstateAgent', 'Real estate agent'], ['LegalService', 'Legal service'], ['Hotel', 'Hotel']]),
      T('name', 'Business name', 'req'), T('street', 'Street address', 'req'), two(T('city', 'City', 'req'), T('region', 'State or region')), two(T('postal', 'Postal code'), T('country', 'Country (two letters)', 'req', { placeholder: 'US' })),
      two(T('telephone', 'Telephone', 'rec', { type: 'tel' }), T('url', 'Website', 'rec', url)), two(T('priceRange', 'Price range', 'rec', { placeholder: '$$' }), T('image', 'Image URL', 'rec', url)),
      two(T('lat', 'Latitude', 'rec', { inputmode: 'decimal' }), T('lng', 'Longitude', 'rec', { inputmode: 'decimal' })),
      /Restaurant|Cafe|Bakery/.test(d.type) ? two(T('menu', 'Menu URL', 'rec', url), T('cuisine', 'Cuisine', 'rec')) : null,
      sub('Opening hours', h('p', { class: 'help' }, 'For a full day use 00:00 to 23:59. For closed all day use 00:00 to 00:00.'), rows(d.hours, (it, R) => {
        const set = new Set(it.days.split(',').filter(Boolean));
        return [h('div', { class: 'grb-days', role: 'group', 'aria-label': 'Days' }, DAYS.map(day => h('button', { class: 'bz-chip', type: 'button', 'aria-pressed': String(set.has(day)), 'aria-label': day, onclick: e => { set.has(day) ? set.delete(day) : set.add(day); e.currentTarget.setAttribute('aria-pressed', String(set.has(day))); it.days = DAYS.filter(x => set.has(x)).join(','); save(); } }, day.slice(0, 3)))),
          two(R.text('opens', 'Opens', { type: 'time' }), R.text('closes', 'Closes', { type: 'time' }))];
      }, () => ({ days: '', opens: '', closes: '' }), 'time slot', 14))];
    else if (kind === 'Organization') body = [
      P('type', 'Type', [['Organization', 'Organization'], ['OnlineStore', 'Online store'], ['Corporation', 'Corporation'], ['NGO', 'Non-profit (NGO)'], ['EducationalOrganization', 'Educational organization']]),
      T('name', 'Name', 'rec'), two(T('url', 'Website', 'rec', url), T('logo', 'Logo URL', 'rec', url)), A('description', 'Description', 'rec'),
      two(T('email', 'Email', 'rec', { type: 'email' }), T('telephone', 'Telephone', 'rec', { type: 'tel' })), A('sameAs', 'Profile links, one per line', 'rec', { placeholder: 'https://' }),
      sub('Address', T('street', 'Street address'), two(T('city', 'City'), T('region', 'State or region')), two(T('postal', 'Postal code'), T('country', 'Country (two letters)')))];
    else if (kind === 'Article') body = [
      P('type', 'Article type', [['BlogPosting', 'Blog post'], ['Article', 'Article'], ['NewsArticle', 'News article']]),
      T('headline', 'Headline', 'rec'), T('url', 'Article URL', '', url), A('image', 'Image URLs, one per line', 'rec', { rows: 2, placeholder: 'https://' }),
      two(T('datePublished', 'Published', 'rec', { type: 'date' }), T('dateModified', 'Updated', 'rec', { type: 'date' })),
      two(P('authorType', 'Author is a', [['Person', 'Person'], ['Organization', 'Organization']]), T('authorName', 'Author name', 'rec')), T('authorUrl', 'Author page URL', 'rec', url),
      two(T('publisher', 'Publisher name'), T('logo', 'Publisher logo URL', '', url))];
    else {
      const err = h('p', { class: 'err-t', role: 'alert' });
      body = [h('div', { class: 'grb-inline' }, T('page', 'Page URL (optional)', '', url), btn('Fill levels from URL', () => { try { d.items = crumbsFromUrl(clean(d.page)); save(); draw(); announce(`${d.items.length} levels added. Check the names.`); } catch (e) { err.textContent = 'Enter a full page address, such as https://www.example.com/shop/item.'; } })), err,
        rows(d.items, (it, R) => [two(tag(R.text('name', 'Name'), 'req'), R.text('url', 'URL', url))], () => ({ name: '', url: '' }), 'level', 12)];
    }
    form.replaceChildren(...body.filter(Boolean));
    const n = NOTES[kind];
    note.className = 'grb-note ' + (n.state || '');
    note.replaceChildren(icon(n.state ? 'alert' : 'info', 'sm'), h('p', {}, n.t, ' ', h('a', { href: n.doc ? DOC + n.doc : 'https://developers.google.com/search/updates', target: '_blank', rel: 'noopener noreferrer' }, n.doc ? 'Google documentation' : 'Google updates log', h('span', { class: 'sr' }, ' (opens in a new tab)'))));
    output();
  }

  const redraw = () => { container.replaceChildren(); mountSchema(container, { slug }); container.querySelector('.grb-top button')?.focus(); };
  const pickType = chips({ label: 'Markup type', choices: TYPES, value: s.type, onPick: v => { s.type = v; store.save(slug, s); draw(); } });
  const ready = () => { if (built?.data) return true; status.set('Nothing to download yet. Fill in the form first.', 'err'); return false; };
  container.replaceChildren(h('div', { class: 'grb' },
    sampleBar(() => { s.d[s.type] = { ...structuredClone(BLANK[s.type]), ...structuredClone(SAMPLE[s.type]) }; store.save(slug, s); redraw(); announce('Sample data loaded.'); }, () => { s.d[s.type] = structuredClone(BLANK[s.type]); store.save(slug, s); redraw(); }),
    pickType, note,
    h('div', { class: 'bz-grid' },
      h('div', { class: 'bz-form' }, card('Details', form)),
      h('div', { class: 'bz-side grb-flow' },
        card('Markup', status, code,
          h('div', { class: 'grb-bar' }, copyButton(() => built?.data && scriptTag(built.data), 'Copy script tag', 'btn btn-primary btn-sm'), copyButton(() => built?.data && jsonText(built.data), 'Copy JSON only'),
            btn('Download .json', () => { if (ready()) saveBlob(new Blob([jsonText(built.data)], { type: 'application/ld+json' }), s.type.toLowerCase() + '-schema.json'); }, { ic: 'download' })),
          h('p', { class: 'help' }, 'Paste the script tag into the page it describes, then test it with ', h('a', { href: 'https://search.google.com/test/rich-results', target: '_blank', rel: 'noopener noreferrer' }, 'Google’s Rich Results Test', h('span', { class: 'sr' }, ' (opens in a new tab)')), '. Google decides whether to show a rich result.')),
        card('Field check', ul)))));
  draw();
}
