// Stockage local (IndexedDB). Les données restent sur l'appareil.
const DB = (() => {
  const NAME = 'al-abrare-shop';
  const VERSION = 2;
  const STORES = ['clients', 'commandes', 'mouvements'];
  let dbPromise;

  function open() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(NAME, VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains('clients')) {
          db.createObjectStore('clients', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('commandes')) {
          const s = db.createObjectStore('commandes', { keyPath: 'id' });
          s.createIndex('clientId', 'clientId');
        }
        if (!db.objectStoreNames.contains('mouvements')) {
          const m = db.createObjectStore('mouvements', { keyPath: 'id' });
          m.createIndex('date', 'date');
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    return dbPromise;
  }

  async function tx(store, mode, fn) {
    const db = await open();
    return new Promise((resolve, reject) => {
      const t = db.transaction(store, mode);
      const s = t.objectStore(store);
      let result;
      Promise.resolve(fn(s)).then(r => { result = r; });
      t.oncomplete = () => resolve(result);
      t.onerror = () => reject(t.error);
      t.onabort = () => reject(t.error);
    });
  }

  const reqP = req => new Promise((res, rej) => {
    req.onsuccess = () => res(req.result);
    req.onerror = () => rej(req.error);
  });

  return {
    STORES,
    all: store => tx(store, 'readonly', s => reqP(s.getAll())),
    get: (store, id) => tx(store, 'readonly', s => reqP(s.get(id))),
    put: (store, obj) => tx(store, 'readwrite', s => reqP(s.put(obj))),
    del: (store, id) => tx(store, 'readwrite', s => reqP(s.delete(id))),
    clear: store => tx(store, 'readwrite', s => reqP(s.clear())),
    uid: () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8),
  };
})();
