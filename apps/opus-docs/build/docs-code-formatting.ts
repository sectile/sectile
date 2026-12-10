import { format, type Options } from "prettier";
import { camelize } from "vue";
import { parse } from "vue/compiler-sfc";

export function formatDocsCode(source: string, options: Options) {
  return format(source, { ...options, semi: false, singleQuote: true });
}

const identifier = /^[$_\p{ID_Start}][$\u200C\u200D\p{ID_Continue}]*$/u;

export async function formatVueExample(source: string, filename: string) {
  const nodes = parse(source, { filename, sourceMap: false }).descriptor.template?.ast?.children ?? [];
  const edits: { start: number; end: number; replacement: string }[] = [];

  function visit(children: typeof nodes) {
    for (const node of children) {
      if (node.type !== 1) continue;
      if (node.tag === "WireframePlaceholder") {
        edits.push({
          start: node.loc.start.offset,
          end: node.loc.end.offset,
          replacement: "<!-- 여기에 콘텐츠를 넣습니다. -->",
        });
        continue;
      }
      for (const prop of node.props) {
        if (prop.type !== 7 || prop.name !== "bind" || prop.modifiers.length) continue;
        const { arg, exp } = prop;
        if (arg?.type !== 4 || !arg.isStatic || exp?.type !== 4) continue;
        const name = camelize(arg.content);
        if (!identifier.test(name) || exp.content.trim() !== name) continue;
        edits.push({ start: prop.loc.start.offset, end: prop.loc.end.offset, replacement: `:${arg.content}` });
      }
      visit(node.children);
    }
  }

  visit(nodes);
  let offset = 0;
  let code = "";
  for (const { start, end, replacement } of edits) {
    code += source.slice(offset, start) + replacement;
    offset = end;
  }
  return (await formatDocsCode(code + source.slice(offset), { filepath: filename })).trimEnd();
}
