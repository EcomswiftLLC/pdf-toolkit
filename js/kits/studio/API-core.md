# Design Studio core engine: public API (model.js, fonts.js, render.js, export.js)

Status: model.js is final. fonts.js, render.js, export.js follow the signatures below (they are the contract; behaviour notes
are added as the modules land). Everything is an ES module under `js/kits/studio/`. Nothing here touches the network except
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

* `FONTS` = `[{id,name,cat:'sans'|'serif'|'display'|'script'|'fun'|'mono',weights:[...],italics:[...],tags:[...]}]`; `FONT_CATS`, `FONT_TAGS`, `fontInfo(id)`.
* `await ensureFont(id, weight=400, italic=false)` -> `{id, weight, italic, face, ot, url, fallback}`. Loads the .woff once (cached, in-flight shared),
  parses with opentype.js, registers a `FontFace` on `document.fonts` (family name from `fontCss`). Unknown ids / failed loads resolve to the `inter` fallback with `fallback:true`; it never rejects.
  `weight` snaps to the nearest weight the family ships.
* `fontCss(id)` -> CSS `font-family` value (e.g. `"ES Montserrat", sans-serif`) for previews in the UI. Use with `font-weight`/`font-style` after `await previewFont(id, weight, italic)` (FontFace only, no parse: cheap for the font picker list).
* `hasGlyphs(ot, text)` / `await coverage(id, weight, italic, text)` -> boolean.
* `setFontBase(url)` overrides the folder holding the .woff files (default `<vendor>/studio/fonts/`).

## render.js

```js
import { renderSVG, layoutText, warmFonts, buildScene } from './render.js';
const { svg, width, height, warnings } = await renderSVG(project, { scale: 1, outlines: true });
```

`opts`: `scale` (pixel size = page du * scale, default 1), `outlines` (default true), `only: null|[ids]` (render just those top-level elements, bg hidden),
`transparent` (omit page background), `bleed: false|true|number` (extend canvas by page.bleed or the number of du on every side, background fills the bleed),
`cropMarks` (marks in the bleed area, needs bleed), `hideBg`, `grid` (draws a 50 du helper grid, preview only), `forThumb` (skips shadows/blur filters, fewer decimals),
`crop:{x,y,w,h}` (render only that rectangle of the page; used for rasterising single elements).
Result `warnings` are strings (missing glyphs, unknown icon, font fallback, unreadable image, bad element skipped). Output is deterministic: same project, same bytes.

* `await layoutText(textEl)` -> `{ lines:[{text,x,y,w}], w, h, size, curved, fallback }`. `y` is the baseline relative to the element top, `x` relative to the element left; `h` is what `autoH` uses.
  Call it after text/size/font changes to refresh `el.h` (the renderer also does this internally: it never mutates your project).
* `await warmFonts(project)` loads every font the project uses.
* `buildScene(project, opts)` -> display list used by the PDF exporter (advanced).

## export.js

```js
import { toPNG, toJPG, toSVG, toPDF, toICO, zip, exportSizes } from './export.js';
```

`toPNG(project,{scale, transparent, maxPixels=64e6})`, `toJPG(project,{scale, quality=.92})` -> Blob (scale is lowered automatically to respect `maxPixels` and the browser canvas limit);
`toSVG(project, opts)` -> Blob (standalone, outlined text, embedded images); `toPDF(project,{bleed, cropMarks, vector:true})` -> Blob (real vector paths via pdf-lib, loaded on demand from `vendor/pdf-lib.min.js`);
`toICO([blobs])` -> Blob; `zip({ 'name.png': Blob|Uint8Array|string })` -> Blob; `exportSizes(project)` -> `[{id,label,pxW,pxH,dpi,scale}]` honest pixel sizes under the pixel cap.
All of them work inside a Shadow DOM page and in a plain page.
