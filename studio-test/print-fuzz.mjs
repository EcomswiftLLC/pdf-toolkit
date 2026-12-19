// Pure-node robustness check: every flyer/poster template builds on odd page sizes and with extreme brand text without throwing or producing NaN.
// node studio-test/print-fuzz.mjs
import { FLYER_TEMPLATES } from '../js/kits/studio/templates-flyer.js';
import { POSTER_TEMPLATES } from '../js/kits/studio/templates-poster.js';
import { FLYER_PAGES, POSTER_PAGES, customPage, fitToPage } from '../js/kits/studio/pages-print.js';
const odd = [customPage(400, 400), customPage(2000, 500), customPage(500, 2000), customPage(300, 600, 'px'), customPage(3300, 4400, 'in')];
const brands = [undefined, { custom: true, name: 'X', headline: 'A'.repeat(180), subline: 'word '.repeat(80), details: ['', 'one', null, 'four'], cta: 'Scan', palette: { bg: '#102030', fg: '#ffffff', accent: '#ffcc00' }, fonts: { head: 'anton', body: 'inter' } }, { headline: '', details: [] }, { details: ['Only one'] }];
let n = 0, bad = [];
const finite = e => ['x', 'y', 'w', 'h', 'size', 'rot'].every(k => e[k] === undefined || Number.isFinite(e[k]));
for (const [kind, list, pages] of [['flyer', FLYER_TEMPLATES, FLYER_PAGES], ['poster', POSTER_TEMPLATES, POSTER_PAGES]]) {
  for (const t of list) {
    for (const pg of [...pages, ...odd]) for (const b of brands) {
      n++;
      try {
        let r = fitToPage(t, pg, b); if (typeof r === 'function') r = r();
        if (!r.els.length) bad.push(`${t.id} @${pg.w}x${pg.h}: no elements`);
        const nb = r.els.filter(e => !finite(e)); if (nb.length) bad.push(`${t.id} @${pg.w}x${pg.h}: non-finite ${nb[0].name}`);
        if (JSON.stringify(r).length > 3e6) bad.push(`${t.id}: result over 3 MB`);
      } catch (e) { bad.push(`${t.id} @${pg.w}x${pg.h}: ${e.message}`); }
    }
  }
}
// ids and shape of the template objects
for (const t of [...FLYER_TEMPLATES, ...POSTER_TEMPLATES]) { if (!t.id || !t.name || !t.cat || typeof t.build !== 'function') bad.push('bad template ' + t.id); }
const ids = [...FLYER_TEMPLATES, ...POSTER_TEMPLATES].map(t => t.id); if (new Set(ids).size !== ids.length) bad.push('duplicate template ids');
console.log(`builds: ${n}, templates: flyer ${FLYER_TEMPLATES.length}, poster ${POSTER_TEMPLATES.length}, problems: ${bad.length}`);
bad.slice(0, 30).forEach(b => console.log('  ' + b));
process.exit(bad.length ? 1 : 0);
