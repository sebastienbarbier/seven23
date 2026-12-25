// Service worker of the host page. `scripts/build-host-sw.js` fills in the file
// list and writes it to two addresses:
// - /sw.js, which Shellui registers.
// - /service-worker.js, the address Seven23 2.x used. Those installs keep
//   serving the old app from their cache until this file replaces them.
// The app has its own worker under /app/.

const VERSION = "e3a26aebbc7ac376";
const FILES = ["/index.html","/images/icons/favicon.svg","/assets/AccessPendingView-C4ybgL1N.js","/assets/AdminForbiddenAccess-BsHIIuR9.js","/assets/AdminView-DNqkhn1-.js","/assets/AiBridge-Bi6W9YxD.js","/assets/AppBarInsetLayout-DKuKXIcV.js","/assets/AppBarLayout-CAt_tPn1.js","/assets/AppBrandIcon-2lUPAczc.js","/assets/ChromeActionsDemoView-DlWSHGlS.js","/assets/CookiePreferencesView-DS3dBQgC.js","/assets/DesktopHistoryButtons-BHoAm6Zt.js","/assets/FloatingLayout-CSEtp--Q.js","/assets/FullscreenLayout-DR9Es04f.js","/assets/IndexRoute-DRQ792ke.js","/assets/InsetMobileRadiusOverlay-D6MKXX98.js","/assets/LegalDocumentContent-CAGbiExj.js","/assets/LegalDocumentView-BEdIYhTN.js","/assets/LegalDocumentsIndexView-C7DAFdwq.js","/assets/LoginButton-BySK_qwd.js","/assets/LoginView-BsOptsbj.js","/assets/MacStrip-BWGqfuwA.js","/assets/NavigationItemRoute-8VXe24o-.js","/assets/NotFoundView-jAVP00-Y.js","/assets/OAuthCallbackView-lgkC4_ft.js","/assets/OverlayDynamicDemoView-UdGSqthO.js","/assets/SettingsView-Wb-dj0s8.js","/assets/SidebarIcons-DjxXUemb.js","/assets/SidebarInsetLayout-Cgx15EEq.js","/assets/SidebarLayout-D9BHgpvm.js","/assets/UserIcon-CF-LJ-a0.js","/assets/WindowsLayout-CZLO_OuF.js","/assets/esm-D_2hi6Ht.js","/assets/handleRequest-DAEEk71W.js","/assets/index-Bdk3JyFI.js","/assets/index-C2kzLxhB.css","/assets/index-CFmmD6Lf.css","/assets/index-DWThcYJ2.js","/assets/legalDocuments-B3gHxQ4b.js","/assets/sidebar-DLVsFS4e.js","/assets/switch-DmvmJmKR.js","/assets/webllm-stub-Bkt-YhDd.js","/assets/webllm.worker-BV5wdMz9.js","/assets/webllm.worker-oOkxXm-c.js"];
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
