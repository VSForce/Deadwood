import { posix } from "node:path";
import ts from "typescript";
import type { Workspace } from "./discovery.js";
import type { Position, SourceRange } from "./types.js";

// Use a virtual root on every OS. TypeScript can only see enumerated inputs.
const ROOT = "/workspace/";
export const relative = (path: string) => path.slice(ROOT.length);

export function position(file: ts.SourceFile, offset: number): Position {
  const point = file.getLineAndCharacterOfPosition(offset);
  return { line: point.line + 1, column: point.character + 1 };
}

export function range(node: ts.Node): SourceRange {
  const file = node.getSourceFile();
  return { start: position(file, node.getStart(file)), end: position(file, node.end) };
}

function settings(workspace: Workspace): ts.CompilerOptions {
  const defaults: ts.CompilerOptions = {
    allowJs: true,
    checkJs: true,
    noEmit: true,
    noLib: true,
    types: [],
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    target: ts.ScriptTarget.ESNext,
    jsx: ts.JsxEmit.Preserve,
  };
  for (const path of ["tsconfig.json", "jsconfig.json"]) {
    const text = workspace.metadata.get(path);
    if (text === undefined) continue;
    const { config, error } = ts.parseConfigFileTextToJson(path, text);
    if (error || !config || typeof config !== "object") {
      workspace.diagnostics.push({
        code: "config",
        path,
        message: "Cannot parse compiler configuration.",
      });
      break;
    }
    if (config.extends || config.references?.length) {
      workspace.diagnostics.push({
        code: "unsupported",
        path,
        message: "Inherited options and project references are not resolved.",
      });
    }
    const { baseUrl, paths, jsxFactory } = config.compilerOptions ?? {};
    if (
      (baseUrl !== undefined && typeof baseUrl !== "string") ||
      (jsxFactory !== undefined && typeof jsxFactory !== "string") ||
      (paths !== undefined &&
        (!paths ||
          typeof paths !== "object" ||
          Array.isArray(paths) ||
          Object.values(paths).some(
            (values) => !Array.isArray(values) || values.some((item) => typeof item !== "string"),
          )))
    ) {
      workspace.diagnostics.push({
        code: "config",
        path,
        message: "Invalid compiler path or JSX settings.",
      });
      break;
    }
    if (paths || baseUrl) defaults.baseUrl = posix.resolve(ROOT, baseUrl ?? ".");
    if (paths) defaults.paths = paths;
    if (jsxFactory) defaults.jsxFactory = jsxFactory;
    break;
  }
  return defaults;
}

export function compile(workspace: Workspace) {
  const options = settings(workspace);
  const files = new Map<string, string>();
  for (const [path, text] of [...workspace.sources, ...workspace.metadata])
    files.set(ROOT + path, text);
  const host: ts.CompilerHost = {
    getCurrentDirectory: () => ROOT,
    getCanonicalFileName: (name) => name,
    useCaseSensitiveFileNames: () => true,
    getNewLine: () => "\n",
    getDefaultLibFileName: () => "",
    fileExists: (name) => files.has(name),
    readFile: (name) => files.get(name),
    getSourceFile(name, target) {
      const text = files.get(name);
      if (text !== undefined && workspace.sources.has(relative(name))) {
        try {
          const file = ts.createSourceFile(name, text, target, true);
          // The parser can build deep binary trees without itself overflowing.
          // Bound recursion before binding and walking those trees.
          function tooDeep(node: ts.Node, depth: number): boolean {
            return depth > 256 || !!ts.forEachChild(node, (child) => tooDeep(child, depth + 1));
          }
          if (!tooDeep(file, 0)) return file;
        } catch (error) {
          if (!(error instanceof RangeError)) throw error;
        }
        workspace.diagnostics.push({
          code: "limit",
          path: relative(name),
          message: "Skipped source exceeding the parser nesting limit.",
        });
      }
      return undefined;
    },
    writeFile() {
      throw new Error("The compiler host is read-only.");
    },
  };
  const rootNames = [...workspace.sources.keys()].map((path) => ROOT + path);
  const program = ts.createProgram({ rootNames, options, host });
  const checker = program.getTypeChecker();
  const cache = ts.createModuleResolutionCache(ROOT, (name) => name, options);
  const sources: ts.SourceFile[] = [];
  for (const name of rootNames) {
    const file = program.getSourceFile(name);
    if (!file) continue;
    const path = relative(name);
    const errors = program.getSyntacticDiagnostics(file);
    if (errors.length) {
      for (const issue of errors.slice(0, 5)) {
        workspace.diagnostics.push({
          code: "syntax",
          path,
          position: position(file, issue.start ?? 0),
          message: `TS${issue.code} ${ts.flattenDiagnosticMessageText(issue.messageText, " ")}`,
        });
      }
    } else sources.push(file);
  }

  function resolve(specifier: string, file: ts.SourceFile) {
    const result = ts.resolveModuleName(
      specifier,
      file.fileName,
      options,
      host,
      cache,
    ).resolvedModule;
    if (result) {
      const path = relative(result.resolvedFileName);
      if (workspace.sources.has(path)) return path;
    }
    return undefined;
  }
  function isLocal(specifier: string) {
    return (
      /^[./#]/.test(specifier) ||
      Object.keys(options.paths ?? {}).some((pattern) => {
        const star = pattern.indexOf("*");
        if (star < 0) return pattern === specifier;
        return (
          specifier.startsWith(pattern.slice(0, star)) &&
          specifier.endsWith(pattern.slice(star + 1))
        );
      })
    );
  }
  return {
    checker,
    sources,
    resolve,
    isLocal,
    jsxFactory: options.jsxFactory?.split(".")[0] ?? "React",
  };
}
export type Compilation = ReturnType<typeof compile>;
