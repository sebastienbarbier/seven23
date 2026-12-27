// Service worker of the host page. `scripts/build-host-sw.js` fills in the file
// list and writes it to two addresses:
// - /sw.js, which Shellui registers.
// - /service-worker.js, the address Seven23 2.x used. Those installs keep
//   serving the old app from their cache until this file replaces them.
// The app has its own worker under /app/.

const VERSION = "6f0ac929d0d7273a";
const FILES = ["/index.html","/images/icons/favicon.svg","/assets/AccessPendingView-_NWXrtLN.js","/assets/AdminForbiddenAccess-Dao_Zk4b.js","/assets/AdminView-DZT-A9a8.js","/assets/AiBridge-C-Nhv9-y.js","/assets/AppBarInsetLayout-B8vCCGrp.js","/assets/AppBarLayout-Dfe_Yxqq.js","/assets/AppBrandIcon-C3fPsK6N.js","/assets/ChromeActionsDemoView-Ch354Mb8.js","/assets/CookiePreferencesView-D7wXPtDM.js","/assets/DesktopHistoryButtons-k811poOm.js","/assets/FloatingLayout-BfbUGQKe.js","/assets/FullscreenLayout-kdi6u4MB.js","/assets/IndexRoute-D_Fro9SA.js","/assets/InsetMobileRadiusOverlay-i-mUpr1E.js","/assets/LegalDocumentContent-BMNBGZUk.js","/assets/LegalDocumentView-B248Vuz2.js","/assets/LegalDocumentsIndexView-Yu0yInQX.js","/assets/LoginButton-BE7Cgrov.js","/assets/LoginView-BeX_y8Ss.js","/assets/MacStrip-BAwLxv5C.js","/assets/NavigationItemRoute-B5Hn8sVp.js","/assets/NotFoundView-Dg8AWWB4.js","/assets/OAuthCallbackView-DcF1jP2i.js","/assets/OverlayDynamicDemoView-Dhd5bj2p.js","/assets/SettingsView-DLUCd2Lq.js","/assets/SidebarIcons-r7UfsmhB.js","/assets/SidebarInsetLayout-BO9w5jrh.js","/assets/SidebarLayout-Bz0HAwhz.js","/assets/UserIcon-OdAOIT42.js","/assets/WindowsLayout-CWsPHix2.js","/assets/esm-C7mVfj6M.js","/assets/handleRequest-CoRFXyNc.js","/assets/index-BVV79uIn.js","/assets/index-Bjccth2o.js","/assets/index-C2kzLxhB.css","/assets/index-CFmmD6Lf.css","/assets/legalDocuments-BKVdn0Us.js","/assets/sidebar-RnNf5Vf7.js","/assets/switch-BYhpU2kO.js","/assets/webllm-stub-Bkt-YhDd.js","/assets/webllm.worker-BV5wdMz9.js","/assets/webllm.worker-oOkxXm-c.js"];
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
