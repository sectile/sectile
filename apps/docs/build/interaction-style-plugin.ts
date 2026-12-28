import { readFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { dirname } from 'node:path'
import { transform, type MediaQuery } from 'lightningcss'
import { addRendererPlugin, addTemplate, createResolver, defineNuxtModule } from 'nuxt/kit'

const require = createRequire(import.meta.url)
const moduleId = 'virtual:internal-interaction-styles'

function isPointerCapability(condition: NonNullable<MediaQuery['condition']>): boolean {
  if (condition.type === 'operation') {
    return condition.operator === 'and' && condition.conditions.every(isPointerCapability)
  }
  if (condition.type !== 'feature' || condition.value.type !== 'plain') return false
  const { name, value } = condition.value
  return value.type === 'ident'
    && ((name === 'hover' && value.value === 'hover') || (name === 'pointer' && value.value === 'fine'))
}

async function renderInteractionStyles(filename: string) {
  const { code } = transform({
    filename,
    code: await readFile(filename),
    minify: true,
    pseudoClasses: {
      hover: 'pg-hover',
      active: 'pg-active',
      focus: 'pg-focus',
      focusVisible: 'pg-focus-visible',
      focusWithin: 'pg-focus-within',
    },
    visitor: {
      MediaQuery(query) {
        // These specimens emulate a mouse even on a touch-only screen.
        if (!query.qualifier && query.mediaType === 'all' && query.condition && isPointerCapability(query.condition)) {
          return { raw: 'all' }
        }
      },
    },
  })
  return `${code.toString()}
:host { --internal-interaction-visibility: visible; }
/* A specimen holds one state. This sheet arrives after its markup, and a transition would show the way from the unstyled markup. */
:host *, :host *::before, :host *::after { transition: none !important; }
:host > * { box-sizing: border-box; min-inline-size: 0; max-inline-size: 100%; }
:host([data-fill]) > * { inline-size: 100%; }
:host > :is([role="progressbar"], [data-scope][data-part="content"]) { inline-size: min(100%, 20rem); }
:host > [data-opus-chart-themed] > svg:has(> [data-chart-overlay]) { inline-size: 100% !important; block-size: auto !important; }`
}

export function interactionStyleAssets(filename = require.resolve('@sectile/opus/styles.css')) {
  return defineNuxtModule({
    setup(_, nuxt) {
      addRendererPlugin(createResolver(import.meta.url).resolve('./visual-state-example-styles'))
      const style = addTemplate({
        filename: 'internal-visual-states/styles.css',
        write: true,
        getContents: () => renderInteractionStyles(filename),
      })
      nuxt.hook('nitro:config', config => {
        (config.publicAssets ??= []).push({ dir: dirname(style.dst), baseURL: '/_docs-interactions' })
      })
    },
  })
}

export function interactionStyles(filename = require.resolve('@sectile/opus/styles.css')) {
  return {
    name: 'internal:interaction-styles',
    resolveId(id: string) {
      if (id === moduleId) return `\0${moduleId}`
    },
    async load(this: { addWatchFile(file: string): void }, id: string) {
      if (id !== `\0${moduleId}`) return
      this.addWatchFile(filename)
      return `export default ${JSON.stringify(await renderInteractionStyles(filename))};`
    },
  }
}
