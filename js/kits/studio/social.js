// Design Studio tools for screens: Instagram Post Maker, Instagram Story Maker and Social Media Banner Maker.
// socialConfig() is the shared recipe (like printConfig() in flyer.js): PNG, JPG, PDF and SVG export, screen mockups drawn as SVG,
// and a Size guide tab with size switching that lays the template out again, a safe-area overlay and a text check.
import { h } from '../../core.js';
import { ic } from './editor-util.js';
import { switchRow } from './editor-ui.js';
import { normalise } from './model.js';
import { exportSizes } from './export.js';
import { POST_PAGES, STORY_PAGES, BANNER_PAGES, measure } from './pages-print.js';
import { POST_TEMPLATES, POST_CATS } from './templates-post.js';
import { STORY_TEMPLATES, STORY_CATS } from './templates-story.js';
import { BANNER_TEMPLATES, BANNER_CATS, bannerZone } from './templates-banner.js';
import { openDownloadDialog, standardFormats, slugify, sceneEl, dataUrl } from './export-ui.js';
import { printStart } from './start-print.js';

const GUIDE_ICON = '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M7 5v3M11 5v4M15 5v3M19 5v2"/><path d="M7 15h10"/>';

// ---------------------------------------------------------------------------------------------------- sizes, safe areas, facts
// Safe area in px of the page. YouTube: the smaller of the two areas YouTube has published (1235 x 338); the older 1546 x 423 is drawn around it.
function safeZone(kind, page) {
  if (kind === 'story') return page.w < page.h * .7 ? { x: 0, y: page.h * .14, w: page.w, h: page.h * .66 } : null;
  if (kind !== 'banner' || !BANNER_PAGES.some(p => p.id === page.presetId)) return null;
  if (page.presetId === 'yt-banner') return { x: 662.5, y: 551, w: 1235, h: 338, outer: { x: 507, y: 508.5, w: 1546, h: 423 } };
  return bannerZone({ id: page.presetId, w: page.w, h: page.h });
}
const SHORT = { 'portrait-post': 'Portrait post', 'square-post': 'Square post', 'fb-post': 'Facebook and link post', 'x-post': 'X post', pin: 'Pinterest pin', story: 'Story, reel and TikTok', 'yt-banner': 'YouTube banner', 'fb-cover': 'Facebook cover', 'x-header': 'X header', 'li-cover': 'LinkedIn cover', 'twitch-banner': 'Twitch banner', 'web-banner': 'Website banner' };
const FACTS = {
  'portrait-post': ['A 4:5 post takes up more of the phone screen than a square one.', 'The profile grid trims the edges of a post, so keep the headline away from them.'],
  'square-post': ['A 1:1 picture. It keeps its full shape in most feeds.', 'On the profile grid the edges can be trimmed, so leave some space around the text.'],
  'fb-post': ['This wide shape also suits the preview picture of a shared link.', 'It is shown small on phones, so use few words and large type.'],
  'x-post': ['A 16:9 picture, the same shape as a widescreen video.', 'It is shown small on phones, so use few words and large type.'],
  pin: ['A 2:3 vertical picture, the shape Pinterest recommends for pins.', 'People see it as a thumbnail first, so keep the text short.'],
  story: ['Keep text clear of roughly the top 14% and the bottom 20%. The account name, the reply bar and the caption sit there.', 'Reels and TikTok also place buttons down the right side, near the bottom.', 'The templates keep their text between those two areas. For Reels and TikTok, open Preview and check the right side too.'],
  'yt-banner': ['Only a TV shows the whole picture. Computers and phones show a strip from the middle, so keep text in the middle.', 'YouTube has published two safe areas: 1546 x 423 px, and a smaller 1235 x 338 px. Text inside the smaller one works for both.', 'YouTube accepts banner files up to 6 MB. If your PNG is larger, use the JPG.'],
  'fb-cover': ['Computers show a wide strip and phones a taller one, so phones can trim the left and right sides.', 'The profile picture can cover part of the lower left.'],
  'x-header': ['The profile picture covers part of the lower left, so the templates leave that corner empty.'],
  'li-cover': ['The profile photo covers part of the lower left, so the templates leave that corner empty.', 'This is the size for a personal profile. Company pages use a different shape.'],
  'twitch-banner': ['Narrow windows can trim the sides, so the templates keep text near the middle.'],
  'web-banner': ['Your website decides the final crop. Check the banner on a phone, where the sides are often trimmed.'],
};

// ---------------------------------------------------------------------------------------------------- laying a design out again for another size
const STYLE = ['text', 'font', 'weight', 'italic', 'upper', 'ls', 'lh', 'fill', 'opacity', 'hidden', 'locked', 'src', 'mask', 'fit', 'icon', 'align', 'curve', 'bg', 'shadow', 'blend', 'filter', 'crop', 'flipX', 'flipY', 'data', 'fg', 'kind', 'd', 'fx'];
const same = (a, b) => a === b || JSON.stringify(a) === JSON.stringify(b);
const keyed = els => { const n = {}, m = new Map(); for (const e of els) { const k = e.type + '|' + e.name, i = n[k] = (n[k] || 0) + 1; m.set(k + '|' + i, e); } return m; };
// Every new layout gets fresh ids (r7 becomes r7z1, then r7z2): the canvas keeps the picture of an element whose id and values did not change,
// and that picture belongs to the old page size. The part before the suffix is the template's own id.
const SUFFIX = /z(\d+)$/, plainId = id => String(id).replace(SUFFIX, '');
const near = (a, b) => Math.abs(a.x - b.x) < 1.5 && Math.abs(a.y - b.y) < 1.5 && Math.abs(a.w - b.w) < 1.5 && Math.abs(a.h - b.h) < 1.5;

// Returns a new project for `target`, built from the template and carrying over what the user changed, or null when the design did not come from a template.
function reflow(project, tpl, pages, target, brand) {
  if (!tpl || !target || !project.els.length) return null;
  const cur = project.page, asEls = (built, page) => normalise({ ...project, page: { ...project.page, w: page.w, h: page.h }, bg: built.bg, els: built.els });
  // Which size was this layout built for? It may have been scaled to the current page since, so compare every size after the same scaling.
  let src = null;
  for (const p of pages) {
    const b = asEls(tpl.build(brand, p), p), s = Math.min(cur.w / p.w, cur.h / p.h), ox = (cur.w - p.w * s) / 2, oy = (cur.h - p.h * s) / 2, ids = new Map();
    b.els.forEach(e => { e.at = { x: ox + e.x * s, y: oy + e.y * s, w: e.w * s, h: e.h * s }; ids.set(e.id, e); });
    const hits = project.els.filter(e => { const o = ids.get(plainId(e.id)); return o && near(e, o.at); }).length;
    if (!src || hits > src.hits || (hits === src.hits && p.id === cur.presetId)) src = { hits, ids, els: b.els, bg: b.bg, s };
  }
  if (!src || src.hits < Math.min(3, project.els.length * .25)) return null;
  const next = asEls(tpl.build(brand, target), target), old = keyed(src.els), mine = new Map(project.els.map(e => [plainId(e.id), e])), k = Math.min(target.w / cur.w, target.h / cur.h), out = [];
  for (const [key, e] of keyed(next.els)) {
    const o = old.get(key); if (!o) { out.push(e); continue; }
    const m = mine.get(o.id); if (!m) continue; // deleted by the user
    const planned = e.type === 'text' ? measure(e.text, e.size, { ...e, w: e.w }).h : 0; let changed = false;
    for (const p of STYLE) if (!same(m[p], o[p])) { e[p] = m[p] === undefined ? undefined : JSON.parse(JSON.stringify(m[p])); if (p === 'text' || p === 'font' || p === 'weight') changed = true; }
    if (e.type === 'text' && m.size && o.size) { const r = m.size / (o.size * src.s); if (Math.abs(r - 1) > .015) e.size *= r; else if (changed && e.fit !== 'shrink') { const min = e.size * .5; while (e.size > min && measure(e.text, e.size, { ...e, w: e.w }).h > planned * 1.04) e.size *= .95; } e.size = Math.round(e.size * 10) / 10; }
    if (!same(m.stroke, o.stroke)) { const color = m.stroke && m.stroke.color; if (!m.stroke) e.stroke = null; else e.stroke = { ...m.stroke, w: o.stroke && e.stroke && color ? e.stroke.w * (m.stroke.w / ((o.stroke.w || 1) * (Math.abs(m.stroke.w - o.stroke.w) < .01 ? 1 : src.s))) : m.stroke.w * k }; }
    if (!near(m, o.at)) { e.x += (m.x - o.at.x) / cur.w * target.w; e.y += (m.y - o.at.y) / cur.h * target.h; if (Math.abs(m.w - o.at.w) > 1.5) e.w *= m.w / o.at.w; if (Math.abs(m.h - o.at.h) > 1.5 && e.type !== 'text') e.h *= m.h / o.at.h; }
    if (Math.abs((m.rot || 0) - (o.rot || 0)) > .5) e.rot = (e.rot || 0) + (m.rot || 0) - (o.rot || 0);
    out.push(e);
  }
  // things the user added: same place on the page, scaled
  const used = new Set(out.map(e => e.id)); let n = 0;
  for (const m of project.els) {
    if (src.ids.has(plainId(m.id))) continue; const e = JSON.parse(JSON.stringify(m)); e.id = plainId(e.id); if (used.has(e.id)) e.id = 'add' + (++n) + '_' + e.id; used.add(e.id);
    const cx = (e.x + e.w / 2) / cur.w * target.w, cy = (e.y + e.h / 2) / cur.h * target.h; e.w *= k; e.h *= k; e.x = cx - e.w / 2; e.y = cy - e.h / 2; if (e.size) e.size *= k; if (e.radius) e.radius *= k; if (e.stroke) e.stroke.w *= k; if (e.shadow) { e.shadow.x *= k; e.shadow.y *= k; e.shadow.blur *= k; }
    if (e.type === 'text' && e.bg && typeof e.bg === 'object') { e.bg.padX *= k; e.bg.padY *= k; e.bg.radius *= k; }
    out.push(e);
  }
  const gen = Math.max(0, ...project.els.map(e => +(SUFFIX.exec(e.id) || [0, 0])[1])) + 1; out.forEach(e => { e.id += 'z' + gen; });
  const res = JSON.parse(JSON.stringify(project)); res.els = out; res.bg = same(project.bg, src.bg) ? next.bg : project.bg;
  res.page = { ...res.page, w: target.w, h: target.h, unit: target.unit, presetId: target.id, dpi: target.dpi }; return normalise(res);
}

// ---------------------------------------------------------------------------------------------------- mockups: neutral interface shapes only
const bar = (x, y, w, hh, c = '#D5DAE6', r = hh / 2) => `<rect x="${x}" y="${y}" width="${w}" height="${hh}" rx="${r}" fill="${c}"/>`;
// The design's own proportions are given (r = width / height), because browsers do not crop an SVG inside <image> reliably.
const pic = (u, r, x, y, w, hh, fit = 'cover') => { const wide = w / hh > r, full = fit === 'cover' ? wide : !wide, iw = full ? w : hh * r, ih = full ? w / r : hh; return `<svg x="${x}" y="${y}" width="${w}" height="${hh}"><image href="${u}" x="${(w - iw) / 2}" y="${(hh - ih) / 2}" width="${iw}" height="${ih}" preserveAspectRatio="none"/></svg>`; };
const ratio = p => p.page.w / p.page.h;
const SHADOW = '<filter id="ms" x="-30%" y="-20%" width="160%" height="150%"><feDropShadow dx="0" dy="18" stdDeviation="20" flood-color="#1B2440" flood-opacity=".28"/></filter>';
const phone = (x, y, w, hh, screen, id) => `<g filter="url(#ms)"><rect x="${x - 12}" y="${y - 12}" width="${w + 24}" height="${hh + 24}" rx="46" fill="#20263A"/></g><clipPath id="${id}"><rect x="${x}" y="${y}" width="${w}" height="${hh}" rx="36"/></clipPath><g clip-path="url(#${id})">${screen}</g><rect x="${x + w / 2 - 34}" y="${y + 9}" width="68" height="17" rx="8.5" fill="#20263A"/>`;
const windowBox = (x, y, w, hh, inner, id) => `<g filter="url(#ms)"><rect x="${x}" y="${y}" width="${w}" height="${hh}" rx="14" fill="#fff"/></g><clipPath id="${id}"><rect x="${x}" y="${y}" width="${w}" height="${hh}" rx="14"/></clipPath><g clip-path="url(#${id})"><rect x="${x}" y="${y}" width="${w}" height="34" fill="#E9ECF3"/>${[0, 1, 2].map(i => `<circle cx="${x + 20 + i * 18}" cy="${y + 17}" r="5" fill="#BEC6D8"/>`).join('')}${bar(x + 92, y + 9, w * .4, 16, '#fff')}${inner}</g>`;
const face = (cx, cy, r) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#B9C3D8"/><circle cx="${cx}" cy="${cy - r * .18}" r="${r * .34}" fill="#F3F5FA"/><path d="M${cx - r * .6} ${cy + r * .66}a${r * .6} ${r * .5} 0 0 1 ${r * 1.2} 0z" fill="#F3F5FA"/>`;
const actions = (x, y, w, c = '#3A435C') => `<g fill="none" stroke="${c}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"><path d="M${x + 11} ${y + 20}c-8-6-11-9-11-13a5.6 5.6 0 0 1 11-2 5.6 5.6 0 0 1 11 2c0 4-3 7-11 13z"/><path d="M${x + 38} ${y + 2}h20a3 3 0 0 1 3 3v9a3 3 0 0 1-3 3h-11l-6 5v-5h-3a3 3 0 0 1-3-3v-9a3 3 0 0 1 3-3z"/><path d="M${x + w - 18} ${y + 1}h16v20l-8-6-8 6z"/></g>`;
const bg = (c1, c2, w, hh) => `<defs>${SHADOW}<linearGradient id="mb" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient></defs><rect width="${w}" height="${hh}" fill="url(#mb)"/>`;

function postMockups() {
  const feed = (svg, p) => {
    const u = dataUrl(svg), w = 330, H = 690, x = 335, y = 40, ih = Math.min(w * p.page.h / p.page.w, 500), iy = y + 104; let s = `<rect x="${x}" y="${y}" width="${w}" height="${H}" fill="#fff"/>${bar(x + 18, y + 38, 96, 14, '#3A435C')}${face(x + 30, y + 80, 15)}${bar(x + 54, y + 70, 92, 9, '#8A95AE')}${bar(x + 54, y + 84, 58, 7)}${[0, 1, 2].map(i => `<circle cx="${x + w - 34 + i * 8}" cy="${y + 80}" r="2.2" fill="#8A95AE"/>`).join('')}${pic(u, ratio(p), x, iy, w, ih)}${actions(x + 16, iy + ih + 14, w - 32)}${bar(x + 16, iy + ih + 50, 210, 9)}${bar(x + 16, iy + ih + 66, 150, 9)}`;
    const ny = iy + ih + 96; if (ny < y + H) s += `${face(x + 30, ny + 16, 15)}${bar(x + 54, ny + 7, 74, 9, '#8A95AE')}${bar(x + 54, ny + 21, 50, 7)}<rect x="${x}" y="${ny + 42}" width="${w}" height="400" fill="#E3E8F1"/>`;
    return sceneEl({ w: 1000, h: 770, label: 'Your post in a phone feed', body: bg('#DCE6F0', '#B9CADC', 1000, 770) + phone(x, y, w, H, s, 'pc') });
  };
  const grid = (svg, p) => {
    const u = dataUrl(svg), w = 330, H = 690, x = 335, y = 40, c = (w - 4) / 3, ch = c * 4 / 3, gy = y + 236, tones = ['#D7DEEA', '#C9D3E3', '#E4E9F2', '#CFD8E6', '#DDE3ED'];
    let s = `<rect x="${x}" y="${y}" width="${w}" height="${H}" fill="#fff"/>${face(x + 56, y + 92, 36)}${[0, 1, 2].map(i => bar(x + 122 + i * 66, y + 74, 36, 13, '#3A435C') + bar(x + 118 + i * 66, y + 94, 46, 8)).join('')}${bar(x + 20, y + 142, 130, 10, '#8A95AE')}${bar(x + 20, y + 160, 220, 8)}${bar(x + 20, y + 180, 140, 28, '#E9ECF3', 8)}${bar(x + 170, y + 180, 140, 28, '#E9ECF3', 8)}`;
    for (let i = 0; i < 12; i++) { const cx = x + (i % 3) * (c + 2), cy = gy + Math.floor(i / 3) * (ch + 2); s += i ? `<rect x="${cx}" y="${cy}" width="${c}" height="${ch}" fill="${tones[(i * 2) % 5]}"/>` : pic(u, ratio(p), cx, cy, c, ch); }
    return sceneEl({ w: 1000, h: 770, label: 'Your post as the first picture on a profile grid. The sides are trimmed to the grid shape.', body: bg('#E8E1EE', '#C9BFD8', 1000, 770) + phone(x, y, w, H, s, 'pg') });
  };
  const desk = (svg, p) => {
    const u = dataUrl(svg), x = 90, y = 50, w = 820, H = 640, r = p.page.w / p.page.h, iw = r >= 1 ? 430 : 430 * Math.max(.7, r), ih = iw / r, ix = x + 195 + (430 - iw) / 2, iy = y + 116;
    const s = `<rect x="${x}" y="${y + 34}" width="${w}" height="${H}" fill="#F2F4F9"/>${[0, 1, 2, 3, 4].map(i => `<circle cx="${x + 40}" cy="${y + 84 + i * 40}" r="9" fill="#C9D1E1"/>${bar(x + 58, y + 79 + i * 40, 76, 10)}`).join('')}<rect x="${x + 180}" y="${y + 50}" width="460" height="${H}" rx="12" fill="#fff"/>${face(x + 212, y + 82, 16)}${bar(x + 238, y + 72, 110, 10, '#8A95AE')}${bar(x + 238, y + 88, 66, 7)}${pic(u, r, ix, iy, iw, ih)}${iy + ih + 60 < y + H ? actions(x + 200, iy + ih + 14, 420) : ''}<rect x="${x + 662}" y="${y + 50}" width="136" height="190" rx="12" fill="#fff"/>${[0, 1, 2, 3].map(i => bar(x + 680, y + 72 + i * 38, 100 - i * 12, 9)).join('')}`;
    return sceneEl({ w: 1000, h: 740, label: 'Your post in a feed on a computer', body: bg('#D9E8E3', '#A9C8BF', 1000, 740) + windowBox(x, y, w, H, s, 'pd') });
  };
  return [{ id: 'feed', label: 'Phone feed', render: feed }, { id: 'grid', label: 'Profile grid', render: grid }, { id: 'desk', label: 'Computer', render: desk }];
}

function storyMockups() {
  const W = 1000, H = 800, w = 393, hh = 698, x = (W - w) / 2, y = 51;
  const story = (svg, p) => sceneEl({ w: W, h: H, label: 'Your story full screen on a phone, with the account name at the top and a reply bar at the bottom', body: bg('#F6DFD2', '#E2AE98', W, H) + phone(x, y, w, hh, `${pic(dataUrl(svg), ratio(p), x, y, w, hh)}<rect x="${x}" y="${y}" width="${w}" height="96" fill="#10162A" opacity=".28"/>${[0, 1, 2].map(i => `<rect x="${x + 14 + i * 122}" y="${y + 34}" width="116" height="3" rx="1.5" fill="#fff" opacity="${i ? .5 : 1}"/>`).join('')}${face(x + 32, y + 62, 14)}${bar(x + 54, y + 57, 92, 9, '#fff')}<path d="M${x + w - 34} ${y + 55}l14 14m0-14l-14 14" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/><rect x="${x}" y="${y + hh - 76}" width="${w}" height="76" fill="#10162A"/><rect x="${x + 16}" y="${y + hh - 58}" width="${w - 84}" height="38" rx="19" fill="none" stroke="#fff" stroke-width="1.8"/>${bar(x + 34, y + hh - 43, 96, 8, '#C9D1E1')}<path d="M${x + w - 38} ${y + hh - 29}c-9-7-12-10-12-14a6 6 0 0 1 12-2 6 6 0 0 1 12 2c0 4-3 7-12 14z" fill="none" stroke="#fff" stroke-width="2.2"/>`, 'sp') });
  const reel = (svg, p) => sceneEl({ w: W, h: H, label: 'Your design as a vertical video cover, with buttons on the right and a caption at the bottom', body: bg('#D5E3F3', '#94B1D3', W, H) + phone(x, y, w, hh, `${pic(dataUrl(svg), ratio(p), x, y, w, hh)}<defs><linearGradient id="rs" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#10162A" stop-opacity="0"/><stop offset="1" stop-color="#10162A" stop-opacity=".78"/></linearGradient></defs><rect x="${x}" y="${y + hh - 190}" width="${w}" height="190" fill="url(#rs)"/>${[0, 1, 2, 3].map(i => `<circle cx="${x + w - 32}" cy="${y + hh - 250 + i * 54}" r="17" fill="#10162A" opacity=".5"/>`).join('')}<g fill="none" stroke="#fff" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"><path d="M${x + w - 32} ${y + hh - 242}c-7-5-9-8-9-11a4.6 4.6 0 0 1 9-2 4.6 4.6 0 0 1 9 2c0 3-2 6-9 11z"/><path d="M${x + w - 41} ${y + hh - 203}h18v12h-9l-5 4v-4h-4z"/><path d="M${x + w - 41} ${y + hh - 140}l18-7-6 16-4-7z"/><path d="M${x + w - 38} ${y + hh - 97}h12v15l-6-5-6 5z"/></g>${face(x + 34, y + hh - 84, 16)}${bar(x + 58, y + hh - 89, 104, 10, '#fff')}${bar(x + 18, y + hh - 54, 230, 8, '#fff')}${bar(x + 18, y + hh - 38, 160, 8, '#E3E8F1')}`, 'rp') });
  return [{ id: 'story', label: 'Story', render: story }, { id: 'reel', label: 'Reel or TikTok', render: reel }];
}

function bannerMockups() {
  const COVER = new Set(['fb-cover', 'x-header', 'li-cover']);
  const page = (u, p, x, y, w, small) => { // banner on top, profile row under it, then content blocks
    const id = p.page.presetId, yt = id === 'yt-banner', web = id === 'web-banner', r = yt ? (small ? 1546 / 423 : 2560 / 423) : id === 'fb-cover' && small ? 640 / 360 : p.page.w / p.page.h, m = yt ? w * .035 : 0, bw = w - m * 2, bh = Math.min(bw / r, w * .7), by = y + (yt ? w * .02 : 0), k = small ? w / 330 : w / 820;
    // YouTube on a phone shows the middle 1546 px of the picture; on a computer the full width of the middle strip
    const art = yt && small ? `<svg x="${x + m}" y="${by}" width="${bw}" height="${bh}" viewBox="507 508.5 1546 423" preserveAspectRatio="xMidYMid slice"><image href="${u}" width="2560" height="1440"/></svg>` : pic(u, ratio(p), x + m, by, bw, bh);
    let s = art, cy = by + bh; if (web) { s += [0, 1, 2, 3].map(i => `<rect x="${x + w * .04 + i % (small ? 2 : 4) * (w * (small ? .47 : .235))}" y="${cy + 26 * k + Math.floor(i / (small ? 2 : 4)) * w * .56}" width="${w * (small ? .44 : .215)}" height="${w * (small ? .4 : .2)}" rx="8" fill="#E1E6EF"/>${bar(x + w * .04 + i % (small ? 2 : 4) * (w * (small ? .47 : .235)), cy + 26 * k + Math.floor(i / (small ? 2 : 4)) * w * .56 + w * (small ? .43 : .22), w * .13, 9)}`).join(''); return s; }
    const ar = (small ? 34 : 46) * k, ax = x + w * .04 + ar, over = COVER.has(id), ay = over ? cy + ar * .1 : cy + ar + 20 * k; s += (over ? `<circle cx="${ax}" cy="${ay}" r="${ar + 5}" fill="#fff"/>` : '') + face(ax, ay, ar); const tx = over ? x + w * .04 : ax + ar + 18 * k, ty = over ? ay + ar + 18 * k : ay - ar * .5;
    s += bar(tx, ty, (small ? 96 : 170) * k, (small ? 13 : 15) * k, '#3A435C') + bar(tx, ty + 26 * k, (small ? 110 : 250) * k, 9 * k) + bar(x + w - w * .04 - (small ? 78 : 104) * k, over ? cy + 14 * k : ay - 16 * k, (small ? 78 : 104) * k, (small ? 28 : 32) * k, '#3A435C');
    const gy = Math.max(ty + 58 * k, ay + ar + 26 * k), n = small ? 1 : 4, gw = (w * .92 - (n - 1) * 14) / n; for (let i = 0; i < n * 2; i++) { const gx = x + w * .04 + (i % n) * (gw + 14), g2 = gy + Math.floor(i / n) * (gw * .5625 + 34); s += `<rect x="${gx}" y="${g2}" width="${gw}" height="${gw * .5625}" rx="8" fill="#E1E6EF"/>${bar(gx, g2 + gw * .5625 + 9, gw * .6, 8)}`; }
    return s;
  };
  const desk = (svg, p) => { const x = 60, y = 46, w = 880; return sceneEl({ w: 1000, h: 700, label: 'Your banner at the top of a page on a computer', body: bg('#DDE5F2', '#AEBEDA', 1000, 700) + windowBox(x, y, w, 610, `<rect x="${x}" y="${y + 34}" width="${w}" height="620" fill="#fff"/>${bar(x + 24, y + 52, 90, 14, '#3A435C')}${[0, 1, 2].map(i => bar(x + w - 230 + i * 72, y + 54, 48, 10)).join('')}${page(dataUrl(svg), p, x, y + 84, w, false)}`, 'bd') }); };
  const mob = (svg, p) => { const w = 330, H = 690, x = 335, y = 40; return sceneEl({ w: 1000, h: 770, label: 'Your banner at the top of a page on a phone. The sides can be trimmed.', body: bg('#F3E6CF', '#DDBB86', 1000, 770) + phone(x, y, w, H, `<rect x="${x}" y="${y}" width="${w}" height="${H}" fill="#fff"/>${bar(x + 18, y + 40, 80, 12, '#3A435C')}${page(dataUrl(svg), p, x, y + 66, w, true)}`, 'bm') }); };
  const big = (svg, p) => { const W = 760, HH = 428, x = 120, y = 60; return sceneEl({ w: 1000, h: 640, label: 'The whole picture on a large screen, such as a TV', body: bg('#CFD9D3', '#93A89D', 1000, 640) + `<rect y="560" width="1000" height="80" fill="#6E5A48"/><rect y="556" width="1000" height="10" fill="#8A7360"/><g filter="url(#ms)"><rect x="${x - 10}" y="${y - 10}" width="${W + 20}" height="${HH + 20}" rx="8" fill="#1B2030"/></g><rect x="${x}" y="${y}" width="${W}" height="${HH}" fill="#0B0E18"/>${pic(dataUrl(svg), ratio(p), x, y, W, HH, 'contain')}<path d="M400 ${y + HH + 10}h200l24 58H376z" fill="#262C3E"/>` }); };
  return [{ id: 'desk', label: 'Computer', render: desk }, { id: 'phone', label: 'Phone', render: mob }, { id: 'big', label: 'TV', render: big }];
}

// ---------------------------------------------------------------------------------------------------- size guide tab
const px = n => Math.round(n * 10) / 10;
function zoneDrawing(kind, page, zone) {
  const cover = ['fb-cover', 'x-header', 'li-cover'].includes(page.presetId), W = page.w, H = page.h, t = Math.max(W, H) / 110, fs = Math.max(W, H) / (kind === 'story' ? 26 : 24), txt = (s, x, y, c = '#141A33') => `<text x="${x}" y="${y}" font-size="${fs}" font-weight="700" text-anchor="middle" dominant-baseline="middle" fill="${c}" font-family="inherit">${s}</text>`;
  const box = h('div', { role: 'img', 'aria-label': kind === 'story' ? 'Drawing: the top 14 percent and bottom 20 percent of the story are covered, the part between them is free for text' : 'Drawing: the middle part of the banner that is safe for text' + (zone.outer ? ', with the larger 1546 by 423 pixel area around it as a dashed line' : '') + (cover ? ', with the profile picture over the lower left corner' : ''), style: `border:1px solid var(--st-line-d);border-radius:10px;overflow:hidden;margin:8px auto 0;${kind === 'story' ? 'max-width:150px' : ''}` });
  box.innerHTML = `<svg viewBox="0 0 ${W} ${H}" style="display:block;width:100%;height:auto" aria-hidden="true" focusable="false"><defs><pattern id="szh" width="${t * 4}" height="${t * 4}" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="${t * 4}" height="${t * 4}" fill="#E3E7F1"/><rect width="${t * 1.3}" height="${t * 4}" fill="#C9D0E0"/></pattern></defs><rect width="${W}" height="${H}" fill="url(#szh)"/>${zone.outer ? `<rect x="${zone.outer.x}" y="${zone.outer.y}" width="${zone.outer.w}" height="${zone.outer.h}" fill="#EDF1FF" stroke="#3748CF" stroke-width="${t * .7}" stroke-dasharray="${t * 3} ${t * 2}"/>` : ''}<rect x="${zone.x}" y="${zone.y}" width="${zone.w}" height="${zone.h}" fill="#fff" stroke="#3748CF" stroke-width="${t}"/>${txt('Text here', zone.x + zone.w / 2, zone.y + zone.h / 2)}${kind === 'story' ? txt('App bar', W / 2, H * .07, '#3A435C') + txt('Reply bar', W / 2, H * .9, '#3A435C') : ''}${cover ? `<circle cx="${W * .13}" cy="${H * .92}" r="${H * .3}" fill="#8A95AE" stroke="#fff" stroke-width="${t}"/>` : ''}</svg>`;
  return box;
}

function guideTab(kind, pages, flow) {
  return (panel, api) => {
    flow.attach(api);
    const sec = (title, ...kids) => h('section', { class: 'st-sec' }, h('h3', { class: 'st-sec-h' }, title), ...kids), hint = t => h('p', { class: 'st-hint' }, t);
    const sizes = h('div', { role: 'group', 'aria-label': 'Sizes', style: 'margin-top:8px' }), drawing = h('div'), factBox = h('div'), check = h('div', { role: 'status', 'aria-live': 'polite' }), dl = h('div');
    // overlay on the canvas: everything outside the safe area is dimmed
    const pageBox = api.container.querySelector('.st-pagebox'), dim = 'position:absolute;background:rgba(20,26,51,.42);', shade = [0, 1, 2, 3].map(() => h('div')), line = h('div');
    const overlay = h('div', { 'aria-hidden': 'true', style: 'position:absolute;inset:0;pointer-events:none;z-index:4;overflow:hidden' }, ...shade, line); overlay.hidden = true; overlay.style.display = 'none'; if (pageBox) pageBox.append(overlay);
    let showSafe = false;
    const drawSafe = () => {
      const pg = api.project().page, z = safeZone(kind, pg), on = showSafe && !!z; overlay.hidden = !on; overlay.style.display = on ? '' : 'none'; if (!on) return;
      const l = z.x / pg.w * 100, t = z.y / pg.h * 100, r = 100 - (z.x + z.w) / pg.w * 100, b = 100 - (z.y + z.h) / pg.h * 100;
      shade[0].style.cssText = dim + `left:0;right:0;top:0;height:${t}%`; shade[1].style.cssText = dim + `left:0;right:0;bottom:0;height:${b}%`; shade[2].style.cssText = dim + `left:0;width:${l}%;top:${t}%;bottom:${b}%`; shade[3].style.cssText = dim + `right:0;width:${r}%;top:${t}%;bottom:${b}%`;
      line.style.cssText = `position:absolute;left:${l}%;top:${t}%;right:${r}%;bottom:${b}%;box-shadow:0 0 0 2px #fff,0 0 0 4px #3748CF`;
    };
    const safeSw = switchRow({ label: 'Show the safe area on my design', value: false, onChange: v => { showSafe = v; drawSafe(); } });

    const paintSizes = () => {
      const cur = api.project().page, focused = sizes.contains(document.activeElement);
      sizes.replaceChildren(...pages.map(p => {
        const on = cur.presetId === p.id, k = 22 / Math.max(p.w, p.h), b = h('button', { type: 'button', class: 'st-sizeopt' + (on ? ' on' : ''), 'aria-pressed': String(on), style: 'gap:10px;justify-content:flex-start;min-height:46px' },
          h('span', { style: 'width:24px;display:grid;place-items:center;flex:none', 'aria-hidden': 'true' }, h('span', { style: `display:block;width:${px(p.w * k)}px;height:${px(p.h * k)}px;border:2px solid currentColor;border-radius:3px` })),
          h('span', { style: 'display:grid;flex:1;min-width:0' }, h('span', {}, SHORT[p.id] || p.label), h('span', { style: 'font-weight:500;font-size:12px;color:var(--st-slate)' }, `${p.w} x ${p.h} px`)), on ? ic('check') : null);
        b.addEventListener('click', () => { if (api.project().page.presetId !== p.id) flow.to(api, p); }); return b;
      })); if (focused) { const b = sizes.querySelector('.on'); if (b) b.focus(); }
    };
    const outside = () => {
      const p = api.project(), z = safeZone(kind, p.page), small = p.page.w * (kind === 'post' ? .022 : kind === 'story' ? .026 : .0125), out = [], tiny = [], tol = p.page.w * .012;
      for (const e of p.els) {
        if (e.type !== 'text' || e.hidden || !String(e.text).trim() || /^Art:/.test(e.name)) continue;
        const a = (e.rot || 0) * Math.PI / 180, cx = e.x + e.w / 2, cy = e.y + e.h / 2, hw = (Math.abs(Math.cos(a)) * e.w + Math.abs(Math.sin(a)) * e.h) / 2, hh = (Math.abs(Math.sin(a)) * e.w + Math.abs(Math.cos(a)) * e.h) / 2;
        if (z && (cx - hw < z.x - tol || cx + hw > z.x + z.w + tol || cy - hh < z.y - tol || cy + hh > z.y + z.h + tol)) out.push(e); else if (e.size < small) tiny.push(e);
      }
      return { z, out, tiny, any: p.els.some(e => e.type === 'text') };
    };
    let lastCheck = '';
    const paintCheck = () => {
      const { z, out, tiny, any } = outside(), key = JSON.stringify([!!z, any, out.map(e => [e.id, e.text]), tiny.map(e => [e.id, e.text])]); if (key === lastCheck) return; lastCheck = key; // redrawn (and read out) only when the result changes
      const row = (e, why) => { const b = h('button', { type: 'button', class: 'st-sizeopt', style: 'min-height:44px;gap:8px' }, h('span', { style: 'min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap' }, e.text.replace(/\s+/g, ' ').slice(0, 40)), h('span', { style: 'flex:none;font-weight:500;font-size:12px;color:var(--st-slate)' }, why)); b.addEventListener('click', () => { api.select([e.id]); }); return b; };
      const list = [...out.slice(0, 6).map(e => row(e, 'Outside')), ...tiny.slice(0, 6).map(e => row(e, 'Small'))];
      check.replaceChildren(...(!any ? [hint('Add some text and it is checked here.')] : list.length ? [hint(`${[out.length ? `${out.length} text ${out.length === 1 ? 'box is' : 'boxes are'} outside the safe area` : '', tiny.length ? `${tiny.length} ${out.length ? '' : tiny.length === 1 ? 'text box ' : 'text boxes '}may be hard to read on a phone` : ''].filter(Boolean).join(', and ')}. Select ${list.length === 1 ? 'it' : 'one'} to fix it.`), ...list] : [hint(z ? 'All text is inside the safe area and large enough to read.' : 'All text is large enough to read on a phone.')]));
    };
    let lastPage = '';
    const paint = () => {
      const pg = api.project().page, z = safeZone(kind, pg), key = pg.presetId + pg.w + 'x' + pg.h; paintCheck(); drawSafe();
      if (key === lastPage) return; lastPage = key; paintSizes();
      drawing.replaceChildren(...(z ? [zoneDrawing(kind, pg, z), safeSw.el] : [hint('A custom size has no fixed safe area. Keep text away from the edges.')]));
      factBox.replaceChildren(...(FACTS[pg.presetId] || ['This is a custom size. Check the size the site asks for before you download.']).map(hint));
      dl.replaceChildren(h('ul', { class: 'st-pg-list' }, exportSizes(api.project()).map(s => h('li', {}, h('strong', {}, s.base), h('span', {}, `${s.pxW} x ${s.pxH} px`)))));
    };
    panel.append(...[
      pages.length > 1 ? sec('Change the size', hint('The template is laid out again for the size you pick. Your words, colors and pictures stay. Undo brings the last size back.'), sizes) : sec('Your size', sizes),
      kind === 'post' ? null : sec('Safe area', drawing), sec('Text check', check), sec('Good to know', factBox),
      sec('Download sizes', dl, hint('Standard is the size to upload. PNG keeps text and flat color sharp. JPG makes a smaller file, which suits photos.')),
    ].filter(Boolean));
    paint(); api.on('change', d => { if (!d || d.kind !== 'live') paint(); });
  };
}

// ---------------------------------------------------------------------------------------------------- shared config
export function socialConfig(o) {
  const { kind, pages } = o, what = kind, byId = Object.fromEntries(pages.map(p => [p.id, p])); let size = '';
  // Templates open at the size the user last picked (their own size until then).
  const items = o.items.map(t => ({ ...t, get page() { return size || t.page; }, build: (brand, page) => t.build(brand, page || byId[size || t.page]) }));
  const patched = new WeakSet(), flow = {
    // The page size menu in the top bar calls actions.setPage, which only scales. Known sizes are laid out again instead.
    attach(api) {
      if (patched.has(api)) return; patched.add(api); const plain = api.actions.setPage; if (byId[api.project().page.presetId] && api.project().els.length) size = api.project().page.presetId;
      api.actions.setPage = (spec, opt = {}) => { const p = byId[spec.presetId]; if (!p || opt.scale === false || !flow.apply(api, p)) plain(spec, opt); if (p) size = p.id; };
    },
    apply(api, p) {
      const cur = api.project(), tpl = o.items.find(t => t.id === (cur.meta || {}).templateId); let next = null;
      try { next = reflow(cur, tpl, pages, p, cur.meta && cur.meta.brand); } catch (e) { console.error(e); }
      if (!next) return false; api.store.set(next, { keepHistory: true, raw: true }); api.fit(); return true;
    },
    to(api, p) { api.actions.setPage({ w: p.w, h: p.h, unit: p.unit, presetId: p.id, dpi: p.dpi }); },
  };
  const start = printStart({ kind, cats: o.cats, items, pages, defaultPage: o.defaultPage, featured: o.featured });
  const includes = [o.exact, 'JPG, PDF and SVG files of the same design', 'Larger 2x and 4x pictures if you need them'];
  return {
    tool: kind, title: o.title, pages, defaultPage: o.defaultPage,
    templates: { cats: o.cats, items },
    start: (el, api) => { flow.attach(api); return start(el, api); },
    onReady: api => flow.attach(api), // for a restored design; the editor does not call this yet
    tabs: ['templates', 'text', 'elements', 'uploads', 'background', 'layers'],
    extraTabs: [{ id: 'guide', label: 'Size guide', icon: GUIDE_ICON, mount: guideTab(kind, pages, flow) }],
    mockups: o.mockups(),
    products: [{ sku: 'export', price: 0.99, title: `Download this ${what}`, blurb: 'PNG, JPG, PDF and SVG', formats: ['PNG', 'JPG', 'PDF', 'SVG'], includes }],
    async onExport(sku, api) {
      const p = api.project(), base = slugify(p.name, what), std = standardFormats(api, ['png', 'jpg', 'pdf', 'svg'], { defaultSize: '1x', defaultOn: ['png'] });
      openDownloadDialog(api, { title: `Download your ${what}`, sku: 'export', filename: base, zipName: base + '-files', formats: std.formats, options: std.options, includes });
    },
  };
}

export const postTool = { slug: 'instagram-post-maker', config: () => socialConfig({ kind: 'post', title: 'Instagram Post Maker', pages: POST_PAGES, defaultPage: 'portrait-post', cats: POST_CATS, items: POST_TEMPLATES, featured: 'tablecloth-special', mockups: postMockups, exact: 'PNG picture at the exact post size' }) };
export const storyTool = { slug: 'instagram-story-maker', config: () => socialConfig({ kind: 'story', title: 'Instagram Story Maker', pages: STORY_PAGES, defaultPage: 'story', cats: STORY_CATS, items: STORY_TEMPLATES, featured: 'front-door', mockups: storyMockups, exact: 'PNG picture at the full 1080 x 1920 px' }) };
export const bannerTool = { slug: 'social-media-banner-maker', config: () => socialConfig({ kind: 'banner', title: 'Social Media Banner Maker', pages: BANNER_PAGES, defaultPage: 'yt-banner', cats: BANNER_CATS, items: BANNER_TEMPLATES, featured: 'far-ridges', mockups: bannerMockups, exact: 'PNG picture at the exact banner size' }) };
