// Design Studio editor: the download gate UI. Designing is free; every download needs a pass from gate.js.
import { PRICES, getPass, hasAccess, startCheckout, redeemReturn } from './gate.js';
import { renderSVG } from './render.js';
import { h, ic, sizeLabel } from './editor-util.js';
import { memberAccess, memberLine, memberReason, PLANS_URL } from '../../member.js';

const SUPPORT = 'support@ecomswiftllc.com';
const money = n => '$' + Number(n).toFixed(2);
const DEFAULT_PRODUCTS = [{ sku: 'export', price: PRICES.export, title: 'Download this design', formats: ['PNG', 'JPG', 'SVG', 'PDF'] }];

export function createPaywall({ store, cfg, overlays, getApi, runExport }) {
  const products = () => (cfg.products && cfg.products.length ? cfg.products : DEFAULT_PRODUCTS).map(p => ({ ...p, price: p.price ?? PRICES[p.sku] }));
  const pid = () => store.project.id;
  const owned = () => products().filter(p => hasAccess(pid(), p.sku));
  let busy = false;

  async function doExport(sku, close) {
    if (busy) return; busy = true;
    try { if (close) close(); await runExport(sku, getPass(pid())); }
    catch (e) { console.error(e); overlays.toast('The download could not be prepared. Try again, or email ' + SUPPORT + '.', { kind: 'err', ms: 6000 }); }
    finally { busy = false; }
  }
  async function thumbUrl() {
    try { const p = store.project; const out = await renderSVG({ ...p, els: p.els }, { forThumb: true }); return URL.createObjectURL(new Blob([out.svg], { type: 'image/svg+xml' })); } catch (e) { return ''; }
  }
  const preview = async (box) => { const u = await thumbUrl(); if (u && box.isConnected) box.replaceChildren(h('img', { src: u, alt: 'Preview of your design', class: 'st-pw-img' })); };
  const designCard = () => {
    const p = store.project, box = h('div', { class: 'st-pw-thumb', style: `aspect-ratio:${p.page.w} / ${p.page.h}` });
    preview(box); return h('div', { class: 'st-pw-design' }, box, h('div', { class: 'st-pw-dname' }, p.name || 'Untitled design'), h('div', { class: 'st-pw-dsize' }, sizeLabel(p.page)));
  };

  let asking = false;
  async function open() {
    const all = products(), own = owned();
    if (own.length && own.length === all.length) return openOwned(all, own);
    if (asking) return; asking = true;
    // Members get every download, the logo kit too. The server reads the plan each time.
    let m = null; try { m = await memberAccess(); } catch (e) { m = { ok: false, reason: 'network' }; } finally { asking = false; }
    if (m.ok) return openOwned(all, all, true);
    if (own.length) return openOwned(all, own);
    return openPay(all, all[0].sku, m.reason);
  }

  function openOwned(all, own, member) {
    const pass = getPass(pid()); const exp = pass && pass.expires ? new Date(pass.expires) : null;
    const rest = all.filter(p => !own.some(o => o.sku === p.sku) && !(p.sku === 'export'));
    if (own.length === 1 && !rest.length) { doExport(own[0].sku); return; }
    const choices = own.map(p => { const b = h('button', { type: 'button', class: 'st-pw-own' }, h('span', { class: 'st-pw-own-t' }, h('strong', {}, p.title || (p.sku === 'logokit' ? 'Logo Kit' : 'Download this design')), h('small', {}, p.blurb || (p.formats || []).join(', '))), ic('download')); b.addEventListener('click', () => doExport(p.sku, d.close)); return b; });
    const up = rest.map(p => { const b = h('button', { type: 'button', class: 'st-pw-upsell' }, h('span', {}, h('strong', {}, `Get the ${p.title || 'Logo Kit'}`), h('small', {}, p.blurb || 'The complete brand package')), h('span', { class: 'st-pw-price' }, money(p.price))); b.addEventListener('click', () => { d.close(); openPay(all, p.sku); }); return b; });
    const d = overlays.dialog({ title: 'Your download is ready', cls: 'st-dlg-paywall', body: h('div', { class: 'st-pw st-pw-owned' }, designCard(), h('div', { class: 'st-pw-main' },
      h('p', { class: 'st-pw-lead' }, member ? 'Every download is included in your membership. Choose what you need.' : 'You have unlocked this design.' + (exp ? ` Your pass runs until ${exp.toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}, and you can keep editing and download again until then.` : '')),
      h('div', { class: 'st-pw-owns' }, choices), up.length ? h('div', { class: 'st-pw-ups' }, h('div', { class: 'st-lab' }, 'Want more?'), up) : null)) });
  }

  function openPay(all, startSku, problem) {
    let sku = startSku; const body = h('div', { class: 'st-pw' });
    const err = h('p', { class: 'st-pw-err', role: 'alert', hidden: true });
    const cards = h('div', { class: 'st-pw-products', role: 'radiogroup', 'aria-label': 'Choose what to download' });
    const cta = h('button', { type: 'button', class: 'st-cta st-cta-gold st-pw-cta' });
    const sub = h('p', { class: 'st-pw-sub' });
    const includes = h('div', { class: 'st-pw-inc' });
    const cur = () => all.find(p => p.sku === sku) || all[0];
    function paint() {
      cards.replaceChildren(...all.map(p => {
        const on = p.sku === sku;
        const c = h('button', { type: 'button', class: 'st-pw-card' + (on ? ' on' : ''), role: 'radio', 'aria-checked': String(on), tabindex: on ? '0' : '-1' },
          h('span', { class: 'st-pw-dot', 'aria-hidden': 'true' }), h('span', { class: 'st-pw-ct' }, h('strong', {}, p.title || (p.sku === 'logokit' ? 'Logo Kit' : 'Download this design')), h('small', {}, p.blurb || (p.sku === 'logokit' ? 'Full brand package' : `${(p.formats || []).join(', ')} files`))), h('span', { class: 'st-pw-price' }, money(p.price)));
        c.addEventListener('click', () => { sku = p.sku; paint(); });
        c.addEventListener('keydown', e => { if (e.key === 'ArrowDown' || e.key === 'ArrowRight' || e.key === 'ArrowUp' || e.key === 'ArrowLeft') { e.preventDefault(); const i = all.findIndex(x => x.sku === sku), n = (i + (/Down|Right/.test(e.key) ? 1 : -1) + all.length) % all.length; sku = all[n].sku; paint(); cards.querySelector('[aria-checked="true"]').focus(); } });
        return c;
      }));
      cards.hidden = all.length < 2;
      const p = cur();
      const inc = (p.includes && p.includes.length ? p.includes : defaultIncludes(p));
      includes.replaceChildren(h('div', { class: 'st-lab' }, 'What you get'), h('ul', { class: 'st-pw-list' }, inc.map(t => h('li', {}, ic('check'), t))));
      cta.replaceChildren(ic('shield'), h('span', {}, `Pay ${money(p.price)} securely with Wix checkout`));
      sub.textContent = `Card, Apple Pay and Google Pay. You come straight back here and the download starts by itself. Editing stays free.`;
    }
    const defaultIncludes = p => p.sku === 'logokit'
      ? ['Your logo as transparent PNG, PNG on white, SVG and PDF', 'Full color, black, white and reversed versions', 'Icon-only mark, favicon set and social profile picture', 'Four cover banners and a business card and letterhead PDF', 'A one-page brand guide with colors, fonts and clear space', 'Everything stays yours to use, with a plain-English licence note']
      : [`${(p.formats || ['PNG', 'JPG', 'SVG', 'PDF']).join(', ')} files of this one design`, 'Full-resolution, no watermark'];
    cta.addEventListener('click', async () => {
      err.hidden = true; cta.disabled = true; cta.firstChild && (cta.querySelector('span').textContent = 'Opening secure checkout...');
      try {
        store.flushSave();
        await startCheckout({ sku, tool: cfg.tool, projectId: pid() });
        // the live gate navigates away; in test mode it grants the pass and returns
        if (hasAccess(pid(), sku)) { d.close(); doExport(sku); return; }
      } catch (e) { console.error(e); err.textContent = `Checkout could not start. Check your connection and try again, or email ${SUPPORT}.`; err.hidden = false; }
      cta.disabled = false; paint();
    });
    const restore = h('button', { type: 'button', class: 'st-link' }, 'Already paid? Restore my download');
    restore.addEventListener('click', async () => {
      err.hidden = true; let pass = getPass(pid());
      if (!pass) { try { pass = await redeemReturn(); } catch (e) { pass = null; } }
      if (pass && hasAccess(pid(), sku)) { d.close(); doExport(sku); return; }
      if (pass && owned().length) { d.close(); open(); return; }
      err.textContent = `We could not find a payment for this design on this device. Open the link from your payment confirmation, or email ${SUPPORT} with your receipt.`; err.hidden = false;
    });
    body.append(designCard(), h('div', { class: 'st-pw-main' },
      h('p', { class: 'st-pw-lead' }, 'Designing and previewing are free. Downloading is a one-time purchase for this design.'), cards, includes, problem ? h('p', { class: 'st-pw-err' }, memberReason(problem) + ' ', h('a', { href: PLANS_URL, target: '_blank', rel: 'noopener' }, 'See your membership'), '. You can still buy this design on its own.') : null, cta, memberLine('es-mline st-mline'), sub, err,
      h('div', { class: 'st-pw-foot' }, restore, h('span', { class: 'st-pw-help' }, 'Questions? ', h('a', { href: 'mailto:' + SUPPORT }, SUPPORT)))));
    const d = overlays.dialog({ title: all.length > 1 ? 'Download your design' : cur().title || 'Download this design', cls: 'st-dlg-paywall', body });
    paint();
    return d;
  }
  return { open, owned, openPay: () => { const all = products(); openPay(all, all[0].sku); } };
}
