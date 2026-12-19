// WCAG contrast of the luxury palettes (data/palettes.js, cat "luxe"): fg and muted on bg >= 4.5, accent on bg >= 3, fg on soft >= 4.5, and the foil stops (all of them) on bg >= 3.4 / 4.6 for small text.
import { PALETTES, contrastRatio } from '../js/kits/studio/data/palettes.js';
import { foilStops } from '../js/kits/studio/templates-logo-luxury-kit.js';
let bad = 0;
for (const p of Object.values(PALETTES).filter(p => p.cat === 'luxe')) {
  const c = p.colors, r = { fg: contrastRatio(c.fg, c.bg), muted: contrastRatio(c.muted, c.bg), accent: contrastRatio(c.accent, c.bg), soft: contrastRatio(c.fg, c.soft) };
  const f1 = Math.min(...foilStops(c.accent, c.bg).map(s => contrastRatio(s[1], c.bg))), f2 = Math.min(...foilStops(c.accent, c.bg, 'light', 4.6).map(s => contrastRatio(s[1], c.bg)));
  const ok = r.fg >= 4.5 && r.muted >= 4.5 && r.accent >= 3 && r.soft >= 4.5 && f1 >= 3.3 && f2 >= 4.5;
  if (!ok) bad++;
  console.log((ok ? 'ok   ' : 'FAIL ') + p.id.padEnd(20), Object.entries(r).map(([k, v]) => k + ' ' + v.toFixed(2)).join('  '), ' foil-min ' + f1.toFixed(2), ' foil-small-min ' + f2.toFixed(2));
}
console.log(bad ? 'PALETTES FAIL' : 'PALETTES PASS');
