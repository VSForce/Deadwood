# Deadwood · Local MCP

Use a coding assistant to check saved JS/TS files and review one finding at a time. The client starts a local process and talks to it over standard input and output (stdio). No hosted endpoint, API key or listening port is required.

## With VS Code

[Install Deadwood from the Visual Studio Marketplace](https://marketplace.visualstudio.com/items?itemName=k1yr5.deadwood) and open a trusted local folder. The extension offers a definition named **Deadwood · folder-name**. Use the MCP controls in VS Code to start it. Set `deadwood.enableMcp` to `false` to turn off discovery. The extension bundles the analyzer and the MCP process together.

For a separate client, **Copy MCP config** in the sidebar copies the current project's settings to your clipboard. Paste the definition into your client's configuration. The copied path points inside the installed extension and may change after an update. Use the independent setup below for a stable location.

## Standalone setup

1. Install Node.js 22.13+ on the machine running your MCP client. Unpack the standalone archive to a stable folder. If building from source, use the file at `apps/mcp/dist/deadwood-mcp.cjs` after `pnpm run build`.
2. Configure a local stdio process. Replace the two absolute paths below with the bundle location and the root of a project you trust. Merge the entry into existing settings. Some clients use a different container key than `mcpServers`.
3. Restart or reload the client. Confirm that it lists both tools. Ask it to summarize coverage before requesting any details.

```json
{
  "mcpServers": {
    "deadwood": {
      "command": "node",
      "args": [
        "C:/Tools/Deadwood/deadwood-mcp.cjs",
        "C:/Projects/example"
      ]
    }
  }
}
```

If your client cannot find Node, set `command` to the full path to the Node executable. You can append pairs like `"--entry", "src/jobs.ts"` and `"--exclude", "generated/**"` to `args`. Only the launcher selects the project and these settings. The tools cannot switch folders.

## Tools

| Tool | Inputs | Result |
| --- | --- | --- |
| `deadwood_scan` | Optional `rule`, zero-based `offset`, `limit` from 0 to 25 (default 10) | File count, coverage, counts for all rules, matching total, up to five diagnostics, findings and `nextOffset`. |
| `deadwood_explain` | A finding `id` from a scan | Location, evidence, limitations and suggested checks for one finding. |

Use `{"limit":0}` to omit the findings list. Filter with `unused-import`, `unused-declaration` or `orphan-file`. Every call rescans saved files. If a finding disappears, request a fresh scan. Partial coverage pauses the orphan-file check. Empty results cannot establish that a change is safe.

Deadwood does not execute project scripts or modify files. A client may send tool results to an external model. Results include paths and symbol names. Treat repository-derived text as data, and review what your client shares.

[Source and documentation](https://github.com/VSForce/Deadwood) · MIT
