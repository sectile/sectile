import { format, type Options } from "prettier";
import { camelize } from "vue";
import { parse } from "vue/compiler-sfc";

export function formatDocsCode(source: string, options: Options) {
  return format(source, { ...options, semi: false });
}

const identifier = /^[$_\p{ID_Start}][$\u200C\u200D\p{ID_Continue}]*$/u;

export async function formatVueExample(source: string, filename: string) {
  const nodes = parse(source, { filename, sourceMap: false }).descriptor.template?.ast?.children ?? [];
  const bindings: { start: number; end: number; name: string }[] = [];

  function visit(children: typeof nodes) {
    for (const node of children) {
      if (node.type !== 1) continue;
      for (const prop of node.props) {
        if (prop.type !== 7 || prop.name !== "bind" || prop.modifiers.length) continue;
        const { arg, exp } = prop;
        if (arg?.type !== 4 || !arg.isStatic || exp?.type !== 4) continue;
        const name = camelize(arg.content);
        if (!identifier.test(name) || exp.content.trim() !== name) continue;
        bindings.push({ start: prop.loc.start.offset, end: prop.loc.end.offset, name: arg.content });
      }
      visit(node.children);
    }
  }

  visit(nodes);
  let offset = 0;
  let code = "";
  for (const { start, end, name } of bindings) {
    code += source.slice(offset, start) + `:${name}`;
    offset = end;
  }
  return (await formatDocsCode(code + source.slice(offset), { filepath: filename })).trimEnd();
}
