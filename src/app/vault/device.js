const DEVICE_KEYS = "seven23.vault.device";

function readAll() {
  if (typeof localStorage === "undefined") {
    return {};
  }
  try {
    return JSON.parse(localStorage.getItem(DEVICE_KEYS) || "{}");
  } catch {
    return {};
  }
}

export function deviceVaultId(shellUser) {
  if (!shellUser) {
    return "";
  }
  return shellUser.id || shellUser.email || "";
}

export function readDeviceVault(userId) {
  if (!userId) {
    return null;
  }
  return readAll()[userId] || null;
}

export function writeDeviceVault(userId, value) {
  if (!userId || typeof localStorage === "undefined") {
    return;
  }
  const all = readAll();
  all[userId] = value;
  localStorage.setItem(DEVICE_KEYS, JSON.stringify(all));
}

export function clearDeviceVault(userId) {
  if (!userId || typeof localStorage === "undefined") {
    return;
  }
  const all = readAll();
  delete all[userId];
  localStorage.setItem(DEVICE_KEYS, JSON.stringify(all));
}
