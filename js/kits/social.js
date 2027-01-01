// Social media tools: paste a link to a public post, get its video or pictures.
// The browser cannot read those sites itself, so our own small server does (server/social-dl). It stores nothing.
import { h, icon, announce, emit, registerIcons } from '../core.js';

const API = 'https://ecomswift-social-dl.auditify-selfhost.workers.dev/api';
const SITE = 'https://www.ecomswiftllc.com';
const CHROME = 'https://chromewebstore.google.com/detail/image-video-downloader-ph/pkkbpjhmfjjmpmokfalpfccicgidpleb';
const EDGE = 'https://microsoftedge.microsoft.com/addons/detail/nkneagolbinjlaglgmjnbkpajaidmola';
const ASSETS = 'https://ecomswiftllc.github.io/legal/home/ext/';

registerIcons({
  'soc-video': '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="m10 9.5 5 2.5-5 2.5z"/>',
  'soc-image': '<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="8.5" cy="9.5" r="1.6"/><path d="m4 17.5 5-4.5 3.5 3 3-2.5 4.5 4"/>',
  'soc-save': '<path d="M12 4v11"/><path d="m7 10.5 5 5 5-5"/><path d="M5 19.5h14"/>',
  'soc-paste': '<rect x="6" y="5" width="12" height="16" rx="2.5"/><path d="M9 5V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v1"/><path d="M9 11h6M9 15h4"/>',
  'soc-audio': '<path d="M9 18V6l10-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/>',
});

const NAMES = { tiktok: 'TikTok', instagram: 'Instagram', facebook: 'Facebook', x: 'X', pinterest: 'Pinterest', snapchat: 'Snapchat', threads: 'Threads' };
const HOSTS = [
  ['tiktok', /(^|\.)tiktok\.com$/], ['instagram', /(^|\.)instagram\.com$/], ['facebook', /(^|\.)facebook\.com$|^fb\.watch$/],
  ['x', /^(www\.|mobile\.)?(x|twitter)\.com$/], ['pinterest', /(^|\.)pinterest\.[a-z.]+$|^pin\.it$/], ['snapchat', /(^|\.)snapchat\.com$/], ['threads', /(^|\.)threads\.(com|net)$/],
];
const linkIn = (text) => {
  const t = String(text || '').trim();
  const m = t.match(/https?:\/\/[^\s"'<>]+/i) || t.match(/^[\w.-]+\.[a-z]{2,}\/\S*/i);
  return m ? m[0] : '';
};
const detect = (text) => {
  const link = linkIn(text); if (!link) return '';
  try { const host = new URL(/^https?:/i.test(link) ? link : 'https://' + link).hostname.toLowerCase(); const hit = HOSTS.find(([, re]) => re.test(host)); return hit ? hit[0] : ''; } catch { return ''; }
};

const ERRORS = {
  bad_url: 'That is not a TikTok, Instagram, Facebook, X, Pinterest, Snapchat or Threads link. Open the post, tap Share, copy the link and paste it here.',
  need_post: 'That link opens a profile or a feed. Open the single post, copy its link and paste it here.',
  not_found: 'We could not open that post. It may be private, deleted, or shown only to people who are logged in.',
  login_only: 'Stories need a login, so they cannot be downloaded here. Paste a link to a public post or reel.',
  no_media: 'That post has no video or picture to download.',
  blocked: 'The platform did not answer this time. Wait a minute, then press the button again.',
  slow_down: 'That is a lot of links at once. Wait a minute, then try again.',
  network: 'We could not reach our download server. Check your connection, then try again.',
};

const ext = (href, cls, ...kids) => h('a', { class: cls, href, target: '_blank', rel: 'noopener' }, ...kids, h('span', { class: 'sr' }, ' (opens in a new tab)'));

function promo() {
  return h('section', { class: 'soc-snag', 'aria-labelledby': 'soc-snag-h' },
    h('div', { class: 'soc-snag-text' },
      h('div', { class: 'soc-snag-brand' }, h('img', { src: ASSETS + 'icon/image-video-downloader.webp?v=2', alt: '', width: 44, height: 44, loading: 'lazy' }), h('span', {}, 'Snag by Ecom Swift LLC')),
      h('h2', { id: 'soc-snag-h' }, 'Install our image and video downloader Chrome extension'),
      h('p', {}, 'Snag lists every picture and video on the page you have open, so you can pick what to keep without copying links one at a time.'),
      h('div', { class: 'soc-snag-cta' },
        ext(CHROME, 'soc-store', h('img', { src: ASSETS + 'chrome.webp?v=2', alt: '', width: 20, height: 20, loading: 'lazy' }), 'Add to Chrome'),
        ext(EDGE, 'soc-store soc-store-2', h('img', { src: ASSETS + 'edge.webp?v=2', alt: '', width: 20, height: 20, loading: 'lazy' }), 'Get it for Edge')),
      h('p', { class: 'soc-fine' }, 'For Chrome and Edge on a computer. Free to install. On Chrome, saving up to 720p is free; higher resolutions need Snag Pro. On Edge, saving needs Snag Pro. ',
        ext(SITE + '/extensions/image-video-downloader', 'soc-more', 'See all features'))),
    h('img', { class: 'soc-shot', src: ASSETS + 'shot/image-video-downloader-1.webp?v=2', alt: 'Snag showing the videos and pictures found on a web page', loading: 'lazy', width: 640, height: 400 }));
}

function mountDownloader(root, tool) {
  const cfg = tool.social;
  const id = 'soc-' + tool.id;
  const input = h('input', { id, class: 'soc-input', type: 'url', inputmode: 'url', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', placeholder: 'Paste the link here', 'aria-describedby': id + '-help' });
  const badge = h('span', { class: 'soc-badge', 'aria-hidden': 'true', hidden: true });
  const paste = h('button', { type: 'button', class: 'soc-paste' }, icon('soc-paste', 'sm'), h('span', {}, 'Paste'));
  const label = h('span', {}, cfg.button);
  const go = h('button', { type: 'submit', class: 'btn btn-primary soc-go' }, icon('soc-save', 'sm'), label);
  const out = h('div', { class: 'soc-out' });
  const showBadge = () => { const p = detect(input.value); badge.textContent = p ? NAMES[p] : ''; badge.hidden = !p; };
  let busy = false, turn = 0;

  const alarm = (text, field) => {
    out.replaceChildren(h('div', { class: 'alert err', role: 'alert' }, icon('alert'), h('span', {}, text)));
    if (field) input.setAttribute('aria-invalid', 'true');
  };
  const fail = (code) => alarm(ERRORS[code] || ERRORS.blocked, code === 'bad_url' || code === 'need_post');

  async function run() {
    const value = input.value.trim();
    if (!value) { alarm('Paste a post link first.', true); input.focus(); return; }
    if (!detect(value)) { fail('bad_url'); input.focus(); return; }
    if (busy) return;
    busy = true; const mine = ++turn; go.setAttribute('aria-disabled', 'true'); // not disabled: the button keeps keyboard focus label.textContent = 'Getting the file';
    out.replaceChildren(h('div', { class: 'soc-wait' }, h('span', { class: 'soc-spin', 'aria-hidden': 'true' }), h('span', {}, 'Reading the post. This takes a few seconds.')));
    announce('Reading the post');
    let data = null, code = '';
    try {
      const r = await fetch(API + '?url=' + encodeURIComponent(linkIn(value)), { referrerPolicy: 'strict-origin', signal: AbortSignal.timeout ? AbortSignal.timeout(45000) : undefined });
      const j = await r.json().catch(() => null);
      if (r.ok && j && j.items) data = j; else code = (j && j.error) || 'blocked';
    } catch { code = 'network'; }
    busy = false; go.removeAttribute('aria-disabled'); label.textContent = cfg.button;
    if (mine !== turn) return;
    if (data) { show(data); emit('tool_used', { tool: tool.id }); } else { fail(code); }
  }

  const gradeOf = (item) => (/^(hd|sd)$/i.test(item.quality || '') ? item.quality.toUpperCase() : '');

  // One card per file. The HD and SD copies of one video share a card with a button each.
  function card(files, i, many) {
    const item = files[0];
    const what = item.kind === 'video' ? 'video' : item.kind === 'audio' ? 'sound' : 'image';
    const number = many ? ' ' + (i + 1) : '';
    const size = files.length > 1 || gradeOf(item) ? files.map(gradeOf).join(' and ') : item.width && item.height ? item.width + ' \u00d7 ' + item.height : item.quality || '';
    const type = item.name.split('.').pop().toUpperCase();
    const media = h('div', { class: 'soc-thumb' }, icon(item.kind === 'video' ? 'soc-video' : item.kind === 'audio' ? 'soc-audio' : 'soc-image'));
    if (item.preview) {
      const img = h('img', { src: item.preview, alt: '', loading: 'lazy' });
      img.addEventListener('error', () => img.remove());
      media.append(img);
    }
    return h('li', { class: 'soc-card' }, media,
      h('p', { class: 'soc-meta' }, h('strong', {}, what[0].toUpperCase() + what.slice(1) + number), h('span', {}, [type, size].filter(Boolean).join(', '))),
      files.map((f, n) => {
        const name = 'Download ' + (gradeOf(f) ? gradeOf(f) + ' ' : '') + what;
        return h('a', { class: 'btn ' + (n ? 'btn-quiet' : 'btn-primary') + ' soc-dl', href: f.download, rel: 'noopener', 'aria-label': name + number }, icon('soc-save', 'sm'), name);
      }));
  }

  function show(data) {
    // What the visitor came for goes first: pictures on the image tools, video elsewhere. Sound comes last.
    const order = cfg.want === 'image' ? { image: 0, video: 1, audio: 2 } : { video: 0, image: 1, audio: 2 };
    const items = [...data.items].sort((a, b) => order[a.kind] - order[b.kind]);
    const pictures = items.filter((x) => x.kind === 'image');
    const graded = items.filter((x) => x.kind === 'video' && gradeOf(x));
    const groups = items.filter((x) => !graded.includes(x) || x === graded[0]).map((x) => (x === graded[0] ? graded : [x]));
    const head = h('div', { class: 'soc-res-h' },
      h('h2', {}, String(data.title || '').replace(/^[\d.,]+[KMB]? views(\s+\u00b7\s+[\d.,]+[KMB]? reactions)?\s*\|\s*/i, '') || data.platformName + ' post'),
      h('p', {}, data.author ? data.platformName + ', ' + (/\s/.test(data.author) ? data.author : '@' + data.author) : data.platformName));
    const notes = [];
    if (cfg.want === 'image' && !pictures.length) notes.push('This post has no separate picture, so here is its video.');
    if (cfg.want === 'video' && !items.some((x) => x.kind === 'video')) notes.push('This post has no video, so here are its pictures.');
    const all = pictures.length > 1 ? h('button', { type: 'button', class: 'btn btn-quiet soc-all' }, icon('soc-save', 'sm'), 'Download all ' + pictures.length + ' images') : null;
    if (all) all.addEventListener('click', () => pictures.forEach((p, i) => setTimeout(() => { const a = h('a', { href: p.download, rel: 'noopener' }); out.append(a); a.click(); a.remove(); }, i * 700)));
    out.replaceChildren(head, ...notes.map((n) => h('p', { class: 'soc-note' }, n)), all || '',
      h('ul', { class: 'soc-grid' + (groups.length === 1 ? ' one' : '') }, groups.map((g) => card(g, groups.filter((x) => x[0].kind === g[0].kind).indexOf(g), groups.filter((x) => x[0].kind === g[0].kind).length > 1))));
    announce(groups.length === 1 ? 'Your file is ready' : groups.length + ' files are ready');
  }

  input.addEventListener('input', () => { input.removeAttribute('aria-invalid'); showBadge(); });
  // A pasted link starts by itself: that is what people expect from a downloader.
  input.addEventListener('paste', () => setTimeout(() => { showBadge(); if (detect(input.value)) run(); }, 0));
  paste.addEventListener('click', async () => {
    try { const t = await navigator.clipboard.readText(); if (t) { input.value = linkIn(t) || t.trim(); showBadge(); if (detect(input.value)) run(); else input.focus(); return; } } catch { /* the browser said no */ }
    input.focus();
    out.replaceChildren(h('p', { class: 'soc-note', role: 'status' }, 'Your browser did not allow pasting from this button. Paste into the box with Ctrl+V, or press and hold on a phone.'));
  });
  const form = h('form', { class: 'soc-form', novalidate: true },
    h('label', { class: 'soc-label', for: id }, cfg.label),
    h('div', { class: 'soc-row' }, h('div', { class: 'soc-box' }, input, badge, paste), go),
    h('p', { class: 'soc-help', id: id + '-help' }, 'Free, no sign-up, public posts only. Download only what you made or have permission to use.'),
    h('p', { class: 'soc-slim' }, 'On a computer? ', ext(CHROME, '', 'Install the image and video downloader Chrome extension')));
  form.addEventListener('submit', (e) => { e.preventDefault(); run(); });

  const others = SOCIAL_TOOLS.filter((t) => t.id !== tool.id);
  root.append(form, out, promo(),
    h('nav', { class: 'soc-nav', 'aria-label': 'More social media tools' }, h('h2', {}, 'More social media tools'),
      h('ul', {}, others.map((t) => h('li', {}, h('a', { href: SITE + '/online-tools/' + t.slug, target: '_top' }, t.short))))),
    h('p', { class: 'soc-legal' }, 'Ecom Swift LLC is not connected with or endorsed by TikTok, Instagram, Facebook, X, Pinterest, Snapchat or Threads. The link you paste is sent to our server only to find the file, and is not stored.'));
  return () => { turn++; };
}

/* ---------- the tools ---------- */
const HOW = {
  tiktok: 'In TikTok, open the video, tap Share, then Copy link.',
  instagram: 'In Instagram, open the reel or post, tap Share, then Copy link.',
  facebook: 'In Facebook, open the video or photo, tap Share, then Copy link.',
  x: 'On X, open the post, tap the share icon, then Copy link.',
  pinterest: 'In Pinterest, open the pin, tap Share, then Copy link.',
  snapchat: 'On Snapchat, open the Spotlight video, tap Share, then Copy link.',
  threads: 'In Threads, open the post, tap the share icon, then Copy link.',
  any: 'Open the post in the app or website, tap Share, then Copy link.',
};
function make(d) {
  const noun = d.want === 'image' ? 'image' : 'video';
  const app = NAMES[d.platform] || 'social media';
  const button = d.want === 'image' ? 'Get image' : 'Get video';
  const faq = [
    ['How do I download ' + d.thing + '?', HOW[d.platform] + ' Paste the link in the box above, press ' + button + ', then press Download.'],
    ['Is it free?', 'Yes. It costs nothing, there is no account to make and we add no watermark of our own.'],
    ...d.extra,
    ['Why does a link not work?', 'Private accounts, deleted posts, stories and posts shown only to logged-in people cannot be downloaded. Check that the link opens in a window where you are signed out.'],
    ['Where is the file saved?', 'In your browser\'s Downloads folder. On an iPhone, open the Files app, then Downloads. To keep a video in Photos, open it there and choose Save Video.'],
    ['Am I allowed to download this?', 'Download your own posts, or posts whose owner has given you permission. Do not repost other people\'s work as yours, and follow the rules of ' + (NAMES[d.platform] ? app : 'each platform') + '.'],
  ];
  return {
    id: d.slug, slug: d.slug, name: d.name, short: d.short, blurb: d.blurb, keywords: d.keywords,
    icon: d.want === 'image' ? 'soc-image' : 'soc-video', kind: 'live',
    social: { want: d.want, button, label: d.platform === 'any' ? 'Link to the post' : 'Link to the ' + app + ' ' + (d.platform === 'pinterest' ? 'pin' : 'post') },
    seo: {
      title: d.title, description: d.description, h1: d.name, intro: d.intro,
      steps: [HOW[d.platform], 'Paste the link in the box and press ' + button + '.', 'Press Download to save the ' + noun + ' to your device.'],
      faq, related: d.related,
    },
    mount(container) { return mountDownloader(container, this); },
  };
}

export const SOCIAL_TOOLS = [
  make({
    platform: 'any', want: 'video', slug: 'social-media-video-downloader', name: 'Social Media Video Downloader', short: 'All-in-one downloader', thing: 'a video from social media',
    blurb: 'One box for TikTok, Instagram, Facebook, X, Pinterest, Snapchat and Threads videos and pictures.',
    keywords: 'social media video downloader all in one online free save',
    title: 'Social Media Video Downloader: 7 Apps, Free | Ecom Swift LLC',
    description: 'Free social media video downloader for TikTok, Instagram, Facebook, X, Pinterest, Snapchat and Threads. Paste a public post link and save the file.',
    intro: 'Paste a link from TikTok, Instagram, Facebook, X, Pinterest, Snapchat or Threads and save the video or picture. Free, with no sign-up.',
    extra: [['Which apps work?', 'TikTok, Instagram, Facebook, X (Twitter), Pinterest, Snapchat Spotlight and Threads.']],
    related: ['tiktok-video-downloader', 'instagram-video-downloader', 'facebook-video-downloader'],
  }),
  make({
    platform: 'tiktok', want: 'video', slug: 'tiktok-video-downloader', name: 'TikTok Video Downloader Without Watermark', short: 'TikTok video, no watermark', thing: 'a TikTok video without the watermark',
    blurb: 'Save a public TikTok video as a clean MP4 without the watermark, plus its sound.',
    keywords: 'tiktok downloader no watermark without watermark mp4 save tiktok video sound mp3',
    title: 'TikTok Video Downloader Without Watermark, Free | Ecom Swift LLC',
    description: 'Download a public TikTok video without watermark as an MP4. Free TikTok downloader, no app and no sign-up. Paste the link and save.',
    intro: 'Save a public TikTok video as an MP4 without the moving watermark. Paste the link, press Get video and download. The sound can be saved too.',
    extra: [['Is the watermark really gone?', 'The file is the clean playback version of the video, without the moving TikTok logo. Text or logos the creator put into the video stay.'], ['Can I save only the sound?', 'When TikTok offers the sound of a post, a second Download sound button appears.']],
    related: ['instagram-video-downloader', 'snapchat-video-downloader', 'social-media-video-downloader'],
  }),
  make({
    platform: 'instagram', want: 'video', slug: 'instagram-video-downloader', name: 'Instagram Video Downloader', short: 'Instagram video and reels', thing: 'an Instagram reel or video',
    blurb: 'Save public Instagram reels and videos as MP4 files.',
    keywords: 'instagram video downloader reels download insta mp4',
    title: 'Instagram Video Downloader: Save Reels Free | Ecom Swift LLC',
    description: 'Free Instagram video downloader. Paste the link of a public reel or video post and save it as an MP4. No login and no app.',
    intro: 'Save a public Instagram reel or video as an MP4 file. Paste the post link, press Get video and download. You do not log in.',
    extra: [['Do reels work?', 'Yes. Public reels, video posts and videos inside a carousel all work.']],
    related: ['instagram-image-downloader', 'tiktok-video-downloader', 'threads-video-downloader'],
  }),
  make({
    platform: 'instagram', want: 'image', slug: 'instagram-image-downloader', name: 'Instagram Image Downloader', short: 'Instagram images', thing: 'an Instagram image',
    blurb: 'Save the pictures of a public Instagram post, including every slide of a carousel.',
    keywords: 'instagram image downloader photo download carousel insta picture',
    title: 'Instagram Image Downloader: Photos and Carousels | Ecom Swift LLC',
    description: 'Free Instagram image downloader. Save the full-size photo of a public post, or every slide of a carousel, by pasting its link.',
    intro: 'Save the pictures from a public Instagram post in the size Instagram serves, including every slide of a carousel.',
    extra: [['Can I save a whole carousel?', 'Yes. Every slide is listed, and one button downloads all the pictures.']],
    related: ['instagram-video-downloader', 'pinterest-image-downloader', 'threads-image-downloader'],
  }),
  make({
    platform: 'facebook', want: 'video', slug: 'facebook-video-downloader', name: 'Facebook Video Downloader', short: 'Facebook video and reels', thing: 'a Facebook video',
    blurb: 'Save public Facebook videos and reels in HD or SD.',
    keywords: 'facebook video downloader fb reels download hd mp4',
    title: 'Facebook Video Downloader: HD and SD, Free | Ecom Swift LLC',
    description: 'Free Facebook video downloader. Paste the link of a public video or reel and save it as an MP4 in HD or SD. No login.',
    intro: 'Save a public Facebook video or reel as an MP4. Where Facebook offers both, you can choose HD or SD.',
    extra: [['Can I download videos from private groups?', 'No. Only videos that anyone can watch without logging in.']],
    related: ['facebook-image-downloader', 'instagram-video-downloader', 'x-video-downloader'],
  }),
  make({
    platform: 'facebook', want: 'image', slug: 'facebook-image-downloader', name: 'Facebook Image Downloader', short: 'Facebook images', thing: 'a Facebook photo',
    blurb: 'Save a public Facebook photo in the size shown on its photo page.',
    keywords: 'facebook image downloader fb photo download picture',
    title: 'Facebook Image Downloader: Save Public Photos | Ecom Swift LLC',
    description: 'Free Facebook photo downloader. Paste the link of a public photo and save the picture to your device. No login and no app.',
    intro: 'Save a public Facebook photo to your device. Open the photo so it has its own link, paste it and press Get image.',
    extra: [['Which link should I paste?', 'Open the single photo and copy that link. A link to an album or a page will not work.']],
    related: ['facebook-video-downloader', 'instagram-image-downloader', 'x-image-downloader'],
  }),
  make({
    platform: 'x', want: 'video', slug: 'x-video-downloader', name: 'X (Twitter) Video Downloader', short: 'X (Twitter) video', thing: 'a video from X',
    blurb: 'Save videos and GIFs from public posts on X, formerly Twitter.',
    keywords: 'x video downloader twitter video download gif mp4 tweet',
    title: 'X (Twitter) Video Downloader: MP4 and GIF, Free | Ecom Swift LLC',
    description: 'Free X video downloader. Paste the link of a public post and save its video or GIF as an MP4. Works with twitter.com links too.',
    intro: 'Save the video or GIF from a public post on X. Both x.com and twitter.com links work.',
    extra: [['How are GIFs saved?', 'X stores GIFs as short videos, so you get an MP4 that loops in most players.']],
    related: ['x-image-downloader', 'tiktok-video-downloader', 'facebook-video-downloader'],
  }),
  make({
    platform: 'x', want: 'image', slug: 'x-image-downloader', name: 'X (Twitter) Image Downloader', short: 'X (Twitter) images', thing: 'an image from X',
    blurb: 'Save every picture of a public post on X in original size.',
    keywords: 'x image downloader twitter photo download original size picture',
    title: 'X (Twitter) Image Downloader: Original Size | Ecom Swift LLC',
    description: 'Free X image downloader. Paste the link of a public post and save its pictures in original size. Works with twitter.com links too.',
    intro: 'Save the pictures from a public post on X in their original size, one at a time or all together.',
    extra: [['What size do I get?', 'The original size that X keeps for the picture.']],
    related: ['x-video-downloader', 'instagram-image-downloader', 'pinterest-image-downloader'],
  }),
  make({
    platform: 'pinterest', want: 'video', slug: 'pinterest-video-downloader', name: 'Pinterest Video Downloader', short: 'Pinterest video', thing: 'a Pinterest video',
    blurb: 'Save the video from a public pin as an MP4.',
    keywords: 'pinterest video downloader pin download mp4 idea pin',
    title: 'Pinterest Video Downloader: Save Pins as MP4 | Ecom Swift LLC',
    description: 'Free Pinterest video downloader. Paste a pin link, including pin.it links, and save the video as an MP4. No sign-up.',
    intro: 'Save the video from a public Pinterest pin as an MP4. Short pin.it links work too.',
    extra: [['Do pin.it links work?', 'Yes. Paste the short link exactly as Pinterest copied it.']],
    related: ['pinterest-image-downloader', 'instagram-video-downloader', 'tiktok-video-downloader'],
  }),
  make({
    platform: 'pinterest', want: 'image', slug: 'pinterest-image-downloader', name: 'Pinterest Image Downloader', short: 'Pinterest images', thing: 'a Pinterest image',
    blurb: 'Save the picture of a public pin in the largest size available.',
    keywords: 'pinterest image downloader pin photo download original picture',
    title: 'Pinterest Image Downloader: Full Size, Free | Ecom Swift LLC',
    description: 'Free Pinterest image downloader. Paste a pin link and save the picture in the largest size Pinterest offers. No sign-up.',
    intro: 'Save the picture from a public Pinterest pin in the largest size Pinterest offers for it.',
    extra: [['What size do I get?', 'The original upload when Pinterest makes it available, otherwise its large version.']],
    related: ['pinterest-video-downloader', 'instagram-image-downloader', 'x-image-downloader'],
  }),
  make({
    platform: 'snapchat', want: 'video', slug: 'snapchat-video-downloader', name: 'Snapchat Video Downloader', short: 'Snapchat Spotlight video', thing: 'a Snapchat Spotlight video',
    blurb: 'Save public Snapchat Spotlight videos as MP4 files.',
    keywords: 'snapchat video downloader spotlight download mp4',
    title: 'Snapchat Video Downloader: Spotlight to MP4 | Ecom Swift LLC',
    description: 'Free Snapchat Spotlight downloader. Paste the link of a public Spotlight video and save it as an MP4. No Snapchat login.',
    intro: 'Save a public Snapchat Spotlight video as an MP4. Private snaps and friends\' stories cannot be downloaded.',
    extra: [['Can I save private snaps or stories?', 'No. Only public Spotlight videos.']],
    related: ['tiktok-video-downloader', 'instagram-video-downloader', 'social-media-video-downloader'],
  }),
  make({
    platform: 'threads', want: 'video', slug: 'threads-video-downloader', name: 'Threads Video Downloader', short: 'Threads video', thing: 'a Threads video',
    blurb: 'Save the video from a public Threads post as an MP4.',
    keywords: 'threads video downloader meta threads download mp4',
    title: 'Threads Video Downloader: Free MP4 Saver | Ecom Swift LLC',
    description: 'Free Threads video downloader. Paste the link of a public post and save its video as an MP4. No login and no app.',
    intro: 'Save the video from a public Threads post as an MP4. Both threads.com and threads.net links work.',
    extra: [['What about posts with several videos?', 'Each one is listed with its own Download button.']],
    related: ['threads-image-downloader', 'instagram-video-downloader', 'x-video-downloader'],
  }),
  make({
    platform: 'threads', want: 'image', slug: 'threads-image-downloader', name: 'Threads Image Downloader', short: 'Threads images', thing: 'a Threads image',
    blurb: 'Save every picture from a public Threads post.',
    keywords: 'threads image downloader meta threads photo download picture',
    title: 'Threads Image Downloader: Save Post Photos | Ecom Swift LLC',
    description: 'Free Threads image downloader. Paste the link of a public post and save its pictures. No login, no app and no watermark from us.',
    intro: 'Save the pictures from a public Threads post, one at a time or all together.',
    extra: [['Can I save all the pictures at once?', 'Yes. When a post has more than one picture, one button downloads them all.']],
    related: ['threads-video-downloader', 'instagram-image-downloader', 'x-image-downloader'],
  }),
];
