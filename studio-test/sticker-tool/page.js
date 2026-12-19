// Mounts the sticker tool. ?fresh clears saved designs. ?real mounts through stickerTool.mount (no api handle, just the cleanup).
import { setRoot } from '../../js/core.js';
import { mountStudio } from '../../js/kits/studio/editor.js';
import { stickerTool, stickerConfig } from '../../js/kits/studio/sticker.js';
const q = new URLSearchParams(location.search);
setRoot(document, window);
if (q.get('fresh') !== null) { try { Object.keys(localStorage).filter(k => k.startsWith('es-studio')).forEach(k => localStorage.removeItem(k)); indexedDB.deleteDatabase('es-sticker-test'); indexedDB.deleteDatabase('es-studio-sticker'); } catch (e) { /* ignore */ } }
const app = document.getElementById('app');
window.__log = [];
if (q.get('real') !== null) { window.__cleanup = stickerTool.mount(app, {}); }
else { const cfg = stickerConfig(); window.__cfg = cfg; window.__studio = mountStudio(app, cfg); }
window.__ready = true;
