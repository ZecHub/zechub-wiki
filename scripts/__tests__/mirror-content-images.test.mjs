import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

import {
  contentImageRefsIn,
  hasSignature,
  imageUrlsIn,
  isSafeContentImageRel,
  mirrorName,
  pageRelativeImageUrlsIn,
  rawUrlToSiteRepoPath,
  resolveSiteImageSource,
} from "../mirror-content-images.mjs";

const execFileAsync = promisify(execFile);
const scriptPath = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "mirror-content-images.mjs");

test("mirrorName matches src/lib/mirroredContentImage.ts conventions", () => {
  const raw = "https://raw.githubusercontent.com/ZecHub/zechub/main/site/";
  assert.equal(
    mirrorName(`${raw}Zcash_Tech/assets/nu7-block-timing.png`),
    "zcash-tech-assets-nu7-block-timing.webp",
  );
  assert.equal(
    mirrorName(`${raw}Research/zcash-formal-verification-series/article-0/image-1.jpeg`),
    "research-zcash-formal-verification-series-article-0-image-1.webp",
  );
  assert.equal(mirrorName(`${raw}Zcash_Tech/assets/diagram.svg`), "");
  assert.equal(mirrorName("https://example.com/site/foo.png"), "");
});

test("imageUrlsIn and pageRelativeImageUrlsIn resolve markdown and HTML images while skipping fenced code", () => {
  const md = [
    "![rel](image-1.png)",
    '![titled](./assets/shot.jpg "Title")',
    '<img src="https://raw.githubusercontent.com/ZecHub/zechub/main/site/guides/assets/a.png" alt="raw" />',
    "![vendored](/content-images/quantum-safe-roadmap.webp)",
    "![ext](https://upload.wikimedia.org/example.png)",
    "```md",
    "![code-example](ignored.png)",
    "```",
  ].join("\n");

  const mdPath = "site/Research/series/article.md";
  const all = imageUrlsIn(md, mdPath);
  assert.deepEqual([...all].sort(), [
    "https://raw.githubusercontent.com/ZecHub/zechub/main/site/Research/series/assets/shot.jpg",
    "https://raw.githubusercontent.com/ZecHub/zechub/main/site/Research/series/image-1.png",
    "https://raw.githubusercontent.com/ZecHub/zechub/main/site/guides/assets/a.png",
  ]);

  const relOnly = pageRelativeImageUrlsIn(md, mdPath);
  assert.deepEqual([...relOnly].sort(), [
    "https://raw.githubusercontent.com/ZecHub/zechub/main/site/Research/series/assets/shot.jpg",
    "https://raw.githubusercontent.com/ZecHub/zechub/main/site/Research/series/image-1.png",
  ]);
});

test("contentImageRefsIn collects valid /content-images/* refs and rejects traversal", () => {
  const md = [
    '![roadmap](/content-images/quantum-safe-roadmap.webp?v=2#top "Roadmap")',
    '![logo](/content-images/wallets/zodl-icon.webp "ZODL")',
    '<img src="/content-images/zk-np-proof.svg" alt="proof" />',
    "![proto](//evil.example/content-images/x.webp)",
    "![trav](/content-images/../secret.webp)",
    "![encTrav](/content-images/%2e%2e/secret.webp)",
    "![badEnc](/content-images/%E0%A4%A.webp)",
    "```md",
    "![fenced](/content-images/not-a-real-ref.webp)",
    "```",
  ].join("\n");

  const { valid, invalid } = contentImageRefsIn(md);
  assert.deepEqual([...valid].sort(), [
    "quantum-safe-roadmap.webp",
    "wallets/zodl-icon.webp",
    "zk-np-proof.svg",
  ]);
  assert.deepEqual([...invalid].sort(), [
    "/content-images/%2e%2e/secret.webp",
    "/content-images/%E0%A4%A.webp",
    "/content-images/../secret.webp",
  ]);
});

test("isSafeContentImageRel validates flat and nested paths while blocking escapes", () => {
  assert.equal(isSafeContentImageRel("quantum-safe-roadmap.webp"), true);
  assert.equal(isSafeContentImageRel("wallets/cupcake-wallet.webp"), true);
  assert.equal(isSafeContentImageRel("../outside.webp"), false);
  assert.equal(isSafeContentImageRel("wallets/../outside.webp"), false);
  assert.equal(isSafeContentImageRel("/leading.webp"), false);
  assert.equal(isSafeContentImageRel("bad\\slash.webp"), false);
  assert.equal(isSafeContentImageRel(""), false);
});

test("resolveSiteImageSource resolves issue #1555 case, prefers local dir, and refuses ambiguity or SVGs", () => {
  const repoBlobs = [
    "site/Zcash_Tech/assets/quantum-safe-roadmap.png",
    "site/Other/assets/duplicate-chart.png",
    "site/Zcash_Tech/assets/duplicate-chart.png",
    "site/Guides/assets/ambig.png",
    "site/Research/assets/ambig.jpg",
    "site/Zcash_Tech/assets/vector.svg",
  ];

  // Exact #1555 scenario: /content-images/quantum-safe-roadmap.webp -> site/Zcash_Tech/assets/quantum-safe-roadmap.png
  const q = resolveSiteImageSource(
    "quantum-safe-roadmap.webp",
    ["site/Zcash_Tech/Road_To_Quantum_Safe_ZEC.md"],
    repoBlobs,
  );
  assert.equal(q.repoPath, "site/Zcash_Tech/assets/quantum-safe-roadmap.png");
  assert.equal(
    q.url,
    "https://raw.githubusercontent.com/ZecHub/zechub/main/site/Zcash_Tech/assets/quantum-safe-roadmap.png",
  );

  // Prefers source inside the referencing markdown's own section directory when names collide elsewhere.
  const localPref = resolveSiteImageSource(
    "duplicate-chart.webp",
    ["site/Zcash_Tech/Some_Page.md"],
    repoBlobs,
  );
  assert.equal(localPref.repoPath, "site/Zcash_Tech/assets/duplicate-chart.png");

  // Refuses ambiguous repo-wide collisions when neither is in the referencing page's directory.
  const ambig = resolveSiteImageSource(
    "ambig.webp",
    ["site/Start_Here/Intro.md"],
    repoBlobs,
  );
  assert.equal(ambig.url, undefined);
  assert.deepEqual(ambig.ambiguous, ["site/Guides/assets/ambig.png", "site/Research/assets/ambig.jpg"]);

  // Never auto-resolves SVGs.
  const svg = resolveSiteImageSource("vector.svg", ["site/Zcash_Tech/Some_Page.md"], repoBlobs);
  assert.deepEqual(svg, {});

  // Never matches an unrelated flat repo image for a nested wallets/* target.
  const nestedWrong = resolveSiteImageSource(
    "wallets/quantum-safe-roadmap.webp",
    ["site/Using_Zcash/Wallets.md"],
    repoBlobs,
  );
  assert.deepEqual(nestedWrong, {});
});

test("stripFencedCode handles CRLF, indented fences, and longer closing fences", () => {
  const md = [
    "![real](/content-images/real.webp)",
    "  ```md",
    "![indented-code](/content-images/ignored-1.webp)",
    "  ````",
    "~~~text",
    "![tilde-code](/content-images/ignored-2.webp)",
    "~~~~",
    "![after](/content-images/after.webp)",
  ].join("\r\n");

  const { valid, invalid } = contentImageRefsIn(md);
  assert.deepEqual([...valid].sort(), ["after.webp", "real.webp"]);
  assert.deepEqual([...invalid], []);
});

test("rawUrlToSiteRepoPath rejects encoded traversal and malformed percent sequences", () => {
  const raw = "https://raw.githubusercontent.com/ZecHub/zechub/main/site/";
  assert.equal(rawUrlToSiteRepoPath(`${raw}guides/assets/a.png?raw=1#top`), "site/guides/assets/a.png");
  assert.equal(rawUrlToSiteRepoPath(`${raw}foo/%2e%2e/%2e%2e/etc/passwd.png`), "");
  assert.equal(rawUrlToSiteRepoPath(`${raw}guides/100%.png`), "");
  assert.equal(rawUrlToSiteRepoPath("https://example.com/site/a.png"), "");
});

test("hasSignature accepts PNG, JPEG, and WebP and rejects non-raster bytes", () => {
  assert.equal(hasSignature(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00])), true);
  assert.equal(hasSignature(Buffer.from([0xff, 0xd8, 0xff, 0xe0])), true);
  assert.equal(hasSignature(Buffer.from("RIFF\x00\x00\x00\x00WEBP")), true);
  assert.equal(hasSignature(Buffer.from("<svg xmlns='http://www.w3.org/2000/svg'></svg>")), false);
  assert.equal(hasSignature(Buffer.from("not an image")), false);
});

test("CLI --vendored-only passes when all refs exist and fails on missing vendored or page-relative refs", async () => {
  const tmp = await fs.mkdtemp(path.join(os.tmpdir(), "zechub-content-images-"));
  try {
    const contentDir = path.join(tmp, "content");
    const outDir = path.join(tmp, "public-content-images");
    const snapDir = path.join(tmp, "snapshots");
    await fs.mkdir(path.join(contentDir, "site", "Zcash_Tech", "assets"), { recursive: true });
    await fs.mkdir(path.join(outDir, "wallets"), { recursive: true });
    await fs.mkdir(snapDir, { recursive: true });

    await fs.writeFile(
      path.join(contentDir, "site", "Zcash_Tech", "Page.md"),
      "![ok](/content-images/quantum-safe-roadmap.webp)\n![w](/content-images/wallets/zodl.webp)\n![rel](assets/chart.png)\n",
    );
    await fs.writeFile(path.join(contentDir, "site", "Zcash_Tech", "assets", "quantum-safe-roadmap.png"), "stub");
    await fs.writeFile(path.join(outDir, "quantum-safe-roadmap.webp"), "webp");
    await fs.writeFile(path.join(outDir, "wallets", "zodl.webp"), "webp");
    await fs.writeFile(path.join(outDir, "zcash-tech-assets-chart.webp"), "webp");
    await fs.writeFile(path.join(snapDir, "override.md"), "![snap](/content-images/quantum-safe-roadmap.webp)\n");

    // 1. Clean state -> exit 0
    const passRun = await execFileAsync(process.execPath, [
      scriptPath,
      "--vendored-only",
      "--content-dir",
      contentDir,
      "--out-dir",
      outDir,
      "--snapshot-dir",
      snapDir,
    ]);
    assert.match(passRun.stdout, /0 missing vendored, 0 missing mirror, 0 invalid/);

    // 2. Remove vendored file -> exit 1 with source candidate hint
    await fs.unlink(path.join(outDir, "quantum-safe-roadmap.webp"));
    await assert.rejects(
      execFileAsync(process.execPath, [
        scriptPath,
        "--vendored-only",
        "--content-dir",
        contentDir,
        "--out-dir",
        outDir,
        "--snapshot-dir",
        snapDir,
      ]),
      (err) => {
        assert.equal(err.code, 1);
        assert.match(err.stdout, /missing vendored: \/content-images\/quantum-safe-roadmap\.webp/);
        assert.match(err.stdout, /source candidate: https:\/\/raw\.githubusercontent\.com\/ZecHub\/zechub\/main\/site\/Zcash_Tech\/assets\/quantum-safe-roadmap\.png/);
        return true;
      },
    );

    // 3. Restore vendored file, remove page-relative mirrored file -> exit 1
    await fs.writeFile(path.join(outDir, "quantum-safe-roadmap.webp"), "webp");
    await fs.unlink(path.join(outDir, "zcash-tech-assets-chart.webp"));
    await assert.rejects(
      execFileAsync(process.execPath, [
        scriptPath,
        "--vendored-only",
        "--content-dir",
        contentDir,
        "--out-dir",
        outDir,
        "--snapshot-dir",
        snapDir,
      ]),
      (err) => {
        assert.equal(err.code, 1);
        assert.match(err.stdout, /missing mirror:\s+zcash-tech-assets-chart\.webp/);
        return true;
      },
    );
  } finally {
    await fs.rm(tmp, { recursive: true, force: true });
  }
});
