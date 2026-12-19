import { shellui } from "@shellui/sdk";

import { resolveShellui } from "./config";
import { fetchAuthSettings, loginErrorMessage } from "./identityAuth";
import {
  AUTH_SETTINGS_REQUEST,
  AUTH_SETTINGS_RESULT,
  LOGIN_NOTICE_REQUEST,
  LOGIN_NOTICE_RESULT,
  LOGIN_RESULT,
  MAGIC_LINK_REQUEST,
  OAUTH_REDIRECT_PATH,
  messageId,
  sameRequest,
} from "./loginProtocol";
import {
  peekLoginNotice,
  takeLoginNotice,
  writeLoginNotice,
} from "./loginNotice";
import { ensureShell } from "./session";

export function isEmbeddedFrame() {
  return typeof window !== "undefined" && window.parent !== window;
}

function sharesHostStorage() {
  if (!isEmbeddedFrame()) {
    return true;
  }
  try {
    return window.parent.sessionStorage === window.sessionStorage;
  } catch {
    return false;
  }
}

export function startOAuth(provider) {
  const name =
    typeof provider === "string" ? provider.trim().toLowerCase() : "";
  if (!name) {
    return Promise.resolve(false);
  }
  return ensureShell().then((embedded) => {
    if (!embedded) {
      return false;
    }
    shellui.login({
      method: "oauth",
      provider: name,
      redirectPath: OAUTH_REDIRECT_PATH,
    });
    return true;
  });
}

export function requestMagicLink(email) {
  const id = messageId();
  return ensureShell().then((embedded) => {
    if (!embedded) {
      return Promise.reject(
        Object.assign(new Error("Open Seven23 from the app host to sign in."), {
          code: "not_embedded",
        })
      );
    }
    return new Promise((resolve, reject) => {
      let timer = null;
      const stop = shellui.addMessageListener(LOGIN_RESULT, (message) => {
        if (!sameRequest(message, id)) {
          return;
        }
        if (timer) {
          clearTimeout(timer);
        }
        stop();
        const payload = message.payload || {};
        if (payload.ok) {
          resolve();
          return;
        }
        reject(
          Object.assign(
            new Error(
              loginErrorMessage(payload.code, payload.error || payload.message)
            ),
            { code: payload.code || "magic_link" }
          )
        );
      });
      const sent = shellui.sendMessageToParent({
        type: MAGIC_LINK_REQUEST,
        payload: { id, email },
      });
      if (!sent) {
        stop();
        reject(
          Object.assign(
            new Error("Open Seven23 from the app host to sign in."),
            {
              code: "not_embedded",
            }
          )
        );
        return;
      }
      timer = setTimeout(() => {
        stop();
        reject(
          Object.assign(
            new Error("The sign-in service did not answer. Try again."),
            { code: "timeout" }
          )
        );
      }, 20000);
    });
  });
}

function fetchSettings(resolved) {
  return fetchAuthSettings({
    identityUrl: resolved.identity_url,
    companyId: resolved.company_id,
  });
}

function requestAuthSettingsFromHost() {
  const id = messageId();
  return new Promise((resolve, reject) => {
    let timer = null;
    const stop = shellui.addMessageListener(AUTH_SETTINGS_RESULT, (message) => {
      if (!sameRequest(message, id)) {
        return;
      }
      if (timer) {
        clearTimeout(timer);
      }
      stop();
      const payload = message.payload || {};
      if (payload.ok && payload.settings) {
        resolve(payload.settings);
        return;
      }
      reject(
        Object.assign(
          new Error(loginErrorMessage(payload.code, payload.error)),
          {
            code: payload.code || "settings",
          }
        )
      );
    });
    const sent = shellui.sendMessageToParent({
      type: AUTH_SETTINGS_REQUEST,
      payload: { id },
    });
    if (!sent) {
      stop();
      reject(
        Object.assign(new Error("Sign-in methods could not be loaded."), {
          code: "settings",
        })
      );
      return;
    }
    timer = setTimeout(() => {
      stop();
      reject(
        Object.assign(new Error("Sign-in methods could not be loaded."), {
          code: "timeout",
        })
      );
    }, 4000);
  });
}

export function requestAuthSettings(shelluiConfig) {
  const resolved = resolveShellui(shelluiConfig);
  const direct = fetchSettings(resolved);
  if (!isEmbeddedFrame()) {
    return direct;
  }
  return direct.catch(() => {
    return ensureShell().then((embedded) => {
      if (!embedded) {
        return Promise.reject(
          Object.assign(new Error("Sign-in methods could not be loaded."), {
            code: "settings",
          })
        );
      }
      return requestAuthSettingsFromHost();
    });
  });
}

/**
 * Move a host login error into this document.
 * Same-origin frames already share sessionStorage. Cross-origin frames ask the host.
 */
export function adoptLoginNotice() {
  if (typeof window === "undefined") {
    return Promise.resolve(null);
  }
  if (sharesHostStorage()) {
    return Promise.resolve(peekLoginNotice(window.sessionStorage));
  }
  const id = messageId();
  return ensureShell().then((embedded) => {
    if (!embedded) {
      return peekLoginNotice(window.sessionStorage);
    }
    return new Promise((resolve) => {
      let timer = null;
      const stop = shellui.addMessageListener(
        LOGIN_NOTICE_RESULT,
        (message) => {
          if (!sameRequest(message, id)) {
            return;
          }
          if (timer) {
            clearTimeout(timer);
          }
          stop();
          const notice = message.payload ? message.payload.notice : null;
          if (notice) {
            writeLoginNotice(window.sessionStorage, notice);
          }
          resolve(notice || null);
        }
      );
      const sent = shellui.sendMessageToParent({
        type: LOGIN_NOTICE_REQUEST,
        payload: { id },
      });
      if (!sent) {
        stop();
        resolve(null);
        return;
      }
      timer = setTimeout(() => {
        stop();
        resolve(peekLoginNotice(window.sessionStorage));
      }, 2000);
    });
  });
}

export function consumeLoginNotice() {
  if (typeof window === "undefined") {
    return null;
  }
  return takeLoginNotice(window.sessionStorage);
}
