import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import prettier from "eslint-config-prettier/flat";

// ESLint 10 only reads flat config: the old `.eslintrc.json` / package.json
// `eslintConfig` were silently ignored and `yarn lint` crashed with
// "couldn't find an eslint.config.* file". This mirrors that old config.
const eslintConfig = defineConfig([
  ...nextVitals,
  prettier,
  {
    files: ["**/*.{js,jsx,mjs,ts,tsx,mts,cts}"],
    rules: {
      "react/no-unescaped-entities": "off",
      "@next/next/no-img-element": "off",
    },
  },
  {
    // React Compiler rules that eslint-config-next 16 turned on as errors.
    // Existing code has ~140 violations; fixing them changes component
    // behaviour, so they are warnings until cleaned up incrementally.
    // Every other rule, including the rest of react-hooks, stays an error.
    // Scope to the same extensions as eslint-config-next: it defines the
    // react-hooks plugin there, so `.cjs` files must not inherit these rules.
    files: ["**/*.{js,jsx,mjs,ts,tsx,mts,cts}"],
    rules: {
      "react-hooks/set-state-in-effect": "error",
      "react-hooks/refs": "error",
      "react-hooks/purity": "error",
      "react-hooks/static-components": "error",
      "react-hooks/immutability": "error",
      "react-hooks/use-memo": "error",
      "react-hooks/globals": "error",
    },
  },
  globalIgnores([
    // Defaults of eslint-config-next (restated because globalIgnores replaces them).
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Generated or vendored output, not source. public/ itself is linted: it
    // holds hand-written scripts (embed widgets, service worker).
    "public/pdf.worker.min.mjs",
    "public/wasm/**",
    "served-en-snapshot/**",
    ".content-clone-tmp/**",
    "coverage/**",
    "playwright-report/**",
    "test-results/**",
  ]),
]);

export default eslintConfig;
