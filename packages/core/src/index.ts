import { discover } from "./discovery.js";
import { entryPoints } from "./entries.js";
import { analyzeJavaScript } from "./graph.js";
import { evaluate } from "./rules.js";
import type { Analysis, Scanner, ScanOptions } from "./types.js";

export type * from "./types.js";
export const VERSION = "0.1.0";

export function analyzeProject(root: string, options: ScanOptions = {}): Analysis {
  const workspace = discover(root, options);
  const entries = entryPoints(workspace, options.entries);
  const adapter = analyzeJavaScript(workspace);
  const partial = workspace.diagnostics.length > 0;
  return {
    graph: adapter.graph,
    report: {
      schemaVersion: 1,
      analyzerVersion: VERSION,
      filesScanned: workspace.sources.size,
      entryPoints: entries,
      coverage: partial ? "partial" : "complete",
      diagnostics: workspace.diagnostics,
      findings: evaluate({ ...adapter, entries, partial }),
    },
  };
}

export const scan: Scanner = (root, options) => analyzeProject(root, options).report;
