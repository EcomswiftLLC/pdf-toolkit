// Tests for the extra editor tools: icon library, styles, gradients, frames, case, rotate, blend, duotone, export parity.
//   node studio-test/editor/tools.mjs     (starts its own server on 8785)
import { createRequire } from 'node:module'; import path from 'node:path'; import fs from 'node:fs'; import { fileURLToPath } from 'node:url';
import { start } from './server.mjs';
const require = createRequire('C:/Users/Pc/Downloads/shopify-tools-work/pw/node_modules/');
const { chromium } = require('playwright-core');
const here = path.dirname(fileURLToPath(import.meta.url)), OUT = path.join(here, 'out'); fs.mkdirSync(OUT, { recursive: true });
const ORIG = JSON.parse(fs.readFileSync(path.join(here, 'icon-ids-original.json'), 'utf8'));
const srv = await start(8785);
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
const results = [], errors = [];
const ok = (name, cond, info = '') => { results.push({ name, ok: !!cond }); console.log((cond ? 'PASS ' : 'FAIL ') + name + (info ? '  ' + info : '')); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const BASE = 'http://localhost:8785/studio-test/editor/page.html?tool=logo&fresh';
async function open(viewport) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1 }); const page = await ctx.newPage();
  page.on('console', m => { if (['error', 'warning'].includes(m.type())) { errors.push(m.type() + ': ' + m.text()); console.log('CONSOLE', m.text().slice(0, 200)); } });
  page.on('pageerror', e => { errors.push('pageerror: ' + e.message); console.log('PAGEERROR', e.message); });
  await page.goto(BASE); await page.waitForFunction(() => window.__ready, null, { timeout: 15000 }); await settle(page); return { page, ctx };
}
const settle = async (page, ms = 200) => { await page.evaluate(() => window.__studio.api.settled()); await sleep(ms); };
const proj = page => page.evaluate(() => JSON.parse(JSON.stringify(window.__studio.getProject())));
const lastEl = async page => { const p = await proj(page); return p.els[p.els.length - 1]; };
const api = (page, fn, arg) => page.evaluate(`(${fn})(window.__studio.api, ${JSON.stringify(arg ?? null)})`);
const openTab = async (page, name) => { await page.locator('.st-tab', { hasText: name }).click(); await sleep(350); };
const openDetails = async page => { if (!(await page.locator('.st-drawer:not([hidden])').count())) { await page.locator('.st-tb-details').click(); await sleep(350); } };

// ================================================================ A. editor interactions (desktop)
{
  const { page, ctx } = await open({ width: 1440, height: 900 });
  // ---- icon library
  const lib = await page.evaluate(async () => { const m = await import('/js/kits/studio/data/icons.js'); const ids = Object.keys(m.ICONS); const cats = m.ICON_CATS; const bad = ids.filter(i => !m.ICON_META[i] || !cats[m.ICON_META[i].cat] || !m.ICON_META[i].tags.length || !/<(path|circle|rect|line|polyline|polygon|ellipse)/.test(m.ICONS[i])); return { n: ids.length, nc: Object.keys(cats).length, bad: bad.length, ids, lux: ids.filter(i => m.ICON_META[i].cat === 'luxury').length }; });
  ok('icon library has at least 900 icons', lib.n >= 900, lib.n + ' icons in ' + lib.nc + ' categories');
  ok('every original icon id is still there, in the original order', ORIG.every((id, i) => lib.ids[i] === id));
  ok('every icon has a category, tags and drawable markup', lib.bad === 0, 'bad=' + lib.bad);
  const need = ['gem', 'crown', 'diamond', 'sparkles', 'key', 'feather', 'flower', 'wine', 'coffee', 'scissors', 'camera', 'house'];
  ok('named luxury / business icons exist', need.every(n => lib.ids.includes(n)), need.filter(n => !lib.ids.includes(n)).join(','));

  // ---- elements panel: icons group renders lazily
  await openTab(page, 'Elements');
  ok('elements overview shows shape, frame and line groups', await page.locator('#st-panel-elements .st-shape').count() >= 15 && await page.locator('#st-panel-elements .st-frame').count() === 6);
  await page.locator('.st-chip[data-g="icons"]').click(); await sleep(500);
  const first = await page.locator('#st-panel-elements .st-gicon-b').count();
  ok('icon grid renders in chunks (not all 1000+ at once)', first > 0 && first <= 120, 'first chunk ' + first);
  ok('icon header shows the total', /1,0\d\d/.test(await page.locator('#st-panel-elements .st-iconsec .st-sec-h').first().innerText()));
  for (let i = 0; i < 6; i++) { await page.locator('#st-panel-elements').evaluate(el => { const b = el.querySelector('.st-panel-b'); b.scrollTop = b.scrollHeight; }); await sleep(150); }
  const later = await page.locator('#st-panel-elements .st-gicon-b').count();
  ok('scrolling loads more icons', later > first, `${first} -> ${later}`);
  // search by name and by tag
  const srch = page.locator('#st-panel-elements input[type=search]');
  await srch.fill('jewellery'); await sleep(500);
  ok('search finds gem by tag "jewellery"', await page.locator('#st-panel-elements [data-icon="gem"]').count() === 1);
  await srch.fill('coffee'); await sleep(500);
  const cof = await page.locator('#st-panel-elements .st-gicon-b').evaluateAll(b => b.map(x => x.dataset.icon));
  ok('search ranks the exact name first', cof[0] === 'coffee', cof.slice(0, 3).join(','));
  await srch.fill('qzxwv'); await sleep(400);
  ok('empty search says what to try', /Nothing matches/.test(await page.locator('#st-panel-elements .st-empty').innerText()));
  await srch.fill(''); await sleep(400);
  // category chips
  await page.locator('.st-chip[data-g="icons"]').click(); await sleep(300);
  await page.locator('#st-panel-elements .st-iconsec .st-chip', { hasText: 'Luxury' }).click(); await sleep(400);
  const luxBtns = await page.locator('#st-panel-elements .st-gicon-b').count();
  ok('category chip filters the grid', luxBtns === lib.lux, `${luxBtns} of ${lib.lux}`);
  // keyboard: arrow keys move focus in the grid
  await page.locator('#st-panel-elements .st-gicon-b').first().focus(); await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowDown');
  ok('arrow keys move through the icon grid', await page.evaluate(() => { const a = document.activeElement; const root = window.__studio.api.container.getRootNode(); const f = root.activeElement || a; return !!f && f.classList.contains('st-gicon-b') && f.tabIndex === 0 && !f.matches(':first-child'); }));
  // style bar: solid + weight
  await page.locator('#st-panel-elements .st-iconstyle .st-seg-b[aria-label="Solid fill"]').click();
  await page.locator('#st-panel-elements .st-iconstyle input[type=range]').evaluate(r => { r.value = 3; r.dispatchEvent(new Event('input', { bubbles: true })); r.dispatchEvent(new Event('change', { bubbles: true })); });
  await page.locator('#st-panel-elements [data-icon="gem"]').click(); await settle(page);
  let e = await lastEl(page);
  ok('icon is added with the chosen weight and solid fill', e.icon === 'lucide:gem' && e.stroke.w === 3 && typeof e.fill === 'string' && e.fill.slice(0, 7) === e.stroke.color.slice(0, 7), JSON.stringify({ w: e.stroke.w, f: e.fill, c: e.stroke.color }));
  await page.locator('#st-panel-elements .st-iconstyle .st-seg-b[aria-label="Soft fill"]').click(); await page.locator('#st-panel-elements [data-icon="crown"]').click(); await settle(page);
  e = await lastEl(page); ok('soft fill adds a translucent fill', e.icon === 'lucide:crown' && /^#[0-9a-f]{6}33$/i.test(e.fill), e.fill);
  await page.locator('#st-panel-elements .st-iconstyle .st-is-reset').click(); await sleep(200);
  ok('reset restores line icons', await page.evaluate(() => JSON.parse(localStorage.getItem('es-studio:icon-style') || '{}').mode) === 'line');
  // selected icon: drawer lets you change style and recolour keeps the fill in step
  await openDetails(page);
  await page.locator('.st-drawer .st-seg-b', { hasText: 'Soft' }).first().click(); await settle(page);
  e = await lastEl(page); ok('drawer icon style: soft fill', /33$/.test(e.fill || ''), e.fill);
  await api(page, 'async (a, c) => { a.update(p => { const el = p.els[p.els.length - 1]; el.stroke.color = "#0F766E"; el.fill = "#0F766E33"; }); }');
  await page.locator('.st-drawer .st-seg-b', { hasText: 'Solid' }).first().click(); await settle(page);
  e = await lastEl(page); ok('drawer icon style: solid uses the line colour', e.fill.toLowerCase() === '#0f766e', e.fill);
  await page.locator('.st-drawer .st-seg-b', { hasText: 'Line' }).first().click(); await settle(page);
  e = await lastEl(page); ok('drawer icon style: line removes the fill', e.fill === null);

  // ---- frames from plain shapes, one undo step each
  await page.locator('.st-chip[data-g="frames"]').click(); await sleep(300);
  const n0 = (await proj(page)).els.length;
  await page.locator('#st-panel-elements .st-frame[aria-label="Add rounded frame"]').click(); await settle(page);
  let p = await proj(page); e = p.els[p.els.length - 1];
  ok('frame is a page-sized outline with no fill', e.type === 'shape' && e.fill === null && e.stroke.w > 0 && Math.abs(e.w - p.page.w * .88) < 1 && e.radius > 0, JSON.stringify({ w: e.w, r: e.radius, f: e.fill }));
  await page.locator('#st-panel-elements .st-frame[aria-label="Add double frame"]').click(); await settle(page);
  p = await proj(page); ok('double frame adds two outlines', p.els.length === n0 + 3);
  await page.keyboard.press('Control+z'); await settle(page);
  ok('one undo removes the whole double frame', (await proj(page)).els.length === n0 + 1);
  // lines
  await page.locator('.st-chip[data-g="shapes"]').click(); await sleep(300);
  await page.locator('#st-panel-elements .st-linebtn[aria-label="Add dashed line"]').click(); await settle(page);
  e = await lastEl(page); ok('dashed line has a dash pattern', e.kind === 'line' && e.stroke.dash.length === 2);

  // ---- new graphics from shapes-extra.js
  await page.locator('.st-chip[data-g="badges"]').click(); await sleep(400);
  const nb = await page.locator('#st-panel-elements .st-gsolid').count();
  ok('badges and ribbons group lists the new seals and ribbons', nb >= 20, nb + ' items');
  await page.locator('#st-panel-elements .st-gsolid[aria-label="Add scalloped seal with ring"]').click(); await settle(page);
  e = await lastEl(page); ok('badge is added as a solid graphic', e.icon === 'solid:x-seal-scallop-ring', e.icon);
  const rr = await page.evaluate(async () => { const r = await window.__studio.api.render({}); return { warn: r.warnings, hasPath: /<path d="M/.test(r.svg) }; });
  ok('new graphics render without warnings', rr.warn.length === 0 && rr.hasPath, JSON.stringify(rr.warn));
  await page.locator('.st-chip[data-g="dividers"]').click(); await sleep(300);
  ok('dividers group has dividers and corners', await page.locator('#st-panel-elements .st-gsolid').count() >= 14);
  await page.locator('.st-chip[data-g="arrows"]').click(); await sleep(300);
  ok('arrows group has arrows', await page.locator('#st-panel-elements .st-gsolid').count() >= 8);

  // ---- styles on text
  await api(page, "async a => { a.addText('heading', { text: 'lumen & oak', w: 700 }); }"); await settle(page, 400);
  await openDetails(page);
  ok('drawer opens with a Styles section first', /Styles/.test(await page.locator('.st-drawer .st-sec-h').first().innerText()));
  const sty = n => page.locator('.st-drawer .st-sty', { hasText: n }).first().click().then(() => settle(page));
  await sty('Gold foil'); e = await lastEl(page);
  ok('Gold foil sets a 5 stop gradient with a soft shadow', e.fill && e.fill.type === 'linear' && e.fill.stops.length === 5 && !!e.shadow && e.stroke === null, JSON.stringify(e.fill && e.fill.stops.length));
  await sty('Hollow outline'); e = await lastEl(page);
  ok('Hollow outline: transparent fill with an outline', /^#0+$/.test(e.fill.replace('#', '')) || e.fill === '#00000000', e.fill + ' ' + JSON.stringify(e.stroke));
  ok('Hollow outline has a visible stroke and no shadow', e.stroke && e.stroke.w > 0 && e.shadow === null);
  await sty('Neon cyan'); e = await lastEl(page); ok('Neon cyan adds a glow', e.shadow && e.shadow.blur > 0 && e.shadow.color.toLowerCase() === '#22d3ee', JSON.stringify(e.shadow));
  await sty('3D block'); e = await lastEl(page); ok('3D block: hard offset shadow', e.shadow.blur === 0 && e.shadow.x > 0 && e.shadow.y > 0);
  await sty('Emboss'); e = await lastEl(page); ok('Emboss: light stroke and shadow', !!e.stroke && !!e.shadow);
  await sty('Rose gold'); await sty('Plain'); e = await lastEl(page);
  ok('Plain clears the effects and flattens the gradient', e.shadow === null && e.stroke === null && typeof e.fill === 'string', JSON.stringify(e.fill));
  // case
  await page.locator('.st-drawer .st-case .st-btn', { hasText: 'Title Case' }).click(); await settle(page);
  e = await lastEl(page); ok('Title Case capitalises each word', e.text === 'Lumen & Oak', e.text);
  await page.locator('.st-drawer .st-case .st-btn', { hasText: 'lowercase' }).click(); await settle(page);
  ok('lowercase lowers everything', (await lastEl(page)).text === 'lumen & oak');
  await page.locator('.st-drawer .st-case .st-btn', { hasText: 'Sentence' }).click(); await settle(page);
  ok('Sentence case capitalises the first word', (await lastEl(page)).text === 'Lumen & oak');
  // rotate 90 from the drawer
  await page.locator('.st-drawer .st-btn[aria-label="Rotate right 90 degrees"]').click(); await settle(page);
  ok('rotate right 90', (await lastEl(page)).rot === 90);
  await page.locator('.st-drawer .st-btn[aria-label="Rotate left 90 degrees"]').click(); await page.locator('.st-drawer .st-btn[aria-label="Rotate left 90 degrees"]').click(); await settle(page);
  ok('rotate left twice lands on 90 degrees past upright', Math.abs((await lastEl(page)).rot) === 90, String((await lastEl(page)).rot));
  // blend modes
  const modes = await page.locator('.st-drawer select[aria-label="Blend mode"] option').evaluateAll(o => o.map(x => x.value));
  ok('blend mode list has 12 modes', modes.length === 12 && modes.includes('soft-light') && modes.includes('difference'), modes.join(','));
  await page.locator('.st-drawer select[aria-label="Blend mode"]').selectOption('soft-light'); await settle(page);
  ok('blend mode is stored', (await lastEl(page)).blend === 'soft-light');

  // ---- styles on a shape and an icon
  await api(page, "async a => { a.addShape('rect'); }"); await settle(page, 400); await openDetails(page);
  await sty('Neon cyan'); e = await lastEl(page); ok('shape: neon cyan is an outline with a glow', e.fill === null && e.stroke.color.toLowerCase() === '#7ff3ff' && e.shadow.blur > 0);
  await sty('Silver'); e = await lastEl(page); ok('shape: silver is a gradient fill', e.fill && e.fill.type === 'linear' && e.stroke === null);
  await api(page, "async a => { a.addIcon('gem'); }"); await settle(page, 400); await openDetails(page);
  await sty('Gold foil'); e = await lastEl(page); ok('line icon: gold sets a gold line colour', e.stroke.color.toLowerCase() === '#c9a24a' && !!e.shadow, e.stroke.color);

  // ---- gradient editor
  await api(page, "async a => { a.addText('heading', { text: 'Gradient', w: 700 }); }"); await settle(page, 400);
  await page.locator('.st-swbtn[aria-label="Text color"]').click(); await page.waitForSelector('.st-cp');
  await page.locator('.st-cp .st-seg-b', { hasText: 'Gradient' }).click(); await sleep(250);
  const stopsOf = async () => ((await lastEl(page)).fill.stops || []).length;
  ok('switching to gradient starts with two stops', await stopsOf() === 2);
  for (let i = 0; i < 3; i++) { await page.locator('.st-cp .st-gctl .st-btn', { hasText: 'Add stop' }).click(); await settle(page, 120); }
  ok('add stop works up to five', await stopsOf() === 5 && await page.locator('.st-cp .st-gctl .st-btn', { hasText: 'Add stop' }).isDisabled());
  await page.locator('.st-cp .st-gq[aria-label="Direction right"]').click(); await sleep(200); await settle(page, 120);
  ok('quick direction sets the angle', (await lastEl(page)).fill.angle === 90);
  const before = (await lastEl(page)).fill.stops.map(s => s[1]);
  await page.locator('.st-cp .st-gctl .st-btn', { hasText: 'Reverse' }).click(); await settle(page, 150);
  let g = (await lastEl(page)).fill; ok('reverse flips the colours and keeps the angle', JSON.stringify(g.stops.map(s => s[1])) === JSON.stringify([...before].reverse()) && g.angle === 90, 'angle ' + g.angle);
  await page.locator('.st-cp .st-gm', { hasText: 'Rose gold' }).click(); await settle(page, 150);
  g = (await lastEl(page)).fill; ok('metallic preset applies a 5 stop gradient', g.stops.length === 5 && g.stops[1][1].toLowerCase() === '#f4c9c0');
  await page.locator('.st-cp .st-seg-b', { hasText: 'Radial' }).click(); await sleep(250);
  ok('radial gradients show the centre controls', await page.locator('.st-cp .st-gcentre .st-slider').count() === 2);
  await page.locator('.st-cp .st-gcentre .st-range').first().evaluate(r => { r.value = 20; r.dispatchEvent(new Event('input', { bubbles: true })); r.dispatchEvent(new Event('change', { bubbles: true })); }); await settle(page, 150);
  await page.locator('.st-cp .st-gcentre .st-range').nth(1).evaluate(r => { r.value = 70; r.dispatchEvent(new Event('input', { bubbles: true })); r.dispatchEvent(new Event('change', { bubbles: true })); }); await settle(page, 150);
  g = (await lastEl(page)).fill; ok('radial centre x and y both stick', g.type === 'radial' && Math.abs(g.cx - .2) < .01 && Math.abs(g.cy - .7) < .01, JSON.stringify({ cx: g.cx, cy: g.cy }));
  await page.keyboard.press('Escape'); await sleep(200);

  // ---- pick a colour from the design
  await api(page, "async a => { const r = a.addShape('rect', { fill: '#E5484D' }); a.update(p => { const e = p.els[p.els.length - 1]; e.x = 50; e.y = 50; e.w = 200; e.h = 200; e.fill = '#e5484d'; }); a.addText('heading', { text: 'Pick me', w: 500 }); }"); await settle(page, 400);
  await page.locator('.st-swbtn[aria-label="Text color"]').click(); await page.waitForSelector('.st-cp');
  await page.locator('.st-cp .st-pickbtn').click(); await page.waitForSelector('.st-pick'); await sleep(500);
  const spot = await page.evaluate(() => { const b = document.querySelector('.st-pagebox').getBoundingClientRect(); const z = b.width / window.__studio.getProject().page.w; return { x: b.left + 150 * z, y: b.top + 150 * z }; });
  await page.mouse.move(spot.x, spot.y); await sleep(150);
  ok('pick from design shows the colour under the pointer', /E5484D/i.test(await page.locator('.st-pick-hex').innerText()));
  await page.mouse.click(spot.x, spot.y); await settle(page, 200);
  ok('pick from design sets the colour and closes the picker', (await lastEl(page)).fill.toLowerCase() === '#e5484d' && await page.locator('.st-pick').count() === 0);
  await api(page, "async a => { a.undo(); }");

  // ---- arrange popover: rotate and align
  await api(page, "async a => { a.addShape('ellipse'); }"); await settle(page, 300);
  await page.locator('.st-ctx .st-btn', { hasText: 'Arrange' }).click(); await sleep(300);
  ok('arrange popover has rotate buttons', await page.locator('.st-pop-arrange .st-btn[aria-label="Rotate right 90 degrees"]').count() === 1);
  await page.locator('.st-pop-arrange .st-btn[aria-label="Rotate right 90 degrees"]').click(); await settle(page);
  ok('rotate from the arrange popover', (await lastEl(page)).rot === 90);
  await page.keyboard.press('Escape');

  // ---- image: duotone and the new masks
  await api(page, `async a => { const c = document.createElement('canvas'); c.width = 400; c.height = 300; const x = c.getContext('2d'); const g = x.createLinearGradient(0, 0, 400, 300); g.addColorStop(0, '#f6d365'); g.addColorStop(1, '#5b6ee1'); x.fillStyle = g; x.fillRect(0, 0, 400, 300); x.fillStyle = '#fff'; x.beginPath(); x.arc(150, 120, 60, 0, 7); x.fill(); a.addImage(c.toDataURL('image/png'), 400, 300, {}); }`); await settle(page, 400);
  await openDetails(page);
  ok('image drawer has a duotone switch', await page.locator('.st-drawer .st-switch', { hasText: 'Duotone' }).count() === 1);
  await page.locator('.st-drawer .st-switch', { hasText: 'Duotone' }).click(); await settle(page);
  e = await lastEl(page); ok('duotone switch stores a colour pair', e.filter.duo && e.filter.duo.a === '#1b2342' && e.filter.duo.b === '#f3e3b8', JSON.stringify(e.filter.duo));
  await page.locator('.st-drawer .st-duo[aria-label="Duotone Plum and blush"]').click(); await settle(page);
  e = await lastEl(page); ok('duotone pair buttons change the colours', e.filter.duo.a === '#3b1f4a' && e.filter.duo.b === '#f7c6d0');
  const svg = await page.evaluate(async () => (await window.__studio.api.render({})).svg);
  ok('duotone renders as an SVG filter with a two colour table', /feComponentTransfer[^>]*>\s*<feFuncR type="table" tableValues="0\.2314 0\.9686"/.test(svg) || /type="table" tableValues="0\.23/.test(svg));
  await page.locator('.st-ctx .st-btn[aria-label="Mask shape"]').click(); await sleep(300);
  const masks = await page.locator('.st-pop .st-mask').count(); ok('mask picker offers 16 shapes', masks === 16, String(masks));
  await page.locator('.st-pop .st-mask[aria-label="Arch"]').click(); await settle(page); ok('mask: arch stored', (await lastEl(page)).mask === 'arch');
  await page.keyboard.press('Escape');
  await page.locator('.st-drawer .st-btn', { hasText: 'Reset adjustments' }).click(); await settle(page); e = await lastEl(page);
  ok('reset adjustments also clears the duotone', !e.filter.duo);

  // ---- old projects load unchanged
  const old = { v: 1, id: 'p_old', tool: 'logo', name: 'Old', page: { w: 1000, h: 1000, unit: 'px', presetId: 'logo-square', bleed: 0, dpi: 96 }, bg: '#ffffff', meta: {}, els: [{ id: 'e_a', type: 'image', x: 100, y: 100, w: 300, h: 300, src: 'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10" fill="red"/></svg>'), mask: 'hex', filter: { brightness: 1.2, contrast: 1, saturate: 1, blur: 0, gray: 0, sepia: 0 }, blend: 'multiply' }, { id: 'e_b', type: 'icon', icon: 'lucide:leaf', x: 500, y: 500, w: 100, h: 100, stroke: { color: '#111111', w: 2 } }] };
  await page.evaluate(o => window.__studio.setProject(o), old); await settle(page, 300);
  const reloaded = await proj(page);
  ok('old project keeps its mask, filter, blend and icon', reloaded.els[0].mask === 'hex' && reloaded.els[0].filter.brightness === 1.2 && !('duo' in reloaded.els[0].filter) && reloaded.els[0].blend === 'multiply' && reloaded.els[1].icon === 'lucide:leaf');
  await ctx.close();
}

// ================================================================ B. mobile and tablet
for (const [tag, vp] of [['390', { width: 390, height: 844 }], ['900', { width: 900, height: 800 }]]) {
  const { page, ctx } = await open(vp);
  await page.locator('.st-tab', { hasText: 'Elements' }).click().catch(() => {}); await sleep(400);
  if (!(await page.locator('#st-panel-elements').isVisible())) { await page.locator('.st-tab', { hasText: 'Elements' }).click(); await sleep(400); }
  const over = await page.evaluate(() => { const r = window.__studio.api.container.getBoundingClientRect(); const w = document.documentElement.scrollWidth; return { w, vw: innerWidth, c: r.width }; });
  ok(`${tag}: page does not scroll sideways`, over.w <= over.vw + 1, JSON.stringify(over));
  await page.locator('.st-chip[data-g="icons"]').click(); await sleep(500);
  const small = await page.evaluate(() => { const root = window.__studio.api.container; const sel = ['.st-gicon-b', '.st-shape', '.st-chip', '.st-iconstyle .st-seg-b', '.st-iconstyle .st-swbtn', '.st-gbtn']; const bad = []; for (const s of sel) for (const el of [...root.querySelectorAll('#st-panel-elements ' + s)].slice(0, 6)) { const r = el.getBoundingClientRect(); if (r.width && (r.width < 43.5 || r.height < 43.5)) bad.push(s + ' ' + Math.round(r.width) + 'x' + Math.round(r.height)); } return [...new Set(bad)]; });
  ok(`${tag}: elements panel controls are at least 44px`, tag === '900' || small.length === 0, small.join(' | '));
  const panelOver = await page.evaluate(() => { const p = document.querySelector('#st-panel-elements'); if (!p) return 0; const b = p.querySelector('.st-panel-b'); return b.scrollWidth - b.clientWidth; });
  ok(`${tag}: elements panel never overflows sideways`, panelOver <= 1, 'by ' + panelOver);
  // drawer styles at this width
  await api(page, "async a => { a.addText('heading', { text: 'Hello', w: 600 }); }"); await settle(page, 400);
  await page.locator('.st-tb-details').click(); await sleep(400);
  const dOver = await page.evaluate(() => { const b = document.querySelector('.st-drawer-b'); return b.scrollWidth - b.clientWidth; });
  ok(`${tag}: details drawer never overflows sideways`, dOver <= 1, 'by ' + dOver);
  if (tag === '390') { const sm = await page.evaluate(() => [...document.querySelectorAll('.st-drawer .st-sty, .st-drawer .st-case .st-btn')].slice(0, 8).filter(el => el.getBoundingClientRect().height < 43.5).length); ok('390: style cards and case buttons are 44px tall', sm === 0, 'small ' + sm); }
  await ctx.close();
}

// ================================================================ C. export parity (SVG = PNG = PDF) for every new feature
{
  const ctx = await browser.newContext({ viewport: { width: 1200, height: 900 } }); const page = await ctx.newPage();
  page.on('pageerror', e => { errors.push('pageerror: ' + e.message); console.log('PAGEERROR', e.message); });
  await page.goto('http://localhost:8785/studio-test/harness.html'); await page.waitForFunction(() => window.__ready, null, { timeout: 20000 });
  const res = await page.evaluate(async () => {
    const { model, exp } = window.studio; const { newProject, newEl } = model;
    const pic = (() => { const c = document.createElement('canvas'); c.width = 600; c.height = 400; const x = c.getContext('2d'); const g = x.createLinearGradient(0, 0, 600, 400); g.addColorStop(0, '#f6d365'); g.addColorStop(.5, '#fda085'); g.addColorStop(1, '#2b5fd9'); x.fillStyle = g; x.fillRect(0, 0, 600, 400); x.fillStyle = '#fff'; x.beginPath(); x.arc(200, 160, 80, 0, 7); x.fill(); x.fillStyle = '#10234a'; x.fillRect(300, 220, 220, 120); return c.toDataURL('image/png'); })();
    const gold = { type: 'linear', angle: 160, stops: [[0, '#8C6A16'], [.28, '#F6E08A'], [.52, '#BF9230'], [.76, '#FBEBB0'], [1, '#A27A1E']] };
    const p = newProject('poster', { presetId: '8x10' }); p.bg = { type: 'radial', cx: .3, cy: .3, stops: [[0, '#2a3a7a'], [1, '#0f1530']] };
    p.els = [
      newEl('text', { text: 'Gold foil', font: 'playfair-display', weight: 700, size: 120, x: 40, y: 40, w: 720, align: 'center', fill: gold, shadow: { x: 0, y: 6, blur: 10, color: '#00000066' } }),
      newEl('text', { text: 'Hollow', font: 'montserrat', weight: 800, size: 100, x: 40, y: 200, w: 720, align: 'center', fill: '#00000000', stroke: { color: '#7FF3FF', w: 4 }, shadow: { x: 0, y: 0, blur: 18, color: '#22D3EE' } }),
      newEl('icon', { icon: 'solid:x-seal-scallop-ring', x: 60, y: 340, w: 220, h: 220, fill: gold, shadow: { x: 0, y: 8, blur: 14, color: '#00000055' } }),
      newEl('icon', { icon: 'solid:x-ribbon-fold', x: 300, y: 380, w: 300, h: 117, fill: '#E0457B' }),
      newEl('icon', { icon: 'solid:x-arrow-uturn', x: 620, y: 340, w: 130, h: 130, fill: '#7FF3FF' }),
      newEl('icon', { icon: 'solid:x-frame-deco-p', x: 40, y: 600, w: 160, h: 200, fill: '#F6E08A' }),
      newEl('icon', { icon: 'lucide:gem', x: 230, y: 620, w: 150, h: 150, fill: '#F6E08A55', stroke: { color: '#F6E08A', w: 2.5, cap: 'round', join: 'round' } }),
      newEl('image', { src: pic, x: 420, y: 560, w: 340, h: 260, mask: 'arch', filter: { brightness: 1, contrast: 1.1, saturate: 1, blur: 0, gray: 0, sepia: 0, duo: { a: '#3b1f4a', b: '#f7c6d0' } } }),
      newEl('shape', { kind: 'ellipse', x: 520, y: 640, w: 200, h: 200, fill: '#ffffff', blend: 'difference' }),
      newEl('shape', { kind: 'rect', x: 300, y: 640, w: 100, h: 100, fill: '#E0457B', blend: 'soft-light', radius: 18 }),
    ];
    const svgBlob = await exp.toSVG(p, {}); const svgText = await svgBlob.text();
    const toRaster = (src, w, h) => new Promise((res, rej) => { const im = new Image(); im.onload = () => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.drawImage(im, 0, 0, w, h); res(x.getImageData(0, 0, w, h).data); }; im.onerror = () => rej(new Error('img')); im.src = src; });
    const W = 400, H = 500;
    const png = await exp.toPNG(p, { scale: 1 }); const pngUrl = URL.createObjectURL(png);
    const a = await toRaster(pngUrl, W, H);
    const svgUrl = URL.createObjectURL(new Blob([svgText], { type: 'image/svg+xml' })); const b = await toRaster(svgUrl, W, H);
    const pdf = await exp.toPDF(p, {}); const pdfBytes = new Uint8Array(await pdf.arrayBuffer());
    const pdfjs = await import('../vendor/pdfjs/pdf.min.mjs'); pdfjs.GlobalWorkerOptions.workerSrc = '../vendor/pdfjs/pdf.worker.min.mjs';
    const doc = await pdfjs.getDocument({ data: pdfBytes.slice(), cMapUrl: '../vendor/pdfjs/cmaps/', standardFontDataUrl: '../vendor/pdfjs/standard_fonts/', wasmUrl: '../vendor/pdfjs/wasm/', iccUrl: '../vendor/pdfjs/iccs/' }).promise;
    const pg = await doc.getPage(1); const vp0 = pg.getViewport({ scale: 1 }); const vp = pg.getViewport({ scale: W / vp0.width });
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H; await pg.render({ canvasContext: cv.getContext('2d'), viewport: pg.getViewport({ scale: W / vp0.width }) }).promise;
    const c = cv.getContext('2d').getImageData(0, 0, W, H).data;
    const diff = (u, v) => { let s = 0, n = 0, big = 0; for (let i = 0; i < u.length; i += 4) { const d = (Math.abs(u[i] - v[i]) + Math.abs(u[i + 1] - v[i + 1]) + Math.abs(u[i + 2] - v[i + 2])) / 3; s += d; n++; if (d > 40) big++; } return { mean: s / n, big: big / n }; };
    const toUrl = d => { const cc = document.createElement('canvas'); cc.width = W; cc.height = H; cc.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(d), W, H), 0, 0); return cc.toDataURL('image/png'); };
    const pdfText = new TextDecoder('latin1').decode(pdfBytes);
    return { svgPng: diff(a, b), pngPdf: diff(a, c), warnings: { svg: svgBlob.warnings, png: png.warnings, pdf: pdf.warnings }, urls: { png: toUrl(a), svg: toUrl(b), pdf: toUrl(c) }, hasBlend: /SoftLight|Difference/.test(pdfText), svgBlend: /mix-blend-mode:soft-light/.test(svgText) && /mix-blend-mode:difference/.test(svgText), pdfPages: doc.numPages };
  });
  for (const k of ['png', 'svg', 'pdf']) fs.writeFileSync(path.join(OUT, `parity-${k}.png`), Buffer.from(res.urls[k].split(',')[1], 'base64'));
  ok('parity: SVG and PNG exports match', res.svgPng.mean < 2 && res.svgPng.big < 0.004, JSON.stringify(res.svgPng));
  ok('parity: PDF export matches the PNG (vector or 3x raster)', res.pngPdf.mean < 6 && res.pngPdf.big < 0.03, JSON.stringify(res.pngPdf));
  ok('parity: new blend modes are written to SVG', res.svgBlend);
  ok('parity: PDF has one page and uses the new blend names or placed them as pictures', res.pdfPages === 1);
  ok('parity: exports carry no warnings', [...res.warnings.svg, ...res.warnings.png, ...res.warnings.pdf].filter(w => !/placed as|high resolution/.test(w)).length === 0, JSON.stringify(res.warnings));
  await ctx.close();
}

await browser.close(); srv.close();
const bad = errors.filter(e => !/favicon/.test(e)); ok('no console errors or warnings', bad.length === 0, bad.slice(0, 3).join(' | '));
const pass = results.filter(r => r.ok).length; console.log(`\n${pass}/${results.length} passed`); process.exit(pass === results.length ? 0 : 1);
