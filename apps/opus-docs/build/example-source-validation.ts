import { compileScript, compileTemplate, parse, type SFCTemplateBlock } from "vue/compiler-sfc";
import ts from "typescript";
import { componentNames } from "../../../packages/ui/src/public-registry.ts";
import docsPackage from "../package.json" with { type: "json" };
import uiPackage from "../../../packages/ui/package.json" with { type: "json" };

const publicImports = new Set([
  ...Object.keys(docsPackage.dependencies),
  ...Object.keys(uiPackage.exports).filter(path => path.startsWith("./")).map(path => uiPackage.name + path.slice(1)),
]);

const globalExampleComponents = new Set(["ClientOnly", ...componentNames.map(name => `UI${name}`)]);

const controlComponents = new Map([
  ["button", "UIButton"],
  ["form", "UIForm"],
  ["input", "UIInput or a dedicated input component"],
  ["textarea", "UIInput with multiline"],
  ["select", "UISelect with options"],
  ["option", "UISelect with options"],
  ["optgroup", "UISelect with options"],
  ["datalist", "UICombobox"],
]);

export function validateExampleControls(filename: string, template: SFCTemplateBlock | null) {
  const pending = [...(template?.ast?.children ?? [])];
  for (const node of pending) {
    if (!("tag" in node)) continue;
    const component = controlComponents.get(node.tag);
    if (component) throw new Error(`${filename}:${node.loc.start.line}: use ${component} for <${node.tag}> in docs examples.`);
    pending.push(...node.children);
  }
}

export function validateExampleVue(filename: string, code: string) {
  const { descriptor, errors } = parse(code, { filename });
  if (errors.length) throw new Error(`${filename}: ${errors.join("\n")}`);
  if (!descriptor.template) return;

  const script = descriptor.script || descriptor.scriptSetup ? compileScript(descriptor, { id: filename }) : undefined;
  const compiled = compileTemplate({
    source: descriptor.template.content, filename, id: filename,
    compilerOptions: { bindingMetadata: script?.bindings, expressionPlugins: ["typescript"] },
  });
  if (compiled.errors.length) throw new Error(`${filename}: ${compiled.errors.join("\n")}`);
  const unresolved = compiled.ast?.components.filter(name => !globalExampleComponents.has(name)) ?? [];
  if (unresolved.length) {
    throw new Error(`${filename}: import ${unresolved.join(", ")} or use a public component name in the copyable example.`);
  }

  const output = ts.createSourceFile(`${filename}.ts`, compiled.code, ts.ScriptTarget.Latest, true);
  const render = output.statements.find((statement): statement is ts.FunctionDeclaration =>
    ts.isFunctionDeclaration(statement) && statement.name?.text === "render");
  const context = render?.parameters[0]?.name;
  if (!render || !context || !ts.isIdentifier(context)) return;
  const contextName = context.text;
  const missing = new Set<string>();
  function visit(node: ts.Node) {
    if (ts.isPropertyAccessExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === contextName &&
      !node.name.text.startsWith("$")) missing.add(node.name.text);
    ts.forEachChild(node, visit);
  }
  visit(render);
  if (missing.size) throw new Error(`${filename}: the copyable template has no binding for ${[...missing].join(", ")}.`);
}

export function exampleImports(filename: string, code: string, { sharedPreview = false } = {}) {
  const imports = new Set<string>();
  function add(specifier: string) {
    if (!publicImports.has(specifier) && !/^\.\.?\//.test(specifier)) {
      throw new Error(`${filename}: example imports ${specifier} outside its public dependencies.`);
    }
    imports.add(specifier);
  }

  function checkSelectors(text: string) {
    if (/\[\s*data-(?:scope|part)\s*=/.test(text)) {
      throw new Error(`${filename}: use public slots, props or style tokens to address component parts.`);
    }
  }

  function checkScript(script: string) {
    const file = ts.createSourceFile(`${filename}.ts`, script, ts.ScriptTarget.Latest, true);
    function visit(node: ts.Node) {
      if ((ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) && node.moduleSpecifier && ts.isStringLiteral(node.moduleSpecifier)) {
        add(node.moduleSpecifier.text);
      } else if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
        checkSelectors(node.text);
      }
      if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword &&
        node.arguments[0] && ts.isStringLiteralLike(node.arguments[0])) add(node.arguments[0].text);
      if (ts.isImportTypeNode(node) && ts.isLiteralTypeNode(node.argument) && ts.isStringLiteral(node.argument.literal)) {
        add(node.argument.literal.text);
      }
      if (ts.isNewExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === "IntersectionObserver") {
        throw new Error(filename + ": use InView for element visibility in copyable examples.");
      }
      if (sharedPreview && (
        (ts.isNewExpression(node) && ts.isIdentifier(node.expression) && /^(?:Resize|Mutation)Observer$/.test(node.expression.text)) ||
        (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression) && node.expression.name.text === "getBoundingClientRect")
      )) {
        throw new Error(filename + ": DOM measurement in the preview needs an explicit copyable source.");
      }
      ts.forEachChild(node, visit);
    }
    visit(file);
  }

  if (filename.endsWith(".vue")) {
    const { descriptor, errors } = parse(code, { filename });
    if (errors.length) throw new Error(`${filename}: ${errors.join("\n")}`);
    validateExampleControls(filename, descriptor.template);
    for (const script of [descriptor.script, descriptor.scriptSetup]) {
      if (script?.src) add(script.src);
      if (script) checkScript(script.content);
    }
    for (const style of descriptor.styles) {
      if (style.src) throw new Error(`${filename}: include styles in the copyable Vue file.`);
      checkSelectors(style.content);
    }
    const pending = [...(descriptor.template?.ast?.children ?? [])];
    for (const node of pending) {
      if (!("tag" in node)) continue;
      if (/^(?:(?:Playground|Docs|GuidePreview)[A-Z]|(?:LayoutExamplePreview|WireframePlaceholder)$)/.test(node.tag)) {
        throw new Error(`${filename}: ${node.tag} belongs to the docs preview.`);
      }
      pending.push(...node.children);
    }
  } else {
    checkScript(code);
  }
  return [...imports];
}
