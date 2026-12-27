// Runs against the production host at /. The dev server serves the app alone.

const INIT_BODY = {
  name: "Seven23.io",
  allow_account_creation: true,
  terms_and_conditions: "<p>Server terms for Cypress.</p>",
  terms_and_conditions_date: "2026-01-15",
  shellui: {
    identity_url: "https://id.example.test",
    company_id: 8,
    admin_url: "https://admin.example.test",
  },
};

const SETTINGS_BODY = {
  methods: ["magic_link", "oauth"],
  enable_magic_link: true,
  enable_oauth: true,
  oauthProviders: ["github", "google", "apple", "microsoft"],
};

function clearStorage(win) {
  win.localStorage.clear();
  win.sessionStorage.clear();
}

function appFrame() {
  return cy.get("iframe", { timeout: 20000 }).should(($iframe) => {
    const body = $iframe[0].contentDocument && $iframe[0].contentDocument.body;
    expect(body, "hosted Seven23 frame").to.exist;
    expect(body.innerText.length).to.be.greaterThan(0);
  });
}

function frameBody($iframe) {
  return $iframe[0].contentDocument.body.textContent;
}

// A DOM click stays inside the iframe. Cypress .click() follows the link in the host.
function clickInApp(label) {
  return appFrame()
    .should(($iframe) => {
      const doc = $iframe[0].contentDocument;
      const found = Array.from(doc.querySelectorAll("a,button")).some((node) =>
        node.textContent.includes(label)
      );
      expect(found, label).to.equal(true);
    })
    .then(($iframe) => {
      const doc = $iframe[0].contentDocument;
      const target = Array.from(doc.querySelectorAll("a,button")).find((node) =>
        node.textContent.includes(label)
      );
      target.click();
    });
}

// The shell copies #/sign-in onto /sign-in. Cypress does not always deliver that
// postMessage, so the host may stay on /. It must not become the shell /login page.
function expectHostKeptTheApp() {
  cy.location("pathname").should("match", /^\/(sign-in|server)?$/);
  cy.contains("Send magic link").should("not.exist");
  cy.contains("Social login").should("not.exist");
  cy.contains(
    "Continue with your identity provider or request a secure sign-in link by email."
  ).should("not.exist");
}

describe("Hosted sign-in", () => {
  beforeEach(() => {
    // Cypress controls the first page its proxy serves. A worker installed by
    // the previous test answers for the host page, and Cypress then takes the
    // app frame for the page under test.
    ["/sw.js*", "/app/service-worker.js"].forEach((url) => {
      cy.intercept("GET", url, { statusCode: 404, body: "" });
    });
    cy.intercept("GET", "**/api/init*", {
      statusCode: 200,
      body: INIT_BODY,
    });
    cy.intercept("GET", "**/api/v1/settings*", {
      statusCode: 200,
      body: SETTINGS_BODY,
    });
  });

  it("keeps I have an account on the Seven23 sign-in screen", () => {
    cy.visit("/", { onBeforeLoad: clearStorage });
    clickInApp("I have an account");

    appFrame().should(($iframe) => {
      const doc = $iframe[0].contentDocument;
      const text = frameBody($iframe);
      expect($iframe[0].contentWindow.location.hash).to.eq("#/sign-in");
      expect(text).to.include("Email me a sign-in link");
      expect(text).to.include("Change server");
      expect(text).not.to.include(
        "Open Seven23 from the app host to sign in."
      );
      const submit = doc.querySelector("[data-cy=cy_login_submit]");
      expect(submit, "email button").to.exist;
      expect(submit.disabled, "email button enabled in the host").to.equal(
        false
      );
      expect(text).to.include("Continue with GitHub");
      expect(doc.querySelector("[data-cy=cy_legal_terms]")).to.exist;
      expect(doc.querySelector("[data-cy=cy_legal_legal]")).to.exist;
    });
    expectHostKeptTheApp();
    clickInApp("Privacy Policy");
    appFrame().should(($iframe) => {
      expect(frameBody($iframe)).to.include("Privacy Policy on seven23.io");
    });
    clickInApp("Close");
    appFrame().should(($iframe) => {
      expect(frameBody($iframe)).not.to.include("Privacy Policy on seven23.io");
    });
  });

  it("returns to Seven23 sign-in from change server", () => {
    cy.visit("/", { onBeforeLoad: clearStorage });
    clickInApp("I have an account");
    appFrame().should(($iframe) => {
      expect($iframe[0].contentWindow.location.hash).to.eq("#/sign-in");
      expect(frameBody($iframe)).to.include("Email me a sign-in link");
    });
    clickInApp("Change server");
    appFrame().should(($iframe) => {
      expect($iframe[0].contentWindow.location.hash).to.eq("#/server");
      expect(frameBody($iframe)).to.include("Add a new server");
    });
    expectHostKeptTheApp();
    clickInApp("Cancel");
    appFrame().should(($iframe) => {
      expect($iframe[0].contentWindow.location.hash).to.eq("#/sign-in");
      expect(frameBody($iframe)).to.include("Email me a sign-in link");
    });
    expectHostKeptTheApp();
  });

  it("opens /sign-in inside the hosted app", () => {
    // GitHub Pages serves the host document from 404.html for this path.
    cy.visit("/sign-in", {
      failOnStatusCode: false,
      onBeforeLoad: clearStorage,
    });
    cy.location("pathname").should("eq", "/sign-in");
    appFrame().should(($iframe) => {
      const text = frameBody($iframe);
      expect($iframe[0].contentWindow.location.hash).to.eq("#/sign-in");
      expect(text).to.include("Email me a sign-in link");
      expect(text).to.include("Connect to Seven23.io");
      expect(text).not.to.include(
        "Open Seven23 from the app host to sign in."
      );
    });
    cy.contains("Send magic link").should("not.exist");
  });

  it("sends a document load of /login back into the app", () => {
    cy.visit("/login", {
      failOnStatusCode: false,
      onBeforeLoad: clearStorage,
    });
    cy.location("pathname").should("eq", "/");
    cy.contains("Send magic link").should("not.exist");
    cy.contains("Social login").should("not.exist");
    appFrame().should(($iframe) => {
      expect(frameBody($iframe)).to.include("I have an account");
    });
  });
});
