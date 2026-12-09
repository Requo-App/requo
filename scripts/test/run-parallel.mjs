#!/usr/bin/env node
// Runs independent npm scripts with bounded concurrency, always executing
// every script even when an earlier one exits non-zero, and exits with the
// first non-zero status code in argument order (or 0 when they all pass).
// Output is buffered per script and printed whole on completion, so audit
// reports stay readable; ordering follows completion, not argument order.
//
// Usage: node scripts/test/run-parallel.mjs <script> [<script> ...]
// Example: node scripts/test/run-parallel.mjs audit:density audit:radius
import { spawn } from "node:child_process";
import process from "node:process";

const CONCURRENCY = 4;

const args = process.argv.slice(2);

if (args.length < 1) {
  process.stderr.write(
    `run-parallel: expected at least 1 npm script name, got ${args.length}.\n` +
      `Usage: node scripts/test/run-parallel.mjs <script> [<script> ...]\n`,
  );
  process.exit(2);
}

// Restrict script names to a safe character set so we can use `shell: true`
// (required on Windows, where npm is a `.cmd` shim that Node refuses to spawn
// directly) without opening a command-injection hole.
const NPM_SCRIPT_NAME_PATTERN = /^[A-Za-z0-9_][A-Za-z0-9:_\-.]*$/;

for (const scriptName of args) {
  if (!NPM_SCRIPT_NAME_PATTERN.test(scriptName)) {
    process.stderr.write(
      `run-parallel: refusing to run script with unsafe name "${scriptName}".\n` +
        `Allowed characters: letters, digits, and ":_-." (must start with a letter, digit, or underscore).\n`,
    );
    process.exit(2);
  }
}

function runNpmScript(scriptName) {
  return new Promise((resolve) => {
    const child = spawn(`npm run ${scriptName}`, {
      shell: true,
      env: process.env,
    });
    let output = "";
    child.stdout.on("data", (chunk) => {
      output += chunk;
    });
    child.stderr.on("data", (chunk) => {
      output += chunk;
    });
    child.on("error", (error) => {
      resolve({
        scriptName,
        code: 1,
        output: `${output}run-parallel: failed to spawn "npm run ${scriptName}": ${error.message}\n`,
      });
    });
    child.on("close", (code) => {
      resolve({
        scriptName,
        code: typeof code === "number" ? code : 1,
        output,
      });
    });
  });
}

const results = new Array(args.length);
let nextIndex = 0;

async function worker() {
  while (nextIndex < args.length) {
    const index = nextIndex;
    nextIndex += 1;
    const result = await runNpmScript(args[index]);
    results[index] = result;
    process.stdout.write(`\n=== ${result.scriptName} (exit ${result.code}) ===\n`);
    process.stdout.write(result.output);
  }
}

await Promise.all(
  Array.from({ length: Math.min(CONCURRENCY, args.length) }, () => worker()),
);

let exitCode = 0;
for (const result of results) {
  if (result.code !== 0 && exitCode === 0) {
    exitCode = result.code;
  }
}

process.exit(exitCode);
