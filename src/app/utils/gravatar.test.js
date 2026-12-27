import { webcrypto } from "crypto";
import { TextEncoder } from "util";

import { gravatarUrl } from "./gravatar";

const original = globalThis.crypto;

beforeAll(() => {
  globalThis.TextEncoder = globalThis.TextEncoder || TextEncoder;
});

function useCrypto(value) {
  Object.defineProperty(globalThis, "crypto", { value, configurable: true });
}

afterEach(() => useCrypto(original));

test("hashes the trimmed, lowercase address", async () => {
  useCrypto(webcrypto);
  const url = await gravatarUrl("  MyEmailAddress@example.com ");
  // Reference value from the Gravatar documentation.
  expect(url).toBe(
    "https://www.gravatar.com/avatar/84059b07d4be67b806386c0aad8070a23f18836bbaae342275dc0a83414c32ee?s=80&d=404"
  );
});

test("returns nothing without an address or without WebCrypto", async () => {
  useCrypto(webcrypto);
  expect(await gravatarUrl("")).toBe("");
  expect(await gravatarUrl(null)).toBe("");
  useCrypto(undefined);
  expect(await gravatarUrl("a@b.c")).toBe("");
});
