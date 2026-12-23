const nextJest = require("next/jest");
const fs = require("node:fs");
const path = require("node:path");

const createJestConfig = nextJest({ dir: "./" });

// public/latest-manifest.json is a BUILD artifact (gitignored): the CI
// src/lib jest job runs without the prebuild, so map the static import in
// src/lib/latestArticles.ts to an empty-manifest stub when the artifact is
// absent. When it exists (local runs after a build) the real file loads.
const manifestPath = path.join(__dirname, "public/latest-manifest.json");
const hasManifest = fs.existsSync(manifestPath);

/** @type {import('jest').Config} */
const customJestConfig = {
  setupFilesAfterEnv: ["<rootDir>/jest-setup.ts"],
  moduleDirectories: ["node_modules", "<rootDir>/"],
  testPathIgnorePatterns: ["<rootDir>/e2e"],
  testEnvironment: "jest-environment-jsdom",
  moduleNameMapper: {
    "^@/(.*)$": "<rootDir>/src/$1",
    ...(hasManifest
      ? {}
      : {
          // Empty manifest → the lib's null-degrade path (no section).
          "\\./latest-manifest\\.json$":
            "<rootDir>/src/lib/__tests__/fixtures/latest-manifest.stub.json",
          "\\../public/latest-manifest\\.json$":
            "<rootDir>/src/lib/__tests__/fixtures/latest-manifest.stub.json",
        }),
  },
  transform: {
    "\\.csv$": "<rootDir>/jest-csv-transformer.cjs",
  },
  collectCoverageFrom: [
    "**/*.{js,jsx}",
    "!**/node_modules/**",
    "!**/vendor/**",
  ],
};

// next/jest appends its own /node_modules/ ignore after any custom
// transformIgnorePatterns, so override after the merge.
module.exports = async () => {
  const config = await createJestConfig(customJestConfig)();
  config.transformIgnorePatterns = [
    "/node_modules/(?!(@noble/hashes|@cipherscan/zcash-decoder)/)",
    "^.+\\.module\\.(css|sass|scss)$",
  ];
  return config;
};
