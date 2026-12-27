describe("Sign in screen", () => {
  beforeEach(() => {
    cy.intercept("GET", "**/api/v1/settings*", {
      statusCode: 200,
      body: {
        methods: ["magic_link", "oauth"],
        enable_magic_link: true,
        enable_oauth: true,
        oauthProviders: ["github", "google", "apple", "microsoft"],
      },
    });
    cy.intercept("GET", "**/api/init*", {
      statusCode: 200,
      body: {
        name: "Seven23.io",
        allow_account_creation: true,
        terms_and_conditions:
          "<p>Server terms for Cypress.</p><script>alert(1)</script>",
        terms_and_conditions_date: "2026-01-15",
        shellui: {
          identity_url: "https://id.example.test",
          company_id: 8,
          admin_url: "https://admin.example.test",
        },
      },
    });
  });

  it("shows email sign-in, provider buttons, and legal documents", () => {
    cy.visit("/app/index.html#/sign-in");
    cy.contains("Email me a sign-in link").should("be.visible");
    cy.get("#cy_login_email").should("be.visible");
    cy.get("[data-cy=cy_login_submit]").should("be.disabled");
    cy.contains("Open Seven23 from the app host to sign in.").should("be.visible");
    cy.contains("Continue with GitHub").should("be.visible");
    cy.contains("Continue with Apple").should("be.visible");
    cy.contains("Continue with Microsoft").should("be.visible");
    cy.contains("Continue with Google").should("be.visible");
    cy.get("[data-cy=cy_legal_privacy]").click();
    cy.contains("Privacy Policy on seven23.io").should("be.visible");
    cy.contains("Close").click();
    cy.get("[data-cy=cy_legal_terms]").click();
    cy.contains("Server terms for Cypress.").should("be.visible");
    cy.contains("alert(1)").should("not.exist");
    cy.contains("Close").click();
    cy.get("[data-cy=cy_legal_legal]").click();
    cy.contains("Legal notice on seven23.io").should("be.visible");
    cy.contains("Close").click();
    cy.contains("Change server").should("be.visible");
  });

  it("asks for a valid email before sending a link", () => {
    cy.visit("/app/index.html#/sign-in");
    cy.get("#cy_login_email").type("not-an-email");
    cy.get("[data-cy=cy_login_submit]").should("be.disabled");
    cy.get("form").submit();
    cy.contains("Enter a valid email address.").should("be.visible");
  });
});