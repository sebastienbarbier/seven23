export const SERVICE_WORKER_URL = "/app/service-worker.js";

function waitForInstall(worker) {
  return new Promise((resolve) => {
    const done = () => {
      if (worker.state === "redundant") {
        resolve("error");
        return true;
      }
      if (worker.state !== "installing" && worker.state !== "parsed") {
        resolve("ready");
        return true;
      }
      return false;
    };
    if (!done()) {
      worker.addEventListener("statechange", done);
    }
  });
}

/**
 * Ask the server for a newer build of the app.
 *
 * - `ready`: a new version is installed and waits for a restart.
 * - `current`: the server has the same version.
 * - `unavailable`: this browser or build has no service worker.
 * - `error`: the check or the install failed.
 */
export async function checkForUpdate(container) {
  if (!container) {
    return "unavailable";
  }
  try {
    const registration = await container.getRegistration(SERVICE_WORKER_URL);
    if (!registration) {
      return "unavailable";
    }
    await registration.update();
    if (registration.installing) {
      return await waitForInstall(registration.installing);
    }
    return registration.waiting ? "ready" : "current";
  } catch {
    return "error";
  }
}
