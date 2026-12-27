const DEVICE_ID_STORAGE_KEY = "shellui_auth_client_device_id";
const TIME_ZONE_PATTERN = /^[A-Za-z0-9_+/\\-]{1,64}$/;
const LANGUAGE_PATTERN = /^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8})*$/;

/**
 * Numeric Shellui company id, or null when the server has not created one.
 */
export function numericCompanyId(value) {
  if (typeof value === "number" && Number.isInteger(value) && value > 0) {
    return value;
  }
  if (typeof value === "string" && /^[1-9]\d*$/.test(value.trim())) {
    return Number(value.trim());
  }
  return null;
}

export function readClientTimezone() {
  if (
    typeof Intl === "undefined" ||
    typeof Intl.DateTimeFormat !== "function"
  ) {
    return "";
  }
  try {
    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (typeof timeZone !== "string") {
      return "";
    }
    const trimmed = timeZone.trim();
    if (!trimmed || trimmed.length > 64 || !TIME_ZONE_PATTERN.test(trimmed)) {
      return "";
    }
    return trimmed;
  } catch {
    return "";
  }
}

export function readClientDeviceId(storage) {
  const store =
    storage || (typeof localStorage !== "undefined" ? localStorage : null);
  if (!store) {
    return "";
  }
  try {
    const existing = store.getItem(DEVICE_ID_STORAGE_KEY);
    if (existing && existing.trim() && existing.trim().length <= 128) {
      return existing.trim();
    }
    const created =
      globalThis.crypto && typeof globalThis.crypto.randomUUID === "function"
        ? globalThis.crypto.randomUUID()
        : String(Date.now());
    const trimmed = created.slice(0, 128);
    store.setItem(DEVICE_ID_STORAGE_KEY, trimmed);
    return trimmed;
  } catch {
    return "";
  }
}

export function sanitizeLanguage(value) {
  if (typeof value !== "string") {
    return "";
  }
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 32 || !LANGUAGE_PATTERN.test(trimmed)) {
    return "";
  }
  return trimmed;
}
