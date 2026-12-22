// Keeps uploaded files on this device (IndexedDB) so they are still there after a visit to checkout.
const open = () => new Promise((res, rej) => {
  const r = indexedDB.open('es-pro-files', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('kv');
  r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
});
async function run(mode, fn) {
  try {
    const db = await open();
    return await new Promise((res, rej) => {
      const tx = db.transaction('kv', mode), q = fn(tx.objectStore('kv'));
      tx.oncomplete = () => { db.close(); res(q.result); }; tx.onerror = tx.onabort = () => { db.close(); rej(tx.error); };
    });
  } catch (e) { return undefined; } // storage blocked or full: the tool still works for this visit
}
export const idbGet = key => run('readonly', s => s.get(key));
export const idbSet = (key, value) => run('readwrite', s => s.put(value, key));
export const idbDel = key => run('readwrite', s => s.delete(key));
