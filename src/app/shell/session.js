import { shellui } from "@shellui/sdk";

import { publishServerUrl } from "./hostServer";
import { isPartialSession, isSignedIn } from "./sessionMessage";
import { appearanceWithColorScheme, createChoiceGuard } from "./theme";

let lastAppearance = null;
const choiceGuard = createChoiceGuard();

let shellReady = null;
const tokenWaiters = new WeakSet();

export function normalizeSession(settings) {
  const user = settings && settings.user ? settings.user : null;
  const token = settings && settings.accessToken ? settings.accessToken : null;
  return {
    token,
    user,
    isStaff: Boolean(user && user.isStaff),
    isCompanyOwner: Boolean(user && user.isCompanyOwner),
  };
}

export function ensureShell() {
  if (typeof window === "undefined" || window.parent === window) {
    return Promise.resolve(false);
  }
  if (!shellReady) {
    shellReady = shellui
      .init({ autoLayoutPadding: false })
      .then(() => true)
      .catch(() => false);
  }
  return shellReady;
}

export function loadSession() {
  return ensureShell().then((embedded) => {
    if (!embedded) {
      return null;
    }
    return new Promise((resolve) => {
      let settled = false;
      const finish = (settings) => {
        if (settled) {
          return;
        }
        settled = true;
        cleanup();
        clearTimeout(timeout);
        resolve(settings ? normalizeSession(settings) : null);
      };
      const onMessage = (data) => {
        const settings = data && data.payload ? data.payload.settings : null;
        if (settings && !isPartialSession(settings)) {
          finish(settings);
        }
      };
      const stops = [
        shellui.addMessageListener("SHELLUI_SETTINGS", onMessage),
        shellui.addMessageListener("SHELLUI_SETTINGS_UPDATED", onMessage),
      ];
      const cleanup = () => {
        stops.forEach((stop) => stop());
      };
      const timeout = setTimeout(() => finish(null), 4000);
      shellui.sendMessageToParent({
        type: "SHELLUI_SETTINGS_REQUESTED",
        payload: {},
      });
    });
  });
}

/**
 * Call `onToken` once, when the shell first sends a session with its user. The first
 * settings message can arrive before the shell has restored its session.
 */
export function onFirstShellToken(onToken) {
  let stops = [];
  let stopped = false;
  const stop = () => {
    stopped = true;
    stops.forEach((remove) => remove());
    stops = [];
  };
  const onMessage = (data) => {
    const settings = data && data.payload ? data.payload.settings : null;
    if (!stopped && isSignedIn(settings)) {
      stop();
      onToken();
    }
  };
  ensureShell().then((embedded) => {
    if (embedded && !stopped) {
      stops = [
        shellui.addMessageListener("SHELLUI_SETTINGS", onMessage),
        shellui.addMessageListener("SHELLUI_SETTINGS_UPDATED", onMessage),
      ];
    }
  });
  return stop;
}

export function getBearerToken(force = false) {
  return ensureShell().then((embedded) => {
    if (!embedded) {
      return null;
    }
    if (!force) {
      return shellui.getAccessToken({ audience: "shell" });
    }
    return shellui.getAccessToken({ audience: "shell" }).then((current) => {
      return new Promise((resolve) => {
        let settled = false;
        const finish = (token) => {
          if (settled) {
            return;
          }
          settled = true;
          cleanup();
          clearTimeout(timeout);
          resolve(token || current || null);
        };
        const onMessage = () => {
          shellui.getAccessToken({ audience: "shell" }).then((token) => {
            if (token && token !== current) {
              finish(token);
            }
          });
        };
        const stops = [
          shellui.addMessageListener("SHELLUI_SETTINGS", onMessage),
          shellui.addMessageListener("SHELLUI_SETTINGS_UPDATED", onMessage),
        ];
        const cleanup = () => stops.forEach((stop) => stop());
        const timeout = setTimeout(() => finish(current), 4000);
        shellui.sendMessageToParent({
          type: "SHELLUI_SETTINGS_REQUESTED",
          payload: {},
        });
      });
    });
  });
}

export function subscribeShellTheme(onChange) {
  const apply = (data) => {
    const settings = data && data.payload ? data.payload.settings : null;
    const appearance = settings && settings.appearance;
    if (!appearance || choiceGuard.isOutdated(appearance)) {
      return;
    }
    lastAppearance = appearance;
    onChange(appearance);
  };
  const stops = [
    shellui.addMessageListener("SHELLUI_SETTINGS", apply),
    shellui.addMessageListener("SHELLUI_SETTINGS_UPDATED", apply),
  ];
  shellui.sendMessageToParent({
    type: "SHELLUI_SETTINGS_REQUESTED",
    payload: {},
  });
  return () => {
    stops.forEach((stop) => stop());
  };
}

export function publishColorScheme(colorScheme) {
  if (typeof window === "undefined" || window.parent === window) {
    return Promise.resolve(false);
  }
  choiceGuard.expect(colorScheme);
  return ensureShell().then((embedded) => {
    if (!embedded) {
      return false;
    }
    const appearance = appearanceWithColorScheme(lastAppearance, colorScheme);
    lastAppearance = appearance;
    return shellui.sendMessageToParent({
      type: "SHELLUI_SETTINGS_UPDATED",
      payload: { settings: { appearance } },
    });
  });
}

/** Shell route that shows the Shellui admin app in a frame the shell manages. */
export const SHELL_ADMIN_PATH = "/admin";
export const SHELL_SETTINGS_PATH = "/__settings";

export function openShellAdmin() {
  return ensureShell().then((embedded) => {
    if (embedded) {
      shellui.navigate(SHELL_ADMIN_PATH);
    }
    return embedded;
  });
}

export function openShellSettings() {
  return ensureShell().then((embedded) => {
    if (embedded) {
      shellui.openModal(SHELL_SETTINGS_PATH);
    }
    return embedded;
  });
}

export function requestShellLogin() {
  if (typeof window === "undefined") {
    return false;
  }
  window.dispatchEvent(new CustomEvent("seven23-sign-in"));
  return true;
}

export function requestShellLogout() {
  if (typeof window === "undefined" || window.parent === window) {
    return;
  }
  shellui.sendMessageToParent({ type: "SHELLUI_LOGOUT", payload: {} });
}

export function attachTokenRefresh(worker) {
  if (!worker || tokenWaiters.has(worker)) {
    return;
  }
  tokenWaiters.add(worker);
  worker.addEventListener("message", (event) => {
    const data = event.data;
    if (!data || data.type !== "REFRESH_TOKEN") {
      return;
    }
    getBearerToken(true).then((token) => {
      worker.postMessage({ type: "TOKEN", id: data.id, token });
    });
  });
}

export function installMainAuth(axios) {
  if (axios.__seven23Auth) {
    return;
  }
  axios.__seven23Auth = true;

  axios.interceptors.request.use((config) => {
    const url = config.url || "";
    const base = axios.defaults.baseURL || "";
    const remote = /^https?:\/\//.test(url);
    const sameServer = !remote || (base && url.startsWith(base + "/"));
    if (!sameServer) {
      return config;
    }
    return getBearerToken().then((token) => {
      if (token) {
        config.headers = config.headers || {};
        config.headers.Authorization = "Bearer " + token;
      }
      return config;
    });
  });

  axios.interceptors.response.use(
    (response) => response,
    (error) => {
      const config = error && error.config;
      const status = error && error.response ? error.response.status : 0;
      if (!config || config.__retried || status !== 401) {
        return Promise.reject(error);
      }
      config.__retried = true;
      return getBearerToken(true).then((token) => {
        if (!token) {
          return Promise.reject(error);
        }
        config.headers = config.headers || {};
        config.headers.Authorization = "Bearer " + token;
        return axios(config);
      });
    }
  );
}

export function rememberServer(url) {
  publishServerUrl(url);
}
