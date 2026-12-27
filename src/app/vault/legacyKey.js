/*
  Seven23 2.x kept the encryption key in the persisted `user` state. 3.x never
  persists it, so the first start would erase the only copy of anyone who
  forgot their password. Set it aside until their data is converted.
*/
const PERSISTED_STATE = "persist:root";
const LEGACY_KEY = "seven23.vault.legacy";

function parse(text) {
  try {
    return JSON.parse(text) || {};
  } catch {
    return {};
  }
}

function sameEmail(a, b) {
  return Boolean(a && b) && a.trim().toLowerCase() === b.trim().toLowerCase();
}

/** Call before redux-persist reads its state. It strips the key on first use. */
export function keepLegacyKey(storage) {
  const { cipher, profile } = parse(
    parse(storage.getItem(PERSISTED_STATE)).user
  );
  if (typeof cipher === "string" && cipher) {
    storage.setItem(
      LEGACY_KEY,
      JSON.stringify({ cipher, email: (profile && profile.email) || "" })
    );
  }
}

export function readLegacyKey(storage) {
  return parse(storage.getItem(LEGACY_KEY)).cipher || "";
}

/** The key opened this account's data and was replaced. */
export function forgetLegacyKey(storage) {
  storage.removeItem(LEGACY_KEY);
}

/**
 * Forget the key once its owner has a vault, for example converted on another
 * device. Somebody else signing in on this browser must not erase it.
 */
export function forgetLegacyKeyOf(storage, email) {
  if (sameEmail(parse(storage.getItem(LEGACY_KEY)).email, email)) {
    forgetLegacyKey(storage);
  }
}
