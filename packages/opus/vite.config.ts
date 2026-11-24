import vue from "@vitejs/plugin-vue";
import { defineConfig } from "vite";
import { assertPublicExports, componentNames, composableNames, publicComponents, publicFactories, utilityNames } from "./src/public-registry.ts";
import { styleTokenPlugin } from "./style-token-plugin.ts";

export default defineConfig({
  plugins: [vue(), styleTokenPlugin(), {
    name: "connextable-ui:auto-imports",
    generateBundle(_, bundle) {
      const entry = bundle["index.js"];
      if (entry?.type !== "chunk" || !entry.isEntry) this.error("Missing Connextable UI entry for auto-imports.");
      assertPublicExports(entry.exports);
      this.emitFile({
        type: "asset",
        fileName: "auto-imports.js",
        source: `export default ${JSON.stringify({ components: componentNames, composables: composableNames })};\n`,
      });
      this.emitFile({
        type: "asset", fileName: "public-registry.json",
        source: JSON.stringify({ components: publicComponents, composables: composableNames, utilities: utilityNames, factories: publicFactories }),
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
