const { defineConfig } = require("cypress");

// The production server is the Shellui host at /. Cypress rewrites
// window.parent to window unless modifyObstructiveCode is off, and then the
// app cannot tell that it is inside the host.
module.exports = defineConfig({
  video: true,
  defaultCommandTimeout: 15000,
  chromeWebSecurity: false,
  retries: 2,
  e2e: {
    setupNodeEvents(on, config) {
      return require("../plugins/index.js")(on, config);
    },
    baseUrl: "http://127.0.0.1:8080",
    specPattern: "cypress/e2e/hosted_sign_in_spec.js",
    modifyObstructiveCode: false,
  },
});
