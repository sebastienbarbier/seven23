/** Messages the app and the fullscreen host exchange. The SDK only delivers SHELLUI_ types. */
export const MAGIC_LINK_REQUEST = "SHELLUI_SEVEN23_MAGIC_LINK";
export const LOGIN_RESULT = "SHELLUI_SEVEN23_LOGIN_RESULT";
export const AUTH_SETTINGS_REQUEST = "SHELLUI_SEVEN23_AUTH_SETTINGS_REQUEST";
export const AUTH_SETTINGS_RESULT = "SHELLUI_SEVEN23_AUTH_SETTINGS";
export const LOGIN_NOTICE_REQUEST = "SHELLUI_SEVEN23_LOGIN_NOTICE_REQUEST";
export const LOGIN_NOTICE_RESULT = "SHELLUI_SEVEN23_LOGIN_NOTICE";

export const SESSION_STATUS_REQUEST = "SHELLUI_SEVEN23_SESSION_STATUS_REQUEST";
export const SESSION_STATUS_RESULT = "SHELLUI_SEVEN23_SESSION_STATUS";

export const OAUTH_REDIRECT_PATH = "/login/callback";

export function messageId() {
  if (globalThis.crypto && typeof globalThis.crypto.randomUUID === "function") {
    return globalThis.crypto.randomUUID();
  }
  return String(Date.now()) + Math.random().toString(16).slice(2);
}

export function sameRequest(message, id) {
  const payload = message && message.payload;
  return Boolean(payload && payload.id && payload.id === id);
}
