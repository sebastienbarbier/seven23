const SETTINGS_KEY = "shellui:settings";
const DONE_KEY = "seven23.host.offline";

/**
 * Turn on the shell's service worker setting, once.
 *
 * Shellui leaves it off by default. While it is off, the shell unregisters
 * every worker on this page and clears all caches, including the ones the app
 * needs to open offline. Done once, so turning it off in the shell settings
 * stays off.
 */
export function enableOfflineHost(storage) {
  try {
    if (storage.getItem(DONE_KEY)) {
      return;
    }
    const settings = JSON.parse(storage.getItem(SETTINGS_KEY) || "{}");
    settings.serviceWorker = { enabled: true };
    storage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    storage.setItem(DONE_KEY, "1");
  } catch {
    // Without storage the app still works online.
  }
}
