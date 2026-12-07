const { execFileSync } = require("node:child_process");
const { readFileSync } = require("node:fs");

// Match the validator used by ubiquity/action-conventional-commits at b35d080.
const types = new Set(["feat", "fix", "docs", "style", "refactor", "test", "build", "perf", "ci", "chore", "revert", "merge", "update", "wip"]);
const exceptions = ["Merge ", "Revert ", "Update ", "Initial commit"];

const message =
  process.env.GITHUB_EVENT_NAME === "pull_request"
    ? execFileSync("git", ["log", "-1", "--format=%B", process.env.HEAD_SHA, "--"], { encoding: "utf8" })
    : JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH, "utf8")).commits?.at(-1)?.message;

if (message === undefined) {
  console.log("No commits to check in the push payload.");
} else {
  const type = message
    .split(":")[0]
    .toLowerCase()
    .replace(/\(\S*?\)/, "")
    .replace(/[^a-z]/g, "");
  if (exceptions.some((prefix) => message.startsWith(prefix)) || types.has(type)) {
    console.log("The latest commit message passed the Conventional Commits check.");
  } else {
    console.error("The latest commit message failed the Conventional Commits check.");
    process.exitCode = 1;
  }
}
