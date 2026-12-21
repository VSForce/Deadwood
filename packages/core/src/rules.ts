import { createHash } from "node:crypto";
import { type AdapterResult, reachableFiles } from "./graph.js";
import type { Finding, RuleId, SourceRange } from "./types.js";

interface RuleContext extends AdapterResult {
  readonly entries: readonly string[];
  readonly partial: boolean;
}
type Rule = (context: Readonly<RuleContext>) => Finding[];

function identify(ruleId: RuleId, path: string, subject: string, range: SourceRange) {
  const ruleVersion = 1;
  const fingerprint = createHash("sha256")
    .update(JSON.stringify([ruleId, ruleVersion, path, subject]))
    .digest("hex");
  return {
    id: `${ruleId}-${fingerprint.slice(0, 16)}`,
    fingerprint,
    ruleId,
    ruleVersion,
    path,
    subject,
    range,
    suppressed: false,
  };
}

const unused: Rule = ({ bindings, partial }) => {
  const findings: Finding[] = [];
  for (const binding of bindings) {
    if (binding.exported || binding.references || !binding.eligible) continue;
    const imported = binding.kind === "import";
    const limitations = ["Runtime reflection and implicit framework use may not be visible."];
    if (binding.global)
      limitations.push("A script global could be used by a host page or an unscanned script.");
    if (partial) limitations.push("Scan coverage is partial. See diagnostics.");
    findings.push({
      ...identify(
        imported ? "unused-import" : "unused-declaration",
        binding.path,
        binding.name,
        binding.range,
      ),
      category: "dead-code",
      title:
        (imported ? "Possibly unused import: " : "Possibly unused declaration: ") + binding.name,
      explanation: "No reference from outside this binding was resolved in the scanned sources.",
      severity: "warning",
      confidence: partial || binding.global ? "medium" : "high",
      evidence: [
        `Top-level ${binding.kind} binding.`,
        "0 resolved references from other bindings or module code.",
        "No public export detected.",
      ],
      limitations,
      suggestedAction: imported
        ? "Review the binding and preserve any required module side effects."
        : "Review runtime consumers and initialization side effects before changing the declaration.",
    });
  }
  return findings;
};

const orphan: Rule = ({ entries, graph, partial }) => {
  if (partial || !entries.length) return [];
  const reached = reachableFiles(graph, entries);
  const inbound = new Map<string, number>();
  for (const { target } of graph.edges) {
    if (target?.startsWith("file:")) inbound.set(target, (inbound.get(target) ?? 0) + 1);
  }
  const findings: Finding[] = [];
  for (const file of graph.nodes) {
    if (file.kind !== "file" || reached.has(file.id)) continue;
    const start = { line: 1, column: 1 };
    findings.push({
      ...identify("orphan-file", file.path, file.path, { start, end: start }),
      category: "orphan-files",
      title: `Potential orphan file: ${file.path}`,
      explanation: "No resolved dependency path from a recognized entry point reaches this file.",
      severity: "info",
      confidence: "medium",
      evidence: [
        `Unreachable from all ${entries.length} roots listed in entryPoints.`,
        `Resolved inbound edges: ${inbound.get(file.id) ?? 0}.`,
      ],
      limitations: [
        "External consumers, framework discovery and unrecognized loaders can introduce other entry points.",
      ],
      suggestedAction:
        "Review the entry points and confirm whether this file is loaded externally.",
    });
  }
  return findings;
};

export function evaluate(context: RuleContext) {
  return [...unused(context), ...orphan(context)].sort((a, b) =>
    a.path < b.path
      ? -1
      : a.path > b.path
        ? 1
        : a.range.start.line - b.range.start.line || a.range.start.column - b.range.start.column,
  );
}
