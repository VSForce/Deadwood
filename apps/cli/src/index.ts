#!/usr/bin/env node
import { type Report, scan, VERSION } from "@ghostcode/core";

const usage = `Usage: ghostcode scan [path] [--format text|json] [--entry file] [--include pattern] [--exclude pattern]
       ghostcode --version | --help

Scan a local JS/TS directory. Entry paths are root-relative and additive.
Repeat --entry, --include or --exclude to supply multiple values.
Path filters use gitignore patterns. Quote them to prevent shell expansion.`;

class UsageError extends Error {}

function parse(args: string[]) {
  if (args[0] !== "scan") throw new UsageError("Expected a scan command.");
  let root: string | undefined;
  let format = "text";
  const options = { entries: [] as string[], include: [] as string[], exclude: [] as string[] };
  for (let i = 1; i < args.length; i++) {
    const arg = args[i];
    if (!arg) throw new UsageError("Empty argument.");
    if (!arg.startsWith("-") && !root) {
      root = arg;
      continue;
    }
    const value = args[++i];
    if (!value || value.startsWith("--"))
      throw new UsageError(`Unexpected or incomplete argument: ${arg}`);
    switch (arg) {
      case "--format":
        if (value !== "json" && value !== "text") throw new UsageError("Choose text or json.");
        format = value;
        break;
      case "--entry":
        options.entries.push(value);
        break;
      case "--include":
        options.include.push(value);
        break;
      case "--exclude":
        options.exclude.push(value);
        break;
      default:
        throw new UsageError(`Unknown argument: ${arg}`);
    }
  }
  return { root: root ?? ".", format, options };
}

function printable(value: string) {
  return value.replace(/\p{Cc}/gu, (c) => (c === "\n" ? c : " "));
}

function textReport(report: Report) {
  const lines = [
    `GhostCode · ${report.filesScanned} files · ${report.findings.length} candidates · ${report.coverage} coverage`,
    `Entry points: ${report.entryPoints.join(", ") || "none"}`,
  ];
  for (const d of report.diagnostics) {
    const at = d.position ? `:${d.position.line}:${d.position.column}` : "";
    lines.push(`[${d.code}] ${d.path}${at}  ${d.message}`);
  }
  for (const f of report.findings) {
    const { line, column } = f.range.start;
    lines.push(
      "",
      `${f.path}:${line}:${column}  ${f.title} [${f.ruleId}, ${f.confidence} confidence]`,
      `  ${f.explanation}`,
      `  ${f.evidence.join(" ")}`,
      `  ${f.suggestedAction}`,
    );
  }
  return printable(lines.join("\n"));
}

function main(args: string[]) {
  if (args.length === 1 && ["--version", "-v"].includes(args[0] ?? "")) return console.log(VERSION);
  if (args.length === 1 && ["--help", "-h"].includes(args[0] ?? "")) return console.log(usage);
  const { root, format, options } = parse(args);
  const report = scan(root, options);
  console.log(format === "json" ? JSON.stringify(report, null, 2) : textReport(report));
}

try {
  main(process.argv.slice(2));
} catch (error) {
  console.error(printable(error instanceof Error ? error.message : "Scan failed."));
  if (error instanceof UsageError) console.error(usage);
  process.exitCode = error instanceof UsageError ? 2 : 1;
}
