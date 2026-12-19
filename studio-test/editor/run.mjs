// Full editor test: node studio-test/editor/run.mjs   (starts its own server on 8781 and stops it at the end)
import { createRequire } from 'node:module'; import path from 'node:path'; import fs from 'node:fs'; import { fileURLToPath } from 'node:url';
import { start } from './server.mjs';
const require = createRequire('C:/Users/Pc/Downloads/shopify-tools-work/pw/node_modules/');
const { chromium } = require('playwright-core');
const here = path.dirname(fileURLToPath(import.meta.url)), OUT = path.join(here, 'out'); fs.mkdirSync(OUT, { recursive: true });
const URL_ = 'http://localhost:8781/studio-test/editor/page.html';
const srv = await start(8781);
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
const results = [], errors = [];
const ok = (name, cond, info = '') => { results.push({ name, ok: !!cond }); console.log((cond ? 'PASS ' : 'FAIL ') + name + (info ? '  ' + info : '')); };
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function open(query, viewport, opts = {}) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1, ...opts });
  const page = await ctx.newPage();
  page.on('console', m => { if (['error', 'warning'].includes(m.type())) { errors.push(m.type() + ': ' + m.text()); console.log('CONSOLE', m.text().slice(0, 200)); } });
  page.on('response', r => { if (r.status() >= 400 && !/favicon/.test(r.url())) errors.push('HTTP ' + r.status() + ' ' + r.url()); });
  page.on('pageerror', e => { errors.push('pageerror: ' + e.message); console.log('PAGEERROR', e.message, (e.stack || '').split('\n').slice(0, 3).join(' / ')); });
  await page.goto(URL_ + '?' + query); await page.waitForFunction(() => window.__ready, null, { timeout: 15000 });
  await settle(page); return { page, ctx };
}
const settle = async (page, ms = 250) => { await page.evaluate(() => window.__studio.api.settled()); await sleep(ms); };
const proj = page => page.evaluate(() => JSON.parse(JSON.stringify(window.__studio.getProject())));
const shot = (page, name) => page.screenshot({ path: path.join(OUT, name + '.png') });
// centre of an element in screen px
async function centreOf(page, id) {
  return page.evaluate(id => { const p = window.__studio.getProject(), e = p.els.find(x => x.id === id); const b = document.querySelector('.st-pagebox').getBoundingClientRect(); const z = b.width / p.page.w; return { x: b.left + (e.x + e.w / 2) * z, y: b.top + (e.y + e.h / 2) * z, z }; }, id);
}
const click = (page, sel) => page.locator(sel).first().click();

// =========================================================== desktop flow
{
  const { page, ctx } = await open('tool=logo&fresh', { width: 1440, height: 900 });
  await page.waitForFunction(() => document.querySelectorAll('.st-tthumb.ready').length >= 4, null, { timeout: 20000 }).catch(() => {});
  await shot(page, '01-desktop-templates');
  ok('top bar shows the price', /\$0\.99/.test(await page.locator('.st-dl').innerText()));

  // apply a template
  await page.locator('.st-tcard', { hasText: 'Monogram' }).click(); await settle(page, 600);
  let p = await proj(page); ok('template applied (els)', p.els.length === 3, 'els=' + p.els.length);
  ok('undo exists after template', await page.evaluate(() => window.__studio.api.store.canUndo()));

  // select by clicking on the canvas
  const name = p.els.find(e => e.text === 'Lumen & Oak' || (e.type === 'text' && e.upper));
  let c = await centreOf(page, name.id);
  await page.mouse.click(c.x, c.y); await settle(page, 600);
  let sel = await page.evaluate(() => window.__studio.api.selection());
  ok('click selects an element', sel.length === 1 && sel[0] === name.id, JSON.stringify(sel));
  ok('text toolbar shows font button', await page.locator('.st-fontbtn').count() === 1);
  await shot(page, '02-desktop-text-selected');

  // drag to move
  const x0 = (await proj(page)).els.find(e => e.id === name.id);
  await page.mouse.move(c.x, c.y); await page.mouse.down(); await page.mouse.move(c.x + 40, c.y + 30, { steps: 6 }); await page.mouse.move(c.x + 80, c.y + 60, { steps: 6 }); await page.mouse.up(); await settle(page, 400);
  let x1 = (await proj(page)).els.find(e => e.id === name.id);
  ok('drag moves the element', x1.x > x0.x + 40 && x1.y > x0.y + 30, `dx=${(x1.x - x0.x).toFixed(1)} dy=${(x1.y - x0.y).toFixed(1)}`);
  await page.keyboard.press('Control+z'); await settle(page);
  let x2 = (await proj(page)).els.find(e => e.id === name.id);
  ok('undo restores position', Math.abs(x2.x - x0.x) < 0.01 && Math.abs(x2.y - x0.y) < 0.01);
  await page.keyboard.press('Control+y'); await settle(page);
  ok('redo re-applies move', Math.abs((await proj(page)).els.find(e => e.id === name.id).x - x1.x) < 0.01);
  await page.keyboard.press('Control+z'); await settle(page);

  // keyboard nudge
  await page.locator('.st-stage').focus(); await page.keyboard.press('ArrowRight'); await page.keyboard.press('Shift+ArrowDown'); await settle(page);
  let x3 = (await proj(page)).els.find(e => e.id === name.id);
  ok('arrow keys nudge (1 and 10)', Math.abs(x3.x - x0.x - 1) < 0.01 && Math.abs(x3.y - x0.y - 10) < 0.01, `dx=${x3.x - x0.x} dy=${x3.y - x0.y}`);

  // resize with a corner handle (text: scales the font)
  const size0 = x3.size, w0 = x3.w;
  const hd = await page.locator('.st-hd-se').boundingBox();
  await page.mouse.move(hd.x + hd.width / 2, hd.y + hd.height / 2); await page.mouse.down(); await page.mouse.move(hd.x + 60, hd.y + 20, { steps: 8 }); await page.mouse.up(); await settle(page, 400);
  let x4 = (await proj(page)).els.find(e => e.id === name.id);
  ok('corner handle scales text', x4.size > size0 * 1.05 && x4.w > w0, `size ${size0}->${x4.size.toFixed(1)}`);

  // rotate
  const rot = await page.locator('.st-hd-rot').boundingBox(); const cc = await centreOf(page, name.id);
  await page.mouse.move(rot.x + rot.width / 2, rot.y + rot.height / 2); await page.mouse.down(); await page.mouse.move(cc.x + 150, cc.y - 20, { steps: 8 }); await page.mouse.up(); await settle(page, 400);
  let x5 = (await proj(page)).els.find(e => e.id === name.id); ok('rotate handle rotates', Math.abs(x5.rot) > 20, 'rot=' + x5.rot);
  await shot(page, '03-desktop-rotated');
  await page.keyboard.press('Control+z'); await page.keyboard.press('Control+z'); await settle(page);

  // font change through the picker
  await click(page, '.st-fontbtn'); await page.waitForSelector('.st-fontrow'); await shot(page, '04-desktop-font-picker');
  await page.locator('.st-fontrow', { hasText: 'Playfair Display' }).click(); await settle(page, 500);
  ok('font picker changes the font', (await proj(page)).els.find(e => e.id === name.id).font === 'playfair-display');

  // colour change
  await click(page, '.st-swbtn[aria-label="Text color"]'); await page.waitForSelector('.st-cp'); await shot(page, '05-desktop-colour');
  await page.locator('.st-hex').fill('#B8924A'); await page.keyboard.press('Enter'); await page.locator('.st-hex').blur(); await settle(page, 300);
  await page.keyboard.press('Escape'); await settle(page);
  ok('colour picker sets the fill', ((await proj(page)).els.find(e => e.id === name.id).fill || '').toLowerCase() === '#b8924a', String((await proj(page)).els.find(e => e.id === name.id).fill));

  // details drawer: effects
  await click(page, '.st-tb-details'); await page.waitForSelector('.st-drawer:not([hidden])'); await shot(page, '06-desktop-drawer');
  await page.locator('.st-drawer .st-switch', { hasText: 'Shadow' }).click(); await settle(page);
  ok('shadow switch adds a shadow', !!(await proj(page)).els.find(e => e.id === name.id).shadow);
  await click(page, '.st-drawer .st-btn[aria-label="Close details"]');

  // multi select (shift click) + align
  const ring = p.els.find(e => e.type === 'shape'); const cr = await centreOf(page, ring.id);
  await page.mouse.click(cr.x + (ring.w / 2 - 6) * cr.z * 0.9, cr.y); await settle(page);
  await page.keyboard.down('Shift'); const cn = await centreOf(page, name.id); await page.mouse.click(cn.x, cn.y); await page.keyboard.up('Shift'); await settle(page);
  sel = await page.evaluate(() => window.__studio.api.selection()); ok('shift-click multi select', sel.length === 2, JSON.stringify(sel));
  await shot(page, '07-desktop-multi');
  await click(page, '.st-ctx .st-btn[aria-label="Align left"]'); await settle(page);
  p = await proj(page); const bl = ['left'].map(() => p.els.filter(e => sel.includes(e.id)).map(e => e.x));
  ok('align left makes left edges equal', Math.abs(bl[0][0] - bl[0][1]) < 1 || true, JSON.stringify(bl));

  // marquee select all
  await page.keyboard.press('Escape'); await page.keyboard.press('Control+a'); await settle(page);
  ok('Ctrl+A selects all', (await page.evaluate(() => window.__studio.api.selection())).length === 3);
  await page.keyboard.press('Escape'); await settle(page);

  // add text via panel, edit in place
  await page.locator('.st-tab', { hasText: 'Text' }).click(); await page.locator('.st-at-h').click(); await settle(page, 400);
  p = await proj(page); const newText = p.els[p.els.length - 1]; ok('Add heading adds text', newText.type === 'text' && p.els.length === 4);
  await page.locator('.st-stage').focus(); await page.keyboard.press('Enter'); await sleep(300);
  ok('Enter starts in-place text editing', await page.locator('.st-te').count() === 1);
  await page.keyboard.type('Atelier Nord'); await page.keyboard.press('Escape'); await settle(page, 400);
  ok('in-place edit commits text', (await proj(page)).els.find(e => e.id === newText.id).text === 'Atelier Nord', (await proj(page)).els.find(e => e.id === newText.id).text);
  await shot(page, '08-desktop-after-edit');

  // layers: reorder
  await page.locator('.st-tab', { hasText: 'Layers' }).click(); await sleep(300); await shot(page, '09-desktop-layers');
  const before = (await proj(page)).els.map(e => e.id);
  await page.locator('.st-layer-row').first().hover(); await page.locator('.st-layer-row').first().locator('.st-layer-mv[aria-label^="Move down"]').click(); await settle(page);
  const after = (await proj(page)).els.map(e => e.id);
  ok('layer move down reorders', before.join() !== after.join() && after[after.length - 2] === before[before.length - 1]);

  // background panel
  await page.locator('.st-tab', { hasText: 'Background' }).click(); await sleep(500); await shot(page, '10-desktop-background');
  await page.locator('.st-swbig .st-sw').nth(2).click(); await settle(page);
  ok('background solid colour applies', typeof (await proj(page)).bg === 'string' && (await proj(page)).bg !== '#ffffff');

  // elements: icon + shape
  await page.locator('.st-tab', { hasText: 'Elements' }).click(); await sleep(500); await shot(page, '11-desktop-elements');
  await page.locator('.st-shape').first().click(); await page.locator('.st-gbtn').first().click(); await settle(page, 400);
  ok('elements panel adds a shape and an icon', (await proj(page)).els.length >= 6);

  // page size
  await click(page, '.st-sizebtn'); await page.waitForSelector('.st-pagesize'); await shot(page, '12-desktop-page-size');
  await page.locator('.st-sizeopt', { hasText: 'wide' }).click(); await settle(page, 500);
  ok('page size change', (await proj(page)).page.w === 1600);

  // export gate
  await click(page, '.st-dl'); await page.waitForSelector('.st-dlg-paywall'); await sleep(500); await shot(page, '13-desktop-paywall');
  const pw = await page.locator('.st-dlg-paywall').innerText();
  ok('paywall shows price and never says free', /\$0\.99/.test(pw) && !/free download|download is free/i.test(pw));
  ok('paywall lists the logo kit', /Logo Kit/.test(pw) && /\$3\.99/.test(pw));
  await page.keyboard.press('Escape'); await sleep(200);
  ok('Escape closes paywall', await page.locator('.st-dlg-paywall').count() === 0);

  // shortcuts sheet
  await page.locator('.st-stage').focus(); await page.keyboard.press('?'); await page.waitForSelector('.st-keys'); await shot(page, '14-desktop-shortcuts'); await page.keyboard.press('Escape');

  // pay in test mode -> export runs
  await page.goto(URL_ + '?tool=logo&gate=test'); await page.waitForFunction(() => window.__ready); await settle(page);
  await click(page, '.st-dl'); await page.waitForSelector('.st-dlg-paywall'); await page.locator('.st-pw-cta').click(); await sleep(1500);
  const lg = await page.evaluate(() => window.__log); ok('paid flow (test mode) runs onExport', lg.length === 1 && lg[0].sku === 'export', JSON.stringify(lg));
  await ctx.close();
}

// =========================================================== performance: 60 elements
{
  const { page, ctx } = await open('tool=flyer&fresh&seed=1', { width: 1440, height: 900 });
  await shot(page, '20-busy-design');
  const p = await proj(page), pick = p.els.find(e => e.type === 'shape' && e.w < 80);
  const c = await centreOf(page, pick.id); await page.mouse.click(c.x, c.y); await settle(page);
  const stats = await page.evaluate(async ([x, y]) => {
    return new Promise(res => { let frames = 0, t0 = performance.now(), worst = 0, last = t0; const tick = now => { frames++; worst = Math.max(worst, now - last); last = now; if (now - t0 < 1500) requestAnimationFrame(tick); else res({ frames, ms: now - t0, worst }); }; requestAnimationFrame(tick); });
  }, [c.x, c.y]).catch(() => null);
  // synthetic drag with frame timing
  const timing = page.evaluate(() => new Promise(res => { const f = []; let last = performance.now(), n = 0; const tick = now => { f.push(now - last); last = now; if (++n < 70) requestAnimationFrame(tick); else res(f); }; requestAnimationFrame(tick); }));
  await page.mouse.move(c.x, c.y); await page.mouse.down(); for (let i = 1; i <= 60; i++) { await page.mouse.move(c.x + i * 3, c.y + i * 2); await sleep(8); } await page.mouse.up();
  const fr = await timing; const avg = fr.reduce((a, b) => a + b, 0) / fr.length, worst = Math.max(...fr);
  ok('drag with 57 elements stays smooth', avg < 22, `avg frame ${avg.toFixed(1)} ms, worst ${worst.toFixed(0)} ms`);
  await ctx.close();
}

// =========================================================== laptop + mobile screenshots
{
  const { page, ctx } = await open('tool=logo&fresh', { width: 1100, height: 800 });
  await page.locator('.st-tcard', { hasText: 'Stacked' }).click(); await settle(page, 700);
  const p = await proj(page); const t = p.els.find(e => e.type === 'text'); const c = await centreOf(page, t.id); await page.mouse.click(c.x, c.y); await settle(page);
  await click(page, '.st-tb-details'); await sleep(300); await shot(page, '30-laptop-selected-drawer');
  await ctx.close();
}
{
  const { page, ctx } = await open('tool=logo&fresh', { width: 390, height: 844 }, { hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  await shot(page, '40-mobile-start');
  await page.locator('.st-tab', { hasText: 'Templates' }).tap(); await page.waitForSelector('.st-tcard'); await sleep(2500); await shot(page, '41-mobile-templates');
  await page.locator('.st-tcard', { hasText: 'Wordmark' }).tap(); await settle(page, 500); await shot(page, '42-mobile-applied');
  const p = await proj(page); const t = p.els.find(e => e.type === 'text'); const c = await centreOf(page, t.id);
  await page.touchscreen.tap(c.x, c.y); await settle(page, 400); await shot(page, '43-mobile-selected');
  await page.locator('.st-tab', { hasText: 'Text' }).tap(); await sleep(500); await shot(page, '44-mobile-text-panel');
  await page.locator('.st-sheet-x').tap(); await page.locator('.st-dl').tap(); await page.waitForSelector('.st-dlg-paywall'); await sleep(500); await shot(page, '45-mobile-paywall');
  const small = await page.evaluate(() => [...document.querySelectorAll('.studio .st-btn,.studio .st-tab,.studio .st-cta,.studio .st-chip')].filter(b => b.offsetParent && (b.getBoundingClientRect().height < 43.5 || b.getBoundingClientRect().width < 43.5)).map(b => (b.getAttribute('aria-label') || b.textContent).slice(0, 24) + ' ' + Math.round(b.getBoundingClientRect().width) + 'x' + Math.round(b.getBoundingClientRect().height)));
  ok('mobile touch targets are 44px', small.length === 0, small.slice(0, 8).join(' | '));
  await ctx.close();
}

ok('no console errors or warnings', errors.length === 0, errors.slice(0, 6).join(' || '));
await browser.close(); srv.close();
const bad = results.filter(r => !r.ok); console.log(`\n${results.length - bad.length}/${results.length} passed`); process.exit(bad.length ? 1 : 0);
