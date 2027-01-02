export const HOST_SPLASH_ID = "host-splash";

/**
 * The host page is visible before /api/init, React, and the iframe. Keep the
 * splash over #root until the framed app is shown, because Shellui paints a
 * light `bg-background` and keeps the iframe at opacity 0 until it is ready.
 * Hide as soon as that iframe is revealed, or when the shell shows its own
 * error or sign-in UI instead.
 */
export function hideHostSplash(doc) {
  const splash = doc && doc.getElementById(HOST_SPLASH_ID);
  if (!splash || splash.classList.contains("hide")) {
    return false;
  }
  splash.classList.add("hide");
  return true;
}

function iframeIsRevealed(iframe) {
  const inline = iframe.style && iframe.style.opacity;
  if (inline === "0") {
    return false;
  }
  if (inline && Number(inline) === 0) {
    return false;
  }
  try {
    const view = iframe.ownerDocument && iframe.ownerDocument.defaultView;
    if (view && typeof view.getComputedStyle === "function") {
      return view.getComputedStyle(iframe).opacity !== "0";
    }
  } catch {
    return true;
  }
  return true;
}

export function hostHasRecoveryUi(root) {
  if (!root) {
    return false;
  }
  if (root.querySelector("form, [role='alert']")) {
    return true;
  }
  const text = String(root.textContent || "").toLowerCase();
  if (!text.trim()) {
    return false;
  }
  return (
    text.includes("something went wrong") ||
    text.includes("could not") ||
    text.includes("try again") ||
    text.includes("sign in")
  );
}

export function hostSplashShouldHide(doc) {
  const splash = doc && doc.getElementById(HOST_SPLASH_ID);
  if (!splash || splash.classList.contains("hide")) {
    return false;
  }
  const root = doc.getElementById("root");
  if (!root) {
    return false;
  }
  const iframe = root.querySelector("iframe");
  if (iframe) {
    try {
      return iframeIsRevealed(iframe);
    } catch {
      return true;
    }
  }
  return hostHasRecoveryUi(root);
}

export function startHostSplashHandoff(doc, scheduler) {
  if (!doc || typeof doc.getElementById !== "function") {
    return function stop() {};
  }
  const schedule =
    scheduler ||
    (typeof requestAnimationFrame === "function"
      ? requestAnimationFrame
      : (fn) => setTimeout(fn, 16));
  let stopped = false;
  let observer = null;

  function stop() {
    stopped = true;
    if (observer) {
      observer.disconnect();
      observer = null;
    }
  }

  function tick() {
    if (stopped) {
      return;
    }
    if (hostSplashShouldHide(doc)) {
      hideHostSplash(doc);
      stop();
      return;
    }
    schedule(tick);
  }

  if (typeof MutationObserver === "function") {
    observer = new MutationObserver(tick);
    const root = doc.getElementById("root") || doc.documentElement;
    observer.observe(root, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ["style", "class"],
    });
  }

  tick();
  return stop;
}
