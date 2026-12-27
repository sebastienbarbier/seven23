const { defineConfig } = require('cypress')

module.exports = defineConfig({
  host: 'http://localhost:8000',
  projectId: 'sutkxf',
  numTestsKeptInMemory: 1,
  defaultCommandTimeout: 15000,
  e2e: {
    // We've imported your old cypress plugins here.
    // You may want to clean this up later by importing these.
    setupNodeEvents(on, config) {
      return require('./cypress/plugins/index.js')(on, config)
    },
    baseUrl: 'http://localhost:3000',
    specPattern: 'cypress/e2e/**/*.{js,jsx,ts,tsx}',
    // The webpack dev server is the app alone. The hosted spec needs the
    // production host at the site root (cypress.production.config.js).
    excludeSpecPattern: ['cypress/e2e/hosted_sign_in_spec.js'],
  },
})