export const HOST_SPLASH_ID = "host-splash";
export const MAIN_FRAME_SELECTOR = 'iframe[data-shellui-frame="main"]';
export const HOST_UI_SELECTOR = [
  "button",
  "[role='button']",
  "a[href]",
  "form",
  "input",
  "textarea",
  "select",
  "[role='alert']",
].join(", ");

/**
 * The host page is visible before /api/init, React, and the iframe. Keep the
 * splash over #root until the framed app can paint, because Shellui paints a
 * light `bg-background` and keeps the main iframe at opacity 0 until it is
 * ready. After one second it still reveals that frame without a ready
 * message, so opacity alone is not enough. Hide when the main frame is both
 * revealed and ready, or when the shell shows its own recovery or sign-in UI
 * instead.
 */
export function hideHostSplash(doc) {
  const splash = doc && doc.getElementById(HOST_SPLASH_ID);
  if (!splash || splash.classList.contains("hide")) {
    return false;
  }
  splash.classList.add("hide");
  return true;
}

function readOpacity(iframe) {
  const inline = iframe.style && iframe.style.opacity;
  if (inline === "0") {
    return 0;
  }
  if (inline && Number(inline) === 0) {
    return 0;
  }
  try {
    const view = iframe.ownerDocument && iframe.ownerDocument.defaultView;
    if (view && typeof view.getComputedStyle === "function") {
      const computed = view.getComputedStyle(iframe).opacity;
      if (computed === "0" || Number(computed) === 0) {
        return 0;
      }
    }
  } catch {
    return 1;
  }
  return 1;
}

export function mainFrameIsRevealed(iframe) {
  return readOpacity(iframe) !== 0;
}

export function mainFrameHasPainted(iframe) {
  try {
    const framed = iframe.contentDocument;
    if (!framed || !framed.body) {
      return false;
    }
    if (framed.getElementById("splashscreen") || framed.getElementById("app")) {
      return true;
    }
    return framed.body.childElementCount > 0;
  } catch {
    return false;
  }
}

function mainFrameCanShow(iframe, state) {
  if (!mainFrameIsRevealed(iframe)) {
    return false;
  }
  if (state && state.mainFrameReady) {
    return true;
  }
  return mainFrameHasPainted(iframe);
}

export function findMainFrame(root) {
  if (!root || typeof root.querySelector !== "function") {
    return null;
  }
  return root.querySelector(MAIN_FRAME_SELECTOR);
}

export function hostHasRecoveryUi(root) {
  if (!root || typeof root.querySelector !== "function") {
    return false;
  }
  return Boolean(root.querySelector(HOST_UI_SELECTOR));
}

export function hostSplashShouldHide(doc, state) {
  const splash = doc && doc.getElementById(HOST_SPLASH_ID);
  if (!splash || splash.classList.contains("hide")) {
    return false;
  }
  const root = doc.getElementById("root");
  if (!root) {
    return false;
  }
  const main = findMainFrame(root);
  if (main) {
    try {
      return mainFrameCanShow(main, state);
    } catch {
      return true;
    }
  }
  return hostHasRecoveryUi(root);
}

function messageType(data) {
  if (!data || typeof data !== "object") {
    return "";
  }
  return String(data.type || "");
}

export function startHostSplashHandoff(doc, scheduler) {
  if (!doc || typeof doc.getElementById !== "function") {
    return function stop() {};
  }
  const view = doc.defaultView;
  const schedule =
    scheduler ||
    (view && typeof view.requestAnimationFrame === "function"
      ? (fn) => view.requestAnimationFrame(fn)
      : typeof requestAnimationFrame === "function"
        ? requestAnimationFrame
        : (fn) => setTimeout(fn, 16));
  let stopped = false;
  let pending = false;
  let observer = null;
  let mainFrameReady = false;
  let boundIframe = null;

  function unbindIframe() {
    if (boundIframe && typeof boundIframe.removeEventListener === "function") {
      boundIframe.removeEventListener("load", requestTick);
    }
    boundIframe = null;
  }

  function stop() {
    stopped = true;
    pending = false;
    if (observer) {
      observer.disconnect();
      observer = null;
    }
    unbindIframe();
    if (view && typeof view.removeEventListener === "function") {
      view.removeEventListener("message", onMessage);
    }
  }

  function requestTick() {
    if (stopped || pending) {
      return;
    }
    pending = true;
    schedule(tick);
  }

  function bindMainIframe() {
    const root = doc.getElementById("root");
    const main = findMainFrame(root);
    if (main === boundIframe) {
      return;
    }
    unbindIframe();
    if (main && typeof main.addEventListener === "function") {
      boundIframe = main;
      main.addEventListener("load", requestTick);
    }
  }

  function onMessage(event) {
    if (stopped || messageType(event && event.data) !== "SHELLUI_INITIALIZED") {
      return;
    }
    const main = findMainFrame(doc.getElementById("root"));
    if (!main) {
      return;
    }
    try {
      if (
        event.source &&
        main.contentWindow &&
        event.source !== main.contentWindow
      ) {
        return;
      }
    } catch {
      return;
    }
    mainFrameReady = true;
    requestTick();
  }

  function tick() {
    pending = false;
    if (stopped) {
      return;
    }
    bindMainIframe();
    if (hostSplashShouldHide(doc, { mainFrameReady })) {
      hideHostSplash(doc);
      stop();
    }
  }

  if (view && typeof view.addEventListener === "function") {
    view.addEventListener("message", onMessage);
  }

  if (typeof MutationObserver === "function") {
    observer = new MutationObserver(requestTick);
    const root = doc.getElementById("root") || doc.documentElement;
    observer.observe(root, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ["style", "class", "data-shellui-frame"],
    });
  }

  requestTick();
  return stop;
}
