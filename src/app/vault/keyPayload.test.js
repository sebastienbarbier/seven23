import {
  isTransferExpired,
  openKeyTransfer,
  readKeyTransfer,
  sealKeyTransfer,
  TRANSFER_LIFETIME_MS,
} from "./keyPayload";

test("a sealed key round trips only with the pairing code", async () => {
  const cipher = "ab".repeat(32);
  const now = 1_700_000_000_000;
  const sealed = await sealKeyTransfer(cipher, now);
  expect(sealed.payload.startsWith("seven23-key:v2:")).toBe(true);
  expect(sealed.payload.includes(cipher)).toBe(false);
  expect(readKeyTransfer(sealed.payload).expires).toBe(
    now + TRANSFER_LIFETIME_MS
  );
  await expect(
    openKeyTransfer(sealed.payload, sealed.code, now + 1000)
  ).resolves.toBe(cipher);
  await expect(
    openKeyTransfer(sealed.payload, "WRONG-CODE", now + 1000)
  ).resolves.toBe(null);
  await expect(
    openKeyTransfer(sealed.payload, sealed.code, now + TRANSFER_LIFETIME_MS + 1)
  ).resolves.toBe(null);
});

test("the pairing code can be typed in any style", async () => {
  const sealed = await sealKeyTransfer("secret");
  const typed = [
    sealed.code.toLowerCase(),
    sealed.code.replace(/-/g, " "),
    ` ${sealed.code.replace(/-/g, "")} `,
  ];
  for (const code of typed) {
    expect(await openKeyTransfer(sealed.payload, code)).toBe("secret");
  }
  expect(await openKeyTransfer(sealed.payload, " - ")).toBe(null);
});

test("an expired code is told apart from a wrong one", async () => {
  const now = 1_700_000_000_000;
  const { payload } = await sealKeyTransfer("secret", now);
  expect(isTransferExpired(payload, now + TRANSFER_LIFETIME_MS)).toBe(false);
  expect(isTransferExpired(payload, now + TRANSFER_LIFETIME_MS + 1)).toBe(true);
  expect(isTransferExpired("nonsense", now)).toBe(true);
});

test("raw v1 keys and other codes are rejected", () => {
  expect(readKeyTransfer("seven23-key:v1:abc")).toBe(null);
  expect(readKeyTransfer("https://example.com")).toBe(null);
});

test("an empty cipher is not sealed", async () => {
  await expect(sealKeyTransfer("  ")).resolves.toBe(null);
});
