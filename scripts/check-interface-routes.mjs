import { readFileSync } from "node:fs";
import { buildManifestFromRepo, OUT } from "./generate-interface-routes.mjs";

const expected = `${JSON.stringify(await buildManifestFromRepo(), null, 2)}\n`;
const actual = readFileSync(OUT, "utf8");

if (expected !== actual) {
  console.error("interface route manifest is stale");
  process.exit(1);
}

console.log("interface route manifest ok");
