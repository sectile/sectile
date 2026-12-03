import ts from "typescript";
import { camelize, toHandlerKey } from "vue";
import type { SFCDescriptor } from "vue/compiler-sfc";
import { isSameNameVueBinding } from "../app/utils/vue-example-templates.ts";

type Template = NonNullable<SFCDescriptor["template"]>;
type Tag = Extract<NonNullable<Template["ast"]>["children"][number], { tag: string }>;
type Attribute = Tag["props"][number];

function literalKeys(expression: ts.Expression | undefined, renderTime: boolean): string[] | undefined {
  if (!expression || !ts.isObjectLiteralExpression(expression)) return;
  const keys: string[] = [];
  for (const property of expression.properties) {
    const { name } = property;
    if (!name || !(ts.isIdentifier(name) || ts.isStringLiteral(name)) || name.text === "__proto__") return;
    if (ts.isPropertyAssignment(property)) {
      const value = property.initializer;
      if (renderTime && !(ts.isStringLiteral(value) || ts.isNumericLiteral(value) || ts.isArrowFunction(value) ||
          ts.isFunctionExpression(value) || value.kind === ts.SyntaxKind.TrueKeyword ||
          value.kind === ts.SyntaxKind.FalseKeyword || value.kind === ts.SyntaxKind.NullKeyword)) return;
    } else if (!ts.isMethodDeclaration(property) && !(ts.isShorthandPropertyAssignment(property) && !renderTime)) {
      return;
    }
    keys.push(name.text);
  }
  return keys;
}

function formBindingKeys(options: ts.Expression | undefined) {
  if (!options || !ts.isObjectLiteralExpression(options) || !literalKeys(options, false)) return;
  const events = options.properties.find(prop => prop.name && (ts.isIdentifier(prop.name) || ts.isStringLiteral(prop.name)) && prop.name.text === "events");
  if (!events) return ["submit"];
  const keys = ts.isPropertyAssignment(events) ? literalKeys(events.initializer, false) : undefined;
  if (keys) return [...keys.map(toHandlerKey), "submit"];
}

function setupBags(descriptor: SFCDescriptor) {
  const script = ts.createSourceFile("setup.ts", descriptor.scriptSetup?.content ?? "", ts.ScriptTarget.Latest);
  const factories = new Map<string, string>();
  const references = new Map<string, number>();
  function count(node: ts.Node) {
    if (ts.isIdentifier(node)) references.set(node.text, (references.get(node.text) ?? 0) + 1);
    ts.forEachChild(node, count);
  }
  count(script);
  for (const statement of script.statements) {
    if (!ts.isImportDeclaration(statement) || !ts.isStringLiteral(statement.moduleSpecifier) ||
        statement.moduleSpecifier.text !== "@connextable/ui") continue;
    const bindings = statement.importClause?.namedBindings;
    if (!bindings || !ts.isNamedImports(bindings)) continue;
    for (const { propertyName, name } of bindings.elements) {
      const factory = (propertyName ?? name).text;
      if (factory === "defineComponentHandlers" || factory === "defineFormHandlers") factories.set(name.text, factory);
    }
  }

  const bags = new Map<string, readonly string[]>();
  for (const statement of script.statements) {
    if (!ts.isVariableStatement(statement) || !(statement.declarationList.flags & ts.NodeFlags.Const)) continue;
    for (const { name, initializer } of statement.declarationList.declarations) {
      if (!initializer) continue;
      let keys = literalKeys(initializer, false);
      if (ts.isCallExpression(initializer) && ts.isIdentifier(initializer.expression)) {
        const factory = factories.get(initializer.expression.text);
        if (factory === "defineComponentHandlers") keys = literalKeys(initializer.arguments[1], false)?.map(toHandlerKey);
        if (factory === "defineFormHandlers" && ts.isObjectBindingPattern(name)) {
          const formKeys = formBindingKeys(initializer.arguments[0]);
          for (const element of name.elements) {
            const property = element.propertyName ?? element.name;
            if (formKeys && !element.dotDotDotToken && !element.initializer && ts.isIdentifier(element.name)
              && (ts.isIdentifier(property) || ts.isStringLiteral(property)) && property.text === "bindings"
              && references.get(element.name.text) === 1) bags.set(element.name.text, formKeys);
          }
        }
      }
      if (keys && ts.isIdentifier(name) && references.get(name.text) === 1) bags.set(name.text, keys);
    }
  }
  return bags;
}

function attributeKeys(prop: Attribute): string[] | undefined {
  if (prop.type === 6) return [prop.name];
  if (["if", "else-if", "else", "slot"].includes(prop.name)) return [];
  if (prop.modifiers.length || (prop.arg && (prop.arg.type !== 4 || !prop.arg.isStatic))) return;
  const name = prop.arg?.type === 4 ? prop.arg.content : undefined;
  if (prop.name === "bind" && name) return [name];
  if (prop.name === "on" && name) return [toHandlerKey(camelize(name))];
  if (prop.name === "model") return [name ?? "modelValue", `onUpdate:${name ?? "modelValue"}`];
}

export function exampleVueBindingEdits(source: string, descriptor: SFCDescriptor) {
  const template = descriptor.template;
  const edits: { start: number; end: number; text: string }[] = [];
  const bags = source.includes("v-bind=") ? setupBags(descriptor) : new Map<string, readonly string[]>();

  function spreadKeys(expression: string, scoped: boolean) {
    const file = ts.createSourceFile("spread.ts", `(${expression})`, ts.ScriptTarget.Latest);
    const [statement] = file.statements;
    if (!statement || !ts.isExpressionStatement(statement) || !ts.isParenthesizedExpression(statement.expression)) return;
    const value = statement.expression.expression;
    if (ts.isIdentifier(value)) {
      if (scoped) return;
      // A binding used elsewhere in the template can escape or be mutated.
      const name = value.text.replaceAll("$", "\\$");
      const references = template?.content.match(new RegExp(`(?<![\\w$])${name}(?![\\w$])`, "g"))?.length;
      if (references === 1) return bags.get(value.text);
    } else {
      return literalKeys(value, true);
    }
  }

  function visit(nodes: NonNullable<Template["ast"]>["children"], inheritedScope: boolean) {
    for (const node of nodes) {
      if (!("tag" in node)) continue;
      const { props } = node;
      const scoped = inheritedScope || props.some(prop => prop.type === 7 && (prop.name === "for" || prop.name === "slot"));
      if (props.length) {
        const attributes = props.map(prop => prop.type === 7 && prop.name === "bind" && !prop.modifiers.length &&
          prop.arg?.type === 4 && prop.arg.isStatic && prop.exp?.type === 4 &&
          isSameNameVueBinding(prop.arg.content, prop.exp.content) ? `:${prop.arg.content}` : prop.loc.source);
        const spreadIndex = props.findIndex(prop => prop.type === 7 && prop.name === "bind" && !prop.arg);
        const spread = props[spreadIndex];
        if (node.tagType === 1 && spreadIndex > 0 && spread?.type === 7 && !spread.modifiers.length && spread.exp?.type === 4) {
          const keys = spreadKeys(spread.exp.content, scoped);
          const others = props.filter((_, index) => index !== spreadIndex).map(attributeKeys);
          // Moving the spread also joins the two explicit prop groups. Only join disjoint keys.
          const allKeys = [...(keys ?? []), ...others.flatMap(group => group ?? [])].map(key => camelize(key).toLowerCase());
          const normalizesInOrder = keys?.some(key => key === "class" || key === "style") &&
            others.some(group => group?.some(key => key === "class" || key === "style"));
          if (keys && !normalizesInOrder && others.every(group => group !== undefined) && allKeys.length === new Set(allKeys).size) {
            attributes.unshift(...attributes.splice(spreadIndex, 1));
          }
        }
        if (props.some((prop, index) => prop.loc.source !== attributes[index])) {
          const text = props.map((prop, index) => {
            const previous = props[index - 1];
            const gap = previous ? source.slice(previous.loc.end.offset, prop.loc.start.offset) : "";
            return gap + attributes[index];
          }).join("");
          edits.push({ start: props[0]!.loc.start.offset, end: props.at(-1)!.loc.end.offset, text });
        }
      }
      if (node.tag !== "pre" && node.tag !== "textarea") visit(node.children, scoped);
    }
  }

  visit(template?.ast?.children ?? [], false);
  return edits;
}
