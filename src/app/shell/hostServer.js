import { HOST_SERVER_KEY, HOST_BOOTED_KEY } from "./config";
import { isAllowedServerUrl } from "./urlPolicy";
import { normalizeServerUrl } from "../utils/url";

export function publishServerUrl(url) {
  const normalized = normalizeServerUrl(url);
  if (
    !normalized ||
    !isAllowedServerUrl(normalized) ||
    typeof localStorage === "undefined"
  ) {
    return "";
  }
  localStorage.setItem(HOST_SERVER_KEY, normalized);
  if (typeof window !== "undefined" && window.parent !== window) {
    window.parent.postMessage(
      { source: "seven23", type: "server", url: normalized },
      window.location.origin
    );
  }
  return normalized;
}

/** Server the host page started with, or "" when the app runs without it. */
export function hostServerUrl() {
  if (typeof window === "undefined" || window.parent === window) {
    return "";
  }
  try {
    return normalizeServerUrl(sessionStorage.getItem(HOST_BOOTED_KEY) || "");
  } catch {
    return "";
  }
}
