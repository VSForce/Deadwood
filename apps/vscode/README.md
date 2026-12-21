# Deadwood

Find unused imports, unused declarations and files unreachable from known entry points in JavaScript and TypeScript projects. Deadwood shows the evidence for each candidate so you can decide what to keep.

## Review a project

1. Open a trusted local folder in VS Code Desktop. Save outstanding edits.
2. Select the Deadwood skull icon in the Activity Bar and choose **Scan workspace**. For results limited to the active file, choose **Current file**. Both actions check references across the folder.
3. Filter by name, path or rule. Select a finding to jump to its location. Expand the confidence label to review the evidence and limitations. The **Problems** view also lists findings.

Scans run in a separate worker. Use **Cancel scan** to stop a scan and **Clear** to remove the results. Remote and virtual workspaces are unsupported.

## Settings

| Setting | Default | Purpose |
| --- | --- | --- |
| `deadwood.scanOnSave` | `false` | Rescan the folder after saving a source file. |
| `deadwood.entryPoints` | `[]` | Add project-relative entry files such as a separate scheduled job. |
| `deadwood.exclude` | `[]` | Skip additional paths using gitignore-style patterns. |
| `deadwood.enableMcp` | `true` | Offer a local MCP definition for each trusted folder. |

## Local MCP

An MCP client can start the bundled analyzer over standard input and output. No hosting or HTTP port is required. Use **Copy MCP config** for an external client with Node.js 22.13+. See the [setup guide](https://github.com/VSForce/Deadwood/blob/main/apps/mcp/README.md).

- Ask for `deadwood_scan` with `{"limit":0}` to see coverage and totals. You can then request a short page of matching findings.
- Ask for `deadwood_explain` with one finding ID to see its evidence and suggested checks.

## Privacy and limits

The analyzer uses saved files and never executes project code or edits files. It makes no model calls. A connected client may forward paths and symbol names to its model.

When coverage is partial, the scanner pauses the unreachable-file check. Dynamic imports, external consumers and framework conventions may conceal real uses. Inspect initialization effects and run tests before removing code.

[Visual Studio Marketplace](https://marketplace.visualstudio.com/items?itemName=k1yr5.deadwood) · [Open VSX](https://open-vsx.org/extension/k1yr5/deadwood) · [Source](https://github.com/VSForce/Deadwood) · [Report an issue](https://github.com/VSForce/Deadwood/issues) · [MIT license](https://github.com/VSForce/Deadwood/blob/main/LICENSE)
