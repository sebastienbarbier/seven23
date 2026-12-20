import {
  numericCompanyId,
  readClientDeviceId,
  readClientTimezone,
  sanitizeLanguage,
} from "./clientContext";

test("only a positive company id is kept", () => {
  expect(numericCompanyId(8)).toBe(8);
  expect(numericCompanyId("12")).toBe(12);
  expect(numericCompanyId(null)).toBeNull();
  expect(numericCompanyId("")).toBeNull();
  expect(numericCompanyId("8abc")).toBeNull();
  expect(numericCompanyId(0)).toBeNull();
});

test("timezone and language hints stay within the identity limits", () => {
  const zone = readClientTimezone();
  expect(zone === "" || zone.length <= 64).toBe(true);
  expect(sanitizeLanguage("en")).toBe("en");
  expect(sanitizeLanguage("fr-FR")).toBe("fr-FR");
  expect(sanitizeLanguage("not a language")).toBe("");
  expect(sanitizeLanguage(null)).toBe("");
});

test("a missing or invalid timezone is ignored", () => {
  const intl = global.Intl;
  delete global.Intl;
  expect(readClientTimezone()).toBe("");
  global.Intl = intl;
  const original = Intl.DateTimeFormat;
  Intl.DateTimeFormat = () => ({
    resolvedOptions: () => ({ timeZone: 4 }),
  });
  expect(readClientTimezone()).toBe("");
  Intl.DateTimeFormat = () => ({
    resolvedOptions: () => ({ timeZone: "Not A Zone" }),
  });
  expect(readClientTimezone()).toBe("");
  Intl.DateTimeFormat = () => {
    throw new Error("unavailable");
  };
  expect(readClientTimezone()).toBe("");
  Intl.DateTimeFormat = original;
});

test("storage failures do not invent a device id", () => {
  expect(
    readClientDeviceId({
      getItem() {
        throw new Error("blocked");
      },
      setItem() {},
    })
  ).toBe("");
  const longId = "x".repeat(200);
  const storage = {
    getItem() {
      return longId;
    },
    setItem(key, value) {
      this.saved = value;
    },
  };
  const created = readClientDeviceId(storage);
  expect(created.length).toBeLessThanOrEqual(128);
  expect(storage.saved).toBe(created);
});

test("the device id is created once and reused", () => {
  const data = {};
  const storage = {
    getItem(key) {
      return Object.prototype.hasOwnProperty.call(data, key) ? data[key] : null;
    },
    setItem(key, value) {
      data[key] = String(value);
    },
  };
  const first = readClientDeviceId(storage);
  const second = readClientDeviceId(storage);
  expect(first).toBe(second);
  expect(first.length).toBeGreaterThan(0);
  expect(readClientDeviceId(null)).toBe("");
});
