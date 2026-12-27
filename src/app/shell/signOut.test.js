import { CLEAR_TIMEOUT, HOST_ROUTE_DELAY, signOutInOrder } from "./signOut";

function recorder(overrides = {}) {
  const calls = [];
  const step = (name) => () => {
    calls.push(name);
    return Promise.resolve();
  };
  const steps = {};
  ["clear", "commit", "save", "goHome", "leave"].forEach((name) => {
    steps[name] = step(name);
  });
  return { calls, steps: Object.assign(steps, overrides) };
}

describe("signOutInOrder", () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it("leaves only once data is cleared, saved and the app is home", async () => {
    const { calls, steps } = recorder();
    const done = signOutInOrder(steps);
    await jest.advanceTimersByTimeAsync(HOST_ROUTE_DELAY - 1);
    expect(calls).toEqual(["clear", "commit", "goHome", "save"]);
    await jest.advanceTimersByTimeAsync(1);
    await done;
    expect(calls).toEqual(["clear", "commit", "goHome", "save", "leave"]);
  });

  it("still signs out when clearing fails", async () => {
    const { calls, steps } = recorder({
      clear: () => Promise.reject(new Error("worker")),
    });
    const done = signOutInOrder(steps);
    await jest.advanceTimersByTimeAsync(HOST_ROUTE_DELAY);
    await done;
    expect(calls).toEqual(["commit", "goHome", "save", "leave"]);
  });

  it("still signs out when clearing never ends", async () => {
    const { calls, steps } = recorder({ clear: () => new Promise(() => {}) });
    const done = signOutInOrder(steps);
    await jest.advanceTimersByTimeAsync(CLEAR_TIMEOUT + HOST_ROUTE_DELAY);
    await done;
    expect(calls).toEqual(["commit", "goHome", "save", "leave"]);
  });

  it("still signs out when saving fails", async () => {
    const { calls, steps } = recorder({
      save: () => Promise.reject(new Error("quota")),
    });
    const done = signOutInOrder(steps);
    await jest.advanceTimersByTimeAsync(HOST_ROUTE_DELAY);
    await done;
    expect(calls).toEqual(["clear", "commit", "goHome", "leave"]);
  });
});
