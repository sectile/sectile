import { fileURLToPath } from "node:url";
import { highlightExamples } from "./build/example-source-plugin";
import { interactionStyles } from "./build/interaction-style-plugin";
import { catalogReferenceExamples } from "./build/catalog-reference-plugin";
import publicApiModule from "./build/public-api-module";
import { styleTokenPlugin } from "../../packages/ui/postcss-style-tokens";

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
    ...["catalog", "catalog-guides", "catalog-navigation", "docs-navigation", "catalog-reference", "catalog-example-sections",
      "api-member-notes", "api-component-notes", "api-member-families", "catalog-parts", "standalone-references",
      "dashboard-parts", "disclosure-parts", "public-api"].map(file =>
      fileURLToPath(new URL(`./app/data/${file}.ts`, import.meta.url))),
    fileURLToPath(new URL("./app/utils/syntax-highlighting.ts", import.meta.url)),
    fileURLToPath(new URL("./build/example-source-plugin.ts", import.meta.url)),
    fileURLToPath(new URL("./build/docs-code-formatting.ts", import.meta.url)),
    fileURLToPath(new URL("./build/public-component-api.ts", import.meta.url)),
    fileURLToPath(new URL("./build/public-api-types.ts", import.meta.url)),
    fileURLToPath(new URL("./build/public-api-module.ts", import.meta.url)),
    fileURLToPath(new URL("./build/public-api-documentation.ts", import.meta.url)),
    fileURLToPath(new URL("./build/public-api-project.ts", import.meta.url)),
    fileURLToPath(new URL("../../packages/ui/tsconfig.build.json", import.meta.url)),
    fileURLToPath(new URL("./build/example-source-validation.ts", import.meta.url)),
    fileURLToPath(new URL("./build/catalog-reference-plugin.ts", import.meta.url)),
    fileURLToPath(new URL("../../packages/ui/postcss-style-tokens.ts", import.meta.url)),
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
