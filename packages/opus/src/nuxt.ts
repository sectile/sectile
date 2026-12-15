import { addComponent, addImports, addPluginTemplate, addVitePlugin, defineNuxtModule } from 'nuxt/kit'
import type { NuxtModule } from 'nuxt/schema'
import { colorSchemeScript } from './color-scheme-restore'
import { linkComponentKey } from './components/shared/link-component'
import { defaultAutoImportOptions, packageName, resolveAutoImports, stylesheet, type AutoImportOptions } from './integration'
import { styleSelectionPlugin } from './style-selection-plugin'

export interface SectileOpusOptions extends AutoImportOptions {
  nuxtLink?: boolean
}

const sectileOpus: NuxtModule<SectileOpusOptions> = defineNuxtModule<SectileOpusOptions>({
  meta: {
    name: packageName,
    configKey: 'sectileOpus',
    compatibility: { nuxt: '^4.5.0' },
  },
  defaults: {
    ...defaultAutoImportOptions,
    nuxtLink: true,
  },
  async setup(options, nuxt) {
    if (options.css && !nuxt.options.css.includes(stylesheet)) {
      nuxt.options.css.unshift(stylesheet)
    }
    // The plugin uses only hooks shared by Vite 7 and 8. Nuxt types it against
    // whichever Vite its schema resolves, which need not be the one Opus builds with.
    if (typeof options.css === 'object') addVitePlugin(styleSelectionPlugin(options.css) as Parameters<typeof addVitePlugin>[0])

    if (options.colorScheme) {
      const head = nuxt.options.app.head
      head.script = [...head.script ?? [], { innerHTML: colorSchemeScript, tagPosition: 'head' }]
    }

    if (options.nuxtLink) {
      addPluginTemplate({
        filename: 'sectile-opus-link.mjs',
        getContents: () => `import { defineNuxtPlugin } from '#app';
import { NuxtLink } from '#components';
export default defineNuxtPlugin(nuxtApp => {
  nuxtApp.vueApp.provide(${JSON.stringify(linkComponentKey)}, NuxtLink);
});`,
      })
    }

    const names = resolveAutoImports(options)
    for (const name of names.components) {
      addComponent({ name: `${options.prefix}${name}`, filePath: packageName, export: name })
    }
    if (names.functions.length) {
      addImports(names.functions.map(name => ({ name, from: packageName })))
    }
  },
})

export default sectileOpus
