import {
  PASSPHRASE_ITERATIONS,
  RECOVERY_ITERATIONS,
  bytesToB64,
  generateMasterCipher,
  generateRecoveryKey,
  kdfIterations,
  prfSaltFromSlot,
  slotIterations,
  unwrapWithPrf,
  unwrapWithSecret,
  wrapWithPrf,
  wrapWithSecret,
} from "./crypto";

test("a new master cipher is 256 bits of hex", () => {
  const cipher = generateMasterCipher();
  expect(cipher).toMatch(/^[0-9a-f]{64}$/);
  expect(generateMasterCipher()).not.toBe(cipher);
});

test("a recovery key is grouped and unambiguous", () => {
  const key = generateRecoveryKey();
  expect(key).toMatch(/^[A-HJ-NP-Z2-9]{4}(-[A-HJ-NP-Z2-9]{4}){4}$/);
});

test("a passphrase wraps the cipher and the wrong secret fails", async () => {
  const cipher = "existing-cipher";
  const slot = await wrapWithSecret(
    cipher,
    "correct horse",
    "passphrase",
    1000
  );
  expect(slot.kind).toBe("passphrase");
  expect(slot.kdf_params).toEqual({
    name: "PBKDF2",
    hash: "SHA-256",
    iterations: 1000,
  });
  await expect(unwrapWithSecret(slot, "correct horse")).resolves.toBe(cipher);
  await expect(unwrapWithSecret(slot, "nope")).rejects.toThrow();
});

test("iteration helpers keep PBKDF2 defaults and honor overrides", () => {
  expect(kdfIterations("recovery_key")).toBe(RECOVERY_ITERATIONS);
  expect(kdfIterations("passphrase")).toBe(PASSPHRASE_ITERATIONS);
  expect(kdfIterations("passphrase", 1000)).toBe(1000);
  expect(slotIterations({})).toBe(PASSPHRASE_ITERATIONS);
  expect(slotIterations({ kdf_params: { iterations: 12 } })).toBe(12);
  const salt = new Uint8Array([1, 2, 3, 4]);
  expect(prfSaltFromSlot({ salt: bytesToB64(salt) })).toEqual(salt);
  expect(bytesToB64(new ArrayBuffer(2)).length).toBeGreaterThan(0);
});

test("production iteration counts stay on PBKDF2-SHA256", async () => {
  const slot = await wrapWithSecret(
    "cipher",
    "recovery-secret",
    "recovery_key",
    1000
  );
  expect(RECOVERY_ITERATIONS).toBeGreaterThan(100000);
  expect(PASSPHRASE_ITERATIONS).toBeGreaterThan(RECOVERY_ITERATIONS);
  expect(slot.kdf_params.hash).toBe("SHA-256");
});

test("a passkey PRF secret wraps the same cipher", async () => {
  const cipher = generateMasterCipher();
  const prf = crypto.getRandomValues(new Uint8Array(32));
  const salt = crypto.getRandomValues(new Uint8Array(32));
  const slot = await wrapWithPrf(cipher, prf, salt);
  expect(slot.kind).toBe("passkey_prf");
  await expect(unwrapWithPrf(slot, prf)).resolves.toBe(cipher);
  const other = crypto.getRandomValues(new Uint8Array(32));
  await expect(unwrapWithPrf(slot, other)).rejects.toThrow();
});
