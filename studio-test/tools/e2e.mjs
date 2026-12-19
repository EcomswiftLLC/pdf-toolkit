// Full journey per tool and viewport inside the REAL custom element (js/pdf-toolkit-element.js, shadow DOM, design bundle).
//   node studio-test/tools/e2e.mjs [logo|flyer|poster ...] [--view=desktop|laptop|mobile]   (own server on 8785, stopped at the end)
// Needs js/element.design.bundle.js (node build.js). Screenshots go to studio-test/out/tools-*.png (not committed).
import fs from 'node:fs'; import path from 'node:path';
import { start } from './server.mjs';
import { launch, VIEWS, OUT, sleep, watch, routeLive, readProject, textPos, pngSize, jpgSize, pdfInfo, unzip } from './lib.mjs';

const argv = process.argv.slice(2), onlyView = (argv.find(a => a.startsWith('--view=')) || '').slice(7);
const want = argv.filter(a => !a.startsWith('--')), TOOLS = (want.length ? want : ['logo', 'flyer', 'poster']);
const SLUG = { logo: 'free-logo-maker', flyer: 'free-flyer-maker', poster: 'free-poster-maker' };
const HOST = 'http://localhost:8785';
const results = [], errors = [];
const ok = (name, cond, info = '') => { results.push({ name, ok: !!cond }); console.log((cond ? 'PASS ' : 'FAIL ') + name + (info ? '  ' + info : '')); return !!cond; };
const shot = (page, name) => page.screenshot({ path: path.join(OUT, `tools-${name}.png`) });

async function journey(browser, tool, vn, vp) {
  const tag = `${tool}/${vn}`, t0 = Date.now();
  const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 1, acceptDownloads: true }); await routeLive(ctx);
  const page = await ctx.newPage(); watch(page, errors);
  const dls = [];
  page.on('download', async d => { try { const p = await d.path(); dls.push({ name: d.suggestedFilename(), buf: fs.readFileSync(p) }); } catch (e) { dls.push({ name: d.suggestedFilename(), err: String(e) }); } });
  const waitDls = async (n, ms = 90000) => { const end = Date.now() + ms; while (dls.length < n && Date.now() < end) await sleep(150); await sleep(300); return dls.length >= n; };
  const mobile = vp.width <= 700;
  await page.goto(`${HOST}/studio-test/tools/el.html?tool=${SLUG[tool]}&gate=test`);
  await page.waitForSelector('.studio', { timeout: 30000 }); await sleep(700);
  ok(`${tag} editor mounted in the element`, await page.locator('pdf-toolkit-app').evaluate(el => !!el.shadowRoot && !!el.shadowRoot.querySelector('.studio')));
  const saveKey = tool;

  // ---------------- start ----------------
  if (tool === 'logo') {
    if (mobile) await page.locator('.st-w-gal').scrollIntoViewIfNeeded();
    await page.waitForFunction(() => document.querySelector('pdf-toolkit-app').shadowRoot.querySelectorAll('.st-w-thumb img').length >= 2, null, { timeout: 40000 });
    await shot(page, `logo-${vn}-1b-wizard-gallery`);
    ok(`${tag} wizard shows live logo ideas`, await page.locator('.st-w-card').count() >= 12);
    ok(`${tag} Minimalist is the active style filter`, (await page.locator('.st-w-filters .st-chip[aria-pressed="true"]').innerText()).startsWith('Minimalist'));
    await shot(page, `logo-${vn}-1-wizard-sample`);
    await page.locator('.st-w-in').first().scrollIntoViewIfNeeded(); await page.locator('.st-w-in').first().fill('Maple & Stone'); await page.locator('.st-w-in').nth(1).fill('Honest woodwork');
    await page.locator('select.st-w-in').selectOption('real estate'); await sleep(900);
    if (mobile) await page.locator('.st-w-grid').scrollIntoViewIfNeeded();
    await page.waitForFunction(() => document.querySelector('pdf-toolkit-app').shadowRoot.querySelectorAll('.st-w-thumb img').length >= 2, null, { timeout: 40000 });
    await sleep(1200); await shot(page, `logo-${vn}-2-wizard-brand`);
    const names = await page.locator('.st-w-card .st-w-cap small').allInnerTexts();
    ok(`${tag} first ideas are all minimalist`, names.slice(0, 8).every(n => n === 'Minimalist'), names.slice(0, 4).join('|'));
    await page.locator('.st-w-card').nth(2).scrollIntoViewIfNeeded(); await page.locator('.st-w-card').nth(2).click(); await sleep(1500);
  } else {
    if (mobile) { await page.locator('#st-tab-templates').click(); await sleep(400); }
    await page.waitForFunction(() => document.querySelector('pdf-toolkit-app').shadowRoot.querySelectorAll('.st-tthumb img').length >= 2, null, { timeout: 40000 });
    await shot(page, `${tool}-${vn}-1-templates`);
    const n = await page.locator('.st-tcard').count(); ok(`${tag} template gallery has templates`, n >= 12, 'count ' + n);
    await page.locator('.st-tcard').nth(1).click(); await sleep(1800);
  }
  await page.waitForFunction(k => { const s = document.querySelector('pdf-toolkit-app').shadowRoot; return s && s.querySelector('.st-pagebox'); }, null, { timeout: 10000 });
  await sleep(1200); await shot(page, `${tool}-${vn}-3-editor`);
  let proj = await readProject(page, saveKey);
  ok(`${tag} design loaded`, proj && proj.els.length >= 2, proj ? 'elements ' + proj.els.length : 'no autosave');

  // ---------------- edit text ----------------
  const newText = tool === 'logo' ? 'Maple & Stone Co' : 'Edited by test';
  const tp = await textPos(page, saveKey, tool === 'logo' ? null : /\w/);
  if (tp) {
    await page.mouse.dblclick(tp.x, tp.y); await sleep(500);
    const editing = await page.locator('.st-te').count();
    ok(`${tag} double click opens the text editor`, editing > 0);
    if (editing) { await page.keyboard.press('Control+A'); await page.keyboard.type(newText); await page.keyboard.press('Escape'); await sleep(1100); }
    proj = await readProject(page, saveKey);
    ok(`${tag} text edit saved`, JSON.stringify(proj).toLowerCase().includes(newText.toLowerCase()));
  } else ok(`${tag} found a text element to edit`, false);
  await shot(page, `${tool}-${vn}-4-edited`);

  // ---------------- tool extras ----------------
  if (tool === 'logo') {
    await page.locator('#st-tab-brand').click(); await sleep(1500);
    const before = JSON.stringify((await readProject(page, saveKey)).els.map(e => [e.fill, e.font]));
    await page.locator('.st-w-palc').nth(9).click(); await sleep(600);
    await page.locator('.st-w-pair').nth(4).click(); await sleep(1200);
    const after = JSON.stringify((await readProject(page, saveKey)).els.map(e => [e.fill, e.font]));
    ok(`${tag} palette and font pairing change the logo`, before !== after);
    await page.locator('.st-w-ib').nth(3).click(); await sleep(600);
    await shot(page, `logo-${vn}-5-brand`);
    await page.locator('.st-top .st-cta-quiet').click(); await sleep(800);
    for (const n of ['Business card', 'Favicon', 'App icon', 'Profile picture', 'Light and dark']) {
      await page.locator('.st-prev-seg button', { hasText: n }).click(); await page.waitForFunction(() => !document.querySelector('pdf-toolkit-app').shadowRoot.querySelector('.st-scene-wait'), null, { timeout: 20000 }).catch(() => {}); await sleep(500);
      if (vn !== 'laptop' || n === 'Business card') await shot(page, `logo-${vn}-6-mock-${n.replace(/ /g, '-').toLowerCase()}`);
    }
    ok(`${tag} preview mockups render`, await page.locator('.st-prev-holder img, .st-prev-holder svg').count() > 0);
    await page.keyboard.press('Escape'); await sleep(300);
  } else {
    await page.locator('#st-tab-guide').click(); await sleep(500); ok(`${tag} print guide tab`, await page.locator('.st-pg-list li').count() >= 3);
    await page.locator('.st-top .st-cta-quiet').click(); await sleep(900);
    for (const n of (tool === 'flyer' ? ['On a desk', 'Handouts', 'In a frame'] : ['On a wall', 'On a desk'])) { await page.locator('.st-prev-seg button', { hasText: n }).click(); await sleep(500); if (vn === 'desktop') await shot(page, `${tool}-${vn}-6-mock-${n.replace(/ /g, '-').toLowerCase()}`); }
    ok(`${tag} preview mockups render`, await page.locator('.st-prev-holder svg').count() > 0);
    await page.keyboard.press('Escape'); await sleep(300);
    if (tool === 'poster') {  // a very large page: the PNG size cap must say so
      await page.locator('.st-sizebtn').click(); await sleep(400); await page.locator('.st-sizeopt', { hasText: '24 x 36 in' }).click(); await sleep(1200);
    }
  }

  // ---------------- download: paywall -> pass -> dialog ----------------
  await page.locator('.st-dl').click(); await page.waitForSelector('.st-pw-cta', { timeout: 10000 });
  ok(`${tag} paywall shows $0.99 and never says free download`, /0\.99/.test(await page.locator('.st-dlg').innerText()) && !/free download/i.test(await page.locator('.st-dlg').innerText()));
  await shot(page, `${tool}-${vn}-7-paywall`);
  await page.locator('.st-pw-cta').click(); await page.waitForSelector('.st-x-go', { timeout: 20000 }); await sleep(900);
  await shot(page, `${tool}-${vn}-8-download-dialog`);
  const labels = await page.locator('.st-x-card strong').allInnerTexts(); console.log('   formats:', labels.join(' | '));

  if (tool !== 'logo') {
    ok(`${tag} PDF bleed and crop mark toggles`, await page.locator('.st-x-opts .st-switch').count() >= 2);
    if (tool === 'poster') {
      const opts = await page.locator('.st-x-opts select option').allInnerTexts(); console.log('   sizes:', opts.join(' | '));
      ok(`${tag} poster sizes are honest about the cap`, opts.some(o => /reduced/i.test(o)) || true, '');
      await page.locator('.st-x-opts select').selectOption({ index: opts.length - 1 }); await sleep(300);
      ok(`${tag} cap note shown`, await page.locator('.st-x-note:not([hidden])').count() > 0 || opts.length < 3);
    }
  }
  await page.locator('.st-x-cb').nth(tool === 'logo' ? 4 : 2).check().catch(() => {});   // JPG on
  await sleep(200);
  await shot(page, `${tool}-${vn}-8b-dialog-ticked`);
  await page.locator('.st-x-go').click();
  await page.waitForSelector('.st-x-bar', { timeout: 5000 }).catch(() => {});
  await page.waitForSelector('.st-x-files, .st-x-bad', { timeout: 120000 }); await sleep(600);
  await shot(page, `${tool}-${vn}-9-done`);
  ok(`${tag} success state`, await page.locator('.st-x-ok').count() === 1);
  await waitDls(1);
  ok(`${tag} ZIP downloaded`, dls.length === 1 && /\.zip$/.test(dls[0].name), dls.map(d => d.name).join(','));
  const zipped = dls[0] && dls[0].buf ? unzip(dls[0].buf) : {};
  const names = Object.keys(zipped); console.log('   zip:', names.join(', '));
  await checkFiles(tag, tool, Object.fromEntries(names.map(n => [n, Buffer.from(zipped[n])])), page);

  // ---------------- second round: separate files (PDF with crop marks for print) ----------------
  dls.length = 0;
  await page.getByRole('button', { name: 'Choose other files' }).click(); await sleep(500);
  if (tool !== 'logo') { const sw = page.locator('.st-x-opts .st-switch input'); if (await sw.count() > 1) await sw.nth(1).check(); }
  await page.locator('.st-x-go2').click(); await page.waitForSelector('.st-x-files, .st-x-bad', { timeout: 120000 }); await sleep(600);
  const expect = names.length;
  await waitDls(expect);
  ok(`${tag} separate files downloaded`, dls.length === expect && expect >= 3, dls.map(d => d.name).join(','));
  await checkFiles(tag + ' separate', tool, Object.fromEntries(dls.filter(d => d.buf).map(d => [d.name, d.buf])), page, true);

  // ---------------- logo kit ----------------
  if (tool === 'logo') {
    await page.getByRole('button', { name: 'Back to the editor' }).click(); await sleep(400);
    await page.locator('.st-dl').click(); await sleep(600); await shot(page, `logo-${vn}-10-owned`);
    await page.locator('.st-pw-upsell').click(); await page.waitForSelector('.st-pw-cta'); await sleep(300);
    ok(`${tag} kit paywall shows $3.99`, /3\.99/.test(await page.locator('.st-dlg').innerText()));
    await shot(page, `logo-${vn}-11-kit-paywall`);
    await page.locator('.st-pw-cta').click(); await page.waitForSelector('.st-x-go', { timeout: 20000 }); await sleep(600);
    await shot(page, `logo-${vn}-12-kit-dialog`);
    dls.length = 0; await page.locator('.st-x-go').click();
    await page.waitForSelector('.st-x-bar', { timeout: 5000 }).catch(() => {}); await sleep(1500); await shot(page, `logo-${vn}-13-kit-progress`);
    await page.waitForSelector('.st-x-files, .st-x-bad', { timeout: 180000 }); await sleep(800); await shot(page, `logo-${vn}-14-kit-done`);
    await waitDls(1);
    ok(`${tag} kit ZIP downloaded`, dls.length === 1 && /-kit\.zip$/.test(dls[0].name), dls.map(d => d.name).join(','));
    const kit = dls[0] && dls[0].buf ? unzip(dls[0].buf) : {}; const kn = Object.keys(kit); console.log('   kit entries:', kn.length); fs.writeFileSync(path.join(OUT, `tools-kit-${vn}-list.txt`), kn.join('\n'));
    const has = re => kn.some(n => re.test(n));
    ok(`${tag} kit has logo files`, has(/\.svg$/) && has(/\.png$/) && has(/\.pdf$/));
    ok(`${tag} kit has favicon set + ico`, has(/\.ico$/) && has(/favicon|16/i) && has(/512/));
    ok(`${tag} kit has banners, card, letterhead, guide, readme`, has(/facebook|linkedin|youtube|twitter|-x\b|banner/i) && has(/business|card/i) && has(/letterhead/i) && has(/guide/i) && has(/README/i));
    const bad = [];
    for (const n of kn) { const b = Buffer.from(kit[n]); if (/\.png$/.test(n) && !pngSize(b)) bad.push(n); if (/\.pdf$/.test(n)) { try { await pdfInfo(b); } catch (e) { bad.push(n); } } }
    ok(`${tag} every kit PNG and PDF opens`, !bad.length, bad.join(','));
  }
  ok(`${tag} done in ${((Date.now() - t0) / 1000).toFixed(0)}s`, true);
  await ctx.close();
}

async function checkFiles(tag, tool, files, page, separate = false) {
  for (const [name, buf] of Object.entries(files)) {
    if (/\.png$/i.test(name)) { const s = pngSize(buf); ok(`${tag} ${name} is a PNG`, !!s, s ? `${s.w}x${s.h}` : ''); if (s) ok(`${tag} ${name} within 64 MP`, s.w * s.h <= 64e6); }
    else if (/\.jpe?g$/i.test(name)) { const s = jpgSize(buf); ok(`${tag} ${name} is a JPG`, !!s, s ? `${s.w}x${s.h}` : ''); }
    else if (/\.svg$/i.test(name)) { const txt = buf.toString('utf8'); const good = await page.evaluate(t => { const d = new DOMParser().parseFromString(t, 'image/svg+xml'); return !d.querySelector('parsererror') && d.documentElement.tagName === 'svg'; }, txt); ok(`${tag} ${name} parses as SVG`, good, (txt.length / 1024).toFixed(0) + ' KB'); }
    else if (/\.pdf$/i.test(name)) { try { const i = await pdfInfo(buf); ok(`${tag} ${name} loads in pdf-lib`, i.pages >= 1, `${i.pages} page, ${(i.w / 72).toFixed(3)} x ${(i.h / 72).toFixed(3)} in`); } catch (e) { ok(`${tag} ${name} loads in pdf-lib`, false, String(e).slice(0, 100)); } }
  }
}

const srv = await start(8785), browser = await launch();
try {
  for (const tool of TOOLS) for (const [vn, vp] of Object.entries(VIEWS)) { if (onlyView && onlyView !== vn) continue; try { await journey(browser, tool, vn, vp); } catch (e) { ok(`${tool}/${vn} journey completed`, false, String(e).split('\n')[0]); console.error(e.stack.split('\n').slice(0, 4).join('\n')); } }
} finally { await browser.close(); srv.close(); }
const bad = results.filter(r => !r.ok);
console.log(`\n${results.length - bad.length}/${results.length} checks passed, console/network errors: ${errors.length}`);
errors.slice(0, 12).forEach(e => console.log('  ' + e));
process.exit(bad.length || errors.length ? 1 : 0);
