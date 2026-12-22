import { b64ToBytes, bytesToB64, deriveAesKey, randomBytes } from "./crypto";

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const PAIRING_ITERATIONS = 100000;

/** How long a QR code can be used. */
export const TRANSFER_LIFETIME_MS = 3 * 60 * 1000;

function pairingCode() {
  let raw = "";
  while (raw.length < 12) {
    const bytes = randomBytes(16);
    for (let i = 0; i < bytes.length && raw.length < 12; i++) {
      raw += ALPHABET[bytes[i] % ALPHABET.length];
    }
  }
  return raw.match(/.{1,4}/g).join("-");
}

/**
 * Encrypt the master key for a short QR handoff.
 * The QR holds ciphertext only. The pairing code stays beside the image.
 */
export async function sealKeyTransfer(cipher, now = Date.now()) {
  const value = typeof cipher === "string" ? cipher.trim() : "";
  if (!value || /\s/.test(value)) {
    return null;
  }
  const code = pairingCode();
  const salt = randomBytes(16);
  const iv = randomBytes(12);
  const expires = now + TRANSFER_LIFETIME_MS;
  const key = await deriveAesKey(
    code.replace(/-/g, ""),
    salt,
    PAIRING_ITERATIONS
  );
  const encrypted = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    textEncoder.encode(value)
  );
  const payload = [
    "seven23-key",
    "v2",
    String(expires),
    bytesToB64(salt),
    bytesToB64(iv),
    bytesToB64(new Uint8Array(encrypted)),
  ].join(":");
  return { payload, code, expires };
}

export function readKeyTransfer(payload) {
  const value = typeof payload === "string" ? payload.trim() : "";
  const parts = value.split(":");
  if (parts.length !== 6 || parts[0] !== "seven23-key" || parts[1] !== "v2") {
    return null;
  }
  const expires = Number(parts[2]);
  if (!Number.isFinite(expires)) {
    return null;
  }
  return { expires, salt: parts[3], iv: parts[4], wrapped: parts[5] };
}

/** The code as shown, whatever case, spaces, or dashes it was typed with. */
function normalizePairingCode(code) {
  return String(code || "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");
}

export function isTransferExpired(payload, now = Date.now()) {
  const parsed = readKeyTransfer(payload);
  return !parsed || now > parsed.expires;
}

export async function openKeyTransfer(payload, code, now = Date.now()) {
  const parsed = readKeyTransfer(payload);
  const secret = normalizePairingCode(code);
  if (!parsed || !secret || now > parsed.expires) {
    return null;
  }
  try {
    const key = await deriveAesKey(
      secret,
      b64ToBytes(parsed.salt),
      PAIRING_ITERATIONS
    );
    const plain = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: b64ToBytes(parsed.iv) },
      key,
      b64ToBytes(parsed.wrapped)
    );
    const cipher = textDecoder.decode(plain);
    if (!cipher || /\s/.test(cipher)) {
      return null;
    }
    return cipher;
  } catch {
    return null;
  }
}
