import { HOST_SERVER_KEY } from "./config";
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
