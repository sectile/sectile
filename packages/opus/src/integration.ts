import { autoImportedUtilityNames, componentNames, composableNames } from './public-registry'

export const packageName = '@sectile/opus'
export const stylesheet = `${packageName}/styles.css`

export interface ComponentOptions {
  prefix?: string
  components?: boolean
}

export interface StyleSelectionOptions {
  /** Public component names, without the prefix. An owner such as `Popover` also covers its parts. */
  components: readonly string[]
}

export interface AutoImportOptions extends ComponentOptions {
  composables?: boolean
  /** Auto-import utilities and component factories. */
  utilities?: boolean
  /** Load the stylesheet. Name components to load only the rules they need. */
  css?: boolean | StyleSelectionOptions
}

export const defaultComponentOptions = { prefix: 'UI', components: true } as const
export const defaultAutoImportOptions = {
  ...defaultComponentOptions,
  composables: true,
  utilities: true,
  css: true,
} as const

export function resolveAutoImports({
  components = defaultAutoImportOptions.components,
  composables = defaultAutoImportOptions.composables,
  utilities = defaultAutoImportOptions.utilities,
}: AutoImportOptions): { components: readonly string[]; functions: readonly string[] } {
  return {
    components: components ? componentNames : [],
    functions: [...(composables ? composableNames : []), ...(utilities ? autoImportedUtilityNames : [])],
  }
}
