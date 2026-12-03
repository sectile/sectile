import { readdir, readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import { parse } from "vue/compiler-sfc";
import { catalog } from "../app/data/catalog.ts";
import { arrangeCatalogExamples } from "../app/data/catalog-example-sections.ts";
import { catalogExampleSourcePath, catalogGuides } from "../app/data/catalog-guides.ts";
import { guideApiRows } from "../app/data/catalog-reference.ts";
import { readExampleComponentBindings } from "./example-event-bindings.ts";

const moduleID = "virtual:catalog-reference-examples";
const resolvedID = `\0${moduleID}`;
const base = new URL("../app/components/catalog/", import.meta.url);
const app = new URL("../app/", import.meta.url);
const standalonePages = new URL("pages/components/", app);

function kebab(name: string) {
  return name.replace(/[A-Z]/g, value => `-${value.toLowerCase()}`).replace(/^-/, "");
}

export function exampleUses(source: string, title: string, parts: readonly string[]) {
  const { descriptor } = parse(source);
  const script = [descriptor.script?.content, descriptor.scriptSetup?.content].filter(Boolean).join("\n");
  const boundKeys = readExampleComponentBindings(script);
  const used = new Set<string>();
  const rootProps = new Set<string>();
  const aliases = new Set([title, ...parts]);
  const pending = (descriptor.template?.ast?.children ?? []).map(node => ({ node, parent: "" }));

  for (const { node, parent } of pending) {
    if (!("tag" in node)) continue;
    const component = node.tag.replace(/^UI(?=[A-Z])/, "");
    for (const child of node.children) pending.push({ node: child, parent: component });
    if (node.tag === "template") {
      if (!aliases.has(parent)) continue;
      for (const prop of node.props) {
        if (prop.type === 7 && prop.name === "slot" && prop.arg?.type === 4) used.add(`#${prop.arg.content}`);
      }
      continue;
    }
    if (!aliases.has(component)) continue;
    used.add(component);
    for (const prop of node.props) {
      if (prop.type === 6) {
        used.add(prop.name);
        if (component === title) rootProps.add(prop.name);
        continue;
      }
      const arg = prop.arg?.type === 4 ? prop.arg.content : undefined;
      if (prop.name === "bind" && arg) {
        used.add(arg);
        if (component === title) rootProps.add(arg);
      }
      if (prop.name === "bind" && !prop.arg && prop.exp?.type === 4) {
        for (const key of boundKeys(prop.exp.content)) {
          if (key.kind === "event") used.add(`@${kebab(key.name)}`);
          else {
            used.add(key.name);
            if (component === title) rootProps.add(key.name);
          }
        }
      }
      if (prop.name === "model") used.add(arg ? `v-model:${arg}` : "v-model");
      if (prop.name === "slot") used.add(`#${arg ?? "default"}`);
      if (prop.name === "on" && arg) used.add(`@${arg}`);
    }
  }

  // Controller options are expressions in script setup, while components are tags in the template.
  const scriptProps = new Set([...script.matchAll(/\b([A-Za-z][\w]*)\s*:/g)].flatMap(([, name]) => [name!, kebab(name!)]));
  for (const part of parts) {
    if (/^(?:use|create|track)[A-Z]/.test(part) && script.includes(`${part}(`)) used.add(part);
  }
  return { used, scriptProps, rootProps };
}

function exampleHeadings(source: string) {
  const { descriptor } = parse(source);
  const titles = new Map<string, string>();
  const imports = new Set<string>();
  const pending = [...(descriptor.template?.ast?.children ?? [])];
  for (const node of pending) {
    if (!("tag" in node)) continue;
    pending.push(...node.children);
    const id = node.props.find(prop => prop.type === 6 && prop.name === "id");
    const title = node.props.find(prop => prop.type === 6 && prop.name === "title");
    if (id?.type !== 6 || !id.value) continue;
    if (title?.type === 6 && title.value) {
      titles.set(id.value.content, title.value.content);
    } else if (/^h[1-6]$/.test(node.tag)) {
      const text = node.children.map(child => child.type === 2 ? child.content : "").join("").trim();
      if (text) titles.set(id.value.content, text);
    }
  }

  for (const script of [descriptor.script, descriptor.scriptSetup]) {
    if (!script) continue;
    const file = ts.createSourceFile("example.ts", script.content, ts.ScriptTarget.Latest);
    function visit(node: ts.Node) {
      if (ts.isImportDeclaration(node) && ts.isStringLiteral(node.moduleSpecifier)
        && node.moduleSpecifier.text.endsWith(".vue") && !node.importClause?.isTypeOnly) {
        imports.add(node.moduleSpecifier.text);
      }
      if (ts.isObjectLiteralExpression(node)) {
        const props = new Map<string, string>();
        for (const prop of node.properties) {
          if (ts.isPropertyAssignment(prop) && (ts.isIdentifier(prop.name) || ts.isStringLiteral(prop.name))
            && ts.isStringLiteral(prop.initializer)) props.set(prop.name.text, prop.initializer.text);
        }
        const id = props.get("id");
        const title = props.get("title");
        if (id && title) titles.set(id, title);
      }
      ts.forEachChild(node, visit);
    }
    visit(file);
  }
  return { titles, imports };
}

async function readStandaloneExampleTitles(watch: (file: string) => void) {
  const sources = new Map<string, Promise<ReturnType<typeof exampleHeadings>>>();
  function read(url: URL) {
    let source = sources.get(url.href);
    if (!source) {
      watch(fileURLToPath(url));
      source = readFile(url, "utf8").then(exampleHeadings);
      sources.set(url.href, source);
    }
    return source;
  }

  const files = (await readdir(standalonePages)).filter(name => name.endsWith(".vue") && !name.startsWith("["));
  const pages = await Promise.all(files.map(async file => {
    const page = new URL(file, standalonePages);
    const { titles, imports } = await read(page);
    const examples = await Promise.all([...imports].map(specifier => {
      if (/^[~@]\//.test(specifier)) return read(new URL(specifier.slice(2), app));
      if (specifier.startsWith(".")) return read(new URL(specifier, page));
      return undefined;
    }));
    return [file.slice(0, -4), Object.fromEntries([...examples.flatMap(example => example ? [...example.titles] : []), ...titles])] as const;
  }));
  return Object.fromEntries(pages);
}

export function catalogReferenceExamples() {
  return {
    name: "playground:catalog-reference-examples",
    resolveId(id: string) { return id === moduleID ? resolvedID : undefined; },
    async load(this: { addWatchFile(path: string): void }, id: string) {
      if (id !== resolvedID) return;
      const output: Record<string, Record<string, string>> = {};
      await Promise.all(catalog.map(async entry => {
        const guide = catalogGuides[entry.slug];
        if (!guide) throw new Error(`Missing component guide for ${entry.slug}`);
        const sections = [
          { id: "basic-example", file: `${entry.slug}.vue`, sourceFile: guide.sourceFile, parts: undefined },
          ...arrangeCatalogExamples(guide.examples ?? [], guide.sections)
            .flatMap(phase => phase.examples)
            .map(example => ({ ...example, file: `examples/${example.id}.vue` })),
        ];
        const notes = guideApiRows(entry.slug, guide.api).map(row => row.name);
        const results = await Promise.all(sections.map(async example => {
          const file = fileURLToPath(new URL(catalogExampleSourcePath(example.file, example.sourceFile), base));
          this.addWatchFile(file);
          const content = await readFile(file, "utf8");
          return { example, ...exampleUses(content, entry.title, entry.parts ?? []) };
        }));

        const links: Record<string, string> = {};
        for (const name of new Set([...(entry.parts ?? []), ...notes])) {
          const tokens = name.split(/\s+\/\s+|,\s*/);
          const matchesTemplate = ({ used, rootProps }: ReturnType<typeof exampleUses>) => tokens.some(token =>
            (token === "readonly" || token === "disabled" ? rootProps : used).has(token));
          const matchesScript = (found: Set<string>) => tokens.some(token =>
            /^(?:source|defaultExpansion|defaultAccessState|rowSelection|isCellDisabled)$/.test(token) && found.has(token));
          const match = results.find(({ example }) => example.parts?.includes(name))
            ?? results.find(result => result.example.id !== "basic-example" && matchesTemplate(result))
            ?? results.find(result => matchesTemplate(result) || matchesScript(result.scriptProps));
          if (match) links[name] = match.example.id;
        }
        output[entry.slug] = links;
      }));
      const titles = await readStandaloneExampleTitles(file => this.addWatchFile(file));
      return `export const standaloneExampleTitles = ${JSON.stringify(titles)};\nexport default ${JSON.stringify(output)};`;
    },
  };
}
