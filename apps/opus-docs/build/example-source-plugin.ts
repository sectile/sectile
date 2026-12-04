/// <reference types="node" />

import { readFile } from "node:fs/promises";
import { basename, dirname, extname, relative, resolve } from "node:path";
import { gzipSync } from "node:zlib"
import ts from "typescript";
import { babelParse, parse } from "vue/compiler-sfc";
import * as lightboxMedia from "../app/data/lightbox-media.ts";
import { catalogGuides } from "../app/data/catalog-guides.ts";
import type { ExampleRestore } from "../app/composables/example-restoration.ts";
import type { ExampleSourceFile } from "../app/utils/example-source-file.ts";
import { preparePlaygroundCodeHighlight, type PlaygroundCodeHighlight } from "../app/utils/playground-code-highlight.ts";
import { highlightExampleCode, type CodeLanguage } from "../app/utils/syntax-highlighting.ts";
import { readExampleComponentBindings } from "./example-event-bindings.ts";
import { exampleImports, validateExampleControls, validateExampleVue } from "./example-source-validation.ts";
import { exampleVueBindingEdits } from "./example-vue-bindings.ts";
import { formatDocsCode } from "./docs-code-formatting.ts";

const exampleCodeQuery = "?example-code&raw";
const exampleFilesQuery = "?example-files&raw";
const exampleSourceQuery = "?example-source&raw";
const sourceLanguages = new Map<string, CodeLanguage>([
  [".css", "css"],
  [".json", "json"],
  [".sh", "shellscript"],
  [".ts", "typescript"],
  [".vue", "vue"],
]);
const previewClass = /^example-(?:actions|column-heading|label|surface)(?:$|__|--)/;

type SourceEdit = { start: number; end: number; text: string };

const catalogSources = new Map(Object.entries(catalogGuides).flatMap(([slug, guide]) => [
  [slug, guide] as const,
  ...(guide.examples ?? []).map(example => [`examples/${example.id}`, example] as const),
]));

function catalogSource(filename: string) {
  const path = filename.match(/\/components\/catalog\/([^?]+)\.vue$/)?.[1];
  return path ? catalogSources.get(path) : undefined;
}

function standaloneRestoreModel(source: string, model: ExampleRestore["model"]) {
  const { scriptSetup } = parse(source).descriptor;
  if (!scriptSetup) throw new Error(`Missing setup for preview model ${model}`);
  const file = ts.createSourceFile("example.ts", scriptSetup.content, ts.ScriptTarget.Latest, true);
  const offset = scriptSetup.loc.start.offset;
  const edits: SourceEdit[] = [];
  let vueImports: ts.NamedImports | undefined;
  for (const statement of file.statements) {
    if (ts.isImportDeclaration(statement) && ts.isStringLiteral(statement.moduleSpecifier) && statement.moduleSpecifier.text === "vue") {
      const bindings = statement.importClause?.namedBindings;
      if (bindings && ts.isNamedImports(bindings) && !statement.importClause?.isTypeOnly) vueImports = bindings;
    }
    if (!ts.isVariableStatement(statement)) continue;
    for (const { initializer: call } of statement.declarationList.declarations) {
      if (!call || !ts.isCallExpression(call) || !ts.isIdentifier(call.expression) || call.expression.text !== "defineModel") continue;
      const [name, options] = call.arguments;
      if (!name || !ts.isStringLiteral(name) || name.text !== model || !options || !ts.isObjectLiteralExpression(options)) continue;
      const value = options.properties.find(property => ts.isPropertyAssignment(property) && property.name.getText(file) === "default");
      if (!value || !ts.isPropertyAssignment(value)) continue;
      const initial = value.initializer;
      const data = ts.isArrowFunction(initial) && !ts.isBlock(initial.body) ? initial.body.getText(file) : initial.getText(file);
      const type = call.typeArguments?.[0]?.getText(file);
      edits.push({ start: offset + call.getStart(file), end: offset + call.getEnd(), text: `ref${type ? `<${type}>` : ""}(${data})` });
    }
  }
  if (edits.length !== 1) throw new Error(`Expected one preview model named ${model}`);
  if (!vueImports?.elements.some(element => element.name.text === "ref" && !element.isTypeOnly)) {
    const start = offset + (vueImports ? vueImports.getStart(file) + 1 : 0);
    edits.push({ start, end: start, text: vueImports ? " ref," : '\nimport { ref } from "vue";\n' });
  }
  return applyEdits(source, edits);
}

function applyEdits(source: string, edits: SourceEdit[]) {
  for (const { start, end, text } of edits.sort((a, b) => b.start - a.start)) {
    source = source.slice(0, start) + text + source.slice(end);
  }
  return source;
}

function objectMethodEdits(source: string, offset: number, kind: ts.ScriptKind): SourceEdit[] {
  const file = ts.createSourceFile("example", source, ts.ScriptTarget.Latest, false, kind);
  const edits: SourceEdit[] = [];

  function usesLexicalBinding(node: ts.Node): boolean {
    return node.kind === ts.SyntaxKind.ThisKeyword || node.kind === ts.SyntaxKind.ThisType ||
      node.kind === ts.SyntaxKind.SuperKeyword || (ts.isIdentifier(node) && node.text === "arguments") ||
      (ts.isMetaProperty(node) && node.keywordToken === ts.SyntaxKind.NewKeyword) ||
      ts.forEachChild(node, child => usesLexicalBinding(child) || undefined) === true;
  }

  function visit(node: ts.Node) {
    if (ts.isPropertyAssignment(node) && ts.isArrowFunction(node.initializer)) {
      const { name, initializer: arrow } = node;
      const asyncModifier = arrow.modifiers?.find(modifier => modifier.kind === ts.SyntaxKind.AsyncKeyword);
      const start = name.getStart(file);
      const head = asyncModifier?.end ?? arrow.getStart(file);
      // A literal __proto__ property changes the object's prototype, and a method would not.
      if ((ts.isIdentifier(name) || ts.isStringLiteral(name) || ts.isNumericLiteral(name)) && name.text !== "__proto__" &&
          !/\/[*\/]/.test(source.slice(name.end, head)) && !usesLexicalBinding(arrow)) {
        const parenthesized = arrow.getChildren(file).some(child => child.kind === ts.SyntaxKind.OpenParenToken);
        const block = ts.isBlock(arrow.body);
        edits.push({ start: offset + start, end: offset + head, text: `${asyncModifier ? "async " : ""}${name.getText(file)}${parenthesized ? "" : "("}` });
        edits.push({ start: offset + arrow.equalsGreaterThanToken.getStart(file), end: offset + arrow.equalsGreaterThanToken.end,
          text: `${parenthesized ? "" : ")"}${block ? " " : " { return ("}` });
        if (!block) edits.push({ start: offset + arrow.body.end, end: offset + arrow.body.end, text: "); }" });
      }
    }
    ts.forEachChild(node, visit);
  }

  visit(file);
  return edits;
}

async function formatVueExample(source: string) {
  const { descriptor } = parse(source);
  const { script, scriptSetup } = descriptor;
  const methods = [script, scriptSetup].flatMap(block => {
    if (!block || "src" in block.attrs) return [];
    const kind = block.lang === "ts" ? ts.ScriptKind.TS : block.lang === "tsx" ? ts.ScriptKind.TSX
      : block.lang === "jsx" ? ts.ScriptKind.JSX : ts.ScriptKind.JS;
    return objectMethodEdits(block.content, block.loc.start.offset, kind);
  });
  source = applyEdits(source, [...methods, ...exampleVueBindingEdits(source, descriptor)]);
  const code = (await formatDocsCode(source, { parser: "vue", htmlWhitespaceSensitivity: "ignore" })).trimEnd();
  const template = parse(code).descriptor.template;
  if (!template?.ast) return code;

  const templateNodes = template.ast.children;
  const edits: SourceEdit[] = [];
  function startLine(offset: number, depth: number) {
    let start = offset;
    while (code[start - 1] === " " || code[start - 1] === "\t") start--;
    if (!start || code[start - 1] === "\n") return;
    edits.push({ start, end: offset, text: `\n${"  ".repeat(depth)}` });
  }

  function visit(nodes: typeof templateNodes, depth: number) {
    for (const node of nodes) {
      const { start, source: markup } = node.loc;
      const first = markup.search(/\S/);
      if (first !== -1) startLine(start.offset + first, depth);

      // Preserve the literal whitespace of preformatted and raw text.
      if (!("tag" in node) || node.tag === "pre" || node.tag === "textarea") continue;
      visit(node.children, depth + 1);
      const closing = /<\/[^<>\s]+\s*>$/.exec(markup);
      if (closing) startLine(start.offset + closing.index, depth);
    }
  }

  visit(templateNodes, 1);
  startLine(template.loc.end.offset, 0);
  return applyEdits(code, edits);
}

function removePreviewAttributes(source: string) {
  if (!source.includes("example-")) return source;
  const nodes = [...(parse(source).descriptor.template?.ast?.children ?? [])];
  const edits: SourceEdit[] = [];
  for (const node of nodes) {
    if (!("tag" in node)) continue;
    nodes.push(...node.children);
    for (const attr of node.props) {
      if (attr.type === 7 && attr.name === "bind" && attr.arg?.type === 4 && attr.arg.content === "data-example-line-chart") {
        edits.push({ start: attr.loc.start.offset, end: attr.loc.end.offset, text: "" });
      }
      if (attr.type !== 6 || attr.name !== "class" || !attr.value) continue;
      const classes = attr.value.content.trim().split(/\s+/);
      const keep = classes.filter(name => !previewClass.test(name));
      if (keep.length === classes.length) continue;
      edits.push({
        start: attr.loc.start.offset,
        end: attr.loc.end.offset,
        text: keep.length ? `class="${keep.join(" ").replaceAll("&", "&amp;").replaceAll('"', '&quot;')}"` : "",
      });
    }
  }
  return applyEdits(source, edits);
}

function readonlyExampleSources(source: string) {
  // The catalog frame supplies the preview's only prop. Copied examples use a literal attribute.
  const props = /^\s*defineProps<\{\s*readonly\?:\s*boolean\s*;?\s*\}>\(\);?\s*$/m;
  if (!props.test(source)) return;

  const { descriptor } = parse(source);
  const nodes = [...(descriptor.template?.ast?.children ?? [])];
  const bindings: { start: number; end: number }[] = [];
  for (const node of nodes) {
    if (!("tag" in node)) continue;
    nodes.push(...node.children);
    for (const attr of node.props) {
      if (attr.type === 7 && attr.name === "bind" && attr.arg?.type === 4 && attr.arg.content === "readonly" &&
          attr.exp?.type === 4 && attr.exp.content === "readonly") {
        bindings.push({ start: attr.loc.start.offset, end: attr.loc.end.offset });
      }
    }
  }
  if (!bindings.length) return;

  const render = (readonly: boolean) => bindings
    .sort((a, b) => b.start - a.start)
    .reduce((code, { start, end }) => code.slice(0, start) + (readonly ? "readonly" : "") + code.slice(end), source)
    .replace(props, "");
  return { editable: render(false), readonly: render(true) };
}

function isPreviewInitializer(node: ts.Expression, calls: ReadonlySet<string>): boolean {
  if (ts.isAsExpression(node) || ts.isSatisfiesExpression(node) || ts.isParenthesizedExpression(node)) {
    return isPreviewInitializer(node.expression, calls);
  }
  if (ts.isLiteralExpression(node) || ts.isArrowFunction(node) || ts.isFunctionExpression(node) ||
      node.kind === ts.SyntaxKind.TrueKeyword || node.kind === ts.SyntaxKind.FalseKeyword || node.kind === ts.SyntaxKind.NullKeyword) return true;
  if (ts.isArrayLiteralExpression(node)) {
    return node.elements.every(element => isPreviewInitializer(element, calls));
  }
  if (ts.isObjectLiteralExpression(node)) {
    return node.properties.every(property => ts.isPropertyAssignment(property) && !ts.isComputedPropertyName(property.name) &&
      isPreviewInitializer(property.initializer, calls));
  }
  return ts.isCallExpression(node) && ts.isIdentifier(node.expression) && calls.has(node.expression.text) &&
    node.arguments.every(argument => isPreviewInitializer(argument, calls));
}

function removePreviewSetup(source: string, previewSlots: readonly string[]) {
  const { descriptor } = parse(source);
  const setup = descriptor.scriptSetup;
  if (!setup || !previewSlots.length) return source;

  const words = (text: string) => text.match(/[$A-Za-z_][$\w]*/g) ?? [];
  const candidates = new Set(previewSlots.flatMap(words));
  const retainedText = [
    descriptor.template?.content, descriptor.script?.content, ...descriptor.styles.map(style => style.content),
  ].join("\n");
  const retained = new Set(words(retainedText));
  const retainedTags = new Set([...retainedText.matchAll(/<([\w-]+)/g)].map(([, tag]) => tag!.replaceAll("-", "").toLowerCase()));
  let script = setup.content;

  for (;;) {
    const file = ts.createSourceFile("example.ts", script, ts.ScriptTarget.Latest, true);
    const references = new Map<string, number>();
    function count(node: ts.Node) {
      if (ts.isIdentifier(node)) references.set(node.text, (references.get(node.text) ?? 0) + 1);
      ts.forEachChild(node, count);
    }
    count(file);
    const unusedPreviewBinding = (name: string) =>
      candidates.has(name) && references.get(name) === 1 && !retained.has(name) && !retainedTags.has(name.toLowerCase());
    const edits: SourceEdit[] = [];
    const presentationCalls = new Set<string>();

    for (const statement of file.statements) {
      if (!ts.isImportDeclaration(statement) || !ts.isStringLiteral(statement.moduleSpecifier)) continue;
      const bindings = statement.importClause?.namedBindings;
      if (!bindings || !ts.isNamedImports(bindings)) continue;
      const names = statement.moduleSpecifier.text === "vue" ? ["computed", "ref", "shallowRef"]
        : statement.moduleSpecifier.text === "@connextable/ui" ? ["useTemporalDisplay"] : [];
      for (const binding of bindings.elements) {
        if (names.includes((binding.propertyName ?? binding.name).text)) presentationCalls.add(binding.name.text);
      }
    }

    for (const statement of file.statements) {
      if (!ts.isVariableStatement(statement) || statement.declarationList.declarations.length !== 1) continue;
      const declaration = statement.declarationList.declarations[0];
      if (!declaration) continue;
      const { name, initializer } = declaration;
      if (!ts.isIdentifier(name) || !unusedPreviewBinding(name.text) || !initializer || !isPreviewInitializer(initializer, presentationCalls)) continue;
      edits.push({ start: statement.getStart(file), end: statement.getEnd(), text: "" });
      for (const name of words(initializer.getText(file))) candidates.add(name);
    }

    if (!edits.length) {
      for (const statement of file.statements) {
        if (!ts.isImportDeclaration(statement) || !statement.importClause || !ts.isStringLiteral(statement.moduleSpecifier)) continue;
        if (statement.moduleSpecifier.text !== "vue" && statement.moduleSpecifier.text !== "@connextable/ui") continue;
        const bindings = statement.importClause.namedBindings;
        if (!bindings || !ts.isNamedImports(bindings)) continue;
        const used = bindings.elements.filter(binding => !unusedPreviewBinding(binding.name.text));
        if (used.length === bindings.elements.length) continue;
        if (used.length) {
          edits.push({ start: bindings.getStart(file), end: bindings.getEnd(), text: `{ ${used.map(binding => binding.getText(file)).join(", ")} }` });
        } else if (!statement.importClause.name) {
          edits.push({ start: statement.getStart(file), end: statement.getEnd(), text: "" });
        }
      }
      script = applyEdits(script, edits);
      return applyEdits(source, [{ start: setup.loc.start.offset, end: setup.loc.end.offset, text: script }]);
    }
    script = applyEdits(script, edits);
  }
}

export async function formatExample(source: string, restore?: ExampleRestore, filename = "Example.vue") {
  if (restore) source = standaloneRestoreModel(source, restore.model);
  const { descriptor } = parse(source);
  const externalStyles = descriptor.styles.filter(style => "src" in style.attrs);
  if (!source.includes("<PlaygroundExample") && !source.includes("~/data/lightbox-media") && !externalStyles.length) {
    return formatVueExample(removePreviewAttributes(source));
  }

  const template = descriptor.template;
  const nodes = [...(template?.ast?.children ?? [])];
  let example;
  for (const node of nodes) {
    if (!("tag" in node)) continue;
    if (node.tag === "PlaygroundExample") {
      example = node;
      break;
    }
    nodes.push(...node.children);
  }
  const edits: SourceEdit[] = [];
  const previewSlots: string[] = [];
  if (example) {
    const boundKeys = readExampleComponentBindings([descriptor.script?.content, descriptor.scriptSetup?.content].filter(Boolean).join("\n"));
    const copyFooter = example.props.some(prop => prop.type === 6 && prop.name === "copy-footer");
    const preview = example.children.map((node) => {
      if ("tag" in node && node.tag === "template") {
        const slot = node.props.find(prop => prop.name === "slot" && "arg" in prop);
        if (slot && "arg" in slot) {
          const name = slot.arg && "content" in slot.arg ? slot.arg.content : undefined;
          const children = node.children.map(child => child.loc.source).join("\n");
          if (name === "header") {
            const controls = [...node.children];
            for (const control of controls) {
              if (!("tag" in control)) continue;
              controls.push(...control.children);
              const event = control.props.find(prop => prop.type === 7 && (prop.name === "on" || prop.name === "bind" && (
                prop.arg?.type === 4 && /^on[A-Z-]/.test(prop.arg.content) ||
                !prop.arg && prop.exp?.type === 4 && boundKeys(prop.exp.content).length > 0
              )))
              if (event) throw new Error(`${filename}: ${event.loc.source} in the preview header needs an explicit copyable source. Put example actions in the example body.`);
            }
          }
          if (name === "footer" && copyFooter) {
            const condition = node.props.find(prop => prop.name === "if");
            return `<footer${condition ? ` ${condition.loc.source}` : ""}>\n${children}\n</footer>`;
          }
          if (name === "header" || name === "footer") previewSlots.push(node.loc.source);
          return name === "default" || name === undefined ? children : "";
        }
      }
      return node.loc.source;
    }).join("\n");
    const condition = example.props.find(prop => prop.name === "if");
    const content = condition ? `<template ${condition.loc.source}>\n${preview}\n</template>` : preview;
    edits.push({ start: example.loc.start.offset, end: example.loc.end.offset, text: `\n${content}\n` });
  }

  // Stylesheets loaded by the live preview stay on that side of the source boundary.
  for (const style of externalStyles) {
    const contentStart = style.loc.start.offset;
    const start = source.lastIndexOf("<style", contentStart);
    const opening = source.slice(start, contentStart);
    const end = opening.endsWith("/>") ? contentStart : source.indexOf(">", style.loc.end.offset) + 1;
    edits.push({ start, end, text: "" });
  }

  // Strip the import that feeds the playground code panel while retaining the example setup.
  for (const script of [descriptor.script, descriptor.scriptSetup]) {
    if (!script) continue;
    const { program } = babelParse(script.content, {
      sourceType: "module",
      plugins: script.lang === "ts" ? ["typescript"] : [],
    });
    for (const statement of program.body) {
      if (statement.type !== "ImportDeclaration") continue;

      let replacement: string;
      if (example && statement.source.value.endsWith(exampleCodeQuery)) {
        replacement = "";
      } else if (statement.source.value === "~/data/lightbox-media") {
        replacement = statement.specifiers.map(specifier => {
          if (specifier.type !== "ImportSpecifier" || specifier.imported.type !== "Identifier" ||
              !(specifier.imported.name in lightboxMedia)) {
            throw new Error(`Unknown lightbox fixture: ${specifier.local.name}`);
          }
          const item = lightboxMedia[specifier.imported.name as keyof typeof lightboxMedia];
          return `const ${specifier.local.name} = ${JSON.stringify(item)} as const;`;
        }).join("\n");
      } else {
        continue;
      }
      edits.push({
        start: script.loc.start.offset + (statement.start ?? 0),
        end: script.loc.start.offset + (statement.end ?? 0),
        text: replacement,
      });
    }
  }

  source = removePreviewAttributes(removePreviewSetup(applyEdits(source, edits), previewSlots));
  return formatVueExample(source);
}

async function readExampleFiles(entry: string, watch: (file: string) => void) {
  const root = dirname(entry);
  const files = new Map<string, ExampleSourceFile>();
  async function visit(filename: string) {
    const path = relative(root, filename).replaceAll("\\", "/");
    if (path === ".." || path.startsWith("../")) throw new Error(`Example import escapes its file tree: ${path}`);
    if (files.has(path)) return;
    const language = filename.endsWith(".vue") ? "vue" : "typescript";
    if (language === "typescript" && !filename.endsWith(".ts")) throw new Error(`Unsupported example file: ${path}`);
    watch(filename);
    const source = await readFile(filename, "utf8");
    const imports = exampleImports(filename, source);
    const code = language === "vue" ? await formatVueExample(source) : (await formatDocsCode(source, { parser: "typescript" })).trimEnd();
    if (language === "vue") validateExampleVue(filename, code);
    files.set(path, { path, ...await preparePlaygroundCodeHighlight(code, language, true) });
    for (const specifier of imports) {
      if (!specifier.startsWith(".")) continue;
      const target = resolve(dirname(filename), specifier);
      await visit(/\.[\w]+$/.test(specifier) ? target : `${target}.ts`);
    }
  }
  await visit(entry);
  return [...files.values()];
}

function ownsSource(source: string) {
  const root = parse(source).descriptor.template?.ast?.children.find(node => "tag" in node);
  return root && "tag" in root && root.tag === "PlaygroundExample" && root.props.some(prop =>
    prop.type === 7 && prop.name === "bind" && prop.arg?.type === 4 && ["code", "sources"].includes(prop.arg.content));
}

function emitExampleModule(source: string | PlaygroundCodeHighlight | ExampleSourceFile[], compress: boolean, readonlySource?: string) {
  if (!compress) {
    const alternate = readonlySource === undefined ? "" : ` export const readonlySource = ${JSON.stringify(readonlySource)};`
    return `export default ${JSON.stringify(source)};${alternate}`
  }

  // The server must have prepared code ready on import. Store its repeated markup compactly in the Worker.
  const payload = gzipSync(JSON.stringify({ source, readonlySource })).toString("base64")
  return `import { Buffer } from "node:buffer"
import { gunzipSync } from "node:zlib"
const { source, readonlySource } = JSON.parse(gunzipSync(Buffer.from(${JSON.stringify(payload)}, "base64")).toString("utf8"))
export default source
${readonlySource === undefined ? "" : "export { readonlySource }"}`
}

export function highlightExamples() {
  return {
    name: "playground:highlight-examples",
    enforce: "pre" as const,
    async load(this: { addWatchFile(file: string): void; environment?: { mode: string; config: { consumer: "client" | "server" } } }, id: string) {
      const compress = this.environment?.mode === "build" && this.environment.config.consumer === "server"
      if (id.endsWith(exampleSourceQuery)) {
        const filename = id.slice(0, -exampleSourceQuery.length);
        const language = sourceLanguages.get(extname(filename));
        if (!language) throw new Error(`Unsupported example source: ${filename}`);
        this.addWatchFile(filename);
        const source = await readFile(filename, "utf8");
        const code = language === "vue" ? await formatVueExample(source)
          : language === "css" ? source
          : language === "shellscript" ? source.trimEnd()
          : (await formatDocsCode(source, { filepath: filename })).trimEnd();
        if (language === "vue") validateExampleControls(filename, parse(code).descriptor.template);
        return emitExampleModule(await preparePlaygroundCodeHighlight(code, language), compress)
      }
      if (id.endsWith(`.vue${exampleFilesQuery}`)) {
        const files = await readExampleFiles(id.slice(0, -exampleFilesQuery.length), file => this.addWatchFile(file));
        return emitExampleModule(files, compress)
      }
      if (!id.endsWith(`.vue${exampleCodeQuery}`)) return;

      const filename = id.slice(0, -exampleCodeQuery.length);
      this.addWatchFile(filename);

      const source = await readFile(filename, "utf8");
      const ownership = catalogSource(filename);
      if (ownership?.sourceFile || ownsSource(source)) return "export default undefined;";
      const explicitSource = filename.includes("/components/catalog/sources/");
      if (explicitSource) exampleImports(filename, source);
      const variants = readonlyExampleSources(source);
      const highlight = async (raw: string) => {
        const code = await formatExample(raw, ownership?.restore, filename);
        const missing = exampleImports(filename, code, { sharedPreview: !explicitSource }).find(specifier => specifier.startsWith("."));
        if (missing) throw new Error(`${basename(filename)} imports ${missing}. Use ?example-files&raw for related files.`);
        validateExampleVue(filename, code);
        return highlightExampleCode(code, "vue", true);
      };
      const html = await highlight(variants?.editable ?? source);
      return emitExampleModule(html, compress, variants ? await highlight(variants.readonly) : undefined)
    },
  };
}
