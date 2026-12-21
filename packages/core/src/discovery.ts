import { lstatSync, opendirSync, readFileSync, realpathSync } from "node:fs";
import { join } from "node:path";
import ignore, { type Ignore } from "ignore";
import type { Diagnostic, ScanOptions } from "./types.js";

const SKIP =
  /^(?:\.git|\.hg|\.svn|node_modules|vendor|coverage|dist|build|out|generated|__generated__|\.next|\.cache|\.turbo|\.pnpm-store|\.yarn|\.nuxt|\.venv|\.ghostcode|\.ssh|\.aws|\.env(?:\..*)?|secrets?|credentials?)$/i;
const SOURCE = /\.(?:[cm]?[jt]s|[jt]sx)$/;
const SKIP_SOURCE =
  /(?:^|\.)(?:min|generated|bundle|d)\.[cm]?[jt]sx?$|^(?:secrets?|credentials?|private[-_]?key|service[-_]?account)(?:\.|$)/i;
const MAX_FILE = 1024 * 1024;
const MAX_BYTES = 32 * MAX_FILE;
const MAX_FILES = 2500;
const MAX_ENTRIES = 50000;
const MAX_DEPTH = 48;

export interface Workspace {
  sources: Map<string, string>;
  metadata: Map<string, string>;
  diagnostics: Diagnostic[];
}
interface Layer {
  prefix: string;
  rules: Ignore;
}

function ignored(path: string, layers: Layer[]) {
  let result = false;
  for (const { prefix, rules } of layers) {
    const match = rules.test(path.slice(prefix.length));
    if (match.ignored) result = true;
    if (match.unignored) result = false;
  }
  return result;
}

export function discover(directory: string, options: ScanOptions): Workspace {
  const root = realpathSync(directory);
  if (!lstatSync(root).isDirectory()) throw new Error("Expected a directory to scan.");
  const sources = new Map<string, string>();
  const metadata = new Map<string, string>();
  const diagnostics: Diagnostic[] = [];
  const include = options.include?.length ? ignore().add([...options.include]) : null;
  const exclude = ignore().add([...(options.exclude ?? [])]);
  let count = 0;
  let bytes = 0;
  let capped = false;

  function limit(path: string, message: string) {
    diagnostics.push({ code: "limit", path, message });
  }

  function read(path: string) {
    try {
      const fullPath = join(root, path);
      const stat = lstatSync(fullPath);
      if (!stat.isFile()) return;
      if (stat.size > MAX_FILE) {
        limit(path, "Skipped a file larger than 1 MiB.");
        return;
      }
      bytes += stat.size;
      if (bytes > MAX_BYTES) {
        capped = true;
        limit(path, "Reached the 32 MiB workspace budget.");
        return;
      }
      return readFileSync(fullPath, "utf8").replace(/^\uFEFF/, "");
    } catch {
      diagnostics.push({ code: "read", path, message: "Unable to read file." });
      return undefined;
    }
  }

  function visit(prefix: string, parents: Layer[], depth: number) {
    if (depth > MAX_DEPTH) return limit(prefix, "Directory depth limit reached.");
    const entries = [];
    const dir = opendirSync(join(root, prefix));
    try {
      for (let entry = dir.readSync(); entry; entry = dir.readSync()) {
        if (++count > MAX_ENTRIES) {
          capped = true;
          return limit(prefix || ".", "Directory entry limit reached.");
        }
        if (!SKIP.test(entry.name)) entries.push(entry);
      }
    } finally {
      dir.closeSync();
    }
    const gitignore = entries.find((e) => e.name === ".gitignore" && e.isFile());
    let layers = parents;
    if (gitignore) {
      const content = read(prefix + gitignore.name);
      if (content === undefined) return;
      layers = [...parents, { prefix, rules: ignore().add(content) }];
    }
    entries.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
    for (const entry of entries) {
      if (capped) break;
      const path = prefix + entry.name;
      const matchPath = entry.isDirectory() ? `${path}/` : path;
      if (ignored(matchPath, layers) || exclude.ignores(matchPath)) continue;
      if (entry.isSymbolicLink()) {
        diagnostics.push({ code: "link", path, message: "Skipped symbolic link." });
        continue;
      }
      if (entry.isDirectory()) {
        try {
          visit(matchPath, layers, depth + 1);
        } catch {
          diagnostics.push({ code: "read", path, message: "Unable to scan directory." });
        }
        continue;
      }
      if (!entry.isFile()) continue;
      const isMetadata =
        entry.name === "package.json" || path === "tsconfig.json" || path === "jsconfig.json";
      if (
        !isMetadata &&
        (!SOURCE.test(path) || SKIP_SOURCE.test(entry.name) || (include && !include.ignores(path)))
      )
        continue;
      if (!isMetadata && sources.size >= MAX_FILES) {
        capped = true;
        return limit(path, "Reached the 2500 source file limit.");
      }
      const content = read(path);
      if (content === undefined) continue;
      if (isMetadata) metadata.set(path, content);
      else sources.set(path, content);
    }
  }

  visit("", [], 0);
  return { sources, metadata, diagnostics };
}
