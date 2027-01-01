// Native Wix custom element <pdf-toolkit-app>: renders the tools directly in the page (Shadow DOM, no iframe).
// Attributes: tool="<slug>" shows one tool; hub="1" shows the tool hub; base="https://www.ecomswiftllc.com/pdf-tools" sets link targets.
// The element sizes itself to its content (see fit): the Wix page grid follows, so there are no gaps and no inner scrollbar.
import { setRoot } from './core.js';
import { run } from './app.js';
import { setLibLoader } from './pdfx.js';
import BASE_CSS from '../css/toolkit.css';
import LIVE_CSS from '../css/live.css';
import K_IMAGE from '../css/kit-image.css';
import K_TEXT from '../css/kit-text.css';
import K_CALC from '../css/kit-calc.css';
import K_QR from '../css/kit-qr.css';
import K_MEDIA from '../css/kit-media.css';
import K_SHOPIFY from '../css/kit-shopify.css';
import K_SHOPIFY_CALC from '../css/kit-shopify-calc.css';
import K_SHOPIFY_UI from '../css/kit-shopify-ui.css';
import K_OFFICE from '../css/kit-office.css';
import K_PRO_A from '../css/kit-pro-a.css';
import K_PRO_B from '../css/kit-pro-b.css';
import K_PRO_C from '../css/kit-pro-c.css';
import K_PRO_D from '../css/kit-pro-d.css';
import K_PRO_E from '../css/kit-pro-e.css';
import K_PRO_F from '../css/kit-pro-f.css';
import K_PRO_G from '../css/kit-pro-g.css';
import K_PRO_H from '../css/kit-pro-h.css';
import K_PRO_I from '../css/kit-pro-i.css';
import K_PRO_J from '../css/kit-pro-j.css';
import K_PRO_K from '../css/kit-pro-k.css';
import K_PRO_L from '../css/kit-pro-l.css';
import K_PRO_M from '../css/kit-pro-m.css';
import K_PRO_N from '../css/kit-pro-n.css';
import K_PRO_O from '../css/kit-pro-o.css';
import K_PRO_P from '../css/kit-pro-p.css';
import K_PRO_Q from '../css/kit-pro-q.css';
import K_WRITE from '../css/kit-write.css';
import K_WRITE_B from '../css/kit-write-b.css';
import K_DEV from '../css/kit-dev.css';
import K_X_S from '../css/kit-x-s.css';
import K_X_T from '../css/kit-x-t.css';
import K_X_W from '../css/kit-x-w.css';
import K_X_H from '../css/kit-x-h.css';
import K_X_C from '../css/kit-x-c.css';
import K_GROW_A from '../css/kit-grow-a.css';
import K_GROW_B from '../css/kit-grow-b.css';
import K_SOCIAL from '../css/kit-social.css';
import K_STUDIO from '../css/kit-studio.css';
import K_STUDIO_TOOLS from '../css/kit-studio-tools.css';
const KIT_CSS = [LIVE_CSS, K_IMAGE, K_TEXT, K_CALC, K_QR, K_MEDIA, K_SHOPIFY, K_SHOPIFY_CALC, K_SHOPIFY_UI, K_STUDIO, K_STUDIO_TOOLS, K_OFFICE, K_PRO_A, K_PRO_B, K_PRO_C, K_PRO_D, K_PRO_E, K_PRO_F, K_PRO_G, K_PRO_H, K_PRO_I, K_PRO_J, K_PRO_K, K_PRO_L, K_PRO_M, K_PRO_N, K_PRO_O, K_PRO_P, K_PRO_Q, K_WRITE, K_WRITE_B, K_DEV, K_X_S, K_X_T, K_X_W, K_X_H, K_X_C, K_GROW_A, K_GROW_B, K_SOCIAL].join(String.fromCharCode(10));

const BASE = new URL('../', import.meta.url).href;
let cssPromise, libsPromise;

function loadScript(src) {
  return new Promise((res, rej) => {
    const s = document.createElement('script'); s.src = src; s.async = true;
    s.onload = () => res(); s.onerror = () => rej(new Error('load ' + src));
    document.head.append(s);
  });
}
// Some sites ship an AMD loader (define.amd); the UMD libraries would register there instead of on window.
let KIT_MODE = false; // set per mount: true on /online-tools pages (the element has a kit attribute or hub=all)
function loadLibs() {
  libsPromise ||= (async () => {
    const d = window.define; try { window.define = undefined; } catch (e) { /* ignore */ }
    try {
      await Promise.all([
        window.PDFLib || KIT_MODE ? 0 : loadScript(BASE + 'vendor/pdf-lib.min.js'), // the online-tools kits do not use pdf-lib
        window.fflate ? 0 : loadScript(BASE + 'vendor/fflate.js')
      ]);
    } finally { try { window.define = d; } catch (e) { /* ignore */ } }
  })().catch(e => { libsPromise = null; throw e; });
  return libsPromise;
}
function loadCss() {
  cssPromise ||= Promise.resolve().then(() => {
    // the site font is loaded once for the whole page (the header and FAQ use the same link); falls back to the system font
    if (!document.getElementById('es-font')) {
      const f = document.createElement('link'); f.id = 'es-font'; f.rel = 'stylesheet';
      f.href = 'https://fonts.googleapis.com/css2?family=Schibsted+Grotesk:wght@400;500;600;700;800&display=swap'; document.head.append(f);
    }
    return (BASE_CSS.replace(/:root\s*\{/, ':host{').replace(/^html\s*\{[^}]*\}/m, '').replace(/body\.embed\b/g, '.root.embed').replace(/^body\s*\{/m, '.root{')) + KIT_CSS;
  });
  return cssPromise;
}

// Make the Wix box that holds this element exactly as tall as the content, and let the page sections follow it.
function fit(el, root) {
  if (el._fit) el._fit.disconnect();
  const box = el.closest('[id^="comp-"]');
  if (!box || !('ResizeObserver' in window)) return;
  const apply = () => {
    if (!el.isConnected) return;
    const h = Math.ceil(root.getBoundingClientRect().height);
    if (h < 40) return;
    if (box.getBoundingClientRect().height !== h) box.style.setProperty('height', h + 'px', 'important');
    if (!el._free) {
      el._free = 1;
      for (let n = box.parentElement; n && n.tagName !== 'MAIN' && n.id !== 'masterPage'; n = n.parentElement) n.style.setProperty('min-height', '0', 'important');
      const sec = box.closest('section'); if (sec) sec.style.setProperty('height', 'auto', 'important');
    }
  };
  el._fit = new ResizeObserver(apply); el._fit.observe(root); apply();
}

// Wix swaps this element for a fresh copy a few seconds after load. The drawn tool is moved across, so anything already added stays.
let drawn = null; // { el, key }
const keyOf = el => ['tool', 'hub', 'base', 'kit'].map(a => el.getAttribute(a)).join('|');
function adopt(el) {
  if (!drawn || drawn.el === el || drawn.el.isConnected || drawn.key !== keyOf(el) || el.shadowRoot) return false;
  const old = drawn.el, root = el.attachShadow({ mode: 'open' });
  root.append(...old.shadowRoot.childNodes);
  if (old._fit) old._fit.disconnect();
  for (const type of ['dragover', 'drop']) el.addEventListener(type, e => e.preventDefault()); // a file dropped beside the box must not open in the tab
  setRoot(root, el); drawn.el = el;
  fit(el, root.querySelector('.root'));
  return true;
}

let seq = 0;
export async function mount(el) {
  if (adopt(el)) return;
  const mine = ++seq;
  KIT_MODE = el.hasAttribute('kit') || el.getAttribute('hub') === 'all';
  setLibLoader(loadLibs);
  const css = await loadCss(); // the PDF libraries are NOT awaited: the hub never needs them, tool pages load them while the page draws
  if (mine !== seq || !el.isConnected) return;
  const root = el.shadowRoot || el.attachShadow({ mode: 'open' });
  const mode = el.getAttribute('tool') ? 'is-tool' : 'is-hub';
  root.innerHTML = '<style>:host{all:initial;display:block;width:100%}' + css + '</style>' +
    '<div class="root embed ' + mode + '"><main class="wrap"><header id="head" class="head"></header><div id="main"></div><div id="related"></div><div id="trust"></div></main>' +
    '<div id="live" class="sr" role="status" aria-live="polite"></div></div>';
  setRoot(root, el);
  run({ key: el.getAttribute('tool') || '', hub: el.getAttribute('hub') || '', base: el.getAttribute('base') || '', embed: true, native: true });
  drawn = { el, key: keyOf(el) };
  fit(el, root.querySelector('.root'));
  if (el.getAttribute('tool')) loadLibs().catch(() => { /* retried when a file is added */ });
}
