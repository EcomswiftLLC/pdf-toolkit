# Design Studio core engine: public API (model.js, fonts.js, render.js, export.js)

Status: all four modules are implemented and tested (see the end of this file). Everything is an ES module under `js/kits/studio/`. Nothing here touches the network except
`ensureFont` (fetches `vendor/studio/fonts/*.woff` from this repo) and the on-demand loads of `pdf-lib` / `fflate`.

Units: design units (du). 100 du = 1 inch on print pages (unit `in` / `mm`), 1 du = 1 px on `px` pages. Angles are degrees,
clockwise, y down. `x,y` is the top-left of the UNROTATED box, rotation is about its centre.

## model.js (pure, no DOM)

```js
import { newProject, newEl, cloneEl, cloneProject, uid, bbox, hit, handlesFor, alignEls, distribute, normalise } from './model.js';
```

| function | notes |
|---|---|
| `newProject(tool, pageOpts)` | `tool` = `'logo'\|'flyer'\|'poster'\|'sticker'`. `pageOpts` = `{presetId, w, h, unit, bleed, dpi}` (all optional; `presetId` from `PAGE_PRESETS`). Returns a normalised project. Logo/flyer/poster bg `#ffffff`, sticker `bg:null`. |
| `newEl(type, props)` | type = `text\|shape\|icon\|image\|qr\|group`. Fills every default (see `defaultsFor(type)`), merges nested objects (`stroke`, `fx`, `filter`, `shadow`), assigns `id` and `name`. Text `h` is pre-filled from size*lh. |
| `cloneEl(el, {offset, keepIds})` | deep copy, new ids (also for group children). `offset` nudges x,y. |
| `cloneProject(p, {newId})` | deep copy. |
| `uid(prefix)` | `prefix_xxxxxxxx` random id. |
| `bbox(el)` | `{x,y,w,h}` axis-aligned bounds of the ROTATED box. `bboxOf(els)` = union, `unionBox(boxes)`. |
| `hit(el, px, py, pad=0)` | point in rotated box. `hitTest(els, px, py, {pad, locked})` -> topmost visible unlocked element (paint order, last = top). `hitRect(els, rect)` for marquee, `boxesIntersect(a,b)`. |
| `corners(el)`, `centre(el)`, `rotatePoint(x,y,cx,cy,deg)` | geometry helpers. |
| `handlesFor(el, {rotOffset=28})` | `[{id:'nw'\|'n'\|'ne'\|'e'\|'se'\|'s'\|'sw'\|'w'\|'rot', x, y, sx, sy, cursor}]` in parent coordinates (rotation applied). Pass `rotOffset:false` to omit the rotate handle (scale `rotOffset` by 1/zoom). |
| `resizeFromHandle(el, id, px, py, {keepAspect, fromCenter, minW, minH})` | -> `{x,y,w,h}` for dragging handle `id` to point (px,py); the opposite side stays fixed even when rotated. |
| `rotationFromPoint(el, px, py, {snap})` | -> degrees (-180..180) for the rotate handle; `snap` e.g. 15 while Shift is held. |
| `moveBboxTo(el, bx, by)` | move so rotated bounds start at (bx,by). |
| `alignEls(els, mode, ref?)` | MUTATES and returns `els`. mode `left\|center\|right\|top\|middle\|bottom`. `ref` = `{x,y,w,h}` (the page box, or omit to align inside the selection bounds). Uses rotated bounds. |
| `distribute(els, axis)` | MUTATES. axis `'h'` or `'v'`, equal gaps, needs >= 3 elements. |
| `groupEls(els, props)` / `ungroupEl(group)` | group wraps elements (children become group-local); `ungroupEl` returns children in parent coordinates (applies group rotation and scale). Group fields `iw, ih` = inner content size (children are scaled by `w/iw, h/ih`). |
| `walk(els, fn)`, `flatten(els)`, `findEl(projectOrEls, id)`, `usedFonts(project)` | traversal (recurses into groups). `usedFonts` -> `[{id, weight, italic}]`. |
| `repair(raw)` -> `{project, warnings}`; `normalise(raw)` -> project | never throws, never mutates. Clamps numbers, fixes colours/paints, replaces duplicate ids, drops unknown element types, fills defaults. Run on anything loaded from storage or a template. |
| colour helpers | `normColor(s)` (-> `#rrggbb[aa]` or null; accepts `rgb()`, `rgba()`, 3/4-digit hex, a few names), `parseColor(s)` -> `{r,g,b,a}`, `rgbaHex`, `normPaint(p, def)`, `isGradient(p)`, `num(v, def, lo, hi)`, `clamp`. |
| `PAGE_PRESETS`, `pagePreset(id)`, `DEFAULT_PRESET`, `BLEED_DU` | page presets `{id,label,w,h,unit,dpi,bleed,group}` (letter, a4, a5, a6, half-letter, dl, postcard, tabloid, social sizes, 8x10 .. 24x36, a3..a1, logo-square, logo-wide, sticker, meme-*). `bleed` is the print bleed in du to use for PDF export (12.5 = 0.125 in), the project's own `page.bleed` stays 0 until the user turns bleed on. |

Optional fields beyond the written spec (all safe to omit): page `dpi`; text `valign:'top'\|'middle'\|'bottom'` (only used when `autoH:false`);
qr `quiet` (quiet-zone modules, default 2); group `iw`,`ih`.
Text `stroke` is an OUTLINE drawn outside the glyph (`w` = visible thickness). Icon `stroke.w` is in the icon's 24-unit grid (scales with the box).
`image.fx = {x,y,zoom}`: zoom >= 1 enlarges about the centre, x,y pan as a fraction of the box size (clamped so a `cover` image never leaves gaps).
`shape kind:'line'` is a horizontal line through the middle of the box (use `h` small; rotate for other angles); fill is ignored, stroke draws it.

## fonts.js

```js
import { FONTS, ensureFont, fontCss, previewFont, fontInfo, hasGlyphs } from './fonts.js';
```

* `FONTS` = `[{id,name,cat:'sans'|'serif'|'display'|'script'|'fun'|'mono',weights:[...],italics:[...],tags:[...]}]` (68 families, all shipped in `vendor/studio/fonts`, latin subset). `FONT_CATS` (`[{id,label}]`), `FONT_TAGS`, `FONT_BY_ID`, `fontInfo(id)`.
  `weights` / `italics` list exactly the weights that exist as files; other weights snap to the nearest one (`resolveFace(id, weight, italic)`), a requested italic that the family lacks is drawn as a 12 degree slant (`synthItalic`).
* `await ensureFont(id, weight=400, italic=false)` -> `{id, weight, italic, synthItalic, face, ot, url, fallback}`. Loads the .woff once (cached, in-flight shared), parses it with opentype.js, registers a `FontFace` on `document.fonts`.
  Never rejects: an unknown id or a failed download resolves to Inter with `fallback:true`; if even that fails `ot` is null and the renderer draws SVG `<text>` with a system font.
* `fontCss(id)` -> CSS `font-family` value (`"ES Montserrat", system-ui, ...`) for previews in the UI; pair it with `font-weight` / `font-style` after `await previewFont(id, weight, italic)` (FontFace only, no outline parsing: use it for the font picker list; the file is shared with `ensureFont`).
* `missingChars(ot, text)` -> array of characters the font has no glyph for; `hasGlyphs(ot, text)` -> boolean; `await coverage(id, weight, italic, text)` -> boolean. `isFontLoaded(id, weight, italic)`.
* `setFontBase(url)` overrides the folder holding the .woff files (default `<vendor>/studio/fonts/`, resolved with `js/vendor-url.js`). `fontUrl(id, weight, italic)` returns the file URL.

## render.js

```js
import { renderSVG, layoutText, warmFonts, buildScene, sceneToSVG } from './render.js';
const { svg, width, height, warnings } = await renderSVG(project, { scale: 1 });
```

`opts` (all optional): `scale` (pixel size = page du * scale, default 1), `outlines` (default true; false draws live SVG `<text>`, preview only),
`only: null|[ids]` (render just those top-level elements, background hidden), `transparent` (omit the page background), `bleed: false|true|number`
(extend the canvas by `page.bleed` (or 12.5 du when 0), or by the number of du, on every side; the background fills the bleed), `cropMarks` (adds a white slug around the bleed and draws trim marks in it),
`hideBg`, `grid` (50 du helper grid, preview only), `forThumb` (no shadow/blur filters, 1 decimal: use for template thumbnails),
`crop:{x,y,w,h}` (render only that rectangle of the page; used to rasterise single elements), `imageHref(dataUri) -> url` (preview speed-up: emit a blob URL instead of repeating a multi-MB data URI in the markup; never use it for exports).
`width`/`height` are pixels (viewBox size * scale). `warnings` are plain-English strings: missing glyph / system font, unknown icon, picture that could not be read, font that failed to load, element skipped.
Output is deterministic (same project, same bytes). It never throws; on a hard failure you get an empty SVG and a warning. Input is run through `normalise` first, so bad data is repaired, not rejected.

Rendering rules worth knowing:
* Text is glyph outlines (kerning on, GPOS pair kerning across several lookups, applied across spaces too: widths match Chrome's own text layout to < 1 px per 1400 px). Ligatures are off (so letter-spacing behaves). Lines wrap on spaces to the box width, a single word wider than the box is broken by characters, `\n` starts a new line, `align:'justify'` stretches every line except the last of each paragraph.
  `fit:'shrink'` forces one line and shrinks the size until it fits `w` (curved text: until the chord fits). Curved text never wraps (one line per paragraph); use `fit:'shrink'` to keep it inside the box. `curve` is a percent of a half circle (100 = the text spans 180 degrees); `+` arches up, `-` dips down.
  The element's box for rotation, shadows and selection is `{x, y, w, h: layout height}` when `autoH` (call `layoutText` and store its `h`; curved text adds the arc height).
* Gradients use CSS angles (`0` = to top, `90` = to right, `180` = to bottom) and span the element box; `radial` radius reaches the farthest corner; stop colours may carry alpha (`#rrggbbaa`).
* Shadow: `{x,y,blur,color}` in du, offsets stay in page space (they do not rotate with the element); `blur` is the CSS blur radius.
* Images: `fit:'cover'|'contain'` + `fx`, masks, `radius` (rounded corners for `mask:'none'`/`'rounded'`), filters. Sources: data URLs (PNG/JPEG/GIF/WebP/SVG), or http(s)/blob URLs that the page can fetch (converted to data URIs so exports are standalone). Anything else is skipped with a warning.
* Icons: `lucide:<name>` from `data/icons.js` (`ICONS`), `solid:<id>` from `data/shapes.js` (`SOLIDS`, stretched to the box); both modules are imported lazily, a missing module or name only produces a warning. QR: encoded with `js/kits/qr-core.js`; optional `style:'square'|'rounded'|'dots'`; `bg:null` makes it transparent; `radius` rounds the plate.
* Everything that is vector in the model stays vector in SVG and PDF.

* `await layoutText(textEl)` -> `{ lines:[{text,x,y,w}], w, h, size, curved, fallback }`. `x` is relative to the element's left, `y` is the baseline relative to its top, `h` is the text height (`autoH`), `size` is the size after `fit:'shrink'`, `fallback` true when a system font is used. Does not mutate the element.
* `await warmFonts(project)` loads every font the project uses (call before a first render to avoid a flash).
* `await buildScene(project, opts)` -> display list `{view, page, bleed, slug, items, bg, marks, warnings}` and `sceneToSVG(scene, opts)`; this is what `toPDF` walks. Also exported: path helpers (`parsePath`, `transformSegs`, `segsToD`), `resolveImage(src)`, `sniffImageSize`, `gradientGeometry`.

## export.js

```js
import { toPNG, toJPG, toSVG, toPDF, toICO, zip, exportSizes } from './export.js';
```

All async, all return a `Blob`. `toPNG/toJPG/toSVG/toPDF` blobs also carry `.warnings` (array of strings; show them before download), and raster blobs carry `.pxW .pxH .scale`.

| call | notes |
|---|---|
| `toPNG(project, {scale, transparent, maxPixels=64e6, bleed, cropMarks})` | default scale = 1 on `px` pages, `page.dpi/100` on print pages. `scale` is lowered automatically so pixels <= `maxPixels` and each side <= 16384. `transparent` drops the page background (a design with `bg:null` is always transparent). |
| `toJPG(project, {scale, quality=.92, matte='#ffffff'})` | white matte, no alpha. |
| `toSVG(project, opts)` | standalone file: outlined text, pictures embedded, units = design units * `scale`. Warns when text uses a system font. |
| `toPDF(project, {bleed, cropMarks, vector=true})` | loads `vendor/pdf-lib.min.js` on first use. `bleed`: number of du, `true` (page.bleed or 12.5 du) or falsy (default: `page.bleed`). Page size comes from the design (print pages: 1 du = 0.72 pt = 1/100 in; `px` pages: 0.75 pt), plus bleed and crop-mark slug; TrimBox and BleedBox are set. Shapes, text outlines, QR, icons, masked pictures, solid and gradient fills (linear/radial, opaque stops), opacity and blend modes are real PDF vector operators. Elements with a shadow, blur/colour filters, translucent gradients, or system-font text are placed as a 3x raster picture (a warning is added). `vector:false` embeds the whole page as one picture. |
| `toICO([pngBlobs])` | PNG-compressed icon with one entry per input (16..256 px). |
| `zip({ 'name.ext': Blob\|Uint8Array\|string })` | loads `vendor/fflate.js` on first use; images/PDFs are stored, text is deflated. |
| `exportSizes(project, {maxPixels})` | `[{id,label,pxW,pxH,dpi,scale,capped}]`: `1x/2x/4x` (+`512` for stickers) on px pages, `screen/d150/d300` on print pages; sizes are honest (a 24 x 36 in poster at 300 dpi is reported as reduced to the cap). Pass `scale` to `toPNG`. `capScale(project, scale)` is exported too. |

Both libraries are loaded with a script tag into `document.head`, with any AMD `define` hidden while they load, so everything also works inside the Shadow DOM element and on pages that ship a module loader.
`loadPdfLib()` and `loadFflate()` are exported for the logo kit builder (pdf-lib is the `PDFLib` global; use it to build the business card, letterhead and brand guide PDFs).

## Tests

`studio-test/README.md`: `node studio-test/run.mjs` (needs `python -m http.server`), 15 sample projects, all export formats, timing and determinism checks.
