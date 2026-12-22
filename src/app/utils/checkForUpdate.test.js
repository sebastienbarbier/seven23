import { SERVICE_WORKER_URL, checkForUpdate } from "./checkForUpdate";

function containerWith(registration) {
  return { getRegistration: jest.fn(() => Promise.resolve(registration)) };
}

function installingWorker() {
  const listeners = [];
  return {
    state: "installing",
    addEventListener: (type, listener) => listeners.push(listener),
    moveTo(state) {
      this.state = state;
      listeners.forEach((listener) => listener());
    },
  };
}

test("reports unavailable without a service worker", async () => {
  expect(await checkForUpdate(undefined)).toBe("unavailable");
  expect(await checkForUpdate(containerWith(undefined))).toBe("unavailable");
});

test("reports current when the server has nothing newer", async () => {
  const update = jest.fn(() => Promise.resolve());
  const container = containerWith({ update });
  expect(await checkForUpdate(container)).toBe("current");
  expect(update).toHaveBeenCalled();
  expect(container.getRegistration).toHaveBeenCalledWith(SERVICE_WORKER_URL);
});

test("reports ready when a version is already waiting", async () => {
  const registration = { update: () => Promise.resolve(), waiting: {} };
  expect(await checkForUpdate(containerWith(registration))).toBe("ready");
});

test("waits for the new version to install", async () => {
  const worker = installingWorker();
  const registration = {
    update: () => {
      registration.installing = worker;
      setTimeout(() => worker.moveTo("installed"), 0);
      return Promise.resolve();
    },
  };
  expect(await checkForUpdate(containerWith(registration))).toBe("ready");
});

test("reports an error when the check or the install fails", async () => {
  const offline = { update: () => Promise.reject(new Error("offline")) };
  expect(await checkForUpdate(containerWith(offline))).toBe("error");

  const worker = installingWorker();
  const broken = { update: () => Promise.resolve(), installing: worker };
  const result = checkForUpdate(containerWith(broken));
  setTimeout(() => worker.moveTo("redundant"), 0);
  expect(await result).toBe("error");
});
