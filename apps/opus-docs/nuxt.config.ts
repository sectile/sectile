import { fileURLToPath } from "node:url";
import { highlightExamples } from "./build/highlight-examples";
import { interactionStyles } from "./build/interaction-styles";
import { catalogReferenceExamples } from "./build/catalog-reference-examples";
import publicApiModule from "./build/public-api-module";
import { styleTokenPlugin } from "../../packages/ui/style-token-plugin";

const docsDev = process.env.CONNEXTABLE_DOCS_DEV === "1";
const devUi = new URL("../../packages/ui/node_modules/.cache/connextable-docs/", import.meta.url);

export default defineNuxtConfig({
  compatibilityDate: "2026-11-20",
  // Keep the files a running Nuxt server reads away from workspace builds and typechecks.
  buildDir: docsDev ? "node_modules/.cache/connextable-docs/nuxt" : undefined,
  modules: [docsDev ? [fileURLToPath(new URL("nuxt.js", devUi)), { css: false }] : "@connextable/ui/nuxt", publicApiModule],
  runtimeConfig: { public: { siteUrl: "" } },
  watch: [
    // Reload the docs module when its build code or config-time catalog data changes.
    ...["catalog", "catalog-guides", "catalog-navigation", "docs-navigation", "catalog-reference", "catalog-example-sections"].map(file =>
      fileURLToPath(new URL(`./app/data/${file}.ts`, import.meta.url))),
    fileURLToPath(new URL("./app/utils/highlight-example-code.ts", import.meta.url)),
    fileURLToPath(new URL("./build/highlight-examples.ts", import.meta.url)),
    fileURLToPath(new URL("./build/format-docs-code.ts", import.meta.url)),
    fileURLToPath(new URL("./build/public-component-api.ts", import.meta.url)),
    fileURLToPath(new URL("./build/public-api-module.ts", import.meta.url)),
    fileURLToPath(new URL("./build/public-api-project.ts", import.meta.url)),
    fileURLToPath(new URL("../../packages/ui/tsconfig.build.json", import.meta.url)),
    fileURLToPath(new URL("./build/example-imports.ts", import.meta.url)),
    fileURLToPath(new URL("./build/catalog-reference-examples.ts", import.meta.url)),
    fileURLToPath(new URL("../../packages/ui/style-token-plugin.ts", import.meta.url)),
    fileURLToPath(new URL("../../packages/ui/src/style/interaction-state.ts", import.meta.url)),
    fileURLToPath(new URL("../../pnpm-lock.yaml", import.meta.url)),
  ],
  vite: {
    css: docsDev ? { postcss: { plugins: [styleTokenPlugin()] } } : undefined,
    // Share Vue injection keys and the registry that issues temporal field formats.
    optimizeDeps: { exclude: ["@sectile/vue", "@sectile/temporal", ...(docsDev ? ["@connextable/ui"] : [])] },
    resolve: docsDev ? {
      alias: [{ find: /^@connextable\/ui$/, replacement: fileURLToPath(new URL("../../packages/ui/src/build.ts", import.meta.url)) }],
    } : undefined,
    plugins: [
      highlightExamples(),
      interactionStyles(docsDev ? fileURLToPath(new URL("styles.css", devUi)) : undefined),
      catalogReferenceExamples(),
    ],
  },
});
