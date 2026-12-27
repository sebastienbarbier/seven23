import {
  createSessionKeeper,
  pauseUntilOnline,
  seedShellSession,
  SHELL_PROFILE_KEY,
  SHELL_REFRESH_KEY,
} from "./keepSignedIn";

const ID = "https://id.example.com";
const TOKEN_URL = `${ID}/api/v1/token?grant_type=refresh_token`;

function token(name, user = 7) {
  return `${name}.${btoa(JSON.stringify({ user_id: user }))}.x`;
}

function memory(values = {}) {
  const data = new Map(Object.entries(values));
  return {
    getItem: (key) => (data.has(key) ? data.get(key) : null),
    setItem: (key, value) => data.set(key, String(value)),
    removeItem: (key) => data.delete(key),
  };
}

function answer(status, body = {}) {
  const response = {
    status,
    ok: status < 400,
    json: () => Promise.resolve(body),
  };
  response.clone = () => response;
  return response;
}

function saved(refresh = null) {
  let value = refresh;
  return {
    read: async () => value,
    write: async (next) => {
      value = next;
    },
    replace: async (expected, next) => {
      if (value === expected) {
        value = next;
      }
    },
  };
}

function post(refresh) {
  return { method: "POST", body: JSON.stringify({ refresh_token: refresh }) };
}

function keeper(options) {
  return createSessionKeeper({
    identityUrl: ID,
    pause: () => Promise.resolve(),
    ...options,
  });
}

const sentToken = (send, call = 0) =>
  JSON.parse(send.mock.calls[call][1].body).refresh_token;

beforeAll(() => {
  if (!global.Response) {
    global.Response = class {
      constructor(body, init) {
        this.status = init.status;
        this.ok = init.status < 400;
      }
    };
  }
  if (!AbortSignal.timeout) {
    AbortSignal.timeout = () => undefined;
  }
});

describe("seedShellSession", () => {
  it("hands the saved token to a new tab", async () => {
    const local = memory();
    const session = memory();
    const store = saved(token("a"));
    expect(await seedShellSession({ store, local, session })).toBe(true);
    expect(session.getItem(SHELL_REFRESH_KEY)).toBe(token("a"));
    expect(local.getItem(SHELL_PROFILE_KEY)).toBeTruthy();
  });

  it("does nothing without a token or with blocked storage", async () => {
    const local = memory();
    const session = {
      setItem: () => {
        throw new Error("blocked");
      },
    };
    expect(await seedShellSession({ store: saved(), local, session })).toBe(
      false
    );
    const store = saved(token("a"));
    expect(await seedShellSession({ store, local, session })).toBe(false);
  });
});

describe("createSessionKeeper", () => {
  it("saves the token after sign-in and after each refresh", async () => {
    const store = saved();
    const send = jest
      .fn()
      .mockResolvedValueOnce(answer(200, { refresh_token: token("a") }))
      .mockResolvedValueOnce(answer(200, { refresh_token: token("b") }));
    const { fetch } = keeper({ store, send });
    await fetch(`${ID}/api/v1/oauth/session`, { method: "POST", body: "{}" });
    expect(await store.read()).toBe(token("a"));
    await fetch(TOKEN_URL, post(token("a")));
    expect(await store.read()).toBe(token("b"));
  });

  it("sends the latest token when another tab renewed it", async () => {
    const send = jest
      .fn()
      .mockResolvedValue(answer(200, { refresh_token: token("c") }));
    const locks = { request: jest.fn((name, task) => task()) };
    const store = saved(token("b"));
    await keeper({ store, send, locks }).fetch(TOKEN_URL, post(token("a")));
    expect(sentToken(send)).toBe(token("b"));
    expect(locks.request).toHaveBeenCalledTimes(1);
  });

  it("does not mix two users", async () => {
    const send = jest
      .fn()
      .mockResolvedValue(answer(200, { refresh_token: token("c", 7) }));
    const store = saved(token("b", 9));
    await keeper({ store, send }).fetch(TOKEN_URL, post(token("a", 7)));
    expect(sentToken(send)).toBe(token("a", 7));
    expect(await store.read()).toBe(token("b", 9));
  });

  it("forgets a token the server refuses", async () => {
    const send = jest.fn().mockResolvedValue(answer(401));
    const store = saved(token("a"));
    const response = await keeper({ store, send, seeded: true }).fetch(
      TOKEN_URL,
      post(token("a"))
    );
    expect(response.status).toBe(401);
    expect(await store.read()).toBeNull();
  });

  it("waits at startup while the server cannot answer", async () => {
    const send = jest
      .fn()
      .mockRejectedValueOnce(new TypeError("offline"))
      .mockResolvedValueOnce(answer(503))
      .mockResolvedValueOnce(answer(200, { refresh_token: token("b") }));
    const store = saved(token("a"));
    const response = await keeper({ store, send, seeded: true }).fetch(
      TOKEN_URL,
      post(token("a"))
    );
    expect(response.status).toBe(200);
    expect(await store.read()).toBe(token("b"));
  });

  it("reports a later failure and keeps the token", async () => {
    const send = jest.fn().mockRejectedValue(new TypeError("offline"));
    const store = saved(token("a"));
    await expect(
      keeper({ store, send }).fetch(TOKEN_URL, post(token("a")))
    ).rejects.toThrow("offline");
    expect(await store.read()).toBe(token("a"));
  });

  it("revokes the latest token on sign-out", async () => {
    const send = jest.fn().mockResolvedValue(answer(200));
    const store = saved(token("b"));
    const { fetch, forget } = keeper({ store, send });
    forget();
    await fetch(`${ID}/api/v1/logout`, post(token("a")));
    expect(sentToken(send)).toBe(token("b"));
    expect(await store.read()).toBeNull();
    expect((await fetch(TOKEN_URL, post(token("a")))).status).toBe(401);
    expect(send).toHaveBeenCalledTimes(1);
  });

  it("does not bring a session back after a sign-out", async () => {
    const store = saved(token("a"));
    let kept = null;
    const send = jest.fn(async () => {
      await kept.forget();
      return answer(200, { refresh_token: token("b") });
    });
    kept = keeper({ store, send });
    await kept.fetch(TOKEN_URL, post(token("a")));
    expect(await store.read()).toBeNull();
  });

  it("forgets the session of a deleted account only", async () => {
    const send = jest
      .fn()
      .mockResolvedValueOnce(answer(400))
      .mockResolvedValueOnce(answer(204));
    const store = saved(token("a"));
    const { fetch } = keeper({ store, send });
    await fetch(`${ID}/api/v1/user`, { method: "DELETE" });
    expect(await store.read()).toBe(token("a"));
    await fetch(`${ID}/api/v1/user`, { method: "DELETE" });
    expect(await store.read()).toBeNull();
  });

  it("leaves other requests alone", async () => {
    const send = jest.fn().mockResolvedValue(answer(200));
    const { fetch } = keeper({ store: saved(), send });
    await fetch("https://other.example.com/api/v1/token", { method: "POST" });
    await fetch({ url: `${ID}/api/v1/settings` });
    expect(send.mock.calls[0]).toEqual([
      "https://other.example.com/api/v1/token",
      { method: "POST" },
    ]);
    expect(send).toHaveBeenCalledTimes(2);
  });
});

describe("unreadable data", () => {
  it("still refreshes with a token it cannot read", async () => {
    const send = jest.fn().mockResolvedValue({
      ...answer(200),
      clone: () => ({ json: () => Promise.reject(new Error("html")) }),
    });
    const store = saved("damaged");
    await keeper({ store, send }).fetch(TOKEN_URL, post("damaged"));
    expect(await store.read()).toBe("damaged");
  });

  it("passes a request without a readable body on", async () => {
    const send = jest.fn().mockResolvedValue(answer(400));
    const { fetch } = keeper({ store: saved(), send });
    const init = { method: "POST", body: "{" };
    expect((await fetch(TOKEN_URL, init)).status).toBe(400);
  });
});

describe("pauseUntilOnline", () => {
  it("stops waiting when the network is back", async () => {
    const target = new EventTarget();
    const waiting = pauseUntilOnline(60000, target);
    target.dispatchEvent(new Event("online"));
    await expect(waiting).resolves.toBeUndefined();
  });
});
