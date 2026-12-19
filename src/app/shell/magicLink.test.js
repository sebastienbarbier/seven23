import { sendMagicLink } from "./magicLink";
import { WEB_PKCE_FLOW_PARAM, takeWebPkceFlow } from "./webPkce";

function memoryStorage() {
  const data = new Map();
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

function storagePair() {
  return { localStorage: memoryStorage(), sessionStorage: memoryStorage() };
}

test("a magic link stores PKCE on the host and sends only the challenge", async () => {
  const storage = storagePair();
  let body = null;
  await sendMagicLink({
    identityUrl: "https://id.example.com",
    companyId: 8,
    email: "ada@example.com",
    origin: "https://app.seven23.io",
    timeZone: "Europe/Paris",
    deviceId: "device-1",
    language: "en",
    storage,
    fetchImpl: (_url, options) => {
      body = JSON.parse(options.body);
      return Promise.resolve({ ok: true, status: 200 });
    },
  });
  expect(body.company_id).toBe(8);
  expect(body.email).toBe("ada@example.com");
  expect(body.code_challenge_method).toBe("S256");
  expect(body.code_challenge).toMatch(/^[A-Za-z0-9_-]+$/);
  expect(
    body.redirect_to.startsWith("https://app.seven23.io/login/callback?")
  ).toBe(true);
  const flowId = new URL(body.redirect_to).searchParams.get(
    WEB_PKCE_FLOW_PARAM
  );
  expect(flowId).toMatch(/^m[0-9a-f]{32}$/);
  expect(body.redirect_to.includes(body.code_challenge)).toBe(false);
  const stored = takeWebPkceFlow(flowId, storage);
  expect(stored.verifier).toBeTruthy();
  expect(stored.redirectTo).toBe(body.redirect_to);
  expect(takeWebPkceFlow(flowId, storage)).toBeNull();
});

test("a refused magic link removes the verifier and explains the error", async () => {
  const storage = storagePair();
  await expect(
    sendMagicLink({
      identityUrl: "https://id.example.com",
      companyId: 3,
      email: "ada@example.com",
      origin: "https://app.seven23.io",
      timeZone: "",
      deviceId: "",
      language: "not a language",
      storage,
      fetchImpl: () =>
        Promise.resolve({
          ok: false,
          status: 403,
          json: () =>
            Promise.resolve({
              error_code: "magic_link_disabled",
              error: "disabled",
            }),
        }),
    })
  ).rejects.toMatchObject({ code: "magic_link_disabled" });
  expect(storage.localStorage.length).toBe(0);
});

test("magic link rejects a missing company, a bad email, and a blocked identity URL", async () => {
  const base = {
    identityUrl: "https://id.example.com",
    companyId: 1,
    email: "ada@example.com",
    origin: "https://app.seven23.io",
    storage: storagePair(),
    fetchImpl: () => Promise.reject(new Error("should not run")),
  };
  await expect(
    sendMagicLink({ ...base, companyId: null })
  ).rejects.toMatchObject({
    code: "company_required",
  });
  await expect(sendMagicLink({ ...base, email: "nope" })).rejects.toMatchObject(
    {
      code: "invalid_email",
    }
  );
  await expect(
    sendMagicLink({ ...base, identityUrl: "javascript:alert(1)" })
  ).rejects.toMatchObject({ code: "identity_url" });
  await expect(
    sendMagicLink({ ...base, origin: "http://evil.example" })
  ).rejects.toMatchObject({ code: "redirect_not_allowed" });
});

test("a rate limit without a JSON body is explained", async () => {
  await expect(
    sendMagicLink({
      identityUrl: "https://id.example.com",
      companyId: 8,
      email: "ada@example.com",
      origin: "https://app.seven23.io",
      timeZone: "",
      deviceId: "",
      language: "",
      storage: storagePair(),
      fetchImpl: () =>
        Promise.resolve({
          ok: false,
          status: 429,
          json: () => Promise.reject(new Error("not json")),
        }),
    })
  ).rejects.toMatchObject({ code: "rate_limited" });
});

test("a detail string is kept when the server omits an error code", async () => {
  await expect(
    sendMagicLink({
      identityUrl: "https://id.example.com",
      companyId: 8,
      email: "ada@example.com",
      origin: "https://app.seven23.io",
      timeZone: "",
      deviceId: "",
      language: "",
      storage: storagePair(),
      fetchImpl: () =>
        Promise.resolve({
          ok: false,
          status: 400,
          json: () =>
            Promise.resolve({ detail: "Mailbox refused the message." }),
        }),
    })
  ).rejects.toThrow(/Mailbox refused/);
});

test("a network failure while sending the link clears the verifier", async () => {
  const storage = storagePair();
  await expect(
    sendMagicLink({
      identityUrl: "https://id.example.com",
      companyId: 8,
      email: "ada@example.com",
      origin: "http://localhost:4173",
      timeZone: "",
      deviceId: "",
      language: "",
      storage,
      fetchImpl: () => Promise.reject(new Error("offline")),
    })
  ).rejects.toMatchObject({ code: "network" });
  expect(storage.localStorage.length).toBe(0);
});
