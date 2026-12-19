# Design Studio engine tests

Not shipped. Tests the core engine (`js/kits/studio/model.js`, `fonts.js`, `render.js`, `export.js`) in real Chrome.

## Run
```
cd C:\Users\Pc\Downloads\shopify-tools-work\pdf-toolkit
python -m http.server 8765          # leave running in another shell, stop it afterwards
node studio-test/run.mjs            # 43 checks, screenshots + exports go to studio-test/out/ (ignored by git)
node studio-test/run.mjs 03         # only samples whose name contains "03"
node studio-test/metrics.mjs        # our text widths vs Chrome's own layout for all 68 fonts (should differ < 0.6 px at 100 px)
```
`run.mjs` needs `playwright-core` (`../pw/node_modules`) and system Chrome (`C:/Program Files/Google/Chrome/Application/chrome.exe`).
Set `PORT=<n>` if 8765 is busy.

What it checks: 15 hand-built projects (every element type, effects, curved text both ways, gradient/stroke text, non-Latin fallback,
image masks and filters from generated data-URL pictures, QR, nested groups, bad data, tiny and huge scales) render to valid SVG and PNG;
PNG, JPG, transparent PNG, SVG, PDF (vector, bleed + crop marks, validated by loading with pdf-lib and rendering with pdf.js), ICO and ZIP outputs open;
24 x 36 in poster renders in well under 5 s and stays under the 64 MP / 16384 px cap; the same project gives the same bytes (also across reloads);
no console errors; fonts fall back to Inter; FontFace registration; shadow-DOM page; AMD-loader page.

## How the vendored files were produced (one time)
```
mkdir C:\Users\Pc\Downloads\shopify-tools-work\studio-deps\fonts-tmp && cd it
npm init -y
npm install --no-save @fontsource/<id> ...   # the 68 ids listed in js/kits/studio/fonts.js (FONTS)
node studio-test/fetch-fonts.mjs <fonts-tmp dir> vendor/studio/fonts      # copies only latin-subset .woff files for the weights in WANT (4.8 MB total)
copy studio-deps/node_modules/opentype.js/dist/opentype.mjs vendor/studio/opentype.mjs     # opentype.js 2.0.2, MIT, unmodified
```
Licence texts: `vendor/licenses/studio-fonts-OFL-and-Apache.txt`, `vendor/licenses/opentype-MIT.txt`; version row in `vendor/VERSIONS.md`.
Fontsource ships five Apache-2.0 families (Chewy, Luckiest Guy, Permanent Marker, Satisfy, Yellowtail); all others are SIL OFL 1.1. Both allow embedding and outlining.

## Luxury logo templates (templates-logo-luxury*.js)
Own port per run: `LOGO_PORT=8791 node studio-test/...` (the other logo scripts default to 8782).
```
node studio-test/luxury-check.mjs sheet --brand maison            # contact sheet of the 40 luxury templates (also: x, oak, long, max, cjk, cyr, digits; --pal <id>; --slice 0-12)
node studio-test/luxury-check.mjs matrix [--quick]                # every luxury template x 9 brands x 6 palettes: render, 28 px edge clearance, no text overlap, text contrast (4.5 small / 3 large), console
node studio-test/luxury-check.mjs suggest                         # generateSuggestions: luxury first, >= 24 luxury ideas, 10 palettes, seeds, locked palette, every category present
node studio-test/luxury-palettes.mjs                              # WCAG contrast of the 10 "luxe" palettes and of every foil stop
sh studio-test/luxury-kit-all.sh                                  # logo kit ZIP for every luxury template (2 brands each) through logo-kit-check.mjs
node studio-test/logo-verify.mjs                                  # whole logo content (all templates, now including luxury)
```
