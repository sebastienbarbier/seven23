// Service worker of the host page. `scripts/build-host-sw.js` fills in the file
// list and writes it to two addresses:
// - /sw.js, which Shellui registers.
// - /service-worker.js, the address Seven23 2.x used. Those installs keep
//   serving the old app from their cache until this file replaces them.
// The app has its own worker under /app/.

const VERSION = "ac60ec2e55406883";
const FILES = ["/index.html","/images/icons/favicon.svg","/assets/AccessPendingView-BJceSJmZ.js","/assets/AdminForbiddenAccess-9JoD80c7.js","/assets/AdminView-COzls0aD.js","/assets/AiBridge-Nt_ZdcsZ.js","/assets/AppBarInsetLayout-CVQX3egN.js","/assets/AppBarLayout-BIBK0jc8.js","/assets/AppBrandIcon-LbtiveFk.js","/assets/ChromeActionsDemoView-N6SgHa6N.js","/assets/CookiePreferencesView-BBcqtV_k.js","/assets/DesktopHistoryButtons-DlsExvrI.js","/assets/FloatingLayout-Dq3-9Jh_.js","/assets/FullscreenLayout-CVwoC3Hx.js","/assets/IndexRoute-CIWZhfco.js","/assets/InsetMobileRadiusOverlay-CqVAq4JK.js","/assets/LegalDocumentContent-NPNP9NU1.js","/assets/LegalDocumentView-Cx4td8Ds.js","/assets/LegalDocumentsIndexView-CAcepsSM.js","/assets/LoginButton-C_h3BnRY.js","/assets/LoginView-XGmSLWzA.js","/assets/MacStrip-DoGvwPpj.js","/assets/NavigationItemRoute-Bq5zAV9v.js","/assets/NotFoundView-BymlZU7u.js","/assets/OAuthCallbackView-2ayXwB51.js","/assets/OverlayDynamicDemoView-DizujjDv.js","/assets/SettingsView-BDFHKdi-.js","/assets/SidebarIcons-CH6gFbEp.js","/assets/SidebarInsetLayout-DO658U7x.js","/assets/SidebarLayout-CEbljNWn.js","/assets/UserIcon-BIC3ColB.js","/assets/WindowsLayout-CsmGk2km.js","/assets/esm-CYlEPXsy.js","/assets/handleRequest-Dp2LJCLB.js","/assets/index-CFmmD6Lf.css","/assets/index-D9BfMuX8.js","/assets/index-DuGOA6l4.js","/assets/legalDocuments-BgWnn3K3.js","/assets/sidebar-CdUXhlXE.js","/assets/switch-BsY34b8b.js","/assets/webllm-stub-Bkt-YhDd.js","/assets/webllm.worker-BV5wdMz9.js","/assets/webllm.worker-oOkxXm-c.js"];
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
