import ts from "typescript";
import { type Compilation, range, relative } from "./compiler.js";
import type { Edge, GraphNode, SourceRange } from "./types.js";

type BindingKind = "import" | "variable" | "function" | "class";
export interface Binding {
  id: string;
  name: string;
  path: string;
  range: SourceRange;
  kind: BindingKind;
  exported: boolean;
  references: number;
  eligible: boolean;
  global: boolean;
}

export function collectBindings(compilation: Compilation, nodes: GraphNode[], edges: Edge[]) {
  const { checker } = compilation;
  const bindings = new Map<ts.Symbol, Binding>();
  const owners = new Map<ts.Node, Binding>();
  const names = new Set<ts.Node>();
  const factories = new Map<ts.SourceFile, Binding>();

  for (const file of compilation.sources) {
    const path = relative(file.fileName);
    const parent = `module:${path}`;
    const mod = checker.getSymbolAtLocation(file);
    const publicSymbols = new Set(mod ? checker.getExportsOfModule(mod) : []);
    for (const symbol of publicSymbols) {
      for (const declaration of symbol.declarations ?? []) {
        if (ts.isExportSpecifier(declaration)) {
          const local = checker.getExportSpecifierLocalTargetSymbol(declaration);
          if (local) publicSymbols.add(local);
        }
      }
    }

    function register(
      name: ts.Identifier,
      kind: BindingKind,
      owner: ts.Node,
      exported = false,
      eligible = true,
    ) {
      names.add(name);
      const symbol = checker.getSymbolAtLocation(name);
      if (!symbol || bindings.has(symbol)) return;
      const id = `symbol:${path}#${name.text}`;
      const binding: Binding = {
        id,
        path,
        name: name.text,
        kind,
        range: range(name),
        references: 0,
        global: !ts.isExternalModule(file),
        exported: exported || publicSymbols.has(symbol),
        eligible: eligible && (symbol.declarations?.length ?? 0) === 1,
      };
      bindings.set(symbol, binding);
      if (kind !== "import") owners.set(owner, binding);
      if (name.text === compilation.jsxFactory) factories.set(file, binding);
      nodes.push({ id, kind: "symbol", path, name: name.text, range: binding.range });
      edges.push({
        source: parent,
        target: id,
        kind: binding.exported ? "exports" : "contains",
        resolution: "local",
      });
    }

    for (const statement of file.statements) {
      if (ts.isImportDeclaration(statement)) {
        const clause = statement.importClause;
        if (clause?.name) register(clause.name, "import", statement);
        const bindings = clause?.namedBindings;
        if (bindings && ts.isNamespaceImport(bindings))
          register(bindings.name, "import", statement);
        if (bindings && ts.isNamedImports(bindings)) {
          for (const item of bindings.elements) register(item.name, "import", statement);
        }
        continue;
      }
      if (ts.isImportEqualsDeclaration(statement)) {
        register(
          statement.name,
          "import",
          statement,
          !!(ts.getCombinedModifierFlags(statement) & ts.ModifierFlags.Export),
        );
        continue;
      }
      if (
        !(
          ts.isFunctionDeclaration(statement) ||
          ts.isClassDeclaration(statement) ||
          ts.isVariableStatement(statement)
        )
      )
        continue;
      const modifiers = ts.getModifiers(statement);
      if (modifiers?.some((m) => m.kind === ts.SyntaxKind.DeclareKeyword)) continue;
      const exported = !!modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword);
      if (ts.isVariableStatement(statement)) {
        for (const item of statement.declarationList.declarations) {
          if (ts.isIdentifier(item.name)) register(item.name, "variable", item, exported);
        }
      } else if (statement.name) {
        if (ts.isFunctionDeclaration(statement)) {
          if (statement.body) register(statement.name, "function", statement, exported);
        } else {
          register(
            statement.name,
            "class",
            statement,
            exported,
            !ts.getDecorators(statement)?.length,
          );
        }
      }
    }
  }

  function reference(node: ts.Identifier, owner: Binding | undefined) {
    if (names.has(node)) return;
    const parent = node.parent;
    if (ts.isImportSpecifier(parent) || ts.isExportSpecifier(parent)) return;
    const symbol = ts.isShorthandPropertyAssignment(parent)
      ? checker.getShorthandAssignmentValueSymbol(parent)
      : checker.getSymbolAtLocation(node);
    if (!symbol) return;
    const binding = bindings.get(symbol);
    if (!binding) return;
    const call =
      (ts.isCallExpression(parent) || ts.isNewExpression(parent)) && parent.expression === node;
    const source = owner?.id ?? `module:${relative(node.getSourceFile().fileName)}`;
    const location = range(node).start;
    const origin = relative(node.getSourceFile().fileName);
    if (binding.path !== origin) {
      edges.push({
        source: `file:${origin}`,
        target: `file:${binding.path}`,
        kind: "references",
        resolution: "local",
        position: location,
      });
    }
    // A recursive function has a self edge, but that is not an external caller.
    if (binding !== owner) binding.references++;
    edges.push({
      source,
      target: binding.id,
      kind: call ? "calls" : "references",
      resolution: "local",
      position: location,
    });
    if (binding.kind === "import" && symbol.flags & ts.SymbolFlags.Alias) {
      const target = bindings.get(checker.getAliasedSymbol(symbol));
      if (target) {
        edges.push({
          source,
          target: target.id,
          kind: call ? "calls" : "references",
          resolution: "local",
          position: location,
        });
        target.references++;
      }
    }
  }
  return { bindings, owners, reference, factories };
}
