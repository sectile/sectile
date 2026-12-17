import { addTemplate, addTypeTemplate, createResolver, defineNuxtModule } from 'nuxt/kit'
import { catalogExampleSourcePath } from '../app/data/catalog-example-paths.ts'
import { catalogGuides, catalogPrimaryPreview } from '../app/data/catalog-guides.ts'
import { componentGuidePreviewFraming } from '../app/data/guide-preview-framing.ts'

// Each component guide loads its representative example, its other examples and its thumbnail from a module of that
// guide's loaders. A registry of every example made each component page and the guide index load several hundred
// kilobytes of loaders for examples on other pages.
export default defineNuxtModule({
  setup() {
    const catalog = createResolver(import.meta.url).resolve('../app/components/catalog')
    const loader = (path: string) => `() => import(${JSON.stringify(`${catalog}/${path}`)}).then(module => module.default)`
    const loaders = (entries: readonly (readonly [string, string])[]) =>
      `{\n${entries.map(([id, path]) => `  ${JSON.stringify(id)}: ${loader(path)},`).join('\n')}\n}`
    const slugs = Object.keys(catalogGuides)
    for (const slug of slugs) {
      const guide = catalogGuides[slug]!
      const preview = catalogPrimaryPreview(slug, guide)
      const source = catalogExampleSourcePath(preview, guide.sourceFile)
      const examples = guide.examples ?? []
      addTemplate({
        filename: `docs-catalog-examples/${slug}.js`,
        getContents: () => [
          `export const preview = ${loader(preview)}`,
          `export const source = ${loader(`${source}?example-code&raw`)}`,
          // A chart thumbnail draws the copyable chart rather than its framed preview.
          ...componentGuidePreviewFraming(slug) === 'chart' ? [`export const thumbnail = ${loader(source)}`] : [],
          `export const previews = ${loaders(examples.map(({ id }) => [id, `examples/${id}.vue`]))}`,
          `export const sources = ${loaders(examples.map(({ id, sourceFile }) =>
            [id, `${catalogExampleSourcePath(`examples/${id}.vue`, sourceFile)}?example-code&raw`]))}`,
        ].join('\n'),
      })
    }
    addTemplate({
      filename: 'docs-catalog-examples.js',
      getContents: () => `export const catalogExampleSets = {\n${slugs.map(slug =>
        `  ${JSON.stringify(slug)}: () => import(${JSON.stringify(`#build/docs-catalog-examples/${slug}.js`)}),`).join('\n')}\n}`,
    })
    addTypeTemplate({
      filename: 'docs-catalog-examples.d.ts',
      getContents: () => `import type { Component } from 'vue'
export interface CatalogExampleSet {
  preview: () => Promise<Component>
  source: () => Promise<string | undefined>
  thumbnail?: () => Promise<Component>
  previews: Readonly<Record<string, () => Promise<Component>>>
  sources: Readonly<Record<string, () => Promise<string | undefined>>>
}
export const catalogExampleSets: Readonly<Record<string, () => Promise<CatalogExampleSet>>>;
`,
    })
  },
})
