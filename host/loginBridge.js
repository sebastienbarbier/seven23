import { shellui } from "@shellui/sdk";

import { fetchAuthSettings, loginErrorMessage } from "../src/app/shell/identityAuth.js";
import {
  AUTH_SETTINGS_REQUEST,
  AUTH_SETTINGS_RESULT,
  LOGIN_NOTICE_REQUEST,
  LOGIN_NOTICE_RESULT,
  LOGIN_RESULT,
  MAGIC_LINK_REQUEST,
} from "../src/app/shell/loginProtocol.js";
import { sendMagicLink } from "../src/app/shell/magicLink.js";
import { takeLoginNotice } from "../src/app/shell/loginNotice.js";

function reply(from, type, payload) {
  shellui.sendMessage({
    type,
    to: from ? [from] : ["*"],
    payload,
  });
}

function hostBackend() {
  const config = window.__SEVEN23_SHELLUI_CONFIG__;
  const backend = config && config.backend ? config.backend : {};
  return {
    identityUrl: backend.url || "",
    companyId: Object.prototype.hasOwnProperty.call(backend, "companyId")
      ? backend.companyId
      : null,
  };
}

function frameId(message) {
  return message && message.from && message.from[0] ? message.from[0] : null;
}

function requestId(message) {
  const payload = message && message.payload;
  return payload && typeof payload.id === "string" ? payload.id : "";
}

/**
 * Host-side sign-in bridge.
 * Magic-link PKCE must be written on this origin, because the email link
 * returns to `/login/callback` here. The iframe never receives the verifier.
 */
export function installLoginBridge() {
  if (typeof window === "undefined" || window.__SEVEN23_LOGIN_BRIDGE__) {
    return;
  }
  window.__SEVEN23_LOGIN_BRIDGE__ = true;

  shellui.addMessageListener(MAGIC_LINK_REQUEST, (message) => {
    const id = requestId(message);
    const from = frameId(message);
    const email = message && message.payload ? message.payload.email : "";
    const backend = hostBackend();
    sendMagicLink({
      identityUrl: backend.identityUrl,
      companyId: backend.companyId,
      email,
      origin: window.location.origin,
      storage: {
        localStorage: window.localStorage,
        sessionStorage: window.sessionStorage,
      },
    }).then(
      () => {
        reply(from, LOGIN_RESULT, { id, ok: true, error: null, code: null });
      },
      (error) => {
        const code = error && error.code ? error.code : null;
        reply(from, LOGIN_RESULT, {
          id,
          ok: false,
          code,
          error: loginErrorMessage(code, error && error.message),
        });
      }
    );
  });

  shellui.addMessageListener(AUTH_SETTINGS_REQUEST, (message) => {
    const id = requestId(message);
    const from = frameId(message);
    const backend = hostBackend();
    fetchAuthSettings({
      identityUrl: backend.identityUrl,
      companyId: backend.companyId,
    }).then(
      (settings) => {
        reply(from, AUTH_SETTINGS_RESULT, { id, ok: true, settings });
      },
      (error) => {
        const code = error && error.code ? error.code : "settings";
        reply(from, AUTH_SETTINGS_RESULT, {
          id,
          ok: false,
          code,
          error: loginErrorMessage(code, error && error.message),
        });
      }
    );
  });

  shellui.addMessageListener(LOGIN_NOTICE_REQUEST, (message) => {
    const id = requestId(message);
    const from = frameId(message);
    const notice = takeLoginNotice(window.sessionStorage);
    reply(from, LOGIN_NOTICE_RESULT, { id, notice });
  });
}
