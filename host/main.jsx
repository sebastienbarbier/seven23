import { createRoot } from "react-dom/client";
import { loadHostConfig } from "./loadHostConfig.js";

window.addEventListener("message", (event) => {
  const data = event.data;
  if (!data || data.source !== "seven23" || data.type !== "server") {
    return;
  }
  const url = String(data.url || "");
  if (!/^https?:\/\//.test(url)) {
    return;
  }
  const booted = sessionStorage.getItem("seven23.host.booted");
  if (url === booted) {
    return;
  }
  localStorage.setItem("seven23.host.server", url.replace(/\/+$/, ""));
  sessionStorage.setItem("seven23.host.booted", url.replace(/\/+$/, ""));
  window.location.reload();
});

async function boot() {
  const { shell, serverUrl } = await loadHostConfig();
  window.__SEVEN23_SHELLUI_CONFIG__ = shell;
  sessionStorage.setItem("seven23.host.booted", serverUrl);
  const { App } = await import("@shellui/core");
  createRoot(document.getElementById("root")).render(<App />);
}

boot();
