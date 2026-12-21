import { symlinkSync } from "node:fs";
import { join } from "node:path";
import { scan } from "@ghostcode/core";
import { expect, it } from "vitest";
import { project } from "./project.js";

it("honors nested gitignore, negation, vendor/generated files and secret names", () => {
  const root = project({
    "index.ts": "import './src/keep.js';",
    ".gitignore": "ignored/\n*.skip.ts\n",
    "ignored/x.ts": "bad input",
    "a.skip.ts": "bad input",
    "src/.gitignore": "*.js\n!keep.js\n",
    "src/keep.js": "export {};",
    "src/drop.js": "bad input",
    "node_modules/lib/x.ts": "bad input",
    "dist/bundle.js": "bad input",
    "src/huge.generated.ts": "bad input",
    ".env.js": "bad input",
    "secrets.ts": "bad input",
    "src/vendor/lib.js": "bad input",
    "types.d.ts": "declare const data: string;",
  });
  expect(scan(root)).toMatchObject({ filesScanned: 2, coverage: "complete", findings: [] });
});

it("limits analysis to optional include/exclude patterns", () => {
  const root = project({
    "index.ts": "export {};",
    "src/a.js": "",
    "src/b.ts": "",
    "outside.js": "",
  });
  expect(scan(root, { include: ["src/**"], exclude: ["**/b.ts"] }).filesScanned).toBe(1);
});

it("does not traverse a directory link to external files", () => {
  const root = project({ "index.ts": "export {};" });
  const outside = project({ "external.ts": "export const = ;" });
  symlinkSync(outside, join(root, "link"), process.platform === "win32" ? "junction" : "dir");
  expect(scan(root).filesScanned).toBe(1);
});

it("warns and does not report orphans when oversized files are skipped", () => {
  const root = project({
    "index.js": "export {};",
    "big.ts": "a".repeat(1024 * 1024 + 1),
    "loose.ts": "export {};",
  });
  const report = scan(root);
  expect(report.coverage).toBe("partial");
  expect(report.diagnostics.map((d) => d.code)).toContain("limit");
  expect(report.findings).toEqual([]);
});
