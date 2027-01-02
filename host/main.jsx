import { createRoot } from "react-dom/client";
import "./fullscreen-safe.css";
import { loadHostConfig } from "./loadHostConfig.js";
import { installLoginBridge } from "./loginBridge.js";
import { classifyAuthReturn } from "../src/app/shell/authReturn.js";
import { HOST_BOOTED_KEY, HOST_SERVER_KEY } from "../src/app/shell/config.js";
import { writeLoginNotice } from "../src/app/shell/loginNotice.js";
import {
  isAllowedServerUrl,
  isSameOriginMessage,
} from "../src/app/shell/urlPolicy.js";
import { downloadText } from "../src/app/utils/saveFile.js";
import { enableOfflineHost } from "./offline.js";
import { installSessionKeeper } from "./session.js";
import { hideHostSplash, startHostSplashHandoff } from "./splashHandoff.js";

startHostSplashHandoff(document);

window.addEventListener("message", (event) => {
  if (!isSameOriginMessage(event)) {
    return;
  }
  const data = event.data;
  if (!data || data.source !== "seven23") {
    return;
  }
  if (data.type === "download") {
    downloadText(String(data.name), String(data.text), data.mime);
    return;
  }
  if (data.type !== "server") {
    return;
  }
  const url = String(data.url || "").replace(/\/+$/, "");
  if (!isAllowedServerUrl(url)) {
    return;
  }
  const booted = sessionStorage.getItem(HOST_BOOTED_KEY);
  if (url === booted) {
    return;
  }
  const accepted = window.confirm(
    "Switch Seven23 to " +
      url +
      "? Only accept a server you trust. You will sign in to that server, and it will receive your data.",
  );
  if (!accepted) {
    event.source.postMessage(
      { source: "seven23-host", type: "server-declined", url },
      window.location.origin,
    );
    return;
  }
  localStorage.setItem(HOST_SERVER_KEY, url);
  sessionStorage.setItem(HOST_BOOTED_KEY, url);
  window.location.reload();
});

async function boot() {
  try {
    const { shell, serverUrl } = await loadHostConfig();
    window.__SEVEN23_SHELLUI_CONFIG__ = shell;
    sessionStorage.setItem(HOST_BOOTED_KEY, serverUrl);
    installLoginBridge();
    await installSessionKeeper(shell.backend.url);
    if (import.meta.env.PROD) {
      enableOfflineHost(window.localStorage);
    }
    const { App } = await import("@shellui/core");
    createRoot(document.getElementById("root")).render(<App />);
  } catch (error) {
    hideHostSplash(document);
    throw error;
  }
}

const authReturn = classifyAuthReturn(window.location.href);
if (authReturn.action === "enter-app" && window.location.pathname !== "/") {
  writeLoginNotice(window.sessionStorage, authReturn.notice);
  window.location.replace("/");
} else {
  boot();
}
