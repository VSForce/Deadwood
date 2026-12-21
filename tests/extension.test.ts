import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { Worker } from "node:worker_threads";
import type { Report } from "@deadwood/core";
import { expect, it } from "vitest";

function run(folder: string, entries: string[] = []) {
  const job = new Worker(resolve("apps/vscode/dist/worker.cjs"), {
    workerData: { root: resolve(folder), options: { entries } },
  });
  return new Promise<{ report?: Report; error?: string }>((done, fail) => {
    job.once("message", done);
    job.once("error", fail);
    job.once("exit", (code) => {
      if (code) fail(new Error(`Worker exited ${code}`));
    });
  });
}

it("ships the user supplied mark and MCP implementation with the editor", () => {
  const manifest = JSON.parse(readFileSync("apps/vscode/package.json", "utf8"));
  expect(manifest.contributes.views.deadwood[0].type).toBe("webview");
  expect(manifest.contributes.mcpServerDefinitionProviders[0].id).toBe("deadwood.local");
  expect(manifest.displayName).toBe("Deadwood");
  expect(manifest.icon).toBe("dist/deadwood.png");
  expect(
    readFileSync(`apps/vscode/${manifest.icon}`).equals(readFileSync("docs/assets/deadwood.png")),
  ).toBe(true);
  const container = manifest.contributes.viewsContainers.activitybar[0];
  expect(container).toMatchObject({ id: "deadwood", icon: "media/deadwood.svg" });
  expect(readFileSync(`apps/vscode/${container.icon}`, "utf8")).toContain("<svg");
  expect(
    readFileSync("apps/vscode/dist/deadwood-mcp.cjs").equals(
      readFileSync("apps/mcp/dist/deadwood-mcp.cjs"),
    ),
  ).toBe(true);
});

it("runs the editor worker off-thread with the same evidence as the core", async () => {
  const data = await run("tests/fixtures/mixed");
  expect(data.report).toEqual(JSON.parse(readFileSync("docs/examples/mixed.json", "utf8")));
  expect((await run("tests/fixtures/mixed", ["src/legacy.js"])).report?.findings).toHaveLength(3);
  expect((await run("tests/fixtures/clean")).report?.findings).toEqual([]);
});

it("does not leak absolute paths on worker failure", async () => {
  const result = await run("missing-directory");
  expect(result.error).toContain("Cannot scan");
  expect(result.error).not.toContain(process.cwd());
});
