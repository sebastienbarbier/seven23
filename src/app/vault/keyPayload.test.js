import { decodeKeyPayload, encodeKeyPayload } from "./keyPayload";

test("a vault key round trips through the versioned payload", () => {
  const cipher = "ab".repeat(32);
  const payload = encodeKeyPayload(cipher);
  expect(payload).toBe("seven23-key:v1:" + cipher);
  expect(decodeKeyPayload(payload)).toBe(cipher);
});

test("whitespace around a scanned payload is ignored", () => {
  expect(decodeKeyPayload("  seven23-key:v1:abc123 \n")).toBe("abc123");
});

test("other codes and empty keys are rejected", () => {
  expect(encodeKeyPayload("")).toBe(null);
  expect(encodeKeyPayload("has space")).toBe(null);
  expect(encodeKeyPayload(null)).toBe(null);
  expect(decodeKeyPayload("https://example.com")).toBe(null);
  expect(decodeKeyPayload("seven23-key:v2:abc")).toBe(null);
  expect(decodeKeyPayload("seven23-key:v1:")).toBe(null);
  expect(decodeKeyPayload("seven23-key:v1:bad key")).toBe(null);
});
