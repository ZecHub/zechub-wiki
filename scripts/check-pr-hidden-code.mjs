// Flags a change that hides something from the people reviewing it, or makes
// something run on its own. This is the shape of the loader that reached main on
// 7 December 2026 and was removed in #1374: 16,000 characters of code on one
// line, behind 266 tabs, in config files that GitHub folds as "large diffs"; an
// editor task that runs when the folder is opened; `node init` in front of dev,
// build and start; and a .gitignore that stopped ignoring .env files.
//
// It flags:
// - text that is easy to miss: after 80 blank columns or 40 blank lines, on a
//   line of code over 5,000 characters long, or made of invisible characters
// - files the diff doesn't show: through .gitattributes, code that git takes for
//   binary, and links to other files or repositories
// - VS Code tasks that may start by themselves, and any edit to one of the usual
//   files that AI tools, dev containers, yarn or npm can run something from, such
//   as .mcp.json or .yarnrc
// - in package.json, a new or changed install hook, and a changed dev, build,
//   start, test or similar command that may use a file the change adds
// - a .gitignore that stops ignoring .env files, and edits to this check or to a
//   workflow that runs it
// VS Code tasks that people start by hand only get a note.
//
//   node scripts/check-pr-hidden-code.mjs <base> <head>
//   exit 0: no matching patterns   1: someone should look   2: couldn't read it all
//
// It reads both commits through git as text. Nothing from them is checked out or
// run, so you can also run it from an up-to-date main before you check out a PR:
//   git fetch https://github.com/ZecHub/zechub-wiki +main:refs/check/main +pull/123/head:refs/check/pr && node scripts/check-pr-hidden-code.mjs refs/check/main refs/check/pr
// This also covers what main has removed and an older branch still has, which the
// PR's page doesn't show. Check out refs/check/pr to get exactly what you checked.
// It is a tripwire, not a scanner: harmful code on a visible line passes. A clean
// result never replaces a review, so read a PR before you run its code yourself.
// GitHub folds large and generated files, so load those diffs too.

import { execFileSync } from "node:child_process";
import { posix as path } from "node:path";

// Where text gets easy to miss. Measured on the 288 PRs from 8 November to
// 19 December 2026, which reached 54 columns, 3 lines and 1,686 characters.
const MAX_BLANK_COLUMNS = 80;
const MAX_BLANK_LINES = 40;
const MAX_LINE_LENGTH = 5000;
const TAB = 4; // how wide GitHub and VS Code show a tab

// The usual files that AI tools, dev containers, yarn or npm can run something from.
const TOOL_FILE = /(?:^|\/)(?:\.devcontainer(?:\/.+|\.json)|\.claude\/settings(?:\.local)?\.json|\.cursor\/(?:hooks|mcp)\.json|\.vscode\/mcp\.json|\.mcp\.json|\.yarnrc(?:\.yml)?|\.npmrc)$/i;
// Files that VS Code reads tasks from, and what makes a task start by itself.
const TASK_FILE = /(?:^|\/)\.vscode\/(?:tasks|settings)\.json$|\.code-workspace$/i;
const STARTS_ITSELF = /"runOn"(?!:"default")|"task\.allowAutomaticTasks"(?!:"off")/;
// Commands that run on install, and the usual ones that people and tools run.
const INSTALL_HOOK = /^(?:preinstall|install|postinstall|prepublish|preprepare|prepare|postprepare)$/;
const USUAL = /^(?:(?:pre|post)?(?:dev|build|start|test|lint|pack|publish)|prepublishOnly)$/;
const ENV_FILES = [".env", ".env.local", ".env.development", ".env.production"];
const TEXT_FILE = /\.(?:[cm]?[jt]sx?|json[c5]?|ya?ml|toml|sh|bash|zsh|fish|ps1|bat|cmd|py|rb|css|s[ac]ss|less|html?|mdx?|txt|xml|svg|sql|code-workspace)$|(?:^|\/)[^./]+$|(?:^|\/)\.(?!DS_Store$)[^/]+$/i;
const DATA_OR_PROSE = /(?<!(?:^|\/)(?:package|\.vscode\/[^/]*))\.(?:json|geojson|csv|tsv|svg|xml|mdx?|txt)$/i; // long lines are normal here
const THIS_CHECK = "scripts/check-pr-hidden-code.mjs";

const git = (...args) =>
  execFileSync("git", ["-c", "core.quotePath=false", ...args], { encoding: "utf8", maxBuffer: 2 ** 30, stdio: ["ignore", "pipe", "pipe"] });

// ── Reading the change ───────────────────────────────────────────────────────

const DIFF = ["diff", "--no-color", "--no-ext-diff", "--no-textconv", "--no-renames"];

// [{ file, status: "A" | "M" | "D" | "T", link, additions }], where additions is null for a binary file.
function changedFiles(from, to) {
  const additions = new Map();
  for (const entry of git(...DIFF, "--numstat", "-z", from, to).split("\0").filter(Boolean)) {
    const [added, , ...name] = entry.split("\t");
    additions.set(name.join("\t"), added === "-" ? null : Number(added));
  }
  const entries = git(...DIFF, "--raw", "-z", from, to).split("\0");
  const files = [];
  for (let i = 0; i + 1 < entries.length; i += 2) {
    const [, mode, , , status] = entries[i].split(" ");
    const file = entries[i + 1];
    if (file.includes("\ufffd")) throw new Error("a file name isn't valid UTF-8");
    files.push({ file, status, link: mode === "120000" || mode === "160000", additions: additions.get(file) });
  }
  return files;
}

// The lines a change adds to one file. Hunks are read by their line counts, so
// added text that looks like a diff header can't shift the file or the numbers.
function addedLines(from, to, file, additions) {
  const lines = git(...DIFF, from, to, "--", `:(top,literal)${file}`).split("\n");
  const added = [];
  for (let i = 0; i < lines.length; ) {
    const hunk = /^@@ -\d+(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/.exec(lines[i++]);
    if (!hunk) continue;
    let minus = Number(hunk[1] ?? 1);
    let plus = Number(hunk[3] ?? 1);
    let number = Number(hunk[2]);
    while (i < lines.length && (minus > 0 || plus > 0)) {
      const text = lines[i++];
      if (text.startsWith("-")) minus -= 1;
      else if (text.startsWith("+")) { added.push({ line: number++, text: text.slice(1) }); plus -= 1; }
      else if (!text.startsWith("\\")) { number += 1; minus -= 1; plus -= 1; } // an unchanged line around the change
    }
  }
  if (added.length !== additions) throw new Error(`read ${added.length} of the ${additions} lines added to ${file}`);
  return added;
}

// A file's content at a commit, or null if it isn't there.
function contentAt(commit, file) {
  if (!git("ls-tree", "--full-tree", "-z", commit, "--", file)) return null;
  return git("show", `${commit}:${file}`).replace(/^\ufeff/, "");
}

// ── The rules ────────────────────────────────────────────────────────────────

const UNSEEN = /\p{Default_Ignorable_Code_Point}/u; // zero-width characters and others that show nothing
const UNSEEN_RUN = /\p{Default_Ignorable_Code_Point}{10,}/u; // ordinary text needs six in a row at most, in flag emoji
const MISLEADS = /[\u2028-\u202e\u2066-\u2069]|\r(?!$)/; // ends a comment early, or shows a line in another order than it runs
const BLANK = /[\s\u2800]/;
const BLANK_LINE = /^[\s\u2800\p{Default_Ignorable_Code_Point}]*$/u;

// Where text starts after too much blank space, or null.
function offScreen(text) {
  let column = 0;
  let blank = 0;
  for (const ch of text) {
    if (UNSEEN.test(ch)) continue;
    const width = ch === "\t" ? TAB - (column % TAB) : ch === "\u3000" ? 2 : 1;
    column += width;
    if (BLANK.test(ch)) { blank += width; continue; }
    if (blank >= MAX_BLANK_COLUMNS) return { column: column - width + 1, blank };
    blank = 0;
  }
  return null;
}

// Added lines that a reviewer can easily miss or misread.
function* lineFindings(from, to, file, additions) {
  const code = !DATA_OR_PROSE.test(file);
  let blankLines = 0;
  let previous = 0;
  for (const { line, text } of addedLines(from, to, file, additions)) {
    const at = offScreen(text);
    if (UNSEEN_RUN.test(text) || (code && MISLEADS.test(text))) {
      yield { line, message: "has invisible characters that can hold code or change how it reads. Check what they are." };
    } else if (at) {
      yield { line, message: `text starts at column ${at.column}, after ${at.blank} blank columns. Editors and GitHub's file page don't show it until you scroll right.` };
    } else if (code && text.length > MAX_LINE_LENGTH) {
      yield { line, message: `this line is ${text.length} characters long. GitHub folds big diffs, so load the diff and read to the end of it.` };
    }
    if (line !== previous + 1) blankLines = 0;
    previous = line;
    if (BLANK_LINE.test(text)) { blankLines += 1; continue; }
    if (blankLines >= MAX_BLANK_LINES) yield { line, message: `this line comes after ${blankLines} blank lines, so it's easy to miss.` };
    blankLines = 0;
    if (/(?:^|\/)\.gitattributes$/.test(file) && /^[^#]*\s(?:-diff|binary|linguist-generated(?!=false\b)(?:=\S+)?)(?=\s|$)/.test(text)) {
      yield { line, message: "this rule hides files from the diff. Check which ones, and why." };
    }
  }
}

// The words of a command, split the way a shell does, and again at anything that
// can't be in a plain path. Windows paths are read too.
const wordsIn = (text) => [/[\s"'`;&|()<>=$]+/, /[^\w./-]+/].flatMap((separator) => text.replace(/\\/g, "/").split(separator)).filter(Boolean);

// A package.json command, with the other scripts it calls and their pre and post hooks.
function commandText(name, scripts, seen = new Set()) {
  if (seen.has(name) || !Object.hasOwn(scripts, name)) return "";
  seen.add(name);
  const own = String(scripts[name]);
  const called = wordsIn(own).filter((word) => word !== name && Object.hasOwn(scripts, word));
  return [own, ...called.flatMap((word) => [`pre${word}`, word, `post${word}`]).map((other) => commandText(other, scripts, seen))].join("\n");
}

// The paths a command can mean, from its own folder and from the ones it changes to.
function pathsIn(text, dir) {
  const words = wordsIn(text);
  const folders = [dir, ...words.filter((_, i) => words[i - 1] === "cd").map((word) => path.join(dir, word))];
  return folders.flatMap((folder) => words.map((word) => path.join(folder, word).replace(/\/$/, "")));
}

// How a command can name a file. Node finds a script without its ending, and an
// index file by its folder. Other files need their full name.
function namesOf(file) {
  const { dir, name, ext } = path.parse(file);
  if (!/^\.(?:[cm]?[jt]sx?|node|bat|cmd|exe)$/i.test(ext)) return [file];
  return [file, path.join(dir, name), ...(name === "index" ? [path.join(dir)] : [])];
}

function scriptsAt(commit, file) {
  const text = contentAt(commit, file) ?? "{}";
  let content;
  try { content = JSON.parse(text); } catch { throw new Error(`${file} isn't valid JSON`); } // its own message quotes the file
  return content?.scripts && typeof content.scripts === "object" ? content.scripts : {};
}

function* packageFindings(from, to, file, addedFiles) {
  const before = scriptsAt(from, file);
  const after = scriptsAt(to, file);
  const lines = contentAt(to, file).split("\n");
  const start = lines.findIndex((l) => /"scripts"\s*:/.test(l));
  const lineOf = (name) => lines.findIndex((l, i) => i >= start && new RegExp(`"${name}"\\s*:`).test(l)) + 1; // 0 if no line shows it
  const usedBy = new Map(); // added file -> the commands that use it
  for (const name of Object.keys(after).filter((key) => INSTALL_HOOK.test(key) || USUAL.test(key))) {
    const text = commandText(name, after);
    if (text === commandText(name, before)) continue; // the change leaves this command as it was
    if (INSTALL_HOOK.test(name)) yield { line: lineOf(name), message: `"${name}" was added or changed. It runs on every install, so check what it does.` };
    const paths = pathsIn(text, path.dirname(file));
    for (const added of addedFiles) {
      if (namesOf(added).some((known) => paths.some((p) => p === known || p.endsWith(`/${known}`)))) usedBy.set(added, [...(usedBy.get(added) ?? []), name]);
    }
  }
  for (const [added, names] of usedBy) {
    const who = names.map((name) => `"${name}"`).join(", ");
    yield { line: lineOf(names[0]), message: `${who} may now use ${added}, a file this change adds. Check what it does.` };
  }
}

// Whether a .gitignore ignores a name. The last matching rule wins.
function ignores(text, name) {
  let ignored = false;
  for (const line of (text ?? "").split("\n")) {
    const rule = line.trim();
    if (!rule || rule.startsWith("#")) continue;
    const glob = rule.replace(/^!/, "").replace(/^(?:\*\*)?\//, "");
    const pattern = glob.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*+/g, "[^/]*").replace(/\?/g, "[^/]");
    if (new RegExp(`^${pattern}$`).test(name)) ignored = !rule.startsWith("!");
  }
  return ignored;
}

// JSON text without blanks and \u escapes, so a key or value is found however it's written.
const compact = (text) => text.replace(/\\u([0-9a-f]{4})/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16))).replace(/\s+/g, "");

function* taskFindings(to, file) {
  const text = contentAt(to, file);
  if (STARTS_ITSELF.test(compact(text))) {
    const line = text.split("\n").findIndex((l) => STARTS_ITSELF.test(compact(l))) + 1;
    yield { line, message: "may let VS Code start tasks by itself, for example when the folder is opened. Check for automatic startup and what it runs." };
  } else if (/"tasks"/.test(compact(text))) {
    yield { note: true, message: "has VS Code tasks that people start by hand. Check what they run." };
  }
}

// What one changed file gives: { message }, with a line where there is one, and
// note: true if it's only something to know about.
function* findingsIn({ file, status, link, additions }, from, to, addedFiles, edited) {
  const ranCheck = () => /^\.github\/workflows\/[^/]+$/.test(file) && contentAt(from, file).includes(THIS_CHECK);
  if (status !== "A" && edited.has(file) && (file === THIS_CHECK || ranCheck())) yield { message: "changes this check, or a workflow that runs it. Review that part by hand." };
  if (/(?:^|\/)\.gitignore$/.test(file)) {
    const [before, after] = [contentAt(from, file), contentAt(to, file)];
    const exposed = ENV_FILES.filter((name) => ignores(before, name) && !ignores(after, name));
    if (exposed.length) yield { message: `stops ignoring ${exposed.join(", ")}, so secrets in them could be committed by mistake.` };
  }
  if (status === "D") return;
  if (link) yield { message: "is a link to another file or repository. The diff only shows where it points, so check what's there." };
  if (TOOL_FILE.test(file)) yield { message: "tools can run what this file sets up by themselves: when the folder is opened, when a session starts, or on the next yarn or npm command. Check what it starts." };
  if (additions === null || /\.pdf$/i.test(file)) { // git takes some PDFs for text
    if (TEXT_FILE.test(file)) yield { message: "git can only show this file as binary, so the diff hides what changed in it." };
    return;
  }
  yield* lineFindings(from, to, file, additions);
  if (link) return;
  if (/(?:^|\/)package\.json$/.test(file)) yield* packageFindings(from, to, file, addedFiles);
  if (TASK_FILE.test(file)) yield* taskFindings(to, file);
}

// ── Reporting ────────────────────────────────────────────────────────────────

const printable = (text) => text.replace(/[\p{Cc}\p{Default_Ignorable_Code_Point}]/gu, "?");
const escapeData = (text) => text.replace(/%/g, "%25").replace(/\r/g, "%0D").replace(/\n/g, "%0A");
const escapeProperty = (text) => escapeData(text).replace(/:/g, "%3A").replace(/,/g, "%2C");
const inActions = process.env.GITHUB_ACTIONS === "true";

// In GitHub Actions a finding shows up in "Files changed", next to its line or at
// the top of the file. That is limited to 10 per step, so the log, which shows
// them all, names the file too.
function report({ file, line, note, message }) {
  const text = printable(`${file}${line ? `:${line}` : ""}: ${message}`);
  const place = `file=${escapeProperty(file)},line=${line || 1},title=Hidden code check`;
  console.log(inActions ? `::${note ? "notice" : "error"} ${place}::${escapeData(text)}` : `${note ? "note: " : ""}${text}`);
}

const [base, head] = process.argv.slice(2);
let count = 0;
try {
  if (!base || !head) throw new Error("usage: node check-pr-hidden-code.mjs <base> <head>");
  const start = git("merge-base", base, head).trim();
  const [from, to] = [base, head].map((commit) => git("rev-parse", "--verify", `${commit}^{commit}`).trim());
  const files = changedFiles(from, to);
  const addedFiles = files.filter((f) => f.status === "A").map((f) => f.file);
  const edited = new Set(changedFiles(start, to).map((f) => f.file)); // without what only main has changed since
  for (const changed of files) {
    for (const finding of findingsIn(changed, from, to, addedFiles, edited)) {
      report({ file: changed.file, ...finding });
      if (!finding.note) count += 1;
    }
  }
  console.log(count ? `Hidden code check: ${count} thing(s) to look at before merging.` : `Hidden code check: no matching patterns in ${files.length} changed file(s).`);
  process.exitCode = count ? 1 : 0;
} catch (error) {
  const reason = String(error.stderr || error.message).trim().split("\n")[0];
  const message = printable(`couldn't read the whole change, so someone needs to review it by hand. (${reason})`);
  console.log(inActions ? `::error title=Hidden code check::${escapeData(message)}` : `Hidden code check: ${message}`);
  process.exitCode = 2;
}
