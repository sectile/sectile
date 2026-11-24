import vue from "@vitejs/plugin-vue";
import { defineConfig } from "vite";
import { isComponentExport, isComposableExport } from "./src/integration";
import { styleTokenCss } from "./src/style/style-metadata";

const tokenSheet = "virtual:connextable-style-tokens.css";

export default defineConfig({
  plugins: [vue(), {
    name: "connextable-ui:style-tokens",
    resolveId(id) { if (id === tokenSheet) return `\0${id}`; },
    load(id) { if (id === `\0${tokenSheet}`) return styleTokenCss(); },
  }, {
    name: "connextable-ui:auto-imports",
    generateBundle(_, bundle) {
      const entry = bundle["index.js"];
      if (entry?.type !== "chunk" || !entry.isEntry) this.error("Missing Connextable UI entry for auto-imports.");
      this.emitFile({
        type: "asset",
        fileName: "auto-imports.js",
        source: `export default ${JSON.stringify(entry.exports.filter(name => isComponentExport(name) || isComposableExport(name)))};\n`,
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
