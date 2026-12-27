const DB_NAME = "seven23-device-keys";
const STORE = "keys";
const sessionCiphers = new Map();

function openDb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB is not available"));
      return;
    }
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE)) {
        request.result.createObjectStore(STORE);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export function deviceVaultId(shellUser) {
  if (!shellUser) {
    return "";
  }
  return shellUser.id || shellUser.email || "";
}

export function rememberSessionCipher(userId, cipher) {
  if (userId && cipher) {
    sessionCiphers.set(userId, cipher);
  }
}

export function readSessionCipher(userId) {
  if (!userId) {
    return "";
  }
  return sessionCiphers.get(userId) || "";
}

export function clearSessionCiphers() {
  sessionCiphers.clear();
}

export async function saveDeviceKey(userId, cryptoKey) {
  if (!userId || !cryptoKey) {
    return;
  }
  const db = await openDb();
  await new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).put(cryptoKey, userId);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

export async function loadDeviceKey(userId) {
  if (!userId) {
    return null;
  }
  const db = await openDb();
  const key = await new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, "readonly");
    const request = tx.objectStore(STORE).get(userId);
    request.onsuccess = () => resolve(request.result || null);
    request.onerror = () => reject(request.error);
  });
  db.close();
  return key;
}

export async function clearDeviceKey(userId) {
  clearSessionCiphers();
  if (typeof localStorage !== "undefined") {
    localStorage.removeItem("seven23.vault.device");
  }
  if (!userId || typeof indexedDB === "undefined") {
    return;
  }
  const db = await openDb();
  await new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).delete(userId);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

export function readDeviceVault() {
  return null;
}

export function writeDeviceVault() {}

export function clearDeviceVault(userId) {
  return clearDeviceKey(userId);
}
