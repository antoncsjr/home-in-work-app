// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');
const globals = require('globals');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*'],
  },
  {
    // Nos testes (npm test), o Jest já deixa prontos describe, it, expect, jest...
    files: ['src/__tests__/**/*.js'],
    languageOptions: { globals: globals.jest },
  },
]);
