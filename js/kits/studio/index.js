// Design Studio: the four live tools, merged from the light metadata (meta.js) and the editor (editor.js).
// Only the design bundle (js/element.design.bundle.js) imports this file; the hub imports meta.js alone.
//   DESIGN_TOOLS = [{ id, slug, name, blurb, keywords, icon, kind:'live', seo, mount(container, ctx) -> cleanup }]
// A buyer returning from checkout (?tp=<token>) needs no extra call here: mountStudio runs redeemReturn() itself, restores the saved
// design, reopens it with the pass and opens the download dialog.
import { DESIGN_META } from './meta.js';
import { DESIGN_SEO } from './seo.js';
import { mountStudio } from './editor.js';
import { logoTool } from './logo.js';
import { flyerTool } from './flyer.js';
import { posterTool } from './poster.js';
import { stickerTool } from './sticker.js';

const TOOLS = { 'free-logo-maker': logoTool, 'free-flyer-maker': flyerTool, 'free-poster-maker': posterTool };

// The editor creates its own `.studio` root inside the container (adding the class to the container too would draw the frame twice),
// so the container gets `studio-host` and the page shell's `.root` gets `studio-root`, like `shopify-tool` / `sh-root` for the other kits.
function mountDesign(container, ctx, config) {
  container.classList.add('studio-host');
  const root = container.closest && container.closest('.root'); if (root) root.classList.add('studio-root');
  let had = false; try { had = !!localStorage.getItem('es-studio:' + config.tool) || /[?&]tp=/.test(location.search); } catch (e) { had = true; }
  const studio = mountStudio(container, config);
  // A first visit to the flyer or poster maker opens on a finished template instead of an empty page.
  if (!had && (config.tool === 'flyer' || config.tool === 'poster') && config.templates && config.templates.items && config.templates.items[0]) {
    try { studio.api.applyTemplate(config.templates.items[0]); } catch (e) { console.error(e); }
  }
  return () => { try { studio.destroy(); } catch (e) { console.error(e); } container.classList.remove('studio-host'); if (root) root.classList.remove('studio-root'); };
}

export const DESIGN_TOOLS = DESIGN_META.map(meta => {
  const impl = TOOLS[meta.slug];
  return { ...meta, kind: 'live', seo: DESIGN_SEO[meta.slug],
    mount: impl ? (container, ctx) => mountDesign(container, ctx, impl.config()) : (container, ctx) => stickerTool.mount(container, ctx) };
});
