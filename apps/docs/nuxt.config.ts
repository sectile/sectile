import { fileURLToPath } from 'node:url'
import { addComponent } from 'nuxt/kit'
import { docsPagePaths } from './app/data/docs-navigation'
import { highlightExamples } from './build/example-source-plugin'
import { interactionStyleAssets, interactionStyles } from './build/interaction-style-plugin'
import catalogPreviewModule from './build/catalog-preview-module'
import publicApiModule from './build/public-api-module'

const docsDev = process.env.DOCS_DEV === '1'

export default defineNuxtConfig({
  compatibilityDate: '2026-11-20',
  // Keep the files a running Nuxt server reads away from workspace builds and typechecks.
  buildDir: docsDev ? 'node_modules/.cache/docs/nuxt' : undefined,
  modules: [
    '@sectile/opus/nuxt',
    () => addComponent({
      name: 'WireframePlaceholder',
      filePath: fileURLToPath(new URL('./app/components/examples/WireframePlaceholder.vue', import.meta.url)),
    }),
    publicApiModule,
    catalogPreviewModule,
    interactionStyleAssets(),
  ],
  // Set NUXT_PUBLIC_SITE_URL where the site is deployed; without it, pages have no canonical URL or sitemap.
  runtimeConfig: { public: { siteUrl: '' } },
  // Links prefetch a page's payload and scripts when pointed at or focused. Prefetching every visible link made each page
  // fetch about twenty payloads after load, among them the component index's thumbnails of about 800 kB.
  experimental: { defaults: { nuxtLink: { prefetchOn: { visibility: false, interaction: true } } } },
  hooks: {
    'build:manifest'(manifest) {
      for (const [id, asset] of Object.entries(manifest)) {
        // A prerendered page would otherwise hint every chunk its modules can import later. The example registries reach
        // about a thousand chunks, which the browser fetched after every component page loaded. Chunks load when imported.
        asset.prefetch = false
        if (!asset.isDynamicEntry || !asset.module) continue
        const catalogExample = id.startsWith('components/catalog/examples/')
        const formExample = id.startsWith('components/form/') && !id.startsWith('components/form/FormSubmitExample.vue')
        // Keep the styles for prerendered markup and fetch the script when the example loads.
        if (catalogExample || formExample) asset.preload = false
      }
    },
  },
  nitro: {
    prerender: {
      autoSubfolderIndex: false,
      crawlLinks: false,
      concurrency: process.env.OPUS_LOCAL_VERIFY === '1' ? 1 : 4,
      failOnError: true,
      routes: [
        ...docsPagePaths,
        '/robots.txt',
        // The sitemap lists absolute URLs, so it exists only for a build with a site URL.
        ...(process.env.NUXT_PUBLIC_SITE_URL ? ['/sitemap.xml'] : []),
      ],
    },
  },
  watch: [
    // Reload the docs module when its build code or config-time catalog data changes.
    fileURLToPath(new URL('./build/', import.meta.url)),
    /^\.\.\/build\/(?!.*\.test\.ts$).*\.ts$/,
    ...['catalog', 'catalog-guides', 'catalog-navigation', 'docs-navigation', 'catalog-reference', 'catalog-example-sections',
      'api-member-notes', 'api-component-notes', 'api-member-families', 'catalog-parts', 'standalone-references',
      'dashboard-parts', 'disclosure-parts', 'public-api'].map(file =>
      fileURLToPath(new URL(`./app/data/${file}.ts`, import.meta.url))),
    fileURLToPath(new URL('./app/utils/syntax-highlighting.ts', import.meta.url)),
  ],
  vite: {
    // Vue and Nuxt transforms account for most build time; the timing report does not describe shipped output.
    build: { rolldownOptions: { checks: { bundlerTimings: false } } },
    $client: {
      build: {
        rolldownOptions: {
          output: {
            // Every page loads the app shell, so it ships as a few chunks instead of a hundred small ones split by which lazy
            // pages share each module. Vue, its router and unhead get their own chunk that stays cached across docs releases.
            // The UI library and @sectile are left out of the test because the package entry re-exports every component, which
            // would mark components that only lazy pages use as initial. The shell's own imports of them still join the group
            // as its dependencies. The size cap keeps each chunk under the 500 kB warning. Strict execution order keeps module
            // initialization in source order when a shell chunk and the entry import each other.
            codeSplitting: {
              groups: [
                { name: 'vue', test: /[\\/]node_modules[\\/](?:@vue|vue|vue-router|@unhead|unhead)[\\/]/, tags: ['$initial'], priority: 2 },
                { name: 'app', test: (id: string) => !/packages[\\/]opus[\\/]dist|@sectile/.test(id), tags: ['$initial'], priority: 1, maxSize: 1024 * 1024 },
              ],
            },
            strictExecutionOrder: true,
          },
        },
      },
    },
    // Share Vue injection keys, temporal formats, and chart model registries across package entry points.
    // The app declares these Opus dependencies so its build configuration names only its own dependencies.
    // During development the rebuilt Opus package is served as it is, without a stale prebundle.
    optimizeDeps: { exclude: ['@sectile/vue', '@sectile/temporal', '@sectile/chart', ...(docsDev ? ['@sectile/opus'] : [])] },
    plugins: [
      {
        name: 'docs-css-sourcemap',
        config(config) {
          const css = config.css
          if (css?.devSourcemap === undefined) return

          // Nuxt still supplies the old option to both Vite environments.
          const dev = config.dev ??= {}
          if (typeof dev.sourcemap !== 'boolean') {
            dev.sourcemap = { ...dev.sourcemap, css: dev.sourcemap?.css ?? css.devSourcemap }
          }
          delete css.devSourcemap
        },
      },
      highlightExamples(),
      interactionStyles(),
    ],
  },
})
