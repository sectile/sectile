import { addTemplate, addTypeTemplate, defineNuxtModule } from "nuxt/kit";
import { catalogExampleSourcePath } from "../app/data/catalog-example-paths.ts";
import { catalogGuides, catalogPrimaryPreview } from "../app/data/catalog-guides.ts";

// Pages resolve preview files through this map so the browser does not load every component guide.
export default defineNuxtModule({
  setup() {
    const previews = Object.fromEntries(Object.entries(catalogGuides).flatMap(([slug, guide]) => {
      const preview = catalogPrimaryPreview(slug, guide);
      const source = catalogExampleSourcePath(preview, guide.sourceFile);
      return preview === `${slug}.vue` && source === preview ? [] : [[slug, { preview, source }]];
    }));
    addTemplate({
      filename: "docs-catalog-previews.js",
      getContents: () => `export const catalogPreviews = ${JSON.stringify(previews)}`,
    });
    addTypeTemplate({
      filename: "docs-catalog-previews.d.ts",
      getContents: () => "export const catalogPreviews: Readonly<Record<string, { preview: string; source: string }>>;\n",
    });
  },
});
