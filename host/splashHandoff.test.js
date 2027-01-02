import {
  hideHostSplash,
  hostHasRecoveryUi,
  hostSplashShouldHide,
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
  recovery = false,
} = {}) {
  const splash = { classList: classList(splashHidden ? ["hide"] : []) };
  const iframeEl = iframe
    ? {
        style: { opacity: iframe.opacity },
        ownerDocument: null,
      }
    : null;
  const root = {
    textContent: recovery ? "Something went wrong. Try again." : "",
    querySelector: (selector) => {
      if (selector === "iframe") {
        return iframeEl;
      }
      if (recovery && selector.includes("form")) {
        return { tag: "form" };
      }
      return null;
    },
  };
  const computed = {
    opacity:
      iframe && iframe.computedOpacity != null ? iframe.computedOpacity : "1",
  };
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
    },
  };
  if (iframeEl) {
    iframeEl.ownerDocument = doc;
  }
  return { doc, splash, iframeEl };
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
      }),
    ).toBe(false);
  });

  it("detects a form or alert", () => {
    expect(
      hostHasRecoveryUi({
        textContent: "",
        querySelector: (selector) =>
          selector.includes("form") ? { tag: "form" } : null,
      }),
    ).toBe(true);
  });

  it("detects error copy", () => {
    expect(
      hostHasRecoveryUi({
        textContent: "The app could not start",
        querySelector: () => null,
      }),
    ).toBe(true);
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

  it("stays up while the iframe is held at opacity 0", () => {
    const { doc } = makeDoc({ iframe: { opacity: "0", computedOpacity: "0" } });
    expect(hostSplashShouldHide(doc)).toBe(false);
  });

  it("treats numeric zero opacity as still loading", () => {
    const { doc } = makeDoc({
      iframe: { opacity: "0.0", computedOpacity: "0" },
    });
    expect(hostSplashShouldHide(doc)).toBe(false);
  });

  it("reveals when computed style is missing", () => {
    const { doc, iframeEl } = makeDoc({
      iframe: { opacity: "", computedOpacity: "1" },
    });
    iframeEl.ownerDocument = { defaultView: {} };
    expect(hostSplashShouldHide(doc)).toBe(true);
  });

  it("reveals when computed style cannot be read", () => {
    const { doc } = makeDoc({ iframe: { opacity: "", computedOpacity: "1" } });
    doc.defaultView.getComputedStyle = () => {
      throw new Error("style");
    };
    expect(hostSplashShouldHide(doc)).toBe(true);
  });

  it("hides when the iframe is revealed", () => {
    const { doc } = makeDoc({ iframe: { opacity: "1", computedOpacity: "1" } });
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

  it("does not hide an already hidden splash", () => {
    const { doc } = makeDoc({
      splashHidden: true,
      iframe: { opacity: "1", computedOpacity: "1" },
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

  it("hides on the first tick when the iframe is already visible", () => {
    const { doc, splash } = makeDoc({
      iframe: { opacity: "1", computedOpacity: "1" },
    });
    const queued = [];
    const stop = startHostSplashHandoff(doc, (fn) => queued.push(fn));
    expect(splash.classList.contains("hide")).toBe(true);
    expect(queued).toEqual([]);
    stop();
  });

  it("disconnects a MutationObserver when hiding", () => {
    const disconnect = jest.fn();
    const observe = jest.fn();
    global.MutationObserver = jest.fn(() => ({ observe, disconnect }));
    const { doc } = makeDoc({
      iframe: { opacity: "1", computedOpacity: "1" },
    });
    startHostSplashHandoff(doc, () => {});
    expect(observe).toHaveBeenCalled();
    expect(disconnect).toHaveBeenCalled();
    delete global.MutationObserver;
  });

  it("keeps watching until the iframe is revealed", () => {
    const { doc, splash, iframeEl } = makeDoc({
      iframe: { opacity: "0", computedOpacity: "0" },
    });
    const queued = [];
    startHostSplashHandoff(doc, (fn) => queued.push(fn));
    expect(splash.classList.contains("hide")).toBe(false);
    expect(queued).toHaveLength(1);
    iframeEl.style.opacity = "1";
    doc.defaultView.getComputedStyle = () => ({ opacity: "1" });
    queued[0]();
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
});
