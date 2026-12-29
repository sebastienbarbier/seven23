// Service worker of the host page. `scripts/build-host-sw.js` fills in the file
// list and writes it to two addresses:
// - /sw.js, which Shellui registers.
// - /service-worker.js, the address Seven23 2.x used. Those installs keep
//   serving the old app from their cache until this file replaces them.
// The app has its own worker under /app/.

const VERSION = "a7f8f68715c2a3dc";
const FILES = ["/index.html","/images/icons/favicon.svg","/assets/AccessPendingView-Coo1Def0.js","/assets/AdminForbiddenAccess-ExU2gY8I.js","/assets/AdminView-NL11McGc.js","/assets/AiBridge-BxqsbW35.js","/assets/AppBarInsetLayout-DEKui_4i.js","/assets/AppBarLayout-D3bqizvK.js","/assets/AppBrandIcon-CzKXz0a6.js","/assets/ChromeActionsDemoView-C51uJ0cH.js","/assets/CollapsedDesktopTitlebar-Bw6Gu6UV.js","/assets/CookiePreferencesView-Z-D2F9mP.js","/assets/DesktopHistoryButtons-BlXnHZxM.js","/assets/FloatingLayout-D11e5HN-.js","/assets/FullscreenLayout-YgEscfXP.js","/assets/IndexRoute-CcnlxLVW.js","/assets/InsetMobileRadiusOverlay-BumKqsM7.js","/assets/LegalDocumentContent-C4l6ox90.js","/assets/LegalDocumentView-HGPxjBY7.js","/assets/LegalDocumentsIndexView-DfGuxQ-P.js","/assets/LoginButton-CVmMjArE.js","/assets/LoginView-CguqsHcb.js","/assets/MacStrip-DoUnLmRp.js","/assets/NavigationItemRoute-Dk982FUh.js","/assets/NotFoundView-B4tXt3Mw.js","/assets/OAuthCallbackView-kpvk6Ji9.js","/assets/OverlayDynamicDemoView-CTUS093V.js","/assets/SettingsView-DQ8KXGU8.js","/assets/SidebarIcons-4J3SZi6y.js","/assets/SidebarInsetLayout-DAb2egix.js","/assets/SidebarLayout-B7G8j_Y6.js","/assets/WindowsLayout-Cg3aJyAT.js","/assets/esm-DBY9MtDW.js","/assets/handleRequest-CZxtSPct.js","/assets/index-BCYYcfr5.js","/assets/index-C2kzLxhB.css","/assets/legalDocuments-BgI_N4lF.js","/assets/sidebar-DgcGWmyK.js","/assets/skeleton-CHoebSS0.js","/assets/src-C4sGGQdw.js","/assets/src-Dy_uOp9Z.css","/assets/switch-vTqoifaN.js","/assets/webllm-stub-9vzGJ-nd.js","/assets/webllm.worker--EAdr4nJ.js","/assets/webllm.worker-CXbDmtqM.js"];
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
