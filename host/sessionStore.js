/**
 * Where the host page keeps the session. IndexedDB, not `localStorage`: a tab
 * can read an old `localStorage` value just after another tab changed it, and
 * using an old refresh token signs the user out.
 */
const DB_NAME = "seven23-host";
const STORE = "session";
const KEY = "current";

function openDb() {
  return new Promise((resolve, reject) => {
    const request = window.indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore(STORE);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function run(mode, work) {
  const db = await openDb();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      let result = null;
      work(tx.objectStore(STORE), (value) => {
        result = value;
      });
      tx.oncomplete = () => resolve(result);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

/** Tokens saved for one identity server. Without storage, all reads are null. */
export function createSessionStore(identityUrl) {
  const mine = (saved) =>
    saved && saved.identity === identityUrl ? saved.refresh : null;
  const save = (store, refresh) =>
    refresh
      ? store.put({ identity: identityUrl, refresh }, KEY)
      : store.delete(KEY);

  return {
    read: () =>
      run("readonly", (store, done) => {
        const request = store.get(KEY);
        request.onsuccess = () => done(mine(request.result));
      }).catch(() => null),
    write: (refresh) =>
      run("readwrite", (store) => save(store, refresh)).catch(() => null),
    /** Write only when nothing changed since `expected` was read. */
    replace: (expected, refresh) =>
      run("readwrite", (store) => {
        const request = store.get(KEY);
        request.onsuccess = () => {
          if (mine(request.result) === expected) {
            save(store, refresh);
          }
        };
      }).catch(() => null),
  };
}
