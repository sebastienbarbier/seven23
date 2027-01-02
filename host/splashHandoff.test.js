import {
  findMainFrame,
  hideHostSplash,
  hostHasRecoveryUi,
  hostSplashShouldHide,
  mainFrameHasPainted,
  mainFrameIsRevealed,
  startHostSplashHandoff,
} from "./splashHandoff.js";

function classList(initial) {
  const values = new Set(initial || []);
  return {
    contains: (name) => values.has(name),
    add: (name) => values.add(name),
  };
}

function makeDoc({
  splashHidden = false,
  iframe = null,
  extraIframes = [],
  recovery = false,
  recoveryKind = "form",
} = {}) {
  const splash = { classList: classList(splashHidden ? ["hide"] : []) };
  const listeners = [];
  const iframeEl = iframe
    ? {
        style: { opacity: iframe.opacity },
        ownerDocument: null,
        contentWindow: iframe.contentWindow || { id: "main-window" },
        contentDocument: iframe.painted
          ? {
              body: { childElementCount: 1 },
              getElementById: (id) =>
                id === "splashscreen" ? { id: "splashscreen" } : null,
            }
          : iframe.contentDocument === undefined
            ? {
                body: { childElementCount: 0 },
                getElementById: () => null,
              }
            : iframe.contentDocument,
        addEventListener: (type, fn) => listeners.push({ type, fn }),
        removeEventListener: (type, fn) => {
          const index = listeners.findIndex(
            (item) => item.type === type && item.fn === fn
          );
          if (index >= 0) {
            listeners.splice(index, 1);
          }
        },
        getAttribute: (name) =>
          name === "data-shellui-frame" ? iframe.frame || "main" : null,
      }
    : null;
  const extras = extraIframes.map((item) => ({
    style: { opacity: item.opacity },
    ownerDocument: null,
    contentWindow: item.contentWindow || { id: "overlay-window" },
    contentDocument: {
      body: { childElementCount: item.painted ? 1 : 0 },
      getElementById: () => null,
    },
    getAttribute: (name) =>
      name === "data-shellui-frame" ? item.frame || "overlay" : null,
  }));
  const recoveryNode =
    recoveryKind === "french-buttons"
      ? { tag: "button" }
      : recoveryKind === "alert"
        ? { tag: "alert" }
        : { tag: "form" };
  const root = {
    textContent: recovery
      ? recoveryKind === "french-buttons"
        ? "Une erreur s'est produite. Réessayer."
        : "Something went wrong. Try again."
      : "",
    querySelector: (selector) => {
      if (selector === 'iframe[data-shellui-frame="main"]') {
        return iframe && (iframe.frame || "main") === "main" ? iframeEl : null;
      }
      if (selector === "iframe") {
        return iframeEl || extras[0] || null;
      }
      if (!recovery) {
        return null;
      }
      if (recoveryKind === "french-buttons" && selector.includes("button")) {
        return recoveryNode;
      }
      if (recoveryKind === "form" && selector.includes("form")) {
        return recoveryNode;
      }
      if (recoveryKind === "alert" && selector.includes("alert")) {
        return recoveryNode;
      }
      return null;
    },
  };
  const computed = {
    opacity:
      iframe && iframe.computedOpacity != null ? iframe.computedOpacity : "1",
  };
  const viewListeners = [];
  const doc = {
    getElementById: (id) => {
      if (id === "host-splash") {
        return splash;
      }
      if (id === "root") {
        return root;
      }
      return null;
    },
    defaultView: {
      getComputedStyle: () => computed,
      addEventListener: (type, fn) => viewListeners.push({ type, fn }),
      removeEventListener: (type, fn) => {
        const index = viewListeners.findIndex(
          (item) => item.type === type && item.fn === fn
        );
        if (index >= 0) {
          viewListeners.splice(index, 1);
        }
      },
    },
  };
  if (iframeEl) {
    iframeEl.ownerDocument = doc;
  }
  extras.forEach((item) => {
    item.ownerDocument = doc;
  });
  return { doc, splash, iframeEl, listeners, viewListeners, extras };
}

describe("hideHostSplash", () => {
  it("adds hide once", () => {
    const { doc, splash } = makeDoc();
    expect(hideHostSplash(doc)).toBe(true);
    expect(splash.classList.contains("hide")).toBe(true);
    expect(hideHostSplash(doc)).toBe(false);
  });

  it("does nothing without a splash", () => {
    expect(hideHostSplash({ getElementById: () => null })).toBe(false);
  });
});

describe("hostHasRecoveryUi", () => {
  it("is false without a root", () => {
    expect(hostHasRecoveryUi(null)).toBe(false);
  });

  it("is false for an empty root", () => {
    expect(
      hostHasRecoveryUi({
        textContent: "",
        querySelector: () => null,
      })
    ).toBe(false);
  });

  it("detects a form or alert without reading copy", () => {
    expect(
      hostHasRecoveryUi({
        textContent: "",
        querySelector: (selector) =>
          selector.includes("form") ? { tag: "form" } : null,
      })
    ).toBe(true);
  });

  it("detects French recovery buttons without English phrases", () => {
    expect(
      hostHasRecoveryUi({
        textContent:
          "Une erreur s'est produite. Réessayer. Retour à l'accueil.",
        querySelector: (selector) =>
          selector.includes("button") ? { tag: "button" } : null,
      })
    ).toBe(true);
  });

  it("does not treat English error copy as recovery by itself", () => {
    expect(
      hostHasRecoveryUi({
        textContent: "Something went wrong. Try again. Sign in.",
        querySelector: () => null,
      })
    ).toBe(false);
  });
});

describe("main frame helpers", () => {
  it("finds only the main Shellui frame", () => {
    const { iframeEl, extras } = makeDoc({
      iframe: { opacity: "0", computedOpacity: "0", frame: "main" },
      extraIframes: [{ opacity: "1", frame: "overlay", painted: true }],
    });
    const root = {
      querySelector: (selector) =>
        selector === 'iframe[data-shellui-frame="main"]' ? iframeEl : extras[0],
    };
    expect(findMainFrame(root)).toBe(iframeEl);
  });

  it("treats a painted splash document as ready content", () => {
    const { iframeEl } = makeDoc({
      iframe: { opacity: "1", computedOpacity: "1", painted: true },
    });
    expect(mainFrameHasPainted(iframeEl)).toBe(true);
  });

  it("does not treat an empty framed document as painted", () => {
    const { iframeEl } = makeDoc({
      iframe: { opacity: "1", computedOpacity: "1", painted: false },
    });
    expect(mainFrameHasPainted(iframeEl)).toBe(false);
  });

  it("does not treat a framed document without a body as painted", () => {
    const { iframeEl } = makeDoc({
      iframe: {
        opacity: "1",
        computedOpacity: "1",
        contentDocument: { getElementById: () => null },
      },
    });
    expect(mainFrameHasPainted(iframeEl)).toBe(false);
  });

  it("stays hidden when only computed opacity is zero", () => {
    const { iframeEl } = makeDoc({
      iframe: { opacity: "", computedOpacity: "0", painted: true },
    });
    expect(mainFrameIsRevealed(iframeEl)).toBe(false);
  });

  it("does not treat a sealed frame document as painted", () => {
    const { iframeEl } = makeDoc({
      iframe: { opacity: "1", computedOpacity: "1", painted: true },
    });
    Object.defineProperty(iframeEl, "contentDocument", {
      get() {
        throw new Error("denied");
      },
    });
    expect(mainFrameHasPainted(iframeEl)).toBe(false);
  });

  it("is false without a querySelector", () => {
    expect(findMainFrame({})).toBe(null);
  });

  it("is not revealed while opacity is 0", () => {
    const { iframeEl } = makeDoc({
      iframe: { opacity: "0", computedOpacity: "0" },
    });
    expect(mainFrameIsRevealed(iframeEl)).toBe(false);
  });
});

describe("hostSplashShouldHide", () => {
  it("stays up when #root is missing", () => {
    const splashOnly = {
      getElementById: (id) =>
        id === "host-splash" ? { classList: classList() } : null,
    };
    expect(hostSplashShouldHide(splashOnly)).toBe(false);
  });

  it("stays up while the main iframe is held at opacity 0", () => {
    const { doc } = makeDoc({
      iframe: { opacity: "0", computedOpacity: "0", painted: true },
    });
    expect(hostSplashShouldHide(doc)).toBe(false);
  });

  it("treats numeric zero opacity as still loading", () => {
    const { doc } = makeDoc({
      iframe: { opacity: "0.0", computedOpacity: "0", painted: true },
    });
    expect(hostSplashShouldHide(doc)).toBe(false);
  });

  it("stays up after the one-second opacity fallback until the frame is ready", () => {
    const { doc } = makeDoc({
      iframe: { opacity: "1", computedOpacity: "1", painted: false },
    });
    expect(hostSplashShouldHide(doc)).toBe(false);
    expect(hostSplashShouldHide(doc, { mainFrameReady: true })).toBe(true);
  });

  it("ignores an overlay iframe that is already opaque", () => {
    const { doc } = makeDoc({
      iframe: { opacity: "0", computedOpacity: "0", frame: "main" },
      extraIframes: [{ opacity: "1", frame: "overlay", painted: true }],
    });
    expect(hostSplashShouldHide(doc)).toBe(false);
  });

  it("reveals when computed style is missing and the frame has painted", () => {
    const { doc, iframeEl } = makeDoc({
      iframe: { opacity: "", computedOpacity: "1", painted: true },
    });
    iframeEl.ownerDocument = { defaultView: {} };
    expect(hostSplashShouldHide(doc)).toBe(true);
  });

  it("reveals when computed style cannot be read", () => {
    const { doc } = makeDoc({
      iframe: { opacity: "", computedOpacity: "1", painted: true },
    });
    doc.defaultView.getComputedStyle = () => {
      throw new Error("style");
    };
    expect(hostSplashShouldHide(doc)).toBe(true);
  });

  it("hides when the main iframe is revealed and has painted", () => {
    const { doc } = makeDoc({
      iframe: { opacity: "1", computedOpacity: "1", painted: true },
    });
    expect(hostSplashShouldHide(doc)).toBe(true);
  });

  it("hides if the iframe element cannot be inspected", () => {
    const { doc, iframeEl } = makeDoc({
      iframe: { opacity: "0", computedOpacity: "0" },
    });
    Object.defineProperty(iframeEl, "style", {
      get() {
        throw new Error("denied");
      },
    });
    expect(hostSplashShouldHide(doc)).toBe(true);
  });

  it("stays up before the shell renders", () => {
    const { doc } = makeDoc();
    expect(hostSplashShouldHide(doc)).toBe(false);
  });

  it("hides for host recovery UI when there is no iframe", () => {
    const { doc } = makeDoc({ recovery: true });
    expect(hostSplashShouldHide(doc)).toBe(true);
  });

  it("hides for French recovery buttons when there is no iframe", () => {
    const { doc } = makeDoc({
      recovery: true,
      recoveryKind: "french-buttons",
    });
    expect(hostSplashShouldHide(doc)).toBe(true);
  });

  it("does not hide an already hidden splash", () => {
    const { doc } = makeDoc({
      splashHidden: true,
      iframe: { opacity: "1", computedOpacity: "1", painted: true },
    });
    expect(hostSplashShouldHide(doc)).toBe(false);
  });
});

describe("startHostSplashHandoff", () => {
  it("is a no-op without a document", () => {
    const stop = startHostSplashHandoff(null);
    expect(typeof stop).toBe("function");
    stop();
  });

  it("hides on the first tick when the main iframe is already visible", () => {
    const { doc, splash } = makeDoc({
      iframe: { opacity: "1", computedOpacity: "1", painted: true },
    });
    const queued = [];
    const stop = startHostSplashHandoff(doc, (fn) => queued.push(fn));
    expect(queued).toHaveLength(1);
    queued[0]();
    expect(splash.classList.contains("hide")).toBe(true);
    expect(queued).toHaveLength(1);
    stop();
  });

  it("disconnects a MutationObserver when hiding", () => {
    const disconnect = jest.fn();
    const observe = jest.fn();
    global.MutationObserver = jest.fn(() => ({ observe, disconnect }));
    const { doc } = makeDoc({
      iframe: { opacity: "1", computedOpacity: "1", painted: true },
    });
    const queued = [];
    startHostSplashHandoff(doc, (fn) => queued.push(fn));
    queued[0]();
    expect(observe).toHaveBeenCalled();
    expect(disconnect).toHaveBeenCalled();
    delete global.MutationObserver;
  });

  it("keeps a single pending animation frame while the observer fires", () => {
    let observerCallback = null;
    global.MutationObserver = jest.fn((callback) => {
      observerCallback = callback;
      return { observe: jest.fn(), disconnect: jest.fn() };
    });
    const { doc, splash, iframeEl } = makeDoc({
      iframe: { opacity: "0", computedOpacity: "0", painted: false },
    });
    const queued = [];
    startHostSplashHandoff(doc, (fn) => queued.push(fn));
    expect(queued).toHaveLength(1);
    observerCallback();
    observerCallback();
    expect(queued).toHaveLength(1);
    iframeEl.style.opacity = "1";
    doc.defaultView.getComputedStyle = () => ({ opacity: "1" });
    iframeEl.contentDocument.body.childElementCount = 1;
    queued[0]();
    expect(splash.classList.contains("hide")).toBe(true);
    expect(queued).toHaveLength(1);
    delete global.MutationObserver;
  });

  it("stays up through the opacity fallback until SHELLUI_INITIALIZED from the main frame", () => {
    const { doc, splash, iframeEl, viewListeners } = makeDoc({
      iframe: { opacity: "1", computedOpacity: "1", painted: false },
    });
    const queued = [];
    startHostSplashHandoff(doc, (fn) => queued.push(fn));
    queued[0]();
    expect(splash.classList.contains("hide")).toBe(false);
    const message = viewListeners.find((item) => item.type === "message");
    message.fn({
      data: { type: "SHELLUI_INITIALIZED", payload: {} },
      source: { id: "overlay-window" },
    });
    expect(queued).toHaveLength(1);
    message.fn({
      data: { type: "SHELLUI_INITIALIZED", payload: {} },
      source: iframeEl.contentWindow,
    });
    expect(queued).toHaveLength(2);
    queued[1]();
    expect(splash.classList.contains("hide")).toBe(true);
  });

  it("ignores ticks after stop", () => {
    const { doc, splash } = makeDoc({
      iframe: { opacity: "0", computedOpacity: "0" },
    });
    const queued = [];
    const stop = startHostSplashHandoff(doc, (fn) => queued.push(fn));
    stop();
    queued[0]();
    expect(splash.classList.contains("hide")).toBe(false);
  });

  it("uses the document view scheduler when none is passed", () => {
    const { doc, splash } = makeDoc({
      iframe: { opacity: "1", computedOpacity: "1", painted: true },
    });
    const queued = [];
    doc.defaultView.requestAnimationFrame = (fn) => queued.push(fn);
    startHostSplashHandoff(doc);
    queued[0]();
    expect(splash.classList.contains("hide")).toBe(true);
  });

  it("ignores non-init messages and init from a host with no main frame", () => {
    const { doc, splash, viewListeners } = makeDoc();
    const queued = [];
    startHostSplashHandoff(doc, (fn) => queued.push(fn));
    queued[0]();
    const message = viewListeners.find((item) => item.type === "message");
    message.fn({ data: "nope" });
    message.fn({ data: { type: "SHELLUI_TOAST" } });
    message.fn({
      data: { type: "SHELLUI_INITIALIZED" },
      source: { id: "none" },
    });
    expect(queued).toHaveLength(1);
    expect(splash.classList.contains("hide")).toBe(false);
  });

  it("ignores a ready message when the main frame window cannot be read", () => {
    const { doc, splash, iframeEl, viewListeners } = makeDoc({
      iframe: { opacity: "1", computedOpacity: "1", painted: false },
    });
    Object.defineProperty(iframeEl, "contentWindow", {
      get() {
        throw new Error("denied");
      },
    });
    const queued = [];
    startHostSplashHandoff(doc, (fn) => queued.push(fn));
    queued[0]();
    const message = viewListeners.find((item) => item.type === "message");
    message.fn({
      data: { type: "SHELLUI_INITIALIZED" },
      source: { id: "main-window" },
    });
    expect(queued).toHaveLength(1);
    expect(splash.classList.contains("hide")).toBe(false);
  });
});
