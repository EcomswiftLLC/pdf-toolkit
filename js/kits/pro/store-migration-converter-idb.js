// Tiny IndexedDB key/value store so uploaded files are still there after the buyer returns from checkout.
// Every call fails quietly: a blocked or full database never stops the tool.
const open = () => new Promise((res, rej) => {
  const r = indexedDB.open('es-pro-d', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('kv');
  r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
});
async function run(mode, fn) {
  try {
    const db = await open();
    return await new Promise((res, rej) => {
      const tx = db.transaction('kv', mode), rq = fn(tx.objectStore('kv'));
      tx.oncomplete = () => { db.close(); res(rq.result); };
      tx.onerror = tx.onabort = () => { db.close(); rej(tx.error); };
    });
  } catch (e) { return undefined; }
}
export const idbGet = k => run('readonly', s => s.get(k));
export const idbSet = (k, v) => run('readwrite', s => s.put(v, k));
export const idbDel = k => run('readwrite', s => s.delete(k));
