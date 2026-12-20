const { defineConfig } = require('cypress')

module.exports = defineConfig({
  host: 'http://localhost:8000',
  projectId: 'sutkxf',
  numTestsKeptInMemory: 1,
  video: true,
  defaultCommandTimeout: 15000,
  chromeWebSecurity: false,
  retries: 2,
  e2e: {
    // We've imported your old cypress plugins here.
    // You may want to clean this up later by importing these.
    setupNodeEvents(on, config) {
      return require('../plugins/index.js')(on, config)
    },
    baseUrl: "http://127.0.0.1:8080",
    specPattern: 'cypress/e2e/**/*.{js,jsx,ts,tsx}',
    // Hosted sign-in needs modifyObstructiveCode off. See cypress.hosted.config.js.
    excludeSpecPattern: ['cypress/e2e/hosted_sign_in_spec.js'],
  },
})