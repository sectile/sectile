/// <reference types="node" />

import { readFile } from "node:fs/promises";
import { format } from "prettier";
import { babelParse, parse } from "vue/compiler-sfc";
import * as lightboxMedia from "../app/data/lightbox-media.ts";
import { highlightExampleCode } from "../app/utils/highlight-example-code.ts";

const exampleCodeQuery = "?example-code&raw";
const previewClass = /^example-(?:actions|column-heading|label|surface)(?:$|__|--)/;

type SourceEdit = { start: number; end: number; text: string };

function applyEdits(source: string, edits: SourceEdit[]) {
  for (const { start, end, text } of edits.sort((a, b) => b.start - a.start)) {
    source = source.slice(0, start) + text + source.slice(end);
  }
  return source;
}

async function formatVueExample(source: string) {
  const code = (await format(source, { parser: "vue", htmlWhitespaceSensitivity: "ignore" })).trimEnd();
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

function removePreviewClasses(source: string) {
  if (!source.includes("example-")) return source;
  const nodes = [...(parse(source).descriptor.template?.ast?.children ?? [])];
  const edits: SourceEdit[] = [];
  for (const node of nodes) {
    if (!("tag" in node)) continue;
    nodes.push(...node.children);
    for (const attr of node.props) {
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

export async function formatExample(source: string) {
  const { descriptor } = parse(source);
  const externalStyles = descriptor.styles.filter(style => "src" in style.attrs);
  if (!source.includes("<PlaygroundExample") && !source.includes("~/data/lightbox-media") && !externalStyles.length) {
    return formatVueExample(removePreviewClasses(source));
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
  if (example) {
    const copyFooter = example.props.some(prop => prop.type === 6 && prop.name === "copy-footer");
    const preview = example.children.map((node) => {
      if ("tag" in node && node.tag === "template") {
        const slot = node.props.find(prop => prop.name === "slot" && "arg" in prop);
        if (slot && "arg" in slot) {
          const name = slot.arg && "content" in slot.arg ? slot.arg.content : undefined;
          const children = node.children.map(child => child.loc.source).join("\n");
          if (name === "footer" && copyFooter) {
            const condition = node.props.find(prop => prop.name === "if");
            return `<footer${condition ? ` ${condition.loc.source}` : ""}>\n${children}\n</footer>`;
          }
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

  source = removePreviewClasses(applyEdits(source, edits));
  return formatVueExample(source);
}

export function highlightExamples() {
  return {
    name: "playground:highlight-examples",
    enforce: "pre" as const,
    async load(this: { addWatchFile(file: string): void }, id: string) {
      if (!id.endsWith(`.vue${exampleCodeQuery}`)) return;

      const filename = id.slice(0, -exampleCodeQuery.length);
      this.addWatchFile(filename);

      const source = await readFile(filename, "utf8");
      const variants = readonlyExampleSources(source);
      const highlight = async (code: string) => highlightExampleCode(
        await formatExample(code),
      );
      const html = await highlight(variants?.editable ?? source);
      if (variants) {
        const readonlyHtml = await highlight(variants.readonly);
        return `export default ${JSON.stringify(html)}; export const readonlySource = ${JSON.stringify(readonlyHtml)};`;
      }

      return `export default ${JSON.stringify(html)};`;
    },
  };
}
