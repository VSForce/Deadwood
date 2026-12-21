import { posix } from "node:path";
import ts from "typescript";
import { type Binding, collectBindings } from "./bindings.js";
import { compile, position, relative } from "./compiler.js";
import type { Workspace } from "./discovery.js";
import type { DependencyGraph, Edge, GraphNode } from "./types.js";

export interface AdapterResult {
  graph: DependencyGraph;
  bindings: readonly Binding[];
}
export type LanguageAdapter = (workspace: Workspace) => AdapterResult;

export const analyzeJavaScript: LanguageAdapter = (workspace) => {
  const compilation = compile(workspace);
  const nodes: GraphNode[] = [];
  const edges: Edge[] = [];
  for (const path of workspace.sources.keys()) {
    const source = `file:${path}`;
    const target = `module:${path}`;
    nodes.push(
      { id: source, kind: "file", path, name: path },
      { id: target, kind: "module", path, name: path },
    );
    edges.push({ source, target, kind: "contains", resolution: "local" });
  }
  const { bindings, owners, reference, factories } = collectBindings(compilation, nodes, edges);
  const opaque = new Set<string>();

  for (const file of compilation.sources) {
    const path = relative(file.fileName);
    const source = `file:${path}`;
    function dependency(
      node: ts.Node,
      specifier: ts.Node | undefined,
      kind: "imports" | "exports" | "dynamic",
      reason = "Module target is not a literal.",
    ) {
      const point = position(file, node.getStart(file));
      const name = specifier && ts.isStringLiteralLike(specifier) ? specifier.text : undefined;
      const resolved = name ? compilation.resolve(name, file) : undefined;
      if (resolved) {
        edges.push({
          source,
          target: `file:${resolved}`,
          kind,
          position: point,
          resolution: "local",
        });
      } else if (name && !compilation.isLocal(name)) {
        edges.push({ source, target: null, kind, position: point, resolution: "external" });
      } else {
        edges.push({
          source,
          target: null,
          kind: "unknown",
          position: point,
          resolution: "unresolved",
        });
        workspace.diagnostics.push({
          code: name ? "unresolved-import" : "dynamic-import",
          path,
          position: point,
          message: name ? "Local module could not be resolved." : reason,
        });
      }
    }

    for (const item of file.referencedFiles) {
      const target = posix.join(posix.dirname(path), item.fileName);
      const point = position(file, item.pos);
      if (workspace.sources.has(target)) {
        edges.push({
          source,
          target: `file:${target}`,
          kind: "references",
          resolution: "local",
          position: point,
        });
      } else {
        edges.push({
          source,
          target: null,
          kind: "unknown",
          resolution: "unresolved",
          position: point,
        });
        workspace.diagnostics.push({
          code: "unresolved-import",
          path,
          position: point,
          message: "Unresolved reference path directive.",
        });
      }
    }
    const visitedTags = new Set<ts.JSDocTag>();
    function visit(node: ts.Node, parentBinding?: Binding) {
      const owner = owners.get(node) ?? parentBinding;
      if (
        ts.isStatement(node) ||
        ts.isClassElement(node) ||
        ts.isParameter(node) ||
        ts.isPropertyAssignment(node)
      ) {
        for (const tag of ts.getJSDocTags(node)) {
          if (visitedTags.has(tag)) continue;
          visitedTags.add(tag);
          visit(tag, owner);
        }
      }
      if (ts.isIdentifier(node)) reference(node, owner);
      if (ts.isImportDeclaration(node)) dependency(node, node.moduleSpecifier, "imports");
      if (ts.isExportDeclaration(node) && node.moduleSpecifier)
        dependency(node, node.moduleSpecifier, "exports");
      if (ts.isExternalModuleReference(node)) dependency(node, node.expression, "imports");
      if (ts.isImportTypeNode(node) && ts.isLiteralTypeNode(node.argument))
        dependency(node, node.argument.literal, "imports");
      if (ts.isCallExpression(node)) {
        const expr = node.expression;
        if (expr.kind === ts.SyntaxKind.ImportKeyword)
          dependency(node, node.arguments[0], "dynamic");
        if (ts.isIdentifier(expr) && expr.text === "require")
          dependency(node, node.arguments[0], "imports");
        if (ts.isIdentifier(expr) && expr.text === "eval") {
          opaque.add(path);
          dependency(node, undefined, "dynamic", "Runtime evaluation prevents static resolution.");
        }
        if (
          ts.isPropertyAccessExpression(expr) &&
          ((ts.isMetaProperty(expr.expression) &&
            expr.expression.keywordToken === ts.SyntaxKind.ImportKeyword &&
            /^glob(?:Eager)?$/.test(expr.name.text)) ||
            (ts.isIdentifier(expr.expression) &&
              expr.expression.text === "require" &&
              expr.name.text === "context"))
        ) {
          dependency(node, undefined, "dynamic", "Bundler-specific loader targets are unknown.");
        }
      }
      if (
        ts.isJsxOpeningElement(node) ||
        ts.isJsxSelfClosingElement(node) ||
        ts.isJsxFragment(node)
      ) {
        const factory = factories.get(file);
        if (factory) {
          factory.references++;
          edges.push({
            source: `module:${path}`,
            target: factory.id,
            kind: "references",
            resolution: "local",
            position: position(file, node.getStart(file)),
          });
        }
      }
      ts.forEachChild(node, (child) => visit(child, owner));
    }
    visit(file);
  }
  return {
    graph: { nodes, edges },
    bindings: [...bindings.values()].filter((b) => !opaque.has(b.path)),
  };
};

export function reachableFiles(graph: DependencyGraph, entries: readonly string[]) {
  const adjacency = new Map<string, string[]>();
  for (const edge of graph.edges) {
    if (!edge.target?.startsWith("file:") || !edge.source.startsWith("file:")) continue;
    const targets = adjacency.get(edge.source) ?? [];
    targets.push(edge.target);
    adjacency.set(edge.source, targets);
  }
  const visited = new Set(entries.map((path) => `file:${path}`));
  for (const id of visited) {
    for (const target of adjacency.get(id) ?? []) visited.add(target);
  }
  return visited;
}
