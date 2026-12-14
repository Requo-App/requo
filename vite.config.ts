import { defineConfig } from "vite-plus";

export default defineConfig({
  // The project has no formatter and uses single quotes throughout; adopting
  // Oxfmt repo-wide would rewrite the existing worktree. Keep format out of
  // `vp check` and use lint/type checks only. Standalone `vp fmt` still works.
  check: {
    fmt: false,
  },
  staged: {
    "*": "vp check --fix",
  },
  fmt: {
    singleQuote: true,
  },
  lint: {
    jsPlugins: [{ name: "vite-plus", specifier: "vite-plus/oxlint-plugin" }],
    rules: { "vite-plus/prefer-vite-plus-imports": "error" },
    options: { typeAware: true, typeCheck: true },
  },
});
