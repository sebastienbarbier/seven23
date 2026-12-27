const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

export const PASSPHRASE_ITERATIONS = 600000;
export const RECOVERY_ITERATIONS = 210000;

const RECOVERY_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function bytesToB64(bytes) {
  const view = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let binary = "";
  for (let i = 0; i < view.length; i++) {
    binary += String.fromCharCode(view[i]);
  }
  return btoa(binary);
}

export function b64ToBytes(value) {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function randomBytes(length) {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  return bytes;
}

export function generateMasterCipher() {
  return Array.from(randomBytes(32))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

export function generateRecoveryKey() {
  const alphabet = RECOVERY_ALPHABET;
  let raw = "";
  while (raw.length < 20) {
    const bytes = randomBytes(32);
    for (let i = 0; i < bytes.length && raw.length < 20; i++) {
      const index = bytes[i];
      if (index < alphabet.length * 8) {
        raw += alphabet[index % alphabet.length];
      }
    }
  }
  return raw.match(/.{1,4}/g).join("-");
}

export async function deriveAesKey(secret, salt, iterations) {
  const material = await crypto.subtle.importKey(
    "raw",
    textEncoder.encode(secret),
    "PBKDF2",
    false,
    ["deriveKey"]
  );
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", salt, iterations, hash: "SHA-256" },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  );
}

export async function importRawAesKey(rawBytes) {
  return crypto.subtle.importKey("raw", rawBytes, "AES-GCM", false, [
    "encrypt",
    "decrypt",
  ]);
}

export async function wrapCipherWithKey(aesKey, cipher, additionalData) {
  const iv = randomBytes(12);
  const params = { name: "AES-GCM", iv };
  if (additionalData) {
    params.additionalData = additionalData;
  }
  const wrapped = await crypto.subtle.encrypt(
    params,
    aesKey,
    textEncoder.encode(cipher)
  );
  return {
    iv: bytesToB64(iv),
    wrapped_key: bytesToB64(new Uint8Array(wrapped)),
  };
}

export async function unwrapCipherWithKey(
  aesKey,
  ivB64,
  wrappedB64,
  additionalData
) {
  const params = { name: "AES-GCM", iv: b64ToBytes(ivB64) };
  if (additionalData) {
    params.additionalData = additionalData;
  }
  const plain = await crypto.subtle.decrypt(
    params,
    aesKey,
    b64ToBytes(wrappedB64)
  );
  return textDecoder.decode(plain);
}

export function kdfIterations(kind, iterations) {
  if (iterations) {
    return iterations;
  }
  if (kind === "recovery_key") {
    return RECOVERY_ITERATIONS;
  }
  return PASSPHRASE_ITERATIONS;
}

export function slotIterations(slot) {
  if (slot.kdf_params && slot.kdf_params.iterations) {
    return slot.kdf_params.iterations;
  }
  return PASSPHRASE_ITERATIONS;
}

export async function wrapWithSecret(cipher, secret, kind, iterations, userId) {
  const salt = randomBytes(16);
  const rounds = kdfIterations(kind, iterations);
  const key = await deriveAesKey(secret, salt, rounds);
  const wrapped = await wrapCipherWithKey(
    key,
    cipher,
    userId ? vaultAad(userId) : undefined
  );
  return {
    kind,
    salt: bytesToB64(salt),
    iv: wrapped.iv,
    wrapped_key: wrapped.wrapped_key,
    kdf_params: { name: "PBKDF2", hash: "SHA-256", iterations: rounds },
  };
}

export async function unwrapWithSecret(slot, secret, userId) {
  const iterations = slotIterations(slot);
  const key = await deriveAesKey(secret, b64ToBytes(slot.salt), iterations);
  return unwrapCipherWithKey(
    key,
    slot.iv,
    slot.wrapped_key,
    userId ? vaultAad(userId) : undefined
  );
}

export function vaultAad(userId) {
  return textEncoder.encode("seven23|" + (userId || ""));
}

async function importPrfKey(prfBytes) {
  const material = await crypto.subtle.importKey(
    "raw",
    prfBytes,
    "HKDF",
    false,
    ["deriveKey"]
  );
  return crypto.subtle.deriveKey(
    {
      name: "HKDF",
      hash: "SHA-256",
      salt: textEncoder.encode("seven23-prf-v1"),
      info: textEncoder.encode("aes-gcm"),
    },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  );
}

export async function wrapWithPrf(cipher, prfBytes, prfSalt, userId) {
  const key = await importPrfKey(prfBytes);
  const wrapped = await wrapCipherWithKey(
    key,
    cipher,
    userId ? vaultAad(userId) : undefined
  );
  return {
    kind: "passkey_prf",
    salt: bytesToB64(prfSalt),
    iv: wrapped.iv,
    wrapped_key: wrapped.wrapped_key,
    kdf_params: { name: "prf", hash: "none" },
  };
}

export async function unwrapWithPrf(slot, prfBytes, userId) {
  const key = await importPrfKey(prfBytes);
  return unwrapCipherWithKey(
    key,
    slot.iv,
    slot.wrapped_key,
    userId ? vaultAad(userId) : undefined
  );
}

export function prfSaltFromSlot(slot) {
  return b64ToBytes(slot.salt);
}
