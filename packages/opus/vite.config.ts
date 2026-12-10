import { readdirSync, readFileSync } from "node:fs";
import vue from "@vitejs/plugin-vue";
import { defineConfig } from "vite";
import { assertPublicExports, autoImportedUtilityNames, componentNames, composableNames, publicComponents, publicFactories, utilityNames } from "./src/public-registry.ts";
import { resolvePublicComponentPorts } from "./src/public-component-ports.ts";
import { styleTokenPlugin } from "./postcss.style-tokens.ts";
import { createStyleManifest } from "./style.manifest.ts";

export default defineConfig({
  css: { postcss: { plugins: [styleTokenPlugin()] } },
  plugins: [vue(), {
    name: "sectile-opus:auto-imports",
    generateBundle(_, bundle) {
      const entry = bundle["index.js"];
      if (entry?.type !== "chunk" || !entry.isEntry) this.error("Missing Sectile Opus entry for auto-imports.");
      assertPublicExports(entry.exports);
      this.emitFile({
        type: "asset",
        fileName: "base.css",
        source: readFileSync(new URL("./src/styles/base.css", import.meta.url), "utf8"),
      });
      this.emitFile({
        type: "asset",
        fileName: "auto.imports.js",
        source: `export default ${JSON.stringify({
          components: componentNames, composables: composableNames, utilities: autoImportedUtilityNames,
        })};\n`,
      });
      this.emitFile({
        type: "asset", fileName: "public.registry.json",
        source: JSON.stringify({
          components: Object.fromEntries(Object.entries(publicComponents).map(([name, definition]) => [
            name, { ...definition, ports: Object.fromEntries(resolvePublicComponentPorts(name, definition)) },
          ])),
          composables: composableNames, utilities: utilityNames, factories: publicFactories,
        }),
      });
    },
  }, {
    name: "sectile-opus:style-manifest",
    // Runs after the stylesheet is emitted, because the manifest follows the scope values it styles.
    generateBundle: {
      order: "post",
      handler(_, bundle) {
        this.emitFile({ type: "asset", fileName: "style.manifest.json", source: JSON.stringify(createStyleManifest(bundle)) });
      },
    },
  }],
  build: {
    // Vite 8's baseline-widely-available browsers. The stylesheet keeps its own
    // target because the shared build sets JavaScript to ES2022.
    cssTarget: ["chrome111", "edge111", "firefox114", "safari16.4", "ios16.4"],
    lib: {
      entry: {
        index: "src/build.ts", nuxt: "src/nuxt.ts", vite: "src/vite.ts", vue: "src/vue.ts", "style-check": "src/styles/style-check.ts",
        // Each family module is a public subpath; package.json lists the same files.
        ...Object.fromEntries(readdirSync(new URL("./src/exports/", import.meta.url))
          .map(file => [`exports/${file.replace(/\.ts$/, "")}`, `src/exports/${file}`])),
      },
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
