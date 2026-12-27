/**
 * Only https URLs are accepted. Loopback http is allowed for local servers.
 * javascript: and other schemes are rejected.
 */
export function isAllowedServerUrl(url) {
  if (typeof url !== "string" || !url) {
    return false;
  }
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    return false;
  }
  if (parsed.username || parsed.password) {
    return false;
  }
  if (parsed.protocol === "https:") {
    return true;
  }
  const loopback =
    parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1";
  return parsed.protocol === "http:" && loopback;
}

export function isSameOriginMessage(event, origin) {
  const expected =
    origin || (typeof window !== "undefined" ? window.location.origin : "");
  return Boolean(event) && event.origin === expected;
}
