import { API_DEFAULT_URL } from "../constants";
import {
  HOST_SERVER_KEY,
  SHELLUI_DEFAULT_ADMIN,
  SHELLUI_DEFAULT_COMPANY_ID,
  SHELLUI_DEFAULT_IDENTITY,
  readStoredServerUrl,
  resolveShellui,
} from "./config";

test("missing shellui config uses the EU defaults", () => {
  expect(resolveShellui(undefined)).toEqual({
    identity_url: SHELLUI_DEFAULT_IDENTITY,
    company_id: SHELLUI_DEFAULT_COMPANY_ID,
    admin_url: SHELLUI_DEFAULT_ADMIN,
  });
  expect(resolveShellui(null).company_id).toBe(8);
});

test("self-hosted identity can omit company id and set its own URLs", () => {
  expect(
    resolveShellui({
      identity_url: "https://id.example.com/",
      company_id: null,
      admin_url: "https://admin.example.com/",
    })
  ).toEqual({
    identity_url: "https://id.example.com",
    company_id: null,
    admin_url: "https://admin.example.com",
  });
});

test("non-string shellui urls are ignored", () => {
  expect(
    resolveShellui({ identity_url: 8, admin_url: false }).identity_url
  ).toBe(SHELLUI_DEFAULT_IDENTITY);
});

test("a numeric company id is preserved", () => {
  expect(resolveShellui({ company_id: 3 }).company_id).toBe(3);
});

test("stored server url prefers the host key, then redux persist", () => {
  const store = {};
  global.localStorage = {
    getItem(key) {
      return Object.prototype.hasOwnProperty.call(store, key)
        ? store[key]
        : null;
    },
    setItem(key, value) {
      store[key] = String(value);
    },
  };
  expect(readStoredServerUrl()).toBe(API_DEFAULT_URL);
  store["persist:root"] = JSON.stringify({
    server: JSON.stringify({ url: "https://example.test/" }),
  });
  expect(readStoredServerUrl()).toBe("https://example.test");
  store["persist:root"] = "{";
  expect(readStoredServerUrl()).toBe(API_DEFAULT_URL);
  store[HOST_SERVER_KEY] = "https://custom.test/";
  expect(readStoredServerUrl()).toBe("https://custom.test");
  delete global.localStorage;
  expect(readStoredServerUrl()).toBe(API_DEFAULT_URL);
});
