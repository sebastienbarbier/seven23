export const KEY_PAYLOAD_PREFIX = "seven23-key:v1:";

/**
 * Encode the vault master key for a QR code.
 * The payload never includes a server address and is not sent anywhere.
 */
export function encodeKeyPayload(cipher) {
  const value = typeof cipher === "string" ? cipher.trim() : "";
  if (!value || /\s/.test(value)) {
    return null;
  }
  return KEY_PAYLOAD_PREFIX + value;
}

/**
 * Return the cipher from a scanned payload, or null when the format is wrong.
 */
export function decodeKeyPayload(payload) {
  const value = typeof payload === "string" ? payload.trim() : "";
  if (!value.startsWith(KEY_PAYLOAD_PREFIX)) {
    return null;
  }
  const cipher = value.slice(KEY_PAYLOAD_PREFIX.length).trim();
  if (!cipher || /\s/.test(cipher) || cipher.length > 512) {
    return null;
  }
  return cipher;
}
