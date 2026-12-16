import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

// One metadata-only clone per build. No checkout, content blobs, API token
// or per-article history requests. Only compare exact renames to avoid
// fetching blobs for similarity checks in a partial clone.
export function articleHistory(owner, repo, branch) {
  const dir = mkdtempSync(join(tmpdir(), "wiki-history-"));
  const options = {
    encoding: "utf8",
    timeout: 30_000,
    maxBuffer: 16 * 1024 * 1024,
    env: { ...process.env, GIT_TERMINAL_PROMPT: "0", GIT_NO_LAZY_FETCH: "1" },
  };
  try {
    execFileSync("git", [
      "clone", "--quiet", "--bare", "--no-tags", "--filter=blob:none",
      "--single-branch", "--branch", branch, "--", `https://github.com/${owner}/${repo}.git`, dir,
    ], options);
    return execFileSync("git", [
      "-C", dir, "-c", "core.quotePath=false", "log", "--first-parent", "--reverse",
      "--format=%ct", "--name-status", "--find-renames=100%", "--diff-filter=AR",
      "--", "site", "translations",
    ], options);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
