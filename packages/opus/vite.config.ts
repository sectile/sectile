import { readdirSync, readFileSync } from 'node:fs'
import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'
import { assertPublicExports, composableNames, publicComponents, publicFactories, utilityNames } from './src/public-registry.ts'
import { resolvePublicComponentPorts } from './src/public-component-ports.ts'
import { styleTokenPlugin } from './postcss.style-tokens.ts'
import { createStyleManifest } from './style.manifest.ts'

export default defineConfig({
  css: { postcss: { plugins: [styleTokenPlugin()] } },
  plugins: [vue(), {
    name: 'sectile-opus:auto-imports',
    generateBundle(_, bundle) {
      const entry = bundle['index.js']
      if (entry?.type !== 'chunk' || !entry.isEntry) this.error('Missing Sectile Opus entry for auto-imports.')
      assertPublicExports(entry.exports)
      this.emitFile({
        type: 'asset',
        fileName: 'base.css',
        source: readFileSync(new URL('./src/styles/base.css', import.meta.url), 'utf8'),
      })
      this.emitFile({
        type: 'asset', fileName: 'public.registry.json',
        source: JSON.stringify({
          components: Object.fromEntries(Object.entries(publicComponents).map(([name, definition]) => [
            name, { ...definition, ports: Object.fromEntries(resolvePublicComponentPorts(name, definition)) },
          ])),
          composables: composableNames, utilities: utilityNames, factories: publicFactories,
        }),
      })
    },
  }, {
    name: 'sectile-opus:layer-order',
    // Component styles are bundled ahead of the entry's imports, and the first rule to open a layer would otherwise
    // fix the cascade order. The stylesheet states the order from base.css before any rule.
    generateBundle: {
      order: 'post',
      handler(_, bundle) {
        const asset = bundle['styles.css']
        if (asset?.type !== 'asset') this.error('Missing Sectile Opus stylesheet for the layer order.')
        const order = /^@layer [\w.,\s-]+;/u.exec(readFileSync(new URL('./src/styles/base.css', import.meta.url), 'utf8'))
        if (!order) this.error('base.css must start with the Sectile Opus layer order.')
        const source = typeof asset.source === 'string' ? asset.source : new TextDecoder().decode(asset.source)
        asset.source = `${order[0]}\n${source}`
      },
    },
  }, {
    name: 'sectile-opus:style-manifest',
    // Runs after the stylesheet is emitted, because the manifest follows the scope values it styles.
    generateBundle: {
      order: 'post',
      handler(_, bundle) {
        this.emitFile({ type: 'asset', fileName: 'style.manifest.json', source: JSON.stringify(createStyleManifest(bundle)) })
      },
    },
  }],
  build: {
    // Vite 8's baseline-widely-available browsers. The stylesheet keeps its own
    // target because the shared build sets JavaScript to ES2022.
    cssTarget: ['chrome111', 'edge111', 'firefox114', 'safari16.4', 'ios16.4'],
    lib: {
      entry: {
        index: 'src/build.ts', nuxt: 'src/nuxt.ts', vite: 'src/vite.ts', vue: 'src/vue.ts', 'vue-components': 'src/vue-components.ts',
        'style-check': 'src/styles/style-check.ts',
        // Tooling such as the documentation enumerates the public components from this registry.
        'public-registry': 'src/public-registry.ts',
        // Each family module is a public subpath; package.json lists the same files.
        ...Object.fromEntries(readdirSync(new URL('./src/exports/', import.meta.url))
          .map(file => [`exports/${file.replace(/\.ts$/, '')}`, `src/exports/${file}`])),
      },
      formats: ['es'],
      fileName: (_format, name) => `${name}.js`,
      cssFileName: 'styles',
    },
    rolldownOptions: {
      external: [/^vue(?:\/|$)/, '@lucide/vue', /^nuxt\//, /^@sectile\//, /^node:/, 'postcss', 'postcss-value-parser',
        'unimport/unplugin', 'unplugin-vue-components/vite'],
      output: {
        preserveModules: true,
        preserveModulesRoot: 'src',
      },
    },
  },
})
