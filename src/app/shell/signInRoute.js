/**
 * Seven23 sign-in route.
 *
 * The shell owns `/login` and `/login/callback`. Hash sync copies the iframe
 * hash onto the host path, so `#/login` opens the shell login page and
 * unmounts this app. `/login/callback` stays the shell path that finishes a
 * magic-link or OAuth code exchange.
 */
export const SIGN_IN_ROUTE = "sign-in";
export const SIGN_IN_PATH = "/" + SIGN_IN_ROUTE;

const SHELL_LOGIN_PATH = "/login";
const SHELL_LOGIN_CALLBACK_PATH = "/login/callback";

/**
 * Host path the shell builds from a root hash-router app.
 * `#/sign-in` becomes `/sign-in`. `#/login` becomes `/login`.
 */
export function shellPathFromAppHash(hash) {
  const raw = typeof hash === "string" ? hash : "";
  const withoutHash = raw.charAt(0) === "#" ? raw.slice(1) : raw;
  const pathOnly = withoutHash.split("?")[0];
  const segment = pathOnly.replace(/^\/+/, "").replace(/\/+$/, "");
  return segment ? "/" + segment : "/";
}

export function isShellOwnedLoginPath(pathname) {
  const path = shellPathFromAppHash(pathname);
  return path === SHELL_LOGIN_PATH || path === SHELL_LOGIN_CALLBACK_PATH;
}
