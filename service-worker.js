// Service worker of the host page. `scripts/build-host-sw.js` fills in the file
// list and writes it to two addresses:
// - /sw.js, which Shellui registers.
// - /service-worker.js, the address Seven23 2.x used. Those installs keep
//   serving the old app from their cache until this file replaces them.
// The app has its own worker under /app/.

const VERSION = "8f05f07f9b2fefa1";
const FILES = ["/index.html","/images/icons/favicon.svg","/assets/AccessPendingView-B2bfJOd1.js","/assets/AdminForbiddenAccess-Df-Td-xl.js","/assets/AdminView-9F6ARN1L.js","/assets/AiBridge-ZMJZzt5V.js","/assets/AppBarInsetLayout-D9Qv2uMF.js","/assets/AppBarLayout-De7capLy.js","/assets/AppBrandIcon-SR5psO5q.js","/assets/ChromeActionsDemoView-B5vPjcQi.js","/assets/CookiePreferencesView-BKq1qZy5.js","/assets/DesktopHistoryButtons-Dh4AMMsK.js","/assets/FloatingLayout-BORVdTyx.js","/assets/FullscreenLayout-Djl5Pvhj.js","/assets/IndexRoute-DOhg80Io.js","/assets/InsetMobileRadiusOverlay-BI8W7pd0.js","/assets/LegalDocumentContent-BLAdbBhC.js","/assets/LegalDocumentView-CK4un1NC.js","/assets/LegalDocumentsIndexView-mPFtfbcy.js","/assets/LoginButton-Btm1NOzm.js","/assets/LoginView-Dgh3gcxV.js","/assets/MacStrip-ghMje1bS.js","/assets/NavigationItemRoute-BWZMiPaN.js","/assets/NotFoundView-BNj5JZjj.js","/assets/OAuthCallbackView-Br1CWXe5.js","/assets/OverlayDynamicDemoView-CskmBAyK.js","/assets/SettingsView-fM6AbxAa.js","/assets/SidebarIcons-CPcLfaLx.js","/assets/SidebarInsetLayout-l81igQo-.js","/assets/SidebarLayout-DihOtj4u.js","/assets/UserIcon-Cjk_h6nF.js","/assets/WindowsLayout-DzCR0gEO.js","/assets/esm-CmWL0PT1.js","/assets/handleRequest-DZ1Lm_qG.js","/assets/index-C2kzLxhB.css","/assets/index-CFmmD6Lf.css","/assets/index-DFU-7jW3.js","/assets/index-PU5p3hSV.js","/assets/legalDocuments-7LRZ-VS3.js","/assets/sidebar-pw5uLvLl.js","/assets/switch-CUJ7ttLw.js","/assets/webllm-stub-Bkt-YhDd.js","/assets/webllm.worker-BV5wdMz9.js","/assets/webllm.worker-oOkxXm-c.js"];
const CACHE = "seven23-host-" + VERSION;
const PAGE = "/index.html";
const PAGE_TIMEOUT = 5000;

self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) =>
        cache.addAll(FILES.map((url) => new Request(url, { cache: "reload" })))
      )
  );
});

async function activate() {
  const legacy = "workbox-precache-v2-" + self.registration.scope;
  const names = await caches.keys();
  await Promise.all(
    names
      .filter(
        (name) =>
          name === legacy ||
          (name.startsWith("seven23-host-") && name !== CACHE)
      )
      .map((name) => caches.delete(name))
  );
  await self.clients.claim();
  if (names.includes(legacy)) {
    // These pages still run 2.x. Load the current version. Do not wait for it:
    // the new page loads through this worker, which has to be active first.
    const pages = await self.clients.matchAll({ type: "window" });
    pages.forEach((page) => page.navigate(page.url).catch(() => {}));
  }
}

self.addEventListener("activate", (event) => {
  event.waitUntil(activate());
});

async function openPage(request) {
  const cached = await caches.match(PAGE, { cacheName: CACHE });
  if (!cached) {
    return fetch(request);
  }
  const network = fetch(request).catch(() => cached);
  const timeout = new Promise((resolve) =>
    setTimeout(() => resolve(cached), PAGE_TIMEOUT)
  );
  return Promise.race([network, timeout]).then((response) => response.clone());
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) {
    return;
  }
  if (request.mode === "navigate") {
    if (!url.pathname.startsWith("/app/")) {
      event.respondWith(openPage(request));
    }
    return;
  }
  if (FILES.includes(url.pathname) && url.pathname !== PAGE) {
    event.respondWith(
      caches
        .match(url.pathname, { cacheName: CACHE })
        .then((cached) => cached || fetch(request))
    );
  }
});
