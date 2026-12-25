// Design Studio tool: Menu Maker (slug menu-maker). The dishes live in one list; the template draws that list on the page.
//
// Where things are kept (inside the project, so undo, autosave and checkout carry them):
//   meta.brand.menu   the list the page was last drawn from (menu-content.js). Absent while the sample dishes are in use.
//   meta.menuState    { page, pageSet, tv } the page size and template version of that drawing.
// A redraw is a three way merge. The previous drawing is built again (builds are repeatable), compared with what is on the page now, and
// the difference, which is what the person changed by hand, is put on top of the new drawing. Text typed over a dish on the page goes
// back into the list. A copy of the last list is kept in localStorage so a new design can start from it.
import { h, ic, deepClone, debounce } from './editor-util.js';
import { btn, selectBox, switchRow, textInput, uidl } from './editor-ui.js';
import { normalise, ungroupEl } from './model.js';
import { exportSizes } from './export.js';
import { MENU_PAGES } from './pages-print.js';
import { MENU_TEMPLATES, MENU_CATS, TEMPLATE_VERSION } from './templates-menu.js';
import { TAGS, CURRENCIES, PRICE_STYLES, LIMITS, BLANK_MENU, cleanMenu, newId, parseList, typedPrice, priceText, shownSections, allDishes, menuToText } from './menu-content.js';
import { openDownloadDialog, standardFormats, slugify, sceneEl, dataUrl } from './export-ui.js';
import { printStart } from './start-print.js';

const COPY_KEY = 'es-studio:menu-list';
const TAB_ICON = '<path d="M5 6h9M5 12h9M5 18h9"/><path d="M18.5 5.5v1M18.5 11.5v1M18.5 17.5v1"/>';
const GUIDE_ICON = '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/><path d="M9 13h6M9 17h4"/>';
const FIELDS = ['name', 'tagline', 'allergy', 'footer'];
const flat = s => String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
const count = (n, one, many) => `${n} ${n === 1 ? one : many || one + 's'}`;
const listNames = (names, max = 3) => { const a = names.slice(0, max), rest = names.length - a.length; return rest > 0 ? `${a.join(', ')} and ${rest} more` : a.length > 1 ? `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}` : a[0] || ''; };
const short = l => l.replace(/ [\d.]+ x .*$/, '');
const sameList = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const hasDesc = menu => shownSections(menu).some(s => s.dishes.some(d => d.desc.trim()));
const labelOf = d => d.name.trim() || d.desc.trim() || 'a dish without a name';

// ==================================================================== drawing the list
const cache = new Map();
const pageArg = p => ({ id: p.presetId || p.id || 'custom', w: p.w, h: p.h, unit: p.unit, dpi: p.dpi });
// A normalised drawing of `menu` on `page`. Never mutate the result.
function drawing(t, menu, page) {
  const pg = pageArg(page), key = `${t.id}|${pg.w}x${pg.h}${pg.unit === 'px' ? 'px' : ''}|${menu ? JSON.stringify(menu) : ''}`;
  let d = cache.get(key); if (d) { cache.delete(key); cache.set(key, d); return d; }
  const out = t.build(menu ? { menu } : null, pg);
  const p = normalise({ v: 1, id: 'draw', tool: 'menu', name: t.name, page: { ...pg, presetId: pg.id, bleed: 0 }, bg: out.bg, els: deepClone(out.els), meta: {} });
  d = { els: p.els, map: new Map(p.els.map(e => [e.id, e])), bg: p.bg, report: out.report || { fits: true, comfy: true, left: [], total: 0, placed: 0 } };
  cache.set(key, d); if (cache.size > 40) cache.delete(cache.keys().next().value);
  return d;
}
const isDrawn = id => /^(d-|s-|m-|rule-)/.test(id);
const near = (a, b) => (typeof a === 'number' && typeof b === 'number' ? Math.abs(a - b) < .06 : JSON.stringify(a === undefined ? null : a) === JSON.stringify(b === undefined ? null : b));
const SKIP = new Set(['id', 'type', 'text']);
// what was changed by hand on one element
function changes(cur, base) {
  const out = []; for (const k of new Set([...Object.keys(cur), ...Object.keys(base)])) { if (SKIP.has(k) || (k === 'h' && cur.type === 'text')) continue; if (!near(cur[k], base[k])) out.push(k); }
  return out;
}
const scaled = (els, s, ox, oy) => deepClone(els).map(e => { scaleEl(e, s, ox, oy); return e; });
function scaleEl(e, s, ox, oy) {
  e.x = ox + e.x * s; e.y = oy + e.y * s; e.w *= s; e.h *= s;
  if (e.type === 'text') { e.size *= s; if (e.stroke) e.stroke.w *= s; if (e.bg) { e.bg.padX *= s; e.bg.padY *= s; e.bg.radius *= s; } }
  if (e.type === 'shape') { e.radius = (e.radius || 0) * s; if (e.stroke) e.stroke.w *= s; }
  if (e.shadow) { e.shadow.x *= s; e.shadow.y *= s; e.shadow.blur *= s; }
  if (e.type === 'image' && e.stroke) e.stroke.w *= s;
}
const fitTo = (a, b) => { const s = Math.min(b.w / a.w, b.h / a.h); return [s, (b.w - a.w * s) / 2, (b.h - a.h * s) / 2]; };

// Everything known about the page as it is now.
//   tpl, base (the drawing it came from), menu (the list including text typed on the page), custom, ghosts (dishes whose name was deleted
//   on the page), grouped (drawn parts that sit in a group), stale (drawn by an older version of the templates), hand (what was changed)
function read(P) {
  const meta = P.meta || {}, stored = meta.brand && meta.brand.menu ? cleanMenu(meta.brand.menu) : null, st = meta.menuState || {};
  const tpl = MENU_TEMPLATES.find(t => t.id === meta.templateId) || null;
  const out = { tpl, base: null, menu: stored || (tpl ? cleanMenu(tpl.sample) : null), stored: stored || (tpl ? cleanMenu(tpl.sample) : null), custom: !!stored, ghosts: [], grouped: 0, stale: false, pulled: new Set(), els: P.els, hand: { restyled: 0, removed: 0, added: P.els.filter(e => !isDrawn(e.id)).length, bg: false } };
  if (!tpl) return out;
  // drawn parts inside a group are read as if they were not grouped
  const open = els => els.flatMap(e => { if (e.type !== 'group' || !(e.els || []).some(function has(c) { return isDrawn(c.id) || (c.els || []).some(has); })) return [e]; const kids = open(ungroupEl(e)); out.grouped += kids.filter(k => isDrawn(k.id)).length; return kids; });
  out.els = open(P.els); out.hand.added = out.els.filter(e => !isDrawn(e.id)).length;
  out.stale = st.tv !== undefined && st.tv !== TEMPLATE_VERSION;
  const cur = new Map(out.els.map(e => [e.id, e]));
  // the page the drawing was made for: usually this one, but the size can also have been changed without a redraw
  const tryPages = [[P.page, null]];
  if (st.page && (st.page.w !== P.page.w || st.page.h !== P.page.h)) tryPages.unshift([st.page, P.page], [st.page, null]);
  const tp = MENU_PAGES.find(p => p.id === tpl.page); if (tp && !tryPages.some(x => x[0].w === tp.w && x[0].h === tp.h)) tryPages.push([tp, P.page], [tp, null]);
  let pick = null;
  for (const [pg, to] of tryPages) {
    let d = drawing(tpl, stored, pg);
    if (to) { const els = scaled(d.els, ...fitTo(pg, to)); d = { ...d, els, map: new Map(els.map(e => [e.id, e])) }; }
    let bad = 0; for (const e of d.els) { const c = cur.get(e.id); if (!c || !near(c.x, e.x) || !near(c.y, e.y)) bad++; }
    if (!pick || bad < pick.bad) pick = { d, bad, page: pg }; if (bad <= d.els.length * .3) break;
  }
  const base = out.base = pick.d; out.drawnFor = pick.page;
  if (out.stale) return out;

  // text typed over the drawing belongs to the list
  const menu = deepClone(out.menu), was = out.menu; let pulledAny = false;
  const take = (obj, key, id, shown) => {
    const c = cur.get(id), b = base.map.get(id); if (!b || !c || c.type !== 'text' || c.text === b.text) return;
    if (flat(b.text).toLowerCase() !== flat(shown).toLowerCase()) return;
    obj[key] = key === 'price' ? typedPrice(flat(c.text)) : flat(c.text); out.pulled.add(id); pulledAny = true;
  };
  const gone = id => base.map.has(id) && !cur.has(id);
  menu.sections.forEach((s, i) => {
    const s0 = was.sections[i]; let lost = 0;
    s.dishes.forEach((d, j) => {
      const d0 = s0.dishes[j], id = 'd-' + d.id; take(d, 'name', id + '-name', d0.name); take(d, 'desc', id + '-desc', d0.desc); take(d, 'price', id + '-price', priceText(d0.price, was));
      if (gone(id + '-name') || (!d0.name.trim() && d0.desc.trim() && gone(id + '-desc'))) { out.ghosts.push({ id: d.id, name: labelOf(d0) }); lost++; return; }
      if (gone(id + '-desc')) { d.desc = ''; pulledAny = true; } if (gone(id + '-price')) { d.price = ''; pulledAny = true; } if (gone(id + '-tag')) { d.tags = []; pulledAny = true; }
    });
    take(s, 'name', `s-${s.id}-name`, s0.name); take(s, 'note', `s-${s.id}-note`, s0.note);
    if (!lost || lost < s.dishes.length) { if (gone(`s-${s.id}-name`)) { s.name = ''; pulledAny = true; } if (gone(`s-${s.id}-note`)) { s.note = ''; pulledAny = true; } }
  });
  for (const e of base.els) if (e.type === 'text' && e.id.startsWith('m-')) { const f = FIELDS.find(k => was[k].trim() && flat(was[k]).toLowerCase() === flat(e.text).toLowerCase()); if (f) take(menu, f, e.id, was[f]); }
  if (pulledAny) { out.menu = cleanMenu(menu); out.custom = true; }

  for (const e of base.els) { const c = cur.get(e.id); if (!c) { if (/^(m-|rule-)/.test(e.id)) out.hand.removed++; continue; } if (changes(c, e).length || (c.text !== e.text && !out.pulled.has(e.id))) out.hand.restyled++; }
  out.hand.bg = !near(P.bg, base.bg);
  return out;
}
const handCount = r => r.hand.restyled + r.hand.removed + (r.hand.bg ? 1 : 0);

// The new element list for `menu` on `page`, with the changes made by hand kept. clean = leave those changes out (added parts stay).
function merge(P, r, menu, page, clean) {
  const next = drawing(r.tpl, menu, page), out = new Map(), base = r.base, [s, ox, oy] = fitTo(P.page, page), cur = r.els, moved = page.w !== P.page.w || page.h !== P.page.h;
  const keepHand = !clean && !r.stale;
  for (const n of next.els) {
    const e = deepClone(n), b = base.map.get(e.id), c = b && cur.find(x => x.id === e.id);
    if (keepHand && b && !c && /^(m-|rule-)/.test(e.id)) continue;          // decoration deleted by hand stays deleted
    if (keepHand && c && c.type === e.type) {
      for (const k of changes(c, b)) {
        if (k === 'x' || k === 'y') e[k] = n[k] + (c[k] - b[k]) * s;
        else if ((k === 'w' || k === 'h' || k === 'size') && b[k] > 0) e[k] = n[k] * (c[k] / b[k]);
        else if (c[k] === undefined) delete e[k]; else e[k] = deepClone(c[k]);
      }
      if (c.text !== b.text && !r.pulled.has(e.id) && n.text === b.text) e.text = c.text;
    }
    out.set(e.id, e);
  }
  // the order on the page stays; new parts go right after the part they follow in the drawing
  const order = [], seen = new Set();
  if (!clean) for (const c of cur) { if (out.has(c.id)) { order.push(out.get(c.id)); seen.add(c.id); } else if (!isDrawn(c.id)) { const a = deepClone(c); if (moved) scaleEl(a, s, ox, oy); order.push(a); } }
  let prev = null; for (const e of next.els) { if (!out.has(e.id)) continue; if (!seen.has(e.id)) { const at = prev ? order.findIndex(x => x.id === prev) + 1 : 0; order.splice(at, 0, out.get(e.id)); } prev = e.id; }
  if (clean) for (const c of cur) if (!isDrawn(c.id)) { const a = deepClone(c); if (moved) scaleEl(a, s, ox, oy); order.push(a); }
  return { els: order, bg: keepHand && r.hand.bg ? P.bg : next.bg, report: next.report };
}

// The smallest page of the same kind that holds the list at a readable size.
function roomier(tpl, menu, page) {
  const px = page.unit === 'px', area = p => p.w * p.h, now = drawing(tpl, menu, page).report;
  const list = MENU_PAGES.filter(p => (p.unit === 'px') === px && area(p) > area(page) * 1.05).sort((a, b) => area(a) - area(b)).map(p => [p, drawing(tpl, menu, p).report]);
  const hit = list.find(x => x[1].fits && x[1].comfy) || list.find(x => x[1].fits); if (hit) return { page: hit[0], fits: true };
  const most = list.sort((a, b) => a[1].left.length - b[1].left.length)[0];
  return most && most[1].left.length < now.left.length ? { page: most[0], fits: false, left: most[1].left.length } : null;
}
const readCopy = () => { try { const d = JSON.parse(localStorage.getItem(COPY_KEY) || 'null'); return d && d.menu ? cleanMenu(d.menu) : null; } catch (e) { return null; } };
const saveCopy = debounce(menu => { try { localStorage.setItem(COPY_KEY, JSON.stringify({ v: 1, at: Date.now(), menu })); } catch (e) { /* the design itself is still saved by the editor */ } }, 400);

// ==================================================================== the link between the list and the editor
const links = new WeakMap();
export function attach(api) {
  if (links.has(api.container)) return links.get(api.container);
  const A = api.actions, store = api.store, plain = { apply: A.applyTemplate, page: A.setPage };
  const link = { own: false, before: [], okExport: '', report: null };
  links.set(api.container, link);
  api.container.append(h('style', {}, CSS));
  const P = () => store.project;
  const flush = () => link.before.forEach(f => f());
  const write = (fn, coalesce) => { link.own = true; try { store.update(fn, coalesce ? { coalesce } : {}); } finally { link.own = false; } };
  const stamp = (p, menu, page, pageSet) => {
    p.meta = p.meta || {}; if (menu) { p.meta.brand = { name: '', ...(p.meta.brand || {}), menu: deepClone(menu) }; saveCopy(menu); }
    const old = p.meta.menuState || {}; p.meta.menuState = { page: { w: page.w, h: page.h, unit: page.unit, presetId: page.presetId || page.id || 'custom', dpi: page.dpi }, pageSet: pageSet === undefined ? !!old.pageSet : pageSet, tv: TEMPLATE_VERSION };
  };

  // Puts `menu` on the page. Returns false when the person has to answer a question first; ask() then calls done() or drop().
  link.commit = (menu, o = {}) => {
    const p0 = P(), r = read(p0), clean = cleanMenu(menu);
    if (!r.tpl) { write(p => stamp(p, clean, p.page), o.key); return true; }
    if (!o.force && (r.ghosts.length || r.grouped || r.stale)) { ask(r, clean, o); return false; }
    const page = o.page ? { ...p0.page, ...o.page } : p0.page;
    let m; try { m = merge(p0, r, clean, page, o.clean); } catch (e) { console.error(e); api.toast('The page could not be redrawn with that change. Your list is safe.', { kind: 'err' }); write(p => { p.meta = p.meta || {}; p.meta.brand = { name: '', ...(p.meta.brand || {}), menu: clean }; }, o.key); return true; }
    write(p => { if (o.page) p.page = page; p.els = m.els; p.bg = m.bg; stamp(p, o.sample ? null : clean, page, o.pageSet); }, o.key);
    link.report = m.report; if (o.page) api.canvas.fit(); return true;
  };
  function ask(r, menu, o) {
    const body = [], names = r.ghosts.map(g => g.name); let answered = false;
    if (names.length) body.push(h('p', {}, `You deleted ${listNames(names)} on the page, but ${names.length === 1 ? 'it is' : 'they are'} still in your list.`));
    if (r.grouped) body.push(h('p', {}, `${count(r.grouped, 'part')} of the menu ${r.grouped === 1 ? 'is' : 'are'} inside a group. Redrawing the page takes ${r.grouped === 1 ? 'it' : 'them'} out of the group.`));
    if (r.stale) body.push(h('p', {}, 'This menu was made with an earlier version of the template. Redrawing it uses the current version, and changes you made by hand to the menu text and its position are lost. Pictures and text you added stay.'));
    body.push(h('p', { class: 'st-hint' }, 'You can undo this.'));
    const go = m => close => { answered = true; close(); link.commit(m, { ...o, force: true, sample: o.sample && m === menu }); (o.done || (() => {}))(); };
    const gone = new Set(r.ghosts.map(g => g.id)), without = { ...menu, sections: menu.sections.map(s => ({ ...s, dishes: s.dishes.filter(d => !gone.has(d.id)) })) };
    api.dialog({ title: names.length ? (names.length === 1 ? 'Keep this dish?' : 'Keep these dishes?') : 'Redraw the page?', body: h('div', { class: 'mn-dlg' }, body), onClose: () => { if (!answered && o.drop) o.drop(); },
      actions: names.length ? [{ label: 'Put back on the page', onClick: go(menu) }, { label: 'Delete from the list', primary: true, onClick: go(without) }] : [{ label: 'Leave the page as it is', onClick: c => c() }, { label: 'Redraw the page', primary: true, onClick: go(menu) }] });
  }

  // Choosing a template: the list moves over, and so does a page size the person picked.
  A.applyTemplate = (t, o = {}) => {
    if (!MENU_TEMPLATES.includes(t)) return plain.apply(t, o);
    flush(); const p0 = P(), r = read(p0), st = (p0.meta && p0.meta.menuState) || {}, hand = r.tpl ? handCount(r) : 0, added = r.hand.added;
    const gone = new Set(r.ghosts.map(g => g.id)), lost = r.tpl && gone.size < shownSections(r.stored).flatMap(s => s.dishes).length ? gone.size : 0;
    const go = (carry, drop) => {
      const menu = drop ? cleanMenu({ ...r.menu, sections: r.menu.sections.map(s => ({ ...s, dishes: s.dishes.filter(d => !gone.has(d.id)) })) }) : r.custom ? r.menu : null, tp = A.templatePage(t.page), keep = st.pageSet && (tp.unit === 'px') === (p0.page.unit === 'px'), pg = { ...p0.page, ...(keep ? {} : tp) };
      let d; try { d = drawing(t, menu, pg); } catch (e) { console.error(e); api.toast('That template could not be loaded.', { kind: 'err' }); return; }
      const raw = deepClone(p0), extra = carry ? raw.els.filter(e => !isDrawn(e.id) && e.type !== 'group') : [];
      if (extra.length && (pg.w !== p0.page.w || pg.h !== p0.page.h)) extra.forEach(e => scaleEl(e, ...fitTo(p0.page, pg)));
      raw.page = pg; raw.bg = d.bg; raw.els = [...deepClone(d.els), ...extra]; raw.meta = { ...(raw.meta || {}), templateId: t.id }; stamp(raw, menu, pg, !!st.pageSet && !!keep);
      link.own = true; try { store.set(normalise(raw), { keepHistory: true, raw: true }); } finally { link.own = false; }
      link.report = d.report; api.canvas.fit(); api.overlays.say(`Template ${t.name} applied.`); store.emit('menu');
      if (!d.report.fits) setTimeout(() => api.toast(`${count(d.report.left.length, 'dish does', 'dishes do')} not fit in this template on this page. Open Dishes to fix it.`, { kind: 'err', ms: 7000 }), 0);
    };
    if (!P().els.length || (!hand && !added && !lost)) { go(false); return; }
    // the caller shows its own message right away, so the question waits until that has passed
    setTimeout(() => {
      const carry = added ? switchRow({ label: `Bring along the ${count(added, 'item')} I added`, value: true }) : null;
      const drop = lost ? switchRow({ label: `Leave out the ${count(lost, 'dish', 'dishes')} I deleted on the page`, value: true }) : null;
      const did = [hand ? `${count(hand, 'change')} you made by hand to colors, positions or decoration` : ''].filter(Boolean);
      api.dialog({ title: `Switch to ${t.name}?`, body: h('div', { class: 'mn-dlg' }, h('p', {}, 'Your dishes, prices and text move to the new template.'), did.length ? h('p', {}, `A new template replaces ${did.join(' and ')}.`) : null, carry ? carry.el : null, drop ? drop.el : null, h('p', { class: 'st-hint' }, 'You can undo this.')),
        actions: [{ label: 'Keep this template', onClick: c => c() }, { label: 'Switch template', primary: true, onClick: c => { c(); go(!!carry && carry.get(), !!drop && drop.get()); } }] });
    }, 0);
  };
  // Choosing a page size: the list is laid out again instead of being stretched.
  A.setPage = (spec, o = {}) => {
    flush(); const p0 = P(), r = read(p0); if (!r.tpl || o.scale === false) return plain.page(spec, o);
    const w = Math.round(Math.min(9000, Math.max(50, +spec.w || p0.page.w))), hh = Math.round(Math.min(9000, Math.max(50, +spec.h || p0.page.h)));
    const page = { w, h: hh, unit: spec.unit || p0.page.unit, presetId: spec.presetId || 'custom', dpi: spec.dpi || p0.page.dpi };
    if (Math.min(w, hh) < (page.unit === 'px' ? 480 : 300)) return plain.page(spec, o);     // too small to lay out a menu
    const ok = link.commit(r.menu, { page, pageSet: true, sample: !r.custom, done: () => tell(page) }); if (ok) tell(page); store.emit('menu');
  };
  const tell = page => { const n = link.report ? link.report.left.length : 0; api.overlays.say(`Page size ${page.w} by ${page.h}.`); if (n) api.toast(`${count(n, 'dish does', 'dishes do')} not fit on this size. Open Dishes to fix it.`, { kind: 'err', ms: 7000 }); };
  link.goTo = page => A.setPage({ w: page.w, h: page.h, unit: page.unit, presetId: page.id, dpi: page.dpi });

  // Before a download: dishes that are not on the page, and sample text that was never replaced.
  link.guard = next => {
    flush(); const p = P(), r = read(p); if (!r.tpl || r.stale) return next();
    const left = r.base.report.left || [], sample = r.custom ? FIELDS.slice(0, 2).concat('footer').filter(f => r.menu[f].trim() && MENU_TEMPLATES.some(t => t.sample[f] === r.menu[f])).map(f => r.menu[f]) : [];
    const key = JSON.stringify([left.map(x => x.id), sample]); if ((!left.length && !sample.length) || link.okExport === key) return next();
    const more = left.length ? roomier(r.tpl, r.stored, p.page) : null;
    const body = h('div', { class: 'mn-dlg' }, left.length ? [h('p', {}, `${left.length === 1 ? 'This dish does' : `These ${left.length} dishes do`} not fit at a readable size, so ${left.length === 1 ? 'it is' : 'they are'} not on the page:`), h('ul', { class: 'mn-left' }, left.slice(0, 8).map(x => h('li', {}, x.name || 'Dish without a name')), left.length > 8 ? h('li', {}, `and ${left.length - 8} more`) : null)] : null,
      sample.length ? h('p', {}, `Sample text is still on the page: ${listNames(sample.map(s => `"${s.replace(/\.$/, '')}"`))}.`) : null);
    const edit = c => { c(); api.openPanel('dishes'); }, anyway = c => { link.okExport = key; c(); next(); };
    api.dialog({ title: left.length ? `${count(left.length, 'dish is', 'dishes are')} missing from this page` : 'Replace the sample text first?', body,
      actions: [{ label: left.length ? 'Export without them' : 'Export as it is', onClick: anyway }, more && more.fits ? { label: `Use ${short(more.page.label)}`, primary: true, onClick: c => { c(); link.goTo(more.page); } } : { label: 'Open Dishes', primary: true, onClick: edit }] });
  };
  api.container.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('.st-dl'); if (!b) return;
    let now = true, pass = false; link.guard(() => { if (now) pass = true; else api.openExport(); }); now = false; if (!pass) { e.stopPropagation(); e.preventDefault(); }
  }, true);
  window.addEventListener('pagehide', flush);
  return link;
}

// ==================================================================== the Dishes tab
function dishesTab(panel, api) {
  const link = attach(api), store = api.store, root = panel.getRootNode();
  let menu = null, info = null, dirty = false, shut = new Set(), open = new Set(), sayFit = '';
  const box = h('div', { class: 'mn' }), status = h('div', { class: 'mn-status', role: 'group', 'aria-label': 'Does the menu fit the page' }), top = h('div', { class: 'mn-top' }), form = h('div', { class: 'mn-form' });
  box.append(status, top, form); panel.append(box);
  const visible = () => box.offsetParent !== null;

  // ---- reading and writing
  function load() { info = read(store.project); menu = info.menu ? cleanMenu(info.menu) : BLANK_MENU(); dirty = false; }
  const isBlank = () => !info.tpl;
  function put(o = {}) {
    dirty = false; later.cancel();
    const ok = link.commit(menu, { ...o, done: () => { load(); render(); }, drop: () => { load(); render(); } });
    if (ok) { info = read(store.project); paintStatus(); paintTop(); }
    return ok;
  }
  let lastKey = '';
  const later = debounce(() => { if (dirty) put({ key: lastKey }); }, 260);
  const typed = key => { if (lastKey !== key && dirty) put({ key: lastKey }); lastKey = key; dirty = true; later(); };
  link.before.push(() => { if (dirty) put({ key: lastKey }); });
  const change = (fn, focus, msg) => { if (dirty) put({ key: lastKey }); fn(menu); menu = cleanMenu(menu); const ok = put(); render(focus); if (msg && ok) api.overlays.say(msg); return ok; };

  // ---- focus survives a redraw of the form
  const active = () => { const a = root.activeElement; return a && box.contains(a) ? a : null; };
  const at = key => box.querySelector(`[data-k="${key}"]`);
  function render(focus) {
    const a = active(), key = focus || (a && a.dataset.k), sel = !focus && a && 'selectionStart' in a && a.type !== 'number' ? [a.selectionStart, a.selectionEnd] : null, sc = panel.scrollTop;
    form.replaceChildren(placeCard(), listCard(), priceCard(), smallCard()); paintTop(); paintStatus(); panel.scrollTop = sc;
    if (key) { const n = at(key); if (n) { n.focus({ preventScroll: !focus }); if (sel) try { n.setSelectionRange(...sel); } catch (e) { /* not a text field */ } if (focus) n.scrollIntoView({ block: 'nearest' }); } }
  }
  const field = (key, label, value, onInput, o = {}) => { const f = textInput({ label, value, maxlength: o.max, multiline: o.rows, rows: o.rows, placeholder: o.placeholder, hideLabel: o.hideLabel, onInput: v => { onInput(v.replace(/\n/g, ' ')); typed(key); } }); f.input.dataset.k = key; f.input.addEventListener('change', () => { if (dirty) put({ key }); }); if (o.cls) f.input.className += ' ' + o.cls; f.input.addEventListener('keydown', e => e.stopPropagation()); return f; };
  const card = (title, ...kids) => h('section', { class: 'st-sec' }, h('h3', { class: 'st-sec-h' }, title), ...kids);
  const small = (icon, label, fn, o = {}) => btn({ icon, label, disabled: o.disabled, cls: 'st-btn-quiet mn-b' + (o.cls ? ' ' + o.cls : ''), pressed: o.pressed, onClick: fn });

  // ---- status: does it fit, how large is the text
  function paintStatus() {
    const page = store.project.page, add = (...n) => status.replaceChildren(...n.filter(Boolean)); let state = '';
    status.className = 'mn-status';
    if (isBlank()) {
      const b = h('button', { type: 'button', class: 'st-cta st-cta-primary st-cta-sm' }, 'Choose a template'); b.addEventListener('click', () => api.openPanel('templates'));
      add(h('p', {}, 'This page is blank. Choose a template and your dishes are laid out for you.'), b); status.classList.add('mn-warn'); return;
    }
    const pg = MENU_PAGES.find(p => p.id === page.presetId), where = pg ? short(pg.label) : 'this page', px = page.unit === 'px';
    let r; try { r = drawing(info.tpl, info.custom ? info.menu : null, page).report; } catch (e) { return; }
    const left = r.left || [], n = r.total, off = menu.sections.filter(s => s.off).length, size = v => (px ? `${Math.round(v)} px` : `${(Math.round(v * 2) / 2)} pt`), desc = hasDesc(menu) && r.descPt, text = desc || r.namePt;
    const swap = m => { const b = h('button', { type: 'button', class: 'st-cta st-cta-primary st-cta-sm' }, `Use ${short(m.page.label)}`); b.addEventListener('click', () => { link.goTo(m.page); load(); render(); const s = status.querySelector('button'); (s || at('name') || status).focus?.(); }); return b; };
    if (left.length) {
      const m = roomier(info.tpl, info.menu, page); state = 'left'; status.classList.add('mn-bad');
      add(h('p', {}, h('strong', {}, `${count(left.length, 'dish does', 'dishes do')} not fit on ${where}. `), `${listNames(left.map(x => x.name || 'a dish without a name'))}. ${left.length === 1 ? 'It stays' : 'They stay'} in your list.`),
        m ? h('p', {}, m.fits ? `${short(m.page.label)} holds the whole list at a readable size.` : `${short(m.page.label)} holds all but ${m.left}. Hide a section below to print the rest separately.`) : h('p', {}, `Hide some sections with the eye button, export, then show them again and export a second ${px ? 'screen' : 'page'}.`), m ? swap(m) : null);
    } else if (!r.comfy && n) {
      const m = roomier(info.tpl, info.menu, page); state = 'small'; status.classList.add('mn-warn');
      add(h('p', {}, h('strong', {}, `All ${count(n, 'dish', 'dishes')} fit, but the text is small. `), `${desc ? 'Descriptions' : 'Dish names'} are ${size(text)}.${m && m.fits ? ` ${short(m.page.label)} gives them more room.` : ''}`), m && m.fits ? swap(m) : null);
    } else {
      state = 'ok'; add(h('p', {}, ic('check'), h('span', {}, n ? `${n === 1 ? 'Your dish fits' : `All ${n} dishes fit`} on ${where}. Dish names are ${size(r.namePt || text)}${desc ? `, descriptions ${size(desc)}` : ''}.` : 'Add your first dish below.', off ? ` ${count(off, 'section is', 'sections are')} hidden.` : '')));
    }
    if (info.hand.restyled + info.hand.removed) {
      const b = h('button', { type: 'button', class: 'st-btn st-btn-link mn-tidy' }, 'Reset the layout'); b.addEventListener('click', () => { if (dirty) put({ key: lastKey }); link.commit(menu, { clean: true, sample: !info.custom, done: () => { load(); render(); } }); load(); render(); api.toast('Layout reset. Your dishes and anything you added stay.', { action: { label: 'Undo', onClick: () => api.undo() }, ms: 6000 }); });
      status.append(h('p', { class: 'mn-hand' }, 'Your own changes to colors and positions are kept when the list changes. ', b));
    }
    // spoken only when the answer changes, not after every key
    const now = state + left.length; if (sayFit && sayFit !== now) api.overlays.say(status.querySelector('p').textContent); sayFit = now;
  }

  // ---- paste, copy, sample note
  function paintTop() {
    const paste = h('button', { type: 'button', class: 'st-cta st-cta-sm ' + (info.custom ? 'st-cta-quiet' : 'st-cta-primary'), 'data-k': 'paste', 'aria-haspopup': 'dialog' }, ic('clipboard'), 'Paste a list'); paste.addEventListener('click', openPaste);
    const kids = [];
    const copy = !info.custom ? readCopy() : null;
    if (!info.custom) {
      const empty = h('button', { type: 'button', class: 'st-cta st-cta-quiet st-cta-sm' }, 'Start empty'); empty.addEventListener('click', () => { const s = menu; change(m => { Object.assign(m, BLANK_MENU(), { cur: s.cur, pos: s.pos, style: s.style }); }, 'name'); });
      kids.push(h('p', { class: 'mn-note' }, info.tpl ? 'These are sample dishes. Type over them, paste your own list, or start empty.' : 'Type your dishes below or paste a list you already have.'), h('div', { class: 'mn-row' }, paste, info.tpl ? empty : null));
      if (copy && allDishes(copy).some(d => d.name.trim())) {
        const n = allDishes(copy).length, use = h('button', { type: 'button', class: 'st-cta st-cta-quiet st-cta-sm mn-last' }, ic('undo'), h('span', {}, `Use your last list${copy.name.trim() ? ` from ${copy.name.trim()}` : ''}, ${count(n, 'dish', 'dishes')}`));
        use.addEventListener('click', () => change(m => { Object.assign(m, copy); }, 'name', 'Your last list is back.')); kids.push(use);
      }
    } else {
      const cp = h('button', { type: 'button', class: 'st-cta st-cta-quiet st-cta-sm' }, ic('copy'), 'Copy list');
      cp.addEventListener('click', async () => { try { await navigator.clipboard.writeText(menuToText(menu)); api.toast('List copied as text. Paste it anywhere, or back into Paste a list.'); } catch (e) { const ta = h('textarea', { class: 'st-input', rows: 10, readonly: true, 'aria-label': 'Your list as text' }); ta.value = menuToText(menu); api.dialog({ title: 'Your list as text', body: h('div', { class: 'mn-dlg' }, h('p', {}, 'Select the text and copy it.'), ta), actions: [{ label: 'Done', primary: true }] }); ta.select(); } });
      kids.push(h('div', { class: 'mn-row' }, paste, cp));
    }
    const had = active(); const k = had && top.contains(had) ? had.dataset.k : ''; top.replaceChildren(...kids); if (k && at(k)) at(k).focus({ preventScroll: true });
  }

  // ---- the parts of the form
  const placeCard = () => card('Your place', h('div', { class: 'mn-stack' }, field('name', 'Name at the top', menu.name, v => { menu.name = v; }, { max: 80 }).el, field('tagline', 'Line under the name', menu.tagline, v => { menu.tagline = v; }, { max: 160 }).el));

  function listCard() {
    const n = menu.sections.length, wrap = h('div', { class: 'mn-list' }, menu.sections.map((s, i) => sectionEl(s, i, n)));
    const add = h('button', { type: 'button', class: 'st-cta st-cta-quiet st-cta-sm mn-wide', 'data-k': 'add-sec' }, ic('plus'), 'Add a section');
    add.addEventListener('click', () => { if (menu.sections.length >= LIMITS.sections) { api.toast(`A menu can have up to ${LIMITS.sections} sections.`, { kind: 'err' }); return; } const id = newId(); change(m => { m.sections.push({ id, name: '', note: '', off: false, dishes: [{ id: newId(), name: '', desc: '', price: '', tags: [] }] }); }, id + ':name'); });
    const allShut = n > 0 && menu.sections.every(s => shut.has(s.id)), fold = n > 1 ? h('button', { type: 'button', class: 'st-btn mn-fold', 'data-k': 'fold' }, allShut ? 'Open all sections' : 'Close all sections') : null;
    if (fold) fold.addEventListener('click', () => { if (allShut) shut.clear(); else menu.sections.forEach(s => shut.add(s.id)); render('fold'); });
    return h('section', { class: 'st-sec' }, h('div', { class: 'mn-h' }, h('h3', { class: 'st-sec-h' }, 'Dishes'), fold), wrap, add, h('p', { class: 'st-hint' }, 'Press Enter to go to the next box. Alt with the up or down arrow moves a dish.'));
  }
  const addDish = (s, at0) => { if (allDishes(menu).length >= LIMITS.dishes) { api.toast(`A menu can have up to ${LIMITS.dishes} dishes.`, { kind: 'err' }); return; } const id = newId(); shut.delete(s.id); change(m => { m.sections.find(x => x.id === s.id).dishes.splice(at0, 0, { id, name: '', desc: '', price: '', tags: [] }); }, id + ':name'); };
  const move = (arr, i, by) => { const [x] = arr.splice(i, 1); arr.splice(i + by, 0, x); };

  function sectionEl(s, i, n) {
    const closed = shut.has(s.id), body = 'mnb-' + s.id, title = s.name.trim() || `Section ${i + 1}`, live = () => menu.sections.find(x => x.id === s.id);
    const nameF = field(s.id + ':name', `Section ${i + 1} name`, s.name, v => { live().name = v; }, { max: 80, hideLabel: true, cls: 'mn-in mn-sec-name', placeholder: 'Section name, like Starters' });
    const tog = small(closed ? 'chevR' : 'chevD', `${closed ? 'Open' : 'Close'} ${title}`, () => { if (closed) shut.delete(s.id); else shut.add(s.id); render(s.id + ':tog'); }); tog.dataset.k = s.id + ':tog'; tog.setAttribute('aria-expanded', String(!closed)); tog.setAttribute('aria-controls', body);
    const up = small('up', `Move ${title} up`, () => change(m => move(m.sections, i, -1), i > 1 ? s.id + ':up' : s.id + ':down', `${title} moved up.`), { disabled: i === 0 }); up.dataset.k = s.id + ':up';
    const dn = small('down', `Move ${title} down`, () => change(m => move(m.sections, i, 1), i < n - 2 ? s.id + ':down' : s.id + ':up', `${title} moved down.`), { disabled: i === n - 1 }); dn.dataset.k = s.id + ':down';
    const eye = small(s.off ? 'eyeoff' : 'eye', `Show ${title} on the page`, () => change(m => { const x = m.sections[i]; x.off = !x.off; }, s.id + ':eye', s.off ? `${title} is back on the page.` : `${title} is hidden. It stays in your list.`), { pressed: !s.off }); eye.dataset.k = s.id + ':eye';
    const del = small('trash', `Delete ${title} and its ${count(s.dishes.length, 'dish', 'dishes')}`, () => { const keep = deepClone(live()); change(m => { m.sections.splice(i, 1); }, menu.sections[i + 1] ? menu.sections[i + 1].id + ':name' : 'add-sec'); api.toast(`${title} deleted.`, { ms: 7000, action: { label: 'Undo', onClick: () => change(m => { if (!m.sections.some(x => x.id === keep.id)) m.sections.splice(i, 0, keep); }, keep.id + ':name') } }); }, { cls: 'mn-del' });
    const more = h('button', { type: 'button', class: 'st-btn mn-add', 'data-k': s.id + ':add' }, ic('plus'), h('span', {}, 'Add a dish'), h('span', { class: 'st-sr' }, ` to ${title}`)); more.addEventListener('click', () => addDish(s, live().dishes.length));
    nameF.input.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); const d = live().dishes[0]; if (d) { shut.delete(s.id); if (closed) render(d.id + ':name'); else at(d.id + ':name').focus(); } else addDish(s, 0); } });
    return h('div', { class: 'mn-sec' + (s.off ? ' mn-off' : ''), role: 'group', 'aria-label': title },
      h('div', { class: 'mn-sec-h' }, tog, nameF.input, h('span', { class: 'mn-n' }, closed ? String(s.dishes.length) : ''), eye),
      closed ? null : h('div', { class: 'mn-sec-b', id: body },
        field(s.id + ':note', `Note for ${title}`, s.note, v => { live().note = v; }, { max: 240, hideLabel: true, cls: 'mn-in mn-sec-note', placeholder: 'Note, like Served until 11 (optional)' }).el,
        h('ul', { class: 'mn-dishes' }, s.dishes.map((d, j) => dishEl(s, d, j))),
        h('div', { class: 'mn-sec-f' }, more, h('span', { class: 'mn-grow' }), up, dn, del)));
  }

  function dishEl(s, d, j) {
    const nm = d.name.trim() || `dish ${j + 1}`, isOpen = open.has(d.id), live = () => { const x = menu.sections.find(y => y.id === s.id); return x && x.dishes.find(y => y.id === d.id); }, secNow = () => menu.sections.find(x => x.id === s.id);
    const step = by => { const k = secNow().dishes.findIndex(x => x.id === d.id); if (k + by < 0 || k + by >= secNow().dishes.length) return; const f = active(), key = f && f.dataset.k; change(m => move(m.sections.find(x => x.id === s.id).dishes, k, by), key || d.id + ':name', `${nm} moved ${by < 0 ? 'up' : 'down'}, now ${k + by + 1} of ${s.dishes.length}.`); };
    const name = field(d.id + ':name', `Dish ${j + 1} name`, d.name, v => { live().name = v; }, { max: 120, hideLabel: true, cls: 'mn-in mn-name', placeholder: 'Dish' });
    const price = field(d.id + ':price', `Price of ${nm}`, d.price, v => { live().price = typedPrice(v); }, { max: 40, hideLabel: true, cls: 'mn-in mn-price', placeholder: 'Price' });
    name.input.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); at(d.id + ':price').focus(); } });
    price.input.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); const l = secNow().dishes, k = l.findIndex(x => x.id === d.id), nx = l[k + 1]; if (dirty) put({ key: lastKey }); if (nx) at(nx.id + ':name').focus(); else addDish(s, l.length); } });
    [name.input, price.input].forEach(n => n.addEventListener('keydown', e => { if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) { e.preventDefault(); step(e.key === 'ArrowUp' ? -1 : 1); } }));
    const tog = small(isOpen ? 'chevU' : 'chevD', `Description, labels and more for ${nm}`, () => { if (isOpen) open.delete(d.id); else open.add(d.id); render(isOpen ? d.id + ':tog' : d.id + ':desc'); }); tog.dataset.k = d.id + ':tog'; tog.setAttribute('aria-expanded', String(isOpen));
    const sub = !isOpen && (d.desc.trim() || d.tags.length) ? h('div', { class: 'mn-sub' }, h('span', {}, d.desc), d.tags.length ? h('span', { class: 'mn-tags' }, d.tags.join(' ')) : null) : null;
    const row = h('li', { class: 'mn-dish' + (isOpen ? ' mn-open' : ''), 'data-dish': d.id }, h('div', { class: 'mn-line' }, name.input, price.input, tog), sub);
    if (isOpen) {
      const desc = field(d.id + ':desc', 'Description', d.desc, v => { live().desc = v; }, { max: 400, rows: 2 });
      const chips = h('div', { class: 'mn-chips', role: 'group', 'aria-label': `Labels for ${nm}` }, TAGS.map(([id, label]) => { const b = h('button', { type: 'button', class: 'st-chip', 'aria-pressed': String(d.tags.includes(id)), 'data-k': `${d.id}:t${id}` }, h('b', {}, id), ' ' + label); b.addEventListener('click', () => change(() => { const x = live(); x.tags = x.tags.includes(id) ? x.tags.filter(t => t !== id) : [...x.tags, id]; })); return b; }));
      const up = small('up', `Move ${nm} up`, () => step(-1), { disabled: j === 0 }), dn = small('down', `Move ${nm} down`, () => step(1), { disabled: j === s.dishes.length - 1 }); up.dataset.k = d.id + ':up'; dn.dataset.k = d.id + ':down';
      const del = small('trash', `Delete ${nm}`, () => { const keep = deepClone(live()), l = s.dishes, nx = l[j + 1] || l[j - 1]; change(m => { m.sections.find(x => x.id === s.id).dishes.splice(j, 1); }, nx ? nx.id + ':name' : s.id + ':add'); api.toast(`${d.name.trim() || 'Dish'} deleted.`, { ms: 7000, action: { label: 'Undo', onClick: () => change(m => { const x = m.sections.find(y => y.id === s.id) || m.sections[0]; if (x && !x.dishes.some(y => y.id === keep.id)) x.dishes.splice(j, 0, keep); }, keep.id + ':name') } }); }, { cls: 'mn-del' });
      const sect = menu.sections.length > 1 ? selectBox({ label: `Section for ${nm}`, hideLabel: true, value: s.id, options: menu.sections.map((x, k) => ({ v: x.id, t: 'In ' + (x.name.trim() || `Section ${k + 1}`) })), onChange: v => change(m => { const from = m.sections.find(x => x.id === s.id), to = m.sections.find(x => x.id === v), k = from.dishes.findIndex(x => x.id === d.id); to.dishes.push(...from.dishes.splice(k, 1)); shut.delete(v); }, d.id + ':name', `${nm} moved.`) }).sel : null;
      row.append(h('div', { class: 'mn-more' }, desc.el, h('div', {}, h('div', { class: 'st-lab' }, 'Labels'), chips), h('div', { class: 'mn-sec-f' }, sect || h('span', { class: 'mn-grow' }), up, dn, del)));
    }
    return row;
  }

  function priceCard() {
    const cur = selectBox({ label: 'Currency', value: menu.cur, options: CURRENCIES.map(([v, t]) => ({ v, t })), onChange: v => change(m => { m.cur = v; }) }); cur.sel.dataset.k = 'cur';
    const pos = selectBox({ label: 'Symbol goes', value: menu.pos, options: [{ v: 'before', t: 'Before the price' }, { v: 'after', t: 'After the price' }], onChange: v => change(m => { m.pos = v; }) }); pos.sel.dataset.k = 'pos';
    const sty = selectBox({ label: 'How prices look', value: menu.style, options: PRICE_STYLES.map(([v, t]) => ({ v, t })), onChange: v => change(m => { m.style = v; }) }); sty.sel.dataset.k = 'style';
    const any = allDishes(menu).find(d => /\d/.test(d.price));
    return card('Prices', h('div', { class: 'mn-stack' }, h('div', { class: 'mn-two' }, cur.el, pos.el), sty.el, h('p', { class: 'st-hint' }, any ? `${any.price} prints as ${priceText(any.price, menu)}. ` : '', 'Two sizes work too: type 6 / 9. Words like Market price print as typed.')));
  }
  function smallCard() {
    const key = switchRow({ label: 'Print what the labels mean, like V vegetarian', value: menu.showKey, onChange: v => change(m => { m.showKey = v; }) }); key.input.dataset.k = 'key';
    return card('Small print', h('div', { class: 'mn-stack' }, field('allergy', 'Allergy note', menu.allergy, v => { menu.allergy = v; }, { max: 300, rows: 3 }).el, field('footer', 'Address, hours or service charge', menu.footer, v => { menu.footer = v; }, { max: 300, rows: 2 }).el, key.el));
  }

  // ---- paste a list
  function openPaste() {
    if (dirty) put({ key: lastKey });
    const sample = !info.custom, blank = !allDishes(menu).some(d => d.name.trim()), fresh = sample || blank; let got = null, d;
    const ta = h('textarea', { class: 'st-input mn-ta', rows: 8, id: uidl('mnp'), spellcheck: 'false', placeholder: 'Starters\nTomato soup, slow roasted, 6.50\nCrab cakes, lime mayo, 11 (GF)\n\nMains\nHalf chicken, lemon and thyme, 17' });
    const nameIn = textInput({ label: 'Name of your place', value: sample ? '' : menu.name, maxlength: 80 });
    const file = h('input', { type: 'file', accept: '.csv,.txt,.tsv,text/plain,text/csv', class: 'st-file', tabindex: '-1', 'aria-hidden': 'true' });
    const pick = h('button', { type: 'button', class: 'st-btn st-btn-bordered' }, ic('file'), h('span', {}, 'Open a text or CSV file')); pick.addEventListener('click', () => file.click());
    file.addEventListener('change', async () => { const f = file.files[0]; file.value = ''; if (!f) return; if (f.size > 2e6 || /\.(xlsx?|docx?|pdf|numbers|pages)$/i.test(f.name)) { sum.textContent = 'That file cannot be read here. Save it as CSV or plain text, or copy the text and paste it above.'; return; } ta.value = await f.text(); look(); });
    const sum = h('p', { class: 'mn-sum', role: 'status' }), prev = h('div', { class: 'mn-prev', tabindex: '0', role: 'region', 'aria-label': 'How the list was read' });
    const cur = () => { const t = ta.value, hit = ['€', '£', '¥', '$'].filter(c => t.includes(c)); return hit.length === 1 && !(hit[0] === '$' && menu.cur.includes('$')) ? hit[0] : null; };
    const look = () => {
      got = ta.value.trim() ? parseList(ta.value) : null; const n = got ? got.dishes : 0, view = { ...menu, cur: cur() || menu.cur };
      sum.textContent = !got ? '' : n ? `Found ${count(n, 'dish', 'dishes')} in ${count(got.sections.length, 'section')}.${got.noPrice ? ` ${count(got.noPrice, 'dish has', 'dishes have')} no price.` : ''}${n > LIMITS.dishes ? ` Only the first ${LIMITS.dishes} can be used.` : ''}` : 'No dishes found. Put each dish on its own line with the price at the end.';
      prev.hidden = !n; prev.replaceChildren(...(got ? got.sections.map(s => h('div', {}, h('h4', {}, s.name || 'No section name'), s.note ? h('p', { class: 'mn-pnote' }, s.note) : null, h('ul', {}, s.dishes.map(x => h('li', {}, h('span', {}, h('b', {}, x.name || 'No name'), x.desc ? ` ${x.desc}` : '', x.tags.length ? h('i', {}, ' ' + x.tags.join(' ')) : null), h('span', { class: x.price ? 'mn-pp' : 'mn-pp mn-np' }, x.price ? priceText(x.price, view) : 'no price')))))) : []));
      d.el.querySelectorAll('.st-dlg-foot .st-cta').forEach((b, i) => { if (i || fresh) b.disabled = !n; }); if (!fresh) d.el.querySelector('.st-dlg-foot .st-cta').disabled = !n;
    };
    const use = add => close => {
      const c = cur(), nm = nameIn.input.value; close();
      const ok = change(m => { if (c) m.cur = c; m.sections = add ? [...m.sections, ...got.sections] : got.sections; if (sample) { m.tagline = ''; m.footer = ''; } if (fresh) m.name = nm; }, 'name');
      if (ok) api.toast(add ? `${count(got.dishes, 'dish', 'dishes')} added.` : `Your list is on the page: ${count(got.dishes, 'dish', 'dishes')}.`, { ms: 6000, action: { label: 'Undo', onClick: () => api.undo() } });
    };
    d = api.dialog({ title: 'Paste a list', cls: 'mn-paste', body: h('div', { class: 'mn-dlg' }, fresh ? nameIn.el : null, h('div', { class: 'st-nf st-nf-wide' }, h('label', { class: 'st-lab', for: ta.id }, 'Your dishes'), ta), h('p', { class: 'st-hint' }, 'One dish per line with the price at the end. Leave an empty line above each section name. Copying from a spreadsheet or an old menu works too.'), h('div', { class: 'mn-row' }, pick, file), sum, prev),
      actions: fresh ? [{ label: 'Cancel', onClick: c => c() }, { label: 'Use this list', primary: true, onClick: use(false) }] : [{ label: 'Add to the end', onClick: use(true) }, { label: 'Replace my dishes', primary: true, onClick: use(false) }] });
    ta.addEventListener('input', debounce(look, 120)); look(); if (fresh) { const c = d.el.querySelector('.st-dlg-foot .st-cta'); c.disabled = false; } (fresh ? nameIn.input : ta).focus();
  }

  // ---- the page changed somewhere else: text typed on the canvas, undo, a new template
  const sync = () => {
    if (dirty || link.own || !visible()) return; const before = menu, was = info; load();
    if (!sameList(before, menu) || was.custom !== info.custom || was.tpl !== info.tpl) { if (info.custom) saveCopy(menu); render(); } else paintStatus();
  };
  const soon = debounce(sync, 80);
  api.on('change', x => { if (!x || x.kind === 'live' || link.own) return; soon(); });
  api.on('menu', soon); api.on('panel', id => { if (id === 'dishes') { dirty = false; load(); render(); } });
  api.on('selection', ids => {
    box.querySelectorAll('.mn-hit').forEach(n => n.classList.remove('mn-hit')); const m = ids.length === 1 && /^d-(\w+)-/.exec(ids[0]); if (!m || !visible()) return;
    const s = menu.sections.find(x => x.dishes.some(d => d.id === m[1])); if (s && shut.has(s.id)) { shut.delete(s.id); render(); }
    const n = box.querySelector(`[data-dish="${m[1]}"]`); if (n) { n.classList.add('mn-hit'); n.scrollIntoView({ block: 'nearest' }); }
  });
  load(); render();
}

// ==================================================================== the Print guide tab
function guideTab(panel, api) {
  attach(api);
  const sizes = h('div'), type = h('p', { class: 'st-hint' }), print = h('div'), screen = h('div');
  const sec = (title, ...kids) => h('section', { class: 'st-sec' }, h('h3', { class: 'st-sec-h' }, title), ...kids), p = t => h('p', { class: 'st-hint' }, t);
  const safe = h('button', { type: 'button', class: 'st-cta st-cta-quiet st-cta-sm' }, ic('focus'), 'Show or hide safe margins');
  safe.addEventListener('click', () => { const on = !api.canvas.settings.safe; api.canvas.setSetting('safe', on); api.store.emit('view'); api.toast(on ? 'Safe margins shown. Keep text inside them.' : 'Safe margins hidden'); });
  print.append(sec('At home or in the office', p('Turn off bleed in the download options, then print the PDF at 100% (actual size) with "fit to page" off. Paper of 100 to 120 lb text weight (150 to 180 gsm) feels like a menu and holds up on the table.'), p('A matte laminate or a menu cover keeps it clean. Glossy laminate reflects lamps and is hard to read at night.')),
    sec('At a print shop', p('Send the PDF with bleed and crop marks turned on in the download options. Bleed adds 0.125 in of background past the edge, so no white line shows after cutting.'), safe),
    sec('A QR code to your online menu', p('Add one from Elements. Keep it at least 0.8 in wide, dark on light, and scan it with your phone before you print.')));
  screen.append(sec('On a TV or tablet', p('Download the PNG at 1920 x 1080, copy it to a USB stick or your screen app, and set the picture to fill the screen. Turn off the TV setting called overscan if the edges are cut off.'), p('Stand where your guests stand. If you cannot read the prices from there, hide a section in Dishes and use a second screen.')));
  panel.append(sec('Your sizes', sizes), sec('Text size', type), print, screen, sec('Allergies', p('Ask your kitchen before you mark a dish as gluten free, vegan or nut free. The labels in Dishes only print what you choose.')));
  const paint = () => {
    const pr = api.project(), pg = pr.page, px = pg.unit === 'px', r = read(pr), rep = r.base && r.base.report, f = v => (px ? `${Math.round(v)} px` : `${Math.round(v * 2) / 2} pt`);
    print.hidden = px; screen.hidden = !px;
    sizes.replaceChildren(p(px ? `Your menu is ${Math.round(pg.w)} x ${Math.round(pg.h)} pixels. You can download these picture sizes:` : `Your page is ${(pg.w / 100).toFixed(2).replace(/\.?0+$/, '')} x ${(pg.h / 100).toFixed(2).replace(/\.?0+$/, '')} inches. The PDF is vector and stays sharp. You can also download these picture sizes:`),
      h('ul', { class: 'st-pg-list' }, exportSizes(pr).map(s => h('li', {}, h('strong', {}, s.base), h('span', {}, `${s.pxW} x ${s.pxH} px${px ? '' : `, ${s.dpi} dpi`}${s.capped ? ' (reduced to fit your browser)' : ''}`)))));
    type.textContent = rep && rep.namePt ? `Dish names are ${f(rep.namePt)}${rep.descPt && hasDesc(r.menu) ? ` and descriptions ${f(rep.descPt)}` : ''}. ${px ? 'Text under 20 px is hard to read across a counter.' : 'Books are set at about 10 pt. For a dim room, keep both at 9 pt or more.'}` : 'Choose a template to see how large your text prints.';
  };
  const soon = debounce(paint, 150); paint(); api.on('change', d => { if (d && d.kind !== 'live') soon(); }); api.on('panel', id => { if (id === 'guide') paint(); });
}

// ==================================================================== mockups for the Preview dialog
const box = (p, W, H) => { const k = Math.min(W / p.page.w, H / p.page.h); return { w: p.page.w * k, h: p.page.h * k }; };
const sheet = (u, x, y, w, hh, f) => `<g filter="url(#${f})"><rect x="${x}" y="${y}" width="${w}" height="${hh}" fill="#fff"/><image href="${u}" x="${x}" y="${y}" width="${w}" height="${hh}" preserveAspectRatio="xMidYMid meet"/></g>`;
function onTable(svg, p) {
  const u = dataUrl(svg), px = p.page.unit === 'px', b = box(p, px ? 560 : 420, px ? 380 : 580), x = 500 - b.w / 2, y = 350 - b.h / 2;
  let grain = ''; for (let i = 0; i < 8; i++) grain += `<rect x="${i * 150 - 20}" width="148" height="700" fill="${['#7B5A3E', '#745338', '#80604A', '#775639', '#6F4F35', '#7D5C41', '#735237', '#7B5A3E'][i]}"/><path d="M${i * 150 + 30} 0C${i * 150 + 44} 200 ${i * 150 + 16} 420 ${i * 150 + 34} 700M${i * 150 + 92} 0C${i * 150 + 80} 260 ${i * 150 + 108} 480 ${i * 150 + 90} 700" fill="none" stroke="#5B3F29" stroke-opacity=".28" stroke-width="2"/>`;
  const plate = (cx, cy, r) => `<g filter="url(#mt)"><circle cx="${cx}" cy="${cy}" r="${r}" fill="#F4F6F4"/></g><circle cx="${cx}" cy="${cy}" r="${r * .7}" fill="#E9EDEA"/><circle cx="${cx}" cy="${cy}" r="${r * .66}" fill="#F8FAF8"/>`;
  return sceneEl({ w: 1150, h: 700, label: px ? 'Menu on a tablet lying on a restaurant table' : 'Menu lying on a restaurant table next to a plate and a glass', body: `<defs>
    <filter id="ms" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="0" dy="14" stdDeviation="12" flood-color="#1E1208" flood-opacity=".5"/></filter><filter id="mt" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="0" dy="8" stdDeviation="8" flood-color="#1E1208" flood-opacity=".45"/></filter></defs>
    <rect width="1150" height="700" fill="#735237"/>${grain}<g transform="translate(75)">
    ${plate(10, 590, 190)}<g filter="url(#mt)" fill="#D9DEE3"><path d="M250 330h9v250a7 7 0 0 1-14 0V420c-10-6-14-16-14-30v-60h6v54h4v-54h5v54h4z"/></g>
    <g filter="url(#mt)"><circle cx="905" cy="120" r="66" fill="#DDE7EA" fill-opacity=".55"/><circle cx="905" cy="120" r="56" fill="#EAF2F4" fill-opacity=".5" stroke="#fff" stroke-opacity=".8" stroke-width="3"/></g><circle cx="905" cy="120" r="44" fill="#BFD6DC" fill-opacity=".65"/><path d="M878 100a34 34 0 0 1 26-16" stroke="#fff" stroke-width="5" stroke-linecap="round" fill="none"/>
    ${px ? `<g filter="url(#ms)"><rect x="${x - 26}" y="${y - 26}" width="${b.w + 52}" height="${b.h + 52}" rx="24" fill="#20242B"/></g><image href="${u}" x="${x}" y="${y}" width="${b.w}" height="${b.h}"/>` : `<g transform="rotate(-3 500 350)">${sheet(u, x, y, b.w, b.h, 'ms')}</g>`}</g>` });
}
function onWall(svg, p) {
  const u = dataUrl(svg), px = p.page.unit === 'px', b = box(p, px ? 620 : 380, px ? 350 : 480), x = 500 - b.w / 2, y = px ? 60 : 300 - b.h / 2;
  const tiles = `<pattern id="mw" width="80" height="40" patternUnits="userSpaceOnUse"><rect width="80" height="40" fill="#C9D3CF"/><rect x="1.5" y="1.5" width="77" height="17" rx="2" fill="#E6ECE9"/><rect x="-38.5" y="21.5" width="77" height="17" rx="2" fill="#E1E8E5"/><rect x="41.5" y="21.5" width="77" height="17" rx="2" fill="#E8EEEB"/></pattern>`;
  return sceneEl({ w: 1150, h: 700, label: px ? 'Menu on a screen above a cafe counter' : 'Menu on a clipboard hanging on a tiled wall', body: `<defs>${tiles}<filter id="ms" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="0" dy="12" stdDeviation="10" flood-color="#13201C" flood-opacity=".4"/></filter></defs>
    <rect width="1150" height="700" fill="url(#mw)"/><g transform="translate(75)">
    ${px ? `<g filter="url(#ms)"><rect x="${x - 12}" y="${y - 12}" width="${b.w + 24}" height="${b.h + 24}" rx="6" fill="#15191C"/></g><image href="${u}" x="${x}" y="${y}" width="${b.w}" height="${b.h}"/>
      <rect x="-75" y="560" width="1150" height="140" fill="#34504A"/><rect x="-75" y="544" width="1150" height="22" fill="#5E4330"/><g fill="#4A6A62">${[0, 1, 2, 3, 4, 5].map(i => `<rect x="${i * 192 - 63}" y="586" width="180" height="114" rx="3"/>`).join('')}</g>
      <rect x="120" y="470" width="150" height="74" rx="8" fill="#B8BFC2"/><rect x="132" y="482" width="126" height="26" rx="4" fill="#8E979B"/><rect x="150" y="508" width="10" height="24" fill="#5D666A"/><rect x="228" y="508" width="10" height="24" fill="#5D666A"/>
      <path d="M770 544v-34a10 10 0 0 1 10-10h34a10 10 0 0 1 10 10v34z" fill="#F4F6F4"/><path d="M797 500c-14-40 10-66 30-78-2 34 0 54-30 78zM797 500c-6-30-28-44-46-48 6 28 20 42 46 48z" fill="#3F7A5E"/>`
    : `<circle cx="500" cy="${Math.max(16, y - 74)}" r="7" fill="#5C6A66"/><path d="M500 ${Math.max(16, y - 74)}V${y - 40}" stroke="#5C6A66" stroke-width="4"/><g filter="url(#ms)"><rect x="${x - 20}" y="${y - 34}" width="${b.w + 40}" height="${b.h + 58}" rx="12" fill="#8A6242"/></g>${sheet(u, x, y, b.w, b.h, 'ms')}<rect x="440" y="${y - 44}" width="120" height="34" rx="6" fill="#9BA4A8"/><rect x="452" y="${y - 38}" width="96" height="7" rx="3" fill="#CBD2D5"/>
      <rect x="-75" y="640" width="1150" height="60" fill="#5E4330"/><rect x="-75" y="630" width="1150" height="14" fill="#7A583E"/>`}</g>` });
}

// ==================================================================== config
const FEATURED = 'forno-vesta';
export function menuConfig() {
  const pages = MENU_PAGES, includes = ['Print-ready PDF at the exact size, with bleed and crop marks if you want them', 'PNG and JPG pictures at the size you choose, with honest pixel sizes', 'SVG vector file'];
  const begin = printStart({ kind: 'menu', cats: MENU_CATS, items: MENU_TEMPLATES, pages, defaultPage: 'letter', featured: FEATURED });
  return {
    tool: 'menu', title: 'Menu Maker', pages, defaultPage: 'letter',
    templates: { cats: MENU_CATS, items: MENU_TEMPLATES },
    onReady: api => { attach(api); },
    // the list opens first: typing the dishes is the next step after picking a template
    start: (el, api) => { attach(api); return begin(el, { ...api, openPanel: () => api.openPanel('dishes') }); },
    tabs: ['templates', 'dishes', 'text', 'elements', 'uploads', 'background', 'layers'],
    extraTabs: [{ id: 'dishes', label: 'Dishes', icon: TAB_ICON, mount: dishesTab }, { id: 'guide', label: 'Print guide', icon: GUIDE_ICON, mount: guideTab }],
    mockups: [{ id: 'table', label: 'On the table', render: onTable }, { id: 'wall', label: 'On the wall', render: onWall }],
    products: [{ sku: 'export', price: 0.99, title: 'Download this menu', blurb: 'PDF, PNG, JPG and SVG', formats: ['PDF', 'PNG', 'JPG', 'SVG'], includes }],
    async onExport(sku, api) {
      const link = attach(api);
      link.guard(() => {
        const p = api.project(), r = read(p), own = /^(untitled|new) /i.test(p.name || '') || !p.name ? `${(r.menu && r.menu.name) || ''} menu` : p.name, base = slugify(own, 'menu');
        const std = standardFormats(api, ['pdf', 'png', 'jpg', 'svg'], { defaultSize: 'd300', defaultOn: ['pdf', 'png', 'svg'], bleed: true, cropMarks: false });
        openDownloadDialog(api, { title: 'Download your menu', sku: 'export', filename: base, zipName: base + '-files', formats: std.formats, options: std.options, includes });
      });
    },
  };
}
export const menuTool = { slug: 'menu-maker', config: menuConfig };
export default menuTool;

// ==================================================================== styles, only for this tab (the rest comes from kit-studio.css)
const CSS = `
.studio .mn{display:block}
.studio .mn p{margin:0}
.studio .mn-list~.st-hint{margin-top:10px}
.studio .mn-status{display:grid;gap:8px;justify-items:start;padding:10px 12px;border-radius:10px;background:var(--st-wash);font-size:13px;line-height:1.45;color:var(--st-ink)}
.studio .mn-status p:has(>.st-i){display:flex;gap:8px;align-items:flex-start}
.studio .mn-status .st-i{flex:none;width:18px;height:18px;color:var(--st-ok);margin-top:1px}
.studio .mn-status.mn-warn{background:#FFF6E5}
.studio .mn-status.mn-bad{background:var(--st-err-t);box-shadow:inset 3px 0 0 var(--st-err)}
.studio .mn-status.mn-bad strong{color:var(--st-err)}
.studio .mn-hand{padding-top:8px;border-top:1px solid var(--st-line-d);font-size:12.5px;color:var(--st-slate)}
.studio .mn .mn-tidy{display:inline;height:auto;min-width:0;min-height:0;padding:4px 0;color:var(--st-blue-d);font-size:12.5px;font-weight:650;text-decoration:underline;text-underline-offset:2px}
.studio .mn-top{margin:12px 0 6px}
.studio .mn-note{font-size:13px;color:var(--st-ink);margin-bottom:10px!important}
.studio .mn-row{display:flex;flex-wrap:wrap;gap:8px}
.studio .mn-row .st-cta{flex:1 1 118px;padding:0 10px}
.studio .mn-last{width:100%;margin-top:8px;height:auto;min-height:38px;padding:7px 12px!important;white-space:normal;text-align:left;justify-content:flex-start}
.studio .mn-last .st-i{flex:none}
.studio .mn-stack{display:grid;gap:12px}
.studio .mn-two{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.studio .mn-h{display:flex;align-items:center;margin-bottom:6px;justify-content:space-between;gap:10px}
.studio .mn-h .st-sec-h{margin:0}
.studio .mn .mn-fold{height:30px;min-width:0;padding:0 6px;margin-right:-6px;color:var(--st-blue-d);font-size:12.5px;font-weight:650}
.studio .mn-wide{width:100%;margin-top:14px}
.studio .mn-grow{flex:1}
.studio .mn-sec{padding:4px 0 8px}
.studio .mn-sec+.mn-sec{border-top:1px solid var(--st-line-d);margin-top:10px;padding-top:12px}
.studio .mn-sec-h,.studio .mn-line,.studio .mn-sec-f{display:flex;align-items:center;gap:2px}
.studio .mn-sec-h{margin-left:-8px}
.studio .mn-n:not(:empty){padding:0 6px}
.studio .mn-n{font-size:12.5px;color:var(--st-slate);font-variant-numeric:tabular-nums}
.studio .mn .mn-b{width:32px;min-width:32px;height:34px;padding:0;flex:none}
.studio .mn .mn-b .st-i{width:18px;height:18px}
.studio .mn .mn-b[aria-pressed]{background:transparent;border-color:transparent;box-shadow:none;color:var(--st-slate)}
.studio .mn .mn-b[aria-pressed="false"]{color:var(--st-warn);background:#FFF6E5}
.studio .mn .mn-b[disabled]{opacity:.35}
.studio .mn .mn-del:hover:not([disabled]){color:var(--st-err);background:var(--st-err-t)}
.studio .mn .mn-in{min-height:34px;padding:0 6px;border-color:transparent;border-radius:6px;background:transparent;font-size:14px}
.studio .mn .mn-in:hover{border-color:var(--st-line-d);background:#fff}
.studio .mn .mn-in:focus{border-color:var(--st-blue);background:#fff}
.studio .mn .mn-in::placeholder,.studio .mn-ta::placeholder{color:#6A7391;opacity:1}
.studio .mn .mn-sec-name{flex:1;min-width:0;font-size:15.5px;font-weight:700}
.studio .mn .mn-in:placeholder-shown:not(.mn-sec-note){border-color:var(--st-line-d);background:#fff}
.studio .mn .mn-sec-name:placeholder-shown{font-weight:500;font-size:14px}
.studio .mn .mn-sec-note{font-size:13px;color:var(--st-slate);min-height:30px}
.studio .mn-off .mn-in{color:var(--st-slate);text-decoration:line-through}
.studio .mn-dishes{list-style:none;margin:2px 0 0;padding:0}
.studio .mn-dish{padding:4px 0;border-bottom:1px solid var(--st-line)}
.studio .mn-line{gap:4px}
.studio .mn .mn-name{flex:1;min-width:0;font-weight:600}
.studio .mn .mn-price{flex:none;width:74px;text-align:right;font-variant-numeric:tabular-nums}
.studio .mn-sub{display:flex;gap:8px;align-items:baseline;padding:0 42px 5px 7px;font-size:12.5px;color:var(--st-slate)}
.studio .mn-sub span:first-child{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.studio .mn-tags{flex:none;font-weight:700;font-size:11.5px;color:var(--st-ink)}
.studio .mn-hit{background:var(--st-blue-t);box-shadow:0 0 0 3px var(--st-blue-t)}
.studio .mn-open{background:var(--st-wash);box-shadow:0 0 0 6px var(--st-wash);border-radius:4px;border-bottom:0;margin:10px 0 14px}
.studio .mn-more{display:grid;gap:12px;padding:12px 0 2px}
.studio .mn-more textarea.st-input{min-height:58px}
.studio .mn-chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:6px}
.studio .mn-chips .st-chip{padding:0 10px;font-size:12.5px;font-weight:500}
.studio .mn-chips .st-chip b{font-weight:750}
.studio .mn-sec-f{margin-top:6px}
.studio .mn-sec-f .st-select{flex:1;min-width:0;margin-right:6px}
.studio .mn .mn-add{margin-left:-2px;padding:0 8px 0 4px;color:var(--st-blue-d);font-weight:650;font-size:13.5px}
.studio .mn-dlg{display:grid;gap:12px;font-size:14px;line-height:1.5}
.studio .mn-dlg p{margin:0}
.studio .mn-left{margin:0;padding:0 0 0 18px;columns:2;column-gap:24px;font-weight:600}
.studio .mn-ta{font-size:14px;line-height:1.5;min-height:150px!important}
.studio .mn-sum{font-weight:650}
.studio .mn-sum:empty{display:none}
.studio .mn-prev{max-height:210px;overflow:auto;border:1px solid var(--st-line-d);border-radius:10px;padding:4px 14px 12px}
.studio .mn-prev[hidden]{display:none}
.studio .mn-prev h4{margin:12px 0 2px;font-size:14px;font-weight:700}
.studio .mn-prev ul{list-style:none;margin:0;padding:0}
.studio .mn-prev li{display:flex;justify-content:space-between;gap:16px;padding:5px 0;border-bottom:1px solid var(--st-line);font-size:13px;color:var(--st-slate)}
.studio .mn-prev li b{color:var(--st-ink);font-weight:650}
.studio .mn-prev li i{font-style:normal;font-weight:700;font-size:11.5px;color:var(--st-ink)}
.studio .mn-pnote{font-size:12.5px;color:var(--st-slate)}
.studio .mn-pp{flex:none;color:var(--st-ink);font-variant-numeric:tabular-nums}
.studio .mn-np{color:var(--st-warn)}
.studio.st-m .mn .mn-b{width:44px;min-width:44px;height:44px}
.studio.st-m .mn .mn-in{min-height:44px;font-size:16px}
.studio.st-m .mn .mn-price{width:68px}
.studio.st-m .mn-sub{padding-right:52px}
.studio.st-m .mn .st-cta,.studio.st-m .mn-dlg .st-cta{min-height:44px}
.studio.st-m .mn .mn-fold{height:44px}
.studio.st-m .mn-left{columns:1}
.studio.st-m .mn .mn-tidy{padding:12px 0}
.studio.st-m .mn-paste .st-dlg-foot .st-cta{flex:1;padding:0 10px}
`;
