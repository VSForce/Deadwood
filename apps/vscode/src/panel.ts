import { randomBytes } from "node:crypto";
import type { Report } from "@ghostcode/core";
import * as vscode from "vscode";

export interface PanelState {
  busy: boolean;
  workspace: string;
  notice: string;
  report?: Report;
}

export class Panel implements vscode.WebviewViewProvider {
  private view: vscode.WebviewView | undefined;
  constructor(
    private readonly base: vscode.Uri,
    private readonly state: () => PanelState,
  ) {}

  update() {
    if (this.view?.visible) void this.view.webview.postMessage(this.state());
  }

  resolveWebviewView(view: vscode.WebviewView) {
    this.view = view;
    const webview = view.webview;
    const media = vscode.Uri.joinPath(this.base, "media");
    const dist = vscode.Uri.joinPath(this.base, "dist");
    webview.options = { enableScripts: true, localResourceRoots: [media, dist] };
    const asset = (dir: vscode.Uri, name: string) =>
      webview.asWebviewUri(vscode.Uri.joinPath(dir, name));
    const nonce = randomBytes(16).toString("hex");
    const actions = new Set(["scan", "currentFile", "cancel", "clear", "copyMcp"]);
    const events = [
      view.onDidChangeVisibility(() => this.update()),
      webview.onDidReceiveMessage((msg) => {
        if (msg?.action === "ready") this.update();
        else if (msg?.action === "open" && typeof msg.id === "string")
          void vscode.commands.executeCommand("ghostcode.openFinding", msg.id);
        else if (actions.has(msg?.action))
          void vscode.commands.executeCommand(`ghostcode.${msg.action}`);
      }),
    ];
    view.onDidDispose(() => {
      for (const e of events) e.dispose();
      if (this.view === view) this.view = undefined;
    });
    webview.html = `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src ${webview.cspSource}; style-src ${webview.cspSource}; script-src 'nonce-${nonce}'">
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="stylesheet" href="${asset(media, "panel.css")}">
</head><body>
<header><img alt="" width="44" height="44" src="${asset(dist, "ghost.png")}">
<div><h1>GhostCode</h1><span id="folder"></span></div></header>
<div class="buttons"><button class="primary" id="scan">Scan workspace</button><button id="file">Current file</button></div>
<div role="status" aria-live="polite" id="status"></div>
<main id="results"></main>
<footer><button id="copy" title="Copy the local server settings for another MCP client">Copy MCP config</button><span>Local · read only</span></footer>
<script nonce="${nonce}" src="${asset(media, "panel.js")}"></script></body></html>`;
  }
}
