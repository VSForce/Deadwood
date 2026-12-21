# GhostCode development plan

GhostCode is a local JS/TS static analyzer. The shared engine covers phases 0 and 1. The first VS Code and local MCP integrations use that engine today. Future phases still include broader analysis and editor work.

## Phase 0 · Reproducible workspace

- Use pnpm, strict TypeScript project references, Biome and Vitest. Keep the reusable engine independent of the terminal.
- Exercise a real core export through the built CLI, including an invalid invocation. Require clean build, typecheck, lint and tests.
- Distribute the source under the [MIT License](../LICENSE). Build core before CLI and use the workspace link for local runs. Keep npm publication disabled until package tarballs and clean installs have been verified.

## Phase 1 · First usable JS/TS scanner

1. Discover bounded, local source files. Apply default exclusions, nested gitignore rules and explicit path filters. Test that ignored files and symbolic links cannot enter analysis.
2. Parse an in-memory TypeScript program. Resolve imports and references, track public declarations, side effects and ambiguous edges. Model file, module and symbol relationships.
3. Walk the graph from known roots. Report only candidates, with locations, reasons, limitations, confidence and stable identities. Prefer omissions over uncertain positives when syntax or resolution is incomplete.
4. Exercise the compiled CLI on positive and clean fixture projects. Verify JSON and text, deterministic output, exit codes and meaningful errors. Run the checks on this workspace as well.

## First editor and MCP integrations

- The [VS Code extension](../apps/vscode/README.md) runs the engine in a cancellable worker. A sidebar and diagnostics show candidates for one local folder or its active file. Test the packaged VSIX in an isolated extension host.
- The [local MCP integration](../apps/mcp/README.md) exposes read-only scan and explain tools over stdio. Test real client connections, paging, stale IDs and launcher restrictions.
- Keep the older command-line adapter for development regression tests. Neither the VSIX nor the standalone MCP bundle includes that adapter.

## Planned work

| Phase | Scope | Verification target |
| --- | --- | --- |
| 2 | Python AST adapter, per-project configuration, suppressions, shared cancellation and caching | Preserve uncertain references, bound resources, and compare incremental results with full scans. |
| 3 | Agent Audit with explicit before and after snapshots | Separate new, resolved, unchanged and uncertain findings, including uncommitted edits. |
| 4 | Further VS Code coverage | Exercise multi-root changes, repeated saves and supported platforms. Verify CI packaging on clean machines. |
| 5 | Duplicate logic, dependencies, SARIF and framework support | Benchmark each rule on representative projects and document false positives. |

## Risks and boundaries

Dynamic loading, mixed configurations, framework discovery and external library consumers can hide references. Represent gaps explicitly. Avoid executing scanned code or loading repository plugins. Use a bounded initial workload and report limits. Defer Python, full configuration and suppression workflows, incremental caches, cross-client cancellation and session audits to the later phases in the design.
