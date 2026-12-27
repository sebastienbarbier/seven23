import {
  resolveShellui,
  readStoredServerUrl,
} from "../src/app/shell/config.js";
import { joinServerUrl } from "../src/app/utils/url.js";

function appUrl() {
  if (import.meta.env.DEV) {
    return "http://localhost:3000/#/";
  }
  return `${window.location.origin}/app/index.html#/`;
}

const SHELLUI_KEY = "seven23.host.shellui";

/**
 * Sign-in settings of the last visit. Without them, opening the app offline
 * would point a self-hosted setup to the default identity server.
 */
function readLastShellui(serverUrl) {
  try {
    const saved = JSON.parse(localStorage.getItem(SHELLUI_KEY));
    return saved && saved.server === serverUrl ? saved.shellui : null;
  } catch {
    return null;
  }
}

function saveShellui(serverUrl, shellui) {
  try {
    localStorage.setItem(
      SHELLUI_KEY,
      JSON.stringify({ server: serverUrl, shellui })
    );
  } catch {
    // Only needed offline.
  }
}

export async function loadHostConfig() {
  const serverUrl = readStoredServerUrl();
  let shellui = null;
  try {
    const response = await fetch(joinServerUrl(serverUrl, "/api/init"));
    if (response.ok) {
      const body = await response.json();
      shellui = body && body.shellui ? body.shellui : null;
      saveShellui(serverUrl, shellui);
    } else {
      shellui = readLastShellui(serverUrl);
    }
  } catch {
    shellui = readLastShellui(serverUrl);
  }

  const resolved = resolveShellui(shellui);
  const backend = {
    type: "shellui",
    url: resolved.identity_url,
    // Shown by the shell at /admin.
    adminUrl: resolved.admin_url,
    login: {
      methods: ["magic_link", "oauth"],
      oauthProviders: ["github", "apple", "microsoft", "google"],
    },
  };
  if (
    resolved.company_id !== null &&
    resolved.company_id !== undefined &&
    resolved.company_id !== ""
  ) {
    backend.companyId = resolved.company_id;
  }

  const devOrigins = import.meta.env.DEV
    ? ["http://localhost:3000", "http://127.0.0.1:3000"]
    : [];

  return {
    serverUrl,
    shell: {
      title: "Seven23",
      layout: "fullscreen",
      favicon: "/images/icons/favicon.svg",
      backend,
      security: {
        bffAuth: { enabled: false },
        allowedMessageOrigins: devOrigins,
      },
      navigation: [
        {
          label: "Seven23",
          path: "",
          url: appUrl(),
          safeForAuthToken: true,
          appId: "seven23",
          hidden: true,
          useHashRouter: true,
          canUpdateSettings: true,
        },
      ],
    },
  };
}
