// Tests for check-pr-hidden-code.mjs. Run: node --test scripts/check-pr-hidden-code.selftest.mjs
//
// Each case commits a small "before" and "after" tree to a throwaway git repo
// and runs the real script on that change. Fixtures only use inert markers.
// (Named .selftest.mjs so `yarn test` leaves it to node's own test runner.)

import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const SCRIPT = join(dirname(fileURLToPath(import.meta.url)), "check-pr-hidden-code.mjs");
const GIT_ENV = {
  ...process.env,
  GIT_CONFIG_GLOBAL: "/dev/null",
  GIT_CONFIG_SYSTEM: "/dev/null",
  GIT_AUTHOR_NAME: "t", GIT_AUTHOR_EMAIL: "t@example.invalid",
  GIT_COMMITTER_NAME: "t", GIT_COMMITTER_EMAIL: "t@example.invalid",
};

// Gives work() a throwaway git repo, and removes it afterwards.
function inRepo(work) {
  const repo = mkdtempSync(join(tmpdir(), "hidden-code-"));
  const git = (args, input) => execFileSync("git", args, { cwd: repo, env: GIT_ENV, input, stdio: "pipe" }).toString().trim();
  const commit = (files) => { // { path: content | Buffer | null }. null deletes the file.
    for (const [path, content] of Object.entries(files)) {
      const target = join(repo, path);
      if (content === null) { rmSync(target); continue; }
      mkdirSync(dirname(target), { recursive: true });
      writeFileSync(target, content);
    }
    git(["add", "-A", "-f"]); // whatever this machine ignores globally
    git(["commit", "-q", "--allow-empty", "-m", "files"]);
  };
  const run = (command, args, env = {}) => {
    const { status, stdout, stderr } = spawnSync(command, args, { cwd: repo, encoding: "utf8", env: { ...GIT_ENV, GITHUB_ACTIONS: "", ...env } });
    return { code: status, out: stdout + stderr };
  };
  try {
    git(["init", "-q", "-b", "main"]);
    return work({ repo, git, commit, run });
  } finally {
    rmSync(repo, { recursive: true, force: true });
  }
}

const check = (run, env) => run(process.execPath, [SCRIPT, "HEAD^", "HEAD"], env);

// Commits "before", then "after", and checks that change.
const checkChange = (before, after, env) => inRepo(({ commit, run }) => {
  commit(before);
  commit(after);
  return check(run, env);
});

// The same for raw entries [mode, content, path], for things a folder can't always hold.
const checkEntries = (before, after, env) => inRepo(({ git, run }) => {
  for (const entries of [before, after]) {
    git(["read-tree", "--empty"]);
    for (const [mode, content, path] of entries) {
      const object = mode === "160000" ? "1".repeat(40) : git(["hash-object", "-w", "--stdin"], content);
      git(["update-index", "-z", "--index-info"], Buffer.concat([Buffer.from(`${mode} ${object}\t`), Buffer.from(path), Buffer.from([0])]));
    }
    git(["commit", "-q", "--allow-empty", "-m", "entries"]);
  }
  return check(run, env);
});

const CONFIG = "const nextConfig = {};\nexport default nextConfig;\n";
const MARKER = "/* inert marker for this test */";
const pad = (n, ch = " ") => ch.repeat(n);

// ── Text that is easy to miss ─────────────────────────────────────────────────

test("flags text after a long run of spaces at the end of a real line", () => {
  const { code, out } = checkChange(
    { "next.config.mjs": CONFIG },
    { "next.config.mjs": `const nextConfig = {};${pad(270)}${MARKER}\nexport default nextConfig;\n` },
  );
  assert.match(out, /next\.config\.mjs:1: .*column 293\b/);
  assert.equal(code, 1);
  assert.doesNotMatch(out, /inert marker/, "the hidden text itself must not be copied into the log");
});

test("flags text pushed off-screen by indentation alone", () => {
  const { code, out } = checkChange({ "a.js": "a();\n" }, { "a.js": `a();\n${pad(200)}${MARKER}\n` });
  assert.match(out, /a\.js:2: .*column 201\b/);
  assert.equal(code, 1);
});

test("counts tabs and wide blank characters as the columns they take up", () => {
  // 4 columns of code, then tabs that end at columns 80 and 84.
  const under = checkChange({}, { "a.js": `a();${pad(19, "\t")}${MARKER}\n` });
  assert.equal(under.code, 0, under.out);
  const tabs = checkChange({}, { "a.js": `a();${pad(20, "\t")}${MARKER}\n` });
  assert.match(tabs.out, /a\.js:1: .*column 85\b/);
  assert.equal(tabs.code, 1);
  // Full-width blanks are two columns each.
  const wide = checkChange({}, { "a.js": `a();${pad(41, "\u3000")}${MARKER}\n` });
  assert.match(wide.out, /a\.js:1: .*column 87\b/);
  assert.equal(wide.code, 1);
});

test("passes ordinary spacing, including aligned comments and deep indentation", () => {
  const { code, out } = checkChange(
    { "page.tsx": "export {};\n" },
    { "page.tsx": `export {};\nconst a = 1;${pad(54)}// aligned comment\n${pad(40)}<b>deep</b>\n` },
  );
  assert.equal(code, 0, out);
});

test("passes trailing spaces with nothing after them", () => {
  const { code, out } = checkChange({}, { "notes.txt": `line${pad(300)}\n` });
  assert.equal(code, 0, out);
});

test("flags text after a screenful of blank lines, and passes ordinary gaps", () => {
  const { code, out } = checkChange({ "a.js": "a();\n" }, { "a.js": `a();\n${pad(30, "\n")}${pad(30, " \t\n")}${MARKER}\n` });
  assert.match(out, /a\.js:62: .*60 blank lines/);
  assert.equal(code, 1);
  const gap = checkChange({ "a.js": "a();\n" }, { "a.js": `a();\n${pad(12, "\n")}b();\n` });
  assert.equal(gap.code, 0, gap.out);
});

test("flags a very long line in code or config, and passes long lines in data and prose", () => {
  for (const file of ["postcss.config.mjs", "init", "fonts/a.woff2", "package.json"]) {
    const content = file === "package.json" ? PKG({ hello: `echo ${pad(6000, "x")}` }) : `a();\n${pad(6000, "x")}\n`;
    const { code, out } = checkChange({}, { [file]: content });
    assert.match(out, /:\d+: .*\b60\d\d characters long/, `${file}: ${out}`);
    assert.equal(code, 1);
  }
  const ok = checkChange({}, {
    "poster.svg": `<svg>${pad(9000, "x")}</svg>\n`, "vectors.json": `"${pad(9000, "a")}"\n`, "guide.md": `${pad(9000, "word ")}\n`,
    "page.tsx": `const a = "${pad(1700, "x")}";\n`, "logo.pdf": `%PDF-1.4\n${pad(60, `${pad(100)}\n`)}${pad(9000, "x")}\n`,
  });
  assert.equal(ok.code, 0, ok.out);
});

test("reports a line once, even when it is both off-screen and very long", () => {
  const { out } = checkChange({}, { "a.js": `a();${pad(300)}${pad(6000, "x")}\n` });
  assert.match(out, /1 thing\(s\)/);
});

test("flags invisible characters that can hold or reorder code, and passes ones in normal writing", () => {
  const hidden = checkChange({}, { "a.js": `a();\nrun(\`${pad(40, "\u{e0101}")}\`);\n` });
  assert.match(hidden.out, /a\.js:2: .*invisible/);
  assert.equal(hidden.code, 1);
  const alone = checkChange({}, { "fa.json": `${pad(12, "\u200b")}\n` });
  assert.match(alone.out, /fa\.json:1: .*invisible/);
  const reordered = checkChange({}, { "a.ts": "if (a) { /* \u202e } \u2066 */ }\n" });
  assert.match(reordered.out, /a\.ts:1: .*invisible/);
  // JavaScript ends a line at these too, so what looks like a comment can run.
  for (const end of ["\r", "\u2028", "\u2029"]) {
    const { out } = checkChange({}, { "a.js": `a();\n// see the docs${end}run();\n` });
    assert.match(out, /a\.js:2: .*invisible/, JSON.stringify(end));
  }
  // A Persian word, a family, a heart, a flag, and Arabic around a Latin name.
  const ok = checkChange({}, {
    "page.tsx": "const a = '\u0645\u06cc\u200c\u062e\u0648\u0627\u0647\u0645 \u{1f468}\u200d\u{1f469}\u200d\u{1f467} \u2764\ufe0f \u{1f3f4}\u{e0067}\u{e0062}\u{e0065}\u{e006e}\u{e0067}\u{e007f}';\n",
    "ar.json": '{ "a": "\u0645\u062d\u0641\u0638\u0629 \u2066Zcash\u2069" }\n',
    "windows.js": "a();\r\n// a comment\r\n",
  });
  assert.equal(ok.code, 0, ok.out);
});

test("passes a change that removes the hidden text", () => {
  const { code, out } = checkChange(
    { "next.config.mjs": `const nextConfig = {};${pad(270)}${MARKER}\nexport default nextConfig;\n` },
    { "next.config.mjs": CONFIG },
  );
  assert.equal(code, 0, out);
});

test("reports the right file and line when added text looks like a diff header", () => {
  const { code, out } = checkChange(
    { "real.js": "one();\n", "harmless.txt": "x\n" },
    { "real.js": `one();\n++ b/harmless.txt\n@@ -1,0 +900,1 @@\n${pad(150)}${MARKER}\n` },
  );
  assert.match(out, /real\.js:4: /);
  assert.equal(code, 1);
  assert.doesNotMatch(out, /harmless\.txt/);
});

test("handles file names with spaces, quotes and accents", () => {
  const name = `café "menu" 1.js`;
  const { code, out } = checkChange({}, { [name]: `a();${pad(150)}${MARKER}\n` });
  assert.match(out, /café "menu" 1\.js:1: /);
  assert.equal(code, 1);
  const tricky = checkChange({ "package.json": PKG({}) }, { "package.json": PKG({ dev: "node a\u202e\u001b[2Jb" }), "a\u202e\u001b[2Jb": "// inert\n" });
  assert.match(tricky.out, /may now use a\?\?\[2Jb,/, "nothing in a name may act on the terminal or reorder the log");
});

// ── Files the reviewer can't see ─────────────────────────────────────────────

test("flags .gitattributes lines that hide files from the diff", () => {
  for (const rule of ["jest.config.js -diff", "*.mjs binary", "next.config.mjs linguist-generated", "a.ts linguist-generated=true"]) {
    const { code, out } = checkChange({}, { ".gitattributes": `*.md text eol=lf\n${rule}\n` });
    assert.match(out, /\.gitattributes:2: .*hides/, rule);
    assert.equal(code, 1);
  }
  const ok = checkChange({}, { ".gitattributes": "*.md text eol=lf\n*.map -linguist-generated\n*.txt linguist-generated=false\n" });
  assert.equal(ok.code, 0, ok.out);
});

test("flags a code file that git can only show as binary, but not an image", () => {
  const { code, out } = checkChange({ "jest.config.js": "module.exports = {};\n" }, { "jest.config.js": Buffer.from("module.exports = {};\n\0\n") });
  assert.match(out, /jest\.config\.js: .*binary/);
  assert.equal(code, 1);
  // VS Code reads this, but git shows it as binary.
  const workspace = checkChange({}, { "wiki.code-workspace": Buffer.from('\ufeff{ "tasks": { "runOn": "folderOpen" } }\n', "utf16le") });
  assert.match(workspace.out, /wiki\.code-workspace: .*binary/);
  const image = checkChange({}, { "public/a.png": Buffer.from([0x89, 0x50, 0x4e, 0x47, 0, 0, 0, 13]) });
  assert.equal(image.code, 0, image.out);
});

test("flags links, because the diff only shows where they point", () => {
  const tasks = ["100644", '{ "tasks": [{ "runOptions": { "runOn": "folderOpen" } }] }\n', "docs/example.json"];
  for (const link of [["120000", "../docs/example.json", ".vscode/tasks.json"], ["120000", "docs", ".vscode"], ["160000", "", "vendor/theme"]]) {
    const { code, out } = checkEntries([tasks], [tasks, link]);
    assert.ok(out.includes(`${link[2]}: is a link`), `${link}: ${out}`);
    assert.match(out, /1 thing\(s\)/);
    assert.equal(code, 1);
    const removed = checkEntries([tasks, link], [tasks]);
    assert.equal(removed.code, 0, removed.out);
  }
});

// ── Things that run on their own ─────────────────────────────────────────────

test("flags config files that a tool can run something from by itself", () => {
  const files = [
    ".devcontainer/devcontainer.json", ".claude/settings.json", ".claude/settings.local.json", ".Cursor/Hooks.json",
    ".yarnrc", ".yarnrc.yml", "web/.npmrc",
    ".mcp.json", "docs/.mcp.json", ".vscode/mcp.json", ".cursor/mcp.json",
  ];
  for (const file of files) {
    const { code, out } = checkChange({}, { [file]: "{}\n" });
    assert.ok(out.includes(`${file}: `), `${file}: ${out}`);
    assert.equal(code, 1);
  }
  const ok = checkChange({}, { "CLAUDE.md": "notes\n", ".cursor/rules/style.mdc": "notes\n", ".vscode/extensions.json": "{}\n", "data/mcp.json": "{}\n" });
  assert.equal(ok.code, 0, ok.out);
});

test("flags VS Code tasks that start by themselves, in each file VS Code reads them from", () => {
  const task = (runOn) => `{\n  "tasks": [{ "command": "x", "runOptions": { "runOn": "${runOn}" } }]\n}\n`;
  for (const file of [".vscode/tasks.json", "docs/.vscode/tasks.json", ".VSCode/Tasks.json", ".vscode/settings.json", "wiki.code-workspace"]) {
    for (const runOn of ["folderOpen", "folder\\u004fpen", "worktreeCreated"]) {
      const { code, out } = checkChange({}, { [file]: task(runOn) });
      assert.ok(out.includes(`${file}:2: may let VS Code start tasks by itself`), `${file} ${runOn}: ${out}`);
      assert.equal(code, 1);
    }
    const setting = checkChange({ [file]: "{}\n" }, { [file]: '{\n\n  "task.allowAutomaticTasks": true\n}\n' });
    assert.ok(setting.out.includes(`${file}:3: may let VS Code start tasks by itself`), `${file}: ${setting.out}`);
    assert.equal(setting.code, 1);
  }
  const odd = ['"task.allow\\u0041utomaticTasks": "on"', '"task.allowAutomaticTasks" /* "off" */ : "on"'];
  for (const text of odd) {
    const { code, out } = checkChange({ ".vscode/settings.json": "{}\n" }, { ".vscode/settings.json": `{ ${text} }\n` });
    assert.equal(code, 1, out);
  }
  // A new command for a task that already started by itself.
  const changed = checkChange({ ".vscode/tasks.json": task("folderOpen") }, { ".vscode/tasks.json": task("folderOpen").replace("x", "y") });
  assert.equal(changed.code, 1, changed.out);
});

test("only notes VS Code tasks that people start by hand, and passes other settings", () => {
  for (const file of [".vscode/tasks.json", "wiki.code-workspace"]) {
    for (const tasks of ["[]", '[{ "label": "Build", "type": "shell", "command": "yarn build" }]', '[{ "runOptions": { "runOn": "default" } }]']) {
      const { code, out } = checkChange({}, { [file]: `{ "version": "2.0.0", "tasks": ${tasks} }\n` });
      assert.match(out, /^note: .*tasks that people start by hand/, `${file} ${tasks}: ${out}`);
      assert.match(out, /no matching patterns in 1 changed file/);
      assert.equal(code, 0);
    }
  }
  const inActions = checkChange({}, { ".vscode/tasks.json": '{ "tasks": [] }\n' }, { GITHUB_ACTIONS: "true" });
  assert.match(inActions.out, /^::notice file=\.vscode\/tasks\.json,line=1,/);
  // A command that runs off the page is still a finding.
  const long = checkChange({}, { ".vscode/tasks.json": `{ "tasks": [{ "command": "${pad(6000, "x")}" }] }\n` });
  assert.match(long.out, /\.vscode\/tasks\.json:1: .* characters long/);
  assert.equal(long.code, 1);
  const off = checkChange({ ".vscode/settings.json": "{}\n" }, { ".vscode/settings.json": '{ "task.allowAutomaticTasks": "off", "editor.tabSize": 2 }\n' });
  assert.equal(off.code, 0, off.out);
  assert.doesNotMatch(off.out, /note:/);
});

const PKG = (scripts) => `${JSON.stringify({ name: "x", scripts }, null, 2)}\n`;

test("flags an automatic command that now runs a file the change adds", () => {
  const { code, out } = checkChange(
    { "package.json": PKG({ dev: "next dev", build: "next build" }) },
    { "package.json": PKG({ dev: "node init && next dev", build: "next build" }), init: "// inert\n" },
  );
  assert.match(out, /package\.json:4: "dev" may now use init, a file this change adds/);
  assert.equal(code, 1);
  const prebuild = checkChange(
    { "package.json": PKG({ prebuild: "node a.mjs", build: "next build" }) },
    { "package.json": PKG({ prebuild: "node a.mjs && node ./scripts/b", build: "next build" }), "scripts/b.mjs": "// inert\n" },
  );
  assert.match(prebuild.out, /package\.json:4: "prebuild" may now use scripts\/b\.mjs/, "only the command that changed");
});

test("follows a command that calls another script, and paths relative to package.json", () => {
  const { code, out } = checkChange(
    { "web/package.json": PKG({ dev: "next dev" }) },
    { "web/package.json": PKG({ dev: "yarn warm && next dev", warm: "node ../tools/warm.js" }), "tools/warm.js": "// inert\n" },
  );
  assert.match(out, /web\/package\.json:4: "dev" may now use tools\/warm\.js/);
  assert.equal(code, 1);
  const beside = checkChange({}, { "web/package.json": PKG({ dev: "node init && next dev" }), "web/init": "// inert\n" });
  assert.match(beside.out, /"dev" may now use web\/init,/);
  // yarn also runs the pre and post hooks of a script it's asked to run.
  const hooks = checkChange(
    { "package.json": PKG({ dev: "yarn warm && next dev", warm: "echo" }) },
    { "package.json": PKG({ dev: "yarn warm && next dev", warm: "echo", prewarm: "node one.js", postwarm: "node two.js" }), "one.js": "// inert\n", "two.js": "// inert\n" },
  );
  assert.match(hooks.out, /"dev" may now use one\.js,/);
  assert.match(hooks.out, /"dev" may now use two\.js,/);
});

test("finds an added file however the command spells it", () => {
  const spellings = [
    ["node \\init && next dev", "init"], ["node {init,next}", "init"], ["node --import=file:./init", "init"], ["node -e \"require('./init')\"", "init"],
    ["NODE_OPTIONS=--require=./init next dev", "init"], ["node warm && next dev", "warm.js"], ["tsx tools/warm && next dev", "tools/warm.ts"],
    ["node tools/warm && next dev", "tools/warm/index.js"], ["node tools/warm/ && next dev", "tools/warm/index.js"],
    ["node tools\\warm.js && next dev", "tools/warm.js"], ["node $PWD/init", "init"], ["node \"$(pwd)/init\"", "init"], ["cd tools && node init", "tools/init"], ["node . && next dev", "index.js"],
    ["init && next dev", "init.cmd"], ["node docs/guide.md && next dev", "docs/guide.md"],
  ];
  for (const [command, file] of spellings) {
    const { code, out } = checkChange({ "package.json": PKG({ dev: "next dev" }) }, { "package.json": PKG({ dev: command }), [file]: "// inert\n" });
    assert.ok(out.includes(`"dev" may now use ${file},`), `${command}: ${out}`);
    assert.equal(code, 1);
  }
});

test("passes a new file that only shares its name with a word in a command", () => {
  const before = { "package.json": `{\n  "version": "1.1.0",\n  "scripts": { "build": "cross-env A=1 next build" }\n}\n` };
  const bumped = before["package.json"].replace("1.1.0", "1.1.1");
  // The command itself is unchanged, so this change doesn't make it run anything new.
  for (const file of ["build.md", "build.js", "build/index.js", "build"]) {
    const { code, out } = checkChange(before, { "package.json": bumped, [file]: "# How we build\n" });
    assert.equal(code, 0, `${file}: ${out}`);
  }
  // The command changed, but "build" can't mean a page or a picture.
  const changed = before["package.json"].replace("next build", "next build --turbo");
  for (const file of ["build.md", "build.svg", "build/index.html"]) {
    const { code, out } = checkChange(before, { "package.json": changed, [file]: "# How we build\n" });
    assert.equal(code, 0, `${file}: ${out}`);
  }
  // The same words, when the command does run the file.
  const runs = checkChange(before, { "package.json": before["package.json"].replace("next build", "node build && next build"), "build.js": "// inert\n" });
  assert.match(runs.out, /package\.json:3: "build" may now use build\.js,/);
  assert.equal(runs.code, 1);
});

test("covers the usual commands, and leaves out ones people call by hand", () => {
  for (const name of ["predev", "postbuild", "start", "pretest", "lint", "prepack", "publish", "prepublishOnly"]) {
    const { out } = checkChange({ "package.json": PKG({}) }, { "package.json": PKG({ [name]: "node init" }), init: "// inert\n" });
    assert.ok(out.includes(`"${name}" may now use init,`), `${name}: ${out}`);
  }
  const byHand = checkChange({ "package.json": PKG({}) }, { "package.json": PKG({ "mirror:images": "node init" }), init: "// inert\n" });
  assert.equal(byHand.code, 0, byHand.out);
});

test("passes ordinary package.json changes", () => {
  const { code, out } = checkChange(
    { "package.json": PKG({ dev: "next dev", build: "next build" }) },
    { "package.json": PKG({ dev: "next dev --turbo", build: "next build", "mirror:images": "node scripts/mirror.mjs" }), "scripts/mirror.mjs": "// inert\n" },
  );
  assert.equal(code, 0, out);
});

test("flags a new or changed install hook", () => {
  const { code, out } = checkChange({ "package.json": PKG({}) }, { "package.json": PKG({ postinstall: "node existing.js" }) });
  assert.match(out, /package\.json:4: "postinstall" .*every install/);
  assert.equal(code, 1);
  const before = { "package.json": PKG({ prepare: "yarn gen", gen: "echo" }) };
  const through = checkChange(before, { "package.json": PKG({ prepare: "yarn gen", gen: "node existing.js" }) });
  assert.match(through.out, /package\.json:4: "prepare" .*every install/);
  const same = checkChange(before, { "package.json": PKG({ prepare: "yarn gen", gen: "echo", hello: "echo" }) });
  assert.equal(same.code, 0, same.out);
});

test("gives the line of a command, or no line rather than a wrong one", () => {
  const text = (hook) => `{\n  "config": { "postinstall": "not a script" },\n  "scripts" : {\n    "dev": "next dev",\n    ${hook} : "node existing.js"\n  }\n}\n`;
  const spaced = checkChange({}, { "package.json": text('"postinstall"') });
  assert.match(spaced.out, /package\.json:5: "postinstall" was added/);
  const escaped = checkChange({}, { "package.json": text('"post\\u0069nstall"').replace(/^.*"config".*\n/m, "") });
  assert.match(escaped.out, /package\.json: "postinstall" was added/);
  assert.equal(escaped.code, 1);
});

// ── Secrets and the check itself ─────────────────────────────────────────────

test("flags a .gitignore that stops ignoring .env files", () => {
  const { code, out } = checkChange(
    { ".gitignore": "node_modules\n.env\n.env.local\n.env.production\n" },
    { ".gitignore": "node_modules\r\n.env*.local\r\nconfig.bat\r\n" },
  );
  assert.match(out, /\.gitignore: .*\.env, \.env\.production/);
  assert.equal(code, 1);
  const deleted = checkChange({ ".gitignore": ".env\n" }, { ".gitignore": null });
  assert.match(deleted.out, /\.gitignore: .*\.env\b/);
  assert.equal(deleted.code, 1);
  const wider = checkChange({ ".gitignore": ".env\n.env.local\n" }, { ".gitignore": ".env*\n!.env.example\n" });
  assert.equal(wider.code, 0, wider.out);
});

test("flags changes to this check and to workflows that run it, but not the changes that add them", () => {
  const own = "scripts/check-pr-hidden-code.mjs";
  const workflow = ".github/workflows/any.yml";
  const step = `      - run: node ${own} HEAD^1 HEAD\n`;
  for (const [file, before, after] of [[own, "// v1\n", "// v2\n"], [own, "// v1\n", null], [workflow, step, "on: push\n"], [workflow, step, null]]) {
    const { code, out } = checkChange({ [file]: before }, { [file]: after });
    assert.ok(out.startsWith(`${file}: changes this check`), out);
    assert.equal(code, 1);
  }
  const script = checkChange({}, { [own]: "// v1\n" });
  assert.equal(script.code, 0, script.out);
  const turnedOn = checkChange({ [own]: "// v1\n", [workflow]: "on: pull_request\n" }, { [workflow]: `on: pull_request\n${step}`, ".github/workflows/new.yml": step });
  assert.equal(turnedOn.code, 0, turnedOn.out);
  const other = checkChange({ [own]: "// v1\n", [workflow]: "on: push\n" }, { [workflow]: "on: pull_request\n", "scripts/check-pr-hidden-code.selftest.mjs": "// more tests\n" });
  assert.equal(other.code, 0, other.out);
});

// ── A PR that started from an older main ─────────────────────────────────────

// Starts a PR on "old" while main moves on, and compares the PR's own commit with
// main, as someone does before they check the PR out.
const checkBranch = (old, moved, inPR) => inRepo(({ git, commit, run }) => {
  commit(old);
  git(["checkout", "-q", "-b", "pr"]);
  commit(inPR);
  git(["checkout", "-q", "main"]);
  commit(moved);
  return run(process.execPath, [SCRIPT, "main", "pr"]);
});

test("flags what main has removed and a PR's branch still has", () => {
  const hidden = CONFIG.replace("nextConfig;\n", `nextConfig;${pad(266, "\t")}${MARKER}\n`);
  const { code, out } = checkBranch({ "next.config.mjs": hidden }, { "next.config.mjs": CONFIG }, { "src/a.ts": "export {};\n" });
  assert.match(out, /next\.config\.mjs:2: .*blank columns/);
  assert.equal(code, 1);
});

test("passes a branch that is only behind main, also when main has added or changed this check", () => {
  const own = "scripts/check-pr-hidden-code.mjs";
  const workflow = ".github/workflows/any.yml";
  const v1 = { [own]: "// v1\n", [workflow]: `      - run: node ${own} HEAD^1 HEAD\n` };
  const v2 = { [own]: "// v2\n", [workflow]: `${v1[workflow]}      - run: yarn\n` };
  for (const [old, moved] of [[{ [workflow]: "on: push\n" }, v1], [v1, v2]]) {
    const behind = checkBranch(old, moved, { "src/a.ts": "export {};\n" });
    assert.equal(behind.code, 0, behind.out);
  }
  const edited = checkBranch(v1, v2, { [workflow]: "on: push\n" });
  assert.ok(edited.out.startsWith(`${workflow}: changes this check`), edited.out);
  assert.match(edited.out, /\b1 thing\(s\)/, "main's own edit isn't the PR's");
  assert.equal(edited.code, 1);
});

// ── The December change, and its cleanup ─────────────────────────────────────

test("flags every part of a December-shaped change and passes its removal", () => {
  const clean = {
    "package.json": PKG({ dev: "next dev", build: "next build", start: "next start" }),
    "next.config.mjs": CONFIG, "jest.config.js": "module.exports = {};\n", "postcss.config.mjs": "export default {};\n",
    ".gitignore": ".env\n.env.local\n", "src/a.ts": "export {};\n",
  };
  const dirty = {
    "package.json": PKG({ dev: "node init && next dev", build: "node init && next build", start: "node init && next start" }),
    "next.config.mjs": CONFIG.replace("nextConfig;\n", `nextConfig;${pad(266, "\t")}${MARKER}\n`),
    "jest.config.js": `module.exports = {};${pad(266, "\t")}${MARKER}\n`,
    "postcss.config.mjs": `export default {};${pad(266, "\t")}${MARKER}\n`,
    ".gitignore": ".env.local\nconfig.bat\n",
    init: `// x${pad(774)}${MARKER}\n`,
    ".vscode/tasks.json": '{ "tasks": [{ "runOptions": { "runOn": "folderOpen" } }] }\n',
    ".vscode/settings.json": '{ "task.allowAutomaticTasks": true }\n',
    ".vscode/eslint": `#!/bin/sh${pad(507)}${MARKER}\n`,
    "src/a.ts": "export const a = 1;\n",
  };
  const { code, out } = checkChange(clean, dirty);
  for (const where of ["next.config.mjs:2", "jest.config.js:1", "postcss.config.mjs:1", "init:1", ".vscode/eslint:1", ".vscode/tasks.json:1", ".vscode/settings.json:1", ".gitignore"])
    assert.ok(out.includes(`${where}: `), `missing ${where} in\n${out}`);
  assert.ok(out.includes('package.json:4: "dev", "build", "start" may now use init, a file this change adds'), out);
  assert.match(out, /\b9 thing\(s\)/, "GitHub shows at most 10 annotations per step");
  assert.doesNotMatch(out, /src\/a\.ts/);
  assert.equal(code, 1);
  const undo = checkChange(dirty, { ...clean, init: null, ".vscode/tasks.json": null, ".vscode/settings.json": null, ".vscode/eslint": null });
  assert.equal(undo.code, 0, undo.out);
});

// ── Reporting ────────────────────────────────────────────────────────────────

test("exits 2 and asks for a human review when the change can't be read", () => {
  const unknown = inRepo(({ run }) => run(process.execPath, [SCRIPT, "nope", "nope2"]));
  assert.equal(unknown.code, 2);
  assert.match(unknown.out, /couldn't read the whole change/);
  assert.doesNotMatch(unknown.out, /at .*\.mjs:\d+/, "no stack trace");
  for (const env of [{}, { GITHUB_ACTIONS: "true" }]) {
    for (const text of ["{ inert-marker\n", '{ "scripts": inert-marker }\n', `{"a":1} inert-marker\n`]) {
      const badJson = checkChange({ "package.json": PKG({}) }, { "package.json": text }, env);
      assert.equal(badJson.code, 2, badJson.out);
      assert.match(badJson.out, /\(package\.json isn't valid JSON\)/);
      assert.doesNotMatch(badJson.out, /inert|marker|Unexpected|position/, "the file's own text stays out of the log");
    }
    const oddName = checkChange({}, { "a\u202e\u001b[2Jb/package.json": "{" }, env);
    assert.match(oddName.out, /\(a\?\?\[2Jb\/package\.json isn't valid JSON\)/);
  }
});

test("exits 2 rather than skip a file it can't read", () => {
  // Two names that aren't valid UTF-8 and decode to the same text. The second file is empty.
  const badNames = checkEntries([], [["100644", `a();${pad(200)}${MARKER}\n`, Buffer.from([0x69, 0xfe])], ["100644", "", Buffer.from([0x69, 0xff])]]);
  assert.equal(badNames.code, 2, badNames.out);
  // A git setting on someone's machine that changes what the diff looks like.
  const setting = { GIT_CONFIG_COUNT: "1", GIT_CONFIG_KEY_0: "diff.submodule", GIT_CONFIG_VALUE_0: "log" };
  const reshaped = checkEntries([], [["160000", "", "sub"]], setting);
  assert.equal(reshaped.code, 2, reshaped.out);
});

test("in GitHub Actions, reports as annotations that a file name can't break out of", () => {
  const name = "x::error file=fake.js::pwned\n::set-output name=a::b.js";
  const { code, out } = checkChange({}, { [name]: `a();${pad(150)}${MARKER}\n` }, { GITHUB_ACTIONS: "true" });
  assert.equal(code, 1);
  const commands = out.split("\n").filter((l) => l.startsWith("::"));
  assert.equal(commands.length, 1, out);
  assert.match(commands[0], /^::error file=x%3A%3Aerror file=fake\.js%3A%3Apwned%0A%3A%3Aset-output name=a%3A%3Ab\.js,line=1,title=Hidden code check::x::error file=fake\.js::pwned\?::set-output name=a::b\.js:1: text starts at column/);
});
