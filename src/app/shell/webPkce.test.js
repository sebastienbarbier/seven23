import { clearWebPkce, prepareWebPkce, takeWebPkceFlow } from "./webPkce";

function memoryStorage(initial) {
  const data = new Map(initial || []);
  return {
    getItem(key) {
      return data.has(key) ? data.get(key) : null;
    },
    setItem(key, value) {
      data.set(key, String(value));
    },
    removeItem(key) {
      data.delete(key);
    },
    key(index) {
      return Array.from(data.keys())[index] || null;
    },
    get length() {
      return data.size;
    },
  };
}

test("oauth verifiers stay in sessionStorage and magic links stay in localStorage", async () => {
  const storage = {
    localStorage: memoryStorage(),
    sessionStorage: memoryStorage(),
  };
  const magic = await prepareWebPkce(
    "https://app.seven23.io/login/callback",
    "magic_link",
    storage
  );
  const oauth = await prepareWebPkce(
    "https://app.seven23.io/login/callback",
    "oauth",
    storage
  );
  expect(magic.flowId.startsWith("m")).toBe(true);
  expect(oauth.flowId.startsWith("o")).toBe(true);
  expect(
    storage.localStorage.getItem("shellui.auth.pkce.magic." + magic.flowId)
  ).toBeTruthy();
  expect(
    storage.sessionStorage.getItem("shellui.auth.pkce." + oauth.flowId)
  ).toBeTruthy();
  expect(
    storage.sessionStorage.getItem("shellui.auth.pkce.magic." + magic.flowId)
  ).toBeNull();
  const taken = takeWebPkceFlow(oauth.flowId, storage);
  expect(taken.verifier.length).toBeGreaterThan(40);
  expect(takeWebPkceFlow("nope", storage)).toBeNull();
});

test("blocked, missing, and messy storage is handled", async () => {
  await expect(
    prepareWebPkce("https://app.seven23.io/login/callback", "magic_link", {
      localStorage: null,
      sessionStorage: memoryStorage(),
    })
  ).rejects.toThrow(/blocked/);
  await expect(
    prepareWebPkce("https://app.seven23.io/login/callback", "oauth", {
      localStorage: memoryStorage(),
      sessionStorage: {
        setItem() {
          throw new Error("nope");
        },
      },
    })
  ).rejects.toThrow(/blocked/);

  const flowId = "m" + "cd".repeat(16);
  const broken = {
    localStorage: memoryStorage([
      ["shellui.auth.pkce.magic." + flowId, "{"],
      [
        "shellui.auth.pkce.magic." + ("m" + "ef".repeat(16)),
        JSON.stringify({ createdAt: Date.now() }),
      ],
    ]),
    sessionStorage: memoryStorage(),
  };
  expect(takeWebPkceFlow(flowId, broken)).toBeNull();
  expect(takeWebPkceFlow("m" + "ef".repeat(16), broken)).toBeNull();
});

test("missing page storage and missing SHA-256 fail closed", async () => {
  expect(takeWebPkceFlow("m" + "ab".repeat(16))).toBeNull();
  expect(
    takeWebPkceFlow("m" + "ab".repeat(16), {
      localStorage: null,
      sessionStorage: memoryStorage(),
    })
  ).toBeNull();
  const original = global.crypto;
  global.crypto = {
    getRandomValues: (bytes) => original.getRandomValues(bytes),
    subtle: undefined,
  };
  await expect(
    prepareWebPkce("https://app.seven23.io/login/callback", "oauth", {
      localStorage: memoryStorage(),
      sessionStorage: memoryStorage(),
    })
  ).rejects.toThrow(/SHA-256/);
  global.crypto = original;
});

test("old magic link verifiers are pruned and a fresh one is kept", async () => {
  const freshId = "m" + "11".repeat(16);
  const oldId = "m" + "22".repeat(16);
  const local = memoryStorage([
    ["unrelated", "1"],
    [
      "shellui.auth.pkce.magic." + oldId,
      JSON.stringify({
        verifier: "v".repeat(43),
        createdAt: Date.now() - 60 * 60 * 1000,
        redirectTo: "https://app.seven23.io/login/callback",
      }),
    ],
    ["shellui.auth.pkce.magic.garbage", "not-json"],
    [
      "shellui.auth.pkce.magic." + freshId,
      JSON.stringify({
        verifier: "k".repeat(43),
        createdAt: Date.now(),
        redirectTo: "https://app.seven23.io/login/callback?kept=1",
      }),
    ],
  ]);
  const prepared = await prepareWebPkce(
    "https://app.seven23.io/login/callback",
    "magic_link",
    {
      localStorage: local,
      sessionStorage: memoryStorage(),
    }
  );
  expect(local.getItem("shellui.auth.pkce.magic." + oldId)).toBeNull();
  expect(local.getItem("shellui.auth.pkce.magic.garbage")).toBeNull();
  expect(local.getItem("unrelated")).toBe("1");
  expect(local.getItem("shellui.auth.pkce.magic." + freshId)).toBeTruthy();
  clearWebPkce(prepared.flowId, {
    localStorage: local,
    sessionStorage: memoryStorage(),
  });
  expect(
    local.getItem("shellui.auth.pkce.magic." + prepared.flowId)
  ).toBeNull();

  const hostile = {
    get length() {
      return 2;
    },
    key() {
      throw new Error("cannot list");
    },
    getItem() {
      return null;
    },
    setItem() {},
    removeItem() {},
  };
  const saved = await prepareWebPkce(
    "https://app.seven23.io/login/callback",
    "magic_link",
    { localStorage: hostile, sessionStorage: memoryStorage() }
  );
  expect(saved.flowId.startsWith("m")).toBe(true);

  const noKey = {
    length: 0,
    getItem() {
      return null;
    },
    setItem() {},
    removeItem() {},
  };
  const skipped = await prepareWebPkce(
    "https://app.seven23.io/login/callback",
    "magic_link",
    { localStorage: noKey, sessionStorage: memoryStorage() }
  );
  expect(skipped.flowId.startsWith("m")).toBe(true);
});

test("an expired magic link verifier is ignored", () => {
  const flowId = "m" + "ab".repeat(16);
  const storage = {
    localStorage: memoryStorage([
      [
        "shellui.auth.pkce.magic." + flowId,
        JSON.stringify({
          verifier: "a".repeat(43),
          createdAt: Date.now() - 16 * 60 * 1000,
          redirectTo: "https://app.seven23.io/login/callback",
        }),
      ],
    ]),
    sessionStorage: memoryStorage(),
  };
  expect(takeWebPkceFlow(flowId, storage)).toBeNull();
  expect(
    storage.localStorage.getItem("shellui.auth.pkce.magic." + flowId)
  ).toBeNull();
});
