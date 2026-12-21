import { realpathSync } from "node:fs";
import { isAbsolute, relative, sep } from "node:path";
import { Worker } from "node:worker_threads";
import type { Finding, Report, ScanOptions } from "@ghostcode/core";
import * as vscode from "vscode";

export function localFolders() {
  if (!vscode.workspace.isTrusted || vscode.env.remoteName) return [];
  return (vscode.workspace.workspaceFolders ?? []).filter((f) => f.uri.scheme === "file");
}

export function config(folder: vscode.WorkspaceFolder): ScanOptions {
  const settings = vscode.workspace.getConfiguration("ghostcode", folder.uri);
  const strings = (key: string) => {
    const items = settings.get<unknown>(key);
    return Array.isArray(items)
      ? items.filter((item): item is string => typeof item === "string" && item.length > 0)
      : [];
  };
  return { entries: strings("entryPoints"), exclude: strings("exclude") };
}

export function serverArgs(context: vscode.ExtensionContext, folder: vscode.WorkspaceFolder) {
  const options = config(folder);
  return [
    context.asAbsolutePath("dist/ghostcode-mcp.cjs"),
    folder.uri.fsPath,
    ...(options.entries ?? []).flatMap((item) => ["--entry", item]),
    ...(options.exclude ?? []).flatMap((item) => ["--exclude", item]),
  ];
}

export function relativeName(folder: vscode.WorkspaceFolder, uri: vscode.Uri) {
  return relative(folder.uri.fsPath, uri.fsPath).split(sep).join("/");
}

export function range(finding: Finding) {
  const { start, end } = finding.range;
  return new vscode.Range(start.line - 1, start.column - 1, end.line - 1, end.column - 1);
}

export function uriFor(folder: vscode.WorkspaceFolder, finding: Finding) {
  return vscode.Uri.joinPath(folder.uri, finding.path);
}

export async function navigate(folder: vscode.WorkspaceFolder, finding: Finding) {
  const uri = uriFor(folder, finding);
  try {
    const rel = relative(realpathSync(folder.uri.fsPath), realpathSync(uri.fsPath));
    if (isAbsolute(rel) || rel === ".." || rel.startsWith(`..${sep}`)) throw new Error();
    await vscode.window.showTextDocument(uri, { selection: range(finding), preview: true });
  } catch {
    void vscode.window.showWarningMessage("GhostCode could not open this location. Scan again.");
  }
}

export function publish(
  collection: vscode.DiagnosticCollection,
  folder: vscode.WorkspaceFolder,
  report: Report,
) {
  const groups = new Map<string, vscode.Diagnostic[]>();
  for (const f of report.findings) {
    const level =
      f.severity === "warning"
        ? vscode.DiagnosticSeverity.Warning
        : vscode.DiagnosticSeverity.Information;
    const d = new vscode.Diagnostic(
      range(f),
      `${f.title} (${f.confidence} confidence)\n${f.explanation}\n${f.suggestedAction}`,
      level,
    );
    d.source = "GhostCode";
    d.code = f.ruleId;
    const list = groups.get(f.path) ?? [];
    list.push(d);
    groups.set(f.path, list);
  }
  collection.clear();
  collection.set(
    [...groups].map(([path, items]) => [vscode.Uri.joinPath(folder.uri, path), items]),
  );
}

export function startScan(context: vscode.ExtensionContext, folder: vscode.WorkspaceFolder) {
  const worker = new Worker(context.asAbsolutePath("dist/worker.cjs"), {
    workerData: { root: folder.uri.fsPath, options: config(folder) },
    resourceLimits: { maxOldGenerationSizeMb: 768 },
  });
  let cancel = () => {};
  const result = new Promise<Report | undefined>((resolve, reject) => {
    const timeout = setTimeout(
      () => reject(new Error("Scan exceeded 90 seconds. Narrow the workspace.")),
      90000,
    );
    const stop = () => clearTimeout(timeout);
    cancel = () => {
      stop();
      resolve(undefined);
    };
    worker.once("message", ({ report, error }) => {
      stop();
      if (report) resolve(report);
      else reject(new Error(error));
    });
    worker.once("error", (err) => {
      console.error("GhostCode worker failed", err);
      stop();
      reject(new Error("The scan worker failed. Try excluding large directories."));
    });
    worker.once("exit", () => {
      stop();
      reject(new Error("Scan stopped before completion."));
    });
  }).finally(() => void worker.terminate());
  return { result, cancel };
}
