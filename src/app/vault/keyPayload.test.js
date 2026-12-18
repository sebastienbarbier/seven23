import {
  openKeyTransfer,
  readKeyTransfer,
  sealKeyTransfer,
} from "./keyPayload";

test("a sealed key round trips only with the pairing code", async () => {
  const cipher = "ab".repeat(32);
  const now = 1_700_000_000_000;
  const sealed = await sealKeyTransfer(cipher, now);
  expect(sealed.payload.startsWith("seven23-key:v2:")).toBe(true);
  expect(sealed.payload.includes(cipher)).toBe(false);
  expect(readKeyTransfer(sealed.payload).expires).toBe(now + 60000);
  await expect(
    openKeyTransfer(sealed.payload, sealed.code, now + 1000)
  ).resolves.toBe(cipher);
  await expect(
    openKeyTransfer(sealed.payload, "WRONG-CODE", now + 1000)
  ).resolves.toBe(null);
  await expect(
    openKeyTransfer(sealed.payload, sealed.code, now + 120000)
  ).resolves.toBe(null);
});

test("raw v1 keys and other codes are rejected", () => {
  expect(readKeyTransfer("seven23-key:v1:abc")).toBe(null);
  expect(readKeyTransfer("https://example.com")).toBe(null);
});

test("an empty cipher is not sealed", async () => {
  await expect(sealKeyTransfer("  ")).resolves.toBe(null);
});
