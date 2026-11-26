import assert from "node:assert/strict";
import test from "node:test";
import { createSSRApp, h } from "vue";
import { renderToString } from "vue/server-renderer";
import { HostPortal, HostProvider, ThemeProvider, defineTheme } from "@connextable/ui";
import { parse } from "postcss";
import { renderedElements } from "./rendered-elements.mjs";

test("nested themes preserve their effective styles when sharing an SSR portal target", async () => {
  const outer = defineTheme({ colorScheme: "dark", tokens: { "color-surface": "#19232b", "space-md": "1rem" } });
  const inner = defineTheme({ tokens: { "color-surface": "#26344a" } });
  const app = createSSRApp({
    render: () => h(HostProvider, { portalTarget: "#fixtures" }, {
      default: () => h(ThemeProvider, { theme: outer }, () => [
        h(HostPortal, null, () => h("p", "outer")),
        h(ThemeProvider, { theme: inner }, () => h(HostPortal, null, () => h("p", "inner"))),
      ]),
    }),
  });
  const context = {};
  await renderToString(app, context);
  const elements = renderedElements(context.teleports["#fixtures"]);
  for (const [text, surface] of [["outer", "#19232b"], ["inner", "#26344a"]]) {
    const paragraph = elements.find(element => element.tag === "p" && element.text === text);
    assert.ok(paragraph, `${text} portal content`);
    const inherited = new Map();
    for (let element = paragraph; element; element = element.parent) {
      const style = element.attrs.get("style");
      if (!style) continue;
      const declarations = new Map();
      parse(`x { ${style} }`).walkDecls(({ prop, value }) => { declarations.set(prop, value); });
      for (const [prop, value] of declarations) if (!inherited.has(prop)) inherited.set(prop, value);
    }
    assert.equal(inherited.get("--ui-color-surface"), surface);
    assert.equal(inherited.get("--ui-space-md"), "1rem");
    assert.equal(inherited.get("color-scheme"), "dark");
  }
});
