// Mounts one design tool straight from the source modules (no bundle). ?tool=logo|flyer|poster  ?fresh clears autosave
import { mountStudio } from '../../js/kits/studio/editor.js';
import { setRoot } from '../../js/core.js';
const q = new URLSearchParams(location.search), tool = q.get('tool') || 'logo';
setRoot(document, window);
if (q.get('fresh') !== null) { try { Object.keys(localStorage).filter(k => k.startsWith('es-studio')).forEach(k => localStorage.removeItem(k)); } catch (e) { /* ignore */ } }
const mod = await import(tool === 'flyer' ? '../../js/kits/studio/flyer.js' : tool === 'poster' ? '../../js/kits/studio/poster.js' : '../../js/kits/studio/logo.js');
const impl = mod.default;
const m = mountStudio(document.getElementById('host'), impl.config());
window.__studio = m; window.__ready = true;
