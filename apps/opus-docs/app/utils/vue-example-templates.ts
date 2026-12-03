import { camelize } from "vue";
import type { PublicComponentName } from "../../../../packages/ui/src/public-registry";

type VueExampleAttribute = string | number | boolean | { expression: string } | undefined;
declare const vueExampleCodeBrand: unique symbol;
export type VueExampleCode = string & { readonly [vueExampleCodeBrand]: true };

export function vueAttribute(value: string) {
  return value.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;");
}

export function isSameNameVueBinding(name: string, expression: string) {
  const identifier = expression.trim();
  return /^[$_\p{ID_Start}][$\u200C\u200D\p{ID_Continue}]*$/u.test(identifier) && camelize(name) === identifier;
}

export function vueExampleCode(
  component: `UI${PublicComponentName}`,
  {
    script,
    attributes,
    children = [],
  }: {
    script: readonly string[];
    attributes: Record<string, VueExampleAttribute>;
    children?: readonly string[];
  },
): VueExampleCode {
  const props = Object.entries(attributes).flatMap(([key, value]) => {
    if (value === undefined) return [];
    const name = key.replace(/[A-Z]/g, match => `-${match.toLowerCase()}`);
    if (value === true) return [name];
    if (typeof value === "string") return [`${name}="${vueAttribute(value)}"`];
    const expression = typeof value === "object" ? value.expression : String(value);
    return [isSameNameVueBinding(name, expression) ? `:${name}` : `:${name}="${vueAttribute(expression)}"`];
  });
  const opening = [`  <${component}`, ...props].join(" ");
  const end = children.length ? ">" : " />";
  const tag = opening.length + end.length <= 80
    ? [opening + end]
    : [`  <${component}`, ...props.map(prop => `    ${prop}`), `  ${end.trimStart()}`];
  const template = children.length
    ? [...tag, ...children.map(line => `    ${line}`), `  </${component}>`]
    : tag;

  const scriptSource = script.join("\n").trim();
  const setup = scriptSource ? ['<script setup lang="ts">', scriptSource, "</script>", ""] : [];
  return [...setup, "<template>", ...template, "</template>"].join("\n") as VueExampleCode;
}
