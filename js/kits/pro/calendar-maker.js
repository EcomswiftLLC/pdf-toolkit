// Calendar maker: photo wall calendars, desk calendars, a year on one page and weekly planners. Everything runs in this browser.
import { h, icon, announce, field, textarea, select, seg, check, range, store, exporter, userError, fileDrop, canvasOf, parseCSV, readText, fileSafe } from './lib.js';
import { registerIcons, sniff } from '../../core.js';
import { idbDel, idbGet, idbSet } from './profit-report-generator-idb.js';
import { btn, color, history, iconBtn, tabs, toBlob, watchMini, withDpi } from './collage-maker-shared.js';
import { loadFaces, needsFallback, FALLBACK } from './business-card-maker-type.js';
import { COUNTRIES, HOLIDAY_FROM, day, daysIn, fromIso, holidays, icsOf, iso, monthsFrom, moons, parts, readRows, spread } from './calendar-maker-dates.js';
import { BLEED, CPU, coverRect, packZip, paint, pdfBook, readable } from './calendar-maker-draw.js';
import { FONTS, LANGS, MONTHLY, PALETTES, WEEKLY, YEARLY, cover, period, weekStarts, wordsFor } from './calendar-maker-layouts.js';
import { artName, artwork } from './calendar-maker-sample.js';

registerIcons({ rotr90: '<path d="M20 4v5h-5"/><path d="M19.500 9A8 8 0 0 0 4 12"/><rect x="8" y="13" width="9" height="7" rx="1.500"/>', pencil: '<path d="M4 20h4L19 9a2.800 2.800 0 0 0-4-4L4 16z"/><path d="m13.500 6.500 4 4"/>' });
const KEYS = 'calendar-maker-files', TYPES = 'image/jpeg,image/png,image/webp,image/gif,image/bmp', MAXP = 13;
const KINDS = [{ v: 'wall', t: 'Wall' }, { v: 'desk', t: 'Desk' }, { v: 'year', t: 'Year page' }, { v: 'week', t: 'Weekly' }];
const PAPER = { letter: [612, 792, 'US Letter, 8.5 × 11 in'], a4: [595.276, 841.89, 'A4, 210 × 297 mm'], tabloid: [792, 1224, 'Tabloid, 11 × 17 in'], a3: [841.89, 1190.551, 'A3, 297 × 420 mm'] };
const HALF = { letter: [396, 612, 'Half Letter, 5.5 × 8.5 in'], a4: [419.528, 595.276, 'A5, 148 × 210 mm'] };
const COLORS = [['#c2334d', 'Red'], ['#b95f00', 'Orange'], ['#2f7d4f', 'Green'], ['#1f6f8b', 'Teal'], ['#4558b8', 'Blue'], ['#7a3f9a', 'Purple']];
const EN = Array.from({ length: 12 }, (_, i) => new Intl.DateTimeFormat('en', { month: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(2023, i, 5))));
const nextYear = () => { const t = new Date(); return t.getFullYear() + (t.getMonth() > 8 ? 1 : 0); };
const home = () => { const r = (/-([A-Z]{2})\b/.exec(navigator.language || '') || [])[1]; return { GB: ['uk', true, 'a4'], AU: ['au', true, 'a4'], CA: ['ca', false, 'letter'] }[r] || ['us', false, 'letter']; };
const BLANK = () => { const [country, monday, size] = home(); return { kind: 'wall', year: nextYear(), start: 1, layout: 'classic', ylayout: 'blocks', wlayout: 'wrows', cover: true, size, land: false, bind: 'none', bleed: false, outside: true, monday, iso: false, moon: false, key: true, lang: 'en', country, events: [], title: '', name: '', logo: '', pal: 'harbor', accent: '', font: 'spartan', people: 'Everyone, Alex, Sam, Robin', photos: [], coverId: '', coverFit: { z: 1, px: 0, py: 0 }, png: true, pngWeek: false, sheets: true, ics: true, tab: 'layout', page: 0 }; };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), short = n => (n.length < 29 ? n : n.slice(0, 17) + '…' + n.slice(-9)), uid = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 7), rest = () => new Promise(r => setTimeout(r));

export function mountCalendar(container, { slug, gate }) {
  let s = store.load(slug, BLANK()), raf = 0, ready = false, fontFail = false, loading = false, busy = false, P = null, C = null, logoIm = null, addMsg = [], bad = [];
  if (!Array.isArray(s.photos) || !Array.isArray(s.events)) s = BLANK();
  const pics = new Map(), arts = new Map(); // photo id -> { small, blob, turned }

  // ---- what is being made
  const deskSize = () => (HALF[s.size] ? s.size : s.size === 'a3' ? 'a4' : 'letter');
  const sizeOf = () => { const [a, b, t] = s.kind === 'desk' ? HALF[deskSize()] : PAPER[s.size]; return { W: s.land ? b : a, H: s.land ? a : b, t }; };
  const months = () => monthsFrom(Number(s.year), Number(s.start)), designs = () => (s.kind === 'year' ? YEARLY : s.kind === 'week' ? WEEKLY : MONTHLY), dkey = () => (s.kind === 'year' ? 'ylayout' : s.kind === 'week' ? 'wlayout' : 'layout'), design = () => designs().find(d => d.id === s[dkey()]) || designs()[0];
  const palette = () => { const p = PALETTES.find(q => q.id === s.pal) || PALETTES[0]; if (!s.accent) return p; const m = (a, b, t) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join(''); return { ...p, accent: s.accent, soft: m(s.accent, p.paper, 0.88) }; };
  const face = () => FONTS.find(f => f.id === s.font) || FONTS[0];
  const pageNames = () => { const w = months(); if (s.kind === 'year') return [`Year ${period(w)}`]; if (s.kind === 'week') return weekStarts(w, s.monday).map((n, i) => { const a = parts(n), b = parts(n + 6); return `Week ${i + 1}: ${EN[a.m - 1].slice(0, 3)} ${a.d} to ${EN[b.m - 1].slice(0, 3)} ${b.d}`; }); return [...(s.cover ? ['Cover'] : []), ...w.map(m => `${EN[m.m - 1]} ${m.y}`)]; };
  const slotOf = page => (s.kind === 'year' ? 12 : s.cover && page === 0 ? 12 : page - (s.cover ? 1 : 0));
  const coverPhoto = () => s.photos.find(p => p.id === s.coverId) || s.photos[12] || s.photos[0] || null, photoAt = i => (i === 12 ? coverPhoto() : s.photos[i]) || null;
  const artAt = i => (i === 12 ? 8 : (months()[i].m - 1 + (s.country === 'au' ? 6 : 0)) % 12);
  function context(st = s) {
    const mo = months(), a = day(mo[0].y, mo[0].m, 1) - 7, z = mo[11], b = day(z.y, z.m, daysIn(z.y, z.m)) + 7, items = new Map(), put = (n, e) => { if (!items.has(n)) items.set(n, []); items.get(n).push(e); };
    if (s.country !== 'none') for (let y = parts(a).y; y <= parts(b).y; y++) for (const q of holidays(s.country, y)) put(q.n, { t: q.t, hol: true, c: palette().accent, e: q });
    for (const q of spread(s.events, a, b)) put(q.n, { t: q.e.t.trim(), c: q.e.c || COLORS[0][0], hol: false, e: q.e });
    const { W, H } = sizeOf(); return { W, H, s: st, pal: palette(), F: face(), w: wordsFor(s.lang), items, moon: s.moon ? moons(a, b) : null, months: mo, logo: logoIm ? { w: logoIm.width, h: logoIm.height } : null, photoKey: i => { const p = photoAt(i); return p ? 'p:' + p.id : 'a:' + artAt(i); }, photoFit: i => { const p = photoAt(i); return p ? (i === 12 ? { ...s.coverFit, q: p.q } : p) : { art: artAt(i) }; } };
  }
  function drawPage(c, i, d = design()) { if (s.kind === 'year') return d.f(c); if (s.kind === 'week') return d.f(c, weekStarts(c.months, s.monday)[i]); if (s.cover && i === 0) return cover(c, d.photo); const m = i - (s.cover ? 1 : 0); return d.f(c, c.months[m], m); }

  // ---- pictures for the screen
  const turned = (src, q) => { if (!q) return src; const odd = q % 2, c = canvasOf(odd ? src.height : src.width, odd ? src.width : src.height), g = c.getContext('2d', CPU); g.translate(c.width / 2, c.height / 2); g.rotate(q * Math.PI / 2); g.drawImage(src, -src.width / 2, -src.height / 2); return c; };
  const screenPics = k => (key, o) => {
    if (key === 'logo') return logoIm && { im: logoIm, x: o.x, y: o.y, w: o.w, h: o.h };
    if (key[0] === 'a') { const i = Number(key.slice(2)), w = Math.max(24, Math.round(o.w * k)), hh = Math.max(24, Math.round(o.h * k)), id = `${i}|${w}|${hh}`; let im = arts.get(id); if (!im) { im = artwork(i, w, hh); if (arts.size > 90) arts.delete(arts.keys().next().value); arts.set(id, im); } return { im, x: o.x, y: o.y, w: o.w, h: o.h }; }
    const e = pics.get(key.slice(2)); if (!e || !e.small) return null; const q = o.fit.q || 0; if (e.q !== q) { e.turned = turned(e.small, q); e.q = q; } const r = coverRect(o.fit, e.turned.width, e.turned.height, o.x, o.y, o.w, o.h); return { im: e.turned, ...r };
  };

  // ---- stage
  const canvas = canvasOf(10, 10); canvas.className = 'prL-canvas'; canvas.setAttribute('role', 'img');
  const over = h('div', { class: 'prL-over' }), sheet = h('div', { class: 'prL-sheet' }, canvas, over), bench = h('div', { class: 'prL-bench prN-bench' }, sheet), mini = canvasOf(10, 10), miniBox = h('div', { class: 'prL-mini', 'aria-hidden': 'true', hidden: true }, mini);
  const note = h('p', { class: 'prL-note' }), warn = h('div', { role: 'status', class: 'prL-warn' }), status = h('p', { class: 'bz-sum', role: 'status' }), tools = h('div', { class: 'prL-tools' }), strip = h('div', { class: 'prN-strip', role: 'group', 'aria-label': 'Pages' });
  const undoB = iconBtn('Undo', 'rotl', () => hist.undo()), redoB = iconBtn('Redo', 'rotr', () => hist.redo()), prev = iconBtn('Previous page', 'left', () => go(s.page - 1)), next = iconBtn('Next page', 'right', () => go(s.page + 1)), pageSel = h('select', { class: 'field prN-page', 'aria-label': 'Page shown', onchange: e => go(Number(e.target.value)) });
  const hist = history(() => { const { tab, page, ...r } = s; return r; }, v => { s = { ...v, tab: s.tab, page: s.page }; ui.redraw(); drawTools(); draw(); announce('Done.'); }, st => { undoB.disabled = !st.undo; redoB.disabled = !st.redo; });
  function go(i) { const n = pageNames().length; s.page = clamp(i, 0, n - 1); drawTools(); draw(); }

  let fontKey = '';
  function wantFonts() { // the type family in use, plus a plain face when Greek or Cyrillic is typed
    const f = face(), typed = [s.title, s.name, s.people, ...s.events.map(e => e.t)].join(' '), need = [f.d, f.b, f.m, ...(needsFallback(typed) ? [FALLBACK] : [])], k = need.join(); if (k === fontKey && ready) return true; if (k === fontKey) return ready;
    fontKey = k; ready = false; loadFaces(need).then(() => { if (fontKey === k) { ready = true; fontFail = false; draw(); } }, () => { if (fontKey === k) { fontKey = ''; fontFail = true; warnings(); } }); return false;
  }
  function paintNow() {
    raf = 0; if (busy) return; const names = pageNames(); s.page = clamp(s.page, 0, names.length - 1);
    if (pageSel.dataset.k !== names.join()) { pageSel.dataset.k = names.join(); pageSel.replaceChildren(...names.map((t, i) => h('option', { value: String(i) }, t))); } pageSel.value = String(s.page); prev.disabled = s.page === 0; next.disabled = s.page === names.length - 1; pageSel.parentElement.hidden = names.length === 1;
    save(); if (!wantFonts()) return; C = context(); P = drawPage(C, s.page); const k = 1000 / Math.max(P.W, P.H); paint(P, screenPics(k), k, { canvas }); sheet.style.setProperty('--r', P.W / P.H); canvas.setAttribute('aria-label', `${names[s.page]}, page preview`);
    const mk = 176 / Math.max(P.W, P.H); mini.width = P.W * mk; mini.height = P.H * mk; mini.getContext('2d', CPU).drawImage(canvas, 0, 0, mini.width, mini.height);
    const drawn = P.frames.some(f => f.key[0] === 'a'); note.textContent = drawn ? 'Drawn picture. It prints like this, or your photo replaces it.' : ''; overlay(); warnings(); later();
  }
  const draw = () => { raf ||= requestAnimationFrame(paintNow); };
  let st = 0; const save = () => { clearTimeout(st); st = setTimeout(() => store.save(slug, s), 200); };
  const changed = () => { const m = container.querySelector('.bz-exportbox .err-t'); if (m) m.textContent = ''; if (status.textContent) status.textContent = ''; draw(); hist.touch(); };
  // the page strip and the layout pictures follow a moment later, one at a time
  let lt = 0, turn = 0; const later = () => { clearTimeout(lt); lt = setTimeout(small, 180); };
  async function small() {
    const me = ++turn, names = pageNames(), many = names.length > 13 || names.length === 1; strip.hidden = many;
    if (!many) {
      while (strip.children.length > names.length) strip.lastChild.remove(); while (strip.children.length < names.length) { const i = strip.children.length; strip.append(h('button', { type: 'button', class: 'prN-leaf', onclick: () => go(i) }, canvasOf(4, 4), h('span', {}))); }
      [...strip.children].forEach((b, i) => { b.setAttribute('aria-pressed', String(i === s.page)); b.setAttribute('aria-label', names[i]); b.lastChild.textContent = names[i].slice(0, names[i] === 'Cover' ? 5 : 3); }); const on = strip.children[s.page]; if (on) strip.scrollTo({ left: on.offsetLeft - strip.clientWidth / 2 + on.offsetWidth / 2 });
      for (let i = 0; i < names.length; i++) { if (me !== turn || busy) return; const q = i === s.page ? P : drawPage(C, i), k = 116 / Math.max(q.W, q.H); paint(q, screenPics(k), k, { canvas: strip.children[i].firstChild }); await rest(); }
    }
    const box = container.querySelector('.prN-designs'); if (!box) return; const c2 = { ...C, s: { ...s, cover: false } }, m = Math.max(0, Math.min(11, slotOf(s.page))), wk = s.kind === 'week' ? weekStarts(C.months, s.monday)[s.page] : 0;
    for (const b of [...box.children]) { if (me !== turn || busy) return; const d = designs().find(x => x.id === b.dataset.id); if (!d) return; const q = s.kind === 'year' ? d.f(c2) : s.kind === 'week' ? d.f(c2, wk) : d.f(c2, C.months[m], m), k = 200 / Math.max(q.W, q.H); paint(q, screenPics(k), k, { canvas: b.querySelector('canvas') }); await rest(); }
  }

  function warnings() {
    const m = []; bad = [];
    if (fontFail) m.push('A font did not load. Check your connection and reload the page.');
    if (P) {
      if (P.over) m.push(`${P.over} ${P.over === 1 ? 'date does' : 'dates do'} not fit on this page. Use a larger size, shorter names, or a layout with more room such as Writing boxes or Planner with notes.`);
      if (P.bad.size) m.push(`These characters cannot be printed and are left out: ${[...P.bad].slice(0, 12).join(' ')}. Latin, Greek and Cyrillic letters work.`);
      for (const f of P.frames) if (f.key[0] === 'p') { const o = P.ops.find(q => q.key === f.key), p = s.photos.find(q => 'p:' + q.id === f.key); if (!p) continue; const q = o.fit.q % 2, r = coverRect(o.fit, q ? p.ih : p.iw, q ? p.iw : p.ih, f.x, f.y, f.w, f.h), ppi = (q ? p.ih : p.iw) / (r.w / 72); if (ppi < 140) m.push(`This photo prints at about ${Math.round(ppi)} pixels per inch and may look soft. Use a larger original, less zoom or a smaller page.`); }
    }
    if (s.country !== 'none' && months().some(q => q.y < HOLIDAY_FROM)) m.push(`Public holidays are worked out from ${HOLIDAY_FROM} onward, so earlier months show none.`);
    const k = m.join('|'); if (warn.dataset.s === k) return; warn.dataset.s = k; warn.replaceChildren(...(m.length ? [h('div', { class: 'alert warn' }, icon('alert'), h('div', {}, m.map(x => h('p', {}, x))))] : []));
  }

  // ---- move the photo by dragging it on the page
  const fitNow = () => (slotOf(s.page) === 12 ? s.coverFit : photoAt(slotOf(s.page)));
  function nudge(dx, dy) { const f = P.frames.find(q => q.key[0] === 'p'), t = fitNow(); if (!f || !t) return; const p = photoAt(slotOf(s.page)), q = p.q % 2, r = coverRect(t, q ? p.ih : p.iw, q ? p.iw : p.ih, f.x, f.y, f.w, f.h); if (r.mx > 0.5) t.px = clamp((t.px || 0) + dx / r.mx, -1, 1); if (r.my > 0.5) t.py = clamp((t.py || 0) + dy / r.my, -1, 1); }
  const zoomBy = k => { const t = fitNow(); if (t) t.z = clamp((t.z || 1) * k, 1, 5); };
  const grab = h('button', { type: 'button', class: 'prL-cell prN-grab', 'aria-label': 'Photo on this page. Drag it or use the arrow keys to move it, plus and minus to zoom.' }); let from = null, pinch = null; const fingers = new Map();
  const at = e => { const r = over.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * P.W, (e.clientY - r.top) / r.height * P.H]; };
  grab.addEventListener('pointerdown', e => { if (e.button) return; fingers.set(e.pointerId, at(e)); try { grab.setPointerCapture(e.pointerId); } catch (x) { /* synthetic pointer */ } if (fingers.size === 2) { const [a, b] = [...fingers.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, z: fitNow().z || 1 }; from = null; } else from = at(e); });
  grab.addEventListener('pointermove', e => { if (!fingers.has(e.pointerId)) return; fingers.set(e.pointerId, at(e)); if (pinch && fingers.size === 2) { const [a, b] = [...fingers.values()]; fitNow().z = clamp(pinch.z * Math.hypot(a[0] - b[0], a[1] - b[1]) / pinch.d, 1, 5); draw(); return; } if (!from) return; const p = at(e); nudge(p[0] - from[0], p[1] - from[1]); from = p; draw(); });
  const drop = e => { if (!fingers.delete(e.pointerId)) return; if (fingers.size < 2) pinch = null; from = null; pull(); changed(); }; grab.addEventListener('pointerup', drop); grab.addEventListener('pointercancel', drop);
  grab.addEventListener('keydown', e => { const n = (e.shiftKey ? 30 : 8), d = { ArrowLeft: [-n, 0], ArrowRight: [n, 0], ArrowUp: [0, -n], ArrowDown: [0, n] }[e.key]; if (e.ctrlKey || e.metaKey || e.altKey) return; if (d) nudge(...d); else if (e.key === '+' || e.key === '=') zoomBy(1.1); else if (e.key === '-') zoomBy(1 / 1.1); else return; e.preventDefault(); pull(); changed(); });
  grab.addEventListener('wheel', e => { if (over.getRootNode().activeElement !== grab) return; e.preventDefault(); zoomBy(Math.exp(-e.deltaY * 0.0015)); pull(); changed(); }, { passive: false });
  function overlay() { const f = P.frames.find(q => q.key[0] === 'p'); if (!f) { grab.remove(); return; } if (!grab.isConnected) over.append(grab); const x = Math.max(0, f.x), y = Math.max(0, f.y); Object.assign(grab.style, { left: x / P.W * 100 + '%', top: y / P.H * 100 + '%', width: (Math.min(P.W, f.x + f.w) - x) / P.W * 100 + '%', height: (Math.min(P.H, f.y + f.h) - y) / P.H * 100 + '%' }); }
  let pull = () => {};
  function drawTools() {
    pull = () => {}; const has = s.kind !== 'week' && (design().photo), i = slotOf(s.page), p = has && photoAt(i), t = p && fitNow(); if (!p) { tools.replaceChildren(...(has ? [btn(s.photos.length ? 'Add more photos' : 'Add your photos', 'upload', () => { ui.go('photos'); right.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); })] : [])); return; }
    const sl = [['Zoom', 100, 500, 5, () => Math.round((t.z || 1) * 100), v => { t.z = v / 100; }, v => v + '%'], ['Left to right', -100, 100, 2, () => Math.round((t.px || 0) * 100), v => { t.px = v / 100; }], ['Top to bottom', -100, 100, 2, () => Math.round((t.py || 0) * 100), v => { t.py = v / 100; }]].map(([label, min, max, step, get, set, format]) => { const f = range({ label, min, max, step, value: get(), format, onInput: v => { set(v); changed(); } }); f.pull = () => f.set(get()); return f; }); pull = () => sl.forEach(f => f.pull());
    const w = months(), sw = i === 12 ? select({ label: 'Photo for this page', value: p.id, choices: s.photos.map((q, k) => ({ v: q.id, t: `${k + 1}. ${short(q.name)}` })), onInput: v => { s.coverId = v; s.coverFit = { z: 1, px: 0, py: 0 }; drawTools(); changed(); } }) : select({ label: 'Swap with', value: '', choices: [{ v: '', t: 'Choose a month' }, ...s.photos.slice(0, 12).map((q, k) => ({ v: String(k), t: EN[w[k].m - 1] })).filter((_, k) => k !== i)], onInput: v => { if (v !== '') swap(i, Number(v)); } });
    tools.replaceChildren(h('div', { class: 'prL-toolhead' }, h('h3', {}, short(p.name)), h('div', { class: 'prL-row prN-tight' }, iconBtn('Turn the photo right', 'rotr90', () => { p.q = ((p.q || 0) + 1) % 4; t.px = t.py = 0; pull(); changed(); }), btn('Reset', null, () => { Object.assign(t, { z: 1, px: 0, py: 0 }); p.q = 0; pull(); changed(); }))), h('div', { class: 'prL-3 prN-three' }, sl.map(f => f.el)), sw.el);
  }
  function swap(a, b) { if (a === b || !s.photos[a] || !s.photos[b]) return; [s.photos[a], s.photos[b]] = [s.photos[b], s.photos[a]]; if (ui.get() === 'photos') ui.redraw(); drawTools(); changed(); announce(`${EN[months()[a].m - 1]} and ${EN[months()[b].m - 1]} swapped.`); }

  // ---- photos in, one at a time so the page stays usable
  const known = () => store.load(KEYS, { ids: [] }).ids, remember = ids => store.save(KEYS, { ids });
  async function decode(blob, max = 1300) { const bm = await createImageBitmap(blob, { imageOrientation: 'from-image' }), k = Math.min(1, max / Math.max(bm.width, bm.height)), c = canvasOf(Math.max(1, bm.width * k), Math.max(1, bm.height * k)), g = c.getContext('2d', CPU); g.imageSmoothingQuality = 'high'; g.drawImage(bm, 0, 0, c.width, c.height); const r = { small: c, iw: bm.width, ih: bm.height }; bm.close(); return r; }
  const bar = h('div', { class: 'prL-prog', hidden: true }, h('span', {}));
  async function checked(f, errs) { const kind = await sniff(f); if (kind === 'heic') errs.push(`${short(f.name)} is a HEIC photo, which browsers cannot read. Save it as JPG first.`); else if (kind === 'unknown' || kind === 'pdf') errs.push(`${short(f.name)} is not a JPG, PNG or WebP photo.`); else if (f.size > 60 * 1048576) errs.push(`${short(f.name)} is larger than 60 MB.`); else return true; return false; }
  async function add(files) {
    if (loading) return; loading = true; const errs = [], room = MAXP - s.photos.length, take = files.slice(0, room), first = !s.photos.length; let kept = true, n = 0; bar.hidden = false;
    for (let i = 0; i < take.length; i++) {
      const f = take[i]; status.textContent = `Adding photo ${i + 1} of ${take.length}…`; bar.firstChild.style.width = i / take.length * 100 + '%'; await rest();
      try { if (!(await checked(f, errs))) continue; const d = await decode(f), id = uid('p'), blob = f.slice(0, f.size, f.type); pics.set(id, { small: d.small, blob, q: -1 }); s.photos.push({ id, name: f.name || 'photo', iw: d.iw, ih: d.ih, z: 1, px: 0, py: d.ih > d.iw ? 0.3 : 0, q: 0 }); n++; remember([...known(), id]); if ((await idbSet('calendar:' + id, blob)) === undefined) kept = false; if (i % 3 === 2) draw(); } catch (e) { errs.push(`${short(f.name)} could not be opened. It may be damaged or too large.`); }
    }
    if (files.length > room) errs.push(`A calendar holds 12 monthly photos and one for the cover, so ${files.length - room} ${files.length - room === 1 ? 'was' : 'were'} not added.`); if (!kept) errs.push('This browser has no room to keep your photos. They work now, but will be gone if the page is closed.');
    loading = false; bar.hidden = true; addMsg = errs; if (n && !design().photo && s.kind !== 'week') { s[dkey()] = s.kind === 'year' ? 'yphoto' : 'classic'; } if (n && first && (s.kind === 'wall' || s.kind === 'desk')) s.page = s.cover ? 1 : 0; ui.redraw(); drawTools(); changed(); hist.flush(); if (n) status.textContent = `${n} ${n === 1 ? 'photo' : 'photos'} added.`;
  }
  async function addLogo([f]) { const errs = []; if (!(await checked(f, errs))) { logoMsg = errs[0]; ui.redraw(); return; } try { const d = await decode(f, 700); logoIm = d.small; s.logo = uid('l'); logoMsg = ''; pics.set(s.logo, { logo: d.small }); remember([...known(), s.logo]); idbSet('calendar:' + s.logo, f.slice(0, f.size, f.type)); changed(); } catch (e) { logoMsg = 'That image could not be opened.'; } ui.redraw(); }
  let logoMsg = '';

  // ---- control tabs
  const set = (k, redo) => v => { s[k] = v; if (redo) { ui.redraw(); drawTools(); } changed(); }, ck = (k, label, redo, help) => check({ label, value: s[k], help, onInput: set(k, redo) }).el;
  const refocus = sel => { const e = ui.el.querySelector(sel); if (e) e.focus(); };
  const layoutTab = () => {
    const yr = field({ label: 'Year', type: 'number', value: s.year, min: 1900, max: 2200, step: 1, inputmode: 'numeric', onInput: v => { const n = Number(v); if (Number.isInteger(n) && n >= 1900 && n <= 2200) { yr.clear(); s.year = n; changed(); } else yr.error('Enter a year from 1900 to 2200.'); } });
    const list = designs(), box = h('div', { class: 'prN-designs', role: 'group', 'aria-label': 'Page layouts' }, list.map(d => h('button', { type: 'button', class: 'prN-design', 'data-id': d.id, 'aria-pressed': String(d === design()), onclick: e => { s[dkey()] = d.id; box.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b === e.currentTarget))); ppl.hidden = d.id !== 'family'; if (s.kind !== 'week' && s.kind !== 'year' && s.page === 0 && s.cover) s.page = 1; drawTools(); changed(); } }, h('span', { class: 'prN-pic', 'aria-hidden': 'true' }, canvasOf(150, 194)), h('span', {}, d.t))));
    const ppl = field({ label: 'Column names, separated by commas', value: s.people, maxlength: 120, help: 'Up to seven. Holidays and your own dates go in the first column.', onInput: set('people') }).el; ppl.hidden = s.kind === 'week' || s.kind === 'year' || design().id !== 'family'; if (C) later();
    return [seg({ label: 'What to make', value: s.kind, choices: KINDS, onInput: v => { s.kind = v; s.page = 0; ui.redraw(); drawTools(); changed(); refocus(`input[value="${v}"]`); } }).el, h('div', { class: 'bz-2' }, yr.el, select({ label: 'First month', value: String(s.start), choices: EN.map((t, i) => ({ v: String(i + 1), t })), onInput: v => { s.start = Number(v); changed(); } }).el), h('div', {}, h('p', { class: 'prL-lbl' }, 'Layout'), box), ppl,
      s.kind === 'wall' || s.kind === 'desk' ? ck('cover', 'Add a cover page', true) : null, s.kind === 'year' ? ck('key', 'List the dates under the months') : null];
  };
  const photosTab = () => {
    const w = months(), out = [], uses = design().photo && s.kind !== 'week'; if (!uses) out.push(h('p', { class: 'help' }, s.kind === 'week' ? 'Weekly pages have no photos.' : 'This layout has no photos. Adding some switches to a photo layout.'));
    if (s.photos.length < MAXP) out.push(fileDrop({ title: s.photos.length ? 'Add more photos' : 'Add your photos', hint: 'Choose up to 12, or 13 with a separate cover photo. They fill the months in order.', accept: TYPES, multiple: true, onFiles: add, button: 'Choose photos' }));
    if (addMsg.length) out.push(h('div', { class: 'alert warn', role: 'alert' }, icon('alert'), h('div', {}, addMsg.map(m => h('p', {}, m)))));
    if (s.photos.length) { let lift = -1;
      const li = Array.from({ length: Math.max(12, s.photos.length) }, (_, i) => { const p = s.photos[i], c = canvasOf(120, 120), g = c.getContext('2d', CPU), e = p && pics.get(p.id), src = e ? e.small : artwork(artAt(i), 120, 120), z = Math.max(120 / src.width, 120 / src.height), name = i < 12 ? EN[w[i].m - 1] : 'Cover'; g.drawImage(src, (120 - src.width * z) / 2, (120 - src.height * z) / 2, src.width * z, src.height * z);
        const b = h('button', { type: 'button', class: 'prL-thumb' + (p ? '' : ' prN-empty'), draggable: p && i < 12 ? 'true' : false, 'aria-label': `${name}: ${p ? p.name : 'drawn picture'}. Show this page.`, onclick: () => go(i < 12 ? i + (s.cover ? 1 : 0) : 0) }, c); const item = h('li', {}, b, h('span', { class: 'prN-cap' }, name.slice(0, i < 12 ? 3 : 5)), p ? h('button', { type: 'button', class: 'prL-x', 'aria-label': `Remove ${p.name} from ${name}`, onclick: () => { s.photos.splice(i, 1); ui.redraw(); drawTools(); changed(); announce('Photo removed. Undo brings it back.'); } }, icon('x', 'sm')) : null);
        if (p && i < 12) { b.addEventListener('dragstart', ev => { lift = i; ev.dataTransfer.effectAllowed = 'move'; ev.dataTransfer.setData('text/plain', String(i)); }); item.addEventListener('dragover', ev => { if (lift >= 0) { ev.preventDefault(); item.classList.add('over'); } }); item.addEventListener('dragleave', () => item.classList.remove('over')); item.addEventListener('drop', ev => { ev.preventDefault(); item.classList.remove('over'); if (lift >= 0) swap(lift, i); lift = -1; }); } return item; });
      out.push(h('ul', { class: 'prL-thumbs' }, li), h('p', { class: 'help' }, 'Drag one photo onto another to swap months, or use "Swap with" under the page. Months without a photo keep the drawn picture.')); }
    return out;
  };
  // own dates
  let form = null, impOpen = false, impMsg = '';
  const blankForm = () => ({ id: '', t: '', from: '', to: '', yearly: true, c: COLORS[0][0] });
  const when = e => { const a = parts(fromIso(e.from)), b = e.to && parts(fromIso(e.to)), f = q => `${EN[q.m - 1].slice(0, 3)} ${q.d}`; return `${f(a)}${b ? ' to ' + f(b) : ''}${e.yearly ? ', every year' : ', ' + a.y}`; };
  const datesTab = () => {
    form ||= blankForm(); const f = form, co = COUNTRIES.find(c => c.v === s.country), nm = field({ label: 'Name', value: f.t, maxlength: 80, placeholder: "Nora's birthday", onInput: v => { f.t = v; nm.clear(); } }), fr = field({ label: 'Date', type: 'date', value: f.from, onInput: v => { f.from = v; fr.clear(); } }), to = field({ label: 'Last day (optional)', type: 'date', value: f.to, onInput: v => { f.to = v; to.clear(); } });
    const sw = h('div', { class: 'prN-dots', role: 'group', 'aria-label': 'Color' }, COLORS.map(([c, t]) => h('button', { type: 'button', class: 'prN-dotb', 'aria-label': t, title: t, 'aria-pressed': String(f.c === c), style: `--c:${c}`, onclick: e => { f.c = c; sw.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b === e.currentTarget))); } })));
    const submit = e => { e.preventDefault(); let bad = null; const a = fromIso(f.from), b = f.to ? fromIso(f.to) : null; if (f.to && (b === null || (a !== null && b < a))) { to.error('Choose a day after the first one, or leave this empty.'); bad = to; } if (a === null) { fr.error('Choose a date.'); bad = fr; } if (!f.t.trim()) { nm.error('Enter a name.'); bad = nm; } if (bad) { bad.input.focus(); return; } const v = { ...f, id: f.id || uid('e'), t: f.t.trim(), to: f.to === f.from ? '' : f.to }, i = s.events.findIndex(q => q.id === f.id); if (i >= 0) s.events[i] = v; else s.events.push(v); announce(i >= 0 ? 'Date saved.' : `${v.t} added.`); form = { ...blankForm(), c: f.c, yearly: f.yearly }; ui.redraw(); changed(); refocus('.prN-form input'); };
    const sorted = [...s.events].sort((a, b) => a.from.slice(5).localeCompare(b.from.slice(5)));
    const imp = textarea({ label: 'One date per line', rows: 4, placeholder: 'Nora, March 5\nLeo, 1990-07-12\nSummer trip, 2027-08-02, 2027-08-09, once' }), ord = seg({ label: 'Dates such as 3/4 mean', value: s.order || (s.country === 'us' || s.country === 'ca' ? 'mdy' : 'dmy'), choices: [{ v: 'mdy', t: 'March 4' }, { v: 'dmy', t: '3 April' }], onInput: v => { s.order = v; } }), msg = h('p', { class: 'help', role: 'status' }, impMsg);
    const take = text => { const r = readRows(parseCSV(text), { order: ord.get(), year: Number(s.year) }), room = 400 - s.events.length; if (!r.list.length) { msg.textContent = text.trim() ? 'No dates found. Write one per line, with a name and a date, such as: Nora, March 5' : 'Paste or type a list first.'; return; } r.list.slice(0, room).forEach((e, i) => s.events.push({ ...e, id: uid('e') + i, c: e.c || f.c })); impMsg = `${Math.min(room, r.list.length)} ${r.list.length === 1 ? 'date' : 'dates'} added.${r.bad.length ? ` Not understood: line ${r.bad.slice(0, 8).join(', ')}${r.bad.length > 8 ? ' and more' : ''}.` : ''}${r.list.length > room ? ' The list holds 400 dates at most.' : ''}`; impOpen = true; ui.redraw(); changed(); hist.flush(); };
    const det = h('details', { class: 'prN-more', open: impOpen }, h('summary', {}, 'Paste a list or open a CSV'), h('div', { class: 'prL-stack' }, imp.el, ord.el, h('div', { class: 'prL-row' }, btn('Add these dates', null, () => take(imp.get()))), msg, fileDrop({ title: 'Or open a CSV file', hint: 'Columns: name, date, end, repeats, color.', accept: '.csv,.txt,text/csv,text/plain', onFiles: async ([q]) => { try { take(await readText(q, 2)); } catch (e) { msg.textContent = e.user ? e.message : 'That file could not be read.'; } } }))); det.addEventListener('toggle', () => { impOpen = det.open; });
    return [h('div', {}, select({ label: 'Public holidays', value: s.country, choices: COUNTRIES, onInput: set('country', true) }).el, co.note ? h('p', { class: 'help prN-hn' }, co.note + ' Check the dates with a local source before you print.') : null), h('hr', { class: 'prL-hr' }),
      h('form', { class: 'prL-stack prN-form', onsubmit: submit, novalidate: true }, h('p', { class: 'prL-lbl prN-0' }, f.id ? 'Edit this date' : 'Add birthdays and events'), nm.el, h('div', { class: 'bz-2' }, fr.el, to.el), check({ label: 'Repeat every year', value: f.yearly, onInput: v => { f.yearly = v; } }).el, sw, h('div', { class: 'prL-row' }, h('button', { type: 'submit', class: 'btn btn-quiet btn-sm' }, f.id ? 'Save date' : 'Add date'), f.id ? btn('Cancel', null, () => { form = null; ui.redraw(); }, 'btn btn-text') : null)),
      sorted.length ? h('ul', { class: 'prN-list' }, sorted.map(e => h('li', {}, h('i', { style: `background:${e.c}`, 'aria-hidden': 'true' }), h('span', {}, h('b', {}, e.t), h('small', {}, when(e))), iconBtn(`Edit ${e.t}`, 'pencil', () => { form = { ...e }; ui.redraw(); refocus('.prN-form input'); }), iconBtn(`Delete ${e.t}`, 'trash', () => { s.events = s.events.filter(q => q.id !== e.id); if (form && form.id === e.id) form = null; ui.redraw(); changed(); announce('Date deleted. Undo brings it back.'); })))) : null, det, h('hr', { class: 'prL-hr' }),
      seg({ label: 'Week starts on', value: s.monday ? 'm' : 's', choices: [{ v: 's', t: 'Sunday' }, { v: 'm', t: 'Monday' }], onInput: v => { s.monday = v === 'm'; changed(); } }).el, select({ label: 'Language of months and weekdays', value: s.lang, choices: LANGS, help: s.lang === 'en' || s.country === 'none' ? '' : 'Holiday names stay in English.', onInput: set('lang', true) }).el, h('div', { class: 'bz-checks' }, ck('iso', 'Week numbers (ISO)'), ck('moon', 'Moon phases'), s.kind === 'wall' || s.kind === 'desk' ? ck('outside', 'Days of the months before and after') : null), s.moon ? h('p', { class: 'help' }, "Moon phases use this device's time zone. A dark disc is new moon, an open ring is full moon.") : null];
  };
  const styleTab = () => {
    const pal = h('div', { class: 'prL-pals', role: 'group', 'aria-label': 'Colors' }, PALETTES.map(p => h('button', { type: 'button', class: 'prL-pal', 'aria-pressed': String(s.pal === p.id && !s.accent), onclick: () => { s.pal = p.id; s.accent = ''; ui.redraw(); changed(); } }, h('span', { class: 'prL-sws', style: `background:${p.paper}`, 'aria-hidden': 'true' }, [p.ink, p.accent, p.soft].map(c => h('i', { style: `background:${c}` }))), p.t)));
    return [h('div', {}, h('p', { class: 'prL-lbl' }, 'Colors'), pal), h('div', { class: 'prL-row' }, color({ label: 'Own accent color', value: s.accent || palette().accent, onInput: v => { s.accent = v; ui.el.querySelectorAll('.prL-pal').forEach(b => b.setAttribute('aria-pressed', 'false')); changed(); } }), s.accent ? btn('Use the palette color', null, () => { s.accent = ''; ui.redraw(); changed(); }, 'btn btn-text') : null), select({ label: 'Fonts', value: s.font, choices: FONTS.map(f => ({ v: f.id, t: f.t })), onInput: set('font') }).el, h('hr', { class: 'prL-hr' }),
      s.kind === 'week' ? null : field({ label: s.kind === 'year' ? 'Title next to the year' : 'Title on the cover', value: s.title, maxlength: 80, placeholder: 'The Harper family', onInput: set('title') }).el, field({ label: 'Name line at the foot of each page', value: s.name, maxlength: 120, placeholder: 'Harper Dental, 555-0142', onInput: set('name') }).el,
      s.logo ? h('div', { class: 'prL-row' }, h('span', { class: 'prL-lbl prN-0' }, 'Logo added'), btn('Remove logo', 'trash', () => { s.logo = ''; logoIm = null; ui.redraw(); changed(); })) : fileDrop({ title: 'Logo (optional)', hint: 'A PNG with a clear background works best.', accept: TYPES, onFiles: addLogo, button: 'Choose logo' }), logoMsg ? h('p', { class: 'err-t', role: 'alert' }, logoMsg) : null];
  };
  const pageTab = () => {
    const src = s.kind === 'desk' ? HALF : PAPER; return [select({ label: 'Paper size', value: s.kind === 'desk' ? deskSize() : s.size, choices: Object.entries(src).map(([v, q]) => ({ v, t: q[2] })), onInput: set('size') }).el, seg({ label: 'Orientation', value: s.land ? 'l' : 'p', choices: [{ v: 'p', t: 'Portrait' }, { v: 'l', t: 'Landscape' }], onInput: v => { s.land = v === 'l'; changed(); } }).el,
      seg({ label: 'Room for binding, 0.5 in', value: s.bind, choices: [{ v: 'none', t: 'None', d: 'The design uses the whole page.' }, { v: 'top', t: 'Top', d: 'A clear strip along the top for a spiral, staples or a hanging hole.' }, { v: 'left', t: 'Left', d: 'A clear strip on the left for rings or a spiral.' }], onInput: set('bind') }).el, ck('bleed', 'Bleed for a print shop, 0.125 in on each side', false, 'Leave this off for a home or office printer.'), h('hr', { class: 'prL-hr' }),
      h('fieldset', { class: 'prL-fs prN-files' }, h('legend', { class: 'prL-lbl' }, 'Files in the ZIP'), h('p', { class: 'help' }, 'A print PDF is always included.'), s.kind === 'week' ? ck('pngWeek', 'A PNG picture of every week') : ck('png', 'A PNG picture of every page'), s.kind === 'desk' ? ck('sheets', `A second PDF with two pages on each ${deskSize() === 'a4' ? 'A4' : 'Letter'} sheet`) : null, s.events.length ? ck('ics', 'Your own dates as an .ics file for phone and computer calendars') : h('p', { class: 'help' }, 'Own dates, once added, can also be saved as an .ics file.'))];
  };
  const ui = tabs({ label: 'Calendar controls', value: s.tab, items: [{ id: 'layout', t: 'Layout', make: layoutTab }, { id: 'photos', t: 'Photos', make: photosTab }, { id: 'dates', t: 'Dates', make: datesTab }, { id: 'style', t: 'Style', make: styleTab }, { id: 'page', t: 'Page', make: pageTab }], onChange: id => { s.tab = id; save(); if (id === 'layout' && P) later(); } });

  // ---- export: pages are built one after another; each original photo is opened, cut to its frame and released again
  async function printPic(o, keepLogo) {
    if (o.key === 'logo') return logoIm && { canvas: logoIm, clear: true, keep: 'logo', x: o.x, y: o.y, w: o.w, h: o.h };
    if (o.key[0] === 'a') { const k = Math.min(200 / 72, 3400 / Math.max(o.w, o.h)); return { canvas: artwork(Number(o.key.slice(2)), Math.round(o.w * k), Math.round(o.h * k)), x: o.x, y: o.y, w: o.w, h: o.h }; }
    const e = pics.get(o.key.slice(2)); if (!e) return null; const bm = await createImageBitmap(e.blob, { imageOrientation: 'from-image' }), q = o.fit.q || 0, odd = q % 2, iw = odd ? bm.height : bm.width, ih = odd ? bm.width : bm.height, r = coverRect(o.fit, iw, ih, o.x, o.y, o.w, o.h), k = Math.min(300 / 72, iw / r.w * 1.0001, 4200 / Math.max(o.w, o.h)), kk = Math.max(k, 72 / 72), c = canvasOf(Math.max(2, o.w * kk), Math.max(2, o.h * kk)), g = c.getContext('2d', CPU);
    g.imageSmoothingQuality = 'high'; g.scale(c.width / o.w, c.height / o.h); g.translate(r.x - o.x + r.w / 2, r.y - o.y + r.h / 2); g.rotate(q * Math.PI / 2); g.drawImage(bm, -(odd ? r.h : r.w) / 2, -(odd ? r.w : r.h) / 2, odd ? r.h : r.w, odd ? r.w : r.h); bm.close(); return { canvas: c, x: o.x, y: o.y, w: o.w, h: o.h };
  }
  const exp = exporter(gate, { label: 'Export calendar', sig: () => JSON.stringify({ ...s, tab: 0, page: 0 }), build: async () => {
    if (loading) throw userError('Your photos are still being added. Try again in a moment.'); const f = face(); try { await loadFaces([f.d, f.b, f.m, ...(needsFallback(JSON.stringify(s)) ? [FALLBACK] : [])]); } catch (e) { throw userError('A font did not load. Check your connection and try again.'); }
    busy = true; bar.hidden = false; try {
      const c = context(), names = pageNames(), yr = period(c.months), { W, H } = c, size = s.kind === 'desk' ? { letter: 'half-letter', a4: 'a5' }[deskSize()] : s.size, base = `${{ wall: 'calendar', desk: 'desk-calendar', year: 'year-calendar', week: 'weekly-planner' }[s.kind]}-${yr.replace('–', '-')}-${size}`, book = await pdfBook(`Calendar ${yr}`), png = s.kind === 'week' ? s.pngWeek : s.png, two = s.kind === 'desk' && s.sheets, book2 = two ? await pdfBook(`Calendar ${yr}`) : null, files = [], dpi = s.kind === 'week' ? 150 : 200; let over = 0;
      for (let i = 0; i < names.length; i++) {
        status.textContent = `Building page ${i + 1} of ${names.length}…`; bar.firstChild.style.width = i / names.length * 96 + '%'; await rest(); const q = drawPage(c, i), map = new Map(); over += q.over; for (const o of q.ops) if (o.key) { const im = await printPic(o); if (im) map.set(o, im); }
        await book.page(q, map, s.bleed ? BLEED : 0); if (book2) await book2.half(q, map);
        if (png) { const cv = paint(q, (key, o) => { const m = map.get(o); return m && { im: m.canvas, x: m.x, y: m.y, w: m.w, h: m.h }; }, dpi / 72, {}); files.push({ name: `pages/${String(i + 1).padStart(2, '0')}-${fileSafe(names[i].replace(':', '')).toLowerCase()}.png`, blob: await withDpi(await toBlob(cv), dpi) }); cv.width = cv.height = 1; }
        for (const m of map.values()) if (m.canvas !== logoIm) m.canvas.width = m.canvas.height = 1; await rest();
      }
      status.textContent = 'Packing the ZIP…'; await rest(); files.unshift({ name: `${base}${s.bleed ? '-bleed' : ''}.pdf`, blob: await book.save() });
      if (book2) { const [a, b] = PAPER[deskSize()]; book2.sheets(s.land ? [a, b] : [b, a]); files.push({ name: `${base}-two-per-sheet.pdf`, blob: await book2.save() }); } if (s.events.length && s.ics) files.push({ name: 'my-dates.ics', blob: new Blob([icsOf(s.events, `${(s.title || 'My dates').trim()}`)], { type: 'text/calendar' }) });
      const zip = await packZip(files); status.textContent = `Calendar ready: ${names.length} ${names.length === 1 ? 'page' : 'pages'}.${over ? ` ${over} ${over === 1 ? 'date' : 'dates'} did not fit in the boxes.` : ''}`; return { files: [{ name: base + '.zip', blob: zip }] };
    } catch (e) { status.textContent = ''; if (e.user) throw e; throw userError('This device ran out of memory while building the pages. Choose a smaller paper size or turn off the PNG pictures, then try again.'); } finally { busy = false; bar.hidden = true; }
  } });

  // ---- page
  const reset = btn('Start again', null, () => { for (const id of known()) idbDel('calendar:' + id); remember([]); pics.clear(); logoIm = null; s = BLANK(); form = null; addMsg = []; impMsg = logoMsg = ''; impOpen = false; ui.go('layout'); ui.redraw(); drawTools(); draw(); hist.reset(); announce('Everything cleared, including the saved photos and dates.'); }, 'btn btn-text');
  const stage = h('section', { class: 'card prL-stagecard', 'aria-label': 'Your calendar' }, h('div', { class: 'prL-bar' }, undoB, redoB, reset), h('div', { class: 'prN-pager' }, prev, pageSel, next), bench, note, strip, warn, tools);
  const out = h('section', { class: 'card prL-out', 'aria-label': 'Export' }, h('p', { class: 'help' }, 'One ZIP with the print PDF and the files you chose on the Page tab.'), bar, status, exp, h('p', { class: 'prL-small' }, 'Photos and dates are not uploaded. Your calendar is kept in this browser until you choose Start again.'));
  const left = h('div', { class: 'prL-left' }, stage), right = h('div', { class: 'prL-right' }, miniBox, ui.el), root = h('div', { class: 'prL prN', onkeydown: e => { if ((e.ctrlKey || e.metaKey) && !e.altKey && /^[zy]$/i.test(e.key) && !(/^(textarea|select)$/i.test(e.target.tagName) || (e.target.tagName === 'INPUT' && !/^(range|checkbox|radio)$/.test(e.target.type)))) { e.preventDefault(); e.key.toLowerCase() === 'y' || e.shiftKey ? hist.redo() : hist.undo(); } } }, left, right);
  const narrow = matchMedia('(max-width:900px)'), put = () => (narrow.matches ? root : left).append(out); narrow.addEventListener('change', put); put(); container.replaceChildren(root); watchMini(miniBox, ui.el.firstChild); drawTools(); draw();

  // ---- bring back the last visit
  (async () => {
    const ids = known(); if (s.photos.length || s.logo) {
      loading = true; status.textContent = 'Opening your photos…'; const ok = []; for (const p of s.photos) { try { const b = await idbGet('calendar:' + p.id); if (b) { const d = await decode(b); pics.set(p.id, { small: d.small, blob: b, q: -1 }); ok.push(p); draw(); } } catch (e) { /* this photo is gone */ } }
      const lost = s.photos.length - ok.length; s.photos = ok; if (s.logo) { try { const b = await idbGet('calendar:' + s.logo); if (b) logoIm = (await decode(b, 700)).small; } catch (e) { /* gone */ } if (!logoIm) s.logo = ''; } loading = false; status.textContent = ''; if (lost) addMsg = [`${lost} of your photos ${lost === 1 ? 'was' : 'were'} not kept by this browser. Add ${lost === 1 ? 'it' : 'them'} again.`];
    }
    const live = new Set([...s.photos.map(p => p.id), s.logo]); for (const id of ids) if (!live.has(id)) idbDel('calendar:' + id); remember([...live].filter(Boolean)); ui.redraw(); drawTools(); draw(); hist.reset();
  })();
}
