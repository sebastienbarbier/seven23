import { shellui } from "@shellui/sdk";

import {
  createSessionKeeper,
  pauseUntilOnline,
  seedShellSession,
  SHELL_REFRESH_KEY,
} from "../src/app/shell/keepSignedIn.js";
import {
  SESSION_STATUS_REQUEST,
  SESSION_STATUS_RESULT,
} from "../src/app/shell/loginProtocol.js";
import { createSessionStore } from "./sessionStore.js";

/** Call before `@shellui/core` starts: it reads the session once, at startup. */
export async function installSessionKeeper(identityUrl) {
  const store = createSessionStore(identityUrl);
  // The callback page signs in with a new session. Do not restore the old one.
  if (!window.location.pathname.startsWith("/login/callback")) {
    await seedShellSession({
      store,
      local: window.localStorage,
      session: window.sessionStorage,
    });
  }
  // The tab can also hold a token the store never had, right after an update.
  const seeded = Boolean(window.sessionStorage.getItem(SHELL_REFRESH_KEY));
  const keeper = createSessionKeeper({
    identityUrl,
    store,
    send: window.fetch.bind(window),
    locks: navigator.locks,
    pause: pauseUntilOnline,
    seeded,
  });
  window.fetch = keeper.fetch;
  shellui.addMessageListener(SESSION_STATUS_REQUEST, async (message) => {
    const { id } = message.payload || {};
    const [from] = message.from || [];
    const saved = Boolean(
      (await store.read()) || window.sessionStorage.getItem(SHELL_REFRESH_KEY)
    );
    shellui.sendMessage({
      type: SESSION_STATUS_RESULT,
      to: from ? [from] : ["*"],
      payload: { id, saved },
    });
  });
  shellui.addMessageListener("SHELLUI_LOGOUT", () => {
    keeper.forget();
  });
}
