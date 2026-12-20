import { classifyAuthReturn } from "./authReturn";
import {
  peekLoginNotice,
  takeLoginNotice,
  writeLoginNotice,
} from "./loginNotice";
import {
  AUTH_SETTINGS_REQUEST,
  LOGIN_RESULT,
  MAGIC_LINK_REQUEST,
  messageId,
  sameRequest,
} from "./loginProtocol";

test("the app sign-in path stays on the host", () => {
  expect(classifyAuthReturn("https://next.seven23.io/sign-in").action).toBe(
    "stay"
  );
  expect(classifyAuthReturn("https://next.seven23.io/sign-in/").action).toBe(
    "stay"
  );
});

test("the shell login page returns to the app, with an error when one is present", () => {
  expect(classifyAuthReturn("https://app.seven23.io/login")).toEqual({
    action: "enter-app",
    notice: null,
  });
  expect(
    classifyAuthReturn(
      "https://app.seven23.io/login/?shellui_oauth_error=Expired%20link&shellui_oauth_error_code=token_expired"
    )
  ).toEqual({
    action: "enter-app",
    notice: { error: "Expired link", code: "token_expired" },
  });
});

test("a callback with a code stays on the host, and a bare error comes back", () => {
  expect(
    classifyAuthReturn(
      "https://app.seven23.io/login/callback?shellui_auth_code=abc&shellui_pkce_flow=mabc"
    ).action
  ).toBe("stay");
  expect(
    classifyAuthReturn(
      "https://app.seven23.io/login/callback?code=abc&provider=github"
    ).action
  ).toBe("stay");
  expect(
    classifyAuthReturn(
      "https://app.seven23.io/login/callback#access_token=secret"
    ).action
  ).toBe("stay");
  expect(
    classifyAuthReturn(
      "https://app.seven23.io/login/callback?error=access_denied&shellui_oauth_error_code=access_denied"
    )
  ).toEqual({
    action: "enter-app",
    notice: { error: "access_denied", code: "access_denied" },
  });
  expect(classifyAuthReturn("https://app.seven23.io/").action).toBe("stay");
  expect(classifyAuthReturn("not a url").action).toBe("stay");
});

test("login notices are one short message and are removed when read", () => {
  const storage = {
    value: null,
    setItem(_key, value) {
      this.value = value;
    },
    getItem() {
      return this.value;
    },
    removeItem() {
      this.value = null;
    },
  };
  expect(writeLoginNotice(storage, { error: "", code: "" })).toBe(false);
  expect(writeLoginNotice(storage, { error: "Expired", code: "expired" })).toBe(
    true
  );
  expect(peekLoginNotice(storage)).toEqual({
    error: "Expired",
    code: "expired",
  });
  expect(takeLoginNotice(storage)).toEqual({
    error: "Expired",
    code: "expired",
  });
  expect(takeLoginNotice(storage)).toBeNull();
  storage.setItem("seven23.login.notice", "{");
  expect(peekLoginNotice(storage)).toBeNull();
  expect(writeLoginNotice(storage, null)).toBe(false);
  expect(writeLoginNotice(storage, "nope")).toBe(false);
  expect(peekLoginNotice(null)).toBeNull();
  expect(
    writeLoginNotice(
      {
        setItem() {
          throw new Error("blocked");
        },
      },
      { error: "Expired", code: "expired" }
    )
  ).toBe(false);
  const stuck = {
    value: JSON.stringify({ error: "Still here", code: "expired" }),
    getItem() {
      return this.value;
    },
    removeItem() {
      throw new Error("blocked");
    },
  };
  expect(takeLoginNotice(stuck).error).toBe("Still here");
});

test("sign-in bridge messages use the Shellui prefix", () => {
  [MAGIC_LINK_REQUEST, LOGIN_RESULT, AUTH_SETTINGS_REQUEST].forEach((type) => {
    expect(type.startsWith("SHELLUI_")).toBe(true);
  });
  expect(messageId()).toMatch(/[0-9a-f-]{8,}/i);
  const randomUUID = global.crypto.randomUUID;
  global.crypto.randomUUID = undefined;
  expect(messageId().length).toBeGreaterThan(4);
  global.crypto.randomUUID = randomUUID;
  expect(sameRequest({ payload: { id: "a" } }, "a")).toBe(true);
  expect(sameRequest({ payload: { id: "a" } }, "b")).toBe(false);
  expect(sameRequest(null, "a")).toBe(false);
  expect(sameRequest({}, "a")).toBe(false);
});
