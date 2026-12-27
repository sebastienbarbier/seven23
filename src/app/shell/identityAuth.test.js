import {
  describeProvider,
  fetchAuthSettings,
  isValidEmail,
  loginErrorMessage,
  normalizeAuthSettings,
  signInIntro,
} from "./identityAuth";

test("email addresses are checked without accepting spaces or huge values", () => {
  expect(isValidEmail("ada@example.com")).toBe(true);
  expect(isValidEmail("  ada@example.com  ")).toBe(true);
  expect(isValidEmail("ada")).toBe(false);
  expect(isValidEmail("ada@example")).toBe(false);
  expect(isValidEmail("a da@example.com")).toBe(false);
  expect(isValidEmail("")).toBe(false);
  expect(isValidEmail("a".repeat(250) + "@b.co")).toBe(false);
});

test("a magic-link-only company does not invent OAuth buttons", () => {
  expect(
    normalizeAuthSettings({
      methods: ["magic_link"],
      oauthProviders: [],
      enable_oauth: false,
      enable_magic_link: true,
    })
  ).toEqual({
    methods: ["magic_link"],
    magicLink: true,
    oauth: false,
    providers: [],
  });
});

test("enabled providers are kept and ordered, including aliases", () => {
  const settings = normalizeAuthSettings({
    methods: ["oauth", "magic_link"],
    oauthProviders: ["google", "github", "custom_idp"],
    external: { azure: true, email: true, ethereum: true },
    oauthClients: [{ provider: "apple", label: "Apple Work" }],
  });
  expect(settings.magicLink).toBe(true);
  expect(settings.oauth).toBe(true);
  expect(settings.providers.map((provider) => provider.id)).toEqual([
    "github",
    "apple",
    "azure",
    "google",
    "custom_idp",
  ]);
  expect(
    settings.providers.find((provider) => provider.id === "apple").label
  ).toBe("Apple Work");
  expect(
    settings.providers.find((provider) => provider.id === "azure").icon
  ).toBe("microsoft");
  expect(
    settings.providers.find((provider) => provider.id === "custom_idp").icon
  ).toBe("generic");
});

test("settings ignore duplicates, web3, and disabled providers", () => {
  const settings = normalizeAuthSettings({
    enable_oauth: true,
    enable_magic_link: false,
    external: { github: false, phone: true, email: true },
    oauthProviders: [
      "github",
      "github",
      "phone",
      "solana",
      "zeta_idp",
      "alpha_idp",
    ],
    oauthClients: [null, { provider: "" }, { provider: "apple" }],
    oauth_provider: "custom_b",
  });
  expect(settings.oauth).toBe(true);
  expect(settings.magicLink).toBe(true);
  expect(settings.providers.map((provider) => provider.id)).toEqual([
    "github",
    "apple",
    "alpha_idp",
    "custom_b",
    "zeta_idp",
  ]);
  expect(loginErrorMessage(null, null)).toBe(
    "Sign-in could not continue. Try again."
  );
});

test("an empty or unexpected settings payload has no methods", () => {
  expect(normalizeAuthSettings(null)).toEqual({
    methods: [],
    magicLink: false,
    oauth: false,
    providers: [],
  });
  expect(normalizeAuthSettings([]).providers).toEqual([]);
});

test("provider labels fall back to a readable name", () => {
  expect(describeProvider("github").label).toBe("GitHub");
  expect(describeProvider("okta_saml").label).toBe("Okta Saml");
});

test("known sign-in errors use Seven23 copy and hide markup", () => {
  expect(loginErrorMessage("magic_link_disabled", "<b>nope</b>")).toBe(
    "Email sign-in is turned off for this server."
  );
  expect(loginErrorMessage("pkce_verification_failed")).toMatch(
    /same browser|new one/
  );
  expect(loginErrorMessage("", "This link has expired.")).toMatch(/expired/);
  expect(loginErrorMessage("", "<script>alert(1)</script>Try later")).toBe(
    "alert(1) Try later"
  );
  expect(loginErrorMessage("", "")).toBe(
    "Sign-in could not continue. Try again."
  );
});

test("settings are loaded from the identity URL for the company", async () => {
  const calls = [];
  const settings = await fetchAuthSettings({
    identityUrl: "https://id.example.com/",
    companyId: "8",
    fetchImpl: (url) => {
      calls.push(url);
      return Promise.resolve({
        ok: true,
        json: () =>
          Promise.resolve({
            methods: ["magic_link", "oauth"],
            oauthProviders: ["github"],
          }),
      });
    },
  });
  expect(calls[0]).toBe("https://id.example.com/api/v1/settings?company_id=8");
  expect(settings.providers.map((provider) => provider.id)).toEqual(["github"]);
  await expect(
    fetchAuthSettings({
      identityUrl: "http://evil.example",
      companyId: 8,
      fetchImpl: () => Promise.reject(new Error("should not run")),
    })
  ).rejects.toMatchObject({ code: "identity_url" });
});

test("a failed settings request stays a sign-in error", async () => {
  await expect(
    fetchAuthSettings({
      identityUrl: "https://id.example.com",
      companyId: null,
      fetchImpl: () => Promise.resolve({ ok: false, status: 500 }),
    })
  ).rejects.toMatchObject({ code: "settings" });
  await expect(
    fetchAuthSettings({
      identityUrl: "https://id.example.com",
      fetchImpl: () => Promise.reject(new Error("offline")),
    })
  ).rejects.toMatchObject({ code: "network" });
});

test("the intro names only the methods on offer", () => {
  const providers = [describeProvider("github"), describeProvider("google")];
  expect(signInIntro({ magicLink: true, providers: [] })).toMatch(/^Enter/);
  expect(signInIntro({ magicLink: true, providers: [providers[0]] })).toBe(
    "Get a sign-in link by email, or continue with GitHub."
  );
  expect(signInIntro({ magicLink: false, providers })).toBe(
    "Continue with GitHub or Google."
  );
  expect(signInIntro({ magicLink: false, providers: [] })).toBe("");
});
