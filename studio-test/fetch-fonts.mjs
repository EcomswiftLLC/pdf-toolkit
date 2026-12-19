// Copies the latin-subset .woff files the Studio uses from the @fontsource packages (installed in a temp dir) into vendor/studio/fonts.
// Usage: node studio-test/fetch-fonts.mjs <dir containing node_modules/@fontsource> <output dir>
import fs from 'node:fs'; import path from 'node:path';
const [src, out] = process.argv.slice(2);
const S3 = [300, 400, 500, 600, 700, 800], S2 = [400, 700];
// id -> { w: weights wanted, i: italic weights wanted }
export const WANT = {
  montserrat: { w: S3 }, poppins: { w: S3 }, inter: { w: S3 }, 'dm-sans': { w: [300, 400, 500, 700] }, manrope: { w: S3 }, outfit: { w: S3 }, jost: { w: [300, 400, 500, 600, 700] },
  raleway: { w: S3 }, 'work-sans': { w: [300, 400, 500, 600, 700] }, 'space-grotesk': { w: [300, 400, 500, 600, 700] }, sora: { w: [300, 400, 600, 700, 800] }, urbanist: { w: S3 },
  lexend: { w: [300, 400, 500, 600, 700] }, 'plus-jakarta-sans': { w: S3 }, figtree: { w: S3 }, 'red-hat-display': { w: [400, 500, 700, 900] },
  'playfair-display': { w: [400, 500, 600, 700, 800, 900], i: [400, 700] }, 'cormorant-garamond': { w: [300, 400, 500, 600, 700], i: [400, 600] }, cormorant: { w: [300, 400, 500, 600, 700], i: [400] },
  'bodoni-moda': { w: [400, 500, 600, 700, 800, 900], i: [400] }, lora: { w: [400, 500, 600, 700], i: [400] }, 'libre-baskerville': { w: S2, i: [400] }, 'dm-serif-display': { w: [400], i: [400] },
  fraunces: { w: [300, 400, 600, 700, 900], i: [400] }, marcellus: { w: [400] }, cinzel: { w: [400, 500, 600, 700, 800, 900] }, italiana: { w: [400] }, 'tenor-sans': { w: [400] }, forum: { w: [400] }, prata: { w: [400] }, 'gilda-display': { w: [400] },
  'bebas-neue': { w: [400] }, anton: { w: [400] }, oswald: { w: [300, 400, 500, 600, 700] }, 'abril-fatface': { w: [400] }, 'archivo-black': { w: [400] }, 'league-spartan': { w: [300, 400, 500, 600, 700, 800, 900] },
  unbounded: { w: [300, 400, 500, 600, 700, 800, 900] }, syne: { w: [400, 500, 600, 700, 800] }, righteous: { w: [400] }, monoton: { w: [400] }, 'alfa-slab-one': { w: [400] }, bungee: { w: [400] },
  'big-shoulders-display': { w: [300, 400, 500, 600, 700, 800, 900] },
  pacifico: { w: [400] }, 'dancing-script': { w: [400, 500, 600, 700] }, 'great-vibes': { w: [400] }, allura: { w: [400] }, sacramento: { w: [400] }, parisienne: { w: [400] }, satisfy: { w: [400] },
  caveat: { w: [400, 500, 600, 700] }, 'permanent-marker': { w: [400] }, 'kaushan-script': { w: [400] }, yellowtail: { w: [400] }, 'alex-brush': { w: [400] },
  bangers: { w: [400] }, 'luckiest-guy': { w: [400] }, fredoka: { w: [300, 400, 500, 600, 700] }, 'baloo-2': { w: [400, 500, 600, 700, 800] }, chewy: { w: [400] }, 'lilita-one': { w: [400] }, 'titan-one': { w: [400] },
  'passion-one': { w: [400, 700, 900] }, 'londrina-solid': { w: [100, 300, 400, 900] },
  'space-mono': { w: S2, i: S2 }, 'jetbrains-mono': { w: S3 }, 'dm-mono': { w: [300, 400, 500] },
};
if (src && out) {
  fs.mkdirSync(out, { recursive: true });
  const report = { copied: 0, bytes: 0, missingFamilies: [], missingFiles: [] };
  for (const [id, want] of Object.entries(WANT)) {
    const dir = path.join(src, 'node_modules', '@fontsource', id, 'files');
    if (!fs.existsSync(dir)) { report.missingFamilies.push(id); continue; }
    const jobs = [...(want.w || []).map(w => [w, 'normal']), ...(want.i || []).map(w => [w, 'italic'])];
    for (const [w, st] of jobs) {
      const f = path.join(dir, `${id}-latin-${w}-${st}.woff`);
      if (!fs.existsSync(f)) { report.missingFiles.push(`${id}-${w}-${st}`); continue; }
      fs.copyFileSync(f, path.join(out, `${id}-${w}-${st}.woff`)); report.copied++; report.bytes += fs.statSync(f).size;
    }
  }
  console.log(JSON.stringify(report, null, 1), (report.bytes / 1048576).toFixed(2) + ' MB');
}
