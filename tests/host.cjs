const assert = require("node:assert/strict");
const fs = require("node:fs");
const vscode = require("vscode");

exports.run = async () => {
  const { publisher, name } = require("../apps/vscode/package.json");
  const id = `${publisher}.${name}`;
  const extension = vscode.extensions.getExtension(id);
  assert.ok(extension, `Missing extension: ${id}`);
  const api = await extension.activate();
  const root = vscode.workspace.workspaceFolders[0].uri;
  const start = vscode.Uri.joinPath(root, "src", "start.ts");
  await vscode.commands.executeCommand("deadwood.findings.focus");
  const report = await vscode.commands.executeCommand("deadwood.scan");
  assert.ok(
    report,
    JSON.stringify({
      messages: api.status(),
      trusted: vscode.workspace.isTrusted,
      remote: vscode.env.remoteName,
      root: root.scheme,
    }),
  );
  assert.equal(report.findings.length, 4);
  const diagnostics = () =>
    vscode.languages.getDiagnostics(start).filter((d) => d.source === "Deadwood");
  assert.equal(diagnostics().length, 3);
  assert.equal(diagnostics()[0].range.start.character, 31);
  await vscode.commands.executeCommand("deadwood.openFinding", report.findings[1].id);
  assert.equal(vscode.window.activeTextEditor.document.uri.toString(), start.toString());
  assert.equal(vscode.window.activeTextEditor.selection.start.character, 31);
  const file = await vscode.commands.executeCommand("deadwood.currentFile");
  assert.equal(file.findings.length, 3);
  const definitions = api.servers();
  assert.equal(definitions.length, 1);
  assert.equal(definitions[0].args[1], root.fsPath);
  assert.ok(fs.existsSync(definitions[0].args[0]));
  const { Client } = require("@modelcontextprotocol/client");
  const { StdioClientTransport } = require("@modelcontextprotocol/client/stdio");
  const client = new Client({ name: "deadwood-host", version: "1.0.0" });
  const { command, args, env, cwd } = definitions[0];
  try {
    await client.connect(new StdioClientTransport({ command, args, env, cwd: cwd.fsPath }));
    await client.listTools();
    const data = await client.callTool({ name: "deadwood_scan", arguments: { limit: 0 } });
    assert.equal(data.structuredContent.total, 4);
  } finally {
    await client.close();
  }
  await vscode.commands.executeCommand("deadwood.clear");
  assert.equal(diagnostics().length, 0);
  const running = vscode.commands.executeCommand("deadwood.scan");
  await vscode.commands.executeCommand("deadwood.cancel");
  assert.equal(await running, undefined);
  assert.equal(diagnostics().length, 0);
  console.log("Deadwood extension host checks passed");
  if (process.env.DEADWOOD_TEST_RESULT)
    fs.writeFileSync(
      process.env.DEADWOOD_TEST_RESULT,
      JSON.stringify({
        workspace: report.findings.length,
        file: file.findings.length,
        location: "1:32",
        cleared: true,
        cancelled: true,
        mcp: definitions[0].label,
      }),
    );
};
