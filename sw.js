// Service worker of the host page. `scripts/build-host-sw.js` fills in the file
// list and writes it to two addresses:
// - /sw.js, which Shellui registers.
// - /service-worker.js, the address Seven23 2.x used. Those installs keep
//   serving the old app from their cache until this file replaces them.
// The app has its own worker under /app/.

const VERSION = "ad1b012bcc1dc2b2";
const FILES = ["/index.html","/images/icons/favicon.svg","/assets/AccessPendingView-BKaqWQn1.js","/assets/AdminForbiddenAccess-DDIlFI7b.js","/assets/AdminView-CB7bbtu0.js","/assets/AiBridge-GL2rmDjY.js","/assets/AppBarInsetLayout-DpitAwcf.js","/assets/AppBarLayout-Dq49v7gG.js","/assets/AppBrandIcon-Chqc2Jci.js","/assets/ChromeActionsDemoView-BTdkJGjf.js","/assets/CookiePreferencesView-CxSGZ9M4.js","/assets/DesktopHistoryButtons-DNKRtJ95.js","/assets/FloatingLayout-CZ00D_Vm.js","/assets/FullscreenLayout-PotnySkS.js","/assets/IndexRoute-WdDJK8PL.js","/assets/InsetMobileRadiusOverlay-CjaWozvX.js","/assets/LegalDocumentContent-D6f7Fx_0.js","/assets/LegalDocumentView-BNYRypxB.js","/assets/LegalDocumentsIndexView-DCBaJjZY.js","/assets/LoginButton-ZoWcd5gZ.js","/assets/LoginView-qbie7Jvt.js","/assets/MacStrip-D6qYFXql.js","/assets/NavigationItemRoute-hx3WiXsW.js","/assets/NotFoundView-BJoXQYCY.js","/assets/OAuthCallbackView-CwIgBekW.js","/assets/OverlayDynamicDemoView-CA3UtR6Q.js","/assets/SettingsView-CTkmh3wz.js","/assets/SidebarIcons-BDOTz5Be.js","/assets/SidebarInsetLayout-Cxx8PS90.js","/assets/SidebarLayout-ZusnQP0l.js","/assets/UserIcon-CYWQ0Slw.js","/assets/WindowsLayout-DsUOjOqx.js","/assets/esm-B6rVOOss.js","/assets/handleRequest-DxQXeW9Y.js","/assets/index-BnEeq9-_.js","/assets/index-C2kzLxhB.css","/assets/index-CFmmD6Lf.css","/assets/index-DBylledg.js","/assets/legalDocuments-CorMhcQD.js","/assets/sidebar-DoyFoFiL.js","/assets/switch-nlUMX5w4.js","/assets/webllm-stub-Bkt-YhDd.js","/assets/webllm.worker-BV5wdMz9.js","/assets/webllm.worker-oOkxXm-c.js"];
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
