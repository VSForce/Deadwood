<p align="center">
  <img src="docs/assets/ghost.png" width="160" height="160" alt="GhostCode logo" />
</p>

<h1 align="center">GhostCode</h1>

<p align="center">
  <strong>Find code left behind after a refactor.</strong><br/>
  JavaScript &amp; TypeScript · VS Code extension · Local MCP
</p>

<p align="center">
  <a href="README.tr.md">Türkçe</a> · <a href="#quick-start">Quick start</a> · <a href="#read-a-real-scan">Example</a> · <a href="docs/PLAN.md">Roadmap</a> · <a href="LICENSE">MIT</a>
</p>

Does anything still load that old module? GhostCode follows imports and symbol references to flag **unused imports, unused declarations and files unreachable from known entry points**. Jump to the relevant line and see what the scanner checked before deciding what to change.

| Use GhostCode in | What you get |
| --- | --- |
| [VS Code](apps/vscode/README.md) | A sidebar, editor diagnostics, confidence levels and evidence for each finding. |
| [A local MCP client](apps/mcp/README.md) | A compact summary, filtered pages of findings and explanations on demand. |

Both use the same read-only analyzer. Scans run on your machine without an API key, model calls or a hosted service.

## Quick start

1. Obtain a GhostCode VSIX or [build it from this repository](#develop-and-contribute). In VS Code Desktop 1.105 or later, choose **Extensions → … → Install from VSIX…** and select the file.
2. Open a trusted local project folder. Save any edits and select the ghost icon in the Activity Bar.
3. Choose **Scan workspace**. Filter by name, rule or path. Select a finding to open the code, or expand its confidence label to review the evidence and limitations.

**Current file** resolves references across the folder and shows findings for the active file. For the example below, open [tests/fixtures/mixed](tests/fixtures/mixed) as the workspace folder.

## Read a real scan

The [mixed fixture](tests/fixtures/mixed) has five source files. Its [entry point](tests/fixtures/mixed/src/start.ts) calls `run`, loads `install.js` for side effects and imports `lazy.js` dynamically. GhostCode follows all three paths. It finds four candidates.

```mermaid
flowchart LR
    start["start.ts"] --> api["lib/api.ts"]
    start --> init["install.js"]
    start -.-> lazy["lazy.ts"]
    old["legacy.js"]
    style start fill:#65f6cb,color:#092220,stroke:#378675
    style old fill:#271e22,color:#ffbe8b,stroke:#f5ae78,stroke-dasharray:5 4
```

| Location | Candidate | Why it surfaced |
| --- | --- | --- |
| [legacy.js:1](tests/fixtures/mixed/src/legacy.js#L1) | `orphan-file` | No resolved path connects the entry point to this file. |
| [start.ts:1](tests/fixtures/mixed/src/start.ts#L1) | `unused-import` | The alias `stale` has no resolved use. The other alias, `run`, is called. |
| [start.ts:3](tests/fixtures/mixed/src/start.ts#L3) | `unused-declaration` | The local variable `spare` has no resolved references. |
| [start.ts:4](tests/fixtures/mixed/src/start.ts#L4) | `unused-declaration` | Nothing outside the function references `abandoned`. |

**What if a separate job runs `legacy.js`?** Add `src/legacy.js` to the **Ghostcode › Entry Points** setting (`ghostcode.entryPoints`) and rescan. The file is now reachable. The three unused bindings still need review.

Compare the [full example report](docs/examples/mixed.json) with the [clean fixture](tests/fixtures/clean), which has no findings and exercises JSX, type-only references, side effects and re-exports.

## How the scanner decides

1. **Select files.** Walk the directory, apply nested `.gitignore` rules, skip links and common build or dependency folders, then apply the requested filters.
2. **Resolve names.** The TypeScript Compiler API parses an in-memory view of the selected files. The scanner distinguishes local bindings, aliases, exports, references and calls.
3. **Trace reachability.** Start at recognized package entries, scripts, conventional paths and explicit roots. Walk the graph through static imports, re-exports, literal dynamic imports and direct `require` calls.
4. **Explain uncertainty.** A missing local module, syntax error, unknown dynamic load or missing root can produce partial coverage. GhostCode then withholds orphan findings and lowers confidence on remaining candidates.

> [!IMPORTANT]
> An unreferenced binding can still have initialization effects. A file can have external consumers. Check the evidence, inspect runtime entry points and run project tests before removing code.

## Local MCP

The extension offers one local MCP definition per trusted folder. The client starts the bundled process over standard input and output. No listening port or separate deployment is required. Turn off `ghostcode.enableMcp` to disable discovery.

For another client, use **Copy MCP config** in the sidebar or follow the [standalone setup](apps/mcp/README.md). The copied settings point to the installed extension and require Node.js 22.13+.

| Ask the agent to… | Tool call |
| --- | --- |
| Check coverage and totals without listing findings | `ghostcode_scan({"limit":0})` |
| List up to three unreachable files | `ghostcode_scan({"rule":"orphan-file","limit":3})` |
| Explain one result before proposing any deletion | `ghostcode_explain({"id":"<id from the scan>"})` |

Local analysis uses **zero model tokens**. A client may send tool results, including paths and symbol names, to its model. Starting with a summary and requesting evidence only when needed can reduce context. GhostCode does not measure usage or guarantee savings.

## Scope and limits

- **Supported today** — JS, JSX, TS, TSX, CJS, MJS, CTS and MTS. Declaration checks cover simple top-level variables, functions and classes. Import checks preserve bare side-effect imports and public re-exports.
- **Review carefully** — Dynamic loaders, reflection, plugins, automatically discovered routes and external consumers can hide references. Nested declarations, destructured bindings and methods are outside the current rules. Project references and inherited compiler settings are only partially understood.
- **Bounded inputs** — Up to 1 MiB per file, 32 MiB total input and 2,500 sources. These limits do not cap process memory or elapsed time.
- **Privacy** — Scans never execute repository code or install its dependencies. Reports contain paths and symbol names. Review them before sharing.
- **Planned** — Python and before/after session comparisons are on the [roadmap](docs/PLAN.md). GhostCode cannot attribute code to an AI, automatically delete files or prove removal is safe.

## Develop and contribute

Use Node.js 22.13+ and pnpm 11.18.0 to build from source. The commands below produce local files. No package registry or Marketplace publication is needed to use them.

```sh
git clone https://github.com/VSForce/GhostCode.git
cd GhostCode
pnpm install --frozen-lockfile
pnpm run verify
pnpm run package:vsix
```

- `dist/ghostcode.vsix` contains the editor extension, analyzer and local MCP runtime.
- `apps/mcp/dist/ghostcode-mcp.cjs` runs independently with Node.js. Keep `THIRD-PARTY-NOTICES.txt` and the MIT license with it.
- `verify` checks types, lint, builds and tests. Tests need permission to create a temporary directory link. The [VS Code host test](tests/host.cjs) runs separately.

The [core](packages/core/src) exposes a [typed report and graph](packages/core/src/types.ts). For false positives, include a minimal sanitized project, relevant settings and expected behavior.

[MIT License](LICENSE) · © 2026 VSForce and GhostCode contributors.
