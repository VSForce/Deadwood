import { spawnSync } from "node:child_process";
import { expect, it } from "vitest";

function cli(...args: string[]) {
  return spawnSync(process.execPath, ["apps/cli/dist/index.js", ...args], { encoding: "utf8" });
}

it("writes a single JSON document and exits successfully with findings", () => {
  const result = cli("scan", "tests/fixtures/mixed", "--format", "json");
  expect(result.status).toBe(0);
  expect(result.stderr).toBe("");
  expect(JSON.parse(result.stdout).findings).toHaveLength(4);
  expect(result.stdout).not.toContain(process.cwd());
  expect(result.stdout).not.toContain("Scanned code must never run");
});

it("prints a human-readable file position and reason", () => {
  const result = cli("scan", "tests/fixtures/mixed");
  expect(result.status).toBe(0);
  expect(result.stdout).toContain("src/start.ts:1:32");
  expect(result.stdout).toContain("stale");
});

it("passes repeated entries and path filters to the engine", () => {
  const result = cli(
    "scan",
    "tests/fixtures/mixed",
    "--format",
    "json",
    "--include",
    "src/**",
    "--exclude",
    "src/legacy.js",
    "--entry",
    "src/lazy.ts",
    "--entry",
    "src/install.js",
  );
  expect(result.status).toBe(0);
  const report = JSON.parse(result.stdout);
  expect(report.entryPoints).toEqual(["src/install.js", "src/lazy.ts", "src/start.ts"]);
  expect(report.filesScanned).toBe(4);
  expect(report.findings).toHaveLength(3);
});

it("handles bad options and missing directories separately", () => {
  expect(cli("scan", "--format", "invalid").status).toBe(2);
  const missing = cli("scan", "tests/missing", "--format", "json");
  expect(missing.status).toBe(1);
  expect(missing.stdout).toBe("");
  expect(missing.stderr).not.toBe("");
});
