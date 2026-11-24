import assert from "node:assert/strict";
import test from "node:test";
import { createSSRApp, h } from "vue";
import { renderToString } from "vue/server-renderer";
import { HostPortal, HostProvider, ThemeProvider, defineTheme } from "@connextable/ui";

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
  const html = context.teleports["#fixtures"];
  assert.match(html, /--ui-color-surface:#19232b;--ui-space-md:1rem;color-scheme:dark;[^>]*><p>outer<\/p>/);
  assert.match(html, /--ui-color-surface:#26344a;--ui-space-md:1rem;color-scheme:dark;[^>]*><p>inner<\/p>/);
});
