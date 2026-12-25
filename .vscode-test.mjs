import { defineConfig } from "@vscode/test-cli";

export default defineConfig({
  files: "dist/test/**/*.test.js",
  extensionDevelopmentPath: [".", "src/test/languages"],
  mocha: { timeout: 10_000 },
});
