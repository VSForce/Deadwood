import { execFileSync, spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { VERSION } from "@ghostcode/core";
import { describe, expect, it } from "vitest";

const cli = "apps/cli/dist/index.js";

describe("compiled workspace", () => {
  it("prints the core package version through the compiled CLI", () => {
    const version = JSON.parse(readFileSync("packages/core/package.json", "utf8")).version;
    expect(VERSION).toBe(version);
    expect(execFileSync(process.execPath, [cli, "--version"], { encoding: "utf8" }).trim()).toBe(
      version,
    );
  });

  it("rejects unknown commands on stderr", () => {
    const result = spawnSync(process.execPath, [cli, "not-a-command"], { encoding: "utf8" });
    expect(result.status).toBe(2);
    expect(result.stdout).toBe("");
    expect(result.stderr).toContain("Usage");
  });
});
