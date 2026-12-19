import { createRoot } from "react-dom/client";
import { loadHostConfig } from "./loadHostConfig.js";
import { installLoginBridge } from "./loginBridge.js";
import { classifyAuthReturn } from "../src/app/shell/authReturn.js";
import { writeLoginNotice } from "../src/app/shell/loginNotice.js";
import { isAllowedServerUrl, isSameOriginMessage } from "../src/app/shell/urlPolicy.js";

window.addEventListener("message", (event) => {
  if (!isSameOriginMessage(event)) {
    return;
  }
  const data = event.data;
  if (!data || data.source !== "seven23" || data.type !== "server") {
    return;
  }
  const url = String(data.url || "").replace(/\/+$/, "");
  if (!isAllowedServerUrl(url)) {
    return;
  }
  const booted = sessionStorage.getItem("seven23.host.booted");
  if (url === booted) {
    return;
  }
  const accepted = window.confirm(
    "Switch Seven23 to " + url + "? Sign-in will use that server's Shellui Identity."
  );
  if (!accepted) {
    return;
  }
  localStorage.setItem("seven23.host.server", url);
  sessionStorage.setItem("seven23.host.booted", url);
  window.location.reload();
});

async function boot() {
  const { shell, serverUrl } = await loadHostConfig();
  window.__SEVEN23_SHELLUI_CONFIG__ = shell;
  sessionStorage.setItem("seven23.host.booted", serverUrl);
  installLoginBridge();
  const { App } = await import("@shellui/core");
  createRoot(document.getElementById("root")).render(<App />);
}

const authReturn = classifyAuthReturn(window.location.href);
if (authReturn.action === "enter-app" && window.location.pathname !== "/") {
  writeLoginNotice(window.sessionStorage, authReturn.notice);
  window.location.replace("/");
} else {
  boot();
}
