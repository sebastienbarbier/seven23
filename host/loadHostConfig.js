import { resolveShellui, readStoredServerUrl } from "../src/app/shell/config.js";
import { joinServerUrl } from "../src/app/utils/url.js";

function appUrl() {
  if (import.meta.env.DEV) {
    return "http://localhost:3000/#/";
  }
  return `${window.location.origin}/app/index.html#/`;
}

export async function loadHostConfig() {
  const serverUrl = readStoredServerUrl();
  let shellui = null;
  try {
    const response = await fetch(joinServerUrl(serverUrl, "/api/init"));
    if (response.ok) {
      const body = await response.json();
      shellui = body && body.shellui ? body.shellui : null;
    }
  } catch (exception) {
    shellui = null;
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
  if (resolved.company_id !== null && resolved.company_id !== undefined && resolved.company_id !== "") {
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