import { analyzeProject, scan } from "@ghostcode/core";
import { expect, it } from "vitest";
import { project } from "./project.js";

it("maps built package exports and package-local entry conventions back to source", () => {
  const root = project({
    "packages/a/package.json": '{"exports":"./dist/api.js"}',
    "packages/a/src/api.ts": "export const value = 1;",
    "packages/b/package.json": "{}",
    "packages/b/src/main.ts": "export {};",
    "packages/b/src/other.ts": "export {};",
  });
  const report = scan(root);
  expect(report.entryPoints).toEqual(["packages/a/src/api.ts", "packages/b/src/main.ts"]);
  expect(report.findings.map((f) => f.subject)).toEqual(["packages/b/src/other.ts"]);
});

it("connects a renamed call to its original definition", () => {
  const { graph } = analyzeProject("tests/fixtures/mixed");
  expect(graph.edges).toContainEqual(
    expect.objectContaining({
      source: "module:src/start.ts",
      target: "symbol:src/lib/api.ts#active",
      kind: "calls",
      position: { line: 6, column: 1 },
    }),
  );
});

it("keeps imports used only in JSDoc annotations", () => {
  const root = project({
    "index.js":
      "import { User } from './models.js';\n/** @param {User} user */\nexport const read = user => user.name;",
    "models.js": "export class User {}",
  });
  expect(scan(root).findings).toEqual([]);
});

it("counts references between plain script files, including triple slash declarations", () => {
  const root = project({
    "index.ts": '/// <reference path="./setup.ts" />\nrun();',
    "setup.ts": "globalThis.setup = true;",
    "util.ts": "function run() {}",
  });
  expect(scan(root)).toMatchObject({ coverage: "complete", findings: [] });
});

it("treats a glob loader as an unknown edge and lowers confidence", () => {
  const root = project({
    "index.ts": "const notUsed = 1; export const pages = import.meta.glob('./plugins/*.ts');",
    "plugins/extension.ts": "export {};",
  });
  const { graph, report } = analyzeProject(root);
  expect(report.coverage).toBe("partial");
  expect(graph.edges).toContainEqual(
    expect.objectContaining({ kind: "unknown", resolution: "unresolved" }),
  );
  expect(report.findings).toMatchObject([{ subject: "notUsed", confidence: "medium" }]);
});

it("does not mark a decorated service, an imported re-export or an ambient name as unused", () => {
  const root = project({
    "index.ts": `import { init } from "./init";
      export { init as activate };
      declare const feature: string;
      @register()
      class Service {}`,
    "init.ts": "export function init(){}",
  });
  expect(scan(root).findings).toEqual([]);
});

it("does not infer high confidence for a classic script's global declaration", () => {
  const root = project({ "index.js": "function handler() {}" });
  expect(scan(root).findings).toMatchObject([{ subject: "handler", confidence: "medium" }]);
});

it("reports a local parse failure without losing valid independent findings", () => {
  const root = project({
    "index.ts": "export const = ;",
    "other.ts": "export {}; const old = false;",
  });
  const report = scan(root);
  expect(report.coverage).toBe("partial");
  expect(report.findings).toMatchObject([{ subject: "old", confidence: "medium" }]);
  expect(report.diagnostics[0]?.position?.line).toBe(1);
});

it("isolates an excessively nested syntax tree", () => {
  const root = project({
    "index.ts": `${"(".repeat(12000)}1${")".repeat(12000)}`,
    "other.ts": "export {}; const old = 1;",
  });
  expect(scan(root)).toMatchObject({
    coverage: "partial",
    findings: [{ subject: "old", confidence: "medium" }],
  });
});

it("keeps missing configured aliases distinct from external packages", () => {
  const root = project({
    "tsconfig.json": '{ "compilerOptions": { "paths": { "@app/*": ["./src/*"] } } }',
    "index.ts": 'import "@app/missing"; import "react";',
  });
  const { graph, report } = analyzeProject(root);
  expect(report.diagnostics.map((d) => d.code)).toEqual(["unresolved-import"]);
  expect(graph.edges.some((e) => e.resolution === "external")).toBe(true);
});
