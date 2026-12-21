<p align="center">
  <img src="docs/assets/ghost.png" width="160" height="160" alt="GhostCode logo" />
</p>

<h1 align="center">GhostCode</h1>

<p align="center">
  <strong>Find the code your AI left behind.</strong><br/>
  Local static analysis for JavaScript and TypeScript
</p>

<p align="center">
  <a href="README.tr.md">Türkçe</a> · <a href="#quick-start">Quick start</a> · <a href="#read-a-real-scan">Example</a> · <a href="docs/PLAN.md">Roadmap</a> · <a href="LICENSE">MIT</a>
</p>

After a refactor, the new entry point works. Does anything still load the old module? GhostCode follows imports and symbol references to find code worth reviewing. Each finding includes a source location, evidence, confidence, limitations and a suggested check.

**The CLI runs locally.** It needs no API key, makes no model calls and leaves the scanned project untouched. It works on human-written and AI-assisted code alike.

## Quick start

Use Node.js 22.13+ and pnpm 11.18.0. Run these commands in a terminal. The first install may need network access.

```sh
git clone https://github.com/VSForce/GhostCode.git
cd GhostCode
pnpm install --frozen-lockfile
pnpm run build
node apps/cli/dist/index.js scan tests/fixtures/mixed
```

To scan your own repository, replace the last argument with its directory. Run the CLI from the GhostCode checkout.

```sh
node apps/cli/dist/index.js scan ../my-app --entry src/start.ts
node apps/cli/dist/index.js scan ../my-app --exclude "examples/**" --format json
```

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

**What if a separate job runs `legacy.js`?** Add it as a second entry point and scan again.

```sh
node apps/cli/dist/index.js scan tests/fixtures/mixed --entry src/legacy.js
```

```text
GhostCode · 5 files · 3 candidates · complete coverage
Entry points: src/legacy.js, src/start.ts
```

Only the orphan finding disappears. The three unused bindings still need review. The [clean fixture](tests/fixtures/clean) produces zero candidates and exercises JSX, type-only references, side effects and re-exports.

## How the scanner decides

1. **Select files.** Walk the directory, apply nested `.gitignore` rules, skip links and common build or dependency folders, then apply the requested filters.
2. **Resolve names.** The TypeScript Compiler API parses an in-memory view of the selected files. The scanner distinguishes local bindings, aliases, exports, references and calls.
3. **Trace reachability.** Start at recognized package entries, scripts, conventional paths and explicit roots. Walk the graph through static imports, re-exports, literal dynamic imports and direct `require` calls.
4. **Explain uncertainty.** A missing local module, syntax error, unknown dynamic load or missing root can produce partial coverage. GhostCode then withholds orphan findings and lowers confidence on remaining candidates.

> [!IMPORTANT]
> An unreferenced binding can still have initialization effects. A file can have external consumers. Check the evidence, inspect runtime entry points and run project tests before removing code.

## Using GhostCode with a coding agent

The local scan consumes **zero model tokens**. Give the agent a short list of findings and the relevant files to narrow its review. Sharing an entire JSON report can add context, especially on small projects. GhostCode does not measure token usage, alter an agent's context or guarantee savings.

A useful review prompt for the example above is *“Check whether a package script or an external job runs `src/legacy.js`. Explain the evidence before proposing any deletion.”*

## CLI and reports

| Option | Behavior |
| --- | --- |
| `scan [directory]` | Scan a directory. Defaults to the current working directory. |
| `--entry path` | Add a source path relative to the scan root. Automatic roots remain active. |
| `--include pattern`, `--exclude pattern` | Narrow the file set using quoted gitignore-style patterns. Filters and entries are repeatable. |
| `--format text\|json` | Print human-readable text by default or a single JSON document on stdout. |
| `--help`, `--version` | Show usage or the installed version. |

Exit code `0` includes scans with findings or partial coverage. Check `coverage` and `diagnostics` before interpreting empty results. A scan error returns `1` and invalid arguments return `2`. Errors go to stderr.

<details>
<summary><strong>Inspect the JSON contract and the reusable core</strong></summary>

The [complete example report](docs/examples/mixed.json) was generated by the CLI. Schema v1 uses root-relative paths, one-based line and column positions and an exclusive end position. A finding's fingerprint stays stable across line shifts. Moving a file or renaming a symbol can change it.

```ts
import { analyzeProject, scan } from "@ghostcode/core";

const report = scan("tests/fixtures/mixed");
const { graph } = analyzeProject("tests/fixtures/clean");
```

The [core](packages/core/src) returns the [typed report and graph](packages/core/src/types.ts) independently of the [CLI](apps/cli/src). The graph distinguishes local, external and unresolved edges.

</details>

## Scope and limits

- **Supported today** — JS, JSX, TS, TSX, CJS, MJS, CTS and MTS. Declaration checks cover simple top-level variables, functions and classes. Import checks preserve bare side-effect imports and public re-exports.
- **Review carefully** — Dynamic loaders, reflection, plugins, automatically discovered routes and external consumers can hide references. Nested declarations, destructured bindings and methods are outside the current rules. Project references and inherited compiler settings are only partially understood.
- **Bounded inputs** — Up to 1 MiB per file, 32 MiB total input and 2,500 sources. These limits do not cap process memory or elapsed time.
- **Privacy** — Scans never execute repository code or install its dependencies. Reports contain paths and symbol names. Review them before sharing.
- **Planned** — Python, session comparisons and a VS Code extension are on the [roadmap](docs/PLAN.md). This version cannot attribute code to an AI, automatically delete files or prove that removal is safe.

## Develop and contribute

Run `pnpm run verify` for type checking, linting, a build and the test suite. Tests use temporary projects and require permission to create a directory link. To report a false positive, include a minimal sanitized project, the scan command, expected behavior and the observed diagnostic. Regression tests for both positive and clean cases are welcome.

[MIT License](LICENSE) · © 2026 VSForce and GhostCode contributors.
