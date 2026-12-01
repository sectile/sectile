import { readFileSync } from "node:fs";
import vue from "@vitejs/plugin-vue";
import ts from "typescript";
import { defineConfig } from "vite";
import { assertPublicExports, autoImportedUtilityNames, componentNames, composableNames, publicComponents, publicFactories, utilityNames } from "./src/public-registry.ts";
import { resolvePublicComponentPorts } from "./src/public-component-ports.ts";
import { styleTokenPlugin } from "./postcss-style-tokens.ts";

function assertComponentBindings() {
  const file = new URL("./src/index.ts", import.meta.url);
  const entry = ts.createSourceFile(file.pathname, readFileSync(file, "utf8"), ts.ScriptTarget.Latest, true);
  const bound = new Set<string>();
  for (const statement of entry.statements) {
    if (!ts.isVariableStatement(statement) || !statement.modifiers?.some(modifier => modifier.kind === ts.SyntaxKind.ExportKeyword)) continue;
    for (const { name, initializer } of statement.declarationList.declarations) {
      if (!ts.isIdentifier(name) || !initializer || !ts.isCallExpression(initializer)
        || !ts.isIdentifier(initializer.expression) || initializer.expression.text !== "bindPublicComponent") continue;
      const [registeredName, implementation, definition] = initializer.arguments;
      if (registeredName && ts.isStringLiteral(registeredName) && registeredName.text === name.text
        && hasMember(implementation, "source", name.text)
        && hasMember(definition, "publicComponents", name.text)) bound.add(name.text);
    }
  }
  const missing = componentNames.filter(name => !bound.has(name));
  if (missing.length) throw new Error(`Public components without a contract binding: ${missing.join(", ")}`);
}

function hasMember(node: ts.Expression | undefined, object: string, member: string) {
  return node && ts.isPropertyAccessExpression(node) && ts.isIdentifier(node.expression)
    && node.expression.text === object && node.name.text === member;
}

export default defineConfig({
  css: { postcss: { plugins: [styleTokenPlugin()] } },
  plugins: [vue(), {
    name: "connextable-ui:auto-imports",
    generateBundle(_, bundle) {
      const entry = bundle["index.js"];
      if (entry?.type !== "chunk" || !entry.isEntry) this.error("Missing Connextable UI entry for auto-imports.");
      assertPublicExports(entry.exports);
      assertComponentBindings();
      this.emitFile({
        type: "asset",
        fileName: "base.css",
        source: readFileSync(new URL("./src/styles/base.css", import.meta.url), "utf8"),
      });
      this.emitFile({
        type: "asset",
        fileName: "auto-imports.js",
        source: `export default ${JSON.stringify({
          components: componentNames, composables: composableNames, utilities: autoImportedUtilityNames,
        })};\n`,
      });
      this.emitFile({
        type: "asset", fileName: "public-registry.json",
        source: JSON.stringify({
          components: Object.fromEntries(Object.entries(publicComponents).map(([name, definition]) => [
            name, { ...definition, ports: Object.fromEntries(resolvePublicComponentPorts(name, definition)) },
          ])),
          composables: composableNames, utilities: utilityNames, factories: publicFactories,
        }),
      });
    },
  }],
  build: {
    lib: {
      entry: { index: "src/build.ts", nuxt: "src/nuxt.ts", vite: "src/vite.ts", vue: "src/vue.ts", "style-check": "src/style/style-check.ts" },
      formats: ["es"],
      fileName: (_format, name) => `${name}.js`,
      cssFileName: "styles",
    },
    rolldownOptions: {
      external: [/^vue(?:\/|$)/, "@lucide/vue", /^nuxt\//, /^@sectile\//, /^node:/, "postcss", "postcss-value-parser",
        "unimport/unplugin", "unplugin-vue-components/vite"],
      output: {
        preserveModules: true,
        preserveModulesRoot: "src",
      },
    },
  },
});
