import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { analyzeProject, scan } from "@ghostcode/core";
import { describe, expect, it } from "vitest";
import { project } from "./project.js";

const mixed = "tests/fixtures/mixed";
const clean = "tests/fixtures/clean";
describe("static analysis", () => {
  it("reports exactly the unused local alias, variable, function and unreachable module", () => {
    const report = scan(mixed);
    expect(report.schemaVersion).toBe(1);
    expect(report.coverage).toBe("complete");
    expect(report.entryPoints).toEqual(["src/start.ts"]);
    expect(report.filesScanned).toBe(5);
    expect(report.findings.map((f) => [f.ruleId, f.subject])).toEqual([
      ["orphan-file", "src/legacy.js"],
      ["unused-import", "stale"],
      ["unused-declaration", "spare"],
      ["unused-declaration", "abandoned"],
    ]);
    expect(report.findings[1]).toMatchObject({
      path: "src/start.ts",
      range: { start: { line: 1, column: 32 }, end: { line: 1, column: 37 } },
      confidence: "high",
      severity: "warning",
      suppressed: false,
      ruleVersion: 1,
    });
    for (const f of report.findings) {
      expect(f.evidence.length).toBeGreaterThan(0);
      expect(f.limitations.length).toBeGreaterThan(0);
      expect(f.fingerprint).toMatch(/^[a-f0-9]{64}$/);
      expect(f.suggestedAction).toMatch(/review/i);
    }
    expect(scan(mixed)).toEqual(report);
  });

  it("exposes typed file/module/symbol nodes and call and dependency edges", () => {
    const { graph } = analyzeProject(mixed);
    expect(new Set(graph.nodes.map((n) => n.kind))).toEqual(new Set(["file", "module", "symbol"]));
    expect(graph.edges).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ kind: "imports", target: "file:src/lib/api.ts" }),
        expect.objectContaining({ kind: "dynamic", target: "file:src/lazy.ts" }),
        expect.objectContaining({ kind: "calls" }),
        expect.objectContaining({ kind: "references" }),
      ]),
    );
    const ids = new Set(graph.nodes.map((n) => n.id));
    for (const edge of graph.edges) {
      expect(ids.has(edge.source)).toBe(true);
      if (edge.target) expect(ids.has(edge.target)).toBe(true);
    }
  });

  it("keeps JSX, type-only uses, test files, public exports, re-exports and side effects", () => {
    expect(scan(clean)).toMatchObject({ filesScanned: 5, findings: [], coverage: "complete" });
  });

  it("distinguishes shadowing, shorthand references and self-recursion", () => {
    const root = project({
      "index.js": `import { foo } from "./mod.js";
        const kept = 2;
        export const values = { kept };
        export function f(foo) { return foo; }
        function loop() { return loop(); }
        class Unused {}`,
      "mod.js": "export const foo = 1;",
    });
    expect(scan(root).findings.map((f) => f.subject)).toEqual(["foo", "loop", "Unused"]);
  });

  it("follows require and literal import, but finds a disconnected cycle", () => {
    const root = project({
      "index.cjs": "require('./a.cjs'); import('./b.mjs');",
      "a.cjs": "module.exports = 1;",
      "b.mjs": "export const b = 1;",
      "x.js": "import './y.js';",
      "y.js": "import './x.js';",
    });
    expect(scan(root).findings.map((f) => f.subject)).toEqual(["x.js", "y.js"]);
  });

  it("never assumes a missing entry point and accepts explicit roots", () => {
    const root = project({ "tool.ts": "export {};", "other.ts": "export {};" });
    const report = scan(root);
    expect(report.findings).toEqual([]);
    expect(report.diagnostics.map((d) => d.code)).toContain("no-entry");
    expect(scan(root, { entries: ["tool.ts"] }).findings.map((f) => f.subject)).toEqual([
      "other.ts",
    ]);
    expect(() => scan(root, { entries: ["missing.ts"] })).toThrow(/entry/i);
  });

  it("recognizes public package and simple script entry points without running scripts", () => {
    const root = project({
      "package.json": JSON.stringify({
        exports: { ".": "./api.js", "./sub": { import: "./sub.js" } },
        bin: { tool: "./tool.js" },
        scripts: { start: "node run.js" },
      }),
      "api.js": "export {};",
      "sub.js": "export {};",
      "tool.js": "export {};",
      "run.js": "throw Error('never execute')",
    });
    expect(scan(root).entryPoints).toEqual(["api.js", "run.js", "sub.js", "tool.js"]);
    expect(scan(root).findings).toEqual([]);
  });

  it.each([
    ["import(name)", "dynamic-import"],
    ["import './missing.js';", "unresolved-import"],
    ["export const = ;", "syntax"],
  ])("marks partial analysis and withholds orphans for %s", (source, code) => {
    const root = project({ "index.ts": source, "other.js": "export {};" });
    const report = scan(root);
    expect(report.coverage).toBe("partial");
    expect(report.diagnostics.map((d) => d.code)).toContain(code);
    expect(report.findings).toEqual([]);
  });

  it("keeps stable identities when lines move and distinguishes different files", () => {
    const source = "export {}; const debug = false;";
    const root = project({ "index.ts": source, "extra.ts": source });
    const before = scan(root).findings;
    const ids = before.map((f) => f.fingerprint);
    expect(new Set(ids).size).toBe(3);
    writeFileSync(join(root, "index.ts"), `\n\n${source}`);
    expect(scan(root).findings.map((f) => f.fingerprint)).toEqual(ids);
  });
});
