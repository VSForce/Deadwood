import * as vscode from "vscode";
import { Panel, type PanelState } from "./panel.js";
import {
  localFolders,
  navigate,
  publish,
  relativeName,
  serverArgs,
  startScan,
} from "./workspace.js";

export function activate(context: vscode.ExtensionContext) {
  const { window, workspace, commands } = vscode;
  const state: PanelState = { busy: false, workspace: "", notice: "" };
  const panel = new Panel(context.extensionUri, () => state);
  const diagnostics = vscode.languages.createDiagnosticCollection("ghostcode");
  const changed = new vscode.EventEmitter<void>();
  let selected: vscode.WorkspaceFolder | undefined;
  let job: ReturnType<typeof startScan> | undefined;
  let debounce: NodeJS.Timeout | undefined;
  const command = (id: string, handler: (...args: unknown[]) => unknown) =>
    commands.registerCommand(`ghostcode.${id}`, handler);
  const folderFor = (uri?: vscode.Uri) => uri && workspace.getWorkspaceFolder(uri);
  const active = () => folderFor(window.activeTextEditor?.document.uri);
  async function choose() {
    const folders = localFolders();
    if (folders.length === 1) return folders[0];
    const folder = await window.showWorkspaceFolderPick({
      placeHolder: "Select the local folder to scan",
    });
    return folders.find((f) => f.uri.toString() === folder?.uri.toString());
  }

  function refresh() {
    state.busy = !!job;
    void commands.executeCommand("setContext", "ghostcode.busy", state.busy);
    panel.update();
  }
  function cancel() {
    clearTimeout(debounce);
    job?.cancel();
    job = undefined;
    state.notice = "Scan cancelled.";
    refresh();
  }
  function clear() {
    clearTimeout(debounce);
    job?.cancel();
    job = undefined;
    selected = undefined;
    diagnostics.clear();
    delete state.report;
    state.workspace = active()?.name ?? localFolders()[0]?.name ?? "";
    state.notice = localFolders().length ? "" : "Open a trusted local folder to begin.";
    refresh();
  }

  async function run(current = false, automatic?: vscode.WorkspaceFolder) {
    if (!localFolders().length) {
      clear();
      return undefined;
    }
    const document = window.activeTextEditor?.document;
    const folder =
      automatic ??
      (current ? active() : localFolders().length === 1 ? localFolders()[0] : await choose());
    if (!folder || (current && (!document || document.uri.scheme !== "file"))) {
      if (current) void window.showInformationMessage("Open a saved file inside the workspace.");
      return undefined;
    }
    if (!localFolders().some((f) => f.uri.toString() === folder.uri.toString())) return undefined;
    const file = current && document ? relativeName(folder, document.uri) : undefined;
    if (file && (!/\.[cm]?[jt]sx?$/.test(file) || document?.isDirty)) {
      void window.showInformationMessage("Save and select a JavaScript or TypeScript file first.");
      return undefined;
    }
    clear();
    selected = folder;
    state.workspace = file ?? folder.name;
    state.notice = "Scanning saved files…";
    const running = startScan(context, folder);
    job = running;
    refresh();
    try {
      const report = await running.result;
      if (!report || running !== job) return undefined;
      if (file) report.findings = report.findings.filter((f) => f.path === file);
      state.report = report;
      state.notice = file ? "Showing candidates for the current file only." : "";
      publish(diagnostics, folder, report);
      return report;
    } catch (error) {
      if (running === job) {
        state.notice = error instanceof Error ? error.message : "Could not scan the workspace.";
        void window.showErrorMessage(`GhostCode · ${state.notice}`);
      }
      return undefined;
    } finally {
      if (running === job) {
        job = undefined;
        refresh();
      }
    }
  }

  function servers() {
    if (!workspace.getConfiguration("ghostcode").get("enableMcp", true)) return [];
    return localFolders().map((folder) => {
      const definition = new vscode.McpStdioServerDefinition(
        `GhostCode · ${folder.name}`,
        process.execPath,
        serverArgs(context, folder),
        { ELECTRON_RUN_AS_NODE: "1" },
        context.extension.packageJSON.version,
      );
      definition.cwd = context.extensionUri;
      return definition;
    });
  }
  context.subscriptions.push(
    diagnostics,
    changed,
    window.registerWebviewViewProvider("ghostcode.findings", panel),
    command("scan", () => run()),
    command("currentFile", () => run(true)),
    command("cancel", cancel),
    command("clear", clear),
    command("openFinding", (id) => {
      const finding = state.report?.findings.find((f) => f.id === id);
      if (finding && selected) return navigate(selected, finding);
      return undefined;
    }),
    command("copyMcp", async () => {
      const folder = await choose();
      if (!folder) return;
      const config = {
        mcpServers: { ghostcode: { command: "node", args: serverArgs(context, folder) } },
      };
      await vscode.env.clipboard.writeText(JSON.stringify(config, null, 2));
      void window.showInformationMessage(
        "GhostCode MCP config copied. External clients need Node.js 22.13+.",
      );
    }),
    workspace.onDidChangeWorkspaceFolders(() => {
      clear();
      changed.fire();
    }),
    workspace.onDidChangeConfiguration((e) => {
      if (e.affectsConfiguration("ghostcode")) {
        clear();
        changed.fire();
      }
    }),
    workspace.onDidSaveTextDocument((doc) => {
      const folder = folderFor(doc.uri);
      if (!folder || doc.uri.scheme !== "file" || !/\.[cm]?[jt]sx?$/.test(doc.fileName)) return;
      if (workspace.getConfiguration("ghostcode", doc.uri).get("scanOnSave", false)) {
        clearTimeout(debounce);
        debounce = setTimeout(() => void run(false, folder), 650);
      } else if (selected === folder && state.report) {
        state.notice = "Saved files changed. Scan again to refresh.";
        diagnostics.delete(doc.uri);
        refresh();
      }
    }),
    new vscode.Disposable(() => {
      clearTimeout(debounce);
      job?.cancel();
    }),
  );
  if (vscode.lm?.registerMcpServerDefinitionProvider) {
    context.subscriptions.push(
      vscode.lm.registerMcpServerDefinitionProvider("ghostcode.local", {
        onDidChangeMcpServerDefinitions: changed.event,
        provideMcpServerDefinitions: servers,
      }),
    );
  }
  clear();
  return { servers, status: () => state.notice };
}
