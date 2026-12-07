const { execFileSync } = require("node:child_process");
const { appendFileSync, lstatSync, readFileSync } = require("node:fs");

const { BASE_SHA, GITHUB_EVENT_NAME, GITHUB_OUTPUT, HEAD_SHA } = process.env;
const pullRequest = GITHUB_EVENT_NAME === "pull_request";

// These settings keep spelling local to each document. Fall back to the full
// command if a future config adds custom imports or other settings.
const perFileSettings = new Set(["$schema", "version", "ignorePaths", "useGitignore", "language", "words", "dictionaries", "import", "ignoreRegExpList"]);
const packageDictionaries = new Set(["@cspell/dict-typescript/cspell-ext.json", "@cspell/dict-node/cspell-ext.json", "@cspell/dict-software-terms"]);
const ordinaryFile = /^(?:(?:README|ci-optimization-report)\.md|src\/(?:[\w-][\w.-]*\/)*[\w-][\w.-]*\.ts)$/;

function classify() {
  if (!BASE_SHA || /^0+$/.test(BASE_SHA) || !HEAD_SHA) {
    return { spelling: "full" };
  }

  const range = pullRequest ? ["--merge-base", BASE_SHA, HEAD_SHA] : [BASE_SHA, HEAD_SHA];
  const paths = execFileSync("git", ["diff", "--name-only", "-z", "--no-renames", ...range, "--"], {
    encoding: "utf8",
  })
    .split("\0")
    .filter(Boolean);
  if (paths.length === 0) {
    return { spelling: "none" };
  }

  const manifest = JSON.parse(readFileSync("package.json", "utf8"));
  const config = JSON.parse(readFileSync(".cspell.json", "utf8"));
  if (
    Object.hasOwn(manifest, "cspell") ||
    manifest.scripts?.["format:cspell"] !== "cspell **/*" ||
    Object.keys(config).some((key) => !perFileSettings.has(key)) ||
    config.import?.some((entry) => !packageDictionaries.has(entry))
  ) {
    return { spelling: "full" };
  }

  const files = paths.filter((path) => path !== "yarn-error.log" || !config.ignorePaths?.includes("**/*.log"));
  if (files.length === 0) {
    return { spelling: "none" };
  }
  if (!pullRequest || files.some((path) => !ordinaryFile.test(path) || !lstatSync(path, { throwIfNoEntry: false })?.isFile())) {
    return { spelling: "full" };
  }

  const list = JSON.stringify(files);
  return list.length <= 100_000 ? { spelling: "changed", files: list } : { spelling: "full" };
}

let result;
try {
  result = classify();
} catch {
  console.log("Could not determine spelling inputs. Running the full check.");
  result = { spelling: "full" };
}

appendFileSync(GITHUB_OUTPUT, `spelling=${result.spelling}\nfiles=${result.files ?? ""}\n`);
