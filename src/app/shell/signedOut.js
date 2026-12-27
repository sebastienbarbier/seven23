import { shellui } from "@shellui/sdk";

import {
  messageId,
  sameRequest,
  SESSION_STATUS_REQUEST,
  SESSION_STATUS_RESULT,
} from "./loginProtocol";
import { ensureShell } from "./session";

export const STATUS_DELAY = 500;
export const STATUS_TIMEOUT = 4000;

/** Signed out, with synced accounts still on the device: ask for a login. */
export function needsSignIn({ user, accounts, account }) {
  if (accounts.remote.length === 0) {
    return false;
  }
  if (user.otherUser) {
    return true;
  }
  return Boolean(user.signedOut) && !(account && account.isLocal);
}

/** The synced accounts on this device belong to somebody else. */
export function isOtherUser(owner, userId, remoteAccounts) {
  return Boolean(
    owner &&
    userId &&
    String(owner) !== String(userId) &&
    remoteAccounts.length > 0
  );
}

/** Whether the host holds a session, or null when it does not answer. */
function askHost() {
  const id = messageId();
  return new Promise((resolve) => {
    const finish = (value) => {
      clearTimeout(timer);
      stop();
      resolve(value);
    };
    const stop = shellui.addMessageListener(
      SESSION_STATUS_RESULT,
      (message) => {
        if (sameRequest(message, id)) {
          finish(message.payload.saved === true);
        }
      }
    );
    const timer = setTimeout(() => finish(null), STATUS_TIMEOUT);
    shellui.sendMessageToParent({
      type: SESSION_STATUS_REQUEST,
      payload: { id },
    });
  });
}

/**
 * Call `onEnd` when the user is really signed out. The shell sends no token
 * either while it is offline or renewing the session, so the host is asked
 * whether it still holds one.
 */
export function onSessionEnd(onEnd) {
  let stops = [];
  let stopped = false;
  let timer = null;
  let turn = 0;

  const onMessage = (message) => {
    const settings = message && message.payload && message.payload.settings;
    if (!settings) {
      return;
    }
    turn += 1;
    clearTimeout(timer);
    if (settings.accessToken) {
      return;
    }
    const current = turn;
    timer = setTimeout(() => {
      askHost().then((saved) => {
        if (saved === false && !stopped && current === turn) {
          onEnd();
        }
      });
    }, STATUS_DELAY);
  };

  ensureShell().then((embedded) => {
    if (embedded && !stopped) {
      stops = ["SHELLUI_SETTINGS", "SHELLUI_SETTINGS_UPDATED"].map((type) =>
        shellui.addMessageListener(type, onMessage)
      );
      shellui.sendMessageToParent({
        type: "SHELLUI_SETTINGS_REQUESTED",
        payload: {},
      });
    }
  });

  return () => {
    stopped = true;
    clearTimeout(timer);
    stops.forEach((stop) => stop());
  };
}
