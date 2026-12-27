import { hostServerUrl } from "./hostServer";
import { isAllowedServerUrl, isSameOriginMessage } from "./urlPolicy";
import { joinServerUrl, normalizeServerUrl } from "../utils/url";

// `fetch` on purpose: axios would add the session token to the request.
async function probeServer(url) {
  if (!isAllowedServerUrl(url)) {
    throw new Error("Use an address that starts with https://");
  }
  let response;
  try {
    response = await fetch(joinServerUrl(url, "/api/init"), {
      credentials: "omit",
    });
  } catch {
    throw new Error(`${url} could not be reached.`);
  }
  if (!response.ok) {
    throw new Error(`${url} is not a Seven23 server.`);
  }
}

function askHost(url) {
  return new Promise((resolve, reject) => {
    const onMessage = (event) => {
      const data = event.data;
      if (
        isSameOriginMessage(event) &&
        data &&
        data.source === "seven23-host" &&
        data.type === "server-declined" &&
        data.url === url
      ) {
        window.removeEventListener("message", onMessage);
        reject(new Error("The server was not changed."));
      }
    };
    window.addEventListener("message", onMessage);
    window.parent.postMessage(
      { source: "seven23", type: "server", url },
      window.location.origin
    );
  });
}

/**
 * Ask the host page to switch server. When the user accepts, the host reloads
 * and this promise never settles. It rejects when the server does not answer
 * or the user declines.
 *
 * The app must not connect to the new server before that: its requests carry
 * the session token of the server the host started with.
 */
export async function requestServerSwitch(url) {
  await probeServer(url);
  return askHost(url);
}

/** Whether a server named in a link may be passed on to `connect`. */
export function confirmServerLink(url, currentUrl) {
  if (!isAllowedServerUrl(url)) {
    return false;
  }
  // Inside the host page, `connect` asks. Alone, nothing else does.
  if (hostServerUrl() || url === normalizeServerUrl(currentUrl)) {
    return true;
  }
  return window.confirm(`Connect Seven23 to ${url}?`);
}
