import { isPartialSession, isSignedIn } from "./sessionMessage";

describe("session messages", () => {
  it("waits for the user when only the token arrived", () => {
    const settings = { accessToken: "a", user: null };
    expect(isPartialSession(settings)).toBe(true);
    expect(isSignedIn(settings)).toBe(false);
  });

  it("accepts a token with its user", () => {
    const settings = { accessToken: "a", user: { id: 7 } };
    expect(isPartialSession(settings)).toBe(false);
    expect(isSignedIn(settings)).toBe(true);
  });

  it("reads a message without a token as signed out", () => {
    [null, {}, { user: { id: 7 } }].forEach((settings) => {
      expect(isPartialSession(settings)).toBe(false);
      expect(isSignedIn(settings)).toBe(false);
    });
  });
});
