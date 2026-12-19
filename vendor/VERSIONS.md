# Vendored dependencies (pinned, no runtime CDN requests)
| Library | Version | Licence | File |
|---|---|---|---|
| @cantoo/pdf-lib | 2.11.1 | MIT | pdf-lib.min.js |
| pdfjs-dist (PDF.js) | 6.5.438 | Apache-2.0 | pdfjs/ |
| fflate | 0.8.3 | MIT | fflate.js |
| Manrope (variable) | @fontsource-variable/manrope | SIL OFL 1.1 | fonts/ |
| qrcode-generator (kazuhikoarase) | 2.0.4 | MIT | qr/qrcode.js (ES module build, unmodified) |
| jsQR (cozmo) | 1.4.0 | Apache-2.0 | qr/jsqr.js (UMD build wrapped as ES module) |
| mediabunny | 1.66.7 | MPL-2.0 | media/mediabunny.min.mjs (unmodified) |
| @mediabunny/mp3-encoder | 1.66.7 | MPL-2.0 | media/mp3-encoder.min.mjs (one change: its import of "mediabunny" now points to ./mediabunny.min.mjs; the source is on npm). Includes LAME 3.100 (LGPL, https://lame.sourceforge.io), licence in licenses/lame-LGPL.txt |
| gifenc (mattdesl) | 1.0.3 | MIT | media/gifenc.js (ES module build, unmodified) |
| lucide-static (Lucide icons) | 1.94.0 | ISC (some icons MIT, Feather) | js/kits/studio/data/icons.js (262 icons, inner SVG markup extracted by studio-deps/studio-gen/gen-icons.js); licence in licenses/lucide-ISC.txt |
| opentype.js (opentypejs) | 2.0.2 | MIT | studio/opentype.mjs (ES module build, unmodified), licence in licenses/opentype-MIT.txt |
| Design Studio fonts (68 families, latin subset .woff) | @fontsource/<id> 5.3.1 | SIL OFL 1.1 (Chewy, Luckiest Guy, Permanent Marker, Satisfy, Yellowtail: Apache-2.0) | studio/fonts/, licences in licenses/studio-fonts-OFL-and-Apache.txt. Design Studio libraries load only when a design tool is opened. |
Media libraries load only when a video or audio tool is opened.
Checked on npm 2026-11-25 (media libraries 2026-12-15). Re-check advisories before every release.
