import { hostServerUrl, publishServerUrl } from "./hostServer";
import { confirmServerLink, requestServerSwitch } from "./serverSwitch";

const HOME = "https://api.seven23.io";
const OTHER = "https://other.example.test";
let listeners;
let posted;

function hostAnswers(data, origin = "https://app.test") {
  listeners.forEach((listener) => listener({ origin, data }));
}

beforeEach(() => {
  listeners = [];
  posted = [];
  global.sessionStorage = { getItem: () => HOME + "/" };
  global.localStorage = { setItem: jest.fn() };
  global.window = {
    location: { origin: "https://app.test" },
    parent: { postMessage: (data) => posted.push(data) },
    addEventListener: (_type, listener) => listeners.push(listener),
    removeEventListener: (_type, listener) => {
      listeners = listeners.filter((item) => item !== listener);
    },
    confirm: jest.fn(() => false),
  };
  global.fetch = jest.fn(async () => ({ ok: true }));
});

afterEach(() => {
  delete global.window;
  delete global.sessionStorage;
  delete global.localStorage;
});

test("the host decides, and a refusal rejects", async () => {
  const result = requestServerSwitch(OTHER);
  await new Promise((resolve) => setTimeout(resolve));
  expect(global.fetch).toHaveBeenCalledWith(OTHER + "/api/init", {
    credentials: "omit",
  });
  expect(posted).toEqual([{ source: "seven23", type: "server", url: OTHER }]);

  const declined = {
    source: "seven23-host",
    type: "server-declined",
    url: OTHER,
  };
  hostAnswers(declined, "https://evil.test");
  expect(listeners).toHaveLength(1);
  hostAnswers(declined);
  await expect(result).rejects.toThrow("not changed");
  expect(listeners).toHaveLength(0);
});

test("the user is not asked about a server that does not work", async () => {
  await expect(requestServerSwitch("http://other.test")).rejects.toThrow(
    "https://"
  );
  global.fetch = async () => ({ ok: false });
  await expect(requestServerSwitch(OTHER)).rejects.toThrow("not a Seven23");
  global.fetch = async () => {
    throw new Error("network");
  };
  await expect(requestServerSwitch(OTHER)).rejects.toThrow("reached");
  expect(posted).toEqual([]);
});

test("a server link is confirmed once", () => {
  expect(confirmServerLink("javascript:alert(1)", HOME)).toBe(false);
  // The host page asks later.
  expect(confirmServerLink(OTHER, HOME)).toBe(true);
  expect(global.window.confirm).not.toHaveBeenCalled();

  global.window.parent = global.window;
  expect(confirmServerLink(HOME, HOME + "/")).toBe(true);
  expect(confirmServerLink(OTHER, HOME)).toBe(false);
  expect(global.window.confirm).toHaveBeenCalledTimes(1);
});

test("the host server is unknown outside the host page", () => {
  expect(hostServerUrl()).toBe(HOME);
  global.sessionStorage = {
    getItem: () => {
      throw new Error("blocked");
    },
  };
  expect(hostServerUrl()).toBe("");
  global.window.parent = global.window;
  expect(hostServerUrl()).toBe("");
});

test("only an allowed server is stored for the host", () => {
  expect(publishServerUrl("http://other.test")).toBe("");
  expect(global.localStorage.setItem).not.toHaveBeenCalled();
  expect(publishServerUrl(OTHER + "/")).toBe(OTHER);
  expect(posted).toEqual([{ source: "seven23", type: "server", url: OTHER }]);
});
