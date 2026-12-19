# Design Studio editor API (`editor.js`)

```js
import { mountStudio } from './editor.js';
const studio = mountStudio(containerEl, cfg);   // -> { destroy(), getProject(), setProject(p, opts), api }
```

CSS: load `css/kit-studio.css` (every selector is scoped under `.studio`). The editor sets the nearest `.wrap` ancestor to
`max-width:none;padding:0` and restores it on `destroy()`. Layout is container-width based (classes `st-m` <=700px, `st-s` 701-1100px).
Imports `PRICES, getPass, hasAccess, startCheckout, redeemReturn` from `./gate.js`.

## cfg options

| Option | Type | Meaning |
|---|---|---|
| `tool` | `'logo'｜'flyer'｜'poster'｜'sticker'` | Required. Project tool, autosave key `es-studio:<tool>`. |
| `title` | string | Product name shown top left (default "Design Studio"). |
| `pages` | `[{id,label,w,h,unit,group,bleed?}]` | Page-size presets (use `model.PAGE_PRESETS` entries). |
| `templates` | `{cats:[{id,label}], items:[{id,name,cat,tags,page,build(brand)}]}` | `build(brand)` returns `{bg, els}`. Thumbnails are rendered lazily. |
| `start` | `(el, studioApi) => void` | Optional start overlay (e.g. brand wizard). Call `studioApi.closeStart()` to dismiss. |
| `tabs` | string[] | Left panel ids in order. Default `templates,text,elements,uploads,background,layers`. |
| `extraTabs` | `[{id,label,icon,mount(panelEl, studioApi)}]` | Tool-specific panels, appended to the rail, mounted on first open. |
| `products` | `[{sku,price,title,blurb?,formats?}]` | Paywall cards (`export` is required; `logokit` optional). Prices come from `gate.PRICES`. |
| `onExport` | `async (sku, studioApi, passInfo) => void` | Runs after payment is confirmed (or when a valid pass already exists). The wrapper does the actual file generation. |
| `seed` | project JSON | Load this project instead of the autosaved one. |
| `defaultBrand` | `{name,tagline,initials,palette,fonts}` | Brand passed to template `build()`. |
| `defaultPage` | preset id | Page for a new blank project. |
| `transparentBg` | boolean | Offers a transparent background (logo, sticker). |
| `mockups` | `[{id,label,render(svgDataUrl)}]` | Optional extra views in the Preview dialog. |

## studioApi (second argument of `onExport`, `extraTabs.mount`, `start`)

Required by SPEC section 4:

- `project()` returns the live project (read only, do not mutate)
- `set(project, opts)` replaces the project (`{keepHistory, keepSelection, noSave}`)
- `update(fn, {coalesce, ids})` mutate in `fn(project)`; one undo step
- `add(el, opts)` / `remove(ids)`
- `select(ids)` / `selection()` selected ids
- `undo()` / `redo()`
- `render(opts)` returns `renderSVG(project, opts)` promise
- `toast(msg, {kind, action, ms})`
- `openExport()` opens the paywall (same as the Download button)
- `on(event, fn)` events: `change`, `selection`, `history`, `savefail`, `panel`, `drawer`, `template-applied`, `view` (alias `zoom`, zoom/pan changed)

Extras for the tool wrappers:

- `container`, `cfg`, `store`, `actions`, `canvas`, `colors`, `overlays` (internals, use sparingly)
- `openPanel(id)` / `closePanel()`
- `applyTemplate(template, {keepText})`
- `setBrand(b)` / `brand()`
- `setPage(spec, {scale})`
- `addText(kind 'heading'｜'sub'｜'body', opts)`, `addShape(kind, opts)`, `addIcon(id, opts)`, `addQR(data, opts)`, `addImage(src, w, h, opts)`, `addImageFile(file, opts)`
- `setBackground(bg)` / `setName(name)` / `newProject()`
- `pickColor(anchorEl, {value, gradient, none, label, onLive, onCommit})`
- `dialog({title, body, actions, cls, persistent, onClose})` / `popover(anchor, content, opts)`
- `fit()` / `zoom(z?)`
- `hasAccess(sku)` / `pass()` read the gate for the current project
- `closeStart()` / `settled()` (promise, resolves when pending renders finished; used by tests)

## Behaviour notes

- Autosave: debounced 700 ms to `localStorage['es-studio:<tool>']`; a resume banner offers to continue.
- Download: the button opens a paywall dialog (price on the button); after `gate.startCheckout` resolves (or a pass exists) it calls `cfg.onExport(sku, api, pass)`. On return from checkout the editor calls `redeemReturn()` and restores `es-studio:pending`.
- Test mode: `?gate=test` on localhost grants a pass without payment (gate.js).
- Tests: `node studio-test/editor/run.mjs` (own server on port 8781, system Chrome), screenshots in `studio-test/editor/out/`.
