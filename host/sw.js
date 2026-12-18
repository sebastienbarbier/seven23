// Present so the Shellui host can see a service worker file without a 404.
// Seven23 keeps its own worker under /app/. This file does not take control.
self.addEventListener("install", () => {
  self.skipWaiting();
});
self.addEventListener("activate", (event) => {
  event.waitUntil(self.registration.unregister());
});
