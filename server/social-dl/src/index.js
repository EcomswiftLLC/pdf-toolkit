// ecomswift-social-dl: /api reads a public post, /file hands one of its files to the visitor as a download.
// Nothing is stored or logged.
import { extract, ToolError } from './extract.js';

const ORIGINS = /^https:\/\/(www\.)?ecomswiftllc\.com$|^https:\/\/[a-z0-9-]+\.(wixsite|filesusr|wix)\.com$|^https:\/\/ecomswiftllc\.github\.io$|^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;
const MEDIA_HOSTS = /(^|\.)(fbcdn\.net|cdninstagram\.com|tiktokcdn\.com|tiktokcdn-us\.com|tiktokcdn-eu\.com|tiktokv\.com|tiktok\.com|tikwm\.com|muscdn\.com|twimg\.com|pinimg\.com|sc-cdn\.net|snapchat\.com)$/;
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36';
const enc = new TextEncoder();

const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
async function sign(env, text) {
  const key = await crypto.subtle.importKey('raw', enc.encode(env.SIGNING_KEY), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return b64(await crypto.subtle.sign('HMAC', key, enc.encode(text)));
}
const json = (body, status, cors) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', ...cors } });

function fileName(post, item, n) {
  const ext = item.kind === 'video' ? 'mp4' : item.kind === 'audio' ? 'mp3' : /\.png(\?|$)/.test(item.url) ? 'png' : /\.webp(\?|$)/.test(item.url) ? 'webp' : 'jpg';
  const who = (post.author || '').replace(/[^\p{L}\p{N}_.-]+/gu, '').slice(0, 30);
  return [post.platform, who, String(n + 1)].filter(Boolean).join('-') + '.' + ext;
}

async function api(req, env, url) {
  const origin = req.headers.get('origin') || '';
  const cors = ORIGINS.test(origin) ? { 'access-control-allow-origin': origin, vary: 'Origin' } : null;
  if (!cors) return json({ error: 'forbidden' }, 403, {});
  const ip = req.headers.get('cf-connecting-ip') || 'local';
  if (env.LIMIT && !(await env.LIMIT.limit({ key: ip })).success) return json({ error: 'slow_down' }, 429, cors);
  try {
    const post = await extract(url.searchParams.get('url'));
    const exp = Math.floor(Date.now() / 1000) + 3600;
    const link = async (target, name, mode, cookie = '') => {
      const q = new URLSearchParams({ u: target, n: name, m: mode, e: exp, s: await sign(env, [target, name, mode, exp, cookie].join('\n')) });
      if (cookie) q.set('c', cookie);
      return url.origin + '/file?' + q;
    };
    const items = [];
    for (let i = 0; i < post.items.length; i++) {
      const it = post.items[i];
      const name = fileName(post, it, i);
      items.push({
        kind: it.kind, width: it.width || 0, height: it.height || 0, quality: it.quality || '', name,
        download: await link(it.url, name, 'save', it.cookie),
        preview: it.thumb && /^https:\/\//.test(it.thumb) ? await link(it.thumb, 'preview.jpg', 'view') : '',
      });
    }
    return json({ platform: post.platform, platformName: post.platformName, author: post.author, title: post.title, items }, 200, cors);
  } catch (e) {
    if (e instanceof ToolError) return json({ error: e.code }, e.status, cors);
    return json({ error: 'blocked' }, 502, cors);
  }
}

async function file(req, env, url) {
  const q = url.searchParams;
  const target = q.get('u') || '', name = q.get('n') || '', mode = q.get('m') || '', exp = +q.get('e'), cookie = q.get('c') || '';
  const good = await sign(env, [target, name, mode, exp, cookie].join('\n'));
  if (q.get('s') !== good) return new Response('This link is not valid. Go back and paste the post link again.', { status: 403 });
  if (!exp || exp < Date.now() / 1000) return new Response('This link has expired. Go back and paste the post link again.', { status: 410 });

  let next = new URL(target), res;
  const headers = { 'user-agent': UA };
  const range = req.headers.get('range');
  if (range) headers.range = range;
  for (let hop = 0; hop < 5; hop++) {
    if (next.protocol !== 'https:' || !MEDIA_HOSTS.test(next.hostname)) return new Response('Not allowed.', { status: 403 });
    delete headers.cookie;
    if (/tiktok/.test(next.hostname)) { headers.referer = 'https://www.tiktok.com/'; if (cookie && /(^|\.)tiktok\.com$/.test(next.hostname)) headers.cookie = cookie; }
    res = await fetch(next, { headers, redirect: 'manual' });
    const loc = res.headers.get('location');
    if (res.status >= 300 && res.status < 400 && loc) { next = new URL(loc, next); continue; }
    break;
  }
  const type = (res.headers.get('content-type') || '').split(';')[0].toLowerCase();
  if (!res.ok || !/^(video|image|audio)\/|^application\/octet-stream$|^binary\/octet-stream$/.test(type) || type === 'image/svg+xml') {
    return new Response('The platform did not send the file. Go back and try the post link again.', { status: 502 });
  }
  const out = new Headers({
    'content-type': type, 'x-content-type-options': 'nosniff', 'cache-control': 'private, max-age=600',
    'content-security-policy': "default-src 'none'; sandbox", 'access-control-allow-origin': '*',
    'cross-origin-resource-policy': 'cross-origin', 'referrer-policy': 'no-referrer',
  });
  for (const h of ['content-length', 'content-range', 'accept-ranges']) if (res.headers.get(h)) out.set(h, res.headers.get(h));
  if (mode === 'save') out.set('content-disposition', 'attachment; filename="' + name.replace(/[^\x20-\x7e]|["\\]/g, '') + '"');
  return new Response(res.body, { status: res.status, headers: out });
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (req.method !== 'GET' && req.method !== 'HEAD') return new Response('Not found', { status: 404 });
    if (url.pathname === '/api') return api(req, env, url);
    if (url.pathname === '/file') return file(req, env, url);
    return new Response('Ecom Swift LLC social media tools. https://www.ecomswiftllc.com/online-tools', { status: url.pathname === '/' ? 200 : 404 });
  },
};
