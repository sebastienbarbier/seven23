import {
  isOtherUser,
  needsSignIn,
  onSessionEnd,
  STATUS_DELAY,
  STATUS_TIMEOUT,
} from "./signedOut";
import { SESSION_STATUS_REQUEST, SESSION_STATUS_RESULT } from "./loginProtocol";

const mockListeners = {};
const mockSent = [];

jest.mock("@shellui/sdk", () => ({
  shellui: {
    addMessageListener: (type, listener) => {
      mockListeners[type] = listener;
      return () => delete mockListeners[type];
    },
    sendMessageToParent: (message) => mockSent.push(message),
  },
}));
jest.mock("./session", () => ({ ensureShell: () => Promise.resolve(true) }));

const remote = [{ id: 1 }];

describe("needsSignIn", () => {
  const state = (user, account, accounts = { remote, local: [] }) => ({
    user,
    account,
    accounts,
  });

  it("asks only when synced accounts are open without a session", () => {
    expect(needsSignIn(state({ signedOut: true }, { id: 1 }))).toBe(true);
    expect(needsSignIn(state({ signedOut: true }, null))).toBe(true);
    expect(needsSignIn(state({ signedOut: false }, { id: 1 }))).toBe(false);
  });

  it("leaves accounts kept on the device alone", () => {
    expect(needsSignIn(state({ signedOut: true }, { isLocal: true }))).toBe(
      false
    );
    const accounts = { remote: [], local: [{ id: "a" }] };
    expect(needsSignIn(state({ signedOut: true }, null, accounts))).toBe(false);
  });

  it("always stops when the data belongs to somebody else", () => {
    expect(needsSignIn(state({ otherUser: "b@c.d" }, { isLocal: true }))).toBe(
      true
    );
  });
});

describe("isOtherUser", () => {
  it("compares the owner of the synced accounts", () => {
    expect(isOtherUser(7, "7", remote)).toBe(false);
    expect(isOtherUser("7", "9", remote)).toBe(true);
    expect(isOtherUser("7", "9", [])).toBe(false);
    expect(isOtherUser(null, "9", remote)).toBe(false);
  });
});

describe("onSessionEnd", () => {
  let onEnd;
  let stop;
  const shellSends = (settings) =>
    mockListeners.SHELLUI_SETTINGS({ payload: { settings } });
  const hostAnswers = async (saved) => {
    const request = mockSent.find((m) => m.type === SESSION_STATUS_REQUEST);
    mockListeners[SESSION_STATUS_RESULT]({
      payload: { id: request.payload.id, saved },
    });
    await jest.advanceTimersByTimeAsync(0);
  };

  beforeEach(async () => {
    jest.useFakeTimers();
    mockSent.length = 0;
    onEnd = jest.fn();
    stop = onSessionEnd(onEnd);
    await jest.advanceTimersByTimeAsync(0);
  });

  afterEach(() => {
    stop();
    jest.useRealTimers();
  });

  it("reports the end once the host has no session", async () => {
    shellSends({ accessToken: null });
    await jest.advanceTimersByTimeAsync(STATUS_DELAY);
    await hostAnswers(false);
    expect(onEnd).toHaveBeenCalledTimes(1);
  });

  it("stays quiet offline, when the host still holds a session", async () => {
    shellSends({ accessToken: null });
    await jest.advanceTimersByTimeAsync(STATUS_DELAY);
    await hostAnswers(true);
    expect(onEnd).not.toHaveBeenCalled();
  });

  it("stays quiet when a token arrives meanwhile", async () => {
    shellSends({ accessToken: null });
    await jest.advanceTimersByTimeAsync(STATUS_DELAY);
    shellSends({ accessToken: "a" });
    await hostAnswers(false);
    expect(onEnd).not.toHaveBeenCalled();
  });

  it("stays quiet when the host does not answer", async () => {
    shellSends({ accessToken: null });
    await jest.advanceTimersByTimeAsync(STATUS_DELAY + STATUS_TIMEOUT);
    expect(onEnd).not.toHaveBeenCalled();
  });
});
