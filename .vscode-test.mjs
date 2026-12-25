import { defineConfig } from "@vscode/test-cli";

export default defineConfig({
  files: "dist/test/**/*.test.js",
  extensionDevelopmentPath: ["."],
  mocha: { timeout: 10_000 },
});
