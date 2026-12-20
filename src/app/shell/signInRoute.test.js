import {
  SIGN_IN_PATH,
  SIGN_IN_ROUTE,
  isShellOwnedLoginPath,
  shellPathFromAppHash,
} from "./signInRoute";

test("the sign-in hash does not map onto the shell login path", () => {
  expect(SIGN_IN_ROUTE).toBe("sign-in");
  expect(SIGN_IN_PATH).toBe("/sign-in");
  expect(shellPathFromAppHash("#/sign-in")).toBe("/sign-in");
  expect(shellPathFromAppHash("/sign-in/")).toBe("/sign-in");
  expect(isShellOwnedLoginPath(shellPathFromAppHash("#/sign-in"))).toBe(false);
  expect(isShellOwnedLoginPath("#/settings/login")).toBe(false);
});

test("the shell login path is the one hash sync must not use", () => {
  expect(shellPathFromAppHash("#/login")).toBe("/login");
  expect(shellPathFromAppHash("#/login?next=%2F")).toBe("/login");
  expect(isShellOwnedLoginPath("#/login")).toBe(true);
  expect(isShellOwnedLoginPath("/login/")).toBe(true);
  expect(isShellOwnedLoginPath("/login/callback")).toBe(true);
  expect(isShellOwnedLoginPath("/login/callback/")).toBe(true);
  expect(shellPathFromAppHash("")).toBe("/");
  expect(shellPathFromAppHash(null)).toBe("/");
  expect(isShellOwnedLoginPath("/dashboard")).toBe(false);
});
