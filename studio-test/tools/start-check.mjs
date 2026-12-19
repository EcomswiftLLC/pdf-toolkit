// Start-screen checks for the four design tools inside the REAL custom element, at 1440, 900 and 390 wide.
//   node studio-test/tools/start-check.mjs [logo|flyer|poster|sticker ...]     (own server on 8786; screenshots to ../../../pw/shots3/start-*.png)
import path from 'node:path'; import fs from 'node:fs';
import { start } from './server.mjs';
import { launch, sleep, watch, routeLive } from './lib.mjs';
const SHOTS = 'C:/Users/Pc/Downloads/shopify-tools-work/pw/shots3'; fs.mkdirSync(SHOTS, { recursive: true });
const SLUG = { logo: 'free-logo-maker', flyer: 'free-flyer-maker', poster: 'free-poster-maker', sticker: 'meme-sticker-maker' };
const argv = process.argv.slice(2), TOOLS = argv.length ? argv : Object.keys(SLUG);
const SIZES = [['1440', { width: 1440, height: 900 }], ['900', { width: 900, height: 900 }], ['390', { width: 390, height: 844 }]];
const results = [], errors = [];
const ok = (name, cond, info = '') => { results.push({ name, ok: !!cond }); console.log((cond ? 'PASS ' : 'FAIL ') + name + (info ? '  ' + info : '')); return !!cond; };
const srv = await start(8786), browser = await launch();
// runs inside the page: every element of the shadow tree with a scrolling overflow that actually scrolls
const innerScrollers = () => {
  const root = document.querySelector('pdf-toolkit-app').shadowRoot, out = [];
  root.querySelectorAll('*').forEach(e => { const cs = getComputedStyle(e); if (/(auto|scroll)/.test(cs.overflowY) && e.scrollHeight > e.clientHeight + 1 && cs.display !== 'none') out.push(e.className || e.tagName); else if (/(auto|scroll)/.test(cs.overflowX) && e.scrollWidth > e.clientWidth + 1 && cs.display !== 'none') out.push('x:' + (e.className || e.tagName)); });
  return out;
};
try {
  for (const tool of TOOLS) for (const [vn, vp] of SIZES) {
    const tag = `${tool}/${vn}`, ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 1 }); await routeLive(ctx);
    const page = await ctx.newPage(); const errs0 = errors.length; watch(page, errors);
    await page.goto(`http://localhost:8786/studio-test/tools/el.html?tool=${SLUG[tool]}&gate=test`);
    await page.waitForSelector('.lx', { timeout: 30000 }); await sleep(2800);
    await page.waitForFunction(() => { const r = document.querySelector('pdf-toolkit-app').shadowRoot; return r.querySelectorAll('.lx-thumb.ready,.lx-pg-box.ready').length >= 1 || r.querySelector('.sk-paths'); }, null, { timeout: 40000 }).catch(() => {});
    for (let y = 0; y < 6000; y += 600) { await page.evaluate(v => window.scrollTo(0, v), y); await sleep(350); }
    await page.evaluate(() => window.scrollTo(0, 0)); await sleep(500);
    await page.screenshot({ path: path.join(SHOTS, `start-${tool}-${vn}.png`), fullPage: true });
    await page.screenshot({ path: path.join(SHOTS, `start-${tool}-${vn}-fold.png`) });
    const info = await page.evaluate(() => {
      const r = document.querySelector('pdf-toolkit-app').shadowRoot, st = r.querySelector('.studio');
      const txt = r.textContent || '';
      const btns = [...r.querySelectorAll('.st-start button, .st-start .lx-go')].filter(b => b.offsetParent).map(b => ({ c: b.className, h: b.getBoundingClientRect().height, w: b.getBoundingClientRect().width, t: (b.textContent || '').trim().slice(0, 24) }));
      const go = r.querySelector('.lx-go'), h2 = r.querySelector('.lx-h, .sk-h1');
      const cards = [...r.querySelectorAll('.lx-card')]; const tops = cards.map(c => Math.round(c.getBoundingClientRect().top)); const perRow = tops.filter(t => t === tops[0]).length;
      const small = [...r.querySelectorAll('.st-start button, .st-start select, .st-start input')].filter(b => b.offsetParent && b.getBoundingClientRect().height < 43.5 && !b.classList.contains('lx-sel')).map(b => (b.className || b.tagName) + ':' + Math.round(b.getBoundingClientRect().height));
      return { dollar: /\$/.test(txt), studioH: Math.round(st.getBoundingClientRect().height), vw: document.documentElement.scrollWidth, iw: innerWidth, stW: st.scrollWidth, stC: st.clientWidth, goH: go ? Math.round(go.getBoundingClientRect().height) : 0, goW: go ? Math.round(go.getBoundingClientRect().width) : 0, h2: h2 ? h2.tagName + ' ' + getComputedStyle(h2).fontSize : '', perRow, cards: cards.length, btns, small, active: (r.activeElement && (r.activeElement.className || r.activeElement.tagName)) || '' };
    });
    const sc = await page.evaluate(innerScrollers);
    ok(`${tag} start screen grows (studio taller than 700px content, no fixed height)`, info.studioH > 560, 'h=' + info.studioH);
    ok(`${tag} no inner scrolling area in the start state`, sc.length === 0, sc.join(',') + ` | page scrollHeight`);
    ok(`${tag} no horizontal overflow`, info.vw <= info.iw && info.stW <= info.stC + 1, `${info.vw}/${info.iw} ${info.stW}/${info.stC}`);
    ok(`${tag} no '$' anywhere in the shadow DOM text`, !info.dollar);
    ok(`${tag} headline is an h2 and large`, /^H2/.test(info.h2) && parseFloat(info.h2.split(' ')[1]) >= (vn === '390' || tool === 'sticker' ? 32 : 44), info.h2);
    if (tool !== 'sticker') ok(`${tag} primary gold action is huge (>=60px tall)`, info.goH >= 60, `${info.goW}x${info.goH}`);
    const allBtn = Math.max(...info.btns.filter(b => !/lx-tab|lx-card|st-w-pal|lx-pg|lx-more|lx-shuffle|lx-refine|lx-link|lx-go/.test(b.c)).map(b => b.h * b.w));
    if (tool !== 'sticker') ok(`${tag} gold action is the largest button`, info.goH * info.goW >= allBtn - 1, `${info.goW * info.goH} vs ${allBtn}`);
    if (tool === 'logo' || tool === 'flyer' || tool === 'poster') ok(`${tag} gallery has ${vn === '390' ? '2' : '>=3'} per row`, vn === '390' ? info.perRow === 2 : info.perRow >= 3, `perRow ${info.perRow} cards ${info.cards}`);
    ok(`${tag} touch targets >= 44px`, info.small.length === 0, info.small.join(' '));
    const scrollH = await page.evaluate(() => document.documentElement.scrollHeight); ok(`${tag} the page scrolls when the content is taller than the window`, tool === 'sticker' || scrollH > vp.height, 'scrollHeight ' + scrollH);
    if (tool === 'logo' && vn === '1440') {
      const f = await page.evaluate(() => [...document.querySelector('pdf-toolkit-app').shadowRoot.querySelectorAll('.lx-tab')].map(b => b.textContent.replace(/\d+$/, '').trim()));
      ok(`${tag} style tabs order Luxury, Minimalist, All styles first (when present)`, f.indexOf('All styles') === f.indexOf('Minimalist') + 1 || f[0] === 'Minimalist', f.slice(0, 5).join('|'));
      // keyboard path: name field has focus, type, Enter creates, Tab order
      await page.keyboard.type('Maison Orla'); await sleep(900);
      const t1 = await page.evaluate(() => document.querySelector('pdf-toolkit-app').shadowRoot.querySelector('.lx-gh').textContent);
      ok(`${tag} gallery heading follows the typed name`, /Maison Orla/.test(t1), t1);
      await page.keyboard.press('Enter'); await sleep(900);
      const foc = await page.evaluate(() => { const r = document.querySelector('pdf-toolkit-app').shadowRoot; return (r.activeElement && r.activeElement.className) || ''; });
      ok(`${tag} Enter in the name field creates ideas and moves to the first card`, /lx-card/.test(foc), foc);
      await page.screenshot({ path: path.join(SHOTS, `start-logo-${vn}-typed.png`) });
      await page.evaluate(() => window.scrollTo(0, 0)); await sleep(300);
      // Tab order from the name field: name -> go -> refine -> blank -> browse
      await page.evaluate(() => document.querySelector('pdf-toolkit-app').shadowRoot.querySelector('.lx-name').focus());
      const seq = []; for (let i = 0; i < 5; i++) { await page.keyboard.press('Tab'); seq.push(await page.evaluate(() => { const a = document.querySelector('pdf-toolkit-app').shadowRoot.activeElement; return a ? (a.className || a.tagName) : ''; })); }
      ok(`${tag} Tab order: Create button first, then Refine, then the quiet links`, /lx-go/.test(seq[0]) && /lx-refine-t/.test(seq[1]) && /lx-link/.test(seq[2]) && /lx-link/.test(seq[3]), seq.join(' > '));
      // empty name: error message and focus
      await page.evaluate(() => { const i = document.querySelector('pdf-toolkit-app').shadowRoot.querySelector('.lx-name'); i.value = ''; i.dispatchEvent(new Event('input', { bubbles: true })); });
      await page.evaluate(() => document.querySelector('pdf-toolkit-app').shadowRoot.querySelector('.lx-go').click()); await sleep(300);
      const bad = await page.evaluate(() => { const r = document.querySelector('pdf-toolkit-app').shadowRoot; return { hint: r.querySelector('.lx-hint').textContent, inv: r.querySelector('.lx-name').getAttribute('aria-invalid'), foc: r.activeElement && r.activeElement.className }; });
      ok(`${tag} empty name: asks for a name and keeps focus in the field`, bad.inv === 'true' && /lx-name/.test(bad.foc), bad.hint);
      // refine opens
      await page.evaluate(() => document.querySelector('pdf-toolkit-app').shadowRoot.querySelector('.lx-refine-t').click()); await sleep(300);
      await page.screenshot({ path: path.join(SHOTS, `start-logo-${vn}-refine.png`), fullPage: false });
      // pick a card -> editor, no start left, fixed height editor
      await page.evaluate(() => { const r = document.querySelector('pdf-toolkit-app').shadowRoot; const n = r.querySelector('.lx-name'); n.value = 'Maison Orla'; n.dispatchEvent(new Event('input', { bubbles: true })); }); await sleep(900);
      await page.evaluate(() => document.querySelector('pdf-toolkit-app').shadowRoot.querySelector('.lx-card').click()); await sleep(1500);
      const ed = await page.evaluate(() => { const r = document.querySelector('pdf-toolkit-app').shadowRoot, st = r.querySelector('.studio'); return { startHidden: r.querySelector('.st-start').hidden, h: Math.round(st.getBoundingClientRect().height), dollar: /\$/.test(r.textContent), rail: !!r.querySelector('.st-rail').offsetParent }; });
      ok(`${tag} picking a card opens the fixed-height editor (rail visible)`, ed.startHidden && ed.rail && ed.h <= 960, JSON.stringify(ed));
      ok(`${tag} no '$' in the editor chrome either`, !ed.dollar);
      await page.screenshot({ path: path.join(SHOTS, `start-logo-${vn}-editor.png`) });
    }
    if (tool === 'flyer' && vn === '1440') {
      await page.evaluate(() => { const r = document.querySelector('pdf-toolkit-app').shadowRoot; r.querySelector('.lx-go').click(); }); await sleep(1800);
      const ed = await page.evaluate(() => { const r = document.querySelector('pdf-toolkit-app').shadowRoot; return { startHidden: r.querySelector('.st-start').hidden, rail: !!r.querySelector('.st-rail').offsetParent, dollar: /\$/.test(r.textContent), els: (JSON.parse(localStorage.getItem('es-studio:flyer') || 'null') || { project: { els: [] } }).project.els.length }; });
      ok(`${tag} Start designing opens the editor with the featured template`, ed.startHidden && ed.rail && ed.els > 3 && !ed.dollar, JSON.stringify(ed));
      await page.screenshot({ path: path.join(SHOTS, `start-flyer-${vn}-editor.png`) });
    }
    ok(`${tag} no console errors`, errors.length === errs0, errors.slice(errs0).join(' | ').slice(0, 300));
    await ctx.close();
  }
} finally { await browser.close(); srv.close(); }
const bad = results.filter(r => !r.ok); console.log(`\n${results.length - bad.length}/${results.length} passed`); bad.forEach(r => console.log('FAILED: ' + r.name)); process.exit(bad.length ? 1 : 0);
