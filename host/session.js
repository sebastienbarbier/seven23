import { shellui } from "@shellui/sdk";

import {
  createSessionKeeper,
  pauseUntilOnline,
  seedShellSession,
} from "../src/app/shell/keepSignedIn.js";
import { createSessionStore } from "./sessionStore.js";

/** Call before `@shellui/core` starts: it reads the session once, at startup. */
export async function installSessionKeeper(identityUrl) {
  const store = createSessionStore(identityUrl);
  // The callback page signs in with a new session. Do not restore the old one.
  const seeded =
    !window.location.pathname.startsWith("/login/callback") &&
    (await seedShellSession({
      store,
      local: window.localStorage,
      session: window.sessionStorage,
    }));
  const keeper = createSessionKeeper({
    identityUrl,
    store,
    send: window.fetch.bind(window),
    locks: navigator.locks,
    pause: pauseUntilOnline,
    seeded,
  });
  window.fetch = keeper.fetch;
  shellui.addMessageListener("SHELLUI_LOGOUT", () => {
    keeper.forget();
  });
}
