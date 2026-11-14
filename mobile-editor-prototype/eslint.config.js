// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    // Tests run under Bun and import its built-in modules.
    ignores: ['dist/*', '**/*.test.ts'],
  },
]);
