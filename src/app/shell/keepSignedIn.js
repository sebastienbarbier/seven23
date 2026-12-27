/**
 * Keep the session when the app is closed.
 *
 * Shellui stores the refresh token in `sessionStorage`, which the browser
 * erases with the tab, and drops the session when the first refresh fails for
 * any reason, even without a network. The host page keeps its own copy in a
 * `store` (see `host/sessionStore.js`) and hands it back at startup.
 *
 * Identity accepts a refresh token once. Using an old one signs the user out,
 * so tabs take turns and always send the latest token.
 */
export const SHELL_PROFILE_KEY = "shellui.auth.profile";
export const SHELL_REFRESH_KEY = "shellui.auth.refresh";
export const LOCK_NAME = "seven23-session";
export const REQUEST_TIMEOUT = 30000;
export const RETRY_DELAYS = [2000, 5000, 15000, 30000, 60000];

const TOKEN_PATH = "/api/v1/token";
const LOGIN_PATHS = ["/api/v1/oauth/session", "/api/v1/oauth/exchange"];
const LOGOUT_PATH = "/api/v1/logout";
const USER_PATH = "/api/v1/user";

function tokenUser(token) {
  try {
    const part = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const claims = JSON.parse(atob(part));
    return claims.user_id == null ? null : String(claims.user_id);
  } catch {
    return null;
  }
}

/** Give Shellui the saved token before it starts. */
export async function seedShellSession({ store, local, session }) {
  const refresh = await store.read();
  if (!refresh) {
    return false;
  }
  try {
    session.setItem(SHELL_REFRESH_KEY, refresh);
    if (!local.getItem(SHELL_PROFILE_KEY)) {
      local.setItem(SHELL_PROFILE_KEY, JSON.stringify({ expiresAt: 0 }));
    }
    return true;
  } catch {
    return false;
  }
}

async function newRefresh(response) {
  if (!response.ok) {
    return null;
  }
  const body = await response
    .clone()
    .json()
    .catch(() => null);
  return (body && body.refresh_token) || null;
}

function parseBody(init) {
  try {
    return JSON.parse(init.body) || {};
  } catch {
    return {};
  }
}

function withRefresh(init, refresh) {
  return Object.assign({}, init, {
    body: JSON.stringify(
      Object.assign(parseBody(init), { refresh_token: refresh })
    ),
  });
}

function signedOutResponse() {
  return new Response(JSON.stringify({ error: "Signed out." }), {
    status: 401,
    headers: { "Content-Type": "application/json" },
  });
}

/** Busy or broken server. The token may still be good. */
function isTemporary(status) {
  return status === 408 || status === 429 || status >= 500;
}

/**
 * Wrap `fetch` for the session requests Shellui sends to Identity. Returns the
 * wrapped function and `forget`, to call when the user signs out.
 */
export function createSessionKeeper({
  identityUrl,
  store,
  send,
  locks,
  pause,
  seeded = false,
}) {
  const base = identityUrl.replace(/\/+$/, "");
  // Shellui signs out when its first refresh fails, so that one is retried.
  let starting = seeded;
  let signedOut = false;
  let forgetting = Promise.resolve(null);

  const inTurn = (task) =>
    locks ? locks.request(LOCK_NAME, task) : Promise.resolve().then(task);

  /** Resolves with the token that was saved, so it can be revoked. */
  const forget = () => {
    signedOut = true;
    forgetting = Promise.all([forgetting, store.read()]).then(
      ([before, saved]) => store.write(null).then(() => saved || before)
    );
    return forgetting;
  };

  const refreshOnce = (input, init) =>
    inTurn(async () => {
      if (signedOut) {
        return signedOutResponse();
      }
      const own = parseBody(init).refresh_token;
      const saved = await store.read();
      // Another tab may have renewed it. Never take over another user's.
      const shared = Boolean(saved) && tokenUser(saved) === tokenUser(own);
      const refresh = shared ? saved : own;
      const response = await send(
        input,
        Object.assign(withRefresh(init, refresh), {
          signal: AbortSignal.timeout(REQUEST_TIMEOUT),
        })
      );
      // `replace` does nothing after a sign-out or a new sign-in meanwhile.
      if (response.status === 401 && shared) {
        await store.replace(saved, null);
      } else if (shared || !saved) {
        const next = await newRefresh(response);
        if (next) {
          await store.replace(saved, next);
        }
      }
      return response;
    });

  const refresh = async (input, init) => {
    for (let attempt = 0; ; attempt++) {
      let response = null;
      let failure = null;
      try {
        response = await refreshOnce(input, init);
      } catch (exception) {
        failure = exception;
      }
      const temporary = failure || isTemporary(response.status);
      if (!temporary || !starting) {
        starting = false;
        if (failure) {
          throw failure;
        }
        return response;
      }
      await pause(RETRY_DELAYS[Math.min(attempt, RETRY_DELAYS.length - 1)]);
    }
  };

  const keptFetch = async (input, init) => {
    const url = typeof input === "string" ? input : String(input.url || input);
    const path = url.startsWith(base + "/")
      ? url.slice(base.length).split("?")[0]
      : "";
    const method = String((init && init.method) || "GET").toUpperCase();

    if (path === TOKEN_PATH && method === "POST") {
      return refresh(input, init);
    }
    if (LOGIN_PATHS.includes(path) && method === "POST") {
      const response = await send(input, init);
      const next = await newRefresh(response);
      if (next) {
        await forgetting;
        forgetting = Promise.resolve(null);
        signedOut = false;
        starting = false;
        await store.write(next);
      }
      return response;
    }
    if (path === LOGOUT_PATH && method === "POST") {
      // The tab can hold a token another tab has already replaced.
      const latest = await forget();
      return send(input, latest ? withRefresh(init, latest) : init);
    }
    if (path === USER_PATH && method === "DELETE") {
      const response = await send(input, init);
      if (response.ok) {
        await forget();
      }
      return response;
    }
    return send(input, init);
  };

  return { fetch: keptFetch, forget };
}

/** Wait, but try again as soon as the network or the app is back. */
export function pauseUntilOnline(delay, target = window) {
  return new Promise((resolve) => {
    const done = () => {
      clearTimeout(timer);
      target.removeEventListener("online", done);
      target.removeEventListener("focus", done);
      resolve();
    };
    const timer = setTimeout(done, delay);
    target.addEventListener("online", done);
    target.addEventListener("focus", done);
  });
}
