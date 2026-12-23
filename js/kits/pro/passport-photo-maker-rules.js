// Photo rules used by the passport photo maker. Every number below was checked on 2026-12-23.
// via: 'page'   = the official page or PDF was opened and read directly
//      'search' = the official site refused automated reading, so its published wording was read through search results for that official site
// Sizes are millimetres. head = [min, max] from chin to top of head. eye = [min, max] share of the photo height, measured up from the bottom edge.
// digital.mode 'crop' = the tool makes the file. 'original' = the authority wants the uncropped photo, so the tool only checks it.
export const CHECKED = '23 December 2026';
const IN = 25.4;

export const PRESETS = [
  {
    id: 'us-passport', group: 'United States', name: 'US passport', w: 2 * IN, h: 2 * IN, size: '2 × 2 in (51 × 51 mm)', head: [IN, 1.375 * IN], headText: '1 to 1⅜ in (25 to 35 mm)', eyeAim: .615, crown: 'skull',
    background: 'Plain white or off-white, no shadows', white: true, recent: 'Taken in the last 6 months', glasses: 'No glasses',
    edit: 'The State Department says not to change the photo with software, phone apps, filters or artificial intelligence. That includes swapping the background, so this tool does not offer it.',
    print: 'Print on matte or glossy photo quality paper.',
    digital: { mode: 'original', minKB: 54, maxKB: 10240, text: 'Renewing online? Upload your original camera photo, not a cropped copy. The upload page asks for a JPG, PNG, HEIC or HEIF between 54 KB and 10 MB.' },
    url: 'https://travel.state.gov/en/passports/apply/help/photos.html', source: 'travel.state.gov', via: 'search',
    more: 'https://travel.state.gov/en/passports/renew-replace/online/upload-digital-photo.html',
  },
  {
    id: 'us-visa', group: 'United States', name: 'US visa (DS-160)', w: 2 * IN, h: 2 * IN, size: '2 × 2 in (51 × 51 mm)', head: [.5 * 2 * IN, .69 * 2 * IN], headText: '50% to 69% of the photo height', eye: [.56, .69], eyeAim: .625, crown: 'hair',
    background: 'Plain white or off-white', white: true, recent: 'Taken in the last 6 months', glasses: 'No glasses',
    edit: 'The State Department says the photo must not be digitally enhanced or altered to change how you look. This tool only crops, scales and straightens.',
    print: 'Print on photo quality paper.',
    digital: { mode: 'crop', w: 1, h: 1, minH: 600, maxH: 1200, maxKB: 240, text: 'Square JPEG, 600 to 1200 px, 240 KB or less.' },
    url: 'https://travel.state.gov/content/travel/en/us-visas/visa-information-resources/photos/digital-image-requirements.html', source: 'travel.state.gov', via: 'search',
  },
  {
    id: 'uk-passport', group: 'United Kingdom', name: 'UK passport (printed photo)', w: 35, h: 45, size: '35 × 45 mm', head: [29, 34], headText: '29 to 34 mm', crown: 'skull',
    background: 'Plain cream or light grey', recent: 'Taken in the last month', glasses: 'Avoid glasses unless you must wear them',
    edit: 'GOV.UK says the photo must be unaltered by computer software and must not be a cut-down version of a larger picture. Take it as a close head and shoulders shot. If you are unsure, use a photo booth or shop.',
    print: 'GOV.UK asks for two identical photos, printed to a professional standard on plain white photo paper with no border.',
    digital: { mode: 'original', minKB: 50, maxKB: 10240, minW: 600, minHpx: 750, text: 'Applying online? GOV.UK says not to crop: it crops the photo for you. Upload the original, at least 600 × 750 px and 50 KB to 10 MB.' },
    url: 'https://www.gov.uk/photos-for-passports/photo-requirements', source: 'GOV.UK', via: 'page',
  },
  {
    id: 'canada-visa', group: 'Canada', name: 'Canada visitor visa', w: 35, h: 45, size: '35 × 45 mm or larger', head: [31, 36], headText: '31 to 36 mm', crown: 'skull',
    background: 'Plain white or light-coloured', recent: 'Taken in the last 6 months', glasses: 'Clear prescription glasses are allowed if your eyes are visible',
    edit: 'The Canadian visa sheet says digital photos must not be altered in any way. Do not retouch the photo before you load it here.',
    print: 'You need two identical photos on quality photographic paper.', digital: null,
    url: 'https://www.canada.ca/en/immigration-refugees-citizenship/services/application/application-forms-guides/temporary-resident-visa-application-photograph-specifications.html', source: 'Canada.ca', via: 'page',
  },
  {
    id: 'india-passport', group: 'India', name: 'India passport', w: 35, h: 45, size: '35 × 45 mm', head: [36, 38.25], headText: '80% to 85% of the photo (36 to 38 mm)', crown: 'hair',
    background: 'White', white: true, recent: 'Use a recent photo', glasses: 'Take glasses off',
    edit: 'The Indian guidelines say photos should be unaltered by computer software. The background has to be white when you take the picture.',
    print: 'The guidelines give the size in pixels. 35 × 45 mm is the matching print size used by the application centres.',
    digital: { mode: 'crop', w: 7, h: 9, exact: [630, 810], userKB: 250, text: 'Colour JPEG, exactly 630 × 810 px. The guideline gives no file size limit, so 250 KB is set below. Change it if your upload page says something else.' },
    url: 'https://www.indiainnewyork.gov.in/pdf/marquee/Guidelines-for-ICAO-Compliant-Photographs-for-Passport-Application-26Nov2025.pdf', source: 'Consulate General of India, New York', via: 'page',
  },
  {
    id: 'india-visa', group: 'India', name: 'India visa and e-Visa', w: 2 * IN, h: 2 * IN, size: '2 × 2 in (5 × 5 cm)', head: [25, 35], headText: '25 to 35 mm', eye: [.6, .7], eyeAim: .635, crown: 'hair',
    background: 'Plain white or light-coloured', white: true, recent: 'Use a recent photo', glasses: 'Eyes open and clearly visible',
    edit: 'Use a natural, unedited photo. This tool only crops and scales it.',
    print: 'Print without a border.',
    digital: { mode: 'crop', w: 1, h: 1, minH: 350, maxH: 1000, minKB: 10, maxKB: 300, text: 'Square JPEG, 350 to 1000 px, 10 to 300 KB. The e-Visa page allows up to 1 MB, so a file under 300 KB suits both.' },
    url: 'https://www.eoibucharest.gov.in/docs/Photo%20Requirements%20for%20Visa.pdf', source: 'Embassy of India, Bucharest', via: 'page', more: 'https://indianvisaonline.gov.in/evisa/',
  },
  {
    id: 'schengen-visa', group: 'Europe', name: 'Schengen visa', w: 35, h: 45, size: '35 × 45 mm', head: [32, 36], headText: '32 to 36 mm (70% to 80%)', crown: 'skull',
    background: 'One plain, bright colour, ideally light grey', recent: 'Usually taken in the last 6 months, some consulates say 3', glasses: 'Eyes fully visible, no tinted lenses',
    edit: 'Several consulates, including German and Italian ones, refuse digitally altered photos. Background changes count as altering.',
    print: 'Print at 600 dpi on high-quality paper. For children aged 9 and under the German guide allows a head of 22 to 36 mm.', digital: null, dpi: 600,
    url: 'https://digital.diplo.de/api/uploads/biometric_photos_instruction_0eb9a4741a.pdf', source: 'German Federal Foreign Office', via: 'page',
    extra: 'Each consulate sets its own details, so also check the one handling your visa.',
  },
  {
    id: 'australia-passport', group: 'Asia Pacific', name: 'Australia passport', w: 35, h: 45, size: '35 × 45 mm (up to 40 × 50 mm)', head: [32, 36], headText: '32 to 36 mm', crown: 'skull',
    background: 'Plain white or light grey', recent: 'Less than 6 months old', glasses: 'No glasses',
    edit: 'The Australian Passport Office does not allow retouching, and missions say digitally altered backgrounds are rejected.',
    print: 'Home inkjet prints are not accepted. Ask a photo shop for a dye-sublimation print on glossy paper of at least 200 gsm.', digital: null,
    url: 'https://www.passports.gov.au/PhotoGuidelines', source: 'Australian Passport Office', via: 'search', more: 'https://uk.embassy.gov.au/lhlh/passportFAQ.html',
  },
  {
    id: 'nz-visa', group: 'Asia Pacific', name: 'New Zealand visa', w: 35, h: 45, size: '35 × 45 mm', head: [31.5, 36], headText: '70% to 80% of the photo', crown: 'skull',
    background: 'Plain and neutral', recent: 'Taken in the last 6 months', glasses: 'Clear lenses with no glare',
    edit: 'Immigration New Zealand says not to alter the photo in any way, including with AI tools, filters or colour and brightness changes.',
    print: 'The 35 × 45 mm print is for paper applications.',
    digital: { mode: 'crop', w: 3, h: 4, minH: 1200, maxH: 3000, minKB: 512, maxKB: 3072, text: 'Portrait JPG with a 3:4 shape, at least 900 × 1200 px, 512 KB to about 3 MB.' },
    url: 'https://www.immigration.govt.nz/process-to-apply/applying-for-a-visa/applying-online/uploading-documents-and-photos/visa-and-nzeta-photos/', source: 'Immigration New Zealand', via: 'page',
  },
  {
    id: 'singapore-passport', group: 'Asia Pacific', name: 'Singapore passport', w: 35, h: 45, size: '35 × 45 mm', head: [30, 35], headText: 'At least ⅔ of the photo (30 to 35 mm)', crown: 'skull',
    background: 'White, or light grey if your hair or head covering is white', white: true, recent: 'Use a new photo (the MFA sheet says 3 months)', glasses: 'Eyes fully visible, no tinted lenses',
    edit: 'ICA lets you resize the photo but not alter or enhance it in any other way.',
    print: 'Print on matt or semi-matt paper with no border.',
    digital: { mode: 'crop', w: 400, h: 514, exact: [400, 514], maxKB: 8192, text: 'JPG, exactly 400 × 514 px, up to 8 MB.' },
    url: 'https://www.ica.gov.sg/photo-guidelines', source: 'ICA Singapore', via: 'page',
  },
  {
    id: 'china-visa', group: 'Asia Pacific', name: 'China visa', w: 33, h: 48, size: '33 × 48 mm', head: [28, 33], headText: '28 to 33 mm (head width 15 to 22 mm)', crown: 'skull',
    background: 'White, or close to white', white: true, recent: 'Taken in the last 6 months', glasses: 'No thick rims, tint or glare',
    edit: 'The photo should keep its natural tone, with no edge frame. This tool only crops and scales it.',
    print: 'Print in colour with no border.', digital: null,
    url: 'https://losangeles.china-consulate.gov.cn/eng/visa/chinavisa/201611/t20161122_5421687.htm', source: 'Consulate General of China, Los Angeles', via: 'page',
  },
  {
    id: 'japan-visa', group: 'Asia Pacific', name: 'Japan visa', w: 35, h: 45, size: '35 × 45 mm', head: [32, 36], headText: '32 to 36 mm', crown: 'skull',
    background: 'Plain white or light-coloured', white: true, recent: 'Taken in the last 6 months', glasses: 'Eyes clearly visible',
    edit: 'At least one Japanese embassy says digitally modified photos are not acceptable.',
    print: 'Print on photo quality paper with no border.', digital: null,
    url: 'https://www.denver.us.emb-japan.go.jp/itpr_en/visa07.html', source: 'Consulate General of Japan, Denver', via: 'search',
    extra: 'Some Japanese missions ask for 45 × 45 mm instead, so check the one you are applying to.',
  },
];

// Documents that were researched and deliberately left out.
export const NOT_OFFERED = 'Canadian passports and permanent resident cards are not listed on purpose: Canada asks for an uncropped photo taken by a commercial photographer.';

export function customPreset(c) {
  const n = (v, lo, hi, d) => { const x = parseFloat(v); return Number.isFinite(x) ? Math.min(hi, Math.max(lo, x)) : d; };
  const w = n(c.w, 15, 100, 35), h = n(c.h, 15, 100, 45);
  const lo = parseFloat(c.lo), hi = parseFloat(c.hi), head = lo > 0 && hi >= lo && hi < h ? [lo, hi] : null, px = parseInt(c.px, 10);
  return {
    id: 'custom', name: 'Custom size', w, h, size: `${w} × ${h} mm`, head, headText: head ? `${lo} to ${hi} mm` : 'Not set', crown: 'skull', custom: true,
    background: 'Check your official page', recent: 'Check your official page', edit: 'Most passport offices refuse retouched photos and changed backgrounds. This tool only crops, scales and straightens.', print: 'Print on photo quality paper.',
    digital: px >= 100 ? { mode: 'crop', w, h, exact: [Math.min(4000, px), Math.min(6000, Math.round(px * h / w))], userKB: 500, text: `JPG, ${Math.min(4000, px)} px wide.` } : null,
  };
}
export const presetOf = (id, custom) => PRESETS.find(p => p.id === id) || customPreset(custom || {});