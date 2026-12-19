// Design Studio editor: the document store (project, selection, 100+ step undo/redo, autosave, events).
import { normalise } from './model.js';
import { deepClone, debounce } from './editor-util.js';

const MAX_HISTORY = 200;

export function createStore({ tool }) {
  let project = null;
  const undoS = [], redoS = [];
  let tx = null, sel = [], lastKey = '', lastAt = 0, saveWarned = false;
  const L = {};
  const on = (e, f) => { (L[e] ||= new Set()).add(f); return () => L[e] && L[e].delete(f); };
  const emit = (e, d) => { if (L[e]) for (const f of [...L[e]]) { try { f(d); } catch (err) { console.error(err); } } };
  const saveKey = 'es-studio:' + tool;
  const ids = () => new Set(project.els.map(e => e.id));

  function pruneSel() { const have = ids(); const n = sel.filter(i => have.has(i)); if (n.length !== sel.length) { sel = n; emit('selection', sel.slice()); } }
  const touch = p => { p.meta = p.meta || {}; p.meta.modified = new Date().toISOString(); };
  function pushUndo(snap) { undoS.push(snap); if (undoS.length > MAX_HISTORY) undoS.shift(); redoS.length = 0; emit('history'); }

  const save = debounce(() => {
    if (!project) return;
    try { localStorage.setItem(saveKey, JSON.stringify({ v: 1, savedAt: Date.now(), project })); saveWarned = false; }
    catch (e) { if (!saveWarned) { saveWarned = true; emit('savefail'); } }
  }, 700);

  const store = {
    on, emit,
    get project() { return project; },
    get saveKey() { return saveKey; },
    selection: () => sel.slice(),
    selected: () => sel.map(i => project.els.find(e => e.id === i)).filter(Boolean),
    isSelected: id => sel.includes(id),
    select(list, o = {}) {
      let n = (Array.isArray(list) ? list : list ? [list] : []).filter(Boolean);
      if (project) { const have = ids(); n = n.filter(i => have.has(i)); }
      if (o.add) n = [...new Set([...sel, ...n])];
      if (n.length === sel.length && n.every((v, i) => v === sel[i])) return;
      sel = n; emit('selection', sel.slice());
    },
    toggle(id) { store.select(sel.includes(id) ? sel.filter(i => i !== id) : [...sel, id]); },
    // Replace the whole document (loading a template, resuming, a new design). Clears history unless keepHistory.
    set(p, o = {}) {
      const next = o.raw ? p : normalise(p);
      if (o.keepHistory && project) { pushUndo(project); } else { undoS.length = 0; redoS.length = 0; }
      project = next; tx = null; lastKey = '';
      if (!o.keepSelection) sel = [];
      emit('selection', sel.slice()); emit('history'); emit('change', { kind: o.keepHistory ? 'edit' : 'load' });
      if (!o.noSave) save();
    },
    // Edit with history: fn mutates a deep copy (return false to cancel). opts.coalesce merges rapid edits into one undo step.
    update(fn, o = {}) {
      if (tx) { const r = fn(project); if (r !== false) { tx.changed = true; emit('change', { kind: 'live', ids: o.ids }); } return; }
      const before = project, draft = deepClone(project);
      if (fn(draft) === false) return;
      touch(draft);
      const now = Date.now();
      const merge = o.coalesce && o.coalesce === lastKey && now - lastAt < 1200 && undoS.length;
      if (!merge) pushUndo(before); else redoS.length = 0;
      lastKey = o.coalesce || ''; lastAt = now;
      project = draft; pruneSel();
      emit('change', { kind: 'edit', ids: o.ids }); emit('history'); save();
    },
    // Gestures (drag, resize, sliders, color picking): begin() once, live() many times, commit() once = one undo step.
    begin() { if (!tx) tx = { before: deepClone(project), changed: false }; },
    live(fn, o = {}) { if (!tx) store.begin(); const r = fn(project); if (r === false) return; tx.changed = true; emit('change', { kind: 'live', ids: o.ids }); },
    commit() {
      if (!tx) return false; const t = tx; tx = null; lastKey = '';
      if (!t.changed) return false;
      touch(project); pushUndo(t.before); pruneSel();
      emit('change', { kind: 'edit' }); save(); return true;
    },
    cancel() { if (!tx) return; const t = tx; tx = null; project = t.before; emit('change', { kind: 'undo' }); },
    get inTx() { return !!tx; },
    canUndo: () => undoS.length > 0, canRedo: () => redoS.length > 0,
    undo() { if (tx) store.commit(); if (!undoS.length) return false; redoS.push(project); project = undoS.pop(); lastKey = ''; pruneSel(); emit('change', { kind: 'undo' }); emit('history'); save(); return true; },
    redo() { if (tx) store.commit(); if (!redoS.length) return false; undoS.push(project); project = redoS.pop(); lastKey = ''; pruneSel(); emit('change', { kind: 'undo' }); emit('history'); save(); return true; },
    readSaved() {
      try { const raw = localStorage.getItem(saveKey); if (!raw) return null; const d = JSON.parse(raw); return d && d.project ? d : null; } catch (e) { return null; }
    },
    clearSaved() { try { localStorage.removeItem(saveKey); } catch (e) { /* ignore */ } },
    flushSave() { save.flush(); },
  };
  return store;
}
