import { spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { Client } from "@modelcontextprotocol/client";
import { StdioClientTransport } from "@modelcontextprotocol/client/stdio";
import { afterEach, expect, it } from "vitest";
import { project } from "./project.js";

const serverPath = resolve("apps/mcp/dist/ghostcode-mcp.cjs");
const mixed = "tests/fixtures/mixed";
const clients = new Set<Client>();
afterEach(async () => {
  for (const client of clients) await client.close();
  clients.clear();
});

async function connect(root: string, ...options: string[]) {
  const client = new Client({ name: "ghostcode-integration", version: "1.0.0" });
  clients.add(client);
  const errors: Error[] = [];
  client.onerror = (error) => errors.push(error);
  await client.connect(
    new StdioClientTransport({ command: process.execPath, args: [serverPath, root, ...options] }),
  );
  const { tools } = await client.listTools();
  const call = (name: string, args: Record<string, unknown> = {}) =>
    client.callTool({ name, arguments: args });
  return { tools, call, errors };
}

it("requires an explicit MCP root and never prints a user interface to stdout", () => {
  const missing = spawnSync(process.execPath, [serverPath], { encoding: "utf8" });
  expect(missing.status).toBe(2);
  expect(missing.stdout).toBe("");
  expect(missing.stderr).toContain("workspace");
});

it("negotiates stdio, validates tool schemas and returns evidence on demand", async () => {
  const { tools, call, errors } = await connect(mixed);
  expect(tools.map((t) => t.name).sort()).toEqual(["ghostcode_explain", "ghostcode_scan"]);
  for (const tool of tools) {
    expect(tool.annotations?.readOnlyHint).toBe(true);
    expect(tool.outputSchema?.type).toBe("object");
  }
  const page = await call("ghostcode_scan", { limit: 1 });
  expect(page.structuredContent).toMatchObject({
    filesScanned: 5,
    coverage: "complete",
    total: 4,
    matched: 4,
    nextOffset: 1,
    counts: { "unused-import": 1, "unused-declaration": 2, "orphan-file": 1 },
    findings: [{ path: "src/legacy.js", ruleId: "orphan-file" }],
  });
  expect(JSON.stringify(page)).not.toContain("Scanned code must never run");
  expect(JSON.stringify(page)).not.toContain("suggestedAction");
  const next = await call("ghostcode_scan", { offset: 1, limit: 1 });
  expect(next.structuredContent).toMatchObject({
    findings: [{ subject: "stale", line: 1, column: 32 }],
  });
  const rows = (next.structuredContent as { findings: { id: string }[] }).findings;
  const detail = await call("ghostcode_explain", { id: rows[0]?.id });
  expect(detail.structuredContent).toMatchObject({
    finding: { subject: "stale", evidence: expect.any(Array), limitations: expect.any(Array) },
  });
  expect(errors).toEqual([]);
});

it("applies host filters and bounds output even for larger projects", async () => {
  const { call } = await connect(mixed, "--entry", "src/legacy.js");
  const result = await call("ghostcode_scan", { rule: "unused-declaration", limit: 0 });
  expect(result.structuredContent).toMatchObject({
    total: 3,
    matched: 2,
    findings: [],
    nextOffset: null,
  });
  for (const args of [{ limit: 500 }, { offset: -1 }, { root: ".." }, { rule: "other" }]) {
    const invalid = await call("ghostcode_scan", args).catch(() => ({ isError: true }));
    expect(invalid.isError).toBe(true);
  }
  expect((await call("ghostcode_scan")).structuredContent).toMatchObject({
    filesScanned: 5,
    total: 3,
  });
});

it("rescans changed files, reports stale identifiers and preserves partial coverage", async () => {
  const root = project({ "index.ts": "export {}; const old = 1;" });
  const { call } = await connect(root);
  const result = await call("ghostcode_scan");
  const old = (result.structuredContent as { findings: { id: string }[] }).findings[0];
  writeFileSync(join(root, "index.ts"), "import(name);");
  const changed = await call("ghostcode_scan");
  expect(changed.structuredContent).toMatchObject({
    total: 0,
    coverage: "partial",
    diagnostics: [{ code: "dynamic-import" }],
  });
  const missing = await call("ghostcode_explain", { id: old?.id });
  expect(missing.isError).toBe(true);
  expect(JSON.stringify(missing)).not.toContain(root);
});

it("keeps the configured project private in errors", async () => {
  const { call } = await connect(mixed, "--entry", "does-not-exist.ts");
  const bad = await call("ghostcode_scan");
  expect(bad.isError).toBe(true);
  expect(JSON.stringify(bad)).not.toContain("does-not-exist");
});
