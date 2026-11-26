import { posix } from "node:path";
import { fileURLToPath } from "node:url";
import { proxyCreateProgram } from "@volar/typescript";
import { createParsedCommandLine, createVueLanguagePlugin } from "@vue/language-core";
import ts from "typescript";
import { extractPublicApi, publicDeclarationOptions, type PackageRegistry } from "./public-component-api.ts";

const ui = new URL("../../../packages/ui/", import.meta.url);
const configFile = fileURLToPath(new URL("tsconfig.build.json", ui)).replaceAll("\\", "/");
const registryFile = fileURLToPath(new URL("src/public-registry.ts", ui)).replaceAll("\\", "/");

function readRegistry(program: ts.Program): PackageRegistry {
  const checker = program.getTypeChecker();
  const file = program.getSourceFile(registryFile);
  const module = file && checker.getSymbolAtLocation(file);
  if (!module) throw new Error("Missing UI public registry in the TypeScript project.");
  const exports = new Map(checker.getExportsOfModule(module).map(symbol => [symbol.name, symbol]));
  const fields = (type: ts.Type) => type.getProperties().map(symbol => [symbol.name, checker.getTypeOfSymbol(symbol)] as const);

  function field(type: ts.Type, name: string) {
    const symbol = type.getProperty(name);
    if (!symbol) throw new Error(`Missing public registry field ${name}.`);
    return checker.getTypeOfSymbol(symbol);
  }

  function exported(name: string) {
    const symbol = exports.get(name);
    if (!symbol) throw new Error(`Missing public registry export ${name}.`);
    return checker.getTypeOfSymbol(symbol);
  }

  function text(type: ts.Type) {
    if (!type.isStringLiteral()) throw new Error("Public registry values must be string literals.");
    return type.value;
  }

  function list(type: ts.Type) {
    if (!checker.isTupleType(type)) throw new Error("Public registry lists must be literal tuples.");
    return checker.getTypeArguments(type as ts.TypeReference).map(text);
  }

  return {
    components: Object.fromEntries(fields(exported("publicComponents")).map(([name, registration]) => [name, {
      kind: text(field(registration, "kind")),
    }])),
    composables: list(exported("composableNames")),
    utilities: list(exported("utilityNames")),
    factories: Object.fromEntries(fields(exported("publicFactories")).map(([name, registration]) => [name, {
      owner: text(field(registration, "owner")),
      parts: list(field(registration, "parts")),
    }])),
  };
}

function readProject(program: ts.Program) {
  const normalize = (path: string) => path.replaceAll("\\", "/");
  const output = program.getCompilerOptions().outDir;
  if (!output) throw new Error("The UI type project needs a declaration output directory.");
  const outDir = normalize(output);
  const fromEmit = (path: string) => path === outDir || path.startsWith(`${outDir}/`);
  const files = new Map<string, string>();
  const directories = new Set([outDir]);
  const { emitSkipped, diagnostics } = program.emit(undefined, (filename, source) => {
    const path = normalize(filename);
    files.set(path, source);
    for (let dir = posix.dirname(path); fromEmit(dir) && !directories.has(dir); dir = posix.dirname(dir)) directories.add(dir);
  }, undefined, true);
  if (emitSkipped) throw new Error(ts.formatDiagnostics(diagnostics, {
    getCanonicalFileName: file => file,
    getCurrentDirectory: ts.sys.getCurrentDirectory,
    getNewLine: () => ts.sys.newLine,
  }) || "Could not emit the UI project declarations.");

  // Resolve the public types as a library consumer would, using this emit and workspace dependencies.
  const host = ts.createIncrementalCompilerHost(publicDeclarationOptions, {
    ...ts.sys,
    fileExists: path => fromEmit(normalize(path)) ? files.has(normalize(path)) : ts.sys.fileExists(path),
    directoryExists: path => fromEmit(normalize(path)) ? directories.has(normalize(path)) : ts.sys.directoryExists(path),
    readFile: path => fromEmit(normalize(path)) ? files.get(normalize(path)) : ts.sys.readFile(path),
    realpath: path => fromEmit(normalize(path)) ? path : ts.sys.realpath?.(path) ?? path,
  });
  const entry = `${outDir}/index.d.ts`;
  return extractPublicApi(ts.createProgram([entry], publicDeclarationOptions, host), entry, readRegistry(program));
}

export function createPublicApiProject() {
  const { vueOptions } = createParsedCommandLine(ts, ts.sys, configFile);
  const createProgram = proxyCreateProgram(ts, ts.createProgram, (_ts, { options }) => ({
    languagePlugins: [createVueLanguagePlugin(ts, options, vueOptions, id => id)],
  }));

  return {
    read() {
      const config = ts.getParsedCommandLineOfConfigFile(configFile, {}, {
        ...ts.sys,
        onUnRecoverableConfigFileDiagnostic: diagnostic => {
          throw new Error(ts.flattenDiagnosticMessageText(diagnostic.messageText, ts.sys.newLine));
        },
      });
      if (!config) throw new Error("Could not load the UI type project.");
      return readProject(createProgram({ rootNames: config.fileNames, options: config.options, host: ts.createCompilerHost(config.options) }));
    },
    watch(publish: (snapshot: ReturnType<typeof readProject>) => void) {
      const host = ts.createWatchCompilerHost<ts.SemanticDiagnosticsBuilderProgram>(configFile, {}, ts.sys, (rootNames, options, host, previous, diagnostics, references) => {
        if (!rootNames || !options || !host) return ts.createSemanticDiagnosticsBuilderProgram(rootNames, options, host, previous, diagnostics, references);
        const program = createProgram({ rootNames, options, host, oldProgram: previous?.getProgram(), configFileParsingDiagnostics: diagnostics, projectReferences: references });
        return ts.createSemanticDiagnosticsBuilderProgram(program, host, previous, diagnostics);
      }, diagnostic => console.warn(ts.flattenDiagnosticMessageText(diagnostic.messageText, ts.sys.newLine)), () => {});
      host.afterProgramCreate = builder => {
        try { publish(readProject(builder.getProgram())); }
        catch (error) { console.warn("[docs] Could not read the UI public API.", error); }
      };
      return ts.createWatchProgram(host);
    },
  };
}
