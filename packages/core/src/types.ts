export interface ScanOptions {
  readonly entries?: readonly string[];
  readonly include?: readonly string[];
  readonly exclude?: readonly string[];
}

export interface Position {
  line: number;
  column: number;
}
export interface SourceRange {
  start: Position;
  end: Position;
}
export type RuleId = "unused-import" | "unused-declaration" | "orphan-file";
export interface Finding {
  id: string;
  ruleId: RuleId;
  ruleVersion: number;
  category: "dead-code" | "orphan-files";
  fingerprint: string;
  subject: string;
  path: string;
  range: SourceRange;
  title: string;
  explanation: string;
  severity: "info" | "warning";
  confidence: "medium" | "high";
  evidence: string[];
  limitations: string[];
  suggestedAction: string;
  suppressed: boolean;
}

export interface Diagnostic {
  code:
    | "syntax"
    | "unresolved-import"
    | "dynamic-import"
    | "no-entry"
    | "limit"
    | "read"
    | "config"
    | "unsupported"
    | "link";
  path: string;
  message: string;
  position?: Position;
}

export interface GraphNode {
  id: string;
  kind: "file" | "module" | "symbol";
  path: string;
  name: string;
  range?: SourceRange;
}
export interface Edge {
  source: string;
  target: string | null;
  kind: "contains" | "imports" | "exports" | "dynamic" | "references" | "calls" | "unknown";
  position?: Position;
  resolution: "local" | "external" | "unresolved";
}
export interface DependencyGraph {
  readonly nodes: readonly GraphNode[];
  readonly edges: readonly Edge[];
}
export interface Report {
  schemaVersion: 1;
  analyzerVersion: string;
  filesScanned: number;
  entryPoints: string[];
  coverage: "complete" | "partial";
  diagnostics: Diagnostic[];
  findings: Finding[];
}
export interface Analysis {
  graph: DependencyGraph;
  report: Report;
}
export type Scanner = (root: string, options?: ScanOptions) => Report;
