// Service worker of the host page. `scripts/build-host-sw.js` fills in the file
// list and writes it to two addresses:
// - /sw.js, which Shellui registers.
// - /service-worker.js, the address Seven23 2.x used. Those installs keep
//   serving the old app from their cache until this file replaces them.
// The app has its own worker under /app/.

const VERSION = "c6e9706c6fe71148";
const FILES = ["/index.html","/images/icons/favicon.svg","/assets/AccessPendingView-D0sLbRpq.js","/assets/AdminForbiddenAccess-BSelKEIV.js","/assets/AdminView-yrbB7DMq.js","/assets/AiBridge-Du2IbFtr.js","/assets/AppBarInsetLayout-Ce0K4zgU.js","/assets/AppBarLayout-B4_8TTqU.js","/assets/AppBrandIcon-B93VuKeq.js","/assets/ChromeActionsDemoView-gHKq1Rlx.js","/assets/CookiePreferencesView-DIH7ZfuE.js","/assets/DesktopHistoryButtons-BxcVI4kC.js","/assets/FloatingLayout-DhOtXA75.js","/assets/FullscreenLayout-Dq8TSzwA.js","/assets/IndexRoute-CXSZRkYu.js","/assets/InsetMobileRadiusOverlay-BpnncjQB.js","/assets/LegalDocumentContent-DnQ2gIOw.js","/assets/LegalDocumentView-CUT-_Qrn.js","/assets/LegalDocumentsIndexView-BKJn5kmH.js","/assets/LoginButton-3FxN3rRH.js","/assets/LoginView-C-JXTaC7.js","/assets/MacStrip-C5Czb0Wm.js","/assets/NavigationItemRoute-C0cWk50G.js","/assets/NotFoundView-CcrD8iXq.js","/assets/OAuthCallbackView-Bu7CHwvQ.js","/assets/OverlayDynamicDemoView-Bk-eTxRG.js","/assets/SettingsView-DRbQJ3TC.js","/assets/SidebarIcons-CIL5P5av.js","/assets/SidebarInsetLayout-CkghKebB.js","/assets/SidebarLayout-1vALYYjy.js","/assets/UserIcon-I2ShWz_j.js","/assets/WindowsLayout-_qU_uI0j.js","/assets/esm-LDv74jtj.js","/assets/handleRequest-DEsjwYN9.js","/assets/index-C2kzLxhB.css","/assets/index-CAO4a0Rc.js","/assets/index-CFmmD6Lf.css","/assets/index-CTAoat3m.js","/assets/legalDocuments-F-i-DAuN.js","/assets/sidebar-shoh753q.js","/assets/switch-DP_oDksb.js","/assets/webllm-stub-Bkt-YhDd.js","/assets/webllm.worker-BV5wdMz9.js","/assets/webllm.worker-oOkxXm-c.js"];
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
