import { posix } from "node:path";
import type { Workspace } from "./discovery.js";

const conventional = /^(?:src\/)?(?:index|main|app|server|cli)\.[cm]?[jt]sx?$/i;
const discovered =
  /(?:^|\/)(?:__tests__|tests?|pages|routes|bin)\/|\.(?:spec|test|config|stories)\.[cm]?[jt]sx?$|(?:^|\/)(?:page|layout|route|middleware)\.[jt]sx?$/i;

function targets(field: unknown): string[] {
  if (typeof field === "string") return [field];
  if (field && typeof field === "object") return Object.values(field).flatMap(targets);
  return [];
}

function matchManifestTarget(paths: Set<string>, target: string): string | undefined {
  if (paths.has(target)) return target;
  const sourcePath = target.replace(/(^|\/)(?:dist|build|out)\//, "$1src/");
  for (const base of [target, sourcePath]) {
    const stem = base.replace(/\.[cm]?js$/, "");
    for (const ext of [".ts", ".tsx", ".js", ".jsx", ".mts", ".mjs", ".cts", ".cjs"]) {
      if (paths.has(stem + ext)) return stem + ext;
      if (paths.has(`${stem}/index${ext}`)) return `${stem}/index${ext}`;
    }
  }
  return undefined;
}

export function entryPoints(workspace: Workspace, explicit: readonly string[] = []) {
  const roots = new Set<string>();
  const paths = new Set(workspace.sources.keys());
  for (const path of explicit) {
    const relative = posix.normalize(path.replaceAll("\\", "/"));
    if (!paths.has(relative)) throw new Error(`Entry is not a scanned source file: ${path}`);
    roots.add(relative);
  }
  for (const [path, text] of workspace.sources) {
    const folder = posix.dirname(path);
    const inPackage = [folder, posix.dirname(folder)].some(
      (base) =>
        workspace.metadata.has(posix.join(base, "package.json")) &&
        conventional.test(posix.relative(base, path)),
    );
    if (conventional.test(path) || discovered.test(path) || text.startsWith("#!") || inPackage)
      roots.add(path);
  }

  for (const [path, content] of workspace.metadata) {
    if (posix.basename(path) !== "package.json") continue;
    try {
      const pkg = JSON.parse(content);
      if (!pkg || typeof pkg !== "object" || Array.isArray(pkg)) throw new Error();
      const names = [pkg.main, pkg.module, pkg.bin, pkg.exports].flatMap(targets);
      for (const script of Object.values(pkg.scripts ?? {})) {
        if (typeof script !== "string") continue;
        const match =
          /^\s*(?:node|tsx|ts-node|bun)\s+["']?([^\s"';&|]+\.[cm]?[jt]sx?)["']?(?:\s|$)/.exec(
            script,
          );
        if (match?.[1]) names.push(match[1]);
      }
      const folder = posix.dirname(path);
      for (const name of names) {
        const match = matchManifestTarget(paths, posix.join(folder, name));
        if (match) roots.add(match);
        else if (!/\.(?:json|css|d\.[cm]?ts)$/.test(name)) {
          workspace.diagnostics.push({
            code: "config",
            path,
            message: "A manifest entry could not be mapped to a source file.",
          });
        }
      }
    } catch {
      workspace.diagnostics.push({
        code: "config",
        path,
        message: "Cannot interpret package.json.",
      });
    }
  }
  if (!roots.size)
    workspace.diagnostics.push({
      code: "no-entry",
      path: ".",
      message: "No recognized entry point. Use --entry to enable orphan detection.",
    });
  return [...roots].sort();
}
