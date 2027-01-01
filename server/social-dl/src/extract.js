// Finds the media files of one public post. No logins, no cookies of any real account, no DRM.
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36';
const PAGE = {
  'user-agent': UA, 'accept-language': 'en-US,en;q=0.9',
  accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
  'sec-fetch-mode': 'navigate', 'sec-fetch-dest': 'document', 'sec-fetch-site': 'none', 'sec-fetch-user': '?1',
  'upgrade-insecure-requests': '1',
};

export class ToolError extends Error {
  constructor(code, status = 422) { super(code); this.code = code; this.status = status; }
}

export const PLATFORMS = {
  tiktok: { name: 'TikTok', hosts: ['tiktok.com', 'www.tiktok.com', 'm.tiktok.com', 'vm.tiktok.com', 'vt.tiktok.com'] },
  instagram: { name: 'Instagram', hosts: ['instagram.com', 'www.instagram.com'] },
  facebook: { name: 'Facebook', hosts: ['facebook.com', 'www.facebook.com', 'm.facebook.com', 'web.facebook.com', 'fb.watch'] },
  x: { name: 'X', hosts: ['x.com', 'www.x.com', 'twitter.com', 'www.twitter.com', 'mobile.twitter.com'] },
  pinterest: { name: 'Pinterest', hosts: ['pin.it', 'api.pinterest.com'], match: /^([a-z]{2,3}\.)?(www\.)?pinterest\.(com|co\.uk|ca|de|fr|es|it|com\.au|com\.mx|co\.kr|jp|at|ch|pt|se|ie|nz|ph|cl)$/ },
  snapchat: { name: 'Snapchat', hosts: ['snapchat.com', 'www.snapchat.com', 't.snapchat.com'] },
  threads: { name: 'Threads', hosts: ['threads.com', 'www.threads.com', 'threads.net', 'www.threads.net'] },
};

export function platformOf(u) {
  const h = u.hostname.toLowerCase();
  for (const [key, p] of Object.entries(PLATFORMS)) if (p.hosts.includes(h) || (p.match && p.match.test(h))) return key;
  return null;
}

export function parseLink(input) {
  let text = String(input || '').trim();
  if (text.length > 600) throw new ToolError('bad_url');
  // Apps often share "Look at this! https://..." so take the first address in the text.
  const found = text.match(/https?:\/\/[^\s"'<>]+/i);
  text = found ? found[0] : text;
  if (!/^https?:\/\//i.test(text)) text = 'https://' + text;
  let u;
  try { u = new URL(text); } catch { throw new ToolError('bad_url'); }
  u.protocol = 'https:';
  if (u.port || u.username || !platformOf(u)) throw new ToolError('bad_url');
  return u;
}

async function get(url, headers = PAGE) {
  try { return await fetch(url, { headers, redirect: 'follow' }); } catch { throw new ToolError('blocked', 502); }
}
async function page(url, headers) {
  const r = await get(url, headers);
  if (r.status === 404 || r.status === 410) throw new ToolError('not_found');
  if (!r.ok) throw new ToolError('blocked', 502);
  return r.text();
}

// Short links: follow by hand, and never leave the same platform.
async function expand(u, platform) {
  let url = u;
  for (let hop = 0; hop < 5; hop++) {
    const short = /^(vm|vt)\.tiktok\.com$|^fb\.watch$|^pin\.it$|^t\.snapchat\.com$|^api\.pinterest\.com$/.test(url.hostname)
      || /^\/(t|share)\//.test(url.pathname) || (platform === 'instagram' && url.pathname.startsWith('/share/'));
    if (!short) return url;
    const r = await fetch(url, { headers: PAGE, redirect: 'manual' });
    const next = r.headers.get('location');
    if (!next) return url;
    const n = new URL(next, url);
    n.protocol = 'https:';
    if (platformOf(n) !== platform) throw new ToolError('not_found');
    url = n;
  }
  return url;
}

const clean = (s, max = 160) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, max);
const unescapeHtml = (s) => String(s || '').replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
  .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d)).replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const meta = (html, prop) => {
  const m = html.match(new RegExp('<meta[^>]+(?:property|name)="' + prop + '"[^>]+content="([^"]*)"', 'i'));
  return m ? unescapeHtml(m[1]) : '';
};

// Parse only the page data blocks that mention the post, to stay within the server's time budget.
function* jsonBlocks(html, needle) {
  let at = 0;
  while ((at = html.indexOf(needle, at)) !== -1) {
    const open = html.lastIndexOf('<script', at);
    const start = html.indexOf('>', open) + 1;
    const end = html.indexOf('</script>', at);
    if (open === -1 || end === -1) return;
    try { yield JSON.parse(html.slice(start, end)); } catch { /* not a data block */ }
    at = end;
  }
}
function find(node, test) {
  const stack = [node];
  while (stack.length) {
    const o = stack.pop();
    if (!o || typeof o !== 'object') continue;
    if (!Array.isArray(o) && test(o)) return o;
    for (const k in o) if (o[k] && typeof o[k] === 'object') stack.push(o[k]);
  }
  return null;
}

/* ---------- TikTok ---------- */
async function tiktok(u) {
  const id = (u.pathname.match(/\/(?:video|photo|v)\/(\d{8,25})/) || [])[1];
  if (!id) throw new ToolError('need_post');
  const user = (u.pathname.match(/\/@([\w.-]+)/) || [])[1] || '_';
  try {
    const res = await get('https://www.tiktok.com/@' + user + '/video/' + id);
    if (res.status === 404) throw new ToolError('not_found');
    // TikTok's video server asks for the visitor cookies it has just handed out (no account involved).
    const cookie = (res.headers.getSetCookie?.() || []).map((c) => c.split(';')[0]).join('; ');
    const html = await res.text();
    const raw = html.match(/<script id="__UNIVERSAL_DATA_FOR_REHYDRATION__"[^>]*>([\s\S]*?)<\/script>/);
    const item = raw && JSON.parse(raw[1]).__DEFAULT_SCOPE__?.['webapp.video-detail']?.itemInfo?.itemStruct;
    if (item) {
      const items = [];
      const photos = item.imagePost?.images || [];
      for (const p of photos) items.push({ kind: 'image', url: p.imageURL?.urlList?.[0], width: p.imageWidth, height: p.imageHeight });
      if (!photos.length) {
        const rates = (item.video?.bitrateInfo || [])
          .map((b) => ({ w: b.PlayAddr?.Width, h: b.PlayAddr?.Height, codec: b.CodecType, rate: b.Bitrate,
            url: (b.PlayAddr?.UrlList || []).find((x) => !x.startsWith('https://www.tiktok.com/aweme/')) }))
          .filter((b) => b.url)
          // H.264 plays everywhere; newer codecs do not open in many editors and older phones.
          .sort((a, b) => (/h264/.test(b.codec) - /h264/.test(a.codec)) || (b.rate - a.rate));
        const best = rates[0];
        if (best) items.push({ kind: 'video', url: best.url, cookie, thumb: item.video.cover, width: best.w, height: best.h });
        else if (item.video?.playAddr) items.push({ kind: 'video', url: item.video.playAddr, cookie, thumb: item.video.cover, width: item.video.width, height: item.video.height });
      }
      if (item.music?.playUrl) items.push({ kind: 'audio', url: item.music.playUrl, thumb: item.music.coverMedium });
      if (items.length) return { author: item.author?.uniqueId, title: item.desc, items };
    }
  } catch (e) { if (e instanceof ToolError && e.code === 'not_found') throw e; }
  return tiktokBackup(id, user);
}
// Second route for the days TikTok refuses the server.
async function tiktokBackup(id, user) {
  const r = await get('https://www.tikwm.com/api/?hd=1&url=' + encodeURIComponent('https://www.tiktok.com/@' + user + '/video/' + id), { 'user-agent': UA, accept: 'application/json' });
  const j = r.ok ? await r.json().catch(() => null) : null;
  const d = j?.code === 0 && j.data;
  if (!d) throw new ToolError('not_found');
  const abs = (x) => (x && x.startsWith('/') ? 'https://www.tikwm.com' + x : x);
  const items = [];
  if (d.images?.length) for (const url of d.images) items.push({ kind: 'image', url });
  else if (d.play || d.hdplay) items.push({ kind: 'video', url: abs(d.play || d.hdplay), thumb: abs(d.cover) }); // play is H.264, which every device opens
  if (d.music) items.push({ kind: 'audio', url: abs(d.music) });
  if (!items.length) throw new ToolError('no_media');
  return { author: d.author?.unique_id, title: d.title, items };
}

/* ---------- Instagram and Threads (same data shape) ---------- */
function metaMedia(node) {
  const one = (m) => {
    const img = m.image_versions2?.candidates?.[0];
    const vid = m.video_versions?.[0];
    if (vid?.url) return { kind: 'video', url: vid.url, thumb: img?.url, width: m.original_width, height: m.original_height };
    if (img?.url) return { kind: 'image', url: img.url, thumb: img.url, width: img.width, height: img.height };
    return null;
  };
  return (node.carousel_media?.length ? node.carousel_media : [node]).map(one).filter(Boolean);
}
function metaPost(html, code) {
  for (const block of jsonBlocks(html, '"code":"' + code + '"')) {
    const node = find(block, (o) => o.code === code && (o.video_versions || o.image_versions2 || o.carousel_media));
    if (node) {
      const items = metaMedia(node);
      if (items.length) return { author: node.user?.username, title: node.caption?.text, items };
    }
  }
  return null;
}
async function instagram(u) {
  if (u.pathname.startsWith('/stories/')) throw new ToolError('login_only');
  const code = (u.pathname.match(/\/(?:p|reel|reels|tv)\/([A-Za-z0-9_-]{5,40})/) || [])[1];
  if (!code) throw new ToolError('need_post');
  const html = await page('https://www.instagram.com/p/' + code + '/');
  const post = metaPost(html, code);
  if (post) return post;
  // The public embed still shows the picture when the page itself asks for a login.
  const embed = await page('https://www.instagram.com/p/' + code + '/embed/captioned/');
  const img = embed.match(/class="EmbeddedMediaImage"[^>]*?\ssrc="([^"]+)"/);
  if (!img) throw new ToolError('not_found');
  const video = /"is_video\\?":\s*true|data-media-type="GraphVideo"/.test(embed);
  if (video) throw new ToolError('blocked', 502);
  return { author: (embed.match(/Instagram post shared by &#064;([\w.]+)/) || [])[1], title: '', items: [{ kind: 'image', url: unescapeHtml(img[1]), thumb: unescapeHtml(img[1]) }] };
}
async function threads(u) {
  const code = (u.pathname.match(/\/post\/([A-Za-z0-9_-]{5,40})/) || [])[1];
  if (!code) throw new ToolError('need_post');
  const user = (u.pathname.match(/\/@([\w.]+)/) || [])[1];
  const html = await page('https://www.threads.com/' + (user ? '@' + user : 't') + '/post/' + code);
  const post = metaPost(html, code);
  if (!post) throw new ToolError('no_media');
  return post;
}

/* ---------- Facebook ---------- */
const FB_KEYS = /^(browser_native_(hd|sd)_url|playable_url(_quality_hd)?|(hd|sd)_src)$/;
const fbString = (html, key) => {
  const m = html.match(new RegExp('"' + key + '":("https:[^"]+")'));
  try { return m ? JSON.parse(m[1]) : ''; } catch { return ''; }
};
async function facebook(u) {
  if (u.pathname.startsWith('/stories/')) throw new ToolError('login_only');
  const id = (u.pathname.match(/\/(?:videos|reel|posts|v)\/(?:[^/]+\/)?(\d{8,25})/) || [])[1] || u.searchParams.get('v') || u.searchParams.get('fbid') || '';
  const target = 'https://www.facebook.com' + u.pathname + u.search;
  const html = await page(target);
  const title = meta(html, 'og:title') || (html.match(/<title[^>]*>([^<]*)<\/title>/) || [])[1] || '';
  const thumb = meta(html, 'og:image');
  // A photo page: take the photo on screen, never a video that happens to sit elsewhere on the page.
  if (/^\/photo(\.php|\/|$)|\/photos\//.test(u.pathname)) {
    for (const block of jsonBlocks(html, '"currMedia"')) {
      const img = find(block, (o) => o.currMedia?.image?.uri)?.currMedia.image;
      if (img) return { author: '', title: '', items: [{ kind: 'image', url: img.uri, thumb: img.uri, width: img.width, height: img.height }] };
    }
    throw new ToolError('not_found');
  }
  let node = null;
  if (/^\d+$/.test(id)) for (const block of jsonBlocks(html, '"' + id + '"')) {
    node = find(block, (o) => o.id === id && Object.keys(o).some((k) => FB_KEYS.test(k) && o[k]));
    if (node) break;
  }
  let hd = node?.browser_native_hd_url || node?.playable_url_quality_hd || '';
  let sd = node?.browser_native_sd_url || node?.playable_url || '';
  // Reels and shared links carry a different id, and then the first video on the page is the one asked for.
  if (!hd && !sd) { hd = fbString(html, 'browser_native_hd_url'); sd = fbString(html, 'browser_native_sd_url'); }
  if (!hd && !sd) {
    const embed = await page('https://www.facebook.com/plugins/video.php?href=' + encodeURIComponent(target) + '&show_text=false&width=560', { 'user-agent': UA, 'accept-language': 'en-US,en;q=0.9' });
    hd = fbString(embed, 'hd_src'); sd = fbString(embed, 'sd_src');
  }
  const items = [];
  if (hd) items.push({ kind: 'video', url: hd, thumb, quality: 'HD' });
  if (sd && sd !== hd) items.push({ kind: 'video', url: sd, thumb, quality: 'SD' });
  if (!items.length) {
    if (thumb && /\/posts\//.test(u.pathname)) items.push({ kind: 'image', url: thumb, thumb });
    else throw new ToolError('not_found');
  }
  return { author: '', title: unescapeHtml(title).replace(/\s*\|\s*Facebook\s*$/, ''), items };
}

/* ---------- X ---------- */
const X_HEADERS = { 'user-agent': 'ecomswift-tools/1.0 (+https://www.ecomswiftllc.com)', accept: 'application/json' };
const orig = (url) => url + (url.includes('?') ? '' : '?name=orig');

// VxTwitter first: from Cloudflare it answers in under a second, where FxTwitter can take 15.
// It sends a web page, not JSON, for posts it cannot read, so those fall through to FxTwitter.
async function vx(id) {
  try {
    const r = await fetch('https://api.vxtwitter.com/x/status/' + id, { headers: X_HEADERS, signal: AbortSignal.timeout(6000) });
    const j = r.ok ? await r.json() : null;
    return j?.tweetID ? j : null;
  } catch { return null; }
}

async function x(u) {
  const id = (u.pathname.match(/\/status(?:es)?\/(\d{5,25})/) || [])[1];
  if (!id) throw new ToolError('need_post');
  const v = await vx(id);
  if (v) {
    const media = v.media_extended?.length ? v.media_extended : (v.qrt?.media_extended || []);
    const items = media.filter((m) => m.url).map((m) => (m.type === 'image'
      ? { kind: 'image', url: orig(m.url), thumb: m.url, width: m.size?.width, height: m.size?.height }
      : { kind: 'video', url: m.url, thumb: m.thumbnail_url, width: m.size?.width, height: m.size?.height }));
    if (!items.length) throw new ToolError('no_media');
    return { author: v.user_screen_name, title: v.text, items };
  }
  const r = await get('https://api.fxtwitter.com/status/' + id, X_HEADERS);
  const j = await r.json().catch(() => null);
  if (!j?.tweet) throw new ToolError(r.status >= 500 ? 'blocked' : 'not_found', r.status >= 500 ? 502 : 422);
  const t = j.tweet;
  const media = t.media?.all?.length ? t.media.all : (t.quote?.media?.all || []);
  const items = media.map((m) => {
    if (m.type === 'photo') return { kind: 'image', url: orig(m.url), thumb: m.url, width: m.width, height: m.height };
    const mp4 = (m.variants || m.formats || []).filter((v) => /mp4/.test(v.content_type || v.container || '') && v.url).sort((a, b) => (b.bitrate || 0) - (a.bitrate || 0));
    return { kind: 'video', url: mp4[0]?.url || m.url, thumb: m.thumbnail_url, width: m.width, height: m.height };
  }).filter((m) => m.url);
  if (!items.length) throw new ToolError('no_media');
  return { author: t.author?.screen_name, title: t.text, items };
}

/* ---------- Pinterest ---------- */
async function pinterest(u) {
  const id = (u.pathname.match(/\/pin\/(?:[^/]*?--)?(\d{6,25})/) || [])[1];
  if (!id) throw new ToolError('need_post');
  const r = await get('https://widgets.pinterest.com/v3/pidgets/pins/info/?pin_ids=' + id, { 'user-agent': UA, accept: 'application/json' });
  const j = await r.json().catch(() => null);
  const pin = j?.data?.[0];
  if (!pin || pin.error) throw new ToolError('not_found');
  const mp4s = (list) => Object.values(list || {}).filter((v) => /\.mp4($|\?)/.test(v.url || '')).sort((a, b) => (b.width || 0) - (a.width || 0));
  const big = (url) => url.replace(/\.com\/\d+x\//, '.com/originals/');
  const small = pin.images?.['564x']?.url || pin.images?.['237x']?.url || '';
  const items = [];
  for (const pg of pin.story_pin_data?.pages || []) for (const b of pg.blocks || []) {
    const v = mp4s(b.video?.video_list)[0];
    if (v) items.push({ kind: 'video', url: v.url, thumb: v.thumbnail || small, width: v.width, height: v.height });
  }
  const main = mp4s(pin.videos?.video_list)[0];
  if (main && !items.length) items.push({ kind: 'video', url: main.url, thumb: main.thumbnail || small, width: main.width, height: main.height });
  if (small) {
    const full = big(small);
    const ok = await fetch(full, { method: 'HEAD', headers: { 'user-agent': UA } }).then((h) => h.ok).catch(() => false);
    items.push({ kind: 'image', url: ok ? full : small, thumb: small });
  }
  if (!items.length) throw new ToolError('no_media');
  return { author: pin.pinner?.full_name, title: pin.description, items };
}

/* ---------- Snapchat ---------- */
async function snapchat(u) {
  if (!/\/(spotlight|t)\//.test(u.pathname) && !u.pathname.startsWith('/p/')) throw new ToolError('need_post');
  const html = await page('https://www.snapchat.com' + u.pathname);
  for (const m of html.matchAll(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)) {
    let d; try { d = JSON.parse(m[1]); } catch { continue; }
    const v = find(d, (o) => o['@type'] === 'VideoObject' && o.contentUrl);
    if (v) {
      const thumb = [].concat(v.thumbnailUrl || [])[0] || meta(html, 'og:image');
      return { author: v.creator?.alternateName || v.creator?.name, title: v.name, items: [{ kind: 'video', url: v.contentUrl, thumb, width: v.width, height: v.height }] };
    }
  }
  const tag = html.match(/<video[^>]+src="(https:\/\/[^"]*sc-cdn\.net[^"]+)"/);
  if (tag) return { author: '', title: meta(html, 'og:title'), items: [{ kind: 'video', url: unescapeHtml(tag[1]), thumb: meta(html, 'og:image') }] };
  throw new ToolError('no_media');
}

const RUN = { tiktok, instagram, facebook, x, pinterest, snapchat, threads };

export async function extract(input) {
  let u = parseLink(input);
  const platform = platformOf(u);
  u = await expand(u, platform);
  const out = await RUN[platform](u);
  const items = out.items.filter((i) => /^https:\/\//.test(i.url || '')).slice(0, 30);
  if (!items.length) throw new ToolError('no_media');
  return { platform, platformName: PLATFORMS[platform].name, author: clean(out.author, 60), title: clean(out.title), items };
}
